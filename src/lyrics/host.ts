import { chooseLyricsSurface, type LyricsSignals, type LyricsSurface } from "./detect.js";

const MIN_EDGE = 80;

export interface LyricsHost {
  element: HTMLElement;
  surface: LyricsSurface;
}

export function readLyricsSignals(doc: Document): LyricsSignals {
  const spicy = visible(doc.querySelector("#SpicyLyricsPage"));
  return {
    spicyPage: spicy !== null,
    spicyFullscreen: spicy?.classList.contains("Fullscreen") ?? false,
    documentFullscreen: doc.fullscreenElement != null,
    nativeCinema: visible(doc.querySelector(".Root__cinema-view, #lyrics-cinema")) !== null,
    nativeLyrics:
      visible(
        doc.querySelector(
          '[data-testid="lyrics-container"], .lyrics-lyricsContainer-LyricsContainer, [data-testid="lyrics-line"]',
        ),
      ) !== null,
  };
}

export function findLyricsHost(doc: Document): LyricsHost | null {
  const surface = chooseLyricsSurface(readLyricsSignals(doc));
  const element = hostElement(doc, surface);
  if (!element) return null;
  return { element, surface };
}

function hostElement(doc: Document, surface: LyricsSurface): HTMLElement | null {
  if (surface === "spicy" || surface === "spicy-cinema" || surface === "spicy-fullscreen") {
    return visible(doc.querySelector("#SpicyLyricsPage"));
  }
  if (surface === "spotify-cinema") {
    return visible(doc.querySelector(".Root__cinema-view")) ?? visible(doc.querySelector("#lyrics-cinema"));
  }
  if (surface === "spotify" || surface === "spotify-fullscreen") {
    return (
      visible(doc.querySelector('[data-testid="lyrics-container"]')) ??
      visible(doc.querySelector(".lyrics-lyricsContainer-LyricsContainer")) ??
      visible(doc.querySelector('[data-testid="lyrics-line"]')?.parentElement ?? null)
    );
  }
  return null;
}

function visible(element: Element | null): HTMLElement | null {
  if (!(element instanceof HTMLElement)) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width < MIN_EDGE || rect.height < MIN_EDGE) return null;
  return element;
}
