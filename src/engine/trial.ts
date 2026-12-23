// Part 2's first flashback, its played run: the trial for a place on the expedition (the gameplay thread's
// brief, gameplay/part2/flashback-trial-brief.md "REVISED 2", Ladi's yes for the demo on 30 Nov; the scenes
// round it are story/flashback1-brief.md). One player, Rook's controls and nothing new, in the training hall's court on
// the training island (the maps thread's, Ladi approved 30 Nov 1:10 AM). A sand-glass of 90 s that always runs out; the other
// trainees' tallies chalked on a board by number ("Trainee 1" and on); hers, Trainee 8, the empty one at the
// bottom, climbing past each as she beats it. Top 3 (more than the third row) and the examiners' bell rings, then the next picture; below it an
// examiner turns the glass over and the court resets, no words. No lines in play and nobody on the court.
// The numbers are the gameplay thread's draft; the hold and pause lengths are the build's picks.

export const TRIAL = {
  shrine: "fb-trial",
  title: "The trial",
  /** Five lights, each straight back out after a bank, in its own band (the gameplay thread's mix, 30 Nov: 3 near and 2 far). */
  wisps: 5,
  /** Lights 1 to 3 appear 5 to 8 tiles from the bank, like Fairy Ring (Ladi, 30 Nov; the gameplay thread's [5, 8]). */
  band: [5, 8] as [number, number],
  /**
   * Lights from `from` up (4 and 5) appear 10 to 15 tiles out, always (Ladi, 30 Nov 1:42 AM: "extend the range to 10-15 max
   * distance... maybe 1 less [near] but we add 2-3 long distance orbs"; the counts are the gameplay thread's).
   */
  far: { band: [10, 15] as [number, number], from: 3 },
  /** Her power: she holds up to two pulls at once (Ladi, 30 Nov). */
  double: true,
  /** The ember vents go off every so many ticks, flinging a light resting on one toward the bank. */
  vents: 5,
  /** How far her staff reaches (tiles). */
  reach: 10,
  /** The glass, in seconds: the run always lasts all of it (Ladi, 30 Nov: "Keep it at 90"). */
  glassSec: 90,
  /**
   * The other seven trainees' tallies, by number: trainee 1 is the first entry (Ladi, 30 Nov: eight try out, and the
   * board says "Trainee #"). The tallies are the gameplay thread's guess; which number has which is set so the examiner's
   * call can be true (the story thread's scores line, 30 Nov: Trainees 3 and 6, Brin and Odile, place behind her).
   */
  rows: [8, 6, 20, 5, 4, 12, 3],
  /** Her number: she goes last. The examiner calls it before she goes in; her name is held to the officer's "Hesta.". */
  her: 8,
  /** Top 3: more than the third row. */
  place: 3,
  /** The name over her head: her number, never her name (held to the officer's "Hesta."). */
  name: "Trainee 8",
  /** Her start (the maps thread's v3 (0, 4)), facing north. */
  start: [0, 4] as const,
  /** Seconds the final board holds after the bell, the top three underlined, before the next picture (build's pick). */
  bellHoldSec: 5,
  /**
   * After the bell, the examiner calls the places over the board (the story thread's part2-demo-voice-list.md section 0,
   * its "scores" step, a draft), `lead` seconds in, with the hall's cheer under "First", `first` seconds into the clip.
   * Only when she has come first is it all true; placed second or third she hears only `short`. The board holds `hold`
   * seconds for the whole call. The timings are the build's.
   */
  scores: {
    who: "An examiner",
    text: "Glass is out. First, Trainee Eight. Second, Trainee Three. Third, Trainee Six.",
    short: "Glass is out.",
    lead: 1.2,
    first: 1.15,
    hold: 9,
  },
  /** Seconds the court stands still while the glass is turned over, before it resets (build's pick). */
  turnSec: 2.5,
};

/** Whether her tally comes first on the board (a tie stays below). */
export const trialFirst = (filled: number) => filled > Math.max(...TRIAL.rows);

/** Banks needed for her place: one more than the row she has to pass. */
export const trialNeed = () => [...TRIAL.rows].sort((a, b) => b - a)[TRIAL.place - 1]! + 1;

/**
 * The trial court (the maps thread's training-island v3/build/board.json, 30 Nov, bigger at Ladi's ask): the hall 37 x 29,
 * its court 29 x 21, origin the bank. Only the
 * court is walkable; the colonnade walks, pillars, walls, door, tally board, examiners' table and elders' bench are solid.
 * Ladi's ask (30 Nov): "include obstacles for the orbs to bounce off of and interact with". The gameplay thread's layout
 * "mix" (gameplay/part2/fight-sim/lay-mix.json), using tiles the engine has: four boulders "o" (lights stop on them and
 * slide round), four crystal mirrors "/" "\\" (a flung light turns off one and flies on), four ember vents "^" (TRIAL.vents),
 * laid out in the maps thread's v3 (Ladi: "a little more... organize them... aesthetically pleasing").
 */
export const TRIAL_ROWS = [
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!.............................!!!!",
  "!!!!.............................!!!!",
  "!!!!..............\\..............!!!!",
  "!!!!.............................!!!!",
  "!!!!.............................!!!!",
  "!!!!.....o.................o.....!!!!",
  "!!!!..........^.......^..........!!!!",
  "!!!!.............................!!!!",
  "!!!!.............................!!!!",
  "!!!!.............BBB.............!!!!",
  "!!!!.../.........BBB........./...!!!!",
  "!!!!.............BBB.............!!!!",
  "!!!!.............................!!!!",
  "!!!!.............................!!!!",
  "!!!!..........^...1...^..........!!!!",
  "!!!!.....o.................o.....!!!!",
  "!!!!.............................!!!!",
  "!!!!.............................!!!!",
  "!!!!..............\\..............!!!!",
  "!!!!.............................!!!!",
  "!!!!.............................!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
];

/**
 * Its pieces (v3/build/pieces.json), from models/training-island.pack.json. The trial-bank piece is left out: the game
 * draws its own bank and rim, as on every board.
 */
export const TRIAL_PIECES: readonly { m: string; at: [number, number]; yaw?: number }[] = [
  { m: "trial-hall-walls", at: [0, 0] },
  { m: "trial-hall-roof", at: [0, 0] },
  { m: "trial-court-inlay", at: [0, 0] },
  { m: "trial-tally-board", at: [0, -13.5] },
  { m: "trial-examiners-table", at: [6.5, -12.5] },
  { m: "trial-bench", at: [-4, 12] },
  { m: "training-island-ground", at: [0, 0] },
  { m: "training-island-buildings", at: [0, 0] },
  { m: "trial-pillar", at: [-12, -11] },
  { m: "trial-pillar", at: [-12, 11] },
  { m: "trial-pillar", at: [-9, -11] },
  { m: "trial-pillar", at: [-9, 11] },
  { m: "trial-pillar", at: [-6, -11] },
  { m: "trial-pillar", at: [-6, 11] },
  { m: "trial-pillar", at: [-3, -11] },
  { m: "trial-pillar", at: [-3, 11] },
  { m: "trial-pillar", at: [0, -11] },
  { m: "trial-pillar", at: [0, 11] },
  { m: "trial-pillar", at: [3, -11] },
  { m: "trial-pillar", at: [3, 11] },
  { m: "trial-pillar", at: [6, -11] },
  { m: "trial-pillar", at: [6, 11] },
  { m: "trial-pillar", at: [9, -11] },
  { m: "trial-pillar", at: [9, 11] },
  { m: "trial-pillar", at: [12, -11] },
  { m: "trial-pillar", at: [12, 11] },
  { m: "trial-pillar", at: [-15, -8] },
  { m: "trial-pillar", at: [15, -8] },
  { m: "trial-pillar", at: [-15, -4] },
  { m: "trial-pillar", at: [15, -4] },
  { m: "trial-pillar", at: [-15, 0] },
  { m: "trial-pillar", at: [15, 0] },
  { m: "trial-pillar", at: [-15, 4] },
  { m: "trial-pillar", at: [15, 4] },
  { m: "trial-pillar", at: [-15, 8] },
  { m: "trial-pillar", at: [15, 8] },
];

/**
 * The court's obstacles in the hall's look (the maps thread's training-island board.json "tilePieces", 30 Nov): which
 * piece stands on each obstacle tile of TRIAL_ROWS, in board space from the bank. The vents keep the engine's ember core
 * and plume, without its dark rim; the mirrors turn as the engine's do.
 */
export function trialTilePieces(): { m: string; at: [number, number]; yaw: number }[] {
  return TRIAL_TILES.map((t) => ({ m: t.m, at: [t.at[0], t.at[1]], yaw: t.yaw }));
}

/** The maps thread's v3 "tiles": one piece on each obstacle tile of TRIAL_ROWS, as placed there. */
const TRIAL_TILES: readonly { m: string; at: readonly [number, number]; yaw: number }[] = [
  { m: "trial-mirror", at: [0, -8], yaw: -45 },
  { m: "trial-boulder", at: [-9, -5], yaw: 122 },
  { m: "trial-boulder", at: [9, -5], yaw: 68 },
  { m: "trial-vent-ring", at: [-4, -4], yaw: 0 },
  { m: "trial-vent-ring", at: [4, -4], yaw: 0 },
  { m: "trial-mirror", at: [-11, 0], yaw: 45 },
  { m: "trial-mirror", at: [11, 0], yaw: 45 },
  { m: "trial-vent-ring", at: [-4, 4], yaw: 0 },
  { m: "trial-vent-ring", at: [4, 4], yaw: 0 },
  { m: "trial-boulder", at: [-9, 5], yaw: 292 },
  { m: "trial-boulder", at: [9, 5], yaw: 238 },
  { m: "trial-mirror", at: [0, 8], yaw: -45 },
];
