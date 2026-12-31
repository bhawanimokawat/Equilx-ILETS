import crmService from "../insitute/crmService";

const leadCRMService = {
  getLeads: crmService.getLeads,
  getLeadById: crmService.getLeadById,
  createLead: crmService.createLead,
  updateLead: crmService.updateLead,
  updateLeadStatus: crmService.updateLeadStatus,
  getLeadSources: crmService.getLeadSources,
  getFollowUps: crmService.getFollowUps,
  createFollowUp: crmService.createFollowUp,
  completeFollowUp: crmService.completeFollowUp,
  cancelFollowUp: crmService.cancelFollowUp,
  getLeadActivities: crmService.getLeadActivities,
  createActivity: crmService.createActivity,
  exportLeads: crmService.exportLeads,
  importLeads: crmService.importLeads,

  async getDueTodayCount(instituteId, { signal } = {}) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const { pagination } = await crmService.getFollowUps(instituteId, {
      limit: 1,
      status: "PENDING",
      dueFrom: start.toISOString(),
      dueBefore: end.toISOString(),
    }, { signal });
    return pagination.total;
  },
};

export default leadCRMService;
