// The wreck city below the order's wall (Arc 1 Part 2): one board for the arrival and runs 7, 8 and 9 (server/city.ts plays
// run 7; client/city-dress.ts draws the place). The board and every place on it are the maps thread's wreck-city.json
// (1 Dec; Ladi approved the city plan), copied here as it stands: nothing on it is moved. City tiles: x east, y south,
// the Fixer's door at (2, -3); `cityTile` turns one into a board tile. Every number in RUN7 is the gameplay thread's
// placeholder and a dial (part2-runs5-9-gameplay-v3.md, 1 Dec, on its branch) unless marked the build's.

import { Board, Tile, pt, type Pt } from "./board.js";
import type { Shrine } from "./maps.js";
import type { HeavyView } from "./heavy.js";

/** A city tile, or a point between tiles (the cart's line runs down the middle of a 4-wide lane, at x.5). */
export type XY = readonly [number, number];
/** A doorway and the tile its keeper stands on. */
export interface CityDoor {
  door: XY;
  stand: XY;
}

/** The shrine's id, and the board's frame in city tiles (93 by 67). */
export const CITY = { shrine: "city", name: "The wreck city", x0: -46, x1: 46, y0: -52, y1: 14 };

/**
 * The maps thread's rows, as drawn: "." a street, ":" an alley (walkable, dark), "w" a wisp's spot (walkable), "H" a
 * building, "W" the order's wall, "G" the small gate, "#" not on this board, "P" a street lamp on the wall lane (run 7; and one at [-22,8] on the lane south off the west of the Fixer's street, which no run uses and which is 7 wide, x -29 to -23, since 9 Dec for the third night's ball game: Ladi, "I'd rather have either of these streets widened", "Pick one of them that doesn't have a story use"; dead until that night),
 * "K" one of the gate's two plain lamps, "~" water (a flooded drain, run 9), "@" a low crate barricade (run 9: the
 * engine's well tile, so nobody walks past it but wisps, sight and reach pass), "T" the warehouse's bell tower (run 9),
 * "L" a lamp on the lamp line (run 8), "B" the Fixer's warehouse brazier (run 9), "d" a door, "n" Zohra's shutter window.
 * All but ".", ":", "w", "~" and "@" are solid.
 */
export const CITY_MAP: readonly string[] = [
  "#############################################################################################",
  "#############################################################################################",
  "#############################################################################################",
  "#############################################################################################",
  "#############################################################################################",
  "#############################################################################################",
  "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWGGGGWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW",
  "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWKGGGGKWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW",
  "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH.............HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH.............HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH.............HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHHHHH:HHHHHHHHHHHHHHHHH.............HHHHHHHHHHHHHHHHHHHHHHHdHHHLHdnHHHHH",
  "HHHHHHHHH:w:w:~~~@:HHHHHHHwHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHHHH.................HHHH",
  "HHHHHHHHHHHHHHHHHH:HHHHHHH:HHHHHHHHHHHHHHHH:w::wP....HHHHHHHHHHHH:w:w:::.................HHHH",
  "HHHHHHHHHHHHHHHHHH:HHHHHHHwHHHHHHHHH:HHHHHH::::::....HHHHHHHHHHHH:::::::.................HHHH",
  "HHHH:HHHHHHHHHHHHH:HHHHHHH:HHHHHHHHHwHHHHHHHHHHHH....::w::w:HHHHHHHHHHHH.................HHHH",
  "HHHHwHHHHHHHHHHHHH:HHHHHHH:HHHHHHHHH:HHHHHHHHHHHH....:::::::HHHHHHHHHHHH....LHHHHHHHHHHHHHHHH",
  "HHHH:HHHHHHHHHHHHH:HHHHHHH:HHHHHHHHHwHHHHHHHHHHHH....dHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHwHHHHHHHHHHHHH:HHHHHHH:HHHHHHHHH:HHHHHHHHHHHH..........HHHHHHHHHHHHd....HHHHHHHHHHHHHHHHH",
  "HHHH:HHHHHHHHHHHHH:HHHHHHH@HHHHHHHHH:HHHHHHHHHHHH..........PHHHHHHHHHHHH....:::::::HHHHHHHHHH",
  "HHHH:HHHHHHHHHHHHH:::::::::HHHHHHHHH:HHHHHHHHHHHH..........HHHHHHHHHHHHH....:::::::HHHHHHHHHH",
  "HHHH:HHHHHHHHHHHHHHHHHHHHH:HHHHHHHHH:HHHHHHHHHHHH..........HHHHHHHHHHHHH....dHHHH:wHHHHHHHHHH",
  "HHHH:HHHHHHHHHHHHHHHHHHHHH:HHHHHHHHH@HHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHH....HHHHH::::::::w::#",
  "HHHH@HHHHHHHHHHHHHHHHHHHHH:HHHHHHHHH:HHHHHHHHHHHHHHHHHH....::w::w:HHHHHd....HHHHH:::::w:::::#",
  "HHHH:::::::::HHHHHHHHHHHHH:HHHHHHHHH:HHHHHHHHHHHHHHHHHP....:::::::HHHHHH....LHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHHHHHHHH:HHHHHHHHH:HHHHHHHHHHHHHHHHHH....HHHHHHHH:w:w:....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHHHHHHHH:HHHHHHHHH:HHHHHHHHHHHHHHHHHH....dHHHHHHH:::::....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHTHHHHdH:HHHHHHHHH:HHHHHHHHHHH:w::w::....HHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHH.........HHHHHHH:HHHHHHHHHHH:::::::....::w::w:HHHHHd....HHHHH::::::::w::#",
  "HHHHHHHHHHHH:HHHHHHH.........HHHHHHH:HHHHHHHHHHHHHHHHHH....:::::::HHHHHH....HHHHH:::::w:::::#",
  "HHHHHHHHHHHH:HHHHHHH.........::::::::HHHHHHHHHHHHHHHHHH....PHHHHHHHHHHHH....HHHHH:wHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHH...BBB...HHHHHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHL....:::::::HHHHHHHHHH",
  "HHHHHHHHHHHH::::::::...BBB...HHHHHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHH....:::::::HHHHHHHHHH",
  "HHHHHHHHHHHH@HHHHHHH...BBB...HHHHHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHH.........HHHHHHHHHHHHHHHHHHHH..........HHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHH.........HHHHHHHHHHHHHHHHHHHH....P.....HHHHHHHHHHHHH....dHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHH.........HHHHHHHHHHHHHHHHHHHH..........HHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH..........HHHHHHHH:w:w:....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHwHHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHH:::::....LHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHH:HHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHwHHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHd....HHHHHHHHHHHHHHHHHHH....HHHHH::::::::w::#",
  "HHHHHHHHHHHH:HHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH....::w::w:HHHHHHHHHHHH....HHHHH:::::w:::::#",
  "HHHHHHHHHHHHHHHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH....:::::::HHHHHHHHHHHd....HHHHH:wHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHH...HHHHHHHHHHHHHHHH:w::w::....HHHHHHHHHHHHHHHHHHH....:::::::HHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHH...HHHHHHHHHHHHHHHH::::::P....HHHHHHHHHHHHHHHHHHH....:::::::HHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHHHL....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHHHH....dHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHHHHHHHH...HHHHHHHHHHHHHHHHHHHHHHd....HHHHdHHHHHHHHHHHHHH....HHHHHHHHHHHHHHHHH",
  "HHHHHH.................................................................................HHHHHH",
  "HHHHHH.................................................................................HHHHHH",
  "HHHHHH.................................................................................HHHHHH",
  "HHHHHH.................................................................................HHHHHH",
  "HHHHHH.................................................................................HHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHdHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......PHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
  "HHHHHHHHHHHHHHHHH.......HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH",
];

/** The legend letter at a city tile ("#" off the board). */
export function cityChar(x: number, y: number): string {
  return CITY_MAP[y - CITY.y0]?.[x - CITY.x0] ?? "#";
}

/** A city tile (or point) as a board tile: the board's (0, 0) is the city's (-46, -52). Half tiles round up. */
export function cityTile([x, y]: XY): Pt {
  return pt(Math.round(x) - CITY.x0, Math.round(y) - CITY.y0);
}
/** A city point in board coordinates, not rounded (the cart's line, a figure between tiles). */
export function cityAt([x, y]: XY): { x: number; y: number } {
  return { x: x - CITY.x0, y: y - CITY.y0 };
}
/** A board tile or point back in city tiles. */
export function cityXY(p: { x: number; y: number }): [number, number] {
  return [p.x + CITY.x0, p.y + CITY.y0];
}

/**
 * The rows for the engine (maps.ts): streets, alleys and wisp spots open ground ("."), water "~", a barricade the well
 * tile "@", the warehouse brazier "B" (nobody stands in it; a light can be brought to it), everything else solid ("#").
 * The city's own dress draws all of it, so no letter here is one of the engine's props.
 */
export const CITY_ROWS: string[] = CITY_MAP.map((row) => [...row].map((ch) => (ch === "." || ch === ":" || ch === "w" ? "." : ch === "~" || ch === "@" || ch === "B" ? ch : "#")).join(""));

/** Every place on the board, in city tiles (the maps thread's json, key for key). */
export const CITY_PLACE = {
  /** Backdrop only: the two distraction beacons far outside the city (bright steady points on the horizon), and the lift's lit column beyond the gate. */
  beacons: [[260, -300], [-320, -120]] as XY[],
  liftColumn: [5, -50] as XY,
  doors: {
    fixer: { door: [2, -3], stand: [2, -2] },
    fenMother: { door: [16, 3], stand: [16, 2] },
    warehouse: { door: [-22, -25], stand: [-22, -24] },
    zohra: { door: [40, -41], stand: [40, -40] },
  } as Record<"fixer" | "fenMother" | "warehouse" | "zohra", CityDoor>,
  /** Three of the Fixer's people at doorways on the wall lane (run 7). */
  fixersPeople: [{ door: [2, -12], stand: [3, -12] }, { door: [13, -26], stand: [12, -26] }, { door: [7, -35], stand: [6, -35] }] as CityDoor[],
  /** The lamp line's shopkeepers (run 8). */
  shops: [{ door: [25, -10], stand: [26, -10] }, { door: [30, -17], stand: [29, -17] }, { door: [25, -24], stand: [26, -24] }, { door: [30, -31], stand: [29, -31] }, { door: [25, -34], stand: [26, -34] }, { door: [34, -41], stand: [34, -40] }] as CityDoor[],
  /** Beat 4 on the map: they walk in on the road, turn up the Fixer's street, he meets them at his door; Fen runs to his mother's. */
  arrival: {
    from: [-26.5, 13] as XY,
    path: [[-26.5, 13], [-26.5, 0], [0, 0]] as XY[],
    fixerMeets: [2, -2] as XY,
    rookStops: [0, 0] as XY,
    solenneStops: [1, 1] as XY,
    fenStops: [-1, 1] as XY,
    fenRuns: [[-1, 1], [16, 2]] as XY[],
    wideFrom: [-26.5, 2] as XY,
  },
  /** Run 7, the wall lane: the cart's line from the Fixer's door to the small gate (51.5 tiles, the lane 4 wide), its six street lamps, seven side alleys [x0, y0, x1, y1] and their fourteen wisp spots. */
  run7: {
    start: { rook: [5.5, -4] as XY, porter: [4, -4] as XY, cart: [4.5, -3] as XY },
    cart: [[4.5, -3], [4.5, -16.5], [10.5, -16.5], [10.5, -32.5], [4.5, -32.5], [4.5, -42.5]] as XY[],
    cartPathLength: 51.5,
    laneWidth: 4,
    lamps: [[2, -8], [7, -17], [13, -22], [8, -28], [13, -33], [2, -39]] as XY[],
    alleys: [[-4, -9, 2, -8], [7, -11, 13, -10], [13, -24, 19, -23], [2, -25, 8, -24], [13, -29, 19, -28], [-3, -39, 2, -38], [7, -37, 13, -36]] as [number, number, number, number][],
    wisps: [[-3, -9], [0, -9], [12, -11], [9, -11], [18, -24], [15, -24], [3, -25], [6, -25], [18, -29], [15, -29], [-2, -39], [1, -39], [12, -37], [9, -37]] as XY[],
    /** The gate (the "G" tiles) and its two plain lamps on the wall (the "K" tiles). */
    gate: [3, -46, 6, -45] as [number, number, number, number],
    gateLamps: [[2, -45], [7, -45]] as XY[],
    end: { cartAt: [4.5, -42.5] as XY, rookHeld: [4.5, -40] as XY, cutTo: [2, -2] as XY },
  },
  /** Run 8, the lamp line: six lamps, six cross alleys, fifteen wisp spots, where thieves come in, and two doorways that are not shops. */
  run8: {
    start: { rook: [27.5, -3] as XY },
    lamps: [[25, -7], [30, -14], [25, -21], [30, -28], [30, -36], [38, -41]] as XY[],
    alleys: [[30, -9, 36, -8], [21, -15, 25, -14], [30, -21, 36, -20], [21, -27, 25, -26], [30, -33, 36, -32], [19, -39, 25, -38]] as [number, number, number, number][],
    wisps: [[22, -15], [24, -15], [22, -27], [24, -27], [20, -39], [22, -39], [43, -12], [40, -11], [43, -24], [40, -23], [43, -30], [40, -29], [36, -10], [36, -22], [36, -31]] as XY[],
    thievesEnter: [[45, -12], [45, -11], [45, -24], [45, -23], [45, -30], [45, -29]] as XY[],
    idleDoors: [{ door: [30, -6], stand: [29, -6] }, { door: [25, -29], stand: [26, -29] }] as CityDoor[],
    end: { rook: [38, -40] as XY, zohra: [40, -40] as XY, niece: [41, -41] as XY, cutTo: [2, -2] as XY },
  },
  /** Run 9, the warehouse alleys: the brazier, three routes that turn, five barred side alleys and the ten lights 6 to 8 behind their barricades. */
  run9: {
    start: { rook: [-22, -17] as XY },
    brazier: [-22, -20] as XY,
    routes: {
      west: [[-26, -20], [-34, -20], [-34, -28], [-42, -28]],
      north: [[-20, -24], [-20, -32], [-28, -32], [-28, -40]],
      east: [[-18, -22], [-10, -22], [-10, -29]],
    } as Record<"west" | "north" | "east", XY[]>,
    bars: {
      "west-far": { from: [-42, -28], barricade: [-42, -29] },
      "west-corner": { from: [-34, -20], barricade: [-34, -19] },
      "north-far": { from: [-28, -40], barricade: [-29, -40] },
      "north-corner": { from: [-20, -32], barricade: [-20, -33] },
      "east-far": { from: [-10, -29], barricade: [-10, -30] },
    } as Record<string, { from: XY; barricade: XY }>,
    lights: [
      { alley: "west-far", at: [-42, -34], depth: 6, stand: [-42, -28] },
      { alley: "west-far", at: [-42, -36], depth: 8, stand: [-42, -28] },
      { alley: "west-corner", at: [-34, -14], depth: 6, stand: [-34, -20] },
      { alley: "west-corner", at: [-34, -12], depth: 8, stand: [-34, -20] },
      { alley: "north-far", at: [-34, -40], depth: 6, stand: [-28, -40] },
      { alley: "north-far", at: [-36, -40], depth: 8, stand: [-28, -40] },
      { alley: "north-corner", at: [-20, -38], depth: 6, stand: [-20, -32] },
      { alley: "north-corner", at: [-20, -40], depth: 8, stand: [-20, -32] },
      { alley: "east-far", at: [-10, -35], depth: 6, stand: [-10, -29] },
      { alley: "east-far", at: [-10, -37], depth: 8, stand: [-10, -29] },
    ] as { alley: string; at: XY; depth: number; stand: XY }[],
    bellTower: [-27, -25] as XY,
    beam: { reach: 8, pool: 4 },
    end: { cutTo: [2, -2] as XY },
  },
  /** What each run shuts (shutters, carts, the Fixer's people): solid for that run only, so no run's ground reaches another's. */
  closed: {
    7: [[-5, -2], [-5, -1], [-5, 0], [-5, 1], [-5, 2], [14, -2], [14, -1], [14, 0], [14, 1], [14, 2], [-3, -44], [-3, -43], [-3, -42], [-3, -41], [11, -44], [11, -43], [11, -42], [11, -41]],
    8: [[19, -2], [19, -1], [19, 0], [19, 1], [19, 2], [36, -2], [36, -1], [36, 0], [36, 1], [36, 2]],
    9: [[-23, -2], [-22, -2], [-21, -2]],
  } as Record<7 | 8 | 9, XY[]>,
};
export type CityRun = 7 | 8 | 9;

/**
 * The shrine as maps.ts registers it, from what its `finish` makes of CITY_ROWS: there is no brazier at the board's middle
 * (it falls inside a building, which stays a building, so nothing banks there), the city draws itself (no hearth, no
 * island), a seat for the first guild at the Fixer's door, and every wisp spot as the default field (a run gives its own).
 */
export function cityShrine(sh: Shrine): Shrine {
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = CITY_ROWS[c.y + dy]![c.x + dx] === "." ? Tile.Floor : Tile.Wall;
  const spots: Pt[] = [];
  CITY_MAP.forEach((row, y) => [...row].forEach((ch, x) => ch === "w" && spots.push(pt(x, y))));
  const seat = cityTile(CITY_PLACE.doors.fixer.stand);
  return { ...sh, noHearth: true, spawnField: spots, starts: [[seat], [seat]] };
}

/** The board for one run: the shrine's, with that run's closed tiles solid. A copy, so each run closes only its own. */
export function cityBoard(base: Board, run: CityRun): Board {
  const b = new Board(base.width, base.height, base.tiles.slice());
  b.deep = base.deep;
  b.frame = base.frame;
  b.phoneSpan = base.phoneSpan;
  for (const xy of CITY_PLACE.closed[run]) {
    const q = cityTile(xy);
    b.tiles[q.y * b.width + q.x] = Tile.Wall;
  }
  return b;
}

/** A line of city points as a path: its length, and the point `s` tiles along it (past either end, straight on along that leg). */
export function pathLength(path: readonly XY[]): number {
  let n = 0;
  for (let i = 1; i < path.length; i++) n += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  return n;
}
export function pathAt(path: readonly XY[], s: number): [number, number] {
  let left = s;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!, [bx, by] = path[i]!, len = Math.hypot(bx - ax, by - ay);
    if (len === 0) continue;
    if ((left <= len || i === path.length - 1) && (left >= 0 || i === 1)) return [ax + ((bx - ax) * left) / len, ay + ((by - ay) * left) / len];
    left -= len;
  }
  return [path[0]![0], path[0]![1]];
}

/** The dials every city run's room reads (server/city.ts CityRoom): runs 8 and 9 give their own objects with at least these. */
export interface CityDials {
  shrine: string;
  title: string;
  /** The run's clock (ticks, 0.6 s each). */
  glass: number;
  /** Lights at a time, and the pause before one that went comes back at its spot. */
  wisps: number;
  respawnPause: number;
  /** The shard in his fist: open, a lit pool of this radius and pulls of this reach; covered, dark (he still pulls: Ladi, 5 Dec; only run 9's lantern needs to be open to draw a light). `open` 1: open at the start. */
  /** Heavy lights: how many of the spots nearest the run's line hold them (run 7). */
  heavy?: { near: number };
  shard: {
    pool: number;
    reach: number;
    open: number;
    /**
     * Her light away from her (Ladi, 5 Dec: "have her shard have a limited power source because Solenne is away from it. After using it,
     * it starts draining it's power and you have to hide it for it to charge back up"; the story thread's conditions the same day: only
     * once she has walked off, never dead, shown and not explained). Uncovered it runs down over `full` ticks, its pool shrinking to `small`
     * of its size; run right down it covers itself. Covered it fills again over `back` ticks, and cannot be uncovered below `least` of full.
     * It is never dead: covered and run down it still glows in his fist. `thought` (0 to 1): the level at which Rook first notices.
     */
    fill?: { full: number; back: number; least: number; small: number; thought: number };
  };
  /** The light round a loose light (tiles). */
  glow: number;
  /** Run 1's warmth marks: at none the round is lost. */
  warmth: number;
  /** The nightshades: how many, and run 1's numbers (jump tiles, ticks between jumps, how near takes hold, ticks between marks, how far lets go); `reach`: they come for him from this far when he is dark. */
  shades: { count: number; jump: readonly [number, number]; hold: readonly [number, number]; hold1: number; again: number; free: number; reach: number };
  /** A warning once, this many ticks before the glass runs out; the bell repeats every `every` ticks over the last `last`. */
  warn: number;
  bell: { last: number; every: number };
  /** A lost round: this long black before it starts again (s). */
  closeSec: number;
  /** The night's light on the scene, as a share of the day's (StoryView.dusk.sky). */
  sky: number;
}

/**
 * Run 7, the Fixer's job. The design gives the shape and no numbers ("Numbers are placeholders until sims and play"), so
 * every one here is the build's placeholder for the gameplay thread's bots to tune. Where the design is silent, the
 * build's pick is marked "the build's pick".
 */
/** Rook's thought the first time the shard runs down (the story thread's draft, 5 Dec; not seen by Ladi). Unvoiced. */
export const SHARD_DIMS = { who: "Rook", text: "It is going dim. It never did that on the road.", thought: true as const, draft: true as const };

export const RUN7 = {
  shrine: CITY.shrine,
  title: "The Fixer's job",
  /** The curfew glass: the gate shuts when it runs out. */
  glass: 220,
  /**
   * The cart: `speed` tiles a tick along its line while the porter walks. He walks `lead` tiles ahead of it, `side` tiles
   * to the left of its line (the maps thread's start: the cart at (4.5, -3), him at (4, -4)).
   */
  cart: { speed: 0.5, lead: 1, side: 0.5 },
  /**
   * The porter walks only where it is lit, and stops at the light's edge: he takes a step while the ground he would step
   * onto is inside a pool by `edge` tiles (0: right up to the pool's rim), in steps of `step` tiles. `rook` (the build's
   * pick, 0): whether Rook's own open pool counts as lit ground for him. 0, so the lights have to be pulled out and left.
   */
  porter: { edge: 0, step: 0.25, rook: 0 },
  /** The pools (tiles): a street lamp's, and the Fixer's doorway's at the foot of the lane (the build's: the start is lit). */
  lamp: { pool: 3 },
  door: { pool: 4.5 },
  /** The gate's two lamps: `pool` tiles at the start, dimming evenly to `low` of that as the curfew glass runs; out when it shuts. */
  gate: { pool: 4, low: 0.35 },
  /** A loose light's own pool. Lit lights light the ground for the porter wherever they lie. */
  glow: 2.5,
  /**
   * Lights: one at each of the maps thread's 14 spots at the start (fewer: the first `wisps` spots). `stay` (the build's
   * pick, 0: all night): ticks a light left resting off its spot stays lit; then it dims `dim` ticks, goes out, and is back
   * at its spot after `respawnPause`. `out` (the build's pick, 0: any number): lights he may have off their spots at a time.
   */
  wisps: 14,
  stay: 0,
  dim: 3,
  respawnPause: 6,
  out: 0,
  /**
   * `fill`: 8 seconds uncovered and 10 to fill from nothing are Ladi's (5 Dec, 6:15 PM: "You could get halfway through on 36 seconds. Make
   * it 8 seconds uncovered, 10 seconds to fully recover."), as ticks of 0.6 s; `least`, `small` and `thought` are this build's guesses. With
   * pulls no longer needing the shard, the stand-in bot reaches the gate at about tick 158 of 220 on most seeds, down to one warmth: not yet played by a person.
   */
  shard: { pool: 4, reach: 6, open: 1, fill: { full: 13, back: 17, least: 0.25, small: 0.5, thought: 0.5 } },
  /** Heavy lights (engine/heavy.ts): the `near` spots nearest the porter's line hold heavy ones, so the quick lights cost him shard and the free ones lie farther out in the dark. 2 (the gameplay thread, 5 Dec, until Ladi plays it: its bots could not settle the count). */
  heavy: { near: 2 },
  warmth: 3,
  /** The nightshades stand in the dark gaps and alleys, never on lit ground, and never within `off` tiles of the cart or the porter; run 1's hold numbers. Dark, he draws those within `reach` steps of him through the dark. */
  shades: { count: 6, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3, reach: 20, off: 2.5 },
  /** One far bell as a warning, then the gate's bell again and again over the last stretch only (a repeating sound is the emergency). */
  warn: 60,
  bell: { last: 30, every: 4 },
  closeSec: 2.2,
  sky: 0.32,
  /** The cart's progress on screen: this many pips. */
  pips: 10,
  /**
   * The end (ticks): the gate opens a crack over `open`, the crates go in over `crates`, it shuts over `shut`, and the
   * picture holds on the shut gate and the lit column for `hold` before the page moves on.
   */
  end: { open: 3, crates: 6, shut: 3, hold: 7 },
  /** 7e: the still of the crack in the gate as the crates go in (PANELS["run7-crack"]). 0: none. */
  crack: 1,
  /** A lost round at curfew: the gate's lamps go out and it stays shut this long before the black (ticks). */
  shutTicks: 3,
};
RUN7 satisfies CityDials;

/**
 * What a city run shows (StoryView.city, beside `run1` for the nightshades and his warmth, and `dusk` for the dark and
 * its pools). Board tiles throughout. The first block is every city run's; the rest is run 7's.
 */
export interface CityView extends HeavyView {
  run: CityRun;
  /** The glass: ticks left of how many. */
  left: number;
  of: number;
  /** The shard in his fist (the shape the fight and the wayside fires use), its pool and its reach. */
  shard: { shown: boolean; glow: number; of: number; /** Where the shard runs down (run 7): how full it is (0 to 1), and `low` while it is too far down to uncover. */ fill?: number; low?: true };
  pool: number;
  reach: number;
  /** The tick of the one warning bell; the bell that repeats over the last stretch. */
  warned?: number;
  bell: { last: number; every: number };
  /** Why the round was lost. */
  why?: string;
  see?: true;
  /** Run 7: the cart (where, the way it heads in radians, how far along its line of how far, the same in pips), and whether the porter is waiting at the dark's edge. */
  cart?: { x: number; y: number; dir: number; at: number; of: number; pips: number; pipsOf: number; waiting: boolean; crates: number };
  /** Run 7: the porter's player id. */
  porter?: number;
  /** Run 7: the street lamps' pools, and the gate: its two lamps (0 out to 1 full), how far it stands open (0 shut, 1 a crack), and the tick it shut at curfew. */
  lamps?: { x: number; y: number; r: number }[];
  /** Doorways standing open with light in them (board tiles, on the door's own tile): a pool with no post. */
  doors?: { x: number; y: number; r: number }[];
  gate?: { lamps: number; open: number; shut?: number };
  /** Run 7's end: when the cart came in, which part of it is playing, and where the picture holds. */
  end?: { at: number; part: "open" | "crates" | "shut" | "hold"; look: { x: number; y: number } };
  /** Run 8, the lamp line: its lamps, its people and the thief's lesson (engine/city8.ts). */
  run8?: import("./city8.js").Run8View;
  /** Run 9 (engine/city9.ts): the shuttered lantern's beam, the brazier, the water and the bell tower. */
  lantern?: import("./city9.js").LanternView;
}
