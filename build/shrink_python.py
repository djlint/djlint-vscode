"""Make the Python of the bundle smaller: Pyodide's standard library and the packages.

Usage: python shrink_python.py PYTHON_STDLIB_ZIP PACKAGES_ZIP_ZST WHEEL...

The standard library is rewritten in place, with Zopfli. The wheels are packed
into one stored zip archive compressed whole with zstd, which the worker
unpacks into site-packages: it comes out smaller than the wheels one by one, in
the VSIX and on the web, where it's one download instead of one per wheel. In
Pyodide, a zip unpacks in under half the time a tar takes, and zstd
decompresses faster than xz, whose archive is only 6% smaller. Their modules
lose comments, docstrings and layout. Nothing else in them changes, so they run
as under `python -OO` with asserts kept, and a traceback still names the
functions, though no longer the lines of the source.

The packages leave out the test suites some of them ship, and a file that more
than one wheel ships goes in once (cssbeautifier ships all of jsbeautifier).

The standard library also loses what no djLint rule would import: tools that
nothing imports from code (the profilers, pydoc, trace, tabnanny, pickletools
and zipapp), and the clients and servers of network protocols, which need
sockets that Pyodide doesn't have. Everything else stays, as a rule module can
import it and it works in Pyodide, even if only as far as the import.
"""

from __future__ import annotations

import base64
import csv
import hashlib
import importlib.util
import io
import sys
import zipfile
from compression import zstd
from pathlib import Path, PurePosixPath

import python_minifier

from zopfli_zip import rewrite

EXCLUDED = frozenset({
    "cProfile.py",
    "ftplib.py",
    "imaplib.py",
    "pickletools.py",
    "poplib.py",
    "profile.py",
    "pstats.py",
    "pydoc.py",
    "smtplib.py",
    "tabnanny.py",
    "trace.py",
    "wsgiref",
    "xmlrpc",
    "zipapp.py",
})


def minify(source: bytes) -> bytes:
    """Drop the comments, docstrings and layout of a module, and nothing else."""
    return python_minifier.minify(
        importlib.util.decode_source(source),
        remove_annotations=False,
        remove_pass=False,
        remove_literal_statements=True,
        combine_imports=False,
        hoist_literals=False,
        rename_locals=False,
        remove_object_base=False,
        convert_posargs_to_args=False,
        remove_explicit_return_none=False,
        remove_builtin_exception_brackets=False,
        constant_folding=False,
    ).encode()


def _top_level(name: str) -> str:
    return name.split("/", 1)[0]


def shrink_stdlib(stdlib: Path) -> None:
    with zipfile.ZipFile(stdlib) as archive:
        missing = EXCLUDED - {_top_level(name) for name in archive.namelist()}
    if missing:
        msg = f"{stdlib} has no {', '.join(sorted(missing))}: update EXCLUDED"
        raise SystemExit(msg)

    def edit(name: str, data: bytes) -> bytes | None:
        if _top_level(name) in EXCLUDED:
            return None
        return minify(data) if name.endswith(".py") else data

    rewrite(stdlib, edit)


def _record(record: bytes, files: dict[str, bytes], changed: dict[str, bytes]) -> bytes:
    rows = [row for row in csv.reader(io.StringIO(record.decode())) if row[0] in files]
    for row in rows:
        data = changed.get(row[0])
        if data is not None:
            digest = base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b"=")
            row[1:] = [f"sha256={digest.decode()}", str(len(data))]
    out = io.StringIO()
    csv.writer(out, lineterminator="\n").writerows(rows)
    return out.getvalue().encode()


def pack_wheels(out: Path, wheels: list[Path]) -> None:
    packed: dict[str, bytes] = {}
    for wheel in wheels:
        with zipfile.ZipFile(wheel) as archive:
            files = {
                name: archive.read(name)
                for name in archive.namelist()
                if not name.endswith("/") and "tests" not in PurePosixPath(name).parent.parts
            }
        minified = {name: minify(data) for name, data in files.items() if name.endswith(".py")}
        files |= minified
        for name, data in files.items():
            # RECORD has the hashes and sizes of the files, so it gets the new ones.
            final = _record(data, files, minified) if name.endswith(".dist-info/RECORD") else data
            if packed.setdefault(name, final) != final:
                msg = f"{wheel} and an earlier wheel ship different {name}"
                raise SystemExit(msg)
    stored = io.BytesIO()
    with zipfile.ZipFile(stored, "w") as archive:
        # Files of a kind together compress better.
        for name in sorted(packed, key=lambda name: (PurePosixPath(name).suffix, name)):
            archive.writestr(zipfile.ZipInfo(name), packed[name])
    out.write_bytes(
        zstd.compress(stored.getvalue(), options={zstd.CompressionParameter.compression_level: 19})
    )


def main() -> None:
    stdlib, packages, *wheels = sys.argv[1:]
    shrink_stdlib(Path(stdlib))
    pack_wheels(Path(packages), [Path(wheel) for wheel in wheels])


if __name__ == "__main__":
    main()
