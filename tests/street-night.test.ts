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

  it("her spot is her own: a side street's mouth on the south side, near the west end, 20 or more from the doorway, out of the ward's cone; she walks there and stays", () => {
    const [sx, sy] = S.solenne.spot;
    expect(STREET_NIGHT_ROWS[sy]![sx]).toBe(".");
    expect(STREET_NIGHT_ROWS[sy + 1]![sx]).toBe(".");
    expect(sy).toBeGreaterThanOrEqual(S.h - 3);
    expect(Math.hypot(sx - (S.doorway.x + (S.doorway.w - 1) / 2), sy - (S.h - 2.5))).toBeGreaterThanOrEqual(20);
    expect(inWard({ x: sx, y: sy })).toBe(false);
    const r = room();
    r.bot = () => ({ to: { x: 44, y: 10 }, lantern: false });
    for (let i = 0; i < 60; i++) r.onTick();
    expect(r.botView().solenne).toMatchObject({ x: sx, y: sy, spot: { x: sx, y: sy } });
  });

  it("the ward's cone lies across the straight way from the doorway to her, and his open lantern in it flares it and costs a person", () => {
    const [sx, sy] = S.solenne.spot, d = { x: S.doorway.x + 1.5, y: S.h - 4 };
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

  it("the stand-in wins with 8 and with 4 in the doorway, with and without a parked light: round the ward to her, and her hold (brief, proof 6)", () => {
    for (const brought of [8, 4])
      for (const park of [false, true]) {
        const r = room();
        r.setDay({ brought });
        r.bot = streetStandIn({ park, relure: true });
        const v = play(r);
        expect(v.end, `${brought} ${park}`).toBe(true);
        expect(v.losses, `${brought} ${park}`).toEqual([]);
        expect(r.storyView().streetNight!.kept).toBeGreaterThan(0);
        expect(r.times.hold).toBeGreaterThan(0);
        expect(r.times.flare).toBeUndefined();
        // The way round costs time at the doorway: without the parked light the nightshades take some while he is away.
        if (!park) expect(r.storyView().streetNight!.taken).toBeGreaterThan(0);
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
