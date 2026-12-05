"""Terminal tool to try static analysis without the website.

Usage (from the analyzer folder, with the virtual environment's Python):
    python -m app.cli <folder> [--top 10]
    python -m app.cli <folder> --manifest -      # read the file list (JSON) from stdin, as sent by Node.js

Easiest from the project root (downloads the repo first):
    npm run analyze -- https://github.com/psf/requests
"""
import argparse
import json
import sys
import time
from pathlib import Path

from .analysis import analyze_files

LANGUAGE_BY_EXTENSION = {".py": "python", ".js": "javascript", ".jsx": "javascript", ".mjs": "javascript", ".cjs": "javascript"}
SKIP_DIRS = {".git", "node_modules", "venv", ".venv", "__pycache__", "dist", "build", "site-packages"}


def find_code_files(folder: Path) -> list[dict]:
    """Simple file finder for local folders (the real filtering is done by the Node.js backend)."""
    files = []
    for path in sorted(folder.rglob("*")):
        relative = path.relative_to(folder)
        if any(part in SKIP_DIRS for part in relative.parts) or not path.is_file() or path.is_symlink():
            continue
        language = LANGUAGE_BY_EXTENSION.get(path.suffix.lower())
        if language and not path.name.endswith(".min.js"):
            files.append({"path": relative.as_posix(), "language": language})
    return files


def main() -> None:
    parser = argparse.ArgumentParser(description="Analyse Python/JavaScript files in a folder.")
    parser.add_argument("folder", type=Path)
    parser.add_argument("--top", type=int, default=10, help="how many functions/files to list")
    parser.add_argument("--manifest", help="'-' to read the file list as JSON from stdin")
    args = parser.parse_args()

    if not args.folder.is_dir():
        sys.exit(f"Not a folder: {args.folder}")

    files = json.load(sys.stdin) if args.manifest == "-" else find_code_files(args.folder)
    started = time.perf_counter()
    analysed, skipped = analyze_files(args.folder, files)
    seconds = time.perf_counter() - started

    by_language: dict[str, int] = {}
    for f in analysed:
        by_language[f.language] = by_language.get(f.language, 0) + 1
    all_functions = [(fn, f.path) for f in analysed for fn in f.functions]
    partial = [f.path for f in analysed if f.partial_parse]

    print(f"\nAnalysed {len(analysed)} files in {seconds:.2f} s  ({', '.join(f'{k}: {v}' for k, v in sorted(by_language.items())) or 'none'})")
    print(f"Functions found : {len(all_functions)}")
    print(f"Imports found   : {sum(len(f.imports) for f in analysed)}")
    print(f"Lines of code   : {sum(f.loc for f in analysed):,}")
    print(f"Skipped files   : {len(skipped)}")
    for s in skipped:
        print(f"    {s.path}  ->  {s.reason}")
    if partial:
        print(f"Partly parsed   : {len(partial)} JavaScript file(s) with syntax errors")

    print(f"\nTop {args.top} most complex functions (cyclomatic complexity):")
    print(f"  {'CC':>3}  {'Function':<40} Location")
    for fn, path in sorted(all_functions, key=lambda x: -x[0].complexity)[: args.top]:
        print(f"  {fn.complexity:>3}  {fn.qualname[:40]:<40} {path}:{fn.start_line}")

    print(f"\nTop {args.top} most complex files (total = top-level code + all functions):")
    print(f"  {'Total':>5}  {'Max':>4}  {'Funcs':>5}  File")
    for f in sorted(analysed, key=lambda x: -x.complexity_sum)[: args.top]:
        print(f"  {f.complexity_sum:>5}  {f.complexity_max:>4}  {len(f.functions):>5}  {f.path}")


if __name__ == "__main__":
    main()
