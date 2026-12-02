"""Drop from Pyodide's standard library what no djLint rule would import.

Usage: python trim_stdlib.py PYTHON_STDLIB_ZIP

The zip is rewritten in place, with Zopfli. What goes are tools that nothing
imports from code: the profilers, pydoc, trace, tabnanny, pickletools and
zipapp; and the clients and servers of network protocols, which need sockets
that Pyodide doesn't have. Everything else stays, as a rule module can import
it and it works in Pyodide, even if only as far as the import.
"""

from __future__ import annotations

import sys
import zipfile
from pathlib import Path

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


def _top_level(name: str) -> str:
    return name.split("/", 1)[0]


def trim(stdlib: Path) -> None:
    with zipfile.ZipFile(stdlib) as archive:
        missing = EXCLUDED - {_top_level(name) for name in archive.namelist()}
    if missing:
        msg = f"{stdlib} has no {', '.join(sorted(missing))}: update EXCLUDED"
        raise SystemExit(msg)
    rewrite(stdlib, lambda name: _top_level(name) not in EXCLUDED)


def main() -> None:
    trim(Path(sys.argv[1]))


if __name__ == "__main__":
    main()
