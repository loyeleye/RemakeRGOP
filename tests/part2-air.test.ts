import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PART2_BEDS, p2AirOf } from "../src/client/part2-beds.js";
import { hasOwnTune } from "../src/client/part2-music.js";
import type { StoryView } from "../src/engine/protocol.js";
import { RUN1 } from "../src/engine/run1.js";

const st = (v: object) => ({ run: "x", run1: {}, ...v }) as unknown as StoryView;

describe("Part 2 and 3's air", () => {
  it("creaks in run 1 and nowhere else, though other rooms borrow run 1's dark", () => {
    expect(p2AirOf(st({ run: RUN1.title }))).toEqual({ bed: null, creak: true });
    for (const k of ["roadwalk", "beacon", "crossing", "streetNight", "house", "wayside", "border", "city"]) expect(p2AirOf(st({ [k]: {} })).creak, k).toBe(false);
  });
  it("gives each dark room without the creak a bed of its own", () => {
    const bed = (k: string) => p2AirOf(st({ [k]: {} })).bed;
    expect(["roadwalk", "beacon", "border", "wayside", "crossing", "streetNight", "house", "city"].map(bed)).toEqual(["walk", "road", "road", "dusk", "city", "city", "city", "city"]);
  });
  it("ships the open walk's three sounds, with an uneven gap between far calls", () => {
    const pack = JSON.parse(readFileSync("public/audio/walk.pack.json", "utf8")) as Record<string, string>;
    expect(Object.keys(pack).sort()).toEqual(["walk-call", "walk-frost", "walk-islands"]);
    for (const b of Object.values(pack)) expect(Buffer.from(b, "base64").length).toBeGreaterThan(100_000);
    expect(PART2_BEDS.walk.gap[1]).toBeGreaterThan(PART2_BEDS.walk.gap[0] * 2);
  });
  it("keeps the Kindling's music out of the walks with a tune of their own", () => {
    expect(["daywalk", "arrival"].map((k) => hasOwnTune(st({ [k]: {} })))).toEqual([true, true]);
    expect(["pond", "hub"].map((k) => hasOwnTune(st({ [k]: {} })))).toEqual([false, false]);
  });
});
