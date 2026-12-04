// Arc 1 Part 2, the arrival at the wreck city: Fen handed over (the story thread's beats, part2-after-run4-beats.md
// section 4 on main; what is on screen, the coin being seen and that Rook does not try the gate are Ladi's, the
// staging is a draft). Played on the city's board at the maps thread's arrival spots (CITY_PLACE.arrival), with no
// controls: they walk in, the Fixer meets them, coin goes into her hand, a door opens down the street and the boy
// runs to his mother without looking back, Rook looks at her and she meets it, and the Fixer turns to Rook.
// One line, the Fixer's, which is Ladi's. No voice yet. The first wide picture of the city is not drawn: its card says what it shows.

import type { XY } from "./city.js";

export const ARRIVAL = {
  on: 1,
  title: "The wreck city",
  /** A beat (ms): a walk's pace. */
  beatMs: 400,
  /** Where each starts on the road in (city tiles), a short way before the Fixer's street. */
  starts: { solenne: [-11, 0] as XY, fen: [-12, 1] as XY, rook: [-14, 0] as XY },
  /** The most beats to wait for a walk before going on anyway. */
  most: 70,
  line: { who: "The Fixer", text: "You got out, then." },
  /** Seconds each beat holds: his line, the coin (counted into her hand, weighed, put away), the boy at his mother's, the look, the Fixer's turn to Rook. */
  hold: { line: 2.4, coin: 3.2, mother: 2, look: 2.4, job: 2.2 },
  /** Tiles on the screen's short side (a phone's is its narrow one, so it sees less of the street). */
  viewSpan: 26,
  phoneSpan: 22,
};
