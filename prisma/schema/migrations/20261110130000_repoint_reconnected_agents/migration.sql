-- Data repair, no schema change.
-- Reconnecting a key-based agent created a new token and revoked the old one in one transaction,
-- but left projects and in-flight review batches on the revoked token, so the Player showed
-- "No agent". Follow each reconnect chain to the token that is still active and repoint them.
-- A replacement is the single token of the same user and kind created in the second before the
-- old one was revoked. Plain revokes have no such token and are left alone.

CREATE TEMP TABLE "reconnected_agents" ON COMMIT DROP AS
WITH RECURSIVE successor AS (
  SELECT old.id AS old_id, (array_agg(new.id))[1] AS new_id
  FROM "mcp_tokens" old
  JOIN "mcp_tokens" new
    ON new."user_id" = old."user_id"
   AND new."kind" = old."kind"
   AND new."id" <> old."id"
   AND new."created_at" BETWEEN old."revoked_at" - INTERVAL '1 second' AND old."revoked_at"
  WHERE old."revoked_at" IS NOT NULL
  GROUP BY old.id
  HAVING count(*) = 1
),
chain AS (
  SELECT old_id AS start_id, new_id AS current_id, 1 AS depth FROM successor
  UNION ALL
  SELECT chain.start_id, successor.new_id, chain.depth + 1
  FROM chain
  JOIN successor ON successor.old_id = chain.current_id
  WHERE chain.depth < 100
),
resolved AS (
  SELECT DISTINCT ON (chain.start_id) chain.start_id, chain.current_id AS active_id
  FROM chain
  JOIN "mcp_tokens" token ON token.id = chain.current_id
  WHERE token."revoked_at" IS NULL
    AND (token."expires_at" IS NULL OR token."expires_at" > now())
  ORDER BY chain.start_id, chain.depth DESC
)
SELECT start_id, active_id FROM resolved;

UPDATE "projects" project
SET "agent_connection_id" = moved.active_id
FROM "reconnected_agents" moved
WHERE project."agent_connection_id" = moved.start_id;

UPDATE "review_batches" batch
SET "agent_connection_id" = moved.active_id
FROM "reconnected_agents" moved
WHERE batch."agent_connection_id" = moved.start_id
  AND batch."status" <> 'delivered';
