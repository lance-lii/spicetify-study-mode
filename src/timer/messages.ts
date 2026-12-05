import type { CompletedBlock, Phase, TimerState } from "./machine.js";

export function phaseName(phase: Phase): string {
  if (phase === "focus") return "Focus";
  if (phase === "shortBreak") return "Break";
  return "Long break";
}

export function transitionCopy(input: {
  completed: CompletedBlock[];
  next: TimerState;
  held: boolean;
  reason: "tick" | "skip";
}): { title: string; body: string } {
  if (input.reason === "skip") {
    return {
      title: "Skipped",
      body: input.next.status === "running" ? starting(input.next.phase) : ready(input.next.phase),
    };
  }
  const done = input.completed[0];
  const title = done ? `${phaseName(done.phase)} done` : "Study Mode";
  if (input.held) {
    return {
      title,
      body: "The next block already passed, so nothing else was counted. Press start when you want to continue.",
    };
  }
  return {
    title,
    body: input.next.status === "running" ? starting(input.next.phase) : ready(input.next.phase),
  };
}

function starting(phase: Phase): string {
  if (phase === "focus") return "Starting focus.";
  if (phase === "shortBreak") return "Starting break.";
  return "Starting long break.";
}

function ready(phase: Phase): string {
  if (phase === "focus") return "Focus is ready. Press start.";
  if (phase === "shortBreak") return "Break is ready. Press start.";
  return "Long break is ready. Press start.";
}
