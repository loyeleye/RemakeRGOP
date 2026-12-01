// Gameplay thread's circling bot for run 6's leap (scratch only): clear the hide, then keep the shard open and circle it to strike its back.
import { it } from "vitest";
import { RUN6 } from "../src/engine/wayside.js";
import { Run6Room, standIn, type WaysideBot, type WaysideBotView } from "../src/server/wayside.js";
import { Mover } from "../src/engine/board.js";

const N = Number(process.env.N ?? 40);
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function juker(r: Run6Room, o: { R: number; step: number; every: number; cover: boolean }): WaysideBot {
  let recover = false;
  return (v: WaysideBotView) => {
    if (o.every > 1 && v.tick % o.every) return null;
    const st = r.state as any, g = v.game, me = g.players.find((p) => p.id === 1)!, it = st.it, c = v.fire, b = g.board;
    const hide = { x: c.x + RUN6.v5.hide[0], y: c.y + RUN6.v5.hide[1] };
    const go = (to: { x: number; y: number }) => {
      let q = { x: Math.max(0, Math.min(b.width - 1, Math.round(to.x))), y: Math.max(0, Math.min(b.height - 1, Math.round(to.y))) };
      return { action: { kind: "walk" as const, to: q as never }, toggleRun: !me.run };
    };
    // Before it is in: pull lights off the hide (as the clear-first bot).
    if (!it && (st.v5?.hid >= 0 || st.v5?.tellAt >= 0)) {
      const bad = v.wisps.filter((w) => !w.asleep && !w.carried && !w.flying && d(w, hide) <= 6).sort((a, z) => d(a, hide) - d(z, hide))[0];
      if (bad) {
        if (!v.shard) return { shard: true };
        const held = me.action.kind === "staff" && me.action.wisp === bad.id;
        if (held && g.wisps[bad.id]!.target) return null;
        const dir = { x: c.x - bad.x, y: c.y - bad.y }, L = Math.hypot(dir.x, dir.y) || 1;
        for (const k of [5, 4, 3, 6, 2]) {
          const q = { x: Math.round(bad.x + (dir.x / L) * k), y: Math.round(bad.y + (dir.y / L) * k) };
          if (b.inside(q as never) && b.passable(q as never, Mover.Walker) && b.canSee(q as never, g.wisps[bad.id]!.pos)) {
            if (me.pos.x !== q.x || me.pos.y !== q.y) return go(q);
            return { action: { kind: "staff", wisp: bad.id }, toggleMode: me.mode !== "pull" };
          }
        }
      }
    }
    if (!it || st.v5?.bolt >= 0) return it ? null : standIn(v);
    // Struck: cover, then open again next go.
    if (st.v5?.struck && v.shard) return (recover = true), { shard: true };
    // Careful variant: cover when it gathers or its gaze is on.
    if (o.cover && (st.v5?.gather || st.v5?.gaze > 0 || st.v5?.look > 0)) return v.shard ? { shard: true } : go(me.pos);
    if (!v.shard) return { shard: true };
    const a = Math.atan2(me.pos.y - it.y, me.pos.x - it.x), off = wrap(a - it.face);
    if (d(me.pos, it) <= RUN6.strike.near + RUN6.offspring.size / 2 - 0.3 && Math.abs(off) >= ((RUN6.strike.behind + 10) * Math.PI) / 180) {
      r.strike();
    }
    // Circle toward its back, the short way.
    const next = a + Math.sign(off || 1) * o.step;
    return go({ x: it.x + Math.cos(next) * o.R, y: it.y + Math.sin(next) * o.R });
  };
}

function play(seed: number, o: Parameters<typeof juker>[1]) {
  const r = new Run6Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  r.bot = juker(r, o);
  let maxT = 0, leaps = 0, wasLeap = false;
  for (let i = 0; i < 800; i++) {
    r.onTick();
    const st = r.state as any;
    maxT = Math.max(maxT, st.v5?.tears ?? 0);
    const lp = !!st.v5?.leap;
    if (lp && !wasLeap) leaps++;
    wasLeap = lp;
    if (st.end) return { won: true, tears: maxT, leaps, why: null as string | null };
    if (st.closing >= 0 || st.saved >= 0) return { won: false, tears: maxT, leaps, why: st.saved >= 0 ? "fen" : st.why };
  }
  return { won: false, tears: maxT, leaps, why: "stalemate" };
}

it("run 6 juke bots", () => {
  const sets: [string, any, boolean][] = [
    ["circle at 4, leap off", { R: 4, step: 0.6, every: 1, cover: false }, false],
    ["circle at 4", { R: 4, step: 0.6, every: 1, cover: false }, true],
    ["circle at 5.5, leap off", { R: 5.5, step: 0.5, every: 1, cover: false }, false],
    ["circle at 5.5", { R: 5.5, step: 0.5, every: 1, cover: false }, true],
    ["circle at 4, covers on gather/gaze", { R: 4, step: 0.6, every: 1, cover: true }, true],
    ["circle at 4, every 2nd tick", { R: 4, step: 0.6, every: 2, cover: false }, true],
  ];
  const spin0 = RUN6.leap.spin;
  for (const [name, o, on] of sets) {
    RUN6.leap.spin = on ? spin0 : 9999;
    const res = Array.from({ length: N }, (_, s) => play(s + 1, o));
    const w = res.filter((x) => x.won).length;
    const why = res.filter((x) => !x.won).reduce((m: Record<string, number>, x) => ((m[x.why!] = (m[x.why!] ?? 0) + 1), m), {});
    const avg = (f: (x: any) => number) => (res.reduce((a, x) => a + f(x), 0) / res.length).toFixed(1);
    console.log(`JUKE ${name}: won ${w}/${N}, tears avg ${avg((x) => x.tears)}, leaps avg ${avg((x) => x.leaps)}, losses ${JSON.stringify(why)}`);
  }
  RUN6.leap.spin = spin0;
}, 1200000);
