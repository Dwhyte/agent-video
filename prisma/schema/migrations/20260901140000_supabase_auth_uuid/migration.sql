-- Pre-beta: empty app tables, then convert user ids from cuid text to uuid.
ALTER TABLE "reels" DROP CONSTRAINT IF EXISTS "reels_user_id_fkey";
ALTER TABLE "assets" DROP CONSTRAINT IF EXISTS "assets_user_id_fkey";

TRUNCATE TABLE "reels" CASCADE;
TRUNCATE TABLE "assets";

DROP TABLE IF EXISTS "sessions";
DROP TABLE IF EXISTS "accounts";
DROP TABLE IF EXISTS "verifications";

TRUNCATE TABLE "users";

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_pkey";
ALTER TABLE "users" ALTER COLUMN "id" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "id" SET DATA TYPE UUID USING "id"::uuid;
ALTER TABLE "users" ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");

ALTER TABLE "reels" ALTER COLUMN "user_id" SET DATA TYPE UUID USING "user_id"::uuid;
ALTER TABLE "assets" ALTER COLUMN "user_id" SET DATA TYPE UUID USING "user_id"::uuid;

ALTER TABLE "reels"
  ADD CONSTRAINT "reels_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "assets"
  ADD CONSTRAINT "assets_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- auth + realtime exist on hosted Supabase, not on Prisma's shadow database.
DO $$
BEGIN
  IF to_regprocedure('auth.uid()') IS NULL THEN
    RAISE NOTICE 'Skipping auth.users FK and realtime policy (shadow database)';
    RETURN;
  END IF;

  ALTER TABLE public.users
    ADD CONSTRAINT users_id_fkey
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE CASCADE;

  EXECUTE $fn$
    CREATE OR REPLACE FUNCTION public.can_subscribe_realtime_topic(topic text)
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $body$
    DECLARE
      reel_prefix constant text := 'reels:';
      user_prefix constant text := 'users:';
      reel_id text;
      user_id uuid;
    BEGIN
      IF topic IS NULL OR auth.uid() IS NULL THEN
        RETURN false;
      END IF;

      IF topic LIKE reel_prefix || '%' THEN
        reel_id := substring(topic from char_length(reel_prefix) + 1);
        RETURN EXISTS (
          SELECT 1
          FROM public.reels
          WHERE id = reel_id
            AND user_id = auth.uid()
        );
      END IF;

      IF topic LIKE user_prefix || '%' THEN
        BEGIN
          user_id := substring(topic from char_length(user_prefix) + 1)::uuid;
        EXCEPTION
          WHEN invalid_text_representation THEN
            RETURN false;
        END;
        RETURN user_id = auth.uid();
      END IF;

      RETURN false;
    END;
    $body$;
  $fn$;

  REVOKE ALL ON FUNCTION public.can_subscribe_realtime_topic(text) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.can_subscribe_realtime_topic(text) TO authenticated;

  IF to_regclass('realtime.messages') IS NULL THEN
    RETURN;
  END IF;

  EXECUTE 'DROP POLICY IF EXISTS "authenticated can receive app broadcasts" ON realtime.messages';
  EXECUTE $pol$
    CREATE POLICY "authenticated can receive app broadcasts"
    ON realtime.messages
    FOR SELECT
    TO authenticated
    USING (
      extension = 'broadcast'
      AND public.can_subscribe_realtime_topic(realtime.topic())
    )
  $pol$;
END $$;
