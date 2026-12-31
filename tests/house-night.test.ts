import { describe, expect, it } from "vitest";
import { HOUSE, NIGHT, RANKS_ON_ROOF, SHUTTERS } from "../src/engine/house.js";
import { TICK_MS } from "../src/engine/game.js";
import { HouseNightRoom } from "../src/server/house-night.js";
import { nightStandIn, type NightPlan } from "./house-night-bot.js";

const room = () => {
  const r = new HouseNightRoom({ every: () => () => {} }, () => 3);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};
const secs = (s: number) => Math.round((s * 1000) / TICK_MS);
type Inner = { setLantern(o: boolean): void; lay(n: number): void; put(id: number, p: [number, number]): void; off: { x: number; y: number; where: string; state: string; target: number; eye: number; meals: number }[] };
const inner = (r: HouseNightRoom) => r as unknown as Inner;
const play = (plan: NightPlan, ticks = 1500, losses = 4) => {
  const r = room();
  r.bot = nightStandIn(plan);
  for (let i = 0; i < ticks && !r.botView().end && r.botView().losses.length < losses; i++) r.onTick();
  return r;
};

describe("the house at night (rough)", () => {
  it("sets the rooms for the night: every shutter open, the cellar barred, ten lights asleep in the store, the three on the roof", () => {
    const r = room(), s = r.state, b = s.game.board;
    expect(SHUTTERS.every((sh) => b.passable({ x: sh.at[0], y: sh.at[1] }, 0 as never) || b.tiles[sh.at[1] * b.width + sh.at[0]] !== 1)).toBe(true);
    expect(s.cellarOpen).toBe(false);
    expect(s.asleep.size).toBe(NIGHT.lights);
    const v = r.botView();
    expect(v.store).toBe(NIGHT.lights);
    expect(v.carry).toBe(0);
    for (const [x, y] of RANKS_ON_ROOF) expect(s.game.players.some((p) => p.pos.x === x && p.pos.y === y)).toBe(true);
    // The head of the hall is the brightest: the child at the bell rope.
    expect(v.people[0]).toMatchObject({ x: HOUSE.bellRope[0], y: HOUSE.bellRope[1] });
    expect(v.offspring.every((o) => o.where === "out")).toBe(true);
  });

  it("left alone, they go for the head of the hall and the rows, and reach them in under 20 seconds; it starts again from A", () => {
    const r = room();
    for (let i = 0; i < secs(30) && !r.botView().losses.length; i++) r.onTick();
    expect(r.losses).toEqual(["reached"]);
    expect(r.lossAt[0]!.tick * TICK_MS).toBeLessThan(20000);
    for (let i = 0; i < secs(NIGHT.lost) + 1; i++) r.onTick();
    expect(r.botView()).toMatchObject({ part: "A", lost: false, store: NIGHT.lights });
  });

  it("his open lantern comes first: both hunt him, and one has him only after it has turned and held its gaze", () => {
    const r = room(), q = inner(r);
    for (let i = 0; i < secs(NIGHT.offspring.enterAfter) + 1; i++) r.onTick();
    q.put(1, [17, 12]);
    q.setLantern(true);
    let eyed = -1, caught = -1;
    for (let i = 0; i < 80 && caught < 0; i++) {
      r.onTick();
      const v = r.botView();
      if (eyed < 0 && v.offspring.some((o) => o.eye > 0)) eyed = v.tick;
      if (v.losses.length) caught = v.tick;
      if (i === 1) expect(v.offspring.every((o) => o.state === "hunt")).toBe(true);
    }
    expect(r.losses).toEqual(["caught"]);
    expect(caught - eyed).toBeGreaterThanOrEqual(NIGHT.offspring.eye.ticks);
  });

  it("a laid light holds the one that eats it for a while, and it is faster for it", () => {
    const r = room(), q = inner(r);
    // One light from the store into his bag, laid in the hall's south-west corner.
    const raw = r as unknown as { carried: number[]; asleep: Set<number> };
    raw.asleep.delete(0);
    raw.carried.push(0);
    r.state.game.away.set(0, 1e9);
    q.put(1, [10, 16]);
    q.lay(1);
    q.put(1, [3, 21]);
    let ate = -1, from = -1;
    for (let i = 0; i < secs(30) && ate < 0; i++) {
      r.onTick();
      const o = q.off[0]!;
      if (from < 0 && o.state === "eat") from = r.botView().tick;
      if (o.meals) ate = r.botView().tick;
    }
    expect(from).toBeGreaterThan(0);
    expect((ate - from) * TICK_MS).toBeGreaterThanOrEqual(NIGHT.offspring.eat * 1000 - TICK_MS);
  });

  it("the marks fill toward a third, four times as fast with his lantern open", () => {
    const r = room(), q = inner(r);
    q.put(1, [3, 2]);
    for (let i = 0; i < 10; i++) r.onTick();
    const m0 = r.botView().marks;
    q.setLantern(true);
    for (let i = 0; i < 10; i++) r.onTick();
    const m1 = r.botView().marks;
    expect((m1 - m0) / m0).toBeCloseTo(NIGHT.marks.open, 0);
  });

  it("the stair's door opens only with light on it: his lantern", () => {
    const r = room(), q = inner(r);
    q.put(1, [HOUSE.stairFoot[0], HOUSE.stairFoot[1]]);
    r.onTick();
    expect(r.storyView().house!.doors[1]!.open).toBe(false);
    q.setLantern(true);
    r.onTick();
    expect(r.storyView().house!.doors[1]!.open).toBe(true);
  });

  it("the stand-in wins it with bait and six laid lights, four kept back, and one flash at the cellar", () => {
    const r = play({ bait: true, lay: 6, keep: 4 });
    expect(r.losses).toEqual([]);
    expect(r.botView().end).toBe(true);
    expect(r.botView().through).toBe(NIGHT.follow);
    // Well inside the marks at the lens.
    expect(r.times.lens! * 0.6).toBeLessThan(NIGHT.marks.first);
  });

  it("bait alone or laid lights alone don't win A", () => {
    for (const plan of [{ bait: true, lay: 0, keep: 0 }, { bait: false, lay: 6, keep: 4 }]) {
      const r = play(plan, 600, 2);
      expect(r.times.lens).toBeUndefined();
      expect(r.lossAt.every((l) => l.part === "A")).toBe(true);
    }
  });

  it("with no lights kept back, E is lost, and it starts again from the lens", () => {
    const r = play({ bait: true, lay: 6, keep: 0, noWake: true }, 1500, 2);
    expect(r.lossAt.map((l) => l.part)).toEqual(["E", "E"]);
    expect(r.state.lensShut).toBe(true);
  });
});
