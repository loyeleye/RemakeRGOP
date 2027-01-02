// Bramble Mere: the haunted wood round the black lake (engine/frostfire.ts has the rules). Here are its brambles and how they
// burn, the ice, the stones of fire and ice, the trapped wisps, the charge in a staff, and the dead trees and old camp.
// Everything is drawn in code for now. Nothing here changes play.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Tile } from "../engine/board.js";
import { FROSTFIRE, snapAt, stoneTurn, type Element } from "../engine/frostfire.js";
import type { GameSnapshot } from "../engine/game.js";
import type { Shrine } from "../engine/maps.js";
import { MARKS } from "./charge-stones.js";
import { BrambleWood } from "./brambleWood.js";
import { IceBlocksView } from "./iceBlockView.js";
import { KidsView3d } from "./shadeKidsView.js";
import { RimeSheet } from "./roadwalk-charge.js";
import type { LoadModel } from "./litCircle.js";
import { asPlant } from "./seeThrough.js";

const hash = (x: number, y: number, k: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
export const ELEMENT: Record<Element, { glow: string; light: string }> = { fire: { glow: "#ff6a1a", light: "#ffb060" }, ice: { glow: "#39a8ff", light: "#c8ecff" } };

/** A bare, crooked tree about `tall` tiles high, as one geometry. */
export function deadTree(seed: number, tall: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  const r = () => hash(seed, ++n, 7);
  const limb = (from: THREE.Vector3, dir: THREE.Vector3, long: number, thick: number, depth: number) => {
    let at = from.clone(), d = dir.clone().normalize(), w = thick;
    const joints = depth === 0 ? 4 : 3;
    for (let k = 0; k < joints; k++) {
      d.add(new THREE.Vector3((r() - 0.5) * 0.7, (r() - 0.35) * 0.4, (r() - 0.5) * 0.7)).normalize();
      const step = long / joints, to = at.clone().addScaledVector(d, step), thin = w * 0.72;
      const g = new THREE.CylinderGeometry(thin, w, step * 1.06, depth ? 5 : 7);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)).translate((at.x + to.x) / 2, (at.y + to.y) / 2, (at.z + to.z) / 2);
      parts.push(g);
      if (depth < 2 && (k > 0 || depth)) {
        const a = r() * 6.28;
        for (const s of depth ? [1] : [1, -1]) limb(to, new THREE.Vector3(Math.cos(a) * s, 0.55 + r() * 0.4, Math.sin(a) * s), long * (0.42 + r() * 0.16), thin * 0.66, depth + 1);
      }
      at = to;
      w = thin;
    }
  };
  limb(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), tall * 0.72, tall * 0.062, 0);
  // Roots that grip the ground.
  for (let k = 0; k < 5; k++) {
    const a = k * 1.26 + r(), g = new THREE.ConeGeometry(tall * 0.03, tall * 0.2, 5);
    g.rotateZ(-1.25).translate(tall * 0.1, 0.05, 0).rotateY(a);
    parts.push(g);
  }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()))!;
}

/** A tangle of dead brambles about a tile wide: arching stems with thorns on them, and a dark heart that nothing shows through. */
function brambleGeometry(stems: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  let n = 0;
  const r = () => hash(41, ++n, 3);
  for (let i = 0; i < stems; i++) {
    const a = r() * 6.28, reach = 0.6 + r() * 0.6, tall = 0.5 + r() * 1.5, x = (r() - 0.5) * 0.7, z = (r() - 0.5) * 0.7, dx = Math.cos(a) * reach, dz = Math.sin(a) * reach;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x - dx * 0.5, -0.05, z - dz * 0.5),
      new THREE.Vector3(x - dx * 0.25 + (r() - 0.5) * 0.3, tall * 0.75, z - dz * 0.25),
      new THREE.Vector3(x + dx * 0.25, tall, z + dz * 0.25 + (r() - 0.5) * 0.3),
      new THREE.Vector3(x + dx * 0.8, tall * (0.25 + r() * 0.5), z + dz * 0.8),
    ]);
    parts.push(new THREE.TubeGeometry(curve, 7, 0.022 + r() * 0.03, 4).toNonIndexed());
    for (let k = 1; k < 7; k++) {
      const at = curve.getPoint(k / 7), out = new THREE.Vector3(r() - 0.5, r() - 0.2, r() - 0.5).normalize();
      parts.push(new THREE.ConeGeometry(0.035, 0.24, 3).toNonIndexed().translate(0, 0.12, 0).applyQuaternion(q.setFromUnitVectors(up, out)).translate(at.x, at.y, at.z));
    }
  }
  // The heart: jagged lumps, low down, no two alike.
  const hearts = Array.from({ length: 6 }, (_, k) => {
    const g = new THREE.IcosahedronGeometry(0.3 + r() * 0.14, 1), p = g.getAttribute("position");
    for (let v = 0; v < p.count; v++) {
      const f = 0.65 + hash(Math.round(p.getX(v) * 40), Math.round(p.getY(v) * 40), Math.round(p.getZ(v) * 40) + k) * 0.75;
      p.setXYZ(v, p.getX(v) * f, p.getY(v) * f, p.getZ(v) * f);
    }
    return g.translate((r() - 0.5) * 0.75, 0.2 + r() * 0.75, (r() - 0.5) * 0.75);
  });
  parts.push(...hearts);
  const out = mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g))!;
  // The heart is darker than the stems over it.
  const shade = new Float32Array(out.getAttribute("position").count * 3).fill(1);
  shade.fill(0.42, shade.length - hearts.reduce((n, g) => n + g.getAttribute("position").count, 0) * 3);
  out.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  out.computeVertexNormals();
  return out;
}

/** A round patch that fades out to its edge. */
function softSpot() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  r.addColorStop(0, "#fff");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function markTexture(kind: Element) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.translate(64, 64);
  g.scale(44, 44);
  g.lineWidth = 0.2;
  g.lineCap = g.lineJoin = "round";
  g.strokeStyle = g.fillStyle = "#fff";
  MARKS[kind === "fire" ? "fire" : "frost"]!(g);
  return new THREE.CanvasTexture(c);
}

interface StoneView { mark: THREE.MeshBasicMaterial; pool: THREE.MeshBasicMaterial; halo: THREE.Sprite; sign: THREE.Sprite; lit: number; kind: Element; pair: 0 | 1 }
interface ChargeRing { root: THREE.Group; arcs: THREE.Mesh[]; mat: THREE.MeshBasicMaterial }

export class BrambleMere {
  readonly root = new THREE.Group();
  private thorns: THREE.InstancedMesh;
  private ringAt = new Map<number, number>();
  private gone: Float32Array;
  /** Black ground where the brambles are down. */
  private scorch: THREE.InstancedMesh;
  private rime: RimeSheet;
  private stones: StoneView[] = [];
  private fires: { s: THREE.Sprite; until: number; x: number; z: number; k: number }[] = [];
  private seen = -1;
  private tints = new Map<number, THREE.Sprite>();
  private traps = new Map<number, THREE.Group>();
  private rings = new Map<number, ChargeRing>();
  private frost: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private mist: { s: THREE.Sprite; a: number; r: number }[] = [];
  private wood: BrambleWood;
  private kids: KidsView3d;
  private blocks: IceBlocksView;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);

  constructor(private shrine: Shrine, low: boolean, private toX: (x: number) => number, private toZ: (y: number) => number, private glow: (color: string, size: number, opacity?: number) => THREE.Sprite, load: LoadModel, floor: THREE.Texture) {
    const b = shrine.board, W = b.width, c = b.center, plan = shrine.gimmicks.frostfire!;
    // The brambles: a clump to a tile, each its own size and turn, so the ring is one ragged wall.
    const ring: number[] = [], lake: number[] = [];
    b.tiles.forEach((t, i) => (t === Tile.Hedge ? ring.push(i) : t === Tile.Water && lake.push(i)));
    ring.forEach((i, k) => this.ringAt.set(i, k));
    this.gone = new Float32Array(ring.length).fill(-1);
    this.thorns = new THREE.InstancedMesh(brambleGeometry(low ? 9 : 17), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), ring.length);
    this.thorns.castShadow = this.thorns.receiveShadow = true;
    this.thorns.frustumCulled = false;
    this.scorch = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softSpot(), color: "#14100e", transparent: true, opacity: 0.6, depthWrite: false }), ring.length);
    this.scorch.frustumCulled = false;
    this.scorch.renderOrder = 0.4;
    this.root.add(this.scorch);
    const col = new THREE.Color();
    for (let k = 0; k < ring.length; k++) this.thorns.setColorAt(k, col.set(["#4d434c", "#5f5152", "#3f3a42", "#6a574c"][Math.floor(hash(k, 3, 1) * 4)]!));
    ring.forEach((i, k) => this.layThorn(i, k, 1));
    this.root.add(asPlant(this.thorns));

    this.rime = new RimeSheet({ x0: 0, y0: 0, w: W, h: b.height }, true);
    this.root.add(this.rime.mesh);
    // Frost smoke over the lake before a cold snap.
    const haze = softSpot(), smoke = new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2);
    for (let k = 0; k < (low ? 10 : 22); k++) {
      const i = lake[Math.floor(hash(k, 1, 9) * lake.length)]!, s = new THREE.Mesh(smoke, new THREE.MeshBasicMaterial({ map: haze, color: "#b8dcf0", transparent: true, opacity: 0, depthWrite: false }));
      // (Lying flat: an upright one is cut off in a hard line where it meets the water.)
      s.position.set(toX(i % W), 0.3 + hash(k, 2, 9) * 0.5, toZ(Math.floor(i / W)));
      this.frost.push(s);
      this.root.add(s);
    }

    // Low mist lying in the wood.
    for (let k = 0; k < (low ? 8 : 18); k++) {
      const a = k * 2.4, r = c.x - 8.5 + hash(k, 4, 9) * 6, s = glow("#93a59b", 7, 0.13);
      s.scale.set(8, 2.6, 1);
      s.position.set(toX(c.x) + Math.cos(a) * r, 0.7, toZ(c.y) + Math.sin(a) * r);
      this.mist.push({ s, a, r });
      this.root.add(s);
    }

    // The stones: a worn slab, its mark facing out on both sides, and a pool of its colour when it is awake.
    const rock = new THREE.MeshStandardMaterial({ color: "#8d9391", roughness: 1, flatShading: true });
    const marks = { fire: markTexture("fire"), ice: markTexture("ice") };
    for (const s of plan.stones) {
      const g = new THREE.Group(), slab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 0.42, 3, 5, 1), rock), p = slab.geometry.getAttribute("position");
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k), n = hash(Math.round(p.getX(k) * 9), Math.round(y * 9), 5 + s.pair), narrow = 1 - Math.max(0, y) * 0.22;
        p.setXYZ(k, p.getX(k) * narrow + (n - 0.5) * 0.08, y + (y > 1 ? -Math.abs(p.getX(k)) * 0.5 : 0), p.getZ(k));
      }
      slab.geometry.computeVertexNormals();
      slab.position.y = 0.98;
      slab.castShadow = slab.receiveShadow = true;
      const mark = new THREE.MeshBasicMaterial({ map: marks[s.kind], transparent: true, color: "#333", depthWrite: false });
      for (const z of [0.235, -0.235]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), mark);
        face.position.set(0, 1.2, z);
        if (z < 0) face.rotation.y = Math.PI;
        g.add(face);
      }
      const pool = new THREE.MeshBasicMaterial({ color: ELEMENT[s.kind].glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const disc = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.5, 48), pool);
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.05;
      const halo = glow(ELEMENT[s.kind].glow, 3.6, 0);
      halo.position.y = 1.7;
      // Its mark hangs over it while it is awake, so it can be told from across the lake.
      const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: marks[s.kind], color: new THREE.Color(ELEMENT[s.kind].glow).multiplyScalar(1.8), transparent: true, opacity: 0, depthWrite: false }));
      sign.scale.setScalar(1.5);
      sign.position.y = 3.1;
      g.add(slab, disc, halo, sign);
      const [dx, dy] = s.at;
      g.position.set(toX(c.x + dx), 0, toZ(c.y + dy));
      // It faces the brazier, and so the way people come.
      g.rotation.y = Math.atan2(-dx, -dy);
      this.root.add(g);
      this.stones.push({ mark, pool, halo, sign, lit: 0, kind: s.kind, pair: s.pair });
    }

    // The wood and the old camp: whatever else stops feet. Trees on most, a torn tent or a cold lantern on some.
    const taken = new Set(plan.stones.map(({ at: [x, y] }) => (c.y + y) * W + c.x + x));
    const bark = new THREE.MeshStandardMaterial({ color: "#c9cdc6", roughness: 1, flatShading: true });
    const starts = shrine.starts.flat();
    b.tiles.forEach((t, i) => {
      if (t !== Tile.Rock || taken.has(i)) return;
      const x = i % W, y = Math.floor(i / W), dx = x - c.x, dy = y - c.y;
      if (starts.some((p) => Math.hypot(p.x - x, p.y - y) < 5.5)) {
        load("six-hearths/caravan-tent", (o) => {
          // Long empty: its cloth has gone grey, and it has sunk a little to one side.
          const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), g = new THREE.Group();
          o.scale.multiplyScalar(2.1 / Math.max(size.x, size.z));
          o.traverse((n) => {
            const m = n as THREE.Mesh;
            if (!m.isMesh) return;
            const mat = (m.material as THREE.MeshStandardMaterial).clone();
            mat.color.set("#8b9188");
            m.material = mat;
          });
          g.add(o);
          g.position.set(toX(x), -0.05, toZ(y));
          g.rotation.set(0.05, Math.atan2(-dx, -dy) + 0.5, 0.09);
          this.root.add(g);
        });
      } else this.tree(bark, toX(x), toZ(y), 4.2 + hash(x, y, 2) * 1.6, x * 31 + y);
    });
    this.wood = new BrambleWood(low, c.x - 1.6, floor, deadTree, glow);
    this.wood.root.position.set(toX(c.x), 0, toZ(c.y));
    this.root.add(this.wood.root);
    this.kids = new KidsView3d(toX, toZ, glow);
    this.blocks = new IceBlocksView(toX, toZ);
    this.root.add(this.blocks.root);
    this.root.add(this.kids.root);
  }

  private tree(mat: THREE.Material, x: number, z: number, tall: number, seed: number) {
    const t = new THREE.Mesh(deadTree(seed, tall), mat);
    t.position.set(x, 0, z);
    t.castShadow = true;
    this.root.add(asPlant(t));
  }

  private layThorn(i: number, k: number, size: number) {
    const W = this.shrine.board.width, x = i % W, y = Math.floor(i / W);
    const wide = 1.1 + hash(x, y, 0) * 0.3, tall = (0.95 + hash(x, y, 1) * 0.35) * Math.max(0.001, size);
    this.q.setFromAxisAngle(this.up, hash(x, y, 4) * 6.28);
    this.m.compose(new THREE.Vector3(this.toX(x), 0, this.toZ(y)), this.q, new THREE.Vector3(size ? wide : 0.001, tall, size ? wide : 0.001));
    this.thorns.setMatrixAt(k, this.m);
    this.thorns.instanceMatrix.needsUpdate = true;
    this.m.makeScale(size < 1 ? 1 : 0, 1, size < 1 ? 1 : 0).setPosition(this.toX(x), 0.03, this.toZ(y));
    this.scorch.setMatrixAt(k, this.m);
    this.scorch.instanceMatrix.needsUpdate = true;
  }

  update(snap: GameSnapshot, t: number, time: number, dt: number, me: number | null) {
    const f = snap.frostfire, b = this.shrine.board, W = b.width;
    if (!f) return;
    const now = snap.tick - 1 + Math.min(1, t);

    // The ring: what is burnt is down, and grows up again over its last few ticks.
    const burnt = new Map<number, number>();
    for (let k = 0; k < f.burnt.length; k += 2) burnt.set(f.burnt[k]!, f.burnt[k + 1]!);
    for (const [i, k] of this.ringAt) {
      const left = burnt.get(i), want = left === undefined ? 1 : left < FROSTFIRE.regrowWarn ? 0.5 * (1 - left / FROSTFIRE.regrowWarn) : 0;
      if (this.gone[k] === want) continue;
      this.gone[k] = want;
      this.layThorn(i, k, want);
    }
    if (snap.tick !== this.seen) {
      // A new round: the old one's fires are out.
      if (snap.tick < this.seen) for (const x of this.fires) x.until = 0;
      this.seen = snap.tick;
      for (const i of f.lit)
        for (const n of [0, 1, 2]) {
          const s = this.glow(["#ff3c08", "#ff6a14", "#ffa030"][n]!, 1, 0.62), x = this.toX(i % W) + (hash(i, n, 5) - 0.5) * 0.7, z = this.toZ(Math.floor(i / W)) + (hash(i, n, 6) - 0.5) * 0.7;
          this.fires.push({ s, until: time + 1.7 + n * 0.5, x, z, k: i * 3 + n });
          this.root.add(s);
        }
    }
    this.fires = this.fires.filter((x) => {
      const left = x.until - time;
      if (left <= 0) {
        this.root.remove(x.s);
        x.s.material.dispose();
        return false;
      }
      const flick = 0.5 + 0.5 * Math.sin(time * 17 + x.k);
      // A tongue of flame: narrow, tall and never still.
      const size = Math.min(1, left * 1.4);
      x.s.position.set(x.x + Math.sin(time * 9 + x.k) * 0.08, 0.25 + (0.5 + flick * 0.25) * size, x.z);
      x.s.scale.set(0.95 * size, (1.7 + flick * 0.9) * size, 1);
      return true;
    });

    const ice: [number, number, number?][] = [];
    for (let k = 0; k < f.ice.length; k += 2) {
      const i = f.ice[k]!, left = f.ice[k + 1]! - Math.min(1, t);
      ice.push([i % W, Math.floor(i / W), ...(left < FROSTFIRE.iceWarn ? ([Math.max(0, left / FROSTFIRE.iceWarn)] as const) : [])] as [number, number, number?]);
    }
    this.rime.step(ice, { w: W / 2, h: b.height / 2 }, time);
    const snapping = snapAt(snap.tick), cold = !snapping ? 0 : snapping.in ? 1 - (snapping.in - Math.min(1, t)) / FROSTFIRE.snapWarn : 0.35;
    this.frost.forEach((s, k) => {
      s.material.opacity += (cold * (0.3 + 0.12 * Math.sin(time * 1.7 + k)) - s.material.opacity) * Math.min(1, dt * 3);
      s.visible = s.material.opacity > 0.01;
    });

    const c = b.center;
    this.wood.step(time);
    for (const m of this.mist) m.s.position.set(this.toX(c.x) + Math.cos(m.a + time * 0.012) * m.r, 0.7, this.toZ(c.y) + Math.sin(m.a + time * 0.012) * m.r);

    // The stones: bright while awake, a slow beat before they wake, and dull otherwise.
    const turn = stoneTurn(snap.tick);
    for (const s of this.stones) {
      const soon = turn.left <= FROSTFIRE.turnWarn, awake = turn.pair === s.pair;
      const want = awake ? (soon ? 0.55 + 0.35 * Math.sin(now * 5) : 1) : soon ? 0.3 + 0.25 * Math.sin(now * 5) : 0;
      s.lit += (want - s.lit) * Math.min(1, dt * 6);
      s.mark.color.set("#4a4f50").lerp(new THREE.Color(ELEMENT[s.kind].glow).multiplyScalar(1.9), Math.max(0, s.lit));
      s.pool.opacity = 0.75 * s.lit;
      s.halo.material.opacity = 0.42 * s.lit;
      s.sign.material.opacity = s.lit;
    }

    this.kids.update(snap, t, time);
    this.blocks.update(snap, t, time);
    this.trapped(snap, time);
    this.carried(snap, t, time);
    this.charges(snap, t, time, me);
  }

  /** What holds each trapped wisp, with its light inside. */
  private trapped(snap: GameSnapshot, time: number) {
    const f = snap.frostfire!, plan = this.shrine.gimmicks.frostfire!, c = this.shrine.board.center, live = new Set(f.trapped.map(([id, k]) => id * 100 + k));
    for (const [key, g] of this.traps)
      if (!live.has(key)) {
        this.root.remove(g);
        this.traps.delete(key);
      }
    for (const [id, k] of f.trapped) {
      const key = id * 100 + k;
      let g = this.traps.get(key);
      if (!g) {
        const trap = plan.traps[k]!;
        g = new THREE.Group();
        const light = this.glow("#fff0c0", 1.5, 0.9);
        light.position.y = 0.75;
        if (trap.kind === "block") {
          const block = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), new THREE.MeshStandardMaterial({ color: "#bfe6ff", roughness: 0.15, transparent: true, opacity: 0.55, emissive: "#2a6a98", emissiveIntensity: 0.5, flatShading: true }));
          block.position.y = 0.7;
          block.scale.y = 1.15;
          g.add(block);
        } else {
          const thorn = new THREE.Mesh(brambleGeometry(14), new THREE.MeshStandardMaterial({ vertexColors: true, color: "#6a4d55", roughness: 1, flatShading: true, transparent: true, opacity: 0.85 }));
          thorn.scale.setScalar(0.9);
          g.add(thorn);
        }
        g.add(light);
        g.position.set(this.toX(c.x + trap.at[0]), 0, this.toZ(c.y + trap.at[1]));
        this.traps.set(key, g);
        this.root.add(g);
      }
      (g.children.at(-1) as THREE.Sprite).scale.setScalar(1.4 + 0.25 * Math.sin(time * 3 + id));
    }
  }

  /** Burning and frosted wisps, and freed ones anyone can take (a white halo). */
  private carried(snap: GameSnapshot, t: number, time: number) {
    const f = snap.frostfire!, want = new Map<number, string>(f.loose.map((id) => [id, "#ffffff"]));
    for (const [id, kind] of f.wisps) want.set(id, ELEMENT[kind].glow);
    for (const [id, s] of this.tints) if (!want.has(id)) s.visible = false;
    for (const [id, color] of want) {
      const w = snap.wisps.find((o) => o.id === id);
      if (!w) continue;
      let s = this.tints.get(id);
      if (!s) {
        this.tints.set(id, (s = this.glow(color, 2.6, 0.9)));
        this.root.add(s);
      }
      s.visible = true;
      s.material.color.set(color).multiplyScalar(2);
      const k = Math.min(1, t);
      s.position.set(this.toX(w.px + (w.x - w.px) * k), 0.8, this.toZ(w.py + (w.y - w.py) * k));
      s.scale.setScalar(2.5 + 0.4 * Math.sin(time * 11 + id));
    }
  }

  /** Round whoever is charged: a ring in pieces, one for each pull left. It fills as a stone charges them. */
  private charges(snap: GameSnapshot, t: number, time: number, me: number | null) {
    const f = snap.frostfire!, show = new Map<number, { kind: Element; n: number; taking: boolean }>();
    for (const [id, kind, uses] of f.charges) show.set(id, { kind, n: uses, taking: false });
    for (const [id, kind, n] of f.taking) show.set(id, { kind, n: Math.ceil((n / FROSTFIRE.charge) * FROSTFIRE.uses), taking: true });
    for (const [id, r] of this.rings) r.root.visible = show.has(id);
    for (const [id, c] of show) {
      const p = snap.players.find((o) => o.id === id);
      if (!p) continue;
      let r = this.rings.get(id);
      if (!r) {
        const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), root = new THREE.Group();
        const arcs = Array.from({ length: FROSTFIRE.uses }, (_, k) => {
          const m = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 16, 1, (k / FROSTFIRE.uses) * Math.PI * 2 + 0.12, (Math.PI * 2) / FROSTFIRE.uses - 0.24), mat);
          m.rotation.x = -Math.PI / 2;
          m.renderOrder = 3;
          root.add(m);
          return m;
        });
        this.rings.set(id, (r = { root, arcs, mat }));
        this.root.add(root);
      }
      const k = Math.min(1, t);
      r.root.visible = true;
      r.root.position.set(this.toX(p.px + (p.x - p.px) * k), 0.08, this.toZ(p.py + (p.y - p.py) * k));
      r.root.rotation.y = time * (c.taking ? 4 : 0.8);
      r.mat.color.set(ELEMENT[c.kind].glow).multiplyScalar(c.taking ? 0.9 : 1.5);
      r.mat.opacity = id === me ? 1 : 0.75;
      r.arcs.forEach((m, n) => (m.visible = n < c.n));
    }
  }
}
