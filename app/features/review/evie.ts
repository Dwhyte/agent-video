import { formatFileSize } from "../../lib/folderMedia";
import { looksLikeStyleRef } from "../../lib/pickReel";

/**
 * Evie's setup messages at the top of a reel's Notes: what was uploaded, which file is the reel,
 * and who cuts it. A folder with several videos asks which one is the reel once they've landed.
 * Nothing here is stored. Every line is read from the reel's saved state (or the
 * upload still running in this tab), so it stays right on every device through the existing
 * TakeUpdated / ProjectReviewUpdated broadcasts.
 */

export type EvieChoice = { id: string; name: string; kind: string };

export type EvieMessage = {
  id: string;
  status: "done" | "waiting";
  text: string;
  /** Agents to pick from, as buttons under the message. */
  choices?: EvieChoice[];
  /** No agents connected yet: a link to Connections instead of choices. */
  connect?: boolean;
  /** A small button beside the status, e.g. Change on the reel line. */
  action?: { id: "change-reel"; label: string };
};

export type EvieFile = { name: string; mediaType: string; sizeBytes: number };

/** This tab's upload, while it runs. */
export type EvieLocalUpload = {
  files: EvieFile[];
  reelName: string | null;
  done: boolean;
};

export type EvieInput = {
  /** Files already saved on the reel. */
  files: EvieFile[];
  /** Filename of the reel (the original video), when there is one. */
  reelName: string | null;
  /** Several videos and nobody has said which is the reel yet. */
  needsReelPick: boolean;
  agent: { name: string } | null;
  connections: EvieChoice[];
  /** Notes have gone to an agent at least once. */
  hasRounds: boolean;
  local: EvieLocalUpload | null;
};

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

function isGif(file: EvieFile): boolean {
  return file.mediaType === "image/gif" || file.name.toLowerCase().endsWith(".gif");
}

/** "3 videos, 8 images, 7 GIFs": only the kinds that are there. */
export function fileBreakdown(files: EvieFile[]): string {
  let videos = 0;
  let images = 0;
  let gifs = 0;
  let audio = 0;

  for (const file of files) {
    if (isGif(file)) {
      gifs += 1;
    } else if (file.mediaType.startsWith("video/")) {
      videos += 1;
    } else if (file.mediaType.startsWith("image/")) {
      images += 1;
    } else if (file.mediaType.startsWith("audio/")) {
      audio += 1;
    }
  }

  return [
    videos ? plural(videos, "video") : null,
    images ? plural(images, "image") : null,
    gifs ? plural(gifs, "GIF") : null,
    audio ? plural(audio, "audio file") : null,
  ]
    .filter(Boolean)
    .join(", ");
}

function filesLine(files: EvieFile[], uploading: boolean): string {
  const bytes = formatFileSize(files.reduce((sum, file) => sum + file.sizeBytes, 0));
  const verb = uploading ? "Uploading" : "Uploaded";

  if (files.length === 1) {
    return `${verb} ${files[0]!.name} · ${bytes}.`;
  }

  const breakdown = fileBreakdown(files);

  return `${verb} ${plural(files.length, "file")} · ${bytes}${breakdown ? ` (${breakdown})` : ""}.`;
}

function isVideo(file: EvieFile): boolean {
  return file.mediaType.startsWith("video/");
}

function names(list: string[]): string {
  return list.length <= 2 ? list.join(" and ") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}

/** "IMG_4471.MOV is your reel. broll_desk.MOV is B-roll. Editing Style.MP4 guides the look." */
function reelLine(reelName: string, files: EvieFile[]): string {
  const others = files.filter((file) => isVideo(file) && file.name !== reelName).map((file) => file.name);

  if (others.length === 0) {
    return files.length === 1 ? `${reelName} is your reel.` : `${reelName} is your reel. Everything else is an asset.`;
  }

  const style = others.filter(looksLikeStyleRef);
  const broll = others.filter((name) => !looksLikeStyleRef(name));

  return [
    `${reelName} is your reel.`,
    broll.length ? `${names(broll)} ${broll.length === 1 ? "is" : "are"} B-roll.` : null,
    style.length ? `${names(style)} ${style.length === 1 ? "guides" : "guide"} the look.` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

export function evieMessages(input: EvieInput): EvieMessage[] {
  const uploading = Boolean(input.local && !input.local.done);
  // While this tab uploads, its own list is the whole picture; the server only has what landed.
  const files = input.local && input.local.files.length >= input.files.length ? input.local.files : input.files;
  const videoCount = files.filter(isVideo).length;

  if (files.length === 0) {
    return [];
  }

  const messages: EvieMessage[] = [{ id: "evie-files", status: uploading ? "waiting" : "done", text: filesLine(files, uploading) }];

  if (videoCount === 0) {
    messages.push({
      id: "evie-reel",
      status: "waiting",
      text: "There's no video in this reel, so there's nothing to review. Start a new reel with your video.",
    });
    return messages;
  }

  // Several videos: the pick waits until they've all landed.
  if (videoCount > 1 && (uploading || input.needsReelPick)) {
    if (!uploading) {
      messages.push({
        id: "evie-reel",
        status: "waiting",
        text: "Pick which video is your reel. They're in the player. The other videos become B-roll.",
      });
    }

    return messages;
  }

  const reelName = input.local?.reelName ?? input.reelName;

  if (!reelName) {
    return messages;
  }

  messages.push({
    id: "evie-reel",
    status: "done",
    text: reelLine(reelName, files),
    ...(videoCount > 1 && !input.hasRounds ? { action: { id: "change-reel" as const, label: "Change" } } : {}),
  });

  if (!input.agent) {
    messages.push(
      input.connections.length > 0
        ? { id: "evie-agent", status: "waiting", text: "Who should cut it?", choices: input.connections }
        : { id: "evie-agent", status: "waiting", text: "Who should cut it? Connect an agent first.", connect: true },
    );
    return messages;
  }

  messages.push({ id: "evie-agent", status: "done", text: `${input.agent.name} will cut it.` });

  return messages;
}
