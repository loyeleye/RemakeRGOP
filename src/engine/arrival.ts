// Arc 1 Part 2, the arrival at the wreck city: Fen handed over at his mother's door. The scene and its words are
// Ladi's own draft (4 Dec 2026, by the story thread; docs/lanternfall/part2-city-hub-beats.md on main, "The arrival:
// Ladi's own draft"), played on the city's board with no controls: the three walk up the street to her door where
// the Fixer waits; he greets them; she calls the boy and he runs to her; the blood; Rook's thought; she sends the boy
// in, thanks them and goes in; the Fixer hands Solenne a bag of coin and she leaves for the hub without a word; Rook
// asks, and the Fixer answers. The Fixer's answer is Ladi's word for word: never reworded, split or trimmed.
// The scene of record (4 Dec, 11:44 PM; "Yes that order works for me"): once she has walked off he thanks Rook, Rook
// asks, he answers, and he says who he is. His tag reads "???" from his first line until the end of that last one.
// No voice yet. The hug is two figures standing close (no clip for it). The first wide picture of the city is not
// drawn: its card says what it shows.

import type { XY } from "./city.js";

export const ARRIVAL = {
  on: 1,
  title: "The wreck city",
  /** A beat (ms): a walk's pace. */
  beatMs: 400,
  /** Where each starts on the road in (city tiles), a short way before the Fixer's street. */
  starts: { solenne: [-11, 0] as XY, fen: [-12, 1] as XY, rook: [-14, 0] as XY },
  /** How far from Rook (tiles) she must have walked before she is no longer drawn: past the edge of the picture. */
  out: 14,
  /** The most beats to wait for a walk before going on anyway. */
  most: 70,
  /** Where they stop in the street by her door, and where the Fixer waits (city tiles; her door is CITY_PLACE.doors.fenMother). */
  stops: { solenne: [11, 1] as XY, fen: [10, 2] as XY, rook: [9, 1] as XY, fixer: [13, 0] as XY },
  /** The lines, in order (Ladi's; `thought` is Rook's unvoiced bubble, which leaves open which offspring it was). */
  lines: {
    greet: { who: "The Fixer", text: "Ah, so you made it out." },
    call: { who: "Fen's mother", text: "Fen!" },
    bleeding: { who: "Fen's mother", text: "You're bleeding..." },
    blood: { who: "Fen", text: "That's his blood, mom." },
    thought: { who: "Rook", text: "It must have been from the offspring the other day...", thought: true as const },
    wash: { who: "Fen's mother", text: "Go inside and wash." },
    thanks: { who: "Fen's mother", text: "I can't thank you all enough for bringing him back." },
    /** Ladi's, word for word (4 Dec, 11:41 PM), the ellipsis his. */
    thank: { who: "The Fixer", text: "Ah, I must thank you for your help on this job. Usually jobs that far out, the children we search for don't make it back..." },
    ask: { who: "Rook", text: "You paid her for Fen?" },
    answer: { who: "The Fixer", text: "Not quite. He was a missing child whom his mother asked to find. The neighborhood kids went scavenging in the outskirts and ran into some trouble apparently. They came back without Fen. So his mother called me - and I called Solenne." },
    /** Ladi's, word for word (4 Dec, 11:41 PM): he says who he is. His tag reads "The Fixer" from the end of this line on. */
    name: { who: "The Fixer", text: "...I should say, people around here call me the Fixer. It's a pleasure to make your acquaintance. Let's not talk out here though. Follow me." },
  },
  /** A long line is shown a sentence to a bubble (Ladi, 4 Dec, 11:59 PM: "For the Fixer's big lines. Split them up into smaller bark bubbles"): a line over `over` letters is split, and a piece under `least` letters joins its neighbour. The words are never changed. */
  split: { over: 70, least: 16 },
  /** A line holds `base` seconds and `perChar` more a letter. */
  read: { base: 1.3, perChar: 0.055 },
  /** Seconds: she holds him before she sees the blood; a figure at the door before it is inside; the coin (the bag handed over); her first steps away before Rook asks; the hold after the Fixer's answer. */
  hold: { hug: 2, door: 1.2, coin: 2.6, leave: 2, after: 1.5 },
  /** Tiles on the screen's short side (a phone's is its narrow one). Close: the scene is all at her door now (was 26 and 22, to hold both doors). */
  viewSpan: 16,
  phoneSpan: 14,
};

/** A line as its bubbles: whole if it is short, else a sentence each, in order, every word and mark kept. */
export function bubbles(text: string): string[] {
  const S = ARRIVAL.split;
  if (text.length <= S.over) return [text];
  const out: string[] = [];
  for (const s of text.split(/(?<=[.?!])\s+(?=\S)/)) {
    // A very short sentence rides with the one before it ("Follow me."), or leads into the next ("Not quite.").
    if (out.length && (s.length < S.least || out[out.length - 1]!.length < S.least)) out[out.length - 1] += " " + s;
    else out.push(s);
  }
  return out;
}
