import { describe, expect, it } from "vitest";
import { BONFIRE, Game, ROUND_TICKS, type JoinSpec } from "../src/engine/game.js";
import { shrineFor } from "../src/engine/maps.js";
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
