import { describe, expect, it } from "vitest";
import { TICK_MS } from "../src/engine/game.js";
import { shrineById } from "../src/engine/maps.js";
import { EDGE as E, EDGE_LIGHTS, EDGE_ROWS } from "../src/engine/edge.js";
import { EdgeRoom, type EdgeAct, type EdgeBotView } from "../src/server/edge.js";
import { edgeStandIn } from "./edge-bot.js";

const T = (s: number) => Math.round((s * 1000) / TICK_MS);
const room = () => {
  const r = new EdgeRoom({ every: () => () => {} }, () => 1);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};
/** Plays until the round ends or the stretch is taken back. */
const play = (r: EdgeRoom, bot: (v: EdgeBotView) => EdgeAct, most = T(E.round) + 50) => {
  r.bot = bot;
  let t = 0;
  for (; t < most && !r.botView().end && !r.losses.length; t++) r.onTick();
  return t;
};
/** Random play: wandering, pulling any light near, the lantern open and shut. */
const wander = (seed: number) => {
  let s = seed * 7919, to = { x: 10, y: 12 }, until = 0;
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  return (v: EdgeBotView): EdgeAct => {
    if (v.tick >= until) (until = v.tick + 5 + Math.floor(rnd() * 20)), (to = { x: 2 + Math.floor(rnd() * (E.w - 4)), y: E.edgeY + 1 + Math.floor(rnd() * 6) });
    const k = rnd(), near = v.lights.filter((l) => Math.hypot(l.x - v.rook.x, l.y - v.rook.y) <= E.pullReach);
    // The lantern now and then (Ladi's lantern rule: it is always seen, and the meter fills while it's open).
    if (k < 0.2 && near.length) return { pull: near[Math.floor(rnd() * near.length)]!.id, lantern: rnd() < 0.3 };
    if (k < 0.3) return { lantern: rnd() < 0.2 };
    return { to, lantern: rnd() < 0.1 };
  };
};

describe("Part 3's edge watch (rough)", () => {
  it("is on the list, about 80 by 20, with six lamps about 13 apart and three sleeping lights to a lamp", () => {
    const sh = shrineById(E.shrine);
    expect(sh.board.width).toBe(E.w);
    expect(EDGE_ROWS.length).toBe(E.h);
    expect(E.lamps.x.length).toBe(6);
    for (let i = 1; i < 6; i++) expect(E.lamps.x[i]! - E.lamps.x[i - 1]!).toBe(13);
    expect(EDGE_LIGHTS.length).toBe(18);
    // No sleeping light is close enough to a post to bank by itself.
    for (const [x, y] of EDGE_LIGHTS) for (const lx of E.lamps.x) expect(Math.hypot(x - lx, y - E.edgeY)).toBeGreaterThan(E.bank);
    // The six sink at different speeds.
    expect(new Set(E.lamps.sink).size).toBe(6);
  });

  it("a bank adds 2, only with him standing by the post and the lantern open", () => {
    const r = room();
    const v0 = r.botView(), lamp = v0.lamps[0]!;
    // Wake the light just behind the first lamp and pull it to him at the post, lantern shut: nothing banks.
    const s = edgeStandIn("careful");
    // Drive by hand: stand by the post, lantern open to wake, then shut.
    let t = 0;
    r.bot = (v) => (Math.round(v.rook.x) === lamp.x && Math.round(v.rook.y) === lamp.y + 2 ? { lantern: true } : { to: { x: lamp.x, y: lamp.y + 2 }, lantern: false });
    for (; t < 40 && r.botView().sleeping.length === 18; t++) r.onTick();
    const woke = r.botView().lights[0]!;
    expect(woke).toBeDefined();
    r.bot = (v) => (Math.round(v.rook.x) !== lamp.x || Math.round(v.rook.y) !== lamp.y + 1 ? { to: { x: lamp.x, y: lamp.y + 1 }, lantern: false } : v.held === woke.id ? { lantern: false } : { pull: woke.id, lantern: false });
    for (t = 0; t < 20; t++) r.onTick();
    const l = r.botView().lights.find((q) => q.id === woke.id)!;
    expect(Math.hypot(l.x - lamp.x, l.y - lamp.y)).toBeLessThanOrEqual(E.bank);
    const before = r.botView().lamps[0]!.level;
    expect(r.times.bank).toBeUndefined();
    // Open it: it banks, +2.
    r.bot = () => ({ lantern: true });
    r.onTick();
    expect(r.times.bank).toBeDefined();
    expect(r.botView().lamps[0]!.level).toBeCloseTo(before + E.add - E.lamps.sink[0]! * (TICK_MS / 1000), 2);
    void s;
  });

  it("the light cue: lights asleep and posts near him glow, the button pulses where opening would work, and each hint shows once", () => {
    const r = room(), lamp = r.botView().lamps[0]!;
    const cue = () => r.storyView().cue!;
    // At the start: the sleeping lights and posts within 10 tiles, lantern shut, and a light asleep in waking reach.
    const c0 = cue(), me = r.botView().rook;
    expect(c0.asleep.length).toBeGreaterThan(0);
    for (const p of c0.asleep) expect(Math.hypot(p.x - me.x, p.y - me.y)).toBeLessThanOrEqual(E.cue.see);
    expect(c0.rings.map((q) => q.x)).toContain(lamp.x);
    expect(c0.rings.every((q) => q.state === "wait")).toBe(true);
    expect(c0.button).toBe(true);
    // He stands there with the lantern shut: after 4 s, the wake hint, once.
    const notes: string[] = [];
    r.bot = () => ({ lantern: false });
    for (let t = 0; t < T(E.cue.hintAfter) + 2; t++) r.onTick(), r.storyView().edge?.note && notes.push(r.storyView().edge!.note!);
    expect(notes).toContain(E.hints.wake);
    expect(r.hinted.has("wake")).toBe(true);
    // Wake the light behind the first lamp and bring it to the post, lantern shut: that post's ring quickens.
    let t = 0;
    r.bot = (v) => (Math.round(v.rook.x) === lamp.x && Math.round(v.rook.y) === lamp.y + 2 ? { lantern: true } : { to: { x: lamp.x, y: lamp.y + 2 }, lantern: false });
    for (; t < 40 && r.botView().sleeping.length === 18; t++) r.onTick();
    const woke = r.botView().lights[0]!;
    r.bot = (v) => (Math.round(v.rook.x) !== lamp.x || Math.round(v.rook.y) !== lamp.y + 1 ? { to: { x: lamp.x, y: lamp.y + 1 }, lantern: false } : v.held === woke.id ? { lantern: false } : { pull: woke.id, lantern: false });
    for (t = 0; t < 20; t++) r.onTick();
    const ring = () => cue().rings.find((q) => q.x === lamp.x)!;
    expect(ring().state).toBe("near");
    expect(cue().button).toBe(true);
    // Standing by it with the lantern shut: after 4 s, the feeding hint, once.
    r.bot = () => ({ lantern: false });
    for (t = 0; t < T(E.cue.hintAfter) + 2; t++) r.onTick();
    expect(r.hinted.has("feed")).toBe(true);
    // Open: it banks, and the ring is bright and steady for a moment.
    r.bot = () => ({ lantern: true });
    r.onTick();
    expect(r.times.bank).toBeDefined();
    expect(ring().state).toBe("met");
    expect(cue().button).toBeUndefined();
  });

  it("proof 1: one that always feeds the lowest lamp fails by overfilling; one that checks the marks passes with none missed", () => {
    const low = room(), lo = edgeStandIn("lowest");
    play(low, lo.bot);
    expect(low.losses.length).toBe(1);
    const lowMissed = low.warnings.filter((w) => w.missed);
    // Its first miss is an overfilled lamp.
    expect(lowMissed[0]!.kind).toBe("over");
    expect(low.times.corrected).toBeDefined();

    const care = room(), ca = edgeStandIn("careful");
    const t = play(care, ca.bot);
    expect(care.botView().end).toBe(true);
    expect(care.botView().missed).toBe(0);
    expect(care.warnings.length).toBe(0);
    expect(t).toBe(T(E.round));
    console.log(`edge watch, proof 1: lowest-first lost at ${((low.losses[0]! * TICK_MS) / 1000).toFixed(0)} s after ${lo.stats.banks} banks, misses ${lowMissed.map((w) => `lamp ${w.i + 1} ${w.kind}`).join(", ")}; marks-first done in ${((t * TICK_MS) / 1000).toFixed(0)} s, ${ca.stats.banks} banks, none missed`);
  });

  it("proof 2: no lamp is missed without its warning showing for at least 5 s first", () => {
    let misses = 0;
    const plays: ((v: EdgeBotView) => EdgeAct)[] = [edgeStandIn("lowest").bot, ...[0, 10, 20, 30, 40].map((lag) => edgeStandIn("careful", { lag }).bot), ...[1, 2, 3, 4, 5, 6].map(wander)];
    for (const bot of plays) {
      const r = room();
      // Every warning shown is in the view while it lasts: count the ticks each one showed for.
      r.bot = bot;
      const shown = new Map<number, number>();
      for (let t = 0; t < T(E.round) + 20 && !r.botView().end && !r.losses.length; t++) {
        r.onTick();
        for (const w of r.warnings.splice(0)) {
          if (!w.missed) continue;
          misses++;
          expect(w.secs).toBeGreaterThanOrEqual(5);
          expect(((shown.get(w.i) ?? 0) * TICK_MS) / 1000).toBeGreaterThanOrEqual(5);
        }
        const v = r.storyView().edge!;
        v.lamps.forEach((l, i) => (l.warn !== undefined ? shown.set(i, (shown.get(i) ?? 0) + 1) : shown.delete(i)));
      }
    }
    expect(misses).toBeGreaterThan(3);
  });

  it("proof 3: how long it takes, and which lamp is missed most", () => {
    const by = [0, 0, 0, 0, 0, 0], rows: string[] = [];
    for (const lag of [0, 10, 15, 20, 25, 30, 40]) {
      const r = room(), s = edgeStandIn("careful", { lag });
      const t = play(r, s.bot);
      const m = r.warnings.filter((w) => w.missed);
      m.forEach((w) => by[w.i]!++);
      rows.push(`idle ${lag} s after each bank: ${r.botView().end ? "done" : "taken back"} at ${((t * TICK_MS) / 1000).toFixed(0)} s, lantern open ${((r.seen.openTicks * TICK_MS) / 1000).toFixed(0)} s (meter ${Math.round(r.seen.level * 100)}%), ${s.stats.banks} banks, missed ${m.map((w) => `lamp ${w.i + 1} ${w.kind}`).join(", ") || "none"}`);
    }
    for (let seed = 1; seed <= 6; seed++) {
      const r = room();
      play(r, wander(seed));
      r.warnings.filter((w) => w.missed).forEach((w) => by[w.i]!++);
    }
    console.log(`edge watch, proof 3:\n  ${rows.join("\n  ")}\n  missed by lamp (all plays, random ones too): ${by.map((n, i) => `${i + 1}: ${n}`).join(", ")}`);
    // The fast sinkers (2 and 4) are missed most.
    const most = by.indexOf(Math.max(...by));
    expect([1, 3]).toContain(most);
  });

  it("the lantern rule (Ladi, 31 Dec, \"Real light, and always seen\"), proof 1: the lantern alone, kept open, has the stretch taken back, after the meter and a warning", () => {
    const r = room();
    r.bot = () => ({ lantern: true });
    let shown = true, note = "";
    for (let t = 0; t < 200 && !r.losses.length; t++) {
      r.onTick();
      const e = r.storyView().edge!;
      if (typeof e.attention !== "number") shown = false;
      if (e.turned && !note) note = e.note ?? "";
    }
    expect(shown).toBe(true);
    expect(note).toMatch(/turns its head/);
    expect(r.lostBy).toEqual(["seen"]);
    expect((r.losses[0]! * TICK_MS) / 1000).toBeGreaterThanOrEqual(32);
  });

  it("the lantern rule, proofs 2 and 3: the careful round still finishes with none missed, the lantern open only while waking and banking", () => {
    const r = room(), s = edgeStandIn("careful");
    play(r, s.bot);
    expect(r.botView().end).toBe(true);
    expect(r.lostBy).toEqual([]);
    expect(r.seen.openTicks * TICK_MS / 1000).toBeLessThan(30);
    console.log(`edge watch, lantern rule: lantern open ${((r.seen.openTicks * TICK_MS) / 1000).toFixed(0)} s, meter ${Math.round(r.seen.level * 100)}%, ${s.stats.banks} banks`);
  });

  it("two missed and the watchman takes the stretch back; then it starts again, and From the top resets the tries", () => {
    const r = room();
    play(r, () => ({ lantern: false }));
    expect(r.losses.length).toBe(1);
    expect(r.storyView().edge!.lost).toBe(true);
    for (let t = 0; t < T(E.lost) + 1; t++) r.onTick();
    expect(r.storyView().edge!.lost).toBeUndefined();
    expect(r.botView().missed).toBe(0);
    expect(r.storyView().edge!.tries).toBe(1);
    r.debug("restart");
    expect(r.storyView().edge!.tries).toBe(0);
  });

  it("the watchman goes ahead along the edge and is at the far end as the round finishes", () => {
    const r = room();
    const x0 = r.storyView().edge!.watch.x;
    play(r, edgeStandIn("careful").bot);
    const v = r.storyView().edge!;
    expect(v.end).toBeDefined();
    expect(x0).toBeLessThan(E.lamps.x[0]!);
    expect(v.watch.x).toBeGreaterThan(E.lamps.x[5]!);
  });
});
