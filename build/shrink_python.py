"""Make the Python of the bundle smaller: Pyodide's standard library and the packages.

Usage: python shrink_python.py PYTHON_STDLIB_ZIP PACKAGES_ZIP_ZST PATTERNS WHEEL...

The standard library is rewritten in place, with Zopfli. The wheels are packed
into one stored zip archive compressed whole with zstd, which the worker
unpacks into site-packages: it comes out smaller than the wheels one by one, in
the VSIX and on the web, where it's one download instead of one per wheel. In
Pyodide, a zip unpacks in under half the time a tar takes, and zstd
decompresses faster than xz, whose archive is only 6% smaller. Their modules
are minified too: they run as under `python -OO` with asserts kept.

The packages leave out the test suites some of them ship, and a file that more
than one wheel ships goes in once (cssbeautifier ships all of jsbeautifier).
PATTERNS, what save_patterns.py had djLint save, goes where djLint looks for it.

The standard library keeps every module Pyodide ships: a rule module, or a
package it uses, can import any of them, even one that then can't do its work
in Pyodide, such as smtplib without sockets.
"""

from __future__ import annotations

import base64
import csv
import hashlib
import io
import sys
import zipfile
from compression import zstd
from pathlib import Path, PurePosixPath

from minify_python import minify
from zopfli_zip import rewrite


def shrink_stdlib(stdlib: Path) -> None:
    rewrite(stdlib, lambda name, data: minify(data) if name.endswith(".py") else data)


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


def pack_wheels(out: Path, patterns: Path, wheels: list[Path]) -> None:
    packed = {f"djlint/__pycache__/{patterns.name}": patterns.read_bytes()}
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
    stdlib, packages, patterns, *wheels = sys.argv[1:]
    shrink_stdlib(Path(stdlib))
    pack_wheels(Path(packages), Path(patterns), [Path(wheel) for wheel in wheels])


if __name__ == "__main__":
    main()
