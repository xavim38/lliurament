// DOM code: fetches the snapshot from the API and renders the grid.
// All data text is inserted with textContent, never innerHTML.

import { buildGrid, formatDate, practiceStats, studentTotals } from "./lliuraments.js";

const gridRoot = document.getElementById("grid");

function renderMessage(text) {
  gridRoot.replaceChildren();
  const message = document.createElement("p");
  message.className = "message";
  message.textContent = text;
  gridRoot.append(message);
}

// "Falta N dia" / "Falten N dies" / "Avui" / "N dies de retard".
function daysText(daysLeft) {
  if (daysLeft === 0) return "Avui";
  if (daysLeft > 0) return `Falta${daysLeft === 1 ? "" : "n"} ${daysLeft} dia${daysLeft === 1 ? "" : "s"}`;
  const late = Math.abs(daysLeft);
  return `${late} dia${late === 1 ? "" : "s"} de retard`;
}

function renderGrid(grid) {
  const table = document.createElement("table");

  const head = document.createElement("thead");
  const headRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.className = "corner";
  headRow.append(corner);
  for (const practice of grid.practices) {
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

    th.append(title, " ", date, " ", meta);
    headRow.append(th);
  }
  head.append(headRow);

  const body = document.createElement("tbody");
  for (const row of grid.rows) {
    const tr = document.createElement("tr");

    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = row.name;
    tr.append(name);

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

      const badge = document.createElement("span");
      badge.className = `badge badge-${cell.state.toLowerCase()}`;
      badge.textContent = cell.state;
      td.append(badge);

      if (cell.date) {
        const date = document.createElement("span");
        date.className = "date";
        date.textContent = formatDate(cell.date);
        td.append(date);
      }

      tr.append(td);
    }

    body.append(tr);
  }

  table.append(head, body);
  gridRoot.replaceChildren(table);
}

async function loadData() {
  try {
    const response = await fetch("/api/data", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const grid = buildGrid(data);
    if (grid.practices.length === 0 || grid.rows.length === 0) {
      renderMessage("Encara no hi ha dades.");
      return;
    }
    renderGrid(grid);
  } catch {
    renderMessage("No s'han pogut carregar les dades.");
  }
}

loadData();
