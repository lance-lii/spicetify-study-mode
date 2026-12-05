import type { MusicPort } from "../platform/music.js";
import type { TimerView } from "../timer/view.js";
import { mountDynamicBackground, type BackgroundFrame } from "./dynamic-bg.js";
import { ICONS } from "./icons.js";
import { mountNowPlaying } from "./now-playing.js";

export interface FocusScreen {
  toggle(): void;
  close(): void;
  update(view: TimerView, flags?: { recording?: boolean; background?: BackgroundFrame }): void;
  isOpen(): boolean;
  destroy(): void;
}

export interface FocusScreenHandlers {
  onToggle: () => void;
  onSkip: () => void;
  onReset: () => void;
}

export function mountFocusScreen(doc: Document, handlers: FocusScreenHandlers, music: MusicPort): FocusScreen {
  const screen = doc.createElement("div");
  screen.id = "study-mode-focus";
  screen.hidden = true;
  screen.setAttribute("role", "dialog");
  screen.setAttribute("aria-modal", "true");
  screen.setAttribute("aria-label", "Focus timer");

  const recording = doc.createElement("p");
  recording.className = "study-mode-rec";
  recording.hidden = true;
  recording.textContent = "REC";
  const phase = doc.createElement("p");
  phase.className = "study-mode-phase";
  const clock = doc.createElement("p");
  clock.className = "study-mode-clock";
  const actions = doc.createElement("div");
  actions.className = "study-mode-actions";

  const toggle = actionButton(doc, handlers.onToggle, "Start");
  const skip = actionButton(doc, handlers.onSkip, "Skip");
  const reset = actionButton(doc, handlers.onReset, "Reset");
  const fullscreen = actionButton(doc, () => void toggleDocumentFullscreen(screen), "Full screen");
  fullscreen.setAttribute("aria-label", "Toggle document full screen");
  const exit = actionButton(doc, () => close(), "Exit");
  exit.setAttribute("aria-label", "Exit focus timer");

  actions.append(toggle, skip, reset, fullscreen, exit);
  const card = doc.createElement("div");
  card.className = "study-mode-timer-card";
  card.append(recording, phase, clock, actions);
  const player = mountNowPlaying(doc, music);
  const stage = doc.createElement("div");
  stage.className = "study-mode-stage";
  stage.append(card, player.element);
  screen.append(stage);
  doc.body.append(screen);
  const background = mountDynamicBackground(screen);

  let open = false;
  let previousFocus: HTMLElement | null = null;

  const onKey = (event: KeyboardEvent): void => {
    if (!open || event.key !== "Escape") return;
    event.preventDefault();
    close();
  };

  const onFullscreenChange = (): void => {
    fullscreen.textContent = doc.fullscreenElement === screen ? "Exit full screen" : "Full screen";
  };

  doc.addEventListener("keydown", onKey);
  doc.addEventListener("fullscreenchange", onFullscreenChange);

  function openScreen(): void {
    if (open) return;
    previousFocus = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
    open = true;
    screen.hidden = false;
    toggle.focus();
  }

  function close(): void {
    if (!open) return;
    open = false;
    screen.hidden = true;
    if (doc.fullscreenElement === screen) void doc.exitFullscreen?.().catch(() => undefined);
    previousFocus?.focus();
    previousFocus = null;
  }

  return {
    toggle() {
      if (open) close();
      else openScreen();
    },
    close,
    update(view, flags) {
      background.update({
        enabled: flags?.background?.enabled === true,
        trackKey: flags?.background?.trackKey ?? "",
        colors: flags?.background?.colors ?? ["#121212", "#1db954", "#535353"],
        coverUrl: flags?.background?.coverUrl ?? null,
        musicPlaying: flags?.background?.musicPlaying === true,
        reducedMotion: flags?.background?.reducedMotion === true,
        visible: open,
        motion: flags?.background?.motion ?? "calm",
        intensity: flags?.background?.intensity ?? 70,
        style: flags?.background?.style ?? "glass",
      });
      const glass = (flags?.background?.style ?? "glass") === "glass";
      screen.classList.toggle("is-glass", glass);
      player.update(open);
      const isRecording = flags?.recording === true;
      recording.hidden = !isRecording;
      screen.classList.toggle("is-recording", isRecording);
      screen.setAttribute("aria-label", isRecording ? "Focus timer, recording" : "Focus timer");
      phase.textContent = view.phaseLabel;
      clock.textContent = view.timeLabel;
      toggle.textContent = view.primaryLabel;
      toggle.setAttribute("aria-label", view.tooltip);
      const icon = view.primaryAction === "pause" ? ICONS.pause : ICONS.play;
      if (toggle.dataset.icon !== view.primaryAction) {
        toggle.dataset.icon = view.primaryAction;
        const mark = doc.createElement("span");
        mark.className = "study-mode-icon";
        mark.innerHTML = icon;
        toggle.replaceChildren(mark, doc.createTextNode(` ${view.primaryLabel}`));
      }
    },
    isOpen: () => open,
    destroy() {
      player.destroy();
      background.destroy();
      doc.removeEventListener("keydown", onKey);
      doc.removeEventListener("fullscreenchange", onFullscreenChange);
      close();
      screen.remove();
    },
  };
}

function actionButton(doc: Document, onClick: () => void, label: string): HTMLButtonElement {
  const element = doc.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.addEventListener("click", (event) => {
    event.preventDefault();
    onClick();
  });
  return element;
}

async function toggleDocumentFullscreen(screen: HTMLElement): Promise<void> {
  try {
    if (document.fullscreenElement === screen) await document.exitFullscreen();
    else await screen.requestFullscreen();
  } catch (error) {
    console.error("[study-mode] fullscreen failed", error);
    Spicetify?.showNotification?.("This Spotify window blocked full screen. The focus timer stays as an overlay.");
  }
}
