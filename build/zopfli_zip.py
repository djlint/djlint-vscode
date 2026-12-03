"""Deflate zip archives with Zopfli, which comes out smaller than zlib's best.

Usage: python zopfli_zip.py ZIP...

Each archive is rewritten in place with the same entries, in the same order and
with the same dates and attributes. Each entry gets the smallest of Zopfli,
zlib at level 9 and no compression: Zopfli wins almost always, but not on every
file.
"""

from __future__ import annotations

import struct
import sys
import zipfile
import zlib
from pathlib import Path
from typing import TYPE_CHECKING

import zopfli.zlib

if TYPE_CHECKING:
    from collections.abc import Callable

_LOCAL_HEADER = struct.Struct("<4s2B4HL2L2H")
_CENTRAL_HEADER = struct.Struct("<4s4B4HL2L5H2L")
_END = struct.Struct("<4s4H2LH")
_VERSION = 20
_UTF8_NAME = 0x800


def _deflate(data: bytes) -> bytes:
    zopfli_stream: bytes = zopfli.zlib.compress(data)
    # The raw deflate stream, without the zlib header and Adler-32 around it.
    return min(zopfli_stream[2:-4], zlib.compress(data, 9, wbits=-15), key=len)


def _dos_date_time(date_time: tuple[int, int, int, int, int, int]) -> tuple[int, int]:
    year, month, day, hour, minute, second = date_time
    return (year - 1980) << 9 | month << 5 | day, hour << 11 | minute << 5 | second // 2


def _unchanged(_name: str, data: bytes) -> bytes:
    return data


def rewrite(archive: Path, edit: Callable[[str, bytes], bytes | None] = _unchanged) -> None:
    """Deflate the entries of `archive` as `edit` returns them, given each name and content.

    An entry it returns None for is dropped.
    """
    with zipfile.ZipFile(archive) as source:
        entries = [
            (info, edited)
            for info in source.infolist()
            if (edited := edit(info.filename, source.read(info))) is not None
        ]
    entry_data = bytearray()
    directory = bytearray()
    for info, data in entries:
        deflated = _deflate(data)
        method, body = (
            (zipfile.ZIP_DEFLATED, deflated)
            if len(deflated) < len(data)
            else (zipfile.ZIP_STORED, data)
        )
        name = info.filename.encode()
        flags = 0 if info.filename.isascii() else _UTF8_NAME
        date, time = _dos_date_time(info.date_time)
        crc = zlib.crc32(data)
        fields = (flags, method, time, date, crc, len(body), len(data), len(name))
        offset = len(entry_data)
        entry_data += _LOCAL_HEADER.pack(b"PK\3\4", _VERSION, 0, *fields, 0) + name + body
        directory += _CENTRAL_HEADER.pack(
            b"PK\1\2",
            _VERSION,
            info.create_system,
            _VERSION,
            0,
            *fields,
            0,
            0,
            0,
            info.internal_attr,
            info.external_attr,
            offset,
        )
        directory += name
    # No ZIP64: struct.error stops an archive too big for the plain format.
    end = _END.pack(b"PK\5\6", 0, 0, len(entries), len(entries), len(directory), len(entry_data), 0)
    archive.write_bytes(entry_data + directory + end)


def main() -> None:
    for archive in sys.argv[1:]:
        rewrite(Path(archive))


if __name__ == "__main__":
    main()
