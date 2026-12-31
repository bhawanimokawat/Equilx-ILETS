require("dotenv").config();

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");

const { randomUUID } = require("node:crypto");
const { prisma: db } = require("../src/config/database");

(async () => {

  const root = await fs.mkdtemp(
    path.join(process.cwd(), ".phase1-storage-test-")
  );

  for (const key of [
    "CMS_AUDIO_STORAGE_DIR",
    "RECORDING_STORAGE_DIR",
    "STUDY_MATERIAL_STORAGE_DIR",
    "INSTITUTE_LOGO_STORAGE_DIR"
  ]) {
    process.env[key] = root;
  }

  const storage = require("../src/phase1-storage");
  const { account } = require("../src/phase1-retention");

  let owner, member, org, c, r1, r2, m;

  try {

    owner = await db.user.create({
      data: {
        email: "owner-" + randomUUID() + "@example.invalid"
      }
    });

    member = await db.user.create({
      data: {
        email: "member-" + randomUUID() + "@example.invalid"
      }
    });

    org = await db.institute.create({
      data: {
        name: "Temporary test institute",
        slug: "phase1-" + randomUUID(),
        createdById: owner.id
      }
    });

    await db.instituteMembership.createMany({
      data: [
        {
          instituteId: org.id,
          userId: owner.id,
          role: "INSTITUTE_ADMIN",
          status: "ACTIVE"
        },
        {
          instituteId: org.id,
          userId: member.id,
          role: "INSTITUTE_STUDENT",
          status: "ACTIVE"
        }
      ]
    });

    c = await db.conversation.create({
      data: {
        instituteId: org.id,
        type: "INSTITUTE_GROUP",
        createdById: owner.id
      }
    });

    await db.conversationParticipant.create({
      data: {
        conversationId: c.id,
        userId: member.id
      }
    });

    const message = await db.message.create({
      data: {
        conversationId: c.id,
        senderId: member.id,
        content: "Temporary private chat"
      }
    });

    const old = new Date(
      Date.now() - 100 * 86400000
    );

    r1 = await db.dataDeletionRequest.create({
      data: {
        targetType: "USER",
        targetId: member.id,
        status: "APPROVED",
        verifiedAt: old,
        approvedAt: old,
        scheduledFor: old
      }
    });

    assert.equal(
      (await account(r1.id, { notify: false })).status,
      "COMPLETED"
    );

    assert.equal(
      (await db.user.findUniqueOrThrow({
        where: { id: member.id }
      })).isActive,
      false
    );

    assert.equal(
      (await db.message.findUniqueOrThrow({
        where: { id: message.id }
      })).content,
      ""
    );

    assert.equal(
      (await db.instituteMembership.findUniqueOrThrow({
        where: {
          instituteId_userId: {
            instituteId: org.id,
            userId: member.id
          }
        }
      })).status,
      "REVOKED"
    );

    console.log(
      "PASS: linked student account deletion"
    );

    const materialKey =
      "materials/" + randomUUID() + ".pdf";

    const orphanKey =
      "materials/" + randomUUID() + ".pdf";

    await fs.mkdir(
      path.join(root, "materials"),
      { recursive: true }
    );

    for (const k of [materialKey, orphanKey]) {
      const f = path.join(root, k);

      await fs.writeFile(f, "temporary fixture");
      await fs.utimes(f, old, old);
    }

    m = await db.studyMaterial.create({
      data: {
        title: "Temporary fixture",
        category: "TEST",
        type: "PDF",
        instituteId: org.id,
        fileKey: materialKey
      }
    });

    const scan = await storage.orphans();

    assert.equal(scan.deleted, 1);

    await assert.rejects(
      fs.access(path.join(root, orphanKey)),
      { code: "ENOENT" }
    );

    await fs.access(
      path.join(root, materialKey)
    );

    console.log(
      "PASS: real orphan deletion and referenced file protection"
    );

    r2 = await db.dataDeletionRequest.create({
      data: {
        targetType: "INSTITUTE",
        targetId: org.id,
        status: "APPROVED",
        verifiedAt: old,
        approvedAt: old,
        scheduledFor: old
      }
    });

    assert.equal(
      (await account(r2.id, { notify: false })).status,
      "COMPLETED"
    );

    assert.equal(
      await db.conversation.count({
        where: { id: c.id }
      }),
      0
    );

    assert.equal(
      await db.studyMaterial.count({
        where: { id: m.id }
      }),
      0
    );

    assert(
      (await db.institute.findUniqueOrThrow({
        where: { id: org.id }
      })).deletedAt
    );

    assert(
      (await db.user.findUniqueOrThrow({
        where: { id: owner.id }
      })).isActive
    );

    await assert.rejects(
      fs.access(path.join(root, materialKey)),
      { code: "ENOENT" }
    );

    console.log(
      "PASS: actual institute cleanup, physical PDF deletion and personal account protection"
    );

  } finally {

    if (r1) {
      await db.dataDeletionRequest.deleteMany({
        where: { id: r1.id }
      });
    }

    if (r2) {
      await db.dataDeletionRequest.deleteMany({
        where: { id: r2.id }
      });
    }

    if (org) {
      await db.message.deleteMany({
        where: {
          conversation: { instituteId: org.id }
        }
      });

      await db.conversationParticipant.deleteMany({
        where: {
          conversation: { instituteId: org.id }
        }
      });

      await db.conversation.deleteMany({
        where: { instituteId: org.id }
      });

      await db.studyMaterial.deleteMany({
        where: { instituteId: org.id }
      });

      await db.instituteMembership.deleteMany({
        where: { instituteId: org.id }
      });

      await db.institute.deleteMany({
        where: { id: org.id }
      });
    }

    for (const u of [owner, member].filter(Boolean)) {
      await db.user.deleteMany({
        where: { id: u.id }
      });
    }

    await fs.rm(root, {
      recursive: true,
      force: true
    });

    await db.$disconnect();
  }

})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
