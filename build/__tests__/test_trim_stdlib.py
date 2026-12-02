from __future__ import annotations

import zipfile
from typing import TYPE_CHECKING

import pytest

import trim_stdlib

if TYPE_CHECKING:
    from pathlib import Path


def make_stdlib(tmp_path: Path, names: list[str]) -> Path:
    stdlib = tmp_path / "python_stdlib.zip"
    with zipfile.ZipFile(stdlib, "w", zipfile.ZIP_DEFLATED) as archive:
        for name in names:
            archive.writestr(name, "" if name.endswith("/") else f"# {name}\n")
    return stdlib


def every_excluded_entry() -> list[str]:
    return [
        name if name.endswith(".py") else f"{name}/__init__.py"
        for name in sorted(trim_stdlib.EXCLUDED)
    ]


def test_keeps_everything_else(tmp_path: Path) -> None:
    kept = ["email/", "email/__init__.py", "pdb_helper.py", "re/__init__.py", "typing.py"]
    stdlib = make_stdlib(tmp_path, [*kept, "unittest/", *every_excluded_entry()])

    trim_stdlib.trim(stdlib)

    with zipfile.ZipFile(stdlib) as archive:
        assert archive.namelist() == kept
        assert archive.read("typing.py") == b"# typing.py\n"
        assert archive.getinfo("typing.py").compress_type == zipfile.ZIP_DEFLATED
    assert list(tmp_path.iterdir()) == [stdlib]


def test_stops_when_an_excluded_module_is_gone(tmp_path: Path) -> None:
    stdlib = make_stdlib(tmp_path, ["typing.py", *every_excluded_entry()[1:]])
    before = stdlib.read_bytes()

    with pytest.raises(SystemExit, match=r"has no _pyrepl: update EXCLUDED"):
        trim_stdlib.trim(stdlib)

    assert stdlib.read_bytes() == before
