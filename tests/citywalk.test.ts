import { describe, expect, it } from "vitest";
import { CityWalkRoom } from "../src/server/citywalk.js";
import { LOWGROUNDS, LOWGROUNDS_FRAME, cityChar, jumpList, nearEdge, windowFor, windowId, windowRows } from "../src/engine/lowgrounds.js";
import { shrineById } from "../src/engine/maps.js";
import { Mover } from "../src/engine/board.js";

const room = () => {
  const r = new CityWalkRoom({ every: () => () => {} }, () => 1);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};

describe("Part 3's lowgrounds city, the rough walk", () => {
  it("the packed city is the maps thread's: its size, the Fixer's street, the order's wall left off", () => {
    expect(LOWGROUNDS_FRAME.size).toEqual([1686, 1018]);
    expect(cityChar(LOWGROUNDS.start[0], LOWGROUNDS.start[1])).not.toBe("H");
    expect(cityChar(LOWGROUNDS_FRAME.x0 - 1, 0)).toBe(" ");
    const rows = windowRows(-131, -128);
    expect(rows).toHaveLength(LOWGROUNDS.win);
    expect(rows.every((r) => r.length === LOWGROUNDS.win)).toBe(true);
  });

  it("a window is a board of its own, snapped and kept inside the map, built from its id", () => {
    const w = windowFor(LOWGROUNDS.start[0], LOWGROUNDS.start[1]);
    expect((w.ox - LOWGROUNDS_FRAME.x0) % LOWGROUNDS.snap).toBe(0);
    const far = windowFor(LOWGROUNDS_FRAME.x1 + 50, LOWGROUNDS_FRAME.y1 + 50);
    expect(far.ox + LOWGROUNDS.win - 1).toBe(LOWGROUNDS_FRAME.x1);
    const s = shrineById(windowId(w.ox, w.oy));
    expect([s.board.width, s.board.height]).toEqual([LOWGROUNDS.win, LOWGROUNDS.win]);
    expect(s.board.passable({ x: LOWGROUNDS.start[0] - w.ox, y: LOWGROUNDS.start[1] - w.oy }, Mover.Walker)).toBe(true);
    // The map's edge doesn't move the window on.
    expect(nearEdge(LOWGROUNDS_FRAME.x0, 0, 5, 128)).toBe(false);
  });

  it("he starts by the Fixer's door; walking east along the spine, the window moves on under him and his walk goes on", () => {
    const r = room();
    expect(r.state.city).toEqual({ x: LOWGROUNDS.start[0], y: LOWGROUNDS.start[1] });
    const goal = { x: LOWGROUNDS.start[0] + 300, y: LOWGROUNDS.start[1] };
    let worst = 0;
    for (let i = 0; i < 600 && r.state.city.x < goal.x - 2; i++) {
      const g = r.state.game, me = g.players[0]!, o = r.state.origin;
      if (me.action.kind !== "walk") g.command(1, { action: { kind: "walk", to: { x: Math.min(LOWGROUNDS.win - 1, goal.x - o.x), y: goal.y - o.y } } });
      const t = performance.now();
      r.onTick();
      worst = Math.max(worst, performance.now() - t);
    }
    expect(r.state.city.x).toBeGreaterThanOrEqual(goal.x - 2);
    expect(r.state.moves).toBeGreaterThanOrEqual(2);
    // A beat, the window's move included, stays well inside the beat (0.4 s at 1.5).
    expect(worst).toBeLessThan(r.beatMs / 2);
  });

  it("the debug menu: a jump puts him at the place, on open ground; the pace sets the beat", () => {
    const r = room(), list = jumpList();
    expect(list[0]!.name).toBe("The Fixer's door");
    const i = list.findIndex((j) => j.name === "The burnt streets");
    expect(i).toBeGreaterThan(0);
    r.debug(`jump:${i}`);
    const at = list[i]!.at, c = r.state.city;
    expect(Math.max(Math.abs(c.x - at[0]), Math.abs(c.y - at[1]))).toBeLessThan(40);
    expect(r.state.game.board.passable(r.state.game.players[0]!.pos, Mover.Walker)).toBe(true);
    expect(r.storyView().citywalk!.district).toBe("The burnt streets");
    r.debug("pace:1");
    expect(r.beatMs).toBe(600);
    r.debug("pace:1.75");
    expect(Math.round(r.beatMs)).toBe(343);
  });
});
