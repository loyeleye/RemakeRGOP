// The fallen's stand-in player (server/fallen.ts), for the tests and the brief's proofs. Not shipped.
// A careful player: on each deck's near side, the light sent up (in the shaft past the grate) is pulled through the grate, or if
// there is none, the deck's own is woken with the lantern and carried to the grate. Past it: the hatch above opened if it's shut,
// the light pushed into the shaft, and up the ladder after it. If the deck above already has a light (it went on past), straight up.
import { FALLEN as F, FALLEN_ROWS, deckOf, deckY0 } from "../src/engine/fallen.js";
import type { FallenAct, FallenBotView } from "../src/server/fallen.js";

type XY = { x: number; y: number };
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const cheb = (a: XY, b: XY) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** `first`: a first-time player, who goes for the light that was sent up before thinking of the deck's own. */
export function fallenStandIn(opts: { lag?: number; first?: boolean } = {}) {
  let lastAct = -99;
  const lag = opts.lag ?? 0;
  return (v: FallenBotView): FallenAct => {
    if (v.end || v.climbing) return null;
    // A slower player: acts only every `lag` ticks.
    if (lag && v.tick - lastAct < lag) return null;
    lastAct = v.tick;
    const d = v.deck, y0 = deckY0(d), me = v.rook;
    const L = (x: number, y: number) => ({ x, y: y0 + y });
    const mine = v.lights.filter((l) => !l.asleep && l.deck === d).sort((a, b) => dist(a, me) - dist(b, me));
    /**
     * Carry a light to a spot: he stands two steps on along the light's own way there (as a light floats, round what's solid), pulls,
     * and it comes to him; again, till it's there.
     */
    const carry = (l: XY & { id: number }, spot: XY): FallenAct => {
      if (v.held === l.id && cheb(l, me) > 1) return null;
      if (cheb(l, spot) <= 1) return me.x === spot.x && me.y === spot.y ? null : { to: spot, lantern: false };
      // Its way there along ground he can walk too, so he can follow it; over the gap only if there's no other.
      const foot = way2(l, spot, v.grates), way = foot.length > 2 || cheb(l, spot) <= 2 ? foot : lightWay(l, spot, v.grates);
      // Stand on the line of its first step, two or more tiles on: the pull brings it that way.
      const w1 = way[1] ?? spot, dir = { x: w1.x - l.x, y: w1.y - l.y };
      let ahead: XY | undefined;
      for (let k = 2; k <= 5 && !ahead; k++) {
        const c = { x: l.x + dir.x * k, y: l.y + dir.y * k };
        if (FALLEN_ROWS[c.y]?.[c.x] !== ".") break;
        ahead = c;
      }
      if (ahead) {
        if (me.x === ahead.x && me.y === ahead.y) return cheb(l, me) > 1 ? { pull: l.id, lantern: false } : null;
        return { to: ahead, lantern: false };
      }
      // No tile to stand on along its way (it floats over the gap): a step at a time along his own way, pulling it after him.
      if (cheb(l, me) >= 2) return { pull: l.id, lantern: false };
      const mine = way2(me, spot, v.grates);
      return { to: mine[1] ?? spot, lantern: false };
    };
    if (me.x < F.partX || (me.x === F.partX && v.door < d)) {
      // Cold, with the deck's own light asleep near: wake it first.
      const own = v.lights.find((q) => q.asleep && q.deck === d);
      if (!opts.first && own && dist(own, me) <= 5 && !v.lights.some((q) => !q.asleep && q.deck === d && dist(q, me) <= F.glow)) return dist(own, me) <= F.wake - 0.5 ? { lantern: true } : { to: wakeSpot(own, me, v.grates), lantern: true };
      const l = mine[0];
      if (!l) {
        const own = v.lights.find((q) => q.asleep && q.deck === d);
        if (!own) return null;
        return dist(own, me) <= F.wake - 0.5 ? { lantern: true } : { to: wakeSpot(own, me, v.grates), lantern: true };
      }
      // Through: once the grate is open with the light by it, past it to the shaft's side.
      if (v.grates[d - 1] && cheb(l, me) <= 2) return carry(l, L(13, 5));
      // The sent light, past the grate: from in line with the grate, pull it.
      if (l.x > F.partX) {
        // From a grate row, within reach: pull. Else to the nearest such tile.
        if (F.grate.includes(me.y - y0) && cheb(me, l) <= F.pullReach) return v.held === l.id ? null : { pull: l.id, lantern: false };
        return { to: L(Math.max(me.x, l.x - F.pullReach + 1), 5), lantern: false };
      }
      return carry(l, L(10, 5));
    }
    if (d === F.decks) return null;
    // The ladder's hatch shut (the lantern test's laddersLock): a light to the lever first, waking the deck's own if none is here.
    if (v.hatches[d - 1]?.ladderShut) {
      const lever = L(F.lever[0], F.lever[1]), l = mine[0];
      if (!l) {
        const own = v.lights.find((q) => q.asleep && q.deck === d);
        if (!own) return null;
        return dist(own, me) <= F.wake - 0.5 ? { lantern: true } : { to: wakeSpot(own, me, v.grates), lantern: true };
      }
      if (l.flying) return null;
      if (dist(l, lever) <= F.leverLit && cheb(me, lever) <= 1) return { lever: true, lantern: false };
      if (dist(l, lever) <= F.leverLit) return { to: L(12, 4), lantern: false };
      return carry(l, L(12, 4));
    }
    // The deck above already has a light: up.
    const above = v.lights.some((q) => !q.asleep && q.deck === d + 1);
    if (above) return { to: L(F.ladder[0], F.ladder[1]), lantern: false };
    const l = mine[0];
    // No light on this deck (it went up, or on past): up after it; the deck above has its own if it went on past.
    if (!l) return { to: L(F.ladder[0], F.ladder[1]), lantern: false };
    if (l.flying) return null;
    const h = v.hatches[d - 1]!;
    const lever = L(F.lever[0], F.lever[1]);
    if (!h.open) {
      if (dist(l, lever) <= F.leverLit && cheb(me, lever) <= 1) return { lever: true, lantern: false };
      if (dist(l, lever) <= F.leverLit) return { to: L(12, 4), lantern: false };
      return carry(l, L(12, 4));
    }
    // In line to push it into the shaft: from any open tile beside it whose line through it runs into the shaft.
    const spots = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: dx, y: dy }))).filter((q) => q.x || q.y)
      .filter((dir) => hitsShaft(l, dir, y0))
      .map((dir) => ({ x: l.x - dir.x, y: l.y - dir.y }))
      .filter((q) => l.x > F.partX && FALLEN_ROWS[q.y]?.[q.x] === "." && (q.x > F.partX || (q.x === F.partX && v.grates[d - 1])))
      // The nearest, counting the walk on to the ladder after it (he climbs in the dark once it has gone).
      .sort((a, b) => cheb(a, me) + cheb(a, L(...F.ladder)) - cheb(b, me) - cheb(b, L(...F.ladder)));
    const from = spots[0];
    if (from) return me.x === from.x && me.y === from.y ? { push: l.id, lantern: false } : { to: from, lantern: false };
    // Not in line: bring it beside the shaft.
    return carry(l, L(13, 5));
  };
}

function hitsShaft(l: XY, dir: XY, y0: number) {
  if (l.x === F.shaft[0] && F.shaft[1].includes(l.y - y0)) return true;
  for (let k = 1; k <= 6; k++) {
    const x = l.x + dir.x * k, y = l.y + dir.y * k;
    if (x === F.shaft[0] && F.shaft[1].includes(y - y0)) return true;
    if (FALLEN_ROWS[y]?.[x] !== ".") return false;
  }
  return false;
}

/** A light's way from one tile to another on its deck, as it floats (over the shaft and the gap, not through anything solid or a shut grate). */
function lightWay(a: XY, b: XY, grates: boolean[], walker = false): XY[] {
  const W = FALLEN_ROWS[0]!.length, H = FALLEN_ROWS.length, key = (p: XY) => p.y * W + p.x;
  const ok = (p: XY) => {
    const c = FALLEN_ROWS[p.y]?.[p.x];
    if (c === undefined || c === "#" || (walker && c === "v")) return false;
    const d = deckOf(p.y);
    if (p.x === F.partX && !grates[d - 1]) return false;
    return true;
  };
  const prev = new Map<number, number>([[key(a), -1]]), q: XY[] = [a];
  while (q.length) {
    const c = q.shift()!;
    if (c.x === b.x && c.y === b.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (n.x < 0 || n.y < 0 || n.x >= W || n.y >= H || prev.has(key(n)) || !ok(n)) continue;
      if (dx && dy && (!ok({ x: c.x + dx, y: c.y }) || !ok({ x: c.x, y: c.y + dy }))) continue;
      prev.set(key(n), key(c));
      q.push(n);
    }
  }
  if (!prev.has(key(b))) return [a, b];
  const out: XY[] = [];
  for (let k = key(b); k !== -1; k = prev.get(k)!) out.unshift({ x: k % W, y: Math.floor(k / W) });
  return out;
}

/** His own way, on foot. */
const way2 = (a: XY, b: XY, grates: boolean[]) => lightWay(a, b, grates, true);

/** The tile he can stand on, near enough a sleeping light for his lantern to wake it, with the shortest way there. */
function wakeSpot(own: XY, me: XY, grates: boolean[]): XY {
  let best = own, n = 1e9;
  for (let y = own.y - 2; y <= own.y + 2; y++)
    for (let x = own.x - 2; x <= own.x + 2; x++) {
      const q = { x, y };
      if (FALLEN_ROWS[y]?.[x] !== "." || dist(q, own) > F.wake - 0.5) continue;
      const len = way2(me, q, grates).length;
      if (len < n) (n = len), (best = q);
    }
  return best;
}
