// Part 2, run 9, the shuttered lantern (the wreck city's third night): the dials, the lantern's beam, the alleys as
// routes home, and what the run shows. server/city9.ts plays it on the city's board (engine/city.ts); client/city9-run.ts
// and client/city9-dress.ts put it on the page. The design is the gameplay thread's part2-runs5-9-gameplay-v3.md (1 Dec)
// with its build brief; the board is the maps thread's wreck-city.json as it stands. Nothing here is ruled: every number
// is a placeholder and a dial, and where the design says nothing the pick is marked "the build's pick".

import { Mover, pt, type Board, type Pt } from "./board.js";
import { CITY, CITY_PLACE, cityTile, type CityDials, type XY } from "./city.js";

const P9 = CITY_PLACE.run9;

export const RUN9 = {
  shrine: CITY.shrine,
  title: "The shuttered lantern",
  /** The bell tower's clock: the warehouse's buyers come at the bell (the brief's 270 ticks). */
  glass: 270,
  /**
   * Lights brought to the warehouse brazier to light it. The build's pick: every light in the alleys, once (the maps
   * thread's ten spots). The brief's "about 14" does not fit its own 270 ticks on this board with every alley in it:
   * the stand-in needs about 195 ticks for the ten and about 265 for fourteen, with no nightshades.
   */
  need: 10,
  /** Lights at a time: one at each of the maps thread's ten spots; one that was banked is back at its spot after the pause. */
  wisps: 10,
  respawnPause: 6,
  /**
   * How the spots fill again (the build's pick). 1: together, the pause after the last of them is banked, so the job
   * takes in every alley, the flooded one as well, before any alley is worked twice (a route, not a count). 0: each by
   * itself, the pause after it is banked.
   */
  refill: 1,
  /**
   * The lantern, on the fist's one key. `reach`: the beam's length, and how far a pull goes along it. `pool`: the round
   * pool it does not have. `open` 1: open at the start (the build's pick, so the first picture shows the beam).
   */
  shard: { pool: 0, reach: 8, open: 1 },
  /**
   * The lantern shut (Ladi, 5 Dec: "make it so that the player can't pull the orb over the water unless the lantern is on"): he still
   * pulls a light within `reach` tiles that has no water between (4, the build's pick: the lights past a barricade lie 6 to 8 off, so they still want the beam; 0: no pulls shut, as this run was first built). One
   * over water wants the lantern: a tap on it brings his thought (unvoiced), not again within `again` ticks.
   */
  shut: { reach: 4, again: 12 },
  /**
   * The beam, the way he faces. `width` tiles across. `hold` (the build's pick): how many lights in the beam one pull
   * draws at once, 1 or 2 (the alleys' lights lie two to a line). `feet` (the build's pick) 1: the lantern draws a light
   * right to the tile he stands on, so one pulled to a corner rests on the corner and is in line from the next mouth;
   * 0: it stops a tile short of him, as every other pull does. `pull` (the build's pick): tiles a tick a light comes
   * along the beam, 1 to 2 (the engine's pull is 1; at 2 the beam's 8 tiles take as long as the old pool's 4).
   */
  beam: { width: 1, hold: 2, feet: 1, pull: 2 },
  /** Aiming is facing, done standing. `open` 1: he turns with the lantern open (Ladi, 5 Dec: shutting it on a turn "seems like an arbitrary rule"); 0: a turn shuts it. */
  aim: { open: 1, tap: 1 },
  /** The way he faces at the start (the build's pick: north, at the brazier). */
  face: { x: 0, y: -1 },
  /**
   * The lantern over water (R16): a pull that has to cross water opens a window of `hold` ticks in which his pulls carry
   * over it; then it recharges for `recharge` ticks, and water stops a pull at its bank as usual. It costs nothing.
   */
  water: { hold: 6, recharge: 20 },
  /** A loose light's own pool (tiles). */
  glow: 2.5,
  /** The warehouse brazier's pool: `low` with nothing in it (3, was 0. Ladi, 5 Dec: "The dimly lit brazier should also emit a glow to let the 2-3 square radius around it be safe to walk in", and he starts inside it), growing evenly to `pool` when it is lit; it flares `flare` ticks at each light banked. */
  brazier: { low: 3, pool: 6, flare: 3 },
  /** The warehouse's doorway stands open with light in it (the build's pick; 0: shut and dark). */
  door: { pool: 4 },
  /** A tile this many steps into the yard from each route's mouth, by the brazier: where he stands to draw a light in (the build's). */
  yardStep: 2,
  /** Run 1's warmth marks, and how many come back at each light banked (the brief: one). */
  warmth: 3,
  warmthBack: 1,
  /** By the brazier, once it has a light in it, his warmth comes back (Ladi, 5 Dec: "Rook should be able to heal after moving to the dimly lit brazier after he scores at least one wisp"): a mark every `ticks` he stands within `near` tiles of it or in its pool. The build's guesses. */
  mend: { ticks: 5, near: 2 },
  /**
   * The nightshades stand in the alleys' dark and never in light; run 1's hold numbers. His beam lights only what is
   * ahead of him, so beside it and behind it he is dark, and they come for him from within `reach` steps through the
   * dark. `back`: one caught in the light goes to the nearest dark at least this far from him. `count` and `reach` are
   * the build's picks, under run 7's 6 and 20: here he is dark wherever he stands without a light at his feet.
   */
  shades: { count: 3, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3, reach: 12, back: 4 },
  /** One far bell as a warning, then the tower's bell again and again over the last stretch only. */
  warn: 60,
  bell: { last: 30, every: 4 },
  /** The bell before the brazier is lit: this long on the tower before the black (ticks). */
  bellTicks: 3,
  closeSec: 2.2,
  sky: 0.32,
  /** The end (ticks): the picture holds on the lit brazier this long before the page moves on to the Fixer's door. */
  end: { hold: 8 },
  /**
   * The first round teaches the job (the gameplay thread's beat, 5 Dec, for Ladi's "It's hard to tell what the objective is of run 9").
   * `goal` 1: the goal line over the play until the first light is in, then the count. `light` 1: one more light lies in the yard at
   * `at`, on his starting line and in the open beam, so one pull brings it through the brazier's rim and it banks (the first round
   * only; it counts toward `need` and does not come back). `marks`: a faint mark on the ground at the next tile to stand on, for
   * this many of them (0: none), the first round only and never on a round again. All the build's guesses.
   */
  lesson: { goal: 1, light: 1, at: [-22, -23] as XY, marks: 2 },
};
RUN9 satisfies CityDials;

/** Everything of run 9 a player can read (the HUD, its labels, the key): plain labels only, no lines (the story thread owns those). */
export const RUN9_WORDS = {
  title: RUN9.title,
  piece: "Run 9, the shuttered lantern",
  open: "Open lantern",
  shut: "Shut lantern",
  lights: "Lights at the brazier",
  /** The goal line over the play (the story thread's draft label, 5 Dec; Ladi: "It's hard to tell what the objective is of run 9"). */
  goal: "Light the brazier before the bell",
  /** A controls hint while the lantern is first open (the story thread's draft: a plain hint, not his words). */
  beamHint: "The open lantern throws a beam the way you face. Lights in the beam come to you along it.",
  /** On the black after the bell: how far he got (the gameplay thread's label, a draft). */
  lost: (banks: number, need: number) => `The bell. ${banks} of ${need} lights.`,
  warmth: "Warmth",
  water: "Over water",
  waterState: { ready: "ready", open: "carrying", recharging: "recharging" },
};

/** The eight ways he can face. */
export const FACES: readonly Pt[] = [pt(0, -1), pt(1, -1), pt(1, 0), pt(1, 1), pt(0, 1), pt(-1, 1), pt(-1, 0), pt(-1, -1)];

/** The nearest of the eight ways from one tile to another (null: the same tile). */
export function face8(from: Pt, to: Pt): Pt | null {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (!dx && !dy) return null;
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return pt(Math.round(Math.cos((a * Math.PI) / 4)) + 0, Math.round(Math.sin((a * Math.PI) / 4)) + 0);
}

/**
 * The beam's tiles: from the tile in front of him, the way he faces, `reach` tiles or as far as sight goes (a wall stops
 * it; a barricade, the brazier and water do not). His own tile is not in it.
 */
export function beamTiles(b: Board, from: Pt, face: Pt, reach: number): Pt[] {
  const out: Pt[] = [];
  if (!face.x && !face.y) return out;
  let cur = from;
  for (let k = 1; k <= reach; k++) {
    const q = pt(from.x + face.x * k, from.y + face.y * k);
    if (!b.inside(q) || !b.passable(q, Mover.Sight)) break;
    if (face.x && face.y && !b.passable(pt(cur.x + face.x, cur.y), Mover.Sight) && !b.passable(pt(cur.x, cur.y + face.y), Mover.Sight)) break;
    out.push(q);
    cur = q;
  }
  return out;
}

/** The half-width of the beam's light about its line (tiles): 1 wide lights only the line's own tiles. */
export function beamRadius(width: number) {
  return Math.max(1, width) / 2 + 0.25;
}

export type Route9 = "west" | "north" | "east";

/** Where he stands by the brazier to draw a route's lights in: `yardStep` tiles on from its mouth, along its first leg's line (board tiles). */
export function yardStand(route: Route9): Pt {
  const [m, n] = P9.routes[route] as [XY, XY];
  const dx = Math.sign(m[0] - n[0]), dy = Math.sign(m[1] - n[1]);
  return cityTile([m[0] + dx * RUN9.yardStep, m[1] + dy * RUN9.yardStep]);
}

/** A route's tiles to stand on, from the brazier outward: the yard's, its mouth, then each corner to its far end (board tiles). */
export function routeStands(route: Route9): Pt[] {
  return [yardStand(route), ...P9.routes[route].map(cityTile)];
}

/** Whether `p` lies on the straight line from `a` (not counted) to `b` (counted), the two in line. */
function onLeg(p: Pt, a: Pt, b: Pt) {
  const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y), n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  const k = dx ? (p.x - a.x) / dx : dy ? (p.y - a.y) / dy : 0;
  return Number.isInteger(k) && k >= 1 && k <= n && p.x === a.x + dx * k && p.y === a.y + dy * k;
}

/** A stand's route and how many legs out from the yard it is (0: the yard's own tile). Null: not a route's tile. */
export function standOn(p: Pt): { route: Route9; out: number } | null {
  for (const route of Object.keys(P9.routes) as Route9[]) {
    const out = routeStands(route).findIndex((q) => q.x === p.x && q.y === p.y);
    if (out >= 0) return { route, out };
  }
  return null;
}

/**
 * Where to stand to draw a light at `p` one leg nearer the brazier: the mouth of its side alley while it lies down one
 * (over the barricade, within the beam), else the next tile in along its route. Null: it is on no route (or already at
 * the yard's tile, inside the bank's rim).
 */
export function nextStand(p: Pt, reach = RUN9.shard.reach): Pt | null {
  for (const bar of Object.values(P9.bars)) {
    const from = cityTile(bar.from), over = cityTile(bar.barricade);
    const far = pt(from.x + (over.x - from.x) * reach, from.y + (over.y - from.y) * reach);
    if (onLeg(p, from, far)) return from;
  }
  for (const route of Object.keys(P9.routes) as Route9[]) {
    const s = routeStands(route);
    for (let i = 1; i < s.length; i++) if (onLeg(p, s[i - 1]!, s[i]!)) return s[i - 1]!;
  }
  return null;
}

/** What run 9 shows besides every city run's part (CityView.lantern). Board tiles. */
export interface LanternView {
  /** The way he faces, and how many tiles of beam there are now (0: shut). */
  face: { x: number; y: number };
  beam: number;
  width: number;
  /** Lights banked of how many, and the tick of the last one (the brazier flares). */
  banks: number;
  need: number;
  fed?: number;
  flare: number;
  /** The brazier: its tile, its pool now, and 0 to 1 how far it is lit. */
  brazier: { x: number; y: number; r: number; lit: number };
  /** The lantern over water: ready, carrying (ticks left of how many), or recharging (the same); the tick and place of the round's first pull over it. */
  water: { state: "ready" | "open" | "recharging"; left: number; of: number; first?: { tick: number; x: number; y: number } };
  /** The bell tower, and the tick its bell came before the brazier was lit. */
  tower: { x: number; y: number; rung?: number };
  /** The first round's mark on the ground: the next tile to stand on (RUN9.lesson.marks). */
  mark?: { x: number; y: number };
  /** Whether the goal line shows (RUN9.lesson.goal). */
  goal?: true;
}

/** Rook's thought at a tap on a light over water with the lantern shut (unvoiced). Ladi's opening and idea; the ending is the story thread's, picked by Ladi on 5 Dec over Ladi's own "maybe I could use Solenne's light to help me reach it". */
export const RUN9_WATER_THOUGHT = { who: "Rook", text: "It's across the water... her light is shut in the lantern.", thought: true as const };

/** Rook's thought as the run starts, by the cold brazier (unvoiced; the story thread's, 5 Dec, agreed by Ladi the same night: "Those draft lines look good"). */
export const RUN9_START_THOUGHT = { who: "Rook", text: "Every light this brazier needs is down those alleys.", thought: true as const };
