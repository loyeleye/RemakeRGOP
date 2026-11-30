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
  /** Four lights, each straight back out after a bank. */
  wisps: 4,
  /** Lights appear 5 to 8 tiles from the bank, like Fairy Ring (Ladi, 30 Nov; the gameplay thread's [5, 8]). */
  band: [5, 8] as [number, number],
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
   * board says "Trainee #"). Which number has which tally is the gameplay thread's guess: reorder freely.
   */
  rows: [20, 12, 8, 6, 5, 4, 3],
  /** Her number: she goes last. The examiner calls it before she goes in; her name is held to the officer's "Hesta.". */
  her: 8,
  /** Top 3: more than the third row. */
  place: 3,
  /** The name over her head: her number, never her name (held to the officer's "Hesta."). */
  name: "Trainee 8",
  /** Her start (the maps thread's (0, 3.2), on the tile), facing north. */
  start: [0, 3] as const,
  /** Seconds the final board holds after the bell, the top three underlined, before the next picture (build's pick). */
  bellHoldSec: 5,
  /** Seconds the court stands still while the glass is turned over, before it resets (build's pick). */
  turnSec: 2.5,
};

/** Banks needed for her place: one more than the row she has to pass. */
export const trialNeed = () => [...TRIAL.rows].sort((a, b) => b - a)[TRIAL.place - 1]! + 1;

/**
 * The trial court (the maps thread's training-island build/board.json, 30 Nov): 27 x 21, origin the bank. Only the
 * court is walkable; the colonnade walks, pillars, walls, door, tally board, examiners' table and elders' bench are solid.
 * Ladi's ask (30 Nov): "include obstacles for the orbs to bounce off of and interact with". The gameplay thread's layout
 * "mix" (gameplay/part2/fight-sim/lay-mix.json), using tiles the engine has: two boulders "o" (lights stop on them and
 * slide round), two crystal mirrors "/" (a flung light turns off one and flies on), two ember vents "^" (TRIAL.vents).
 */
export const TRIAL_ROWS = [
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!...................!!!!",
  "!!!!...................!!!!",
  "!!!!...................!!!!",
  "!!!!.....o......./.....!!!!",
  "!!!!...................!!!!",
  "!!!!........BBB........!!!!",
  "!!!!....^...BBB...^....!!!!",
  "!!!!........BBB........!!!!",
  "!!!!...................!!!!",
  "!!!!...../...1...o.....!!!!",
  "!!!!...................!!!!",
  "!!!!...................!!!!",
  "!!!!...................!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!",
];

/**
 * Its pieces (build/pieces.json), from models/training-island.pack.json. The trial-bank piece is left out: the game
 * draws its own bank and rim, as on every board.
 */
export const TRIAL_PIECES: readonly { m: string; at: [number, number]; yaw?: number }[] = [
  { m: "trial-hall-walls", at: [0, 0] },
  { m: "trial-hall-roof", at: [0, 0] },
  { m: "trial-tally-board", at: [0, -9.5] },
  { m: "trial-examiners-table", at: [4.5, -8.5] },
  { m: "trial-bench", at: [-4, 8] },
  { m: "training-island-ground", at: [0, 0] },
  { m: "training-island-buildings", at: [0, 0] },
  { m: "trial-pillar", at: [-9, -7] },
  { m: "trial-pillar", at: [-9, 7] },
  { m: "trial-pillar", at: [-6, -7] },
  { m: "trial-pillar", at: [-6, 7] },
  { m: "trial-pillar", at: [-3, -7] },
  { m: "trial-pillar", at: [-3, 7] },
  { m: "trial-pillar", at: [0, -7] },
  { m: "trial-pillar", at: [0, 7] },
  { m: "trial-pillar", at: [3, -7] },
  { m: "trial-pillar", at: [3, 7] },
  { m: "trial-pillar", at: [6, -7] },
  { m: "trial-pillar", at: [6, 7] },
  { m: "trial-pillar", at: [9, -7] },
  { m: "trial-pillar", at: [9, 7] },
  { m: "trial-pillar", at: [-10, -4] },
  { m: "trial-pillar", at: [10, -4] },
  { m: "trial-pillar", at: [-10, 0] },
  { m: "trial-pillar", at: [10, 0] },
  { m: "trial-pillar", at: [-10, 4] },
  { m: "trial-pillar", at: [10, 4] },
];

/**
 * The court's obstacles in the hall's look (the maps thread's training-island board.json "tilePieces", 30 Nov): which
 * piece stands on each obstacle tile of TRIAL_ROWS, in board space from the bank. The vents keep the engine's ember core
 * and plume, without its dark rim; the mirrors turn as the engine's do.
 */
export function trialTilePieces(): { m: string; at: [number, number]; yaw: number }[] {
  const cy = TRIAL_ROWS.findIndex((r) => r.includes("B")) + 1, cx = TRIAL_ROWS[cy]!.indexOf("B") + 1;
  const out: { m: string; at: [number, number]; yaw: number }[] = [];
  TRIAL_ROWS.forEach((r, y) =>
    [...r].forEach((ch, x) => {
      const at: [number, number] = [x - cx, y - cy];
      if (ch === "o") out.push({ m: "trial-boulder", at, yaw: (x * 73 + y * 151) % 360 });
      else if (ch === "/" || ch === "\\") out.push({ m: "trial-mirror", at, yaw: ch === "/" ? 45 : -45 });
      else if (ch === "^") out.push({ m: "trial-vent-ring", at, yaw: 0 });
    }),
  );
  return out;
}
