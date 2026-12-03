import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WALK_STEPS, nextStep } from "../src/client/walk-steps.js";

describe("the day walk's sampled footsteps", () => {
  it("the pack holds every step the page asks for, as .wav", () => {
    const pack = JSON.parse(readFileSync(new URL("../public/music/p2-daywalk-steps.pack.json", import.meta.url), "utf8")) as Record<string, string>;
    for (const [set, n] of Object.entries(WALK_STEPS.count)) for (let k = 1; k <= n; k++) expect(Buffer.from(pack[`p2-dw-${set}-${k}`] ?? "", "base64").subarray(0, 4).toString(), `${set} ${k}`).toBe("RIFF");
    expect(Object.keys(pack).length).toBe(15);
  });

  it("a walker never gets the same step twice running, and gets every one", () => {
    for (const who of ["rook", "her", "fen"] as const) {
      const n = WALK_STEPS.count[WALK_STEPS.who[who].set], seen = new Set<number>();
      let seed = 7, was = -1;
      const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 2147483648);
      for (let i = 0; i < 400; i++) {
        const k = nextStep(who, n, rnd);
        expect(k).not.toBe(was);
        expect(k).toBeGreaterThanOrEqual(0);
        expect(k).toBeLessThan(n);
        seen.add((was = k));
      }
      expect(seen.size).toBe(n);
    }
  });
});
