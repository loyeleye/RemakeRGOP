// The broken star fort (the new Old Bastion): its paved yard, dry ditch and grassy banks, the pointed brick bastions over
// the clouds, the walls and arches, and the corners of the ring that sink into the ground when a slab is stepped on.
// Models come from models/old-bastion; until one is in (or if it can't be had) a plain shape stands there. Nothing here
// changes play.

import * as THREE from "three";
import { Tile, type Board } from "../engine/board.js";
import { plateArches, quarterOf } from "../engine/game.js";
import type { Shrine } from "../engine/maps.js";
import type { LoadModel } from "./litCircle.js";
import { asPlant } from "./seeThrough.js";

/** How high the bastions stand over the yard, and how deep the ditch lies below it. */
export const BASTION_Y = 1.5;
const DITCH = 0.75;
/** The ring round the fire, from the centre, and the first tile of it that sinks (tools/old-bastion-plan.py). */
const RING = 7, SINKS = 5;
const SUNK = 2.6, RISEN = 1.6;

const hash = (x: number, y: number, k = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Soft noise, 0 to 1. */
const noise = (x: number, y: number) => {
  const a = Math.floor(x), b = Math.floor(y), p = smooth(x - a), q = smooth(y - b);
  return (hash(a, b) * (1 - p) + hash(a + 1, b) * p) * (1 - q) + (hash(a, b + 1) * (1 - p) + hash(a + 1, b + 1) * p) * q;
};
const clouds = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 7) * 0.15;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

type P = readonly [number, number];
/** A place to stand a copy of a model: where, which way it faces, and its size along x, y and z. */
type Spot = { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number };
const at = (x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number): Spot => ({ x, y, z, yaw, sx, sy, sz });

/** The north-west bastion's outline, from the centre: an arrowhead whose two inner edges are dead straight for the stairs. */
const ARROW: P[] = [[-11.5, -11.5], [-11.5, -19.5], [-25.6, -25.6], [-19.5, -11.5]];
/** The same, with its two flights of steps cut out of it. */
const CUT: P[] = [[-13.5, -11.5], [-13.5, -14.5], [-11.5, -14.5], [-11.5, -19.5], [-25.6, -25.6], [-19.5, -11.5], [-18.5, -11.5], [-18.5, -13.5], [-15.5, -13.5], [-15.5, -11.5]];
const TURNS: ((p: P) => P)[] = [(p) => p, ([x, y]) => [-y, x], ([x, y]) => [-x, -y], ([x, y]) => [y, -x]];

interface Section { q: string; body: THREE.Group; down: number }
/** One tile of a way in: the stone that rises there, whether it is shut, and how far up it is. */
interface Stone { x: number; y: number; beside: [string, string]; body: THREE.Group; shut: boolean; up: number }
interface Slab { q: string; body: THREE.Group; glow: THREE.MeshBasicMaterial }

export class BastionView {
  readonly root = new THREE.Group();
  /** The height of the ground on every tile that isn't level with the yard. */
  readonly heights = new Map<number, number>();
  private sections: Section[] = [];
  private slabs: Slab[] = [];
  private stones: Stone[] = [];
  private dust: THREE.InstancedMesh;
  private puffs: { x: number; z: number; from: number }[] = [];
  private b: Board;
  private ox: number;
  private oz: number;
  private n: number;
  private side: number;
  private top!: Float32Array;

  constructor(shrine: Shrine, private low: boolean, toX: (x: number) => number, toZ: (y: number) => number, private load: LoadModel, tex: (path: string) => THREE.Texture) {
    const b = (this.b = shrine.board), W = b.width, H = b.height, c = b.center;
    this.ox = toX(c.x);
    this.oz = toZ(c.y);
    this.root.position.set(this.ox, 0, this.oz);
    this.n = low ? 3 : 5;
    this.side = (Math.max(W, H) + 3) * this.n;
    const tile = (x: number, y: number) => (Math.abs(x) > c.x || Math.abs(y) > c.y ? Tile.Edge : b.tiles[(y + c.y) * W + x + c.x]!);
    const standing = TURNS.map((_, k) => k).filter((k) => { const [x, y] = TURNS[k]!([-18, -18]); return tile(x, y) === Tile.High; });

    const brick = new THREE.MeshStandardMaterial({ map: tex("textures/old-bastion-brick.webp"), roughness: 0.95 });
    const trim = new THREE.MeshStandardMaterial({ color: "#d8c6a2", roughness: 0.9 });
    const paving = tex("textures/floor-old-bastion.webp"), grass = tex("textures/old-bastion-grass.webp");

    this.ground(tile, paving, grass);
    b.tiles.forEach((t, i) => {
      const x = (i % W) - c.x, y = Math.floor(i / W) - c.y;
      if (t === Tile.High) this.heights.set(i, BASTION_Y);
      else if (t === Tile.Stair) {
        // Two treads deep: how far up the flight this tile's middle is.
        const deep = this.flight(tile, x, y);
        this.heights.set(i, BASTION_Y * (deep.far ? 0.75 : 0.25));
      } else if (t !== Tile.Edge) {
        const h = this.height(x, y);
        if (Math.abs(h) > 0.02) this.heights.set(i, h);
      }
    });

    for (const k of standing) this.bastion(k, brick, trim, grass, standing);
    this.stairs(tile);
    this.walls(tile);
    this.ring(tile);
    if (shrine.gimmicks.plateShuts) this.rising(shrine.gimmicks.plateShuts);
    this.plates(tile);
    this.dressing(tile, standing);

    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshBasicMaterial({ color: "#e8d3b4", transparent: true, opacity: 0.4, depthWrite: false }), low ? 48 : 90);
    this.dust.frustumCulled = false;
    this.dust.visible = false;
    this.root.add(this.dust);
  }

  /** Is this step the upper one of its flight, and which way is up? */
  private flight(tile: (x: number, y: number) => Tile, x: number, y: number): { far: boolean; dx: number; dy: number } {
    // A flight is three wide and two deep, so its way up is the one with a single step beside this one.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      let up = 1, down = 1;
      while (up < 4 && tile(x + dx * up, y + dy * up) === Tile.Stair) up++;
      while (down < 4 && tile(x - dx * down, y - dy * down) === Tile.Stair) down++;
      if (up + down === 3 && tile(x + dx * up, y + dy * up) === Tile.High && tile(x - dx * down, y - dy * down) !== Tile.High) return { far: up === 1, dx, dy };
    }
    return { far: false, dx: 0, dy: 1 };
  }

  /** The land as one sheet, sunk where the ditch runs, with the rock of the island hanging under it. */
  private ground(tile: (x: number, y: number) => Tile, paving: THREE.Texture, grass: THREE.Texture) {
    const N = this.n, S = this.side, X0 = -(S / N) / 2;
    const land = new Float32Array(S * S), ditch = new Float32Array(S * S);
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const px = X0 + i / N, py = X0 + j / N, wx = px + (noise(px * 0.8, py * 0.8) - 0.5) * 0.6, wy = py + (noise(px * 0.8 + 40, py * 0.8) - 0.5) * 0.6;
        const x = Math.round(wx), y = Math.round(wy), t = tile(x, y), k = j * S + i;
        land[k] = t === Tile.Edge ? 0 : 1;
        ditch[k] = t === Tile.Low || (t === Tile.Rock && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tile(x + dx!, y + dy!) === Tile.Low)) ? 1 : 0;
      }
    const blur = (a: Float32Array, s: number) => {
      const r = Math.ceil(s * N * 2), w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * (s * N) ** 2))), sum = w.reduce((p, q) => p + q, 0);
      let from = a;
      for (const step of [1, S]) {
        const out = new Float32Array(a.length);
        for (let j = 0; j < S; j++)
          for (let i = 0; i < S; i++) {
            let v = 0;
            for (let d = -r; d <= r; d++) {
              const p = step === 1 ? j * S + Math.min(S - 1, Math.max(0, i + d)) : Math.min(S - 1, Math.max(0, j + d)) * S + i;
              v += from[p]! * w[d + r]!;
            }
            out[j * S + i] = v / sum;
          }
        from = out;
      }
      return from;
    };
    const L = blur(land, 0.45), V = blur(ditch, 0.45);
    const top = (this.top = new Float32Array(S * S)), under = new Float32Array(S * S), dist = new Float32Array(S * S);
    for (let k = 0; k < S * S; k++) {
      const x = X0 + (k % S) / N, y = X0 + Math.floor(k / S) / N;
      // Level in the yard, a little uneven outside it.
      top[k] = -DITCH * smooth(clamp(V[k]! * 1.15)) + (clouds(x * 0.5, y * 0.5) - 0.5) * 0.16 * clamp((Math.max(Math.abs(x), Math.abs(y)) - 15) / 2);
      dist[k] = L[k]! > 0.5 ? 1e3 : 0;
    }
    for (const way of [1, -1])
      for (let q = S + 1; q < S * S - S - 1; q++) {
        const k = way === 1 ? q : S * S - 1 - q;
        dist[k] = Math.min(dist[k]!, dist[k - way]! + 1, dist[k - way * S]! + 1, dist[k - way * (S + 1)]! + 1.4, dist[k - way * (S - 1)]! + 1.4);
      }
    for (let k = 0; k < S * S; k++) {
      const x = X0 + (k % S) / N, y = X0 + Math.floor(k / S) / N;
      under[k] = top[k]! - Math.pow(dist[k]! / N, 0.65) * 3.7 * (0.6 + clouds(x * 0.35, y * 0.35) * 0.9) - 0.02;
    }
    // The points just past the coast are drawn in to it, so that the edge is a smooth line and not steps.
    const edge = new Map<number, P>();
    for (let j = 1; j < S - 1; j++)
      for (let i = 1; i < S - 1; i++) {
        const k = j * S + i;
        if (L[k]! > 0.5 || ![1, -1, S, -S, S + 1, S - 1, 1 - S, -1 - S].some((d) => L[k + d]! > 0.5)) continue;
        const gx = (L[k + 1]! - L[k - 1]!) / 2, gy = (L[k + S]! - L[k - S]!) / 2, g2 = gx * gx + gy * gy || 1, far = Math.min((0.5 - L[k]!) / g2, 1.4 / Math.sqrt(g2)) / N;
        edge.set(k, [gx * far, gy * far]);
      }
    const sheet = (h: Float32Array, flip: boolean, paint: (c: THREE.Color, k: number, x: number, y: number) => number) => {
      const pos = new Float32Array(S * S * 3), col = new Float32Array(S * S * 3), uv = new Float32Array(S * S * 2), wild = new Float32Array(S * S), ix: number[] = [], c = new THREE.Color();
      for (let k = 0; k < S * S; k++) {
        const [x, y] = [X0 + (k % S) / N + (edge.get(k)?.[0] ?? 0), X0 + Math.floor(k / S) / N + (edge.get(k)?.[1] ?? 0)];
        pos.set([x, h[k]!, y], k * 3);
        uv.set([(x + 0.5) / 6, (y + 0.5) / 6], k * 2); // (one flagstone a tile)
        wild[k] = paint(c, k, x, y);
        col.set([c.r, c.g, c.b], k * 3);
      }
      for (let j = 1; j < S - 1; j++)
        for (let i = 1; i < S - 1; i++) {
          const k = j * S + i;
          if (L[k]! <= 0.5 && L[k + 1]! <= 0.5 && L[k + S]! <= 0.5 && L[k + S + 1]! <= 0.5) continue;
          if (flip) ix.push(k, k + 1, k + S, k + 1, k + S + 1, k + S);
          else ix.push(k, k + S, k + 1, k + 1, k + S, k + S + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      g.setAttribute("wild", new THREE.BufferAttribute(wild, 1));
      g.setIndex(ix);
      g.computeVertexNormals();
      return g;
    };
    // Paving inside the walls, broken up by grass the farther it is from the fire; grass on the banks and in the ditch.
    const face = new THREE.MeshStandardMaterial({ map: paving, vertexColors: true, roughness: 0.96, side: THREE.DoubleSide });
    face.onBeforeCompile = (s) => {
      s.uniforms.uGrass = { value: grass };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float wild;\nvarying float vWild;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvWild = wild;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vWild;\nuniform sampler2D uGrass;")
        .replace("#include <map_fragment>", "vec4 pave = texture2D(map, vMapUv), turf = texture2D(uGrass, vMapUv);\nfloat grown = smoothstep(0.35, 0.65, vWild + (0.45 - dot(pave.rgb, vec3(0.33))) * 0.7);\ndiffuseColor *= mix(pave, turf, grown);");
    };
    const soil = new THREE.Color("#a0704e"), tint = new THREE.Color();
    const lawn = new THREE.Mesh(sheet(top, false, (c, k, x, y) => {
      const m = Math.max(Math.abs(x), Math.abs(y)), n = clouds(x * 0.7 + 3, y * 0.7);
      c.setScalar(0.92 + n * 0.16);
      c.lerp(tint.set("#b9b48c"), clamp((V[k]! - 0.25) * 1.3) * 0.7);
      if (L[k]! < 0.72) c.lerp(soil, clamp((0.72 - L[k]!) * 4));
      return m < 15.5 ? clamp((n - 0.52) * 3 + (Math.hypot(x, y) - 11) * 0.05) : 1;
    }), face);
    const rock = new THREE.Mesh(sheet(under, true, (c, k, x, y) => (c.set("#8c5a45").multiplyScalar(0.55 + clouds(x * 0.9, y * 0.9 + under[k]! * 0.5) * 0.7), 1)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
    lawn.receiveShadow = true;
    lawn.castShadow = false;
    this.root.add(lawn, rock);
  }

  /** The ground's height at a point, from the centre. */
  private height(x: number, y: number): number {
    const N = this.n, S = this.side, i = Math.round((x + S / N / 2) * N), j = Math.round((y + S / N / 2) * N);
    return this.top[j * S + i] ?? 0;
  }

  /** One standing bastion: brick faces going down past the cloud, a grassy top, a band of stone and a broken parapet. */
  private bastion(k: number, brick: THREE.Material, trim: THREE.Material, grass: THREE.Texture, standing: number[]) {
    const turn = TURNS[k]!, cut = CUT.map(turn), arrow = ARROW.map(turn), deep = 6.5;
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(cut.map(([x, y]) => new THREE.Vector2(x, -y))), { depth: BASTION_Y + deep, bevelEnabled: false });
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7, uv.getY(i) / 7);
    const turf = new THREE.MeshStandardMaterial({ map: grass, color: "#fff4de", roughness: 0.95 });
    const body = new THREE.Mesh(g, [turf, brick]);
    body.rotation.x = -Math.PI / 2;
    body.position.y = -deep;
    body.castShadow = body.receiveShadow = true;
    this.root.add(body);
    // The rock it is built on, tapering away under it.
    const cone = new THREE.ConeGeometry(6.6, 13, this.low ? 14 : 22, 8), p = cone.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 0.62 + clouds(x * 0.45 + k * 9 + 20, z * 0.45 + y * 0.3 + 20) * 0.85;
      p.setXYZ(i, x * n, y + (clouds(x * 0.6 + 3, z * 0.6) - 0.5) * (y > 5 ? 0 : 2), z * n);
    }
    const root = cone.toNonIndexed();
    root.computeVertexNormals();
    const rock = new THREE.Mesh(root, new THREE.MeshStandardMaterial({ color: "#75503e", flatShading: true, roughness: 1 }));
    const mid = [(arrow[0]![0] * 1.1 + arrow[2]![0] * 0.9) / 2, (arrow[0]![1] * 1.1 + arrow[2]![1] * 0.9) / 2] as const;
    rock.position.set(mid[0], -deep - 4.6, mid[1]);
    rock.rotation.x = Math.PI;
    this.root.add(rock);
    const parapet: Spot[] = [];
    for (const [a, c] of [[arrow[1]!, arrow[2]!], [arrow[2]!, arrow[3]!]] as const) {
      const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy), yaw = -Math.atan2(dy, dx);
      const band = new THREE.Mesh(new THREE.BoxGeometry(l, 0.3, 0.3), trim);
      band.position.set((a[0] + c[0]) / 2, BASTION_Y - 0.2, (a[1] + c[1]) / 2);
      band.rotation.y = yaw;
      band.castShadow = band.receiveShadow = true;
      this.root.add(band);
      const S = Math.round(l / 2.5);
      for (let i = 0; i < S; i++) {
        // Gaps where it has fallen, but never by the turret.
        if (hash(i, k, 3) < 0.22 && i > 0 && i < S - 1) continue;
        const f = (i + 0.5) / S;
        parapet.push(at(a[0] + dx * f, BASTION_Y - 0.03, a[1] + dy * f, yaw + (hash(i, k, 4) < 0.5 ? Math.PI : 0), l / S + 0.05, 0.7 + hash(i, k, 5) * 0.3, 0.42));
      }
    }
    this.stand("low-wall", parapet, "#9c4f38");
    // A domed turret on the point of the first and last bastions, a broken one on the others.
    const tip = arrow[2]!, whole = standing.indexOf(k) % 2 === 0;
    this.stand(whole ? "turret" : "broken-turret", [at(tip[0] * 0.965, BASTION_Y - 0.5, tip[1] * 0.965, Math.atan2(-tip[0], -tip[1]), 2.5, whole ? 4.2 : 3.4, 2.5)], "#b5634a");
  }

  /** Each flight as eight pale steps, square in the straight edge it climbs. */
  private stairs(tile: (x: number, y: number) => Tile) {
    const c = this.b.center, spots: Spot[] = [];
    for (let y = -c.y; y <= c.y; y++)
      for (let x = -c.x; x <= c.x; x++) {
        if (tile(x, y) !== Tile.Stair) continue;
        const { far, dx, dy } = this.flight(tile, x, y), foot = 0;
        for (let i = 0; i < 4; i++) {
          const h = foot + ((BASTION_Y - foot) * ((far ? 4 : 0) + i + 1)) / 8, along = -0.375 + i * 0.25;
          spots.push(at(x + dx * along, foot - 1, y + dy * along, 0, dx ? 0.26 : 1.01, h - foot + 1, dy ? 0.26 : 1.01));
        }
      }
    const steps = this.many(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.95 }), spots), tint = new THREE.Color();
    spots.forEach((s, i) => steps.setColorAt(i, tint.set("#c9b08a").multiplyScalar(0.84 + hash(s.x, s.z, 17) * 0.24)));
  }

  /** The curtain walls, the ruins in the yard and the stubs on the bastions, as runs of wall and not a block a tile. */
  private walls(tile: (x: number, y: number) => Tile) {
    const c = this.b.center, done = new Set<string>(), tall: Spot[] = [];
    const wall = (x: number, y: number) => tile(x, y) === Tile.Wall && !(Math.max(Math.abs(x), Math.abs(y)) === RING) && !done.has(`${x},${y}`);
    const lay = (x: number, y: number, dx: number, dy: number, n: number) => {
      for (let k = 0; k < n; k++) done.add(`${x + dx * k},${y + dy * k}`);
      const parts = n > 1 ? Math.round(n / 1.9) : 1, size = n / parts;
      for (let k = 0; k < parts; k++) {
        const o = (k + 0.5) * size - 0.5, px = x + dx * o, py = y + dy * o, high = tile(x + 1, y) === Tile.High || tile(x - 1, y) === Tile.High || tile(x, y + 1) === Tile.High || tile(x, y - 1) === Tile.High;
        const onTop = high && Math.min(Math.abs(px), Math.abs(py)) >= 13;
        const h = n === 1 ? 1.9 : 2.1 + hash(px, py, 6) * 0.8;
        tall.push(at(px, (onTop ? BASTION_Y : Math.min(0, this.height(Math.round(px), Math.round(py)))) - 0.08, py, (dy ? Math.PI / 2 : 0) + (hash(px, py, 7) < 0.5 ? Math.PI : 0), size + 0.06, onTop ? 1.5 : h, n === 1 ? 0.95 : 0.8));
        if (onTop) this.heights.set((y + c.y) * this.b.width + x + c.x, BASTION_Y);
      }
    };
    for (let y = -c.y; y <= c.y; y++)
      for (let x = -c.x; x <= c.x; x++) {
        if (!wall(x, y)) continue;
        let across = 1, down = 1;
        while (wall(x + across, y)) across++;
        while (wall(x, y + down)) down++;
        if (across >= down) lay(x, y, 1, 0, across);
        else lay(x, y, 0, 1, down);
      }
    this.stand("tall-wall", tall, "#a5563d");
  }

  /** The ring round the fire: an arch over each way in, whole to the north and fallen elsewhere, and the four corners that sink. */
  private ring(tile: (x: number, y: number) => Tile) {
    const whole: Spot[] = [], fallen: Spot[] = [];
    TURNS.forEach((turn, k) => {
      const [x, y] = turn([0, -RING]);
      if (tile(...(turn([-3, -RING]) as [number, number])) !== Tile.Wall) return;
      // (The whole arch stands on legs, which go down into the ground.)
      if (k === 0) whole.push(at(x, -1.25, y, 0, 9.1, 5.2, 1.2));
      else fallen.push(at(x, 0, y, -k * (Math.PI / 2), 9.1, 3.7, 1.05));
    });
    const piers = () => {
      const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: "#a5563d", roughness: 1 });
      for (const s of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2, 3.4, 1), m);
        pier.position.set(s * 3.5, 1.7, 0);
        g.add(pier);
      }
      return g;
    };
    this.stand("arch", whole, "#a5563d", piers);
    this.stand("broken-arch", fallen, "#a5563d", piers);
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const t = tile(sx * SINKS, sy * RING);
        if (t !== Tile.Gate && t !== Tile.Wall) continue;
        const body = new THREE.Group(), mid = (RING + SINKS) / 2;
        // One arm covers the corner tile; the other stops short of it.
        this.stand("sinking-wall", [at(sx * mid, 0, sy * RING, sy < 0 ? Math.PI : 0, 3, 2.1, 1), at(sx * RING, 0, sy * (mid - 0.5), sx < 0 ? -Math.PI / 2 : Math.PI / 2, 2.02, 2.06, 0.98)], "#e0cfa6", undefined, body);
        this.root.add(body);
        this.sections.push({ q: quarterOf(sx, sy), body, down: 0 });
      }
  }

  /** The stones that rise in the ways in: one to a tile, so that a gap is left only where somebody stands. */
  private rising(shuts: { ring: number; half: number }) {
    for (const a of plateArches(shuts)) {
      const body = new THREE.Group(), side = Math.abs(a.dx) === shuts.ring;
      this.stand("sinking-wall", [at(a.dx, 0, a.dy, side ? (a.dx < 0 ? -Math.PI / 2 : Math.PI / 2) : a.dy < 0 ? Math.PI : 0, 1.02, RISEN + hash(a.dx, a.dy, 18) * 0.12, 0.8)], "#e0cfa6", undefined, body);
      body.visible = false;
      this.root.add(body);
      this.stones.push({ x: a.dx, y: a.dy, beside: a.beside, body, shut: false, up: 0 });
    }
  }

  /** Raise and sink the stones in the ways in. `held` holds the quarters whose slab is working, and `taken` says whether anyone, or a wisp, is on a tile. */
  arches(held: ReadonlySet<string>, taken: (x: number, y: number) => boolean, time: number, dt: number) {
    for (const s of this.stones) {
      const want = s.beside.some((q) => held.has(q)), was = s.up;
      if (want !== s.shut && (!want || !taken(s.x, s.y))) s.shut = want;
      s.up = clamp(s.up + (s.shut ? 1 : -1) * dt * 2.6);
      if ((was === 0 && s.up > 0) || (was === 1 && s.up < 1)) this.puffs.push({ x: s.x, z: s.y, from: time });
      s.body.position.y = -(RISEN + 0.2) * (1 - smooth(s.up));
      s.body.visible = s.up > 0;
    }
  }

  /** The four slabs, each with a line of light round it that shows while its corner is down. */
  private plates(tile: (x: number, y: number) => Tile) {
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        if (tile(sx * 10, sy * 10) !== Tile.Plate) continue;
        const body = new THREE.Group(), up = this.height(sx * 10, sy * 10);
        this.stand("slab", [at(0, 0, 0, 0, 2.95, 0.2, 2.95)], "#e0cfa6", undefined, body);
        const glow = new THREE.MeshBasicMaterial({ color: "#ffcf5a", transparent: true, opacity: 0, depthWrite: false });
        const line = new THREE.Shape([[-1.55, -1.55], [1.55, -1.55], [1.55, 1.55], [-1.55, 1.55]].map(([x, y]) => new THREE.Vector2(x, y)));
        line.holes.push(new THREE.Path([[-1.36, -1.36], [-1.36, 1.36], [1.36, 1.36], [1.36, -1.36]].map(([x, y]) => new THREE.Vector2(x, y))));
        const frame = new THREE.Mesh(new THREE.ShapeGeometry(line), glow);
        frame.rotation.x = -Math.PI / 2;
        frame.position.set(sx * 10, up + 0.24, sy * 10);
        body.position.set(sx * 10, up - 0.02, sy * 10);
        this.root.add(body, frame);
        this.slabs.push({ q: quarterOf(sx, sy), body, glow });
        const c = this.b.center;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.heights.set((sy * 10 + dy + c.y) * this.b.width + sx * 10 + dx + c.x, up + 0.14);
      }
  }

  /** Fallen brickwork on the boulder tiles and along the torn corners, and bushes on the banks. */
  private dressing(tile: (x: number, y: number) => Tile, standing: number[]) {
    // The model is one side of a heap, so each stands as two, back to back.
    const heap = (into: Spot[], x: number, y: number, z: number, yaw: number, s: number) => {
      for (const turn of [yaw, yaw + Math.PI]) into.push(at(x + Math.sin(turn) * s * 0.21, y, z + Math.cos(turn) * s * 0.21, turn, s, s * 0.62, s * 0.5));
    };
    const c = this.b.center, heaps: Spot[] = [], bush: [Spot[], Spot[]] = [[], []];
    for (let y = -c.y; y <= c.y; y++)
      for (let x = -c.x; x <= c.x; x++) {
        const t = tile(x, y);
        if (t === Tile.Rock) heap(heaps, x, this.height(x, y) - 0.05, y, hash(x, y, 8) * 6.28, 1.45 + hash(x, y, 9) * 0.15);
        if (t !== Tile.Edge) continue;
        // Just off the edge, where nobody walks.
        const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => { const n = tile(x + dx!, y + dy!); return n === Tile.Floor || n === Tile.Low; });
        if (!beside || hash(x, y, 10) > 0.4) continue;
        const s = 0.8 + hash(x, y, 11) * 0.5, px = x + beside[0]! * 0.62, py = y + beside[1]! * 0.62;
        bush[hash(x, y, 12) < 0.5 ? 0 : 1].push(at(px, this.height(x + beside[0]!, y + beside[1]!) - 0.12, py, hash(x, y, 13) * 6.28, s, s * 0.75, s));
      }
    // The corners whose bastion has fallen: brickwork on the edge, and pieces of it still hanging in the sky.
    const sky: Spot[] = [];
    TURNS.forEach((turn, k) => {
      if (standing.includes(k)) return;
      if (tile(...(turn([-13, -13]) as [number, number])) === Tile.Edge) return;
      for (const [x, y, h, s] of [[-24.6, -23.4, -2.2, 3.4], [-27.5, -26, -4.4, 2.4], [-23, -27.6, -5.6, 2.8], [-29.5, -22.5, -1.6, 1.7]] as const) {
        const [px, py] = turn([x, y]);
        heap(sky, px, h, py, hash(x, y, 14) * 6.28, s);
      }
    });
    this.stand("rubble", heaps, "#a5563d");
    this.stand("rubble", sky, "#a5563d");
    this.stand("nature/bush-a", bush[0], "#6d7f38", undefined, this.root, true);
    this.stand("nature/bush-b", bush[1], "#8b8a3a", undefined, this.root, true);
  }

  private matrix(s: Spot): THREE.Matrix4 {
    return new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw), new THREE.Vector3(s.sx, s.sy, s.sz));
  }

  private many(geo: THREE.BufferGeometry, mat: THREE.Material, spots: Spot[], into: THREE.Object3D = this.root) {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach((s, i) => im.setMatrixAt(i, this.matrix(s)));
    im.castShadow = im.receiveShadow = true;
    im.computeBoundingSphere();
    into.add(im);
    return im;
  }

  /** One model stood in many places, each fitted to its spot's size. A plain shape stands in until it has loaded. */
  private stand(name: string, spots: Spot[], color: string, standIn?: () => THREE.Object3D, into: THREE.Object3D = this.root, plant = false) {
    if (!spots.length) return;
    const lay = (src: THREE.Object3D) => {
      src.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const unit = new THREE.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -box.min.y, -mid.z));
      const g = new THREE.Group();
      src.traverse((n) => {
        const part = n as THREE.Mesh;
        if (!part.isMesh) return;
        const im = new THREE.InstancedMesh(part.geometry, part.material, spots.length), own = unit.clone().multiply(part.matrixWorld);
        spots.forEach((s, i) => im.setMatrixAt(i, this.matrix(s).multiply(own)));
        im.castShadow = im.receiveShadow = true;
        im.computeBoundingSphere();
        g.add(im);
      });
      return plant ? asPlant(g) : g;
    };
    let now = lay(standIn?.() ?? new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color, roughness: 1 })));
    into.add(now);
    this.load(name.includes("/") ? name : `old-bastion/${name}`, (model) => {
      into.remove(now);
      now = lay(model);
      into.add(now);
    });
  }

  /** Sink and raise the corners. `open` holds the quarters whose gates are open, `trod` those with somebody on the slab. */
  update(open: ReadonlySet<string>, trod: ReadonlySet<string>, time: number, dt: number) {
    for (const s of this.sections) {
      const goal = open.has(s.q) ? 1 : 0, was = s.down;
      // Down in half a second, up a little slower.
      s.down = clamp(s.down + Math.sign(goal - s.down) * dt * (goal ? 2.2 : 1.5));
      if ((was === 0 && s.down > 0) || (was === 1 && s.down < 1)) {
        const [sx, sy] = s.q.split(",").map(Number) as [number, number];
        for (let k = SINKS; k <= RING; k++) this.puffs.push({ x: sx * k, z: sy * RING, from: time }, { x: sx * RING, z: sy * k, from: time });
      }
      const moving = s.down > 0 && s.down < 1;
      s.body.position.y = -SUNK * smooth(s.down);
      s.body.position.x = moving ? Math.sin(time * 70) * 0.02 : 0;
      s.body.visible = s.down < 1;
    }
    for (const p of this.slabs) {
      const down = trod.has(p.q) ? 1 : 0, lit = open.has(p.q) ? 0.75 + Math.sin(time * 6) * 0.15 : 0;
      p.body.scale.y += ((down ? 0.45 : 1) - p.body.scale.y) * Math.min(1, dt * 12);
      p.glow.opacity += (lit - p.glow.opacity) * Math.min(1, dt * 10);
    }
    this.puffs = this.puffs.filter((p) => time - p.from < 0.9 && time >= p.from);
    this.dust.visible = this.puffs.length > 0;
    if (!this.dust.visible) return;
    const m = new THREE.Matrix4(), each = 3;
    for (let i = 0; i < this.dust.count; i++) {
      const p = this.puffs[Math.floor(i / each)], t = p ? (time - p.from) / 0.9 : 1, s = p ? Math.sin(Math.PI * Math.min(1, t * 1.1)) * 1.1 : 0, a = hash(i, 1, 15) * 6.28;
      m.makeScale(Math.max(0, s), Math.max(0, s * 0.8), Math.max(0, s));
      m.setPosition((p?.x ?? 0) + Math.cos(a) * (0.3 + t * 0.7), 0.15 + t * 0.7 * hash(i, 2, 16), (p?.z ?? 0) + Math.sin(a) * (0.3 + t * 0.7));
      this.dust.setMatrixAt(i, m);
    }
    this.dust.instanceMatrix.needsUpdate = true;
  }
}
