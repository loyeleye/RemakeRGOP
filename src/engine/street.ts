// Arc 1 Part 2, the Fixer's street: a short, optional walk out of the hub between the city's jobs (Ladi, 5 Dec 2026:
// "let Rook leave the hub and wander around part of the city to see people like Fen and the city folk"; "The shape works").
// The shape is the build thread's and the story thread's, agreed by Ladi: one street, between the Fixer's door and Fen's
// mother's door, on the city's board; open from the second hub visit; only people the game already has, at their own
// doors; the street changes over the nights (night 2 glances, night 3 a nod and a word); nothing the story needs, no
// danger, and the Fixer's door takes him back in. server/street.ts plays it. The lines and who is out are the story
// thread's (docs/lanternfall/part2-city-walk.md on main, 5 Dec), agreed by Ladi the same night.
// Not built yet from that draft: the shutters closing ahead of him on night 2, Zohra's stall as a thing (she stands in
// the street, the draft's fallback, since her own door is far from here), the light under the shut door, and the view of
// the wall and the lift's column at the street's end.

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
   * Who is out, by visit, and where (city tiles), from the story thread's draft. `looks`: "glance" turns to him only while
   * he is near and not yet with them; "nod" keeps facing him once he is near; "none" never looks up. `inWith`: once their
   * lines have been said they go in, and these go in with them (the door shuts). Night 2: Fen at his mother's open door,
   * and Zohra, who goes on filing. Night 3: his mother alone in her doorway. The porter and the rest stay in the hub.
   */
  people: {
    2: [
      { name: "Fen's mother", at: CITY_PLACE.doors.fenMother.stand, looks: "glance" },
      { name: "Fen", at: [CITY_PLACE.doors.fenMother.stand[0] - 1, CITY_PLACE.doors.fenMother.stand[1]] as XY, looks: "nod", inWith: ["Fen's mother"] },
      { name: "Zohra", at: [8, 3] as XY, looks: "none" },
    ],
    3: [{ name: "Fen's mother", at: CITY_PLACE.doors.fenMother.stand, looks: "nod" }],
  } as Record<StreetVisit, { name: string; at: XY; looks: "glance" | "nod" | "none"; inWith?: string[] }[]>,
  /** A line holds `base` seconds and `perChar` more a letter (the arrival's pace); someone going in is gone `door` seconds after their last line. */
  read: { base: 1.3, perChar: 0.055 },
  door: 1.2,
  /** Night 3's thought comes once he has walked this far from the Fixer's door (tiles). */
  thoughtAt: 6,
};

type Line = { who: string; text: string; thought?: true; draft?: true };
const D = (who: string, text: string): Line => ({ who, text });

/**
 * What is said when he first stands with someone, by visit and name: the story thread's lines, word for word, agreed by
 * Ladi (5 Dec, 8:06 PM PT: "The rest of the draft lines look good to me"), so no draft mark. Rook's question to Zohra is his own line from the hub's list (HUB_QS "girl"), word for word.
 */
export const STREET_LINES: Record<StreetVisit, Record<string, Line[]>> = {
  2: {
    Fen: [D("Fen", "I washed, Mister. She said wash and I washed, twice, and it's still on the cloak, your blood."), D("Rook", "Cold water, Fen. Hot sets it.")],
    Zohra: [D("Rook", "My daughter's nine. Has a girl come down these last few nights?"), D("Zohra", "...")],
  },
  3: { "Fen's mother": [D("Fen's mother", "He asked if you'd come by. I told him to sleep.")] },
};

/** Rook's thought as he walks the row (unvoiced), by visit: the story thread's, agreed by Ladi with the rest. */
export const STREET_THOUGHT: Partial<Record<StreetVisit, Line>> = { 3: { who: "Rook", text: "Not one shutter moved.", thought: true } };
