-- CreateEnum
CREATE TYPE "SourceClipKind" AS ENUM ('talking_head', 'broll');

-- CreateTable
CREATE TABLE "source_clips" (
    "id" TEXT NOT NULL,
    "reel_id" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "original_filename" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "kind" "SourceClipKind" NOT NULL,
    "duration_seconds" DOUBLE PRECISION,
    "sort" INTEGER NOT NULL,
    "in_cut" BOOLEAN NOT NULL DEFAULT false,
    "reject_reason" TEXT,
    "transcript" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "source_clips_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "source_clips_reel_id_sort_idx" ON "source_clips"("reel_id", "sort");

-- AddForeignKey
ALTER TABLE "source_clips" ADD CONSTRAINT "source_clips_reel_id_fkey" FOREIGN KEY ("reel_id") REFERENCES "reels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
