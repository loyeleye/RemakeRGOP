// Face panels: a speaker's drawn face in a comic panel, for story talk (Ladi, 24 Dec: "Add face comic strips or face
// portraits fading in at the same time"). Made by tools/face-panels.py from the same face art as the small portraits
// (public/faces), so a panel is there for each face listed here and for no other.

import { faceOf as faceFile } from "../engine/moods.js";

const HAVE = new Set([
  ...["neutral", "talking", "grinning", "shouting"].map((m) => `outrider-${m}`),
  ...["cook", "gateone", "lamphand", "lanternman"].flatMap((w) => ["neutral", "talking", "scared"].map((m) => `${w}-${m}`)),
  ...["neutral", "warm", "proud", "baffled"].map((m) => `rook-${m}`),
]);

/** The panel picture for a line's speaker, or null where there is none. */
export function panelFace(who: string, text: string, mood?: string): string | null {
  const f = faceFile(who, text, mood);
  return f && HAVE.has(f) ? `faces/panel/${f}.webp` : null;
}
