import { flattenPlaylists, type PlaylistRef } from "../playlists/flatten.js";

export async function fetchUserPlaylists(): Promise<PlaylistRef[]> {
  const getContents = Spicetify?.Platform?.RootlistAPI?.getContents;
  if (!getContents) return [];
  try {
    const root = await getContents();
    return flattenPlaylists(root);
  } catch (error) {
    console.error("[study-mode] could not list playlists", error);
    return [];
  }
}
