// The island of a shrine whose sandbars flood (Gimmicks.sandbars): its sand, dunes and lagoon bed, the sea all round it
// that the tide comes from, the creeks that let the sea into the lagoon, the water that
// rises and falls over it, and the stepping stones that always stand clear of it. The rules only know dry and flooded; the
// slow rise in the last few ticks before a flood is drawn here, and it is a player's warning to get off.

import * as THREE from "three";
import { Mover, Tile, type Board } from "../engine/board.js";

/** Heights, in tiles, of the water at low tide and at high tide, and of the sandbars between them. */
const LOW = -0.46, HIGH = -0.05, BAR_MIDDLE = -0.33, BAR_EDGE = -0.24;
/** The bed of the creeks between lagoon and sea: just under high water. */
const CREEK = -0.12;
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
attribute float aSea;
varying float vBed;
varying float vSea;
varying vec2 vAt;
void main() {
  vBed = aBed;
  vSea = aSea;
  vAt = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FS = /* glsl */ `
varying float vBed;
varying float vSea;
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
  col = mix(col, vec3(0.01, 0.20, 0.40), smoothstep(0.8, 2.2, d));
  // Nets of light on the bottom, and glints on top.
  float net = abs(noise(vAt * 1.5 + uTime * 0.16) - noise(vAt * 1.5 - uTime * 0.13 + 9.0));
  col += vec3(0.10, 0.15, 0.13) * smoothstep(0.08, 0.0, net) * (1.0 - smoothstep(0.2, 0.8, d));
  col += vec3(0.5 - 0.28 * vSea) * smoothstep(0.80, 0.95, noise(vAt * vec2(1.3, 3.4) + vec2(uTime * 0.35, -uTime * 0.2)));
  // Ankle-deep water hardly tints the sand, so a creek anyone can wade never looks like a flooded sandbar.
  float a = mix(0.16, 0.92, smoothstep(0.05, 0.32, d));
  // A line of foam where it meets the ground.
  float foam = 1.0 - smoothstep(0.01, 0.05, d + (noise(vAt * 5.0 + uTime * 0.3) - 0.5) * 0.03);
  // On the open sea, long low waves run in and break over the shallows.
  float wave = sin(d * 7.0 + uTime * 0.9 + noise(vAt * 0.35) * 5.0);
  foam = max(foam, vSea * 0.7 * smoothstep(0.90, 1.0, wave) * smoothstep(1.0, 0.25, d) * smoothstep(0.25, 0.6, noise(vAt * 2.2 + uTime * 0.2)));
  col = mix(col * uLight, vec3(0.96, 0.99, 0.97), foam * 0.8);
  gl_FragColor = vec4(col, max(a, foam * 0.85));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Where the sea runs off the island's edge: thick at high tide, a few threads at low tide, gone to spray further down.
const FALL_VS = /* glsl */ `
attribute float aBed;
varying float vBed;
varying vec2 vUv;
void main() {
  vBed = aBed;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FALL_FS = /* glsl */ `
varying float vBed;
varying vec2 vUv;
uniform float uTime;
uniform float uLevel;
uniform vec3 uLight;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  float over = smoothstep(0.0, 0.3, uLevel - vBed);
  float streak = noise(vec2(vUv.x * 2.6, vUv.y * 0.5 - uTime * 1.6)) * 0.6 + noise(vec2(vUv.x * 7.0, vUv.y * 0.9 - uTime * 2.4)) * 0.4;
  float a = over * smoothstep(0.25, 0.7, streak + over * 0.3) * (1.0 - smoothstep(1.0, 11.0, vUv.y));
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.20, 0.62, 0.74), vec3(0.95, 0.99, 1.0), smoothstep(0.4, 0.8, streak)) * uLight, a * 0.85);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** One stepping stone, its flat top at 0 and its foot on the lagoon's bed: pale on top, dark and weedy where the tide wets it. */
function steppingStone(rnd: (n: number) => number): THREE.BufferGeometry {
  const SIDES = 11, pos: number[] = [], col: number[] = [], face: number[] = [];
  const rows: [number, number, string][] = [[0.36, 0, "#c4bfb4"], [0.45, -0.06, "#aaa498"], [0.5, -0.2, "#7f7a6c"], [0.53, -0.42, "#56604a"], [0.6, -1.3, "#38443c"]];
  const shape = Array.from({ length: SIDES }, (_, k) => 0.88 + rnd(k) * 0.16);
  pos.push(0, 0.015, 0);
  col.push(...new THREE.Color("#cbc6bb").toArray());
  for (const [r, y, tone] of rows)
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2, d = r * shape[k]!, x = Math.cos(a) * d, z = Math.sin(a) * d;
      pos.push(x, y, z);
      col.push(...new THREE.Color(tone).toArray());
    }
  for (let k = 0; k < SIDES; k++) {
    const next = (k + 1) % SIDES;
    face.push(0, 1 + next, 1 + k);
    for (let j = 0; j + 1 < rows.length; j++) {
      const a = 1 + j * SIDES + k, b = 1 + j * SIDES + next, c = a + SIDES, d = b + SIDES;
      face.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(face);
  g.computeVertexNormals();
  return g;
}

export interface Lagoon {
  group: THREE.Group;
  /** How high the sand stands on each walked tile, by tile index. */
  lie: Map<number, number>;
  /** The height of the ground at a spot in the world. */
  height(x: number, z: number): number;
  update(tick: number, time: number): void;
  /** The colour of the light on the water, which no lamp reaches: white by day. */
  light: THREE.Color;
}

/**
 * How far past the last walked tile the island's dunes run in direction `a`, in tiles, before the ground rolls over
 * its edge: broad headlands and narrow coves, so the island is a broken-off piece of coast and not a dish.
 */
export function duneWidth(a: number) {
  const w = 3.5 + 1.1 * Math.sin(a * 3 + 0.6) + 0.8 * Math.sin(a * 5 + 2.4) + 0.45 * Math.sin(a * 11 + 1.1) + 0.25 * Math.sin(a * 19);
  return Math.max(2, w);
}

/** How far past the dunes the sea lies on its shelf in direction `a`, in tiles, before it runs off the island's edge. */
export function seaWidth(a: number) {
  return 14 + 1.6 * Math.sin(a * 2 + 1.3) + 1.1 * Math.sin(a * 5 + 0.4) + 0.5 * Math.sin(a * 13 + 2);
}

/** How far the walked tiles reach from the middle in each direction, rounded off so the edge is a coast and not steps. */
export function tidalCoast(b: Board): (a: number) => number {
  const N = 180, raw: number[] = [];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    let r = 1;
    for (let d = 1; d < b.width; d += 0.2) {
      const x = Math.round(b.center.x + Math.cos(a) * d), y = Math.round(b.center.y + Math.sin(a) * d);
      if (x < 0 || y < 0 || x >= b.width || y >= b.height) break;
      if (b.tiles[y * b.width + x] !== Tile.Edge) r = d;
    }
    raw.push(r);
  }
  const at = (list: number[], k: number) => list[((k % N) + N) % N]!;
  const wide = raw.map((_, k) => Math.max(...Array.from({ length: 9 }, (_, j) => at(raw, k + j - 4))));
  const soft = raw.map((_, k) => Array.from({ length: 11 }, (_, j) => at(wide, k + j - 5)).reduce((p, q) => p + q, 0) / 11);
  return (a) => { const f = (a / (Math.PI * 2)) * N, k = Math.floor(f); return at(soft, k) * (1 - f + k) + at(soft, k + 1) * (f - k); };
}

/** How far the sea's shelf reaches from the middle in direction `a`: the island's edge. A side with no beach keeps the round of the others. */
export function tidalShelf(b: Board, coast: (a: number) => number): (a: number) => number {
  const open = opensToSea(b);
  let most = 0, any = false;
  for (let k = 0; k < 90; k++) {
    const a = (k / 90) * Math.PI * 2, d = b.width / 2;
    most = Math.max(most, coast(a));
    any ||= open(Math.round(b.center.x + Math.cos(a) * d), Math.round(b.center.y + Math.sin(a) * d));
  }
  return (a) => Math.max(coast(a), any ? most * 0.95 : 0) + duneWidth(a) + seaWidth(a);
}

/** Whether a spot off the board is open sea that the lagoon runs straight out into: going in to the middle from it, the first tile is water. */
function opensToSea(b: Board): (x: number, y: number) => boolean {
  const known = new Map<number, boolean>();
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < b.width && y < b.height ? b.tiles[y * b.width + x]! : Tile.Edge);
  return (x, y) => {
    if (at(x, y) !== Tile.Edge) return false;
    const key = (y + 200) * 1000 + x + 200;
    let open = known.get(key);
    if (open === undefined) {
      const dx = x - b.center.x, dy = y - b.center.y, far = Math.hypot(dx, dy);
      let t: Tile = Tile.Edge;
      for (let d = Math.min(far, b.width); d > 0 && t === Tile.Edge; d -= 0.5) t = at(Math.round(b.center.x + (dx / far) * d), Math.round(b.center.y + (dy / far) * d));
      known.set(key, (open = t === Tile.Water));
    }
    return open;
  };
}

const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};

export function makeLagoon(b: Board, tide: { low: number; high: number }, sand: THREE.Texture, coast: (a: number) => number): Lagoon {
  const W = b.width, H = b.height, group = new THREE.Group(), shelf = tidalShelf(b, coast);
  const tile = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? b.tiles[y * W + x]! : Tile.Edge);
  const flooded = (x: number, y: number) => { const t = tile(x, y); return t === Tile.Water || t === Tile.Sandbar; };
  // The stepping stones: dry ground in the rules with lagoon close on both sides of it. The lagoon runs on
  // between and under them, so they are drawn as stones standing in water and not as paving on a bank.
  // They run out from the islet north, east, south and west, to each side that has a way across.
  const stones = new Set<number>(), { x: cx, y: cy } = b.center;
  const crossed = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([i, j]) => {
    const mine: number[] = [];
    if (!b.passable({ x: cx + i! * 7, y: cy + j! * 7 }, Mover.Walker) || flooded(cx + i! * 7, cy + j! * 7)) return false;
    for (let out = 5; out < W / 2; out++)
      for (let q = -2; q <= 2; q++) {
        const x = cx + i! * out + j! * q, y = cy + j! * out + i! * q;
        const beside = (s: number) => [1, 2, 3].some((k) => flooded(x + j! * s * k, y + i! * s * k));
        if (tile(x, y) === Tile.Floor && beside(1) && beside(-1)) mine.push(y * W + x);
      }
    mine.forEach((k) => stones.add(k));
    return mine.length > 0;
  });
  const sea = opensToSea(b);
  const wet = (x: number, y: number) => flooded(x, y) || (tile(x, y) === Tile.Floor && stones.has(y * W + x)) || sea(x, y);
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
  const pool = (x: number, y: number) => wet(x, y) && tile(x, y) !== Tile.Sandbar;
  const bed = (x: number, y: number) => {
    const water = share(x, y, wet), solid = 1 - share(x, y, pool);
    const ripple = Math.sin(x * 2.1 + Math.sin(y * 1.3) * 1.4) * 0.015;
    // Steep off the beach, so the water's edge at low tide is where the walking stops; a gentle ramp on to a bar.
    const shore = -(water - 0.5) * 1.7;
    const ridge = BAR_EDGE + (BAR_MIDDLE - BAR_EDGE) * smooth((water - 0.5) * 2) - Math.max(0, 0.8 - solid) * 0.3 - Math.max(0, 0.5 - solid) * 1.8;
    return Math.min(0, Math.max(shore, ridge, -1.15) + ripple * smooth((water - 0.5) * 3));
  };
  // The lagoon's far shore in each direction: the beach climbs away from it into dunes.
  const RAYS = 120, far = Array.from({ length: RAYS }, (_, k) => {
    const a = (k / RAYS) * Math.PI * 2;
    let r = 0;
    // A pool further up the beach isn't the lagoon.
    for (let d = 3; d < coast(a) && (!r || d < r + 3); d += 0.25) if (wet(Math.round(b.center.x + Math.cos(a) * d), Math.round(b.center.y + Math.sin(a) * d))) r = d;
    return r;
  });
  // The sea's floor, `out` tiles past the dunes: a flat the tide uncovers, a drop, a shelf, and a ragged reef at the edge.
  const seabed = (out: number, x: number, z: number, left: number) => {
    const n = noise(x * 0.45 + 60, z * 0.45);
    const floor = -0.5 * smooth(out / 3.6) + (n - 0.5) * 0.14 * smooth(out) - 1.5 * smooth((out - 3) / 5);
    const reef = -0.85 + noise(x * 0.8, z * 0.8 + 90) * 0.75;
    return floor + (reef - floor) * smooth((2.6 - left) / 1.8);
  };
  // How much a spot lies in one of the creeks between lagoon and sea. They are ankle deep at high tide and damp at low
  // tide, and cross the beach clear of the wrecks; the rules know nothing of them, because anyone can walk through.
  // With two homes they run between them, and with more there is one beside each.
  const two = crossed.filter(Boolean).length === 2;
  const creek = (x: number, z: number) => {
    let most = 0;
    for (let k = 0; k < 4; k++) {
      // Turned so that this creek runs up the board.
      const up = [-z, x, z, -x][k]!, off = [x, z, -x, -z][k]!;
      if (up < 5.5 || crossed[k] === two) continue;
      most = Math.max(most, smooth((1.7 - Math.abs(off - 4 - 0.5 * Math.sin((up - 7) * 0.7))) / 1.1));
    }
    return most;
  };
  const height = (x: number, z: number) => {
    const h = land(x, z), k = h > CREEK ? creek(x, z) : 0;
    return h + (CREEK - h) * k;
  };
  const land = (x: number, z: number) => {
    const tx = x + W / 2 - 0.5, ty = z + H / 2 - 0.5, rad = Math.hypot(x, z), a = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
    const water = share(tx, ty, wet), edge = coast(a), rim = duneWidth(a), out = rad - edge - rim;
    const floor = out > 0 ? seabed(out, x, z, shelf(a) - rad) : 0;
    if (water > 0.5) {
      const deep = bed(tx, ty);
      // Out where the lagoon has become the sea, the sea's own floor takes over.
      return out > 0 ? Math.min(deep + (floor - deep) * smooth((rad - shelf(a) + 4) / 2), floor) : deep;
    }
    // The islet is a low swell with the fire on its flat top.
    const f = (a / (Math.PI * 2)) * RAYS, k = Math.floor(f) % RAYS, shore = far[k]! * (1 - f + Math.floor(f)) + far[(k + 1) % RAYS]! * (f - Math.floor(f));
    if (rad < shore) return 0.05 * smooth((0.5 - water) * 2) * smooth((rad - 3) / 0.6);
    const swell = noise(x * 0.33 + 5, z * 0.33 + 2) * 0.7 + noise(x * 0.8, z * 0.8) * 0.3;
    const beach = smooth((rad - shore - 0.4) / 3) * smooth((0.5 - water) * 3) * (0.06 + swell * 0.34);
    // Past the last tile the dunes stand up, then the ground rolls over the island's edge.
    const dune = smooth((rad - edge + 0.1) / 1.5) * (0.25 + noise(x * 0.42 + 20, z * 0.42) * 1.1);
    return (beach + dune) * (1 - smooth((out + 1.8) / 1.8)) + floor;
  };
  const lie = new Map<number, number>();
  b.tiles.forEach((t, i) => {
    if (t === Tile.Edge || t === Tile.Water || t === Tile.Brazier) return;
    lie.set(i, stones.has(i) ? 0.05 : height(wx(i % W), wz(Math.floor(i / W))));
  });

  // One mesh for the ground and one for the water, on the same rings about the fire, so the coast is a clean curve.
  const SEG = W > 45 ? 360 : 288, RINGS = W > 45 ? 160 : 132, pos: number[] = [], uv: number[] = [], col: number[] = [], beds: number[] = [], open: number[] = [], face: number[] = [], wetFace: number[] = [], ripple: number[] = [];
  const pale = new THREE.Color("#f6dda6"), crest = new THREE.Color("#fff0c6"), damp = new THREE.Color("#c39a62"), deep = new THREE.Color("#5f8a84"), c = new THREE.Color();
  for (let j = 0; j <= RINGS; j++)
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, d = (j / RINGS) * shelf(a), x = Math.cos(a) * d, z = Math.sin(a) * d, h = height(x, z);
      const water = share(x + W / 2 - 0.5, z + H / 2 - 0.5, wet);
      pos.push(x, h, z);
      uv.push(x, -z);
      beds.push(h);
      open.push(Math.max(smooth((d - coast(a) - duneWidth(a) + 1) / 2), share(x + W / 2 - 0.5, z + H / 2 - 0.5, sea)));
      // The wind smooths the beach; only the sandbars keep the ripples the tide leaves.
      ripple.push(0.1 + 0.9 * smooth((water - 0.35) / 0.3));
      // Damp sand below the beach, so a sandbar shows for what it is even when it is dry.
      c.copy(pale).lerp(crest, smooth(h / 0.9)).multiplyScalar(0.88 + noise(x * 0.7, z * 0.7 + 40) * 0.16);
      c.lerp(damp, Math.max(smooth((-h - 0.04) / 0.16), 0.55 * smooth((water - 0.12) / 0.38))).lerp(deep, smooth((-h - 0.45) / 0.5));
      col.push(c.r, c.g, c.b);
    }
  for (let j = 0; j < RINGS; j++)
    for (let i = 0; i < SEG; i++) {
      const p = j * SEG + i, q = j * SEG + ((i + 1) % SEG), r = p + SEG, s = q + SEG;
      face.push(p, q, r, q, s, r);
      if (Math.min(beds[p]!, beds[q]!, beds[r]!, beds[s]!) < 0) wetFace.push(p, q, r, q, s, r);
    }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  ground.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  ground.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  ground.setAttribute("aRipple", new THREE.Float32BufferAttribute(ripple, 1));
  ground.setIndex(face);
  ground.computeVertexNormals();
  const sandMat = new THREE.MeshStandardMaterial({ map: sand, vertexColors: true, roughness: 1 });
  sandMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aRipple;\nvarying float vRipple;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvRipple = aRipple;");
    // Where there are few ripples the texture gives way to its own average colour (its smallest mip).
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vRipple;").replace("#include <map_fragment>", "diffuseColor *= mix(texture2D(map, vMapUv, 12.0), texture2D(map, vMapUv), vRipple);");
  };
  const bottom = new THREE.Mesh(ground, sandMat);
  bottom.receiveShadow = true;
  group.add(bottom);
  const surface = new THREE.BufferGeometry();
  surface.setAttribute("position", new THREE.Float32BufferAttribute(pos.map((v, k) => (k % 3 === 1 ? 0 : v)), 3));
  surface.setAttribute("aBed", new THREE.Float32BufferAttribute(beds, 1));
  surface.setAttribute("aSea", new THREE.Float32BufferAttribute(open, 1));
  surface.setIndex(wetFace);
  const uniforms = { uTime: { value: 0 }, uLevel: { value: LOW }, uLight: { value: new THREE.Color(1, 1, 1) } };
  const water = new THREE.Mesh(surface, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms, transparent: true, depthWrite: false }));
  water.frustumCulled = false;
  group.add(water);

  // The falls: a curtain hung from the edge, moving with the water, showing wherever the water stands over the reef.
  const DROP = [0, 0.5, 2, 5, 11], fallPos: number[] = [], fallUv: number[] = [], lip: number[] = [], fallFace: number[] = [];
  for (let j = 0; j < DROP.length; j++)
    for (let i = 0; i <= SEG; i++) {
      const v = (RINGS * SEG + (i % SEG)) * 3, x = pos[v]!, z = pos[v + 2]!, r = 1 + (0.25 * Math.sqrt(DROP[j]!)) / Math.hypot(x, z);
      fallPos.push(x * r, -DROP[j]!, z * r);
      fallUv.push((i / SEG) * 200, DROP[j]!);
      lip.push(pos[v + 1]!);
      if (j && i) { const p = j * (SEG + 1) + i, q = p - SEG - 1; fallFace.push(q - 1, q, p - 1, q, p, p - 1); }
    }
  const curtain = new THREE.BufferGeometry();
  curtain.setAttribute("position", new THREE.Float32BufferAttribute(fallPos, 3));
  curtain.setAttribute("uv", new THREE.Float32BufferAttribute(fallUv, 2));
  curtain.setAttribute("aBed", new THREE.Float32BufferAttribute(lip, 1));
  curtain.setIndex(fallFace);
  const falls = new THREE.Mesh(curtain, new THREE.ShaderMaterial({ vertexShader: FALL_VS, fragmentShader: FALL_FS, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  falls.frustumCulled = false;
  // The water is one sheet, which sorts by its middle: drawn in turn, it painted over every flame, wisp and beam on its far
  // side. So it goes first of all that is see-through, and lights show over it wherever they are.
  water.renderOrder = falls.renderOrder = -1;
  water.add(falls);

  // Each stone is its own worn, rounded lump, one to a tile, in a few shapes and never quite square to its neighbours.
  const KINDS = 4, rnd = (n: number) => { const r = Math.sin(n * 91.7 + 3.1) * 43758.5453; return r - Math.floor(r); };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const at = [...stones];
  for (let kind = 0; kind < KINDS; kind++) {
    const mine = at.filter((i) => Math.floor(rnd(i) * KINDS) === kind);
    if (!mine.length) continue;
    const mesh = new THREE.InstancedMesh(steppingStone((n) => rnd(kind * 40 + n + 7)), mat, mine.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
    mine.forEach((i, n) => {
      const a = rnd(i + 0.3), c2 = rnd(i + 0.6), size = 0.93 + rnd(i + 0.9) * 0.12;
      m.compose(new THREE.Vector3(wx(i % W) + (a - 0.5) * 0.14, 0.02 + c2 * 0.05, wz(Math.floor(i / W)) + (c2 - 0.5) * 0.14), q.setFromAxisAngle(up, a * Math.PI * 2), new THREE.Vector3(size, 1, size));
      mesh.setMatrixAt(n, m);
      mesh.setColorAt(n, tint.setScalar(0.85 + a * 0.2));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  return {
    light: uniforms.uLight.value,
    group, lie, height,
    update(tick, time) {
      uniforms.uTime.value = time;
      uniforms.uLevel.value = water.position.y = waterLevel(tick, tide);
    },
  };
}
