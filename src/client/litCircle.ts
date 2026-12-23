// The lit circle (the new Misty Stones): the eight standing stones that light as wisps are banked, the
// golden ground of the rush, and the moor they stand on: its tors, boulders, heather and gorse, from the kit in
// models/misty-stones. Until a model is in (or if it can't be had), a plain shape drawn in code stands there.

import * as THREE from "three";
import type { GameSnapshot } from "../engine/game.js";
import { LIT_STONES, type Shrine } from "../engine/maps.js";
import { Tile } from "../engine/board.js";

const GOLD = "#ffc46a";

const hash = (x: number, y: number, k: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A rough block: a box whose corners are pushed about and whose top is drawn in. */
function roughBlock(w: number, h: number, d: number, taper: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 3, 5, 3);
  const p = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = y / h + 0.5;
    // The same corner is several vertices, one a face: the push depends only on where it is.
    const n = (k: number) => hash(Math.round(x * 50) + seed * 7, Math.round(y * 50) + Math.round(z * 50) * 3, k) - 0.5;
    const s = 1 - (1 - taper) * up * up;
    // Edges are worn round.
    const worn = 1 - 0.13 * Math.min(1, (Math.abs(x / w) * 2) ** 4 * (Math.abs(z / d) * 2) ** 4);
    p.setXYZ(i, x * s * worn + n(1) * w * 0.09, y + n(2) * h * 0.035 + (up > 0.9 ? x * 0.22 * (seed % 2 ? 1 : -1) : 0), z * s * worn + n(3) * d * 0.09);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A stand-in tor (or, low, a boulder) on one tile: weathered slabs, one on another. */
export function makeTor(height: number, seed: number): THREE.Object3D {
  const g = new THREE.Group();
  let y = 0;
  // A boulder is one or two slabs; a tor is three.
  const slabs = height < 1 ? 2 : 3;
  for (let k = 0; k < slabs; k++) {
    const h = height * (slabs === 2 ? 0.55 : 0.34 - k * 0.03), w = 1.25 - k * 0.2 + hash(seed, k, 1) * 0.15;
    const m = new THREE.Mesh(roughBlock(w, h, w * (0.85 + hash(seed, k, 2) * 0.2), 0.94, seed * 3 + k), new THREE.MeshStandardMaterial({ color: new THREE.Color("#93959c").offsetHSL(0, 0, (hash(seed, k, 3) - 0.5) * 0.08), roughness: 1, flatShading: true }));
    m.position.set((hash(seed, k, 4) - 0.5) * 0.25, y + h / 2 - 0.04, (hash(seed, k, 5) - 0.5) * 0.25);
    m.rotation.y = hash(seed, k, 6) * 0.9 - 0.45;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    y += h * 0.93;
  }
  return g;
}

/** Loads a kit model and hands over a copy (view3d's withModel). */
export type LoadModel = (path: string, use: (o: THREE.Object3D) => void) => void;

/** Fits a model to a width across the ground (and to `tall`, if given) or to a height, stands it on the floor over its own middle, and turns it. */
function fit(o: THREE.Object3D, by: { width?: [number, number]; height?: number; tall?: number }, yaw: number): THREE.Group {
  const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const inner = new THREE.Group(), g = new THREE.Group();
  const s = by.height ? by.height / size.y : Math.min(by.width![0], by.width![1]) / Math.min(size.x, size.z);
  o.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z));
  o.traverse((n) => {
    // The models' own paint is dark for a grey day: lift it to pale granite.
    const mat = (n as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (mat && !mat.userData.lifted) (mat.color.multiplyScalar(1.7), (mat.userData.lifted = true));
  });
  inner.add(o);
  // A patch of tiles longer one way than the other stretches the model a little to match.
  if (by.width) inner.scale.set(by.width[0] / size.x, by.tall ? by.tall / size.y : Math.min(2.5 / size.y, (s + Math.max(by.width[0] / size.x, by.width[1] / size.z)) / 2), by.width[1] / size.z);
  else inner.scale.setScalar(s);
  g.add(inner);
  g.rotation.y = yaw;
  return g;
}

/** Every patch of touching wall tiles: its tiles, as [x, y]. */
function patches(shrine: Shrine): [number, number][][] {
  const b = shrine.board, W = b.width, seen = new Set<number>(), out: [number, number][][] = [];
  b.tiles.forEach((t, i) => {
    if (t !== Tile.Wall || seen.has(i)) return;
    const q = [i];
    seen.add(i);
    for (let k = 0; k < q.length; k++)
      for (const n of [q[k]! - 1, q[k]! + 1, q[k]! - W, q[k]! + W])
        if (b.tiles[n] === Tile.Wall && !seen.has(n)) (seen.add(n), q.push(n));
    out.push(q.map((n) => [n % W, Math.floor(n / W)]));
  });
  return out;
}

/** The tors and boulders. */
function makeRocks(shrine: Shrine, toX: (x: number) => number, toZ: (y: number) => number, load: LoadModel): THREE.Group {
  const g = new THREE.Group(), b = shrine.board, c = b.center;
  const stand = (x: number, y: number, standIn: THREE.Object3D, path: string, use: (o: THREE.Object3D) => THREE.Object3D) => {
    const slot = new THREE.Group();
    slot.position.set(toX(x), 0, toZ(y));
    slot.add(standIn);
    g.add(slot);
    load(path, (o) => (slot.clear(), slot.add(use(o))));
  };
  for (const p of patches(shrine)) {
    const xs = p.map((t) => t[0]), ys = p.map((t) => t[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 1, d = Math.max(...ys) - Math.min(...ys) + 1, full = p.length === w * d;
    // A patch with a corner missing draws in toward its tiles, so no rock lies where you can walk.
    const pull = full ? 0 : 0.6, tight = full ? 1.06 : 0.94;
    const mean = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;
    const x = (Math.max(...xs) + Math.min(...xs)) / 2, y = (Math.max(...ys) + Math.min(...ys)) / 2;
    const slabs = new THREE.Group();
    const px = x + (mean(xs) - x) * pull, py = y + (mean(ys) - y) * pull;
    p.forEach(([tx, ty]) => {
      const t = makeTor(1.96, tx * 31 + ty);
      t.position.set(tx - px, 0, ty - py);
      slabs.add(t);
    });
    // The far one of a pair is the near one turned half round, as the board is.
    const half = x > c.x ? Math.PI : 0, long = Math.max(w, d) > Math.min(w, d);
    // A stack on a tile of its own stands as tall as the rest: a low one would pass for a boulder, which staffs reach over.
    const tall = p.length === 1 ? 2 : undefined;
    stand(px, py, slabs, `misty-stones/${long ? "tor-a" : "tor-b"}`, (o) => (d > w ? fit(o, { width: [d * tight, w * tight] }, half + Math.PI / 2) : fit(o, { width: [w * tight, d * tight], tall }, half)));
  }
  b.tiles.forEach((t, i) => {
    const x = i % b.width, y = Math.floor(i / b.width);
    if (t !== Tile.Rock || LIT_STONES.some(([dx, dy]) => x - c.x === dx && y - c.y === dy)) return;
    const s = 1.02 + hash(x, y, 5) * 0.12;
    stand(x, y, makeTor(0.63, i), "misty-stones/rock", (o) => fit(o, { width: [s, s] }, hash(x, y, 6) * 6.28));
  });
  return g;
}

/** Heather and gorse scattered over the open floor, low enough never to hide a wisp or look like an obstacle. */
function makeHeather(shrine: Shrine, low: boolean, toX: (x: number) => number, toZ: (y: number) => number): THREE.Group {
  const b = shrine.board, W = b.width, c = b.center, g = new THREE.Group();
  const spots: [number, number, number][] = [];
  for (let i = 0; i < b.tiles.length; i++) {
    if (b.tiles[i] !== Tile.Floor) continue;
    const x = i % W, y = (i - x) / W, d = Math.hypot(x - c.x, y - c.y);
    // The ground inside the stones is worn bare, and the heather grows in drifts.
    if (d < 6.5) continue;
    const drift = 0.5 + 0.25 * Math.sin(x * 0.55 + y * 0.2 + 1) + 0.25 * Math.sin(y * 0.7 - x * 0.3);
    const n = Math.floor(drift * drift * (low ? 5 : 12) + hash(x, y, 9) * 0.9);
    for (let k = 0; k < n; k++) spots.push([x + hash(x, y, 20 + k) - 0.5, y + hash(x, y, 40 + k) - 0.5, hash(x, y, 60 + k)]);
  }
  // A sprig is a handful of little spikes fanning out of one root.
  const pos: number[] = [];
  for (let k = 0; k < 10; k++) {
    const cone = new THREE.ConeGeometry(0.035, 0.2 + hash(k, 1, 7) * 0.12, 3, 1, true).toNonIndexed();
    const a = k * 2.4, r = 0.03 + 0.012 * k;
    cone.translate(0, 0.1, 0).rotateX(0.25 + 0.05 * k).rotateY(a).translate(Math.sin(a) * r, 0, Math.cos(a) * r);
    pos.push(...(cone.getAttribute("position").array as Float32Array));
  }
  const tuft = new THREE.BufferGeometry();
  tuft.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  tuft.computeVertexNormals();
  const im = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, side: THREE.DoubleSide }), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  const shades = ["#8a5a94", "#9c6aa6", "#754c80", "#5f6b45", "#6d7a4c"];
  spots.forEach(([x, y, r], i) => {
    q.setFromEuler(new THREE.Euler(0, r * 6.28, 0));
    const s = 0.7 + r * 0.75;
    m.compose(new THREE.Vector3(toX(x), 0.01, toZ(y)), q, new THREE.Vector3(s * 1.2, s, s * 1.2));
    im.setMatrixAt(i, m);
    // One in twenty-five is gorse in flower.
    im.setColorAt(i, col.set(r > 0.96 ? "#d8b23c" : shades[Math.floor(r * 50) % shades.length]!));
  });
  im.receiveShadow = true;
  g.add(im);
  // Bushes stand among the sprigs: painted cards, shorter than a wisp floats. Each card
  // turns to face the view (the lobby's goes round the island) and leans back to meet it from above.
  const map = new THREE.TextureLoader().load("textures/misty-stones-plants.webp");
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 1 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
      transformed = right * position.x + vec3(0.0, position.y, 0.0) + cross(right, vec3(0.0, 1.0, 0.0)) * position.z;`);
  };
  const bushes = spots.filter(([x, y], i) => i % (low ? 7 : 3) === 0 && [-1, 0, 1].every((dx) => [-1, 0, 1].every((dy) => b.tiles[(Math.round(y) + dy) * W + Math.round(x) + dx] === Tile.Floor)));
  // The picture's left half is heather, its right half gorse.
  for (const [half, list] of [[0, bushes.filter((p) => p[2] <= 0.92)], [0.5, bushes.filter((p) => p[2] > 0.92)]] as const) {
    if (!list.length) continue;
    const verts: number[] = [], uv: number[] = [];
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      verts.push(u - 0.5, v * 0.8, v * -0.6);
      uv.push(half + u * 0.5, v);
    }
    const card = new THREE.BufferGeometry();
    card.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    card.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    // Lit as the ground is, though the card leans.
    card.setAttribute("normal", new THREE.Float32BufferAttribute(verts.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    const many = new THREE.InstancedMesh(card, mat, list.length);
    list.forEach(([x, y, r], k) => {
      const size = 0.6 + ((r * 37) % 1) * 0.3;
      m.compose(new THREE.Vector3(toX(x), -0.03, toZ(y)), q.setFromEuler(new THREE.Euler(0, ((r * 53) % 1) * 0.5 - 0.25, 0)), new THREE.Vector3(size, size, size));
      many.setMatrixAt(k, m);
    });
    many.receiveShadow = true;
    g.add(many);
  }
  return g;
}

interface Stone {
  mats: THREE.MeshStandardMaterial[];
  pool: THREE.Mesh;
  /** 0 dark to 1 lit, as drawn. */
  k: number;
  /** A flash as it lights, dying away. */
  flash: number;
}

const FLAT_VERT = "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

export class LitCircleView {
  readonly root = new THREE.Group();
  private stones: Stone[] = [];
  private ground: THREE.Mesh;
  private glow = 0;
  private seen = 0;

  constructor(shrine: Shrine, low: boolean, toX: (x: number) => number, toZ: (y: number) => number, load: LoadModel) {
    const c = shrine.board.center;
    LIT_STONES.forEach(([dx, dy], i) => {
      const h = 2.35 + hash(i, 3, 1) * 0.5;
      const mat = new THREE.MeshStandardMaterial({ color: "#a3a5ac", roughness: 0.95, flatShading: true, emissive: GOLD, emissiveIntensity: 0 });
      const m = new THREE.Mesh(roughBlock(0.86, h, 0.6, 0.66, i + 1), mat);
      // Broad side to the fire, each leaning a little its own way.
      m.position.set(toX(c.x + dx), h / 2 - 0.08, toZ(c.y + dy));
      m.rotation.set((hash(i, 1, 2) - 0.5) * 0.12, Math.atan2(dx, dy), (hash(i, 2, 2) - 0.5) * 0.12);
      m.castShadow = m.receiveShadow = true;
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(1.7, 40),
        new THREE.ShaderMaterial({
          uniforms: { uCol: { value: new THREE.Color(GOLD) }, uK: { value: 0 } },
          vertexShader: FLAT_VERT,
          fragmentShader: "uniform vec3 uCol; uniform float uK; varying vec2 vP; void main() { float d = 1.0 - length(vP) / 1.7; gl_FragColor = vec4(uCol, d * d * 0.75 * uK); }",
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(m.position.x, 0.06, m.position.z);
      pool.renderOrder = 5;
      this.root.add(m, pool);
      const stone: Stone = { mats: [mat], pool, k: 0, flash: 0 };
      this.stones.push(stone);
      load(`misty-stones/stone-${"abc"[i % 3]}`, (o) => {
        stone.mats = [];
        o.traverse((n) => {
          const part = n as THREE.Mesh;
          if (!part.isMesh) return;
          // Its own copy, so that each lights by itself; the light comes through the stone's own markings.
          const own = (part.material as THREE.MeshStandardMaterial).clone();
          own.emissive = new THREE.Color(GOLD);
          own.emissiveMap = own.map;
          own.emissiveIntensity = 0;
          part.material = own;
          stone.mats.push(own);
        });
        const s = fit(o, { height: h * 1.05 }, Math.atan2(dx, dy));
        s.position.set(m.position.x, -0.04, m.position.z);
        this.root.remove(m);
        this.root.add(s);
      });
    });
    // The rush: the ground the wisps come in on glows gold as far out as they appear, and fades over its last ticks.
    const R = shrine.gimmicks.circle!.band[1] + 0.5;
    this.ground = new THREE.Mesh(
      new THREE.CircleGeometry(R, 96),
      new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color(GOLD) }, uK: { value: 0 }, uTime: { value: 0 }, uEdge: { value: R } },
        vertexShader: FLAT_VERT,
        fragmentShader: `uniform vec3 uCol; uniform float uK; uniform float uTime; uniform float uEdge; varying vec2 vP;
          void main() {
            float d = length(vP);
            float rim = exp(-pow((d - uEdge + 0.4) / 0.28, 2.0));
            float wave = 0.5 + 0.5 * sin(d * 1.6 + uTime * 5.0);
            float a = (0.10 + 0.08 * wave) * smoothstep(uEdge, uEdge - 1.0, d) + rim * 0.55;
            gl_FragColor = vec4(uCol, a * uK);
          }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(toX(c.x), 0.05, toZ(c.y));
    this.ground.renderOrder = 4;
    this.ground.visible = false;
    this.root.add(this.ground, makeHeather(shrine, low, toX, toZ), makeRocks(shrine, toX, toZ, load));
  }

  update(circle: NonNullable<GameSnapshot["circle"]>, rushOf: number, t: number, time: number, dt: number) {
    const ease = Math.min(1, dt * 7);
    if (circle.lit < this.seen) this.seen = circle.lit;
    this.stones.forEach((s, i) => {
      const on = i < circle.lit;
      if (on && i >= this.seen) s.flash = 1;
      s.flash = Math.max(0, s.flash - dt * 1.4);
      s.k += ((on ? 1 : 0) - s.k) * ease;
      const beat = circle.rush ? 0.25 * Math.sin(time * 7 + i * 0.8) : 0;
      for (const mat of s.mats) mat.emissiveIntensity = (s.k * (0.55 + beat) + s.flash * 1.5) * (mat.map ? 1.7 : 1);
      (s.pool.material as THREE.ShaderMaterial).uniforms.uK!.value = s.k * (0.8 + beat) + s.flash;
    });
    this.seen = circle.lit;
    const left = circle.rush - t;
    this.glow += ((circle.rush ? Math.min(1, 0.35 + Math.max(0, left) / (rushOf * 0.4)) : 0) - this.glow) * ease;
    this.ground.visible = this.glow > 0.01;
    const u = (this.ground.material as THREE.ShaderMaterial).uniforms;
    u.uK!.value = this.glow;
    u.uTime!.value = time;
  }
}
