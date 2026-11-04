ALTER TABLE "users" ADD COLUMN "workspace_slug" TEXT;

CREATE UNIQUE INDEX "users_workspace_slug_key" ON "users"("workspace_slug");
