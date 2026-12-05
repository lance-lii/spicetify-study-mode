export type CameraPlatform = "mac" | "windows" | "linux" | "other";

export interface CameraFailure {
  title: string;
  body: string;
  /** DOMException name when the browser provided one. */
  code: string;
}

export function detectCameraPlatform(userAgent: string): CameraPlatform {
  if (/Mac OS X|Macintosh/i.test(userAgent)) return "mac";
  if (/Windows/i.test(userAgent)) return "windows";
  if (/Linux/i.test(userAgent)) return "linux";
  return "other";
}

export function describeCameraError(input: {
  mediaDevicesMissing?: boolean;
  name?: string;
  platform?: CameraPlatform;
}): CameraFailure {
  const platform = input.platform ?? "other";
  if (input.mediaDevicesMissing) {
    return {
      code: "Unavailable",
      title: "Camera API unavailable",
      body: "This Spotify window does not expose navigator.mediaDevices.getUserMedia, so a timelapse cannot start. The study timer is unaffected.",
    };
  }
  const name = input.name ?? "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return { code: name, title: "Camera blocked", body: deniedMessage(platform) };
    case "NotFoundError":
    case "DevicesNotFoundError":
      return {
        code: name,
        title: "No camera found",
        body: "No camera is connected or enabled. Plug one in, or leave the timelapse off. The study timer is unaffected.",
      };
    case "NotReadableError":
    case "TrackStartError":
      return {
        code: name,
        title: "Camera is busy",
        body: "Another app is using the camera, so Spotify could not open it. Close that app and try Test camera again. The study timer is unaffected.",
      };
    case "OverconstrainedError":
      return {
        code: name,
        title: "Camera mode rejected",
        body: "The camera refused the requested resolution. Try Test camera again. The study timer is unaffected.",
      };
    case "SecurityError":
      return {
        code: name,
        title: "Camera blocked by Spotify",
        body: "Spotify's embedded browser refused camera access before a device could open. The study timer is unaffected.",
      };
    case "AbortError":
      return {
        code: name,
        title: "Camera request cancelled",
        body: "The camera request was cancelled before it finished. Try Test camera again. The study timer is unaffected.",
      };
    default:
      return {
        code: name || "Unknown",
        title: "Camera failed",
        body: name
          ? `The camera failed (${name}). The study timer is unaffected.`
          : "The camera failed. The study timer is unaffected.",
      };
  }
}

export function timelapseStatusText(input: {
  enabled: boolean;
  recording: boolean;
  frames: number;
  full: boolean;
  ready: boolean;
  errorTitle: string | null;
}): string {
  if (!input.enabled) {
    return input.ready
      ? "Timelapse is off. A video is ready to save."
      : "Timelapse is off. The camera stays closed.";
  }
  if (input.errorTitle) return input.errorTitle;
  if (input.full) return `Frame buffer is full (${input.frames} frames). Save the timelapse to record more.`;
  if (input.recording) return `Recording · ${input.frames} frame${input.frames === 1 ? "" : "s"}`;
  if (input.frames > 0) return `Camera closed · ${input.frames} frame${input.frames === 1 ? "" : "s"} kept for this session`;
  if (input.ready) return "A timelapse video is ready to save.";
  return "Camera closed. It opens only while a focus block is running.";
}

function deniedMessage(platform: CameraPlatform): string {
  if (platform === "mac") {
    return "macOS denied the camera (NotAllowedError). Open System Settings → Privacy & Security → Camera. If Spotify is listed, turn it on and click Test camera again. If Spotify is not listed, this Spotify build is not allowed to ask: macOS only shows that switch for apps signed with the camera entitlement (com.apple.security.device.camera), and a Spicetify extension cannot add it. Leave the timelapse off. Do not re-sign Spotify to force the entitlement; that breaks its signature and updates. The study timer keeps running.";
  }
  if (platform === "windows") {
    return "Windows denied the camera (NotAllowedError). Open Settings → Privacy & security → Camera, allow desktop apps, and allow Spotify. Then click Test camera again. The study timer keeps running.";
  }
  if (platform === "linux") {
    return "The camera permission was denied (NotAllowedError). If a portal prompt appears, allow Spotify. Otherwise check the desktop camera permission for the Spotify process. The study timer keeps running.";
  }
  return "The camera permission was denied (NotAllowedError). Allow Spotify in the system camera settings, then try Test camera again. The study timer keeps running.";
}
