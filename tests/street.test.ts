import { describe, expect, it } from "vitest";
import { CITY_PLACE, cityTile } from "../src/engine/city.js";
import { HUB, HUB_OPENER, hubTile } from "../src/engine/hub.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { STREET, STREET_LINES } from "../src/engine/street.js";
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

  it("only people the game already has are out, more of them on the third night; night 2 is a glance, night 3 a nod; nobody speaks until the story thread's lines are in", () => {
    expect(STREET.people[2].map((p) => p.name)).toEqual(["Fen's mother"]);
    expect(STREET.people[3].map((p) => p.name)).toEqual(["Fen's mother", "Fen", "The porter"]);
    expect(STREET_LINES).toEqual({ 2: {}, 3: {} });
    for (const visit of [2, 3] as const) {
      const { r, tap, run, rook, said } = street(visit), her = r.storyView().street!.people[0]!;
      const onHim = () => {
        const l = r.storyView().street!.looks.find((q) => q.id === her.id)!;
        return l.x === rook().pos.x && l.y === rook().pos.y;
      };
      // Far off, she does not look his way.
      expect(onHim()).toBe(false);
      tap(her.x, her.y);
      r.onTick();
      let glanced = false;
      run(() => ((glanced ||= onHim()), rook().action.kind !== "walk"), 200);
      expect(glanced, `night ${visit}`).toBe(true);
      r.onTick();
      // With her: on night 2 she has looked away again; on night 3 she holds it.
      expect(Math.max(Math.abs(rook().pos.x - her.x), Math.abs(rook().pos.y - her.y))).toBeLessThanOrEqual(STREET.reach);
      expect(onHim(), `night ${visit}`).toBe(visit === 3);
      expect(r.state.met).toContain(her.id);
      expect(said).toEqual([]);
    }
  });
});
