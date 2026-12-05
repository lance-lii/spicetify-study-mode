import { describe, expect, it } from "vitest";
import { choosePlayerBarCandidate, clusterPlacement, shouldShowCluster, shouldShowWidget } from "./placement.js";

describe("timer surfaces", () => {
  it("shows only the player-bar cluster when lyrics and the focus screen are closed", () => {
    expect(shouldShowCluster({ lyricsVisible: false, focusOpen: false })).toBe(true);
    expect(shouldShowWidget({ lyricsVisible: false, focusOpen: false })).toBe(false);
  });

  it("hides the player-bar cluster while the floating widget is on the lyrics view", () => {
    expect(shouldShowCluster({ lyricsVisible: true, focusOpen: false })).toBe(false);
    expect(shouldShowWidget({ lyricsVisible: true, focusOpen: false })).toBe(true);
  });

  it("shows the widget everywhere and hides the bar when that scope is chosen", () => {
    expect(shouldShowWidget({ lyricsVisible: false, focusOpen: false, placement: "floating", scope: "window" })).toBe(true);
    expect(shouldShowCluster({ lyricsVisible: false, focusOpen: false, placement: "floating", scope: "window" })).toBe(false);
  });

  it("keeps only the player bar when floating is turned off", () => {
    expect(shouldShowCluster({ lyricsVisible: true, focusOpen: false, placement: "player-bar", scope: "lyrics" })).toBe(true);
    expect(shouldShowWidget({ lyricsVisible: true, focusOpen: false, placement: "player-bar", scope: "window" })).toBe(false);
  });

  it("hides both timers while the focus screen is open", () => {
    expect(shouldShowCluster({ lyricsVisible: true, focusOpen: true })).toBe(false);
    expect(shouldShowWidget({ lyricsVisible: true, focusOpen: true, scope: "window" })).toBe(false);
    expect(shouldShowCluster({ lyricsVisible: false, focusOpen: true, placement: "player-bar" })).toBe(false);
  });

  it("never keeps a cluster that has no player-bar host", () => {
    expect(clusterPlacement({ show: true, hostFound: false, alreadyInHost: false })).toBe("hide");
    expect(clusterPlacement({ show: false, hostFound: true, alreadyInHost: true })).toBe("hide");
    expect(clusterPlacement({ show: true, hostFound: true, alreadyInHost: true })).toBe("stay");
    expect(clusterPlacement({ show: true, hostFound: true, alreadyInHost: false })).toBe("attach");
  });

  it("picks a control slot inside the player bar and skips the sidebar and lyrics", () => {
    expect(
      choosePlayerBarCandidate([
        { id: "sidebar", inPlayerBar: false, inSidebar: true, inLyrics: false, width: 280, height: 800, slot: false },
        { id: "lyrics", inPlayerBar: false, inSidebar: false, inLyrics: true, width: 800, height: 600, slot: false },
        { id: "bar", inPlayerBar: true, inSidebar: false, inLyrics: false, width: 900, height: 88, slot: false },
        { id: "right-slot", inPlayerBar: true, inSidebar: false, inLyrics: false, width: 180, height: 32, slot: true },
        { id: "tiny", inPlayerBar: true, inSidebar: false, inLyrics: false, width: 8, height: 8, slot: true },
      ]),
    ).toBe("right-slot");
  });

  it("returns null when every candidate is outside the player bar", () => {
    expect(
      choosePlayerBarCandidate([
        { id: "body", inPlayerBar: false, inSidebar: false, inLyrics: false, width: 1200, height: 800, slot: false },
      ]),
    ).toBeNull();
  });
});
