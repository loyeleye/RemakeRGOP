// Dark Harvest: the shape of its map. A square with a guild home in each corner, two bands of light
// that cross in an X, four dark quarters between them, and the Harvest Cart's clover of rails.
import { pt, type Board, type Pt } from "./board.js";

/** What the map is drawn from: how far out the homes are along each diagonal, and how far each loop of rail reaches. */
export interface HarvestPlan {
  home: number;
  rail: number;
}

/**
 * Dark Harvest's numbers. A wisp within `bank` tiles of a brazier is banked at once. Braziers out in
 * the quarters and at home are worth 1, the centre 2 and the cart 3. The cart's speed goes by the
 * points banked in it by everyone over the last `boostFor` ticks (about 10 s), counted before its own
 * tripling: `cartSteps` is [points, tiles a tick], so it walks at rest, runs on 2, and a golden wisp
 * (5) sends it off at 4.
 * In the dark a lamplighter sees `see` tiles round themselves and `seeWisp` round their guild's wisps.
 */
export const HARVEST = { bank: 1.5, home: 1, quarter: 1, centre: 2, cartWorth: 3, cartSteps: [[7, 6], [4, 4], [2, 2], [0, 1]], boostFor: 17, see: 7, seeWisp: 5 } as const;

/** Half the width of a light band at (dx, dy) from the centre: wide at the homes, a tile at the centre. */
export function bandHalf(plan: HarvestPlan, dx: number, dy: number): number {
  const d = Math.hypot(dx, dy) / Math.hypot(plan.home, plan.home);
  return 1 + 7.5 * Math.min(1, d) ** 1.3;
}

/** Is this spot (from the centre) on a light band? */
export function inBand(plan: HarvestPlan, dx: number, dy: number): boolean {
  return Math.min(Math.abs(dx - dy), Math.abs(dx + dy)) / Math.SQRT2 <= bandHalf(plan, dx, dy);
}

/** The quarter a spot (from the centre) is in: 0 top, 1 right, 2 bottom, 3 left, or -1 on a band. */
export function quarterOf(plan: HarvestPlan, dx: number, dy: number): number {
  if (inBand(plan, dx, dy)) return -1;
  return -dy > Math.abs(dx) ? 0 : dx > Math.abs(dy) ? 1 : dy > Math.abs(dx) ? 2 : 3;
}

/** Under 1, each loop of rail is broader than a plain clover leaf (tools/dark-harvest-plan.py draws with the same number). */
export const RAIL_FAT = 0.7;

const rails = new WeakMap<Board, Pt[]>();

/** The cart's rails as a closed loop of tiles, each a step from the last: a four-leaved clover through the centre. */
export function railLoop(board: Board, plan: HarvestPlan): Pt[] {
  const had = rails.get(board);
  if (had) return had;
  const c = board.center, out: Pt[] = [];
  const N = 4000;
  for (let i = 0; i < N; i++) {
    const t = (2 * Math.PI * i) / N, r = plan.rail * Math.abs(Math.cos(2 * t)) ** RAIL_FAT;
    const p = pt(c.x + Math.round(r * Math.sin(t)), c.y - Math.round(r * Math.cos(t)));
    const last = out[out.length - 1];
    if (!last || last.x !== p.x || last.y !== p.y) out.push(p);
  }
  while (out.length > 1 && out[0]!.x === out[out.length - 1]!.x && out[0]!.y === out[out.length - 1]!.y) out.pop();
  rails.set(board, out);
  return out;
}
