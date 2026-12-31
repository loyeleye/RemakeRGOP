// Arc 1 Part 3, the town: the hunters' yard (the gameplay thread's brief, gameplay/part3/hunters-yard-build-brief.md). A rough on
// a plain board, stand-in looks, no lines. Optional, and it makes the night easier [L, 30 Dec].
//
// It rehearses the lure, which the last fight is made of [D]. Here the thing he leads is a man: their leader, hooded, his eyes
// bound under the hood [S]. He makes out only a strong light, and he moves by the offspring's rules: he turns on the spot to
// face the open lantern, then comes; with it shut he loses it and goes back to the brazier. Kept turning too long without being
// led anywhere, or let close in front of him with the lantern open, he holds his gaze on Rook and then lunges and tags him.
// Nothing is lost by a mistake: a tag, or him back at the brazier, starts that drill again.
//
// Every number here is a dial and the brief's draft [D] or the build's [B], unless it says Ladi's [L] or the story thread's [S].

type XY = readonly [number, number];
type Box = readonly [number, number, number, number];

export const HUNTERS = {
  shrine: "hunters-yard",
  title: "The hunters' yard (rough)",
  /** A walled yard, about 36 by 24 [D]. Lit all through, no cold [D]. */
  w: 36,
  h: 24,
  /** The brazier at the middle, and where their leader stands by it (he goes back here when he loses the light). */
  brazier: { at: [19, 11] as XY, glow: 3 },
  home: [19, 13] as XY,
  /** Where Rook stands when the yard opens. */
  start: [19, 19] as XY,
  /**
   * Their leader [D, from the offspring's rules as built]. He sees the open lantern within `see` tiles (only a strong light gets
   * through the hood). He turns on the spot `turn` degrees a tick and walks only once he faces within `moveArc` of it (the
   * turn is the tell), at `walk` tiles a tick, straight at the light, and stops `stopAt` from Rook. A post in his way stops him
   * [D: he comes straight at the light]. Shut (or out of his sight) `lose` seconds, he turns back to the brazier and goes to it
   * [D: "about 4 seconds"]. He gains while the light stays on him: after `gain.after` seconds of one opening he comes at `gain.fast`
   * tiles a tick, faster than Rook walks; shut, he drops back to `walk` at once [D, gameplay thread 31 Dec: so an opening held
   * past about 5 s brings him inside his gaze, and the yard teaches him to hide it on the way].
   */
  leader: { see: 10, turn: 45, moveArc: 35, walk: 0.5, stopAt: 1.5, lose: 4, gain: { after: 3, fast: 1.2 } },
  /**
   * The lunge, with the real one's warning [D: the leap's]: he holds his gaze on Rook `eye.ticks` ticks (shown filling), tracking
   * him `track` degrees a tick, then lunges up to `leap` tiles: Rook still in front of him (within `cone` degrees) and within
   * `leap` is tagged. It begins when the lantern is open and Rook comes within `range` in front of him (within `aim` degrees),
   * or when he has been kept turning for `restless.s` seconds and led less than `restless.moved` tiles [D: "keeps him turning back
   * and forth for too long without leading him anywhere"]. A missed lunge leaves him standing `daze` seconds.
   */
  eye: { range: 2, aim: 25, ticks: 3, track: 15, cone: 40, leap: 3.5, daze: 2 },
  restless: { s: 10, moved: 2 },
  /** Left standing on a mark with the lantern shut this long, the drill is done [B: under his 4 s, so he is still there]. */
  settle: 2,
  /** Within `reach` of a mark he is on it. */
  reach: 0.7,
  /**
   * The three drills [D]. To the mark: 14 tiles off. Round the posts: a mark behind a line of posts. Past the second fire: a
   * smaller brazier burns beside the way, and near it (within `near`) he takes it over the lantern unless Rook is as near to him
   * as the fire is [D: "if the beam slips off him"]: keep the beam on him past it, or stand between. Standing between is the body
   * in his way: Rook within `between` of the straight line from him to the fire, nearer him than it is, hides it [B: so a hidden
   * lantern works past it too, since he gains while the light stays on him]. Reaching it (within `reach`) he has taken it, and
   * that drill starts again.
   */
  drills: [
    { id: "mark", name: "To the mark", mark: [5, 13] as XY },
    { id: "posts", name: "Round the posts", mark: [32, 8] as XY },
    { id: "fire", name: "Past the second fire", mark: [7, 20] as XY },
  ],
  posts: { x: 27, y0: 4, y1: 13 },
  fire: { at: [15, 19] as XY, near: 4, reach: 1.5, glow: 2, between: 1 },
  /** The hunters who watch round the edge [D], and the leader's wife and child, at the brazier's north side [S: the child says nothing]. */
  watchers: [[3, 2], [12, 2], [24, 2], [33, 3], [33, 20], [26, 22], [2, 17]] as XY[],
  wife: [17, 8] as XY,
  child: [18, 8] as XY,
  /** A tag, his taking the fire, or him back at the brazier: this long held, then the drill starts again. A drill done: this long before the next. */
  beat: { tag: 1.5, again: 1, next: 2 },
  endBeat: 3,
};

const H = HUNTERS;

/** The yard's posts, as boxes [B]. The line has no gaps: he has to be led round its end. */
export const HUNTER_POSTS: readonly Box[] = [[H.posts.x, H.posts.y0, H.posts.x, H.posts.y1]];

export function huntersRows(): string[] {
  const g: string[][] = Array.from({ length: H.h }, () => Array.from({ length: H.w }, () => "."));
  const put = (x: number, y: number, c: string) => x >= 0 && x < H.w && y >= 0 && y < H.h && (g[y]![x] = c);
  for (let x = 0; x < H.w; x++) put(x, 0, "#"), put(x, H.h - 1, "#");
  for (let y = 0; y < H.h; y++) put(0, y, "#"), put(H.w - 1, y, "#");
  for (const [x0, y0, x1, y1] of HUNTER_POSTS) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, "Y");
  // The brazier, and the second, smaller one (lit only for the third drill), both solid.
  put(H.brazier.at[0], H.brazier.at[1], "9");
  put(H.fire.at[0], H.fire.at[1], "9");
  return g.map((r) => r.join(""));
}

export const HUNTERS_ROWS = huntersRows();

/** Walkable in the yard (inside its wall, and not a post or a brazier). */
export function huntersOpen(x: number, y: number): boolean {
  const tx = Math.round(x), ty = Math.round(y);
  return tx >= 0 && ty >= 0 && tx < H.w && ty < H.h && HUNTERS_ROWS[ty]![tx] === ".";
}
