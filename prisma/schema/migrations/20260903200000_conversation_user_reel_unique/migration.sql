-- Merge forked reel threads into the newest conversation, then enforce one thread per user+reel.

WITH ranked AS (
  SELECT
    id,
    user_id,
    reel_id,
    ROW_NUMBER() OVER (
      PARTITION BY user_id, reel_id
      ORDER BY
        (trigger_session_id IS NOT NULL) DESC,
        updated_at DESC,
        created_at DESC
    ) AS rn
  FROM "conversations"
  WHERE reel_id IS NOT NULL
),
dupes AS (
  SELECT
    newer.id AS dupe_id,
    keeper.id AS keeper_id
  FROM ranked newer
  INNER JOIN ranked keeper
    ON keeper.user_id = newer.user_id
    AND keeper.reel_id = newer.reel_id
    AND keeper.rn = 1
  WHERE newer.rn > 1
)
UPDATE "conversation_messages" AS messages
SET conversation_id = dupes.keeper_id
FROM dupes
WHERE messages.conversation_id = dupes.dupe_id;

DELETE FROM "conversations" AS conversations
USING (
  SELECT id
  FROM (
    SELECT
      id,
      ROW_NUMBER() OVER (
        PARTITION BY user_id, reel_id
        ORDER BY
          (trigger_session_id IS NOT NULL) DESC,
          updated_at DESC,
          created_at DESC
      ) AS rn
    FROM "conversations"
    WHERE reel_id IS NOT NULL
  ) ranked
  WHERE ranked.rn > 1
) AS extras
WHERE conversations.id = extras.id;

CREATE UNIQUE INDEX "conversations_user_id_reel_id_key" ON "conversations"("user_id", "reel_id");
