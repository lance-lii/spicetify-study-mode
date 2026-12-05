import { describe, expect, it } from "vitest";
import { MAX_TIMELAPSE_BYTES, MAX_TIMELAPSE_FRAMES, canStoreFrame, fitFrameSize } from "./budget.js";

describe("frame budget", () => {
  it("downscales a landscape camera frame and keeps even dimensions", () => {
    expect(fitFrameSize(1920, 1080)).toEqual({ width: 640, height: 360 });
    expect(fitFrameSize(1280, 720, 640, 360)).toEqual({ width: 640, height: 360 });
    expect(fitFrameSize(400, 300)).toEqual({ width: 400, height: 300 });
  });

  it("uses the cap when the source size is unknown", () => {
    expect(fitFrameSize(0, 0)).toEqual({ width: 640, height: 360 });
  });

  it("rejects frames past the count or byte budget", () => {
    expect(canStoreFrame({ frameCount: 0, usedBytes: 0, nextBytes: 20_000 })).toBe(true);
    expect(canStoreFrame({ frameCount: MAX_TIMELAPSE_FRAMES, usedBytes: 0, nextBytes: 10 })).toBe(false);
    expect(canStoreFrame({ frameCount: 1, usedBytes: MAX_TIMELAPSE_BYTES - 5, nextBytes: 10 })).toBe(false);
    expect(canStoreFrame({ frameCount: 1, usedBytes: 0, nextBytes: 0 })).toBe(false);
  });

  it("honors a smaller test budget", () => {
    expect(canStoreFrame({ frameCount: 2, usedBytes: 0, nextBytes: 10, maxFrames: 2 })).toBe(false);
    expect(canStoreFrame({ frameCount: 1, usedBytes: 90, nextBytes: 20, maxBytes: 100 })).toBe(false);
  });
});
