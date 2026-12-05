from pathlib import Path

from app.analysis import analyze_files

FIXTURES = Path(__file__).parent / "fixtures"


def test_broken_files_are_skipped_and_the_rest_continue():
    files = [
        {"path": "pkg/core.py", "language": "python"},
        {"path": "broken.py", "language": "python"},
        {"path": "app.py", "language": "python"},
    ]
    analysed, skipped = analyze_files(FIXTURES / "sample_py", files)
    assert [f.path for f in analysed] == ["pkg/core.py", "app.py"]
    assert len(skipped) == 1
    assert skipped[0].path == "broken.py"
    assert "syntax error" in skipped[0].reason


def test_files_outside_the_repository_are_refused():
    files = [
        {"path": "../sample_js/lib/utils.js", "language": "javascript"},
        {"path": "/etc/hosts", "language": "python"},
    ]
    analysed, skipped = analyze_files(FIXTURES / "sample_py", files)
    assert analysed == []
    assert all("outside the repository" in s.reason for s in skipped)


def test_missing_files_and_unknown_languages_are_reported():
    files = [
        {"path": "does_not_exist.py", "language": "python"},
        {"path": "app.py", "language": "ruby"},
    ]
    analysed, skipped = analyze_files(FIXTURES / "sample_py", files)
    assert analysed == []
    assert skipped[0].reason.startswith("Could not read file")
    assert skipped[1].reason == "Unsupported language: ruby"
