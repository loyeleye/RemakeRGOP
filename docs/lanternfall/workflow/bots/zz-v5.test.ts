// Gameplay thread's bots for Part 2 run 6 v5 (scratch only): build the fire, pull lights off the hide, strike from behind.
import { it } from "vitest";
import { RUN6 } from "../src/engine/wayside.js";
import { Run6Room, standIn, type WaysideBot, type WaysideBotView } from "../src/server/wayside.js";
import { Mover } from "../src/engine/board.js";

const N = Number(process.env.N ?? 40);
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** opts: back = how far behind its centre he stands to strike; guard = how near the hide a light must be to pull it off first; every = acts every k ticks. */
function striker(r: Run6Room, o: { back: number; guard: number; every: number; flee: number }): WaysideBot {
  let opened = -1;
  return (v: WaysideBotView) => {
    if (o.every > 1 && v.tick % o.every) return null;
    const st = r.state as any, g = v.game, me = g.players.find((p) => p.id === 1)!, it = st.it, c = v.fire, b = g.board;
    const hide = { x: c.x + RUN6.v5.hide[0], y: c.y + RUN6.v5.hide[1] };
    const run = (to: { x: number; y: number }) => ({ action: { kind: "walk" as const, to: { x: Math.max(0, Math.min(b.width - 1, Math.round(to.x))), y: Math.max(0, Math.min(b.height - 1, Math.round(to.y))) } as never }, toggleRun: !me.run });
    // After it has struck or it is coming for him: cover and get away.
    if (it && v.shard && (st.v5?.struck || v.target === "rook") && opened >= 0 && v.tick - opened >= 1) return (opened = -1), { shard: true };
    // A light near the hide: pull it away first (standing, from the fire's side).
    if (st.v5?.hid >= 0 || st.v5?.tellAt >= 0) {
      const bad = v.wisps.filter((w) => !w.asleep && !w.carried && !w.flying && d(w, hide) <= o.guard).sort((a, z) => d(a, hide) - d(z, hide))[0];
      if (bad && (!it || d(it, me.pos) > (o as any).safe)) {
        if (!v.shard) return { shard: true };
        const held = me.action.kind === "staff" && me.action.wisp === bad.id;
        if (held && g.wisps[bad.id]!.target) return null;
        // Stand on the fire side of it, in reach and sight.
        const dir = { x: c.x - bad.x, y: c.y - bad.y }, L = Math.hypot(dir.x, dir.y) || 1;
        for (const k of [5, 4, 3, 6, 2]) {
          const q = { x: Math.round(bad.x + (dir.x / L) * k), y: Math.round(bad.y + (dir.y / L) * k) };
          if (b.inside(q as never) && b.passable(q as never, Mover.Walker) && b.canSee(q as never, g.wisps[bad.id]!.pos)) {
            if (me.pos.x !== q.x || me.pos.y !== q.y) return run(q);
            return { action: { kind: "staff", wisp: bad.id }, toggleMode: me.mode !== "pull" };
          }
        }
      }
    }
    if (!it || st.v5?.bolt >= 0) return it ? null : standIn(v);
    // It is in: stay covered and get behind it while it feeds.
    if (v.shard && v.target !== "rook") return { shard: true };
    const back = { x: it.x - Math.cos(it.face) * o.back, y: it.y - Math.sin(it.face) * o.back };
    const off = Math.abs(wrap(Math.atan2(me.pos.y - it.y, me.pos.x - it.x) - it.face));
    const dist = d(me.pos, it);
    if (!v.shard && dist <= RUN6.strike.near + RUN6.offspring.size / 2 - 0.3 && off >= ((RUN6.strike.behind + 15) * Math.PI) / 180 && v.target !== "rook" && it.eat !== undefined) return (opened = v.tick), { shard: true };
    if (dist < o.flee && off < Math.PI / 2) return run({ x: me.pos.x + (me.pos.x - it.x), y: me.pos.y + (me.pos.y - it.y) });
    return run(back);
  };
}

function play(seed: number, o: Parameters<typeof striker>[1]) {
  const r = new Run6Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  r.bot = striker(r, o);
  let maxT = 0, inAt = -1;
  for (let i = 0; i < 800; i++) {
    r.onTick();
    const st = r.state as any;
    maxT = Math.max(maxT, st.v5?.tears ?? 0);
    if (inAt < 0 && st.it) inAt = st.game.tick;
    if (st.end) return { won: true, tick: st.end.at, fire: st.game.scores[0]!, tears: maxT, why: null as string | null, exit: st.exit, inAt };
    if (st.closing >= 0 || st.saved >= 0) return { won: false, tick: st.game.tick, fire: st.game.scores[0]!, tears: maxT, why: st.saved >= 0 ? "fen" : st.why, exit: st.exit, inAt };
  }
  return { won: false, tick: -1, fire: 0, tears: maxT, why: "none (stalemate)", exit: "", inAt };
}

it("run 6 v5 bots", () => {
  const sets: [string, any][] = [
    ["clear first", { back: 3.5, guard: 6, every: 1, flee: 3, safe: 999 }],
    ["clear first, every 2nd tick", { back: 3.5, guard: 6, every: 2, flee: 3, safe: 999 }],
    ["clear first, every 3rd tick", { back: 3.5, guard: 6, every: 3, flee: 3, safe: 999 }],
    ["no guard", { back: 3.5, guard: 0, every: 1, flee: 3, safe: 7 }],
    ["guard while it is in, safe 7", { back: 3.5, guard: 6, every: 1, flee: 3, safe: 7 }],
  ];
  for (const [name, o] of sets) {
    const res = Array.from({ length: N }, (_, s) => play(s + 1, o));
    const w = res.filter((x) => x.won);
    const avg = (f: (x: (typeof res)[number]) => number, xs = res) => (xs.length ? xs.reduce((a, x) => a + f(x), 0) / xs.length : 0);
    const why = res.filter((x) => !x.won).reduce((m: Record<string, number>, x) => ((m[x.why!] = (m[x.why!] ?? 0) + 1), m), {});
    console.log(`V5 ${name}: won ${w.length}/${N} (A ${res.filter((x) => x.exit === "A" && x.won).length}/${res.filter((x) => x.exit === "A").length}), win at ${avg((x) => x.tick, w).toFixed(0)}, fire left ${avg((x) => x.fire, w).toFixed(1)}, tears avg ${avg((x) => x.tears).toFixed(1)}, in at ${avg((x) => x.inAt).toFixed(0)}, losses ${JSON.stringify(why)}`);
  }
}, 1200000);
