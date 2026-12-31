import { describe, expect, it } from "vitest";
import { roadwalkPieces } from "../src/client/roadwalk-ground.js";
import { COLD, EGG, HOUSES, ROADWALK_ROWS, ROAD_X, SITES, SLEEPERS, TRAIL, YARD } from "../src/engine/roadwalk.js";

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

  it("the houses are no maze: anywhere within 10 tiles costs at most 5 extra to walk to, bar a few that cost up to 8 (Ladi, 31 Dec)", () => {
    // The board from the yard's gate to its north end, as it is and without the houses that were not hulks before.
    const X0 = ROAD_X - 20, W = 64, H = YARD.y0 + 1, id = (x: number, y: number) => y * W + x;
    const now = new Uint8Array(W * H).fill(1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ROADWALK_ROWS[y]![x + X0] === ".") now[id(x, y)] = 0;
    const before = now.slice();
    for (const [x0, y0, x1, y1] of HOUSES) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) before[id(x - X0, y)] = 0;
    /** Walking distances from `s`, a diagonal step 1.41 and never past a corner. */
    const walk = (g: Uint8Array, s: number) => {
      const d = new Float64Array(W * H).fill(99), ring: number[][] = [[s]];
      d[s] = 0;
      for (let k = 0; k < ring.length && k < 34 * 8; k++)
        for (const i of ring[k] ?? []) {
          const x = i % W, y = (i / W) | 0;
          if (Math.floor(d[i]! * 8) < k) continue;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const a = x + dx, b = y + dy;
              if ((!dx && !dy) || a < 0 || b < 0 || a >= W || b >= H || g[id(a, b)] || (dx && dy && (g[id(a, y)] || g[id(x, b)]))) continue;
              const n = d[i]! + (dx && dy ? Math.SQRT2 : 1), j = id(a, b);
              if (n < d[j]! - 1e-9) (d[j] = n), (ring[Math.floor(n * 8)] ??= []).push(j);
            }
        }
      return d;
    };
    let pairs = 0, over = 0, worst = 0;
    for (let s = 0; s < W * H; s++) {
      if (now[s]) continue;
      const x = s % W, y = (s / W) | 0, d = walk(now, s), was = walk(before, s);
      for (let b = Math.max(0, y - 10); b <= Math.min(H - 1, y + 10); b++)
        for (let a = Math.max(0, x - 10); a <= Math.min(W - 1, x + 10); a++) {
          if (now[id(a, b)]) continue;
          const p = Math.abs(a - x), q = Math.abs(b - y), direct = Math.max(p, q) + (Math.SQRT2 - 1) * Math.min(p, q);
          // (The old camp and the wrecks had longer ways in already.)
          if (was[id(a, b)]! - direct > 5) continue;
          pairs++;
          const extra = d[id(a, b)]! - direct;
          if (extra > 5) over++;
          worst = Math.max(worst, extra);
        }
    }
    expect(worst).toBeLessThanOrEqual(8);
    expect(over / pairs).toBeLessThan(0.005);
  }, 30000);

  it("no house stands on the street, a light, a find or a site", () => {
    const solid = (x: number, y: number) => HOUSES.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
    for (let y = 0; y < YARD.y0; y++) for (let x = ROAD_X - 2; x <= ROAD_X + 2; x++) expect(solid(x, y)).toBe(false);
    for (const [x, y] of [...SLEEPERS, ...SITES.flatMap((s) => [s.stop, s.edge]), COLD.her]) expect(solid(x, y), `${x},${y}`).toBe(false);
    for (const f of TRAIL) expect(solid(...(f.take ?? f.at)), f.id).toBe(false);
  });
});
