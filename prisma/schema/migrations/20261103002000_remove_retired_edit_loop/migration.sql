BEGIN;

-- Abort instead of silently discarding any old edit-loop content in another environment.
-- Signature books are retired configuration, not review content.
DO $$
DECLARE table_name text; has_rows boolean;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['legacy_reels','versions','source_clips','runs','run_events','pins','assets','taste_log_entries','version_clip_notes'] LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I LIMIT 1)', table_name) INTO has_rows;
    IF has_rows THEN
      RAISE EXCEPTION 'Retired table % still contains content. Export and review that content before applying this cleanup.', table_name;
    END IF;
  END LOOP;
END $$;

DROP TABLE public.taste_log_entries;
DROP TABLE public.version_clip_notes;
DROP TABLE public.run_events;
DROP TABLE public.runs;
DROP TABLE public.pins;
DROP TABLE public.versions;
DROP TABLE public.source_clips;
DROP TABLE public.assets;
DROP TABLE public.legacy_reels;
DROP TABLE public.signature_books;

DROP TYPE "ReelStatus";
DROP TYPE "RunKind";
DROP TYPE "RunStatus";
DROP TYPE "RunPhase";
DROP TYPE "SourceClipIngestState";
DROP TYPE "RunEventKind";
DROP TYPE "RunEventAuthor";
DROP TYPE "VersionSource";
DROP TYPE "PinActionTag";
DROP TYPE "PinStatus";
DROP TYPE "SourceClipKind";
DROP TYPE "SignatureBookOwnerType";
DROP TYPE "SignatureBookMode";

UPDATE public.reels SET keyword = upper(phase::text)::"ReelKeyword" WHERE keyword IS NULL AND phase IS NOT NULL;
ALTER TABLE public.reels DROP COLUMN phase, DROP COLUMN step;
DROP TYPE "StudioPhase";
ALTER TYPE "StudioReelStatus" RENAME TO "ReelStatus";

-- Keep conversations and message content; retire Trigger session and editor UI metadata.
ALTER TABLE public.conversations DROP COLUMN trigger_session_id, DROP COLUMN last_event_id;
ALTER TABLE public.conversation_messages DROP COLUMN reasoning, DROP COLUMN parts;
DO $$
DECLARE mapping text[]; item record;
BEGIN
  FOREACH mapping SLICE 1 IN ARRAY ARRAY[
    ['conversations','agent_conversations'],
    ['conversation_messages','agent_conversation_messages']
  ] LOOP
    FOR item IN SELECT conname FROM pg_constraint WHERE conrelid = to_regclass('public.' || mapping[1]) LOOP
      IF starts_with(item.conname, mapping[1] || '_') THEN
        EXECUTE format('ALTER TABLE public.%I RENAME CONSTRAINT %I TO %I', mapping[1], item.conname, mapping[2] || substring(item.conname from length(mapping[1]) + 1));
      END IF;
    END LOOP;
    FOR item IN SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = mapping[1] LOOP
      IF starts_with(item.indexname, mapping[1] || '_') THEN
        EXECUTE format('ALTER INDEX public.%I RENAME TO %I', item.indexname, mapping[2] || substring(item.indexname from length(mapping[1]) + 1));
      END IF;
    END LOOP;
    EXECUTE format('ALTER TABLE public.%I RENAME TO %I', mapping[1], mapping[2]);
  END LOOP;
END $$;
ALTER TABLE public.agent_conversations ADD COLUMN title TEXT NOT NULL DEFAULT 'Reel assistant';
UPDATE public.agent_conversations c SET reel_id = NULL WHERE reel_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reels r WHERE r.id = c.reel_id);
ALTER TABLE public.agent_conversations ADD CONSTRAINT agent_conversations_reel_id_fkey FOREIGN KEY (reel_id) REFERENCES public.reels(id) ON DELETE SET NULL ON UPDATE CASCADE;

-- Table renames retain RLS and existing grants. Only current review reels authorize channels.
DO $$
BEGIN
  IF to_regnamespace('auth') IS NULL THEN RETURN; END IF;
  EXECUTE $function$
    CREATE OR REPLACE FUNCTION public.can_subscribe_realtime_topic(topic text)
    RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
    AS $body$
    BEGIN
      IF topic IS NULL OR auth.uid() IS NULL THEN RETURN false; END IF;
      IF topic LIKE 'users:%' THEN RETURN substring(topic from 7) = auth.uid()::text; END IF;
      IF topic LIKE 'reels:%' THEN
        RETURN EXISTS (
          SELECT 1 FROM public.reels r JOIN public.projects p ON p.id = r.project_id
          WHERE r.id = substring(topic from 7) AND p.user_id = auth.uid() AND r.deleted_at IS NULL
        );
      END IF;
      RETURN false;
    END;
    $body$;
  $function$;
  REVOKE ALL ON FUNCTION public.can_subscribe_realtime_topic(text) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.can_subscribe_realtime_topic(text) TO authenticated;
END $$;

COMMIT;
