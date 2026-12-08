import { describe, expect, it } from "vitest";
import { looksLikeStyleRef, pickReel } from "./pickReel";

const tall = (duration: number) => ({ duration, width: 1080, height: 1920 });
const wide = (duration: number) => ({ duration, width: 1920, height: 1080 });

describe("pickReel", () => {
  it("skips a longer style reference for the longest vertical footage", () => {
    const pick = pickReel([
      { id: "a", name: "IMG_4471.MOV", probe: tall(68) },
      { id: "b", name: "broll_desk.MOV", probe: wide(90) },
      { id: "c", name: "Editing Style.MP4", probe: tall(120) },
    ]);

    expect(pick?.id).toBe("a");
  });

  it("falls back to a style reference when that's all there is", () => {
    expect(pickReel([{ id: "c", name: "Editing Style.MP4", probe: tall(42) }])?.id).toBe("c");
  });

  it("recognises reference names", () => {
    expect(looksLikeStyleRef("Editing Style.MP4")).toBe(true);
    expect(looksLikeStyleRef("ref_01.mov")).toBe(true);
    expect(looksLikeStyleRef("IMG_4471.MOV")).toBe(false);
  });
});
