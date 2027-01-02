import { describe, expect, it } from "vitest";
import { Mover, Tile, pt, samePt } from "../src/engine/board.js";
import { FROSTFIRE, snapAt, stoneTurn } from "../src/engine/frostfire.js";
import { Game, type JoinSpec } from "../src/engine/game.js";
import { shrineFor } from "../src/engine/maps.js";

const roster = [{ id: 1, name: "A", guild: 0 }, { id: 2, name: "B", guild: 1 }] as unknown as JoinSpec[];
const make = (seed = 1) => new Game(shrineFor("bramble-mere", 2), roster, seed);
type G = ReturnType<typeof make>;
const off = (g: G, x: number, y: number) => pt(g.board.center.x + x, g.board.center.y + y);
/** Every other wisp well out of the way, and this one here. */
const only = (g: G, id: number, x: number, y: number) => {
  for (const w of g.wisps) if (!g.frostfire!.strays.has(w.id)) (w.pos = w.prev = off(g, 0, 23)), (w.target = null);
  const w = g.wisps[id]!;
  w.pos = w.prev = off(g, x, y);
  return w;
};
const charge = (g: G, kind: "fire" | "ice") => g.frostfire!.charges.set(1, { kind, uses: 3 });
const way = (g: G, from: { x: number; y: number }, to: { x: number; y: number }) => {
  const w = g.board.walkPath(from, to);
  return w.length && samePt(w.at(-1)!, to) ? w.length : Infinity;
};

describe("Bramble Mere: fire and ice stones", () => {
  it("is the same for both guilds, and there is always a way in on foot", () => {
    const g = make(), b = g.board, n = b.tiles.length;
    b.tiles.forEach((t, i) => expect(b.tiles[n - 1 - i]).toBe(t));
    const [a, z] = [way(g, off(g, -22, 0), off(g, -2, 0)), way(g, off(g, 22, 0), off(g, 2, 0))];
    expect(a).toBe(z);
    expect(a).toBeLessThan(45);
  });

  it("wakes east and west, then north and south, and charges whoever waits by an awake stone", () => {
    expect(stoneTurn(1).pair).toBe(0);
    expect(stoneTurn(FROSTFIRE.turn).pair).toBe(1);
    const g = make(), me = g.players[0]!, other = g.players[1]!;
    me.pos = off(g, -18, -9);
    other.pos = off(g, 9, -18); // a north stone, asleep
    for (let i = 0; i < FROSTFIRE.charge + 1; i++) g.step();
    expect(g.frostfire!.charges.get(1)).toEqual({ kind: "fire", uses: 3 });
    expect(g.frostfire!.charges.has(2)).toBe(false);
  });

  it("burns a gap of 2 to 5 tiles right through the ring, which grows back", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = make(seed), a = seed * 0.157 + 0.3;
      const w = only(g, 0, Math.round(Math.cos(a) * 14), Math.round(Math.sin(a) * 14));
      if (g.board.tile(w.pos) !== Tile.Floor) continue;
      const shut = g.board.tiles.filter((t) => t === Tile.Hedge).length;
      g.frostfire!.lit.set(w.id, { kind: "fire", until: 99 });
      g.step();
      if (g.frostfire!.lit.has(w.id)) continue; // beside the gap that is always there
      for (let i = 0; i < 6; i++) g.step();
      const burnt = shut - g.board.tiles.filter((t) => t === Tile.Hedge).length;
      expect(burnt).toBeGreaterThan(0);
      expect(burnt).toBeLessThanOrEqual(16);
      const out = pt(off(g, Math.round(Math.cos(a) * 19), 0).x, off(g, 0, Math.round(Math.sin(a) * 19)).y);
      expect(way(g, w.pos, out), `seed ${seed}`).toBeLessThan(14);
      for (const q of g.players) q.pos = off(g, 0, 22);
      w.pos = off(g, 0, 23);
      for (let i = 0; i < FROSTFIRE.regrow + 6; i++) g.step();
      expect(g.board.tiles.filter((t) => t === Tile.Hedge).length).toBe(shut);
    }
  });

  it("freezes a path you can walk on behind a frosted wisp, which melts and floats you ashore", () => {
    const g = make(), me = g.players[0]!;
    me.pos = off(g, -4, 0);
    const w = only(g, 0, -12, 0);
    expect(way(g, off(g, -12, 1), off(g, -3, 0))).toBeGreaterThan(12);
    charge(g, "ice");
    g.command(1, { action: { kind: "staff", wisp: w.id } });
    for (let i = 0; i < 8; i++) g.step();
    expect(way(g, off(g, -12, 1), off(g, -3, 0))).toBeLessThan(11);
    expect(g.frostfire!.charges.get(1)!.uses).toBe(2);
    g.command(1, { action: { kind: "idle" } });
    me.pos = off(g, -8, 0);
    expect(g.board.tile(me.pos)).toBe(Tile.Rime);
    for (let i = 0; i < FROSTFIRE.ice + 8; i++) g.step();
    expect(g.board.tile(off(g, -8, 0))).toBe(Tile.Water);
    expect(g.board.passable(me.pos, Mover.Walker)).toBe(true);
  });

  it("holds strays fast until fire reaches them, then anyone can pull one", () => {
    const g = make(), f = g.frostfire!, id = [...f.trapped.keys()][0]!, stray = g.wisps[id]!;
    const at = { ...stray.pos };
    expect(f.trapped.size).toBe(2);
    for (let i = 0; i < 5; i++) g.step();
    expect(stray.pos).toEqual(at);
    for (const p of g.players) expect(g.canAffect(p, stray)).toBe(false);
    const w = g.wisps[0]!;
    w.pos = w.prev = pt(at.x + 1, at.y);
    f.lit.set(w.id, { kind: "fire", until: 99 });
    g.step();
    expect(f.trapped.has(id)).toBe(false);
    for (const p of g.players) expect(g.canAffect(p, stray)).toBe(true);
  });

  it("freezes the whole lake twice in a timed round, with a warning, and fire still makes holes in it", () => {
    const starts = Array.from({ length: 200 }, (_, t) => t + 1).filter((t) => snapAt(t)?.left === FROSTFIRE.snap);
    expect(starts).toEqual([65, 145]);
    expect(snapAt(64)).toEqual({ in: 1, left: 0 });
    const g = make(), water = () => g.board.tiles.filter((t) => t === Tile.Water).length, all = water();
    while (g.tick < 66) g.step();
    expect(water()).toBe(0);
    const w = only(g, 0, -8, 0);
    g.frostfire!.lit.set(w.id, { kind: "fire", until: 99 });
    g.step();
    g.step();
    expect(water()).toBeGreaterThan(3);
    while (g.tick < 65 + FROSTFIRE.snap + 1) g.step();
    expect(water()).toBe(all);
  });
});
