import assignmentService from "./assignmentService";
import batchService from "./batchService";
import studentService from "./studentService";
import trainerService from "./trainerService";

const RECENT_LIMIT = 5;

function requestResult(result) {
  if (result.status === "fulfilled") {
    return { data: result.value };
  }

  return { error: result.reason?.message || "Please try again." };
}

async function getPublishedAssignments(instituteId) {
  const { data } = await assignmentService.getAssignments(instituteId, {
    page: 1,
    limit: RECENT_LIMIT,
    status: "PUBLISHED",
  });

  const progress = await Promise.allSettled(
    data.assignments.map(async (assignment) => {
      const response = await assignmentService.getAssignmentProgress(
        instituteId,
        assignment.id
      );
      return response.data.summary;
    })
  );

  const recent = data.assignments.map((assignment, index) => ({
    ...assignment,
    progress: requestResult(progress[index]),
  }));

  // Weight by assigned students and display the rate only for a complete sample.
  const summary = recent.reduce(
    (totals, assignment) => {
      const progress = assignment.progress.data;
      if (!progress) return totals;
      totals.assigned += progress.totalStudents;
      totals.completed += progress.completedStudents;
      return totals;
    },
    { assigned: 0, completed: 0 }
  );

  const hasProgressError = recent.some(({ progress }) => Boolean(progress.error));

  return {
    recent,
    total: data.pagination.total,
    hasProgressError,
    completionRate:
      !hasProgressError && summary.assigned > 0
        ? Math.round((summary.completed / summary.assigned) * 100)
        : null,
  };
}

const dashboardService = {
  async getOverview(instituteId) {
    const [students, trainers, batches, assignments] = await Promise.allSettled([
      studentService
        .getStudents(instituteId, { page: 1, limit: RECENT_LIMIT })
        .then(({ data, pagination }) => ({ recent: data, total: pagination.total })),
      trainerService
        .getTrainers(instituteId, { page: 1, limit: 1, status: "ACTIVE" })
        .then(({ pagination }) => ({ total: pagination.total })),
      batchService
        .getBatches(instituteId, { page: 1, limit: RECENT_LIMIT })
        .then(({ data }) => ({ recent: data.batches, total: data.pagination.total })),
      getPublishedAssignments(instituteId),
    ]);

    return {
      students: requestResult(students),
      trainers: requestResult(trainers),
      batches: requestResult(batches),
      assignments: requestResult(assignments),
    };
  },
};

export default dashboardService;
