from __future__ import annotations

import zipfile
from typing import TYPE_CHECKING

import zopfli_zip

if TYPE_CHECKING:
    from pathlib import Path

TEXT = b"Lorem ipsum dolor sit amet. " * 200


def test_keeps_the_entries_and_deflates_them_smaller(tmp_path: Path) -> None:
    archive = tmp_path / "archive.zip"
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as source:
        script = zipfile.ZipInfo("bin/run.sh", date_time=(2024, 2, 29, 13, 37, 58))
        script.external_attr = 0o100755 << 16
        source.writestr(script, TEXT)
        source.writestr("dir/", b"")
        source.writestr("données.txt", TEXT[::-1])
        source.writestr("tiny", b"x")
    with zipfile.ZipFile(archive) as source:
        before = [(info, source.read(info)) for info in source.infolist()]

    zopfli_zip.rewrite(archive)

    with zipfile.ZipFile(archive) as rewritten:
        assert rewritten.testzip() is None
        after = rewritten.infolist()
        assert [(info.filename, rewritten.read(info)) for info in after] == [
            (info.filename, data) for info, data in before
        ]
        for (old, _), new in zip(before, after, strict=True):
            assert (new.date_time, new.create_system, new.external_attr) == (
                old.date_time,
                old.create_system,
                old.external_attr,
            )
        assert after[0].compress_type == zipfile.ZIP_DEFLATED
        assert after[0].compress_size < before[0][0].compress_size
        assert after[3].compress_type == zipfile.ZIP_STORED


def test_writes_what_edit_returns(tmp_path: Path) -> None:
    archive = tmp_path / "archive.zip"
    with zipfile.ZipFile(archive, "w") as source:
        source.writestr("a.py", TEXT)
        source.writestr("b.py", TEXT)

    zopfli_zip.rewrite(archive, lambda name, data: b"x = 1" if name == "a.py" else data)

    with zipfile.ZipFile(archive) as rewritten:
        assert rewritten.namelist() == ["a.py", "b.py"]
        assert rewritten.read("a.py") == b"x = 1"
        assert rewritten.read("b.py") == TEXT
