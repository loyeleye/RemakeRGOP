import { afterEach, describe, expect, it } from "vitest";
import { HELD2 } from "../src/client/part2.js";
import { Mover, cheb, pt, type Pt } from "../src/engine/board.js";
import { BOT_HARD, botCommand } from "../src/engine/bot.js";
import { shrineById } from "../src/engine/maps.js";
import { OFFSPRING } from "../src/engine/offspring.js";
import { PANELS, panelSeconds } from "../src/engine/panels.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { RUN2 } from "../src/engine/run2.js";
import { BOARD_NOTE, run3Starts } from "../src/engine/run2-scene.js";
import { Run2Room } from "../src/server/run2.js";
import { YARD_BOY, YARD_SOLENNE, yardSteps, yardTile } from "../src/server/run2-scene.js";

type Spot = readonly [number, number];
const board = shrineById(RUN2.shrine).board, c = board.center;
const at = (s: Spot): Pt => pt(c.x + yardTile(s)[0], c.y + yardTile(s)[1]);
const open = (s: Spot) => board.inside(at(s)) && board.passable(at(s), Mover.Walker);
/** A path of spots can be walked a tile a step, through every spot in turn, no step through a wall or across a corner. */
const walks = (path: readonly Spot[]) => {
  const steps = yardSteps(board, path);
  let i = 0;
  for (const s of steps) if (i < path.length && s[0] === yardTile(path[i]!)[0] && s[1] === yardTile(path[i]!)[1]) i++;
  return i === path.length && steps.every((s) => open(s)) && steps.slice(1).every((s, j) => board.canStep(at(steps[j]!), s[0] - steps[j]![0], s[1] - steps[j]![1], Mover.Walker));
};
const I = RUN2.in, Y = RUN2.end.yard;

function open2(seed: number) {
  const room = new Run2Room({ every: () => () => {} }, () => seed);
  const lines: StoryLine[] = [], msgs: ServerMsg[] = [];
  const link = room.connect((m: ServerMsg) => (msgs.push(m), m.t === "say" && lines.push(...m.lines)));
  link.message(JSON.stringify({ t: "hello" }));
  return { room, lines, msgs, link };
}
/** Plays run 2 through to the sixteenth bank with a good player's bot (waiting out the walk in, if it is on). */
function toFull(seed: number) {
  const o = open2(seed);
  let s = seed * 7919 + 13;
  const rand = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let t = 0; !o.room.state.end && t < 1500; t++) {
    const g = o.room.state.game, cmd = botCommand(g, 1, BOT_HARD, rand);
    if (cmd) g.command(1, cmd);
    o.room.onTick();
  }
  expect(o.room.state.end).not.toBeNull();
  return o;
}
const rel = (p: { x: number; y: number }): [number, number] => [p.x - c.x, p.y - c.y];
const set = <T>(o: T, k: keyof T, v: T[keyof T], f: () => void) => {
  const was = o[k];
  o[k] = v;
  try {
    f();
  } finally {
    o[k] = was;
  }
};

describe("Run 2's scenes on its board: the spots against the plan and the board", () => {
  it("the plan's spots (part2-story-spots, board 5) are the dials' spots", () => {
    expect(I.rook).toEqual([1, -11]);
    expect(RUN2.rook).toEqual([0, -4]);
    expect(I.path.slice(1)).toEqual([[1, -9], [0, -5]]);
    expect(Y.over.path).toEqual([[-16, -1], [-12.5, -1], [-9, -1]]);
    // Not the plan's (-6.5, -1) since 2 Dec: it walks on to the brazier and feeds, and the three strike from behind it.
    expect(Y.strike.at).toEqual([-8, -1]);
    expect(Y.feed.at).toEqual([-5.5, -1]);
    expect(Y.lantern.hip).toEqual([-2, -3.4]);
    expect(run3Starts().lantern).toEqual([-12, 7]);
    expect(Y.chase.path).toEqual([[-9, -1], [-11, 3], [-12, 4]]);
    // Her path is the story thread's rework (2 Dec): from the gateway straight down the yard, then to her run 3 start. The boy does not come in with her.
    expect(Y.solenne.path).toEqual([[1, -9], [1, -5], [10, -1]]);
    expect(Y.hide.north.path).toEqual([[-4, -2], [2, -5], [7, -6.5], [10.6, -7.2]]);
    expect(Y.hide.south.path).toEqual([[-5, 1], [0, 4], [6, 4.5], [10.6, 6.4]]);
    expect(Y.hide.north.who.length).toBe(2);
    // Two of the plan's three got out at the gate (the story thread's rework, 2 Dec).
    expect(Y.hide.south.who.length).toBe(1);
    expect(yardTile(Y.hide.north.spots[0]!)).toEqual(yardTile(Y.hide.north.path.at(-1)!));
    expect(yardTile(Y.hide.south.spots[0]!)).toEqual(yardTile(Y.hide.south.path.at(-1)!));
    // Nothing lights the corner where the lantern lies: none of the run's lights comes up within four tiles of it.
    const dark = run3Starts().lantern;
    for (const s of shrineById(RUN2.shrine).spawnField) expect(Math.max(Math.abs(s.x - c.x - dark[0]), Math.abs(s.y - c.y - dark[1]))).toBeGreaterThanOrEqual(4);
    // The two points moved a tile because RUN2_ROWS, as built, has no ground there.
    for (const m of BOARD_NOTE.moved) expect(open(m.plan), `the plan's ${m.plan} is on the board now: put it back`).toBe(false), expect(open(m.now)).toBe(true);
  });

  it("the walk in: every start is on open ground, and the plan's path can be walked from the gate to his place", () => {
    expect(open(I.rook)).toBe(true);
    for (const p of RUN2.people) expect(open(I.crew[p.key]), p.key).toBe(true);
    expect(walks(I.path)).toBe(true);
    expect(walks([I.rook, I.path[1]!, I.path[2]!, RUN2.rook])).toBe(true);
    // And the board's own way there, for him and for each of the crew.
    const way = (a: Spot, b: Spot) => board.walkPath(at(a), at(b)).at(-1);
    expect(way(I.rook, RUN2.rook)).toEqual(at(RUN2.rook));
    for (const p of RUN2.people) expect(way(I.crew[p.key], p.at), p.key).toEqual(at(p.at));
  });

  it("the ending: every spot people stand on is open ground, and every path can be walked", () => {
    for (const s of [Y.rook, Y.lantern.hip, ...Y.strike.spots, ...Y.hide.north.spots, ...Y.hide.south.spots, ...Y.gate.out.spots, ...Y.gate.stay.spots, ...Y.gate.stay.back]) expect(open(s), String(s)).toBe(true);
    for (const s of [...Y.hide.north.path, ...Y.hide.south.path]) expect(open(s), String(s)).toBe(true);
    expect(walks(Y.solenne.path)).toBe(true);
    // The plan's own first point is off this board, so a path from it cannot be walked.
    expect(walks([BOARD_NOTE.moved[0].plan, ...Y.solenne.path])).toBe(false);
    // Run 3's own starts, on run 2's board.
    const R = run3Starts();
    for (const s of [R.rook, R.solenne, R.boy]) expect(open(s), String(s)).toBe(true);
    expect(Y.solenne.path.at(-1)).toEqual([...R.solenne]);
    // The strikers stand at its edge behind it as it feeds, its face to the brazier; the hiding places are on the east side, clear of where it stands.
    for (const s of Y.strike.spots) expect(Y.feed.at[0] - s[0]).toBeGreaterThanOrEqual(OFFSPRING.it.size / 2);
    for (const s of [...Y.hide.north.spots, ...Y.hide.south.spots]) expect(s[0]).toBeGreaterThanOrEqual(10);
  });

  it("nothing of the scene goes near the corner where the lantern lies, but the offspring", () => {
    const L = run3Starts().lantern, far = (s: Spot) => Math.hypot(s[0] - L[0], s[1] - L[1]) > OFFSPRING.lanternDark;
    for (const s of [Y.rook, run3Starts().rook, Y.lantern.hip, ...Y.strike.spots, ...Y.hide.north.path, ...Y.hide.south.path, ...Y.hide.north.spots, ...Y.hide.south.spots, ...yardSteps(board, Y.solenne.path), ...Y.gate.out.spots, ...Y.gate.stay.spots, ...Y.gate.stay.back, ...RUN2.people.map((p) => p.at)]) expect(far(s), String(s)).toBe(true);
    expect(RUN2.end.yard.chase.path.at(-1)![1]).toBeLessThan(L[1]);
  });

  it("the three stills are the ones the card had, each a set of its own with no line", () => {
    expect(PANELS["run2-over"].panels.map((p) => p.slot)).toEqual(["part2-yard-15-v1"]);
    expect(PANELS["run2-hip"].panels.map((p) => p.slot)).toEqual(["part2-yard-17-v1"]);
    expect(PANELS["run2-dark"].panels.map((p) => p.slot)).toEqual(["part2-yard-18-v1"]);
    for (const id of ["run2-over", "run2-hip", "run2-dark"] as const) expect(PANELS[id].panels.some((p) => "line" in p)).toBe(false);
    expect(panelSeconds("run2-over")).toBeCloseTo(Y.stills.over + 2 * Y.stills.fade);
    set(Y.stills, "over", 3, () => expect(panelSeconds("run2-over")).toBeCloseTo(3 + 2 * Y.stills.fade));
  });
});

describe("Run 2, the walk in", () => {
  it("he starts at the gate with no lights out, the crew walk to their places, and on his place the thought plays and the run starts as ever", () => {
    const { room, lines, link } = open2(3);
    const g0 = room.state.game;
    expect(room.state.inn).not.toBeNull();
    expect(g0.wisps.length).toBe(0);
    expect(rel(g0.players.find((p) => p.id === 1)!.pos)).toEqual(I.rook);
    expect(room.storyView().ring).toEqual(at(RUN2.rook));
    expect(room.storyView().run2?.scene?.in).toEqual({});
    // The player walks him.
    link.message(JSON.stringify({ t: "act", action: { kind: "walk", to: at(RUN2.rook) } }));
    let t = 0;
    for (; room.state.inn && t < 80; t++) {
      room.onTick();
      if (room.state.inn) expect(room.state.filled).toBe(0);
    }
    expect(room.state.inn).toBeNull();
    expect(t * 0.6).toBeLessThan(20);
    // His thought, once, the plan's words, with the draft mark, a silent thought bubble over him.
    expect(lines).toEqual([{ who: "Rook", text: "That is a great deal of fire for six people.", player: 1, thought: true, draft: true, quiet: true }]);
    // The run, as it starts with the walk in off: the same lights in the same places, everyone on their marks.
    const g = room.state.game;
    expect(g).not.toBe(g0);
    expect(g.tick).toBe(0);
    expect(g.wisps.length).toBe(RUN2.wisps);
    expect(room.storyView().ring).toBeNull();
    expect(room.storyView().run2?.scene).toBeUndefined();
    set(RUN2, "walkIn", 0, () => {
      const plain = open2(3).room.state.game;
      expect(g.snapshot()).toEqual(plain.snapshot());
    });
    for (const p of RUN2.people) expect(rel(g.players.find((q) => q.name === p.name)!.pos)).toEqual(yardTile(p.at));
  });

  it("the crew are on their marks before the run starts, with no jump", () => {
    const { room, link } = open2(5);
    link.message(JSON.stringify({ t: "act", action: { kind: "walk", to: at(RUN2.rook) }, toggleRun: false }));
    let last = room.state.game.players.map((p) => ({ ...p.pos }));
    while (room.state.inn) {
      last = room.state.game.players.map((p) => ({ ...p.pos }));
      room.onTick();
    }
    const now = room.state.game.players.map((p) => ({ ...p.pos }));
    expect(now).toEqual(last);
  });

  it("never stuck: a player who does nothing is walked to his place, and near it the room takes the last step", () => {
    const { room, lines } = open2(2);
    let t = 0;
    for (; room.state.inn && t < 200; t++) room.onTick();
    expect(room.state.inn).toBeNull();
    expect(t * 0.6).toBeGreaterThan(I.mostSec);
    expect(t * 0.6).toBeLessThan(I.mostSec + 16);
    expect(lines.length).toBe(1);
    // Within `reach` of it, his taps are done with: he is walked onto it.
    const b = open2(2);
    b.link.message(JSON.stringify({ t: "act", action: { kind: "walk", to: at([RUN2.rook[0], RUN2.rook[1] - 1]) } }));
    for (let i = 0; i < 30 && !b.room.state.inn!.locked; i++) b.room.onTick();
    expect(b.room.state.inn!.locked).toBe(true);
    b.link.message(JSON.stringify({ t: "act", action: { kind: "walk", to: at(I.rook) } }));
    for (let i = 0; i < 4; i++) b.room.onTick();
    expect(rel(b.room.state.game.players[0]!.pos)).toEqual(RUN2.rook);
  });

  it("with walkIn 0 the run starts at once, as before, and the ask's card keeps his thought", () => {
    set(RUN2, "walkIn", 0, () => {
      const { room, lines } = open2(3);
      expect(room.state.inn).toBeNull();
      expect(room.state.game.wisps.length).toBe(RUN2.wisps);
      expect(rel(room.state.game.players[0]!.pos)).toEqual(RUN2.rook);
      expect(room.storyView().run2?.scene).toBeUndefined();
      expect(room.storyView().ring).toBeNull();
      expect(lines.length).toBe(0);
      expect(HELD2["1-2c"]!.pictures[0]!.lines!.map((l) => l.text)).toContain(I.thought);
    });
    // On, the card leaves the thought to the board.
    expect(HELD2["1-2c"]!.pictures[0]!.lines!.map((l) => l.text)).not.toContain(I.thought);
    expect(HELD2["1-2c"]!.pictures[0]!.lines!.length).toBe(2);
  });
});

describe("Run 2, its ending on the board", () => {
  afterEach(() => (Y.gate.on = 0));

  it("as it plays (the entrance rework held, gate.on 0): she walks in at the gate with the boy as it goes after the lantern, all five hide, the gate one has the line, and no gate or light pictures", () => {
    const { room, lines } = toFull(4);
    const said = lines.length, stills: string[] = [];
    let seenHer = -1, smashAt = -1, n = 0;
    for (; !room.state.end?.done && n < 500; n++) {
      room.onTick();
      const v = room.storyView(), s = v.run2!.scene!.end!;
      if (v.panels && stills.at(-1) !== v.panels.id) stills.push(v.panels.id);
      if (s.her && seenHer < 0) seenHer = n;
      if (s.smash !== undefined && smashAt < 0) smashAt = n;
      expect(s.gone).toBeUndefined();
    }
    expect(room.state.end?.done).toBe(true);
    expect(stills).toEqual(["run2-over", "run2-hip", "run2-dark"]);
    expect(seenHer).toBeGreaterThan(0);
    expect(seenHer).toBeLessThan(smashAt);
    const T = Y.lines, sheet = [...T.lure, ...T.seen, ...T.round, ...T.fail, ...T.dark, ...T.grab, ...Y.gate.walkIn.line];
    expect(lines.slice(said).map((l) => l.text)).toEqual(sheet.map((l) => l.text));
    const g = room.state.game, who = (key: string) => rel(g.players.find((p) => p.id === room.state.ids[key])!.pos), R = run3Starts(), y = room.state.yard!.state;
    Y.hide.north.who.forEach((key, i) => expect(who(key), key).toEqual(Y.hide.north.spots[i]));
    Y.gate.walkIn.who.forEach((key, i) => expect(who(key), key).toEqual(Y.gate.walkIn.spots[i]));
    expect(rel(g.players[0]!.pos)).toEqual([...R.rook]);
    expect([y.her!.x, y.her!.y]).toEqual([...R.solenne]);
    expect([y.boy!.x, y.boy!.y]).toEqual([...R.boy]);
    expect([y.it!.x, y.it!.y]).toEqual([...R.it]);
  });

  it("the entrance rework (gate.on 1): after the cheer, over the wall, the blows, the lantern thrown, the cart smashed, she comes in at the gate and they hide, and done; in that order, with its eighteen lines", () => {
    Y.gate.on = 1;
    const { room, lines, msgs, link } = toFull(4);
    const g = room.state.game, said = lines.length;
    const beats: string[] = [], stills: string[] = [], stillAt: Record<string, string> = {};
    let near = Infinity, sceneTicks = 0, seenHer = -1, firstHit = -1, smashAt = -1, shoveAt = -1, n = 0;
    const L = run3Starts().lantern;
    // The player's taps do nothing from the sixteenth bank on.
    link.message(JSON.stringify({ t: "act", action: { kind: "walk", to: at([8, -6]) } }));
    for (; !room.state.end?.done && n < 400; n++) {
      const waited = !!room.state.panels;
      room.onTick();
      const v = room.storyView(), s = v.run2!.scene!.end!;
      if (beats.at(-1) !== s.beat) beats.push(s.beat);
      if (v.panels && stills.at(-1) !== v.panels.id) stills.push(v.panels.id), (stillAt[v.panels.id] = s.beat);
      if (!waited && s.beat !== "cheer") sceneTicks++;
      if (s.her && seenHer < 0) seenHer = n;
      if (s.hits && firstHit < 0) {
        firstHit = n;
        // The blows land with the three on their spots at its edge, behind it by the fight's own rule.
        const it = room.state.yard!.state.it!;
        Y.strike.who.forEach((key, i) => {
          const p = g.players.find((q) => q.id === room.state.ids[key])!.pos;
          expect(rel(p), key).toEqual(Y.strike.spots[i]);
          const to = Math.atan2(p.y - c.y - it.y, p.x - c.x - it.x);
          let d = Math.abs(to - it.face) % (2 * Math.PI);
          if (d > Math.PI) d = 2 * Math.PI - d;
          expect((d * 180) / Math.PI, key).toBeGreaterThanOrEqual(OFFSPRING.wound.behind);
        });
        expect([it.x, it.y]).toEqual(Y.feed.at);
      }
      if (s.smash !== undefined && smashAt < 0) {
        smashAt = n;
        const it = room.state.yard!.state.it!;
        expect(it.x).toBeCloseTo(Y.chase.path.at(-1)![0]);
        expect(it.y).toBeCloseTo(Y.chase.path.at(-1)![1]);
        // The lantern is down before it goes after it, and the fire was gone before that.
        expect(s.lantern?.at).toEqual({ x: c.x + L[0], y: c.y + L[1] });
        expect(s.fed).toBeDefined();
        expect(s.her).toBeUndefined();
      }
      if (s.shove !== undefined && shoveAt < 0) shoveAt = n;
      // Nobody carries a lamp near the corner where the lantern lies.
      const people = [...g.players.map((p) => rel(p.pos)), ...(s.her ? [rel(s.her)] : []), ...(s.boy ? [rel(s.boy)] : [])];
      for (const p of people) near = Math.min(near, Math.hypot(p[0] - L[0], p[1] - L[1]));
      // Solenne and the boy are on the board only once they are in.
      const snap = msgs.filter((m) => m.t === "tick").at(-1) as Extract<ServerMsg, { t: "tick" }>;
      const names = snap.snap.players.map((p) => p.name);
      expect(names.includes(YARD_SOLENNE.name)).toBe(!!s.her);
      expect(names.includes(YARD_BOY.name)).toBe(!!s.boy);
      expect(room.view().players.some((p) => p.name === YARD_SOLENNE.name)).toBe(!!s.her);
    }
    expect(room.state.end?.done).toBe(true);
    expect(room.storyView().run2?.end?.done).toBe(true);
    expect(beats).toEqual(["cheer", "over", "feed", "strike", "dark", "lantern", "chase", "solenne", "hold", "done"]);
    // The three stills at their moments: as it lands, as the lantern is taken, as it comes down.
    expect(stills.slice(0, 5)).toEqual(["run2-over", "run2-hip", "run2-dark", "run2-gate", "run2-glove"]);
    expect(stills.slice(5)).toEqual(["run2-hand", "run2-pinned"]);
    expect(stillAt).toMatchObject({ "run2-over": "feed", "run2-hip": "lantern", "run2-dark": "chase", "run2-gate": "solenne", "run2-glove": "solenne" });
    expect(firstHit).toBeGreaterThan(0);
    expect(firstHit).toBeLessThan(smashAt);
    // She is not on the map until the cart has gone and the gate pictures have shown.
    expect(seenHer).toBeGreaterThan(smashAt);
    expect(smashAt).toBeLessThan(shoveAt);
    // Its lines, the story thread's drafts, each once and in the sheet's order; his two thoughts are thoughts. Nothing he was told to do was done.
    const T = Y.lines, sheet = [...T.lure, ...T.seen, ...T.round, ...T.fail, ...T.dark, ...T.grab, ...T.her];
    expect(sheet.length).toBe(18);
    // Hers carry a tag, never her name.
    expect(lines.slice(said).filter((l) => l.player === YARD_SOLENNE.id).map((l) => l.who)).toEqual([Y.solenne.tag, Y.solenne.tag]);
    expect(lines.some((l) => l.who === YARD_SOLENNE.name)).toBe(false);
    expect(lines.slice(said).map((l) => l.text)).toEqual(sheet.map((l) => l.text));
    expect(lines.slice(said).every((l) => l.draft)).toBe(true);
    expect(lines.slice(said).filter((l) => l.thought).map((l) => l.text)).toEqual(["I lit that fire for them.", "It has not seen me yet."]);
    // Where everyone ends: run 3's own starts, the crew behind the east carts, the lantern where runs 3 and 4 have it.
    const R = run3Starts(), y = room.state.yard!.state, who = (key: string) => rel(g.players.find((p) => p.id === room.state.ids[key])!.pos);
    expect(rel(g.players[0]!.pos)).toEqual([...R.rook]);
    expect([y.her!.x, y.her!.y]).toEqual([...R.solenne]);
    expect([y.boy!.x, y.boy!.y]).toEqual([...R.boy]);
    expect([y.it!.x, y.it!.y]).toEqual([...R.it]);
    expect(Math.cos(y.it!.face)).toBeCloseTo(1);
    expect(y.lantern).toEqual({ at: [-12, 7] });
    Y.hide.north.who.forEach((key, i) => expect(who(key), key).toEqual(Y.hide.north.spots[i]));
    Y.hide.south.who.forEach((key, i) => expect(who(key), key).toEqual(Y.hide.south.spots[i]));
    // The cook and the lamp hand got out at the gate, and are off the map.
    expect(room.storyView().run2!.scene!.end!.gone).toEqual(Y.gate.out.who.map((key) => room.state.ids[key]));
    Y.gate.out.who.forEach((key, i) => expect(who(key), key).toEqual(Y.gate.out.spots[i]));
    expect(near).toBeGreaterThan(OFFSPRING.lanternDark);
    // Its length: the scene's own ticks and the three stills.
    const secs = sceneTicks * 0.6 + panelSeconds("run2-over") + panelSeconds("run2-hip") + panelSeconds("run2-dark") + panelSeconds("run2-gate") + panelSeconds("run2-glove") + panelSeconds("run2-hand") + panelSeconds("run2-pinned");
    // The action is about 30 seconds; the fifteen lines hold it while each is read.
    expect(secs).toBeLessThan(50 + 18 * 6);
    expect(secs).toBeGreaterThan(15);
  });

  it("the stills wait for the page, and go on by themselves if it never answers", () => {
    const { room, link } = toFull(2);
    let n = 0;
    for (; !room.state.panels && n < 100; n++) room.onTick();
    const p = room.state.panels!, tick = room.state.game.tick;
    expect(p.id).toBe("run2-over");
    room.onTick();
    room.onTick();
    expect(room.state.game.tick).toBe(tick);
    // The wrong answer is not taken; the right one lets it go on.
    link.message(JSON.stringify({ t: "panels", done: p.n + 5 }));
    expect(room.state.panels).not.toBeNull();
    link.message(JSON.stringify({ t: "panels", done: p.n }));
    expect(room.state.panels).toBeNull();
    room.onTick();
    expect(room.state.game.tick).toBe(tick + 1);
    for (n = 0; !room.state.end?.done && n < 400; n++) room.onTick();
    expect(room.state.end?.done).toBe(true);
  });

  it("wherever the run leaves them, it still plays out and ends on run 3's starts", () => {
    for (const seed of [1, 6]) {
      const { room } = toFull(seed);
      let n = 0;
      for (; !room.state.end?.done && n < 400; n++) room.onTick();
      expect(room.state.end?.done, `seed ${seed}`).toBe(true);
      const R = run3Starts(), y = room.state.yard!.state;
      expect(rel(room.state.game.players[0]!.pos)).toEqual([...R.rook]);
      expect([y.it!.x, y.it!.y]).toEqual([...R.it]);
      expect(y.smash).toBeGreaterThan(0);
    }
  });

  it("with lunge.on 0 it only turns for her light, and the scene still ends", () => {
    set(Y.lunge, "on", 0, () => {
      const { room } = toFull(4);
      for (let n = 0; !room.state.end?.done && n < 400; n++) room.onTick();
      const y = room.state.yard!.state;
      expect(room.state.end?.done).toBe(true);
      expect(y.shove).toBe(-1);
      expect(y.it!.x).toBeCloseTo(Y.chase.path.at(-1)![0]);
      expect(Math.cos(y.it!.face)).toBeGreaterThan(0.9);
    });
  });

  it("with end.scene 0 run 2 ends on the cheer as before, and the card after it keeps its three stills", () => {
    set(RUN2.end, "scene", 0, () => {
      const { room } = toFull(4);
      const at0 = room.state.end!.at, g = room.state.game, where = g.players.map((p) => ({ ...p.pos }));
      for (let i = 0; i < 40 && !room.state.end?.done; i++) {
        room.onTick();
        expect(room.storyView().panels).toBeUndefined();
        expect(room.storyView().run2?.scene).toBeUndefined();
      }
      expect(room.state.end?.done).toBe(true);
      expect(room.state.yard).toBeNull();
      expect((g.tick - at0) * 0.6).toBeGreaterThanOrEqual(RUN2.end.cheerSec);
      expect((g.tick - at0) * 0.6).toBeLessThan(RUN2.end.cheerSec + 1.3);
      // Everyone stops where they are.
      expect(g.players.map((p) => ({ ...p.pos }))).toEqual(where);
      expect(HELD2["2-3"]!.pictures.map((p) => p.slot)).toEqual(["part2-yard-15-v1", "part2-yard-17-v1", "part2-yard-18-v1"]);
    });
    // On, the card has none of the three left (the page goes straight on to the next piece).
    expect(HELD2["2-3"]!.pictures).toEqual([]);
    // The old cage ending keeps the card's stills too.
    set(RUN2.end, "cage", 1, () => expect(HELD2["2-3"]!.pictures.length).toBe(3));
  });
});
