// Arc 1 Part 2, the Fixer's street: a short, optional walk out of the hub between the city's jobs (Ladi, 5 Dec 2026:
// "let Rook leave the hub and wander around part of the city to see people like Fen and the city folk"; "The shape works").
// The shape is the build thread's and the story thread's, agreed by Ladi: one street, between the Fixer's door and Fen's
// mother's door, on the city's board; open from the second hub visit; only people the game already has, at their own
// doors; the street changes over the nights (night 2 glances, night 3 a nod and a word); nothing the story needs, no
// danger, and the Fixer's door takes him back in. server/street.ts plays it. The lines are the story thread's to write:
// until they come nobody on the street says anything, and `STREET_LINES` is empty.

import { CITY_PLACE, type XY } from "./city.js";

export type StreetVisit = 2 | 3;

export const STREET = {
  title: "The Fixer's street",
  /** A beat (ms): a walk's pace. */
  beatMs: 400,
  /** The first hub visit it opens on (2; 0: the street door stays shut). */
  from: 2,
  /** The stretch he can walk (city tiles): the street from a little west of the Fixer's door to a little east of her door. */
  box: { x0: -6, y0: -5, x1: 22, y1: 7 },
  /** How near someone he stands to be with them (tiles), and how near he comes before they look his way. */
  reach: 2,
  glance: 5,
  /** Tiles on the screen's short side (a phone's is its narrow one). */
  viewSpan: 16,
  phoneSpan: 14,
  /** The goal line over the walk, and over the hub while its street door is open (plain labels, the build's placeholders). */
  goal: "The Fixer's door leads back in",
  hubGoal: "The street door is open",
  /**
   * Who is out, by visit, and where (city tiles): at their own doors. `looks`: "glance" turns to him only while he is near
   * and not yet with them; "nod" keeps facing him once he is near. The build's placeholders until the story thread places them.
   */
  people: {
    2: [{ name: "Fen's mother", at: CITY_PLACE.doors.fenMother.stand, looks: "glance" }],
    3: [
      { name: "Fen's mother", at: CITY_PLACE.doors.fenMother.stand, looks: "nod" },
      { name: "Fen", at: [CITY_PLACE.doors.fenMother.stand[0] - 1, CITY_PLACE.doors.fenMother.stand[1]] as XY, looks: "nod" },
      { name: "The porter", at: [6, -1] as XY, looks: "nod" },
    ],
  } as Record<StreetVisit, { name: string; at: XY; looks: "glance" | "nod" }[]>,
};

/** What someone says when he first stands with them, by visit and name (the story thread's; none yet). `thought` is Rook's own, unvoiced. */
export const STREET_LINES: Record<StreetVisit, Record<string, { who: string; text: string; thought?: true; draft?: true }[]>> = { 2: {}, 3: {} };
