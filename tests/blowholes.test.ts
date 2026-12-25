import { describe, expect, it } from "vitest";
import { DIRS, Mover, Tile, cheb, pt } from "../src/engine/board.js";
import { BOT_HARD, botCommand, simulatePull } from "../src/engine/bot.js";
import { BLOW_FLIGHT, Game, blowIn, blowholesOf } from "../src/engine/game.js";
import { blowSamples } from "../src/client/blowholeSfx.js";
import { shrineFor, walksBothWays } from "../src/engine/maps.js";

const shrine = shrineFor("ember-quarry", 2);
const holes = blowholesOf(shrine), { every } = shrine.gimmicks.blowholes!;
const round = (seed = 1) => new Game(shrine, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], seed);
/** Run to the tick before a vent blows, with nothing but player 1 near it. */
const upTo = (g: Game, phase: number) => {
  while (blowIn(g.tick + 1, every, phase) !== 0 || g.tick < 1) g.step();
};

describe("blowholes", () => {
  it("throws whoever stands on one, tile for tile, and an order given in the air is carried out on landing", () => {
    const g = round(), h = holes[0]!, p = g.players[0]!;
    upTo(g, h.phase);
    p.pos = pt(h.pos.x + 1, h.pos.y - 1);
    g.step();
    const land = pt(h.to.x + 1, h.to.y - 1);
    expect(p.pos).toEqual(land);
    expect(g.aloft(p)).toBe(true);
    const seen = g.snapshot().players[0]!;
    expect([seen.px, seen.py, seen.fly]).toEqual([h.pos.x + 1, h.pos.y - 1, [0, BLOW_FLIGHT]]);
    g.command(1, { action: { kind: "walk", to: pt(land.x + 2, land.y) } });
    g.step();
    expect(p.pos).toEqual(land);
    const down = g.snapshot().players[0]!;
    expect([down.x, down.y]).toEqual([land.x, land.y]);
    g.step();
    expect(g.aloft(p)).toBe(false);
    expect(p.pos).toEqual(pt(land.x + 2, land.y));
    expect(g.snapshot().players[0]!.fly).toBeUndefined();
  });

  it("throws any wisp on it, loose or held, out of every grip, and no staff can touch it in the air", () => {
    for (const held of [false, true]) {
      const g = round(), h = holes[0]!, w = g.wisps.find((o) => o.guild === 0)!, p = g.players[0]!;
      upTo(g, h.phase);
      w.pos = pt(h.pos.x, h.pos.y);
      w.target = null;
      p.pos = pt(h.pos.x, h.pos.y + 4);
      if (held) {
        w.holder = p.id;
        w.target = p.pos;
        w.touched = true;
        p.action = { kind: "staff", wisp: w.id };
      }
      g.step();
      expect(w.pos).toEqual(h.to);
      expect(p.action.kind).toBe("idle");
      expect(w.target).toBeNull();
      expect(g.canAffect(p, w)).toBe(false);
      for (let i = 0; i < BLOW_FLIGHT; i++) g.step();
      expect(g.canAffect(p, w)).toBe(true);
      expect(w.pos).toEqual(h.to);
    }
  });

  it("leaves people and wisps beside the mouth where they are", () => {
    const g = round(), h = holes[0]!, w = g.wisps[0]!, p = g.players[0]!;
    upTo(g, h.phase);
    p.pos = pt(h.pos.x + 2, h.pos.y);
    w.pos = pt(h.pos.x, h.pos.y + 2);
    w.target = null;
    g.step();
    expect(p.pos).toEqual(pt(h.pos.x + 2, h.pos.y));
    expect(w.pos).toEqual(pt(h.pos.x, h.pos.y + 2));
  });
});

describe("Ember Quarry", () => {
  it("sets every stair square into a straight ledge: two deep, with high ground behind and along both sides", () => {
    for (const teams of [2, 3, 4]) {
      const s = shrineFor("ember-quarry", teams), b = s.board, t = (x: number, y: number) => b.tile({ x, y });
      const seen = new Set<string>();
      let stairs = 0;
      for (let y = 0; y < b.height; y++)
        for (let x = 0; x < b.width; x++) {
          if (t(x, y) !== Tile.Stair || seen.has(`${x},${y}`)) continue;
          let w = 1, h = 1;
          while (t(x + w, y) === Tile.Stair) w++;
          while (t(x, y + h) === Tile.Stair) h++;
          for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) expect(t(x + i, y + j)).toBe(Tile.Stair), seen.add(`${x + i},${y + j}`);
          const line = (n: number, at: (i: number) => Tile) => new Set(Array.from({ length: n }, (_, i) => at(i)));
          const [W, E, N, S] = [line(h, (i) => t(x - 1, y + i)), line(h, (i) => t(x + w, y + i)), line(w, (i) => t(x + i, y - 1)), line(w, (i) => t(x + i, y + h))];
          const all = (l: Set<Tile>, k: Tile) => l.size === 1 && l.has(k);
          const across = w === 2 && all(N, Tile.High) && all(S, Tile.High) && ((all(W, Tile.High) && all(E, Tile.Floor)) || (all(E, Tile.High) && all(W, Tile.Floor)));
          const down = h === 2 && all(W, Tile.High) && all(E, Tile.High) && ((all(N, Tile.High) && all(S, Tile.Floor)) || (all(S, Tile.High) && all(N, Tile.Floor)));
          expect(across || down, `${teams} guilds, stair at ${x},${y}`).toBe(true);
          stairs++;
        }
      expect(stairs).toBe(teams === 3 ? 6 : 8);
    }
  });

  it("has a board of its own for two, three and four guilds, each with two vents a guild", () => {
    expect(shrine.maxGuilds).toBe(4);
    for (const teams of [2, 3, 4]) {
      const s = shrineFor("ember-quarry", teams), hs = blowholesOf(s);
      expect([s.id, s.teams, s.starts.length, hs.length, s.alcoves.length]).toEqual(["ember-quarry", teams, teams, 2 * teams, teams]);
      for (const [st] of s.starts) expect(hs.filter((h) => cheb(h.pos, st!) <= 8).map((h) => h.phase).sort()).toEqual([0, 5]);
    }
  });

  describe.each([3, 4])("for %i guilds", (teams) => {
    const s = shrineFor("ember-quarry", teams), b = s.board, c = b.center;

    it("strands nobody, and every throw lands on open floor beside the fire", () => {
      expect(walksBothWays(s)).toBe(true);
      for (const h of blowholesOf(s))
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            expect(b.passable(pt(h.pos.x + dx, h.pos.y + dy), Mover.Walker)).toBe(true);
            const to = pt(h.to.x + dx, h.to.y + dy);
            expect(b.passable(to, Mover.Walker) && cheb(to, c) <= 8 && !b.inBankZone(to)).toBe(true);
          }
    });

    it("gives each guild the same walk to the fire, to its vents and to its own alcove's angle", () => {
      const steps = (from: { x: number; y: number }) => {
        const d = new Map([[`${from.x},${from.y}`, 0]]), q = [from];
        for (const p of q)
          for (const v of DIRS) {
            const n = pt(p.x + v.x, p.y + v.y), k = `${n.x},${n.y}`;
            if (!d.has(k) && b.canStep(p, v.x, v.y, Mover.Walker)) d.set(k, d.get(`${p.x},${p.y}`)! + 1), q.push(n);
          }
        return d;
      };
      const all = s.starts.map(([st], g) => {
        // Offsets from the centre, turned from the west's by a quarter a guild.
        const at = (x: number, y: number) => { for (let k = 0; k < g; k++) [x, y] = [-y, x]; return pt(c.x + x, c.y + y); };
        const d = steps(st!), far = (p: { x: number; y: number }) => d.get(`${p.x},${p.y}`);
        const nook = at(-17, -16), good: string[] = [];
        expect(s.alcoves).toContainEqual(nook);
        for (let y = -15; y <= 15; y++)
          for (let x = -15; x <= 15; x++) {
            const p = at(x, y);
            if (!b.passable(p, Mover.Walker) || cheb(p, nook) > 10 || !b.canSee(p, nook)) continue;
            if (cheb(simulatePull(b, p, nook, 30, s.gimmicks).end, c) <= cheb(nook, c) - 3) good.push(`${x},${y}`);
          }
        return { fire: far(at(-5, 0)), vents: [far(at(-19, -8)), far(at(-19, 7))], good };
      });
      expect(all[0]!.fire).toBe(13);
      expect(all[0]!.good.length).toBeGreaterThan(0);
      expect(all[0]!.good.length).toBeLessThanOrEqual(6);
      for (const a of all) expect(a).toEqual(all[0]);
    });

    it("is played by bots to the end of a round, and every guild scores", () => {
      const js = Array.from({ length: teams }, (_, k) => ({ id: k + 1, guild: k as 0 | 1 | 2 | 3, name: `B${k}` })), g = new Game(s, js, 3);
      while (!g.finished) {
        for (const j of js) {
          const cmd = botCommand(g, j.id, BOT_HARD);
          if (cmd) g.command(j.id, cmd);
        }
        g.step();
      }
      for (const v of g.scores.slice(0, teams)) expect(v).toBeGreaterThan(0);
    }, 30000);
  });

  const b = shrine.board, c = b.center;

  it("is the same for both guilds: the south half is the north half turned round", () => {
    const n = b.tiles.length;
    for (let i = 0; i < n; i++) expect(b.tiles[i]).toBe(b.tiles[n - 1 - i]);
    for (const h of holes) expect(holes.some((o) => o.phase === h.phase && o.pos.x === 2 * c.x - h.pos.x && o.pos.y === 2 * c.y - h.pos.y && o.to.x === 2 * c.x - h.to.x && o.to.y === 2 * c.y - h.to.y)).toBe(true);
  });

  it("strands nobody: all the ground is joined on foot, and every throw lands on open floor off the fire", () => {
    const start = shrine.starts[0]![0]!, seen = new Set([`${start.x},${start.y}`]), q = [start];
    for (const p of q)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const to = pt(p.x + dx, p.y + dy), k = `${to.x},${to.y}`;
        if (seen.has(k) || !b.canStep(p, dx, dy, Mover.Walker)) continue;
        seen.add(k);
        q.push(to);
      }
    b.tiles.forEach((_, i) => {
      const p = pt(i % b.width, Math.floor(i / b.width));
      if (b.passable(p, Mover.Walker)) expect(seen.has(`${p.x},${p.y}`), `${p.x - c.x},${p.y - c.y}`).toBe(true);
    });
    for (const h of holes)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const from = pt(h.pos.x + dx, h.pos.y + dy), to = pt(h.to.x + dx, h.to.y + dy);
          expect(b.tile(from)).toBe(Tile.High);
          expect(b.tile(to)).toBe(Tile.Floor);
          expect(b.inBankZone(to)).toBe(false);
        }
  });

  it("has wisps appear on the ledge as well as the floor, 6 to 10 tiles out", () => {
    const kinds = new Set(shrine.spawnField.map((p) => b.tile(p)));
    expect(kinds).toEqual(new Set([Tile.Floor, Tile.High]));
    for (const p of shrine.spawnField) {
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      expect(d >= 6 && d <= 10).toBe(true);
    }
  });

  it("is played by bots to the end of a round, and they score", () => {
    const js = [0, 1, 2, 3].map((i) => ({ id: i + 1, guild: (i % 2) as 0 | 1, name: `b${i}` }));
    const g = new Game(shrine, js, 4);
    let x = 7;
    const rand = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
    while (!g.finished) {
      for (const j of js) {
        const cmd = botCommand(g, j.id, BOT_HARD, rand);
        if (cmd) g.command(j.id, cmd);
      }
      g.step();
    }
    expect(g.scores[0]! + g.scores[1]!).toBeGreaterThan(10);
  });

  it("a bot with a long way to go waits on a vent that gets it there sooner", () => {
    const g = round(), h = holes[0]!, me = g.players[0]!;
    while (blowIn(g.tick, every, h.phase) !== 1) g.step();
    me.pos = pt(h.pos.x, h.pos.y);
    // Its only wisps lie past the landing spot, on the far side of the fire.
    g.wisps.filter((w) => w.guild === 0).forEach((w, i) => ((w.pos = pt(c.x + 12, c.y + 4 + i)), (w.target = null)));
    let flew = false;
    for (let i = 0; i < 6 && !flew; i++) {
      const cmd = botCommand(g, 1, { ...BOT_HARD, sloppiness: 0, lapse: 0, wait: undefined }, () => 0.5);
      if (cmd) g.command(1, cmd);
      g.step();
      flew = g.aloft(me);
    }
    expect(flew).toBe(true);
    expect(cheb(me.pos, h.to)).toBeLessThanOrEqual(1);
  });

  it("a bot that isn't there for the ride steps off a vent before it blows, or stops short of it", () => {
    const careful = { ...BOT_HARD, sloppiness: 0, lapse: 0, coop: false };
    // Beside the mouth or on it, with wisps this side of the fire: left to itself it would be on the vent as it blows.
    for (const [from, wisp] of [[pt(0, -2), pt(9, -6)], [pt(-1, -1), pt(6, -6)], [pt(1, -3), pt(-3, 9)]] as const) {
      const g = round(), h = holes[0]!, me = g.players[0]!;
      while (blowIn(g.tick + 1, every, h.phase) !== 1) g.step();
      me.pos = pt(h.pos.x + from.x, h.pos.y + from.y);
      g.wisps.filter((w) => w.guild === 0).forEach((w) => ((w.pos = pt(h.pos.x + wisp.x, h.pos.y + wisp.y)), (w.target = null)));
      for (let i = 0; i < 2; i++) {
        const cmd = botCommand(g, 1, careful, () => 0.5);
        if (cmd) g.command(1, cmd);
        g.step();
      }
      expect(blowIn(g.tick, every, h.phase)).toBe(0);
      expect(g.aloft(me), `${from.x},${from.y}`).toBe(false);
    }
  });
});

describe("the blowholes' sounds", () => {
  it("are clean: no clipping, no bad samples, and they start and end quietly", () => {
    for (const name of ["rumble", "blast", "land"] as const) {
      const s = blowSamples(name, 24000, 1.8);
      expect(s.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.91)).toBe(true);
      expect(Math.abs(s[0]!)).toBeLessThan(0.1);
      expect(Math.abs(s.at(-1)!)).toBeLessThan(0.02);
    }
    // The rumble builds.
    const r = blowSamples("rumble", 24000, 1.8), loud = (a: number, b: number) => Math.sqrt(r.slice(a, b).reduce((t, v) => t + v * v, 0) / (b - a));
    expect(loud(36000, 42000)).toBeGreaterThan(2 * loud(0, 6000));
  });

  it("sends about one wisp in ten to the walled alcoves by the north and south chasms", () => {
    const b = shrine.board, c = b.center, nooks = new Set(shrine.alcoves.map((p) => `${p.x},${p.y}`));
    expect(nooks.size).toBe(2);
    let all = 0, there = 0;
    for (let seed = 1; seed <= 400; seed++) for (const w of round(seed).wisps) all++, (there += nooks.has(`${w.pos.x},${w.pos.y}`) ? 1 : 0);
    expect(there / all).toBeGreaterThan(0.07);
    expect(there / all).toBeLessThan(0.13);
    for (const w of shrine.alcoves) {
      // Seen from two tiles or more off, only a few spots free it, and one near the bridge brings it at least 3 tiles nearer.
      const good: [number, number][] = [];
      for (let y = w.y - 10; y <= w.y + 10; y++)
        for (let x = w.x - 10; x <= w.x + 10; x++) {
          const p = pt(x, y);
          if (cheb(p, w) < 2 || !b.passable(p, Mover.Walker) || !b.canSee(p, w)) continue;
          if (cheb(simulatePull(b, p, w, 30, shrine.gimmicks).end, c) <= cheb(w, c) - 3) good.push([x - c.x, y - c.y]);
        }
      const half = w.y < c.y ? 1 : -1;
      expect(good.map(([x, y]) => [x * half, y * half]).sort().join(" ")).toBe([[4, -7], [5, -7], [6, -6], [6, -7]].join(" "));
    }
  });
});
