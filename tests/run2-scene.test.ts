import { afterEach, describe, expect, it } from "vitest";
import { HELD2 } from "../src/client/part2.js";
import { Mover, cheb, pt, type Pt } from "../src/engine/board.js";
import { BOT_HARD, botCommand } from "../src/engine/bot.js";
import { FILMS, type FilmLine } from "../src/engine/film.js";
import { shrineById } from "../src/engine/maps.js";
import { OFFSPRING } from "../src/engine/offspring.js";
import { PANELS, panelSeconds } from "../src/engine/panels.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { RUN2 } from "../src/engine/run2.js";
import { BOARD_NOTE, run3Starts } from "../src/engine/run2-scene.js";
import { VOICE_SECONDS } from "../src/engine/voice-durations.js";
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
    expect(Y.gate.walkIn.path.slice(1)).toEqual([[1, -9], [6, -5], [10, -1]]);
    expect(Y.gate.walkIn.boyPath.at(-1)).toEqual([12, 0]);
    // The prototypes: from the gateway straight at it in the south-west corner, over the lantern.
    expect(Y.gate.path[0]).toEqual([1, -9]);
    expect(Y.gate.path).toContainEqual([-12, 7]);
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
    for (const s of [Y.rook, Y.lantern.hip, ...Y.strike.spots, ...Y.hide.north.spots, ...Y.hide.south.spots, ...Y.gate.out.spots, ...Y.gate.stay.spots, ...Y.gate.stay.lane, ...Y.gate.walkIn.spots]) expect(open(s), String(s)).toBe(true);
    for (const s of [...Y.hide.north.path, ...Y.hide.south.path]) expect(open(s), String(s)).toBe(true);
    expect(walks(Y.gate.walkIn.path)).toBe(true);
    expect(walks(Y.gate.walkIn.boyPath)).toBe(true);
    // The plan's own first point is off this board, so a path from it cannot be walked.
    expect(walks([BOARD_NOTE.moved[0].plan, ...Y.gate.walkIn.path.slice(1)])).toBe(false);
    // Run 3's own starts, on run 2's board.
    const R = run3Starts();
    for (const s of [R.rook, R.solenne, R.boy]) expect(open(s), String(s)).toBe(true);
    expect(Y.gate.walkIn.path.at(-1)).toEqual([...R.solenne]);
    expect(Y.gate.walkIn.boyPath.at(-1)).toEqual([...R.boy]);
    // The strikers stand at its edge behind it as it feeds, its face to the brazier; the hiding places are on the east side, clear of where it stands.
    for (const s of Y.strike.spots) expect(Y.feed.at[0] - s[0]).toBeGreaterThanOrEqual(OFFSPRING.it.size / 2);
    for (const s of [...Y.hide.north.spots, ...Y.hide.south.spots]) expect(s[0]).toBeGreaterThanOrEqual(10);
  });

  it("nothing of the scene goes near the corner where the lantern lies, but the offspring", () => {
    const L = run3Starts().lantern, far = (s: Spot) => Math.hypot(s[0] - L[0], s[1] - L[1]) > OFFSPRING.lanternDark;
    for (const s of [Y.rook, run3Starts().rook, Y.lantern.hip, ...Y.strike.spots, ...Y.hide.north.path, ...Y.hide.south.path, ...Y.hide.north.spots, ...Y.hide.south.spots, ...yardSteps(board, Y.gate.walkIn.path), ...yardSteps(board, Y.gate.walkIn.boyPath), ...Y.gate.out.spots, ...Y.gate.stay.spots, ...Y.gate.stay.lane, ...RUN2.people.map((p) => p.at)]) expect(far(s), String(s)).toBe(true);
    expect(RUN2.end.yard.chase.path.at(-1)![1]).toBeLessThan(L[1]);
  });

  it("the three stills are the ones the card had, each a set of its own with no line", () => {
    expect(PANELS["run2-over"].panels.map((p) => p.slot)).toEqual(["part2-yard-15-v4"]);
    expect(PANELS["run2-hip"].panels.map((p) => p.slot)).toEqual(["part2-yard-17-v1"]);
    expect(PANELS["run2-dark"].panels.map((p) => p.slot)).toEqual(["part2-yard-18-v2"]);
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
  afterEach(() => (Y.gate.on = 1));

  it("as it plays (the entrance rework held, gate.on 0): she walks in at the gate with the boy as it goes after the lantern, all five hide, the gate one has the line, and no gate or light pictures", () => {
    Y.gate.on = 0;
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

  for (const [v, name, cards] of [
    [5, "Two fingers", ["run2-miss", "run2-fingers"]],
    [1, "The walk", ["run2-stop", "run2-walk"]],
    [3, "The footbridge", ["run2-down", "run2-bridge"]],
    [2, "Out of reach", ["run2-thehand", "run2-under"]],
  ] as const)
    it(`entrance prototype ${v}, ${name}: the gate pictures, she walks at it a tile a tick and over the lantern, one whispered line, its two cards, the last picture, and run 3's starts`, () => {
      Y.gate.on = v;
      const { room, lines } = toFull(4);
      const g = room.state.game, said = lines.length, stills: string[] = [], L = run3Starts().lantern;
      let smashAt = -1, seenHer = -1, n = 0, over = false, maxLight = 0, poses = new Set<string>(), furrows = 0;
      let prev: { x: number; y: number } | null = null, walking = true, atLantern: string[] = [], looked = 0;
      const hand = { white: 0, lids: 0, down: 0, span: 0 }, R3 = run3Starts();
      let saidAtHip = -1, lit: boolean[] = [], fastest = 0, cornered = 99, blastAt = -1, thrown = 0, facedIt = false;
      for (; !room.state.end?.done && n < 600; n++) {
        const waited = !!room.state.panels;
        room.onTick();
        const vw = room.storyView(), s = vw.run2!.scene!.end!;
        if (vw.panels && stills.at(-1) !== vw.panels.id) stills.push(vw.panels.id);
        if (vw.panels?.id === "run2-hip" && saidAtHip < 0) saidAtHip = lines.length - said;
        // It drinks the fire through the crew's blows, and not once the fire is gone.
        if (s.beat === "strike") expect(s.drink).toBe(true);
        if (s.fed !== undefined || s.beat === "over") expect(s.drink).toBeUndefined();
        // The over-the-wall picture shows while it is still past the wall, before it jumps.
        if (vw.panels?.id === "run2-over") expect(s.it!.leap).toBeUndefined(), expect(rel(s.it!)).toEqual(Y.over.path[0]);
        if (s.boy && lit.at(-1) !== (s.boy.lit !== false)) lit.push(s.boy.lit !== false);
        if (s.smash !== undefined && smashAt < 0) smashAt = n;
        if (s.her && seenHer < 0) seenHer = n;
        if (s.pose) poses.add(s.pose);
        furrows = Math.max(furrows, s.furrows?.length ?? 0);
        if (s.her) {
          const at = rel(s.her);
          if (at[0] === L[0] && at[1] === L[1] && !over) (over = true), (atLantern = [...stills]);
          expect(s.her.fig).toBe(true);
          if (s.her.look && walking) looked++, expect(over, "her head is forward again by the lantern").toBe(false);
          // Her pace never changes: a tile a tick on every tick the scene runs, until the last picture.
          if (stills.includes("run2-her")) walking = false;
          if (walking) maxLight = Math.max(maxLight, s.her.light);
          if (walking && prev && !waited && !vw.panels) expect(Math.max(Math.abs(s.her.x - prev.x), Math.abs(s.her.y - prev.y)), `tick ${n}`).toBeLessThanOrEqual(1);
          // After the last picture (The walk): she runs, never more than her run pace; it lands on the boy; her light throws it back; she ends looking at it.
          if (!walking && prev && !waited && !vw.panels) fastest = Math.max(fastest, Math.abs(s.her.x - prev.x), Math.abs(s.her.y - prev.y));
          if (!walking && s.it && !s.it.leap && s.boy && blastAt < 0) cornered = Math.min(cornered, Math.hypot(s.it.x - s.boy.x, s.it.y - s.boy.y));
          if (v === 1 && !walking && s.shove !== undefined && blastAt < 0) (blastAt = n), expect(s.bar).toBeDefined(), expect(rel(s.her)).toEqual(Y.gate.path.at(-1)), expect(s.her.look).toBeDefined(), expect(s.her.light).toBe(OFFSPRING.her.full);
          if (blastAt >= 0 && s.it && s.boy) thrown = Math.max(thrown, Math.hypot(s.it.x - s.boy.x, s.it.y - s.boy.y));
          if (blastAt >= 0 && s.her.look) facedIt = true;
          // The hand-off: white, then his eyes open with him down, and never both at once.
          if (s.white !== undefined) hand.white++, expect(s.lids).toBeUndefined();
          if (s.lids !== undefined && !hand.lids++) expect(s.thrown, "down as his eyes open").toBeDefined(), expect(rel(s.her)).toEqual(R3.solenne), expect(s.eye.span).toBe(Y.gate.after.white.rookSpan);
          if (s.thrown) hand.down++;
          if (s.lids !== undefined && s.eye.follow) hand.span = s.eye.span;
          prev = { x: s.her.x, y: s.her.y };
        }
      }
      expect(room.state.end?.done).toBe(true);
      expect(seenHer).toBeGreaterThan(smashAt);
      expect(over).toBe(true);
      expect(stills.slice(0, 4)).toEqual(["run2-over", "run2-hip", "run2-dark", "run2-gate"]);
      for (const c of cards) expect(stills, c).toContain(c);
      // Its two cards come before she is over the lantern; the map shows the glove and the eye, so those cards are not used.
      for (const c of cards) expect(atLantern, c).toContain(c);
      expect(stills).not.toContain("run2-glove");
      expect(stills).not.toContain("run2-eye");
      // She is drawn, and her head is turned to the boy for a good part of the walk.
      expect(looked).toBeGreaterThan(3);
      // Out of reach: the pot and the wheel beside her line, both broken by the end; no other version has them.
      const props = room.storyView().run2!.scene!.end!.props ?? [];
      expect(props.map((q) => [q.kind, q.broken])).toEqual(v === 2 ? [["pot", true], ["wheel", true]] : []);
      // The walk has four more pictures after it: his hood on the hook, it over him, her bar of light, and the closing one before run 3.
      expect(v === 1 ? stills.slice(-4) : stills.slice(-1)).toEqual(v === 1 ? ["run2-her", "run2-hood", "run2-leap", "run2-close"] : ["run2-her"]);
      expect(stills.filter((x) => x === "run2-her").length).toBe(1);
      expect(stills).toContain("run2-rook");
      // One line in it: Outrider's whisper, a draft. The gate one's old line is not said.
      const T = Y.lines, sheet = [...T.lure, ...T.seen, ...T.round, ...T.fail, ...T.dark, ...T.grab, Y.gate.whisper, ...(v === 1 ? [...T.hood, ...T.help] : [])];
      expect(lines.slice(said).map((l) => l.text)).toEqual(sheet.map((l) => l.text));
      // The walk ends on his ruled thought (no draft mark); the others end on a draft.
      expect(lines.at(-1)!.draft).toBe(v === 1 ? undefined : true);
      if (v === 1) expect(lines.at(-1)).toMatchObject({ text: T.help[0]!.text, thought: true });
      expect(lines.find((l) => l.text === Y.gate.whisper.text)!.draft).toBe(true);
      // What each does to it.
      expect([...poses]).toEqual(v === 5 ? ["curl"] : v === 3 ? ["flat"] : []);
      if (v === 1) expect(furrows).toBeGreaterThan(2), expect(furrows).toBeLessThanOrEqual(Y.gate.one.furrows + Y.gate.after.knockTicks);
      else expect(furrows).toBe(0);
      expect(maxLight).toBe(v === 5 ? Y.gate.five.light : v === 2 ? Y.gate.two.ring : OFFSPRING.her.full);
      // The picture of the lantern in his hand comes before his words about it.
      expect(saidAtHip).toBe(sheet.indexOf(T.grab[0]!));
      // The walk: the boy's hood is up, comes off by the wagons, and he has it up again; she walks on at her pace, looking at nothing, and it goes round her light.
      expect(lit).toEqual(v === 1 ? [false, true] : [true]);
      if (v === 1) {
        expect(hand.white).toBeGreaterThanOrEqual(1);
        expect(hand.lids).toBeGreaterThan(0);
        expect(hand.down).toBeGreaterThanOrEqual(Y.gate.after.white.down - 1);
        expect(hand.span).toBe(Y.gate.after.white.wideSpan);
        expect(cornered).toBeLessThan(4);
        expect(blastAt).toBeGreaterThan(0);
        expect(thrown).toBeGreaterThan(cornered + 2);
        expect(facedIt).toBe(true);
      }
      // Where everyone ends: run 3's own starts; two hid north and one south; the cook and the lamp hand are off the map.
      const R = run3Starts(), y = room.state.yard!.state, who = (key: string) => rel(g.players.find((p) => p.id === room.state.ids[key])!.pos);
      expect(rel(g.players[0]!.pos)).toEqual([...R.rook]);
      expect([y.her!.x, y.her!.y]).toEqual([...R.solenne]);
      expect([y.boy!.x, y.boy!.y]).toEqual([...R.boy]);
      expect([y.it!.x, y.it!.y]).toEqual([...R.it]);
      expect(y.lantern).toEqual({ at: [-12, 7] });
      // The cook and the lamp hand ran out through the gate to the board's north edge. In The walk the other three slipped out after them, so
      // the yard ends with Rook, her, the boy and it, as run 3 has it; in the other versions those three hid behind the east carts.
      Y.gate.out.who.forEach((key, i) => expect(who(key), key).toEqual(Y.gate.out.spots[i]));
      if (v === 1) {
        Y.gate.stay.who.forEach((key, i) => expect(who(key), key).toEqual(Y.gate.slip.spots[i]));
        expect([...room.storyView().run2!.scene!.end!.gone!].sort()).toEqual([...Y.gate.out.who, ...Y.gate.stay.who].map((key) => room.state.ids[key]!).sort());
      } else {
        Y.hide.north.who.forEach((key, i) => expect(who(key), key).toEqual(Y.hide.north.spots[i]));
        Y.hide.south.who.forEach((key, i) => expect(who(key), key).toEqual(Y.hide.south.spots[i]));
        expect(room.storyView().run2!.scene!.end!.gone).toEqual(Y.gate.out.who.map((key) => room.state.ids[key]));
      }
      expect(room.storyView().run2!.scene!.end!.pose).toBeUndefined();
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
      // The old walk-in, where it ends at the end of its chase.
      Y.gate.on = 0;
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
      expect(HELD2["2-3"]!.pictures.map((p) => p.slot)).toEqual(["part2-yard-15-v4", "part2-yard-17-v1", "part2-yard-18-v2"]);
    });
    // On, the card has none of the three left (the page goes straight on to the next piece).
    expect(HELD2["2-3"]!.pictures).toEqual([]);
    // The old cage ending keeps the card's stills too.
    set(RUN2.end, "cage", 1, () => expect(HELD2["2-3"]!.pictures.length).toBe(3));
  });
});

describe("Run 2, the shapes and the boy (Ladi, 7 Dec)", () => {
  it("nightshades stand past the play ground from the walk in and leave after Outrider's hooks line, before it shows; the boy is by the wagons with his hood up all through", () => {
    const o = open2(3), boyAt = [...run3Starts().boy];
    const boy = () => o.msgs.filter((m): m is Extract<ServerMsg, { t: "tick" }> => m.t === "tick").at(-1)!.snap.players.find((p) => p.name === "The boy");
    // The walk in: they are there, well outside the band the lights appear in; so is he.
    const v0 = o.room.run2View();
    expect(v0.shades).toHaveLength(RUN2.shades.spots.length);
    for (const [x, y] of RUN2.shades.spots) expect(Math.hypot(x, y)).toBeGreaterThan(RUN2.band[1] + 1);
    expect(v0.shadesGo).toBeUndefined();
    expect(rel(boy()!)).toEqual(boyAt);
    // The run, to the sixteenth bank: still there.
    const f = toFull(3);
    expect(f.room.run2View().shadesGo).toBeUndefined();
    const boyF = () => f.msgs.filter((m): m is Extract<ServerMsg, { t: "tick" }> => m.t === "tick").at(-1)!.snap.players.filter((p) => p.name === "The boy");
    expect(boyF()).toHaveLength(1);
    expect(rel(boyF()[0]!)).toEqual(boyAt);
    // The ending: they go a little after the hooks line starts, and before the offspring shows; he has not moved, and there is one of him.
    let said = -1, go = -1, shown = -1;
    for (let n = 0; n < 200 && shown < 0; n++) {
      f.room.onTick();
      const tick = f.room.state.game.tick;
      if (said < 0 && f.lines.some((l) => l.text === Y.lines.lure[3]!.text)) said = tick;
      if (go < 0 && f.room.run2View().shadesGo !== undefined) go = f.room.run2View().shadesGo!;
      if (f.room.state.yard?.state.it) shown = tick;
      if (shown < 0) (expect(boyF()).toHaveLength(1), expect(rel(boyF()[0]!)).toEqual(boyAt));
    }
    expect(said).toBeGreaterThan(0);
    expect(go).toBeGreaterThan(said);
    expect(shown).toBeGreaterThan(0);
    expect(go).toBeLessThanOrEqual(shown);
  });
});

describe("Run 2's ending as a film (engine/film.ts \"yard\")", () => {
  const L: FilmLine[] = FILMS.yard.lines;
  const end = (room: Run2Room) => room.storyView().run2!.scene!.end!;
  /** Run 2 filled, with the page able to show films, up to the film (or to the end, if none comes). */
  function toFilm(seed: number) {
    const o = toFull(seed);
    o.room.film = true;
    for (let i = 0; i < 200 && !end(o.room).film; i++) o.room.onTick();
    return o;
  }

  it("comes up after Rook's thought that the shadows have gone, and the board waits behind it", () => {
    const o = toFilm(4);
    expect(end(o.room).film).toBe("yard");
    expect(o.lines.at(-1)!.text).toBe(Y.lines.lure.at(-1)!.text);
    const said = o.lines.length;
    for (let i = 0; i < 300; i++) o.room.onTick();
    expect(end(o.room).film).toBe("yard");
    expect(end(o.room).it).toBeUndefined();
    expect(o.lines.length).toBe(said);
  });

  it("then goes on from the white: his eyes open on run 3's places, none of the film's lines or stills again, and no crew", () => {
    const o = toFilm(4), said = o.lines.length, stills: string[] = [];
    o.link.message(JSON.stringify({ t: "on" }));
    expect(end(o.room).film).toBeUndefined();
    const opening = { lids: end(o.room).lids !== undefined, its: rel(end(o.room).her!).join() === run3Starts().solenne.join() };
    let white = -1, lids = -1, n = 0, held = 0;
    for (; !o.room.state.end?.done && n < 100; n++) {
      o.room.onTick();
      const v = o.room.storyView(), s = v.run2!.scene!.end!;
      // Solenne holds it off: the room waits for the clip, with his thought still to come.
      if (s.film) {
        expect(s.film).toBe("holds");
        for (let i = 0; i < 50; i++) o.room.onTick();
        expect(end(o.room).film).toBe("holds");
        expect(o.lines.length).toBe(said);
        held++;
        o.link.message(JSON.stringify({ t: "on" }));
        expect(end(o.room).film).toBeUndefined();
      }
      if (v.panels && stills.at(-1) !== v.panels.id) stills.push(v.panels.id);
      if (s.white !== undefined && white < 0) white = n;
      if (s.lids !== undefined && lids < 0) lids = n;
    }
    expect(o.room.state.end?.done).toBe(true);
    // His eyes open straight from the film's white: the room says so at once, and never puts up a white of its own.
    expect(FILMS.yard.white).toBe(true);
    expect(opening).toEqual({ lids: true, its: true });
    expect(white).toBe(-1);
    expect(lids).toBe(0);
    expect(held).toBe(1);
    expect(stills).toEqual([]);
    expect(o.lines.slice(said).map((l) => l.text)).toEqual(Y.lines.help.map((l) => l.text));
    const s = end(o.room), R3 = run3Starts();
    expect(rel(s.her!)).toEqual(R3.solenne);
    expect(rel(s.boy!)).toEqual(R3.boy);
    expect(s.boy!.lit).toBeUndefined();
    expect(rel(s.lantern!.at!)).toEqual(R3.lantern);
    expect(rel(o.room.state.game.players[0]!.pos)).toEqual(R3.rook);
    expect(s.gone).toHaveLength(RUN2.people.length);
    expect(s.smash).toBeDefined();
    expect(o.room.run2View().filled).toBe(0);
  });

  it("shows the closing picture, then his thought, where the last clip can't be shown", () => {
    const o = toFilm(4), said = o.lines.length, stills: string[] = [];
    o.link.message(JSON.stringify({ t: "on" }));
    for (let n = 0; n < 200 && !o.room.state.end?.done; n++) {
      o.room.onTick();
      if (end(o.room).film) o.link.message(JSON.stringify({ t: "on", live: true }));
      const id = o.room.storyView().panels?.id;
      if (id && stills.at(-1) !== id) stills.push(id), expect(o.lines.length).toBe(said);
    }
    expect(stills).toEqual(["run2-close"]);
    expect(o.lines.slice(said).map((l) => l.text)).toEqual(Y.lines.help.map((l) => l.text));
    expect(o.room.state.end?.done).toBe(true);
  });

  it("where it can't be shown, the scene plays on the board from the same moment", () => {
    const o = toFilm(4);
    o.link.message(JSON.stringify({ t: "on", live: true }));
    let over = false;
    for (let n = 0; n < 600 && !o.room.state.end?.done; n++) {
      o.room.onTick();
      expect(end(o.room).film).toBeUndefined();
      over ||= o.room.storyView().panels?.id === "run2-over";
    }
    expect(over).toBe(true);
    expect(o.room.state.end?.done).toBe(true);
    expect(o.lines.map((l) => l.text)).toEqual(expect.arrayContaining(L.map((l) => l.text)));
  });

  it("captions the scene's lines from its coming on, in order, each up before the next, and all but his thought", () => {
    const T = Y.lines;
    expect(FILMS.yard.sound).toBe(true);
    expect(L.map((l) => l.text)).toEqual([...T.seen.filter((l) => !l.thought), ...T.round, ...T.fail, ...T.dark, ...T.grab, Y.gate.whisper, ...T.hood].map((l) => l.text));
    const sec = (l: FilmLine) => VOICE_SECONDS[`${l.who}|${l.text}`]!;
    // Rook shouts over the end of Outrider's "Have this": both are cut tighter in the clip than the game's own.
    for (let i = 1; i < L.length; i++) if (L[i]!.text !== T.grab[1]!.text) expect(L[i]!.at, L[i]!.text).toBeGreaterThan(L[i - 1]!.at + sec(L[i - 1]!));
    expect(L.at(-1)!.at + sec(L.at(-1)!)).toBeLessThan(FILMS.yard.sec);
  });
});
