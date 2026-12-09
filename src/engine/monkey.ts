// Monkey in the middle (Ladi's design, 9 Dec 2026, in the gameplay thread; its rules page is
// /mnt/project-files/gameplay/minigame/monkey-in-the-middle.md): hub visit 3, on the street, after Rook lights the dead
// lamp for Fen and Zohra's niece. Three rows across the street: Fen in the top row, the niece in the bottom, Rook in the
// middle. Each turn the two glide along their rows to new columns, stop, and two ticks later the one with the ball kicks
// it across; Rook catches it if he stands on the square where it crosses his row. Two catches win a round, one miss ends
// the game, three rounds win it. The rules only: no board, no figures. Items marked DRAFT are the gameplay thread's
// filler where Ladi has not ruled.

/**
 * A kick's kind. The two curves are Ladi's (9 Dec, 11:15 AM PT, with a sketch: "I think I messed up the curveball logic. There
 * should be 4 types of curves. The ball travels in the shape of the curve."; the sketch's four are "1x -> 2x left", "1x -> 2x
 * right", "2x -> 1x right", "2x -> 1x left"): the ball always goes from the kicker to the other one, so which side it bends to
 * is the side the other one stands on, and the two kinds are how it gets there. "late" (1x then 2x) leaves nearly straight
 * and bends at the end: a third of the way across by his row. "early" (2x then 1x) bends at once and comes in nearly straight:
 * two thirds across by his row. This build's reading of the sketch's "1x" and "2x": the sideways pace of each half.
 */
export type Kick = "straight" | "late" | "early";
/** Who kicks: Fen (top row, facing down the screen) or the niece (bottom row, facing up it). */
export type Kicker = "fen" | "niece";

export const MONKEY = {
  /** The rounds: columns across the street, whether the kicks curve, whether the two sometimes run (2 squares a tick). */
  rounds: [
    { cols: 5, curves: false, run: false },
    { cols: 5, curves: true, run: true },
    { cols: 7, curves: true, run: true },
  ],
  /** Catches that win a round: one kick from each of them. */
  catches: 2,
  /** Ticks Rook still has once both have stopped, before the kick. */
  settle: 2,
  /** They never run in the last this-many ticks before they stop. */
  noRun: 3,
  /** DRAFT: how often a glide is a run, where the round allows it. */
  runChance: 0.4,
  /** The ball's ticks in the air, and the pause after a catch before the next turn (the build's). */
  fly: 3,
  pause: 3,
} as const;

/** How far across from the kicker's column to the other's the ball is as it crosses Rook's row, by kind. */
export const ACROSS: Record<Kick, number> = { straight: 1 / 2, late: 1 / 3, early: 2 / 3 };

/**
 * The squares (columns, 0 at the screen's left) on which the ball crosses Rook's row. A straight kick crosses midway
 * between the two; an odd distance apart, midway falls between two squares and either catches it. A curve crosses a third
 * of the way across (late) or two thirds (early), on the nearest square: always one square. The two in the same column,
 * every kind is straight down it.
 */
export function crossing(_kicker: Kicker, from: number, to: number, kick: Kick, _cols: number): number[] {
  const m = (from + to) / 2;
  if (kick === "straight") return m === Math.floor(m) ? [m] : [Math.floor(m), Math.ceil(m)];
  return [Math.round(from + (to - from) * ACROSS[kick])];
}

/** The side a kick bends to as its kicker sees it (the side the other one stands on), or null when they are in one column. Fen faces down the screen, so his right is the screen's left; the niece faces up, so hers is the screen's right. */
export function kickSide(kicker: Kicker, from: number, to: number): "left" | "right" | null {
  if (from === to) return null;
  return to > from === (kicker === "niece") ? "right" : "left";
}

export interface MonkeyState {
  /** 0 to 2 while it is played. */
  round: number;
  /** Catches this round. */
  caught: number;
  fen: number;
  niece: number;
  rook: number;
  /** Where each is gliding to. */
  fenTo: number;
  nieceTo: number;
  /** Whose kick this turn is, and its kind (shown beside the kicker from the start of the turn: DRAFT). */
  kicker: Kicker;
  kick: Kick;
  /** "glide": the two are on their way; "settle": both have stopped, the kick is `left` ticks off; "fly": the ball is in the air; "pause": caught, the next turn is `left` ticks off. */
  phase: "glide" | "settle" | "fly" | "pause" | "won" | "missed";
  left: number;
  /** The squares the ball crosses on (set at the kick), and whether he caught the last one. */
  cross: number[];
  /** Whether each runs this turn. */
  fenRuns: boolean;
  nieceRuns: boolean;
}

const pick = <T>(list: readonly T[], rand: () => number) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))]!;

/** A new turn: each picks a column at random, and at least one of them moves (DRAFT); the kick's kind is drawn (each equally likely where the round has curves: DRAFT). */
function turn(s: MonkeyState, rand: () => number) {
  const R = MONKEY.rounds[s.round]!, cols = [...Array(R.cols).keys()];
  s.fenTo = pick(cols, rand);
  s.nieceTo = pick(cols, rand);
  if (s.fenTo === s.fen && s.nieceTo === s.niece) s.nieceTo = pick(cols.filter((c) => c !== s.niece), rand);
  s.kick = R.curves ? pick(["straight", "late", "early"] as const, rand) : "straight";
  s.fenRuns = R.run && rand() < MONKEY.runChance;
  s.nieceRuns = R.run && rand() < MONKEY.runChance;
  s.phase = "glide";
  s.left = 0;
  s.cross = [];
}

/** A new game: round 1, Fen at the left of his row and the niece at the right of hers, Rook in the middle; Fen kicks first. */
export function monkeyStart(rand: () => number): MonkeyState {
  const cols = MONKEY.rounds[0].cols;
  const s: MonkeyState = { round: 0, caught: 0, fen: 0, niece: cols - 1, rook: Math.floor(cols / 2), fenTo: 0, nieceTo: cols - 1, kicker: "fen", kick: "straight", phase: "glide", left: 0, cross: [], fenRuns: false, nieceRuns: false };
  turn(s, rand);
  return s;
}

/** One square toward `to`, or two on a run that is more than `noRun` ticks from stopping. */
function glide(at: number, to: number, runs: boolean) {
  const far = Math.abs(to - at);
  if (!far) return at;
  // Running, the ticks still to go at a walk's pace after this step would be `far - 2`: a run only while that leaves the last `noRun` ticks walked.
  const step = runs && far - 2 >= MONKEY.noRun ? 2 : 1;
  return at + Math.sign(to - at) * step;
}

/**
 * One tick. `move`: Rook's step this tick along his row (-1, 0 or 1); he can move the whole time until the kick, and his
 * square at the kick is where he is for it.
 */
export function monkeyStep(s: MonkeyState, move: number, rand: () => number) {
  if (s.phase === "won" || s.phase === "missed") return;
  const R = MONKEY.rounds[s.round]!;
  if (s.phase === "glide" || s.phase === "settle") s.rook = Math.max(0, Math.min(R.cols - 1, s.rook + Math.sign(move)));
  if (s.phase === "glide") {
    s.fen = glide(s.fen, s.fenTo, s.fenRuns);
    s.niece = glide(s.niece, s.nieceTo, s.nieceRuns);
    if (s.fen === s.fenTo && s.niece === s.nieceTo) (s.phase = "settle"), (s.left = MONKEY.settle);
    return;
  }
  if (s.phase === "settle") {
    if (--s.left > 0) return;
    const [from, to] = s.kicker === "fen" ? [s.fen, s.niece] : [s.niece, s.fen];
    s.cross = crossing(s.kicker, from, to, s.kick, R.cols);
    s.phase = "fly";
    s.left = MONKEY.fly;
    return;
  }
  if (s.phase === "fly") {
    if (--s.left > 0) return;
    if (!s.cross.includes(s.rook)) return void (s.phase = "missed");
    s.caught++;
    s.phase = "pause";
    s.left = MONKEY.pause;
    return;
  }
  // The pause after a catch: the next turn, the other one kicking; or the next round; or the game is won.
  if (--s.left > 0) return;
  s.kicker = s.kicker === "fen" ? "niece" : "fen";
  if (s.caught >= MONKEY.catches) {
    if (s.round + 1 >= MONKEY.rounds.length) return void (s.phase = "won");
    // A wider street: its new columns open on both sides, so everyone's column counts from further left and nobody moves.
    const grow = (MONKEY.rounds[s.round + 1]!.cols - MONKEY.rounds[s.round]!.cols) / 2;
    s.round++;
    s.caught = 0;
    s.fen += grow;
    s.niece += grow;
    s.rook += grow;
  }
  turn(s, rand);
}
