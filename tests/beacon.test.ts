// Part 3's beacon, a rough (server/beacon.ts; the gameplay thread's brief). The stand-in player is tests/beacon-bot.ts.
import { describe, expect, it } from "vitest";
import { BEACON } from "../src/engine/beacon.js";
import { storyShrines } from "../src/engine/maps.js";
import { BeaconRoom } from "../src/server/beacon.js";
import { standIn } from "./beacon-bot.js";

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

  it("the stand-in lights all six road posts with no loss, in under two and a half minutes", () => {
    const r = room();
    r.bot = standIn("push");
    for (let i = 0; i < 400 && !r.botView().posts.every(Boolean); i++) r.onTick();
    const v = r.botView();
    expect(v.posts.every(Boolean)).toBe(true);
    expect(v.losses).toEqual([]);
    expect(r.times["post-5"]! * 0.6).toBeLessThan(150);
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

  it("the stand-in brings it to steady with no losses, with a bait and a push, and goes home", () => {
    const r = room();
    // A player after steady and no more: the nearest lights first, and without the flare trick (the stand-in's flare play catches
    // lights on the plant's channel, a fault of its own).
    r.bot = standIn("push", 3, false, true);
    for (let i = 0; i < 1600 && !r.botView().end; i++) r.onTick();
    const v = r.botView();
    expect(v.level).toBe("steady");
    expect(v.losses).toEqual([]);
    expect(v.end).toBe(true);
    // 11.5 min at +0.1 a meal with no limit; 13.6 min at Ladi's small step (31 Dec), the ring coming round slower to its gaps.
    expect(r.times.steady! * 0.6).toBeLessThan(14 * 60);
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

  it("twelve lights sleep in the gathering", () => {
    expect(room().botView().sleeping.filter((s) => s.x > B.road.x1)).toHaveLength(12);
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
