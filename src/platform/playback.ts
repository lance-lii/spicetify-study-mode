import type { Bookmark } from "../playback/plan.js";
import type { PlaybackPort } from "../app/controller.js";

export function createSpotifyPlayback(): PlaybackPort {
  return {
    getSnapshot() {
      const data = Spicetify?.Player?.data;
      return {
        contextUri: data?.context?.uri ?? null,
        trackUri: data?.item?.uri ?? null,
        positionMs: readProgress(),
        volume: readVolume(),
      };
    },
    async playContext(playlistUri, resume) {
      await playPlaylist(playlistUri, resume);
    },
    pause() {
      try {
        Spicetify?.Player?.pause();
      } catch (error) {
        console.error("[study-mode] pause failed", error);
      }
    },
    resume() {
      try {
        Spicetify?.Player?.play();
      } catch (error) {
        console.error("[study-mode] resume failed", error);
      }
    },
    setVolume(level) {
      try {
        Spicetify?.Player?.setVolume(Math.min(1, Math.max(0, level)));
      } catch (error) {
        console.error("[study-mode] volume change failed", error);
      }
    },
  };
}

async function playPlaylist(playlistUri: string, resume: Bookmark | null): Promise<void> {
  const player = Spicetify?.Player;
  if (!player) throw new Error("Spicetify.Player is unavailable");
  if (!resume?.trackUri) {
    await player.playUri(playlistUri);
    return;
  }

  const trackUri = resume.trackUri;
  const options: Record<string, unknown> = {};
  if (resume.positionMs > 0) options.seekTo = Math.round(resume.positionMs);

  // Player.playUri forwards (uri, context, options) to the client. skipTo in the
  // context argument resumes a playlist at a track; some builds only honor a direct track URI.
  if (await tryPlay(() => player.playUri(playlistUri, { skipTo: { uri: trackUri } }, options))) {
    if (await waitForTrack(trackUri, 1000)) {
      seekWhenReady(resume);
      return;
    }
  }
  if (await tryPlay(() => player.playUri(trackUri, { uri: playlistUri }, options))) {
    if (await waitForTrack(trackUri, 1000)) {
      seekWhenReady(resume);
      return;
    }
  }
  await player.playUri(playlistUri);
}

async function tryPlay(run: () => Promise<void>): Promise<boolean> {
  try {
    await run();
    return true;
  } catch {
    return false;
  }
}

function waitForTrack(uri: string, timeoutMs: number): Promise<boolean> {
  if (Spicetify?.Player?.data?.item?.uri === uri) return Promise.resolve(true);
  return new Promise((resolve) => {
    const started = Date.now();
    const check = (): void => {
      if (Spicetify?.Player?.data?.item?.uri === uri) {
        resolve(true);
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        resolve(false);
        return;
      }
      window.setTimeout(check, 100);
    };
    window.setTimeout(check, 100);
  });
}

function seekWhenReady(resume: Bookmark): void {
  if (resume.positionMs <= 1000) return;
  window.setTimeout(() => {
    try {
      if (Spicetify?.Player?.data?.item?.uri !== resume.trackUri) return;
      Spicetify.Player.seek(Math.round(resume.positionMs));
    } catch (error) {
      console.error("[study-mode] seek failed", error);
    }
  }, 300);
}

function readProgress(): number {
  try {
    const progress = Spicetify?.Player?.getProgress();
    if (typeof progress === "number" && Number.isFinite(progress)) return Math.max(0, progress);
  } catch {
    /* fall through to the snapshot timestamp */
  }
  const stamped = Spicetify?.Player?.data?.positionAsOfTimestamp;
  return typeof stamped === "number" && Number.isFinite(stamped) ? Math.max(0, stamped) : 0;
}

function readVolume(): number {
  try {
    const volume = Spicetify?.Player?.getVolume();
    if (typeof volume === "number" && Number.isFinite(volume)) return Math.min(1, Math.max(0, volume));
  } catch {
    /* Spotify can throw before the player bar exists. */
  }
  return 1;
}
