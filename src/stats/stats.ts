export interface FocusSession {
  id: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
}

export interface DayBucket {
  date: string;
  label: string;
  focusMs: number;
}

export function dayKey(epochMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(epochMs));
}

export function addDays(day: string, delta: number): string {
  const [year, month, date] = day.split("-").map((part) => Number(part));
  const utc = new Date(Date.UTC(year, month - 1, date + delta));
  return utc.toISOString().slice(0, 10);
}

export function weekdayLabel(day: string): string {
  const [year, month, date] = day.split("-").map((part) => Number(part));
  return new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, date)),
  );
}

export function todayFocusMs(sessions: readonly FocusSession[], now: number, timeZone: string): number {
  const today = dayKey(now, timeZone);
  return sessions.reduce((total, session) => {
    return dayKey(session.endedAt, timeZone) === today ? total + session.durationMs : total;
  }, 0);
}

/**
 * Consecutive calendar days with at least one completed focus block.
 * If today has none yet, the streak still counts through yesterday.
 */
export function focusStreak(sessions: readonly FocusSession[], now: number, timeZone: string): number {
  const days = new Set(sessions.map((session) => dayKey(session.endedAt, timeZone)));
  let cursor = dayKey(now, timeZone);
  if (!days.has(cursor)) cursor = addDays(cursor, -1);
  let streak = 0;
  while (days.has(cursor) && streak < 3660) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Seven local days ending today, oldest first. */
export function weeklyFocus(sessions: readonly FocusSession[], now: number, timeZone: string): DayBucket[] {
  const end = dayKey(now, timeZone);
  const start = addDays(end, -6);
  const dates = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const totals = new Map(dates.map((date) => [date, 0]));
  for (const session of sessions) {
    const date = dayKey(session.endedAt, timeZone);
    if (totals.has(date)) totals.set(date, (totals.get(date) ?? 0) + session.durationMs);
  }
  return dates.map((date) => ({
    date,
    label: weekdayLabel(date),
    focusMs: totals.get(date) ?? 0,
  }));
}

export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function sessionsToCsv(sessions: readonly FocusSession[]): string {
  const lines = [
    "id,startedAt,endedAt,durationMs,durationMinutes",
    ...sessions.map((session) =>
      [
        csvEscape(session.id),
        new Date(session.startedAt).toISOString(),
        new Date(session.endedAt).toISOString(),
        String(session.durationMs),
        (session.durationMs / 60_000).toFixed(2),
      ].join(","),
    ),
  ];
  return `${lines.join("\n")}\n`;
}

export function sessionsToJson(sessions: readonly FocusSession[]): string {
  return `${JSON.stringify(sessions, null, 2)}\n`;
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
