import type { LyricPage } from "./page.js";

export type LyricStatus = "idle" | "loading" | "ready" | "missing" | "error";

const NONE: LyricPage = { sync: "none", lines: [], provider: "" };

export interface LyricLoader {
  status(): LyricStatus;
  page(): LyricPage;
  uri(): string;
  ensure(uri: string): void;
}

/** One in-flight request per track. Hidden callers should not call ensure. */
export function createLyricLoader(load: (uri: string) => Promise<LyricPage>): LyricLoader {
  let uri = "";
  let page = NONE;
  let status: LyricStatus = "idle";

  return {
    status: () => status,
    page: () => page,
    uri: () => uri,
    ensure(next) {
      const requested = next.trim();
      if (!requested) {
        uri = "";
        page = NONE;
        status = "missing";
        return;
      }
      if (requested === uri && (status === "loading" || status === "ready" || status === "missing")) return;
      uri = requested;
      page = NONE;
      status = "loading";
      void load(requested)
        .then((loaded) => {
          if (uri !== requested) return;
          page = loaded;
          status = loaded.sync === "none" ? "missing" : "ready";
        })
        .catch(() => {
          if (uri !== requested) return;
          page = NONE;
          status = "error";
        });
    },
  };
}
