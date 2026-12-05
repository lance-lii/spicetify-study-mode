import {
  clampVolume,
  durationFromItem,
  nextRepeat,
  repeatFromCode,
  repeatToCode,
  trackArtist,
  trackTitle,
  type RepeatMode,
} from "../playback/transport.js";
import { pickCoverUrl } from "../theme/background.js";

export interface NowPlayingSnapshot {
  title: string;
  artist: string;
  coverUrl: string | null;
  positionMs: number;
  durationMs: number;
  playing: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  liked: boolean | null;
  volume: number;
  canSeek: boolean;
  canSkip: boolean;
  canShuffle: boolean;
  canRepeat: boolean;
  canLike: boolean;
  canVolume: boolean;
}

export interface MusicPort {
  read(): NowPlayingSnapshot;
  previous(): void;
  toggle(): void;
  next(): void;
  seek(positionMs: number): void;
  shuffle(): void;
  repeat(): void;
  like(): void;
  setVolume(level: number): void;
  /** Fires while playback advances. Returns an unsubscribe. */
  watchProgress(listener: () => void): () => void;
}

const EMPTY: NowPlayingSnapshot = {
  title: "Nothing playing",
  artist: "",
  coverUrl: null,
  positionMs: 0,
  durationMs: 0,
  playing: false,
  shuffle: false,
  repeat: "off",
  liked: null,
  volume: 0,
  canSeek: false,
  canSkip: false,
  canShuffle: false,
  canRepeat: false,
  canLike: false,
  canVolume: false,
};

export function createMusicPort(): MusicPort {
  let liked: boolean | null = null;
  let likedFor = "";

  const refreshLiked = (uri: string): void => {
    if (!uri || uri === likedFor) return;
    likedFor = uri;
    liked = null;
    const getHeart = Spicetify?.Platform?.PlayerAPI?.getHeart;
    if (!getHeart) return;
    void Promise.resolve()
      .then(() => getHeart())
      .then((value) => {
        if (likedFor === uri && typeof value === "boolean") liked = value;
      })
      .catch(() => undefined);
  };

  return {
    read() {
      try {
        const player = Spicetify?.Player;
        const item = player?.data?.item;
        const uri = item?.uri ?? "";
        refreshLiked(uri);
        const durationMs = durationFromItem(item, numberOr(player?.getDuration?.(), 0));
        const positionMs = Math.min(durationMs || Number.MAX_SAFE_INTEGER, Math.max(0, numberOr(player?.getProgress?.(), 0)));
        return {
          title: trackTitle(item),
          artist: trackArtist(item),
          coverUrl: pickCoverUrl([
            item?.metadata?.image_xlarge_url,
            item?.metadata?.image_large_url,
            item?.metadata?.image_url,
            item?.images?.[0]?.url,
          ]),
          positionMs: durationMs > 0 ? Math.min(durationMs, positionMs) : positionMs,
          durationMs,
          playing: player?.isPlaying?.() === true,
          shuffle: player?.getShuffle?.() === true,
          repeat: repeatFromCode(numberOr(player?.getRepeat?.(), 0)),
          liked,
          volume: clampVolume(numberOr(player?.getVolume?.(), 0)),
          canSeek: typeof player?.seek === "function",
          canSkip: typeof player?.next === "function" && typeof player?.back === "function",
          canShuffle: typeof player?.setShuffle === "function",
          canRepeat: typeof player?.setRepeat === "function",
          canLike: typeof Spicetify?.Platform?.PlayerAPI?.toggleHeart === "function",
          canVolume: typeof player?.setVolume === "function",
        };
      } catch (error) {
        console.error("[study-mode] could not read playback", error);
        return EMPTY;
      }
    },
    previous() {
      call(() => Spicetify?.Player?.back?.());
    },
    toggle() {
      call(() => {
        const player = Spicetify?.Player;
        if (!player) return;
        if (player.isPlaying?.()) player.pause();
        else player.play();
      });
    },
    next() {
      call(() => Spicetify?.Player?.next?.());
    },
    seek(positionMs) {
      call(() => Spicetify?.Player?.seek?.(Math.max(0, Math.round(positionMs))));
    },
    shuffle() {
      call(() => {
        const player = Spicetify?.Player;
        if (!player?.setShuffle) return;
        player.setShuffle(player.getShuffle?.() !== true);
      });
    },
    repeat() {
      call(() => {
        const player = Spicetify?.Player;
        if (!player?.setRepeat) return;
        const mode = repeatFromCode(numberOr(player.getRepeat?.(), 0));
        player.setRepeat(repeatToCode(nextRepeat(mode)));
      });
    },
    like() {
      const toggleHeart = Spicetify?.Platform?.PlayerAPI?.toggleHeart;
      if (!toggleHeart) return;
      void Promise.resolve()
        .then(() => toggleHeart())
        .then((value) => {
          if (typeof value === "boolean") liked = value;
          else if (liked != null) liked = !liked;
        })
        .catch((error: unknown) => {
          console.error("[study-mode] like failed", error);
        });
    },
    setVolume(level) {
      call(() => Spicetify?.Player?.setVolume(clampVolume(level)));
    },
    watchProgress(listener) {
      const player = Spicetify?.Player;
      if (!player?.addEventListener || !player.removeEventListener) return () => undefined;
      const wrapped = (): void => listener();
      try {
        player.addEventListener("onprogress", wrapped);
      } catch {
        return () => undefined;
      }
      return () => {
        try {
          player.removeEventListener("onprogress", wrapped);
        } catch {
          /* The player may already be gone. */
        }
      };
    },
  };
}

function numberOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function call(run: () => void): void {
  try {
    run();
  } catch (error) {
    console.error("[study-mode] playback control failed", error);
  }
}
