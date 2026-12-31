import { describe, expect, it } from "vitest";
import { HouseRoom, type HouseBotView } from "../src/server/house.js";
import { HALL, HOUSE, SHUTTERS, houseRows } from "../src/engine/house.js";
import { shrineById } from "../src/engine/maps.js";
import { Mover, Tile, pt } from "../src/engine/board.js";
import { TICK_MS } from "../src/engine/game.js";

type Act = ReturnType<NonNullable<HouseRoom["bot"]>>;
type Step = { name: string; f: (v: HouseBotView) => Act | "done" };

const room = () => {
  const r = new HouseRoom({ every: () => () => {} }, () => 3);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};

/** A stand-in that plays a list of steps in order; each answers with an action, or "done" to go on. Returns each step's time (s). */
function play(r: HouseRoom, plan: (r: HouseRoom) => Step[], most = 3000) {
  const steps = plan(r), at: Record<string, number> = {};
  let k = 0;
  r.bot = (v) => {
    while (k < steps.length) {
      const a = steps[k]!.f(v);
      if (a !== "done") return a;
      at[steps[k]!.name] = +((v.tick * TICK_MS) / 1000).toFixed(1);
      k++;
    }
    return null;
  };
  for (let i = 0; i < most && k < steps.length; i++) {
    r.onTick();
    // The day is over: the room plays no more, and the last step is done with it.
    if (r.state.end && k === steps.length - 1) (at[steps[k]!.name] = +((r.state.end.at * TICK_MS) / 1000).toFixed(1)), k++;
  }
  return { at, left: k < steps.length ? steps[k]!.name : null };
}

const helpers = (r: HouseRoom) => {
  const on = (v: HouseBotView, x: number, y: number) => v.rook.x === x && v.rook.y === y;
  const walking = () => r.state.game.players[0]!.action.kind === "walk";
  const go = (name: string, x: number, y: number): Step => ({ name, f: (v) => (on(v, x, y) ? "done" : { to: { x, y } }) });
  const wait = (name: string, until: (v: HouseBotView) => boolean): Step => ({ name, f: (v) => (until(v) ? "done" : null) });
  const tap = (name: string, x: number, y: number, until?: (v: HouseBotView) => boolean): Step => {
    let sent = false;
    return { name, f: (v) => (sent && (until ? until(v) : !walking()) ? "done" : sent ? null : ((sent = true), { tap: { x, y } })) };
  };
  const push = (name: string, x: number, y: number): Step => {
    let sent = false;
    return { name, f: (v) => (sent ? (v.lights.some((l) => l.flying) ? null : "done") : ((sent = true), { push: v.lights.find((l) => l.x === x && l.y === y)!.id })) };
  };
  /** Pull the light in the north ring (west of the well) until it is at x or nearer. */
  const pullTo = (name: string, x: number): Step => ({ name, f: (v) => { const l = v.lights.find((l) => l.y <= 3 && l.x <= 15); return !l || l.x <= x ? "done" : { pull: l.id }; } });
  return { go, wait, tap, push, pullTo };
};

/** The shutter trick from the ring's side: west lower shut from (5,16), then up the far wall in the dark and through the hatch. */
const pastTheKeeper = (h: ReturnType<typeof helpers>): Step[] => [
  h.go("out the door", 17, 20), h.go("west lower, ring side", 5, 17), h.tap("shut west lower", 6, 15, (v) => v.shut.includes("west-lower-in")),
  h.go("along the south wall", 2, 17), h.go("to the far wall", 1, 16), h.go("up the far wall", 1, 6), h.go("through the hatch", 3, 3),
];

/** The day, all seven steps (the brief's order). */
const theDay = (r: HouseRoom): Step[] => {
  const h = helpers(r);
  return [
    // 1. The glass, the lesson.
    h.tap("take the glass", HOUSE.glass[0], HOUSE.glass[1], (v) => v.step !== "start"),
    ...HOUSE.rows.map((y) => h.go(`row ${y}`, 19, y)),
    h.wait("the needle between the marks", (v) => v.gauge !== null && v.gauge >= (HOUSE.gauge.low + HOUSE.gauge.top) / 2),
    { name: "1. call it", f: (v) => (v.step === "carry" ? "done" : { call: true }) },
    // 2. A light through the wall.
    h.go("by west upper's light", 9, 8), h.push("2. push it west through west upper", 8, 8),
    // 3. The keeper in the way: up the west ring to the edge of his lamp, and back.
    h.go("out the door", 17, 20), h.go("3. the edge of the keeper's lamp", 1, 14), h.go("back", 3, 19),
    // 4 and 5. A shut shutter moves him; through the hatch; the stair's door is dark; the lift's door across the well.
    ...pastTheKeeper(h),
    h.tap("5. the stair's door, dark", 1, 1), h.go("by the well", 15, 2), h.tap("5. the barred door across the well", 31, 2),
    // Back down: shut the outer west upper shutter from the ring and go down the hall's side while he is at it.
    h.go("back through the hatch", 3, 5), h.go("by west upper out", 1, 7), h.tap("shut west upper out", 0, 8, (v) => v.shut.includes("west-upper-out")),
    h.go("away north", 2, 6), h.go("across", 4, 6), h.go("to the hall's side", 5, 7), h.go("down it", 5, 18), h.go("to the door", 17, 20),
    // 6. Send one ahead through north left.
    h.go("under north left's light", 11, 7), h.push("6. push it north through north left", 11, 6),
    ...pastTheKeeper(h),
    h.go("in reach of it", 5, 1), h.pullTo("pull it west", 6), h.go("step back", 2, 2), h.pullTo("pull it to the stair", 3),
    { name: "7. up the stair", f: (v) => (v.roof ? "done" : { to: { x: 1, y: 1 } }) },
    h.tap("the lens", HOUSE.lens[0], HOUSE.lens[1] + 1), h.tap("the lever", HOUSE.lever[0], HOUSE.lever[1]),
    h.wait("7. the drill bell", (v) => v.step === "bell"), h.wait("the three top ranks", () => r.state.ranksUp),
    { name: "down the stair", f: (v) => (!v.roof ? "done" : { to: { x: HOUSE.roofDown[0], y: HOUSE.roofDown[1] } }) },
    h.go("the hatch", 3, 5), h.go("round", 5, 19), h.go("the door", 17, 19), { name: "his place: the end", f: (v) => (v.end ? "done" : { to: { x: HOUSE.place[0], y: HOUSE.place[1] } }) },
  ];
};

describe("the ranking house by day (rough)", () => {
  it("is the brief's plan, with the roof room below it", () => {
    const rows = houseRows(), b = shrineById(HOUSE.shrine).board;
    expect(rows[0]!.length).toBe(36);
    expect(b.tile(pt(17, 2))).toBe(Tile.Well);
    // Nothing banks here: the board's middle is plain hall floor.
    expect(b.passable(b.center, Mover.Walker)).toBe(true);
    expect(HALL.x1 - HALL.x0 + 1).toBe(22);
    expect(HALL.y1 - HALL.y0 + 1).toBe(14);
    // Shut shutters are wall at the start; open ones are open to light and not to him.
    const r = room(), g = r.state.game;
    for (const [i, s] of SHUTTERS.entries()) {
      const p = pt(s.at[0], s.at[1]);
      expect(g.board.passable(p, Mover.Walker)).toBe(false);
      expect(g.board.passable(p, Mover.Wisp)).toBe(r.state.open[i]);
    }
  });

  it("the stand-in plays all seven steps, and the day ends in his place", () => {
    const r = room(), { at, left } = play(r, theDay);
    expect(left).toBeNull();
    expect(r.state.caughtTimes).toBe(0);
    expect(r.state.out.size).toBe(1);
    expect(r.state.end).not.toBeNull();
    // Times (s) for the report.
    console.log(JSON.stringify(at));
  });

  it("a light pushed through north left stops at the shut outer shutter, in the dark north ring", () => {
    const r = room(), h = helpers(r);
    play(r, () => [{ name: "free", f: () => (r.debug("free"), "done") }, h.go("under it", 11, 7), h.push("push", 11, 6)]);
    expect(r.botView().lights.some((l) => l.x === 11 && l.y === 1)).toBe(true);
  });

  describe("check 1: the roof only by moving the keeper and sending a light through north left", () => {
    it("the keeper's lamp fills the west ring: every way north crosses it (row 11), and he is caught", () => {
      for (const x of [1, 2, 3, 4, 5]) expect(Math.hypot(x - HOUSE.keeper[0], 11 - HOUSE.keeper[1])).toBeLessThanOrEqual(HOUSE.lamp);
      const r = room(), h = helpers(r);
      play(r, () => [{ name: "free", f: () => (r.debug("free"), "done") }, h.go("out", 17, 20), { name: "north", f: (v) => (v.caughtTimes ? "done" : { to: { x: 1, y: 6 } }) }]);
      expect(r.state.caughtTimes).toBe(1);
    });

    it("the east way ends at the edge of the guard's lamp", () => {
      const r = room(), h = helpers(r);
      const { left } = play(r, () => [{ name: "free", f: () => (r.debug("free"), "done") }, h.go("out", 17, 20), h.go("the edge", 30, 4), h.wait("a beat", (v) => v.tick > 60)]);
      expect(left).toBeNull();
      expect(r.state.caughtTimes).toBe(0);
      play(r, () => [{ name: "one more step", f: (v) => (v.caughtTimes ? "done" : { to: { x: 30, y: 3 } }) }], 200);
      expect(r.state.caughtTimes).toBe(1);
    });

    it("past the keeper with no light sent ahead, the stair's door stays shut", () => {
      const r = room(), h = helpers(r);
      const { left } = play(r, () => [{ name: "free", f: () => (r.debug("free"), "done") }, ...pastTheKeeper(h), h.go("by the stair", 2, 2), h.wait("a beat", (v) => v.tick > 120)]);
      expect(left).toBeNull();
      expect(r.state.game.board.tile(pt(HOUSE.stair[0], HOUSE.stair[1]))).toBe(Tile.Wall);
      expect(r.state.roofAt).toBe(-1);
    });

    it("a light pushed through north right, or west upper, leaves the house; through west upper with its outer shutter shut, the keeper fetches it", () => {
      const r = room(), h = helpers(r);
      play(r, () => [{ name: "free", f: () => (r.debug("free"), "done") }, h.go("under", 23, 7), h.push("north right", 23, 6), h.go("by", 9, 8), h.push("west upper", 8, 8)]);
      expect(r.state.out.size).toBe(2);
      const q = room(), k = helpers(q);
      play(q, () => [
        { name: "free", f: () => (q.debug("free"), "done") },
        // Shut west upper's outer shutter from the ring (the keeper opens it again after), and push a light at it before he does.
        { name: "shut it", f: () => ((q as unknown as { setShutter(i: number, o: boolean): void }).setShutter(SHUTTERS.findIndex((s) => s.id === "west-upper-out"), false), "done") },
        k.go("by", 9, 8), k.push("west upper", 8, 8), k.wait("fetched", () => q.state.times.fetched !== undefined), k.wait("stored", (v) => v.lights.filter((l) => l.stored).length === 1),
      ]);
      expect(q.state.out.size).toBe(0);
    });

    it("a light pushed up the east ring stops past the well's far side, out of the staff's reach from the north ring", () => {
      const r = room(), g = r.state.game;
      r.debug("free");
      // Lay a light in the east ring and push it north from below (he stands at the guard's lamp's edge).
      const w = g.wisps[0]!;
      w.pos = w.prev = pt(30, 5);
      (r as unknown as { put(id: number, p: [number, number]): void }).put(1, [30, 6]);
      r.bot = null;
      (r as unknown as { push(id: number): void }).push(w.id);
      for (let i = 0; i < 6; i++) r.onTick();
      expect(w.pos).toEqual(pt(30, 1));
      // The nearest he can stand west of the well is x 15.
      expect(Math.max(Math.abs(w.pos.x - 15), 0)).toBeGreaterThan(HOUSE.pullReach);
    });
  });

  it("check 2 is the stand-in's day above", () => expect(true).toBe(true));

  it("check 3: caught anywhere, he is only back in his place, and the loose lights are in the store", () => {
    const r = room(), h = helpers(r);
    play(r, () => [
      { name: "free", f: () => (r.debug("free"), "done") },
      h.go("by north left's light", 11, 7), h.push("north", 11, 6),
      { name: "shut east lower", f: () => ((r as unknown as { setShutter(i: number, o: boolean): void }).setShutter(SHUTTERS.findIndex((s) => s.id === "east-upper-out"), false), "done") },
      h.go("out", 17, 20), { name: "caught", f: (v) => (v.caughtTimes ? "done" : { to: { x: 1, y: 6 } }) }, h.wait("back", (v) => !v.caught),
    ]);
    const v = r.botView();
    expect(v.rook).toEqual({ x: HOUSE.place[0], y: HOUSE.place[1] });
    expect(v.step).toBe("carry");
    expect(v.lights.every((l) => l.stored)).toBe(true);
    // The shutter he shut is as it was (the keeper will see to it); nothing else is lost.
    expect(v.shut).toContain("east-upper-out");
  });

  it("check 4: no light gets through the hatch, and he can't cross the well", () => {
    const r = room(), g = r.state.game, b = g.board;
    expect(b.passable(pt(HOUSE.hatch[0], HOUSE.hatch[1]), Mover.Walker)).toBe(true);
    expect(b.passable(pt(HOUSE.hatch[0], HOUSE.hatch[1]), Mover.Wisp)).toBe(false);
    for (let y = HOUSE.well.y0; y <= HOUSE.well.y1; y++) for (let x = HOUSE.well.x0; x <= HOUSE.well.x1; x++) expect(b.passable(pt(x, y), Mover.Walker)).toBe(false);
    // The well fills the north ring from wall to wall: on foot the far side is only the long way round, past the guard.
    expect(b.walkPath(pt(15, 2), pt(20, 2)).length).toBeGreaterThan(60);
    expect(b.passable(pt(17, 2), Mover.Wisp)).toBe(true);
    // Pulled from the north side, a light under the hatch stays south of it.
    r.debug("free");
    const w = g.wisps[0]!;
    w.pos = w.prev = pt(3, 6);
    (r as unknown as { put(id: number, p: [number, number]): void }).put(1, [3, 2]);
    for (let i = 0; i < 8; i++) (r as unknown as { pull(id: number): void }).pull(w.id), r.onTick();
    expect(w.pos.y).toBeGreaterThan(HOUSE.hatch[1]);
    // Pushed at it from the south, it stops short of it.
    w.pos = w.prev = pt(3, 6);
    (r as unknown as { put(id: number, p: [number, number]): void }).put(1, [3, 8]);
    (r as unknown as { push(id: number): void }).push(w.id);
    for (let i = 0; i < 4; i++) r.onTick();
    expect(w.pos).toEqual(pt(3, 5));
  });

  it("check 5: the gap while the keeper is at a west shutter is about 6 s, and the stand-in gets by at walking pace", () => {
    for (const id of ["west-lower-in", "west-upper-out"]) {
      const r = room();
      r.debug("free");
      const i = SHUTTERS.findIndex((s) => s.id === id), s = SHUTTERS[i]!;
      (r as unknown as { answer(t: { id: string; at: { x: number; y: number } }): void }).answer({ id: `shutter:${id}`, at: pt(s.at[0], s.at[1]) });
      let away = 0;
      for (let t = 0; t < 40; t++) r.onTick(), (away += r.botView().keeper.x === HOUSE.keeper[0] && r.botView().keeper.y === HOUSE.keeper[1] ? 0 : 1);
      expect((away * TICK_MS) / 1000).toBeGreaterThanOrEqual(5);
      expect((away * TICK_MS) / 1000).toBeLessThanOrEqual(8);
    }
  });

  it("the drill: every shutter open, the keepers' lamps out and both in the cellar, the three top ranks on the roof", () => {
    const r = room();
    r.debug("stair");
    r.tap(pt(HOUSE.stair[0], HOUSE.stair[1]));
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.botView().roof).toBe(true);
    for (let i = 0; i < 200 && !r.state.ranksUp; i++) r.onTick();
    for (let i = 0; i < 120; i++) r.onTick();
    expect(r.state.open.every(Boolean)).toBe(true);
    expect(r.state.keepers.every((k) => !k.lamp && k.inCellar)).toBe(true);
    expect(r.state.ranksUp).toBe(true);
  });
});
