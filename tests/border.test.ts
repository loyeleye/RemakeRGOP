import { describe, expect, it } from "vitest";
import { Mover } from "../src/engine/board.js";
import { BORDER, BORDER_ARCADE, BORDER_FALLEN, BORDER_PLAN, BORDER_ROWS, BORDER_SPLIT, borderDown, borderLit, borderPath, borderPost } from "../src/engine/border.js";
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
const ids = (path: number[]) => path.map((i) => BORDER.posts[i]!.id).join(" ");
/** With no nightshades (nothing can take his warmth), and the dials put back after. */
function calm<T>(f: () => T): T {
  const S = BORDER.shades, was = { start: S.start, most: S.most, west: BORDER.west.shades, branch: BORDER.auto.branch };
  S.start = S.most = BORDER.west.shades = 0;
  try {
    return f();
  } finally {
    Object.assign(S, { start: was.start, most: was.most });
    BORDER.west.shades = was.west;
    BORDER.auto.branch = was.branch;
  }
}
/** A room at the fork: the stand-in has filled L1 and L2, Fen waits on the nose, and Rook stands by the fork lamp with nothing chosen. */
function atFork(seed: number) {
  const r = new BorderRoom({ every: () => () => {} }, () => seed), said: string[] = [];
  const link = r.connect((m) => m.t === "say" && said.push(...m.lines.map((l) => l.text)));
  link.message(JSON.stringify({ t: "hello" }));
  r.auto = true;
  run(r, () => r.state.fork, 2000);
  r.auto = false;
  const walk = (to: { x: number; y: number }) => link.message(JSON.stringify({ t: "act", action: { kind: "walk", to } }));
  return { r, said, walk };
}

describe("Part 2, the border run: lighting the road with Fen", () => {
  it("the board: the maps thread's forked road, 35 by 46 and a row of the yard's apron; five lamps a try, each reaching the next; the fallen building low and the arcade a wall with two open arches", () => {
    const b = shrineById(BORDER.shrine).board, c = b.center;
    expect([b.width, b.height]).toEqual([35, 47]);
    expect(BORDER_ROWS.every((r) => r.length === 35)).toBe(true);
    const at = (p: readonly [number, number]) => ({ x: c.x + Math.round(p[0]), y: c.y + Math.round(p[1]) });
    expect(BORDER.posts.map((p) => p.id)).toEqual(["L1", "L2", "W3", "W4", "E3", "E4", "L5"]);
    expect(ids(borderPath(0))).toBe("L1 L2 W3 W4 L5");
    expect(ids(borderPath(1))).toBe("L1 L2 E3 E4 L5");
    for (const p of BORDER.posts) {
      expect(b.passable(at(p.tile), Mover.Walker), p.id).toBe(false);
      // A pull reaches past a post.
      expect(b.passable(at(p.tile), Mover.Sight), p.id).toBe(true);
      expect(Math.hypot(p.tile[0] - p.at[0], p.tile[1] - p.at[1]), p.id).toBeLessThan(0.8);
      for (const k of ["fen", "pack", "tend", "outrider"] as const) expect(b.passable(at(p[k]), Mover.Walker), `${p.id} ${k}`).toBe(true);
      for (const id of p.next) {
        // Full, it reaches each post it leads to (the fork lamp both branches' first), 6.5 to 7 away.
        const n = BORDER.posts[borderPost(id)]!, d = Math.hypot(n.at[0] - p.at[0], n.at[1] - p.at[1]);
        expect(d, `${p.id} to ${id}`).toBeGreaterThan(6);
        expect(d, `${p.id} to ${id}`).toBeLessThan(BORDER.lamp.full);
      }
      // Fen's spot under it is lit.
      expect(Math.hypot(p.fen[0] - p.at[0], p.fen[1] - p.at[1])).toBeLessThan(BORDER.lamp.full);
    }
    for (const p of [BORDER.rook, BORDER.fen0, BORDER.fenFirst, BORDER.fork.west, BORDER.fork.east, ...Object.values(BORDER.crew0)]) expect(b.passable(at(p), Mover.Walker)).toBe(true);
    // The fallen building between the branches: nobody walks through it, a pull and the eye carry over it. The fork lamp stands on its nose.
    expect(BORDER_FALLEN.length).toBeGreaterThan(80);
    for (const t of BORDER_FALLEN) {
      expect(b.passable(at(t), Mover.Walker)).toBe(false);
      expect(b.passable(at(t), Mover.Wisp)).toBe(false);
      expect(b.passable(at(t), Mover.Sight)).toBe(true);
    }
    expect(BORDER_SPLIT).toBe(BORDER.posts[1]!.at[0]);
    // The arcade wall, 2 tiles east of the east branch's street: solid to everything, open at two arches (y -29 and -25 in the maps thread's frame).
    const wallX = BORDER_ARCADE[0]![0];
    expect(BORDER_ARCADE.every((t) => t[0] === wallX)).toBe(true);
    for (const t of BORDER_ARCADE) expect(b.passable(at(t), Mover.Sight)).toBe(false);
    const ys = BORDER_ARCADE.map((t) => t[1]), gaps: number[] = [];
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) if (!ys.includes(y)) gaps.push(y - 34);
    expect(gaps).toEqual([-29, -25]);
    for (const y of gaps) expect(b.passable(at([wallX, y + 34]), Mover.Walker)).toBe(true);
    // A branch's street, and how far down it: nothing on the trunk or off the street.
    expect(borderDown(BORDER.fork.west[0], BORDER.fork.west[1])).toEqual({ branch: 0, down: 1 });
    expect(borderDown(BORDER.fork.east[0], BORDER.fork.east[1])).toEqual({ branch: 1, down: 1 });
    expect(borderDown(7, 3)).toEqual({ branch: 1, down: 3 });
    expect(borderDown(0, -4)).toBeNull();
    expect(borderDown(-12, 4)).toBeNull();
    expect(BORDER_PLAN.length).toBe(47);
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

  it("the stand-in lights the whole road: five lamps by the west street, the second one small the first time, the east branch dark, and Fen looks back", () => {
    calm(() => {
      const r = room(7);
      r.auto = true;
      const seen: number[] = [];
      let small = false, forked = false, east = 0;
      const n = run(r, () => {
        const v = r.state.game ? r.borderView() : null;
        if (v && v.at >= 0 && seen.at(-1) !== v.at) seen.push(v.at);
        if (v?.lamps[1]?.small) small = true;
        if (v?.fork) forked = true;
        east = Math.max(east, v?.lamps[borderPost("E3")]!.r ?? 0, v?.lamps[borderPost("E4")]!.r ?? 0);
        return !!r.state.end?.done;
      }, 3000);
      expect(r.state.end?.done, `after ${n} ticks, at lamp ${r.state.at}`).toBe(true);
      expect(ids(seen)).toBe("L1 L2 W3 W4 L5");
      expect(small).toBe(true);
      expect(forked).toBe(true);
      expect(east).toBe(0);
      // Two banks a lamp, five lamps, and the small flame's one more: eleven.
      expect(r.state.game.scores[0]).toBe(BORDER.banks * 5 + 1);
      const v = r.borderView();
      expect(v.branch).toBe(0);
      expect(v.lamps.map((l) => l.r)).toEqual(BORDER.posts.map((p) => (p.branch === "east" ? 0 : BORDER.lamp.full)));
      expect(v.end?.look).toBeGreaterThan(0);
    });
  });

  it("the fork, by walking: with the fork lamp full Fen waits on the nose, and three tiles down a branch's street picks it, either way; Fen walks that branch and sparks its post", () => {
    calm(() => {
      for (const b of [0, 1] as const) {
        const { r, walk } = atFork(3), s = () => r.state, o = s().origin, g = s().game, me = g.players[0]!, fen = g.players[1]!;
        const side = b ? "east" : "west", first = borderPost(b ? "E3" : "W3"), other = borderPost(b ? "W3" : "E3");
        expect(s().fork).toBe(true);
        expect(s().branch).toBe(-1);
        expect(r.borderView().lamps[1]!.r).toBe(BORDER.lamp.full);
        // Nothing happens while he stays where he is: Fen goes to his spot on the nose (the board's 0, -36) and waits.
        for (let i = 0; i < 25; i++) r.onTick();
        expect(s().fork).toBe(true);
        expect([fen.pos.x - o.x, fen.pos.y - o.y]).toEqual(BORDER.posts[1]!.fen);
        expect(s().spark).toBeNull();
        // Down the branch's street: not picked on its first two tiles, picked on the third.
        const to = BORDER.fork[side];
        walk({ x: o.x + to[0] + (b ? 1 : -1), y: o.y + to[1] + 5 });
        let deepest = 0;
        run(r, () => {
          if (s().branch < 0) deepest = Math.max(deepest, borderDown(me.pos.x - o.x, me.pos.y - o.y)?.down ?? 0);
          return s().branch >= 0;
        }, 40);
        expect(s().branch).toBe(b);
        expect(deepest).toBe(BORDER.fork.walk - 1);
        expect(borderDown(me.pos.x - o.x, me.pos.y - o.y)).toEqual({ branch: b, down: BORDER.fork.walk });
        expect(s().fork).toBe(false);
        expect(s().next).toBe(first);
        // Fen walks onto that street and his spark lights its first post; the other branch's stays dead.
        run(r, () => s().at === first, 40);
        expect(s().at).toBe(first);
        expect(r.borderView().lamps[first]!.r).toBe(BORDER.lamp.fen);
        expect(r.borderView().lamps[other]!.r).toBe(0);
        expect(borderDown(fen.pos.x - o.x, fen.pos.y - o.y)?.branch).toBe(b);
        expect(r.borderView().branch).toBe(b);
      }
    });
  });

  it("the fork, by a light: one left on a branch post's rim picks that branch, and goes in when Fen's spark lands; one only near it, or on the rim before the lamp is full, picks nothing", () => {
    calm(() => {
      for (const b of [0, 1] as const) {
        const { r } = atFork(5), s = () => r.state, g = s().game, o = s().origin;
        const first = borderPost(b ? "E3" : "W3"), other = borderPost(b ? "W3" : "E3"), P = BORDER.posts[first]!;
        const live = g.wisps.filter((w) => !g.away.has(w.id));
        expect(live.length).toBeGreaterThan(1);
        // No light lies by either branch post's rim by chance.
        for (const w of live) for (const k of [first, other]) expect(Math.max(Math.abs(w.pos.x - o.x - BORDER.posts[k]!.tile[0]), Math.abs(w.pos.y - o.y - BORDER.posts[k]!.tile[1]))).toBeGreaterThan(3);
        // Three tiles from the post: not on its rim.
        const w = live[0]!, away = b ? 1 : -1;
        w.pos = w.prev = { x: o.x + P.tile[0] + 3 * away, y: o.y + P.tile[1] };
        for (let i = 0; i < 6; i++) r.onTick();
        expect(s().branch).toBe(-1);
        // On its rim, at rest.
        const banks = g.scores[0]!;
        w.pos = w.prev = { x: o.x + P.tile[0] + away, y: o.y + P.tile[1] + 1 };
        run(r, () => s().branch >= 0, 3);
        expect(s().branch).toBe(b);
        expect(s().next).toBe(first);
        // It waits there, and goes in as the post catches.
        run(r, () => !!s().spark, 40);
        expect(s().spark?.post).toBe(first);
        expect(g.scores[0]).toBe(banks);
        expect([w.pos.x, w.pos.y]).toEqual([o.x + P.tile[0] + away, o.y + P.tile[1] + 1]);
        run(r, () => g.scores[0]! > banks, 12);
        expect(g.scores[0]).toBe(banks + 1);
        expect(s().at).toBe(first);
        expect(s().lamps[first]!.fed).toBe(1);
        expect(r.borderView().lamps[other]!.r).toBe(0);
      }
    });
  });

  it("the branch not taken stays dark the whole try", () => {
    calm(() => {
      for (const b of [0, 1] as const) {
        BORDER.auto.branch = b;
        const r = room(13);
        r.auto = true;
        const not = [borderPost(b ? "W3" : "E3"), borderPost(b ? "W4" : "E4")];
        let lit = 0, pooled = 0;
        run(r, () => {
          const v = r.borderView();
          for (const i of not) {
            lit = Math.max(lit, v.lamps[i]!.r);
            // Nor is there a pool of lamplight on either of its posts.
            if (r.storyView().dusk!.pools.some((p) => p.r >= BORDER.lamp.fen && dist(p, v.lamps[i]!) < 0.01)) pooled++;
          }
          return !!r.state.end?.done;
        }, 3000);
        expect(r.state.end?.done).toBe(true);
        expect(ids(r.state.path)).toBe(b ? "L1 L2 E3 E4 L5" : "L1 L2 W3 W4 L5");
        expect(lit).toBe(0);
        expect(pooled).toBe(0);
      }
    });
  });

  it("west, the old street: five lights at a time 4 to 8 from its post, on its side, and two more nightshades while he is on it; back to the road's own numbers at the join lamp", () => {
    const { r } = atFork(4), s = () => r.state, g = s().game, o = s().origin, live = () => g.wisps.filter((w) => !g.away.has(w.id));
    const banks = g.scores[0]!, base = () => Math.min(BORDER.shades.most, BORDER.shades.start + Math.floor(g.scores[0]! / BORDER.shades.per));
    expect(live().length).toBeLessThanOrEqual(BORDER.wisps);
    expect(s().shades.length).toBe(base());
    r.debug("west");
    expect(s().branch).toBe(0);
    r.onTick();
    expect(s().shades.length).toBe(base() + BORDER.west.shades);
    expect(BORDER.west).toEqual({ wisps: 5, near: 4, far: 8, shades: 2 });
    const w3 = borderPost("W3"), post = r.borderView().lamps[w3]!;
    run(r, () => s().at === w3 && live().length === BORDER.west.wisps, 60);
    expect(s().at).toBe(w3);
    expect(live().length).toBe(5);
    expect(s().field.length).toBeGreaterThan(20);
    for (const q of s().field) {
      expect(dist(q, post)).toBeGreaterThanOrEqual(4);
      expect(dist(q, post)).toBeLessThanOrEqual(8);
      expect(q.x - o.x).toBeLessThan(BORDER_SPLIT);
    }
    for (const w of live()) expect(s().field.some((q) => q.x === w.pos.x && q.y === w.pos.y) || g.board.inBankZone(w.pos)).toBe(true);
    // On through W4 to the join lamp: the road's own four lights and band, and the two go.
    r.debug("lamp");
    run(r, () => s().at === borderPost("W4"), 60);
    expect(s().shades.length).toBe(base() + 2);
    r.debug("lamp");
    r.onTick();
    expect(s().next).toBe(borderPost("L5"));
    expect(s().shades.length).toBe(base());
    run(r, () => s().at === borderPost("L5") && live().length === BORDER.wisps, 60);
    expect(live().length).toBe(4);
    const l5 = r.borderView().lamps[borderPost("L5")]!;
    for (const q of s().field) expect(dist(q, l5)).toBeGreaterThanOrEqual(BORDER.band.near);
    expect(g.scores[0]).toBe(banks);
  });

  it("east, the arcade: three lights at a time 5 to 11 from its post, some past the wall, no more nightshades, and none crosses the wall but by an arch or round its ends", () => {
    const S = BORDER.shades, was = { start: S.start, most: S.most };
    S.start = S.most = 1;
    try {
      const { r } = atFork(4), s = () => r.state, g = s().game, o = s().origin, live = () => g.wisps.filter((w) => !g.away.has(w.id));
      r.debug("east");
      expect(s().branch).toBe(1);
      expect(BORDER.east).toEqual({ wisps: 3, near: 5, far: 11, shades: 0 });
      const e3 = borderPost("E3");
      run(r, () => s().at === e3, 60);
      expect(s().shades.length).toBe(1);
      expect(live().length).toBe(3);
      const post = r.borderView().lamps[e3]!, wallX = o.x + BORDER_ARCADE[0]![0];
      for (const q of s().field) {
        expect(dist(q, post)).toBeGreaterThanOrEqual(5);
        expect(dist(q, post)).toBeLessThanOrEqual(11);
        expect(q.x - o.x).toBeGreaterThan(BORDER_SPLIT);
      }
      expect(s().field.some((q) => q.x > wallX)).toBe(true);
      expect(s().field.some((q) => q.x < wallX)).toBe(true);
      // He stands on the street in the dark, level with the wall; a nightshade past the wall comes for him.
      for (const w of g.wisps) g.away.set(w.id, 1e9);
      const me = g.players[0]!, sh = s().shades[0]!, wall = new Set(BORDER_ARCADE.map((t) => `${o.x + t[0]},${o.y + t[1]}`));
      me.pos = me.prev = { x: wallX - 2, y: o.y + 7 };
      expect(r.run1View().dark).toBe(true);
      Object.assign(sh, { x: wallX + 2.5, y: o.y + 7, gone: -1, next: 0, on: false });
      let moved = 0, through = "";
      for (let i = 0; i < 80 && s().warmth === BORDER.warmth; i++) {
        const a = { x: sh.x, y: sh.y };
        r.onTick();
        if (sh.gone >= 0) break;
        for (let k = 0; k <= 20; k++) expect(wall.has(`${Math.round(a.x + ((sh.x - a.x) * k) / 20)},${Math.round(a.y + ((sh.y - a.y) * k) / 20)}`)).toBe(false);
        if (a.x !== sh.x || a.y !== sh.y) moved++;
        // Where it came past the wall's line: an arch's row, or beyond the wall's ends.
        if (a.x > wallX && sh.x <= wallX) through = wall.has(`${wallX},${Math.round((a.y + sh.y) / 2)}`) ? "wall" : "open";
      }
      expect(moved).toBeGreaterThan(5);
      expect(through).toBe("open");
      expect(s().warmth).toBeLessThan(BORDER.warmth);
    } finally {
      Object.assign(S, was);
    }
  });

  it("losing his warmth starts the whole road again: every lamp dark, he and Fen at the camp gate, his warmth whole, the nightshades and the lights as at a start, the branch open again; nothing said or scripted is played twice", () => {
    const { r, said } = atFork(11), s = () => r.state, o = s().origin;
    const lines = Object.values(BORDER.lines).map((l) => l.text);
    // The first try: the gate's ask, Fen's line, Rook's, and the small flame's.
    expect(said).toEqual([BORDER.lines.gate.text, BORDER.lines.first.text, BORDER.lines.full1.text, BORDER.lines.small.text]);
    r.debug("west");
    const w3 = borderPost("W3");
    run(r, () => s().at === w3, 60);
    expect(s().at).toBe(w3);
    expect(s().shades.length).toBeGreaterThan(BORDER.shades.start);
    said.length = 0;
    r.debug("lose");
    run(r, () => s().closing >= 0, 5);
    expect(s().closing).toBeGreaterThanOrEqual(0);
    run(r, () => s().closing < 0, 20);
    expect(s().tries).toBe(1);
    expect(s().warmth).toBe(BORDER.warmth);
    const v = r.borderView(), g = s().game;
    expect(v.lamps.map((l) => l.r)).toEqual(BORDER.posts.map(() => 0));
    expect(v.lamps.every((l) => l.fed === 0 && !l.small)).toBe(true);
    expect(v.at).toBe(-1);
    expect(v.branch).toBeUndefined();
    expect(v.fork).toBeUndefined();
    expect(v.banks).toBe(0);
    expect(s().path).toEqual([]);
    // Both back at the camp gate, in its light, the crew with them.
    const at = (id: number) => g.players.find((p) => p.id === id)!.pos, spot = (p: readonly [number, number]) => ({ x: o.x + Math.round(p[0]), y: o.y + Math.round(p[1]) });
    expect(at(1)).toEqual(spot(BORDER.rook));
    expect(at(2)).toEqual(spot(BORDER.fen0));
    expect(g.players.find((p) => p.name === BORDER.crew.outrider)!.pos).toEqual(spot(BORDER.crew0.outrider));
    expect(r.run1View().dark).toBe(false);
    // The nightshades as at the start, and the road's four lights in the first post's band.
    expect(s().shades.length).toBe(BORDER.shades.start);
    const live = g.wisps.filter((w) => !g.away.has(w.id)), l1 = v.lamps[0]!;
    expect(live.length).toBe(BORDER.wisps);
    for (const w of live) {
      expect(dist(w.pos, l1)).toBeGreaterThanOrEqual(BORDER.band.near);
      expect(dist(w.pos, l1)).toBeLessThanOrEqual(BORDER.band.far);
    }
    // The road again, by the other branch this time: the choice is open. Fen sets off without the ask; the second lamp is his usual flame.
    BORDER.auto.branch = 1;
    r.auto = true;
    try {
      const t0 = g.tick;
      run(r, () => s().at === 0, 60);
      expect(g.tick - t0).toBeLessThan(BORDER.fen.first);
      let small = false;
      run(r, () => ((small ||= !!r.borderView().lamps[1]!.small), s().fork || s().tries > 1), 3000);
      expect(s().tries).toBe(1);
      expect(s().fork).toBe(true);
      expect(small).toBe(false);
      expect(s().lamps[1]!.of).toBe(BORDER.banks);
      run(r, () => s().branch >= 0, 60);
      expect(s().branch).toBe(1);
      expect(said.filter((t) => lines.includes(t))).toEqual([]);
    } finally {
      BORDER.auto.branch = 0;
    }
  });

  it("the stand-in finishes the road by either branch, seed after seed", () => {
    try {
      for (const b of [0, 1]) {
        BORDER.auto.branch = b;
        for (const seed of [1, 2, 3, 4, 5, 6, 8, 9]) {
          const r = room(seed);
          r.auto = true;
          const n = run(r, () => !!r.state.end?.done, 6000);
          expect(r.state.end?.done, `branch ${b}, seed ${seed}: after ${n} ticks at lamp ${r.state.at}, ${r.state.tries} tries`).toBe(true);
          expect(ids(r.state.path), `branch ${b}, seed ${seed}`).toBe(b ? "L1 L2 E3 E4 L5" : "L1 L2 W3 W4 L5");
          // The last try's banks: ten, and the small flame's one more if this was the try it was played on.
          expect([BORDER.banks * 5, BORDER.banks * 5 + 1]).toContain(r.state.game.scores[0]);
        }
      }
    } finally {
      BORDER.auto.branch = 0;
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

  it("the walk afterwards: the lamps of one branch's road full (west unless the dial says east), no lights, no warmth rule; Outrider at his shoulder, the rest behind; the yard's apron ends it", () => {
    try {
      for (const b of [0, 1]) {
        BORDER.walk.branch = b;
        const r = new BorderRoom({ every: () => () => {} }, () => 9);
        r.walk = true;
        r.auto = true;
        r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
        const g = r.state.game, o = r.state.origin, me = g.players[0]!, out = g.players.find((p) => p.name === BORDER.crew.outrider)!;
        expect(g.wisps.length).toBe(0);
        expect(g.players.length).toBe(7);
        expect(r.borderView().walk).toBe(true);
        expect(r.borderView().branch).toBe(b);
        // Only the posts of that branch's road are lit.
        expect(r.borderView().lamps.map((l) => l.r)).toEqual(BORDER.posts.map((p) => (p.branch && p.branch !== (b ? "east" : "west") ? 0 : BORDER.lamp.full)));
        expect(r.run1View().shades.length).toBeGreaterThan(5);
        let far = 0, last = 0, sides = 0, dark = 0;
        const n = run(r, () => {
          if (g.tick > 6) far = Math.max(far, dist(me.pos, out.pos));
          for (const p of g.players) if (p !== me && p !== out) last = Math.max(last, dist(me.pos, p.pos));
          for (const s of r.run1View().shades) for (const p of r.storyView().dusk!.pools) expect(dist(s, p)).toBeGreaterThan(p.r);
          // He goes down the lit branch's street, in its light.
          const d = borderDown(me.pos.x - o.x, me.pos.y - o.y);
          if (d) sides |= 1 << d.branch;
          if (d && r.run1View().dark) dark++;
          return !!r.state.end?.done;
        }, 240);
        expect(r.state.end?.done, `branch ${b}: after ${n} ticks`).toBe(true);
        expect(me.pos.y - o.y).toBeGreaterThanOrEqual(BORDER.walk.apronRow);
        expect(sides).toBe(1 << b);
        expect(dark).toBe(0);
        // He walked the whole road in lamplight, with company.
        expect(r.state.warmth).toBe(BORDER.warmth);
        // (Outrider is a step further off for a moment where a post or the building's nose is in his way.)
        expect(far).toBeLessThanOrEqual(3);
        expect(last).toBeLessThan(14);
      }
    } finally {
      BORDER.walk.branch = 0;
    }
  });

  it("a recording plays back tick for tick, through the fork, a loss and the road begun again", () => {
    const r = room(21, true);
    r.auto = true;
    run(r, () => r.state.branch >= 0, 2000);
    for (let i = 0; i < 40; i++) r.onTick();
    r.debug("lose");
    for (let i = 0; i < 120; i++) r.onTick();
    expect(r.state.tries).toBeGreaterThanOrEqual(1);
    const rec = JSON.parse(JSON.stringify(r.rec!));
    expect(rec.steps).toBeGreaterThan(200);
    // Two seeds a try.
    expect(rec.seeds.length).toBeGreaterThanOrEqual(4);
    let bad = -1;
    const end = replayBorder(rec, (q, at) => {
      const f = rec.frames[at - 1]!, me = q.state.game.players[0]!.pos;
      if (bad < 0 && (f.rook[0] !== me.x || f.rook[1] !== me.y || f.lamp !== q.state.at || f.warmth !== q.state.warmth || f.tries !== q.state.tries)) bad = at;
    });
    expect(bad).toBe(-1);
    expect(end.state.tries).toBe(r.state.tries);
    expect(end.state.branch).toBe(r.state.branch);
  });
});
