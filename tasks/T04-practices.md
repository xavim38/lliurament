# T04 · Practices

Depends on: T01, T02

## Goal

Let the teacher manage practices: add a practice (title + due date), edit either field, and delete one. After every change the affected column redraws immediately from the data the server returns, and because statuses are derived from the due date, editing a `dueDate` recolours the whole column at once.

## Context

Practices are the columns of the grid. The page sends every change to the API and re-renders from the full snapshot the server answers, without reloading; it never edits its own copy of the data. Status is never stored: the server re-derives it from `date <= dueDate` on every render, so moving a practice's due date re-derives that column's statuses (a delivery that was on time can become late, and the other way round) and changes the days-left text in the column header. Deleting a practice cascades to its deliveries, so no orphan rows accumulate. Ids are positive integers allocated as `max(id)+1` per collection and never reused, so history stays stable after deletions.

## Do not

- No student management (add, rename, move or delete a student): that is T03.
- No marking or undoing of deliveries: that is T05 and T06.
- No changes to the column-header totals defined in T02 (percentage and days left): they must keep working unchanged and recompute from the new `dueDate`.
- Do not store any status or derived value in `data/lliuraments.json`: status stays derived from `date` and `dueDate`.
- Do not touch `PLAN.md` or anything under `tasks/`.
- No dependencies and no framework: Node built-ins and browser APIs only.

## Acceptance criteria

1. **Server.** `POST /api/practices` with body `{ "title": "…", "dueDate": "YYYY-MM-DD" }` creates the practice with a new id (`max(id)+1`) and answers `201` with the full updated snapshot `{ "practices": [...], "students": [...], "deliveries": [...] }`. `PATCH /api/practices/{id}` with the same body replaces `title` and `dueDate` and answers `200` with the full snapshot; the statuses of that column re-derive from the new `dueDate` on every later read, because nothing stores a status. `DELETE /api/practices/{id}` removes the practice **and every delivery whose `practiceId` equals `id`** and answers `200` with the full snapshot. A blank or missing `title`, a `dueDate` that is not a real `YYYY-MM-DD` calendar date (for example `"2026-13-01"` or `"2026-02-30"`), or a malformed body (invalid JSON, wrong types) answers `400`; an unknown `id` answers `404`; both with the body `{ "error": "missatge" }` and nothing changed.

2. **Logic.** `webs/lliuraments.js` exports `validatePractice({ title, dueDate })` → `null` when `title` is a non-empty trimmed string and `dueDate` is a real `YYYY-MM-DD` calendar date, otherwise an error message; `addPractice(data, { title, dueDate })` → a new data object with the practice appended and `id = max(id)+1` (the input object is not mutated); `updatePractice(data, id, { title, dueDate })` → the new data object with that practice replaced, or `null` when no practice has that `id`; `deletePractice(data, id)` → the new data object with the practice and every delivery whose `practiceId` equals `id` removed, or `null` when the `id` is unknown.

3. **Page.** The form to add a practice sits after the student form (after the table, where T03 put it): a `label` `Títol` for the title field, a `label` `Data límit` for the due-date field and a `button` `Afegeix pràctica`; after a successful add, edit or delete, the table re-renders from the snapshot the server returned, without reloading the page, and the edited column shows the new due date in `DD/MM/AAAA` format with its percentage and days-left text recomputed from it. Each column header shows, under the practice title, two text-only buttons `Edita` and `Esborra`; `Esborra` asks for confirmation before sending and is visually different from the other buttons. After a successful delete the column and its header totals disappear from the table. When a request fails (a `400` or `404` answer, or the server not responding) the page shows a visible message with the server's error text and the table keeps its previous content.

4. **Tests.** `npm test` passes, including the T01, T02 and T03 tests. `tests/lliuraments.test.mjs` covers `validatePractice` (blank title, malformed `dueDate` such as `2026-13-01`, a valid pair → `null`), `addPractice` (new id is `max(id)+1` after a deletion, input not mutated), `updatePractice` (unknown id → `null`; changing `dueDate` makes `deliveryState` answer `Tard` for a delivery that was `Lliurat`) and `deletePractice` (the practice's deliveries are removed with it, unknown id → `null`). `tests/api.test.mjs` covers `POST /api/practices` → `201` with the full snapshot, `PATCH /api/practices/{id}` → `200` with the statuses of that column re-derived in the returned snapshot, `DELETE /api/practices/{id}` → `200` with the cascade visible in the snapshot, `POST` with a blank `title` → `400`, `POST` with `dueDate: "2026-13-01"` → `400`, `PATCH` and `DELETE` on an unknown id → `404`, and that a failed request leaves the data file unchanged. No test modifies `data/lliuraments.json`.

## Tests

- `tests/lliuraments.test.mjs` — `validatePractice`, `addPractice`, `updatePractice` and `deletePractice` cases listed in criterion 4, plus the T01, T02 and T03 cases.
- `tests/api.test.mjs` — the practice routes and error cases listed in criterion 4, on port 0 with a temporary data copy.
