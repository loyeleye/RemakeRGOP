// Arc 1 Part 2, the open walk from the yard to run 5 (server/roadwalk.ts plays it). A rough first version on a plain
// board, for Ladi to play the feel: the brief is the "First play brief: the open walk from the yard to run 5" in the
// open-walks doc (28 Dec, checked by the story thread). Every number here is a starting dial, the build's, not ruled.
//
// Board tiles: x east, y south. The yard's fire is the board's middle (the game's own bank); the road runs north from
// the yard's gate to run 5's cold fire. Everything south of the yard is open sky.

export const ROADWALK = {
  shrine: "roadwalk",
  title: "The road out",
  /** His shard: shut, a little light leaks through his fingers; open, his pool (run 5's), which keeps the nightshades off and wakes lights. */
  shard: { shut: 1, open: 4, start: 0 },
  /** A woken light: its glow, the nightshades stop at it; once he is this many tiles past it along the road (north), it goes back to sleep where it lies. */
  glow: 2,
  sleepBehind: 12,
  /**
   * The dark as a wall (he can't step onto ground no world light reaches; past the walk's bounds, his open shard is no ground):
   * OFF. Ladi, 28 Dec: not a sustainable rule; he walks on unlit ground everywhere, and the walk's edges are physical (the
   * board's own edge, the hulks and rubble).
   */
  darkBlocks: false,
  /** His pull (run 5's reach). Ordinary lights: they pull with the shard shut too (Ladi, 5 Dec). */
  pullReach: 6,
  /** The yard's fire: its lit circle (tiles round the board's middle). */
  fire: 10,
  /** The view: this many tiles across its short side, the eye on him. */
  viewSpan: 22,
  /** The dark's sky (StoryView.dusk). */
  sky: 0.16,
  /**
   * Solenne and the boy. They walk dark (gloved, no lantern), at `pace` tiles a tick, the boy `fenBack` tiles behind her.
   * At each site she stops for the boy for between `patience[0]` and `patience[1]` ticks (20 to 40 s), her back to them, and
   * then walks on, whether or not Rook is with them: the hidden timer. If he is off the road when she moves, her "..." once.
   */
  her: { pace: 0.55, fenBack: 1.6, patience: [33, 67] as const, offRoad: 2.5 },
  /** Run 1's nightshades and his three warmth marks (the border run's numbers). */
  shades: { count: 6, near: 7, far: 13, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3, back: 4 },
  warmth: 3,
  /**
   * The dark is cold (Ladi, 28 Dec; it replaces the dark as a wall). Off lit ground his warmth (0 to 1) drains: from full to none
   * in `alone` s by the cold alone, and each nightshade on him drains it as well, at full in `perShade` s. On lit ground (the yard's
   * fire, a woken or set-down light) it comes back, empty to full in `warm` s. A warmth meter shows while it isn't full.
   * Switchable defaults, not yet ruled: `shardWarms`, his open shard's own light warms him (it still fills her meter);
   * `atZero`, what none brings: "rescue" (below; Ladi leaning to it, 28 Dec, not yet ruled over the restart), "catch" (black, and
   * he starts again at the edge of the last site, as a nightshade catch), or "none" (nothing; the meter sits empty).
   */
  cold: { alone: 12, perShade: 6, warm: 5, shardWarms: true, atZero: "rescue" as "rescue" | "catch" | "none" },
  /**
   * The rescue at no warmth, the whole scene every time (Ladi, 28 Dec: whoever plays a second time may be someone else). He goes
   * down on one knee, fist shut, still trying to rise (never out, never carried), and the view narrows (the frost at none). She
   * comes out of the dark `from` tiles up the road at `pace` tiles a beat, stops `front` tiles before him, and says her line; he
   * is up after `hold` s, black `black` s later; then he is on his feet, last in line behind the boy, as they come to run 5's
   * cold fire (they walk the last `arrive` tiles in line: her, the boy, him), and run 5 opens as built ("You walk with us, you light
   * the fires."). He says nothing, and no "...". The rest of the walk is skipped; what he found stays found.
   * After her line she is already walking away up the road before he is on his feet, and doesn't look back. Her line is Ladi's
   * The film (Ladi, 28 Dec: "worth having a film scene"): `film` is its id in engine/film.ts. While it plays the room holds, and
   * when the page says it's over it goes straight to the walk in line; if it can't be shown, the in-engine scene above plays.
   * `film: null` plays the in-engine scene always. To swap in a new cut, replace public/film/rescue.mp4 and its FILMS entry.
   */
  rescue: { down: 1.2, from: 6, pace: 0.6, front: 1.4, hold: 3, up: 1.4, black: 1.8, arrive: 6, line: "Get up, Salvage.", film: "rescue" as "rescue" | null },
  /** The dark has him: this long black, then he starts again at the edge of the last site. */
  closeSec: 2.2,
  /** The road's end: within `meet` tiles of the cold fire she turns to him; `beat` ticks later, run 5. */
  meet: 4,
  beat: 4,
  /**
   * The offspring in the yard (run 6's size and speeds). Shut, it cannot see him: it goes for the nearest woken light in the yard,
   * and crouches over it; with none, the fire's rim. Open within `see` tiles, it turns on him; within its edge and `reach`, it has him.
   * He can't walk through its body.
   */
  it: { size: 5, slow: 0.55, fast: 0.9, see: 12, reach: 0.8, body: 2.2, turn: 0.6 },
  /**
   * The shard's price on the road (Ladi, 28 Dec 3:43 PM): an attention meter, on screen, fills while it is open (`fill` s from
   * empty to full) and drains while it is shut (`drain` s). Past `warn` of the way (about 5 s open) she warns him, once a walk;
   * full, she says they have drawn too much and walks on, which ends that site's wait early, and it stays full from then on
   * (Ladi, 28 Dec: it doesn't refill). It goes when the offspring is drawn (the easter egg, not built yet).
   */
  attention: { fill: 15, drain: 30, warn: 1 / 3 },
  /**
   * Her two lines for it: the story thread's drafts (28 Dec), not yet judged by Ladi, so shown as drafts and unvoiced. She doesn't
   * turn for the first; at the second she walks at once, and the boy goes with her.
   */
  attentionLines: { warn: "Keep that open and the two at the yard will come for it.", full: "One of them has turned. We're leaving." },
  /**
   * The full meter (Ladi, 30 Dec): it brings offspring out of the dark, `first` at once and one more for every `every` s the shard
   * stays open after, up to `most`. They walk in from `enter` tiles off, out of every light (never seen to appear), and one more
   * than `far` tiles from him, out of the light, is taken off and another walks in nearer (as the nightshades). Shard open within
   * `see`, they turn on him (`fast`); shut, they hunt the lights he has woken, nearest first, and eat each in `eat` s (his lit path
   * eaten, Ladi: "adds to the horror"); with none left they come on (`slow`) and within `nose` the covered shard is the brightest
   * thing they can find (Ladi, 29 Dec 11:25 PM). One that reaches him (its edge and `reach`) drinks the shard's light: `sap`.
   * Their size, speeds, turn and body are the yard's (`it`). `enter` is past the view's corner (22 tiles across its short side, a
   * phone held either way), so further than `unseen` tiles off they close at the `fast` pace, where he can't see them do it.
   * The gameplay thread's readings, not yet ruled, each a switch: `sapCatch`, the yard's offspring saps the shard too, in place of
   * the black and the restart; sapped, they leave (and none comes again); `hideFull`, the meter goes once it is full (Ladi, 29 Dec:
   * the bar goes once the offspring it warned of are out); `ear`, her "too much" line is said once he is within this many tiles of
   * her, and that ends the stretch: run 5 opens (`hold` s after it). `on: false` puts back the old full (she says it and walks on).
   */
  herd: { on: true, first: 1, every: 3, most: 5, enter: [22, 26] as const, far: 30, unseen: 14, eat: 2, nose: 6, sapCatch: true, hideFull: true, ear: 6, hold: 3 },
  /**
   * The sapped shard: empty for the rest of the stretch (run 5's room gives it back, nothing said). `hint`: Ladi's words (30 Dec),
   * both sentences everywhere. `button`: the story thread's draft for the greyed button, not yet judged.
   */
  sap: { hint: "The offspring drank the shard's light. Get to another light source quickly.", button: "The shard is empty." },
};

/** The road's middle column and its half-width. */
export const ROAD_X = 20;
const W = 41, H = 141;
/** The yard: its walls (inclusive), the gate in the north wall, and the board's middle (the fire). */
export const YARD = { x0: 8, x1: 32, y0: 61, y1: 79, gate: [19, 21] as const };
export const MID = { x: 20, y: 70 };

/** Spots on the road (board tiles). `stop`: where she stands at a site; `edge`: where he starts again after a loss there. */
export const SITES = [
  { id: "gate", name: "The yard's gate", stop: [20, 58] as const, edge: [20, 64] as const },
  { id: "camp", name: "A camp taken long ago", stop: [20, 48] as const, edge: [20, 51] as const },
  { id: "milestone", name: "The milestone", stop: [20, 33] as const, edge: [20, 36] as const },
  { id: "door", name: "The wreck with the broken door", stop: [20, 18] as const, edge: [20, 21] as const },
];
/**
 * The walk's bounds: the yard, the causeway (`ROAD_HALF` either side of the road's middle) and the sites' own ground. Out past
 * them his open shard's light doesn't count as ground, only lights in the world do (the hard edges, Ladi 28 Dec).
 */
export const ROAD_HALF = 4;
export const BOUNDS: readonly { x0: number; x1: number; y0: number; y1: number }[] = [
  { x0: 8, x1: 32, y0: 61, y1: 79 },
  { x0: 24, x1: 34, y0: 42, y1: 53 },
  { x0: 6, x1: 15, y0: 29, y1: 37 },
  { x0: 26, x1: 32, y0: 15, y1: 21 },
];
export function inBounds(p: { x: number; y: number }): boolean {
  if (Math.abs(p.x - ROAD_X) <= ROAD_HALF && p.y < 61) return true;
  return BOUNDS.some((b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1);
}

/** Run 5's cold fire, at the road's end, and where she waits by it. */
export const COLD = { at: [20, 6] as const, her: [23, 8] as const };
/** Her way, stop to stop. */
export const HER_WAY: readonly (readonly [number, number])[] = [...SITES.map((s) => s.stop), COLD.her];

/** The light by the gate, inside the yard, and where the offspring crouches over it. */
export const GATE_LIGHT = [20, 63] as const;
export const IT_START = [20, 65] as const;
/** Where he starts: the film leaves him on the yard's ground, south of the fire. */
export const ROOK_START = [17, 75] as const;

/**
 * Pale lights asleep off the road (board tiles). Three in the old camp, three in the wreck by the milestone, one behind the broken
 * door, and a few in the wrecks between, so the player can widen the dark as he likes. The gate's light is awake from the start.
 */
export const SLEEPERS: readonly (readonly [number, number])[] = [
  // The old camp, east of the road.
  [27, 46], [31, 50], [30, 44],
  // The wreck by the milestone, west.
  [10, 31], [9, 35], [12, 36],
  // Behind the broken door, east.
  [30, 18],
  // Between.
  [14, 55], [26, 40], [13, 25], [26, 27], [14, 11], [27, 10], [12, 45],
];

/** The plain board: ' ' open sky, '.' ground, '#' solid (walls, hulks, the fire ring, the milestone, the cold fire), 'B' the yard's fire, '1' his start. */
export function roadwalkRows(): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => " "));
  const set = (x: number, y: number, c: string) => x >= 0 && x < W && y >= 0 && y < H && (g[y]![x] = c);
  const box = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c);
  };
  // The wreck field the causeway crosses: ground from the yard's gate to past the cold fire, the board's margins open sky.
  box(5, 2, 35, YARD.y0 - 1, ".");
  // Hulks off the road, both sides (2 to 3 tiles each), never on the causeway (x 18 to 22).
  const hulks: [number, number, number, number][] = [
    [7, 56, 9, 58], [28, 55, 30, 56], [24, 58, 25, 59], [11, 50, 13, 51], [6, 42, 8, 44], [15, 44, 16, 45],
    [24, 36, 26, 37], [29, 33, 31, 35], [24, 30, 25, 31], [8, 22, 10, 24], [14, 18, 16, 19], [6, 14, 8, 15],
    [24, 11, 25, 12], [30, 8, 32, 9], [10, 7, 12, 8], [15, 3, 16, 4], [31, 40, 33, 41], [6, 27, 7, 28],
  ];
  for (const h of hulks) box(...h, "#");
  // Site 1, the camp taken long ago (east): a pocket walled by wreck, open to the road at y 47 to 49; its fire ring inside.
  box(24, 42, 34, 42, "#");
  box(24, 53, 34, 53, "#");
  box(34, 42, 34, 53, "#");
  box(24, 42, 24, 46, "#");
  box(24, 50, 24, 53, "#");
  box(28, 47, 30, 49, "#");
  set(29, 48, ".");
  // Site 2, the milestone by the road (west), and a wreck behind it with lights in it, open at y 33.
  set(17, 33, "#");
  box(6, 29, 15, 29, "#");
  box(6, 37, 15, 37, "#");
  box(6, 29, 6, 37, "#");
  box(15, 29, 15, 32, "#");
  box(15, 34, 15, 37, "#");
  // Site 3, one wreck with a broken door (east): a walled box, its only way in the gap at (26, 18).
  box(26, 15, 32, 21, "#");
  box(27, 16, 31, 20, ".");
  set(26, 18, ".");
  // Run 5's cold fire at the road's end.
  box(19, 5, 21, 7, "#");
  // The yard: walls, the gate in the north wall, the gap in the west wall where the lantern went, the fire in the middle.
  box(YARD.x0, YARD.y0, YARD.x1, YARD.y1, "#");
  box(YARD.x0 + 1, YARD.y0 + 1, YARD.x1 - 1, YARD.y1 - 1, ".");
  box(YARD.gate[0], YARD.y0, YARD.gate[1], YARD.y0, ".");
  box(YARD.x0, 71, YARD.x0, 72, ".");
  box(YARD.x0 - 2, 71, YARD.x0 - 1, 72, ".");
  // The dark open cage (west), the stake on the apron (east), the crew's carts (south).
  box(11, 64, 13, 64, "#");
  box(11, 64, 11, 66, "#");
  box(13, 64, 13, 66, "#");
  set(27, 66, "#");
  box(11, 76, 12, 76, "#");
  box(27, 76, 28, 76, "#");
  box(MID.x - 1, MID.y - 1, MID.x + 1, MID.y + 1, "B");
  set(ROOK_START[0], ROOK_START[1], "1");
  return g.map((r) => r.join(""));
}

export const ROADWALK_ROWS = roadwalkRows();

/** Which site he has reached: the last whose stop he has come level with (the road runs north, so a smaller y is further on). */
export function siteReached(y: number): number {
  let k = 0;
  SITES.forEach((s, i) => {
    if (y <= s.stop[1] + 2) k = i;
  });
  return k;
}
