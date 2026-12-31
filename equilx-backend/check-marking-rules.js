require("dotenv").config();

const { prisma } = require("./src/config/database");

const {
  markingRuleSchema,
  acceptedAnswersSchema
} = require("./src/modules/results/validation/marking.validation");

async function main() {
  const rows = await prisma.answerKey.findMany({
    select: {
      id: true,
      questionId: true,
      acceptedAnswers: true,
      markingRules: true
    }
  });

  const invalid = rows.filter(
    row => !markingRuleSchema.safeParse(row.markingRules).success
  );

  console.log(JSON.stringify(invalid, null, 2));
  console.log("Total answer keys:", rows.length);
  console.log("Total invalid records:", invalid.length);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
