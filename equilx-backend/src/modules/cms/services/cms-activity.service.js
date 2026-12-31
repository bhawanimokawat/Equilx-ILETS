const { prisma } = require("../../../config/database");

async function getRecentContentActivity(database = prisma) {
  const limit = 10;

  const definitions = [
    {
      model: "book",
      name: "Book",
      fields: { title: true },
      describe: row => row.title,
    },
    {
      model: "test",
      name: "Test",
      fields: { title: true },
      describe: row => row.title,
    },
    {
      model: "testVersion",
      name: "Test version",
      fields: {
        version: true,
        status: true,
        test: { select: { title: true } },
      },
      describe: row =>
        row.test.title + " - Version " +
        row.version + " (" + row.status + ")",
    },
    {
      model: "testModule",
      name: "Test module",
      fields: { section: true },
      describe: row => row.section,
    },
    {
      model: "testPart",
      name: "Test part",
      fields: { title: true },
      describe: row => row.title,
    },
    {
      model: "questionGroup",
      name: "Question group",
      fields: { title: true, position: true },
      describe: row =>
        row.title || "Group " + row.position,
    },
    {
      model: "question",
      name: "Question",
      fields: {
        questionNumber: true,
        questionType: true,
        testPart: { select: { title: true } },
      },
      describe: row =>
        row.testPart.title + " - Question " +
        row.questionNumber + " (" +
        row.questionType + ")",
    },
    {
      model: "answerKey",
      name: "Answer key",
      fields: {
        question: {
          select: {
            questionNumber: true,
            testPart: { select: { title: true } },
          },
        },
      },
      describe: row =>
        row.question.testPart.title +
        " - Question " + row.question.questionNumber,
    },
    {
      model: "bandConversionVersion",
      name: "Band conversion",
      createdOnly: true,
      fields: { section: true, version: true },
      describe: row =>
        row.section + " - Version " + row.version,
    },
  ];

  const results = await database.$transaction(
    definitions.map(definition => {
      const dateField = definition.createdOnly
        ? "createdAt"
        : "updatedAt";

      return database[definition.model].findMany({
        take: limit,

        orderBy: [
          { [dateField]: "desc" },
          { id: "desc" },
        ],

        select: {
          id: true,
          createdAt: true,
          ...(!definition.createdOnly
            ? { updatedAt: true }
            : {}),
          ...definition.fields,
        },
      });
    }),
    {
      isolationLevel: "RepeatableRead",
    }
  );

  const items = results.flatMap((rows, index) => {
    const definition = definitions[index];

    return rows.map(row => {
      const timestamp = row.updatedAt || row.createdAt;

      const updated =
        row.updatedAt &&
        row.updatedAt.getTime() > row.createdAt.getTime();

      return {
        id: definition.model + ":" + row.id,

        title:
          definition.name +
          (updated ? " updated" : " created"),

        description: definition.describe(row),

        createdAt: timestamp.toISOString(),

        resourceType: definition.model,
        resourceId: row.id,
      };
    });
  });

  items.sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt) ||
    a.id.localeCompare(b.id)
  );

  return {
    items: items.slice(0, limit),
    source: "CMS_RECORD_TIMESTAMPS",
  };
}

module.exports = {
  getRecentContentActivity,
};
