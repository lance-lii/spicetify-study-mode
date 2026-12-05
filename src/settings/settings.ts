import { clampTimerScale, parseTimerSizeMode, type TimerSizeMode } from "../layout/size.js";
import type { TimerConfig } from "../timer/machine.js";
import { normalizePlaylistUri } from "../playlists/uri.js";

export interface Settings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  autoStartNext: boolean;
  focusPlaylistUri: string;
  breakPlaylistUri: string;
  volumeDipEnabled: boolean;
  /** Fraction of the current volume kept during a transition. 0.4 dips to 40%. */
  volumeDipRatio: number;
  volumeDipHoldMs: number;
  desktopNotifications: boolean;
  chime: boolean;
  /** Tint the timer from the song. Off keeps the static Spotify theme. */
  adaptiveColors: boolean;
  timerSizeMode: TimerSizeMode;
  /** Used when the mode is custom, and remembered when a preset is chosen. */
  timerScale: number;
}

export const DEFAULT_SETTINGS: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  autoStartNext: true,
  focusPlaylistUri: "",
  breakPlaylistUri: "",
  volumeDipEnabled: false,
  volumeDipRatio: 0.4,
  volumeDipHoldMs: 1200,
  desktopNotifications: true,
  chime: true,
  adaptiveColors: true,
  timerSizeMode: "normal",
  timerScale: 1,
};

export function sanitizeSettings(input: unknown): Settings {
  const source = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  return {
    focusMinutes: readNumber(source.focusMinutes, DEFAULT_SETTINGS.focusMinutes, 1, 180),
    shortBreakMinutes: readNumber(source.shortBreakMinutes, DEFAULT_SETTINGS.shortBreakMinutes, 1, 60),
    longBreakMinutes: readNumber(source.longBreakMinutes, DEFAULT_SETTINGS.longBreakMinutes, 1, 120),
    cyclesBeforeLongBreak: readNumber(
      source.cyclesBeforeLongBreak,
      DEFAULT_SETTINGS.cyclesBeforeLongBreak,
      1,
      12,
    ),
    autoStartNext: readBoolean(source.autoStartNext, DEFAULT_SETTINGS.autoStartNext),
    focusPlaylistUri: readPlaylist(source.focusPlaylistUri),
    breakPlaylistUri: readPlaylist(source.breakPlaylistUri),
    volumeDipEnabled: readBoolean(source.volumeDipEnabled, DEFAULT_SETTINGS.volumeDipEnabled),
    volumeDipRatio: readRatio(source.volumeDipRatio, DEFAULT_SETTINGS.volumeDipRatio),
    volumeDipHoldMs: readNumber(source.volumeDipHoldMs, DEFAULT_SETTINGS.volumeDipHoldMs, 200, 5000),
    desktopNotifications: readBoolean(source.desktopNotifications, DEFAULT_SETTINGS.desktopNotifications),
    chime: readBoolean(source.chime, DEFAULT_SETTINGS.chime),
    adaptiveColors: readBoolean(source.adaptiveColors, DEFAULT_SETTINGS.adaptiveColors),
    timerSizeMode: parseTimerSizeMode(source.timerSizeMode),
    timerScale: clampTimerScale(
      typeof source.timerScale === "number"
        ? source.timerScale
        : typeof source.timerScale === "string"
          ? Number(source.timerScale)
          : DEFAULT_SETTINGS.timerScale,
    ),
  };
}

export function toTimerConfig(settings: Settings): TimerConfig {
  return {
    focusMs: settings.focusMinutes * 60_000,
    shortBreakMs: settings.shortBreakMinutes * 60_000,
    longBreakMs: settings.longBreakMinutes * 60_000,
    cyclesBeforeLongBreak: settings.cyclesBeforeLongBreak,
    autoStartNext: settings.autoStartNext,
  };
}

function readNumber(value: unknown, fallback: number, min: number, max: number): number {
  const numeric = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, Math.round(numeric)));
}

function readRatio(value: unknown, fallback: number): number {
  const numeric = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(numeric)) return fallback;
  const rounded = Math.round(numeric * 100) / 100;
  return Math.min(0.9, Math.max(0.05, rounded));
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  return fallback;
}

function readPlaylist(value: unknown): string {
  if (typeof value !== "string") return "";
  return normalizePlaylistUri(value) ?? "";
}
