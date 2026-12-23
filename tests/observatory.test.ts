import { describe, expect, it } from "vitest";
import { Mover, pt, samePt, Tile } from "../src/engine/board.js";
import { BOT_HARD, botCommand, simulatePull } from "../src/engine/bot.js";
import { Game, sundialStep, sundialTiles, type JoinSpec } from "../src/engine/game.js";
import { shrineFor, walksBothWays } from "../src/engine/maps.js";

const crew = (teams: number, each: number): JoinSpec[] => Array.from({ length: teams * each }, (_, id) => ({ id: id + 1, guild: (id % teams) as JoinSpec["guild"], name: `P${id}` }));
const far = (p: { x: number; y: number }, c: { x: number; y: number }) => Math.hypot(p.x - c.x, p.y - c.y);

describe.each([2, 3, 4])("the observatory (the new Sundial Court) for %i guilds", (teams) => {
  const s = shrineFor("sundial-observatory", teams), b = s.board, c = b.center;

  it("seats every guild the same walk from the fire, and nobody can get stuck", () => {
    expect([s.id, s.teams, s.starts.length, s.alcoves.length]).toEqual(["sundial-observatory", teams, teams, teams]);
    expect(walksBothWays(s)).toBe(true);
    expect(new Set(s.starts.map(([p]) => Math.round(far(p!, c) * 10))).size).toBe(1);
  });

  it("is the same from every guild's side", () => {
    const N = b.width, at = (x: number, y: number) => b.tiles[y * N + x];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        if (teams === 2) expect(at(N - 1 - x, N - 1 - y)).toBe(at(x, y));
        // A quarter turn. With three guilds the south side is gone, so only the west and north sides are turned.
        else if (teams === 4) expect(at(N - 1 - y, x)).toBe(at(x, y));
      }
    if (teams === 3) {
      const four = shrineFor("sundial-observatory", 4).board;
      // The three terraces and the court are the four-guild map's own.
      for (let y = 0; y <= c.y + 13; y++) for (let x = 0; x < N; x++) expect(at(x, y)).toBe(four.tiles[y * N + x]);
    }
  });

  it("has a sunken dial the shadows never reach, and lets no pull cross one", () => {
    expect(b.tile(pt(c.x + 3, c.y))).toBe(Tile.Low);
    const g = new Game(s, crew(teams, 1), 3), k = sundialStep(g.tick, s.gimmicks.sundial!);
    for (let step = 0; step < 8; step++) for (const p of sundialTiles(b, step)) expect(far(p, c)).toBeGreaterThan(6);
    // The first shadow lies due east. Without it a pull brings the wisp over to you; with it the wisp stops on its own side.
    expect(k).toBe(0);
    const you = pt(c.x + 9, c.y - 2), wisp = pt(c.x + 9, c.y + 3);
    expect(simulatePull(b, you, wisp, 30, s.gimmicks).end.y).toBeLessThan(c.y);
    expect(simulatePull(g.board, you, wisp, 30, s.gimmicks).end.y).toBeGreaterThan(c.y);
  });

  it("sends about one wisp in ten to an angle spot, and a pull from the right place brings it well in", () => {
    let all = 0, there = 0;
    for (let seed = 1; seed <= 300; seed++) for (const w of new Game(s, crew(teams, 2), seed).wisps) all++, (there += s.alcoves.some((p) => samePt(p, w.pos)) ? 1 : 0);
    expect(there / all).toBeGreaterThan(0.07);
    expect(there / all).toBeLessThan(0.14);
    for (const w of s.alcoves) {
      let good = 0;
      for (let y = w.y - 10; y <= w.y + 10; y++)
        for (let x = w.x - 10; x <= w.x + 10; x++) {
          const p = pt(x, y);
          if (!b.inside(p) || b.level(p) > 0 || !b.passable(p, Mover.Walker) || !b.canSee(p, w)) continue;
          if (far(simulatePull(b, p, w, 30, s.gimmicks).end, c) <= far(w, c) - 5) good++;
        }
      expect(good, `${w.x - c.x},${w.y - c.y}`).toBeGreaterThan(0);
      expect(good, `${w.x - c.x},${w.y - c.y}`).toBeLessThanOrEqual(8);
    }
  });

  it("plays a full round of bots, and every guild scores", () => {
    const js = crew(teams, 1), g = new Game(s, js, 7, 2);
    let x = 11;
    const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    while (!g.finished) {
      for (const j of js) {
        const cmd = botCommand(g, j.id, BOT_HARD, rnd);
        if (cmd) g.command(j.id, cmd);
      }
      g.step();
    }
    for (const n of g.scores) expect(n).toBeGreaterThan(0);
  });
});
