// Filmed story moments: a clip that plays over the board in place of a scene (client/film.ts), with the scene's own lines as
// captions, said in their own voices. Someone who speaks with their face turned away gets a face panel (`panel`). The clip is
// silent: the voices, the music and the place's sounds are the game's, so the volume settings hold. A room that has one waits
// for the page's `on`: with `live` the film could not be shown, and the room plays the scene on the board instead.

import { CAMP } from "./camp.js";

export interface FilmLine {
  /** Seconds into the clip. Past its end: said over the last frame, once the line before is done. */
  at: number;
  who: string;
  text: string;
  /** Their face can't be seen in the shot: their panel comes in with the line. */
  panel?: true;
  /** The panel's face, where the line's own is not the one (engine/moods.ts). */
  mood?: string;
}

export interface Film {
  /** public/film/<src>.mp4 */
  src: string;
  /** Seconds the clip runs. Its last frame is held while a line is still being said. */
  sec: number;
  lines: FilmLine[];
}

/** How long the page waits for a clip that has not come before the scene plays live (s), and the fade in and out (s). */
export const FILM = { wait: 4, fade: 0.5, hold: 0.6 };

const [outrider, rook] = CAMP.welcome;

export const FILMS = {
  /** Part 1, after the dream's "You're late.": Rook and Lumi come up to the Kindling, just before run 1. No words. */
  "kindling-open": { src: "kindling-open", sec: 8, lines: [] },
  /** Run 1's ending (client/ending.ts), inside its two faces cards and on its clock: they look up, then her count. The ending says the lines. */
  "kindling-faces-1": { src: "kindling-faces-1", sec: 5, lines: [] },
  "kindling-faces-2": { src: "kindling-faces-2", sec: 5, lines: [] },
  /** Rook comes in at the crew's gate (Ladi, 24 Dec: film for the big moments, face panels elsewhere). */
  "camp-welcome": {
    src: "camp-welcome",
    sec: 8,
    lines: [
      { at: 0.3, who: outrider!.who, text: outrider!.text },
      { at: 8.6, who: rook!.who, text: rook!.text, panel: true, mood: "warm" },
    ],
  },
} satisfies Record<string, Film>;

export type FilmId = keyof typeof FILMS;
