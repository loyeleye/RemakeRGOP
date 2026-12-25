import { describe, expect, it } from "vitest";
import { DIRS, Mover, Tile, pt, slideDir, type Pt } from "../src/engine/board.js";
import { simulatePull } from "../src/engine/bot.js";
import { Game, type Guild } from "../src/engine/game.js";
import { shrineFor, walksBothWays } from "../src/engine/maps.js";
import { FloeGround } from "../src/client/floeView.js";

const seats = [2, 3, 4];
const crew = (teams: number) => Array.from({ length: teams }, (_, i) => ({ id: i + 1, guild: i as Guild, name: "ABCD"[i]! }));

describe("Glacier (glacier-floe)", () => {
  it("has a layout for two, three and four guilds, and every tile can be walked to and home from", () => {
    for (const teams of seats) {
      const s = shrineFor("glacier-floe", teams), slides = s.board.tiles.filter((t) => slideDir(t)).length;
      expect([s.id, s.teams, s.starts.length, slides]).toEqual(["glacier-floe", teams, teams, teams * 6]);
      expect(walksBothWays(s), `${teams} guilds`).toBe(true);
    }
  });

  it("gives all four guilds the same side of the floe, mirrored", () => {
    const s = shrineFor("glacier-floe", 4), b = s.board, c = b.center;
    const at = (x: number, y: number) => b.tile(pt(c.x + x, c.y + y)), { SlideE: E, SlideW: W, SlideS: S, SlideN: N } = Tile;
    const across: Partial<Record<Tile, Tile>> = { [E]: S, [S]: E, [W]: N, [N]: W }, round: Partial<Record<Tile, Tile>> = { [E]: W, [W]: E, [S]: N, [N]: S };
    for (let y = -c.y; y <= c.y; y++)
      for (let x = -c.x; x <= c.x; x++) {
        const t = at(x, y);
        expect(at(y, x), `${x},${y} mirrored`).toBe(across[t] ?? t);
        expect(at(-x, -y), `${x},${y} turned round`).toBe(round[t] ?? t);
      }
    // Every seat is as far from the fire as the others, and each sees the same number of its own wisp spots.
    const far = s.starts.map(([p]) => Math.max(Math.abs(p!.x - c.x), Math.abs(p!.y - c.y)));
    expect(new Set(far).size).toBe(1);
    expect(new Set(s.wispSpawns.map((w) => w.length)).size).toBe(1);
  });

  it("slides anyone on its ice three tiles a tick, and leaves the old Glacier at one", () => {
    const glide = (id: string, at: Pt) => {
      const s = shrineFor(id, 2), g = new Game(s, crew(1), 1), p = g.players[0]!, c = s.board.center;
      p.pos = pt(c.x + at.x, c.y + at.y);
      p.facing = pt(1, 0);
      expect(g.board.tile(p.pos)).toBe(Tile.Ice);
      g.step();
      expect(p.slid).toBe(true);
      return p.pos.x - c.x - at.x;
    };
    expect(glide("glacier-floe", pt(-8, -3))).toBe(3);
    expect(glide("glacier", pt(-2, -4))).toBe(1);
  });

  it("gets a guild from its gate to the fire sooner by the ice slide than by the steps", () => {
    for (const teams of seats) {
      const s = shrineFor("glacier-floe", teams), g = new Game(s, crew(teams), 1), c = s.board.center, p = g.players[0]!;
      let slid = 0, ticks = 0;
      g.command(1, { action: { kind: "walk", to: pt(c.x - 3, c.y - 2) }, run: true } as never);
      while (Math.max(Math.abs(p.pos.x - c.x), Math.abs(p.pos.y - c.y)) > 4 && ticks++ < 20) (g.step(), (slid += +p.slid));
      expect(slid, `${teams} guilds`).toBeGreaterThan(0);
      expect(ticks, `${teams} guilds`).toBeLessThanOrEqual(8);
    }
  });

  it("hides its alcoves behind cut ice, with a few places near the fire that pull a wisp out", () => {
    for (const teams of seats) {
      const s = shrineFor("glacier-floe", teams), b = s.board, c = b.center;
      expect(s.alcoves.length).toBeGreaterThan(0);
      for (const w of s.alcoves) {
        let good = 0;
        for (let y = -10; y <= 10; y++)
          for (let x = -10; x <= 10; x++) {
            const p = pt(w.x + x, w.y + y);
            if ((!x && !y) || !b.inside(p) || !b.passable(p, Mover.Walker) || b.tile(p) === Tile.Ice || !b.canSee(p, w)) continue;
            const { end } = simulatePull(b, p, w);
            if (Math.hypot(w.x - c.x, w.y - c.y) - Math.hypot(end.x - c.x, end.y - c.y) >= 4.5) good++;
          }
        expect(good, `${teams} guilds, ${w.x - c.x},${w.y - c.y}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("draws ground under every tile, at the height the rules give it, with steps that climb to the shelf", () => {
    for (const teams of seats) {
      const s = shrineFor("glacier-floe", teams), b = s.board, g = new FloeGround(s, 1.5, 4);
      expect(g.flights.length).toBe(teams === 2 ? 4 : teams === 3 ? 6 : 8);
      for (const f of g.flights) expect([f.wide, f.deep]).toEqual([3, 2]);
      b.tiles.forEach((t, i) => {
        const x = (i % b.width) - b.center.x, y = Math.floor(i / b.width) - b.center.y, at = `${teams} guilds, ${x},${y}`;
        if (t === Tile.Edge) return;
        expect(g.land[g.cell(x, y)]!, at).toBeGreaterThan(0.5);
        // By a ledge the ground is on its way up or down, so only tiles with their own kind all round are held to it.
        const inside = DIRS.every((d) => b.tile(pt(x + b.center.x + d.x, y + b.center.y + d.y)) === t);
        if (inside && t === Tile.High) expect(g.stand.get(i)!, at).toBeGreaterThan(1.3);
        if (inside && (t === Tile.Floor || t === Tile.Ice)) expect(Math.abs(g.stand.get(i)!), at).toBeLessThan(0.2);
      });
    }
  });
});
