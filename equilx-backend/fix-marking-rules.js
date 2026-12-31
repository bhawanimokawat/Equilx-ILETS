require("dotenv").config();

const fs = require("fs");
const { prisma } = require("./src/config/database");

const {
  markingRuleSchema
} = require("./src/modules/results/validation/marking.validation");

const ids = [
  "8c99cf93-b337-4070-acea-32d3098a7eff",
  "48f4450c-66b5-4dcd-b070-d4799fdc5102",
  "98447b3b-3fca-46f2-95b3-7b2440ea8a30",
  "d62a4449-9a44-4b30-9bbb-e35d86109741"
];

async function main() {
  await prisma.$transaction(async (tx) => {
    const rows = await tx.answerKey.findMany({
      where: { id: { in: ids } },
      include: { question: true }
    });

    if (rows.length !== 4) {
      throw new Error("Expected 4 answer keys.");
    }

    fs.writeFileSync(
      "marking-rules-backup-" + Date.now() + ".json",
      JSON.stringify(rows, null, 2)
    );

    for (const row of rows) {
      const rules = markingRuleSchema.parse({
        type: "EXACT_MATCH",
        marks: 1,
        caseSensitive: false,
        trimWhitespace: true
      });

      await tx.question.update({
        where: { id: row.questionId },
        data: { marks: 1 }
      });

      await tx.answerKey.update({
        where: { id: row.id },
        data: { markingRules: rules }
      });
    }
  });

  console.log("SUCCESS: All 4 answer keys fixed.");
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
