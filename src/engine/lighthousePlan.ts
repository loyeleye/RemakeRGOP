// Lighthouse Point, Dark Harvest's second map: islands in a dark sea round a lighthouse (docs: "Dark Harvest:
// Lighthouse Point map plan"). The ground is drawn here, in code, rather than by a tool: the islands' shapes are
// the same every round, and the teleporters' routes and the lighthouse island's staircases are drawn afresh from
// the round's seed.
import type { Isles } from "./harvest.js";

/**
 * The map's numbers, in tiles. `size` is the whole square; the lighthouse island reaches `light` from the centre,
 * its middle tier starts `tiers[0]` in and its top `tiers[1]` in. Eight dark islands of about `isle` radius stand
 * `ring` out, and a home of `home` radius sits in each corner, `corner` out along both axes.
 */
export const LIGHTHOUSE = { size: 281, light: 28, tiers: [19, 10] as const, ring: 85, isle: 16, isles: 8, corner: 112, home: 13, teleporters: 3, toLight: 4, escapes: 3 } as const;

const C = (LIGHTHOUSE.size - 1) / 2;

/** The islands as the rules see them (see harvest.ts): every one a rough circle, here its mean radius. */
export const LIGHTHOUSE_ISLES: Isles = {
  light: LIGHTHOUSE.light,
  tiers: LIGHTHOUSE.tiers,
  // Round the ring, clockwise from just east of north, so that each home has two islands nearest it.
  dark: Array.from({ length: LIGHTHOUSE.isles }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI / LIGHTHOUSE.isles) * (2 * i + 1);
    return [Math.round(Math.cos(a) * LIGHTHOUSE.ring), Math.round(Math.sin(a) * LIGHTHOUSE.ring), LIGHTHOUSE.isle] as const;
  }),
  // The four guilds go round the corners in turn: north-west, north-east, south-east, south-west.
  homes: [
    [-LIGHTHOUSE.corner, -LIGHTHOUSE.corner, LIGHTHOUSE.home],
    [LIGHTHOUSE.corner, -LIGHTHOUSE.corner, LIGHTHOUSE.home],
    [LIGHTHOUSE.corner, LIGHTHOUSE.corner, LIGHTHOUSE.home],
    [-LIGHTHOUSE.corner, LIGHTHOUSE.corner, LIGHTHOUSE.home],
  ],
};

/** A seeded random stream: the same seed gives the same draw on the server and every screen. */
function stream(seed: number) {
  let a = (seed * 2654435761 + 977) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How far out an island's shore lies at angle `a`: its radius, wandering a little in and out as it goes round. */
function shore(r: number, a: number, p1: number, p2: number) {
  return r * (1 + 0.08 * Math.sin(2 * a + p1) + 0.06 * Math.sin(3 * a + p2));
}

export interface LighthouseLayout {
  /** The four-guild board and the two-guild one (guilds in the north-west and south-east corners). */
  four: string[];
  two: string[];
  /** One-way teleporters, as [x, y, to x, to y] in board tiles: step onto the first and you are at the second. */
  portals: number[][];
  /** Escape teleporters on the lighthouse island, as [x, y] in board tiles: step onto one and you are at your home. */
  escapes: number[][];
}

/**
 * The board for a round. `shape` fixes the islands (the same every round); `seed` draws where the teleporters lead and
 * where the lighthouse island's staircases stand.
 */
export function lighthouseLayout(seed: number, attempt = 0): LighthouseLayout | null {
  const N = LIGHTHOUSE.size, g: string[][] = Array.from({ length: N }, () => Array<string>(N).fill("~"));
  const at = (x: number, y: number) => (Math.abs(x) <= C && Math.abs(y) <= C ? g[C + y]![C + x]! : "X");
  const put = (x: number, y: number, ch: string) => {
    if (Math.abs(x) <= C && Math.abs(y) <= C) g[C + y]![C + x] = ch;
  };
  // The ground, the same every round.
  const ground = stream(1);
  const isle = (cx: number, cy: number, r: number) => {
    const p1 = ground() * 6.28, p2 = ground() * 6.28;
    for (let y = -Math.ceil(r * 1.2); y <= Math.ceil(r * 1.2); y++)
      for (let x = -Math.ceil(r * 1.2); x <= Math.ceil(r * 1.2); x++) if (Math.hypot(x, y) <= shore(r, Math.atan2(y, x), p1, p2)) put(cx + x, cy + y, ".");
  };
  // The lighthouse island: three tiers, each a level up from the one below.
  for (let y = -LIGHTHOUSE.light; y <= LIGHTHOUSE.light; y++)
    for (let x = -LIGHTHOUSE.light; x <= LIGHTHOUSE.light; x++) {
      const r = Math.hypot(x, y);
      if (r <= LIGHTHOUSE.tiers[1]) put(x, y, "K");
      else if (r <= LIGHTHOUSE.tiers[0]) put(x, y, "U");
      else if (r <= LIGHTHOUSE.light) put(x, y, ".");
    }
  for (const [x, y, r] of LIGHTHOUSE_ISLES.dark) isle(x, y, r);
  for (const [x, y, r] of LIGHTHOUSE_ISLES.homes) isle(x, y, r);
  // Cover on the dark islands: a few thickets, kept off the middle (the brazier) and the edges.
  for (const [cx, cy, r] of LIGHTHOUSE_ISLES.dark)
    for (let n = 0; n < 4; n++) {
      const a = ground() * 6.28, d = r * (0.35 + ground() * 0.3), size = 1.4 + ground() * 1.3, tx = Math.round(cx + Math.cos(a) * d), ty = Math.round(cy + Math.sin(a) * d);
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y * 1.2) <= size && at(tx + x, ty + y) === ".") put(tx + x, ty + y, "#");
    }
  // A pocket of ground that thickets and the shore shut off from the rest of its island is filled in.
  {
    const open = (x: number, y: number) => at(x, y) === ".";
    const seen = new Set<number>();
    for (let y = -C; y <= C; y++)
      for (let x = -C; x <= C; x++) {
        if (!open(x, y) || seen.has((y + C) * N + x + C)) continue;
        const patch: [number, number][] = [[x, y]];
        seen.add((y + C) * N + x + C);
        for (let k = 0; k < patch.length; k++) {
          const [px, py] = patch[k]!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const qx = px + dx, qy = py + dy, key = (qy + C) * N + qx + C;
            if (open(qx, qy) && !seen.has(key)) (seen.add(key), patch.push([qx, qy]));
          }
        }
        if (patch.length < 40) for (const [px, py] of patch) put(px, py, "#");
      }
  }
  // The map's edge.
  for (let k = -C; k <= C; k++) for (const e of [-C, -C + 1, C - 1, C]) (put(k, e, "X"), put(e, k, "X"));

  // Braziers: one in the middle of each dark island, one at each home, the lighthouse brazier at the centre, and the
  // small ones round the lighthouse island's two lower tiers.
  const braziers: [number, number][] = [[0, 0]];
  for (const [x, y] of [...LIGHTHOUSE_ISLES.dark, ...LIGHTHOUSE_ISLES.homes]) braziers.push([x, y]);
  for (let k = 0; k < 4; k++) {
    const a = (Math.PI / 2) * k + Math.PI / 4;
    braziers.push([Math.round(Math.cos(a) * 24), Math.round(Math.sin(a) * 24)]);
    braziers.push([Math.round(Math.cos(a + Math.PI / 4) * 14.5), Math.round(Math.sin(a + Math.PI / 4) * 14.5)]);
  }
  for (const [x, y] of braziers) put(x, y, "H");

  // Starts round each home brazier, and two wisp marks on each home island.
  LIGHTHOUSE_ISLES.homes.forEach(([hx, hy], i) => {
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 8 + (k * Math.PI) / 4;
      put(hx + Math.round(3.4 * Math.cos(a)), hy + Math.round(3.4 * Math.sin(a)), "1234"[i]!);
    }
    const sx = -Math.sign(hx), sy = -Math.sign(hy);
    put(hx + sx * 7, hy + sy * 2, "abcd"[i]!);
    put(hx + sx * 2, hy + sy * 7, "abcd"[i]!);
  });

  // From here on, the round's own draw.
  const rnd = stream(seed * 31 + attempt + 7);
  const shuffle = <T>(xs: T[]) => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [xs[i], xs[j]] = [xs[j]!, xs[i]!];
    }
    return xs;
  };
  // One staircase per tier, on different sides of the hill: the second at least a third of the way round from the first.
  const a0 = rnd() * 6.28, a1 = a0 + (2.1 + rnd() * 2.1) * (rnd() < 0.5 ? 1 : -1);
  for (const [a, r] of [[a0, LIGHTHOUSE.tiers[0]], [a1, LIGHTHOUSE.tiers[1]]] as const) {
    const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
    // Three tiles wide, across the tier's edge, from a tile below it to a tile above.
    for (let along = -1.5; along <= 1.5; along += 0.5)
      for (let w = -1.5; w <= 1.5; w += 0.5) put(Math.round(ux * (r + along) + vx * w), Math.round(uy * (r + along) + vy * w), "S");
  }

  // Teleporters. A free tile on an island, clear of its brazier and of the other teleporters: [x, y].
  const pads: [number, number][] = [];
  const free = (cx: number, cy: number, from: number, to: number, ok: (ch: string) => boolean): [number, number] | null => {
    for (let k = 0; k < 300; k++) {
      const a = rnd() * 6.28, d = from + rnd() * (to - from), x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
      const near = (q: [number, number], m: number) => Math.hypot(q[0] - x, q[1] - y) < m;
      if (!ok(at(x, y)) || [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => !ok(at(x + dx!, y + dy!)))) continue;
      if (pads.some((q) => near(q, 4)) || braziers.some((q) => near(q, 4))) continue;
      return [x, y];
    }
    return null;
  };
  const floor = (ch: string) => ch === ".";
  // Islands by number: 0-7 the dark islands, 8-11 the homes, 12 the lighthouse island.
  const LIGHT = LIGHTHOUSE.isles + 4;
  const centre = (i: number): readonly [number, number, number] => (i < LIGHTHOUSE.isles ? LIGHTHOUSE_ISLES.dark[i]! : LIGHTHOUSE_ISLES.homes[i - LIGHTHOUSE.isles]!);
  // Where each teleporter leads: an island. Each dark island's three lead to three different places, and four of all
  // of them (on four different islands) go to the lighthouse island. Each home's three lead to three different dark
  // islands. Every dark island and every home is led to by at least one, so no one is ever stranded.
  const dark = Array.from({ length: LIGHTHOUSE.isles }, (_, i) => i), homes = [0, 1, 2, 3].map((k) => LIGHTHOUSE.isles + k);
  const lead = new Map<number, number[]>();
  const toLight = new Set(shuffle([...dark]).slice(0, LIGHTHOUSE.toLight));
  for (const i of dark) lead.set(i, toLight.has(i) ? [LIGHT] : []);
  // First, one way into every home, from different dark islands; then fill the rest at random.
  const intoHome = shuffle([...dark]);
  homes.forEach((h, k) => lead.get(intoHome[k]!)!.push(h));
  for (const i of dark) {
    const mine = lead.get(i)!;
    const others = shuffle([...dark.filter((j) => j !== i), ...homes].filter((j) => !mine.includes(j)));
    while (mine.length < LIGHTHOUSE.teleporters) mine.push(others.pop()!);
  }
  for (const h of homes) lead.set(h, shuffle([...dark]).slice(0, LIGHTHOUSE.teleporters));
  // Every dark island must be led to from somewhere.
  const into = new Set([...lead.values()].flat());
  if (dark.some((i) => !into.has(i))) return null;

  const portals: number[][] = [];
  for (const [from, tos] of lead) {
    const [fx, fy, fr] = centre(from);
    for (const to of tos) {
      const pad = free(fx, fy, fr * 0.45, fr * 0.8, floor);
      // Land on the far island somewhere open, clear of its own teleporters: on the lighthouse island, its shore tier.
      const land = to === LIGHT ? free(0, 0, LIGHTHOUSE.tiers[0] + 2, LIGHTHOUSE.light - 2, floor) : free(centre(to)[0], centre(to)[1], centre(to)[2] * 0.3, centre(to)[2] * 0.7, floor);
      if (!pad || !land) return null;
      pads.push(pad, land);
      put(pad[0], pad[1], "O");
      portals.push([pad[0] + C, pad[1] + C, land[0] + C, land[1] + C]);
    }
  }
  // Escape teleporters: on every tier of the lighthouse island, a way straight home.
  const escapes: number[][] = [];
  const tiers: [number, number, string][] = [[LIGHTHOUSE.tiers[0] + 2, LIGHTHOUSE.light - 2, "."], [LIGHTHOUSE.tiers[1] + 2, LIGHTHOUSE.tiers[0] - 2, "U"], [4, LIGHTHOUSE.tiers[1] - 2, "K"]];
  for (const [from, to, ch] of tiers)
    for (let n = 0; n < (ch === "K" ? 2 : LIGHTHOUSE.escapes); n++) {
      const pad = free(0, 0, from, to, (t) => t === ch);
      if (!pad) return null;
      pads.push(pad);
      put(pad[0], pad[1], "O");
      escapes.push([pad[0] + C, pad[1] + C]);
    }

  const four = g.map((r) => r.join(""));
  // Two guilds: the north-west and south-east homes, as guilds 1 and 2. The other two homes stay as empty islands.
  const two = four.map((r) => [...r].map((ch) => ({ "2": ".", b: ".", "4": ".", d: ".", "3": "2", c: "b" })[ch] ?? ch).join(""));
  return { four, two, portals, escapes };
}
