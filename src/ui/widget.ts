import { clampTimerScale, resolveTimerScale, scaleFromDrag, TIMER_SCALE_MAX, TIMER_SCALE_MIN, type TimerSizeMode } from "../layout/size.js";
import type { MusicPort } from "../platform/music.js";
import type { TimerView } from "../timer/view.js";
import { mountDynamicBackground, type BackgroundFrame } from "./dynamic-bg.js";
import { mountLyricPanel, type LyricFeed } from "./lyric-panel.js";
import { mountNowPlaying } from "./now-playing.js";
import { ICONS } from "./icons.js";
import { shouldShowWidget, type FloatingScope, type TimerPlacement } from "./placement.js";
import {
  anchorFromPoint,
  COLLAPSED_NATURAL,
  dragPoint,
  EXPANDED_NATURAL,
  movedEnough,
  nudgePoint,
  pointFromAnchor,
  ringDashOffset,
  WIDGET_MARGIN,
  widgetSize,
  type Point,
  type Size,
  type WidgetAnchor,
} from "./widget-geom.js";

const RING_C = 2 * Math.PI * 15;

const RESIZE_GRIP =
  '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">' +
  '<path d="M11 1 1 11M11 5 5 11M11 9 9 11" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>' +
  "</svg>";

/** Keeps the box inside the window, but never smaller than the collapsed chip. */
function clampToViewport(size: Size, vp: { width: number; height: number }): Size {
  return {
    width: Math.min(size.width, Math.max(COLLAPSED_NATURAL, vp.width - WIDGET_MARGIN * 2)),
    height: Math.min(size.height, Math.max(COLLAPSED_NATURAL, vp.height - WIDGET_MARGIN * 2)),
  };
}

function scalePercent(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}

/** Synthetic or already-released pointers make capture calls throw; that must not break a drag. */
function capturePointer(element: Element, pointerId: number): void {
  try {
    element.setPointerCapture?.(pointerId);
  } catch {
    // The pointer is not active. Window and widget listeners still see the events.
  }
}

function releasePointer(element: Element, pointerId: number): void {
  try {
    if (element.hasPointerCapture?.(pointerId)) element.releasePointerCapture(pointerId);
  } catch {
    // Already released.
  }
}

function afterTwoFrames(done: () => void): void {
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(() => requestAnimationFrame(done));
    return;
  }
  setTimeout(done, 0);
}

export interface WidgetHandlers {
  onToggle: () => void;
  onSkip: () => void;
  onReset: () => void;
  onOpen: () => void;
  onFocus: () => void;
  onResize: (scale: number) => void;
  onExpanded: (expanded: boolean) => void;
  onMove: (anchor: WidgetAnchor) => void;
  onSize: (mode: "compact" | "normal" | "large") => void;
  onLyrics: () => void;
}

export interface WidgetUpdate {
  view: TimerView;
  lyricsVisible: boolean;
  focusOpen: boolean;
  placement: TimerPlacement;
  scope: FloatingScope;
  expanded: boolean;
  anchor: WidgetAnchor;
  mode: TimerSizeMode;
  scale: number;
  progress: number;
  recording: boolean;
  background?: BackgroundFrame;
  lyrics?: LyricFeed;
}

export interface StudyWidget {
  update(frame: WidgetUpdate): void;
  destroy(): void;
}

export function mountStudyWidget(doc: Document, handlers: WidgetHandlers, music: MusicPort): StudyWidget {
  const widget = doc.createElement("div");
  widget.id = "study-mode-widget";
  widget.hidden = true;
  widget.dataset.expanded = "false";
  widget.setAttribute("role", "group");
  widget.setAttribute("aria-label", "Study Mode");

  const background = mountDynamicBackground(widget);

  const chip = doc.createElement("button");
  chip.type = "button";
  chip.className = "study-mode-chip";
  chip.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown ArrowLeft ArrowRight");
  chip.setAttribute("aria-expanded", "false");
  const ring = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  ring.setAttribute("viewBox", "0 0 36 36");
  ring.setAttribute("class", "study-mode-ring");
  ring.setAttribute("aria-hidden", "true");
  const track = circle(doc, "study-mode-ring-track");
  const value = circle(doc, "study-mode-ring-value");
  ring.append(track, value);
  const chipTime = doc.createElement("span");
  chipTime.className = "study-mode-chip-time";
  const chipRec = doc.createElement("span");
  chipRec.className = "study-mode-rec";
  chipRec.hidden = true;
  chipRec.textContent = "REC";
  chip.append(ring, chipTime, chipRec);

  const card = doc.createElement("div");
  card.className = "study-mode-card";
  card.hidden = true;

  const handle = doc.createElement("div");
  handle.className = "study-mode-handle";
  handle.tabIndex = 0;
  handle.setAttribute("aria-label", "Move Study Mode. Arrow keys change its position.");
  handle.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown ArrowLeft ArrowRight");
  const phase = doc.createElement("span");
  phase.className = "study-mode-phase";
  const collapse = iconButton(doc, "Collapse to an icon", ICONS.collapse, () => handlers.onExpanded(false));
  collapse.setAttribute("aria-expanded", "false");
  handle.append(phase, collapse);

  const clock = doc.createElement("p");
  clock.className = "study-mode-clock";
  const meter = doc.createElement("div");
  meter.className = "study-mode-meter";
  meter.setAttribute("role", "progressbar");
  meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", "100");
  meter.setAttribute("aria-label", "Block progress");
  const meterFill = doc.createElement("span");
  meterFill.style.transform = "scaleX(0)";
  meter.append(meterFill);

  const actions = doc.createElement("div");
  actions.className = "study-mode-actions";
  const toggle = button(doc, handlers.onToggle);
  const toggleIcon = doc.createElement("span");
  toggleIcon.className = "study-mode-icon";
  toggleIcon.innerHTML = ICONS.play;
  const recording = doc.createElement("span");
  recording.className = "study-mode-rec";
  recording.hidden = true;
  recording.textContent = "REC";
  toggle.append(toggleIcon, recording);
  const skip = iconButton(doc, "Skip to the next block", ICONS.skip, handlers.onSkip);
  const lyricsButton = iconButton(doc, "Show lyrics", ICONS.lyrics, handlers.onLyrics);
  actions.append(
    toggle,
    skip,
    iconButton(doc, "Reset the timer", ICONS.reset, handlers.onReset),
    lyricsButton,
    iconButton(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen),
    iconButton(doc, "Open focus timer", ICONS.expand, handlers.onFocus),
  );

  const player = mountNowPlaying(doc, music);
  const lyrics = mountLyricPanel(doc, (positionMs) => music.seek(positionMs));
  const quick = doc.createElement("div");
  quick.className = "study-mode-quick";
  quick.setAttribute("role", "group");
  quick.setAttribute("aria-label", "Timer size");
  for (const mode of ["compact", "normal", "large"] as const) {
    const choice = doc.createElement("button");
    choice.type = "button";
    choice.dataset.size = mode;
    choice.textContent = mode === "compact" ? "Compact" : mode === "normal" ? "Normal" : "Large";
    choice.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      handlers.onSize(mode);
    });
    quick.append(choice);
  }

  const resize = doc.createElement("div");
  resize.className = "study-mode-resize";
  resize.tabIndex = 0;
  resize.setAttribute("role", "slider");
  resize.setAttribute("aria-label", "Resize timer");
  resize.setAttribute("aria-valuemin", String(TIMER_SCALE_MIN));
  resize.setAttribute("aria-valuemax", String(TIMER_SCALE_MAX));
  resize.setAttribute("aria-valuenow", "1");
  resize.setAttribute("aria-valuetext", scalePercent(1));
  resize.innerHTML = RESIZE_GRIP;

  card.append(handle, clock, meter, actions, player.element, lyrics.element, quick, resize);
  widget.append(chip, card);
  doc.body.append(widget);

  let expanded = false;
  let applied = 1;
  let dragging = false;
  let resizing = false;
  let lyricsActive = false;
  let nudgeToken = 0;
  let suppressClick = false;
  let currentPoint: Point = { x: 12, y: 12 };
  let currentSize: Size = widgetSize(false, 1);
  let currentAnchor: WidgetAnchor = { x: 1, y: 0 };
  let dragState: { pointer: number; origin: Point; startX: number; startY: number; moved: boolean } | null = null;

  const viewOf = (): { width: number; height: number } => {
    const win = doc.defaultView;
    return { width: win?.innerWidth ?? doc.documentElement.clientWidth, height: win?.innerHeight ?? doc.documentElement.clientHeight };
  };

  const lastBox = { x: Number.NaN, y: Number.NaN, width: Number.NaN, height: Number.NaN };
  const applyBox = (point: Point, size: Size): void => {
    currentPoint = point;
    currentSize = size;
    const rx = Math.round(point.x);
    const ry = Math.round(point.y);
    if (rx === lastBox.x && ry === lastBox.y && size.width === lastBox.width && size.height === lastBox.height) return;
    lastBox.x = rx;
    lastBox.y = ry;
    lastBox.width = size.width;
    lastBox.height = size.height;
    // Position on the compositor: left/top stay pinned and the translate carries the move.
    widget.style.left = "0px";
    widget.style.top = "0px";
    widget.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    widget.style.width = `${size.width}px`;
    widget.style.height = `${size.height}px`;
  };

  /** Size changes grow out of the corner the widget is parked nearest to. */
  let lastOrigin = "";
  const applyOrigin = (): void => {
    const origin = `${currentAnchor.y >= 0.5 ? "bottom" : "top"} ${currentAnchor.x >= 0.5 ? "right" : "left"}`;
    if (origin === lastOrigin) return;
    lastOrigin = origin;
    widget.style.setProperty("--widget-origin", origin);
  };
  applyOrigin();

  const applyScale = (scale: number): void => {
    applied = scale;
    widget.style.setProperty("--study-timer-scale", String(scale));
    resize.setAttribute("aria-valuenow", String(scale));
    resize.setAttribute("aria-valuetext", scalePercent(scale));
  };

  const boxFor = (vp: { width: number; height: number }): Size =>
    clampToViewport(widgetSize(expanded, applied, lyricsActive), vp);

  const beginDrag = (event: PointerEvent, from: HTMLElement): void => {
    if (event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    if (from !== chip && target?.closest("button, .study-mode-resize")) return;
    if (resizing || dragState) return;
    dragging = true;
    dragState = { pointer: event.pointerId, origin: { ...currentPoint }, startX: event.clientX, startY: event.clientY, moved: false };
    capturePointer(from, event.pointerId);
  };

  const moveDrag = (event: PointerEvent): void => {
    if (!dragState || event.pointerId !== dragState.pointer) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (movedEnough(dx, dy)) dragState.moved = true;
    const next = dragPoint({ origin: dragState.origin, dx, dy, viewport: viewOf(), size: currentSize });
    widget.classList.add("is-dragging");
    applyBox(next.point, currentSize);
  };

  const endDrag = (event: PointerEvent): void => {
    if (!dragState || event.pointerId !== dragState.pointer) return;
    const moved = dragState.moved;
    dragState = null;
    dragging = false;
    widget.classList.remove("is-dragging");
    if (!moved) return;
    suppressClick = true;
    window.setTimeout(() => {
      suppressClick = false;
    }, 0);
    currentAnchor = anchorFromPoint(currentPoint, viewOf(), currentSize);
    applyOrigin();
    handlers.onMove(currentAnchor);
  };

  chip.addEventListener("pointerdown", (event) => beginDrag(event, chip));
  handle.addEventListener("pointerdown", (event) => beginDrag(event, handle));
  widget.addEventListener("pointermove", moveDrag);
  widget.addEventListener("pointerup", endDrag);
  widget.addEventListener("pointercancel", endDrag);
  chip.addEventListener("click", (event) => {
    if (!suppressClick) {
      handlers.onExpanded(true);
      return;
    }
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  });

  widget.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && expanded) {
      event.preventDefault();
      handlers.onExpanded(false);
      chip.focus();
      return;
    }
    if (event.target !== chip && event.target !== handle) return;
    const next = nudgePoint(currentPoint, event.key, viewOf(), currentSize, event.shiftKey);
    if (!next) return;
    event.preventDefault();
    // A keyboard nudge lands at once; the class turns the position transition off for it.
    widget.classList.add("is-nudging");
    nudgeToken += 1;
    const token = nudgeToken;
    applyBox(next, currentSize);
    currentAnchor = anchorFromPoint(next, viewOf(), currentSize);
    applyOrigin();
    handlers.onMove(currentAnchor);
    afterTwoFrames(() => {
      if (token === nudgeToken) widget.classList.remove("is-nudging");
    });
  });

  resize.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    if (resizing || dragging) return;
    event.preventDefault();
    event.stopPropagation();
    // update() runs on every timer tick. While this is set it leaves the scale and the box
    // alone, so a tick cannot snap the card back to the saved size in the middle of a drag.
    resizing = true;
    widget.classList.add("is-dragging");
    const pointerId = event.pointerId;
    capturePointer(resize, pointerId);
    const startX = event.clientX;
    const startScale = applied;
    const paint = (scale: number): void => {
      applyScale(scale);
      const vp = viewOf();
      const nextSize = boxFor(vp);
      applyBox(pointFromAnchor(currentAnchor, vp, nextSize), nextSize);
    };
    const move = (pointer: PointerEvent): void => {
      if (pointer.pointerId !== pointerId) return;
      paint(scaleFromDrag({ startScale, deltaX: pointer.clientX - startX }));
    };
    const finish = (pointer: PointerEvent, commit: boolean): void => {
      if (pointer.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      releasePointer(resize, pointerId);
      resizing = false;
      widget.classList.remove("is-dragging");
      // A cancelled gesture saves nothing, so put the card back where the drag started.
      paint(commit ? scaleFromDrag({ startScale, deltaX: pointer.clientX - startX }) : startScale);
      if (commit) handlers.onResize(applied);
    };
    const up = (pointer: PointerEvent): void => finish(pointer, true);
    const cancel = (pointer: PointerEvent): void => finish(pointer, false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  });
  resize.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 0.1 : 0.05;
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") next = clampTimerScale(applied + step);
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = clampTimerScale(applied - step);
    if (event.key === "Home") next = 1;
    if (event.key === "End") next = TIMER_SCALE_MAX;
    if (next == null) return;
    event.preventDefault();
    handlers.onResize(next);
  });

  const onResizeWindow = (): void => {
    if (dragging || resizing) return;
    const vp = viewOf();
    const size = boxFor(vp);
    applyBox(pointFromAnchor(currentAnchor, vp, size), size);
  };
  doc.defaultView?.addEventListener("resize", onResizeWindow);

  return {
    update(frame) {
      const show = shouldShowWidget(frame);
      expanded = frame.expanded;
      const glass = (frame.background?.style ?? "glass") === "glass";
      widget.classList.toggle("is-glass", glass && frame.expanded);
      player.update(show && frame.expanded);
      const lyricFeed = frame.lyrics;
      const lyricsOn = show && frame.expanded && lyricFeed?.show === true;
      lyricsActive = lyricsOn;
      widget.classList.toggle("is-lyrics", lyricsOn);
      lyricsButton.setAttribute("aria-pressed", lyricFeed?.show === true ? "true" : "false");
      lyricsButton.setAttribute("aria-label", lyricFeed?.show === true ? "Hide lyrics" : "Show lyrics");
      lyrics.update({
        show: lyricFeed?.show === true,
        visible: lyricsOn,
        status: lyricFeed?.status ?? "idle",
        page: lyricFeed?.page ?? { sync: "none", lines: [], provider: "" },
        positionMs: lyricFeed?.positionMs ?? 0,
        playing: lyricFeed?.playing === true,
        reducedMotion: lyricFeed?.reducedMotion === true,
        trackUri: lyricFeed?.trackUri ?? "",
      });
      widget.hidden = !show;
      widget.dataset.expanded = frame.expanded ? "true" : "false";
      chip.setAttribute("aria-expanded", frame.expanded ? "true" : "false");
      collapse.setAttribute("aria-expanded", frame.expanded ? "true" : "false");
      chip.hidden = frame.expanded;
      card.hidden = !frame.expanded;
      const vp = viewOf();
      // A resize drag owns the scale until the pointer lifts; the frame still carries the old one.
      if (!resizing) {
        applyScale(
          resolveTimerScale({
            mode: frame.mode,
            customScale: frame.scale,
            containerWidth: Math.max(320, vp.width * 0.42),
            containerHeight: Math.max(240, vp.height * 0.42),
            naturalWidth: EXPANDED_NATURAL.width,
            naturalHeight: EXPANDED_NATURAL.height,
          }),
        );
      }
      if (!dragging && !resizing) {
        const size = clampToViewport(widgetSize(frame.expanded, applied, lyricsOn), vp);
        currentAnchor = frame.anchor;
        applyOrigin();
        applyBox(pointFromAnchor(frame.anchor, vp, size), size);
      }
      const elapsed = Number.isFinite(frame.progress) ? Math.min(1, Math.max(0, frame.progress)) : 0;
      value.style.strokeDasharray = String(RING_C);
      value.style.strokeDashoffset = String(ringDashOffset(elapsed, RING_C));
      chipTime.textContent = frame.view.timeLabel;
      // h:mm:ss needs a smaller face to stay inside the ring.
      chipTime.classList.toggle("is-long", frame.view.timeLabel.length >= 7);
      chip.setAttribute("aria-label", `Expand Study Mode. ${frame.view.tooltip}. Arrow keys move this icon.`);
      clock.textContent = frame.view.timeLabel;
      phase.textContent = frame.view.phaseLabel;
      meter.setAttribute("aria-valuenow", String(Math.round(elapsed * 100)));
      meterFill.style.transform = `scaleX(${elapsed.toFixed(4)})`;
      const isRecording = frame.recording;
      chipRec.hidden = !isRecording;
      recording.hidden = !isRecording;
      widget.classList.toggle("is-recording", isRecording);
      if (toggleIcon.dataset.icon !== frame.view.primaryAction) {
        toggleIcon.dataset.icon = frame.view.primaryAction;
        toggleIcon.innerHTML = frame.view.primaryAction === "pause" ? ICONS.pause : ICONS.play;
      }
      toggle.setAttribute("aria-label", frame.view.tooltip);
      toggle.title = frame.view.tooltip;
      skip.disabled = frame.view.status === "idle";
      for (const choice of Array.from(quick.querySelectorAll("button"))) {
        choice.setAttribute("aria-pressed", choice.dataset.size === frame.mode ? "true" : "false");
      }
      background.update({
        enabled: frame.background?.enabled === true,
        trackKey: frame.background?.trackKey ?? "",
        colors: frame.background?.colors ?? ["#121212", "#1db954", "#535353"],
        coverUrl: frame.background?.coverUrl ?? null,
        musicPlaying: frame.background?.musicPlaying === true,
        reducedMotion: frame.background?.reducedMotion === true,
        visible: show && frame.expanded && frame.background?.enabled === true,
        motion: frame.background?.motion ?? "calm",
        intensity: frame.background?.intensity ?? 70,
        style: frame.background?.style ?? "glass",
      });
    },
    destroy() {
      doc.defaultView?.removeEventListener("resize", onResizeWindow);
      player.destroy();
      lyrics.destroy();
      background.destroy();
      widget.remove();
    },
  };
}

function circle(doc: Document, className: string): SVGCircleElement {
  const node = doc.createElementNS("http://www.w3.org/2000/svg", "circle");
  node.setAttribute("class", className);
  node.setAttribute("cx", "18");
  node.setAttribute("cy", "18");
  node.setAttribute("r", "15");
  return node;
}

function button(doc: Document, onClick: () => void): HTMLButtonElement {
  const element = doc.createElement("button");
  element.type = "button";
  element.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return element;
}

function iconButton(doc: Document, label: string, icon: string, onClick: () => void): HTMLButtonElement {
  const element = button(doc, onClick);
  element.innerHTML = icon;
  element.title = label;
  element.setAttribute("aria-label", label);
  return element;
}
