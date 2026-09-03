-- AlterTable
ALTER TABLE "conversations" ADD COLUMN "trigger_session_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "conversations_trigger_session_id_key" ON "conversations"("trigger_session_id");
