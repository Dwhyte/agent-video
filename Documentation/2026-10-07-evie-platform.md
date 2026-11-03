# Evie outside the app

**Date:** October 7, 2026, continued October 8  
**Who:** Darren, with Bernadette (Bernie) as the person the product is for  
**Repo this belongs to:** `/Users/manchild/code/NodeApps/AgentVideo`  
**This file:** the conversation, kept in order, then the plan that came out of it

The October 3 lock still lives in [product-focus.md](./product-focus.md) and [stack.md](./stack.md). This file does not replace them. It records a later conversation that disagrees with parts of that lock. Those disagreements are listed first so they are not lost.

Reference products from the chat, looked at so we would not copy them:

- [Space](https://spacefs.com/) — a cloud filesystem that shows up as a normal drive. People and agents share the same files.
- [One](https://getone.one/) — a Mac app (and iPhone inbox) that sits beside coding agents. It is not itself a coding agent.

The Laravel app that currently has the further-along MCP connector is `/Users/manchild/code/PHPApps/AgentVideo`. The plan at the bottom of this file said to grow this Nuxt repo as the server. The October 8 direction replaces that: Laravel is the API, Nuxt UI is the frontend. The working write-up is [2026-10-08-evie-direction.md](file:///Users/manchild/code/PHPApps/AgentVideo/Documentation/2026-10-08-evie-direction.md). Section 6 below is the conversation that made the change.

---

## Where this disagrees with the October 3 lock

| October 3 | Later conversation |
| --- | --- |
| Notion stays the sprint hub. Planning the month stays there. | Notion is Bernie's personal shelf for style, planning, and reel status. The product grows a simpler register inside Evie so a creator does not have to leave for that. She can keep Notion as a pointer at reel ids. |
| `stack.md` says do not add a desktop app or a native iOS uploader. | Desktop and phone are clients. A menu-bar presence and a phone inbox are how she starts and answers without opening a dashboard. The uploader can be a folder drop or a share, not only a page. |
| She opens this app to review and to land files. | The full window (web, or a desktop app with the same screens) is optional. Files landing on a reel start the process. She interacts from the agent she already has open, or from a still and a reply. |
| Signature style stays a written spec the cutting agent follows, not an in-app theme engine. | Same. Style is a field on the register that agents fetch. Evie stores it and hands it over. Evie does not execute it. |
| Do not add Laravel, Express, or GraphQL. Base is this Nuxt app. | October 7 night: port the MCP contract into this repo and do not restart on Laravel. October 8 afternoon reverses the server half. Laravel is the API. This repo's Nuxt UI is the frontend. See section 6. |
| A directory of clips was not designed. | Darren will specify what a directory means. A file is a take. A folder might be one reel, a shoot day, or library b-roll. Left open on purpose. |
| She films on her phone, then uploads into the app. The phone is an upload page, not a camera. | Evie can record the take. The reel starts when she hits record, and the clip is a take on that reel when she stops. |
| Library assets are reusable footage the agent can list. How she attaches them to the reel she just filmed was not a flow. | After the recording, she associates b-roll and GIFs with that reel. The library is the shelf for clips she will use again. One file can be on the reel, on the shelf, or both. |

---

## 1. Space, and Evie as a platform outside the app

### Darren

Check out [Space](https://spacefs.com/). Not to copy them. Feeling ambitious: Evie can be a true AI platform that sits outside of the app itself. That is where things are moving. Thoughts?

### What we said

Space did not ship an AI app with a file browser. It made the filesystem the product and let Finder, Premiere, and Claude Code be clients of the same drive. Files stream by byte range, a save shows up on every connected machine, and agents read and write the same paths a person uses. Their film line ("edit from anywhere, leave the SSDs behind") is that idea aimed at editorial storage.

Evie is already pointed at the same kind of move, with a different object.

The locked product says Bernie's strategy stays in her own model, the month was in Notion, the cut stays with Joan or Cursor, and this app is where files land and where she reviews. The stack line is the platform:

> Nuxt handles humans. Trigger.dev handles work. Supabase handles state. R2 handles bytes. MCP handles agents.

The Vue app is one client. MCP is the other, and it is the one that matters for the work. The tools are a control plane: identity of a reel, a policy for who may see the master, a short-lived way to read bytes, and a transaction for writing a cut back. Connecting Grok, Codex, and ChatGPT is the onboarding. Space's onboarding is "it shows up in Finder." Evie's is "it shows up in the agent you already talk to."

The reel is the object worth being outside the app. A reel has a slug, a brief, takes, a shadow versus a master, a note on a frame, a render that comes back as a new version, and a record of which agent touched it. A filesystem cannot hold the rules Evie already cares about:

- A chat agent may watch the 540p shadow. The cutting agent may fetch the original. That is a capability, not a folder name someone has to remember.
- URLs expire. The durable thing is `take_id`. The next read mints a new URL.
- A review note is a playhead time plus text. A drive can store the mp4. It cannot seek.
- Sending a cut back is `begin_render_upload`, then PUT, then `complete_render_upload`, then a deep link. Dropping `final.mp4` in a folder and hoping someone notices is the failure mode this replaces.

Becoming the drive would mean competing with Space and LucidLink on FUSE, Premiere, and terabytes. That is their film product. Evie's is the governed reel those tools are bad at.

What "outside the app" means from here:

1. **Principals, not one bearer token.** One connection today can call every tool, and the server instructions ask the model to behave. Maya may write the brief and read the shadow. Joan may fetch the original and return a render. A chat agent never sees the 4K. Those should be credentials with scopes.
2. **Human screens are clients of tools.** The week board is `upsert_brief` plus status. Cut review is `add_note` at a timestamp. The agent record is the `AgentCall` log. Once those exist as MCP tools, Maya and Joan can finish a week without opening Evie.
3. **Push, not polling.** Realtime already tells the browser when a proxy is ready. The agent should hear the same facts: shadow ready, note left, render landed.
4. **One object model, many shells.** Grok, Claude, Cursor, the phone, and the register all read and write Reel, Take, Brief, Note, and Render.

Evie gets stronger the less it tries to host the model. Maya still writes in Maya's tool. Joan still cuts in Joan's tool. The thing that sits outside the Vue app is the reel service: who may see which bytes, what the brief says, what she marked on the cut, and the audit of what the agents actually received.

---

## 2. The register, the frame, and One

### Darren

Yes, this is the direction.

Notion is Bernie-specific. She uses it to store her style, planning, and the rest. We could build that in as well, because why jump to Notion? Not as complex as Notion, but an area similar. She treats it as her database for all these reels: when it is going live, complete, reel id, signature style, and so on.

A lot of apps are pushing toward desktop and mobile. Web apps are still strong. This one can be a desktop app and a mobile app that also sits in the background. What if your folder on the desktop, or the videos on the iPhone, is what you manage, and you open the video and denote right on top of it?

On desktop, the reel sits at a default size inside a canvas (the Evie video frame), with Evie's controls and options on the left. We denote and comment, and use other functions, in real time while it is playing. When we comment on a particular part, playback stops and we send the message, a screenshot, and the timestamp to the agent of our choice. MCPs kick off.

Look at [One](https://getone.one/) for the context. The screenshots were One's floating card ("Which layout for the pricing page?" with numbered replies, one marked recommended) and the iPhone card ("Add Stripe checkout" finished, with "Open a pull request" and "Show me the diff"), plus the dots at the edge of the screen.

### What we said

One is the missing half. Space is the shared place the work lives. One is the thin presence on the edge of the screen so a person can answer an agent without going to find it. One is explicit that it is not another coding agent. Claude Code and Codex still write the code. One puts a dot on the edge of the screen, stacks their questions in an inbox, and lets you answer with a key or from the phone.

**Notion was Bernie's shelf.** The October 3 doc kept Notion because that is where she already plans. That is her habit, not the product. A creator should not leave Evie to remember whether `BUILD-02` is filmed, approved, or posted, or to find the signature style the cutter is supposed to follow.

What she uses Notion for is a register. A reel row with a stable id, a status (`draft`, `ready`, `approved`, `filmed`, `posted`), a date, a keyword, the brief, and a style spec the agents read. Scan the month, open a row, toggle it. A carousel is a row that never gets a video. That is enough of a database. Pages, relations, and a second copy of the script stay out.

Signature style belongs on that register as text the cutting agent fetches. Evie stores it and hands it over. Evie does not become a theme engine. Bernie can keep Notion as a pointer at those reel ids. Everyone else never has to open it.

**The frame.** Evie's version of One uses a frame instead of a terminal. The desktop app sits beside the work. A reel opens at 9:16 in a canvas, the Evie frame, with controls on the left: status, style, takes, and the agents she can send to. The video plays in Evie's player, so the playhead belongs to Evie.

A comment is a gesture on that frame:

1. She hits the moment.
2. Playback pauses on that frame.
3. She writes the note and chooses the agent.
4. Evie sends the text, the timestamp, a still of that frame, and the reel and take ids.
5. The agent answers through the connector it already has. Joan fetches the original if the note is a punch-in. Maya reads the shadow. The reply comes back as a card: the new cut is ready, or a question with two or three replies she can tap.

That is `add_note` from the cut-review plan, plus a still and a chosen recipient. MCP is the dispatch. The web app, the menu-bar app, and the phone are three clients of that same send.

The left rail is the register, not a second editor. Version A and version B, when they come back, play on that same playhead.

**Opening a file and denoting on it** means the file enters Evie's library and plays in that frame. The note sticks to the take and the playhead, which is what the cutting agent can read on the next pass. Drawing on top of QuickTime or another player looks similar and then falls apart, because Evie would not own the clock it is commenting on. iOS will not let you draw on the Photos app. Share a video into Evie, or open a reel already there, and mark it in the frame. One's phone is an inbox, not an overlay on other apps. Evie's phone should work the same way.

**Background versus foreground.** The background app is the inbox and the dots. It watches for "shadow is ready," "Joan uploaded a cut," "Maya needs a yes on this line." The foreground app is the frame. Marking a moment wants a picture, a pause, and a clock. That part is a window. Web stays the easy place to ship upload and the register. Desktop and phone are how review stops feeling like a website you have to go open.

---

## 3. Same place, and never having to open the app

### Darren

This can blow up. Your reels on your computer or phone are in the same place. Evie can just upload them (a file, files, or a directory — "I'll talk more about that"), then start the process.

You do not ever have to actually open the web app, or the desktop app (even if we make the desktop app an identical interface to the web app), to start the process and interact with your reel videos.

The screenshot in the chat was Aaron Francis quoting Jon Yongfook: "Anyone can build a 1x vanilla SaaS now. Go 10x or go home." Aaron's line over it: "You mustn't be afraid to dream a little bigger, darling."

### What we said

The window that looks like the site is the ordinary version. The version that spreads is the one where the reel already lives in one place, a file landing on it starts the work, and you deal with it from the agent and the phone you already have open.

The computer folder and the camera roll are both inboxes into that same reel. Evie uploads the file, the batch, or the directory, the shadow gets made, and the agents who are connected can see it. Nothing about that step needs a dashboard. Telling Maya "BUILD-02 is in the folder," or dropping the clips on a reel, is enough for `list_takes` and `get_media_url` to be true. The process started because the files arrived, not because somebody opened Evie.

Interacting stays that thin. "What's ready to post?" is a question to the agent, and the register answers. "Joan, cut this" is a send. When a human has to look, the thing that shows up is a still, a timestamp, and a reply, on the edge of the screen or on the phone. She answers, the note goes to the agent she picked, and MCP runs.

The full frame, the same layout as the site, is there for the sitting-down pass, when she wants the 9:16 canvas and the left rail. It is optional for starting and for most of the back-and-forth.

A desktop app with the same screens as the website is still a SaaS you go open. Evie as the process on the reel means the files, the status, and the agents stay in step whether or not that window exists.

A directory is the piece to be careful with, and Darren is coming back to it. A file maps cleanly onto a take. A folder might be one reel, a shoot day, or a pile of b-roll for the library, and those are different starts. The upload can be dumb and fast. What makes it Evie is that the files join a reel id and a status, and an agent can be told to go. A folder sync that only mirrors bytes is a drive. The process starting is the product.

---

## 4. Bernie's cut loop, and which stack

### Darren

This can be done. Gotta believe in myself. This feels revolutionary and very different.

Bernie is also perfecting letting an LLM, via her Grok bot, drive a Cursor agent that builds her reels: edited cuts, trims, GIFs (her picks), style, and the rest. It is so good. She does not have to mess with big editing tools anymore.

The tech stack needs to be part of this. Repos compared:

- `/Users/manchild/code/LFactor/realApps/nodeApps/brainer` — monorepo, not a favorite because the API is Express
- `/Users/manchild/code/LFactor/brainerProNuxt` — Nuxt monorepo (`apps/web`, `apps/jobs`, `apps/edge`, packages for `db`, `core`, `ui`)
- `/Users/manchild/code/PHPApps/my-lara-turbo-stack` — Laravel GraphQL API plus a Vue SPA. Would use Nuxt and Nuxt UI instead of the frontend currently in it
- `/Users/manchild/code/PHPApps/brainerTurboGraphql` — same Laravel GraphQL plus Vue SPA shape, Brainer-specific
- `/Users/manchild/code/PHPApps/AgentVideo` — the Laravel + Inertia app. Further along on the MCP connector
- `/Users/manchild/code/NodeApps/AgentVideo` — this repo. Not as fully coded as the Laravel app, but the idea. Could become a monorepo with a desktop app and, later, a mobile app

Also: is there a good desktop shell for Vue 3? Laravel is amazing, maybe better as an API. Then again a pure TypeScript app could be better, like this Node repo.

### What we said

Bernie's loop is the proof. Grok writes, Cursor cuts, trims, and lays in the GIFs and the style, and she never opens Premiere. Evie is the place those reels live and the way that loop starts from a file. Frame.io stores cuts. One sits next to coding agents. Neither one is a reel register that a Grok bot and a Cursor agent already share.

**Build on this Nuxt repo. Do not start a new Laravel API.**

This repo is already the product that was written down: Nuxt 4, Nuxt UI, tRPC, Prisma, Supabase, Trigger, R2, and an MCP server. It is client-rendered (`ssr: false`) with the MCP toolkit wired in. The Laravel app is ahead on the connector that matters right now: `begin_render_upload`, `complete_render_upload`, the handoff parser, and the Grok OAuth setup on the MCP page. That behavior is the asset to port. The Inertia site around it is a Stage 1 shell.

Laravel-as-API is a stack we already know how to run (`my-lara-turbo-stack`, `brainerTurboGraphql`: Laravel GraphQL in `apps/api`, a Vue SPA in `apps/frontend`). It splits UI from server, which a desktop app needs. It is the wrong split for Evie. PHP would own the reel and MCP, Node would own Trigger and ffmpeg, and GraphQL would be a third dialect next to tRPC and MCP. The Express Brainer monorepo has a useful `apps/` and `packages/` layout and an API we do not want to live in.

A TypeScript service lets the web window, the desktop shell, and the phone call one router, and lets Grok call the same rules through MCP. `brainerProNuxt` is the monorepo shape to copy. Leave Express and GraphQL in those other repos.

`stack.md` in this repo already says do not add Laravel, Express, or a second queue. The October 7 conversation agrees, and adds the desktop client that `stack.md` had ruled out.

### MCP contract to port from the Laravel app

This repo already has list and fetch tools (`list_reels`, `list_takes`, `list_projects`, `get_media_url`, `get_original_url`, plus health checks). The Laravel server at `app/Mcp/Servers/AgentVideoServer.php` is the contract to catch up to:

- `parse_agentvideo_handoff` — read `take_id` and `reel_id` from an agentvideo-handoff v1 block
- `begin_render_upload` / `complete_render_upload` — Joan sends one H.264/AAC mp4 back. Bytes never go in a tool argument. Presigned PUT, then complete, then a download URL and a deep link
- The written tool instructions: shadow for watch and rough-cut, original for punch-in, grade, and publish-ready export. Chat agents do not get the raw file
- Scoped credentials, when we get there: one Grok connector must not be able to pull masters
- The connector setup Bernie already uses (replace the existing Evie connector, Streamable HTTP, not a second STDIO process)

Until those match, the Laravel app stays the reference. Do not keep growing its Inertia UI as the product.

---

## 5. Record the take, then the rest of the post

### Darren

October 8. Bernie brought up recording. What if Evie is end to end, and she records the video in Evie from the start?

Then: she has b-roll and GIFs she wants to associate with the reel she just finished recording. We talked about a library for that. How does that flow, from the phone and from the desktop?

### What we said

**The recording is the first take.** Today a reel starts only after a file already exists somewhere else. If the reel lives in Evie, the recording is the first take on that reel. She opens a reel that already has a name, a status, and a brief. She hits record. The phone is a 9:16 camera aimed at that reel. When she stops, the clip has a take id, the shadow queues, and the agents who are connected can see it. There is no share sheet and no separate upload step. The process started because she recorded, the same way it starts when a file lands.

The phone is the camera. A desktop window can record a screen or a webcam later. The review frame stays the other end of the same reel: she records into it, and she marks the cut that comes back. Those are two uses of the 9:16 frame.

Evie does not try to replace the phone's camera. The recording surface is a vertical preview, a record button, and the reel she already picked. Each press is another take on that same reel. The brief, or the spoken lines, can sit on screen while she records. Filters, a timeline, and trimming stay out. The cutting agent still cuts.

Footage she already has still uploads. The camera roll and a file drop are the path for clips that were not filmed in Evie. They are not how a new reel has to begin.

**B-roll and GIFs are the rest of that post.** The recording is the talking-head. The clips she wants in the cut have to show up with it. If they only land in a general library, the cutting agent has to guess which GIF belongs to this reel. If they only live on the reel, a clip she will use again cannot be found next time.

A file can sit in either place, or both:

| Place | What it holds |
| --- | --- |
| On the reel | What the cutting agent should use for this post. The take she just recorded, plus the b-roll and GIFs she associates with it. |
| In the library | Footage that outlives one reel. Screen captures, product shots, GIFs she reaches for more than once. |

The bytes stay in one object. Associating a library clip with a reel is a link, not a second upload. Listing the reel returns the recording and every clip she associated with it. Listing the library returns the shelf, including which reels a clip has already been used on.

The index stays plain: filename, type, duration, dimensions, file size, and which reel it was filed under. No tags, no transcript, no search over the pixels. The cutting agent still chooses what goes in the cut. Evie holds the files and hands back the URLs.

A GIF or still is stored as itself and handed over at the original. There is no shadow. B-roll video is treated like the talking-head: a small proxy to watch, and the original to cut.

**Phone and desktop do different jobs with the same reel.**

Right after she stops recording, the phone is still on that reel. The next gesture is whether anything else belongs on this one. She picks from the camera roll. Each pick is filed on the reel she just filmed. She can also keep a clip, which puts it on the shelf. A one-off GIF stays on the reel only. She is not asked to organize a library while she is holding the phone.

The desktop is where the shelf is a place she can see. She can drop files onto the open reel and they file onto that post. She can drop files onto the shelf when they are not for today. She can pull a clip she kept onto this reel without uploading it again. A folder still means "these files." The open reel decides whether they belong to the post or to the shelf. What a directory means on its own is still open.

The agent does not browse the phone. It lists the reel and receives the talking-head plus whatever she associated. It can list the shelf when she asks for a clip she did not attach yet.

### Phase

Not assigned. Darren was not sure where this sits, so it is not a new number in the order below.

It is not part of the connector port. That work landed separately, and this section does not change it. It is also not the directory decision, which is still his next call.

It belongs with the phone client and with "files arrived," because recording is another way a take joins a reel id, and the clips she associates are the gather half of that. It changes the October 3 line that the phone is only an upload page. It does not have to wait for the menu-bar app. The recording surface and "anything else for this reel?" can exist on the phone as a client of the same reel. The desktop shelf can exist in the window before Tauri watches a folder.

---

## 6. Laravel API, Nuxt UI, one repo Cloud can see

### Darren

October 8, afternoon. Bernie wants the phone to be the place a reel starts. Record, then add the GIFs and b-roll in the same app. Could the web app do it? Inertia feels slower. Maybe Laravel as the API and Nuxt as the frontend, and desktop and mobile later.

Then Fabric (`fabric.so`). One design on the phone, the site, and the desktop window. A plus button for camera, upload, and link, saved into a space. Official apps: browser extension, desktop, mobile, CLI. The desktop is the same screens, "Log in using your Browser," and a folder in Finder. The network tab shows `GET https://api.fabric.so/v2/user/me` from the page on `fabric.so`, with a session cookie and `Device: web`.

The stack from here: Laravel API, frontend Nuxt with Nuxt UI. Document it. The monorepo directory is Evie, with the Laravel API and the Nuxt frontend, so Laravel Cloud can pick them up. More apps can be added beside them later.

### What we said

Safari on the phone can record into the 9:16 frame. The tab has to stay in front, and a home-screen icon is the unreliable camera. Adding GIFs and b-roll from the camera roll is the solid half. The first page is that reel: pale canvas, the picture centered, one plus. The sheet is Record, Add clips, Upload. The reel is already chosen. Also keep puts a clip on the shelf. The bytes stay one object.

Inertia is not what makes the app feel slow. The pages are the part that will not travel into a desktop window or a phone shell. Nuxt UI will, once it is a client of the API. Nuxt does not share components with Expo. A store app that should look like the site is Capacitor around the same Vue. Expo means building the screens again in React.

Fabric's request is a separate API, not a Next server. The site is a client. Evie takes that split and already has the API. This Laravel app owns the reel, the upload, the shadow dispatch, and MCP. The Nuxt repo is the Nuxt UI to point at it. The Nitro MCP port stays a reference. Two owners of `Take` will drift.

Laravel Cloud detects top-level directories and deploys Laravel and Nuxt as separate applications from one repository. The git root is Evie. `backend` is the Laravel API. `frontend` is Nuxt UI. Each is its own Cloud application, environment, and domain. `desktop` and `mobile` are later top-level directories, added when those clients exist. A Tauri, Electron, or Capacitor binary is not a Cloud site.

The full write-up, including the order of work, is [2026-10-08-evie-direction.md](file:///Users/manchild/code/PHPApps/AgentVideo/Documentation/2026-10-08-evie-direction.md).

---

## Plan

Superseded by section 6 and by `Documentation/2026-10-08-evie-direction.md` in the Laravel repo. Kept below as the October 7 night plan. Do not follow it where it says this Nuxt app is the server, or where it says not to use Laravel as the API.

### The October 7 service, superseded

### The service

One Nuxt / Nitro process in this repo:

- tRPC for human clients
- MCP for agents, calling the same services
- Trigger for `create-shadow` (ffprobe + ffmpeg). Railway does not run ffmpeg
- Supabase for state. R2 for bytes
- The reel register on the same `Reel` row: id, slug, status, date, keyword, brief, signature style as text

Every screen is a client of that. The process starts when files join a reel id, not when a page opens.

### The monorepo, when we split it

Copy the shape of `brainerProNuxt`, not the Express Brainer repo and not the Laravel GraphQL turbos.

- `apps/web` — the optional window. Nuxt UI. The register, and the frame when she wants to sit with a cut
- `packages/ui` — the Vue 3 frame, the comment gesture, the reel row. Web and desktop both render it
- `packages/core` — reel rules: status, who may see the original, what a comment sends
- `apps/desktop` — Tauri, added when a folder drop needs a menu-bar process. It does not get its own API
- Phone later. The inbox first. Same server

Do this split when a second client exists. Until then, keep shipping in the single Nuxt app so the move is not a rewrite.

### Desktop

[Tauri 2](https://v2.tauri.app/) with a Vue 3 + Vite frontend. Vue components from `packages/ui` drop in. The binary stays small. The plugins we need are the tray, notifications, and the file system, so a directory can be watched and uploaded without opening a site. Very little Rust.

Nuxt does not go inside the desktop binary. Nuxt is the server and the website. The desktop app imports the shared Vue UI and talks to the same host.

Electron is the fallback if we refuse Rust and accept a Chromium app in the menu bar. There is no Nuxt-desktop framework worth adopting.

The phone waits. When it comes, it is the inbox (a notification, the still, the question, a reply). The frame can be the same Vue UI in Capacitor, or a small native card. It calls the same server. It does not overlay the Photos app.

### What a comment sends

Text, timestamp, still, `reel_id`, `take_id`, and the agent she picked. Playback is paused on Evie's clock. MCP dispatches. The reply returns as a card, not as a new website session.

### What we are not doing

- A second copy of the website as the desktop product
- Evie as the model, the chat, or the editor. Bernie's Grok bot and the Cursor cutter stay where they are
- Evie as a FUSE drive or a Premiere volume
- Laravel, Express, or GraphQL as the Evie API. Reversed in section 6: Laravel is the API. Express and GraphQL stay out.
- An in-app theme engine that "applies" signature style. Style is text on the reel
- Notion sync. Notion may point at a reel id. Evie owns the row
- Designing directory upload until Darren says what a folder means
- A camera app inside Evie. Recording is a preview, a record button, and the reel she already opened. The cut still happens in the cutting agent
- Numbering the record-and-attach flow until we decide its phase. Section 5 records it and leaves the order alone

### Order

1. Treat this file as the direction. Update `product-focus.md` and `stack.md` only when we mean to change the October 3 lock (Notion, desktop, "do not add a desktop app").
2. Port the Laravel MCP contract into `server/mcp/` until render upload and the handoff parser match, including the shadow-versus-original rule.
3. Put the reel register on the reel: status, date, style text, brief. Agents can read it without a page.
4. Make "files arrived" start the shadow and the handoff. The page is one way to upload, not the only way.
5. Add the comment gesture on the web frame first (pause, still, timestamp, chosen agent), since that is the product and it does not need Tauri.
6. Add Tauri when a folder on the machine has to upload and the dots have to sit in the menu bar.
7. Phone inbox after a person is actually answering cards from somewhere that is not the website.
8. Directory semantics when Darren defines them.

Recording the take in Evie, and associating b-roll and GIFs with that reel, is section 5. It is not step 9. The phase is still open.

### Left open on purpose

Darren said he will talk more about uploading a file, files, or a directory. Do not invent that model in the meantime. A file is a take. The folder's meaning is his next call.

The record-and-attach flow is written down in section 5 and is not given a phase. Do not build it as the next numbered step unless Darren says where it goes.
