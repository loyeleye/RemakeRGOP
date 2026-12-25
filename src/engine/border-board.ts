// Arc 1 Part 2, the border road, draft 4: the maps thread's board for the maze (docs/lanternfall/maps/border-road/build/
// board-fork-4.json on its branch, at 5c0bc38; Ladi, 5 Dec 2026, 2:09 AM PT: "This looks good"). Made from that file by
// a script, not by hand: change the json and make it again. Spots are from the board's middle, which is the maps
// thread's (0, -34): x east, y south. engine/border.ts has what each field means.

/** The rows as drawn: "." a street, "," dark open ground, "P" a lamp post, "B" fallen buildings (solid, 2 to 3 high), "x" a blockage at a dead end, "w" the dry well, "v" the drop at C8's end, "#" not on the board. 46 wide as drawn and 7 more of "#" to the east, and one more row of the yard's apron at the south end, so the board's middle is a tile's middle. */
export const BORDER_MAP = [
  "#####################################################",
  "#####################################################",
  "#########################...#########################",
  ",,,,,,,,,,,,,,,,,,,,,,,,.....,,,,,,,,,,,,,,,,,#######",
  ",,,,,,,,,,,,,,,,,,,,,,,,.....,,,,,,,,,,,,,,,,,#######",
  ",,,,,,,,,,,,,,,,,,,,,,,,.....,,,,,,,,,,,,,,,,,#######",
  ",,,,,,,,,,,,,,,,,,,,,,,,.....,,,,,,,,,,,,,,,,,#######",
  ",,,,,,,,,,,,,,,,,,,,,,,,.....,,,,,,,,,,,,,,,,,#######",
  ",,,,,,,,,,,,,,,,,,,,,,,,..P..,,,,,,,,,,,,,,,,,#######",
  ",,,,,,,,,,,,,,,,,,,,,,,,.....,,,,,,,,,,,,,,,,,#######",
  ",,,,,,,,,,,,,,,,,,,,,,,,.....,,,,,,,,,,,,,,,,,#######",
  ",,,,,,,,,,,,,,,,,,,,,,,,.....,,,,,,,,,,,,,,,,,#######",
  "BBBBBBBBBBBBBBBBBBBBBBBB.....BBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBBBBB.......................xxBB#######",
  "BBBBBBBBBBBBBBBBBB...........................B#######",
  "BBBBBBBBBBBBBBBBB...P.....P.....P......P..xxxB#######",
  "BBBBBBBBBBBBBBB.............................BB#######",
  "BBBBBBBBBBBBB.......BBBBBBBBBBBBB....BBBBBBBBB#######",
  "BBBBB...............BBBBBBBBBBBBBB....BBBBBBBB#######",
  "BBBBxw..P......P....BBBBBBBBBBBBBBB.P..BBBBBBB#######",
  "BBBB...................BBBBBBBBBBBB....BBBBBBB#######",
  "BBBBBx................P.BBBBBBBBBBBB....BBBBBB#######",
  "BBBBBBBBBBBBB.....BB.....BBBBBBBBBBBB...xBBBBB#######",
  "BBBBBBBBBBBBBB....BBBB....BBBBBBBBBBBBxxBBBBBB#######",
  "BBBBBBBBBBBBBB....BBBBB...BBBBBBBBBBBBBxBBBBBB#######",
  "BBBBBBBBBBBBBB....BBBBB....BBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBB..P..BBBBB....BBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBBB.....BBBB..P.BBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBB.....B.....BBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBBB.........BBBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBBB........BBBBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBB......P..BBBBBBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBB...........BBBBBBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBB....P....B....BBBBBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBB.......BBBBB....BBBBBBBBBBBBBBBBBBBBBB#######",
  "BBBBB...P....BBBBBBB............xxBBBBBBBBBBBB#######",
  "BBBvv.....BBBBBBBBBBB........P..xxxBBBBBBBBBBB#######",
  "BBBvv...BBBBBBBBBBBBB.P.........xxBBBBBBBBBBBB#######",
  "BBBvv.BBBBBBBBBBBBBBB.....BBBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBBBBBBBB....BBBBBBBBBBBBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBB,,,,,,.....,,,,,,,,,BBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBB,,,,,,,....,,,,,,,,,BBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBB,,,,,,,..P..,,,,,,,,BBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBB,,,,,,,.......,,,,,,BBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBB,,,,,,,.......,,,,,,BBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBB,,,,,,,.......,,,,,,BBBBBBBBBB#######",
  "BBBBBBBBBBBBBBBB,,,,,,,.......,,,,,,BBBBBBBBBB#######",
];

export interface BorderPost {
  id: string;
  /** Where the lamp hangs, and its solid tile. */
  at: [number, number];
  tile: [number, number];
  /** Where Fen stands once it is full: to light the next, at a fork to wait, at the end to look back. At a dead end, the spot at the fork he turns back to. */
  fen: [number, number];
  pack: [number, number];
  tend: [number, number];
  outrider: [number, number];
  /** The posts it leads to, and the posts that lead to it. */
  next: string[];
  parents: string[];
  /** Its street from each parent, tile by tile (the middle of the street). */
  street: Record<string, [number, number][]>;
  fork?: true;
  /** A dead end: where its blockage stands, what it is, and the fork Fen turns back to. */
  deadEnd?: { blockage: [number, number]; what: string; turnBack: string };
  /** Coin on the floor past it. */
  coin?: [number, number];
  /** The post itself: the crew's chalk mark on the straight route's, bent and bracketless on a dead end's, old and plain on the long way's. */
  clue: "chalk" | "bent" | "plain";
}

export const BORDER_POSTS: BorderPost[] = [
  { id: "L1", at: [0, -15], tile: [0, -15], fen: [0, -10], pack: [1, -17], tend: [-1, -17], outrider: [0, -18], next: ["L2"], parents: [], street: {  }, clue: "chalk" },
  { id: "L2", at: [0, -8.5], tile: [0, -8], fen: [0, -10], pack: [1, -10], tend: [-1, -10], outrider: [0, -12], next: ["A3", "S3"], parents: ["L1"], street: { L1: [[0, -14], [0, -13], [0, -12], [0, -11], [0, -10], [0, -9]] }, fork: true, clue: "chalk" },
  { id: "A3", at: [6.5, -8.5], tile: [6, -8], fen: [5, -9], pack: [5, -10], tend: [5, -8], outrider: [3, -9], next: ["A4", "A4b"], parents: ["L2"], street: { L2: [[1, -8], [2, -8], [3, -8], [4, -8], [5, -8]] }, fork: true, clue: "bent" },
  { id: "A4", at: [13, -8.5], tile: [13, -8], fen: [5, -9], pack: [11, -10], tend: [11, -8], outrider: [10, -9], next: [], parents: ["A3"], street: { A3: [[8, -8], [10, -8], [12, -8]] }, deadEnd: { blockage: [16, -8], what: "a fallen arch across the arcade, stone to the roof", turnBack: "A3" }, coin: [15, -8.5], clue: "bent" },
  { id: "A4b", at: [10.5, -3.5], tile: [10, -4], fen: [5, -9], pack: [10, -5], tend: [9, -4], outrider: [9, -6], next: [], parents: ["A3"], street: { A3: [[7, -8], [8, -7], [8, -6], [9, -5], [10, -5]] }, deadEnd: { blockage: [13, 0], what: "a cart on its side and the house front fallen over it", turnBack: "A3" }, clue: "bent" },
  { id: "S3", at: [-6.5, -8.5], tile: [-6, -8], fen: [-10, -4], pack: [-5, -8], tend: [-5, -10], outrider: [-4, -9], next: ["S4"], parents: ["L2"], street: { L2: [[-1, -8], [-2, -8], [-3, -8], [-4, -8], [-5, -8]] }, clue: "chalk" },
  { id: "S4", at: [-11, -3.5], tile: [-11, -4], fen: [-10, -5], pack: [-9, -4], tend: [-11, -5], outrider: [-9, -6], next: ["B5w", "S5", "B5e"], parents: ["S3"], street: { S3: [[-7, -8], [-8, -7], [-9, -6], [-10, -5]] }, fork: true, clue: "chalk" },
  { id: "B5w", at: [-17.5, -3.5], tile: [-18, -4], fen: [-10, -5], pack: [-16, -3], tend: [-16, -5], outrider: [-15, -4], next: [], parents: ["S4"], street: { S4: [[-12, -4], [-13, -4], [-14, -4], [-15, -4], [-16, -4], [-17, -4]] }, deadEnd: { blockage: [-21, -4], what: "the lane ends at a dry well, the houses round it fallen in", turnBack: "S4" }, clue: "bent" },
  { id: "S5", at: [-10, 3], tile: [-10, 3], fen: [-6, 7], pack: [-9, 1], tend: [-11, 2], outrider: [-10, 0], next: ["S6"], parents: ["S4"], street: { S4: [[-11, -3], [-11, -2], [-11, -1], [-10, 0], [-10, 1], [-10, 2]] }, clue: "chalk" },
  { id: "S6", at: [-5.5, 8], tile: [-6, 8], fen: [-7, 7], pack: [-6, 6], tend: [-7, 7], outrider: [-8, 6], next: ["C7", "S7"], parents: ["S5", "B6e"], street: { S5: [[-9, 4], [-8, 5], [-7, 6], [-7, 7], [-6, 7]], B6e: [[-1, 4], [-2, 5], [-3, 6], [-4, 7], [-5, 7], [-5, 8]] }, fork: true, clue: "chalk" },
  { id: "B5e", at: [-4.5, -2], tile: [-4, -2], fen: [-1, 2], pack: [-6, -3], tend: [-6, -1], outrider: [-7, -3], next: ["B6e"], parents: ["S4"], street: { S4: [[-10, -3], [-9, -3], [-8, -3], [-7, -3], [-6, -2], [-5, -2]] }, clue: "plain" },
  { id: "B6e", at: [0, 3.5], tile: [0, 4], fen: [-4, 7], pack: [0, 2], tend: [-2, 3], outrider: [-2, 1], next: ["S6"], parents: ["B5e"], street: { B5e: [[-4, -1], [-3, 0], [-2, 1], [-1, 2], [-1, 3], [0, 3]] }, clue: "plain" },
  { id: "C7", at: [-12, 9.5], tile: [-12, 10], fen: [-17, 12], pack: [-10, 10], tend: [-11, 8], outrider: [-9, 9], next: ["C8"], parents: ["S6"], street: { S6: [[-7, 8], [-8, 9], [-9, 9], [-10, 9], [-11, 9]] }, clue: "bent" },
  { id: "C8", at: [-18.5, 12.5], tile: [-18, 12], fen: [-7, 7], pack: [-17, 13], tend: [-17, 11], outrider: [-16, 11], next: [], parents: ["C7"], street: { C7: [[-13, 10], [-14, 10], [-15, 11], [-16, 11], [-17, 12]] }, deadEnd: { blockage: [-22, 14], what: "the street breaks off: a drop to the low ground, a long way down in the dark", turnBack: "S6" }, coin: [-20.5, 13.5], clue: "bent" },
  { id: "S7", at: [-3.5, 13.5], tile: [-4, 14], fen: [-4, 12], pack: [-3, 12], tend: [-5, 12], outrider: [-5, 11], next: ["L8", "D8"], parents: ["S6"], street: { S6: [[-5, 9], [-5, 10], [-4, 11], [-4, 12], [-4, 13]] }, fork: true, clue: "chalk" },
  { id: "L8", at: [-1, 19], tile: [-1, 19], fen: [0, 21], pack: [-1, 17], tend: [-3, 18], outrider: [-2, 16], next: [], parents: ["S7"], street: { S7: [[-3, 14], [-3, 15], [-2, 16], [-2, 17], [-1, 18]] }, clue: "chalk" },
  { id: "D8", at: [3, 13], tile: [3, 13], fen: [-4, 12], pack: [1, 12], tend: [1, 14], outrider: [0, 13], next: [], parents: ["S7"], street: { S7: [[-3, 13], [-2, 13], [-1, 13], [0, 13], [1, 13], [2, 13]] }, deadEnd: { blockage: [6, 13], what: "a wall of fallen floors, the yard's glow showing over it", turnBack: "S7" }, clue: "bent" },
];

/** The ways through: the straight one, the long way, and the five dead ends (each from the fork it leaves). */
export const BORDER_ROUTES = {"straight": ["L1", "L2", "S3", "S4", "S5", "S6", "S7", "L8"], "long": ["L1", "L2", "S3", "S4", "B5e", "B6e", "S6", "S7", "L8"], "deadEnds": [["L2", "A3", "A4"], ["L2", "A3", "A4b"], ["S4", "B5w"], ["S6", "C7", "C8"], ["S7", "D8"]]} as { straight: string[]; long: string[]; deadEnds: string[][] };

/** Cart ruts worn in the straight route's streets (a clue). */
export const BORDER_RUTS: [number, number][] = [[-11, -3], [-11, -2], [-11, -1], [-10, -5], [-10, 0], [-10, 1], [-10, 2], [-9, -6], [-9, 4], [-8, -7], [-8, 5], [-7, -8], [-7, 6], [-7, 7], [-6, 7], [-5, -8], [-5, 9], [-5, 10], [-4, -8], [-4, 11], [-4, 12], [-4, 13], [-3, -8], [-3, 14], [-3, 15], [-2, -8], [-2, 16], [-2, 17], [-1, -8], [-1, 18], [0, -14], [0, -13], [0, -12], [0, -11], [0, -10], [0, -9]];
