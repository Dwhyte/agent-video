-- AlterTable
ALTER TABLE "taste_log_entries" ADD COLUMN     "resulting_composition_patch" JSONB,
ALTER COLUMN "vidiq_call" DROP NOT NULL;
