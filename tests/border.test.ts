import { describe, expect, it } from "vitest";
import { Mover } from "../src/engine/board.js";
import { BORDER, BORDER_ROWS, borderLit } from "../src/engine/border.js";
import { shrineById } from "../src/engine/maps.js";
import { BorderRoom, replayBorder } from "../src/server/border.js";

function room(seed: number, record = false) {
  const r = new BorderRoom({ every: () => () => {} }, () => seed);
  if (record) r.record();
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
}
/** Ticks until `until` is true (or `most`). */
function run(r: BorderRoom, until: () => boolean, most = 4000) {
  let n = 0;
  for (; n < most && !until(); n++) r.onTick();
  return n;
}
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("Part 2, the border run: lighting the road with Fen", () => {
  it("the board: the maps thread's road, 35 by 46 and a row of the yard's apron, its four posts solid and 7 apart, every spot on open ground", () => {
    const b = shrineById(BORDER.shrine).board, c = b.center;
    expect([b.width, b.height]).toEqual([35, 47]);
    expect(BORDER_ROWS.every((r) => r.length === 35)).toBe(true);
    const at = (p: readonly [number, number]) => ({ x: c.x + Math.round(p[0]), y: c.y + Math.round(p[1]) });
    BORDER.posts.forEach((p, i) => {
      expect(b.passable(at(p.tile), Mover.Walker), p.id).toBe(false);
      // A pull reaches past a post.
      expect(b.passable(at(p.tile), Mover.Sight), p.id).toBe(true);
      for (const k of ["fen", "pack", "tend", "outrider"] as const) expect(b.passable(at(p[k]), Mover.Walker), `${p.id} ${k}`).toBe(true);
      const n = BORDER.posts[i + 1];
      if (n) {
        expect(Math.hypot(n.at[0] - p.at[0], n.at[1] - p.at[1])).toBeCloseTo(7, 0);
        // Full, it reaches the next post; and Fen's spot under it is lit.
        expect(Math.hypot(n.at[0] - p.at[0], n.at[1] - p.at[1])).toBeLessThan(BORDER.lamp.full);
      }
      expect(Math.hypot(p.fen[0] - p.at[0], p.fen[1] - p.at[1])).toBeLessThan(BORDER.lamp.full);
    });
    for (const p of [BORDER.rook, BORDER.fen0, BORDER.fenFirst, ...Object.values(BORDER.crew0)]) expect(b.passable(at(p), Mover.Walker)).toBe(true);
    // No brazier on the road.
    expect(b.passable(c, Mover.Walker)).toBe(true);
    expect(shrineById(BORDER.shrine).noHearth).toBe(true);
  });

  it("a lamp grows 3, 5.25, 7.5 over two banks; the small one 1.5, 3, 5.25, 7.5 over three", () => {
    expect([0, 1, 2].map((k) => borderLit(k, 2, false))).toEqual([3, 5.25, 7.5]);
    expect([0, 1, 2, 3].map((k) => borderLit(k, 3, true))).toEqual([1.5, 3, 5.25, 7.5]);
    expect([0, 1, 2, 3].map((k) => borderLit(k, 3, false))).toEqual([3, 4.5, 6, 7.5]);
  });

  it("straight on from the day passing into dusk, where Outrider gave the ask: it is not said again, and Fen sets off sooner", () => {
    const play = (asked: boolean) => {
      const r = new BorderRoom({ every: () => () => {} }, () => 2);
      r.asked = asked;
      const said: string[] = [];
      r.connect((m) => m.t === "say" && said.push(...m.lines.map((l) => l.text))).message(JSON.stringify({ t: "hello" }));
      return { said, ticks: run(r, () => r.state.at === 0, 80) };
    };
    const first = play(false), then = play(true);
    expect(first.said).toContain(BORDER.lines.gate.text);
    expect(then.said).not.toContain(BORDER.lines.gate.text);
    expect(first.ticks - then.ticks).toBe(BORDER.fen.first - BORDER.fen.asked);
  });

  it("Fen lights the first post; nothing banks before he does; the lights lie 5 to 11 from it, out of the light", () => {
    const r = room(2), s = r.state, g = s.game;
    expect(s.at).toBe(-1);
    // A light put on the post's rim while it is dead only waits there.
    const w = g.wisps[0]!;
    w.pos = w.prev = { x: g.board.center.x - 1, y: g.board.center.y };
    r.onTick();
    r.onTick();
    expect(g.scores[0]).toBe(0);
    run(r, () => r.state.at === 0, 60);
    expect(r.state.at).toBe(0);
    expect(r.borderView().lamps[0]!.r).toBe(3);
    // It goes in as the post catches.
    run(r, () => g.scores[0]! > 0, 6);
    expect(g.scores[0]).toBe(1);
    const post = r.borderView().lamps[0]!;
    for (const q of r.state.field) {
      expect(dist(q, post)).toBeGreaterThanOrEqual(5);
      expect(dist(q, post)).toBeLessThanOrEqual(11);
    }
    expect(r.state.field.length).toBeGreaterThan(20);
  });

  it("the stand-in lights the whole road: four lamps, the second one small the first time, and Fen looks back", () => {
    const r = room(7);
    r.auto = true;
    // Nothing can take his warmth in this one.
    BORDER.shades.start = 0;
    BORDER.shades.most = 0;
    try {
      const seen: number[] = [];
      let small = false;
      const n = run(r, () => {
        const v = r.state.game ? r.borderView() : null;
        if (v && v.at >= 0 && seen.at(-1) !== v.at) seen.push(v.at);
        if (v?.lamps[1]?.small) small = true;
        return !!r.state.end?.done;
      }, 3000);
      expect(r.state.end?.done, `after ${n} ticks, at lamp ${r.state.at}`).toBe(true);
      expect(seen).toEqual([0, 1, 2, 3]);
      expect(small).toBe(true);
      expect(r.state.game.scores[0]).toBe(BORDER.banks * 4 + 1);
      expect(r.borderView().lamps.every((l) => l.r === BORDER.lamp.full)).toBe(true);
      expect(r.borderView().end?.look).toBeGreaterThan(0);
    } finally {
      BORDER.shades.start = 2;
      BORDER.shades.most = 5;
    }
  });

  it("losing his warmth costs the newest lamp only: it goes back to Fen's flame and he wakes on lit ground behind it", () => {
    const r = room(11);
    r.auto = true;
    BORDER.shades.start = 0;
    BORDER.shades.most = 0;
    try {
      // To the second lamp, with one bank in it.
      run(r, () => r.state.at === 1 && r.state.lamps[1]!.fed >= 1, 2000);
      expect(r.state.at).toBe(1);
      r.auto = false;
      r.debug("lose");
      run(r, () => r.state.closing >= 0, 5);
      expect(r.state.closing).toBeGreaterThanOrEqual(0);
      run(r, () => r.state.closing < 0, 20);
      expect(r.state.tries).toBe(1);
      expect(r.state.warmth).toBe(BORDER.warmth);
      const v = r.borderView();
      expect(v.lamps[0]!.r).toBe(BORDER.lamp.full);
      expect(v.lamps[1]!.r).toBe(BORDER.lamp.fen);
      expect(v.lamps[1]!.fed).toBe(0);
      // The scripted small flame is not played again.
      expect(v.lamps[1]!.small).toBeUndefined();
      expect(r.run1View().dark).toBe(false);
      expect(dist(r.state.game.players[0]!.pos, v.lamps[0]!)).toBeLessThan(BORDER.lamp.full);
      // Every light comes back somewhere else in the band, so the same lie of them is not met twice.
      const g = r.state.game;
      expect(g.wisps.every((w) => g.away.has(w.id))).toBe(true);
      run(r, () => g.away.size === 0, 40);
      expect(g.away.size).toBe(0);
    } finally {
      BORDER.shades.start = 2;
      BORDER.shades.most = 5;
    }
  });

  it("the nightshades never stand in a lamp's light, and one beside him in the dark takes a mark", () => {
    const r = room(5);
    run(r, () => r.state.at === 0, 60);
    const g = r.state.game, me = g.players[0]!, post = r.borderView().lamps[0]!;
    for (let i = 0; i < 80; i++) {
      r.onTick();
      for (const s of r.run1View().shades) for (const p of r.storyView().dusk!.pools.slice(0, 4)) expect(dist(s, p)).toBeGreaterThan(p.r);
    }
    // Out in the dark, far from every light, with one put beside him.
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    me.pos = me.prev = { x: Math.round(post.x) + 12, y: Math.round(post.y) + 1 };
    const s = r.state.shades[0]!;
    Object.assign(s, { x: me.pos.x + 0.8, y: me.pos.y, gone: -1, next: 1e9 });
    r.onTick();
    expect(r.state.warmth).toBe(BORDER.warmth - 1);
    // In the lamp's circle nothing touches him.
    me.pos = me.prev = { x: Math.round(post.x) - 1, y: Math.round(post.y) + 1 };
    const w0 = r.state.warmth;
    for (let i = 0; i < 30; i++) r.onTick();
    expect(r.state.warmth).toBe(w0);
  });

  it("the walk afterwards: four full lamps, no lights, no warmth rule; Outrider at his shoulder, the rest behind; the yard's apron ends it", () => {
    const r = new BorderRoom({ every: () => () => {} }, () => 9);
    r.walk = true;
    r.auto = true;
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    const g = r.state.game, me = g.players[0]!, out = g.players.find((p) => p.name === BORDER.crew.outrider)!;
    expect(g.wisps.length).toBe(0);
    expect(g.players.length).toBe(7);
    expect(r.borderView().walk).toBe(true);
    expect(r.borderView().lamps.every((l) => l.r === BORDER.lamp.full)).toBe(true);
    let far = 0, last = 0;
    const n = run(r, () => {
      if (g.tick > 6) far = Math.max(far, dist(me.pos, out.pos));
      for (const p of g.players) if (p !== me && p !== out) last = Math.max(last, dist(me.pos, p.pos));
      for (const s of r.run1View().shades) for (const p of r.storyView().dusk!.pools) expect(dist(s, p)).toBeGreaterThan(p.r);
      return !!r.state.end?.done;
    }, 200);
    expect(r.state.end?.done, `after ${n} ticks`).toBe(true);
    expect(me.pos.y - r.state.origin.y).toBeGreaterThanOrEqual(BORDER.walk.apronRow);
    // He walked the whole road in lamplight, with company.
    expect(r.state.warmth).toBe(BORDER.warmth);
    expect(far).toBeLessThanOrEqual(2.5);
    expect(last).toBeLessThan(14);
  });

  it("a recording plays back tick for tick", () => {
    const r = room(21, true);
    r.auto = true;
    for (let i = 0; i < 160; i++) r.onTick();
    const rec = JSON.parse(JSON.stringify(r.rec!));
    expect(rec.steps).toBeGreaterThan(100);
    expect(rec.seeds.length).toBeGreaterThanOrEqual(2);
    let bad = -1;
    replayBorder(rec, (q, at) => {
      const f = rec.frames[at - 1]!, me = q.state.game.players[0]!.pos;
      if (bad < 0 && (f.rook[0] !== me.x || f.rook[1] !== me.y || f.lamp !== q.state.at || f.warmth !== q.state.warmth)) bad = at;
    });
    expect(bad).toBe(-1);
  });
});
