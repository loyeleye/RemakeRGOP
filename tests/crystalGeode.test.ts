import { describe, expect, it } from "vitest";
import { DIRS, Mover, Tile, pt, type Pt } from "../src/engine/board.js";
import { shrineFor } from "../src/engine/maps.js";
import { geodeStairs } from "../src/client/geodeView.js";

const seats = [2, 3, 4];
/** Steps from a place to every tile. */
function walk(teams: number, from: Pt): Int32Array {
  const b = shrineFor("crystal-geode", teams).board, d = new Int32Array(b.tiles.length).fill(-1), q = [from];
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

describe("Crystal Spire (new)", () => {
  it("has a layout for two, three and four guilds, each with eight mirrors 4 to 6 tiles from the fire", () => {
    for (const teams of seats) {
      const s = shrineFor("crystal-geode", teams), b = s.board, c = b.center;
      const far = b.tiles.flatMap((t, i) => (t === Tile.CrystalA || t === Tile.CrystalB ? [Math.hypot((i % b.width) - c.x, Math.floor(i / b.width) - c.y)] : []));
      expect([s.id, s.teams, s.starts.length, far.length, s.alcoves.length]).toEqual(["crystal-geode", teams, teams, 8, teams === 3 ? 3 : teams]);
      for (const d of far) expect(d).toBeGreaterThan(4), expect(d).toBeLessThan(6);
    }
  });

  it("turns each mirror the other way with every quarter of the board, so every side has the same shots", () => {
    for (const teams of seats) {
      const b = shrineFor("crystal-geode", teams).board, c = b.center;
      b.tiles.forEach((t, i) => {
        if (t !== Tile.CrystalA && t !== Tile.CrystalB) return;
        const x = (i % b.width) - c.x, y = Math.floor(i / b.width) - c.y;
        expect(b.tile(pt(c.x - y, c.y + x))).toBe(t === Tile.CrystalA ? Tile.CrystalB : Tile.CrystalA);
      });
    }
  });

  it("can be walked everywhere from every start, and each guild is as far from the fire", () => {
    for (const teams of seats) {
      const s = shrineFor("crystal-geode", teams), b = s.board, c = b.center;
      const steps = s.starts.map(([from]) => {
        const d = walk(teams, from!);
        b.tiles.forEach((t, i) => {
          if (t === Tile.Floor || t === Tile.High || t === Tile.Stair) expect(d[i], `${teams} guilds, tile ${i % b.width},${Math.floor(i / b.width)}`).toBeGreaterThanOrEqual(0);
        });
        return Math.min(...[[3, 0], [-3, 0], [0, 3], [0, -3]].map(([x, y]) => d[(c.y + y!) * b.width + c.x + x!]!));
      });
      expect(Math.max(...steps) - Math.min(...steps), `${teams} guilds`).toBe(0);
    }
  });

  it("has one straight flight up to each ledge, two tiles deep and three wide, that nobody can step onto from the side", () => {
    for (const teams of seats) {
      const b = shrineFor("crystal-geode", teams).board, y = geodeStairs(shrineFor("crystal-geode", teams), 1);
      const stairs = b.tiles.flatMap((t, i) => (t === Tile.Stair ? [i] : []));
      expect([...y.keys()].sort((p, q) => p - q)).toEqual(stairs);
      expect(stairs.length).toBe(teams === 2 ? 12 : 24);
      for (const i of stairs) {
        const p = pt(i % b.width, Math.floor(i / b.width)), v = y.get(i)!;
        expect([0.25, 0.75]).toContain(v);
        for (const { x, y: dy } of DIRS) {
          const to = b.tile(pt(p.x + x, p.y + dy));
          if (!b.canStep(p, x, dy, Mover.Walker) || to === Tile.Stair) continue;
          expect(to).toBe(v < 0.5 ? Tile.Floor : Tile.High);
        }
      }
    }
  });
});
