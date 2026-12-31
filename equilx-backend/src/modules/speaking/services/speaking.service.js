
const { prisma } = require("../../../config/database");
const { createAIJob } = require("../../ai/services/ai-job.service");

const {
    resolveAttemptAIInstitute,
} = require("../../ai/services/ai-context.service");

function createServiceError(
  message,
  statusCode = 400,
  code = "SPEAKING_ERROR"
) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

async function getSpeakingAttempt({ userId, attemptId }) {
  const attempt = await prisma.attempt.findFirst({
    where: { id: attemptId, userId },
    select: {
      id: true,
      testVersionId: true,
      usageType: true,
      moduleId: true,
      partId: true,
      status: true,
      deadlineAt: true,
    },
  });

  if (!attempt) {
    throw createServiceError(
      "Speaking attempt was not found.",
      404,
      "ATTEMPT_NOT_FOUND"
    );
  }

  if (attempt.status !== "IN_PROGRESS") {
    throw createServiceError(
      "This Speaking attempt is not active.",
      409,
      "ATTEMPT_NOT_ACTIVE"
    );
  }

  if (attempt.deadlineAt && new Date() > attempt.deadlineAt) {
    throw createServiceError(
      "The Speaking attempt deadline has passed.",
      409,
      "ATTEMPT_EXPIRED"
    );
  }

  return attempt;
}

async function verifySpeakingQuestions(attempt, partNumber, questionId) {
  const questionWhere = {
    ...(questionId ? { id: questionId } : {}),
    testPart: {
      position: partNumber,
      testModule: {
        testVersionId: attempt.testVersionId,
        section: "SPEAKING",
      },
    },
    questionType: "SPEAKING_RESPONSE",
  };

  if (attempt.usageType === "PRACTICE") {
    if (attempt.partId) {
      questionWhere.testPartId = attempt.partId;
    } else if (attempt.moduleId) {
      questionWhere.testPart.testModule.id = attempt.moduleId;
    } else {
      throw createServiceError(
        "Invalid Speaking practice scope.",
        400,
        "INVALID_PRACTICE_SCOPE"
      );
    }
  }

  const questionCount = await prisma.question.count({
    where: questionWhere,
  });

  if (questionCount === 0) {
    throw createServiceError(
      "No Speaking questions were found for this attempt.",
      404,
      "SPEAKING_QUESTIONS_NOT_FOUND"
    );
  }
}

async function createSpeakingSubmission({
  userId,
  attemptId,
  partNumber,
  questionId,
  consentStatus,
}) {
  if (!userId || !attemptId) {
    throw createServiceError("User ID and attempt ID are required.");
  }

  if (![1, 2, 3].includes(partNumber)) {
    throw createServiceError(
      "Speaking part number must be between 1 and 3."
    );
  }

  if (consentStatus !== "GRANTED") {
    throw createServiceError(
      "Recording consent is required before creating a Speaking submission.",
      403,
      "RECORDING_CONSENT_REQUIRED"
    );
  }

  const attempt = await getSpeakingAttempt({ userId, attemptId });

  await verifySpeakingQuestions(attempt, partNumber, questionId);

  const existingSubmission = await prisma.speakingSubmission.findFirst({
    where: {
      attemptId,
      userId,
      ...(questionId
        ? { OR: [{ questionId }, { questionId: null, partNumber }] }
        : { partNumber }),
    },
    select: { id: true, questionId: true },
  });

  if (existingSubmission) {
    throw createServiceError(
      existingSubmission.questionId === null && questionId
        ? "A legacy part submission already exists. Start a new attempt for question-wise recording."
        : "A Speaking submission already exists for this question or part.",
      409,
      "SPEAKING_ALREADY_SUBMITTED"
    );
  }

  try {
    return await prisma.speakingSubmission.create({
    data: {
      userId,
      attemptId,
      questionId: questionId || null,
      partNumber,
      consentStatus: "GRANTED",
    },
    select: {
      id: true,
      attemptId: true,
      questionId: true,
      partNumber: true,
      consentStatus: true,
      submittedAt: true,
      createdAt: true,
    },
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw createServiceError(
        "A Speaking submission already exists for this question.",
        409,
        "SPEAKING_ALREADY_SUBMITTED"
      );
    }
    throw error;
  }
}

async function completeSpeakingSubmission({ userId, submissionId }) {
  if (!userId || !submissionId) {
    throw createServiceError(
      "User ID and submission ID are required."
    );
  }

  const submission = await prisma.speakingSubmission.findFirst({
    where: {
      id: submissionId,
      userId,
    },
    include: {
      attempt: {
        select: {
          id: true,
          status: true,
          deadlineAt: true,
        },
      },
      recordings: {
        where: {
          consentStatus: "GRANTED",
          deletedAt: null,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 1,
        select: {
          id: true,
          storageKey: true,
          mimeType: true,
          deleteAfter: true,
          consentStatus: true,
        },
      },
    },
  });

  if (!submission) {
    throw createServiceError(
      "Speaking submission was not found.",
      404,
      "SPEAKING_SUBMISSION_NOT_FOUND"
    );
  }

  if (submission.consentStatus !== "GRANTED") {
    throw createServiceError(
      "Recording consent is not available for this submission.",
      403,
      "RECORDING_CONSENT_REQUIRED"
    );
  }

  const recording = submission.recordings[0];

  if (!recording) {
    throw createServiceError(
      "A valid audio recording is required before transcription.",
      400,
      "SPEAKING_RECORDING_REQUIRED"
    );
  }

  if (recording.deleteAfter && recording.deleteAfter <= new Date()) {
    throw createServiceError(
      "The recording has expired and cannot be processed.",
      410,
      "SPEAKING_RECORDING_EXPIRED"
    );
  }

  if (
    !["IN_PROGRESS", "SUBMITTED", "AUTO_SUBMITTED"].includes(
      submission.attempt.status
    )
  ) {
    throw createServiceError(
      "The Speaking attempt cannot be processed.",
      409,
      "INVALID_ATTEMPT_STATUS"
    );
  }

  if (
    submission.attempt.status === "IN_PROGRESS" &&
    submission.attempt.deadlineAt &&
    new Date() > submission.attempt.deadlineAt
  ) {
    throw createServiceError(
      "The Speaking attempt deadline has passed.",
      409,
      "ATTEMPT_EXPIRED"
    );
  }

  if (submission.transcript) {
    throw createServiceError(
      "This Speaking recording has already been transcribed.",
      409,
      "SPEAKING_ALREADY_TRANSCRIBED"
    );
  }

  const existingJob = await prisma.aIJob.findFirst({
    where: {
      userId,
      jobType: "TRANSCRIPTION",
      status: {
        in: ["QUEUED", "PROCESSING", "COMPLETED"],
      },
      inputPayload: {
        equals: {
          recordingId: recording.id,
        },
      },
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (existingJob) {
    throw createServiceError(
      "Transcription has already been queued or completed for this recording.",
      409,
      "TRANSCRIPTION_ALREADY_REQUESTED"
    );
  }

  const instituteId = await resolveAttemptAIInstitute({
    userId,
    attemptId: submission.attemptId,
});

let aiJob;

  try {
    aiJob = await createAIJob({
    userId,
    instituteId,
    jobType: "TRANSCRIPTION",
      payload: {
        recordingId: recording.id,
      },
    });
    } catch (error) {
    // Preserve AI quota and platform policy errors.
    const aiPolicyErrorCodes = [
      "AI_DAILY_LIMIT_REACHED",
      "AI_EVALUATION_DISABLED",
      "AI_SETTINGS_UNAVAILABLE",
      "AI_LIMIT_CONFIGURATION_INVALID",
      "AI_ACCOUNT_INACTIVE",
    "AI_AUTHENTICATION_REQUIRED",
"AI_INVALID_INSTITUTE_ID",
"AI_INVALID_INSTITUTE_CONTEXT",
"AI_INSTITUTE_ACCESS_DENIED",
"AI_INSTITUTE_MEMBERSHIP_INACTIVE",
"AI_INSTITUTE_INACTIVE",
"AI_INSTITUTE_SUBSCRIPTION_REQUIRED",
"AI_INVALID_POLICY_DATE",
    ];

    if (aiPolicyErrorCodes.includes(error.code)) {
      throw error;
    }

    throw createServiceError(
      "Speaking transcription could not be queued.",
      503,
      "TRANSCRIPTION_QUEUE_FAILED"
    );
  }

  return {
    submissionId,
    recordingId: recording.id,
    transcription: {
      status: aiJob.status,
      jobId: aiJob.id,
    },
  };
}
async function getSpeakingSubmissions({ userId, attemptId }) {
  if (!userId || !attemptId) {
    throw createServiceError(
      "User ID and attempt ID are required.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const attempt = await prisma.attempt.findFirst({
    where: {
      id: attemptId,
      userId,
    },
    select: {
      id: true,
    },
  });

  if (!attempt) {
    throw createServiceError(
      "Speaking attempt was not found.",
      404,
      "ATTEMPT_NOT_FOUND"
    );
  }

  return prisma.speakingSubmission.findMany({
    where: {
      userId,
      attemptId,
    },
    orderBy: {
      partNumber: "asc",
    },
    select: {
      id: true,
      attemptId: true,
      questionId: true,
      partNumber: true,
      consentStatus: true,
      transcript: true,
      submittedAt: true,
      createdAt: true,
      recordings: {
        where: {
          deletedAt: null,
        },
        select: {
          id: true,
          mimeType: true,
          consentStatus: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });
}

module.exports = {
  createSpeakingSubmission,
  completeSpeakingSubmission,
  getSpeakingSubmissions,
};