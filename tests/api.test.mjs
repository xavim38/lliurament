// API tests: createServer on port 0 with a temporary copy of the data.
// The real data/lliuraments.json is never touched.

import assert from "node:assert";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { URL } from "node:url";

import { createServer } from "../server.js";

const snapshot = {
  practices: [
    { id: 1, title: "Aritmètica d'enters a x86-64", dueDate: "2026-10-14" },
    { id: 2, title: "Crides al sistema i enllaçador", dueDate: "2026-11-06" },
  ],
  students: [
    { id: 1, name: "Aina Ferrer Roig", group: "2DAM-A" },
    { id: 2, name: "Marc Solà Puig", group: "2DAM-A" },
  ],
  deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
};

// Boot a server on port 0 over a temporary copy of the data.
async function startTempServer(data) {
  const dir = await mkdtemp(join(tmpdir(), "lliuraments-test-"));
  const dataFile = join(dir, "lliuraments.json");
  await writeFile(dataFile, JSON.stringify(data), "utf8");
  const server = createServer(dataFile);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    server,
    base: new URL(`http://127.0.0.1:${port}`),
    dataFile,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      await rm(dir, { recursive: true, force: true });
    },
  };
}

test("GET /api/data returns 200 with the full snapshot", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/data", app.base), {
    cache: "no-store",
  });
  assert.strictEqual(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);

  const body = await response.json();
  assert.deepStrictEqual(body, snapshot);
  assert.deepStrictEqual(Object.keys(body).sort(), [
    "deliveries",
    "practices",
    "students",
  ]);
});

test("GET /api/data reads the file fresh on every request", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const first = await (await fetch(new URL("/api/data", app.base))).json();
  assert.deepStrictEqual(first.students, snapshot.students);

  // Change the temporary file behind the server's back and request again.
  const changed = { ...snapshot, students: [] };
  await writeFile(app.dataFile, JSON.stringify(changed), "utf8");
  const second = await (await fetch(new URL("/api/data", app.base))).json();
  assert.deepStrictEqual(second.students, []);
});

test("unknown /api routes return 404 with an error body", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/unknown", app.base));
  assert.strictEqual(response.status, 404);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
});

// --- student routes ---

const json = { "Content-Type": "application/json" };

test("POST /api/students creates the student and answers 201 with the full snapshot", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/students", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ name: "Nou Alumne", group: "2DAM-B" }),
  });
  assert.strictEqual(response.status, 201);

  const body = await response.json();
  // The full snapshot: practices, students and deliveries, unchanged besides
  // the new student, which takes max(id) + 1.
  assert.deepStrictEqual(Object.keys(body).sort(), ["deliveries", "practices", "students"]);
  assert.deepStrictEqual(body.practices, snapshot.practices);
  assert.deepStrictEqual(body.deliveries, snapshot.deliveries);
  assert.deepStrictEqual(body.students.at(-1), { id: 3, name: "Nou Alumne", group: "2DAM-B" });

  // The answer is what the data file now holds.
  const file = JSON.parse(await readFile(app.dataFile, "utf8"));
  assert.deepStrictEqual(file, body);
});

test("PATCH /api/students/{id} replaces name and group and answers 200", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/students/2", app.base), {
    method: "PATCH",
    headers: json,
    body: JSON.stringify({ name: "Marc Solà Puig", group: "2DAM-B" }),
  });
  assert.strictEqual(response.status, 200);

  const body = await response.json();
  assert.deepStrictEqual(Object.keys(body).sort(), ["deliveries", "practices", "students"]);
  const marc = body.students.find((student) => student.id === 2);
  assert.deepStrictEqual(marc, { id: 2, name: "Marc Solà Puig", group: "2DAM-B" });
});

test("DELETE /api/students/{id} removes the student and cascades to its deliveries", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/students/1", app.base), { method: "DELETE" });
  assert.strictEqual(response.status, 200);

  const body = await response.json();
  assert.deepStrictEqual(
    body.students.map((student) => student.id),
    [2]
  );
  // The cascade is visible in the snapshot: Aina's delivery is gone.
  assert.deepStrictEqual(body.deliveries, []);
});

test("POST /api/students with a blank name answers 400 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/students", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ name: "   ", group: "2DAM-A" }),
  });
  assert.strictEqual(response.status, 400);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("PATCH /api/students/{id} on an unknown id answers 404 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/students/99", app.base), {
    method: "PATCH",
    headers: json,
    body: JSON.stringify({ name: "Ningú", group: "" }),
  });
  assert.strictEqual(response.status, 404);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("DELETE /api/students/{id} on an unknown id answers 404 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/students/99", app.base), { method: "DELETE" });
  assert.strictEqual(response.status, 404);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

// --- practice routes ---

test("POST /api/practices creates the practice and answers 201 with the full snapshot", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/practices", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ title: "Arbres binaris", dueDate: "2026-12-20" }),
  });
  assert.strictEqual(response.status, 201);

  const body = await response.json();
  // The full snapshot: practices, students and deliveries, unchanged besides
  // the new practice, which takes max(id) + 1.
  assert.deepStrictEqual(Object.keys(body).sort(), ["deliveries", "practices", "students"]);
  assert.deepStrictEqual(body.students, snapshot.students);
  assert.deepStrictEqual(body.deliveries, snapshot.deliveries);
  assert.deepStrictEqual(body.practices.at(-1), {
    id: 3,
    title: "Arbres binaris",
    dueDate: "2026-12-20",
  });

  // The answer is what the data file now holds.
  const file = JSON.parse(await readFile(app.dataFile, "utf8"));
  assert.deepStrictEqual(file, body);
});

test("PATCH /api/practices/{id} re-derives the column statuses and answers 200", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/practices/1", app.base), {
    method: "PATCH",
    headers: json,
    body: JSON.stringify({ title: "Aritmètica d'enters a x86-64", dueDate: "2026-10-01" }),
  });
  assert.strictEqual(response.status, 200);

  const body = await response.json();
  assert.deepStrictEqual(Object.keys(body).sort(), ["deliveries", "practices", "students"]);
  const practice = body.practices.find((entry) => entry.id === 1);
  assert.deepStrictEqual(practice, {
    id: 1,
    title: "Aritmètica d'enters a x86-64",
    dueDate: "2026-10-01",
  });

  // Nothing stores a status: the snapshot keeps the delivery dates, and the
  // state re-derives from the new due date (2026-10-12 > 2026-10-01 → Tard).
  const delivery = body.deliveries.find((entry) => entry.practiceId === 1);
  assert.strictEqual(delivery.date > practice.dueDate, true);
});

test("DELETE /api/practices/{id} removes the practice and cascades to its deliveries", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/practices/1", app.base), { method: "DELETE" });
  assert.strictEqual(response.status, 200);

  const body = await response.json();
  assert.deepStrictEqual(
    body.practices.map((entry) => entry.id),
    [2]
  );
  // The cascade is visible in the snapshot: every delivery of practice 1 is gone.
  assert.deepStrictEqual(body.deliveries, []);
});

test("POST /api/practices with a blank title answers 400 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/practices", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ title: "   ", dueDate: "2026-12-20" }),
  });
  assert.strictEqual(response.status, 400);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("POST /api/practices with an impossible due date answers 400 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/practices", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ title: "Data impossible", dueDate: "2026-13-01" }),
  });
  assert.strictEqual(response.status, 400);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("PATCH /api/practices/{id} on an unknown id answers 404 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/practices/99", app.base), {
    method: "PATCH",
    headers: json,
    body: JSON.stringify({ title: "Res", dueDate: "2026-12-20" }),
  });
  assert.strictEqual(response.status, 404);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("DELETE /api/practices/{id} on an unknown id answers 404 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/practices/99", app.base), { method: "DELETE" });
  assert.strictEqual(response.status, 404);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

// --- delivery routes ---

test("POST /api/deliveries creates the delivery and answers 201 with the full snapshot", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const response = await fetch(new URL("/api/deliveries", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ studentId: 2, practiceId: 1, date: "2026-10-20" }),
  });
  assert.strictEqual(response.status, 201);

  const body = await response.json();
  // The full snapshot: practices, students and deliveries, with the new row
  // appended.
  assert.deepStrictEqual(Object.keys(body).sort(), ["deliveries", "practices", "students"]);
  assert.deepStrictEqual(body.practices, snapshot.practices);
  assert.deepStrictEqual(body.students, snapshot.students);
  assert.deepStrictEqual(body.deliveries.at(-1), {
    studentId: 2,
    practiceId: 1,
    date: "2026-10-20",
  });

  // The answer is what the data file now holds.
  const file = JSON.parse(await readFile(app.dataFile, "utf8"));
  assert.deepStrictEqual(file, body);
});

test("POST /api/deliveries for a pair that already has a delivery answers 409 and changes nothing", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/deliveries", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ studentId: 1, practiceId: 1, date: "2026-10-20" }),
  });
  assert.strictEqual(response.status, 409);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("POST /api/deliveries with an impossible date answers 400 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/deliveries", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ studentId: 2, practiceId: 1, date: "2026-13-01" }),
  });
  assert.strictEqual(response.status, 400);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("POST /api/deliveries with an unknown studentId answers 400 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/deliveries", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ studentId: 99, practiceId: 1, date: "2026-10-20" }),
  });
  assert.strictEqual(response.status, 400);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("POST /api/deliveries with an unknown practiceId answers 400 and leaves the file unchanged", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  const response = await fetch(new URL("/api/deliveries", app.base), {
    method: "POST",
    headers: json,
    body: JSON.stringify({ studentId: 1, practiceId: 99, date: "2026-10-20" }),
  });
  assert.strictEqual(response.status, 400);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("DELETE /api/deliveries/{studentId}/{practiceId} removes the delivery and answers 200 with the full snapshot", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  // The snapshot starts with Aina's delivery for practice 1.
  const response = await fetch(new URL("/api/deliveries/1/1", app.base), {
    method: "DELETE",
  });
  assert.strictEqual(response.status, 200);

  const body = await response.json();
  // The full snapshot: the delivery is gone and nothing else changed.
  assert.deepStrictEqual(Object.keys(body).sort(), ["deliveries", "practices", "students"]);
  assert.deepStrictEqual(body.practices, snapshot.practices);
  assert.deepStrictEqual(body.students, snapshot.students);
  assert.deepStrictEqual(body.deliveries, []);

  // The answer is what the data file now holds.
  const file = JSON.parse(await readFile(app.dataFile, "utf8"));
  assert.deepStrictEqual(file, body);
});

test("DELETE /api/deliveries/{studentId}/{practiceId} on a pair without a delivery answers 404 and changes nothing", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const before = await readFile(app.dataFile, "utf8");
  // Student 2 has no delivery for practice 1.
  const response = await fetch(new URL("/api/deliveries/2/1", app.base), {
    method: "DELETE",
  });
  assert.strictEqual(response.status, 404);

  const body = await response.json();
  assert.strictEqual(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.strictEqual(await readFile(app.dataFile, "utf8"), before);
});

test("the lock rule is 201 → 409 → DELETE 200 → 201 again", async (t) => {
  const app = await startTempServer(snapshot);
  t.after(() => app.close());

  const url = new URL("/api/deliveries", app.base);
  const mark = (date) =>
    fetch(url, {
      method: "POST",
      headers: json,
      body: JSON.stringify({ studentId: 2, practiceId: 1, date: date }),
    });

  // Mark the pair: created.
  const created = await mark("2026-10-20");
  assert.strictEqual(created.status, 201);

  // The pair is locked: a second mark conflicts.
  const conflict = await mark("2026-10-21");
  assert.strictEqual(conflict.status, 409);

  // Undo deletes the row.
  const undone = await fetch(new URL("/api/deliveries/2/1", app.base), {
    method: "DELETE",
  });
  assert.strictEqual(undone.status, 200);
  const snapshotAfterUndo = await undone.json();
  assert.deepStrictEqual(
    snapshotAfterUndo.deliveries.some((entry) => entry.studentId === 2 && entry.practiceId === 1),
    false
  );

  // The pair is unlocked: marking it again creates it.
  const remarked = await mark("2026-10-22");
  assert.strictEqual(remarked.status, 201);
  const body = await remarked.json();
  assert.deepStrictEqual(body.deliveries.at(-1), {
    studentId: 2,
    practiceId: 1,
    date: "2026-10-22",
  });
});
