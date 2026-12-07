// Pure app logic (no DOM): shared by the page, the server and the tests.
// Dates are plain "YYYY-MM-DD" calendar dates, compared as strings.

// State of one delivery against its practice deadline.
export function deliveryState(delivery, practice) {
  if (!delivery) return "Pendent";
  if (delivery.date <= practice.dueDate) return "Lliurat";
  return "Tard";
}

// Build the grid from a snapshot: one row per student, one cell per practice.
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
    return { name: student.name, cells };
  });

  return { students, practices, rows };
}
