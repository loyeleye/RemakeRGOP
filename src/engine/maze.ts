/**
 * Thornwood Maze, drawn afresh from a seed, so the maze can change between rounds.
 *
 * The maze is a grid of cells, each 3 tiles of lane with 2 tiles of hedge between. One guild's
 * share is wandered at random and the rest is that share turned round the middle (half a turn for
 * two guilds, quarter turns for four), so every gate faces the same maze. The clearings (gates,
 * hearths, groves, the middle) and the high ground stay where they are; only the lanes move.
 *
 * Pure and seeded: the server and every screen draw the same maze from the same seed.
 */

type Cell = readonly [number, number];

export interface MazeLayout {
  /** The whole board, in map characters (see TILE_OF in maps.ts). */
  rows: string[];
  /** Teleport stone pairs, [x, y, x, y] in board tiles. */
  stones: number[][];
  /** Groves, [fistX, fistY, prizeX, prizeY] as offsets from the board's centre. */
  groves: number[][];
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const P = 5, M = 3;

/**
 * The maze for `teams` guilds (2, or 4 for three and four) from `seed`. `attempt` gives another
 * maze from the same seed, for the rare one that fails the caller's checks. Null if this draw has
 * too few blind alleys for its teleport stones.
 */
export function mazeLayout(teams: 2 | 4, seed: number, attempt = 0): MazeLayout | null {
  const four = teams === 4;
  const rand = rng((seed ^ Math.imul(attempt + 1, 0x9e3779b1) ^ (four ? 0x51ed270b : 0)) >>> 0);
  const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)]!;
  const CX = 21, CY = four ? 21 : 15;
  const W = CX * P + 2 + 2 * M, H = CY * P + 2 + 2 * M;
  const mx = CX >> 1, my = CY >> 1;
  const g: string[][] = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (y >= M && y < H - M && x >= M && x < W - M ? " " : "X")));

  const key = (c: Cell) => c[1] * CX + c[0];
  const NC = CX * CY;
  const turn = (c: Cell): Cell => (four ? [CY - 1 - c[1], c[0]] : [CX - 1 - c[0], CY - 1 - c[1]]);
  const orbit = (c: Cell) => {
    const o = [c];
    for (let k = 1; k < teams; k++) o.push(turn(o[k - 1]!));
    return o;
  };
  const turnT = (p: Cell): Cell => (four ? [W - 1 - p[1], p[0]] : [W - 1 - p[0], H - 1 - p[1]]);
  const orbitT = (p: Cell) => {
    const o = [p];
    for (let k = 1; k < teams; k++) o.push(turnT(o[k - 1]!));
    return o;
  };
  const cell0 = (c: Cell): Cell => [M + 2 + c[0] * P, M + 2 + c[1] * P];
  const centre = (c: Cell): Cell => [cell0(c)[0] + 1, cell0(c)[1] + 1];
  const nb = (c: Cell) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([dx, dy]): Cell => [c[0] + dx, c[1] + dy]).filter((n) => n[0] >= 0 && n[1] >= 0 && n[0] < CX && n[1] < CY);

  // Clearings: blocks of cells opened into one room.
  const gateCell: Cell = [0, my];
  const rooms: Cell[][] = four
    ? [[[0, my - 1], [0, my], [0, my + 1], [1, my]], [[4, 6], [5, 6], [4, 7], [5, 7]], [[6, 3], [7, 3], [6, 4], [7, 4]], [[1, 1], [2, 1], [1, 2], [2, 2]]]
    : [[[0, 6], [0, 7], [0, 8], [1, 7]], [[4, 2], [5, 2], [4, 3], [5, 3]], [[4, 11], [5, 11], [4, 12], [5, 12]], [[9, 0], [10, 0], [11, 0], [10, 1]]];
  const roomOf = new Map<number, number>();
  rooms.forEach((cs, r) => cs.forEach((c) => orbit(c).forEach((q, i) => roomOf.set(key(q), 1 + r * 4 + i))));
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) roomOf.set(key([mx + dx, my + dy]), 99);

  // High ground: the gates (a base camp to look out from) and a block or two in each share.
  const high = new Set<number>(), gate = new Set<number>();
  const raise = (x0: number, x1: number, y0: number, y1: number) => {
    for (let cx = x0; cx < x1; cx++) for (let cy = y0; cy < y1; cy++) for (const q of orbit([cx, cy])) high.add(key(q));
  };
  if (four) (raise(0, 2, 4, 7), raise(7, 9, 0, 2));
  else (raise(0, 3, 0, 2), raise(0, 2, CY - 3, CY));
  for (const c of rooms[0]!) for (const q of orbit(c)) (gate.add(key(q)), high.add(key(q)));

  const edges = new Set<number>();
  const linked = (a: Cell, b: Cell) => edges.has(key(a) * NC + key(b));
  const link = (a: Cell, b: Cell) => {
    const oa = orbit(a), ob = orbit(b);
    oa.forEach((q, i) => (edges.add(key(q) * NC + key(ob[i]!)), edges.add(key(ob[i]!) * NC + key(q))));
  };
  const mine = (c: Cell) => (four ? c[0] < mx && c[1] <= my : c[0] < mx || (c[0] === mx && c[1] < my));

  // A wandering maze over the first guild's share.
  const seen = new Set<number>([key(gateCell)]);
  const order: Cell[] = [gateCell];
  const stack: Cell[] = [gateCell];
  while (stack.length) {
    const c = stack[stack.length - 1]!;
    const opts = nb(c).filter((n) => mine(n) && !seen.has(key(n)));
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const n = pick(opts);
    seen.add(key(n));
    order.push(n);
    link(c, n);
    stack.push(n);
  }
  // Join the shares through the middle room and at a few places along the seams.
  const seams: [Cell, Cell][] = four
    ? [[[mx - 1, my], [mx, my]], [[mx - 1, 2], [mx, 2]], [[mx - 1, 6], [mx, 6]]]
    : [[[mx - 1, my], [mx, my]], [[mx, my - 1], [mx, my]], [[mx - 1, 2], [mx, 2]], [[mx, 4], [mx + 1, 4]], [[mx - 1, my + 5], [mx, my + 5]]];
  for (const [a, b] of seams) link(a, b);
  // Rooms are open inside.
  for (let cy = 0; cy < CY; cy++)
    for (let cx = 0; cx < CX; cx++) {
      const c: Cell = [cx, cy], k = roomOf.get(key(c));
      if (k !== undefined) for (const n of nb(c)) if (roomOf.get(key(n)) === k) link(c, n);
    }
  // More than one way round: open a share of the dead ends, hedge some thinly, keep the rest blind.
  const deg = (c: Cell) => nb(c).filter((n) => linked(c, n)).length;
  const sorted = order.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const dead = sorted.filter((c) => deg(c) === 1 && !roomOf.has(key(c)));
  for (let i = dead.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [dead[i], dead[j]] = [dead[j]!, dead[i]!];
  }
  const thin: [Cell, Cell][] = [];
  dead.forEach((c, i) => {
    const opts = nb(c).filter((n) => !linked(c, n) && !roomOf.has(key(n)) && high.has(key(c)) === high.has(key(n)));
    if (!opts.length) return;
    const n = pick(opts);
    if (i % 4 === 0) link(c, n);
    else if (i % 4 === 1) orbit(c).forEach((q, k) => thin.push([q, orbit(n)[k]!]));
  });

  // The way off high ground is stairs on the side toward the gate and a slide everywhere else. Every
  // stretch of high ground needs stairs, or nobody could get up there.
  const gates = orbit(gateCell);
  const far = (c: Cell, q: Cell) => Math.abs(c[0] - q[0]) + Math.abs(c[1] - q[1]);
  const gd = (c: Cell) => (four ? Math.min(...gates.map((q) => far(c, q))) : far(c, mine(c) ? gates[0]! : gates[1]!));
  const forced = new Set<number>();
  const isStair = (hi: Cell, lo: Cell) => gd(lo) < gd(hi) || gate.has(key(hi)) || forced.has(key(hi) * NC + key(lo));
  const force = (hi: Cell, lo: Cell) => {
    const oh = orbit(hi), ol = orbit(lo);
    oh.forEach((q, i) => forced.add(key(q) * NC + key(ol[i]!)));
  };
  const cells: Cell[] = [];
  for (let cy = 0; cy < CY; cy++) for (let cx = 0; cx < CX; cx++) cells.push([cx, cy]);
  cells.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const seenH = new Set<number>();
  for (const h0 of cells) {
    if (!high.has(key(h0)) || seenH.has(key(h0))) continue;
    const comp = [h0];
    seenH.add(key(h0));
    for (let i = 0; i < comp.length; i++)
      for (const n of nb(comp[i]!)) if (high.has(key(n)) && !seenH.has(key(n)) && linked(comp[i]!, n)) (seenH.add(key(n)), comp.push(n));
    const outs: [Cell, Cell][] = [];
    for (const c of comp) for (const n of nb(c)) if (!high.has(key(n)) && linked(c, n)) outs.push([c, n]);
    if (outs.length && !outs.some(([c, n]) => isStair(c, n))) {
      const best = outs.reduce((a, b) => (gd(b[1]) < gd(a[1]) ? b : a));
      force(best[0], best[1]);
    }
  }
  // No part of the maze may be cut off on foot, and none may be a trap: walk the cells both ways (a
  // slide lets you down, never up) and turn a slide into stairs wherever that fails.
  const upSlide = (a: Cell, b: Cell) => !high.has(key(a)) && high.has(key(b)) && !isStair(b, a);
  const sweep = (back: boolean) => {
    const got = new Set<number>([key(gateCell)]);
    const open: Cell[] = [gateCell];
    while (open.length) {
      const c = open.pop()!;
      for (const n of nb(c)) {
        if (!linked(c, n) || got.has(key(n))) continue;
        if (back ? upSlide(n, c) : upSlide(c, n)) continue;
        got.add(key(n));
        open.push(n);
      }
    }
    return got;
  };
  for (let round = 0; round < 400; round++) {
    const fw = sweep(false), bk = sweep(true);
    let fix: [Cell, Cell] | null = null;
    for (const a of cells) {
      for (const b of nb(a)) {
        if (!linked(a, b) || !upSlide(a, b)) continue;
        if ((fw.has(key(a)) && !fw.has(key(b))) || (!bk.has(key(a)) && bk.has(key(b)))) fix = [b, a];
        if (fix) break;
      }
      if (fix) break;
    }
    if (!fix) break;
    force(fix[0], fix[1]);
  }

  // Draw it.
  const between = (a: Cell, b: Cell): Cell[] => {
    const [ax, ay] = cell0(a), [bx, by] = cell0(b);
    const out: Cell[] = [];
    if (a[1] === b[1]) {
      const x0 = Math.min(ax, bx) + 3;
      for (const x of [x0, x0 + 1]) for (let y = ay; y < ay + 3; y++) out.push([x, y]);
    } else {
      const y0 = Math.min(ay, by) + 3;
      for (const y of [y0, y0 + 1]) for (let x = ax; x < ax + 3; x++) out.push([x, y]);
    }
    return out;
  };
  for (const c of cells) {
    const [x0, y0] = cell0(c);
    for (let y = y0; y < y0 + 3; y++) for (let x = x0; x < x0 + 3; x++) g[y]![x] = high.has(key(c)) ? "U" : ".";
  }
  const SLIDE: Record<string, string> = { "1,0": "E", "-1,0": "Q", "0,1": "Z", "0,-1": "Y" };
  for (const a of cells)
    for (const b of nb(a)) {
      if (!linked(a, b) || key(a) > key(b)) continue;
      const ha = high.has(key(a)), hb = high.has(key(b));
      const room = roomOf.has(key(a)) && roomOf.get(key(a)) === roomOf.get(key(b));
      let ch = ".";
      if (room || ha === hb) ch = ha && hb ? "U" : ".";
      else {
        const [hi, lo] = ha ? [a, b] : [b, a];
        ch = isStair(hi, lo) ? "S" : SLIDE[`${lo[0] - hi[0]},${lo[1] - hi[1]}`]!;
      }
      for (const [x, y] of between(a, b)) g[y]![x] = ch;
    }
  for (const [a, b] of thin) for (const [x, y] of between(a, b)) if (g[y]![x] === " ") g[y]![x] = "m";
  // The hedge posts inside a room go too.
  for (const c of cells) {
    const k = roomOf.get(key(c));
    if (k === undefined) continue;
    if (([[1, 1], [1, 0], [0, 1]] as const).every(([dx, dy]) => roomOf.get(c[0] + dx < CX && c[1] + dy < CY ? key([c[0] + dx, c[1] + dy]) : -1) === k)) {
      const [x0, y0] = cell0(c);
      for (let y = y0 + 3; y < y0 + 5; y++) for (let x = x0 + 3; x < x0 + 5; x++) g[y]![x] = high.has(key(c)) ? "U" : ".";
    }
  }
  // Hearths in the hearth clearings, a start at each gate.
  for (const r of [rooms[1]!, rooms[2]!]) {
    const [x, y] = cell0(r[0]!);
    for (const p of orbitT([x + 3, y + 3])) g[p[1]]![p[0]] = "H";
  }
  const [gx, gy] = centre(gateCell);
  orbitT([gx - 1, gy]).forEach((p, i) => (g[p[1]]![p[0]] = String(i + 1)));
  // Groves: the middle, and one clearing in each share. [fist, prize], from the centre of the board.
  const ox = W >> 1, oy = H >> 1;
  const groves: number[][] = [[0, -3, 0, 3]];
  if (four) {
    const [x, y] = cell0([1, 1]);
    const fs = orbitT([x + 3, y + 3]), ps = orbitT([x + 1, y + 3]);
    fs.forEach((f, i) => groves.push([f[0] - ox, f[1] - oy, ps[i]![0] - ox, ps[i]![1] - oy]));
  } else {
    const [x, y] = centre([10, 0]);
    const fs = orbitT([x, y - 1]), ps = orbitT([x, y + 1]);
    fs.forEach((f, i) => groves.push([f[0] - ox, f[1] - oy, ps[i]![0] - ox, ps[i]![1] - oy]));
  }
  // Teleport stones in blind alleys, each paired with its own turned twin across the maze.
  const blind = sorted.filter((c) => deg(c) === 1 && !roomOf.has(key(c)));
  const want: Cell[] = four ? [[2, 7], [5, 0]] : [[1, 3], [2, 11], [7, 6], [8, 10]];
  const chosen: Cell[] = [];
  for (const t of want) {
    const left = blind.filter((c) => !chosen.some((q) => key(q) === key(c)));
    if (!left.length) return null;
    chosen.push(left.reduce((a, b) => (far(b, t) < far(a, t) ? b : a)));
  }
  const stones: number[][] = [];
  const pair = (a: Cell, b: Cell) => {
    const p = centre(a), q = centre(b);
    g[p[1]]![p[0]] = "O";
    g[q[1]]![q[0]] = "O";
    stones.push([p[0], p[1], q[0], q[1]]);
  };
  if (four) for (const a of [chosen[0]!, turn(chosen[0]!), chosen[1]!, turn(chosen[1]!)]) pair(a, turn(turn(a)));
  else for (const a of chosen) pair(a, turn(a));

  return { rows: g.map((r) => r.join("").replace(/ /g, "#")), stones, groves };
}
