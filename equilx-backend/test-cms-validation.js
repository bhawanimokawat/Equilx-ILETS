const {
  createAnswerKeySchema,
  updateAnswerKeySchema
} = require("./src/modules/cms/validation/cms.validation");

const base = {
  questionId: "2fdcedd3-5eeb-42b9-871a-438fc88440e4",
  acceptedAnswers: ["Train"]
};

const tests = [
  ["Missing rules", base, true],
  ["Null rules", {
    ...base,
    markingRules: null
  }, false],
  ["Invalid type", {
    ...base,
    markingRules: { type: "INVALID" }
  }, false],
  ["Invalid marks", {
    ...base,
    markingRules: {
      type: "EXACT_MATCH",
      marks: 2
    }
  }, false],
  ["Valid rules", {
    ...base,
    markingRules: {
      type: "EXACT_MATCH",
      marks: 1
    }
  }, true]
];

for (const [name, payload, expected] of tests) {
  const result = createAnswerKeySchema.safeParse(payload);

  console.log(
    result.success === expected ? "PASS" : "FAIL",
    name
  );

  if (result.success) {
    console.log(result.data.markingRules);
  }
}

const update = updateAnswerKeySchema.safeParse({
  markingRules: null
});

console.log(
  !update.success ? "PASS" : "FAIL",
  "Reject null on update"
);
