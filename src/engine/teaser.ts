// Arc 1 Part 2, the teaser after the end (the story thread's docs/lanternfall/part2-end-teaser.md on main; Ladi, 6 Dec,
// 12:32 AM: "The teaser is in, let's start building it"). After "How much?" and the black, as Hesta's is after the fall
// in Part 1: the crew's camp at night, all five at the fire, Outrider with Lumi's lantern; his two lines; then the camp's
// border lamps go out one by one round the edge, from the far side toward the fire, with nothing seen doing it; the lamp
// hand's line; the last lamp, the fire, black. server/teaser.ts plays it. Nobody is the player's: it is watched.
// Ladi's rules: nothing in the scene names Solenne (no name, face, mark or caption); Hush's whispers are not used.
// The last picture is the cutscene thread's still (a worn white glove lifts the lantern; Ladi, 6 Dec: "A white glove
// should still pick up the lantern though"), over the black. Not built yet: the lantern in Outrider's hand and his
// toss of it. The times and the order of the lamps are the build's.

import { CAMP_LIGHTS, CREW, type CampLine } from "./camp.js";

const D = (who: string, text: string): CampLine => ({ who, text });

export const TEASER = {
  title: "The camp",
  beatMs: 400,
  /** The five at the fire, on the second night's seats (engine/night2.ts); the boy is in the city. */
  people: [
    // Outrider on his own keg behind the fire, as on the second night (Ladi, 6 Dec, after he was tried on the near side: "put him where he was before").
    { key: "lamp", at: [-6, -1] },
    { key: "outrider", at: [-4, -4] },
    { key: "cook", at: [-6, -3] },
    { key: "lantern", at: [-2, -3] },
    { key: "gate", at: [-2, -1] },
  ] as { key: string; at: [number, number] }[],
  fire: [-4, -2] as const,
  /** Outrider's two lines (the story thread's; the second is agreed by Ladi, "Outrider's second line is good", so it has no draft mark), the first `first` seconds in. */
  first: 2,
  lines: [
    D(CREW.outrider, "Did you see him go looking for it, with her hand on his collar? He'll be back for this, lads."),
    { ...D(CREW.outrider, "One fire. That's all I'd ask him. One fire like the last, and he has it back with my thanks."), final: true as const },
  ],
  /**
   * The strip over the camp as he starts (Ladi, 6 Dec: "a comic strip showing the lantern in his hand so we immediately know that is what
   * he is tossing"; the cutscene thread's two panels and times): the first panel in with his first line, the second `second` seconds
   * later, both held `hold` seconds from the first, then faded over `fade`.
   */
  strip: { second: 1.4, hold: 5.7, fade: 0.6 },
  /** A line holds `base` seconds and `perChar` more a letter. */
  read: { base: 1.3, perChar: 0.055 },
  /** The lamps: the first goes `after` seconds after his second line is read, then one every `every`; the lamp hand's line (a draft) comes with lamp number `lineAt`. */
  lamps: { after: 1.2, every: 0.9, lineAt: 3 },
  hand: D(CREW.lamp, "I filled those. They shouldn't..."),
  /** After the last lamp: the fire goes `fire` seconds on, the black `black` after that, and the piece is over `hold` after that. */
  fireAfter: 0.9,
  blackAfter: 0.7,
  /** The last picture, over the black (the cutscene thread's times, 6 Dec): up `after` seconds into the black, faded in by the page (0.6 s), cut out `up` seconds later (0.6 + 2.5). 0 `up`: no picture. */
  still: { after: 1.5, up: 3.1 },
  /** Black this long after the picture (or after the black began, with none), and the piece is over. */
  hold: 3,
};

/** The camp's lamps (CAMP_LIGHTS' places in the list) in the order they go out: the farthest from the fire first. The fire is not one of them. */
export function teaserOrder(): number[] {
  const far = (i: number) => Math.hypot(CAMP_LIGHTS[i]!.at[0] - TEASER.fire[0], CAMP_LIGHTS[i]!.at[1] - TEASER.fire[1]);
  return CAMP_LIGHTS.map((_, i) => i).filter((i) => !CAMP_LIGHTS[i]!.fire).sort((a, b) => far(b) - far(a));
}
