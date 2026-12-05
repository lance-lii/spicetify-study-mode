import { describe, expect, it } from "vitest";
import {
  initialState,
  pause,
  remainingMs,
  reset,
  skip,
  start,
  tick,
  withConfig,
  type TimerConfig,
  type TimerState,
} from "./machine.js";

const config: TimerConfig = {
  focusMs: 10_000,
  shortBreakMs: 5_000,
  longBreakMs: 8_000,
  cyclesBeforeLongBreak: 4,
  autoStartNext: true,
};

function begin(): TimerState {
  return start(initialState(config), config, 0);
}

function finish(state: TimerState, current: TimerConfig = config) {
  const end = (state.runningSince ?? 0) + state.remainingMs;
  return tick(state, current, end);
}

describe("timer state machine", () => {
  it("starts idle on a full focus block", () => {
    expect(initialState(config)).toMatchObject({
      phase: "focus",
      status: "idle",
      durationMs: 10_000,
      remainingMs: 10_000,
      runningSince: null,
      completedInCycle: 0,
    });
  });

  it("starts, pauses, and resumes without resetting the block", () => {
    const running = begin();
    expect(running.status).toBe("running");
    expect(remainingMs(running, 4_000)).toBe(6_000);

    const paused = pause(running, 4_000);
    expect(paused).toMatchObject({ status: "paused", remainingMs: 6_000, runningSince: null });
    expect(remainingMs(paused, 50_000)).toBe(6_000);

    const resumed = start(paused, config, 20_000);
    expect(resumed).toMatchObject({ status: "running", remainingMs: 6_000, runningSince: 20_000, blockStartedAt: 0 });
    expect(remainingMs(resumed, 22_000)).toBe(4_000);
  });

  it("ignores start while running and pause while idle", () => {
    const running = begin();
    expect(start(running, config, 500)).toBe(running);
    const idle = initialState(config);
    expect(pause(idle, 500)).toBe(idle);
    expect(skip(idle, config, 500)).toBe(idle);
  });

  it("does nothing before the block ends", () => {
    const running = begin();
    const result = tick(running, config, 9_999);
    expect(result.completed).toEqual([]);
    expect(result.state).toBe(running);
  });

  it("completes focus into a short break when auto-start is on", () => {
    const result = finish(begin());
    expect(result.held).toBe(false);
    expect(result.completed).toEqual([
      { phase: "focus", startedAt: 0, endedAt: 10_000, durationMs: 10_000 },
    ]);
    expect(result.state).toMatchObject({
      phase: "shortBreak",
      status: "running",
      durationMs: 5_000,
      runningSince: 10_000,
      completedInCycle: 1,
    });
  });

  it("arms the next block without starting it when auto-start is off", () => {
    const manual: TimerConfig = { ...config, autoStartNext: false };
    const running = start(initialState(manual), manual, 0);
    const result = tick(running, manual, 10_000);
    expect(result.state).toMatchObject({
      phase: "shortBreak",
      status: "waiting",
      remainingMs: 5_000,
      runningSince: null,
      completedInCycle: 1,
    });
  });

  it("keeps the original start time when a paused block is finished", () => {
    let state = begin();
    state = pause(state, 4_000);
    state = start(state, config, 20_000);
    const result = tick(state, config, 26_000);
    expect(result.completed[0]).toMatchObject({
      phase: "focus",
      startedAt: 0,
      endedAt: 26_000,
      durationMs: 10_000,
    });
  });

  it("schedules a long break every fourth completed focus and then starts over", () => {
    let state = begin();
    const phases: string[] = [];
    for (let block = 0; block < 8; block += 1) {
      const result = finish(state);
      phases.push(result.state.phase);
      state = result.state;
    }
    expect(phases).toEqual([
      "shortBreak",
      "focus",
      "shortBreak",
      "focus",
      "shortBreak",
      "focus",
      "longBreak",
      "focus",
    ]);
    expect(state.completedInCycle).toBe(0);
  });

  it("uses a long break after every focus when the cycle length is 1", () => {
    const every: TimerConfig = { ...config, cyclesBeforeLongBreak: 1 };
    const result = finish(start(initialState(every), every, 0), every);
    expect(result.state.phase).toBe("longBreak");
    expect(result.state.completedInCycle).toBe(0);
  });

  it("does not count a skipped focus toward the long break", () => {
    let state = begin();
    for (let index = 0; index < 3; index += 1) {
      state = finish(state).state;
      state = finish(state).state;
    }
    expect(state.phase).toBe("focus");
    expect(state.completedInCycle).toBe(3);

    const skipped = skip(state, config, (state.runningSince ?? 0) + 100);
    expect(skipped.phase).toBe("shortBreak");
    expect(skipped.completedInCycle).toBe(3);

    const afterBreak = finish(skipped).state;
    expect(afterBreak.phase).toBe("focus");
    const fourth = finish(afterBreak);
    expect(fourth.completed[0]?.phase).toBe("focus");
    expect(fourth.state.phase).toBe("longBreak");
  });

  it("skips a break back to focus", () => {
    const onBreak = finish(begin()).state;
    const skipped = skip(onBreak, config, (onBreak.runningSince ?? 0) + 10);
    expect(skipped.phase).toBe("focus");
    expect(skipped.completedInCycle).toBe(1);
  });

  it("does not invent focus time for blocks that already elapsed", () => {
    const running = begin();
    const result = tick(running, config, 10_000 + 5_000);
    expect(result.held).toBe(true);
    expect(result.completed.map((block) => block.phase)).toEqual(["focus"]);
    expect(result.state).toMatchObject({
      phase: "shortBreak",
      status: "waiting",
      remainingMs: 5_000,
      runningSince: null,
    });
  });

  it("continues into the next block when that block is still in progress", () => {
    const running = begin();
    const result = tick(running, config, 12_000);
    expect(result.held).toBe(false);
    expect(result.state.status).toBe("running");
    expect(result.state.phase).toBe("shortBreak");
    expect(remainingMs(result.state, 12_000)).toBe(3_000);
  });

  it("does not complete a paused block after the original end time", () => {
    const paused = pause(begin(), 1_000);
    const result = tick(paused, config, 999_999);
    expect(result.completed).toEqual([]);
    expect(result.state).toBe(paused);
  });

  it("resets to an idle focus block and clears the cycle", () => {
    const midCycle = finish(finish(begin()).state).state;
    expect(midCycle.completedInCycle).toBe(1);
    expect(reset(config)).toMatchObject({ phase: "focus", status: "idle", completedInCycle: 0, remainingMs: 10_000 });
  });

  it("applies a new focus length only before the block is running", () => {
    const idle = withConfig(initialState(config), { ...config, focusMs: 3_000 });
    expect(idle.remainingMs).toBe(3_000);
    const running = begin();
    expect(withConfig(running, { ...config, focusMs: 3_000 })).toBe(running);
    const waiting = tick(start(initialState({ ...config, autoStartNext: false }), { ...config, autoStartNext: false }, 0), {
      ...config,
      autoStartNext: false,
    }, 10_000).state;
    const updated = withConfig(waiting, { ...config, autoStartNext: false, shortBreakMs: 9_000 });
    expect(updated.phase).toBe("shortBreak");
    expect(updated.remainingMs).toBe(9_000);
  });

  it("rejects a zero-length block by using a one second minimum", () => {
    const tiny = initialState({ ...config, focusMs: 0 });
    expect(tiny.durationMs).toBe(1_000);
  });
});
