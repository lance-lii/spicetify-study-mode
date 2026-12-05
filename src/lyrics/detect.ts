export type LyricsSurface =
  | "spicy-fullscreen"
  | "spicy-cinema"
  | "spicy"
  | "spotify-fullscreen"
  | "spotify-cinema"
  | "spotify"
  | "none";

/** Facts collected from the DOM. The choice itself does not touch the page. */
export interface LyricsSignals {
  /** `#SpicyLyricsPage` is mounted and large enough to host a badge. */
  spicyPage: boolean;
  /** Spicy adds `Fullscreen` for both its cinema layout and document fullscreen. */
  spicyFullscreen: boolean;
  documentFullscreen: boolean;
  /** Spotify's full-panel lyrics view (`.Root__cinema-view` or `#lyrics-cinema`). */
  nativeCinema: boolean;
  /** A native lyrics container or line is on screen. */
  nativeLyrics: boolean;
}

/**
 * Spicy owns the screen when its page is up, including cinema and fullscreen.
 * Otherwise the native cinema view wins over a sidebar lyrics container.
 */
export function chooseLyricsSurface(signals: LyricsSignals): LyricsSurface {
  if (signals.spicyPage && signals.spicyFullscreen && signals.documentFullscreen) return "spicy-fullscreen";
  if (signals.spicyPage && signals.spicyFullscreen) return "spicy-cinema";
  if (signals.spicyPage) return "spicy";
  if (signals.nativeCinema) return "spotify-cinema";
  if (signals.documentFullscreen && signals.nativeLyrics) return "spotify-fullscreen";
  if (signals.nativeLyrics) return "spotify";
  return "none";
}
