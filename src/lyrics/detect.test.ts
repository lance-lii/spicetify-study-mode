import { describe, expect, it } from "vitest";
import { chooseLyricsSurface, type LyricsSignals } from "./detect.js";

const none: LyricsSignals = {
  spicyPage: false,
  spicyFullscreen: false,
  documentFullscreen: false,
  nativeCinema: false,
  nativeLyrics: false,
};

describe("lyrics view detection", () => {
  it("hides the badge when no lyrics view is present", () => {
    expect(chooseLyricsSurface(none)).toBe("none");
  });

  it("treats a plain Spicy page, cinema, and document fullscreen as different surfaces", () => {
    expect(chooseLyricsSurface({ ...none, spicyPage: true })).toBe("spicy");
    expect(chooseLyricsSurface({ ...none, spicyPage: true, spicyFullscreen: true })).toBe("spicy-cinema");
    expect(
      chooseLyricsSurface({ ...none, spicyPage: true, spicyFullscreen: true, documentFullscreen: true }),
    ).toBe("spicy-fullscreen");
  });

  it("lets Spicy win when native lyrics are also in the document", () => {
    expect(
      chooseLyricsSurface({
        ...none,
        spicyPage: true,
        nativeCinema: true,
        nativeLyrics: true,
      }),
    ).toBe("spicy");
  });

  it("uses Spotify cinema before a sidebar lyrics container", () => {
    expect(chooseLyricsSurface({ ...none, nativeCinema: true, nativeLyrics: true })).toBe("spotify-cinema");
    expect(chooseLyricsSurface({ ...none, nativeLyrics: true })).toBe("spotify");
  });

  it("marks native lyrics as fullscreen only while the document itself is fullscreen", () => {
    expect(chooseLyricsSurface({ ...none, nativeLyrics: true, documentFullscreen: true })).toBe("spotify-fullscreen");
    expect(chooseLyricsSurface({ ...none, documentFullscreen: true })).toBe("none");
  });
});
