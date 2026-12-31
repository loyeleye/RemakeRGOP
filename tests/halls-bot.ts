// Stand-in players for the growing halls (server/halls.ts).
//   plan(start, moves): sets the outer ribs to `start` with the lamp out, asks for the lamp, then makes each slide in turn, waiting
//     by the panel until every bed the slide would take the light off has grown. Then waits for the rest.
//   asTheyCome(): no plan. Asks for the lamp at once, then takes the nearest bed not grown, slides what it needs open, and waits
//     there till it has grown; then the next nearest.
import { HALLS as A, litBy, type RibId } from "../src/engine/halls.js";
import type { HallsAct, HallsBotView } from "../src/server/halls.js";

type Slide = { rib: RibId; row: number };
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** The tile beside a rib's opening on the side he's coming from. */
const besideOf = (s: Slide, from: { x: number }) => {
  const x = A.ribs[s.rib].x;
  return { x: from.x < x ? x - 1 : x + 1, y: s.row };
};
const after = (v: HallsBotView, s: Slide) => {
  const rows = v.open[s.rib], shut = [...rows].sort((a, b) => Math.abs(a - s.row) - Math.abs(b - s.row))[0];
  return { ...v.open, [s.rib]: [...rows.filter((y) => y !== shut), s.row] } as Record<RibId, number[]>;
};
/** Would this slide take the light off a bed not yet grown? */
const darkens = (v: HallsBotView, s: Slide) => {
  const on = litBy(after(v, s));
  return v.beds.some((b) => b.lit && b.grown < A.grow && !on(b.x, b.y));
};

export function plan(start: Partial<Record<RibId, number>>, moves: Slide[]) {
  const setup = Object.entries(start).map(([rib, row]) => ({ rib: rib as RibId, row: row! }));
  let i = 0, asked = false;
  return (v: HallsBotView): HallsAct => {
    if (v.end || v.walking) return null;
    // With the lamp out, the first setting is free.
    const pre = setup.find((s) => !v.open[s.rib].includes(s.row));
    if (!asked) {
      if (pre) return cheb(v.rook, { x: A.ribs[pre.rib].x, y: pre.row }) <= 1 ? { slide: pre } : { to: besideOf(pre, v.rook) };
      asked = true;
      return { ask: true };
    }
    if (!v.burning) return v.rations ? null : { ask: true };
    while (moves[i] && v.open[moves[i]!.rib].includes(moves[i]!.row)) i++;
    const m = moves[i];
    if (!m) return null;
    if (cheb(v.rook, { x: A.ribs[m.rib].x, y: m.row }) > 1) return { to: besideOf(m, v.rook) };
    return darkens(v, m) ? null : { slide: m };
  };
}

/** What a bed needs open: its side's inner rib on its row, and the outer rib too if it lies beyond it. */
const needs = (b: { x: number; y: number }): Slide[] => {
  const west = b.x < A.lamp[0], inner: RibId = west ? "W1" : "E1", outer: RibId = west ? "W2" : "E2";
  const far = west ? b.x < A.ribs.W2.x : b.x > A.ribs.E2.x;
  return [{ rib: inner, row: b.y }, ...(far ? [{ rib: outer, row: b.y }] : [])];
};

export function asTheyCome() {
  let cur = -1, asked = false;
  return (v: HallsBotView): HallsAct => {
    if (v.end || v.walking) return null;
    if (!asked) return (asked = true), { ask: true };
    if (!v.burning) return null;
    if (cur < 0 || v.beds[cur]!.grown >= A.grow) {
      const left = v.beds.map((b, i) => ({ b, i })).filter(({ b }) => b.grown < A.grow);
      if (!left.length) return null;
      cur = left.sort((p, q) => cheb(v.rook, p.b) - cheb(v.rook, q.b))[0]!.i;
    }
    const s = needs(v.beds[cur]!).find((n) => !v.open[n.rib].includes(n.row));
    if (!s) return null;
    return cheb(v.rook, { x: A.ribs[s.rib].x, y: s.row }) <= 1 ? { slide: s } : { to: besideOf(s, v.rook) };
  };
}
