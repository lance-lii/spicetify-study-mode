export const BACKGROUND_MOTIONS = ["off", "calm", "flow"] as const;
export type BackgroundMotion = (typeof BACKGROUND_MOTIONS)[number];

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
  /** How much of the palette color covers the art, 0.55–0.8. */
  scrim: number;
  artOpacity: number;
  blurPx: number;
  crossfadeMs: number;
}

export function parseBackgroundMotion(value: unknown): BackgroundMotion {
  if (value === "off" || value === "calm" || value === "flow") return value;
  return "calm";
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
}): BackgroundLook {
  const intensity = clampBackgroundIntensity(input.intensity);
  const amount = intensity / 100;
  const animate = input.enabled && input.visible && input.musicPlaying && !input.reducedMotion && input.motion !== "off";
  const base = input.motion === "flow" ? 16 : 34;
  const durationSec = animate ? Math.round(base - amount * 6) : 0;
  return {
    blobs: backgroundBlobs(input.trackKey, input.colors),
    animate,
    durationSec,
    scrim: Math.round((0.8 - amount * 0.22) * 100) / 100,
    artOpacity: input.enabled ? Math.round((0.22 + amount * 0.48) * 100) / 100 : 0,
    blurPx: Math.round(40 + amount * 28),
    crossfadeMs: input.reducedMotion ? 0 : 900,
  };
}
