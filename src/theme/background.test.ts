import { describe, expect, it } from "vitest";
import {
  backgroundBlobs,
  backgroundLook,
  clampBackgroundIntensity,
  parseBackgroundMotion,
  parseBackgroundStyle,
  pickCoverUrl,
} from "./background.js";
import { sanitizeSettings } from "../settings/settings.js";

const colors = ["#10241c", "#1db954", "#b7f0c8"] as const;

describe("song background", () => {
  it("places the same blobs for the same song and moves them for another", () => {
    const first = backgroundBlobs("spotify:track:aaa", colors);
    const again = backgroundBlobs("spotify:track:aaa", colors);
    const other = backgroundBlobs("spotify:track:bbb", colors);
    expect(again).toEqual(first);
    expect(other).not.toEqual(first);
    expect(first).toHaveLength(3);
    expect(first.map((blob) => blob.color)).toEqual([...colors]);
    for (const blob of first) {
      expect(blob.x).toBeGreaterThanOrEqual(8);
      expect(blob.x).toBeLessThan(80);
      expect(blob.size).toBeGreaterThanOrEqual(48);
    }
  });

  it("picks the first usable cover url", () => {
    expect(pickCoverUrl([null, "  ", "spotify:image:ab", "https://i.scdn.co/image/x"])).toBe("spotify:image:ab");
    expect(pickCoverUrl(["not a url", ""])).toBeNull();
  });

  it("drifts only while music plays and motion is allowed", () => {
    const moving = backgroundLook({
      enabled: true,
      trackKey: "track",
      colors,
      musicPlaying: true,
      reducedMotion: false,
      visible: true,
      motion: "flow",
      intensity: 80,
    });
    const paused = backgroundLook({
      enabled: true,
      trackKey: "track",
      colors,
      musicPlaying: false,
      reducedMotion: false,
      visible: true,
      motion: "flow",
      intensity: 80,
    });
    const reduced = backgroundLook({
      enabled: true,
      trackKey: "track",
      colors,
      musicPlaying: true,
      reducedMotion: true,
      visible: true,
      motion: "flow",
      intensity: 80,
    });
    const hidden = backgroundLook({
      enabled: true,
      trackKey: "track",
      colors,
      musicPlaying: true,
      reducedMotion: false,
      visible: false,
      motion: "calm",
      intensity: 70,
    });
    expect(moving.animate).toBe(true);
    expect(moving.durationSec).toBeGreaterThan(0);
    expect(paused.animate).toBe(false);
    expect(paused.durationSec).toBe(0);
    expect(reduced.animate).toBe(false);
    expect(reduced.crossfadeMs).toBe(0);
    expect(hidden.animate).toBe(false);
    const calm = backgroundLook({
      enabled: true,
      trackKey: "track",
      colors,
      musicPlaying: true,
      reducedMotion: false,
      visible: true,
      motion: "calm",
      intensity: 80,
    });
    expect(calm.durationSec).toBeGreaterThan(moving.durationSec);
  });

  it("keeps a scrim strong enough to hold text over the art", () => {
    const soft = backgroundLook({
      enabled: true,
      trackKey: "t",
      colors,
      musicPlaying: true,
      reducedMotion: false,
      visible: true,
      motion: "calm",
      intensity: 20,
    });
    const loud = backgroundLook({
      enabled: true,
      trackKey: "t",
      colors,
      musicPlaying: true,
      reducedMotion: false,
      visible: true,
      motion: "calm",
      intensity: 100,
    });
    expect(soft.scrim).toBeGreaterThan(loud.scrim);
    expect(loud.scrim).toBeGreaterThanOrEqual(0.55);
    expect(loud.artOpacity).toBeGreaterThan(soft.artOpacity);
    expect(loud.blurPx).toBeGreaterThan(soft.blurPx);
    expect(backgroundLook({ ...loud, enabled: false, musicPlaying: true, visible: true, reducedMotion: false, motion: "calm", intensity: 100, trackKey: "t", colors }).artOpacity).toBe(0);
  });

  it("clamps intensity and remembers the setting", () => {
    expect(clampBackgroundIntensity(5)).toBe(20);
    expect(clampBackgroundIntensity(140)).toBe(100);
    expect(parseBackgroundMotion("flow")).toBe("flow");
    expect(parseBackgroundMotion("wild")).toBe("calm");
    expect(sanitizeSettings({ dynamicBackground: false, backgroundIntensity: 4, backgroundMotion: "off" })).toMatchObject({
      dynamicBackground: false,
      backgroundIntensity: 20,
      backgroundMotion: "off",
    });
    expect(sanitizeSettings(null).dynamicBackground).toBe(true);
    expect(sanitizeSettings(null).backgroundMotion).toBe("calm");
    expect(parseBackgroundStyle("blur")).toBe("blur");
    expect(parseBackgroundStyle("glass")).toBe("glass");
    expect(parseBackgroundStyle("nope")).toBe("glass");
    expect(sanitizeSettings(null).backgroundStyle).toBe("glass");
  });

  it("keeps the cover readable in glass and washes it out in blur", () => {
    const shared = {
      enabled: true,
      trackKey: "t",
      colors,
      musicPlaying: true,
      reducedMotion: false,
      visible: true,
      motion: "calm" as const,
      intensity: 80,
    };
    const glass = backgroundLook({ ...shared, style: "glass" });
    const blur = backgroundLook({ ...shared, style: "blur" });
    expect(glass.style).toBe("glass");
    expect(glass.blurPx).toBeLessThan(blur.blurPx);
    expect(glass.artOpacity).toBeGreaterThan(blur.artOpacity);
    expect(glass.scrim).toBeLessThan(blur.scrim);
    expect(glass.scrim).toBeGreaterThanOrEqual(0.12);
    expect(glass.blobOpacity).toBeLessThan(blur.blobOpacity);
  });

  it("keeps enough glass scrim for text at every intensity", () => {
    const lookAt = (intensity: number, style: "glass" | "blur") =>
      backgroundLook({
        enabled: true,
        trackKey: "t",
        colors,
        musicPlaying: true,
        reducedMotion: false,
        visible: true,
        motion: "calm",
        intensity,
        style,
      });
    expect(lookAt(20, "glass").scrim).toBe(0.28);
    expect(lookAt(70, "glass").scrim).toBe(0.22);
    expect(lookAt(100, "glass").scrim).toBe(0.18);
    for (const intensity of [20, 45, 70, 100]) {
      expect(lookAt(intensity, "glass").scrim).toBeGreaterThanOrEqual(0.18);
      expect(lookAt(intensity, "glass").scrim).toBeLessThan(lookAt(intensity, "blur").scrim);
    }
  });
});
