import { describe, expect, it } from "vitest";
import { describeCameraError, timelapseStatusText } from "./errors.js";

describe("camera errors", () => {
  it("explains a missing mediaDevices API without blaming the timer", () => {
    const error = describeCameraError({ mediaDevicesMissing: true });
    expect(error.title).toBe("Camera API unavailable");
    expect(error.body).toContain("getUserMedia");
    expect(error.body).toContain("unaffected");
  });

  it("gives macOS-specific guidance for NotAllowedError", () => {
    const error = describeCameraError({ name: "NotAllowedError", platform: "mac" });
    expect(error.code).toBe("NotAllowedError");
    expect(error.body).toContain("Privacy & Security → Camera");
    expect(error.body).toContain("com.apple.security.device.camera");
    expect(error.body).toContain("not listed");
    expect(error.body).toContain("Do not re-sign Spotify");
  });

  it("names NotFoundError and a busy camera", () => {
    expect(describeCameraError({ name: "NotFoundError" }).title).toBe("No camera found");
    expect(describeCameraError({ name: "NotReadableError" }).title).toBe("Camera is busy");
  });
});

describe("timelapse status text", () => {
  it("describes recording, a closed camera, and a full buffer", () => {
    expect(
      timelapseStatusText({ enabled: false, recording: false, frames: 0, full: false, ready: false, errorTitle: null }),
    ).toContain("off");
    expect(
      timelapseStatusText({ enabled: true, recording: true, frames: 3, full: false, ready: false, errorTitle: null }),
    ).toBe("Recording · 3 frames");
    expect(
      timelapseStatusText({ enabled: true, recording: false, frames: 720, full: true, ready: false, errorTitle: null }),
    ).toContain("full");
    expect(
      timelapseStatusText({
        enabled: true,
        recording: false,
        frames: 0,
        full: false,
        ready: false,
        errorTitle: "Camera blocked",
      }),
    ).toBe("Camera blocked");
  });
});
