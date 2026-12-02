// Arc 1 Part 2, the border run: lighting the road with Fen, between the camp and the brazier yard (Ladi, 1 Dec,
// 3:12 PM: the lamp-lighting run with Fen put back between run 1 and run 2). The design is the gameplay thread's
// (docs/lanternfall/part2-border-run-v2.md, 1 Dec, DRAFT): run 1's rules on a road. Fen starts a lamp, a small
// circle; Rook banks lights into it and it grows; full, it reaches the next post and Fen walks on. Run 1's pull,
// nightshades and three marks of warmth. (As first built, v2: four posts down one street, the maps thread's draft 2,
// and at no warmth only the newest lamp went back to Fen's small flame.)
//
// v3 (Ladi's ruling of 1 Dec, 4:38 PM, relayed by the maps and gameplay threads: "Fork sounds more interesting. Let's
// try starting over from the camp gate."): the road forks round a fallen building and a loss starts the whole road
// again. The rules and numbers are the gameplay thread's brief (part2-border-run-v2.md, "v3: the fork, and a loss
// starts the road again"); the board is the maps thread's draft 3 (places/border-road/build/board-fork-3.json and
// pieces-fork-3.json, a51deba). Five lamps a try: L1, the fork lamp L2, then W3 and W4 down the old street or E3 and
// E4 down the arcade, and the join lamp L5. With L2 full Fen waits on the building's nose; Rook picks a branch by
// walking three tiles down it or by leaving a light on its first post's rim, and the other stays dark that try. At no
// warmth every lamp goes dark and he and Fen start again at the camp gate, the branch open again.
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
  /** Lights at a time, lying this far from the newest post (the board's band), and never nearer its lit edge than `past`; back this many ticks after one is banked. On a branch's own posts the branch's numbers stand in for these (`west`, `east`). */
  wisps: 4,
  band: { near: 5, far: 11 },
  /**
   * The fork (the gameplay thread's brief, v3): he has picked a branch once he stands on its street this many tiles
   * down it (1 is its first row, beside the fallen building's nose), or once a light rests on its first post's rim.
   * `west`, `east`: where Fen sparks that branch's first post from, having walked on from the nose (the build's pick:
   * on its street's first row, in the fork lamp's light, 3 from the post).
   */
  fork: { walk: 3, west: [-4, 1] as [number, number], east: [5, 1] as [number, number] },
  /** West, the old street, quick and exposed (the brief): this many lights at a time, lying this far from its newest post, and this many more nightshades standing while one of its posts is the one in play. */
  west: { wisps: 5, near: 4, far: 8, shades: 2 },
  /** East, the arcade, slow and sheltered (the brief): fewer lights, the board's band (so some lie past the arcade wall, a walk through a gap), no more nightshades; none crosses the wall. */
  east: { wisps: 3, near: 5, far: 11, shades: 0 },
  /** The stand-in's branch at the fork (the build's, so both can be botted: 0 west, 1 east). */
  auto: { branch: 0 },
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
  /** Fen: his walk (tiles a tick), how long his spark takes to reach the post (ticks), and how long he waits at the start before the first, while Outrider's ask is read, or `asked` where the ask was heard in the piece before or the road is begun again after a loss (ticks; the build's). */
  fen: { speed: 1, spark: 2, first: 12, asked: 3 },
  /** The crew come on one lamp behind, this many ticks after a lamp is lit (the build's). */
  crewAfter: 3,
  /** The work song changes at these banks, counted over the whole road (the brief). */
  song: { first: 3, second: 6 },
  /** The scene's own light, as a share of the camp's night (the dark outside the pools is laid over it; the build's). */
  sky: 0.45,
  /** The dark closing over him: this long black before he wakes (s, run 1's). */
  closeSec: 2.2,
  /** The end: this long after the last lamp fills, Fen looks back up the road; this long after that, the next piece (s, the build's). */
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
  /**
   * The posts (the board's draft 3: L1, the fork lamp L2, W3 and W4 down the west branch, E3 and E4 down the east, the
   * join lamp L5): where the lamp hangs, its solid tile, where Fen stands once it is full (to light the next; at the
   * fork to wait; at the end to look back), the crew's spots for when the next post is the newest, the posts it leads
   * to, and its branch.
   */
  posts: [
    { id: "L1", at: [4.9, -6.5], tile: [5, -6], fen: [1, -2], pack: [3, -8], tend: [3, -5], outrider: [2, -7], next: ["L2"] },
    { id: "L2", at: [0.5, -1], tile: [0, -1], fen: [0, -2], pack: [2, -2], tend: [2, 0], outrider: [2, -1], next: ["W3", "E3"] },
    { id: "W3", at: [-4, 4], tile: [-4, 4], fen: [-4, 9], pack: [-3, 2], tend: [-4, 5], outrider: [-3, 2], next: ["W4"], branch: "west" },
    { id: "W4", at: [-4, 10.5], tile: [-4, 10], fen: [0, 15], pack: [-4, 9], tend: [-3, 12], outrider: [-3, 12], next: ["L5"], branch: "west" },
    { id: "E3", at: [5, 4], tile: [5, 4], fen: [5, 9], pack: [4, 2], tend: [5, 5], outrider: [4, 2], next: ["E4"], branch: "east" },
    { id: "E4", at: [5, 10.5], tile: [5, 10], fen: [1, 15], pack: [5, 9], tend: [4, 12], outrider: [4, 12], next: ["L5"], branch: "east" },
    { id: "L5", at: [0.5, 15.5], tile: [0, 16], fen: [0, 20], pack: [2, 14], tend: [2, 17], outrider: [3, 15], next: [] },
  ] as { id: string; at: [number, number]; tile: [number, number]; fen: [number, number]; pack: [number, number]; tend: [number, number]; outrider: [number, number]; next: string[]; branch?: "west" | "east" }[],
  /**
   * The walk to the ruin, afterwards (the maps thread's part2-story-spots, plan 4, approved by Ladi 1 Dec): the lamps
   * of the road he lit full, no lights and no warmth rule, the nightshades held at the light's edge. He starts at the
   * camp's gate; Outrider walks a tile off his west shoulder, the others in a loose file this many tiles behind, a tile
   * apart, the boy last; stepping onto the yard's apron (this row and south of it) ends it, after `endSec` (the build's).
   * On the forked board only one branch's posts are lit: `branch` (0 west, 1 east; the build's pick is west, the old
   * street, until the walk is told which one he took).
   */
  walk: {
    rook: [0, -19] as const,
    /** Where the file stands at the start, in its order (the gate one, the lamp hand, the lantern man, the cook, the boy): in the gateway and just outside it. */
    file: [[1, -20], [-1, -20], [0, -21], [1, -21], [-1, -21]] as [number, number][],
    behind: 3,
    apronRow: 21,
    endSec: 1.2,
    branch: 0,
    /** Where the nightshades stand: this far past the lit posts' edge, round it at least this far apart (tiles; the build's, worked out from the lit branch; the maps thread has no spots for the road). */
    shades: { past: 1.3, apart: 6.5 },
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
 * The board as the maps thread drew it (board-fork-3.json's rows, draft 3): ':' the road's old street stones and '.' the
 * dark ground beside it, both open; 'o' a lamp post or a low rubble heap (nobody walks through, a pull reaches past);
 * '#' a ruin stub, and the camp's wall at the north end; 'B' the fallen building between the branches (solid and low);
 * 'W' the east branch's arcade wall (solid, about 3 m tall, open at two arches); '1' Rook's start. 35 wide; the board's
 * 46 rows and one more of the yard's apron at the south end, so the board's middle is a tile's middle (0, -34 in the
 * maps thread's frame).
 */
export const BORDER_PLAN = [
  "###################################",
  "###################################",
  "################:::################",
  "...............:::::...............",
  ".#..............:::::..............",
  "................:::::..............",
  "....#....#......:1:::..............",
  ".................:::::.............",
  "......#..........:::::.............",
  ".................:::::.............",
  ".................:::::.............",
  ".................:::::.............",
  ".................::::::............",
  ".................:::::.............",
  "..#...........o..:::::.............",
  ".................:::::.............",
  ".................:::::.............",
  ".................:::::o............",
  "................:::::..............",
  "................:::::..............",
  "................:::::..............",
  "...............:::::...............",
  "...............::o::...............",
  "..............:::::::..............",
  "............:::::B::::::....W......",
  "..........:::::BBBBBB:::::..W......",
  ".........:::::BBBBBBBB:::::.W......",
  ".........::::oBBBBBBBBo::::.W......",
  ".........:::::BBBBBBBB:::::........",
  ".........:::::BBBBBBBB:::::.W......",
  ".........:::::BBBBBBBB:::::.W......",
  ".........:::::BBBBBBBB:::::.W......",
  ".........:::::BBBBBBBB:::::........",
  ".........::::oBBBBBBBBo::::.W......",
  ".........:::::BBBBBBBB:::::.W......",
  "..........:::::BBBBBB:::::..W......",
  "...........:::::BBBB:::::...W..o...",
  ".............:::::::::.............",
  "..............:::::::............#.",
  "...............::o::...............",
  "..#............:::::............#..",
  "...............:::::...............",
  "...............:::::...............",
  ".........#....:::::::....#.........",
  ".#............:::::::..............",
  "..............:::::::..............",
  "..............:::::::..............",
];

/**
 * The game's rows: the plan, with the fallen building as low stone (like the rubble: nobody walks or floats through, a
 * pull and the eye carry over; the build's reading of "low") and the arcade as wall (it stops a pull and a light).
 */
export const BORDER_ROWS = BORDER_PLAN.map((r) => r.replace(/B/g, "o").replace(/W/g, "#"));

const MID = { x: (BORDER_PLAN[0]!.length - 1) / 2, y: (BORDER_PLAN.length - 1) / 2 };
const tilesOf = (ch: string) => BORDER_PLAN.flatMap((row, y) => [...row].flatMap((c, x) => (c === ch ? [[x - MID.x, y - MID.y] as [number, number]] : [])));
/** The fallen building's tiles and the arcade wall's (from the board's middle). Neither is modelled yet: border-dress.ts draws plain stone blocks for them. */
export const BORDER_FALLEN = tilesOf("B");
export const BORDER_ARCADE = tilesOf("W");
/** The line between the branches: the fallen building's middle (x from the board's middle; the fork lamp stands on it). */
export const BORDER_SPLIT = (Math.min(...BORDER_FALLEN.map((t) => t[0])) + Math.max(...BORDER_FALLEN.map((t) => t[0]))) / 2;

/** The branches, by number (BORDER.auto.branch, BORDER.walk.branch). */
export const BORDER_SIDES = ["west", "east"] as const;
/** Post `id`'s place in BORDER.posts (-1: none). */
export const borderPost = (id: string) => BORDER.posts.findIndex((p) => p.id === id);
/** The posts lit on one try, in order, taking `branch` at the fork (0 west, 1 east). */
export function borderPath(branch: number): number[] {
  const out: number[] = [];
  for (let i = 0; i >= 0 && !out.includes(i); ) {
    out.push(i);
    const nx = BORDER.posts[i]!.next.map(borderPost).filter((k) => k >= 0);
    i = nx.find((k) => BORDER.posts[k]!.branch === BORDER_SIDES[branch ? 1 : 0]) ?? nx[0] ?? -1;
  }
  return out;
}
/**
 * A tile (from the board's middle) on a branch's own street: which branch (0 west, 1 east) and how many tiles down it,
 * 1 on its first row, beside the fallen building's nose. Null on the trunk and off the street.
 */
export function borderDown(x: number, y: number): { branch: 0 | 1; down: number } | null {
  const first = BORDER_PLAN.findIndex((r) => r.includes("B")), j = Math.round(y + MID.y), row = BORDER_PLAN[j];
  if (first < 0 || !row?.includes("B") || row[Math.round(x + MID.x)] !== ":") return null;
  return { branch: x < BORDER_SPLIT ? 0 : 1, down: j - first + 1 };
}

/**
 * Every piece on the road (pieces-fork-3.json): board x, board y, yaw in degrees. The camp's walls and gate at the north
 * end and the yard's at the south are scenery past the board's ends (camp-walls and yard-walls are drawn in the maps
 * thread's frame, so they stand 34 south to land on this board). Its "fallen-building" and "arcade-wall" are still to
 * be modelled (BORDER_FALLEN, BORDER_ARCADE).
 */
export const BORDER_PIECES: readonly { m: string; at: [number, number]; yaw?: number; lit?: true }[] = [
  { m: "camp-walls", at: [0, 34] },
  { m: "yard-gate-open", at: [0, -21], yaw: 180 },
  { m: "yard-walls", at: [0, 34] },
  { m: "path-lamp", at: [4.9, -6.5] },
  { m: "path-lamp", at: [0.5, -1] },
  { m: "path-lamp", at: [-4, 4] },
  { m: "path-lamp", at: [-4, 10.5] },
  { m: "path-lamp", at: [5, 4] },
  { m: "path-lamp", at: [5, 10.5] },
  { m: "path-lamp", at: [0.5, 15.5] },
  { m: "path-lamp", at: [-2.2, -20.4], lit: true },
  { m: "path-lamp", at: [2.2, -20.4], lit: true },
  { m: "wreck-rubble", at: [-3, -9], yaw: 192 },
  { m: "wreck-rubble", at: [14, 13], yaw: 313 },
  { m: "yard-wall-stub", at: [-16, -19], yaw: 201 },
  { m: "yard-wall-stub", at: [-8, -17], yaw: 16 },
  { m: "yard-wall-stub", at: [-13, -17], yaw: 274 },
  { m: "yard-wall-stub", at: [-11, -15], yaw: 206 },
  { m: "yard-wall-stub", at: [-15, -9], yaw: 271 },
  { m: "yard-wall-stub", at: [16, 15], yaw: 190 },
  { m: "yard-wall-stub", at: [15, 17], yaw: 310 },
  { m: "yard-wall-stub", at: [-15, 17], yaw: 240 },
];
