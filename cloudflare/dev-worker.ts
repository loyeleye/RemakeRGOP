// The private dev demo, lanternfall-dev: the same game as the live site, built with `--dev` so it
// has the F1 / 🐞 bug-note window, behind a passcode, with notes kept in Workers KV.
// Deploy with `npm run cf:dev-deploy`. The passcode is the DEV_PASS secret (`wrangler secret put
// DEV_PASS -c wrangler.dev.jsonc`). Open the site once as /?key=<passcode> and a cookie keeps you in.

import live, { RoomObject, type Env as LiveEnv } from "./worker.js";
import { noteName } from "../src/client/devnote-name.js";

export { RoomObject };

interface Env extends LiveEnv {
  DEVNOTES: KVNamespace;
  DEV_PASS: string;
}

const COOKIE = "lf_dev";
const MAX_BYTES = 30 * 1024 * 1024;

async function token(pass: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`lanternfall-dev:${pass}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function cookieOf(req: Request, name: string): string | null {
  for (const part of (req.headers.get("Cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

const locked = () =>
  new Response(
    `<!doctype html><meta name="viewport" content="width=device-width"><title>Lanternfall dev</title>
<form style="font:16px system-ui;margin:20vh auto;max-width:20em;display:grid;gap:.6em">
<label>Passcode <input name="key" type="password" autofocus style="width:100%;font:inherit"></label>
<button style="font:inherit">Open</button></form>`,
    { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );

async function saveNote(req: Request, env: Env): Promise<Response> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES) return new Response("note too large", { status: 413 });
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (!note) return new Response("empty note", { status: 400 });
  const shot = typeof body.png === "string" ? body.png : null;
  delete body.png;
  const name = noteName(note);
  const record = { status: "new", note, screenshot: shot ? `shot:${name}` : null, ...body, savedAt: new Date().toISOString() };
  await env.DEVNOTES.put(`note:${name}`, JSON.stringify(record), { metadata: { status: "new", note: note.slice(0, 200) } });
  if (shot) await env.DEVNOTES.put(`shot:${name}`, shot);
  return Response.json({ name });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const want = await token(env.DEV_PASS);
    const key = url.searchParams.get("key");
    if (key !== null) {
      if ((await token(key)) !== want) return locked();
      url.searchParams.delete("key");
      return new Response(null, {
        status: 302,
        headers: {
          Location: url.pathname + url.search,
          "Set-Cookie": `${COOKIE}=${want}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }
    if (cookieOf(req, COOKIE) !== want) return locked();
    if (url.pathname === "/api/devnotes" && req.method === "POST") return saveNote(req, env);
    // This is the debug site, so the testing tools (?debug, client/menus.ts) are on unless ?nodebug asks otherwise.
    const page = url.pathname === "/" || url.pathname === "/full" || url.pathname === "/full/";
    if (page && req.method === "GET" && !url.searchParams.has("debug") && !url.searchParams.has("nodebug")) {
      url.searchParams.set("debug", "");
      return Response.redirect(url.toString(), 302);
    }
    return (live as ExportedHandler<LiveEnv>).fetch!(req as never, env, ctx) as Promise<Response>;
  },
};
