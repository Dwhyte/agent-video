-- CreateEnum
CREATE TYPE "SignatureBookOwnerType" AS ENUM ('user', 'project', 'reel');

-- CreateEnum
CREATE TYPE "SignatureBookMode" AS ENUM ('supersede', 'addon');

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "signature_books" (
    "id" TEXT NOT NULL,
    "owner_type" "SignatureBookOwnerType" NOT NULL,
    "owner_id" TEXT NOT NULL,
    "mode" "SignatureBookMode",
    "blocks" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "signature_books_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "projects_user_id_created_at_idx" ON "projects"("user_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "signature_books_owner_type_owner_id_key" ON "signature_books"("owner_type", "owner_id");

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: one General project per user
INSERT INTO "projects" ("id", "user_id", "name", "is_system", "created_at", "updated_at")
SELECT
    'proj_general_' || "id",
    "id",
    'General',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "users";

-- Backfill: house signature book per user
INSERT INTO "signature_books" ("id", "owner_type", "owner_id", "mode", "blocks", "created_at", "updated_at")
SELECT
    'sig_user_' || "id",
    'user'::"SignatureBookOwnerType",
    "id",
    NULL,
    '[]'::jsonb,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "users";

-- Add project_id to reels (nullable first for backfill)
ALTER TABLE "reels" ADD COLUMN "project_id" TEXT;

-- Backfill reels onto General project
UPDATE "reels" AS r
SET "project_id" = p."id"
FROM "projects" AS p
WHERE p."user_id" = r."user_id"
  AND p."is_system" = true;

-- Enforce NOT NULL and FK
ALTER TABLE "reels" ALTER COLUMN "project_id" SET NOT NULL;

ALTER TABLE "reels" ADD CONSTRAINT "reels_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "reels_project_id_created_at_idx" ON "reels"("project_id", "created_at" DESC);
