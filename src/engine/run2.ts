// Arc 1 Part 2, piece 2: run 2, the crew's brazier. A standard run in the brazier yard, the brazier cold
// for a week: Rook and three of the crew pull for it, the crew slow and poor at it; past warm only his
// lights take. On the sixteenth bank he is already walking for the cart, and the lines of light beat
// him to it. The place is the maps thread's brazier yard (brazier-run.json, 29 Nov; the cage ending's spots
// from warm-camp.json "cageLit", 28 Nov); the numbers
// are the gameplay thread's test players (gameplay/part2/camp-and-run2-brief.md, "Run 2's numbers",
// DRAFT, Claude's); "How it ends" is that brief's, the beat Ladi's (27 Nov, 1:42 PM); words from
// story/part2-lines-for-build.md, all DRAFT there and shown with the draft mark. Nothing is voiced.
// Board tiles: x east, y south, from the brazier.

import { BOT_CHILD } from "./bot-child.js";
import type { BotStyle } from "./bot.js";
import { CREW, type CampLine } from "./camp.js";
import { RUN2_IN, RUN2_YARD } from "./run2-scene.js";

const D = (who: string, text: string): CampLine => ({ who, text });

export const RUN2 = {
  shrine: "crew-run2",
  title: "The crew's brazier",
  /** Five lights, appearing 5 to 9 tiles from the brazier, each straight back out when banked (gameplay thread's numbers). */
  wisps: 5,
  band: [5, 9] as [number, number],
  respawnPause: 0,
  /** Sixteen banks fill it; up to `warm` anybody's light counts, past it only Rook's (gameplay thread's rule, from Outrider's line). */
  banks: 16,
  warm: 8,
  /** The crew: run 3's children made slow (gameplay thread's test players). */
  crew: { ...BOT_CHILD, sloppiness: 0.3, earlyRelease: 0.3, poorSpot: 0.5, wrongWisp: 0.4, wait: [6, 14] } as BotStyle,
  /** Past warm they bring lights to where he can finish them, doing nothing on this share of ticks (gameplay thread's). */
  dawdle: 0.4,
  /**
   * 1 (now): before the run he comes in at the north gate with the crew and is walked to his place on the rim, where his
   * thought plays and the run starts as below (the maps thread's part2-story-spots, plan 5; engine/run2-scene.ts, its dials
   * at `in`). 0: the run starts at once with everyone in place, as before.
   */
  walkIn: 1,
  in: RUN2_IN,
  /**
   * The shapes and the boy (Ladi, 7 Dec, to the story thread: "Lets put the shapes in the yard and the boy by the wagon").
   * Nightshades stand past the yard's walls from the walk in, as they do round the camp on the first night, and leave on Outrider's
   * hooks line ("Tonight we get our hooks in its back while it's eating."): `leaveSec` after that line has been read (its strip
   * covers the map until then, so they go as the map comes back) they draw back and are gone in `fadeSec`; then Rook's thought
   * "The shadows have all disappeared..." shows, before the offspring does. They are black cut-outs and nothing past the walls is lit, so out there they cannot be seen: they stand against the walls, outside the lights' band (RUN2.band),
   * where they show against the lit stone. The spots are the maps thread's (7 Dec, brazier-run.json "shadeSpots"; tiles from the board's middle): each where the eye sees lit stone behind it.
   * Ladi, 8 Dec: the four at the top stand outside the north wall (they were against its inner face), and the two at the sides a tile further out.
   * `boy` 1: his figure stands by the wagons, hood up, through the walk in and the run, where the ending and run 3 have him; he does nothing.
   */
  shades: { /** Ladi, 8 Dec, later: "have the shadows appear inside the walls like you had before but halfway they move back to their current positions": until the fire is warm (RUN2.warm) they stand at `inside`, then are at `spots`: never walking (Ladi: "the shadows don't actually move. they teleport ... thats part of their lore"), each gone from one and at the other at its own moment within `jump` seconds. */ inside: [[-9, -10.6], [-5.5, -10.8], [6, -10.7], [9.5, -10.6], [-13, -1.5], [12.6, -8.4], [-11.2, 11.75], [-5.8, 11.8], [1.8, 11.75], [7.4, 11.8], [11.6, 11.75]] as [number, number][], jump: 2.5, spots: [[-9, -12.4], [-5.5, -12.6], [6, -12.5], [9.5, -12.4], [-14, -1.5], [13.6, -8.4], [-11.2, 11.75], [-5.8, 11.8], [1.8, 11.75], [7.4, 11.8], [11.6, 11.75]] as [number, number][], leaveSec: 2, fadeSec: 1.5, /** The side ones are turned so the eye never sees a flat cut-out more than this far edge on (radians). */ turn: 0.8 },
  boy: 1,
  /** Where everyone starts (the maps thread's run2 people; Rook on the yard's north rim, the gameplay thread's move, 30 Nov). The lantern man is its "weigher". The boy is not one of the game's players: his figure is added by the room (`boy`, above). */
  rook: [0, -4] as const,
  people: [
    { key: "lantern", name: CREW.lantern, at: [-2.6, -1.6], pulls: true },
    { key: "gate", name: CREW.gate, at: [2.4, -1.4], pulls: true },
    { key: "lamp", name: CREW.lamp, at: [2.5, 2], pulls: true },
    { key: "outrider", name: CREW.outrider, at: [0, -2.2] },
    { key: "cook", name: CREW.cook, at: [-0.9, 8] },
  ] as const,
  /** Outrider's lines land on the meter: the first bank and the 15th (gameplay thread's). His line on the 8th, "A week we couldn't get it past warm.", was cut by Ladi on 8 Dec ("Yes drop that line"): the first-fizz line carries it now. */
  outrider: [
    { at: 1, line: D(CREW.outrider, "Oh, that's lovely. Do that again.") },
    { at: 15, line: D(CREW.outrider, "Go on, friend. Finish it.") },
  ],
  /** The lamp hand's own, on the third bank. */
  lampHand: { at: 3, line: D(CREW.lamp, "Is it meant to roar like that? Is that good?") },
  /**
   * The crew's barks, each said because of what just happened (Ladi, 8 Dec: "prompted by you controlling the orbs or scoring
   * when they are talking about your performance rather than just saying it randomly"), never two the same in a row:
   * "Left one's yours" when, past warm, he takes up a light one of them had been bringing; "I've got it. I haven't got it."
   * when a crew light gutters at the rim; "Mind the pot!" when he runs by the cook; "He doesn't even look at them." when his
   * light goes in; "Slower, friend" when two of his go in close together.
   */
  barks: [
    "Left one's yours, friend!", "I've got it. I haven't got it.", "Mind the pot!", "He doesn't even look at them. Did you see that?", "Slower, friend, you'll show us up.",
    // Ladi's nine of 8 Dec ("Here are the ones that are good"; the story thread's V86 to V94). 5 to 9 when the fire is high (past warm), on the timer; 10 to 13 only on their moments.
    "It's lit! I said it never would, and it's lit!",
    "I'm warm! A week in that camp and this is the first I've been warm!",
    "Mind your eyebrows!",
    "It's never been this high! Look at it, look at it!",
    "Lad! Are you seeing this? You stay there!",
    "That was mine! Did anybody see? That one was mine.",
    "Mine went out! It went right in and it went out.",
    "How's he doing that from that far out? I never saw that done.",
    "Take it, take it, it's doing nothing with me.",
  ],
  /**
   * The first time a crew light gutters at the rim uncounted, Outrider says what it means, once (Ladi, 8 Dec, to the gameplay
   * thread: Outrider should say "We can't get it any warmer than this. The rest is on you, friend." or something like that).
   * The words are the rewrite Ladi picked the same day ("Rewrite, one sentence for both", on the story thread's card), which takes in his cut 8th-bank line; it waits `quiet`
   * ticks after any line before it (his own on the 8th bank comes first).
   */
  firstFizz: { on: 1, quiet: 8, line: D(CREW.outrider, "A week, and we never got it warmer than this. The rest is on you, friend.") },
  /** Who says each bark, as voiced (story/part2-demo-voice-list.md and the gameplay thread's batch, 30 Nov: "Slower" is the lantern man's). */
  barkBy: [CREW.gate, CREW.lantern, CREW.cook, CREW.lamp, CREW.lantern, CREW.gate, CREW.gate, CREW.cook, CREW.lamp, CREW.cook, CREW.lamp, CREW.lamp, CREW.lantern, CREW.lantern] as string[],
  /** No bark sooner than `first`, within `gap` ticks of the last, or within `quiet` ticks of another line; `chance` is how often each is said when its moment comes (in RUN2.barks' order); two of his banks within `quick` ticks are "close together"; `potNear` how near the cook he runs (tiles). The three in `idle` are also said on a timer, as all five were before: one when no bark has been said for `every` ticks (Ladi, 8 Dec: "It's too quiet, some of the lines don't have to be event driven", naming "I've got it. I haven't got it", "Mind the pot!" and "Slower, friend"). The build's numbers. */
  bark: { first: 25, gap: 12, quiet: 8, /** Seconds of wait after a bark ends, drawn at random, and how often there is none at all. */ wait: [2, 10] as [number, number], none: 0.2, chance: [0.9, 0.8, 0.9, 0.8, 1, 1, 1, 1, 1, 1, 0.9, 0.9, 0.8, 0.9] as number[], quick: 14, potNear: 1, idle: [1, 2, 4] as number[], /** On the timer only when the fire is high (past warm); the cook's "Lad!" (`lad`) once a run, her figure turned to the boy for `ladLook` ticks. */ high: [5, 6, 7, 8, 9] as number[], lad: 9, ladLook: 8, every: [20, 32] as const },
  /** How it ends (the brief; the cageLit spots): he walks for the cart at 1.3 times his walk, never running; on his second step the lines run from the brazier's rim to the cart's door over `linesSec`; then the bars light; two of the crew take his arms and the picture holds. */
  end: {
    /**
     * 0 (now): no cage. The story thread's yard brief (29 Nov) cut it: the lit brazier is a lure, and what comes next is the
     * offspring. At full the crew stop where they are, the cheer and the work song's last phrase, and it holds `cheerSec`
     * (build: most of the 8.5 s phrase). 1: the old cage ending below, kept behind the switch.
     */
    cage: 0,
    /**
     * 1 (now), with `cage` 0: after the cheer the offspring comes over the west wall, the crew strike its back, Outrider throws
     * Lumi's lantern into the dark, it smashes the west cart going after it, and Solenne walks in while the crew run and hide,
     * all on this board (plan 5 again; engine/run2-scene.ts, its dials at `yard`), and stills yard 15, 17 and 18 show over the
     * map at their moments instead of on the card after. 0: it ends on the cheer as before, and the card keeps its stills.
     */
    scene: 1,
    yard: RUN2_YARD,
    cheerSec: 7,
    stride: 1.3,
    linesAfterSteps: 2,
    linesSec: 1.2,
    lines: { from: [-0.6, 1.38] as const, to: [-3, 6.9] as const, count: 3, spacing: 0.45, colour: "#ffe9a0" },
    /** Where he is held, and the two who take his arms (the cook and the lamp hand: the build's pick), from either side. */
    held: [-2, 5] as const,
    holders: [
      { key: "cook", at: [-3, 5] as const },
      { key: "lamp", at: [-1, 5] as const },
    ],
    /** Seconds the picture holds once both have him, before the next piece. */
    holdSec: 2.5,
  },
};

/**
 * Run 2's board: the brazier yard, an old ruin with nobody living in it, now the camp is its own place (the maps
 * thread's brazier-run.json, 29 Nov, its '#' as solid). The gameplay thread moved the run here on 30 Nov with every
 * RUN2 number and the crew's starts unchanged; '1' is Rook's start on the brazier's north rim.
 */
export const RUN2_ROWS = [
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!.......!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!.......!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!.......!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!.!!!!!!!!!!!!!!!!!",
  "!!!!!!..............!!.........!!!!!!",
  "!!!!!!.!!......!.....!.........!!!!!!",
  "!!!!!!.........................!!!!!!",
  "!!!!!!.........................!!!!!!",
  "!!!!!!!.......................!!!!!!!",
  "!!!!!!!.......................!!!!!!!",
  "!!!!!!!...........1...........!!!!!!!",
  "!!!!!!.........................!!!!!!",
  "!!!!!!.........................!!!!!!",
  "!!!!!!...........BBB...........!!!!!!",
  "!!!!!!...........BBB...........!!!!!!",
  "!!!!!!...........BBB...........!!!!!!",
  "!!!!!!.........................!!!!!!",
  "!!!!!!!.......................!!!!!!!",
  "!!!!!!!.......................!!!!!!!",
  "!!!!!!!.......................!!!!!!!",
  "!!!!!!.........................!!!!!!",
  "!!!!!!........!!!..............!!!!!!",
  "!!!!!!........!!!..............!!!!!!",
  "!!!!!!.!......!!!.......!!..!!.!!!!!!",
  "!!!!!!........!!!..............!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
];

/**
 * Its pieces (brazier-run.json, without its cold brazier, which the game draws): only the ruin, the abandoned wagons in its gaps, the crates and the
 * old cart, its gate standing open (they came in by the border road). No cooking fire, seats, washing line, tarps or
 * lamp posts: the crew bring their own lamps.
 */
export const RUN2_PIECES: readonly { m: string; at: [number, number]; yaw?: number }[] = [
  { m: "yard-walls", at: [0, 0] },
  { m: "yard-wall-stub", at: [-15.8, -13.2], yaw: 25 },
  { m: "yard-wall-stub", at: [-8.5, -13.6], yaw: -10 },
  { m: "yard-wall-stub", at: [8.5, -13.8], yaw: 40 },
  { m: "yard-wall-stub", at: [15.6, -8], yaw: 80 },
  { m: "yard-wall-stub", at: [-15.8, 1], yaw: 95 },
  { m: "yard-wall-stub", at: [15.8, 7], yaw: -75 },
  { m: "yard-wall-stub", at: [-15, 13.4], yaw: 150 },
  { m: "yard-wall-stub", at: [6, 13.4], yaw: 175 },
  { m: "yard-wall-stub", at: [15, 13.2], yaw: -140 },
  { m: "yard-crate", at: [-11, -9], yaw: 20 },
  { m: "yard-barrel", at: [-10, -9], yaw: 0 },
  { m: "yard-crate", at: [11, 9], yaw: -10 },
  { m: "yard-barrel", at: [10, 9], yaw: 0 },
  { m: "yard-crate", at: [-11, 9], yaw: 5 },
  { m: "yard-crate", at: [-3, -9], yaw: 40 },
  { m: "yard-barrel", at: [6, 9], yaw: 0 },
  { m: "yard-crate", at: [7, 9], yaw: 0 },
  { m: "yard-wagon", at: [-13, -5], yaw: 90 },
  { m: "yard-wagon", at: [-13, 4], yaw: 90 },
  { m: "yard-wagon", at: [13, -5], yaw: -90 },
  { m: "yard-wagon", at: [13, 4], yaw: -90 },
  { m: "yard-cage-cart", at: [-3, 8.6], yaw: 180 },
  { m: "yard-gate-open", at: [0, -11] },
  { m: "yard-gate-bar", at: [3.2, -9.4] },
];
/** No lamp posts in the yard (brazier-run.json "light"): the crew's own lamps and the brazier are its light. */
export const RUN2_LIGHTS: readonly { at: [number, number]; h: number; c: string }[] = [];

/**
 * An experiment (Ladi, 8 Dec: "doubling the required wisps to bank for run 2 ... or maybe give it 24"): the run's count of
 * lights, with what hangs off it (the warm half, and the outrider's last word one light from the end). Sixteen is the run's own.
 */
export function run2Lights(n: number) {
  const of = Number.isFinite(n) && n >= 4 ? Math.round(n) : 16;
  RUN2.banks = of;
  RUN2.warm = Math.round(of / 2);
  RUN2.outrider[RUN2.outrider.length - 1]!.at = of - 1;
  return of;
}
