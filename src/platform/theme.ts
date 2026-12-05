import type { ArtworkColors, SpicyChannels, TimerColors } from "../theme/color.js";
import { parseColor, selectPalette } from "../theme/color.js";

const THEME_VARS = ["--study-bg", "--study-accent", "--study-text", "--study-muted", "--study-on-accent"] as const;

export function applyTimerColors(doc: Document, colors: TimerColors | null): void {
  const root = doc.documentElement;
  if (!colors) {
    for (const name of THEME_VARS) root.style.removeProperty(name);
    delete root.dataset.studyTheme;
    return;
  }
  root.style.setProperty("--study-bg", colors.background);
  root.style.setProperty("--study-accent", colors.accent);
  root.style.setProperty("--study-text", colors.text);
  root.style.setProperty("--study-muted", colors.muted);
  root.style.setProperty("--study-on-accent", colors.onAccent);
  root.dataset.studyTheme = colors.source;
}

export interface ThemeSync {
  sync(adaptive: boolean): void;
}

/** Reads Spicy Lyrics' cover-color layer, then Spotify's extractor, and paints CSS variables. */
export function createThemeSync(doc: Document): ThemeSync {
  const cache = new Map<string, ArtworkColors | null>();
  let pendingKey: string | null = null;
  let enabled = false;

  const paint = (): void => {
    if (!enabled) {
      applyTimerColors(doc, null);
      return;
    }
    const trackKey = currentTrackKey();
    applyTimerColors(
      doc,
      selectPalette({
        adaptive: true,
        spicy: readSpicyChannels(doc),
        lyricsBackground: readLyricsBackground(doc),
        artwork: trackKey ? (cache.get(trackKey) ?? null) : null,
      }),
    );
  };

  return {
    sync(adaptive) {
      enabled = adaptive;
      paint();
      const trackKey = currentTrackKey();
      if (!adaptive || !trackKey || cache.has(trackKey) || pendingKey === trackKey) return;
      pendingKey = trackKey;
      void loadArtwork(trackKey)
        .then((artwork) => {
          cache.set(trackKey, artwork);
          if (cache.size > 32) {
            const oldest = cache.keys().next().value;
            if (oldest) cache.delete(oldest);
          }
          if (pendingKey === trackKey) pendingKey = null;
          if (!enabled || currentTrackKey() !== trackKey) return;
          paint();
        })
        .catch((error: unknown) => {
          if (pendingKey === trackKey) pendingKey = null;
          console.error("[study-mode] color extraction failed", error);
        });
    },
  };
}

function currentTrackKey(): string | null {
  const uri = Spicetify?.Player?.data?.item?.uri;
  return typeof uri === "string" && uri ? uri : null;
}

function readSpicyChannels(doc: Document): SpicyChannels {
  const layer =
    doc.querySelector<HTMLElement>("#SpicyLyricsPage .ColorBackground") ??
    doc.querySelector<HTMLElement>("#SpicyLyricsPage .spicy-dynamic-bg");
  return {
    deep: cssVariable(layer, "--DeepColor"),
    wash: cssVariable(layer, "--WashColor"),
    high: cssVariable(layer, "--HighContrastColor"),
  };
}

function readLyricsBackground(doc: Document): string | null {
  const styled = doc.querySelector<HTMLElement>("[style*='--lyrics-color-background']");
  const inline = styled ? cssVariable(styled, "--lyrics-color-background") : null;
  if (inline) return inline;
  const host = doc.querySelector<HTMLElement>(".Root__cinema-view, #lyrics-cinema, [data-testid='lyrics-container']");
  return cssVariable(host, "--lyrics-color-background");
}

function cssVariable(element: HTMLElement | null, name: string): string | null {
  if (!element) return null;
  const inline = element.style.getPropertyValue(name).trim();
  if (inline) return inline;
  const computed = getComputedStyle(element).getPropertyValue(name).trim();
  return computed || null;
}

async function loadArtwork(trackKey: string): Promise<ArtworkColors | null> {
  const candidates = coverCandidates(trackKey);
  if (Spicetify?.colorExtractor) {
    for (const uri of candidates) {
      try {
        const colors = await Spicetify.colorExtractor(uri);
        const artwork = {
          vibrant: colors?.VIBRANT ?? null,
          darkVibrant: colors?.DARK_VIBRANT ?? null,
          lightVibrant: colors?.LIGHT_VIBRANT ?? null,
          prominent: colors?.PROMINENT ?? null,
        };
        if (parseColor(artwork.vibrant) || parseColor(artwork.darkVibrant) || parseColor(artwork.prominent)) {
          return artwork;
        }
      } catch {
        /* try the next uri or the image preset */
      }
    }
  }
  const image = candidates.find((value) => value.startsWith("http") || value.startsWith("spotify:image:"));
  if (!image || !Spicetify?.extractColorPreset) return null;
  try {
    const presets = await Spicetify.extractColorPreset(image);
    const first = presets?.find((preset) => preset && !preset.isFallback) ?? presets?.[0];
    if (!first) return null;
    return {
      vibrant: colorToCss(first.colorRaw),
      lightVibrant: colorToCss(first.colorLight),
      darkVibrant: colorToCss(first.colorDark),
    };
  } catch {
    return null;
  }
}

function coverCandidates(trackKey: string): string[] {
  const item = Spicetify?.Player?.data?.item;
  const values = [
    item?.album?.uri,
    trackKey,
    item?.metadata?.image_xlarge_url,
    item?.metadata?.image_large_url,
    item?.metadata?.image_url,
    item?.images?.[0]?.url,
  ];
  return values.filter((value): value is string => typeof value === "string" && value.length > 0);
}

function colorToCss(value: unknown): string | null {
  if (typeof value === "string" && parseColor(value)) return value;
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.hex === "string" && parseColor(record.hex)) return record.hex;
  if (typeof record.red === "number" && typeof record.green === "number" && typeof record.blue === "number") {
    return `rgb(${record.red}, ${record.green}, ${record.blue})`;
  }
  return null;
}
