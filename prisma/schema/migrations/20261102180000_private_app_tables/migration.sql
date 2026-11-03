-- Application data is accessed by the server through Prisma, never by browser Data API roles.
DO $$
DECLARE
  app_table text;
  browser_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY[
    '_prisma_migrations', 'agent_calls', 'assets', 'conversation_messages',
    'conversations', 'mcp_oauth_codes', 'mcp_oauth_pendings', 'mcp_oauth_refreshes',
    'mcp_tokens', 'pins', 'reels', 'run_events', 'runs', 'signature_books',
    'source_clips', 'studio_projects', 'studio_reels', 'takes', 'taste_log_entries',
    'users', 'version_clip_notes', 'versions'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC', app_table);
    FOR browser_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM %I', app_table, browser_role);
    END LOOP;
  END LOOP;

  REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL PRIVILEGES ON TABLES FROM PUBLIC;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL PRIVILEGES ON SEQUENCES FROM PUBLIC;

  FOR browser_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
    EXECUTE format('REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM %I', browser_role);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL PRIVILEGES ON TABLES FROM %I', browser_role);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL PRIVILEGES ON SEQUENCES FROM %I', browser_role);
  END LOOP;
END $$;
