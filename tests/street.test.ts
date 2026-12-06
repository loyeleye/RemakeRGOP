import { afterEach, describe, expect, it } from "vitest";
import { RUN9 } from "../src/engine/city9.js";
import { ROOK_ID } from "../src/server/city.js";
import { setDials } from "../src/server/recorder.js";
import { StreetLampRoom, streetLampDialsOff } from "../src/server/street-lamp.js";
import { CITY_PLACE, cityChar, cityTile } from "../src/engine/city.js";
import { HUB, HUB_OPENER, HUB_QS, hubTile } from "../src/engine/hub.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { STREET, STREET_AGAIN, STREET_AGAIN_TURNS, STREET_LAMP, STREET_LINES, STREET_THOUGHT, streetAgainAt } from "../src/engine/street.js";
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

  it("who is out is the story thread's: night 2 Fen at his mother's door and Zohra, night 3 his mother alone; agreed by Ladi, so no line carries the draft mark", () => {
    expect(STREET.people[2].map((p) => p.name)).toEqual(["Fen's mother", "Fen", "Zohra", "The porter", "The porter's son"]);
    expect(STREET.people[3].map((p) => p.name)).toEqual(["Fen's mother", "The porter's son"]);
    const all = [...Object.values(STREET_LINES[2]).flat(), ...Object.values(STREET_LINES[3]).flat(), STREET_THOUGHT[3]!];
    expect(all.length).toBe(8);
    expect(all.some((l) => l.draft)).toBe(false);
    // Rook's question is his own from the hub's list, word for word; nobody on the street says a name not yet known or anything of the Fixer's.
    expect(STREET_LINES[2].Zohra![0]!.text).toBe(HUB_QS.find((q) => q.id === "girl")!.ask);
    expect(STREET_LINES[2].Zohra![1]!.text).toBe("...");
  });

  it("night 2: Fen says his line once and Rook answers, and the two stay out (Ladi, 5 Dec); Zohra never looks up", () => {
    const { r, tap, run, rook, said } = street(2), P = r.storyView().street!.people, fen = P[1]!, zohra = P[2]!;
    tap(zohra.x, zohra.y);
    r.onTick();
    run(() => said.length > 0, 200);
    // One line at a time: his question first, her silence after it.
    expect(said.map((l) => [l.who, l.text])).toEqual([STREET_LINES[2].Zohra!.map((l) => [l.who, l.text])[0]]);
    run(() => said.length > 1, 60);
    expect(said.map((l) => [l.who, l.text])).toEqual(STREET_LINES[2].Zohra!.map((l) => [l.who, l.text]));
    const zl = r.storyView().street!.looks.find((q) => q.id === zohra.id)!;
    expect(zl.x === rook().pos.x && zl.y === rook().pos.y).toBe(false);
    said.length = 0;
    tap(fen.x, fen.y);
    r.onTick();
    run(() => said.length > 0, 200);
    // Fen's line alone first (Ladi, 5 Dec: "Fen didn't speak his line on Night 2 but Rook responded": both had gone up at once)...
    expect(said.map((l) => [l.who, l.text])).toEqual([["Fen", "I washed, Mister. She said wash and I washed, twice, and it's still on the cloak, your blood."]]);
    expect(said[0]!.player).toBe(fen.id);
    const t0 = r.state.game.tick;
    run(() => said.length > 1, 60);
    // ...and Rook's answer only once Fen's take has run (5.81 s and a breath).
    expect((r.state.game.tick - t0) * r.beatMs).toBeGreaterThanOrEqual(5810);
    expect(said.map((l) => [l.who, l.text])).toEqual([["Fen", "I washed, Mister. She said wash and I washed, twice, and it's still on the cloak, your blood."], ["Rook", "Cold water, Fen. Hot sets it."]]);
    expect(said[1]!.player).toBe(r.state.ids.rook);
    // Neither goes in: "Seeing both Fen and his mother disappear after that short dialogue on Night 2 looks kind of weird".
    for (let i = 0; i < 80; i++) r.onTick();
    expect(r.storyView().street!.gone).toBeUndefined();
    expect(r.storyView().street!.people.map((q) => q.id)).toContain(fen.id);
    expect(r.storyView().street!.people.map((q) => q.id)).toContain(P[0]!.id);
    // A later tap says the next of his later exchanges, and the last one again after that.
    const kept = STREET_AGAIN[2].Fen!;
    // The follow-ups Ladi agreed: no draft mark. Fen's are the story thread's first, then Ladi's own three, the two muddles each answered "Cold, Fen.".
    for (const list of Object.values(STREET_AGAIN[2])) for (const l of list.flat()) expect(l.draft).toBeUndefined();
    expect(kept.map((x) => x.map((l) => `${l.who}: ${l.text}`))).toEqual([
      ["Fen: Cold. Not hot. I'll do it again cold, then, that's three times."],
      ["Fen: I'll do it cold, Mister."],
      ["Fen: I'll do it cold then set it to hot like you said... or was it the other way?", "Rook: Cold, Fen."],
      ["Fen: I'll do it hot then set it to cold like you said... or was it the other way?", "Rook: Cold, Fen."],
    ]);
    // Down the list, then the two muddles in turn for as long as he is tapped.
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((n) => streetAgainAt(n, 4, STREET_AGAIN_TURNS[2].Fen))).toEqual([0, 1, 2, 3, 2, 3, 2, 3]);
    expect([0, 1, 2, 3].map((n) => streetAgainAt(n, 2))).toEqual([0, 1, 1, 1]);
    const turns = STREET_AGAIN_TURNS[2].Fen;
    STREET_AGAIN_TURNS[2].Fen = 1;
    expect(STREET_AGAIN[2]["Fen's mother"]!.map((x) => x[0]!.text)).toEqual(["That cut on your head needs washing.", "A minute, Fen. Then in."]);
    STREET_AGAIN[2].Fen = [[{ who: "Fen", text: "one" }], [{ who: "Fen's mother", text: "two" }]];
    try {
      for (const want of [["Fen", "one", fen.id], ["Fen's mother", "two", P[0]!.id], ["Fen's mother", "two", P[0]!.id]] as const) {
        said.length = 0;
        tap(zohra.x + 3, zohra.y - 2);
        r.onTick();
        run(() => rook().action.kind !== "walk", 200);
        tap(fen.x, fen.y);
        r.onTick();
        run(() => said.length > 0, 200);
        expect([said[0]!.who, said[0]!.text, said[0]!.player]).toEqual(want);
        for (let i = 0; i < 12; i++) r.onTick();
      }
    } finally {
      STREET_AGAIN[2].Fen = kept;
      STREET_AGAIN_TURNS[2].Fen = turns!;
    }
    // Once only.
    said.length = 0;
    for (let i = 0; i < 20; i++) r.onTick();
    expect(said).toEqual([]);
  });

  it("nobody speaks because he walked past or stopped near them: only a tap on them (Ladi, 5 Dec)", () => {
    const { r, tap, run, rook, said } = street(2), P = r.storyView().street!.people, fen = P[1]!, mother = P[0]!;
    // A tap on the ground one tile from Fen: he walks there and stands; nobody says a thing.
    tap(fen.x, fen.y - 1);
    r.onTick();
    run(() => rook().action.kind !== "walk", 200);
    for (let i = 0; i < 30; i++) r.onTick();
    expect(Math.max(Math.abs(rook().pos.x - fen.x), Math.abs(rook().pos.y - fen.y))).toBeLessThanOrEqual(STREET.reach);
    expect(said).toEqual([]);
    expect(r.state.met).toEqual([]);
    // A tap on his mother, who has no line of her own on night 2, reaches Fen beside her.
    tap(mother.x, mother.y);
    r.onTick();
    run(() => said.length > 0, 200);
    expect(said[0]!.who).toBe("Fen");
  });

  it("night 2: the porter sends his son in, says his piece to Rook, and goes in; Rook says nothing (Ladi: the hub has him on night 3)", () => {
    const { r, tap, run, rook, said } = street(2), P = r.storyView().street!.people, porter = P[3]!, son = P[4]!;
    expect(STREET.people[3].some((p) => p.name === "The porter")).toBe(false);
    // His door is on the map behind him.
    expect(cityChar(11, -3)).toBe("d");
    tap(porter.x, porter.y);
    r.onTick();
    run(() => said.length > 1, 200);
    expect(said.map((l) => [l.who, l.text])).toEqual([["The porter", "Away in, son."], ["The porter", "Wheel never touched a dark stone. I'll say that for you."]]);
    expect(rook().action.kind).not.toBe("walk");
    // The son first, then the porter.
    run(() => r.state.gone.length === 1, 60);
    expect(r.state.gone).toEqual([son.id]);
    run(() => r.state.gone.length === 2, 80);
    expect(r.state.gone).toEqual([son.id, porter.id]);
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

describe("night 3's dead lamp: run 9's real lantern on the street (Ladi's card, 5 Dec)", () => {
  const DIALS = JSON.stringify(RUN9);
  afterEach(() => (streetLampDialsOff(), setDials(RUN9, JSON.parse(DIALS))));
  function lamp() {
    const r = new StreetLampRoom(clock, () => 5), said: StoryLine[] = [];
    const link = r.connect((m: ServerMsg) => void (m.t === "say" && said.push(...m.lines)));
    const send = (m: object) => link.message(JSON.stringify(m));
    send({ t: "hello" });
    const rook = () => r.state.game.players.find((p) => p.id === ROOK_ID)!;
    const run = (until: () => boolean, max = 300) => {
      for (let i = 0; i < max && !until(); i++) r.onTick();
    };
    return { r, said, send, rook, run, link };
  }

  it("he starts at the Fixer's door with the lantern shut, one light up the lane, the lamp dead; nothing is at stake and RUN9's dials come back when it closes", () => {
    const { r, rook, link } = lamp(), v = r.storyView();
    expect(rook().pos).toEqual(cityTile(CITY_PLACE.doors.fixer.stand));
    expect(v.dusk).toBeUndefined();
    expect(v.run1).toBeUndefined();
    expect(v.title).toBe(STREET.title);
    expect(v.city!.shard.shown).toBe(false);
    expect(v.city!.lantern!.goal).toBeUndefined();
    expect(v.city!.lamps).toEqual([{ ...cityTile(STREET_LAMP.lamp), r: 0 }]);
    expect(v.street!.goal).toBe(STREET_LAMP.goal);
    expect(r.state.game.wisps.map((w) => w.pos)).toEqual([cityTile(STREET_LAMP.light)]);
    expect(r.state.shades).toEqual([]);
    expect(RUN9.need).toBe(1);
    for (let i = 0; i < 400; i++) r.onTick();
    expect(r.state.tries).toBe(0);
    expect(r.state.warmth).toBe(RUN9.warmth);
    link.close();
    expect(JSON.stringify(RUN9)).toBe(DIALS);
  });

  it("standing by the lamp with the lantern open up the lane, one pull draws the light down the beam and the lamp burns; then the door takes him back in", () => {
    const { r, send, rook, run } = lamp(), light = cityTile(STREET_LAMP.light), g = r.state.game;
    // By the lamp, in the lane, under the light.
    send({ t: "act", action: { kind: "walk", to: { x: light.x, y: cityTile(STREET_LAMP.lamp).y } } });
    r.onTick();
    run(() => rook().action.kind !== "walk", 200);
    expect(rook().pos).toEqual({ x: light.x, y: cityTile(STREET_LAMP.lamp).y });
    // Shut, the light is out of reach: no pull takes.
    send({ t: "act", action: { kind: "staff", wisp: 0 } });
    r.onTick();
    expect(rook().action.kind).not.toBe("staff");
    // Face up the lane and open the lantern: the light is in the beam.
    send({ t: "aim", x: 0, y: -1 });
    r.onTick();
    send({ t: "fight", shard: true });
    r.onTick();
    expect(r.storyView().city!.shard.shown).toBe(true);
    expect(r.inBeam(g.wisps[0]!.pos)).toBe(true);
    send({ t: "act", action: { kind: "staff", wisp: 0 } });
    run(() => r.street.lit, 30);
    expect(r.street.lit).toBe(true);
    expect(r.storyView().city!.lamps![0]!.r).toBe(STREET_LAMP.pool);
    expect(r.storyView().street!.goal).toBe(STREET.goal);
    expect(r.state.end).toBeNull();
    // Her line and his thought are the street's own.
    const door = r.storyView().street!.door;
    send({ t: "act", action: { kind: "walk", to: { x: door.x, y: door.y - 1 } } });
    r.onTick();
    run(() => r.street.out, 200);
    expect(r.storyView().street!.done).toBe(true);
  });

  it("Fen's mother is at her door with her one line, and his thought comes as he walks the row", () => {
    const { r, send, rook, run, said } = lamp(), her = r.storyView().street!.people[0]!;
    send({ t: "act", action: { kind: "walk", to: { x: her.x, y: her.y } } });
    r.onTick();
    run(() => rook().action.kind !== "walk", 200);
    r.onTick();
    r.onTick();
    expect(said.map((l) => [l.who, l.text, !!l.thought])).toEqual([["Rook", "Not one shutter moved.", true], ["Fen's mother", "He asked if you'd come by. I told him to sleep.", false]]);
  });
});
