// The new Fairy Ring: a night glade inside a ring of giant toadstools. Its lawn and trodden paths, the ring of little
// toadstools in the grass, the lantern toadstools that stand as gateposts, the stumps, and the toadstool cottages on an
// island of their own to the north. The board is the old map's, tile for tile. Models come from models/fairy-ring; until
// one is in (or if it can't be had) a plain shape stands there. Nothing here changes play.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Tile } from "../engine/board.js";
import type { GameSnapshot } from "../engine/game.js";
import { ringWalls, type Shrine } from "../engine/maps.js";
import { plantMany, type Spot } from "./garden.js";
import { makeIsland } from "./islands.js";
import type { LoadModel } from "./litCircle.js";

const hash = (x: number, y: number, k = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Smooth noise, 0 to 1. */
function drift(x: number, y: number): number {
  const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v);
  return (hash(a, b) * (1 - p) + hash(a + 1, b) * p) * (1 - q) + (hash(a, b + 1) * (1 - p) + hash(a + 1, b + 1) * p) * q;
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Ring = (a: number, out: number) => { x: number; z: number };
type LoadTexture = (path: string, repeat: number) => THREE.Texture;
const NORTH = -Math.PI / 2;
/** How far from the fire the ring of little toadstools runs: past where wisps appear, inside the stumps' corners. */
const RING_AT = 9.6;
/** How long a banked wisp's shimmer takes to run round the ring, in seconds. */
const SHIMMER_FOR = 1.3;
const plain = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });

/** Paints a geometry one colour, so that many can share a mesh. */
function dyed(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g, n = out.attributes.position!.count, c = new Float32Array(n * 3), col = new THREE.Color(color);
  for (let i = 0; i < n; i++) col.toArray(c, i * 3);
  out.setAttribute("color", new THREE.BufferAttribute(c, 3));
  out.deleteAttribute("uv");
  return out;
}

/** A toadstool one tile high: the little ones in the grass, and what stands in for the big ones. */
function toadstool(cap: string, spot: string, wide = 0.45): THREE.BufferGeometry {
  const v = (x: number, y: number) => new THREE.Vector2(x, y), parts: THREE.BufferGeometry[] = [];
  parts.push(dyed(new THREE.LatheGeometry([v(0.17, 0), v(0.12, 0.2), v(0.1, 0.66)], 9), "#efe2cf"));
  parts.push(dyed(new THREE.LatheGeometry([v(0.08, 0.62), v(wide, 0.56), v(wide * 0.94, 0.7), v(wide * 0.62, 0.9), v(0.001, 1)], 12), cap));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3, r = wide * (i % 2 ? 0.42 : 0.76), s = new THREE.SphereGeometry(wide * 0.15, 6, 4);
    s.scale(1, 0.5, 1);
    s.translate(Math.cos(a) * r, i % 2 ? 0.95 : 0.82, Math.sin(a) * r);
    parts.push(dyed(s, spot));
  }
  return mergeGeometries(parts)!;
}
const standIn = (cap: string, spot: string) => () => new THREE.Mesh(toadstool(cap, spot), plain("#ffffff", { vertexColors: true }));
const lump = (color: string) => () => new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), plain(color));

export class GladeView {
  readonly root = new THREE.Group();
  private glints!: THREE.InstancedMesh;
  /** Each glint's angle round the ring, and its place. */
  private lit: { a: number; x: number; z: number }[] = [];
  private seen: number | null = null;
  private began = -1;
  private from = 0;
  private tint = new THREE.Color();

  constructor(private shrine: Shrine, private low: boolean, private toX: (x: number) => number, private toZ: (y: number) => number, ring: Ring, private load: LoadModel, private tex: LoadTexture) {
    const b = shrine.board, c = b.center, stumps: Spot[] = [], stones: Spot[] = [], posts: Spot[] = [];
    b.tiles.forEach((t, i) => {
      if (t !== Tile.Rock) return;
      const x = i % b.width, y = (i - x) / b.width, near = Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) <= 4, at = { x: toX(x), z: toZ(y), yaw: hash(x, y) * 6.28 };
      if (near) stones.push({ ...at, sx: 1.25, sy: 1.05, sz: 1.25 });
      else stumps.push({ ...at, sx: 1.7, sy: 0.9, sz: 1.6 });
    });
    for (const p of shrine.rings.flatMap(ringWalls)) {
      // The lantern hangs on the far side of each post from the way through (the model's own is at its left).
      const across = Math.abs(p.x) > Math.abs(p.y), dx = across ? 0 : Math.sign(p.x), dz = across ? Math.sign(p.y) : 0;
      posts.push({ x: toX(c.x + p.x), z: toZ(c.y + p.y), yaw: Math.atan2(dz, -dx), sx: 1.3, sy: 2.15, sz: 1.3 });
    }
    plantMany(this.root, stumps, "fairy-ring/stump", lump("#7a5a44"), load, { shadow: true });
    plantMany(this.root, stones, "fairy-ring/toadstool-wide", standIn("#6d2f78", "#d8c4ee"), load, { shadow: true });
    plantMany(this.root, posts, "fairy-ring/gate-toadstool", standIn("#d9607a", "#fbeed8"), load, { shadow: true, plant: true });
    plantMany(this.root, [{ x: toX(c.x), z: toZ(c.y), yaw: 0.4, sx: 4.7, sy: 0.38, sz: 4.7 }], "fairy-ring/firebase", () => new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 1, 40), plain("#8f86a0")), load, { shadow: true });
    this.hangGarlands();
    this.plantRim(ring);
    this.plantLawn(ring);
    this.raiseHamlet(ring);
  }

  /** The lawn, with the trodden ring round the fire and four paths out through the gates, and a band of richer grass under the little toadstools. */
  groundMaterial(repeat: number): THREE.MeshStandardMaterial {
    const S = Math.max(this.shrine.board.width, this.shrine.board.height) + 4, N = this.low ? 256 : 512, d = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        // (The floor's own north is up its picture, so z runs the other way.)
        const x = ((i + 0.5) / N - 0.5) * S, z = -((j + 0.5) / N - 0.5) * S, r = Math.hypot(x, z);
        const wander = (drift(x * 0.55 + 7, z * 0.55) - 0.5) * 1.5, fine = (drift(x * 2.3, z * 2.3 + 5) - 0.5) * 0.7;
        const off = Math.min(Math.abs(x + (drift(z * 0.4, 3) - 0.5) * 2 * smooth(5, 9, r)), Math.abs(z + (drift(x * 0.4, 9) - 0.5) * 2 * smooth(5, 9, r)));
        const lane = (1 - smooth(0.55, 1.35, off + fine)) * (1 - smooth(7, 11.5, r + wander)), round = 1 - smooth(3.4, 4.6, r + fine + wander * 0.3);
        const lush = Math.exp(-(((r - RING_AT + wander * 0.25) / 0.95) ** 2));
        const k = (j * N + i) * 4;
        d[k] = Math.max(lane * 0.85, round) * 255;
        d[k + 1] = lush * 255;
        d[k + 2] = (drift(x * 0.22 + 20, z * 0.22) * 0.65 + drift(x * 0.8, z * 0.8 + 40) * 0.35) * 255;
        d[k + 3] = 255;
      }
    const mask = new THREE.DataTexture(d, N, N);
    mask.magFilter = mask.minFilter = THREE.LinearFilter;
    mask.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({ map: this.tex("textures/floor-fairy-glade.webp", repeat), roughness: 0.95 });
    const path = this.tex("textures/fairy-glade-path.webp", repeat);
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uPath: { value: path }, uMask: { value: mask } });
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <map_pars_fragment>", "#include <map_pars_fragment>\nuniform sampler2D uPath;\nuniform sampler2D uMask;")
        .replace("#include <map_fragment>", `
          vec4 mk = texture2D(uMask, vMapUv / ${(repeat * S).toFixed(4)} + 0.5);
          vec3 lawn = texture2D(map, vMapUv).rgb * mix(vec3(0.85, 1.35, 1.5), vec3(1.65, 2.3, 1.55), smoothstep(0.2, 0.8, mk.b));
          lawn *= mix(vec3(1.0), vec3(0.5, 0.74, 0.62), mk.g);
          vec3 worn = texture2D(uPath, vMapUv).rgb * vec3(0.66, 0.92, 1.35);
          diffuseColor.rgb *= mix(lawn, worn, smoothstep(0.3, 0.7, mk.r));`);
    };
    return mat;
  }

  private many(geo: THREE.BufferGeometry, mat: THREE.Material, list: { p: [number, number, number]; r?: [number, number, number]; s: [number, number, number]; c?: string }[], shadow = false) {
    const im = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    list.forEach((o, i) => {
      im.setMatrixAt(i, m.compose(new THREE.Vector3(...o.p), q.setFromEuler(e.set(...(o.r ?? [0, 0, 0]))), new THREE.Vector3(...o.s)));
      if (o.c) im.setColorAt(i, col.set(o.c));
    });
    im.castShadow = shadow;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    this.root.add(im);
    return im;
  }

  /** A vine hung with leaves and pink blossom between the two toadstools of each gate. */
  private hangGarlands() {
    const { x: cx, y: cy } = this.shrine.board.center, vines: THREE.BufferGeometry[] = [], leaves: Parameters<GladeView["many"]>[2] = [], blooms: typeof leaves = [];
    for (const R of this.shrine.rings.map((r) => r.radius))
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2, ox = this.toX(cx) + Math.cos(a) * R, oz = this.toZ(cy) + Math.sin(a) * R, tx = -Math.sin(a), tz = Math.cos(a);
        const at = (t: number) => new THREE.Vector3(ox + tx * t, 1.72 + 0.5 * (1 - (t / 0.95) ** 2), oz + tz * t);
        vines.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-0.95, -0.5, 0, 0.5, 0.95].map(at)), 14, 0.045, 5));
        for (let i = 0; i < 22; i++) {
          const p = at(-0.95 + (i / 21) * 1.9), h = (n: number) => hash(i, k, n) - 0.5;
          leaves.push({ p: [p.x + h(1) * 0.2, p.y + h(2) * 0.16, p.z + h(3) * 0.2], r: [h(4) * 3, h(5) * 6, h(6) * 3], s: [0.13, 0.035, 0.08], c: i % 3 ? "#4f8f5e" : "#6fae6a" });
          if (i % 3 === 1) blooms.push({ p: [p.x + h(7) * 0.22, p.y + 0.05 + h(8) * 0.14, p.z + h(9) * 0.22], s: [0.085, 0.07, 0.085], c: i % 2 ? "#ffc3dc" : "#fff1f6" });
        }
      }
    if (!vines.length) return;
    const vine = new THREE.Mesh(mergeGeometries(vines)!, plain("#5b4a3a"));
    vine.castShadow = true;
    this.root.add(vine);
    this.many(new THREE.SphereGeometry(1, 6, 4), plain("#ffffff"), leaves);
    this.many(new THREE.SphereGeometry(1, 7, 5), plain("#ffffff", { emissive: "#ff9cc4", emissiveIntensity: 0.18 }), blooms);
  }

  /** The great toadstools that ring the glade, on the verge past the edge of play, with ferns, mossy stones and blossom trees between. */
  private plantRim(ring: Ring) {
    const tall: Spot[] = [], wide: Spot[] = [], trees: Spot[] = [], rocks: Spot[] = [], ferns: Spot[] = [], kerb: Parameters<GladeView["many"]>[2] = [];
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 + (hash(i, 1) - 0.5) * 0.4) / n) * Math.PI * 2, south = Math.sin(a) > 0.35, big = 0.8 + hash(i, 2) * 0.45, yaw = hash(i, 3) * 6.28;
      // They stand lower on the near side, so as not to hide the edge of play.
      const h = (i % 3 === 0 ? 2.3 : 3.5) * big * (south ? 0.68 : 1), p = ring(a, 1.35 + hash(i, 4) * 0.5);
      // The bridge to the hamlet needs its way clear.
      if (p.z < 0 && Math.abs(p.x) < 2.2) continue;
      if (i % 3 === 0) wide.push({ ...p, yaw, sx: h * 1.3, sy: h, sz: h * 1.3 });
      else tall.push({ ...p, yaw, sx: h * 0.74, sy: h, sz: h * 0.74 });
      const q = ring(a + Math.PI / n, 1.15 + hash(i, 5) * 0.6), s = 0.8 + hash(i, 6) * 0.5;
      if (i % 4 === 1) rocks.push({ ...q, yaw, sx: s * 1.3, sy: s * 0.85, sz: s * 1.15 });
      else ferns.push({ ...q, yaw, sx: s * 1.6, sy: s * 0.95, sz: s * 1.6 });
    }
    for (const [i, a] of [1.13, 1.32, 1.68, 1.87].entries()) {
      const p = ring(a * Math.PI, 2.1), s = 0.95 + hash(i, 8) * 0.25;
      trees.push({ ...p, yaw: hash(i, 7) * 6.28, sx: 4.6 * s, sy: 5 * s, sz: 4.3 * s });
    }
    plantMany(this.root, tall, "fairy-ring/toadstool-tall", standIn("#d9503f", "#fff1dc"), this.load, { shadow: true, plant: true });
    plantMany(this.root, wide, "fairy-ring/toadstool-wide", standIn("#6d2f78", "#d8c4ee"), this.load, { shadow: true, plant: true });
    plantMany(this.root, trees, "blossom-lawn/tree-blossom", lump("#f2a9c8"), this.load, { shadow: true, plant: true });
    plantMany(this.root, rocks, "fairy-ring/mossrock", lump("#6f7a78"), this.load, { shadow: true });
    plantMany(this.root, ferns, "fairy-ring/fern", fern, this.load, { shadow: true, plant: true });
    // A kerb of half-sunk field stones marks the edge of play.
    const at = Array.from({ length: 721 }, (_, i) => ring((i / 720) * Math.PI * 2, 0.45));
    for (let i = 0, gone = 0, next = 0; i < 720; i++) {
      const p = at[i]!, q = at[i + 1]!;
      gone += Math.hypot(q.x - p.x, q.z - p.z);
      if (gone < next) continue;
      const h = hash(i, 9), long = 0.3 + h * 0.2;
      kerb.push({ p: [p.x, 0.04, p.z], r: [0, Math.atan2(-(q.z - p.z), q.x - p.x) + (h - 0.5) * 0.4, 0], s: [long, 0.17 + hash(i, 10) * 0.12, 0.24], c: ["#8d86a4", "#a49bb6", "#76808a", "#6b8f74"][Math.floor(hash(i, 11) * 4)] });
      next = gone + long * 1.75;
    }
    this.many(new THREE.DodecahedronGeometry(1, 1), plain("#ffffff", { flatShading: true }), kerb, true);
  }

  /** What grows in the grass: the ring of little toadstools, tufts, and small night flowers. All of it is walked through. */
  private plantLawn(ring: Ring) {
    const b = this.shrine.board, { x: cx, y: cy } = b.center, ox = this.toX(cx), oz = this.toZ(cy);
    const open = (x: number, z: number) => b.tile({ x: Math.round(x - this.toX(0)), y: Math.round(z - this.toZ(0)) }) === Tile.Floor;
    const edge = (x: number, z: number) => { const a = Math.atan2(z, x), p = ring(a, 0); return Math.hypot(p.x, p.z) - Math.hypot(x, z); };
    /** Is this on a path, which nothing grows on? */
    const worn = (x: number, z: number) => Math.hypot(x, z) < 4.8 || (Math.min(Math.abs(x), Math.abs(z)) < 1.5 && Math.hypot(x, z) < 11);
    const red: Parameters<GladeView["many"]>[2] = [], pale: typeof red = [];
    const count = 84;
    for (let i = 0; i < count; i++) {
      const a = ((i + (hash(i, 20) - 0.5) * 0.9) / count) * Math.PI * 2, r = RING_AT + (hash(i, 21) - 0.5) * 0.7, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (worn(x, z) || !open(ox + x, oz + z)) continue;
      const s = 0.32 + hash(i, 22) * 0.24;
      (hash(i, 23) < 0.6 ? red : pale).push({ p: [ox + x, 0, oz + z], r: [(hash(i, 24) - 0.5) * 0.3, a * 5, (hash(i, 25) - 0.5) * 0.3], s: [s, s, s] });
      if (hash(i, 26) < 0.6) pale.push({ p: [ox + x + 0.26, 0, oz + z + 0.12], r: [0, a, 0.15], s: [s * 0.55, s * 0.55, s * 0.55] });
      this.lit.push({ a, x: ox + x, z: oz + z });
    }
    const soft = plain("#ffffff", { vertexColors: true });
    this.many(toadstool("#e0604e", "#fff3e0"), soft, red, true);
    this.many(toadstool("#f3d9e6", "#ffffff", 0.38), soft, pale, true);

    const blade = new THREE.ConeGeometry(0.035, 1, 3), tuft = mergeGeometries([-0.35, 0, 0.35, 0.2].map((lean, i) => blade.clone().translate(0, 0.45, 0).rotateZ(lean).rotateY(i * 1.7)))!;
    const tufts: typeof red = [], flowers: typeof red = [];
    for (let i = 0; i < (this.low ? 700 : 2000); i++) {
      const x = (hash(i, 30) - 0.5) * b.width, z = (hash(i, 31) - 0.5) * b.height;
      // They gather in drifts, and thicken toward the edge.
      if (edge(x, z) < 0.3 || worn(x, z) || !open(ox + x, oz + z) || drift(x * 0.5, z * 0.5 + 60) < 0.62 - smooth(9, 15, Math.hypot(x, z)) * 0.25) continue;
      const s = 0.24 + hash(i, 32) * 0.18;
      tufts.push({ p: [ox + x, 0, oz + z], r: [0, i, 0], s: [1, s, 1], c: i % 3 ? "#3f8f78" : "#5fae8a" });
      // Night flowers come up in clumps of one colour.
      if (hash(i, 33) < 0.16) for (let k = 0; k < 6; k++) flowers.push({ p: [ox + x + (hash(i, k, 34) - 0.5) * 0.9, 0.1 + hash(i, k, 36) * 0.1, oz + z + (hash(i, k, 35) - 0.5) * 0.9], s: [0.11, 0.07, 0.11], c: ["#fff4fb", "#ffb3d4", "#b9a6ff"][i % 3] });
    }
    this.many(tuft, plain("#ffffff"), tufts);
    this.many(new THREE.IcosahedronGeometry(1, 0), plain("#ffffff", { emissive: "#8a78b0", emissiveIntensity: 0.35 }), flowers);

    this.glints = new THREE.InstancedMesh(new THREE.CircleGeometry(0.55, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: glow() }), this.lit.length);
    const m = new THREE.Matrix4(), dark = new THREE.Color(0, 0, 0);
    this.lit.forEach((g, i) => (this.glints.setMatrixAt(i, m.makeTranslation(g.x, 0.3, g.z)), this.glints.setColorAt(i, dark)));
    this.glints.computeBoundingSphere();
    this.glints.visible = false;
    this.root.add(this.glints);
  }

  /** The hamlet: toadstool cottages with lit windows on an island to the north, and a plank bridge to it. */
  private raiseHamlet(ring: Ring) {
    const lip = ring(NORTH, 0.8), z = lip.z - 12.5, y = -0.6;
    const isle = makeIsland({ rx: 11, rz: 6.6, depth: 17, squareness: 2.3, seed: 37, lobes: 0.3, spires: this.low ? 2 : 4, grass: "#3f9c78", soil: "#5a4060", rock: "#6a5a80", segments: this.low ? 64 : 110, rings: 30 });
    isle.position.set(0, y, z);
    this.root.add(isle);
    const home = (x: number, dz: number, h: number, yaw: number): Spot => ({ x, y: y - 0.05, z: z + dz, yaw, sx: h * 0.94, sy: h, sz: h * 0.94 });
    plantMany(this.root, [home(0.6, -1.8, 5.6, 0), home(-5.6, 0.3, 4.2, 0.5), home(5.9, 0.6, 3.7, -0.5)], "fairy-ring/cottage", standIn("#e0533f", "#fff1dc"), this.load, { shadow: true });
    plantMany(this.root, [[-8.2, -2.2, 5.4], [8.4, -2, 5.8], [-3, -4.2, 5]].map(([x, dz, s], i) => ({ x: x!, y, z: z + dz!, yaw: i * 2, sx: s! * 0.95, sy: s!, sz: s! * 0.9 })), "blossom-lawn/tree-blossom", lump("#f2a9c8"), this.load, { shadow: true });
    plantMany(this.root, [[-2.9, 2.6, 1.7], [3.2, 3.4, 1.4], [8, 2.6, 2]].map(([x, dz, h], i) => ({ x: x!, y, z: z + dz!, yaw: i * 2, sx: h! * 1.3, sy: h!, sz: h! * 1.3 })), "fairy-ring/toadstool-wide", standIn("#6d2f78", "#d8c4ee"), this.load, { shadow: true });
    const from = lip.z - 0.9, to = z + 5.9, n = Math.max(1, Math.floor((from - to) / 0.42)), planks: Parameters<GladeView["many"]>[2] = [], rails: typeof planks = [];
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, sag = Math.sin(f * Math.PI) * 0.5, pz = from + (to - from) * f, py = 0.04 + (y - 0.04) * f - sag;
      planks.push({ p: [0, py, pz], r: [0, (hash(i, 40) - 0.5) * 0.08, 0], s: [1.7, 0.1, 0.34], c: i % 2 ? "#8a6248" : "#775340" });
      if (i % 4 === 0 || i === n - 1) for (const s of [-1, 1]) rails.push({ p: [s * 0.86, py + 0.4, pz], s: [0.09, 0.85, 0.09], c: "#6a4a3a" });
    }
    const cube = new THREE.BoxGeometry(1, 1, 1), wood = plain("#ffffff");
    this.many(cube, wood, planks, true);
    this.many(cube, wood, rails, true);
  }

  /** A banked wisp sends a shimmer both ways round the little toadstools, in its guild's colour. */
  update(snap: GameSnapshot, time: number, colors: readonly string[]) {
    // A new round starts the count again.
    if (this.seen !== null && snap.tick < this.seen) (this.seen = null), (this.began = -1);
    const last = snap.banks.at(-1);
    if (last && this.seen !== null && last.tick > this.seen) {
      this.began = time;
      this.tint.set(colors[last.guild] ?? colors[0]!);
      this.from = hash(last.tick, last.guild) * Math.PI * 2;
    }
    this.seen = Math.max(this.seen ?? 0, snap.tick);
    const t = (time - this.began) / SHIMMER_FOR;
    this.glints.visible = this.began >= 0 && t >= 0 && t < 1;
    if (!this.glints.visible) return;
    const c = new THREE.Color();
    this.lit.forEach((g, i) => {
      const round = Math.abs(((g.a - this.from + Math.PI * 9) % (Math.PI * 2)) - Math.PI) / Math.PI;
      const k = Math.exp(-(((round - t * 1.25) / 0.12) ** 2)) * (1 - t * 0.5);
      this.glints.setColorAt(i, c.copy(this.tint).multiplyScalar(k * 0.8));
    });
    this.glints.instanceColor!.needsUpdate = true;
  }
}

function fern(): THREE.Object3D {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.ConeGeometry(0.1, 0.62, 4);
    g.scale(1, 1, 0.3);
    g.translate(0, 0.31, 0).rotateX(0.95 - (i % 2) * 0.35).rotateY(i * 0.7);
    parts.push(dyed(g, i % 2 ? "#3f8f6c" : "#2f7a62"));
  }
  return new THREE.Mesh(mergeGeometries(parts)!, plain("#ffffff", { vertexColors: true, side: THREE.DoubleSide }));
}

let glowTex: THREE.Texture | null = null;
/** A soft round light. */
function glow(): THREE.Texture {
  if (glowTex) return glowTex;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const g = cv.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "#ffffff");
  r.addColorStop(0.4, "#808080");
  r.addColorStop(1, "#000000");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return (glowTex = new THREE.CanvasTexture(cv));
}
