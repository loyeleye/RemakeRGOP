import { describe, expect, it } from "vitest";
import { Mover } from "../src/engine/board.js";
import { RUN5, RUN5_SPOTS, duskDist, duskHalf } from "../src/engine/wayside.js";
import { Run5Room } from "../src/server/wayside.js";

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
