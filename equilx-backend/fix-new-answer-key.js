require("dotenv").config();

const { prisma } = require("./src/config/database");
const {
  markingRuleSchema
} = require("./src/modules/results/validation/marking.validation");

async function main() {
  const rules = markingRuleSchema.parse({
    type: "EXACT_MATCH",
    marks: 1,
    caseSensitive: false,
    trimWhitespace: true
  });

  const result = await prisma.answerKey.updateMany({
    where: {
      id: "586871fb-148d-496e-a1c1-75a75cef6667",
      questionId: "2fdcedd3-5eeb-42b9-871a-438fc88440e4"
    },
    data: {
      markingRules: rules
    }
  });

  console.log("Updated answer keys:", result.count);
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
