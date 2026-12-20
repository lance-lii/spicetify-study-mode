import { describe, expect, it } from "vitest";
import {
  anchorFromPoint,
  blockProgress,
  dragPoint,
  movedEnough,
  nudgePoint,
  parseWidgetAnchor,
  pointFromAnchor,
  ringDashOffset,
  snapPoint,
  widgetSize,
} from "./widget-geom.js";

const view = { width: 1000, height: 700 };
const chip = { width: 68, height: 68 };

describe("floating widget geometry", () => {
  it("keeps a dragged widget inside the window and snaps it to a corner", () => {
    const dragged = dragPoint({ origin: { x: 900, y: 20 }, dx: 400, dy: -80, viewport: view, size: chip });
    expect(dragged.edge).toBe("top-right");
    expect(dragged.point).toEqual({ x: 1000 - 68 - 12, y: 12 });
  });

  it("snaps to an edge without pulling the other axis", () => {
    const snapped = snapPoint({ x: 18, y: 300 }, view, chip);
    expect(snapped.edge).toBe("left");
    expect(snapped.point.x).toBe(12);
    expect(snapped.point.y).toBe(300);
  });

  it("leaves a point alone when it is away from every edge", () => {
    expect(snapPoint({ x: 400, y: 240 }, view, chip)).toEqual({ point: { x: 400, y: 240 }, edge: null });
  });

  it("remembers a fraction and reclamps when the window or the widget changes size", () => {
    const anchor = anchorFromPoint({ x: 920, y: 12 }, view, chip);
    expect(anchor.x).toBeCloseTo(1, 5);
    expect(anchor.y).toBeCloseTo(0, 5);
    const parked = pointFromAnchor(anchor, { width: 640, height: 480 }, { width: 200, height: 220 });
    expect(parked.x).toBe(640 - 200 - 12);
    expect(parked.y).toBe(12);
    expect(parked.x + 200).toBeLessThanOrEqual(640 - 12);
  });

  it("pins the widget to the margin when it is larger than the window", () => {
    expect(pointFromAnchor({ x: 0.5, y: 0.5 }, { width: 100, height: 80 }, { width: 400, height: 400 })).toEqual({
      x: 12,
      y: 12,
    });
  });

  it("persists anchors and treats garbage as the top-right default", () => {
    expect(parseWidgetAnchor("0.25", 0.5)).toEqual({ x: 0.25, y: 0.5 });
    expect(parseWidgetAnchor(-4, 8)).toEqual({ x: 0, y: 1 });
    expect(parseWidgetAnchor("nope", undefined)).toEqual({ x: 1, y: 0 });
  });

  it("moves with the arrow keys and still snaps into a corner", () => {
    const nudged = nudgePoint({ x: 40, y: 200 }, "ArrowLeft", view, chip, false);
    expect(nudged).toEqual({ x: 12, y: 200 });
    expect(nudgePoint({ x: 40, y: 20 }, "ArrowLeft", view, chip, false)).toEqual({ x: 12, y: 12 });
    expect(nudgePoint({ x: 200, y: 200 }, "ArrowUp", view, chip, true)?.y).toBe(200 - 36);
    expect(nudgePoint({ x: 200, y: 200 }, "Enter", view, chip)).toBeNull();
  });

  it("treats a small pointer jitter as a click and a longer move as a drag", () => {
    expect(movedEnough(2, 2)).toBe(false);
    expect(movedEnough(6, 0)).toBe(true);
  });

  it("sizes the chip and the card from the timer scale", () => {
    expect(widgetSize(false, 1)).toEqual({ width: 68, height: 68 });
    expect(widgetSize(false, 2.4).width).toBeLessThan(widgetSize(true, 1).width);
    expect(widgetSize(true, 1.5)).toEqual({ width: 450, height: 630 });
  });

  it("gives the card more room while lyrics are open", () => {
    expect(widgetSize(true, 1, true)).toEqual({ width: 320, height: 520 });
    expect(widgetSize(true, 1.25, true)).toEqual({ width: 400, height: 650 });
    expect(widgetSize(true, Number.NaN, true)).toEqual({ width: 320, height: 520 });
  });

  it("keeps the old sizes when lyrics are closed or the widget is collapsed", () => {
    expect(widgetSize(true, 1.5)).toEqual({ width: 450, height: 630 });
    expect(widgetSize(true, 1.5, false)).toEqual(widgetSize(true, 1.5));
    expect(widgetSize(true, 1)).toEqual({ width: 300, height: 420 });
    expect(widgetSize(false, 1, true)).toEqual({ width: 68, height: 68 });
    expect(widgetSize(false, 1.5, true)).toEqual(widgetSize(false, 1.5));
  });

  it("turns remaining time into a ring that starts full", () => {
    expect(blockProgress(25 * 60_000, 25 * 60_000)).toBe(0);
    expect(blockProgress(0, 25 * 60_000)).toBe(1);
    expect(blockProgress(12.5 * 60_000, 25 * 60_000)).toBeCloseTo(0.5);
    expect(ringDashOffset(0, 100)).toBe(0);
    expect(ringDashOffset(0.5, 100)).toBe(50);
    expect(blockProgress(10, 0)).toBe(0);
  });
});
