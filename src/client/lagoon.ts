// The lagoon of a shrine whose sandbars flood (Gimmicks.sandbars): the ground under the water, the water that
// rises and falls over it, and the causeways that always stand clear. The rules only know dry and flooded; the
// slow rise in the last few ticks before a flood is drawn here, and it is a player's warning to get off.

import * as THREE from "three";
import { Tile, type Board } from "../engine/board.js";
import { contourLoops } from "./contour.js";

/** Heights, in tiles, of the water at low tide and at high tide, and of the sandbars between them. */
const LOW = -0.42, HIGH = -0.05, BAR_MIDDLE = -0.33, BAR_EDGE = -0.24;
/** The water comes up over this many ticks before the flood, and goes down over this many before the bars dry. */
const RISE = 3, FALL = 2;

const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** The height of the water, `tick` being the tick on screen with its fraction. */
export function waterLevel(tick: number, tide: { low: number; high: number }) {
  const period = tide.low + tide.high, at = ((tick % period) + period) % period;
  if (at < tide.low - RISE) {
    // Fresh from high tide the last of it drains off the bars, which are dry already.
    return LOW + (BAR_MIDDLE - 0.02 - LOW) * (1 - smooth(at / 2)) * (tick >= period ? 1 : 0);
  }
  if (at < tide.low) return LOW + (HIGH - LOW) * smooth((at - tide.low + RISE) / RISE) * 0.92;
  if (at < period - FALL) return LOW + (HIGH - LOW) * (0.92 + 0.08 * smooth(at - tide.low));
  return HIGH + (BAR_MIDDLE - 0.02 - HIGH) * smooth((at - period + FALL) / FALL);
}

const VS = /* glsl */ `
attribute float aBed;
varying float vBed;
varying vec2 vAt;
void main() {
  vBed = aBed;
  vAt = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FS = /* glsl */ `
varying float vBed;
varying vec2 vAt;
uniform float uTime;
uniform float uLevel;
uniform vec3 uLight;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  float lap = sin(uTime * 1.1 + noise(vAt * 0.6) * 6.0) * 0.018;
  float d = uLevel + lap - vBed;
  if (d < 0.0) discard;
  // Clear over the sand, then turquoise, then blue where it is deep.
  vec3 col = mix(vec3(0.12, 0.62, 0.66), vec3(0.02, 0.33, 0.50), smoothstep(0.10, 0.70, d));
  // Nets of light on the bottom, and glints on top.
  float net = abs(noise(vAt * 1.5 + uTime * 0.16) - noise(vAt * 1.5 - uTime * 0.13 + 9.0));
  col += vec3(0.10, 0.15, 0.13) * smoothstep(0.08, 0.0, net) * (1.0 - smoothstep(0.2, 0.8, d));
  col += vec3(0.5) * smoothstep(0.80, 0.95, noise(vAt * vec2(1.3, 3.4) + vec2(uTime * 0.35, -uTime * 0.2)));
  float a = mix(0.45, 0.92, smoothstep(0.0, 0.32, d));
  // A line of foam where it meets the ground.
  float foam = 1.0 - smoothstep(0.01, 0.05, d + (noise(vAt * 5.0 + uTime * 0.3) - 0.5) * 0.03);
  col = mix(col * uLight, vec3(0.96, 0.99, 0.97), foam * 0.8);
  gl_FragColor = vec4(col, max(a, foam * 0.85));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface Lagoon {
  group: THREE.Group;
  /** The lagoon's outline in world space: holes to cut in the floor that covers the rest of the island. */
  shores: { x: number; y: number }[][];
  /** How far below the floor each sandbar tile lies, by tile index. */
  sink: Map<number, number>;
  update(tick: number, time: number): void;
}

export function makeLagoon(b: Board, tide: { low: number; high: number }, sand: THREE.Texture, stone: THREE.Texture): Lagoon {
  const W = b.width, H = b.height, group = new THREE.Group();
  const tile = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? b.tiles[y * W + x]! : Tile.Edge);
  const wet = (x: number, y: number) => { const t = tile(x, y); return t === Tile.Water || t === Tile.Sandbar; };
  const wx = (x: number) => x - W / 2 + 0.5, wz = (y: number) => y - H / 2 + 0.5;
  // How much of the ground round a spot (in tiles) is of a kind, 0 to 1, blurred so that every shore is a curve.
  const share = (x: number, y: number, is: (x: number, y: number) => boolean) => {
    let sum = 0, all = 0;
    for (let j = Math.round(y) - 2; j <= Math.round(y) + 2; j++)
      for (let i = Math.round(x) - 2; i <= Math.round(x) + 2; i++) {
        const w = Math.exp(-((x - i) ** 2 + (y - j) ** 2) / 0.85);
        all += w;
        if (is(i, j)) sum += w;
      }
    return sum / all;
  };
  const shores = contourLoops((x, z) => 0.5 - share(x + W / 2 - 0.5, z + H / 2 - 0.5, wet), -W / 2, -H / 2, W / 2, H / 2, 0.5).filter((l) => l.length > 6);
  const pool = (x: number, y: number) => tile(x, y) === Tile.Water;
  const bed = (x: number, y: number) => {
    const water = share(x, y, wet), solid = 1 - share(x, y, pool);
    const ripple = Math.sin(x * 2.1 + Math.sin(y * 1.3) * 1.4) * 0.015;
    // Steep off the beach, so the water's edge at low tide is where the walking stops; a gentle ramp on to a bar.
    const shore = -(water - 0.5) * 1.7;
    const ridge = BAR_EDGE + (BAR_MIDDLE - BAR_EDGE) * smooth((water - 0.5) * 2) - Math.max(0, 0.8 - solid) * 0.3 - Math.max(0, 0.5 - solid) * 1.8;
    return Math.min(0, Math.max(shore, ridge, -1.15) + ripple * smooth((water - 0.5) * 3));
  };
  const sink = new Map<number, number>();
  b.tiles.forEach((t, i) => t === Tile.Sandbar && sink.set(i, bed(i % W, Math.floor(i / W))));

  // One mesh for the bottom and one for the water, on the same quarter-tile grid.
  const N = 4, id = new Map<number, number>(), pos: number[] = [], uv: number[] = [], col: number[] = [], beds: number[] = [], face: number[] = [];
  const pale = new THREE.Color("#fff3d6"), damp = new THREE.Color("#c39a62"), deep = new THREE.Color("#6d8f86"), c = new THREE.Color();
  const point = (i: number, j: number) => {
    const k = j * (W * N + 1) + i, have = id.get(k);
    if (have !== undefined) return have;
    const x = i / N - 0.5, y = j / N - 0.5, h = bed(x, y);
    id.set(k, beds.length);
    pos.push(wx(x), h, wz(y));
    uv.push(wx(x), -wz(y));
    beds.push(h);
    // Damp sand below the beach, so a sandbar shows for what it is even when it is dry.
    c.copy(pale).lerp(damp, smooth((-h - 0.04) / 0.16)).lerp(deep, smooth((-h - 0.45) / 0.5));
    col.push(c.r, c.g, c.b);
    return beds.length - 1;
  };
  for (let j = 0; j < H * N; j++)
    for (let i = 0; i < W * N; i++) {
      if (share((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5, wet) < 0.3) continue;
      const p = point(i, j), q = point(i + 1, j), r = point(i, j + 1), s = point(i + 1, j + 1);
      face.push(p, r, q, q, r, s);
    }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  ground.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  ground.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  ground.setIndex(face);
  ground.computeVertexNormals();
  const bottom = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ map: sand, vertexColors: true, roughness: 1 }));
  bottom.receiveShadow = true;
  group.add(bottom);
  const surface = new THREE.BufferGeometry();
  surface.setAttribute("position", new THREE.Float32BufferAttribute(pos.map((v, k) => (k % 3 === 1 ? 0 : v)), 3));
  surface.setAttribute("aBed", new THREE.Float32BufferAttribute(beds, 1));
  surface.setIndex(face);
  const uniforms = { uTime: { value: 0 }, uLevel: { value: LOW }, uLight: { value: new THREE.Color(1, 1, 1) } };
  const water = new THREE.Mesh(surface, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms, transparent: true, depthWrite: false }));
  water.frustumCulled = false;
  group.add(water);

  // The causeways: dry ground with lagoon close on both sides of it, laid with big worn steps.
  const slabs: [number, number][] = [];
  const near = (x: number, y: number, s: number) => [1, 2, 3].some((k) => wet(x, y + s * k));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tile(x, y) === Tile.Floor && Math.abs(x - b.center.x) > 4 && near(x, y, 1) && near(x, y, -1)) slabs.push([x, y]);
  if (slabs.length) {
    const block = new THREE.BoxGeometry(0.94, 1.3, 0.94), at = block.getAttribute("uv") as THREE.BufferAttribute;
    // One flagstone on each face: the texture is four across, laid six tiles wide.
    for (let k = 0; k < at.count; k++) at.setXY(k, at.getX(k) * 1.5, at.getY(k) * 1.5);
    const steps = new THREE.InstancedMesh(block, new THREE.MeshStandardMaterial({ map: stone, roughness: 0.9 }), slabs.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), tint = new THREE.Color();
    slabs.forEach(([x, y], n) => {
      const r = Math.sin(x * 12.9 + y * 78.2) * 43758.5, j = r - Math.floor(r);
      m.compose(new THREE.Vector3(wx(x), -0.6 + j * 0.03, wz(y)), q.setFromAxisAngle(up, (j - 0.5) * 0.09), one);
      steps.setMatrixAt(n, m);
      steps.setColorAt(n, tint.setScalar(0.82 + j * 0.2));
    });
    steps.castShadow = steps.receiveShadow = true;
    group.add(steps);
  }

  return {
    group, shores, sink,
    update(tick, time) {
      uniforms.uTime.value = time;
      uniforms.uLevel.value = water.position.y = waterLevel(tick, tide);
    },
  };
}
