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

  it("her spot is refused in the ward's cone, and picked once", () => {
    const r = room();
    const q = r as unknown as { game: { players: { pos: { x: number; y: number }; prev: { x: number; y: number } }[] } };
    q.game.players[0]!.pos = q.game.players[0]!.prev = { x: S.ward.at[0] + 2, y: S.ward.at[1] + 8 };
    r.pickSpot();
    expect(r.botView().solenne.spot).toBeNull();
    q.game.players[0]!.pos = q.game.players[0]!.prev = { x: 10, y: 5 };
    r.pickSpot();
    expect(r.botView().solenne.spot).toEqual({ x: 10, y: 5 });
  });

  it("left alone the nightshades press them, they shine and are taken, and more than three taken starts it again", () => {
    const r = room();
    const v = play(r);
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

  it("the stand-in wins with 8 and with 4 in the doorway: her spot, a lure to her, and her hold (brief, proof 6)", () => {
    for (const brought of [8, 4])
      for (const park of [false, true]) {
        const r = room();
        r.setDay({ brought });
        r.bot = streetStandIn({ spot: { x: 10, y: 5 }, park, relure: false });
        const v = play(r);
        expect(v.end, `${brought} ${park}`).toBe(true);
        expect(r.storyView().streetNight!.kept).toBeGreaterThan(0);
        // Her hold begins, and nobody is across before it ends (the 15 s is short of the walk, see the report).
        expect(r.times.hold).toBeGreaterThan(0);
        expect(r.times["first-safe"]!).toBeGreaterThan(r.times.hold! + T(S.solenne.hold) - 1);
      }
  });

  it("a parked light in the doorway keeps the nightshades off", () => {
    const r = room();
    r.bot = streetStandIn({ spot: { x: 10, y: 5 }, park: true, relure: false });
    play(r);
    expect(r.times.cleared).toBeGreaterThan(0);
  });
});
