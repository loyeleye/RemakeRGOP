// Part 3's Bazaar, a rough (server/bazaar.ts; the gameplay thread's brief). The stall game's round is the multiplayer Room,
// driven here the way the page drives it (client/main.ts: startStallRound and stallDone).
import { describe, expect, it } from "vitest";
import { BAZAAR as B, BAZAAR_ROWS, bazaarOpen } from "../src/engine/bazaar.js";
import { shrineById } from "../src/engine/maps.js";
import type { ServerMsg } from "../src/engine/protocol.js";
import { BazaarRoom, newPurse, type BazaarPurse, type StallBack } from "../src/server/bazaar.js";
import { Room, type Clock } from "../src/server/room.js";

const room = (purse?: BazaarPurse, back?: StallBack) => {
  const r = new BazaarRoom({ every: () => () => {} }, () => 1);
  if (purse) r.purse = purse;
  if (back) r.back = back;
  const lines: string[] = [];
  r.connect((m) => m.t === "say" && lines.push(...m.lines.map((l) => l.text))).message(JSON.stringify({ t: "hello" }));
  return { r, lines };
};
const walkTo = (r: BazaarRoom, x: number, y: number, most = 400) => {
  r.bot = () => ({ to: { x, y } });
  for (let i = 0; i < most && !(r.rook().pos.x === x && r.rook().pos.y === y) && !r.botView().ask; i++) r.onTick();
  r.bot = null;
};
const manualClock = (): Clock & { fire(): void } => {
  let fn: (() => void) | null = null;
  return { every: (_ms, f) => ((fn = f), () => (fn = null)), fire: () => fn?.() };
};

/** The stall's round as the page plays it: a solo Room, Rook alone against the one bot, the shortest timed round. */
function stallRound(level: "easy" | "hard", seed = 5) {
  const clock = manualClock(), r = new Room("STALL", clock, () => seed);
  const inbox: ServerMsg[] = [];
  const conn = r.connect((m) => inbox.push(m));
  const send = (m: object) => conn.message(JSON.stringify(m));
  send({ t: "hello", name: "Rook", loads: true });
  send({ t: "match", mode: "timed", seconds: B.game.seconds });
  send({ t: "bot", guild: 1, level });
  send({ t: "start" });
  const last = () => (inbox.filter((m) => m.t === "room").at(-1) as Extract<ServerMsg, { t: "room" }>).room;
  let ticks = 0;
  for (; ticks < 2000 && last().phase !== "results"; ticks++) {
    if (last().phase === "loading") send({ t: "loaded" });
    clock.fire();
  }
  const v = last(), me = (inbox.find((m) => m.t === "welcome") as Extract<ServerMsg, { t: "welcome" }>).you;
  const mine = v.players.find((p) => p.id === me)!.guild;
  return { v, ticks, mine, scores: v.lastScores!, players: v.players };
}

describe("Part 3's Bazaar (rough)", () => {
  it("is on the list: a covered street about 50 by 20, stalls down both sides, a cart stop at the west end; every figure stands on open ground", () => {
    const s = shrineById(B.shrine);
    expect(s.id).toBe(B.shrine);
    expect(BAZAAR_ROWS.length).toBe(B.h);
    expect(BAZAAR_ROWS[0]!.length).toBe(B.w);
    expect(B.stalls.filter(([, y]) => y < B.h / 2).length).toBeGreaterThanOrEqual(5);
    expect(B.stalls.filter(([, y]) => y > B.h / 2).length).toBeGreaterThanOrEqual(5);
    expect(B.cart[0]).toBeLessThan(5);
    const spots = [B.start, B.cart, B.game.keeper, B.game.partner, B.game.mats.easy, B.game.mats.hard, B.game.fen, ...B.game.children, B.shop.at, B.shop.keeper, ...B.voices.map((v) => v.at), ...B.crowd];
    for (const [x, y] of spots) expect(bazaarOpen(x, y), `${x},${y}`).toBe(true);
  });

  it("five voices, one for each other place: each is heard once when he comes near, and the place is marked", () => {
    const { r, lines } = room(newPurse());
    expect(new Set(B.voices.map((v) => v.place))).toEqual(new Set(["pickers", "hunters", "edge", "halls", "fallen"]));
    for (const v of B.voices) walkTo(r, v.at[0] + 1, v.at[1]);
    expect(r.purse.heard.sort()).toEqual(["edge", "fallen", "halls", "hunters", "pickers"]);
    expect(r.storyView().bazaar!.heard).toHaveLength(5);
    // Each once: walking back past one says nothing more.
    const n = lines.length;
    walkTo(r, B.voices[0]!.at[0] + 1, B.voices[0]!.at[1]);
    expect(lines.length).toBe(n);
  });

  it("Fen tells the rules, wrongly, the first time he comes near the stall, and never again", () => {
    const { r, lines } = room(newPurse());
    walkTo(r, B.game.fen[0] - 2, B.game.fen[1] - 2);
    expect(r.purse.told).toBe(true);
    expect(lines.filter((l) => l.includes("Fen explains"))).toHaveLength(1);
    const again = room(r.purse);
    walkTo(again.r, B.game.fen[0] - 2, B.game.fen[1] - 2);
    expect(again.lines.filter((l) => l.includes("Fen explains"))).toHaveLength(0);
  });

  it("proof 1: a mat asks for a round, the page plays a real one against the bot to its end, and he is back at the stall, paid", () => {
    for (const level of ["easy", "hard"] as const) {
      const { r } = room(newPurse());
      const [mx, my] = B.game.mats[level];
      walkTo(r, mx, my);
      const ask = r.botView().ask!;
      expect(ask.level).toBe(level);
      expect(r.purse.brass).toBe(B.startBrass - B.game[level].stake);
      // Nothing moves while the round is asked for.
      const at = { ...r.rook().pos };
      for (let i = 0; i < 5; i++) r.onTick();
      expect(r.rook().pos).toEqual(at);
      // The round itself: the multiplayer Room, Rook against the one bot.
      const round = stallRound(level);
      expect(round.v.phase).toBe("results");
      expect(round.players.filter((p) => p.bot)).toHaveLength(1);
      expect(round.players.find((p) => p.bot)!.botLevel).toBe(level);
      expect(round.ticks * 0.6).toBeLessThan(B.game.seconds + 30);
      // Back, as the page comes back: a fresh room with how it went.
      const won = round.scores[round.mine]! > round.scores[1 - round.mine]!;
      const back = room(r.purse, { level, won, scores: [round.scores[round.mine]!, round.scores[1 - round.mine]!] });
      const p = back.r.rook().pos;
      expect(Math.hypot(p.x - mx, p.y - my)).toBeLessThanOrEqual(1.01);
      expect(p.x === mx && p.y === my).toBe(false);
      expect(back.r.purse.brass).toBe(B.startBrass - B.game[level].stake + (won ? B.game[level].pays : 0));
      expect(back.r.storyView().bazaar!.stall.last!.won).toBe(won);
      console.log(`[bazaar] ${level}: ${round.scores[round.mine]} to ${round.scores[1 - round.mine]} in ${(round.ticks * 0.6).toFixed(0)} s, ${won ? "won" : "lost"}`);
    }
  });

  it("the first win against the partner pays one Lode Fragment, once", () => {
    const first = room(newPurse(), { level: "hard", won: true, scores: [5, 3] });
    expect(first.r.purse.fragments).toBe(1);
    const second = room(first.r.purse, { level: "hard", won: true, scores: [5, 3] });
    expect(second.r.purse.fragments).toBe(1);
    expect(second.r.purse.brass).toBe(B.startBrass + 2 * B.game.hard.pays);
    const keeper = room(newPurse(), { level: "easy", won: true, scores: [5, 3] });
    expect(keeper.r.purse.fragments).toBe(0);
  });

  it("proof 2: nothing here can be failed: with no Brass the keeper stakes him, a lost round costs only the stake, and he can always walk on", () => {
    const broke = { ...newPurse(), brass: 0 };
    const { r } = room(broke);
    walkTo(r, ...B.game.mats.easy);
    const ask = r.botView().ask!;
    expect(ask.staked).toBe(true);
    expect(r.purse.brass).toBe(0);
    const back = room(r.purse, { level: "easy", won: false, scores: [1, 4], staked: true });
    expect(back.r.purse.brass).toBe(0);
    // Off the mat and onto it again asks again; nowhere on the street ends anything.
    walkTo(back.r, B.game.mats.easy[0], B.game.mats.easy[1] - 2);
    expect(back.r.botView().ask).toBeNull();
    walkTo(back.r, ...B.game.mats.easy);
    expect(back.r.botView().ask?.staked).toBe(true);
    // The room has no loss, no cold and no end.
    const view = back.r.storyView();
    expect(view.end).toBeUndefined();
    expect(view.run1?.warmth).toBe(-1);
  });

  it("standing on a mat asks once: he must step off it to ask again", () => {
    const { r } = room(newPurse());
    walkTo(r, ...B.game.mats.easy);
    expect(r.taken()?.level).toBe("easy");
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.botView().ask).toBeNull();
    expect(r.botView().spent).toBe(true);
  });
});
