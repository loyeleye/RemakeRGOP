import { describe, expect, it } from "vitest";
import { BOT_EASY, BOT_HARD, BOT_MEDIUM, botCommand, botTraces, type BotStyle } from "../src/engine/bot.js";
import { HABITS_EASY, HABITS_HARD, HABITS_MEDIUM, type HarvestHabits } from "../src/engine/bot-habits.js";
import { Mover, cheb, pt, type Pt } from "../src/engine/board.js";
import { Game } from "../src/engine/game.js";
import { inGrass, quarterOf } from "../src/engine/harvest.js";
import { shrineFor } from "../src/engine/maps.js";

const mid = () => 0.5;
/** A style with only the habits given: the rest as a Hard bot has them, and it never dawdles. */
const only = (h: Partial<HarvestHabits>): BotStyle => ({ ...BOT_HARD, sloppiness: 0, habits: { ...HABITS_HARD, ...h } });
const intent = (g: Game, id = 1) => botTraces(g).get(id)?.intent ?? "";

/** Harvest Cross with one of each guild, everyone and every wisp out of the way but what a test puts back. */
function field() {
  const g = new Game(shrineFor("dark-harvest", 2, 3), [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 2, 1, { harvest: true, roundTicks: 5000 });
  const b = g.board, c = b.center, plan = g.shrine.gimmicks.harvest!;
  const open = (p: Pt, r: number) => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const q = pt(p.x + x, p.y + y);
      if (!b.inside(q) || !b.passable(q, Mover.Walker) || quarterOf(plan, q.x - c.x, q.y - c.y) < 0 || inGrass(plan, q.x - c.x, q.y - c.y)) return false;
    }
    return true;
  };
  let at: Pt | null = null;
  for (let y = 0; y < b.height && !at; y++) for (let x = 0; x < b.width && !at; x++) if (open(pt(x, y), 5) && !g.braziers.some((z) => cheb(z.pos, pt(x, y)) < 10)) at = pt(x, y);
  g.players[0]!.pos = g.players[0]!.prev = at!;
  return { g, at: at!, me: g.players[0]!, rival: g.players[1]! };
}

describe("Dark Harvest bots' habits", () => {
  it("each level follows more of the map, and slips less, than the one below", () => {
    const [e, m, h] = [HABITS_EASY, HABITS_MEDIUM, HABITS_HARD];
    for (const k of ["aware", "recall", "word", "sense", "flee", "angles", "sight", "road"] as const) expect([k, e[k] < m[k] && m[k] < h[k]]).toEqual([k, true]);
    for (const k of ["settled", "behind", "notice", "busy", "wrongSpot", "closeUp", "linger"] as const) expect([k, e[k] > m[k] && m[k] > h[k]]).toEqual([k, true]);
    expect([BOT_EASY.habits, BOT_MEDIUM.habits, BOT_HARD.habits]).toEqual([e, m, h]);
  });

  it("a bot doesn't know of a wisp far off until it looks the map over", () => {
    const { g, at, me } = field();
    const far = g.wisps.filter((w) => w.guild === 0 && cheb(w.pos, at) > 20);
    expect(far.length).toBeGreaterThan(0);
    for (const w of g.wisps) if (w.guild === 0 && !far.includes(w)) w.guild = 1;
    const style = only({ aware: 8, glance: [50, 50], recall: 0 });
    // Its first look is on its first decision; after that it knows of nothing till the next.
    expect(botCommand(g, 1, style, mid)).not.toBeNull();
    g.tick += 2;
    me.action = { kind: "idle" };
    expect(botCommand(g, 1, style, mid)).toBeNull();
    // With nothing to do it looks again soon.
    g.tick += 3;
    expect(botCommand(g, 1, style, mid)).not.toBeNull();
  });

  it("a bot with its staff on a wisp is slower to notice a mask", () => {
    const flees = (busy: boolean) => {
      const { g, at, me, rival } = field();
      const w = g.wisps.find((q) => q.guild === 0)!;
      w.pos = w.prev = pt(at.x - 5, at.y);
      rival.pos = rival.prev = pt(at.x + 4, at.y);
      Object.assign(rival.hv!, { role: "mask", kind: "standard", quarter: quarterOf(g.shrine.gimmicks.harvest!, at.x - g.board.center.x, at.y - g.board.center.y) });
      if (busy) me.action = { kind: "staff", wisp: w.id };
      for (let t = 0; t < 12; t++, g.tick++) {
        botCommand(g, 1, only({ notice: 1, busy: 6 }), mid);
        if (/a mask is close|burning/.test(intent(g))) return t;
      }
      return 99;
    };
    expect(flees(false)).toBe(1);
    expect(flees(true)).toBe(4);
  });

  it("clicks a wisp from the wrong spot, or walks right up to it, as often as its habits say", () => {
    const first = (h: Partial<HarvestHabits>) => {
      const { g, at } = field();
      for (const w of g.wisps) if (w.guild === 0) w.guild = 1;
      const w = g.wisps[0]!;
      w.guild = 0;
      w.pos = w.prev = pt(at.x + 5, at.y);
      const cmd = botCommand(g, 1, only(h), mid);
      return { cmd, w, why: intent(g) };
    };
    const drag = first({ wrongSpot: 1 }), close = first({ closeUp: 1 }), clean = first({});
    expect(drag.cmd?.action).toEqual({ kind: "staff", wisp: drag.w.id });
    expect(drag.why).toContain("wrong spot");
    expect(close.why).toContain("right up to");
    expect(clean.why).not.toMatch(/wrong spot|right up to/);
  });

  it("a mask rests after its gaze by its habits, and a Hard one doesn't", () => {
    const rests = (h: Partial<HarvestHabits>) => {
      const { g, at, me, rival } = field();
      rival.pos = rival.prev = g.shrine.starts[1]![0]!;
      Object.assign(me.hv!, { role: "mask", kind: "standard", quarter: quarterOf(g.shrine.gimmicks.harvest!, at.x - g.board.center.x, at.y - g.board.center.y) });
      me.hv!.charge = { to: pt(at.x + 3, at.y), at: g.tick + 1, burned: [] };
      botCommand(g, 1, only(h), mid);
      me.hv!.charge = null;
      let n = 0;
      for (let t = 0; t < 12; t++) {
        g.tick++;
        botCommand(g, 1, only(h), mid);
        if (intent(g).includes("taking a moment")) n++;
      }
      return n;
    };
    expect(rests({})).toBe(0);
    expect(rests({ rest: { chance: 1, ticks: [4, 4] } })).toBe(4);
  });

  it("goes for a mask sooner once it sees that it is behind", () => {
    const goes = (behind: number, by: number) => {
      const { g, me } = field();
      g.scores[1] = by;
      // (Its first mask would be due at 60 + half of 220 ticks: 170.)
      botCommand(g, 1, only({ behind }), mid);
      g.tick += 100;
      me.action = { kind: "idle" };
      // (A guild of one asks only half the time.)
      botCommand(g, 1, only({ behind }), () => 0.4);
      return intent(g).includes("arch");
    };
    expect(goes(10, 9)).toBe(false);
    expect(goes(10, 10)).toBe(true);
  });
});
