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
  /** A line over it: its caption, and its voice where it has one. Only lines Ladi has ruled, or a draft with `draft` set (its mark shows). */
  line?: { who: string; text: string; draft?: true };
  /** A living still: a light layer (story/<layer>.webp, the picture's own size) that pulses and turns a few degrees about `at` (a fraction of the picture), once every `sec`. */
  live?: { layer: string; at: [number, number]; sec: number; low: number; deg: number };
}
export interface PanelSet {
  fade: number;
  /** Square pictures: the band is a square in the middle instead of a strip across. */
  square?: boolean;
  /** Wide pictures shown whole: the band takes the picture's own 3:1 shape instead of cropping it to a thin strip. */
  whole?: boolean;
  panels: Panel[];
}

export const PANELS = {
  /**
   * Run 4, as round 1's hold starts (Ladi, 2 Dec, 4:33 PM PT: "Keep original Handoff (The shard, thrown) and Throw 3 as comic strips in
   * the middle of the action as well as showing the toss on the map. Then have Solenne explain it."). The Handoff square first; then
   * the toss on the map; then his fist closing, with no line; then her lines over the map (OFFSPRING.shard.toss).
   */
  "shard-handoff": {
    fade: 0.2,
    square: true,
    panels: [{ slot: "p2-handoff-v3", hold: 1.4, ph: "The shard, thrown." }],
  },
  "shard-throw": {
    fade: 0.2,
    panels: [{ slot: "p2-panel-throw-3", hold: 1.2, ph: "His fist closes on it." }],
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
        slot: "part2-yard-15-v4",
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
        slot: "part2-yard-18-v2",
        get hold() {
          return RUN2_YARD.stills.dark;
        },
        ph: "The lantern in the dark.",
      },
    ],
  },
  /**
   * Solenne at the gate (the story thread's reworked entrance, 2 Dec, on Ladi's note that she walked in like anyone): she is
   * already standing outside it as the cook and the lamp hand come through and see her (yard 19b v3), then she walks in
   * between them and they go out past her (19c v3). The lamp hand's line is the story thread's DRAFT.
   */
  "run2-gate": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    square: true,
    panels: [
      {
        slot: "part2-yard-19b-v3",
        get hold() {
          return RUN2_YARD.stills.gate;
        },
        ph: "From behind her: she stands outside the gate, hood up; the cook and the lamp hand come through and see her.",
        get line() {
          // Cut for The walk (the story thread, 2 Dec): from Rook's "No! Give that here!" to Outrider's whisper the yard thins to her footsteps.
          return RUN2_YARD.gate.on === 1 ? undefined : { ...RUN2_YARD.gate.line, draft: true as const };
        },
      },
      {
        slot: "part2-yard-19c-v3",
        get hold() {
          return RUN2_YARD.stills.through;
        },
        ph: "She walks in between them; they go by on either side and out into the dark.",
      },
    ],
  },
  /** Solenne's entrance prototypes (RUN2_YARD.gate): the strips that exist, each a set of its own with no line. */
  "run2-glove": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-arrival-i-v2",
        get hold() {
          return RUN2_YARD.stills.glove;
        },
        ph: "Her glove coming off, the light under it.",
      },
    ],
  },
  "run2-eye": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-arrival-j-v1",
        get hold() {
          return RUN2_YARD.stills.pinned;
        },
        ph: "Its eye, pinned by her light.",
      },
    ],
  },
  "run2-rook": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-arrival-k-v2",
        get hold() {
          return RUN2_YARD.stills.rook;
        },
        ph: "Rook's face lit by her light, looking at her, still afraid.",
      },
    ],
  },
  /** The entrance prototypes' pictures (the cutscene thread's mock finals, 2 Dec). Each shows its words if its file is missing. */
  "run2-lantern": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-lantern",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "Her boot coming down beside the lantern in the grass, not slowing.",
      },
    ],
  },
  "run2-her": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-her",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "Her: the glove going back on, already walking away.",
      },
    ],
  },
  "run2-miss": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-miss",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "The miss: its hand sunk in the ground where she was a step ago. She has not changed pace.",
      },
    ],
  },
  "run2-fingers": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-fingers",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "Two fingers: a light a tile wide at its eye as its head comes down level with her.",
      },
    ],
  },
  "run2-stop": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-stop",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "The stop: it halts dead a tile from her open palm.",
      },
    ],
  },
  // The walk's ending (the cutscene thread's draft cards for the story thread's third staging, 3 Dec; wide strips): the boy running
  // bareheaded, his hood back on his jacket; it over him at the wagon; and the last picture before run 3, her between him and it.
  // Her bar of light has no picture (Ladi, 3 Dec: the blast doesn't need a still): it plays on the map.
  "run2-hood": {
    whole: true,
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [{ slot: "p2-ending-hood", get hold() { return RUN2_YARD.gate.after.cardSec; }, ph: "His hood torn back off his head; its hands on the wall." }],
  },
  "run2-leap": {
    whole: true,
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [{ slot: "p2-ending-leap", get hold() { return RUN2_YARD.gate.after.cardSec; }, ph: "It looms over him at the wagon." }],
  },
  "run2-close": {
    whole: true,
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    // A living still (the cutscene thread, 3 Dec): her rays pulse about her palm, one 3 s loop, as Yard 20's do.
    panels: [{ slot: "p2-ending-corner", hold: 3, ph: "She stands between the boy and it.", live: { layer: "p2-ending-corner-rays", at: [464 / 1536, 306 / 512], sec: 3, low: 0.7, deg: 2 } }],
  },
  "run2-walk": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-walk",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "The walk: she keeps walking, and it slides backward in front of her, furrows behind it.",
      },
    ],
  },
  "run2-down": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-down",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "Down: her palm lowered, it flattens with its eye on her hand.",
      },
    ],
  },
  "run2-bridge": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-bridge",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "The footbridge: she walks over its back, moving the crew's hook pole aside as she passes.",
      },
    ],
  },
  "run2-thehand": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-thehand",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "The hand: its blow slows in the small ring of light round her and slides off.",
      },
    ],
  },
  "run2-under": {
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    panels: [
      {
        slot: "p2-entrance-under",
        get hold() {
          return RUN2_YARD.gate.cardSec;
        },
        ph: "Under it: she walks beneath it, through where it stands.",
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
