import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { unsaidName } from "../src/client/part2.js";

type Room = Parameters<typeof unsaidName>[1];
const both = (st: object | null, unsaid = false) => ["Solenne", "Fen"].map((w) => unsaidName(w, st as Room, unsaid));

describe("Part 2's names before camp 2", () => {
  it("hides hers and the boy's on both walks, in every room and between rooms, however they were opened", () => {
    expect(both({ daywalk: {} })).toEqual(["???", "The boy"]);
    expect(both({ roadwalk: {} })).toEqual(["???", "The boy"]);
    expect(both({ wayside: {} })).toEqual(["???", "The boy"]);
    expect(both({}, true)).toEqual(["???", "The boy"]);
    expect(both(null, true)).toEqual(["???", "The boy"]);
    expect(unsaidName("Solenne", { fight: {} } as Room, false)).toBe("???");
  });

  it("shows each from the line that says it at camp 2, and leaves everyone else alone", () => {
    expect(both({ wayside: { camp: { fen: true } } }, true)).toEqual(["???", undefined]);
    expect(both({ wayside: { camp: { fen: true, her: true } } }, true)).toEqual([undefined, undefined]);
    expect(both({})).toEqual([undefined, undefined]);
    expect(unsaidName("Rook", { daywalk: {} } as Room, true)).toBeUndefined();
  });

  it("is what the captions and the tags over their heads both ask", () => {
    for (const f of ["main", "view3d"]) expect(readFileSync(`src/client/${f}.ts`, "utf8")).toMatch(/unsaidName\(/);
  });
});
