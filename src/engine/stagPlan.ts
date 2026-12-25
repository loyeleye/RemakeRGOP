/**
 * The new Night Glade for two guilds (three and four have their own boards, in stagBoards.ts), drawn whole and the same turned half round: the trees round the rim and the great tree's roots
 * (`#`), low bushes and boulders (`o`), and the track the two lantern stags run on. The bushes hold wisps back but a
 * staff reaches over them, and they are shaped into alcoves: from most places a wisp in one catches on the bushes, but
 * from a few spots a pull slides it out, which saves the run round to it.
 */
import { Tile, type Board, type Pt } from "./board.js";

export const GLADE_ROWS = [
  "                                                                       ",
  "                                                                       ",
  "                                                                       ",
  "                                                                       ",
  "                                      ###                              ",
  "                              ##############                           ",
  "                          #########.######.....                        ",
  "                     ####.....###...................###                ",
  "                 ##....................................####            ",
  "               ###................o..........oo..oo......####          ",
  "              ###...ooo...........oo..oooooo.ooo.oo........###         ",
  "             ###....ooo.oo.oo.o...ooo.oooooo.....oo.........###        ",
  "            ###.........oooooooo...oo.ooooo..................###       ",
  "           ###...........oooooooo.....o.......................###      ",
  "          ###..ooo.......ooooooo..............................###      ",
  "         ###...oooo......oooooo.........................oooo...###     ",
  "         ###....ooo......ooo.............................ooo...###     ",
  "        ####....ooo.oo.........................o.........ooo.ooo###    ",
  "       ####.....o...o........................ooo.........ooooooo###    ",
  "      #####.....oo.....................o....oooo.........oooooo.###    ",
  "      #####.....o..............##......#.....oo............oo...###    ",
  "     ####.................................................oo....###    ",
  "     ###...................o..............................o.....###    ",
  "     ##................1.......................2................##     ",
  "    ###.....o..............................o...................###     ",
  "    ###....oo.................................................####     ",
  "    ###...oo............oo.....#......##..............o.....#####      ",
  "    ###.oooooo.........oooo....o.....................oo.....#####      ",
  "    ###ooooooo.........ooo........................o...o.....####       ",
  "    ###ooo.ooo.........o.........................oo.ooo....####        ",
  "     ###...ooo.............................ooo......ooo....###         ",
  "     ###...oooo.........................oooooo......oooo...###         ",
  "      ###..............................ooooooo.......ooo..###          ",
  "      ###.......................o.....oooooooo...........###           ",
  "       ###..................ooooo.oo...oooooooo.........###            ",
  "        ###.........oo.....oooooo.ooo...o.oo.oo.ooo....###             ",
  "         ###........oo.ooo.oooooo..oo...........ooo...###              ",
  "          ####......oo..oo..........o................###               ",
  "            ####....................................##                 ",
  "                ###...................###.....####                     ",
  "                        .....######.#########                          ",
  "                           ##############                              ",
  "                              ###                                      ",
  "                                                                       ",
  "                                                                       ",
  "                                                                       ",
  "                                                                       ",
];

/** The stags' track, tile by tile and clockwise, as offsets from the brazier. The second half is the first turned half round. */
const STAG_TRACK: readonly (readonly [number, number])[] = [
  [0, -6], [1, -6], [2, -7], [3, -7], [4, -7], [5, -7], [6, -8], [7, -8], [8, -8], [9, -8],
  [10, -9], [11, -9], [12, -9], [13, -9], [14, -9], [15, -8], [16, -8], [17, -7], [18, -6], [19, -5],
  [19, -4], [18, -3], [18, -2], [17, -1], [17, 0], [16, 1], [15, 2], [14, 2], [13, 2], [12, 3],
  [11, 3], [10, 3], [9, 3], [8, 4], [7, 4], [6, 4], [5, 5], [4, 5], [3, 5], [2, 6],
  [1, 6], [0, 6], [-1, 6], [-2, 7], [-3, 7], [-4, 7], [-5, 7], [-6, 8], [-7, 8], [-8, 8],
  [-9, 8], [-10, 9], [-11, 9], [-12, 9], [-13, 9], [-14, 9], [-15, 8], [-16, 8], [-17, 7], [-18, 6],
  [-19, 5], [-19, 4], [-18, 3], [-18, 2], [-17, 1], [-17, 0], [-16, -1], [-15, -2], [-14, -2], [-13, -2],
  [-12, -3], [-11, -3], [-10, -3], [-9, -3], [-8, -4], [-7, -4], [-6, -4], [-5, -5], [-4, -5], [-3, -5],
  [-2, -6], [-1, -6],
];

/**
 * The alcoves' ground in the north half, as offsets from the brazier: from a distance, at most one pull in five frees a
 * wisp here. The south half is the same turned half round. Work it out again if the bushes move.
 */
const ALCOVES_NORTH: readonly (readonly [number, number])[] = [
  [7, -17], [8, -17], [11, -17], [1, -16], [3, -16], [4, -16], [5, -16], [6, -16], [7, -16], [8, -16], [10, -16], [11, -16],
  [12, -16], [13, -16], [14, -16], [15, -16], [16, -16], [-15, -15], [-14, -15], [-13, -15], [-1, -15], [0, -15], [1, -15],
  [3, -15], [4, -15], [5, -15], [6, -15], [7, -15], [8, -15], [9, -15], [10, -15], [11, -15], [13, -15], [14, -15],
  [15, -15], [-15, -14], [-14, -14], [-13, -14], [-11, -14], [-10, -14], [-9, -14], [-8, -14], [-7, -14], [3, -14],
  [4, -14], [5, -14], [6, -14], [7, -14], [8, -14], [-11, -13], [-10, -13], [-9, -13], [-8, -13], [-7, -13], [-6, -13],
  [-22, -9], [-21, -9], [-22, -8], [-21, -8], [26, -8], [27, -8], [26, -7], [27, -7], [-20, -6], [25, -6], [-20, -5],
  [-20, -4], [28, -4], [26, -3], [27, -3], [28, -3], [25, -2], [26, -2], [27, -2], [28, -2], [-12, -1], [-11, -1], [24, -1],
  [25, -1], [26, -1], [27, -1], [28, -1],
];
const ALCOVES = [...ALCOVES_NORTH, ...ALCOVES_NORTH.map(([x, y]) => [-x, -y] as const)];

/** Where the stags run on one board, and the alcoves round about. */
export interface StagCourse {
  /** The track, tile by tile and clockwise, as offsets from the brazier. */
  track: readonly (readonly [number, number])[];
  /** Where on the track each stag stands as a round starts. */
  starts: readonly number[];
  /** The alcoves' ground, as offsets from the brazier. */
  alcoves: readonly (readonly [number, number])[];
}

/** The two-guild board's course: two stags, half a lap apart. */
export const GLADE_COURSE: StagCourse = { track: STAG_TRACK, starts: [6, 47], alcoves: ALCOVES };

/** How many places behind its stag the first wisp of a line rides. */
export const STAG_GAP = 2;

/** The rules of the lantern stags. */
export interface Stags {
  course: StagCourse;
  /** Tiles a tick. */
  speed: number;
  /** A loose wisp this near a passing stag (Chebyshev) joins its line. */
  reach: number;
  /** Ticks after a staff was last on a wisp before a stag can take it. */
  again: number;
  /** The share of banked wisps that come back at the end of a stag's line. */
  tail: number;
  /** The share that come back in an alcove. The rest are placed as on any shrine. */
  alcove: number;
}

const wrap = (c: StagCourse, i: number) => ((i % c.track.length) + c.track.length) % c.track.length;

/** The tile at a place on the track, on a board with this centre. */
export function trackTile(course: StagCourse, center: Pt, i: number): Pt {
  const [x, y] = course.track[wrap(course, i)]!;
  return { x: center.x + x, y: center.y + y };
}

/** The place on the track of the `k`th wisp (from 0) behind a stag at place `i`. */
export const linePlace = (course: StagCourse, i: number, k: number) => wrap(course, i - STAG_GAP - k);

/** A stag's place on the track after moving on `by` tiles. */
export const stagOn = (course: StagCourse, i: number, by: number) => wrap(course, i + by);

/** Is this tile a low bush, not a lone boulder? Bushes grow in clumps. */
export function isBush(b: Board, i: number) {
  return b.tiles[i] === Tile.Rock && [1, -1, b.width, -b.width].some((o) => b.tiles[i + o] === Tile.Rock);
}
