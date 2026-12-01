import { describe, expect, it } from "vitest";
import { Mover, Tile } from "../src/engine/board.js";
import { RUN5, RUN5_SPOTS, RUN6, RUN6_PLACE, duskDist, duskHalf } from "../src/engine/wayside.js";
import { Run5Room, Run6Room } from "../src/server/wayside.js";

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
    const r = room6(4), g = r.state.game, c = g.board.center;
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
