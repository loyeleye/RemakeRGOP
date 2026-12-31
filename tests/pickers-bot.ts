// A stand-in player for the pickers' quarter rough (server/pickers.ts): it plays the field the way the brief means it to be
// played. It leads the pickers to the lit way's front, then lights the way on toward the next find: a sleeping light woken and
// pulled into line, or, when there is none left worth fetching, a light taken up from behind them and brought forward. It
// counts each light brought from behind, and how often they froze.

import { PICKERS, PICKER_FINDS, pickersOpen } from "../src/engine/pickers.js";
import type { PickersAct, PickersBotView, PickersRoom } from "../src/server/pickers.js";

const P = PICKERS, W = P.w, H = P.h;
type XY = { x: number; y: number };
const d2 = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);

/** Steps over open ground from (gx, gy) to every tile (8 ways, no corner cutting). */
function geo(gx: number, gy: number): Float32Array {
  const dist = new Float32Array(W * H).fill(Infinity), s = gy * W + gx;
  dist[s] = 0;
  const q = [s];
  for (let i = 0; i < q.length; i++) {
    const c = q[i]!, cx = c % W, cy = (c - cx) / W;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (!pickersOpen(nx, ny) || (dx && dy && (!pickersOpen(nx, cy) || !pickersOpen(cx, ny)))) continue;
        const n = ny * W + nx, nd = dist[c]! + 1;
        if (nd < dist[n]!) (dist[n] = nd), q.push(n);
      }
  }
  return dist;
}
const geoCache = new Map<string, Float32Array>();
const geoTo = (x: number, y: number) => {
  const k = `${x},${y}`;
  let m = geoCache.get(k);
  if (!m) geoCache.set(k, (m = geo(x, y)));
  return m;
};
/** A clear straight line between two points (the staff's line of sight, near enough). */
function clear(a: XY, b: XY) {
  const n = Math.ceil(d2(a, b) * 3);
  for (let i = 1; i < n; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / n), y = Math.round(a.y + ((b.y - a.y) * i) / n);
    if (!pickersOpen(x, y)) return false;
  }
  return true;
}

/**
 * Where to head for `to` this tick, the way a careful player would: over lit ground as far as it goes, then the shortest dark
 * leg, and only with the warmth for it (else wait on the lit ground's nearest edge to warm up).
 */
function route(room: PickersRoom, v: PickersBotView, to: XY, darkOk = 0): XY {
  const me = v.rook, G = geoTo(Math.round(to.x), Math.round(to.y));
  const from = room.litWay(me.x, me.y);
  const here = Math.round(me.y) * W + Math.round(me.x);
  if (from[here] === -2) {
    // In the dark: straight on if the warmth holds, else back to the nearest lit ground.
    const back = nearestLit(room, me), left = v.warmth * 10;
    if (G[here]! - darkOk <= left - 1 || d2(back, me) >= left) return to;
    // On to lit ground nearer the goal, if the warmth reaches it, else back.
    const H2 = geoTo(Math.round(me.x), Math.round(me.y)), L = room.litGround();
    let hop = -1;
    for (let i = 0; i < W * H; i++) if (L[i] === 1 && G[i]! < G[here]! && (hop < 0 || H2[i]! < H2[hop]!)) hop = i;
    return hop >= 0 && H2[hop]! <= left - 0.5 ? { x: hop % W, y: (hop - (hop % W)) / W } : back;
  }
  // The lit tile from which the dark leg is shortest (or the goal itself, if lit and on this way).
  let best = -1;
  for (let i = 0; i < W * H; i++) if (from[i] !== -2 && (best < 0 || G[i]! < G[best]! - 1e-6)) best = i;
  const bx = best % W, by = (best - bx) / W;
  if (best === here) {
    const leg = G[here]! - darkOk;
    if (leg <= 0 || leg <= v.warmth * 10 - 1.5) return to;
    // Or across a short dark gap onto other lit ground nearer the goal.
    const H2 = geoTo(Math.round(me.x), Math.round(me.y)), L = room.litGround();
    let hop = -1;
    for (let i = 0; i < W * H; i++) if (L[i] === 1 && from[i] === -2 && G[i]! < G[here]! && (hop < 0 || H2[i]! < H2[hop]!)) hop = i;
    if (hop >= 0 && H2[hop]! <= v.warmth * 10 - 1.5) return { x: hop % W, y: (hop - (hop % W)) / W };
    return me; // warm up first
  }
  // Along the lit way to it: a step a few tiles on.
  const path: number[] = [];
  for (let c = best; c >= 0 && c !== here; c = from[c]!) path.push(c);
  const k = path[Math.max(0, path.length - 4)] ?? best;
  return { x: k % W, y: (k - (k % W)) / W };
}

export interface PickersStats {
  fromBehind: number;
  fromBehindOut: number;
  fromBehindBack: number;
  woke: number;
}

export function pickersStandIn(opts: { slack?: number } = {}) {
  const stats: PickersStats & { why?: string } = { fromBehind: 0, fromBehindOut: 0, fromBehindBack: 0, woke: 0 };
  let job: { light: number; sleeping: boolean; to: XY; stand: XY | null; since: number } | null = null;
  const slack = opts.slack ?? 0.5;
  // Lights he went cold going for, and when he'll try them again.
  const bad = new Map<number, number>();
  let was: XY | null = null;
  const bot = (v: PickersBotView, room: PickersRoom): PickersAct => {
    if (v.end || v.lost) return null;
    const me = v.rook, lead = v.pickers[0]!;
    // Sent back to the lamp (out of warmth): that light was too far into the dark for now.
    if (was && d2(was, me) > 3 && job) (bad.set(job.light, v.tick + 300), (job = null));
    was = { ...me };
    const ok = (id: number) => (bad.get(id) ?? 0) <= v.tick;
    const walk = (to: XY, darkOk = 0): PickersAct => {
      const n = route(room, v, to, darkOk);
      return Math.round(me.x) === Math.round(n.x) && Math.round(me.y) === Math.round(n.y) ? { stop: true, lantern: false } : { to: n, lantern: false };
    };
    if (v.mode === "wait" || v.mode === "back") return job && v.mode === "back" ? ((job = null), walk(lead)) : walk({ x: lead.x + 1, y: lead.y });
    // The goal: the next find out along the field, or across to the rack lamp with all of it.
    const find = v.finds[0];
    const homeward = !(find && v.carrying + v.home < PICKER_FINDS.length);
    const goal: XY = !homeward ? { x: find!.x, y: find!.y } : { x: P.rack.at[0], y: P.rack.at[1] };
    const G = geoTo(Math.round(goal.x), Math.round(goal.y));
    const gd = (p: XY) => G[Math.round(p.y) * W + Math.round(p.x)]!;
    // Their lit way, its front (the reached tile nearest the goal by the ground's way), and whether it reaches the goal.
    const from = room.litWay(lead.x, lead.y);
    let front = -1;
    for (let i = 0; i < W * H; i++) if (from[i] !== -2 && (front < 0 || G[i]! < G[front]!)) front = i;
    const F = { x: front % W, y: (front - (front % W)) / W };
    const there = homeward ? gd(F) <= P.rack.r - 1 : gd(F) <= 1;
    // Loading or frozen: keep the ground under them lit (a frozen one: bring the nearest light that isn't under another to it).
    if (v.mode === "load") return job ? carry(v, room) : walk(!room.litAt(me.x, me.y) ? nearestLit(room, me) : me.x === lead.x && me.y === lead.y ? { x: lead.x + 1, y: lead.y } : me);
    if (v.mode === "frozen") {
      const cold = v.pickers.find((p) => !room.litAt(p.x, p.y)) ?? lead;
      const spare = v.lights.filter((l) => !v.pickers.some((p) => p !== cold && d2(p, l) <= P.light.r + 0.5)).sort((a, b) => d2(a, cold) - d2(b, cold))[0];
      if (spare) job = { light: spare.id, sleeping: false, to: { x: Math.round(cold.x), y: Math.round(cold.y) }, stand: null, since: v.tick };
    }
    if (job) return carry(v, room);
    // Cut off from them by more dark than the warmth crosses: take a light along as a bridge, to the edge of their way nearest him.
    {
      const aim = there ? goal : F, n = route(room, v, aim);
      if (Math.round(n.x) === Math.round(me.x) && Math.round(n.y) === Math.round(me.y) && v.warmth >= 0.99 && from[Math.round(me.y) * W + Math.round(me.x)] === -2) {
        let edge = -1;
        for (let i = 0; i < W * H; i++) if (from[i] !== -2 && (edge < 0 || d2({ x: i % W, y: (i - (i % W)) / W }, me) < d2({ x: edge % W, y: (edge - (edge % W)) / W }, me))) edge = i;
        const bridge = v.lights.filter((l) => !l.held && ok(l.id) && !v.pickers.some((p) => d2(p, l) <= P.light.r + 0.5)).sort((a, b) => d2(a, me) - d2(b, me))[0];
        if (edge >= 0 && bridge && d2(bridge, me) <= P.light.r + 4) {
          job = { light: bridge.id, sleeping: false, to: { x: edge % W, y: (edge - (edge % W)) / W }, stand: null, since: v.tick };
          return carry(v, room);
        }
        // Or wake a sleeping one where it lies, one he can reach, the nearest to them: it lights his way on.
        const mine = room.litWay(me.x, me.y), E = { x: edge % W, y: (edge - (edge % W)) / W };
        let wake: { id: number; x: number; y: number } | null = null, wd = Infinity;
        for (const sl of v.sleeping) {
          if (!ok(sl.id)) continue;
          const S = geoTo(sl.x, sl.y);
          let leg = Infinity;
          for (let i = 0; i < W * H; i++) if (mine[i] !== -2 && S[i]! < leg) leg = S[i]!;
          if (leg - P.light.wake > 8.5) continue;
          const dd = d2(sl, E);
          if (dd < wd) (wd = dd), (wake = sl);
        }
        if (wake) {
          job = { light: wake.id, sleeping: true, to: { x: wake.x, y: wake.y }, stand: null, since: v.tick };
          return carry(v, room);
        }
      }
    }
    // Lead them on: to the goal if their way reaches it, else to its front.
    stats.why = `F=${F.x},${F.y} gdF=${gd(F)} gdLead=${gd(lead)} there=${there}`;
    // Their way reaches it: he waits on its lit edge by the goal (they come to the edge nearest him), not out in the dark.
    // Once they are at that edge and still short of it, he steps out onto it for them to come the last bit.
    if (there) return walk(room.litAt(goal.x, goal.y) || d2(lead, F) <= 1.5 ? goal : F);
    if (gd(lead) > gd(F) + 2.5) return walk(F);
    // Light the way on: a spot past the front, toward the goal, whose circle meets the way.
    // A light there joins their way: some tile of its circle is next to a tile of the way.
    const meets = (cx: number, cy: number) => {
      for (let y = cy - P.light.r; y <= cy + P.light.r; y++)
        for (let x = cx - P.light.r; x <= cx + P.light.r; x++) {
          if (!pickersOpen(x, y) || Math.hypot(x - cx, y - cy) > P.light.r) continue;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !(dx && dy) && from[(y + dy) * W + x + dx] !== -2) return true;
        }
      return false;
    };
    // ...and still does a tile off (a pulled light stops beside him, not on the spot).
    const near = (cx: number, cy: number) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (pickersOpen(cx + dx, cy + dy) && !meets(cx + dx, cy + dy)) return false;
      return true;
    };
    let T: XY | null = null;
    for (let y = F.y - 5; y <= F.y + 5; y++)
      for (let x = F.x - 5; x <= F.x + 5; x++) {
        if (!pickersOpen(x, y) || Math.hypot(x - F.x, y - F.y) > P.light.r + 1.5 || !near(x, y)) continue;
        if (!T || G[y * W + x]! < gd(T)) T = { x, y };
      }
    if (!T) return walk(F);
    // A light for it: one that no picker stands in, and whose going doesn't cut their way to the front (or a sleeping one).
    // A light is under them if one of them stands where only it lights the ground (a second light on the same ground is spare).
    const litBut = (x: number, y: number, but: number) =>
      (x <= P.quarter && y >= P.q0 && y <= P.q1) || Math.hypot(x - P.lamp.at[0], y - P.lamp.at[1]) <= P.lamp.r || Math.hypot(x - P.rack.at[0], y - P.rack.at[1]) <= P.rack.r || v.lights.some((o) => o.id !== but && Math.hypot(x - o.x, y - o.y) <= P.light.r);
    const under = (l: XY & { id: number }) =>
      v.pickers.some((p) => {
        // With a step's slack round each of them: they are walking.
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = Math.round(p.x) + dx, y = Math.round(p.y) + dy;
          if ((dx || dy) && slack <= 0) continue;
          if (pickersOpen(x, y) && Math.hypot(x - l.x, y - l.y) <= P.light.r && !litBut(x, y, l.id)) return true;
        }
        return false;
      });
    const cand: { id: number; sleeping: boolean; cost: number; behind: boolean }[] = [];
    // A sleeping one only if the warmth carries him to it from the lit ground he can walk.
    const mine = room.litWay(me.x, me.y);
    for (const s of v.sleeping) {
      if (!ok(s.id)) continue;
      const S = geoTo(s.x, s.y);
      let leg = Infinity;
      for (let i = 0; i < W * H; i++) if (mine[i] !== -2 && S[i]! < leg) leg = S[i]!;
      if (leg - P.light.wake <= 8.5) cand.push({ id: s.id, sleeping: true, cost: d2(me, s) + d2(s, T) + 4, behind: false });
    }
    for (const l of v.lights) {
      if (l.held || under(l) || d2(l, T) < 1.5) continue;
      // Ahead of them on the way (nearer the goal than they are): keep it.
      if (gd(l) < gd(lead) || !ok(l.id)) continue;
      // And only if he can get to its circle from the lit ground he can walk.
      const S = geoTo(Math.round(l.x), Math.round(l.y));
      let leg = Infinity;
      for (let i = 0; i < W * H; i++) if (mine[i] !== -2 && S[i]! < leg) leg = S[i]!;
      if (leg - P.light.r > 8.5) continue;
      cand.push({ id: l.id, sleeping: false, cost: d2(me, l) + d2(l, T), behind: true });
    }
    cand.sort((a, b) => a.cost - b.cost);
    const c = cand[0];
    stats.why += ` T=${T.x},${T.y} cand=${cand.length}`;
    if (!c) return walk(F);
    if (c.behind) (stats.fromBehind++, homeward ? stats.fromBehindBack++ : stats.fromBehindOut++);
    if (c.sleeping) stats.woke++;
    job = { light: c.id, sleeping: c.sleeping, to: T, stand: null, since: v.tick };
    return carry(v, room);
  };

  /** The job in hand: fetch the light (waking it if asleep), then pull it, a reach at a time, to its spot. */
  function carry(v: PickersBotView, room: PickersRoom): PickersAct {
    const j = job!, me = v.rook;
    if (v.tick - j.since > 400) return (job = null), { stop: true };
    const s = v.sleeping.find((q) => q.id === j.light);
    if (s) {
      // Over lit ground, then the dark leg if the warmth will carry him to it (waking it lights him).
      // The lantern only to wake it (Ladi's lantern rule: always seen, and the road's meter fills while it's open).
      return { to: route(room, v, { x: s.x, y: s.y }, P.light.wake), lantern: d2(me, s) <= P.light.wake + 1 };
    }
    const l = v.lights.find((q) => q.id === j.light);
    if (!l) return (job = null), null;
    // A pulled light stops beside him: beside its spot is close enough.
    if (d2(l, j.to) <= 1.6) return (job = null), { stop: true, lantern: false };
    // Where to stand: on the way from the light to its spot, as far on as the staff reaches it with a clear line.
    const T = geoTo(j.to.x, j.to.y), at = (p: XY) => T[Math.round(p.y) * W + Math.round(p.x)]!;
    if (!j.stand || (d2(l, j.stand) <= 1.5 && !(j.stand.x === j.to.x && j.stand.y === j.to.y))) {
      let best: XY | null = null;
      // A short pull at a time (4 tiles): he is never more than a step outside the light's own circle while it comes.
      const R = 4;
      for (let y = Math.round(l.y) - R; y <= Math.round(l.y) + R; y++)
        for (let x = Math.round(l.x) - R; x <= Math.round(l.x) + R; x++) {
          if (!pickersOpen(x, y) || (x === l.x && y === l.y) || d2(l, { x, y }) > R + 0.01 || !clear(l, { x, y })) continue;
          if (v.pickers.some((p) => Math.round(p.x) === x && Math.round(p.y) === y)) continue;
          if (!best || T[y * W + x]! < at(best)) best = { x, y };
        }
      const next = best ?? j.to;
      // No better place to pull it from: it is as near its spot as it gets.
      // No better place to pull it from: from its spot itself, and if that is where he already is, it is as near as it gets.
      if (j.stand && next.x === j.stand.x && next.y === j.stand.y) {
        if (j.stand.x === j.to.x && j.stand.y === j.to.y) return (job = null), { stop: true, lantern: false };
        j.stand = { ...j.to };
      } else j.stand = next;
    }
    const st = j.stand;
    if (Math.round(me.x) !== st.x || Math.round(me.y) !== st.y) return { to: st, lantern: false };
    // Pulling in the dark with the warmth running low: let go and warm up first.
    return v.held === j.light ? { lantern: false } : { pull: j.light, lantern: false };
  }
  /**
   * The lantern rule (Ladi, 31 Dec): his open lantern warms him. A careful player shuts it as soon as he can (the meter fills
   * while it's open), but opens it in the dark when he is running cold, rather than be taken by it.
   */
  const play = (v: PickersBotView, room: PickersRoom): PickersAct => {
    const a = bot(v, room);
    if (v.end || v.lost) return a;
    const cold = !room.litAt(v.rook.x, v.rook.y) && v.warmth < 0.5;
    return cold ? { ...(a ?? {}), lantern: true } : a;
  };
  return { bot: play, stats, job: () => job };
}

function nearestLit(room: PickersRoom, me: XY): XY {
  let best: XY = { x: P.lamp.at[0], y: P.lamp.at[1] };
  for (let y = Math.round(me.y) - 12; y <= Math.round(me.y) + 12; y++)
    for (let x = Math.round(me.x) - 12; x <= Math.round(me.x) + 12; x++) if (room.litAt(x, y) && d2({ x, y }, me) < d2(best, me)) best = { x, y };
  return best;
}
