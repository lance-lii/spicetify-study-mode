export const WIDGET_MARGIN = 12;
export const SNAP_PX = 28;
export const NUDGE_PX = 12;
export const DRAG_THRESHOLD_PX = 4;

export const COLLAPSED_NATURAL = 68;
export const EXPANDED_NATURAL = { width: 300, height: 420 };
/** The card is wider and taller while the lyrics panel is open. */
export const EXPANDED_LYRICS_NATURAL = { width: 320, height: 520 };

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Viewport {
  width: number;
  height: number;
}

/** Top-left of the widget as a fraction of the space that keeps it on screen. */
export interface WidgetAnchor {
  x: number;
  y: number;
}

export type SnapEdge =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "left"
  | "right"
  | "top"
  | "bottom"
  | null;

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function widgetSize(expanded: boolean, scale: number, lyricsOpen = false): Size {
  const safe = Number.isFinite(scale) ? scale : 1;
  if (!expanded) {
    const chip = Math.round(COLLAPSED_NATURAL * Math.min(1.25, Math.max(0.85, safe)));
    return { width: chip, height: chip };
  }
  const natural = lyricsOpen ? EXPANDED_LYRICS_NATURAL : EXPANDED_NATURAL;
  return {
    width: Math.round(natural.width * safe),
    height: Math.round(natural.height * safe),
  };
}

/** Elapsed fraction of the block, 0 at the start and 1 when the time is gone. */
export function blockProgress(remaining: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  const left = Number.isFinite(remaining) ? Math.max(0, remaining) : 0;
  return clampUnit(1 - left / duration);
}

/** Dash offset that leaves a full ring at the start of a block. */
export function ringDashOffset(elapsed: number, circumference: number): number {
  if (!Number.isFinite(circumference) || circumference <= 0) return 0;
  return circumference * clampUnit(elapsed);
}

export function movedEnough(dx: number, dy: number, threshold = DRAG_THRESHOLD_PX): boolean {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
  return dx * dx + dy * dy > threshold * threshold;
}

function axis(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function pointFromAnchor(anchor: WidgetAnchor, viewport: Viewport, size: Size, margin = WIDGET_MARGIN): Point {
  const minX = margin;
  const minY = margin;
  const maxX = Math.max(minX, viewport.width - size.width - margin);
  const maxY = Math.max(minY, viewport.height - size.height - margin);
  return {
    x: minX + clampUnit(anchor.x) * (maxX - minX),
    y: minY + clampUnit(anchor.y) * (maxY - minY),
  };
}

export function anchorFromPoint(point: Point, viewport: Viewport, size: Size, margin = WIDGET_MARGIN): WidgetAnchor {
  const minX = margin;
  const minY = margin;
  const spanX = Math.max(0, viewport.width - size.width - margin * 2);
  const spanY = Math.max(0, viewport.height - size.height - margin * 2);
  return {
    x: spanX <= 0 ? 0 : clampUnit((point.x - minX) / spanX),
    y: spanY <= 0 ? 0 : clampUnit((point.y - minY) / spanY),
  };
}

export function snapPoint(
  point: Point,
  viewport: Viewport,
  size: Size,
  threshold = SNAP_PX,
  margin = WIDGET_MARGIN,
): { point: Point; edge: SnapEdge } {
  const minX = margin;
  const minY = margin;
  const maxX = Math.max(minX, viewport.width - size.width - margin);
  const maxY = Math.max(minY, viewport.height - size.height - margin);
  const x0 = axis(point.x, minX, maxX);
  const y0 = axis(point.y, minY, maxY);
  const nearLeft = x0 - minX <= threshold;
  const nearRight = maxX - x0 <= threshold;
  const nearTop = y0 - minY <= threshold;
  const nearBottom = maxY - y0 <= threshold;
  const x = nearLeft ? minX : nearRight ? maxX : x0;
  const y = nearTop ? minY : nearBottom ? maxY : y0;
  let edge: SnapEdge = null;
  if (nearLeft && nearTop) edge = "top-left";
  else if (nearRight && nearTop) edge = "top-right";
  else if (nearLeft && nearBottom) edge = "bottom-left";
  else if (nearRight && nearBottom) edge = "bottom-right";
  else if (nearLeft) edge = "left";
  else if (nearRight) edge = "right";
  else if (nearTop) edge = "top";
  else if (nearBottom) edge = "bottom";
  return { point: { x, y }, edge };
}

export function dragPoint(input: {
  origin: Point;
  dx: number;
  dy: number;
  viewport: Viewport;
  size: Size;
}): { point: Point; edge: SnapEdge } {
  return snapPoint({ x: input.origin.x + input.dx, y: input.origin.y + input.dy }, input.viewport, input.size);
}

const NUDGE: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

export function nudgePoint(point: Point, key: string, viewport: Viewport, size: Size, shift = false): Point | null {
  const delta = NUDGE[key];
  if (!delta) return null;
  const step = (shift ? 3 : 1) * NUDGE_PX;
  return snapPoint({ x: point.x + delta.x * step, y: point.y + delta.y * step }, viewport, size).point;
}

function asNumber(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function parseWidgetAnchor(x: unknown, y: unknown): WidgetAnchor {
  return { x: clampUnit(asNumber(x, 1)), y: clampUnit(asNumber(y, 0)) };
}
