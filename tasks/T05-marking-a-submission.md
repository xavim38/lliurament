# T05 · Marking a submission

Depends on: T01, T02, T03, T04

## Goal

Let the teacher mark a submission: click an empty cell, pick the delivery date, and the cell becomes a locked, read-only chip showing that date, which a reload confirms is persisted.

## Context

A delivery is one `{ studentId, practiceId, date }` row: one per student and practice at most. `POST /api/deliveries` creates the row (201) and returns the full snapshot; when a delivery already exists for that pair the server answers `409` with the error envelope, because a marked cell is locked and can only be changed through the undo of T06. The page re-renders from the snapshot the server answers, so after a successful mark the cell shows the new date and state immediately, and the row totals and column header recompute from the same snapshot. Undoing and the mobile layout are not here: this task only marks.

## Do not

- No undo, delete or clear of a delivery, and no `DELETE /api/deliveries/{studentId}/{practiceId}` route: that is T06.
- No mobile layout work (sticky header and name column, card layout): that is T07. No error-message area: that is T07.
- No changes to the student and practice forms or their routes: T03 and T04 already define them and they must keep working unchanged.
- Do not store a `status` in `data/lliuraments.json`: the state stays derived from `date` and `dueDate`.
- Do not touch `PLAN.md` or anything under `tasks/`.
- No dependencies and no framework: Node built-ins and browser APIs only.

## Acceptance criteria

1. **Server.** `POST /api/deliveries` with body `{ "studentId": N, "practiceId": M, "date": "YYYY-MM-DD" }` creates the delivery and answers `201` with the full updated snapshot `{ "practices": [...], "students": [...], "deliveries": [...] }`. A second `POST` for the same `studentId` + `practiceId` pair answers `409` with the body `{ "error": "missatge" }` and changes nothing. A `date` that is not a real `YYYY-MM-DD` calendar date, a missing `date`, a `studentId` that is not an existing student or a `practiceId` that is not an existing practice answers `400` with the same error body and changes nothing.

2. **Logic.** `webs/lliuraments.js` exports `validateDelivery(data, { studentId, practiceId, date })` → `null` when `date` is a real `YYYY-MM-DD` calendar date and `studentId` and `practiceId` are ids that exist in `data`, otherwise an error message; and `addDelivery(data, { studentId, practiceId, date })` → a new data object with the delivery `{ studentId, practiceId, date }` appended, or `null` when a delivery for that `studentId` + `practiceId` pair already exists (the input object is not mutated).

3. **Page.** A cell with no delivery shows a date field (`input type="date"`) with the accessible name `Data de lliurament` and a text-only `button` `Marca`; a cell with a delivery shows only a read-only chip with the date in `DD/MM/AAAA` format and its state text (`Lliurat` or `Tard`), with no date field and no button. Clicking `Marca` sends `POST /api/deliveries` with the cell's `studentId`, `practiceId` and the chosen date, and after a `201` the page re-renders from the returned snapshot without reloading: the cell becomes the locked chip and the row totals and the column header recompute from the same snapshot. When the request fails (a `400` or `409` answer, or the server not responding) the page shows a visible message with the server's error text and the cell keeps its previous content.

4. **Tests.** `npm test` passes, including the T01, T02, T03 and T04 tests. `tests/lliuraments.test.mjs` covers `validateDelivery` (malformed `date`, `date: "2026-13-01"`, unknown `studentId: 99`, unknown `practiceId: 99`, a valid triple → `null`) and `addDelivery` (adds the row, a second call for the same pair → `null`, input not mutated). `tests/api.test.mjs` covers `POST /api/deliveries` → `201` with the full snapshot, the same pair again → `409`, `date: "2026-13-01"` → `400`, `studentId: 99` → `400`, `practiceId: 99` → `400` (unknown ids are validation errors, per the API section of PLAN.md), and that a failed request leaves the data file unchanged. No test modifies `data/lliuraments.json`.

## Tests

- `tests/lliuraments.test.mjs` — `validateDelivery` and `addDelivery` cases listed in criterion 4, plus the T01, T02, T03 and T04 cases.
- `tests/api.test.mjs` — the delivery route and error cases listed in criterion 4, on port 0 with a temporary data copy.
