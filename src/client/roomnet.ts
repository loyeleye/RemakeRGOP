// Multiplayer for the shareable demo page, where there's no game server: one player's tab hosts
// the authoritative Room (the same one the servers and Practice run) and the others reach it
// through the page host's live "room" channel. Messages are JSON, cut into pieces that fit the
// channel's 4 KiB limit and put back together on the other side. Only the host's tab runs the
// clock, so the match lasts as long as the host keeps the page open.

import type { ClientMsg, ServerMsg } from "../engine/protocol.js";
import { Room } from "../server/room.js";

/* The parts of the page host's room capability this file uses. */
interface Msg {
  peer: string;
  isMe: boolean;
  sameTab: boolean;
  data?: unknown;
}
interface Peer {
  peer: string;
  isMe: boolean;
  sameTab: boolean;
  presence: Readonly<Record<string, unknown>>;
}
interface NamedRoom {
  emit(topic: string, data?: unknown): Promise<void>;
  on(topic: string, fn: (m: Msg) => void): () => void;
  presence(patch: Record<string, unknown>): Promise<void>;
  peers(): readonly Peer[];
  onPeers(fn: (c: { peers: readonly Peer[]; joined: readonly Peer[]; left: readonly Peer[] }) => void): () => void;
  leave(): Promise<void>;
}
interface RoomNs {
  join(name: string): Promise<NamedRoom>;
}

export interface NetLink {
  send(m: ClientMsg): void;
  close(): void;
}

/** Is this page running as a shared page with a live room channel (rather than on a game server)? */
export function onSharedPage() {
  return typeof (globalThis as { claude?: unknown }).claude === "object";
}

let ns: Promise<RoomNs | null> | null = null;
function roomNs(): Promise<RoomNs | null> {
  const c = (globalThis as { claude?: { use(n: string): Promise<unknown> } }).claude;
  if (!c) return Promise.resolve(null);
  ns ??= c.use("room").then((r) => (r as RoomNs | null) ?? null).catch(() => null);
  return ns;
}

const PIECE = 3400;
let seq = 0;

/** JSON with every non-ASCII character escaped, so a piece's length in characters is its size in bytes. */
function asciiJson(v: unknown) {
  return JSON.stringify(v).replace(/[\u0080-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

function sendPieces(r: NamedRoom, topic: string, head: Record<string, unknown>, json: string) {
  const id = (++seq).toString(36) + Math.random().toString(36).slice(2, 6);
  const n = Math.max(1, Math.ceil(json.length / PIECE));
  for (let i = 0; i < n; i++) r.emit(topic, { ...head, id, i, n, p: json.slice(i * PIECE, (i + 1) * PIECE) }).catch(() => {});
}

/** Puts pieces back together; returns the whole JSON once the last piece is in. */
function joiner() {
  const parts = new Map<string, { got: number; p: string[]; at: number }>();
  return (m: Msg): string | null => {
    const d = m.data as { id?: unknown; i?: unknown; n?: unknown; p?: unknown } | undefined;
    if (!d || typeof d.id !== "string" || typeof d.i !== "number" || typeof d.n !== "number" || typeof d.p !== "string") return null;
    if (d.n < 1 || d.n > 64 || d.i < 0 || d.i >= d.n) return null;
    if (d.n === 1) return d.p;
    const k = m.peer + "/" + d.id;
    let e = parts.get(k);
    if (!e) {
      e = { got: 0, p: new Array<string>(d.n), at: Date.now() };
      parts.set(k, e);
      // Forget pieces of messages that never finished (a dropped piece).
      for (const [key, v] of parts) if (Date.now() - v.at > 10000) parts.delete(key);
    }
    if (e.p[d.i] === undefined) e.got++;
    e.p[d.i] = d.p;
    if (e.got < d.n) return null;
    parts.delete(k);
    return e.p.join("");
  };
}

const roomName = (code: string) => "lanternfall-" + code.toLowerCase();

function myPeer(r: NamedRoom) {
  return r.peers().find((p) => p.sameTab)?.peer ?? null;
}

/**
 * Host a room in this tab. The host plays through a local connection, as Practice does; every
 * other player is a connection fed from the channel.
 */
export async function hostRoom(code: string, onServer: (m: ServerMsg) => void): Promise<NetLink | null> {
  const rns = await roomNs();
  if (!rns) return null;
  let r: NamedRoom;
  try {
    r = await rns.join(roomName(code));
  } catch {
    return null;
  }
  const game = new Room(code);
  const local = game.connect((m) => queueMicrotask(() => onServer(m)));
  r.presence({ lfHost: code }).catch(() => {});
  const conns = new Map<string, ReturnType<Room["connect"]>>();
  // Identical messages to several players (every tick) go out once, addressed to all of them.
  let pending = new Map<string, string[]>();
  let queued = false;
  const out = (peer: string, m: ServerMsg) => {
    const j = asciiJson(m);
    const to = pending.get(j);
    if (to) to.push(peer);
    else pending.set(j, [peer]);
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      const batch = pending;
      pending = new Map();
      for (const [json, peers] of batch) sendPieces(r, "s", { to: peers }, json);
    });
  };
  const join = joiner();
  const offC = r.on("c", (m) => {
    if (m.isMe) return;
    const d = m.data as { to?: unknown } | undefined;
    if (!d || d.to !== myPeer(r)) return;
    const whole = join(m);
    if (whole === null) return;
    let c = conns.get(m.peer);
    if (!c) {
      const peer = m.peer;
      c = game.connect((sm) => out(peer, sm));
      conns.set(peer, c);
    }
    c.message(whole);
  });
  const offP = r.onPeers((ch) => {
    for (const p of ch.left) {
      conns.get(p.peer)?.close();
      conns.delete(p.peer);
    }
  });
  return {
    send: (m) => local.message(JSON.stringify(m)),
    close: () => {
      offC();
      offP();
      for (const c of conns.values()) c.close();
      local.close();
      r.leave().catch(() => {});
    },
  };
}

/**
 * Join a room someone is hosting on this page. Resolves once the host is found, or null if
 * nobody is hosting that code within a few seconds.
 */
export async function joinRoom(code: string, onServer: (m: ServerMsg) => void, onHostGone: () => void): Promise<NetLink | null> {
  const rns = await roomNs();
  if (!rns) return null;
  let r: NamedRoom;
  try {
    r = await rns.join(roomName(code));
  } catch {
    return null;
  }
  const hostOf = (peers: readonly Peer[]) => peers.find((p) => !p.isMe && p.presence.lfHost === code)?.peer ?? null;
  let host = hostOf(r.peers());
  let closed = false;
  const found = await new Promise<boolean>((resolve) => {
    if (host) return resolve(true);
    const off = r.onPeers((ch) => {
      host = hostOf(ch.peers);
      if (host) {
        off();
        resolve(true);
      }
    });
    setTimeout(() => {
      off();
      resolve(!!host);
    }, 8000);
  });
  if (!found || !host) {
    r.leave().catch(() => {});
    return null;
  }
  const join = joiner();
  const offS = r.on("s", (m) => {
    if (m.peer !== host) return;
    const d = m.data as { to?: unknown } | undefined;
    const me = myPeer(r);
    if (!d || !Array.isArray(d.to) || !me || !d.to.includes(me)) return;
    const whole = join(m);
    if (whole === null) return;
    try {
      onServer(JSON.parse(whole) as ServerMsg);
    } catch {
      /* a garbled message: skip it */
    }
  });
  const offP = r.onPeers((ch) => {
    if (!closed && ch.left.some((p) => p.peer === host)) onHostGone();
  });
  return {
    send: (m) => sendPieces(r, "c", { to: host }, asciiJson(m)),
    close: () => {
      closed = true;
      offS();
      offP();
      r.leave().catch(() => {});
    },
  };
}
