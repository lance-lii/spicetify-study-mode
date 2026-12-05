export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface ArtworkColors {
  vibrant?: string | null;
  darkVibrant?: string | null;
  lightVibrant?: string | null;
  prominent?: string | null;
}

/** Spicy Lyrics writes these as `r, g, b, a` on its Cover Colors layer. */
export interface SpicyChannels {
  deep?: string | null;
  wash?: string | null;
  high?: string | null;
}

export type PaletteSource = "spicy" | "lyrics" | "artwork";

export interface TimerColors {
  background: string;
  accent: string;
  text: string;
  muted: string;
  onAccent: string;
  source: PaletteSource;
}

export interface PaletteInput {
  adaptive: boolean;
  spicy?: SpicyChannels | null;
  /** Spotify's own `--lyrics-color-background`, when the lyrics view sets one. */
  lyricsBackground?: string | null;
  artwork?: ArtworkColors | null;
}

const TEXT_CONTRAST = 4.5;
const ACCENT_CONTRAST = 3;
const BLACK: Rgb = { r: 0, g: 0, b: 0 };
const WHITE: Rgb = { r: 255, g: 255, b: 255 };

export function parseColor(input: string | null | undefined): Rgb | null {
  if (!input) return null;
  const value = input.trim();
  const hex = value.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex?.[1]) {
    const body = hex[1].length === 3 ? hex[1].replace(/./g, (channel) => channel + channel) : hex[1];
    return {
      r: Number.parseInt(body.slice(0, 2), 16),
      g: Number.parseInt(body.slice(2, 4), 16),
      b: Number.parseInt(body.slice(4, 6), 16),
    };
  }
  const fn = value.match(/^rgba?\(\s*([\d.]+)[%]?\s*,\s*([\d.]+)[%]?\s*,\s*([\d.]+)/i);
  if (fn?.[1] && fn[2] && fn[3]) return channels(fn[1], fn[2], fn[3]);
  const tuple = value.match(/^([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*[\d.]+)?$/);
  if (tuple?.[1] && tuple[2] && tuple[3]) return channels(tuple[1], tuple[2], tuple[3]);
  return null;
}

export function relativeLuminance(rgb: Rgb): number {
  return 0.2126 * linear(rgb.r) + 0.7152 * linear(rgb.g) + 0.0722 * linear(rgb.b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const left = relativeLuminance(a);
  const right = relativeLuminance(b);
  const lighter = Math.max(left, right);
  const darker = Math.min(left, right);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Adaptive colors prefer the palette Spicy Lyrics is already painting, then Spotify's
 * lyrics background, then colors extracted from the cover. Text is forced to a
 * readable contrast. `null` means keep the static theme.
 */
export function selectPalette(input: PaletteInput): TimerColors | null {
  if (!input.adaptive) return null;
  const spicy = fromSpicy(input.spicy);
  const lyrics = fromLyrics(input.lyricsBackground);
  const artwork = fromArtwork(input.artwork);
  const chosen = spicy ?? lyrics ?? artwork;
  if (!chosen) return null;
  const background = tuneBackground(chosen.background);
  const text = bestText(background);
  const accent = tuneAccent(chosen.accent ?? text, background, text);
  return {
    background: toHex(background),
    accent: toHex(accent),
    text: toHex(text),
    muted: toHex(mix(text, background, 0.45)),
    onAccent: toHex(bestText(accent)),
    source: chosen.source,
  };
}

function fromSpicy(channels: SpicyChannels | null | undefined): { background: Rgb; accent: Rgb | null; source: PaletteSource } | null {
  if (!channels) return null;
  const background = parseColor(channels.deep) ?? parseColor(channels.high);
  if (!background) return null;
  return {
    background,
    accent: parseColor(channels.wash) ?? parseColor(channels.high),
    source: "spicy",
  };
}

function fromLyrics(value: string | null | undefined): { background: Rgb; accent: Rgb | null; source: PaletteSource } | null {
  const background = parseColor(value);
  if (!background) return null;
  return { background, accent: null, source: "lyrics" };
}

function fromArtwork(colors: ArtworkColors | null | undefined): { background: Rgb; accent: Rgb | null; source: PaletteSource } | null {
  if (!colors) return null;
  const background = parseColor(colors.darkVibrant) ?? parseColor(colors.prominent) ?? parseColor(colors.vibrant);
  if (!background) return null;
  return {
    background,
    accent: parseColor(colors.vibrant) ?? parseColor(colors.lightVibrant),
    source: "artwork",
  };
}

function tuneBackground(background: Rgb): Rgb {
  let current = background;
  for (let step = 0; step < 8; step += 1) {
    if (contrastRatio(bestText(current), current) >= TEXT_CONTRAST) return current;
    const toward = relativeLuminance(current) > 0.4 ? BLACK : WHITE;
    current = mix(current, toward, 0.22);
  }
  return current;
}

function tuneAccent(accent: Rgb, background: Rgb, text: Rgb): Rgb {
  let current = accent;
  for (let step = 0; step < 6; step += 1) {
    if (contrastRatio(current, background) >= ACCENT_CONTRAST) return current;
    current = mix(current, text, 0.4);
  }
  return contrastRatio(current, background) >= ACCENT_CONTRAST ? current : text;
}

function bestText(background: Rgb): Rgb {
  return contrastRatio(WHITE, background) >= contrastRatio(BLACK, background) ? WHITE : BLACK;
}

export function mix(a: Rgb, b: Rgb, amountOfB: number): Rgb {
  const t = Math.min(1, Math.max(0, amountOfB));
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

function channels(r: string, g: string, b: string): Rgb | null {
  const red = Number(r);
  const green = Number(g);
  const blue = Number(b);
  if (![red, green, blue].every(Number.isFinite)) return null;
  return {
    r: clampChannel(red),
    g: clampChannel(green),
    b: clampChannel(blue),
  };
}

function clampChannel(value: number): number {
  return Math.min(255, Math.max(0, value));
}

function linear(channel: number): number {
  const s = clampChannel(channel) / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function toHex(rgb: Rgb): string {
  return `#${byte(rgb.r)}${byte(rgb.g)}${byte(rgb.b)}`;
}

function byte(value: number): string {
  return Math.round(clampChannel(value)).toString(16).padStart(2, "0");
}
