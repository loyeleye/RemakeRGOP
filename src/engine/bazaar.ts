// Arc 1 Part 3, the town: the Bazaar (the gameplay thread's brief, gameplay/part3/bazaar-build-brief.md). A rough on a plain
// board, stand-in looks. The rest between the other places: no puzzle, nothing that can be failed, no cold.
//
// A covered market street, lit, crowded, stalls down both sides and a cart stop at the west end [D]. In it:
// - The stall game: a real round of the multiplayer game against the stall-keeper (the easy bot), for a stake in Brass [D]; his
//   partner plays as the hard bot, and the first win against her pays one Lode Fragment, once [D]. Fen is beside it with the
//   other street children, and explains the rules to Rook, sincerely and wrongly, before the first round [L]. Light is rationed
//   and the game burns it, which is why it costs Brass, with no line for it [S].
// - Five voices in the crowd, each pointing at one of the other places; each is marked on the map once heard [D]. The lines are
//   the story thread's (through its line check): placeholders here say only what each is about [S].
// - A stall that sells: what it sells is the progression thread's, so it is shut in the rough.
// Brass is Ladi's name for the story's coin, and Lode Fragments the uncommon one [L]. The rough keeps its own purse on the device
// until the inventory holds Brass.
//
// Every number here is a dial and the build's draft [B] unless it says [L] Ladi's, [D] the brief's or [S] the story thread's.

type XY = readonly [number, number];
type Box = readonly [number, number, number, number];

export type BazaarPlace = "pickers" | "hunters" | "edge" | "halls" | "fallen";

export const BAZAAR = {
  shrine: "the-bazaar",
  title: "The Bazaar (rough)",
  /** A covered market street, about 50 by 20 [D]. Lit all through, no cold [D]. */
  w: 50,
  h: 20,
  /** Where Rook comes in: off the cart at the west end [D]. */
  start: [4, 10] as XY,
  cart: [2, 10] as XY,
  /** The hanging lamps down the middle of the street (for the look: the whole street is lit). */
  lamps: [[8, 10], [16, 10], [24, 10], [32, 10], [40, 10], [47, 10]] as XY[],
  lampGlow: 7,
  /** The stalls, solid, down both sides [D]: boxes of tiles. */
  stalls: [
    [4, 1, 8, 3], [11, 1, 15, 3], [18, 1, 22, 3], [26, 1, 30, 3], [34, 1, 38, 3], [41, 1, 46, 3],
    [4, 16, 8, 18], [11, 16, 15, 18], [18, 16, 23, 18], [27, 16, 31, 18], [35, 16, 39, 18], [42, 16, 46, 18],
  ] as Box[],
  /**
   * The stall game [D], at the south side's third stall. The stall-keeper stands behind its counter and plays as the easy bot; his
   * partner as the hard bot. Stepping on a mat in front of the counter asks for a round against that one: `stake` Brass to play,
   * `pays` Brass back on a win (the stake with it). With no Brass at all the keeper stakes him one, so nothing here can be failed
   * [B]. The first win against the partner pays one Lode Fragment, once [D]. A round is the multiplayer game's shortest timed one,
   * on its first shrine, Rook alone against the one bot [B].
   */
  game: {
    keeper: [19, 15] as XY,
    partner: [22, 15] as XY,
    mats: { easy: [19, 13] as XY, hard: [22, 13] as XY },
    easy: { stake: 1, pays: 3, name: "The stall-keeper" },
    hard: { stake: 2, pays: 5, name: "His partner" },
    seconds: 60,
    /** Fen and the other street children, beside the stall [L]. He tells the rules (wrongly) when Rook first comes within `tell`. */
    fen: [25, 14] as XY,
    children: [[26, 13], [26, 15]] as XY[],
    tell: 4,
  },
  /** A stall that sells, at the north side's fourth stall: shut in the rough (what it sells is the progression thread's). */
  shop: { at: [28, 5] as XY, keeper: [28, 4] as XY },
  /**
   * Five voices [D], one for each of the other places, each heard once when Rook comes within `hear` of them. `about` is what the
   * story thread's line will say [S drafts]; `where` is how the map marks the place once it is heard [B].
   */
  hear: 2.5,
  voices: [
    { place: "pickers", who: "A stallholder", at: [10, 5], about: "short of stock: nobody has gone past the last lamp since a boy was lost out there", where: "the pickers' quarter, under the fallen island's shelf" },
    { place: "hunters", who: "A man at a bench", at: [33, 14], about: "the yard by the house still drills every morning, with nothing left to hunt", where: "the hunters' yard, by the house" },
    { place: "edge", who: "A drinker", at: [40, 5], about: "the watch shuttered his street's lamp for burning a finger too high", where: "the edge watch, along the low city's edge" },
    { place: "halls", who: "A woman with a basket", at: [16, 14], about: "greens are dear, because a hall burned a ration and got six beds for it", where: "the growing halls" },
    { place: "fallen", who: "Someone by the cart stop", at: [6, 13], about: "points at the wreck standing on end: another walked in from the wreck lands, and they'll take him, they take anyone", where: "the wreck standing on end" },
  ] as { place: BazaarPlace; who: string; at: XY; about: string; where: string }[],
  /** The rest of the crowd: people standing about, for the look [D: crowded]. */
  crowd: [[12, 8], [14, 11], [20, 7], [23, 11], [29, 8], [31, 12], [36, 9], [38, 12], [43, 8], [45, 12], [9, 12], [27, 6]] as XY[],
  /** What the rough's purse starts with, until the inventory holds Brass [B]. */
  startBrass: 5,
  /** How long a result is shown at the stall before he can step on a mat again. */
  backBeat: 1.5,
};

const B = BAZAAR;

export function bazaarRows(): string[] {
  const g: string[][] = Array.from({ length: B.h }, () => Array.from({ length: B.w }, () => "."));
  const put = (x: number, y: number, c: string) => x >= 0 && x < B.w && y >= 0 && y < B.h && (g[y]![x] = c);
  for (let x = 0; x < B.w; x++) put(x, 0, "#"), put(x, B.h - 1, "#");
  for (let y = 0; y < B.h; y++) put(0, y, "#"), put(B.w - 1, y, "#");
  for (const [x0, y0, x1, y1] of B.stalls) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, "Y");
  return g.map((r) => r.join(""));
}

export const BAZAAR_ROWS = bazaarRows();

/** Walkable in the street (inside its walls and not a stall). */
export function bazaarOpen(x: number, y: number): boolean {
  const tx = Math.round(x), ty = Math.round(y);
  return tx >= 0 && ty >= 0 && tx < B.w && ty < B.h && BAZAAR_ROWS[ty]![tx] === ".";
}
