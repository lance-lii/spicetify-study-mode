import type { TimerView } from "../timer/view.js";
import { ICONS } from "../ui/icons.js";
import { findLyricsHost } from "./host.js";

export interface LyricsOverlay {
  update(view: TimerView, flags?: { recording?: boolean }): void;
  destroy(): void;
}

export interface OverlayHandlers {
  onToggle: () => void;
  onSkip: () => void;
  onReset: () => void;
  onOpen: () => void;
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
  badge.append(
    toggle,
    iconButton(doc, "Skip to the next block", ICONS.skip, handlers.onSkip),
    iconButton(doc, "Reset the timer", ICONS.reset, handlers.onReset),
    iconButton(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen),
  );
  let anchored: HTMLElement | null = null;

  return {
    update(view, flags) {
      const host = findLyricsHost(doc);
      const isRecording = flags?.recording === true;
      recording.hidden = !isRecording;
      badge.classList.toggle("is-recording", isRecording);
      if (!host) {
        badge.hidden = true;
        badge.dataset.surface = "none";
        releaseAnchor();
      } else {
        anchor(host.element);
        const inset = host.surface === "spicy" || host.surface === "spotify" ? 16 : 28;
        badge.hidden = false;
        badge.dataset.surface = host.surface;
        badge.style.top = `${inset}px`;
        badge.style.right = "16px";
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
