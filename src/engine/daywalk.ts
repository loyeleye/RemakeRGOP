// Arc 1 Part 2, the day walk between runs 5 and 6 (Ladi's yes, 3 Dec 2026; the story thread's beats and lines in
// docs/lanternfall/part2-day-walk.md on main; the gameplay thread's play brief, workflow/p2-day-walk-play-brief.md).
// Four short stretches with a cut between them, Rook under the player's control in each: morning and the lift talk,
// the rise, the hamlet, and dusk with the fork to the sign. Nothing fails and nothing is timed.
//
// The boards here are STAND-INS drawn in code (a plain strip with a road down it) until the maps thread's four
// stretches land; every spot below is in the stand-in's own tiles and moves when the real boards come.
// Every line marked `draft` is the story thread's draft, unjudged by Ladi, and shows its draft mark.

export type Stretch = 1 | 2 | 3 | 4;

export interface WalkLine {
  who: "Rook" | "Solenne";
  text: string;
  thought?: true;
  draft?: true;
}
/** A thing to tap by the road. `taps`: what each tap in turn gives (a thought, then an exchange). `wait`: her line if he stands by it. */
export interface WalkThing {
  id: string;
  kind: "post" | "thread" | "tower" | "lamp" | "cart" | "hook" | "house" | "sign";
  at: [number, number];
  h: number;
  taps: WalkLine[][];
  wait?: WalkLine[];
  /** A line for reaching it, with no tap (the far end of a site). */
  explore?: WalkLine[];
}

const W = 76, H = 41, MID = 20;

/** The road's row at column x, per stretch (the stand-in's gentle bends; stretch 4 bears right past its fork). */
export function roadY(n: Stretch, x: number): number {
  if (n === 4) return MID + Math.round(Math.max(0, x - 30) * 0.2);
  return MID + Math.round([0, 2.2, 1.6, 0][n]! * Math.sin(x / [1, 9, 12, 1][n]!));
}

export const DAYWALK = {
  on: 1,
  title: "The road by day",
  shrine: (n: Stretch) => `daywalk-${n}`,
  w: W,
  h: H,
  /** His pace against a run's walk (the brief's `speed`). */
  speed: 1.75,
  /** Her base pace as a share of his; her slowest once he hangs back; the gaps (tiles of road) between. */
  her: { pace: 0.9, slow: 0.35, near: 7, far: 14, lead: 5 },
  /** Fen behind her (tiles of road) until the rise; then beside Rook. */
  fenBack: 1.5,
  /** Where he starts, and the column that ends a stretch. */
  startX: 3,
  endX: W - 4,
  /** A line's time on screen: `lineSec` plus `perChar` a character, or its clip and a breath. */
  lineSec: 1.3,
  perChar: 0.05,
  afterClip: 0.4,
  /** Standing within `waitNear` tiles of a thing for `waitSec` brings her line unasked. A thing answers a tap from `reach` tiles. */
  waitSec: 4,
  waitNear: 2,
  reach: 2,
  /** The lift talk: the first time the gap is this or less, or once he is this share of the way down stretch 1. */
  talk: { gap: 3, mark: 0.5 },
  lift: [
    { who: "Rook", text: "The lift. Do you know it?" },
    { who: "Solenne", text: "I know where it is. I'm not taking you to it." },
    { who: "Rook", text: "Where are you going?" },
    { who: "Solenne", text: "The boy goes home to the city." },
  ] as WalkLine[],
  /** Stretch 2: stepping within `r` of the rise's edge shows the far view once; Fen comes to stand beside him. */
  rise: { at: [40, roadY(2, 40) - 7] as [number, number], r: 3 },
  /** Stretch 3: Fen's doorway (he stands and looks in, then pulls his hood lower), and the yard. */
  hamlet: { door: [45, roadY(3, 45) - 3] as [number, number], x0: 22, x1: 62 },
  /** Stretch 4: the fork, the side path to the sign, her mark past the fork, the shapes, the soft wall and the dead brazier. */
  fork: {
    x: 30,
    /** The side path: `len` tiles up and to the right from the fork, rising `rise` a tile. */
    len: 20,
    rise: 0.55,
    /** She stands this many tiles of road past the fork while he is on the path. */
    mark: 12,
    /** The cold starts this near the sign; the sign's words come up by themselves after this long beside it. */
    cold: 6,
    idleSec: 6,
    /** Still 1 holds this long when it came up by the wait rule. */
    /** The second still plays when she is this near him. */
    stepback: 3,
    /** He can go this many tiles past the sign. */
    wall: 4,
    /** The shapes at the path's far end, as offsets from the sign; the third is no taller than the boy. They step back this far as she comes. */
    shapes: [[6, -3, 1], [7, -2, 1], [8, -4, 0.55], [9, -2, 1], [7, -5, 1], [10, -4, 1]] as [number, number, number][],
    back: 2,
    /** The shapes at the land's edge near the end of the road (run 6's kind, harmless here), once he is this share of the way. */
    dusk: 0.72,
    edge: [[58, 3], [66, 2], [72, 12], [60, 38], [70, 37]] as [number, number][],
    brazier: 71,
    /** He is within this of her at the brazier: she turns to him, a beat, and run 6 is next. */
    meet: 4,
    beatSec: 2,
  },
  sign: {
    words: "PATH AHEAD HAS NO LAMPS. BEWARE OF NIGHTSHADES.",
    lines: [
      { who: "Solenne", text: "If you want to get killed on your own, Salvage, that's your problem." },
      { who: "Rook", text: "One of them is no taller than the boy.", draft: true },
      { who: "Solenne", text: "Every one of them was a person until the light was taken out.", draft: true },
      { who: "Rook", text: "It goes cold when one of their shadows reaches me.", draft: true },
      { who: "Solenne", text: "It is feeling for a way in, and you have no light to keep it out.", draft: true },
      { who: "Rook", text: "I have put light on them every night since the wreck.", draft: true },
      { who: "Solenne", text: "You put out what was left of them. They were already dead, Salvage.", draft: true },
    ] as WalkLine[],
  },
};

const signAt = (): [number, number] => [DAYWALK.fork.x + DAYWALK.fork.len, pathY(DAYWALK.fork.len)];
/** The side path's row, `i` tiles along it from the fork. */
export function pathY(i: number) {
  return MID - 1 - Math.round(i * DAYWALK.fork.rise);
}
export const DAYWALK_SIGN = signAt();

const T = (text: string): WalkLine => ({ who: "Rook", text, thought: true, draft: true });
const R = (text: string): WalkLine => ({ who: "Rook", text, draft: true });
const S = (text: string): WalkLine => ({ who: "Solenne", text, draft: true });

export const DAYWALK_THINGS: Record<Stretch, WalkThing[]> = {
  1: [{ id: "post", kind: "post", at: [34, roadY(1, 34) - 4], h: 1.2, taps: [[T("Someone has cut the same mark into every arm.")]], wait: [S("The order sits in the largest city and marks every road that leads to it.")] }],
  2: [
    {
      id: "thread", kind: "thread", at: [38, roadY(2, 40) - 10], h: 2.5,
      taps: [[T("From here it is thinner than a lamp wick.")], [R("How far is that?"), S("It is a day and a half at the boy's pace.")]],
      wait: [S("Look at it while you walk, Salvage.")],
    },
    {
      id: "tower", kind: "tower", at: [43, roadY(2, 40) - 10], h: 1.8,
      taps: [[T("That is a great deal of fire for nobody.")], [R("Who keeps a fire out there?"), S("Crews are paid to keep it fed.")], [R("It would take fifty lights a night to hold a fire that size."), S("It is brighter than the city.")]],
    },
  ],
  3: [
    { id: "lamp", kind: "lamp", at: [30, roadY(3, 30) - 3], h: 1.4, taps: [[T("Every one is trimmed and filled, and has a hood tied over it.")], [R("A hooded lamp is no use to anyone."), S("Covering every light they had did not hide them.")]] },
    { id: "cart", kind: "cart", at: [37, roadY(3, 37) + 2], h: 0.8, taps: [[T("They did not stop to take it.")]] },
    { id: "hook", kind: "hook", at: [46, roadY(3, 45) - 4], h: 0.9, taps: [[T("The hood on that hook is too small for the boy.")]] },
    { id: "last", kind: "house", at: [60, roadY(3, 60) - 3], h: 0.4, taps: [], explore: [S("There were forty people here two winters ago.")] },
  ],
  4: [{ id: "sign", kind: "sign", at: DAYWALK_SIGN, h: 1.3, taps: [] }],
};

/** A hash for the stand-in's scatter, the same every time. */
const hash = (x: number, y: number, n: number) => {
  let h = (x * 374761393 + y * 668265263 + n * 2147483647) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
};

/** The stand-in board for a stretch: open ground, the road (","), a scatter of wreck stubs ("#") away from it, the hamlet's houses and the two wrecks by the sign. */
export function daywalkRows(n: Stretch): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => "."));
  const F = DAYWALK.fork;
  const clear = (x: number, y: number) => {
    if (Math.abs(y - roadY(n, x)) <= 3) return true;
    if (n === 4) for (let i = -1; i <= F.len + F.wall + 2; i++) if (Math.abs(x - (F.x + i)) <= 2 && Math.abs(y - pathY(Math.min(i, F.len))) <= 3) return true;
    for (const t of DAYWALK_THINGS[n]) if (Math.abs(x - t.at[0]) <= 2 && Math.abs(y - t.at[1]) <= 2) return true;
    if (n === 2 && Math.hypot(x - DAYWALK.rise.at[0], y - DAYWALK.rise.at[1]) <= 6) return true;
    return false;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!clear(x, y) && hash(x, y, n) < 0.035) g[y]![x] = "#";
  for (let x = 0; x < W; x++) for (let d = -1; d <= 1; d++) g[roadY(n, x) + d]![x] = ",";
  if (n === 3) {
    // Six houses down the lane and a seventh at its end, each a block with the lane's side left open.
    for (const [hx, side] of [[26, -1], [26, 1], [34, -1], [41, 1], [50, -1], [50, 1], [60, -1]] as [number, number][]) {
      if (hx === 60) continue;
      for (let dx = -2; dx <= 2; dx++) for (let dy = 0; dy < 3; dy++) g[roadY(3, hx) + side * (5 + dy)]![hx + dx] = "#";
    }
    for (let dx = -2; dx <= 2; dx++) for (let dy = 0; dy < 3; dy++) g[roadY(3, 60) - 5 - dy]![60 + dx] = "#";
  }
  if (n === 4) {
    for (let i = 1; i <= F.len; i++) g[pathY(i)]![F.x + i] = ",";
    // Two wrecks either side of the path's far end, and the dark's edge past the soft wall.
    const [sx, sy] = DAYWALK_SIGN;
    for (let dx = 2; dx <= 6; dx++) for (const dy of [-6, -7, 2, 3]) g[sy + dy]![sx + dx] = "#";
  }
  return g.map((r) => r.join(""));
}
