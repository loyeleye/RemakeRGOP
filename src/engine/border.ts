// Arc 1 Part 2, the border run: lighting the road with Fen, between the camp and the brazier yard (Ladi, 1 Dec,
// 3:12 PM: the lamp-lighting run with Fen put back between run 1 and run 2). The design is the gameplay thread's
// (docs/lanternfall/part2-border-run-v2.md, 1 Dec, DRAFT): run 1's rules on a road. Fen starts a lamp, a small
// circle; Rook banks lights into it and it grows; full, it reaches the next post and Fen walks on. Run 1's pull,
// nightshades and three marks of warmth; at none the newest lamp goes back to Fen's small flame and he wakes on lit
// ground behind it. The place is the maps thread's (places/border-road/build/board.json and pieces.json, draft 2).
// Every number is the gameplay thread's placeholder and a dial (the debug page, ?p2=), unless marked the build's.
// The words are the story thread's draft of 1 Dec, not voiced: shown with the draft mark.
//
// Board tiles: x east, y south, from the board's middle, which is (0, -34) in the maps thread's frame (the brazier
// yard's own): add 34 to its y. There is no brazier (the shrine's `noHearth`): the bank is the newest lamp's post.

import { CREW, type CampLine } from "./camp.js";

const D = (who: string, text: string): CampLine => ({ who, text });

export const BORDER = {
  shrine: "border-road",
  title: "The border road",
  /** Banks to take a lamp from Fen's flame to full (the brief: 2 or 3). */
  banks: 2,
  /** A lamp's lit circle (tiles): as Fen lights it, and full, when it reaches the next post. */
  lamp: { fen: 3, full: 7.5 },
  /** The scripted one (the first time L2 is lit, never after a loss): this post starts as a flame this small and needs one bank more. 0 for `post`: off. */
  small: { post: 2, lit: 1.5 },
  /** Lights at a time, lying this far from the newest post (the board's band), and never nearer its lit edge than `past`; back this many ticks after one is banked. */
  wisps: 4,
  band: { near: 5, far: 11 },
  past: 1,
  respawnPause: 10,
  /** When Fen lights the next post, the lights left behind the band come back in it, one each this many ticks; after a loss every light does, so the same lie of them is not met twice (the build's). */
  regather: 3,
  /** Run 1's pull: reach 4, a push aimed within 40 degrees of the lamp goes on into it, bending over 3 tiles. */
  pullReach: 4,
  pushHome: 40,
  homeBend: 3,
  /** In the light: inside any lamp's circle or the camp's (and half a tile), or within this many tiles of any light. */
  glow: 1.5,
  /** Warmth: three marks; one back a bank. */
  warmth: 3,
  /** Run 1's nightshades (engine/run1.ts has what each means). */
  shades: { start: 2, far: 10, still: 10, per: 2, most: 5, jump: [1, 2] as [number, number], hold: [1, 3] as [number, number], hold1: 1.05, again: 4, free: 1.3, snuff: 1, back: 6, backFar: 10 },
  /** Fen: his walk (tiles a tick), how long his spark takes to reach the post (ticks), and how long he waits at the start before the first, while Outrider's ask is read, or `asked` where the ask was heard in the piece before (ticks; the build's). */
  fen: { speed: 1, spark: 2, first: 12, asked: 3 },
  /** The crew come on one lamp behind, this many ticks after a lamp is lit (the build's). */
  crewAfter: 3,
  /** The work song changes at these banks, counted over the whole road (the brief). */
  song: { first: 3, second: 6 },
  /** The scene's own light, as a share of the camp's night (the dark outside the pools is laid over it; the build's). */
  sky: 0.45,
  /** The dark closing over him: this long black before he wakes (s, run 1's). */
  closeSec: 2.2,
  /** The end: this long after L4 fills, Fen looks back up the road; this long after that, the next piece (s, the build's). */
  end: { lookSec: 1.5, holdSec: 3.5 },
  /** The camp's lit border (the board: lit from the gate to y -48): its two gate lamps' pools. */
  camp: [
    { x: -2.2, y: -20.4, r: 6.5 },
    { x: 2.2, y: -20.4, r: 6.5 },
  ],
  /** The yard's lit apron at the far end (the board: y -14 to -12 and its gate). */
  apron: { x: 0, y: 22, r: 3.2 },
  /** Where they start, in the camp's light (the board's `start`; the crew's spots are the build's). */
  rook: [0, -17] as const,
  fen0: [2.8, -16] as const,
  /** Fen lights the first post from the camp light's edge (the build's). */
  fenFirst: [3, -15] as const,
  crew0: { pack: [-3, -19], tend: [4, -19], outrider: [-2, -17] } as Record<"pack" | "tend" | "outrider", [number, number]>,
  /** Who the crew are: the board's `pack` and `tend` spots, and Outrider on the road's centre line. They never pull. */
  crew: { pack: CREW.gate, tend: CREW.lamp, outrider: CREW.outrider },
  /** The posts down the road (the board's L1 to L4): where the lamp hangs, its solid tile, where Fen stands once it is full (to light the next, or at the end to look back), and the crew's spots for when the next post is the newest. */
  posts: [
    { id: "L1", at: [4.9, -6.5], tile: [5, -6], fen: [-0.5, -5.0], pack: [3.4, -7.5], tend: [3.7, -5.3], outrider: [1.9, -6.5] },
    { id: "L2", at: [2.6, 0.1], tile: [3, 0], fen: [-2.9, 1.3], pack: [1.1, -0.9], tend: [1.4, 1.3], outrider: [-0.4, 0.1] },
    { id: "L3", at: [0.6, 6.8], tile: [1, 7], fen: [-4.5, 9.2], pack: [-0.9, 5.8], tend: [-0.6, 8.0], outrider: [-2.4, 6.8] },
    { id: "L4", at: [1.2, 13.8], tile: [1, 14], fen: [-2.3, 18.2], pack: [-0.3, 12.8], tend: [0.0, 15.0], outrider: [-1.8, 13.8] },
  ] as { id: string; at: [number, number]; tile: [number, number]; fen: [number, number]; pack: [number, number]; tend: [number, number]; outrider: [number, number] }[],
  /**
   * The walk to the ruin, afterwards (the maps thread's part2-story-spots, plan 4, approved by Ladi 1 Dec): the four lamps
   * full, no lights and no warmth rule, the nightshades held at the light's edge. He starts at the camp's gate; Outrider
   * walks a tile off his west shoulder, the others in a loose file this many tiles behind, a tile apart, the boy last;
   * stepping onto the yard's apron (this row and south of it) ends it, after `endSec` (the build's).
   */
  walk: {
    rook: [0, -19] as const,
    /** Where the file stands at the start, in its order (the gate one, the lamp hand, the lantern man, the cook, the boy): in the gateway and just outside it. */
    file: [[1, -20], [-1, -20], [0, -21], [1, -21], [-1, -21]] as [number, number][],
    behind: 3,
    apronRow: 21,
    endSec: 1.2,
    /** Where the nightshades stand, a tile or so past the lit edge down both sides (the build's spots; the maps thread has none for the road). */
    shades: [[-9.5, -10], [12.5, -8.5], [-8.5, -1.5], [10.5, 1], [-10, 6], [9, 8.5], [-9.5, 13], [9, 16.5], [-8, 20.5]] as [number, number][],
  },
  /** The story thread's draft lines (1 Dec, not voiced): at the gate before play; as Fen lights L1; after L1 is full; as the small flame is lit. */
  lines: {
    gate: D(CREW.outrider, "Can you light a post, friend? I'd say you can. The boy sparks them, you feed them, and we've a road to the yard by morning."),
    first: D(CREW.boy, "I can light them, I can light all of them, I just can't make them stay lit, that's the bit they want you for."),
    full1: D("Rook", "Keep it small."),
    small: D(CREW.boy, "You said keep it small, so I kept it small, that's the smallest one I've ever done."),
  },
};

/** The lamp's lit circle after `fed` banks of `of` (tiles). The small one's first bank only brings it up to Fen's usual flame. */
export function borderLit(fed: number, of: number, small: boolean) {
  const L = BORDER.lamp, k = Math.max(0, Math.min(fed, of));
  if (small) return k === 0 ? BORDER.small.lit : L.fen + ((L.full - L.fen) * (k - 1)) / Math.max(1, of - 1);
  return L.fen + ((L.full - L.fen) * k) / Math.max(1, of);
}

/**
 * The board (board.json's rows, draft 2): ':' the road's old street stones and '.' the dark ground beside it, both open;
 * 'o' a lamp post or a low rubble heap (nobody walks through, a pull reaches past); '#' a ruin stub, and the camp's wall
 * at the north end; '1' Rook's start. 35 wide; the board's 46 rows and one more of the yard's apron at the south end,
 * so the board's middle is a tile's middle (0, -34 in the maps thread's frame).
 */
export const BORDER_ROWS = [
  "###################################",
  "###################################",
  "################:::################",
  "...............:::::...............",
  ".....#..........:::::..............",
  "................:::::..............",
  "............#...:1:::..............",
  ".................:::::.............",
  ".................:::::.............",
  ".................:::::.............",
  ".........#.....o.:::::.............",
  ".................:::::.............",
  ".......#.........::::::............",
  ".................:::::.............",
  ".......#.........:::::......o......",
  ".................:::::.............",
  "..........#......:::::.............",
  ".................:::::o............",
  ".....#..........:::::..............",
  "................:::::..............",
  "................:::::........o.....",
  "...............:::::...............",
  "...............:::::...............",
  "...............:::::o..............",
  ".#............:::::................",
  "..............:::::................",
  "..#...........:::::....o...........",
  ".............:::::.................",
  "........o....:::::........o........",
  ".............:::::.................",
  "....#..o.....:::::o...........#....",
  ".............:::::.................",
  "..#.........::::::.................",
  ".............:::::.................",
  ".............:::::............#....",
  ".............:::::.................",
  ".............:::::.................",
  ".............:::::o................",
  "..............:::::................",
  "..............:::::................",
  "....#.........:::::................",
  "...............:::::...............",
  "...............:::::...............",
  ".........#....:::::::....#.........",
  ".#............:::::::..............",
  "..............:::::::..............",
  "..............:::::::..............",
];

/**
 * Every piece on the road (pieces.json): board x, board y, yaw in degrees. The camp's walls and gate at the north end
 * and the yard's at the south are scenery past the board's ends (camp-walls and yard-walls are drawn in the maps
 * thread's frame, so they stand 34 south to land on this board).
 */
export const BORDER_PIECES: readonly { m: string; at: [number, number]; yaw?: number; lit?: true }[] = [
  { m: "camp-walls", at: [0, 34] },
  { m: "yard-gate-open", at: [0, -21], yaw: 180 },
  { m: "yard-walls", at: [0, 34] },
  { m: "path-lamp", at: [4.9, -6.5] },
  { m: "path-lamp", at: [2.6, 0.1] },
  { m: "path-lamp", at: [0.6, 6.8] },
  { m: "path-lamp", at: [1.2, 13.8] },
  { m: "path-lamp", at: [-2.2, -20.4], lit: true },
  { m: "path-lamp", at: [2.2, -20.4], lit: true },
  { m: "wreck-rubble", at: [-2, -13], yaw: 338 },
  { m: "wreck-rubble", at: [11, -9], yaw: 42 },
  { m: "wreck-rubble", at: [12, -3], yaw: 356 },
  { m: "wreck-rubble", at: [6, 3], yaw: 20 },
  { m: "wreck-rubble", at: [-9, 5], yaw: 184 },
  { m: "wreck-rubble", at: [9, 5], yaw: 165 },
  { m: "wreck-rubble", at: [-10, 7], yaw: 269 },
  { m: "yard-wall-stub", at: [-12, -19], yaw: 5 },
  { m: "yard-wall-stub", at: [-5, -17], yaw: 319 },
  { m: "yard-wall-stub", at: [-8, -13], yaw: 216 },
  { m: "yard-wall-stub", at: [-10, -11], yaw: 356 },
  { m: "yard-wall-stub", at: [-10, -9], yaw: 311 },
  { m: "yard-wall-stub", at: [-7, -7], yaw: 353 },
  { m: "yard-wall-stub", at: [-12, -5], yaw: 195 },
  { m: "yard-wall-stub", at: [-16, 1], yaw: 85 },
  { m: "yard-wall-stub", at: [-15, 3], yaw: 310 },
  { m: "yard-wall-stub", at: [-13, 7], yaw: 181 },
  { m: "yard-wall-stub", at: [13, 7], yaw: 149 },
  { m: "yard-wall-stub", at: [-15, 9], yaw: 168 },
  { m: "yard-wall-stub", at: [13, 11], yaw: 123 },
  { m: "yard-wall-stub", at: [-13, 17], yaw: 82 },
];
