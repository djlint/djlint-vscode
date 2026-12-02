"""Drop from Pyodide's standard library what a djLint rule has no use for.

Usage: python trim_stdlib.py PYTHON_STDLIB_ZIP

The zip is rewritten in place. Debuggers, REPLs, profilers and test runners go,
and so do the clients and servers that need sockets and the sqlite3 package,
which needs a library Pyodide doesn't have. A rule module can import anything
else, so the rest stays, multiprocessing included: it imports fine in Pyodide,
it just can't start a process.
"""

from __future__ import annotations

import sys
import zipfile
from pathlib import Path

EXCLUDED = frozenset({
    "_pyrepl",
    "cProfile.py",
    "doctest.py",
    "ftplib.py",
    "imaplib.py",
    "mailbox.py",
    "pdb.py",
    "pickletools.py",
    "poplib.py",
    "profile.py",
    "pstats.py",
    "pydoc.py",
    "smtplib.py",
    "sqlite3",
    "tabnanny.py",
    "trace.py",
    "unittest",
    "wsgiref",
    "xmlrpc",
    "zipapp.py",
})


def trim(stdlib: Path) -> None:
    trimmed = stdlib.with_suffix(".trimmed")
    with zipfile.ZipFile(stdlib) as source:
        entries = source.infolist()
        missing = EXCLUDED - {entry.filename.split("/", 1)[0] for entry in entries}
        if missing:
            msg = f"{stdlib} has no {', '.join(sorted(missing))}: update EXCLUDED"
            raise SystemExit(msg)
        with zipfile.ZipFile(trimmed, "w") as target:
            for entry in entries:
                if entry.filename.split("/", 1)[0] not in EXCLUDED:
                    target.writestr(entry, source.read(entry), compresslevel=9)
    trimmed.replace(stdlib)


def main() -> None:
    trim(Path(sys.argv[1]))


if __name__ == "__main__":
    main()
