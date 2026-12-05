// The wreck city's islands (maps thread, 5 Dec): pieces of fallen island still floating low over the city, with houses
// built under and between them so their lights don't travel as far (Ladi, 4 Dec). Nothing is built on top of one.
// Dressing only: no tile changes. Each wreck stays under capOf's ceiling everywhere it reaches, so the camera that
// looks north and down never loses the middle of a walkable tile behind one. The houses under a wreck are cut down to
// clear its underside.

import * as THREE from "three";

/** One wreck, in city tiles: where it hangs, how far it may reach, its top, and its look. */
interface WreckSpec {
  at: [number, number];
  /** The farthest its rim may reach from `at`, in tiles (east-west, north-south); it stops sooner where the ceiling drops. */
  reach: [number, number];
  /** How high its top is at the middle (tiles). */
  top: number;
  /** How thick the rock under the rim is, and how far the underside hangs at the middle. */
  rim: number;
  hang: number;
  /** Which way and how much the top tips (a slope across it, tiles of height per tile). */
  tilt: [number, number];
  seed: number;
}

/** The maps thread's wrecks. The first six hang over the city's own houses; the last three are far out in the dark. */
export const CITY_WRECKS: WreckSpec[] = [
  // west, over the block beside the arrival road (the wide one between the road and the warehouse yard lane)
  { at: [-44, -11], reach: [8, 9], top: 8.4, rim: 2.0, hang: 3.2, tilt: [0.08, 0.03], seed: 1 },
  // over the block west of the Fixer's door, between the yard lane and the street's first alleys
  { at: [-12, -9], reach: [5.5, 4.5], top: 8.2, rim: 1.8, hang: 2.6, tilt: [-0.05, 0.06], seed: 2 },
  // south of the Fixer's street, over the houses facing it, running on off the board
  { at: [6, 16], reach: [11, 6], top: 8.0, rim: 2.0, hang: 3.0, tilt: [0.04, -0.07], seed: 3 },
  { at: [31, 17], reach: [9, 6], top: 7.6, rim: 2.0, hang: 2.8, tilt: [-0.06, -0.05], seed: 4 },
  // south-west, west of the road as it comes in
  { at: [-41, 12], reach: [6, 5], top: 7.4, rim: 2.0, hang: 2.4, tilt: [0.05, -0.04], seed: 5 },
  // east, off the board past the end of the Fixer's street
  { at: [53, 5], reach: [7, 8], top: 8.6, rim: 2.0, hang: 3.0, tilt: [-0.07, 0.02], seed: 6 },
  // north-west corner, by the order's wall
  { at: [-47, -39], reach: [6, 4], top: 8.0, rim: 2.0, hang: 2.6, tilt: [0.06, 0.04], seed: 7 },
  // far out: big ones, the lie of the wreck lands round the city
  { at: [-78, -18], reach: [16, 12], top: 13, rim: 2, hang: 7, tilt: [0.04, 0.02], seed: 8 },
  { at: [80, -22], reach: [15, 11], top: 12, rim: 2, hang: 6, tilt: [-0.05, 0.03], seed: 9 },
  { at: [70, 28], reach: [13, 10], top: 11, rim: 2, hang: 6, tilt: [-0.03, -0.04], seed: 10 },
];

export const WRECK_LOOK = {
  /** The least a wreck's top may be anywhere (where the ceiling drops below it, the rim stops). */
  least: 6.2,
  /** The lowest its underside comes, and how far a house under it is kept below it. */
  floor: 3.0,
  clear: 0.25,
  segments: 18,
  rings: 6,
  grass: "#3e4934",
  earth: "#54463a",
  rock: "#6a625a",
  root: "#2f2720",
  /** Baked night light: base, the sky's lift on what faces it, and the warm light from below. */
  night: { sky: [-0.3, 0.85, 0.45] as [number, number, number], base: 0.14, lift: 0.4, under: 0.3, warm: "#ff9a4a" },
};

const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** A wreck worked out against the ceiling: its rim's reach at each bearing, and its top and underside at any point. */
export interface Wreck {
  spec: WreckSpec;
  radius: number[];
  /** Height of the top and the underside at a point (city tiles), or null outside the rim. */
  at(x: number, y: number): { top: number; under: number; rho: number } | null;
}

/** The ceiling over a point: the least of capOf over the tiles round it. */
function ceilingAt(cap: (x: number, y: number) => number, x: number, y: number) {
  let c = 99;
  for (const [dx, dy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, 0]] as const) c = Math.min(c, cap(Math.round(x + dx), Math.round(y + dy)));
  return c;
}

function work(spec: WreckSpec, cap: (x: number, y: number) => number): Wreck {
  const S = WRECK_LOOK.segments, [cx, cy] = spec.at, [rx, ry] = spec.reach;
  const topAt = (x: number, y: number) => spec.top + spec.tilt[0] * (x - cx) + spec.tilt[1] * (y - cy);
  // March out on each bearing until the ceiling would cut the top below its least, or the reach ends.
  let radius: number[] = [];
  for (let j = 0; j < S; j++) {
    const a = (j / S) * Math.PI * 2, ux = Math.cos(a) * rx, uy = Math.sin(a) * ry;
    let r = 0.15;
    for (; r < 1; r += 0.02) {
      const x = cx + ux * r, y = cy + uy * r;
      if (ceilingAt(cap, x, y) < Math.max(WRECK_LOOK.least, Math.min(topAt(x, y), spec.top) - 0.6)) break;
    }
    radius.push(r * (0.7 + 0.3 * hash(j, spec.seed, 3)));
  }
  // Smooth the rim so it reads as one broken piece, not a star.
  for (let k = 0; k < 1; k++) radius = radius.map((r, j) => Math.min(r, (radius[(j + S - 1) % S]! + 2 * r + radius[(j + 1) % S]!) / 4 + 0.03));
  const w: Wreck = {
    spec,
    radius,
    at(x, y) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy);
      let a = Math.atan2(dy, dx);
      if (a < 0) a += Math.PI * 2;
      const f = (a / (Math.PI * 2)) * S, j0 = Math.floor(f) % S, j1 = (j0 + 1) % S, t = f - Math.floor(f);
      const R = radius[j0]! * (1 - t) + radius[j1]! * t;
      if (d > R) return null;
      const rho = d / R;
      const top = Math.min(topAt(x, y) - 0.5 * rho * rho, ceilingAt(cap, x, y) - 0.15);
      const under = Math.max(WRECK_LOOK.floor, top - spec.rim - spec.hang * (1 - rho * rho));
      return { top, under, rho };
    },
  };
  return w;
}

let worked: Wreck[] | null = null;
/** The wrecks worked out once against the city's ceiling (capOf, city-dress.ts). */
export function cityWrecks(cap: (x: number, y: number) => number) {
  return (worked ??= CITY_WRECKS.map((s) => work(s, cap)));
}

/** How high a house at a city tile may stand, under the wrecks (99 where none is over it). */
export function wreckCeiling(wrecks: Wreck[], x: number, y: number) {
  let c = 99;
  for (const w of wrecks)
    for (const [dx, dy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, 0]] as const) {
      const p = w.at(x + dx, y + dy);
      if (p) c = Math.min(c, p.under - WRECK_LOOK.clear);
    }
  return c;
}

/**
 * The wrecks' meshes: a grassed top, a lip of earth, and the island's rock tapering under it, with roots hanging.
 * `wx`, `wz` put a city tile in the world.
 */
export function wreckMeshes(wrecks: Wreck[], wx: (x: number) => number, wz: (y: number) => number, mat: (m: THREE.Material) => THREE.Material, /* not given the dark: the light is baked */ low: boolean) {
  const L = WRECK_LOOK, group = new THREE.Group(), S = L.segments, N = low ? 3 : L.rings;
  const pos: number[] = [], col: number[] = [], c = new THREE.Color();
  const roots: number[][] = [];
  // The night's own light on them, baked in: the dark takes everything above a lamp's height (duskify), and a wreck is
  // all above it, so it carries its own. Cold sky on what faces up, the houses' warm light caught on what faces down
  // (the light that does not travel), nothing on the rest.
  const sky = new THREE.Vector3(...L.night.sky).normalize(), warm = new THREE.Color(L.night.warm), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  let caught = 1, pass = 0;
  // Smooth noise over the world, for the turf's bare patches (so the top is not cut into wedges).
  const vn = (x: number, z: number, k: number, sd: number) => {
    const X = x / k, Z = z / k, x0 = Math.floor(X), z0 = Math.floor(Z), fx = X - x0, fz = Z - z0;
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const h = (i: number, j: number) => hash(x0 + i, z0 + j, sd);
    return (h(0, 0) * (1 - sx) + h(1, 0) * sx) * (1 - sz) + (h(0, 1) * (1 - sx) + h(1, 1) * sx) * sz;
  };
  const grass = new THREE.Color(L.grass), earth = new THREE.Color(L.earth), stone = new THREE.Color(L.rock), t1 = new THREE.Color();
  const turf = (p: number[]) => {
    const e = vn(p[0]!, p[2]!, 2.2, 31), r = vn(p[0]!, p[2]!, 1.3, 32);
    t1.copy(grass).lerp(earth, Math.min(1, Math.max(0, (e - 0.5) * 3.5)));
    if (r > 0.78) t1.lerp(stone, Math.min(1, (r - 0.78) * 6));
    return t1.multiplyScalar(0.85 + 0.3 * vn(p[0]!, p[2]!, 0.7, 33));
  };
  const tri = (a: number[], b: number[], d: number[], color: string | null, shade: number) => {
    u.set(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!);
    v.set(d[0]! - a[0]!, d[1]! - a[1]!, d[2]! - a[2]!);
    n.crossVectors(u, v).normalize();
    if (n.y < 0 && pass === 0) n.negate();
    const up = Math.max(0, n.dot(sky)), down = Math.max(0, -n.y);
    const lit = shade * (L.night.base + L.night.lift * up), wk = L.night.under * down * caught;
    for (const p of [a, b, d]) {
      if (color) c.set(color);
      else c.copy(turf(p));
      c.multiplyScalar(lit);
      pos.push(p[0]!, p[1]!, p[2]!), col.push(c.r + warm.r * wk, c.g + warm.g * wk, c.b + warm.b * wk);
    }
  };
  for (const w of wrecks) {
    // only the ones over the city catch its light
    caught = w.spec.seed <= 7 ? 1 : 0.25;
    const { spec } = w, [cx, cy] = spec.at, [rx, ry] = spec.reach;
    // a point on ring i (0 the middle, N the rim) at bearing j, as city x, y
    const xy = (i: number, j: number, out = 1): [number, number] => {
      const a = ((j % S) / S) * Math.PI * 2, r = (i / N) * w.radius[j % S]! * out * 0.999;
      return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r];
    };
    const top: number[][][] = [], under: number[][][] = [];
    for (let i = 0; i <= N; i++) {
      top.push([]), under.push([]);
      for (let j = 0; j < S; j++) {
        const [x, y] = xy(i, j), p = w.at(x, y) ?? { top: spec.top, under: spec.top - spec.rim, rho: 1 };
        const bump = i === N ? 0 : (hash(i, j, spec.seed) - 0.5) * 0.4;
        top[i]!.push([wx(x), Math.min(p.top, p.top + bump * 0.5), wz(y)]);
        // the underside is rough: each point knocked about, more so toward the middle
        const knock = i === N ? 0 : (hash(i, j, spec.seed + 50) - 0.5) * 0.9 * (1 - i / N + 0.3);
        under[i]!.push([wx(x), p.under + knock, wz(y)]);
        if (i === N - 1 && hash(j, spec.seed, 77) < (low ? 0.15 : 0.35)) roots.push([wx(x), p.under + knock, wz(y), 0.6 + hash(j, spec.seed, 78) * 1.6]);
      }
    }
    pass = 0;
    // The top: grass, darker toward the rim, with bare earth and rock showing through.
    for (let i = 0; i < N; i++)
      for (let j = 0; j < S; j++) {
        const a = top[i]![j]!, b = top[i]![(j + 1) % S]!, d = top[i + 1]![(j + 1) % S]!, e = top[i + 1]![j]!;
        if (i > 0) tri(a, d, b, null, 1 - 0.1 * (i / N));
        tri(a, e, d, null, 1 - 0.1 * (i / N));
      }
    pass = 1;
    // The lip: earth showing under the turf, a little out and down from the rim.
    const lip: number[][] = [];
    for (let j = 0; j < S; j++) {
      const [x, y] = xy(N, j, 1.03), t = top[N]![j]!;
      lip.push([wx(x), t[1]! - 0.5 - 0.4 * hash(j, spec.seed, 11), wz(y)]);
    }
    for (let j = 0; j < S; j++) {
      const k = (j + 1) % S, sh = 0.85 + 0.3 * hash(j, spec.seed, 12);
      tri(top[N]![j]!, lip[j]!, lip[k]!, L.earth, sh), tri(top[N]![j]!, lip[k]!, top[N]![k]!, L.earth, sh);
      tri(lip[j]!, under[N]![j]!, under[N]![k]!, L.rock, sh), tri(lip[j]!, under[N]![k]!, lip[k]!, L.rock, sh);
    }
    // The underside: rock, from the rim in to the hanging middle.
    for (let i = N; i > 0; i--)
      for (let j = 0; j < S; j++) {
        const k = (j + 1) % S, a = under[i]![j]!, b = under[i]![k]!, d = under[i - 1]![k]!, e = under[i - 1]![j]!;
        const sh = 0.7 + 0.35 * hash(i, j, spec.seed + 20);
        tri(a, d, b, L.rock, sh);
        if (i > 1) tri(a, e, d, L.rock, sh);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const rock = mat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  group.add(new THREE.Mesh(g, rock));
  // Roots hanging from the rim's underside.
  if (roots.length) {
    const rm = mat(new THREE.MeshBasicMaterial({ color: L.root }));
    const geo = new THREE.CylinderGeometry(0.03, 0.06, 1, 4).translate(0, -0.5, 0);
    const inst = new THREE.InstancedMesh(geo, rm, roots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    roots.forEach(([x, y, z, len], i) => {
      e.set((hash(i, 1, 91) - 0.5) * 0.4, 0, (hash(i, 2, 91) - 0.5) * 0.4);
      m.compose(new THREE.Vector3(x, y! + 0.1, z), q.setFromEuler(e), new THREE.Vector3(1, len, 1));
      inst.setMatrixAt(i, m);
    });
    group.add(inst);
  }
  return group;
}
