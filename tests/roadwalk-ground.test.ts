import { describe, expect, it } from "vitest";
import { roadwalkPieces } from "../src/client/roadwalk-ground.js";
import { COLD, EGG, ROADWALK_ROWS, ROAD_X, YARD } from "../src/engine/roadwalk.js";

describe("the open walk's ground", () => {
  it("something stands on every solid tile, and nothing on ground he can walk on", () => {
    const P = roadwalkPieces(), dressed = new Set<string>(), key = (x: number, y: number) => `${x},${y}`;
    for (const [x, y] of [...P.yard, ...P.camp, ...P.hull]) dressed.add(key(x, y));
    for (const h of P.hulks) for (let y = h.y0; y <= h.y1; y++) for (let x = h.x0; x <= h.x1; x++) dressed.add(key(x, y));
    for (const k of dressed) {
      const [x, y] = k.split(",").map(Number) as [number, number];
      expect(ROADWALK_ROWS[y]![x], k).toBe("#");
    }
    // What is drawn as its own piece: the yard's cage, stake and carts, the camp's fire ring, the milestone, the cold fires, the egg's stones, arches and cart.
    const E = ROAD_X - 20, own = new Set([...EGG.stones, ...EGG.arches, ...EGG.cart, EGG.fireStone, EGG.penStone, [E + 17, 33] as const].map(([x, y]) => key(x, y)));
    const by3 = (x: number, y: number, [a, b]: readonly [number, number]) => Math.abs(x - a) <= 1 && Math.abs(y - b) <= 1;
    ROADWALK_ROWS.forEach((r, y) =>
      [...r].forEach((c, x) => {
        if (c !== "#" || dressed.has(key(x, y)) || own.has(key(x, y))) return;
        const inYard = x > YARD.x0 && x < YARD.x1 && y > YARD.y0 && y < YARD.y1;
        expect(inYard || by3(x, y, COLD.at) || by3(x, y, EGG.brazier) || by3(x, y, [E + 29, 48]), `${x},${y} has nothing on it`).toBe(true);
      }),
    );
    expect(P.hulks.length).toBeGreaterThan(20);
  });
});
