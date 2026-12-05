import { describe, expect, it } from "vitest";
import { activeLineIndex, activeWordIndex, highlightIndex, lineSeekMs, parseSpotifyLyrics, spotifyTrackId } from "./page.js";

describe("spotify lyrics page", () => {
  it("reads a track id and ignores other uris", () => {
    expect(spotifyTrackId("spotify:track:4iV5W9uYEdYUVa79Axb7Rh")).toBe("4iV5W9uYEdYUVa79Axb7Rh");
    expect(spotifyTrackId("spotify:playlist:abc")).toBeNull();
    expect(spotifyTrackId("")).toBeNull();
  });

  it("parses line-synced lyrics and fills a missing end from the next line", () => {
    const page = parseSpotifyLyrics({
      lyrics: {
        syncType: "LINE_SYNCED",
        providerDisplayName: "Musixmatch",
        lines: [
          { startTimeMs: "1000", words: "Ever seen", endTimeMs: "0" },
          { startTimeMs: "4000", words: "Prettiest eyes", endTimeMs: "7000" },
        ],
      },
    });
    expect(page.sync).toBe("line");
    expect(page.provider).toBe("Musixmatch");
    expect(page.lines[0]).toMatchObject({ text: "Ever seen", startMs: 1000, endMs: 4000, words: [] });
    expect(page.lines[1].endMs).toBe(7000);
  });

  it("splits syllable timing into words and seeks to the line start", () => {
    const page = parseSpotifyLyrics({
      lyrics: {
        syncType: "SYLLABLE_SYNCED",
        lines: [
          {
            startTimeMs: "500",
            endTimeMs: "2500",
            words: "Ever seen",
            syllables: [
              { startTimeMs: "500", endTimeMs: "900", numChars: "5" },
              { startTimeMs: "900", endTimeMs: "1100", numChars: "1" },
              { startTimeMs: "1100", endTimeMs: "1800", numChars: "4" },
            ],
          },
        ],
      },
    });
    expect(page.sync).toBe("word");
    expect(page.lines[0].words.map((word) => word.text)).toEqual(["Ever ", "s", "een"]);
    expect(activeWordIndex(page.lines[0].words, 1000)).toBe(1);
    expect(activeWordIndex(page.lines[0].words, 100)).toBe(-1);
    expect(lineSeekMs(page.lines[0])).toBe(500);
  });

  it("keeps unsynced lyrics as static text", () => {
    const page = parseSpotifyLyrics({
      lyrics: {
        syncType: "UNSYNCED",
        lines: [
          { startTimeMs: "0", words: "Line one" },
          { startTimeMs: "0", words: "Line two" },
        ],
      },
    });
    expect(page.sync).toBe("static");
    expect(page.lines.map((line) => line.text)).toEqual(["Line one", "Line two"]);
    expect(highlightIndex(page, 10_000)).toBe(-1);
  });

  it("treats a note-only payload as instrumental and an empty one as missing", () => {
    expect(parseSpotifyLyrics({ lyrics: { syncType: "LINE_SYNCED", lines: [{ words: "♪", startTimeMs: "0" }] } }).sync).toBe(
      "instrumental",
    );
    expect(parseSpotifyLyrics(null).sync).toBe("none");
    expect(parseSpotifyLyrics({ lyrics: { lines: [] } }).sync).toBe("none");
  });

  it("selects the active line from the playhead and clamps a seek", () => {
    const lines = [
      { startMs: 0, text: "a" },
      { startMs: 2000, text: "b" },
      { startMs: 5000, text: "c" },
    ];
    expect(activeLineIndex(lines, -1)).toBe(-1);
    expect(activeLineIndex(lines, 0)).toBe(0);
    expect(activeLineIndex(lines, 1999)).toBe(0);
    expect(activeLineIndex(lines, 2000)).toBe(1);
    expect(activeLineIndex(lines, 9000)).toBe(2);
    expect(activeLineIndex([], 10)).toBe(-1);
    expect(lineSeekMs({ startMs: -40 })).toBe(0);
    expect(lineSeekMs({ startMs: Number.NaN })).toBe(0);
  });
});
