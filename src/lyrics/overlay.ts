import { clampTimerScale, resolveTimerScale, scaleFromDrag, TIMER_NATURAL_SIZE, TIMER_SCALE_MAX, TIMER_SCALE_MIN } from "../layout/size.js";
import type { TimerView } from "../timer/view.js";
import type { TimerSizing } from "../ui/cluster.js";
import { ICONS } from "../ui/icons.js";
import { findLyricsHost } from "./host.js";
import { shouldShowLyricsBadge } from "../ui/placement.js";
import { mountDynamicBackground, type BackgroundFrame } from "../ui/dynamic-bg.js";

export interface LyricsOverlay {
  update(view: TimerView, sizing?: TimerSizing): void;
  destroy(): void;
}

export interface OverlayHandlers {
  onToggle: () => void;
  onSkip: () => void;
  onReset: () => void;
  onOpen: () => void;
  onFocus: () => void;
  onResize: (scale: number) => void;
}

export function mountLyricsOverlay(doc: Document, handlers: OverlayHandlers): LyricsOverlay {
  const badge = doc.createElement("div");
  badge.id = "study-mode-lyrics";
  badge.hidden = true;
  badge.dataset.surface = "none";

  const toggle = button(doc, handlers.onToggle);
  const icon = doc.createElement("span");
  icon.className = "study-mode-icon";
  const phase = doc.createElement("span");
  phase.className = "study-mode-phase";
  const readout = doc.createElement("span");
  readout.className = "study-mode-readout";
  const recording = doc.createElement("span");
  recording.className = "study-mode-rec";
  recording.hidden = true;
  recording.textContent = "REC";
  toggle.append(icon, phase, readout, recording);
  const resize = doc.createElement("div");
  resize.className = "study-mode-resize";
  resize.tabIndex = 0;
  resize.setAttribute("role", "slider");
  resize.setAttribute("aria-label", "Resize timer");
  resize.setAttribute("aria-valuemin", String(TIMER_SCALE_MIN));
  resize.setAttribute("aria-valuemax", String(TIMER_SCALE_MAX));
  resize.setAttribute("aria-valuenow", "1");
  badge.append(
    toggle,
    iconButton(doc, "Skip to the next block", ICONS.skip, handlers.onSkip),
    iconButton(doc, "Reset the timer", ICONS.reset, handlers.onReset),
    iconButton(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen),
    iconButton(doc, "Open focus timer", ICONS.expand, handlers.onFocus),
    resize,
  );
  let anchored: HTMLElement | null = null;
  let applied = 1;
  const background = mountDynamicBackground(badge);

  resize.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startScale = applied;
    const move = (pointer: PointerEvent): void => {
      const next = scaleFromDrag({ startScale, deltaX: pointer.clientX - startX });
      applied = next;
      badge.style.setProperty("--study-timer-scale", String(next));
      resize.setAttribute("aria-valuenow", String(next));
    };
    const up = (pointer: PointerEvent): void => {
      handlers.onResize(scaleFromDrag({ startScale, deltaX: pointer.clientX - startX }));
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });
  resize.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 0.1 : 0.05;
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") next = clampTimerScale(applied + step);
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = clampTimerScale(applied - step);
    if (event.key === "Home") next = 1;
    if (next == null) return;
    event.preventDefault();
    handlers.onResize(next);
  });

  return {
    update(view, sizing) {
      const host = findLyricsHost(doc);
      const show = shouldShowLyricsBadge({
        lyricsVisible: host !== null,
        focusOpen: sizing?.focusOpen === true,
      });
      const isRecording = sizing?.recording === true;
      recording.hidden = !isRecording;
      badge.classList.toggle("is-recording", isRecording);
      background.update(backgroundInput(sizing?.background, show));
      if (!host || !show) {
        badge.hidden = true;
        badge.dataset.surface = "none";
        if (!host) releaseAnchor();
      } else {
        anchor(host.element);
        const inset = host.surface === "spicy" || host.surface === "spotify" ? 16 : 28;
        badge.hidden = false;
        badge.dataset.surface = host.surface;
        badge.style.top = `${inset}px`;
        badge.style.right = "16px";
        const rect = host.element.getBoundingClientRect();
        applied = resolveTimerScale({
          mode: sizing?.mode ?? "normal",
          customScale: sizing?.scale ?? 1,
          containerWidth: rect.width,
          containerHeight: rect.height,
          naturalWidth: TIMER_NATURAL_SIZE.badge.width,
          naturalHeight: TIMER_NATURAL_SIZE.badge.height,
        });
        badge.style.setProperty("--study-timer-scale", String(applied));
        resize.setAttribute("aria-valuenow", String(applied));
      }
      phase.textContent = view.phaseLabel;
      readout.textContent = view.timeLabel;
      if (icon.dataset.icon !== view.primaryAction) {
        icon.dataset.icon = view.primaryAction;
        icon.innerHTML = view.primaryAction === "pause" ? ICONS.pause : ICONS.play;
      }
      toggle.setAttribute("aria-label", view.tooltip);
      toggle.title = view.tooltip;
    },
    destroy() {
      background.destroy();
      releaseAnchor();
      badge.remove();
    },
  };

  function anchor(host: HTMLElement): void {
    if (anchored !== host) releaseAnchor();
    if (getComputedStyle(host).position === "static") {
      host.dataset.studyPositioned = "1";
      host.style.position = "relative";
    }
    anchored = host;
    if (badge.parentElement !== host) host.append(badge);
  }

  function releaseAnchor(): void {
    if (anchored?.dataset.studyPositioned === "1") {
      anchored.style.position = "";
      delete anchored.dataset.studyPositioned;
    }
    anchored = null;
  }
}

function backgroundInput(frame: BackgroundFrame | undefined, visible: boolean): BackgroundFrame & { visible: boolean } {
  return {
    enabled: frame?.enabled === true,
    trackKey: frame?.trackKey ?? "",
    colors: frame?.colors ?? ["#121212", "#1db954", "#535353"],
    coverUrl: frame?.coverUrl ?? null,
    musicPlaying: frame?.musicPlaying === true,
    reducedMotion: frame?.reducedMotion === true,
    visible,
    motion: frame?.motion ?? "calm",
    intensity: frame?.intensity ?? 70,
  };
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
