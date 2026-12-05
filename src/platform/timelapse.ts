import type { Settings } from "../settings/settings.js";
import type { TimerState } from "../timer/machine.js";
import { remainingMs } from "../timer/machine.js";
import { canStoreFrame, fitFrameSize } from "../timelapse/budget.js";
import type { CameraFailure } from "../timelapse/errors.js";
import { overlayLines } from "../timelapse/overlay.js";
import { planTimelapse, preferredVideoMime } from "../timelapse/plan.js";
import { cameraWanted, shouldAttemptCamera, shouldCaptureFrame } from "../timelapse/schedule.js";
import { openCameraStream, stopStream } from "./camera.js";
import { downloadBlob } from "../ui/download.js";

export interface TimelapseStatus {
  recording: boolean;
  frames: number;
  full: boolean;
  ready: boolean;
  error: CameraFailure | null;
}

interface StoredFrame {
  blob: Blob;
  width: number;
  height: number;
  capturedAt: number;
  focusElapsedMs: number;
  blockNumber: number;
}

export interface TimelapseController {
  sync(state: TimerState, settings: Settings, now: number): void;
  finish(settings: Settings): Promise<void>;
  testCamera(video: HTMLVideoElement): Promise<{ ok: true } | { ok: false; error: CameraFailure }>;
  stopPreview(): void;
  save(settings: Settings): Promise<void>;
  status(): TimelapseStatus;
  isRecording(): boolean;
}

export function createTimelapse(doc: Document): TimelapseController {
  const recordVideo = doc.createElement("video");
  recordVideo.muted = true;
  recordVideo.playsInline = true;
  recordVideo.setAttribute("playsinline", "");
  recordVideo.autoplay = true;
  recordVideo.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:0;bottom:0;";
  doc.body.append(recordVideo);

  let stream: MediaStream | null = null;
  let mode: "idle" | "preview" | "record" = "idle";
  let preview: HTMLVideoElement | null = null;
  let frames: StoredFrame[] = [];
  let usedBytes = 0;
  let lastCaptureAt: number | null = null;
  let lastSeenBlockStart: number | null = null;
  let blockNumber = 0;
  let lastFailureAt: number | null = null;
  let error: CameraFailure | null = null;
  let ready: { blob: Blob; extension: string } | null = null;
  let full = false;
  let chain: Promise<void> = Promise.resolve();

  function enqueue(task: () => Promise<void>): void {
    chain = chain.then(task).catch((failure: unknown) => {
      console.error("[study-mode] timelapse", failure);
    });
  }

  function release(): void {
    stopStream(stream);
    stream = null;
    recordVideo.srcObject = null;
    if (preview) preview.srcObject = null;
    mode = "idle";
  }

  async function ensureRecordStream(now: number): Promise<boolean> {
    if (stream && mode === "record") return true;
    if (!shouldAttemptCamera(lastFailureAt, now)) return false;
    if (mode === "preview") release();
    const opened = await openCameraStream();
    if (!opened.ok) {
      const changed = error?.code !== opened.error.code;
      error = opened.error;
      lastFailureAt = now;
      release();
      if (changed) {
        Spicetify?.showNotification?.(`${opened.error.title}. Open Study Mode settings for what to do next.`);
      }
      return false;
    }
    stream = opened.stream;
    mode = "record";
    recordVideo.srcObject = stream;
    error = null;
    lastFailureAt = null;
    await recordVideo.play().catch(() => undefined);
    return true;
  }

  async function capture(state: TimerState, now: number): Promise<void> {
    if (recordVideo.videoWidth <= 0 || recordVideo.videoHeight <= 0) return;
    const size = fitFrameSize(recordVideo.videoWidth, recordVideo.videoHeight);
    const canvas = doc.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(recordVideo, 0, 0, size.width, size.height);
    const blob = await blobFromCanvas(canvas);
    if (!blob) return;
    if (!canStoreFrame({ frameCount: frames.length, usedBytes, nextBytes: blob.size })) {
      full = true;
      return;
    }
    if (state.blockStartedAt != null && state.blockStartedAt !== lastSeenBlockStart) blockNumber += 1;
    frames.push({
      blob,
      width: size.width,
      height: size.height,
      capturedAt: now,
      focusElapsedMs: Math.max(0, state.durationMs - remainingMs(state, now)),
      blockNumber: Math.max(1, blockNumber),
    });
    usedBytes += blob.size;
    lastCaptureAt = now;
    lastSeenBlockStart = state.blockStartedAt;
    full = false;
  }

  async function encode(settings: Settings): Promise<void> {
    if (frames.length < 2) {
      error = {
        code: "TooFewFrames",
        title: "Not enough frames",
        body: "A timelapse needs at least two captured frames. Let a focus block run a bit longer, then save.",
      };
      return;
    }
    const chosen = preferredVideoMime((mime) => {
      try {
        return typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime);
      } catch {
        return false;
      }
    });
    if (!chosen || typeof MediaRecorder === "undefined") {
      error = {
        code: "NoRecorder",
        title: "Cannot encode video",
        body: "This Spotify build has no MediaRecorder support for webm or mp4. Frames are still in memory, but they cannot be saved as a video here.",
      };
      return;
    }
    const plan = planTimelapse({
      frameCount: frames.length,
      fps: settings.timelapseFps,
      targetDurationSec: settings.timelapseTargetSec,
    });
    const selected = plan.indices.map((index) => frames[index]).filter((frame): frame is StoredFrame => frame != null);
    const first = selected[0];
    if (!first) return;
    const canvas = doc.createElement("canvas");
    canvas.width = first.width;
    canvas.height = first.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    const canvasStream = canvas.captureStream(0);
    const recorder = new MediaRecorder(canvasStream, { mimeType: chosen.mimeType });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    const stopped = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error("MediaRecorder failed"));
    });
    recorder.start();
    const holdMs = Math.max(20, Math.round(1000 / plan.fps));
    for (const frame of selected) {
      const bitmap = await createImageBitmap(frame.blob);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      drawOverlay(
        context,
        overlayLines({
          showTime: settings.timelapseOverlayTime,
          showDate: settings.timelapseOverlayDate,
          showBlocks: settings.timelapseOverlayBlocks,
          focusElapsedMs: frame.focusElapsedMs,
          capturedAt: frame.capturedAt,
          blockNumber: frame.blockNumber,
        }),
        canvas.width,
        canvas.height,
      );
      const track = canvasStream.getVideoTracks()[0] as { requestFrame?: () => void } | undefined;
      track?.requestFrame?.();
      await wait(holdMs);
    }
    recorder.stop();
    await stopped;
    stopStream(canvasStream);
    ready = { blob: new Blob(chunks, { type: chosen.mimeType }), extension: chosen.extension };
    frames = [];
    usedBytes = 0;
    full = false;
    lastCaptureAt = null;
    lastSeenBlockStart = null;
    blockNumber = 0;
    error = null;
  }

  return {
    sync(state, settings, now) {
      enqueue(async () => {
        if (!cameraWanted({ enabled: settings.timelapseEnabled, phase: state.phase, status: state.status })) {
          if (mode === "record") releaseRecordOnly();
          return;
        }
        if (
          !shouldCaptureFrame({
            enabled: true,
            phase: state.phase,
            status: state.status,
            now,
            lastCaptureAt,
            blockStartedAt: state.blockStartedAt,
            lastSeenBlockStart,
            intervalMs: settings.timelapseIntervalSec * 1000,
          })
        ) {
          return;
        }
        if (full) return;
        const opened = await ensureRecordStream(now);
        if (!opened) return;
        await capture(state, now);
      });
    },
    finish(settings) {
      const run = chain.then(async () => {
        releaseRecordOnly();
        if (frames.length === 0) return;
        await encode(settings);
      });
      chain = run.catch((failure: unknown) => {
        console.error("[study-mode] timelapse encode failed", failure);
        error = {
          code: "EncodeFailed",
          title: "Could not build the video",
          body: "The frames are still in memory. Try Save timelapse again. The study timer is unaffected.",
        };
      });
      return chain;
    },
    async testCamera(video) {
      stopStream(stream);
      stream = null;
      mode = "idle";
      recordVideo.srcObject = null;
      const opened = await openCameraStream();
      if (!opened.ok) {
        error = opened.error;
        lastFailureAt = Date.now();
        return opened;
      }
      stream = opened.stream;
      mode = "preview";
      preview = video;
      video.srcObject = stream;
      video.muted = true;
      await video.play().catch(() => undefined);
      error = null;
      lastFailureAt = null;
      return { ok: true as const };
    },
    stopPreview() {
      if (mode !== "preview") {
        if (preview) preview.srcObject = null;
        preview = null;
        return;
      }
      release();
      preview = null;
    },
    async save(settings) {
      await this.finish(settings);
      if (!ready) {
        Spicetify?.showNotification?.(error?.body ?? "No timelapse video yet.");
        return;
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      downloadBlob(`study-mode-timelapse-${stamp}.${ready.extension}`, ready.blob);
    },
    status() {
      return {
        recording: mode === "record",
        frames: frames.length,
        full,
        ready: ready != null,
        error,
      };
    },
    isRecording: () => mode === "record",
  };

  function releaseRecordOnly(): void {
    if (mode === "preview") return;
    stopStream(stream);
    stream = null;
    recordVideo.srcObject = null;
    mode = "idle";
  }
}

function blobFromCanvas(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.72);
  });
}

function drawOverlay(context: CanvasRenderingContext2D, lines: string[], width: number, height: number): void {
  if (lines.length === 0) return;
  context.save();
  context.font = `${Math.max(14, Math.round(width / 28))}px sans-serif`;
  context.textBaseline = "bottom";
  context.fillStyle = "rgba(0, 0, 0, 0.45)";
  const lineHeight = Math.max(18, Math.round(width / 24));
  const boxHeight = lineHeight * lines.length + 16;
  context.fillRect(0, height - boxHeight, width, boxHeight);
  context.fillStyle = "#fff";
  lines.forEach((line, index) => {
    context.fillText(line, 12, height - 10 - (lines.length - 1 - index) * lineHeight);
  });
  context.restore();
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
