import { describe, expect, it } from "vitest";
import { cameraWanted, shouldAttemptCamera, shouldCaptureFrame } from "./schedule.js";

const base = {
  enabled: true,
  phase: "focus" as const,
  status: "running" as const,
  now: 10_000,
  lastCaptureAt: null as number | null,
  blockStartedAt: 0,
  lastSeenBlockStart: null as number | null,
  intervalMs: 10_000,
};

describe("frame scheduling", () => {
  it("captures on the first moment of a focus block", () => {
    expect(shouldCaptureFrame(base)).toBe(true);
  });

  it("waits out the interval and then captures again", () => {
    expect(shouldCaptureFrame({ ...base, lastCaptureAt: 5_000, lastSeenBlockStart: 0, now: 14_999 })).toBe(false);
    expect(shouldCaptureFrame({ ...base, lastCaptureAt: 5_000, lastSeenBlockStart: 0, now: 15_000 })).toBe(true);
  });

  it("captures immediately when a new focus block starts", () => {
    expect(
      shouldCaptureFrame({
        ...base,
        lastCaptureAt: 9_500,
        lastSeenBlockStart: 0,
        blockStartedAt: 20_000,
        now: 20_100,
      }),
    ).toBe(true);
  });

  it("does not capture on a break, while paused, or when the feature is off", () => {
    expect(shouldCaptureFrame({ ...base, phase: "shortBreak" })).toBe(false);
    expect(shouldCaptureFrame({ ...base, phase: "longBreak" })).toBe(false);
    expect(shouldCaptureFrame({ ...base, status: "paused" })).toBe(false);
    expect(shouldCaptureFrame({ ...base, status: "waiting" })).toBe(false);
    expect(shouldCaptureFrame({ ...base, enabled: false })).toBe(false);
  });

  it("wants the camera only during a running focus block", () => {
    expect(cameraWanted({ enabled: true, phase: "focus", status: "running" })).toBe(true);
    expect(cameraWanted({ enabled: true, phase: "focus", status: "paused" })).toBe(false);
    expect(cameraWanted({ enabled: true, phase: "shortBreak", status: "running" })).toBe(false);
    expect(cameraWanted({ enabled: false, phase: "focus", status: "running" })).toBe(false);
  });

  it("waits out the cooldown after a camera failure", () => {
    expect(shouldAttemptCamera(null, 1_000)).toBe(true);
    expect(shouldAttemptCamera(1_000, 10_000)).toBe(false);
    expect(shouldAttemptCamera(1_000, 21_000)).toBe(true);
  });
});
