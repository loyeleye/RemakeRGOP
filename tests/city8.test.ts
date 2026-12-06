import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Mover, type Pt } from "../src/engine/board.js";
import { CITY, CITY_PLACE, cityAt, cityBoard, cityChar, cityTile, cityXY, type XY } from "../src/engine/city.js";
import { LANTERN, RUN8, RUN8_LINES, RUN8_PORTS } from "../src/engine/city8.js";
import { shrineById } from "../src/engine/maps.js";
import type { ServerMsg, StoryLine } from "../src/engine/protocol.js";
import { ROOK_ID, walkField } from "../src/server/city.js";
import { Run8Room, replayRun8, standIn8, type Run8Recording } from "../src/server/city8.js";
import { cityBell } from "../src/client/city-run.js";
import { PART2 } from "../src/client/part2.js";

const P = CITY_PLACE, P8 = P.run8;
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** A room with one page on it: what it was sent, and its link. */
function room(seed = 1) {
  const r = new Run8Room({ every: () => () => {} }, () => seed), sent: ServerMsg[] = [];
  const link = r.connect((m) => sent.push(m)), tell = (m: object) => link.message(JSON.stringify(m));
  tell({ t: "hello" });
  const heard = () => sent.flatMap((m) => (m.t === "say" ? m.lines : []));
  return Object.assign(r, { tell, heard });
}
/** Tick until `until` (at most `max` ticks); how many it took. */
function run(r: Run8Room, until: () => boolean, max = 2000) {
  let n = 0;
  while (n < max && !until()) (r.onTick(), n++);
  return n;
}
/** Run `fn` with dials set (dotted paths), and put them back. */
function dials<T>(set: Record<string, number>, fn: () => T): T {
  const at = (path: string) => {
    const keys = path.split("."), last = keys.pop()!;
    return { o: keys.reduce((o, k) => o[k] as Record<string, unknown>, RUN8 as unknown as Record<string, unknown>), last };
  };
  const was = Object.keys(set).map((k) => [k, at(k).o[at(k).last]] as const);
  for (const [k, v] of Object.entries(set)) at(k).o[at(k).last] = v;
  try {
    return fn();
  } finally {
    for (const [k, v] of was) at(k).o[at(k).last] = v;
  }
}
/** A street with nobody after him and nothing in the dark: the lamps' own rules alone. */
const QUIET = { "thief.max": 0, "shades.count": 0 };
/** The lamp's rules are tested at fixed numbers (the design's first ones), so tuning the dials does not move these tests. */
const LAMP3 = { "lamp.need": 3, "lamp.relight": 3, "lamp.burn": 100, glass: 300 };
/** The street tile beside a lamp's post. */
function beside(r: Run8Room, i: number): Pt {
  const b = r.state.game.board, l = r.state.lamps[i]!.at;
  return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([dx, dy]) => ({ x: l.x + dx, y: l.y + dy })).find((q) => b.passable(q, Mover.Walker))!;
}
/** A light that is on the board is set down beside lamp `i`, and a tick passes: it goes in. */
function bank(r: Run8Room, i: number) {
  const g = r.state.game, w = g.wisps.find((q) => !g.away.has(q.id) && r.state.lamps.every((l) => far(l.at, q.pos) > RUN8.lamp.bank))!;
  w.pos = w.prev = beside(r, i);
  w.target = null;
  r.onTick();
  return w;
}
const lessons = (ls: StoryLine[]) => ls.filter((l) => l.text === RUN8_LINES.lesson.text);

describe("the lamp line's street (the maps thread's run 8 spots)", () => {
  it("six posts on the street, a street tile beside each, and no light's spot so near a post that it would go in by itself", () => {
    const b = cityBoard(shrineById(CITY.shrine).board, 8);
    expect(P8.lamps.length).toBe(6);
    for (const [x, y] of P8.lamps) {
      expect(cityChar(x, y), `${x},${y}`).toBe("L");
      expect(b.passable(cityTile([x, y]), Mover.Walker)).toBe(false);
      expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => b.passable(cityTile([x + dx!, y + dy!]), Mover.Walker)), `${x},${y}`).toBe(true);
    }
    expect(P8.wisps.length).toBe(15);
    for (const w of P8.wisps) for (const l of P8.lamps) expect(far(cityAt(w), cityAt(l)), `${w} by ${l}`).toBeGreaterThan(RUN8.lamp.bank);
  });

  it("from his start he can walk to every light, every lamp's side, each way in, his place at the end and Zohra's door", () => {
    const b = cityBoard(shrineById(CITY.shrine).board, 8), start = cityTile(P8.start.rook);
    expect(cityXY(start)).toEqual([28, -3]);
    const f = walkField(b, start), on = (xy: XY) => f[cityTile(xy).y * b.width + cityTile(xy).x]! >= 0;
    for (const xy of [...P8.wisps, ...P8.thievesEnter, ...P8.idleDoors.map((d) => d.stand), ...P.shops.map((s) => s.stand), P8.end.rook, P8.end.zohra, P.doors.zohra.stand]) expect(on(xy), `${xy}`).toBe(true);
    // The ways in: three alley ends of two tiles each on the board's east edge of the street's ground, then the two doorways that are not shops.
    expect(RUN8_PORTS.map((q) => q.kind)).toEqual(["alley", "alley", "alley", "door", "door"]);
    expect(RUN8_PORTS.flatMap((q) => q.at)).toEqual([...P8.thievesEnter, ...P8.idleDoors.map((d) => d.stand)]);
    // A shop for each lamp, in the same order down the line: its door is a few tiles from its lamp.
    expect(P.shops.length).toBe(P8.lamps.length);
    P8.lamps.forEach((l, i) => expect(far(cityAt(P.shops[i]!.door), cityAt(l)), `lamp ${i}`).toBeLessThan(6));
    // The last lamp is on Zohra's street, by her door.
    expect(far(cityAt(P8.lamps[5]!), cityAt(P.doors.zohra.door))).toBeLessThan(4);
  });
});

describe("Part 2, run 8, the lamp line", () => {
  it("the start: Rook at the street's foot with the shard open, a light at each of the 15 spots, six lamps out, a shopkeeper in each shop's doorway", () => {
    const r = room(3), s = r.state, g = s.game, v = r.cityView();
    expect(r.run).toBe(8);
    expect(g.players.length).toBe(1);
    expect(g.players[0]!.pos).toEqual(cityTile(P8.start.rook));
    expect(g.wisps.map((w) => cityXY(w.pos))).toEqual(P8.wisps.map((w) => [...w]));
    expect(s.shard).toBe(true);
    expect(s.warmth).toBe(RUN8.warmth);
    expect(s.lamps.map((l) => [cityXY(l.at), l.lit, l.banks])).toEqual(P8.lamps.map((l) => [[...l], false, 0]));
    expect(s.people.map((p) => [p.kind, cityXY(p)])).toEqual(P.shops.map((q) => ["keeper", [...q.stand]]));
    expect(v.run).toBe(8);
    expect(v.left).toBe(RUN8.glass);
    expect(v.run8).toMatchObject({ lit: 0, enough: RUN8.lamp.enough });
    expect(v.run8!.lamps.map((l) => [l.need, l.r, l.gutter])).toEqual(P8.lamps.map(() => [RUN8.lamp.need, 0, false]));
    expect(v.run8!.people.every((p) => p.keeper)).toBe(true);
    // The posts' heads are the run's own to draw; no doorway is lit yet.
    expect(v.lamps).toBeUndefined();
    expect(v.doors).toEqual([]);
    expect(r.heard()).toEqual([]);
  });

  it("a lamp: a light near its post goes in, three and it holds, its shop's doorway lit; the light is back at its spot after the pause", () =>
    dials({ ...QUIET, ...LAMP3 }, () => {
      const r = room(5), g = r.state.game, L = RUN8.lamp, lamp = () => r.cityView().run8!.lamps[0]!;
      const w = bank(r, 0);
      expect(lamp()).toMatchObject({ banks: 1, need: 3, lit: false, r: 0, fed: g.tick });
      expect(g.away.has(w.id)).toBe(true);
      expect(g.banks.at(-1)).toMatchObject({ wisp: w.id, tick: g.tick });
      const spot = r.state.spots[w.id]!;
      run(r, () => !g.away.has(w.id), 40);
      expect(g.wisps[w.id]!.pos).toEqual(spot);
      expect(r.pools().some((p) => p.x === r.state.lamps[0]!.at.x && p.y === r.state.lamps[0]!.at.y)).toBe(false);
      bank(r, 0);
      expect(lamp()).toMatchObject({ banks: 2, lit: false });
      bank(r, 0);
      expect(lamp()).toMatchObject({ banks: 0, lit: true, left: L.burn, of: L.burn, r: L.pool, gutter: false });
      expect(r.state.lit).toBe(1);
      const at = r.state.lamps[0]!.at, door = cityAt(P.shops[0]!.door);
      expect(r.pools()).toContainEqual({ x: at.x, y: at.y, r: L.pool });
      expect(r.pools()).toContainEqual({ ...door, r: RUN8.door.pool });
      expect(r.cityView().doors).toEqual([{ ...door, r: RUN8.door.pool }]);
      // A light left anywhere else on the street stays where it is.
      const other = g.wisps.find((q) => !g.away.has(q.id))!;
      other.pos = other.prev = cityTile([28, -17]);
      for (let i = 0; i < 10; i++) r.onTick();
      expect(cityXY(other.pos)).toEqual([28, -17]);
      expect(lamp().left).toBe(L.burn - 10);
    }));

  it("it burns down, gutters over its last stretch (its ring pulls in), one light fills it again; left, it goes out and wants its lights again", () =>
    dials({ ...QUIET, ...LAMP3, "lamp.relight": 2 }, () => {
      const r = room(6), L = RUN8.lamp, lamp = () => r.cityView().run8!.lamps[1]!;
      for (let i = 0; i < 3; i++) bank(r, 1);
      run(r, () => lamp().left === L.gutter, 200);
      expect(lamp()).toMatchObject({ lit: true, gutter: false, r: L.pool });
      r.onTick();
      expect(lamp().gutter).toBe(true);
      const rings: number[] = [];
      for (let i = 0; i < 10; i++) (r.onTick(), rings.push(lamp().r));
      expect(rings.every((x, i) => x < (rings[i - 1] ?? L.pool) && x > L.pool * L.low)).toBe(true);
      expect(r.pools().find((p) => p.x === lamp().x && p.y === lamp().y)!.r).toBeCloseTo(lamp().r, 2);
      // One bank and it is full.
      bank(r, 1);
      expect(lamp()).toMatchObject({ lit: true, left: L.burn, gutter: false, r: L.pool });
      // Left alone the whole burn: out, its doorway dark again, and it needs `relight` lights.
      run(r, () => !lamp().lit, 200);
      expect(r.state.game.tick).toBeGreaterThan(L.burn);
      expect(lamp()).toMatchObject({ lit: false, banks: 0, r: 0, need: 2 });
      expect(r.cityView().doors).toEqual([]);
      bank(r, 1);
      expect(lamp().lit).toBe(false);
      bank(r, 1);
      expect(lamp()).toMatchObject({ lit: true, left: L.burn, need: L.need });
    }));

  it("a bank gives a mark of warmth back, never past full", () =>
    dials(QUIET, () => {
      const r = room(7), w = r as unknown as { warmth: number };
      w.warmth = 1;
      bank(r, 0);
      expect(r.state.warmth).toBe(2);
      bank(r, 0);
      bank(r, 0);
      expect(r.state.warmth).toBe(RUN8.warmth);
    }));

  it("he pulls a light out of a cross alley with the shard open, and with it near the post it goes in; covered he still pulls", () =>
    dials(QUIET, () => {
      const r = room(4), g = r.state.game, me = g.players[0]!;
      // The second lamp is at (30,-14); the alley west of the street there holds two lights.
      me.pos = me.prev = cityTile([29, -15]);
      const w = g.wisps[1]!;
      expect(cityXY(w.pos)).toEqual([24, -15]);
      expect(g.inReach(me, w)).toBe(true);
      r.tell({ t: "act", action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" });
      run(r, () => g.away.has(w.id), 12);
      expect(g.away.has(w.id)).toBe(true);
      expect(r.state.lamps[1]!.banks).toBe(1);
      expect(me.action.kind).toBe("idle");
      // Covered: he still pulls (Ladi, 5 Dec: the shard is his glow, not his pull).
      r.tell({ t: "fight", shard: true });
      expect(r.state.shard).toBe(false);
      const w2 = g.wisps.find((w) => !g.away.has(w.id))!;
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (g.inReach(me, w2)) break;
        const q = { x: w2.pos.x + dx, y: w2.pos.y + dy };
        if (g.board.passable(q, Mover.Walker)) me.pos = me.prev = q;
      }
      expect(g.inReach(me, w2)).toBe(true);
      r.tell({ t: "act", action: { kind: "staff", wisp: w2.id } });
      r.onTick();
      expect(me.action.kind).toBe("staff");
      expect(r.cityView().shard.shown).toBe(false);
    }));

  it("no thief before his first pull; the first walks up by the nearest alley a moment after it, head turned and quick, and takes the open shard", () =>
    dials({ "shades.count": 0, "people.count": 0 }, () => {
      const r = room(9), g = r.state.game, me = g.players[0]!, T = RUN8.thief;
      for (let i = 0; i < 80; i++) r.onTick();
      expect(r.state.people.every((p) => p.kind === "keeper")).toBe(true);
      me.pos = me.prev = cityTile([28, -11]);
      const w = g.wisps.find((q) => g.inReach(me, q))!;
      r.tell({ t: "act", action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" });
      r.onTick();
      const pulled = g.tick;
      run(r, () => r.state.people.some((p) => p.kind === "thief"), 10);
      expect(g.tick).toBe(pulled + T.first);
      const th = r.state.people.find((p) => p.kind === "thief")!;
      // In by the alley end nearest him: the first (y -12 and -11).
      expect(P8.thievesEnter.slice(0, 2).some(([x, y]) => far(cityAt([x, y]), th) < 2)).toBe(true);
      const seen = () => r.cityView().run8!.people.find((p) => p.id === th.id)!;
      expect(seen()).toMatchObject({ look: true, quick: true });
      expect(seen().thief).toBeUndefined();
      // It closes on him at its quickened walk, and takes it as it passes.
      const d0 = far(th, me.pos);
      r.onTick();
      expect(d0 - far(th, me.pos)).toBeGreaterThan(RUN8.people.speed);
      me.action = { kind: "idle" };
      run(r, () => !!r.state.taken, 60);
      expect(r.state.taken).toMatchObject({ by: th.id });
      expect(r.state.thefts).toBe(1);
      expect(r.state.shard).toBe(false);
      expect(th.has).toBe(true);
    }));

  it("the tell: a thief's head turns to an open shard, a tick later its walk quickens toward him; covered three ticks it loses interest and walks on", () =>
    dials({ "shades.count": 0, "people.count": 0, "thief.see": 0 }, () => {
      const r = room(10), me = r.state.game.players[0]!, T = RUN8.thief;
      me.pos = me.prev = cityTile([28, -12]);
      r.turnKey();
      expect(r.state.shard).toBe(false);
      r.debug("thief");
      const th = r.state.people.find((p) => p.kind === "thief")!, seen = () => r.cityView().run8!.people.find((p) => p.id === th.id)!;
      // Covered, it is a passer-by: no look, an idle walk.
      for (let i = 0; i < 6; i++) {
        const was = { x: th.x, y: th.y };
        r.onTick();
        expect(seen().look ?? seen().quick).toBeUndefined();
        expect(far(was, th)).toBeCloseTo(RUN8.people.speed, 5);
      }
      r.turnKey();
      r.onTick();
      expect(seen()).toMatchObject({ look: true });
      expect(seen().quick).toBeUndefined();
      for (let i = 1; i < T.turn; i++) r.onTick();
      const d = far(th, me.pos);
      r.onTick();
      expect(seen()).toMatchObject({ look: true, quick: true });
      expect(d - far(th, me.pos)).toBeGreaterThan(0.8);
      // Covered: it still comes for `lose` ticks, then it is a passer-by again, and stays one though he opens his fist.
      r.turnKey();
      for (let i = 1; i < T.lose; i++) (r.onTick(), expect(seen().quick).toBe(true));
      r.onTick();
      expect(seen().look ?? seen().quick).toBeUndefined();
      r.turnKey();
      for (let i = 0; i < 10; i++) (r.onTick(), expect(seen().look ?? seen().quick).toBeUndefined());
      expect(r.state.thefts).toBe(0);
      expect(th.rest - r.state.game.tick).toBeGreaterThan(T.again - 12);
    }));

  it("covered, nobody takes anything: thieves pass him by all night, never more than two on the street", () =>
    dials({ ...LAMP3, "shades.count": 0, "thief.everyMin": 2, "thief.everyMax": 4, "thief.see": 0 }, () => {
      const r = room(12), me = r.state.game.players[0]!;
      r.turnKey();
      r.debug("thief");
      let most = 0, came = new Set<number>();
      for (let i = 0; i < RUN8.glass - 2; i++) {
        me.pos = me.prev = cityTile([28, -20]);
        r.onTick();
        const th = r.state.people.filter((p) => p.kind === "thief");
        th.forEach((p) => came.add(p.id));
        most = Math.max(most, th.length);
        expect(r.cityView().run8!.people.some((p) => p.look || p.quick)).toBe(false);
      }
      expect(most).toBe(RUN8.thief.max);
      expect(came.size).toBeGreaterThan(6);
      expect(r.state.thefts).toBe(0);
      expect(r.state.taken).toBeNull();
    }));

  it("anyone else only glances at an open shard and looks away: no one but a thief ever quickens", () =>
    dials({ "shades.count": 0, "thief.max": 0 }, () => {
      const r = room(13), me = r.state.game.players[0]!, Pp = RUN8.people;
      const streak = new Map<number, number>(), longest = new Map<number, number>();
      let passers = 0;
      for (let i = 0; i < 280; i++) {
        me.pos = me.prev = cityTile([28, -17]);
        r.onTick();
        const ps = r.cityView().run8!.people;
        passers = Math.max(passers, ps.filter((p) => !p.keeper).length);
        for (const p of ps) {
          expect(p.quick).toBeUndefined();
          if (p.look) expect(far(p, me.pos)).toBeLessThanOrEqual(Pp.glance + Pp.glanceTicks * Pp.speed + 0.01);
          streak.set(p.id, p.look ? (streak.get(p.id) ?? 0) + 1 : 0);
          longest.set(p.id, Math.max(longest.get(p.id) ?? 0, streak.get(p.id)!));
        }
      }
      expect(passers).toBeGreaterThan(0);
      expect(passers).toBeLessThanOrEqual(Pp.count);
      expect(Math.max(...longest.values())).toBe(Pp.glanceTicks);
      // The shopkeeper by him glanced too (the doorway at (29,-17)).
      const keeper = r.state.people.find((p) => p.kind === "keeper" && cityXY(p)[1] === -17)!;
      expect(longest.get(keeper.id)).toBe(Pp.glanceTicks);
      expect(r.state.thefts).toBe(0);
    }));

  it("a thief reaches the open shard: knocked aside and down, the play held; then his thought, once, in the story thread's words; then the game's prompt, and the round again when it is pressed", () =>
    dials({ "shades.count": 0 }, () => {
      const r = room(14), g = r.state.game, me = g.players[0]!, K = RUN8.knock, Ls = RUN8.lesson;
      for (let i = 0; i < 3; i++) bank(r, 0);
      me.pos = me.prev = cityTile([28, -12]);
      const from = { ...me.pos };
      r.debug("take");
      const at = g.tick, t = r.state.taken!;
      expect(r.state.thefts).toBe(1);
      expect(r.state.shard).toBe(false);
      expect(t.from).toEqual(from);
      expect(far(t.to, from)).toBe(K.aside);
      expect(me.pos).toEqual(t.to);
      let v = r.cityView();
      expect(v.shard.shown).toBe(false);
      expect(v.run8!.taken).toEqual({ tick: at, by: t.by, thrown: { from, to: t.to, tick: at, ticks: K.down } });
      expect(v.run8!.people.find((p) => p.id === t.by)).toMatchObject({ has: true });
      expect(v.run8!.retry).toBeUndefined();
      // Down: nothing said yet, nothing he does counts, the lamps do not burn, and the thief is off with it.
      const left = r.state.lamps[0]!.left, thief = r.state.people.find((p) => p.id === t.by)!, d0 = far(thief, me.pos);
      for (let i = 0; i < K.down - 1; i++) {
        r.tell({ t: "act", action: { kind: "walk", to: cityTile([28, -5]) } });
        r.onTick();
        expect(r.heard()).toEqual([]);
      }
      expect(me.pos).toEqual(t.to);
      expect(r.state.lamps[0]!.left).toBe(left);
      expect(far(thief, me.pos)).toBeGreaterThan(d0);
      r.onTick();
      expect(g.tick).toBe(at + K.down);
      expect(r.heard()).toEqual([{ who: "Rook", text: "That was her light. She'll find whoever has it, and then she'll find me.", player: ROOK_ID, thought: true, aloud: true }]);
      // The prompt after the thought has been up a while; it waits for him.
      for (let i = 0; i < Ls.read - 1; i++) (r.onTick(), expect(r.cityView().run8!.retry).toBeUndefined());
      r.onTick();
      v = r.cityView();
      expect(v.run8!.retry).toEqual({ at: at + K.down + Ls.read, text: "Try again" });
      for (let i = 0; i < 40; i++) r.onTick();
      expect(r.state.prompting).toBe(true);
      expect(r.state.tries).toBe(0);
      expect(r.state.closing).toBe(-1);
      expect(r.heard().length).toBe(1);
      // Pressed: the round again from the start, nothing kept but what he has learned.
      r.tell({ t: "on" });
      r.onTick();
      expect(r.state.tries).toBe(1);
      expect(r.state.taken).toBeNull();
      expect(r.state.shard).toBe(true);
      expect(r.state.game.tick).toBeLessThan(3);
      expect(r.state.game.players[0]!.pos).toEqual(cityTile(P8.start.rook));
      expect(r.state.lamps.every((l) => !l.lit && l.banks === 0)).toBe(true);
      expect(r.state.people.every((p) => p.kind === "keeper")).toBe(true);
      expect(r.cityView().run8!.taken).toBeUndefined();
      expect(r.cityView().run8!.retry).toBeUndefined();
      // A second theft: no thought this time, the prompt straight after he is down; the page's button is the same press.
      for (let i = 0; i < 5; i++) r.onTick();
      r.debug("take");
      run(r, () => r.state.prompting, 20);
      expect(r.state.game.tick - r.state.taken!.at).toBe(K.down + 1);
      expect(r.cityView().run8!.retry!.text).toBe("Try again");
      r.retry();
      r.onTick();
      expect(r.state.tries).toBe(2);
      expect(r.state.thefts).toBe(2);
      expect(lessons(r.heard()).length).toBe(1);
      expect(r.heard()).toEqual(r.said);
      // A press with no prompt up does nothing.
      r.tell({ t: "on" });
      r.onTick();
      expect(r.state.tries).toBe(2);
    }));

  it("lesson.thoughtEvery 1: the thought after every theft (the dial)", () =>
    dials({ "shades.count": 0, "lesson.thoughtEvery": 1 }, () => {
      const r = room(15);
      for (let n = 1; n <= 2; n++) {
        r.debug("take");
        run(r, () => r.state.prompting, 40);
        expect(lessons(r.heard()).length).toBe(n);
        r.debug("retry");
        r.onTick();
        expect(r.state.tries).toBe(n);
      }
    }));

  it("won, every lamp lit (end.line 1): at once, at the last lamp; he goes to his place, Zohra's door is lit, her draft line once with the draft mark, voiced, and the picture holds", () =>
    dials({ ...QUIET, ...LAMP3, "end.line": 1 }, () => {
      const r = room(16), E = RUN8.end;
      for (let i = 0; i < 5; i++) r.debug("lamp");
      expect(r.state.lit).toBe(5);
      expect(r.state.end).toBeNull();
      r.state.game.players[0]!.pos = r.state.game.players[0]!.prev = cityTile([36, -39]);
      bank(r, 5);
      bank(r, 5);
      expect(r.state.end).toBeNull();
      bank(r, 5);
      expect(r.state.won).toBe("all");
      const at = r.state.game.tick;
      expect(r.state.end).toMatchObject({ at });
      let v = r.cityView();
      expect(v.run8!.end).toEqual({ at, zohra: cityAt(P8.end.zohra), leak: true });
      expect(v.doors).toContainEqual({ ...cityAt(P.doors.zohra.door), r: 2 });
      expect(v.end).toMatchObject({ part: "hold" });
      expect(v.shard).toMatchObject({ shown: true, glow: 1 });
      expect(v.bell.last).toBe(0);
      for (let i = 0; i < E.lineAt - 1; i++) (r.onTick(), expect(r.heard()).toEqual([]));
      r.onTick();
      expect(r.heard()).toEqual([{ who: "Zohra", text: "You're leaking light all down my street.", draft: true }]);
      // The lamps hold as they are over the end, and he is at his place by the last.
      const lefts = r.state.lamps.map((l) => l.left);
      run(r, () => !!r.state.end?.done, 40);
      expect(r.state.game.tick).toBe(at + E.hold);
      expect(r.state.lamps.map((l) => l.left)).toEqual(lefts);
      expect(r.state.game.players[0]!.pos).toEqual(cityTile(P8.end.rook));
      expect(r.heard().length).toBe(1);
      expect(r.state.tries).toBe(0);
      // Covered at the end, his fist still leaks.
      const c = room(17);
      c.turnKey();
      c.debug("win");
      expect(c.cityView().shard).toMatchObject({ shown: true, glow: 0.4 });
      expect(c.cityView().run8!.end!.leak).toBe(true);
    }));

  it("end.line 0, as it plays (the line is left to the 8e card): the end with no line; lamp.all 0: six lit and the night goes on to the glass (the dials)", () => {
    dials({ ...QUIET, "end.line": 0 }, () => {
      const r = room(18);
      r.debug("win");
      run(r, () => !!r.state.end?.done, 40);
      expect(r.state.end?.done).toBe(true);
      expect(r.heard()).toEqual([]);
    });
    dials({ ...QUIET, "lamp.all": 0 }, () => {
      const r = room(19);
      run(r, () => r.state.game.tick >= RUN8.glass - 20);
      for (let i = 0; i < 6; i++) r.debug("lamp");
      r.onTick();
      expect(r.state.end).toBeNull();
      run(r, () => !!r.state.end, 30);
      expect(r.state.game.tick).toBe(RUN8.glass);
      expect(r.state.won).toBe("night");
    });
  });

  it("won, the glass out with four lit: the picture holds on him, no line; lamps that burned out before then do not count", () =>
    dials(QUIET, () => {
      const r = room(20), E = RUN8.end;
      run(r, () => r.state.game.tick >= RUN8.glass - 10);
      for (let i = 0; i < RUN8.lamp.enough; i++) r.debug("lamp");
      expect(r.cityView().bell.last).toBe(0);
      run(r, () => !!r.state.end || r.state.closing >= 0, 20);
      expect(r.state.game.tick).toBe(RUN8.glass);
      expect(r.state.won).toBe("night");
      expect(r.state.closing).toBe(-1);
      const v = r.cityView();
      expect(v.run8!.end).toEqual({ at: RUN8.glass, leak: true });
      expect(v.run8!.lit).toBe(4);
      expect(v.doors!.length).toBe(4);
      run(r, () => !!r.state.end?.done, 40);
      expect(r.state.game.tick).toBe(RUN8.glass + E.nightHold);
      expect(r.heard()).toEqual([]);
      expect(r.state.tries).toBe(0);
      // Lit early and left: all four are out long before the glass.
      const e = room(21);
      for (let i = 0; i < 4; i++) e.debug("lamp");
      run(e, () => e.state.closing >= 0 || !!e.state.end, RUN8.glass + 5);
      expect(e.state.lit).toBe(0);
      expect(e.state.end).toBeNull();
      expect(e.state.why).toBe("night");
    }));

  it("lost, the glass out with three lit: one warning bell, the bell's last stretch, and the round again with nothing said", () =>
    dials(QUIET, () => {
      const r = room(22), rings: [number, number][] = [];
      const hear = () => cityBell(r.cityView(), r.state.game.tick, (level) => rings.push([r.state.game.tick, level]));
      run(r, () => r.state.game.tick >= RUN8.glass - RUN8.lamp.burn + 5);
      for (let i = 0; i < 3; i++) r.debug("lamp");
      run(r, () => (hear(), r.state.closing >= 0));
      expect(r.state.game.tick).toBe(RUN8.glass);
      expect(r.state.why).toBe("night");
      expect(r.state.end).toBeNull();
      expect(rings.filter(([, l]) => l === 0.3)).toEqual([[RUN8.glass - RUN8.warn, 0.3]]);
      const toll = rings.filter(([, l]) => l === 0.6);
      expect(toll.length).toBe(Math.floor(RUN8.bell.last / RUN8.bell.every));
      expect(toll.every(([t]) => RUN8.glass - t <= RUN8.bell.last)).toBe(true);
      run(r, () => r.state.tries === 1, 20);
      expect(r.state.tries).toBe(1);
      expect(r.state.game.tick).toBeLessThan(3);
      expect(r.state.lamps.every((l) => !l.lit)).toBe(true);
      expect(r.cityView().left).toBeGreaterThan(RUN8.glass - 3);
      expect(r.heard()).toEqual([]);
      // With enough lit the night is not being lost, so the bell does not repeat over the last stretch.
      const w = room(23), after: number[] = [];
      run(w, () => w.state.game.tick >= RUN8.glass - RUN8.bell.last - 2);
      for (let i = 0; i < 4; i++) w.debug("lamp");
      run(w, () => (cityBell(w.cityView(), w.state.game.tick, (l) => after.push(l)), !!w.state.end?.done), 80);
      expect(w.state.won).toBe("night");
      expect(after.filter((l) => l === 0.6)).toEqual([]);
    }));

  it("the nightshades stand in the dark stretches of the street and its alleys, never in light, and with the shard open nothing reaches him", () =>
    dials({ "thief.max": 0 }, () => {
      const r = room(24), me = r.state.game.players[0]!;
      const lit = (p: { x: number; y: number }) => r.pools().some((q) => far(q, p) <= q.r);
      expect(r.state.shades.length).toBe(RUN8.shades.count);
      r.debug("lamp");
      r.debug("lamp");
      for (let i = 0; i < 90; i++) {
        me.pos = me.prev = cityTile([28, -19]);
        r.onTick();
        for (const s of r.run1View().shades) {
          expect(lit(s), `tick ${i}: ${cityXY(s)}`).toBe(false);
          expect(r.state.game.board.passable({ x: s.x, y: s.y }, Mover.Walker)).toBe(true);
          expect(cityXY(s)[1]).toBeLessThanOrEqual(-6);
        }
        expect(r.run1View().dark).toBe(false);
      }
      expect(r.state.warmth).toBe(RUN8.warmth);
    }));

  it("lost, covered in a dark stretch: they take his warmth, the round again; covered under a lit lamp he is safe", () =>
    dials({ "thief.max": 0 }, () => {
      const r = room(25), g = r.state.game, me = g.players[0]!;
      r.turnKey();
      let lost = false, marks = 0;
      for (let i = 0; i < 250 && !lost; i++) {
        me.pos = me.prev = cityTile([28, -18]);
        r.onTick();
        if (r.run1View().marked === g.tick) marks++;
        lost = r.state.closing >= 0;
      }
      expect(lost).toBe(true);
      expect(marks).toBe(RUN8.warmth);
      expect(r.state.why).toBe("warmth");
      run(r, () => r.state.tries === 1, 20);
      expect(r.state.tries).toBe(1);
      expect(r.state.warmth).toBe(RUN8.warmth);
      expect(r.state.shard).toBe(true);
      expect(r.heard()).toEqual([]);
      // Covered under a lit lamp (the second, at (30,-14)): its ring is light, and they keep off.
      r.debug("lamp");
      r.debug("lamp");
      r.turnKey();
      const me2 = r.state.game.players[0]!;
      for (let i = 0; i < 70; i++) {
        me2.pos = me2.prev = cityTile([28, -14]);
        r.onTick();
        expect(r.run1View().dark).toBe(false);
      }
      expect(r.state.warmth).toBe(RUN8.warmth);
    }));

  it("the debug page's hooks: restart, thief, take, retry, lamp, gutter, near, lose, win, and its see-through", () =>
    dials({ "shades.count": 0 }, () => {
      const r = room(26), L = RUN8.lamp;
      for (let i = 0; i < 10; i++) r.onTick();
      r.debug("lamp");
      r.debug("lamp");
      expect(r.state.lamps.map((l) => l.lit)).toEqual([true, true, false, false, false, false]);
      r.debug("gutter");
      r.onTick();
      expect(r.cityView().run8!.lamps.map((l) => l.gutter)).toEqual([true, true, false, false, false, false]);
      r.debug("thief");
      const th = r.state.people.find((p) => p.kind === "thief")!;
      expect(th.hunt).toBeGreaterThanOrEqual(0);
      expect(r.cityView().run8!.people.find((p) => p.id === th.id)!.thief).toBeUndefined();
      r.dbg.see = true;
      expect(r.cityView().run8!.people.find((p) => p.id === th.id)!.thief).toBe(true);
      r.dbg.see = false;
      r.debug("near");
      expect(r.state.lit).toBe(5);
      expect(r.state.lamps[5]).toMatchObject({ lit: false, banks: L.need - 1 });
      expect(cityXY(r.state.game.players[0]!.pos)).toEqual([36, -39]);
      r.debug("restart");
      expect(r.state.tries).toBe(1);
      expect(r.state.lit).toBe(0);
      r.debug("take");
      expect(r.state.taken).not.toBeNull();
      run(r, () => r.state.prompting, 40);
      r.debug("retry");
      r.onTick();
      expect(r.state.tries).toBe(2);
      r.debug("lose");
      expect(r.state.why).toBe("night");
      expect(r.state.closing).toBeGreaterThanOrEqual(0);
      run(r, () => r.state.tries === 3, 20);
      expect(r.state.tries).toBe(3);
      r.debug("win");
      expect(r.state.won).toBe("all");
      expect(r.state.end).not.toBeNull();
      r.dbg.paused = true;
      const tick = r.state.game.tick;
      r.onTick();
      expect(r.state.game.tick).toBe(tick);
    }));

  it("the stand-in bot keeps the line through the night on the first try: enough lamps lit at the glass, no theft, his warmth whole", () => {
    for (const seed of [1, 2, 3]) {
      const r = room(seed);
      r.auto = true;
      let covered = 0, tells = 0;
      run(r, () => {
        if (!r.state.shard) covered++;
        if (r.state.people.some((p) => p.kind === "thief" && p.hunt >= 0)) tells++;
        return !!r.state.end?.done;
      }, RUN8.glass + 40);
      expect(r.state.end?.done, `seed ${seed}`).toBe(true);
      expect(r.state.won).not.toBeNull();
      expect(r.state.tries).toBe(0);
      expect(r.state.thefts).toBe(0);
      expect(r.state.lit).toBeGreaterThanOrEqual(RUN8.lamp.enough);
      expect(r.state.warmth).toBeGreaterThan(0);
      // It met thieves, and covered for them.
      expect(tells).toBeGreaterThan(0);
      expect(covered).toBeGreaterThan(0);
      expect(r.heard().every((l) => l.text === RUN8_LINES.zohra.text)).toBe(true);
    }
  });

  it("a bot that never covers is robbed, thinks the thought once, and its rounds start again by themselves", () => {
    const r = room(31), Ls = RUN8.lesson;
    r.bot = (v) => {
      const c = standIn8({ ...v, people: [] });
      return c && "shard" in c && v.shard ? null : c;
    };
    run(r, () => r.state.thefts >= 2 && r.state.tries >= 2, 900);
    expect(r.state.thefts).toBeGreaterThanOrEqual(2);
    expect(r.state.tries).toBeGreaterThanOrEqual(2);
    expect(lessons(r.heard()).length).toBe(1);
    expect(r.heard().length).toBe(1);
    // By itself: `auto` ticks after the prompt went up.
    const q = room(32);
    q.auto = true;
    q.debug("take");
    run(q, () => q.state.prompting, 40);
    const up = q.state.game.tick;
    run(q, () => q.state.tries === 1, 20);
    expect(q.state.tries).toBe(1);
    expect(q.state.game.tick).toBeLessThan(3);
    expect(up).toBeGreaterThan(Ls.read);
  });

  it("?rec=1: a recording of walks, pulls, the shard, a theft and its prompt pressed, a dial changed and a restart replays tick for tick", () => {
    const burn = RUN8.lamp.burn;
    try {
      const r = new Run8Room({ every: () => () => {} }, () => 4242);
      r.record();
      const link = r.connect(() => {}), send = (m: object) => link.message(JSON.stringify(m));
      send({ t: "hello" });
      for (let i = 0; i < 300; i++) {
        const g = r.state.game;
        if (i % 11 === 0) send({ t: "act", action: { kind: "walk", to: cityTile([26 + ((i * 7) % 4), -8 - ((i * 5) % 24)]) } });
        if (i % 17 === 6) send({ t: "act", action: { kind: "staff", wisp: (i * 3) % g.wisps.length }, toggleMode: i % 34 === 6 });
        if (i % 29 === 9) send({ t: "fight", shard: true });
        if (i === 40) r.debug("lamp");
        if (i === 70) RUN8.lamp.burn = 60;
        if (i === 110) r.debug("take");
        if (i === 135) send({ t: "on" });
        if (i === 190) r.debug("restart");
        if (i === 230) r.auto = true;
        r.onTick();
      }
      const rec = JSON.parse(JSON.stringify(r.rec)) as Run8Recording;
      expect(rec.run).toBe(8);
      expect(rec.steps).toBe(300);
      expect(rec.seeds.length).toBeGreaterThanOrEqual(3);
      expect(rec.dialChanges.length).toBe(1);
      expect(rec.events.some((e) => "debug" in e)).toBe(true);
      expect(rec.events.some((e) => "auto" in e)).toBe(true);
      expect(rec.frames.some((f) => f.shard === false)).toBe(true);
      expect(rec.frames.some((f) => (f.thefts as number) > 0)).toBe(true);
      expect(rec.frames.some((f) => (f.lit as number) > 0)).toBe(true);
      expect(new Set(rec.frames.map((f) => JSON.stringify(f.people))).size).toBeGreaterThan(50);
      expect(r.state.thefts).toBe(1);
      expect(r.state.tries).toBeGreaterThanOrEqual(2);
      RUN8.lamp.burn = burn;
      const frames: string[] = [];
      const again = replayRun8(rec, (q) => {
        const s = q.state, me = s.game.players[0]!.pos;
        frames.push(JSON.stringify([s.tries, s.game.tick, [me.x, me.y], s.shard, s.warmth, s.lit, s.lamps.map((l) => (l.lit ? l.left : -l.banks)), s.people.filter((p) => p.kind !== "keeper").map((p) => [p.id, +p.x.toFixed(3), +p.y.toFixed(3), p.kind === "thief" ? (p.has ? 3 : p.hunt >= 0 ? 2 : 1) : 0]), s.thefts]));
      });
      expect(frames).toEqual(rec.frames.map((f) => JSON.stringify([f.round, f.tick, f.rook, f.shard, f.warmth, f.lit, f.lamps, f.people, f.thefts])));
      expect(again.state.game.wisps.map((w) => [w.pos.x, w.pos.y])).toEqual(r.state.game.wisps.map((w) => [w.pos.x, w.pos.y]));
      expect(again.state.shades.map((s) => [s.x, s.y])).toEqual(r.state.shades.map((s) => [s.x, s.y]));
      expect(again.said).toEqual(r.said);
      expect(lessons(again.said).length).toBe(1);
    } finally {
      RUN8.lamp.burn = burn;
    }
  });

  it("a whole run by the stand-in, recorded, replays to the same end", () => {
    const r = new Run8Room({ every: () => () => {} }, () => 99);
    r.auto = true;
    r.record();
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    run(r, () => !!r.state.end?.done, RUN8.glass + 40);
    expect(r.state.end?.done).toBe(true);
    const rec = JSON.parse(JSON.stringify(r.rec)) as Run8Recording;
    const again = replayRun8(rec);
    expect(again.state.end?.done).toBe(true);
    expect(again.state.game.tick).toBe(r.state.game.tick);
    expect(again.state.won).toBe(r.state.won);
    expect(again.state.lamps.map((l) => [l.lit, l.left, l.banks])).toEqual(r.state.lamps.map((l) => [l.lit, l.left, l.banks]));
    expect(again.state.thefts).toBe(r.state.thefts);
  });

  it("every word a player reads is the story thread's: the locked thought, the game's prompt and one draft line; nothing says he lost or sank", () => {
    expect(RUN8_LINES).toEqual({
      lesson: { who: "Rook", text: "That was her light. She'll find whoever has it, and then she'll find me." },
      retry: "Try again",
      zohra: { who: "Zohra", text: "You're leaking light all down my street." },
    });
    const files = ["src/engine/city8.ts", "src/server/city8.ts", "src/client/city8-dress.ts", "src/client/city8-run.ts"];
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/you lost|sink/i);
      // The words are in one place only (engine/city8.ts): the room and the page never write them.
      if (f !== files[0]) expect(src, f).not.toMatch(/That was her light|Try again"|leaking light all/);
    }
  });
});

describe("run 8 on the page", () => {
  it("is a piece of Part 2 that plays, between the gate's card and the shuttered lantern's", () => {
    const i = PART2.findIndex((p) => p.id === "8");
    expect(PART2[i]).toMatchObject({ kind: "run", city: 8, name: "Run 8, the lamp line" });
    expect([PART2[i - 1]!.id, PART2[i + 1]!.id]).toEqual(["h2", "8e"]);
  });

  it("the dark's pools on the page: the lit lamps' rings and doorways, the lights', and his own only while the shard is open", () =>
    dials(QUIET, () => {
      const r = room(40), me = r.state.game.players[0]!;
      r.debug("lamp");
      const at = r.state.lamps[0]!.at, mine = () => r.duskView().pools.some((p) => p.x === me.pos.x && p.y === me.pos.y && p.r === RUN8.shard.pool);
      expect(r.duskView().pools).toContainEqual({ x: at.x, y: at.y, r: RUN8.lamp.pool });
      expect(mine()).toBe(true);
      r.turnKey();
      expect(mine()).toBe(false);
      expect(r.duskView().pools.length).toBeLessThanOrEqual(16);
      // A thief with the shard carries its light off down the alley.
      r.debug("take");
      const th = r.state.people.find((p) => p.has)!;
      expect(r.pools()).toContainEqual({ x: th.x, y: th.y, r: RUN8.shard.pool * 0.6 });
    }));
});

describe("Part 2's piece 8e: the shuttered lantern, on run 8's street", () => {
  function scene() {
    const r = new Run8Room({ every: () => () => {} }, () => 7), sent: ServerMsg[] = [];
    r.scene = true;
    r.connect((m) => sent.push(m)).message(JSON.stringify({ t: "hello" }));
    return { r, sent, heard: () => sent.flatMap((m) => (m.t === "say" ? m.lines : [])) };
  }
  const city = (sent: ServerMsg[]) => sent.flatMap((m) => (m.t === "room" && m.room.story?.city ? [m.room.story.city] : [])).at(-1)!;

  it("opens on the lit street with him by the last lamp and her at her door, and nothing is asked of the player", () => {
    const { r, sent } = scene();
    run(r, () => !!r.state.end, 400);
    expect(r.state.won).toBe("all");
    expect(r.state.lit).toBe(r.state.lamps.length);
    expect(r.state.game.players.find((p) => p.id === ROOK_ID)!.pos).toEqual(cityTile(P8.end.rook));
    const at = (name: string) => r.state.game.players.find((p) => p.name === name)!.pos;
    expect(at("Zohra")).toEqual(cityTile(P8.end.zohra));
    expect(at("Zohra's niece")).toEqual(cityTile(P8.end.niece));
    expect(city(sent).shard).toMatchObject({ shown: true });
    expect(r.state.shades.every((s) => s.gone)).toBe(true);
  });

  it("says her four lines in order, one at a time, with the shard shut away between the second and his question", () => {
    const { r, sent, heard } = scene();
    run(r, () => !!r.state.end, 400);
    const at: number[] = [];
    let shutAt = -1;
    run(r, () => {
      while (at.length < heard().length) at.push(r.state.game.tick);
      if (shutAt < 0 && r.state.shut) shutAt = r.state.game.tick;
      return !!r.state.end?.done;
    }, 400);
    expect(heard().map((l) => `${l.who}: ${l.text}`)).toEqual(LANTERN.lines.map((l) => `${l.who}: ${l.text}`));
    expect(heard().some((l) => l.draft)).toBe(false);
    expect(new Set(at).size).toBe(4);
    expect(shutAt).toBeGreaterThan(at[1]!);
    expect(shutAt).toBeLessThan(at[2]!);
    expect(city(sent).shard).toMatchObject({ shown: false, glow: 0 });
    expect(city(sent).run8!.end!.leak).toBeUndefined();
    expect(r.state.end!.done).toBe(true);
  });

  it("is a piece of the chain between run 8 and the third hub visit", () => {
    const i = PART2.findIndex((p) => p.id === "8e");
    expect(PART2[i]).toMatchObject({ kind: "walk", city: 8, lantern: true });
    expect(PART2[i - 1]!.id).toBe("8");
    expect(PART2[i + 1]!.id).toBe("h3");
  });
});
