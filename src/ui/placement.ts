/**
 * One compact timer per surface.
 * The lyrics badge replaces the player-bar cluster while lyrics are open.
 * The focus screen replaces both. The cluster is never parked on document.body.
 */
export function shouldShowCluster(input: { lyricsVisible: boolean; focusOpen: boolean }): boolean {
  return !input.focusOpen && !input.lyricsVisible;
}

export function shouldShowLyricsBadge(input: { lyricsVisible: boolean; focusOpen: boolean }): boolean {
  return input.lyricsVisible && !input.focusOpen;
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
