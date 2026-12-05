import { describe, expect, it } from "vitest";
import { flattenPlaylists } from "./flatten.js";

describe("flattenPlaylists", () => {
  it("walks folders, keeps order, and drops duplicates", () => {
    const idA = "37i9dQZF1DWWQRwui0ExPn";
    const idB = "37i9dQZF1DX4sWSpwq3LiO";
    const tree = {
      type: "rootlist",
      items: [
        { type: "playlist", uri: `spotify:playlist:${idA}`, name: "Lo-fi" },
        {
          type: "folder",
          name: "Study",
          items: [
            { type: "playlist", uri: `spotify:user:ada:playlist:${idB}`, title: "Hype" },
            { type: "playlist", uri: `spotify:playlist:${idA}`, name: "Lo-fi again" },
          ],
        },
        { type: "album", uri: "spotify:album:1111111111111111111111", name: "Not a playlist" },
      ],
    };
    expect(flattenPlaylists(tree)).toEqual([
      { uri: `spotify:playlist:${idA}`, name: "Lo-fi" },
      { uri: `spotify:playlist:${idB}`, name: "Hype" },
    ]);
  });

  it("reads a bare array and metadata titles", () => {
    const id = "1234567890abcdefABCD";
    expect(
      flattenPlaylists([{ uri: `spotify:playlist:${id}`, metadata: { title: "Night" } }]),
    ).toEqual([{ uri: `spotify:playlist:${id}`, name: "Night" }]);
  });
});
