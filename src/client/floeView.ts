// The ice cutters' floe (the new Glacier): one sculpted piece of snow and ice, from the high shelves down their ice
// slides to the frozen pool, with its cliffs, the cut ice standing about on it, and the great glacier it broke from.
// Models come from models/glacier; until one is in (or if it can't be had) a plain shape stands there. Nothing here
// changes play.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Tile, slideDir } from "../engine/board.js";
import type { Shrine } from "../engine/maps.js";
import { plantMany, type Spot } from "./garden.js";
import { makeIsland } from "./islands.js";
import type { LoadModel } from "./litCircle.js";

type LoadTexture = (path: string, repeat: number) => THREE.Texture;

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const SNOW = "#f0f6fb", ICE_DEEP = "#4a9fd0", ICE_PALE = "#c4e8f7";

const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Smooth noise in 0..1, about one lump a unit. */
const noise = (x: number, y: number) => {
  const a = Math.floor(x), b = Math.floor(y), p = smooth(0, 1, x - a), q = smooth(0, 1, y - b);
  return (hash(a, b) * (1 - p) + hash(a + 1, b) * p) * (1 - q) + (hash(a, b + 1) * (1 - p) + hash(a + 1, b + 1) * p) * q;
};
const rough = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 7) * 0.15;

/** Blurs a square grid of `w` a side, `r` cells out. */
function blur(a: Float32Array, w: number, r: number): Float32Array {
  const k = Array.from({ length: r * 2 + 1 }, (_, i) => Math.exp((-(i - r) * (i - r)) / ((r * r) / 2.5))), sum = k.reduce((s, v) => s + v, 0);
  const pass = (src: Float32Array, step: number, other: number) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        let v = 0;
        for (let i = -r; i <= r; i++) v += src[y * other + Math.max(0, Math.min(w - 1, x + i)) * step]! * k[i + r]!;
        out[y * other + x * step] = v / sum;
      }
    return out;
  };
  return pass(pass(a, 1, w), w, 1);
}

/** A flight of steps: its middle, how it lies, and which way it climbs. */
interface Flight { x: number; y: number; dx: number; dy: number; wide: number; deep: number }

/** The shape of the ground, worked out from the tiles alone: how high it stands, where it is ice and where it ends. */
export class FloeGround {
  /** Tiles from the fire to the edge of the grid, and its cells to a tile. */
  readonly from: number;
  readonly w: number;
  readonly land: Float32Array;
  readonly ice: Float32Array;
  readonly heights: Float32Array;
  readonly flights: Flight[] = [];
  /** What someone on each tile stands at, by tile index. */
  readonly stand = new Map<number, number>();

  constructor(private shrine: Shrine, readonly high: number, readonly cells: number) {
    const N = cells, R = (shrine.board.width - 1) / 2;
    this.from = -R - 3.5;
    const w = (this.w = (2 * R + 7) * N + 1), n = w * w;
    const land = new Float32Array(n), ice = new Float32Array(n), up = new Float32Array(n);
    // Corners by steps and slides stay where the rules have them; everywhere else the edges are let wander.
    const neat = (x: number, y: number) => {
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (this.at(x + i, y + j) === Tile.Stair || slideDir(this.at(x + i, y + j))) return true;
      return false;
    };
    for (let j = 0; j < w; j++)
      for (let i = 0; i < w; i++) {
        const x = this.from + i / N, y = this.from + j / N, k = j * w + i, rx = Math.round(x), ry = Math.round(y), tidy = neat(rx, ry);
        const wx = x + (noise(x * 0.55 + 11, y * 0.55) - 0.5) * 1.5, wy = y + (noise(x * 0.55, y * 0.55 + 31) - 0.5) * 1.5;
        // The floe runs on a little past the tiles, by more in some places than others, and its rim is as high as the ground beside it.
        const by = this.nearest(x, y);
        land[k] = by && by.far < 0.95 + noise(x * 0.5 + 11, y * 0.5) * 0.8 ? 1 : 0;
        const crisp = tidy || Math.hypot(x, y) < 2.6;
        ice[k] = this.isIce(crisp ? rx : Math.round(x + (wx - x) * 0.8), crisp ? ry : Math.round(y + (wy - y) * 0.8)) ? 1 : 0;
        const d = slideDir(this.at(rx, ry));
        if (d) {
          const second = slideDir(this.at(rx - d[0], ry - d[1])) ? 1 : 0;
          up[k] = 1 - smooth(0, 2, (x - rx) * d[0] + (y - ry) * d[1] + 0.5 + second);
          continue;
        }
        const a = tidy ? 0 : 1.25, ux = Math.round(x + (noise(x * 0.8, y * 0.8) - 0.5) * a), uy = Math.round(y + (noise(x * 0.8 + 40, y * 0.8) - 0.5) * a);
        const q = this.at(ux, uy) === Tile.Edge ? (by ?? { x: ux, y: uy }) : { x: ux, y: uy };
        up[k] = this.isHigh(q.x, q.y) ? 1 : 0;
      }
    this.land = blur(land, w, N);
    this.ice = blur(ice, w, N);
    const h = blur(up, w, Math.max(1, Math.round(N / 4)));
    for (let k = 0; k < n; k++) {
      const x = this.from + (k % w) / N, y = this.from + Math.floor(k / w) / N, on = smooth(0.4, 0.6, this.ice[k]!);
      // Snow lies in soft drifts and banks up a little round ice; ice is flat and a hand's breadth lower.
      h[k] = high * h[k]! + (1 - on) * ((rough(x * 0.55, y * 0.55) - 0.45) * 0.16 + smooth(0.12, 0.42, this.ice[k]!) * 0.1) - on * 0.04;
    }
    this.heights = h;
    this.findFlights();
    const b = shrine.board;
    b.tiles.forEach((t, i) => {
      const x = (i % b.width) - b.center.x, y = Math.floor(i / b.width) - b.center.y;
      if (t !== Tile.Edge && t !== Tile.Brazier && !this.stand.has(i)) this.stand.set(i, this.height(x, y));
    });
  }

  /** The tile at a place counted from the fire. */
  at(x: number, y: number): Tile {
    const b = this.shrine.board;
    return b.inside({ x: x + b.center.x, y: y + b.center.y }) ? b.tile({ x: x + b.center.x, y: y + b.center.y }) : Tile.Edge;
  }

  /** The nearest tile of land to a place, and how far off its middle is, if one is within two tiles or so. */
  private nearest(x: number, y: number): { x: number; y: number; far: number } | null {
    const rx = Math.round(x), ry = Math.round(y);
    let best: { x: number; y: number; far: number } | null = null;
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const far = Math.hypot(rx + i - x, ry + j - y);
        if ((!best || far < best.far) && this.at(rx + i, ry + j) !== Tile.Edge) best = { x: rx + i, y: ry + j, far };
      }
    return best;
  }

  isIce(x: number, y: number) {
    const t = this.at(x, y);
    return t === Tile.Ice || t === Tile.Brazier || !!slideDir(t);
  }

  /** High ground, and whatever stands on it. */
  isHigh(x: number, y: number) {
    const t = this.at(x, y);
    if (t === Tile.High) return true;
    if (t !== Tile.Wall && t !== Tile.Rock) return false;
    let up = 0, low = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const q = this.at(x + i, y + j);
        if (q === Tile.High) up++;
        else if (q === Tile.Floor || q === Tile.Ice || q === Tile.Stair) low++;
      }
    return up > low;
  }

  /** The cell of the grid at a place, held inside it. */
  cell(x: number, y: number) {
    const c = (v: number) => Math.max(0, Math.min(this.w - 1, Math.round((v - this.from) * this.cells)));
    return c(y) * this.w + c(x);
  }

  /** The height of the ground anywhere, as it is drawn: blended between the grid's points. */
  height(x: number, y: number) {
    const c = (v: number) => Math.max(0, Math.min(this.w - 2, (v - this.from) * this.cells)), i = Math.floor(c(x)), j = Math.floor(c(y)), u = c(x) - i, v = c(y) - j, k = j * this.w + i, h = this.heights;
    return (h[k]! * (1 - u) + h[k + 1]! * u) * (1 - v) + (h[k + this.w]! * (1 - u) + h[k + this.w + 1]! * u) * v;
  }

  /** Every flight of steps, and how high each of its tiles stands. */
  private findFlights() {
    const b = this.shrine.board, seen = new Set<string>();
    for (let y0 = -b.center.y; y0 <= b.center.y; y0++)
      for (let x0 = -b.center.x; x0 <= b.center.x; x0++) {
        if (this.at(x0, y0) !== Tile.Stair || seen.has(`${x0},${y0}`)) continue;
        let x1 = x0, y1 = y0;
        while (this.at(x1 + 1, y0) === Tile.Stair) x1++;
        while (this.at(x0, y1 + 1) === Tile.Stair) y1++;
        // It climbs toward the side that is high ground all along, with none of it along the other.
        const beside = (dx: number, dy: number) => {
          const out: [number, number][] = [];
          if (dx) for (let y = y0; y <= y1; y++) out.push([dx > 0 ? x1 + 1 : x0 - 1, y]);
          else for (let x = x0; x <= x1; x++) out.push([x, dy > 0 ? y1 + 1 : y0 - 1]);
          return out.map(([x, y]) => this.isHigh(x, y));
        };
        const [dx, dy] = SIDES.find(([dx, dy]) => beside(dx, dy).every(Boolean) && !beside(-dx, -dy).some(Boolean)) ?? SIDES[0];
        const deep = dx ? x1 - x0 + 1 : y1 - y0 + 1, x = (x0 + x1) / 2, y = (y0 + y1) / 2;
        this.flights.push({ x, y, dx, dy, deep, wide: dx ? y1 - y0 + 1 : x1 - x0 + 1 });
        for (let ty = y0; ty <= y1; ty++)
          for (let tx = x0; tx <= x1; tx++) {
            seen.add(`${tx},${ty}`);
            this.stand.set((ty + b.center.y) * b.width + tx + b.center.x, (((tx - x) * dx + (ty - y) * dy) / deep + 0.5) * this.high);
          }
      }
  }
}

const plain = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...more });

/** Sawn blocks of ice, `rows` high: the stand-in for every kind of cut ice. */
const blocks = (rows: number) => () => {
  const g = new THREE.Group(), m = plain("#8accec", { roughness: 0.25 });
  for (let l = 0; l < rows; l++)
    for (const s of [-1, 1]) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(l % 2 ? 1 : 0.49, 0.96, l % 2 ? 0.49 : 1), m);
      o.position.set(l % 2 ? 0 : s * 0.25, l + 0.5, l % 2 ? s * 0.25 : 0);
      g.add(o);
    }
  return g;
};
const horn = () => new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 9, 4), plain("#8fd0ee", { roughness: 0.4, flatShading: true }));
const mound = () => new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plain(SNOW));
const steps = () => {
  const g = new THREE.Group(), m = plain("#a9dbf0", { roughness: 0.4 });
  for (let k = 0; k < 4; k++) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(1, (k + 1) / 4, 0.25), m);
    o.position.set(0, (k + 1) / 8, 0.375 - k * 0.25);
    g.add(o);
  }
  return g;
};
/** The cutters' lodge: a log cabin with deep snow on its roof, a stone chimney and warm windows. Its door faces +Z. */
function lodge(): THREE.Group {
  const parts: Record<"log" | "dark" | "snow" | "stone" | "glow", THREE.BufferGeometry[]> = { log: [], dark: [], snow: [], stone: [], glow: [] };
  const box = (kind: keyof typeof parts, w: number, h: number, d: number, x: number, y: number, z: number, lean = 0) => parts[kind].push(new THREE.BoxGeometry(w, h, d).rotateX(lean).translate(x, y, z).toNonIndexed());
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) {
      parts.log.push(new THREE.CylinderGeometry(0.16, 0.16, 3.4, 7).rotateZ(Math.PI / 2).translate(0, 0.15 + i * 0.28, s * 1.2).toNonIndexed());
      parts.log.push(new THREE.CylinderGeometry(0.16, 0.16, 2.8, 7).rotateX(Math.PI / 2).translate(s * 1.5, 0.15 + i * 0.28, 0).toNonIndexed());
    }
  const gable = new THREE.Shape([new THREE.Vector2(-1.7, 0), new THREE.Vector2(1.7, 0), new THREE.Vector2(0, 1.42)]);
  parts.dark.push(new THREE.ExtrudeGeometry(gable, { depth: 3.2, bevelEnabled: false }).translate(0, 0, -1.6).rotateY(Math.PI / 2).translate(0, 2, 0));
  for (const s of [-1, 1]) box("snow", 3.9, 0.36, 2.35, 0, 2.88, s * 0.92, s * 0.69);
  box("stone", 0.55, 1.6, 0.55, 0.9, 3.5, -0.5);
  box("snow", 0.66, 0.18, 0.66, 0.9, 4.36, -0.5);
  box("dark", 0.8, 1.45, 0.1, -0.55, 0.75, 1.36);
  box("dark", 0.86, 0.8, 0.08, 0.75, 1.15, 1.34);
  box("glow", 0.62, 0.56, 0.08, 0.75, 1.15, 1.38);
  box("glow", 0.08, 0.56, 0.62, 1.68, 1.15, 0);
  const g = new THREE.Group();
  const paint = { log: plain("#8a5a38"), dark: plain("#4a3224"), snow: plain(SNOW), stone: plain("#8b95a3"), glow: new THREE.MeshBasicMaterial({ color: "#ffc766" }) };
  for (const kind of Object.keys(parts) as (keyof typeof parts)[]) {
    const m = new THREE.Mesh(mergeGeometries(parts[kind])!, paint[kind]);
    m.castShadow = m.receiveShadow = kind !== "glow";
    g.add(m);
  }
  return g;
}
const fir = () => new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 8), plain("#3d6b55"));

/** Voronoi cracks, for the ice. */
const CRACKS = `
vec2 floeHash(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float floeCrack(vec2 p){vec2 n=floor(p),f=fract(p);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);float d=length(g+floeHash(n+g)-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}`;

export class FloeView {
  readonly root = new THREE.Group();
  readonly ground: FloeGround;

  constructor(private shrine: Shrine, private low: boolean, high: number, private toX: (x: number) => number, private toZ: (y: number) => number, private load: LoadModel, private tex: LoadTexture) {
    this.ground = new FloeGround(shrine, high, low ? 4 : 6);
    this.root.add(this.top(), ...this.cliffs());
    this.grooves();
    this.dress();
    this.glacier();
  }

  private X(x: number) {
    return this.toX(this.shrine.board.center.x + x);
  }
  private Z(y: number) {
    return this.toZ(this.shrine.board.center.y + y);
  }

  /** Snow, ice and the faces of the shelves, as one mesh. */
  private top(): THREE.Mesh {
    const { w, cells: N, from, land, ice, heights: h } = this.ground, n = w * w;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), on = new Float32Array(n), index: number[] = [];
    const c = new THREE.Color(), c2 = new THREE.Color(), band = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const x = from + (k % w) / N, y = from + Math.floor(k / w) / N;
      pos.set([this.X(x), h[k]!, this.Z(y)], k * 3);
      on[k] = smooth(0.42, 0.58, ice[k]!);
      const steep = Math.hypot((h[k + 1] ?? 0) - (h[k - 1] ?? 0), (h[k + w] ?? 0) - (h[k - w] ?? 0)) * (N / 2);
      c.set(SNOW).multiplyScalar(0.93 + rough(x * 0.9, y * 0.9) * 0.1);
      // The low ground is a shade bluer than the shelves, so the two read apart from above.
      c.lerp(c2.set("#b9d3e8"), 0.6 * (1 - Math.min(1, Math.max(0, h[k]! / this.ground.high))));
      // Old blue ice in bands shows wherever the snow can't lie.
      band.set("#58b2dd").lerp(c2.set("#b4e2f5"), 0.4 + 0.35 * Math.sin(h[k]! * 9 + rough(x * 0.6, y * 0.6) * 5));
      c.lerp(band, smooth(1, 2.4, steep) * (1 - on[k]!));
      c.lerp(c2.set("#ffffff"), on[k]!);
      col.set([c.r, c.g, c.b], k * 3);
    }
    const solid = (k: number) => land[k]! > 0.5;
    for (let j = 0; j < w - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const k = j * w + i;
        if (solid(k) && solid(k + 1) && solid(k + w) && solid(k + w + 1)) index.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("ice", new THREE.BufferAttribute(on, 1));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
    const snowTex = this.tex("textures/glacier-snow.webp", 1), iceTex = this.tex("textures/glacier-ice.webp", 1);
    m.onBeforeCompile = (s) => {
      s.uniforms.uSnow = { value: snowTex };
      s.uniforms.uIce = { value: iceTex };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float ice;varying float vIce;varying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvIce=ice;vAt=position;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying float vIce;varying vec3 vAt;uniform sampler2D uSnow,uIce;${CRACKS}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{float on=smoothstep(.35,.65,vIce);
vec3 snow=diffuseColor.rgb*mix(vec3(1.),texture2D(uSnow,vAt.xz/9.).rgb*1.04,.55)*vec3(.84,.9,.97);
vec2 q=vAt.xz+.35*vec2(sin(vAt.z*1.3),sin(vAt.x*1.1));
vec3 sheet=texture2D(uIce,vAt.xz/7.).rgb*vec3(.5,.8,.98);
sheet=mix(sheet,vec3(.9,.97,1.),max(smoothstep(.035,0.,floeCrack(q*.42)),smoothstep(.045,0.,floeCrack(q*1.05+7.))*.4)*.75);
diffuseColor.rgb=mix(snow,sheet,on);
float rim=smoothstep(.1,.45,vIce)*(1.-smoothstep(.5,.9,vIce));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.44,.68),rim*.55);}`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(.95,.5,smoothstep(.4,.7,vIce));");
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /** The coast as closed loops of points, counted from the fire. */
  private coast(): [number, number][][] {
    const { w, cells: N, from, land } = this.ground, next = new Map<string, [[number, number], [number, number]]>();
    const key = (p: [number, number]) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
    for (let j = 0; j < w - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, v = c.map(([x, y]) => land[y * w + x]! - 0.5), cuts: [[number, number], boolean][] = [];
        for (let k = 0; k < 4; k++) {
          const l = (k + 1) % 4;
          if (v[k]! >= 0 === v[l]! >= 0) continue;
          const t = v[k]! / (v[k]! - v[l]!);
          cuts.push([[from + (c[k]![0] + (c[l]![0] - c[k]![0]) * t) / N, from + (c[k]![1] + (c[l]![1] - c[k]![1]) * t) / N], v[k]! >= 0]);
        }
        for (let k = 0; k + 1 < cuts.length; k += 2) {
          const [a, b] = cuts[k]![1] ? [cuts[k]!, cuts[k + 1]!] : [cuts[k + 1]!, cuts[k]!];
          next.set(key(a[0]), [a[0], b[0]]);
        }
      }
    const loops: [number, number][][] = [];
    while (next.size) {
      let k: string = next.keys().next().value!;
      const loop: [number, number][] = [];
      for (let step = next.get(k); step; step = next.get(k)) {
        next.delete(k);
        loop.push(step[0]);
        k = key(step[1]);
      }
      if (loop.length > 20) loops.push(loop);
    }
    return loops;
  }

  /** The floe's edge: a lip of snow, a cliff of blue ice narrowing to a point far below, and icicles. */
  private cliffs(): THREE.Object3D[] {
    const { land, heights } = this.ground, out: THREE.Object3D[] = [], icicles: [number, number, number, number][] = [];
    const LEVELS = 13, cliffTex = this.tex("textures/glacier-cliff.webp", 1);
    const edgeHeight = (x: number, y: number) => {
      let best = -9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const k = this.ground.cell(x + i * 0.3, y + j * 0.3);
        if (land[k]! > 0.5) best = Math.max(best, heights[k]!);
      }
      return best > -9 ? best : 0;
    };
    for (const loop of this.coast()) {
      const pts = loop.filter((_, i) => i % 2 === 0), m = pts.length, pos: number[] = [], col: number[] = [], uv: number[] = [], index: number[] = [], c = new THREE.Color(), c2 = new THREE.Color();
      // Which way is out, at each point.
      const out2 = pts.map((p, i) => {
        const a = pts[(i + m - 3) % m]!, b = pts[(i + 3) % m]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[1] - a[1]) / l, y = -(b[0] - a[0]) / l;
        return land[this.ground.cell(p[0] + x * 0.4, p[1] + y * 0.4)]! > 0.5 ? [-x, -y] as const : [x, y] as const;
      });
      const top = pts.map(([x, y]) => edgeHeight(x, y));
      let round = 0;
      const along = pts.map((p, i) => (round += i ? Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0));
      for (let l = 0; l < LEVELS; l++)
        pts.forEach(([x, y], i) => {
          const n = rough(x * 0.55 + l * 0.13, y * 0.55 + l * 0.3), [ox, oy] = out2[i]!;
          let px = x, py: number, pz = y;
          if (l < 3) {
            const o = [-0.3, 0.16, 0.1][l]!;
            px += ox * o;
            pz += oy * o;
            py = top[i]! + [0.02, -0.1, -0.42][l]!;
          } else {
            const f = (l - 3) / (LEVELS - 4), k = 1 - Math.pow(f, 1.9) * 0.9, bulge = f < 0.95 ? (n - 0.5) * (1.3 + f * 2.4) : 0;
            px = x * k + ox * bulge;
            pz = y * k + oy * bulge;
            py = -0.5 - Math.pow(f, 0.85) * 15 * (0.65 + rough(x * 0.2, y * 0.2) * 0.75) + (f < 0.05 ? Math.min(0, top[i]! - 0.6) : 0);
          }
          pos.push(this.X(px), py, this.Z(pz));
          uv.push(along[i]! / 6, py / 6);
          if (l < 2) c.set("#f1f7fc");
          else c.set("#62b0dc").lerp(c2.set("#e6f6fd"), 0.35 + 0.35 * Math.sin(py * 1.6 + n * 5)).multiplyScalar(1 - 0.4 * (l / LEVELS));
          col.push(c.r, c.g, c.b);
        });
      for (let l = 0; l < LEVELS - 1; l++)
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m;
          if (Math.hypot(pts[j]![0] - pts[i]![0], pts[j]![1] - pts[i]![1]) > 1.5) continue;
          const a = l * m + i, b = l * m + j;
          index.push(a, b, a + m, b, b + m, a + m);
        }
      let g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g = g.toNonIndexed();
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: cliffTex, vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.5 }));
      mesh.receiveShadow = true;
      out.push(mesh);
      pts.forEach((p, i) => {
        if (i % 2 === 0 && hash(i, 3) > 0.5) icicles.push([p[0] + out2[i]![0] * 0.12, top[i]! - 0.3, p[1] + out2[i]![1] * 0.12, 0.35 + hash(i, 7) * 1.3]);
      });
    }
    const im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.08, 1, 5), plain("#d2eefb", { roughness: 0.2 }), icicles.length), m4 = new THREE.Matrix4(), down = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
    icicles.forEach(([x, y, z, h], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(this.X(x), y - h / 2, this.Z(z)), down, new THREE.Vector3(1, h, 1))));
    im.computeBoundingSphere();
    out.push(im);
    return out;
  }

  /** Two sledge grooves down each ice slide and on along its stream: they show which way it runs. */
  private grooves() {
    const b = this.shrine.board, m = new THREE.MeshBasicMaterial({ color: "#f4fbff", transparent: true, opacity: 0.75 }), done = new Set<string>();
    b.tiles.forEach((t, i) => {
      const d = slideDir(t), x = (i % b.width) - b.center.x, y = Math.floor(i / b.width) - b.center.y;
      if (!d || slideDir(this.ground.at(x - d[0], y - d[1]))) return;
      // The middle one of the slide's three lanes.
      const side = (s: number) => slideDir(this.ground.at(x + d[1] * s, y + d[0] * s));
      if (!side(1) || !side(-1) || done.has(`${x},${y}`)) return;
      done.add(`${x},${y}`);
      for (const s of [-0.45, 0.45]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 60; k++) {
          const f = -1.4 + (k / 60) * 5.4, px = x + d[0] * f + Math.abs(d[1]) * s, py = y + d[1] * f + Math.abs(d[0]) * s;
          pts.push(new THREE.Vector3(this.X(px), this.ground.height(px, py) + 0.03, this.Z(py)));
        }
        this.root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.04, 5), m));
      }
    });
  }

  /** The cut ice, sledges, horns and steps: one piece on every tile the rules have something standing on, and firs along the coast. */
  private dress() {
    const G = this.ground, b = this.shrine.board, R = b.center.x;
    const set: Record<string, Spot[]> = { stack: [], horn: [], blocks: [], lump: [], sledge: [], steps: [] };
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const t = G.at(x, y);
        if (t !== Tile.Wall && t !== Tile.Rock) continue;
        const s = hash(x, y), at = { x: this.X(x), z: this.Z(y), y: (G.isHigh(x, y) ? G.high : 0) - 0.06 };
        if (t === Tile.Wall) {
          let cut = false;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && G.at(x + i, y + j) === Tile.Wall) cut = true;
          if (cut) set.stack!.push({ ...at, yaw: Math.floor(s * 4) * (Math.PI / 2), sx: 1.04, sy: 1.75 + s * 0.3, sz: 1.04 });
          else set.horn!.push({ ...at, yaw: s * 6, sx: 1.35, sy: 2.4 + s * 0.6, sz: 1.35 });
          continue;
        }
        const kind = Math.floor(hash(x * 7 + 1, y * 3) * 3);
        if (kind === 0) set.sledge!.push({ ...at, yaw: s * 3, sx: 1.05, sy: 0.85, sz: 1.5 });
        else if (kind === 1) set.lump!.push({ ...at, yaw: s * 6, sx: 1.4, sy: 0.75, sz: 1.3 });
        else set.blocks!.push({ ...at, yaw: s * 6, sx: 1.25, sy: 0.95, sz: 1.2 });
      }
    for (const f of G.flights) set.steps!.push({ x: this.X(f.x), z: this.Z(f.y), y: -0.02, yaw: Math.atan2(-f.dx, -f.dy), sx: f.wide, sy: G.high + 0.04, sz: f.deep + 0.12 });
    const stand = { stack: blocks(3), horn, blocks: blocks(1), lump: mound, sledge: blocks(1), steps };
    for (const [name, spots] of Object.entries(set)) plantMany(this.root, spots, `glacier/${name}`, stand[name as keyof typeof stand], this.load, { shadow: true });
    // Firs just inside the coast, away from the south side where they would stand in front of the players.
    const firs: Spot[][] = [[], [], []];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2 + 0.03, pick = hash(i, 5);
      let r = R + 3;
      while (r > 5 && G.at(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)) === Tile.Edge) r -= 0.25;
      const x = Math.cos(a) * (r + 0.45), y = Math.sin(a) * (r + 0.45);
      if (pick < 0.3 || r < 12 || y > R * 0.36 || G.land[G.cell(x, y)]! < 0.5 || G.ice[G.cell(x, y)]! > 0.1) continue;
      let near = false;
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if ([Tile.Wall, Tile.Stair].includes(G.at(Math.round(x) + u, Math.round(y) + v))) near = true;
      if (near) continue;
      const size = 1.3 + hash(i, 2) * 1.5;
      firs[Math.floor(hash(i, 9) * 3)]!.push({ x: this.X(x), z: this.Z(y), y: G.height(x, y) - 0.08, yaw: i, sx: size * 0.72, sy: size, sz: size * 0.72 });
    }
    ["fir-small", "fir-medium", "fir-tall"].forEach((n, i) => plantMany(this.root, firs[i]!, `nature/${n}`, fir, this.load, { shadow: true }));
  }

  /** The glacier the floe broke from, to the north: an ice front, a river of ice between two peaks, and the cutters' lodge. Scenery: nobody can go there. */
  private glacier() {
    const R = (this.shrine.board.width - 1) / 2, near = -R - 4, scale = R / 23, wide = 92 * scale, deep = 46 * scale;
    const GW = this.low ? 90 : 130, GD = this.low ? 40 : 60, FRONT = 14, pos: number[] = [], index: number[] = [];
    const front = (u: number) => 0.06 + 0.1 * rough((u - 0.5) * wide * 0.13 + 3, 1.7) + 0.035 * noise((u - 0.5) * wide * 0.7, 4) + 0.18 * Math.pow(Math.abs(u - 0.5) * 2, 2);
    // The lodge and its yard of cut ice stand on ground levelled for them.
    const lx = 14 * scale, lz = near - 12 * scale, bank = 5.2;
    const rise = (u: number, s: number, v: number) => {
      const x = (u - 0.5) * wide, tongue = 1 - smooth(0.05, 0.24, Math.abs(u - 0.5 + 0.02 * Math.sin(v * 7)));
      const crevasses = Math.abs(Math.sin(v * 34 + Math.sin(x * 0.35) * 1.1)) * 0.9 * tongue * smooth(0.04, 0.12, s);
      const slopes = (1 - tongue) * (rough(x * 0.11 + 20, v * 4.5) * 20 * smooth(0.16, 0.85, s) + noise(x * 0.4, v * 16) * 3.2 * smooth(0.12, 0.3, s));
      const peak = (at: number, w: number, back: number, h: number) => h * Math.exp(-(((u - at) / w) ** 2 + ((v - back) / 0.3) ** 2));
      const free = 2.4 + s * 13 - crevasses + slopes + (peak(0.27, 0.11, 0.85, 26) + peak(0.76, 0.12, 0.8, 21)) * (0.7 + rough(x * 0.25, v * 9) * 0.6) * smooth(0.05, 0.4, s);
      const yard = 1 - smooth(4.2, 8.5, Math.hypot(x - lx, near - v * deep - lz));
      return free + (bank - free) * yard;
    };
    for (let j = 0; j <= GD + FRONT; j++)
      for (let i = 0; i <= GW; i++) {
        const u = i / GW, x = (u - 0.5) * wide, f0 = front(u);
        if (j < FRONT) {
          const f = j / FRONT, bulge = (rough(x * 0.22 + f * 1.2, f * 3.2 + 9) - 0.5) * 4.5 - (1 - f) * 2.5 + (noise(x * 0.9, f * 7) - 0.5) * 1.1;
          pos.push(x * (0.86 + 0.14 * f), -17 + f * 19.4, near - f0 * deep + bulge * (1 - f * f * f * 0.8));
        } else {
          const s = Math.pow((j - FRONT) / GD, 1.35) * (1 - f0);
          pos.push(x, rise(u, s, f0 + s), near - (f0 + s) * deep);
        }
      }
    for (let j = 0; j < GD + FRONT; j++)
      for (let i = 0; i < GW; i++) {
        const k = j * (GW + 1) + i;
        index.push(k, k + 1, k + GW + 1, k + 1, k + GW + 2, k + GW + 1);
      }
    let g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g = g.toNonIndexed();
    g.computeVertexNormals();
    const p = g.attributes.position!, up = g.attributes.normal!, col = new Float32Array(p.count * 3), c = new THREE.Color(), c2 = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), tongue = 1 - smooth(0.07, 0.2, Math.abs(x / wide)), flat = up.getY(i);
      if (y < 2.3) c.set("#58aede").lerp(c2.set("#d3effa"), (0.5 + 0.5 * Math.sin(y * 1.25 + rough(x * 0.16, y * 0.25) * 7)) * 0.75);
      else {
        c.set("#f2f8fc").lerp(c2.set("#71859b"), smooth(0.62, 0.45, flat) * (1 - tongue) * 0.85);
        c.lerp(c2.set("#7cc4e6"), tongue * smooth(0.97, 0.75, flat) * 0.8);
      }
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.root.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, side: THREE.DoubleSide })));
    /** The height of the slope at a place on it. */
    const slope = (x: number, z: number) => {
      const u = x / wide + 0.5, v = (near - z) / deep;
      return rise(u, Math.max(0, v - front(u)), v);
    };
    const cabin = lodge();
    cabin.position.set(lx - 0.6, bank - 0.05, lz - 0.8);
    cabin.rotation.y = -0.35;
    cabin.scale.setScalar(1.35);
    this.root.add(cabin);
    plantMany(this.root, [[3.3, 0.6], [3.4, 1.8], [2.2, 2.6]].map(([x, z], i) => ({ x: lx + x!, z: lz + z!, y: bank - 0.05, yaw: i * 0.3, sx: 1.1, sy: 1.5 + (i % 2) * 0.3, sz: 1.1 })), "glacier/stack", blocks(3), this.load, { shadow: true });
    plantMany(this.root, [{ x: lx - 3.6, z: lz + 1.9, y: bank - 0.03, yaw: 1.1, sx: 1.2, sy: 0.95, sz: 1.7 }], "glacier/sledge", blocks(1), this.load, { shadow: true });
    const woods: Spot[] = [];
    for (let i = 0; i < (this.low ? 22 : 40); i++) {
      const x = (hash(i, 1) - 0.5) * wide * 0.72, z = near - (8 + hash(i, 2) * 8) * scale, y = slope(x, z), size = 2.6 + hash(i, 4) * 2.2;
      if (Math.abs(x) < 9 * scale || Math.hypot(x - lx, z - lz) < 7 || (near - z) / deep < front(x / wide + 0.5) + 0.02) continue;
      woods.push({ x, z, y: y - 0.25, yaw: i, sx: size * 0.72, sy: size, sz: size * 0.72 });
    }
    plantMany(this.root, woods, "nature/fir-tall", fir, this.load, { shadow: false });
    // Smaller floes adrift round the coast.
    for (let i = 0; i < 9; i++) {
      const a = 2.6 + i * 0.55, r = R + 7 + hash(i, 4) * 9, s = 2 + hash(i, 6) * 2.6;
      const floe = makeIsland({ rx: s, rz: s * (0.7 + hash(i, 7) * 0.4), depth: s * 1.7, squareness: 2.6, seed: i * 7 + 3, lobes: 0.4, spires: 0, grass: "#f1f7fc", soil: "#bfe4f4", rock: "#5fb0dc", segments: 40, rings: 16 });
      floe.position.set(Math.cos(a) * r * 1.15, -3 - hash(i, 8) * 4, Math.abs(Math.sin(a) * r) * (i % 2 ? 1 : -0.3) + 4);
      this.root.add(floe);
    }
  }
}
