// Filmed story moments: a clip that plays over the board in place of a scene (client/film.ts), with the scene's own lines as
// captions, said in their own voices. Nobody's mouth moves in a clip (it would not match the voice): the speaker gets a face panel (`panel`). One person's
// panel in a scene may talk (client/talking-face.ts); the others' are still. The clip is
// silent: the voices, the music and the place's sounds are the game's, so the volume settings hold. A room that has one waits
// for the page's `on`: with `live` the film could not be shown, and the room plays the scene on the board instead.

import { CAMP } from "./camp.js";

export interface FilmLine {
  /** Seconds into the clip. Past its end: said over the last frame, once the line before is done. */
  at: number;
  who: string;
  text: string;
  /** Their panel comes in with the line: their face can't be seen in the shot, or their mouth doesn't move in it. */
  panel?: true;
  /** The panel's face, where the line's own is not the one (engine/moods.ts). */
  mood?: string;
  /** The panel's face changes to this one, so long after the line starts (s): one drawing fades into the other. */
  turn?: { mood: string; after: number };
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
  "kindling-open": { src: "kindling-open", sec: 5.8, lines: [] },
  /** Run 1's ending (client/ending.ts), inside its two faces cards and on its clock: they look up, then her count. The ending says the lines. */
  "kindling-faces-1": { src: "kindling-faces-1", sec: 5, lines: [] },
  "kindling-faces-2": { src: "kindling-faces-2", sec: 5, lines: [] },
  /** Rook comes in at the crew's gate (Ladi, 24 Dec: film for the big moments, face panels elsewhere). */
  "camp-welcome": {
    src: "camp-welcome",
    sec: 11.3,
    lines: [
      { at: 0.3, who: outrider!.who, text: outrider!.text, panel: true, mood: "neutral" },
      // He smiles in the pause after "Thank you." (Ladi, 25 Dec: "starts with Rook's neutral face then transitions to the smile").
      { at: 8.2, who: rook!.who, text: rook!.text, panel: true, mood: "neutral", turn: { mood: "warm", after: 0.9 } },
    ],
  },
  /**
   * Part 1's opening, Rook's dream (Ladi, 24 Dec: "HD film, like the menu films"), cut to the marks of its sound bed (DREAM in
   * client/part1.ts). The white and the cut to Lumi are in the clip, and her line is the only one. tools/dream-cut.py makes it.
   */
  dream: { src: "dream", sec: 33, lines: [{ at: 29.9, who: "Lumi", text: "You're late." }] },
} satisfies Record<string, Film>;

export type FilmId = keyof typeof FILMS;
