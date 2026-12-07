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
