from pathlib import Path

from app.analysis import analyze_files
from app.graph import build_graph, resolve_imports

FIXTURES = Path(__file__).parent / "fixtures"


def graph_for(root: Path, files: list[tuple[str, str]]):
    analysed, _ = analyze_files(root, [{"path": p, "language": lang} for p, lang in files])
    resolutions = resolve_imports(analysed)
    return build_graph(analysed, resolutions), resolutions


def test_python_imports_become_the_expected_edges():
    files = [("app.py", "python"), ("pkg/__init__.py", "python"), ("pkg/core.py", "python"), ("pkg/utils.py", "python")]
    graph, resolutions = graph_for(FIXTURES / "sample_py", files)

    assert set(graph.edges) == {
        ("app.py", "pkg/core.py"),  # import pkg.core
        ("app.py", "pkg/utils.py"),  # from pkg import utils  -> the submodule file
        ("pkg/__init__.py", "pkg/core.py"),  # from .core import simple
        ("pkg/core.py", "pkg/utils.py"),  # from . import utils / from .utils import helper
    }
    # Both import statements are kept on the one edge they create.
    assert graph.edges["pkg/core.py", "pkg/utils.py"]["statements"] == ["from . import utils", "from .utils import helper"]

    core = {r.module: r for r in resolutions["pkg/core.py"]}
    assert (core["os"].status, core["os"].external_kind) == ("external", "standard library")
    assert core["outside"].status == "unresolved"  # `from ..outside` points above the repository


def test_python_src_layout_and_test_folders(tmp_path):
    def write(path: str, text: str = ""):
        (tmp_path / path).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / path).write_text(text)

    write("src/mylib/__init__.py")
    write("src/mylib/a.py", "from mylib import b\nimport requests\n")
    write("src/mylib/b.py")
    write("tests/test_a.py", "import mylib.a\nfrom helpers import make\n")
    write("tests/helpers.py", "def make():\n    pass\n")
    files = [(p, "python") for p in ["src/mylib/__init__.py", "src/mylib/a.py", "src/mylib/b.py", "tests/test_a.py", "tests/helpers.py"]]
    graph, resolutions = graph_for(tmp_path, files)

    assert set(graph.edges) == {
        ("src/mylib/a.py", "src/mylib/b.py"),  # found through the src/ source root
        ("tests/test_a.py", "src/mylib/a.py"),
        ("tests/test_a.py", "tests/helpers.py"),  # found next to the importing file
    }
    external = [r for r in resolutions["src/mylib/a.py"] if r.status == "external"]
    assert [(r.external, r.external_kind) for r in external] == [("requests", "third-party")]


def test_javascript_imports_become_the_expected_edges():
    files = [("app.js", "javascript"), ("lib/utils.js", "javascript"), ("lib/Button.jsx", "javascript"), ("lib/shapes/index.js", "javascript")]
    graph, resolutions = graph_for(FIXTURES / "sample_js", files)

    assert set(graph.edges) == {
        ("app.js", "lib/utils.js"),  # './lib/utils'    -> adds .js
        ("app.js", "lib/Button.jsx"),  # './lib/Button'   -> adds .jsx
        ("app.js", "lib/shapes/index.js"),  # './lib/shapes'   -> folder index
        ("lib/shapes/index.js", "lib/utils.js"),  # '../utils.js'
    }
    by_module = {r.module: r for r in resolutions["app.js"]}
    assert (by_module["lodash/fp"].external, by_module["lodash/fp"].external_kind) == ("lodash", "third-party")
    assert by_module["@babel/core/lib/transform"].external == "@babel/core"
    assert (by_module["node:fs"].external, by_module["node:fs"].external_kind) == ("fs", "built-in")
    assert by_module["./lib/does-not-exist"].status == "unresolved"


def test_javascript_import_of_the_repository_root():
    # Test folders often load the package with require('..'), which means the root index.js.
    files = [("index.js", "javascript"), ("lib/utils.js", "javascript"), ("test/lib.test.js", "javascript")]
    graph, _ = graph_for(FIXTURES / "sample_js", files)

    assert set(graph.edges) == {("index.js", "lib/utils.js"), ("test/lib.test.js", "index.js")}
    assert graph.edges["test/lib.test.js", "index.js"]["statements"] == ["require('..')", "require('../')"]


def test_files_without_imports_are_still_nodes():
    graph, _ = graph_for(FIXTURES / "sample_py", [("pkg/utils.py", "python")])
    assert list(graph.nodes) == ["pkg/utils.py"]
    assert graph.number_of_edges() == 0
