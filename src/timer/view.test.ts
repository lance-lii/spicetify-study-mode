import { describe, expect, it } from "vitest";
import { initialState, pause, start, type TimerConfig } from "./machine.js";
import { formatClock, toTimerView } from "./view.js";

const config: TimerConfig = {
  focusMs: 25 * 60_000,
  shortBreakMs: 5 * 60_000,
  longBreakMs: 15 * 60_000,
  cyclesBeforeLongBreak: 4,
  autoStartNext: true,
};

describe("timer view", () => {
  it("formats a countdown, rounding partial seconds up", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(1)).toBe("00:01");
    expect(formatClock(1000)).toBe("00:01");
    expect(formatClock(1001)).toBe("00:02");
    expect(formatClock(25 * 60_000)).toBe("25:00");
    expect(formatClock(3_661_000)).toBe("1:01:01");
    expect(formatClock(-50)).toBe("00:00");
  });

  it("describes idle, running, and paused blocks", () => {
    const idle = toTimerView(initialState(config), 0);
    expect(idle).toMatchObject({
      phaseLabel: "Focus",
      timeLabel: "25:00",
      primaryAction: "start",
      primaryLabel: "Start",
      status: "idle",
    });

    const running = toTimerView(start(initialState(config), config, 0), 1000);
    expect(running.primaryAction).toBe("pause");
    expect(running.timeLabel).toBe("24:59");

    const paused = toTimerView(pause(start(initialState(config), config, 0), 1000), 50_000);
    expect(paused.tooltip).toContain("paused");
    expect(paused.primaryAction).toBe("start");
  });
});
