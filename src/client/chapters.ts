// The chapters of Story Mode: Arc > Part > Chapter. A part's pieces (part1.ts, part2.ts) are smaller than a chapter, so each chapter
// is named here by the piece it opens on, always a run or a scene break. The groups and titles are the story thread's draft (24 Dec):
// a title never names what happens in the chapter, or anyone the player hasn't met by its start.
//
// The first chapter of a part is always open. The others open once the story has reached them, and stay open.

import { PART1, loadFar, loadPlace, pieceIndex } from "./part1.js";
import { ROAD_WALK, loadFar2, loadPlace2, piece2Index } from "./part2.js";

export type Part = 1 | 2;
export interface Chapter {
  title: string;
  /** The id of the piece it opens on. */
  from: string;
}

/**
 * The arcs the menu may show. The player must not learn how many there are (Ladi, 24 Dec): a new arc is discovered at its start, and
 * only the last says it is the end. So while there is one, the menu never says "arc" at all, and an arc added here must show only
 * once the player has reached it. The later arcs' names stay out of the client's code until then: anyone can read it.
 */
export const ARC_NAMES = ["Dusk"];
/** Named by Ladi (10 Dec), the same three in every arc. */
export const PART_NAMES = ["Kindling", "Blaze", "Ash"];

export const CHAPTERS: Record<Part, Chapter[]> = {
  1: [
    { title: "The Grand Kindling", from: "0" },
    { title: "Lumi's Lesson", from: "1-2" },
    { title: "Granny's Game", from: "3" },
    { title: "The Job", from: "3-4" },
    { title: "The Race", from: "5" },
    { title: "The Glow Test", from: "5-6a" },
    { title: "The Sieve", from: "7-8a" },
    { title: "The Beacon", from: "8-9" },
    { title: "The Ship Home", from: "9-10" },
  ],
  2: [
    { title: "An Old Memory", from: "f1" },
    { title: "Below the Cloud", from: "0" },
    { title: "The Camp", from: "1-2b" },
    { title: "The Border Road", from: "borderwalk" },
    { title: "The Yard", from: "2-3" },
    { title: "The Wayside Fire", from: ROAD_WALK ? "4w" : "1-2d" },
    { title: "The Long Walk", from: "dw1" },
    { title: "The Wreck City", from: "c1" },
    { title: "The Fixer's Work", from: "7" },
    { title: "The Last Night", from: "9" },
  ],
};

const index = (part: Part, id: string) => (part === 1 ? pieceIndex(id) : piece2Index(id));
/** The piece a chapter opens on, as its part's index. */
export const chapterStart = (part: Part, n: number) => index(part, CHAPTERS[part][n]!.from);

/** The chapter a piece is in, or -1 for no piece. Pieces kept past a part's end card belong to none of its later chapters. */
export function chapterAt(part: Part, piece: number): number {
  if (piece < 0 || piece > (part === 1 ? PART1.length - 1 : piece2Index("end"))) return -1;
  return CHAPTERS[part].filter((c) => index(part, c.from) <= piece).length - 1;
}

/** How many of a part's chapters can be picked: those reached, and always the first. */
export const chaptersOpen = (part: Part) => Math.max(0, chapterAt(part, part === 1 ? loadFar() : loadFar2())) + 1;
/** The chapter a part was left in, or -1 if it is not under way. */
export const chapterNow = (part: Part) => chapterAt(part, part === 1 ? loadPlace() : loadPlace2());
