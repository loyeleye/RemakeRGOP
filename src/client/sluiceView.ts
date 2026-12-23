// Draws the sluice gates (Cascade Falls): the channel beds, the water that runs down one of each pair, the wave
// at its front, and at each gate the footbridge with its gold wheel, the two sluice doors and the ruined mill, with
// river stones along the banks and rock faces round the high ground (models/cascade-falls).

import * as THREE from "three";
import { Board, Tile, type Pt } from "../engine/board.js";
import { contourLoops } from "./contour.js";
import { nearestGate, quarterTurn, sluiceLayout, sluiceTile, sluiceTurns, sluiceWet, type SluiceLayout, type SluicePlan } from "../engine/sluice.js";

const VS = `
varying vec2 vUv;
varying vec2 vAt;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vAt = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** The water's colours, shared by the channels and the pool they run into so that they read as one. */
const SEA = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 sea(float run, float fine) {
  vec3 col = mix(vec3(0.10, 0.44, 0.66), vec3(0.30, 0.70, 0.86), run);
  return mix(col, vec3(0.93, 0.98, 1.0), smoothstep(0.66, 0.9, run * 0.6 + fine * 0.45) * 0.75);
}`;

const FS = `
varying vec2 vUv;
varying vec2 vAt;
uniform sampler2D uMap; // r: how much of a channel is here, g: steps from the gate / 32, b: how much of the pool
uniform float uTime, uFront, uOpen;
${SEA}
void main() {
  vec4 m = texture2D(uMap, vUv);
  float ragged = (noise(vAt * 2.3) - 0.5) * 0.16;
  float cover = smoothstep(0.36, 0.5, m.r + ragged);
  if (cover < 0.02) discard;
  float along = m.g * 32.0;
  // The bed: damp sand and pebbles.
  float peb = noise(vAt * 7.0);
  vec3 col = mix(vec3(0.60, 0.47, 0.31), vec3(0.76, 0.63, 0.43), noise(vAt * 1.4));
  col = mix(col, vec3(0.52, 0.49, 0.45), smoothstep(0.62, 0.72, peb) * 0.8);
  col *= 0.75 + 0.25 * smoothstep(0.45, 0.8, m.r);
  // The water: streaks that run down the channel, white along the banks and at the front.
  float d = uFront - along + (noise(vAt * 1.7 + uTime) - 0.5) * 0.9;
  float wet = uOpen > 0.5 ? smoothstep(-0.2, 0.2, d) : 1.0 - smoothstep(-0.2, 0.2, d);
  float run = noise(vec2(along * 1.1 - uTime * 3.6, (vAt.x + vAt.y) * 2.4));
  float fine = noise(vec2(along * 2.6 - uTime * 6.0, (vAt.x - vAt.y) * 4.0));
  vec3 water = sea(run, fine);
  float into = smoothstep(0.2, 0.5, m.b);
  water = mix(water, vec3(0.93, 0.98, 1.0), (1.0 - smoothstep(0.5, 0.66, m.r + ragged)) * 0.6 * (1.0 - into));
  if (uOpen > 0.5) water = mix(water, vec3(1.0), (1.0 - smoothstep(0.2, 2.2, d)) * 0.9);
  // Running water pours on over the pool's edge and melts into it; a dry bed stops at the edge.
  cover *= mix(1.0, wet * (1.0 - smoothstep(0.6, 1.0, m.b + (run - 0.5) * 0.3)), into);
  gl_FragColor = vec4(mix(col, water, wet), cover);
  #include <colorspace_fragment>
}`;

/** The pool round the brazier: the channels' water, turning slowly round the fire, with foam along its shore. */
const POOL = `
varying vec2 vUv;
varying vec2 vAt;
uniform sampler2D uMap;
uniform float uTime;
${SEA}
void main() {
  float in_ = texture2D(uMap, vUv).b + (noise(vAt * 2.3) - 0.5) * 0.16;
  float cover = smoothstep(0.3, 0.44, in_);
  if (cover < 0.02) discard;
  // Carried round the fire: two copies of the streaks, each drifting along and fading out before it has gone far.
  vec2 way = normalize(vec2(-vAt.y, vAt.x) - vAt * 0.35);
  float t = uTime * 0.6, a = fract(t), b = fract(t + 0.5), k = abs(a * 2.0 - 1.0);
  vec2 p = vAt - way * a * 1.6, q = vAt - way * b * 1.6 + 17.0;
  float run = mix(noise(p * 1.7), noise(q * 1.7), k), fine = mix(noise(p * 3.6 + 5.0), noise(q * 3.6 + 5.0), k);
  vec3 col = sea(run, fine);
  col = mix(col, vec3(0.93, 0.98, 1.0), (1.0 - smoothstep(0.42, 0.6, in_)) * 0.6);
  gl_FragColor = vec4(col, cover);
  #include <colorspace_fragment>
}`;

/** Painted grass: soft patches between two greens, with blades and a few flowers. It repeats without a seam. */
export function meadow(dark: string, light: string, repeat: number): THREE.Texture {
  const S = 512, cv = document.createElement("canvas"), g = cv.getContext("2d")!;
  cv.width = cv.height = S;
  g.fillStyle = dark;
  g.fillRect(0, 0, S, S);
  let seed = 7;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const wrap = (x: number, y: number, r: number, draw: (x: number, y: number) => void) => {
    for (const ox of [0, x < r ? S : x > S - r ? -S : 0]) for (const oy of [0, y < r ? S : y > S - r ? -S : 0]) draw(x + ox, y + oy);
  };
  for (let k = 0; k < 70; k++) {
    const r = 30 + rand() * 60, col = rand() < 0.6 ? light : dark;
    wrap(rand() * S, rand() * S, r, (x, y) => {
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, col + "70");
      f.addColorStop(1, col + "00");
      g.fillStyle = f;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  g.lineWidth = 2;
  for (let k = 0; k < 2600; k++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * 1.4, l = 5 + rand() * 8;
    g.strokeStyle = (rand() < 0.5 ? light : dark) + "90";
    wrap(rand() * S, rand() * S, 14, (x, y) => (g.beginPath(), g.moveTo(x, y), g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l), g.stroke()));
  }
  for (let k = 0; k < 26; k++) {
    g.fillStyle = rand() < 0.6 ? "#fff6dc" : "#ffd75e";
    wrap(rand() * S, rand() * S, 4, (x, y) => (g.beginPath(), g.arc(x, y, 2.4, 0, 7), g.fill()));
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A boulder that stands on high ground, or in the open. */
const onHigh = (b: Board, i: number) => [1, -1, b.width, -b.width].some((d) => b.tiles[i + d] === Tile.High);

/** The pool's tiles, round the brazier. */
const pool = (b: Board) => b.tiles.flatMap((t, i) => (t === Tile.Water && Math.max(Math.abs((i % b.width) - b.center.x), Math.abs(Math.floor(i / b.width) - b.center.y)) <= 2 ? [i] : []));

/** The footbridges' tiles: each wheel's, and the one to either side of it across its river. */
const decks = (b: Board, plan: SluicePlan, lay: SluiceLayout) =>
  lay.wheels.flatMap((p, end) => [-1, 0, 1].map((k) => {
    const [dx, dy] = quarterTurn(k, 0, sluiceTurns(plan)[end]!);
    return (p.y + dy) * b.width + p.x + dx;
  }));

/**
 * The board as it is drawn: the channels cut down to low ground and the river open under the footbridges. The mills,
 * the stairs and the boulders on high ground are taken off it, as this view draws its own.
 */
export function sluiceDrawBoard(b: Board, plan: SluicePlan): Board {
  const tiles = b.tiles.slice(), W = b.width, lay = sluiceLayout(b, plan);
  for (const i of lay.tiles.keys()) tiles[i] = Tile.Floor;
  // The pool is drawn with the channels, so that their water runs into it.
  for (const i of pool(b)) tiles[i] = Tile.Floor;
  for (const i of decks(b, plan, lay)) tiles[i] = Tile.Water;
  b.tiles.forEach((t, i) => {
    if ((t === Tile.Wall || t === Tile.Rock) && onHigh(b, i)) tiles[i] = Tile.High;
    else if (t === Tile.Wall || (t === Tile.Stair && !lay.tiles.has(i))) tiles[i] = Tile.Floor;
  });
  return new Board(b.width, b.height, tiles);
}

const layouts = new WeakMap<Board, SluiceLayout>();
/** Each channel tile as it stands in this snapshot (for the small map). */
export function sluiceWater(b: Board, plan: SluicePlan, sluice: [number, number, number][], tick: number): Map<number, Tile> {
  let lay = layouts.get(b);
  if (!lay) layouts.set(b, (lay = sluiceLayout(b, plan)));
  const ends = sluice.map(([open, turned]) => ({ open, turned }));
  return new Map([...lay.tiles.values()].map((t) => [t.i, sluiceTile(sluiceWet(t, ends, tick, plan.wave))]));
}

interface End {
  mats: THREE.ShaderMaterial[];
  doors: THREE.Object3D[];
  wheel: THREE.Group;
  /** The plate that marks the tile, and the wheel's own material once its model is in. */
  gold: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial | null;
  crest: THREE.InstancedMesh;
  spin: number;
}

/** Loads a model by its path under models/ and hands over a copy. */
export type UseModel = (path: string, use: (o: THREE.Object3D) => void) => void;
/** How far the bridge model's planks stand above its foot. */
const PLANKS = 0.26;
/** How much brighter the models are drawn than they were painted: the pale ones less. */
const LIFT: Record<string, number> = { bankstones: 1.2, mill: 1.45 };
/** The gold wheel's tint, and its tint while it is locked. */
const GOLD = new THREE.Color(2.3, 2, 1.1), DULL = new THREE.Color(0.8, 0.76, 0.66);

/** How many samples to a tile the water's maps are drawn at. */
const FINE = 4;
/** How far inside the pool's shore a spot is, in tiles from the fire: a rough circle. */
const shore = (x: number, y: number) => {
  const a = Math.atan2(y, x);
  return 2.72 + 0.1 * Math.sin(3 * a + 1) + 0.08 * Math.sin(5 * a + 4) - Math.hypot(x, y);
};

/** A soft copy of a grid: each spot takes in its neighbours, `sigma` samples round. */
function blur(src: Float32Array, W: number, H: number, sigma: number): Float32Array {
  const R = Math.ceil(sigma * 2.5), w = Array.from({ length: 2 * R + 1 }, (_, k) => Math.exp(-((k - R) ** 2) / (2 * sigma * sigma))), all = w.reduce((a, b) => a + b);
  const pass = (from: Float32Array, dx: number, dy: number) => {
    const to = new Float32Array(from.length);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let sum = 0;
        for (let k = -R; k <= R; k++) {
          const u = x + dx * k, v = y + dy * k;
          if (u >= 0 && v >= 0 && u < W && v < H) sum += from[v * W + u]! * w[k + R]!;
        }
        to[y * W + x] = sum / all;
      }
    return to;
  };
  return pass(pass(src, 1, 0), 0, 1);
}

export class SluiceView {
  readonly group = new THREE.Group();
  /** Ground heights that differ from the rules' tiles, by tile index: the beds, and the footbridges' decks. */
  readonly heights = new Map<number, number>();
  private model: UseModel;
  private lay: SluiceLayout;
  /** How many quarters clockwise each end is turned from the north one. */
  private turns: number[];
  private ends: End[] = [];
  private poolMat!: THREE.ShaderMaterial;
  private spreads: Float32Array[] = [];
  /** The mills' water wheels: each turns while the channel on its side runs. */
  private mills: { wheel: THREE.Object3D; end: number; side: number }[] = [];

  /** Dust kicked up by whoever is sliding down a bank: where each puff is, how it drifts and when it came. */
  private dust: { at: THREE.Vector3; way: THREE.Vector3; born: number }[] = [];
  private puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 1), new THREE.MeshStandardMaterial({ color: "#d8c8a4", roughness: 1, transparent: true, opacity: 0.6 }), 32);

  constructor(private b: Board, private plan: SluicePlan, private high: number, load: UseModel) {
    this.model = (path, use) =>
      load(path, (o) => {
        // The pieces are painted dark; under this shrine's sun they need lifting to read. (Copies share a material.)
        const [kit, name] = path.split("/");
        if (kit === "cascade-falls")
          o.traverse((c) => {
            const mat = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (!mat || mat.userData.lifted) return;
            mat.userData.lifted = true;
            mat.color.multiplyScalar(LIFT[name!] ?? 1.75);
          });
        use(o);
      });
    this.lay = sluiceLayout(b, plan);
    for (const i of this.lay.tiles.keys()) this.heights.set(i, 0.04);
    this.turns = sluiceTurns(plan);
    for (const i of decks(b, plan, this.lay)) this.heights.set(i, high + 0.1);
    this.lay.wheels.forEach((p, end) => this.ends.push(this.makeEnd(p, end)));
    this.addPool();
    this.addMills();
    this.addFolds();
    this.addBanks();
    this.addSteps();
    this.puffs.frustumCulled = false;
    this.puffs.count = 0;
    this.group.add(this.puffs);
  }

  /** Whether a move from one tile to another goes over a ledge and down into a channel bed. */
  drops(px: number, py: number, x: number, y: number) {
    return this.b.level({ x: px, y: py }) > 0 && this.lay.tiles.has(y * this.b.width + x);
  }

  /**
   * How high someone sliding down a bank is, given the plain slope's height there: out to the lip on the level, then
   * down the face of it. The plain slope would take them through the lip.
   */
  slideHeight(slope: number) {
    const bed = 0.04, k = Math.min(1, Math.max(0, (slope - bed) / (this.high - bed)) * 1.9);
    return bed + (this.high - bed) * k * k * (3 - 2 * k);
  }

  /** A puff of dust at a slider's heels. */
  scuff(x: number, y: number, z: number, time: number) {
    if (this.dust.length >= 32) this.dust.shift();
    this.dust.push({ at: new THREE.Vector3(x + (Math.random() - 0.5) * 0.5, y + 0.08, z + (Math.random() - 0.5) * 0.5), way: new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.7), born: time });
  }

  private x(x: number) {
    return x - this.b.width / 2 + 0.5;
  }
  private z(y: number) {
    return y - this.b.height / 2 + 0.5;
  }

  /** A tile's offset from the centre as it would be if its end stood at the north. */
  private north(x: number, y: number, end: number): [number, number] {
    const c = this.b.center;
    return quarterTurn(x - c.x, y - c.y, (4 - this.turns[end]!) % 4);
  }
  /** The turn about y that brings something made for the north end round to this one. */
  private facing(end: number) {
    return (-this.turns[end]! * Math.PI) / 2;
  }

  /** A model on its own at a spot, turned about y. */
  private place(name: string, x: number, y: number, z: number, turn = 0, then?: (o: THREE.Object3D) => void) {
    const at = new THREE.Group();
    at.position.set(x, y, z);
    at.rotation.y = turn;
    this.group.add(at);
    this.model(`cascade-falls/${name}`, (o) => {
      at.add(o);
      then?.(o);
    });
    return at;
  }

  /** The same model at many spots, drawn in one go. */
  private many(path: string, spots: THREE.Matrix4[]) {
    if (!spots.length) return;
    this.model(path, (o) => {
      o.updateMatrixWorld(true);
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh) return;
        const all = new THREE.InstancedMesh(m.geometry, m.material, spots.length);
        spots.forEach((at, i) => all.setMatrixAt(i, at.clone().multiply(m.matrixWorld)));
        all.castShadow = all.receiveShadow = true;
        all.frustumCulled = false;
        this.group.add(all);
      });
    });
  }

  /**
   * Spots `step` apart along the edge of the tiles that pass `inside`, facing out of them and `out` past the edge.
   * `keep` gets the tile just outside. `field` draws the edge itself: below 0 inside, above 0 outside.
   */
  private along(inside: (i: number) => boolean, step: number, out: number, y: number, size: THREE.Vector3, keep: (x: number, y: number) => boolean, field?: (x: number, y: number) => number): THREE.Matrix4[] {
    const { width: W, height: H } = this.b, spots: THREE.Matrix4[] = [], up = new THREE.Vector3(0, 1, 0);
    const on = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H && inside(y * W + x) ? 1 : 0);
    const f = field ?? ((x: number, y: number) => {
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      return 0.5 - ((on(x0, y0) * (1 - fx) + on(x0 + 1, y0) * fx) * (1 - fy) + (on(x0, y0 + 1) * (1 - fx) + on(x0 + 1, y0 + 1) * fx) * fy);
    });
    for (const loop of contourLoops(f, -1, -1, W, H, 0.25)) {
      let gone = step / 2;
      loop.forEach((p, k) => {
        const q = loop[(k + 1) % loop.length]!;
        gone += Math.hypot(q.x - p.x, q.y - p.y);
        if (gone < step) return;
        // The way out, taken over a stretch of the edge so that a piece doesn't follow every little corner.
        const a = loop[(k + loop.length - 4) % loop.length]!, c = loop[(k + 4) % loop.length]!, l = Math.hypot(c.x - a.x, c.y - a.y) || 1;
        let nx = (c.y - a.y) / l, ny = -(c.x - a.x) / l;
        if (f(p.x + nx * 0.4, p.y + ny * 0.4) < f(p.x - nx * 0.4, p.y - ny * 0.4)) (nx = -nx), (ny = -ny);
        if (!keep(Math.round(p.x + nx * 0.6), Math.round(p.y + ny * 0.6))) return;
        gone = 0;
        spots.push(new THREE.Matrix4().compose(new THREE.Vector3(this.x(p.x) + nx * out, y, this.z(p.y) + ny * out), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(nx, ny)), size));
      });
    }
    return spots;
  }

  /** Rock faces round the high ground and along the edge of the low, and river stones along the channels where they cross the low. */
  private addBanks() {
    const { b, high } = this, W = b.width;
    const tile = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= b.height ? Tile.Edge : b.tiles[y * W + x]!);
    const steps = (x: number, y: number) => tile(x, y) === Tile.Stair && !this.lay.tiles.has(y * W + x);
    // None at a bridge, nor behind it where the river comes in.
    const bridge = (x: number, y: number) => this.turns.some((_, end) => {
      const [u, v] = this.north(x, y, end);
      return Math.abs(u - this.plan.wheel[0]) <= 3 && v <= this.plan.wheel[1] + 1;
    });
    const raised = (i: number) => b.tiles[i] === Tile.High || ((b.tiles[i] === Tile.Wall || b.tiles[i] === Tile.Rock) && onHigh(b, i));
    this.many("cascade-falls/cliff", this.along(raised, 1.35, -0.16, 0, new THREE.Vector3(1, (high - 0.05) / 0.78, 1), (x, y) => tile(x, y) !== Tile.Edge && ![x - 1, x, x + 1].some((n) => steps(n, y)) && !steps(x, y - 1) && !steps(x, y + 1) && !bridge(x, y)));
    // Where low ground runs out at the foot of the mountains, a line of rock marks the limit of play.
    this.many("cascade-falls/cliff", this.along((i) => b.tiles[i] === Tile.Edge, 1.3, -0.1, -0.05, new THREE.Vector3(1, 1.15, 1.1), (x, y) => tile(x, y) === Tile.Floor || (tile(x, y) === Tile.Rock && !onHigh(b, y * W + x))));
    const c = b.center;
    // The stones keep to the banks as the water is drawn, smoothed toward the fire.
    const NX = W * FINE, grids = this.turns.flatMap((_, end) => [this.spread(end, 0), this.spread(end, 1)]);
    const bank = (x: number, y: number) => {
      const i = Math.round((x + 0.5) * FINE - 0.5), j = Math.round((y + 0.5) * FINE - 0.5);
      return 0.45 - (i < 0 || j < 0 || i >= NX || j >= b.height * FINE ? 0 : Math.max(...grids.map((g) => g[j * NX + i]!)));
    };
    this.many("cascade-falls/bankstones", this.along((i) => this.lay.tiles.has(i), 1.5, 0.1, -0.03, new THREE.Vector3(1, 0.8, 0.8), (x, y) => {
      const t = tile(x, y);
      return (t === Tile.Floor || t === Tile.Rock) && !raised(y * W + x) && Math.hypot(x - c.x, y - c.y) > 4;
    }, bank));
  }

  /**
   * How much of a channel is at each spot of a grid FINE to a tile, from 0 to 1 (its bank runs at a half). By the tiles
   * its banks would go in steps, so toward the fire they are smoothed, and they open out into the pool's round shore.
   */
  private spread(end: number, side: number): Float32Array {
    const key = end * 2 + side, had = this.spreads[key];
    if (had) return had;
    const { width: W, height: H, center: c } = this.b, NX = W * FINE, NY = H * FINE;
    const mine = new Uint8Array(W * H), mouths: [number, number][] = [];
    for (const t of this.lay.tiles.values()) {
      if (t.end !== end || t.side !== side) continue;
      mine[t.i] = 1;
      if (t.left === 0) mouths.push([(t.i % W) - c.x, Math.floor(t.i / W) - c.y]);
    }
    const on = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? mine[y * W + x]! : 0);
    const plain = new Float32Array(NX * NY), joined = new Float32Array(NX * NY), out = new Float32Array(NX * NY);
    const at = (i: number) => (i + 0.5) / FINE - 0.5;
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const x = at(i), y = at(j), k = j * NX + i, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
        plain[k] = (on(x0, y0) * (1 - fx) + on(x0 + 1, y0) * fx) * (1 - fy) + (on(x0, y0 + 1) * (1 - fx) + on(x0 + 1, y0 + 1) * fx) * fy;
        joined[k] = on(Math.round(x), Math.round(y)) || shore(x - c.x, y - c.y) > 0 ? 1 : 0;
      }
    const soft = blur(joined, NX, NY, 0.75 * FINE), step = THREE.MathUtils.smoothstep;
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const x = at(i) - c.x, y = at(j) - c.y, k = j * NX + i, r = Math.hypot(x, y);
        // Round the pool, only the stretch by this channel's own mouth is its business.
        const near = Math.min(...mouths.map(([u, v]) => Math.hypot(x - u, y - v)));
        const by = r > 3.6 ? 1 : 1 - step(near, 1.6, 2.6);
        out[k] = THREE.MathUtils.lerp(soft[k]! * by, plain[k]!, step(r, 6, 8.5));
      }
    return (this.spreads[key] = out);
  }

  private channelMap(end: number, side: number) {
    const { width: W, height: H, center: c } = this.b, NX = W * FINE, NY = H * FINE, data = new Uint8Array(NX * NY * 4);
    let from = new Float32Array(W * H).fill(-1);
    for (const t of this.lay.tiles.values()) if (t.end === end && t.side === side) from[t.i] = t.from;
    // Carry the step count out past the banks and on into the pool, a step for each tile nearer the fire.
    for (let k = 0; k < 4; k++) {
      const was = from.slice();
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          if (was[y * W + x]! >= 0) continue;
          let sum = 0, n = 0;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const v = was[(y + dy) * W + x + dx]!;
              if (v < 0) continue;
              const far = Math.hypot(x - c.x, y - c.y), other = Math.hypot(x + dx - c.x, y + dy - c.y);
              (sum += v + (far < 4 ? other - far : 0)), n++;
            }
          if (n) from[y * W + x] = sum / n;
        }
    }
    const step = (x: number, y: number) => Math.max(0, from[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]!);
    const much = this.spread(end, side);
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const x = (i + 0.5) / FINE - 0.5, y = (j + 0.5) / FINE - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, o = ((NY - 1 - j) * NX + i) * 4;
        data[o] = much[j * NX + i]! * 255;
        data[o + 1] = ((step(x0, y0) * (1 - fx) + step(x0 + 1, y0) * fx) * (1 - fy) + (step(x0, y0 + 1) * (1 - fx) + step(x0 + 1, y0 + 1) * fx) * fy) * (255 / 32);
        data[o + 2] = Math.min(1, Math.max(0, 0.5 + shore(x - c.x, y - c.y) * 0.7)) * 255;
        data[o + 3] = 255;
      }
    const tex = new THREE.DataTexture(data, NX, NY, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  private addPool() {
    const { width: W, height: H } = this.b;
    this.poolMat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: POOL, uniforms: { uMap: this.ends[0]!.mats[0]!.uniforms.uMap!, uTime: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H, Math.ceil(W / 8), Math.ceil(H / 8)).rotateX(-Math.PI / 2), this.poolMat);
    m.position.y = 0.035;
    // Under the channels, which run out over it.
    m.renderOrder = -1;
    this.group.add(m);
  }

  private makeEnd(at: Pt, end: number): End {
    const { width: W, height: H } = this.b, face = this.facing(end);
    const mats = [0, 1].map((side) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: FS,
        uniforms: { uMap: { value: this.channelMap(end, side) }, uTime: { value: 0 }, uFront: { value: 99 }, uOpen: { value: side ? 0 : 1 } },
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -8,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H, Math.ceil(W / 8), Math.ceil(H / 8)).rotateX(-Math.PI / 2), mat);
      m.position.y = 0.035;
      this.group.add(m);
      return mat;
    });
    const gold = new THREE.MeshStandardMaterial({ color: "#ffc93c", roughness: 0.35, metalness: 0.4, emissive: "#ff9d00", emissiveIntensity: 0.5 });
    const cx = this.x(at.x), cz = this.z(at.y), y = this.high;
    // The bridge's rail, and the wheel on it, are on the far side of the deck, clear of whoever runs over it.
    this.place("bridge", cx, y + 0.1 - PLANKS, cz, face);
    const wheel = new THREE.Group(), [ox, oz] = quarterTurn(0, -0.66, this.turns[end]!);
    wheel.position.set(cx + ox, y + 0.95, cz + oz);
    wheel.rotation.y = face;
    this.group.add(wheel);
    // A gold plate marks the tile that turns it.
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24), gold);
    plate.position.set(cx, y + 0.17, cz);
    this.group.add(plate);
    const doors = [0, 1].map((side) => {
      const head = [...this.lay.tiles.values()].filter((t) => t.end === end && t.side === side && t.from <= 1);
      const mx = head.reduce((s, t) => s + (t.i % W), 0) / head.length, my = head.reduce((s, t) => s + Math.floor(t.i / W), 0) / head.length;
      const rows = head.map((t) => this.north(t.i % W, Math.floor(t.i / W), end)[1]), wide = Math.max(...rows) - Math.min(...rows) + 1;
      // A door hangs across its channel's mouth.
      const g = this.place("door", this.x(mx), 0, this.z(my), face + Math.PI / 2, (o) => o.scale.multiply(new THREE.Vector3(wide + 0.1, 1, 1)));
      // A round begins with the water in channel 0, so its door is down.
      g.position.y = side ? 0 : -1.3;
      return g;
    });
    const crest = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: "#f4fbff", emissive: "#bfe6ff", emissiveIntensity: 0.4, roughness: 0.6 }), 24);
    crest.frustumCulled = false;
    crest.count = 0;
    this.group.add(crest);
    const done: End = { mats, doors, wheel, gold, brass: null, crest, spin: 0 };
    this.model("cascade-falls/sluicewheel", (o) => {
      o.position.y = -0.8;
      wheel.add(o);
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh) return;
        const own = (m.material as THREE.MeshStandardMaterial).clone();
        own.emissive.set("#ff9d00");
        own.emissiveMap = own.map;
        m.material = done.brass = own;
      });
    });
    return done;
  }

  /** Flights of steps, two tiles by two, down off the high ground; and its boulders. */
  private addSteps() {
    const { b, high } = this, W = b.width, flight = (i: number) => b.tiles[i] === Tile.Stair && !this.lay.tiles.has(i), rocks: THREE.Matrix4[] = [];
    // Every flight's blocks, drawn in one go for each of the two stones.
    const treads: THREE.Matrix4[] = [], kerbs: THREE.Matrix4[] = [];
    const raised = (i: number) => b.tiles[i] === Tile.High || b.tiles[i] === Tile.Rock;
    b.tiles.forEach((t, i) => {
      const x = i % W, y = Math.floor(i / W);
      if (t === Tile.Rock && onHigh(b, i))
        rocks.push(new THREE.Matrix4().compose(new THREE.Vector3(this.x(x), high, this.z(y)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i), new THREE.Vector3(1, 1, 1)));
      if (!flight(i)) return;
      // A flight goes down from the high ground behind it to the grass in front: quarters clockwise from one that goes down to the south.
      const q = [0, 1, 2, 3].find((n) => {
        const [dx, dy] = quarterTurn(0, 1, n), [sx, sy] = quarterTurn(1, 0, n), d = dy * W + dx, s = sy * W + sx;
        const upper = [i, i + s].every((k) => flight(k) && flight(k + d) && raised(k - d));
        return upper && [i + d + d, i + s + d + d].every((k) => b.tiles[k] === Tile.Floor);
      });
      if (q === undefined) return;
      const [dx, dy] = quarterTurn(0, 1, q), [sx, sy] = quarterTurn(1, 0, q);
      for (const k of [0, 1]) (this.heights.set(i + k * (sy * W + sx), high * 0.75), this.heights.set(i + k * (sy * W + sx) + dy * W + dx, high * 0.25));
      const run = new THREE.Matrix4().makeRotationY((-q * Math.PI) / 2).setPosition(this.x(x + sx / 2), 0, this.z(y + sy / 2));
      const box = (size: [number, number, number], of: THREE.Matrix4[], bx: number, by: number, bz: number) => of.push(run.clone().multiply(new THREE.Matrix4().makeScale(...size).setPosition(bx, by, bz)));
      // Six treads across both tiles between two kerbs. The top one is level with the high ground and runs in under its lip.
      for (let k = 0; k < 6; k++) {
        const h = (high * (6 - k)) / 6, back = k ? 0 : 0.35, z = -0.5 + (k + 0.5) / 3;
        box([1.76, h, 1 / 3 + back], treads, 0, h / 2, z - back / 2);
        // A worn front edge, so the treads read from uphill too.
        box([1.76, 0.02, 0.07], kerbs, 0, h + 0.005, z + 1 / 6 - 0.035);
        for (const side of [-1, 1]) box([0.2, h + (k ? 0.07 : 0.03), 1 / 3], kerbs, side * 0.97, (h + (k ? 0.07 : 0.03)) / 2, z);
      }
    });
    for (const [spots, color] of [[treads, "#c9bd9f"], [kerbs, "#a59c8e"]] as const) {
      const all = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }), spots.length);
      spots.forEach((at, i) => all.setMatrixAt(i, at));
      all.castShadow = all.receiveShadow = true;
      all.frustumCulled = false;
      this.group.add(all);
    }
    this.model("boulder", (o) => {
      // The boulder's own size, brought to about a tile across with its foot on the ground.
      const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), k = 1.05 / Math.max(size.x, size.z), mid = box.getCenter(new THREE.Vector3());
      for (const at of rocks) {
        const r = o.clone(), g = new THREE.Group();
        r.scale.multiplyScalar(k);
        r.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z)).multiplyScalar(k);
        g.add(r);
        g.applyMatrix4(at);
        this.group.add(g);
      }
    });
  }

  /** The meadows' stone folds: a block of rock on each wall tile that stands by itself. */
  private addFolds() {
    const W = this.b.width, spots: THREE.Matrix4[] = [];
    this.b.tiles.forEach((t, i) => {
      if (t !== Tile.Wall || [1, -1, W, -W].some((d) => this.b.tiles[i + d] === Tile.Wall)) return;
      spots.push(new THREE.Matrix4().compose(new THREE.Vector3(this.x(i % W), 0, this.z(Math.floor(i / W))), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i % 5) * 0.12 - 0.24), new THREE.Vector3(0.58, 1.7, 1.55)));
    });
    this.many("cascade-falls/cliff", spots);
  }

  /** A ruined mill on each pair of wall tiles, its door toward the fire, with a water wheel to each channel. */
  private addMills() {
    const W = this.b.width;
    this.b.tiles.forEach((t, i) => {
      const next = [1, W].find((d) => this.b.tiles[i + d] === Tile.Wall);
      if (t !== Tile.Wall || !next) return;
      const tx = (i % W) + (next === 1 ? 0.5 : 0), ty = Math.floor(i / W) + (next === 1 ? 0 : 0.5), x = this.x(tx), z = this.z(ty);
      const end = nearestGate(this.b, this.plan, { x: tx, y: ty });
      const [mid] = this.north(tx, ty, end), face = this.facing(end);
      this.place("mill", x, this.high, z, face);
      for (const s of [-1, 1]) {
        const wheel = new THREE.Group(), [dx, dz] = quarterTurn(s * 1.25, 0, this.turns[end]!);
        wheel.position.set(x + dx, this.high + 0.7, z + dz);
        wheel.rotation.y = face + Math.PI / 2;
        this.group.add(wheel);
        this.model("cascade-falls/waterwheel", (o) => {
          o.position.y = -0.9;
          wheel.add(o);
        });
        const mouth = [...this.lay.tiles.values()].find((c) => c.end === end && c.from > 2 && Math.sign(this.north(c.i % W, Math.floor(c.i / W), end)[0] - mid) === s);
        this.mills.push({ wheel, end, side: mouth?.side ?? 0 });
      }
    });
  }

  /** `sluice` is the snapshot's; `tick` runs smoothly between snapshots. */
  update(sluice: [number, number, number][] | undefined, tick: number, time: number, dt: number) {
    const o = new THREE.Object3D(), W = this.b.width;
    this.dust = this.dust.filter((d) => time - d.born < 0.6 && time >= d.born);
    this.dust.forEach((d, i) => {
      const age = (time - d.born) / 0.6;
      o.position.copy(d.at).addScaledVector(d.way, age * 0.6);
      o.scale.setScalar((0.5 + age) * Math.min(1, (1 - age) * 2.5));
      o.updateMatrix();
      this.puffs.setMatrixAt(i, o.matrix);
    });
    this.puffs.count = this.dust.length;
    this.puffs.instanceMatrix.needsUpdate = true;
    o.scale.setScalar(1);
    this.poolMat.uniforms.uTime!.value = time;
    this.ends.forEach((e, end) => {
      const [open, turned, wait] = sluice?.[end] ?? [0, -999, 0];
      const front = Math.min(99, Math.max(0, (tick - turned) * this.plan.wave));
      e.mats.forEach((m, side) => {
        m.uniforms.uTime!.value = time;
        m.uniforms.uFront!.value = front;
        m.uniforms.uOpen!.value = open === side ? 1 : 0;
      });
      e.doors.forEach((d, side) => (d.position.y += ((open === side ? -1.3 : 0) - d.position.y) * Math.min(1, dt * 7)));
      // The wheel whirls while the water changes over, dull until it will turn again.
      e.spin = wait > 0 ? 7 : e.spin * Math.max(0, 1 - dt * 4);
      e.wheel.rotation.z += e.spin * dt * (open ? 1 : -1);
      e.gold.emissiveIntensity = wait > 0 ? 0 : 0.45 + 0.25 * Math.sin(time * 3);
      e.gold.color.set(wait > 0 ? "#8d7a4a" : "#ffc93c");
      if (e.brass) {
        e.brass.emissiveIntensity = e.gold.emissiveIntensity;
        e.brass.color.copy(wait > 0 ? DULL : GOLD);
      }
      // Foam tumbling at the head of the wave.
      let n = 0;
      if (front <= this.lay.length + 1)
        for (const t of this.lay.tiles.values()) {
          if (t.end !== end || t.side !== open || Math.abs(t.from - front) > 1.1 || n >= 24) continue;
          const wob = Math.sin(time * 14 + t.i * 1.7);
          o.position.set(this.x(t.i % W) + wob * 0.12, 0.25 + 0.12 * wob, this.z(Math.floor(t.i / W)));
          o.scale.setScalar(1.1 - 0.3 * Math.abs(t.from - front) + 0.12 * wob);
          o.updateMatrix();
          e.crest.setMatrixAt(n++, o.matrix);
        }
      e.crest.count = n;
      e.crest.instanceMatrix.needsUpdate = true;
    });
    for (const m of this.mills) if ((sluice?.[m.end]?.[0] ?? 0) === m.side) m.wheel.rotation.z += dt * 1.6;
  }
}
