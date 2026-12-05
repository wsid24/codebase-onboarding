# Codebase Onboarding Platform

An intelligent codebase analysis and developer onboarding platform. Paste a public GitHub repository link and get:

- an interactive **dependency graph** (which file imports which),
- **cyclomatic complexity** per function and per file,
- a **refactor-priority (risk) ranking** built from complexity, fan-in, fan-out and betweenness centrality,
- *(next phase)* **graph-aware question answering**: answers that cite the files they are based on.

Supported languages: Python and JavaScript.

## Architecture

```
React website (Vite + Mantine)      http://localhost:5173
        │  /api/...
        ▼
Node.js backend (Express)           http://localhost:4000
  checks the link, downloads the repo, filters files, tracks progress, saves results
        │  HTTP (local only)
        ▼
Python analyzer (FastAPI)           http://127.0.0.1:8000
  reads the code (AST / Tree-sitter), builds the graph (NetworkX), complexity, risk score
```

## Requirements

- **Node.js 20+**: https://nodejs.org
- **Python 3.10+**: https://www.python.org (on Windows, tick *"Add Python to PATH"* during install)
- **Git**: https://git-scm.com

## First-time setup (Mac and Windows)

From the project folder:

```bash
npm run setup
```

This installs all Node packages, creates the Python environment in `analyzer/.venv`, installs the Python packages, and creates `backend/.env`.

## Run everything

```bash
npm run dev
```

Then open **http://localhost:5173**. Press `Ctrl + C` to stop all three parts.

## Run the tests

```bash
npm test
```

## Try ingestion from the terminal

Downloads a repository, removes junk files, counts the code files, and deletes the download again:

```bash
npm run ingest -- https://github.com/psf/requests
npm run ingest -- https://github.com/expressjs/express --exclude-tests --list
```

Options: `--exclude-tests` (skip test files), `--list` (print every code file), `--keep` (keep the downloaded folder and print where it is).

## Try the code analysis from the terminal

Downloads the repository (Node.js), then reads every code file (Python analyzer) and lists the most complex functions and files:

```bash
npm run analyze -- https://github.com/psf/requests
npm run analyze -- https://github.com/expressjs/express --top 5
npm run analyze -- path/to/a/local/folder
```

Cyclomatic complexity = 1 + decision points (`if`, `elif`, loops, `except`/`catch`, `case`, `and`/`or`/`&&`/`||`/`??`, conditional expressions, comprehension `for`/`if`, `assert`). The exact rules are documented at the top of `analyzer/app/analysis/python_analyzer.py` and `js_analyzer.py`. For Python they match the `radon` library: our numbers are identical for 99.3% of the functions in `psf/requests`, and the only differences come from radon not counting loops inside `assert` statements.

## Running the parts separately (optional)

| Part | Mac / Linux | Windows (PowerShell) |
|---|---|---|
| Analyzer | `cd analyzer && .venv/bin/python -m uvicorn app.main:app --port 8000 --reload` | `cd analyzer; .venv\Scripts\python -m uvicorn app.main:app --port 8000 --reload` |
| Backend | `cd backend && npm run dev` | `cd backend; npm run dev` |
| Frontend | `cd frontend && npm run dev` | `cd frontend; npm run dev` |

The analyzer's auto-generated API docs are at http://127.0.0.1:8000/docs.

## Project structure

```
backend/     Node.js + Express API (ingestion, jobs, results)
analyzer/    Python + FastAPI analysis service (parsing, graph, metrics, risk)
frontend/    React + Vite + Mantine website
scripts/     Cross-platform helper scripts (setup, run Python)
```
