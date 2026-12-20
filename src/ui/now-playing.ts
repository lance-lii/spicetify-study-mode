import {
  formatTrackTime,
  nudgePosition,
  pointerRatio,
  positionFromRatio,
  seekRatio,
} from "../playback/transport.js";
import type { MusicPort, NowPlayingSnapshot } from "../platform/music.js";
import { ICONS } from "./icons.js";

const SEEK_STEP_MS = 5_000;

export interface NowPlayingView {
  element: HTMLElement;
  update(active: boolean): void;
  destroy(): void;
}

export function mountNowPlaying(doc: Document, port: MusicPort): NowPlayingView {
  const root = doc.createElement("section");
  root.className = "study-mode-player";
  root.setAttribute("aria-label", "Playback");

  const meta = doc.createElement("div");
  meta.className = "study-mode-track";
  const cover = doc.createElement("img");
  cover.className = "study-mode-cover";
  cover.alt = "";
  cover.hidden = true;
  const names = doc.createElement("div");
  names.className = "study-mode-track-names";
  const title = doc.createElement("p");
  title.className = "study-mode-track-title";
  const artist = doc.createElement("p");
  artist.className = "study-mode-track-artist";
  names.append(title, artist);
  meta.append(cover, names);

  const controls = doc.createElement("div");
  controls.className = "study-mode-transport";
  const shuffle = iconButton(doc, "Shuffle", ICONS.shuffle, () => port.shuffle());
  const previous = iconButton(doc, "Previous track", ICONS.previous, () => port.previous());
  const play = iconButton(doc, "Play music", ICONS.play, () => port.toggle());
  play.classList.add("study-mode-play");
  const next = iconButton(doc, "Next track", ICONS.next, () => port.next());
  const repeat = iconButton(doc, "Repeat", ICONS.repeat, () => port.repeat());
  const like = iconButton(doc, "Save to Liked Songs", ICONS.heart, () => port.like());
  controls.append(shuffle, previous, play, next, repeat, like);
  setIcon(play, "play", ICONS.play);
  setIcon(repeat, "off", ICONS.repeat);
  setIcon(like, "unliked", ICONS.heart);

  const times = doc.createElement("div");
  times.className = "study-mode-times";
  const elapsed = doc.createElement("span");
  const total = doc.createElement("span");
  const seek = doc.createElement("div");
  seek.className = "study-mode-seek";
  seek.tabIndex = 0;
  seek.setAttribute("role", "slider");
  seek.setAttribute("aria-label", "Song position");
  seek.setAttribute("aria-valuemin", "0");
  const seekFill = doc.createElement("span");
  seekFill.className = "study-mode-seek-fill";
  const seekThumb = doc.createElement("span");
  seekThumb.className = "study-mode-seek-thumb";
  seekThumb.setAttribute("aria-hidden", "true");
  seekFill.style.transform = "scaleX(0)";
  seekThumb.style.left = "0%";
  seek.append(seekFill, seekThumb);
  times.append(elapsed, seek, total);

  const volumeRow = doc.createElement("label");
  volumeRow.className = "study-mode-volume";
  const volumeIcon = doc.createElement("span");
  volumeIcon.className = "study-mode-icon";
  setIcon(volumeIcon, "volume", ICONS.volume);
  volumeIcon.setAttribute("aria-hidden", "true");
  const volume = doc.createElement("input");
  volume.type = "range";
  volume.min = "0";
  volume.max = "1";
  volume.step = "0.01";
  volume.setAttribute("aria-label", "Volume");
  volumeRow.append(volumeIcon, volume);

  root.append(meta, controls, times, volumeRow);

  let seeking = false;
  let snapshot: NowPlayingSnapshot = port.read();
  let unwatch: (() => void) | null = null;

  const paintSeek = (ratio: number, positionMs: number, durationMs: number): void => {
    const safe = Math.min(1, Math.max(0, ratio));
    seekFill.style.transform = `scaleX(${safe.toFixed(4)})`;
    seekThumb.style.left = `${(safe * 100).toFixed(2)}%`;
    seek.setAttribute("aria-valuemax", String(Math.round(durationMs)));
    seek.setAttribute("aria-valuenow", String(Math.round(positionMs)));
    seek.setAttribute("aria-valuetext", `${formatTrackTime(positionMs)} of ${formatTrackTime(durationMs)}`);
    elapsed.textContent = formatTrackTime(positionMs);
    total.textContent = formatTrackTime(durationMs);
  };

  const paint = (state: NowPlayingSnapshot): void => {
    snapshot = state;
    title.textContent = state.title;
    artist.textContent = state.artist;
    artist.hidden = state.artist.length === 0;
    if (state.coverUrl) {
      if (cover.src !== state.coverUrl) cover.src = state.coverUrl;
      cover.hidden = false;
    } else {
      cover.removeAttribute("src");
      cover.hidden = true;
    }
    // Rewriting innerHTML every tick replaces the <svg> under the pointer, and a click whose
    // pointerdown target was detached never fires. Only swap the icon when it changes.
    setIcon(play, state.playing ? "pause" : "play", state.playing ? ICONS.pause : ICONS.play);
    play.setAttribute("aria-label", state.playing ? "Pause music" : "Play music");
    play.title = state.playing ? "Pause music" : "Play music";
    setPressed(shuffle, state.shuffle, state.canShuffle);
    shuffle.setAttribute("aria-label", state.shuffle ? "Shuffle on" : "Shuffle off");
    setPressed(repeat, state.repeat !== "off", state.canRepeat);
    setIcon(repeat, state.repeat, state.repeat === "track" ? ICONS.repeatOne : ICONS.repeat);
    repeat.setAttribute(
      "aria-label",
      state.repeat === "track" ? "Repeat track" : state.repeat === "context" ? "Repeat context" : "Repeat off",
    );
    setPressed(like, state.liked === true, state.canLike);
    setIcon(like, state.liked ? "liked" : "unliked", state.liked ? ICONS.heartFilled : ICONS.heart);
    like.setAttribute("aria-label", state.liked ? "Remove from Liked Songs" : "Save to Liked Songs");
    setEnabled(previous, state.canSkip);
    setEnabled(play, true);
    setEnabled(next, state.canSkip);
    seek.tabIndex = state.canSeek ? 0 : -1;
    seek.setAttribute("aria-disabled", state.canSeek ? "false" : "true");
    if (!seeking) paintSeek(seekRatio(state.positionMs, state.durationMs), state.positionMs, state.durationMs);
    if (doc.activeElement !== volume) volume.value = String(state.volume);
    volume.disabled = !state.canVolume;
    const muted = state.volume <= 0.001;
    setIcon(volumeIcon, muted ? "muted" : "volume", muted ? ICONS.volumeMuted : ICONS.volume);
  };

  const ratioFrom = (clientX: number): number => {
    const rect = seek.getBoundingClientRect();
    return pointerRatio(clientX, rect.left, rect.width);
  };

  seek.addEventListener("pointerdown", (event) => {
    if (!snapshot.canSeek || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    seeking = true;
    seek.classList.toggle("is-seeking", seeking);
    seek.setPointerCapture(event.pointerId);
    const ratio = ratioFrom(event.clientX);
    paintSeek(ratio, positionFromRatio(ratio, snapshot.durationMs), snapshot.durationMs);
  });
  seek.addEventListener("pointermove", (event) => {
    if (!seeking) return;
    const ratio = ratioFrom(event.clientX);
    paintSeek(ratio, positionFromRatio(ratio, snapshot.durationMs), snapshot.durationMs);
  });
  const finishSeek = (event: PointerEvent): void => {
    if (!seeking || event.pointerId === undefined) return;
    seeking = false;
    seek.classList.toggle("is-seeking", seeking);
    port.seek(positionFromRatio(ratioFrom(event.clientX), snapshot.durationMs));
  };
  seek.addEventListener("pointerup", finishSeek);
  seek.addEventListener("pointercancel", finishSeek);
  seek.addEventListener("keydown", (event) => {
    if (!snapshot.canSeek) return;
    const step = event.shiftKey ? SEEK_STEP_MS * 3 : SEEK_STEP_MS;
    if (event.key === "Home") {
      event.preventDefault();
      port.seek(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      port.seek(snapshot.durationMs);
      return;
    }
    const delta = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
    if (delta === 0) return;
    event.preventDefault();
    port.seek(nudgePosition(snapshot.positionMs, snapshot.durationMs, delta));
  });
  volume.addEventListener("input", () => {
    port.setVolume(Number(volume.value));
  });

  const setActive = (active: boolean): void => {
    if (active && !unwatch) {
      unwatch = port.watchProgress(() => {
        if (!seeking) paint(port.read());
      });
      return;
    }
    if (!active && unwatch) {
      unwatch();
      unwatch = null;
    }
  };

  return {
    element: root,
    update(active) {
      root.hidden = !active;
      setActive(active);
      if (!active || seeking) return;
      paint(port.read());
    },
    destroy() {
      setActive(false);
      root.remove();
    },
  };
}

function setIcon(target: HTMLElement, key: string, svg: string): void {
  if (target.dataset.icon === key) return;
  target.dataset.icon = key;
  target.innerHTML = svg;
}

function setPressed(button: HTMLButtonElement, pressed: boolean, enabled: boolean): void {
  button.setAttribute("aria-pressed", pressed ? "true" : "false");
  setEnabled(button, enabled);
}

function setEnabled(button: HTMLButtonElement, enabled: boolean): void {
  button.disabled = !enabled;
  button.setAttribute("aria-disabled", enabled ? "false" : "true");
}

function iconButton(doc: Document, label: string, icon: string, onClick: () => void): HTMLButtonElement {
  const element = doc.createElement("button");
  element.type = "button";
  element.innerHTML = icon;
  element.title = label;
  element.setAttribute("aria-label", label);
  element.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return element;
}
