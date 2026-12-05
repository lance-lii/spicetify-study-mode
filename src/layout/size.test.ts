import { describe, expect, it } from "vitest";
import {
  PRESET_SCALE,
  TIMER_SCALE_MAX,
  TIMER_SCALE_MIN,
  clampTimerScale,
  fitTimerScale,
  parseTimerSizeMode,
  resolveTimerScale,
  scaleFromDrag,
} from "./size.js";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../settings/settings.js";

describe("timer scale", () => {
  it("clamps to the allowed range and rejects non-numbers", () => {
    expect(clampTimerScale(0.2)).toBe(TIMER_SCALE_MIN);
    expect(clampTimerScale(9)).toBe(TIMER_SCALE_MAX);
    expect(clampTimerScale(Number.NaN)).toBe(1);
    expect(clampTimerScale(1.234)).toBe(1.23);
  });

  it("maps presets and treats unknown modes as normal", () => {
    expect(PRESET_SCALE.compact).toBeLessThan(PRESET_SCALE.normal);
    expect(PRESET_SCALE.large).toBeGreaterThan(PRESET_SCALE.normal);
    expect(parseTimerSizeMode("fit")).toBe("fit");
    expect(parseTimerSizeMode("huge")).toBe("normal");
    expect(parseTimerSizeMode(null)).toBe("normal");
  });

  it("fits the timer inside a container and letterboxes the longer side", () => {
    expect(
      fitTimerScale({
        containerWidth: 640,
        containerHeight: 400,
        naturalWidth: 200,
        naturalHeight: 40,
        padding: 0,
      }),
    ).toBe(TIMER_SCALE_MAX);
    expect(
      fitTimerScale({
        containerWidth: 300,
        containerHeight: 80,
        naturalWidth: 200,
        naturalHeight: 40,
        padding: 0,
      }),
    ).toBe(1.5);
    expect(fitTimerScale({ containerWidth: 10, containerHeight: 10, naturalWidth: 200, naturalHeight: 40 })).toBe(
      TIMER_SCALE_MIN,
    );
  });

  it("turns a horizontal drag into a clamped scale", () => {
    expect(scaleFromDrag({ startScale: 1, deltaX: 140 })).toBe(2);
    expect(scaleFromDrag({ startScale: 1, deltaX: -140 })).toBe(TIMER_SCALE_MIN);
    expect(scaleFromDrag({ startScale: 1, deltaX: 70 })).toBe(1.5);
  });

  it("uses fit, a preset, or the saved custom scale", () => {
    expect(
      resolveTimerScale({
        mode: "large",
        customScale: 1,
        naturalWidth: 200,
        naturalHeight: 40,
      }),
    ).toBe(PRESET_SCALE.large);
    expect(
      resolveTimerScale({
        mode: "custom",
        customScale: 1.8,
        naturalWidth: 200,
        naturalHeight: 40,
      }),
    ).toBe(1.8);
    expect(
      resolveTimerScale({
        mode: "fit",
        customScale: 1,
        containerWidth: 500,
        containerHeight: 100,
        naturalWidth: 200,
        naturalHeight: 40,
      }),
    ).toBe(0.9);
  });

  it("remembers size mode and scale from stored settings", () => {
    expect(sanitizeSettings(null).timerSizeMode).toBe(DEFAULT_SETTINGS.timerSizeMode);
    expect(sanitizeSettings(null).timerScale).toBe(1);
    expect(sanitizeSettings({ timerSizeMode: "fit", timerScale: 4 }).timerSizeMode).toBe("fit");
    expect(sanitizeSettings({ timerSizeMode: "fit", timerScale: 4 }).timerScale).toBe(TIMER_SCALE_MAX);
    expect(sanitizeSettings({ timerSizeMode: "nope", timerScale: "1.25" })).toMatchObject({
      timerSizeMode: "normal",
      timerScale: 1.25,
    });
  });
});
