export const TIMER_SIZE_MODES = ["compact", "normal", "large", "custom", "fit"] as const;

export type TimerSizeMode = (typeof TIMER_SIZE_MODES)[number];

export const TIMER_SCALE_MIN = 0.7;
export const TIMER_SCALE_MAX = 2.4;

export const PRESET_SCALE: Record<"compact" | "normal" | "large", number> = {
  compact: 0.85,
  normal: 1,
  large: 1.45,
};

/** Unscaled layout used when fitting the timer into a container. */
export const TIMER_NATURAL_SIZE = {
  cluster: { width: 220, height: 32 },
  badge: { width: 240, height: 40 },
  panel: { width: 280, height: 96 },
} as const;

export function parseTimerSizeMode(value: unknown): TimerSizeMode {
  if (typeof value === "string" && (TIMER_SIZE_MODES as readonly string[]).includes(value)) {
    return value as TimerSizeMode;
  }
  return "normal";
}

export function clampTimerScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const rounded = Math.round(value * 100) / 100;
  return Math.min(TIMER_SCALE_MAX, Math.max(TIMER_SCALE_MIN, rounded));
}

/** Largest scale that keeps the timer inside the container, then clamped. */
export function fitTimerScale(input: {
  containerWidth: number;
  containerHeight: number;
  naturalWidth: number;
  naturalHeight: number;
  padding?: number;
}): number {
  const padding = input.padding ?? 32;
  if (input.naturalWidth <= 0 || input.naturalHeight <= 0) return 1;
  const availableWidth = input.containerWidth - padding * 2;
  const availableHeight = input.containerHeight - padding * 2;
  if (availableWidth <= 0 || availableHeight <= 0) return TIMER_SCALE_MIN;
  return clampTimerScale(Math.min(availableWidth / input.naturalWidth, availableHeight / input.naturalHeight));
}

export function scaleFromDrag(input: { startScale: number; deltaX: number; pxPerStep?: number }): number {
  const pxPerStep = input.pxPerStep ?? 140;
  if (!Number.isFinite(input.deltaX) || pxPerStep === 0) return clampTimerScale(input.startScale);
  return clampTimerScale(input.startScale + input.deltaX / pxPerStep);
}

export function resolveTimerScale(input: {
  mode: TimerSizeMode;
  customScale: number;
  containerWidth?: number;
  containerHeight?: number;
  naturalWidth: number;
  naturalHeight: number;
}): number {
  if (input.mode === "fit") {
    return fitTimerScale({
      containerWidth: input.containerWidth ?? 0,
      containerHeight: input.containerHeight ?? 0,
      naturalWidth: input.naturalWidth,
      naturalHeight: input.naturalHeight,
    });
  }
  if (input.mode === "custom") return clampTimerScale(input.customScale);
  return PRESET_SCALE[input.mode];
}
