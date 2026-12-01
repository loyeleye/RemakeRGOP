// Arc 1 Part 2, runs 5 and 6: the wayside fires on the road to the city (server/wayside.ts plays them).
// Every number here is the gameplay thread's placeholder and a dial (part2-runs5-9-build-brief.md and
// part2-runs5-9-gameplay-v3.md, 1 Dec, on its branch), unless marked the build's. The places are the
// maps thread's draft 2 (docs/lanternfall/maps/part2-after-run4/build/wayside-fire.json and culvert.json,
// 1 Dec), nothing in them seen by Ladi. Board tiles: x east, y south, from the brazier.

export const RUN5 = {
  shrine: "wayside",
  title: "The first wayside fire",
  /** Bank 12 before the glass runs out (ticks; 0.6 s each). */
  banks: 12,
  glass: 200,
  /**
   * Dusk (the maps thread's): a tile is lit while its distance from the road's centre line, or from the
   * brazier's rim, is under the half-width, which shrinks evenly from `start` to `end` over the glass. The
   * road's line goes dark last, so the way stays readable.
   */
  dusk: { start: 24, end: 3.5, rim: 1.5 },
  /** The road's centre line: x = at + amp * sin((y + 16) / 32 * pi * turns). */
  road: { at: -6, amp: 1.8, turns: 1.2 },
  /** Three lights at a time on lit ground, never within `margin` tiles of the dark's edge, nor nearer the brazier than `least`. */
  wisps: 3,
  margin: 2,
  least: 4,
  respawnPause: 6,
  /** The shard in his fist: open, a lit pool of this radius and pulls of this reach; covered, dark and no pulls. Open at the start. */
  shard: { pool: 4, reach: 6, open: 1 },
  /** As run 1: a push aimed within this many degrees of the fire goes on into it. */
  pushHome: 40,
  homeBend: 3,
  /** The light round a loose wisp (tiles), as run 1. */
  glow: 1.5,
  /** The fire's own lit circle grows from `first` to `full` tiles over the banks (the build's). */
  fire: { first: 1.5, full: 4 },
  /** A wisp resting in the dark dims for `dim` ticks, then sleeps (unseen, can't be reached); one put down after a pull rests `flight` ticks first. His open pool wakes it. */
  sleep: { dim: 3, flight: 4 },
  /** Run 1's three warmth marks, one back a bank; at none the fire goes and the round starts again. */
  warmth: 3,
  /** The nightshades: this many stand at the dark's edge, both sides of the road; the rest are run 1's numbers. */
  shades: { count: 6, edge: 0.6, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3 },
  /** Where everyone is when the run starts (the maps thread's). Solenne sits looking east over the broken wall; Fen points at the nearest lit light. */
  rook: [-2, 0] as const,
  solenne: [3.4, 0.4] as const,
  fen: [0.4, -2.4] as const,
  /** A warning once, this many ticks before the glass runs out; the bell repeats every `every` ticks over the last `last` (the gameplay thread: one-shot warnings, end-only bells). */
  warn: 60,
  bell: { last: 30, every: 4 },
  /** The round going: this long black before it starts again; the end: this quiet before the next piece (s, the build's). */
  closeSec: 2.2,
  endSec: 3,
};

/** The maps thread's rows, translated for the engine: the road and paving as pale flags (":"), the scrub as plain ground ("."), the wall stubs, rubble and milestone solid ("#"), Rook's start ("1"); its wisp spots ("w") are open ground, kept in RUN5_SPOTS. */
export const RUN5_ROWS = [
  "............:::::........................",
  "............:::::.................#......",
  "............:::::........................",
  ".............:::::.......................",
  ".............:::::.......................",
  ".............:::::.......................",
  ".............:::::.......................",
  ".............:::::.........#.........#...",
  ".............:::::.......................",
  ".....#......#.:::::......#...#...........",
  "..............:::::......................",
  ".#............::::::::##.................",
  "..............::::::::::##...............",
  "..............:::::::::::#...............",
  "..............:::::::::::#...............",
  "..............:::::BBB::::...............",
  "..............::::1BBB::::...............",
  "..............:::::BBB:::#...............",
  "..............:::::::::::#...............",
  ".............::::::::::::#...............",
  ".............:::::::::::#................",
  "..........#..:::::.:::#..................",
  ".............:::::.......................",
  ".............:::::....#..................",
  ".............:::::.......................",
  "............:::::........................",
  "............:::::........................",
  "....#.......:::::........................",
  "............:::::........................",
  "............:::::........................",
  "...........:::::.........................",
  "...........:::::.............#...........",
  "...........:::::.........................",
];

/** The maps thread's twenty wisp spots (board tiles from the brazier). */
export const RUN5_SPOTS: readonly [number, number][] = [
  [-10, -12], [-1, 9], [1, -9], [-13, 9], [-9, 3], [-10, -7], [5, -5], [-17, 12], [-15, -9], [6, 3],
  [8, 6], [-17, -1], [3, 14], [5, 8], [16, -6], [13, 11], [14, 1], [16, -13], [16, 9], [13, 6],
];

/** The half-width of the lit ground after `tick` ticks of the glass. */
export function duskHalf(tick: number, R = RUN5) {
  const k = Math.max(0, Math.min(1, tick / R.glass));
  return R.dusk.start + (R.dusk.end - R.dusk.start) * k;
}

/** How far a point (tiles from the brazier) is from what holds the last light: the road's centre line or the brazier's rim. Lit while under duskHalf. */
export function duskDist(x: number, y: number, R = RUN5) {
  const cl = R.road.at + R.road.amp * Math.sin(((y + 16) / 32) * Math.PI * R.road.turns);
  return Math.min(Math.abs(x - cl), Math.hypot(x, y) - R.dusk.rim);
}

/** The fire's own lit circle after `banks` banks (tiles; 0 before the first). */
export function run5Fire(banks: number, R = RUN5) {
  return banks <= 0 ? 0 : R.fire.first + ((R.fire.full - R.fire.first) * (Math.min(banks, R.banks) - 1)) / Math.max(1, R.banks - 1);
}
