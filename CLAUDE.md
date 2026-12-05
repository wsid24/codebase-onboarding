# CLAUDE.md: Working plan for the BE project (for Claude)

> My own planning and progress file. It loads automatically at the start of every session in this folder.
> The user-facing, simple-English version is `PLAN_EXPLAINED.md`. Keep the two in sync when scope changes.

## 0. Status tracker (update after every stage)

| Stage | Name | Status | Notes |
|---|---|---|---|
| 0 | Project setup | ✅ done 2026-12-05 | 3 parts run via `npm run dev`; health chain website→Node→Python verified; tests pass |
| 1 | Ingestion (validate, clone, filter): **Node.js** | ✅ done 2026-12-05 | `src/ingestion/{validator,cloner,fileFilter,index}.js`, `src/errors.js` (AppError code→HTTP), CLI `npm run ingest -- <url> [--exclude-tests --list --keep]`; 13 node tests (1 network test gated by `RUN_NETWORK_TESTS=1`). Verified: requests 37 py / 2.8 s, flask 83 py / 1.9 s, express 50 js (92 tests excluded) / 1.7 s; errors clear; no temp dirs left. `withRepository(url, opts, work)` guarantees cleanup; `onProgress(state, msg)` is ready for Stage 4. |
| 2 | Static analysis (Python AST + JS Tree-sitter): **Python** | ✅ done 2026-12-05 | `analyzer/app/analysis/{models,python_analyzer,js_analyzer,__init__}.py`, `app/cli.py`, `scripts/analyze.js` (`npm run analyze -- <url or folder>`: Node ingests, then Python analyses the manifest from stdin). 16 pytest tests (hand-computed CC fixtures, radon cross-check, imports of every style, JSX, broken files, path-traversal refusal). Python CC rules = radon's (+1 loop-else, +1 try-else, `with` not counted); **99.3% identical to radon on psf/requests** (the only differences: radon skips loops inside `assert`). File complexity = module-level unit + every function; `complexity_sum/max/avg` are properties. requests: 37 files, 711 funcs, 0.16 s; express: 142 files, 3205 funcs, 0.21 s. Observation for Stage 3: test files dominate `complexity_sum` (many tiny functions) → ask sum vs max, and whether to exclude tests by default in the UI. |
| 3 | Dependency graph, metrics, risk score: **Python** | ✅ done 2026-12-05 | `analyzer/app/graph/{resolver,builder,metrics,risk}.py` + `app/pipeline.py` (`analyze_repository(repo_root, files, weights, complexity_mode)` → files/edges/cycles/external_deps/skipped_files/risk_config/stats; JSON-ready, this is what Stage 4's `/analyze` returns). CLI: `npm run analyze -- <url> [--complexity max|sum] [--weights a,b,c,d] [--json out]`. 30 pytest tests (fixture edges exact, src-layout, `require('..')` → root index.js, Eq. 5.2 hand-computed, cycles). requests: 107 edges / 0 unresolved / 1 cycle group; top models.py, utils.py, __init__.py, sessions.py. express: 154 edges / 0 unresolved; top index.js (fan-in 96), lib/express.js, lib/response.js. Pipeline ~0.25 s. |
| 4 | API: Node public API + jobs/cache, Python `/analyze` | ✅ done 2026-12-05 | Python `POST /analyze` (`app/schemas.py` Pydantic: FileEntry/Weights/AnalyzeOptions/AnalyzeRequest; 400 bad path, 422 bad body). Node: `jobs/{jobStore,resultCache,runAnalysis}.js`, `routes/analyses.js`, `analyzerClient.requestAnalysis`, JSON error handler `{error:{code,message}}`; `createApp({store, cache, run})` for tests. Before cloning, `getRemoteHead` (git ls-remote) → if `owner__repo__sha7` is cached, READY instantly (`from_cache`); if GitHub unreachable (NETWORK_ERROR) and the repo was analysed before, show the latest saved one with a `notice`. Double click reuses the running job. 24 node tests (fake steps) + 3 API pytest tests. E2E: requests new 3.1 s, again 1.0 s (cache); missing repo / non-GitHub URL / analyzer down (ANALYZER_UNAVAILABLE) give clear errors; no cbx_ temp dirs left. |
| 5 | Dashboard (React + React Flow) | ✅ done 2026-12-05 | `frontend/src/{App.jsx (hash routes #/ and #/analysis/<id>, health badges), api.js, lib/{risk,format,layout}.js, pages/{HomePage,DashboardPage}.jsx, components/{GraphView,FileDetails,RiskPanel,ComplexityCharts,ProjectInfo,SummaryCards,ChatPlaceholder,InfoTip}.jsx}`. Deps: @xyflow/react 13, @dagrejs/dagre 3, @mantine/charts 9.9 + recharts 3. `lib/risk.js` mirrors risk.py (0 rank/score mismatches on requests; 4 node:test tests in `frontend/tests/`, run by `npm test`). Checked with headless Chrome (playwright-core in scratchpad, not a project dep): home, progress, error, dashboard, node click, search, sliders (complexity-only + 'sum' → utils.py first), tests switch; no console errors. Saved analyses on this machine: requests, express, flask, click. |
| 6 | Demo prep (test repos, cache, script) | ⬜ | |
| 7 | STRETCH: ChromaDB indexing + semantic search | ⬜ optional | only if user says go |

Decisions log (append as the user answers questions):
- 2026-12-04: Plan files created; waiting for the user to verify them before Stage 0.
- 2026-12-04: User wants the UI **very standard and clean** (see §5.6 design rules).
- 2026-12-05 (Stage 0 answers): **Frontend** React (plain JS) + Vite + **Mantine**. **Backend = Node.js (Express 5)**, the main/public API. **Python = separate FastAPI "analyzer" service** (two servers, user's choice over a subprocess). This deviates from report Table 4.2 (FastAPI as the only backend). Justification for examiners: Node handles web requests, jobs and ingestion; Python handles analysis + future AI, where its libraries are strongest; this mirrors the report's layered architecture (Fig 5.1: layer 2 = Node, layers 3-4 = Python). **Teammates use Windows** → all helper scripts are cross-platform Node scripts; README has Mac + Windows commands. **Git:** local repo + **public** GitHub repo `wsid24/codebase-onboarding`; ask before every commit/push. `Report.pdf` is gitignored (roll numbers; public repo).
- 2026-12-05: User asked about Next.js; I recommended staying with React + Vite (it matches report Table 4.2, our Node server already covers the backend, and the dashboard is client-side). User said "go", so **React + Vite stays**. Next.js = possible future work.
- 2026-12-05 (Stage 1 answers): test files **included by default, with an `exclude_tests` switch**; limits left to me → 150 MB / 1500 code files (as in §5.1); **push everything to the public repo, including CLAUDE.md and PLAN_EXPLAINED.md**.
- 2026-12-05: User does NOT want Claude shown as a contributor. I rewrote the Stage 0 commit (dropped the co-author trailer) and force-pushed (7e88d12). `.claude/settings.local.json` (gitignored) sets `attribution` to empty and allows only that amend/force-push. CLAUDE.md stays public on GitHub (user's choice).
- 2026-12-05 (Stage 2 answers): complexity counter left to me → **our own counter for Python and JS, cross-checked against radon in tests**; **Python + JavaScript** both in scope; **auto commit + push after every finished and tested stage** (standing permission; no need to ask each time; never force-push without asking).
- 2026-12-05 (Stage 3, user said "go, no questions"; my calls): **file complexity for risk = `max` (worst function) by default**, `sum` switchable (test files have huge sums from many tiny functions: requests test_requests.py 751 vs utils.py 208); **equal weights 0.25**; **outside libraries listed separately** (with kind: standard library / built-in / third-party), not graph nodes; unresolved imports are counted and shown, never hidden. Found and fixed during the express check: `require('..')` (repo root) didn't resolve to root `index.js` (96 misses → 0).
- 2026-12-05: User said **"continue till that targeted 40-50%"** → build Stages 4 and 5 without stopping for questions (use the recommended options), commit + push each stage, report at the end. Stage 4 calls: live progress steps (not a spinner); keep saved analyses on disk; reuse a saved analysis when the commit is unchanged; offline fallback to the latest saved analysis. API naming changed from the draft: `POST /api/analyze` returns `{job_id}` and status is `GET /api/jobs/:id` (the analysis id needs the commit SHA, known only after the GitHub check).
- 2026-12-05 (Stage 5, my calls): layout = map left (lg 7/12) + tabbed panel right (File details | Risk ranking | Complexity | Project), chat placeholder at the bottom; the panel opens on **Risk ranking**. **Risk colour = one-hue sequential red ramp in 5 classes** (#ffe3e3, #ffa8a8, #ff6b6b, #e03131, #a61e1e; dark text on the first 3, white on the last 2), not the green→amber→red in the draft: the dataviz rules say magnitude = one hue light→dark, and red/green fails for colour-blind viewers (validated: monotone L, ΔL ≥ 0.06, single hue; the lightest step fades into white by design, nodes have a grey border). Selection highlight = categorical slots 1/2: uses = blue #257de0, used by = orange #f47230. Single-series charts in #257de0, no animation, value labels. **Map layout:** dagre runs TB and LR and keeps whichever fits the canvas better (requests → TB, express → LR); nodes 124×40 with 2-line labels. **Test files hidden by default** in the dashboard (switch; filters scope map + ranking + charts; risk is still normalised over all files). Gotchas: Mantine BarChart value labels need `valueFormatter` (else empty); Mantine Slider needs `thumbLabel` for an accessible name; React Flow attribution kept (hiding it is for Pro subscribers).
- 2026-12-05: User asked for **dark mode** → header toggle (sun/moon ActionIcon), light stays the default (demo looks unchanged), choice remembered (Mantine localStorage key `mantine-color-scheme-value`; inline script in `index.html` applies it before first paint). All data colours live in `frontend/src/lib/theme.js` (`PALETTES.light/dark`, `usePalette()`, `riskStep(score, palette)`); dark has its own validated steps, not an inversion: risk ramp flips anchor (low = dark #4d2426 … high = bright #ff8f8f; text #efefef on steps 1-4, #191919 on step 5 by APCA), highlights = dark categorical slots blue #338ced / orange #e76624 (pass on #242424 and #2e2e2e), map canvas #242424, page dark.8, cards dark.6. Light step 3 (#ff6b6b) label text changed to white (APCA 58 vs 50; the skill says APCA wins when it disagrees with WCAG). React Flow 13 uses `forceColorMode` (not `colorMode`) and `<Background bgColor>` for the canvas colour.
- 2026-12-05: User asked for **"a bit more fancier, and standard and prominent theme"** → indigo brand (`main.jsx` createTheme: primaryColor indigo, defaultGradient indigo.7→blue.5, Card defaults radius lg / shadow sm / border), `frontend/src/global.css` (page/header/hero CSS variables for light + dark, `.app-hover-card`), gradient header with logo tile + white status pills + white theme toggle, home hero + feature cards + recent-analysis cards, dashboard repo card (GitHub icon tile, commit/branch/stars/date with icons, GitHub + "Analyse another" buttons), stat cards with indigo icon tiles, tabs with icons, chat placeholder with icon. New dep `@tabler/icons-react` 3.55. Data colours unchanged. Checked in headless Chrome, light + dark: no console errors.
- 2026-12-05: User: **"zoom the map in"** (file names were unreadable after fit-to-all on wide maps, zoom ~0.4). Now `startView(positions, edges, canvas)` in `lib/layout.js`: if the whole map fits at zoom ≥ 0.9 (READABLE_ZOOM) show all of it (capped at 1.2), else centre on the file with the most links at 0.9. React Flow `fitView` prop removed (it would override the start view); the Controls fit button still shows everything. 2 node:test tests in `frontend/tests/layout.test.js`. Result: requests opens on models.py, express on index.js, flask on flask/__init__.py, DBQueryGPT shows whole (1.14).
- Installed versions: Express 5.3, React 19.3, Mantine 9.9, Vite 8.4, @vitejs/plugin-react 6.3, concurrently 10.1; Python pins in `analyzer/requirements.txt` (fastapi 0.165.1, networkx 3.7, tree-sitter 0.27.0, tree-sitter-javascript 0.25.0, radon 6.0.1, pytest 9.2.0).

## 1. Context

- **Project:** "An Intelligent Codebase Analysis and Developer Onboarding Platform". BE AI&DS, PICT Pune (SPPU), 2026-27. Source: `Report.pdf` (preliminary report, Semester I; it describes design only, no implementation).
- **Team (report Table 3.6):** Konark Nehete (ingestion + static analysis), Prathmesh Wankhade (graph + risk scoring), Viresh Pokalwar (dashboard + testing), Siddhant Wani (the user: retrieval/LLM layer, architecture integration). Guide: Ms. Tanuja Mulla.
- **Deadline:** project review in 4-5 days from 2026-12-04, so about **Tue 8 / Wed 9 Dec 2026**. The requirement, in the college's exact words: **"Preliminary Implementation/Demonstration (VERY IMPORTANT)"**, at 40-50% completion.
- **User's machine:** macOS, Python 3.12.0, Node 25.9, npm 11, git 2.54, gh installed, no `uv`, 8 GB RAM. Use `python3 -m venv`.

## 2. How to work with this user (rules)

1. **Before every stage:** explain in 2-3 plain sentences what the stage builds and why, then ask questions with `AskUserQuestion`, in simple terms, no jargon unless I explain it, with a recommended option first. Planned questions are listed per stage below. Adapt them; skip any whose answer is already in the decisions log.
2. **After every stage:** (a) run it and show it working (tests and/or CLI output); (b) tell the user how to run it themselves; (c) give a short "how to explain this to examiners" note; (d) update §0 status and the decisions log; (e) **wait for the user's go-ahead** before the next stage.
3. **Commit + push automatically at the end of every finished, tested stage** (user's standing OK, 2026-12-05). Otherwise don't commit/push without being asked, and never force-push without asking. Remote: public `https://github.com/wsid24/codebase-onboarding`. Never commit `.env`, `Report.pdf` or anything with secrets (the repo is public).
   **No Claude attribution anywhere on GitHub:** never add a `Co-Authored-By: Claude …` trailer, a "Generated with Claude Code" line or any similar credit to commits, PRs or issues. Commits are authored by the user only (user's explicit instruction, 2026-12-05; it overrides the default attribution reminder).
6. Every run instruction must work on **Mac and Windows** (teammates use Windows). Put any new helper in `scripts/` as a Node script, not a shell script.
4. The user must be able to explain the code in the review: keep the code readable, with short docstrings and no clever tricks. Prefer our own simple implementations where the examiners will ask "how did you compute X?" (complexity, risk score, import resolution).
5. Stay inside the 40-50% scope (§3). Don't start Phase-2 features (LLM, RAG) unless the user explicitly okays the stretch.

## 3. Scope: the 40-50% cut line

**Narrative for the examiners:** the report's pipeline (Fig 5.2) has *Phase 1: repository analysis* and *Phase 2: question answering*. For this review we deliver **all of Phase 1 end-to-end, except indexing**: the deterministic half of the system, running on real GitHub repos with a working dashboard. Phase 2 (ChromaDB indexing, graph-aware RAG Eq. 5.3, LLM explainer, chat) plus evaluation (P7) and the final report (P8) are the remaining ~50%.

| Requirement (report §4.2) | At review |
|---|---|
| FR1 Repo submission + validation | ✅ full |
| FR2 Clone + filter + language detection + cleanup | ✅ full |
| FR3 Static analysis (imports, functions, cyclomatic complexity, skip unparsable) | ✅ full (Python + JS) |
| FR4 Dependency graph + fan-in/out + betweenness + interactive view | ✅ full |
| FR5 Risk score (Eq. 5.2) + ranked list | ✅ full, weights adjustable live |
| FR6 Indexing (chunk, embed, ChromaDB) | ❌ next phase (stretch Stage 7) |
| FR7 Graph-aware QA | ❌ next phase |
| FR8 Dashboard | 🟡 partial: URL input, graph, complexity/risk views; chat panel shown as a disabled "coming in Phase 2" placeholder |

Mapped to the 8-phase plan (Table 3.5): P1 ✅ (Stage I) · P2 ✅ · P3 ✅ · P5 ✅ basic (sensitivity study later) · P6 🟡 (dashboard without chat, unit tests) · P4, P7, P8 ❌. That is roughly 45-50%.

**Out of scope for the review:** TypeScript, private repos, auth, a database, deployment, Docker, function-level graph, LLM anything.

## 4. Architecture and folder layout

Three processes, all started by `npm run dev` (concurrently):
- **frontend** React + Vite + Mantine on :5173. Vite proxies `/api` → Node :4000.
- **backend** Node.js + Express 5 on :4000: the public API, ingestion (validate, GitHub check, clone, filter, cleanup), job status, JSON cache. ESM, built-in `fetch`, `node --watch`, tests with built-in `node:test`.
- **analyzer** Python + FastAPI on **127.0.0.1**:8000 (local only): parsing, graph, metrics, risk. Later: ChromaDB/RAG. Node calls it over HTTP.

Flow for one analysis: Node validates and clones into a temp dir → filters → builds a manifest `[{path, language}]` → `POST analyzer /analyze {repo_path, files, options}` → Python reads the files from `repo_path` and returns files/edges/metrics/risk → Node adds repo info and summary, caches the JSON, deletes the temp dir (`finally`). Both processes run on the same machine, so sharing the filesystem path is fine (deployment diagram Fig 5.11 shows one application server).

```
BE project/
├── CLAUDE.md, PLAN_EXPLAINED.md, README.md, Report.pdf (gitignored)
├── package.json                  # root scripts: setup, dev, test (+ concurrently)
├── scripts/                      # cross-platform Node helpers
│   ├── paths.js                  # folder paths + venv python path (win/mac)
│   ├── setup.js                  # npm installs, analyzer/.venv, pip install, backend/.env
│   └── py.js                     # run analyzer/.venv python with args (uvicorn, pytest)
├── backend/                      # Node.js + Express
│   ├── .env.example              # PORT, ANALYZER_URL, FRONTEND_ORIGIN, GITHUB_TOKEN
│   ├── src/
│   │   ├── server.js, app.js, config.js
│   │   ├── routes/health.js, routes/analyses.js (Stage 4)
│   │   ├── ingestion/validator.js    # URL parse/normalise + GitHub API check (Stage 1)
│   │   ├── ingestion/cloner.js       # shallow clone to temp dir, timeout, cleanup (Stage 1)
│   │   ├── ingestion/fileFilter.js   # exclusions, binary check, language detection (Stage 1)
│   │   ├── jobs/jobStore.js          # in-memory job states (Stage 4)
│   │   ├── jobs/resultCache.js       # saved analyses: backend/cache/<id>.json (Stage 4)
│   │   ├── jobs/runAnalysis.js       # one job: validate → clone → analyse → save (Stage 4)
│   │   ├── services/analyzerClient.js  # HTTP calls to the Python analyzer
│   │   └── cli.js                    # `node src/cli.js <url>`: ingestion summary (Stage 1)
│   ├── cache/                    # <id>.json cached analyses (demo safety net)
│   └── tests/*.test.js
├── analyzer/                     # Python 3.12 + FastAPI
│   ├── requirements.txt (pinned), pytest.ini
│   ├── app/
│   │   ├── main.py               # FastAPI app: /health, /analyze (Stage 4)
│   │   ├── schemas.py            # Pydantic request schemas (Stage 4)
│   │   ├── analysis/python_analyzer.py  # ast: imports, functions, CC (Stage 2)
│   │   ├── analysis/js_analyzer.py      # tree-sitter: imports, functions, CC (Stage 2)
│   │   ├── graph/resolver.py     # import string → repo file path (or external) (Stage 3)
│   │   ├── graph/builder.py      # NetworkX DiGraph (Stage 3)
│   │   ├── graph/metrics.py      # fan-in/out, betweenness, SCC cycles (Stage 3)
│   │   ├── graph/risk.py         # min-max normalise + weighted score, Eq. 5.2 (Stage 3)
│   │   ├── pipeline.py           # analyse(repo_path, files) → result dict
│   │   └── cli.py                # `python -m app.cli <local_path>`: prints analysis (Stages 2-3)
│   └── tests/fixtures/{sample_py,sample_js}/ + test_*.py
└── frontend/                     # React (JS) + Vite + Mantine
    └── src/ main.jsx, api.js, App.jsx, components/{RepoInput, ProgressSteps, SummaryCards,
             GraphView, FileDetails, RiskTable, ComplexityChart, WeightSliders, ChatPlaceholder}
```

Frontend deps (added in Stage 5 + theme): `@xyflow/react` 13 (map), `@dagrejs/dagre` 3 (auto layout), `@mantine/charts` + `recharts` (charts), `@tabler/icons-react` (icons).

## 5. Module specs (key technical decisions)

### 5.1 Ingestion (Stage 1): implemented in **Node.js** (`backend/src/ingestion/`)
Node equivalents of the spec below: Node's built-in `fetch` (instead of httpx); `child_process.execFile('git', args, {timeout, env})` (instead of subprocess); `fs.mkdtemp(path.join(os.tmpdir(), 'cbx_'))` (instead of tempfile); `fs.rm(dir, {recursive: true, force: true})` (instead of shutil.rmtree); the walk uses `fs.readdir(..., {withFileTypes: true})`, which skips symlinks via `dirent.isSymbolicLink()`.
- **URL validation:** accept `https://github.com/owner/repo`, with or without the scheme, `www.`, `.git` or a trailing `/`; strip `/tree/...` and `/blob/...` suffixes. Regex owner `[A-Za-z0-9-]+`, repo `[A-Za-z0-9._-]+`. Normalise to `https://github.com/owner/repo`.
- **Accessibility:** `GET https://api.github.com/repos/{owner}/{repo}` via httpx (10 s timeout). 404 → "not found or private"; `private: true` → reject; `size` (KB) > limit → reject. Capture `default_branch`, `description`, `stargazers_count`. If the API is rate-limited (403/429; 60 req/hr unauthenticated), fall back to `git ls-remote` and skip the size check. Optional `GITHUB_TOKEN` env var.
- **Clone:** `git clone --depth 1 --no-tags -c core.symlinks=false <url> <tmpdir>` via `subprocess.run(timeout=CLONE_TIMEOUT)`, env `GIT_TERMINAL_PROMPT=0` (a private repo must not hang waiting for credentials) and `GIT_LFS_SKIP_SMUDGE=1`. Get the commit SHA with `git rev-parse HEAD`. Tempdir comes from `tempfile.mkdtemp(prefix="cbx_")`; **always** `shutil.rmtree` it in `finally` (FR2.4). Never execute repo code.
- **Filter:** skip dirs `.git node_modules venv .venv env __pycache__ dist build .next out coverage .tox .mypy_cache .pytest_cache site-packages vendor bower_components .idea .vscode *.egg-info`. Skip symlinks, files > MAX_FILE_KB, `*.min.js`, and binaries (null byte in the first 8 KB). Languages: `.py` → python; `.js .jsx .mjs .cjs` → javascript. Count other files by extension for the summary.
- **Default limits (config.py):** MAX_REPO_SIZE_MB=150, MAX_SUPPORTED_FILES=1500, MAX_FILE_KB=500, CLONE_TIMEOUT_S=90.
- Optional `exclude_tests` flag (paths with `test/`, `tests/`, `__tests__/`, `test_*.py`, `*.test.js`, `*.spec.js`).

### 5.2 Static analysis (Stage 2)
- **Per-file output:** `path, language, loc (non-blank lines), functions[{name, qualname, kind, start_line, end_line, complexity}], imports[{raw, module, names, level, line, kind}], module_complexity, parse_error?`.
- **Python (`ast`):** imports from `Import` and `ImportFrom` (keep `level` for relative imports). Functions are `FunctionDef`/`AsyncFunctionDef`, including methods; qualname is `Class.method`. On a `SyntaxError` or `UnicodeDecodeError` → record in `skipped_files` with the reason and continue (FR3.4).
- **Cyclomatic complexity (our own visitor; document the rules):** 1 + decision points. +1 each for `If` (so `elif` counts too), `For`/`AsyncFor`, `While`, `ExceptHandler`, `IfExp`, `match` case (excluding a bare wildcard), comprehension `for` and each comprehension `if`, `assert`; a `BoolOp` adds `len(values)-1`. Nested functions are counted separately, not inside their parent. Module-level code is a pseudo-function `<module>`. Cross-check against `radon` in tests (values should be close, not necessarily identical; document any rule differences).
- **JavaScript (tree-sitter):** `Parser(Language(tree_sitter_javascript.language()))`. Imports: `import_statement` source; `export ... from`; `call_expression` of `require('x')` and `import('x')` with a string literal. Functions: `function_declaration`, `generator_function_declaration`, `function_expression`, `arrow_function`, `method_definition`; name taken from the declarator, pair key or method name, else `<anonymous>`. CC +1 for `if_statement`, `for_statement`, `for_in_statement`, `while_statement`, `do_statement`, `switch_case` (not default), `catch_clause`, `ternary_expression`, and `binary_expression` with `&&`, `||`, `??`. If the tree has `has_error`, still use it but flag a "partial parse".
- **File complexity:** store `complexity_sum`, `complexity_max` (**default for risk**, decided in Stage 3) and `complexity_avg`.

### 5.3 Graph, metrics, risk (Stage 3)
- **Python resolution:** build a module index `dotted.name → path`. Source roots = repo root plus the parent directory of every top-level package (a dir with `__init__.py` whose parent has none), which covers `src/` layouts. `__init__.py` maps to the package name. `import a.b.c` → longest matching prefix. `from a.b import c` → try `a.b.c` (submodule) then `a.b`. Relative imports: strip `level` parts from the current package, then do the same. Unresolved → external; record the top-level name (`requests`, `os`…).
- **JS resolution:** relative specifiers (`./`, `../`) only. Try the exact path, then `+ .js .jsx .mjs .cjs`, then `/index.*`. Bare specifiers → external package (`@scope/pkg` or `pkg`).
- **Graph:** `nx.DiGraph`. Nodes = every analysed file (isolated ones too). An edge A→B means A imports B; edge attrs `statements` (list of raw import lines) and `weight`. Drop self-loops.
- **Metrics:** fan_in = in_degree (how many files depend on it), fan_out = out_degree, `nx.betweenness_centrality(G, normalized=True)` (use `k=min(300, n)` sampling if n > 800). Cycles = strongly connected components of size > 1 (cheap; call them "circular dependency groups"). Don't use `simple_cycles` (exponential).
- **Risk (Eq. 5.2):** min-max normalise C, I, O, B across files (if max == min, use 0). `risk = w1·C' + w2·I' + w3·O' + w4·B'`, weights ≥ 0 and normalised to sum 1. Default 0.25 each, unless the user decides otherwise. Rank descending. The frontend mirrors this formula so the weight sliders recompute live; `risk.py` stays the source of truth (the API also accepts weights).

### 5.4 API (Stage 4): matches the state machine in Fig 5.12
**Node public API (:4000):** (implemented in Stage 4)
- `GET /api/health` → `{backend, analyzer}`.
- `POST /api/analyze {repo_url, exclude_tests?: bool}` → `202 {job_id}`. A wrong link gives 400 at once. The job runs as an async function in the Node process (no queue); jobs live in an in-memory Map (`jobStore.js`). The same repo + options while running → the same job.
- `GET /api/jobs/:id` → `{id, repo_url, exclude_tests, state: VALIDATING|CLONING|ANALYSING|READY|ERROR, message, analysis_id, from_cache, notice, error: {code, message}|null, created_at, updated_at}`. Later phases add INDEXING and ANSWERING.
- `GET /api/analyses` → summaries of saved analyses, newest first: `{id, repo, created_at, exclude_tests, files_analysed, functions, by_language}`.
- `GET /api/analyses/:id` → the full `AnalysisResult` (§5.5).
- Errors always look like `{error: {code, message}}`: `BAD_REQUEST`/`INVALID_URL` 400, `REPO_NOT_FOUND_OR_PRIVATE`/`JOB_NOT_FOUND`/`ANALYSIS_NOT_FOUND`/`NOT_FOUND` 404, `REPO_TOO_LARGE`/`TOO_MANY_FILES` 413, `NO_SUPPORTED_FILES` 422, `ANALYSIS_FAILED`/`INTERNAL_ERROR` 500, `NETWORK_ERROR`/`CLONE_FAILED` 502, `ANALYZER_UNAVAILABLE` 503, `CLONE_TIMEOUT` 504.
- Analysis id = `owner__repo__sha7[__no-tests]` (SAFE_ID regex `[A-Za-z0-9._-]+`, so no path traversal). Results are saved to `backend/cache/<id>.json` (write to a temp file, then rename).
- CORS: allow `FRONTEND_ORIGIN` (default `http://localhost:5173`). In dev, the Vite proxy makes calls same-origin anyway.

**Python internal API (127.0.0.1:8000):**
- `GET /health` (done in Stage 0)
- `POST /analyze {repo_path, files: [{path, language, isTest}], options: {complexity_mode, weights}}` → `{files, edges, cycles, external_deps, skipped_files, risk_config, stats}`. Node merges this with the repo info and ingestion counts to form `AnalysisResult` (§5.5).
- If the analyzer is down, Node marks the job `ERROR` with `ANALYZER_UNAVAILABLE` (503), and the UI says "analysis service is not running". Cached analyses still load.

### 5.5 `AnalysisResult` shape (as built in Stage 4)
```json
{ "id": "psf__requests__76dfda3",
  "repo": {"owner":"", "name":"", "url":"", "commit_sha":"", "default_branch":"", "description":"", "stars":0},
  "created_at": "", "options": {"exclude_tests": false},
  "timings": {"clone_ms":0, "analysis_ms":0, "total_ms":0},
  "ingestion": {"total_files":0, "supported_files":0, "by_language":{"python":0,"javascript":0}, "test_files":0,
                "skipped":{"tooLarge":0,"minified":0,"binary":0,"symlinks":0,"tests":0}, "skipped_dirs":{}, "other_extensions":{}},
  "stats": {"files_analysed":0, "files_skipped":0, "functions":0, "lines_of_code":0, "internal_edges":0,
            "unresolved_imports":0, "partial_parse_files":0, "duration_ms":0},
  "risk_config": {"weights":{"complexity":0.25,"fan_in":0.25,"fan_out":0.25,"betweenness":0.25}, "complexity_mode":"max"},
  "files": [{"path":"", "language":"", "is_test":false, "loc":0, "num_functions":0, "module_complexity":1,
             "complexity_sum":0, "complexity_max":0, "complexity_avg":0, "partial_parse":false,
             "fan_in":0, "fan_out":0, "betweenness":0.0,
             "normalized":{"complexity":0,"fan_in":0,"fan_out":0,"betweenness":0},
             "risk_score":0.0, "risk_rank":0,
             "functions":[{"name":"","qualname":"","kind":"","start_line":0,"end_line":0,"complexity":0}],
             "imports":[{"raw":"","line":0,"module":"","status":"internal|external|unresolved","resolved_path":null,"external":null,"external_kind":null}]}],
  "edges": [{"source":"", "target":"", "statements":[""]}],
  "cycles": [["a.py","b.py"]],
  "external_deps": [{"name":"", "kind":"standard library|built-in|third-party", "files":0}],
  "skipped_files": [{"path":"","reason":""}] }
```
File links in the UI: `https://github.com/{owner}/{repo}/blob/{sha}/{path}#L{start}-L{end}`. That way we don't need to store source code; the clone is deleted.

### 5.6 Dashboard (Stage 5)
- **Design rules (user asked for "very standard and clean", then "a bit more fancier, standard and prominent theme"):** light mode by default, **dark mode via a header toggle** (remembered in localStorage). **Brand = Mantine indigo** (`primaryColor: 'indigo'`) for buttons, links, tabs and icon tiles; a **solid indigo→blue header bar** with a white logo tile; a soft indigo-tinted hero on the home page (gradient title accent "in minutes", big search card, 4 feature cards, recent analyses as clickable cards); page background `#f5f6fb` (dark `#1a1b1f`); cards `radius lg`, `shadow sm`, thin border (theme default in `main.jsx`); **Tabler icons** (`@tabler/icons-react`, Mantine's standard set) on stat cards, tabs, buttons and section headers; system sans-serif font; 8 px spacing grid; standard Mantine components only. Gradients only on brand chrome (header, hero tint, title accent, primary button, repo icon); never on data. No glassmorphism, heavy animation or emoji. Colour **in charts and on the map is only for data meaning** (risk = one-hue red ramp; highlights blue/orange; charts blue #257de0), kept separate from the indigo brand in `lib/theme.js`. Plain, beginner-friendly labels. Familiar layout: top header bar → repo card → summary row → main area.
- **Home:** URL input + example-repo chips + "recent analyses" (from the cache). Progress steps show live status (Validating → Cloning → Analysing → Ready). Errors appear as friendly messages.
- **Dashboard:** summary cards (files, functions, dependencies, languages, skipped, cycles); graph canvas (React Flow + dagre layout, TB or LR, whichever fits; node colour = risk (red ramp), label = file name, tooltip = full path, MiniMap, Controls, search box, "hide isolated files" toggle; clicking a node highlights its imports in one colour and its importers in another and dims the rest); a right-hand panel with tabs **File details** (metrics, risk breakdown bars, functions with complexity and GitHub links, imports in/out), **Risk ranking** (sortable table + sliders), **Complexity** (bar chart of the top files, histogram of function complexity by radon grade A-F, top functions table) and **Project** (scan facts, cycles, outside packages, skipped files); **weight sliders** (live re-rank); **ChatPlaceholder** (disabled input: "Graph-aware Q&A, coming in Phase 2").
- Keep it beginner-friendly: an info tooltip on every metric (fan-in = "how many files use this file").

## 6. Stages: what to build, planned questions, done criteria

**Stage 0: Setup. ✅ DONE.** Node backend (`/api/health` pings the analyzer), Python analyzer (`/health`), React + Mantine "System status" page, cross-platform `npm run setup` / `npm run dev` / `npm test`, README, `.gitignore`, git + GitHub remote.

**Stage 1: Ingestion (Node.js).** `validator.js`, `cloner.js`, `fileFilter.js`, plus `node src/cli.js <url>`, which prints the file counts. Tests use `node:test` (URL parsing, filter rules on a temp folder).
- Ask: include test files by default? (rec. include, with a toggle) · how big a repo to allow (rec. ~150 MB / 1500 code files) · add a GitHub token now or only if we hit limits? (rec. later)
- Done when: the CLI on `psf/requests` prints counts by language and the temp dir is gone afterwards; bad, private and missing URLs give clear errors; unit tests for URL parsing pass.

**Stage 2: Static analysis (Python).** python_analyzer, js_analyzer, fixture repos with known answers, tests (including a radon cross-check). `python -m app.cli <local_path>` analyses a local folder, so Stage 2 can be tested without Node (for a real repo, clone it first or use the Stage 1 CLI with `--keep`).
- Ask: write our own complexity counter (rec., because it's explainable) or use radon directly? · JS support now (rec. yes, basic) or Python-only for the review?
- Done when: tests pass on the fixtures; the CLI prints the top-10 most complex functions for a real repo; broken files are skipped and reported.

**Stage 3: Graph + metrics + risk.** resolver, builder, metrics, risk; the CLI prints the risk ranking.
- Ask: file complexity as total or worst function (rec. total, switchable) · default weights equal? (rec. yes) · show outside libraries as graph nodes? (rec. no; list them separately)
- Done when: the fixture graph edges exactly match the expected ones; on a real repo the core modules rank high in fan-in (sanity check: for requests, files like `models.py`/`utils.py`/`compat.py` should be near the top); cycles are reported.

**Stage 4: API.** Python `POST /analyze` (pipeline + Pydantic models); Node `routes/analyses.js`, `jobs/jobStore.js` (status Map + JSON cache) and `analyzerClient.analyze()`; the end-to-end job runner.
- Ask: show live progress steps (rec.) or just a spinner? · keep old analyses saved on disk for an offline demo? (rec. yes)
- Done when: `curl` POST to Node → status polling → full JSON; error codes work, including analyzer-down; the Python `/docs` page shows `/analyze` (a good thing to show examiners).

**Stage 5: Dashboard.** All the components in §5.6.
- Ask: layout preference (graph left + panel right, rec.) · which extra view matters most if time is short (risk table vs charts)?
- Done when: full flow in the browser on 2 or more real repos; node click → details; sliders re-rank live; error states look clean.

**Stage 6: Demo prep.** Test on 3-5 repos (candidates: `psf/requests`, `pallets/flask`, `pallets/click`, `expressjs/express`, and our own project repo if it's on GitHub). Fix edge cases. Cache the results. Write `DEMO_SCRIPT.md` (5-7 minute flow and who says what), list the screenshots the PPT needs, and run a quick timing table (files vs seconds) for the "performance" talking point.
- Ask: which repos to demo · do they want help with PPT slide content · should we attempt the stretch?

**Stage 7 (STRETCH, only with explicit okay).** Chunk files by function/class, embed them with ChromaDB's default local embedding (all-MiniLM-L6-v2 via onnx, so no API key; first run downloads about 80 MB), store them with metadata, and add a "semantic code search" box (no LLM). This shows the start of Phase 2.

## 7. Risks to watch (short)
- College Wi-Fi fails during the review → cached analyses + "recent analyses" list; the frontend works fully from the cache.
- GitHub API rate limit (60/hr) during testing → `git ls-remote` fallback; optional token.
- Big graphs are slow in React Flow → hide isolated nodes, use the search filter, and demo repos with fewer than 300 files.
- Import resolution misses (namespace packages, path aliases, webpack aliases) → report unresolved imports honestly; it's limitation R3 in the report.
- Analyzer (Python) not running → health badge shows it; jobs fail with `ANALYZER_UNAVAILABLE`; cached analyses still work. In the demo, always start with `npm run dev`, which starts all three.
- Windows teammates: `npm run setup` handles `py`/`python`, `.venv\Scripts`, and npm.cmd needing a shell. The project path contains a space ("BE project"), so never build shell command strings from paths; use `cwd` and argument arrays.
- Time → Stages 0-5 are must-haves; Stage 6 can shrink to a 1-hour version; Stage 7 is optional.
