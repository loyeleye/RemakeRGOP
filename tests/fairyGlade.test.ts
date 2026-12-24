import { describe, expect, it } from "vitest";
import { ANGLE, brazierGround, judgeAngle, markCopies, pullsIn } from "../src/engine/angles.js";
import { cheb, Mover, pt, Tile } from "../src/engine/board.js";
import { simulatePull } from "../src/engine/bot.js";
import { Game } from "../src/engine/game.js";
import { shrineFor, walksBothWays } from "../src/engine/maps.js";

const seats = [2, 3, 4];

describe("Fairy Ring (new)", () => {
  it("has twelve angle spots, the same three on each side, whatever the number of guilds", () => {
    for (const teams of seats) {
      const s = shrineFor("fairy-glade", teams), c = s.board.center;
      const all = new Set(s.homeAngles!.map((a) => [a.kind, a.at.x - c.x, a.at.y - c.y].join()));
      expect(all.size).toBe(12);
      for (const a of s.homeAngles!) for (const [kind, , x, y] of markCopies([a.kind, 0, a.at.x - c.x, a.at.y - c.y], "quarter")) expect(all).toContain([kind, x, y].join());
      expect(s.farField).toEqual(s.homeAngles!.map((a) => a.at));
    }
  });

  it("brings the wisp in with one pull from each spot's few tiles by the fire, and from no other tile there", () => {
    for (const teams of seats) {
      const { board: b, homeAngles } = shrineFor("fairy-glade", teams), g = brazierGround(b);
      for (const a of homeAngles!) {
        expect(b.tile(a.at)).toBe(Tile.Floor);
        expect(a.stands.length).toBeGreaterThan(0);
        expect(a.stands.length).toBeLessThanOrEqual(3);
        expect(g.stands.filter((p) => cheb(p, a.at) <= 10 && pullsIn(b, p, a.at, a.fire, g.reach))).toEqual(expect.arrayContaining(a.stands));
        for (const p of g.stands) {
          const works = a.stands.some((q) => q.x === p.x && q.y === p.y);
          expect(pullsIn(b, p, a.at, a.fire, g.reach), `${teams} guilds, ${a.kind} from ${p.x},${p.y}`).toBe(works);
          // The game itself agrees.
          if (works) expect(b.inBankZone(simulatePull(b, p, a.at).end)).toBe(true);
        }
        // Still so with the pools in: knowing the angle saves a real walk.
        expect(judgeAngle(g, a.at, a.kind)!.saves).toBeGreaterThanOrEqual(ANGLE.saves);
      }
    }
  });

  it("sends about three wisps in ten to them, and can be walked all over", () => {
    for (const teams of seats) {
      const s = shrineFor("fairy-glade", teams), spots = new Set(s.farField.map((p) => `${p.x},${p.y}`));
      const crew = Array.from({ length: teams * 2 }, (_, i) => ({ id: i + 1, guild: (i % teams) as 0, name: `p${i}` }));
      let all = 0, there = 0;
      for (let seed = 1; seed <= 200; seed++) for (const w of new Game(s, crew, seed).wisps) all++, (there += spots.has(`${w.pos.x},${w.pos.y}`) ? 1 : 0);
      expect(there / all).toBeGreaterThan(0.2);
      expect(there / all).toBeLessThan(0.4);
      expect(walksBothWays(s)).toBe(true);
    }
  });

  it("keeps its pools off the ground wisps come up on, off every start, and clear of the brink", () => {
    for (const teams of seats) {
      const s = shrineFor("fairy-glade", teams), b = s.board;
      let wet = 0;
      b.tiles.forEach((t, i) => {
        if (t !== Tile.Water) return;
        wet++;
        const p = pt(i % b.width, Math.floor(i / b.width));
        expect(Math.hypot(p.x - b.center.x, p.y - b.center.y)).toBeGreaterThan(11);
        for (const st of s.starts) expect(cheb(p, st[0]!)).toBeGreaterThan(1);
        for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect(b.tile(pt(p.x + x, p.y + y))).not.toBe(Tile.Edge);
      });
      expect(wet).toBeGreaterThan(40);
      expect(b.passable(s.starts[0]![0]!, Mover.Walker)).toBe(true);
    }
  });
});
