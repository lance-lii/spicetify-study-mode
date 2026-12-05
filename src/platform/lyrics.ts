import { parseSpotifyLyrics, spotifyTrackId, type LyricPage } from "../lyrics/page.js";

const MISSING: LyricPage = { sync: "none", lines: [], provider: "" };

/**
 * Spotify's own color-lyrics payload, through Spicetify's Cosmos client.
 * Spicy Lyrics keeps its parsed lines inside the extension, so they are not read here.
 */
export async function fetchSpotifyLyrics(uri: string): Promise<LyricPage> {
  const id = spotifyTrackId(uri);
  const cosmos = Spicetify?.CosmosAsync;
  if (!id || !cosmos?.get) return MISSING;
  const urls = [
    `https://spclient.wg.spotify.com/color-lyrics/v2/track/${id}?format=json&vocalRemoval=false&market=from_token`,
    `wg://lyrics/v1/track/${id}`,
  ];
  for (const url of urls) {
    try {
      const payload = await cosmos.get(url);
      const page = parseSpotifyLyrics(payload);
      if (page.sync !== "none") return page;
    } catch {
      /* Try the other Spotify lyrics route. */
    }
  }
  return MISSING;
}
