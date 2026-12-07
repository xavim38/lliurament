# T02 · Derived totals

Depends on: T01

## Goal

Show the derived totals that already exist in the data: per student, how many practices are submitted, submitted late and still pending; per practice, the submission percentage and the days left until the deadline (or how many days it is overdue).

## Context

On top of the read-only grid, the teacher reads totals without clicking anything. Each student row shows how many practices that student has submitted, how many late and how many pending. Each practice column header shows the submission percentage for that practice and the days left until its due date, or how many days it is overdue when the date has passed. Everything is derived from `GET /api/data` on every render — nothing stored is recomputed from stale state, and nothing is written to the data file.

## Do not

- No editing of anything: no forms, buttons or links that change data. Adding students is T03, adding practices is T04, marking a delivery is T05.
- No new API routes and no changes to `GET /api/data`: the totals are derived from the existing snapshot.
- Do not store totals or any derived value in `data/lliuraments.json`: status and totals stay derived.
- Do not touch `PLAN.md` or anything under `tasks/`.
- No dependencies and no framework: Node built-ins and browser APIs only.

## Acceptance criteria

1. **Server.** No new route: `GET /api/data` keeps returning `200` with the full snapshot and is the only request the page makes. A request to any other `/api` route still returns `404` with the body `{ "error": "missatge" }` and changes nothing.
2. **Logic.** `webs/lliuraments.js` exports `studentTotals(data, student)` → `{ done, late, pending }` (counts of deliveries with `date <= dueDate`, `date > dueDate` and of practices with no delivery, over all practices); `practiceStats(data, practice)` → `{ percent, daysLeft }`, where `percent` is the integer percentage of students with a delivery for that practice (0 when there are no students, 100 when everyone has one) and `daysLeft` is `Math.round((practice.dueDate - today) / 86400000)` computed from plain `YYYY-MM-DD` calendar dates (negative = overdue, `0` = due today); and `formatDate(isoDate)` → `DD/MM/AAAA` (for example `2026-03-05` → `05/03/2026`).
3. **Page.** Each student row shows, after the name, the totals text `Fets: N · Tard: N · Pents: N` with the numbers from `studentTotals`. Each practice column header shows the practice title, the date in `DD/MM/AAAA` format and, on one line of small text, the percentage followed by the days text: `Falta N dia` / `Falten N dies` when `daysLeft` is positive, `Avui` when `daysLeft` is `0`, and `N dies de retard` when `daysLeft` is negative (for example `1 dia de retard` / `3 dies de retard`). All of this text is generated from data with `textContent`, never `innerHTML`.
4. **Tests.** `npm test` passes, including the T01 tests. `tests/lliuraments.test.mjs` covers `studentTotals` (all on time, mixed on time/late/pending, none delivered), `practiceStats` (0 %, 100 %, a middle percentage, `daysLeft` negative, `0` and positive, and a month/year boundary such as `2026-02-28` vs `2026-03-01`) and `formatDate` (at least `2026-03-05` → `05/03/2026`). `tests/api.test.mjs` still passes: `GET /api/data` returns `200` with the full snapshot and an unknown `/api` route returns `404` with an `error` body. No test modifies `data/lliuraments.json`.

## Tests

- `tests/lliuraments.test.mjs` — `studentTotals`, `practiceStats` and `formatDate` cases listed in criterion 4, plus the T01 cases for `deliveryState` and `buildGrid`.
- `tests/api.test.mjs` — unchanged from T01: `GET /api/data` snapshot and unknown-route `404`, on port 0 with a temporary data copy.
