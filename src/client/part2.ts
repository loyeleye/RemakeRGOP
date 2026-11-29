// Arc 1, Part 2, played through: the wake to the first kill, with no trip back to the menu
// (Ladi, 27 Nov 10:37 PM: "Let's start building out part 2 up to and including run 4"). The order
// of pieces is the story thread's yard brief (story/part2-yard-brief.md, 29 Nov; Ladi's go-ahead
// 8:37 AM), which replaced the den: the cage, the pricing and the burning are cut. Like Part 1 (client/part1.ts), a piece is a run or a
// card, and a card is either its words (a scene not built yet) or held pictures where the cutscene
// thread has pictures Ladi locked. Captions carry only the lines the story thread marks FINAL
// (story/part2-lines-for-build.md); draft lines stay in the cards' words until Ladi picks them.
// Runs 3 and 4 are the one fight room (server/offspring.ts), which hands 3 to 4 on her flare: two
// pieces, so the saved place moves on to run 4 by itself. His place is kept in this browser.

import type { Held, Piece } from "./part1.js";

const DRAFT = "Draft: not ruled by Ladi yet.";

export const PART2: Piece[] = [
  // Pictures A2 to A5 (locked by Ladi); A1 is the black.
  { id: "0", name: "The wake", kind: "card", scene: "held", card: { heading: "The wake", summary: "Black, the last light of Part 1 going out. Rook on his back in a new net in a rotten wreck, Lumi's dark lantern beside him. \"She sent me the long way.\" He sits up: \"Ground doesn't just go. Not like that.\"", ruled: "Part ruled: the net, the lantern beside him and both thoughts are Ladi's. Pictures A2 to A5 are locked." } },
  // Run 1 (server/run1.ts): the gameplay thread's second design, after Ladi's ruling that light snuffs nightshades; the maps thread's wreck.
  { id: "1", name: "Run 1, the dark run", kind: "run", run1: true },
  // Pictures B1 (v2), B2 (v2), B3, locked by Ladi. Outrider's two lines are draft, so none is shown.
  { id: "1e", name: "The lamps find him", kind: "card", scene: "held", card: { heading: "The lamps find him", summary: "Lamps come through the gap toward his light. Outrider looks up at the net, not at him, then comes down with the grin.", ruled: "Part ruled: that somebody says the rope is new is Ladi's. Outrider's lines are draft and not in yet. The three pictures are locked." } },
  // Pictures C1, C2 and C3, locked by Ladi.
  { id: "1-2a", name: "At the crew's fire", kind: "card", scene: "held", card: { heading: "At the crew's fire", summary: "A bowl pushed at him; the fire with the boy at its edge; Outrider pricing him.", ruled: "Part ruled: the boy in plain sight is Ladi's. Pictures C1 to C3 are locked." } },
  // The camp walk (server/camp.ts): the maps thread's warm camp, the gameplay thread's brief, the story thread's lines (drafts marked).
  { id: "1-2b", name: "The camp walk", kind: "walk", camp: true },
  // Pictures D1 to D4, locked by Ladi. The cook's and the gate man's lines are draft, so not shown; their sounds are in.
  // Not built yet: the first crew run (pushing the lit border along a road; gameplay and maps to size it) and the second night.
  { id: "1-2d", name: "The road and the second night", kind: "card", card: { heading: "The road, and the second night", summary: "The crew push their lit border out toward the brazier yard, lamp by lamp, the boy lighting the next one while Rook pulls in what its light uncovers. That night they play their tune and the boy hums along: a tune Lumi hums at home. Then they speak of a woman who hunts them.", ruled: "Part ruled: the tune, Lumi humming it at home, and the crew's fear of her are Ladi's; the road run is a working idea, not built yet. Lines to come." } },
  { id: "1-2c", name: "The ask", kind: "card", scene: "held", card: { heading: "The ask", summary: "Outrider at the cold brazier asks for one run. The boy is put to bed in the back cart, the gate is barred. Rook looks from the gate to the cart to the brazier.", ruled: "Part ruled: the crew's lines are draft and not in yet; Rook's thought is a draft placeholder for Ladi's (the old one no longer fits). Pictures D1 to D4 are locked." } },
  // Run 2 (server/run2.ts): the gameplay thread's numbers, the maps thread's board, the crew's barks drafts (marked).
  { id: "2", name: "Run 2, the crew's brazier", kind: "run", run2: true },
  // The brief's steps 7 and 8, in words until the cutscene thread has pictures. (The cage lights and the den are cut.)
  { id: "2-3", name: "The offspring comes", kind: "card", card: { heading: "The offspring comes", summary: "The lit brazier was the lure: they were calling an offspring down, and it comes. The crew strike its back and nothing happens. Outrider grabs Lumi's lantern, and it ends up out in the dark of the yard. Then Solenne walks in with it and holds it off, and the crew run and hide and watch.", ruled: "Part ruled: the lure, the lantern ending in the dark, her arriving with it and the crew hiding are Ladi's; the strike on its back is a draft. Pictures to come." } },
  { id: "3", name: "Run 3, keep it off them", kind: "run", fight: 3 },
  { id: "4", name: "Run 4, the first kill", kind: "run", fight: 4 },
  { id: "end", name: "Part 2 continues", kind: "card", card: { heading: "Part 2 continues", summary: "The yard afterwards is the start of the next stretch.", ruled: DRAFT, end: true } },
];

/** The held pictures of Part 2's picture pieces, by piece id (an empty slot is a black frame). */
export const HELD2: Record<string, Held> = {
  "0": {
    tag: "Pictures locked by Ladi",
    fade: 0.8,
    lead: 1.2,
    line: 3,
    gap: 0.6,
    pictures: [
      { slot: "", hold: 1.5 },
      { slot: "part2-a2-v2", hold: 3.5 },
      { slot: "part2-a3-v1", hold: 1.2, lines: [{ who: ["Rook"], text: "She sent me the long way.", quiet: true }] },
      { slot: "part2-a4-v2", hold: 1.2, lines: [{ who: ["Rook"], text: "Ground doesn't just go. Not like that.", quiet: true }] },
      { slot: "part2-a5-v2", hold: 3.5 },
    ],
  },
  "1e": {
    tag: "Pictures locked by Ladi; Outrider's draft lines not in yet",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    pictures: [
      { slot: "part2-b1-v2", hold: 3.5 },
      // B2 v2 (locked 28 Nov, "not their net"). Ladi asked for a redraw, saw it, and kept this one (the cutscene thread, 28 Nov).
      { slot: "part2-b2-v2", hold: 3 },
      { slot: "part2-b3-v1", hold: 3 },
    ],
  },
  "1-2a": {
    tag: "Pictures locked by Ladi",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    pictures: [
      { slot: "part2-c1-v1", hold: 3.5 },
      { slot: "part2-c2-v2", hold: 4 },
      { slot: "part2-c3-v1", hold: 3.5 },
    ],
  },
  "1-2c": {
    tag: "Pictures locked by Ladi; the crew's draft lines not in yet",
    fade: 0.7,
    lead: 0,
    line: 3.2,
    gap: 0.5,
    pictures: [
      { slot: "part2-d1-v1", hold: 3.5 },
      // D2, the cook shutting the boy in the back cart, and D3, the gate barred: the cart's latch and the gate's bar (the build's timings).
      { slot: "part2-d2-v1", hold: 3, sfx: { name: "cart-latch", at: 1.6 } },
      { slot: "part2-d3-v1", hold: 3, sfx: { name: "gate-bar", at: 1.2 } },
      // Ladi's FINAL cart thought no longer fits the new yard; the story thread's DRAFT placeholder until Ladi rules (part2-lines-for-build.md, 29 Nov update).
      { slot: "part2-d4-v1", hold: 1.5, lines: [{ who: ["Rook"], text: "That is a great deal of fire for six people.", quiet: true, draft: true }] },
    ],
  },
};

export const piece2Index = (id: string) => PART2.findIndex((p) => p.id === id);

/** The fight's piece by its run's title (OFFSPRING.run3 and run4), or -1. */
export function piece2OfRun(title: string, run3: string, run4: string, run2?: string, run1?: string): number {
  return title === run3 ? piece2Index("3") : title === run4 ? piece2Index("4") : title === run2 ? piece2Index("2") : title === run1 ? piece2Index("1") : -1;
}

const KEY = "lanternfall.part2";

/** The piece of Part 2 he is on (its index), or -1 if it was never started here. */
export function loadPlace2(): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at?: string } | null;
    return v?.at ? piece2Index(v.at) : -1;
  } catch {
    return -1;
  }
}

export function savePlace2(i: number) {
  try {
    if (i < 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ at: PART2[i]!.id }));
  } catch {
    /* storage blocked: the place lasts this page only */
  }
}
