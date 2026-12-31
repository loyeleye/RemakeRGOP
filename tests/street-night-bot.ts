// The street's stand-in player (server/street-night.ts), for the tests and the brief's proof 6. Not shipped.
import { STREET_NIGHT } from "../src/engine/street-night.js";
import type { StreetAct, StreetBotView } from "../src/server/street-night.js";

type XY = { x: number; y: number };
const S = STREET_NIGHT, O = STREET_NIGHT.offspring;
const DOOR = { x: S.doorway.x + (S.doorway.w - 1) / 2, y: S.h - 2.5 };
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const tile = (p: XY) => ({ x: Math.max(1, Math.min(S.w - 2, Math.round(p.x))), y: Math.max(S.house.y1 + 1, Math.min(S.h - 4, Math.round(p.y))) });

export interface StreetPlan {
  /** Where he picks her spot (a tile out of the ward's cone). */
  spot: XY;
  /** Before luring, park a woken light in the doorway (its light keeps the nightshades off, and shows the doorway from farther). */
  park: boolean;
  /** After her hold, lure it again, away from the people still crossing (it is caught doing it: a stand-in that needs work). */
  relure: boolean;
}

/**
 * A careful player. Park (if asked): wake the gutter light nearest the doorway and pull it into the doorway. Then stand on her spot
 * and pick it. Then lure: walk up to it with the lantern shut, open it within its lure, and walk it past her spot, staying out of
 * its eye's reach, until she holds it; shut the lantern. After the hold (if asked), lure it again, north-east, away from the street.
 */
export function streetStandIn(plan: StreetPlan): (v: StreetBotView) => StreetAct {
  let parked = false, picked = false, lastPull: { id: number; d: number } | null = null, tries = 0;
  return (v) => {
    if (v.lost || v.end) return null;
    if (v.losses.length !== tries) (tries = v.losses.length), (parked = picked = false);
    const me = v.rook, o = v.off;
    const dOff = dist(o, me);
    const leading = o.state === "hunt";
    // Leading it: keep 5 to 8 tiles ahead, toward a point past her spot (or, after her hold, away to the north-east).
    if (leading) {
      if (v.solenne.holding) return { to: me, lantern: false };
      const goal = v.solenne.held ? { x: S.w - 4, y: S.house.y1 + 2 } : { x: plan.spot.x - 5, y: plan.spot.y };
      if (v.solenne.held && dist(o, DOOR) > 14 && dOff > 6) return { to: me, lantern: false };
      if (dOff < 5.5) {
        const n = (a: XY) => { const d = Math.hypot(a.x, a.y) || 1; return { x: a.x / d, y: a.y / d }; };
        const away = n({ x: me.x - o.x, y: me.y - o.y }), to = n({ x: goal.x - me.x, y: goal.y - me.y }), dir = n({ x: away.x + 2 * to.x, y: away.y + 2 * to.y });
        return { to: tile({ x: me.x + dir.x * 2, y: me.y + dir.y * 2 }), lantern: true };
      }
      return { to: me, lantern: true };
    }
    if (v.solenne.holding) return { to: me, lantern: false };
    // 1. Park a light in the doorway.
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
    // 2. Her spot.
    if (!picked && !v.solenne.spot) {
      if (dist(me, plan.spot) > 0.5) return { to: plan.spot, lantern: false };
      return (picked = true), { spot: true, lantern: false };
    }
    // Wait for her to stand on her spot.
    if (!v.solenne.held && v.solenne.spot && dist(v.solenne, v.solenne.spot) > 0.5) return { to: me, lantern: false };
    // 3. Lure it to her (or, after her hold, away from the people still crossing).
    if (v.solenne.held && !plan.relure) return { to: me, lantern: false };
    if (v.solenne.held && !v.people.some((p) => p.state === "walk" || p.state === "in")) return { to: me, lantern: false };
    if (dOff <= O.lure - 0.5) return { to: me, lantern: true };
    return { to: tile(o), lantern: false };
  };
}
