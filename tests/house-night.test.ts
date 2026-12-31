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
type Inner = { setLantern(o: boolean): void; put(id: number, p: [number, number]): void; off: { x: number; y: number; where: string; state: string; target: number; eye: number; meals: number }[] };
const inner = (r: HouseNightRoom) => r as unknown as Inner;
const play = (plan: NightPlan, ticks = 1500, losses = 4) => {
  const r = room();
  r.bot = nightStandIn(plan);
  for (let i = 0; i < ticks && !r.botView().end && r.botView().losses.length < losses; i++) r.onTick();
  return r;
};

describe("the house at night (rough)", () => {
  it("sets the rooms for the night: every shutter open, the cellar barred, ten lights asleep along the hall's sides, the three on the roof", () => {
    const r = room(), s = r.state, b = s.game.board;
    expect(SHUTTERS.every((sh) => b.passable({ x: sh.at[0], y: sh.at[1] }, 0 as never) || b.tiles[sh.at[1] * b.width + sh.at[0]] !== 1)).toBe(true);
    expect(s.cellarOpen).toBe(false);
    expect(s.asleep.size).toBe(NIGHT.beds.length);
    const v = r.botView();
    expect(v.asleep.map((a) => [a.x, a.y]).sort()).toEqual([...NIGHT.beds].map((b) => [...b]).sort());
    // Five a side, away from the rows.
    expect(v.asleep.filter((a) => a.x < HOUSE.cols[0]!).length).toBe(5);
    expect(v.asleep.filter((a) => a.x > HOUSE.cols[4]!).length).toBe(5);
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
    expect(r.botView()).toMatchObject({ part: "A", lost: false });
    expect(r.botView().asleep.length).toBe(NIGHT.beds.length);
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

  it("his open lantern beside a sleeping light wakes it where it lies; it holds the one that eats it a while, and it is faster for it", () => {
    const r = room(), q = inner(r);
    const [x, y] = NIGHT.beds[4]!;
    q.put(1, [x + 1, y]);
    q.setLantern(true);
    r.onTick();
    q.setLantern(false);
    expect(r.botView().asleep.some((a) => a.x === x && a.y === y)).toBe(false);
    // Only that one: the next along the side is still asleep.
    expect(r.botView().asleep.length).toBe(NIGHT.beds.length - 1);
    q.put(1, [3, 21]);
    let ate = -1, from = -1;
    for (let i = 0; i < secs(40) && ate < 0; i++) {
      r.onTick();
      const o = q.off.find((o) => o.state === "eat" || o.meals > 0);
      if (o && from < 0 && o.state === "eat") from = r.botView().tick;
      if (o?.meals) ate = r.botView().tick;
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

  it("the stand-in wins it waking any 4 to 8 before the climb, with 10 seconds spare at the lever at 6", () => {
    for (const wake of [4, 5, 6, 7, 8]) {
      const r = play({ bait: true, wake });
      // Eight woken leaves two for E: thin, and the first try may go; the try from the lever has four.
      expect(r.losses.length).toBeLessThanOrEqual(wake === 8 ? 1 : 0);
      expect(r.botView().end).toBe(true);
      expect(r.botView().through).toBe(NIGHT.follow);
    }
    const r = room();
    r.bot = nightStandIn({ bait: true, wake: 6, dawdle: secs(10) });
    for (let i = 0; i < 400 && !r.botView().lensShut && !r.losses.length; i++) r.onTick();
    expect(r.botView().lensShut).toBe(true);
    expect(r.losses).toEqual([]);
  });

  it("bait alone doesn't win A", () => {
    const r = play({ bait: true, wake: 0 }, 600, 2);
    expect(r.times.lens).toBeUndefined();
    expect(r.lossAt.every((l) => l.part === "A")).toBe(true);
  });

  it("the two wait on the roof until he is back in the hall, so E needs its lights", () => {
    for (const wake of [6, 7]) expect(play({ bait: true, wake }).losses).toEqual([]);
    const none = play({ bait: true, wake: 6, wakeE: 0 }, 1500, 2);
    expect(none.botView().end).toBe(false);
    expect(none.lossAt.every((l) => l.part === "E")).toBe(true);
    // They come down a beat after he steps into the hall, not before.
    const r = play({ bait: true, wake: 6 });
    expect(r.times.back! - r.times.E!).toBe(secs(NIGHT.awayAfter));
  });

  it("the stair can't be waited out: they come back at the cap if he stays on the roof", () => {
    const r = room();
    r.bot = nightStandIn({ bait: true, wake: 6 });
    for (let i = 0; i < 600 && !r.botView().lensShut; i++) r.onTick();
    const lever = r.botView().tick;
    r.bot = () => ({});
    for (let i = 0; i < secs(NIGHT.awayCap + 5) && r.times.back === undefined; i++) r.onTick();
    expect(r.times.E).toBeUndefined();
    expect(r.times.back).toBe(lever + secs(NIGHT.awayCap));
  });

  it("a try from the lever always has at least four asleep in the hall", () => {
    // Eight woken before the climb leaves two asleep; lost after the lens, the try from there has four.
    const r = room();
    r.bot = nightStandIn({ bait: true, wake: 8 });
    for (let i = 0; i < 600 && !r.botView().lensShut; i++) r.onTick();
    expect(r.botView().asleep.length).toBe(2);
    (r as unknown as { lose(why: string): void }).lose("reached");
    for (let i = 0; i < secs(NIGHT.lost) + 1; i++) r.onTick();
    expect(r.state.lensShut).toBe(true);
    expect(r.botView().asleep.length).toBe(NIGHT.keepAtLeast);
  });

  it("the lantern held open at the cellar door past the flash brings one over the roof into the south ring", () => {
    const short = play({ bait: true, wake: 6, linger: 2 });
    expect(short.times.over).toBeUndefined();
    expect(short.botView().end).toBe(true);
    const long = play({ bait: true, wake: 6, linger: secs(6) }, 1500, 1);
    expect(long.times.over).toBeDefined();
    expect(long.losses.length).toBe(1);
  });
  it("each light eaten adds 0.05 to its paces, never past 0.95 (Ladi, 31 Dec: small step, limited)", () => {
    const r = room();
    const q = r as unknown as { speed(o: { meals: number; plus: number }, base: number): number };
    expect(q.speed({ meals: 2, plus: 0 }, NIGHT.offspring.pace)).toBeCloseTo(NIGHT.offspring.pace + 0.1);
    expect(q.speed({ meals: 7, plus: 0.1 }, NIGHT.offspring.hunt)).toBe(0.95);
  });
});
