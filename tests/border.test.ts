import { describe, expect, it } from "vitest";
import { Mover } from "../src/engine/board.js";
import { BORDER, BORDER_PLAN, BORDER_ROWS, borderDown, borderLit, borderOpen, borderPath, borderPost, borderTiles } from "../src/engine/border.js";
import { BORDER_ROUTES } from "../src/engine/border-board.js";
import { shrineById } from "../src/engine/maps.js";
import { BorderRoom, replayBorder } from "../src/server/border.js";

function room(seed: number, record = false, found: string[] = []) {
  const r = new BorderRoom({ every: () => () => {} }, () => seed, found);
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
const DEAD = ["A4", "A4b", "B5w", "C8", "D8"];
/** With no nightshades (nothing can take his warmth), and the dials put back after. */
function calm<T>(f: () => T): T {
  const S = BORDER.shades, was = { start: S.start, most: S.most, route: BORDER.auto.route };
  S.start = S.most = 0;
  try {
    return f();
  } finally {
    Object.assign(S, { start: was.start, most: was.most });
    BORDER.auto.route = was.route;
  }
}
/** A room at the first fork: the stand-in has filled L1 and L2, Fen waits, and Rook has chosen nothing. */
function atFork(seed: number, found: string[] = []) {
  const r = new BorderRoom({ every: () => () => {} }, () => seed, found), said: string[] = [];
  const link = r.connect((m) => m.t === "say" && said.push(...m.lines.map((l) => l.text)));
  link.message(JSON.stringify({ t: "hello" }));
  r.auto = true;
  run(r, () => r.state.at === 1, 2000);
  r.auto = false;
  // He stands by the fork's lamp as it fills.
  const me = r.state.game.players[0]!, o = r.state.origin, L2 = BORDER.posts[1]!;
  me.pos = me.prev = { x: o.x + Math.round(L2.pack[0]), y: o.y + Math.round(L2.pack[1]) };
  me.action = { kind: "idle" };
  r.debug("lamp");
  r.onTick();
  const walk = (to: { x: number; y: number }) => link.message(JSON.stringify({ t: "act", action: { kind: "walk", to } }));
  return { r, said, walk };
}
/** The lit posts' ids, in the board's order. */
const litIds = (r: BorderRoom) => BORDER.posts.filter((_, i) => r.state.lamps[i]!.lit).map((p) => p.id);

describe("Part 2, the border run: lighting the road with Fen", () => {
  it("the board: the maps thread's maze, 53 by 47; seventeen posts, the straight way eight lamps and the long way nine, five dead ends; each post reaches the next on foot; the buildings stop the eye", () => {
    const b = shrineById(BORDER.shrine).board, c = b.center;
    expect([b.width, b.height]).toEqual([53, 47]);
    expect(BORDER_ROWS.every((r) => r.length === 53)).toBe(true);
    const at = (p: readonly [number, number]) => ({ x: c.x + Math.round(p[0]), y: c.y + Math.round(p[1]) });
    expect(BORDER.posts.length).toBe(17);
    expect(ids(borderPath("straight"))).toBe("L1 L2 S3 S4 S5 S6 S7 L8");
    expect(ids(borderPath("long"))).toBe("L1 L2 S3 S4 B5e B6e S6 S7 L8");
    expect(ids(borderPath("A4"))).toBe("L1 L2 A3 A4");
    expect(ids(borderPath("C8"))).toBe("L1 L2 S3 S4 S5 S6 C7 C8");
    expect(BORDER.posts.filter((p) => p.deadEnd).map((p) => p.id).sort()).toEqual([...DEAD].sort());
    expect(BORDER_ROUTES.deadEnds.map((d) => d.at(-1))).toEqual(DEAD);
    for (const p of BORDER.posts) {
      expect(b.passable(at(p.tile), Mover.Walker), p.id).toBe(false);
      // A pull reaches past a post.
      expect(b.passable(at(p.tile), Mover.Sight), p.id).toBe(true);
      expect(Math.hypot(p.tile[0] - p.at[0], p.tile[1] - p.at[1]), p.id).toBeLessThan(0.8);
      for (const k of ["fen", "pack", "tend", "outrider"] as const) expect(b.passable(at(p[k]), Mover.Walker), `${p.id} ${k}`).toBe(true);
      for (const id of p.next) {
        const q = BORDER.posts[borderPost(id)]!;
        expect(q.parents, `${p.id} to ${id}`).toContain(p.id);
        // A street from it, and a way on foot from his spot here to his spot there.
        expect(q.street[p.id]!.length, `${p.id} to ${id}`).toBeGreaterThan(0);
        const way = b.walkPath(at(p.fen), at(q.fen));
        expect(way.at(-1) ?? at(p.fen), `${p.id} to ${id}`).toEqual(at(q.fen));
      }
      // The clue on the post itself: chalk on the crew's own way, bent at a dead end.
      if (BORDER_ROUTES.straight.includes(p.id)) expect(p.clue, p.id).toBe("chalk");
      if (p.deadEnd) expect(p.clue, p.id).toBe("bent");
    }
    // Coin lies past two of the dead ends.
    expect(BORDER.posts.filter((p) => p.coin).map((p) => p.id).sort()).toEqual(["A4", "C8"]);
    for (const p of BORDER.posts) if (p.coin) expect(b.passable(at(p.coin), Mover.Walker), p.id).toBe(true);
    // The buildings and the blockages are solid and tall; the well and the drop are low.
    expect(borderTiles("B").length).toBeGreaterThan(100);
    for (const t of [...borderTiles("B"), ...borderTiles("X")]) expect(b.passable(at(t), Mover.Sight)).toBe(false);
    for (const t of [...borderTiles("w"), ...borderTiles("v")]) {
      expect(b.passable(at(t), Mover.Walker)).toBe(false);
      expect(b.passable(at(t), Mover.Sight)).toBe(true);
    }
    expect(BORDER_PLAN.length).toBe(47);
  });

  it("which posts are open: none before the first lamp is full, then every unlit post with a full lamp before it; and how far down a post's street a tile is", () => {
    const none = () => false;
    expect(borderOpen(none, none)).toEqual([]);
    const full = (names: string[]) => (i: number) => names.includes(BORDER.posts[i]!.id);
    expect(ids(borderOpen(full(["L1"]), full(["L1"])))).toBe("L2");
    expect(ids(borderOpen(full(["L1", "L2"]), full(["L1", "L2"])).sort((a, b) => a - b))).toBe(ids([borderPost("S3"), borderPost("A3")].sort((a, b) => a - b)));
    // A lit lamp that is not full opens nothing.
    expect(ids(borderOpen(full(["L1", "L2"]), full(["L1"])))).toBe("");
    const s3 = borderPost("S3"), l2 = borderPost("L2"), st = BORDER.posts[s3]!.street.L2!;
    const first = borderDown(s3, l2, st[0]![0], st[0]![1])!, last = borderDown(s3, l2, st.at(-1)![0], st.at(-1)![1])!;
    expect(first.off).toBe(0);
    expect(last.down).toBeGreaterThan(first.down);
    expect(borderDown(s3, borderPost("L1"), 0, 0)).toBeNull();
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
      // (5 to 11 by walking: a little further as the crow flies only where the way is all diagonal.)
      expect(dist(q, post)).toBeGreaterThan(BORDER.lamp.fen);
      expect(dist(q, post)).toBeLessThanOrEqual(11 * Math.SQRT2);
    }
    expect(r.state.field.length).toBeGreaterThan(20);
  });

  it("the stand-in lights the straight way: eight lamps, the second one small the first time, every other post dark, and Fen looks back", () => {
    calm(() => {
      const r = room(7);
      r.auto = true;
      const seen: number[] = [];
      let small = false, forked = false;
      const n = run(r, () => {
        const v = r.state.game ? r.borderView() : null;
        if (v && v.at >= 0 && seen.at(-1) !== v.at) seen.push(v.at);
        if (v?.lamps[1]?.small) small = true;
        if (v?.fork) forked = true;
        return !!r.state.end?.done;
      }, 6000);
      expect(r.state.end?.done, `after ${n} ticks, at lamp ${r.state.at}`).toBe(true);
      expect(ids(seen)).toBe("L1 L2 S3 S4 S5 S6 S7 L8");
      expect(small).toBe(true);
      expect(forked).toBe(true);
      // Two banks a lamp, eight lamps, and the small flame's one more.
      expect(r.state.game.scores[0]).toBe(BORDER.banks * 8 + 1);
      const v = r.borderView();
      expect(v.lamps.map((l) => l.r)).toEqual(BORDER.posts.map((p) => (BORDER_ROUTES.straight.includes(p.id) ? BORDER.lamp.full : 0)));
      expect(v.end?.look).toBeGreaterThan(0);
      expect(v.found).toEqual([]);
    });
  });

  it("the end: the boy looks back and says nothing, Rook's line, the boy turns to him with a silent \"...\", then Outrider sends them to sleep, and only then does the piece go on", () => {
    calm(() => {
      const r = new BorderRoom({ every: () => () => {} }, () => 7), said: { who: string; text: string; quiet?: boolean }[] = [];
      r.connect((m) => m.t === "say" && said.push(...m.lines)).message(JSON.stringify({ t: "hello" }));
      r.debug("win");
      run(r, () => r.state.end?.look !== undefined, 200);
      r.onTick();
      expect(said.map((l) => l.text)).toEqual([]);
      const t0 = r.state.game.tick, fen = () => r.borderView().looks.find((l) => l.id === 2)!, rook = () => r.state.game.players.find((p) => p.id === 1)!.pos;
      run(r, () => said.some((l) => l.text === "..."), 200);
      expect([fen().x, fen().y]).toEqual([rook().x, rook().y]);
      run(r, () => !!r.state.end?.done, 400);
      expect(said.map((l) => [l.who, l.text])).toEqual([["Rook", BORDER.lines.steady.text], ["The boy", "..."], ["Outrider", BORDER.lines.done.text]]);
      expect(said[1]!.quiet).toBe(true);
      // Long enough to read them.
      expect((r.state.game.tick - t0) * 0.6).toBeGreaterThan(15);
    });
  });

  it("after the small lamp the boy waits by a full lamp until Rook is back in its light, turns to him, and then walks on; Rook's answer follows the boy's \"Like that?\"", () => {
    calm(() => {
      const { r, said } = atFork(11), s = () => r.state, o = s().origin;
      r.debug("pick");
      const s3 = borderPost("S3"), s4 = borderPost("S4");
      run(r, () => s().at === s3, 200);
      expect(said).toContain(BORDER.lines.small.text);
      expect(said).toContain(BORDER.lines.hold.text);
      expect(said.indexOf(BORDER.lines.hold.text)).toBeGreaterThan(said.indexOf(BORDER.lines.small.text));
      // Rook far off in the dark as S3 fills: the boy stays where he is and looks at the lamp, not at him.
      const me = s().game.players[0]!, fen = s().game.players[1]!, P = BORDER.posts[s3]!;
      me.pos = me.prev = { x: o.x + 1, y: o.y - 19 };
      me.action = { kind: "idle" };
      r.debug("lamp");
      const was = { ...fen.pos };
      for (let i = 0; i < 12; i++) r.onTick();
      expect(fen.pos).toEqual(was);
      expect(s().lamps[s4]!.lit).toBe(false);
      const look = () => r.borderView().looks.find((l) => l.id === 2)!;
      expect([look().x, look().y]).not.toEqual([me.pos.x, me.pos.y]);
      // Back in its light: he turns to Rook, and a moment later goes on to spark the next.
      me.pos = me.prev = { x: o.x + Math.round(P.pack[0]), y: o.y + Math.round(P.pack[1]) };
      r.onTick();
      expect([look().x, look().y]).toEqual([me.pos.x, me.pos.y]);
      run(r, () => s().lamps[s4]!.lit, 200);
      expect(s().lamps[s4]!.lit).toBe(true);
    });
  });

  it("the long way round: nine lamps, by the two old posts east of the square", () => {
    calm(() => {
      const r = room(3);
      r.debug("route:long");
      r.auto = true;
      const n = run(r, () => !!r.state.end?.done, 8000);
      expect(r.state.end?.done, `after ${n} ticks, at lamp ${r.state.at}`).toBe(true);
      expect(litIds(r).sort()).toEqual([...BORDER_ROUTES.long].sort());
    });
  });

  it("a dead end first: its lamps are lit and stay lit, Fen walks back to the fork and waits there, and the straight way still ends the run; the route dial takes only a real way", () => {
    calm(() => {
      const r0 = room(1);
      r0.debug("route:nowhere");
      expect(BORDER.auto.route).toBe("straight");
      r0.debug("route:S4");
      expect(BORDER.auto.route).toBe("straight");
      for (const end of DEAD) {
        const r = room(4);
        r.debug(`route:${end}`);
        expect(BORDER.auto.route).toBe(end);
        r.auto = true;
        const i = borderPost(end), back = borderPost(BORDER.posts[i]!.deadEnd!.turnBack);
        let n = run(r, () => r.state.lamps[i]!.lit && r.state.lamps[i]!.fed >= r.state.lamps[i]!.of, 8000);
        expect(r.state.lamps[i]!.fed, `${end}: after ${n} ticks at lamp ${r.state.at}`).toBe(r.state.lamps[i]!.of);
        // Nothing is open past it: Fen turns back to the fork it came from, and waits there.
        n = run(r, () => r.state.fork && r.state.waitAt === back, 400);
        expect(r.state.waitAt, `${end}: Fen back at ${BORDER.posts[back]!.id}`).toBe(back);
        const fen = r.state.game.players.find((p) => p.id === 2)!.pos, spot = BORDER.posts[back]!.fen, o = r.state.origin;
        run(r, () => dist(fen, { x: o.x + spot[0], y: o.y + spot[1] }) <= 2 || !r.state.fork, 200);
        n = run(r, () => !!r.state.end?.done, 8000);
        expect(r.state.end?.done, `${end}: after ${n} ticks at lamp ${r.state.at}, ${r.state.tries} tries`).toBe(true);
        expect(litIds(r).sort(), end).toEqual([...new Set([...BORDER_ROUTES.straight, ...ids(borderPath(end)).split(" ")])].sort());
      }
    });
  });

  it("a fork, by walking: with its lamp full Fen waits, and three tiles down a street picks its post, whichever it is; Fen walks there and sparks it", () => {
    calm(() => {
      for (const pick of ["S3", "A3"]) {
        const { r, walk } = atFork(5), s = () => r.state, o = s().origin, g = s().game, me = g.players[0]!;
        const k = borderPost(pick), l2 = borderPost("L2");
        expect(s().waitAt).toBe(l2);
        expect(ids([...s().open].sort((a, b) => a - b))).toBe(ids([borderPost("S3"), borderPost("A3")].sort((a, b) => a - b)));
        expect(r.borderView().open).toEqual(s().open);
        // Standing at the fork picks nothing.
        for (let i = 0; i < 20; i++) r.onTick();
        expect(s().fork).toBe(true);
        const st = BORDER.posts[k]!.street.L2!, far = st.find((q) => (borderDown(k, l2, q[0], q[1])?.down ?? 0) >= BORDER.fork.walk + 0.5) ?? st.at(-1)!;
        me.pos = me.prev = { x: o.x + st[0]![0], y: o.y + st[0]![1] };
        walk({ x: o.x + far[0], y: o.y + far[1] });
        run(r, () => !s().fork, 80);
        expect(s().fork, pick).toBe(false);
        expect(s().next, pick).toBe(k);
        run(r, () => s().at === k, 200);
        expect(s().at, pick).toBe(k);
      }
    });
  });

  it("coin on the floor past a dead end: seen once the lamp before it is lit, his for walking onto it, kept after a loss, and not lying there in a later sitting", () => {
    calm(() => {
      const r = room(6);
      r.debug("route:A4");
      r.auto = true;
      const a4 = borderPost("A4"), a3 = borderPost("A3"), P = BORDER.posts[a4]!;
      expect(r.borderView().coins).toEqual([]);
      run(r, () => r.state.lamps[a3]!.lit, 6000);
      expect(r.borderView().coins.map((c) => c.id)).toEqual(["A4"]);
      run(r, () => r.state.lamps[a4]!.lit, 3000);
      r.auto = false;
      const g = r.state.game, me = g.players[0]!, o = r.state.origin;
      const coin = { x: o.x + Math.round(P.coin![0]), y: o.y + Math.round(P.coin![1]) };
      me.pos = me.prev = { ...coin };
      r.onTick();
      expect(r.borderView().found).toEqual(["A4"]);
      expect(r.borderView().coins).toEqual([{ id: "A4", ...coin, got: true }]);
      // A loss: the road starts again, and the coin is still his.
      r.debug("lose");
      run(r, () => r.state.closing >= 0, 5);
      run(r, () => r.state.closing < 0, 20);
      expect(r.state.tries).toBe(1);
      expect(r.borderView().found).toEqual(["A4"]);
      // A later sitting, told what he found: it does not lie there again.
      const again = atFork(6, ["A4"]).r;
      again.debug("route:A4");
      again.auto = true;
      run(again, () => again.state.lamps[a4]!.lit, 6000);
      expect(again.state.lamps[a4]!.lit).toBe(true);
      expect(again.borderView().coins).toEqual([]);
      expect(again.borderView().found).toEqual(["A4"]);
    });
  });

  it("losing his warmth starts the whole road again: every lamp dark, he and Fen at the camp gate, his warmth whole, the nightshades and the lights as at a start, every choice open again; nothing said or scripted is played twice", () => {
    const { r, said } = atFork(11), s = () => r.state, o = s().origin;
    const lines = Object.values(BORDER.lines).map((l) => l.text);
    // The first try: the gate's ask, Fen's line, Rook's, and the small flame's.
    expect(said).toEqual([BORDER.lines.gate.text, BORDER.lines.first.text, BORDER.lines.full1.text, BORDER.lines.small.text]);
    r.debug("pick");
    const s3 = borderPost("S3");
    run(r, () => s().at === s3, 200);
    expect(s().at).toBe(s3);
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
    expect(v.fork).toBeUndefined();
    expect(v.open).toBeUndefined();
    expect(v.banks).toBe(0);
    expect(s().path).toEqual([]);
    // Both back at the camp gate, in its light, the crew with them.
    const at = (id: number) => g.players.find((p) => p.id === id)!.pos, spot = (p: readonly [number, number]) => ({ x: o.x + Math.round(p[0]), y: o.y + Math.round(p[1]) });
    expect(at(1)).toEqual(spot(BORDER.rook));
    expect(at(2)).toEqual(spot(BORDER.fen0));
    expect(g.players.find((p) => p.name === BORDER.crew.outrider)!.pos).toEqual(spot(BORDER.crew0.outrider));
    expect(r.run1View().dark).toBe(false);
    // The nightshades as at the start, and the road's lights out by the first post.
    expect(s().shades.length).toBe(BORDER.shades.start);
    const live = g.wisps.filter((w) => !g.away.has(w.id));
    expect(live.length).toBe(BORDER.wisps);
    // The road again: Fen sets off without the ask; the second lamp is his usual flame; the fork is open as before.
    r.auto = true;
    const t0 = g.tick;
    run(r, () => s().at === 0, 60);
    expect(g.tick - t0).toBeLessThan(BORDER.fen.first);
    let small = false;
    run(r, () => ((small ||= !!r.borderView().lamps[1]!.small), s().fork), 6000);
    expect(s().fork).toBe(true);
    expect(small).toBe(false);
    expect(s().lamps[1]!.of).toBe(BORDER.banks);
    expect(said.filter((t) => lines.includes(t))).toEqual([]);
  });

  it("the stand-in finishes the road with the nightshades about, seed after seed, by the straight way and the long", () => {
    const was = BORDER.auto.route;
    try {
      for (const way of ["straight", "long"] as const) {
        for (const seed of [1, 2, 3, 5, 8]) {
          const r = room(seed);
          r.debug(`route:${way}`);
          r.auto = true;
          const n = run(r, () => !!r.state.end?.done, 12000);
          expect(r.state.end?.done, `${way}, seed ${seed}: after ${n} ticks at lamp ${r.state.at}, ${r.state.tries} tries`).toBe(true);
          expect(litIds(r).sort(), `${way}, seed ${seed}`).toEqual([...BORDER_ROUTES[way]].sort());
        }
      }
    } finally {
      BORDER.auto.route = was;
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

  it("the walk afterwards: the lamps he lit full (the straight way's if it is not told; a dead end's too if he lit them), no lights, no warmth rule; Outrider at one shoulder and the boy at the other, the rest behind; at the yard's apron the cook speaks to the boy, Rook thinks, and it ends", () => {
    for (const route of [[], BORDER_ROUTES.long, [...BORDER_ROUTES.straight, "A3", "A4"]]) {
      const r = new BorderRoom({ every: () => () => {} }, () => 9);
      r.walk = true;
      r.auto = true;
      r.route = route;
      const said: { who: string; text: string; thought?: boolean; draft?: boolean }[] = [];
      r.connect((m) => m.t === "say" && said.push(...m.lines)).message(JSON.stringify({ t: "hello" }));
      const g = r.state.game, o = r.state.origin, me = g.players[0]!, out = g.players.find((p) => p.name === BORDER.crew.outrider)!, boy = g.players.find((p) => p.name === "The boy")!;
      const lit = route.length ? route : BORDER_ROUTES.straight;
      expect(g.wisps.length).toBe(0);
      expect(g.players.length).toBe(7);
      expect(r.borderView().walk).toBe(true);
      expect(r.borderView().coins).toEqual([]);
      expect(r.borderView().lamps.map((l) => l.r)).toEqual(BORDER.posts.map((p) => (lit.includes(p.id) ? BORDER.lamp.full : 0)));
      expect(r.run1View().shades.length).toBeGreaterThan(5);
      let far = 0, dark = 0, boyFar = 0;
      const n = run(r, () => {
        if (g.tick > 6) far = Math.max(far, dist(me.pos, out.pos));
        if (g.tick > 6 && !r.state.end) boyFar = Math.max(boyFar, dist(me.pos, boy.pos));
        if (!r.state.end) expect(said).toEqual([]);
        for (const s of r.run1View().shades) for (const p of r.storyView().dusk!.pools) expect(dist(s, p)).toBeGreaterThan(p.r);
        if (r.run1View().dark) dark++;
        return !!r.state.end?.done;
      }, 400);
      expect(r.state.end?.done, `${route.join(" ")}: after ${n} ticks`).toBe(true);
      expect(me.pos.y - o.y).toBeGreaterThanOrEqual(BORDER.walk.apronRow);
      // He walked the whole road in lamplight, with company.
      expect(dark).toBe(0);
      expect(r.state.warmth).toBe(BORDER.warmth);
      expect(far).toBeLessThanOrEqual(4);
      // The boy kept at his side the whole way, not at the back of the file.
      expect(boyFar).toBeLessThanOrEqual(4);
      expect(said.map((l) => [l.who, l.text, l.thought, l.draft])).toEqual([["The cook", BORDER.walk.lines.cook.text, undefined, undefined], ["Rook", "One fire, then three nights' walking.", true, undefined]]);
    }
  });

  it("a recording plays back tick for tick, through a fork, a loss and the road begun again", () => {
    const r = room(21, true);
    r.auto = true;
    run(r, () => r.state.at >= 2, 3000);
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
    expect(end.state.at).toBe(r.state.at);
  });
});
