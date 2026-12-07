// Logic tests for the pure functions in webs/lliuraments.js.

import test from "node:test";
import assert from "node:assert";

import {
  buildGrid,
  deliveryState,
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
