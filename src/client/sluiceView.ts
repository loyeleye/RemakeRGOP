// Draws the sluice gates (Cascade Falls): the channel beds, the water that runs down one of each pair, the wave
// at its front, and at each end the footbridge with its gold wheel, the two sluice doors and the ruined mill.
// All of it is made here in code, standing in until the map has models of its own.

import * as THREE from "three";
import { Board, Tile, type Pt } from "../engine/board.js";
import { sluiceLayout, sluiceTile, sluiceWet, type SluiceLayout, type SluicePlan } from "../engine/sluice.js";

const VS = `
varying vec2 vUv;
varying vec2 vAt;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vAt = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FS = `
varying vec2 vUv;
varying vec2 vAt;
uniform sampler2D uMap; // r: how much of a channel is here, g: steps from the gate / 32
uniform float uTime, uFront, uOpen;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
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
  vec3 sea = mix(vec3(0.10, 0.44, 0.66), vec3(0.30, 0.70, 0.86), run);
  sea = mix(sea, vec3(0.93, 0.98, 1.0), smoothstep(0.66, 0.9, run * 0.6 + fine * 0.45) * 0.75);
  sea = mix(sea, vec3(0.93, 0.98, 1.0), (1.0 - smoothstep(0.5, 0.66, m.r + ragged)) * 0.6);
  if (uOpen > 0.5) sea = mix(sea, vec3(1.0), (1.0 - smoothstep(0.2, 2.2, d)) * 0.9);
  gl_FragColor = vec4(mix(col, sea, wet), cover);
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

/**
 * The board as it is drawn: the channels cut down to low ground and the river open under the footbridges. The mills,
 * the stairs and the boulders on high ground are taken off it, as this view draws its own.
 */
export function sluiceDrawBoard(b: Board, plan: SluicePlan): Board {
  const tiles = b.tiles.slice(), W = b.width, lay = sluiceLayout(b, plan);
  for (const i of lay.tiles.keys()) tiles[i] = Tile.Floor;
  for (const p of lay.wheels) for (const dx of [-1, 0, 1]) tiles[p.y * W + p.x + dx] = Tile.Water;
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
  gold: THREE.MeshStandardMaterial;
  crest: THREE.InstancedMesh;
  spin: number;
}

export class SluiceView {
  readonly group = new THREE.Group();
  /** Ground heights that differ from the rules' tiles, by tile index: the beds, and the footbridges' decks. */
  readonly heights = new Map<number, number>();
  private lay: SluiceLayout;
  private ends: End[] = [];

  constructor(private b: Board, private plan: SluicePlan, private high: number) {
    this.lay = sluiceLayout(b, plan);
    for (const i of this.lay.tiles.keys()) this.heights.set(i, 0.04);
    this.lay.wheels.forEach((p, end) => {
      for (const dx of [-1, 0, 1]) this.heights.set(p.y * b.width + p.x + dx, high + 0.1);
      this.ends.push(this.makeEnd(p, end));
    });
    this.addMills();
    this.addFolds();
    this.addSteps();
  }

  private x(x: number) {
    return x - this.b.width / 2 + 0.5;
  }
  private z(y: number) {
    return y - this.b.height / 2 + 0.5;
  }

  private box(into: THREE.Object3D, size: [number, number, number], mat: THREE.Material, x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    into.add(m);
    return m;
  }

  /** A spoked wheel, facing along z. */
  private spoked(r: number, mat: THREE.Material, paddles: boolean) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.1, 8, 28), mat));
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(r * 0.1, r * 2, r * 0.1), mat);
      s.rotation.z = (i / 4) * Math.PI;
      g.add(s);
    }
    for (let i = 0; paddles && i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, p = new THREE.Mesh(new THREE.BoxGeometry(r * 0.36, r * 0.07, r * 0.55), mat);
      p.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      p.rotation.z = a;
      g.add(p);
    }
    g.traverse((o) => (o.castShadow = true));
    return g;
  }

  private channelMap(end: number, side: number) {
    const { width: W, height: H } = this.b, data = new Uint8Array(W * H * 4), from = new Float32Array(W * H).fill(-1);
    for (const t of this.lay.tiles.values()) if (t.end === end && t.side === side) (data[(H - 1 - Math.floor(t.i / W)) * W * 4 + (t.i % W) * 4] = 255), (from[t.i] = t.from);
    // Carry each step count out past the banks, so the blend at the edges doesn't pull it down to 0.
    for (let k = 0; k < 2; k++) {
      const was = from.slice();
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          if (was[y * W + x]! >= 0) continue;
          let sum = 0, n = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (was[(y + dy) * W + x + dx]! >= 0) (sum += was[(y + dy) * W + x + dx]!), n++;
          if (n) from[y * W + x] = sum / n;
        }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) (data[((H - 1 - y) * W + x) * 4 + 1] = Math.max(0, from[y * W + x]!) * (255 / 32)), (data[((H - 1 - y) * W + x) * 4 + 3] = 255);
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  private makeEnd(at: Pt, end: number): End {
    const { width: W, height: H } = this.b, out = end ? 1 : -1;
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
    const plank = new THREE.MeshStandardMaterial({ color: "#a8743f", roughness: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: "#6d4526", roughness: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: "#ffc93c", roughness: 0.35, metalness: 0.4, emissive: "#ff9d00", emissiveIntensity: 0.5 });
    const cx = this.x(at.x), cz = this.z(at.y), y = this.high;
    for (let k = -2; k <= 2; k += 0.5) this.box(this.group, [0.46, 0.1, 1.1], plank, cx + k, y + 0.05, cz);
    // The wheel stands on the far side of the deck, clear of whoever runs over it.
    const rail = cz + out * 0.62;
    for (const px of [-2, -1, 1, 2]) this.box(this.group, [0.14, 1, 0.14], wood, cx + px, y + 0.4, rail);
    for (const s of [-1.5, 1.5]) this.box(this.group, [1.1, 0.1, 0.1], wood, cx + s, y + 0.8, rail);
    const wheel = this.spoked(0.72, gold, false);
    wheel.position.set(cx, y + 0.95, rail);
    this.group.add(wheel);
    // A gold plate marks the tile that turns it.
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24), gold);
    plate.position.set(cx, y + 0.12, cz);
    this.group.add(plate);
    const doors = [0, 1].map((side) => {
      const head = [...this.lay.tiles.values()].filter((t) => t.end === end && t.side === side && t.from <= 1);
      const mx = head.reduce((s, t) => s + (t.i % W), 0) / head.length, my = head.reduce((s, t) => s + Math.floor(t.i / W), 0) / head.length;
      const g = new THREE.Group();
      const wide = Math.max(...head.map((t) => Math.floor(t.i / W))) - Math.min(...head.map((t) => Math.floor(t.i / W))) + 1;
      this.box(g, [0.22, 0.95, wide + 0.1], wood, 0, 0.48, 0);
      for (const s of [-0.3, 0.3]) this.box(g, [0.3, 0.12, wide + 0.1], plank, 0, 0.48 + s, 0);
      // A round begins with the water in channel 0, so its door is down.
      g.position.set(this.x(mx), side ? 0 : -1.3, this.z(my));
      this.group.add(g);
      return g;
    });
    const crest = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: "#f4fbff", emissive: "#bfe6ff", emissiveIntensity: 0.4, roughness: 0.6 }), 24);
    crest.frustumCulled = false;
    crest.count = 0;
    this.group.add(crest);
    return { mats, doors, wheel, gold, crest, spin: 0 };
  }

  /** Flights of steps, two tiles deep, down off the high ground toward the middle; and its boulders. */
  private addSteps() {
    const W = this.b.width, stone = new THREE.MeshStandardMaterial({ color: "#c9bd9f", roughness: 0.95 });
    const rock = new THREE.MeshStandardMaterial({ color: "#8f8a82", roughness: 1, flatShading: true });
    this.b.tiles.forEach((t, i) => {
      const x = i % W, y = Math.floor(i / W), down = y < this.b.center.y ? 1 : -1;
      if (t === Tile.Rock && onHigh(this.b, i)) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), rock);
        m.position.set(this.x(x), this.high + 0.3, this.z(y));
        m.rotation.set(i, i * 2, 0);
        m.scale.y = 0.85;
        m.castShadow = m.receiveShadow = true;
        this.group.add(m);
      }
      if (t !== Tile.Stair || this.lay.tiles.has(i)) return;
      // The upper tile of the two has the other below it.
      const upper = this.b.tiles[i + down * W] === Tile.Stair && !this.lay.tiles.has(i + down * W);
      this.heights.set(i, this.high * (upper ? 0.75 : 0.25));
      for (let k = 0; k < 3; k++) {
        const h = (this.high * ((upper ? 6 : 3) - k)) / 6;
        this.box(this.group, [1.02, h, 0.34], stone, this.x(x), h / 2, this.z(y) + down * ((k - 1) / 3));
      }
    });
  }

  /** The meadows' stone folds: a stack of rounded stones on each wall tile that stands by itself. */
  private addFolds() {
    const W = this.b.width, stone = new THREE.MeshStandardMaterial({ color: "#a39c90", roughness: 1, flatShading: true });
    this.b.tiles.forEach((t, i) => {
      if (t !== Tile.Wall || this.b.tiles[i - 1] === Tile.Wall || this.b.tiles[i + 1] === Tile.Wall) return;
      // Broad at the foot, narrower as it goes up: [size, height of its middle].
      [[0.56, 0.3], [0.48, 0.8], [0.36, 1.22]].forEach(([r, y], k) => {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r!, 1), stone);
        m.position.set(this.x(i % W) + (k ? 0.05 * Math.sin(i + k) : 0), y!, this.z(Math.floor(i / W)) + (k ? 0.05 * Math.cos(i * 2 + k) : 0));
        m.rotation.y = i + k * 1.3;
        m.scale.y = 0.72;
        m.castShadow = m.receiveShadow = true;
        this.group.add(m);
      });
    });
  }

  /** A roofless square mill with a water wheel to each channel, on each pair of wall tiles. */
  private addMills() {
    const W = this.b.width, stone = new THREE.MeshStandardMaterial({ color: "#9b9186", roughness: 0.95, flatShading: true }), wood = new THREE.MeshStandardMaterial({ color: "#7a4f2c", roughness: 0.9 });
    this.b.tiles.forEach((t, i) => {
      if (t !== Tile.Wall || this.b.tiles[i + 1] !== Tile.Wall) return;
      const g = new THREE.Group();
      this.box(g, [2, 1.9, 0.28], stone, 0, 0.95, -0.55);
      this.box(g, [2, 1.3, 0.28], stone, 0, 0.65, 0.55);
      this.box(g, [0.28, 1.6, 1.3], stone, -0.86, 0.8, 0);
      this.box(g, [0.28, 1.1, 1.3], stone, 0.86, 0.55, 0);
      for (const s of [-1, 1]) {
        const w = this.spoked(0.85, wood, true);
        w.rotation.y = Math.PI / 2;
        w.position.set(s * 1.25, 0.6, 0);
        g.add(w);
      }
      g.position.set(this.x((i % W) + 0.5), this.high, this.z(Math.floor(i / W)));
      this.group.add(g);
    });
  }

  /** `sluice` is the snapshot's; `tick` runs smoothly between snapshots. */
  update(sluice: [number, number, number][] | undefined, tick: number, time: number, dt: number) {
    const o = new THREE.Object3D(), W = this.b.width;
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
  }
}
