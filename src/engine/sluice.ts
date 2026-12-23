// The sluice gates (Cascade Falls): at each end of the island (two for two guilds, four for more) a river comes to a gate and runs down one of
// two channels to the pool round the brazier. Running over the wheel on the footbridge swaps them: the water
// goes over to the other channel as a wave from the gate down, and the first one drains the same way.

import { Board, DIRS, Mover, Tile, pt, type Pt } from "./board.js";

/** `lock`: ticks before a wheel turns again. `wave`: tiles a tick the water's front runs. `flow`: tiles a tick a loose wisp floats. */
export interface SluicePlan {
  lock: number;
  wave: number;
  flow: number;
  /** How many gates there are: 2 (north and south, the default) or 4 (north, east, south, west). */
  ends?: 2 | 4;
  /** The wheel at the north end, in tiles from the centre; the others are this turned round it. */
  wheel: [number, number];
  /** The row (from the centre) that the first line of `channels` stands on. */
  top: number;
  /** The north end's channels, drawn on the whole width of the board: `w` runs down the west, `e` down the east. */
  channels: string[];
}

export interface SluiceTile {
  i: number;
  /** Clockwise from the north: 0 is the north end, and the last is the south (of 2) or the west (of 4). */
  end: number;
  /** Channel 0 of an end holds the water when a round begins. */
  side: number;
  /** Steps from the gate, and steps left to the pool. */
  from: number;
  left: number;
}

export interface SluiceLayout {
  tiles: Map<number, SluiceTile>;
  /** Each end's wheel tile. */
  wheels: Pt[];
  /** Where the wave sets people down: [end][side], on the grass beside the channel's mouth. */
  banks: Pt[][];
  /** Steps in the longest channel. */
  length: number;
}

/** One end: the channel the water runs down, the tick it was last sent there and the tick the wheel comes free. */
export interface SluiceEnd {
  open: number;
  turned: number;
  free: number;
}

/** How many quarters clockwise each end is turned from the north one. */
export const sluiceTurns = (plan: SluicePlan): number[] => (plan.ends === 4 ? [0, 1, 2, 3] : [0, 2]);

/** An offset from the centre, turned clockwise by so many quarters. */
export function quarterTurn(x: number, y: number, quarters: number): [number, number] {
  for (let k = 0; k < quarters; k++) [x, y] = [-y, x];
  return [x, y];
}

/** Which end's wheel is nearest a tile. */
export function nearestGate(b: Board, plan: SluicePlan, at: Pt): number {
  const far = sluiceTurns(plan).map((q) => {
    const [dx, dy] = quarterTurn(...plan.wheel, q);
    return Math.hypot(b.center.x + dx - at.x, b.center.y + dy - at.y);
  });
  return far.indexOf(Math.min(...far));
}

export const newSluice = (plan: SluicePlan): SluiceEnd[] => sluiceTurns(plan).map(() => ({ open: 0, turned: -999, free: 0 }));

export function sluiceLayout(b: Board, plan: SluicePlan): SluiceLayout {
  const W = b.width, c = b.center, turns = sluiceTurns(plan);
  const tiles = new Map<number, SluiceTile>();
  plan.channels.forEach((row, n) =>
    [...row].forEach((ch, x) => {
      if (ch === " ") return;
      const side = ch === "e" ? 1 : 0;
      turns.forEach((q, end) => {
        const [dx, dy] = quarterTurn(x - c.x, plan.top + n, q), i = (c.y + dy) * W + c.x + dx;
        tiles.set(i, { i, end, side, from: -1, left: -1 });
      });
    }),
  );
  const wheels = turns.map((q) => {
    const [dx, dy] = quarterTurn(...plan.wheel, q);
    return pt(c.x + dx, c.y + dy);
  });
  const spread = (end: number, side: number, key: "from" | "left", seeds: SluiceTile[]) => {
    seeds.forEach((s) => (s[key] = 0));
    for (let k = 0; k < seeds.length; k++) {
      const s = seeds[k]!;
      for (const d of DIRS) {
        const t = tiles.get(s.i + d.y * W + d.x);
        if (!t || t.end !== end || t.side !== side || t[key] >= 0) continue;
        t[key] = s[key] + 1;
        seeds.push(t);
      }
    }
  };
  const cheb = (i: number, p: Pt) => Math.max(Math.abs((i % W) - p.x), Math.abs(Math.floor(i / W) - p.y));
  const banks: Pt[][] = turns.map(() => []);
  let length = 0;
  for (const [end, q] of turns.entries())
    for (const side of [0, 1]) {
      const mine = [...tiles.values()].filter((t) => t.end === end && t.side === side);
      const top = Math.min(...mine.map((t) => cheb(t.i, wheels[end]!)));
      spread(end, side, "from", mine.filter((t) => cheb(t.i, wheels[end]!) === top));
      spread(end, side, "left", mine.filter((t) => cheb(t.i, c) === 3));
      length = Math.max(length, ...mine.map((t) => t.from));
      // The channel's outer side: the west one's west, the east one's east (turned round with its end).
      const [ox, oy] = quarterTurn(side ? 1 : -1, 0, q), outward = (i: number) => (i % W) * ox + Math.floor(i / W) * oy;
      const mouth = mine.filter((t) => t.left === 0).sort((p, q) => outward(q.i) - outward(p.i))[0]!;
      const mx = mouth.i % W, my = Math.floor(mouth.i / W);
      for (let k = 1; k < 6 && !banks[end]![side]; k++) {
        const p = pt(mx + ox * k, my + oy * k);
        if (b.passable(p, Mover.Walker) && !tiles.has(p.y * W + p.x)) banks[end]![side] = p;
      }
    }
  return { tiles, wheels, banks, length };
}

/** Whether the water covers a channel tile on this tick: its front runs down the open channel, and the shut one's tail follows. */
export function sluiceWet(t: SluiceTile, ends: { open: number; turned: number }[], tick: number, wave: number): boolean {
  const e = ends[t.end]!;
  const passed = (tick - e.turned) * wave > t.from;
  return (e.open === t.side) === passed;
}

/** A channel tile under water, and dry: a bed you can step into from anywhere, and out of onto low ground only (`Board.beds`). */
export const sluiceTile = (wet: boolean) => (wet ? Tile.Water : Tile.Stair);
