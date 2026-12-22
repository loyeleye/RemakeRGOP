import { describe, expect, it } from "vitest";
import { BONFIRE, FOE_ENERGY, Game, ROUND_TICKS, type JoinSpec } from "../src/engine/game.js";
import { shrineFor } from "../src/engine/maps.js";
import { Tile } from "../src/engine/board.js";
import { BOT_HARD, BOT_MEDIUM, botCommand } from "../src/engine/bot.js";

const duo: JoinSpec[] = [
  { id: 1, guild: 0, name: "Bot" },
  { id: 2, guild: 1, name: "Idle" },
];

function seeded(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
}

/** Plays a round with player 1 as a bot and player 2 standing still. */
function play(g: Game, style = BOT_HARD, ticks = ROUND_TICKS) {
  const rand = seeded(9);
  for (let i = 0; i < ticks && !g.finished; i++) {
    const cmd = botCommand(g, 1, style, rand);
    if (cmd) g.command(1, cmd);
    g.step();
  }
}

describe("bots in each match type", () => {
  it("Bonfire: a bot fetches its wisps into the ring and scores", () => {
    for (const style of [BOT_MEDIUM, BOT_HARD]) {
      const g = new Game(shrineFor("ember-quarry", 2), duo, 4, 6, { bonfire: true });
      play(g, style);
      expect(g.scores[0]).toBeGreaterThan(g.scores[1]!);
      expect(g.scores[0]).toBeGreaterThan(3);
    }
  });

  it("Bonfire: heads for the next spot just before the ring moves", () => {
    const g = new Game(shrineFor("ember-quarry", 2), duo, 4, 6, { bonfire: true });
    while (g.bonfireMoving() || g.bonfireMoveIn() > BONFIRE.warn - 2) g.step();
    const next = g.bonfireNext!;
    const cmd = botCommand(g, 1, { ...BOT_HARD, sloppiness: 0 }, () => 0.99);
    const to = cmd?.action?.kind === "walk" ? cmd.action.to : null;
    expect(to).not.toBeNull();
    expect(Math.hypot(to!.x - next.x, to!.y - next.y)).toBeLessThanOrEqual(BONFIRE.radius);
  });

  it("Last light: a bot keeps its flame lit longer than an idle guild", () => {
    const g = new Game(shrineFor("ember-quarry", 2), duo, 4, 6, { lastLight: true });
    play(g, BOT_HARD, 2000);
    expect(g.finished).toBe(true);
    expect(g.winner()).toBe(0);
  });
});

describe("golden wisp", () => {
  it("anyone can pull it, a touch claims it, and it goes home after banking", () => {
    const g = new Game(shrineFor("ember-quarry", 2), duo, 4, 6, { golden: true });
    const w = g.wisps.find((q) => q.guild === 1)!;
    w.golden = true;
    const p = g.players[0]!;
    expect(g.canAffect({ ...p, mode: "pull" }, w)).toBe(true);
    (g as unknown as { claimGold(p: unknown, w: unknown): void }).claimGold(p, w);
    expect(w.guild).toBe(0);
    (g as unknown as { bankWisp(w: unknown): void }).bankWisp(w);
    expect(g.scores[0]).toBe(5);
    expect(w.guild).toBe(1);
    expect(w.golden).toBe(false);
  });

  it("claiming one costs 5 ticks of energy, and needs that much", () => {
    const g = new Game(shrineFor("ember-quarry", 2), duo, 4, 6, { golden: true });
    const w = g.wisps.find((q) => q.guild === 1)!;
    w.golden = true;
    const p = g.players[0]!;
    const claim = (g as unknown as { claimGold(p: unknown, w: unknown): void }).claimGold.bind(g);
    p.energy = FOE_ENERGY.claim - 1;
    claim(p, w);
    expect(w.guild).toBe(1);
    p.energy = FOE_ENERGY.full;
    claim(p, w);
    expect(w.guild).toBe(0);
    g.step();
    expect(p.energy).toBe(FOE_ENERGY.full - FOE_ENERGY.claim);
  });

  it("is worth 6 if it was solar charged, for whichever guild banks it", () => {
    const g = new Game(shrineFor("ember-quarry", 2), duo, 4, 6, { golden: true, powerups: true });
    const w = g.wisps.find((q) => q.guild === 0)!;
    w.golden = true;
    w.solar = g.tick + 50;
    (g as unknown as { claimGold(p: unknown, w: unknown): void }).claimGold(g.players[1]!, w);
    (g as unknown as { bankWisp(w: unknown): void }).bankWisp(w);
    expect(g.scores[1]).toBe(6);
  });
});

describe("rival orbs", () => {
  it("the owner's staff wins its own orb back from a rival's push, once the rival who clicked first has had it two ticks", () => {
    const g = new Game(shrineFor("ember-quarry", 2), duo, 4, 6);
    const w = g.wisps.find((q) => q.guild === 0)!;
    // On open ground, two tiles clear either side (where it spawned may have a pillar beside it).
    const open = g.shrine.spawnField.find((s) => [-2, -1, 0, 1, 2].every((dx) => g.board.tile({ x: s.x + dx, y: s.y } as never) === Tile.Floor) && !g.wisps.some((o) => o !== w && Math.abs(o.pos.y - s.y) <= 1 && Math.abs(o.pos.x - s.x) <= 3))!;
    w.pos = w.prev = open;
    const [a, b] = g.players as [Game["players"][number], Game["players"][number]];
    // Put both next to the orb, the rival first in order so it touches first each tick.
    b.order = -1;
    const free = (dx: number) => ({ x: w.pos.x + dx, y: w.pos.y });
    a.pos = a.prev = free(-2) as never;
    b.pos = b.prev = free(2) as never;
    b.mode = "push";
    g.command(2, { action: { kind: "staff", wisp: w.id } });
    g.step();
    g.command(1, { action: { kind: "staff", wisp: w.id } });
    g.step();
    // The rival clicked first, with nobody on it: theirs for this tick too. The owner's staff stays on it.
    expect(a.beam).toBe(w.id);
    expect(a.slipped).toBe(false);
    expect(w.holder).toBe(b.id);
    // Then it is the owner's again. (The push drives it at the owner, who backs off from it, so stand them clear of it first.)
    a.pos = a.prev = { x: w.pos.x - 3, y: w.pos.y } as never;
    g.step();
    expect(a.slipped).toBe(false);
    expect(w.holder).toBe(a.id);
  });

  it("touching rival orbs drains energy in 8 ticks; it waits 2 ticks, then refills in 10", () => {
    const g = new Game(shrineFor("ember-quarry", 2), duo, 4, 6);
    const p = g.players[1]!;
    const w = g.wisps.find((q) => q.guild === 0)!;
    p.mode = "push";
    let touched = 0;
    for (let i = 0; i < 30 && touched < 20; i++) {
      p.pos = p.prev = { x: w.pos.x + 1, y: w.pos.y } as never;
      if (!g.board.passable(p.pos, 0 as never)) break;
      g.command(p.id, { action: { kind: "staff", wisp: w.id } });
      g.step();
      if (p.foeTouch) touched++;
      else break;
    }
    expect(touched).toBe(8);
    let ticks = 0;
    while (p.energy < FOE_ENERGY.full && ticks < 30) {
      g.command(p.id, { action: { kind: "idle" } });
      g.step();
      ticks++;
    }
    // The tick that refused the 9th touch already paid for the 8th, which is the first of the 2 resting ticks.
    expect(ticks).toBe(FOE_ENERGY.rest - 1 + 10);
  });

  it("Six Hearths: bots take lamp posts by day and keep to the light at night", () => {
    const four: JoinSpec[] = [1, 2, 3, 4].map((id) => ({ id, guild: ((id - 1) % 2) as 0 | 1, name: `Bot ${id}` }));
    const shrine = shrineFor("six-hearths", 2, 1);
    const nf = shrine.gimmicks.nightfall!;
    const g = new Game(shrine, four, 1, 2, { bonfire: true, roundTicks: 400 });
    const rand = seeded(7919);
    let postsAtDusk = 0, grabs = 0, darkAndHunted = 0, nightTicks = 0;
    const hurt = new Map<number, number>();
    // The first day and the first night.
    for (let i = 0; i < nf.day + nf.night; i++) {
      for (const p of g.players) {
        const cmd = botCommand(g, p.id, BOT_HARD, rand);
        if (cmd) g.command(p.id, cmd);
      }
      g.step();
      if (g.tick === nf.day) postsAtDusk = g.posts.filter((l) => l.owner >= 0).length;
      for (const p of g.players) {
        if (p.hurtBy === "shade" && p.hurtAt !== (hurt.get(p.id) ?? 0)) grabs++;
        hurt.set(p.id, p.hurtAt);
        if (!g.isNight()) continue;
        nightTicks++;
        if (!g.nightLit(p.pos, p.guild) && g.standers.some((s) => !s.out && Math.max(Math.abs(s.pos.x - p.pos.x), Math.abs(s.pos.y - p.pos.y)) <= 6)) darkAndHunted++;
      }
    }
    expect(postsAtDusk).toBeGreaterThanOrEqual(1);
    // A grab costs a point: before bots knew the night, four of them lost five or more in a first night.
    expect(grabs).toBeLessThanOrEqual(2);
    expect(darkAndHunted / nightTicks).toBeLessThan(0.15);
  });
});
