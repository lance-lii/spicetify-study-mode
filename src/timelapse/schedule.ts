import type { Phase, Status } from "../timer/machine.js";

export function shouldCaptureFrame(input: {
  enabled: boolean;
  phase: Phase;
  status: Status;
  now: number;
  lastCaptureAt: number | null;
  /** Focus block identity. A new block captures immediately. */
  blockStartedAt: number | null;
  lastSeenBlockStart: number | null;
  intervalMs: number;
}): boolean {
  if (!input.enabled) return false;
  if (input.phase !== "focus" || input.status !== "running") return false;
  if (input.blockStartedAt != null && input.blockStartedAt !== input.lastSeenBlockStart) return true;
  if (input.lastCaptureAt == null) return true;
  return input.now - input.lastCaptureAt >= Math.max(1, input.intervalMs);
}

/** The camera should be open only while a focus block is actually running. */
export function cameraWanted(input: { enabled: boolean; phase: Phase; status: Status }): boolean {
  return input.enabled && input.phase === "focus" && input.status === "running";
}

export function shouldAttemptCamera(lastFailureAt: number | null, now: number, cooldownMs = 20_000): boolean {
  if (lastFailureAt == null) return true;
  return now - lastFailureAt >= cooldownMs;
}
