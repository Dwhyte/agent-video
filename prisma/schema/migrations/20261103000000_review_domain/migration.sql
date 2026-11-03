-- Preserve the retired composition data while assigning the canonical names to review entities.
DO $$
DECLARE
  mapping text[];
  item record;
BEGIN
  FOREACH mapping SLICE 1 IN ARRAY ARRAY[
    ['reels', 'legacy_reels'],
    ['studio_projects', 'projects'],
    ['studio_reels', 'reels']
  ] LOOP
    FOR item IN SELECT conname FROM pg_constraint WHERE conrelid = to_regclass('public.' || mapping[1]) LOOP
      IF starts_with(item.conname, mapping[1] || '_') THEN
        EXECUTE format('ALTER TABLE public.%I RENAME CONSTRAINT %I TO %I', mapping[1], item.conname, mapping[2] || substring(item.conname from length(mapping[1]) + 1));
      END IF;
    END LOOP;
    FOR item IN SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = mapping[1] LOOP
      IF starts_with(item.indexname, mapping[1] || '_') THEN
        EXECUTE format('ALTER INDEX public.%I RENAME TO %I', item.indexname, mapping[2] || substring(item.indexname from length(mapping[1]) + 1));
      END IF;
    END LOOP;
    EXECUTE format('ALTER TABLE public.%I RENAME TO %I', mapping[1], mapping[2]);
  END LOOP;
END $$;
ALTER TABLE public.takes RENAME COLUMN studio_reel_id TO reel_id;
ALTER TABLE public.takes RENAME CONSTRAINT takes_studio_reel_id_fkey TO takes_reel_id_fkey;
ALTER INDEX public.takes_studio_reel_id_created_at_idx RENAME TO takes_reel_id_created_at_idx;
-- CreateEnum
CREATE TYPE "NoteSendMode" AS ENUM ('batch', 'immediate');

-- CreateEnum
CREATE TYPE "ReelKeyword" AS ENUM ('BRAINER', 'BUILD', 'PLAN', 'SALES');

-- CreateEnum
CREATE TYPE "CheckStatus" AS ENUM ('open', 'sent', 'replied');

-- CreateEnum
CREATE TYPE "ReviewBatchStatus" AS ENUM ('queued', 'sending', 'failed', 'working', 'delivered');

-- CreateEnum
CREATE TYPE "ReviewStep" AS ENUM ('pending', 'checking', 'done', 'missed');

-- CreateEnum
CREATE TYPE "ReviewDeliveryMode" AS ENUM ('mcp', 'webhook');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StudioReelStatus" ADD VALUE 'uploading';
ALTER TYPE "StudioReelStatus" ADD VALUE 'uploaded';
ALTER TYPE "StudioReelStatus" ADD VALUE 'processing';
ALTER TYPE "StudioReelStatus" ADD VALUE 'failed';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "grok_webhook_key" TEXT,
ADD COLUMN     "grok_webhook_url" TEXT,
ADD COLUMN     "note_send_mode" "NoteSendMode" NOT NULL DEFAULT 'batch';

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "agent_connection_id" TEXT,
ADD COLUMN     "cover_take_id" TEXT,
ADD COLUMN     "reel_take_id" TEXT,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "reels" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "keyword" "ReelKeyword",
ADD COLUMN     "prompt" TEXT,
ADD COLUMN     "raw_footage_key" TEXT,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "takes" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "poster_r2_key" TEXT,
ADD COLUMN     "shadow_attempt" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "checks" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "reel_id" TEXT NOT NULL,
    "take_id" TEXT NOT NULL,
    "time_seconds" DOUBLE PRECISION NOT NULL,
    "body" TEXT NOT NULL,
    "status" "CheckStatus" NOT NULL DEFAULT 'open',
    "reply" TEXT,
    "replied_at" TIMESTAMP(3),
    "disputed_at" TIMESTAMP(3),
    "rechecked_at" TIMESTAMP(3),
    "review_batch_id" TEXT,
    "parent_check_id" TEXT,
    "review_step" "ReviewStep",
    "review_was_missed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_batches" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "project_id" TEXT NOT NULL,
    "source_take_id" TEXT NOT NULL,
    "result_take_id" TEXT,
    "agent_name" TEXT NOT NULL,
    "status" "ReviewBatchStatus" NOT NULL DEFAULT 'queued',
    "agent_connection_id" TEXT,
    "agent_kind" "McpConnectionKind",
    "delivery_mode" "ReviewDeliveryMode" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "review_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_assets" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "filename" TEXT NOT NULL,
    "media_type" TEXT NOT NULL,
    "original_r2_key" TEXT NOT NULL,
    "duration" DOUBLE PRECISION,
    "width" INTEGER,
    "height" INTEGER,
    "file_size" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "library_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "footage_usages" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "footage_take_id" TEXT NOT NULL,
    "render_take_id" TEXT NOT NULL,
    "check_id" TEXT,
    "time_seconds" DOUBLE PRECISION NOT NULL,
    "context" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "footage_usages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "checks_take_id_time_seconds_idx" ON "checks"("take_id", "time_seconds");

-- CreateIndex
CREATE INDEX "checks_review_batch_id_status_idx" ON "checks"("review_batch_id", "status");

-- CreateIndex
CREATE INDEX "review_batches_user_id_project_id_status_idx" ON "review_batches"("user_id", "project_id", "status");

-- CreateIndex
CREATE INDEX "library_assets_user_id_created_at_idx" ON "library_assets"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "footage_usages_render_take_id_footage_take_id_created_at_idx" ON "footage_usages"("render_take_id", "footage_take_id", "created_at");

-- AddForeignKey
ALTER TABLE "checks" ADD CONSTRAINT "checks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checks" ADD CONSTRAINT "checks_reel_id_fkey" FOREIGN KEY ("reel_id") REFERENCES "reels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checks" ADD CONSTRAINT "checks_take_id_fkey" FOREIGN KEY ("take_id") REFERENCES "takes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checks" ADD CONSTRAINT "checks_review_batch_id_fkey" FOREIGN KEY ("review_batch_id") REFERENCES "review_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checks" ADD CONSTRAINT "checks_parent_check_id_fkey" FOREIGN KEY ("parent_check_id") REFERENCES "checks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_batches" ADD CONSTRAINT "review_batches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_batches" ADD CONSTRAINT "review_batches_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_batches" ADD CONSTRAINT "review_batches_source_take_id_fkey" FOREIGN KEY ("source_take_id") REFERENCES "takes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_batches" ADD CONSTRAINT "review_batches_result_take_id_fkey" FOREIGN KEY ("result_take_id") REFERENCES "takes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_batches" ADD CONSTRAINT "review_batches_agent_connection_id_fkey" FOREIGN KEY ("agent_connection_id") REFERENCES "mcp_tokens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_assets" ADD CONSTRAINT "library_assets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "footage_usages" ADD CONSTRAINT "footage_usages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "footage_usages" ADD CONSTRAINT "footage_usages_footage_take_id_fkey" FOREIGN KEY ("footage_take_id") REFERENCES "takes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "footage_usages" ADD CONSTRAINT "footage_usages_render_take_id_fkey" FOREIGN KEY ("render_take_id") REFERENCES "takes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "footage_usages" ADD CONSTRAINT "footage_usages_check_id_fkey" FOREIGN KEY ("check_id") REFERENCES "checks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_agent_connection_id_fkey" FOREIGN KEY ("agent_connection_id") REFERENCES "mcp_tokens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_cover_take_id_fkey" FOREIGN KEY ("cover_take_id") REFERENCES "takes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_reel_take_id_fkey" FOREIGN KEY ("reel_take_id") REFERENCES "takes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Existing sprint metadata remains readable while clients migrate to keyword.
UPDATE public.reels SET keyword = upper(phase::text)::"ReelKeyword" WHERE phase IS NOT NULL;

ALTER TABLE public.checks ADD CONSTRAINT checks_time_nonnegative CHECK (time_seconds >= 0);
ALTER TABLE public.footage_usages ADD CONSTRAINT footage_usages_time_nonnegative CHECK (time_seconds >= 0);
ALTER TABLE public.library_assets ADD CONSTRAINT library_assets_size_positive CHECK (file_size > 0);

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['checks','review_batches','library_assets','footage_usages'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', table_name);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', table_name);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', table_name);
    END IF;
  END LOOP;
END $$;

DO $$
BEGIN
  IF to_regnamespace('auth') IS NULL THEN RETURN; END IF;
  EXECUTE $function$
    CREATE OR REPLACE FUNCTION public.can_subscribe_realtime_topic(topic text)
    RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
    AS $body$
    DECLARE requested_id text;
    BEGIN
      IF topic IS NULL OR auth.uid() IS NULL THEN RETURN false; END IF;
      IF topic LIKE 'users:%' THEN RETURN substring(topic from 7) = auth.uid()::text; END IF;
      IF topic LIKE 'reels:%' THEN
        requested_id := substring(topic from 7);
        RETURN EXISTS (
          SELECT 1 FROM public.reels r JOIN public.projects p ON p.id = r.project_id
          WHERE r.id = requested_id AND p.user_id = auth.uid() AND r.deleted_at IS NULL
        ) OR EXISTS (
          SELECT 1 FROM public.legacy_reels r WHERE r.id = requested_id AND r.user_id = auth.uid() AND r.deleted_at IS NULL
        );
      END IF;
      RETURN false;
    END;
    $body$;
  $function$;
  REVOKE ALL ON FUNCTION public.can_subscribe_realtime_topic(text) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.can_subscribe_realtime_topic(text) TO authenticated;
END $$;
