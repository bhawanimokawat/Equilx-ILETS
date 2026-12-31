
const express = require("express");

const { requireAuth } = require("../../../middleware/auth.middleware");
const { validate } = require("../../../middleware/validate.middleware");
const { listTrainerStudentsSchema } = require("../validation/membership.validation");

const { requireInstituteAdmin,} = require("../middleware/membership.middleware");

const studentInvitationRoutes = require("./student-invitation.routes");
const trainerInvitationRoutes = require("./trainer-invitation.routes");

const {
  createMembership,
  listMemberships,
  listTrainerStudents,
  getMembershipById,
  updateMembership,
} = require("../controllers/membership.controller");

const router = express.Router();

router.use(requireAuth);

router.get("/:instituteId/trainer/students", validate(listTrainerStudentsSchema), listTrainerStudents);

// Membership management
router.post("/:instituteId/memberships",requireInstituteAdmin,createMembership);
router.get("/:instituteId/memberships",  requireInstituteAdmin,listMemberships);
router.get("/:instituteId/memberships/:id",requireInstituteAdmin,getMembershipById);

router.patch(
  "/:instituteId/memberships/:id",
  requireInstituteAdmin,
  updateMembership
);

// Student invitations
router.use(
  "/:instituteId/student-invitations",
  studentInvitationRoutes
);

// Trainer invitations
router.use(
  "/:instituteId/trainer-invitations",
  trainerInvitationRoutes
);

module.exports = router;
