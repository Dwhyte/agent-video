-- Add upload to VersionSource
ALTER TYPE "VersionSource" ADD VALUE IF NOT EXISTS 'upload';

-- Add tags to reels
ALTER TABLE "reels" ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Add composition to versions
ALTER TABLE "versions" ADD COLUMN "composition" JSONB;

-- Copy non-system project names onto reels as tags
UPDATE "reels" AS r
SET "tags" = ARRAY[p."name"]
FROM "projects" AS p
WHERE r."project_id" = p."id"
  AND p."is_system" = false;

-- Remove project-level signature books
DELETE FROM "signature_books" WHERE "owner_type" = 'project';

-- Drop project FK from reels
ALTER TABLE "reels" DROP CONSTRAINT IF EXISTS "reels_project_id_fkey";
DROP INDEX IF EXISTS "reels_project_id_created_at_idx";
ALTER TABLE "reels" DROP COLUMN "project_id";

-- Drop projects table
DROP TABLE IF EXISTS "projects";

-- Recreate SignatureBookOwnerType without project
CREATE TYPE "SignatureBookOwnerType_new" AS ENUM ('user', 'reel');

ALTER TABLE "signature_books"
  ALTER COLUMN "owner_type" TYPE "SignatureBookOwnerType_new"
  USING ("owner_type"::text::"SignatureBookOwnerType_new");

DROP TYPE "SignatureBookOwnerType";
ALTER TYPE "SignatureBookOwnerType_new" RENAME TO "SignatureBookOwnerType";
