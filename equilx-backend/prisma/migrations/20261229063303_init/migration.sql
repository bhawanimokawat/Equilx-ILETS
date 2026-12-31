/*
  Warnings:

  - The values [DRAG_AND_DROP] on the enum `QuestionType` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `hiddenAt` on the `ConversationParticipant` table. All the data in the column will be lost.
  - You are about to drop the column `historyClearedAt` on the `ConversationParticipant` table. All the data in the column will be lost.
  - You are about to drop the column `batchId` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `feedback` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `fluencyBand` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `grammarBand` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `meetingLink` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `overallBand` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `pronunciationBand` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `provider` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `providerMeetingId` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `type` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the column `vocabularyBand` on the `SpeakingSession` table. All the data in the column will be lost.
  - You are about to drop the `QuestionMedia` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `TrainerMeetingConnection` table. If the table is not empty, all the data it contains will be lost.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "QuestionType_new" AS ENUM ('MULTIPLE_CHOICE', 'MULTIPLE_SELECT', 'TRUE_FALSE_NOT_GIVEN', 'YES_NO_NOT_GIVEN', 'SHORT_ANSWER', 'SENTENCE_COMPLETION', 'SUMMARY_COMPLETION', 'NOTE_COMPLETION', 'FORM_COMPLETION', 'TABLE_COMPLETION', 'MATCHING', 'MATCHING_HEADINGS', 'MATCHING_INFORMATION', 'MATCHING_FEATURES', 'MAP_LABELING', 'DIAGRAM_LABELING', 'FLOW_CHART_COMPLETION', 'GAP_FILL', 'ESSAY', 'LETTER', 'REPORT', 'SPEAKING_RESPONSE');
ALTER TABLE "Question" ALTER COLUMN "questionType" TYPE "QuestionType_new" USING ("questionType"::text::"QuestionType_new");
ALTER TYPE "QuestionType" RENAME TO "QuestionType_old";
ALTER TYPE "QuestionType_new" RENAME TO "QuestionType";
DROP TYPE "public"."QuestionType_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "QuestionMedia" DROP CONSTRAINT "QuestionMedia_questionId_fkey";

-- DropForeignKey
ALTER TABLE "SpeakingSession" DROP CONSTRAINT "SpeakingSession_batchId_fkey";

-- DropForeignKey
ALTER TABLE "TrainerMeetingConnection" DROP CONSTRAINT "TrainerMeetingConnection_instituteId_fkey";

-- DropForeignKey
ALTER TABLE "TrainerMeetingConnection" DROP CONSTRAINT "TrainerMeetingConnection_trainerUserId_fkey";

-- DropIndex
DROP INDEX "SpeakingSession_batchId_idx";

-- AlterTable
ALTER TABLE "ConversationParticipant" DROP COLUMN "hiddenAt",
DROP COLUMN "historyClearedAt";

-- AlterTable
ALTER TABLE "SpeakingSession" DROP COLUMN "batchId",
DROP COLUMN "feedback",
DROP COLUMN "fluencyBand",
DROP COLUMN "grammarBand",
DROP COLUMN "meetingLink",
DROP COLUMN "overallBand",
DROP COLUMN "pronunciationBand",
DROP COLUMN "provider",
DROP COLUMN "providerMeetingId",
DROP COLUMN "type",
DROP COLUMN "vocabularyBand";

-- DropTable
DROP TABLE "QuestionMedia";

-- DropTable
DROP TABLE "TrainerMeetingConnection";

-- DropEnum
DROP TYPE "SpeakingMeetingProvider";
