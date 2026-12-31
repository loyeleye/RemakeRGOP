import { describe, expect, it } from "vitest";
import { TICK_MS } from "../src/engine/game.js";
import { shrineById } from "../src/engine/maps.js";
import { STREET_NIGHT, STREET_NIGHT_ROWS, inDoorway, inWard } from "../src/engine/street-night.js";
import { StreetNightRoom } from "../src/server/street-night.js";
import { streetStandIn } from "./street-night-bot.js";

const S = STREET_NIGHT;
const T = (s: number) => Math.round((s * 1000) / TICK_MS);
const room = (seed = 1) => {
  const r = new StreetNightRoom({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};
const play = (r: StreetNightRoom, most = 600) => {
  for (let t = 0; t < most; t++) {
    r.onTick();
    const v = r.botView();
    if (v.end || v.losses.length) break;
  }
  return r.botView();
};

describe("the street outside the house at night (rough)", () => {
  it("the board: the house along the north, the cellar door, the doorway's recess, the ward's post; the ward's cone", () => {
    const sh = shrineById(S.shrine);
    expect([sh.board.width, sh.board.height]).toEqual([S.w, S.h]);
    expect(STREET_NIGHT_ROWS[S.cellar[1]]![S.cellar[0]]).toBe(".");
    expect(STREET_NIGHT_ROWS[S.start[1]]![S.start[0]]).toBe(".");
    for (let x = S.doorway.x; x < S.doorway.x + S.doorway.w; x++) expect(STREET_NIGHT_ROWS[S.h - 2]![x]).toBe(".");
    expect(STREET_NIGHT_ROWS[S.ward.at[1]]![S.ward.at[0]]).toBe("#");
    expect(inWard({ x: S.ward.at[0] + 2, y: S.ward.at[1] + 8 })).toBe(true);
    expect(inWard({ x: 10, y: 5 })).toBe(false);
  });

  it("the day hands it: 8 in the doorway, 6 with the hunters' yard helped, 4 with both", () => {
    expect(inDoorway({ brought: 8, hunters: false, edge: false })).toBe(8);
    expect(inDoorway({ brought: 8, hunters: true, edge: false })).toBe(6);
    expect(inDoorway({ brought: 8, hunters: true, edge: true })).toBe(4);
    const r = room();
    r.debug("hunters");
    r.debug("edge");
    expect(r.botView().people).toHaveLength(4);
  });

  it("her two places are her own: out of the ward's cone, none near the doorway; she walks her side once, a moment at each, and waits at the last", () => {
    const door = { x: S.doorway.x + (S.doorway.w - 1) / 2, y: S.h - 2.5 };
    for (const [x, y] of S.solenne.places) {
      expect(STREET_NIGHT_ROWS[y]![x], `${x},${y}`).toBe(".");
      expect(inWard({ x, y }), `${x},${y}`).toBe(false);
      expect(Math.hypot(x - door.x, y - door.y), `${x},${y}`).toBeGreaterThanOrEqual(12);
    }
    // B lies beside his people's lane, near its middle (6 to 7 tiles off it).
    const [bx, by] = S.solenne.places[1]!, [ax, ay] = S.people.to, dx = ax - door.x, dy = ay - door.y, L = Math.hypot(dx, dy);
    const off = Math.abs((dx * (by - door.y) - dy * (bx - door.x)) / L), along = ((bx - door.x) * dx + (by - door.y) * dy) / L / L;
    expect(off).toBeGreaterThan(5);
    expect(off).toBeLessThan(7.5);
    expect(along).toBeGreaterThan(0.35);
    expect(along).toBeLessThan(0.65);
    const r = room();
    r.bot = () => ({ to: { x: 44, y: 10 }, lantern: false });
    const seen: number[] = [];
    for (let i = 0; i < 120 && r.times.waits === undefined; i++) {
      r.onTick();
      const s = r.botView().solenne;
      if (s.x === s.spot.x && s.y === s.spot.y && seen[seen.length - 1] !== s.at) seen.push(s.at);
    }
    expect(seen).toEqual(S.solenne.tour);
    const last = S.solenne.tour[S.solenne.tour.length - 1]!, [px, py] = S.solenne.places[last]!;
    expect(r.botView().solenne).toMatchObject({ x: px, y: py, at: last, waiting: true });
    expect(r.storyView().streetNight!.solenne.places).toHaveLength(2);
  });

  it("she moves only once it is heading for another of her places, never at his approach", () => {
    const r = room();
    const q = r as unknown as { off: { x: number; y: number; state: string; face: number }; game: { players: { pos: { x: number; y: number }; prev: { x: number; y: number } }[] } };
    const last = S.solenne.tour[S.solenne.tour.length - 1]!;
    r.bot = () => ({ to: { x: 44, y: 10 }, lantern: false });
    for (let i = 0; i < 80; i++) r.onTick();
    expect(r.botView().solenne).toMatchObject({ waiting: true, at: last });
    // He walks to A with his lantern open: she stays.
    const [ax, ay] = S.solenne.places[0]!;
    q.game.players[0]!.pos = q.game.players[0]!.prev = { x: ax + 1, y: ay - 2 };
    r.bot = () => ({ lantern: true });
    r.onTick();
    expect(r.botView().solenne.at).toBe(last);
    // Hunting, near A but heading away from it: she stays.
    Object.assign(q.off, { x: ax + 3, y: ay - 11, state: "hunt", face: 0 });
    r.onTick();
    expect(r.botView().solenne.at).toBe(last);
    // Within 12 of A and heading for it: she walks to A.
    Object.assign(q.off, { x: ax + 3, y: ay - 11, state: "hunt", face: Math.atan2(11, -3) });
    r.onTick();
    expect(r.botView().solenne.at).toBe(0);
    expect(r.times.moves).toBeDefined();
  });

  it("the one its eye falls on stops where they stand, and it comes at its hunting pace, lost before it touches them", () => {
    const r = room();
    const q = r as unknown as { off: { x: number; y: number; state: string; target: number; until: number; eye: number }; people: { x: number; y: number; state: string }[]; game: { tick: number } };
    r.bot = () => ({ to: { x: 44, y: 5 }, lantern: false });
    for (let i = 0; i < 3; i++) r.onTick();
    const p = q.people[0]!;
    p.state = "walk";
    (p.x = 26), (p.y = 14);
    Object.assign(q.off, { x: 30, y: 9, state: "turn", target: 0, eye: 0, until: q.game.tick + S.offspring.turn });
    const at = { x: p.x, y: p.y };
    let reached = -1, last = { x: q.off.x, y: q.off.y }, fastest = 0;
    for (let i = 0; i < 40 && reached < 0; i++) {
      r.onTick();
      if (r.botView().lost) reached = i;
      else {
        expect(r.storyView().streetNight!.people[0]!.still).toBe(true);
        fastest = Math.max(fastest, Math.hypot(q.off.x - last.x, q.off.y - last.y));
        last = { x: q.off.x, y: q.off.y };
      }
    }
    expect({ x: p.x, y: p.y }).toEqual(at);
    expect(r.botView().lost).toBe("reached");
    expect(fastest).toBeLessThanOrEqual(S.offspring.hunt + 0.01);
    // Never touched: its edge is still `reach` off.
    expect(Math.hypot(p.x - q.off.x, p.y - q.off.y) - S.offspring.size / 2).toBeGreaterThan(S.offspring.reach - 0.05);
  });

  it("his lantern outranks a person: open near it, it turns on him and the person walks on", () => {
    const r = room();
    const q = r as unknown as { off: { x: number; y: number; state: string; target: number; until: number; eye: number }; people: { x: number; y: number; state: string }[]; game: { tick: number; players: { pos: { x: number; y: number }; prev: { x: number; y: number } }[] } };
    r.bot = () => ({ lantern: false });
    for (let i = 0; i < 3; i++) r.onTick();
    const p = q.people[0]!;
    (p.state = "walk"), (p.x = 26), (p.y = 14);
    Object.assign(q.off, { x: 30, y: 9, state: "turn", target: 0, eye: 0, until: q.game.tick + S.offspring.turn });
    q.game.players[0]!.pos = q.game.players[0]!.prev = { x: 35, y: 8 };
    r.bot = () => ({ lantern: true });
    r.onTick();
    expect(q.off.state).toBe("hunt");
    expect(r.storyView().streetNight!.people[0]!.still).toBeUndefined();
  });

  it("shut while it hunts him near her waiting light, it turns on hers and she holds it", () => {
    const r = room();
    const q = r as unknown as { off: { x: number; y: number; state: string }; game: { players: { pos: { x: number; y: number }; prev: { x: number; y: number } }[] } };
    r.bot = () => ({ to: { x: 44, y: 10 }, lantern: false });
    for (let i = 0; i < 80; i++) r.onTick();
    const [ax, ay] = S.solenne.places[S.solenne.tour[S.solenne.tour.length - 1]!]!;
    Object.assign(q.off, { x: ax + 9, y: ay - 3, state: "hunt" });
    q.game.players[0]!.pos = q.game.players[0]!.prev = { x: ax + 15, y: ay - 6 };
    r.bot = () => ({ lantern: false });
    r.onTick();
    expect(q.off.state).toBe("toher");
    for (let i = 0; i < 30 && !r.botView().solenne.holding; i++) r.onTick();
    expect(r.botView().solenne.holding).toBe(true);
  });

  it("the ward's cone lies across the straight way from the doorway to her side street, and his open lantern in it flares it and costs a person", () => {
    const [sx, sy] = S.solenne.places[0]!, d = { x: S.doorway.x + 1.5, y: S.h - 4 };
    let crossed = false;
    for (let k = 0; k <= 40; k++) if (inWard({ x: d.x + ((sx - d.x) * k) / 40, y: d.y + ((sy - 1 - d.y) * k) / 40 })) crossed = true;
    expect(crossed).toBe(true);
    // The way round, by the north between its post and the house, is out of it.
    for (let x = 1; x < S.w - 1; x++) expect(inWard({ x, y: S.house.y1 + 2 }), `${x}`).toBe(false);
    const r = room();
    const q = r as unknown as { game: { players: { pos: { x: number; y: number }; prev: { x: number; y: number } }[] } };
    q.game.players[0]!.pos = q.game.players[0]!.prev = { x: S.ward.at[0], y: S.ward.at[1] + 6 };
    r.bot = () => ({ lantern: true });
    r.onTick();
    expect(r.times.flare).toBeDefined();
    expect(r.storyView().streetNight!.ward.flare).toBe(true);
    expect(r.botView().people.filter((p) => p.state === "shine")).toHaveLength(1);
  });

  it("a lit loose light is food: it goes for one it can see before people, eats it where it lies, it is gone, and its paces go up 0.05", () => {
    const r = room();
    const q = r as unknown as { off: { x: number; y: number; state: string; meals: number }; game: { wisps: { id: number; pos: { x: number; y: number } }[]; away: Map<number, number> }; sp(b: number): number };
    expect(r.lightsFood).toBe(true);
    expect(q.sp(STREET_NIGHT.offspring.hunt)).toBe(STREET_NIGHT.offspring.hunt);
    r.bot = () => ({ lantern: false });
    // Wake one gutter light by hand, where it lies.
    const w = q.game.wisps[3]!;
    q.game.away.delete(w.id);
    (r as unknown as { sleeping: Map<number, unknown> }).sleeping.delete(w.id);
    r.onTick();
    expect(q.off.state).toBe("food");
    let ate = false;
    for (let i = 0; i < 200 && !ate; i++) r.onTick(), (ate = r.times["ate-light"] !== undefined);
    expect(r.times.eat).toBeDefined();
    expect(ate).toBe(true);
    expect(q.game.away.has(w.id)).toBe(true);
    expect(q.off.meals).toBe(1);
    expect(q.sp(STREET_NIGHT.offspring.hunt)).toBeCloseTo(STREET_NIGHT.offspring.hunt + 0.05);
    // Never past 0.95, against Rook's 1.
    q.off.meals = 30;
    expect(q.sp(STREET_NIGHT.offspring.hunt)).toBe(0.95);
    // The panel's "food" turns it off to compare.
    r.debug("food");
    expect(r.lightsFood).toBe(false);
  });

  it("left alone the nightshades press them, they shine and are taken, and more than three taken starts it again", () => {
    const r = room();
    const v = play(r, 2000);
    expect(v.losses).toEqual(["taken"]);
    expect(r.times.shone).toBeGreaterThan(0);
  });

  it("no loss without its turn and gaze first: it turns on one it sees before it goes for them", () => {
    const r = room();
    const q = r as unknown as { off: { x: number; y: number; state: string; until: number } };
    (q.off.x = S.doorway.x + 1), (q.off.y = S.h - 7);
    r.onTick();
    expect(q.off.state).toBe("turn");
    for (let i = 0; i < S.offspring.turn - 1; i++) r.onTick();
    expect(r.botView().losses).toEqual([]);
  });

  it("the stand-in wins at each of her places with 8 and with 4 in the doorway, with and without a parked light (brief, proof 6)", () => {
    for (const place of [0, 1])
      for (const park of [false, true])
        for (const brought of [8, 4]) {
        const r = room();
        r.setDay({ brought });
        r.bot = streetStandIn({ park, relure: true, place });
        const v = play(r, 1200);
        const at = `${S.solenne.names[place]} ${park} ${brought}`;
        expect(v.end, at).toBe(true);
        expect(v.losses, at).toEqual([]);
        expect(r.storyView().streetNight!.kept, at).toBeGreaterThan(0);
        expect(r.times[`hold-${S.solenne.names[place]}`], at).toBeGreaterThan(0);
        expect(r.times.flare, at).toBeUndefined();
        // The parked light keeps the nightshades off; without it, B (the short lure) costs fewer at the doorway than A.
        if (park) expect(r.storyView().streetNight!.taken, at).toBe(0);
        else if (place === 1) expect(r.storyView().streetNight!.taken, at).toBeLessThan(3);
      }
  });

  it("the first nightshade comes 20 s in; a parked light in the doorway keeps them off, and the view draws the line it is seen from", () => {
    const r = room();
    for (let i = 0; i < T(S.shades.first) - 1; i++) r.onTick();
    expect(r.times.shade).toBeUndefined();
    r.onTick();
    expect(r.times.shade).toBe(T(S.shades.first));
    const q = room();
    q.bot = streetStandIn({ park: true, relure: true });
    expect(q.storyView().streetNight!.notice).toBeUndefined();
    for (let i = 0; i < 60 && !q.storyView().streetNight!.notice; i++) q.onTick();
    expect(q.storyView().streetNight!.notice?.r).toBe(S.offspring.see * 2 + S.offspring.size / 2);
    play(q);
    expect(q.times.shade).toBeUndefined();
    expect(q.botView().end).toBe(true);
  });
});
