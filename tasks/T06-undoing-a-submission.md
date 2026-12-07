# T06 · Undoing a submission

Depends on: T05

## Goal

Let the teacher undo a marked submission: every marked cell carries a button that asks for confirmation first, and after an accepted undo the cell goes back to pending, can be marked again, and the row totals and column header recompute from the snapshot the server returns.

## Context

Undoing deletes the delivery row (PLAN.md decision 2): `DELETE /api/deliveries/{studentId}/{practiceId}` removes it and answers `200` with the full snapshot, so the undone cell re-renders as `Pendent` and a later `POST /api/deliveries` for the same pair answers `201` again — the lock rule of T05 is 201 → 409 → DELETE → 201. The page re-renders from the snapshot the server answers, without reloading.

## Do not

- No changes to the marking form of T05 (the date field and the `Marca` button on empty cells) or to `POST /api/deliveries`: they must keep working unchanged.
- No mobile layout work (sticky header and name column, card layout): that is T07. No error-message area: that is T07.
- No changes to the student and practice forms or their routes: T03 and T04 already define them and they must keep working unchanged.
- Do not keep the date or flag an undone delivery: undoing deletes the row, and nothing new is stored in `data/lliuraments.json`.
- Do not touch `PLAN.md` or anything under `tasks/`.
- No dependencies and no framework: Node built-ins and browser APIs only.

## Acceptance criteria

1. **Server.** `DELETE /api/deliveries/{studentId}/{practiceId}` removes that delivery and answers `200` with the full updated snapshot `{ "practices": [...], "students": [...], "deliveries": [...] }`. When no delivery exists for that pair it answers `404` with the body `{ "error": "missatge" }` and changes nothing. After a successful undo, a `POST /api/deliveries` for the same `studentId` + `practiceId` pair answers `201` again (the lock rule is 201 → 409 → DELETE → 201).

2. **Logic.** `webs/lliuraments.js` exports `removeDelivery(data, studentId, practiceId)` → a new data object with the delivery whose `studentId` and `practiceId` match removed, or `null` when no delivery exists for that pair (the input object is not mutated).

3. **Page.** A marked cell shows the date chip and, next to it, a text-only `button` `Esborra` whose accessible name is `Esborra lliurament de {student} a {practice}` (for example `Esborra lliurament d'Ada Lovelace a Assembler`). Clicking it asks for confirmation before sending; a dismissed confirmation sends no request and changes nothing. After an accepted undo the page re-renders from the returned snapshot, without reloading: the cell shows the `Pendent` badge and the T05 marking controls (date field and `Marca` button), and the row totals and the column header recompute from the same snapshot. When the request fails (a `404` answer, or the server not responding) the page shows a visible message with the server's error text and the cell keeps its previous content.

4. **Tests.** `npm test` passes, including the T01, T02, T03, T04 and T05 tests. `tests/lliuraments.test.mjs` covers `removeDelivery` (removes the matching row, unknown pair → `null`, input not mutated). `tests/api.test.mjs` covers `DELETE /api/deliveries/{studentId}/{practiceId}` → `200` with the delivery gone from the full snapshot, an unknown pair → `404` with an `error` body, and the lock rule on the real stack: `POST` → `201`, `POST` again → `409`, `DELETE` → `200`, `POST` again → `201`. No test modifies `data/lliuraments.json`.

## Tests

- `tests/lliuraments.test.mjs` — `removeDelivery` cases listed in criterion 4, plus the T01, T02, T03, T04 and T05 cases.
- `tests/api.test.mjs` — the delivery-delete route and the lock rule listed in criterion 4, on port 0 with a temporary data copy.
