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
//
// v4 (Ladi, 5 Dec, 1:50 AM: "make the border road fork more of a puzzle / miniature maze ... some routes that lead to
// dead ends ... or spare coin on the floor"; the plan approved 2:09 AM: "This looks good"): the fork becomes a small
// maze. The rules are the gameplay thread's (part2-border-run-v2.md, "v4"); the board is the maps thread's draft 4
// (engine/border-board.ts). 17 posts and seven ways: the straight one (8 lamps), the long way (9) and five dead ends,
// two with coin. A post is open when a post before it is full and it is not lit; he picks any open post as v3 picked
// a branch. Where a full lamp leads to one post only, Fen goes on to it as before. A dead end's last lamp, full,
// shows its blockage, and Fen walks back to the nearest lamp with an open way and waits there. Lit lamps stay lit
// until a loss. A loss is as v3; coin found stays found. The fallen buildings between the streets are tall now (they
// hide a street round the corner, and stop a pull and a nightshade).
// Every number is the gameplay thread's placeholder and a dial (the debug page, ?p2=), unless marked the build's.
// The words are the story thread's draft of 1 Dec, not voiced: shown with the draft mark.
//
// Board tiles: x east, y south, from the board's middle, which is (0, -34) in the maps thread's frame (the brazier
// yard's own): add 34 to its y. There is no brazier (the shrine's `noHearth`): the bank is the newest lamp's post.

import { BORDER_MAP, BORDER_POSTS, BORDER_ROUTES } from "./border-board.js";
import { CREW, F, R, type CampLine } from "./camp.js";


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
   * A way picked (the gameplay thread's v4): he has picked an open post once he stands within `near` tiles of its street's
   * middle, `walk` tiles or more from the lamp it leaves, and nearer that street than any other open one; or once a
   * light rests on the post's rim. `fen`: Fen sparks it from the tile of its street this far short of it.
   */
  fork: { walk: 3, near: 1.6, fen: 3 },
  /** The stand-in's way (so each can be botted): "straight", "long", or a dead end's last post ("A4", "A4b", "B5w", "C8", "D8"), which he lights first and then goes the straight way. */
  auto: { route: "straight" as string },
  /** Coin on the floor past a dead end's last lamp: his once he stands this near it (tiles). */
  coin: { reach: 1 },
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
  /** The end: Fen looks back after `lookSec` and says his line; Outrider's comes Rook's comes `steadySec` after and Outrider's `doneSec` after; the piece goes on `holdSec` after the look (s; the build's, long enough to read both). */
  /** Now: the boy looks back after `lookSec`; Rook's line `steadySec` after that; when it has been read the boy turns to him with "...", `dotsSec`; then Outrider's line, and the piece goes on when that has been read and `afterSec` more. */
  end: { lookSec: 1.5, steadySec: 1.5, dotsSec: 2, afterSec: 1 },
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
  /** The posts (engine/border-board.ts has the fields). */
  posts: BORDER_POSTS,
  /**
   * The walk to the ruin, afterwards (the maps thread's part2-story-spots, plan 4, approved by Ladi 1 Dec): the lamps
   * of the road he lit full, no lights and no warmth rule, the nightshades held at the light's edge. He starts at the
   * camp's gate; Outrider walks a tile off his west shoulder and the boy a tile off his east (the set of 7 Dec: at Rook's side, not
   * with the crew), the others in a loose file this many tiles behind, a tile apart; stepping onto the yard's apron (this row and
   * south of it) ends it: the cook's line to the boy, Rook's thought, and `endSec` more (the build's).
   * The posts lit are the ones he lit on the run (the page keeps them); told nothing, the straight way's (`route`).
   */
  walk: {
    rook: [0, -19] as const,
    /** Where the file stands at the start, in its order (the gate one, the lamp hand, the lantern man, the cook): in the gateway and just outside it. */
    file: [[1, -20], [-1, -20], [0, -21], [1, -21], [-1, -21]] as [number, number][],
    behind: 3,
    apronRow: 21,
    endSec: 1.2,
    /** At the yard the cook walks up to the boy before her line; she says it from where she is after this long (s; the build's). */
    cookSec: 5,
    /** At the yard (the set's V76 and T12): the cook, to the boy, and then Rook's thought. Her line is the story thread's 8 Dec draft ("Lad." added after Ladi's note that it was not clear who she meant): draft-marked and silent until Ladi rules and it is voiced. */
    lines: { cook: { who: CREW.cook, text: "Lad. You stay by the wagons. You don't come down till I come and get you." } as CampLine, thought: F("Rook", "One fire, then three nights' walking.") },
    /** The posts lit on the walk when it is not told which he lit (the straight way). */
    route: BORDER_ROUTES.straight,
    /** Where the nightshades stand: this far past the lit posts' edge, round it at least this far apart (tiles; the build's, worked out from the lit branch; the maps thread has no spots for the road). */
    shades: { past: 1.3, apart: 6.5 },
  },
  /**
   * The lines (the story thread's set of 7 Dec, section 5, agreed by Ladi, so no draft mark; the boy says only what is needed, in few
   * plain words): Outrider's ask at the gate, if the dusk before did not have it; as the boy lights the first post; after it is full;
   * as the small flame is lit, and Rook's answer `holdSec` after; at the road's end Rook, the boy's "..." (a bubble with no voice, as
   * his figure turns to Rook), then Outrider, who has come down the lit road behind them.
   */
  lines: {
    gate: F(CREW.outrider, "I was thinking, if you went down the road with him tonight, we'd all be a day closer to leaving."),
    first: F(CREW.boy, "I can start them but they don't stay lit."),
    full1: R("Keep it small."),
    small: F(CREW.boy, "Like that?"),
    hold: R("That's it, hold it right there."),
    steady: R("That small one will still be going in the morning."),
    dots: F(CREW.boy, "..."),
    done: F(CREW.outrider, "Well, look at that, friend. Every one of them. I walked the whole road behind you and I couldn't find one out, and I was looking. A week we tried. You two go and get some sleep, you've earned it."),
  },
  /** Rook's "That's it, hold it right there." comes this long after the boy's "Like that?" (s). */
  holdSec: 2.2,
  /**
   * After the small lamp the boy waits by each full lamp until Rook is back in its light (the story thread's set, gameplay's sizing, 7 Dec),
   * turns to face him for `faceSec`, and then walks on; if Rook is in the light already it is only the turn. He goes on regardless after `most` s.
   */
  waits: { on: 1, faceSec: 0.8, most: 20 },
};

/** The lamp's lit circle after `fed` banks of `of` (tiles). The small one's first bank only brings it up to Fen's usual flame. */
export function borderLit(fed: number, of: number, small: boolean) {
  const L = BORDER.lamp, k = Math.max(0, Math.min(fed, of));
  if (small) return k === 0 ? BORDER.small.lit : L.fen + ((L.full - L.fen) * (k - 1)) / Math.max(1, of - 1);
  return L.fen + ((L.full - L.fen) * k) / Math.max(1, of);
}

/**
 * The board in the letters the road has always used: ':' a street and '.' the dark ground beside the trunk, both open;
 * 'o' a lamp post, the dry well and the drop at C8's end (nobody walks through, a pull and the eye carry over); 'B' the
 * fallen buildings and 'X' a dead end's blockage (solid and tall); '#' the camp's wall and what is off the board.
 */
const LETTER: Record<string, string> = { ".": ":", ",": ".", P: "o", B: "B", x: "X", w: "w", v: "v", "#": "#" };
export const BORDER_PLAN = BORDER_MAP.map((r) => [...r].map((c) => LETTER[c] ?? "#").join(""));

/** The game's rows: the buildings and the blockages are wall (they stop a pull, a light and the eye); the well and the drop are low. */
export const BORDER_ROWS = BORDER_PLAN.map((r, y) => {
  const row = r.replace(/[BX]/g, "#").replace(/[wv]/g, "o");
  // His start tile (the game's seat).
  const sx = (r.length - 1) / 2 + BORDER.rook[0];
  return y === (BORDER_PLAN.length - 1) / 2 + BORDER.rook[1] ? row.slice(0, sx) + "1" + row.slice(sx + 1) : row;
});

const MID = { x: (BORDER_PLAN[0]!.length - 1) / 2, y: (BORDER_PLAN.length - 1) / 2 };
/** The tiles of one letter of the plan (from the board's middle). */
export const borderTiles = (ch: string) => BORDER_PLAN.flatMap((row, y) => [...row].flatMap((c, x) => (c === ch ? [[x - MID.x, y - MID.y] as [number, number]] : [])));

/** Post `id`'s place in BORDER.posts (-1: none). */
export const borderPost = (id: string) => BORDER.posts.findIndex((p) => p.id === id);
/** A route's posts in order: "straight", "long", or a dead end's last post (the way to it from the first lamp). */
export function borderPath(route: string): number[] {
  if (route === "straight" || route === "long") return BORDER_ROUTES[route].map(borderPost);
  // Back from the post through its first parents to the first lamp.
  const out: number[] = [];
  for (let i = borderPost(route); i >= 0 && !out.includes(i); i = borderPost(BORDER.posts[i]!.parents[0] ?? "")) out.unshift(i);
  return out.length ? out : BORDER_ROUTES.straight.map(borderPost);
}
/** The open posts: not lit, and a post before them full. `full(i)`: post i's lamp is full. `lit(i)`: it is lit. */
export function borderOpen(lit: (i: number) => boolean, full: (i: number) => boolean): number[] {
  return BORDER.posts.flatMap((p, i) => (!lit(i) && p.parents.some((id) => full(borderPost(id))) ? [i] : []));
}
/** How far down post i's street a tile is (tiles from the lamp it leaves, by its nearest street tile), and how far off the street's middle. Null: it has no street from `parent`. */
export function borderDown(i: number, parent: number, x: number, y: number): { down: number; off: number } | null {
  const P = BORDER.posts[i], from = BORDER.posts[parent];
  if (!P || !from) return null;
  const st = P.street[from.id];
  if (!st?.length) return null;
  // Its middle line, and on past its last tile to the post itself.
  const line = [...st, P.at];
  let best = line[0]!, bd = Infinity;
  for (const q of line) {
    const d = Math.hypot(q[0] - x, q[1] - y);
    if (d < bd) (bd = d), (best = q);
  }
  return { down: Math.hypot(best[0] - from.at[0], best[1] - from.at[1]), off: bd };
}

/**
 * Every piece on the road that there is a model for: board x, board y, yaw in degrees. The camp's walls and gate at the
 * north end and the yard's at the south are scenery past the board's ends (camp-walls and yard-walls are drawn in the
 * maps thread's frame, so they stand 34 south to land on this board). The fallen buildings, the blockages, the well and
 * the drop are still to be modelled: border-dress.ts draws plain stone for them.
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
