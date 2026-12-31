// A stand-in player for Part 3's town (server/town.ts): it walks the shortest way on foot between city tiles (engine/town.ts:
// cityRoute), aiming the board at a point a little way along it, and rides the cart when the plan says so.
import { TOWN, cityRoute, type XY } from "../src/engine/town.js";
import { TownRoom } from "../src/server/town.js";

export const stillClock = { every: () => () => {} };

/** A town room on a clock the test drives, with its say lines collected. */
export function townRoom(setup?: (r: TownRoom) => void) {
  const r = new TownRoom(stillClock, () => 7);
  setup?.(r);
  const lines: string[] = [];
  r.connect((m) => m.t === "say" && lines.push(...m.lines.map((l) => l.text))).message(JSON.stringify({ t: "hello" }));
  return { r, lines };
}

/** Walks him to a city tile on foot. Returns the ticks it took, or -1 if `stop` never held within `most` ticks. */
export function walk(r: TownRoom, to: XY, stop: (r: TownRoom) => boolean = (q) => q.city().x === to[0] && q.city().y === to[1], most = 6000): number {
  const c = r.city(), route = cityRoute([c.x, c.y], to);
  if (!route) return -1;
  let k = 0, aim: XY | null = null;
  r.bot = (q) => {
    const at = q.city();
    // Where he is on the route: the nearest of the next stretch of it.
    let best = k, bd = Infinity;
    for (let i = k; i < Math.min(route.length, k + 80); i++) {
      const d = Math.abs(route[i]![0] - at.x) + Math.abs(route[i]![1] - at.y);
      if (d < bd) (bd = d), (best = i);
    }
    k = best;
    const next = route[Math.min(route.length - 1, k + 40)]!;
    if (aim && next[0] === aim[0] && next[1] === aim[1] && q.rook().action.kind === "walk") return null;
    aim = next;
    return { to: next };
  };
  let t = 0;
  for (; t < most && !stop(r); t++) r.onTick();
  r.bot = null;
  return stop(r) ? t : -1;
}

/** Ticks for a ride from the stop he stands at to stop `i` (the fade), or -1 if the cart won't take him. */
export function ride(r: TownRoom, i: number): number {
  if (!r.ride(i)) return -1;
  let t = 0;
  const [x, y] = TOWN.stops[i]!;
  for (; t < 200 && Math.hypot(r.city().x - x, r.city().y - y) > TOWN.stopReach; t++) r.onTick();
  return t;
}

/** Seconds for ticks at the town's beat. */
export const secsOf = (r: TownRoom, ticks: number) => (ticks * r.beatMs) / 1000;
