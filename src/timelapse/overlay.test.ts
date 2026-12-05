import { describe, expect, it } from "vitest";
import { formatElapsed, overlayLines } from "./overlay.js";

describe("timelapse overlay text", () => {
  it("formats elapsed focus time", () => {
    expect(formatElapsed(0)).toBe("Focus 00:00");
    expect(formatElapsed(12_300)).toBe("Focus 00:12");
    expect(formatElapsed(3_661_000)).toBe("Focus 1:01:01");
  });

  it("includes only the requested lines", () => {
    const lines = overlayLines({
      showTime: true,
      showDate: true,
      showBlocks: true,
      focusElapsedMs: 65_000,
      capturedAt: Date.parse("2026-03-05T15:04:00.000Z"),
      blockNumber: 2,
      timeZone: "UTC",
    });
    expect(lines).toEqual(["Focus 01:05", "2026-03-05 15:04", "Block 2"]);
  });

  it("returns no lines when every overlay is off", () => {
    expect(
      overlayLines({
        showTime: false,
        showDate: false,
        showBlocks: false,
        focusElapsedMs: 1,
        capturedAt: 0,
        blockNumber: 1,
      }),
    ).toEqual([]);
  });
});
