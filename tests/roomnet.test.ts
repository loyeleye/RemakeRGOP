import { describe, expect, it, vi } from "vitest";
import type { ServerMsg } from "../src/engine/protocol.js";

// A stand-in for the page host's room channel: every page that joins a name hears every emit to it.
function broker() {
  type L = { peer: string; topics: Map<string, ((m: unknown) => void)[]>; peersFns: ((c: unknown) => void)[]; presence: Record<string, unknown> };
  const rooms = new Map<string, L[]>();
  let n = 0;
  const page = () => {
    const peer = "p" + n++;
    return {
      use: async () => ({
        join: async (name: string) => {
          const list = rooms.get(name) ?? [];
          rooms.set(name, list);
          const me: L = { peer, topics: new Map(), peersFns: [], presence: {} };
          list.push(me);
          const view = (from: L) => list.map((o) => ({ peer: o.peer, isMe: o === from, sameTab: o === from, presence: o.presence }));
          const tell = () => list.forEach((o) => o.peersFns.forEach((f) => f({ peers: view(o), joined: [], left: [] })));
          setTimeout(tell, 0);
          return {
            emit: async (topic: string, data: unknown) => {
              expect(JSON.stringify(data).length).toBeLessThanOrEqual(4096);
              for (const o of list) for (const f of o.topics.get(topic) ?? []) setTimeout(() => f({ peer, isMe: o === me, sameTab: o === me, data }), 0);
            },
            on: (topic: string, f: (m: unknown) => void) => {
              me.topics.set(topic, [...(me.topics.get(topic) ?? []), f]);
              return () => {};
            },
            presence: async (p: Record<string, unknown>) => {
              Object.assign(me.presence, p);
              tell();
            },
            peers: () => view(me),
            onPeers: (f: (c: unknown) => void) => {
              me.peersFns.push(f);
              return () => (me.peersFns = me.peersFns.filter((x) => x !== f));
            },
            leave: async () => {},
          };
        },
      }),
    };
  };
  return page;
}

describe("shared-page multiplayer", () => {
  it("a guest joins a room hosted in another tab, and both see the round tick", async () => {
    const page = broker();
    const hostPage = page(), guestPage = page();
    vi.resetModules();
    (globalThis as Record<string, unknown>).claude = hostPage;
    const H = await import("../src/client/roomnet.js");
    const hostGot: ServerMsg[] = [];
    const host = (await H.hostRoom("ABCD", (m) => hostGot.push(m)))!;
    host.send({ t: "hello", name: "Host" });
    vi.resetModules();
    (globalThis as Record<string, unknown>).claude = guestPage;
    const G = await import("../src/client/roomnet.js");
    const guestGot: ServerMsg[] = [];
    const guest = (await G.joinRoom("ABCD", (m) => guestGot.push(m), () => {}))!;
    expect(guest).toBeTruthy();
    guest.send({ t: "hello", name: "Guëst" });
    await new Promise((r) => setTimeout(r, 50));
    expect(guestGot.some((m) => m.t === "welcome")).toBe(true);
    const lastRoom = [...guestGot].reverse().find((m) => m.t === "room") as Extract<ServerMsg, { t: "room" }>;
    expect(lastRoom.room.players.map((p) => p.name).sort()).toEqual(["Guëst", "Host"]);
    host.send({ t: "powerups", on: true });
    host.send({ t: "start" });
    await new Promise((r) => setTimeout(r, 1500));
    expect(guestGot.some((m) => m.t === "tick")).toBe(true);
    const tick = [...guestGot].reverse().find((m) => m.t === "tick") as Extract<ServerMsg, { t: "tick" }>;
    expect(tick.snap.power).toBeDefined();
    host.close();
    guest.close();
    delete (globalThis as Record<string, unknown>).claude;
  }, 10000);
});

import { Room } from "../src/server/room.js";
describe("shrine vote", () => {
  it("plays the shrine with the most votes; a tie goes to the host's vote", () => {
    // (Castle Rise, not the old Night Glade: a vote for a map that is off the lobby list no longer counts.)
    const r = new Room("VOTE", { every: () => () => {} });
    const got: ServerMsg[][] = [[], [], []];
    const conns = got.map((box) => r.connect((m) => box.push(m)));
    conns.forEach((c, i) => c.message(JSON.stringify({ t: "hello", name: "P" + i })));
    const shrine = () => ([...got[0]!].reverse().find((m) => m.t === "room") as Extract<ServerMsg, { t: "room" }>).room.shrine;
    conns[0]!.message(JSON.stringify({ t: "vote", shrine: "glacier-floe" }));
    conns[1]!.message(JSON.stringify({ t: "vote", shrine: "castle-keep" }));
    expect(shrine()).toBe("glacier-floe");
    conns[2]!.message(JSON.stringify({ t: "vote", shrine: "castle-keep" }));
    expect(shrine()).toBe("castle-keep");
    conns[2]!.message(JSON.stringify({ t: "vote", shrine: "not-a-shrine" }));
    expect(shrine()).toBe("castle-keep");
  });
});
