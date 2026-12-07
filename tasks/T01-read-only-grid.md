# T01 · Read-only grid

Depends on: —

## Goal

Start the server and show the read-only grid: `createServer(dataFile)` in `server.js`, `GET /api/data`, and a page with one row per student, one column per practice and the derived state in every cell. Nothing is editable yet.

## Context

The teacher runs `npm start` and opens `http://localhost:3000`. `server.js` (repository root) uses Node built-ins only (`node:http`, `node:fs`, `node:path`): it serves the static files in `webs/` and the JSON API under `/api`, and reads `data/lliuraments.json` on every request (no in-memory copy). It exports `createServer(dataFile)`, which returns the server without listening; it only listens, on `PORT` or 3000 with `data/lliuraments.json`, when run directly. The page fetches its data from `GET /api/data` with `cache: "no-store"` and renders one row per student, one column per practice, and in each cell the state derived from the delivery date: `Lliurat` when `date <= dueDate`, `Tard` when `date > dueDate`, `Pendent` when there is no delivery. The page carries no data of its own: everything comes from the API.

## Do not

- No write routes and no `PATCH` or `DELETE` handlers: this task is read-only.
- No forms, buttons or any other editing control: that is T03 (students), T04 (practices) and T05 (marking).
- No per-student totals and no per-practice percentage or days-left in the column headers: that is T02.
- Do not touch `PLAN.md` or anything under `tasks/`.
- No dependencies and no framework: Node built-ins and browser APIs only.

## Acceptance criteria

1. **Server.** `GET /api/data` returns `200` with the full snapshot `{ "practices": [...], "students": [...], "deliveries": [...] }` read fresh from the data file on every request. A request to any other `/api` route returns `404` with the body `{ "error": "missatge" }` and changes nothing. `createServer(dataFile)` returns a server that is not listening; it only listens when `server.js` runs directly, on `PORT` or 3000, with `data/lliuraments.json`.
2. **Logic.** `webs/lliuraments.js` exports `deliveryState(delivery, practice)` → `"Lliurat"` when `delivery.date <= practice.dueDate`, `"Tard"` when `delivery.date > practice.dueDate`, `"Pendent"` when `delivery` is `null` or `undefined`; and `buildGrid(data)` → `{ students, practices, rows }`, where `rows` is one entry per student, each entry `{ name, cells }` with one cell per practice `{ practiceId, state, date }` (`date` is the delivery date in `YYYY-MM-DD` format, `null` when there is no delivery).
3. **Page.** `webs/index.html` shows a `header` with the app name `Lliuraments` in an `h1`, a `main` with one `section` whose `h2` is `Taula de lliuraments`, and a `footer`. The table has one row per student and one column per practice; each cell shows the state as a badge whose text is exactly `Lliurat`, `Tard` or `Pendent` (color is never the only clue) and, for a marked delivery, the date in `DD/MM/AAAA` format (for example `05/03/2026`). With no data the page shows `Encara no hi ha dades.` and with a failed `GET /api/data` it shows `No s'han pogut carregar les dades.` instead of a blank page.
4. **Tests.** `npm test` passes. `tests/lliuraments.test.mjs` covers `deliveryState` (the `date === dueDate` boundary → `Lliurat`, `date > dueDate` → `Tard`, missing delivery → `Pendent`) and `buildGrid` (one row per student, one cell per practice, correct state per cell). `tests/api.test.mjs` boots `createServer` on port 0 with a temporary copy of the data, asserts `GET /api/data` returns `200` with the full snapshot, and asserts an unknown `/api` route returns `404` with an `error` body. No test modifies `data/lliuraments.json`.

## Tests

- `tests/lliuraments.test.mjs` — `deliveryState` and `buildGrid` cases listed in criterion 4.
- `tests/api.test.mjs` — `GET /api/data` snapshot and unknown-route `404`, on port 0 with a temporary data copy.
