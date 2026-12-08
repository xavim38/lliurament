# AGENTS.md — OpenCode harness for Lliuraments

This file documents how the OpenCode harness in this repository works. It lives at the repository root; the agent, command and skill definitions live in `.agents/` (`.opencode` is a symlink to `.agents` — always write to `.agents/`, never to `.opencode/`).

## Task workflow (SDD)

The task workflow below runs **only** when the user runs the `/next-task` or `/run-tasks` command (both in `.agents/commands/`) or explicitly asks to continue task development. For normal prompts — greetings, questions, debugging, one-off fixes — answer normally and do **not** touch the "## Tasks" section of PLAN.md.

- Tasks are Markdown files in `tasks/`, one file per task, with its acceptance criteria.
- The "## Tasks" section of PLAN.md is the single source of truth for task order and status. Statuses: `N:[backlog]`, `N:[ready]`, `N:[in progress]`, `N:[in review]`, `N:[done]`.
- `/next-task` picks the highest-priority `[ready]` task (lowest N), implements that one task only, validates its acceptance criteria, marks it `[done]` only when every criterion passes, moves every `[backlog]` task whose dependencies are now done to `[ready]`, and commits it as `TXX: <title>`. If validation fails, the task goes back to `[ready]` with the reason written below it and nothing is committed. A task left `[in progress]` or `[in review]` by an interrupted run goes back to `[ready]` before the next one is picked.
- `/run-tasks` runs that workflow in a loop — one task per cycle — until no `[ready]` task is left, a cycle fails or the `$ARGUMENTS` limit is reached (10 if no number is given), then prints a summary.
- The orchestrator makes the commits itself, with only `git status`, `git diff`, `git log`, `git add` and `git commit`, run one at a time (never chained with `&&` or `;`). Pushing is not allowed: `opencode.json` (the OpenCode config at the repository root, with `default_agent: "build"`) asks first before any `git push *` command.

## Agents (`.agents/agents/`)

- **orchestrator** (primary) — coordinates one task at a time: reads "## Tasks" in PLAN.md, delegates implementation to the programmer and validation to the reviewer, and marks a task done only when every acceptance criterion passes. Writes no code: the only file it edits is PLAN.md (the "## Tasks" section), and it makes the commit itself.
- **programmer** (subagent) — implements exactly one task with small, dependency-free changes and reports the files it changed. Loads the `project-design` skill when the task touches HTML or CSS. Never edits PLAN.md or `tasks/*`.
- **reviewer** (subagent) — reviews the files changed by one task, loads the `code-review` skill first, checks every acceptance criterion, runs the tests and looks for regressions. Never edits files and never runs `npm start`.

## Skills (`.agents/skills/`)

- **project-design** — visual and structural design rules for the pages (semantic HTML, one stylesheet `webs/styles.css`, dense tables, mobile card layout). Used when creating or changing HTML, CSS or page JavaScript, and when reviewing UI.
- **code-review** — the review checklist for this app: acceptance criteria, regressions, data only through the API, server validation and HTTP codes, `textContent` over `innerHTML`, design rules, code simplicity.

## Project structure

- `server.js` (repository root) — the Node server, Node built-ins only (`node:http`, `node:fs`, `node:path`…). It serves the static files in `webs/` and a JSON API under `/api`. It exports `createServer(dataFile)`; it only listens when run directly, on `PORT` or 3000, with `data/lliuraments.json`.
- `webs/` — the whole web app: `index.html`, `styles.css` (all styles), `main.js` (DOM code) and `lliuraments.js` (pure app logic, an ES module also used by the server and the tests). No web file goes at the repository root.
- `data/lliuraments.json` — the data file. The page reads and writes it only through the API, never directly.
- `tests/` — the tests: `lliuraments.test.mjs` (logic) and `api.test.mjs` (API).
- The app runs with `npm start` and opens at `http://localhost:3000`.

## Validation

- Validate with `npm test` (`node --test`, which discovers the `*.test.mjs` files in `tests/`). No test dependencies are installed.
- Run all tests, not only the new ones, after every change; a task is done only when every test passes.
- Tests must not modify `data/lliuraments.json`: API tests start `createServer` on port 0 with a temporary copy of the data, make requests with `fetch` and close the server when done.
- Nobody runs `npm start` to validate; it never exits.

## Language

- The whole harness (agents, commands, skills and this AGENTS.md), the code, comments, file and function names, JSON keys, PLAN.md, the task files and the commit messages are always written in **English**, even when the user writes in Catalan.
- Only the text the user sees on the web page and `README.md` are written in **Catalan**.
- Reply to the user in the user's own language.
