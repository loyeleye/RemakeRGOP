// Lighthouse Point, Dark Harvest's second map: islands in a dark sea round a lighthouse (docs: "Dark Harvest:
// Lighthouse Point map plan"). The ground is drawn here, in code, rather than by a tool. There are four fixed island
// sets, and each round plays one; the teleporters' routes and the lighthouse island's staircases are drawn afresh
// from the round's seed.
import type { Isles } from "./harvest.js";

/**
 * The map's numbers, in tiles. `size` is the whole square; the lighthouse island reaches `light` from the centre,
 * its middle tier starts `tiers[0]` in and its top `tiers[1]` in. `isles` dark islands of mixed sizes lie scattered
 * at random in the sea, and a home of `home` radius sits in each corner, `corner` out along both axes.
 */
export const LIGHTHOUSE = { size: 281, light: 28, tiers: [19, 10] as const, isles: 12, corner: 112, home: 13, teleporters: 3, toLight: 4, escapes: 3, gap: 7 } as const;

const C = (LIGHTHOUSE.size - 1) / 2;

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

/** The main radii of the dark islands: a few big ones, more middling ones, and some small. */
const SIZES = [26, 23, 20, 18, 16, 15, 14, 13, 11, 10, 9, 8];

/**
 * The islands, drawn from `seed`: twelve dark islands of mixed sizes, each a cluster of round lobes (a main one and up
 * to three more, which can make it long, crooked or bent round a bay), scattered at random with sea between every
 * pair. Null when they won't all fit.
 */
export function drawIsles(seed: number): Isles | null {
  const rnd = stream(seed * 7919 + 13);
  const homes: Isles["homes"] = [
    [-LIGHTHOUSE.corner, -LIGHTHOUSE.corner, LIGHTHOUSE.home],
    [LIGHTHOUSE.corner, -LIGHTHOUSE.corner, LIGHTHOUSE.home],
    [LIGHTHOUSE.corner, LIGHTHOUSE.corner, LIGHTHOUSE.home],
    [-LIGHTHOUSE.corner, LIGHTHOUSE.corner, LIGHTHOUSE.home],
  ];
  const dark: (readonly [number, number, number])[] = [], lobes: (readonly [number, number, number])[][] = [];
  // Every lobe placed so far, and the homes and lighthouse island, as circles to keep clear of.
  const taken: [number, number, number][] = [[0, 0, LIGHTHOUSE.light], ...homes.map(([x, y, r]) => [x, y, r + 1] as [number, number, number])];
  const edge = C - 4;
  for (const r of SIZES) {
    let placed = false;
    for (let tries = 0; tries < 400 && !placed; tries++) {
      // The island's own shape, about its main lobe at (0, 0).
      const shape: [number, number, number][] = [[0, 0, r]];
      const extra = r >= 12 ? 1 + Math.floor(rnd() * 3) : Math.floor(rnd() * 2);
      let heading = rnd() * Math.PI * 2;
      for (let k = 0; k < extra; k++) {
        // Each lobe off the last, turning a little: a chain that can curl into a crescent or run out long.
        const [px, py, pr] = shape[shape.length - 1]!, lr = Math.max(5, Math.round(pr * (0.5 + rnd() * 0.35)));
        heading += (rnd() - 0.5) * 1.8;
        const d = pr * (0.55 + rnd() * 0.3) + lr * 0.4;
        shape.push([Math.round(px + Math.cos(heading) * d), Math.round(py + Math.sin(heading) * d), lr]);
      }
      const x = Math.round((rnd() * 2 - 1) * (edge - r)), y = Math.round((rnd() * 2 - 1) * (edge - r));
      const placedLobes = shape.map(([lx, ly, lr]) => [x + lx, y + ly, lr] as [number, number, number]);
      // Inside the map, and clear of everything else by a strip of sea (the shore wanders by up to a sixth of a lobe).
      const fits = placedLobes.every(([lx, ly, lr]) => Math.abs(lx) + lr * 1.17 < edge && Math.abs(ly) + lr * 1.17 < edge && taken.every(([tx, ty, tr]) => Math.hypot(lx - tx, ly - ty) > (lr + tr) * 1.17 + LIGHTHOUSE.gap));
      if (!fits) continue;
      taken.push(...placedLobes);
      dark.push([x, y, r]);
      lobes.push(placedLobes);
      placed = true;
    }
    if (!placed) return null;
  }
  return { light: LIGHTHOUSE.light, tiers: LIGHTHOUSE.tiers, dark, homes, lobes };
}

/**
 * Lighthouse Point's four island sets (Ladi, 21 Dec): four fixed layouts, each a different scatter of twelve
 * islands, and every round plays one of them. The first four seeds whose draws fit.
 */
export const LIGHTHOUSE_SETS: Isles[] = (() => {
  const sets: Isles[] = [];
  for (let s = 1; sets.length < 4; s++) {
    const isles = drawIsles(s);
    if (isles) sets.push(withShade(isles));
  }
  return sets;
})();

/**
 * How far behind a thicket its shadow from the beam reaches, in tiles. A mask that ducks into one when the
 * warning comes lets the beam pass over it (Ladi, 22 Dec).
 */
export const SHADE_LENGTH = 5;

/** The island set with its shadows from the beam, worked out the first time they're asked for. */
function withShade(isles: Isles): Isles {
  let shade: Uint8Array | undefined;
  Object.defineProperty(isles, "shade", { enumerable: false, get: () => (shade ??= shadeOf(isles)) });
  Object.defineProperty(isles, "size", { enumerable: false, value: LIGHTHOUSE.size });
  return isles;
}

/** 1 on every tile with a thicket between it and the lighthouse, no more than SHADE_LENGTH tiles away. */
function shadeOf(isles: Isles): Uint8Array {
  const N = LIGHTHOUSE.size, C = N >> 1, g = groundOf(isles).g, out = new Uint8Array(N * N);
  const thicket = (x: number, y: number) => g[C + y]?.[C + x] === "#";
  for (let y = -C; y <= C; y++)
    for (let x = -C; x <= C; x++) {
      const r = Math.hypot(x, y);
      if (r <= isles.light || g[C + y]![C + x] === "~" || thicket(x, y)) continue;
      for (let k = 1; k <= SHADE_LENGTH; k++) {
        const f = 1 - k / r;
        if (thicket(Math.round(x * f), Math.round(y * f))) {
          out[(C + y) * N + C + x] = 1;
          break;
        }
      }
    }
  return out;
}

/** Which island set a round's seed plays: spread so that one round's set says nothing of the next's. */
export function lighthouseSet(seed: number): number {
  return (Math.imul(seed ^ 0x5bd1e995, 2654435761) >>> 0) % LIGHTHOUSE_SETS.length;
}

/** The first set: the one the map shows before a round is drawn. */
export const LIGHTHOUSE_ISLES: Isles = LIGHTHOUSE_SETS[0]!;

/** How far out an island's lobe reaches at angle `a`: its radius, wandering in and out as it goes round. */
function shore(r: number, a: number, p1: number, p2: number, p3: number) {
  return r * (1 + 0.09 * Math.sin(2 * a + p1) + 0.06 * Math.sin(3 * a + p2) + 0.04 * Math.sin(5 * a + p3));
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
/** The ground of an island set, the same every round: its islands, thickets, braziers, starts and wisp marks. */
const grounds = new WeakMap<Isles, { g: string[][]; braziers: [number, number][] }>();
function groundOf(ISLES: Isles): { g: string[][]; braziers: [number, number][] } {
  const cached = grounds.get(ISLES);
  if (cached) return cached;
  const N = LIGHTHOUSE.size, g: string[][] = Array.from({ length: N }, () => Array<string>(N).fill("~"));
  const at = (x: number, y: number) => (Math.abs(x) <= C && Math.abs(y) <= C ? g[C + y]![C + x]! : "X");
  const put = (x: number, y: number, ch: string) => {
    if (Math.abs(x) <= C && Math.abs(y) <= C) g[C + y]![C + x] = ch;
  };
  // The ground, the same every round.
  const ground = stream(1);
  const isle = (cx: number, cy: number, r: number) => {
    const p1 = ground() * 6.28, p2 = ground() * 6.28, p3 = ground() * 6.28;
    for (let y = -Math.ceil(r * 1.2); y <= Math.ceil(r * 1.2); y++)
      for (let x = -Math.ceil(r * 1.2); x <= Math.ceil(r * 1.2); x++) if (Math.hypot(x, y) <= shore(r, Math.atan2(y, x), p1, p2, p3)) put(cx + x, cy + y, ".");
  };
  // The lighthouse island: three tiers, each a level up from the one below.
  for (let y = -LIGHTHOUSE.light; y <= LIGHTHOUSE.light; y++)
    for (let x = -LIGHTHOUSE.light; x <= LIGHTHOUSE.light; x++) {
      const r = Math.hypot(x, y);
      if (r <= LIGHTHOUSE.tiers[1]) put(x, y, "K");
      else if (r <= LIGHTHOUSE.tiers[0]) put(x, y, "U");
      else if (r <= LIGHTHOUSE.light) put(x, y, ".");
    }
  for (const isleLobes of ISLES.lobes!) for (const [x, y, r] of isleLobes) isle(x, y, r);
  const coved = new Set<number>();
  // Coves: on the bigger lobes the sea bites in here and there, so no island is just a round blob.
  ISLES.lobes!.forEach((isleLobes, i) => {
    const [mx, my] = ISLES.dark[i]!;
    for (const [cx, cy, r] of isleLobes) {
      if (r < 11) continue;
      for (let n = 0; n < 1 + Math.floor(ground() * 2); n++) {
        const a = ground() * 6.28, br = r * (0.3 + ground() * 0.2), bx = cx + Math.cos(a) * r * 1.02, by = cy + Math.sin(a) * r * 1.02;
        // (Never into the island's middle, where its brazier stands.)
        if (Math.hypot(bx - mx, by - my) - br < 7) continue;
        for (let y = -Math.ceil(br); y <= Math.ceil(br); y++)
          for (let x = -Math.ceil(br); x <= Math.ceil(br); x++)
            if (Math.hypot(x, y) <= br && at(Math.round(bx + x), Math.round(by + y)) === ".") (put(Math.round(bx + x), Math.round(by + y), "~"), coved.add((Math.round(by + y) + C) * N + Math.round(bx + x) + C));
      }
    }
  });
  for (const [x, y, r] of ISLES.homes) isle(x, y, r);
  // Cover on the dark islands: thickets, more on a bigger lobe, kept off its middle and its edge.
  for (const isleLobes of ISLES.lobes!)
    for (const [cx, cy, r] of isleLobes)
      for (let n = 0; n < Math.max(1, Math.round((r * r) / 70)); n++) {
        const a = ground() * 6.28, d = r * (0.35 + ground() * 0.4), size = 1.4 + ground() * 1.6, tx = Math.round(cx + Math.cos(a) * d), ty = Math.round(cy + Math.sin(a) * d);
        for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y * 1.2) <= size && at(tx + x, ty + y) === ".") put(tx + x, ty + y, "#");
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
        if (patch.length >= 40) continue;
        let wet = 0, dry = 0;
        for (const [px, py] of patch) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) at(px + dx, py + dy) === "~" ? wet++ : at(px + dx, py + dy) === "#" && dry++;
        for (const [px, py] of patch) put(px, py, wet > dry ? "~" : "#");
      }
  }
  // Each island's middle, where its brazier will stand, is kept clear of thicket.
  for (const [cx, cy] of ISLES.dark) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) <= 3.2 && at(cx + x, cy + y) === "#") put(cx + x, cy + y, ".");
  // Ground that thickets or a cove cut off from its island's middle: a way is cleared to it through the thicket, or
  // the cove is filled back in along it. With only open sea between, it goes under the sea.
  {
    const open = (x: number, y: number) => at(x, y) === "." || at(x, y) === "U" || at(x, y) === "K";
    const key = (x: number, y: number) => (y + C) * N + x + C;
    const fill = (sx: number, sy: number, into: Set<number>) => {
      const list: [number, number][] = [[sx, sy]];
      into.add(key(sx, sy));
      for (let k = 0; k < list.length; k++) {
        const [px, py] = list[k]!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const qx = px + dx, qy = py + dy;
          if (open(qx, qy) && !into.has(key(qx, qy))) (into.add(key(qx, qy)), list.push([qx, qy]));
        }
      }
      return list;
    };
    const anchors: [number, number][] = [[0, LIGHTHOUSE.tiers[0] + 4], ...ISLES.dark.map(([x, y]) => [x, y] as [number, number]), ...ISLES.homes.map(([x, y]) => [x, y] as [number, number])];
    // One piece at a time: joining one up changes what's joined, so it's all worked out again after each.
    for (let round = 0; round < 40; round++) {
      const main = new Set<number>();
      for (const [x, y] of anchors) if (open(x, y) && !main.has(key(x, y))) fill(x, y, main);
      let changed = false;
      const seen = new Set<number>();
      for (let y = -C; y <= C && !changed; y++)
        for (let x = -C; x <= C && !changed; x++) {
          if (!open(x, y) || main.has(key(x, y)) || seen.has(key(x, y))) continue;
          const patch = fill(x, y, seen);
          // The shortest way through thicket to ground that is joined up.
          const from = new Map<number, number>(), q: number[] = [];
          for (const [px, py] of patch) (from.set(key(px, py), -1), q.push(key(px, py)));
          let hit = -1;
          for (let k = 0; k < q.length && hit < 0; k++) {
            const cx = (q[k]! % N) - C, cy = Math.floor(q[k]! / N) - C;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
              const nx = cx + dx, ny = cy + dy, nk = key(nx, ny);
              if (from.has(nk)) continue;
              if (main.has(nk)) (from.set(nk, q[k]!), (hit = nk));
              else if (at(nx, ny) === "#" || coved.has(nk)) (from.set(nk, q[k]!), q.push(nk));
              if (hit >= 0) break;
            }
          }
          // (Two tiles wide, so it doesn't read as a crack.)
          if (hit >= 0)
            for (let k = from.get(hit)!; k >= 0 && !patch.some(([px, py]) => key(px, py) === k); k = from.get(k)!)
              for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]] as const) {
                const x2 = (k % N) - C + dx, y2 = Math.floor(k / N) - C + dy;
                if (at(x2, y2) === "#" || coved.has(key(x2, y2))) (put(x2, y2, "."), coved.delete(key(x2, y2)));
              }
          else for (const [px, py] of patch) put(px, py, "~");
          changed = true;
        }
      if (!changed) break;
    }
  }
  // The map's edge.
  for (let k = -C; k <= C; k++) for (const e of [-C, -C + 1, C - 1, C]) (put(k, e, "X"), put(e, k, "X"));

  // Braziers: one in the middle of each dark island, one at each home, the lighthouse brazier at the centre, and the
  // small ones round the lighthouse island's two lower tiers.
  const braziers: [number, number][] = [[0, 0]];
  for (const [x, y] of [...ISLES.dark, ...ISLES.homes]) braziers.push([x, y]);
  // A big island has a second, out on its farthest lobe.
  ISLES.lobes!.forEach((isleLobes, i) => {
    const [x, y, r] = ISLES.dark[i]!;
    const far = isleLobes.slice(1).sort((p, q) => Math.hypot(q[0] - x, q[1] - y) - Math.hypot(p[0] - x, p[1] - y))[0];
    // (Only where that lobe's middle is still ground, with ground all round it: a cove may have taken it.)
    const ground3 = far && [-2, -1, 0, 1, 2].every((dy) => [-2, -1, 0, 1, 2].every((dx) => at(far[0] + dx, far[1] + dy) === "."));
    if (r >= 18 && far && far[2] >= 8 && Math.hypot(far[0] - x, far[1] - y) >= 12 && ground3) braziers.push([far[0], far[1]]);
  });
  for (let k = 0; k < 4; k++) {
    const a = (Math.PI / 2) * k + Math.PI / 4;
    braziers.push([Math.round(Math.cos(a) * 24), Math.round(Math.sin(a) * 24)]);
    braziers.push([Math.round(Math.cos(a + Math.PI / 4) * 14.5), Math.round(Math.sin(a + Math.PI / 4) * 14.5)]);
  }
  for (const [x, y] of braziers) put(x, y, "H");

  // Starts round each home brazier, and two wisp marks on each home island.
  ISLES.homes.forEach(([hx, hy], i) => {
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 8 + (k * Math.PI) / 4;
      put(hx + Math.round(3.4 * Math.cos(a)), hy + Math.round(3.4 * Math.sin(a)), "1234"[i]!);
    }
    const sx = -Math.sign(hx), sy = -Math.sign(hy);
    put(hx + sx * 7, hy + sy * 2, "abcd"[i]!);
    put(hx + sx * 2, hy + sy * 7, "abcd"[i]!);
  });

  const out = { g, braziers };
  grounds.set(ISLES, out);
  return out;
}

export function lighthouseLayout(seed: number, attempt = 0, ISLES: Isles = LIGHTHOUSE_ISLES): LighthouseLayout | null {
  const N = LIGHTHOUSE.size, base = groundOf(ISLES), g = base.g.map((row) => [...row]), braziers = base.braziers;
  const at = (x: number, y: number) => (Math.abs(x) <= C && Math.abs(y) <= C ? g[C + y]![C + x]! : "X");
  const put = (x: number, y: number, ch: string) => {
    if (Math.abs(x) <= C && Math.abs(y) <= C) g[C + y]![C + x] = ch;
  };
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
  const free = (cx: number, cy: number, from: number, to: number, ok: (ch: string) => boolean, tries = 300, gap = 4): [number, number] | null => {
    for (let k = 0; k < tries; k++) {
      const a = rnd() * 6.28, d = from + rnd() * (to - from), x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
      const near = (q: [number, number], m: number) => Math.hypot(q[0] - x, q[1] - y) < m;
      if (!ok(at(x, y)) || [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => !ok(at(x + dx!, y + dy!)))) continue;
      if (pads.some((q) => near(q, gap)) || braziers.some((q) => near(q, 4))) continue;
      return [x, y];
    }
    return null;
  };
  const floor = (ch: string) => ch === ".";
  // A free spot anywhere on an island (a dark one, 0-11, or a home, 12-15): on any of its lobes, a teleporter out
  // toward the lobe's edge, a landing nearer its middle.
  const onIsle = (i: number, pad: boolean): [number, number] | null => {
    const lobes = i < LIGHTHOUSE.isles ? ISLES.lobes![i]! : [ISLES.homes[i - LIGHTHOUSE.isles]!];
    const area = lobes.map(([, , r]) => r * r), total = area.reduce((a, b) => a + b, 0);
    for (let k = 0; k < 40; k++) {
      let pick = rnd() * total, n = 0;
      while (pick > area[n]! && n < lobes.length - 1) pick -= area[n++]!;
      const [cx, cy, r] = lobes[n]!;
      // (Landings may stand closer together: a small island can be landed on from many places.)
      const spot = pad ? free(cx, cy, r * 0.35, r * 0.8, floor, 12) : free(cx, cy, r * 0.15, r * 0.75, floor, 12, 2);
      if (spot) return spot;
    }
    return null;
  };
  // Islands by number: 0-7 the dark islands, 8-11 the homes, 12 the lighthouse island.
  const LIGHT = LIGHTHOUSE.isles + 4;
  const centre = (i: number): readonly [number, number, number] => (i < LIGHTHOUSE.isles ? ISLES.dark[i]! : ISLES.homes[i - LIGHTHOUSE.isles]!);
  // Where each teleporter leads: an island. Each dark island's three lead to three different places, and four of all
  // of them (on four different islands) go to the lighthouse island. Each home's three lead to three different dark
  // islands. Every dark island and every home is led to by at least one, so no one is ever stranded.
  const dark = Array.from({ length: LIGHTHOUSE.isles }, (_, i) => i), homes = [0, 1, 2, 3].map((k) => LIGHTHOUSE.isles + k);
  const lead = new Map<number, number[]>();
  const toLight = new Set(shuffle([...dark]).slice(0, LIGHTHOUSE.toLight));
  for (const i of dark) lead.set(i, toLight.has(i) ? [LIGHT] : []);
  // A loop through every dark island in a random order, so each can be reached from any other.
  const loop = shuffle([...dark]);
  loop.forEach((i, k) => lead.get(i)!.push(loop[(k + 1) % loop.length]!));
  // First, one way into every home, from different dark islands; then fill the rest at random.
  const intoHome = shuffle([...dark]);
  homes.forEach((h, k) => lead.get(intoHome[k]!)!.push(h));
  for (const i of dark) {
    const mine = lead.get(i)!;
    const others = shuffle([...dark.filter((j) => j !== i), ...homes].filter((j) => !mine.includes(j)));
    while (mine.length < LIGHTHOUSE.teleporters) mine.push(others.pop()!);
  }
  for (const h of homes) lead.set(h, shuffle([...dark]).slice(0, LIGHTHOUSE.teleporters));
  // From every home, the teleporters must lead on to every dark island and to the lighthouse island (a ring of islands
  // that only lead to each other would be cut off). Where that fails, the draw is passed over.
  for (const h of homes) {
    const got = new Set([h]), todo = [h];
    while (todo.length) for (const n of lead.get(todo.pop()!) ?? []) if (!got.has(n)) (got.add(n), todo.push(n));
    if (dark.some((i) => !got.has(i)) || !got.has(LIGHT)) return null;
  }

  const portals: number[][] = [];
  for (const [from, tos] of lead) {
    const [fx, fy, fr] = centre(from);
    for (const to of tos) {
      const pad = onIsle(from, true);
      // Land on the far island somewhere open, clear of its own teleporters: on the lighthouse island, its shore tier.
      const land = to === LIGHT ? free(0, 0, LIGHTHOUSE.tiers[0] + 2, LIGHTHOUSE.light - 2, floor) : onIsle(to, false);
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

  // Last, any scrap of ground the braziers and teleporters have shut off (a tile or two) is filled with thicket.
  {
    const walk = (ch: string) => ch !== "~" && ch !== "#" && ch !== "X" && ch !== "H";
    const seen = new Set<number>();
    for (let y = -C; y <= C; y++)
      for (let x = -C; x <= C; x++) {
        if (!walk(at(x, y)) || seen.has((y + C) * N + x + C)) continue;
        const patch: [number, number][] = [[x, y]];
        seen.add((y + C) * N + x + C);
        for (let k = 0; k < patch.length; k++) {
          const [px, py] = patch[k]!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const qx = px + dx, qy = py + dy, key = (qy + C) * N + qx + C;
            if (walk(at(qx, qy)) && !seen.has(key)) (seen.add(key), patch.push([qx, qy]));
          }
        }
        if (patch.length >= 40 || !patch.every(([px, py]) => at(px, py) === ".")) continue;
        // A scrap out in the water goes under it; one among thickets becomes thicket.
        let wet = 0, dry = 0;
        for (const [px, py] of patch) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) at(px + dx, py + dy) === "~" ? wet++ : at(px + dx, py + dy) === "#" && dry++;
        for (const [px, py] of patch) put(px, py, wet > dry ? "~" : "#");
      }
  }
  const four = g.map((r) => r.join(""));
  // Two guilds: the north-west and south-east homes, as guilds 1 and 2. The other two homes stay as empty islands.
  const two = four.map((r) => [...r].map((ch) => ({ "2": ".", b: ".", "4": ".", d: ".", "3": "2", c: "b" })[ch] ?? ch).join(""));
  return { four, two, portals, escapes };
}
