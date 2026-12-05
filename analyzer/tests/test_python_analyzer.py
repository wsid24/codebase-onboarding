from pathlib import Path

import pytest
from radon.complexity import cc_visit

from app.analysis import ParseError
from app.analysis.python_analyzer import analyze_python

FIXTURES = Path(__file__).parent / "fixtures" / "sample_py"


def analyse(relative: str):
    return analyze_python(relative, (FIXTURES / relative).read_bytes())


def test_complexity_matches_hand_calculation():
    result = analyse("pkg/core.py")
    complexity = {f.qualname: f.complexity for f in result.functions}
    assert complexity == {
        "simple": 1,
        "branches": 4,
        "loops": 6,
        "errors": 4,
        "outer": 2,
        "outer.inner": 3,
        "Processor.run": 3,
        "Processor.fetch": 4,
    }
    assert result.module_complexity == 2
    assert result.complexity_sum == 2 + 27
    assert result.complexity_max == 6


def test_function_kinds_and_lines():
    functions = {f.qualname: f for f in analyse("pkg/core.py").functions}
    assert functions["simple"].kind == "function"
    assert functions["Processor.run"].kind == "method"
    assert functions["outer.inner"].kind == "nested function"
    assert functions["simple"].start_line == 12
    assert functions["simple"].end_line == 13


def test_complexity_agrees_with_radon():
    """Our own counter must give the same numbers as the standard `radon` library."""
    source = (FIXTURES / "pkg/core.py").read_text()
    ours = {(f.name, f.start_line): f.complexity for f in analyse("pkg/core.py").functions}

    def radon_functions(blocks):
        for block in blocks:
            if hasattr(block, "methods"):  # a class: look at its methods
                yield from radon_functions(block.methods)
            else:
                yield block
                yield from radon_functions(block.closures)

    radon = {(b.name, b.lineno): b.complexity for b in radon_functions(cc_visit(source))}
    assert ours == radon


def test_imports_are_extracted():
    imports = [(i.kind, i.module, i.names, i.level) for i in analyse("pkg/core.py").imports]
    assert imports == [
        ("import", "os", [], 0),
        ("import", "json", [], 0),
        ("from", "collections", ["OrderedDict", "defaultdict"], 0),
        ("from", "", ["utils"], 1),
        ("from", "utils", ["helper"], 1),
        ("from", "outside", ["thing"], 2),
    ]


def test_imports_inside_functions_are_found():
    imports = [(i.module, i.line) for i in analyse("app.py").imports]
    assert imports == [("pkg.core", 1), ("pkg", 2), ("sys", 6)]


def test_lines_of_code_ignore_blank_lines():
    assert analyse("app.py").loc == 5


def test_syntax_error_raises_parse_error():
    with pytest.raises(ParseError, match="syntax error at line 1"):
        analyse("broken.py")
