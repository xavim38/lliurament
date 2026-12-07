# Lliuraments — build plan

## Objective

A single-teacher, no-login web app to track a group's project submissions: one row per student, one column per practice, each cell showing **on time / late / pending**. The teacher marks a submission by entering its date (the cell then locks), can undo it behind a confirm button, and manages students and practices. Runs locally: `npm start` → `http://localhost:3000`, zero dependencies, no build step, Node built-ins only (`node:http`, `node:fs`, `node:test`).

## Folder structure

```
server.js                 # entry point: static file serving + /api routing (Node built-ins only: node:http, node:fs, node:path…)
webs/
  index.html              # the single page
  styles.css              # ALL styles (no style attributes in HTML, no styles from JS)
  main.js                 # DOM code: fetch snapshot, wire events, re-render after each mutation
  lliuraments.js          # PURE app logic (ESM module used by the page, the server and the tests)
tests/
  lliuraments.test.mjs    # logic tests (node:test + node:assert)
  api.test.mjs            # API tests: createServer on port 0 with a temp copy of the data
data/
  lliuraments.json        # the data file (see open questions)
package.json              # { type: module, scripts: { start, test } }
```

No web file goes at the repository root: everything the browser loads lives in `webs/`. `server.js` serves the files in `webs/` and a JSON API under `/api`. The page gets its data with `fetch("/api/data", { cache: "no-store" })` and saves every change through the API: it never reads the JSON file directly and carries no data written into its code or HTML.

Two decisions worth confirming:

1. **Shared logic lives in `webs/lliuraments.js` and is imported by `server.js` too.** It is an ES module loaded by the browser via `<script type="module">` *and* imported directly by Node and the tests — one copy of the status/percentage rules, no duplication. It stays pure (data in, data out, no DOM) and separate from the DOM code in `main.js` and from the server.
2. **`package.json` sets `"type": "module"`** so `.js` is ESM in both runtimes. `npm start` → `node server.js`, `npm test` → `node --test` (it discovers the `*.test.mjs` files in `tests/`).

## Data model

`data/lliuraments.json`:

```json
{
  "practices": [{ "id": 1, "title": "Assembler", "dueDate": "2026-10-14" }],
  "students":  [{ "id": 1, "name": "Ada Lovelace", "group": "2DAM" }],
  "deliveries": [{ "studentId": 1, "practiceId": 1, "date": "2026-10-20" }]
}
```

- **Ids** are positive integers, allocated as `max(id)+1` per collection and **never reused**, so history stays stable after deletions.
- **Dates** are `YYYY-MM-DD` strings, compared as plain calendar dates (no `new Date()` string parsing, no timezone drift).
- **`deliveries` stores only `date`** — status is *derived*, never stored: `on time` when `date <= dueDate`, `late` when `date > dueDate`, `pending` when no delivery row exists. Deriving it means editing a practice's `dueDate` automatically re-colours the whole column, and there is no stale `status` field to keep in sync. (Say the word if you'd rather store `status` explicitly.)
- Deleting a student or practice **cascades** to its deliveries, so no orphan rows can accumulate.
- Writes are read-modify-write of the whole file, serialised through one in-memory promise queue and written via `writeFileSync` to a `.tmp` file + `renameSync` (no torn file).

## API

All under `/api`, JSON in and out. Every response returns the **full snapshot** (`{ practices, students, deliveries }`) so the client re-renders from one source of truth and can never drift from the server.

| Method + path | Body | Behaviour |
|---|---|---|
| `GET /api/data` | – | full snapshot |
| `POST /api/students` | `{ name, group }` | 201, new id |
| `PATCH /api/students/{id}` | `{ name, group }` | rename / move group |
| `DELETE /api/students/{id}` | – | removes the student **and its deliveries** |
| `POST /api/practices` | `{ title, dueDate }` | 201, new id |
| `PATCH /api/practices/{id}` | `{ title, dueDate }` | re-derives that column's statuses |
| `DELETE /api/practices/{id}` | – | removes the practice **and its deliveries** |
| `POST /api/deliveries` | `{ studentId, practiceId, date }` | 201 = first mark (locks the cell); **409** if one already exists |
| `DELETE /api/deliveries/{studentId}/{practiceId}` | – | 404 if none exists |

Errors share one envelope: `{ "error": { "code": "CONFLICT", "message": "…" } }` with codes `NOT_FOUND`, `CONFLICT`, `VALIDATION`, `NOT_FOUND` for unknown paths. `VALIDATION` covers empty `name`/`title`, a malformed `dueDate`/`date`, and `studentId`/`practiceId` that don't exist — **the server re-validates everything**, the browser check is only an affordance.

## Testing strategy

**Automated (`npm test`, nothing to install):**

- `domain.test.js` — the rules that must never be wrong: `date <= dueDate` → on time, `>` → late, missing → pending; the `dueDate === date` boundary; per-student done/late/pending totals; per-practice percentage (including 0 % and 100 %); days-left sign (negative = overdue, 0 = due today); month/year boundaries and `2026-02-29`-style invalid dates.
- `validate.test.js` — every rejection path above, plus payloads that *look* fine but aren't (`date: "2026-13-01"`, `studentId: 99`).
- `store.test.js` — missing file → empty model; corrupt JSON → a clear error rather than silent data loss; ids never reused; cascade deletes; concurrent writes don't interleave.
- `api.test.js` — the real stack: `server.js` on port 0 with `LFIURAMENTS_DATA=/tmp/opencode/…` per run, asserting status codes and bodies, the **lock rule** (201 → 409 → DELETE → 201 again), cascade deletes, and that `PATCH /api/practices/{id}` moving a `dueDate` flips a marked cell from on-time to late.

**Checked by hand (not automatable here):**

- Mobile layout at ~360–390 px: horizontal scroll with the student name and status column pinned, tap targets ≥ 44 px.
- Keyboard and screen-reader path: tab order through cells and buttons, undo announced via `aria-live`, status never conveyed by colour alone.
- That the confirm dialog actually blocks an accidental undo, and that a rejected mutation rolls the cell back with a visible message.
- That the JSON file survives a Ctrl-C mid-write and a restart with data intact.

## The seven features, in build order

1. **Read-only grid** — the teacher starts the server, opens `http://localhost:3000` and sees the student × practice table with each cell already coloured on time / late / pending, with nothing editable yet.
2. **Derived totals** — the teacher reads, on each row, how many practices that student has submitted, submitted late and still pending, and in each column header the submission percentage and the days left until the deadline (or how many days it is overdue).
3. **Students** — the teacher adds a student (name + group), renames or moves one, and deletes one, with the row and its totals redrawing immediately.
4. **Practices** — the teacher adds a practice (title + due date), edits either field, and deletes one, and the affected column recolours instantly because statuses are derived from the due date.
5. **Marking a submission** — the teacher clicks an empty cell, picks the date, and the cell becomes a locked, read-only chip showing that date, which a reload confirms is persisted.
6. **Undoing a submission** — the teacher undoes a marked submission with an `Esborra` button that asks for confirmation first; the cell goes back to pending and can be marked again.
7. **Mobile and feedback** — the teacher uses the whole thing comfortably on a phone: horizontal scroll with the student name and status column pinned, status text next to the colour, and a message whenever a change is saved or refused.

## Three things to settle before building

1. **`data/` in git or not?** I'd gitignore it (it's the teacher's data, not source) and ship a `data/lliuraments.example.json` seed instead — tell me if you'd rather commit the real file.
2. **Undo = delete the row, or keep the date and flag it?** I'd delete it, so an undone cell goes back to *pending* and can be re-marked (which is what makes the 409 rule testable).
3. **`group`** — free text per student, or a fixed list you pick from? Free text is one less thing to configure; a fixed list gives you per-group filtering later.

## Tasks

- 1:[done] T01 — Read-only grid — `tasks/T01-read-only-grid.md`
- 2:[done] T02 — Derived totals — `tasks/T02-derived-totals.md` (depends on T01)
- 3:[ready] T03 — Students — `tasks/T03-students.md` (depends on T01 and T02)
- 4:[ready] T04 — Practices — `tasks/T04-practices.md` (depends on T01 and T02)
- 5:[backlog] T05 — Marking a submission — `tasks/T05-marking-a-submission.md` (depends on T01, T02, T03 and T04)
- 6:[backlog] T06 — Undoing a submission — `tasks/T06-undoing-a-submission.md` (depends on T05)
- 7:[backlog] T07 — Mobile and feedback — `tasks/T07-mobile-and-feedback.md` (depends on T05 and T06)
