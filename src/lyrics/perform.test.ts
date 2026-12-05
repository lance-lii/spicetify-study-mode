import { describe, expect, it } from "vitest";
import type { LyricPage } from "./page.js";
import {
  createSpring,
  distanceBlur,
  dotPose,
  interludeDots,
  lineFill,
  progressAt,
  scrollAnchor,
  stageLines,
  stepSpring,
  wordFill,
  wordPose,
} from "./perform.js";

describe("spicy-style lyric performance", () => {
  it("fills a word from off the left edge to fully sung", () => {
    expect(wordFill(0)).toBe(-20);
    expect(wordFill(0.5)).toBe(40);
    expect(wordFill(1)).toBe(100);
    expect(wordFill(4)).toBe(100);
    expect(lineFill(0)).toBe(0);
    expect(lineFill(0.25)).toBe(25);
    expect(progressAt(1500, 1000, 3000)).toBe(0.25);
    expect(progressAt(500, 1000, 3000)).toBe(0);
  });

  it("lifts and glows the middle of a word, then settles", () => {
    const start = wordPose(0);
    const mid = wordPose(0.7);
    const end = wordPose(1);
    expect(start.scale).toBeCloseTo(0.95);
    expect(start.glow).toBe(0);
    expect(mid.scale).toBeGreaterThan(1);
    expect(mid.lift).toBeLessThan(0);
    expect(end.scale).toBeCloseTo(1);
    expect(end.fill).toBe(100);
    expect(dotPose(0).opacity).toBeCloseTo(0.35);
    expect(dotPose(1).opacity).toBeCloseTo(1);
    expect(dotPose(0.7).scale).toBeGreaterThan(1);
  });

  it("blurs lines by how far they sit from the active one", () => {
    expect(distanceBlur(0)).toBe(0);
    expect(distanceBlur(1)).toBeCloseTo(1.25);
    expect(distanceBlur(2)).toBeCloseTo(2.5);
    expect(distanceBlur(40)).toBeCloseTo(1.25 * 5 + 1.25 * 0.465);
  });

  it("parks the active line on a stable anchor", () => {
    expect(scrollAnchor(400, 40, 200)).toBe(400 - (100 - 20) + 30);
    expect(scrollAnchor(0, 0, 0)).toBe(0);
  });

  it("inserts three breathing dots only for a long instrumental gap", () => {
    const page: LyricPage = {
      sync: "word",
      provider: "",
      lines: [
        { text: "One", startMs: 0, endMs: 1000, words: [{ text: "One", startMs: 0, endMs: 1000 }] },
        { text: "Two", startMs: 2000, endMs: 3000, words: [{ text: "Two", startMs: 2000, endMs: 3000 }] },
        { text: "Three", startMs: 8000, endMs: 9000, words: [{ text: "Three", startMs: 8000, endMs: 9000 }] },
      ],
    };
    const staged = stageLines(page);
    expect(staged.map((line) => line.dots)).toEqual([false, false, true, false]);
    const dots = interludeDots(3000, 8000);
    expect(dots).toHaveLength(3);
    expect(dots[0].startMs).toBe(3000);
    expect(dots[2].endMs).toBeLessThan(8000);
    expect(dots[1].startMs).toBe(dots[0].endMs);
    expect(dots[2].startMs).toBe(dots[1].endMs);
  });

  it("puts a background vocal on its own smaller line", () => {
    const page: LyricPage = {
      sync: "word",
      provider: "",
      lines: [
        {
          text: "Lead",
          startMs: 0,
          endMs: 1000,
          words: [{ text: "Lead", startMs: 0, endMs: 1000 }],
          backgroundWords: [{ text: "echo", startMs: 200, endMs: 900 }],
          opposite: true,
        },
      ],
    };
    const staged = stageLines(page);
    expect(staged[1]).toMatchObject({ text: "echo", background: true, opposite: true });
  });

  it("lets a spring catch its goal without depending on the frame rate", () => {
    const spring = createSpring(0, 2, 1);
    spring.g = 1;
    stepSpring(spring, 1);
    expect(spring.p).toBeGreaterThan(0.8);
    expect(spring.p).toBeLessThan(1.05);
    const snapped = createSpring(0.2, 1, 0.7);
    expect(stepSpring(snapped, 0)).toBe(0.2);
  });
});
