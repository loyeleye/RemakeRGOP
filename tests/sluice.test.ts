import { describe, expect, it } from "vitest";
import { Board, DIRS, Mover, Tile, pt } from "../src/engine/board.js";
import { BOT_HARD, botCommand, simulatePull } from "../src/engine/bot.js";
import { Game } from "../src/engine/game.js";
import { shrineById, shrineFor } from "../src/engine/maps.js";
import { sluiceLayout, sluiceTile } from "../src/engine/sluice.js";

const shrine = shrineById("cascade-falls");
const c = shrine.board.center;
const plan = shrine.gimmicks.sluice!;
const round = (wisps = 0) => new Game(shrine, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 5, wisps);
const put = (g: Game, id: number, x: number, y: number) => {
  const p = g.players.find((q) => q.id === id)!;
  p.pos = p.prev = pt(c.x + x, c.y + y);
  return p;
};
/** Channel tiles of one end and side, from the gate down. */
const channel = (g: Game, end: number, side: number) => [...g.sluice!.tiles.values()].filter((t) => t.end === end && t.side === side).sort((a, b) => a.from - b.from);
const at = (i: number) => pt(i % shrine.board.width, Math.floor(i / shrine.board.width));

/** Turns the north wheel by running over it. */
const turnNorth = (g: Game) => {
  const p = put(g, 1, -2, -15);
  p.run = true;
  g.command(1, { action: { kind: "walk", to: pt(c.x + 2, c.y - 15) } });
  g.step();
};

describe("sluice gates", () => {
  it("are Cascade Falls for two, three and four guilds: two gates for two, four for more", () => {
    expect([shrine.name, shrine.maxGuilds]).toEqual(["Cascade Falls", 4]);
    for (const [teams, gates] of [[2, 2], [3, 4], [4, 4]] as const) {
      const s = shrineFor("cascade-falls", teams);
      expect([s.id, s.teams, s.starts.length, sluiceLayout(s.board, s.gimmicks.sluice!).wheels.length]).toEqual(["cascade-falls", teams, teams, gates]);
    }
  });

  it("lays out even ends whose channels all reach the pool before a wheel comes free", () => {
    const lay = round().sluice!;
    for (const t of lay.tiles.values()) {
      expect(t.from).toBeGreaterThanOrEqual(0);
      expect(t.left).toBeGreaterThanOrEqual(0);
      const p = at(t.i), m = lay.tiles.get((2 * c.y - p.y) * shrine.board.width + 2 * c.x - p.x)!;
      expect([m.end, m.side, m.from, m.left]).toEqual([1 - t.end, t.side, t.from, t.left]);
    }
    expect(lay.length / plan.wave).toBeLessThan(plan.lock);
    for (const p of lay.banks.flat()) expect(shrine.board.passable(p, Mover.Walker) && !lay.tiles.has(p.y * shrine.board.width + p.x)).toBe(true);
  });

  it("never moves a loose wisp, in a wet channel, a dry one, or when the wave comes through", () => {
    const g = round(2);
    const spots = [at(channel(g, 0, 0)[3]!.i), at(channel(g, 0, 1)[3]!.i)];
    g.wisps.forEach((w, k) => (w.pos = w.prev = spots[k] ?? pt(c.x - 9, c.y + k)));
    for (let k = 0; k < 3; k++) g.step();
    turnNorth(g);
    for (let k = 0; k < 8; k++) g.step();
    expect(g.wisps.slice(0, 2).map((w) => w.pos)).toEqual(spots);
  });

  it("lets a staff pull a wisp in over the water", () => {
    const g = round(2), p = put(g, 1, 4, 0), mine = g.wisps.find((q) => q.guild === 0)!;
    mine.pos = mine.prev = at(channel(g, 0, 0).at(-3)!.i);
    g.command(1, { action: { kind: "staff", wisp: mine.id } });
    for (let k = 0; k < 20 && !g.scores[0]; k++) g.step();
    expect([g.scores[0], g.board.tile(p.pos)]).toEqual([1, Tile.Floor]);
  });

  it("swaps the water when someone runs over the wheel, as a wave, and then locks", () => {
    const g = round();
    const west = channel(g, 0, 0), east = channel(g, 0, 1);
    turnNorth(g);
    expect(g.sluiceEnds[0]!.open).toBe(1);
    expect(g.sluiceEnds[1]!.open).toBe(0);
    g.step();
    expect(g.board.tile(at(east[0]!.i))).toBe(Tile.Water);
    expect(g.board.tile(at(east.at(-1)!.i))).toBe(Tile.Stair);
    expect(g.board.tile(at(west[0]!.i))).toBe(Tile.Stair);
    expect(g.board.tile(at(west.at(-1)!.i))).toBe(Tile.Water);
    // Straight back over it: still locked.
    g.command(1, { action: { kind: "walk", to: pt(c.x - 2, c.y - 15) } });
    g.step();
    g.step();
    expect(g.sluiceEnds[0]!.open).toBe(1);
    for (let k = 0; k < 3; k++) g.step();
    for (const t of east) expect(g.board.tile(at(t.i))).toBe(Tile.Water);
    for (const t of west) expect(g.board.tile(at(t.i))).toBe(Tile.Stair);
  });

  it("carries anyone the wave catches to the grass by the fire, with the order they gave", () => {
    const g = round();
    const p = put(g, 2, 0, 0);
    p.pos = p.prev = at(channel(g, 0, 1)[2]!.i);
    turnNorth(g);
    for (let k = 0; k < 5; k++) g.step();
    expect(p.pos).toEqual(g.sluice!.banks[0]![1]);
    expect(Math.max(Math.abs(p.pos.x - c.x), Math.abs(p.pos.y - c.y))).toBeLessThanOrEqual(5);
    g.command(2, { action: { kind: "walk", to: pt(p.pos.x + 2, p.pos.y) } });
    g.step();
    expect(p.pos.x).toBeGreaterThan(g.sluice!.banks[0]![1]!.x);
  });

  it("never cuts anyone off, whichever way the wheels are set", () => {
    for (const set of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      const g = round();
      g.sluiceEnds.forEach((e, k) => (e.open = set[k]!));
      g.step();
      const from = g.players[0]!.pos;
      for (const to of [g.players[1]!.pos, ...g.sluice!.wheels, ...g.sluice!.banks.flat()]) expect(g.board.walkPath(from, to).at(-1)).toEqual(to);
    }
  });

  it("lets you drop off a ledge into a dry channel, but not climb back out of it that way", () => {
    const g = round(), W = g.board.width, beds = g.sluice!.tiles;
    let ledges = 0;
    for (const t of beds.values()) {
      const p = at(t.i);
      if (g.board.tile(p) !== Tile.Stair) continue;
      for (const d of DIRS) {
        const q = pt(p.x + d.x, p.y + d.y);
        if (beds.has(q.y * W + q.x)) continue;
        if (g.board.level(q) > 0) {
          if (!g.board.canStep(q, -d.x, -d.y, Mover.Walker)) continue;
          ledges++;
          expect(g.board.canStep(p, d.x, d.y, Mover.Walker)).toBe(false);
        }
      }
      // Whoever drops in can always walk out, down the channel to the grass.
      for (const to of [...g.sluice!.wheels, g.players[0]!.pos, g.players[1]!.pos]) expect(g.board.walkPath(p, to).at(-1)).toEqual(to);
    }
    expect(ledges).toBeGreaterThan(20);
  });

  it("gets a walker to the mill yard past the water, turning a wheel once and not back and forth", () => {
    for (const [set, x] of [[0, -9], [1, 9]] as const) {
      const g = round(), to = pt(c.x, c.y - 7);
      g.sluiceEnds[0]!.open = set;
      g.step();
      const p = put(g, 1, x, -4);
      p.run = true;
      g.command(1, { action: { kind: "walk", to } });
      let turns = 0;
      for (let k = 0; k < 60 && !(p.pos.x === to.x && p.pos.y === to.y); k++) {
        const was = g.sluiceEnds[0]!.open;
        g.step();
        if (g.sluiceEnds[0]!.open !== was) turns++;
      }
      expect(p.pos).toEqual(to);
      expect(turns).toBeLessThanOrEqual(1);
    }
  });

  it("plays whole rounds with bots, who are never left standing in water", () => {
    let turns = 0;
    for (const seed of [1, 2, 3]) {
      const roster = [0, 1, 2, 3].map((k) => ({ id: k + 1, guild: (k % 2) as 0 | 1, name: `b${k}` }));
      const g = new Game(shrine, roster, seed);
      let r = seed * 7919;
      const rand = () => ((r = (r * 48271) % 2147483647) / 2147483647);
      let open = "";
      while (!g.finished) {
        for (const p of g.players) {
          const cmd = botCommand(g, p.id, BOT_HARD, rand);
          if (cmd) g.command(p.id, cmd);
        }
        g.step();
        const now = g.sluiceEnds.map((e) => e.open).join();
        if (open && now !== open) turns++;
        open = now;
        for (const w of g.wisps) expect(g.board.passable(w.pos, Mover.Wisp)).toBe(true);
      }
      expect(g.scores[0]! + g.scores[1]!).toBeGreaterThan(20);
    }
    expect(turns).toBeGreaterThan(0);
  });

  it("hides a wisp spot in each stone fold that one line from beside the fire reaches", () => {
    expect(shrine.farField.map((p) => [p.x - c.x, p.y - c.y])).toEqual([[-13, -2], [13, 2]]);
    for (const spot of shrine.farField) {
      const s = spot.x < c.x ? 1 : -1, from = (y: number) => pt(c.x - 3 * s, c.y + y * s);
      expect(shrine.board.tile(spot)).toBe(Tile.Floor);
      for (const y of [-2, -1, 0]) expect(Math.abs(simulatePull(shrine.board, from(y), spot, 30, shrine.gimmicks).end.x - c.x)).toBeLessThanOrEqual(4);
      // Two more tiles line up, but they are in the channel: only while it's dry.
      for (const y of [-4, -3]) expect(round().sluice!.tiles.has(from(y).y * shrine.board.width + from(y).x)).toBe(true);
      for (const y of [-6, -5, 1, 2, 3, 4, 5]) expect(shrine.board.canSee(from(y), spot)).toBe(false);
    }
  });

  it("now and then puts a wisp in a fold, never two in one", () => {
    let seen = 0;
    for (let seed = 0; seed < 60; seed++) {
      const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], seed, 3);
      const held = shrine.farField.map((s) => g.wisps.filter((w) => w.pos.x === s.x && w.pos.y === s.y).length);
      expect(Math.max(...held)).toBeLessThanOrEqual(1);
      seen += held[0]! + held[1]!;
    }
    expect(seen).toBeGreaterThan(10);
    expect(seen).toBeLessThan(70);
  });
});

describe.each([3, 4])("sluice gates for %i guilds", (teams) => {
  const s = shrineFor("cascade-falls", teams), b = s.board, W = b.width, lay = sluiceLayout(b, s.gimmicks.sluice!);

  it("turns each gate a quarter from the last, with a way down every channel", () => {
    for (const t of lay.tiles.values()) {
      expect(Math.min(t.from, t.left)).toBeGreaterThanOrEqual(0);
      const dx = (t.i % W) - b.center.x, dy = Math.floor(t.i / W) - b.center.y;
      const m = lay.tiles.get((b.center.y + dx) * W + b.center.x - dy)!;
      expect([m.end, m.side, m.from, m.left]).toEqual([(t.end + 1) % 4, t.side, t.from, t.left]);
    }
    expect(lay.length / s.gimmicks.sluice!.wave).toBeLessThan(s.gimmicks.sluice!.lock);
    for (const p of lay.banks.flat()) expect(b.passable(p, Mover.Walker) && !lay.tiles.has(p.y * W + p.x)).toBe(true);
  });

  it("never cuts anyone off, whichever way the water lies", () => {
    for (let state = 0; state < 16; state++) {
      const tiles = b.tiles.slice();
      for (const t of lay.tiles.values()) tiles[t.i] = sluiceTile(((state >> t.end) & 1) === t.side);
      const now = new Board(W, b.height, tiles);
      now.beds = b.beds;
      // From each tile to the ones it can be reached from, so this finds every tile with a way home to the first start.
      const home = s.starts[0]![0]!, todo = [home], seen = new Set([home.y * W + home.x]);
      for (const p of todo)
        for (const d of DIRS) {
          const q = pt(p.x - d.x, p.y - d.y), i = q.y * W + q.x;
          if (seen.has(i) || !now.inside(q) || !now.passable(q, Mover.Walker) || !now.canStep(q, d.x, d.y, Mover.Walker)) continue;
          seen.add(i);
          todo.push(q);
        }
      expect(seen.size).toBe(tiles.filter((_, i) => now.passable(pt(i % W, Math.floor(i / W)), Mover.Walker)).length);
    }
  });

  it("hides a wisp in each yard's stone fold, in line with the fire", () => {
    expect(s.farField.length).toBe(4);
    const spot = s.farField[0]!, from = (x: number) => pt(b.center.x + x, b.center.y - 3);
    expect([spot.x - b.center.x, spot.y - b.center.y]).toEqual([0, -11]);
    expect(Math.abs(simulatePull(b, from(0), spot, 30, s.gimmicks).end.y - b.center.y)).toBeLessThanOrEqual(4);
    for (const x of [-3, 3]) expect(b.canSee(from(x), spot)).toBe(false);
  });

  it("plays a round with bots in which every guild scores and the wheels turn", () => {
    const g = new Game(s, Array.from({ length: teams }, (_, k) => ({ id: k + 1, guild: k as 0 | 1 | 2 | 3, name: `b${k}` })), 1);
    let r = 7919;
    const rand = () => ((r = (r * 48271) % 2147483647) / 2147483647), turned = new Set<number>();
    while (!g.finished) {
      for (const p of g.players) {
        const cmd = botCommand(g, p.id, BOT_HARD, rand);
        if (cmd) g.command(p.id, cmd);
      }
      g.step();
      g.sluiceEnds.forEach((e, k) => e.turned > 0 && turned.add(k));
      for (const w of g.wisps) expect(g.board.passable(w.pos, Mover.Wisp)).toBe(true);
    }
    for (const n of g.scores.slice(0, teams)) expect(n).toBeGreaterThan(0);
    expect(turned.size).toBeGreaterThan(1);
  });
});
