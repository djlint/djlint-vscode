from __future__ import annotations

import base64
import hashlib
import io
import zipfile
from compression import zstd
from typing import TYPE_CHECKING

import pytest

import minify_python
import shrink_python

if TYPE_CHECKING:
    from pathlib import Path

MODULE = b'''# -*- coding: latin-1 -*-
"""A docstring."""

import dataclasses


@dataclasses.dataclass
class Point:
    """A point."""

    x: int  # A comment.
    y: int = 0

    def norm(self, /) -> int:
        assert self.x >= 0
        return self.x + self.y


ACCENT = "\xe9"
'''


def make_zip(path: Path, entries: dict[str, bytes]) -> Path:
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in entries.items():
            archive.writestr(name, data)
    return path


def run(source: bytes) -> dict[str, object]:
    namespace: dict[str, object] = {}
    exec(compile(source, "module", "exec", dont_inherit=True), namespace)  # noqa: S102
    return namespace


def test_minify_keeps_what_the_code_does() -> None:
    minified = minify_python.minify(MODULE)

    assert b"docstring" not in minified
    assert b"comment" not in minified
    module = run(minified)
    point = module["Point"]
    assert module.get("__doc__") is None
    assert point(2, 3).norm() == 5  # type: ignore[operator]
    assert point.__annotations__ == {"x": int, "y": int}
    assert module["ACCENT"] == "é"
    with pytest.raises(TypeError):
        point(1).norm(self=point(1))  # type: ignore[operator]
    with pytest.raises(AssertionError):
        point(-2).norm()  # type: ignore[operator]


def test_shrink_stdlib_keeps_every_module_and_minifies_it(tmp_path: Path) -> None:
    entries = {
        "email/": b"",
        "email/__init__.py": b"# Comment.\nX = 1\n",
        "pydoc.py": b"",
        "re/data.txt": b"# Not Python.\n",
        "smtplib.py": b"",
    }
    stdlib = make_zip(tmp_path / "python_stdlib.zip", entries)

    shrink_python.shrink_stdlib(stdlib)

    with zipfile.ZipFile(stdlib) as archive:
        assert archive.namelist() == list(entries)
        assert archive.read("email/__init__.py") == b"\nX = 1"
        assert archive.read("re/data.txt") == b"# Not Python.\n"
    assert list(tmp_path.iterdir()) == [stdlib]


def record_hash(data: bytes) -> str:
    return "sha256=" + base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b"=").decode()


def read_zip_zst(path: Path) -> list[tuple[str, bytes]]:
    with zipfile.ZipFile(io.BytesIO(zstd.decompress(path.read_bytes()))) as archive:
        return [(name, archive.read(name)) for name in archive.namelist()]


def test_pack_wheels_minifies_and_updates_the_record(tmp_path: Path) -> None:
    metadata = b"Metadata-Version: 2.4\nName: pkg\nVersion: 1.0\n"
    test = b"def test() -> None:\n    pass\n"
    record = (
        f"pkg/__init__.py,{record_hash(MODULE)},{len(MODULE)}\n"
        f"pkg/tests/test_pkg.py,{record_hash(test)},{len(test)}\n"
        f"pkg-1.0.dist-info/METADATA,{record_hash(metadata)},{len(metadata)}\n"
        "pkg-1.0.dist-info/RECORD,,\n"
    )
    wheel = make_zip(
        tmp_path / "pkg-1.0-py3-none-any.whl",
        {
            "pkg/__init__.py": MODULE,
            "pkg/tests/test_pkg.py": test,
            "pkg-1.0.dist-info/METADATA": metadata,
            "pkg-1.0.dist-info/RECORD": record.encode(),
        },
    )
    # Ships a copy of pkg, as cssbeautifier does of jsbeautifier.
    other = make_zip(
        tmp_path / "other-1.0-py3-none-any.whl",
        {"other.py": b"# Comment.\nY = 2\n", "pkg/__init__.py": MODULE},
    )
    patterns = tmp_path / "patterns.cpython-314.bin"
    patterns.write_bytes(b"patterns")
    packages = tmp_path / "packages.zip.zst"

    shrink_python.pack_wheels(packages, patterns, [wheel, other])

    minified = minify_python.minify(MODULE)
    record = (
        f"pkg/__init__.py,{record_hash(minified)},{len(minified)}\n"
        f"pkg-1.0.dist-info/METADATA,{record_hash(metadata)},{len(metadata)}\n"
        "pkg-1.0.dist-info/RECORD,,\n"
    )
    # Sorted by kind, then by name.
    assert read_zip_zst(packages) == [
        ("pkg-1.0.dist-info/METADATA", metadata),
        ("pkg-1.0.dist-info/RECORD", record.encode()),
        ("djlint/__pycache__/patterns.cpython-314.bin", b"patterns"),
        ("other.py", b"\nY = 2"),
        ("pkg/__init__.py", minified),
    ]


def test_pack_wheels_stops_when_wheels_ship_different_files(tmp_path: Path) -> None:
    first = make_zip(tmp_path / "a-1.0-py3-none-any.whl", {"shared.py": b"X = 1\n"})
    second = make_zip(tmp_path / "b-1.0-py3-none-any.whl", {"shared.py": b"X = 2\n"})
    patterns = tmp_path / "patterns.cpython-314.bin"
    patterns.write_bytes(b"patterns")
    packages = tmp_path / "packages.zip.zst"

    with pytest.raises(
        SystemExit, match=r"b-1\.0-py3-none-any\.whl and an earlier wheel ship different shared\.py"
    ):
        shrink_python.pack_wheels(packages, patterns, [first, second])

    assert not packages.exists()
