// The new Crystal Spire: the inside of a split-open geode. Its banded agate floor, the raised ledges and the slopes up to them,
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
/** The tint of the ledges and of the slopes up to them: one rock. */
const ROCK = "#f0d2f4";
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

/** How far out from the fire a ledge begins, along the way it lies. */
const ledgeEdge = (teams: number) => (teams === 2 ? 14.6 : 16.6);
const ease = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
/**
 * How high the slope up to a ledge stands at a place counted from the fire, 0 to 1: a tongue of rock that faces the
 * way the ledge does and fades into the floor at its foot and sides. (tools/crystal-spire-plan.py does the same sum.)
 */
export function slopeAt(teams: number, x: number, y: number): number {
  let top = 0;
  for (const a of ledges(teams)) {
    const out = x * Math.cos(a) + y * Math.sin(a), side = y * Math.cos(a) - x * Math.sin(a);
    const rise = Math.min(1, Math.max(0, (out - ledgeEdge(teams) + 3.5) / 3));
    top = Math.max(top, ((rise + ease(rise)) / 2) * (1 - ease((Math.abs(side) - 1.5) / 1.4)));
  }
  return top;
}

/** The height of the ground on and round the slopes, by tile index: what someone there stands at. */
export function geodeSlopes(shrine: Shrine, high: number): Map<number, number> {
  const b = shrine.board, out = new Map<number, number>();
  b.tiles.forEach((t, i) => {
    if (t !== Tile.Stair && t !== Tile.Floor) return;
    const h = slopeAt(shrine.teams, (i % b.width) - b.center.x, Math.floor(i / b.width) - b.center.y);
    if (h > 0.02) out.set(i, h * high);
  });
  return out;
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
    this.buildSlopes(dirs, tex);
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
    const blend = (x: number, y: number) => {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      return 0.5 - ((on(i, j) * (1 - u) + on(i + 1, j) * u) * (1 - v) + (on(i, j + 1) * (1 - u) + on(i + 1, j + 1) * u) * v);
    };
    // Where a slope comes up, the lip runs dead straight across the head of it, so the two meet along one line,
    // and eases back into its own shape on either side.
    const teams = this.shrine.teams, heads = ledges(teams).map((a) => [Math.cos(a), Math.sin(a)] as const);
    const field = (x: number, y: number) =>
      heads.reduce((f, [cos, sin]) => {
        const past = x * cos + y * sin - ledgeEdge(teams), side = Math.abs(y * cos - x * sin);
        if (past < -4 || past > 2) return f;
        const w = 1 - ease((side - 2.7) / 2);
        return f * (1 - w) + Math.min(0.5, Math.max(-0.5, -0.45 - past)) * w;
      }, blend(x, y));
    const top = plain(ROCK, { map: tex("textures/crystal-spire-shelf.webp", 0.13) });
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
        if (at(Math.round(q.x + x * 0.6), Math.round(q.y + z * 0.6)) !== Tile.Floor || slopeAt(this.shrine.teams, q.x + x * 0.4, q.y + z * 0.4) > 0.05) return;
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

  /** The slopes up to the ledges: the same rock as the ledge, level with it before they meet. */
  private buildSlopes(dirs: number[], tex: LoadTexture) {
    const teams = this.shrine.teams, edge = ledgeEdge(teams), N = 40;
    const pos: number[] = [], uv: number[] = [], ix: number[] = [];
    for (const a of dirs) {
      const first = pos.length / 3;
      for (let j = 0; j <= N; j++)
        for (let i = 0; i <= N; i++) {
          const out = edge - 3.8 + (i / N) * 4.3, side = (j / N - 0.5) * 6.4;
          const x = out * Math.cos(a) - side * Math.sin(a), z = out * Math.sin(a) + side * Math.cos(a), h = slopeAt(teams, x, z);
          // Rough rock at the sides, smooth underfoot. It starts just under the floor, and laps a hair over the ledge so no seam shows.
          const rough = (cloudy(x * 1.7, z * 1.7) - 0.5) * 0.22 * ease((Math.abs(side) - 1) / 1) * Math.min(1, h * 4) * (out > edge - 0.8 ? 0 : 1);
          pos.push(x, h * this.high + rough - (h < 0.03 ? 0.03 : h > 0.98 ? -0.012 : 0.004), z);
          uv.push(x, z);
          if (i < N && j < N) {
            const k = first + j * (N + 1) + i;
            ix.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
          }
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, plain(ROCK, { map: tex("textures/crystal-spire-shelf.webp", 0.13) }));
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
