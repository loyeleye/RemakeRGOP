import { describe, expect, it } from "vitest";
import { DIRS, Mover, Tile, pt, type Pt } from "../src/engine/board.js";
import { Game, type Guild } from "../src/engine/game.js";
import { shrineFor, shrineById } from "../src/engine/maps.js";
import { castleStairs } from "../src/client/castleView.js";

const crew = (teams: number) => Array.from({ length: teams }, (_, i) => ({ id: i + 1, guild: i as Guild, name: "ABCD"[i]! }));
const seats = [2, 3, 4];
/** Steps from a place to every tile, with the board as it is now. */
function walk(g: Game, from: Pt): Int32Array {
  const b = g.board, d = new Int32Array(b.tiles.length).fill(-1), q = [from];
  d[from.y * b.width + from.x] = 0;
  for (let k = 0; k < q.length; k++) {
    const p = q[k]!;
    for (const { x, y } of DIRS) {
      const n = pt(p.x + x, p.y + y), i = n.y * b.width + n.x;
      if (d[i] !== -1 || !b.canStep(p, x, y, Mover.Walker)) continue;
      d[i] = d[p.y * b.width + p.x]! + 1;
      q.push(n);
    }
  }
  return d;
}

describe("Castle Rise (new)", () => {
  it("has a layout for two, three and four guilds, each with its gates", () => {
    for (const teams of seats) {
      const s = shrineFor("castle-keep", teams), gates = s.board.tiles.filter((t) => t === Tile.Gate).length;
      expect([s.id, s.teams, s.starts.length, gates, s.alcoves.length]).toEqual(["castle-keep", teams, teams, teams === 3 ? 9 : 12, teams === 3 ? 2 : 4]);
    }
  });

  it("opens the east and west gates first, then the north and south ones, and leaves the shared board alone", () => {
    const s = shrineFor("castle-keep", 2), g = new Game(s, crew(2), 1), c = s.board.center;
    const ew = pt(c.x + 8, c.y), ns = pt(c.x, c.y + 8);
    expect([g.board.tile(ew), g.board.tile(ns)]).toEqual([Tile.Gate, Tile.Wall]);
    for (let i = 0; i < 10; i++) g.step();
    expect([g.board.tile(ew), g.board.tile(ns)]).toEqual([Tile.Wall, Tile.Gate]);
    expect(shrineById("castle-keep").board.tile(ns)).toBe(Tile.Gate);
  });

  it("never drops a gate on someone standing in it, and drops it once they step out", () => {
    const s = shrineFor("castle-keep", 2), g = new Game(s, crew(2), 1), c = s.board.center, p = g.players[0]!;
    for (let i = 0; i < 9; i++) g.step();
    p.pos = pt(c.x + 8, c.y);
    g.step();
    expect(g.board.tile(p.pos)).toBe(Tile.Gate);
    p.pos = pt(c.x + 5, c.y);
    g.step();
    expect(g.board.tile(pt(c.x + 8, c.y))).toBe(Tile.Wall);
  });

  it("can be walked everywhere whichever gates are shut, and a shut gate costs no more than four steps", () => {
    for (const teams of seats) {
      const s = shrineFor("castle-keep", teams), g = new Game(s, crew(teams), 1), c = s.board.center;
      const trips = [0, 10].map((until) => {
        while (g.tick < until) g.step();
        return s.starts.map(([from]) => {
          const d = walk(g, from!);
          g.board.tiles.forEach((t, i) => {
            if (t === Tile.Floor || t === Tile.High || t === Tile.Stair) expect(d[i], `${teams} guilds, tile ${i % g.board.width},${Math.floor(i / g.board.width)}`).toBeGreaterThanOrEqual(0);
          });
          let best = 1e9;
          for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
            const n = d[(c.y + y) * g.board.width + c.x + x]!;
            if (n >= 0) best = Math.min(best, n);
          }
          return best;
        });
      });
      s.starts.forEach((_, k) => expect(Math.abs(trips[0]![k]! - trips[1]![k]!), `${teams} guilds, seat ${k}`).toBeLessThanOrEqual(4));
    }
  });

  it("draws every stair as part of a flight that climbs to the wall", () => {
    for (const teams of seats) {
      const s = shrineFor("castle-keep", teams), n = s.board.tiles.filter((t) => t === Tile.Stair).length, y = castleStairs(s, 1);
      expect(n).toBeGreaterThan(0);
      expect(y.size).toBe(n);
      for (const v of y.values()) expect([0.25, 0.5, 0.75]).toContain(v);
    }
  });
});
