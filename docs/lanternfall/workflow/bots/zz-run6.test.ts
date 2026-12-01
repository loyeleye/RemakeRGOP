// Gameplay thread's bots for Part 2 run 6 (scratch only, not part of the build's suite).
import { it } from "vitest";
import { RUN6 } from "../src/engine/wayside.js";
import { Run6Room, standIn, type WaysideBot, type WaysideBotView } from "../src/server/wayside.js";
import { Mover, Tile } from "../src/engine/board.js";

const N = Number(process.env.N ?? 40);
function play(bot: WaysideBot, seed: number) {
  const r = new Run6Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  r.bot = bot;
  let maxBanks = 0, at40 = 0, exit = "";
  for (let i = 0; i < RUN6.glass + 60; i++) {
    r.onTick();
    const st = r.state;
    exit = st.exit;
    if (st.game.tick === 40) at40 = st.game.scores[0]!;
    maxBanks = Math.max(maxBanks, st.game.scores[0]!);
    if (st.end) return { won: true, tick: st.end.at, banks: st.game.scores[0]!, why: null as string | null, at40, exit, eaten: st.it?.eaten ?? 0 };
    if (st.closing >= 0 || st.saved >= 0) return { won: false, tick: st.game.tick, banks: maxBanks, why: st.saved >= 0 ? "fen" : st.why, at40, exit, eaten: st.it?.eaten ?? 0 };
  }
  return { won: false, tick: -1, banks: maxBanks, why: "none", at40, exit, eaten: 0 };
}

const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** Water on the straight line between two points (a pull or push home can't carry a light over it). */
function wet(v: WaysideBotView, a: { x: number; y: number }, b: { x: number; y: number }) {
  const g = v.game, n = Math.ceil(d(a, b) * 2);
  for (let i = 1; i < n; i++) {
    const p = { x: Math.round(a.x + ((b.x - a.x) * i) / n), y: Math.round(a.y + ((b.y - a.y) * i) / n) };
    if (g.board.tile(p as never) === Tile.Water) return true;
  }
  return false;
}

/**
 * A careful player: before it comes, pulls from the brazier's rim (standing) when a light is in reach, else the stand-in's
 * push home; skips lights over the water. Once it is in: covers when it is within `close`, opens again past `open`, never
 * goes for a light within `avoid` of it, and runs from it while covered and near.
 */
function careful(close: number, open: number, avoid: number, lure = false): WaysideBot {
  return (v) => {
    const g = v.game, me = g.players.find((p) => p.id === 1)!, c = v.fire, it = v.it;
    const dIt = it ? d(it, me.pos) : 99;
    if (it && v.shard && dIt < close) return { shard: true };
    if (it && !v.shard) {
      if (dIt > open) return { shard: true };
      if (dIt < 8) {
        const ax = me.pos.x - it.x, ay = me.pos.y - it.y, al = Math.hypot(ax, ay) || 1, b = g.board;
        const to = { x: Math.max(0, Math.min(b.width - 1, Math.round(me.pos.x + (ax / al) * 4))), y: Math.max(0, Math.min(b.height - 1, Math.round(me.pos.y + (ay / al) * 4))) };
        return { action: { kind: "walk", to }, toggleRun: !me.run };
      }
      // Covered and it is off: walk back toward the fire, ready to open.
      return { action: { kind: "walk", to: { x: c.x - 2, y: c.y + 2 } }, toggleRun: !me.run };
    }
    if (!v.shard) return { shard: true };
    const ok = v.wisps.filter((q) => !q.asleep && !q.carried && (!it || d(q, it) > avoid));
    // Dry-side lights first (a pull from the rim), then the far bank's (pushed home round the water).
    const w = ok.sort((a, b) => (wet(v, a, c) ? 100 : 0) + d(a, c) - (wet(v, b, c) ? 100 : 0) - d(b, c))[0];
    if (!w) return { action: { kind: "walk", to: { x: c.x - 2, y: c.y + 2 } } };
    const held = me.action.kind === "staff" && me.action.wisp === w.id;
    if (held && g.wisps[w.id]!.target) return null;
    // A rim tile on the light's side, in reach of it: stand there and pull.
    const rim = [-2, -1, 0, 1, 2].flatMap((k) => [[k, -2], [k, 2], [-2, k], [2, k]] as [number, number][]).map(([x, y]) => ({ x: c.x + x, y: c.y + y }))
      .filter((q) => g.board.passable(q as never, Mover.Walker) && Math.max(Math.abs(q.x - w.x), Math.abs(q.y - w.y)) <= RUN6.shard.reach && g.board.canSee(q as never, g.wisps[w.id]!.pos))
      .sort((a, b) => d(a, w) - d(b, w))[0];
    if (rim) {
      if (me.pos.x !== rim.x || me.pos.y !== rim.y) return { action: { kind: "walk", to: rim }, toggleRun: !me.run };
      return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" };
    }
    return standIn({ ...v, wisps: [w] });
  };
}
/** Each tile's distance in wisp steps from the rim, over dry ground only (the water law: no light here carries one over water). */
const flows = new WeakMap<object, Int32Array>();
function dryFlow(v: WaysideBotView) {
  const b = v.game.board;
  let d = flows.get(b);
  if (d) return d;
  const W = b.width, H = b.height, q: { x: number; y: number }[] = [];
  d = new Int32Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = { x, y } as never;
    if (b.inBankZone(p) && b.passable(p, Mover.Wisp) && b.tile(p) !== Tile.Brazier) (d[y * W + x] = 0), q.push({ x, y });
  }
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = { x: p.x + dx!, y: p.y + dy! };
      if (!b.inside(n as never) || d[n.y * W + n.x] !== -1 || !b.passable(n as never, Mover.Wisp) || b.tile(n as never) === Tile.Water) continue;
      if (dx && dy && (!b.passable({ x: p.x + dx, y: p.y } as never, Mover.Wisp) || !b.passable({ x: p.x, y: p.y + dy } as never, Mover.Wisp))) continue;
      d[n.y * W + n.x] = d[p.y * W + p.x]! + 1;
      q.push(n);
    }
  }
  flows.set(b, d);
  return d;
}

/**
 * A player who brings far lights home in legs: for the chosen light, the standing spot within reach and in a dry straight
 * line that is nearest the rim along dry ground; walk there, then pull, standing (R9). Again from the new spot, until it banks.
 * The same offspring policy as `careful`.
 */
function legs(close: number, open: number, avoid: number): WaysideBot {
  let goal: { id: number; x: number; y: number } | null = null;
  // A pull that doesn't move the light (a wall's corner in the way): that spot is no good for that light where it lies.
  const bad = new Set<string>();
  let last = "", still = 0;
  return (v) => {
    if (v.tick === 0) bad.clear();
    const g = v.game, b = g.board, me = g.players.find((p) => p.id === 1)!, c = v.fire, it = v.it, W = b.width, F = dryFlow(v);
    if (v.tick === 0) goal = null;
    const dIt = it ? d(it, me.pos) : 99;
    if (it && v.shard && dIt < close) return (goal = null), { shard: true };
    if (it && !v.shard) {
      if (dIt > open) return { shard: true };
      if (dIt < 8) {
        const ax = me.pos.x - it.x, ay = me.pos.y - it.y, al = Math.hypot(ax, ay) || 1;
        const to = { x: Math.max(0, Math.min(W - 1, Math.round(me.pos.x + (ax / al) * 4))), y: Math.max(0, Math.min(b.height - 1, Math.round(me.pos.y + (ay / al) * 4))) };
        return { action: { kind: "walk", to }, toggleRun: !me.run };
      }
      return null;
    }
    if (!v.shard) return { shard: true };
    const flow = (q: { x: number; y: number }) => { const k = F[Math.round(q.y) * W + Math.round(q.x)]; return k === undefined || k < 0 ? 999 : k; };
    const ok = v.wisps.filter((q) => !q.asleep && !q.carried && flow(q) < 999 && (!it || d(q, it) > avoid));
    // The light that is cheapest to bring: its dry way home plus his walk to it.
    const w = ok.sort((a, b2) => flow(a) + d(a, me.pos) / 2 - flow(b2) - d(b2, me.pos) / 2)[0];
    if (!w) return null;
    const wp = g.wisps[w.id]!.pos, held = me.action.kind === "staff" && me.action.wisp === w.id;
    if (held) {
      const k = `${me.pos.x},${me.pos.y}>${wp.x},${wp.y}`;
      still = k === last ? still + 1 : 0;
      last = k;
      if (still >= 3) bad.add(k), (still = 0);
      else if (g.wisps[w.id]!.target) return null;
    }
    // Where to stand: in reach, seeing it, a dry straight line, and as far along its way home as can be.
    let best: { x: number; y: number } | null = null, bestK = flow(wp);
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const q = { x: wp.x + dx, y: wp.y + dy };
      if (!b.inside(q as never) || !b.passable(q as never, Mover.Walker) || (dx === 0 && dy === 0) || bad.has(`${q.x},${q.y}>${wp.x},${wp.y}`)) continue;
      // A pull stops one tile short of him, on his side: that tile is where the light ends up.
      const L = Math.hypot(dx, dy), stop = { x: q.x + Math.round(-dx / L), y: q.y + Math.round(-dy / L) };
      const k = flow(stop);
      if (k >= bestK || wet(v, q, wp) || !b.canSee(q as never, wp)) continue;
      if (k < bestK || (best && d(q, me.pos) < d(best, me.pos))) (best = q), (bestK = k);
    }
    if (!best) return null;
    if (me.pos.x !== best.x || me.pos.y !== best.y) return { action: { kind: "walk", to: best as never }, toggleRun: !me.run };
    return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" };
  };
}
const slow = (b: WaysideBot, k: number): WaysideBot => (v) => (v.tick % k === 0 ? b(v) : null);

it("run 6 bots", () => {
  const at0 = RUN6.offspring.at;
    const bots: [string, WaysideBot][] = [
    ["stand-in", standIn],
    ["careful 7/12", careful(7, 12, 6)],
    ["careful 9/14", careful(9, 14, 8)],
    ["bold 5/9", careful(5, 9, 4)],
    ["careful 7/12, every 2nd tick", slow(careful(7, 12, 6), 2)],
    ["legs 7/12", legs(7, 12, 6)],
    ["legs 9/15", legs(9, 15, 8)],
    ["legs 7/12, every 2nd tick", slow(legs(7, 12, 6), 2)],
  ];
  for (const [name0, b, noIt] of [...bots.map(([n, b]) => [n, b, false] as const), ["stand-in, no offspring (the board's ceiling)", standIn, true] as const, ["careful 7/12, no offspring", careful(7, 12, 6), true] as const, ["legs, no offspring", legs(7, 12, 6), true] as const]) {
    RUN6.offspring.at = noIt ? 1e9 : at0;
    const name = name0;
    const res = Array.from({ length: N }, (_, s) => play(b, s + 1));
    const w = res.filter((x) => x.won);
    const avg = (f: (x: (typeof res)[number]) => number, xs = res) => (xs.length ? xs.reduce((a, x) => a + f(x), 0) / xs.length : 0);
    const why = res.filter((x) => !x.won).reduce((m: Record<string, number>, x) => ((m[x.why!] = (m[x.why!] ?? 0) + 1), m), {});
    const byExit = ["A", "B"].map((e) => `${e} ${res.filter((x) => x.exit === e && x.won).length}/${res.filter((x) => x.exit === e).length}`).join(", ");
    console.log(`${name}: won ${w.length}/${N} (${byExit}), banks avg ${avg((x) => x.banks).toFixed(1)}, banked by tick 40 ${avg((x) => x.at40).toFixed(1)}, lights it ate ${avg((x) => x.eaten).toFixed(1)}, Fen lost by exit A ${res.filter((x) => x.why === "fen" && x.exit === "A").length} B ${res.filter((x) => x.why === "fen" && x.exit === "B").length}, Fen loss tick avg ${avg((x) => x.tick, res.filter((x) => x.why === "fen")).toFixed(0)}, win at ${avg((x) => x.tick, w).toFixed(0)} of ${RUN6.glass}, losses ${JSON.stringify(why)}`);
  }
}, 900000);
