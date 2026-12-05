import { describe, expect, it } from "vitest";
import { planTimelapse, preferredVideoMime } from "./plan.js";

describe("timelapse assembly plan", () => {
  it("keeps every frame when no target length is set", () => {
    const plan = planTimelapse({ frameCount: 150, fps: 10, targetDurationSec: 0 });
    expect(plan.indices).toHaveLength(150);
    expect(plan.indices[0]).toBe(0);
    expect(plan.indices.at(-1)).toBe(149);
    expect(plan.durationSec).toBe(15);
  });

  it("samples frames evenly to hit a shorter target", () => {
    const plan = planTimelapse({ frameCount: 5, fps: 1, targetDurationSec: 3 });
    expect(plan.indices).toEqual([0, 2, 4]);
    expect(plan.durationSec).toBe(3);
  });

  it("does not invent frames when the target is longer than the footage", () => {
    const plan = planTimelapse({ frameCount: 4, fps: 10, targetDurationSec: 30 });
    expect(plan.indices).toEqual([0, 1, 2, 3]);
    expect(plan.durationSec).toBe(0.4);
  });

  it("picks the first supported video type", () => {
    expect(preferredVideoMime((type) => type === "video/webm")).toEqual({
      mimeType: "video/webm",
      extension: "webm",
    });
    expect(preferredVideoMime(() => false)).toBeNull();
  });
});
