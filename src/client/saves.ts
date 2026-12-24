// The story's one save, in this browser (Ladi, 24 Dec: no slots): where Continue goes, and what Start Anew does to it.
// Each part keeps its own place, furthest piece and whether it was finished (part1.ts, part2.ts). Coins, best scores and the optional
// runs belong to the player, not the playthrough, so nothing here touches them.

import type { Part } from "./chapters.js";
import { donePart1, loadPlace } from "./part1.js";
import { donePart2, dropPlace2, loadPlace2 } from "./part2.js";

const LAST = "lanternfall.lastPart";

/** One part's save: the piece it was left on, or -1, and whether it has ever been played to its end. */
export interface PartSave {
  at: number;
  done: boolean;
}
export interface Save {
  parts: [PartSave, PartSave];
  /** The part played last, or 0. */
  last: number;
}

export function readSave(): Save {
  let last = 0;
  try {
    last = Number(localStorage.getItem(LAST)) || 0;
  } catch {
    /* storage blocked */
  }
  return { parts: [{ at: loadPlace(), done: donePart1() }, { at: loadPlace2(), done: donePart2() }], last };
}

/** Which part is being played, for the one Continue across both. */
export function markPlayed(part: Part) {
  try {
    localStorage.setItem(LAST, String(part));
  } catch {
    /* storage blocked: only which part Continue picks is lost */
  }
}

/** Where Continue goes: the last part played, where it was left, or the next part if that one was just finished. Null when there is nothing to go on with. */
export function goOn({ parts: [one, two], last }: Save): { part: Part; piece: number } | null {
  const under = ([1, 2] as const).filter((p) => (p === 1 ? one : two).at >= 0);
  const part = under.includes(last as Part) ? (last as Part) : under.at(-1);
  if (part) return { part, piece: (part === 1 ? one : two).at };
  return one.done && (last === 1 || !two.done) ? { part: 2, piece: 0 } : null;
}

/** The story from its beginning: Part 2's old place goes, or Continue could jump back to it. Every chapter reached stays open. */
export function startAnew() {
  dropPlace2();
  markPlayed(1);
}
