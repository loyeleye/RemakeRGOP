// The walled garden (the new Blossom Garden): its brick wall, clipped hedges, flower beds, blossom trees, lily ponds and
// the burst of petals from the fire. Models come from models/blossom-lawn; until one is in (or if it can't be had) a
// plain shape stands there. Nothing here changes play.

import * as THREE from "three";
import type { GameSnapshot } from "../engine/game.js";
import { gardenPlan, PETAL_BURST_EVERY } from "../engine/gardenPlan.js";
import type { Shrine } from "../engine/maps.js";
import { Tile } from "../engine/board.js";
import type { LoadModel } from "./litCircle.js";
import { asPlant } from "./seeThrough.js";

const hash = (x: number, y: number, k: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A place to stand a copy of a model: where, which way it faces, and its size along x, y and z. */
export type Spot = { x: number; /** The ground it stands on, if not at 0. */ y?: number; z: number; yaw: number; sx: number; sy: number; sz: number };

/** One model stood in many places, drawn as one instanced mesh a part. The stand-in shows until it has loaded. */
export function plantMany(root: THREE.Group, spots: Spot[], path: string, standIn: () => THREE.Object3D, load: LoadModel, o: { shadow: boolean; plant?: boolean; dress?: (m: THREE.Material) => THREE.Material }) {
  if (!spots.length) return;
  const lay = (src: THREE.Object3D) => {
    // Fitted to a box one tile wide, one deep and one high, standing on the ground over its own middle.
    src.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const unit = new THREE.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -box.min.y, -mid.z));
    const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    src.traverse((n) => {
      const part = n as THREE.Mesh;
      if (!part.isMesh) return;
      const im = new THREE.InstancedMesh(part.geometry, o.dress && !Array.isArray(part.material) ? o.dress(part.material) : part.material, spots.length), own = unit.clone().multiply(part.matrixWorld);
      spots.forEach((s, i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, s.y ?? 0, s.z), q.setFromAxisAngle(up, s.yaw), new THREE.Vector3(s.sx, s.sy, s.sz)).multiply(own)));
      im.castShadow = o.shadow;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      g.add(im);
    });
    return o.plant ? asPlant(g) : g;
  };
  let now = lay(standIn());
  root.add(now);
  load(path, (model) => {
    root.remove(now);
    now = lay(model);
    root.add(now);
  });
}

const box = (color: string) => () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
function treeStandIn() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 2.4, 8), new THREE.MeshStandardMaterial({ color: "#6b4630", roughness: 1 }));
  trunk.position.y = 1.2;
  g.add(trunk);
  const pink = new THREE.MeshStandardMaterial({ color: "#ffb6d2", roughness: 0.8 });
  for (let k = 0; k < 6; k++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 10), pink);
    puff.position.set(Math.cos(k * 1.26) * (k ? 1.1 : 0), k ? 3 : 3.9, Math.sin(k * 1.26) * (k ? 1.1 : 0));
    g.add(puff);
  }
  return g;
}

/** The wall: sections laid along the coast, with a post over every few joins. */
function wallSpots(at: (a: number) => { x: number; z: number }): { sections: Spot[]; posts: Spot[] } {
  const N = 1440, pts = Array.from({ length: N + 1 }, (_, i) => at((i / N) * Math.PI * 2)), len = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z));
  const total = len[N]!, n = Math.round(total / 1.9 / 4) * 4;
  const joins: { x: number; z: number }[] = [];
  for (let k = 0, i = 0; k < n; k++) {
    while (len[i + 1]! < (k / n) * total) i++;
    joins.push(pts[i]!);
  }
  const sections: Spot[] = [], posts: Spot[] = [];
  joins.forEach((p, k) => {
    const q = joins[(k + 1) % n]!, dx = q.x - p.x, dz = q.z - p.z;
    // Each section runs a little into the next, so a bend leaves no gap. Every other one is turned end for end.
    sections.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, yaw: Math.atan2(-dz, dx) + (k % 2 ? Math.PI : 0), sx: Math.hypot(dx, dz) + 0.16, sy: 0.85, sz: 0.46 });
    if (k % 4 === 0) {
      const o = joins[(k + n - 1) % n]!;
      posts.push({ x: p.x, z: p.z, yaw: Math.atan2(-(q.z - o.z), q.x - o.x), sx: 0.78, sy: 1.15, sz: 0.78 });
    }
  });
  return { sections, posts };
}

function petalShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.quadraticCurveTo(0.42, -0.1, 0.2, 0.5);
  s.lineTo(0, 0.38);
  s.lineTo(-0.2, 0.5);
  s.quadraticCurveTo(-0.42, -0.1, 0, -0.5);
  return new THREE.ShapeGeometry(s, 4);
}

/** How long a burst takes to rise, scatter and settle, in seconds. */
const BURST_FOR = 3.6;

export class GardenView {
  readonly root = new THREE.Group();
  private burst: THREE.InstancedMesh;
  private began = -1;
  /** The tick of the last burst, or null before the first one. */
  private last: number | null = null;
  /** The newest bank already looked at. */
  private seen: number | null = null;

  constructor(shrine: Shrine, private low: boolean, toX: (x: number) => number, toZ: (y: number) => number, ring: (a: number, out: number) => { x: number; z: number }, load: LoadModel) {
    const b = shrine.board, W = b.width, c = b.center, shadow = true;
    const hedges: Spot[] = [], flowering: Spot[] = [], pink: Spot[] = [], gold: Spot[] = [], trees: Spot[] = [];
    gardenPlan(shrine.teams).forEach((row, y) => [...row].forEach((ch, x) => {
      const at = { x: toX(x), z: toZ(y) }, turn = Math.floor(hash(x, y, 1) * 4) * (Math.PI / 2);
      // Blocks side by side overlap a touch, so a row of them reads as one hedge.
      if (ch === "h") (hash(x, y, 2) < 0.4 ? flowering : hedges).push({ ...at, yaw: turn, sx: 1.24, sy: 0.92 + hash(x, y, 3) * 0.05, sz: 1.24 });
      else if (ch === "f") ((x + y) % 2 ? pink : gold).push({ ...at, yaw: 0, sx: 1.0, sy: 0.55, sz: 1.0 });
      else if (ch === "t") {
        const s = 0.92 + hash(x, y, 4) * 0.2;
        trees.push({ ...at, yaw: hash(x, y, 5) * 6.28, sx: 5 * s, sy: 4.3 * s, sz: 4.5 * s });
      }
    }));
    plantMany(this.root, hedges, "blossom-lawn/hedge", box("#3f7a38"), load, { shadow });
    plantMany(this.root, flowering, "blossom-lawn/hedge-blossom", box("#4a8640"), load, { shadow });
    plantMany(this.root, pink, "blossom-lawn/bed-pink", box("#8a5a3c"), load, { shadow });
    plantMany(this.root, gold, "blossom-lawn/bed-gold", box("#8a5a3c"), load, { shadow });
    plantMany(this.root, trees, "blossom-lawn/tree-blossom", treeStandIn, load, { shadow, plant: true });
    const { sections, posts } = wallSpots((a) => ring(a, 0.85));
    plantMany(this.root, sections, "blossom-lawn/wall", box("#b5583a"), load, { shadow });
    plantMany(this.root, posts, "blossom-lawn/wall-post", box("#c98a68"), load, { shadow });

    // Gravel round the fire, with a stone edge.
    const gravel = new THREE.Mesh(new THREE.CircleGeometry(3.75, 64), new THREE.MeshStandardMaterial({ color: "#e6d3a4", roughness: 1 }));
    gravel.rotation.x = -Math.PI / 2;
    gravel.position.set(toX(c.x), 0.022, toZ(c.y));
    gravel.receiveShadow = true;
    const edge = new THREE.Mesh(new THREE.TorusGeometry(3.78, 0.09, 6, 72), new THREE.MeshStandardMaterial({ color: "#cdbfa2", roughness: 0.95 }));
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(toX(c.x), 0.02, toZ(c.y));
    this.root.add(gravel, edge);

    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(), col = new THREE.Color();
    const many = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { p: [number, number, number]; r: [number, number, number]; s: [number, number, number]; c?: string }[]) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((o, i) => {
        im.setMatrixAt(i, m.compose(v.set(...o.p), q.setFromEuler(e.set(...o.r)), one.set(...o.s)));
        if (o.c) im.setColorAt(i, col.set(o.c));
      });
      im.receiveShadow = true;
      im.computeBoundingSphere();
      this.root.add(im);
      return im;
    };
    // The ponds: a kerb of round stones where water meets lawn, and lily pads, some in flower.
    const stones: Parameters<typeof many>[2] = [], pads: Parameters<typeof many>[2] = [], lilies: Parameters<typeof many>[2] = [];
    b.tiles.forEach((t, i) => {
      if (t !== Tile.Water) return;
      const x = i % W, y = (i - x) / W, wx = toX(x), wz = toZ(y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (b.tiles[(y + dy) * W + x + dx] === Tile.Water) continue;
        for (const k of [-0.33, 0, 0.33]) {
          const n = hash(x + dx * 0.3, y + dy * 0.3, 10 + k * 3), s = 0.2 + n * 0.05;
          stones.push({ p: [wx + dx * 0.53 + dy * k, 0.06, wz + dy * 0.53 + dx * k], r: [n * 3, n * 6, 0], s: [s, s * 0.75, s], c: ["#b9b2a4", "#a8a49a", "#c8bfae"][Math.floor(n * 3)] });
        }
      }
      if (hash(x, y, 11) > 0.45) return;
      const px = wx + hash(x, y, 12) * 0.4 - 0.2, pz = wz + hash(x, y, 13) * 0.4 - 0.2, s = 0.26 + hash(x, y, 14) * 0.12;
      pads.push({ p: [px, 0.1, pz], r: [-Math.PI / 2, 0, hash(x, y, 15) * 6.28], s: [s, s, s] });
      if (hash(x, y, 16) < 0.5) for (let k = 0; k < 6; k++) lilies.push({ p: [px + Math.cos(k * 1.05) * 0.07, 0.15, pz + Math.sin(k * 1.05) * 0.07], r: [0, -k * 1.05, 0.7], s: [0.1, 0.035, 0.06], c: k % 2 ? "#ffffff" : "#ffd9ea" });
    });
    many(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), stones).castShadow = true;
    many(new THREE.CircleGeometry(1, 18, 0.25, Math.PI * 2 - 0.5), new THREE.MeshStandardMaterial({ color: "#4f9a4a", roughness: 0.8 }), pads);
    many(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.7 }), lilies);

    // Fallen petals under the trees.
    const petal = petalShape(), fallen: Parameters<typeof many>[2] = [];
    for (const t of trees)
      for (let k = 0; k < (low ? 24 : 60); k++) {
        const a = hash(t.x, k, 20) * 6.28, r = Math.sqrt(hash(t.z, k, 21)) * 3.2, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
        if (b.tiles[Math.round(z - toZ(0)) * W + Math.round(x - toX(0))] !== Tile.Floor) continue;
        fallen.push({ p: [x, 0.03 + hash(k, t.x, 22) * 0.01, z], r: [-Math.PI / 2, 0, a * 7], s: [0.15, 0.17, 0.15], c: ["#ffd3e4", "#ffb6d2", "#fff0f5"][k % 3] });
      }
    many(petal, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), fallen);

    this.burst = new THREE.InstancedMesh(petal, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), low ? 70 : 170);
    this.burst.position.set(toX(c.x), 0, toZ(c.y));
    this.burst.frustumCulled = false;
    this.burst.visible = false;
    this.root.add(this.burst);
  }

  /** A wisp banked by any guild throws up petals in that guild's colour, at most once in PETAL_BURST_EVERY ticks. */
  update(snap: GameSnapshot, time: number, colors: readonly string[]) {
    // A new round starts the count again.
    if (this.seen !== null && snap.tick < this.seen) this.seen = this.last = null;
    for (const k of snap.banks) {
      if (this.seen !== null && k.tick <= this.seen) continue;
      if (this.last !== null && k.tick - this.last < PETAL_BURST_EVERY) continue;
      this.last = k.tick;
      this.began = time;
      const base = new THREE.Color(colors[k.guild] ?? colors[0]!), pale = new THREE.Color("#ffffff"), col = new THREE.Color();
      for (let i = 0; i < this.burst.count; i++) this.burst.setColorAt(i, col.copy(base).lerp(pale, hash(i, 1, 30) * 0.4));
      this.burst.instanceColor!.needsUpdate = true;
      break;
    }
    this.seen = Math.max(this.seen ?? 0, snap.tick);
    const t = time - this.began;
    this.burst.visible = this.began >= 0 && t >= 0 && t < BURST_FOR;
    if (!this.burst.visible) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < this.burst.count; i++) {
      // Up fast and out, then a slow fluttering fall.
      const a = hash(i, 2, 31) * 6.28, far = 1 + hash(i, 3, 32) * 5.5, high = 3 + hash(i, 4, 33) * 3.5, late = hash(i, 5, 34) * 0.35;
      const u = Math.max(0, t - late), out = 1 - Math.exp(-u * 1.7), rise = 1 - Math.exp(-u * 3.4);
      const y = Math.max(0.05, 1.3 + high * rise - 0.62 * u * u);
      const sway = y > 0.06 ? Math.sin(u * 3 + i) * 0.22 : 0;
      p.set(Math.cos(a) * (0.4 + far * out) + sway, y, Math.sin(a) * (0.4 + far * out) + sway * 0.6);
      const fall = y > 0.06 ? 1 : 0;
      q.setFromEuler(e.set(fall ? u * 3 + i : -Math.PI / 2, fall ? u * 2 + i * 2 : 0, i));
      const size = u > 0 ? 0.4 + hash(i, 6, 35) * 0.22 : 0;
      this.burst.setMatrixAt(i, m.compose(p, q, s.set(size, size * 1.15, size)));
    }
    this.burst.instanceMatrix.needsUpdate = true;
    (this.burst.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (BURST_FOR - t) / 0.9);
  }
}
