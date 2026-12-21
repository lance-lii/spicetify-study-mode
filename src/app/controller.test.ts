import { describe, expect, it } from "vitest";
import { createController, type Notifier, type PlaybackPort } from "./controller.js";
import type { Bookmark, PlaybackSnapshot } from "../playback/plan.js";
import { DEFAULT_SETTINGS } from "../settings/settings.js";
import { createMemoryStore, type KeyValueStore } from "../storage/memory.js";
import { STORAGE_KEYS } from "../storage/persistence.js";

const focus = "spotify:playlist:37i9dQZF1DWWQRwui0ExPn";
const breakUri = "spotify:playlist:37i9dQZF1DX4sWSpwq3LiO";
const otherFocus = "spotify:playlist:37i9dQZF1DXcBWIGoYBM5M";

function harness(options?: {
  now?: number;
  store?: KeyValueStore;
  snapshot?: Partial<PlaybackSnapshot>;
  playError?: boolean;
}) {
  let now = options?.now ?? Date.parse("2026-03-05T15:00:00.000Z");
  const snapshot: PlaybackSnapshot = {
    contextUri: null,
    trackUri: null,
    positionMs: 0,
    volume: 0.8,
    ...options?.snapshot,
  };
  const plays: { uri: string; resume: Bookmark | null }[] = [];
  const volumes: number[] = [];
  const notices: { title: string; body: string; desktop: boolean }[] = [];
  let pauses = 0;
  let resumes = 0;
  let chimes = 0;
  const playback: PlaybackPort = {
    getSnapshot: () => ({ ...snapshot }),
    async playContext(uri, resume) {
      if (options?.playError) throw new Error("playback failed");
      plays.push({ uri, resume });
      snapshot.contextUri = uri;
      snapshot.trackUri = resume?.trackUri ?? "spotify:track:started";
      snapshot.positionMs = resume?.positionMs ?? 0;
    },
    pause() {
      pauses += 1;
    },
    resume() {
      resumes += 1;
    },
    setVolume(level) {
      volumes.push(level);
      snapshot.volume = level;
    },
  };
  const notifier: Notifier = {
    notify(title, body, desktop) {
      notices.push({ title, body, desktop });
    },
    chime() {
      chimes += 1;
    },
  };
  const store = options?.store ?? createMemoryStore();
  const controller = createController({
    now: () => now,
    store,
    playback,
    notifier,
    delay: async () => {},
    timeZone: "UTC",
  });
  return {
    controller,
    store,
    plays,
    volumes,
    notices,
    snapshot,
    setNow(value: number) {
      now = value;
    },
    get now() {
      return now;
    },
    get pauses() {
      return pauses;
    },
    get resumes() {
      return resumes;
    },
    get chimes() {
      return chimes;
    },
  };
}

function arm(env: ReturnType<typeof harness>, extra?: Record<string, unknown>) {
  env.controller.updateSettings({
    focusMinutes: 1,
    shortBreakMinutes: 1,
    longBreakMinutes: 1,
    cyclesBeforeLongBreak: 4,
    autoStartNext: true,
    focusPlaylistUri: focus,
    breakPlaylistUri: breakUri,
    volumeDipEnabled: false,
    chime: true,
    desktopNotifications: true,
    ...extra,
  });
}

describe("study controller", () => {
  it("plays the focus playlist from the current position when it is already on", async () => {
    const env = harness({ snapshot: { contextUri: focus, trackUri: "spotify:track:a", positionMs: 8_000 } });
    arm(env);
    env.controller.start();
    await env.controller.settle();
    expect(env.plays).toEqual([]);
    expect(env.resumes).toBe(1);
    expect(env.controller.getState().status).toBe("running");
  });

  it("switches playlists when a focus block completes and logs the session", async () => {
    const env = harness();
    arm(env);
    const start = env.now;
    env.controller.start();
    await env.controller.settle();
    expect(env.plays.map((play) => play.uri)).toEqual([focus]);

    env.snapshot.trackUri = "spotify:track:focus9";
    env.snapshot.positionMs = 15_000;
    env.setNow(start + 60_000);
    env.controller.tick();
    await env.controller.settle();

    expect(env.controller.getSessions()).toEqual([
      {
        id: `focus-${start + 60_000}-60000`,
        startedAt: start,
        endedAt: start + 60_000,
        durationMs: 60_000,
      },
    ]);
    expect(env.plays.at(-1)).toEqual({ uri: breakUri, resume: null });
    expect(env.store.get(STORAGE_KEYS.bookmarks)).toContain("spotify:track:focus9");
    expect(env.notices.at(-1)).toMatchObject({ title: "Focus done", body: "Starting break.", desktop: true });
    expect(env.chimes).toBe(1);
    expect(env.controller.view().todayLabel).toBe("1m");
    expect(env.controller.view().streak).toBe(1);
  });

  it("resumes a saved break position the next time a break starts", async () => {
    const store = createMemoryStore({
      [STORAGE_KEYS.bookmarks]: JSON.stringify({
        [breakUri]: { trackUri: "spotify:track:hype", positionMs: 42_000 },
      }),
    });
    const env = harness({ store, snapshot: { contextUri: focus, trackUri: "spotify:track:a", positionMs: 1_000 } });
    arm(env);
    env.controller.start();
    env.setNow(env.now + 60_000);
    env.controller.tick();
    await env.controller.settle();
    expect(env.plays.at(-1)).toEqual({
      uri: breakUri,
      resume: { trackUri: "spotify:track:hype", positionMs: 42_000 },
    });
  });

  it("does not log a skipped focus block", async () => {
    const env = harness();
    arm(env);
    env.controller.start();
    env.controller.skip();
    await env.controller.settle();
    expect(env.controller.getSessions()).toEqual([]);
    expect(env.controller.getState().phase).toBe("shortBreak");
    expect(env.plays.at(-1)?.uri).toBe(breakUri);
    expect(env.notices.at(-1)?.title).toBe("Skipped");
  });

  it("pauses playback with the timer and does not restart the playlist on resume", async () => {
    const env = harness();
    arm(env);
    env.controller.start();
    await env.controller.settle();
    env.controller.pause();
    await env.controller.settle();
    expect(env.controller.getState().status).toBe("paused");
    expect(env.pauses).toBe(1);

    const playsBefore = env.plays.length;
    env.controller.start();
    await env.controller.settle();
    expect(env.plays).toHaveLength(playsBefore);
    expect(env.resumes).toBe(1);
  });

  it("stays silent while paused when the widget or the playlist changes", async () => {
    const env = harness();
    arm(env);
    env.controller.start();
    await env.controller.settle();
    env.controller.pause();
    await env.controller.settle();
    expect(env.plays.map((play) => play.uri)).toEqual([focus]);

    env.controller.updateSettings({ widgetExpanded: true, widgetX: 0.3, timerScale: 1.2, showLyrics: true });
    env.controller.updateSettings({ focusPlaylistUri: otherFocus });
    await env.controller.settle();
    expect(env.controller.getState().status).toBe("paused");
    expect(env.resumes).toBe(0);
    expect(env.plays.map((play) => play.uri)).toEqual([focus]);

    env.controller.start();
    await env.controller.settle();
    expect(env.plays.map((play) => play.uri)).toEqual([focus, otherFocus]);
    expect(env.resumes).toBe(0);
  });

  it("leaves playback alone when only the widget changes while running", async () => {
    const env = harness();
    arm(env);
    env.controller.start();
    await env.controller.settle();
    const noticesBefore = env.notices.length;

    env.controller.updateSettings({ widgetX: 0.5, showLyrics: true });
    await env.controller.settle();
    expect(env.plays.map((play) => play.uri)).toEqual([focus]);
    expect(env.resumes).toBe(0);
    expect(env.notices).toHaveLength(noticesBefore);
  });

  it("does not repeat the missing playlist notice when only the widget changes", async () => {
    const env = harness();
    env.controller.start();
    await env.controller.settle();
    expect(env.notices).toHaveLength(1);
    expect(env.resumes).toBe(1);

    env.controller.updateSettings({ widgetX: 0.5, showLyrics: true });
    await env.controller.settle();
    expect(env.plays).toEqual([]);
    expect(env.resumes).toBe(1);
    expect(env.notices).toHaveLength(1);
  });

  it("switches to a new playlist for the running phase and ignores the other phase", async () => {
    const env = harness();
    arm(env);
    env.controller.start();
    await env.controller.settle();

    env.controller.updateSettings({ breakPlaylistUri: otherFocus });
    await env.controller.settle();
    expect(env.plays.map((play) => play.uri)).toEqual([focus]);
    expect(env.resumes).toBe(0);

    env.controller.updateSettings({ focusPlaylistUri: otherFocus });
    await env.controller.settle();
    expect(env.plays.map((play) => play.uri)).toEqual([focus, otherFocus]);
    expect(env.controller.getState().status).toBe("running");
  });

  it("asks for a playlist and still runs the timer when none is set", async () => {
    const env = harness();
    env.controller.start();
    await env.controller.settle();
    expect(env.plays).toEqual([]);
    expect(env.notices.at(-1)?.body).toContain("focus playlist");
    expect(env.controller.getState().status).toBe("running");
  });

  it("dips volume across a playlist change and restores it if playback fails", async () => {
    const env = harness({ playError: true, snapshot: { volume: 0.8 } });
    arm(env, { volumeDipEnabled: true, volumeDipRatio: 0.5, volumeDipHoldMs: 200 });
    env.controller.start();
    await env.controller.settle();
    expect(env.volumes).toEqual([0.4, 0.8]);
    expect(env.notices.at(-1)?.body).toContain("Couldn't switch playlists");
    expect(env.controller.getState().status).toBe("running");
  });

  it("does not count blocks that elapsed while Spotify was closed", async () => {
    const started = Date.parse("2026-03-05T15:00:00.000Z");
    const store = createMemoryStore({
      [STORAGE_KEYS.settings]: JSON.stringify({
        ...DEFAULT_SETTINGS,
        focusMinutes: 1,
        shortBreakMinutes: 1,
        longBreakMinutes: 1,
        focusPlaylistUri: focus,
        breakPlaylistUri: breakUri,
        chime: false,
        desktopNotifications: false,
      }),
      [STORAGE_KEYS.timer]: JSON.stringify({
        phase: "focus",
        status: "running",
        durationMs: 60_000,
        remainingMs: 60_000,
        runningSince: started,
        completedInCycle: 0,
        blockStartedAt: started,
      }),
    });
    const env = harness({ store, now: started + 10 * 60_000 });
    await env.controller.settle();
    expect(env.controller.getSessions()).toHaveLength(1);
    expect(env.controller.getState()).toMatchObject({ phase: "shortBreak", status: "waiting" });
    expect(env.notices[0]?.body).toContain("nothing else was counted");
    expect(env.plays).toEqual([]);
  });

  it("continues a running timer after reload when the block is still in progress", async () => {
    const started = Date.parse("2026-03-05T15:00:00.000Z");
    const store = createMemoryStore({
      [STORAGE_KEYS.settings]: JSON.stringify({
        ...DEFAULT_SETTINGS,
        focusPlaylistUri: focus,
        breakPlaylistUri: breakUri,
        chime: false,
      }),
      [STORAGE_KEYS.timer]: JSON.stringify({
        phase: "focus",
        status: "running",
        durationMs: 25 * 60_000,
        remainingMs: 25 * 60_000,
        runningSince: started,
        completedInCycle: 0,
        blockStartedAt: started,
      }),
    });
    const env = harness({
      store,
      now: started + 60_000,
      snapshot: { contextUri: "spotify:playlist:someoneelse", trackUri: "spotify:track:z", positionMs: 1 },
    });
    await env.controller.settle();
    expect(env.controller.getState().status).toBe("running");
    expect(env.controller.view().timer.timeLabel).toBe("24:00");
    expect(env.plays.map((play) => play.uri)).toEqual([focus]);
    expect(env.controller.getSessions()).toEqual([]);
  });

  it("remembers a moved playhead and ignores tiny position jitter", () => {
    const env = harness({ snapshot: { contextUri: focus, trackUri: "spotify:track:a", positionMs: 1_000 } });
    arm(env);
    env.controller.captureBookmark();
    env.snapshot.positionMs = 2_000;
    env.controller.captureBookmark();
    env.snapshot.positionMs = 5_000;
    env.snapshot.trackUri = "spotify:track:b";
    env.controller.captureBookmark();
    const saved = JSON.parse(env.store.get(STORAGE_KEYS.bookmarks) ?? "{}") as Record<string, Bookmark>;
    expect(saved[focus]).toEqual({ trackUri: "spotify:track:b", positionMs: 5_000 });
  });

  it("resets the timer and pauses music without deleting history", async () => {
    const env = harness();
    arm(env);
    env.controller.start();
    env.setNow(env.now + 60_000);
    env.controller.tick();
    env.controller.reset();
    await env.controller.settle();
    expect(env.controller.getState().status).toBe("idle");
    expect(env.controller.getSessions()).toHaveLength(1);
    expect(env.pauses).toBe(1);
    expect(env.controller.exportCsv()).toContain("durationMinutes");
    env.controller.clearSessions();
    expect(env.controller.exportJson().trim()).toBe("[]");
  });

  it("waits for the listener when auto-start is off", async () => {
    const env = harness();
    arm(env, { autoStartNext: false });
    const start = env.now;
    env.controller.start();
    env.setNow(start + 60_000);
    env.controller.tick();
    await env.controller.settle();
    expect(env.controller.getState()).toMatchObject({ phase: "shortBreak", status: "waiting" });
    expect(env.plays).toHaveLength(1);
    expect(env.notices.at(-1)?.body).toBe("Break is ready. Press start.");
  });
});
