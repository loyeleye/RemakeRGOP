import { afterEach, describe, expect, it } from "vitest";
import { RUN9 } from "../src/engine/city9.js";
import { ROOK_ID } from "../src/server/city.js";
import { setDials } from "../src/server/recorder.js";
import { StreetLampRoom, streetLampDialsOff } from "../src/server/street-lamp.js";
import { CITY_PLACE, cityChar, cityTile } from "../src/engine/city.js";
import { HUB, HUB_OPENER, HUB_QS, hubTile } from "../src/engine/hub.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { STREET, STREET_AGAIN, STREET_AGAIN_TURNS, STREET_LAMP, STREET_LINES, STREET_NIGHT3, STREET_THOUGHT, streetAgainAt } from "../src/engine/street.js";
import { HubRoom } from "../src/server/hub.js";
import { MONKEY, crossing } from "../src/engine/monkey.js";
import { Mover } from "../src/engine/board.js";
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
    expect(STREET.people[3].map((p) => p.name)).toEqual(["Fen's mother", "The porter's son", "Fen", "Dounia"]);
    const all = [...Object.values(STREET_LINES[2]).flat(), ...Object.values(STREET_LINES[3]).flat(), STREET_THOUGHT[3]!];
    expect(all.length).toBe(7);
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
        for (let i = 0; i < 20; i++) r.onTick();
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

  it("night 3 without the lamp room: his thought as he walks the row, and nobody has lines of their own there", () => {
    const { r, tap, run, rook, said } = street(3), her = r.storyView().street!.people[0]!;
    tap(her.x, her.y);
    r.onTick();
    run(() => rook().action.kind !== "walk", 200);
    r.onTick();
    expect(said.map((l) => [l.who, l.text, !!l.thought])).toEqual([["Rook", "Not one shutter moved.", true]]);
    expect(STREET_LINES[3]).toEqual({});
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

  /** Lights the lamp: beside it in the lane, facing the light at the lane's mouth, the lantern open, one pull. */
  function light(k: ReturnType<typeof lamp>) {
    const { r, send, rook, run } = k, L = cityTile(STREET_LAMP.light), S = cityTile(STREET_LAMP.stand);
    // A tap on the tile beside him turns him to it first (run 9's rule), so the tap is made again.
    for (let i = 0; i < 2; i++) {
      send({ t: "act", action: { kind: "walk", to: { x: S.x, y: S.y } } });
      r.onTick();
      run(() => rook().action.kind !== "walk", 400);
    }
    expect(rook().pos).toEqual(S);
    send({ t: "aim", x: Math.sign(L.x - S.x), y: Math.sign(L.y - S.y) });
    r.onTick();
    send({ t: "fight", shard: true });
    r.onTick();
    send({ t: "act", action: { kind: "staff", wisp: 0 } });
    run(() => r.street.lit, 40);
  }
  /** After the lamp catches: on to the two's first kick (until then a tap on either says nothing). */
  const firstKick = (k: ReturnType<typeof lamp>) => k.run(() => k.r.street.kicked, 200);
  const tapOn = (k: ReturnType<typeof lamp>, name: string) => {
    const i = STREET.people[3].findIndex((p) => p.name === name), p = k.r.storyView().street!.people[i]!;
    k.send({ t: "act", action: { kind: "walk", to: { x: p.x, y: p.y } } });
    // Until both stand still a few ticks (someone still walking to their place when he gets there is followed once they stop), or the game has begun.
    const them = () => k.r.state.game.players.find((q) => q.id === p.id)!, was = !!k.r.street.monkey;
    for (let n = 0, still = 0; n < 800 && still < 3 && !!k.r.street.monkey === was; n++) {
      k.r.onTick();
      still = k.rook().action.kind !== "walk" && them().action.kind !== "walk" ? still + 1 : 0;
    }
  };

  /** The first game: a tap on her offers the ask (no game yet), "Never mind." leaves it, and his ask starts it. */
  const askToPlay = (k: ReturnType<typeof lamp>) => {
    tapOn(k, "Dounia");
    expect(k.r.street.monkey).toBeNull();
    expect(k.r.storyView().street!.ask).toEqual({ text: "", choices: ["Can I play?"], no: "Never mind." });
    // The two speak first (Ladi's words), and nothing of the game's has been said.
    expect(k.said.filter((l) => !l.thought && l.text !== STREET_NIGHT3.lit.text).slice(-2).map((l) => `${l.who}: ${l.text}`)).toEqual(["Dounia: Fen. He's still here.", "Fen: We need one for the middle, Mister!"]);
    k.send({ t: "answer", yes: false });
    expect(k.r.storyView().street!.ask).toBeUndefined();
    expect(k.r.street.monkey).toBeNull();
    tapOn(k, "Dounia");
    k.said.length = 0;
    k.send({ t: "answer", yes: true, pick: 0 });
    k.r.onTick();
  };

  it("beside the lamp with the lantern open toward the light, one pull draws it down the beam and the lamp burns; then the door takes him back in", () => {
    const k = lamp(), { r, send, run } = k;
    expect(r.inBeam(r.state.game.wisps[0]!.pos)).toBe(false);
    light(k);
    expect(r.street.lit).toBe(true);
    expect(r.storyView().city!.lamps![0]!.r).toBe(STREET_LAMP.pool);
    expect(r.storyView().street!.goal).toBe(STREET.goal);
    expect(r.state.end).toBeNull();
    const door = r.storyView().street!.door;
    send({ t: "act", action: { kind: "walk", to: { x: door.x, y: door.y - 1 } } });
    r.onTick();
    run(() => r.street.out, 400);
    expect(r.storyView().street!.done).toBe(true);
  });

  it("the third night's lines, word for word: Fen asks for the lamp while it is dark, speaks of her once it burns, and his mother's three exchanges", () => {
    const k = lamp(), { said } = k, words = () => said.filter((l) => !l.thought && l.text !== STREET_NIGHT3.lit.text).map((l) => `${l.who}: ${l.text}`);
    expect(STREET.people[3].map((p) => p.name)).toEqual(["Fen's mother", "The porter's son", "Fen", "Dounia"]);
    tapOn(k, "Fen");
    tapOn(k, "Fen");
    expect(words()).toEqual(Array(2).fill("Fen: Mister, can you do that lamp? We can't see the ball, we keep kicking the wall."));
    // Dounia leaves the talking to Fen, and there is no game in the dark.
    tapOn(k, "Dounia");
    expect(k.r.street.monkey).toBeNull();
    expect(words().at(-1)).toBe("Dounia: Fen does the talking.");
    said.length = 0;
    // The porter's son: his first line once, then his second at every later tap; Rook says nothing (Ladi, 9 Dec).
    for (let i = 0; i < 3; i++) tapOn(k, "The porter's son");
    expect(words()).toEqual([...STREET_NIGHT3.porterSon, STREET_NIGHT3.porterSon[1]!].map((l) => `${l.who}: ${l.text}`));
    expect(said.some((l) => l.quiet || l.draft)).toBe(false);
    said.length = 0;
    for (let i = 0; i < 4; i++) tapOn(k, "Fen's mother");
    expect(words()).toEqual([
      "Fen's mother: I can see him from here.",
      "Fen's mother: He talks about people at a fire. Who were they?",
      "Rook: Salvagers. Their cook fed him, the same as she fed me.",
      "Fen's mother: We go home in the morning. It's too far to cross before the bell.",
      "Fen's mother: We go home in the morning. It's too far to cross before the bell.",
    ]);
    said.length = 0;
    light(k);
    // While his thanks shows and until their first kick, a tap on him or on her says nothing (Ladi, 9 Dec: "that conversation should be locked until they start kicking the soccer ball").
    tapOn(k, "Fen");
    tapOn(k, "Dounia");
    expect(k.r.street.kicked).toBe(false);
    expect(words()).toEqual([]);
    expect(k.r.storyView().street!.ask).toBeUndefined();
    firstKick(k);
    tapOn(k, "Fen");
    expect(words()).toEqual([
      "Fen: Is Miss Solenne coming tonight, Mister? I was going to say thank you and then she looked at me, so I didn't, and we're going home tomorrow.",
      "Rook: She said she'd be back, Fen. She didn't say when.",
    ]);
    // His later taps: one more ask, once, that Rook does not answer aloud; then he sends him to Dounia, every time.
    said.length = 0;
    for (let i = 0; i < 3; i++) tapOn(k, "Fen");
    expect(words()).toEqual(["Fen: If she comes after we've gone, Mister, will you say it for me? Say it's from Fen. She might not know which one.", "Fen: Ask Dounia, Mister. She says who plays.", "Fen: Ask Dounia, Mister. She says who plays."]);
    // Nobody on the street says her name but the boy, and nothing judges her.
    for (const l of [STREET_NIGHT3.fenAsk, ...STREET_NIGHT3.fenLit, ...STREET_NIGHT3.mother.flat()]) expect(l.text).not.toMatch(/\b(stop|enough)\b/i);
  });

  it("the lamp lit, the two go 10 tiles apart along the lane and the ball goes back and forth between them", () => {
    const k = lamp(), { r } = k, P = STREET_NIGHT3.play;
    // In the dark it lies at Fen's feet.
    const fen0 = r.storyView().street!.people[2]!;
    expect(r.storyView().street!.ball).toEqual({ at: { x: fen0.x, y: fen0.y }, toward: 0 });
    light(k);
    // The moment it catches (Ladi: "they should celebrate or thank you before going to play soccer"): Fen's thanks, and the two turn to the lamp post before they move; then the ball is hers to kick first.
    r.onTick();
    expect(k.said.filter((l) => !l.thought).map((l) => `${l.who}: ${l.text}`)).toEqual(["Fen: It's on! Thank you, Mister! You can see all the way to the end!"]);
    expect(k.said.some((l) => l.draft)).toBe(false);
    const up = r.storyView().street!, lampAt = cityTile(STREET_LAMP.lamp);
    for (const i of [2, 3]) expect(up.looks.find((l) => l.id === up.people[i]!.id)).toMatchObject(lampAt);
    expect(up.people[2]).toMatchObject(fen0);
    expect(up.ball).toEqual({ at: { x: up.people[3]!.x, y: up.people[3]!.y }, toward: -1 });
    const flights: string[] = [];
    for (let i = 0; i < 80; i++) {
      r.onTick();
      const b = r.storyView().street!.ball!;
      if (b.from && b.to) flights.push(`${b.from.y}>${b.to.y}`);
    }
    const f = cityTile(P.fen).y, d = cityTile(P.dounia).y;
    expect(d - f).toBe(10);
    expect(flights[0]).toBe(`${cityTile(P.dounia).y}>${cityTile(P.fen).y}`);
    expect(new Set(flights)).toEqual(new Set([`${f}>${d}`, `${d}>${f}`]));
    const ppl = r.storyView().street!.people;
    expect(ppl[2]!.y).toBe(f);
    expect(ppl[3]!.y).toBe(d);
    expect(r.storyView().street!.game).toBeUndefined();
    // Each kick is told ahead (whose, and the tick the ball leaves), so the kick clip can meet it; the two face each other.
    let told = 0;
    for (let i = 0; i < 40; i++) {
      const k = r.storyView().street!.kick, tick = r.state.game.tick;
      r.onTick();
      const b = r.storyView().street!.ball!;
      if (k && k.at === tick + 1 && b.from) (told++, expect(r.storyView().street!.people.find((q) => q.id === k.by)).toMatchObject(b.from));
    }
    expect(told).toBeGreaterThan(2);
    const L = r.storyView().street!.looks, at = r.storyView().street!.people;
    expect(L.find((l) => l.id === at[2]!.id)).toMatchObject({ x: at[3]!.x, y: at[3]!.y });
    expect(L.find((l) => l.id === at[3]!.id)).toMatchObject({ x: at[2]!.x, y: at[2]!.y });
    // His mother stands at the lane's mouth, outside the play, her eyes on it.
    expect(at[0]).toMatchObject(cityTile([-21, 2]));
    expect(L.find((l) => l.id === at[0]!.id)).toMatchObject(cityTile([-26, 8]));
  });

  it("monkey in the middle: a tap on Dounia starts it along the lane, he steps only along his row across it, and a miss ends it with the two back at their kickabout", () => {
    const k = lamp(), { r, send } = k, G = STREET_NIGHT3.game;
    light(k);
    firstKick(k);
    askToPlay(k);
    const g = r.storyView().street!.game!, P = () => r.storyView().street!.people;
    expect(g).toMatchObject({ round: 1, rounds: 3, caught: 0, of: 3, cols: 5, south: true });
    // The two are 10 tiles apart along the lane, he is midway beside the lamp, and a 5-wide round is the middle five of the seven columns.
    expect([P()[2]!.y, g.y, P()[3]!.y]).toEqual([G.fen, G.rook, G.dounia].map((y) => cityTile([0, y]).y));
    expect(G.dounia - G.fen).toBe(10);
    expect(g.x0).toBe(cityTile([G.west + 1, 0]).x);
    expect(k.rook().pos).toEqual({ x: g.x0 + r.street.monkey!.rook, y: g.y });
    for (let c = 0; c < 7; c++) for (const y of [G.fen, G.rook, G.dounia]) expect(r.state.game.board.passable(cityTile([G.west + c, y]), Mover.Walker)).toBe(true);
    // A walk tap elsewhere only picks a square of his row; he never leaves it.
    send({ t: "act", action: { kind: "walk", to: { x: g.x0, y: g.y - 4 } } });
    for (let i = 0; i < 4 && r.street.monkey; i++) r.onTick(), expect(k.rook().pos.y).toBe(g.y);
    // Stand off the ball every time: the first kick is missed.
    for (let i = 0; i < 200 && r.street.monkey; i++) {
      const m = r.street.monkey!, [from, to] = m.kicker === "fen" ? [m.fen, m.niece] : [m.niece, m.fen];
      const hit = crossing(m.kicker, from, to, m.kick, 5), away = [0, 4].find((c) => !hit.includes(c))!;
      send({ t: "act", action: { kind: "walk", to: { x: g.x0 + away, y: g.y } } });
      r.onTick();
    }
    expect(r.street.monkey).toBeNull();
    expect(r.storyView().street!.ended).toBe("missed");
    expect(r.storyView().street!.coin).toBeUndefined();
    for (let i = 0; i < 20; i++) r.onTick();
    expect(r.storyView().street!.ended).toBeUndefined();
    // Free again: a tap on her is the three options now (Ladi's wording). "Never mind." is no line.
    const all = () => k.said.filter((l) => !l.thought && l.text !== STREET_NIGHT3.lit.text).map((l) => `${l.who}: ${l.text}`), ask = () => r.storyView().street!.ask;
    tapOn(k, "Dounia");
    expect(r.street.monkey).toBeNull();
    expect(ask()).toEqual({ text: "", choices: ["Let's play again.", "How do I play?"], no: "Never mind." });
    send({ t: "answer", yes: false });
    expect(ask()).toBeUndefined();
    // "How do I play?": the rules told whole with nobody playing (Ladi, 9 Dec: "This version works"); then the options again.
    tapOn(k, "Dounia");
    send({ t: "answer", yes: true, pick: 1 });
    r.onTick();
    expect(ask()).toBeUndefined();
    for (let i = 0; i < 600 && !ask(); i++) r.onTick();
    expect(ask()).toBeDefined();
    // "Let's play again." after a miss: her line, and the game.
    send({ t: "answer", yes: true, pick: 0 });
    r.onTick();
    expect(r.street.monkey).not.toBeNull();
    // (He may have caught Fen's first kick where he stood, before he began standing off it.)
    expect(all().filter((w) => w !== "Fen: Good catch, Mister!")).toEqual([
      "Dounia: Fen. He wants to play.",
      "Fen: You go in the middle, Mister, and whatever you do, don't let it touch you.",
      "Dounia: He catches it, Fen. If he misses one he has to leave.",
      "Dounia: That's past you. The one in the middle fetches it.",
      "Fen: I'll get it!",
      ...STREET_NIGHT3.how.map((l) => `${l.who}: ${l.text}`),
      "Dounia: Fen, he hasn't had enough.",
    ]);
    // Every line of the game and of "How do I play?" has its take.
    expect(k.said.filter((l) => !l.thought).some((l) => l.quiet)).toBe(false);
  });

  it("monkey in the middle: standing where each kick crosses wins three rounds, the last the whole 7 wide, and the coin", () => {
    const k = lamp(), { r, send } = k, G = STREET_NIGHT3.game;
    light(k);
    firstKick(k);
    askToPlay(k);
    const seen = new Set<number>();
    for (let i = 0; i < 1500 && r.street.monkey; i++) {
      const m = r.street.monkey!, v = r.storyView().street!.game!, cols = MONKEY.rounds[m.round]!.cols;
      seen.add(v.cols);
      expect(v.x0).toBe(cityTile([G.west + (G.wide - cols) / 2, 0]).x);
      expect(v.south).toBe(m.kicker === "fen");
      // Where it will cross, were they to stop where they are heading.
      const [from, to] = m.kicker === "fen" ? [m.fenTo, m.nieceTo] : [m.nieceTo, m.fenTo];
      const hit = crossing(m.kicker, from, to, m.kick, cols)[0]!;
      // A (turn -1) is a square west, D a square east; the engine's columns count east.
      send({ t: "aim", turn: Math.sign(hit - m.rook) });
      r.onTick();
      const P = r.storyView().street!.people, n = r.street.monkey;
      if (n) expect([P[2]!.x, k.rook().pos.x, P[3]!.x]).toEqual([n.fen, n.rook, n.niece].map((c) => r.storyView().street!.game!.x0 + c));
    }
    expect(r.street.monkey).toBeNull();
    expect([...seen]).toEqual([5, 7]);
    expect(r.storyView().street!.ended).toBe("won");
    expect(r.storyView().street!.coin).toBe(true);
    // The script through a first, won game: the rules once at its start, round 2's exchange with Rook's question she does not answer, round 3's line, the win.
    const all = () => k.said.filter((l) => !l.thought && l.text !== STREET_NIGHT3.lit.text).map((l) => `${l.who}: ${l.text}`), ask = () => r.storyView().street!.ask;
    const luck = ["Dounia: That was luck. Fen, tell him that was luck.", "Fen: That was luck, Mister! It didn't look like luck, though."], good = "Fen: Good catch, Mister!";
    const round2 = ["Dounia: Now I bend it.", "Fen: She's bending it, Mister, so you have to bend too.", "Dounia: He doesn't bend, Fen. He watches my foot, not the ball.", "Rook: Which foot?", "Dounia: Ready, Fen?"];
    const start = ["Fen: You go in the middle, Mister, and whatever you do, don't let it touch you.", "Dounia: He catches it, Fen. If he misses one he has to leave."];
    expect(all().filter((w) => !luck.includes(w) && w !== good)).toEqual(["Dounia: Fen. He wants to play.", ...start, ...round2, "Dounia: Go wide, Fen, wider than that. We're using the whole street.", "Dounia: Fine, he can catch. Stop grinning at him, Fen."]);
    expect(all().filter((w) => w === good).length).toBe(1);
    expect(all().filter((w) => luck.includes(w)).length % 2).toBe(0);
    expect(all().join("|")).not.toMatch(/Miss one and we're done/);
    // After a win a tap has her ask, with the three options; "How do I play?" tells the rules, and then the options again.
    k.said.length = 0;
    tapOn(k, "Dounia");
    expect(r.street.monkey).toBeNull();
    expect(all()).toEqual(["Dounia: Are you playing again? Fen wants to know."]);
    expect(ask()!.choices).toEqual(["Let's play again.", "How do I play?"]);
    send({ t: "answer", yes: true, pick: 1 });
    r.onTick();
    expect(all().slice(1)).toEqual(STREET_NIGHT3.how.map((l) => `${l.who}: ${l.text}`));
    expect(all().join(" ")).not.toMatch(/round/i);
    for (let i = 0; i < 600 && !ask(); i++) r.onTick();
    // "Let's play again." after a win: no further line; and round 2 then opens on "Now I bend it." alone.
    k.said.length = 0;
    send({ t: "answer", yes: true, pick: 0 });
    r.onTick();
    expect(r.street.monkey).not.toBeNull();
    for (let i = 0; i < 1500 && r.street.monkey && r.street.monkey.round < 2; i++) {
      const m = r.street.monkey!, cols = MONKEY.rounds[m.round]!.cols;
      const [from, to] = m.kicker === "fen" ? [m.fenTo, m.nieceTo] : [m.nieceTo, m.fenTo];
      send({ t: "aim", turn: Math.sign(crossing(m.kicker, from, to, m.kick, cols)[0]! - m.rook) });
      r.onTick();
    }
    expect(all().filter((w) => !luck.includes(w) && w !== good)).toEqual(["Dounia: Now I bend it.", "Dounia: Go wide, Fen, wider than that. We're using the whole street."]);
  });
});
