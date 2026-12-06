// Arc 1 Part 2, the second night at the crew's camp, on the camp board (server/night2.ts). Whose it is:
// - The order is Ladi's (1 Dec, 4:29 PM, on the story thread's card): the lamp run with the boy, then back to camp for
//   night 2 (the tune, the talk of "she", the second ask, the gate opens), then the border road and run 2.
// - Where everyone is, is the maps thread's part2-story-spots, plan 3, which Ladi approved (1 Dec: "They do look
//   right"): the lamp hand on the stump with the squeezebox, the boy on the ground beside her, the rest on the seats,
//   Rook's seat now in the ring (the keg on the fire's south side); after the talk Outrider comes round the fire to
//   stand by him for the ask, and the gate is unbarred.
// - What stays a picture is the stills trim (docs/lanternfall/part2-stills-trim.md, the story and gameplay threads'
//   list after Ladi, 30 Nov: "Let the map drive the story and the stills supplement what the map cannot tell"): yard 9
//   (his face as he hears the tune) and yard 10 (his boot keeps time and stops), held over the board while the tune
//   runs. The "she" talk and the ask are speech on the map.
// - Every line is the story thread's or Ladi's DRAFT, as the picture cards had them (client/part2.ts, 1-2e and 1-2c),
//   and keeps its draft mark. The goal's words, the timings and the bar across the gateway are the build's.
//
// Board tiles from the board's middle, as engine/camp.ts.

import { CREW, type CampLine } from "./camp.js";

const D = (who: string, text: string): CampLine => ({ who, text });

export const NIGHT2 = {
  title: "The second night",
  /** His walk here, as the camp walk's (CAMP.slow). */
  pace: 0.85,
  /** He comes in from the lamp run: just inside the gate. */
  rook: [1, 3] as const,
  /** Everyone on the seats round the fire (plan 3). The boy sits on the ground by the lamp hand (the cast's sitting clip). */
  people: [
    { key: "lamp", at: [-6, -1] },
    { key: "boy", at: [-6, 0], act: "sitground" },
    { key: "outrider", at: [-4, -4] },
    { key: "cook", at: [-6, -3] },
    { key: "lantern", at: [-2, -3] },
    { key: "gate", at: [-2, -1] },
  ] as { key: string; at: [number, number]; act?: string }[],
  fire: [-4, -2] as const,
  /** His seat with the crew: the keg, and the tile he stands on at it. Going there starts the rest. */
  seat: { at: [-4, 0] as const, stand: [-4, 1] as const },
  /**
   * The goals' words, and the seconds before the first shows. The first two are the story thread's DRAFTS (1 Dec: everyone
   * stands, so no "seat"; "back" because it is his second night; Outrider is the one asking); the last is the build's.
   */
  goal: { after: 2, seat: "Go back to your place by the fire", ask: "Hear the Outrider out", out: "Go out by the gate" },
  /**
   * A tap on the boy (the story thread's DRAFT, 1 Dec): no sound and no line. He turns to face Rook for this long (s),
   * then turns back to the lamp hand.
   */
  boy: { lookSec: 1 },
  /** The crew's tune rises in over this long as the piece opens (s), and goes out over `out` when the fire goes quiet. */
  tune: { rise: 4, out: 1.5 },
  /** The two pictures (client/part2.ts, HELD2 "night2"): up this long after he is at his seat (s); if the page never says they are over, the room goes on after `most`. */
  pics: { after: 1.5, most: 45 },
  /** The "she" talk, over the fire, a beat after the tune stops (s). Ladi's own three lines (28 Nov, draft); who says each is the build's pick from the story thread's alternates. */
  she: {
    after: 1.2,
    lines: [
      D(CREW.gate, "We need to get a move on before she hunts us down. You remember what she did to the other group that disobeyed her..."),
      D("Rook", "Who's she?"),
      D(CREW.cook, "Trust me, you don't wanna know"),
    ],
  },
  /**
   * The ask: Outrider gets up off his keg (`up`, the open tile beside it), comes round the fire by `via` and stands at
   * `to`, beside Rook. A tap on him there and he asks (story/part2-lines-for-build.md, DRAFT). If Rook is not tapped
   * to him within `wait` seconds he asks anyway.
   */
  ask: {
    after: 1,
    up: [-3, -4] as const,
    via: [-1, -2] as const,
    to: [-3, 1] as const,
    wait: 12,
    lines: [D(CREW.outrider, "A week that's been cold. They come closer every night."), D(CREW.outrider, "One run, friend. You've the hands for it. Then you sleep warm.")],
  },
  /** The gate: barred for the night until the ask is said, then the bar comes off this long after (s). The bar is drawn across the gateway's row. */
  gate: { after: 0.8, row: 5 },
  /** In the gateway, this long (s), and the piece is over (the border road is next). */
  end: { holdSec: 0.6 },
};
