---
name: project-design
description: Visual and structural design rules for the app's pages (semantic HTML, one stylesheet, dense tables, mobile card layout). Use when creating or changing any HTML, CSS or page JavaScript, and when reviewing UI against these rules.
---

# Project design

Pages must look like a finished product, not a prototype. Follow every rule below when building or reviewing a page.

## Structure

- Semantic HTML: a `header` with the app name in an `h1`, a `main`, one `section` with its own `h2` per block, and a `footer`.
- The `html` element carries `lang="ca"`. The `head` contains `meta charset`, `meta viewport` and a descriptive `title`.

## Styles

- All styles live in `webs/styles.css`. No `style` attributes in the HTML and no styles applied from JavaScript.
- Colors, spacing and radii are defined **once** as CSS custom properties in `:root` and reused from there.
- One single font family: the system font stack. Base font size of 16px or more.
- Content is centered with a maximum width of 1280px. Every block is a card: white background, soft border, rounded corners, sitting on a light gray page background.

## Tables

- Header cells use `th` with `scope="col"`. The name of each row goes in a `th` with `scope="row"`.
- Rows are separated by a thin line and cells have enough padding.
- Every data cell carries a `data-label` attribute with its column title; mobile styles use it to label each line.

## States

- States are shown as badges: the text plus a soft background color — green for *Lliurat*, amber for *Tard*, gray for *Pendent*.
- Color is never the only clue: the text is always there.

## Density (from 700px wide up)

- The main table is the centerpiece of the page and must be compact.
- Each row has a single line of content and never exceeds 56px in height. Inside a cell, the state and the date sit side by side, never stacked, and the date is small text.
- Actions (*Edita*, *Esborra*) are small text-only buttons with no background and no border. In a student row they go next to the name, on the same line.
- A practice header is narrow: the column has `max-width: 200px`, the title may take two lines (`white-space: normal`) and, below it on one line of small text, go the date, the days and the actions.
- The student-name column is no wider than 280px. With three practices plus the summary columns, the whole table fits in a 1280px window without horizontal scrolling.
- The first column stays fixed (`position: sticky`) when the table scrolls horizontally.

## Page order

- The table comes first; the forms to add new items go at the end of the page.

## Controls

- Everything clickable is a `button` element with visible text. Every form field has its own `label`.
- Delete buttons look different from the other buttons.
- Every action gives visible feedback: the table updates and, when something fails, a message appears.

## Accessibility

- AA text contrast, visible focus on every interactive element, and nothing that depends on the mouse alone.

## Mobile (below 700px wide)

- Inside a `max-width: 699px` media query, and with CSS only — no HTML changes — the main table stops being a grid and becomes one card per student.
- The `table`, `tbody`, rows and cells become `display: block`.
- Each `tbody` row is a card with a border, a radius and a margin.
- The name cell takes the full width at the top of the card, with the full name readable (never truncated or hidden) and its actions below or beside it; here it is not sticky.
- Each data cell is one line of the card: the column title on the left, via `data-label` with `::before` and `content: attr(data-label)`, and the cell content on the right. The label takes at least half the line width and never breaks mid-word (no `word-break: break-all`).
- The table header stays visible: each practice `th` is a block with the title, the date and the actions stacked, before the cards. The other header cells — the corner one and the summary columns — are hidden; on mobile only the practice headers show.
- The footer row shows as one more card.
- The page never scrolls horizontally at any width from 360px up: no element is wider than the screen.

## Responsive

- The page must look right from 360px wide up to desktop.

## Messages

- While data loads, when data cannot be loaded or saved, and when a list is empty, the page shows a clear message in Catalan.
