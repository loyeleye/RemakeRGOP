// The open walk's ground and everything standing on it (Part 2, between runs 4 and 5; engine/roadwalk.ts is the board).
// Ladi, 31 Dec: "can we update the assets we use for that map?", "It should feel like real terrain... similar to what we did
// for Fen's walk between run 1 & 2" (the border road, border-dress.ts, whose street stones and ruins this shares).
//
// Then, of the first try: "I'd expect it to be the same terrain as the walk between 1 & 2 because we are leaving out of the same
// place". So this is that road's own ground: its earth, its street and cart ruts, its fallen houses and heaped stone, all drawn by
// border-dress.ts and border-ruins.ts, the street's last stretch laid where it lies there. The yard has the walls, gate and carts of
// runs 2 to 4. Only the walk's own places differ: the two wrecks, the old camp's fire ring, the milestone, and the egg.
//
// Nothing here changes play. Everything he can walk on is level, everything solid stands on a solid tile, and more fallen houses
// stand past the ground's edge, so the edge is something he can see. The flat plane of dark (wayside-dress.ts, y 0.14) covers the
// ground; what stands above it takes the same dark on its own materials (`tweak`).
// World units are tiles, the origin at the board's middle (the yard's fire), x east and z south.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COLD, EGG, MILESTONE, MILESTONE_TILES, ROADWALK_ROWS, ROAD_X, SITES, YARD } from "../engine/roadwalk.js";
import { borderTiles } from "../engine/border.js";
import { BORDER_LOOK, borderLand, dressRuts, flatTiles, streetMat } from "./border-dress.js";
import { borderRuins } from "./border-ruins.js";
import { chargeStones, type StoneLook } from "./charge-stones.js";
import { dressed } from "./camp-dress.js";
import { canvasTex, rng, roughStone, stoneTex } from "./wayside-ground.js";
import { parsePacked, yardPackFile } from "./yard-dress.js";

/** The look's numbers (the build's, tuned by eye). */
export const ROADWALK_LOOK = {
  /**
   * The night over it: how much of the sky's light is left, and how deep the dark lies off lit ground (the wayside's is 0.86). Up
   * from the board's 0.16 and 0.86, at which nothing unlit in his 10 tiles could be made out.
   */
  night: { sky: 1.9, dark: 0.35 },
  /**
   * Lamplight, as on the border road, whose stone and street look as they do because its lamps light them from the side. `see`: a
   * light over him that shows what is in his 10 tiles (its height, how far south of him it hangs, power and reach), well under a
   * lamp's, so lit ground still stands out. `pools`: every other pool of light on the walk (Solenne's, the boy's, a woken light's)
   * throws a border lamp's light: this many at once (fewer on a phone), this strong, this far past its circle.
   */
  lamps: { see: { h: 4.6, south: 2, power: 85, reach: 26 }, pools: { most: 6, low: 3, power: 20, beyond: 4 } },
  /** The egg's flooded gap and pool: still and black (0 the bright water of the islands, 1 flat and dark; a little past it takes the last of the blue). */
  water: 1.2,
  /** The wrecks' rust, and how high their walls stand (the milestone's and the one with the broken door). */
  rust: "#cda592", hull: [0.75, 1.35] as [number, number],
  /** The yard's packed earth past its walls: whole for `out` tiles, then worn away over `over` more. */
  yard: { out: 2, over: 5 },
  /** The old camp's broken stone walls. */
  camp: [1.5, 2.4] as [number, number],
  /** How many tiles deep the fallen houses stand where the ground stops. */
  edge: 2.3,
  /** Loose stone, and how much paler the border road's ruins are here, where the light is lower. */
  stone: "#cfc8b8", ruins: 1.9,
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

/** The street and its cart ruts, in the world: the border road's last stretch where it lies (its yard is this yard, 34 south of its middle), the road north, and a way to each place. */
export function roadwalkStreet() {
  const on = new Map<string, [number, number]>(), put = (x: number, z: number) => on.set(`${x},${z}`, [x, z]);
  for (const [x, z] of [...borderTiles(":"), ...borderTiles("o")]) if (z >= 17) put(x, z - 34);
  const gate = wz(YARD.y0), box = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(wx(x), wz(y));
  };
  for (let x = -3; x <= 3; x++) put(x, gate - 1);
  for (let x = -1; x <= 1; x++) put(x, gate);
  const E = ROAD_X - 20;
  box(ROAD_X - 2, -14, ROAD_X + 2, YARD.y0 - 1);
  box(ROAD_X + 3, 47, E + 27, 49), box(E + 16, 32, ROAD_X - 3, 34), box(ROAD_X + 3, 17, E + 26, 19);
  const solid = (x: number, z: number) => at(x + HW, z + HH) === "#";
  return { street: [...on.values()].filter(([x, z]) => !solid(x, z)), ruts: Array.from({ length: gate - wz(10) + 1 }, (_, i) => [0, wz(10) + i] as [number, number]) };
}

/** Where the walk's ground stops, the tiles past it that fallen houses stand on: not over the road's way on north, nor round the yard, whose own walls bound it. */
export function roadwalkEdge() {
  const far = fromGround(4), out: [number, number][] = [];
  for (let y = -3; y < ROWS + 3; y++)
    for (let x = -3; x < COLS + 3; x++) {
      const d = far(x, y);
      if (d <= 0 || d > ROADWALK_LOOK.edge || (y < 3 && Math.abs(x - ROAD_X) < 4)) continue;
      if (y >= YARD.y0 && x > YARD.x0 - 7 && x < YARD.x1 + 4 && (y > YARD.y0 + 2 || (x >= YARD.x0 - 1 && x <= YARD.x1 + 1))) continue;
      out.push([x, y]);
    }
  return out;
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
const WANT = new Set(["yard-walls-breached", "yard-wall-stub", "yard-gate-open", "yard-cage-cart-open", "yard-wagon", "yard-wagon-overturned", "yard-wagon-smashed", "yard-stake", "cold-brazier", "wreck-dead-brazier", "wreck-rubble"]);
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

/** The walk's lamplight (ROADWALK_LOOK.lamps), stepped each frame. Every light is made once, so the scene's lights never change in number. */
export class RoadLamps {
  readonly all = new THREE.Group();
  private see = new THREE.PointLight(BORDER_LOOK.lamp.color, 0, 1, 1.5);
  private lamps: THREE.PointLight[];
  constructor(low: boolean) {
    const P = ROADWALK_LOOK.lamps.pools;
    this.lamps = Array.from({ length: low ? P.low : P.most }, () => new THREE.PointLight(BORDER_LOOK.lamp.color, 0, 1, 1.5));
    this.all.add(this.see, ...this.lamps);
  }
  /** `pools`: the room's (board tiles), the yard's fire first and his own second; `rook`: where he is drawn. */
  step(pools: readonly { x: number; y: number; r: number }[], half: { w: number; h: number }, rook: { x: number; z: number } | null, time: number) {
    const { see: S, pools: P } = ROADWALK_LOOK.lamps, ex = rook?.x ?? 0, ez = rook?.z ?? 0;
    this.see.position.set(ex, S.h, ez + S.south);
    this.see.intensity = rook ? S.power : 0;
    this.see.distance = S.reach;
    const near = pools.slice(2).map((p) => ({ x: p.x + 0.5 - half.w, z: p.y + 0.5 - half.h, r: p.r })).map((p) => ({ ...p, d: Math.hypot(p.x - ex, p.z - ez) })).sort((a, b) => a.d - b.d);
    this.lamps.forEach((l, i) => {
      const p = near[i];
      l.intensity = p ? P.power * (1 + 0.05 * Math.sin(time * 9 + p.r * 2.1)) : 0;
      if (p) l.position.set(p.x, BORDER_LOOK.lamp.h + 0.3, p.z), (l.distance = p.r + P.beyond);
    });
  }
  dispose() {
    this.all.removeFromParent();
    for (const l of [this.see, ...this.lamps]) l.dispose();
  }
}

/** Draws the walk's ground and all that stands on it into `group`. `tweak` lays the dark on what stands above the flat plane of it. */
export function dressRoadwalk(group: THREE.Group, tweak: (m: THREE.Material) => void, low = false) {
  const L = ROADWALK_LOOK, r = rng(451), P = roadwalkPieces();
  const std = (o: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, ...o });
    tweak(m);
    return m;
  };
  borderLand(group, tweak);
  // What lies flat on the land: drawn before everything else see-through (orders under 0), or it would cover the lights and the
  // rings that lie on it.
  const flat = (geo: THREE.BufferGeometry, mat: THREE.Material, order = -2) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.renderOrder = order;
    group.add(m);
  };
  // --- The border road's own street, its last stretch laid just as it is there (it is the same ground: that road ends at this
  // gate), then on north, with a narrower way to each place she stops at.
  {
    const S = roadwalkStreet();
    flatTiles(group, S.street, streetMat(tweak), 0.012, 1.04, 1.04, undefined, -2);
    dressRuts(group, S.ruts, tweak, -1);
  }
  // --- The yard's packed earth, the same as in the fight.
  {
    const map = new THREE.TextureLoader().load("textures/floor-crew-yard.webp");
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    // It runs on past the walls and wears away into the open earth in ragged patches (Ladi, 31 Dec: "have the campground tiles
    // stretch out a bit more and then blend into the open ground").
    const { out, over } = L.yard, m = out + over, w = YARD.x1 - YARD.x0, h = YARD.y1 - YARD.y0, cx = wx((YARD.x0 + YARD.x1) / 2), cz = wz((YARD.y0 + YARD.y1) / 2);
    const g = new THREE.PlaneGeometry(w + 2 * m, h + 2 * m, (w + 2 * m) * 3, (h + 2 * m) * 3).rotateX(-Math.PI / 2).translate(cx, 0.004, cz);
    const p = g.getAttribute("position"), uv = g.getAttribute("uv"), col: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), dx = Math.max(0, Math.abs(x - cx) - w / 2), dz = Math.max(0, Math.abs(z - cz) - h / 2), d = Math.hypot(dx, dz);
      // How far through the fade: the ragged noise only bites between the walls' foot and the far edge, so it is whole inside and gone at the end.
      const k = (d - out) / over, rag = (0.65 * noise(x * 0.5 + 60, z * 0.5) + 0.35 * noise(x * 1.6, z * 1.6 + 60) - 0.5) * 1.1;
      uv.setXY(i, x / 4, -z / 4);
      col.push(1, 1, 1, d <= 0 ? 1 : (1 - smooth(0, 1, k + rag * smooth(0, out, d))) * (1 - smooth(0.75, 1, k)));
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    flat(g, new THREE.MeshStandardMaterial({ map, color: new THREE.Color("#ffffff").multiplyScalar(1.5), vertexColors: true, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), -3);
  }

  const rust = new Heap(), rocks = new Heap(), shadow = !low;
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
  // --- What stood along the street: the border road's fallen houses, and its heaps of stone where there is only room for one.
  // North of the old camp, a cart on its side (the road stills' third).
  const E = ROAD_X - 20, houses: [number, number][] = [], heaps: [number, number][] = [];
  let cart: { x: number; z: number } | null = null;
  for (const h of P.hulks) {
    if (h.x0 === E + 31 && h.y0 === 40) {
      cart = { x: wx((h.x0 + h.x1) / 2), z: wz((h.y0 + h.y1) / 2) };
      continue;
    }
    // (A small piece against a bigger one is part of that house.)
    let alone = h.x1 - h.x0 < 2 && h.y1 - h.y0 < 2;
    for (let y = h.y0; y <= h.y1; y++) if (at(h.x0 - 1, y) === "#" || at(h.x1 + 1, y) === "#") alone = false;
    for (let x = h.x0; x <= h.x1; x++) if (at(x, h.y0 - 1) === "#" || at(x, h.y1 + 1) === "#") alone = false;
    const into = alone ? heaps : houses;
    for (let y = h.y0; y <= h.y1; y++) for (let x = h.x0; x <= h.x1; x++) into.push([wx(x), wz(y)]);
  }
  // The walk's edge: more of the same houses, where the ground stops.
  for (const [x, y] of roadwalkEdge()) houses.push([wx(x), wz(y)]);
  const pale = (m: THREE.Material) => (tweak(m), (m as THREE.MeshStandardMaterial).color.multiplyScalar(L.ruins));
  group.add(borderRuins(houses, heaps, pale, low), borderRuins(P.camp.map(([x, y]) => [wx(x), wz(y)]), [], pale, low, L.camp));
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
  const look = (new URLSearchParams(location.search).get("stones") ?? "") as StoneLook | "";
  if (look) group.add(chargeStones(look, EGG.stones.map(([x, y]) => [wx(x), wz(y)] as const), [wx(EGG.fireStone[0]), wz(EGG.fireStone[1])], [wx(EGG.penStone[0]), wz(EGG.penStone[1])], tweak));
  else EGG.stones.forEach(([x, y], i) => {
    const X = wx(x), Z = wz(y), sh = [[0.55, 1.7, 0.5], [0.95, 0.8, 0.8], [0.7, 1.25, 0.7], [0.45, 1.4, 0.8], [0.85, 1.1, 0.5], [0.75, 0.6, 0.9]][i]!;
    rocks.add(roughStone(sh[0]!, sh[1]!, sh[2]!, r, i % 2 === 1), X, sh[1]! * 0.42, Z, i * 0.9, 0.04, 0.05 * (i % 3), 1.1);
    for (let k = 0; k < 3; k++) rock(X + (r() - 0.5) * 0.8, Z + (r() - 0.5) * 0.8, 0.2);
  });
  if (!look) for (const [x, y] of [EGG.fireStone, EGG.penStone]) rocks.add(roughStone(0.75, 1.2, 0.65, r), wx(x), 0.5, wz(y), 0.5, 0.05, 0.05, 1.1);
  for (const [x, y] of EGG.arches) {
    const toward = Math.sign(EGG.brazier[0] - x);
    for (let k = 0; k < 5; k++) rocks.add(roughStone(0.72 - k * 0.02, 0.42, 0.68, r), wx(x), 0.2 + k * 0.4, wz(y), (r() - 0.5) * 0.16, 0, 0, 0.9 + r() * 0.25);
    // the springing of an arch that is gone
    rocks.add(roughStone(0.62, 0.36, 0.6, r), wx(x) + toward * 0.24, 2.15, wz(y), 0, 0, toward * -0.35, 1);
  }
  const rustMat = std({ map: rustTex(), color: L.rust, vertexColors: true, side: THREE.DoubleSide });
  rust.into(group, rustMat, shadow);
  rocks.into(group, std({ map: stoneTex(17), color: L.stone, vertexColors: true, flatShading: true }), shadow);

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
      // The yard's own walls, the ones he fought inside, drawn in to where this board has them (it is a little smaller).
      const K = [12 / 13.4, 9 / 10.7] as const;
      put("yard-walls-breached", 0, 0, 0, [K[0], 1, K[1]]);
      // The carts still standing in the walls' gaps, and the ruin past them, as in the fight.
      for (const [x, z, deg] of [[-13, -5, 90], [13, -5, -90], [13, 4, -90]] as const) put("yard-wagon", x * K[0], z * K[1], deg, 0.9);
      for (const [x, z, deg] of [[-15.8, 1, 95], [15.8, 7, -75], [-15, 13.4, 150], [6, 13.4, 175], [15, 13.2, -140]] as const) put("yard-wall-stub", x, z, deg);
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
    })
    .catch(() => {
      /* missing: the ground and the wrecks still stand */
    });
}
