import { describe, expect, it } from "vitest";
import { createMemoryStore } from "./memory.js";
import {
  loadSessions,
  loadSettings,
  loadTimer,
  MAX_SESSIONS,
  parseTimerState,
  saveSessions,
  STORAGE_KEYS,
} from "./persistence.js";
import { DEFAULT_SETTINGS, toTimerConfig } from "../settings/settings.js";
import type { FocusSession } from "../stats/stats.js";

const config = toTimerConfig(DEFAULT_SETTINGS);

describe("persistence", () => {
  it("returns defaults for missing and corrupt values", () => {
    const store = createMemoryStore({
      [STORAGE_KEYS.settings]: "{",
      [STORAGE_KEYS.sessions]: "[]",
      [STORAGE_KEYS.timer]: "null",
    });
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS);
    expect(loadSessions(store)).toEqual([]);
    expect(loadTimer(store, config).status).toBe("idle");
  });

  it("drops malformed sessions and keeps a valid running timer", () => {
    const store = createMemoryStore();
    const sessions: FocusSession[] = [
      { id: "ok", startedAt: 1, endedAt: 2, durationMs: 3 },
      { id: "bad", startedAt: Number.NaN, endedAt: 2, durationMs: 3 },
    ];
    saveSessions(store, sessions);
    expect(loadSessions(store).map((session) => session.id)).toEqual(["ok"]);

    const running = parseTimerState(
      {
        phase: "shortBreak",
        status: "running",
        durationMs: 60_000,
        remainingMs: 30_000,
        runningSince: 10,
        completedInCycle: 2,
        blockStartedAt: 5,
      },
      config,
    );
    expect(running).toMatchObject({ phase: "shortBreak", status: "running", runningSince: 10, completedInCycle: 2 });
    expect(parseTimerState({ phase: "focus", status: "running", durationMs: 60_000, remainingMs: 1, completedInCycle: 0 }, config).status).toBe(
      "idle",
    );
  });

  it("keeps the newest sessions when the log is capped", () => {
    const sessions: FocusSession[] = Array.from({ length: MAX_SESSIONS + 5 }, (_, index) => ({
      id: `s-${index}`,
      startedAt: index,
      endedAt: index + 1,
      durationMs: 1000,
    }));
    const store = createMemoryStore();
    saveSessions(store, sessions);
    const loaded = loadSessions(store);
    expect(loaded).toHaveLength(MAX_SESSIONS);
    expect(loaded[0]?.id).toBe("s-5");
    expect(loaded.at(-1)?.id).toBe(`s-${MAX_SESSIONS + 4}`);
  });
});
