// Arc 1 Part 3, the lowgrounds city: a rough walk at full size, to feel the scale (Ladi, 30 Dec: "Okay looks good to start
// building"). The ground is the maps thread's rough draft 1 (places/part3-city/, packed by tools/lowgrounds-pack.py): 1686 by
// 1018 tiles, x east and y south, the Fixer's door at (2, -3). Bare on purpose: no dressing, lights, cold, quests or fights.
//
// The game can't carry it as one board (a path across it costs about a second, over the beat, and the 3D view's masks would
// pass the browser's limits), so the room plays a window of it, `win` tiles a side, and moves the window when he comes
// within `margin` of its edge: a new window centred on him, snapped to `snap` tiles so the same windows come back.

import { LOWGROUNDS_DISTRICTS, LOWGROUNDS_FRAME, LOWGROUNDS_HUB, LOWGROUNDS_RLE, LOWGROUNDS_SPOTS, LOWGROUNDS_STOPS } from "./lowgrounds-data.js";

export { LOWGROUNDS_DISTRICTS, LOWGROUNDS_FRAME, LOWGROUNDS_SPOTS, LOWGROUNDS_STOPS };

export const LOWGROUNDS = {
  title: "The lowgrounds (rough)",
  /** The window's side and snap, and how near its edge he comes before it moves (board tiles). */
  win: 256,
  snap: 64,
  margin: 56,
  /**
   * His pace against a run's beat: not ruled (the gameplay thread, 30 Dec). 1 is the run's beat (the road to run 5), 1.5 the
   * walking maps' pace Ladi locked on 27 Nov (the pond), 1.75 the road by day. 1.5 is a stand-in. ?p3=pace:1 and the debug menu.
   */
  pace: 1.5,
  paces: [1, 1.5, 1.75] as readonly number[],
  /** Where he starts: by the Fixer's door. */
  start: LOWGROUNDS_HUB as readonly [number, number],
};

const PREFIX = "lowgrounds@";
/** Part 3's town plays the same windows with some of the city shut (engine/town.ts: SHUT). */
const TOWN_PREFIX = "town@";
/** The city's rectangles that are solid in the town's windows (city tiles, corners inclusive). Set by engine/town.ts. */
export const SHUT_RECTS: [number, number, number, number][] = [];
const W = LOWGROUNDS_FRAME.size[0], H = LOWGROUNDS_FRAME.size[1];

/** The city's tiles as char codes, row by row from y0 (decoded the first time they are asked for). */
let grid: Uint8Array | null = null;
function cityGrid(): Uint8Array {
  if (grid) return grid;
  const g = new Uint8Array(W * H);
  let i = 0, n = 0;
  for (let k = 0; k < LOWGROUNDS_RLE.length; k++) {
    const c = LOWGROUNDS_RLE.charCodeAt(k);
    if (c === 10) continue;
    if (c >= 48 && c <= 57) {
      n = n * 10 + (c - 48);
      continue;
    }
    const run = n || 1;
    g.fill(c, i, i + run);
    i += run;
    n = 0;
  }
  if (i !== W * H) throw new Error(`lowgrounds: decoded ${i} tiles, expected ${W * H}`);
  return (grid = g);
}

/** The city's own char at a city tile (' ' off the map). */
export function cityChar(x: number, y: number): string {
  const gx = x - LOWGROUNDS_FRAME.x0, gy = y - LOWGROUNDS_FRAME.y0;
  if (gx < 0 || gy < 0 || gx >= W || gy >= H) return " ";
  return String.fromCharCode(cityGrid()[gy * W + gx]!);
}

/**
 * The city's legend in the story board's: every walkable kind is ground ('.'), lanes and rubble a path (','); houses, hulls,
 * stalls, the old stones, the order's wall and its gates, and the built board's lamps and doors are solid ('#'); the water is
 * water; inside the wall (section 2, not on this board) is open sky.
 */
const BOARD_CHAR: Record<string, string> = { ":": ",", r: ",", "~": "~", "#": " " };
for (const c of "HhsoWGPKLBT@nd") BOARD_CHAR[c] = "#";
export function boardChar(c: string): string {
  return BOARD_CHAR[c] ?? (c === " " ? " " : ".");
}

/** The window's corner (city tiles) that puts (x, y) in its middle, snapped, and kept inside the map. */
export function windowFor(x: number, y: number): { ox: number; oy: number } {
  const L = LOWGROUNDS, F = LOWGROUNDS_FRAME, snap = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, lo + Math.round((v - L.win / 2 - lo) / L.snap) * L.snap));
  return { ox: snap(x, F.x0, F.x1 + 1 - L.win), oy: snap(y, F.y0, F.y1 + 1 - L.win) };
}
export function windowId(ox: number, oy: number, town = false): string {
  return `${town ? TOWN_PREFIX : PREFIX}${ox},${oy}`;
}
export function parseWindowId(id: string): { ox: number; oy: number; town: boolean } | null {
  const town = id.startsWith(TOWN_PREFIX);
  if (!town && !id.startsWith(PREFIX)) return null;
  const [a, b] = id.slice((town ? TOWN_PREFIX : PREFIX).length).split(",").map(Number);
  return Number.isFinite(a) && Number.isFinite(b) ? { ox: a!, oy: b!, town } : null;
}
/** Whether a city tile lies in one of the town's shut rectangles. */
export function shutAt(x: number, y: number): boolean {
  return SHUT_RECTS.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
}
/** The window's rows in the story board's legend (the town's: its shut rectangles solid). */
export function windowRows(ox: number, oy: number, town = false): string[] {
  const n = LOWGROUNDS.win, rows: string[] = [];
  for (let y = 0; y < n; y++) {
    let r = "";
    for (let x = 0; x < n; x++) r += town && shutAt(ox + x, oy + y) ? "#" : boardChar(cityChar(ox + x, oy + y));
    rows.push(r);
  }
  // The board wants a start for each side: the open ground nearest its middle (the room puts him where he belongs).
  const marks = ["1", "2"];
  for (let r = 0; r < n / 2 && marks.length; r++)
    for (let dy = -r; dy <= r && marks.length; dy++)
      for (let dx = -r; dx <= r && marks.length; dx++) {
        const x = n / 2 + dx, y = n / 2 + dy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || rows[y]![x] !== ".") continue;
        rows[y] = rows[y]!.slice(0, x) + marks.shift()! + rows[y]!.slice(x + 1);
      }
  return rows;
}
/** Whether he is within `margin` of an edge of the window that has more city beyond it. */
export function nearEdge(ox: number, oy: number, bx: number, by: number): boolean {
  const L = LOWGROUNDS, F = LOWGROUNDS_FRAME, m = L.margin, n = L.win;
  return (bx < m && ox > F.x0) || (by < m && oy > F.y0) || (bx >= n - m && ox + n <= F.x1) || (by >= n - m && oy + n <= F.y1);
}
/** The district a city tile is in (its rectangle), if any. */
export function districtAt(x: number, y: number): string | null {
  const d = LOWGROUNDS_DISTRICTS.find((q) => x >= q.rect[0]![0] && x <= q.rect[1]![0] && y >= q.rect[0]![1] && y <= q.rect[1]![1]);
  return d?.name ?? null;
}
/** Where the debug menu can jump him: the hub, the map's travel stops (named by their district) and its named places. */
export function jumpList(): { name: string; at: readonly [number, number] }[] {
  const stop = LOWGROUNDS_STOPS.map((s, i) => ({ name: `Stop ${i + 1}: ${districtAt(s[0], s[1]) ?? "the road"}`, at: s }));
  const spots = Object.entries(LOWGROUNDS_SPOTS).map(([name, at]) => ({ name, at }));
  const districts = LOWGROUNDS_DISTRICTS.map((d) => ({ name: d.name, at: d.centre }));
  return [{ name: "The Fixer's door", at: LOWGROUNDS.start }, ...stop, ...districts, ...spots];
}
