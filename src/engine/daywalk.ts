// Arc 1 Part 2, the day walk between runs 5 and 6 (Ladi's yes, 3 Dec 2026; the story thread's beats and lines in
// docs/lanternfall/part2-day-walk.md on main; the gameplay thread's play brief, workflow/p2-day-walk-play-brief.md).
// Four short stretches with a cut between them, Rook under the player's control in each: morning and the lift talk,
// the rise, the hamlet, and dusk with the fork to the sign. Nothing fails and nothing is timed.
//
// The boards are the maps thread's four stretches (daywalk-boards.ts, 3 Dec): every spot below is theirs, turned into
// board tiles. The ground is flat here: their heights (the road's climb to the rise, the path's fall) are not built yet.
// Every line marked `draft` is the story thread's draft, unjudged by Ladi, and shows its draft mark (the sign scene's seven are locked).

import { WALK_BOARDS } from "./daywalk-boards.js";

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
  kind: "post" | "view" | "lamp" | "cart" | "hook" | "house" | "sign";
  at: [number, number];
  h: number;
  taps: WalkLine[][];
  wait?: WalkLine[];
  /** A line for reaching it, with no tap (the far end of a site). */
  explore?: WalkLine[];
}

/** The board tile of a point in the maps thread's own frame (x along travel, y across). */
export function walkTile(n: Stretch, [x, y]: readonly [number, number]): [number, number] {
  const f = WALK_BOARDS[n].frame;
  return [Math.round(x) - f.x0, Math.round(y) - f.y0];
}
export const walkSize = (n: Stretch) => ({ w: WALK_BOARDS[n].rows[0]!.length, h: WALK_BOARDS[n].rows.length });
/** The road's centre row at board column x (a fraction): between the maps thread's centre points. */
export function roadAt(n: Stretch, x: number): number {
  const B = WALK_BOARDS[n], r = B.road, gx = x + B.frame.x0;
  let k = 0;
  while (k < r.length - 2 && gx > r[k + 1]![0]) k++;
  const [x0, y0] = r[k]!, [x1, y1] = r[k + 1]!;
  return y0 + ((y1 - y0) * Math.max(0, Math.min(1, (gx - x0) / (x1 - x0)))) - B.frame.y0;
}
/** The road's row at board column x. */
export const roadY = (n: Stretch, x: number) => Math.round(roadAt(n, x));
const spot = (n: Stretch, key: string) => WALK_BOARDS[n].spots[key] as [number, number];
const zone = (n: Stretch, key: string) => {
  const [x0, y0, x1, y1] = WALK_BOARDS[n].spots[key] as [number, number, number, number], f = WALK_BOARDS[n].frame;
  return { x0: x0 - f.x0, y0: y0 - f.y0, x1: x1 - f.x0, y1: y1 - f.y0 };
};
export const inZone = (z: { x0: number; y0: number; x1: number; y1: number }, p: { x: number; y: number }) => p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 && p.y <= z.y1;

export const DAYWALK = {
  /** A tap on ground he cannot stand on sends him to the nearest open tile within this many tiles of it (Ladi, 3 Dec: stuck at the sign). */
  snap: 10,
  on: 1,
  title: "The road by day",
  shrine: (n: Stretch) => `daywalk-${n}`,
  /** His pace against a run's walk (the brief's `speed`). */
  speed: 1.75,
  /** Her base pace as a share of his; her slowest once he hangs back; the gaps (tiles of road) between. */
  her: { pace: 0.9, slow: 0.35, near: 7, far: 14, lead: 5 },
  /** Fen behind her (tiles of road) until the rise; then beside Rook. */
  fenBack: 1.5,
  /** Where he starts (the maps thread's [0, 0]), and how far short of the board's end a stretch ends. */
  startX: 0,
  endBefore: 3,
  /** Stretches 2 to 4 open with him already walking this many tiles in. */
  walkIn: 3,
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
  /** Stretch 2: stepping into the rise's pocket shows the far view once; Fen comes to stand at its edge, and walks beside Rook from here on (or from this far past it). */
  rise: { zone: zone(2, "riseZone"), fen: walkTile(2, spot(2, "fenAtRise")), past: 8 },
  /** Stretch 3: while Rook is in the yard behind the houses, Fen stands in the doorway looking in. */
  hamlet: { yard: zone(3, "yardZone"), door: walkTile(3, spot(3, "fenInDoor")) },
  /** Stretch 4: the fork, her mark past it, the cold, the shapes, and the end of the road (run 6's board has the brazier). */
  fork: {
    x: walkTile(4, spot(4, "fork"))[0],
    /** She stands at this column of road while he is down the path (the maps thread's waitMark). */
    mark: walkTile(4, spot(4, "waitMark"))[0],
    /** He is off the road and on the path once he is this many rows north of its centre. */
    off: 4,
    /** The cold starts this near the sign; the sign's words come up by themselves after this long beside it. */
    cold: WALK_BOARDS[4].spots.coldFrom as number,
    idleSec: 6,
    /** The second still plays when she is this near him. */
    stepback: 3,
    /** The shapes on the dark ground past the soft wall (board tiles, and each one's height against a grown one: the third is no taller than the boy). They step back this far as she comes. */
    shapes: (WALK_BOARDS[4].spots.shapes as [number, number][]).map(([x, y], i) => [x - WALK_BOARDS[4].frame.x0, y - WALK_BOARDS[4].frame.y0, i === 2 ? 0.55 : 1] as [number, number, number]),
    back: [1.6, -1.2] as [number, number],
    /** The shapes at the land's edge near the end of the road (run 6's kind, harmless here), once he is this share of the way. */
    dusk: 0.72,
    edge: ([[58, -1], [66, 0], [74, 1], [62, 11], [72, 12]] as [number, number][]).map((q) => walkTile(4, q)),
    /** He is within this of her at the road's end: she turns to him, a beat, and run 6 is next. */
    meet: 4,
    beatSec: 2,
    /** While they come to him at the sign the view opens to hold all three: this much room round them (tiles), and never wider than `most`. */
    eye: { pad: 8, most: 34 },
  },
  sign: {
    words: "PATH AHEAD HAS NO LAMPS. BEWARE OF NIGHTSHADES.",
    // All seven are locked: Rook's as noted, hers by Ladi after playing it (3 Dec, 6:37 AM).
    lines: [
      { who: "Solenne", text: "If you want to get killed on your own, Salvage, that's your problem." },
      // Ladi's wording (3 Dec, 6:29 AM): he has a daughter of nine and would not talk round the boy.
      { who: "Rook", text: "One of them looks like a child." },
      { who: "Solenne", text: "Every one of them was a person until the light was taken out." },
      // Agreed by Ladi (3 Dec, 6:33 AM).
      { who: "Rook", text: "I go cold when one of their shadows touches me." },
      { who: "Solenne", text: "It is feeling for a way in, and you have no light to keep it out." },
      // The story thread's line, agreed by Ladi (3 Dec, 6:36 AM).
      { who: "Rook", text: "I thought I was only clearing the dark." },
      { who: "Solenne", text: "You put out what was left of them. They were already dead, Salvage." },
    ] as WalkLine[],
  },
};

export const DAYWALK_SIGN = walkTile(4, spot(4, "sign"));
/** Where he stands to read it. */
export const DAYWALK_SIGN_READ = walkTile(4, spot(4, "signRead"));

const T = (text: string): WalkLine => ({ who: "Rook", text, thought: true, draft: true });
const R = (text: string): WalkLine => ({ who: "Rook", text, draft: true });
const S = (text: string): WalkLine => ({ who: "Solenne", text, draft: true });

/**
 * The far view from the rise: what is tapped on the picture (`at`, a fraction of it; `r`, the ring's size as a fraction of its
 * height), each tap in turn giving a thought and then an exchange; and her line once he has looked and the picture is down.
 */
export const DAYWALK_RISE = {
  near: 1,
  spots: [
    {
      id: "tower", at: [0.275, 0.36] as [number, number], r: 0.13,
      taps: [[T("That is a great deal of fire for nobody.")], [R("Who keeps a fire out there?"), S("Crews are paid to keep it fed.")], [R("It would take fifty lights a night to hold a fire that size."), S("It is brighter than the city.")]],
    },
    {
      id: "thread", at: [0.726, 0.42] as [number, number], r: 0.13,
      taps: [[T("From here it is thinner than a lamp wick.")], [R("How far is that?"), S("It is a day and a half at this pace.")]],
    },
  ],
  after: [S("Look at it while you walk, Salvage.")],
};

const at = (n: Stretch, x: number, y: number) => walkTile(n, [x, y]);
export const DAYWALK_THINGS: Record<Stretch, WalkThing[]> = {
  1: [{ id: "post", kind: "post", at: walkTile(1, spot(1, "post")), h: 1.2, taps: [[T("Someone has cut the same mark into every arm.")]], wait: [S("The order sits in the largest city and marks every road that leads to it.")] }],
  // The rise: a circle at its edge. Walking up to it (or tapping it) brings up the far view, and the thread of light and the
  // tower are tapped on the picture itself (DAYWALK_RISE; Ladi, 3 Dec).
  2: [{ id: "view", kind: "view", at: walkTile(2, spot(2, "riseEdge")), h: 0, taps: [] }],
  3: [
    { id: "lamp", kind: "lamp", at: walkTile(3, spot(3, "lamp")), h: 1.4, taps: [[T("Every one is trimmed and filled, and has a hood tied over it.")], [R("A hooded lamp is no use to anyone."), S("Covering every light they had did not hide them.")]] },
    { id: "cart", kind: "cart", at: at(3, 44, -12), h: 0.8, taps: [[T("They did not stop to take it.")]] },
    // The small hood on its hook, on the wall beside the doorway Fen stands in.
    { id: "hook", kind: "hook", at: at(3, 32, -8), h: 1.2, taps: [[T("The hood on that hook would fit a small child at most...")]] },
    { id: "last", kind: "house", at: walkTile(3, spot(3, "lastHouse")), h: 0.4, taps: [], explore: [S("There were forty people here two winters ago.")] },
  ],
  4: [{ id: "sign", kind: "sign", at: DAYWALK_SIGN, h: 1.3, taps: [] }],
};

/** Solid things the board has that are drawn as their own pieces, not as wreck stubs: houses (each a box of tiles), the lane's cold lamp posts. */
export function walkPieces(n: Stretch): { houses: [number, number, number, number][]; lamps: [number, number][] } {
  const rows = WALK_BOARDS[n].rows, seen = new Set<string>(), houses: [number, number, number, number][] = [], lamps: [number, number][] = [];
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === "l") lamps.push([x, y]);
      if (ch !== "H" && ch !== "d") return;
      if (seen.has(`${x},${y}`) || ch === "d") return;
      // One house: the run of H (and its doorway) from here, right and down.
      let x1 = x, y1 = y;
      const isH = (c: string | undefined) => c === "H" || c === "d";
      while (isH(rows[y]![x1 + 1])) x1++;
      while (isH(rows[y1 + 1]?.[x])) y1++;
      for (let yy = y; yy <= y1; yy++) for (let xx = x; xx <= x1; xx++) seen.add(`${xx},${yy}`);
      houses.push([x, y, x1, y1]);
    }),
  );
  return { houses, lamps };
}

/** The board's rows for the engine: walkable ground as open floor, wrecks as stubs, and everything drawn as its own piece (or off the board) as edge. */
export function daywalkRows(n: Stretch): string[] {
  return WALK_BOARDS[n].rows.map((row) => [...row].map((ch) => ("r.ydp".includes(ch) ? "." : ch === "#" ? "#" : " ")).join(""));
}
