import { describe, expect, it } from "vitest";
import { Mover, Tile } from "../src/engine/board.js";
import { RUN5, RUN5_BRIDGE, RUN5_SPOTS, RUN6, RUN6_PLACE, duskDist, duskHalf } from "../src/engine/wayside.js";
import { Run5Room, Run6Room, farSide, overWater } from "../src/server/wayside.js";

function room(seed: number) {
  const r = new Run5Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
}

describe("Part 2, run 5, the first wayside fire", () => {
  it("the board: the maps thread's waystation, everyone on open ground, the dusk shrinking from 24 to 3.5 over the glass", () => {
    const r = room(1), g = r.state.game, c = g.board.center;
    expect([g.board.width, g.board.height]).toEqual([41, 33]);
    for (const [x, y] of [RUN5.rook, RUN5.solenne, RUN5.fen].map(([x, y]) => [Math.round(x), Math.round(y)])) expect(g.board.passable({ x: c.x + x!, y: c.y + y! }, Mover.Walker)).toBe(true);
    for (const [x, y] of RUN5_SPOTS) expect(g.board.passable({ x: c.x + x, y: c.y + y }, Mover.Walker), `${x},${y}`).toBe(true);
    // The maps thread's own numbers for two spots.
    expect(duskDist(-10, -12)).toBeCloseTo(4.8, 1);
    expect(duskDist(16, -13)).toBeCloseTo(19.1, 1);
    expect(duskHalf(0)).toBe(24);
    expect(duskHalf(RUN5.glass)).toBe(3.5);
    expect(g.pullReach).toBe(RUN5.shard.reach);
    expect(r.state.shard).toBe(true);
  });

  it("the nightshades never stand on lit ground, and with the shard open the whole run nothing reaches him", () => {
    const r = room(3);
    for (let i = 0; i < RUN5.glass - 1; i++) {
      r.onTick();
      const v = r.run1View(), w = r.waysideView(), c = r.state.game.board.center;
      for (const s of v.shades) expect(duskDist(s.x - c.x, s.y - c.y)).toBeGreaterThanOrEqual(w.half - 0.01);
    }
    expect(r.state.warmth).toBe(RUN5.warmth);
  });

  it("the glass running out costs the fire and starts the round again", () => {
    const r = room(4);
    for (let i = 0; i < RUN5.glass && r.state.closing < 0; i++) r.onTick();
    expect(r.state.closing).toBeGreaterThan(0);
    expect(r.state.why).toBe("glass");
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.state.tries).toBe(1);
    expect(r.state.game.tick).toBeLessThan(10);
    expect(r.state.game.scores[0]).toBe(0);
  });

  it("a light resting in the dark sleeps and can't be pulled; his open pool wakes it; covered, he can't pull at all", () => {
    const r = room(5), g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
    // Far out in the scrub late in the glass, him far off.
    for (let i = 0; i < 150; i++) r.onTick();
    w.pos = w.prev = { x: c.x + 17, y: c.y - 14 };
    w.target = null;
    me.pos = me.prev = { x: c.x - 3, y: c.y };
    for (let i = 0; i < RUN5.sleep.dim + 1; i++) r.onTick();
    expect(r.state.asleep.has(w.id)).toBe(true);
    expect(g.inReach(me, w)).toBe(false);
    // He walks up to it, the shard open: it wakes.
    me.pos = me.prev = { x: c.x + 14, y: c.y - 12 };
    r.onTick();
    expect(r.state.asleep.has(w.id)).toBe(false);
    expect(g.inReach(me, w)).toBe(true);
    r.turnKey();
    expect(r.state.shard).toBe(false);
    expect(g.inReach(me, w)).toBe(false);
  });

  it("covered and out past the light, the nightshades come for him and take his warmth", () => {
    const r = room(6), g = r.state.game, c = g.board.center, me = g.players[0]!;
    for (let i = 0; i < 120; i++) r.onTick();
    r.turnKey();
    let lost = false;
    for (let i = 0; i < 70 && !lost; i++) {
      me.pos = me.prev = { x: c.x + 17, y: c.y + 2 };
      r.onTick();
      lost = r.state.closing >= 0;
    }
    expect(lost).toBe(true);
    expect(r.state.why).toBe("warmth");
  });

  it("the stand-in bot banks lights, and given a longer glass it lights the fire and the run ends", () => {
    const glass = RUN5.glass;
    const banks: number[] = [];
    let ended = 0;
    try {
      for (const seed of [11, 12, 13, 14, 15, 16]) {
        const r = room(seed);
        r.auto = true;
        for (let i = 0; i < RUN5.glass && !r.state.end; i++) r.onTick();
        banks.push(r.state.game.scores[0]!);
      }
      RUN5.glass = 500;
      for (const seed of [11, 12, 13]) {
        const r = room(seed);
        r.auto = true;
        for (let i = 0; i < 520 && !r.state.end?.done; i++) r.onTick();
        if (r.state.end?.done) ended++;
      }
    } finally {
      RUN5.glass = glass;
    }
    expect(banks.reduce((a, b) => a + b, 0) / banks.length).toBeGreaterThan(4);
    expect(ended).toBeGreaterThanOrEqual(2);
  });
});

describe("Part 2, run 6, the second wayside fire", () => {
  const room6 = (seed: number) => {
    const r = new Run6Room({ every: () => () => {} }, () => seed);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    return r;
  };

  it("the culvert: the brazier in the middle, everyone and every spot on open ground, the exits open, the water law on", () => {
    const r = room6(1), g = r.state.game, c = g.board.center;
    expect([g.board.width, g.board.height]).toEqual([49, 44]);
    expect(g.board.tile(c)).toBe(Tile.Brazier);
    for (const [x, y] of [RUN6.rook, RUN6.solenne, RUN6.fen0, ...RUN6_PLACE.spots, RUN6_PLACE.exits.A, RUN6_PLACE.exits.B, ...RUN6_PLACE.fenRoute].map(([x, y]) => [Math.round(x), Math.round(y)])) expect(g.board.passable({ x: c.x + x!, y: c.y + y! }, Mover.Walker), `${x},${y}`).toBe(true);
    expect(g.waterLawHere).toBe(true);
    // The stream is water and nobody walks it.
    expect(g.board.tile({ x: c.x - 18, y: c.y - 8 })).toBe(Tile.Water);
    expect(g.board.passable({ x: c.x - 18, y: c.y - 8 }, Mover.Walker)).toBe(false);
  });

  it("the boy carries lights from the reeds to the fire by himself, and they count", () => {
    const r = room6(2), g = r.state.game, c = g.board.center;
    RUN6.offspring.at = 1e9;
    try {
      // A light in his patch, the rest far off.
      g.wisps[0]!.pos = g.wisps[0]!.prev = { x: c.x - 12, y: c.y - 2 };
      for (const w of g.wisps.slice(1)) w.pos = w.prev = { x: c.x + 6, y: c.y + 18 };
      let carried = false;
      for (let i = 0; i < 80 && !g.scores[0]; i++) {
        r.onTick();
        if (r.state.carry === 0) carried = true;
      }
      expect(carried).toBe(true);
      expect(g.scores[0]).toBe(1);
    } finally {
      RUN6.offspring.at = 40;
    }
  });

  it("the offspring comes in by an exit at tick 40 and, with the shard open, comes for him: it reaching him costs the fire", () => {
    const r = room6(3);
    let came = -1;
    for (let i = 0; i < 200 && r.state.closing < 0; i++) {
      r.onTick();
      if (r.state.it && came < 0) came = r.state.game.tick;
    }
    expect(came).toBe(RUN6.offspring.at);
    expect(r.state.why).toBe("rook");
  });

  it("covered, it goes for the nearest food; if that is the light the boy carries, Solenne steps in for him and the fire goes", () => {
    const r = room6(4);
    // A retry, so the first round's opening (one light over the water, the rest kept back) is out of the way.
    r.debug("restart");
    const g = r.state.game, c = g.board.center;
    r.turnKey();
    // Everything far off but the boy's light; Rook out of the way by the brazier.
    for (const w of g.wisps) w.pos = w.prev = { x: c.x - 12, y: c.y - 2 };
    let saw: number | null = null;
    for (let i = 0; i < 250 && r.state.closing < 0; i++) {
      r.onTick();
      if (r.state.saved >= 0 && saw === null) saw = r.state.saved;
    }
    expect(saw).not.toBeNull();
    expect(r.state.why).toBe("fen");
  });
});

describe("the wayside fires: a pull a stone stops", () => {
  it("run 6: Rook on the rim pulling a light round the parapet's corner slips (the grey beam) instead of holding it still", () => {
    const r = new Run6Room({ every: () => () => {} }, () => 7);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    RUN6.offspring.at = 1e9;
    try {
      const g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
      for (const o of g.wisps.slice(1)) o.pos = o.prev = { x: c.x + 6, y: c.y + 18 };
      me.pos = me.prev = { x: c.x - 1, y: c.y - 2 };
      w.pos = w.prev = { x: c.x - 3, y: c.y - 3 };
      const at = { ...w.pos };
      let slipped = false;
      for (let t = 0; t < 8 && !slipped; t++) {
        g.command(me.id, t === 0 ? { action: { kind: "staff", wisp: w.id } } : {});
        r.onTick();
        slipped = me.slipped;
      }
      // The parapet's corner stops it: his staff slips (the grey beam) and the light stays where it was.
      expect(slipped).toBe(true);
      expect(me.slipped).toBe(true);
      expect([w.pos.x, w.pos.y]).toEqual([at.x, at.y]);
    } finally {
      RUN6.offspring.at = 40;
    }
  });
});

describe("run 6, v4: her one pull over the water", () => {
  const room6 = (seed: number) => {
    const r = new Run6Room({ every: () => () => {} }, () => seed);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    return r;
  };
  // Rook on the near bank, a light over the stream within his reach, the rest far off on the near side.
  const stage = (r: Run6Room) => {
    const g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
    for (const o of g.wisps.slice(1)) o.pos = o.prev = { x: c.x + 6, y: c.y + 18 };
    me.pos = me.prev = { x: c.x - 14, y: c.y };
    w.pos = w.prev = { x: c.x - 20, y: c.y };
    w.target = null;
    g.command(me.id, { action: { kind: "staff", wisp: w.id } });
    return { g, w };
  };

  it("his pull at a far-bank light stops at the bank; she pulls it over the water to the fire, where it banks; Fen stares, then holds his hand out", () => {
    const r = room6(8);
    const { g, w } = stage(r);
    const acts = new Set<string>();
    for (let i = 0; i < 30 && !g.scores[0]; i++) {
      r.onTick();
      for (const a of r.waysideView().acts ?? []) acts.add(`${a.id}:${a.act}`);
      if (r.state.sun && r.state.sun.banked < 0) expect(r.botView().wisps.find((q) => q.id === w.id)?.flying).toBe(true);
    }
    expect(r.state.sun?.wisp).toBe(w.id);
    expect(g.scores[0]).toBe(1);
    expect(g.tick).toBeLessThan(RUN6.offspring.at - RUN6.offspring.heard);
    for (let i = 0; i < 6; i++) {
      r.onTick();
      for (const a of r.waysideView().acts ?? []) acts.add(`${a.id}:${a.act}`);
    }
    for (const a of ["2:standup", "2:gloveoff", "2:sunpull", "2:gloveon", "2:sitdown", "3:stare", "3:reach"]) expect(acts.has(a), a).toBe(true);
    expect(r.waysideView().acts?.find((a) => a.id === 2)?.act).toBe("sit");
  });

  it("or: he goes for a light over the stream and the water law walks him toward the arch; she pulls it before he gets there", () => {
    const r = room6(12), g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
    for (const o of g.wisps.slice(1)) o.pos = o.prev = { x: c.x + 6, y: c.y + 18 };
    w.pos = w.prev = { x: c.x - 16, y: c.y + 9 };
    g.command(me.id, { action: { kind: "staff", wisp: w.id } });
    for (let i = 0; i < 20 && !r.state.sun; i++) r.onTick();
    expect(r.state.sun?.wisp).toBe(w.id);
  });

  it("once in the run: not again that round, and never on a retry", () => {
    const r = room6(9);
    stage(r);
    for (let i = 0; i < 20; i++) r.onTick();
    expect(r.state.sunSpent).toBe(true);
    const first = r.state.sun!.at;
    stage(r);
    for (let i = 0; i < 5; i++) r.onTick();
    expect(r.state.sun!.at).toBe(first);
    r.debug("restart");
    stage(r);
    for (let i = 0; i < 20; i++) r.onTick();
    expect(r.state.sun).toBeNull();
  });

  it("too late to land before the offspring is heard: no beat that round", () => {
    const r = room6(10), g = r.state.game, c = g.board.center;
    for (const o of g.wisps) o.pos = o.prev = { x: c.x + 6, y: c.y + 18 };
    for (let i = 0; i < 28; i++) r.onTick();
    stage(r);
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.state.sun).toBeNull();
  });
});

describe("run 5, v4: the stream, and her impatience", () => {
  const room5 = (seed: number, said: string[] = []) => {
    const r = new Run5Room({ every: () => () => {} }, () => seed);
    r.connect((m) => {
      if (m.t === "say") for (const l of m.lines) said.push(`${l.who}:${l.text}:${l.thought ? "thought" : ""}`);
    }).message(JSON.stringify({ t: "hello" }));
    return r;
  };

  it("half the spots are over the stream, the footbridge is the one way over, and a pull across the water walks him round (the water law)", () => {
    const r = room5(1), g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
    expect(RUN5_SPOTS.filter(([x, y]) => overWater(g.board, { x: c.x + x, y: c.y + y })).length).toBe(10);
    for (const [x, y] of RUN5_BRIDGE) expect(g.board.passable({ x: c.x + x, y: c.y + y }, Mover.Walker)).toBe(true);
    expect(g.board.tile({ x: c.x + 10, y: c.y })).toBe(Tile.Water);
    for (const o of g.wisps.slice(1)) o.pos = o.prev = { x: c.x - 14, y: c.y - 8 };
    me.pos = me.prev = { x: c.x + 8, y: c.y - 1 };
    w.pos = w.prev = { x: c.x + 14, y: c.y - 1 };
    w.target = null;
    g.command(me.id, { action: { kind: "staff", wisp: w.id } });
    for (let t = 0; t < 6; t++) r.onTick();
    // He sets off south for the footbridge, and the light stays over the water.
    expect(me.pos.y).toBeGreaterThan(c.y + 1);
    expect(overWater(g.board, w.pos)).toBe(true);
  });

  it("over the footbridge she turns to watch him; her \"...\" waits till the far light he brings home is near the fire; Fen looks from her to him; never on a retry", () => {
    const said: string[] = [];
    const r = room5(2, said), g = r.state.game, c = g.board.center, me = g.players[0]!, I = RUN5.impatience;
    const [bx, by] = RUN5_BRIDGE[0]!;
    me.pos = me.prev = { x: c.x + bx, y: c.y + by };
    r.onTick();
    expect(r.state.imp?.at).toBe(g.tick);
    const sol = () => r.waysideView().looks.find((l) => l.id === 2)!;
    expect([sol().x, sol().y]).toEqual([me.pos.x, me.pos.y]);
    // Over the bridge and pulling a far light: still no "...".
    const w = g.wisps.find((q) => farSide(g.board, 5, q.pos)) ?? g.wisps[0]!;
    w.pos = w.prev = { x: c.x + 14, y: c.y + 3 };
    me.pos = me.prev = { x: c.x + 15, y: c.y + 8 };
    g.command(me.id, { action: { kind: "staff", wisp: w.id } });
    for (let i = 0; i < 4; i++) r.onTick();
    expect(r.state.imp?.wisp).toBe(w.id);
    expect(said).toEqual([]);
    // Brought home to within reach of the rim: the "...", once.
    w.pos = w.prev = { x: c.x + I.near, y: c.y };
    r.onTick();
    expect(said).toEqual(["Solenne:...:thought"]);
    const looks: string[] = [];
    for (let i = 0; i < I.after; i++) {
      const v = r.waysideView(), fen = v.looks.find((l) => l.id === 3)!, s = g.players.find((p) => p.id === 2)!.pos;
      looks.push(fen.x === s.x && fen.y === s.y ? "her" : fen.x === me.pos.x && fen.y === me.pos.y ? "him" : "light");
      r.onTick();
    }
    expect(looks.indexOf("her")).toBeGreaterThanOrEqual(0);
    expect(looks.lastIndexOf("him")).toBeGreaterThan(looks.indexOf("her"));
    expect(r.state.imp?.done).toBeGreaterThan(0);
    // Then she looks back at the dark (east), not at him.
    const s = g.players.find((p) => p.id === 2)!.pos;
    expect(sol()).toEqual({ id: 2, x: s.x + 6, y: s.y });
    // A retry: over the bridge again, nothing.
    r.debug("restart");
    const g2 = r.state.game, me2 = g2.players[0]!;
    me2.pos = me2.prev = { x: c.x + bx, y: c.y + by };
    for (let i = 0; i < 6; i++) r.onTick();
    expect(r.state.imp).toBeNull();
    expect(said.length).toBe(1);
  });
});

describe("v4: the first round opens with one light over the water, so the beats come", () => {
  const make = (run: 5 | 6, seed: number) => {
    const r = run === 5 ? new Run5Room({ every: () => () => {} }, () => seed) : new Run6Room({ every: () => () => {} }, () => seed);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    return r;
  };
  it("run 5: every light of the first round over the stream, and each that comes back too, until he banks one; then as before; a retry opens the same way", () => {
    const farOnRetry: number[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = make(5, seed), g = r.state.game;
      const out = () => g.wisps.filter((w) => !g.away.has(w.id));
      expect(out().length, `seed ${seed}`).toBe(RUN5.wisps);
      for (const w of out()) expect(farSide(g.board, 5, w.pos), `seed ${seed}`).toBe(true);
      // One goes (as if eaten or banked elsewhere) and comes back: over the stream again while nothing is banked.
      const w0 = g.wisps[0]!;
      g.away.set(w0.id, g.tick + 1);
      for (let i = 0; i < 4; i++) r.onTick();
      expect(g.away.has(w0.id)).toBe(false);
      expect(farSide(g.board, 5, w0.pos)).toBe(true);
      // After a bank, they come in anywhere lit.
      g.scores[0] = 1;
      r.onTick();
      expect(r.state.game.wisps.length).toBe(RUN5.wisps);
      r.debug("restart");
      farOnRetry.push(r.state.game.wisps.filter((w) => farSide(r.state.game.board, 5, w.pos)).length);
    }
    for (const n of farOnRetry) expect(n).toBe(RUN5.wisps);
  });

  for (const run of [6] as const)
    it(`run ${run}: one opening light over the water, the nearest to him; the rest on his bank or kept back till her beat; a retry starts as before`, () => {
      const farOnRetry: number[] = [];
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const r = make(run, seed), g = r.state.game, me = g.players[0]!.pos, out = g.wisps.filter((w) => !g.away.has(w.id));
        const far = out.filter((w) => farSide(g.board, run, w.pos));
        expect(far.length, `seed ${seed}`).toBe(1);
        const d = (w: { pos: { x: number; y: number } }) => Math.hypot(w.pos.x - me.x, w.pos.y - me.y);
        for (const w of out) expect(d(w)).toBeGreaterThanOrEqual(d(far[0]!));
        // Any kept back come in once her beat starts.
        r.debug("sun");
        r.onTick();
        r.onTick();
        expect(g.wisps.filter((w) => !g.away.has(w.id)).length).toBe(g.wisps.length);
        r.debug("restart");
        farOnRetry.push(r.state.game.wisps.filter((w) => farSide(r.state.game.board, run, w.pos)).length);
      }
      expect(farOnRetry.some((n) => n !== 1)).toBe(true);
    });

  it("with the stand-in, both beats play in the first round", () => {
    let dots = 0, pulls = 0;
    for (const seed of [21, 22, 23, 24, 25, 26]) {
      const r5 = make(5, seed);
      r5.auto = true;
      for (let i = 0; i < RUN5.glass && !r5.state.imp; i++) r5.onTick();
      if (r5.state.imp) dots++;
      const r6 = make(6, seed);
      r6.auto = true;
      for (let i = 0; i < 40 && !r6.state.sun; i++) r6.onTick();
      if (r6.state.sun) pulls++;
    }
    expect(dots).toBeGreaterThanOrEqual(5);
    expect(pulls).toBeGreaterThanOrEqual(5);
  });
});
