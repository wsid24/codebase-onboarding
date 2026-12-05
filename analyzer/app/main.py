"""Python analyzer service.

The Node.js backend calls this service to analyse a downloaded repository
(read the code, build the dependency graph, compute complexity and risk).
It only listens on 127.0.0.1, so it is reachable from this machine only.
"""
from fastapi import FastAPI

app = FastAPI(
    title="Codebase Analyzer Service",
    description="Static analysis, dependency graph and risk scoring for the Codebase Onboarding Platform.",
    version="0.1.0",
)


@app.get("/health")
def health():
    """Lets the Node.js backend check that this service is running."""
    return {"status": "ok", "service": "analyzer"}
