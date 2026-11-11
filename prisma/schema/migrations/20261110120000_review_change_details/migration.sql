-- AlterTable
ALTER TABLE "checks" ADD COLUMN "reply_title" TEXT,
ADD COLUMN "result_time_seconds" DOUBLE PRECISION,
ADD COLUMN "before_frame_key" TEXT,
ADD COLUMN "after_frame_key" TEXT;

-- AlterTable
ALTER TABLE "review_batches" ADD COLUMN "summary" TEXT;
