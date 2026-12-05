import { phaseName } from "./messages.js";
import { remainingMs, type TimerState } from "./machine.js";

export interface TimerView {
  phase: TimerState["phase"];
  phaseLabel: string;
  timeLabel: string;
  status: TimerState["status"];
  primaryAction: "start" | "pause";
  primaryLabel: string;
  tooltip: string;
}

/** Countdown clock. Partial seconds round up so the full block shows until a second has elapsed. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) return `${hours}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

export function toTimerView(state: TimerState, now: number): TimerView {
  const timeLabel = formatClock(remainingMs(state, now));
  const phaseLabel = phaseName(state.phase);
  const primaryAction = state.status === "running" ? "pause" : "start";
  const primaryLabel = primaryAction === "pause" ? "Pause" : "Start";
  let tooltip = `${phaseLabel} ${timeLabel}`;
  if (state.status === "paused") tooltip = `${phaseLabel} paused at ${timeLabel}`;
  if (state.status === "waiting") tooltip = `${phaseLabel} ready, ${timeLabel}`;
  if (state.status === "idle") tooltip = `Start focus, ${timeLabel}`;
  return {
    phase: state.phase,
    phaseLabel,
    timeLabel,
    status: state.status,
    primaryAction,
    primaryLabel,
    tooltip,
  };
}
