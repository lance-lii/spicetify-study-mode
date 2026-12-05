import { activeWordIndex, highlightIndex, lineSeekMs, type LyricPage } from "../lyrics/page.js";
import type { LyricStatus } from "../lyrics/loader.js";

export interface LyricFeed {
  /** The Lyrics switch is on. Each surface decides whether it is actually showing. */
  show: boolean;
  visible: boolean;
  status: LyricStatus;
  page: LyricPage;
  positionMs: number;
  reducedMotion: boolean;
  trackUri: string;
}

export interface LyricPanel {
  element: HTMLElement;
  update(state: LyricFeed): void;
  destroy(): void;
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
  let lastActive = -2;

  const rebuild = (state: LyricFeed): void => {
    scroller.replaceChildren();
    lastActive = -2;
    const seekable = state.page.sync === "line" || state.page.sync === "word";
    state.page.lines.forEach((line, index) => {
      const row = doc.createElement(seekable ? "button" : "p");
      row.className = "study-mode-lyric-line";
      row.dataset.index = String(index);
      if (row instanceof HTMLButtonElement) {
        row.type = "button";
        row.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          onSeek(lineSeekMs(line));
        });
      }
      if (line.words.length > 0) {
        for (const word of line.words) {
          const piece = doc.createElement("span");
          piece.className = "study-mode-lyric-word";
          piece.textContent = word.text;
          row.append(piece);
        }
      } else {
        row.textContent = line.text;
      }
      scroller.append(row);
    });
  };

  const paintActive = (state: LyricFeed): void => {
    const active = highlightIndex(state.page, state.positionMs);
    const rows = scroller.children;
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      if (!(row instanceof HTMLElement)) continue;
      row.classList.toggle("is-active", index === active);
      row.classList.toggle("is-sung", active >= 0 && index < active);
      if (row instanceof HTMLButtonElement) {
        if (index === active) row.setAttribute("aria-current", "true");
        else row.removeAttribute("aria-current");
      }
      const line = state.page.lines[index];
      const wordActive = line && index === active ? activeWordIndex(line.words, state.positionMs) : -1;
      const pieces = row.querySelectorAll(".study-mode-lyric-word");
      pieces.forEach((piece, wordIndex) => {
        piece.classList.toggle("is-active", wordIndex === wordActive);
        piece.classList.toggle("is-sung", wordActive >= 0 && wordIndex < wordActive);
      });
    }
    if (active !== lastActive && active >= 0) {
      const row = rows[active];
      if (row instanceof HTMLElement) {
        const top = row.offsetTop - scroller.clientHeight / 2 + row.clientHeight / 2;
        scroller.scrollTo({ top: Math.max(0, top), behavior: state.reducedMotion ? "auto" : "smooth" });
      }
      lastActive = active;
    }
  };

  return {
    element: root,
    update(state) {
      root.hidden = !state.visible;
      if (!state.visible) return;
      const nextSignature = `${state.trackUri}|${state.status}|${state.page.sync}|${state.page.lines.length}|${state.page.lines[0]?.startMs ?? ""}|${state.page.provider}`;
      note.textContent = statusCopy(state);
      note.hidden = note.textContent.length === 0;
      credit.textContent = state.page.provider;
      credit.hidden = state.page.provider.length === 0 || state.status !== "ready";
      if (nextSignature !== signature) {
        signature = nextSignature;
        rebuild(state);
      }
      paintActive(state);
    },
    destroy() {
      root.remove();
    },
  };
}

function statusCopy(state: LyricFeed): string {
  if (state.status === "loading") return "Loading lyrics…";
  if (state.status === "error") return "Couldn't load lyrics for this song.";
  if (state.status === "missing" || state.page.sync === "none") return "No lyrics for this song.";
  if (state.page.sync === "instrumental") return "Instrumental";
  if (state.page.sync === "static") return "These lyrics aren't synced to the music.";
  return "";
}
