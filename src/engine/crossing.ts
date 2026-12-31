// Arc 1 Part 3, the night's third fight: the crossing (the gameplay thread's brief, gameplay/part3/streets-night-build-brief.md,
// after Ladi's card of 30 Dec, 7:10 PM: "One long street, whole crossing"). One street east to west, about 150 tiles: the
// house and the outer lamps at the east end, the dark strip and the beacon's glow beyond them, five quarters of three
// door-lights each, and the small gate with the lift's foot at the west end. A rough on a plain board, stand-in looks.
//
// Every number here is a dial and the brief's draft [D] or the build's, unless it says Ladi's [L].

type XY = [number, number];

/** The five quarters, east to west in the order they are met [L card]; `x0` to `x1` on the board (west is x 0). */
export type QuarterId = "edge" | "hunters" | "bazaar" | "lamps" | "fixer";
/** The places he can have helped by day (the Fixer's row counts them). */
export type PlaceId = "pickers" | "hunters" | "fallen" | "edge" | "halls";
export const PLACES: PlaceId[] = ["pickers", "hunters", "fallen", "edge", "halls"];

export const CROSSING = {
  shrine: "crossing",
  title: "The crossing at night (rough)",
  /** The board: 180 by 20. The street is y 1 to 18 between the fronts. */
  w: 180,
  h: 20,
  /** The lift's foot (its light, the brightest thing on the board) and the small gate: one reaching the gate's line loses it [L]. */
  lift: { x: 2, y: 9.5, r: 4 },
  gate: { x: 6, gap: [8, 11] as [number, number] },
  /** The five quarters, 25 tiles each, west to east on the board. */
  quarters: [
    { id: "fixer", name: "The Fixer's row", x0: 7, x1: 31 },
    { id: "lamps", name: "The lamp line", x0: 32, x1: 56 },
    { id: "bazaar", name: "The Bazaar's street", x0: 57, x1: 81 },
    { id: "hunters", name: "The hunters' yard", x0: 82, x1: 106 },
    { id: "edge", name: "The edge watch", x0: 107, x1: 131 },
  ] as { id: QuarterId; name: string; x0: number; x1: number }[],
  /** The house, dark, on the north side at the east end (x), and the ring of outer lamps across the street (x, the lamps' y). */
  house: { x0: 132, x1: 149, y1: 6 },
  lamps: { x: 150, ys: [2, 6, 10, 14, 17], r: 1.2 },
  /** The dark strip beyond the lamps: the unlit road's first two posts on it (the beacon's posts 1 and 2, 9 and 23 tiles out from
   *  the city's edge) and the beacon's glow at the board's edge. */
  posts: [[159, 4], [173, 15]] as XY[],
  postGlow: 3,
  glow: { x: 179, y: 9.5, steady: 5, high: 7 },
  /** Where he starts: out of the second fight, on the street by the house. */
  start: [130, 10] as XY,
  /**
   * The two offspring. The first has gone on ahead (the second fight's "other"), the second comes round the house `after` s in.
   * `pace` west, `hunt` after him, `home` to the beacon (tiles a tick). `smell`: a burning door-light or a loose light this near,
   * west of it or beside it, draws it; a fed light's flare draws it from `call` (even east). `see`: his open lantern this near
   * turns it on him (his lantern, not a beam: the night's, as in the house). Shut while it hunts, it stands `lose` ticks and turns
   * west again. Its eye is the road's: the turn and the held gaze before it can have him [L, 30 Dec 7:06 PM].
   */
  offspring: {
    starts: [[80, 9.5], [146, 9.5]] as XY[],
    after: 4,
    size: 5,
    pace: 0.6,
    hunt: 0.55,
    home: 0.6,
    smell: 9,
    call: 25,
    see: 7,
    eatLoose: 0.8,
    /**
     * Each meal (a door-light eaten down, or a loose light) adds this to every pace, as on the beacon [the gameplay thread, 31 Dec:
     * "+0.1 a meal"]. Behind a flag, off by default: the testing panel's "meals" turns it on.
     */
    perMeal: 0.1,
    /** With `meals` on, no pace goes past this [the gameplay thread's test, 31 Dec: 0.95, a man carrying a light but not one with empty hands]. 0: no cap. */
    mealCap: 0,
    reach: 1.2,
    lose: 3,
    turn: 3,
    eye: { ticks: 3, cone: 35, aim: 15, range: 1.5, slack: 4.5, track: 8, hold: 5 },
  },
  /**
   * Door-lights [D]: full or low. A full one holds an eater `full` s, a low one `low` s. Drained, it gutters and the eater goes on
   * west; guttering, it dies `gutter` s later unless fed. A light banked into one brings it to full, and it flares for `flare` ticks
   * [E]. A dead one's foot is cold `cold` tiles round.
   */
  door: { full: 20, low: 5, gutter: 40, flare: 10, cold: 3 },
  /** His lantern: open, his own light `pool` round him; it wakes a sleeping light within `wake`. His staff reaches `pullReach`. */
  lantern: { pool: 2, wake: 2.5 },
  pullReach: 6,
  /** A push, as the beacon's: the light flies on from him, aimed within `aim` degrees of a door-light it goes to it. Banked within `bank`. */
  push: { reach: 3, speed: 1.5, far: 20, aim: 25 },
  bank: 1.5,
  /** A loose light's own glow. */
  lightGlow: 2,
  /** Drilled with the hunters: the first offspring into their quarter is drawn off a side street this long (s), once. */
  hunters: { draw: 20 },
  /**
   * How far out he takes one [D]: with the fire high, past the outer lamps; steady, `steady` tiles beyond them, or the first lit
   * post if nearer. There, with his lantern shut, it turns for the beacon and walks home.
   */
  free: { steady: 12 },
  /** The cold [L, the road's]: in the dark strip and by a dead door-light his warmth goes in `alone` s; lit, back in `warm` s. Out of warmth in the strip he is sent back to the outer lamps, and the one he was leading turns west again (the gameplay thread, 31 Dec: a setback, not a loss). */
  cold: { alone: 8, warm: 3 },
  /** Lost: this long black, then again from the start of this fight. The end: this beat. */
  lost: 2,
  endBeat: 2,
  /** Rook's thought [S draft, not judged]: the first time one leaves a door-light that is still burning. */
  thought: "They're going past the doors. They want the lift.",
};

const C = CROSSING;

/** Each quarter's three door-lights (where the light hangs), on alternate sides; the doors are in the fronts at y 0 and y 19. */
export const DOOR_LIGHTS: { x: number; y: number; q: QuarterId }[] = C.quarters.flatMap((q, i) =>
  [4, 12, 20].map((dx, k) => ({ x: q.x0 + dx, y: (i + k) % 2 === 0 ? 2 : 17, q: q.id })),
);

/** The gutters' sleeping lights: four to a quarter, along the street's edges. */
export const GUTTER_LIGHTS: XY[] = C.quarters.flatMap((q, i) => [2, 8, 16, 22].map((dx, k) => [q.x0 + dx, (i + k) % 2 === 0 ? 16 : 3] as XY));

export const quarterAt = (x: number) => C.quarters.find((q) => x >= q.x0 && x <= q.x1)?.id ?? null;

export function crossingRows(): string[] {
  const { w: W, h: H } = C;
  const g: string[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => "."));
  const put = (x: number, y: number, c: string) => x >= 0 && x < W && y >= 0 && y < H && (g[y]![x] = c);
  // The fronts along both sides.
  for (let x = 0; x < W; x++) put(x, 0, "#"), put(x, H - 1, "#");
  // The house's south wall on the north side at the east end.
  for (let x = C.house.x0; x <= C.house.x1; x++) for (let y = 1; y <= C.house.y1; y++) put(x, y, "H");
  // The small gate: a wall across the street with its gap.
  for (let y = 1; y < H - 1; y++) if (y < C.gate.gap[0] || y > C.gate.gap[1]) put(C.gate.x, y, "#");
  // The unlit road's posts in the dark strip.
  for (const [x, y] of C.posts) put(x, y, "#");
  return g.map((r) => r.join(""));
}

export const CROSSING_ROWS = crossingRows();

/** What the day hands the crossing (the testing panel sets it in the rough). */
export interface CrossDay {
  helped: Record<PlaceId, boolean>;
  fire: "steady" | "high";
  /** The two posts on the strip, lit by day. */
  posts: [boolean, boolean];
}
export const NO_DAY: CrossDay = { helped: { pickers: false, hunters: false, fallen: false, edge: false, halls: false }, fire: "steady", posts: [false, false] };
export const ALL_DAY: CrossDay = { helped: { pickers: true, hunters: true, fallen: true, edge: true, halls: true }, fire: "high", posts: [true, true] };

/** Which door-lights start full: the edge watch's if its round was done; on the Fixer's row 1, 2 or 3 by how many places he helped. */
export function startsFull(day: CrossDay): boolean[] {
  const n = PLACES.filter((p) => day.helped[p]).length, row = n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
  return DOOR_LIGHTS.map((d) => {
    if (d.q === "edge") return day.helped.edge;
    if (d.q === "fixer") return DOOR_LIGHTS.filter((e) => e.q === "fixer").indexOf(d) < row;
    return false;
  });
}

/** Where one has to be taken, past the lamps, for it to turn home: the fire high, the lamps; steady, 12 out or the first lit post. */
export function freeAt(day: CrossDay): number {
  if (day.fire === "high") return C.lamps.x;
  const lit = C.posts.filter((_, i) => day.posts[i]).map(([x]) => x);
  return Math.min(C.lamps.x + C.free.steady, ...lit);
}
