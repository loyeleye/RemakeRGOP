// Heavy lights (Ladi, 5 Dec 2026: "introduce orbs that can only be pulled with strong lights. They would have to look different than
// normal wisps and you would need a teaching moment for them"; "Runs 5 and 6 should all be heavy orbs ideally"). The gameplay thread's
// spec: /mnt/project-files/gameplay/heavy-lights/spec.md. A heavy light lights the ground, banks and feeds the offspring like any other;
// it moves for Rook only while the shard is shown. Covered, a pull on one makes it stir (lean toward him, settle back) and ends.
// Every number here is a first guess, not played by a person.

export const HEAVY = {
  /** The still pool of light under one, in tiles (the look only). */
  glow: 2,
  /** Rings of white sparks turning round one, 0 to 2 (Ladi, 5 Dec: "two sparkle rings that orbit around them like planetary rings"). */
  rings: 2,
  /** Ticks a covered pull makes one stir before it settles. */
  stir: 3,
  /** Rook's thought after his first covered pull fails in run 5 (unvoiced; the story thread's pick, still a draft). The light leans toward his left fist, where her light shows. */
  thought: { who: "Rook", text: "It leaned toward my fist, not the staff.", thought: true, draft: true },
} as const;

/** What a run's view says of its heavy lights: which they are, and the one stirring (ticks left of `of`). */
export interface HeavyView {
  heavy?: number[];
  stir?: { wisp: number; left: number; of: number };
}

/** The one stirring, kept by a room: its light and the tick it settles. */
export interface Stir {
  wisp: number;
  until: number;
}

export function stirView(stir: Stir | null, tick: number): HeavyView["stir"] | undefined {
  return stir && tick < stir.until ? { wisp: stir.wisp, left: stir.until - tick, of: HEAVY.stir } : undefined;
}
