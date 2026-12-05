# Our Implementation Plan, Explained Simply

**Project:** An Intelligent Codebase Analysis and Developer Onboarding Platform
**Goal for this review:** "Preliminary Implementation/Demonstration", about **40-50% working**
**Review date:** around Tue 8 / Wed 9 December 2026 (4-5 days from now)

---

## 1. Our project in 3 lines

You paste a GitHub link. Our tool downloads that project, reads all its code, and shows you:
1. a **map** of which file uses which file,
2. which files are **complicated** and **risky** (where a newcomer should look first),
3. *(later)* a **chat** where you can ask questions about the project and get answers that name the files they come from.

---

## 1b. How the system is built (updated on 5 Dec)

We use **three parts** that talk to each other:

```
 React website (Mantine UI kit)        ← what the user sees
        │
        ▼
 Node.js main server (Express)         ← checks the link, downloads the repo,
        │                                removes junk files, tracks progress,
        │                                saves results
        ▼
 Python analysis service (FastAPI)     ← reads the code, builds the map,
                                         computes complexity and risk
                                         (later: the AI part too)
```

- **One command starts all three:** `npm run dev`. It works on Mac and Windows.
- **One command sets everything up on a new laptop:** `npm run setup`.

> **Note: this is slightly different from the report.** Table 4.2 in the report lists FastAPI (Python) as the only backend. Update the tech-stack slide in the PPT. If the examiners ask, say: *"Node.js handles the website's requests, downloading and progress tracking. Python does the code analysis and, later, the AI, because the best libraries for that (AST, NetworkX, ChromaDB, LangChain) are in Python. It follows the layered design in Fig 5.1 of our report: layer 2 runs on Node.js, layers 3 and 4 on Python."*

---

## 2. What does "40-50%" mean for us? (The finish line for this review)

Our report (Figure 5.2) splits the system into **two halves**:

```
HALF 1: ANALYSIS (we finish this for the review)                   ✅
  GitHub link → check it → download it → remove junk files
            → read the code → find imports, functions, complexity
            → build the file map (graph) → compute risk scores
            → show everything on a dashboard

HALF 2: AI QUESTION ANSWERING (next semester)                      ⏳
  store code in ChromaDB → ask a question → find related code
            + nearby files on the map → LLM writes an answer with file names
```

### ✅ What WILL be working in the review

| # | Feature | Simple meaning |
|---|---|---|
| 1 | Submit a GitHub link | Paste a link; the tool checks that it's a real public repo |
| 2 | Download and clean | Downloads the repo into a temporary folder, ignores junk (node_modules, images, build files), deletes the folder after use |
| 3 | Read the code | Understands **Python** and **JavaScript** files: finds imports, functions, and how complicated each function is |
| 4 | Dependency map | An interactive graph: every file is a dot, and an arrow means "this file uses that file". You can zoom, drag and click |
| 5 | Risk ranking | Every file gets a score from 0 to 100. Higher means "complicated + many files depend on it", so look at it first |
| 6 | Dashboard | One web page with the map, file details, a risk table, charts, and live sliders to change how the risk score is calculated |

### ⏳ What will NOT be working yet (we say this is "Phase 2, next semester")

- Storing code in ChromaDB (the vector database)
- Graph-aware question answering (the AI chat)
- LLM explanations with file citations
- Proper evaluation against other tools, and the final report

On the dashboard we'll show a **greyed-out chat box** labelled *"Graph-aware Q&A, coming in Phase 2"*, so examiners can see where the AI part will go.

### Why this counts as about 45-50%

Our report has an 8-phase plan (Table 3.5). By the review:

| Phase | What | Status at review |
|---|---|---|
| P1 | Literature survey | ✅ done (Stage I) |
| P2 | Parser + static analysis | ✅ done |
| P3 | Dependency graph + visualisation | ✅ done |
| P4 | LLM code understanding | ⏳ next semester |
| P5 | Risk scoring | ✅ basic version done |
| P6 | Dashboard + testing | 🟡 half done (no chat yet) |
| P7 | Evaluation | ⏳ next semester |
| P8 | Final report + demo | ⏳ next semester |

The remaining half is the **AI part**: the core research contribution and the heaviest work. That's a natural place to stop for a preliminary demo.

**Optional bonus (only if we're ahead of time):** store the code in ChromaDB and add a "search code by meaning" box, with no AI answers yet. This shows the first step of Phase 2. I'll ask you before doing it.

---

## 3. What the examiners will see (the demo, in 5 minutes)

1. Open the website and paste a GitHub link (for example, the `requests` Python library).
2. Watch live steps: **Checking link → Downloading → Analysing → Ready** (a few seconds).
3. The dashboard opens: total files, functions, dependencies, languages.
4. A **map** of the project: each box is a file, arrows show which file uses which; dark red boxes are the risky files, pale ones are low risk.
5. Click a file to see its details: how many files use it, how many it uses, its functions and their complexity, and a link to the exact lines on GitHub.
6. Open the **risk ranking table** to see the top files to look at first.
7. Move the **weight sliders** (for example, "care more about complexity") and the ranking changes live. This shows our risk formula (Eq. 5.2 in the report) working.
8. Point to the greyed-out chat box: "This is Phase 2, the AI question answering."

**Backup plan:** if college Wi-Fi fails, we can open previously analysed repos that are saved on the laptop. The demo still works.

---

## 4. The stages (how we'll build it)

We build in **7 small stages**. **Before every stage, I'll ask you a few simple questions.** After every stage, I'll show you it working, explain how to run it, and give you a short "how to explain this to examiners" note. I only move on when you say so.

### Stage 0: Setup (the skeleton) ✅ DONE
- **What:** three folders. `frontend/` is the website (React + Mantine), `backend/` is the main server (Node.js), and `analyzer/` is the analysis service (Python).
- **You'll see:** a "System status" page showing both servers as **Running**.

### Stage 1: Getting the code (ingestion), done in Node.js ✅ DONE
- **What:** check that the GitHub link is valid and public, download the project into a temporary folder, throw away junk files, count Python/JS files, and delete the folder at the end.
- **Safety:** we **never run** the downloaded code; we only read it. Size limits stop huge repos.
- **You'll see:** a terminal command that takes a GitHub link and prints "found 35 Python files, 0 JS files…".
- **Questions:** include test files or skip them? How big a repo should we allow?

### Stage 2: Reading the code (static analysis), done in Python ✅ DONE
- **What:** for every file, find (a) its imports, (b) its functions, and (c) each function's **cyclomatic complexity**, which roughly means "how many different paths the code can take". More `if`/`for`/`while` means more complex.
- **How:** Python files are read with Python's built-in `ast` module, which turns code into a tree we can walk through. JavaScript files are read with **Tree-sitter**, which does the same for many languages.
- **If a file is broken,** we skip it, note it down, and keep going.
- **You'll see:** "Top 10 most complicated functions in this repo".
- **Questions:** write our own complexity counter (easier to explain) or use a ready-made library? Support JavaScript now or only Python?

### Stage 3: The map and the risk score, done in Python ✅ DONE
- **What:** match every import to the actual file it points to, then build the **dependency graph** with the NetworkX library. For every file we compute 4 numbers:
  - **Complexity**: how complicated its code is
  - **Fan-in**: how many files *use* this file (if it breaks, they all break)
  - **Fan-out**: how many files *this file uses*
  - **Betweenness**: how often this file sits "in the middle" between other files, like a busy junction on a road map
- **Risk score:** scale all 4 numbers to 0-1, then take a weighted average. That's exactly Eq. 5.2 in our report. By default each counts 25%, and we can change that.
- **Bonus:** detect **circular dependencies** (A uses B, B uses A).
- **You'll see:** a ranked list of the riskiest files in the terminal.
- **Decided (you said "go, no questions"):**
  - **File complexity = its worst (most complex) function.** "Total" is still available as a switch. Why: test files have hundreds of tiny functions, so their total looks huge even though each piece is simple. In `psf/requests` the test file's total was 751, while the real core file `utils.py` was 208.
  - **Equal weights:** 25% each.
  - **Outside libraries** (like `urllib3`, `pytest`) are listed separately, not drawn on the map. That keeps the map about *this* project's files.
- **Result on real repos:**
  - `psf/requests`: 107 links between files, 0 unmatched imports, 1 circular group. Top risk: `models.py`, `utils.py`, `__init__.py`, `sessions.py`, `adapters.py`.
  - `expressjs/express`: 154 links, 0 unmatched imports. Top: `index.js` (96 files use it), `lib/express.js`, `lib/response.js`.
- **Try it:** `npm run analyze -- https://github.com/psf/requests`. Add `--complexity sum` or `--weights 0.4,0.2,0.2,0.2` to see the ranking change.

### Stage 4: The API (connecting all three parts) ✅ DONE
- **What:** the Node.js server gets web addresses the website can call: "start analysing this repo", "how far along are you?", "give me the results". Node.js downloads the repo, hands it to the Python service to analyse, and saves the results to disk (our offline backup).
- **The steps (Checking → Downloading → Analysing → Ready / Error)** match the state machine diagram in our report (Fig 5.12).
- **You'll see:** an auto-generated documentation page for the Python service at http://127.0.0.1:8000/docs, which is nice to show examiners.
- **Decided (you said "continue"):** live progress steps; every finished analysis is saved on disk.
- **Two extras that make the demo safe:**
  - **Same version = instant.** Before downloading, we ask GitHub for the latest commit id. If we already analysed exactly that version, the saved result opens at once: about 1 second instead of 3 or more.
  - **No internet = still works.** If GitHub can't be reached but we analysed that repo before, the saved result is shown with a short note.
- **Errors are clear:** wrong link, missing or private repo, repo too big, and "the analysis service is not running" each have their own message.

### Stage 5: The dashboard (what everyone sees) ✅ DONE
- **What:** the full website: link input, progress steps, summary cards, interactive map (React Flow), file details panel, risk table, complexity charts, weight sliders, and the greyed-out chat box.
- **Look and feel: standard, clean and a bit more polished.** One main brand colour (indigo) for buttons, links and tabs; a coloured header bar with the project logo; a welcoming start page with a big search box and four cards that explain what the tool does; small icons (from Tabler, the standard icon set for our UI kit) on the number cards, tabs and buttons; cards with rounded corners and soft shadows. **Dark mode:** a button in the top-right corner (moon / sun) switches to dark mode, and the website remembers the choice. Light stays the default. Gentle colour blends are used only for decoration (the header, the title), never for data, and there are no flashy animations. Standard parts (tabs, tables, sliders) come from one ready-made UI kit (Mantine), so everything looks consistent and professional.
- **Risk colours:** pale pink = low risk, dark red = high risk, in 5 steps (0-20, 20-40, 40-60, 60-80, 80-100). In dark mode it is the other way round (low risk = dark, high risk = bright), so risky files always stand out most. One colour that gets darker is easy to read for everyone, including colour-blind people (about 1 in 12 men), which a green-to-red scale is not. Colour is used only to show risk, so it always means something.
- **Layout (my call, since you said "continue"):** map on the left, a side panel on the right with 4 tabs (File details, Risk ranking, Complexity, Project), the chat placeholder at the bottom.
- **Map details:**
  - The map picks top-to-bottom or left-to-right by itself, whichever fits the screen better.
  - Test files are hidden at first (one switch shows them), so the map starts with the project's own code.
  - Clicking a file colours what it **uses in blue** and what **uses it in orange**, and fades the rest.
  - The search box finds a file and moves the map to it.
  - The map opens at a size where the file names can be read. If the whole project fits at that size, you see all of it; if not, it opens on the file with the most links (the "hub" of the project), and the square button at the bottom left shows the whole map.
- **Checked in the browser** on requests, flask, click and express: no errors; the sliders re-rank live; the "not found" error message shows correctly.
- **Try it:** `npm run dev`, open http://localhost:5173, click an example (or a saved analysis).

### Stage 6: Demo preparation
- **What:** test on 3-5 real repos, fix any problems, save the results for offline use, and write a **demo script** (who says what, in what order). We'll also list the screenshots needed for the PPT and measure speed ("a 50-file repo takes X seconds").
- **Questions:** which repos to show? Do you want help with PPT slide content? Should we try the bonus?

### Stage 7: Bonus (only if time allows and you say yes)
- Store code in ChromaDB and add a "search code by meaning" box. This is the first piece of Phase 2.

---

## 5. Day-by-day timeline

| Day | Date (approx.) | Stages |
|---|---|---|
| Day 1 | Fri 4 – Sat 5 Dec | Stage 0 (setup) + Stage 1 (getting the code) |
| Day 2 | Sat 5 – Sun 6 Dec | Stage 2 (reading the code) |
| Day 3 | Sun 6 Dec | Stage 3 (map + risk) + Stage 4 (API) |
| Day 4 | Mon 7 Dec | Stage 5 (dashboard) |
| Day 5 | Tue 8 Dec | Stage 6 (demo prep, practice) + bonus if time allows |

If we move faster, the extra time goes to practice and the bonus. **Stages 0-5 are must-haves.**

---

## 6. Who explains what in the review (suggestion, based on report Table 3.6)

| Person | Explains | Stage |
|---|---|---|
| **Konark** | Getting the code (Node.js: validation, cloning, filtering) + reading it (Python: AST/Tree-sitter, complexity) | 1, 2 |
| **Prathmesh** | Dependency graph, fan-in/fan-out/betweenness, risk formula (Python) | 3 |
| **Viresh** | Dashboard, map view, risk table, testing (React) | 5 |
| **Siddhant** | Overall architecture (why React + Node.js + Python), how the pieces connect (API), and the Phase 2 plan (RAG + LLM, your area) | 0, 4, next phase |

Everyone should be able to run the demo.

---

## 7. What to say about the remaining 50-60%

> "We have completed the full analysis pipeline: from a GitHub link to an interactive dependency graph, complexity metrics and a heuristic refactor-priority ranking. In the next phase we will build the AI half: indexing code chunks in ChromaDB, **graph-aware retrieval** (Eq. 5.3, which combines similarity search with dependency-graph neighbours), an LLM explainer that cites files, the chat interface, and then an evaluation against static-analysis and code-search baselines."

---

## 8. Questions examiners might ask (and short answers)

| Question | Short answer |
|---|---|
| Why both Node.js and Python? The report says FastAPI. | Node.js handles the web side: requests, downloading repos, progress tracking. Python handles analysis and, later, the AI, where its libraries are best. Each layer of our architecture (Fig 5.1) can be changed independently, which the report lists as a design goal. |
| How is this different from SonarQube or other tools? | They give numbers only. We combine the dependency map, complexity and risk ranking in one view, and in Phase 2 we add plain-English answers grounded in the repo's own code and graph. |
| How do you find which file uses which? | We read the code's structure (AST) without running it, collect the import statements, and match each import to a file in the repo. |
| What about dynamic imports? | A known limitation (risk R3 in our report). We only see imports written directly in the code, and we report the ones we couldn't match. |
| How do you calculate complexity? | McCabe's cyclomatic complexity: 1 + the number of decision points (if, for, while, except, and/or, etc.). We checked our numbers against a standard library called radon. |
| Why these risk weights? | They're research parameters (Eq. 5.2). We start with equal weights, and the sliders show how the ranking changes. A proper study is planned for Phase 2. |
| Is it safe to download random repos? | Yes: a temporary folder, a shallow download, size limits, we never run the code, and the folder is deleted after analysis. |
| What if the repo is huge? | Size and file-count limits; the user gets a clear error message. |
| What is betweenness centrality? | How often a file lies on the shortest path between two other files. High betweenness means the file is a bottleneck, like a bridge. |

---

## 9. Tiny glossary

- **AST (Abstract Syntax Tree):** code turned into a tree structure so a program can read it, like grammar analysis for code.
- **Tree-sitter:** a tool that builds these trees for many languages (we use it for JavaScript).
- **Cyclomatic complexity:** the number of different paths through a function. More branches means harder to test.
- **Dependency graph:** a map where files are dots and imports are arrows.
- **Fan-in / Fan-out:** arrows coming in (who uses me) and arrows going out (whom I use).
- **Betweenness centrality:** how much of a "bridge" a file is between other files.
- **Min-max normalisation:** squeezing any number into the 0-1 range so different metrics can be added fairly.
- **Node.js + Express:** JavaScript on the server side; Express is the framework for our main server.
- **FastAPI:** the Python framework for our analysis service.
- **React + React Flow:** the website framework, plus a library for drawing interactive graphs.
- **Mantine:** a ready-made set of clean UI components (buttons, tables, tabs, sliders).
- **NetworkX:** a Python library for graphs (it computes fan-in, betweenness and so on).
- **ChromaDB / RAG / LLM:** the Phase 2 AI parts. ChromaDB stores code as searchable vectors, RAG finds the relevant code, and the LLM writes the answer.

---

## 10. What I need from you now

1. Read this file and tell me if the **finish line (section 2)** looks right to you and your team.
2. Tell me anything to change (stages, timeline, who explains what).
3. Once you say **"go"**, I'll start **Stage 0** by asking you a few simple questions first.
