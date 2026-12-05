import { describe, expect, it } from "vitest";
import {
  durationFromItem,
  formatTrackTime,
  nextRepeat,
  nudgePosition,
  pointerRatio,
  positionFromRatio,
  repeatFromCode,
  repeatToCode,
  seekRatio,
  trackArtist,
  trackTitle,
} from "./transport.js";

describe("playback transport", () => {
  it("formats elapsed and total time", () => {
    expect(formatTrackTime(0)).toBe("0:00");
    expect(formatTrackTime(61_000)).toBe("1:01");
    expect(formatTrackTime(3_599_000)).toBe("59:59");
    expect(formatTrackTime(3_660_000)).toBe("1:01:00");
    expect(formatTrackTime(-20)).toBe("0:00");
    expect(formatTrackTime(Number.NaN)).toBe("0:00");
  });

  it("maps a pointer on the seek bar to a position inside the track", () => {
    expect(seekRatio(30_000, 180_000)).toBeCloseTo(1 / 6);
    expect(seekRatio(0, 0)).toBe(0);
    expect(seekRatio(200_000, 180_000)).toBe(1);
    expect(pointerRatio(150, 100, 200)).toBe(0.25);
    expect(pointerRatio(0, 100, 200)).toBe(0);
    expect(pointerRatio(400, 100, 0)).toBe(0);
    expect(positionFromRatio(0.5, 180_000)).toBe(90_000);
    expect(positionFromRatio(2, 180_000)).toBe(180_000);
    expect(nudgePosition(10_000, 180_000, 5_000)).toBe(15_000);
    expect(nudgePosition(1_000, 180_000, -5_000)).toBe(0);
    expect(nudgePosition(179_000, 180_000, 15_000)).toBe(180_000);
  });

  it("cycles repeat and reads track labels", () => {
    expect(nextRepeat("off")).toBe("context");
    expect(nextRepeat("context")).toBe("track");
    expect(nextRepeat("track")).toBe("off");
    expect(repeatFromCode(2)).toBe("track");
    expect(repeatToCode("context")).toBe(1);
    expect(repeatFromCode(0)).toBe("off");
    expect(trackTitle({ metadata: { title: " Ever Seen " } })).toBe("Ever Seen");
    expect(trackTitle({})).toBe("Nothing playing");
    expect(trackArtist({ metadata: { artist_name: "beabadoobee" } })).toBe("beabadoobee");
    expect(trackArtist({ artists: [{ name: "A" }, { name: "B" }] })).toBe("A, B");
    expect(durationFromItem({ duration: { milliseconds: 198_000 } })).toBe(198_000);
    expect(durationFromItem({ metadata: { duration: "198000" } })).toBe(198_000);
    expect(durationFromItem(undefined, 10)).toBe(10);
    expect(durationFromItem(undefined)).toBe(0);
  });
});
