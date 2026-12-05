export type Phase = "focus" | "shortBreak" | "longBreak";

export type Status = "idle" | "running" | "paused" | "waiting";

export interface TimerConfig {
  focusMs: number;
  shortBreakMs: number;
  longBreakMs: number;
  /** Completed focus blocks that trigger a long break. Minimum 1. */
  cyclesBeforeLongBreak: number;
  /** Start the next block as soon as the current one finishes. */
  autoStartNext: boolean;
}

export interface TimerState {
  phase: Phase;
  status: Status;
  /** Full length of the armed or running block. */
  durationMs: number;
  /**
   * Remaining time at the last pause or at the moment the block started running.
   * While running, wall-clock progress is subtracted from this value.
   */
  remainingMs: number;
  /** Epoch ms when the current running stretch began. Null when not running. */
  runningSince: number | null;
  /** Focus blocks completed since the last long break. */
  completedInCycle: number;
  /** Epoch ms when the current block was first started, including pauses. */
  blockStartedAt: number | null;
}

export interface CompletedBlock {
  phase: Phase;
  startedAt: number;
  endedAt: number;
  durationMs: number;
}

export interface TickResult {
  state: TimerState;
  completed: CompletedBlock[];
  /**
   * The block that was running finished, and the following block was already
   * over too. Study Mode does not invent those missed blocks. It waits.
   */
  held: boolean;
}

const MIN_BLOCK_MS = 1000;

export function durationOf(phase: Phase, config: TimerConfig): number {
  const raw =
    phase === "focus" ? config.focusMs : phase === "shortBreak" ? config.shortBreakMs : config.longBreakMs;
  if (!Number.isFinite(raw) || raw < MIN_BLOCK_MS) return MIN_BLOCK_MS;
  return Math.round(raw);
}

export function initialState(config: TimerConfig): TimerState {
  const durationMs = durationOf("focus", config);
  return {
    phase: "focus",
    status: "idle",
    durationMs,
    remainingMs: durationMs,
    runningSince: null,
    completedInCycle: 0,
    blockStartedAt: null,
  };
}

export function remainingMs(state: TimerState, now: number): number {
  if (state.status === "running" && state.runningSince != null) {
    return Math.max(0, state.remainingMs - (now - state.runningSince));
  }
  return Math.max(0, state.remainingMs);
}

export function start(state: TimerState, _config: TimerConfig, now: number): TimerState {
  if (state.status === "running") return state;
  if (state.status === "paused") {
    return { ...state, status: "running", runningSince: now };
  }
  return {
    ...state,
    status: "running",
    remainingMs: state.durationMs,
    runningSince: now,
    blockStartedAt: now,
  };
}

export function pause(state: TimerState, now: number): TimerState {
  if (state.status !== "running" || state.runningSince == null) return state;
  const elapsed = Math.max(0, now - state.runningSince);
  return {
    ...state,
    status: "paused",
    remainingMs: Math.max(0, state.remainingMs - elapsed),
    runningSince: null,
  };
}

export function skip(state: TimerState, config: TimerConfig, now: number): TimerState {
  if (state.status === "idle") return state;
  return armNext(state, config, now, false);
}

export function reset(config: TimerConfig): TimerState {
  return initialState(config);
}

export function withConfig(state: TimerState, config: TimerConfig): TimerState {
  if (state.status === "idle") {
    const durationMs = durationOf("focus", config);
    return { ...initialState(config), durationMs, remainingMs: durationMs };
  }
  if (state.status === "waiting") {
    const durationMs = durationOf(state.phase, config);
    return { ...state, durationMs, remainingMs: durationMs };
  }
  return state;
}

/**
 * Complete the running block if its end time has arrived.
 * At most one block is credited. A later block that already elapsed is not
 * counted; the timer waits at the start of the immediate next block instead.
 */
export function tick(state: TimerState, config: TimerConfig, now: number): TickResult {
  if (state.status !== "running" || state.runningSince == null) {
    return { state, completed: [], held: false };
  }
  const end = state.runningSince + state.remainingMs;
  if (now < end) return { state, completed: [], held: false };

  const completed: CompletedBlock = {
    phase: state.phase,
    startedAt: state.blockStartedAt ?? end - state.durationMs,
    endedAt: end,
    durationMs: state.durationMs,
  };
  let next = armNext(state, config, end, state.phase === "focus");
  let held = false;
  if (next.status === "running" && next.runningSince != null) {
    const nextEnd = next.runningSince + next.remainingMs;
    if (now >= nextEnd) {
      held = true;
      next = {
        ...next,
        status: "waiting",
        runningSince: null,
        blockStartedAt: null,
        remainingMs: next.durationMs,
      };
    }
  }
  return { state: next, completed: [completed], held };
}

function armNext(state: TimerState, config: TimerConfig, at: number, countFocus: boolean): TimerState {
  const next = nextPhase(state, config, countFocus);
  const durationMs = durationOf(next.phase, config);
  if (config.autoStartNext) {
    return {
      phase: next.phase,
      status: "running",
      durationMs,
      remainingMs: durationMs,
      runningSince: at,
      completedInCycle: next.completedInCycle,
      blockStartedAt: at,
    };
  }
  return {
    phase: next.phase,
    status: "waiting",
    durationMs,
    remainingMs: durationMs,
    runningSince: null,
    completedInCycle: next.completedInCycle,
    blockStartedAt: null,
  };
}

function nextPhase(
  state: TimerState,
  config: TimerConfig,
  countFocus: boolean,
): { phase: Phase; completedInCycle: number } {
  if (state.phase !== "focus") {
    return { phase: "focus", completedInCycle: state.completedInCycle };
  }
  if (!countFocus) {
    return { phase: "shortBreak", completedInCycle: state.completedInCycle };
  }
  const done = state.completedInCycle + 1;
  const threshold = Math.max(1, Math.round(config.cyclesBeforeLongBreak) || 1);
  if (done >= threshold) {
    return { phase: "longBreak", completedInCycle: 0 };
  }
  return { phase: "shortBreak", completedInCycle: done };
}
