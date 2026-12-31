// The hunters' yard's stand-in player (tests only): it leads their leader through the three drills the way a player who has
// worked the yard out would. For each stretch it stands on the line from him through where he should go next, a little past
// him, with the lantern open, so he comes along that line; it keeps out of his gaze by stepping on as he closes; it never holds
// one opening past `maxOpen` (he gains while the light stays on him), shutting it a moment and stepping on before showing it
// again; it shuts it while it moves round to a new line (so he isn't dragged into a post), and with him on the mark.
import { HUNTERS as H, huntersOpen } from "../src/engine/hunters.js";
import type { HuntersAct, HuntersBotView, HuntersRoom } from "../src/server/hunters.js";

type XY = { x: number; y: number };
const d2 = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);

/** The stretches for each drill: the marks, and for the posts, the tile past the end of their line first. */
export const HUNTER_WAYS: XY[][] = [
  [{ x: H.drills[0]!.mark[0], y: H.drills[0]!.mark[1] }],
  [{ x: H.posts.x + 1, y: H.posts.y1 + 3 }, { x: H.drills[1]!.mark[0], y: H.drills[1]!.mark[1] }],
  [{ x: H.drills[2]!.mark[0], y: H.drills[2]!.mark[1] }],
];

/** Clear straight ground between two points (nothing he would stop at). */
export function clearLine(a: XY, b: XY) {
  const n = Math.ceil(d2(a, b) * 3);
  for (let i = 1; i < n; i++) if (!huntersOpen(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
  return true;
}

/** He is past the second fire, going on away from it. */
function passed(v: HuntersBotView) {
  if (!v.fire) return true;
  const m = HUNTER_WAYS[2]![0]!, f = v.fire;
  return d2(v.leader, m) < d2(f, m);
}

/** The open tile nearest `p`. */
function openNear(p: XY): XY {
  let best = { x: Math.round(p.x), y: Math.round(p.y) }, bd = Infinity;
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const x = Math.round(p.x) + dx, y = Math.round(p.y) + dy, d = Math.hypot(x - p.x, y - p.y);
      if (huntersOpen(x, y) && d < bd) (bd = d), (best = { x, y });
    }
  return best;
}

/**
 * `alwaysOpen`: never shuts the lantern. `slip`: a careless player, who now and then (that chance a tick, from `seed`) makes one
 * of three mistakes for a few seconds: stands still with the lantern open, shuts it and dithers, or runs on far ahead.
 */
export function huntersStandIn(opts: { alwaysOpen?: boolean; slip?: number; seed?: number; maxOpen?: number; rest?: number } = {}) {
  let drill = -1, k = 0, s = opts.seed || 1, slip: { kind: number; left: number; to: XY } | null = null, open = 0, rest = 0;
  const maxOpen = opts.maxOpen ?? 99, restFor = opts.rest ?? 2;
  const rnd = () => ((s = (s * 48271) % 2147483647), s / 2147483647);
  const stats = { shut: 0, open: 0, slips: 0 };
  const bot = (v: HuntersBotView, _room: HuntersRoom): HuntersAct => {
    if (v.end || v.beat) return { stop: true, lantern: opts.alwaysOpen ? true : false };
    if (!slip && opts.slip && rnd() < opts.slip) {
      const o = v.leader, kind = Math.floor(rnd() * 3);
      const way = HUNTER_WAYS[v.drill]!, T = way[way.length - 1]!, d = d2(o, T) || 1;
      slip = { kind, left: 3 + Math.floor(rnd() * 6), to: openNear({ x: o.x + ((T.x - o.x) / d) * 9, y: o.y + ((T.y - o.y) / d) * 9 }) };
      stats.slips++;
    }
    if (slip) {
      const m = slip;
      if (--m.left <= 0) slip = null;
      if (m.kind === 0) return { stop: true, lantern: true };
      if (m.kind === 1) return { stop: true, lantern: false };
      return { to: m.to, lantern: true };
    }
    const o = v.leader, me = v.rook;
    if (v.drill !== drill || o.mode === "home") (drill = v.drill), (k = 0);
    const ways = HUNTER_WAYS[v.drill]!;
    while (k < ways.length - 1 && d2(o, ways[k]!) <= 0.8) k++;
    const T = ways[k]!, last = k === ways.length - 1, dT = d2(o, T);
    open = v.lantern ? open + 1 : 0;
    const shut = (to?: XY): HuntersAct => (stats.shut++, to ? { to, lantern: !!opts.alwaysOpen } : { stop: true, lantern: !!opts.alwaysOpen });
    // On the mark: shut, and stand.
    if (last && dT <= H.reach - 0.15) return shut();
    const u = { x: (T.x - o.x) / (dT || 1), y: (T.y - o.y) / (dT || 1) };
    const at = (g: number) => openNear({ x: o.x + u.x * g, y: o.y + u.y * g });
    // How far ahead of him to keep: near the second fire, as near to him as the fire is (else he takes it).
    const f = v.fire, dF = f ? d2(o, f) : Infinity, nearFire = dF <= H.fire.near + 1.5;
    const far = nearFire ? Math.max(2.8, Math.min(3.2, dF - 0.4)) : 4.2, close = 2.4;
    const dR = d2(o, me);
    const ahead = (me.x - o.x) * u.x + (me.y - o.y) * u.y > dR * Math.cos((25 * Math.PI) / 180);
    if (!ahead || !clearLine(o, me)) return shut(at(Math.max(close + 0.6, Math.min(far, 3.4))));
    // He gains while the light stays on him: hide it a moment before he does, and step on. By the second fire, one fresh opening
    // has to carry him past it: hide it just before he comes near, then keep it on him (a little longer) until he is by.
    const inZone = dF <= H.fire.near + 0.3, before = !inZone && dF <= H.fire.near + 2 && open >= 2 && !passed(v);
    if (!opts.alwaysOpen && (rest > 0 || open >= (inZone ? maxOpen + 1 : maxOpen) || before)) {
      if (rest <= 0) rest = restFor;
      rest--;
      return shut(at(far));
    }
    stats.open++;
    if (dR < close || dR > H.leader.see - 1 || (nearFire && dR > dF - 0.2)) return { to: at(dR < close || !nearFire ? far : Math.max(close + 0.3, dF - 0.6)), lantern: true };
    return { stop: true, lantern: true };
  };
  return { bot, stats };
}
