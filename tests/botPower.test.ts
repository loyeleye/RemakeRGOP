import { describe, expect, it } from "vitest";
import { pt } from "../src/engine/board.js";
import { Game, type JoinSpec } from "../src/engine/game.js";
import { buildShrine, shrineFor, type Shrine } from "../src/engine/maps.js";
import { POWER, type PowerKind } from "../src/engine/powerups.js";
import { BOT_EASY, BOT_HARD, BOT_MEDIUM, botCommand, powerCommand } from "../src/engine/bot.js";

/** An empty 27x27 shrine: the brazier in the middle, Dawn starts west, Dusk east. */
function openShrine(): Shrine {
  const rows = Array.from({ length: 27 }, (_, y) => (y === 0 || y === 26 ? "#".repeat(27) : "#" + ".".repeat(25) + "#"));
  const shrine = buildShrine({ id: "t", name: "t", blurb: "", rows: rows.slice(0, 14), scale: 1, rings: [] });
  shrine.wispSpawns = [[pt(13, 3)], [pt(13, 23)]];
  shrine.spawnField = [pt(13, 3), pt(13, 23), pt(13, 5), pt(13, 21)];
  shrine.starts = [[pt(3, 13)], [pt(23, 13)]];
  return shrine;
}
const duo: JoinSpec[] = [
  { id: 1, guild: 0, name: "A" },
  { id: 2, guild: 1, name: "B" },
];
const give = (g: Game, id: number, kind: PowerKind) => {
  g.players.find((p) => p.id === id)!.items = [{ kind, until: g.tick + POWER.hold }];
};
const always = () => 0;

describe("bots and power-ups", () => {
  it("walk to a token that's close", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true });
    const me = g.players[0]!;
    g.tokens.push({ id: 99, kind: "mud", x: me.pos.x + 3, y: me.pos.y, until: g.tick + 50 } as never);
    const cmd = powerCommand(g, me, BOT_HARD, always);
    expect(cmd?.action).toEqual({ kind: "walk", to: { x: me.pos.x + 3, y: me.pos.y } });
  });

  it("with two slots: still fetch a token while one slot is free, but not a kind already held", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true, slots: 2 });
    const me = g.players[0]!;
    // Darkness held and not worth using (nobody ahead), so the bot keeps it and goes for more.
    me.items = [{ kind: "dark", until: g.tick + POWER.hold }];
    g.tokens.push({ id: 98, kind: "dark", x: me.pos.x + 2, y: me.pos.y, until: g.tick + 50 } as never);
    g.tokens.push({ id: 99, kind: "mud", x: me.pos.x + 3, y: me.pos.y, until: g.tick + 50 } as never);
    expect(powerCommand(g, me, BOT_HARD, always)?.action).toEqual({ kind: "walk", to: { x: me.pos.x + 3, y: me.pos.y } });
  });

  it("with two slots: use the item in the second slot when the first isn't worth it yet", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true, slots: 2 });
    const me = g.players[0]!;
    me.items = [{ kind: "dark", until: g.tick + POWER.hold }, { kind: "mud", until: g.tick + POWER.hold }];
    expect(powerCommand(g, me, BOT_HARD, always)?.use).toEqual({ slot: 1 });
  });

  it("leave a token that's too far for their level", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true });
    const me = g.players[0]!;
    g.tokens.push({ id: 99, kind: "mud", x: me.pos.x + 7, y: me.pos.y, until: g.tick + 50 } as never);
    expect(powerCommand(g, me, BOT_MEDIUM, always)).toBeUndefined();
    expect(powerCommand(g, me, BOT_HARD, always)?.action?.kind).toBe("walk");
  });

  it("use Mud straight away, and Freeze on a rival wisp near the brazier", () => {
    const g = new Game(openShrine(), duo, 7, 2, { powerups: true });
    const me = g.players[0]!;
    give(g, 1, "mud");
    expect(powerCommand(g, me, BOT_HARD, always)).toEqual({ use: {} });
    give(g, 1, "freeze");
    const rival = g.wisps.find((w) => w.guild === 1)!;
    rival.pos = pt(g.board.center.x + 3, g.board.center.y);
    me.pos = pt(g.board.center.x - 2, g.board.center.y);
    expect(powerCommand(g, me, BOT_HARD, always)).toEqual({ use: { at: { x: rival.pos.x, y: rival.pos.y } } });
  });

  it("hold Darkness while behind", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true });
    give(g, 1, "dark");
    g.scores[1] = 3;
    expect(powerCommand(g, g.players[0]!, BOT_HARD, always)).toBeUndefined();
    g.scores[0] = 5;
    expect(powerCommand(g, g.players[0]!, BOT_HARD, always)).toEqual({ use: {} });
  });

  it("step out of an awake Evil Eye's cone", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true });
    const me = g.players[0]!;
    me.pos = pt(8, 13);
    g.eyes.push({ id: 1, guild: 1, pos: pt(12, 13), prev: pt(12, 13), wakeAt: 0, until: 999, warn: null, warnUntil: 0, nextJump: 0, face: Math.PI } as never);
    const cmd = powerCommand(g, me, BOT_HARD, always);
    expect(cmd?.action?.kind).toBe("walk");
    const to = (cmd!.action as { to: { x: number; y: number } }).to;
    expect(g.inCone(g.eyes[0]!, to as never)).toBe(false);
  });

  it("pick up and use items through a whole bot round on a real shrine", () => {
    // Easy bots pick up few items and hold some (Dark while behind, say) for the whole round, so
    // one round can pass with nothing used: across a few rounds, every level uses something.
    for (const style of [BOT_EASY, BOT_MEDIUM, BOT_HARD]) {
      const used = new Set<string>();
      for (const start of [12345, 4, 6, 7]) {
        const g = new Game(shrineFor("ember-quarry", 2), duo, 3, 6, { powerups: true, tokenGap: 8 });
        let seed = start;
        const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
        for (let i = 0; i < 400 && !g.finished; i++) {
          for (const p of g.players) {
            const before = p.items[0]?.kind;
            const cmd = botCommand(g, p.id, style, rand);
            if (cmd) g.command(p.id, cmd);
            if (before && cmd?.use) used.add(before);
          }
          g.step();
        }
      }
      expect(used.size).toBeGreaterThan(0);
    }
  });
  it("use Moonbeam on an orb only the longer reach gets to, then pull it", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true });
    const me = g.players[0]!;
    me.pos = pt(13, 13 - 2);
    const w = g.wisps.find((q) => q.guild === me.guild)!;
    w.pos = pt(13, 24);
    give(g, 1, "reach");
    expect(powerCommand(g, me, BOT_HARD, always)?.use).toEqual({});
    g.command(1, { use: {} });
    g.step();
    const cmd = powerCommand(g, me, BOT_HARD, always);
    expect(cmd?.action).toEqual({ kind: "staff", wisp: w.id });
  });

  it("hold Moonbeam when nothing is out of reach", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true });
    const me = g.players[0]!;
    for (const w of g.wisps) w.pos = pt(me.pos.x + 2, me.pos.y + 1);
    give(g, 1, "reach");
    expect(powerCommand(g, me, BOT_HARD, () => 0.5)).toBeUndefined();
  });
  it("send a Wave that sweeps its own orb toward the brazier", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true });
    const me = g.players[0]!;
    me.pos = me.prev = pt(4, 13);
    const w = g.wisps.find((q) => q.guild === me.guild)!;
    w.pos = w.prev = pt(7, 13);
    for (const o of g.wisps) if (o !== w) o.pos = o.prev = pt(13, 24);
    give(g, 1, "tide");
    const use = powerCommand(g, me, BOT_HARD, always)?.use;
    expect(use?.at).toBeDefined();
    // It rolls east, toward the brazier, from in front of the orb.
    expect(use!.at!.y).toBe(13);
    expect(use!.at!.x).toBeGreaterThan(4);
    expect(use!.at!.x).toBeLessThanOrEqual(7);
  });

  it("hold a Wave when it would help nobody", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true });
    const me = g.players[0]!;
    for (const o of g.wisps) o.pos = o.prev = pt(22, 24);
    give(g, 1, "tide");
    expect(powerCommand(g, me, BOT_HARD, () => 0.5)).toBeUndefined();
  });
});
