// Dark Harvest: the shape of its map. A square with a guild home in each corner, two bands of light
// that cross in an X, four dark quarters between them, and the Harvest Cart's clover of rails.
import { pt, type Board, type Pt } from "./board.js";

/** What the map is drawn from: how far out the homes are along each diagonal, and how far each loop of rail reaches. */
export interface HarvestPlan {
  home: number;
  rail: number;
  /** A light band's half-width: this at the centre, and this much more at the homes. */
  band: readonly [number, number];
  /** Lantern lines: a cable between two posts (from the centre). Come to a post and you slide to the other. */
  lines: readonly (readonly (readonly number[])[])[];
}

/**
 * Dark Harvest's numbers. A wisp within `bank` tiles of a brazier is banked at once. Braziers out in
 * the quarters and at home are worth 1, the centre 2 and the cart 3. The cart's speed goes by the
 * points banked in it by everyone over the last `boostFor` ticks (about 10 s), counted before its own
 * tripling: `cartSteps` is [points, tiles a tick], so it walks at rest, runs on 2, and a golden wisp
 * (5) sends it off at 4.
 * In the dark a lamplighter sees `see` tiles round themselves and `seeWisp` round their guild's wisps.
 */
export const HARVEST = { bank: 1.5, home: 1, quarter: 1, centre: 2, cartWorth: 3, cartSteps: [[7, 6], [4, 4], [2, 2], [0, 1]], boostFor: 17, see: 7, seeWisp: 5,
  maskCap: 3, choose: 17, hoverSee: 5, warn: 8, back: 5, down: 8, lock: 33, maskSee: 10,
  gazeCharge: 5, gazeLen: 6, gazeCone: 35, gazeTurn: 45, gazeAim: 15, gazeTrack: 8, gazeHold: 5, gazeSweep: 15,
  jump: 10, jumpCharge: 3, jumpEvery: 17,
  eat: 4, defFor: 25, flames: 3, arch: 6, bandRun: 3, lineSpeed: 6, grassSee: 3, grassSeeMask: 6, burnReach: 3 } as const;

/**
 * The roles. Everyone starts a gatherer. At the curtained arch at home (`arch` tiles past the home
 * brazier, toward the corner) a gatherer may take a mask, if fewer than `maskCap` of the guild wear
 * one: they have `choose` ticks to pick a landing spot in the dark, seeing `hoverSee` tiles round where
 * they point, a mark shows there for `warn` ticks, and they come down an Offspring. A mask stays in the
 * quarter it landed in and sees `maskSee` tiles.
 * Its gaze is the run 4 eye's, with the Evil Eye's numbers (POWER.eye*, and a test holds the two
 * together). It turns `gazeTurn` degrees a tick to face where it is aimed, to within `gazeAim`. Then
 * its eye charges for `gazeCharge` ticks, following a new aim only `gazeTrack` degrees a tick. Then
 * the gaze holds for `gazeHold` more ticks, sweeping `gazeSweep` degrees a tick, and on each of them
 * it catches what is within `gazeLen` tiles and `gazeCone` degrees either side of where it faces:
 * rival gatherers go home, rival wisps are eaten, and a defender loses a flame (one a gaze).
 * It can jump: it gathers for `jumpCharge` ticks, leaps up to `jump` tiles to ground in its own
 * quarter, and can't again for `jumpEvery` ticks (10 s). Standing
 * by a still rival wisp eats it in `eat` ticks. Taking the mask off takes `back` ticks. A mask struck
 * from behind by a defender is out for `down` ticks, then home, and the arch is shut to them for `lock`.
 * Burning one of your own wisps makes you a defender for `defFor` ticks with `flames` flames.
 */
export type HarvestOrder =
  | { k: "arch" }
  | { k: "quarter"; q: number }
  | { k: "hover"; x: number; y: number }
  | { k: "land"; x: number; y: number }
  | { k: "gaze"; x: number; y: number }
  | { k: "jump"; x: number; y: number }
  | { k: "eat"; wisp: number }
  | { k: "unmask" }
  | { k: "burn"; wisp: number }
  | { k: "strike"; id: number };

export interface HarvestRole {
  role: "gatherer" | "choosing" | "landing" | "mask" | "down";
  /** The tick this role's clock started (choosing, landing, down). */
  since: number;
  hover: Pt | null;
  land: Pt | null;
  quarter: number;
  /** On a lantern line: the tiles still to slide over, last one the far post. */
  ride?: Pt[] | null;
  /** The tick they last came off a line (so the far post doesn't send them straight back). */
  rode?: number;
  /** A mask's facing, in radians (0 is east, a quarter turn is south). */
  face: number;
  /**
   * The gaze: the spot it is aimed at; the tick its eye is charged, or null while it still turns to
   * face the spot; and the defenders it has burned already (a gaze takes one flame from each).
   */
  charge: { to: Pt; at: number | null; burned: number[] } | null;
  /** The last tick its gaze was on. */
  gazed: number;
  /** A jump: the spot it gathers for, and the tick it leaps. */
  jump: { to: Pt; at: number } | null;
  /** The tick it last leapt. */
  jumped: number;
  eat: { wisp: number; since: number } | null;
  /** The tick it began taking the mask off, or -1. */
  back: number;
  /** Defender until this tick, with this many flames. */
  defUntil: number;
  flames: number;
  /** The arch is shut to them until this tick. */
  lock: number;
  /** A defender's order to strike this mask. */
  strike: number | null;
}

const RAD = Math.PI / 180;
/** The way round from angle `a` to angle `b`, the short way: between a half turn left and a half turn right. */
export const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * Is `at` inside a mask's gaze from `pos` facing `face`? The run 4 eye's cone: within `gazeLen` tiles,
 * and `gazeCone` degrees either side of where it faces. (What stands in the way is the caller's to check.)
 */
export function inGaze(pos: Pt, face: number, at: Pt): boolean {
  const dx = at.x - pos.x, dy = at.y - pos.y;
  if (!dx && !dy) return true;
  if (Math.hypot(dx, dy) > HARVEST.gazeLen + 0.5) return false;
  return Math.abs(turnTo(face, Math.atan2(dy, dx))) <= HARVEST.gazeCone * RAD + 1e-9;
}

/** A mask's facing after one tick of turning toward `to`, by `step` degrees at most. */
export function gazeTurned(pos: Pt, face: number, to: Pt, step: number): number {
  if (to.x === pos.x && to.y === pos.y) return face;
  const d = turnTo(face, Math.atan2(to.y - pos.y, to.x - pos.x));
  return face + Math.max(-step * RAD, Math.min(step * RAD, d));
}

/** Does a mask at `pos` facing `face` look at `to`, to within `within` degrees? */
export function gazeFaces(pos: Pt, face: number, to: Pt, within: number): boolean {
  return (to.x === pos.x && to.y === pos.y) || Math.abs(turnTo(face, Math.atan2(to.y - pos.y, to.x - pos.x))) <= within * RAD + 1e-9;
}

/** Is `from` behind someone at `pos` who faces `face`? (In the back half, and not square to the side.) */
export function isBehind(pos: Pt, face: number, from: Pt): boolean {
  const dx = from.x - pos.x, dy = from.y - pos.y, l = Math.hypot(dx, dy) || 1;
  return (dx * Math.cos(face) + dy * Math.sin(face)) / l <= -0.5;
}

/** The curtained arch of the home at `home`: toward the map's corner from the home brazier. */
export function archOf(board: Board, home: Pt): Pt {
  const c = board.center;
  return pt(home.x + Math.sign(home.x - c.x) * HARVEST.arch, home.y + Math.sign(home.y - c.y) * HARVEST.arch);
}

/** Half the width of a light band at (dx, dy) from the centre: wide at the homes, a tile at the centre. */
export function bandHalf(plan: HarvestPlan, dx: number, dy: number): number {
  const d = Math.hypot(dx, dy) / Math.hypot(plan.home, plan.home);
  return plan.band[0] + plan.band[1] * Math.min(1, d) ** 1.3;
}

const grassDot = (a: number, b: number) => {
  let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/**
 * How deep in the long grass a spot is (from the centre): over 0 inside a drift, rising toward its middle.
 * The drifts lie where they lie, the same every round, some nine tiles across.
 */
export function grassAt(dx: number, dy: number): number {
  const gx = dx / 9, gy = dy / 9, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return (grassDot(ix, iy) * (1 - sx) + grassDot(ix + 1, iy) * sx) * (1 - sy) + (grassDot(ix, iy + 1) * (1 - sx) + grassDot(ix + 1, iy + 1) * sx) * sy - 0.7;
}
/** Is this tile in the long grass? Whoever stands there is seen by rivals only from HARVEST.grassSee tiles or nearer. Never on a light band. */
export function inGrass(plan: HarvestPlan, dx: number, dy: number): boolean {
  return grassAt(dx, dy) > 0.03 && !inBand(plan, dx, dy);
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
