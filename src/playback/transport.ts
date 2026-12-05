export const REPEAT_MODES = ["off", "context", "track"] as const;
export type RepeatMode = (typeof REPEAT_MODES)[number];

export function formatTrackTime(ms: number): string {
  const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${ss}`;
  return `${minutes}:${ss}`;
}

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function seekRatio(positionMs: number, durationMs: number): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return 0;
  const position = Number.isFinite(positionMs) ? positionMs : 0;
  return clampUnit(position / durationMs);
}

export function positionFromRatio(ratio: number, durationMs: number): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return 0;
  return Math.round(clampUnit(ratio) * durationMs);
}

export function pointerRatio(client: number, origin: number, span: number): number {
  if (!Number.isFinite(client) || !Number.isFinite(origin) || !Number.isFinite(span) || span <= 0) return 0;
  return clampUnit((client - origin) / span);
}

export function nudgePosition(positionMs: number, durationMs: number, deltaMs: number): number {
  const duration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  const position = Number.isFinite(positionMs) ? positionMs : 0;
  const delta = Number.isFinite(deltaMs) ? deltaMs : 0;
  return Math.min(duration, Math.max(0, Math.round(position + delta)));
}

export function nextRepeat(mode: RepeatMode): RepeatMode {
  if (mode === "off") return "context";
  if (mode === "context") return "track";
  return "off";
}

export function repeatFromCode(code: number): RepeatMode {
  if (code === 1) return "context";
  if (code === 2) return "track";
  return "off";
}

export function repeatToCode(mode: RepeatMode): number {
  if (mode === "context") return 1;
  if (mode === "track") return 2;
  return 0;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
}

export interface TrackSource {
  name?: string;
  artists?: { name?: string }[];
  duration?: { milliseconds?: number };
  metadata?: {
    title?: string;
    artist_name?: string;
    album_artist_name?: string;
    duration?: string;
  };
}

export function trackTitle(item: TrackSource | null | undefined): string {
  const title = item?.metadata?.title ?? item?.name ?? "";
  const trimmed = title.trim();
  return trimmed || "Nothing playing";
}

export function trackArtist(item: TrackSource | null | undefined): string {
  const named = item?.metadata?.artist_name || item?.metadata?.album_artist_name || "";
  if (named.trim()) return named.trim();
  return (item?.artists ?? [])
    .map((artist) => artist.name?.trim())
    .filter((name): name is string => Boolean(name))
    .join(", ");
}

export function durationFromItem(item: TrackSource | null | undefined, fallbackMs = 0): number {
  const fromItem = item?.duration?.milliseconds;
  if (typeof fromItem === "number" && Number.isFinite(fromItem) && fromItem > 0) return fromItem;
  const meta = Number(item?.metadata?.duration);
  if (Number.isFinite(meta) && meta > 0) return meta;
  return Number.isFinite(fallbackMs) && fallbackMs > 0 ? fallbackMs : 0;
}
