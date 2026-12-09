-- MCP SSE sessions move out of process memory so they work across Cloudflare Worker isolates.
CREATE TABLE "mcp_sse_sessions" (
    "id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mcp_sse_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mcp_sse_messages" (
    "id" BIGSERIAL NOT NULL,
    "session_id" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mcp_sse_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "mcp_sse_sessions_expires_at_idx" ON "mcp_sse_sessions"("expires_at");

CREATE INDEX "mcp_sse_messages_session_id_id_idx" ON "mcp_sse_messages"("session_id", "id");

ALTER TABLE "mcp_sse_messages" ADD CONSTRAINT "mcp_sse_messages_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "mcp_sse_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Server-only, like every other application table: RLS on, no browser policies, no grants.
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['mcp_sse_sessions','mcp_sse_messages'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', table_name);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', table_name);
      EXECUTE 'REVOKE ALL ON SEQUENCE public.mcp_sse_messages_id_seq FROM anon';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', table_name);
      EXECUTE 'REVOKE ALL ON SEQUENCE public.mcp_sse_messages_id_seq FROM authenticated';
    END IF;
  END LOOP;
  REVOKE ALL ON SEQUENCE public.mcp_sse_messages_id_seq FROM PUBLIC;
END $$;
