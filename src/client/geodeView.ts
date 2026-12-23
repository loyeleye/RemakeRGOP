// The new Crystal Spire: the inside of a split-open geode. Its banded agate floor, the raised ledges and their steps,
// the broken shell with crystals growing from it, the tall crystals that hide a wisp, the eight mirrors round the fire,
// and the great spire on a rock of its own to the north. The people here cut crystal for lantern glass. Models come from
// models/crystal-spire; until one is in (or if it can't be had) a plain shape stands there. Nothing here changes play.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Shrine } from "../engine/maps.js";
import { Tile } from "../engine/board.js";
import { contourLoops, type P2 } from "./contour.js";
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
const cloudy = (x: number, y: number) => drift(x, y) * 0.65 + drift(x * 2.1 + 9, y * 2.1) * 0.35;

type Ring = (a: number, out: number) => { x: number; z: number };
type LoadTexture = (path: string, repeat: number) => THREE.Texture;
const HUES = ["#c85ae0", "#ff7ad0", "#9a62ee", "#f3a6ec", "#7f6af0"];
const NORTH = -Math.PI / 2;
const plain = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });
const tinted = (g: THREE.BufferGeometry, color: THREE.Color) => {
  const n = g.attributes.position!.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(c, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
};

/** One six-sided crystal, its foot a little under (x, y, z), tilted by tx and tz. */
function shard(x: number, y: number, z: number, h: number, r: number, tx: number, tz: number, hue: number): THREE.BufferGeometry {
  const v = (a: number, b: number) => new THREE.Vector2(a, b);
  const g = new THREE.LatheGeometry([v(0.001, -h * 0.12), v(r * 0.82, -h * 0.12), v(r, h * 0.7), v(0.001, h)], 6).toNonIndexed();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, hash(x * 3, z * 5) * 6, tz)), new THREE.Vector3(1, 1, 1)));
  g.computeVertexNormals();
  return tinted(g, new THREE.Color(HUES[((hue % 5) + 5) % 5]!));
}
const crystal = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.22, metalness: 0.05, emissive: "#a050c0", emissiveIntensity: 0.16 });

function clusterStandIn(): THREE.Object3D {
  const parts = [shard(0, 0, 0, 1, 0.16, 0.05, -0.05, 0)];
  for (let i = 0; i < 6; i++) parts.push(shard(Math.cos(i) * 0.2, 0, Math.sin(i) * 0.2, 0.45 + hash(i, 3) * 0.3, 0.1, Math.sin(i) * 0.45, -Math.cos(i) * 0.45, i));
  return new THREE.Mesh(mergeGeometries(parts)!, crystal());
}

/** A polished slab in a brass frame. It stands across x and faces z. */
function makeMirror(): THREE.Object3D {
  const g = new THREE.Group();
  const slab = (w: number, foot: number, shoulder: number, tip: number, deep: number, m: THREE.Material) => {
    const s = new THREE.Shape(([[-w, foot], [w, foot], [w, shoulder], [0, tip], [-w, shoulder]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
    const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }), m);
    o.position.set(0, 0.2, -deep / 2);
    o.castShadow = true;
    g.add(o);
  };
  slab(0.62, 0, 1.6, 2.2, 0.2, plain("#e0b050", { metalness: 0.65, roughness: 0.3 }));
  slab(0.5, 0.1, 1.54, 2.05, 0.28, plain("#9fe9ff", { roughness: 0.1, emissive: "#58c8ff", emissiveIntensity: 0.5 }));
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.6, 0.2, 8), plain("#dcc6dc"));
  foot.position.y = 0.1;
  g.add(foot);
  return g;
}

const cube = (color: string) => () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), plain(color));

/** Which way each raised ledge lies from the fire. */
const ledges = (teams: number) => (teams === 2 ? [60, 240] : [45, 135, 225, 315]).map((d) => (d * Math.PI) / 180);

type Step = { x: number; y: number; dx: number; dy: number; /** Its place in the flight: 0 is the foot. */ step: number; of: number };
/** Every stair tile: which way it climbs, and its place in its flight. */
function stairTiles(shrine: Shrine): Step[] {
  const b = shrine.board, out: Step[] = [];
  b.tiles.forEach((t, i) => {
    if (t !== Tile.Stair) return;
    const x = i % b.width, y = Math.floor(i / b.width);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const run = (s: number) => {
        let n = 1;
        while (b.tile({ x: x + dx * s * n, y: y + dy * s * n }) === Tile.Stair) n++;
        return n;
      };
      const up = run(1), down = run(-1);
      if (b.tile({ x: x + dx * up, y: y + dy * up }) === Tile.High && b.tile({ x: x - dx * down, y: y - dy * down }) === Tile.Floor) return void out.push({ x, y, dx, dy, step: down - 1, of: up + down - 1 });
    }
  });
  return out;
}

/** The height of the middle of every stair tile, by tile index: what someone climbing it stands at. */
export function geodeStairs(shrine: Shrine, high: number): Map<number, number> {
  return new Map(stairTiles(shrine).map((s) => [s.y * shrine.board.width + s.x, ((s.step + 0.5) / s.of) * high]));
}

export class GeodeView {
  readonly root = new THREE.Group();
  /** The painted floor: polished agate, banded in the shape of the star. */
  readonly ground: THREE.Texture;

  constructor(private shrine: Shrine, private low: boolean, private high: number, ring: Ring, load: LoadModel, tex: LoadTexture) {
    const b = shrine.board, c = b.center, H = high, dirs = ledges(shrine.teams);
    /** The tile at a place counted from the fire. */
    const at = (x: number, y: number) => b.tile({ x: c.x + x, y: c.y + y }) ?? Tile.Edge;
    const each = (use: (x: number, y: number, t: Tile) => void) => b.tiles.forEach((t, i) => use((i % b.width) - c.x, Math.floor(i / b.width) - c.y, t));
    this.ground = this.paintGround();

    // A ledge runs on under whatever stands on it, and out over the shell behind it.
    const near = (x: number, y: number, r: number, want: Tile) => {
      let n = 0;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (at(x + i, y + j) === want) n++;
      return n;
    };
    const raised = (x: number, y: number) => {
      const t = at(x, y);
      if (t === Tile.High) return true;
      if (t === Tile.Edge) return near(x, y, 2, Tile.High) > 0 && !near(x, y, 1, Tile.Floor);
      return (t === Tile.Wall || t === Tile.Rock) && near(x, y, 1, Tile.High) > near(x, y, 1, Tile.Floor);
    };
    const footing = (x: number, y: number) => (raised(x, y) ? H : 0);

    this.buildLedges(raised, at, tex);
    this.buildSteps(at);
    this.buildShell(ring, raised, dirs, load);

    // Tall crystals on the wall tiles; on the boulder tiles, low ones and crates of cut crystal.
    const tall: Spot[][] = [[], [], []], lumps: Spot[] = [], crates: Spot[] = [], mirrors: { x: number; z: number; yaw: number }[] = [];
    each((x, y, t) => {
      const n = hash(x, y, 1);
      if (t === Tile.Wall) {
        const h = 2.3 + n * 0.9;
        tall[((x + y) % 3 + 3) % 3]!.push({ x, z: y, y: footing(x, y) - 0.05, yaw: hash(x, y, 2) * 6.28, sx: 1.45, sy: h, sz: 1.35 });
      } else if (t === Tile.Rock) {
        if ((Math.abs(x) + Math.abs(y)) % 2) lumps.push({ x, z: y, y: footing(x, y) - 0.05, yaw: n * 6.28, sx: 1.15, sy: 0.95, sz: 1.1 });
        else crates.push({ x, z: y, y: footing(x, y), yaw: n * 0.8 - 0.4, sx: 1.05, sy: 0.72, sz: 0.85 });
      } else if (t === Tile.CrystalA || t === Tile.CrystalB) mirrors.push({ x, z: y, yaw: t === Tile.CrystalA ? Math.PI / 4 : -Math.PI / 4 });
    });
    ["a", "b", "c"].forEach((k, i) => plantMany(this.root, tall[i]!, `crystal-spire/cluster-${k}`, clusterStandIn, load, { shadow: true }));
    plantMany(this.root, lumps, "crystal-spire/cluster-c", clusterStandIn, load, { shadow: true });
    plantMany(this.root, crates, "crystal-spire/crate", cube("#8a5a36"), load, { shadow: true });
    this.setMirrors(mirrors);
    plantMany(this.root, [{ x: 0, z: 0, yaw: 0, sx: 4.7, sy: 0.38, sz: 4.7 }], "crystal-spire/firebase", () => new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1, 48), plain("#eed3df")), load, { shadow: false });

    // The lens workshops at the back of the ledges, a grinding wheel by each, and lanterns beside every home.
    const huts: Spot[] = [], wheels: Spot[] = [], lamps: Spot[] = [];
    for (const a of dirs) {
      const p = ring(a, 0.9), yaw = Math.sin(a) < 0 ? 0 : Math.PI, side = { x: -Math.sin(a), z: Math.cos(a) };
      // (The near ones would hide the ledge in front of them, so only a wheel and a lamp stand there.)
      if (Math.sin(a) < 0) huts.push({ x: p.x, z: p.z, y: H - 0.05, yaw: -Math.cos(a) * 0.5, sx: 3.1, sy: 3.3, sz: 3 });
      else wheels.push({ x: p.x, z: p.z, y: H, yaw: yaw + 0.5, sx: 1.7, sy: 1.25, sz: 1.1 });
      for (const s of [-1, 1]) lamps.push({ x: p.x + side.x * s * 2.4 - Math.cos(a) * 0.3, z: p.z + side.z * s * 2.4 - Math.sin(a) * 0.3, y: H, yaw: 0, sx: 0.55, sy: 2.3, sz: 0.55 });
    }
    for (const [s] of shrine.starts) {
      const a = Math.atan2(s!.y - c.y, s!.x - c.x);
      for (const k of [-0.1, 0.1]) {
        const p = ring(a + k, 0.75);
        lamps.push({ x: p.x, z: p.z, yaw: 0, sx: 0.6, sy: 2.6, sz: 0.6 });
      }
    }
    plantMany(this.root, huts, "crystal-spire/workshop", cube("#efe0ea"), load, { shadow: true });
    plantMany(this.root, wheels, "crystal-spire/wheel", cube("#8a5a36"), load, { shadow: true });
    plantMany(this.root, lamps, "crystal-spire/lantern", () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), plain("#5a3a28")), load, { shadow: true });

    this.raiseSpire(ring, load);
  }

  /** The mirrors, built here and not modelled: they have to be bright, and to show plainly which way they lean. */
  private setMirrors(spots: { x: number; z: number; yaw: number }[]) {
    for (const s of spots) {
      const m = makeMirror();
      m.position.set(s.x, 0, s.z);
      m.rotation.y = s.yaw;
      this.root.add(m);
    }
  }

  /** The raised ledges: rock on top, and a cut face with small crystals in it. */
  private buildLedges(raised: (x: number, y: number) => boolean, at: (x: number, y: number) => Tile, tex: LoadTexture) {
    const n = this.shrine.board.center.x + 3;
    // Tiles blended into their neighbours, so a ledge has a smooth lip. Inside is below 0.
    const on = (x: number, y: number) => (raised(x, y) ? 1 : 0);
    const field = (x: number, y: number) => {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      return 0.5 - ((on(i, j) * (1 - u) + on(i + 1, j) * u) * (1 - v) + (on(i, j + 1) * (1 - u) + on(i + 1, j + 1) * u) * v);
    };
    const top = plain("#f0d2f4", { map: tex("textures/crystal-spire-shelf.webp", 0.13) });
    const face = plain("#ffffff", { map: tex("textures/crystal-spire-ledge.webp", 0.3) });
    const studs: THREE.BufferGeometry[] = [];
    for (const loop of contourLoops(field, -n, -n, n, n, 0.25)) {
      const pts = loop.filter((_, i) => i % 2 === 0);
      if (pts.length < 6) continue;
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y))), { depth: this.high + 2.2, bevelEnabled: false });
      g.rotateX(Math.PI / 2);
      g.translate(0, this.high, 0);
      // The face's texture runs along the lip and down.
      const p = g.attributes.position!, nrm = g.attributes.normal!, uv = g.attributes.uv!;
      for (let i = 0; i < p.count; i++) if (Math.abs(nrm.getY(i)) < 0.5) uv.setXY(i, Math.abs(nrm.getZ(i)) > Math.abs(nrm.getX(i)) ? p.getX(i) : p.getZ(i), p.getY(i));
      const m = new THREE.Mesh(g, [top, face]);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
      let run = 0;
      loop.forEach((q, i) => {
        const r = loop[(i + 1) % loop.length]!;
        run += Math.hypot(r.x - q.x, r.y - q.y);
        if (run < 0.8) return;
        run = 0;
        const [x, z] = this.outward(field, q);
        if (at(Math.round(q.x + x * 0.6), Math.round(q.y + z * 0.6)) !== Tile.Floor) return;
        const h = 0.35 + hash(i, 2) * 0.5;
        studs.push(shard(q.x - x * 0.08, 0.25 + hash(i, 3) * (this.high - 0.55), q.y - z * 0.08, h, h * 0.22, z * 0.8, -x * 0.8, i));
      });
    }
    this.addCrystals(studs);
  }

  private outward(field: (x: number, y: number) => number, p: P2): [number, number] {
    const x = field(p.x + 0.3, p.y) - field(p.x - 0.3, p.y), y = field(p.x, p.y + 0.3) - field(p.x, p.y - 0.3), l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  }

  private addCrystals(parts: THREE.BufferGeometry[]) {
    if (!parts.length) return;
    const m = new THREE.Mesh(mergeGeometries(parts)!, crystal());
    m.castShadow = !this.low;
    this.root.add(m);
  }

  /** The steps: straight flights cut into the ledges, with a stone cheek down each side. */
  private buildSteps(at: (x: number, y: number) => Tile) {
    const parts: THREE.BufferGeometry[] = [], K = 3, H = this.high, c = this.shrine.board.center;
    // Laid with the way up along +x, then turned to its own.
    const lay = (s: Step, x0: number, x1: number, z0: number, z1: number, h: number, color: string) => {
      const g = new THREE.BoxGeometry(x1 - x0, h + 0.1, z1 - z0);
      g.translate((x0 + x1) / 2, (h - 0.1) / 2, (z0 + z1) / 2);
      g.rotateY(-Math.atan2(s.dy, s.dx));
      g.translate(s.x - c.x, 0, s.y - c.y);
      parts.push(tinted(g, new THREE.Color(color)));
    };
    for (const s of stairTiles(this.shrine)) {
      for (let i = 0; i < K; i++) {
        const n = s.step * K + i + 1, a = i / K - 0.5;
        // Each tread has a paler nosing, so the steps can be counted from above.
        lay(s, a, a + 1 / K, -0.5, 0.5, (n / (s.of * K)) * H - 0.005, "#c9a9c4");
        lay(s, a, a + 0.09, -0.5, 0.5, (n / (s.of * K)) * H, "#fbeef4");
      }
      const x = s.x - c.x, y = s.y - c.y;
      for (const side of [-1, 1]) {
        if (at(x - s.dy * side, y + s.dx * side) === Tile.Stair) continue;
        // The cheek runs on a little over the ledge at the top.
        for (let i = 0; i < K; i++) lay(s, i / K - 0.5, (i + 1) / K - 0.5 + (s.step === s.of - 1 && i === K - 1 ? 0.25 : 0), side * 0.5 - 0.2, side * 0.5 + 0.2, ((s.step * K + i + 1) / (s.of * K)) * H + 0.2, "#e9d2df");
        if (!s.step) lay(s, -0.72, -0.3, side * 0.5 - 0.27, side * 0.5 + 0.27, 0.62, "#f6e6ee");
      }
    }
    if (!parts.length) return;
    const m = new THREE.Mesh(mergeGeometries(parts)!, plain("#ffffff", { vertexColors: true }));
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
  }

  /** The broken shell: a rough lip of rock round the floor, with crystals growing from it, tall at the back and low in front. */
  private buildShell(ring: Ring, raised: (x: number, y: number) => boolean, dirs: number[], load: LoadModel) {
    const N = this.low ? 240 : 480, prof = [[0.3, -0.1], [0.45, 0.55], [1.15, 1], [1.85, 0.7], [2.5, -0.6]] as const;
    /** 0 in front, 1 at the back. */
    const back = (z: number) => Math.min(1, Math.max(0, (9 - z) / 24));
    const pos: number[] = [], col: number[] = [], ix: number[] = [], rock = new THREE.Color();
    const pts = Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2);
    prof.forEach(([out, tall]) =>
      pts.forEach((a) => {
        const p = ring(a, out), n = cloudy(p.x * 0.9, p.z * 0.9);
        pos.push(p.x, tall * (0.22 + back(p.z) * 0.75) * (0.6 + n * 0.9), p.z);
        rock.set("#8d7796").multiplyScalar(0.7 + n * 0.6).toArray(col, col.length);
      }),
    );
    for (let l = 0; l + 1 < prof.length; l++)
      for (let i = 0; i < N; i++) {
        const a = l * N + i, b = l * N + ((i + 1) % N);
        ix.push(a, a + N, b, b, a + N, b + N);
      }
    let g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(ix);
    g = g.toNonIndexed();
    g.computeVertexNormals();
    const lip = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: THREE.DoubleSide }));
    lip.castShadow = lip.receiveShadow = true;
    this.root.add(lip);

    const grown: Spot[][] = [[], [], []], teeth: THREE.BufferGeometry[] = [];
    let run = 0, k = 0, was = ring(0, 1);
    for (let i = 1; i <= 1440; i++) {
      const a = (i / 1440) * Math.PI * 2, p = ring(a, 1);
      run += Math.hypot(p.x - was.x, p.z - was.z);
      was = p;
      if (run < 0.75) continue;
      run = 0;
      k++;
      const up = raised(Math.round(p.x), Math.round(p.z)) ? this.high : 0, tall = back(p.z), nx = Math.cos(a), nz = Math.sin(a);
      // Nothing grows where the bridge to the spire comes in, or on the back of a ledge where its workshop stands.
      if (Math.abs(p.x) < 1.6 && p.z < 0) continue;
      if (up && dirs.some((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) < 0.16)) continue;
      const q = ring(a, up ? 1.3 + hash(k, 6) * 0.4 : 0.85 + hash(k, 6) * 0.9), h = (0.5 + tall * 2.1) * (0.6 + hash(k, 4) * 0.8) * (up ? 0.6 : 1);
      if (k % 2) grown[Math.floor(cloudy(p.x * 0.2, p.z * 0.2) * 9) % 3]!.push({ x: q.x, z: q.z, y: up + 0.05 + (up ? 0 : tall * 0.3), yaw: hash(k, 5) * 6.28, sx: 0.7 + h * 0.45, sy: h, sz: 0.7 + h * 0.4 });
      else teeth.push(shard(q.x, up + 0.1 + (up ? 0 : tall * 0.3), q.z, h * 0.75, Math.max(0.1, h * 0.12), -nz * 0.45, nx * 0.45, k));
      // And a few out of the side of the rock, under the lip.
      if (k % 4 === 0) teeth.push(shard(ring(a, 1.9).x, -0.8 - hash(k, 9), ring(a, 1.9).z, 0.9 + hash(k, 8) * 1.2, 0.24, nz * 1.3, -nx * 1.3, k + 2));
    }
    this.addCrystals(teeth);
    ["a", "b", "c"].forEach((n, i) => plantMany(this.root, grown[i]!, `crystal-spire/cluster-${n}`, clusterStandIn, load, { shadow: !this.low }));
  }

  /** The great spire, on its own rock to the north with a plank bridge to it. Scenery: nobody can go there. */
  private raiseSpire(ring: Ring, load: LoadModel) {
    const lip = ring(NORTH, 1), z = lip.z - 20;
    const rock = makeIsland({ rx: 10, rz: 8, depth: 18, squareness: 2.3, seed: 37, lobes: 0.3, spires: this.low ? 2 : 4, grass: "#b79ac4", soil: "#8c6f8e", rock: "#776a84", segments: this.low ? 64 : 110, rings: 30 });
    rock.position.set(0, 0.5, z);
    this.root.add(rock);
    const spire = () => {
      const parts = [shard(0, 0, 0, 24, 3, 0.02, -0.04, 2)];
      for (let i = 0; i < 12; i++) parts.push(shard(Math.cos(i * 0.52) * 4, 0, Math.sin(i * 0.52) * 3.4, 5 + hash(i, 7) * 7, 1, Math.sin(i * 0.52) * 0.3, -Math.cos(i * 0.52) * 0.3, i));
      return new THREE.Mesh(mergeGeometries(parts)!, crystal());
    };
    plantMany(this.root, [{ x: 0, y: 0.2, z: z - 0.5, yaw: 0, sx: 13, sy: 24, sz: 12 }], "crystal-spire/spire", spire, load, { shadow: true });
    plantMany(this.root, [{ x: -6.6, y: 0.45, z: z + 3.6, yaw: 0.35, sx: 3.1, sy: 3.3, sz: 3 }], "crystal-spire/workshop", cube("#efe0ea"), load, { shadow: true });
    const from = lip.z - 0.6, to = z + 7, n = Math.floor((from - to) / 0.5);
    const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.14, 0.44), plain("#8a5a36"), n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      planks.setMatrixAt(i, m.makeTranslation(0, 0.55 - Math.sin(f * Math.PI) * 0.8, from + (to - from) * f));
    }
    planks.castShadow = planks.receiveShadow = true;
    planks.computeBoundingSphere();
    this.root.add(planks);
  }

  /** Polished agate in soft pink and cream, its lilac bands following the star. Mid-toned, so every guild's wisps glow against it. */
  private paintGround(): THREE.Texture {
    const b = this.shrine.board, W = b.width, H = b.height, px = this.low ? 9 : 16, c = document.createElement("canvas");
    c.width = W * px;
    c.height = H * px;
    const g = c.getContext("2d")!, img = g.createImageData(c.width, c.height), points = this.shrine.teams === 2 ? 6 : 8;
    const bands = ["#b98aa6", "#a87a9f", "#c69cae", "#8f6a9c", "#b5859f", "#cba4b0", "#82609a", "#bb8ca4"].map((h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace));
    const one = new THREE.Color(), mean = bands.reduce((m, q) => m.add(q), new THREE.Color(0, 0, 0)).multiplyScalar(1 / bands.length);
    for (let j = 0, k = 0; j < c.height; j++)
      for (let i = 0; i < c.width; i++, k += 4) {
        const x = (i + 0.5) / px - W / 2, y = (j + 0.5) / px - H / 2, d = Math.hypot(x, y);
        const f = (d + (cloudy(x * 0.33 + 40, y * 0.33 + 40) - 0.5) * 3 + 0.5 * Math.cos(points * Math.atan2(y, x)) * Math.min(1, d / 9)) * 1.25;
        const n = Math.floor(f), s = Math.max(0, (f - n - 0.7) / 0.3), at = (q: number) => bands[(((q * 5) % 8) + 8) % 8]!;
        // Faint seams between the tiles, to judge a distance by.
        const seam = i % px === 0 || j % px === 0 ? 0.93 : 1;
        one.copy(at(n)).lerp(at(n + 1), s).lerp(mean, 0.35).multiplyScalar(seam * (0.96 + hash(i, j) * 0.03 - Math.max(0, d - 14) * 0.006));
        img.data[k] = one.r * 255;
        img.data[k + 1] = one.g * 255;
        img.data[k + 2] = one.b * 255;
        img.data[k + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    // The floor's own coordinates are tiles from the middle of the board.
    t.repeat.set(1 / W, 1 / H);
    t.offset.set(0.5, 0.5);
    return t;
  }
}
