export const BACKGROUND_MOTIONS = ["off", "calm", "flow"] as const;
export type BackgroundMotion = (typeof BACKGROUND_MOTIONS)[number];

export const BACKGROUND_STYLES = ["glass", "blur"] as const;
export type BackgroundStyle = (typeof BACKGROUND_STYLES)[number];

export interface BlobSpec {
  color: string;
  /** Percent from the left. */
  x: number;
  /** Percent from the top. */
  y: number;
  /** Percent of the shorter side. */
  size: number;
}

export interface BackgroundLook {
  blobs: BlobSpec[];
  animate: boolean;
  /** Animation period. Zero means the blobs stay still. */
  durationSec: number;
  /** How much of the palette color covers the art: 0.58–0.76 for blur, 0.18–0.28 for glass. */
  scrim: number;
  artOpacity: number;
  blurPx: number;
  crossfadeMs: number;
  style: BackgroundStyle;
  blobOpacity: number;
}

export function parseBackgroundMotion(value: unknown): BackgroundMotion {
  if (value === "off" || value === "calm" || value === "flow") return value;
  return "calm";
}

export function parseBackgroundStyle(value: unknown): BackgroundStyle {
  return value === "blur" ? "blur" : "glass";
}

export function clampBackgroundIntensity(value: number): number {
  if (!Number.isFinite(value)) return 70;
  return Math.min(100, Math.max(20, Math.round(value)));
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Three stable color blobs for a track. The same seed always lands in the same places. */
export function backgroundBlobs(seed: string, colors: readonly [string, string, string]): BlobSpec[] {
  return [0, 1, 2].map((index) => {
    const mixed = hashString(`${seed || "study"}:${index}:${colors[index]}`);
    return {
      color: colors[index],
      x: 8 + (mixed % 72),
      y: 6 + ((mixed >>> 8) % 72),
      size: 48 + ((mixed >>> 16) % 28),
    };
  });
}

export function pickCoverUrl(candidates: readonly (string | null | undefined)[]): string | null {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const trimmed = candidate.trim();
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("spotify:image:")) {
      return trimmed;
    }
  }
  return null;
}

export function backgroundLook(input: {
  enabled: boolean;
  trackKey: string;
  colors: readonly [string, string, string];
  musicPlaying: boolean;
  reducedMotion: boolean;
  visible: boolean;
  motion: BackgroundMotion;
  intensity: number;
  /** Glass keeps the cover recognizable. Blur is the heavier wash. */
  style?: BackgroundStyle;
}): BackgroundLook {
  const intensity = clampBackgroundIntensity(input.intensity);
  const amount = intensity / 100;
  const style: BackgroundStyle = input.style === "blur" ? "blur" : input.style === "glass" ? "glass" : "blur";
  const animate = input.enabled && input.visible && input.musicPlaying && !input.reducedMotion && input.motion !== "off";
  const base = input.motion === "flow" ? 16 : 34;
  const durationSec = animate ? Math.round(base - amount * 6) : 0;
  const glass = style === "glass";
  return {
    blobs: backgroundBlobs(input.trackKey, input.colors),
    animate,
    durationSec,
    scrim: glass
      ? Math.round((0.3 - amount * 0.12) * 100) / 100
      : Math.round((0.8 - amount * 0.22) * 100) / 100,
    artOpacity: input.enabled
      ? Math.round((glass ? 0.9 + amount * 0.08 : 0.22 + amount * 0.48) * 100) / 100
      : 0,
    blurPx: glass ? Math.round(8 - amount * 6) : Math.round(40 + amount * 28),
    crossfadeMs: input.reducedMotion ? 0 : 900,
    style,
    blobOpacity: glass ? 0.16 : Math.min(0.95, (input.enabled ? 0.22 + amount * 0.48 : 0) + 0.25),
  };
}
