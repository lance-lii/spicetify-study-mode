import type { Phase } from "../timer/machine.js";

export interface Bookmark {
  trackUri: string;
  positionMs: number;
}

export interface PlaybackSnapshot {
  contextUri: string | null;
  trackUri: string | null;
  positionMs: number;
  volume: number;
}

export interface PlaybackPlan {
  missingPlaylist: boolean;
  /** Persist the track Spotify is currently playing, when it belongs to a managed playlist. */
  bookmark: { playlistUri: string; bookmark: Bookmark } | null;
  /** Start this playlist. Null when playback is already inside it. */
  play: { playlistUri: string; resume: Bookmark | null } | null;
}

export function planPlayback(input: {
  phase: Phase;
  focusUri: string;
  breakUri: string;
  snapshot: PlaybackSnapshot;
  bookmarks: Readonly<Record<string, Bookmark>>;
}): PlaybackPlan {
  const target = input.phase === "focus" ? input.focusUri : input.breakUri;
  const managed = new Set([input.focusUri, input.breakUri].filter((uri) => uri.length > 0));
  let bookmark: PlaybackPlan["bookmark"] = null;
  const { contextUri, trackUri, positionMs } = input.snapshot;
  if (contextUri && trackUri && managed.has(contextUri)) {
    bookmark = {
      playlistUri: contextUri,
      bookmark: {
        trackUri,
        positionMs: Math.max(0, Math.round(positionMs)),
      },
    };
  }
  if (!target) {
    return { missingPlaylist: true, bookmark, play: null };
  }
  if (contextUri === target) {
    return { missingPlaylist: false, bookmark, play: null };
  }
  const saved = input.bookmarks[target];
  return {
    missingPlaylist: false,
    bookmark,
    play: {
      playlistUri: target,
      resume: saved?.trackUri ? saved : null,
    },
  };
}

export function dippedVolume(current: number, ratio: number): number {
  if (!Number.isFinite(current) || current <= 0) return 0;
  const safeRatio = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 1;
  return Math.min(1, Math.max(0, current * safeRatio));
}
