"""The full analysis of one downloaded repository:

    read the code -> resolve imports -> build the graph -> graph metrics -> risk score

The Node.js backend sends the folder and the list of code files; this returns plain JSON-ready data.
"""
import time
from dataclasses import asdict
from pathlib import Path

from .analysis import analyze_files
from .graph import build_graph, compute_metrics, find_cycles, resolve_imports, score_files


def analyze_repository(
    repo_root: Path,
    files: list[dict],
    weights: dict[str, float] | None = None,
    complexity_mode: str = "max",
) -> dict:
    started = time.perf_counter()

    analysed, skipped = analyze_files(repo_root, files)
    resolutions = resolve_imports(analysed)
    graph = build_graph(analysed, resolutions)
    metrics = compute_metrics(graph)
    is_test = {f["path"]: bool(f.get("isTest", False)) for f in files}

    rows = []
    for file in analysed:
        rows.append(
            {
                "path": file.path,
                "language": file.language,
                "is_test": is_test.get(file.path, False),
                "loc": file.loc,
                "num_functions": len(file.functions),
                "module_complexity": file.module_complexity,
                "complexity_sum": file.complexity_sum,
                "complexity_max": file.complexity_max,
                "complexity_avg": file.complexity_avg,
                "partial_parse": file.partial_parse,
                **metrics[file.path],
                "functions": [asdict(fn) for fn in file.functions],
                "imports": [
                    {
                        "raw": r.raw,
                        "line": r.line,
                        "module": r.module,
                        "status": r.status,
                        "resolved_path": r.resolved_path,
                        "external": r.external,
                        "external_kind": r.external_kind,
                    }
                    for r in resolutions[file.path]
                ],
            }
        )
    risk_config = score_files(rows, weights, complexity_mode)
    rows.sort(key=lambda r: r["risk_rank"])

    # Outside packages: how many files use each one.
    external: dict[tuple[str, str], set[str]] = {}
    unresolved = 0
    for path, imports in resolutions.items():
        for r in imports:
            if r.status == "external":
                external.setdefault((r.external, r.external_kind), set()).add(path)
            elif r.status == "unresolved":
                unresolved += 1
    external_deps = sorted(
        ({"name": name, "kind": kind, "files": len(users)} for (name, kind), users in external.items()),
        key=lambda d: (-d["files"], d["name"]),
    )

    edges = [{"source": s, "target": t, "statements": data["statements"]} for s, t, data in graph.edges(data=True)]
    edges.sort(key=lambda e: (e["source"], e["target"]))

    return {
        "files": rows,
        "edges": edges,
        "cycles": find_cycles(graph),
        "external_deps": external_deps,
        "skipped_files": [asdict(s) for s in skipped],
        "risk_config": risk_config,
        "stats": {
            "files_analysed": len(analysed),
            "files_skipped": len(skipped),
            "functions": sum(r["num_functions"] for r in rows),
            "lines_of_code": sum(r["loc"] for r in rows),
            "internal_edges": graph.number_of_edges(),
            "unresolved_imports": unresolved,
            "partial_parse_files": sum(1 for r in rows if r["partial_parse"]),
            "duration_ms": round((time.perf_counter() - started) * 1000),
        },
    }
