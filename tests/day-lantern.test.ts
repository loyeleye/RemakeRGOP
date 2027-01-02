// The lantern by day in the city (server/day-lantern.ts): Ladi's "Let it open" (1 Jan), with the gameplay thread's draft and the
// story thread's answers as placeholders. A stand-in keeps it open on the streets and is robbed once, warned first, and can always
// shut it in time; a ride shuts it; the meter starts empty each time he comes out of a place; the Bazaar hushes instead.
import { describe, expect, it } from "vitest";
import { BAZAAR as B } from "../src/engine/bazaar.js";
import { SEEN } from "../src/engine/seen.js";
import { BazaarRoom } from "../src/server/bazaar.js";
import { DAY_LANTERN } from "../src/server/day-lantern.js";
import { townRoom, walk, ride, secsOf } from "./town-bot.js";
import { TOWN } from "../src/engine/town.js";

const log = (...a: unknown[]) => console.log("[day lantern]", ...a);

/** A town room with him free on the Fixer's row, a few steps off, lantern shut. */
function street() {
  const { r, lines } = townRoom();
  for (let i = 0; i < 5; i++) r.onTick();
  return { r, lines };
}
const lamp = (r: ReturnType<typeof street>["r"]) => r.townView().lantern;

describe("The lantern by day on the town's streets", () => {
  it("a stand-in keeps it open: the meter fills in 30 s, the cutpurse is seen in his doorway 3 s first, then robs him once", () => {
    const { r } = street();
    const brass0 = r.state.purse.brass;
    r.lantern();
    expect(lamp(r).shard.shown).toBe(true);
    let t = 0, told = -1, coming = -1, took = -1;
    for (; t < 4000 && took < 0; t++) {
      r.onTick();
      const v = lamp(r);
      if (told < 0 && v.thief) told = t;
      if (coming < 0 && v.thief?.phase === "coming") coming = t;
      if (r.state.purse.brass < brass0) took = t;
    }
    expect(told, "he came").toBeGreaterThan(0);
    expect(secsOf(r, told)).toBeGreaterThanOrEqual(SEEN.fill - 0.5);
    expect(secsOf(r, coming - told), "seen standing first").toBeGreaterThanOrEqual(DAY_LANTERN.tell - 0.01);
    expect(took).toBeGreaterThan(coming);
    expect(brass0 - r.state.purse.brass).toBe(Math.min(DAY_LANTERN.takes, brass0));
    // Once: kept open for another minute, nobody else comes and nothing more is taken.
    const after = r.state.purse.brass;
    let again = false;
    for (let i = 0; i < Math.round(60000 / r.beatMs); i++) {
      r.onTick();
      if (lamp(r).thief?.phase === "tell" || lamp(r).thief?.phase === "coming") again = true;
    }
    expect(again).toBe(false);
    expect(r.state.purse.brass).toBe(after);
    log(`kept open: full at ${secsOf(r, told).toFixed(1)} s, seen in his doorway for ${secsOf(r, coming - told).toFixed(1)} s, then ${secsOf(r, took - coming).toFixed(1)} s walking to him; took ${brass0 - after} of ${brass0} Brass, once`);
  });

  it("on the move it costs the same (the gameplay thread's check): walking on, or turning away when he is first seen, he is still reached, never sooner than 7.5 s after the warning", () => {
    const out: string[] = [];
    for (const dest of [TOWN.stops[3]!, TOWN.stops[6]!, TOWN.stops[7]!]) {
      const { r } = street();
      r.lantern();
      const b0 = r.state.purse.brass;
      let told = -1, took = -1, t = 0;
      walk(r, dest, (q) => {
        t++;
        if (told < 0 && q.townView().lantern.thief) told = t;
        if (took < 0 && q.state.purse.brass < b0) took = t;
        return took >= 0 || t > 3000;
      }, 4000);
      expect(took, `walking to ${dest}`).toBeGreaterThan(0);
      expect(secsOf(r, took - told)).toBeGreaterThanOrEqual(DAY_LANTERN.shutFor - 0.01);
      out.push(`walking on: reached ${secsOf(r, took - told).toFixed(1)} s after the warning`);
    }
    for (const start of [TOWN.stops[0]!, TOWN.stops[3]!, TOWN.stops[5]!]) {
      const { r } = street();
      walk(r, start, (q) => q.atStop() !== null, 4000);
      r.lantern();
      (r.lamp as unknown as { level: number }).level = 0.99;
      const b0 = r.state.purse.brass;
      for (let i = 0; i < 200 && !r.townView().lantern.thief; i++) r.onTick();
      expect(r.townView().lantern.thief).toBeDefined();
      // Away from him, re-aimed every few ticks.
      let took = -1;
      for (let k = 0; k < 600 && took < 0; k++) {
        if (k % 3 === 0) {
          const m = r.rook().pos, o = r.townView().origin, th = r.townView().lantern.thief!;
          const bx = m.x - th.x, by = m.y - th.y, bd = Math.hypot(bx, by) || 1;
          const to: [number, number] = [Math.round(m.x + o.x + (bx / bd) * 25), Math.round(m.y + o.y + (by / bd) * 25)];
          r.bot = () => ({ to });
        }
        r.onTick();
        if (r.state.purse.brass < b0) took = k;
      }
      r.bot = null;
      expect(took, `turning away at ${start}`).toBeGreaterThan(0);
      expect(secsOf(r, took)).toBeGreaterThanOrEqual(DAY_LANTERN.shutFor - DAY_LANTERN.tell);
      out.push(`turning away: reached ${secsOf(r, took).toFixed(1)} s after he was first seen`);
    }
    log(out.join("; "));
  });

  it("shut at any moment before he reaches him, he turns away and takes nothing", () => {
    // Shutting at each tick from the warning to the last tick before he reaches him.
    const { r: probe } = street();
    probe.lantern();
    let told = -1, reach = -1;
    const b0 = probe.state.purse.brass;
    for (let t = 0; t < 4000 && reach < 0; t++) {
      probe.onTick();
      if (told < 0 && lamp(probe).thief) told = t;
      if (probe.state.purse.brass < b0) reach = t;
    }
    let shown = 0;
    for (let at = told; at < reach; at += Math.max(1, Math.floor((reach - told) / 12))) {
      const { r } = street();
      r.lantern();
      for (let t = 0; t <= at; t++) r.onTick();
      expect(lamp(r).thief).toBeDefined();
      const b = r.state.purse.brass;
      r.lantern();
      for (let i = 0; i < 40; i++) r.onTick();
      expect(r.state.purse.brass, `shut ${at - told} ticks after the warning`).toBe(b);
      expect(lamp(r).thief).toBeUndefined();
      shown++;
    }
    expect(shown).toBeGreaterThan(4);
    log(`shut in time: from the warning he has ${secsOf(probe, reach - told).toFixed(1)} s to shut it, and shutting any time in it turns him away (${shown} tries)`);
  });

  it("people within 10 tiles turn to it; after 2 s those within 6 go in, and come back a while after it is shut", () => {
    const { r } = street();
    r.lantern();
    r.onTick();
    const v = lamp(r);
    expect(v.looks.length, "someone is near at the start").toBeGreaterThan(0);
    for (const l of v.looks) expect([l.x, l.y]).toEqual([r.rook().pos.x, r.rook().pos.y]);
    for (let i = 0; i < Math.round((DAY_LANTERN.after * 1000) / r.beatMs) + 1; i++) r.onTick();
    expect(lamp(r).gone.length).toBeGreaterThan(0);
    r.lantern();
    for (let i = 0; i < Math.round((DAY_LANTERN.back * 1000) / r.beatMs) + 2; i++) r.onTick();
    expect(lamp(r).gone).toEqual([]);
    expect(lamp(r).looks).toEqual([]);
  });

  it("a ride shuts it, and the meter starts empty each time he steps out of a place", () => {
    const { r } = street();
    expect(walk(r, TOWN.stops[0]!, (q) => q.atStop() === 0)).toBeGreaterThanOrEqual(0);
    r.lantern();
    for (let i = 0; i < 20; i++) r.onTick();
    expect(lamp(r).attention).toBeGreaterThan(0);
    const level = lamp(r).attention;
    expect(ride(r, 3)).toBeGreaterThan(0);
    expect(lamp(r).shard.shown).toBe(false);
    // A ride doesn't empty it.
    expect(lamp(r).attention).toBe(level);
    // A new visit to the streets (the page makes a new town room when he comes back out of a place): empty.
    const { r: back } = townRoom((q) => (q.state = structuredClone(r.state)));
    expect(back.townView().lantern.attention).toBe(0);
  });

  it("shows nothing extra: no light-only spots yet, so no cue, and no second pool", () => {
    const { r } = street();
    r.lantern();
    for (let i = 0; i < 10; i++) r.onTick();
    const s = r.storyView();
    expect(s.cue).toBeUndefined();
    expect(s.dusk).toBeUndefined();
  });
});

describe("The lantern by day in the Bazaar", () => {
  const room = () => {
    const r = new BazaarRoom({ every: () => () => {} }, () => 1);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    return r;
  };
  it("no meter and no thief; while open and 4 s after, the stalls can't be used and the voices don't speak", () => {
    const r = room(), v = B.voices[0]!;
    r.lanternToggle();
    expect(r.storyView().bazaar!.lantern).toEqual({ shard: { shown: true }, hushed: true });
    // Beside a voice with it open: nothing is heard.
    r.bot = () => ({ to: { x: v.at[0], y: v.at[1] } });
    for (let i = 0; i < 300; i++) r.onTick();
    r.bot = null;
    expect(r.storyView().bazaar!.heard).toEqual([]);
    expect(r.storyView().bazaar).not.toHaveProperty("attention");
    r.lanternToggle();
    for (let i = 0; i < Math.round(4000 / 600) - 1; i++) r.onTick();
    expect(r.storyView().bazaar!.lantern.hushed).toBe(true);
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.storyView().bazaar!.lantern.hushed).toBeUndefined();
    expect(r.storyView().bazaar!.heard.length).toBeGreaterThan(0);
  });
});
