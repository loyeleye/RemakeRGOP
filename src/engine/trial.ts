// Part 2's first flashback, its played run: the trial for a place on the expedition (the gameplay thread's
// brief, gameplay/part2/flashback-trial-brief.md "REVISED 2", Ladi's yes for the demo on 30 Nov; the scenes
// round it are story/flashback1-brief.md). One player, Rook's controls and nothing new, on the run 2 yard as a
// stand-in court until the maps thread redresses it. A sand-glass of 90 s that always runs out; the other
// trainees' tallies chalked on a board by number ("Trainee 1" and on); hers, Trainee 8, the empty one at the
// bottom, climbing past each as she beats it. Top 3 (more than the third row) and the examiners' bell rings, then the next picture; below it an
// examiner turns the glass over and the court resets, no words. No lines in play and nobody on the court.
// The numbers are the gameplay thread's draft; the hold and pause lengths are the build's picks.

import { RUN2 } from "./run2.js";

export const TRIAL = {
  shrine: "fb-trial",
  title: "The trial",
  /** Four lights, each straight back out after a bank, appearing 2 to 4 tiles from the bank. */
  wisps: 4,
  band: [2, 4] as [number, number],
  /** How far her staff reaches (tiles). */
  reach: 10,
  /** The glass, in seconds: the run always lasts all of it. */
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
  /** Her start: run 2's, on the north rim. */
  start: RUN2.rook,
  /** Seconds the final board holds after the bell, the top three underlined, before the next picture (build's pick). */
  bellHoldSec: 5,
  /** Seconds the court stands still while the glass is turned over, before it resets (build's pick). */
  turnSec: 2.5,
};

/** Banks needed for her place: one more than the row she has to pass. */
export const trialNeed = () => [...TRIAL.rows].sort((a, b) => b - a)[TRIAL.place - 1]! + 1;
