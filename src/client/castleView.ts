// The castle (the new Castle Rise): its wall and wall walk, the stairs, corner towers, four gatehouses whose
// portcullises lift and drop, the yard's hay and barrels, and the great keep on its own crag to the north. Models come
// from models/castle-rise; until one is in (or if it can't be had) a plain shape stands there. Nothing here changes play.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { gateOpen, type GameSnapshot } from "../engine/game.js";
import type { Shrine } from "../engine/maps.js";
import { Tile } from "../engine/board.js";
import { plantMany, type Spot } from "./garden.js";
import { makeIsland, makeTree } from "./islands.js";
import type { LoadModel } from "./litCircle.js";

const hash = (x: number, y: number, k = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** How high a raised portcullis hangs: clear of anyone walking under it. */
const LIFT = 1.95;
/** A portcullis rattles for this many ticks before it drops. */
const RATTLE = 2;
/** The gold gates are east and west, the blue ones north and south. */
const CLOTH = { ew: "#e0a52e", ns: "#3d6fd0" };

type LoadTexture = (path: string, repeat: number) => THREE.Texture;
type Gatehouse = { grille: THREE.Group; lamp: THREE.MeshStandardMaterial; dx: number; dy: number; lift: number; /** The tiles it stands over. */ x0: number; x1: number; y0: number; y1: number };

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};

/** Lays a texture by where each face stands in the world, so the courses of stone run on from one block to the next. */
function worldUV(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  const p = g.attributes.position!, n = g.attributes.normal!, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    const flat = ny > nx && ny > nz;
    uv[i * 2] = flat || nz >= nx ? p.getX(i) : p.getZ(i);
    uv[i * 2 + 1] = flat ? p.getZ(i) : p.getY(i);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Which way a stair tile climbs, and its place in the flight (0 is the foot), or null if it leads nowhere. */
function climb(at: (x: number, y: number) => Tile | undefined, x: number, y: number): { dx: number; dy: number; step: number; of: number } | null {
  const solid = (t: Tile | undefined) => t === Tile.High || t === Tile.Wall || t === Tile.Edge || t === undefined;
  for (const [dx, dy] of SIDES) {
    const run = (s: number) => {
      let n = 1;
      while (n < 3 && at(x + s * dx * n, y + s * dy * n) === Tile.Stair) n++;
      return n;
    };
    const up = run(1), down = run(-1);
    if (up + down <= 3 && at(x + dx * up, y + dy * up) === Tile.High && !solid(at(x - dx * down, y - dy * down))) return { dx, dy, step: down - 1, of: up + down - 1 };
  }
  return null;
}

/** The height of the middle of every stair tile, by tile index: what someone climbing it stands at. */
export function castleStairs(shrine: Shrine, high: number): Map<number, number> {
  const b = shrine.board, out = new Map<number, number>();
  const at = (x: number, y: number) => b.tile({ x, y });
  b.tiles.forEach((t, i) => {
    if (t !== Tile.Stair) return;
    const c = climb(at, i % b.width, Math.floor(i / b.width));
    if (c) out.set(i, ((c.step + 0.5) / c.of) * high);
  });
  return out;
}

const plain = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...more });

/** A round tower with a pointed blue roof: what stands in for the corner towers, turrets and the keep. */
function towerStandIn(): THREE.Object3D {
  const g = new THREE.Group(), stone = plain("#dcc49a"), roof = plain("#2f55a8");
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, y: number) => {
    const o = new THREE.Mesh(geo, m);
    o.position.y = y;
    g.add(o);
  };
  add(new THREE.CylinderGeometry(1.2, 1.3, 5, 20), stone, 2.5);
  add(new THREE.CylinderGeometry(1.5, 1.3, 0.7, 20), stone, 5.3);
  add(new THREE.ConeGeometry(1.5, 3, 20), roof, 7.1);
  return g;
}
const cube = (color: string) => () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), plain(color));

function grilleStandIn(wide: number, tall: number): THREE.Object3D {
  const g = new THREE.Group(), iron = plain("#33363d", { metalness: 0.5, roughness: 0.5 });
  const n = 9;
  for (let i = 0; i < n; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, tall, 0.1), iron);
    bar.position.set(0, tall / 2, ((i + 0.5) / n - 0.5) * wide);
    g.add(bar);
  }
  for (const y of [0.3, 0.95, 1.6]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, wide), iron);
    rail.position.y = y;
    g.add(rail);
  }
  return g;
}

export class CastleView {
  readonly root = new THREE.Group();
  /** The painted ground: grass, and the worn roads through it. */
  readonly ground: THREE.Texture;
  private gates: Gatehouse[] = [];

  constructor(private shrine: Shrine, private low: boolean, private high: number, private toX: (x: number) => number, private toZ: (y: number) => number, ring: (a: number, out: number) => { x: number; z: number }, private load: LoadModel, tex: LoadTexture) {
    const b = shrine.board, c = b.center, H = high;
    /** The tile at a place counted from the fire. */
    const at = (x: number, y: number) => b.tile({ x: c.x + x, y: c.y + y });
    const X = (x: number) => toX(c.x + x), Z = (y: number) => toZ(c.y + y);
    // The wall's outer face, and the row its gates stand in, counted from the fire.
    let outer = 0;
    const all: { x: number; y: number; t: Tile }[] = [];
    b.tiles.forEach((t, i) => {
      const x = (i % b.width) - c.x, y = Math.floor(i / b.width) - c.y;
      if (t === Tile.Edge) return;
      all.push({ x, y, t });
      if (t === Tile.High) outer = Math.max(outer, Math.abs(x), Math.abs(y));
    });
    const mid = outer - 1;
    this.ground = this.paintGround(outer);

    const wall = plain("#ffffff", { map: tex("textures/castle-wall.webp", 0.25) });
    const walk = plain("#d9c7a4", { map: tex("textures/castle-walk.webp", 0.25) });
    const flag = plain("#ffffff", { map: tex("textures/castle-flag.webp", 0.25) });
    const cap = plain("#d3bd90"), tread = plain("#b99c6c");
    const laid = { wall: [] as THREE.BufferGeometry[], walk: [] as THREE.BufferGeometry[], flag: [] as THREE.BufferGeometry[], cap: [] as THREE.BufferGeometry[], tread: [] as THREE.BufferGeometry[] };
    const isWallTop = (t: Tile | undefined) => t === Tile.High || t === Tile.Stair || t === Tile.Wall;
    const bastion: { x: number; y: number }[] = [];
    for (const { x, y, t } of all) {
      const wx = X(x), wz = Z(y), far = Math.max(Math.abs(x), Math.abs(y));
      if (far <= outer && t !== Tile.High && t !== Tile.Wall) laid.flag.push(box(wx - 0.5, wx + 0.5, -0.1, 0.03, wz - 0.5, wz + 0.5));
      if (t === Tile.High) {
        // On the three-guild map the south wall stands on the cliff: it runs down past the grass there.
        const foot = SIDES.some(([dx, dy]) => at(x + dx, y + dy) === Tile.Edge) ? -2.2 : -0.1;
        laid.wall.push(box(wx - 0.5, wx + 0.5, foot, H - 0.1, wz - 0.5, wz + 0.5));
        laid.walk.push(box(wx - 0.5, wx + 0.5, H - 0.1, H, wz - 0.5, wz + 0.5));
        for (const [dx, dy] of SIDES) {
          if (isWallTop(at(x + dx, y + dy))) continue;
          const out = Math.max(Math.abs(x + dx), Math.abs(y + dy)) > far, w = 0.13;
          const ex = wx + dx * (0.5 - w), ez = wz + dy * (0.5 - w);
          const lay = (a: number, z: number, h: number) => (dx ? box(ex - w, ex + w, H, H + h, wz + a, wz + z) : box(wx + a, wx + z, H, H + h, ez - w, ez + w));
          if (out) {
            // Battlements along the outside; along the inside only a low kerb, so you can see over it into the yard.
            laid.cap.push(lay(-0.5, 0.5, 0.2), lay(-0.42, -0.08, 0.55), lay(0.16, 0.5, 0.55));
          } else laid.cap.push(lay(-0.5, 0.5, 0.12));
        }
      } else if (t === Tile.Stair) {
        const s = climb(at, x, y);
        if (!s) continue;
        const steps = 4;
        for (let i = 0; i < steps; i++) {
          const h = ((s.step * steps + i + 1) / (s.of * steps)) * H, a = -0.5 + i / steps, z = a + 1 / steps;
          const span = (o: number, d: number): [number, number] => (d > 0 ? [o + a, o + z] : [o - z, o - a]);
          const [x0, x1] = s.dx ? span(wx, s.dx) : [wx - 0.5, wx + 0.5], [z0, z1] = s.dy ? span(wz, s.dy) : [wz - 0.5, wz + 0.5];
          laid.wall.push(box(x0, x1, -0.1, h - 0.07, z0, z1));
          // Light and dark by turns, so a flight reads as steps from straight above too.
          laid[i % 2 ? "cap" : "tread"].push(box(x0, x1, h - 0.07, h, z0, z1));
        }
      } else if (t === Tile.Wall && far > outer + 2) bastion.push({ x, y });
    }
    // The ruined corner walls out in the yard stand lower than the castle, with a cap on every other block.
    for (const { x, y } of bastion) {
      const wx = X(x), wz = Z(y), high = (x + y) & 1 ? 1.75 : 1.4;
      laid.wall.push(box(wx - 0.5, wx + 0.5, -0.1, high - 0.12, wz - 0.5, wz + 0.5));
      laid.cap.push(box(wx - 0.52, wx + 0.52, high - 0.12, high, wz - 0.52, wz + 0.52));
    }
    for (const [kind, mat] of [["wall", wall], ["walk", walk], ["flag", flag], ["cap", cap], ["tread", tread]] as const) {
      if (!laid[kind].length) continue;
      const m = new THREE.Mesh(worldUV(mergeGeometries(laid[kind])!), mat);
      m.castShadow = kind !== "flag";
      m.receiveShadow = true;
      this.root.add(m);
    }

    // A tower at each corner of the wall, and a turret at the bend of each corner wall in the yard.
    const towers: Spot[] = [], turrets: Spot[] = [], bend = Math.max(0, ...bastion.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const p = outer + 1;
        if (at(sx * p, sy * p) === Tile.Wall) towers.push({ x: X(sx * p), z: Z(sy * p), y: -0.1, yaw: (hash(sx, sy) * 4 | 0) * (Math.PI / 2), sx: 3.1, sy: 6.2, sz: 3.1 });
        if (bend && at(sx * bend, sy * bend) === Tile.Wall) turrets.push({ x: X(sx * bend), z: Z(sy * bend), y: -0.1, yaw: hash(sy, sx) * 6, sx: 1.7, sy: 3.1, sz: 1.7 });
      }
    plantMany(this.root, towers, "castle-rise/tower", towerStandIn, load, { shadow: true });
    plantMany(this.root, turrets, "castle-rise/turret", towerStandIn, load, { shadow: true });

    this.buildGates(at, X, Z, mid, wall, cap);
    this.dressYard(all, X, Z);
    this.raiseKeep(ring);
  }

  /** A gatehouse over each gate: two square towers, a lintel between them, and one portcullis across the way. */
  private buildGates(at: (x: number, y: number) => Tile | undefined, X: (x: number) => number, Z: (y: number) => number, mid: number, wall: THREE.Material, cap: THREE.Material) {
    const piers: Spot[] = [];
    for (const [dx, dy] of SIDES) {
      if (at(dx * mid, dy * mid) !== Tile.Gate) continue;
      const g = new THREE.Group();
      g.position.set(X(dx * mid), 0, Z(dy * mid));
      // Built with the way through running along x, then turned.
      if (dy) g.rotation.y = Math.PI / 2;
      this.root.add(g);
      const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z);
        o.castShadow = o.receiveShadow = true;
        g.add(o);
        return o;
      };
      for (const s of [-1, 1]) {
        add(worldUV(box(-1.5, 1.5, -0.1, this.high + 0.35, -0.5, 0.5)), wall, 0, 0, s * 2);
        add(new THREE.BoxGeometry(3.1, 0.14, 1.1), cap, 0, this.high + 0.4, s * 2);
        // The lintel is two beams of stone, with the slot the portcullis slides in between them.
        add(worldUV(box(-0.17, 0.17, 2.15, 2.75, -1.55, 1.55)), wall, s * 0.42);
        piers.push({ x: X(dx * mid) + (dx ? 0 : s * 2), z: Z(dy * mid) + (dx ? s * 2 : 0), y: this.high + 0.4, yaw: 0, sx: 1.3, sy: 2.7, sz: 1.3 });
        // A banner in the gate's colour on each tower, on both faces of the wall.
        for (const f of [-1, 1]) {
          const cloth = add(new THREE.PlaneGeometry(0.62, 1.25), plain(dx ? CLOTH.ew : CLOTH.ns, { side: THREE.DoubleSide }), f * 1.54, 1.05, s * 2);
          cloth.rotation.y = Math.PI / 2;
        }
      }
      const lamp = plain("#ffd980", { emissive: "#ffb830", emissiveIntensity: 1 });
      for (const f of [-1, 1]) for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.15, 12, 10), lamp, f * 1.56, 1.95, s * 1.62);
      const grille = new THREE.Group();
      grille.add(grilleStandIn(2.9, 2.1));
      g.add(grille);
      this.load("castle-rise/portcullis", (o) => {
        const fit = new THREE.Group(), size = new THREE.Box3().setFromObject(o);
        const s = size.getSize(new THREE.Vector3()), m = size.getCenter(new THREE.Vector3());
        o.position.sub(new THREE.Vector3(m.x, size.min.y, m.z));
        fit.add(o);
        fit.scale.set(2.95 / s.x, 2.2 / s.y, 0.24 / s.z);
        fit.rotation.y = Math.PI / 2;
        grille.clear();
        grille.add(fit);
      });
      const c = this.shrine.board.center, x = c.x + dx * mid, y = c.y + dy * mid;
      this.gates.push({ grille, lamp, dx, dy, lift: NaN, x0: x - (dx ? 0 : 1), x1: x + (dx ? 0 : 1), y0: y - (dx ? 1 : 0), y1: y + (dx ? 1 : 0) });
    }
    plantMany(this.root, piers, "castle-rise/gatetower", towerStandIn, this.load, { shadow: true });
  }

  /** Things a castle leaves about its yards, one on each boulder tile. You can reach over them with a staff. */
  private dressYard(all: { x: number; y: number; t: Tile }[], X: (x: number) => number, Z: (y: number) => number) {
    const kinds = [
      { name: "hay", color: "#e0b84f", sx: 1.15, sy: 0.95, sz: 1.0, spots: [] as Spot[] },
      { name: "barrels", color: "#7a4e2c", sx: 1.05, sy: 1.05, sz: 0.95, spots: [] as Spot[] },
      { name: "cart", color: "#8a5a34", sx: 1.25, sy: 0.95, sz: 1.05, spots: [] as Spot[] },
      { name: "well", color: "#b9b2a4", sx: 1.2, sy: 1.6, sz: 1.15, spots: [] as Spot[] },
    ];
    all.filter((p) => p.t === Tile.Rock).forEach(({ x, y }, i) => {
      const k = kinds[i % kinds.length]!;
      k.spots.push({ x: X(x), z: Z(y), yaw: hash(x, y, 1) * 1.2 - 0.6, sx: k.sx, sy: k.sy, sz: k.sz });
    });
    for (const k of kinds) plantMany(this.root, k.spots, `castle-rise/${k.name}`, cube(k.color), this.load, { shadow: true });
  }

  /** The great keep, on a crag of its own to the north with a plank bridge to it. Scenery: nobody can go there. */
  private raiseKeep(ring: (a: number, out: number) => { x: number; z: number }) {
    const lip = ring(-Math.PI / 2, 0.6), z = lip.z - 21;
    const crag = makeIsland({ rx: 11, rz: 9, depth: 20, squareness: 2.4, seed: 71, lobes: 0.25, spires: this.low ? 2 : 4, grass: "#74b548", soil: "#9a6a3a", rock: "#a07850", segments: this.low ? 64 : 110, rings: 30 });
    crag.position.set(0, 0.5, z);
    this.root.add(crag);
    plantMany(this.root, [{ x: 0, y: 0.45, z: z - 1, yaw: 0, sx: 11, sy: 15, sz: 9 }], "castle-rise/keep", towerStandIn, this.load, { shadow: true });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2, x = Math.cos(a) * 9;
      if (Math.abs(x) < 3 && Math.sin(a) > 0) continue;
      const t = makeTree(1.8 + hash(i, 4) * 1.2, i + 20);
      t.position.set(x, 0.45, z + Math.sin(a) * 7);
      this.root.add(t);
    }
    const from = lip.z, to = z + 8.4, n = Math.floor((from - to) / 0.5);
    const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 0.14, 0.44), plain("#7a4e2c"), n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      planks.setMatrixAt(i, m.makeTranslation(0, 0.1 - Math.sin(f * Math.PI) * 0.9 + f * 0.4, from + (to - from) * f));
    }
    planks.castShadow = planks.receiveShadow = true;
    planks.computeBoundingSphere();
    this.root.add(planks);
  }

  /** Grass, with worn earth from each gate to the edge of the yard and round the foot of the wall. */
  private paintGround(outer: number): THREE.Texture {
    const b = this.shrine.board, W = b.width, H = b.height, px = this.low ? 14 : 26, c = document.createElement("canvas");
    c.width = W * px;
    c.height = H * px;
    const g = c.getContext("2d")!;
    g.fillStyle = "#6fae45";
    g.fillRect(0, 0, c.width, c.height);
    const blot = (x: number, y: number, r: number, color: string, a: string) => {
      const f = g.createRadialGradient(x * px, y * px, 0, x * px, y * px, r * px);
      f.addColorStop(0, color + a);
      f.addColorStop(1, color + "00");
      g.fillStyle = f;
      g.fillRect((x - r) * px, (y - r) * px, r * 2 * px, r * 2 * px);
    };
    const washes = ["#5f9d3c", "#86c257", "#649f42", "#93c763"];
    for (let i = 0; i < 420; i++) blot(hash(i, 11) * W, hash(i, 12) * H, 1.2 + hash(i, 13) * 2.4, washes[i % 4]!, "88");
    const cx = b.center.x + 0.5, cy = b.center.y + 0.5;
    const worn = (x: number, y: number, k: number, r: number) => blot(cx + x + (hash(k, 31) - 0.5) * 0.7, cy + y + (hash(k, 32) - 0.5) * 0.7, r * (0.8 + hash(k, 33) * 0.4), k % 3 ? "#c4a272" : "#b08c5c", "99");
    let k = 0;
    for (const [dx, dy] of SIDES) {
      if (b.tile({ x: b.center.x + dx * (outer - 1), y: b.center.y + dy * (outer - 1) }) !== Tile.Gate) continue;
      for (let d = outer; d < outer + 7; d += 0.3) for (let s = 0; s < 2; s++) worn(dx * d, dy * d, k++, 1.7);
    }
    for (let d = -outer - 3; d <= outer + 3; d += 0.35) for (const [dx, dy] of SIDES) worn(dx ? dx * (outer + 2.6) : d, dy ? dy * (outer + 2.6) : d, k++, 1.05);
    // Blades of grass, and daisies.
    const blades = ["#4f8a34", "#8fc65c", "#5a9640", "#a4d470"];
    g.lineWidth = px * 0.05;
    for (let i = 0; i < (this.low ? 5000 : 14000); i++) {
      const x = hash(i, 21) * c.width, y = hash(i, 22) * c.height, a = -1.57 + (hash(i, 23) - 0.5) * 1.2, l = px * 0.3 * (0.5 + hash(i, 24));
      g.strokeStyle = blades[i % 4]! + "70";
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = i % 4 ? "#ffffffcc" : "#ffe27acc";
      g.beginPath();
      g.arc(hash(i, 41) * c.width, hash(i, 42) * c.height, px * 0.07, 0, 7);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    // The floor's own coordinates are tiles from the middle of the board.
    t.repeat.set(1 / W, 1 / H);
    t.offset.set(0.5, 0.5);
    return t;
  }

  /** Once a frame: lifts and drops the portcullises. One about to drop rattles first, and its lamps turn from gold to red. */
  update(snap: GameSnapshot, t: number, time: number, period: number) {
    const left = period - (snap.tick % period) - Math.min(1, t);
    for (const g of this.gates) {
      const due = gateOpen(snap.tick, period, g.dx, g.dy);
      // It hangs over anyone (or any wisp) still under it, as the rules do.
      const under = !due && [...snap.players, ...snap.wisps].some((p) => p.x >= g.x0 && p.x <= g.x1 && p.y >= g.y0 && p.y <= g.y1);
      const open = due || under, goal = open ? LIFT : 0;
      g.lift = Number.isNaN(g.lift) ? goal : g.lift + (goal - g.lift) * 0.15;
      const shake = under || (open && left < RATTLE) ? 1 : 0;
      g.grille.position.y = g.lift + shake * Math.sin(time * 47) * 0.05;
      g.grille.position.z = shake * Math.sin(time * 61) * 0.03;
      const lit = open && !(shake && Math.sin(time * 14) < 0);
      g.lamp.color.set(lit ? "#ffd980" : "#c23a24");
      g.lamp.emissive.set(lit ? "#ffb830" : "#8a1a0c");
    }
  }
}
