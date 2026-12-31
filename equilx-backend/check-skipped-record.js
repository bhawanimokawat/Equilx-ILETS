require("dotenv").config();

const { prisma } = require("./src/config/database");

async function main() {
  const row = await prisma.answerKey.findUnique({
    where: {
      id: "8c99cf93-b337-4070-acea-32d3098a7eff"
    },
    include: {
      question: {
        include: {
          testPart: {
            include: {
              testModule: true
            }
          }
        }
      }
    }
  });

  console.log(JSON.stringify(row, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
