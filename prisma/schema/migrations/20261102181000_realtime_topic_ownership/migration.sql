DO $$
BEGIN
  IF to_regnamespace('auth') IS NULL THEN
    RETURN;
  END IF;

  EXECUTE $function$
    CREATE OR REPLACE FUNCTION public.can_subscribe_realtime_topic(topic text)
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $body$
    DECLARE
      requested_reel_id text;
      requested_user_id uuid;
    BEGIN
      IF topic IS NULL OR auth.uid() IS NULL THEN
        RETURN false;
      END IF;

      IF topic LIKE 'reels:%' THEN
        requested_reel_id := substring(topic from 7);
        RETURN EXISTS (
          SELECT 1 FROM public.reels AS owned_reel
          WHERE owned_reel.id = requested_reel_id
            AND owned_reel.user_id = auth.uid()
        );
      END IF;

      IF topic LIKE 'users:%' THEN
        BEGIN
          requested_user_id := substring(topic from 7)::uuid;
        EXCEPTION WHEN invalid_text_representation THEN
          RETURN false;
        END;
        RETURN requested_user_id = auth.uid();
      END IF;

      RETURN false;
    END;
    $body$;
  $function$;

  REVOKE ALL ON FUNCTION public.can_subscribe_realtime_topic(text) FROM PUBLIC;
  REVOKE ALL ON FUNCTION public.can_subscribe_realtime_topic(text) FROM anon;
  GRANT EXECUTE ON FUNCTION public.can_subscribe_realtime_topic(text) TO authenticated;
END $$;
