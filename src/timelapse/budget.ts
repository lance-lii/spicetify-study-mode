export const MAX_TIMELAPSE_FRAMES = 720;
/** About 48 MB of JPEG payloads. */
export const MAX_TIMELAPSE_BYTES = 48 * 1024 * 1024;

export function fitFrameSize(
  width: number,
  height: number,
  maxWidth = 640,
  maxHeight = 360,
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: maxWidth, height: maxHeight };
  }
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return {
    width: Math.max(2, Math.round((width * scale) / 2) * 2),
    height: Math.max(2, Math.round((height * scale) / 2) * 2),
  };
}

export function canStoreFrame(input: {
  frameCount: number;
  usedBytes: number;
  nextBytes: number;
  maxFrames?: number;
  maxBytes?: number;
}): boolean {
  const maxFrames = input.maxFrames ?? MAX_TIMELAPSE_FRAMES;
  const maxBytes = input.maxBytes ?? MAX_TIMELAPSE_BYTES;
  if (input.nextBytes <= 0) return false;
  if (input.frameCount >= maxFrames) return false;
  return input.usedBytes + input.nextBytes <= maxBytes;
}
