import { clampTimerScale, parseTimerSizeMode, type TimerSizeMode } from "../layout/size.js";
import { clampBackgroundIntensity, parseBackgroundMotion, parseBackgroundStyle, type BackgroundMotion, type BackgroundStyle } from "../theme/background.js";
import { parseFloatingScope, parseTimerPlacement, type FloatingScope, type TimerPlacement } from "../ui/placement.js";
import { parseWidgetAnchor } from "../ui/widget-geom.js";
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
  /** Webcam timelapse. Off until the user turns it on. */
  timelapseEnabled: boolean;
  /** Seconds between captured frames during a running focus block. */
  timelapseIntervalSec: number;
  /** Frames per second of the saved video. */
  timelapseFps: number;
  /** 0 keeps every frame. A positive value is the target video length in seconds. */
  timelapseTargetSec: number;
  timelapseOverlayTime: boolean;
  timelapseOverlayDate: boolean;
  timelapseOverlayBlocks: boolean;
  timerSizeMode: TimerSizeMode;
  /** Used when the mode is custom, and remembered when a preset is chosen. */
  timerScale: number;
  /** Blurred cover and color blobs behind the focus screen, panel, and expanded widget. */
  dynamicBackground: boolean;
  /** 20–100. Higher is more of the cover and less of the scrim. */
  backgroundIntensity: number;
  backgroundMotion: BackgroundMotion;
  /** Glass shows the cover. Blur is the heavier wash. */
  backgroundStyle: BackgroundStyle;
  /** Synced lyrics on the focus screen and the expanded widget. */
  showLyrics: boolean;
  /** Player bar cluster, or the draggable widget that replaces the lyrics pill. */
  timerPlacement: TimerPlacement;
  /** Where the floating widget is shown. Ignored when placement is the player bar. */
  floatingScope: FloatingScope;
  widgetExpanded: boolean;
  /** 0–1, top-left within the on-screen area. 1,0 is the top-right corner. */
  widgetX: number;
  widgetY: number;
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
  timelapseEnabled: false,
  timelapseIntervalSec: 10,
  timelapseFps: 12,
  timelapseTargetSec: 0,
  timelapseOverlayTime: true,
  timelapseOverlayDate: true,
  timelapseOverlayBlocks: true,
  timerSizeMode: "normal",
  timerScale: 1,
  dynamicBackground: true,
  backgroundIntensity: 70,
  backgroundMotion: "calm",
  backgroundStyle: "glass",
  showLyrics: false,
  timerPlacement: "floating",
  floatingScope: "lyrics",
  widgetExpanded: false,
  widgetX: 1,
  widgetY: 0,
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
    timelapseEnabled: readBoolean(source.timelapseEnabled, DEFAULT_SETTINGS.timelapseEnabled),
    timelapseIntervalSec: readNumber(source.timelapseIntervalSec, DEFAULT_SETTINGS.timelapseIntervalSec, 2, 120),
    timelapseFps: readNumber(source.timelapseFps, DEFAULT_SETTINGS.timelapseFps, 1, 30),
    timelapseTargetSec: readNumber(source.timelapseTargetSec, DEFAULT_SETTINGS.timelapseTargetSec, 0, 180),
    timelapseOverlayTime: readBoolean(source.timelapseOverlayTime, DEFAULT_SETTINGS.timelapseOverlayTime),
    timelapseOverlayDate: readBoolean(source.timelapseOverlayDate, DEFAULT_SETTINGS.timelapseOverlayDate),
    timelapseOverlayBlocks: readBoolean(source.timelapseOverlayBlocks, DEFAULT_SETTINGS.timelapseOverlayBlocks),
    timerSizeMode: parseTimerSizeMode(source.timerSizeMode),
    dynamicBackground: readBoolean(source.dynamicBackground, DEFAULT_SETTINGS.dynamicBackground),
    backgroundIntensity: clampBackgroundIntensity(
      typeof source.backgroundIntensity === "number"
        ? source.backgroundIntensity
        : typeof source.backgroundIntensity === "string"
          ? Number(source.backgroundIntensity)
          : DEFAULT_SETTINGS.backgroundIntensity,
    ),
    backgroundMotion: parseBackgroundMotion(source.backgroundMotion),
    backgroundStyle: parseBackgroundStyle(source.backgroundStyle),
    showLyrics: readBoolean(source.showLyrics, DEFAULT_SETTINGS.showLyrics),
    timerPlacement: parseTimerPlacement(source.timerPlacement),
    floatingScope: parseFloatingScope(source.floatingScope),
    widgetExpanded: readBoolean(source.widgetExpanded, DEFAULT_SETTINGS.widgetExpanded),
    widgetX: parseWidgetAnchor(source.widgetX, source.widgetY).x,
    widgetY: parseWidgetAnchor(source.widgetX, source.widgetY).y,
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
