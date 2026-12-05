const PLAYLIST_ID = "[A-Za-z0-9]{16,32}";

/**
 * Accept a Spotify playlist URI or open.spotify.com URL.
 * Empty input is valid and means "not set". Invalid input returns null.
 */
export function normalizePlaylistUri(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const uri = trimmed.match(new RegExp(`^spotify:(?:user:[^:]+:)?playlist:(${PLAYLIST_ID})$`));
  if (uri?.[1]) return `spotify:playlist:${uri[1]}`;
  const url = trimmed.match(
    new RegExp(`^https?://open\\.spotify\\.com/(?:embed/)?playlist/(${PLAYLIST_ID})(?:[/?#].*)?$`),
  );
  if (url?.[1]) return `spotify:playlist:${url[1]}`;
  return null;
}
