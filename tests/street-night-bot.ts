// The street's stand-in player (server/street-night.ts), for the tests and the brief's proof 6. Not shipped.
import { STREET_NIGHT, STREET_NIGHT_ROWS, inWard } from "../src/engine/street-night.js";
import type { StreetAct, StreetBotView } from "../src/server/street-night.js";

type XY = { x: number; y: number };
const S = STREET_NIGHT, O = STREET_NIGHT.offspring;
const DOOR = { x: S.doorway.x + (S.doorway.w - 1) / 2, y: S.h - 2.5 };
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const tile = (p: XY) => ({ x: Math.max(1, Math.min(S.w - 2, Math.round(p.x))), y: Math.max(S.house.y1 + 1, Math.min(S.h - 4, Math.round(p.y))) });

export interface StreetPlan {
  /** Before luring, park a woken light in the doorway (its light keeps the nightshades off, and shows the doorway from farther). */
  park: boolean;
  /** After a hold, while people are still crossing, bring it back to her for another (she holds every time it comes to her). */
  relure: boolean;
  /** Lead it the straight way to her, through the ward's cone, lantern open (to show what that costs). */
  straight?: boolean;
  /** Which of her places he brings it to (0 A, 1 B, 2 C); she walks there once it is committed. Default A. */
  place?: number;
}

const WARD = { x: S.ward.at[0], y: S.ward.at[1] };
/** The way round the ward by the north, between its post and the house: out of its cone. */
/** Where he waits during a hold to bring it back after (out of the ward's cone, off its path). */
const WAIT = { x: 16, y: 9 };
const ROUND = [{ x: WARD.x + 3, y: S.house.y1 + 2 }, { x: WARD.x - 3, y: S.house.y1 + 2 }];
/** On from the way round to each of her places, wide of the others (A and C by the west, where B's reach isn't). */
const ON: XY[][] = [[{ x: 10, y: 7 }], [], [{ x: 10, y: 7 }, { x: 10, y: 18 }]];

/**
 * A careful player. Park (if asked): wake the gutter light nearest the doorway and pull it into the doorway. Then lure: walk up
 * to it with the lantern shut, open it within its lure, and walk it to Solenne's spot, round the ward by the north (unless
 * `straight`), staying out of its eye's reach, until she holds it; shut the lantern. After the hold (if asked and people are still
 * crossing), lead it a little way off and back to her.
 */
export function streetStandIn(plan: StreetPlan): (v: StreetBotView) => StreetAct {
  let parked = false, lastPull: { id: number; d: number } | null = null, tries = 0, leg = 0, away = false;
  return (v) => {
    if (v.lost || v.end) return null;
    if (v.losses.length !== tries) (tries = v.losses.length), (parked = false), (leg = 0), (away = false);
    const me = v.rook, o = v.off, spot = v.solenne.places[plan.place ?? 0]!, route = [...ROUND, ...ON[plan.place ?? 0]!];
    const dOff = dist(o, me);
    const leading = o.state === "hunt";
    const crossing = v.people.some((p) => p.state === "walk" || p.state === "in");
    const gapToHer = dist(o, spot) - O.size / 2;
    // While she holds it: wait shut, a little way off, ready to bring it back if people are still crossing.
    if (v.solenne.holding) return (leg = ROUND.length), (away = false), { to: plan.relure && crossing ? WAIT : me, lantern: false };
    // Leading it: keep 5 to 8 tiles ahead, toward the next point on the way to her.
    if (leading) {
      if (v.solenne.held && !plan.relure) return { to: me, lantern: false };
      let goal: XY;
      if (v.solenne.held && !away) {
        // After a hold: first a few tiles off, east of her, so she can hold it again.
        goal = { x: spot.x + 14, y: spot.y - 8 };
        if (gapToHer > S.solenne.reach + S.solenne.rearm + 1) away = true;
      } else if (!plan.straight && !v.solenne.held && leg < route.length) {
        goal = route[leg]!;
        if (dist(me, goal) < 1.5) leg++;
      } else goal = { x: spot.x, y: Math.min(spot.y, S.h - 4) - 1 };
      if (dOff < 6) return { to: step(me, o, goal), lantern: true };
      return { to: me, lantern: true };
    }
    // 1. Park a light in the doorway.
    // (Only while it is well away from the doorway: a lit light there lets it see them from twice as far.)
    if (plan.park && !parked && !v.solenne.held && dist(o, DOOR) - O.size / 2 < O.see * 2 + 1 && !v.lights.some((l) => dist(l, DOOR) <= 2.4)) parked = true;
    if (plan.park && !parked && !v.solenne.held) {
      const lit = [...v.lights].sort((a, b) => dist(a, DOOR) - dist(b, DOOR))[0];
      if (lit && !lit.held && dist(lit, DOOR) <= 2.4) parked = true;
      else if (lit) {
        const stand = { x: Math.round(DOOR.x), y: S.h - 2 }, dl = dist(lit, me);
        if (dist(me, stand) > 0.5) return { to: stand, lantern: false };
        const stuck = lastPull?.id === lit.id && dl >= lastPull.d - 0.01;
        if (dl <= S.pullReach && !stuck) return (lastPull = { id: lit.id, d: dl }), { pull: lit.id, lantern: false };
        lastPull = null;
        return { to: tile(lit), lantern: false };
      } else {
        const s = [...v.sleeping].sort((a, b) => dist(a, DOOR) - dist(b, DOOR))[0];
        if (s) {
          if (dist(me, s) > 1.5) return { to: tile(s), lantern: false };
          return dOff > O.lure + 2 ? { to: me, lantern: true } : { to: me, lantern: false };
        }
      }
    }
    // 2. Its eye on one of them: his lantern is the answer. Open it within its lure, and lead it off.
    if (o.state === "turn" || o.state === "rush") {
      if (dOff <= O.lure - 0.5 && dOff >= 4.8 && !inWard(me)) return (leg = me.x > WARD.x - 3 ? 0 : ROUND.length), (away = true), { to: me, lantern: true };
      return { to: step(me, o, tile(o)), lantern: false };
    }
    // 3. Lure it to her (or, after a hold, back to her while people are still crossing).
    if (v.solenne.held && (!plan.relure || !crossing)) return { to: me, lantern: false };
    // Come at it from the side he will lead it to (the next point on the way), so he never has to pass it.
    const first = plan.straight ? ROUND.length : ROUND.findIndex((p) => p.x < o.x - 2);
    const wl = first < 0 ? ROUND.length : first;
    const wp = wl < ROUND.length ? ROUND[wl]! : { x: spot.x, y: Math.min(spot.y, S.h - 4) - 1 };
    const du = dist(wp, o) || 1, u = { x: (wp.x - o.x) / du, y: (wp.y - o.y) / du };
    const ahead = (me.x - o.x) * u.x + (me.y - o.y) * u.y > 3;
    if (dOff <= O.lure - 0.5 && dOff >= 4.8 && !inWard(me) && ahead) return (leg = wl), { to: me, lantern: true };
    return { to: step(me, o, tile({ x: o.x + u.x * 6, y: o.y + u.y * 6 })), lantern: false };
  };
}


/** One tile on toward `goal`, keeping out of its eye's first reach (4.6 from its middle), off walls, and out of the ward's cone. */
function step(me: XY, o: XY, goal: XY): XY {
  let best: XY | null = null, bestD = Infinity, far: XY = me, farD = -1;
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const t = { x: me.x + dx, y: me.y + dy };
      if (STREET_NIGHT_ROWS[t.y]?.[t.x] !== "." || t.y > S.h - 4 || inWard(t)) continue;
      const fromIt = dist(t, o);
      if (fromIt > farD) (farD = fromIt), (far = t);
      if (fromIt < 4.6) continue;
      const d = dist(t, goal);
      if (d < bestD) (bestD = d), (best = t);
    }
  return best ?? far;
}
