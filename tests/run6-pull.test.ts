// Run 6's fight (RUN6.pull; Ladi made it the default on 31 Dec, replacing the old fight). The gameplay thread's six stand-ins, written before any
// numbers were reported (31 Dec): a careful player, one who strikes only at the fire, one who never banks, one who circles
// with the shard open, a greedy one, and one who does nothing after her line.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Mover } from "../src/engine/board.js";
import { CAMPS, RUN5, RUN6 } from "../src/engine/wayside.js";
import { Run6Room, standIn, type WaysideBot, type WaysideBotView } from "../src/server/wayside.js";

const ROOK = 1;

/** Whether the steady stand-ins make the opening move (on unless R6OPEN=0). */
const OPENING = { on: !!Number(process.env.R6OPEN ?? 1) };

type Kind = "careful" | "fire" | "nobank" | "nobankOpen" | "circle" | "greedy" | "idle";

/** Where it stands with its back to us: `back` tiles behind its back edge. */
function behindIt(v: WaysideBotView, back: number) {
  const it = v.it!, f = it.face ?? 0, d = RUN6.offspring.size / 2 + back, b = v.game.board;
  const want = { x: Math.round(it.x - Math.cos(f) * d), y: Math.round(it.y - Math.sin(f) * d) };
  let best = want, bd = Infinity;
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const q = { x: want.x + dx, y: want.y + dy };
      if (q.x < 0 || q.y < 0 || q.x >= b.width || q.y >= b.height || !b.passable(q, Mover.Walker)) continue;
      const dd = Math.hypot(dx, dy);
      if (dd < bd) (bd = dd), (best = q);
    }
  return best;
}

/** A stand-in for one of the six. Its counts: strikes, lights torn, and the tick it struck each time. */
function pullStandIn(kind: Kind) {
  let ang = 0;
  const held = { at: -99, open: false };
  const bot: WaysideBot = (v) => {
    const g = v.game, me = g.players.find((p) => p.id === ROOK)!, r6 = v.r6;
    if (kind === "idle") return v.shard ? { shard: true } : null;
    if (!v.it || !r6) return v.shard ? { shard: true } : null;
    const it = v.it, d = Math.hypot(it.x - me.pos.x, it.y - me.pos.y), run = !me.run;
    if (r6.bolt) return null;
    if (kind === "circle") {
      if (!v.shard) return { shard: true };
      ang += 0.25;
      const b = g.board, to = { x: Math.max(0, Math.min(b.width - 1, Math.round(it.x + Math.cos(ang) * 5))), y: Math.max(0, Math.min(b.height - 1, Math.round(it.y + Math.sin(ang) * 5))) };
      return { action: { kind: "walk", to }, toggleRun: run };
    }
    // The opening move (the gameplay thread's): while the boy's light is still out by the hide, it is the first thing it goes for.
    // Draw it off with the shard and get that light to the fire: push it with the shard open while it is well off, and cover and
    // keep off while it is near.
    const boy = r6.boy !== null ? v.wisps.find((w) => w.id === r6.boy && !w.asleep && !w.flying) : undefined;
    if (OPENING.on && kind !== "nobank" && boy && !r6.wound) {
      if (d > 11) return standIn({ ...v, it: undefined, wisps: [boy] });
      if (v.shard) return { shard: true };
      const ax = me.pos.x - it.x, ay = me.pos.y - it.y, al = Math.hypot(ax, ay) || 1, b = g.board;
      const to = { x: Math.max(0, Math.min(b.width - 1, Math.round(me.pos.x + (ax / al) * 4))), y: Math.max(0, Math.min(b.height - 1, Math.round(me.pos.y + (ay / al) * 4))) };
      return { action: { kind: "walk", to }, toggleRun: run };
    }
    // The wound is open: pull, two lights (the greedy one goes for the third), then cover.
    if (r6.wound) {
      const want = kind === "greedy" ? RUN6.pull.tears : 2;
      if (r6.torn >= want) return { shard: true };
      if (r6.pulling > 0) return null;
      if (r6.ring === 2) return { hit: true };
      return { action: { kind: "walk", to: behindIt(v, 1) }, toggleRun: run };
    }
    // It eats: get behind it with the shard shut, then show it.
    const target = kind !== "fire" || it.after === "brazier";
    if (it.eating && target && !r6.leap && !r6.away) {
      if (r6.ring === 1) return { shard: true };
      if (v.shard) return { shard: true };
      return { action: { kind: "walk", to: behindIt(v, 2) }, toggleRun: run };
    }
    // It is well off: bank the lights lying out, the shard open (they are heavy).
    const loose = v.wisps.filter((w) => !w.asleep && !w.carried && !w.flying);
    // Away after its far leap: bank while it rests, and shut the shard before it starts back (its glow lingers RUN6.shard.dim ticks).
    const resting = r6.restLeft > RUN6.shard.dim + 1 || (r6.leap && !r6.away);
    // Off its rest it banks only when it is 16 or more off, and once it has had to cover for it coming, it leaves it be for a while
    // (without that, opening at 16 and covering at once held it off for good on one seed).
    const far = !r6.away && d > 16 && v.tick - held.at > 15;
    if (kind !== "nobank" && kind !== "nobankOpen" && loose.length && (resting || far)) return (held.open = true), standIn({ ...v, it: undefined });
    if (held.open && v.shard && !resting) held.at = v.tick;
    held.open = false;
    if (v.shard) return { shard: true };
    // Otherwise keep well off it, the shard shut.
    if (d < 7) {
      const ax = me.pos.x - it.x, ay = me.pos.y - it.y, al = Math.hypot(ax, ay) || 1, b = g.board;
      const to = { x: Math.max(0, Math.min(b.width - 1, Math.round(me.pos.x + (ax / al) * 4))), y: Math.max(0, Math.min(b.height - 1, Math.round(me.pos.y + (ay / al) * 4))) };
      return { action: { kind: "walk", to }, toggleRun: run };
    }
    return null;
  };
  return bot;
}

/** One round with a stand-in, to its end: how it ended, when, and the strikes. */
function play(kind: Kind, seed: number) {
  const r = new Run6Room({ every: () => () => {} }, () => seed);
  const c = r.connect(() => {});
  c.message(JSON.stringify({ t: "hello" }));
  r.bot = pullStandIn(kind);
  let inAt = -1, caughtPulling = false, phase: string | null = null, awayFrom: number | null = null, awayTorn = 0, after: string | null = null, hideWhy: string | null = null;
  const banked: number[] = [], twoOf: { torn: number; banked: number }[] = [];
  for (let i = 0; i < 3000 && !r.state.end && !r.state.why; i++) {
    if (r.state.panels) c.message(JSON.stringify({ t: "panels", done: r.state.panels.n }));
    r.onTick();
    if (inAt < 0 && r.state.v5.inAt >= 0) inAt = r.state.v5.inAt;
    // Lights banked in each time it is away after a far leap.
    // From the far leap's tell to the end of its rest: what this wound tore, and how many of those reached the fire.
    const away = r.state.v5.rest >= 0 || r.state.v5.gather >= 0 || !!r.state.v5.leap;
    if (away && awayFrom === null) (awayFrom = r.state.game.scores[0]!), (awayTorn = r.state.v5.strikes.at(-1)?.torn ?? 0);
    else if (!away && awayFrom !== null) {
      const n = Math.max(0, r.state.game.scores[0]! - awayFrom);
      banked.push(n);
      if (awayTorn > 0) twoOf.push({ torn: awayTorn, banked: Math.min(n, awayTorn) });
      awayFrom = null;
    }
    // What drew it to the hide: the boy's dropped light, another light by the hide, or nothing left to eat.
    const it = r.state.it;
    if (it && r.state.v5.eye < 0) after = it.after;
    if (hideWhy === null && r.state.v5.eye >= 0 && !r.state.v5.caught) hideWhy = after === "hide" ? "nothing left" : after !== null && Number(after) === r.state.v5.dropped ? "the boy's light" : `another light (${after})`;
    if (r.state.v5.eye >= 0 && r.state.v5.wound) caughtPulling = true;
    // Where he was when its eye took him: pulling (the wound open), carrying (the shard open, a light on his staff), or elsewhere.
    if (phase === null && r.state.v5.eye >= 0) {
      const me = r.state.game.players.find((p) => p.id === ROOK)!;
      phase = r.state.v5.wound ? "pulling" : me.action.kind === "staff" ? "carrying" : r.state.shard ? "shard open" : "elsewhere";
    }
  }
  const v5 = r.state.v5;
  return { won: !!r.state.end && !r.state.why, why: r.state.why, end: !!r.state.end || !!r.state.why, ticks: r.state.game.tick - inAt, strikes: v5.strikes, carry: v5.carry, fire: r.state.game.scores[0]!, caughtPulling, eye: v5.eye >= 0, phase, it: r.state.it ? { after: r.state.it.after, eat: r.state.it.eat } : null, loose: r.botView().wisps.filter((w) => !w.asleep).length, seed, banked, twoOf, hideWhy };
}

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const sec = (t: number) => Math.round((t * 600) / 1000);

describe("run 6, the fight (the rework)", () => {
  const was = { camps: CAMPS.on, on: RUN6.pull.on };
  beforeAll(() => {
    RUN6.pull.on = 1;
    if (process.env.R6TURN) RUN6.pull.turn = Number(process.env.R6TURN);
    if (process.env.R6LOOSE) RUN6.pull.loose = Number(process.env.R6LOOSE);
    if (process.env.R6DRAW) RUN6.pull.draw = Number(process.env.R6DRAW);
    if (process.env.R6AWAY) RUN6.pull.away = Number(process.env.R6AWAY);
    (CAMPS as { on: number }).on = 0;
  });
  afterAll(() => {
    RUN6.pull.on = was.on;
    (CAMPS as { on: number }).on = was.camps;
  });

  it("the six stand-ins: the numbers the gameplay thread asked for", () => {
    const out: Record<string, ReturnType<typeof play>[]> = {};
    for (const k of ["careful", "fire", "nobank", "nobankOpen", "circle", "greedy", "idle"] as Kind[]) out[k] = SEEDS.map((s) => play(k, s));
    const lines: string[] = [];
    for (const [k, rs] of Object.entries(out)) {
      const won = rs.filter((x) => x.won), lost = rs.filter((x) => x.end && !x.won);
      const whys = lost.reduce<Record<string, number>>((a, x) => ((a[x.why ?? "?"] = (a[x.why ?? "?"] ?? 0) + 1), a), {});
      const strikes = rs.flatMap((x) => x.strikes);
      const t = (xs: typeof rs) => (xs.length ? xs.map((x) => sec(x.ticks)).sort((a, b) => a - b) : []);
      const med = (a: number[]) => (a.length ? a[a.length >> 1] : NaN);
      const bk = rs.flatMap((x) => x.banked), hist = bk.reduce<Record<number, number>>((a, n) => ((a[n] = (a[n] ?? 0) + 1), a), {});
      lines.push(`${k}: lights banked in each time away ${JSON.stringify(hist)}`);
      const tw = rs.flatMap((x) => x.twoOf), of = (n: number) => { const a = tw.filter((x) => x.torn === n); return `${a.filter((x) => x.banked === n).length} of ${a.length}`; };
      const hw = rs.map((x) => x.hideWhy).filter(Boolean).reduce<Record<string, number>>((a, w) => ((a[w!] = (a[w!] ?? 0) + 1), a), {});
      lines.push(`${k}: all torn banked while away: two of two ${of(2)}, three of three ${of(3)}, one of one ${of(1)}; drawn to the hide by ${JSON.stringify(hw)}`);
      lines.push(
        `${k}: losses by where ${JSON.stringify(lost.reduce<Record<string, number>>((a, x) => ((a[x.phase ?? "no eye"] = (a[x.phase ?? "no eye"] ?? 0) + 1), a), {}))}; unfinished ${JSON.stringify(rs.filter((x) => !x.end).map((x) => ({ seed: x.seed, it: x.it, fire: x.fire, loose: x.loose, carry: x.carry })))}\n${k}: won ${won.length}/20 (median ${med(t(won))} s, ${t(won)[0] ?? "-"} to ${t(won).at(-1) ?? "-"}), lost ${lost.length} ${JSON.stringify(whys)} (median ${med(t(lost))} s), unfinished ${rs.filter((x) => !x.end).length}; strikes ${strikes.length}, torn ${strikes.reduce((a, s) => a + s.torn, 0)}; eye while pulling ${rs.filter((x) => x.caughtPulling).length}`,
      );
    }
    // Lights torn per strike by his distance from its back edge.
    const all = Object.values(out).flat().flatMap((x) => x.strikes);
    const bands = [[0, 2], [2, 4], [4, 6], [6, 8.5]] as const;
    lines.push("torn per strike by distance: " + bands.map(([a, b]) => { const ss = all.filter((s) => s.d >= a && s.d < b); return `${a}-${b}: ${ss.length} strikes, ${ss.length ? (ss.reduce((x, s) => x + s.torn, 0) / ss.length).toFixed(2) : "-"} a strike`; }).join("; "));
    const offs = [[90, 120], [120, 150], [150, 181]] as const;
    lines.push("torn per strike by angle round from its face (180 dead behind): " + offs.map(([a, b]) => { const ss = all.filter((s) => s.off >= a && s.off < b); return `${a}-${Math.min(b, 180)}: ${ss.length} strikes, ${ss.length ? (ss.reduce((x, s) => x + s.torn, 0) / ss.length).toFixed(2) : "-"} a strike`; }).join("; "));
    console.log(lines.join("\n"));
    // The circler never strikes, and nothing is torn without a strike.
    expect(out.circle!.every((x) => x.strikes.length === 0)).toBe(true);
    // Idle loses.
    expect(out.idle!.every((x) => x.end && !x.won)).toBe(true);
  }, 600000);
});
