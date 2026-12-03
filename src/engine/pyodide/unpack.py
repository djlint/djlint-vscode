"""Unpack djLint and the packages it needs, for the worker.

Pyodide's unpackArchive takes no zip compressed whole.
"""

from __future__ import annotations

import importlib
import io
import site
import zipfile
from compression import zstd
from pathlib import Path


def unpack(archive: str) -> None:
    """Unpack the zip compressed with zstd into site-packages, then delete it."""
    path = Path(archive)
    with zipfile.ZipFile(io.BytesIO(zstd.decompress(path.read_bytes()))) as packages:
        packages.extractall(site.getsitepackages()[0])
    path.unlink()
    importlib.invalidate_caches()
