import { describe, expect, it } from "vitest";
import { contrastRatio, parseColor, selectPalette } from "./color.js";

describe("color parsing and contrast", () => {
  it("parses hex, rgb(), and the r,g,b,a tuples Spicy Lyrics writes", () => {
    expect(parseColor("#1db954")).toEqual({ r: 29, g: 185, b: 84 });
    expect(parseColor("fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseColor("rgb(10, 20, 30)")).toEqual({ r: 10, g: 20, b: 30 });
    expect(parseColor("18, 24, 32, 1")).toEqual({ r: 18, g: 24, b: 32 });
    expect(parseColor("not-a-color")).toBeNull();
    expect(parseColor("")).toBeNull();
  });

  it("rates black on white as the strongest contrast", () => {
    const black = parseColor("#000")!;
    const white = parseColor("#fff")!;
    expect(contrastRatio(black, white)).toBeCloseTo(21, 0);
    expect(contrastRatio(black, black)).toBeCloseTo(1, 5);
  });
});

describe("palette selection", () => {
  const spicy = { deep: "12, 28, 24, 1", wash: "40, 140, 90, 1", high: "20, 60, 40, 1" };
  const artwork = { darkVibrant: "#10241c", vibrant: "#1db954", lightVibrant: "#b7f0c8" };

  it("keeps the static theme when adaptive colors are off", () => {
    expect(selectPalette({ adaptive: false, spicy, artwork })).toBeNull();
  });

  it("prefers Spicy Lyrics cover colors over extracted artwork", () => {
    const palette = selectPalette({ adaptive: true, spicy, artwork, lyricsBackground: "#ffffff" });
    expect(palette?.source).toBe("spicy");
    expect(palette?.text.toLowerCase()).toBe("#ffffff");
    expect(contrastRatio(parseColor(palette!.text)!, parseColor(palette!.background)!)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(parseColor(palette!.accent)!, parseColor(palette!.background)!)).toBeGreaterThanOrEqual(3);
  });

  it("uses Spotify's lyrics background when Spicy colors are absent", () => {
    const palette = selectPalette({ adaptive: true, lyricsBackground: "#12382f", artwork });
    expect(palette?.source).toBe("lyrics");
    expect(palette?.text.toLowerCase()).toBe("#ffffff");
  });

  it("falls back to artwork and picks dark text on a light cover", () => {
    const palette = selectPalette({
      adaptive: true,
      artwork: { vibrant: "#fff4b0", lightVibrant: "#fffbe6", prominent: "#ffe56a" },
    });
    expect(palette?.source).toBe("artwork");
    expect(palette?.text.toLowerCase()).toBe("#000000");
    expect(contrastRatio(parseColor(palette!.text)!, parseColor(palette!.background)!)).toBeGreaterThanOrEqual(4.5);
  });

  it("pulls an accent off a background it would disappear into", () => {
    const palette = selectPalette({
      adaptive: true,
      artwork: { darkVibrant: "#10241c", vibrant: "#10241c" },
    });
    expect(palette?.accent.toLowerCase()).not.toBe("#10241c");
    expect(contrastRatio(parseColor(palette!.accent)!, parseColor(palette!.background)!)).toBeGreaterThanOrEqual(3);
  });

  it("returns null when no color can be parsed", () => {
    expect(selectPalette({ adaptive: true, spicy: { deep: "nope" }, artwork: { vibrant: "" } })).toBeNull();
  });
});
