// The beacon's stand-in player (server/beacon.ts), for the tests and the brief's proofs. Not shipped.
import { BEACON, PLANT } from "../src/engine/beacon.js";
import type { BeaconBotView } from "../src/server/beacon.js";

type XY = { x: number; y: number };
type Act = { to?: XY; pull?: number; push?: number; shard?: boolean } | null;
const B = BEACON;
const P = { x: B.post[0], y: B.post[1] };
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const fromPost = (p: XY) => dist(p, P);
const unit = (from: XY, to: XY) => {
  const d = dist(from, to) || 1;
  return { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
};
const tile = (p: XY) => ({ x: Math.round(p.x), y: Math.round(p.y) });

/**
 * A careful player. The road: wake the stretch's light with the shard open, carry it (pull, walk, pull) to the post's far side,
 * pull it in. The gathering: the shard open only when it faces out of the ring; each light woken from its outer side; then
 * `push`: stand outside it and push it at the beacon when the ring's gap at its line is wide; or `carry`: bring it in by pull and
 * walk, crossing the ring in a gap. It goes round the ring on a safe circle, never across it. Feeds until `feeds`, then home.
 */
/** `nearest`: a player after steady and no more, who wakes the lights nearest the post first (the far three are for high). */
export function standIn(mode: "push" | "carry" = "push", feeds = 3, flarePush = true, nearest = false): (v: BeaconBotView) => Act {
  let carrying: number | null = null;
  let plantDone = false;
  let waitTill = -1;
  let warming = false;
  let lastPull: { id: number; d: number } | null = null;
  const decide = (v0: BeaconBotView): Act => {
    // It reads the dashed line: it plans by the ring as it will be once a flare ends.
    const v = { ...v0, ringR: Math.max(v0.ringR, v0.ringNext) };
    if (v.lost || v.end) return (carrying = null), null;
    const me = v.rook, open = (want: boolean) => want;
    const face = v.face, out = unit(P, me), facingOut = face.x * out.x + face.y * out.y >= -0.2;
    const inGather = me.x > B.road.x1;
    const safeR = v.ringR + B.hungry.body + 3;
    // ---------------------------------------------------------------- the road
    const next = v.posts.findIndex((l) => !l);
    if (next >= 0) {
      const [px, py] = B.posts[next]!;
      const live = v.lights.find((l) => l.x < px + 4 && !inGatherX(l.x));
      if (!live) {
        const s = v.sleeping.filter((l) => l.x < px + 4 && l.x < B.road.x1).sort((a, b) => dist(a, me) - dist(b, me))[0];
        if (!s) return { to: { x: px, y: B.road.mid }, shard: true };
        return { to: s, shard: true };
      }
      // The post's far side from the light, two tiles off it.
      const side = live.y < py ? 1 : -1, spot = { x: px, y: py + side * 2 };
      return carry(live, spot, true);
    }
    // ---------------------------------------------------------------- the gathering
    // Done (or out of lights): home, the shard shut on the gathering's ground (no cold there), open on the road.
    const outOf = !v.sleeping.some((q) => inGatherX(q.x)) && !v.lights.some((l) => inGatherX(l.x));
    if (v.fed && (v.feeds >= feeds || outOf)) return { to: { x: 1, y: B.road.mid }, shard: !inGather };
    if (!inGather) return { to: { x: B.road.x1 + 3, y: B.road.mid }, shard: true };
    const warm = (w: boolean) => (w && facingOut) || (v.warmth < 0.55 && facingOut);
    // Cold out here: stand, turn out (a step away from the post), and open until warm.
    const dark = fromPost(me) > v.glow + 0.5 && !v.lights.some((l) => dist(l, me) <= B.glow);
    if (warming && (!dark || v.warmth >= 0.95)) warming = false;
    if (dark && v.warmth < 0.75 && !v.hungry.some((h) => h.state === "hunt")) warming = true;
    if (warming) {
      const dot = face.x * out.x + face.y * out.y;
      // Past the beam's reach of the ring, it can face anywhere.
      if (dot >= -0.2 || fromPost(me) > v.ringR + B.hungry.see + 1) return { shard: true };
      return { to: tile({ x: me.x + out.x * 2.2, y: me.y + out.y * 2.2 }), shard: false };
    }
    if (v.hungry.some((h) => h.state === "hunt")) return { to: tile({ x: me.x + out.x * 3, y: me.y + out.y * 3 }), shard: false };
    if (v.tick < waitTill) return { shard: false };
    // The lights awake out here (outside the ring), the payload the one nearest him, a bait the other.
    const awake = v.lights.filter((l) => inGatherX(l.x) && (fromPost(l) > v.ringR + 3.2 || l.held || l.flying));
    if (awake.some((l) => l.flying)) return { shard: false };
    // The payload is the one he is on; a bait, the one nearest the ring of the others.
    const pay = awake.find((a) => a.id === carrying) ?? awake.sort((a, b) => fromPost(b) - fromPost(a))[0];
    // Fewer than two awake and no clear line yet: wake another (the plant first), to have a bait.
    if (!pay || (awake.length < (flarePush ? 3 : 2) && v.sleeping.some((q) => inGatherX(q.x)) && !clearPush(v, pay))) {
      if (plantFirst()) {
        // Along the channel from the west, as a first player would: his beam wakes it, and runs on into the ring.
        if (me.y !== B.road.mid || me.x < 99 || me.x > 101) return { to: { x: 100, y: B.road.mid }, shard: false };
        plantDone = true;
        waitTill = v.tick + 2;
        return { to: { x: 101, y: B.road.mid }, shard: true };
      }
      const s = v.sleeping.filter((q) => inGatherX(q.x) && !(q.x === PLANT[0] && q.y === PLANT[1])).sort((a, b) => (nearest ? fromPost(a) - fromPost(b) : dist(a, me) - dist(b, me)))[0];
      if (!s) return pay ? { shard: false } : { to: { x: 1, y: B.road.mid }, shard: false };
      // Wake it from its outer side, facing out.
      const u = unit(P, s), w = tile({ x: s.x + u.x * 2, y: s.y + u.y * 2 });
      if (dist(me, s) <= 2.4 && facingOut) return { shard: true };
      return go(w, warm(false));
    }
    carrying = pay.id;
    const ua = Math.atan2(pay.y - P.y, pay.x - P.x), u = unit(P, pay);
    if (mode === "push") {
      // On a flare they are all at the post: a second light sent now goes in untouched (the gameplay thread's trick for high).
      if (flarePush && v.flare) {
        const near = awake.filter((a) => !a.flying && dist(me, a) <= B.push.reach && dist(me, a) >= 0.9 && fromPost(me) > fromPost(a) + 0.5)[0];
        if (near) return (carrying = null), { push: near.id, shard: false };
        // Or get behind the nearest one while it lasts.
        const n2 = awake.filter((a) => !a.flying).sort((a, b) => dist(a, me) - dist(b, me))[0];
        if (n2 && dist(me, n2) < 7) {
          const un = unit(P, n2);
          return go(tile({ x: n2.x + un.x * 1.5, y: n2.y + un.y * 1.5 }), false);
        }
      }
      // The payload staged out of their smell on its line.
      // With the flare trick, a spare: the other nearest the payload, kept beside it to send on the flare. The bait: the rest's nearest the ring.
      const others = awake.filter((a) => a.id !== pay.id);
      // (Not one on the road's line by the plant's channel, whose walls catch it on the way.)
      const byChannel = (l: XY) => l.x >= 92 && l.x <= 108 && Math.abs(l.y - B.road.mid) <= 3;
      const spare = flarePush && others.filter((a) => !byChannel(a)).length >= 2 ? others.filter((a) => !byChannel(a)).sort((a, b) => dist(a, pay) - dist(b, pay))[0] : undefined;
      const bait = others.filter((a) => a.id !== spare?.id).sort((a, b) => fromPost(a) - fromPost(b))[0];
      // The payload staged on its line, a short flight out: pulled in from farther, or out from nearer.
      const far = fromPost(pay) - v.ringR;
      if (far < 6.5 || far > 11) return carry(pay, tile({ x: P.x + u.x * (v.ringR + 8), y: P.y + u.y * (v.ringR + 8) }), warm(false));
      const clear = clearPush(v, pay), baited = v.hungry.some((h) => h.state === "food" && h.food === bait?.id);
      // The bait, if no line is clear: brought in to the edge of their smell, a little round from the payload's line.
      if (!clear && bait && !baited && fromPost(bait) - v.ringR > B.hungry.smell - 0.5) {
        // He stands just out of their bodies' reach; the light stops a tile beyond him, inside their smell.
        const ba = ua + 0.6, spot = tile({ x: P.x + Math.cos(ba) * (v.ringR + B.hungry.body + 0.8), y: P.y + Math.sin(ba) * (v.ringR + B.hungry.body + 0.8) });
        return carry(bait, spot, warm(false));
      }
      // The spare kept within a few tiles of the payload, so it can be reached on the flare.
      if (spare && !baited && dist(spare, pay) > 5) return carry(spare, tile({ x: pay.x + u.x * 2, y: pay.y + u.y * 2 }), false);
      const stand = tile({ x: pay.x + u.x * 1.5, y: pay.y + u.y * 1.5 });
      // Behind it from the beacon, so the push goes the beacon's way.
      if (dist(me, pay) > 3 || dist(me, pay) < 0.9 || fromPost(me) < fromPost(pay) + 0.5) return go(stand, warm(false));
      if (clear) return (carrying = null), { push: pay.id, shard: false };
      return { shard: warm(false) };
    }
    // Carry: pull and walk it in along its line, crossing the ring in a gap.
    if (fromPost(me) > safeR + 1 && gapAt(v, Math.atan2(me.y - P.y, me.x - P.x)) < 12 && dist(pay, me) <= 2) return { shard: warm(false) };
    return carry(pay, tile({ x: P.x + u.x * 2, y: P.y + u.y * 2 }), false);

    function plantFirst() {
      return !plantDone && v.sleeping.some((q) => q.x === PLANT[0] && q.y === PLANT[1]);
    }

    /** Pull it to him, step on toward the spot, pull again (it stays within its glow of him); at the spot, pull it in. */
    function carry(l: { id: number; x: number; y: number }, spot: XY, sh: boolean): Act {
      const d = dist(l, me), at = dist(me, spot) <= 0.5;
      if (at || (spot.x === me.x && spot.y === me.y)) return d <= B.pullReach ? { pull: l.id, shard: sh } : { to: l, shard: sh };
      // Kept within its glow, so it keeps him warm on the way.
      if (d > B.pullReach) return { to: l, shard: sh };
      // A pull that brought it no nearer (a wall between): go to it instead.
      const stuck = lastPull?.id === l.id && d >= lastPull.d - 0.01;
      if (d > B.glow - 0.3 && !stuck) return (lastPull = { id: l.id, d }), { pull: l.id, shard: sh };
      lastPull = null;
      if (d > B.glow - 0.3) return { to: l, shard: sh };
      return go(spot, sh);
    }
    /** Walk there, round the ring on a safe circle if the way runs through it. */
    function go(to: XY, sh: boolean): Act {
      // A spot inside the safe circle is gone to straight once he is on its line.
      if (!inGather || !crosses(me, to, Math.min(safeR, fromPost(to) - 0.3))) return { to, shard: open(sh) };
      const a = Math.atan2(me.y - P.y, me.x - P.x), b = Math.atan2(to.y - P.y, to.x - P.x);
      let da = b - a;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      const r = Math.max(safeR + 1, fromPost(me)), na = a + Math.sign(da) * Math.min(Math.abs(da), 0.35);
      const step = tile({ x: P.x + Math.cos(na) * r, y: P.y + Math.sin(na) * r });
      // Already on that tile: step straight for it instead.
      if (step.x === me.x && step.y === me.y) return { to, shard: open(sh) };
      return { to: step, shard: open(sh) };
    }
  };
  // Whatever it means to do, it never steps into one of their paths: a step that would bring it nearer than a body and a tile to
  // one of them is turned into a step away from that one (the stand-in walked a bunched pair down once the step went to 0.05).
  return (v0) => {
    const a = decide(v0);
    if (!a?.to) return a;
    const me = v0.rook, d = dist(me, a.to);
    if (d < 0.5) return a;
    const step = { x: me.x + (a.to.x - me.x) / d, y: me.y + (a.to.y - me.y) / d };
    const near = v0.hungry.filter((h) => dist(step, h) < B.hungry.body + 1 && dist(step, h) < dist(me, h)).sort((p, q) => dist(me, p) - dist(me, q))[0];
    if (!near) return a;
    const out = unit(near, me);
    return { ...a, to: tile({ x: me.x + out.x * 2, y: me.y + out.y * 2 }) };
  };
}

const inGatherX = (x: number) => x > B.road.x1;

/** Does the way from a to b come within r of the post? */
function crosses(a: XY, b: XY, r: number) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((P.x - a.x) * dx + (P.y - a.y) * dy) / L));
  return Math.hypot(a.x + dx * t - P.x, a.y + dy * t - P.y) < r;
}

/** Would a push from where the light is now reach the post untouched? Each walker not on other food closes on its flight at its pace. */
function clearPush(v: BeaconBotView, l: XY) {
  const H = B.hungry, d0 = fromPost(l), u = unit(l, P), reach = H.size / 2 + H.eat + 0.4;
  for (const h of v.hungry) {
    if (h.state === "food" || h.state === "hunt") continue;
    // It goes on round the ring until it smells the light, then straight for it.
    let hx = h.x, hy = h.y, smelt = false, a = Math.atan2(h.y - P.y, h.x - P.x);
    const pace = H.pace + 0.15;
    for (let t = 1; t * B.push.speed < d0 + 1; t++) {
      const at = { x: l.x + u.x * B.push.speed * t, y: l.y + u.y * B.push.speed * t };
      let d = Math.hypot(at.x - hx, at.y - hy);
      if (!smelt && d <= H.smell) smelt = true;
      if (smelt) {
        const k = Math.min(pace, d);
        (hx += ((at.x - hx) / (d || 1)) * k), (hy += ((at.y - hy) / (d || 1)) * k);
      } else (a += pace / v.ringR), (hx = P.x + Math.cos(a) * v.ringR), (hy = P.y + Math.sin(a) * v.ringR);
      d = Math.hypot(at.x - hx, at.y - hy);
      if (d <= reach) return false;
      if (fromPost(at) < 1.5) break;
    }
  }
  return true;
}

/** The ring's gap at an angle: the arc (tiles) to the nearest hungry one on the ring, or any one off it within that much. */
function gapAt(v: BeaconBotView, a: number) {
  let best = 99;
  for (const h of v.hungry) {
    const at = { x: P.x + Math.cos(a) * v.ringR, y: P.y + Math.sin(a) * v.ringR };
    best = Math.min(best, Math.hypot(h.x - at.x, h.y - at.y));
  }
  return best;
}
