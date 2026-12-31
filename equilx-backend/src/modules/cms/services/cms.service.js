const {
    markingRuleSchema,
    acceptedAnswersSchema
} = require("../../results/validation/marking.validation");

const {
    validateObjectiveQuestion,
    validateGroupVisual,
    missingDiagramErrors,
    requiresReportImage,
    isDiagram
} = require("../../results/utils/objective-format");

const { objectUtil } = require("zod/v3");
const { prisma } = require("../../../config/database");
const { conversionTableSchema } = require(
  "../../results/validation/score.validation"
);

async function createBook(data) {
  return prisma.book.create({
    data: {
      title: data.title,
      bookNumber: data.bookNumber,
      publisher: data.publisher,
      category: data.category,
      isActive: data.isActive ?? true,
    },
  });
}

async function listBooks({ page, limit, search, category, isActive }) {
  const where = {
    ...(search && {
      title: {
        contains: search,
        mode: "insensitive",
      },
    }),
    ...(category && { category }),
    ...(isActive !== undefined && {
      isActive: isActive === "true",
    }),
  };

  const [items, total] = await prisma.$transaction([
    prisma.book.findMany({
      where,
      orderBy: [{ bookNumber: "asc" }, { title: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.book.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getBookById(bookId) {
  return prisma.book.findUnique({
    where: { id: bookId },
    include: {
      tests: {
        orderBy: { testNumber: "asc" },
      },
    },
  });
}

async function updateBook(bookId, data) {
  return prisma.book.update({
    where: { id: bookId },
    data,
  });
}



async function createTest(bookId, data) {
  const book = await prisma.book.findUnique({
    where: { id: bookId },
    select: {
      id: true,
      isActive: true,
    },
  });

  if (!book) {
    const error = new Error("The requested book was not found.");
    error.code = "BOOK_NOT_FOUND";
    throw error;
  }

  if (!book.isActive) {
    const error = new Error(
      "Cannot create a test under an inactive book."
    );
    error.code = "BOOK_INACTIVE";
    throw error;
  }

  return prisma.test.create({
    data: {
      bookId,
      title: data.title,
      testNumber: data.testNumber,
      category: data.category,
      testType: data.testType ?? "PRACTICE",
    },
  });
}
async function listTests(bookId, { page, limit, category, status }) {
  const book = await prisma.book.findUnique({
    where: { id: bookId },
    select: { id: true },
  });

  if (!book) {
    const error = new Error("The requested book was not found.");
    error.code = "BOOK_NOT_FOUND";
    throw error;
  }

  const where = {
    bookId,
    ...(category && { category }),
    ...(status && { status }),
  };

  const [items, total] = await prisma.$transaction([
    prisma.test.findMany({
      where,
      orderBy: [{ testNumber: "asc" }, { title: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { versions: true } },
      },
    }),
    prisma.test.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getTestById(testId) {
  return prisma.test.findUnique({
    where: { id: testId },
    include: {
      book: {
        select: {
          id: true,
          title: true,
          bookNumber: true,
          category: true,
        },
      },
      versions: {
        orderBy: { version: "desc" },
        select: {
          id: true,
          version: true,
          status: true,
          publishedAt: true,
          contentChecksum: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });
}

async function createTestVersion(testId) {
  return prisma.$transaction(async (tx) => {
    const test = await tx.test.findUnique({
      where: { id: testId },
      select: { id: true },
    });

    if (!test) {
      const error = new Error("The requested test was not found.");
      error.code = "TEST_NOT_FOUND";
      throw error;
    }

    const latestVersion = await tx.testVersion.findFirst({
      where: { testId },
      orderBy: { version: "desc" },
      select: { version: true },
    });

    const nextVersion = (latestVersion?.version ?? 0) + 1;

    return tx.testVersion.create({
      data: {
        testId,
        version: nextVersion,
        status: "DRAFT",
      },
    });
  });
}

async function updateTest(testId, data) {
  if (data.status !== undefined) {
    const error = new Error(
      "Test status cannot be changed through this endpoint. Use the dedicated lifecycle endpoints."
    );
    error.code = "TEST_STATUS_MANAGED_SEPARATELY";
    throw error;
  }

  return prisma.test.update({
    where: { id: testId },
    data,
  });
}

async function archiveTest(testId) {
  return prisma.test.update({
    where: { id: testId },
    data: {
      status: "ARCHIVED",
    },
  });
}

async function getTestVersionById(versionId) {
  return prisma.testVersion.findUnique({
    where: { id: versionId },
    include: {
      test: {
        select: {
          id: true,
          title: true,
          testNumber: true,
          category: true,
          bookId: true,
        },
      },
      modules: {
        orderBy: {
          position: "asc",
        },
        include: {
          parts: {
            orderBy: {
              position: "asc",
            },
            include: {
              groups: {
                orderBy: {
                  position: "asc",
                },
                include: {
                  questions: {
                    orderBy: {
                      position: "asc",
                    },
                    include: {
                      answerKey: true,
                    },
                  },
                },
              },
              questions: {
                orderBy: {
                  position: "asc",
                },
                include: {
                  answerKey: true,
                },
              },
            },
          },
        },
      },
      bandConversions: true,
    },
  });
}

async function listTestModulesByVersionId(versionId) {
  const version = await prisma.testVersion.findUnique({
    where: { id: versionId },
    select: { id: true },
  });

  if (!version) {
    const error = new Error("The requested test version was not found.");
    error.code = "TEST_VERSION_NOT_FOUND";
    throw error;
  }

  return prisma.testModule.findMany({
    where: { testVersionId: versionId },
    orderBy: { position: "asc" },
    include: {
      _count: {
        select: { parts: true },
      },
    },
  });
}


async function updateTestVersion(versionId, data) {
  const version = await prisma.testVersion.findUnique({
    where: { id: versionId },
    select: {
      id: true,
      status: true,
    },
  });

  if (!version) {
    const error = new Error("The requested test version was not found.");
    error.code = "TEST_VERSION_NOT_FOUND";
    throw error;
  }

  const allowedTransitions = {
    DRAFT: ["DRAFT", "IN_REVIEW"],
    IN_REVIEW: ["DRAFT", "IN_REVIEW"],
    PUBLISHED: [],
    ARCHIVED: [],
  };

  if (!allowedTransitions[version.status]?.includes(data.status)) {
    const error = new Error(
      "This test version cannot transition to the requested status."
    );
    error.code = "TEST_VERSION_INVALID_TRANSITION";
    throw error;
  }

  return prisma.testVersion.update({
    where: { id: versionId },
    data: {
      status: data.status,
    },
  });
}



async function createTestModule(data) {
  const version = await prisma.testVersion.findUnique({
    where: { id: data.testVersionId },
    select: {
      id: true,
      status: true,
    },
  });

  if (!version) {
    const error = new Error("The requested test version was not found.");
    error.code = "TEST_VERSION_NOT_FOUND";
    throw error;
  }

  if (version.status !== "DRAFT") {
    const error = new Error(
      "Modules can only be added to draft test versions."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  return prisma.testModule.create({
    data: {
      testVersionId: data.testVersionId,
      section: data.section,
      position: data.position,
      durationSeconds: data.durationSeconds,
      instructions: data.instructions,
    },
  });
}


async function getTestModuleById(moduleId) {
  return prisma.testModule.findUnique({
    where: { id: moduleId },
    include: {
      testVersion: {
        select: {
          id: true,
          version: true,
          status: true,
          testId: true,
        },
      },
      parts: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          position: true,
          instructions: true,
          audioAssetKey: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });
}

async function listTestPartsByModuleId(moduleId) {
  const module = await prisma.testModule.findUnique({
    where: { id: moduleId },
    select: { id: true },
  });

  if (!module) {
    const error = new Error("The requested test module was not found.");
    error.code = "TEST_MODULE_NOT_FOUND";
    throw error;
  }

  return prisma.testPart.findMany({
    where: { testModuleId: moduleId },
    orderBy: { position: "asc" },
    include: {
      _count: {
        select: {
          groups: true,
          questions: true,
        },
      },
    },
  });
}


async function createTestPart(data) {
  const module = await prisma.testModule.findUnique({
    where: { id: data.testModuleId },
    select: {
      id: true,
      testVersion: {
        select: {
          status: true,
        },
      },
    },
  });

  if (!module) {
    const error = new Error("The requested test module was not found.");
    error.code = "TEST_MODULE_NOT_FOUND";
    throw error;
  }

  if (module.testVersion.status !== "DRAFT") {
    const error = new Error(
      "Parts can only be added to modules in draft test versions."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  return prisma.testPart.create({
    data: {
      testModuleId: data.testModuleId,
      title: data.title,
      position: data.position,
      instructions: data.instructions,
      audioAssetKey: data.audioAssetKey,
    },
  });
}


async function getTestPartById(partId) {
  return prisma.testPart.findUnique({
    where: { id: partId },
    include: {
      testModule: {
        select: {
          id: true,
          section: true,
          testVersionId: true,
          testVersion: {
            select: {
              status: true,
              version: true,
            },
          },
        },
      },
      groups: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          position: true,
          instructions: true,
        },
      },
      questions: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          questionNumber: true,
          questionType: true,
          position: true,
          marks: true,
          questionGroupId: true,
        },
      },
    },
  });
}


async function updateTestPart(partId, data) {
  const part = await prisma.testPart.findUnique({
    where: { id: partId },
    select: {
      id: true,
      testModule: {
        select: {
          testVersion: {
            select: {
              status: true,
            },
          },
        },
      },
    },
  });

  if (!part) {
    const error = new Error("The requested test part was not found.");
    error.code = "TEST_PART_NOT_FOUND";
    throw error;
  }

  if (part.testModule.testVersion.status !== "DRAFT") {
    const error = new Error(
      "Only parts in draft test versions can be updated."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  return prisma.testPart.update({
    where: { id: partId },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.position !== undefined && { position: data.position }),
      ...(data.instructions !== undefined && {
        instructions: data.instructions,
      }),
      ...(data.audioAssetKey !== undefined && {
        audioAssetKey: data.audioAssetKey,
      }),
    },
  });
}


async function createQuestionGroup(data) {
  const part = await prisma.testPart.findUnique({
    where: { id: data.testPartId },
    select: {
      id: true,
      testModule: {
        select: {
          testVersion: {
            select: {
              status: true,
            },
          },
        },
      },
    },
  });

  if (!part) {
    const error = new Error("The requested test part was not found.");
    error.code = "TEST_PART_NOT_FOUND";
    throw error;
  }

  if (part.testModule.testVersion.status !== "DRAFT") {
    const error = new Error(
      "Question groups can only be added to draft test versions."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  return prisma.questionGroup.create({
    data: {
      testPartId: data.testPartId,
      title: data.title,
      instructions: data.instructions,
      passage: data.passage,
      position: data.position,
    },
  });
}


async function getQuestionGroupById(groupId) {
  return prisma.questionGroup.findUnique({
    where: { id: groupId },
    include: {
      testPart: {
        select: {
          id: true,
          title: true,
          testModule: {
            select: {
              section: true,
              testVersion: {
                select: {
                  id: true,
                  version: true,
                  status: true,
                },
              },
            },
          },
        },
      },
      questions: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          questionNumber: true,
          questionType: true,
          position: true,
          marks: true,
        },
      },
    },
  });
}


async function listQuestionGroupsByPartId(partId) {
  const part = await prisma.testPart.findUnique({
    where: { id: partId },
    select: { id: true },
  });

  if (!part) {
    const error = new Error("The requested test part was not found.");
    error.code = "TEST_PART_NOT_FOUND";
    throw error;
  }

  return prisma.questionGroup.findMany({
    where: { testPartId: partId },
    orderBy: { position: "asc" },
    include: {
      _count: {
        select: { questions: true },
      },
    },
  });
}


async function updateQuestionGroup(groupId, data) {
  const group = await prisma.questionGroup.findUnique({
    where: { id: groupId },
    select: {
      id: true,
      testPart: {
        select: {
          testModule: {
            select: {
              testVersion: {
                select: {
                  status: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!group) {
    const error = new Error("The requested question group was not found.");
    error.code = "QUESTION_GROUP_NOT_FOUND";
    throw error;
  }

  if (group.testPart.testModule.testVersion.status !== "DRAFT") {
    const error = new Error(
      "Only question groups in draft test versions can be updated."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  return prisma.questionGroup.update({
    where: { id: groupId },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.instructions !== undefined && {
        instructions: data.instructions,
      }),
      ...(data.passage !== undefined && { passage: data.passage }),
      ...(data.position !== undefined && { position: data.position }),
    },
  });
}



async function createQuestion(data) {
  const part = await prisma.testPart.findUnique({
    where: { id: data.testPartId },
    select: {
      id: true,
      testModule: {
        select: {
          testVersion: {
            select: {
              status: true,
            },
          },
        },
      },
    },
  });

  if (!part) {
    const error = new Error("The requested test part was not found.");
    error.code = "TEST_PART_NOT_FOUND";
    throw error;
  }

  if (part.testModule.testVersion.status !== "DRAFT") {
    const error = new Error(
      "Questions can only be added to draft test versions."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  if (data.questionGroupId) {
    const group = await prisma.questionGroup.findUnique({
      where: { id: data.questionGroupId },
      select: { testPartId: true },
    });

    if (!group) {
      const error = new Error("The requested question group was not found.");
      error.code = "QUESTION_GROUP_NOT_FOUND";
      throw error;
    }

    if (group.testPartId !== data.testPartId) {
      const error = new Error(
        "The question group must belong to the same test part."
      );
      error.code = "QUESTION_GROUP_PART_MISMATCH";
      throw error;
    }
  }

  return prisma.question.create({
    data: {
      testPartId: data.testPartId,
      questionGroupId: data.questionGroupId ?? null,
      questionNumber: data.questionNumber,
      questionType: data.questionType,
      content: data.content,
      marks: data.marks ?? 1,
      position: data.position,
    },
  });
}



async function getQuestionById(questionId) {
  return prisma.question.findUnique({
    where: { id: questionId },
    select: {
      id: true,
      testPartId: true,
      questionGroupId: true,
      questionNumber: true,
      questionType: true,
      content: true,
      marks: true,
      position: true,
      createdAt: true,
      updatedAt: true,
      testPart: {
        select: {
          id: true,
          title: true,
          testModule: {
            select: {
              section: true,
              testVersion: {
                select: {
                  id: true,
                  version: true,
                  status: true,
                },
              },
            },
          },
        },
      },
      questionGroup: {
        select: {
          id: true,
          title: true,
          position: true,
        },
      },
    },
  });
}

async function listQuestionsByPartId(partId) {
  const part = await prisma.testPart.findUnique({
    where: { id: partId },
    select: { id: true },
  });

  if (!part) {
    const error = new Error("The requested test part was not found.");
    error.code = "TEST_PART_NOT_FOUND";
    throw error;
  }

  return prisma.question.findMany({
    where: { testPartId: partId },
    orderBy: [
      { position: "asc" },
      { questionNumber: "asc" },
    ],
    include: {
      answerKey: true,
      questionGroup: {
        select: {
          id: true,
          title: true,
          position: true,
        },
      },
    },
  });
}



async function updateQuestion(questionId, data) {
  const question = await prisma.question.findUnique({
    where: { id: questionId },
    select: {
  id: true,
  testPartId: true,
  questionType: true,
  content: true,
  testPart: {
        select: {
          testModule: {
            select: {
              testVersion: {
                select: {
                  status: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!question) {
    const error = new Error("The requested question was not found.");
    error.code = "QUESTION_NOT_FOUND";
    throw error;
  }

  if (question.testPart.testModule.testVersion.status !== "DRAFT") {
    const error = new Error(
      "Only questions in draft test versions can be updated."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

    // Validate the effective Writing question content.
  const effectiveQuestionType =
    data.questionType !== undefined
      ? data.questionType
      : question.questionType;

  const effectiveContent =
    data.content !== undefined
      ? data.content
      : question.content;

  const writingQuestionTypes = new Set([
    "REPORT",
    "LETTER",
    "ESSAY",
  ]);

  if (writingQuestionTypes.has(effectiveQuestionType)) {
    const hasValidContent =
      effectiveContent !== null &&
      typeof effectiveContent === "object" &&
      !Array.isArray(effectiveContent) &&
      [
        effectiveContent.task,
        effectiveContent.text,
        effectiveContent.prompt,
        effectiveContent.question,
      ].some(
        (value) =>
          typeof value === "string" &&
          value.trim().length > 0
      );

    if (!hasValidContent) {
      const error = new Error(
        "Writing question must contain a non-empty task, text, prompt, or question."
      );

      error.code = "INVALID_WRITING_QUESTION_CONTENT";
      throw error;
    }
  }

  if (data.questionGroupId) {
    const group = await prisma.questionGroup.findUnique({
      where: { id: data.questionGroupId },
      select: { testPartId: true },
    });

    if (!group) {
      const error = new Error("The requested question group was not found.");
      error.code = "QUESTION_GROUP_NOT_FOUND";
      throw error;
    }

    if (group.testPartId !== question.testPartId) {
      const error = new Error(
        "The question group must belong to the same test part."
      );
      error.code = "QUESTION_GROUP_PART_MISMATCH";
      throw error;
    }
  }

  return prisma.question.update({
    where: { id: questionId },
    data: {
      ...(data.questionGroupId !== undefined && {
        questionGroupId: data.questionGroupId,
      }),
      ...(data.questionNumber !== undefined && {
        questionNumber: data.questionNumber,
      }),
      ...(data.questionType !== undefined && {
        questionType: data.questionType,
      }),
      ...(data.content !== undefined && { content: data.content }),
      ...(data.marks !== undefined && { marks: data.marks }),
      ...(data.position !== undefined && { position: data.position }),
    },
  });
}


async function createAnswerKey(data) {
  const question = await prisma.question.findUnique({
    where: { id: data.questionId },
    select: {
      id: true,
      testPart: {
        select: {
          testModule: {
            select: {
              testVersion: {
                select: {
                  status: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!question) {
    const error = new Error("The requested question was not found.");
    error.code = "QUESTION_NOT_FOUND";
    throw error;
  }

  const versionStatus =
    question.testPart.testModule.testVersion.status;

  if (versionStatus !== "DRAFT") {
    const error = new Error(
      "Answer keys can only be created for draft test versions."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  return prisma.answerKey.create({
    data: {
      questionId: data.questionId,
      acceptedAnswers: data.acceptedAnswers,
      ...(data.explanation !== undefined && {
        explanation: data.explanation,
      }),
      ...(data.markingRules !== undefined && {
        markingRules: data.markingRules,
      }),
    },
  });
}


async function getAnswerKeyById(answerKeyId) {
  return prisma.answerKey.findUnique({
    where: { id: answerKeyId },
    include: {
      question: {
        select: {
          id: true,
          questionNumber: true,
          questionType: true,
          testPartId: true,
        },
      },
    },
  });
}

async function getAnswerKeyByQuestionId(questionId) {
  const question = await prisma.question.findUnique({
    where: { id: questionId },
    select: {
      id: true,
      answerKey: true,
    },
  });

  if (!question) {
    const error = new Error("The requested question was not found.");
    error.code = "QUESTION_NOT_FOUND";
    throw error;
  }

  if (!question.answerKey) {
    const error = new Error("No answer key exists for this question.");
    error.code = "ANSWER_KEY_NOT_FOUND";
    throw error;
  }

  return question.answerKey;
}




async function updateAnswerKey(answerKeyId, data) {
  const answerKey = await prisma.answerKey.findUnique({
    where: { id: answerKeyId },
    select: {
      id: true,
      question: {
        select: {
          testPart: {
            select: {
              testModule: {
                select: {
                  testVersion: {
                    select: {
                      status: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!answerKey) {
    const error = new Error("The requested answer key was not found.");
    error.code = "ANSWER_KEY_NOT_FOUND";
    throw error;
  }

  const status =
    answerKey.question.testPart.testModule.testVersion.status;

  if (status !== "DRAFT") {
    const error = new Error(
      "Only answer keys in draft test versions can be updated."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  return prisma.answerKey.update({
    where: { id: answerKeyId },
    data: {
      ...(data.acceptedAnswers !== undefined && {
        acceptedAnswers: data.acceptedAnswers,
      }),
      ...(data.explanation !== undefined && {
        explanation: data.explanation,
      }),
      ...(data.markingRules !== undefined && {
        markingRules: data.markingRules,
      }),
    },
  });
}


async function createBandConversion(data) {
  const testVersion = await prisma.testVersion.findUnique({
    where: { id: data.testVersionId },
    select: { id: true, status: true },
  });

  if (!testVersion) {
    const error = new Error(
      "The requested test version was not found."
    );
    error.code = "TEST_VERSION_NOT_FOUND";
    throw error;
  }

  if (testVersion.status !== "DRAFT") {
    const error = new Error(
      "Band conversions can only be added to draft test versions."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  // Validate supported objective sections.
  if (!["LISTENING", "READING"].includes(data.section)) {
    const error = new Error(
      "Band conversions are only supported for Listening and Reading."
    );
    error.code = "INVALID_BAND_CONVERSION_SECTION";
    throw error;
  }

  // Validate conversion table section.
  if (data.conversionTable.section !== data.section) {
    const error = new Error(
      "Conversion table section must match the selected section."
    );
    error.code = "BAND_CONVERSION_SECTION_MISMATCH";
    throw error;
  }

  // Find the selected test module.
  const testModule = await prisma.testModule.findFirst({
    where: {
      testVersionId: data.testVersionId,
      section: data.section,
    },
    select: {
      id: true,
    },
  });

  if (!testModule) {
    const error = new Error(
      `${data.section} module was not found in this test version.`
    );
    error.code = "BAND_CONVERSION_MODULE_NOT_FOUND";
    throw error;
  }

  // Find all parts belonging to the selected module.
  const testParts = await prisma.testPart.findMany({
    where: {
      testModuleId: testModule.id,
    },
    select: {
      id: true,
    },
  });

  // Count actual questions in the database.
  const markTotal = await prisma.question.aggregate({
    _sum: { marks: true },
    where: {
      testPartId: {
        in: testParts.map((part) => part.id),
      },
    },
  });

  const actualQuestionCount = Number(
    markTotal._sum.marks ?? 0
  );

  if (actualQuestionCount === 0) {
    const error = new Error(
      `Add questions to the ${data.section} module before creating a band conversion.`
    );
    error.code = "BAND_CONVERSION_NO_QUESTIONS";
    throw error;
  }

  // Ensure conversion table matches actual question count.
  if (
    data.conversionTable.totalQuestions !== actualQuestionCount
  ) {
    const error = new Error(
      `${data.section} contains ${actualQuestionCount} questions, but the conversion table specifies ${data.conversionTable.totalQuestions}.`
    );
    error.code = "BAND_CONVERSION_QUESTION_COUNT_MISMATCH";
    throw error;
  }

  // Create validated band conversion.
  return prisma.bandConversionVersion.create({
    data: {
      testVersionId: data.testVersionId,
      section: data.section,
      version: data.version,
      conversionTable: data.conversionTable,
    },
  });
}






async function getBandConversionById(conversionId) {
  return prisma.bandConversionVersion.findUnique({
    where: { id: conversionId },
    include: {
      testVersion: {
        select: {
          id: true,
          version: true,
          status: true,
          test: {
            select: {
              id: true,
              title: true,
              category: true,
            },
          },
        },
      },
    },
  });
}

async function listBandConversionsByVersionId(versionId) {
  const testVersion = await prisma.testVersion.findUnique({
    where: { id: versionId },
    select: { id: true },
  });

  if (!testVersion) {
    const error = new Error("The requested test version was not found.");
    error.code = "TEST_VERSION_NOT_FOUND";
    throw error;
  }

  return prisma.bandConversionVersion.findMany({
    where: { testVersionId: versionId },
    orderBy: [
      { section: "asc" },
      { version: "desc" },
    ],
  });
}



async function updateTestModule(moduleId, data) {
  const testModule = await prisma.testModule.findUnique({
    where: { id: moduleId },
    select: {
      id: true,
      testVersion: {
        select: {
          status: true,
        },
      },
    },
  });

  if (!testModule) {
    const error = new Error("The requested test module was not found.");
    error.code = "TEST_MODULE_NOT_FOUND";
    throw error;
  }

  if (testModule.testVersion.status !== "DRAFT") {
    const error = new Error(
      "Only modules in draft test versions can be updated."
    );
    error.code = "TEST_VERSION_NOT_EDITABLE";
    throw error;
  }

  return prisma.testModule.update({
    where: { id: moduleId },
    data: {
      ...(data.position !== undefined && {
        position: data.position,
      }),
      ...(data.durationSeconds !== undefined && {
        durationSeconds: data.durationSeconds,
      }),
      ...(data.instructions !== undefined && {
        instructions: data.instructions,
      }),
    },
  });
}

async function bulkImportTest(data) {
  return prisma.$transaction(
    async (tx) => {
      const testVersion = await tx.testVersion.findUnique({
        where: { id: data.testVersionId },
        select: { id: true, status: true },
      });

      if (!testVersion) {
        const error = new Error("The requested test version was not found.");
        error.code = "TEST_VERSION_NOT_FOUND";
        throw error;
      }

      if (testVersion.status !== "DRAFT") {
        const error = new Error(
          "Content can only be imported into draft test versions."
        );
        error.code = "TEST_VERSION_NOT_EDITABLE";
        throw error;
      }

      const existingModules = await tx.testModule.findMany({
        where: {
          testVersionId: testVersion.id,
        },
        select: {
          section: true,
          position: true,
        },
      });

      const usedSections = new Set(
        existingModules.map((module) => module.section)
      );

      const usedPositions = new Set(
        existingModules.map((module) => module.position)
      );

      for (const moduleData of data.modules) {
        if (usedSections.has(moduleData.section)) {
          const error = new Error(
            `${moduleData.section} module already exists in this test version.`
          );

          error.code = "BULK_IMPORT_SECTION_CONFLICT";
          throw error;
        }

        if (usedPositions.has(moduleData.position)) {
          const error = new Error(
            `Module position ${moduleData.position} is already occupied.`
          );

          error.code = "BULK_IMPORT_POSITION_CONFLICT";
          throw error;
        }

        usedSections.add(moduleData.section);
        usedPositions.add(moduleData.position);
      }

      let importedQuestions = 0;

      for (const moduleData of data.modules) {
        const testModule = await tx.testModule.create({
          data: {
            testVersionId: testVersion.id,
            section: moduleData.section,
            position: moduleData.position,
            durationSeconds: moduleData.durationSeconds,
            ...(moduleData.instructions != null && {
              instructions: moduleData.instructions,
            }),
          },
        });

        for (const partData of moduleData.parts) {
          const testPart = await tx.testPart.create({
            data: {
              testModuleId: testModule.id,
              title: partData.title,
              position: partData.position,
              ...(partData.instructions != null && {
                instructions: partData.instructions,
              }),
              ...(partData.audioAssetKey != null && {
                audioAssetKey: partData.audioAssetKey,
              }),
            },
          });

          for (const groupData of partData.groups) {
            const questionGroup = await tx.questionGroup.create({
              data: {
                testPartId: testPart.id,
                title: groupData.title ?? null,
                position: groupData.position,
                ...(groupData.instructions != null && {
                  instructions: groupData.instructions,
                }),
                ...(groupData.passage != null && {
                  passage: groupData.passage,
                }),
              },
            });

            for (const questionData of groupData.questions) {
              await tx.question.create({
                data: {
                  testPartId: testPart.id,
                  questionGroupId: questionGroup.id,
                  questionNumber: questionData.questionNumber,
                  questionType: questionData.questionType,
                  content: questionData.content,
                  marks: questionData.marks ?? 1,
                  position: questionData.position,

                  ...(questionData.answerKey != null && {
                    answerKey: {
                      create: {
                        acceptedAnswers:
                          questionData.answerKey.acceptedAnswers,

                        ...(questionData.answerKey.explanation != null && {
                          explanation: questionData.answerKey.explanation,
                        }),

                        ...(questionData.answerKey.markingRules != null && {
                          markingRules: questionData.answerKey.markingRules,
                        }),
                      },
                    },
                  }),
                },
              });


              importedQuestions += 1;
            }
          }
        }
      }

      return {
        testVersionId: testVersion.id,
        importedModules: data.modules.length,
        importedQuestions,
      };
    },
    {
      maxWait: 5000,
      timeout: 20000,
    }
  );
}



async function validateTestVersion(versionId, db = prisma) {
  const version = await db.testVersion.findUnique({
    where: { id: versionId },
    include: {
      test: {
        select: {
          id: true,
          title: true,
          category: true,
          testNumber: true,
          testType: true,
        },
      },
      modules: {
        include: {
          parts: {
            include: {
              groups: {
                include: {
                  questions: {
                    include: {
                      answerKey: true,
                    },
                  },
                },
              },
              questions: {
                include: {
                  answerKey: true,
                },
              },
            },
          },
        },
      },
      bandConversions: true,
    },
  });

  if (!version) {
    const error = new Error("The requested test version was not found.");
    error.code = "TEST_VERSION_NOT_FOUND";
    throw error;
  }

  const errors = [];
  const warnings = [];

  if (!["DRAFT", "IN_REVIEW"].includes(version.status)) {
    errors.push({
      code: "TEST_VERSION_NOT_VALIDATABLE",
      message: "Only draft or in-review versions can be validated.",
    });
  }

  const requiredSections = [
    "LISTENING",
    "READING",
    "WRITING",
    "SPEAKING",
  ];

  const moduleSections = version.modules.map(
    (module) => module.section
  );

  for (const section of requiredSections) {
    if (!moduleSections.includes(section)) {
      errors.push({
        code: "MISSING_SECTION",
        message: `The ${section} section is missing.`,
      });
    }
  }

  const objectivelyScoredTypes = new Set([
    "MULTIPLE_CHOICE",
    "MULTIPLE_SELECT",
    "TRUE_FALSE_NOT_GIVEN",
    "YES_NO_NOT_GIVEN",
    "SHORT_ANSWER",
    "SENTENCE_COMPLETION",
    "SUMMARY_COMPLETION",
    "NOTE_COMPLETION",
    "FORM_COMPLETION",
    "TABLE_COMPLETION",
    "MATCHING",
    "MATCHING_HEADINGS",
    "MATCHING_INFORMATION",
    "MATCHING_FEATURES",
    "MAP_LABELING",
    "DIAGRAM_LABELING",
    "FLOW_CHART_COMPLETION",
    "GAP_FILL",
  ]);

  // ======================================================
  // BAND CONVERSION PUBLICATION VALIDATION
  // ======================================================

  for (const section of ["LISTENING", "READING"]) {
    const sectionModules = version.modules.filter(
      (module) => module.section === section
    );

    if (sectionModules.length === 0) {
      continue;
    }

    // Count unique questions to avoid counting grouped
    // questions twice.
    const questionIds = new Map();

    for (const module of sectionModules) {
      for (const part of module.parts) {
        for (const question of part.questions) {
          questionIds.set(question.id, question);
        }

        for (const group of part.groups) {
          for (const question of group.questions) {
            questionIds.set(question.id, question);
          }
        }
      }
    }

    const actualQuestionCount = [...questionIds.values()]
      .reduce((sum, q) => sum + Number(q.marks), 0);

    if (
      version.test.testType === "MOCK" &&
      [...questionIds.values()].some(
        q =>
          q.content?.formatVersion === 1 ||
          q.questionType === "MULTIPLE_SELECT"
      )
    ) {
      const slots = [...questionIds.values()].flatMap(q => {
        const width =
          q.questionType === "MULTIPLE_SELECT" &&
          [2,3].includes(Number(q.marks))
            ? Number(q.marks)
            : 1;

        return Array.from(
          {length: width},
          (_, i) => q.questionNumber + i
        );
      });

      if (
        slots.length !== 40 ||
        new Set(slots).size !== 40 ||
        slots.some(n => n < 1 || n > 40)
      ) {
        errors.push({
          code: "INVALID_MOCK_NUMBERING",
          message: section + " must cover questions 1-40 exactly once."
        });
      }
    }

    // Select the latest conversion version.
    const latestConversion = version.bandConversions
      .filter((conversion) => conversion.section === section)
      .sort((a, b) => b.version - a.version)[0];

    if (!latestConversion) {
      errors.push({
        code: "MISSING_BAND_CONVERSION",
        message: `${section} band conversion is missing.`,
      });

      continue;
    }

    // Validate conversion JSON using the scoring schema.
    const parsedConversion = conversionTableSchema.safeParse(
      latestConversion.conversionTable
    );

    if (!parsedConversion.success) {
      errors.push({
        code: "INVALID_BAND_CONVERSION",
        message: `${section} band conversion has an invalid structure.`,
        details: parsedConversion.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });

      continue;
    }

    const conversionTable = parsedConversion.data;

    // Validate selected section.
    if (conversionTable.section !== section) {
      errors.push({
        code: "BAND_CONVERSION_SECTION_MISMATCH",
        message: `${section} band conversion contains an incorrect section.`,
      });
    }

    // Validate actual question count.
    if (actualQuestionCount === 0) {
      errors.push({
        code: "BAND_CONVERSION_NO_QUESTIONS",
        message: `${section} has no questions.`,
      });
    } else if (
      conversionTable.totalQuestions !== actualQuestionCount
    ) {
      errors.push({
        code: "BAND_CONVERSION_QUESTION_COUNT_MISMATCH",
        message:
          `${section} contains ${actualQuestionCount} questions, ` +
          `but the band conversion specifies ` +
          `${conversionTable.totalQuestions}.`,
      });
    }
  }
  let questionCount = 0;

  for (const module of version.modules) {
    if (module.parts.length === 0) {
      errors.push({
        code: "MODULE_WITHOUT_PARTS",
        message: `${module.section} has no parts.`,
      });
    }

    if (
      !Number.isInteger(module.durationSeconds) ||
      module.durationSeconds <= 0
    ) {
      errors.push({
        code: "INVALID_MODULE_DURATION",
        message: `${module.section} has an invalid duration.`,
      });
    }

    if (
      module.section === "LISTENING" &&
      module.parts.some((part) => !part.audioAssetKey)
    ) {
      warnings.push({
        code: "MISSING_AUDIO_ASSET_KEY",
        message: "One or more Listening parts have no audio asset key.",
      });
    }

    for (const part of module.parts) {
      if (part.groups.length === 0 && part.questions.length === 0) {
        errors.push({
          code: "EMPTY_TEST_PART",
          message: `Part "${part.title}" has no questions or question groups.`,
        });
      }

      if (
        module.section === "READING" &&
        part.groups.some(
          (group) =>
            !group.passage ||
            Object.keys(group.passage).length === 0
        )
      ) {
        errors.push({
          code: "MISSING_READING_PASSAGE",
          message: `Part "${part.title}" has a group without passage content.`,
        });
      }

      const questions = Array.from(
        new Map(
          [
            ...part.questions,
            ...part.groups.flatMap((group) => group.questions),
          ].map((question) => [question.id, question])
        ).values()
      );

      if (["LISTENING", "READING"].includes(module.section)) {

        errors.push(...missingDiagramErrors(module.section, part, questions));

        for (const group of part.groups) {
          for (const message of validateGroupVisual(group)) {
            errors.push({
              code: "INVALID_GROUP_VISUAL",
              message: (group.title || "Question group") + ": " + message
            });
          }
        }

        if (questions.some(q => q.questionType === "MULTIPLE_SELECT")) {
          const occupied = new Set();

          for (const q of questions) {
            const width =
              q.questionType === "MULTIPLE_SELECT" &&
              [2,3].includes(Number(q.marks))
                ? Number(q.marks)
                : 1;

            for (
              let n = q.questionNumber;
              n < q.questionNumber + width;
              n++
            ) {
              if (occupied.has(n)) {
                errors.push({
                  code: "OVERLAPPING_QUESTION_RANGE",
                  message: "Overlapping question number " + n
                });
              }

              occupied.add(n);
            }
          }
        }
      }

      for (const question of questions) {
        questionCount += 1;

        if (["LISTENING", "READING"].includes(module.section)) {

          const group = part.groups.find(
            g => g.id === question.questionGroupId
          );

          if (
            (
              question.content?.formatVersion === 1 ||
              question.questionType === "MULTIPLE_SELECT"
            ) &&
            question.answerKey &&
            (
              !markingRuleSchema.safeParse(
                question.answerKey.markingRules
              ).success ||
              !acceptedAnswersSchema.safeParse(
                question.answerKey.acceptedAnswers
              ).success
            )
          ) {
            errors.push({
              code: "INVALID_MARKING_RULE",
              message: "Question " + question.questionNumber +
                " has an invalid answer key."
            });
          }

          for (const message of validateObjectiveQuestion(
            question, group
          )) {
            errors.push({
              code: "INVALID_OBJECTIVE_FORMAT",
              message: "Question " + question.questionNumber +
                ": " + message
            });
          }
        }

        if (
          !question.content ||
          Object.keys(question.content).length === 0
        ) {
          errors.push({
            code: "EMPTY_QUESTION_CONTENT",
            message: `Question ${question.questionNumber} has empty content.`,
          });
        }
        // Validate Writing question content before publishing.
        if (module.section === "WRITING") {
          const validWritingTypes = [
            "REPORT",
            "LETTER",
            "ESSAY",
          ];

          if (!validWritingTypes.includes(question.questionType)) {
            errors.push({
              code: "INVALID_WRITING_QUESTION_TYPE",
              message: `Writing question ${question.questionNumber} has an invalid question type.`,
            });
          }

          const content = question.content;

          const hasValidWritingContent =
            content !== null &&
            typeof content === "object" &&
            !Array.isArray(content) &&
            [
              content.task,
              content.text,
              content.prompt,
              content.question,
            ].some(
              (value) =>
                typeof value === "string" &&
                value.trim().length > 0
            );

          if (content?.diagramImage && !isDiagram(content.diagramImage)) {
            errors.push({
              code: "INVALID_WRITING_VISUAL",
              message: "Writing question has an invalid diagram image."
            });
          }

          if (requiresReportImage(question) && !isDiagram(content?.diagramImage)) {
            errors.push({
              code: "MISSING_WRITING_VISUAL",
              message: "WRITING Task " + part.position + " / Q" +
                question.questionNumber +
                ": Attach the chart, table, map or diagram for this report."
            });
          }

          if (!hasValidWritingContent) {
            errors.push({
              code: "INVALID_WRITING_QUESTION_CONTENT",
              message: `Writing question ${question.questionNumber} must contain a non-empty task, text, prompt, or question.`,
            });
          }
        }

        if (
          ["LISTENING", "READING"].includes(module.section) &&
          objectivelyScoredTypes.has(question.questionType) &&
          !question.answerKey
        ) {
          errors.push({
            code: "MISSING_ANSWER_KEY",
            message: `Question ${question.questionNumber} requires an answer key.`,
          });
        }

      }
    }
  }

  if (questionCount === 0) {
    errors.push({
      code: "NO_QUESTIONS",
      message: "The test version contains no questions.",
    });
  }

  

  return {
    testVersionId: version.id,
    testTitle: version.test.title,
    testNumber: version.test.testNumber,
    status: version.status,
    valid: errors.length === 0,
    testType: version.test.testType,
    summary: {
      modules: version.modules.length,
      questions: questionCount,
      errors: errors.length,
      warnings: warnings.length,
    },
    errors,
    warnings,
  };
}


async function publishTestVersion(versionId) {
  return prisma.$transaction(
    async (tx) => {
      const version = await tx.testVersion.findUnique({
        where: { id: versionId },
        select: {
          id: true,
          testId: true,
          status: true,
        },
      });

      if (!version) {
        const error = new Error(
          "The requested test version was not found."
        );
        error.code = "TEST_VERSION_NOT_FOUND";
        throw error;
      }

      if (
        version.status !== "DRAFT" &&
        version.status !== "IN_REVIEW"
      ) {
        const error = new Error(
          "Only draft or in-review versions can be published."
        );
        error.code = "TEST_VERSION_NOT_EDITABLE";
        throw error;
      }

      const validation = await validateTestVersion(
        versionId,
        tx
      );

      if (!validation.valid) {
        const error = new Error(
          "The test version failed publication validation."
        );
        error.code = "TEST_VERSION_VALIDATION_FAILED";
        error.details = validation;
        error.statusCode = 409;
        throw error;
      }

      const publishedVersion = await tx.testVersion.update({
        where: {
          id: versionId,
        },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
        },
      });

      await tx.test.updateMany({
        where: {
          id: version.testId,
          status: "DRAFT",
        },
        data: {
          status: "PUBLISHED",
        },
      });

      return publishedVersion;
    },
    {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 20000,
    }
  );
}

   
 
async function deleteTestVersion(versionId) {
  return prisma.$transaction(async (tx) => {
    const version = await tx.testVersion.findUnique({
      where: { id: versionId },
      select: {
        id: true,
        status: true,
        _count: {
          select: {
            attempts: true,
            assignmentContents: true,
          },
        },
      },
    });

    if (!version) {
      const error = new Error("The requested test version was not found.");
      error.code = "TEST_VERSION_NOT_FOUND";
      throw error;
    }

    if (version.status !== "DRAFT") {
      const error = new Error("Only draft test versions can be deleted.");
      error.code = "TEST_VERSION_NOT_DRAFT";
      throw error;
    }

    if (
      version._count.attempts > 0 ||
      version._count.assignmentContents > 0
    ) {
      const error = new Error(
        "This test version cannot be deleted because it is referenced by attempts or assignments."
      );
      error.code = "TEST_VERSION_IN_USE";
      throw error;
    }

    // Find all modules belonging to this version.
    const modules = await tx.testModule.findMany({
      where: { testVersionId: versionId },
      select: { id: true },
    });

    const moduleIds = modules.map((module) => module.id);

    // Find all parts belonging to these modules.
    const parts = await tx.testPart.findMany({
      where: { testModuleId: { in: moduleIds } },
      select: { id: true },
    });

    const partIds = parts.map((part) => part.id);

    // Find all question groups belonging to these parts.
    const groups = await tx.questionGroup.findMany({
      where: { testPartId: { in: partIds } },
      select: { id: true },
    });

    const groupIds = groups.map((group) => group.id);

    // Find all questions belonging to these parts.
    const questions = await tx.question.findMany({
      where: { testPartId: { in: partIds } },
      select: { id: true },
    });

    const questionIds = questions.map((question) => question.id);

    // Delete answer keys before deleting their questions.
    await tx.answerKey.deleteMany({
      where: { questionId: { in: questionIds } },
    });

    // Delete questions before groups and parts.
    await tx.question.deleteMany({
      where: { id: { in: questionIds } },
    });

    // Delete question groups.
    await tx.questionGroup.deleteMany({
      where: { id: { in: groupIds } },
    });

    // Delete test parts.
    await tx.testPart.deleteMany({
      where: { id: { in: partIds } },
    });

    // Delete band conversions and modules.
    await tx.bandConversionVersion.deleteMany({
      where: { testVersionId: versionId },
    });

    await tx.testModule.deleteMany({
      where: { id: { in: moduleIds } },
    });

    // Finally, delete the test version.
    await tx.testVersion.delete({
      where: { id: versionId },
    });

    return {
      id: versionId,
      deleted: true,
    };
  });
}


async function deleteTestModule(moduleId) {
  return prisma.$transaction(async (tx) => {
    const module = await tx.testModule.findUnique({
      where: { id: moduleId },
      select: {
        id: true,
        testVersion: {
          select: {
            status: true,
          },
        },
        _count: {
          select: {
            attempts: true,
            assignmentContents: true,
          },
        },
      },
    });

    if (!module) {
      const error = new Error("The requested test module was not found.");
      error.code = "TEST_MODULE_NOT_FOUND";
      throw error;
    }

    if (module.testVersion.status !== "DRAFT") {
      const error = new Error("Only modules in draft test versions can be deleted.");
      error.code = "TEST_VERSION_NOT_DRAFT";
      throw error;
    }

    if (
      module._count.attempts > 0 ||
      module._count.assignmentContents > 0
    ) {
      const error = new Error(
        "This module cannot be deleted because it is referenced by attempts or assignments."
      );
      error.code = "TEST_MODULE_IN_USE";
      throw error;
    }

    const parts = await tx.testPart.findMany({
      where: { testModuleId: moduleId },
      select: { id: true },
    });

    const partIds = parts.map((part) => part.id);

    const groups = await tx.questionGroup.findMany({
      where: { testPartId: { in: partIds } },
      select: { id: true },
    });

    const groupIds = groups.map((group) => group.id);

    const questions = await tx.question.findMany({
      where: { testPartId: { in: partIds } },
      select: { id: true },
    });

    const questionIds = questions.map((question) => question.id);

    await tx.answerKey.deleteMany({
      where: { questionId: { in: questionIds } },
    });

    await tx.question.deleteMany({
      where: { id: { in: questionIds } },
    });

    await tx.questionGroup.deleteMany({
      where: { id: { in: groupIds } },
    });

    await tx.testPart.deleteMany({
      where: { id: { in: partIds } },
    });

    await tx.testModule.delete({
      where: { id: moduleId },
    });

    return {
      id: moduleId,
      deleted: true,
    };
  });
}


async function deleteTestPart(partId) {
  return prisma.$transaction(async (tx) => {
    const part = await tx.testPart.findUnique({
      where: { id: partId },
      select: {
        id: true,
        testModule: {
          select: {
            testVersion: {
              select: {
                status: true,
              },
            },
          },
        },
        _count: {
          select: {
            attempts: true,
          },
        },
      },
    });

    if (!part) {
      const error = new Error("The requested test part was not found.");
      error.code = "TEST_PART_NOT_FOUND";
      throw error;
    }

    if (part.testModule.testVersion.status !== "DRAFT") {
      const error = new Error(
        "Only parts in draft test versions can be deleted."
      );
      error.code = "TEST_VERSION_NOT_DRAFT";
      throw error;
    }

    if (part._count.attempts > 0) {
      const error = new Error(
        "This part cannot be deleted because it is referenced by attempts."
      );
      error.code = "TEST_PART_IN_USE";
      throw error;
    }

    const groups = await tx.questionGroup.findMany({
      where: { testPartId: partId },
      select: { id: true },
    });

    const groupIds = groups.map((group) => group.id);

    const questions = await tx.question.findMany({
      where: { testPartId: partId },
      select: { id: true },
    });

    const questionIds = questions.map((question) => question.id);

    await tx.answerKey.deleteMany({
      where: { questionId: { in: questionIds } },
    });

    await tx.question.deleteMany({
      where: { id: { in: questionIds } },
    });

    await tx.questionGroup.deleteMany({
      where: { id: { in: groupIds } },
    });

    await tx.testPart.delete({
      where: { id: partId },
    });

    return {
      id: partId,
      deleted: true,
    };
  });
}


async function deleteQuestionGroup(groupId) {
  return prisma.$transaction(async (tx) => {
    const group = await tx.questionGroup.findUnique({
      where: { id: groupId },
      select: {
        id: true,
        testPart: {
          select: {
            testModule: {
              select: {
                testVersion: {
                  select: {
                    status: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!group) {
      const error = new Error("The requested question group was not found.");
      error.code = "QUESTION_GROUP_NOT_FOUND";
      throw error;
    }

    if (group.testPart.testModule.testVersion.status !== "DRAFT") {
      const error = new Error(
        "Only question groups in draft test versions can be deleted."
      );
      error.code = "TEST_VERSION_NOT_DRAFT";
      throw error;
    }

    const questions = await tx.question.findMany({
      where: { questionGroupId: groupId },
      select: { id: true },
    });

    const questionIds = questions.map((question) => question.id);

    // Delete answer keys before their questions.
    await tx.answerKey.deleteMany({
      where: { questionId: { in: questionIds } },
    });

    await tx.question.deleteMany({
      where: { id: { in: questionIds } },
    });

    await tx.questionGroup.delete({
      where: { id: groupId },
    });

    return {
      id: groupId,
      deleted: true,
    };
  });
}



async function deleteQuestion(questionId) {
  return prisma.$transaction(async (tx) => {
    const question = await tx.question.findUnique({
      where: { id: questionId },
      select: {
        id: true,
        testPart: {
          select: {
            testModule: {
              select: {
                testVersion: {
                  select: {
                    status: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!question) {
      const error = new Error("The requested question was not found.");
      error.code = "QUESTION_NOT_FOUND";
      throw error;
    }

    if (question.testPart.testModule.testVersion.status !== "DRAFT") {
      const error = new Error(
        "Only questions in draft test versions can be deleted."
      );
      error.code = "TEST_VERSION_NOT_DRAFT";
      throw error;
    }

    const attemptAnswer = await tx.attemptAnswer.findFirst({
      where: { questionId },
      select: { id: true },
    });

    if (attemptAnswer) {
      const error = new Error(
        "This question cannot be deleted because student attempt answers reference it."
      );
      error.code = "QUESTION_IN_USE";
      throw error;
    }

    await tx.answerKey.deleteMany({
      where: { questionId },
    });

    await tx.question.delete({
      where: { id: questionId },
    });

    return {
      id: questionId,
      deleted: true,
    };
  });
}


async function deleteAnswerKeyByQuestionId(questionId) {
  return prisma.$transaction(async (tx) => {
    const question = await tx.question.findUnique({
      where: { id: questionId },
      select: {
        id: true,
        testPart: {
          select: {
            testModule: {
              select: {
                testVersion: {
                  select: {
                    status: true,
                  },
                },
              },
            },
          },
        },
        answerKey: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!question) {
      const error = new Error("The requested question was not found.");
      error.code = "QUESTION_NOT_FOUND";
      throw error;
    }

    if (question.testPart.testModule.testVersion.status !== "DRAFT") {
      const error = new Error(
        "Answer keys can only be deleted from draft test versions."
      );
      error.code = "TEST_VERSION_NOT_DRAFT";
      throw error;
    }

    if (!question.answerKey) {
      const error = new Error("No answer key exists for this question.");
      error.code = "ANSWER_KEY_NOT_FOUND";
      throw error;
    }

    await tx.answerKey.delete({
      where: { questionId },
    });

    return {
      id: question.answerKey.id,
      questionId,
      deleted: true,
    };
  });
}


async function deleteBandConversion(conversionId) {
  return prisma.$transaction(async (tx) => {
    const conversion = await tx.bandConversionVersion.findUnique({
      where: { id: conversionId },
      select: {
        id: true,
        testVersion: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!conversion) {
      const error = new Error(
        "The requested band conversion was not found."
      );
      error.code = "BAND_CONVERSION_NOT_FOUND";
      throw error;
    }

    if (conversion.testVersion.status !== "DRAFT") {
      const error = new Error(
        "Only band conversions in draft test versions can be deleted."
      );
      error.code = "TEST_VERSION_NOT_DRAFT";
      throw error;
    }

    await tx.bandConversionVersion.delete({
      where: { id: conversionId },
    });

    return {
      id: conversionId,
      deleted: true,
    };
  });
}




module.exports = {
  createBook,
  listBooks,
  getBookById,
  updateBook,
  createTest,
  listTests,
  getTestById,
  updateTest,
  archiveTest,
  createTestVersion,
  getTestVersionById,
  updateTestVersion,
  createTestModule,
  getTestModuleById,
  listTestPartsByModuleId,
  createTestPart,
  getTestPartById,
  updateTestPart,
  createQuestionGroup,
  getQuestionGroupById,
  updateQuestionGroup,
  createQuestion,
  getQuestionById,
  updateQuestion,
  createAnswerKey,
  getAnswerKeyById,
  updateAnswerKey,
  createBandConversion,
  getBandConversionById,
  updateTestModule,
  bulkImportTest,
  validateTestVersion,
  publishTestVersion,
  listTestModulesByVersionId,
  listQuestionGroupsByPartId,
  listQuestionsByPartId,
  getAnswerKeyByQuestionId,
  listBandConversionsByVersionId,
  deleteTestVersion,
  deleteTestModule,
  deleteTestPart,
  deleteQuestionGroup,
  deleteQuestion,
  deleteAnswerKeyByQuestionId,
  deleteBandConversion

};
