import { createController } from "./app/controller.js";
import { fetchUserPlaylists } from "./platform/playlists.js";
import { createMusicPort } from "./platform/music.js";
import { createSpotifyPlayback } from "./platform/playback.js";
import { createNotifier } from "./platform/notify.js";
import { createSpicetifyStore } from "./platform/store.js";
import { createLyricLoader } from "./lyrics/loader.js";
import { findLyricsHost } from "./lyrics/host.js";
import { fetchSpotifyLyrics } from "./platform/lyrics.js";
import { PRESET_SCALE } from "./layout/size.js";
import { remainingMs } from "./timer/machine.js";
import { readBackgroundFrame } from "./ui/dynamic-bg.js";
import { mountStudyWidget } from "./ui/widget.js";
import { shouldShowWidget } from "./ui/placement.js";
import { blockProgress } from "./ui/widget-geom.js";
import { createThemeSync } from "./platform/theme.js";
import { createTimelapse } from "./platform/timelapse.js";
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

  const timelapse = createTimelapse(document);
  const endTimelapse = (): void => {
    void timelapse.finish(controller.getSettings()).catch((error: unknown) => {
      console.error("[study-mode] timelapse", error);
    });
  };
  const applySize = (mode: string, scale: number): void => {
    controller.updateSettings({ timerSizeMode: mode, timerScale: scale });
    render();
  };
  const music = createMusicPort();
  const lyricLoader = createLyricLoader(fetchSpotifyLyrics);
  const focus = mountFocusScreen(document, {
    onToggle: () => {
      controller.toggle();
      render();
    },
    onSkip: () => {
      controller.skip();
      endTimelapse();
      render();
    },
    onReset: () => {
      controller.reset();
      endTimelapse();
      render();
    },
    onLyrics: () => {
      controller.updateSettings({ showLyrics: !controller.getSettings().showLyrics });
      render();
    },
  }, music);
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
      endTimelapse();
      render();
    },
    reset: () => {
      controller.reset();
      endTimelapse();
      render();
    },
    clearSessions: () => {
      controller.clearSessions();
      render();
    },
    exportCsv: () => controller.exportCsv(),
    exportJson: () => controller.exportJson(),
    loadPlaylists: fetchUserPlaylists,
    timelapseStatus: () => timelapse.status(),
    testCamera: (video) => timelapse.testCamera(video),
    stopCameraPreview: () => timelapse.stopPreview(),
    saveTimelapse: () => {
      void timelapse.save(controller.getSettings());
    },
    setTimerSize: applySize,
    openFocus: () => focus.toggle(),
    backgroundFrame: () => readBackgroundFrame(document, controller.getSettings()),
  });

  const theme = createThemeSync(document);
  const handlers = {
    onToggle: () => {
      controller.toggle();
      render();
    },
    onSkip: () => {
      controller.skip();
      endTimelapse();
      render();
    },
    onReset: () => {
      controller.reset();
      endTimelapse();
      render();
    },
    onOpen: () => {
      panel.open();
      render();
    },
    onFocus: () => focus.toggle(),
    onResize: (scale: number) => applySize("custom", scale),
    onExpanded: (expanded: boolean) => {
      controller.updateSettings({ widgetExpanded: expanded });
      render();
    },
    onMove: (anchor: { x: number; y: number }) => {
      controller.updateSettings({ widgetX: anchor.x, widgetY: anchor.y });
      render();
    },
    onSize: (mode: "compact" | "normal" | "large") => applySize(mode, PRESET_SCALE[mode]),
    onLyrics: () => {
      controller.updateSettings({ showLyrics: !controller.getSettings().showLyrics });
      render();
    },
  };
  const cluster = mountTimerCluster(document, handlers);
  const widget = mountStudyWidget(document, handlers, music);

  const render = (): void => {
    const view = controller.view();
    const settings = controller.getSettings();
    try {
      timelapse.sync(controller.getState(), settings, Date.now());
    } catch (error) {
      console.error("[study-mode] timelapse", error);
    }
    const recording = timelapse.isRecording();
    const lyricsVisible = findLyricsHost(document) !== null;
    const focusOpen = focus.isOpen();
    const background = readBackgroundFrame(document, settings);
    const sizing = {
      mode: settings.timerSizeMode,
      scale: settings.timerScale,
      recording,
      lyricsVisible,
      focusOpen,
      placement: settings.timerPlacement,
      scope: settings.floatingScope,
      background,
    };
    cluster.update(view.timer, sizing);
    const state = controller.getState();
    const trackUri = Spicetify?.Player?.data?.item?.uri ?? "";
    const widgetOpen = shouldShowWidget({
      lyricsVisible,
      focusOpen,
      placement: settings.timerPlacement,
      scope: settings.floatingScope,
    }) && settings.widgetExpanded;
    if (settings.showLyrics && (focusOpen || widgetOpen)) lyricLoader.ensure(trackUri);
    let positionMs = 0;
    let playing = false;
    try {
      positionMs = Spicetify?.Player?.getProgress?.() ?? 0;
      playing = Spicetify?.Player?.isPlaying?.() === true;
    } catch {
      positionMs = 0;
      playing = false;
    }
    const lyricFeed = {
      show: settings.showLyrics,
      visible: settings.showLyrics,
      status: lyricLoader.status(),
      page: lyricLoader.page(),
      positionMs,
      playing,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      trackUri: lyricLoader.uri(),
    };
    focus.update(view.timer, { recording, background, lyrics: lyricFeed });
    widget.update({
      view: view.timer,
      lyricsVisible,
      focusOpen,
      placement: settings.timerPlacement,
      scope: settings.floatingScope,
      expanded: settings.widgetExpanded,
      anchor: { x: settings.widgetX, y: settings.widgetY },
      mode: settings.timerSizeMode,
      scale: settings.timerScale,
      progress: blockProgress(remainingMs(state, Date.now()), state.durationMs),
      recording,
      background,
      lyrics: lyricFeed,
    });
    panel.update(view);
    theme.sync(settings.adaptiveColors);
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
