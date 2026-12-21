import { backgroundLook, pickCoverUrl, type BackgroundLook, type BackgroundMotion, type BackgroundStyle } from "../theme/background.js";

export interface BackgroundInput {
  enabled: boolean;
  trackKey: string;
  colors: readonly [string, string, string];
  coverUrl: string | null;
  musicPlaying: boolean;
  reducedMotion: boolean;
  visible: boolean;
  motion: BackgroundMotion;
  intensity: number;
  style: BackgroundStyle;
}

export type BackgroundFrame = Omit<BackgroundInput, "visible">;

export function readBackgroundFrame(
  doc: Document,
  settings: {
    dynamicBackground: boolean;
    backgroundMotion: BackgroundMotion;
    backgroundIntensity: number;
    backgroundStyle: BackgroundStyle;
  },
): BackgroundFrame {
  const style = doc.documentElement.style;
  const color = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  const item = Spicetify?.Player?.data?.item;
  let musicPlaying = false;
  try {
    musicPlaying = Spicetify?.Player?.isPlaying?.() ?? false;
  } catch {
    musicPlaying = false;
  }
  return {
    enabled: settings.dynamicBackground,
    trackKey: item?.uri ?? "",
    colors: [color("--study-bg", "#121212"), color("--study-accent", "#1db954"), color("--study-muted", "#535353")],
    coverUrl: pickCoverUrl([
      item?.metadata?.image_xlarge_url,
      item?.metadata?.image_large_url,
      item?.metadata?.image_url,
      item?.images?.[0]?.url,
    ]),
    musicPlaying,
    reducedMotion: doc.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches === true,
    motion: settings.backgroundMotion,
    intensity: settings.backgroundIntensity,
    style: settings.backgroundStyle,
  };
}

export interface DynamicBackground {
  update(input: BackgroundInput): void;
  destroy(): void;
}

export function mountDynamicBackground(host: HTMLElement): DynamicBackground {
  const root = host.ownerDocument.createElement("div");
  root.className = "study-mode-bg";
  root.setAttribute("aria-hidden", "true");
  const art = [createArt(host), createArt(host)];
  const blobs = [0, 1, 2].map(() => {
    const blob = host.ownerDocument.createElement("span");
    blob.className = "study-mode-bg-blob";
    return blob;
  });
  const scrim = host.ownerDocument.createElement("span");
  scrim.className = "study-mode-bg-scrim";
  const sheen = host.ownerDocument.createElement("span");
  sheen.className = "study-mode-bg-sheen";
  root.append(...art, ...blobs, scrim, sheen);
  host.prepend(root);

  let shown = 0;
  let cover = "";
  let signature = "";

  return {
    update(input) {
      const look = backgroundLook(input);
      const nextSignature = `${input.enabled}|${input.visible}|${input.trackKey}|${input.colors.join(",")}|${input.coverUrl ?? ""}|${look.style}|${look.animate}|${look.durationSec}|${look.scrim}|${look.artOpacity}|${look.blurPx}|${look.blobOpacity}|${look.crossfadeMs}`;
      // Nothing the paint depends on changed, so an idle tick touches no styles.
      if (nextSignature === signature) return;
      signature = nextSignature;
      root.dataset.signature = nextSignature;
      root.hidden = !input.enabled;
      root.classList.toggle("is-moving", look.animate);
      root.classList.toggle("is-glass", look.style === "glass");
      root.classList.toggle("is-blur", look.style === "blur");
      root.style.setProperty("--study-bg-duration", `${look.durationSec || 34}s`);
      root.style.setProperty("--study-bg-scrim", String(look.scrim));
      root.style.setProperty("--study-bg-blur", `${look.blurPx}px`);
      root.style.setProperty("--study-bg-fade", `${look.crossfadeMs}ms`);
      paintBlobs(blobs, look);
      paintCover(art, input, look, () => shown, (next) => {
        shown = next;
      }, () => cover, (next) => {
        cover = next;
      });
    },
    destroy() {
      root.remove();
    },
  };
}

function createArt(host: HTMLElement): HTMLImageElement {
  const image = host.ownerDocument.createElement("img");
  image.className = "study-mode-bg-art";
  image.alt = "";
  image.draggable = false;
  return image;
}

function paintBlobs(blobs: HTMLSpanElement[], look: BackgroundLook): void {
  blobs.forEach((blob, index) => {
    const spec = look.blobs[index];
    if (!spec) return;
    blob.style.setProperty("--blob-color", spec.color);
    blob.style.setProperty("--blob-x", `${spec.x}%`);
    blob.style.setProperty("--blob-y", `${spec.y}%`);
    blob.style.setProperty("--blob-size", `${spec.size}%`);
    blob.style.opacity = String(look.blobOpacity);
  });
}

function paintCover(
  art: HTMLImageElement[],
  input: BackgroundInput,
  look: BackgroundLook,
  getShown: () => number,
  setShown: (index: number) => void,
  getCover: () => string,
  setCover: (url: string) => void,
): void {
  const nextUrl = input.enabled && input.coverUrl ? input.coverUrl : "";
  art.forEach((image) => {
    image.style.opacity = "0";
  });
  if (!nextUrl) {
    setCover("");
    return;
  }
  if (nextUrl !== getCover()) {
    const incoming = 1 - getShown();
    const image = art[incoming];
    if (image) {
      image.src = nextUrl;
      image.style.opacity = String(look.artOpacity);
    }
    setShown(incoming);
    setCover(nextUrl);
    return;
  }
  const current = art[getShown()];
  if (current) current.style.opacity = String(look.artOpacity);
}
