// The mountains Cascade Falls lies at the foot of: one landform all the way round the board, with a waterfall above each
// river's gate and the stream that feeds it coming down from the snow. The camera looks north, so the south side stays
// low enough to see over, and its river comes down a run of rapids instead of a sheer fall, whose face would point away.

import * as THREE from "three";
import { Tile, type Board } from "../engine/board.js";
import { quarterTurn, sluiceTurns, type SluicePlan } from "../engine/sluice.js";
import { makeCloud, noise3 } from "./islands.js";
import { meadow } from "./sluiceView.js";

/** How far the land runs past the board, in tiles. */
export const VALLEY_REACH = 34;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** One river outside the board, in its own frame: `u` across it, `r` outward from the centre. */
interface Stream {
  turn: number;
  /** Where it reaches the board, where its fall stands, and how high it falls. */
  mouth: number;
  foot: number;
  drop: number;
  rapids: boolean;
}

const RAPID = 3; // tiles from one step of the rapids to the next
/** How long the stream above a fall is, and where its middle wanders to. */
const RUN = 17;
const bend = (s: Stream, r: number) => Math.sin((r - s.foot) * 0.32) * 2.2 * smooth(2, 9, r - s.foot);
/** The water's height outside the board. */
function level(s: Stream, r: number) {
  const t = r - s.foot;
  if (t <= 0) return 0.05;
  if (!s.rapids) return s.drop * smooth(0, 0.7, t) + Math.max(0, t - 0.7) * 0.22;
  const n = Math.min(t / RAPID, s.drop / 1.3), k = Math.floor(n);
  return 0.05 + 1.3 * (k + smooth(0, 0.35, n - k)) + t * 0.05;
}
const halfWidth = (s: Stream, r: number) => (r < s.mouth ? 1.5 : r < s.foot ? 1.5 + 1.7 * Math.sin(((r - s.mouth) / (s.foot - s.mouth)) * Math.PI * 0.75) : 1.6 * (1 - 0.8 * smooth(RUN * 0.45, RUN, r - s.foot)));

const VS = `
attribute float aFoam;
varying vec2 vUv;
varying float vFoam;
void main() { vUv = uv; vFoam = aFoam; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = `
varying vec2 vUv; // x: across, -1 to 1; y: tiles down from the spring
varying float vFoam;
uniform float uTime;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float speed = mix(3.0, 8.0, vFoam);
  float run = noise(vec2(vUv.x * 5.0, vUv.y * 0.8 - uTime * speed * 0.8));
  float fine = noise(vec2(vUv.x * 11.0, vUv.y * 1.5 - uTime * speed * 1.5));
  vec3 col = mix(vec3(0.10, 0.44, 0.66), vec3(0.30, 0.70, 0.86), run);
  float white = smoothstep(0.62 - 0.45 * vFoam, 0.95 - 0.35 * vFoam, run * 0.55 + fine * 0.5);
  white = max(white, smoothstep(0.72, 0.98, abs(vUv.x) + (fine - 0.5) * 0.3) * 0.7);
  gl_FragColor = vec4(mix(col, vec3(0.94, 0.985, 1.0), white), 1.0);
  #include <colorspace_fragment>
}`;

export function makeValley(b: Board, plan: SluicePlan, time: { value: number }, low: boolean): THREE.Group {
  const g = new THREE.Group(), W = b.width, H = b.height, M = VALLEY_REACH, c = b.center;
  const streams = sluiceTurns(plan).map((turn): Stream => {
    let r = -plan.wheel[1];
    for (; ; r++) {
      const [dx, dy] = quarterTurn(0, -r - 1, turn), x = c.x + dx, y = c.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= H || b.tiles[y * W + x] !== Tile.Water) break;
    }
    const rapids = turn === 2;
    return { turn, mouth: r + 0.5, foot: r + 4, drop: rapids ? 6 : turn === 0 ? 11 : 9, rapids };
  });

  // How far each tile outside the board is from the nearest of its ground.
  const FW = W + 2 * M, FH = H + 2 * M, dist = new Float32Array(FW * FH).fill(1e3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b.tiles[y * W + x] !== Tile.Edge) dist[(y + M) * FW + x + M] = 0;
  const pass = (from: number, to: number, by: number) => {
    for (let y = from; y !== to; y += by)
      for (let k = 0; k < FW; k++) {
        const x = by > 0 ? k : FW - 1 - k;
        for (const [dx, dy, l] of [[-by, 0, 1], [0, -by, 1], [-by, -by, 1.414], [by, -by, 1.414]] as const) {
          const px = x + dx, py = y + dy;
          if (px >= 0 && py >= 0 && px < FW && py < FH) dist[y * FW + x] = Math.min(dist[y * FW + x]!, dist[py * FW + px]! + l);
        }
      }
  };
  pass(0, FH, 1);
  pass(FH - 1, -1, -1);
  /** The same at any spot, by its offset from the centre in tiles. */
  const off = (x: number, z: number) => {
    const fx = Math.min(FW - 1.001, Math.max(0, x + c.x + M)), fy = Math.min(FH - 1.001, Math.max(0, z + c.y + M)), i = Math.floor(fx), j = Math.floor(fy);
    const at = (p: number, q: number) => dist[q * FW + p]!;
    return mix(mix(at(i, j), at(i + 1, j), fx - i), mix(at(i, j + 1), at(i + 1, j + 1), fx - i), fy - j);
  };

  const ground = (x: number, z: number) => {
    const d = off(x, z);
    if (d <= 0) return -0.25;
    const south = smooth(0.15, 0.75, z / (Math.hypot(x, z) || 1)), n = noise3(x * 0.13, 0.5, z * 0.13, 17), ridge = 1 - Math.abs(2 * noise3(x * 0.075, 3.5, z * 0.075, 5) - 1);
    const cap = mix(20, 7, south), steep = mix(0.85, 0.42, south);
    let h = mix(-0.25, 1.2, smooth(0, 1.6, d)) + cap * (1 - Math.exp((-steep * Math.max(0, d - 0.8) * (0.6 + 0.8 * n)) / cap));
    h += (ridge * ridge * mix(9, 2, south) + (noise3(x * 0.45, 7.5, z * 0.45, 9) - 0.5) * 2.2) * smooth(1.5, 11, d);
    for (const s of streams) {
      const [u, v] = quarterTurn(x, z, (4 - s.turn) % 4), r = -v;
      if (r < s.mouth - 0.5) continue;
      const a = Math.abs(u - bend(s, r)), w = halfWidth(s, r), y = level(s, r);
      const bank = mix(Math.max(h, y + 0.9 + n), h, smooth(4, 10, a));
      h = r > s.foot + RUN ? h : mix(y - 0.5, bank, smooth(w, w + 1.5, a));
    }
    // The far rim, where the bigger island ends.
    return h - Math.pow(Math.max(0, d - (M - 9)), 2) * 0.7;
  };

  // The land: close lines along the rivers, wider apart farther out.
  const lines = (half: number) => {
    const out: number[] = [];
    for (let p = 0; p <= half + M - 1; p += p < 7 ? 0.5 : p < half + 9 ? 1 : 2) out.push(p);
    return [...out.slice(1).reverse().map((p) => -p), ...out];
  };
  const xs = lines(W / 2), zs = lines(H / 2), NX = xs.length, spots = zs.flatMap((z) => xs.map((x) => new THREE.Vector3(x, ground(x, z), z)));
  const inside = spots.map((p) => off(p.x, p.z) <= 0);
  // The hills roll, so they share their corners' normals; bare rock keeps its facets.
  const rolled = spots.map((_, k) => {
    const i = k % NX, j = Math.floor(k / NX), w = spots[k - (i ? 1 : 0)]!, e = spots[k + (i < NX - 1 ? 1 : 0)]!, n = spots[k - (j ? NX : 0)]!, s = spots[k + (j < zs.length - 1 ? NX : 0)]!;
    return new THREE.Vector3(-(e.y - w.y) / (e.x - w.x), 1, -(s.y - n.y) / (s.z - n.z)).normalize();
  });
  const rock = [new THREE.Color("#94897a"), new THREE.Color("#c4b8a2")] as const, snow = new THREE.Color("#f3f7fc");
  // How bare each spot is, and its colour there: turf wears the board's own meadow, so its tint is close to white.
  const bare = spots.map((p, k) => {
    const broad = noise3(p.x * 0.16, p.y * 0.16, p.z * 0.16, 21);
    return Math.max(smooth(0.72, 0.5, rolled[k]!.y + (broad - 0.5) * 0.25), smooth(8, 13, p.y + broad * 5));
  });
  const tints = spots.map((p, k) => {
    const n = noise3(p.x * 0.5, p.y * 0.4, p.z * 0.5, 3), broad = noise3(p.x * 0.16, p.y * 0.16, p.z * 0.16, 21);
    const stone = new THREE.Color().lerpColors(rock[0], rock[1], n).lerp(snow, smooth(15, 18, p.y + broad * 5) * smooth(0.35, 0.6, rolled[k]!.y));
    return new THREE.Color().setScalar(0.86 + 0.2 * broad).lerp(stone, bare[k]!);
  });
  const pos: number[] = [], normal: number[] = [], col: number[] = [], uv: number[] = [], bares: number[] = [];
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), face = new THREE.Vector3();
  const tri = (ks: [number, number, number]) => {
    if (ks.every((k) => inside[k])) return;
    const [p0, p1, p2] = ks.map((k) => spots[k]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    face.crossVectors(e1.subVectors(p1, p0), e2.subVectors(p2, p0)).normalize();
    for (const k of ks) {
      const p = spots[k]!, v = e1.copy(rolled[k]!).lerp(face, 0.9 * bare[k]!).normalize(), t = tints[k]!;
      pos.push(p.x, p.y, p.z);
      normal.push(v.x, v.y, v.z);
      col.push(t.r, t.g, t.b);
      uv.push(p.x, -p.z);
      bares.push(bare[k]!);
    }
  };
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < NX - 1; i++) {
      const k = j * NX + i, a: [number, number, number][] = (i + j) % 2 ? [[k, k + NX, k + 1], [k + 1, k + NX, k + NX + 1]] : [[k, k + NX, k + NX + 1], [k, k + NX + 1, k + 1]];
      a.forEach(tri);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("bare", new THREE.Float32BufferAttribute(bares, 1));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: meadow("#5f9a3c", "#86b851", 1 / 6) });
  // The meadow fades out where the ground turns to rock.
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float bare;\nvarying float vBare;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBare = bare;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vBare;")
      .replace("#include <map_fragment>", "diffuseColor.rgb *= mix(texture2D(map, vMapUv).rgb, vec3(1.0), smoothstep(0.25, 0.75, vBare));");
  };
  const land = new THREE.Mesh(geo, mat);
  land.receiveShadow = true;
  g.add(land);

  for (const s of streams) g.add(stream(s, time, -plan.wheel[1] + 1));
  g.add(pines(ground, off, streams, W / 2, H / 2, low));
  return g;
}

/** A river from its spring to the footbridge, as one ribbon, with spray where it lands. */
function stream(s: Stream, time: { value: number }, bridge: number): THREE.Group {
  const g = new THREE.Group(), pos: number[] = [], uv: number[] = [], foam: number[] = [], idx: number[] = [], ACROSS = 6;
  g.rotation.y = (-s.turn * Math.PI) / 2;
  let run = 0, was: [number, number] | null = null, n = 0;
  for (let r = s.foot + RUN; r >= bridge; r -= r > s.foot + 1 || r < s.foot - 0.2 ? 0.25 : 0.05) {
    const y = level(s, r) + (r > s.foot ? 0.12 : 0.03), w = halfWidth(s, r) + 0.25 * smooth(s.mouth, s.mouth + 0.5, r), l: number = was ? Math.hypot(was[0] - r, was[1] - y) : 0;
    const fall = was ? (was[1] - y) / (l || 1) : 0, foot = s.foot - r;
    run += l;
    was = [r, y];
    for (let k = 0; k <= ACROSS; k++) {
      const u = (k / ACROSS) * 2 - 1;
      // A sheer fall bows out in the middle as it comes over the lip.
      pos.push(bend(s, r) + u * w, y, -r + (s.rapids ? 0 : smooth(0.2, 0.9, fall) * (1 - u * u) * 0.5));
      uv.push(u, run);
      foam.push(Math.max(smooth(0.25, 0.8, fall), foot > 0 ? 0.9 * (1 - smooth(0, 2.6, foot)) : 0));
      if (n && k) idx.push((n - 1) * (ACROSS + 1) + k - 1, n * (ACROSS + 1) + k - 1, n * (ACROSS + 1) + k, (n - 1) * (ACROSS + 1) + k - 1, n * (ACROSS + 1) + k, (n - 1) * (ACROSS + 1) + k);
    }
    n++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aFoam", new THREE.Float32BufferAttribute(foam, 1));
  geo.setIndex(idx);
  g.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uTime: time }, side: THREE.DoubleSide })));
  if (!s.rapids)
    for (const x of [-1.3, 1.3]) {
      const spray = makeCloud(3.6, "#ffffff", 0.32);
      spray.position.set(x, 0.9, -s.foot + 1);
      g.add(spray);
    }
  return g;
}

/** Pines over the lower slopes, thinner toward the rock, clear of the rivers. */
function pines(ground: (x: number, z: number) => number, off: (x: number, z: number) => number, streams: Stream[], hw: number, hh: number, low: boolean): THREE.Group {
  const g = new THREE.Group(), spots: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const rnd = (i: number, k: number) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let i = 0; i < 2600 && spots.length < (low ? 90 : 240); i++) {
    const x = (rnd(i, 1) * 2 - 1) * (hw + 22), z = (rnd(i, 2) * 2 - 1) * (hh + 22), d = off(x, z);
    if (d < 3.5 || d > 24 || noise3(x * 0.12, 1.5, z * 0.12, 31) < 0.42) continue;
    const y = ground(x, z);
    if (y > 11 || Math.abs(ground(x + 0.6, z) - y) > 0.8 || Math.abs(ground(x, z + 0.6) - y) > 0.8) continue;
    if (streams.some((s) => { const [u, v] = quarterTurn(x, z, (4 - s.turn) % 4); return -v > 0 && Math.abs(u - bend(s, -v)) < 3.4; })) continue;
    const size = 0.8 + rnd(i, 3) * 0.7;
    spots.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.15, z), q.setFromAxisAngle(up, rnd(i, 4) * 6), new THREE.Vector3(size, size * (0.9 + rnd(i, 5) * 0.4), size)));
  }
  const part = (geo: THREE.BufferGeometry, color: string, y: number) => {
    const im = new THREE.InstancedMesh(geo.translate(0, y, 0), new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }), spots.length);
    spots.forEach((m, i) => im.setMatrixAt(i, m));
    im.receiveShadow = true;
    im.frustumCulled = false;
    g.add(im);
  };
  part(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 5), "#6a4a3a", 0.35);
  part(new THREE.ConeGeometry(0.85, 1.5, 7), "#558f48", 1.2);
  part(new THREE.ConeGeometry(0.62, 1.3, 7), "#649f50", 2);
  part(new THREE.ConeGeometry(0.38, 1, 7), "#76b05a", 2.7);
  return g;
}
