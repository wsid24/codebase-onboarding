from pathlib import Path

from app.analysis.js_analyzer import analyze_javascript

FIXTURES = Path(__file__).parent / "fixtures" / "sample_js"


def analyse(relative: str):
    return analyze_javascript(relative, (FIXTURES / relative).read_bytes())


def test_complexity_matches_hand_calculation():
    result = analyse("lib/utils.js")
    complexity = [(f.qualname, f.complexity) for f in result.functions]
    assert complexity == [
        ("lazy", 1),
        ("classify", 4),
        ("pick", 2),
        ("loops", 5),
        ("<anonymous>", 2),  # the callback passed to items.map
        ("Shape.area", 4),
        ("module.exports.run", 2),
    ]
    assert result.module_complexity == 2
    assert not result.partial_parse


def test_function_kinds():
    kinds = {f.qualname: f.kind for f in analyse("lib/utils.js").functions}
    assert kinds["classify"] == "function"
    assert kinds["pick"] == "arrow function"
    assert kinds["Shape.area"] == "method"
    assert kinds["<anonymous>"] == "arrow function"


def test_imports_of_every_style_are_found():
    imports = [(i.kind, i.module, i.names) for i in analyse("lib/utils.js").imports]
    assert imports == [
        ("import", "fs", ["fs"]),
        ("import", "path", ["join", "resolve"]),
        ("import", "./helpers.js", ["* as helpers"]),
        ("export-from", "./format", []),
        ("require", "./config", []),
        ("dynamic", "./lazy.js", []),
    ]


def test_jsx_is_supported():
    result = analyse("lib/Button.jsx")
    assert [(f.name, f.complexity) for f in result.functions] == [("Button", 2)]
    assert [i.module for i in result.imports] == ["react"]
    assert not result.partial_parse


def test_broken_file_is_flagged_but_still_analysed():
    result = analyse("broken.js")
    assert result.partial_parse
