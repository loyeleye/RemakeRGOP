// Dark Harvest: the shape of its map. A square with a guild home in each corner, two bands of light
// that cross in an X, four dark quarters between them, and the Harvest Cart's clover of rails.
import { pt, Tile, type Board, type Pt } from "./board.js";

/** What the map is drawn from: how far out the homes are along each diagonal, and how far each loop of rail reaches. */
export interface HarvestPlan {
  home: number;
  rail: number;
  /** A light band's half-width: this at the centre, and this much more at the homes. */
  band: readonly [number, number];
  /** Lantern lines: a cable between two posts (from the centre). Come to a post and you slide to the other. */
  lines: readonly (readonly (readonly number[])[])[];
  /**
   * Lighthouse Point: a map of islands in a sea instead of a cross of light. There are no bands and no cart
   * (`rail` is 0); the homes are the lit ground, and each dark island is a hunting ground of its own.
   */
  isles?: Isles;
}

/**
 * Lighthouse Point's islands, in tiles from the centre: the lighthouse island (its shore tier out to `light`,
 * the middle tier inside `tiers[0]`, the top inside `tiers[1]`), the ring of dark islands and the corner homes,
 * each [x, y, radius].
 */
export interface Isles {
  light: number;
  tiers: readonly [number, number];
  dark: readonly (readonly [number, number, number])[];
  homes: readonly (readonly [number, number, number])[];
  /** Each dark island's shape, as the round lobes it's made of (the first is its main one, at `dark`'s spot). */
  lobes?: readonly (readonly (readonly [number, number, number])[])[];
}

/** The first dark island's number as a hunting ground: the islands are ISLE0, ISLE0 + 1 and on round the ring. */
export const ISLE0 = 8;

/**
 * Dark Harvest's numbers. A wisp within `bank` tiles of a brazier is banked at once. Braziers out in
 * the quarters and at home are worth 1, the centre 2 and the cart 3. The cart's speed goes by the
 * points banked in it by everyone over the last `boostFor` ticks (about 10 s), counted before its own
 * tripling: `cartSteps` is [points, tiles a tick], so it walks at rest, runs on 2, and a golden wisp
 * (5) sends it off at 4.
 * In the dark a lamplighter sees `see` tiles round themselves and `seeWisp` round their guild's wisps.
 */
export const HARVEST = { plaza: 12, plazaFade: 3, bank: 1.5, home: 1, quarter: 1, centre: 2, cartWorth: 3, cartSteps: [[7, 6], [4, 4], [2, 2], [0, 1]], boostFor: 17, see: 7, seeWisp: 5,
  maskCap: 3, pick: 33, pickShut: 8, choose: 17, hoverSee: 5, warn: 8, back: 5, down: 8, lock: 33, maskSee: 10,
  gazeCharge: 3, gazeLen: 8, gazeCone: 45, gazeTurn: 45, gazeAim: 15, gazeTrack: 8, gazeHold: 5, gazeSweep: 15,
  jump: 10, jumpCharge: 3, jumpEvery: 0,
  eat: 4, defFor: 25, flames: 3, arch: 6, bandRun: 3, lineSpeed: 6, grassSee: 3, grassSeeMask: 6, burnReach: 3,
  fistWind: 2, fistDash: 7, fistStuck: 3, fistFling: 2, cageTap: 3, cageGrow: 2, cageHold: 6, cageGrace: 2, cageShown: 2, cageHear: 6, cageBurn: 2, steal: 5, board: 2, goldFirst: 200, goldSpread: 50, goldGap: 100 } as const;

/**
 * The mask timer (a match setting, on unless the host turns it off): how long each mask may be worn, in ticks,
 * before it comes off by itself. The quick ones go first: needle 75 s, Leaper 90 s, fist 120 s, cage 150 s.
 */
export const MASK_TIME: Record<"standard" | "fist" | "needle" | "cage", number> = { needle: 125, standard: 150, fist: 200, cage: 250 };

/** The four masks a lamplighter can take at the arch. */
export type MaskKind = "standard" | "fist" | "needle" | "cage";
export const MASK_KINDS: readonly MaskKind[] = ["standard", "fist", "needle", "cage"];

/**
 * What differs from mask to mask.
 * `run`: tiles a tick at its fastest (a lamplighter runs 2). `jumps`: only the standard leaps.
 * `gaze`: what its eye catches once it is charged. "cone" is the run 4 eye's wide cone. "line" is a line a
 * tile wide, fixed the moment it is aimed, so a step sideways is out of it. "round" is everything within
 * `len` tiles of where it stands. It charges for `charge` ticks, reaches `len` tiles, and stays on for `hold`
 * more ticks. `eats`: whether that gaze eats rival wisps. `beside`: whether it can eat a still wisp it stands by.
 *
 * The standard is the run 4 eye, and jumps (HARVEST.jump*).
 * The fist is slow, with a slower gaze that reaches farther. Any rival gatherer within a tile of it, in front or
 * beside, it grabs and sends home; a defender loses a flame and is thrown `fistFling` tiles back. It can also
 * wind up for `fistWind` ticks and dash `fistDash` tiles the way it aimed, grabbing whoever it reaches; it stops at the edge
 * of the light, and its grab reaches a tile in. A dash that catches nobody leaves it stuck for `fistStuck` ticks.
 * The needle eye is half as fast again as a runner. Its gaze doesn't eat wisps.
 * The cage is slow and rivals don't see it while it charges. Its catch is held (Ladi, 21 Dec): the longer the hold,
 * the wider it comes down, from `cageTap` tiles for a tap to `len` (6) after `cageHold` ticks held, a tile wider every
 * `cageGrow` ticks. Held `cageGrace` ticks past that, it lets go by itself (it can't hide for ever). Let go, it shows, and comes down `charge` ticks later over
 * everyone and every wisp within its reach, whatever stands between, and stays seen `cageShown` ticks after. So a tap
 * is 3 ticks for 3 tiles, and a full hold 9 ticks for 6. It takes `cageBurn` (2) of a defender's flames, not one (Ladi, 21 Dec). A rival lamplighter within `cageHear` tiles hears it from
 * the start of the hold, but not where.
 */
export const MASK: Record<MaskKind, { run: number; jumps: boolean; gaze: "cone" | "line" | "round"; charge: number; len: number; hold: number; eats: boolean; beside: boolean }> = {
  standard: { run: 2, jumps: true, gaze: "cone", charge: HARVEST.gazeCharge, len: HARVEST.gazeLen, hold: HARVEST.gazeHold, eats: true, beside: true },
  fist: { run: 1.5, jumps: false, gaze: "cone", charge: 5, len: 8, hold: HARVEST.gazeHold, eats: true, beside: false },
  needle: { run: 3, jumps: false, gaze: "line", charge: 2, len: 6, hold: 0, eats: false, beside: true },
  cage: { run: 1, jumps: false, gaze: "round", charge: 3, len: 6, hold: 0, eats: true, beside: false },
};

/**
 * The roles. Everyone starts a gatherer. At the curtained arch at home (`arch` tiles past the home
 * brazier, toward the corner) a gatherer may take a mask, if fewer than `maskCap` of the guild wear
 * one. They step inside to pick it: for up to `pick` ticks they are off the field, where nobody sees
 * them and nothing reaches them, and they see nothing new themselves. They may step back out without
 * one, and the arch is then shut to them for `pickShut` ticks; so it is when the time runs out.
 * With a mask picked there is no way back. They have `choose` ticks to pick a landing spot in the dark,
 * seeing `hoverSee` tiles round where they point, a mark shows there for `warn` ticks, and they come
 * down an Offspring. A mask stays in the quarter it landed in and sees `maskSee` tiles.
 * Its gaze is the run 4 eye's, with the Evil Eye's numbers (POWER.eye*, and a test holds the two
 * together). It turns `gazeTurn` degrees a tick to face where it is aimed, to within `gazeAim`. Then
 * its eye charges for `gazeCharge` ticks, following a new aim only `gazeTrack` degrees a tick. Then
 * the gaze holds for `gazeHold` more ticks, sweeping `gazeSweep` degrees a tick, and on each of them
 * it catches what is within `gazeLen` tiles and `gazeCone` degrees either side of where it faces
 * (Ladi, 21 Dec: longer and wider than the Evil Eye's 6 tiles and 35 degrees, so masks catch more easily):
 * rival gatherers go home, rival wisps are eaten, and a defender loses a flame (one a gaze). Each rival gatherer it sends
 * home moves `steal` points from their guild to the mask's (Ladi, 21 Dec), never taking a score below 0; a defender, none.
 * It can jump: it gathers for `jumpCharge` ticks, leaps up to `jump` tiles to ground in its own
 * quarter, and can't again for `jumpEvery` ticks (none, since Ladi took the wait off on 21 Dec). Standing
 * by a still rival wisp eats it in `eat` ticks. Taking the mask off takes `back` ticks. A mask struck
 * from behind by a defender is out for `down` ticks, then home, and the arch is shut to them for `lock`.
 * Burning one of your own wisps makes you a defender for `defFor` ticks with `flames` flames.
 * That is the standard mask. The arch order says which mask is taken, and MASK has how the others differ.
 */
export type HarvestOrder =
  /** Step inside the arch, to pick a mask in safety. */
  | { k: "tent" }
  /** Step back out of it without one. */
  | { k: "leave" }
  /** Take a mask: from inside the arch, or straight from beside it. */
  | { k: "arch"; kind?: MaskKind }
  | { k: "quarter"; q: number }
  | { k: "hover"; x: number; y: number }
  | { k: "land"; x: number; y: number }
  | { k: "gaze"; x: number; y: number }
  /** The cage lets go of a held catch (or, with none held, taps one: let go at once). */
  | { k: "release" }
  | { k: "jump"; x: number; y: number }
  | { k: "dash"; x: number; y: number }
  | { k: "eat"; wisp: number }
  | { k: "unmask" }
  /** Lighthouse Point: a mask by the drowned road dives, to surface on that hunting ground (a dark island, or PLAZA for the lighthouse island). */
  | { k: "dive"; q: number }
  /** Kindle a wisp of your own: the one named, or with none named, the closest one within reach. */
  | { k: "burn"; wisp?: number }
  | { k: "ride" }
  /** Lighthouse Point: step onto the Ferry from its dock while it waits there, and off it at a dock it has called at. */
  | { k: "board" }
  | { k: "alight" }
  | { k: "strike"; id: number };

export interface HarvestRole {
  /** ("aboard": riding the Ferry on Lighthouse Point, where nothing reaches them.) */
  role: "gatherer" | "picking" | "choosing" | "landing" | "mask" | "down" | "aboard";
  /** The mask they wear, or last wore. */
  kind: MaskKind;
  /** The tick this role's clock started (picking, choosing, landing, down). */
  since: number;
  /** Down: the defender who put the mask out. */
  by?: number;
  /** Down: the lighthouse beam put it out (Lighthouse Point). */
  swept?: boolean;
  /** Lighthouse Point: under the sea on the drowned road, from one end to the other, surfacing on the tick `at`. */
  dive?: { from: Pt; to: Pt; at: number; q: number } | null;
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
  charge: { to: Pt; at: number | null; burned: number[]; held?: number; reach?: number } | null;
  /** The last tick its gaze was on. */
  gazed: number;
  /** A jump: the spot it gathers for, and the tick it leaps. */
  jump: { to: Pt; at: number } | null;
  /** The tick it last leapt. */
  jumped: number;
  /** The fist's dash: the spot it winds up for, and the tick it goes. */
  dash: { to: Pt; at: number } | null;
  /** The fist: the ticks it last dashed and last grabbed someone, and the last tick a missed dash leaves it stuck. */
  dashed: number;
  grabbed: number;
  stuck: number;
  /** The cage: rivals go on seeing it until this tick. */
  shown: number;
  /** With the mask timer on: the tick the mask comes off by itself (0 when there is none). */
  maskUntil?: number;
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
 * Is `at` inside a mask's gaze from `pos` facing `face`? The run 4 eye's cone: within `len` tiles (`gazeLen`
 * for the standard mask), and `gazeCone` degrees either side of where it faces. (What stands in the way is the
 * caller's to check.)
 */
export function inGaze(pos: Pt, face: number, at: Pt, len: number = HARVEST.gazeLen): boolean {
  const dx = at.x - pos.x, dy = at.y - pos.y;
  if (!dx && !dy) return true;
  if (Math.hypot(dx, dy) > len + 0.5) return false;
  return Math.abs(turnTo(face, Math.atan2(dy, dx))) <= HARVEST.gazeCone * RAD + 1e-9;
}

/**
 * Is `at` on the needle eye's line from `pos` facing `face`? `len` tiles long and one wide: within half a tile
 * of the line. One step off to the side is out of it.
 */
export function inLine(pos: Pt, face: number, at: Pt, len: number): boolean {
  const dx = at.x - pos.x, dy = at.y - pos.y;
  if (!dx && !dy) return true;
  const along = dx * Math.cos(face) + dy * Math.sin(face), off = Math.abs(dy * Math.cos(face) - dx * Math.sin(face));
  return along > 0 && along <= len + 0.5 && off <= 0.5 + 1e-9;
}

/** Is `at` under a cage at `pos`: within `len` tiles of it, as a circle on the grid goes? */
export function inRound(pos: Pt, at: Pt, len: number): boolean {
  return (at.x - pos.x) ** 2 + (at.y - pos.y) ** 2 <= len * len + len;
}

/** Is `at` in the gaze of a mask of this kind at `pos` facing `face`? (What stands in the way is the caller's to check.) */
export function inMaskGaze(kind: MaskKind, pos: Pt, face: number, at: Pt, len = MASK[kind].len): boolean {
  const k = MASK[kind];
  return k.gaze === "cone" ? inGaze(pos, face, at, len) : k.gaze === "line" ? inLine(pos, face, at, len) : inRound(pos, at, len);
}

/** How far a cage's catch reaches, let go after `held` ticks held: 3 tiles for a tap, a tile more every two ticks, 6 at most. */
export function cageReach(held: number): number {
  return Math.min(MASK.cage.len, HARVEST.cageTap + Math.floor(Math.max(0, held) / HARVEST.cageGrow));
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

/**
 * Half the width of a light band at (dx, dy) from the centre: wide at the homes, narrowing toward the centre.
 * The bands stop short of the centre (Ladi, 21 Dec): over `plazaFade` tiles they draw in to a point, and
 * within `plaza` tiles of the bonfire there's no band at all (under 0), only the dark plaza.
 */
export function bandHalf(plan: HarvestPlan, dx: number, dy: number): number {
  if (plan.isles) return -1;
  const r = Math.hypot(dx, dy), d = r / Math.hypot(plan.home, plan.home);
  const base = plan.band[0] + plan.band[1] * Math.min(1, d) ** 1.3;
  const t = Math.min(1, Math.max(0, (r - HARVEST.plaza) / HARVEST.plazaFade)), k = t * t * (3 - 2 * t);
  return (base + 1) * k - 1;
}

/** The plaza round the bonfire, as a quarter number: dark, and open to every mask, but no way across. */
export const PLAZA = 4;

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
/** Is this tile in the long grass? Whoever stands there is seen by rivals only from HARVEST.grassSee tiles or nearer. Never on a light band, nor on the cart's track. */
export function inGrass(plan: HarvestPlan, dx: number, dy: number): boolean {
  return grassAt(dx, dy) > 0.03 && !inBand(plan, dx, dy) && !onRails(plan, dx, dy);
}

/**
 * How far into the light a spot (from the centre) lies, in tiles: over 0 inside it, under 0 out in the dark. The light
 * is the bands of Harvest Cross, or the homes on the isles.
 */
export function lightInto(plan: HarvestPlan, dx: number, dy: number): number {
  if (plan.isles) return Math.max(...plan.isles.homes.map(([x, y, r]) => r + 1 - Math.hypot(dx - x, dy - y)));
  return bandHalf(plan, dx, dy) - Math.min(Math.abs(dx - dy), Math.abs(dx + dy)) / Math.SQRT2;
}

/**
 * Lighthouse Point's beam. It turns clockwise once every `lap` ticks (180 seconds; Ladi, 22 Dec: so the Ferry has time to sail round and island fights can play out), pointing straight up at tick 0.
 * Its half-width grows from `near` tiles at the lighthouse island's shore to `far` at the map's edge, `edge` tiles
 * out. It never lights the lighthouse island itself. `warn` ticks ahead, the ground it is about to sweep shows.
 */
export const SWEEP = { lap: 300, near: 2, far: 8, edge: 140, warn: 8 } as const;

/**
 * Lighthouse Point's drowned road (Ladi, 22 Dec): an old causeway under the sea that only masks can take. Each
 * dark island has one end of it, on its shore farthest from the lighthouse; the lighthouse island has an end facing each
 * island. A mask within `reach` tiles of an end dives, and surfaces at the far end `dive` ticks later, out of the
 * beam's reach while it's under. It goes from its own island to the one across, or to the lighthouse island, and back.
 */
export const ROAD = { reach: 2, dive: 8 } as const;

/**
 * How far along the drowned road a diver is, 0 to 1, `left` ticks before it surfaces: slow away, slow in. Its bubbles
 * and its own player's view both go by this, so the view keeps the trail in sight (Ladi, 23 Dec).
 */
export function roadDone(left: number): number {
  const k = Math.min(1, Math.max(0, 1 - left / ROAD.dive));
  return k * k * (3 - 2 * k);
}

/**
 * Lighthouse Point's Ferry (Ladi, 21 Dec). It goes round with the beam and calls at every dark island's dock once a
 * lap, in the order the beam reaches them: it waits `wait` ticks at a dock (less where the next island is close
 * behind, but never under 2), with calls at least `gap` ticks apart. A gatherer within `reach` tiles of the dock
 * steps aboard while it waits, and off again at any dock it calls at. Its lamp keeps masks `lamp` tiles off the
 * dock while it is in.
 *
 * Each dark island keeps a tally. A wisp banked at its brazier scores nothing on the spot: it adds `claim` to the
 * tally for the guild that holds the island (a neutral island is claimed by it), and takes `claim` off for a rival;
 * at 0 the island is neutral again. When the Ferry calls, the holder is paid the island's value, the island goes
 * neutral and draws a new value from `value`[0] to `value`[1]. Bigger islands tend to draw more (Ladi, 22 Dec):
 * the `big` biggest draw twice and keep the higher, the `big` smallest keep the lower, the rest draw once.
 * The lighthouse island's braziers pay at once: `tier` a wisp on the two lower tiers and `top` under the lighthouse.
 */
/** (`size`: the boat, long by wide, in tiles. `off`: how far off the dock, toward the lighthouse, its middle waits: half its width and the jetty.) */
export const FERRY = { wait: 7, gap: 4, reach: 2, lamp: 3, claim: 2, value: [5, 30], big: 4, tier: 1, top: 3, size: [7.5, 4.5], off: 6.2, pier: 3.4, clear: 5, hull: 3 } as const;

/**
 * Lighthouse Point: the wisps each guild has lying about: `isle` on every dark island and `home` at home (to kindle).
 * None of them lie on the lighthouse island (Ladi, 22 Dec): it has golden wisps only, see POINT_GOLD, and nothing
 * there to kindle. A guild that wants a defender on it brings one.
 */
export const POINT_WISPS = { isle: 3, home: 2 } as const;
/**
 * The lighthouse island's golden wisps: `count` of them out at a time, each on whichever of its three tiers the dice
 * give it, and `top` more that always lie on the top tier, so there is always a prize by the centre brazier. Anyone
 * can pull one and a touch claims it, as with any golden wisp. The first come `first` ticks in; when one is banked
 * its place is filled `gap` ticks later (30 seconds).
 */
export const POINT_GOLD = { count: 8, top: 1, first: 10, gap: 50 } as const;

/**
 * The nightshades of the lighthouse island (Ladi, 22 Dec): `tiers` of them on the shore tier, the middle and the top.
 * Each keeps to its tier, sees a gatherer `see` tiles off and comes for them a tile every `pace` ticks (Ladi, 22 Dec: 2, and 2 points a strike). One that reaches a gatherer
 * (within a tile) strikes once: it takes `hit` points from their guild, never below 0, and is gone, to appear `back`
 * ticks later somewhere else on its tier, at least `far` tiles from any gatherer. It keeps `shy` tiles clear of a
 * defender, who puts it out by coming within a tile; that one is back `back` ticks later where it started. Offspring, a
 * guild's masks and an Evil Eye's alike, mean nothing to it: it neither keeps away from them nor goes for them.
 * The island answers to scoring (Ladi, 22 Dec): for every `per` points all guilds have banked on it in the last `tab`
 * ticks (30 s) one more nightshade walks it, up to `most` more, on a tier drawn at random. As the tab falls the extras go.
 */
export const SHADES = { tiers: [2, 1, 1], see: 9, hit: 2, pace: 2, shy: 4, back: 4, far: 12, tab: 50, per: 10, most: 8 } as const;

/**
 * The way the Ferry lies while it waits at a call: broadside to the pier, so its side is against the pier's head and
 * its ends are clear of it. Of the two ways round, the one nearer the way it was already heading (`was`, radians).
 */
export function ferryBerth(call: FerryCall, was: number): number {
  const a = Math.atan2(call.out.x, -call.out.y), turn = Math.abs(((a - was + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return turn <= Math.PI / 2 ? a : a + Math.PI;
}

/** One of the Ferry's calls: at which island (its number among the dark ones), its dock, the tick of each lap it arrives and how long it waits. */
/** (`out` is the way the dock's pier runs, straight out from its shore: a unit step. The Ferry waits off the dock that way.) */
/** (`path` is its course over the water from this call's berth to the next one's, and `run` the distance sailed at each point of it.) */
export interface FerryCall { isle: number; dock: Pt; at: number; wait: number; out: Pt; path?: Pt[]; run?: number[] }

/** Where the Ferry lies at a call: FERRY.off tiles off the dock, straight out along its pier. */
const berthOf = (c: FerryCall): Pt => ({ x: c.dock.x + c.out.x * FERRY.off, y: c.dock.y + c.out.y * FERRY.off });

/** How far every tile of water is from land, counted in tiles (a step any of 8 ways), and 0 on land. Worked out once a board. */
const SEA_ROOM = new WeakMap<Board, Int16Array>();
function seaRoom(board: Board): Int16Array {
  let room = SEA_ROOM.get(board);
  if (room) return room;
  const W = board.width, H = board.height;
  room = new Int16Array(W * H).fill(-1);
  let edge: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (board.tile(pt(x, y)) !== Tile.Water) (room[y * W + x] = 0), edge.push(y * W + x);
  for (let d = 1; edge.length; d++) {
    const next: number[] = [];
    for (const k of edge) {
      const x = k % W, y = (k - x) / W;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || room[ny * W + nx] !== -1) continue;
          room[ny * W + nx] = d;
          next.push(ny * W + nx);
        }
    }
    edge = next;
  }
  SEA_ROOM.set(board, room);
  return room;
}

/**
 * The Ferry's course from one berth to the next (Ladi, 22 Dec): over water only, and FERRY.clear tiles off any land
 * where there is room. Closer than that costs it, more the closer, so it squeezes through a narrow channel only when
 * the way round is much longer; closer than its own hull (FERRY.hull) it never goes, but for the last few tiles in to a
 * berth, which lies nearer its island than that. The shortest such way, with its corners rounded off.
 */
function ferryCourse(board: Board, A: Pt, B: Pt): Pt[] | null {
  const W = board.width, H = board.height, room = seaRoom(board);
  const sx = Math.round(A.x), sy = Math.round(A.y), ex = Math.round(B.x), ey = Math.round(B.y), near = FERRY.off + 4;
  const may = (x: number, y: number) => {
    const r = room[y * W + x]!;
    return r >= FERRY.hull || (r >= 1 && (Math.hypot(x - A.x, y - A.y) <= near || Math.hypot(x - B.x, y - B.y) <= near));
  };
  if (sx < 0 || sy < 0 || ex < 0 || ey < 0 || sx >= W || ex >= W || sy >= H || ey >= H || !may(sx, sy) || !may(ex, ey)) return null;
  const cost = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1);
  // A small heap of [estimate, tile].
  const heap: [number, number][] = [];
  const push = (f: number, k: number) => {
    let i = heap.push([f, k]) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up]![0] <= heap[i]![0]) break;
      [heap[up], heap[i]] = [heap[i]!, heap[up]!];
      i = up;
    }
  };
  const pop = () => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l;
        if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i]!, heap[m]!];
        i = m;
      }
    }
    return top;
  };
  const start = sy * W + sx, end = ey * W + ex;
  cost[start] = 0;
  push(Math.hypot(ex - sx, ey - sy), start);
  while (heap.length) {
    const [f, k] = pop();
    if (k === end) break;
    const x = k % W, y = (k - x) / W, g = cost[k]!;
    if (f > g + Math.hypot(ex - x, ey - y) + 1e-6) continue;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= H || !may(nx, ny)) continue;
        const n = ny * W + nx, tight = Math.max(0, FERRY.clear - room[n]!);
        const to = g + Math.hypot(dx, dy) * (1 + tight * 2);
        if (to >= cost[n]!) continue;
        cost[n] = to;
        from[n] = k;
        push(to + Math.hypot(ex - nx, ey - ny), n);
      }
  }
  if (from[end] === -1 && end !== start) return null;
  const cells: Pt[] = [];
  for (let k = end; k !== -1; k = from[k]!) cells.push(pt(k % W, Math.floor(k / W)));
  cells.reverse();
  // Rounded: each point the mean of those a few steps either side, where that still keeps the hull off the land.
  const SPAN = 5, path: Pt[] = [A];
  for (let i = 1; i < cells.length - 1; i++) {
    const lo = Math.max(0, i - SPAN), hi = Math.min(cells.length - 1, i + SPAN), span = Math.min(i - lo, hi - i);
    let x = 0, y = 0;
    for (let j = i - span; j <= i + span; j++) (x += cells[j]!.x), (y += cells[j]!.y);
    const q = { x: x / (span * 2 + 1), y: y / (span * 2 + 1) };
    path.push((room[Math.round(q.y) * W + Math.round(q.x)] ?? 0) >= Math.min(FERRY.hull, room[cells[i]!.y * W + cells[i]!.x]!) ? q : cells[i]!);
  }
  path.push(B);
  return path;
}

/**
 * The Ferry's round, from each island's dock, in the order the beam reaches them. With the board it sails a course over
 * water from each berth to the next (`ferryCourse`) at one speed all the way round, so the time between two calls is
 * as long as the water between them; it waits FERRY.wait ticks at each. Without the board, the calls fall as the beam
 * reaches them.
 */
export function ferryRound(center: Pt, docks: readonly (Pt | null)[], ways: readonly (Pt | null)[] = [], board?: Board): FerryCall[] {
  const calls: FerryCall[] = [];
  docks.forEach((dock, isle) => {
    if (!dock) return;
    const turn = (((Math.atan2(dock.y - center.y, dock.x - center.x) + Math.PI / 2) / (Math.PI * 2)) % 1 + 1) % 1;
    const dx = center.x - dock.x, dy = center.y - dock.y, d = Math.hypot(dx, dy) || 1;
    calls.push({ isle, dock, at: Math.round(turn * SWEEP.lap) % SWEEP.lap, wait: FERRY.wait, out: ways[isle] ?? { x: dx / d, y: dy / d } });
  });
  calls.sort((a, b) => a.at - b.at || a.isle - b.isle);
  const n = calls.length;
  if (board && n > 1) {
    let whole = 0;
    for (let i = 0; i < n; i++) {
      const a = calls[i]!, A = berthOf(a), B = berthOf(calls[(i + 1) % n]!);
      a.path = ferryCourse(board, A, B) ?? [A, B];
      a.run = [0];
      for (let j = 1; j < a.path.length; j++) a.run.push(a.run[j - 1]! + Math.hypot(a.path[j]!.x - a.path[j - 1]!.x, a.path[j]!.y - a.path[j - 1]!.y));
      whole += a.run[a.run.length - 1]!;
    }
    const sailing = SWEEP.lap - n * FERRY.wait, first = calls[0]!.at;
    let sailed = 0;
    calls.forEach((c, i) => {
      c.at = (first + i * FERRY.wait + Math.round((sailed / whole) * sailing)) % SWEEP.lap;
      sailed += c.run![c.run!.length - 1]!;
    });
    calls.sort((a, b) => a.at - b.at);
    return calls;
  }
  for (let i = 1; i < n; i++) calls[i]!.at = Math.max(calls[i]!.at, calls[i - 1]!.at + FERRY.gap);
  calls.forEach((c, i) => {
    const next = i + 1 < n ? calls[i + 1]!.at : calls[0]!.at + SWEEP.lap;
    c.wait = Math.max(2, Math.min(FERRY.wait, next - c.at - 2));
  });
  return calls;
}

/**
 * Where the Ferry is on a tick: at a dock (`docked`, the call's number, with `left` ticks until it goes), or on its way
 * from call `from` to call `to`, a fraction `t` of the way there (`left` ticks until it arrives). `x`, `y` are in board tiles:
 * FERRY.off tiles off the dock, straight out from its shore, while it waits, and round with the beam between.
 */
export function ferryAt(center: Pt, calls: readonly FerryCall[], tick: number): { docked: number; from: number; to: number; t: number; left: number; x: number; y: number } | null {
  const n = calls.length;
  if (!n) return null;
  const k = ((tick % SWEEP.lap) + SWEEP.lap) % SWEEP.lap;
  // The last call it has reached, perhaps on the lap before.
  let from = n - 1, since = k - (calls[n - 1]!.at - SWEEP.lap);
  for (let i = 0; i < n; i++) if (calls[i]!.at <= k) (from = i), (since = k - calls[i]!.at);
  const to = (from + 1) % n, a = calls[from]!, b = calls[to]!;
  const A = berthOf(a);
  if (since < a.wait) return { docked: from, from, to, t: 0, left: a.wait - since, x: A.x, y: A.y };
  const gap = ((b.at - a.at + SWEEP.lap - 1) % SWEEP.lap) + 1 - a.wait, t = Math.min(1, (since - a.wait) / Math.max(1, gap)), B = berthOf(b);
  const left = Math.max(1, Math.round(gap * (1 - t)));
  if (a.path && a.run) {
    // Along its course over the water, easing away from one berth and in to the next.
    const ease = t < 0.15 ? (t * t) / 0.255 : t > 0.85 ? 1 - ((1 - t) * (1 - t)) / 0.255 : (t - 0.075) / 0.85;
    const want = ease * a.run[a.run.length - 1]!;
    let j = 1;
    while (j < a.run.length - 1 && a.run[j]! < want) j++;
    const seg = a.run[j]! - a.run[j - 1]! || 1, u = Math.min(1, Math.max(0, (want - a.run[j - 1]!) / seg)), P = a.path[j - 1]!, Q = a.path[j]!;
    return { docked: -1, from, to, t, left, x: P.x + (Q.x - P.x) * u, y: P.y + (Q.y - P.y) * u };
  }
  // Round the lighthouse, not straight across: the angle and the distance out each go evenly from one dock to the next.
  const a0 = Math.atan2(A.y - center.y, A.x - center.x), r0 = Math.hypot(A.x - center.x, A.y - center.y), r1 = Math.hypot(B.x - center.x, B.y - center.y);
  let turn = Math.atan2(B.y - center.y, B.x - center.x) - a0;
  while (turn < -0.2) turn += Math.PI * 2;
  const ang = a0 + turn * t, r = r0 + (r1 - r0) * t;
  return { docked: -1, from, to, t, left, x: center.x + Math.cos(ang) * r, y: center.y + Math.sin(ang) * r };
}

/** Where the beam points on this tick, as an angle (screen axes: 0 is right, growing clockwise). */
export function sweepAngle(tick: number): number {
  return -Math.PI / 2 + (2 * Math.PI * tick) / SWEEP.lap;
}

/** The beam's half-width this far out from the centre. */
export function sweepHalf(isles: Isles, r: number): number {
  return SWEEP.near + (SWEEP.far - SWEEP.near) * Math.min(1, Math.max(0, (r - isles.light) / (SWEEP.edge - isles.light)));
}

/** Is this spot (from the centre) in the beam on this tick, or, with `ahead`, at any time in the next `ahead` ticks? */
export function inSweep(plan: HarvestPlan, dx: number, dy: number, tick: number, ahead = 0): boolean {
  const isles = plan.isles;
  if (!isles) return false;
  const r = Math.hypot(dx, dy);
  if (r <= isles.light + 1) return false;
  const a = Math.asin(Math.min(1, sweepHalf(isles, r) / r)), turn = 2 * Math.PI;
  const d = ((((Math.atan2(dy, dx) - sweepAngle(tick)) % turn) + turn + Math.PI) % turn) - Math.PI;
  return d >= -a && d <= (turn * ahead) / SWEEP.lap + a;
}

/** Is this spot (from the centre) on a light band? With a tick, Lighthouse Point's beam counts too. */
export function inBand(plan: HarvestPlan, dx: number, dy: number, tick?: number): boolean {
  // On the isles the homes are the lit ground, and the beam wherever it is.
  if (plan.isles) return plan.isles.homes.some(([x, y, r]) => Math.hypot(dx - x, dy - y) <= r + 1) || (tick !== undefined && inSweep(plan, dx, dy, tick));
  return Math.min(Math.abs(dx - dy), Math.abs(dx + dy)) / Math.SQRT2 <= bandHalf(plan, dx, dy);
}

/** The quarter a spot (from the centre) is in: 0 top, 1 right, 2 bottom, 3 left, PLAZA (4) round the bonfire, or -1 on a band. */
export function quarterOf(plan: HarvestPlan, dx: number, dy: number, tick?: number): number {
  if (plan.isles) return tick !== undefined && inSweep(plan, dx, dy, tick) ? -1 : isleOf(plan.isles, dx, dy);
  if (inBand(plan, dx, dy)) return -1;
  if (Math.hypot(dx, dy) < HARVEST.plaza) return PLAZA;
  return -dy > Math.abs(dx) ? 0 : dx > Math.abs(dy) ? 1 : dy > Math.abs(dx) ? 2 : 3;
}

/**
 * May a mask of this quarter be here? Anywhere in its own quarter, and in the plaza, which every quarter
 * opens onto; but a mask that went into the plaza from one quarter can only come back out into that one.
 */
export function maskMay(plan: HarvestPlan, dx: number, dy: number, quarter: number, tick?: number): boolean {
  const q = quarterOf(plan, dx, dy, tick);
  if (quarter < 0) return false;
  // On the isles a mask may also go to the island straight across the ring (by the drowned road, when it is built).
  if (plan.isles && q >= ISLE0 && quarter >= ISLE0) return q === quarter || q === oppositeIsle(plan.isles, quarter) || q === PLAZA;
  return q === quarter || q === PLAZA;
}

/**
 * The dark quarter a spot is in or faces (0 top, 1 right, 2 bottom, 3 left), however near the centre. On the
 * isles, the dark island it faces from the centre.
 */
export function quarterFacing(dx: number, dy: number, plan?: HarvestPlan): number {
  if (plan?.isles) {
    const a = Math.atan2(dy, dx), dark = plan.isles.dark;
    let best = 0;
    for (let i = 1; i < dark.length; i++) if (Math.abs(turnTo(a, Math.atan2(dark[i]![1], dark[i]![0]))) < Math.abs(turnTo(a, Math.atan2(dark[best]![1], dark[best]![0])))) best = i;
    return ISLE0 + best;
  }
  return -dy > Math.abs(dx) ? 0 : dx > Math.abs(dy) ? 1 : dy > Math.abs(dx) ? 2 : 3;
}

/** The hunting grounds a mask may be sent to: the four quarters, or the dark islands. */
export function regionsOf(plan: HarvestPlan): number[] {
  return plan.isles ? plan.isles.dark.map((_, i) => ISLE0 + i) : [0, 1, 2, 3];
}

/** The hunting grounds beside a home (from the centre): the two quarters either side of its corner, or the two dark islands nearest it. */
export function regionsBeside(plan: HarvestPlan, dx: number, dy: number): number[] {
  if (plan.isles)
    return plan.isles.dark
      .map(([x, y], i) => ({ i: ISLE0 + i, d: Math.hypot(x - dx, y - dy) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .map((o) => o.i);
  return [dy < 0 ? 0 : 2, dx > 0 ? 1 : 3];
}

/** Where a region's masks come down when they don't choose (from the centre): a quarter's outer edge, or a dark island's middle. */
export function regionLanding(plan: HarvestPlan, quarter: number, half: number): [number, number] {
  if (plan.isles && quarter >= ISLE0) {
    const [x, y] = plan.isles.dark[quarter - ISLE0]!;
    return [x, y];
  }
  const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][quarter]!;
  return [dx! * half, dy! * half];
}

/** The dark island most nearly across the lighthouse from this one. */
export function oppositeIsle(isles: Isles, quarter: number): number {
  const [x, y] = isles.dark[quarter - ISLE0]!, away = Math.atan2(-y, -x);
  let best = -1;
  isles.dark.forEach(([ix, iy], i) => {
    if (ISLE0 + i === quarter) return;
    if (best < 0 || Math.abs(turnTo(away, Math.atan2(iy, ix))) < Math.abs(turnTo(away, Math.atan2(isles.dark[best]![1], isles.dark[best]![0])))) best = i;
  });
  return ISLE0 + best;
}

const isleGrids = new WeakMap<Isles, { half: number; grid: Int8Array }>();

/**
 * The hunting ground a spot (from the centre) is in on the isles: the dark island's number, PLAZA on the lighthouse
 * island, -1 on a home (lit). The sea counts as the nearest island's, so a mask can see out over the water by its own shore.
 */
function isleOf(isles: Isles, dx: number, dy: number): number {
  let g = isleGrids.get(isles);
  if (!g) {
    const half = Math.ceil(Math.max(...isles.homes.map(([x, y, r]) => Math.max(Math.abs(x), Math.abs(y)) + r))) + 40, side = 2 * half + 1, grid = new Int8Array(side * side);
    for (let y = -half; y <= half; y++)
      for (let x = -half; x <= half; x++) {
        // Nearest island by its shore: the lighthouse island, a dark island, or a home.
        let best = Math.hypot(x, y) - isles.light, id = PLAZA;
        isles.dark.forEach((main, i) => {
          for (const [ix, iy, r] of isles.lobes?.[i] ?? [main]) {
            const d = Math.hypot(x - ix, y - iy) - r;
            if (d < best) (best = d), (id = ISLE0 + i);
          }
        });
        for (const [ix, iy, r] of isles.homes) {
          const d = Math.hypot(x - ix, y - iy) - r - 1;
          if (d < best) (best = d), (id = -1);
        }
        grid[(y + half) * side + x + half] = id;
      }
    isleGrids.set(isles, (g = { half, grid }));
  }
  const x = Math.round(dx), y = Math.round(dy), h = g.half;
  if (Math.abs(x) > h || Math.abs(y) > h) return -1;
  return g.grid[(y + h) * (2 * h + 1) + x + h]!;
}

/** Under 1, each loop of rail is broader than a plain clover leaf (tools/dark-harvest-plan.py draws with the same number). */
export const RAIL_FAT = 0.7;

/**
 * The cart's line at the middle of the map. It doesn't run through the bonfire: it rounds it on a ring of track
 * `ring` tiles out, coming on and off the ring by curves of radius `turn`. From `ease` tiles out, the two lines
 * down each diagonal (one in, one out) have drawn together into one.
 */
export const RAIL_ROUND = { ring: 5.5, turn: 4, ease: 18 } as const;
/** Half the width of the cart's track, in tiles: the cart is two tiles wide, and so is its bed. */
export const RAIL_HALF = 1;
/** The verge kept clear beside the track, in tiles: no grass stands over the rails from in front. */
export const RAIL_VERGE = 1;
/** How far either side of the track's middle its two rails lie, in tiles: the cart's wheels run there. */
export const RAIL_GAUGE = 0.75;
/** How far from the middle the ring's curves reach: inside this the cart is rounding the fire. */
export const railRound = () => Math.sqrt((RAIL_ROUND.ring + RAIL_ROUND.turn) ** 2 - RAIL_ROUND.turn ** 2);

const lines = new WeakMap<HarvestPlan, Float32Array>();

/**
 * The line the cart's rails follow, as points a quarter of a tile apart (x then y, in tiles from the centre),
 * closed: the last runs on to the first. A four-leaved clover drawn in one stroke. The cart comes down the side
 * of one leaf, rounds the bonfire and runs out along the leaf across from it, so it never turns back on itself:
 * top, left, bottom, right, and round again.
 */
export function railLine(plan: HarvestPlan): Float32Array {
  const had = lines.get(plan);
  if (had) return had;
  // No rails at all (the isles have the Ferry instead).
  if (plan.rail <= 0) {
    const none = new Float32Array(0);
    lines.set(plan, none);
    return none;
  }
  const out: number[] = [], STEP = 0.25, R = plan.rail, { ring, turn, ease } = RAIL_ROUND;
  const put = (x: number, y: number) => {
    const n = out.length;
    if (!n || Math.hypot(x - out[n - 2]!, y - out[n - 1]!) > STEP / 4) out.push(x, y);
  };
  // A bearing, clockwise from north, as a step on the map.
  const way = (a: number): [number, number] => [Math.sin(a), -Math.cos(a)];
  const reach = railRound(), lean = Math.atan2(turn, reach);
  // How far off its diagonal (an angle) a leaf's side runs at `r` tiles from the middle. Near the middle it is
  // eased onto the diagonal itself, to meet the curve that takes it onto the ring.
  const off = (r: number) => {
    const w = Math.min(1, Math.max(0, (r - reach) / (ease - reach)));
    return (Math.PI / 4 - Math.acos(Math.min(1, r / R) ** (1 / RAIL_FAT)) / 2) * w * w * (3 - 2 * w);
  };
  // Part of a circle, the short way round from one point of it to another.
  const arc = (cx: number, cy: number, from: [number, number], to: [number, number]) => {
    const r = Math.hypot(from[0] - cx, from[1] - cy), a = Math.atan2(from[1] - cy, from[0] - cx);
    let d = Math.atan2(to[1] - cy, to[0] - cx) - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const n = Math.max(1, Math.ceil((Math.abs(d) * r) / STEP));
    for (let k = 0; k < n; k++) put(cx + r * Math.cos(a + (d * k) / n), cy + r * Math.sin(a + (d * k) / n));
  };
  const at = (r: number, a: number): [number, number] => [r * way(a)[0], r * way(a)[1]];
  const edge = Math.acos((ease / R) ** (1 / RAIL_FAT)) / 2;
  for (let k = 0; k < 4; k++) {
    // The leaf's own bearing, and the diagonal it comes back in along.
    const A = (-k * Math.PI) / 2, B = A + Math.PI / 4;
    // Out from the ring along the leaf's first diagonal, drawing off it,
    for (let r = reach; r < ease; r += STEP) put(...at(r, A - Math.PI / 4 + off(r)));
    // round the leaf,
    for (let f = -edge; f < edge; ) {
      const c2 = Math.cos(2 * f), r = R * c2 ** RAIL_FAT;
      put(...at(r, A + f));
      f += STEP / Math.hypot(r, 2 * RAIL_FAT * R * c2 ** (RAIL_FAT - 1) * Math.sin(2 * f));
    }
    // and back in along its second.
    for (let r = ease; r > reach; r -= STEP) put(...at(r, B - off(r)));
    // Round the fire: off the diagonal by a curve, round the ring to the far side, and off it by another curve
    // onto the diagonal across, where the next leaf begins.
    const on = at(ring, B - lean), away = at(ring, B - Math.PI + lean);
    arc(...at(ring + turn, B - lean), at(reach, B), on);
    arc(0, 0, on, away);
    arc(...at(ring + turn, B - Math.PI + lean), away, at(reach, B - Math.PI));
  }
  const line = new Float32Array(out);
  lines.set(plan, line);
  return line;
}

/** A point of the cart's line, in tiles from the centre. `f` counts the line's points (railLine) and may run on past either end. */
export function railXY(plan: HarvestPlan, f: number): [number, number] {
  const line = railLine(plan), n = line.length / 2, g = ((f % n) + n) % n, i = Math.floor(g) % n, j = (i + 1) % n, u = g - Math.floor(g);
  return [line[2 * i]! * (1 - u) + line[2 * j]! * u, line[2 * i + 1]! * (1 - u) + line[2 * j + 1]! * u];
}

/** How far a point (in tiles from the centre) lies from the middle of the cart's track. For setting things down clear of it. */
export function railGap(plan: HarvestPlan, dx: number, dy: number): number {
  const line = railLine(plan);
  let best = Infinity;
  for (let i = 0; i < line.length; i += 2) best = Math.min(best, (line[i]! - dx) ** 2 + (line[i + 1]! - dy) ** 2);
  return Math.sqrt(best);
}

const beds = new WeakMap<HarvestPlan, { on: Uint8Array; half: number }>();

/**
 * Is this tile (from the centre) on the cart's track, or on the verge kept mown beside it (a tile either side)?
 * Nothing grows there, and nobody is hidden on it.
 */
export function onRails(plan: HarvestPlan, dx: number, dy: number): boolean {
  let bed = beds.get(plan);
  if (!bed) {
    const half = Math.ceil(plan.rail) + 4, side = 2 * half + 1, on = new Uint8Array(side * side), line = railLine(plan);
    for (let i = 0; i < line.length; i += 2)
      for (let y = Math.round(line[i + 1]!) - 3; y <= Math.round(line[i + 1]!) + 3; y++)
        for (let x = Math.round(line[i]!) - 3; x <= Math.round(line[i]!) + 3; x++)
          if (Math.abs(x) <= half && Math.abs(y) <= half && Math.hypot(x - line[i]!, y - line[i + 1]!) <= RAIL_HALF + RAIL_VERGE) on[(y + half) * side + x + half] = 1;
    beds.set(plan, (bed = { on, half }));
  }
  const x = Math.round(dx), y = Math.round(dy);
  return Math.abs(x) <= bed.half && Math.abs(y) <= bed.half && bed.on[(y + bed.half) * (2 * bed.half + 1) + x + bed.half] === 1;
}

const tracks = new WeakMap<Board, { tiles: Pt[]; at: number[] }>();

/**
 * The cart's rails as a closed loop of tiles, each a step from the last, and for each tile where on the line it
 * lies (`at`, a count of the line's points for railXY, rising round the loop). The cart is at a tile; what is
 * drawn rolls along the line.
 */
export function railTrack(board: Board, plan: HarvestPlan): { tiles: Pt[]; at: number[] } {
  const had = tracks.get(board);
  if (had) return had;
  const c = board.center, tiles: Pt[] = [], from: number[] = [], to: number[] = [], line = railLine(plan), n = line.length / 2;
  for (let i = 0; i < n; i++) {
    const p = pt(c.x + Math.round(line[2 * i]!), c.y + Math.round(line[2 * i + 1]!));
    const last = tiles[tiles.length - 1];
    if (!last || last.x !== p.x || last.y !== p.y) (tiles.push(p), from.push(i));
    to[tiles.length - 1] = i;
  }
  // The line ends on the tile it began on: the last of it is the first tile's too.
  while (tiles.length > 1 && tiles[0]!.x === tiles[tiles.length - 1]!.x && tiles[0]!.y === tiles[tiles.length - 1]!.y) {
    tiles.pop();
    to.pop();
    from[0] = from.pop()! - n;
  }
  const track = { tiles, at: tiles.map((_, i) => (from[i]! + to[i]!) / 2) };
  tracks.set(board, track);
  return track;
}

/**
 * Where on its line the cart is (a count of the line's points, for `railXY`), a fraction `t` of the way through a
 * tick that took it from tile `pi` of its loop to tile `i`. It follows the line between the two, so it rounds a
 * curve as the rails do; set down somewhere new (further than it could have rolled), it is simply there.
 */
export function cartOnLine(board: Board, plan: HarvestPlan, i: number, pi: number, t: number): number {
  const track = railTrack(board, plan), N = track.tiles.length, n = railLine(plan).length / 2;
  let run = (((i - pi) % N) + N) % N;
  if (run > 12) run = 0;
  const f = i - run * (1 - Math.min(1, Math.max(0, t))), i0 = Math.floor(f);
  const a = track.at[((i0 % N) + N) % N]!, z = track.at[(((i0 + 1) % N) + N) % N]!;
  return a + ((z < a ? z + n : z) - a) * (f - i0);
}

/** Half the cart's length along its rails, in tiles: it is two tiles long, and (RAIL_HALF) two wide. */
export const CART_HALF = 1;
/**
 * How far from the tiles of the cart's loop no wisp appears by itself, so that the cart only ever takes a wisp somebody
 * brought to it. The cart takes a wisp within HARVEST.bank of any tile its body touches (cartTiles), which at its widest
 * is 3.9 tiles from the nearest tile of its loop: its body reaches 1.61 across from its line on a slant, the line runs up
 * to 0.71 from a loop tile, and the bank adds 1.5.
 */
export const CART_CLEAR = 4;

/**
 * Every tile the cart touches as it rolls from one point of its line to another (counts of the line's points, as
 * `cartOnLine` gives them, `to` further on than `from`): its two-by-two body laid along its rails at each step of the
 * way. For banking the cart is on all of them at once (Ladi, 20 Dec: "its position is registered as every square on the
 * grid that it touches"), so a wisp against its side counts as well as one under its middle, and a fast cart
 * doesn't skip past any.
 */
export function cartTiles(board: Board, plan: HarvestPlan, from: number, to: number): Pt[] {
  const c = board.center, n = railLine(plan).length / 2, seen = new Set<number>(), out: Pt[] = [];
  if (to < from) to += n;
  // A sliver of a tile under one corner isn't touching it: the body has to reach a tenth of a tile in.
  const L = CART_HALF - 0.1, W = RAIL_HALF - 0.1;
  // The line's points lie a quarter of a tile apart: a look every half tile misses nothing two tiles long.
  const steps = Math.max(1, Math.ceil((to - from) / 2));
  for (let s = 0; s <= steps; s++) {
    const f = from + ((to - from) * s) / steps;
    const [x, y] = railXY(plan, f), [ax, ay] = railXY(plan, f - 2), [zx, zy] = railXY(plan, f + 2);
    const len = Math.hypot(zx - ax, zy - ay) || 1, ux = (zx - ax) / len, uy = (zy - ay) / len, vx = -uy, vy = ux;
    const cx = c.x + x, cy = c.y + y;
    // A tile is a square a half each way from its middle; the body an oblong along (u) and across (v) its rails.
    // They overlap unless some one of their four axes holds them apart.
    const rx = L * Math.abs(ux) + W * Math.abs(vx) + 0.5, ry = L * Math.abs(uy) + W * Math.abs(vy) + 0.5;
    const ru = L + 0.5 * (Math.abs(ux) + Math.abs(uy)), rv = W + 0.5 * (Math.abs(vx) + Math.abs(vy));
    for (let ty = Math.ceil(cy - ry); ty <= Math.floor(cy + ry); ty++)
      for (let tx = Math.ceil(cx - rx); tx <= Math.floor(cx + rx); tx++) {
        const dx = tx - cx, dy = ty - cy;
        if (Math.abs(dx * ux + dy * uy) > ru || Math.abs(dx * vx + dy * vy) > rv) continue;
        const k = ty * board.width + tx;
        if (!seen.has(k)) seen.add(k), out.push(pt(tx, ty));
      }
  }
  return out;
}

/** The cart's rails as a closed loop of tiles, each a step from the last: a four-leaved clover through the centre. */
export function railLoop(board: Board, plan: HarvestPlan): Pt[] {
  return railTrack(board, plan).tiles;
}
