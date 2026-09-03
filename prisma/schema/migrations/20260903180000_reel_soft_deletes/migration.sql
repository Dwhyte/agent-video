-- AlterTable
ALTER TABLE "reels" ADD COLUMN "deleted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "reels_user_id_deleted_at_idx" ON "reels"("user_id", "deleted_at" DESC);
