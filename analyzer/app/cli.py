"""Terminal tool to try the analysis without the website.

Usage (from the analyzer folder, with the virtual environment's Python):
    python -m app.cli <folder> [--top 10] [--complexity max|sum] [--weights 0.25,0.25,0.25,0.25] [--json out.json]
    python -m app.cli <folder> --manifest -      # read the file list (JSON) from stdin, as sent by Node.js

Easiest from the project root (downloads the repo first):
    npm run analyze -- https://github.com/psf/requests
"""
import argparse
import json
import sys
from pathlib import Path

from .pipeline import analyze_repository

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


def parse_weights(text: str | None) -> dict | None:
    if not text:
        return None
    values = [float(v) for v in text.split(",")]
    if len(values) != 4:
        sys.exit("--weights needs 4 numbers: complexity,fan_in,fan_out,betweenness")
    return dict(zip(("complexity", "fan_in", "fan_out", "betweenness"), values))


def print_report(result: dict, top: int) -> None:
    stats, files = result["stats"], result["files"]
    by_language: dict[str, int] = {}
    for f in files:
        by_language[f["language"]] = by_language.get(f["language"], 0) + 1

    print(f"\nAnalysed {stats['files_analysed']} files in {stats['duration_ms']} ms  "
          f"({', '.join(f'{k}: {v}' for k, v in sorted(by_language.items())) or 'none'})")
    print(f"Functions       : {stats['functions']}")
    print(f"Lines of code   : {stats['lines_of_code']:,}")
    print(f"Dependencies    : {stats['internal_edges']} links between files  "
          f"(+ {stats['unresolved_imports']} imports that could not be matched to a file)")
    print(f"Circular groups : {len(result['cycles'])}")
    for group in result["cycles"][:3]:
        print(f"    {' <-> '.join(group[:6])}{' ...' if len(group) > 6 else ''}")
    print(f"Skipped files   : {stats['files_skipped']}")
    for s in result["skipped_files"]:
        print(f"    {s['path']}  ->  {s['reason']}")

    third_party = [d for d in result["external_deps"] if d["kind"] == "third-party"]
    if third_party:
        print("Outside packages: " + ", ".join(f"{d['name']} ({d['files']})" for d in third_party[:10]))

    functions = [(fn, f["path"]) for f in files for fn in f["functions"]]
    print(f"\nTop {top} most complex functions (cyclomatic complexity):")
    print(f"  {'CC':>3}  {'Function':<40} Location")
    for fn, path in sorted(functions, key=lambda x: -x[0]["complexity"])[:top]:
        print(f"  {fn['complexity']:>3}  {fn['qualname'][:40]:<40} {path}:{fn['start_line']}")

    config = result["risk_config"]
    w = config["weights"]
    print(f"\nTop {top} refactor-priority files (risk score 0-100; complexity = {config['complexity_mode']}; "
          f"weights C {w['complexity']:.2f} / In {w['fan_in']:.2f} / Out {w['fan_out']:.2f} / Btw {w['betweenness']:.2f}):")
    print(f"  {'#':>2}  {'Risk':>4}  {'C':>3}  {'In':>3}  {'Out':>3}  {'Btw':>5}  File")
    complexity_field = "complexity_max" if config["complexity_mode"] == "max" else "complexity_sum"
    for f in files[:top]:
        print(f"  {f['risk_rank']:>2}  {f['risk_score'] * 100:>4.0f}  {f[complexity_field]:>3}  {f['fan_in']:>3}  "
              f"{f['fan_out']:>3}  {f['betweenness']:>5.3f}  {f['path']}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Analyse Python/JavaScript files in a folder.")
    parser.add_argument("folder", type=Path)
    parser.add_argument("--top", type=int, default=10, help="how many functions/files to list")
    parser.add_argument("--manifest", help="'-' to read the file list as JSON from stdin")
    parser.add_argument("--complexity", choices=["max", "sum"], default="max", help="file complexity used in the risk score")
    parser.add_argument("--weights", help="four weights: complexity,fan_in,fan_out,betweenness")
    parser.add_argument("--json", type=Path, help="also save the full result to this JSON file")
    args = parser.parse_args()

    if not args.folder.is_dir():
        sys.exit(f"Not a folder: {args.folder}")

    files = json.load(sys.stdin) if args.manifest == "-" else find_code_files(args.folder)
    result = analyze_repository(args.folder, files, parse_weights(args.weights), args.complexity)
    print_report(result, args.top)
    if args.json:
        args.json.write_text(json.dumps(result, indent=2))
        print(f"\nFull result saved to {args.json}")


if __name__ == "__main__":
    main()
