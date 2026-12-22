from __future__ import annotations

import io
import sys
import traceback
from pathlib import Path
from textwrap import dedent

import pytest

import minify_python

PYODIDE = Path(__file__).parents[2] / "src" / "engine" / "pyodide"


def minify(source: str) -> str:
    return minify_python.minify(dedent(source).encode()).decode()


def test_drops_comments_docstrings_and_indentation() -> None:
    minified = minify('''\
        """A module."""  # noqa: D400
        import os  # A comment.

        class Point:
            """A point.

            In two dimensions.
            """
            x: int
            """An attribute."""

            def norm(self) -> int:
                # Not negative.
                return max(
                    self.x,  # Another comment.
                    0,
                ) + \\
                    1
        ''')
    assert {number: line for number, line in enumerate(minified.split("\n"), 1) if line} == {
        2: "import os",
        4: "class Point:",
        9: " x: int",
        12: " def norm(self) -> int:",
        14: "  return max(",
        15: "self.x,",
        16: "0,",
        17: ") + \\",
        18: "1",
    }


def test_leaves_a_statement_where_only_strings_were() -> None:
    assert minify('def f():\n    """One."""\n    """Two."""\nf()\n') == "def f():\n 0\n\nf()"


def test_indents_a_line_with_only_a_backslash() -> None:
    source = "def f():\n    x = 1\n    \\\n    return x + \\\n        \\\n        1\n"
    assert minify(source) == "def f():\n x = 1\n \\\n return x + \\\n\\\n1"


def test_keeps_a_string_that_shares_its_line() -> None:
    source = 'def f(): "One."; return 1'
    assert minify(source) == source


def test_keeps_the_docstrings_of_a_module_that_reads_its_own() -> None:
    source = '"""Usage."""\nprint(__doc__)'
    assert minify(source) == source


def test_keeps_the_inside_of_strings() -> None:
    source = '''\
X = """
    # Not a comment.
  é
"""; Y = f"""{X
    }  # Not a comment.
    {  X = }"""'''
    assert minify(source) == source


def test_reads_the_encoding_declaration() -> None:
    source = '# -*- coding: latin-1 -*-\nX = "é"\n'.encode("latin-1")
    assert minify_python.minify(source).decode() == '\nX = "é"'


def test_stops_when_the_code_would_change(monkeypatch: pytest.MonkeyPatch) -> None:
    def drop_layout(lines: list[str]) -> None:
        lines.insert(0, "")

    monkeypatch.setattr(minify_python, "_drop_layout", drop_layout)
    with pytest.raises(ValueError, match="moved its lines"):
        minify("x = 1\n")


def test_keeps_tracebacks() -> None:
    source = '''\
    """A module."""

    def outer():
        """Call inner."""
        # Here.
        return inner(
            1,  # The argument.
            missing,
        )

    outer()
    '''

    def frames(source: str) -> list[tuple[str, int | None, int | None]]:
        with pytest.raises(NameError) as error:
            exec(compile(source, "module", "exec"), {})  # noqa: S102
        return [
            (frame.name, frame.lineno, frame.end_lineno)
            for frame in traceback.extract_tb(error.tb)
            if frame.filename == "module"
        ]

    expected = [("<module>", 11, 11), ("outer", 6, 6)]
    assert frames(dedent(source)) == frames(minify(source)) == expected


@pytest.mark.parametrize("name", ["glue.py", "unpack.py"])
def test_minifies_the_worker_modules(name: str) -> None:
    source = (PYODIDE / name).read_bytes()
    assert len(minify_python.minify(source)) < len(source)


def test_reads_stdin_and_writes_stdout(
    monkeypatch: pytest.MonkeyPatch, capsysbinary: pytest.CaptureFixture[bytes]
) -> None:
    source = "def run():\n    return 'é'\n"
    stdin = io.TextIOWrapper(io.BytesIO(source.encode()), encoding="ascii")
    monkeypatch.setattr(sys, "stdin", stdin)
    minify_python.main()
    assert capsysbinary.readouterr().out == "def run():\n return 'é'".encode()
