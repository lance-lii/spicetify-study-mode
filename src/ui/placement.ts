/**
 * One timer at a time.
 * Floating replaces the old lyrics pill. While the widget is up, the player-bar
 * cluster stays hidden. The focus screen replaces both. The cluster never floats
 * over the sidebar.
 */
export const TIMER_PLACEMENTS = ["player-bar", "floating"] as const;
export type TimerPlacement = (typeof TIMER_PLACEMENTS)[number];

export const FLOATING_SCOPES = ["lyrics", "window"] as const;
export type FloatingScope = (typeof FLOATING_SCOPES)[number];

export interface SurfaceInput {
  lyricsVisible: boolean;
  focusOpen: boolean;
  placement?: TimerPlacement;
  scope?: FloatingScope;
}

export function parseTimerPlacement(value: unknown): TimerPlacement {
  return value === "player-bar" ? "player-bar" : "floating";
}

export function parseFloatingScope(value: unknown): FloatingScope {
  return value === "window" ? "window" : "lyrics";
}

export function shouldShowCluster(input: SurfaceInput): boolean {
  if (input.focusOpen) return false;
  const placement = input.placement ?? "floating";
  const scope = input.scope ?? "lyrics";
  if (placement === "player-bar") return true;
  if (scope === "window") return false;
  return !input.lyricsVisible;
}

export function shouldShowWidget(input: SurfaceInput): boolean {
  if (input.focusOpen) return false;
  const placement = input.placement ?? "floating";
  const scope = input.scope ?? "lyrics";
  if (placement === "player-bar") return false;
  if (scope === "window") return true;
  return input.lyricsVisible;
}

export type ClusterPlacement = "hide" | "stay" | "attach";

export function clusterPlacement(input: {
  show: boolean;
  hostFound: boolean;
  alreadyInHost: boolean;
}): ClusterPlacement {
  if (!input.show || !input.hostFound) return "hide";
  if (input.alreadyInHost) return "stay";
  return "attach";
}

export interface BarCandidate {
  /** Stable id for tests. The DOM lookup maps this back to an element. */
  id: string;
  inPlayerBar: boolean;
  inSidebar: boolean;
  inLyrics: boolean;
  width: number;
  height: number;
  /** Prefer the right-hand control slot over the whole bar. */
  slot: boolean;
}

/** First usable slot inside the bottom player bar. Sidebar and lyrics nodes are rejected. */
export function choosePlayerBarCandidate(candidates: readonly BarCandidate[]): string | null {
  const usable = candidates.filter(
    (candidate) =>
      candidate.inPlayerBar &&
      !candidate.inSidebar &&
      !candidate.inLyrics &&
      candidate.width >= 40 &&
      candidate.height >= 24 &&
      candidate.height <= 220,
  );
  const slot = usable.find((candidate) => candidate.slot);
  return (slot ?? usable[0])?.id ?? null;
}
