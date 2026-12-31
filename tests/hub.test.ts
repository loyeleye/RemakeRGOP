import { describe, expect, it } from "vitest";
import { HUB, HUB_OPENER, HUB_QS, HUB_SCENE, HUB_WORK, hubList, hubRows, hubTile } from "../src/engine/hub.js";
import { HubRoom, type HubOpts } from "../src/server/hub.js";
import type { Visit } from "../src/engine/hub.js";

type Said = { who: string; text: string; draft?: boolean; talk?: boolean };
function open(visit: Visit, opts: HubOpts = {}) {
  const said: Said[] = [];
  const r = new HubRoom(visit, opts, { every: () => () => {} }, () => 1);
  const c = r.connect((m) => {
    if (m.t === "say") said.push(...m.lines);
  });
  c.message(JSON.stringify({ t: "hello" }));
  const send = (m: object) => c.message(JSON.stringify(m));
  const run = (until: () => boolean, most = 3000) => {
    for (let i = 0; i < most && !until(); i++) r.onTick();
    expect(until()).toBe(true);
  };
  const at = (id: number) => r.state.game.players.find((p) => p.id === id)!.pos;
  /** Tap the Fixer, and wait for the list. */
  const toFixer = () => (send({ t: "act", action: { kind: "walk", to: at(r.state.ids.fixer) } }), run(() => r.state.listOpen));
  const pick = (ask: string) => {
    const i = r.storyView().hub!.ask!.choices.indexOf(ask);
    expect(i).toBeGreaterThanOrEqual(0);
    send({ t: "answer", yes: true, pick: i });
  };
  return { r, said, send, run, at, toFixer, pick };
}

describe("Part 2, the hub", () => {
  it("the board: the maps thread's room and yard, every spot on open floor", () => {
    const rows = hubRows();
    expect(rows.length).toBe(26);
    expect(rows.every((r) => r.length === 18)).toBe(true);
    for (const [name, at] of Object.entries(HUB.spots)) {
      if (name === "backWindow") continue;
      const t = hubTile(at);
      expect(rows[t.y]![t.x], name).toBe(".");
    }
  });

  it("the Fixer's lines are whole: none split, and Ladi's kept ones word for word", () => {
    for (const q of HUB_QS) expect(q.answer.length, q.id).toBe(1);
    expect(HUB_OPENER[2]![2]!.text).toBe("If it ever sends for a man, I expect I would hear of it before he did.");
    expect(HUB_QS.find((q) => q.id === "children")!.answer[0]!.text).toBe("Some of them were, yes. Some of those children were taken in by folks here, and the others didn't have such a lucky fate, I'm sorry to say.");
    expect(HUB_SCENE.price.text).toBe("How much?");
    expect(HUB_SCENE.later.text).toBe("I'll be back later.");
    // The agreed lines carry no draft mark; the first night's and the last night's all do.
    expect(HUB_QS.filter((q) => q.answer.some((l) => l.draft)).map((q) => q.id)).toEqual(["way", "other"]);
    expect(HUB_QS.find((q) => q.id === "skiff")!.answer[0]!.text).toBe("Well, we don't have those down here... You would need a lot of light to hold up a skiff and any light that bright would be sure to bring trouble.");
    expect([...HUB_QS.filter((q) => q.id !== "way" && q.id !== "other").flatMap((q) => q.answer), ...Object.values(HUB_OPENER).flat(), ...Object.values(HUB_WORK).flatMap((w) => w.lines)].some((l) => l.draft)).toBe(false);
    expect(Object.values(HUB_SCENE).every((l) => l.draft)).toBe(true);
  });

  it("the list's rules: a follow-up only after its question, asked rows drop, unasked rows carry, the order needs the gate, the shadows only without the sign", () => {
    const o = { gate: true, sign: false }, ids = (v: Visit, asked: string[], oo = o) => hubList(v, asked, oo).map((q) => q.id);
    expect(ids(1, [])).toEqual(["way", "fell", "her", "city"]);
    expect(ids(1, ["way", "other"])).toEqual(["skiff", "fell", "her", "city"]);
    expect(ids(1, ["fell"])).toEqual(["way", "children", "her", "city"]);
    expect(ids(1, ["fell", "children"])).toEqual(["way", "girl", "her", "city"]);
    expect(ids(2, ["way", "other", "skiff", "fell", "children", "girl", "her", "group"])).toEqual(["city", "order", "offspring"]);
    expect(ids(2, [], { gate: false, sign: false })).toEqual(["way", "fell", "her", "city", "offspring"]);
    expect(ids(2, ["offspring"])).toContain("shadows");
    expect(ids(2, ["offspring"], { gate: true, sign: true })).not.toContain("shadows");
    // Never more than seven rows with the work row (nothing asked by the third visit).
    expect(ids(3, []).length + 1).toBeLessThanOrEqual(7);
  });

  it("the first night's film: up after the coin, the room held until the page says it has ended, then the Fixer's offer with her gone", () => {
    const { r, said, send, run, at } = open(1), ids = r.state.ids, X = HUB_SCENE;
    expect(HUB.film).toBe("hand");
    let coin = false;
    run(() => ((coin ||= !!r.storyView().hub!.coin), !!r.storyView().hub!.film));
    // He is paid in the room first.
    expect(coin).toBe(true);
    expect(r.storyView().hub!.film).toBe("hand");
    expect(r.storyView().hub!.coin).toBeUndefined();
    // Nothing is said in the room while it is up, the strip never goes up, and it waits as long as the film runs.
    for (let i = 0; i < 40; i++) r.onTick();
    expect(r.storyView().hub!.film).toBe("hand");
    expect(r.storyView().panels).toBeUndefined();
    expect(said).toEqual([]);
    send({ t: "on" });
    r.onTick();
    expect(r.storyView().hub!.film).toBeUndefined();
    // Where the film leaves them: the Fixer at his counter, Rook where he stood to her, and she has gone.
    expect(r.state.gone).toEqual([ids.her]);
    expect(at(ids.fixer)).toEqual(hubTile(HUB.spots.fixer));
    expect(at(ids.rook)).toEqual(hubTile(HUB.spots.rookFirst));
    run(() => !r.state.held);
    expect(said.map((l) => l.text)).toEqual([X.offer, X.walk].map((l) => l.text));
    expect(r.storyView().hub!.fixer.live).toBe(true);
  });

  it("the first night's film missing: the page says so, and the scene plays in the room with the strip", () => {
    const { r, said, send, run } = open(1), X = HUB_SCENE;
    run(() => !!r.storyView().hub!.film);
    r.onTick();
    send({ t: "on", live: true });
    const strips: string[] = [];
    run(() => {
      const up = r.storyView().panels?.id ?? "";
      if (up && strips[strips.length - 1] !== up) strips.push(up);
      return !r.state.held;
    });
    expect(strips).toEqual(["hub-hand"]);
    expect(said.map((l) => l.text)).toEqual([X.stay, X.later, X.offer, X.walk].map((l) => l.text));
  });

  it("the first night: her hand, the Fixer's ask, she leaves by the street door, his offer, \"I'll walk them.\"; then the list, and \"I'm ready.\" starts the job", () => {
    const H = HUB as { film: "hand" | null }, film = H.film;
    H.film = null;
    try {
      firstNight();
    } finally {
      H.film = film;
    }
  });
  function firstNight() {
    const { r, said, send, run, at, toFixer, pick } = open(1), ids = r.state.ids, X = HUB_SCENE;
    expect(r.storyView().hub!.held).toBe(true);
    // His controls are held through the scene.
    const before = { ...at(ids.rook) };
    send({ t: "act", action: { kind: "walk", to: { x: before.x + 5, y: before.y } } });
    let coin = false;
    const strips: string[] = [];
    let stripAtStay = "", stripAtLater = "x";
    run(() => {
      coin ||= !!r.storyView().hub!.coin;
      const up = r.storyView().panels?.id ?? "";
      if (up && strips[strips.length - 1] !== up) strips.push(up);
      if (said[said.length - 1]?.text === X.stay.text && !stripAtStay) stripAtStay = up;
      if (said[said.length - 1]?.text === X.later.text && stripAtLater === "x") stripAtLater = up;
      return !r.state.held;
    });
    // Her turn from the window is the strip's, up through the Fixer's ask and gone as she answers.
    expect(strips).toEqual(["hub-hand"]);
    expect(stripAtStay).toBe("hub-hand");
    expect(stripAtLater).toBe("");
    // He is paid before anything is said.
    expect(coin).toBe(true);
    expect(said.map((l) => l.text)).toEqual([X.stay, X.later, X.offer, X.walk].map((l) => l.text));
    expect(said.every((l) => l.draft && l.talk)).toBe(true);
    expect(r.state.gone).toEqual([ids.her]);
    expect(at(ids.her)).toEqual(hubTile(HUB.spots.doorEast));
    expect(at(ids.fixer)).toEqual(hubTile(HUB.spots.fixer));
    expect(r.storyView().hub!.fixer.live).toBe(true);
    // At the Fixer: three questions and the work row.
    said.length = 0;
    toFixer();
    // The way up is always asked first; the Fixer's answer to it is a draft.
    expect(said.map((l) => [l.who, l.text.slice(0, 24), !!l.draft])).toEqual([["Rook", "I need to get back up to", false], ["The Fixer", "The only one I know of i", true]]);
    said.length = 0;
    expect(r.storyView().hub!.ask).toEqual({ text: "Ask the Fixer", choices: ["Is there another way besides the lift? Is this the only one?", "Have others fallen out of the sky?", "Who is she?", "What is this city?", "I'm ready."], no: "Not now" });
    pick("Have others fallen out of the sky?");
    expect(r.state.held).toBe(true);
    run(() => r.state.listOpen);
    expect(said.map((l) => [l.who, l.text, !!l.draft])).toEqual([["Rook", "Have others fallen out of the sky?", false], ["The Fixer", "There have been several over the years, though most of them don't make the drop, I'm afraid.", false]]);
    expect(r.storyView().hub!.ask!.choices).toEqual(["Is there another way besides the lift? Is this the only one?", "Were any of them children?", "Who is she?", "What is this city?", "I'm ready."]);
    // The page says the box is empty: the list comes back without the long wait.
    pick("Who is she?");
    r.onTick(), r.onTick();
    send({ t: "on" });
    r.onTick();
    r.onTick();
    expect(r.state.listOpen).toBe(true);
    // "Not now" shuts it until he walks off and comes back, or taps the Fixer again.
    send({ t: "answer", yes: false });
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.state.listOpen).toBe(false);
    toFixer();
    pick("I'm ready.");
    run(() => r.state.done);
    expect(r.storyView().hub!.done).toBe(true);
    expect(r.state.asked).toEqual(["way", "fell", "her"]);
  }

  it("the second visit: the gate exchange is asked before the list; unasked rows carried; \"Is there more work?\" and the bargain start the job", () => {
    const { r, said, run, toFixer, pick, send } = open(2, { asked: ["way", "fell", "her"], gate: true, sign: true });
    expect(r.storyView().hub!.held).toBeUndefined();
    expect(r.state.gone).toEqual([]);
    send({ t: "act", action: { kind: "walk", to: r.state.game.players.find((p) => p.id === r.state.ids.fixer)!.pos } });
    run(() => said.length > 0);
    run(() => r.state.listOpen);
    expect(said.map((l) => l.text)).toEqual(HUB_OPENER[2]!.map((l) => l.text));
    expect(r.storyView().hub!.ask!.choices).toEqual(["Is there another way besides the lift? Is this the only one?", "Were any of them children?", "The crew said she did something to another group.", "What is this city?", "What is the order?", "What are the offspring?", "Is there more work?"]);
    pick("What are the offspring?");
    run(() => r.state.listOpen);
    // He found the sign: no row for the shadows.
    expect(r.storyView().hub!.ask!.choices).not.toContain("What are the shadows?");
    said.length = 0;
    toFixer();
    pick("Is there more work?");
    run(() => r.state.done);
    expect(said.map((l) => [l.who, l.text])).toEqual([["Rook", "Is there more work?"], ...HUB_WORK[2].lines.map((l) => [l.who, l.text])]);
  });

  it("the third visit opens with \"She said later. She hasn't come.\"", () => {
    const { r, said, toFixer, pick, run } = open(3, { asked: HUB_QS.map((q) => q.id) });
    toFixer();
    expect(said.map((l) => l.text)).toEqual(HUB_OPENER[3]!.map((l) => l.text));
    expect(r.storyView().hub!.ask!.choices).toEqual(["Is there more work?"]);
    pick("Is there more work?");
    run(() => r.state.done);
    // Rook takes it, and then the Fixer says what the job is (the story thread's, agreed by Ladi 5 Dec, for Ladi's "It's hard to tell what the objective is of run 9").
    expect(said[said.length - 2]!.text).toBe("I'll take it.");
    expect(said[said.length - 1]!).toMatchObject({ who: "The Fixer" });
    expect(said[said.length - 1]!.draft).toBeFalsy();
    expect(said[said.length - 1]!.text).toMatch(/brazier in the yard has gone cold.*before then/);
  });

  it("the last night: the room empties by the street door, she comes in, the Fixer's news, \"How much?\", and it ends with no list", () => {
    const { r, said, run, send } = open(4), ids = r.state.ids, X = HUB_SCENE;
    // The room is full when the bell goes: only she is out of it.
    expect(r.state.gone).toEqual([ids.her]);
    let most = 0, list = false, stacked = false;
    for (let i = 0; i < 3000 && !r.state.done; i++) {
      send({ t: "act", action: { kind: "walk", to: { x: 8, y: 16 } } });
      r.onTick();
      most = Math.max(most, HUB.crowd.length + 1 - r.state.gone.length);
      // Nobody in the room is ever drawn on another's tile (Ladi, 5 Dec: Hob was on Zohra).
      const seen = r.state.game.players.filter((p) => !r.state.gone.includes(p.id)).map((p) => `${p.pos.x},${p.pos.y}`);
      stacked ||= new Set(seen).size !== seen.length;
      list ||= !!r.storyView().hub!.ask;
    }
    expect(r.state.done).toBe(true);
    expect(list).toBe(false);
    expect(stacked).toBe(false);
    expect(most).toBeGreaterThanOrEqual(2);
    expect(said.map((l) => l.text)).toEqual([X.bell, X.handAgain, X.news, X.price].map((l) => l.text));
    // Three people left: the crowd is out, she is in.
    expect(r.state.gone.sort()).toEqual(HUB.crowd.map((_, i) => ids.crowd + i));
    expect(run).toBeTypeOf("function");
  });
});
