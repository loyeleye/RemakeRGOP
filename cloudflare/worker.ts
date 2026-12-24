// Lanternfall on Cloudflare: static assets plus one Durable Object per room code.
// The object keeps its WebSockets open (no hibernation) so its 600 ms clock keeps running
// while anyone is connected.

import { Room, newRoomCode, normalizeCode } from "../src/server/room.js";

export interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/api/rooms" && req.method === "POST") {
      return Response.json({ code: newRoomCode() });
    }
    if (url.pathname === "/ws") {
      const code = normalizeCode(url.searchParams.get("room") ?? "");
      if (!code) return new Response("bad room code", { status: 400 });
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    }
    if (/^\/(reel|menu)\/[^/]+\.mp4$/.test(url.pathname)) return reelClip(req, env);
    // The full game's link (client/menus.ts): the same page, opened at /full. /full/ would load the page's
    // files from /full/…, so it redirects to /full.
    if (url.pathname === "/full/") return Response.redirect(new URL(`/full${url.search}`, url).toString(), 301);
    if (url.pathname === "/full") return env.ASSETS.fetch(new Request(new URL(`/${url.search}`, url), req));
    return env.ASSETS.fetch(req);
  },
};

/**
 * The splash's and the main menu's video clips, with byte ranges: Safari only plays a <video> whose server answers
 * a Range request with 206 Partial Content, and the assets binding isn't documented to. The
 * clips are a megabyte or two, so the whole file is read and sliced here.
 */
async function reelClip(req: Request, env: Env): Promise<Response> {
  const plain = new Request(req.url, { method: "GET" });
  const res = await env.ASSETS.fetch(plain);
  if (!res.ok) return res;
  const body = await res.arrayBuffer();
  const size = body.byteLength;
  const headers = new Headers(res.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Type", "video/mp4");
  headers.delete("Content-Length");
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("Range") ?? "");
  if (!m || (!m[1] && !m[2])) {
    headers.set("Content-Length", String(size));
    return new Response(req.method === "HEAD" ? null : body, { status: 200, headers });
  }
  // "bytes=a-b", "bytes=a-" or the last n bytes, "bytes=-n".
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(req.method === "HEAD" ? null : body.slice(start, end + 1), { status: 206, headers });
}

export class RoomObject implements DurableObject {
  private room: Room | null = null;

  constructor(private state: DurableObjectState) {}

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const code = normalizeCode(new URL(req.url).searchParams.get("room") ?? "") ?? "XXXX";
    this.room ??= new Room(code);
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    server.accept();
    const conn = this.room.connect((m) => {
      try {
        server.send(JSON.stringify(m));
      } catch {
        /* socket already closed */
      }
    });
    server.addEventListener("message", (e) => conn.message(typeof e.data === "string" ? e.data : ""));
    const close = () => conn.close();
    server.addEventListener("close", close);
    server.addEventListener("error", close);
    return new Response(null, { status: 101, webSocket: client });
  }
}
