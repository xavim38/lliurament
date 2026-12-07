// Logic tests for the pure functions in webs/lliuraments.js.

import test from "node:test";
import assert from "node:assert";

import {
  buildGrid,
  deliveryState,
  formatDate,
  practiceStats,
  studentTotals,
} from "../webs/lliuraments.js";

const practice = { id: 1, title: "Assembler", dueDate: "2026-10-14" };

test("deliveryState: date equal to dueDate is on time (boundary)", () => {
  assert.strictEqual(
    deliveryState({ studentId: 1, practiceId: 1, date: "2026-10-14" }, practice),
    "Lliurat"
  );
});

test("deliveryState: date before dueDate is on time", () => {
  assert.strictEqual(
    deliveryState({ studentId: 1, practiceId: 1, date: "2026-10-12" }, practice),
    "Lliurat"
  );
});

test("deliveryState: date after dueDate is late", () => {
  assert.strictEqual(
    deliveryState({ studentId: 1, practiceId: 1, date: "2026-10-15" }, practice),
    "Tard"
  );
});

test("deliveryState: missing delivery is pending", () => {
  assert.strictEqual(deliveryState(null, practice), "Pendent");
  assert.strictEqual(deliveryState(undefined, practice), "Pendent");
});

// Small snapshot with one delivery per state for buildGrid checks.
const data = {
  practices: [
    { id: 1, title: "A", dueDate: "2026-10-14" },
    { id: 2, title: "B", dueDate: "2026-11-06" },
    { id: 3, title: "C", dueDate: "2026-12-04" },
  ],
  students: [
    { id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" },
    { id: 2, name: "Marc Solà Puig", group: "2DAM-A" },
  ],
  deliveries: [
    { studentId: 1, practiceId: 1, date: "2026-10-12" },
    { studentId: 1, practiceId: 2, date: "2026-11-20" },
    { studentId: 1, practiceId: 3, date: "2026-11-27" },
    { studentId: 2, practiceId: 2, date: "2026-11-06" },
  ],
};

test("buildGrid: one row per student, one cell per practice", () => {
  const grid = buildGrid(data);
  assert.strictEqual(grid.rows.length, data.students.length);
  for (const row of grid.rows) {
    assert.strictEqual(row.cells.length, data.practices.length);
  }
});

test("buildGrid: rows carry the student name and cells the practice id", () => {
  const grid = buildGrid(data);
  assert.strictEqual(grid.rows[0].name, "Aina Ferrer Roig");
  assert.deepStrictEqual(
    grid.rows[0].cells.map((cell) => cell.practiceId),
    [1, 2, 3]
  );
});

test("buildGrid: each cell derives its state from the delivery date", () => {
  const grid = buildGrid(data);

  const aina = grid.rows[0].cells;
  assert.strictEqual(aina[0].state, "Lliurat");
  assert.strictEqual(aina[0].date, "2026-10-12");
  assert.strictEqual(aina[1].state, "Tard");
  assert.strictEqual(aina[2].state, "Lliurat");

  const marc = grid.rows[1].cells;
  assert.strictEqual(marc[0].state, "Pendent");
  assert.strictEqual(marc[0].date, null);
  assert.strictEqual(marc[1].state, "Lliurat");
  assert.strictEqual(marc[1].date, "2026-11-06");
  assert.strictEqual(marc[2].state, "Pendent");
  assert.strictEqual(marc[2].date, null);
});

test("buildGrid: empty data yields no rows", () => {
  const grid = buildGrid({ practices: [], students: [], deliveries: [] });
  assert.deepStrictEqual(grid.rows, []);
  assert.deepStrictEqual(grid.practices, []);
  assert.deepStrictEqual(grid.students, []);
});

// --- studentTotals ---

test("studentTotals: all deliveries on time", () => {
  // One student, three practices, every delivery on or before its due date.
  const onTime = {
    practices: data.practices,
    students: [{ id: 9, name: "Ona Temps", group: "2DAM-B" }],
    deliveries: [
      { studentId: 9, practiceId: 1, date: "2026-10-01" },
      { studentId: 9, practiceId: 2, date: "2026-11-02" },
      { studentId: 9, practiceId: 3, date: "2026-12-01" },
    ],
  };
  const totals = studentTotals(onTime, onTime.students[0]);
  assert.deepStrictEqual(totals, { done: 3, late: 0, pending: 0 });
});

test("studentTotals: mixed on time, late and pending", () => {
  // Aina: on time for A and C, late for B, nothing pending (3 delivered).
  const mixed = studentTotals(data, data.students[0]);
  assert.deepStrictEqual(mixed, { done: 2, late: 1, pending: 0 });

  // Marc: on time for B (on the due date) and nothing for A and C.
  const marc = studentTotals(data, data.students[1]);
  assert.deepStrictEqual(marc, { done: 1, late: 0, pending: 2 });
});

test("studentTotals: none delivered counts everything as pending", () => {
  const student = { id: 3, name: "Sense lliuraments", group: "2DAM-B" };
  const totals = studentTotals(data, student);
  assert.deepStrictEqual(totals, { done: 0, late: 0, pending: 3 });
});

// --- practiceStats ---

const snapshot4 = {
  practices: [{ id: 1, title: "A", dueDate: "2026-03-01" }],
  students: [
    { id: 1, name: "Aina", group: "2DAM-A" },
    { id: 2, name: "Marc", group: "2DAM-A" },
    { id: 3, name: "Laia", group: "2DAM-A" },
    { id: 4, name: "Pol", group: "2DAM-B" },
  ],
  deliveries: [
    { studentId: 1, practiceId: 1, date: "2026-02-20" },
    { studentId: 2, practiceId: 1, date: "2026-02-25" },
  ],
};

test("practiceStats: a middle percentage (50 % of 4 students delivered)", () => {
  const stats = practiceStats(snapshot4, snapshot4.practices[0], "2026-03-01");
  assert.strictEqual(stats.percent, 50);
});

test("practiceStats: 0 % with no students, 100 % when everyone delivered", () => {
  const empty = { practices: snapshot4.practices, students: [], deliveries: [] };
  assert.strictEqual(practiceStats(empty, empty.practices[0]).percent, 0);

  const all = {
    practices: snapshot4.practices,
    students: snapshot4.students,
    deliveries: [
      { studentId: 1, practiceId: 1, date: "2026-02-20" },
      { studentId: 2, practiceId: 1, date: "2026-02-21" },
      { studentId: 3, practiceId: 1, date: "2026-02-22" },
      { studentId: 4, practiceId: 1, date: "2026-02-23" },
    ],
  };
  assert.strictEqual(practiceStats(all, all.practices[0]).percent, 100);
});

test("practiceStats: daysLeft is negative when overdue", () => {
  const stats = practiceStats(snapshot4, snapshot4.practices[0], "2026-03-05");
  assert.strictEqual(stats.daysLeft, -4);
});

test("practiceStats: daysLeft is 0 when due today", () => {
  const stats = practiceStats(snapshot4, snapshot4.practices[0], "2026-03-01");
  assert.strictEqual(stats.daysLeft, 0);
});

test("practiceStats: daysLeft is positive before the due date", () => {
  const stats = practiceStats(snapshot4, snapshot4.practices[0], "2026-02-28");
  assert.strictEqual(stats.daysLeft, 1);
});

test("practiceStats: month and year boundaries count real calendar days", () => {
  // 2026 is not a leap year: February has 28 days, so 01/03 is 1 day after 28/02.
  const march = practiceStats(snapshot4, snapshot4.practices[0], "2026-02-28");
  assert.strictEqual(march.daysLeft, 1);

  const year = practiceStats(
    { practices: [{ id: 9, title: "Y", dueDate: "2026-01-01" }], students: [], deliveries: [] },
    { id: 9, title: "Y", dueDate: "2026-01-01" },
    "2025-12-31"
  );
  assert.strictEqual(year.daysLeft, 1);
});

// --- formatDate ---

test("formatDate: YYYY-MM-DD becomes DD/MM/AAAA", () => {
  assert.strictEqual(formatDate("2026-03-05"), "05/03/2026");
  assert.strictEqual(formatDate("2026-12-04"), "04/12/2026");
});
