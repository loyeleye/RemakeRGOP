// Part 3, the town: the streets that join it (the gameplay thread's build brief, town-streets-build-brief.md, 30 and 31 Dec).
// server/town.ts plays it on the lowgrounds city at full size, through the moving window the city walk already uses
// (engine/lowgrounds.ts), with the Arc 2 districts, the tally yard past its front, and everything inside the order's wall shut.
//
// Marks as the brief's: [L] Ladi's own, [S] the story thread's draft, [D] the gameplay thread's draft, [B] the build's pick.
// Every line here is a placeholder for the story thread, shown with the draft mark. Every number is a dial.

import type { BazaarPurse } from "../server/bazaar.js";
import { BAZAAR } from "./bazaar.js";
import { PLACES, type CrossDay, type PlaceId } from "./crossing.js";
import { LOWGROUNDS_DISTRICTS, LOWGROUNDS_FRAME as F, LOWGROUNDS_STOPS, SHUT_RECTS, boardChar, cityChar, shutAt } from "./lowgrounds.js";
import type { StreetDay } from "./street-night.js";

/** The seven places he can step into from the street: the five that can be helped, the Bazaar, and the beacon. */
export type TownPlace = PlaceId | "bazaar" | "beacon";
export const TOWN_PLACES: TownPlace[] = ["pickers", "hunters", "edge", "halls", "fallen", "bazaar", "beacon"];
export type XY = readonly [number, number];

/** A district's rectangle by its name on the maps thread's city (city tiles, corners inclusive). */
const rect = (name: string): [number, number, number, number] => {
  const d = LOWGROUNDS_DISTRICTS.find((q) => q.name === name)!;
  return [d.rect[0]![0], d.rect[0]![1], d.rect[1]![0], d.rect[1]![1]];
};
const inset = ([x0, y0, x1, y1]: [number, number, number, number], n: number): [number, number, number, number] => [x0 + n, y0 + n, x1 - n, y1 - n];

export const TOWN = {
  title: "Part 3: the town (rough)",
  /**
   * His pace [D: "the quick pace of the quiet maps, about 2.5 to 3 tiles a second"]. A tile a beat at 600 / 1.75 ms is 2.9 tiles a
   * second, the road by day's pace.
   */
  pace: 1.75,
  /** Where the sale leaves him [S]: on the Fixer's row, by the Fixer's door. */
  start: [2, -2] as XY,
  /**
   * Each place's threshold on its street [B]: the first open tile of its district on the walk from the Fixer's door (the
   * maps thread's city). The beacon's road starts past the outer lamps north of the edge watch [D: "a short way from the edge
   * watch"]: the city's last street tile on that side.
   */
  thresholds: {
    pickers: [202, 172],
    hunters: [442, -22],
    edge: [272, -110],
    halls: [-380, -2],
    fallen: [-190, -192],
    bazaar: [300, 16],
    beacon: [311, -293],
  } as Record<TownPlace, XY>,
  /** Stepping within this of a threshold takes him through it (tiles); he must be this far off again before it takes him again. */
  stepIn: 1.5,
  stepOff: 4,
  /** Standing this near a threshold puts its place on his map (tiles). */
  see: 8,
  /** The cart's eight stops [S: the map's]: a stop opens once he has come this near it on foot (tiles). A ride is this long a fade (s). */
  stops: LOWGROUNDS_STOPS,
  stopReach: 3,
  fade: 1.2,
  /** The small gate [L: she sells him at the small gate] and its guard; standing within `gateReach` of it asks [D]. */
  gate: [4, -44] as XY,
  guard: [9, -42] as XY,
  gateReach: 2,
  /** Solenne by the gate while she is paid, and how long she is in reach (s) [S]. */
  solenne: [0, -42] as XY,
  paidFor: 5,
  talkReach: 1.6,
  /** The Fixer at his door, and how near Rook stands to be with him (tiles). */
  fixer: [6, -2] as XY,
  near: 2,
  /** The old watchman who points out the beacon [D], by the edge watch's street. */
  watchman: [282, -104] as XY,
  /**
   * Who stands on the Fixer's row for each place helped [L, S], west of his door along the street. From the hunters' yard the
   * leader's wife and two hunters, never the leader [S, after L].
   */
  row: {
    pickers: [{ name: "Fen", at: [-8, -2] }, { name: "Fen's mother", at: [-10, -1] }],
    hunters: [{ name: "The leader's wife", at: [-16, -2] }, { name: "A hunter", at: [-18, -1] }, { name: "A hunter", at: [-20, -1] }],
    edge: [{ name: "A lamp tender", at: [-24, -2] }],
    halls: [{ name: "A hall tender", at: [-28, -2] }],
    fallen: [{ name: "One of the fallen", at: [-32, -2] }],
  } as Record<PlaceId, { name: string; at: XY }[]>,
  /** What the pickers pay when he brings their finds home (engine/pickers.ts: `pay`), into the one purse. */
  pickersPay: 30,
};

/**
 * What is shut by day [S: what he must not see or reach]: the districts kept for Arc 2 past their edge, the tally yard past its
 * street front, and the great gate's mouth. Inside the order's wall is already off the board.
 */
export const SHUT: [number, number, number, number][] = [
  inset(rect("The burnt streets"), 3),
  inset(rect("The drained district"), 3),
  // The tally yard: its street front on the west road stays open (its queue is seen from there), the rest is shut.
  [-344, -168, -198, -68],
  // The great gate's mouth by the tally yard: shut, nothing seen through it.
  [-182, -172, -175, -148],
];
SHUT_RECTS.splice(0, SHUT_RECTS.length, ...SHUT);

/** The covered way from the small gate to the hall's door [L for the route, S: light-tight, no windows]: a led stretch. */
export const COVERED = {
  shrine: "the-covered-way",
  title: "The covered way",
  w: 100,
  h: 7,
  /** The lit doorway behind him, where he starts, and the hall's door at the far end. */
  door: [1, 3] as XY,
  start: [3, 3] as XY,
  end: [97, 3] as XY,
  /** The unit man's hand lamp goes this far ahead of him (tiles), and its glow. */
  ahead: 3,
  lamp: 3.5,
  /** The doorway's light shrinks over this many tiles walked, then it shuts. */
  shrink: 14,
  /** The led walk's beat (ms): about a minute from the doorway to the hall's door [D]. */
  beat: 600,
};
export function coveredRows(): string[] {
  const C = COVERED, rows: string[] = [];
  for (let y = 0; y < C.h; y++) {
    let r = "";
    for (let x = 0; x < C.w; x++) r += y >= 2 && y <= 4 && x >= 1 && x <= C.w - 2 ? "." : "#";
    rows.push(r);
  }
  return rows;
}

/** Everything the town keeps, in one place [D: "Please keep them in one place"]. The night reads `helped` and `beacon`. */
export interface TownState {
  helped: Record<PlaceId, boolean>;
  /** The beacon as he left it: its level and which of its road posts are lit. Null until he has come back from it. */
  beacon: { level: "low" | "steady" | "high"; posts: boolean[] } | null;
  /** Which of the cart's stops are open. */
  stops: boolean[];
  /** The places on his map: stood at, or told of (the Bazaar's voices, the old watchman, the gate's guard). */
  seen: TownPlace[];
  /** His Brass and Lode Fragments, and what the Bazaar remembers (server/bazaar.ts). */
  purse: BazaarPurse;
  /** The guard has said why the gate is shut; the old watchman has pointed out the beacon; he has asked the Fixer about the hunters. */
  told: { guard?: true; watchman?: true; fixer?: true };
  /** Through the small gate: nothing in the town can be reached again. */
  gate: boolean;
}
export const newTown = (): TownState => ({
  helped: { pickers: false, hunters: false, fallen: false, edge: false, halls: false },
  beacon: null,
  stops: TOWN.stops.map(() => false),
  seen: [],
  purse: { brass: BAZAAR.startBrass, fragments: 0, heard: [], wonHard: false, told: false, rounds: 0 },
  told: {},
  gate: false,
});
/** A saved town, read back with anything it lacks filled in (an older save). */
export function readTown(raw: unknown): TownState {
  const t = newTown(), r = (raw ?? {}) as Partial<TownState>;
  return {
    ...t,
    ...r,
    helped: { ...t.helped, ...(r.helped ?? {}) },
    stops: TOWN.stops.map((_, i) => !!r.stops?.[i]),
    seen: Array.isArray(r.seen) ? r.seen.filter((p) => TOWN_PLACES.includes(p)) : [],
    purse: { ...t.purse, ...(r.purse ?? {}) },
    told: { ...(r.told ?? {}) },
    gate: !!r.gate,
  };
}

/** The gate opens with the beacon steady or high [S]. */
export const gateOpen = (s: TownState) => s.beacon?.level === "steady" || s.beacon?.level === "high";
/** How many of the five places he has helped (the Fixer's row's tally). */
export const tally = (s: TownState) => PLACES.filter((p) => s.helped[p]).length;

/** What the town hands the crossing: the places helped, the fire, and the beacon's posts 1 and 2 (the strip's two). */
export function crossDay(s: TownState): CrossDay {
  return { helped: { ...s.helped }, fire: s.beacon?.level === "high" ? "high" : "steady", posts: [!!s.beacon?.posts[0], !!s.beacon?.posts[1]] };
}
/** What the town hands the street fight: the hunters' and the edge watch's doors take people in before it starts. */
export function streetDay(s: TownState, brought: number): StreetDay {
  return { brought, hunters: s.helped.hunters, edge: s.helped.edge };
}

// ---------------------------------------------------------------- the whole city's ground, for the stand-in and the tests

const W = F.size[0], H = F.size[1];
let walkGrid: Uint8Array | null = null;
/** The town's ground over the whole city: 1 where he can walk (a street, a lane, rubble), 0 where he can't (a block, shut). */
export function townGround(): Uint8Array {
  if (walkGrid) return walkGrid;
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const cx = x + F.x0, cy = y + F.y0, c = boardChar(cityChar(cx, cy));
      g[y * W + x] = (c === "." || c === ",") && !shutAt(cx, cy) ? 1 : 0;
    }
  return (walkGrid = g);
}
/**
 * The shortest way on foot between two city tiles, as city tiles (four ways, the board's own steps are eight: the stand-in
 * takes its points from this and lets the board find the walk between them). Null if there is none.
 */
export function cityRoute(from: XY, to: XY): XY[] | null {
  const g = townGround(), at = (x: number, y: number) => x - F.x0 + (y - F.y0) * W;
  const s = at(from[0], from[1]), e = at(to[0], to[1]);
  if (!g[s] || !g[e]) return null;
  const prev = new Int32Array(W * H).fill(-1), q = new Int32Array(W * H);
  let h = 0, t = 0;
  q[t++] = s;
  prev[s] = s;
  while (h < t) {
    const i = q[h++]!;
    if (i === e) break;
    const x = i % W, y = (i / W) | 0;
    for (const j of [x + 1 < W ? i + 1 : -1, x > 0 ? i - 1 : -1, y + 1 < H ? i + W : -1, y > 0 ? i - W : -1]) {
      if (j < 0 || !g[j] || prev[j]! >= 0) continue;
      prev[j] = i;
      q[t++] = j;
    }
  }
  if (prev[e]! < 0) return null;
  const out: XY[] = [];
  for (let i = e; ; i = prev[i]!) {
    out.push([(i % W) + F.x0, ((i / W) | 0) + F.y0]);
    if (i === s) break;
  }
  return out.reverse();
}
