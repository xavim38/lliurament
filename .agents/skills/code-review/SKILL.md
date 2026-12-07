---
name: code-review
description: How to review changes in this app (dependency-free HTML/CSS/JS frontend plus a Node server). Use when reviewing or validating code changes for a task, checking acceptance criteria, or looking for regressions.
---

# Code review

This app is a plain HTML + CSS + JavaScript frontend served by a small Node server, with no third-party dependencies. Review changes for one task at a time, in this exact order, and report a pass/fail verdict for each check.

## 1. Acceptance criteria

- Read the task file under `tasks/` and check every acceptance criterion, one by one, against the actual code.
- A criterion only passes when it can be verified by reading the code or running the tests, not by assumption.

## 2. Existing features

- Check that nothing that worked before is broken: look for regressions, changed behavior or side effects introduced by the diff, beyond the scope of the task.

## 3. Data flows through the API

- The page must fetch and save data **only** through the server API (`GET /api/data` with `cache: "no-store"`, and the write routes). It never reads `data/lliuraments.json` directly and carries no data written into its code or HTML: no hard-coded lists, names, dates or statuses embedded in JS or HTML.
- After each change the page re-renders from the data the server returns, without reloading. If the server does not respond or returns an error, a visible message appears instead of a blank page.
- If a list is empty, the page shows an empty-state message instead of fabricated data.
- A new feature must be visible on the page, not only in tests.

## 4. Server boundaries

- The server reads the data file on every request and writes it back on every change (first to a temporary file, then renamed), keeping no copy in memory.
- Every successful write answers `200` with the full updated data. Invalid data or malformed JSON answers `400`; an unknown route or an id that does not exist answers `404`. Errors always carry the body `{ "error": "message" }` and change nothing.
- Request bodies over 100 kB are rejected.
- The server never serves files from outside `webs/`: no path traversal, no absolute-path escape, static file resolution must stay inside `webs/`.

## 5. Safe DOM insertion

- Any text that comes from data (API responses, user input) is inserted with `textContent` (or `createTextNode`), never with `innerHTML`. Flag every `innerHTML` use that can receive data.

## 6. Design rules

- Check the page against the `project-design` skill: structure, styles, tables, states, density, controls, accessibility and mobile layout.

## 7. Code quality

- The code is simple and readable: no dead code, no commented-out blocks, no leftover `console.log`.

## How to fix what you find

- Avoid large refactorings. Prefer small, targeted fixes that solve the exact problem found, and say which file and line the problem is in.
