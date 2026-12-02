// Story panels: a short beat told in two or three wide pictures in a band across the middle of the screen, the
// map dimmed behind it and play paused, about a second each (the gameplay thread, 1 Dec, for the shard Solenne
// throws him in run 4, which Ladi noted the player never sees; run 6's two stills at its tell use the same).
// The room pauses while they show and goes on when the client says they are done, or after `panelTicks` at most.
// The cutscene thread draws the frames (story/<slot>.webp); until each is in, a card says what it shows.

import { TICK_MS } from "./game.js";
import { RUN1 } from "./run1.js";
import { RUN2_YARD } from "./run2-scene.js";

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
export interface PanelSet {
  fade: number;
  /** Square pictures: the band is a square in the middle instead of a strip across. */
  square?: boolean;
  panels: Panel[];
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
  /**
   * Run 6, the first round only, after she has turned to the exit, gloved and taken Fen: her gloved hand on his
   * hood in the hide while she looks back up the road, then the yard's glow with the other offspring turning to the
   * road. No lines. Then the tell on the map.
   */
  "run6-tell": {
    fade: 0.25,
    square: true,
    panels: [
      { slot: "p2-panel-run6-hide", hold: 1.8, ph: "In the hide, her gloved hand pulls Fen's hood down; she looks back up the road." },
      { slot: "p2-panel-run6-road", hold: 1.8, ph: "The yard's glow; the other offspring turn toward the road." },
    ],
  },
  /** Run 1's end on its board (RUN1.end.scene): the one picture kept, as Outrider looks up at the net. No lines on it: his are said on the board. */
  "run1-b2": {
    get fade() {
      return RUN1.end.still.fade;
    },
    panels: [
      {
        slot: "part2-b2-v2",
        get hold() {
          return RUN1.end.still.hold;
        },
        ph: "Outrider looks up at the net, not at him.",
      },
    ],
  },
  /**
   * Run 2's ending on its board (engine/run2-scene.ts): the three stills kept between runs 2 and 3 (the story thread's
   * part2-stills-trim.md), each up at its moment: as the offspring lands, as Outrider takes the lantern, as it comes down in
   * the dark. No lines. Their holds and fade are that scene's dials (RUN2.end.yard.stills).
   */
  "run2-over": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    square: true,
    panels: [
      {
        slot: "part2-yard-15-v1",
        get hold() {
          return RUN2_YARD.stills.over;
        },
        ph: "The offspring over the wall, its first full look.",
      },
    ],
  },
  "run2-hip": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    square: true,
    panels: [
      {
        slot: "part2-yard-17-v1",
        get hold() {
          return RUN2_YARD.stills.hip;
        },
        ph: "A hand takes the lantern from his hip.",
      },
    ],
  },
  "run2-dark": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    square: true,
    panels: [
      {
        slot: "part2-yard-18-v1",
        get hold() {
          return RUN2_YARD.stills.dark;
        },
        ph: "The lantern in the dark.",
      },
    ],
  },
} satisfies Record<string, PanelSet>;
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
