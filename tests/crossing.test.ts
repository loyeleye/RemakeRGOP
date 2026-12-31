import { describe, expect, it } from "vitest";
import { ALL_DAY, CROSSING, DOOR_LIGHTS, GUTTER_LIGHTS, NO_DAY, freeAt, startsFull, type CrossDay } from "../src/engine/crossing.js";
import { TICK_MS } from "../src/engine/game.js";
import { CrossingRoom } from "../src/server/crossing.js";
import { crossStandIn, type CrossPlan } from "./crossing-bot.js";

const secs = (s: number) => Math.round((s * 1000) / TICK_MS);
const room = (day: CrossDay = NO_DAY) => {
  const r = new CrossingRoom({ every: () => () => {} }, () => 3);
  r.day = structuredClone(day);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};
const play = (day: CrossDay, plan: CrossPlan, losses = 1) => {
  const r = room(day);
  r.bot = crossStandIn(plan);
  let nearest = 999;
  for (let i = 0; i < 3000 && !r.botView().end && r.losses.length < losses; i++) r.onTick(), (nearest = Math.min(nearest, r.nearest));
  return { r, nearest };
};
type Inner = { off: { x: number; y: number; state: string; face: number; eye: number }[]; setLantern(o: boolean): void; doors: { level: number; state: string }[] };
const inner = (r: CrossingRoom) => r as unknown as Inner;

describe("the crossing at night (rough)", () => {
  it("is one street: five quarters of three door-lights, four lights in each quarter's gutters, the gate and the lift west, the lamps east", () => {
    expect(DOOR_LIGHTS.length).toBe(15);
    expect(GUTTER_LIGHTS.length).toBe(20);
    for (const q of CROSSING.quarters) expect(DOOR_LIGHTS.filter((d) => d.q === q.id).length).toBe(3);
    expect(CROSSING.quarters.map((q) => q.id)).toEqual(["fixer", "lamps", "bazaar", "hunters", "edge"]);
    expect(CROSSING.gate.x).toBeLessThan(CROSSING.quarters[0]!.x0);
    expect(CROSSING.lamps.x).toBeGreaterThan(CROSSING.quarters[4]!.x1);
  });

  it("the day sets the door-lights: the edge watch's round, and the Fixer's row by how many places he helped", () => {
    const full = (d: CrossDay, q: string) => startsFull(d).filter((f, i) => f && DOOR_LIGHTS[i]!.q === q).length;
    expect(startsFull(NO_DAY).every((f) => !f)).toBe(true);
    expect(full({ ...NO_DAY, helped: { ...NO_DAY.helped, edge: true } }, "edge")).toBe(3);
    expect(full({ ...NO_DAY, helped: { ...NO_DAY.helped, pickers: true } }, "fixer")).toBe(1);
    expect(full({ ...NO_DAY, helped: { ...NO_DAY.helped, pickers: true, fallen: true, halls: true } }, "fixer")).toBe(2);
    expect(full(ALL_DAY, "fixer")).toBe(3);
    expect(full(ALL_DAY, "bazaar") + full(ALL_DAY, "lamps")).toBe(0);
  });

  it("how far out he takes one: the lamps with the fire high; steady, 12 beyond or the first lit post", () => {
    expect(freeAt({ ...NO_DAY, fire: "high" })).toBe(CROSSING.lamps.x);
    expect(freeAt(NO_DAY)).toBe(CROSSING.lamps.x + 12);
    expect(freeAt({ ...NO_DAY, posts: [true, false] })).toBe(CROSSING.posts[0]![0]);
  });

  it("left alone they cross west eating the door-lights, and one reaching the small gate loses it", () => {
    const r = room();
    for (let i = 0; i < 2000 && !r.losses.length; i++) r.onTick();
    expect(r.lossAt[0]?.why).toBe("gate");
    expect(r.times.eat).toBeDefined();
    expect(r.times.dead).toBeDefined();
  });

  it("his open lantern brings one to him, and it has him only after its turn and held gaze", () => {
    const r = room(), q = inner(r);
    for (let i = 0; i < secs(CROSSING.offspring.after) + 2; i++) r.onTick();
    const o = q.off[1]!;
    (r as unknown as { put(p: [number, number]): void }).put([Math.round(o.x - 5), 10]);
    q.setLantern(true);
    const eyes: number[] = [];
    for (let i = 0; i < 40 && !r.losses.length; i++) r.onTick(), eyes.push(q.off[1]!.eye);
    expect(r.losses).toEqual(["caught"]);
    expect(Math.max(...eyes)).toBeGreaterThan(CROSSING.offspring.eye.ticks);
  });

  it("a light banked into a door-light brings it to full and it flares", () => {
    const r = room(), q = inner(r);
    const d = DOOR_LIGHTS[14]!;
    expect(q.doors[14]!.level).toBeLessThan(1);
    const g = (r as unknown as { game: { wisps: { id: number; pos: { x: number; y: number } }[]; away: Map<number, number> } }).game;
    g.away.delete(0);
    g.wisps[0]!.pos = { x: d.x, y: d.y + (d.y === 2 ? 1 : -1) } as never;
    r.onTick();
    expect(q.doors[14]!.level).toBe(1);
    expect(r.botView().doors[14]!.flare).toBe(true);
  });

  it("with nothing helped, fire steady and no posts, the stand-in that lures and feeds wins it, none nearer the gate than the lamp line", () => {
    const { r, nearest } = play(NO_DAY, { lure: true, feed: true, order: "west" });
    expect(r.botView().end).toBe(true);
    expect(r.losses).toEqual([]);
    expect(r.times.fed).toBeDefined();
    expect(nearest).toBeGreaterThan(CROSSING.quarters[0]!.x1);
  });

  it("luring alone loses at the gate", () => {
    for (const order of ["east", "west"] as const) expect(play(NO_DAY, { lure: true, feed: false, order }).r.losses).toEqual(["gate"]);
  });

  it("with everything helped, the fire high and both posts lit, it is won with the Fixer's row never reached", () => {
    const { r, nearest } = play(ALL_DAY, { lure: true, feed: true, order: "west" });
    expect(r.botView().end).toBe(true);
    expect(nearest).toBeGreaterThan(CROSSING.quarters[0]!.x1);
  });

  it("out of warmth in the dark strip he is sent back to the outer lamps, and the one he was leading turns west again", () => {
    const r = room(), q = inner(r);
    (r as unknown as { put(p: [number, number]): void }).put([165, 10]);
    Object.assign(q.off[0]!, { x: 160, y: 9.5, state: "hunt", eye: -1 });
    q.setLantern(false);
    q.off[0]!.state = "hunt";
    (r as unknown as { warmth: number }).warmth = 0.01;
    q.off[0]!.x = 140;
    r.onTick();
    expect(r.botView().rook.x).toBe(CROSSING.lamps.x - 1);
    expect(r.losses).toEqual([]);
  });

  it("behind the panel's \"meals\": each meal adds 0.1 to its paces; off, nothing changes", () => {
    const r = room();
    const q = r as unknown as { off: { meals: number }[]; sp(o: { meals: number }, base: number): number };
    q.off[0]!.meals = 3;
    expect(q.sp(q.off[0]!, CROSSING.offspring.hunt)).toBe(CROSSING.offspring.hunt);
    r.debug("meals");
    expect(r.meals).toBe(true);
    q.off[0]!.meals = 3;
    expect(q.sp(q.off[0]!, CROSSING.offspring.hunt)).toBeCloseTo(CROSSING.offspring.hunt + 0.3);
    // The capped step the gameplay thread tried: +0.05 a meal, never past 0.95.
    Object.assign(r, { perMeal: 0.05, mealCap: 0.95 });
    q.off[0]!.meals = 20;
    expect(q.sp(q.off[0]!, CROSSING.offspring.hunt)).toBe(0.95);
  });

  it("feeding alone doesn't win it", () => {
    const { r } = play(NO_DAY, { lure: false, feed: true });
    expect(r.losses).toEqual(["gate"]);
    expect(r.times.fed).toBeDefined();
  });

  it("the panel starts it again with what the day hands it", () => {
    const r = room();
    r.debug("help:all");
    expect(Object.values(r.day.helped).every(Boolean)).toBe(true);
    expect(r.botView().doors.filter((d) => d.level >= 1).length).toBe(6);
    r.debug("fire:high");
    expect(r.botView().freeAt).toBe(CROSSING.lamps.x);
    r.debug("help:none");
    expect(r.botView().doors.every((d) => d.level < 1)).toBe(true);
  });
});
