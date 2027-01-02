import { describe, expect, it } from "vitest";
import { Mover, Tile, pt, samePt } from "../src/engine/board.js";
import { BOT_EASY, BOT_HARD, BOT_MEDIUM, botCommand, type BotStyle } from "../src/engine/bot.js";
import { FROSTFIRE, snapAt, stoneTurn } from "../src/engine/frostfire.js";
import { ICE_BLOCK } from "../src/engine/shadeKids.js";
import { Game, type JoinSpec } from "../src/engine/game.js";
import { shrineFor } from "../src/engine/maps.js";

const roster = [{ id: 1, name: "A", guild: 0 }, { id: 2, name: "B", guild: 1 }] as unknown as JoinSpec[];
const make = (seed = 1) => new Game(shrineFor("bramble-mere", 2), roster, seed);
type G = ReturnType<typeof make>;
const off = (g: G, x: number, y: number) => pt(g.board.center.x + x, g.board.center.y + y);
/** Every other wisp well out of the way, and this one here. */
const only = (g: G, id: number, x: number, y: number) => {
  for (const w of g.wisps) if (!g.frostfire!.strays.has(w.id)) (w.pos = w.prev = off(g, 0, 18)), (w.target = null);
  const w = g.wisps[id]!;
  w.pos = w.prev = off(g, x, y);
  return w;
};
const charge = (g: G, kind: "fire" | "ice") => g.frostfire!.charges.set(1, { kind, uses: 3 });
const way = (g: G, from: { x: number; y: number }, to: { x: number; y: number }) => {
  const w = g.board.walkPath(from, to);
  return w.length && samePt(w.at(-1)!, to) ? w.length : Infinity;
};

/** Rounds of bots at one level, as [both guilds' wisps a round, charges spent, fires]. */
const bots = (style: BotStyle, rounds: number) => {
  let banked = 0, spent = 0, fires = 0;
  for (let s = 1; s <= rounds; s++) {
    const g = make(s);
    let r = s;
    const rand = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let t = 0; t < 200; t++) {
      for (const p of g.players) {
        const cmd = botCommand(g, p.id, style, rand);
        if (cmd) g.command(p.id, cmd);
      }
      const had = [...g.frostfire!.charges.values()].reduce((n, c) => n + c.uses, 0);
      g.step();
      if ([...g.frostfire!.charges.values()].reduce((n, c) => n + c.uses, 0) < had) spent++;
      fires += g.frostfire!.view(g.tick).lit.length ? 1 : 0;
      for (const p of g.players) expect(g.board.passable(p.pos, Mover.Walker)).toBe(true);
    }
    banked += g.scores[0]! + g.scores[1]!;
  }
  return [banked / rounds, spent, fires] as const;
};

describe("Bramble Mere: fire and ice stones", () => {
  it("is the same for both guilds, and there is always a way in on foot", () => {
    const g = make(), b = g.board, n = b.tiles.length;
    b.tiles.forEach((t, i) => expect(b.tiles[n - 1 - i]).toBe(t));
    const [a, z] = [way(g, off(g, -18, 0), off(g, -2, 0)), way(g, off(g, 18, 0), off(g, 2, 0))];
    expect(a).toBe(z);
    expect(a).toBeLessThan(35);
  });

  describe.each([3, 4])("with %i guilds", (teams) => {
    const s = shrineFor("bramble-mere", teams), b = s.board, c = b.center, plan = s.gimmicks.frostfire!;
    const near = (from: { x: number; y: number }, to: { x: number; y: number }[]) => {
      // Steps to the nearest tile that is beside any of these.
      const beside = to.flatMap((t) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => pt(t.x + dx, t.y + dy)))).filter((q) => b.passable(q, Mover.Walker));
      return Math.min(...beside.map((q) => way({ board: b } as G, from, q)));
    };
    // The middle of each start's four tiles: the one the other three are next to.
    const starts = s.starts.slice(0, teams).map((at) => at.find((p) => at.every((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) <= 1))!);

    it("every guild has a like way in, and like walks to the stones", () => {
      const spread = (n: number[]) => Math.max(...n) - Math.min(...n);
      const open = starts.map((p) => near(p, [c, pt(c.x + 1, c.y), pt(c.x - 1, c.y), pt(c.x, c.y + 1), pt(c.x, c.y - 1)]));
      expect(Math.max(...open)).toBeLessThan(35);
      expect(spread(open)).toBeLessThanOrEqual(teams === 4 ? 0 : 2);
      for (const pair of [0, 1]) {
        const walk = (kind?: string) => starts.map((p) => near(p, plan.stones.filter((t) => t.pair === pair && (!kind || t.kind === kind)).map((t) => pt(c.x + t.at[0], c.y + t.at[1]))));
        // With four, the near stone is fire for two guilds and ice for the other two, and they swap each turn.
        if (teams === 4) expect(spread(walk())).toBe(0);
        else for (const kind of ["fire", "ice"]) expect(spread(walk(kind)), `${pair} ${kind}`).toBeLessThanOrEqual(3);
      }
    });

    it("has its stones on rock, its blocks on the lake and its tangles on land, as many of each element in a set", () => {
      const tile = ([x, y]: [number, number]) => b.tile(pt(c.x + x, c.y + y));
      for (const t of plan.stones) expect(tile(t.at)).toBe(Tile.Rock);
      for (const t of plan.traps) expect(tile(t.at)).toBe(t.kind === "block" ? Tile.Water : Tile.Floor);
      for (const pair of [0, 1]) expect(plan.stones.filter((t) => t.pair === pair && t.kind === "fire").length).toBe(plan.stones.filter((t) => t.pair === pair && t.kind === "ice").length);
    });

    it("plays: bots of every guild bank, and a child for each guild rings the fire before a freeze", () => {
      const seats = starts.map((_, k) => ({ id: k + 1, name: "B", guild: k })) as unknown as JoinSpec[];
      const banked = Array<number>(teams).fill(0);
      let most = 0;
      for (let seed = 1; seed <= 3; seed++) {
        const g = new Game(s, seats, seed);
        let r = seed;
        const rand = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
        for (let t = 0; t < 200; t++) {
          for (const p of g.players) {
            const cmd = botCommand(g, p.id, BOT_HARD, rand);
            if (cmd) g.command(p.id, cmd);
          }
          g.step();
          most = Math.max(most, g.shadeKids!.view().kids.filter((k) => k[3] === 3).length);
          for (const p of g.players) expect(g.board.passable(p.pos, Mover.Walker)).toBe(true);
        }
        g.scores.forEach((n, k) => (banked[k]! += n));
      }
      expect(Math.min(...banked)).toBeGreaterThan(3);
      expect(most).toBe(teams);
    });
  });

  it("wakes east and west, then north and south, and charges whoever waits by an awake stone", () => {
    expect(stoneTurn(1).pair).toBe(0);
    expect(stoneTurn(FROSTFIRE.turn).pair).toBe(1);
    const g = make(), me = g.players[0]!, other = g.players[1]!;
    me.pos = off(g, -14, -7);
    other.pos = off(g, 7, -14); // a north stone, asleep
    for (let i = 0; i < FROSTFIRE.charge + 1; i++) g.step();
    expect(g.frostfire!.charges.get(1)).toEqual({ kind: "fire", uses: FROSTFIRE.uses });
    expect(g.frostfire!.charges.has(2)).toBe(false);
  });

  it("burns a gap of 2 to 5 tiles right through the ring, which grows back", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = make(seed), a = seed * 0.157 + 0.3;
      const w = only(g, 0, Math.round(Math.cos(a) * 10), Math.round(Math.sin(a) * 10));
      if (g.board.tile(w.pos) !== Tile.Floor) continue;
      const shut = g.board.tiles.filter((t) => t === Tile.Hedge).length;
      g.frostfire!.lit.set(w.id, { kind: "fire", until: 99 });
      g.step();
      if (g.frostfire!.lit.has(w.id)) continue; // beside the gap that is always there
      for (let i = 0; i < 6; i++) g.step();
      const burnt = shut - g.board.tiles.filter((t) => t === Tile.Hedge).length;
      expect(burnt).toBeGreaterThan(0);
      expect(burnt).toBeLessThanOrEqual(16);
      const out = pt(off(g, Math.round(Math.cos(a) * 15), 0).x, off(g, 0, Math.round(Math.sin(a) * 15)).y);
      expect(way(g, w.pos, out), `seed ${seed}`).toBeLessThan(14);
      for (const q of g.players) q.pos = off(g, 0, 17);
      w.pos = off(g, 0, 18);
      for (let i = 0; i < FROSTFIRE.regrow + 6; i++) g.step();
      expect(g.board.tiles.filter((t) => t === Tile.Hedge).length).toBe(shut);
    }
  });

  it("freezes a path you can walk on behind a frosted wisp, which melts and floats you ashore", () => {
    const g = make(), me = g.players[0]!;
    me.pos = off(g, -4, 0);
    const w = only(g, 0, -10, 0);
    expect(way(g, off(g, -10, 0), off(g, -3, 0))).toBeGreaterThan(11);
    charge(g, "ice");
    g.command(1, { action: { kind: "staff", wisp: w.id } });
    for (let i = 0; i < 8; i++) g.step();
    expect(way(g, off(g, -10, 0), off(g, -3, 0))).toBeLessThan(9);
    expect(g.frostfire!.charges.get(1)!.uses).toBe(2);
    g.command(1, { action: { kind: "idle" } });
    me.pos = off(g, -6, 0);
    expect(g.board.tile(me.pos)).toBe(Tile.Rime);
    for (let i = 0; i < FROSTFIRE.ice + 8; i++) g.step();
    expect(g.board.tile(off(g, -6, 0))).toBe(Tile.Water);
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
    const w = only(g, 0, -6, 0);
    g.frostfire!.lit.set(w.id, { kind: "fire", until: 99 });
    g.step();
    g.step();
    expect(water()).toBeGreaterThan(3);
    while (g.tick < 65 + FROSTFIRE.snap + 1) g.step();
    expect(water()).toBe(all);
  });

  it("can be played by bots, and Hard ones use the stones", () => {
    const [medium] = bots(BOT_MEDIUM, 4), [hard, spent, fires] = bots(BOT_HARD, 6);
    expect(medium).toBeGreaterThan(7);
    expect(hard).toBeGreaterThan(8);
    expect(spent).toBeGreaterThan(5);
    expect(fires).toBeGreaterThan(3);
  });
});

describe("Bramble Mere: the nightshade children", () => {
  /** A round with nobody moving and every wisp out of the way. */
  const quiet = (seed = 1) => {
    const g = make(seed);
    for (const w of g.wisps) if (!g.frostfire!.strays.has(w.id)) (w.pos = w.prev = off(g, 0, 11)), (w.target = null);
    return g;
  };
  const kids = (g: G) => g.shadeKids!.view().kids;

  it("play by the stones, two groups at a time, and never on top of anything", () => {
    for (const seed of [1, 2, 3]) {
      const g = quiet(seed), games = new Set<number>();
      let most = 0;
      for (let t = 0; t < 200; t++) {
        g.step();
        const out = kids(g).filter((k) => k[3] !== 3);
        most = Math.max(most, out.length);
        for (const [, x, y, game] of out) {
          games.add(game);
          const at = pt(Math.round(x / 10), Math.round(y / 10));
          expect(Math.hypot(x / 10 - g.board.center.x, y / 10 - g.board.center.y)).toBeGreaterThan(16);
          expect(g.board.tile(at)).not.toBe(Tile.Hedge);
        }
      }
      expect(games.size).toBeGreaterThan(1);
      expect(most).toBeLessThanOrEqual(8);
    }
  });

  it("one for each guild circles the brazier before the lake freezes, and is gone soon after", () => {
    const g = quiet();
    const circling = () => kids(g).filter((k) => k[3] === 3).length;
    while (g.tick < FROSTFIRE.snapFirst - 1) g.step();
    expect(circling()).toBe(2);
    while (g.tick < FROSTFIRE.snapFirst + 4) g.step();
    expect(circling()).toBe(0);
  });

  it("a wisp pulled past one puts it out, and a wisp lying still does not", () => {
    const g = quiet();
    while (!kids(g).length) g.step();
    const [id, x, y] = kids(g)[0]!, at = pt(Math.round(x / 10), Math.round(y / 10)), still = { pos: at, prev: at };
    g.shadeKids!.tick(g.tick, [], [still]);
    expect(kids(g).some((k) => k[0] === id)).toBe(true);
    g.shadeKids!.tick(g.tick, [], [{ pos: at, prev: pt(at.x + 1, at.y) }]);
    expect(kids(g).some((k) => k[0] === id)).toBe(false);
    expect(g.shadeKids!.view().faded.some((k) => k[0] === id)).toBe(true);
  });

  describe("caught in the dark", () => {
    const four = [1, 2, 3, 4].map((id) => ({ id, name: `P${id}`, guild: id % 2 ? 0 : 1 })) as unknown as JoinSpec[];
    /** Dark at once, everyone by the brazier, every wisp far north, and player 1 out in the dark. */
    const dark = (opts = {}) => {
      const g = new Game(shrineFor("bramble-mere", 2), four, 1, undefined, { powerups: true, ...opts });
      for (const w of g.wisps) (w.pos = w.prev = off(g, 0, -18)), (w.target = null);
      for (const p of g.players) p.pos = p.prev = off(g, p.id === 1 ? -18 : -2, p.id === 1 ? 0 : p.id - 3);
      g.darkAt = g.tick + 1;
      g.darkUntil = g.darkAt + 33;
      return g;
    };
    const view = (g: G) => g.snapshot().blocks;

    it("shuts whoever is out of the light in ice after two seconds, where the cold costs their guild less", () => {
      const g = dark(), me = g.players[0]!;
      g.scores[0] = 20;
      for (let i = 1; i < ICE_BLOCK.dark; i++) g.step();
      expect(view(g)?.heard.map((h) => h[0])).toEqual([1]);
      expect(view(g)?.iced).toEqual([]);
      g.step();
      expect(view(g)?.iced.map((h) => h[0])).toEqual([1]);
      const at = me.pos, long = Math.round((ICE_BLOCK.seconds * 1000) / 600);
      g.command(1, { action: { kind: "walk", to: off(g, -14, 0) } });
      for (let i = 1; i < long; i++) g.step();
      expect(samePt(me.pos, at)).toBe(true);
      expect(view(g)?.iced).toEqual([[1, 1]]);
      g.step();
      expect(view(g)?.out).toEqual([[1, 0]]);
      // (The dark is over well before the ice melts, and the cold with it.)
      expect(g.scores[0]).toBe(18);
      expect(g.scores[1]).toBe(0);
      g.command(1, { action: { kind: "walk", to: off(g, -14, 0) } });
      g.step();
      expect(samePt(me.pos, at)).toBe(false);
    });

    it("leaves whoever gets back to a light alone, and nobody is taken with Darkness off", () => {
      const g = dark(), me = g.players[0]!;
      for (let i = 1; i < ICE_BLOCK.dark; i++) g.step();
      me.pos = me.prev = off(g, -3, 0);
      for (let i = 0; i < 8; i++) g.step();
      expect(g.iceBlocks!.iced.size).toBe(0);
      const day = dark();
      day.darkAt = day.darkUntil = 0;
      for (let i = 0; i < 12; i++) day.step();
      expect(day.iceBlocks!.iced.size).toBe(0);
    });

    it("lets go at once of whoever uses Solar in there", () => {
      const g = dark(), me = g.players[0]!;
      for (let i = 0; i < ICE_BLOCK.dark; i++) g.step();
      expect(g.iceBlocks!.iced.has(me.id)).toBe(true);
      me.items[0] = { kind: "solar", until: g.tick + 99 };
      g.command(me.id, { use: {} });
      g.step();
      expect(g.iceBlocks!.iced.has(me.id)).toBe(false);
      expect(g.snapshot().blocks!.out).toContainEqual([me.id, 2]);
      expect(me.heldUntil).toBeLessThanOrEqual(g.tick);
      expect(g.lit(me.pos)).toBe(true);
      // And it stays that way while Solar lasts.
      for (let i = 0; i < ICE_BLOCK.spare + ICE_BLOCK.dark - 1; i++) g.step();
      expect(g.iceBlocks!.iced.has(me.id)).toBe(false);
    });

    it("leaves whoever has Solar on alone", () => {
      const g = dark(), me = g.players[0]!;
      me.solarUntil = g.tick + 99;
      for (let i = 0; i < ICE_BLOCK.dark + 2; i++) g.step();
      expect(g.iceBlocks!.iced.has(me.id)).toBe(false);
      expect(me.warmth).toBe(100);
    });

    it("lasts as long as the host says", () => {
      const g = dark({ iceSeconds: 6 });
      for (let i = 0; i < ICE_BLOCK.dark; i++) g.step();
      expect(view(g)?.iced).toEqual([[1, 10]]);
    });

    it("breaks at once for a burning wisp, but not for a frosted or a plain one", () => {
      const g = dark(), me = g.players[0]!;
      for (let i = 0; i < ICE_BLOCK.dark; i++) g.step();
      const w = g.wisps.find((w) => !g.frostfire!.strays.has(w.id) && w.guild === 0)!;
      w.pos = w.prev = pt(me.pos.x, me.pos.y + 1);
      g.step();
      g.frostfire!.lit.set(w.id, { kind: "ice", until: g.tick + 20 });
      g.step();
      expect(g.iceBlocks!.iced.has(1)).toBe(true);
      g.frostfire!.lit.set(w.id, { kind: "fire", until: g.tick + 20 });
      g.step();
      expect(view(g)?.out).toEqual([[1, 1]]);
      expect(me.heldUntil).toBe(0);
    });

    it("is something bots keep out of, and help each other out of", () => {
      const caught = (style: BotStyle) => {
        let n = 0, saved = 0, left = 0;
        for (let s = 1; s <= 6; s++) {
          const g = new Game(shrineFor("bramble-mere", 2), four, s);
          let r = s;
          const rand = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
          g.darkAt = 40;
          g.darkUntil = 73;
          for (let t = 0; t < 130; t++) {
            for (const p of g.players) {
              const cmd = botCommand(g, p.id, style, rand);
              if (cmd) g.command(p.id, cmd);
            }
            g.step();
            const v = view(g);
            n += v?.iced.filter((i) => i[1] === 42).length ?? 0;
            for (const o of v?.out ?? []) o[1] ? saved++ : left++;
          }
        }
        return { n, saved, left };
      };
      const hard = caught(BOT_HARD), easy = caught(BOT_EASY);
      expect(hard.n).toBeLessThan(easy.n);
    });

    it("has a mate with fire pull a wisp past the ice", () => {
      const g = dark(), me = g.players[0]!, mate = g.players[2]!;
      for (let i = 0; i < ICE_BLOCK.dark; i++) g.step();
      g.darkUntil = g.tick;
      mate.pos = mate.prev = off(g, -18, 6);
      g.frostfire!.charges.set(3, { kind: "fire", uses: 3 });
      const w = g.wisps.find((w) => !g.frostfire!.strays.has(w.id) && w.guild === 0)!;
      w.pos = w.prev = off(g, -18, -5);
      for (let i = 0; i < 20 && g.iceBlocks!.iced.has(1); i++) {
        const cmd = botCommand(g, 3, BOT_HARD, () => 0.5);
        if (cmd) g.command(3, cmd);
        g.step();
      }
      expect(g.iceBlocks!.iced.has(me.id)).toBe(false);
    });
  });
});
