import { PRESET_SCALE, parseTimerSizeMode, resolveTimerScale, TIMER_NATURAL_SIZE, clampTimerScale } from "../layout/size.js";
import { parseBackgroundMotion, parseBackgroundStyle } from "../theme/background.js";
import { parseFloatingScope, parseTimerPlacement } from "./placement.js";
import { mountDynamicBackground, type BackgroundFrame } from "./dynamic-bg.js";
import type { PlaylistRef } from "../playlists/flatten.js";
import { normalizePlaylistUri } from "../playlists/uri.js";
import { formatDuration, type DayBucket } from "../stats/stats.js";
import type { Settings } from "../settings/settings.js";
import type { StudyView } from "../app/controller.js";
import { timelapseStatusText } from "../timelapse/errors.js";
import type { TimelapseStatus } from "../platform/timelapse.js";
import type { CameraFailure } from "../timelapse/errors.js";
import { downloadText } from "./download.js";

/** Checkboxes that save on change. */
const CHECK_FIELDS = [
  "autoStartNext",
  "volumeDipEnabled",
  "desktopNotifications",
  "chime",
  "adaptiveColors",
  "dynamicBackground",
  "showLyrics",
  "timelapseEnabled",
  "timelapseOverlayTime",
  "timelapseOverlayDate",
  "timelapseOverlayBlocks",
] as const;

/** Selects that save on change. Timer size goes through setTimerSize instead. */
const SELECT_FIELDS = ["backgroundStyle", "backgroundMotion", "timerPlacement", "floatingScope"] as const;

const SELECT_PARSERS = {
  backgroundStyle: parseBackgroundStyle,
  backgroundMotion: parseBackgroundMotion,
  timerPlacement: parseTimerPlacement,
  floatingScope: parseFloatingScope,
} as const;

const RANGE_FIELDS = ["volumeDipRatio", "backgroundIntensity", "timerScale"] as const;

export interface PanelController {
  open(): void;
  update(view: StudyView): void;
}

export interface PanelDeps {
  getView: () => StudyView;
  save: (input: unknown) => void;
  toggle: () => void;
  skip: () => void;
  reset: () => void;
  clearSessions: () => void;
  exportCsv: () => string;
  exportJson: () => string;
  loadPlaylists: () => Promise<PlaylistRef[]>;
  timelapseStatus: () => TimelapseStatus;
  testCamera: (video: HTMLVideoElement) => Promise<{ ok: true } | { ok: false; error: CameraFailure }>;
  stopCameraPreview: () => void;
  saveTimelapse: () => void;
  setTimerSize: (mode: string, scale: number) => void;
  openFocus: () => void;
  backgroundFrame: () => BackgroundFrame;
}

export function createPanel(deps: PanelDeps): PanelController {
  let root: HTMLElement | null = null;
  let weekSignature = "";
  let background: ReturnType<typeof mountDynamicBackground> | null = null;
  let backgroundHost: HTMLElement | null = null;
  // True while a rendered panel may still own a live camera preview.
  let wasConnected = false;

  const open = (): void => {
    if (!Spicetify?.PopupModal) {
      Spicetify?.showNotification?.("Study Mode is still loading.");
      return;
    }
    if (wasConnected) deps.stopCameraPreview();
    root = renderPanel(deps.getView(), {
      ...deps,
      onSaved() {
        if (root) fillSettings(root, deps.getView().settings);
      },
    });
    weekSignature = "";
    syncBackground(root);
    Spicetify.PopupModal.display({ title: "Study Mode", content: root, isLarge: true });
    wasConnected = true;
    void deps.loadPlaylists().then((playlists) => {
      if (!root?.isConnected) return;
      fillPlaylists(root, "focusPlaylistUri", playlists);
      fillPlaylists(root, "breakPlaylistUri", playlists);
    });
  };

  const syncBackground = (host: HTMLElement): void => {
    if (backgroundHost !== host || !background) {
      background?.destroy();
      background = mountDynamicBackground(host);
      backgroundHost = host;
    }
    const frame = deps.backgroundFrame();
    background?.update({ ...frame, visible: host.isConnected });
  };

  return {
    open,
    update(view) {
      if (!root?.isConnected) {
        if (wasConnected) {
          wasConnected = false;
          deps.stopCameraPreview();
        }
        return;
      }
      wasConnected = true;
      paintLive(root, view, deps);
      syncBackground(root);
      const signature = view.week.map((day) => `${day.date}:${day.focusMs}`).join("|");
      if (signature !== weekSignature) {
        weekSignature = signature;
        const chart = root.querySelector("[data-chart]");
        if (chart instanceof HTMLElement) paintChart(chart, view.week);
      }
    },
  };
}

function renderPanel(view: StudyView, deps: PanelDeps & { onSaved: () => void }): HTMLElement {
  const root = document.createElement("div");
  root.id = "study-mode-panel";

  const hero = document.createElement("section");
  hero.innerHTML = `
    <p class="study-mode-kicker" data-live="phase"></p>
    <p class="study-mode-clock" data-live="clock"></p>
    <div class="study-mode-actions">
      <button type="button" class="study-mode-primary" data-action="toggle"></button>
      <button type="button" data-action="skip">Skip</button>
      <button type="button" data-action="reset">Reset</button>
    </div>
  `;
  root.append(hero);

  const stats = document.createElement("section");
  stats.innerHTML = `
    <h2>This week</h2>
    <p><strong data-live="today"></strong> focused today · <strong data-live="streak"></strong> day streak · <span data-live="count"></span> saved</p>
    <div class="study-mode-chart" data-chart role="list" aria-label="Focus time over the last 7 days"></div>
    <div class="study-mode-exports">
      <button type="button" data-action="csv">Export CSV</button>
      <button type="button" data-action="json">Export JSON</button>
      <button type="button" data-action="clear">Clear history</button>
      <span class="study-mode-confirm-row" data-confirm="clear" hidden><button type="button" class="study-mode-danger" data-action="confirm-clear">Confirm delete</button><button type="button" data-action="cancel-clear">Cancel</button></span>
    </div>
    <p class="study-mode-note">Stats stay in local storage on this device. Nothing is uploaded.</p>
  `;
  root.append(stats);

  const form = document.createElement("form");
  form.innerHTML = `
    <h2>Settings</h2>
    <fieldset class="study-mode-group">
      <legend class="study-mode-group-title">Durations &amp; Playlists</legend>
      <div class="study-mode-grid">
        ${numberField("focusMinutes", "Focus minutes", 1, 180)}
        ${numberField("shortBreakMinutes", "Break minutes", 1, 60)}
        ${numberField("longBreakMinutes", "Long break minutes", 1, 120)}
        ${numberField("cyclesBeforeLongBreak", "Focus blocks before a long break", 1, 12)}
      </div>
      ${playlistFields("focusPlaylistUri", "Focus playlist")}
      ${playlistFields("breakPlaylistUri", "Break playlist")}
    </fieldset>
    <fieldset class="study-mode-group">
      <legend class="study-mode-group-title">Playback &amp; Alerts</legend>
      <label class="study-mode-check"><input data-field="autoStartNext" type="checkbox"> Auto-start the next block</label>
      <label class="study-mode-check"><input data-field="volumeDipEnabled" type="checkbox"> Dip the volume when playlists switch</label>
      <label>Dip level <span data-live="dip"></span>
        <input data-field="volumeDipRatio" type="range" min="0.1" max="0.8" step="0.05">
      </label>
      <label class="study-mode-check"><input data-field="desktopNotifications" type="checkbox"> Desktop notification at each block</label>
      <label class="study-mode-check"><input data-field="chime" type="checkbox"> Play a short chime</label>
    </fieldset>
    <fieldset class="study-mode-group">
      <legend class="study-mode-group-title">Appearance &amp; Placement</legend>
      <label class="study-mode-check"><input data-field="adaptiveColors" type="checkbox"> Match colors to the current song</label>
      <label class="study-mode-check"><input data-field="dynamicBackground" type="checkbox"> Song-reactive background</label>
      <label class="study-mode-check"><input data-field="showLyrics" type="checkbox"> Show lyrics on the focus screen and widget</label>
      <label>Background strength <span data-live="bg-strength"></span>
        <input data-field="backgroundIntensity" type="range" min="20" max="100" step="5" aria-label="Background strength">
      </label>
      <label>Background style
        <select data-field="backgroundStyle">
          <option value="glass">Glass (cover visible)</option>
          <option value="blur">Blur</option>
        </select>
      </label>
      <label>Background motion
        <select data-field="backgroundMotion">
          <option value="off">Still</option>
          <option value="calm">Calm</option>
          <option value="flow">Flow</option>
        </select>
      </label>
      <label>Timer placement
        <select data-field="timerPlacement">
          <option value="floating">Floating widget</option>
          <option value="player-bar">Player bar</option>
        </select>
      </label>
      <label>Show floating widget
        <select data-field="floatingScope">
          <option value="lyrics">On the lyrics view</option>
          <option value="window">Everywhere</option>
        </select>
      </label>
      <label>Timer size
        <select data-field="timerSizeMode">
          <option value="compact">Compact</option>
          <option value="normal">Normal</option>
          <option value="large">Large</option>
          <option value="custom">Custom</option>
          <option value="fit">Fit to container</option>
        </select>
      </label>
      <label>Custom scale <span data-live="scale"></span>
        <input data-field="timerScale" type="range" min="0.7" max="2.4" step="0.05" aria-label="Timer scale">
      </label>
      <div class="study-mode-actions">
        <button type="button" data-action="focus-screen">Open focus screen</button>
      </div>
    </fieldset>
    <fieldset class="study-mode-group">
      <legend class="study-mode-group-title">Webcam Timelapse</legend>
      <p class="study-mode-note">Off unless you turn it on. Frames stay in memory on this computer and are never uploaded. The camera closes whenever a focus block is not running.</p>
      <label class="study-mode-check"><input data-field="timelapseEnabled" type="checkbox"> Record a webcam timelapse during focus</label>
      <div class="study-mode-grid">
        ${numberField("timelapseIntervalSec", "Seconds between frames", 2, 120)}
        ${numberField("timelapseFps", "Video frames per second", 1, 30)}
        ${numberField("timelapseTargetSec", "Target length in seconds (0 keeps every frame)", 0, 180)}
      </div>
      <label class="study-mode-check"><input data-field="timelapseOverlayTime" type="checkbox"> Stamp focus time on each frame</label>
      <label class="study-mode-check"><input data-field="timelapseOverlayDate" type="checkbox"> Stamp the date</label>
      <label class="study-mode-check"><input data-field="timelapseOverlayBlocks" type="checkbox"> Stamp the block number</label>
      <div class="study-mode-actions">
        <button type="button" data-action="test-camera">Test camera</button>
        <button type="button" data-action="stop-camera" hidden>Stop preview</button>
        <button type="button" data-action="save-timelapse">Save timelapse</button>
      </div>
      <video data-camera-preview playsinline muted autoplay hidden></video>
      <p class="study-mode-note" data-live="camera" role="status" aria-live="polite"></p>
    </fieldset>
    <div class="study-mode-actions">
      <button type="submit" class="study-mode-primary">Save settings</button>
    </div>
    <p class="study-mode-error" data-live="error" role="status" aria-live="polite"></p>
  `;
  root.append(form);

  fillSettings(root, view.settings);
  paintLive(root, view, deps);
  paintChart(root.querySelector("[data-chart]") as HTMLElement, view.week);

  hero.querySelector("[data-action='toggle']")?.addEventListener("click", () => deps.toggle());
  hero.querySelector("[data-action='skip']")?.addEventListener("click", () => deps.skip());
  hero.querySelector("[data-action='reset']")?.addEventListener("click", () => deps.reset());
  stats.querySelector("[data-action='csv']")?.addEventListener("click", () => {
    downloadText("study-mode-sessions.csv", deps.exportCsv(), "text/csv");
  });
  stats.querySelector("[data-action='json']")?.addEventListener("click", () => {
    downloadText("study-mode-sessions.json", deps.exportJson(), "application/json");
  });
  const clearButton = stats.querySelector("[data-action='clear']");
  const confirmRow = stats.querySelector("[data-confirm='clear']");
  const confirmButton = stats.querySelector("[data-action='confirm-clear']");
  const showClearConfirm = (confirming: boolean): void => {
    if (!(clearButton instanceof HTMLElement) || !(confirmRow instanceof HTMLElement)) return;
    clearButton.hidden = confirming;
    confirmRow.hidden = !confirming;
    if (confirming) {
      if (confirmButton instanceof HTMLElement) confirmButton.focus();
    } else {
      clearButton.focus();
    }
  };
  clearButton?.addEventListener("click", () => showClearConfirm(true));
  stats.querySelector("[data-action='cancel-clear']")?.addEventListener("click", () => showClearConfirm(false));
  confirmButton?.addEventListener("click", () => {
    deps.clearSessions();
    showClearConfirm(false);
  });

  const syncDependencies = (): void => {
    syncControlDependencies(root, deps.getView().settings, deps.timelapseStatus(), previewShowing(root));
  };

  // Each immediate control saves its own property only. Unsaved number and text edits stay untouched.
  for (const name of CHECK_FIELDS) {
    field(form, name)?.addEventListener("change", () => {
      deps.save({ [name]: readChecked(root, name) });
      syncDependencies();
    });
  }
  for (const name of SELECT_FIELDS) {
    field(form, name)?.addEventListener("change", () => {
      deps.save({ [name]: SELECT_PARSERS[name](readValue(root, name)) });
      syncDependencies();
    });
  }
  const ratio = field(form, "volumeDipRatio");
  ratio?.addEventListener("input", () => paintDip(root));
  ratio?.addEventListener("change", () => deps.save({ volumeDipRatio: readNumber(root, "volumeDipRatio") }));
  const strength = field(form, "backgroundIntensity");
  strength?.addEventListener("input", () => paintStrength(root));
  strength?.addEventListener("change", () => deps.save({ backgroundIntensity: readNumber(root, "backgroundIntensity") }));

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || (target.type !== "number" && target.type !== "text")) return;
    const status = root.querySelector("[data-live='error']");
    if (status?.classList.contains("study-mode-saved")) {
      status.textContent = "";
      status.classList.remove("study-mode-saved");
    }
  });

  form.querySelector("[data-action='test-camera']")?.addEventListener("click", () => {
    const video = root.querySelector("[data-camera-preview]");
    const message = root.querySelector("[data-live='camera']");
    if (!(video instanceof HTMLVideoElement)) return;
    if (message) message.textContent = "Opening the camera…";
    void deps.testCamera(video).then((result) => {
      if (!root.isConnected) {
        deps.stopCameraPreview();
        return;
      }
      video.hidden = !result.ok;
      if (message) {
        message.textContent = result.ok ? "Live preview. Stop preview when you are done. This does not record." : `${result.error.title}. ${result.error.body}`;
      }
      syncDependencies();
    });
  });
  form.querySelector("[data-action='stop-camera']")?.addEventListener("click", () => {
    deps.stopCameraPreview();
    const video = root.querySelector("[data-camera-preview]");
    if (video instanceof HTMLVideoElement) video.hidden = true;
    const message = root.querySelector("[data-live='camera']");
    if (message) message.textContent = "Preview stopped. The camera is closed.";
    syncDependencies();
    const test = form.querySelector("[data-action='test-camera']");
    if (test instanceof HTMLElement) test.focus();
  });
  form.querySelector("[data-action='save-timelapse']")?.addEventListener("click", () => {
    const message = root.querySelector("[data-live='camera']");
    if (message) message.textContent = "Building the video…";
    void deps.saveTimelapse();
  });
  form.querySelector("[data-field='timerSizeMode']")?.addEventListener("change", () => {
    const mode = parseTimerSizeMode(readValue(root, "timerSizeMode"));
    const scale =
      mode === "compact" || mode === "normal" || mode === "large" ? PRESET_SCALE[mode] : readNumber(root, "timerScale");
    deps.setTimerSize(mode, scale);
  });
  form.querySelector("[data-field='timerScale']")?.addEventListener("input", () => {
    deps.setTimerSize("custom", clampTimerScale(readNumber(root, "timerScale")));
  });
  form.querySelector("[data-action='focus-screen']")?.addEventListener("click", () => {
    // The modal sits above the focus screen, so close it first.
    Spicetify?.PopupModal?.hide?.();
    deps.openFocus();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const error = root.querySelector("[data-live='error']");
    const collected = collectSettings(root);
    if (!collected.ok) {
      if (error) {
        error.textContent = collected.message;
        error.classList.remove("study-mode-saved");
      }
      return;
    }
    deps.save(collected.value);
    if (error) {
      error.textContent = "Saved.";
      error.classList.add("study-mode-saved");
    }
    deps.onSaved();
  });

  for (const name of ["focusPlaylistUri", "breakPlaylistUri"]) {
    const select = root.querySelector(`[data-field='${name}-select']`);
    select?.addEventListener("change", () => {
      const input = field(root, name);
      // The placeholder is not a choice, so it must not wipe a pasted URI.
      if (!(select instanceof HTMLSelectElement) || !(input instanceof HTMLInputElement) || !select.value) return;
      input.value = select.value;
      const uri = normalizePlaylistUri(select.value);
      if (uri) deps.save({ [name]: uri });
    });
  }

  return root;
}

function paintLive(root: HTMLElement, view: StudyView, deps: PanelDeps): void {
  const scale = resolveTimerScale({
    mode: view.settings.timerSizeMode,
    customScale: view.settings.timerScale,
    containerWidth: root.clientWidth,
    containerHeight: Math.max(root.clientHeight, 180),
    naturalWidth: TIMER_NATURAL_SIZE.panel.width,
    naturalHeight: TIMER_NATURAL_SIZE.panel.height,
  });
  root.style.setProperty("--study-timer-scale", String(scale));
  // Mirror saved settings into every immediate control, except the one being used right now.
  for (const name of CHECK_FIELDS) {
    const control = field(root, name);
    if (control instanceof HTMLInputElement && document.activeElement !== control) {
      control.checked = view.settings[name];
    }
  }
  for (const name of [...SELECT_FIELDS, "timerSizeMode"] as const) {
    const control = field(root, name);
    if (control instanceof HTMLSelectElement && document.activeElement !== control) {
      control.value = view.settings[name];
    }
  }
  for (const name of RANGE_FIELDS) {
    const control = field(root, name);
    if (control instanceof HTMLInputElement && document.activeElement !== control) {
      control.value = String(view.settings[name]);
    }
  }
  setText(root, "scale", `${Math.round(view.settings.timerScale * 100)}%`);
  setText(root, "phase", view.timer.phaseLabel);
  setText(root, "clock", view.timer.timeLabel);
  setText(root, "today", view.todayLabel);
  setText(root, "streak", String(view.streak));
  setText(root, "count", `${view.sessionCount} session${view.sessionCount === 1 ? "" : "s"}`);
  const toggle = root.querySelector("[data-action='toggle']");
  if (toggle && toggle.textContent !== view.timer.primaryLabel) toggle.textContent = view.timer.primaryLabel;
  const skip = root.querySelector("[data-action='skip']");
  if (skip instanceof HTMLButtonElement) skip.disabled = view.timer.status === "idle";
  const status = deps.timelapseStatus();
  const showingPreview = previewShowing(root);
  if (!showingPreview) {
    setText(
      root,
      "camera",
      status.error
        ? `${status.error.title}. ${status.error.body}`
        : timelapseStatusText({
            enabled: view.settings.timelapseEnabled,
            recording: status.recording,
            frames: status.frames,
            full: status.full,
            ready: status.ready,
            errorTitle: null,
          }),
    );
  }
  syncControlDependencies(root, view.settings, status, showingPreview);
  paintDip(root);
  paintStrength(root);
}

function previewShowing(root: HTMLElement): boolean {
  const video = root.querySelector("[data-camera-preview]");
  return video instanceof HTMLVideoElement && video.srcObject != null;
}

/** Grey out controls whose parent setting is off, so the form shows what currently applies. */
function syncControlDependencies(
  root: HTMLElement,
  settings: Settings,
  status: TimelapseStatus,
  showingPreview: boolean,
): void {
  setDisabled(root, "volumeDipRatio", !settings.volumeDipEnabled);
  for (const name of ["backgroundIntensity", "backgroundStyle", "backgroundMotion"]) {
    setDisabled(root, name, !settings.dynamicBackground);
  }
  setDisabled(root, "floatingScope", settings.timerPlacement === "player-bar");
  for (const name of [
    "timelapseIntervalSec",
    "timelapseFps",
    "timelapseTargetSec",
    "timelapseOverlayTime",
    "timelapseOverlayDate",
    "timelapseOverlayBlocks",
  ]) {
    setDisabled(root, name, !settings.timelapseEnabled);
  }
  const stop = root.querySelector("[data-action='stop-camera']");
  if (stop instanceof HTMLElement) stop.hidden = !showingPreview;
  const save = root.querySelector("[data-action='save-timelapse']");
  if (save instanceof HTMLButtonElement) save.disabled = !status.ready && status.frames < 2;
}

function setDisabled(root: ParentNode, name: string, disabled: boolean): void {
  const control = field(root, name);
  if (!(control instanceof HTMLInputElement) && !(control instanceof HTMLSelectElement)) return;
  if (control.disabled !== disabled) control.disabled = disabled;
  const label = control.closest("label");
  if (!label) return;
  if (disabled) label.dataset.disabled = "true";
  else label.removeAttribute("data-disabled");
}

function paintDip(root: HTMLElement): void {
  const input = field(root, "volumeDipRatio");
  if (input instanceof HTMLInputElement) setText(root, "dip", `${Math.round(Number(input.value) * 100)}%`);
}

function paintStrength(root: HTMLElement): void {
  const input = field(root, "backgroundIntensity");
  if (input instanceof HTMLInputElement) setText(root, "bg-strength", `${input.value}%`);
}

function paintChart(host: HTMLElement, week: readonly DayBucket[]): void {
  host.replaceChildren();
  const max = Math.max(...week.map((day) => day.focusMs), 1);
  for (const day of week) {
    const column = document.createElement("div");
    column.className = "study-mode-col";
    column.setAttribute("role", "listitem");
    column.setAttribute("aria-label", `${day.label} (${day.date}): ${formatDuration(day.focusMs)}`);
    const value = document.createElement("span");
    value.className = "study-mode-bar-value";
    value.textContent = day.focusMs > 0 ? formatDuration(day.focusMs) : "";
    const track = document.createElement("div");
    track.className = "study-mode-bar-track";
    const bar = document.createElement("div");
    bar.className = "study-mode-bar";
    bar.style.height = day.focusMs === 0 ? "0%" : `${Math.max(8, Math.round((day.focusMs / max) * 100))}%`;
    bar.title = `${day.date}: ${formatDuration(day.focusMs)}`;
    track.append(bar);
    const label = document.createElement("span");
    label.textContent = day.label;
    column.append(value, track, label);
    host.append(column);
  }
}

function fillSettings(root: HTMLElement, settings: Settings): void {
  setValue(root, "focusMinutes", String(settings.focusMinutes));
  setValue(root, "shortBreakMinutes", String(settings.shortBreakMinutes));
  setValue(root, "longBreakMinutes", String(settings.longBreakMinutes));
  setValue(root, "cyclesBeforeLongBreak", String(settings.cyclesBeforeLongBreak));
  setValue(root, "focusPlaylistUri", settings.focusPlaylistUri);
  setValue(root, "breakPlaylistUri", settings.breakPlaylistUri);
  setValue(root, "volumeDipRatio", String(settings.volumeDipRatio));
  setChecked(root, "autoStartNext", settings.autoStartNext);
  setChecked(root, "volumeDipEnabled", settings.volumeDipEnabled);
  setChecked(root, "desktopNotifications", settings.desktopNotifications);
  setChecked(root, "chime", settings.chime);
  setChecked(root, "adaptiveColors", settings.adaptiveColors);
  setChecked(root, "dynamicBackground", settings.dynamicBackground);
  setChecked(root, "showLyrics", settings.showLyrics);
  setValue(root, "backgroundIntensity", String(settings.backgroundIntensity));
  setValue(root, "backgroundMotion", settings.backgroundMotion);
  setValue(root, "backgroundStyle", settings.backgroundStyle);
  setValue(root, "timelapseIntervalSec", String(settings.timelapseIntervalSec));
  setValue(root, "timelapseFps", String(settings.timelapseFps));
  setValue(root, "timelapseTargetSec", String(settings.timelapseTargetSec));
  setChecked(root, "timelapseEnabled", settings.timelapseEnabled);
  setChecked(root, "timelapseOverlayTime", settings.timelapseOverlayTime);
  setChecked(root, "timelapseOverlayDate", settings.timelapseOverlayDate);
  setChecked(root, "timelapseOverlayBlocks", settings.timelapseOverlayBlocks);
  setValue(root, "timerSizeMode", settings.timerSizeMode);
  setValue(root, "timerPlacement", settings.timerPlacement);
  setValue(root, "floatingScope", settings.floatingScope);
  setValue(root, "timerScale", String(settings.timerScale));
  paintDip(root);
  paintStrength(root);
}

function fillPlaylists(root: HTMLElement, name: string, playlists: readonly PlaylistRef[]): void {
  const select = root.querySelector(`[data-field='${name}-select']`);
  if (!(select instanceof HTMLSelectElement)) return;
  const current = field(root, name);
  const currentValue = current instanceof HTMLInputElement ? current.value.trim() : "";
  select.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = playlists.length ? "Choose a playlist" : "No playlists found — paste a URI";
  select.append(placeholder);
  for (const playlist of playlists) {
    const option = document.createElement("option");
    option.value = playlist.uri;
    option.textContent = playlist.name;
    select.append(option);
  }
  if (currentValue && !playlists.some((playlist) => playlist.uri === currentValue)) {
    const custom = document.createElement("option");
    custom.value = currentValue;
    custom.textContent = "Custom URI";
    select.append(custom);
  }
  select.value = currentValue && Array.from(select.options).some((option) => option.value === currentValue) ? currentValue : "";
}

function collectSettings(root: HTMLElement): { ok: true; value: Partial<Settings> } | { ok: false; message: string } {
  const focusPlaylistUri = readPlaylist(root, "focusPlaylistUri");
  const breakPlaylistUri = readPlaylist(root, "breakPlaylistUri");
  if (focusPlaylistUri == null || breakPlaylistUri == null) {
    return {
      ok: false,
      message: "Use a Spotify playlist link or a spotify:playlist: URI. Track and album links are not playlists.",
    };
  }
  return {
    ok: true,
    value: {
      focusMinutes: readNumber(root, "focusMinutes"),
      shortBreakMinutes: readNumber(root, "shortBreakMinutes"),
      longBreakMinutes: readNumber(root, "longBreakMinutes"),
      cyclesBeforeLongBreak: readNumber(root, "cyclesBeforeLongBreak"),
      focusPlaylistUri,
      breakPlaylistUri,
      autoStartNext: readChecked(root, "autoStartNext"),
      volumeDipEnabled: readChecked(root, "volumeDipEnabled"),
      volumeDipRatio: readNumber(root, "volumeDipRatio"),
      desktopNotifications: readChecked(root, "desktopNotifications"),
      chime: readChecked(root, "chime"),
      adaptiveColors: readChecked(root, "adaptiveColors"),
      dynamicBackground: readChecked(root, "dynamicBackground"),
      showLyrics: readChecked(root, "showLyrics"),
      backgroundIntensity: readNumber(root, "backgroundIntensity"),
      backgroundMotion: parseBackgroundMotion(readValue(root, "backgroundMotion")),
      backgroundStyle: parseBackgroundStyle(readValue(root, "backgroundStyle")),
      timelapseEnabled: readChecked(root, "timelapseEnabled"),
      timelapseIntervalSec: readNumber(root, "timelapseIntervalSec"),
      timelapseFps: readNumber(root, "timelapseFps"),
      timelapseTargetSec: readNumber(root, "timelapseTargetSec"),
      timelapseOverlayTime: readChecked(root, "timelapseOverlayTime"),
      timelapseOverlayDate: readChecked(root, "timelapseOverlayDate"),
      timelapseOverlayBlocks: readChecked(root, "timelapseOverlayBlocks"),
      timerSizeMode: parseTimerSizeMode(readValue(root, "timerSizeMode")),
      timerPlacement: parseTimerPlacement(readValue(root, "timerPlacement")),
      floatingScope: parseFloatingScope(readValue(root, "floatingScope")),
      timerScale: clampTimerScale(readNumber(root, "timerScale")),
    },
  };
}

function readPlaylist(root: HTMLElement, name: string): string | null {
  const input = field(root, name);
  if (!(input instanceof HTMLInputElement)) return "";
  return normalizePlaylistUri(input.value);
}

function readValue(root: HTMLElement, name: string): string {
  const input = field(root, name);
  if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) return input.value;
  return "";
}

function readNumber(root: HTMLElement, name: string): number {
  const input = field(root, name);
  if (!(input instanceof HTMLInputElement)) return Number.NaN;
  return Number(input.value);
}

function readChecked(root: HTMLElement, name: string): boolean {
  const input = field(root, name);
  return input instanceof HTMLInputElement && input.checked;
}

function field(root: ParentNode, name: string): Element | null {
  return root.querySelector(`[data-field='${name}']`);
}

function setText(root: ParentNode, name: string, text: string): void {
  const node = root.querySelector(`[data-live='${name}']`);
  // Skip identical writes so the live regions are not announced again on every tick.
  if (node && node.textContent !== text) node.textContent = text;
}

function setValue(root: ParentNode, name: string, value: string): void {
  const input = field(root, name);
  if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) input.value = value;
}

function setChecked(root: ParentNode, name: string, checked: boolean): void {
  const input = field(root, name);
  if (input instanceof HTMLInputElement) input.checked = checked;
}

function numberField(name: string, label: string, min: number, max: number): string {
  return `<label>${label}<input data-field="${name}" type="number" min="${min}" max="${max}" step="1" required></label>`;
}

function playlistFields(name: string, label: string): string {
  return `
    <div class="study-mode-field-group">
      <label for="study-mode-${name}-select">${label}</label>
      <select id="study-mode-${name}-select" data-field="${name}-select"></select>
      <input data-field="${name}" type="text" aria-label="${label} URI or link" placeholder="spotify:playlist:… or https://open.spotify.com/playlist/…" spellcheck="false">
    </div>
  `;
}
