import { describe, expect, it } from "vitest";
import { normalizePlaylistUri } from "../playlists/uri.js";
import { DEFAULT_SETTINGS, sanitizeSettings, toTimerConfig } from "./settings.js";

describe("settings", () => {
  it("fills defaults for garbage and clamps durations", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("nope")).toEqual(DEFAULT_SETTINGS);
    expect(
      sanitizeSettings({
        focusMinutes: 0,
        shortBreakMinutes: 90,
        longBreakMinutes: "15",
        cyclesBeforeLongBreak: 40,
        autoStartNext: false,
        volumeDipRatio: 2,
        chime: false,
      }),
    ).toMatchObject({
      focusMinutes: 1,
      shortBreakMinutes: 60,
      longBreakMinutes: 15,
      cyclesBeforeLongBreak: 12,
      autoStartNext: false,
      volumeDipRatio: 0.9,
      chime: false,
    });
  });

  it("normalizes playlist uris and urls and drops other uri types", () => {
    const id = "37i9dQZF1DWWQRwui0ExPn";
    expect(normalizePlaylistUri("")).toBe("");
    expect(normalizePlaylistUri(` spotify:playlist:${id} `)).toBe(`spotify:playlist:${id}`);
    expect(normalizePlaylistUri(`spotify:user:ada:playlist:${id}`)).toBe(`spotify:playlist:${id}`);
    expect(normalizePlaylistUri(`https://open.spotify.com/playlist/${id}?si=abc`)).toBe(`spotify:playlist:${id}`);
    expect(normalizePlaylistUri(`https://open.spotify.com/embed/playlist/${id}`)).toBe(`spotify:playlist:${id}`);
    expect(normalizePlaylistUri("spotify:track:11dFghVXANMlKmJXsNCbNl")).toBeNull();
    expect(sanitizeSettings({ focusPlaylistUri: `https://open.spotify.com/playlist/${id}` }).focusPlaylistUri).toBe(
      `spotify:playlist:${id}`,
    );
    expect(sanitizeSettings({ breakPlaylistUri: "spotify:album:abc" }).breakPlaylistUri).toBe("");
  });

  it("converts minutes to timer milliseconds", () => {
    expect(toTimerConfig(DEFAULT_SETTINGS)).toMatchObject({
      focusMs: 25 * 60_000,
      shortBreakMs: 5 * 60_000,
      longBreakMs: 15 * 60_000,
      cyclesBeforeLongBreak: 4,
      autoStartNext: true,
    });
  });
});
