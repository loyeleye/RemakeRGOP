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
// - The lines are the story thread's set of 7 Dec (story/part2-crew-final-set.md, section 6), agreed by Ladi, so none has
//   the draft mark: the tune and what Rook asks about it, Outrider's ask in four lines, and the choice to shake on it
//   or not yet (Ladi, 7 Dec: "there should be an option to decline"). The talk of "she" is the morning's now
//   (engine/day.ts). The goals' words, the timings and the bar across the gateway are the build's.
//
// Board tiles from the board's middle, as engine/camp.ts.

import { CREW, F, R, type CampLine } from "./camp.js";

export const NIGHT2 = {
  title: "The second night",
  /** His walk here, as the camp walk's (CAMP.slow). */
  pace: 0.85,
  /** He comes in from the lamp run: just inside the gate. */
  rook: [1, 3] as const,
  /** Everyone on the seats round the fire (plan 3). The boy sits on the ground by the lamp hand (the cast's sitting clip). */
  people: [
    { key: "lamp", at: [-6, -1] },
    // In the gap beside Rook's place (the set, 7 Dec), hood up.
    { key: "boy", at: [-5, 0], act: "sitground" },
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
  goal: { after: 2, seat: "Go back to your place by the fire", ask: "Hear the Outrider out", out: "Go out by the gate", /** After a "Not yet." (the story thread's words; Ladi, 8 Dec, in the project chat: "I think when you're ready is fine"). */ later: "Give the Outrider your answer when you are ready." },
  /**
   * A tap on the boy (the story thread's DRAFT, 1 Dec): no sound and no line. He turns to face Rook for this long (s),
   * then turns back to the lamp hand.
   */
  boy: { lookSec: 1 },
  /** The crew's tune rises in over this long as the piece opens (s), and goes out over `out` when the fire goes quiet. */
  tune: { rise: 4, out: 1.5 },
  /** The two pictures (client/part2.ts, HELD2 "night2"): up this long after he is at his seat (s); if the page never says they are over, the room goes on after `most`. */
  pics: { after: 1.5, most: 45 },
  /** The tune stops, and a beat later (s) he asks her about it (V66 to V68). */
  she: {
    after: 1.2,
    lines: [R("Where did you learn that?"), F(CREW.lamp, "That old thing? Everybody knows it down here. My gran taught me. Why? Do you like it?"), R("My daughter hums that in the mornings.")] as CampLine[],
  },
  /**
   * The ask: after a pause with no bubbles (`after` s) Outrider gets up off his keg (`up`, the open tile beside it), comes round the
   * fire by `via` and stands at `to`, beside Rook, and asks (V69 to V72). Then the choice, which waits for the player: nothing answers for them.
   */
  ask: {
    after: 2.5,
    up: [-3, -4] as const,
    via: [-1, -2] as const,
    to: [-3, 1] as const,
    lines: [
      F(CREW.outrider, "There's one more thing, friend, and I've been trying to think how to ask it. There's a big fire down in that yard. We never once got it past warm."),
      F(CREW.outrider, "If you'd light it for us tonight, that's our work done, and we all leave for the big town at first light, you and the lad with us."),
      R("At first light, whether the work's done or not."),
      F(CREW.outrider, "First light. Here's my hand on it, friend."),
    ] as CampLine[],
    /** The two buttons ("Shake on it" is Ladi's words). */
    choice: { text: "", choices: ["Shake on it"], no: "Not yet." },
    /** On "Not yet.": his line, and Rook is back in the walkable camp (everyone has their second-tap lines of the first night, and the gateway its thought). A tap on him then: `again` (Ladi's words) and the buttons again. No limit, and nothing punishes it. */
    declined: F(CREW.outrider, "Then we're all here another night, friend. There's no harm in it. My hand's still good when you want it."),
    again: F(CREW.outrider, "We move out first light. Not a second later, friend."),
    /**
     * After "Not yet.", a tap on one of the others: one line each that knows he has just said no (Ladi, 8 Dec: "The dialogue from the crew if
     * you say 'Not yet' is plain and doesn't match"). The story thread's lines of 8 Dec (its set file part A: V81 to V84 and T14), accepted by Ladi
     * that day in the project chat ("Mark all the part 2 drafts as accepted"); no takes yet, so silent bubbles. The boy says nothing: he turns to Rook, and Rook's thought shows.
     */
    afterNo: {
      cook: { who: CREW.cook, text: "Think on it, then. He'll keep till you've eaten. There's still some in the pot.", final: true },
      lamp: { who: CREW.lamp, text: "Not yet? I'd have shaken before he'd finished asking. One fire and we're on the road to the big town, and I've not seen a shop in a month.", final: true },
      gate: { who: CREW.gate, text: "I've barred that gate two nights now with that fire cold. I'd as soon not bar it a third.", final: true },
      lantern: { who: CREW.lantern, text: "It's a fire and you light fires. I don't see what there is to think over.", final: true },
      boy: { who: "Rook", text: "He heard all of it. He hasn't moved.", final: true },
    } as Record<string, CampLine>,
    /** On "Shake on it": Rook, and then the bar comes off. */
    yes: R("Then I'll light it."),
  },
  /** The gate: barred for the night until the ask is said, then the bar comes off this long after (s). The bar is drawn across the gateway's row. */
  gate: { after: 0.8, row: 5 },
  /** In the gateway, this long (s), and the piece is over (the border road is next). */
  end: { holdSec: 0.6 },
};
