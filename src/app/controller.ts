import { dippedVolume, planPlayback, type Bookmark, type PlaybackSnapshot } from "../playback/plan.js";
import {
  focusStreak,
  formatDuration,
  sessionsToCsv,
  sessionsToJson,
  todayFocusMs,
  weeklyFocus,
  type FocusSession,
} from "../stats/stats.js";
import { sanitizeSettings, toTimerConfig, type Settings } from "../settings/settings.js";
import {
  loadBookmarks,
  loadSessions,
  loadTimer,
  saveBookmarks,
  saveSessions,
  saveSettings,
  saveTimer,
  configFromStore,
  MAX_SESSIONS,
} from "../storage/persistence.js";
import type { KeyValueStore } from "../storage/memory.js";
import {
  pause,
  reset,
  skip,
  start,
  tick,
  withConfig,
  type Phase,
  type TimerState,
} from "../timer/machine.js";
import { transitionCopy } from "../timer/messages.js";
import { toTimerView, type TimerView } from "../timer/view.js";

export interface PlaybackPort {
  getSnapshot(): PlaybackSnapshot;
  playContext(playlistUri: string, resume: Bookmark | null): Promise<void>;
  pause(): void;
  resume(): void;
  setVolume(level: number): void;
}

export interface Notifier {
  notify(title: string, body: string, desktop: boolean): void;
  chime(): void;
}

export interface ControllerDeps {
  now(): number;
  store: KeyValueStore;
  playback: PlaybackPort;
  notifier: Notifier;
  delay(ms: number): Promise<void>;
  /** IANA timezone used for today, streak, and the weekly chart. */
  timeZone?: string;
}

export interface StudyView {
  timer: TimerView;
  todayLabel: string;
  todayMs: number;
  streak: number;
  week: ReturnType<typeof weeklyFocus>;
  settings: Settings;
  sessionCount: number;
}

export interface StudyController {
  start(): void;
  pause(): void;
  toggle(): void;
  skip(): void;
  reset(): void;
  tick(): void;
  updateSettings(input: unknown): Settings;
  clearSessions(): void;
  captureBookmark(): void;
  getState(): TimerState;
  getSettings(): Settings;
  getSessions(): FocusSession[];
  view(): StudyView;
  exportCsv(): string;
  exportJson(): string;
  settle(): Promise<void>;
}

const BOOKMARK_MOVE_MS = 5000;

export function createController(deps: ControllerDeps): StudyController {
  const timeZone = deps.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  let { settings, config } = configFromStore(deps.store);
  let sessions = loadSessions(deps.store);
  let bookmarks = loadBookmarks(deps.store);
  let state = loadTimer(deps.store, config);
  let chain: Promise<void> = Promise.resolve();
  let dipToken = 0;

  const startup = tick(state, config, deps.now());
  if (startup.completed.length > 0 || startup.state !== state) {
    state = startup.state;
    appendCompleted(startup.completed);
    persistTimer();
    if (startup.completed.length > 0) announce(startup.completed, state, startup.held, "tick");
    if (state.status === "running") enqueue(() => applyPlayback(state.phase));
  } else if (state.status === "running") {
    enqueue(() => applyPlayback(state.phase));
  }

  function enqueue(task: () => Promise<void> | void): void {
    chain = chain.then(task).catch((error: unknown) => {
      console.error("[study-mode]", error);
    });
  }

  function persistTimer(): void {
    saveTimer(deps.store, state);
  }

  function appendCompleted(completed: { phase: Phase; startedAt: number; endedAt: number; durationMs: number }[]): void {
    let changed = false;
    for (const block of completed) {
      if (block.phase !== "focus") continue;
      sessions.push({
        id: `focus-${block.endedAt}-${block.durationMs}`,
        startedAt: block.startedAt,
        endedAt: block.endedAt,
        durationMs: block.durationMs,
      });
      changed = true;
    }
    if (!changed) return;
    if (sessions.length > MAX_SESSIONS) sessions = sessions.slice(-MAX_SESSIONS);
    saveSessions(deps.store, sessions);
  }

  function announce(
    completed: { phase: Phase; startedAt: number; endedAt: number; durationMs: number }[],
    next: TimerState,
    held: boolean,
    reason: "tick" | "skip",
  ): void {
    const copy = transitionCopy({ completed, next, held, reason });
    deps.notifier.notify(copy.title, copy.body, settings.desktopNotifications);
    if (settings.chime) deps.notifier.chime();
  }

  async function applyPlayback(phase: Phase): Promise<void> {
    const plan = planPlayback({
      phase,
      focusUri: settings.focusPlaylistUri,
      breakUri: settings.breakPlaylistUri,
      snapshot: deps.playback.getSnapshot(),
      bookmarks,
    });
    if (plan.bookmark) remember(plan.bookmark.playlistUri, plan.bookmark.bookmark);
    if (plan.missingPlaylist) {
      deps.notifier.notify(
        "Study Mode",
        phase === "focus"
          ? "Pick a focus playlist in Study Mode settings."
          : "Pick a break playlist in Study Mode settings.",
        false,
      );
      deps.playback.resume();
      return;
    }
    if (!plan.play) {
      deps.playback.resume();
      return;
    }
    const token = ++dipToken;
    const currentVolume = deps.playback.getSnapshot().volume;
    if (settings.volumeDipEnabled) {
      deps.playback.setVolume(dippedVolume(currentVolume, settings.volumeDipRatio));
    }
    try {
      await deps.playback.playContext(plan.play.playlistUri, plan.play.resume);
    } catch (error) {
      console.error("[study-mode] playlist switch failed", error);
      deps.notifier.notify("Study Mode", "Couldn't switch playlists. The timer is still running.", false);
    } finally {
      if (settings.volumeDipEnabled) {
        await deps.delay(settings.volumeDipHoldMs);
        if (token === dipToken) deps.playback.setVolume(currentVolume);
      }
    }
  }

  function remember(playlistUri: string, bookmark: Bookmark): void {
    const previous = bookmarks[playlistUri];
    if (
      previous &&
      previous.trackUri === bookmark.trackUri &&
      Math.abs(previous.positionMs - bookmark.positionMs) < BOOKMARK_MOVE_MS
    ) {
      return;
    }
    bookmarks = { ...bookmarks, [playlistUri]: bookmark };
    saveBookmarks(deps.store, bookmarks);
  }

  function finishIfDue(): boolean {
    const result = tick(state, config, deps.now());
    if (result.completed.length === 0) return false;
    state = result.state;
    appendCompleted(result.completed);
    persistTimer();
    announce(result.completed, state, result.held, "tick");
    if (state.status === "running") enqueue(() => applyPlayback(state.phase));
    return true;
  }

  return {
    start() {
      if (finishIfDue()) return;
      if (state.status === "running") return;
      state = start(state, config, deps.now());
      persistTimer();
      enqueue(() => applyPlayback(state.phase));
    },
    pause() {
      if (finishIfDue()) return;
      if (state.status !== "running") return;
      state = pause(state, deps.now());
      persistTimer();
      enqueue(async () => {
        deps.playback.pause();
      });
    },
    toggle() {
      if (state.status === "running") this.pause();
      else this.start();
    },
    skip() {
      if (state.status === "idle") return;
      const next = skip(state, config, deps.now());
      if (next === state) return;
      state = next;
      persistTimer();
      announce([], state, false, "skip");
      if (state.status === "running") enqueue(() => applyPlayback(state.phase));
    },
    reset() {
      const wasRunning = state.status === "running";
      state = reset(config);
      persistTimer();
      if (wasRunning) {
        enqueue(async () => {
          deps.playback.pause();
        });
      }
    },
    tick() {
      finishIfDue();
    },
    updateSettings(input: unknown): Settings {
      const prevActiveUri = state.phase === "focus" ? settings.focusPlaylistUri : settings.breakPlaylistUri;
      settings = sanitizeSettings({ ...settings, ...(input && typeof input === "object" ? input : {}) });
      config = toTimerConfig(settings);
      state = withConfig(state, config);
      saveSettings(deps.store, settings);
      persistTimer();
      const nextActiveUri = state.phase === "focus" ? settings.focusPlaylistUri : settings.breakPlaylistUri;
      // Only a change to the playlist that is playing now needs playback. Widget
      // moves, resizes, and lyric toggles save here too, and a paused timer must
      // stay silent: start() applies playback when the listener resumes.
      if (state.status === "running" && prevActiveUri !== nextActiveUri) {
        enqueue(() => applyPlayback(state.phase));
      }
      return settings;
    },
    clearSessions() {
      sessions = [];
      saveSessions(deps.store, sessions);
    },
    captureBookmark() {
      const snapshot = deps.playback.getSnapshot();
      if (!snapshot.contextUri || !snapshot.trackUri) return;
      const managed = snapshot.contextUri === settings.focusPlaylistUri || snapshot.contextUri === settings.breakPlaylistUri;
      if (!managed) return;
      remember(snapshot.contextUri, {
        trackUri: snapshot.trackUri,
        positionMs: Math.max(0, Math.round(snapshot.positionMs)),
      });
    },
    getState: () => state,
    getSettings: () => settings,
    getSessions: () => sessions.slice(),
    view(): StudyView {
      const now = deps.now();
      return {
        timer: toTimerView(state, now),
        todayMs: todayFocusMs(sessions, now, timeZone),
        todayLabel: formatDuration(todayFocusMs(sessions, now, timeZone)),
        streak: focusStreak(sessions, now, timeZone),
        week: weeklyFocus(sessions, now, timeZone),
        settings,
        sessionCount: sessions.length,
      };
    },
    exportCsv: () => sessionsToCsv(sessions),
    exportJson: () => sessionsToJson(sessions),
    settle: () => chain,
  };
}
