/**
 * The new Night Glade, drawn whole and the same turned half round: the trees round the rim and the great tree's roots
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
export const STAG_TRACK: readonly (readonly [number, number])[] = [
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

/** Where on the track the first stag stands as a round starts. The other is half a lap on. */
export const STAG_START = 6;
/** How many places behind its stag the first wisp of a line rides. */
export const STAG_GAP = 2;

/** The rules of the lantern stags. */
export interface Stags {
  /** Tiles a tick. */
  speed: number;
  /** A loose wisp this near a passing stag (Chebyshev) joins its line. */
  reach: number;
  /** Ticks after a staff was last on a wisp before a stag can take it. */
  again: number;
  /** The share of banked wisps that come back at the end of a stag's line. */
  tail: number;
}

const wrap = (i: number) => ((i % STAG_TRACK.length) + STAG_TRACK.length) % STAG_TRACK.length;

/** The tile at a place on the track, on a board with this centre. */
export function trackTile(center: Pt, i: number): Pt {
  const [x, y] = STAG_TRACK[wrap(i)]!;
  return { x: center.x + x, y: center.y + y };
}

/** The place on the track of the `k`th wisp (from 0) behind a stag at place `i`. */
export const linePlace = (i: number, k: number) => wrap(i - STAG_GAP - k);

/** A stag's place on the track after moving on `by` tiles. */
export const stagOn = (i: number, by: number) => wrap(i + by);

/** Is this tile a low bush, not a lone boulder? Bushes grow in clumps. */
export function isBush(b: Board, i: number) {
  return b.tiles[i] === Tile.Rock && [1, -1, b.width, -b.width].some((o) => b.tiles[i + o] === Tile.Rock);
}
