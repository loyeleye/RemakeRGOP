// Arc 1 Part 3, the town: the pickers' quarter (the gameplay thread's brief, gameplay/part3/pickers-quarter-build-brief.md).
// A rough on one plain board, stand-in looks, no lines (the story thread's, not in yet).
//
// The quarter (lit, no cold) is the board's west end; the wreck field (dark, cold, nightshades as on the road) is the rest.
// Three pickers wait at the quarter's last lamp, at the field's edge. They keep together and only step on lit ground: they
// follow him along any unbroken lit way and stop at its edge. He wakes the field's sleeping lights and pulls them into line,
// and since there are fewer lights than the way needs, he takes the lights up behind them and brings them forward. At each
// find they stop and load. Pull the light from under them and they freeze; relight their ground in time and nothing is lost.
//
// Every number here is a dial and the brief's draft [D] or the build's [B], unless it says Ladi's [L] or the story's [S].

type XY = readonly [number, number];
type Box = readonly [number, number, number, number];

export const PICKERS = {
  shrine: "pickers-quarter",
  title: "The pickers' quarter (rough)",
  /** The board [B]: the quarter, x 0 to `quarter`, then the field to the east (the brief's 30 by 20 and 70 by 40, as one board). */
  w: 100,
  h: 40,
  quarter: 29,
  /** The quarter's floor runs between its houses, y `q0` to `q1`. He comes in from the cart stop at its west end. */
  q0: 10,
  q1: 29,
  start: [3, 20] as XY,
  /** The quarter's last lamp at the field's edge, and its lit circle [D: 5]. */
  lamp: { at: [31, 20] as XY, r: 5 },
  /**
   * The rack lamp, the quarter's second lamp, on the field's far side [D, 31 Dec: the field is crossed, not gone out into and
   * back]. It ends when the three reach it with all three loads.
   */
  rack: { at: [93, 16] as XY, r: 5 },
  /** Fen and his mother, at the lamp [L: Fen stays at the lamp; his mother said no in front of everyone]. Figures only. */
  fen: [28, 18] as XY,
  mother: [27, 19] as XY,
  /** The three pickers, at the lamp, waiting [S: nobody has gone past it since the boy was lost out there]. */
  pickers: [[32, 19], [32, 21], [33, 20]] as XY[],
  /**
   * A woken light lights `r` tiles round it [D, 31 Dec: 4, was 3]; an open lantern wakes one within `wake`. His staff reaches
   * `pullReach` [E], and a push sends a light on down a clear lane [D, 31 Dec: the quick way, for a player who sees it]. A light left `stray` seconds out on
   * its own (its ground joined neither to the lamp nor to where a picker stands, and him not by it) goes back to sleep
   * where it first lay [D: so the field can't be left unfinishable].
   */
  light: { r: 4, wake: 2.5, stray: 20 },
  pullReach: 6,
  /**
   * The pickers [D]: `walk` tiles a tick empty, `laden` carrying; they come with him once he is within `meet` of them at the lamp,
   * and stop `stopAt` from him. A find is theirs to load from `reach`; loading takes `load` s, and the ground under them has to
   * stay lit. Off lit ground they freeze: `freeze` s to relight it, or they go back to the last find they loaded (to the lamp
   * if none), keeping their loads, and a light of `relight` is lit there for them [D, 31 Dec: a mistake costs one stretch].
   */
  people: { walk: 0.8, laden: 0.5, meet: 3, stopAt: 1.2, reach: 2, load: 8, freeze: 6, back: 1.5, gap: 1.6, relight: 4 },
  /** The cold [L: 6 s, the hint at 75%]: off lit ground his warmth goes in `alone` s, faster for each nightshade on him; lit, back in `warm` s. */
  cold: { alone: 6, perShade: 6, warm: 3, hint: 0.75 },
  hint: "The dark is draining your warmth. Stand in light to warm up.",
  /**
   * His lantern: open, a small pool round him that is light (Ladi's lantern rule, 31 Dec: "Real light, and always seen"). It
   * warms him, keeps nightshades off, wakes lights and is lit ground the pickers will step on; and the road's meter fills while
   * it is open (engine/seen.ts). The staff no longer needs it.
   */
  lantern: { pool: 2 },
  /** The field's nightshades, as the road's (the beacon's numbers). */
  shades: { count: 4, near: 7, far: 13, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3, back: 4 },
  /**
   * Out of warmth: this long black, then back on the lit ground where the pickers stand, warm [D, 31 Dec: as the beacon's road
   * puts him back at the last lit post]. The lights stay where they are, and so do the pickers.
   */
  lost: 2,
  /** What they pay him, in Brass [D: the build's suggestion]. The quarter counts as helped. */
  pay: 30,
  endBeat: 3,
};

const P = PICKERS;

/**
 * The three finds, on the way across [D]: north, south, north again, so the way zigzags and is about 90 tiles long. The far
 * one has the lamplighter's pole from his own sky among it [L].
 */
export const PICKER_FINDS: readonly { id: string; at: XY; name: string }[] = [
  { id: "near", at: [46, 8], name: "Wreckage" },
  { id: "mid", at: [62, 32], name: "Wreckage" },
  { id: "far", at: [78, 8], name: "Wreckage, and a lamplighter's pole with its hook" },
];

/** The seven sleeping lights [D: 7], lying in the wreckage off the straight way. */
export const PICKER_LIGHTS: readonly XY[] = [[40, 13], [46, 11], [50, 16], [55, 23], [60, 29], [68, 24], [73, 15]];

/** The wreck field's wreckage [B]: boxes that block straight lines, never shutting a way. */
export const PICKER_WRECKS: readonly Box[] = [
  [38, 17, 40, 22], [44, 26, 49, 28], [49, 4, 51, 9], [55, 16, 58, 18], [58, 22, 60, 27], [64, 12, 66, 19], [66, 30, 72, 32],
  [74, 18, 76, 24], [80, 25, 84, 27], [82, 6, 84, 11], [86, 30, 88, 34], [42, 10, 44, 12], [35, 30, 37, 34], [52, 33, 54, 37], [70, 3, 72, 6], [88, 12, 90, 14],
];

export function pickersRows(): string[] {
  const g: string[][] = Array.from({ length: P.h }, () => Array.from({ length: P.w }, () => "."));
  const put = (x: number, y: number, c: string) => x >= 0 && x < P.w && y >= 0 && y < P.h && (g[y]![x] = c);
  for (let x = 0; x < P.w; x++) put(x, 0, "#"), put(x, P.h - 1, "#");
  for (let y = 0; y < P.h; y++) put(0, y, "#"), put(P.w - 1, y, "#");
  // The quarter: houses hung under the shelf, north and south of its floor, and two racks of things from the field.
  for (let x = 1; x <= P.quarter; x++) {
    for (let y = 1; y < P.q0; y++) put(x, y, "#");
    for (let y = P.q1 + 1; y < P.h - 1; y++) put(x, y, "#");
  }
  for (const [x0, y0, x1, y1] of [[10, 13, 12, 14], [18, 25, 21, 26]] as Box[]) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, "#");
  for (const [x0, y0, x1, y1] of PICKER_WRECKS) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, "#");
  return g.map((r) => r.join(""));
}

export const PICKERS_ROWS = pickersRows();

/** Walkable on the board (inside it and not a house, a rack or wreckage). */
export function pickersOpen(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < P.w && y < P.h && PICKERS_ROWS[y]![x] === ".";
}
