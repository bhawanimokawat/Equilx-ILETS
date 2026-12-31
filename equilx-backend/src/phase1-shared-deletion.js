const { prisma: db } = require("./config/database");
const { Prisma } = require("@prisma/client");

const storage = require("./phase1-storage");

const { publishDeletionRequestNotification } = require(
  "./modules/notifications/services/retention-notification.service"
);

const err = c =>
  Object.assign(Error(c), { code: c });

async function billingGuard(tx, owner) {
  const subscriptions = await tx.subscription.count({
    where: {
      ...owner,
      status: {
        in: ["ACTIVE", "PENDING_PAYMENT", "SUSPENDED"]
      }
    }
  });

  const payments = await tx.payment.count({
    where: {
      subscription: owner,
      status: {
        in: ["CREATED", "PENDING", "FAILED", "EXPIRED"]
      }
    }
  });

  const refunds = await tx.paymentRefund.count({
    where: {
      payment: {
        subscription: owner
      },
      status: "PENDING"
    }
  });

  if (subscriptions || payments || refunds) {
    throw err("BILLING_PENDING");
  }
}

async function detachUser(tx, u) {
  const admins = await tx.instituteMembership.findMany({
    where: {
      userId: u.id,
      role: "INSTITUTE_ADMIN",
      status: "ACTIVE",
      institute: { status: "ACTIVE" }
    },
    select: { instituteId: true }
  });

  const owned = await tx.institute.findMany({
    where: {
      createdById: u.id,
      status: "ACTIVE"
    },
    select: { id: true }
  });

  const institutes = new Set([
    ...admins.map(a => a.instituteId),
    ...owned.map(a => a.id)
  ]);

  for (const id of institutes) {
    const otherAdmins =
      await tx.instituteMembership.count({
        where: {
          instituteId: id,
          userId: { not: u.id },
          role: "INSTITUTE_ADMIN",
          status: "ACTIVE",
          user: { isActive: true }
        }
      });

    if (!otherAdmins) {
      throw err("TRANSFER_INSTITUTE_ADMIN_FIRST");
    }
  }

  if (
    await tx.messageAttachment.count({
      where: { message: { senderId: u.id } }
    })
  ) {
    throw err("UNMANAGED_CHAT_ATTACHMENT");
  }

  if (
    await tx.speakingSession.count({
      where: {
        OR: [
          { trainerUserId: u.id },
          { studentUserId: u.id }
        ],
        status: "IN_PROGRESS"
      }
    })
  ) {
    throw err("ACTIVE_SPEAKING_SESSION");
  }

  await tx.instituteMembership.updateMany({
    where: { userId: u.id },
    data: { status: "REVOKED" }
  });

  await tx.membershipInvitation.deleteMany({
    where: {
      OR: [
        { invitedByUserId: u.id },
        { invitedUserId: u.id },
        {
          inviteeEmail: {
            equals: u.email,
            mode: "insensitive"
          }
        }
      ]
    }
  });

  await tx.batchMember.deleteMany({
    where: { userId: u.id }
  });

  await tx.batch.updateMany({
    where: { trainerId: u.id },
    data: { trainerId: null }
  });

  await tx.trainerStudent.updateMany({
    where: {
      OR: [
        { trainerUserId: u.id },
        { studentUserId: u.id }
      ]
    },
    data: {
      status: "REVOKED",
      revokedAt: new Date()
    }
  });

  await tx.conversationParticipant.deleteMany({
    where: { userId: u.id }
  });

  await tx.message.updateMany({
    where: { senderId: u.id },
    data: {
      content: "",
      status: "DELETED",
      deletedAt: new Date()
    }
  });

  await tx.supportMessage.deleteMany({
    where: {
      conversation: { studentId: u.id }
    }
  });

  await tx.supportConversation.deleteMany({
    where: { studentId: u.id }
  });

  await tx.supportMessage.updateMany({
    where: { senderId: u.id },
    data: {
      content: "",
      deletedAt: new Date()
    }
  });

  await tx.assignmentCompletion.deleteMany({
    where: {
      assignmentTarget: { userId: u.id }
    }
  });

  await tx.assignmentTarget.deleteMany({
    where: { userId: u.id }
  });

  await tx.speakingSession.updateMany({
    where: {
      OR: [
        { trainerUserId: u.id },
        { studentUserId: u.id }
      ],
      status: "SCHEDULED"
    },
    data: { status: "CANCELLED" }
  });

  await tx.lead.updateMany({
    where: { ownerId: u.id },
    data: { ownerId: null }
  });

  await tx.lead.updateMany({
    where: { convertedUserId: u.id },
    data: {
      convertedUserId: null,
      name: "Deleted contact",
      email: null,
      phone: null,
      notes: null
    }
  });

  await tx.leadAssignment.updateMany({
    where: {
      assignedToId: u.id,
      endedAt: null
    },
    data: { endedAt: new Date() }
  });

  await tx.leadFollowUp.updateMany({
    where: {
      assignedToId: u.id,
      status: "PENDING"
    },
    data: { status: "CANCELLED" }
  });

  await tx.studyMaterial.updateMany({
    where: { createdByUserId: u.id },
    data: { createdByUserId: null }
  });

  await tx.writingEvaluation.updateMany({
    where: { evaluatorUserId: u.id },
    data: { evaluatorUserId: null }
  });

  await tx.speakingEvaluation.updateMany({
    where: { evaluatorUserId: u.id },
    data: { evaluatorUserId: null }
  });
}

async function institute(id, { notify = true } = {}) {
  const r = await db.dataDeletionRequest.findUniqueOrThrow({
    where: { id }
  });

  if (
    r.targetType !== "INSTITUTE" ||
    !r.verifiedAt ||
    !r.approvedAt ||
    !r.scheduledFor ||
    r.scheduledFor > new Date()
  ) {
    throw err("NOT_APPROVED");
  }

  if (r.status === "COMPLETED") return r;

  if (r.status === "APPROVED") {

    await db.$transaction(async tx => {

      await storage.holds(tx);

      await tx.$queryRaw`
        SELECT id FROM "Institute"
        WHERE id=${r.targetId}::uuid
        FOR UPDATE
      `;

      const claim = await tx.dataDeletionRequest.updateMany({
        where: {
          id,
          status: "APPROVED",
          scheduledFor: {
            lte: new Date()
          }
        },
        data: {
          status: "PROCESSING",
          startedAt: new Date()
        }
      });

      if (!claim.count) {
        throw err("REQUEST_CONFLICT");
      }

      const org = await tx.institute.findUniqueOrThrow({
        where: { id: r.targetId }
      });

      const scope = {
        instituteId: org.id
      };

      await billingGuard(tx, scope);

      if (
        await tx.aIJob.count({
          where: {
            ...scope,
            status: {
              in: ["QUEUED", "PROCESSING"]
            }
          }
        }) ||
        await tx.speakingSession.count({
          where: {
            ...scope,
            status: "IN_PROGRESS"
          }
        })
      ) {
        throw err("ACTIVE_WORK");
      }

      if (
        await tx.messageAttachment.count({
          where: {
            message: {
              conversation: scope
            }
          }
        })
      ) {
        throw err("UNMANAGED_CHAT_ATTACHMENT");
      }

      const files = [];

      if (org.logoUrl) {
        files.push({
          kind: "logo",
          key: org.logoUrl
        });
      }

      const materials = await tx.studyMaterial.findMany({
        where: scope,
        select: { fileKey: true }
      });

      for (const m of materials) {
        if (m.fileKey) {
          files.push({
            kind: "material",
            key: m.fileKey
          });
        }
      }

      await tx.message.deleteMany({
        where: {
          conversation: scope
        }
      });

      await tx.conversationParticipant.deleteMany({
        where: {
          conversation: scope
        }
      });

      await tx.conversation.deleteMany({
        where: scope
      });

      await tx.assignmentCompletion.deleteMany({
        where: {
          assignmentTarget: {
            assignment: scope
          }
        }
      });

      await tx.assignmentTarget.deleteMany({
        where: {
          assignment: scope
        }
      });

      await tx.assignmentBatchTarget.deleteMany({
        where: {
          assignment: scope
        }
      });

      await tx.assignmentContent.deleteMany({
        where: {
          assignment: scope
        }
      });

      await tx.assignment.deleteMany({
        where: scope
      });

      await tx.batchMember.deleteMany({
        where: {
          batch: scope
        }
      });

      await tx.batch.deleteMany({
        where: scope
      });

      await tx.trainerStudent.deleteMany({
        where: scope
      });

      await tx.membershipInvitation.deleteMany({
        where: scope
      });

      await tx.instituteMembership.updateMany({
        where: scope,
        data: { status: "REVOKED" }
      });

      for (const model of [
        "leadFollowUp",
        "leadActivity",
        "leadAssignment",
        "leadStatusHistory",
        "leadConsent"
      ]) {
        await tx[model].deleteMany({
          where: { lead: scope }
        });
      }

      await tx.lead.deleteMany({
        where: scope
      });

      await tx.leadSource.deleteMany({
        where: scope
      });

      await tx.speakingSession.deleteMany({
        where: scope
      });

      await tx.instituteReportSnapshot.deleteMany({
        where: scope
      });

      await tx.studyMaterialBookmark.deleteMany({
        where: {
          material: scope
        }
      });

      await tx.studyMaterial.deleteMany({
        where: scope
      });

      await tx.aIJob.updateMany({
        where: scope,
        data: {
          inputPayload: Prisma.DbNull,
          resultPayload: Prisma.DbNull
        }
      });

      await tx.institute.update({
        where: { id: org.id },
        data: {
          status: "SUSPENDED",
          deletedAt: new Date(),
          name: "Deleted institute " + org.id,
          slug: "deleted-" + org.id,
          code: null,
          email: null,
          phone: null,
          website: null,
          address: null,
          description: null,
          logoUrl: null,
          billingLegalName: null,
          billingEmail: null,
          billingPhone: null,
          billingAddress: null,
          billingCity: null,
          billingState: null,
          billingStateCode: null,
          billingPostalCode: null,
          gstin: null
        }
      });

      await tx.dataDeletionRequest.update({
        where: { id },
        data: {
          resultSummary: {
            instituteRetired: true,
            pendingFiles: files,
            personalAccountsPreserved: true
          }
        }
      });

    }, {
      isolationLevel: "Serializable",
      timeout: 60000
    });

  } else if (
    r.status !== "PROCESSING" ||
    r.resultSummary?.instituteRetired !== true
  ) {
    throw err("REQUEST_NOT_EXECUTABLE");
  }

  const current =
    await db.dataDeletionRequest.findUniqueOrThrow({
      where: { id }
    });

  const pending = [];

  for (const f of current.resultSummary.pendingFiles || []) {
    try {
      const status = await storage.remove(f.kind, f.key);

      if (status === "REFERENCED") {
        pending.push(f);
      }

    } catch (error) {
      pending.push(f);

      console.error(
        "[INSTITUTE STORAGE]",
        error.code || error.message
      );
    }
  }

  const summary = {
    instituteRetired: true,
    pendingFiles: pending,
    personalAccountsPreserved: true,
    financialAndAuditRecordsPreserved: true
  };

  const done = await db.dataDeletionRequest.update({
    where: { id },
    data: {
      status: pending.length
        ? "PROCESSING"
        : "COMPLETED",

      completedAt: pending.length
        ? null
        : new Date(),

      resultSummary: summary
    }
  });

  if (!pending.length && notify) {
    await publishDeletionRequestNotification({
      requestId: id,
      event: "DELETION_REQUEST_COMPLETED"
    });
  }

  return done;
}

module.exports = {
  detachUser,
  institute
};
