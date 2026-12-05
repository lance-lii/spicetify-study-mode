import { resolveTimerScale, TIMER_NATURAL_SIZE, type TimerSizeMode } from "../layout/size.js";
import type { TimerView } from "../timer/view.js";
import { ICONS } from "./icons.js";

export interface ClusterHandlers {
  onToggle: () => void;
  onSkip: () => void;
  onReset: () => void;
  onOpen: () => void;
  onFocus: () => void;
}

export interface TimerSizing {
  mode: TimerSizeMode;
  scale: number;
  recording?: boolean;
}

export interface TimerCluster {
  update(view: TimerView, sizing?: TimerSizing): void;
  destroy(): void;
}

/** Right-side controls first, so the countdown does not cover the track title. */
const HOST_SELECTORS = [
  ".main-nowPlayingBar-right > div",
  ".main-nowPlayingWidget-nowPlaying",
  ".main-nowPlayingBar-left",
];

export function mountTimerCluster(doc: Document, handlers: ClusterHandlers): TimerCluster {
  const cluster = doc.createElement("div");
  cluster.id = "study-mode-cluster";
  cluster.dataset.phase = "focus";
  cluster.dataset.status = "idle";

  const toggle = button(doc, handlers.onToggle);
  const icon = doc.createElement("span");
  icon.className = "study-mode-icon";
  icon.innerHTML = ICONS.play;
  const phase = doc.createElement("span");
  phase.className = "study-mode-phase";
  const readout = doc.createElement("span");
  readout.className = "study-mode-readout";
  const recording = doc.createElement("span");
  recording.className = "study-mode-rec";
  recording.hidden = true;
  recording.textContent = "REC";
  toggle.append(icon, phase, readout, recording);

  const skip = iconButton(doc, "Skip to the next block", ICONS.skip, handlers.onSkip);
  const reset = iconButton(doc, "Reset the timer", ICONS.reset, handlers.onReset);
  const settings = iconButton(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen);
  const focus = iconButton(doc, "Open focus timer", ICONS.expand, handlers.onFocus);
  cluster.append(toggle, skip, reset, settings, focus);

  let observer: MutationObserver | null = null;
  let observed: Node | null = null;
  let attachQueued = false;

  const attach = (): void => {
    for (const selector of HOST_SELECTORS) {
      const host = doc.querySelector(selector);
      if (!host) continue;
      cluster.classList.remove("study-mode-floating");
      if (cluster.parentElement === host) return;
      if (selector.includes("nowPlayingBar-right")) host.prepend(cluster);
      else host.appendChild(cluster);
      return;
    }
    if (!cluster.isConnected) {
      cluster.classList.add("study-mode-floating");
      doc.body.appendChild(cluster);
    }
  };

  const queueAttach = (): void => {
    if (attachQueued) return;
    attachQueued = true;
    requestAnimationFrame(() => {
      attachQueued = false;
      attach();
    });
  };

  const watch = (): void => {
    const root = doc.querySelector(".main-nowPlayingBar-right") ?? doc.querySelector(".main-nowPlayingBar-left") ?? doc.body;
    if (observed === root) return;
    observer?.disconnect();
    observed = root;
    observer = new MutationObserver(() => queueAttach());
    observer.observe(root, { childList: true, subtree: true });
  };

  attach();
  watch();
  mountTopbar(handlers.onOpen);

  return {
    update(view, sizing) {
      watch();
      attach();
      const host = cluster.parentElement?.getBoundingClientRect();
      const scale = resolveTimerScale({
        mode: sizing?.mode ?? "normal",
        customScale: sizing?.scale ?? 1,
        containerWidth: host?.width,
        containerHeight: host?.height,
        naturalWidth: TIMER_NATURAL_SIZE.cluster.width,
        naturalHeight: TIMER_NATURAL_SIZE.cluster.height,
      });
      cluster.style.setProperty("--study-timer-scale", String(scale));
      const isRecording = sizing?.recording === true;
      recording.hidden = !isRecording;
      cluster.classList.toggle("is-recording", isRecording);
      cluster.dataset.phase = view.phase;
      cluster.dataset.status = view.status;
      cluster.classList.toggle("is-running", view.status === "running");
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
      observer?.disconnect();
      cluster.remove();
    },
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

function mountTopbar(onOpen: () => void): void {
  if (!Spicetify?.Topbar?.Button) return;
  try {
    new Spicetify.Topbar.Button("Study Mode", ICONS.study, () => onOpen(), false, true);
  } catch (error) {
    console.error("[study-mode] topbar button failed", error);
  }
}
