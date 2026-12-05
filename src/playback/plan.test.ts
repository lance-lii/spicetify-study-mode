import { describe, expect, it } from "vitest";
import { dippedVolume, planPlayback, type Bookmark } from "./plan.js";

const focus = "spotify:playlist:37i9dQZF1DWWQRwui0ExPn";
const breakUri = "spotify:playlist:37i9dQZF1DX4sWSpwq3LiO";
const bookmarks: Record<string, Bookmark> = {
  [breakUri]: { trackUri: "spotify:track:break1", positionMs: 40_000 },
};

describe("playback plan", () => {
  it("saves the current playlist position and resumes the other playlist", () => {
    const plan = planPlayback({
      phase: "shortBreak",
      focusUri: focus,
      breakUri,
      bookmarks,
      snapshot: {
        contextUri: focus,
        trackUri: "spotify:track:focus1",
        positionMs: 12_345.6,
        volume: 0.8,
      },
    });
    expect(plan.missingPlaylist).toBe(false);
    expect(plan.bookmark).toEqual({
      playlistUri: focus,
      bookmark: { trackUri: "spotify:track:focus1", positionMs: 12_346 },
    });
    expect(plan.play).toEqual({
      playlistUri: breakUri,
      resume: { trackUri: "spotify:track:break1", positionMs: 40_000 },
    });
  });

  it("does not restart a playlist that is already playing", () => {
    const plan = planPlayback({
      phase: "focus",
      focusUri: focus,
      breakUri,
      bookmarks,
      snapshot: { contextUri: focus, trackUri: "spotify:track:focus1", positionMs: 10, volume: 0.5 },
    });
    expect(plan.play).toBeNull();
    expect(plan.bookmark?.playlistUri).toBe(focus);
  });

  it("leaves unrelated playback out of the bookmarks and starts the playlist from the beginning", () => {
    const plan = planPlayback({
      phase: "focus",
      focusUri: focus,
      breakUri,
      bookmarks: {},
      snapshot: { contextUri: "spotify:album:abc", trackUri: "spotify:track:zzz", positionMs: 5, volume: 1 },
    });
    expect(plan.bookmark).toBeNull();
    expect(plan.play).toEqual({ playlistUri: focus, resume: null });
  });

  it("reports a missing playlist instead of playing", () => {
    const plan = planPlayback({
      phase: "focus",
      focusUri: "",
      breakUri,
      bookmarks,
      snapshot: { contextUri: null, trackUri: null, positionMs: 0, volume: 0.4 },
    });
    expect(plan).toMatchObject({ missingPlaylist: true, play: null });
  });

  it("dips volume as a fraction of the current level", () => {
    expect(dippedVolume(0.8, 0.4)).toBeCloseTo(0.32);
    expect(dippedVolume(0, 0.4)).toBe(0);
    expect(dippedVolume(0.5, 5)).toBe(0.5);
  });
});
