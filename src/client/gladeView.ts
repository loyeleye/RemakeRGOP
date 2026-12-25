// The new Fairy Ring: a clearing in an old pink wood at night. Its lawn and trodden paths, the ring of small pale
// mushrooms in the grass, the willow gates, the pools along the rim, and the blossom trees, birches, foxgloves and
// bluebells round them. What stands round an angle spot says which kind it is: peonies for a hedge, mossy stones for a
// shoal, foxgloves for posts. Models come from models/fairy-ring; until one is in (or if it can't be had) a plain shape
// stands there. Nothing here changes play.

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
/** How far from the fire the ring of mushrooms runs: past where wisps appear, inside the stumps' corners. */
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

/** A mushroom one tile high, of the plain sort that grows in real fairy rings: a thin stalk and a small smooth bell. */
function mushroom(cap: string, rim: string): THREE.BufferGeometry {
  const v = (x: number, y: number) => new THREE.Vector2(x, y);
  return mergeGeometries([
    dyed(new THREE.LatheGeometry([v(0.075, 0), v(0.05, 0.35), v(0.055, 0.7)], 7), "#efe4d2"),
    dyed(new THREE.LatheGeometry([v(0.05, 0.66), v(0.29, 0.6), v(0.31, 0.64)], 10), rim),
    dyed(new THREE.LatheGeometry([v(0.31, 0.64), v(0.25, 0.8), v(0.13, 0.94), v(0.001, 1)], 10), cap),
  ])!;
}
/** What stands in for a tall flower: a stalk with bells down it. */
const flowerStandIn = (color: string) => () => {
  const parts = [dyed(new THREE.CylinderGeometry(0.04, 0.07, 1, 6).translate(0, 0.5, 0), "#4f8a4a")];
  for (let i = 0; i < 12; i++) parts.push(dyed(new THREE.ConeGeometry(0.11, 0.16, 7).translate(0.16, 0, 0).rotateY(i * 2.4).translate(0, 0.35 + i * 0.05, 0), color));
  return new THREE.Mesh(mergeGeometries(parts)!, plain("#ffffff", { vertexColors: true }));
};
/** What stands in for a peony: a leafy bush with three round flowers. */
const bush = () => {
  const parts = [dyed(new THREE.DodecahedronGeometry(0.5, 1).scale(1, 0.62, 1).translate(0, 0.3, 0), "#3c7a52")];
  for (let i = 0; i < 3; i++) parts.push(dyed(new THREE.IcosahedronGeometry(0.21, 1).translate(0.27, 0.66, 0).rotateY(i * 2.09), i ? "#ef7fb2" : "#ffb0d2"));
  return new THREE.Mesh(mergeGeometries(parts)!, plain("#ffffff", { vertexColors: true }));
};
/** What stands in for a tree: a trunk and a round head. */
const treeStandIn = (trunk: string, head: string) => () =>
  new THREE.Mesh(mergeGeometries([dyed(new THREE.CylinderGeometry(0.05, 0.09, 0.6, 7).translate(0, 0.3, 0), trunk), dyed(new THREE.DodecahedronGeometry(0.36, 1).translate(0, 0.66, 0), head)])!, plain("#ffffff", { vertexColors: true }));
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
  private mist: { m: THREE.Mesh; x: number; z: number; k: number }[] = [];

  constructor(private shrine: Shrine, private low: boolean, private toX: (x: number) => number, private toZ: (y: number) => number, ring: Ring, private load: LoadModel, private tex: LoadTexture) {
    const b = shrine.board, c = b.center, stumps: Spot[] = [], posts: Spot[] = [];
    const peonies: Spot[] = [], stones: Spot[] = [], gloves: Spot[] = [];
    const kindAt = new Map((shrine.homeAngles ?? []).flatMap((a) => a.blocks.map((p) => [p.y * b.width + p.x, a.kind] as const)));
    b.tiles.forEach((t, i) => {
      if (t !== Tile.Rock) return;
      const x = i % b.width, y = (i - x) / b.width, h = hash(x, y, 2), at = { x: toX(x), z: toZ(y), yaw: hash(x, y) * 6.28 }, kind = kindAt.get(i);
      // Two plants to a tile, so a hedge reads as one thick bank of flowers.
      if (kind === "hedge") for (const k of [0, 1]) peonies.push({ x: at.x + (k ? 0.16 : -0.16), z: at.z + (k ? 0.14 : -0.14), yaw: at.yaw + k * 2.2, sx: 1.55, sy: 1.15 + h * 0.2 - k * 0.2, sz: 1.55 });
      else if (kind === "posts") gloves.push({ ...at, sx: 1.05, sy: 2.5 + h * 0.4, sz: 1.05 });
      else if (kind) stones.push({ ...at, sx: 1.25, sy: 0.9 + h * 0.2, sz: 1.2 });
      else stumps.push({ ...at, sx: 1.3, sy: 0.75, sz: 1.25 });
    });
    for (const p of shrine.rings.flatMap(ringWalls)) {
      // The lantern hangs on the far side of each post from the way through (the model's own is at its left).
      const across = Math.abs(p.x) > Math.abs(p.y), dx = across ? 0 : Math.sign(p.x), dz = across ? Math.sign(p.y) : 0;
      posts.push({ x: toX(c.x + p.x), z: toZ(c.y + p.y), yaw: Math.atan2(dz, -dx), sx: 0.72, sy: 2.3, sz: 0.55 });
    }
    plantMany(this.root, stumps, "fairy-ring/stump", lump("#7a5a44"), load, { shadow: true });
    plantMany(this.root, stones, "fairy-ring/mossrock", lump("#7b8a80"), load, { shadow: true });
    plantMany(this.root, peonies, "fairy-ring/peony", bush, load, { shadow: true, plant: true });
    plantMany(this.root, gloves, "fairy-ring/foxglove", flowerStandIn("#e673ad"), load, { shadow: true, plant: true });
    plantMany(this.root, posts, "fairy-ring/willow-post", () => new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1, 8), plain("#7a5236")), load, { shadow: true, plant: true });
    plantMany(this.root, [{ x: toX(c.x), z: toZ(c.y), yaw: 0.4, sx: 4.7, sy: 0.38, sz: 4.7 }], "fairy-ring/firebase", () => new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 1, 40), plain("#8f86a0")), load, { shadow: true });
    this.hangGarlands();
    this.plantRim(ring);
    this.plantLawn(ring);
    this.fillPools();
    this.strewPetals(ring);
    this.raiseOldTree(ring);
    this.layMist(ring);
  }

  /** The lawn, with the trodden ring round the fire and four paths out through the gates, and a band of richer grass under the ring of mushrooms. */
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

  /** A vine hung with leaves and pink blossom between the two posts of each gate. */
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
          if (i % 3) blooms.push({ p: [p.x + h(7) * 0.22, p.y + 0.05 + h(8) * 0.14, p.z + h(9) * 0.22], s: [0.11, 0.09, 0.11], c: i % 2 ? "#ff8fc0" : "#ffc3dc" });
        }
      }
    if (!vines.length) return;
    const vine = new THREE.Mesh(mergeGeometries(vines)!, plain("#5b4a3a"));
    vine.castShadow = true;
    this.root.add(vine);
    this.many(new THREE.SphereGeometry(1, 6, 4), plain("#ffffff"), leaves);
    this.many(new THREE.SphereGeometry(1, 7, 5), plain("#ffffff", { emissive: "#ff9cc4", emissiveIntensity: 0.18 }), blooms);
  }

  /** The wood round the clearing, on the verge past the edge of play: blossom trees, birches and tall flowers, with ferns, mossy roots and moonflowers between. */
  private plantRim(ring: Ring) {
    const blossom: Spot[] = [], birches: Spot[] = [], gloves: Spot[] = [], bells: Spot[] = [], ferns: Spot[] = [], moons: Spot[] = [], roots: Spot[] = [], kerb: Parameters<GladeView["many"]>[2] = [];
    const n = 32;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 + (hash(i, 1) - 0.5) * 0.4) / n) * Math.PI * 2, south = Math.sin(a) > 0.3, big = 0.85 + hash(i, 2) * 0.4, yaw = hash(i, 3) * 6.28, p = ring(a, 1.4 + hash(i, 4) * 0.5);
      // Only flowers grow on the near side, so that nothing hides the edge of play.
      const k = i % 4;
      if (k === 0 && !south) blossom.push({ ...ring(a, 2.2), yaw, sx: 5.6 * big, sy: 5.4 * big, sz: 4.8 * big });
      else if (k === 2 && !south) birches.push({ ...p, yaw, sx: 2.5 * big, sy: 5.6 * big, sz: 2.5 * big });
      else if (k % 2) gloves.push({ ...p, yaw, sx: 1.25 * big, sy: (south ? 2.4 : 3.8) * big, sz: 1.25 * big });
      else bells.push({ ...p, yaw, sx: 1.9 * big, sy: 1.9 * big, sz: 1.5 * big });
      const q = ring(a + Math.PI / n, 1.1 + hash(i, 5) * 0.6), s = 0.85 + hash(i, 6) * 0.5;
      if (i % 5 === 1) roots.push({ ...q, yaw: -a + Math.PI / 2, sx: 3.2 * s, sy: 1.35 * s, sz: 1.5 * s });
      else if (i % 5 === 3) moons.push({ ...q, yaw, sx: 1.5 * s, sy: 1.1 * s, sz: 1.5 * s });
      else if (i % 5 === 4) bells.push({ ...q, yaw, sx: 1.7 * s, sy: 1.8 * s, sz: 1.3 * s });
      else ferns.push({ ...q, yaw, sx: s * 1.7, sy: s, sz: s * 1.7 });
    }
    const o = { shadow: true, plant: true };
    plantMany(this.root, blossom, "fairy-ring/pink-tree", treeStandIn("#6a4636", "#ef86b4"), this.load, o);
    plantMany(this.root, birches, "fairy-ring/birch", treeStandIn("#e6e0dc", "#f0b4b8"), this.load, o);
    plantMany(this.root, gloves, "fairy-ring/foxglove", flowerStandIn("#e673ad"), this.load, o);
    plantMany(this.root, bells, "fairy-ring/bellflower", flowerStandIn("#7f86ea"), this.load, o);
    plantMany(this.root, moons, "fairy-ring/moonflower", lump("#e8eefc"), this.load, o);
    plantMany(this.root, roots, "fairy-ring/root", lump("#5f6a40"), this.load, { shadow: true });
    plantMany(this.root, ferns, "fairy-ring/fern", fern, this.load, o);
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

  /** What grows in the grass: the ring of mushrooms, tufts, and small night flowers. All of it is walked through. */
  private plantLawn(ring: Ring) {
    const b = this.shrine.board, { x: cx, y: cy } = b.center, ox = this.toX(cx), oz = this.toZ(cy);
    const open = (x: number, z: number) => b.tile({ x: Math.round(x - this.toX(0)), y: Math.round(z - this.toZ(0)) }) === Tile.Floor;
    const edge = (x: number, z: number) => { const a = Math.atan2(z, x), p = ring(a, 0); return Math.hypot(p.x, p.z) - Math.hypot(x, z); };
    /** Is this on a path, which nothing grows on? */
    const worn = (x: number, z: number) => Math.hypot(x, z) < 4.8 || (Math.min(Math.abs(x), Math.abs(z)) < 1.5 && Math.hypot(x, z) < 11);
    const tan: Parameters<GladeView["many"]>[2] = [], pale: typeof tan = [];
    const count = 100;
    for (let i = 0; i < count; i++) {
      const a = ((i + (hash(i, 20) - 0.5) * 0.9) / count) * Math.PI * 2, r = RING_AT + (hash(i, 21) - 0.5) * 0.7, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (worn(x, z) || !open(ox + x, oz + z)) continue;
      const s = 0.55 + hash(i, 22) * 0.35;
      (hash(i, 23) < 0.6 ? tan : pale).push({ p: [ox + x, 0, oz + z], r: [(hash(i, 24) - 0.5) * 0.3, a * 5, (hash(i, 25) - 0.5) * 0.3], s: [s, s, s] });
      if (hash(i, 26) < 0.6) pale.push({ p: [ox + x + 0.26, 0, oz + z + 0.12], r: [0, a, 0.15], s: [s * 0.55, s * 0.55, s * 0.55] });
      this.lit.push({ a, x: ox + x, z: oz + z });
    }
    const soft = plain("#ffffff", { vertexColors: true });
    this.many(mushroom("#d9b48a", "#b98f6a"), soft, tan, true);
    this.many(mushroom("#f4e6d2", "#d9c0a8"), soft, pale, true);

    const blade = new THREE.ConeGeometry(0.035, 1, 3), tuft = mergeGeometries([-0.35, 0, 0.35, 0.2].map((lean, i) => blade.clone().translate(0, 0.45, 0).rotateZ(lean).rotateY(i * 1.7)))!;
    const tufts: typeof tan = [], flowers: typeof tan = [];
    for (let i = 0; i < (this.low ? 700 : 2000); i++) {
      const x = (hash(i, 30) - 0.5) * b.width, z = (hash(i, 31) - 0.5) * b.height;
      // They gather in drifts, and thicken toward the edge.
      if (edge(x, z) < 0.3 || worn(x, z) || !open(ox + x, oz + z) || drift(x * 0.5, z * 0.5 + 60) < 0.62 - smooth(9, 15, Math.hypot(x, z)) * 0.25) continue;
      const s = 0.24 + hash(i, 32) * 0.18;
      tufts.push({ p: [ox + x, 0, oz + z], r: [0, i, 0], s: [1, s, 1], c: i % 3 ? "#3f8f78" : "#5fae8a" });
      // Night flowers come up in clumps of one colour.
      if (hash(i, 33) < 0.16) for (let k = 0; k < 6; k++) flowers.push({ p: [ox + x + (hash(i, k, 34) - 0.5) * 0.9, 0.1 + hash(i, k, 36) * 0.1, oz + z + (hash(i, k, 35) - 0.5) * 0.9], s: [0.11, 0.07, 0.11], c: ["#ffd3e6", "#ff9cc8", "#b9a6ff"][i % 3] });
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

  /** The pools: round stones here and there where water meets grass, and lily pads, some with a pink flower. */
  private fillPools() {
    const b = this.shrine.board, W = b.width, stones: Parameters<GladeView["many"]>[2] = [], pads: typeof stones = [], lilies: typeof stones = [];
    b.tiles.forEach((t, i) => {
      if (t !== Tile.Water) return;
      const x = i % W, y = (i - x) / W, wx = this.toX(x), wz = this.toZ(y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (b.tiles[(y + dy) * W + x + dx] === Tile.Water) continue;
        for (const k of [-0.33, 0, 0.33]) {
          const n = hash(x + dx * 0.3, y + dy * 0.3, 10 + k * 3), s = 0.14 + n * 0.2;
          if (hash(x + dx * 0.3, y + dy * 0.3, 20 + k * 3) < 0.55) continue;
          stones.push({ p: [wx + dx * (0.36 + n * 0.2) + dy * k, 0.05, wz + dy * (0.36 + n * 0.2) + dx * k], r: [n * 3, n * 6, 0], s: [s, s * 0.75, s], c: ["#8d86a4", "#76808a", "#6b8f74"][Math.floor(n * 3)] });
        }
      }
      if (hash(x, y, 11) > 0.42) return;
      const px = wx + hash(x, y, 12) * 0.4 - 0.2, pz = wz + hash(x, y, 13) * 0.4 - 0.2, s = 0.3 + hash(x, y, 14) * 0.16;
      pads.push({ p: [px, 0.1, pz], r: [-Math.PI / 2, 0, hash(x, y, 15) * 6.28], s: [s, s, s] });
      if (hash(x, y, 16) < 0.6) for (let k = 0; k < 12; k++) {
        const inner = k >= 6, r = inner ? 0.05 : 0.12, a = k * 1.047 + (inner ? 0.5 : 0);
        lilies.push({ p: [px + Math.cos(a) * r, inner ? 0.21 : 0.16, pz + Math.sin(a) * r], r: [0, -a, inner ? 1.1 : 0.55], s: [0.13, 0.035, 0.07], c: inner ? "#ffc9e0" : "#ff7fb6" });
      }
    });
    this.many(new THREE.DodecahedronGeometry(1, 0), plain("#ffffff", { flatShading: true }), stones, true);
    this.many(new THREE.CircleGeometry(1, 18, 0.25, Math.PI * 2 - 0.5), plain("#4f9a62"), pads);
    this.many(new THREE.SphereGeometry(1, 8, 6), plain("#ffffff", { emissive: "#ff6fb0", emissiveIntensity: 0.15 }), lilies);
  }

  /** Fallen petals, in drifts that thicken toward the trees, on the grass and on the water. */
  private strewPetals(ring: Ring) {
    const b = this.shrine.board, ox = this.toX(b.center.x), oz = this.toZ(b.center.y), petals: Parameters<GladeView["many"]>[2] = [];
    for (let i = 0; i < (this.low ? 1100 : 3200); i++) {
      const x = (hash(i, 50) - 0.5) * b.width, z = (hash(i, 51) - 0.5) * b.height, r = Math.hypot(x, z), e = ring(Math.atan2(z, x), 0), out = Math.hypot(e.x, e.z) - r;
      if (out < -1 || r < 3 || drift(x * 0.45 + 90, z * 0.45) < 0.72 - smooth(6, 15, r) * 0.42) continue;
      const s = 0.07 + hash(i, 52) * 0.06;
      petals.push({ p: [ox + x, 0.115 + hash(i, 53) * 0.02, oz + z], r: [(hash(i, 54) - 0.5) * 0.5, i, 0], s: [s * 1.5, 1, s], c: ["#ff9cc8", "#ffc3dc", "#f277ae"][i % 3] });
    }
    this.many(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), plain("#ffffff", { side: THREE.DoubleSide }), petals);
  }

  /** One very old blossom tree, on an island of its own to the north. */
  private raiseOldTree(ring: Ring) {
    const z = ring(NORTH, 0.8).z - 10.5, y = -1.2;
    const isle = makeIsland({ rx: 9, rz: 6, depth: 17, squareness: 2.3, seed: 37, lobes: 0.3, spires: this.low ? 2 : 4, grass: "#3f9c78", soil: "#5a4060", rock: "#6a5a80", segments: this.low ? 64 : 110, rings: 30 });
    isle.position.set(0, y, z);
    this.root.add(isle);
    const o = { shadow: true };
    plantMany(this.root, [{ x: 0, y: y - 0.1, z: z - 0.5, yaw: 0.2, sx: 13, sy: 12, sz: 10.5 }], "fairy-ring/pink-tree", treeStandIn("#6a4636", "#ef86b4"), this.load, o);
    plantMany(this.root, [[-6.6, 1, 6], [6.4, -0.6, 6.6], [5, 2.6, 4.6]].map(([x, dz, h], i) => ({ x: x!, y, z: z + dz!, yaw: i * 2, sx: h! * 0.45, sy: h!, sz: h! * 0.45 })), "fairy-ring/birch", treeStandIn("#e6e0dc", "#f0b4b8"), this.load, o);
    plantMany(this.root, [[-3.6, 3.4, 2.6], [2.4, 4, 2.2], [-5.4, 2.8, 2.1]].map(([x, dz, h], i) => ({ x: x!, y, z: z + dz!, yaw: i * 2, sx: h! * 0.35, sy: h!, sz: h! * 0.35 })), "fairy-ring/foxglove", flowerStandIn("#e673ad"), this.load, o);
  }

  /** Low rose mist over the pools and the rim, never over the ground where wisps lie. */
  private layMist(ring: Ring) {
    const map = glow();
    for (let i = 0; i < (this.low ? 12 : 26); i++) {
      const a = ((i + hash(i, 60) * 0.6) / (this.low ? 12 : 26)) * Math.PI * 2, wide = 6 + hash(i, 61) * 3.5;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 0.62).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: i % 3 ? "#ff9fd0" : "#d9a8ff", alphaMap: map, transparent: true, opacity: 0.42, depthWrite: false }));
      const at = ring(a, 0.6 + hash(i, 62) * 1.6);
      m.position.set(at.x, 0.5 + hash(i, 63) * 0.7, at.z);
      m.rotation.y = -a + Math.PI / 2;
      m.renderOrder = 2;
      this.mist.push({ m, x: at.x, z: at.z, k: hash(i, 64) * 6.28 });
      this.root.add(m);
    }
  }

  /** A banked wisp sends a shimmer both ways round the mushrooms, in its guild's colour. */
  update(snap: GameSnapshot, time: number, colors: readonly string[]) {
    for (const { m, x, z, k } of this.mist) m.position.x = x + Math.sin(time * 0.13 + k) * 0.8, (m.position.z = z + Math.cos(time * 0.1 + k) * 0.5);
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
