// Part 3's fallen, a rough (server/fallen.ts; the gameplay thread's brief). The stand-in player is tests/fallen-bot.ts.
import { describe, expect, it } from "vitest";
import { shrineById } from "../src/engine/maps.js";
import { FALLEN as F, FALLEN_ROWS, deckOf, deckY0, onBoard } from "../src/engine/fallen.js";
import { FallenRoom, type FallenAct, type FallenBotView } from "../src/server/fallen.js";
import { fallenStandIn } from "./fallen-bot.js";

const room = () => {
  const r = new FallenRoom({ every: () => () => {} }, () => 1);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};
/** The room's insides, for setting a scene up. */
const inner = (r: FallenRoom) => r as unknown as {
  game: { wisps: { id: number; pos: { x: number; y: number }; prev: { x: number; y: number } }[]; away: Map<number, number> };
  sleeping: Map<number, { x: number; y: number }>;
  hatchOpen: boolean[];
  put(id: number, p: { x: number; y: number }): void;
  door: number;
};
const play = (r: FallenRoom, bot: (v: FallenBotView) => FallenAct, most = 3000) => {
  r.bot = bot;
  let t = 0;
  for (; t < most && !r.botView().end; t++) r.onTick();
  return t;
};
/** Wake a deck's own light and set it on a tile. */
const lightAt = (r: FallenRoom, id: number, x: number, y: number) => {
  const q = inner(r);
  q.sleeping.delete(id);
  q.game.away.delete(id);
  const w = q.game.wisps[id]!;
  w.pos = w.prev = { x, y };
};
const at = (d: number, l: readonly [number, number]) => {
  const [x, y] = onBoard(d, l);
  return { x, y };
};

describe("Part 3's fallen (rough)", () => {
  it("is on the list: five decks about 20 by 12 one above another, the shaft through them all, a sleeping light of its own on each", () => {
    const sh = shrineById(F.shrine);
    expect(sh.board.height).toBe(FALLEN_ROWS.length);
    expect(F.deckDefs.length).toBe(5);
    for (let d = 1; d <= 5; d++) {
      for (const y of F.shaft[1]) expect(FALLEN_ROWS[deckY0(d) + y]![F.shaft[0]]).toBe("v");
      const own = at(d, F.deckDefs[d - 1]!.own);
      expect(FALLEN_ROWS[own.y]![own.x]).toBe(".");
      expect(deckOf(own.y)).toBe(d);
    }
    // The foot is lowest on the page, the top deck highest.
    expect(deckY0(1)).toBeGreaterThan(deckY0(5));
    // Only deck 3's hatch is stuck; the top has none.
    expect(F.deckDefs.map((d) => d.hatch)).toEqual(["shut", "shut", "stuck", "shut", null]);
  });

  it("a grate only opens with a lit light on it, and shuts when it goes", () => {
    const r = room();
    r.bot = () => null;
    r.onTick();
    expect(r.botView().grates.every((g) => !g)).toBe(true);
    lightAt(r, 1, ...onBoard(2, [9, 5]));
    r.onTick();
    expect(r.botView().grates[1]).toBe(true);
    expect(r.botView().grates[0]).toBe(false);
    lightAt(r, 1, ...onBoard(2, [3, 5]));
    r.onTick();
    expect(r.botView().grates[1]).toBe(false);
  });

  it("a light pushed into the shaft rises to the first shut hatch; deck 3's is stuck open, so one sent from deck 2 goes on to deck 4", () => {
    const r = room(), q = inner(r);
    // From deck 1 with its hatch open: up to deck 2 (its hatch shut).
    q.hatchOpen[0] = true;
    lightAt(r, 0, ...onBoard(1, [13, 5]));
    q.put(1, at(1, [12, 5]));
    r.bot = (v) => (v.lights[0]!.deck === 1 && !v.lights[0]!.flying ? { push: 0 } : null);
    for (let i = 0; i < 4; i++) r.onTick();
    expect(r.botView().lights[0]!.deck).toBe(2);
    // From deck 2 with its hatch open: past deck 3 (stuck open) to deck 4.
    q.hatchOpen[1] = true;
    lightAt(r, 0, ...onBoard(2, [13, 5]));
    q.put(1, at(2, [12, 5]));
    r.bot = (v) => (v.lights[0]!.deck === 2 && !v.lights[0]!.flying ? { push: 0 } : null);
    for (let i = 0; i < 4; i++) r.onTick();
    expect(r.botView().lights[0]!.deck).toBe(4);
    // A shut hatch above: it stays on its own deck's shaft.
    q.hatchOpen[0] = false;
    lightAt(r, 0, ...onBoard(1, [13, 5]));
    q.put(1, at(1, [12, 5]));
    r.bot = (v) => (v.lights[0]!.x === 13 ? { push: 0 } : null);
    for (let i = 0; i < 4; i++) r.onTick();
    expect(r.botView().lights[0]).toMatchObject({ deck: 1, x: F.shaft[0] });
  });

  it("the hatch lever only works with light on it, and deck 3's won't move", () => {
    const r = room(), q = inner(r);
    q.put(1, at(1, [12, 4]));
    r.bot = () => ({ lever: true });
    r.onTick();
    expect(r.botView().hatches[0]!.open).toBe(false);
    lightAt(r, 0, ...onBoard(1, [12, 5]));
    r.bot = () => ({ lever: true });
    r.onTick();
    expect(r.botView().hatches[0]!.open).toBe(true);
    lightAt(r, 2, ...onBoard(3, [12, 5]));
    q.put(1, at(3, [12, 4]));
    r.onTick();
    expect(r.botView().hatches[2]).toEqual({ open: true, stuck: true });
  });

  it("he can't take a light up a ladder; out of warmth he is back on the last deck whose door he opened, and nothing else moves", () => {
    const r = room(), q = inner(r);
    q.door = 1;
    lightAt(r, 0, ...onBoard(1, [12, 6]));
    q.put(1, at(1, [12, 6]));
    r.bot = (v) => (v.held === null && v.deck === 1 && !v.climbing ? { pull: 0 } : null);
    r.onTick();
    r.bot = (v) => (v.deck === 1 && !v.climbing ? { to: at(1, F.ladder) } : null);
    for (let i = 0; i < 6; i++) r.onTick();
    const v = r.botView();
    expect(v.deck).toBe(2);
    expect(v.lights[0]!.deck).toBe(1);
    // Up there in the dark: 6 s, then back on deck 1 by its ladder, the lights where they were.
    r.bot = () => null;
    const before = JSON.stringify(r.botView().lights);
    for (let i = 0; i < 20 && !r.backs.length; i++) r.onTick();
    expect(r.backs[0]!.deck).toBe(2);
    for (let i = 0; i < 6; i++) r.onTick();
    expect(r.botView().deck).toBe(1);
    expect(r.botView().warmth).toBe(1);
    expect(JSON.stringify(r.botView().lights)).toBe(before);
  });

  it("proofs 1 and 2: from every setting of the hatches, at three speeds, the stand-in climbs all five with never more than 5 s in the dark at a stretch", () => {
    const rows: string[] = [];
    for (const lag of [0, 2, 3])
      for (let mask = 0; mask < 8; mask++) {
        const r = room(), q = inner(r);
        q.hatchOpen[0] = !!(mask & 1);
        q.hatchOpen[1] = !!(mask & 2);
        q.hatchOpen[3] = !!(mask & 4);
        const t = play(r, fallenStandIn({ lag }));
        expect(r.botView().end).toBe(true);
        expect(r.backs).toEqual([]);
        // A second of slack under his 6 s of warmth (the gameplay thread, 31 Dec), on any stretch in the dark.
        expect(r.darkMost).toBeLessThanOrEqual(F.warmth.alone - 1);
        if (mask === 0 || mask === 7) rows.push(`lag ${lag}, hatches ${mask ? "all open" : "all shut"}: ${((t * 0.6) / 60).toFixed(1)} min; in the dark ${r.darks.map((d) => `${d.from}>${d.to} ${d.secs}s`).join(", ")}; longest ${r.darkMost}s`);
      }
    console.log("[fallen]\n  " + rows.join("\n  "));
  });

  it("the lantern rule (Ladi, 31 Dec, \"Real light, and always seen\"), proof 1: the lantern alone can't leave deck 1", () => {
    const r = room();
    expect(r.lanternLight && r.laddersLock).toBe(true);
    // Open: to the lever and work it, then to the ladder; shut at the ladder and try again. The lantern is his only light.
    let worked = 0;
    const lever = at(1, F.lever), ladder = at(1, F.ladder);
    r.bot = (v) => {
      if (v.climbing) return null;
      const me = v.rook;
      if (worked < 3) {
        if (Math.max(Math.abs(me.x - lever.x), Math.abs(me.y - lever.y)) > 1) return { to: lever, lantern: true };
        return worked++, { lever: true, lantern: true };
      }
      return { to: ladder, lantern: v.tick % 40 < 20 };
    };
    let most = 1;
    for (let t = 0; t < 600 && !r.botView().end; t++) r.onTick(), (most = Math.max(most, r.botView().deck));
    expect(most).toBe(1);
  });

  it("the lantern rule, proofs 2 and 3: the normal climb still finishes, and how long the lantern is open in it", () => {
    const rows: string[] = [];
    for (const lag of [0, 2, 3]) {
      const r = room();
      const bot = fallenStandIn({ lag });
      let open = 0;
      const t = play(r, (v) => ((open += v.lantern ? 1 : 0), bot(v)));
      expect(r.botView().end).toBe(true);
      expect(r.backs).toEqual([]);
      rows.push(`lag ${lag}: ${((t * 0.6) / 60).toFixed(1)} min, lantern open ${(open * 0.6).toFixed(0)} s`);
    }
    console.log("[fallen] lantern rule\n  " + rows.join("\n  "));
  });

  it("proof 3: a first-time player who goes for the light sent up is sent back most from deck 5, where the ladder comes up far from the shaft", () => {
    const by: Record<number, number> = {};
    const rows: string[] = [];
    for (const lag of [0, 2, 3]) {
      const r = room();
      const t = play(r, fallenStandIn({ lag, first: true }));
      expect(r.botView().end).toBe(true);
      for (const b of r.backs) by[b.deck] = (by[b.deck] ?? 0) + 1;
      rows.push(`lag ${lag}: ${((t * 0.6) / 60).toFixed(1)} min, sent back ${r.backs.length} (${r.backs.map((b) => `deck ${b.deck}`).join(", ") || "none"})`);
    }
    const most = Object.entries(by).sort((a, b) => b[1] - a[1])[0]!;
    expect(Number(most[0])).toBe(5);
    console.log("[fallen] first-time player\n  " + rows.join("\n  "));
  });
});
