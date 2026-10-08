CREATE TYPE "TakeRole" AS ENUM ('footage', 'render');

ALTER TABLE "takes" ADD COLUMN "role" "TakeRole" NOT NULL DEFAULT 'footage';

CREATE TYPE "McpConnectionKind" AS ENUM ('grok_bot', 'grok', 'claude', 'chatgpt');

CREATE TABLE "mcp_tokens" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "McpConnectionKind" NOT NULL,
    "note" TEXT,
    "secret_hash" TEXT NOT NULL,
    "last_used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mcp_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "mcp_tokens_secret_hash_key" ON "mcp_tokens"("secret_hash");

CREATE INDEX "mcp_tokens_user_id_created_at_idx" ON "mcp_tokens"("user_id", "created_at" DESC);

ALTER TABLE "mcp_tokens" ADD CONSTRAINT "mcp_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "agent_calls" (
    "id" TEXT NOT NULL,
    "who" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "reel_id" TEXT,
    "take_id" TEXT,
    "request" JSONB NOT NULL,
    "result" JSONB NOT NULL,
    "called_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_calls_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "agent_calls_tool_called_at_idx" ON "agent_calls"("tool", "called_at" DESC);

CREATE TABLE "mcp_oauth_pendings" (
    "id" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mcp_oauth_pendings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mcp_oauth_codes" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "client_id" TEXT NOT NULL,
    "redirect_uri" TEXT NOT NULL,
    "code_challenge" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mcp_oauth_codes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mcp_oauth_refreshes" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mcp_oauth_refreshes_pkey" PRIMARY KEY ("id")
);
