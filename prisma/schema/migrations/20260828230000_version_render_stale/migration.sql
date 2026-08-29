-- AlterTable
ALTER TABLE "versions" ADD COLUMN IF NOT EXISTS "render_stale" BOOLEAN NOT NULL DEFAULT true;
