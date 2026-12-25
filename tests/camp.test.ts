import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { Mover, pt } from "../src/engine/board.js";
import { CAMP } from "../src/engine/camp.js";
import { FILMS } from "../src/engine/film.js";
import { loadedTalk, mouthAt, patches } from "../src/engine/talking.js";
import { VOICE_SECONDS } from "../src/engine/voice-durations.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { CampRoom } from "../src/server/camp.js";
import { panelFace } from "../src/client/face-panels.js";
import { PART2_SFX } from "../src/client/part2-sfx.js";

const DIALS = { walkIn: CAMP.walkIn.on, seat: CAMP.end.seat, still: CAMP.still.on };
afterEach(() => ((CAMP.walkIn.on = DIALS.walkIn), (CAMP.end.seat = DIALS.seat), (CAMP.still.on = DIALS.still)));

/**
 * The camp walk. By default as it plays: he is walked in at the gate first, and this returns once he has the controls.
 * `old`: the walk as it was before the maps thread's plan 2 (everyone at their places, Outrider at the gate ends it).
 * `stay`: don't tick through the walk in.
 */
function walk(o: { old?: boolean; stay?: boolean } = {}) {
  if (o.old) (CAMP.walkIn.on = 0), (CAMP.end.seat = 0), (CAMP.still.on = 0);
  const room = new CampRoom({ every: () => () => {} }, () => 12345);
  const lines: StoryLine[] = [];
  const conn = room.connect((m: ServerMsg) => m.t === "say" && lines.push(...m.lines));
  conn.message(JSON.stringify({ t: "hello", name: "Rook" }));
  const g = room.state.game, c = g.board.center, ids = room.state.ids;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) room.onTick();
  };
  if (!o.stay) for (let i = 0; i < 60 && (room.state.controlAt < 0 || room.state.entering.size); i++) tick();
  const tap = (x: number, y: number) => conn.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: c.x + x, y: c.y + y } } }));
  const at = (id: number) => {
    const p = g.players.find((q) => q.id === id)!.pos;
    return { x: p.x - c.x, y: p.y - c.y };
  };
  const answer = (yes: boolean) => conn.message(JSON.stringify({ t: "answer", yes }));
  return { room, lines, g, c, ids, tick, tap, at, answer };
}

describe("Part 2, the camp walk", () => {
  it("the board: no brazier in the middle, Rook, the crew and every tap's standing tile on open ground", () => {
    const { g, c } = walk();
    const open = (x: number, y: number) => g.board.passable(pt(c.x + x, c.y + y), Mover.Walker);
    expect(open(...CAMP.rook)).toBe(true);
    for (const p of CAMP.people) if (!("sits" in p)) expect([p.key, open(p.at[0], p.at[1])]).toEqual([p.key, true]);
    for (const t of CAMP.taps) expect([t.id, open(Math.round(t.stand[0]), Math.round(t.stand[1]))]).toEqual([t.id, true]);
    expect(open(...CAMP.post)).toBe(true);
    expect(open(...CAMP.outriderVia.at)).toBe(true);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) expect(open(dx, dy)).toBe(true);
    // The gateway's open half, and nothing past it: the road is shut in the walk; the walls are the fence.
    expect(open(0, 5)).toBe(true);
    expect(open(1, 5)).toBe(true);
    expect(open(-1, 5)).toBe(false);
    for (let x = -3; x <= 3; x++) expect(open(x, 6)).toBe(false);
    expect(open(0, -9)).toBe(false);
    expect(open(12, 0)).toBe(false);
    expect(open(-12, 0)).toBe(false);
  });

  it("a tap on the fire walks him up and he thinks it; the set's lines carry no draft mark; the boy turns to him and away, and the cook speaks for him after", () => {
    const w = walk();
    w.tap(-4, -2);
    w.tick(10);
    const l = w.lines.find((x) => x.text === "Five of them, and the boy makes six.");
    expect(l).toMatchObject({ who: "Rook", thought: true });
    expect(l?.draft).toBeUndefined();
    const b = w.at(w.ids.boy!);
    w.tap(b.x, b.y);
    w.tick(40);
    const t3 = w.lines.find((x) => x.text === "He sits apart from all of them.");
    expect(t3).toMatchObject({ thought: true });
    expect(t3?.draft).toBeUndefined();
    expect(w.lines.every((x) => !x.draft)).toBe(true);
    // He was facing Rook, and by now has turned away (or back to his own business).
    const look = () => w.room.storyView().camp!.looks!.find((q) => q.id === w.ids.boy);
    const w2 = walk(), b2 = w2.at(w2.ids.boy!);
    w2.tap(b2.x, b2.y);
    let faced = false, away = false;
    for (let i = 0; i < 60; i++) {
      w2.tick();
      const q = w2.room.storyView().camp!.looks!.find((z) => z.id === w2.ids.boy), r = w2.at(1), me = w2.at(w2.ids.boy!);
      if (!q) continue;
      const dot = (q.x - w2.c.x - me.x) * (r.x - me.x) + (q.y - w2.c.y - me.y) * (r.y - me.y);
      if (dot > 0) (faced = true), expect(away).toBe(false);
      if (dot < 0) (away = true), expect(faced).toBe(true);
    }
    expect([faced, away]).toEqual([true, true]);
    expect(look()).toBeUndefined();
    // A second tap: the cook, from the fire.
    const b3 = w.at(w.ids.boy!);
    w.tap(b3.x, b3.y);
    w.tick(40);
    expect(w.lines.find((x) => x.text.startsWith("Let him alone."))).toMatchObject({ who: "The cook" });
  });

  it("the old end (CAMP.end.seat 0): the goal shows after two taps, Outrider walks to the gate, and a tap on him there ends the walk", () => {
    const w = walk({ old: true });
    w.tap(-4, -2);
    w.tick(10);
    expect(w.room.storyView().camp?.goal).toBeUndefined();
    // The cook, beside the fire: her line, then his thought about the bowl.
    w.tap(-5, -2);
    w.tick(30);
    expect(w.lines.some((x) => x.who === "The cook" && x.text === "Eat that while it's hot." && !x.draft)).toBe(true);
    // Rook answers aloud: a bubble that is not a thought.
    const said = w.lines.find((x) => x.text === "I'll work for it.")!;
    expect(said.who).toBe("Rook");
    expect(said.thought).toBeUndefined();
    expect(w.lines.some((x) => x.text === "I'll eat, and I'll watch their hands while I do.")).toBe(true);
    expect(w.room.storyView().camp?.goal).toBe(CAMP.goal.text);
    w.tick(40);
    expect(w.at(w.ids.outrider!)).toEqual({ x: CAMP.post[0], y: CAMP.post[1] });
    // He looks down the road.
    const look = w.room.storyView().camp!.looks!.find((l) => l.id === w.ids.outrider)!;
    expect(look.y - w.c.y).toBeGreaterThan(8);
    const o = w.at(w.ids.outrider!);
    w.tap(o.x, o.y);
    w.tick(60);
    expect(w.room.state.done).toBe(true);
    expect(w.room.storyView().camp?.done).toBe(true);
  });

  it("the lamp hand: her line on the first tap, her squeezebox on the second, once", () => {
    const w = walk();
    const l = w.at(w.ids.lamp!);
    w.tap(l.x, l.y);
    w.tick(60);
    expect(w.lines.some((x) => x.who === "The lamp hand" && x.text.startsWith("Never met a sky man"))).toBe(true);
    // Her talk ends on Rook's "...", a bubble with no voice that is not a thought.
    const talk = w.lines.slice(w.lines.findIndex((x) => x.text.startsWith("Never met a sky man")));
    expect(talk.map((x) => x.who)).toEqual(["The lamp hand", "Rook", "The lamp hand", "Rook"]);
    expect(talk.at(-1)).toMatchObject({ text: "...", quiet: true });
    expect(talk.at(-1)!.thought).toBeUndefined();
    expect(w.room.storyView().camp!.squeeze).toBeUndefined();
    w.tap(l.x, l.y);
    w.tick(10);
    const sq = w.room.storyView().camp!.squeeze;
    expect(sq).toBeGreaterThan(0);
    const n = w.lines.length;
    w.tap(l.x, l.y);
    w.tick(10);
    expect(w.room.storyView().camp!.squeeze).toBe(sq);
    // After that she has nothing more tonight.
    expect(w.lines.length).toBe(n);
  });

  it("the goal shows by itself after 25 s", () => {
    const w = walk();
    w.tick(Math.ceil((CAMP.goal.seconds * 1000) / w.room.beatMs) + 1);
    expect(w.room.storyView().camp?.goal).toBe(CAMP.end.text);
  });

  it("the boy keeps his distance from Outrider", () => {
    const w = walk();
    w.tick(2);
    let least = 99;
    // Outrider walks right up to where the boy sits; the boy keeps clear (a step or two to react).
    w.g.command(w.ids.outrider!, { action: { kind: "walk", to: pt(w.c.x + 2, w.c.y + 1) } });
    for (let i = 0; i < 60; i++) {
      w.tick();
      const b = w.at(w.ids.boy!), o = w.at(w.ids.outrider!);
      if (i > 20) least = Math.min(least, Math.hypot(b.x - o.x, b.y - o.y));
    }
    expect(least).toBeGreaterThanOrEqual(CAMP.boyKeeps - 1);
  });

  it("the gateway: his thought when he stands in it, and the cook comes over at the nightshades", () => {
    const w = walk();
    w.tap(0, 5);
    w.tick(80);
    expect(w.at(1)).toEqual({ x: 1, y: 5 });
    expect(w.lines.filter((x) => x.text === "Past those lamps I would not last the night.").length).toBeGreaterThanOrEqual(1);
    expect(w.room.storyView().camp?.shades.slice(0, 3).some((s) => s.near)).toBe(true);
    // The cook walks over.
    w.tick(60);
    const cook = w.at(w.ids.cook!), me = w.at(1);
    expect(Math.max(Math.abs(cook.x - me.x), Math.abs(cook.y - me.y))).toBeLessThanOrEqual(2);
    w.tap(-1, 13);
    w.tick(30);
    expect(w.lines.filter((x) => x.who === "The cook" && x.text.startsWith("Those are nightshades.")).length).toBe(1);
  });

  it("no way out: a tap down the road from the gateway keeps him in it, and the thought he has had does not play twice", () => {
    const w = walk();
    w.tap(1, 5);
    w.tick(80);
    expect(w.at(1)).toEqual({ x: 1, y: 5 });
    const n = w.lines.filter((x) => x.text === "Past those lamps I would not last the night.").length;
    w.tap(1, 9);
    w.tick(20);
    expect(w.at(1)).toEqual({ x: 1, y: 5 });
    expect(n).toBe(1);
    expect(w.lines.filter((x) => x.text === "Past those lamps I would not last the night.").length).toBe(n);
  });

  it("what he hears: the fire close at the start, the nightshades loudest at the gateway and not at the other walls", () => {
    const w = walk({ old: true });
    const h0 = w.room.storyView().camp!.hear!;
    expect(h0.fire).toBeLessThan(4);
    expect(h0.shade).toBeGreaterThan(PART2_SFX.hush.gone);
    w.tap(0, 5);
    w.tick(80);
    const h1 = w.room.storyView().camp!.hear!;
    expect(h1.fire).toBeGreaterThan(7);
    expect(h1.shade).toBeLessThanOrEqual(PART2_SFX.hush.full);
    // At the north wall, by the two nightshades past it, the hush is not heard.
    w.room.state.game.players.find((p) => p.id === 1)!.pos = { x: w.c.x, y: w.c.y - 8 } as never;
    expect(w.room.storyView().camp!.hear!.shade).toBeGreaterThan(PART2_SFX.hush.gone);
  });

  it("the welcome comes unprompted, Outrider then Rook aloud; at the goal he goes by the boy, who backs off, to the gate", () => {
    const w = walk({ old: true });
    w.tick(4);
    expect(w.lines[0]).toMatchObject({ who: "Outrider", text: CAMP.welcome[0]!.text });
    w.tick(Math.ceil((CAMP.goal.seconds * 1000) / w.room.beatMs) + 1);
    let least = 99;
    for (let i = 0; i < 40; i++) {
      w.tick();
      const o = w.at(w.ids.outrider!);
      least = Math.min(least, Math.hypot(o.x - CAMP.outriderVia.at[0], o.y - CAMP.outriderVia.at[1]));
    }
    expect(least).toBeLessThanOrEqual(1.5);
    expect(w.at(w.ids.outrider!)).toEqual({ x: CAMP.post[0], y: CAMP.post[1] });
    expect(w.lines.slice(0, 2).map((l) => [l.who, l.text])).toEqual(CAMP.welcome.map((l) => [l.who, l.text]));
    expect(w.lines[1]!.thought).toBeUndefined();
  });

  it("a tap on the nightshades at once: the cook's lines wait until she is beside him", () => {
    const w = walk();
    // Rook straight to the gateway, then a tap on the nightshades.
    w.room.state.game.players.find((p) => p.id === 1)!.pos = { x: w.c.x, y: w.c.y + 5 } as never;
    w.tap(-1, 13);
    w.tick(2);
    expect(w.lines.some((l) => l.text.startsWith("Those are nightshades."))).toBe(false);
    w.tick(80);
    expect(w.lines.filter((l) => l.text.startsWith("Those are nightshades.")).length).toBe(1);
  });
  it("the walk in (the maps thread's plan 2): up the road and in at the gate with the four who found him, no controls and no gate thought on the way, then everyone at their place", () => {
    const w = walk({ stay: true });
    const place = (k: string) => CAMP.people.find((p) => p.key === k)!.at;
    // On the road, outside the gateway; the cook and the boy are at the fire already.
    for (const [k, from] of Object.entries(CAMP.walkIn.from)) expect([k, w.at(k === "rook" ? 1 : w.ids[k]!)]).toEqual([k, { x: from[0], y: from[1] }]);
    expect(w.at(w.ids.cook!)).toEqual({ x: place("cook")[0], y: place("cook")[1] });
    expect(w.at(w.ids.boy!)).toEqual({ x: place("boy")[0], y: place("boy")[1] });
    let v = w.room.storyView().camp!;
    expect(v.entering).toBe(true);
    expect(v.taps).toEqual([]);
    // They stand a moment first; then a tile a tick up the road. A tap does nothing yet.
    const wait = Math.ceil((CAMP.walkIn.waitSec * 1000) / w.room.beatMs);
    w.tick(wait - 1);
    expect(w.at(1)).toEqual({ x: CAMP.walkIn.from.rook![0], y: CAMP.walkIn.from.rook![1] });
    w.tap(-4, -2);
    w.tick(3);
    expect(w.at(1)).toEqual({ x: CAMP.walkIn.from.rook![0], y: CAMP.walkIn.from.rook![1] - 3 });
    expect(w.room.state.going).toBeNull();
    // Nobody steps more than a tile a tick, and he is inside with the controls in a few seconds.
    let n = wait + 2, last = w.at(1);
    for (; n < 60 && w.room.state.controlAt < 0; n++) {
      w.tick();
      const at = w.at(1);
      expect(Math.max(Math.abs(at.x - last.x), Math.abs(at.y - last.y))).toBeLessThanOrEqual(1);
      last = at;
    }
    expect(w.at(1)).toEqual({ x: CAMP.walkIn.to[0], y: CAMP.walkIn.to[1] });
    // He waits inside the gate while Outrider's welcome is said.
    expect((n * w.room.beatMs) / 1000).toBeLessThan(14);
    expect(w.lines[0]).toMatchObject({ who: "Outrider", text: CAMP.welcome[0]!.text });
    w.tick(30);
    v = w.room.storyView().camp!;
    expect(v.entering).toBeUndefined();
    expect(v.taps.length).toBe(CAMP.taps.length);
    // The four at their places, the two with seats on them; the cook never left the fire.
    for (const k of ["outrider", "lantern", "lamp"]) expect([k, w.at(w.ids[k]!)]).toEqual([k, { x: place(k)[0], y: place(k)[1] }]);
    const gate = w.at(w.ids.gate!);
    expect(Math.hypot(gate.x - place("gate")[0], gate.y - place("gate")[1])).toBeLessThanOrEqual(CAMP.wander.range * 1.5);
    expect(w.at(w.ids.cook!)).toEqual({ x: place("cook")[0], y: place("cook")[1] });
    // Walked through the gateway: no gate thought, the cook not called over, and nothing counted as a tap.
    expect(w.lines.some((x) => x.text === "Past those lamps I would not last the night.")).toBe(false);
    expect(w.room.state.taps.size).toBe(0);
    expect(v.goal).toBeUndefined();
    // The welcome, once: Outrider, then Rook's thanks.
    expect(w.lines.map((x) => x.text)).toEqual(CAMP.welcome.map((x) => x.text));
  });

  it("the lantern man as it plays: his line and Rook's thought one after the other, no picture held by the room (the page shows it as a wide strip)", () => {
    const w = walk();
    const l = w.at(w.ids.lantern!);
    w.tap(l.x, l.y);
    w.tick(30);
    expect(w.lines.map((x) => x.text).filter((t) => t === CAMP.says.lantern!.first[0]!.text || t === "He weighed that like a man who means to sell it.").length).toBe(2);
    expect(w.room.storyView().camp!.still).toBeUndefined();
    // Mid talk he stays for it: a tap elsewhere does nothing, and the whole talk plays in its order, Outrider's line among it.
    const at = w.at(1);
    w.tap(3, 3);
    w.tick(3);
    expect(w.at(1)).toEqual(at);
    w.tick(120);
    const talk = w.lines.slice(w.lines.findIndex((x) => x.text === CAMP.says.lantern!.first[0]!.text));
    expect(talk.map((x) => [x.who, x.text])).toEqual(CAMP.says.lantern!.first.map((x) => [x.who, x.text]));
    // Afterwards he can walk again.
    w.tap(3, 3);
    w.tick(12);
    expect(w.at(1)).toEqual({ x: 3, y: 3 });
  });

  it("the lantern man throws Lumi's lantern back on the map (Ladi, 7 Dec): in his hand until his line ending in Here, then through the air to Rook, then on Rook's hip", () => {
    const w = walk(), lan = () => w.room.storyView().camp!.lantern!;
    expect(lan()).toEqual({ by: w.ids.lantern });
    const l = w.at(w.ids.lantern!);
    w.tap(l.x, l.y);
    let flew = 0, n = 0;
    for (; n < 200 && !lan().hip; n++) {
      w.tick();
      if (lan().to !== undefined) (flew++, expect(lan().to).toBe(1), expect(lan().by).toBe(w.ids.lantern));
      // Not before his "Here." line is out, and Rook's "Please don't throw it." not before it is in the air.
      if (lan().to !== undefined || lan().hip) expect(w.lines.some((x) => x.text.endsWith("Here."))).toBe(true);
      if (w.lines.some((x) => x.text === "Please don't throw it.")) expect(lan().to !== undefined || lan().hip).toBe(true);
    }
    for (let i = 0; i < 30; i++) {
      w.tick();
    }
    expect(flew).toBeGreaterThan(0);
    expect(lan()).toEqual({ hip: true });
    expect(w.lines.at(-1)!.text).toBe("It's brass, what harm?");
    // A second tap does not throw it again.
    w.tap(l.x, l.y);
    w.tick(20);
    expect(lan()).toEqual({ hip: true });
  });

  it("the lantern man with the held picture on (CAMP.still.on 1): his line, then the lantern picture held over the walk, then Rook's thought; once", () => {
    CAMP.still.on = 1;
    const w = walk();
    const l = w.at(w.ids.lantern!);
    w.tap(l.x, l.y);
    let up = -1, thoughtAt = -1;
    for (let i = 0; i < 120 && thoughtAt < 0; i++) {
      w.tick();
      const st = w.room.storyView().camp!.still;
      if (st && up < 0) {
        up = w.g.tick;
        expect(st).toEqual({ slot: CAMP.still.slot, tick: st.tick, hold: CAMP.still.hold });
        expect(w.lines.some((x) => x.who === "The lantern man" && x.text === CAMP.says.lantern!.first[0]!.text)).toBe(true);
        expect(w.lines.some((x) => x.text === "He weighed that like a man who means to sell it.")).toBe(false);
      }
      if (w.lines.some((x) => x.text === "He weighed that like a man who means to sell it.")) thoughtAt = w.g.tick;
    }
    expect(up).toBeGreaterThan(0);
    // His thought comes when the picture has had its seconds.
    expect((thoughtAt - up) * w.room.beatMs).toBeGreaterThanOrEqual(CAMP.still.hold * 1000 - w.room.beatMs);
    const first = w.room.storyView().camp!.still!.tick;
    // A second tap: his other line, and no second picture.
    w.tick(150);
    w.tap(l.x, l.y);
    w.tick(20);
    expect(w.lines.some((x) => x.text === CAMP.says.lantern!.again![0]!.text)).toBe(true);
    expect(w.room.storyView().camp!.still!.tick).toBe(first);
  });

  it("the end (plan 2): the goal shows his place apart; Outrider stays by the fire; a tap there sits him down and the walk ends", () => {
    const w = walk();
    const seat = { x: CAMP.end.at[0], y: CAMP.end.at[1] };
    const spot = () => w.room.storyView().camp!.taps.some((t) => t.x === w.c.x + seat.x && t.y === w.c.y + seat.y);
    // Before the goal, a tap on the place only walks him there.
    w.tap(seat.x, seat.y);
    w.tick(12);
    expect(w.at(1)).toEqual(seat);
    expect(w.room.state.satAt).toBe(-1);
    expect(spot()).toBe(false);
    expect(w.room.storyView().camp!.seat).toBeUndefined();
    // Two taps: the fire and the cook.
    w.tap(-4, -2);
    w.tick(8);
    w.tap(-5, -2);
    w.tick(40);
    const v = w.room.storyView().camp!;
    expect(v.goal).toBe(CAMP.end.text);
    expect(spot()).toBe(true);
    // The place is marked on the ground while the goal sends him there.
    expect(v.seat).toEqual({ x: w.c.x + seat.x, y: w.c.y + seat.y });
    w.tick(30);
    const o = w.at(w.ids.outrider!), home = CAMP.people.find((p) => p.key === "outrider")!.at;
    expect(o).toEqual({ x: home[0], y: home[1] });
    // A tap on Outrider is his line again, not the end.
    w.tap(o.x, o.y);
    w.tick(30);
    expect(w.room.state.done).toBe(false);
    // His place: he walks to it and is asked; "not yet" leaves him standing, and so does walking off.
    const ask = () => w.room.storyView().camp!.ask;
    w.tap(seat.x, seat.y);
    w.tick(60);
    expect(w.at(1)).toEqual(seat);
    expect(ask()).toEqual(CAMP.end.ask);
    expect(w.room.state.satAt).toBe(-1);
    w.answer(false);
    expect(ask()).toBeUndefined();
    w.tap(seat.x, seat.y);
    expect(ask()).toEqual(CAMP.end.ask);
    w.tap(0, 0);
    expect(ask()).toBeUndefined();
    w.tick(20);
    expect(w.room.state.satAt).toBe(-1);
    // Yes: he sits, and a moment later the walk is over.
    w.tap(seat.x, seat.y);
    w.tick(60);
    w.answer(true);
    expect(w.room.state.satAt).toBeGreaterThanOrEqual(0);
    expect(ask()).toBeUndefined();
    expect(w.at(1)).toEqual(seat);
    const sat = w.room.storyView().camp!;
    expect(sat.acts).toContainEqual({ id: 1, act: "sit", top: 0.52, off: [0, -1] });
    // The two on the seats sit from the start.
    expect(sat.acts!.filter((q) => q.id !== 1).map((q) => q.top).sort()).toEqual([0.42, 0.52]);
    expect(sat.done).toBeUndefined();
    // Sat, a tap does nothing.
    w.tap(3, 3);
    w.tick(Math.ceil((CAMP.end.holdSec * 1000) / w.room.beatMs) + 1);
    expect(w.at(1)).toEqual(seat);
    expect(w.room.storyView().camp!.done).toBe(true);
  });
});

describe("Part 2, the camp's filmed welcome", () => {
  function filmed() {
    const room = new CampRoom({ every: () => () => {} }, () => 12345);
    room.film = true;
    const lines: StoryLine[] = [];
    let view: Extract<ServerMsg, { t: "room" }> | null = null;
    const conn = room.connect((m: ServerMsg) => (m.t === "say" ? lines.push(...m.lines) : m.t === "room" && (view = m)));
    conn.message(JSON.stringify({ t: "hello", name: "Rook" }));
    const g = room.state.game, c = g.board.center;
    const rook = () => { const p = g.players[0]!.pos; return [p.x - c.x, p.y - c.y]; };
    return { room, conn, lines, g, rook, view: () => JSON.stringify(view) };
  }

  it("the room waits behind it, then he is inside the gate with the controls and the welcome is not said again", () => {
    const w = filmed();
    expect(w.view()).toContain('"film":"camp-welcome"');
    w.conn.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: w.g.board.center.x, y: w.g.board.center.y + 2 } } }));
    expect(w.g.players[0]!.action.kind).not.toBe("walk");
    w.conn.message(JSON.stringify({ t: "on" }));
    expect(w.view()).not.toContain('"film"');
    expect(w.rook()).toEqual([...CAMP.walkIn.to]);
    for (let i = 0; i < 30; i++) w.room.onTick();
    expect(w.lines.filter((l) => CAMP.welcome.some((q) => q.text === l.text))).toEqual([]);
  });

  it("where it can't be shown, they walk in and the welcome is said on the board", () => {
    const w = filmed();
    w.conn.message(JSON.stringify({ t: "on", live: true }));
    for (let i = 0; i < 60; i++) w.room.onTick();
    expect(w.lines.map((l) => l.text)).toEqual(expect.arrayContaining(CAMP.welcome.map((l) => l.text)));
  });

  it("its lines are the welcome's, in order, each after the one before has been said", () => {
    const L = FILMS["camp-welcome"].lines;
    expect(L.map((l) => l.text)).toEqual(CAMP.welcome.map((l) => l.text));
    for (let i = 1; i < L.length; i++) expect(L[i]!.at).toBeGreaterThan(L[i - 1]!.at + VOICE_SECONDS[`${L[i - 1]!.who}|${L[i - 1]!.text}`]!);
  });

  it("only the Outrider's panel talks, for as long as his voice; Rook's is still (Ladi, 25 Dec)", () => {
    const talk = loadedTalk(JSON.parse(readFileSync("public/faces/talk/talk.json", "utf8")));
    const [outrider, rook] = FILMS["camp-welcome"].lines;
    expect(rook!.panel).toBe(true);
    // His face goes from neutral to the smile while he says it, and both drawings are there.
    expect([rook!.mood, rook!.turn!.mood]).toEqual(["neutral", "warm"]);
    expect(rook!.turn!.after + 0.5).toBeLessThan(VOICE_SECONDS[`${rook!.who}|${rook!.text}`]!);
    for (const m of ["neutral", "warm"]) expect(existsSync(`public/${panelFace(rook!.who, rook!.text, m)}`)).toBe(true);
    expect(talk.lines[`${rook!.who}|${rook!.text}`]).toBeUndefined();
    for (const l of [outrider!]) {
      const k = `${l.who}|${l.text}`, t = talk.lines[k]!;
      expect(t.track.length / 2 / talk.fps).toBeCloseTo(VOICE_SECONDS[k]!, 0);
      for (const f of [t.face, `${t.face}-mouth`]) expect(existsSync(`public/faces/talk/${f}.webp`)).toBe(true);
      expect(mouthAt(talk, t, -1).open).toBe(0);
      expect(mouthAt(talk, t, 60).open).toBe(0);
      // No jump: between two frames of the page the mouth goes at most a fifth of its way.
      let last = 0;
      for (let s = 0; s < 9; s += 1 / 60) {
        const { open } = mouthAt(talk, t, s);
        expect(Math.abs(open - last)).toBeLessThanOrEqual((talk.levels - 1) / 5 + 0.01);
        last = open;
      }
    }
  });

  it("a mouth between the drawn ones is made of the nearest, each by its share", () => {
    const t = { levels: 10, widths: 3 }, m = { open: 3.25, wide: 0.6 };
    const share = new Map<string, number>();
    for (const p of patches(t, m)) {
      for (const [k, v] of share) share.set(k, v * (1 - p.alpha));
      share.set(`${p.open},${p.wide}`, p.alpha);
    }
    for (const [k, v] of [["3,0", 0.3], ["3,1", 0.45], ["4,0", 0.1], ["4,1", 0.15]] as const) expect(share.get(k)).toBeCloseTo(v, 5);
    expect(patches(t, { open: 9, wide: 2 })).toEqual([{ open: 9, wide: 2, alpha: 1 }]);
  });
});
