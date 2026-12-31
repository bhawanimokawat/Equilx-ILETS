import assignmentService from "../../../services/insitute/assignmentService";

export function formatDate(date) {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// ---------------------------------------------------------
// API RESPONSE HELPERS
// ---------------------------------------------------------

// assignmentService unwraps Axios response.data.
// Therefore, the API envelope is available directly here.
export function getResponseData(response) {
  return response?.data ?? {};
}

// Convert the backend assignment into a consistent shape
// for the existing table and analytics UI.
export function normalizeAssignment(assignment) {
  const trainer =
    assignment?.createdBy?.profile?.name ||
    assignment?.createdBy?.name ||
    assignment?.createdBy?.email ||
    "—";

  const initials = trainer
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const recipientCount = assignment?._count?.targets ?? 0;

  return {
    ...assignment,

    // Actual backend fields.
    id: assignment.id,
    title: assignment.title || "Untitled Assignment",
    status: assignment.status || "DRAFT",
    dueDate: assignment.dueAt || null,

    // These fields are display fallbacks because the list API
    // does not currently provide batch names or assignment types.
    description: assignment.instructions || "Assignment",
    type: "Assignment",
    batch: "Assigned recipients",
    students: recipientCount,

    trainer,
    initials: initials || "—",

    // Completion is not fabricated. It will be populated
    // when the progress API response is integrated.
    completion: null,
  };
}

// ---------------------------------------------------------
// MAIN ASSIGNMENTS PAGE
// ---------------------------------------------------------

