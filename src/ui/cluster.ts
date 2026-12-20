import { resolveTimerScale, TIMER_NATURAL_SIZE, type TimerSizeMode } from "../layout/size.js";
import type { TimerView } from "../timer/view.js";
import { clusterPlacement, shouldShowCluster, type FloatingScope, type TimerPlacement } from "./placement.js";
import type { BackgroundFrame } from "./dynamic-bg.js";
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
  lyricsVisible?: boolean;
  focusOpen?: boolean;
  placement?: TimerPlacement;
  scope?: FloatingScope;
  background?: BackgroundFrame;
}

export interface TimerCluster {
  update(view: TimerView, sizing?: TimerSizing): void;
  destroy(): void;
}

const BAR_ROOTS = [
  ".main-nowPlayingBar-container",
  ".Root__now-playing-bar",
  "[data-testid='now-playing-bar']",
];
const BAR_SLOTS = [".main-nowPlayingBar-right > div", ".main-nowPlayingBar-right", ".main-nowPlayingBar-extraControls"];
const PLAY_CONTROLS = ["[data-testid='control-button-playpause']", ".main-playPauseButton-button"];
const REJECTED = [
  ".Root__nav-bar",
  ".main-navBar-navBar",
  ".main-yourLibraryX-library",
  "[data-testid='root-nav-bar']",
  "#SpicyLyricsPage",
  "[data-testid='lyrics-container']",
  ".Root__cinema-view",
  "#lyrics-cinema",
  "#study-mode-focus",
  "#study-mode-panel",
  "#study-mode-widget",
].join(", ");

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
  skip.classList.add("study-mode-secondary");
  reset.classList.add("study-mode-secondary");
  const settings = iconButton(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen);
  const focus = iconButton(doc, "Open focus timer", ICONS.expand, handlers.onFocus);
  cluster.append(toggle, skip, reset, settings, focus);

  let observer: MutationObserver | null = null;
  let observed: Node | null = null;
  let currentHost: HTMLElement | null = null;

  const place = (show: boolean): void => {
    // Already in a live host: skip the selector scan and layout reads that every tick would repeat.
    if (show && currentHost !== null && currentHost.isConnected && cluster.parentElement === currentHost) {
      cluster.hidden = false;
      return;
    }
    const found = findPlayerBarHost(doc);
    const action = clusterPlacement({
      show,
      hostFound: found !== null,
      alreadyInHost: found !== null && cluster.parentElement === found.element,
    });
    if (action === "hide") {
      cluster.hidden = true;
      cluster.classList.remove("study-mode-floating");
      if (cluster.parentElement === doc.body) cluster.remove();
      currentHost = null;
      return;
    }
    if (!found) return;
    cluster.hidden = false;
    cluster.classList.remove("study-mode-floating");
    if (action === "attach") {
      if (found.prepend) found.element.prepend(cluster);
      else found.element.append(cluster);
    }
    currentHost = found.element;
    watch(found.element);
  };

  const watch = (host: HTMLElement): void => {
    const bar = host.closest(BAR_ROOTS.join(", ")) ?? host;
    if (observed === bar) return;
    observer?.disconnect();
    observed = bar;
    observer = new MutationObserver(() => {
      if (currentHost && !currentHost.isConnected) place(!cluster.hidden);
    });
    observer.observe(bar, { childList: true });
  };

  place(false);
  mountTopbar(handlers.onOpen);

  return {
    update(view, sizing) {
      place(
        shouldShowCluster({
          lyricsVisible: sizing?.lyricsVisible === true,
          focusOpen: sizing?.focusOpen === true,
          placement: sizing?.placement,
          scope: sizing?.scope,
        }),
      );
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
      skip.disabled = view.status === "idle";
      reset.disabled = view.status === "idle";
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

function findPlayerBarHost(doc: Document): { element: HTMLElement; prepend: boolean } | null {
  for (const selector of BAR_SLOTS) {
    for (const node of Array.from(doc.querySelectorAll(selector))) {
      if (!(node instanceof HTMLElement) || rejected(node)) continue;
      const bar = node.closest(BAR_ROOTS.join(", "));
      if (bar instanceof HTMLElement && barSized(bar) && node.getBoundingClientRect().height >= 24) {
        return { element: node, prepend: true };
      }
    }
  }
  for (const selector of BAR_ROOTS) {
    for (const node of Array.from(doc.querySelectorAll(selector))) {
      if (node instanceof HTMLElement && !rejected(node) && barSized(node)) return { element: node, prepend: false };
    }
  }
  for (const selector of PLAY_CONTROLS) {
    const control = doc.querySelector(selector);
    if (!(control instanceof HTMLElement) || rejected(control)) continue;
    let node: HTMLElement | null = control.parentElement;
    while (node) {
      if (!rejected(node) && barSized(node)) return { element: node, prepend: false };
      node = node.parentElement;
    }
  }
  return null;
}

function rejected(element: Element): boolean {
  return element.closest(REJECTED) !== null;
}

function barSized(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  return rect.width >= 240 && rect.height >= 48 && rect.height <= 220;
}

function mountTopbar(onOpen: () => void): void {
  if (!Spicetify?.Topbar?.Button) return;
  try {
    new Spicetify.Topbar.Button("Study Mode", ICONS.study, () => onOpen(), false, true);
  } catch (error) {
    console.error("[study-mode] topbar button failed", error);
  }
}
