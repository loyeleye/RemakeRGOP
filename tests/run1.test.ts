import { describe, expect, it } from "vitest";
import { Mover } from "../src/engine/board.js";
import { RUN1, run1Lit } from "../src/engine/run1.js";
import { Run1Room } from "../src/server/run1.js";

function room(seed: number) {
  const r = new Run1Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
}

describe("Part 2, run 1, the dark run", () => {
  it("the board: the brazier in the middle, Rook's wake spot and the lamps' gap on open floor", () => {
    const r = room(1), g = r.state.game, c = g.board.center;
    expect(g.board.width).toBe(41);
    expect(g.board.passable({ x: c.x + RUN1.rook[0], y: c.y + RUN1.rook[1] }, Mover.Walker)).toBe(true);
    expect(g.board.passable({ x: c.x + 1, y: c.y + 17 }, Mover.Walker)).toBe(true);
    expect(g.pullReach).toBe(RUN1.pullReach);
    expect(r.state.shades.length).toBe(RUN1.shades.start);
    expect(run1Lit(1)).toBe(2);
    expect(run1Lit(7)).toBe(9);
  });

  it("a Rook who stands in the dark loses his warmth to them, and the round starts again", () => {
    const r = room(2);
    let lost = false;
    for (let i = 0; i < 400 && !lost; i++) {
      r.onTick();
      if (r.state.closing >= 0) lost = true;
    }
    expect(lost).toBe(true);
    expect(r.state.warmth).toBe(0);
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.state.tries).toBe(1);
    expect(r.state.warmth).toBe(RUN1.warmth);
    expect(r.state.game.scores[0]).toBe(0);
  });

  it("a light pushed at the fire from any side goes in, round the rubble and the ring stones; one pushed past it does not", () => {
    let brushed: { x: number; y: number } | undefined;
    const push = (wx: number, wy: number, px: number, py: number, hold = 25) => {
      const r = room(5), g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
      me.pos = me.prev = { x: c.x + px, y: c.y + py };
      me.mode = "push";
      w.pos = w.prev = { x: c.x + wx, y: c.y + wy };
      for (const o of g.wisps.slice(1)) o.pos = o.prev = { x: c.x - 15, y: c.y + 15 };
      for (let t = 0; t < 25 && !g.scores[0]; t++) {
        r.state.shades.length = 0;
        g.command(me.id, { action: t < hold ? { kind: "staff", wisp: w.id } : { kind: "idle" } });
        r.onTick();
        const v = r.run1View().brushed;
        if (v) brushed = { x: v.x - c.x, y: v.y - c.y };
      }
      return g.scores[0]!;
    };
    // Straight at a ring stone, at the rubble beside the east and north lanes, and from a slant.
    for (const [wx, wy, px, py] of [[4, 4, 5, 5], [-5, -5, -6, -6], [6, 1, 7, 1], [-6, -1, -7, -1], [1, -6, 1, -7], [-1, 6, -1, 7], [5, 2, 7, 3], [-2, -7, -3, -8]] as const) expect(push(wx, wy, px, py), `${wx},${wy}`).toBe(1);
    // It brushed the ring stone it was aimed straight at, and the view sparks it.
    brushed = undefined;
    push(4, 4, 5, 5);
    expect(brushed).toEqual({ x: 3, y: 3 });
    // Let go after a tap, it goes as far as a plain push and stops short (Ladi, 11 Dec); held, it goes in.
    expect(push(3, 8, 3, 9, 1)).toBe(0);
    expect(push(3, 8, 3, 9)).toBe(1);
    // Side on to the fire: it goes along its line as ever, past the fire.
    expect(push(-4, 5, -6, 5)).toBe(0);
  });

  it("an average player lights it in a few tries; the lamps come and it hands on", () => {
    const wins: number[] = [], tries: number[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = room(seed);
      r.auto = true;
      let t = 0;
      while (!r.state.end?.done && t < 6000) r.onTick(), t++;
      expect(r.state.end?.done).toBe(true);
      wins.push(t);
      tries.push(r.state.tries + 1);
    }
    const av = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    console.log("run1: ticks", wins.join(","), "tries", tries.join(","), "avg tries", av(tries));
    expect(av(tries)).toBeLessThan(5);
  });

  it("they find him on the board: he is walked to the rim, four of the crew come up from the gap, Outrider looks at the net and speaks, the picture shows, he turns to Rook and speaks, and on", () => {
    const said: { who: string; text: string; draft?: boolean; player?: number }[] = [];
    const views: any[] = [];
    const r = new Run1Room({ every: () => () => {} }, () => 3);
    const link = r.connect((m: any) => {
      if (m.t === "say") said.push(...m.lines);
      if (m.t === "room") views.push(m.room.story);
    });
    link.message(JSON.stringify({ t: "hello" }));
    r.auto = true;
    let t = 0, sawPanel = 0, netLook = false, rookLook = false;
    const E = RUN1.end, b = r.state.game.board, c = b.center;
    // Every stop is open ground.
    for (const at of [E.rook, ...E.crew.map((k) => k.to)]) expect(b.passable({ x: c.x + at[0], y: c.y + at[1] }, Mover.Walker)).toBe(true);
    while (!r.state.end?.done && t < 6000) {
      r.onTick(), t++;
      const v = views.at(-1), p = r.state.panels;
      if (p) {
        sawPanel++;
        expect(v.panels.id).toBe("run1-b2");
        // The page answers after a few ticks.
        if (p.ticks >= 3) link.message(JSON.stringify({ t: "panels", done: p.n }));
      }
      const out = v?.run1?.end?.looks?.find((l: any) => l.id === 2);
      if (out && out.x === c.x + E.net[0] && out.y === c.y + E.net[1]) netLook = true;
      if (out && r.state.end?.turned !== undefined && out.x === r.state.game.players[0]!.pos.x) rookLook = true;
    }
    expect(r.state.end?.done).toBe(true);
    const g = r.state.game, me = g.players[0]!;
    expect([me.pos.x - c.x, me.pos.y - c.y]).toEqual(E.rook);
    expect(r.state.crew.map((w) => [w.x, w.y])).toEqual(E.crew.map((k) => k.to));
    // The rope; then he asks what fell, Rook says he did, and Outrider goes straight on.
    expect(said.map((l) => `${l.who}|${l.text}`)).toEqual([`Outrider|${E.lines[0]}`, `Outrider|${E.ask.text}`, `Rook|${E.fell.text}`, `Outrider|${E.far.text}`, `Outrider|${E.lines[1]}`]);
    // The two lines Ladi wrote or chose carry no draft mark; the rest of his do.
    expect(said.filter((l) => l.who === "Outrider").every((l) => l.player === 2 && !!l.draft === (l.text !== E.far.text && l.text !== E.ask.text))).toBe(true);
    expect(sawPanel).toBeGreaterThan(0);
    expect(netLook && rookLook).toBe(true);
    expect(views.at(-1).run1.end.untagged).toEqual([2, 3, 4, 5]);
    // The picture came between his two lines.
    const e = r.state.end!;
    expect(e.said! < e.still! && e.still! <= e.turned! && e.turned! < e.fell! && e.fell! < e.grin!).toBe(true);
  });

  it("with end.scene 0 the lamps come as lights only, as before", () => {
    RUN1.end.scene = 0;
    try {
      const r = room(2);
      r.auto = true;
      let t = 0;
      while (!r.state.end?.done && t < 6000) r.onTick(), t++;
      expect(r.state.end?.done).toBe(true);
      expect(r.state.crew.length).toBe(0);
      expect(r.state.end?.said).toBeUndefined();
    } finally {
      RUN1.end.scene = 1;
    }
  });
});
