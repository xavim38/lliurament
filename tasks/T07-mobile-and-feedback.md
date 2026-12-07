# T07 · Mobile and feedback

Depends on: T05, T06

## Goal

Make the whole thing comfortable on a phone and give feedback on every change: at ~360–390 px the table scrolls horizontally with the student name and the status kept visible (or reflows into cards), the status text always sits next to the colour, and a message appears whenever a change is saved or refused.

## Context

The grid already works on a desktop width (T01) and every mutation already exists (T03–T06). This task changes only how the page looks and feels on a small screen and how it reports results: `webs/styles.css` (the only stylesheet — no style attributes in HTML, no styles from JS) and the DOM code in `webs/main.js`. The undo button from T06 and the marking controls from T05 must keep working unchanged; what changes is that their result is now announced through one message area.

## Do not

- No new API routes and no changes to `GET /api/data` or to any mutation route: the API is finished after T06.
- No new pure functions and no changes to the rules in `webs/lliuraments.js`: this task is CSS and DOM code only.
- No changes to what the marking and undo controls do (T05 and T06): only where and how their result is announced changes.
- Do not convey status by colour alone: the `Lliurat` / `Tard` / `Pendent` text stays next to the colour.
- Do not touch `PLAN.md` or anything under `tasks/`.
- No dependencies and no framework: Node built-ins and browser APIs only.

## Acceptance criteria

1. **Server.** No new route and no change to any route: `GET /api/data` and the mutation routes of T03–T06 answer exactly as they did at the end of T06 (unknown `/api` path → `404` with the `{ "error": "missatge" }` body; invalid data → `400`; unknown id → `404`).

2. **Logic.** `webs/lliuraments.js` gains no new export and its functions behave unchanged: the layout and the messages live in `webs/styles.css` and `webs/main.js` only, and every status and message text is generated with `textContent`, never `innerHTML`.

3. **Page.** At ~360–390 px the table scrolls horizontally with the student name column and the status column pinned (or reflows into one card per student that keeps the name and the status visible), and every tap target — date field, `Marca`, `Edita`, `Esborra` — is at least 44 px. The status badge keeps its text (`Lliurat`, `Tard` or `Pendent`) next to its colour, and the undo button keeps the accessible name `Esborra lliurament de {student} a {practice}` from T06. A message area sits outside the `table`, always present in the DOM with `aria-live="polite"`: after a saved change it shows `S'ha desat.` and after a refused one (a `400`, `404` or `409` answer, or the server not responding) it shows the server's `error` text, so a screen reader announces both.

4. **Tests.** `npm test` passes, including every test from T01 to T06. `tests/lliuraments.test.mjs` and `tests/api.test.mjs` gain no new case — this task adds no pure logic and no API behaviour — and all their existing cases keep passing against the unchanged API. No test modifies `data/lliuraments.json`.

## Tests

- `tests/lliuraments.test.mjs` — unchanged from T06: every logic case from T01 to T06 still passes.
- `tests/api.test.mjs` — unchanged from T06: every API case from T01 to T06 still passes, on port 0 with a temporary data copy.
