"""Static analysis: turns source files into functions, imports and complexity numbers."""
from pathlib import Path

from .js_analyzer import analyze_javascript
from .models import FileAnalysis, FunctionInfo, ImportInfo, ParseError, SkippedFile
from .python_analyzer import analyze_python

ANALYZERS = {"python": analyze_python, "javascript": analyze_javascript}

__all__ = ["analyze_file", "analyze_files", "FileAnalysis", "FunctionInfo", "ImportInfo", "ParseError", "SkippedFile"]


def analyze_file(repo_root: Path, relative_path: str, language: str) -> FileAnalysis:
    """Reads and analyses one file of the repository. Raises ParseError for unusable files."""
    analyzer = ANALYZERS.get(language)
    if analyzer is None:
        raise ParseError(f"Unsupported language: {language}")

    root = repo_root.resolve()
    full_path = root / relative_path
    # Safety: the file list comes from outside, so never read anything outside the repository
    # and never follow symbolic links (report risk R6).
    if full_path.is_symlink() or not full_path.resolve().is_relative_to(root):
        raise ParseError("File is outside the repository or is a link")
    try:
        data = full_path.read_bytes()
    except OSError as err:
        raise ParseError(f"Could not read file: {err.strerror or err}") from err

    return analyzer(relative_path, data)


def analyze_files(repo_root: Path, files: list[dict]) -> tuple[list[FileAnalysis], list[SkippedFile]]:
    """Analyses every file in the list [{path, language}]. Broken files are skipped and reported (FR3.4)."""
    analysed: list[FileAnalysis] = []
    skipped: list[SkippedFile] = []
    for entry in files:
        try:
            analysed.append(analyze_file(repo_root, entry["path"], entry["language"]))
        except ParseError as err:
            skipped.append(SkippedFile(path=entry["path"], reason=str(err)))
    return analysed, skipped
