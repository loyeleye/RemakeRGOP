// Part 2, run 8, the lamp line (the wreck city's second night; server/city8.ts plays it, client/city8-dress.ts draws its
// people and its flames). The design is the gameplay thread's part2-runs5-9-gameplay-v3.md with its build brief (1 Dec, on
// its branch); the street is the maps thread's wreck-city.json (engine/city.ts CITY_PLACE.run8). Every number here is a
// placeholder and a dial (?p2=, the debug page, and in every recording). Where the design gives a number it is the
// design's; where it is silent the build's pick is marked "the build's pick".

import { CITY, CITY_PLACE, type CityDials, type XY } from "./city.js";

export const RUN8 = {
  shrine: CITY.shrine,
  title: "The lamp line",
  /** The glass is the night. 260, with the lamp's need 2, relight 2 and burn 200: the gameplay thread's numbers from its bots (1 Dec; the design's 300, 3, 3 and 100 never had six lit at once). */
  glass: 260,
  /**
   * A lamp on the line: a small brazier on a post. `need` lights banked into it and it holds; then it burns `burn`
   * ticks, and over its last `gutter` its flame shrinks and its ring of light pulls in (to `low` of `pool` at the very
   * end); one bank fills it again. Out, it needs `relight` banks (the build's pick: as many as at first). `bank` (the
   * build's pick): a light this near the post goes into it. `enough`: lamps lit when the glass runs out, or the night is
   * lost. `all` (the build's pick, 1): with every lamp lit the run is won at once, at the last lamp; 0, it lasts the glass.
   */
  lamp: { need: 2, burn: 200, gutter: 25, pool: 3.5, low: 0.35, bank: 2.5, relight: 2, enough: 4, all: 1 },
  /** A shop's doorway opens with light in it once its lamp holds (the build's pick; 0: the doors stay shut). */
  door: { pool: 1.5 },
  /** A loose light's own pool. */
  glow: 2.5,
  /** One light at each of the maps thread's 15 spots (fewer: the first `wisps`); a banked one is back at its spot after the pause. */
  wisps: 15,
  respawnPause: 6,
  shard: { pool: 4, reach: 6, open: 1 },
  /** Run 1's warmth marks; a bank into a lamp gives `warmBack` of them back. */
  warmth: 3,
  warmBack: 1,
  /** The nightshades stand in the dark stretches between the lamps and in the alleys, never in light; run 1's hold numbers. */
  shades: { count: 6, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3, reach: 20 },
  /**
   * Thieves. At most `max` on the board. The first of a round walks up `first` ticks after his first pull (the lesson is
   * staged the same way every round, so on a retry the tell can be seen); after it, one comes in every `everyMin` to
   * `everyMax` ticks, by an east alley's far end or (a share `idle` of them) out of one of the two doorways that are not
   * shops. One that comes in by an alley while the shard is open is already after it; any other notices an open shard
   * within `see` tiles (0: from anywhere). Until then it walks as a passer-by does (`people.speed`). The tell: its head
   * turns to his hand, and after `turn` ticks its walk quickens to `speed` tiles a tick, toward him. With the shard
   * covered `lose` ticks it loses interest and walks on to its way out, and does not notice again for `again` ticks.
   * Within `take` tiles of him with the shard open, it takes it. Then it is off at `flee` tiles a tick. All but max,
   * speed and lose are the build's picks.
   */
  thief: { max: 2, speed: 1.2, lose: 3, first: 2, everyMin: 25, everyMax: 45, idle: 0.3, see: 14, turn: 1, again: 60, take: 1.05, flee: 1.6 },
  /**
   * Passers-by (the build's picks): at most `count` at a time, one in every `everyMin` to `everyMax` ticks, walking the
   * street between its ways in at `speed`; a share `idle` of them come out of a doorway that is not a shop, and one
   * that comes out of or goes into a doorway stands idle there `idleMin` to `idleMax` ticks. Anyone but a thief who has an open shard within `glance` tiles looks at his hand for `glanceTicks`,
   * looks away, and does not look again for `glanceAgain`.
   */
  people: { count: 3, everyMin: 8, everyMax: 20, speed: 0.5, idle: 0.3, idleMin: 6, idleMax: 16, glance: 6, glanceTicks: 2, glanceAgain: 12 },
  /**
   * A thief takes the shard: he is knocked `aside` tiles and is down `down` ticks (runs 3 and 4's knockdown). Then, the
   * first time (`thoughtEvery` 1: every time; the build's pick is 0), Rook's thought, up `read` ticks before the game's
   * own retry prompt; the round starts again when it is pressed. A bot's round starts again `auto` ticks after the prompt.
   */
  knock: { aside: 1, down: 3 },
  lesson: { thoughtEvery: 0, read: 8, auto: 3 },
  /** One far bell as a warning, then the bell again and again over the last stretch, only while too few lamps are lit (a repeating sound is the emergency). */
  warn: 60,
  bell: { last: 30, every: 4 },
  closeSec: 2.2,
  sky: 0.32,
  /**
   * The end (ticks; the build's picks). With every lamp lit: he goes to his place by the last lamp, Zohra's door opens,
   * her line (a draft; `line` 0: not shown) comes `lineAt` ticks in, and the picture holds `hold` ticks in all before the
   * page moves on. With the glass run out and enough lit: the picture holds on him `nightHold` ticks.
   * `line` is 0 (the story thread's DRAFT call, 1 Dec): Ladi ruled the line where it sits on the 8e card, which opens next,
   * so the run holds on the lit lamps in silence and the line is heard once. 1 shows it here as well.
   */
  end: { line: 0, lineAt: 4, hold: 14, nightHold: 8 },
};
RUN8 satisfies CityDials;

/**
 * Every word of run 8 a player reads. The story thread owns them: nothing here is the build's.
 * `lesson` is LOCKED (Ladi, 1 Dec, 4:27 AM PT: "I like the story threads version of the retry. Lock it in."): Rook's
 * thought after a thief has the shard, with `retry` as the game's own prompt. `zohra` is a line the design quotes at the
 * end: a DRAFT, shown with the draft mark and never voiced.
 */
export const RUN8_LINES = {
  lesson: { who: "Rook", text: "That was her light. She'll find whoever has it, and then she'll find me." },
  retry: "Try again",
  zohra: { who: "Zohra", text: "You're leaking light all down my street." },
};

/**
 * Part 2's piece 8e, the shuttered lantern (Ladi, 6 Dec: "Can we build out Part 2, 8E?"): played on run 8's own street,
 * every lamp lit, him by the last and Zohra at her door. The lines are the story thread's, word for word (section 6 of
 * part2-after-run4-beats.md; Ladi: "I like this also"), so no draft mark; not voiced yet. The times are the build's:
 * the first line `first` seconds in; a line holds `base` seconds and `perChar` more a letter; after `shutAfter` lines he
 * can't take it for `beat` seconds, then the shard is in the lantern and shut (`shut` seconds, the street a shade
 * darker: the shard's light is gone from his hand); the picture holds `hold` seconds after the last line.
 */
export const LANTERN = {
  title: "The shuttered lantern",
  lines: [
    { who: "Zohra", text: "You're leaking light all down my street." },
    { who: "Zohra", text: "Take this one, it's a second, the hinge sticks." },
    { who: "Rook", text: "What do I owe you?" },
    { who: "Zohra", text: "Keep it shut on my street and we're even." },
  ],
  first: 1.8,
  read: { base: 1.3, perChar: 0.055 },
  shutAfter: 2,
  beat: 2.2,
  shut: 1.6,
  hold: 3,
};

const P8 = CITY_PLACE.run8;
/** A way onto the street for its people: an east alley's far end (two tiles, off the board into the city) or a doorway that is not a shop. */
export interface Run8Port {
  kind: "alley" | "door";
  /** The tiles someone comes in on (city tiles): an alley end's two, or the doorway's own standing tile. */
  at: XY[];
}
/** The maps thread's six `thievesEnter` tiles as three alley ends, then its two `idleDoors`. */
export const RUN8_PORTS: Run8Port[] = [
  ...[0, 2, 4].map((i): Run8Port => ({ kind: "alley", at: [P8.thievesEnter[i]!, P8.thievesEnter[i + 1]!] })),
  ...P8.idleDoors.map((d): Run8Port => ({ kind: "door", at: [d.stand] })),
];

/** A lamp on the line as the page sees it (board tiles). */
export interface Run8Lamp {
  x: number;
  y: number;
  /** Lights in it of how many it needs to hold (unlit), whether it holds, and the ticks it has left to burn of how many. */
  banks: number;
  need: number;
  lit: boolean;
  left: number;
  of: number;
  /** Its ring of light now (tiles; 0 unlit), and whether it is guttering. */
  r: number;
  gutter: boolean;
  /** The tick it was last fed. */
  fed?: number;
}
/** Someone on the street (board tiles, between tiles as they walk). Nothing here says who is a thief but the tell. */
export interface Run8Person {
  id: number;
  x: number;
  y: number;
  /** The way they face when nothing has their eye (radians, atan2(dy, dx) on the board). */
  dir: number;
  /** A shopkeeper in a doorway (they never leave it). */
  keeper?: true;
  /** Their head is turned to his hand: a glance, or a thief's tell. */
  look?: true;
  /** Their walk has quickened toward him: the rest of a thief's tell. */
  quick?: true;
  /** They have the shard. */
  has?: true;
  /** The debug page's see-through only: a thief. */
  thief?: true;
}
/** Run 8's part of the picture (CityView.run8). */
export interface Run8View {
  lamps: Run8Lamp[];
  /** Lamps lit now, how many is enough when the glass runs out, and how many there are. */
  lit: number;
  enough: number;
  people: Run8Person[];
  /** A thief took the shard: on which tick, who, and his knockdown (the fight's shape: from where to where, for how many ticks). */
  taken?: { tick: number; by: number; thrown: { from: { x: number; y: number }; to: { x: number; y: number }; tick: number; ticks: number } };
  /** The game's retry prompt is up (from this tick), with its words. */
  retry?: { at: number; text: string };
  /** The end: when it began, whether every lamp was lit (Zohra at her door, board tiles), and his fist leaking light. */
  end?: { at: number; zohra?: { x: number; y: number }; leak?: true };
  /** Piece 8e, the lantern scene (LANTERN): no clock, no row of lamps, nothing to press. */
  scene?: true;
}
