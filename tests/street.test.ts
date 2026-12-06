import { describe, expect, it } from "vitest";
import { CITY_PLACE, cityTile } from "../src/engine/city.js";
import { HUB, HUB_OPENER, HUB_QS, hubTile } from "../src/engine/hub.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { STREET, STREET_LINES, STREET_THOUGHT } from "../src/engine/street.js";
import { HubRoom } from "../src/server/hub.js";
import { StreetRoom } from "../src/server/street.js";

const clock = { every: () => () => {} };

function hub(visit: 1 | 2 | 3 | 4, back = false) {
  const r = new HubRoom(visit, { back }, clock, () => 5), said: StoryLine[] = [];
  const link = r.connect((m: ServerMsg) => void (m.t === "say" && said.push(...m.lines)));
  link.message(JSON.stringify({ t: "hello" }));
  const tap = (x: number, y: number) => link.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x, y } } }));
  const run = (until: () => boolean, max = 300) => {
    for (let i = 0; i < max && !until(); i++) (link.message(JSON.stringify({ t: "on" })), r.onTick());
  };
  return { r, said, tap, run };
}
function street(visit: 2 | 3) {
  const r = new StreetRoom(visit, clock, () => 5), said: StoryLine[] = [];
  const link = r.connect((m: ServerMsg) => void (m.t === "say" && said.push(...m.lines)));
  link.message(JSON.stringify({ t: "hello" }));
  const tap = (x: number, y: number) => link.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x, y } } }));
  const run = (until: () => boolean, max = 300) => {
    for (let i = 0; i < max && !until(); i++) r.onTick();
  };
  const rook = () => r.state.game.players.find((p) => p.id === r.state.ids.rook)!;
  return { r, said, tap, run, rook };
}

describe("Part 2, the Fixer's street: the walk out of the hub (Ladi, 5 Dec)", () => {
  it("the hub's street door is shut on the first night and the last, and open on the second and third", () => {
    expect(STREET.from).toBe(2);
    for (const v of [1, 4] as const) {
      const { r, run } = hub(v);
      run(() => !r.state.held, 400);
      expect(r.storyView().hub!.door, `visit ${v}`).toBeUndefined();
    }
    for (const v of [2, 3] as const) expect(hub(v).r.storyView().hub!.door, `visit ${v}`).toBeDefined();
  });

  it("a tap on the street door walks him to it and out; the room holds there", () => {
    const { r, tap, run } = hub(2), d = r.storyView().hub!.door!;
    expect(r.storyView().hub!.goal).toBe(STREET.hubGoal);
    // From across the room.
    tap(hubTile(HUB.spots.rookStove).x, hubTile(HUB.spots.rookStove).y);
    run(() => r.state.game.players[0]!.action.kind !== "walk");
    expect(r.state.out).toBe(false);
    tap(d.x, d.y + 1);
    run(() => r.state.out, 60);
    expect(r.state.out).toBe(true);
    expect(r.storyView().hub!.out).toBe(true);
    expect(r.state.done).toBe(false);
  });

  it("back in from the street, the visit's opening question is not asked again", () => {
    const first = hub(2), f = first.r.storyView().hub!.fixer;
    first.tap(f.x, f.y);
    first.run(() => first.r.state.listOpen, 400);
    expect(first.said.map((l) => l.text)).toEqual(HUB_OPENER[2]!.map((l) => l.text));
    const again = hub(2, true);
    expect(again.r.state.opened).toBe(true);
    again.tap(f.x, f.y);
    again.run(() => again.r.state.listOpen, 400);
    expect(again.said).toEqual([]);
  });

  it("on the street he starts at the Fixer's door, walks only its stretch, and the door takes him back in", () => {
    const { r, tap, run, rook } = street(2), v = r.storyView().street!;
    expect(v.door).toEqual(cityTile(CITY_PLACE.doors.fixer.stand));
    expect(rook().pos).toEqual(v.door);
    expect(v.goal).toBe(STREET.goal);
    // A tap far off the street: he goes no farther than its stretch.
    const far = cityTile([30, 1]);
    tap(far.x, far.y);
    r.onTick();
    expect(rook().action.kind).toBe("walk");
    run(() => rook().action.kind !== "walk", 200);
    const a = cityTile([STREET.box.x0, STREET.box.y0]), b = cityTile([STREET.box.x1, STREET.box.y1]);
    expect(rook().pos.x).toBeLessThanOrEqual(b.x);
    expect(rook().pos.x).toBeGreaterThanOrEqual(a.x);
    expect(rook().pos.y).toBeGreaterThanOrEqual(a.y);
    expect(rook().pos.y).toBeLessThanOrEqual(b.y);
    expect(r.state.done).toBe(false);
    // The door.
    tap(v.door.x, v.door.y - 1);
    run(() => r.state.done, 200);
    expect(r.state.done).toBe(true);
    expect(r.storyView().street!.done).toBe(true);
  });

  it("who is out is the story thread's draft: night 2 Fen at his mother's door and Zohra, night 3 his mother alone; every line is marked draft", () => {
    expect(STREET.people[2].map((p) => p.name)).toEqual(["Fen's mother", "Fen", "Zohra"]);
    expect(STREET.people[3].map((p) => p.name)).toEqual(["Fen's mother"]);
    const all = [...Object.values(STREET_LINES[2]).flat(), ...Object.values(STREET_LINES[3]).flat(), STREET_THOUGHT[3]!];
    expect(all.length).toBe(6);
    expect(all.every((l) => l.draft)).toBe(true);
    // Rook's question is his own from the hub's list, word for word; nobody on the street says a name not yet known or anything of the Fixer's.
    expect(STREET_LINES[2].Zohra![0]!.text).toBe(HUB_QS.find((q) => q.id === "girl")!.ask);
    expect(STREET_LINES[2].Zohra![1]!.text).toBe("...");
  });

  it("night 2: Fen says his line once and Rook answers, then the two go in; Zohra never looks up", () => {
    const { r, tap, run, rook, said } = street(2), P = r.storyView().street!.people, fen = P[1]!, zohra = P[2]!;
    tap(zohra.x, zohra.y);
    r.onTick();
    run(() => rook().action.kind !== "walk", 200);
    r.onTick();
    expect(said.map((l) => [l.who, l.text])).toEqual(STREET_LINES[2].Zohra!.map((l) => [l.who, l.text]));
    expect(said.every((l) => l.draft)).toBe(true);
    const zl = r.storyView().street!.looks.find((q) => q.id === zohra.id)!;
    expect(zl.x === rook().pos.x && zl.y === rook().pos.y).toBe(false);
    said.length = 0;
    tap(fen.x, fen.y);
    r.onTick();
    run(() => said.length > 0, 200);
    expect(said.map((l) => [l.who, l.text])).toEqual([["Fen", "I washed, Mister. She said wash and I washed, twice, and it's still on the cloak, your blood."], ["Rook", "Cold water, Fen. Hot sets it."]]);
    expect(r.storyView().street!.gone).toBeUndefined();
    run(() => r.state.gone.length === 2, 80);
    expect([...r.storyView().street!.gone!].sort()).toEqual([P[0]!.id, fen.id].sort());
    expect(r.storyView().street!.people.map((q) => q.id)).toEqual([zohra.id]);
    // Once only.
    said.length = 0;
    for (let i = 0; i < 20; i++) r.onTick();
    expect(said).toEqual([]);
  });

  it("night 3: his thought as he walks the row, and Fen's mother's one line; Rook says nothing", () => {
    const { r, tap, run, rook, said } = street(3), her = r.storyView().street!.people[0]!;
    tap(her.x, her.y);
    r.onTick();
    run(() => rook().action.kind !== "walk", 200);
    r.onTick();
    expect(said.map((l) => [l.who, l.text, !!l.thought])).toEqual([["Rook", "Not one shutter moved.", true], ["Fen's mother", "He asked if you'd come by. I told him to sleep.", false]]);
    const l = r.storyView().street!.looks.find((q) => q.id === her.id)!;
    expect(l.x === rook().pos.x && l.y === rook().pos.y).toBe(true);
    expect(r.state.gone).toEqual([]);
  });
});
