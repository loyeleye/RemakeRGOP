// Story panels: a short beat told in two or three wide pictures in a band across the middle of the screen, the
// map dimmed behind it and play paused, about a second each (the gameplay thread, 1 Dec, for the shard Solenne
// throws him in run 4, which Ladi noted the player never sees; run 6's two stills at its tell use the same).
// The room pauses while they show and goes on when the client says they are done, or after `panelTicks` at most.
// The cutscene thread draws the frames (story/<slot>.webp); until each is in, a card says what it shows.

import { ARRIVAL } from "./arrival.js";
import { DAYWALK, DAYWALK_RISE } from "./daywalk.js";
import { TICK_MS } from "./game.js";
import { RUN1 } from "./run1.js";
import { RUN2_YARD } from "./run2-scene.js";

export interface Live {
  layer: string;
  at: [number, number];
  sec: number;
  low: number;
  deg: number;
}

export interface Panel {
  /** The picture: story/<slot>.webp. */
  slot: string;
  /** Seconds it holds, after its fade in. */
  hold: number;
  /** What the picture shows, on its card until it is drawn. */
  ph: string;
  /** A line over it: its caption, and its voice where it has one. Only lines Ladi has ruled, or a draft with `draft` set (its mark shows). */
  line?: { who: string; text: string; draft?: true };
  /** A living still: a light layer (story/<layer>.webp, the picture's own size) that pulses and turns a few degrees about `at` (a fraction of the picture), once every `sec`. More than one: each on its own clock, so the light never repeats itself. */
  live?: Live | Live[];
  /**
   * Things to tap on the picture itself (a set that waits for a tap): a ring at `at` (a fraction of the picture), `r` its size
   * against the picture's height; each tap in turn plays the next group of lines as captions. A tap anywhere else goes on.
   */
  spots?: { id: string; at: [number, number]; r: number; taps: { who: string; text: string; thought?: true; draft?: true }[][] }[];
  /** The band's shape for this picture (a set marked `shaped`): the picture's own width and height, and how much of the screen's height it may take (0 to 1). */
  shape?: [number, number, number];
  /** Comes in at once over the one before it, with no fade (a blink: the same frame a beat later). */
  cut?: true;
}
export interface PanelSet {
  fade: number;
  /** Square pictures: the band is a square in the middle instead of a strip across. */
  square?: boolean;
  /** Wide pictures shown whole: the band takes the picture's own 3:1 shape instead of cropping it to a thin strip. */
  whole?: boolean;
  /** The last picture stays up until the player taps (Ladi, 3 Dec: "why cant the picture player wait for a tap?"); the room waits `TAP_WAIT` seconds at most. */
  tap?: boolean;
  /** Shows every time it is asked for, not once a sitting (a beat of the scene itself, not an aside). */
  always?: boolean;
  /** Each picture is shown whole in its own shape (`Panel.shape`), as large as the screen allows: full-screen stills and wide bands in one set. */
  shaped?: boolean;
  /**
   * A comic strip: one picture (story/<slot>.webp, `size` px) holding stacked bands (`bands`: each band's top and bottom in px; `inset`: its
   * side margin), each band shown and hidden by itself at its own time. `steps`: at `at` seconds, bands in `on` come in and bands in `off`
   * go, over `fade`; `line` is a caption on band `band`, silent. At `out` the bands still up fade over `outFade`; the room goes on at `out`.
   */
  strip?: { slot: string; size: [number, number]; inset: number; bands: [number, number][]; steps: { at: number; on?: number[]; off?: number[] }[]; /** Where band i is shown on the page (its top and bottom in the page's px), when not where it lies in the picture: two takes of one band kept in one file, shown in the same place. */ show?: [number, number][]; /** Band i comes in from the left (-1) or the right (1) as it fades in. */ slide?: number[]; line?: { band: number; who: string; text: string }; out: number; outFade: number; /** Stays up while the room's view carries it, over the scene as it plays on (the room does not wait, and the talk box shows above it); `out` is the longest it stays. */ held?: true; /** One band at a time, each at its own place in the strip (top, middle, bottom): as a band comes in, the one before it moves off (Ladi, 5 Dec: "show only 1 comic panel at a time. So when 1 appears the previous moves off the screen"; "It should still be top, middle bottom, but 1 at a time"). Its steps name the band going with `off`. */ one?: true };
  panels: Panel[];
}

export const PANELS = {
  /**
   * Camp 1, after Rook breaks the creed off at "open..." (Ladi, 5 Dec): the cutscene thread's strip, approved by Ladi the same day
   * ("her glance is good"). Her eyes on him with her "..."; his fist closed on her shard; her eyes with the focus gone. Ladi's timing:
   * the two glances never show together, so the first leaves as the third comes in; then the fist leaves and the third starts to
   * fade at once, the rest of the scene following. The seconds are this thread's.
   */
  "camp1-strip": {
    fade: 0.35,
    always: true,
    strip: {
      slot: "part2-camp1-strip-v1",
      size: [1536, 1024],
      inset: 12,
      bands: [[12, 308], [320, 704], [716, 1012]],
      steps: [{ at: 0, on: [0] }, { at: 1.9, on: [1] }, { at: 4, on: [2], off: [0] }],
      line: { band: 0, who: "Solenne", text: "..." },
      out: 6,
      outFade: 1.1,
    },
    panels: [],
  },
  /**
   * The day walk between runs 5 and 6 (engine/daywalk.ts).
   * The sign scene's eight strips are the cutscene thread's (production/story/part2/dayw, 2 Dec), placed by the story thread's
   * table and the gameplay thread's timing; Ladi has not judged the pictures or their places.
   */
  /**
   * The Fixer's hub, the first night: Solenne turns from the street window and holds out her gloved hand for her light (Ladi, 5 Dec:
   * "The Solenne turning from the window to reach for her light back should have a comic strip or a still"). The cutscene thread's
   * strip (production/story/part2/hub-night1/strip-v3, 5 Dec), locked by Ladi in the cutscene thread as that thread reports: her from behind at the window; the turn; the open
   * palm by his fist. It stays up through the Fixer's ask and goes as she answers.
   */
  "hub-hand": {
    fade: 0.35,
    always: true,
    strip: { slot: "part2-hub-light-strip-v3", size: [1536, 1024], inset: 12, bands: [[12, 308], [320, 704], [716, 1012]], steps: [{ at: 0, on: [0] }, { at: 1.8, on: [1], off: [0] }, { at: 3.6, on: [2], off: [1] }], out: 40, outFade: 0.8, held: true, one: true },
    panels: [],
  },
  /** The last night: the open palm alone (the same strip's third band), as she holds her hand out again. */
  "hub-hand-again": {
    fade: 0.35,
    always: true,
    strip: { slot: "part2-hub-light-strip-v3", size: [1536, 1024], inset: 12, bands: [[12, 308], [320, 704], [716, 1012]], steps: [{ at: 0, on: [2] }], out: 40, outFade: 0.8, held: true, one: true },
    panels: [],
  },
  /**
   * The end of Part 2, the looks before "How much?" (the cutscene thread's pictures, production/story/part2/how-much; Ladi, 8 Dec, there:
   * "ship all the stills"). One file holds them all: the two looks (the Fixer's eyes go to Rook, then hers, 1.2 s later), and Rook with his
   * hand on the shuttered lantern in two halves that slide in from opposite sides, his eyes on the Fixer and then, 0.8 s after the halves
   * meet, on her (the same half again, only the pupils moved). Silent, over the scene; the room times them (HUB.hold).
   */
  "how-much-looks": {
    fade: 0.5,
    always: true,
    strip: { slot: "part2-how-much-v1", size: [1536, 1024], inset: 12, bands: [[12, 506], [518, 1012]], steps: [{ at: 0, on: [0] }, { at: 1.2, on: [1] }], out: 40, outFade: 0.5, held: true },
    panels: [],
  },
  "how-much-weighs": {
    fade: 0.5,
    always: true,
    strip: { slot: "part2-how-much-v1", size: [1536, 1024], inset: 12, bands: [[1036, 1530], [1542, 2036], [2048, 2542]], show: [[12, 506], [518, 1012], [12, 506]], slide: [-1, 1, 0], steps: [{ at: 0, on: [0, 1] }, { at: 1.5, on: [2] }], out: 40, outFade: 0.5, held: true },
    panels: [],
  },
  /**
   * The homecoming at Fen's mother's door (the cutscene thread's stills and staging, 5 Dec; production/story/part2/arrival-home). Home 3 and
   * Home 4 are locked by Ladi (5 Dec: "Home 4 looks good. Lock it in."); Home 1 is locked at v6 as the cutscene thread reports; Home 2, 2b and 5 are still in review and the holds are the
   * cutscene thread's guesses. The hug; Rook watching, and his blink (the same frame, cut in); his fist at the empty ring, a wide band and
   * no line; then the blood, held through her line and the boy's. The lines are the scene's own (ARRIVAL.lines), said here and not on the map.
   */
  "home": {
    fade: 0.4,
    always: true,
    shaped: true,
    panels: [
      { slot: "p2-home-1-v6", hold: 3, shape: [1, 1, 0.96], ph: "She is on her knees in the street, holding him." },
      { slot: "p2-home-2-v2", hold: 2.5, shape: [1, 1, 0.96], ph: "Rook, watching the two of them." },
      { slot: "p2-home-2b-v1", hold: 1.2, cut: true, shape: [1, 1, 0.96], ph: "The same, a beat later: his eyes closed." },
      { slot: "p2-home-3-v3", hold: 2, shape: [824, 512, 0.44], ph: "His left fist, closed at the empty ring on his belt, light leaking between the fingers." },
      { slot: "p2-home-4-v16", hold: 2.3, shape: [3, 2, 0.96], ph: "The boy points back at Rook; his mother looks at the blood on his sleeve.", line: ARRIVAL.lines.bleeding },
      { slot: "p2-home-4-v16", hold: 2.6, cut: true, shape: [3, 2, 0.96], ph: "The boy points back at Rook; his mother looks at the blood on his sleeve.", line: ARRIVAL.lines.blood },
    ],
  },
  /** Home 5 (in review): his mother looks up at them from her door, the boy already inside, held through her thanks. */
  "home-thanks": {
    fade: 0.4,
    always: true,
    shaped: true,
    panels: [{ slot: "p2-home-5-v3", hold: 4.2, shape: [1, 1, 0.96], ph: "His mother at her door, looking up at the three of them.", line: ARRIVAL.lines.thanks }],
  },
  /** The arrival at the wreck city: the first wide sight of it. Not drawn yet (its card says what it shows). */
  /** The first wide sight of the city: the cutscene thread's picture (part2-city-arrival-v3, 4 Dec), locked by Ladi on 4 Dec ("v3 looks good"). It stays up until he taps, as the rise's far view does. */
  "city-wide": { fade: 0.5, whole: true, tap: true, panels: [{ slot: "city-wide", hold: 3.2, ph: "The first wide sight of the wreck city: streets of hulls and salvage under the order's wall, and beyond the wall the lift's lit column going up into the cloud." }] },
  /** The rise's far view: the cutscene thread's picture (dw-rise-v1, 3 Dec), locked by Ladi the same day, the thread of light a living layer that pulses and does not turn. It stays up until he taps, and the tower and the thread are tapped on it for their lines. */
  "dw-rise": { fade: 0.4, whole: true, tap: true, panels: [{ slot: "dw-rise", hold: 3.2, ph: "From the rise: far off, a thread of light going straight up into the cloud, a walled smudge at its foot. Much nearer, alone in the wreck land, a tower with a great fire on its top in broad daylight, and dark shapes lying still about its foot.", live: { layer: "dw-rise-light", at: [0.726, 0.4], sec: 3.4, low: 0.55, deg: 0 }, spots: DAYWALK_RISE.spots }] },
  /** The sign's words, when he tapped the sign: they stay up until he taps again. */
  "dw-sign": {
    fade: 0.25,
    whole: true,
    tap: true,
    panels: [
      { slot: "dw-sign-boots", hold: 1.6, ph: "His boots on the path, frost on the leather; one long arm of shadow lies up to the toe cap." },
      { slot: "dw-sign-path", hold: 4, ph: "The board on its leaning post. Beyond it the path runs into the dark between two wrecks, and shapes stand there, one no taller than a child.", line: { who: "The sign", text: DAYWALK.sign.words } },
    ],
  },
  /** The same, when the words came up because he stood by it: timed. */
  "dw-sign-stood": {
    fade: 0.25,
    whole: true,
    panels: [
      { slot: "dw-sign-boots", hold: 1.6, ph: "His boots on the path, frost on the leather; one long arm of shadow lies up to the toe cap." },
      { slot: "dw-sign-path", hold: 4, ph: "The board on its leaning post. Beyond it the path runs into the dark between two wrecks, and shapes stand there, one no taller than a child.", line: { who: "The sign", text: DAYWALK.sign.words } },
    ],
  },
  "dw-sign-boy": { fade: 0.2, whole: true, panels: [{ slot: "dw-sign-boy", hold: 1.6, ph: "The boy's face under his hood, out of breath, looking up at Rook." }] },
  "dw-sign-stepback": { fade: 0.25, whole: true, panels: [{ slot: "dw-sign-stepback", hold: 2.5, ph: "Seen from among the shapes: they lean away, arms up. Small between them, Rook and the boy at the sign, and her walking up behind." }] },
  "dw-sign-l1": { fade: 0.2, whole: true, panels: [{ slot: "dw-sign-herboy", hold: 4.4, ph: "Her hood in profile, tilted down toward the boy.", line: DAYWALK.sign.lines[0]! }] },
  "dw-sign-l23": {
    fade: 0.2,
    whole: true,
    panels: [
      { slot: "dw-sign-small", hold: 3.2, ph: "The child-height shape between two tall ones.", line: DAYWALK.sign.lines[1]! },
      { slot: "dw-sign-small", hold: 4.2, ph: "The child-height shape between two tall ones.", line: DAYWALK.sign.lines[2]! },
    ],
  },
  "dw-sign-l6": { fade: 0.2, whole: true, panels: [{ slot: "dw-sign-face", hold: 3.9, ph: "Rook's face, lit low from one side, eyes down the path.", line: DAYWALK.sign.lines[5]! }] },
  "dw-sign-l7": { fade: 0.2, whole: true, panels: [{ slot: "dw-sign-back", hold: 4.6, ph: "Her cloak from behind, already walking up the path; the boy half turned toward Rook.", line: DAYWALK.sign.lines[6]! }] },
  "dw-sign-hold": { fade: 0.2, whole: true, panels: [{ slot: "dw-sign-face", hold: 2, ph: "Rook's face. He does not answer." }] },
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
  /**
   * 7e, the gate, in run 7's end as the crates start in (the story thread's beat, ruled by Ladi 11 Dec 12:48 AM PT: "One still, no
   * lines"). The picture is the stills thread's to draw; until it is, its card shows. Then the gate shuts on the map, as built.
   */
  "run7-crack": {
    fade: 0.4,
    panels: [{ slot: "p2-gate-crack", hold: 4, ph: "Night, close, from Rook's side. The order's great double gate, in its alcove, open a hand's width; clean white light across wet cobbles. Through the crack, a clean, pale hand takes the crate the porter lifts off the cart. Rook watches from the lane." }],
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
    shaped: true,
    get fade() {
      return RUN2_YARD.stills.fade;
    },
    // In the yard film's look (Solenne in the locked outfit). A living still with the film's light in her palm (Ladi, 28 Dec: "the same light emanating from
    // her hand"): a glow that swells to near the film's brightness, broad beams with it ("should pulse brighter"), and fine ones turning the other way.
    panels: [{ slot: "part2-yard-close-v6", hold: 3, shape: [1536, 864, 1], ph: "She stands between the boy and it.", live: [
      { layer: "part2-yard-close-v8-glow", at: [850 / 1536, 392 / 864], sec: 2.2, low: 0.3, deg: 0 },
      { layer: "part2-yard-close-v8-rays", at: [850 / 1536, 392 / 864], sec: 2.2, low: 0.35, deg: 3 },
      { layer: "part2-yard-close-v8-rays2", at: [850 / 1536, 392 / 864], sec: 2.9, low: 0.3, deg: -5 },
    ] }],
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
  const P = PANELS[id] as PanelSet;
  if (P.strip) return P.strip.out;
  return P.panels.reduce((s, p) => s + p.hold, 0) + P.fade * (P.panels.filter((p) => !p.cut).length + 1);
}
/** A set that waits for a tap: the longest the room waits for it (seconds), and when its "tap to go on" mark shows after the last picture. */
export const TAP_WAIT = { most: 60, markSec: 1.5 };
/** The most ticks the room waits for the client before going on by itself. */
export function panelTicks(id: PanelsId) {
  return Math.ceil(((panelSeconds(id) + ((PANELS[id] as PanelSet).tap ? TAP_WAIT.most : 0)) * 1000) / TICK_MS) + 3;
}
