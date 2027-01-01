// A stand-in player for Part 3's town (server/town.ts): it walks the shortest way on foot between city tiles (engine/town.ts:
// cityRoute), aiming the board at a point a little way along it, and rides a caravan when the plan says so.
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

/**
 * Ticks for a ride from the stop he stands at to stop `i`: waiting for a caravan to stand there, then the ride itself, until he
 * is off at the other stop. -1 if none will take him. `wait` gets the waiting ticks alone.
 */
export function ride(r: TownRoom, i: number, wait?: (ticks: number) => void): number {
  const at = r.atStop();
  if (at === null) return -1;
  let t = 0;
  for (; t < 200 && !r.standing(at); t++) r.onTick();
  wait?.(t);
  if (!r.ride(i)) return -1;
  for (; t < 400 && r.isRiding(); t++) r.onTick();
  return r.atStop() === i ? t : -1;
}

/** Seconds for ticks at the town's beat. */
export const secsOf = (r: TownRoom, ticks: number) => (ticks * r.beatMs) / 1000;
