// DOM code: fetches the snapshot from the API and renders the grid, and sends
// every change (add, edit, delete, mark a delivery) to the API. After a
// successful write the page re-renders from the snapshot the server answers —
// it never edits its own copy of the data. All text goes through textContent.

import { buildGrid, formatDate, practiceStats, studentTotals } from "./lliuraments.js";

const gridRoot = document.getElementById("grid");
const gridMessage = document.getElementById("grid-message");
const studentForm = document.getElementById("student-form");
const nameInput = document.getElementById("student-name");
const groupInput = document.getElementById("student-group");
const formMessage = document.getElementById("student-form-message");
const practiceForm = document.getElementById("practice-form");
const titleInput = document.getElementById("practice-title");
const dueDateInput = document.getElementById("practice-due-date");
const practiceFormMessage = document.getElementById("practice-form-message");

// The page's only state: the last snapshot the server returned, plus the ids
// of the student and the practice whose row or column currently shows the
// inline edit form (or null).
let data = null;
let editingId = null;
let editingPracticeId = null;

// "Falta N dia" / "Falten N dies" / "Avui" / "N dies de retard".
function daysText(daysLeft) {
  if (daysLeft === 0) return "Avui";
  if (daysLeft > 0) return `Falta${daysLeft === 1 ? "" : "n"} ${daysLeft} dia${daysLeft === 1 ? "" : "s"}`;
  const late = Math.abs(daysLeft);
  return `${late} dia${late === 1 ? "" : "s"} de retard`;
}

// The status line under the table: it shows next to the table, never
// replacing it, so a failed request leaves the table's content untouched.
function showMessage(text) {
  gridMessage.hidden = false;
  gridMessage.textContent = text;
}

function clearMessage() {
  gridMessage.hidden = true;
  gridMessage.textContent = "";
}

// Small text-only button without background or border (styled in styles.css).
function makeButton(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

// Inline edit of one student: a small form (name + group, prefilled) that
// sends PATCH on submit.
function buildEditForm(student) {
  const form = document.createElement("form");
  form.className = "edit-form";

  const nameLabel = document.createElement("label");
  nameLabel.textContent = "Nom";
  nameLabel.htmlFor = `edit-name-${student.id}`;
  const nameField = document.createElement("input");
  nameField.id = `edit-name-${student.id}`;
  nameField.type = "text";
  nameField.required = true;
  nameField.value = student.name;

  const groupLabel = document.createElement("label");
  groupLabel.textContent = "Grup";
  groupLabel.htmlFor = `edit-group-${student.id}`;
  const groupField = document.createElement("input");
  groupField.id = `edit-group-${student.id}`;
  groupField.type = "text";
  groupField.value = student.group ?? "";

  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary-action";
  save.textContent = "Desa";

  const cancel = makeButton("Cancel·la", "row-action", () => {
    editingId = null;
    renderGrid(data);
  });

  form.append(nameLabel, nameField, groupLabel, groupField, save, cancel);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = nameField.value.trim();
    if (name.length === 0) {
      showMessage("El nom no pot ser buit.");
      return;
    }
    void applyChange(
      apiRequest("PATCH", `/api/students/${student.id}`, {
        name,
        group: groupField.value.trim(),
      })
    );
  });

  return form;
}

// The student-name cell: the name and, on the same line next to the name,
// the row actions (or the open edit form).
function renderNameCell(row) {
  const name = document.createElement("th");
  name.scope = "row";

  if (editingId === row.student.id) {
    name.append(buildEditForm(row.student));
    return name;
  }

  const text = document.createElement("span");
  text.className = "student-name";
  text.textContent = row.name;

  const editButton = makeButton("Edita", "row-action", () => {
    editingId = row.student.id;
    renderGrid(data);
  });
  const deleteButton = makeButton("Esborra", "row-action row-action-danger", () => {
    if (window.confirm(`Segur que vols esborrar ${row.name} i els seus lliuraments?`)) {
      void removeStudent(row.student);
    }
  });

  name.append(text, " ", editButton, " ", deleteButton);
  return name;
}

// Inline edit of one practice: a small form (title + due date, prefilled)
// that sends PATCH on submit. On success the column re-renders from the
// snapshot the server answers, with the totals recomputed from the new date.
function buildPracticeEditForm(practice) {
  const form = document.createElement("form");
  form.className = "edit-form";

  const titleLabel = document.createElement("label");
  titleLabel.textContent = "Títol";
  titleLabel.htmlFor = `edit-title-${practice.id}`;
  const titleField = document.createElement("input");
  titleField.id = `edit-title-${practice.id}`;
  titleField.type = "text";
  titleField.required = true;
  titleField.value = practice.title;

  const dateLabel = document.createElement("label");
  dateLabel.textContent = "Data límit";
  dateLabel.htmlFor = `edit-due-date-${practice.id}`;
  const dateField = document.createElement("input");
  dateField.id = `edit-due-date-${practice.id}`;
  dateField.type = "date";
  dateField.required = true;
  dateField.value = practice.dueDate;

  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary-action";
  save.textContent = "Desa";

  const cancel = makeButton("Cancel·la", "row-action", () => {
    editingPracticeId = null;
    renderGrid(data);
  });

  form.append(titleLabel, titleField, dateLabel, dateField, save, cancel);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = titleField.value.trim();
    if (title.length === 0 || dateField.value.length === 0) {
      showMessage("El títol i la data límit no poden ser buits.");
      return;
    }
    void applyChange(
      apiRequest("PATCH", `/api/practices/${practice.id}`, {
        title,
        dueDate: dateField.value,
      })
    );
  });

  return form;
}

// The practice column header: title, date and totals line (the T02 header),
// and under them the column actions (or the open edit form).
function renderPracticeHeader(practice, grid) {
  const th = document.createElement("th");
  th.scope = "col";

  const title = document.createElement("span");
  title.className = "practice-title";
  title.textContent = practice.title;

  const date = document.createElement("span");
  date.className = "date";
  date.textContent = formatDate(practice.dueDate);

  const { percent, daysLeft } = practiceStats(grid.data, practice);
  const meta = document.createElement("span");
  meta.className = "practice-meta";
  meta.textContent = `${percent}% · ${daysText(daysLeft)}`;

  const actions = document.createElement("span");
  actions.className = "practice-actions";

  if (editingPracticeId === practice.id) {
    actions.append(buildPracticeEditForm(practice));
  } else {
    const editButton = makeButton("Edita", "row-action", () => {
      editingPracticeId = practice.id;
      renderGrid(data);
    });
    const deleteButton = makeButton("Esborra", "row-action row-action-danger", () => {
      if (window.confirm(`Segur que vols esborrar ${practice.title} i els seus lliuraments?`)) {
        void removePractice(practice);
      }
    });
    actions.append(editButton, " ", deleteButton);
  }

  th.append(title, " ", date, " ", meta, actions);
  return th;
}

// A cell with no delivery yet: a date field and a Marca button that sends
// POST /api/deliveries and re-renders from the snapshot the server answers.
// On failure the cell keeps its previous content and only the message shows.
function renderMarkForm(student, practice) {
  const form = document.createElement("form");
  form.className = "mark-form";

  const dateField = document.createElement("input");
  dateField.type = "date";
  dateField.required = true;
  dateField.setAttribute("aria-label", "Data de lliurament");

  const mark = document.createElement("button");
  mark.type = "submit";
  mark.className = "primary-action";
  mark.textContent = "Marca";

  form.append(dateField, mark);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (dateField.value.length === 0) {
      showMessage("Tria la data de lliurament.");
      return;
    }
    void applyChange(
      apiRequest("POST", "/api/deliveries", {
        studentId: student.id,
        practiceId: practice.id,
        date: dateField.value,
      })
    );
  });

  return form;
}

function renderGrid(snapshot) {
  const grid = buildGrid(snapshot);

  if (grid.practices.length === 0 || grid.rows.length === 0) {
    gridRoot.replaceChildren();
    showMessage("Encara no hi ha dades.");
    return;
  }

  const table = document.createElement("table");

  const head = document.createElement("thead");
  const headRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.className = "corner";
  headRow.append(corner);
  for (const practice of grid.practices) {
    headRow.append(renderPracticeHeader(practice, grid));
  }
  head.append(headRow);

  const body = document.createElement("tbody");
  for (const row of grid.rows) {
    const tr = document.createElement("tr");

    tr.append(renderNameCell(row));

    const totals = studentTotals(grid.data, row.student);
    const totalsCell = document.createElement("th");
    totalsCell.scope = "row";
    totalsCell.className = "totals";
    totalsCell.textContent = `Fets: ${totals.done} · Tard: ${totals.late} · Pents: ${totals.pending}`;
    tr.append(totalsCell);

    for (const cell of row.cells) {
      const practice = grid.practices.find((p) => p.id === cell.practiceId);

      const td = document.createElement("td");
      td.dataset.label = practice ? practice.title : "";

      if (cell.date === null && practice) {
        // No delivery yet: the cell stays editable until the teacher marks it.
        td.append(renderMarkForm(row.student, practice));
      } else {
        // A marked cell is locked: a read-only chip with the date and state,
        // and next to it a text-only Esborra button that undoes the delivery.
        const chip = document.createElement("span");
        chip.className = "delivery-chip";

        const date = document.createElement("span");
        date.className = "date";
        date.textContent = formatDate(cell.date);

        const badge = document.createElement("span");
        badge.className = `badge badge-${cell.state.toLowerCase()}`;
        badge.textContent = cell.state;

        chip.append(date, " ", badge);

        const undo = makeButton("Esborra", "row-action row-action-danger", () => {
          if (
            window.confirm(
              `Segur que vols esborrar el lliurament de ${row.name} a ${practice.title}?`
            )
          ) {
            void undoDelivery(row.student, practice);
          }
        });
        // The accessible name names the student and the practice.
        undo.setAttribute(
          "aria-label",
          `Esborra lliurament de ${row.name} a ${practice.title}`
        );

        td.append(chip, " ", undo);
      }

      tr.append(td);
    }

    body.append(tr);
  }

  table.append(head, body);
  clearMessage();
  gridRoot.replaceChildren(table);
}

// One round-trip to the API. Resolves to { ok, data } on success or to
// { ok: false, message } on failure (a non-2xx answer or an unreachable
// server); on failure nothing changes.
async function apiRequest(method, url, body) {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) {
      let message = `Error ${response.status}.`;
      try {
        const failure = await response.json();
        if (failure && typeof failure.error === "string") message = failure.error;
      } catch {
        // A body that is not JSON keeps the generic message.
      }
      return { ok: false, message };
    }
    return { ok: true, data: await response.json() };
  } catch {
    return { ok: false, message: "El servidor no respon." };
  }
}

// After a successful write the table re-renders from the snapshot the server
// returned; the previous content stays untouched when the request fails.
async function applyChange(promise) {
  const result = await promise;
  if (result.ok) {
    data = result.data;
    editingId = null;
    editingPracticeId = null;
    renderGrid(data);
    return true;
  }
  showMessage(result.message);
  return false;
}

async function removeStudent(student) {
  await applyChange(apiRequest("DELETE", `/api/students/${student.id}`));
}

async function removePractice(practice) {
  await applyChange(apiRequest("DELETE", `/api/practices/${practice.id}`));
}

// Undo one marked delivery: DELETE the pair and re-render from the snapshot
// the server answers; on failure the cell keeps its content and only the
// message shows.
async function undoDelivery(student, practice) {
  await applyChange(apiRequest("DELETE", `/api/deliveries/${student.id}/${practice.id}`));
}

// The add form sits after the table: submit sends POST and re-renders from
// the snapshot the server answers.
studentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (name.length === 0) {
    formMessage.hidden = false;
    formMessage.textContent = "El nom no pot ser buit.";
    return;
  }
  const added = await applyChange(
    apiRequest("POST", "/api/students", { name, group: groupInput.value.trim() })
  );
  if (added) {
    studentForm.reset();
    nameInput.focus();
    formMessage.hidden = true;
    formMessage.textContent = "";
  }
});

// The practice add form sits after the student form: submit sends POST and
// re-renders from the snapshot the server answers.
practiceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (title.length === 0 || dueDateInput.value.length === 0) {
    practiceFormMessage.hidden = false;
    practiceFormMessage.textContent = "El títol i la data límit no poden ser buits.";
    return;
  }
  const added = await applyChange(
    apiRequest("POST", "/api/practices", { title, dueDate: dueDateInput.value })
  );
  if (added) {
    practiceForm.reset();
    titleInput.focus();
    practiceFormMessage.hidden = true;
    practiceFormMessage.textContent = "";
  }
});

async function loadData() {
  const result = await apiRequest("GET", "/api/data");
  if (!result.ok) {
    gridRoot.replaceChildren();
    showMessage("No s'han pogut carregar les dades.");
    return;
  }
  data = result.data;
  renderGrid(data);
}

loadData();
