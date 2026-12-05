export interface TimelapsePlan {
  indices: number[];
  fps: number;
  durationSec: number;
}

/**
 * `targetDurationSec` of 0 keeps every frame and sets the length from `fps`.
 * A positive target keeps that runtime by sampling frames evenly at `fps`.
 */
export function planTimelapse(input: { frameCount: number; fps: number; targetDurationSec: number }): TimelapsePlan {
  const fps = clamp(Math.round(input.fps) || 1, 1, 60);
  if (input.frameCount <= 0) return { indices: [], fps, durationSec: 0 };
  const target = input.targetDurationSec > 0 ? input.targetDurationSec : 0;
  const count = target > 0 ? Math.max(1, Math.min(input.frameCount, Math.round(target * fps))) : input.frameCount;
  const indices = sampleIndices(input.frameCount, count);
  return { indices, fps, durationSec: indices.length / fps };
}

export function preferredVideoMime(
  isSupported: (mimeType: string) => boolean,
): { mimeType: string; extension: "webm" | "mp4" } | null {
  const options = [
    { mimeType: "video/webm;codecs=vp9", extension: "webm" as const },
    { mimeType: "video/webm;codecs=vp8", extension: "webm" as const },
    { mimeType: "video/webm", extension: "webm" as const },
    { mimeType: "video/mp4", extension: "mp4" as const },
  ];
  return options.find((option) => isSupported(option.mimeType)) ?? null;
}

function sampleIndices(total: number, count: number): number[] {
  if (count >= total) return Array.from({ length: total }, (_, index) => index);
  if (count <= 1) return [0];
  const indices: number[] = [];
  for (let index = 0; index < count; index += 1) {
    indices.push(Math.round((index * (total - 1)) / (count - 1)));
  }
  return indices;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
