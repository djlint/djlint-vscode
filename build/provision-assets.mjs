// Assembles assets/pyodide/: the Pyodide runtime, and djLint and what djLint
// needs packed into one archive with the patterns djLint compiles, every file
// verified against its sha256, plus the licenses of all of it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

import { loadPyodide } from "pyodide";

import { download } from "./download.mjs";
import { pyodideLicenses } from "./pyodide-licenses.mjs";

/**
 * @typedef {{ file_name: string, version: string, sha256: string }} LockEntry
 * @typedef {{
 *   info: { python: string },
 *   packages: Record<string, LockEntry>,
 * }} Lock
 * @typedef {Map<string, string>} Pins
 * @typedef {Map<string, { version: string, hashes: string[] }>} Closure
 */

const PYTHON_LICENSES = "assets/python-licenses.txt";
const OUT = "assets/pyodide";
// The wheels and the patterns, until they're packed into OUT.
const WHEELS = mkdtempSync(path.join(tmpdir(), "djlint-wheels-"));

const PYODIDE_DIR = path.dirname(createRequire(import.meta.url).resolve("pyodide/package.json"));
const PYODIDE_VERSION =
  /** @type {{ version: string }} */
  (JSON.parse(readFileSync(`${PYODIDE_DIR}/package.json`, "utf8"))).version;
const CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full`;

const PYODIDE_CORE_FILES = [
  "pyodide.mjs",
  "pyodide.asm.mjs",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
];

/**
 * @param {string[]} args
 * @param {import("node:child_process").ExecFileSyncOptions} [options]
 * @returns {string}
 */
function runUv(args, options = {}) {
  try {
    return String(execFileSync("uv", args, { encoding: "utf8", ...options }));
  } catch (e) {
    if (/** @type {NodeJS.ErrnoException} */ (e).code === "ENOENT") {
      throw new Error(
        "`uv` was not found on PATH. Install it from https://docs.astral.sh/uv/ to build the bundled Pyodide assets.",
        { cause: e },
      );
    }
    throw e;
  }
}

/**
 * @returns {Closure} What uv.lock pins for the project, with the hashes of its
 * files. The dependency groups are tools for this repo, and are left out.
 */
function readClosure() {
  const exported = runUv([
    "export",
    "--locked",
    "--no-default-groups",
    "--no-emit-project",
    "--no-header",
    "--no-annotate",
  ]);
  /** @type {Closure} */
  const closure = new Map();
  for (const line of exported.replaceAll(/\\\r?\n\s*/gu, " ").split(/\r?\n/u)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const pin = /^([\w.-]+)==([^\s;]+)/u.exec(trimmed);
    const hashes = trimmed
      .matchAll(/--hash=sha256:([\da-f]+)/gu)
      .flatMap(([, hash]) => (hash == null ? [] : [hash]))
      .toArray();
    if (!pin || hashes.length === 0) {
      throw new Error(`unrecognized line from uv export: ${trimmed}`);
    }
    const [, name = "", version = ""] = pin;
    // uv.lock is resolved for every platform, and Pyodide is none of them.
    if (trimmed.includes(";")) {
      throw new Error(`${name} is only needed on some platforms: decide whether Pyodide needs it`);
    }
    closure.set(name.toLowerCase(), { hashes, version });
  }
  return closure;
}

/**
 * @param {Lock} lock
 * @returns {string} The Python version Pyodide runs, as major.minor.
 */
function pythonVersion(lock) {
  return lock.info.python.split(".").slice(0, 2).join(".");
}

/**
 * @param {string} python
 * @returns {string[]}
 */
function resolverTarget(python) {
  return [
    "--python-version",
    python,
    "--python-platform",
    "linux",
    "--no-header",
    "--no-annotate",
    "--quiet",
  ];
}

/**
 * @param {Buffer} buf
 * @returns {string}
 */
function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

/**
 * @param {string} url
 * @param {string} name
 * @param {string} expectedSha
 */
async function downloadVerified(url, name, expectedSha) {
  const buf = await download(url);
  const actual = sha256(buf);
  if (actual !== expectedSha) {
    throw new Error(`sha256 mismatch for ${name}: expected ${expectedSha}, got ${actual}`);
  }
  writeFileSync(`${WHEELS}/${name}`, buf);
}

// PyPI's JSON API is cached, so for a release minutes old it can still list
// only some of the files. The wheel is looked for again before giving up.
const PYPI_ATTEMPTS = 6;
const PYPI_RETRY_DELAY_MS = 30_000;

/**
 * @param {string} pkg
 * @param {{ version: string, hashes: string[] }} pin
 * @returns {Promise<string>} The wheel's file name.
 */
async function downloadPureWheelFromPypi(pkg, { hashes, version }) {
  for (let attempt = 1; ; attempt += 1) {
    const meta =
      /** @type {{ urls: { filename: string, url: string, digests: { sha256: string } }[] }} */
      (
        JSON.parse(
          (await download(`https://pypi.org/pypi/${pkg}/${version}/json`)).toString("utf8"),
        )
      );
    const wheel = meta.urls.find(
      (u) => u.filename.endsWith("-py3-none-any.whl") && hashes.includes(u.digests.sha256),
    );
    if (wheel) {
      await downloadVerified(wheel.url, wheel.filename, wheel.digests.sha256);
      return wheel.filename;
    }
    if (attempt === PYPI_ATTEMPTS) {
      throw new Error(`no pure-python wheel for ${pkg}==${version} on PyPI matches uv.lock`);
    }
    await sleep(PYPI_RETRY_DELAY_MS);
  }
}

/**
 * @param {Lock} lock
 * @param {string} name
 * @returns {LockEntry}
 */
function lockedPackage(lock, name) {
  const entry = Object.hasOwn(lock.packages, name) ? lock.packages[name] : null;
  if (entry == null) {
    throw new Error(`pyodide-lock.json has no ${name}`);
  }
  return entry;
}

/**
 * @returns {Lock}
 */
function copyPyodideCore() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  for (const file of PYODIDE_CORE_FILES) {
    copyFileSync(`${PYODIDE_DIR}/${file}`, `${OUT}/${file}`);
  }
  return /** @type {Lock} */ (JSON.parse(readFileSync(`${OUT}/pyodide-lock.json`, "utf8")));
}

/**
 * @param {[string, string][]} pairs
 * @returns {string}
 */
function describePins(pairs) {
  return pairs.map(([name, version]) => `${name} ${version}`).join(", ");
}

/**
 * djLint is read from its wheel: for a release minutes old, PyPI's index can
 * still leave it out.
 *
 * @param {Closure} closure
 * @param {Pins} shipped
 * @param {string} djlintVersion
 * @param {string} djlintWheel
 * @param {string} python
 */
function assertPyodideVersionsSatisfyDjlint(closure, shipped, djlintVersion, djlintWheel, python) {
  const skewed = [...shipped].filter(([name, version]) => closure.get(name)?.version !== version);
  if (skewed.length === 0) {
    return;
  }
  const pins = [
    `djlint @ ${pathToFileURL(`${WHEELS}/${djlintWheel}`).href}`,
    ...[...shipped].map(([name, version]) => `${name}==${version}`),
  ].join("\n");
  try {
    runUv(["pip", "compile", "-", ...resolverTarget(python)], {
      input: `${pins}\n`,
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch (e) {
    throw new Error(
      `djLint ${djlintVersion} is not compatible with the versions Pyodide ${PYODIDE_VERSION} ships (${describePins(skewed)}). Those wheels cannot be swapped for PyPI ones, so this bundle would break at runtime. Bump the pyodide devDependency or hold djlint back.\n${/** @type {{ stderr?: string }} */ (e).stderr ?? ""}`,
      { cause: e },
    );
  }
  console.log(`verified djLint ${djlintVersion} accepts Pyodide's ${describePins(skewed)}`);
}

/**
 * @param {Lock} lock
 * @param {Closure} closure
 * @param {Pins} shipped
 * @param {string[]} dependencyNames
 * @returns {Promise<string[]>} The file names of their wheels.
 */
async function fetchDependencies(lock, closure, shipped, dependencyNames) {
  /** @type {string[]} */
  const wheels = [];
  for (const name of dependencyNames) {
    const shippedVersion = shipped.get(name);
    if (shippedVersion == null) {
      const pin = /** @type {{ version: string, hashes: string[] }} */ (closure.get(name));
      wheels.push(await downloadPureWheelFromPypi(name, pin));
      console.log(`+ ${name} ${pin.version} (from PyPI)`);
    } else {
      const { file_name: fileName, sha256: sha } = lockedPackage(lock, name);
      await downloadVerified(`${CDN}/${fileName}`, fileName, sha);
      wheels.push(fileName);
      console.log(`= ${name} ${shippedVersion} (from Pyodide)`);
    }
  }
  return wheels;
}

/**
 * @param {string[]} wheels
 * @param {string} python
 */
function writePythonLicenses(wheels, python) {
  runUv(
    [
      "run",
      "--no-project",
      "--python",
      python,
      "build/wheel_licenses.py",
      PYTHON_LICENSES,
      ...wheels.map((wheel) => `${WHEELS}/${wheel}`),
    ],
    { stdio: "inherit" },
  );
}

/**
 * Has djLint compile its patterns, which takes half the time it needs to start.
 *
 * @param {string[]} wheels
 * @returns {Promise<string>} The file it saved them to.
 */
async function savePatterns(wheels) {
  const pyodide = await loadPyodide();
  for (const wheel of wheels) {
    // A Uint8Array: Pyodide takes no Node Buffer.
    pyodide.unpackArchive(new Uint8Array(readFileSync(`${WHEELS}/${wheel}`)), "whl");
  }
  pyodide.runPython(readFileSync("build/save_patterns.py", "utf8"), {
    filename: "save_patterns.py",
  });
  pyodide.mountNodeFS("/wheels", WHEELS);
  const copy = String(
    pyodide.runPython(
      "import shutil; from djlint import patterns; shutil.copy(patterns._FILE, '/wheels')",
    ),
  );
  return `${WHEELS}/${path.posix.basename(copy)}`;
}

const lock = copyPyodideCore();
const python = pythonVersion(lock);

if (!readFileSync("pyproject.toml", "utf8").includes(`"==${python}.*"`)) {
  throw new Error(
    `Pyodide ${PYODIDE_VERSION} runs Python ${python}: update requires-python in pyproject.toml and run uv lock`,
  );
}

const closure = readClosure();
const djlintPin = closure.get("djlint");
if (!djlintPin) {
  throw new Error("uv.lock has no djlint");
}
const djlintVersion = djlintPin.version;
const dependencyNames = closure
  .keys()
  .filter((name) => name !== "djlint")
  .toArray()
  .toSorted((a, b) => a.localeCompare(b));
console.log(`djlint ${djlintVersion}; runtime dependency closure: ${dependencyNames.join(", ")}`);

/** @type {Pins} */
const shipped = new Map(
  dependencyNames
    .filter((name) => Object.hasOwn(lock.packages, name))
    .map((name) => [name, lockedPackage(lock, name).version]),
);
try {
  const djlintWheel = await downloadPureWheelFromPypi("djlint", djlintPin);
  console.log(`+ djlint ${djlintVersion} (from PyPI)`);
  assertPyodideVersionsSatisfyDjlint(closure, shipped, djlintVersion, djlintWheel, python);
  const wheels = [
    ...(await fetchDependencies(lock, closure, shipped, dependencyNames)),
    djlintWheel,
  ];
  writePythonLicenses(wheels, python);
  runUv(
    [
      "run",
      "--quiet",
      // Keeps the project's .venv as it is.
      "--isolated",
      "--locked",
      "--only-group",
      "zopfli",
      "--",
      "python",
      "build/shrink_python.py",
      `${OUT}/python_stdlib.zip`,
      `${OUT}/packages.zip.zst`,
      await savePatterns(wheels),
      ...wheels.map((wheel) => `${WHEELS}/${wheel}`),
    ],
    { stdio: "inherit" },
  );
} finally {
  rmSync(WHEELS, { recursive: true, force: true });
}
// Pyodide loads a lock file as it starts and checks it's for its ABI. The
// worker unpacks the packages itself, so the lock file lists none.
writeFileSync(`${OUT}/pyodide-lock.json`, JSON.stringify({ ...lock, packages: {} }));
writeFileSync("assets/pyodide-licenses.txt", await pyodideLicenses(PYODIDE_VERSION));

console.log(`\nassembled offline Pyodide assets in ${OUT}`);
