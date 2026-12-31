const express = require("express");
const resultController = require("../controllers/result.controller");
const { requireAuth } = require("../../../middleware/auth.middleware");

const router = express.Router();

router.get("/progress-report.pdf", requireAuth, async (req, res, next) => {
    try {
      const { prisma } = require("../../../config/database");
      const PDF = require("pdfkit");

      const scores = await prisma.mockScore.findMany({
        where: { userId: req.user.id },
        orderBy: { completedAt: "desc" },
        select: {
          completedAt: true,
          listeningBand: true,
          readingBand: true,
          writingBand: true,
          speakingBand: true,
          overallBand: true
        }
      });

      const doc = new PDF();

      res.type("application/pdf");
      res.attachment("equilx-progress.pdf");

      doc.pipe(res);

      doc.fontSize(20).text("Equilx - Mock Progress Report");

      for (const s of scores) {
        doc.moveDown().fontSize(11).text(
          s.completedAt.toISOString().slice(0,10) +
          " | L " + (s.listeningBand ?? "-") +
          " R " + (s.readingBand ?? "-") +
          " W " + (s.writingBand ?? "-") +
          " S " + (s.speakingBand ?? "-") +
          " | Overall " + (s.overallBand ?? "-")
        );
      }

      if (!scores.length) {
        doc.text("No completed mock scores.");
      }

      doc.end();

    } catch (error) {
      next(error);
    }
});

router.get("/", requireAuth, resultController.listResults);
router.get("/:attemptId/review",requireAuth,resultController.getAttemptReview);
router.get( "/:attemptId/feedback", requireAuth, resultController.getAttemptFeedback);
router.get( "/:attemptId/status", requireAuth, resultController.getAttemptStatus);
router.get("/:attemptId",requireAuth,resultController.getResultByAttemptId);



module.exports = router;