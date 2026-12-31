const { prisma: db } = require("./config/database");
const { Prisma } = require("@prisma/client");

const { createNotification } = require(
  "./modules/notifications/services/notification-publisher.service"
);

const { deleteRecording } = require(
  "./modules/speaking/storage/recording.storage"
);

const { publishDeletionRequestNotification } = require(
  "./modules/notifications/services/retention-notification.service"
);

const shared=require("./phase1-shared-deletion");
const day=86400000;

const before = d =>
  new Date(Date.now() - d * day);

const terminal = [
  "SUBMITTED",
  "AUTO_SUBMITTED",
  "ABANDONED",
  "EXPIRED"
];

const busy = [
  "PENDING",
  "PROCESSING",
  "NEEDS_REVIEW"
];

const code = c =>
  Object.assign(Error(c), { code: c });

async function guarded(userId, fn) {
  return db.$transaction(async tx => {
    await tx.$executeRaw`
      LOCK TABLE "RetentionHold" IN SHARE MODE
    `;

    await tx.$queryRaw`
      SELECT id FROM "User"
      WHERE id=${userId}::uuid
      FOR UPDATE
    `;

    const holds = await tx.retentionHold.findMany({
      where: {
        isActive: true,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } }
        ]
      }
    });

    if (
      holds.some(
        h => h.scope !== "USER" || h.targetId === userId
      )
    ) {
      throw code("RETENTION_HOLD");
    }

    if (
      await tx.aIJob.count({
        where: {
          userId,
          status: {
            in: ["QUEUED", "PROCESSING"]
          }
        }
      })
    ) {
      throw code("ACTIVE_AI_JOB");
    }

    return fn(tx);

  }, {
    isolationLevel: "Serializable",
    timeout: 30000
  });
}

async function purge(tx, a) {
  const writingBusy = await tx.writingEvaluation.count({
    where: {
      submission: { attemptId: a.id },
      status: { in: busy }
    }
  });

  const speakingBusy = await tx.speakingEvaluation.count({
    where: {
      submission: { attemptId: a.id },
      status: { in: busy }
    }
  });

  if (writingBusy || speakingBusy) {
    throw code("ACTIVE_EVALUATION");
  }

  const recordings = await tx.speakingRecording.findMany({
    where: {
      submission: { attemptId: a.id }
    }
  });

  const submissions = [
    ...await tx.writingSubmission.findMany({
      where: { attemptId: a.id },
      select: { id: true }
    }),
    ...await tx.speakingSubmission.findMany({
      where: { attemptId: a.id },
      select: { id: true }
    })
  ];

  const pointers = [
    {
      inputPayload: {
        path: ["attemptId"],
        equals: a.id
      }
    },
    ...submissions.map(s => ({
      inputPayload: {
        path: ["submissionId"],
        equals: s.id
      }
    })),
    ...recordings.map(r => ({
      inputPayload: {
        path: ["recordingId"],
        equals: r.id
      }
    }))
  ];

  await tx.aIJob.updateMany({
    where: {
      userId: a.userId,
      status: {
        in: ["COMPLETED", "FAILED", "CANCELLED"]
      },
      OR: pointers
    },
    data: {
      inputPayload: Prisma.DbNull,
      resultPayload: Prisma.DbNull
    }
  });

  for (const r of recordings.filter(v => !v.deletedAt)) {
    await tx.retentionAudioFile.upsert({
      where: {
        storageKey: r.storageKey
      },
      create: {
        storageKey: r.storageKey,
        userId: a.userId,
        attemptId: a.id
      },
      update: {}
    });
  }

  await tx.speakingRecording.deleteMany({
    where: {
      submission: { attemptId: a.id }
    }
  });

  await tx.speakingEvaluation.deleteMany({
    where: {
      submission: { attemptId: a.id }
    }
  });

  await tx.writingEvaluation.deleteMany({
    where: {
      submission: { attemptId: a.id }
    }
  });

  await tx.speakingSubmission.deleteMany({
    where: { attemptId: a.id }
  });

  await tx.writingSubmission.deleteMany({
    where: { attemptId: a.id }
  });

  await tx.attemptAnswer.deleteMany({
    where: { attemptId: a.id }
  });

  await tx.practiceResult.deleteMany({
    where: { attemptId: a.id }
  });

  await tx.assignmentCompletion.updateMany({
    where: { attemptId: a.id },
    data: { resultSnapshot: Prisma.DbNull }
  });

  await tx.mockScore.updateMany({
    where: { attemptId: a.id },
    data: {
      scoreSnapshot: { detailsExpired: true }
    }
  });

  await tx.attempt.update({
    where: { id: a.id },
    data: { detailsPurgedAt: new Date() }
  });

  await tx.notification.updateMany({
    where: {
      userId: a.userId,
      resourceType: "RETENTION_ATTEMPT",
      resourceId: a.id
    },
    data: {
      resourceType: "RETENTION_COMPLETED"
    }
  });
}

async function academic(id) {
  const a = await db.attempt.findUnique({
    where: { id }
  });

  if (
    !a ||
    a.detailsPurgedAt ||
    !terminal.includes(a.status) ||
    a.updatedAt > before(83)
  ) {
    return false;
  }

  const where = {
    userId: a.userId,
    resourceType: "RETENTION_ATTEMPT",
    resourceId: a.id
  };

  const notice = await db.notification.findFirst({
    where
  });

  if (!notice) {
    await createNotification({
      ...where,
      type: "SYSTEM",
      title: "Learning data retention notice",
      body:
        "Detailed answers, evaluations and recordings will be removed after the retention period. Download your progress report before deletion.",
      sendEmail: true,
      deduplication: {
        eventType: "RETENTION_ATTEMPT",
        eventId: a.id
      }
    });

    return false;
  }

  if (a.updatedAt > before(90)) {
    return false;
  }

  return guarded(a.userId, async tx => {
    const current = await tx.attempt.findFirst({
      where: {
        id,
        userId: a.userId,
        detailsPurgedAt: null,
        status: { in: terminal },
        updatedAt: { lte: before(90) }
      }
    });

    if (!current) return false;

    const sent = await tx.notificationDelivery.count({
      where: {
        notificationId: notice.id,
        status: "SENT",
        channel: "EMAIL",
        sentAt: { lte: before(7) }
      }
    });

    if (!sent) return false;

    if (
      current.usageType === "FULL_MOCK" &&
      ["SUBMITTED", "AUTO_SUBMITTED"].includes(current.status) &&
      !await tx.mockScore.count({
        where: {
          attemptId: id,
          overallBand: { not: null }
        }
      })
    ) {
      return false;
    }

    await purge(tx, current);

    return true;
  });
}

async function audio(userId) {
  const rows = await db.retentionAudioFile.findMany({
    where: userId ? { userId } : {},
    take: 100,
    orderBy: { createdAt: "asc" }
  });

  for (const r of rows) {
    try {
      await guarded(r.userId, async tx => {
        const pending = await tx.retentionAudioFile.findUnique({
          where: { id: r.id }
        });

        if (!pending) return;

        if (
          await tx.speakingRecording.count({
            where: {
              storageKey: r.storageKey,
              deletedAt: null
            }
          })
        ) {
          throw code("SHARED_AUDIO");
        }

        await deleteRecording({
          storageKey: r.storageKey
        });

        await tx.retentionAudioFile.delete({
          where: { id: r.id }
        });
      });
    } catch (error) {
      console.error(
        "[RETENTION AUDIO]",
        r.id,
        error.code || "RETRY_REQUIRED"
      );
    }
  }
}

const allowed = new Set(
  "subscriptions usageCounters authIdentities refreshTokens emailVerificationTokens passwordResetTokens twoFactorChallenges writingSubmissions speakingSubmissions aiJobs aiUsageLogs notifications notificationDeduplicationKeys attempts mockScores practiceResults auditLogs securityEvents studyMaterialBookmarks".split(" ")
);

async function account(id, { notify = true } = {}) {
  const r = await db.dataDeletionRequest.findUniqueOrThrow({
    where: { id }
  });

  if(r.targetType==="INSTITUTE")return shared.institute(id,{notify});
  if (
    r.targetType !== "USER" ||
    !r.verifiedAt ||
    !r.approvedAt ||
    !r.scheduledFor ||
    r.scheduledFor > new Date()
  ) {
    throw code("NOT_APPROVED");
  }

  if (r.status === "COMPLETED") return r;

  if (r.status === "APPROVED") {
    await guarded(r.targetId, async tx => {
      const claim = await tx.dataDeletionRequest.updateMany({
        where: {
          id,
          status: "APPROVED",
          scheduledFor: { lte: new Date() }
        },
        data: {
          status: "PROCESSING",
          startedAt: new Date()
        }
      });

      if (!claim.count) {
        throw code("REQUEST_CONFLICT");
      }

      const u = await tx.user.findUniqueOrThrow({
        where: { id: r.targetId },
        include: { _count: true }
      });

      if(u.platformRole!=="USER")throw code("PROTECTED_PLATFORM_ADMIN");

      const subscriptions = await tx.subscription.count({
        where: {
          userId: u.id,
          status: {
            in: ["ACTIVE", "PENDING_PAYMENT", "SUSPENDED"]
          }
        }
      });

      const payments = await tx.payment.count({
        where: {
          subscription: { userId: u.id },
          status: {
            in: ["CREATED", "PENDING", "FAILED", "EXPIRED"]
          }
        }
      });

      const refunds = await tx.paymentRefund.count({
        where: {
          payment: {
            subscription: { userId: u.id }
          },
          status: "PENDING"
        }
      });

      if (subscriptions || payments || refunds) {
        throw code("BILLING_PENDING");
      }

      if (
        await tx.attempt.count({
          where: {
            userId: u.id,
            status: "IN_PROGRESS"
          }
        })
      ) {
        throw code("ATTEMPT_ACTIVE");
      }

      await shared.detachUser(tx,u);
      for (
        const a of await tx.attempt.findMany({
          where: {
            userId: u.id,
            detailsPurgedAt: null
          }
        })
      ) {
        await purge(tx, a);
      }

      for (const model of [
        "authIdentity",
        "refreshToken",
        "emailVerificationToken",
        "passwordResetToken",
        "twoFactorChallenge",
        "userProfile",
        "notificationPreference",
        "studyMaterialBookmark",
        "aIJob"
      ]) {
        await tx[model].deleteMany({
          where: { userId: u.id }
        });
      }

      await tx.notificationDelivery.deleteMany({
        where: {
          notification: { userId: u.id }
        }
      });

      await tx.notification.deleteMany({
        where: { userId: u.id }
      });

      await tx.notificationDeduplication.deleteMany({
        where: { recipientId: u.id }
      });

      await tx.user.update({
        where: { id: u.id },
        data: {
          email: "deleted-" + u.id + "@example.invalid",
          passwordHash: null,
          emailVerifiedAt: null,
          isActive: false,
          tokenVersion: { increment: 1 }
        }
      });

      await tx.dataDeletionRequest.update({
        where: { id },
        data: {
          resultSummary: {
            credentialsRemoved: true
          }
        }
      });
    });
  } else if (
    r.status !== "PROCESSING" ||
    r.resultSummary?.credentialsRemoved !== true
  ) {
    throw code("REQUEST_NOT_EXECUTABLE");
  }

  await audio(r.targetId);

  if (
    await db.retentionAudioFile.count({
      where: { userId: r.targetId }
    })
  ) {
    return { status: "PROCESSING" };
  }

  const done = await db.dataDeletionRequest.update({
    where: { id },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      resultSummary: {
        credentialsRemoved: true,
        financialAndAuditRecordsPreserved: true
      }
    }
  });

  if (notify) {
    await publishDeletionRequestNotification({
      requestId: id,
      event: "DELETION_REQUEST_COMPLETED"
    });
  }

  return done;
}

async function daily() {
  let cursor = null;
  let errors = 0;

  const result = {
    jobType: "ATTEMPT_DETAILS",
    status: "COMPLETED",
    scanned: 0,
    deleted: 0,
    skipped: 0
  };

  const job = await db.retentionJobRun.create({
    data: {
      jobType: "ATTEMPT_DETAILS"
    }
  });

  try {
    for (;;) {
      const rows = await db.attempt.findMany({
        where: {
          detailsPurgedAt: null,
          status: { in: terminal },
          updatedAt: { lte: before(83) },
          ...(cursor ? { id: { gt: cursor } } : {})
        },
        select: { id: true },
        take: 100,
        orderBy: { id: "asc" }
      });

      for (const a of rows) {
        result.scanned++;

        try {
          if (await academic(a.id)) {
            result.deleted++;
          } else {
            result.skipped++;
          }
        } catch (e) {
          if (
            [
              "RETENTION_HOLD",
              "ACTIVE_AI_JOB",
              "ACTIVE_EVALUATION"
            ].includes(e.code)
          ) {
            result.skipped++;
          } else {
            errors++;

            console.error(
              "[RETENTION]",
              a.id,
              e.code || "FAILED"
            );
          }
        }
      }

      if (rows.length < 100) break;

      cursor = rows.at(-1).id;
    }

    await audio();

  } catch (e) {
    errors++;
    console.error("[RETENTION]", e.code || "FAILED");
  }

  result.status = errors
    ? "COMPLETED_WITH_ERRORS"
    : "COMPLETED";

  await db.retentionJobRun.update({
    where: { id: job.id },
    data: {
      status: result.status,
      finishedAt: new Date(),
      recordsScanned: result.scanned,
      recordsDeleted: result.deleted,
      recordsSkipped: result.skipped,
      errorCount: errors
    }
  });

  return result;
}

module.exports = {
  daily,
  account,
  academic,
  audio
};
