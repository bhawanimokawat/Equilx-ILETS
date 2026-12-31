import instituteAssignments from "../insitute/assignmentService";
import mockService from "../student/mockService";
import practiceService from "../student/practiceService";
import studentManagementService from "./studentManagementService";

const assignmentService = {
  getAssignments: instituteAssignments.getAssignments,
  getAssignmentDetails: instituteAssignments.getAssignmentDetails,
  getAssignmentTargets: instituteAssignments.getAssignmentTargets,
  getAssignmentProgress: instituteAssignments.getAssignmentProgress,
  getAssignmentSubmissions: instituteAssignments.getAssignmentSubmissions,
  createAssignment: instituteAssignments.createAssignment,
  updateAssignment: instituteAssignments.updateAssignment,
  publishAssignment: instituteAssignments.publishAssignment,
  closeAssignment: instituteAssignments.closeAssignment,
  cancelAssignment: instituteAssignments.cancelAssignment,
  deleteAssignment: instituteAssignments.deleteAssignment,
  listRecipients: studentManagementService.listStudents,

  async listTests(type, page, { signal } = {}) {
    const { data } = type === "mock"
      ? await mockService.getTests(page, 10, "", { signal })
      : await practiceService.getTests(page, 10, "", { signal, publishedOnly: true });
    return data;
  },
};

export default assignmentService;
