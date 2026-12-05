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

Runs the Node.js backend tests, the Python analyzer tests (pytest) and the frontend risk-formula tests.

## Try ingestion from the terminal

Downloads a repository, removes junk files, counts the code files, and deletes the download again:

```bash
npm run ingest -- https://github.com/psf/requests
npm run ingest -- https://github.com/expressjs/express --exclude-tests --list
```

Options: `--exclude-tests` (skip test files), `--list` (print every code file), `--keep` (keep the downloaded folder and print where it is).

## Try the code analysis from the terminal

Downloads the repository (Node.js), then reads every code file (Python analyzer), builds the dependency graph and prints the most complex functions and the refactor-priority (risk) ranking:

```bash
npm run analyze -- https://github.com/psf/requests
npm run analyze -- https://github.com/expressjs/express --top 5
npm run analyze -- path/to/a/local/folder
npm run analyze -- https://github.com/psf/requests --complexity sum --weights 0.4,0.2,0.2,0.2
npm run analyze -- https://github.com/psf/requests --json result.json   # save the full result
```

**How the risk score is computed** (report Eq. 5.2): for each file we take four numbers:
- **C**, complexity: its most complex function by default, or the total with `--complexity sum`;
- **I**, fan-in: how many project files import it;
- **O**, fan-out: how many project files it imports;
- **B**, betweenness centrality: how often it lies on the shortest path between two other files.

Each number is min-max scaled to 0-1 across the repository. Then `risk = w1·C + w2·I + w3·O + w4·B`, with the weights scaled to add up to 1 (default 0.25 each). The code is in `analyzer/app/graph/risk.py`.

**How imports are matched to files:**
- **Python:** absolute imports are looked up from the repository root, `src/`, and the parent folder of each top-level package. Relative imports (`from . import x`) are resolved from the importing file's package. Standard-library and outside packages are listed separately.
- **JavaScript:** relative paths (`./x`, `../x`) are tried as written, then with `.js/.jsx/.mjs/.cjs`, then as a folder's `index` file. Bare names (`express`, `@babel/core`, `node:fs`) are outside packages.
- **Unmatched imports** are counted and shown, not hidden.

Cyclomatic complexity = 1 + decision points (`if`, `elif`, loops, `except`/`catch`, `case`, `and`/`or`/`&&`/`||`/`??`, conditional expressions, comprehension `for`/`if`, `assert`). The exact rules are documented at the top of `analyzer/app/analysis/python_analyzer.py` and `js_analyzer.py`. For Python they match the `radon` library: our numbers are identical for 99.3% of the functions in `psf/requests`, and the only differences come from radon not counting loops inside `assert` statements.

## Using the website

1. Run `npm run dev` and open http://localhost:5173.
2. Paste a GitHub link (or click an example) and press **Analyse**. The steps Check link → Download → Analyse → Ready show live progress.
3. The dashboard shows:
   - **Summary cards:** files, functions, lines, dependencies, circular groups, skipped files.
   - **Dependency map:**
     - each box is a file; an arrow A → B means A imports B;
     - the colour is the risk score (pale = low, dark red = high);
     - click a file to highlight what it uses (blue) and what uses it (orange);
     - use the search box to jump to a file.
     - it opens zoomed in so file names are readable (on the most connected file if the whole map is too big); scroll to zoom, and the square button at the bottom left shows the whole map.
   - **File details:** the risk score and why, functions with complexity and links to the exact lines on GitHub, imports in and out.
   - **Risk ranking:** a sortable table plus sliders for the four weights of the risk formula; the ranking updates instantly.
   - **Complexity:** the most complex files, how complex the functions are (A-F levels), the most complex functions.
   - **Project:** what was scanned, circular dependency groups, outside packages, files that could not be read.
4. **Recent analyses** on the start page open saved results instantly, also without internet.
5. The moon / sun button in the top-right corner switches between light and dark mode (remembered in the browser).

## The API (Node.js, port 4000)

| Method and path | What it does |
|---|---|
| `GET /api/health` | Is the backend running? Is the Python analyzer running? |
| `POST /api/analyze` with `{"repo_url": "...", "exclude_tests": false}` | Starts an analysis, returns `202 {"job_id": "..."}` |
| `GET /api/jobs/<job_id>` | Progress: `VALIDATING` → `CLONING` → `ANALYSING` → `READY` (or `ERROR` with a code and message) |
| `GET /api/analyses` | Saved analyses, newest first |
| `GET /api/analyses/<analysis_id>` | One full result (files, metrics, risk, graph edges) |

Finished analyses are saved in `backend/cache/` as `owner__repo__<commit>.json`. If the same commit is requested again, the saved result is returned at once. If GitHub cannot be reached, the last saved result of that repository is shown.

The Python analyzer has its own internal API (`POST /analyze`), documented at http://127.0.0.1:8000/docs.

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
frontend/    React + Vite + Mantine website (React Flow map, dagre layout, Mantine charts, Tabler icons)
scripts/     Cross-platform helper scripts (setup, run Python, analyse from the terminal)
```
