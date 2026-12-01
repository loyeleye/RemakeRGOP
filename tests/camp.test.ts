import { describe, expect, it } from "vitest";
import { Mover, pt } from "../src/engine/board.js";
import { CAMP } from "../src/engine/camp.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { CampRoom } from "../src/server/camp.js";
import { PART2_SFX } from "../src/client/part2-sfx.js";

function walk() {
  const room = new CampRoom({ every: () => () => {} }, () => 12345);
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
  return { room, lines, g, c, ids, tick, tap, at };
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

  it("a tap on the fire walks him up and he thinks it; draft lines carry the mark, final ones don't", () => {
    const w = walk();
    w.tap(-4, -2);
    w.tick(10);
    const l = w.lines.find((x) => x.text === "Five of them, and the boy makes six.");
    expect(l).toMatchObject({ who: "Rook", thought: true });
    expect(l?.draft).toBeUndefined();
    const b = w.at(w.ids.boy!);
    w.tap(b.x, b.y);
    w.tick(40);
    expect(w.lines.find((x) => x.text === "He's not theirs.")).toMatchObject({ thought: true, draft: true });
  });

  it("the goal shows after two taps: Outrider walks to the gate, and a tap on him there ends the walk", () => {
    const w = walk();
    w.tap(-4, -2);
    w.tick(10);
    expect(w.room.storyView().camp?.goal).toBeUndefined();
    // The cook, beside the fire: her line, then his thought about the bowl.
    w.tap(-5, -2);
    w.tick(30);
    // The cook's draft line is voiced now (Part 2's batch, 30 Nov), so it is not sent quiet.
    expect(w.lines.some((x) => x.who === "The cook" && x.draft && !x.quiet)).toBe(true);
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
    w.tick(30);
    expect(w.lines.some((x) => x.who === "The lamp hand" && x.text.startsWith("Never met a sky man"))).toBe(true);
    expect(w.room.storyView().camp!.squeeze).toBeUndefined();
    w.tap(l.x, l.y);
    w.tick(10);
    const sq = w.room.storyView().camp!.squeeze;
    expect(sq).toBeGreaterThan(0);
    w.tap(l.x, l.y);
    w.tick(10);
    expect(w.room.storyView().camp!.squeeze).toBe(sq);
  });

  it("the goal shows by itself after 25 s", () => {
    const w = walk();
    w.tick(Math.ceil((CAMP.goal.seconds * 1000) / w.room.beatMs) + 1);
    expect(w.room.storyView().camp?.goal).toBe(CAMP.goal.text);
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

  it("the gateway: his thought (the story thread's draft placeholder) when he stands in it, and the cook comes over at the nightshades", () => {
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
    expect(w.lines.filter((x) => x.who === "The cook" && x.text.startsWith("Those? Nightshades.")).length).toBe(1);
  });

  it("no way out: a tap down the road from the gateway keeps him in it and the gate's thought plays again", () => {
    const w = walk();
    w.tap(1, 5);
    w.tick(80);
    expect(w.at(1)).toEqual({ x: 1, y: 5 });
    const n = w.lines.filter((x) => x.text === "Past those lamps I would not last the night.").length;
    w.tap(1, 9);
    w.tick(20);
    expect(w.at(1)).toEqual({ x: 1, y: 5 });
    expect(w.lines.filter((x) => x.text === "Past those lamps I would not last the night.").length).toBe(n + 1);
  });

  it("what he hears: the fire close at the start, the nightshades loudest at the gateway and not at the other walls", () => {
    const w = walk();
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

  it("Outrider's line by the fire comes unprompted; at the goal he goes by the boy, who backs off, to the gate", () => {
    const w = walk();
    w.tick(4);
    expect(w.lines.some((l) => l.who === "Outrider" && l.text.startsWith("Eat."))).toBe(true);
    w.tick(Math.ceil((CAMP.goal.seconds * 1000) / w.room.beatMs) + 1);
    let least = 99;
    for (let i = 0; i < 40; i++) {
      w.tick();
      const o = w.at(w.ids.outrider!);
      least = Math.min(least, Math.hypot(o.x - CAMP.outriderVia.at[0], o.y - CAMP.outriderVia.at[1]));
    }
    expect(least).toBeLessThanOrEqual(1.5);
    expect(w.at(w.ids.outrider!)).toEqual({ x: CAMP.post[0], y: CAMP.post[1] });
  });

  it("a tap on the nightshades at once: the cook's lines wait until she is beside him", () => {
    const w = walk();
    // Rook straight to the gateway, then a tap on the nightshades.
    w.room.state.game.players.find((p) => p.id === 1)!.pos = { x: w.c.x, y: w.c.y + 5 } as never;
    w.tap(-1, 13);
    w.tick(2);
    expect(w.lines.some((l) => l.text.startsWith("Those? Nightshades."))).toBe(false);
    w.tick(80);
    expect(w.lines.filter((l) => l.text.startsWith("Those? Nightshades.")).length).toBe(1);
  });
});
