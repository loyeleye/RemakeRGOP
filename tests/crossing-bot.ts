// The crossing's stand-in player (server/crossing.ts), for the tests and the brief's proofs. Not shipped.
import { CROSSING } from "../src/engine/crossing.js";
import type { CrossAct, CrossBotView } from "../src/server/crossing.js";

type XY = { x: number; y: number };
const C = CROSSING, O = CROSSING.offspring;
const MID = 9.5;
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const tile = (p: XY) => ({ x: Math.round(p.x), y: Math.round(p.y) });

export interface CrossPlan {
  /** Lead them out east past the outer lamps, one at a time. */
  lure: boolean;
  /** Feed guttering door-lights (and low ones an offspring is coming to) from the gutters, between lures. */
  feed: boolean;
  /** Which one first: the one farthest east (`east`, the default: the other is then always behind him), nearest the gate (`west`), or nearest him (`near`). */
  order?: "east" | "west" | "near";
}

/**
 * A careful player. Lure: walk to the one nearest the gate, open the lantern within its sight, and walk it east staying 6 to 9
 * tiles ahead (out of its eye's reach), out past the lamps to where it turns home, then shut the lantern and go back for the next.
 * Feed: on the way, a door-light that gutters, or a low one an offspring is close to, gets a light from the gutter beside it: wake
 * it with the lantern (only with no offspring within its sight), stand at the door, and pull the light in.
 */
export function crossStandIn(plan: CrossPlan): (v: CrossBotView) => CrossAct {
  let lead: number | null = null;
  let feeding: { door: number; light: number } | null = null;
  let lastPull: { id: number; d: number } | null = null;
  let tries = 0;
  return (v) => {
    if (v.lost || v.end) return (lead = null), (feeding = null), null;
    if (v.losses.length !== tries) (tries = v.losses.length), (lead = null), (feeding = null);
    const me = v.rook;
    const active = v.offs.filter((o) => o.state !== "gone" && o.state !== "wait" && o.state !== "home" && o.state !== "turn");
    const seen = (r: number) => active.filter((o) => o.state !== "off").some((o) => dist(o, me) <= r);

    // Leading one out.
    const L = lead !== null ? v.offs[lead]! : null;
    if (L && (L.state === "turn" || L.state === "home" || L.state === "gone")) lead = null;
    else if (L && L.state === "hunt") {
      const d = dist(L, me);
      if (L.x >= v.freeAt + 0.5 && me.x > L.x) return { lantern: false };
      // Keep 6 to 9 tiles ahead of it, east, on the street's middle.
      if (d < 5.5) return { to: tile({ x: Math.min(C.w - 2, me.x + 3), y: MID }), lantern: true };
      return { to: me, lantern: true };
    } else if (L && plan.lure) {
      // On the way to it, a door-light behind it (east) within a flare's call: fed, its flare calls it back east to eat, and holds it.
      if (plan.feed && feeding) {
        const f = feed();
        if (f) return f;
      }
      if (plan.feed && !feeding && me.x > L.x + O.see && dist(L, me) <= O.call + 12) {
        const back = v.doors
          .filter((d) => d.state !== "dead" && d.level < 0.99 && d.x > L.x + 1 && dist(d, L) <= O.call - 0.5 && dist(d, L) > O.see + 1 && !d.eaten)
          .sort((a, b) => dist(a, me) - dist(b, me));
        for (const d of back) {
          const near = [...v.lights.filter((l) => !l.flying), ...v.sleeping].filter((l) => dist(l, d) <= 6 && dist(l, L) > O.see + 0.5).sort((a, b) => dist(a, d) - dist(b, d))[0];
          if (!near) continue;
          feeding = { door: d.i, light: near.id };
          const f = feed();
          if (f) return f;
        }
      }
      // Not (yet) on him: go to its east side and show the lantern.
      // Get past it to its east side with the lantern shut, along the far side of the street; then show it.
      const spot = tile({ x: Math.min(C.w - 2, L.x + 6), y: MID });
      if (me.x < L.x + 5) {
        const lane = L.y < MID ? 16 : 3;
        if (me.x < L.x - 6 || Math.abs(me.y - lane) <= 0.5) return { to: me.x < L.x - 6 ? { x: Math.round(L.x - 6), y: lane } : { x: Math.round(L.x + 7), y: lane }, lantern: false };
        return { to: { x: me.x, y: lane }, lantern: false };
      }
      return dist(L, me) <= O.see - 0.5 ? { to: me, lantern: true } : { to: spot, lantern: false };
    }

    // Between lures: hold back the one nearest the gate from a distance (a door-light behind it, fed, calls it back and holds it),
    // then feed a door-light on the way.
    if (plan.feed) {
      const h = feeding ? null : holdBack();
      if (h) return h;
      const f = feed();
      if (f) return f;
    }

    // The second not out yet: wait for it (it comes round the house), so the first one led is the one farthest east.
    if (plan.lure && v.offs.some((o) => o.state === "wait")) return { to: me, lantern: false };
    if (plan.lure && active.length) {
      const pick = (plan.order === "near" ? [...active].sort((a, b) => dist(a, me) - dist(b, me)) : plan.order === "west" ? [...active].sort((a, b) => a.x - b.x) : [...active].sort((a, b) => b.x - a.x)).find((o) => o.state !== "off");
      if (pick) {
        lead = pick.slot;
        return { to: tile({ x: Math.min(C.w - 2, pick.x + 6), y: MID }), lantern: false };
      }
    }
    // Nothing to do: wait out of the dark strip, by the lamps.
    return { to: me.x > C.lamps.x ? { x: C.lamps.x - 1, y: 10 } : me, lantern: false };

    function holdBack(): CrossAct {
      const F = active.filter((o) => o.state !== "off" && o.state !== "hunt").sort((a, b) => a.x - b.x)[0];
      if (!F || dist(F, me) <= O.see + 5) return null;
      // Already held: going for or eating a door-light that flares or is well up.
      const t = F.target >= 0 && F.target < 1000 ? v.doors[F.target] : undefined;
      if ((F.state === "eat" || F.state === "food") && t && (t.flare || t.level > 0.5)) return null;
      const back = v.doors
        .filter((d) => d.state !== "dead" && d.level < 0.99 && d.x > F.x + 1 && dist(d, F) <= O.call - 1 && dist(d, F) > O.see + 1 && !d.eaten)
        .sort((a, b) => dist(a, me) - dist(b, me));
      for (const d of back) {
        const near = [...v.lights.filter((l) => !l.flying), ...v.sleeping].filter((l) => dist(l, d) <= 6 && dist(l, F) > O.see + 0.5).sort((a, b) => dist(a, d) - dist(b, d))[0];
        if (!near) continue;
        feeding = { door: d.i, light: near.id };
        return feed();
      }
      return null;
    }

    function feed(): CrossAct {
      if (feeding) {
        const d = v.doors[feeding.door]!, l = v.lights.find((q) => q.id === feeding!.light), s = v.sleeping.find((q) => q.id === feeding!.light);
        if (d.state === "dead" || (!l && !s) || (d.state === "burn" && d.level >= 0.99)) return (feeding = null), null;
        const spot = { x: d.x, y: d.y === 2 ? 3 : 16 };
        if (s) {
          // Wake it: stand by it, lantern open (only with none of them in sight).
          if (dist(me, s) > 1.5) return { to: tile(s), lantern: false };
          return seen(7.5) ? { to: me, lantern: false } : { to: me, lantern: true };
        }
        if (!l) return null;
        const dl = dist(l, me);
        if (dist(me, spot) <= 0.5) return dl <= C.pullReach ? { pull: l.id, lantern: false } : { to: tile(l), lantern: false };
        if (dl > C.pullReach) return { to: tile(l), lantern: false };
        const stuck = lastPull?.id === l.id && dl >= lastPull.d - 0.01;
        if (dl > 1.2 && !stuck) return (lastPull = { id: l.id, d: dl }), { pull: l.id, lantern: false };
        lastPull = null;
        if (dl > 1.2) return { to: tile(l), lantern: false };
        // One step at a time toward the door, so it is pulled along after him.
        const dx = Math.sign(spot.x - me.x), dy = Math.sign(spot.y - me.y);
        return { to: { x: me.x + dx * Math.min(2, Math.abs(spot.x - me.x)), y: me.y + dy * Math.min(2, Math.abs(spot.y - me.y)) }, lantern: false };
      }
      // A door-light worth feeding: guttering, or low with one of them within 10 tiles east of it; the nearest to him first,
      // with a light in the gutter within 8, and none of them within sight of that light.
      const want = v.doors
        .filter((d) => d.state === "gutter" || (d.state === "burn" && d.level < 0.5 && active.some((o) => o.x >= d.x - 2 && o.x - d.x <= 10)))
        .sort((a, b) => dist(a, me) - dist(b, me));
      for (const d of want) {
        if (dist(d, me) > 40) continue;
        const near = [...v.lights.filter((l) => !l.flying), ...v.sleeping].filter((l) => dist(l, d) <= 8 && !active.some((o) => o.state !== "off" && dist(o, l) <= 7.5)).sort((a, b) => dist(a, d) - dist(b, d))[0];
        if (!near) continue;
        feeding = { door: d.i, light: near.id };
        return feed();
      }
      return null;
    }
  };
}
