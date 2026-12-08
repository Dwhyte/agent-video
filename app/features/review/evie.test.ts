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
  hasRounds: false,
  nextLabel: "V1",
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

  it("confirms the agent and explains notes until the first send", () => {
    const picked = evieMessages({ ...base, agent: { name: "Claude" } });

    expect(picked.slice(2).map((message) => message.text)).toEqual([
      "Claude will cut it.",
      "Leave notes on the video, then send them in one batch. V1 comes back here.",
    ]);
    expect(evieMessages({ ...base, agent: { name: "Claude" }, hasRounds: true })).toHaveLength(3);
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
