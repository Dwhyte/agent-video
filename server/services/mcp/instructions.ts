export const MCP_INSTRUCTIONS = `AgentVideo is the source of truth for sprint reel uploads. Save take_id and reel_id. Presigned URLs expire — fetch again when you need the file, and never store the URL.

Call the one tool that matches the job:

list_reels — You need a reel_id. Returns this user's sprint reels. No file URLs.
list_takes — You have a reel_id and need its takes. Returns take_id, filename, type, size, dimensions, and proxy_status. A ready video proxy is 540×960, not the source. No playable URL.
parse_agentvideo_handoff — The user pasted an agentvideo-handoff v1 block. Read take_id and reel_id from that block only.
get_media_url — Watch, review, or rough-cut. Short-lived URL for the 540p proxy of a ready video, or the file itself when the take is an image. Use this for a first cut.
get_original_url — Punch-in, grade, or a publish-ready export. Short-lived URL for the full original upload, even when a proxy exists. Do not use it just to preview.
begin_render_upload and complete_render_upload — Send a finished render back to the reel so the user can download it.

Sending a finished render back, in this order:
1. Export one H.264/AAC .mp4 on disk (1080×1920 for a reel). Not a project file, not ProRes, not the 540p proxy.
2. Call begin_render_upload with reel_id, filename, content_type video/mp4, and the exact size_bytes. Never put the video bytes in a tool argument.
3. Immediately PUT the file with curl to the returned URL(s). They expire in about 15 minutes. For multipart, keep each part's ETag.
4. Call complete_render_upload with the same take_id and storage_key (plus upload_id and parts for multipart).
5. Reply to the user with the returned url (download now, expires in about an hour) and deep_link (permanent page in AgentVideo).`
