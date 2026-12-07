// Logic tests for the pure functions in webs/lliuraments.js.

import test from "node:test";
import assert from "node:assert";

import {
  addDelivery,
  addPractice,
  addStudent,
  buildGrid,
  deletePractice,
  deleteStudent,
  deliveryState,
  formatDate,
  practiceStats,
  removeDelivery,
  studentTotals,
  updatePractice,
  updateStudent,
  validateDelivery,
  validatePractice,
  validateStudent,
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

// --- students: validateStudent / addStudent / updateStudent / deleteStudent ---

test("validateStudent: a non-empty trimmed name is valid", () => {
  assert.strictEqual(validateStudent({ name: "Aina Ferrer", group: "2DAM-A" }), null);
  // The group is free text and may be empty.
  assert.strictEqual(validateStudent({ name: "Aina Ferrer", group: "" }), null);
});

test("validateStudent: a blank name is an error", () => {
  assert.strictEqual(typeof validateStudent({ name: "", group: "2DAM-A" }), "string");
  assert.strictEqual(typeof validateStudent({ name: "   ", group: "2DAM-A" }), "string");
});

test("validateStudent: a missing name is an error", () => {
  assert.strictEqual(typeof validateStudent({ group: "2DAM-A" }), "string");
  assert.strictEqual(typeof validateStudent({}), "string");
  assert.strictEqual(typeof validateStudent(), "string");
});

test("addStudent: appends the student with id = max(id) + 1", () => {
  const data = {
    practices: [],
    students: [
      { id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" },
      { id: 7, name: "Marc Solà Puig", group: "2DAM-A" },
    ],
    deliveries: [],
  };
  const next = addStudent(data, { name: "Laia Bosch Vidal", group: "2DAM-B" });

  assert.strictEqual(next.students.length, 3);
  assert.deepStrictEqual(next.students[2], {
    id: 8,
    name: "Laia Bosch Vidal",
    group: "2DAM-B",
  });
});

test("addStudent: after a deletion the new id is max(id) + 1, never reused", () => {
  const data = {
    practices: [],
    students: [
      { id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" },
      { id: 2, name: "Marc Solà Puig", group: "2DAM-A" },
      { id: 3, name: "Laia Bosch Vidal", group: "2DAM-A" },
    ],
    deliveries: [],
  };
  const withoutMarc = deleteStudent(data, 2);
  const next = addStudent(withoutMarc, { name: "Pol Centelles Grau", group: "2DAM-B" });

  // max(id) is still 3 even though student 2 is gone: the new id is 4.
  assert.strictEqual(next.students[next.students.length - 1].id, 4);
});

test("addStudent: the input object is not mutated", () => {
  const data = {
    practices: [{ id: 1, title: "A", dueDate: "2026-10-14" }],
    students: [{ id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  const frozen = structuredClone(data);
  const next = addStudent(data, { name: "Marc Solà Puig", group: "2DAM-B" });

  assert.deepStrictEqual(data, frozen);
  assert.strictEqual(data.students.length, 1);
  assert.notStrictEqual(next.students, data.students);
});

test("updateStudent: replaces name and group and returns a new object", () => {
  const data = {
    practices: [],
    students: [
      { id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" },
      { id: 2, name: "Marc Solà Puig", group: "2DAM-A" },
    ],
    deliveries: [],
  };
  const next = updateStudent(data, 2, { name: "Marc Solà Puig", group: "2DAM-B" });

  assert.notStrictEqual(next, data);
  assert.deepStrictEqual(next.students[1], {
    id: 2,
    name: "Marc Solà Puig",
    group: "2DAM-B",
  });
  // The input is not mutated.
  assert.strictEqual(data.students[1].group, "2DAM-A");
});

test("updateStudent: an unknown id yields null", () => {
  const data = {
    practices: [],
    students: [{ id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" }],
    deliveries: [],
  };
  assert.strictEqual(updateStudent(data, 99, { name: "Ningú", group: "" }), null);
});

test("deleteStudent: removes the student and cascades to its deliveries", () => {
  const data = {
    practices: [{ id: 1, title: "A", dueDate: "2026-10-14" }],
    students: [
      { id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" },
      { id: 2, name: "Marc Solà Puig", group: "2DAM-A" },
    ],
    deliveries: [
      { studentId: 1, practiceId: 1, date: "2026-10-12" },
      { studentId: 2, practiceId: 1, date: "2026-10-20" },
    ],
  };
  const next = deleteStudent(data, 1);

  assert.notStrictEqual(next, data);
  assert.deepStrictEqual(next.students, [{ id: 2, name: "Marc Solà Puig", group: "2DAM-A" }]);
  // Only Aina's delivery goes with her; Marc's stays.
  assert.deepStrictEqual(next.deliveries, [
    { studentId: 2, practiceId: 1, date: "2026-10-20" },
  ]);
});

test("deleteStudent: an unknown id yields null", () => {
  const data = {
    practices: [],
    students: [{ id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  assert.strictEqual(deleteStudent(data, 99), null);
});

// --- practices: validatePractice / addPractice / updatePractice / deletePractice ---

test("validatePractice: a valid title and due date yield null", () => {
  assert.strictEqual(validatePractice({ title: "Matrius", dueDate: "2026-12-04" }), null);
});

test("validatePractice: a blank or missing title is an error", () => {
  assert.strictEqual(typeof validatePractice({ title: "", dueDate: "2026-12-04" }), "string");
  assert.strictEqual(typeof validatePractice({ title: "   ", dueDate: "2026-12-04" }), "string");
  assert.strictEqual(typeof validatePractice({ dueDate: "2026-12-04" }), "string");
});

test("validatePractice: a malformed due date is an error", () => {
  // Month 13 and day 30 of a 28-day February are not real calendar dates,
  // and neither are wrong types or shapes.
  assert.strictEqual(typeof validatePractice({ title: "Matrius", dueDate: "2026-13-01" }), "string");
  assert.strictEqual(typeof validatePractice({ title: "Matrius", dueDate: "2026-02-30" }), "string");
  assert.strictEqual(typeof validatePractice({ title: "Matrius", dueDate: "2026-12-4" }), "string");
  assert.strictEqual(typeof validatePractice({ title: "Matrius", dueDate: 20261204 }), "string");
  assert.strictEqual(typeof validatePractice({ title: "Matrius" }), "string");
});

test("addPractice: appends the practice with id = max(id) + 1 and does not mutate the input", () => {
  const data = {
    practices: [
      { id: 1, title: "A", dueDate: "2026-10-14" },
      { id: 7, title: "B", dueDate: "2026-11-06" },
    ],
    students: [],
    deliveries: [],
  };
  const frozen = structuredClone(data);
  const next = addPractice(data, { title: "C", dueDate: "2026-12-04" });

  // The input object is not mutated and the new practice takes max(id) + 1.
  assert.deepStrictEqual(data, frozen);
  assert.deepStrictEqual(next.practices[next.practices.length - 1], {
    id: 8,
    title: "C",
    dueDate: "2026-12-04",
  });
});

test("addPractice: after a deletion the new id is max(id) + 1, never reused", () => {
  const data = {
    practices: [
      { id: 1, title: "A", dueDate: "2026-10-14" },
      { id: 2, title: "B", dueDate: "2026-11-06" },
      { id: 3, title: "C", dueDate: "2026-12-04" },
    ],
    students: [],
    deliveries: [],
  };
  const withoutB = deletePractice(data, 2);
  const next = addPractice(withoutB, { title: "D", dueDate: "2027-01-10" });

  // max(id) is still 3 even though practice 2 is gone: the new id is 4.
  assert.strictEqual(next.practices[next.practices.length - 1].id, 4);
});

test("updatePractice: replaces title and dueDate and returns a new object", () => {
  const data = {
    practices: [{ id: 1, title: "A", dueDate: "2026-10-14" }],
    students: [],
    deliveries: [],
  };
  const next = updatePractice(data, 1, { title: "A nova", dueDate: "2026-11-30" });

  assert.notStrictEqual(next, data);
  assert.deepStrictEqual(next.practices, [{ id: 1, title: "A nova", dueDate: "2026-11-30" }]);
  // The input is not mutated.
  assert.strictEqual(data.practices[0].dueDate, "2026-10-14");
});

test("updatePractice: an unknown id yields null", () => {
  const data = {
    practices: [{ id: 1, title: "A", dueDate: "2026-10-14" }],
    students: [],
    deliveries: [],
  };
  assert.strictEqual(updatePractice(data, 99, { title: "B", dueDate: "2026-11-06" }), null);
});

test("updatePractice: moving the due date re-derives the state of a delivery", () => {
  const data = {
    practices: [{ id: 1, title: "A", dueDate: "2026-10-14" }],
    students: [{ id: 1, name: "Aina", group: "2DAM-A" }],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  // On time against the original due date.
  assert.strictEqual(deliveryState(data.deliveries[0], data.practices[0]), "Lliurat");

  // Moving the due date before the delivery date makes it late.
  const next = updatePractice(data, 1, { title: "A", dueDate: "2026-10-01" });
  assert.strictEqual(deliveryState(next.deliveries[0], next.practices[0]), "Tard");
});

test("deletePractice: removes the practice and cascades to its deliveries", () => {
  const data = {
    practices: [
      { id: 1, title: "A", dueDate: "2026-10-14" },
      { id: 2, title: "B", dueDate: "2026-11-06" },
    ],
    students: [{ id: 1, name: "Aina", group: "2DAM-A" }],
    deliveries: [
      { studentId: 1, practiceId: 1, date: "2026-10-12" },
      { studentId: 1, practiceId: 2, date: "2026-11-01" },
    ],
  };
  const next = deletePractice(data, 1);

  assert.notStrictEqual(next, data);
  assert.deepStrictEqual(next.practices, [{ id: 2, title: "B", dueDate: "2026-11-06" }]);
  // Only A's delivery goes with it; the one for B stays.
  assert.deepStrictEqual(next.deliveries, [
    { studentId: 1, practiceId: 2, date: "2026-11-01" },
  ]);
});

test("deletePractice: an unknown id yields null", () => {
  const data = {
    practices: [{ id: 1, title: "A", dueDate: "2026-10-14" }],
    students: [],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
  assert.strictEqual(deletePractice(data, 99), null);
});

// --- deliveries: validateDelivery / addDelivery ---

test("validateDelivery: a valid triple with existing ids yields null", () => {
  assert.strictEqual(
    validateDelivery(data, { studentId: 2, practiceId: 1, date: "2026-10-12" }),
    null
  );
});

test("validateDelivery: a malformed or missing date is an error", () => {
  // Month 13 is not a real calendar date, neither is a short form, and
  // neither is a missing date.
  assert.strictEqual(typeof validateDelivery(data, { studentId: 1, practiceId: 1, date: "2026-13-01" }), "string");
  assert.strictEqual(typeof validateDelivery(data, { studentId: 1, practiceId: 1, date: "2026-12-4" }), "string");
  assert.strictEqual(typeof validateDelivery(data, { studentId: 1, practiceId: 1, date: "no-date" }), "string");
  assert.strictEqual(typeof validateDelivery(data, { studentId: 1, practiceId: 1 }), "string");
});

test("validateDelivery: an unknown student or practice id is an error", () => {
  assert.strictEqual(
    typeof validateDelivery(data, { studentId: 99, practiceId: 1, date: "2026-10-12" }),
    "string"
  );
  assert.strictEqual(
    typeof validateDelivery(data, { studentId: 1, practiceId: 99, date: "2026-10-12" }),
    "string"
  );
});

test("addDelivery: appends the row and does not mutate the input", () => {
  const frozen = structuredClone(data);
  const next = addDelivery(data, { studentId: 2, practiceId: 1, date: "2026-10-20" });

  assert.deepStrictEqual(data, frozen);
  assert.strictEqual(next.deliveries.length, data.deliveries.length + 1);
  assert.deepStrictEqual(next.deliveries.at(-1), {
    studentId: 2,
    practiceId: 1,
    date: "2026-10-20",
  });
});

test("addDelivery: a second call for the same pair yields null", () => {
  // Aina already delivered practice 1: the pair is locked.
  assert.strictEqual(addDelivery(data, { studentId: 1, practiceId: 1, date: "2026-10-20" }), null);
});

// --- deliveries: removeDelivery ---

test("removeDelivery: removes the matching row and keeps the rest", () => {
  const next = removeDelivery(data, 1, 2);

  assert.notStrictEqual(next, data);
  assert.deepStrictEqual(next.deliveries, [
    { studentId: 1, practiceId: 1, date: "2026-10-12" },
    { studentId: 1, practiceId: 3, date: "2026-11-27" },
    { studentId: 2, practiceId: 2, date: "2026-11-06" },
  ]);
});

test("removeDelivery: an unknown pair yields null", () => {
  // No delivery for student 2 in practice 1, and no student 99.
  assert.strictEqual(removeDelivery(data, 2, 1), null);
  assert.strictEqual(removeDelivery(data, 99, 1), null);
  assert.strictEqual(removeDelivery(data, 1, 99), null);
});

test("removeDelivery: the input object is not mutated", () => {
  const frozen = structuredClone(data);
  const next = removeDelivery(data, 1, 1);

  assert.deepStrictEqual(data, frozen);
  assert.strictEqual(data.deliveries.length, 4);
  assert.strictEqual(next.deliveries.length, 3);
  assert.notStrictEqual(next.deliveries, data.deliveries);
});
