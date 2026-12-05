"""Python analyzer service.

The Node.js backend calls this service to analyse a downloaded repository
(read the code, build the dependency graph, compute complexity and risk).
It only listens on 127.0.0.1, so it is reachable from this machine only.
"""
from pathlib import Path

from fastapi import FastAPI, HTTPException

from .pipeline import analyze_repository
from .schemas import AnalyzeRequest

app = FastAPI(
    title="Codebase Analyzer Service",
    description="Static analysis, dependency graph and risk scoring for the Codebase Onboarding Platform.",
    version="0.2.0",
)


@app.get("/health")
def health():
    """Lets the Node.js backend check that this service is running."""
    return {"status": "ok", "service": "analyzer"}


@app.post("/analyze")
def analyze(request: AnalyzeRequest):
    """Analyses a downloaded repository.

    Steps: read every file (functions, imports, cyclomatic complexity) → match imports to files →
    build the dependency graph → fan-in, fan-out, betweenness, circular groups → risk score (Eq. 5.2).

    Returns `files` (sorted by risk, highest first), `edges`, `cycles`, `external_deps`,
    `skipped_files`, `risk_config` and `stats`.
    """
    root = Path(request.repo_path)
    if not root.is_absolute() or not root.is_dir():
        raise HTTPException(status_code=400, detail="repo_path must be the absolute path of an existing folder")

    files = [f.model_dump() for f in request.files]
    options = request.options
    return analyze_repository(root, files, options.weights.model_dump(), options.complexity_mode)
