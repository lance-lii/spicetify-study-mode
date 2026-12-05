import type { Bookmark } from "../playback/plan.js";
import type { FocusSession } from "../stats/stats.js";
import { sanitizeSettings, toTimerConfig, type Settings } from "../settings/settings.js";
import { initialState, type TimerConfig, type TimerState } from "../timer/machine.js";
import type { KeyValueStore } from "./memory.js";

export const STORAGE_KEYS = {
  settings: "study-mode:settings",
  sessions: "study-mode:sessions",
  timer: "study-mode:timer",
  bookmarks: "study-mode:bookmarks",
} as const;

export const MAX_SESSIONS = 2000;

export function loadSettings(store: KeyValueStore): Settings {
  return sanitizeSettings(readJson(store, STORAGE_KEYS.settings));
}

export function saveSettings(store: KeyValueStore, settings: Settings): void {
  store.set(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export function loadSessions(store: KeyValueStore): FocusSession[] {
  const parsed = readJson(store, STORAGE_KEYS.sessions);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isSession).slice(-MAX_SESSIONS);
}

export function saveSessions(store: KeyValueStore, sessions: readonly FocusSession[]): void {
  store.set(STORAGE_KEYS.sessions, JSON.stringify(sessions.slice(-MAX_SESSIONS)));
}

export function loadTimer(store: KeyValueStore, config: TimerConfig): TimerState {
  return parseTimerState(readJson(store, STORAGE_KEYS.timer), config);
}

export function saveTimer(store: KeyValueStore, state: TimerState): void {
  store.set(STORAGE_KEYS.timer, JSON.stringify(state));
}

export function loadBookmarks(store: KeyValueStore): Record<string, Bookmark> {
  const parsed = readJson(store, STORAGE_KEYS.bookmarks);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const bookmarks: Record<string, Bookmark> = {};
  for (const [uri, value] of Object.entries(parsed)) {
    if (!value || typeof value !== "object") continue;
    const record = value as Record<string, unknown>;
    if (typeof record.trackUri !== "string" || !record.trackUri) continue;
    if (typeof record.positionMs !== "number" || !Number.isFinite(record.positionMs)) continue;
    bookmarks[uri] = { trackUri: record.trackUri, positionMs: Math.max(0, Math.round(record.positionMs)) };
  }
  return bookmarks;
}

export function saveBookmarks(store: KeyValueStore, bookmarks: Readonly<Record<string, Bookmark>>): void {
  store.set(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
}

export function parseTimerState(raw: unknown, config: TimerConfig): TimerState {
  const fallback = initialState(config);
  if (!raw || typeof raw !== "object") return fallback;
  const value = raw as Record<string, unknown>;
  const phase = value.phase === "focus" || value.phase === "shortBreak" || value.phase === "longBreak" ? value.phase : null;
  const status =
    value.status === "idle" || value.status === "running" || value.status === "paused" || value.status === "waiting"
      ? value.status
      : null;
  if (!phase || !status) return fallback;
  const durationMs = finite(value.durationMs);
  const remainingMs = finite(value.remainingMs);
  const completedInCycle = finite(value.completedInCycle);
  if (durationMs == null || remainingMs == null || completedInCycle == null) return fallback;
  if (durationMs < 1000 || remainingMs < 0 || completedInCycle < 0) return fallback;
  const runningSince = value.runningSince == null ? null : finite(value.runningSince);
  const blockStartedAt = value.blockStartedAt == null ? null : finite(value.blockStartedAt);
  if (status === "running" && runningSince == null) return fallback;
  return {
    phase,
    status,
    durationMs: Math.round(durationMs),
    remainingMs: Math.round(remainingMs),
    runningSince: status === "running" ? runningSince : null,
    completedInCycle: Math.round(completedInCycle),
    blockStartedAt,
  };
}

export function configFromStore(store: KeyValueStore): { settings: Settings; config: TimerConfig } {
  const settings = loadSettings(store);
  return { settings, config: toTimerConfig(settings) };
}

function readJson(store: KeyValueStore, key: string): unknown {
  const raw = store.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function isSession(value: unknown): value is FocusSession {
  if (!value || typeof value !== "object") return false;
  const session = value as Record<string, unknown>;
  return (
    typeof session.id === "string" &&
    typeof session.startedAt === "number" &&
    typeof session.endedAt === "number" &&
    typeof session.durationMs === "number" &&
    Number.isFinite(session.startedAt) &&
    Number.isFinite(session.endedAt) &&
    Number.isFinite(session.durationMs) &&
    session.durationMs >= 0
  );
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
