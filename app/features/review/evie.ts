import { formatFileSize } from "../../lib/folderMedia";

/**
 * Evie's setup messages at the top of a reel's Notes: what was uploaded, which file is the reel,
 * and who cuts it. Nothing here is stored. Every line is read from the reel's saved state (or the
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
  agent: { name: string } | null;
  connections: EvieChoice[];
  /** Notes have gone to an agent at least once. */
  hasRounds: boolean;
  /** The version the agent will send back next, e.g. "V1". */
  nextLabel: string;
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

export function evieMessages(input: EvieInput): EvieMessage[] {
  const uploading = Boolean(input.local && !input.local.done);
  // While this tab uploads, its own list is the whole picture; the server only has what landed.
  const files = input.local && input.local.files.length >= input.files.length ? input.local.files : input.files;
  const reelName = input.local?.reelName ?? input.reelName;

  if (files.length === 0) {
    return [];
  }

  const messages: EvieMessage[] = [{ id: "evie-files", status: uploading ? "waiting" : "done", text: filesLine(files, uploading) }];

  messages.push(
    reelName
      ? {
          id: "evie-reel",
          status: "done",
          text: files.length === 1 ? `${reelName} is your reel.` : `${reelName} is your reel. Everything else is an asset.`,
        }
      : {
          id: "evie-reel",
          status: "waiting",
          text: "There's no video in this reel, so there's nothing to review. Start a new reel with your video.",
        },
  );

  if (!reelName) {
    return messages;
  }

  if (!input.agent) {
    messages.push(
      input.connections.length > 0
        ? { id: "evie-agent", status: "waiting", text: "Who should cut it?", choices: input.connections }
        : { id: "evie-agent", status: "waiting", text: "Who should cut it? Connect an agent first.", connect: true },
    );
    return messages;
  }

  messages.push({ id: "evie-agent", status: "done", text: `${input.agent.name} will cut it.` });

  if (!input.hasRounds) {
    messages.push({
      id: "evie-how",
      status: "done",
      text: `Leave notes on the video, then send them in one batch. ${input.nextLabel} comes back here.`,
    });
  }

  return messages;
}
