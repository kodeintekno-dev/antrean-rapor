export type YtRef = { kind: "video" | "playlist"; id: string };

const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"]);
const VIDEO_ID = /^[\w-]{11}$/;
const LIST_ID = /^[\w-]{10,}$/;

export function parseYoutube(input: string): YtRef | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (!HOSTS.has(u.hostname)) return null;

  const list = u.searchParams.get("list");
  if (list && LIST_ID.test(list)) return { kind: "playlist", id: list };

  let id: string | null = null;
  if (u.hostname === "youtu.be") {
    id = u.pathname.split("/")[1] ?? null;
  } else if (u.pathname === "/watch") {
    id = u.searchParams.get("v");
  } else {
    const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
    id = m?.[1] ?? null;
  }
  return id && VIDEO_ID.test(id) ? { kind: "video", id } : null;
}
