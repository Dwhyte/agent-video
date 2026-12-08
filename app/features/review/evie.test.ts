import { describe, expect, it } from "vitest";
import { evieMessages, fileBreakdown, type EvieInput } from "./evie";

const MB = 1024 * 1024;
const reel = { name: "IMG_4471.MOV", mediaType: "video/quicktime", sizeBytes: 184 * MB };
const claude = { id: "c1", name: "Claude", kind: "claude" };

const base: EvieInput = {
  files: [reel],
  reelName: "IMG_4471.MOV",
  agent: null,
  connections: [claude],
  needsReelPick: false,
  hasRounds: false,
  local: null,
};

describe("evieMessages", () => {
  it("names one file instead of counting it, then asks who cuts it", () => {
    const messages = evieMessages(base);

    expect(messages.map((message) => message.text)).toEqual([
      "Uploaded IMG_4471.MOV · 184.0 MB.",
      "IMG_4471.MOV is your reel.",
      "Who should cut it?",
    ]);
    expect(messages[2]).toMatchObject({ status: "waiting", choices: [claude] });
  });

  it("says Uploading and waits while this tab is still sending", () => {
    const files = [reel, { name: "b.png", mediaType: "image/png", sizeBytes: MB }, { name: "c.gif", mediaType: "image/gif", sizeBytes: MB }];
    const [first, second] = evieMessages({ ...base, files: [], reelName: null, local: { files, reelName: "IMG_4471.MOV", done: false } });

    expect(first).toMatchObject({ status: "waiting", text: "Uploading 3 files · 186.0 MB (1 video, 1 image, 1 GIF)." });
    expect(second?.text).toBe("IMG_4471.MOV is your reel. Everything else is an asset.");
  });

  it("links to Connections when no agent is connected", () => {
    expect(evieMessages({ ...base, connections: [] }).at(-1)).toMatchObject({ connect: true, status: "waiting" });
  });

  it("confirms the agent once picked", () => {
    expect(evieMessages({ ...base, agent: { name: "Claude" } }).at(-1)?.text).toBe("Claude will cut it.");
  });

  it("asks which video is the reel once several have landed, and names B-roll and style after", () => {
    const files = [
      reel,
      { name: "broll_desk.MOV", mediaType: "video/quicktime", sizeBytes: MB },
      { name: "Editing Style.MP4", mediaType: "video/mp4", sizeBytes: MB },
    ];
    const asking = evieMessages({ ...base, files, reelName: null, needsReelPick: true });

    expect(asking.at(-1)).toMatchObject({ status: "waiting", text: expect.stringContaining("Pick which video is your reel") });

    const picked = evieMessages({ ...base, files });
    expect(picked[1]).toMatchObject({
      text: "IMG_4471.MOV is your reel. broll_desk.MOV is B-roll. Editing Style.MP4 guides the look.",
      action: { id: "change-reel" },
    });
    expect(evieMessages({ ...base, files, hasRounds: true })[1]?.action).toBeUndefined();
  });

  it("holds the pick while the folder is still uploading", () => {
    const files = [reel, { name: "b.MOV", mediaType: "video/quicktime", sizeBytes: MB }];
    const messages = evieMessages({ ...base, files: [], reelName: null, local: { files, reelName: null, done: false } });

    expect(messages).toHaveLength(1);
  });

  it("says there's nothing to review when an older reel has no video", () => {
    const [, reelLine] = evieMessages({ ...base, files: [{ name: "a.png", mediaType: "image/png", sizeBytes: MB }], reelName: null });

    expect(reelLine).toMatchObject({ status: "waiting" });
    expect(reelLine?.text).toContain("Start a new reel with your video");
  });

  it("says nothing before any file exists", () => {
    expect(evieMessages({ ...base, files: [], reelName: null })).toEqual([]);
  });
});

describe("fileBreakdown", () => {
  it("lists only the kinds present", () => {
    expect(fileBreakdown([reel, reel])).toBe("2 videos");
  });
});
