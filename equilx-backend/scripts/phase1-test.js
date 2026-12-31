require("dotenv").config();

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");

const { prisma: db } = require("../src/config/database");

const p = require("../src/phase1-retention");

const storage = require(
  "../src/modules/speaking/storage/recording.storage"
);

(async () => {
  let u, a, r, file;

  try {
    const tv = await db.testVersion.findFirst({
      select: { id: true }
    });

    assert(tv, "A test version is required");

    const old = new Date(
      Date.now() - 100 * 86400000
    );

    u = await db.user.create({
      data: {
        email: "phase1-" + randomUUID() + "@example.invalid"
      }
    });

    a = await db.attempt.create({
      data: {
        userId: u.id,
        testVersionId: tv.id,
        usageType: "PRACTICE",
        status: "SUBMITTED",
        submittedAt: old,
        updatedAt: old
      }
    });

    await db.practiceResult.create({
      data: {
        userId: u.id,
        attemptId: a.id,
        scoreSnapshot: { test: true }
      }
    });

    const writing = await db.writingSubmission.create({
      data: {
        userId: u.id,
        attemptId: a.id,
        taskNumber: 1,
        responseText: "Temporary test data"
      }
    });

    const speaking = await db.speakingSubmission.create({
      data: {
        userId: u.id,
        attemptId: a.id,
        consentStatus: "GRANTED",
        transcript: "Temporary test data"
      }
    });

    file = await storage.saveRecording({
      file: {
        buffer: Buffer.from("temporary retention fixture"),
        mimetype: "audio/webm"
      }
    });

    await db.speakingRecording.create({
      data: {
        submissionId: speaking.id,
        storageKey: file.storageKey,
        mimeType: file.mimeType,
        consentStatus: "GRANTED"
      }
    });

    const n = await db.notification.create({
      data: {
        userId: u.id,
        type: "SYSTEM",
        title: "TEST NOTICE - NOT SENT TO REAL USER",
        resourceType: "RETENTION_ATTEMPT",
        resourceId: a.id
      }
    });

    assert.equal(await p.academic(a.id), false);

    assert(
      await db.practiceResult.findUnique({
        where: { attemptId: a.id }
      })
    );

    console.log("PASS: notice protection");

    // Historical delivery fixture for this temporary
    // account only. No actual email is sent.

    await db.notificationDelivery.create({
      data: {
        notificationId: n.id,
        channel: "EMAIL",
        status: "SENT",
        sentAt: old
      }
    });

    assert.equal(await p.academic(a.id), true);

    assert.equal(
      await db.practiceResult.count({
        where: { attemptId: a.id }
      }),
      0
    );

    assert.equal(
      await db.writingSubmission.count({
        where: { id: writing.id }
      }),
      0
    );

    assert.equal(
      await db.speakingSubmission.count({
        where: { id: speaking.id }
      }),
      0
    );

    assert.equal(
      await db.retentionAudioFile.count({
        where: { userId: u.id }
      }),
      1
    );

    await p.audio(u.id);

    await assert.rejects(
      fs.access(storage.getRecordingFilePath(file)),
      { code: "ENOENT" }
    );

    assert.equal(
      await db.retentionAudioFile.count({
        where: { userId: u.id }
      }),
      0
    );

    console.log(
      "PASS: actual database and audio file deletion"
    );

    assert.equal(await p.academic(a.id), false);

    console.log("PASS: repeated deletion protection");

    r = await db.dataDeletionRequest.create({
      data: {
        targetType: "USER",
        targetId: u.id,
        status: "APPROVED",
        verifiedAt: old,
        approvedAt: old,
        scheduledFor: old
      }
    });

    assert.equal(
      (await p.account(r.id, { notify: false })).status,
      "COMPLETED"
    );

    const user = await db.user.findUniqueOrThrow({
      where: { id: u.id }
    });

    assert.equal(user.isActive, false);
    assert.equal(user.passwordHash, null);

    console.log(
      "PASS: actual approved account anonymization"
    );

  } finally {
    if (file) {
      await storage.deleteRecording(file);
    }

    if (u) {
      await db.retentionAudioFile.deleteMany({
        where: { userId: u.id }
      });

      await db.speakingRecording.deleteMany({
        where: {
          submission: { userId: u.id }
        }
      });

      await db.speakingSubmission.deleteMany({
        where: { userId: u.id }
      });

      await db.writingSubmission.deleteMany({
        where: { userId: u.id }
      });

      await db.practiceResult.deleteMany({
        where: { userId: u.id }
      });

      await db.notificationDelivery.deleteMany({
        where: {
          notification: { userId: u.id }
        }
      });

      await db.notification.deleteMany({
        where: { userId: u.id }
      });

      await db.notificationDeduplication.deleteMany({
        where: { recipientId: u.id }
      });

      if (a) {
        await db.attempt.deleteMany({
          where: { id: a.id }
        });
      }

      if (r) {
        await db.dataDeletionRequest.deleteMany({
          where: { id: r.id }
        });
      }

      await db.user.deleteMany({
        where: { id: u.id }
      });
    }

    await db.$disconnect();
  }

})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
