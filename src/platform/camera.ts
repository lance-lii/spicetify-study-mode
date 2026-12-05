import { describeCameraError, detectCameraPlatform, type CameraFailure } from "../timelapse/errors.js";

export type CameraOpenResult = { ok: true; stream: MediaStream } | { ok: false; error: CameraFailure };

export async function openCameraStream(): Promise<CameraOpenResult> {
  const platform = detectCameraPlatform(typeof navigator === "undefined" ? "" : navigator.userAgent);
  const media = typeof navigator === "undefined" ? undefined : navigator.mediaDevices;
  if (!media?.getUserMedia) {
    return { ok: false, error: describeCameraError({ mediaDevicesMissing: true, platform }) };
  }
  try {
    const stream = await media.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 360 } },
    });
    return { ok: true, stream };
  } catch (error) {
    if (errorName(error) === "OverconstrainedError") {
      try {
        const stream = await media.getUserMedia({ audio: false, video: true });
        return { ok: true, stream };
      } catch (retry) {
        return { ok: false, error: describeCameraError({ name: errorName(retry), platform }) };
      }
    }
    return { ok: false, error: describeCameraError({ name: errorName(error), platform }) };
  }
}

export function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => {
    track.stop();
  });
}

function errorName(error: unknown): string {
  if (error && typeof error === "object" && "name" in error && typeof error.name === "string") return error.name;
  return "";
}
