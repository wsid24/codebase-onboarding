from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
SAMPLE_PY = Path(__file__).parent / "fixtures" / "sample_py"


def test_analyze_endpoint_returns_the_full_result():
    body = {
        "repo_path": str(SAMPLE_PY.resolve()),
        "files": [
            {"path": "app.py", "language": "python"},
            {"path": "pkg/__init__.py", "language": "python"},
            {"path": "pkg/core.py", "language": "python"},
            {"path": "pkg/utils.py", "language": "python", "isTest": True},
        ],
        "options": {"complexity_mode": "sum", "weights": {"complexity": 2, "fan_in": 2, "fan_out": 0, "betweenness": 0}},
    }
    res = client.post("/analyze", json=body)
    assert res.status_code == 200
    data = res.json()
    assert set(data) == {"files", "edges", "cycles", "external_deps", "skipped_files", "risk_config", "stats"}
    assert data["stats"]["files_analysed"] == 4
    assert data["risk_config"] == {
        "weights": {"complexity": 0.5, "fan_in": 0.5, "fan_out": 0.0, "betweenness": 0.0},
        "complexity_mode": "sum",
    }
    assert next(f for f in data["files"] if f["path"] == "pkg/utils.py")["is_test"] is True


def test_options_are_optional():
    res = client.post("/analyze", json={"repo_path": str(SAMPLE_PY.resolve()), "files": [{"path": "app.py", "language": "python"}]})
    assert res.status_code == 200
    assert res.json()["risk_config"]["complexity_mode"] == "max"


def test_bad_requests_are_rejected():
    files = [{"path": "app.py", "language": "python"}]
    assert client.post("/analyze", json={"repo_path": "relative/folder", "files": files}).status_code == 400
    assert client.post("/analyze", json={"repo_path": str(SAMPLE_PY / "missing"), "files": files}).status_code == 400
    # Unsupported language, negative weight, unknown complexity mode: rejected by Pydantic (422).
    root = str(SAMPLE_PY.resolve())
    assert client.post("/analyze", json={"repo_path": root, "files": [{"path": "a.rb", "language": "ruby"}]}).status_code == 422
    assert client.post("/analyze", json={"repo_path": root, "files": files, "options": {"weights": {"complexity": -1}}}).status_code == 422
    assert client.post("/analyze", json={"repo_path": root, "files": files, "options": {"complexity_mode": "avg"}}).status_code == 422
