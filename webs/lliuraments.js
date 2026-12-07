// Pure app logic (no DOM): shared by the page, the server and the tests.
// Dates are plain "YYYY-MM-DD" calendar dates, compared as strings.

// State of one delivery against its practice deadline.
export function deliveryState(delivery, practice) {
  if (!delivery) return "Pendent";
  if (delivery.date <= practice.dueDate) return "Lliurat";
  return "Tard";
}

// "YYYY-MM-DD" as UTC days since the epoch: calendar-safe, no timezone drift.
function toUtcDays(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

// Today's date as "YYYY-MM-DD".
function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// "2026-03-05" → "05/03/2026" (DD/MM/AAAA for the user).
export function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

// Per-student totals over all practices: on time, late and pending counts.
export function studentTotals(data, student) {
  const practices = data.practices ?? [];
  const deliveries = data.deliveries ?? [];

  let done = 0;
  let late = 0;
  let pending = 0;

  for (const practice of practices) {
    const delivery =
      deliveries.find(
        (entry) =>
          entry.studentId === student.id && entry.practiceId === practice.id
      ) ?? null;
    if (!delivery) pending += 1;
    else if (delivery.date <= practice.dueDate) done += 1;
    else late += 1;
  }

  return { done, late, pending };
}

// Per-practice stats: integer % of students who delivered and days left
// (negative = overdue, 0 = due today). "today" is injectable for the tests.
export function practiceStats(data, practice, today = todayIso()) {
  const students = data.students ?? [];
  const deliveries = data.deliveries ?? [];

  const delivered = students.filter((student) =>
    deliveries.some(
      (entry) =>
        entry.studentId === student.id && entry.practiceId === practice.id
    )
  ).length;

  // Whole calendar days: the UTC-day difference is already an exact integer.
  const daysLeft = toUtcDays(practice.dueDate) - toUtcDays(today);

  return {
    percent: students.length === 0 ? 0 : Math.round((delivered / students.length) * 100),
    daysLeft,
  };
}

// --- students: validation and immutable snapshot transforms ---

// null when the body is usable: name is a non-empty trimmed string and group,
// if present, is a string (empty group is allowed). Otherwise, an error message.
export function validateStudent({ name, group } = {}) {
  if (typeof name !== "string" || name.trim().length === 0) {
    return "El nom no pot ser buit.";
  }
  if (group !== undefined && group !== null && typeof group !== "string") {
    return "El grup no és vàlid.";
  }
  return null;
}

// Next free id in a collection: max(id) + 1, so ids are never reused.
function nextId(collection) {
  return collection.reduce((max, item) => (item.id > max ? item.id : max), 0) + 1;
}

// New data object with the student appended (id = max(id) + 1). The input is
// never mutated: arrays and objects are rebuilt, never modified in place.
export function addStudent(data, { name, group } = {}) {
  const students = [...(data.students ?? [])];
  students.push({
    id: nextId(students),
    name: name.trim(),
    group: (group ?? "").trim(),
  });
  return { ...data, students };
}

// New data object with the student's name and group replaced, or null when no
// student has that id.
export function updateStudent(data, id, { name, group } = {}) {
  const students = data.students ?? [];
  if (!students.some((student) => student.id === id)) return null;
  return {
    ...data,
    students: students.map((student) =>
      student.id === id
        ? { ...student, name: name.trim(), group: (group ?? "").trim() }
        : student
    ),
  };
}

// New data object without the student and without its deliveries (cascade),
// or null when no student has that id.
export function deleteStudent(data, id) {
  const students = data.students ?? [];
  if (!students.some((student) => student.id === id)) return null;
  return {
    ...data,
    students: students.filter((student) => student.id !== id),
    deliveries: (data.deliveries ?? []).filter((entry) => entry.studentId !== id),
  };
}

// --- practices: validation and immutable snapshot transforms ---

// true only for a real YYYY-MM-DD calendar date: month 13, day 30 of a
// February and similar impossible dates fail because the round-trip through
// Date.UTC would shift the day.
function isRealIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// null when the body is usable: title is a non-empty trimmed string and
// dueDate is a real YYYY-MM-DD calendar date. Otherwise, an error message.
export function validatePractice({ title, dueDate } = {}) {
  if (typeof title !== "string" || title.trim().length === 0) {
    return "El títol no pot ser buit.";
  }
  if (!isRealIsoDate(dueDate)) {
    return "La data límit no és vàlida.";
  }
  return null;
}

// New data object with the practice appended (id = max(id) + 1). The input is
// never mutated: arrays and objects are rebuilt, never modified in place.
export function addPractice(data, { title, dueDate }) {
  const practices = [...(data.practices ?? [])];
  practices.push({ id: nextId(practices), title: title.trim(), dueDate });
  return { ...data, practices };
}

// New data object with the practice's title and dueDate replaced, or null
// when no practice has that id.
export function updatePractice(data, id, { title, dueDate }) {
  const practices = data.practices ?? [];
  if (!practices.some((practice) => practice.id === id)) return null;
  return {
    ...data,
    practices: practices.map((practice) =>
      practice.id === id ? { ...practice, title: title.trim(), dueDate } : practice
    ),
  };
}

// New data object without the practice and without its deliveries (cascade),
// or null when no practice has that id.
export function deletePractice(data, id) {
  const practices = data.practices ?? [];
  if (!practices.some((practice) => practice.id === id)) return null;
  return {
    ...data,
    practices: practices.filter((practice) => practice.id !== id),
    deliveries: (data.deliveries ?? []).filter((entry) => entry.practiceId !== id),
  };
}

// --- deliveries: validation and immutable snapshot transforms ---

// null when the body is usable: date is a real YYYY-MM-DD calendar date and
// studentId and practiceId are ids that exist in data. Otherwise, an error
// message (unknown ids are validation errors, not "not found").
export function validateDelivery(data, { studentId, practiceId, date } = {}) {
  if (!isRealIsoDate(date)) {
    return "La data de lliurament no és vàlida.";
  }
  if (!(data.students ?? []).some((student) => student.id === studentId)) {
    return "L'alumne no existeix.";
  }
  if (!(data.practices ?? []).some((practice) => practice.id === practiceId)) {
    return "La pràctica no existeix.";
  }
  return null;
}

// New data object with the delivery { studentId, practiceId, date } appended,
// or null when a delivery for that pair already exists (a marked cell is
// locked). The input is never mutated.
export function addDelivery(data, { studentId, practiceId, date }) {
  const deliveries = data.deliveries ?? [];
  if (
    deliveries.some(
      (entry) => entry.studentId === studentId && entry.practiceId === practiceId
    )
  ) {
    return null;
  }
  return {
    ...data,
    deliveries: [...deliveries, { studentId, practiceId, date }],
  };
}

// New data object without the delivery whose studentId AND practiceId match,
// or null when no delivery exists for that pair. Undoing a delivery deletes
// the row: nothing is kept about it. The input is never mutated.
export function removeDelivery(data, studentId, practiceId) {
  const deliveries = data.deliveries ?? [];
  if (
    !deliveries.some(
      (entry) => entry.studentId === studentId && entry.practiceId === practiceId
    )
  ) {
    return null;
  }
  return {
    ...data,
    deliveries: deliveries.filter(
      (entry) => !(entry.studentId === studentId && entry.practiceId === practiceId)
    ),
  };
}

// Build the grid from a snapshot: one row per student, one cell per practice.
// The grid also carries the snapshot and each row its student, so the page
// can derive totals with studentTotals / practiceStats without extra fetches.
export function buildGrid(data) {
  const students = data.students ?? [];
  const practices = data.practices ?? [];
  const deliveries = data.deliveries ?? [];

  const rows = students.map((student) => {
    const cells = practices.map((practice) => {
      const delivery =
        deliveries.find(
          (entry) =>
            entry.studentId === student.id && entry.practiceId === practice.id
        ) ?? null;
      return {
        practiceId: practice.id,
        state: deliveryState(delivery, practice),
        date: delivery ? delivery.date : null,
      };
    });
    return { student, name: student.name, cells };
  });

  return { data, students, practices, rows };
}
