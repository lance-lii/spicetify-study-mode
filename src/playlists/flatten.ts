import { normalizePlaylistUri } from "./uri.js";

export interface PlaylistRef {
  uri: string;
  name: string;
}

/** Flatten a RootlistAPI tree, keeping playlist order and dropping folders and duplicates. */
export function flattenPlaylists(root: unknown): PlaylistRef[] {
  const playlists: PlaylistRef[] = [];
  const seen = new Set<string>();

  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const child of node) visit(child);
      return;
    }
    if (!node || typeof node !== "object") return;
    const record = node as Record<string, unknown>;
    if (isPlaylist(record)) {
      const uri = canonicalUri(record.uri);
      const name = playlistName(record);
      if (uri && !seen.has(uri)) {
        seen.add(uri);
        playlists.push({ uri, name });
      }
      return;
    }
    if (Array.isArray(record.items)) {
      for (const child of record.items) visit(child);
    }
  };

  visit(root);
  return playlists;
}

function isPlaylist(record: Record<string, unknown>): boolean {
  const type = typeof record.type === "string" ? record.type : "";
  if (type === "folder" || type === "playlist-folder") return false;
  if (type === "playlist" || type === "playlist-v2") return true;
  return typeof record.uri === "string" && record.uri.includes(":playlist:");
}

function canonicalUri(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = normalizePlaylistUri(value);
  if (!normalized) return null;
  return normalized;
}

function playlistName(record: Record<string, unknown>): string {
  if (typeof record.name === "string" && record.name.trim()) return record.name.trim();
  if (typeof record.title === "string" && record.title.trim()) return record.title.trim();
  const metadata = record.metadata;
  if (metadata && typeof metadata === "object") {
    const title = (metadata as Record<string, unknown>).title;
    if (typeof title === "string" && title.trim()) return title.trim();
  }
  return "Playlist";
}
