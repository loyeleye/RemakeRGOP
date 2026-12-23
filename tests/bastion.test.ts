import { describe, expect, it } from "vitest";
import { Board, DIRS, Mover, Tile, cheb, pt, type Pt } from "../src/engine/board.js";
import { BOT_EASY, BOT_HARD, botCommand, simulatePull } from "../src/engine/bot.js";
import { Game, PULL_REACH, type JoinSpec } from "../src/engine/game.js";
import { shrineFor } from "../src/engine/maps.js";

// The new Old Bastion (tools/old-bastion-plan.py).
const crew = (n: number): JoinSpec[] => Array.from({ length: n }, (_, i) => ({ id: i + 1, guild: i as JoinSpec["guild"], name: `P${i}` }));
const fort = (teams: number) => shrineFor("bastion-star", teams);
/** A corner tile of the ring in the quarter (sx, sy), and the middle of its slab. */
const corner = (b: Board, sx: number, sy: number) => pt(b.center.x + 6 * sx, b.center.y + 7 * sy);
const slab = (b: Board, sx: number, sy: number) => pt(b.center.x + 10 * sx, b.center.y + 10 * sy);
/** Steps on foot from a tile to every other. */
function walk(b: Board, from: Pt): Map<string, number> {
  const d = new Map([[`${from.x},${from.y}`, 0]]), q = [from];
  for (const p of q)
    for (const v of DIRS) {
      const n = pt(p.x + v.x, p.y + v.y), k = `${n.x},${n.y}`;
      if (d.has(k) || !b.canStep(p, v.x, v.y, Mover.Walker)) continue;
      d.set(k, d.get(`${p.x},${p.y}`)! + 1);
      q.push(n);
    }
  return d;
}

describe("the broken star fort", () => {
  it.each([2, 3, 4])("with %i guilds: every guild starts as far from the fire, and can reach all the ground with the corners shut", (teams) => {
    const g = new Game(fort(teams), crew(teams), 1), b = g.board, c = b.center, starts = g.shrine.starts.map((s) => s[0]!);
    expect(starts).toHaveLength(teams);
    const near = starts.map((s) => {
      const d = walk(b, s);
      b.tiles.forEach((t, i) => {
        if ([Tile.Floor, Tile.High, Tile.Low, Tile.Stair, Tile.Plate].includes(t)) expect(d.has(`${i % b.width},${Math.floor(i / b.width)}`)).toBe(true);
      });
      return Math.min(...[...d].filter(([k]) => { const [x, y] = k.split(",").map(Number); return cheb(pt(x!, y!), c) <= 4; }).map(([, n]) => n));
    });
    expect(new Set(near).size).toBe(1);
  });

  it.each([2, 4])("with %i guilds the board is the same turned round", (teams) => {
    const b = fort(teams).board, c = b.center;
    const turn = teams === 4 ? (p: Pt) => pt(c.x - (p.y - c.y), c.y + (p.x - c.x)) : (p: Pt) => pt(2 * c.x - p.x, 2 * c.y - p.y);
    b.tiles.forEach((t, i) => expect(b.tile(turn(pt(i % b.width, Math.floor(i / b.width))))).toBe(t));
  });

  it("a slab sinks its own corner at a step, for anyone, and it stays down 10 ticks after the last foot leaves", () => {
    const g = new Game(fort(2), crew(2), 1), b = g.board, away = pt(b.center.x + 13, b.center.y);
    g.players[1]!.pos = away;
    const isOpen = (sx: number, sy: number) => b.tile(corner(b, sx, sy)) === Tile.Gate;
    expect([isOpen(-1, -1), isOpen(1, 1)]).toEqual([false, false]);
    g.players[0]!.pos = slab(b, -1, -1);
    g.step();
    expect([isOpen(-1, -1), isOpen(1, -1), isOpen(-1, 1), isOpen(1, 1)]).toEqual([true, false, false, false]);
    // A rival can walk through it.
    expect(b.passable(corner(b, -1, -1), Mover.Walker)).toBe(true);
    g.players[0]!.pos = pt(b.center.x - 13, b.center.y);
    for (let k = 0; k < 10; k++) {
      g.step();
      expect(isOpen(-1, -1)).toBe(true);
    }
    g.step();
    expect(isOpen(-1, -1)).toBe(false);
  });

  it("while a corner is down the two arches beside it are shut, and the far two stay open", () => {
    const g = new Game(fort(2), crew(2), 1), b = g.board, c = b.center;
    const shut = () => [[0, -7], [-7, 0], [7, 0], [0, 7]].map(([x, y]) => [-2, -1, 0, 1, 2].every((k) => b.tile(pt(c.x + x! + (x ? 0 : k), c.y + y! + (x ? k : 0))) === Tile.Wall));
    for (const w of g.wisps) (w.pos = pt(c.x + 12, c.y)), (w.target = null);
    g.players[1]!.pos = pt(c.x + 13, c.y);
    g.players[0]!.pos = slab(b, -1, -1);
    g.step();
    expect(shut()).toEqual([true, true, false, false]);
    g.players[0]!.pos = pt(c.x - 13, c.y);
    for (let k = 0; k < 11; k++) g.step();
    expect(shut()).toEqual([false, false, false, false]);
  });

  it("stone never rises under anyone, but shuts behind them; and the fire can be reached whichever slabs are down", () => {
    const g = new Game(fort(4), crew(4), 1), b = g.board, c = b.center, arch = pt(c.x, c.y - 7);
    for (const w of g.wisps) (w.pos = pt(c.x + 12, c.y)), (w.target = null);
    const away = [pt(c.x + 13, c.y), pt(c.x - 13, c.y), pt(c.x, c.y + 13)];
    g.players.forEach((p, i) => (p.pos = i === 0 ? slab(b, -1, -1) : i === 1 ? arch : away[i - 2]!));
    g.step();
    expect([b.tile(arch), b.tile(pt(arch.x + 1, arch.y))]).toEqual([Tile.Floor, Tile.Wall]);
    g.players[1]!.pos = pt(c.x, c.y - 5);
    g.step();
    expect(b.tile(arch)).toBe(Tile.Wall);
    const quarters: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let mask = 1; mask < 16; mask++) {
      const h = new Game(fort(4), crew(4), 1);
      h.players.forEach((p, i) => (p.pos = mask & (1 << i) ? slab(h.board, ...quarters[i]!) : pt(c.x + 14, c.y)));
      h.step();
      const d = walk(h.board, h.shrine.starts[0]![0]!);
      expect(d.has(`${c.x + 4},${c.y}`)).toBe(true);
    }
  });

  it("a corner never rises under anyone, or under a wisp", () => {
    const g = new Game(fort(2), crew(2), 1), b = g.board, gap = corner(b, 1, 1), out = pt(b.center.x - 13, b.center.y);
    g.players[1]!.pos = pt(b.center.x + 13, b.center.y);
    g.players[0]!.pos = slab(b, 1, 1);
    g.step();
    g.players[0]!.pos = gap;
    for (let k = 0; k < 25; k++) g.step();
    expect(b.tile(gap)).toBe(Tile.Gate);
    g.players[0]!.pos = out;
    g.wisps[0]!.pos = gap;
    g.wisps[0]!.target = null;
    g.step();
    expect(b.tile(gap)).toBe(Tile.Gate);
    g.wisps[0]!.pos = pt(b.center.x, b.center.y - 10);
    g.step();
    expect(b.tile(gap)).toBe(Tile.Wall);
  });

  it.each([2, 3, 4])("with %i guilds: each angle spot can be pulled to the fire from beside it, with the corners shut", (teams) => {
    const s = fort(teams), b = new Game(s, crew(teams), 1).board, c = b.center;
    expect(s.alcoves).toHaveLength(teams === 3 ? 3 : 4);
    for (const spot of s.alcoves) {
      const from: Pt[] = [];
      for (let y = -6; y <= 6; y++)
        for (let x = -6; x <= 6; x++) {
          const p = pt(c.x + x, c.y + y);
          if (cheb(p, c) < 3 || cheb(p, spot) > PULL_REACH || !b.passable(p, Mover.Walker) || !b.canSee(p, spot)) continue;
          if (cheb(simulatePull(b, p, spot).end, c) <= 4) from.push(p);
        }
      expect(from.length).toBeGreaterThan(0);
    }
  });

  it("a Hard bot goes by a slab when that is quicker; an Easy one doesn't", () => {
    // Just outside the slab, off on a walk to the far side of the ring's corner.
    const trip = (style: typeof BOT_HARD) => {
      const g = new Game(fort(2), crew(2), 1), b = g.board, c = b.center, me = g.players[0]!;
      me.pos = pt(c.x - 12, c.y - 12);
      g.players[1]!.pos = pt(c.x + 13, c.y);
      for (const w of g.wisps) if (w.guild === 0) (w.pos = pt(c.x - 9, c.y - 8)), (w.target = null);
      let stepped = false, x = 7;
      const rand = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
      for (let k = 0; k < 14; k++) {
        const cmd = botCommand(g, 1, style, rand);
        if (cmd) g.command(1, cmd);
        g.step();
        stepped ||= b.tile(me.pos) === Tile.Plate && b.tile(corner(b, -1, -1)) === Tile.Gate;
      }
      return stepped;
    };
    expect(trip(BOT_HARD)).toBe(true);
    expect(trip(BOT_EASY)).toBe(false);
  });
});
