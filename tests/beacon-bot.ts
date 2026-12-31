// The beacon's stand-in player (server/beacon.ts), for the tests and the brief's proofs. Not shipped.
import { BEACON, BEACON_ROWS, PLANT } from "../src/engine/beacon.js";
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
export function standIn(mode: "push" | "carry" = "push", feeds = 3, flarePush = true, nearest = false, opts: { lag?: number; oldRoad?: boolean } = {}): ((v: BeaconBotView) => Act) & { roadDone: (v: BeaconBotView) => boolean; cold: (v: BeaconBotView, a: Act) => Act } {
  let carrying: number | null = null;
  /**
   * The road as a trade (the lantern rule, Ladi 31 Dec): for each post, of the two lights by it, one is banked into the post and the
   * other is set on the road as a stepping stone in the dark gap ahead of it (`stones`: post index to the light's id). The lantern
   * is open only to wake a light. `oldRoad`: the play before the rule, the shard open the whole road.
   */
  const stones = new Map<number, number>();
  const stoneAt = (i: number) => ({ x: Math.min(B.posts[i]![0] + 7, B.road.x1 - 2), y: B.road.mid });
  const roadDone = (v: BeaconBotView) => v.posts.every(Boolean) && (opts.oldRoad || stones.size >= B.posts.length);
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
    if (opts.oldRoad && next >= 0) {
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
    // The first post not lit, or lit with its stepping stone not yet set.
    const k = B.posts.findIndex((_, i) => !v.posts[i] || !stones.has(i));
    if (!opts.oldRoad && k >= 0) {
      const [px, py] = B.posts[k]!;
      const set = new Set(stones.values());
      const byPost = (l: XY) => l.x >= px - 6 && l.x <= px + 7 && !inGatherX(l.x);
      const live = v.lights.filter((l) => !set.has(l.id) && byPost(l)).sort((a, b) => dist(a, me) - dist(b, me));
      const wake = (): Act => {
        const s = v.sleeping.filter(byPost).sort((a, b) => dist(a, me) - dist(b, me))[0];
        if (!s) return null;
        // Toward it, and once its beam would reach it, stand and turn to it with the lantern open: a moment's light.
        if (dist(me, s) > B.shard.reach - 0.5) return { to: s, shard: false };
        const u = unit(me, s), fl = Math.hypot(v.face.x, v.face.y) || 1, facing = (v.face.x * u.x + v.face.y * u.y) / fl >= Math.cos((22 * Math.PI) / 180);
        return facing ? { shard: true } : { to: tile({ x: me.x + u.x * 1.2, y: me.y + u.y * 1.2 }), shard: true };
      };
      if (!v.posts[k]) {
        const l = live[0];
        if (!l) return wake() ?? { to: { x: px, y: B.road.mid }, shard: false };
        const side = l.y < py ? 1 : -1, spot = { x: px, y: py + side * 2 };
        return carry(l, spot, false);
      }
      // The post is lit: the other light by it to the gap ahead, on the road's middle.
      const l = live[0];
      if (!l) return wake() ?? (stones.set(k, -1), null);
      const spot = stoneAt(k);
      if (dist(l, spot) <= 1 && !l.held) return stones.set(k, l.id), null;
      if (dist(me, spot) <= 0.5 && dist(l, me) <= 1.6) return stones.set(k, l.id), { to: { x: spot.x + 2, y: spot.y }, shard: false };
      return carry(l, spot, false);
    }
    // ---------------------------------------------------------------- the gathering
    // Done (or out of lights): home, the shard shut on the gathering's ground (no cold there), open on the road.
    const outOf = !v.sleeping.some((q) => inGatherX(q.x)) && !v.lights.some((l) => inGatherX(l.x));
    if (v.fed && (v.feeds >= feeds || outOf)) return { to: opts.oldRoad ? { x: 1, y: B.road.mid } : inGather ? { x: B.road.x1, y: B.road.mid - 2 } : { x: 1, y: B.road.mid - 2 }, shard: !!opts.oldRoad && !inGather };
    if (!inGather) return { to: { x: B.road.x1 + 3, y: B.road.mid }, shard: !!opts.oldRoad };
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
  let lastAct = -99, coldOpen = false;
  /** Running cold on the road, the lantern open until he is warm again (it warms him), then shut. */
  const roadCold = (v: BeaconBotView, a: Act): Act => {
    if (opts.oldRoad || v.lost || v.end || v.rook.x > B.road.x1) return (coldOpen = false), a;
    if (v.warmth < 0.35) coldOpen = true;
    else if (v.warmth >= 0.7) coldOpen = false;
    // A nightshade at him: lit ground snuffs it the moment he steps onto it (the gameplay thread, 31 Dec), so he steps into the
    // nearest woken light or lit post if one is close; the lantern only when he is caught between lights.
    if (v.shades.some((q) => q.on) && !coldOpen) {
      const me = v.rook, pools = [...v.lights.filter((l) => !l.flying).map((l) => ({ x: l.x, y: l.y, r: B.glow })), ...B.posts.flatMap(([x, y], i) => (v.posts[i] ? [{ x, y: B.road.mid, r: B.postGlow }] : []))];
      const near = pools.map((p) => ({ p, d: Math.hypot(p.x - me.x, p.y - me.y) - p.r })).sort((x, y) => x.d - y.d)[0];
      if (near && near.d <= 4) return { ...(a ?? {}), to: { x: Math.round(near.p.x), y: Math.round(near.p.y) }, shard: false };
      return { ...(a ?? {}), shard: true };
    }
    return coldOpen ? { ...(a ?? {}), shard: true } : a;
  };
  const out = (v0: BeaconBotView): Act => {
    // A slower player: acts only every `lag` ticks, on the road (in the gathering the stand-in plays at its own pace).
    if (opts.lag && v0.rook.x <= B.road.x1 && v0.tick - lastAct < opts.lag) return null;
    lastAct = v0.tick;
    return roadCold(v0, inner(v0));
  };
  return Object.assign(out, { roadDone, cold: roadCold });
  function inner(v0: BeaconBotView): Act {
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
export function clearPush(v: BeaconBotView, l: XY, skip = -1, lead = 0) {
  const H = B.hungry, d0 = fromPost(l), u = unit(l, P), reach = H.size / 2 + H.eat + 0.4;
  for (const h of v.hungry) {
    if (h.state === "hunt" || h.slot === skip) continue;
    // It goes on round the ring until it smells the light, then straight for it (`lead` ticks on round it first: a push a moment
    // from now). One going for other food goes on to it, eats, and only then is free to smell this one.
    const pace = H.pace + 0.15, food = h.state === "food" ? v.lights.find((q) => q.id === h.food) : undefined;
    let hx = h.x, hy = h.y, smelt = false, a = Math.atan2(h.y - P.y, h.x - P.x) + (lead * pace) / v.ringR, eating = !!food;
    if (lead && !food && h.state !== "eat") (hx = P.x + Math.cos(a) * v.ringR), (hy = P.y + Math.sin(a) * v.ringR);
    // One at a meal (MEAL) stays where it is until the meal is done.
    const busy = h.state === "eat" ? h.until - v.tick - lead : 0;
    for (let t = 1; t * B.push.speed < d0 + 1; t++) {
      const at = { x: l.x + u.x * B.push.speed * t, y: l.y + u.y * B.push.speed * t };
      let d = Math.hypot(at.x - hx, at.y - hy);
      if (t < busy) continue;
      if (eating && food) {
        const df = Math.hypot(food.x - hx, food.y - hy);
        if (df <= H.size / 2 + H.eat) eating = false;
        else {
          const k = Math.min(pace, df);
          (hx += ((food.x - hx) / df) * k), (hy += ((food.y - hy) / df) * k);
          continue;
        }
      }
      if (!smelt && d <= H.smell) smelt = true;
      if (smelt) {
        const k = Math.min(pace, d);
        (hx += ((at.x - hx) / (d || 1)) * k), (hy += ((at.y - hy) / (d || 1)) * k);
      } else (a += pace / v.ringR), (hx = P.x + Math.cos(a) * v.ringR), (hy = P.y + Math.sin(a) * v.ringR);
      d = Math.hypot(at.x - hx, at.y - hy);
      if (d <= reach) return false;
      if (fromPost(at) <= B.bank + 0.5) break;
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

/**
 * One spot, two lights (the gameplay thread, 31 Dec): the way the board should teach the gathering. Two awake lights side by side
 * just outside the drawn line, on a line to the post. He pushes the first in at a slant, so it stops a few tiles to one side and
 * inside the line, and the nearest hungry one leaves the ring for it; then he pushes the second straight through where it was. No
 * bait is carried across the line by hand. The road is the careful player's (standIn). `delay`: ticks it stands still at the city's
 * edge first, so the ring is somewhere else when it comes. Out of lights, it goes back up the road to have them put back.
 */
/** `late`: for the window's measure, the payload goes this many ticks after the bait, clear or not. */
export function spotStandIn(feeds = 3, delay = 0, late = -1, opts: { lag?: number } = {}): ((v: BeaconBotView) => Act) & { baits: number; pushes: number } {
  const road = standIn("push", feeds, false, true, opts);
  let bait: number | null = null;
  let restock = false;
  let lastPull: { id: number; d: number; at: XY } | null = null;
  /** The sleeping light it is on its way to wake. */
  let waking: number | null = null;
  /** When the bait went, and the one it was meant to draw. */
  let baitAt = -99, eaterSlot = -1;
  /** A tile it steps to so as to come back facing out. */
  let turnVia: XY | null = null;
  /** How far from the post a bait must land: well inside the line (set each tick). */
  let landWithin = 0;
  const self = Object.assign((v0: BeaconBotView): Act => {
    if (v0.tick < delay) return null;
    if (!road.roadDone(v0)) return road(v0);
    const a = road.cold(v0, decide(v0));
    if (!a?.to) return a;
    // Never a step into one of their paths (as the careful player).
    const me = v0.rook, d = dist(me, a.to);
    if (d < 0.5) return a;
    const step = { x: me.x + (a.to.x - me.x) / d, y: me.y + (a.to.y - me.y) / d };
    const near = v0.hungry.filter((h) => dist(step, h) < B.hungry.body + 1 && dist(step, h) < dist(me, h)).sort((p, q) => dist(me, p) - dist(me, q))[0];
    if (!near) return a;
    const out = unit(near, me);
    return { ...a, to: tile({ x: me.x + out.x * 2, y: me.y + out.y * 2 }) };
  }, { baits: 0, pushes: 0 });
  return self;

  function decide(v: BeaconBotView): Act {
    if (v.lost || v.end) return (bait = null), null;
    const me = v.rook, inGather = me.x > B.road.x1;
    const ringR = Math.max(v.ringR, v.ringNext), line = ringR + B.hungry.smell, safeR = ringR + B.hungry.body + 3;
    const out = unit(P, me), facingOut = v.face.x * out.x + v.face.y * out.y >= -0.2;
    // Done: home, the shard open on the road.
    if (v.fed && v.feeds >= feeds) return { to: inGather ? { x: B.road.x1, y: B.road.mid - 2 } : { x: 1, y: B.road.mid - 2 }, shard: false };
    const sleepingHere = v.sleeping.filter((q) => inGatherX(q.x));
    const awake = v.lights.filter((l) => inGatherX(l.x));
    // Out of lights: back up the road past the last post, so they are put back.
    if (restock && !inGather && me.x <= B.posts[B.posts.length - 1]![0]) restock = false;
    if (!restock && !sleepingHere.length && awake.length < 2 && !awake.some((l) => l.flying)) restock = true;
    if (restock) return { to: { x: B.posts[B.posts.length - 1]![0] - 1, y: B.road.mid }, shard: false };
    if (!inGather) return { to: { x: B.road.x1 + 3, y: B.road.mid }, shard: false };
    if (v.hungry.some((h) => h.state === "hunt")) return { to: tile({ x: me.x + out.x * 3, y: me.y + out.y * 3 }), shard: false };
    if (awake.some((l) => l.flying && l.id !== bait)) return { shard: false };
    // The bait, once sent: from behind the payload, push it straight when its way is clear.
    const lying = awake.filter((l) => l.id !== bait);
    if (bait !== null && !awake.some((l) => l.id === bait)) bait = null;
    if (bait !== null) {
      const pay = lying.filter((l) => fromPost(l) > line - 0.5).sort((p, q) => dist(p, me) - dist(q, me))[0];
      if (!pay) return (bait = null), { shard: false };
      const from = pushSpot(pay, "straight", me);
      if (!from) return (bait = null), { shard: false };
      if (from.x !== me.x || from.y !== me.y) return go(from, me, safeR);
      // Once one has left the ring for the bait (it keeps to it), push when the way is clear: the one at the bait counted as free
      // again once it has eaten.
      // Straight after the bait, the one it draws is left out (it is on its way to the bait); later, all of them, the one at the
      // bait counted as free once it has eaten.
      const soon = v.tick - baitAt <= 4;
      if (late >= 0 ? v.tick - baitAt >= late : clearPush(v, pay, soon ? eaterSlot : -1)) return (bait = null), self.pushes++, { push: pay.id, shard: false };
      return { shard: false };
    }
    // Two awake out past the line: the payload (b) the one nearest the post, the bait (a) the one nearest it.
    const outside = lying.filter((l) => fromPost(l) > line + 0.3);
    if (outside.length < 2) {
      // Wake the nearest asleep (the plant last), from its outer side, facing out.
      // The nearest, counting what it would take to carry it in to the line (so the pair by the line comes first).
      const cost = (q: XY) => dist(q, me) + 2 * Math.max(0, fromPost(q) - line - 2);
      const s = sleepingHere.find((q) => q.id === waking) ?? sleepingHere.filter((q) => !(q.x === PLANT[0] && q.y === PLANT[1])).sort((p, q) => cost(p) - cost(q))[0] ?? sleepingHere[0];
      waking = s?.id ?? null;
      if (!s) {
        // None asleep: bring in one that is awake but inside the line? Leave it; go back up for more.
        restock = true;
        return { shard: false };
      }
      const w = wakeSpot(s, me);
      if (turnVia && me.x === turnVia.x && me.y === turnVia.y) turnVia = null;
      if (turnVia) return { to: turnVia, shard: false };
      if (w.x !== me.x || w.y !== me.y) return go(w, me, safeR);
      // There: open, unless the beam would fall across the ring; then a step out and back to face out.
      const toP = Math.atan2(P.y - me.y, P.x - me.x), fa = Math.atan2(v.face.y, v.face.x), dP = fromPost(me);
      let off = Math.abs(fa - toP);
      if (off > Math.PI) off = 2 * Math.PI - off;
      const ringHalf = dP > ringR + B.hungry.size ? Math.asin(Math.min(1, (ringR + B.hungry.size) / dP)) : Math.PI;
      if (facingOut || dP - ringR - B.hungry.size > B.hungry.see || off > (B.shard.cone * Math.PI) / 180 + ringHalf) return { shard: true };
      // Facing in: open for a moment when none of them is in the beam's way.
      const inBeam = v.hungry.some((h) => {
        const d = dist(h, me);
        let o = Math.abs(Math.atan2(h.y - me.y, h.x - me.x) - fa);
        if (o > Math.PI) o = 2 * Math.PI - o;
        return d - B.hungry.size / 2 <= B.hungry.see && o <= (B.shard.cone * Math.PI) / 180 + Math.atan2(B.hungry.size / 2 + 1, d);
      });
      if (!inBeam) return { shard: true };
      // Turn round: a step in, and back out to here facing out.
      const inner = tile({ x: me.x - out.x * 1.2, y: me.y - out.y * 1.2 });
      if (BEACON_ROWS[inner.y]?.[inner.x] === "." && fromPost(inner) > safeR) turnVia = inner;
      return { shard: false };
    }
    const b = outside.slice().sort((p, q) => fromPost(p) - fromPost(q))[0]!;
    const a = outside.filter((l) => l.id !== b.id).sort((p, q) => dist(p, b) - dist(q, b))[0]!;
    // The other is far off, and one asleep is nearer b: wake that one for the bait instead.
    const nearB = sleepingHere.filter((q) => !(q.x === PLANT[0] && q.y === PLANT[1]) && dist(q, b) < dist(a, b) - 6).sort((p, q) => dist(p, b) - dist(q, b))[0];
    if (nearB && waking === null) waking = nearB.id;
    if (waking !== null && sleepingHere.some((q) => q.id === waking)) {
      const sq = sleepingHere.find((q) => q.id === waking)!;
      const w = wakeSpot(sq, me);
      if (w.x !== me.x || w.y !== me.y) return go(w, me, safeR);
      return facingOut ? { shard: true } : { to: tile({ x: me.x + out.x * 1.5, y: me.y + out.y * 1.5 }), shard: false };
    }
    waking = null;
    const ub = unit(P, b);
    landWithin = line - 0.7;
    // b a little out past the line.
    const wantB = line + 2.2;
    if (fromPost(b) > wantB + 2.5 || fromPost(b) < line + 0.8) return carry(b, tile({ x: P.x + ub.x * wantB, y: P.y + ub.y * wantB }), me);
    // One spot to push both from: a at a slant, landing well inside the line, on the side they come round from, and well off b's
    // way in; b straight. If a has none, bring it beside b where it has one.
    const A = oneSpot(a, b, me, ringR);
    if (!A) {
      let T: XY | null = null, td = 1e9;
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -4; dx <= 4; dx++) {
          const q = { x: Math.round(b.x) + dx, y: Math.round(b.y) + dy };
          if ((!dx && !dy) || BEACON_ROWS[q.y]?.[q.x] !== "." || fromPost(q) < line + 0.3 || fromPost(q) > line + 3.5 || !oneSpot(q, b, me, ringR)) continue;
          if (dist(q, a) < td) (td = dist(q, a)), (T = q);
        }
      if (T) return carry(a, T, me);
      // No room for a beside it here: b to the usual distance out, or round a little toward where he comes in.
      if (Math.abs(fromPost(b) - wantB) > 1.6) return carry(b, tile({ x: P.x + ub.x * wantB, y: P.y + ub.y * wantB }), me);
      const tb = Math.atan2(b.y - P.y, b.x - P.x) + (Math.sin(Math.atan2(b.y - P.y, b.x - P.x)) > 0 ? 0.25 : -0.25);
      return carry(b, tile({ x: P.x + Math.cos(tb) * wantB, y: P.y + Math.sin(tb) * wantB }), me);
    }
    if (A.x !== me.x || A.y !== me.y) return go(A, me, safeR);
    // The bait goes when a push of b a moment from now would be clear but for the one it will draw.
    const land = { x: a.x + ((a.x - me.x) / dist(a, me)) * B.push.slant, y: a.y + ((a.y - me.y) / dist(a, me)) * B.push.slant };
    const eater = v.hungry.filter((h) => h.state !== "hunt").sort((p, q) => dist(p, land) - dist(q, land))[0];
    if (eater && clearPush(v, b, eater.slot, 1)) return (bait = a.id), (baitAt = v.tick), (eaterSlot = eater.slot), self.baits++, { push: a.id, shard: false };
    return { shard: false };
  }

  /**
   * The tile he can push both from, nearest him: b straight in, a at a slant (30 to 65 degrees off the post) so it lands on the
   * side they come round from, inside the line but out of their reach on the ring, and at least `wide` tiles off b's way in.
   */
  function oneSpot(a: XY, b: XY, me: XY, ringR: number, wide = 3.5): XY | null {
    let best: XY | null = null, bd = 1e9;
    const tb = Math.atan2(b.y - P.y, b.x - P.x), ub = unit(b, P);
    const offDeg = (from: XY, l: XY) => {
      let o = Math.atan2(l.y - from.y, l.x - from.x) - Math.atan2(P.y - l.y, P.x - l.x);
      while (o > Math.PI) o -= 2 * Math.PI;
      while (o < -Math.PI) o += 2 * Math.PI;
      return Math.abs((o * 180) / Math.PI);
    };
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const q = { x: Math.round(b.x) + dx, y: Math.round(b.y) + dy };
        if (BEACON_ROWS[q.y]?.[q.x] !== "." || fromPost(q) < fromPost(b) + 0.5) continue;
        const da = dist(q, a), db = dist(q, b);
        if (da < 0.9 || da > B.push.reach || db < 0.9 || db > B.push.reach) continue;
        if (offDeg(q, b) > B.push.aim - 5) continue;
        const oa = offDeg(q, a);
        if (oa < 30 || oa > 65) continue;
        const land = { x: a.x + ((a.x - q.x) / da) * B.push.slant, y: a.y + ((a.y - q.y) / da) * B.push.slant };
        let up = Math.atan2(land.y - P.y, land.x - P.x) - tb;
        while (up > Math.PI) up -= 2 * Math.PI;
        while (up < -Math.PI) up += 2 * Math.PI;
        const r = fromPost(land), lateral = Math.abs((land.x - b.x) * ub.y - (land.y - b.y) * ub.x);
        if (up > 0 || r > landWithin || r < ringR + B.hungry.size / 2 + B.hungry.eat - 0.5 || lateral < wide) continue;
        if (BEACON_ROWS[Math.round(land.y)]?.[Math.round(land.x)] !== ".") continue;
        // Nearest him, and the bait landing as far out as it can (the farther it draws one from the ring, the longer it is away).
        const score = dist(q, me) - 2 * r;
        if (score < bd) (bd = score), (best = q);
      }
    return best;
  }

  /** An open tile within the shard's pool of a sleeping light, on its outer side, nearest him. */
  function wakeSpot(s: XY, me: XY): XY {
    let best = tile(s), bd = 1e9;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const q = { x: s.x + dx, y: s.y + dy };
        if (BEACON_ROWS[q.y]?.[q.x] !== "." || dist(q, s) > 2.2 || dist(q, s) < 0.9 || fromPost(q) < fromPost(s)) continue;
        if (dist(q, me) < bd) (bd = dist(q, me)), (best = q);
      }
    return best;
  }

  /** A tile to push l from: within reach, open, and aimed straight at the post (under the push's aim) or at a slant (30 to 60 degrees). */
  function pushSpot(l: XY, kind: "straight" | "slant", me: XY, upstreamOf?: number, then?: XY): XY | null {
    let best: XY | null = null, bd = 1e9;
    const toP = Math.atan2(P.y - l.y, P.x - l.x);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const q = { x: Math.round(l.x) + dx, y: Math.round(l.y) + dy }, d = dist(q, l);
        if (d < 0.9 || d > B.push.reach || BEACON_ROWS[q.y]?.[q.x] !== "." || fromPost(q) < fromPost(l) - 0.5) continue;
        let off = Math.atan2(l.y - q.y, l.x - q.x) - toP;
        while (off > Math.PI) off -= 2 * Math.PI;
        while (off < -Math.PI) off += 2 * Math.PI;
        const deg = Math.abs((off * 180) / Math.PI);
        if (kind === "straight" ? deg > B.push.aim - 5 : deg < 30 || deg > 60) continue;
        if (upstreamOf !== undefined) {
          const k = B.push.slant / d, land = { x: l.x + (l.x - q.x) * k, y: l.y + (l.y - q.y) * k };
          let da = Math.atan2(land.y - P.y, land.x - P.x) - upstreamOf;
          while (da > Math.PI) da -= 2 * Math.PI;
          while (da < -Math.PI) da += 2 * Math.PI;
          if (da > 0) continue;
          // It must land well inside the line, where they notice it.
          if (fromPost(land) > landWithin) continue;
        }
        // A bait spot: near the spot the payload goes from (best the same tile), and wide, so it lands well off the payload's way.
        let s = dist(q, me);
        if (then) {
          const next = pushSpot(then, "straight", q);
          if (!next) continue;
          s = 0.3 * dist(q, me) + 2 * dist(q, next) - deg / 15;
        }
        if (s < bd) (bd = s), (best = q);
      }
    return best;
  }

  /** Pull it to him, step on toward the spot, pull again; at the spot, pull it in. A pull that brings it no nearer (something
   * between) sends him to a tile with a clear line to it that is nearer the spot. */
  function carry(l: { id: number; x: number; y: number }, spot: XY, me: XY): Act {
    const d = dist(l, me);
    const stuck = lastPull?.id === l.id && d >= lastPull.d - 0.01 && lastPull.at.x === me.x && lastPull.at.y === me.y;
    if (stuck) {
      let best: XY | null = null, bd = 1e9;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const q = { x: Math.round(l.x) + dx, y: Math.round(l.y) + dy }, dq = dist(q, l);
          if (dq < 1.9 || dq > 3.2 || BEACON_ROWS[q.y]?.[q.x] !== "." || !clearLine(l, q)) continue;
          const s = dist(q, spot);
          if (s < bd) (bd = s), (best = q);
        }
      lastPull = null;
      if (best && (best.x !== me.x || best.y !== me.y)) return { to: best, shard: false };
    }
    if (dist(me, spot) <= 0.5) return d <= B.pullReach ? ((lastPull = { id: l.id, d, at: { ...me } }), { pull: l.id, shard: false }) : { to: l, shard: false };
    if (d > B.pullReach) return { to: l, shard: false };
    if (d > B.glow - 0.3) return (lastPull = { id: l.id, d, at: { ...me } }), { pull: l.id, shard: false };
    lastPull = null;
    return { to: spot, shard: false };
  }
  /** No wreckage on the straight line between two points. */
  function clearLine(a: XY, b: XY) {
    const n = Math.ceil(dist(a, b) * 2);
    for (let i = 1; i < n; i++) {
      const x = Math.round(a.x + ((b.x - a.x) * i) / n), y = Math.round(a.y + ((b.y - a.y) * i) / n);
      if (BEACON_ROWS[y]?.[x] !== ".") return false;
    }
    return true;
  }
  /** Walk there, round the ring on a safe circle if the way runs through it. */
  function go(to: XY, me: XY, safeR: number): Act {
    if (!crosses(me, to, Math.min(safeR, fromPost(to) - 0.3))) return { to, shard: false };
    const a = Math.atan2(me.y - P.y, me.x - P.x), b = Math.atan2(to.y - P.y, to.x - P.x);
    let da = b - a;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    const r = Math.max(safeR + 1, fromPost(me)), na = a + Math.sign(da) * Math.min(Math.abs(da), 0.35);
    const step = tile({ x: P.x + Math.cos(na) * r, y: P.y + Math.sin(na) * r });
    if (step.x === me.x && step.y === me.y) return { to, shard: false };
    return { to: step, shard: false };
  }
}
