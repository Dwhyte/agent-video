-- CreateEnum
CREATE TYPE "SourceClipIngestState" AS ENUM ('queued', 'uploading', 'stored', 'reading', 'read', 'failed');

-- CreateEnum
CREATE TYPE "RunEventKind" AS ENUM ('clips_received', 'clip_read', 'all_read', 'version_cut', 'user_ask', 'agent_reply');

-- CreateEnum
CREATE TYPE "RunEventAuthor" AS ENUM ('agent', 'user');

-- AlterEnum
ALTER TYPE "RunKind" ADD VALUE 'add_sources';

-- AlterEnum
ALTER TYPE "RunPhase" ADD VALUE 'reading' BEFORE 'resolve_signature';

-- AlterTable
ALTER TABLE "source_clips" ADD COLUMN     "ingest_state" "SourceClipIngestState" NOT NULL DEFAULT 'queued',
ADD COLUMN     "ingest_error" TEXT,
ADD COLUMN     "poster_key" TEXT,
ADD COLUMN     "bytes_received" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN     "read_at" TIMESTAMP(3),
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Backfill existing clips
UPDATE "source_clips"
SET "ingest_state" = 'read', "read_at" = CURRENT_TIMESTAMP, "updated_at" = CURRENT_TIMESTAMP
WHERE "transcript" IS NOT NULL;

UPDATE "source_clips"
SET "ingest_state" = 'stored', "updated_at" = CURRENT_TIMESTAMP
WHERE "transcript" IS NULL AND "storage_key" IS NOT NULL;

-- CreateIndex
CREATE INDEX "source_clips_reel_id_ingest_state_idx" ON "source_clips"("reel_id", "ingest_state");

-- CreateTable
CREATE TABLE "run_events" (
    "id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "reel_id" TEXT NOT NULL,
    "source_clip_id" TEXT,
    "version_id" TEXT,
    "kind" "RunEventKind" NOT NULL,
    "body" TEXT NOT NULL,
    "why" TEXT,
    "author" "RunEventAuthor" NOT NULL,
    "pending" BOOLEAN NOT NULL DEFAULT false,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "run_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "version_clip_notes" (
    "version_id" TEXT NOT NULL,
    "source_clip_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,

    CONSTRAINT "version_clip_notes_pkey" PRIMARY KEY ("version_id","source_clip_id")
);

-- CreateIndex
CREATE INDEX "run_events_reel_id_occurred_at_idx" ON "run_events"("reel_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "run_events" ADD CONSTRAINT "run_events_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_events" ADD CONSTRAINT "run_events_reel_id_fkey" FOREIGN KEY ("reel_id") REFERENCES "reels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_events" ADD CONSTRAINT "run_events_source_clip_id_fkey" FOREIGN KEY ("source_clip_id") REFERENCES "source_clips"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_events" ADD CONSTRAINT "run_events_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_clip_notes" ADD CONSTRAINT "version_clip_notes_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_clip_notes" ADD CONSTRAINT "version_clip_notes_source_clip_id_fkey" FOREIGN KEY ("source_clip_id") REFERENCES "source_clips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
