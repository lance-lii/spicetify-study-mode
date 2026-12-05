import { describe, expect, it } from "vitest";
import { initialState, type TimerState } from "./machine.js";
import { transitionCopy } from "./messages.js";

function state(patch: Partial<TimerState>): TimerState {
  return { ...initialState({ focusMs: 1000, shortBreakMs: 1000, longBreakMs: 1000, cyclesBeforeLongBreak: 4, autoStartNext: true }), ...patch };
}

describe("transition copy", () => {
  it("announces the next running block", () => {
    expect(
      transitionCopy({
        reason: "tick",
        held: false,
        completed: [{ phase: "focus", startedAt: 0, endedAt: 1, durationMs: 1 }],
        next: state({ phase: "shortBreak", status: "running" }),
      }),
    ).toEqual({ title: "Focus done", body: "Starting break." });
  });

  it("tells the listener to press start when the next block is waiting", () => {
    expect(
      transitionCopy({
        reason: "tick",
        held: false,
        completed: [{ phase: "shortBreak", startedAt: 0, endedAt: 1, durationMs: 1 }],
        next: state({ phase: "focus", status: "waiting" }),
      }).body,
    ).toBe("Focus is ready. Press start.");
  });

  it("explains that a missed block was not counted", () => {
    expect(
      transitionCopy({
        reason: "tick",
        held: true,
        completed: [{ phase: "focus", startedAt: 0, endedAt: 1, durationMs: 1 }],
        next: state({ phase: "shortBreak", status: "waiting" }),
      }).body,
    ).toContain("nothing else was counted");
  });

  it("describes a skip", () => {
    expect(
      transitionCopy({
        reason: "skip",
        held: false,
        completed: [],
        next: state({ phase: "longBreak", status: "running" }),
      }),
    ).toEqual({ title: "Skipped", body: "Starting long break." });
  });
});
