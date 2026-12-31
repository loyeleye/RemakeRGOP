// Stand-in players for the edge watch rough (server/edge.ts).
//
// `careful` checks the marks: it feeds the lamp that will drop below its low mark soonest, and banks into it only once there is
// room under the top mark for a whole bank; till then it holds the light at the post with the lantern shut. `lowest` always feeds
// the lowest lamp, banking as soon as the light is there: the brief says that one fails by overfilling.
// `lag` makes the careful one slower to start each job (seconds idle after a bank), for a sloppier player's numbers.

import { EDGE } from "../src/engine/edge.js";
import type { EdgeAct, EdgeBotView } from "../src/server/edge.js";

const L = EDGE.lamps;
type XY = { x: number; y: number };
const d2 = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const TICK = 0.6;

export interface EdgeStats {
  banks: number;
  jobs: number;
}

export function edgeStandIn(kind: "careful" | "lowest", opts: { lag?: number } = {}) {
  const stats: EdgeStats = { banks: 0, jobs: 0 };
  let job: { lamp: number; light: number } | null = null;
  let idleUntil = 0;
  let lastLevel: number[] = [];
  const bot = (v: EdgeBotView): EdgeAct => {
    if (v.end || v.lost) return (job = null), null;
    // A bank happened (a level jumped up): the job is done.
    v.lamps.forEach((l, i) => {
      if (lastLevel[i] !== undefined && l.level > lastLevel[i]! + 1) {
        stats.banks++;
        if (job?.lamp === i) (job = null), (idleUntil = v.tick + Math.round((opts.lag ?? 0) / TICK));
      }
    });
    lastLevel = v.lamps.map((l) => l.level);
    if (v.tick < idleUntil) return { lantern: false };
    if (job && !v.sleeping.some((s) => s.id === job!.light) && !v.lights.some((l) => l.id === job!.light)) job = null;
    if (!job) {
      const lamp =
        kind === "lowest"
          ? v.lamps.reduce((a, b) => (b.level < a.level ? b : a))
          : // The earliest to drop below its low mark (already under: now).
            v.lamps.reduce((a, b) => ((b.level - L.low) / b.sink < (a.level - L.low) / a.sink ? b : a));
      const P = { x: lamp.x, y: lamp.y };
      const free = v.lights.filter((l) => !l.held);
      const pick = [...free.map((l) => ({ id: l.id, d: d2(l, P) - 3 })), ...v.sleeping.map((s) => ({ id: s.id, d: d2(s, P) }))].sort((a, b) => a.d - b.d)[0];
      if (!pick) return { lantern: false };
      job = { lamp: lamp.i, light: pick.id };
      stats.jobs++;
    }
    const lamp = v.lamps[job.lamp]!, S = { x: lamp.x, y: lamp.y + 1 };
    const sl = v.sleeping.find((s) => s.id === job!.light);
    if (sl) return d2(sl, v.rook) <= EDGE.lantern.wake - 0.3 ? { lantern: true } : { to: sl, lantern: false };
    const l = v.lights.find((q) => q.id === job!.light)!;
    const at = (p: XY) => Math.round(v.rook.x) === p.x && Math.round(v.rook.y) === p.y;
    // The light is at the post: bank when there's room (careful), or at once (lowest).
    if (d2(l, lamp) <= EDGE.bank && at(S)) {
      const room = lamp.level + EDGE.add <= L.top;
      return { lantern: kind === "lowest" || room };
    }
    // Bring it: stand at the post if it's within the staff's reach, else 4 tiles on from it toward the post, and pull.
    let stand = S;
    if (d2(l, S) > EDGE.pullReach - 1) {
      const k = 4 / d2(l, S);
      stand = { x: Math.round(l.x + (S.x - l.x) * k), y: Math.round(l.y + (S.y - l.y) * k) };
      if (stand.y === EDGE.edgeY && L.x.includes(stand.x)) stand.y++;
    }
    // The lantern rule (Ladi, 31 Dec): it is always seen, so even the hasty one opens it only to wake and to bank.
    if (!at(stand)) return { to: stand, lantern: false };
    return v.held === l.id ? { lantern: false } : { pull: l.id, lantern: false };
  };
  return { bot, stats };
}
