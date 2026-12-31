
const { prisma } = require("../../../config/database");
const fs = require("node:fs/promises");
const { constants } = require("node:fs");
const { randomUUID } = require("node:crypto");

const {
  getSafeFilePath,
  MAX_FILE_SIZE
} = require("../storage/audio.storage");

function conflict(message) {
  return Object.assign(new Error(message), {
    status: 409
  });
}

function fields(source, keys) {
  return Object.fromEntries(
    keys
      .filter(key => source[key] != null)
      .map(key => [key, source[key]])
  );
}

async function duplicateTestVersion(id, input) {

  const copied = [];

  try {
    return await prisma.$transaction(async tx => {

      const source = await tx.testVersion.findUnique({
        where: { id },

        include: {
          test: {
            include: { book: true }
          },

          bandConversions: true,

          modules: {
            include: {
              parts: {
                include: {
                  groups: true,

                  questions: {
                    include: {
                      answerKey: true
                    }
                  }
                }
              }
            }
          }
        }
      });

      if (!source) {
        throw Object.assign(
          new Error("Source version not found."),
          { status: 404 }
        );
      }

      if (!source.test.book.isActive) {
        throw conflict("Source book is inactive.");
      }

      const test = await tx.test.create({
        data: {
          ...fields(source.test, [
            "bookId",
            "category",
            "testType"
          ]),

          ...input,
          status: "DRAFT"
        }
      });

      const version = await tx.testVersion.create({
        data: {
          testId: test.id,
          version: 1,
          status: "DRAFT"
        }
      });

      let questions = 0;

      for (const m of source.modules) {

        const module = await tx.testModule.create({
          data: {
            testVersionId: version.id,

            ...fields(m, [
              "section",
              "position",
              "durationSeconds",
              "instructions"
            ])
          }
        });

        for (const p of m.parts) {

          let audioAssetKey = null;

          if (p.audioAssetKey) {

            const old = getSafeFilePath(p.audioAssetKey);

            const info = await fs.stat(old)
              .catch(() => null);

            if (
              !info?.isFile() ||
              info.size < 1 ||
              info.size > MAX_FILE_SIZE
            ) {
              throw conflict(
                "Source audio is missing or invalid."
              );
            }

            audioAssetKey =
              "cms-audio/" +
              randomUUID() +
              "." +
              p.audioAssetKey.split(".").pop();

            await fs.copyFile(
              old,
              getSafeFilePath(audioAssetKey),
              constants.COPYFILE_EXCL
            );

            copied.push(audioAssetKey);
          }

          const part = await tx.testPart.create({
            data: {
              testModuleId: module.id,

              ...fields(p, [
                "title",
                "position",
                "instructions"
              ]),

              audioAssetKey
            }
          });

          const ids = new Map();

          for (const g of p.groups) {

            const group = await tx.questionGroup.create({
              data: {
                testPartId: part.id,

                ...fields(g, [
                  "title",
                  "position",
                  "instructions",
                  "passage"
                ])
              }
            });

            ids.set(g.id, group.id);
          }

          for (const q of p.questions) {

            if (
              q.questionGroupId &&
              !ids.has(q.questionGroupId)
            ) {
              throw conflict(
                "Invalid source question group."
              );
            }

            await tx.question.create({
              data: {
                testPartId: part.id,

                questionGroupId:
                  ids.get(q.questionGroupId) || null,

                ...fields(q, [
                  "questionNumber",
                  "questionType",
                  "content",
                  "marks",
                  "position"
                ]),

                ...(q.answerKey && {
                  answerKey: {
                    create: fields(q.answerKey, [
                      "acceptedAnswers",
                      "explanation",
                      "markingRules"
                    ])
                  }
                })
              }
            });

            questions++;
          }
        }
      }

      for (const c of source.bandConversions) {

        await tx.bandConversionVersion.create({
          data: {
            testVersionId: version.id,

            ...fields(c, [
              "section",
              "version",
              "conversionTable"
            ])
          }
        });
      }

      return {
        test,
        version,
        questions,
        modules: source.modules.length
      };

    }, {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 60000
    });

  } catch (error) {

    for (const key of copied) {
      try {

        const references = await prisma.testPart.count({
          where: { audioAssetKey: key }
        });

        if (!references) {
          await fs.unlink(getSafeFilePath(key));
        }

      } catch (cleanupError) {
        console.warn(
          "[CMS DUPLICATE] Audio cleanup skipped:",
          cleanupError.code
        );
      }
    }

    throw error;
  }
}

module.exports = { duplicateTestVersion };
