import type { LyricStatus } from "../lyrics/loader.js";
import type { LyricPage } from "../lyrics/page.js";
import { lineSeekMs } from "../lyrics/page.js";
import {
  createSpring,
  distanceBlur,
  dotPose,
  lineFill,
  progressAt,
  scrollAnchor,
  stageLines,
  stepSpring,
  wordPose,
  type SpringState,
  type StageLine,
} from "../lyrics/perform.js";

export interface LyricFeed {
  /** The Lyrics switch is on. Each surface decides whether it is actually showing. */
  show: boolean;
  visible: boolean;
  status: LyricStatus;
  page: LyricPage;
  positionMs: number;
  playing: boolean;
  reducedMotion: boolean;
  trackUri: string;
}

export interface LyricPanel {
  element: HTMLElement;
  update(state: LyricFeed): void;
  destroy(): void;
}

interface WordView {
  element: HTMLElement;
  startMs: number;
  endMs: number;
  scale: SpringState;
  lift: SpringState;
  glow: SpringState;
  dot: boolean;
}

interface RowView {
  element: HTMLElement;
  line: StageLine;
  words: WordView[];
  lineFill: boolean;
}

export function mountLyricPanel(doc: Document, onSeek: (positionMs: number) => void): LyricPanel {
  const root = doc.createElement("section");
  root.className = "study-mode-lyrics-panel";
  root.hidden = true;
  root.setAttribute("aria-label", "Lyrics");
  const note = doc.createElement("p");
  note.className = "study-mode-lyrics-note";
  const scroller = doc.createElement("div");
  scroller.className = "study-mode-lyric-scroll";
  const credit = doc.createElement("p");
  credit.className = "study-mode-lyrics-credit";
  root.append(note, scroller, credit);

  let signature = "";
  let rows: RowView[] = [];
  let feed: LyricFeed | null = null;
  let reported = Number.NaN;
  let clockPos = 0;
  let clockAt = 0;
  let running = false;
  let frame = 0;
  let lastFrame = 0;
  let scrollSpring = createSpring(0, 1.1, 1);
  let userScrollAt = 0;
  let writingScroll = false;
  let measuredFor = -2;
  let lineTops: number[] = [];
  let lineHeights: number[] = [];

  scroller.addEventListener("wheel", () => {
    userScrollAt = performance.now();
  }, { passive: true });
  scroller.addEventListener("pointerdown", () => {
    userScrollAt = performance.now();
  });
  scroller.addEventListener("scroll", () => {
    if (!writingScroll) scrollSpring.p = scroller.scrollTop;
  });

  const measure = (): void => {
    lineTops = rows.map((row) => row.element.offsetTop);
    lineHeights = rows.map((row) => row.element.offsetHeight);
    measuredFor = -2;
  };

  // The card resizes (drag handle, lyrics toggle, window) without the lines changing, which
  // moves every row. Re-measure so the scroll anchor follows the new layout.
  const resizeObserver =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          if (rows.length > 0) measure();
        })
      : null;
  resizeObserver?.observe(scroller);

  const rebuild = (state: LyricFeed): void => {
    scroller.replaceChildren();
    const staged = stageLines(state.page);
    const seekable = state.page.sync === "line" || state.page.sync === "word";
    const lineMode = state.page.sync === "line";
    rows = staged.map((line) => {
      const row = doc.createElement(seekable && !line.dots ? "button" : "div");
      row.className = "study-mode-lyric-line";
      if (line.dots) row.classList.add("is-dots");
      if (line.background) row.classList.add("is-background");
      if (line.opposite) row.classList.add("is-opposite");
      if (lineMode && !line.dots) row.classList.add("is-line-fill");
      if (state.page.sync === "static") row.classList.add("is-static");
      if (row instanceof HTMLButtonElement) {
        row.type = "button";
        row.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          onSeek(lineSeekMs(line));
        });
      }
      const words: WordView[] = [];
      if (line.dots) {
        for (const word of line.words) {
          const dot = doc.createElement("span");
          dot.className = "study-mode-lyric-dot";
          dot.setAttribute("aria-hidden", "true");
          row.append(dot);
          words.push(wordView(dot, word.startMs, word.endMs, true));
        }
      } else if (lineMode || line.words.length === 0) {
        row.textContent = line.text;
      } else {
        for (const word of line.words) {
          const piece = doc.createElement("span");
          piece.className = "study-mode-lyric-word";
          piece.textContent = word.text;
          row.append(piece);
          words.push(wordView(piece, word.startMs, word.endMs, false));
        }
      }
      scroller.append(row);
      return { element: row, line, words, lineFill: lineMode && !line.dots };
    });
    measure();
  };

  const paint = (positionMs: number, dt: number, reduced: boolean): void => {
    if (rows.length === 0) return;
    let active = -1;
    for (let index = 0; index < rows.length; index += 1) {
      if (rows[index].line.startMs <= positionMs) active = index;
      else break;
    }
    const animated = feed?.page.sync === "line" || feed?.page.sync === "word";
    if (animated && active !== measuredFor) {
      rows.forEach((row, index) => {
        const distance = active < 0 ? index + 1 : Math.abs(index - active);
        const blur = reduced ? 0 : distanceBlur(distance);
        row.element.style.setProperty("--line-blur", `${blur.toFixed(2)}px`);
        row.element.classList.toggle("is-active", index === active);
        row.element.classList.toggle("is-sung", active >= 0 && index < active);
        if (row.element instanceof HTMLButtonElement) {
          if (index === active) row.element.setAttribute("aria-current", "true");
          else row.element.removeAttribute("aria-current");
        }
        if (index !== active) poseRow(row, active >= 0 && index < active ? row.line.endMs : row.line.startMs - 1, 0, true, false);
      });
      measuredFor = active;
    }
    if (animated && active >= 0) {
      const row = rows[active];
      if (row) poseRow(row, positionMs, dt, reduced, true);
    }
    if (!animated || active < 0) return;
    const now = performance.now();
    if (now - userScrollAt < 750) return;
    const viewHeight = scroller.clientHeight;
    const target = Math.max(0, scrollAnchor(lineTops[active] ?? 0, lineHeights[active] ?? 0, viewHeight));
    const next = reduced ? target : chase(scrollSpring, target, dt);
    if (Math.abs(next - scroller.scrollTop) < 0.5) return;
    writingScroll = true;
    scroller.scrollTop = next;
    writingScroll = false;
  };

  const tick = (now: number): void => {
    if (!running || !feed?.visible) {
      running = false;
      return;
    }
    const dt = lastFrame === 0 ? 0.016 : Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const stalled = !feed.playing || now - clockAt > 450;
    const position = stalled ? feed.positionMs : clockPos + (now - clockAt);
    paint(position, dt, false);
    frame = requestAnimationFrame(tick);
  };

  const start = (): void => {
    if (running) return;
    running = true;
    lastFrame = 0;
    frame = requestAnimationFrame(tick);
  };

  const stop = (): void => {
    running = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };

  return {
    element: root,
    update(state) {
      feed = state;
      root.hidden = !state.visible;
      if (!state.visible) {
        stop();
        return;
      }
      const nextSignature = `${state.trackUri}|${state.status}|${state.page.sync}|${state.page.lines.length}|${state.page.lines[0]?.startMs ?? ""}|${state.page.provider}`;
      note.textContent = statusCopy(state);
      note.hidden = note.textContent.length === 0;
      credit.textContent = state.page.provider;
      credit.hidden = state.page.provider.length === 0 || state.status !== "ready";
      if (nextSignature !== signature) {
        signature = nextSignature;
        rebuild(state);
        scrollSpring = createSpring(0, 1.1, 1);
      }
      if (state.positionMs !== reported) {
        reported = state.positionMs;
        clockPos = state.positionMs;
        clockAt = performance.now();
      }
      const animate = !state.reducedMotion && (state.page.sync === "line" || state.page.sync === "word");
      if (animate) start();
      else {
        stop();
        paint(state.positionMs, 0, true);
      }
    },
    destroy() {
      stop();
      resizeObserver?.disconnect();
      root.remove();
    },
  };
}

function wordView(element: HTMLElement, startMs: number, endMs: number, dot: boolean): WordView {
  return {
    element,
    startMs,
    endMs,
    scale: createSpring(dot ? 0.75 : 0.95, dot ? 0.7 : 0.88, dot ? 0.6 : 0.64),
    lift: createSpring(0, 1.45, 0.4),
    glow: createSpring(0, 1.18, 0.56),
    dot,
  };
}

function poseRow(row: RowView, positionMs: number, dt: number, reduced: boolean, live: boolean): void {
  if (row.lineFill) writeFill(row.element, lineFill(progressAt(positionMs, row.line.startMs, row.line.endMs)));
  for (const word of row.words) {
    const amount = progressAt(positionMs, word.startMs, word.endMs);
    if (word.dot) {
      const pose = dotPose(amount);
      const scale = live && !reduced ? chase(word.scale, pose.scale, dt) : pose.scale;
      word.element.style.setProperty("--scale", scale.toFixed(3));
      word.element.style.setProperty("--dot-opacity", pose.opacity.toFixed(3));
    } else {
      const pose = wordPose(amount);
      const scale = live && !reduced ? chase(word.scale, pose.scale, dt) : pose.scale;
      const lift = live && !reduced ? chase(word.lift, pose.lift, dt) : pose.lift;
      const glow = live && !reduced ? chase(word.glow, pose.glow, dt) : pose.glow;
      writeFill(word.element, pose.fill);
      word.element.style.setProperty("--scale", scale.toFixed(3));
      word.element.style.setProperty("--lift", `${(lift * 18).toFixed(2)}px`);
      word.element.style.setProperty("--glow", `${(4 + 8 * glow).toFixed(1)}px`);
    }
  }
}

function chase(spring: SpringState, goal: number, dt: number): number {
  spring.g = goal;
  return dt <= 0 ? goal : stepSpring(spring, dt);
}

function writeFill(element: HTMLElement, percent: number): void {
  element.style.setProperty("--fill", `${percent.toFixed(2)}%`);
}

function statusCopy(state: LyricFeed): string {
  if (state.status === "loading") return "Loading lyrics…";
  if (state.status === "error") return "Couldn't load lyrics for this song.";
  if (state.status === "missing" || state.page.sync === "none") return "No lyrics for this song.";
  if (state.page.sync === "instrumental") return "Instrumental";
  if (state.page.sync === "static") return "These lyrics aren't synced to the music.";
  return "";
}
