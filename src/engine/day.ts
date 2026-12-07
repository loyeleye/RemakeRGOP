// Arc 1 Part 2, the day passing into dusk at the crew's camp (Ladi, 1 Dec: "you should have a day-night sequence
// after walk one ... because the transition there kind of seems abrupt"). The shape is the story thread's draft
// (docs/lanternfall/part2-day-passage-draft.md on its branch, 1 Dec; Ladi has seen none of it): a short walk on the
// camp's map by daylight, nothing to tap, and the day ends when the player walks Rook to the gate. Then the light
// drops, the lamp hand walks the edge lighting the camp's lamps one by one, the road past the gate stays dark,
// Outrider gives the ask at his shoulder and the boy is at the gate. The place is the camp walk's (engine/camp.ts):
// the same board, pieces and lamps. Every number here is the build's and a dial (?p2=runday.key:value). The one
// line is the story thread's DRAFT, shown with the draft mark and not voiced.
//
// Board tiles as the camp's: x east, y south, from the board's middle.

import { BORDER } from "./border.js";
import { CAMP, CAMP_LIGHTS } from "./camp.js";

/** A line of the day's talk: whose (a CAMP.people key, or "rook"), and whether it is one of Rook's thoughts. */
export interface DayLine {
  by: string;
  text: string;
  thought?: true;
  /** Wording not yet agreed by Ladi: shown with the draft mark. */
  draft?: true;
}
const T = (by: string, text: string, thought?: true): DayLine => ({ by, text, ...(thought ? { thought } : {}) });
/** A line whose wording Ladi has not agreed yet. */
const D = (by: string, text: string): DayLine => ({ by, text, draft: true });

export const DAY = {
  title: "A day at the camp",
  /** His walk, as a share of the home island's: night 1's was 0.85, wary; by day he walks as he does at home (the build's). Read when the piece starts. */
  pace: 1,
  /** Where he starts: his place a little apart, where night 1 left him (the maps thread's "sit-apart"). */
  rook: [-2, 0] as const,
  /**
   * Who is where by day (the draft's table), and what they face. The back cart is the north wagon. The boy is asleep
   * against the west cart, in its awning's shade, hood up (`act`: the cast's sitting clip; there is no lying one). The lamp
   * hand stands by her stump (the stump itself is solid ground, and the crew have no sitting clip).
   */
  people: [
    { key: "cook", at: [-5, -2], looks: [-4, -2] },
    { key: "lamp", at: [-6, 0], looks: [-7.5, 0.7] },
    { key: "gate", at: [2, 4], looks: [0.5, 12] },
    { key: "lantern", at: [4, -6], looks: [6, -7] },
    { key: "outrider", at: [7, -5], looks: [6, -7] },
    { key: "boy", at: [-10, -2], looks: [-8, -2], act: "sit" },
  ] as { key: string; at: [number, number]; looks: [number, number]; act?: string }[],
  /** The long hooked poles the lamp hand mends, lying by her stump (code-drawn): where, and which way they lie (degrees). */
  poles: [
    { at: [-7.4, 0.5], yaw: 20 },
    { at: [-7.6, 1.0], yaw: 8 },
  ] as { at: [number, number]; yaw: number }[],
  /**
   * Talk by day (Ladi, 6 Dec: "you aren't able to interact with any of the crew or Fen. Can we ask the story thread to give them either
   * some stock lines or potentially natural dialogue"): a tap on someone walks Rook beside them and they talk, `first` the first time
   * and `again` after; `once` is said with the first `again` only. The lines are the story thread's second set (docs/lanternfall/part2-day-passage-draft.md), approved by Ladi
   * (6 Dec: "The lines all look good. we can voice them and add them to the build"), so they carry no draft mark. Their takes are the gameplay thread's (6 Dec, drafts nobody has heard); his thoughts are silent as always. The boy stays asleep. A line holds `lineSec` and `perChar` more a letter.
   */
  talk: {
    lineSec: 1.3,
    perChar: 0.05,
    /** After a voiced line's take, this long before the next line (seconds; the build's). */
    breath: 0.4,
    who: {
      cook: {
        first: [T("cook", "Sit. It's the same pot as last night and there's plenty."), T("rook", "Where are the boy's people?"), T("cook", "He's not said. He came in out of the dark one night and sat down by the pot, so he gets fed. Same as you. Sit.")],
        again: [T("cook", "Sit and eat.")],
      },
      lamp: {
        first: [T("lamp", "Is there dark up there? Proper dark, like this?"), D("rook", "Every night. I lit the lamps against it, that was my work. Yours is deeper, from the one night I've had of it."), D("lamp", "A lamp man! And here's me asking a lamp man about the dark."), D("rook", "Who here knows the way back up?"), D("lamp", "The lift? Outrider. He's the only one of us has seen it, the rest never... ask him.")],
        again: [T("lamp", "Mind the hooks, I've only now put an edge on them.")],
        once: [T("rook", "Too heavy for lamp work.", true)],
      },
      gate: {
        first: [T("rook", "Where does that road go?"), T("gate", "The yard. Old walls. There's posts the whole way, if anybody'd light them.")],
        again: [T("gate", "Fine by day as far as the first post. After that, I'd not.")],
      },
      lantern: {
        first: [T("lantern", "What's this off, do you know? A year I've had it and nobody can tell me."), T("rook", "It's a shutter catch. Off a lamp."), T("lantern", "A shutter catch. A year, and it's a shutter catch.")],
        again: [T("lantern", "A shutter catch. I'd never have got that.")],
      },
      // Nobody has named the lift to him by day until the lamp hand does (Ladi, 6 Dec: "Rook asking about the lift on day 1 when it's not
      // 100% that anyone has talked about a lift to him yet is wrong"), so until her first talk a tap on Outrider gives his repeat only.
      // The two changed exchanges are the story thread's DRAFT wording, not yet agreed, and have no takes.
      outrider: {
        after: "lamp",
        first: [
          D("rook", "How far is the lift?"),
          D("outrider", "Three nights, friend, to the big town, and not a lamp on the road. Can a man walk that alone with no light in him? He cannot, and I'd be a poor host to let you try. Stay till you've your legs under you, and we'll see you onto it ourselves."),
        ],
        again: [T("outrider", "Are you short of anything, friend? You are not, you've only to ask.")],
      },
      boy: {
        first: [T("rook", "He sleeps sound, with all of them walking past.", true)],
        again: [],
      },
    } as Record<string, { first: DayLine[]; again: DayLine[]; once?: DayLine[]; after?: string }>,
  },
  /** Where to go shows after this many seconds. Its words are a build PLACEHOLDER, for the story thread to rule. */
  goal: { seconds: 8, text: "Walk to the gate when you are ready" },
  /** The gate: its mouth, how near he comes before Outrider leaves the cart for it, and how near starts the dusk (tiles). */
  gate: { x: 0.5, y: 4.5, near: 4, reach: 1.6 },
  /** Outrider waits here, just inside the gate, until the light has dropped. */
  post: [1, 3] as const,
  /** The dusk: the sun goes down over this many seconds (long shadows at the half, then dusk); from there the night deepens as the lamps are lit, no faster than `deepen` of the way a second. */
  dusk: { sec: 7, deepen: 0.08 },
  /**
   * The lamp hand's round: she sets off this many ticks into the dusk and walks these spots in turn, ending in the
   * gate's mouth so the border closes there; a lamp within `reach` tiles of her (her hooked pole's length) lights, no
   * two nearer together than `gap` ticks. The cooking fire burns all day. Left over at the end of the round, a lamp
   * lights anyway.
   */
  lamps: {
    start: 5,
    reach: 3.4,
    gap: 2,
    route: [[-9, 2], [-10, -6], [0, -6], [10, -6], [10, 1], [0, 4]] as [number, number][],
  },
  /** While she goes round, the eye draws back to take in the camp inside its walls and the road's first stretch past the gate: its middle from the board's (tiles), and how much ground across and down (the build's). */
  eye: { x: 0, y: 0.5, w: 28, h: 23 },
  /** The last lamp lit, the eye comes in again and goes a little down the road, to the gate, the light's edge on the road and the dark past it: where it looks, from the board's middle (the build's). */
  road: { x: 0.5, y: 8 },
  /** Outrider's ask: said at Rook's shoulder once this few lamps are left to light (she is coming back to the gate), and not before this many seconds into the dusk. */
  askAfter: 6,
  askLeft: 5,
  /** The ask itself: the border run's gate line (the story thread's DRAFT), said here when this piece comes before it. */
  ask: BORDER.lines.gate,
  /**
   * Nightshades gather as the dusk falls (the story thread, 1 Dec): in the dark just past the lit border and on the
   * road beyond the gate, at the light's edge, never across it and none inside the camp. They stand on the camp
   * walk's spots (CAMP.shades, the maps thread's, where each lamp's light stops). They are black, seen against lit
   * ground, so each comes `after` seconds after the lamp nearest it is lit, no two within `gap` seconds: the road's
   * three come last, as the border closes at the gate (the build's).
   */
  shades: { after: 1.2, gap: 0.8 },
  /** The boy gets up this many ticks into the dusk and goes to stand here, by the gate, hood up. */
  boy: { wakes: 4, gate: [-2, 3] as const },
  /** After the ask is read, the lamps are lit and the boy is there, this long and the piece ends (s). At most `most` seconds of dusk in all. */
  end: { holdSec: 2.5, most: 60 },
};

/** The lamps she lights (CAMP_LIGHTS without the cooking fire), by their place in CAMP_LIGHTS. */
export const DAY_LAMPS: number[] = CAMP_LIGHTS.map((l, i) => (l.fire ? -1 : i)).filter((i) => i >= 0);

/** For each of the camp's nightshade spots (CAMP.shades), the lamp nearest it (its place in CAMP_LIGHTS). */
export const DAY_SHADE_LAMP: number[] = CAMP.shades.map(([x, y]) => DAY_LAMPS.reduce((a, i) => (Math.hypot(CAMP_LIGHTS[i]!.at[0] - x, CAMP_LIGHTS[i]!.at[1] - y) < Math.hypot(CAMP_LIGHTS[a]!.at[0] - x, CAMP_LIGHTS[a]!.at[1] - y) ? i : a), DAY_LAMPS[0]!));
