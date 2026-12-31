// Part 3's beacon, a rough (server/beacon.ts; the gameplay thread's brief). The stand-in player is tests/beacon-bot.ts.
import { describe, expect, it } from "vitest";
import { BEACON, MOUTH } from "../src/engine/beacon.js";
import { storyShrines } from "../src/engine/maps.js";
import { BeaconRoom } from "../src/server/beacon.js";
import { spotStandIn, standIn } from "./beacon-bot.js";

const B = BEACON;
const P = { x: B.post[0], y: B.post[1] };

function room(seed = 3) {
  const r = new BeaconRoom({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
}
/** The room's insides, for setting a scene up. */
const inner = (r: BeaconRoom) => r as unknown as {
  game: { tick: number; wisps: { id: number; pos: { x: number; y: number }; prev: { x: number; y: number }; target: unknown; holder: unknown }[]; away: Map<number, number> };
  sleeping: Map<number, { x: number; y: number }>;
  put(p: readonly [number, number]): void;
  push(id: number): void;
  shard: boolean;
};
/** Wake a sleeping light where it lies, and set it at a tile. */
function lightAt(r: BeaconRoom, x: number, y: number) {
  const q = inner(r), [id] = [...q.sleeping.keys()].filter((k) => q.sleeping.get(k)!.x > B.road.x1);
  q.sleeping.delete(id!);
  q.game.away.delete(id!);
  const w = q.game.wisps[id!]!;
  w.pos = w.prev = { x, y };
  (w.target = null), (w.holder = null);
  return id!;
}

describe("the beacon (rough)", () => {
  it("is a board of its own with no brazier, him at the city's edge", () => {
    const sh = storyShrines().find((s) => s.id === B.shrine)!;
    expect(sh).toBeTruthy();
    expect(sh.board.width).toBe(B.w);
    const r = room();
    expect(r.botView().rook).toEqual({ x: B.start[0], y: B.start[1] });
    expect(r.botView().posts.every((l) => !l)).toBe(true);
  });

  it("the stand-in lights all six road posts with no loss, in under three and a half minutes, a stepping stone set in each gap", () => {
    const r = room();
    const bot = standIn("push");
    r.bot = bot;
    for (let i = 0; i < 600 && !bot.roadDone(r.botView()); i++) r.onTick();
    const v = r.botView();
    expect(v.posts.every(Boolean)).toBe(true);
    expect(bot.roadDone(v)).toBe(true);
    expect(v.losses).toEqual([]);
    expect(r.times["post-5"]! * 0.6).toBeLessThan(210);
  });

  it("the lantern rule (Ladi, 31 Dec, \"Real light, and always seen\"), proof 1: the old play, the lantern open as his warmth the whole road, has its light drunk before the road is lit", () => {
    const r = room();
    r.bot = standIn("push", 3, false, true, { oldRoad: true });
    for (let i = 0; i < 600 && !r.botView().posts.every(Boolean); i++) r.onTick();
    expect(r.sapped).toBeGreaterThanOrEqual(1);
    expect(r.times.sapped!).toBeLessThan(r.times["post-5"] ?? Infinity);
    expect(r.times["seen-full"]! * 0.6).toBeLessThan(31);
    console.log(`[beacon] the old play: meter full at ${(r.times["seen-full"]! * 0.6).toFixed(0)} s, light drunk at ${(r.times.sapped! * 0.6).toFixed(0)} s, lost ${r.botView().losses.join(", ") || "none"}`);
  });

  it("the lantern rule, proofs 2 and 3: the trade on the road still finishes at three speeds, the lantern open briefly and no dark stretch over 5 s", () => {
    const rows: string[] = [];
    for (const lag of [0, 2, 3]) {
      const r = room(), bot = spotStandIn(3, 0, -1, { lag });
      let road = 0, gather = 0;
      r.bot = (v) => {
        const a = bot(v);
        if (v.shard) v.rook.x <= B.road.x1 ? road++ : gather++;
        return a;
      };
      let t = 0;
      for (; t < 6000 && !r.botView().end; t++) r.onTick();
      const v = r.botView();
      expect(v.end).toBe(true);
      expect(r.darkMost * 0.6).toBeLessThanOrEqual(5);
      if (lag === 0) expect(v.losses).toEqual([]);
      rows.push(`lag ${lag}: ${((t * 0.6) / 60).toFixed(1)} min; lantern open ${(road * 0.6).toFixed(0)} s on the road, ${(gather * 0.6).toFixed(0)} s in the gathering; meter ${Math.round(v.seen * 100)}%; longest dark ${(r.darkMost * 0.6).toFixed(1)} s; lost ${v.losses.join(", ") || "none"}`);
    }
    console.log("[beacon] lantern rule\n  " + rows.join("\n  "));
  });

  it("the lantern rule, proof 4: on the road the meter shows all the way, something is seen coming before it comes, and one turns and holds its gaze before it drinks the light; he isn't sent back by it", () => {
    const r = room();
    r.bot = () => ({ shard: true });
    let shown = true, tellAt = -1, outAt = -1, gaze = -1;
    for (let t = 0; t < 400 && !r.sapped; t++) {
      r.onTick();
      const b = r.storyView().beacon!, herd = (r.storyView().dusk!.herd ?? []).filter((h) => h.slot >= B.hungry.count + B.full.length);
      if (typeof b.attention !== "number") shown = false;
      if (b.coming && tellAt < 0) tellAt = t;
      if (b.coming?.out && outAt < 0) outAt = t;
      if (herd.some((h) => h.gaze) && gaze < 0) gaze = t;
    }
    expect(shown).toBe(true);
    expect(r.sapped).toBe(1);
    expect(outAt - tellAt).toBeGreaterThanOrEqual(4);
    expect(gaze).toBeGreaterThanOrEqual(0);
    const v = r.botView();
    expect(v.losses).toEqual([]);
    expect(v.shard).toBe(false);
    r.bot = () => ({ shard: true });
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.botView().shard).toBe(false);
    expect(r.storyView().beacon!.shard.sapped).toBeGreaterThanOrEqual(0);
    // The cold does the rest: out of warmth (stood out in the dark), back at the last lit post (the city's edge here), his light his
    // again and the meter empty.
    const inner2 = r as unknown as { put(p: readonly [number, number]): void; darkness(p: { x: number; y: number }): number };
    let dark: [number, number] = [0, 0];
    for (let x = 20; x < B.road.x1 && !dark[0]; x++) for (let y = B.road.mid - 4; y <= B.road.mid + 4 && !dark[0]; y++) if (inner2.darkness({ x, y }) > 3 && Math.hypot(x - v.rook.x, y - v.rook.y) > 8) dark = [x, y];
    inner2.put(dark);
    r.bot = () => null;
    for (let i = 0; i < 300 && !r.botView().losses.length; i++) r.onTick();
    expect(r.botView().losses).toEqual(["cold"]);
    for (let i = 0; i < 40 && r.botView().lost; i++) r.onTick();
    const w = r.botView();
    expect(w.sapped).toBe(false);
    expect(w.seen).toBe(0);
    expect(w.herd).toEqual([]);
    r.bot = () => ({ shard: true });
    r.onTick();
    expect(r.botView().shard).toBe(true);
  });

  it("drunk on the road and into the gathering, where the cold can't reach him: his light comes back at its fire, not on its edge", () => {
    const r = room(), q = r as unknown as { put(p: readonly [number, number]): void; glow: number };
    r.bot = () => ({ shard: true });
    for (let t = 0; t < 400 && !r.sapped; t++) r.onTick();
    expect(r.sapped).toBe(1);
    r.bot = () => null;
    q.put([B.road.x1 + 2, B.post[1]]);
    for (let t = 0; t < 3; t++) r.onTick();
    expect(r.botView().sapped).toBe(true);
    q.put([Math.round(B.post[0] - q.glow + 1), B.post[1]]);
    r.onTick();
    expect(r.botView().sapped).toBe(false);
    expect(r.botView().seen).toBe(0);
    console.log(`[beacon] drunk: back at the fire, ${(B.post[0] - q.glow - B.road.x1).toFixed(0)} tiles in from the gathering's edge at its starting glow`);
  });

  it("light snuffs the road's nightshades: none steps onto lit ground, and one on him is gone the moment he steps onto a woken light's ground", () => {
    const r = room(), q = r as unknown as { put(p: readonly [number, number]): void; shades: { x: number; y: number; on: boolean; gone: number }[] };
    // Wake the second road light where it lies.
    const inside = r as unknown as { sleeping: Map<number, { x: number; y: number }>; game: { away: Map<number, number> } };
    inside.game.away.delete(1);
    inside.sleeping.delete(1);
    const l = r.botView().lights.find((x) => x.id === 1)!;
    // Out in the dark, a little off the light, with the lantern shut, and a shade holding on to him.
    q.put([Math.round(l.x) + B.glow + 3, Math.round(l.y)]);
    r.bot = () => null;
    const me = r.botView().rook, s0 = q.shades.find((x) => x.gone < 0)!;
    Object.assign(s0, { x: me.x + 0.8, y: me.y, on: true });
    r.onTick();
    expect(r.botView().shades.some((s) => s.on)).toBe(true);
    // None of them stands on the light's ground, however long they hunt round it.
    const warm = r as unknown as { warmth: number };
    for (let i = 0; i < 6; i++) {
      warm.warmth = 1;
      r.onTick();
      for (const s of q.shades.filter((x) => x.gone < 0)) expect(Math.hypot(s.x - l.x, s.y - l.y)).toBeGreaterThan(B.glow - 0.5);
    }
    expect(r.botView().lost).toBe(null);
    // He steps onto the light's ground: the one on him is gone that tick.
    q.put([Math.round(l.x) + 1, Math.round(l.y)]);
    r.onTick();
    expect(r.botView().shades.some((s) => s.on)).toBe(false);
  });

  it("the ring can't be crossed by a push with no bait: one of them gets to it first, at every angle", () => {
    let eaten = 0, fed = 0;
    for (let k = 0; k < 8; k++) {
      const r = room(), q = inner(r);
      r.debug("road");
      const a = (k / 8) * 2 * Math.PI, d = r.botView().ringR + 7;
      const lx = Math.round(P.x + Math.cos(a) * d), ly = Math.round(P.y + Math.sin(a) * d);
      const id = lightAt(r, lx, ly);
      q.put([Math.round(P.x + Math.cos(a) * (d + 1.5)), Math.round(P.y + Math.sin(a) * (d + 1.5))]);
      q.push(id);
      for (let i = 0; i < 30; i++) r.onTick();
      if (r.times.eaten !== undefined) eaten++;
      if (r.botView().feeds > 0) fed++;
    }
    expect(fed).toBe(0);
    expect(eaten).toBe(8);
  });

  it("walking into their path knocks him back to the edge, and leaves his light where it was", () => {
    const r = room(), q = inner(r);
    r.debug("road");
    const v0 = r.botView(), d = v0.ringR + B.hungry.body + 4;
    lightAt(r, P.x - Math.round(d), P.y);
    q.put([P.x - Math.round(d) - 1, P.y]);
    const lights = r.botView().lights.length;
    r.bot = () => ({ to: { x: P.x - Math.round(v0.ringR), y: P.y }, shard: false });
    for (let i = 0; i < 40 && !r.botView().lost; i++) r.onTick();
    expect(r.botView().lost).toBe("knocked");
    expect(r.times.eaten).toBeUndefined();
    expect(r.botView().lights.length).toBe(lights);
  });

  it("a hungry one his beam falls on turns before its gaze can catch him (never at once)", () => {
    const r = room();
    r.debug("road");
    const H = B.hungry;
    // Stand off the ring's west side facing in, and open the shard.
    inner(r).put([Math.round(P.x - r.botView().ringR - 9), P.y]);
    r.bot = (v) => (v.tick < 3 ? { to: { x: P.x, y: P.y }, shard: false } : { shard: true });
    let firstEye = -1, caught = -1;
    for (let i = 0; i < 200 && caught < 0; i++) {
      r.onTick();
      const v = r.botView();
      if (firstEye < 0 && v.hungry.some((h) => h.eye > 0)) firstEye = v.tick;
      if (v.lost === "caught") caught = v.tick;
      if (v.lost && v.lost !== "caught") break;
    }
    expect(r.times.broke).toBeDefined();
    if (caught >= 0) expect(caught - firstEye).toBeGreaterThanOrEqual(H.eye.ticks);
  });

  it("one spot, two lights: from ten starts the stand-in comes to steady within a minute of itself, no bait wasted, no loss", () => {
    // The gameplay thread (31 Dec): two side by side just outside the drawn line; the first pushed in at a slant draws the nearest
    // one off the ring; the second pushed straight through. Starts 0 to 27 s late, so the ring is somewhere else each time.
    const steady: number[] = [], rows: string[] = [];
    for (let k = 0; k < 10; k++) {
      const r = room(), bot = spotStandIn(3, Math.round((k * 3) / 0.6));
      r.bot = bot;
      for (let i = 0; i < 4000 && !r.botView().end; i++) r.onTick();
      const v = r.botView();
      expect(v.end).toBe(true);
      expect(v.losses).toEqual([]);
      // Each payload fed the fire, and no bait went without a payload after it.
      expect(v.feeds).toBe(bot.pushes);
      expect(bot.baits).toBe(bot.pushes);
      steady.push(r.times.steady! * 0.6 - k * 3);
      rows.push(`+${k * 3}s: steady ${(steady.at(-1)! / 60).toFixed(1)} min, ${bot.baits} baits, ${r.eats} eaten`);
    }
    expect(Math.max(...steady) - Math.min(...steady)).toBeLessThan(60);
    console.log("[beacon] one spot, two lights\n  " + rows.join("\n  "));
  });

  it("a push off the beacon's line goes a few tiles and stops; on it, all the way in", () => {
    const r = room(), q = inner(r);
    r.debug("road");
    const id = lightAt(r, 100, 40);
    q.put([99, 39]);
    // From the north-west, so it goes south-east, well off the post's line.
    q.push(id);
    for (let i = 0; i < 10; i++) r.onTick();
    const l = r.botView().lights.find((w) => w.id === id)!;
    expect(l.flying).toBe(false);
    expect(Math.hypot(l.x - 100, l.y - 40)).toBeLessThanOrEqual(B.push.slant + 0.8);
    expect(Math.hypot(l.x - 100, l.y - 40)).toBeGreaterThanOrEqual(B.push.slant - 1.5);
  });

  it("out of the gathering and back down the road past its last post, its lights are all back asleep, the fire as it was", () => {
    const r = room(), q = inner(r);
    r.debug("road");
    // Some woken, one fed in.
    lightAt(r, P.x - 1, P.y);
    lightAt(r, 130, 50);
    q.put([B.road.x1 + 4, B.road.mid]);
    for (let i = 0; i < 3; i++) r.onTick();
    const glow = r.botView().glow;
    expect(r.botView().sleeping.filter((s) => s.x > B.road.x1).length).toBeLessThan(13);
    q.put([B.posts.at(-1)![0] - 1, B.road.mid]);
    r.onTick();
    expect(r.botView().sleeping.filter((s) => s.x > B.road.x1)).toHaveLength(13);
    expect(r.botView().glow).toBe(glow);
    expect(r.restocks).toBe(1);
  });

  it("one that has eaten shows its way back to the ring", () => {
    const r = room(), q = inner(r);
    r.debug("road");
    q.put([B.road.x1 + 4, 10]);
    const h = r.botView().hungry[0]!;
    // A light at its side: it eats, and walks back.
    lightAt(r, Math.round(h.x + (h.x - P.x) / 2), Math.round(h.y + (h.y - P.y) / 2));
    let way: { x0: number; y0: number; x1: number; y1: number } | undefined;
    for (let i = 0; i < 20 && !way; i++) (r.onTick(), (way = r.storyView().beacon!.hungry.find((x) => x.back)?.back));
    expect(way).toBeDefined();
    expect(Math.hypot(way!.x1 - P.x, way!.y1 - P.y)).toBeCloseTo(r.botView().ringR, 1);
  });

  it("the fire never burns down: it is as it was a minute later", () => {
    const r = room();
    r.debug("road");
    const g0 = r.botView().glow;
    for (let i = 0; i < 100; i++) r.onTick();
    expect(r.botView().glow).toBe(g0);
    expect(g0).toBe(B.fire.start);
  });

  it("while the fire flares the ring stays put, and the line's next place is shown; it moves when the flare ends", () => {
    const r = room(), q = inner(r);
    r.debug("road");
    const r0 = r.botView().ringR;
    // A light set down at the post's foot is banked at once.
    lightAt(r, P.x - 1, P.y);
    void q;
    let fed = -1;
    for (let i = 0; i < 40 && fed < 0; i++) (r.onTick(), r.botView().feeds > 0 && (fed = r.botView().tick));
    expect(fed).toBeGreaterThan(0);
    const v = r.botView();
    expect(v.flare).toBe(true);
    expect(v.ringR).toBe(r0);
    expect(v.ringNext).toBe(r0 + B.fire.feed);
    expect(r.storyView().beacon!.ring.next).toBe(r0 + B.fire.feed);
    for (let i = 0; i < 40 && r.botView().flare; i++) r.onTick();
    expect(r.botView().ringR).toBe(r0 + B.fire.feed);
    expect(r.storyView().beacon!.ring.next).toBeUndefined();
  });

  it("thirteen lights sleep in the gathering, two of them together at the mouth just outside the drawn line, on a line to the post", () => {
    const v = room().botView();
    expect(v.sleeping.filter((s) => s.x > B.road.x1)).toHaveLength(13);
    const line = v.ringR + B.hungry.smell;
    for (const [x, y] of MOUTH) {
      expect(v.sleeping.some((s) => s.x === x && s.y === y)).toBe(true);
      expect(Math.hypot(x - P.x, y - P.y)).toBeGreaterThan(line + 0.5);
      expect(Math.hypot(x - P.x, y - P.y)).toBeLessThan(line + 3);
    }
  });

  it("no cold on the gathering's ground", () => {
    const r = room();
    r.debug("road");
    inner(r).put([B.road.x1 + 6, 10]);
    for (let i = 0; i < 60; i++) r.onTick();
    expect(r.botView().warmth).toBe(1);
    expect(r.botView().losses).toEqual([]);
  });
  it("each meal adds 0.05 to a hungry one's paces, never past 0.95 (Ladi, 31 Dec: small step, limited)", () => {
    const r = room();
    const q = r as unknown as { sp(h: { meals: number }, base: number): number };
    expect(q.sp({ meals: 0 }, B.hungry.pace)).toBe(B.hungry.pace);
    expect(q.sp({ meals: 2 }, B.hungry.pace)).toBeCloseTo(B.hungry.pace + 0.1);
    expect(q.sp({ meals: 3 }, B.hungry.fast)).toBe(0.95);
    expect(q.sp({ meals: 20 }, B.hungry.pace)).toBe(0.95);
  });
});
