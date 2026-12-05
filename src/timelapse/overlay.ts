export function overlayLines(input: {
  showTime: boolean;
  showDate: boolean;
  showBlocks: boolean;
  focusElapsedMs: number;
  capturedAt: number;
  blockNumber: number;
  timeZone?: string;
}): string[] {
  const lines: string[] = [];
  if (input.showTime) lines.push(formatElapsed(input.focusElapsedMs));
  if (input.showDate) lines.push(formatOverlayDate(input.capturedAt, input.timeZone ?? "UTC"));
  if (input.showBlocks) lines.push(`Block ${Math.max(1, Math.round(input.blockNumber))}`);
  return lines;
}

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) return `Focus ${hours}:${mm}:${ss}`;
  return `Focus ${mm}:${ss}`;
}

export function formatOverlayDate(epochMs: number, timeZone: string): string {
  const date = new Date(epochMs);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `${day} ${time}`;
}
