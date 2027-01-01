// Arc 1 Part 3, the town: the edge watch (the gameplay thread's brief, gameplay/part3/edge-watch-build-brief.md). A rough on a
// plain board, stand-in looks, no lines. Optional, and it makes the night easier [L, 30 Dec].
//
// It rehearses two things [D]: keeping a light between two marks (the measuring glass in the house), and feeding lamps that are
// sinking (the door-lights on the crossing). Six outer lamps stand along the low city's edge, each sinking at its own speed. Below
// its low mark a lamp dims, too far down to be seen from the next one, and the watchman calls it out (no cold ground: the gameplay
// thread, 31 Dec); over its top mark something far out in the dark turns its head toward it. Either way, left 10 s, that lamp is missed. He keeps all six between
// their marks for one round; two missed and the watchman takes the stretch back.
//
// Nothing in the low city is called a wall [L, 30 Dec]: its edge is the ring of outer lamps. No hint or line says "walk" or
// "run" [L]. Lines are the story thread's, so none are written here.
//
// Every number here is a dial and the brief's draft [D] or the build's [B], unless it says Ladi's [L] or the story thread's [S].

type XY = readonly [number, number];

export const EDGE = {
  shrine: "edge-watch",
  title: "The edge watch (rough)",
  /** A stretch of the low city's edge, about 80 by 20 [D]: open dark ground on the north side, the streets on the south, lit. */
  w: 80,
  h: 20,
  /** The row the outer lamps stand on; north of it is the dark ground, south of it the streets. */
  edgeY: 8,
  /** Where he starts: on the street below the first lamp. */
  start: [8, 13] as XY,
  /**
   * The six outer lamps, about 13 tiles apart [D], west to east. Each has a level, with two plain marks on its post, `low` and
   * `top` (no writing [S]). `level` is where each starts, `sink` how much it loses a second [B: they sink at different speeds, D].
   */
  lamps: {
    x: [7, 20, 33, 46, 59, 72],
    level: [5.5, 4.2, 4.8, 4.2, 5.6, 4.6],
    sink: [0.008, 0.02, 0.012, 0.022, 0.006, 0.016],
    low: 3,
    top: 6,
    most: 8,
  },
  /**
   * A light banked into a lamp adds `add` [D: "a bank adds 2"]: a light within `bank` tiles of its post, with him standing (not
   * walking) within `by` of it, his lantern open [D]. With it shut he can hold a light at the post and wait.
   */
  bank: 2.5,
  by: 3,
  add: 2,
  /**
   * Out of its marks, the warning shows [L, 30 Dec 7:06 PM: no loss without a warning the player can see]: over the top, far out in
   * the dark something turns its head toward that lamp; under the low mark, the lamp dims and the watchman calls it. Left `warn` s,
   * the lamp is missed: over the top the watchman shutters it down himself [D]; under, it goes dark and he relights it himself, not
   * Rook (the gameplay thread, 31 Dec: Rook's hands only ever feed). Both end the same way: `reset` over the low mark [the gameplay
   * thread, 31 Dec], so it doesn't drop straight under and start a second warning on the next tick.
   */
  warn: 10,
  reset: 0.5,
  /** One round [D: "about 3 minutes"]: the watchman goes ahead of him with a hand lamp and reaches the far end as it finishes. */
  round: 180,
  /** At most this many missed [D]; one more and the watchman takes the stretch back (again from the start). */
  missable: 1,
  /** His lantern, and the gutters' sleeping lights (`wake` from them). His staff reaches `pullReach`. */
  lantern: { pool: 2, wake: 2.5 },
  pullReach: 6,
  lightGlow: 2,
  /**
   * The light cue (engine/protocol.ts LightCue) [D, the shard-cue brief, 1 Jan]: on by default. Lights asleep and lamp posts show
   * within `see` tiles; after a bank the post's ring stays bright `held` s. The hints show once each, the first time he has stood
   * `hintAfter` s at a waiting spot with the lantern shut [D: placeholders for the story thread].
   */
  cue: { on: 1, see: 10, held: 1, hintAfter: 4 },
  hints: { wake: "Uncover the lantern to wake the light.", feed: "Stand by the lamp and uncover the lantern to feed it." },
  /** Lost: this long black, then again from the start. The end: this beat. */
  lost: 2,
  endBeat: 3,
};

const E = EDGE;

/** The gutters just behind the lamps, three sleeping lights to a lamp [D], on the street side (none close enough to bank by itself). */
export const EDGE_LIGHTS: XY[] = E.lamps.x.flatMap((x) => [[x - 2, E.edgeY + 2], [x, E.edgeY + 3], [x + 2, E.edgeY + 2]] as XY[]);

/** The plain board: ' ' open dark ground, '.' street, '#' solid (the lamp posts, the fronts along the south). */
export function edgeRows(): string[] {
  const g: string[][] = Array.from({ length: E.h }, (_, y) => Array.from({ length: E.w }, () => (y < E.edgeY ? "." : ".")));
  const put = (x: number, y: number, c: string) => x >= 0 && x < E.w && y >= 0 && y < E.h && (g[y]![x] = c);
  for (let x = 0; x < E.w; x++) put(x, 0, "#"), put(x, E.h - 1, "#"), put(x, E.h - 2, "#");
  for (let y = 0; y < E.h; y++) put(0, y, "#"), put(E.w - 1, y, "#");
  for (const x of E.lamps.x) put(x, E.edgeY, "#");
  return g.map((r) => r.join(""));
}

export const EDGE_ROWS = edgeRows();

/** On the dark ground north of the lamps. */
export const inDark = (p: { x: number; y: number }) => p.y < E.edgeY;
