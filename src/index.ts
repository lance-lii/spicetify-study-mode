import { createController } from "./app/controller.js";
import { fetchUserPlaylists } from "./platform/playlists.js";
import { createSpotifyPlayback } from "./platform/playback.js";
import { createNotifier } from "./platform/notify.js";
import { createSpicetifyStore } from "./platform/store.js";
import { mountLyricsOverlay } from "./lyrics/overlay.js";
import { createThemeSync } from "./platform/theme.js";
import { mountTimerCluster } from "./ui/cluster.js";
import { mountFocusScreen } from "./ui/focus-screen.js";
import { createPanel } from "./ui/panel.js";
import { injectStyles } from "./ui/styles.js";

const READY_ATTEMPTS = 100;
const READY_DELAY_MS = 100;
const TICK_MS = 250;

void boot();

async function boot(): Promise<void> {
  if (window.__studyModeStarted) return;
  window.__studyModeStarted = true;
  const ready = await waitForSpicetify();
  if (!ready || !Spicetify) {
    window.__studyModeStarted = false;
    return;
  }
  start();
}

function start(): void {
  injectStyles(document);
  const controller = createController({
    now: () => Date.now(),
    store: createSpicetifyStore(),
    playback: createSpotifyPlayback(),
    notifier: createNotifier(),
    delay: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
  });

  const applySize = (mode: string, scale: number): void => {
    controller.updateSettings({ timerSizeMode: mode, timerScale: scale });
    render();
  };
  const focus = mountFocusScreen(document, {
    onToggle: () => {
      controller.toggle();
      render();
    },
    onSkip: () => {
      controller.skip();
      render();
    },
    onReset: () => {
      controller.reset();
      render();
    },
  });
  const panel = createPanel({
    getView: () => controller.view(),
    save: (input) => {
      controller.updateSettings(input);
      render();
    },
    toggle: () => {
      controller.toggle();
      render();
    },
    skip: () => {
      controller.skip();
      render();
    },
    reset: () => {
      controller.reset();
      render();
    },
    clearSessions: () => {
      controller.clearSessions();
      render();
    },
    exportCsv: () => controller.exportCsv(),
    exportJson: () => controller.exportJson(),
    loadPlaylists: fetchUserPlaylists,
    setTimerSize: applySize,
    openFocus: () => focus.toggle(),
  });

  const theme = createThemeSync(document);
  const handlers = {
    onToggle: () => {
      controller.toggle();
      render();
    },
    onSkip: () => {
      controller.skip();
      render();
    },
    onReset: () => {
      controller.reset();
      render();
    },
    onOpen: () => {
      panel.open();
      render();
    },
    onFocus: () => focus.toggle(),
    onResize: (scale: number) => applySize("custom", scale),
  };
  const cluster = mountTimerCluster(document, handlers);
  const lyrics = mountLyricsOverlay(document, handlers);

  const render = (): void => {
    const view = controller.view();
    const sizing = { mode: view.settings.timerSizeMode, scale: view.settings.timerScale };
    cluster.update(view.timer, sizing);
    lyrics.update(view.timer, sizing);
    focus.update(view.timer);
    panel.update(view);
    theme.sync(controller.getSettings().adaptiveColors);
  };

  try {
    Spicetify?.Player?.addEventListener("songchange", () => {
      controller.captureBookmark();
      theme.sync(controller.getSettings().adaptiveColors);
    });
  } catch (error) {
    console.error("[study-mode] could not listen for track changes", error);
  }

  window.setInterval(() => {
    controller.tick();
    controller.captureBookmark();
    render();
  }, TICK_MS);

  render();
}

async function waitForSpicetify(): Promise<boolean> {
  for (let attempt = 0; attempt < READY_ATTEMPTS; attempt += 1) {
    if (
      Spicetify?.Player?.playUri &&
      Spicetify.Platform &&
      Spicetify.LocalStorage &&
      Spicetify.PopupModal &&
      Spicetify.React &&
      (Spicetify.Playbar || Spicetify.Topbar)
    ) {
      return true;
    }
    await new Promise((resolve) => window.setTimeout(resolve, READY_DELAY_MS));
  }
  console.error("[study-mode] Spicetify did not finish loading. Study Mode stayed off.");
  return false;
}
