// Story panels: a short beat told in two or three wide pictures in a band across the middle of the screen, the
// map dimmed behind it and play paused, about a second each (the gameplay thread, 1 Dec, for the shard Solenne
// throws him in run 4, which Ladi noted the player never sees; run 6's two stills at its tell use the same).
// The room pauses while they show and goes on when the client says they are done, or after `panelTicks` at most.
// The cutscene thread draws the frames (story/<slot>.webp); until each is in, a card says what it shows.

import { TICK_MS } from "./game.js";

export interface Panel {
  /** The picture: story/<slot>.webp. */
  slot: string;
  /** Seconds it holds, after its fade in. */
  hold: number;
  /** What the picture shows, on its card until it is drawn. */
  ph: string;
  /** A line over it: its caption, and its voice where it has one. Only lines Ladi has ruled. */
  line?: { who: string; text: string };
}

export const PANELS = {
  /** Run 4, as round 1's hold starts: her throw, the shard in the air, his fist closing on it. Her line ruled by Ladi. */
  "shard-throw": {
    fade: 0.2,
    panels: [
      { slot: "p2-panel-throw-1", hold: 1.2, ph: "Solenne throws him the shard." },
      { slot: "p2-panel-throw-2", hold: 1.2, ph: "The shard in the air between them." },
      // Held for her line (2.5 s spoken).
      { slot: "p2-panel-throw-3", hold: 2.8, ph: "His fist closes on it.", line: { who: "Solenne", text: "Run with that and I'll know where you are." } },
    ],
  },
} satisfies Record<string, { fade: number; panels: Panel[] }>;
export type PanelsId = keyof typeof PANELS;

/** How long a set shows, fade to fade (seconds). */
export function panelSeconds(id: PanelsId) {
  const P = PANELS[id];
  return P.panels.reduce((s, p) => s + p.hold, 0) + P.fade * (P.panels.length + 1);
}
/** The most ticks the room waits for the client before going on by itself. */
export function panelTicks(id: PanelsId) {
  return Math.ceil((panelSeconds(id) * 1000) / TICK_MS) + 3;
}
