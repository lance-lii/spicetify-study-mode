export const LYRIC_SYNCS = ["line", "word", "static", "instrumental", "none"] as const;
export type LyricSync = (typeof LYRIC_SYNCS)[number];

export interface LyricWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface LyricLine {
  text: string;
  startMs: number;
  endMs: number;
  words: LyricWord[];
  /** Harmony or answer vocal, drawn smaller when the payload includes one. */
  backgroundWords?: LyricWord[];
  background?: boolean;
  opposite?: boolean;
}

export interface LyricPage {
  sync: LyricSync;
  lines: LyricLine[];
  /** Catalogue name from Spotify, when the payload includes one. */
  provider: string;
}

const EMPTY: LyricPage = { sync: "none", lines: [], provider: "" };
const NOTE = /^[\s♪♫♩♬🎵🎶•.·♪]+$/u;

export function spotifyTrackId(uri: string): string | null {
  const match = /^spotify:track:([A-Za-z0-9]+)$/.exec(uri.trim());
  return match?.[1] ?? null;
}

export function parseSpotifyLyrics(payload: unknown): LyricPage {
  const root = record(payload);
  const lyrics = record(root?.lyrics) ?? root;
  if (!lyrics) return EMPTY;
  const rawLines = Array.isArray(lyrics.lines) ? lyrics.lines : [];
  const provider = text(lyrics.providerDisplayName) || text(lyrics.provider);
  const parsed = rawLines.map((line, index) => parseLine(line, rawLines[index + 1])).filter((line) => line.text.length > 0);
  if (parsed.length === 0 || parsed.every((line) => NOTE.test(line.text))) {
    return parsed.length === 0 && !lyrics.syncType ? EMPTY : { sync: "instrumental", lines: [], provider };
  }
  const syncType = text(lyrics.syncType);
  const wordTimed = parsed.some((line) => line.words.length > 0);
  let sync: LyricSync = "line";
  if (syncType === "UNSYNCED") sync = "static";
  else if (wordTimed && (syncType === "SYLLABLE_SYNCED" || syncType === "LINE_SYNCED" || syncType === "")) sync = "word";
  else if (syncType !== "LINE_SYNCED" && syncType !== "SYLLABLE_SYNCED" && parsed.every((line) => line.startMs === 0)) sync = "static";
  if (sync === "static") {
    return { sync, lines: parsed.map((line) => ({ ...line, startMs: 0, endMs: 0, words: [] })), provider };
  }
  return { sync, lines: parsed, provider };
}

export function highlightIndex(page: Pick<LyricPage, "sync" | "lines">, positionMs: number): number {
  if (page.sync !== "line" && page.sync !== "word") return -1;
  return activeLineIndex(page.lines, positionMs);
}

export function activeLineIndex(lines: readonly { startMs: number }[], positionMs: number): number {
  if (!Number.isFinite(positionMs)) return -1;
  let active = -1;
  for (const line of lines) {
    if (line.startMs <= positionMs) active += 1;
    else break;
  }
  return active;
}

export function activeWordIndex(words: readonly { startMs: number }[], positionMs: number): number {
  return activeLineIndex(words, positionMs);
}

export function lineSeekMs(line: { startMs: number }): number {
  if (!Number.isFinite(line.startMs)) return 0;
  return Math.max(0, Math.round(line.startMs));
}

function parseLine(value: unknown, next: unknown): LyricLine {
  const line = record(value);
  const following = record(next);
  const wordsText = text(line?.words);
  const startMs = millis(line?.startTimeMs);
  const statedEnd = millis(line?.endTimeMs);
  const nextStart = millis(following?.startTimeMs);
  const endMs = statedEnd > startMs ? statedEnd : nextStart > startMs ? nextStart : startMs;
  const syllables = Array.isArray(line?.syllables) ? line.syllables : [];
  return { text: wordsText.trim(), startMs, endMs, words: splitSyllables(wordsText, syllables, endMs) };
}

function splitSyllables(words: string, syllables: readonly unknown[], lineEndMs: number): LyricWord[] {
  let cursor = 0;
  const pieces: LyricWord[] = [];
  for (const syllable of syllables) {
    const item = record(syllable);
    if (!item) continue;
    const count = Math.max(0, Math.round(millis(item.numChars ?? item.charsCount)));
    const startMs = millis(item.startTimeMs);
    const endMs = millis(item.endTimeMs);
    if (count === 0 || !Number.isFinite(startMs)) continue;
    const text = words.slice(cursor, cursor + count);
    cursor += count;
    if (!text) continue;
    pieces.push({ text, startMs, endMs: endMs > startMs ? endMs : lineEndMs });
  }
  return pieces;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function millis(value: unknown): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}
