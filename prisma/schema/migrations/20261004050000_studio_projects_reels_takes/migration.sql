-- CreateEnum
CREATE TYPE "StudioReelStatus" AS ENUM ('draft', 'ready', 'approved', 'filmed', 'posted');

-- CreateEnum
CREATE TYPE "StudioPhase" AS ENUM ('brainer', 'build', 'plan', 'sales');

-- CreateEnum
CREATE TYPE "TakeProxyStatus" AS ENUM ('pending', 'uploading', 'processing', 'ready', 'failed', 'skipped');

-- CreateTable
CREATE TABLE "studio_projects" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "studio_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "studio_reels" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT,
    "phase" "StudioPhase",
    "step" INTEGER,
    "status" "StudioReelStatus" NOT NULL DEFAULT 'draft',
    "scheduled_for" DATE,
    "script" TEXT,
    "length_target_seconds" INTEGER,
    "visuals" JSONB,
    "many_chat" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "studio_reels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "takes" (
    "id" TEXT NOT NULL,
    "studio_reel_id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "media_type" TEXT NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "original_r2_key" TEXT NOT NULL,
    "proxy_r2_key" TEXT,
    "proxy_status" "TakeProxyStatus" NOT NULL DEFAULT 'pending',
    "duration_seconds" DOUBLE PRECISION,
    "width" INTEGER,
    "height" INTEGER,
    "encode_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "takes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "studio_projects_user_id_updated_at_idx" ON "studio_projects"("user_id", "updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "studio_projects_user_id_slug_key" ON "studio_projects"("user_id", "slug");

-- CreateIndex
CREATE INDEX "studio_reels_project_id_scheduled_for_idx" ON "studio_reels"("project_id", "scheduled_for");

-- CreateIndex
CREATE UNIQUE INDEX "studio_reels_project_id_slug_key" ON "studio_reels"("project_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "studio_reels_project_id_phase_step_key" ON "studio_reels"("project_id", "phase", "step");

-- CreateIndex
CREATE INDEX "takes_studio_reel_id_created_at_idx" ON "takes"("studio_reel_id", "created_at");

-- AddForeignKey
ALTER TABLE "studio_projects" ADD CONSTRAINT "studio_projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "studio_reels" ADD CONSTRAINT "studio_reels_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "studio_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "takes" ADD CONSTRAINT "takes_studio_reel_id_fkey" FOREIGN KEY ("studio_reel_id") REFERENCES "studio_reels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
