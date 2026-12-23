import { describe, expect, it } from "vitest";
import { Mover, pt } from "../src/engine/board.js";
import { CAMP } from "../src/engine/camp.js";
import { NIGHT2 } from "../src/engine/night2.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { Night2Room } from "../src/server/night2.js";

function night() {
  const room = new Night2Room({ every: () => () => {} }, () => 4321);
  const lines: StoryLine[] = [];
  const conn = room.connect((m: ServerMsg) => m.t === "say" && lines.push(...m.lines));
  conn.message(JSON.stringify({ t: "hello", name: "Rook" }));
  const g = room.state.game, c = g.board.center, ids = room.state.ids;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) room.onTick();
  };
  const until = (f: () => boolean, most = 400) => {
    let n = 0;
    for (; n < most && !f(); n++) tick();
    return n;
  };
  const tap = (x: number, y: number) => conn.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: c.x + x, y: c.y + y } } }));
  const at = (id: number) => {
    const p = g.players.find((q) => q.id === id)!.pos;
    return { x: p.x - c.x, y: p.y - c.y };
  };
  const view = () => room.storyView().camp!;
  const picsDone = () => conn.message(JSON.stringify({ t: "panels", done: 1 }));
  const answer = (yes: boolean) => conn.message(JSON.stringify({ t: "answer", yes }));
  return { room, lines, g, c, ids, tick, until, tap, at, view, picsDone, answer };
}

describe("Part 2, the second night at the camp", () => {
  it("the board: everyone on a seat round the fire, the boy on open ground in the gap beside Rook's place, his way to his seat and Outrider's way round the fire open", () => {
    const n = night();
    const open = (x: number, y: number) => n.g.board.passable(pt(n.c.x + x, n.c.y + y), Mover.Walker);
    // The seats are the camp's own, solid: the figures are stood on them.
    for (const p of NIGHT2.people.filter((q) => q.key !== "boy")) expect([p.key, open(p.at[0], p.at[1])]).toEqual([p.key, false]);
    const boy = NIGHT2.people.find((p) => p.key === "boy")!;
    expect(open(boy.at[0], boy.at[1])).toBe(true);
    expect(boy.act).toBe("sitground");
    // Beside the keg that is Rook's seat.
    expect(Math.max(Math.abs(boy.at[0] - NIGHT2.seat.at[0]), Math.abs(boy.at[1] - NIGHT2.seat.at[1]))).toBe(1);
    expect(open(...NIGHT2.rook)).toBe(true);
    expect(open(...NIGHT2.seat.stand)).toBe(true);
    for (const q of [NIGHT2.ask.up, NIGHT2.ask.via, NIGHT2.ask.to]) expect([q, open(q[0], q[1])]).toEqual([q, true]);
    // Outrider ends beside him.
    expect(Math.max(Math.abs(NIGHT2.ask.to[0] - NIGHT2.seat.stand[0]), Math.abs(NIGHT2.ask.to[1] - NIGHT2.seat.stand[1]))).toBe(1);
    for (const p of NIGHT2.people) expect(n.at(n.ids[p.key]!)).toEqual({ x: p.at[0], y: p.at[1] });
    expect(n.view().acts).toContainEqual({ id: n.ids.boy, act: "sitground" });
    // The five on the seats sit; Rook is not at his yet.
    expect(n.view().acts!.filter((q) => q.act === "sit").map((q) => q.id).sort()).toEqual(NIGHT2.people.filter((p) => p.key !== "boy").map((p) => n.ids[p.key]!).sort());
  });

  it("the gate is barred until the ask: a tap into the gateway does nothing, and his seat is the goal", () => {
    const n = night();
    n.tick(Math.ceil((NIGHT2.goal.after * 1000) / n.room.beatMs) + 1);
    const v = n.view();
    expect(v.goal).toBe(NIGHT2.goal.seat);
    expect(v.night2?.bar).toEqual({ x: n.c.x + 0.5, y: n.c.y + NIGHT2.gate.row });
    expect(v.night2?.opened).toBeUndefined();
    expect(v.taps).toEqual([{ x: n.c.x + NIGHT2.seat.stand[0], y: n.c.y + NIGHT2.seat.stand[1], h: 0.3 }]);
    n.tap(0, 5);
    n.tick(12);
    expect(n.at(1)).toEqual({ x: NIGHT2.rook[0], y: NIGHT2.rook[1] });
    // A tap on somebody walks him up to them, and nobody says anything.
    const gate = n.at(n.ids.gate!);
    n.tap(gate.x, gate.y);
    n.tick(20);
    const me = n.at(1);
    expect(Math.max(Math.abs(me.x - gate.x), Math.abs(me.y - gate.y))).toBe(1);
    expect(n.lines).toEqual([]);
    expect(n.room.state.stage).toBe("in");
    // The boy (the story thread's draft): tapped, he looks round at Rook for about a second and back to the lamp hand, with no line.
    const look = () => n.view().looks!.find((l) => l.id === n.ids.boy)!;
    const lamp = n.g.players.find((p) => p.id === n.ids.lamp)!.pos;
    expect(look()).toMatchObject({ x: lamp.x, y: lamp.y });
    const boy = n.at(n.ids.boy!);
    n.tap(boy.x, boy.y);
    const rook = n.g.players.find((p) => p.id === 1)!;
    expect(look()).toMatchObject({ x: rook.pos.x, y: rook.pos.y });
    n.tick(Math.ceil((NIGHT2.boy.lookSec * 1000) / n.room.beatMs) + 1);
    expect(look()).toMatchObject({ x: lamp.x, y: lamp.y });
    expect(n.lines).toEqual([]);
  });

  it("the night: his seat, the pictures, the tune stops and he asks her about it, a pause, Outrider round the fire and his ask, the choice; shake on it and the bar comes off", () => {
    const n = night();
    // A tap on the keg takes him to the tile at it.
    n.tap(NIGHT2.seat.at[0], NIGHT2.seat.at[1]);
    n.until(() => n.room.state.stage !== "in");
    expect(n.at(1)).toEqual({ x: NIGHT2.seat.stand[0], y: NIGHT2.seat.stand[1] });
    // Sat, a tap moves nothing.
    n.tap(3, 3);
    n.until(() => n.room.state.stage === "pics");
    expect(n.at(1)).toEqual({ x: NIGHT2.seat.stand[0], y: NIGHT2.seat.stand[1] });
    expect(n.view().night2?.pics).toBe(n.room.state.picsAt);
    expect(n.view().night2?.quiet).toBeUndefined();
    expect(n.lines).toEqual([]);
    // The room waits on the page for the pictures.
    n.tick(30);
    expect(n.room.state.stage).toBe("pics");
    n.picsDone();
    expect(n.room.state.stage).toBe("she");
    expect(n.view().night2?.quiet).toBe(n.g.tick);
    // The three lines about the tune in order, none a draft, Rook's said aloud and not as thoughts; nothing of "she".
    n.until(() => n.room.state.stage === "round");
    expect(n.lines.map((l) => [l.who, l.text])).toEqual([["Rook", "Where did you learn that?"], ["The lamp hand", NIGHT2.she.lines[1]!.text], ["Rook", "My daughter hums that in the mornings."]]);
    expect(n.lines.every((l) => !l.draft && !l.thought)).toBe(true);
    // Outrider comes round the fire, never more than a tile a tick, and stands beside him; nothing is said on the way.
    const before = n.lines.length;
    let last = n.at(n.ids.outrider!), far = 0;
    const steps = n.until(() => {
      const o = n.at(n.ids.outrider!);
      expect(Math.max(Math.abs(o.x - last.x), Math.abs(o.y - last.y))).toBeLessThanOrEqual(1);
      far = Math.max(far, o.x);
      last = o;
      if (n.room.state.stage === "round") expect(n.lines.length).toBe(before);
      return n.room.state.stage === "asking";
    });
    expect(far).toBeGreaterThanOrEqual(NIGHT2.ask.via[0]);
    expect(n.at(n.ids.outrider!)).toEqual({ x: NIGHT2.ask.to[0], y: NIGHT2.ask.to[1] });
    expect((steps * n.room.beatMs) / 1000).toBeLessThan(12);
    // He asks without a tap: his two bubbles, Rook's condition aloud, his hand. No buttons until it has been read.
    expect(n.view().ask).toBeUndefined();
    n.until(() => n.room.state.stage === "choice");
    expect(n.lines.slice(before).map((l) => [l.who, l.text])).toEqual(NIGHT2.ask.lines.map((l) => [l.who, l.text]));
    expect(n.lines.slice(before).every((l) => !l.draft && !l.thought)).toBe(true);
    expect(n.view().ask).toEqual({ text: "", choices: ["Shake on it"], no: "Not yet." });
    // The choice waits for the player: nothing answers for them, and a tap moves nothing.
    n.tap(3, 3);
    n.tick(200);
    expect(n.room.state.stage).toBe("choice");
    expect(n.at(1)).toEqual({ x: NIGHT2.seat.stand[0], y: NIGHT2.seat.stand[1] });
    expect(n.view().night2?.bar).toBeDefined();
    // Shake on it: Rook's line, and the bar is off.
    n.answer(true);
    expect(n.lines.at(-1)).toMatchObject({ who: "Rook", text: "Then I'll light it." });
    expect(n.lines.at(-1)!.thought).toBeUndefined();
    n.until(() => n.room.state.stage === "out");
    const v = n.view();
    expect(v.ask).toBeUndefined();
    expect(v.night2?.bar).toBeUndefined();
    expect(v.night2?.opened).toBe(n.room.state.openedAt);
    expect(v.goal).toBe(NIGHT2.goal.out);
    expect(n.room.state.done).toBe(false);
    n.tap(0, 5);
    n.until(() => n.room.state.done, 80);
    expect(n.room.state.done).toBe(true);
    expect(n.at(1).y).toBe(CAMP.gateway.row);
    expect(n.view().done).toBe(true);
  });

  it("not yet: Outrider takes no offence, Rook is back in the camp to walk round, the others have their second-tap lines, the gate stays barred, and a tap on Outrider brings the buttons again, as often as he likes", () => {
    const n = night();
    n.tap(NIGHT2.seat.stand[0], NIGHT2.seat.stand[1]);
    n.until(() => n.room.state.stage === "pics");
    n.picsDone();
    n.until(() => n.room.state.stage === "choice");
    for (let k = 1; k <= 2; k++) {
      n.lines.length = 0;
      n.answer(false);
      expect(n.room.state.stage).toBe("free");
      expect(n.room.state.declines).toBe(k);
      expect(n.lines.map((l) => [l.who, l.text])).toEqual([["Outrider", NIGHT2.ask.declined.text]]);
      expect(n.view().ask).toBeUndefined();
      expect(n.view().goal).toBe(NIGHT2.goal.later);
      expect(n.view().night2?.bar).toBeDefined();
      // He can walk.
      n.tap(3, 3);
      n.tick(20);
      expect(n.at(1)).toEqual({ x: 3, y: 3 });
      // The gateway: barred, his thought, and he stays inside.
      n.lines.length = 0;
      n.tap(0, 5);
      n.tick(12);
      expect(n.at(1)).toEqual({ x: 3, y: 3 });
      expect(n.lines.map((l) => [l.text, l.thought])).toEqual([["Past those lamps I would not last the night.", true]]);
      // The cook: her line about his "Not yet." (a draft). The boy: he says nothing, and Rook has a thought.
      n.lines.length = 0;
      const cook = n.at(n.ids.cook!);
      n.tap(cook.x, cook.y);
      n.tick(40);
      expect(n.lines.map((l) => [l.who, l.text, l.draft])).toEqual([["The cook", NIGHT2.ask.afterNo.cook!.text, undefined]]);
      n.lines.length = 0;
      const boy = n.at(n.ids.boy!);
      n.tap(boy.x, boy.y);
      n.tick(40);
      expect(n.lines.map((l) => [l.who, l.text, l.thought, l.draft])).toEqual([["Rook", NIGHT2.ask.afterNo.boy!.text, true, undefined]]);
      // Outrider: his line (Ladi's words) and the two buttons again.
      n.lines.length = 0;
      const o = n.at(n.ids.outrider!);
      n.tap(o.x, o.y);
      n.until(() => n.room.state.stage === "choice", 200);
      expect(n.lines.map((l) => [l.who, l.text])).toEqual([["Outrider", "We move out first light. Not a second later, friend."]]);
      expect(n.view().ask).toEqual(NIGHT2.ask.choice);
    }
    // And yes still works after it.
    n.answer(true);
    n.until(() => n.room.state.stage === "out");
    expect(n.view().night2?.opened).toBeGreaterThan(0);
  });

  it("left alone: the pictures time out, Outrider asks, and the choice waits", () => {
    const n = night();
    n.tap(NIGHT2.seat.stand[0], NIGHT2.seat.stand[1]);
    n.until(() => n.room.state.stage === "pics");
    const most = Math.ceil((NIGHT2.pics.most * 1000) / n.room.beatMs) + 2;
    expect(n.until(() => n.room.state.stage === "she", most + 5)).toBeGreaterThan(most - 5);
    n.until(() => n.room.state.stage === "choice");
    expect(n.room.state.stage).toBe("choice");
    n.tick(300);
    expect(n.room.state.stage).toBe("choice");
    expect(n.view().night2?.opened).toBeUndefined();
  });
});
