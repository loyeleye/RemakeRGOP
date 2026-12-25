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

import { CAMP, CAMP_LIGHTS, CREW, F, R, type CampLine } from "./camp.js";

/** A line of the day's talk: whose (a CAMP.people key, or "rook"), and whether it is one of Rook's thoughts. */
export interface DayLine {
  by: string;
  text: string;
  thought?: true;
  /** Wording not yet agreed by Ladi: shown with the draft mark. */
  draft?: true;
  /** She means the poles at her stump: she turns to them as she says it, and they show up (client: the poles' glint). */
  poles?: true;
  /** A hold before it is said, past the usual breath (seconds): he is heard taking in what was just said. */
  hold?: number;
  /** Said once Rook has walked to the nearest ring lamp and set it right (DAY.fix). */
  lamp?: true;
}
const T = (by: string, text: string, thought?: true): DayLine => ({ by, text, ...(thought ? { thought } : {}) });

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
    { key: "gate", at: [2, 4], looks: [0.5, 12], from: [-5, -3] },
    { key: "lantern", at: [4, -6], looks: [6, -7] },
    { key: "outrider", at: [7, -5], looks: [6, -7], from: [-3, -1] },
    { key: "boy", at: [-10, -2], looks: [-8, -2], act: "sitground" },
  ] as { key: string; at: [number, number]; looks: [number, number]; act?: string; /** Where they stand for the morning's talk at the pot, before going to their place. */ from?: [number, number] }[],
  /**
   * The morning's talk at the pot (the set of 7 Dec, V28 to V32; Ladi, 7 Dec: it plays as Rook comes to the pot, before the free taps,
   * and is gone from the second night): the gate one to the cook, overheard, Rook's two questions, and Outrider smoothing it over. The
   * gate one and Outrider stand by the pot for it (`from` above) and go to their places when it has been said; Rook stays for it.
   * The first three are Ladi's own words. It starts `after` ticks in.
   */
  opening: {
    // Long enough that, coming up out of the black after night 1, the first line starts as the picture does.
    after: 9,
    lines: [
      T("gate", "We need to get a move on before she hunts us down. You remember what she did to the other group that disobeyed her..."),
      T("rook", "Who's she?"),
      T("cook", "Trust me, you don't wanna know"),
      T("rook", "If she's coming here, I need to know."),
      T("outrider", "Somebody we'd sooner not meet again, friend, that's all she is. Don't you worry about it. We'll be gone before she comes round."),
    ] as DayLine[],
  },
  /**
   * The lamp hand's lamps (the set's V40 and V41): on "Let me take a look..." Rook walks to the ring lamp nearest her and turns to it. By day
   * the camp's lamps are out in the build, so what shows is that one lamp lit and burning steady from then on, `sec` after he reaches it; then his line. No hand is shown.
   */
  fix: { sec: 1.2 },
  /** The long hooked poles the lamp hand mends, lying by her stump (code-drawn): where, and which way they lie (degrees). */
  poles: [
    { at: [-7.4, 0.5], yaw: 20 },
    { at: [-7.6, 1.0], yaw: 8 },
  ] as { at: [number, number]; yaw: number }[],
  /**
   * Talk by day (Ladi, 6 Dec: "you aren't able to interact with any of the crew or Fen. Can we ask the story thread to give them either
   * some stock lines or potentially natural dialogue"): a tap on someone walks Rook beside them and they talk, `first` the first time
   * and `again` after; `once` is said with the first `again` only. The lines are the story thread's set of 7 Dec (story/part2-crew-final-set.md, section 3), agreed by Ladi, so they carry no draft mark. A line is heard where it has a take with the same words; his thoughts are silent as always. The boy stays asleep. A line holds `lineSec` and `perChar` more a letter.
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
        first: [
          T("lamp", "Is there dark up there? Proper dark, like this?"),
          T("rook", "There is, every night. Lighting the lamps against it was my work."),
          T("lamp", "A lamplighter. Good, then you can do mine tonight. Half of them are out by midnight and I'm sick of getting the blame."),
          // Ladi's words, dots kept.
          T("rook", "Let me take a look..."),
          { ...T("rook", "You're trimming them too long. That one will last till morning now."), lamp: true },
        ],
        again: [{ ...T("lamp", "Don't touch the hooks. I've only just put an edge on them, and they've got to be right."), poles: true }],
        once: [T("rook", "Too heavy for lamp work.", true)],
      },
      gate: {
        first: [T("rook", "None of the posts down that road are lit."), T("gate", "Down to the old yard. I've been down it once by day. I wouldn't go twice, and I wouldn't go at all by night, not if you paid me.")],
        again: [T("gate", "You'd be all right as far as the first post. Past that, don't expect me to come and fetch you.")],
      },
      lantern: {
        first: [T("lantern", "You'd know this. What's it off? I've had it a year and nobody here can tell me."), T("rook", "That's the shutter catch off a lamp."), T("lantern", "A shutter catch. Well, it's no use to me then. You want it?")],
        again: [T("lantern", "It's yours if you want it. I've no lamp it fits.")],
      },
      // He learned on the first night that the lift is in the big town (the lift still's lines), so this waits on nobody.
      outrider: {
        first: [
          T("rook", "How far is the big town?"),
          T("outrider", "Three nights, friend, and it's a bad road. There isn't a lamp on it. But me and the others are going that way ourselves as soon as we're done here, and I was thinking you might as well walk with us."),
          // The story thread's draft dial (8 Dec), for Ladi's ear: he takes in "three nights" before he answers, so the line is sober, not keen.
          { ...T("rook", "Yes. Thank you. What's the work?"), hold: 0.8 },
          T("outrider", "Salvage, friend, same as ever. There's good iron under those old walls. The trouble is we can't see to get it out. A week we've been at that road and we've got nothing lit."),
          T("rook", "Every night I'm here, my girl is on her own."),
          T("outrider", "I know it, friend. But she'll have neighbours, won't she, and neighbours feed a child. I'd bet on it. You'll be telling her all about this before long."),
        ],
        again: [T("outrider", "You need anything, friend, you say so. We haven't got much, but you say so.")],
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
  /**
   * The dawn the day opens on (the story thread's, 7 Dec; Ladi the same day: "add all of those recommendations"): the grey light
   * comes up over `sec` seconds; the one ring lamp still burning (the nearest to his place) goes out at `lampOut`; and the
   * nightshades at the light's edge (the `shades` nearest him) thin away from `thinAfter`, over `thinSec`. The cook has said
   * they stand there till morning, so here they are seen to go with the dark: which is why their going at night, in the yard,
   * reads as wrong. The numbers are the build's, set so that it is seen as the black lifts after night 1.
   */
  dawn: { sec: 14, lampOut: 7.5, shades: 7, thinAfter: 6, thinSec: 4.5, /** The eye stands back for it, so the light's edge past the walls is in view, and comes in to him after: its middle from the board's, and the ground across and down (tiles). */ eye: { x: 0, y: 0, w: 36, h: 29 } },
  /**
   * The afternoon going by (Ladi, 7 Dec: the change to dusk was "too abrupt", "a tint change with the same people standing in the
   * same location"; and, the same day: "Do time passing without having the people speed up", with something behind them that can,
   * "parallax like clouds"). When he comes to the gate he stands for `sec` seconds: the eye draws back over the camp, the cloud's
   * shadows race across the ground and slow (no rays: the sun is a silver one above the cloud, look C), and the
   * grey light goes down under them. Nobody is sped up. As the dusk starts the crew walk, at their own pace, to where the
   * evening has them (`ends`, from the board's middle). The places and numbers are the build's.
   */
  lapse: {
    sec: 3.6,
    ends: { cook: [-5, -2], gate: [2, 4], lantern: [-5, -3], lamp: [-6, 0], outrider: [1, 3] } as Record<string, [number, number]>,
    /** The cloud's shadows on the ground: how dark at most, how fast they cross at first (tiles a second) and at the end, and how long they take to go once the dusk has started (s). */
    cloud: { dark: 0.55, fast: 30, slow: 1.2, goSec: 5 },
    /** The grey light goes down in uneven steps as the cloud thickens (the gameplay thread): how far down it is at each step's end, the steps of equal length. */
    steps: [0.1, 0.3, 0.42, 0.7, 0.84, 1],
  },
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
  /** The ask itself (the set's V57 to V59): Outrider's two bubbles and Rook's answer, one after the other. */
  ask: [
    F(CREW.outrider, "I'll be honest with you, friend, we're no good with lamps. You've seen them. Our lad can get a post started but he can't make it stay, and the rest of us can't do any better."),
    F(CREW.outrider, "I was thinking, if you went down the road with him tonight, we'd all be a day closer to leaving."),
    R("If it gets us there a day sooner, show me the first post."),
  ] as CampLine[],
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
