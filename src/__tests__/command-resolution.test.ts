// Which djLint actually runs: executablePath > pythonPath > active environment
// > the djlint npm package > `djlint` on PATH > `python -m djlint` > `python3 -m djlint`.
import { describe, expect, it } from "vitest";

import { NPM_PYTHON_ARGS } from "../engine/subprocess/npm.js";
import { resolveDjlintCommand } from "../engine/subprocess/resolve.js";
import type { ResolveDjlintCommandDeps } from "../engine/subprocess/resolve.js";
import { DjlintUnavailableError } from "../engine/types.js";

/**
 * Resolution deps whose probe finds a real djLint only behind the exec names in `works`.
 * @param overrides - Deps to use in place of the defaults, which have no configured path, no active environment and no npm package.
 * @param works - The exec names whose probe succeeds; every other probe fails.
 * @returns The deps, with the exec names probed and the `setting:exec` pairs rejected, in order.
 */
function makeDeps(
  overrides: Partial<ResolveDjlintCommandDeps>,
  works: readonly string[],
): { deps: ResolveDjlintCommandDeps; probed: string[]; rejected: string[] } {
  const probed: string[] = [];
  const rejected: string[] = [];
  const deps: ResolveDjlintCommandDeps = {
    activeEnvironment: null,
    executablePath: "",
    findNpmPython: async () => null,
    onConfiguredPathRejected: (setting, exec) => {
      rejected.push(`${setting}:${exec}`);
    },
    probe: async (exec, prefixArgs) => {
      probed.push([exec, ...prefixArgs].join(" "));
      return works.includes(exec) ? "1.44.2" : null;
    },
    pythonPath: "",
    ...overrides,
  };
  return { deps, probed, rejected };
}

const condaEnvironment = { command: { args: ["run", "-p", "/env"], executable: "conda" } };
const npmPython = "/project/node_modules/@djlint/linux-x64-gnu/python/bin/python3";

describe(resolveDjlintCommand, () => {
  it("takes executablePath outright, probing nothing else", async () => {
    const { deps, probed } = makeDeps({ executablePath: "/bin/djlint" }, ["/bin/djlint"]);

    await expect(resolveDjlintCommand(deps)).resolves.toStrictEqual({
      exec: "/bin/djlint",
      prefixArgs: [],
      version: "1.44.2",
    });
    expect(probed).toStrictEqual(["/bin/djlint"]);
  });

  it("falls through a broken executablePath and reports it", async () => {
    const { deps, probed, rejected } = makeDeps(
      { executablePath: "/typo/djlint", pythonPath: "/py" },
      ["/py"],
    );

    await expect(resolveDjlintCommand(deps)).resolves.toStrictEqual({
      exec: "/py",
      prefixArgs: ["-m", "djlint"],
      version: "1.44.2",
    });
    expect(rejected).toStrictEqual(["executablePath:/typo/djlint"]);
    expect(probed).toStrictEqual(["/typo/djlint", "/py -m djlint"]);
  });

  it("keeps an environment's launch args ahead of `-m djlint`", async () => {
    const { deps, probed } = makeDeps({ activeEnvironment: condaEnvironment }, ["conda"]);

    await expect(resolveDjlintCommand(deps)).resolves.toStrictEqual({
      exec: "conda",
      prefixArgs: ["run", "-p", "/env", "-m", "djlint"],
      version: "1.44.2",
    });
    expect(probed).toStrictEqual(["conda run -p /env -m djlint"]);
  });

  it("skips the environment entirely without a lookup (useVenv off)", async () => {
    const { deps, probed } = makeDeps({ activeEnvironment: null }, ["djlint"]);

    await expect(resolveDjlintCommand(deps)).resolves.toStrictEqual({
      exec: "djlint",
      prefixArgs: [],
      version: "1.44.2",
    });
    expect(probed).toStrictEqual(["djlint"]);
  });

  it("skips an environment with no runnable command", async () => {
    const { deps } = makeDeps({ activeEnvironment: { command: null } }, ["djlint"]);

    await expect(resolveDjlintCommand(deps)).resolves.toMatchObject({ exec: "djlint" });
  });

  it("does not accept an interpreter without djLint", async () => {
    const { deps, probed } = makeDeps({ pythonPath: "/py-no-djlint" }, ["djlint"]);

    await expect(resolveDjlintCommand(deps)).resolves.toMatchObject({ exec: "djlint" });
    expect(probed).toStrictEqual(["/py-no-djlint -m djlint", "djlint"]);
  });

  it("does not report an environment that lacks djLint as misconfigured", async () => {
    const { deps, rejected } = makeDeps({ activeEnvironment: condaEnvironment }, ["djlint"]);
    await resolveDjlintCommand(deps);

    expect(rejected).toStrictEqual([]);
  });

  it("ignores whitespace around the configured paths", async () => {
    const { deps, probed } = makeDeps({ executablePath: "   ", pythonPath: "  /py  " }, ["/py"]);
    await resolveDjlintCommand(deps);

    expect(probed).toStrictEqual(["/py -m djlint"]);
  });

  it("runs the djlint npm package's Python, shut off from other Pythons", async () => {
    const { deps, probed } = makeDeps({ findNpmPython: async () => npmPython }, [npmPython]);

    await expect(resolveDjlintCommand(deps)).resolves.toStrictEqual({
      exec: npmPython,
      prefixArgs: NPM_PYTHON_ARGS,
      version: "1.44.2",
    });
    expect(probed).toStrictEqual([[npmPython, ...NPM_PYTHON_ARGS].join(" ")]);
  });

  it("prefers the active environment over the npm package, which it doesn't look up", async () => {
    let lookups = 0;
    const findNpmPython = async (): Promise<string> => {
      lookups += 1;
      return npmPython;
    };
    const { deps } = makeDeps({ activeEnvironment: condaEnvironment, findNpmPython }, [
      "conda",
      npmPython,
    ]);

    await expect(resolveDjlintCommand(deps)).resolves.toMatchObject({ exec: "conda" });
    expect(lookups).toBe(0);
  });

  it("prefers the npm package over `djlint` on PATH", async () => {
    const { deps } = makeDeps({ findNpmPython: async () => npmPython }, ["djlint", npmPython]);

    await expect(resolveDjlintCommand(deps)).resolves.toMatchObject({ exec: npmPython });
  });

  it("probes every candidate in order before giving up", async () => {
    const { deps, probed, rejected } = makeDeps(
      {
        activeEnvironment: condaEnvironment,
        executablePath: "/a",
        findNpmPython: async () => npmPython,
        pythonPath: "/b",
      },
      [],
    );

    await expect(resolveDjlintCommand(deps)).rejects.toBeInstanceOf(DjlintUnavailableError);
    expect(probed).toStrictEqual([
      "/a",
      "/b -m djlint",
      "conda run -p /env -m djlint",
      [npmPython, ...NPM_PYTHON_ARGS].join(" "),
      "djlint",
      "python -m djlint",
      "python3 -m djlint",
    ]);
    expect(rejected).toStrictEqual(["executablePath:/a", "pythonPath:/b"]);
  });

  it.each([
    ["python", ["-m", "djlint"]],
    ["python3", ["-m", "djlint"]],
  ])("reaches %s when nothing before it works", async (exec, prefixArgs) => {
    const { deps } = makeDeps({}, [exec]);

    await expect(resolveDjlintCommand(deps)).resolves.toStrictEqual({
      exec,
      prefixArgs,
      version: "1.44.2",
    });
  });

  it("prefers python over python3, the one it has always run", async () => {
    const { deps, probed } = makeDeps({}, ["python3", "python"]);

    await expect(resolveDjlintCommand(deps)).resolves.toMatchObject({ exec: "python" });
    expect(probed).toStrictEqual(["djlint", "python -m djlint"]);
  });

  it("prefers `djlint` on PATH over a python on PATH", async () => {
    const { deps } = makeDeps({}, ["python3", "djlint"]);

    await expect(resolveDjlintCommand(deps)).resolves.toMatchObject({ exec: "djlint" });
  });
});
