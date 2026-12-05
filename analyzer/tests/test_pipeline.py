import json
from pathlib import Path

from app.pipeline import analyze_repository

FIXTURES = Path(__file__).parent / "fixtures"


def test_full_pipeline_on_the_python_fixture():
    files = [
        {"path": "app.py", "language": "python"},
        {"path": "broken.py", "language": "python"},
        {"path": "pkg/__init__.py", "language": "python"},
        {"path": "pkg/core.py", "language": "python", "isTest": False},
        {"path": "pkg/utils.py", "language": "python"},
    ]
    result = analyze_repository(FIXTURES / "sample_py", files)

    assert result["stats"]["files_analysed"] == 4
    assert result["skipped_files"] == [{"path": "broken.py", "reason": "Python syntax error at line 1: invalid syntax"}]
    assert result["stats"]["internal_edges"] == 4
    assert result["stats"]["unresolved_imports"] == 1  # from ..outside import thing

    ranks = sorted(f["risk_rank"] for f in result["files"])
    assert ranks == [1, 2, 3, 4]
    assert result["files"][0]["risk_rank"] == 1  # files are returned in risk order
    # pkg/core.py has the most complex code and the most links, so it is the top priority.
    assert result["files"][0]["path"] == "pkg/core.py"

    names = {(d["name"], d["kind"]) for d in result["external_deps"]}
    assert {("os", "standard library"), ("json", "standard library"), ("sys", "standard library")} <= names

    json.dumps(result)  # everything must be JSON-ready for the Node.js backend
