// Arc 1 Part 3, slice 1: the ranking house by day (server/house.ts plays it). A rough on a plain board, for Ladi to play the
// feel: the gameplay thread's brief (/mnt/project-files/gameplay/part3/house-day-build-brief.md, 30 Dec), its plan drawn as it
// was picked. Two rules are Ladi's (30 Dec): a door or a lever only works when light is on it, and the roof holds the lens with a
// lever that shuts it. Everything else here is the gameplay thread's draft or the build's, and every number is a dial.
//
// The house is a lit hall in a ring of dark corridors (the keepers' ring), walled round. Shutters come in pairs in a line, one in
// the hall's wall and one in the outer wall: open, light goes through them and he doesn't; shut, they are wall. The night (the
// next slice) uses these rooms, so the shutters, the keepers, the store's lights and the lens's lever are all state the room sets.

import type { Pt } from "./board.js";

type XY = readonly [number, number];

/**
 * The plan as the brief draws it (36 by 24), then the roof room below it (the build's; not on the brief's plan). In the north-east
 * corner, `x` is a barred door at the head of the covered way the chosen are taken down to the lift (which stands far off, by the
 * small gate), and `L` is the start of that way: both solid here.
 */
const PLAN = [
  "###########S###########s############",
  "#t,,,,,,,,,,,,,,wwww,,,,,,,,,,,#LLL#",
  "#,,,,,,,,,,,,,,,wwww,,,,,,,,,,,xLLL#",
  "#,,,,,,,,,,,,,,,wwww,,,,,,,,,,,#####",
  "###n#######s###########s######,,,,,#",
  "#,,,,,#..........b...........#,,,,,#",
  "#,,,,,#......................#,,,,,#",
  "#,,,,,#......................#,,,,,#",
  "s,,,,,s......................S,,,,,s",
  "#,,,,,#......................#,,,,,#",
  "#,,,,,#......................#,,,,,#",
  "#,,,,,#......................#,,,,,#",
  "#,,,,,#......................#,,,,,#",
  "#,,,,,#......................#,,,,,#",
  "#,,,,,#......................#,,,,,#",
  "s,,,,,s......................s,,,,,S",
  "#,,,,,#......................#,,,,,#",
  "#,,,,,#......................#,,,,,#",
  "#,,,,,#.......p.....g........#,,,,,#",
  "#,,,,,#####s#####d#####s######,,,,,#",
  "#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#",
  "#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#",
  "#RRR,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,c#",
  "###########s###########S############",
  // The roof room (the build's stand-in, off the plan): reached by the stair at (1,1); `v` is the stair down, `o` the lens in
  // its frame, `k` the lever that shuts it. Open sky (the city below) along its south side.
  "                                    ",
  "          ##############            ",
  "          #v,,,,,,,,,,,#            ",
  "          #,,,,,ooo,,,,#            ",
  "          #,,,,,ooo,k,,#            ",
  "          #,,,,,,,,,,,,#            ",
  "          #,,,,,,,,,,,,#            ",
  "          #,,,,,,,,,,,,#            ",
  "          ,,,,,,,,,,,,,,            ",
  "                                    ",
];

export const HOUSE_W = 36, HOUSE_H = PLAN.length;
/** The house's own rows (0 to 23); the roof room is below them. */
export const HOUSE_ROWS = 24;

/** The board's rows: the plan in the story maps' legend ("#" wall, "." ring, ";" the hall's boards, "@" the well, " " sky). */
export function houseRows(): string[] {
  return PLAN.map((row) =>
    [...row]
      .map((c) => (c === "#" || c === "x" || c === "L" || c === "o" ? "#" : c === "w" ? "@" : c === " " ? " " : c === "." || c === "b" || c === "p" || c === "g" ? ";" : "."))
      .join(""),
  );
}

/** One pair's shutter: where it is, its line (the way light goes through it), which wall it is in, and how it starts. */
export interface Shutter {
  id: string;
  at: XY;
  /** The way through it, inward to outward: (1,0) or (0,1) up to sign. */
  axis: XY;
  outer: boolean;
  open: boolean;
}

const sh = (id: string, x: number, y: number, outer: boolean, open: boolean): Shutter => ({ id, at: [x, y], axis: x === 0 || x === 6 || x === 29 || x === 35 ? [1, 0] : [0, 1], outer, open });

/** The shutters, as the brief has them (D: the gameplay thread's layout). */
export const SHUTTERS: readonly Shutter[] = [
  sh("west-upper-in", 6, 8, false, true), sh("west-upper-out", 0, 8, true, true),
  sh("west-lower-in", 6, 15, false, true), sh("west-lower-out", 0, 15, true, true),
  sh("east-upper-in", 29, 8, false, false), sh("east-upper-out", 35, 8, true, true),
  sh("east-lower-in", 29, 15, false, true), sh("east-lower-out", 35, 15, true, false),
  sh("north-left-in", 11, 4, false, true), sh("north-left-out", 11, 0, true, false),
  sh("north-right-in", 23, 4, false, true), sh("north-right-out", 23, 0, true, true),
  sh("south-left-in", 11, 19, false, true), sh("south-left-out", 11, 23, true, true),
  sh("south-right-in", 23, 19, false, true), sh("south-right-out", 23, 23, true, false),
];

/** The lit hall inside its walls (x 7 to 28, y 5 to 18): lit by the ranked, by day. */
export const HALL = { x0: 7, y0: 5, x1: 28, y1: 18 };
export const inHall = (p: { x: number; y: number }) => p.x >= HALL.x0 && p.x <= HALL.x1 && p.y >= HALL.y0 && p.y <= HALL.y1;
/** In the house proper (not the roof room). */
export const inHouse = (p: { x: number; y: number }) => p.y < HOUSE_ROWS;
export const onRoof = (p: { x: number; y: number }) => p.y >= HOUSE_ROWS;

export const HOUSE = {
  shrine: "house-day",
  title: "The ranking house",
  /** The hall's door (always lit by day: the hall's light is on it), the hatch, the stair's door, the store, the cellar. */
  door: [17, 19] as XY,
  hatch: [3, 4] as XY,
  stair: [1, 1] as XY,
  /** Where he steps off the stair at its foot, and at its top on the roof (and the roof's stair down). */
  stairFoot: [2, 1] as XY,
  roofLanding: [12, 26] as XY,
  roofDown: [11, 26] as XY,
  store: [[1, 22], [2, 22], [3, 22]] as XY[],
  cellar: [34, 22] as XY,
  well: { x0: 16, y0: 1, x1: 19, y1: 3 },
  /** The barred door at the head of the covered way to the lift (the gameplay thread's naming, 30 Dec): it never opens by day. */
  liftDoor: [31, 2] as XY,
  /** The roof: the lens in its frame (its middle) and the lever that shuts it. */
  lens: [17, 27] as XY,
  lever: [20, 28] as XY,
  /** The hall's things: the pegs (hoods, his lantern shut with the shard in it), the measuring glass, the great bell's rope. */
  pegs: [14, 18] as XY,
  glass: [20, 18] as XY,
  bellRope: [17, 5] as XY,
  /** His place, by the door. */
  place: [16, 18] as XY,
  /** The ranked: four rows of five, the brightest at the front (y 8) and the dimmest at the back (y 14). */
  rows: [8, 10, 12, 14],
  cols: [11, 14, 17, 20, 23],
  /** The three he meets (L who they are; their lines are the story thread's and none is final): the child at the head, a grown man by the door, and the newest, hooded, at the back. */
  child: [17, 6] as XY,
  man: [18, 18] as XY,
  newest: [23, 14] as XY,
  /** The house's keeper at his post with a lamp, and the main unit's guard at the lift with one (he never moves by day). */
  keeper: [3, 11] as XY,
  guard: [29, 2] as XY,
  /** The lesson's loose lights, lying lit in the hall once the lesson is over (D: about six; the build's tiles, each by a shutter or the door). */
  lesson: [[8, 8], [11, 6], [23, 6], [8, 15], [27, 15], [19, 16]] as XY[],

  // ---------------------------------------------------------------- dials (all the build's or the brief's drafts)
  /** A light's own glow, a keeper's lamp (2: the brief), and how far an open shutter's beam reaches along its line each side. */
  glow: 2,
  lamp: 2,
  beam: 1,
  /** The staff: pull reach (tiles; 6 as on the road, so a light past the well's far side can't be drawn across) and push reach. */
  pullReach: 6,
  pushReach: 3,
  /** A pushed light's tiles a tick, in a straight line (rule 6). */
  flight: 2,
  /** A keeper opening a shutter again (s), and the beat when he is caught before he is back in his place (s). */
  reopen: 3,
  caught: 1.2,
  /** A keeper fetches a loose lit light within this of him (his lamp and its glow touching) that he can see. */
  fetch: 4,
  /** The glass's gauge (0 to 1): the hall reads `rest`, under the low mark; the lesson climbs it at `climb` a second to `peak`. */
  gauge: { rest: 0.3, low: 0.5, top: 0.64, climb: 0.07, peak: 1, again: 2 },
  /** On the roof: the drill bell rings this long after he comes up (s); the three top ranks come up this long after it (s). */
  bell: 6,
  ranksUp: 4,
  /** The day ends this long after he is back in his place (s). */
  endBeat: 2,
};

/** The three top ranks who serve the roof (L): the front row's middle three. */
export const TOP_RANKS: XY[] = [[14, 8], [17, 8], [20, 8]];
/** Where they stand on the roof, round the lens. */
export const RANKS_ON_ROOF: XY[] = [[15, 29], [17, 30], [19, 29]];

/** The ranked's places, front row first (the child, the man and Rook are not among them). */
export function rankedPlaces(): XY[] {
  return HOUSE.rows.flatMap((y) => HOUSE.cols.map((x) => [x, y] as XY));
}

export const xy = (p: XY): Pt => ({ x: p[0], y: p[1] });
