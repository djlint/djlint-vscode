from __future__ import annotations

import base64
import hashlib
import zipfile
from typing import TYPE_CHECKING

import pytest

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
    minified = shrink_python.minify(MODULE)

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


def excluded_entries() -> dict[str, bytes]:
    return {
        name if name.endswith(".py") else f"{name}/__init__.py": b""
        for name in sorted(shrink_python.EXCLUDED)
    }


def test_shrink_stdlib_drops_the_excluded_and_minifies_the_rest(tmp_path: Path) -> None:
    kept = {
        "email/": b"",
        "email/__init__.py": b"# Comment.\nX = 1\n",
        "pdb.py": b"",
        "profile_helper.py": b"",
        "re/data.txt": b"# Not Python.\n",
        "sqlite3/__init__.py": b"",
        "unittest/__init__.py": b"",
    }
    stdlib = make_zip(tmp_path / "python_stdlib.zip", kept | excluded_entries())

    shrink_python.shrink_stdlib(stdlib)

    with zipfile.ZipFile(stdlib) as archive:
        assert archive.namelist() == list(kept)
        assert archive.read("email/__init__.py") == b"X=1"
        assert archive.read("re/data.txt") == b"# Not Python.\n"
    assert list(tmp_path.iterdir()) == [stdlib]


def test_shrink_stdlib_stops_when_an_excluded_module_is_gone(tmp_path: Path) -> None:
    entries = excluded_entries()
    del entries["cProfile.py"]
    stdlib = make_zip(tmp_path / "python_stdlib.zip", entries)
    before = stdlib.read_bytes()

    with pytest.raises(SystemExit, match=r"has no cProfile\.py: update EXCLUDED"):
        shrink_python.shrink_stdlib(stdlib)

    assert stdlib.read_bytes() == before


def record_hash(data: bytes) -> str:
    return "sha256=" + base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b"=").decode()


def test_shrink_wheel_updates_the_record(tmp_path: Path) -> None:
    metadata = b"Metadata-Version: 2.4\nName: pkg\nVersion: 1.0\n"
    record = (
        f"pkg/__init__.py,{record_hash(MODULE)},{len(MODULE)}\n"
        f"pkg-1.0.dist-info/METADATA,{record_hash(metadata)},{len(metadata)}\n"
        "pkg-1.0.dist-info/RECORD,,\n"
    )
    wheel = make_zip(
        tmp_path / "pkg-1.0-py3-none-any.whl",
        {
            "pkg/__init__.py": MODULE,
            "pkg-1.0.dist-info/METADATA": metadata,
            "pkg-1.0.dist-info/RECORD": record.encode(),
        },
    )

    shrink_python.shrink_wheel(wheel)

    minified = shrink_python.minify(MODULE)
    with zipfile.ZipFile(wheel) as archive:
        assert archive.read("pkg/__init__.py") == minified
        assert archive.read("pkg-1.0.dist-info/METADATA") == metadata
        assert archive.read("pkg-1.0.dist-info/RECORD").decode() == (
            f"pkg/__init__.py,{record_hash(minified)},{len(minified)}\n"
            f"pkg-1.0.dist-info/METADATA,{record_hash(metadata)},{len(metadata)}\n"
            "pkg-1.0.dist-info/RECORD,,\n"
        )
