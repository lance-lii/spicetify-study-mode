import { describe, expect, it } from "vitest";
import {
  addDays,
  dayKey,
  focusStreak,
  formatDuration,
  sessionsToCsv,
  sessionsToJson,
  todayFocusMs,
  weeklyFocus,
  type FocusSession,
} from "./stats.js";

const zone = "UTC";

function session(endedAt: string, durationMs: number, startedAt = endedAt): FocusSession {
  const end = Date.parse(endedAt);
  return {
    id: `focus-${end}`,
    startedAt: Date.parse(startedAt),
    endedAt: end,
    durationMs,
  };
}

describe("stats aggregation", () => {
  it("buckets a timestamp by timezone", () => {
    const instant = Date.parse("2026-03-07T04:30:00.000Z");
    expect(dayKey(instant, "UTC")).toBe("2026-03-07");
    expect(dayKey(instant, "America/New_York")).toBe("2026-03-06");
  });

  it("sums only the focus that finished today", () => {
    const sessions = [
      session("2026-03-04T23:00:00.000Z", 25 * 60_000),
      session("2026-03-05T01:00:00.000Z", 25 * 60_000),
      session("2026-03-05T15:00:00.000Z", 10 * 60_000),
    ];
    const now = Date.parse("2026-03-05T18:00:00.000Z");
    expect(todayFocusMs(sessions, now, zone)).toBe(35 * 60_000);
  });

  it("counts a streak through yesterday when today is still empty", () => {
    const sessions = [
      session("2026-03-01T12:00:00.000Z", 60_000),
      session("2026-03-02T12:00:00.000Z", 60_000),
      session("2026-03-03T12:00:00.000Z", 60_000),
    ];
    expect(focusStreak(sessions, Date.parse("2026-03-03T20:00:00.000Z"), zone)).toBe(3);
    expect(focusStreak(sessions, Date.parse("2026-03-04T20:00:00.000Z"), zone)).toBe(3);
    expect(focusStreak(sessions, Date.parse("2026-03-05T20:00:00.000Z"), zone)).toBe(0);
    expect(focusStreak([], Date.parse("2026-03-05T20:00:00.000Z"), zone)).toBe(0);
  });

  it("breaks the streak across a missing day", () => {
    const sessions = [
      session("2026-03-01T12:00:00.000Z", 60_000),
      session("2026-03-03T12:00:00.000Z", 60_000),
    ];
    expect(focusStreak(sessions, Date.parse("2026-03-03T12:00:00.000Z"), zone)).toBe(1);
  });

  it("builds seven daily buckets ending today and sums same-day sessions", () => {
    const now = Date.parse("2026-03-04T12:00:00.000Z");
    const sessions = [
      session("2026-02-26T12:00:00.000Z", 5 * 60_000),
      session("2026-03-04T08:00:00.000Z", 25 * 60_000),
      session("2026-03-04T09:00:00.000Z", 25 * 60_000),
      session("2026-03-10T09:00:00.000Z", 99 * 60_000),
    ];
    const week = weeklyFocus(sessions, now, zone);
    expect(week.map((day) => day.date)).toEqual([
      "2026-02-26",
      "2026-02-27",
      "2026-02-28",
      "2026-03-01",
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
    ]);
    expect(week[0]).toMatchObject({ label: "Thu", focusMs: 5 * 60_000 });
    expect(week[6]).toMatchObject({ label: "Wed", focusMs: 50 * 60_000 });
    expect(week[3]?.focusMs).toBe(0);
    expect(addDays("2026-03-04", -6)).toBe("2026-02-26");
  });

  it("formats durations and exports csv and json", () => {
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(25 * 60_000)).toBe("25m");
    expect(formatDuration(90 * 60_000)).toBe("1h 30m");
    expect(formatDuration(120 * 60_000)).toBe("2h");

    const sessions = [session("2026-03-05T00:00:00.000Z", 25 * 60_000, "2026-03-04T23:35:00.000Z")];
    sessions[0] = { ...sessions[0], id: 'say "hi", friend' };
    const csv = sessionsToCsv(sessions);
    expect(csv.startsWith("id,startedAt,endedAt,durationMs,durationMinutes\n")).toBe(true);
    expect(csv).toContain('"say ""hi"", friend"');
    expect(csv).toContain("2026-03-05T00:00:00.000Z");
    expect(csv).toContain(",1500000,25.00");

    const exported = JSON.parse(sessionsToJson(sessions)) as FocusSession[];
    expect(exported).toEqual(sessions);
  });
});
