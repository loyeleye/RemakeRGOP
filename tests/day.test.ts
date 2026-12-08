import { describe, expect, it } from "vitest";
import { Mover, pt } from "../src/engine/board.js";
import { CAMP, CAMP_LIGHTS } from "../src/engine/camp.js";
import { DAY, DAY_LAMPS } from "../src/engine/day.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { DayRoom } from "../src/server/day.js";

/** The day. By default it returns once the morning's talk at the pot is said and everyone is at their day place, with those lines cleared. `stay`: from the first tick. */
function day(o: { stay?: boolean } = {}) {
  const room = new DayRoom({ every: () => () => {} }, () => 12345);
  const lines: StoryLine[] = [];
  const conn = room.connect((m: ServerMsg) => m.t === "say" && lines.push(...m.lines));
  conn.message(JSON.stringify({ t: "hello", name: "Rook" }));
  const g = room.state.game, c = g.board.center, ids = room.state.ids;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) room.onTick();
  };
  const tap = (x: number, y: number) => conn.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: c.x + x, y: c.y + y } } }));
  const at = (id: number) => {
    const p = g.players.find((q) => q.id === id)!.pos;
    return { x: p.x - c.x, y: p.y - c.y };
  };
  const secs = (ticks: number) => (ticks * room.beatMs) / 1000;
  if (!o.stay) {
    for (let i = 0; i < 200 && (room.state.opening || DAY.people.some((p) => at(ids[p.key]!).x !== p.at[0] || at(ids[p.key]!).y !== p.at[1])); i++) tick();
    lines.length = 0;
  }
  return { room, lines, g, c, ids, tick, tap, at, secs };
}

describe("Part 2, the day passing into dusk at the camp", () => {
  it("the board: everybody's place by day, the lamp hand's round, Outrider's post and the boy's spot at the gate are open ground", () => {
    const { g, c } = day();
    const open = (p: readonly [number, number]) => g.board.passable(pt(c.x + p[0], c.y + p[1]), Mover.Walker);
    expect(open(DAY.rook)).toBe(true);
    for (const p of DAY.people) expect([p.key, open(p.at)]).toEqual([p.key, true]);
    for (const r of DAY.lamps.route) expect([r, open(r)]).toEqual([r, true]);
    expect(open(DAY.post)).toBe(true);
    expect(open(DAY.boy.gate)).toBe(true);
    // Every lamp is within her pole's reach of some spot on her round.
    for (const i of DAY_LAMPS) {
      const l = CAMP_LIGHTS[i]!;
      expect([i, DAY.lamps.route.some((r) => Math.hypot(r[0] - l.at[0], r[1] - l.at[1]) <= DAY.lamps.reach)]).toEqual([i, true]);
    }
  });

  it("by day nothing is lit but the cook's fire, nobody speaks unasked, and the day lasts until he goes to the gate", () => {
    const { room, lines, tick, tap, at, ids } = day();
    tick(120);
    expect(room.state.duskAt).toBe(-1);
    expect(room.state.lit).toEqual([]);
    expect(lines).toEqual([]);
    const v = room.storyView().camp!;
    expect(v.day).toMatchObject({ lit: [], by: ids.lamp });
    // No nightshade by day.
    expect(v.shades).toEqual([]);
    expect(v.goal).toBe(DAY.goal.text);
    // The boy sleeps where he was put, and a tap on him walks Rook up to him.
    expect(v.acts).toEqual([{ id: ids.boy, act: "sitground" }]);
    tap(-10, -2);
    tick(30);
    expect(Math.max(Math.abs(at(1).x + 10), Math.abs(at(1).y + 2))).toBe(1);
    expect(at(ids.boy!)).toEqual({ x: -10, y: -2 });
    // He sleeps on: the one line is Rook's thought.
    expect(lines.map((l) => [l.who, l.thought])).toEqual([["Rook", true]]);
    expect(room.state.duskAt).toBe(-1);
  });

  it("the dawn: it opens with one ring lamp still burning and the last nightshades at the light's edge; the lamp goes out, they thin away, and then nothing is lit and none stand there", () => {
    const d = day({ stay: true });
    const v0 = d.room.storyView().camp!;
    expect(d.room.state.dawn).toBe(true);
    expect(v0.day!.dawn).toEqual({});
    expect(v0.day!.lit.length).toBe(1);
    expect(DAY_LAMPS).toContain(v0.day!.lit[0]);
    expect(v0.shades.length).toBe(DAY.dawn.shades);
    let out = -1, go = -1, n = 0;
    while (d.room.state.dawn && n++ < 200) {
      d.tick();
      const v = d.room.storyView().camp!;
      if (out < 0 && !v.day!.lit.length) out = d.secs(d.g.tick);
      if (go < 0 && v.day!.dawn?.go) go = d.secs(d.g.tick);
      // The dusk cannot begin under it, and they stay until it is over.
      if (d.room.state.dawn) expect(v.shades.length).toBe(DAY.dawn.shades);
    }
    expect(out).toBeGreaterThanOrEqual(DAY.dawn.lampOut);
    expect(go).toBeGreaterThanOrEqual(DAY.dawn.thinAfter);
    // They have faded before they are taken away.
    expect(DAY.dawn.thinAfter + DAY.dawn.thinSec).toBeLessThan(DAY.dawn.sec);
    const v = d.room.storyView().camp!;
    expect(v.day!.dawn).toBeUndefined();
    expect(v.day!.lit).toEqual([]);
    expect(v.shades).toEqual([]);
  });

  it("at the gate the afternoon goes by: he is held for DAY.lapse.sec with nobody sped up or moved, then the dusk starts and the crew walk to their evening places", () => {
    const { room, tick, tap, at, ids, secs } = day();
    const own = room.beatMs;
    tick(2);
    tap(0, 4);
    let n = 0;
    while (room.state.lapseAt < 0 && n++ < 200) tick();
    expect(room.state.lapseAt).toBeGreaterThan(0);
    expect(room.state.duskAt).toBe(-1);
    expect(room.storyView().camp!.day!.lapse).toBe(room.state.lapseAt);
    expect(room.storyView().camp!.goal).toBeUndefined();
    const rookId = room.state.game.players.find((q) => q.name === "Rook")!.id;
    const keys = Object.keys(DAY.lapse.ends).filter((k) => k !== "outrider");
    const rook = { ...at(rookId) }, before = keys.map((k) => ({ ...at(ids[k]!) }));
    tick(2);
    // A tap moves nobody: he stands and watches.
    tap(-5, 0);
    tick(2);
    expect(at(rookId)).toEqual(rook);
    expect(keys.map((k) => ({ ...at(ids[k]!) }))).toEqual(before);
    n = 0;
    while (room.state.duskAt < 0 && n++ < 200) tick();
    expect(room.state.duskAt).toBeGreaterThan(0);
    expect(secs(room.state.duskAt - room.state.lapseAt)).toBeGreaterThanOrEqual(DAY.lapse.sec);
    expect(secs(room.state.duskAt - room.state.lapseAt)).toBeLessThan(DAY.lapse.sec + 1);
    // The clock is never touched.
    expect(room.beatMs).toBe(own);
    // The evening places are open ground, and the cook and the lantern man get to theirs.
    const c = room.state.game.board.center;
    for (const q of Object.values(DAY.lapse.ends)) expect([q, room.state.game.board.passable({ x: c.x + q[0], y: c.y + q[1] }, 2)]).toEqual([q, true]);
    tick(40);
    for (const k of ["cook", "lantern"]) expect([k, at(ids[k]!)]).toEqual([k, { x: DAY.lapse.ends[k]![0], y: DAY.lapse.ends[k]![1] }]);
  });

  it("near the gate Outrider leaves the cart for it; at the gate the dusk starts, the lamps light one by one, the boy comes to the gate, Outrider gives the ask and it ends", () => {
    const { room, lines, tick, tap, at, ids, secs } = day();
    tick(2);
    tap(0, 4);
    let n = 0;
    while (!room.state.called && n++ < 200) tick();
    expect(room.state.called).toBe(true);
    expect(room.state.duskAt).toBe(-1);
    while (room.state.duskAt < 0 && n++ < 200) tick();
    expect(room.state.duskAt).toBeGreaterThan(0);
    const d0 = room.state.duskAt;
    // One by one: never two lamps on the same tick, and the fire is not hers to light.
    let last = 0;
    const order: number[] = [];
    while (!room.state.done && n++ < 400) {
      tick();
      expect(room.state.lit.length - last).toBeLessThanOrEqual(1);
      if (room.state.lit.length > last) order.push(room.state.lit[room.state.lit.length - 1]!);
      last = room.state.lit.length;
    }
    expect(room.state.done).toBe(true);
    expect(order.slice().sort((a, b) => a - b)).toEqual(DAY_LAMPS);
    expect(order.every((i) => !CAMP_LIGHTS[i]!.fire)).toBe(true);
    // The whole dusk in well under a minute.
    expect(secs(room.state.game.tick - d0)).toBeLessThan(40);
    // The ask: Outrider's two bubbles and Rook's answer aloud, once, no draft mark, said next to him and after the light has dropped.
    const said = lines.filter((l) => l.who);
    expect(said.map((l) => [l.who, l.text, l.draft, l.thought])).toEqual(DAY.ask.map((l) => [l.who, l.text, undefined, undefined]));
    expect(secs(room.state.askAt - d0)).toBeGreaterThanOrEqual(DAY.askAfter);
    const o = at(ids.outrider!), r = at(1);
    expect(Math.max(Math.abs(o.x - r.x), Math.abs(o.y - r.y))).toBe(1);
    // The boy is up and by the gate.
    expect(room.storyView().camp!.acts).toEqual([]);
    const b = at(ids.boy!);
    expect(Math.max(Math.abs(b.x - DAY.boy.gate[0]), Math.abs(b.y - DAY.boy.gate[1]))).toBeLessThanOrEqual(1);
    expect(room.storyView().camp!.done).toBe(true);
  });

  it("nightshades gather only after lamps are lit, one at a time, each past the walls or down the road beyond the gate, the road's last", () => {
    const { room, tick, tap, g, c } = day();
    tap(0, 4);
    let n = 0, last = 0;
    while (room.state.duskAt < 0 && n++ < 200) tick();
    while (!room.state.done && n++ < 400) {
      tick();
      const sh = room.storyView().camp!.shades;
      // Never more of them than lamps lit, and never two at once.
      expect(sh.length).toBeLessThanOrEqual(room.state.lit.length);
      expect(sh.length - last).toBeLessThanOrEqual(1);
      last = sh.length;
      for (const q of sh) {
        const x = q.x - c.x, y = q.y - c.y;
        // Outside the walls (the camp's open ground is x -11 to 11, y -8 to 4), and never on a tile he can walk.
        expect(Math.abs(x) > 12 || y < -9 || y > 9).toBe(true);
        expect(g.board.passable(pt(Math.round(q.x), Math.round(q.y)), Mover.Walker)).toBe(false);
      }
    }
    const sh = room.storyView().camp!.shades;
    expect(sh.length).toBe(CAMP.shades.length);
    // The road's three came last, and are the ones heard at the gate.
    expect(sh.slice(-CAMP.gateShades).every((q) => q.y - c.y > 9)).toBe(true);
    expect(room.storyView().camp!.hear!.shade).toBeLessThan(10);
  });
  it("talk by day: a tap on someone walks him over and they talk, the first talk once and the repeat after; the boy sleeps on; no line is a draft", () => {
    const d = day();
    const talkTo = (key: string) => {
      const at = DAY.people.find((p) => p.key === key)!.at;
      d.lines.length = 0;
      d.tap(at[0], at[1]);
      d.tick(200);
      return d.lines.map((l) => `${l.who}|${l.text}`);
    };
    const W = DAY.talk.who;
    const name = (by: string) => (by === "rook" ? "Rook" : by === "cook" ? "The cook" : by === "lamp" ? "The lamp hand" : by === "outrider" ? "Outrider" : "");
    // Outrider's talk waits on nobody now: he heard of the big town on the first night.
    expect(talkTo("outrider")).toEqual(W.outrider!.first.map((l) => `${name(l.by)}|${l.text}`));
    expect(talkTo("outrider")).toEqual([`Outrider|${W.outrider!.again[0]!.text}`]);
    expect(talkTo("cook")).toEqual(W.cook!.first.map((l) => `${name(l.by)}|${l.text}`));
    expect(talkTo("cook")).toEqual(W.cook!.again.map((l) => `${name(l.by)}|${l.text}`));
    // The lamp hand: on "Let me take a look..." he walks to the ring lamp nearest her, it is lit, and then he says what was wrong.
    expect(d.room.state.lit).toEqual([]);
    d.lines.length = 0;
    const hand = DAY.people.find((p) => p.key === "lamp")!.at;
    d.tap(hand[0], hand[1]);
    let litAt = -1, saidAt = -1;
    for (let i = 0; i < 200 && saidAt < 0; i++) {
      d.tick();
      if (litAt < 0 && d.room.state.lit.length) {
        litAt = d.g.tick;
        // He is beside the lamp, and "Let me take a look..." was the last thing said.
        const f = d.room.state.fix!, l = CAMP_LIGHTS[f.lamp]!, r = d.at(1);
        expect(Math.hypot(r.x - l.at[0], r.y - l.at[1])).toBeLessThan(2.5);
        expect(d.lines.at(-1)!.text).toBe("Let me take a look...");
        // The ring lamp nearest her.
        expect(DAY_LAMPS.filter((i) => !CAMP_LIGHTS[i]!.reach).every((i) => Math.hypot(CAMP_LIGHTS[i]!.at[0] - hand[0], CAMP_LIGHTS[i]!.at[1] - hand[1]) >= Math.hypot(l.at[0] - hand[0], l.at[1] - hand[1]))).toBe(true);
      }
      if (d.lines.some((l) => l.text.startsWith("You're trimming them too long."))) saidAt = d.g.tick;
    }
    expect(litAt).toBeGreaterThan(0);
    expect(saidAt).toBeGreaterThan(litAt);
    expect(d.lines.map((l) => `${l.who}|${l.text}`)).toEqual(W.lamp!.first.map((l) => `${name(l.by)}|${l.text}`));
    expect(d.room.state.lit).toHaveLength(1);
    // Her repeat has his thought with it the first time only.
    expect(talkTo("lamp")).toHaveLength(2);
    expect(d.lines[1]!.thought).toBe(true);
    expect(talkTo("lamp")).toHaveLength(1);
    expect(d.lines.some((l) => l.draft)).toBe(false);
    // The boy: one thought, then nothing; he says nothing.
    expect(talkTo("boy")).toEqual([`Rook|${W.boy!.first[0]!.text}`]);
    expect(talkTo("boy")).toEqual([]);
    // The dusk has not started from any of it.
    expect(d.room.state.duskAt).toBe(-1);
  });

  it("the morning's talk at the pot: the gate one and Outrider stand by it, the five lines play in order before anything can be tapped, then both go to their places", () => {
    const d = day({ stay: true });
    for (const p of DAY.people) expect([p.key, d.at(d.ids[p.key]!)]).toEqual([p.key, { x: (p.from ?? p.at)[0], y: (p.from ?? p.at)[1] }]);
    const open = (p: readonly [number, number]) => d.g.board.passable(pt(d.c.x + p[0], d.c.y + p[1]), Mover.Walker);
    for (const p of DAY.people) if (p.from) expect([p.key, open(p.from)]).toEqual([p.key, true]);
    d.tick(DAY.opening.after + 2);
    expect(d.lines[0]).toMatchObject({ who: "The gate one", text: DAY.opening.lines[0]!.text });
    // A tap does nothing while it is said.
    const r = d.at(1);
    d.tap(5, 0);
    d.tick(5);
    expect(d.at(1)).toEqual(r);
    let n = 0;
    while (d.room.state.opening && n++ < 200) d.tick();
    expect(d.lines.map((l) => [l.who, l.text])).toEqual([
      ["The gate one", DAY.opening.lines[0]!.text],
      ["Rook", "Who's she?"],
      ["The cook", "Trust me, you don't wanna know"],
      ["Rook", "If she's coming here, I need to know."],
      ["Outrider", DAY.opening.lines[4]!.text],
    ]);
    expect(d.lines.every((l) => !l.draft && !l.thought)).toBe(true);
    d.tick(60);
    for (const p of DAY.people) expect([p.key, d.at(d.ids[p.key]!)]).toEqual([p.key, { x: p.at[0], y: p.at[1] }]);
    // Now he can walk.
    d.tap(5, 0);
    d.tick(20);
    expect(d.at(1)).toEqual({ x: 5, y: 0 });
  });
});
