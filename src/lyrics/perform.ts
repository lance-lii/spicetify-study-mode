import type { LyricLine, LyricPage, LyricWord } from "./page.js";

/** Gaps at least this long become three interlude dots, matching Spicy's 3 second threshold. */
export const INTERLUDE_GAP_MS = 3000;

export interface StageLine {
  text: string;
  startMs: number;
  endMs: number;
  words: LyricWord[];
  dots: boolean;
  background: boolean;
  opposite: boolean;
}

export interface SpringState {
  p: number;
  v: number;
  g: number;
  /** Frequency in hertz. */
  f: number;
  /** Damping ratio. 1 is critically damped. */
  d: number;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function progressAt(positionMs: number, startMs: number, endMs: number): number {
  if (!Number.isFinite(positionMs)) return 0;
  const span = endMs - startMs;
  if (!Number.isFinite(span) || span <= 0) return positionMs >= endMs ? 1 : 0;
  return clamp01((positionMs - startMs) / span);
}

/** Karaoke stop, in percent. Unsung starts at -20 so the soft edge is fully off the glyph. */
export function wordFill(progress: number): number {
  return -20 + 120 * clamp01(progress);
}

/** Whole-line fill for line-synced lyrics, 0 to 100. */
export function lineFill(progress: number): number {
  return clamp01(progress) * 100;
}

/** Distance-of-field blur. The active line is 0. Farther lines cap out. */
export function distanceBlur(distance: number): number {
  if (!Number.isFinite(distance) || distance <= 0) return 0;
  const multiplier = 1.25;
  const cap = multiplier * 5 + multiplier * 0.465;
  return Math.min(multiplier * distance, cap);
}

export function scrollAnchor(lineTop: number, lineHeight: number, viewHeight: number): number {
  if (!Number.isFinite(lineTop) || !Number.isFinite(viewHeight) || viewHeight <= 0) return 0;
  const height = Number.isFinite(lineHeight) ? lineHeight : 0;
  return lineTop - (viewHeight / 2 - height / 2) + 30;
}

const WORD_SCALE = [
  { t: 0, v: 0.95 },
  { t: 0.7, v: 1.0505 },
  { t: 1, v: 1 },
];
const WORD_LIFT = [
  { t: 0, v: 0.01 },
  { t: 0.9, v: -1 / 60 },
  { t: 1, v: 0 },
];
const WORD_GLOW = [
  { t: 0, v: 0 },
  { t: 0.15, v: 1 },
  { t: 0.6, v: 1 },
  { t: 1, v: 0 },
];
const DOT_SCALE = [
  { t: 0, v: 0.75 },
  { t: 0.7, v: 1.05 },
  { t: 1, v: 1 },
];
const DOT_OPACITY = [
  { t: 0, v: 0.35 },
  { t: 0.6, v: 1 },
  { t: 1, v: 1 },
];

export function sampleCurve(points: readonly { t: number; v: number }[], x: number): number {
  if (points.length === 0) return 0;
  const at = Number.isFinite(x) ? x : 0;
  if (at <= points[0].t) return points[0].v;
  const last = points[points.length - 1];
  if (at >= last.t) return last.v;
  for (let index = 1; index < points.length; index += 1) {
    const next = points[index];
    if (at <= next.t) {
      const prev = points[index - 1];
      const span = next.t - prev.t;
      const mix = span === 0 ? 0 : (at - prev.t) / span;
      return prev.v + (next.v - prev.v) * mix;
    }
  }
  return last.v;
}

export function wordPose(progress: number): { fill: number; scale: number; lift: number; glow: number } {
  const amount = clamp01(progress);
  return {
    fill: wordFill(amount),
    scale: sampleCurve(WORD_SCALE, amount),
    lift: sampleCurve(WORD_LIFT, amount),
    glow: sampleCurve(WORD_GLOW, amount),
  };
}

export function dotPose(progress: number): { scale: number; opacity: number } {
  const amount = clamp01(progress);
  return { scale: sampleCurve(DOT_SCALE, amount), opacity: sampleCurve(DOT_OPACITY, amount) };
}

export function createSpring(value: number, frequency = 0.88, damping = 0.64): SpringState {
  return { p: value, v: 0, g: value, f: frequency, d: damping };
}

/** Analytic damped spring. dt is seconds. Returns the new position. */
export function stepSpring(spring: SpringState, dt: number): number {
  if (!Number.isFinite(dt) || dt <= 0 || spring.f <= 0) return spring.p;
  const f = spring.f * 2 * Math.PI;
  const d = spring.d;
  const g = spring.g;
  const o = spring.p - g;
  let p = spring.p;
  let v = spring.v;
  if (Math.abs(d - 1) < 1e-6) {
    const q = Math.exp(-f * dt);
    const w = dt * q;
    p = o * (q + w * f) + v * w + g;
    v = v * (q - w * f) - o * (w * f * f);
  } else if (d < 1) {
    const q = Math.exp(-d * f * dt);
    const c = Math.sqrt(1 - d * d);
    const i = Math.cos(dt * f * c);
    const j = Math.sin(dt * f * c);
    const z = c > 1e-5 ? j / c : dt * f;
    const y = f * c > 1e-5 ? j / (f * c) : dt;
    p = (o * (i + z * d) + v * y) * q + g;
    v = (v * (i - z * d) - o * (z * f)) * q;
  } else {
    const c = Math.sqrt(d * d - 1);
    const r1 = -f * (d + c);
    const r2 = -f * (d - c);
    const co2 = (v - o * r1) / (2 * f * c);
    const co1 = Math.exp(r1 * dt) * (o - co2);
    p = co1 + co2 * Math.exp(r2 * dt) + g;
    v = co1 * r1 + co2 * Math.exp(r2 * dt) * r2;
  }
  spring.p = p;
  spring.v = v;
  return p;
}

export function interludeDots(startMs: number, endMs: number): Array<{ startMs: number; endMs: number }> {
  const total = Math.max(0, endMs - startMs);
  const pad = -550;
  const base = total / 3;
  const origin = startMs;
  const first = Math.max(origin, origin + base + pad / 3);
  const second = Math.max(first, origin + base * 2 + (pad * 2) / 3);
  const third = Math.max(second, origin + total + pad);
  return [
    { startMs: origin, endMs: first },
    { startMs: first, endMs: second },
    { startMs: second, endMs: third },
  ];
}

/** Lead lines plus dot lines in the long gaps, and a background line when the data has one. */
export function stageLines(page: LyricPage): StageLine[] {
  if (page.sync !== "line" && page.sync !== "word") {
    return page.lines.map((line) => stageFrom(line, false));
  }
  const staged: StageLine[] = [];
  const first = page.lines[0];
  if (first && first.startMs >= INTERLUDE_GAP_MS) staged.push(dotStage(0, first.startMs));
  for (let index = 0; index < page.lines.length; index += 1) {
    const line = page.lines[index];
    staged.push(stageFrom(line, false));
    if (line.backgroundWords && line.backgroundWords.length > 0) {
      staged.push({
        text: line.backgroundWords.map((word) => word.text).join(""),
        startMs: line.backgroundWords[0]?.startMs ?? line.startMs,
        endMs: line.backgroundWords[line.backgroundWords.length - 1]?.endMs ?? line.endMs,
        words: line.backgroundWords,
        dots: false,
        background: true,
        opposite: line.opposite === true,
      });
    }
    const next = page.lines[index + 1];
    if (next && next.startMs - line.endMs >= INTERLUDE_GAP_MS) staged.push(dotStage(line.endMs, next.startMs));
  }
  return staged;
}

function stageFrom(line: LyricLine, dots: boolean): StageLine {
  return {
    text: line.text,
    startMs: line.startMs,
    endMs: line.endMs,
    words: line.words,
    dots,
    background: line.background === true,
    opposite: line.opposite === true,
  };
}

function dotStage(startMs: number, endMs: number): StageLine {
  const dots = interludeDots(startMs, endMs);
  return {
    text: "",
    startMs,
    endMs,
    words: dots.map((dot) => ({ text: "•", startMs: dot.startMs, endMs: dot.endMs })),
    dots: true,
    background: false,
    opposite: false,
  };
}
