# T03 · Students

Depends on: T01, T02

## Goal

Let the teacher manage students: add a student (name + group), rename or move one to another group, and delete one. After every change the row and its totals redraw immediately from the data the server returns.

## Context

Students are the rows of the grid. The page sends every change to the API and re-renders from the full snapshot the server answers, without reloading; it never edits its own copy of the data. Deleting a student cascades to that student's deliveries, so no orphan rows accumulate. Ids are positive integers allocated as `max(id)+1` per collection and never reused, so history stays stable after deletions.

## Do not

- No practice management (add, edit or delete a practice): that is T04.
- No marking or undoing of deliveries: that is T05 and T06.
- No per-practice percentage or days-left changes in the column headers: T02 already defines them and they must keep working unchanged.
- Do not touch `PLAN.md` or anything under `tasks/`.
- No dependencies and no framework: Node built-ins and browser APIs only.

## Acceptance criteria

1. **Server.** `POST /api/students` with body `{ "name": "…", "group": "…" }` creates the student with a new id (`max(id)+1`) and answers `201` with the full updated snapshot `{ "practices": [...], "students": [...], "deliveries": [...] }`. `PATCH /api/students/{id}` with the same body replaces `name` and `group` and answers `200` with the full snapshot. `DELETE /api/students/{id}` removes the student **and its deliveries** and answers `200` with the full snapshot. A blank or missing `name`, or a malformed body (invalid JSON, wrong types) answers `400`; an unknown `id` answers `404`; both with the body `{ "error": "missatge" }` and nothing changed.
2. **Logic.** `webs/lliuraments.js` exports `validateStudent({ name, group })` → `null` when `name` is a non-empty trimmed string, otherwise an error message; `addStudent(data, { name, group })` → a new data object with the student appended and `id = max(id)+1` (the input object is not mutated); `updateStudent(data, id, { name, group })` → the new data object, or `null` when no student has that `id`; `deleteStudent(data, id)` → the new data object with the student and every delivery whose `studentId` equals `id` removed, or `null` when the `id` is unknown.
3. **Page.** The form to add a student sits at the end of the page, after the table, with a `label` `Nom` for the name field, a `label` `Grup` for the group field and a `button` `Afegeix alumne`; after a successful add, rename or move, the table re-renders from the snapshot the server returned, without reloading the page. Each row shows the student name in a `th` with `scope="row"` and, on the same line next to the name, two text-only buttons `Edita` and `Esborra`; `Esborra` asks for confirmation before sending and is visually different from the other buttons. After a successful delete the row and its totals disappear from the table. When a request fails (a `400` or `404` answer, or the server not responding) the page shows a visible message with the server's error text and the table keeps its previous content.
4. **Tests.** `npm test` passes, including the T01 and T02 tests. `tests/lliuraments.test.mjs` covers `validateStudent` (blank and missing name), `addStudent` (new id is `max(id)+1` after a deletion, input not mutated), `updateStudent` (unknown id → `null`) and `deleteStudent` (the student's deliveries are removed with it, unknown id → `null`). `tests/api.test.mjs` covers `POST /api/students` → `201` with the full snapshot, `PATCH /api/students/{id}` → `200`, `DELETE /api/students/{id}` → `200` with the cascade visible in the snapshot, `POST` with a blank `name` → `400`, `PATCH` and `DELETE` on an unknown id → `404`, and that a failed request leaves the data file unchanged. No test modifies `data/lliuraments.json`.

## Tests

- `tests/lliuraments.test.mjs` — `validateStudent`, `addStudent`, `updateStudent` and `deleteStudent` cases listed in criterion 4, plus the T01 and T02 cases.
- `tests/api.test.mjs` — the student routes and error cases listed in criterion 4, on port 0 with a temporary data copy.
