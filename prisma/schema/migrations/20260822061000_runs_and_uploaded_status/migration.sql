-- CreateEnum
ALTER TYPE "ReelStatus" ADD VALUE IF NOT EXISTS 'uploaded';

-- CreateEnum
CREATE TYPE "RunKind" AS ENUM ('initial_generate', 'revision');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('pending', 'queued', 'running', 'succeeded', 'failed');

-- CreateEnum
CREATE TYPE "RunPhase" AS ENUM ('ingest', 'resolve_signature', 'generate_clips', 'compose', 'attach_version');

-- AlterTable
ALTER TABLE "reels" ADD COLUMN IF NOT EXISTS "prompt" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "runs" (
    "id" TEXT NOT NULL,
    "reel_id" TEXT NOT NULL,
    "kind" "RunKind" NOT NULL,
    "status" "RunStatus" NOT NULL,
    "phase" "RunPhase",
    "headline" TEXT,
    "resolved_signature_id" TEXT,
    "version_before_id" TEXT,
    "version_after_id" TEXT,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "runs_reel_id_created_at_idx" ON "runs"("reel_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "runs" DROP CONSTRAINT IF EXISTS "runs_reel_id_fkey";
ALTER TABLE "runs" ADD CONSTRAINT "runs_reel_id_fkey" FOREIGN KEY ("reel_id") REFERENCES "reels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "runs" DROP CONSTRAINT IF EXISTS "runs_resolved_signature_id_fkey";
ALTER TABLE "runs" ADD CONSTRAINT "runs_resolved_signature_id_fkey" FOREIGN KEY ("resolved_signature_id") REFERENCES "signature_books"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "runs" DROP CONSTRAINT IF EXISTS "runs_version_before_id_fkey";
ALTER TABLE "runs" ADD CONSTRAINT "runs_version_before_id_fkey" FOREIGN KEY ("version_before_id") REFERENCES "versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "runs" DROP CONSTRAINT IF EXISTS "runs_version_after_id_fkey";
ALTER TABLE "runs" ADD CONSTRAINT "runs_version_after_id_fkey" FOREIGN KEY ("version_after_id") REFERENCES "versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
