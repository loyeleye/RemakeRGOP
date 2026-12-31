import { ROADWALK } from "../src/engine/roadwalk.js";
import { describe, expect, it } from "vitest";
import { TICK_MS } from "../src/engine/game.js";
import { shrineById } from "../src/engine/maps.js";
import { PICKERS as P, PICKER_FINDS, PICKER_LIGHTS, PICKERS_ROWS, pickersOpen } from "../src/engine/pickers.js";
import { PickersRoom, type PickersAct, type PickersBotView } from "../src/server/pickers.js";
import { pickersStandIn } from "./pickers-bot.js";

const W = P.w, H = P.h;
const T = (s: number) => Math.round((s * 1000) / TICK_MS);
const room = (seed = 1) => {
  const r = new PickersRoom({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};
const finish = (r: PickersRoom, most = 5000) => {
  const s = pickersStandIn();
  r.bot = s.bot;
  let t = 0;
  for (; t < most && !r.botView().end; t++) r.onTick();
  return { ...s, t };
};
/** Random play: wandering, pulling any light, the lantern open and shut. */
const wander = (seed: number) => {
  let s = seed * 7919, to: { x: number; y: number } | null = null, until = 0;
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  return (v: PickersBotView): PickersAct => {
    if (v.tick >= until || !to) {
      until = v.tick + 10 + Math.floor(rnd() * 30);
      do to = { x: 30 + Math.floor(rnd() * 70), y: 1 + Math.floor(rnd() * 38) };
      while (!pickersOpen(to.x, to.y));
    }
    const k = rnd();
    if (k < 0.15 && v.lights.length) return { pull: v.lights[Math.floor(rnd() * v.lights.length)]!.id, lantern: true };
    if (k < 0.2) return { lantern: rnd() < 0.5 };
    return { to, lantern: rnd() < 0.9 };
  };
};
/** Steps over open ground from the lit ground (the quarter and the lamp's circle, and any extra circles), 8-way, no corner cutting. */
const darkSteps = (extra: (readonly [number, number])[]) => {
  const d = new Float32Array(W * H).fill(1e9), q: number[] = [];
  const lit = (x: number, y: number) =>
    (x <= P.quarter && y >= P.q0 && y <= P.q1) || Math.hypot(x - P.lamp.at[0], y - P.lamp.at[1]) <= P.lamp.r || extra.some(([cx, cy]) => Math.hypot(x - cx, y - cy) <= P.light.r);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (pickersOpen(x, y) && lit(x, y)) (d[y * W + x] = 0), q.push(y * W + x);
  for (let k = 0; k < q.length; k++) {
    const i = q[k]!, x = i % W, y = (i - x) / W;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || !pickersOpen(nx, ny) || (dx && dy && (!pickersOpen(x + dx, y) || !pickersOpen(x, y + dy)))) continue;
        if (d[ny * W + nx]! > d[i]! + 1) (d[ny * W + nx] = d[i]! + 1), q.push(ny * W + nx);
      }
  }
  return d;
};

describe("the pickers' quarter (rough)", () => {
  it("the board: the quarter lit to its lamp, the field 70 by 40 past it, the finds north, south and north on the way across to the rack lamp", () => {
    const sh = shrineById(P.shrine);
    expect([sh.board.width, sh.board.height]).toEqual([W, H]);
    expect(W - 1 - P.quarter).toBeGreaterThanOrEqual(69);
    expect(PICKERS_ROWS[P.start[1]]![P.start[0]]).toBe(".");
    for (const [x, y] of [P.lamp.at, P.rack.at, P.fen, P.mother, ...P.pickers, ...PICKER_LIGHTS] as (readonly [number, number])[]) expect(pickersOpen(x, y)).toBe(true);
    const [a, b, c] = PICKER_FINDS.map((f) => f.at);
    expect(a![0] < b![0] && b![0] < c![0] && c![0] < P.rack.at[0]).toBe(true);
    expect(a![1]).toBeLessThan(15), expect(b![1]).toBeGreaterThan(25), expect(c![1]).toBeLessThan(15);
    // About two circles past the third find.
    const past = Math.hypot(P.rack.at[0] - c![0], P.rack.at[1] - c![1]);
    expect(past).toBeGreaterThanOrEqual(2 * P.light.r + 4), expect(past).toBeLessThanOrEqual(4 * P.light.r + 4);
    for (const f of PICKER_FINDS) expect(pickersOpen(f.at[0], f.at[1])).toBe(true);
    expect(PICKER_FINDS[2]!.name).toMatch(/pole/);
  });

  it("proof 1: one chain of the 7 lights can't reach from the lamp by the three finds to the rack lamp", () => {
    // Circles that touch are at most 2r+1 apart, so 7 of them light at most this much of the way.
    const reach = PICKER_LIGHTS.length * (2 * P.light.r + 1);
    const leg = (from: readonly [number, number], to: readonly [number, number]) => {
      const d = new Float32Array(W * H).fill(1e9), q = [from[1] * W + from[0]];
      d[q[0]!] = 0;
      for (let k = 0; k < q.length; k++) {
        const i = q[k]!, x = i % W, y = (i - x) / W;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if ((!dx && !dy) || !pickersOpen(nx, ny) || (dx && dy && (!pickersOpen(x + dx, y) || !pickersOpen(x, y + dy)))) continue;
            if (d[ny * W + nx]! > d[i]! + 1) (d[ny * W + nx] = d[i]! + 1), q.push(ny * W + nx);
          }
      }
      return d[to[1] * W + to[0]]!;
    };
    const stops = [P.lamp.at, ...PICKER_FINDS.map((f) => f.at), P.rack.at];
    let way = -P.lamp.r - P.rack.r - 2 * P.people.reach;
    for (let i = 1; i < stops.length; i++) way += leg(stops[i - 1]!, stops[i]!);
    expect(way).toBeGreaterThan(reach);
  });

  it("proof 3: each sleeping light, woken where it lies in turn, is within his warmth of lit ground", () => {
    const left = new Set(PICKER_LIGHTS.map((_, i) => i)), woke: (readonly [number, number])[] = [], legs: number[] = [];
    while (left.size) {
      const d = darkSteps(woke);
      let best = -1, leg = Infinity;
      for (const i of left) {
        const [x, y] = PICKER_LIGHTS[i]!;
        for (let yy = y - 3; yy <= y + 3; yy++)
          for (let xx = x - 3; xx <= x + 3; xx++) if (pickersOpen(xx, yy) && Math.hypot(xx - x, yy - y) <= P.light.wake && d[yy * W + xx]! < leg) (leg = d[yy * W + xx]!), (best = i);
      }
      legs.push(leg);
      left.delete(best);
      woke.push(PICKER_LIGHTS[best]!);
    }
    // 6 s of warmth is 10 steps; the hint comes at 75%.
    for (const l of legs) expect(l).toBeLessThanOrEqual(T(P.cold.alone) * P.cold.hint + 1);
  });

  it("proof 1 and 4: the stand-in brings all three loads home, moving lights from behind going out and coming back", () => {
    const r = room(7), s = finish(r);
    const v = r.botView();
    expect(v.end).toBe(true);
    expect(v.home).toBe(PICKER_FINDS.length);
    expect(s.stats.fromBehind).toBeGreaterThanOrEqual(2);
    // The gameplay thread's aim: 7 to 9 minutes for the stand-in, 3 to 5 moves from behind (it lands near that: see the log).
    expect((s.t * TICK_MS) / 60000).toBeLessThan(12);
    console.log(`pickers: lantern open ${((r.seen.openTicks * TICK_MS) / 1000).toFixed(0)} s, meter ${Math.round(r.seen.level * 100)}%, light drunk ${r.sapped}; ${((s.t * TICK_MS) / 60000).toFixed(1)} min; loads at ${["loaded-1", "loaded-2", "loaded-3", "home-3"].map((k) => ((r.times[k]! * TICK_MS) / 60000).toFixed(1)).join(", ")} min; froze ${r.froze}, sent back ${r.sentBack}, cold ${r.losses.length}, lights back to sleep ${r.slept}, moved from behind ${s.stats.fromBehind} (${s.stats.fromBehindOut} before the third find)`);
  });

  it("the lantern rule (Ladi, 31 Dec, \"Real light, and always seen\"), proof 1: the lantern alone can't take them across", () => {
    // Open all the way, leading them over his own lantern's ground, a step ahead of them toward the next find, then the rack lamp.
    // No light pulled. The meter fills in 30 s, the offspring come, one drinks the lantern's light, and the cold sends him back.
    const r = room(3);
    r.bot = (v) => {
      if (v.end || v.lost) return null;
      const lead = v.pickers[0]!, goal = v.finds[0] ?? { x: P.rack.at[0], y: P.rack.at[1] };
      const d = Math.hypot(goal.x - lead.x, goal.y - lead.y) || 1, k = Math.min(1, 2 / d);
      return { to: { x: Math.round(lead.x + (goal.x - lead.x) * k), y: Math.round(lead.y + (goal.y - lead.y) * k) }, lantern: true };
    };
    let most = 0;
    for (let t = 0; t < 3000 && !r.botView().end; t++) r.onTick(), (most = Math.max(most, r.botView().home + r.botView().carrying));
    expect(r.botView().end).toBe(false);
    expect(r.sapped).toBeGreaterThanOrEqual(1);
    console.log(`pickers, the lantern alone: light drunk ${r.sapped} times in 30 min, cold ${r.losses.length}, most loads in hand ${most}, first drunk at ${((r.times.sapped! * TICK_MS) / 1000).toFixed(0)} s`);
  });

  it("the lantern rule: the staff pulls with the lantern shut, his open lantern warms him and lights their ground, and the meter fills only while it's open, never draining", () => {
    const r = room(), q = r as unknown as { put(p: readonly [number, number]): void };
    r.debug("wake");
    const v0 = r.botView(), l = v0.lights[0]!;
    q.put([Math.round(l.x) - 3, Math.round(l.y)]);
    r.bot = () => ({ pull: l.id, lantern: false });
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.botView().held).toBe(l.id);
    // Out in the dark: shut, he cools; open, he warms, and his ground is lit.
    q.put([70, 37]);
    r.bot = () => ({ stop: true, lantern: false });
    for (let i = 0; i < 3; i++) r.onTick();
    const cold = r.botView().warmth;
    expect(cold).toBeLessThan(1);
    expect(r.botView().seen).toBe(0);
    r.bot = () => ({ stop: true, lantern: true });
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.botView().warmth).toBeGreaterThan(cold);
    expect(r.litAt(70, 37)).toBe(true);
    const seen = r.botView().seen;
    expect(seen).toBeGreaterThan(0);
    r.bot = () => ({ stop: true, lantern: false });
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.botView().seen).toBe(seen);
  });

  it("the lantern rule, proof 4: the meter is on screen all the way, something is seen coming and the pickers stop, then the open road's offspring come, and one turns and holds its gaze before it drinks the light", () => {
    const r = room(), q = r as unknown as { put(p: readonly [number, number]): void };
    q.put([60, 20]);
    r.bot = () => ({ stop: true, lantern: true });
    let shown = true, tellAt = -1, outAt = -1, turned = -1, most = 0;
    for (let t = 0; t < 400 && !r.sapped; t++) {
      r.onTick();
      const c = r.storyView().pickers!, herd = r.storyView().dusk!.herd ?? [];
      if (typeof c.attention !== "number") shown = false;
      if (c.coming && tellAt < 0) tellAt = t;
      if (c.coming?.out && outAt < 0) outAt = t;
      if (herd.some((h) => h.gaze) && turned < 0) turned = t;
      most = Math.max(most, herd.length);
    }
    expect(shown).toBe(true);
    expect(r.sapped).toBe(1);
    expect(tellAt).toBeGreaterThanOrEqual(T(30) - 2);
    expect(outAt - tellAt).toBeGreaterThanOrEqual(T(3) - 1);
    // Its turn and gaze came first: never the light taken without warning.
    expect(turned).toBeGreaterThanOrEqual(0);
    expect(most).toBeLessThanOrEqual(ROADWALK.herd.most);
    // Not sent back by the touch: he is where he was, the lantern shut and dark to him, and they go.
    const v = r.botView();
    expect(v.lost).toBe(false);
    expect(v.rook).toEqual({ x: 60, y: 20 });
    expect(v.lantern).toBe(false);
    expect(v.sapped).toBe(true);
    r.bot = () => ({ stop: true, lantern: true });
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.botView().lantern).toBe(false);
    expect(r.storyView().pickers!.shard.sapped).toBeGreaterThanOrEqual(0);
    console.log(`pickers, the full meter: seen coming at ${((tellAt * TICK_MS) / 1000).toFixed(0)} s, first one out ${(((outAt - tellAt) * TICK_MS) / 1000).toFixed(1)} s later, its gaze at ${((turned * TICK_MS) / 1000).toFixed(0)} s, the light drunk at ${((r.times.sapped! * TICK_MS) / 1000).toFixed(0)} s, at most ${most} out`);
  });

  it("the lantern rule: with the light drunk, the cold does the rest; out of warmth he is back by the lamp with the lantern his, the meter empty, and the eaten lights asleep where they began", () => {
    const r = room(5), q = r as unknown as { put(p: readonly [number, number]): void };
    r.debug("wake");
    q.put([60, 20]);
    r.bot = () => ({ stop: true, lantern: true });
    for (let t = 0; t < 600 && !r.sapped; t++) r.onTick();
    expect(r.sapped).toBe(1);
    const asleep0 = r.botView().sleeping.length;
    // Stood in the dark: the cold, then the lamp.
    r.bot = () => ({ stop: true });
    let lostAt = -1;
    for (let t = 0; t < 200 && lostAt < 0; t++) r.onTick(), r.botView().lost && (lostAt = t);
    expect(lostAt).toBeGreaterThan(0);
    for (let t = 0; t < 40 && r.botView().lost; t++) r.onTick();
    const v = r.botView();
    expect(v.lost).toBe(false);
    expect(Math.hypot(v.rook.x - P.lamp.at[0], v.rook.y - P.lamp.at[1])).toBeLessThanOrEqual(P.lamp.r);
    expect(v.sapped).toBe(false);
    expect(v.seen).toBe(0);
    expect(v.herd.length).toBe(0);
    expect(v.sleeping.length).toBeGreaterThanOrEqual(asleep0);
    r.bot = () => ({ stop: true, lantern: true });
    r.onTick();
    expect(r.botView().lantern).toBe(true);
  });

  it("the pickers never stand on dark ground unless frozen, and keep together", () => {
    const r = room(11), s = pickersStandIn();
    r.bot = s.bot;
    for (let t = 0; t < 2500 && !r.botView().end; t++) {
      r.onTick();
      const v = r.botView();
      if (v.mode === "follow" || v.mode === "load") for (const p of v.pickers) expect(r.litAt(p.x, p.y)).toBe(true);
      for (let i = 1; i < v.pickers.length; i++) expect(Math.hypot(v.pickers[i]!.x - v.pickers[i - 1]!.x, v.pickers[i]!.y - v.pickers[i - 1]!.y)).toBeLessThan(12);
    }
  });

  it("proof 2: after random play, early or mid-field, the stand-in can still finish", () => {
    for (const [seed, first, rand] of [[3, 0, 720], [21, 0, 1440], [55, 0, 2800], [8, 120, 900], [13, 250, 1200]] as const) {
      const r = room(seed);
      if (first) {
        r.bot = pickersStandIn().bot;
        for (let t = 0; t < first; t++) r.onTick();
      }
      r.bot = wander(seed);
      for (let t = 0; t < rand; t++) r.onTick();
      const s = finish(r);
      expect(r.botView().end, `seed ${seed}`).toBe(true);
      console.log(`pickers random ${seed}: ${first} stand-in, ${rand} random, then done in ${s.t} ticks; froze ${r.froze}, sent back ${r.sentBack}, freezes at ${JSON.stringify(r.freezes)}`);
    }
  });

  it("a push sends a light on down a clear lane, past the pickers standing in it", () => {
    const r = room();
    r.debug("wake");
    const g = (r as unknown as { game: { wisps: { pos: { x: number; y: number }; prev: { x: number; y: number } }[]; command: (id: number, c: object) => void } }).game;
    const w = g.wisps[2]!;
    w.pos = w.prev = { x: 52, y: 14 };
    const me = (r as unknown as { rook: () => { pos: { x: number; y: number }; prev: { x: number; y: number } } }).rook();
    me.pos = me.prev = { x: 50, y: 14 };
    (r as unknown as { pickers: { x: number; y: number }[] }).pickers = [{ x: 55, y: 14 }, { x: 55, y: 13 }, { x: 55, y: 15 }];
    r.bot = () => ({ lantern: true });
    r.onTick();
    g.command(1, { toggleMode: true });
    for (let t = 0; t < 10; t++) (g.command(1, { action: { kind: "staff", wisp: 2 } }), r.onTick());
    expect(w.pos.x).toBeGreaterThanOrEqual(58);
  });

  it("a light left out on its own goes back to sleep where it lay after the stray time, and can be woken again", () => {
    const r = room();
    r.debug("wake");
    const g = (r as unknown as { game: { wisps: { id: number; pos: { x: number; y: number }; prev: { x: number; y: number } }[] } }).game;
    const w = g.wisps[6]!;
    w.pos = w.prev = { x: 70, y: 36 };
    r.bot = () => ({ stop: true });
    for (let t = 0; t < T(P.light.stray) - 2; t++) r.onTick();
    expect(r.botView().lights.some((l) => l.id === 6)).toBe(true);
    for (let t = 0; t < 4; t++) r.onTick();
    const v = r.botView();
    expect(v.lights.some((l) => l.id === 6)).toBe(false);
    expect(v.sleeping.find((l) => l.id === 6)).toMatchObject({ x: PICKER_LIGHTS[6]![0], y: PICKER_LIGHTS[6]![1] });
    expect(r.slept).toBeGreaterThanOrEqual(1);
  });

  it("a light pulled from under them freezes them; left dark, they go back to the last find they loaded, with their load, and a light is lit there", () => {
    const r = room(7), s = pickersStandIn();
    r.bot = s.bot;
    for (let t = 0; t < 3000 && !r.times["loaded-1"]; t++) r.onTick();
    expect(r.botView().carrying).toBe(1);
    // Every light under them goes back to sleep where it lies, as a stray would: they are on dark ground.
    r.bot = () => ({ stop: true });
    const inner = r as unknown as { game: { away: Map<number, number> }; sleeping: Map<number, { x: number; y: number }> };
    for (const l of r.botView().lights) inner.game.away.set(l.id, 1e9), inner.sleeping.set(l.id, { x: l.x, y: l.y });
    (r as unknown as { litTick: number }).litTick = -1;
    r.onTick();
    expect(r.botView().mode).toBe("frozen");
    for (let t = 0; t < T(P.people.freeze) + 2; t++) r.onTick();
    expect(r.botView().mode).toBe("back");
    for (let t = 0; t < T(P.people.back) + 1; t++) r.onTick();
    const v = r.botView(), first = PICKER_FINDS[0]!;
    expect(v.mode).toBe("follow");
    expect(v.carrying).toBe(1);
    expect(v.camp).toEqual({ x: first.at[0], y: first.at[1] });
    expect(r.sentBack).toBe(1);
    for (const p of v.pickers) {
      expect(Math.hypot(p.x - first.at[0], p.y - first.at[1])).toBeLessThanOrEqual(P.people.relight);
      expect(r.litAt(p.x, p.y)).toBe(true);
    }
    // And the stand-in can lead them on from there to the end.
    r.bot = s.bot;
    for (let t = 0; t < 4000 && !r.botView().end; t++) r.onTick();
    expect(r.botView().end).toBe(true);
    expect(r.home).toBe(PICKER_FINDS.length);
  });

  it("frozen before any find is loaded, they go back to the first lamp", () => {
    const r = room(9);
    r.bot = () => ({ stop: true });
    r.onTick();
    (r as unknown as { mode: string }).mode = "follow";
    (r as unknown as { pickers: { x: number; y: number }[] }).pickers = [{ x: 50, y: 20 }, { x: 50, y: 21 }, { x: 51, y: 20 }];
    for (let t = 0; t < T(P.people.freeze) + T(P.people.back) + 4; t++) r.onTick();
    const v = r.botView();
    expect(v.camp).toBeNull();
    expect(v.pickers[0]).toEqual({ x: P.pickers[0]![0], y: P.pickers[0]![1] });
  });

  it("out of warmth, he comes to on the lit ground where the pickers stand", () => {
    const r = room(11), s = pickersStandIn();
    r.bot = s.bot;
    for (let t = 0; t < 3000 && !r.times["loaded-1"]; t++) r.onTick();
    // Off into the dark on his own, lantern shut, until the cold takes him.
    const q = (r as unknown as { game: { players: { pos: { x: number; y: number }; prev: { x: number; y: number } }[] } }).game.players[0]!;
    q.pos = q.prev = { x: 88, y: 37 };
    r.bot = () => ({ stop: true, lantern: false });
    for (let t = 0; t < T(P.cold.alone) + T(P.lost) + 4 && !r.times["cold"]; t++) r.onTick();
    expect(r.times["cold"]).toBeDefined();
    for (let t = 0; t < T(P.lost) + 2; t++) r.onTick();
    const v = r.botView(), lead = v.pickers[0]!;
    expect(v.lost).toBe(false);
    expect(r.litAt(v.rook.x, v.rook.y)).toBe(true);
    expect(Math.hypot(v.rook.x - lead.x, v.rook.y - lead.y)).toBeLessThan(3);
  });
});
