// The open walk's ground and everything standing on it (Part 2, between runs 4 and 5; engine/roadwalk.ts is the board).
// Ladi, 31 Dec: "can we update the assets we use for that map?", "It should feel like real terrain... similar to what we did
// for Fen's walk between run 1 & 2" (the border road, border-dress.ts, whose street stones and ruins this shares).
//
// The look is the story's own wreck field (part2-road-to-the-city.md: "rusted hulks and tilted slabs, grass between"; the road
// stills): rough grass and trodden earth, an old street that comes and goes, rusted hulks leaning out of the ground, the yard
// he has just fought in with its own walls, gate and carts, a camp's ruin with its cold fire ring, and the egg's old camp.
//
// Nothing here changes play. Every tile he can walk on stays level, everything solid stands on a solid tile, and the ground
// rises into rough banks only where the board has no ground, so the walk's edge is something he can see. The flat plane of dark
// (wayside-dress.ts, y 0.14) covers the ground; what stands above it takes the same dark on its own materials (`tweak`).
// World units are tiles, the origin at the board's middle (the yard's fire), x east and z south.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COLD, EGG, MILESTONE, MILESTONE_TILES, ROADWALK_ROWS, ROAD_X, SITES, YARD } from "../engine/roadwalk.js";
import { streetTex } from "./border-dress.js";
import { borderRuins } from "./border-ruins.js";
import { dressed } from "./camp-dress.js";
import { canvasTex, rng, roadTex, roughStone, stoneTex } from "./wayside-ground.js";
import { parsePacked, yardPackFile } from "./yard-dress.js";

/** The look's numbers (the build's, tuned by eye). */
export const ROADWALK_LOOK = {
  /** The ground's tints over its picture: grass, trodden earth, the rough banks past the edge, the far land. */
  /**
   * The night over it: how much of the sky's light is left, and how deep the dark lies off lit ground (the wayside's is 0.86). Up
   * from the board's 0.16 and 0.86, at which nothing unlit in his 10 tiles could be made out.
   */
  night: { sky: 1.5, dark: 0.5 },
  /** The egg's flooded gap and pool: still and black (0 the bright water of the islands, 1 flat and dark). */
  water: 1,
  grass: "#86956a", grass2: "#6d7f5c", earth: "#a8957a", bank: "#6f6a5a", far: "#5d6152",
  /** The banks where the ground stops: how high, over how many tiles. The land past them rolls by `hill`. */
  rise: { h: 0.75, over: 2.4, hill: 1.3 },
  /** The old street: its half width in stones, and how much of it is left at the yard's gate and at the far end (0 to 1). */
  street: { half: 2, left: [0.95, 0.42] as [number, number] },
  /** Grass: clumps a tile where it grows thick, and how tall. Low, so the lights and the marks on the ground always show. */
  tufts: { thick: 4, h: [0.16, 0.36] as [number, number], colors: ["#7f8f58", "#95995f", "#6a7d52", "#a8a26c"] },
  /** The hulks' rust, the dark inside them, and how high they and the wrecks' walls stand. */
  rust: "#cda592", hollow: "#1b1311", hulk: [1.9, 2.7] as [number, number], hull: [0.75, 1.35] as [number, number],
  /** Broken stone walls: the old camp's, and the fallen houses among the hulks. */
  camp: [0.8, 1.3] as [number, number], house: [1.2, 2.1] as [number, number],
  /** The loose stones, and how much paler the border road's ruins are here, with no lamps on them. */
  stone: "#cfc8b8", ruins: 3.4,
};

const COLS = ROADWALK_ROWS[0]!.length, ROWS = ROADWALK_ROWS.length;
const HW = (COLS - 1) / 2, HH = (ROWS - 1) / 2;
/** A board tile's middle in the world. */
const wx = (x: number) => x - HW, wz = (y: number) => y - HH;
const at = (x: number, y: number) => ROADWALK_ROWS[y]?.[x] ?? " ";
const smooth = (a: number, b: number, t: number) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const noise = (x: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(z), f = smooth(0, 1, x - i), g = smooth(0, 1, z - j);
  return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g;
};
const inYard = (x: number, y: number) => x >= YARD.x0 && x <= YARD.x1 && y >= YARD.y0 && y <= YARD.y1;

/** The solid tiles by what stands on them. Whatever is left over once the known places are taken is a hulk. */
export function roadwalkPieces() {
  const yard: [number, number][] = [], camp: [number, number][] = [], hull: [number, number][] = [], hulks: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const M = MILESTONE.at, taken = new Set<string>(), key = (x: number, y: number) => `${x},${y}`;
  const C = SITES[1]!.stop[0] - 20, own = (x: number, y: number) => [x - C, y] as const;
  const eggAt = new Set([...EGG.stones, ...EGG.arches, EGG.fireStone, EGG.penStone, ...EGG.cart].map(([x, y]) => key(x, y)));
  const [bx, by] = EGG.brazier, [cx, cy] = COLD.at;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (at(x, y) !== "#") continue;
      const [ox, oy] = own(x, y);
      if (inYard(x, y)) {
        if (x === YARD.x0 || x === YARD.x1 || y === YARD.y0 || y === YARD.y1) yard.push([x, y]);
      } else if (eggAt.has(key(x, y)) || (Math.abs(x - bx) <= 1 && Math.abs(y - by) <= 1) || (Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1) || (ox === 17 && oy === 33)) {
        // The egg's pieces, the two cold braziers and the milestone are each their own.
      } else if (ox >= 24 && ox <= 34 && oy >= 42 && oy <= 53) {
        if (!(ox >= 28 && ox <= 30 && oy >= 47 && oy <= 49)) camp.push([x, y]);
      } else if ((x >= M[0] && x < M[0] + MILESTONE.rows[0]!.length && y >= M[1] && y < M[1] + MILESTONE.rows.length) || (ox >= 26 && ox <= 32 && oy >= 15 && oy <= 21)) hull.push([x, y]);
      else if (!taken.has(key(x, y))) {
        let x1 = x, y1 = y;
        const free = (a: number, b: number) => at(a, b) === "#" && !taken.has(key(a, b));
        while (free(x1 + 1, y)) x1++;
        // (Only as deep as the whole width is solid: the waste east has eaten into one of them.)
        while (Array.from({ length: x1 - x + 1 }, (_, k) => free(x + k, y1 + 1)).every(Boolean)) y1++;
        for (let b = y; b <= y1; b++) for (let a = x; a <= x1; a++) taken.add(key(a, b));
        hulks.push({ x0: x, y0: y, x1, y1 });
      }
    }
  return { yard, camp, hull, hulks };
}

/** Tiles from each tile of the board (and a margin of `m`) to the nearest ground. */
function fromGround(m: number) {
  const W = COLS + 2 * m, H = ROWS + 2 * m, d = new Float32Array(W * H).fill(1e6);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (at(x, y) !== " ") d[(y + m) * W + x + m] = 0;
  const near = (i: number, ...n: [number, number][]) => n.forEach(([o, c]) => (d[i] = Math.min(d[i]!, (d[i + o] ?? 1e6) + c)));
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) near(y * W + x, [-1, 1], [-W, 1], [-W - 1, 1.41], [-W + 1, 1.41]);
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) near(y * W + x, [1, 1], [W, 1], [W + 1, 1.41], [W - 1, 1.41]);
  return (x: number, y: number) => d[Math.max(0, Math.min(H - 1, y + m)) * W + Math.max(0, Math.min(W - 1, x + m))]!;
}

/** Rough ground, drawn pale so the tints make it grass or earth: soft blotches, grit, short strokes. */
function groundTex() {
  return canvasTex(512, (g, r) => {
    g.fillStyle = "#c9c5b8";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 240; i++) {
      const x = r() * 512, y = r() * 512, rad = 12 + r() * 50, c = r() < 0.55 ? "70,66,56," : "240,236,220,", a = 0.07 + r() * 0.13;
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
        if (x + ox < -rad || x + ox > 512 + rad || y + oy < -rad || y + oy > 512 + rad) continue;
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        gr.addColorStop(0, `rgba(${c}${a})`);
        gr.addColorStop(1, `rgba(${c}0)`);
        g.fillStyle = gr;
        g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
    }
    for (let i = 0; i < 7000; i++) {
      const v = r();
      g.strokeStyle = v < 0.5 ? "rgba(62,60,46,0.3)" : "rgba(236,234,212,0.28)";
      g.lineWidth = 1 + r();
      const x = r() * 512, y = r() * 512;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 5, y - 2 - r() * 7);
      g.stroke();
    }
    for (let i = 0; i < 500; i++) {
      const v = 120 + r() * 90;
      g.fillStyle = `rgba(${v},${v - 6},${v - 18},0.7)`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 3);
    }
  }, 1, 31);
}

/** Old hull plate: seams, rivets, streaks of rust and pits. One repeat is two tiles. */
function rustTex() {
  return canvasTex(512, (g, r) => {
    g.fillStyle = "#c4a69a";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 500; i++) {
      const x = r() * 512, y = r() * 512, rad = 6 + r() * 34, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = ["90,44,30,", "214,150,112,", "120,104,100,"][Math.floor(r() * 3)]!;
      gr.addColorStop(0, `rgba(${c}${0.16 + r() * 0.2})`);
      gr.addColorStop(1, `rgba(${c}0)`);
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 120; i++) {
      const x = r() * 512, y = r() * 512, h = 30 + r() * 150, gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, "rgba(64,28,18,0.4)");
      gr.addColorStop(1, "rgba(64,28,18,0)");
      g.fillStyle = gr;
      g.fillRect(x, y, 2 + r() * 6, h);
    }
    for (const k of [0, 256]) {
      g.fillStyle = "rgba(38,20,16,0.75)";
      g.fillRect(0, k, 512, 4);
      g.fillRect(k, 0, 4, 512);
      for (let i = 10; i < 512; i += 28)
        for (const [x, y] of [[i, k + 14], [k + 14, i]] as const) {
          g.fillStyle = "rgba(50,28,22,0.7)";
          g.beginPath();
          g.arc(x + 1, y + 2, 5, 0, 7);
          g.fill();
          g.fillStyle = "rgba(226,190,170,0.8)";
          g.beginPath();
          g.arc(x, y, 3.5, 0, 7);
          g.fill();
        }
    }
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = r() < 0.6 ? "rgba(50,24,18,0.4)" : "rgba(235,200,180,0.25)";
      g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
    }
  }, 1, 47);
}

/** Pieces gathered into one mesh for each material, so the whole field is a handful of draws. */
class Heap {
  private parts: THREE.BufferGeometry[] = [];
  private m = new THREE.Matrix4();
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, shade = 1) {
    const h = g.index ? g.toNonIndexed() : g;
    h.applyMatrix4(this.m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(1, 1, 1)));
    h.computeVertexNormals();
    const p = h.getAttribute("position"), n = h.getAttribute("normal"), uv: number[] = [], col: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
      uv.push((ay >= ax && ay >= az ? X : ax >= az ? Z : X) / 2, (ay >= ax && ay >= az ? Z : Y) / 2);
      // darker at the foot, where the damp is
      const k = shade * (0.6 + 0.4 * smooth(0, 0.9, Y));
      col.push(k, k, k);
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute("position", p.clone()), o.setAttribute("normal", n.clone());
    o.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)), o.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    this.parts.push(o);
  }
  into(group: THREE.Group, mat: THREE.Material, shadow: boolean) {
    if (!this.parts.length) return;
    const o = new THREE.Mesh(mergeGeometries(this.parts), mat);
    this.parts.forEach((p) => p.dispose());
    o.castShadow = shadow;
    o.receiveShadow = true;
    group.add(o);
  }
}

/** A plate `len` long and `thick` deep standing on the ground, its top torn along `top(u)`, with holes rusted through at `holes`. */
function plate(len: number, thick: number, top: (u: number) => number, holes: [number, number, number][] = []) {
  const s = new THREE.Shape(), n = Math.max(6, Math.round(len * 5));
  s.moveTo(-len / 2, -0.3);
  s.lineTo(len / 2, -0.3);
  for (let i = n; i >= 0; i--) s.lineTo(-len / 2 + (len * i) / n, top(i / n));
  s.closePath();
  for (const [x, y, rad] of holes) {
    const h = new THREE.Path();
    for (let k = 0; k <= 9; k++) {
      const a = -(k / 9) * Math.PI * 2, q = rad * (0.75 + 0.5 * hash(k % 9, x * 7 + y));
      if (k) h.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      else h.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    s.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -thick / 2);
}

/** The egg camp's hedge, one tile of it: a knot of thorn, not a box. */
export function thornGeometry() {
  const r = rng(77), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.IcosahedronGeometry(0.3 + r() * 0.12, 1), p = g.getAttribute("position");
    const seen = new Map<string, number>();
    for (let k = 0; k < p.count; k++) {
      const id = `${p.getX(k).toFixed(2)},${p.getY(k).toFixed(2)},${p.getZ(k).toFixed(2)}`, f = seen.get(id) ?? 0.72 + r() * 0.6;
      seen.set(id, f);
      p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f);
    }
    g.translate((r() - 0.5) * 0.42, -0.4 + (i / 6) * 0.8, (r() - 0.5) * 0.42);
    parts.push(g);
  }
  for (let i = 0; i < 16; i++) {
    const g = new THREE.ConeGeometry(0.025, 0.34, 3).toNonIndexed(), a = r() * 6.28;
    g.translate(0, 0.42, 0).rotateZ(0.5 + r() * 1.3).rotateY(a).translate(0, -0.3 + r() * 0.7, 0);
    parts.push(g);
  }
  const out = mergeGeometries(parts);
  out.computeVertexNormals();
  return out;
}

let packs: Promise<Record<string, THREE.Object3D>> | null = null;
const WANT = new Set(["yard-wall-stub", "yard-gate-open", "yard-cage-cart-open", "yard-wagon", "yard-wagon-overturned", "yard-wagon-smashed", "yard-stake", "yard-crate", "yard-barrel", "cold-brazier", "wreck-dead-brazier", "wreck-rubble", "wreck-rib-a", "wreck-rib-b"]);
/** The yard's and the wreck's own models, each asked for once, their materials taking the walk's dark. */
function loadPieces(tweak: (m: THREE.Material) => void) {
  const file = (n: string) => fetch(`models/${n}.pack.json`).then((q) => (q.ok ? (q.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(q.status)))));
  packs ??= Promise.all([yardPackFile().catch(() => ({})), file("warm-camp").catch(() => ({})), file("wreck").catch(() => ({}))])
    .then((all) => Object.entries(Object.assign({}, ...all) as Record<string, string>).filter(([n]) => WANT.has(n)))
    .then((es) => Promise.all(es.map(([n, b64]) => parsePacked(b64).then((q) => [n, dressed(q.scene)] as const))))
    .then((es) => {
      const done = new Set<THREE.Material>();
      for (const [, o] of es)
        o.traverse((q) => {
          const m = (q as THREE.Mesh).material;
          for (const x of m ? (Array.isArray(m) ? m : [m]) : []) if (!done.has(x)) done.add(x), tweak(x);
        });
      return Object.fromEntries(es);
    });
  return packs;
}

/** Draws the walk's ground and all that stands on it into `group`. `tweak` lays the dark on what stands above the flat plane of it. */
export function dressRoadwalk(group: THREE.Group, tweak: (m: THREE.Material) => void, low = false) {
  const L = ROADWALK_LOOK, r = rng(451), far = fromGround(24), P = roadwalkPieces();
  const std = (o: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, ...o });
    tweak(m);
    return m;
  };
  const roadAt = (z: number) => wx(ROAD_X) + Math.sin(z * 0.11) * 0.35;
  // The ways people have trodden: the road, and from it to each place.
  const E = ROAD_X - 20;
  const paths: [number, number, number, number, number][] = [
    [ROAD_X, 61, ROAD_X, -30, 2.6], [ROAD_X, 48, E + 27, 48, 1.3], [ROAD_X, 35, E + 14, 35, 1.2], [ROAD_X, 18, E + 28, 18, 1.2], [E + 5, 34, E + 14, 35, 1],
  ];
  /** How trodden a place is, 0 to 1. */
  const trodden = (x: number, z: number) => {
    let k = 0;
    for (const [ax, ay, bx, by, w] of paths) {
      const x0 = wx(ax), z0 = wz(ay), dx = bx - ax, dz = by - ay, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
      k = Math.max(k, 1 - smooth(w * 0.6, w * 1.5, Math.hypot(x - x0 - dx * t, z - z0 - dz * t) + (noise(x * 0.9, z * 0.9) - 0.5) * 1.4));
    }
    return k;
  };
  const height = (x: number, z: number) => {
    // the least of the tiles round a corner, so the ground is level right up to its edge
    let d = 1e6;
    for (const ox of [-0.5, 0.5]) for (const oz of [-0.5, 0.5]) d = Math.min(d, far(Math.round(x + ox + HW), Math.round(z + oz + HH)));
    if (d <= 0) return 0;
    // the road runs on north past the board's end
    const open = z < wz(3) ? smooth(3, 7, Math.abs(x - roadAt(z))) : 1;
    return open * (L.rise.h * smooth(0, L.rise.over, d) * (0.45 + 0.9 * noise(x * 0.55, z * 0.55)) + L.rise.hill * smooth(5, 24, d) * (noise(x * 0.07, z * 0.07) + 0.4 * noise(x * 0.2, z * 0.2)));
  };

  // --- The land.
  {
    const S = [COLS + 60, ROWS + 60] as const, geo = new THREE.PlaneGeometry(S[0], S[1], S[0], S[1]).rotateX(-Math.PI / 2), p = geo.getAttribute("position"), col: number[] = [];
    const [g1, g2, earth, bank, out] = [L.grass, L.grass2, L.earth, L.bank, L.far].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = height(x, z), d = far(Math.round(x + HW), Math.round(z + HH));
      p.setY(i, y - 0.02);
      c.copy(g1).lerp(g2, noise(x * 0.16, z * 0.16));
      c.lerp(earth, Math.max(0.85 * trodden(x, z), smooth(0.58, 0.8, noise(x * 0.23 + 40, z * 0.23)) * 0.8));
      c.lerp(bank, smooth(0, 0.5, y) * 0.75).lerp(out, smooth(8, 26, d));
      c.multiplyScalar(0.9 + 0.2 * noise(x * 0.8, z * 0.8));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const map = groundTex();
    map.repeat.set(S[0] / 7, S[1] / 7);
    const land = new THREE.Mesh(geo, std({ map, vertexColors: true }));
    land.receiveShadow = true;
    group.add(land);
  }

  // What lies flat on the land: drawn before everything else see-through (orders under 0), or it would cover the lights and the
  // rings that lie on it.
  const flat = (geo: THREE.BufferGeometry, mat: THREE.Material, order = -2) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.renderOrder = order;
    group.add(m);
  };
  // --- The road: a trodden track, and on it what is left of the border road's old street.
  {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let k = 0;
    for (let z = wz(60.5); z > wz(2) - 45; z -= 0.75, k++) {
      const h = 2.5 + Math.sin(z * 0.5) * 0.22 + Math.sin(z * 1.7) * 0.1;
      pos.push(roadAt(z) - h, 0.002, z, roadAt(z) + h, 0.002, z), uv.push(0, -z / 6, 1, -z / 6);
      if (k) idx.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)), g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)), g.setIndex(idx);
    g.computeVertexNormals();
    flat(g, new THREE.MeshStandardMaterial({ map: roadTex(), color: "#b9ad98", roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    // The street stones in one sheet, worn through to the earth in patches with soft edges.
    const w = 2 * L.street.half + 1, len = 100, sheet = new THREE.PlaneGeometry(w, len, w * 3, len * 3).rotateX(-Math.PI / 2), p = sheet.getAttribute("position"), u = sheet.getAttribute("uv"), col: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i) + wz(60.5) - len / 2, y = z + HH, left = L.street.left[0] + (L.street.left[1] - L.street.left[0]) * smooth(56, 24, y);
      const gone = 0.6 * noise(x * 0.6 + 9, y * 0.35) + 0.4 * noise(x * 1.9, y * 1.7) + 0.35 * smooth(w / 2 - 1.1, w / 2, Math.abs(x));
      p.setXYZ(i, roadAt(z) + x, 0.008, z);
      u.setXY(i, x, z);
      col.push(1, 1, 1, (1 - smooth(left * 0.8 - 0.08, left * 0.8 + 0.08, gone)) * smooth(wz(60.5) - len, wz(60.5) - len + 12, z));
    }
    sheet.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    flat(sheet, new THREE.MeshStandardMaterial({ map: streetTex(), color: "#cfc6b4", vertexColors: true, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), -1);
  }
  // --- The yard's packed earth, the same as in the fight.
  {
    const map = new THREE.TextureLoader().load("textures/floor-crew-yard.webp");
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    const w = YARD.x1 - YARD.x0, h = YARD.y1 - YARD.y0;
    map.repeat.set(w / 4, h / 4);
    map.anisotropy = 4;
    const g = new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
    g.translate(wx((YARD.x0 + YARD.x1) / 2), 0.004, wz((YARD.y0 + YARD.y1) / 2));
    flat(g, new THREE.MeshStandardMaterial({ map, color: new THREE.Color("#ffffff").multiplyScalar(1.5), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }), -3);
  }

  const rust = new Heap(), hollow = new Heap(), rocks = new Heap(), shadow = !low;
  const rock = (x: number, z: number, s: number, y = 0, flatten = 0.65) => rocks.add(roughStone(s, s * flatten, s * (0.7 + r() * 0.5), r, true), x, y + s * flatten * 0.28, z, r() * 6.28, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4, 0.75 + r() * 0.4);
  // --- The wrecks' walls (the milestone's and the one with the broken door): torn hull plate along the wall tiles, ribs against it.
  {
    const set = new Set(P.hull.map(([x, y]) => `${x},${y}`)), is = (x: number, y: number) => set.has(`${x},${y}`);
    const top = (t: number, seed: number) => L.hull[0] + (L.hull[1] - L.hull[0]) * (0.75 * noise(t * 0.6, seed) + 0.25 * noise(t * 3, seed + 3));
    const run = (x0: number, y0: number, n: number, across: boolean) => {
      const mx = wx(x0) + (across ? (n - 1) / 2 : 0), mz = wz(y0) + (across ? 0 : (n - 1) / 2), start = across ? x0 : y0, seed = across ? y0 + 0.5 : x0 + 200.5, ry = across ? 0 : -Math.PI / 2;
      rust.add(plate(n, 0.16, (u) => top(start + u * n, seed)), mx, 0, mz, ry, (hash(x0, y0) - 0.5) * 0.12);
      for (let k = 0; k < n; k++) {
        const h = top(start + k + 0.5, seed) * 0.85, X = wx(x0) + (across ? k : 0), Z = wz(y0) + (across ? 0 : k), s = hash(X, Z) < 0.5 ? 1 : -1;
        if ((start + k) % 2 === 0) rust.add(new THREE.BoxGeometry(0.16, h + 0.3, 0.16), X + (across ? 0 : 0.27 * s), h / 2 - 0.1, Z + (across ? 0.27 * s : 0), 0, across ? -0.22 * s : 0, across ? 0 : 0.22 * s, 0.75);
        else rock(X + (across ? (r() - 0.5) * 0.5 : 0.28 * s), Z + (across ? 0.28 * s : (r() - 0.5) * 0.5), 0.26 + r() * 0.2);
      }
    };
    for (const [x, y] of P.hull) {
      if (!is(x - 1, y) && is(x + 1, y)) {
        let n = 1;
        while (is(x + n, y)) n++;
        // (Two walls side by side are two plates, not a ladder of short ones.)
        if (n > 2 || !(is(x, y - 1) || is(x, y + 1))) run(x, y, n, true);
      }
      if (!is(x, y - 1) && is(x, y + 1)) {
        let n = 1;
        while (is(x, y + n)) n++;
        run(x, y, n, false);
      }
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => is(x + a!, y + b!))) run(x, y, 1, true);
    }
  }
  // --- The hulks: every third a fallen house, the rest rusted wreck, a pair of torn plates leaning out of the ground with the dark between them.
  const houses: [number, number][] = [];
  let cart: { x: number; z: number } | null = null;
  P.hulks.forEach((h, i) => {
    const w = h.x1 - h.x0 + 1, d = h.y1 - h.y0 + 1, cx = wx((h.x0 + h.x1) / 2), cz = wz((h.y0 + h.y1) / 2), q = hash(h.x0, h.y0);
    // North of the old camp, its cart on its side (the road stills' third).
    if (h.x0 === E + 31 && h.y0 === 40) return void (cart = { x: cx, z: cz });
    if (i % 3 === 1) {
      for (let y = h.y0; y <= h.y1; y++) for (let x = h.x0; x <= h.x1; x++) houses.push([wx(x), wz(y)]);
      return;
    }
    // (A piece of plate is turned to run north to south, then leaned east or west: Heap turns before it leans.)
    const tall = L.hulk[0] + (L.hulk[1] - L.hulk[0]) * q, side = q < 0.5 ? 1 : -1, lean = 0.2 + 0.12 * hash(h.y0, h.x0);
    const torn = (seed: number, k: number) => (u: number) => tall * k * (0.62 + 0.38 * noise(u * 5 + seed, seed)) * (noise(u * 9, seed + 4) < 0.2 ? 0.72 : 1);
    // The plates run north to south across the hulk, leaning east or west within its own tiles.
    const reach = Math.max(0.25, w / 2 - 0.45), n = w > 2 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const f = k / (n - 1), x = cx + side * (-reach + f * reach * 1.15), size = 1 - 0.28 * f;
      const holes: [number, number, number][] = k === 0 ? [] : [[-d * 0.2, tall * size * 0.3, 0.2], [d * 0.2, tall * size * 0.28, 0.15]];
      rust.add(plate(d * (0.94 - 0.12 * f), 0.14, torn(i * 7 + k, size), holes), x, 0, cz + (hash(i, k) - 0.5) * 0.15, Math.PI / 2, side * lean, 0, 1 - 0.12 * k);
      // Braces from this plate to the next, and the dark behind it.
      if (k < n - 1) {
        hollow.add(new THREE.BoxGeometry(reach * 1.1, tall * size * 0.4, d * 0.5), x + (side * reach * 1.15) / (n - 1) / 2, tall * size * 0.22, cz);
        for (const b of [-0.28, 0.3]) rust.add(new THREE.BoxGeometry(reach * 1.25, 0.12, 0.14), x + (side * reach * 1.15) / (n - 1) / 2, tall * size * (0.5 + b * 0.3), cz + b * d, 0, 0, side * (b - 0.2), 0.8);
      }
    }
    // A long torn slab leaning over the lot, and what has dropped off it.
    const slab = new THREE.BoxGeometry(0.13, tall * 1.15, d * 0.55);
    rust.add(slab, cx + side * 0.1, tall * 0.5, cz + (q - 0.5) * 0.4, 0, 0, -side * (lean + 0.22), 1.1);
    for (let k = 0; k < w * d * 0.8; k++) {
      const x = cx + (r() - 0.5) * (w - 0.4), z = cz + (r() < 0.5 ? -1 : 1) * (d / 2 - 0.2 - r() * 0.2);
      if (r() < 0.5) rust.add(new THREE.BoxGeometry(0.3 + r() * 0.35, 0.05, 0.2 + r() * 0.25), x, 0.12, z, r() * 3, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7, 0.85);
      else rock(x, z, 0.25 + r() * 0.25);
    }
  });
  const pale = (m: THREE.Material) => (tweak(m), (m as THREE.MeshStandardMaterial).color.multiplyScalar(L.ruins));
  group.add(borderRuins(houses, [], pale, low, L.house), borderRuins(P.camp.map(([x, y]) => [wx(x), wz(y)]), [], pale, low, L.camp));
  // --- The old camp's fire ring: cobbles, with grass grown through it.
  const ring = [wx(E + 29), wz(48)] as const;
  for (let k = 0; k < 34; k++) {
    const a = (k / 17) * Math.PI * 2 + (k >= 17 ? 0.18 : 0), up = k >= 17;
    rock(ring[0] + Math.cos(a) * (1.15 + (r() - 0.5) * 0.12), ring[1] + Math.sin(a) * (1.15 + (r() - 0.5) * 0.12), up ? 0.34 : 0.46, up ? 0.2 : 0, 0.75);
  }
  // --- The milestone, leaning, a worn plate on its road side.
  {
    const x = wx(E + 17), z = wz(33);
    rocks.add(roughStone(0.62, 1.7, 0.42, r), x, 0.7, z, 0.2, 0.05, -0.07, 1.15);
    rust.add(new THREE.BoxGeometry(0.03, 0.34, 0.24), x + 0.33, 0.95, z, 0.2, 0, -0.07, 1.1);
    for (let k = 0; k < 4; k++) rock(x + (r() - 0.5) * 0.7, z + (r() - 0.5) * 0.7, 0.24 + r() * 0.12);
  }
  // --- The milestone wreck's drop: black down there. Lights and sight cross it, he can't.
  {
    const g = MILESTONE_TILES.drop.map(([x, y]) => new THREE.PlaneGeometry(1.02, 1.02).rotateX(-Math.PI / 2).translate(wx(x), 0.012, wz(y)));
    flat(mergeGeometries(g), new THREE.MeshBasicMaterial({ color: "#040405" }));
  }
  // --- The egg: its six stones, each its own shape, its arches' broken legs, and the rubble's stones on its shore.
  EGG.stones.forEach(([x, y], i) => {
    const X = wx(x), Z = wz(y), sh = [[0.55, 1.7, 0.5], [0.95, 0.8, 0.8], [0.7, 1.25, 0.7], [0.45, 1.4, 0.8], [0.85, 1.1, 0.5], [0.75, 0.6, 0.9]][i]!;
    rocks.add(roughStone(sh[0]!, sh[1]!, sh[2]!, r, i % 2 === 1), X, sh[1]! * 0.42, Z, i * 0.9, 0.04, 0.05 * (i % 3), 1.1);
    for (let k = 0; k < 3; k++) rock(X + (r() - 0.5) * 0.8, Z + (r() - 0.5) * 0.8, 0.2);
  });
  for (const [x, y] of [EGG.fireStone, EGG.penStone]) rocks.add(roughStone(0.75, 1.2, 0.65, r), wx(x), 0.5, wz(y), 0.5, 0.05, 0.05, 1.1);
  for (const [x, y] of EGG.arches) {
    const toward = Math.sign(EGG.brazier[0] - x);
    for (let k = 0; k < 5; k++) rocks.add(roughStone(0.72 - k * 0.02, 0.42, 0.68, r), wx(x), 0.2 + k * 0.4, wz(y), (r() - 0.5) * 0.16, 0, 0, 0.9 + r() * 0.25);
    // the springing of an arch that is gone
    rocks.add(roughStone(0.62, 0.36, 0.6, r), wx(x) + toward * 0.24, 2.15, wz(y), 0, 0, toward * -0.35, 1);
  }
  // --- The edge: stones and scrap tumbled along the foot of the banks, all of it past the ground.
  for (let y = -3; y < ROWS + 3; y++)
    for (let x = -3; x < COLS + 3; x++) {
      const d = far(x, y);
      if (d < 0.9 || d > 3.2 || hash(x + 0.3, y) > (d < 1.5 ? 0.5 : 0.22) * (low ? 0.6 : 1)) continue;
      if (y < 3 && Math.abs(x - ROAD_X) < 5) continue;
      const X = wx(x) + (r() - 0.5) * 0.4, Z = wz(y) + (r() - 0.5) * 0.4, up = height(X, Z), s = 0.3 + r() * r() * 0.75;
      if (hash(x, y + 0.7) < 0.13) rust.add(new THREE.BoxGeometry(0.1, 0.7 + r() * 1.1, 0.4 + r() * 0.5), X, up + 0.25, Z, r() * 6.28, (r() - 0.5) * 0.5, 0.4 + r() * 0.5, 0.85);
      else rock(X, Z, s, up);
    }
  // --- Loose stones on the open ground, small enough to step over.
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) if (at(x, y) === "." && !inYard(x, y) && hash(x * 1.7, y * 2.3) < (low ? 0.08 : 0.16)) rock(wx(x) + (r() - 0.5) * 0.8, wz(y) + (r() - 0.5) * 0.8, 0.08 + r() * 0.13);

  const rustMat = std({ map: rustTex(), color: L.rust, vertexColors: true, side: THREE.DoubleSide });
  rust.into(group, rustMat, shadow);
  hollow.into(group, std({ color: L.hollow }), false);
  rocks.into(group, std({ map: stoneTex(17), color: L.stone, vertexColors: true, flatShading: true }), shadow);

  // --- Grass: low clumps on the open ground, thinner where it is trodden, thick at the feet of things and up the banks.
  {
    const blades: THREE.BufferGeometry[] = [], b = rng(5);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.28 + b(), tip = 0.2 + b() * 0.35, h = 0.7 + b() * 0.5, w = 0.055, g = new THREE.BufferGeometry(), c = Math.cos(a), s = Math.sin(a), o = 0.09;
      g.setAttribute("position", new THREE.Float32BufferAttribute([c * o - s * w, 0, s * o + c * w, c * o + s * w, 0, s * o - c * w, c * (o + tip), h, s * (o + tip)], 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.15, 1.15, 1.15], 3));
      blades.push(g);
      // Its other side, lit from above as this one is (a two-sided material would turn the light round and leave it black).
      const back = g.clone();
      for (const n of ["position", "normal", "color"]) {
        const q = back.getAttribute(n), [X, Y, Z] = [q.getX(0), q.getY(0), q.getZ(0)];
        q.setXYZ(0, q.getX(1), q.getY(1), q.getZ(1)), q.setXYZ(1, X, Y, Z);
      }
      blades.push(back);
    }
    const clump = mergeGeometries(blades), mat = std({ vertexColors: true }), cells = new Map<string, { m: THREE.Matrix4; c: THREE.Color }[]>();
    // (Nothing grows on the milestone wreck's decks or in its drop.)
    const hulkTop = new Set([...MILESTONE_TILES.high, ...MILESTONE_TILES.stair, ...MILESTONE_TILES.drop].map(([x, y]) => `${x},${y}`));
    const q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), tint = L.tufts.colors.map((c) => new THREE.Color(c));
    for (let y = -2; y < ROWS + 2; y++)
      for (let x = -2; x < COLS + 2; x++) {
        const d = far(x, y), t = at(x, y);
        if (hulkTop.has(`${x},${y}`) || d > 2.6 || t === "~" || t === "B" || (t === "#" && !(x === E + 29)) || inYard(x, y)) continue;
        const X = wx(x), Z = wz(y), beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => at(x + a!, y + c!) === "#");
        const grow = Math.max(0, (smooth(0.25, 0.7, 1 - noise(X * 0.23 + 40, Z * 0.23)) + (beside ? 0.5 : 0)) * (1 - 0.92 * trodden(X, Z)));
        const n = Math.floor(grow * L.tufts.thick * (low ? 0.45 : 1) + r());
        for (let k = 0; k < n; k++) {
          const px = X + r() - 0.5, pz = Z + r() - 0.5, h = L.tufts.h[0] + (L.tufts.h[1] - L.tufts.h[0]) * r() * (beside || d > 0 ? 1.3 : 1), s = 0.45 + r() * 0.4, id = `${Math.floor(x / 20)},${Math.floor(y / 20)}`;
          if (!cells.has(id)) cells.set(id, []);
          cells.get(id)!.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(px, height(px, pz) - 0.02, pz), q.setFromAxisAngle(Y, r() * 6.28), new THREE.Vector3(s, h, s)), c: tint[Math.floor(r() * tint.length)]!.clone().multiplyScalar(0.8 + r() * 0.35) });
        }
      }
    // In squares of the map, so only those in view are drawn.
    for (const list of cells.values()) {
      const im = new THREE.InstancedMesh(clump, mat, list.length);
      list.forEach((o, i) => (im.setMatrixAt(i, o.m), im.setColorAt(i, o.c)));
      im.receiveShadow = true;
      im.computeBoundingSphere();
      group.add(im);
    }
  }

  // --- The models: the yard as he left it, the cold fires, the carts.
  loadPieces(tweak)
    .then((ms) => {
      if (!group.parent) return;
      const put = (n: string, x: number, z: number, deg = 0, s: number | [number, number, number] = 1, y = 0) => {
        const src = ms[n];
        if (!src) return;
        const o = src.clone();
        o.position.set(x, y, z);
        o.rotation.y = (deg * Math.PI) / 180;
        if (typeof s === "number") o.scale.setScalar(s);
        else o.scale.set(...s);
        group.add(o);
      };
      // The walls: the yard's own stub, a length for each two wall tiles, drawn as one instanced mesh a part.
      const stub = ms["yard-wall-stub"], spots: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      const yard = new Set(P.yard.map(([x, y]) => `${x},${y}`)), used = new Set<string>();
      const lay = (x: number, y: number, across: boolean) => {
        const b = across ? [x + 1, y] : [x, y + 1], k = `${x},${y}`, k2 = `${b[0]},${b[1]}`;
        if (used.has(k) || !yard.has(k)) return;
        const two = yard.has(k2) && !used.has(k2);
        used.add(k), two && used.add(k2);
        const f = hash(x, y), mx = two ? (x + b[0]!) / 2 : x, my = two ? (y + b[1]!) / 2 : y;
        spots.push(new THREE.Matrix4().compose(new THREE.Vector3(wx(mx), 0, wz(my)), q.setFromAxisAngle(up, (across ? 0 : Math.PI / 2) + (f < 0.5 ? Math.PI : 0) + (f - 0.5) * 0.08), new THREE.Vector3(two ? 1.04 : 0.55, 0.62 + 0.5 * hash(y, x), 0.9)));
      };
      for (let x = YARD.x0; x <= YARD.x1; x++) lay(x, YARD.y0, true), lay(x, YARD.y1, true);
      for (let y = YARD.y0; y <= YARD.y1; y++) lay(YARD.x0, y, false), lay(YARD.x1, y, false);
      stub?.updateMatrixWorld(true);
      stub?.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const im = new THREE.InstancedMesh(m.geometry, m.material, spots.length);
        spots.forEach((s, i) => im.setMatrixAt(i, s.clone().multiply(m.matrixWorld)));
        im.castShadow = shadow;
        im.receiveShadow = true;
        group.add(im);
      });
      put("yard-gate-open", 0, wz(YARD.y0));
      put("yard-cage-cart-open", wx(E + 12), wz(65), 0, 0.95);
      put("yard-stake", wx(E + 27), wz(66));
      put("yard-wagon", wx(E + 11.5), wz(76), 4, 0.72);
      put("yard-wagon", wx(E + 27.5), wz(76), 176, 0.72);
      // Outside the breach, the cart that was smashed coming in, and the wall's stones.
      put("yard-wagon-smashed", wx(YARD.x0 - 2.4), wz(74.6), 90, 0.95);
      put("wreck-rubble", wx(YARD.x0 - 1.4), wz(69.6), 40, 0.9);
      put("cold-brazier", wx(COLD.at[0]), wz(COLD.at[1]));
      put("wreck-dead-brazier", wx(EGG.brazier[0]), wz(EGG.brazier[1]));
      if (cart) put("yard-wagon-overturned", cart.x, cart.z, 90, 0.85);
      put("yard-wagon-overturned", wx((EGG.cart[0]![0] + EGG.cart[1]![0]) / 2), wz(EGG.cart[0]![1]), 0, 0.72);
      // Ship's ribs standing on the banks.
      const ribs: [number, number, number][] = [[2.6, 12, 20], [3, 46, 160], [2.5, 57, 60], [57.5, 14, 200], [57.5, 36.5, 100], [22, 0.2, 10], [57, 27, 330], [2.4, 30 - 9.5, 90]];
      ribs.forEach(([x, y, deg], i) => at(Math.round(E + x), Math.round(y)) === " " && put(i % 2 ? "wreck-rib-a" : "wreck-rib-b", wx(E + x), wz(y), deg, 0.75, -0.3));
    })
    .catch(() => {
      /* missing: the ground and the wrecks still stand */
    });
}
