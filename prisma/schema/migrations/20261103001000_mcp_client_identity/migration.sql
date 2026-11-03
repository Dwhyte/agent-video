ALTER TABLE "mcp_tokens" ADD COLUMN "expires_at" TIMESTAMP(3);
ALTER TABLE "mcp_oauth_refreshes" ADD COLUMN "client_id" TEXT;
