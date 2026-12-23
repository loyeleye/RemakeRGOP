// The hillside observatory (the new Sundial Court): a sunken marble dial, a paved court with bronze hour lines, garden
// terraces with stairs let into them, and a great bronze ring that turns over the fire and casts the two shadows.
//
// The shadows aren't laid on the floor. Every material here is told where they lie and darkens whatever stands in
// them, so they run down a terrace's face, over its steps and across a bench. Nothing here changes play: the tiles a
// shadow blocks are the rules' own (sundialTiles in game.ts).
//
// Models come from models/sundial-court. Until one is in (or if it can't be had) a plain shape stands there.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Tile, type Board } from "../engine/board.js";
import { SUNDIAL_FROM, sundialStep } from "../engine/game.js";
import { contourLoops } from "./contour.js";
import { plantMany, type Spot } from "./garden.js";
import type { LoadModel } from "./litCircle.js";

/** How high the terraces stand over the court, and how far the dial is sunk below it. */
export const TERRACE_Y = 1.25, DIAL_Y = -0.42;
/** How many ticks before the shadows swing their next place shows. */
const WARN = 5;

type P = readonly [number, number];
type Load = (path: string, repeat: number) => THREE.Texture;

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth noise, 0 to 1. */
const noise = (x: number, y: number): number => {
  const at = (px: number, py: number) => {
    const a = Math.floor(px), b = Math.floor(py), f = (t: number) => t * t * (3 - 2 * t), p = f(px - a), q = f(py - b);
    return (hash(a, b) * (1 - p) + hash(a + 1, b) * p) * (1 - q) + (hash(a, b + 1) * (1 - p) + hash(a + 1, b + 1) * p) * q;
  };
  return at(x, y) * 0.55 + at(x * 2.1 + 9, y * 2.1) * 0.3 + at(x * 4.3, y * 4.3 + 7) * 0.15;
};

const area = (L: P[]) => L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

const PAVING = `
#ifdef GROUND
  float r = length(vWP.xz), ang = atan(vWP.z, vWP.x);
  float blur = fwidth(vWP.x) + fwidth(vWP.z), fine = 1.0 - smoothstep(0.12, 0.45, blur);
  vec3 bronze = vec3(0.50, 0.29, 0.075);
  #if GROUND == 2
    float paved = smoothstep(0.42, 0.58, texture2D(uPaved, vWP.xz / uSpan + 0.5).r);
    vec2 slab = vWP.xz + 0.5, cell = floor(slab), in1 = min(fract(slab), 1.0 - fract(slab));
    float joint = smoothstep(0.015, 0.05, min(in1.x, in1.y));
    vec3 flag = texture2D(uMarble, vWP.xz * 0.21 + cell * 0.37).rgb * (0.90 + 0.12 * h21(cell)) * mix(1.0, mix(0.62, 1.0, joint), fine) * vec3(0.80, 0.74, 0.68);
    diffuseColor.rgb = mix(diffuseColor.rgb, flag, paved);
  #else
    // Slabs laid in rings round the fire, each ring's joints falling half a slab from the last one's.
    float wide = GROUND == 1 ? 1.45 : 1.12, from = GROUND == 1 ? uDial : 0.0;
    float k = floor((r - from) / wide), n = 8.0 * max(1.0, floor((from + k * wide + 0.5 * wide) * 6.2832 / 1.7 / 8.0 + 0.5));
    float u = (ang / 6.2832 + 1.0) * n + 0.5 * mod(k, 2.0), dr = fract((r - from) / wide), du = fract(u);
    float gap = min(min(dr, 1.0 - dr) * wide, min(du, 1.0 - du) * 6.2832 * r / n);
    diffuseColor.rgb *= (0.90 + 0.13 * h21(vec2(mod(floor(u), n), k + 7.0))) * mix(1.0, mix(0.6, 1.0, smoothstep(0.012, 0.05, gap)), fine);
    // The eight hours: how far along the nearest one's line, and how far to its side.
    float off = mod(ang + 0.3927, 0.7854) - 0.3927, along = r * cos(off), side = abs(r * sin(off)), metal = 0.0;
    #if GROUND == 1
      float lane = 1.0 - smoothstep(0.93, 0.95, side);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.80, 0.74), lane);
      metal = (1.0 - smoothstep(0.045, 0.07, abs(side - 0.92))) + (1.0 - smoothstep(0.24, 0.27, side + abs(mod(along - uDial, 1.45) - 0.72)));
      metal += 1.0 - smoothstep(0.07, 0.10, abs(r - uCourt));
    #else
      diffuseColor.rgb *= vec3(0.93, 0.91, 1.0);
      for (int i = 0; i < 3; i++) metal += 1.0 - smoothstep(0.05, 0.08, abs(r - (i == 0 ? 2.9 : i == 1 ? uDial - 1.5 : uDial - 0.75)));
      float tick = mod(ang + 0.07854, 0.15708) - 0.07854;
      metal += (1.0 - smoothstep(0.03, 0.05, abs(r * sin(tick)))) * step(uDial - 1.5, r) * step(r, uDial - 1.1);
      metal += (1.0 - smoothstep(0.07, 0.09, side)) * step(uDial - 1.5, r) * step(r, uDial - 0.75);
      metal += (1.0 - smoothstep(0.0, 0.03, side - 0.34 * (uDial - 1.7 - along) / (uDial - 4.9))) * step(3.2, along) * step(along, uDial - 1.7);
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, bronze, clamp(metal, 0.0, 1.0));
  #endif
#endif
`;

/** Darkens what lies in a shadow: crisp by the dial, a little wider and softer farther out. The next place is a dashed outline. */
const SHADOW = `
  for (int i = 0; i < 2; i++) {
    if (i == 1 && uSoon <= 0.0) break;
    float a = i == 0 ? uTurn.x : uTurn.y;
    vec2 d = vec2(cos(a), sin(a));
    float al = abs(dot(vWP.xz, d)), ac = abs(dot(vWP.xz, vec2(-d.y, d.x)));
    float w = 0.6 + max(0.0, al - 7.0) * 0.012, starts = smoothstep(uFrom - 0.15, uFrom + 0.05, al);
    if (i == 0) gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.15, 0.13, 0.30), smoothstep(w + 0.06 + al * 0.005, w - 0.08, ac) * starts);
    else gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.16, 0.10, 0.36), uSoon * starts * (1.0 - smoothstep(0.05, 0.12, abs(ac - w))) * step(0.42, fract(al * 0.8)));
  }
`;

/** A plain marble drum with a slate dome, for the big observatory until its model is in. */
function domed() {
  const g = new THREE.Group(), marble = new THREE.MeshStandardMaterial({ color: "#d9cdd6", roughness: 0.85 }), slate = new THREE.MeshStandardMaterial({ color: "#5b6596", roughness: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ color: "#b8832f", metalness: 0.5, roughness: 0.4 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, y: number) => { const p = new THREE.Mesh(geo, m); p.position.y = y; g.add(p); };
  add(new THREE.CylinderGeometry(3.7, 3.9, 0.5, 40), marble, 0.25);
  add(new THREE.CylinderGeometry(3.4, 3.5, 4, 40), marble, 2);
  add(new THREE.CylinderGeometry(3.8, 3.5, 0.45, 40), marble, 4.1);
  add(new THREE.CylinderGeometry(3.5, 3.5, 0.4, 40), gold, 4.5);
  add(new THREE.SphereGeometry(3.35, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), slate, 4.6);
  add(new THREE.SphereGeometry(0.35, 14, 10), gold, 8.2);
  return g;
}

export class ObservatoryView {
  readonly root = new THREE.Group();
  private ring = new THREE.Group();
  /** Where the shadows lie now and where they fall next (angles), and how strongly the next place shows. */
  private turn = { value: new THREE.Vector2() };
  private soon = { value: 0 };
  private from = { value: SUNDIAL_FROM - 0.5 };
  private dial: number;
  private last = -1;
  /** Still pieces, by material: each material's are drawn as one mesh. */
  private still = new Map<THREE.Material, THREE.BufferGeometry[]>();

  constructor(private b: Board, private period: number, private low: boolean, private ledged: Set<number>, tex: Load, private load: LoadModel) {
    const four = this.dialRadius() > 7;
    this.dial = this.dialRadius() + 0.15;
    const plan = { uDial: { value: this.dial }, uCourt: { value: four ? 13.1 : 11.2 }, uSpan: { value: b.width + 4 }, uPaved: { value: this.pavedMap() }, uMarble: { value: tex("textures/sundial-marble.webp", 1) } };
    const ground = (kind: number, map: THREE.Texture) => this.lit(new THREE.MeshStandardMaterial({ map, color: kind === 2 ? "#ffffff" : "#e2d8d0", roughness: 0.9 }), kind, plan);
    const marble = (repeat: number) => tex("textures/sundial-marble.webp", repeat);
    const court = ground(1, marble(0.21)), dialFace = ground(0, marble(0.21)), lawn = ground(2, tex("textures/sundial-lawn.webp", 0.17));
    const wall = this.lit(new THREE.MeshStandardMaterial({ map: tex("textures/sundial-wall.webp", 0.3), color: "#efe4dc", roughness: 0.9 }));
    const pale = this.plain("#d9ccc2"), stone = this.lit(new THREE.MeshStandardMaterial({ map: marble(0.3), color: "#dccfc6", roughness: 0.85 }));

    const land = this.loops((x, y) => this.tile(x, y) !== undefined, 0.95, false), high = this.loops((x, y) => this.high(x, y), 0.75, true);
    // The court, with the dial let into it.
    const flat = this.shapes(land), hole = new THREE.Path();
    hole.absarc(0, 0, this.dial, 0, Math.PI * 2);
    flat[0]!.holes.push(hole);
    this.slab(flat, 0, 0.7, court, wall);
    this.slab(this.shapes(high), TERRACE_Y, TERRACE_Y, lawn, wall);
    const disc = new THREE.CircleGeometry(this.dial, 96).rotateX(-Math.PI / 2);
    this.flatUv(disc);
    this.put(disc, dialFace, 0, DIAL_Y, 0);
    // One round step down to it, its rim bound in bronze.
    const inner = this.plain("#e3d8d4", { side: THREE.BackSide }), bronze = this.plain("#b8832f", { metalness: 0.55, roughness: 0.35, emissive: "#3a2206" });
    this.put(new THREE.CylinderGeometry(this.dial, this.dial, -DIAL_Y / 2, 96, 1, true), inner, 0, DIAL_Y / 4, 0);
    this.put(new THREE.CylinderGeometry(this.dial - 0.45, this.dial - 0.45, -DIAL_Y / 2, 96, 1, true), inner, 0, DIAL_Y * 0.75, 0);
    this.put(new THREE.RingGeometry(this.dial - 0.45, this.dial, 96).rotateX(-Math.PI / 2), pale, 0, DIAL_Y / 2, 0);
    this.put(new THREE.TorusGeometry(this.dial + 0.1, 0.07, 6, 120).rotateX(Math.PI / 2), bronze, 0, 0.03, 0);

    this.edges(land, high, pale);
    this.rock(land);
    this.stairs(stone, pale);
    this.pieces();
    this.greatRing(bronze);
    this.hill(four, wall);
    this.flush();
    this.root.add(this.ring);
  }

  // ---------------------------------------------------------------- the board

  private tile(x: number, y: number): Tile | undefined {
    const p = { x: this.b.center.x + x, y: this.b.center.y + y }, t = this.b.tile(p);
    return t === Tile.Edge || !this.b.inside(p) ? undefined : t;
  }
  private high(x: number, y: number) {
    const c = this.b.center;
    return this.tile(x, y) === Tile.High || this.ledged.has((c.y + y) * this.b.width + c.x + x);
  }
  private height(x: number, y: number) {
    return this.high(x, y) ? TERRACE_Y : this.tile(x, y) === Tile.Low ? DIAL_Y : 0;
  }
  private each(use: (x: number, y: number, t: Tile) => void) {
    const c = this.b.center;
    for (let y = -c.y; y < this.b.height - c.y; y++) for (let x = -c.x; x < this.b.width - c.x; x++) { const t = this.tile(x, y); if (t !== undefined) use(x, y, t); }
  }
  /** How far out the sunken tiles run. */
  private dialRadius() {
    let r = 0;
    this.each((x, y, t) => { if (t === Tile.Low) r = Math.max(r, Math.hypot(x, y)); });
    return r;
  }
  /** Which of the terraces' ground is flagged: a walk along the ledge and by the stairs, and from there to each start. */
  private pavedMap() {
    const W = this.b.width + 4, data = new Uint8Array(W * W * 4), at = this.b.center;
    const starts: P[] = [];
    // A guild starts in the middle of a side: straight out from the fire, two thirds of the way up its terrace.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const out = [...Array(at.x).keys()].filter((n) => this.high(dx * n, dy * n));
      if (out.length > 4) starts.push([dx * (out[0]! + 5), dy * (out[0]! + 5)]);
    }
    this.each((x, y) => {
      const fill = () => data.fill(255, ((y + at.y + 2) * W + x + at.x + 2) * 4, ((y + at.y + 2) * W + x + at.x + 2) * 4 + 4);
      if (!this.high(x, y)) return void fill();
      let d = 9;
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (this.tile(x + i, y + j) !== undefined && !this.high(x + i, y + j)) d = Math.min(d, Math.hypot(i, j));
      const walk = starts.some(([a, c]) => Math.hypot(x - a, y - c) <= 2.9 || (c === 0 ? Math.abs(y) <= 1 && x * a > 0 && Math.abs(x) < Math.abs(a) : Math.abs(x) <= 1 && y * c > 0 && Math.abs(y) < Math.abs(c)));
      if (d <= 2.3 || walk) fill();
    });
    // A tile of lawn with flags most of the way round it is flagged too, so no odd tufts are left between walks.
    const was = data.slice();
    this.each((x, y) => {
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (was[((y + j + at.y + 2) * W + x + i + at.x + 2) * 4]) n++;
      if (n >= 5) data.fill(255, ((y + at.y + 2) * W + x + at.x + 2) * 4, ((y + at.y + 2) * W + x + at.x + 2) * 4 + 4);
    });
    const t = new THREE.DataTexture(data, W, W);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  // ---------------------------------------------------------------- materials

  /** Lets the sundial's shadows fall on a material. `kind` lays paving on it too: 0 the dial, 1 the court, 2 the terraces. */
  private lit<M extends THREE.MeshStandardMaterial>(m: M, kind?: number, plan: Record<string, THREE.IUniform> = {}): M {
    if (kind !== undefined) m.defines = { ...m.defines, GROUND: kind };
    const own = { uTurn: this.turn, uSoon: this.soon, uFrom: this.from, ...plan };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, own);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <project_vertex>", `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        vWP = (modelMatrix * q).xyz; }`);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>
          varying vec3 vWP; uniform vec2 uTurn; uniform float uSoon, uFrom, uDial, uCourt, uSpan; uniform sampler2D uPaved, uMarble;
          float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>\n${PAVING}`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${SHADOW}`);
    };
    m.customProgramCacheKey = () => "observatory";
    return m;
  }
  private plain(color: string, o: THREE.MeshStandardMaterialParameters = {}) {
    return this.lit(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }));
  }

  // ---------------------------------------------------------------- shapes

  private put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, turn = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2));
    if (turn) g.rotateY(turn);
    g.translate(x, y, z);
    if (!this.still.has(mat)) this.still.set(mat, []);
    this.still.get(mat)!.push(g);
  }
  private flush() {
    for (const [mat, geos] of this.still) {
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    }
    this.still.clear();
  }
  private flatUv(g: THREE.BufferGeometry) {
    const p = g.attributes.position!, uv = g.attributes.uv!;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
  }

  /** A patch of tiles as smooth outlines. Beside a stair the edge keeps to the tiles, so the flight sits square in it. */
  private loops(mask: (x: number, y: number) => boolean, soft: number, square: boolean): P[][] {
    const res = 4, half = Math.max(this.b.center.x, this.b.center.y) + 2, n = half * 2 * res, o = -half + 0.5 / res;
    const hard = new Float32Array((n + 1) * (n + 1)), near = new Float32Array(hard.length);
    const stairs: P[] = [];
    this.each((x, y, t) => { if (t === Tile.Stair) stairs.push([x, y]); });
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = o + i / res, y = o + j / res;
      hard[j * (n + 1) + i] = mask(Math.round(x), Math.round(y)) ? 1 : 0;
      if (square) {
        let d = 9;
        for (const [sx, sy] of stairs) d = Math.min(d, Math.max(Math.abs(x - sx), Math.abs(y - sy)));
        near[j * (n + 1) + i] = Math.min(1, Math.max(0, 2.6 - d));
      }
    }
    const r = Math.ceil(soft * res * 2.2), G = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * (soft * res * 0.6) ** 2))), S = G.reduce((a, v) => a + v, 0);
    const pass = (src: Float32Array, step: number, along: (k: number) => number) => {
      const out = new Float32Array(src.length);
      for (let k = 0; k < src.length; k++) {
        const at = along(k);
        let v = 0;
        for (let i = -r; i <= r; i++) v += src[k + (Math.min(n, Math.max(0, at + i)) - at) * step]! * G[i + r]!;
        out[k] = v / S;
      }
      return out;
    };
    const smooth = pass(pass(hard, 1, (k) => k % (n + 1)), n + 1, (k) => Math.floor(k / (n + 1)));
    const f = (x: number, y: number) => {
      const i = Math.round((x - o) * res), j = Math.round((y - o) * res);
      if (i < 0 || j < 0 || i > n || j > n) return -0.5;
      const k = j * (n + 1) + i;
      return smooth[k]! * (1 - near[k]!) + hard[k]! * near[k]! - 0.5 + 1e-5;
    };
    return contourLoops(f, o, o, o + n / res, o + n / res, 1 / res).filter((l) => l.length > 12).map((l) => l.map((p) => [p.x, p.y] as const));
  }

  /** Loops as filled shapes: the biggest one's direction is the outside, and those that run the other way are holes. */
  private shapes(loops: P[][]): THREE.Shape[] {
    const areas = loops.map(area), out = Math.sign(areas.reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0));
    const inside = (p: P, L: P[]) => {
      let yes = false;
      for (let i = 0, j = L.length - 1; i < L.length; j = i++) {
        const a = L[i]!, c = L[j]!;
        if (a[1] > p[1] !== c[1] > p[1] && p[0] < ((c[0] - a[0]) * (p[1] - a[1])) / (c[1] - a[1]) + a[0]) yes = !yes;
      }
      return yes;
    };
    const vec = (L: P[]) => L.map(([x, z]) => new THREE.Vector2(x, z));
    return loops.filter((_, i) => Math.sign(areas[i]!) === out).sort((a, c) => Math.abs(area(c)) - Math.abs(area(a))).map((L) => {
      const s = new THREE.Shape(vec(L));
      loops.forEach((h, i) => { if (Math.sign(areas[i]!) !== out && inside(h[0]!, L)) s.holes.push(new THREE.Path(vec(h))); });
      return s;
    });
  }

  private slab(shapes: THREE.Shape[], y: number, deep: number, top: THREE.Material, side: THREE.Material) {
    for (const s of shapes) {
      const g = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 96 });
      g.rotateX(Math.PI / 2).translate(0, y, 0);
      const p = g.attributes.position!, n = g.attributes.normal!, uv = g.attributes.uv!;
      const parts = [[], []] as number[][];
      for (let i = 0; i < p.count; i += 3) {
        const flat = Math.abs(n.getY(i)) > 0.5;
        for (let k = i; k < i + 3; k++) {
          if (flat) uv.setXY(k, p.getX(k), -p.getZ(k));
          else uv.setXY(k, Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? p.getZ(k) : p.getX(k), p.getY(k));
          parts[flat ? 0 : 1]!.push(k);
        }
      }
      parts.forEach((ix, k) => {
        const part = g.clone();
        part.clearGroups();
        part.setIndex(ix);
        this.put(part, k ? side : top, 0, 0, 0);
      });
    }
  }

  // ---------------------------------------------------------------- what stands on it

  /** Coping along the terraces' ledges, a balustrade where the court meets the sky, and a clipped hedge where a terrace does. */
  private edges(land: P[][], high: P[][], pale: THREE.Material) {
    const about = (p: P, far: number, test: (x: number, y: number) => boolean) => {
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (test(Math.round(p[0] + i * far), Math.round(p[1] + j * far))) return true;
      return false;
    };
    const sky = (x: number, y: number) => this.tile(x, y) === undefined, raised = (x: number, y: number) => this.high(x, y);
    const step = (x: number, y: number) => this.tile(x, y) === Tile.Stair;
    for (const L of high) {
      const pos: number[] = [], N = L.length, w = 0.17, y = TERRACE_Y - 0.02, h = 0.1;
      const quad = (a: number[], c: number[], d: number[], e: number[]) => pos.push(...a, ...c, ...d, ...c, ...e, ...d);
      const side = (a: P, c: P): P => { const x = c[1] - a[1], z = a[0] - c[0], l = Math.hypot(x, z) || 1; return [(x / l) * w, (z / l) * w]; };
      for (let i = 0; i < N; i++) {
        const p = L[i]!, q = L[(i + 1) % N]!;
        if (about(p, 0.95, sky) || about([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], 0.2, step)) continue;
        const n1 = side(L[(i + N - 1) % N]!, q), n2 = side(p, L[(i + 2) % N]!);
        const v = (at: P, n: P, s: number, up: number) => [at[0] + n[0] * s, up, at[1] + n[1] * s];
        quad(v(p, n1, 1, y + h), v(p, n1, -1, y + h), v(q, n2, 1, y + h), v(q, n2, -1, y + h));
        for (const s of [1, -1]) quad(v(p, n1, s, y - 0.06), v(p, n1, s, y + h), v(q, n2, s, y - 0.06), v(q, n2, s, y + h));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      (pale as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      if (pos.length) this.put(g, pale, 0, 0, 0);
    }
    const rails: Spot[] = [], hedges: Spot[] = [];
    for (const L of land) {
      this.along(L, (p) => !about(p, 0.7, raised), 1.9, 0.12, (x, z, yaw, len) => rails.push({ x, z, yaw, sx: len + 0.12, sy: 0.85, sz: 0.36 }));
      this.along(L, (p) => about(p, 0.7, raised), 1.25, 0.25, (x, z, yaw, len) => hedges.push({ x, y: TERRACE_Y - 0.05, z, yaw, sx: len + 0.24, sy: 0.6, sz: 0.62 }));
    }
    this.many(rails, "balustrade", "#efe6ea");
    this.many(hedges, "hedge", "#4f8f3c");
  }

  /** Lays pieces about `want` long end to end along the stretches of a loop where `ok` holds, `inset` in from its line. */
  private along(L: P[], ok: (p: P) => boolean, want: number, inset: number, use: (x: number, z: number, yaw: number, len: number) => void) {
    const N = L.length, start = L.findIndex((p, i) => ok(p) && !ok(L[(i + N - 1) % N]!)), sign = Math.sign(area(L));
    let run: P[] = [];
    const lay = () => {
      const at = [0];
      for (let i = 1; i < run.length; i++) at.push(at[i - 1]! + Math.hypot(run[i]![0] - run[i - 1]![0], run[i]![1] - run[i - 1]![1]));
      const long = at[at.length - 1] ?? 0, n = Math.max(1, Math.round(long / want));
      if (long < 0.7) return;
      const point = (d: number): P => {
        let i = 1;
        while (i < at.length - 1 && at[i]! < d) i++;
        const t = (d - at[i - 1]!) / (at[i]! - at[i - 1]! || 1), a = run[i - 1]!, c = run[i]!;
        return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
      };
      for (let k = 0; k < n; k++) {
        const a = point((k / n) * long), c = point(((k + 1) / n) * long), dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
        use((a[0] + c[0]) / 2 - (dz / l) * inset * sign, (a[1] + c[1]) / 2 + (dx / l) * inset * sign, Math.atan2(-dz, dx), l);
      }
    };
    for (let i = 0; i <= N; i++) {
      const p = L[(Math.max(0, start) + i) % N]!;
      if (ok(p) && (i < N || start < 0)) run.push(p);
      else if (run.length) { lay(); run = []; }
    }
    if (run.length > 1) lay();
  }

  /** A kit model stood in many places, taking the sundial's shadows. */
  private many(spots: Spot[], name: string, color: string, standIn?: () => THREE.Object3D) {
    const box = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
    plantMany(this.root, spots, `sundial-court/${name}`, standIn ?? box, this.load, { shadow: true, dress: (m) => this.lit(m.clone() as THREE.MeshStandardMaterial) });
  }

  /** The rock the hill stands on, hanging into the sky below the court's own outline. */
  private rock(land: P[][]) {
    const big = land.reduce((a, c) => (Math.abs(area(c)) > Math.abs(area(a)) ? c : a)), pts = big.filter((_, i) => i % (this.low ? 4 : 2) === 0), N = pts.length, levels = 15;
    const pos: number[] = [], col: number[] = [], ix: number[] = [], c = new THREE.Color();
    for (let l = 0; l < levels; l++) {
      const f = l / (levels - 1);
      pts.forEach(([x, z]) => {
        const n = noise(x * 0.33 + l * 0.31, z * 0.33), k = l ? Math.max(0.03, 1 - Math.pow(f, 1.5) * 0.93) * (1 + (n - 0.5) * 0.34 * Math.min(1, l / 2)) : 1;
        pos.push(x * k, l ? -0.6 - Math.pow(f, 0.9) * 17 * (0.72 + noise(x * 0.16, z * 0.16) * 0.6) : -0.5, z * k);
        c.set(l < 2 ? "#6f9a48" : "#c9b6ac").multiplyScalar(0.72 + n * 0.5);
        col.push(c.r, c.g, c.b);
      });
    }
    for (let l = 0; l < levels - 1; l++) for (let i = 0; i < N; i++) { const a = l * N + i, d = l * N + ((i + 1) % N); ix.push(a, d, a + N, d, d + N, a + N); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(ix);
    const m = new THREE.Mesh(g.toNonIndexed(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 1 }));
    m.geometry.computeVertexNormals();
    this.root.add(m);
  }

  /** Six marble treads over the two tiles of each flight, each with a pale lip. */
  private stairs(stone: THREE.Material, pale: THREE.Material) {
    this.each((x, y, t) => {
      if (t !== Tile.Stair) return;
      const stair = (n: number, dx: number, dy: number) => this.tile(x + dx * n, y + dy * n) === Tile.Stair;
      const low = (n: number, dx: number, dy: number) => { const q = this.tile(x + dx * n, y + dy * n); return q === Tile.Floor || q === Tile.Low; };
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const foot = stair(1, dx, dy) && this.high(x + 2 * dx, y + 2 * dy) && low(-1, dx, dy);
        if (!foot && !(this.high(x + dx, y + dy) && stair(-1, dx, dy) && low(-2, dx, dy))) continue;
        for (let k = 0; k < 3; k++) {
          const h = (TERRACE_Y * ((foot ? 0 : 3) + k + 1)) / 6.02, at = -0.333 + k / 3;
          this.put(new THREE.BoxGeometry(dx ? 0.335 : 1, h, dy ? 0.335 : 1), stone, x + dx * at, h / 2, y + dy * at);
          this.put(new THREE.BoxGeometry(dx ? 0.09 : 1, 0.05, dy ? 0.09 : 1), pale, x + dx * (at - 0.13), h + 0.012, y + dy * (at - 0.13));
        }
        break;
      }
    });
  }

  /** The watch-houses, the tall hedges of the angle spots, benches round the dial, telescopes on the look-outs and urns on the lawns. */
  private pieces() {
    const houses: Spot[] = [], tall: Spot[] = [], benches: Spot[] = [], scopes: Spot[] = [], urns: Spot[] = [], done = new Set<string>();
    this.each((x, z, t) => {
      const y = this.height(x, z), r = Math.hypot(x, z);
      if (t === Tile.Wall && !done.has(`${x},${z}`)) {
        const block = [0, 1, 2].flatMap((j) => [0, 1, 2].map((i) => [x + i, z + j] as const));
        if (block.every(([i, j]) => this.tile(i, j) === Tile.Wall)) {
          for (const [i, j] of block) done.add(`${i},${j}`);
          const cx = x + 1, cz = z + 1;
          // Its door faces the player's camera, which always looks north.
          houses.push({ x: cx, y, z: cz, yaw: 0, sx: 3.05, sy: 3.7, sz: 3.05 });
        } else tall.push({ x, y, z, yaw: 0, sx: 1.12, sy: 1.8, sz: 1.12 });
      } else if (t === Tile.Rock) {
        const yaw = Math.atan2(-x, -z);
        if (y > 0) urns.push({ x, y, z, yaw: (hash(x, z) - 0.5) * 0.4, sx: 1.05, sy: 1.3, sz: 1.05 });
        else if (r < 12.5) {
          // Two in a row make one bench.
          const mate = ([[1, 0], [0, 1]] as const).find(([i, j]) => this.tile(x + i, z + j) === Tile.Rock);
          if (done.has(`${x},${z}`)) return;
          if (mate) done.add(`${x + mate[0]},${z + mate[1]}`);
          const cx = x + (mate?.[0] ?? 0) / 2, cz = z + (mate?.[1] ?? 0) / 2;
          benches.push({ x: cx, y, z: cz, yaw: mate ? (mate[1] ? (cx < 0 ? Math.PI / 2 : -Math.PI / 2) : cz < 0 ? 0 : Math.PI) : yaw, sx: mate ? 2.0 : 1.15, sy: 0.75, sz: 0.8 });
        } else scopes.push({ x, y, z, yaw: Math.atan2(x, z), sx: 0.95, sy: 1.7, sz: 1.5 });
      }
    });
    this.many(houses, "watchhouse", "#e9e0ea");
    this.many(tall, "hedge", "#4f8f3c");
    this.many(benches, "bench", "#efe6ea");
    this.many(scopes, "telescope", "#b8832f");
    this.many(urns, "urn", "#a9a0dc");
    this.many([{ x: 0, y: DIAL_Y, z: 0, yaw: 0, sx: 3.5, sy: 0.36 - DIAL_Y, sz: 3.5 }], "firebase", "#e3d8e4", () => new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 1, 40), new THREE.MeshStandardMaterial({ color: "#e3d8e4" })));
  }

  /** The great ring over the fire. It stands on the dial's bronze rim and points down the shadows; a vane at each foot casts one. */
  private greatRing(bronze: THREE.Material) {
    const brass = new THREE.MeshStandardMaterial({ color: "#dcae4e", metalness: 0.5, roughness: 0.3, emissive: "#40280a" });
    const n = this.dial + 0.1, sorts = new Map<THREE.Material, THREE.BufferGeometry[]>([[bronze, []], [brass, []]]);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => sorts.get(m)!.push((g.index ? g.toNonIndexed() : g).translate(x, y, z));
    add(new THREE.TorusGeometry(n, 0.13, 8, 80, Math.PI), bronze, 0, 0.35, 0);
    add(new THREE.TorusGeometry(n - 0.42, 0.06, 6, 80, Math.PI), brass, 0, 0.35, 0);
    for (let k = 1; k < 24; k++) {
      const a = (k * Math.PI) / 24;
      add(new THREE.BoxGeometry(0.42, 0.05, 0.05).rotateZ(a), brass, Math.cos(a) * (n - 0.2), 0.35 + Math.sin(a) * (n - 0.2), 0);
    }
    add(new THREE.SphereGeometry(0.34, 18, 12), brass, 0, n + 0.4, 0);
    const vane = new THREE.Shape();
    vane.moveTo(0, 0);
    vane.lineTo(0.95, 0);
    vane.quadraticCurveTo(0.35, 0.7, 0.12, 2.3);
    vane.lineTo(0, 2.3);
    for (const s of [1, -1]) {
      add(new THREE.BoxGeometry(0.7, 0.4, 1.25), bronze, s * n, 0.28, 0);
      for (const z of [-0.42, 0.42]) add(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14).rotateX(Math.PI / 2), brass, s * n, 0.16, z);
      add(new THREE.ExtrudeGeometry(vane, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05).rotateY(s > 0 ? 0 : Math.PI), brass, s * (n + 0.1), 0.45, 0);
    }
    // The ring's own bronze stands clear of the shadow it casts.
    const own = new THREE.MeshStandardMaterial({ color: "#b8832f", metalness: 0.55, roughness: 0.35, emissive: "#3a2206" });
    for (const [m, geos] of sorts) this.ring.add(new THREE.Mesh(mergeGeometries(geos), m === bronze ? own : m));
  }

  /** The hillside behind (scenery only): steps of lawn and wall up to the big observatory. */
  private hill(four: boolean, wall: THREE.Material) {
    const back = four ? -31 : -24.5, size = four ? 1.15 : 1, grass = new THREE.MeshStandardMaterial({ color: "#76a24a", roughness: 1 });
    const under = new THREE.MeshStandardMaterial({ color: "#c4b2a6", flatShading: true, side: THREE.DoubleSide, roughness: 1 });
    const mound = (x: number, z: number, r: number, y: number, deep: number) => {
      const N = 48, levels = 8, pt = Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2, q = r * (1 + (noise(Math.cos(a) * 1.4 + x + 7, Math.sin(a) * 1.4 + z) - 0.5) * 0.35);
        return [x + Math.cos(a) * q, z + Math.sin(a) * q * 0.72] as const;
      });
      this.slab(this.shapes([pt]), y, deep, grass, wall);
      const pos: number[] = [], ix: number[] = [];
      for (let l = 0; l < levels; l++) {
        const f = l / (levels - 1), k = 1 - Math.pow(f, 1.3) * 0.9;
        for (const [px, pz] of pt) pos.push(x + (px - x) * k, y - deep - Math.pow(f, 0.9) * (9 + r * 0.5) * (0.7 + noise(px * 0.3, pz * 0.3) * 0.6), z + (pz - z) * k);
      }
      for (let l = 0; l < levels - 1; l++) for (let i = 0; i < N; i++) { const a = l * N + i, d = l * N + ((i + 1) % N); ix.push(a, d, a + N, d, d + N, a + N); }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(ix);
      const loose = g.toNonIndexed();
      loose.computeVertexNormals();
      this.put(loose, under, 0, 0, 0);
    };
    mound(-1, back - 6 * size, 15 * size, 0.9, 2.2);
    mound(2, back - 9 * size, 10.5 * size, 2.5, 2);
    mound(3.5, back - 11 * size, 7 * size, 4, 2);
    this.many([{ x: 3.5, y: 4, z: back - 11 * size, yaw: 0, sx: 7.8, sy: 8.6, sz: 7.8 }], "observatory", "#e6dcea", domed);
    // Cypresses and round trees up the slope.
    const green = new THREE.MeshStandardMaterial({ color: "#3f7440", flatShading: true, roughness: 1 });
    for (const [x, z, y, h] of [[-12, -4, 0.9, 4.2], [-10.4, -6, 0.9, 3.4], [10.5, -4.2, 0.9, 3.8], [12, -6, 0.9, 4.6], [-5, -10, 2.5, 4.4], [-3.6, -11, 2.5, 3.6], [9.3, -8.6, 2.5, 4.2], [-6.5, -7.5, 2.5, 3.8]] as const) {
      const g = new THREE.SphereGeometry(1, 9, 10), p = g.attributes.position!;
      for (let i = 0; i < p.count; i++) {
        const k = p.getY(i) > 0 ? 1 - p.getY(i) * 0.35 : 1;
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
      }
      g.scale(h * 0.15, h / 2, h * 0.15);
      const loose = g.toNonIndexed();
      loose.computeVertexNormals();
      this.put(loose, green, x * size, y + h / 2, back + z * size);
    }
    for (const [x, z, y, s] of [[-13, -9, 0.9, 1], [5.6, -3.6, 0.9, 0.8], [12.3, -9.5, 0.9, 1.1]] as const)
      this.load("nature/tree-round", (o) => {
        o.position.set(x * size, y, back + z * size);
        o.scale.multiplyScalar(s);
        this.root.add(o);
      });
  }

  // ---------------------------------------------------------------- each frame

  /** Turns the ring and its shadows to where the rules have them. They swing round over a moment; a new round starts them in place. */
  update(tick: number, dt: number, time: number) {
    const k = sundialStep(tick, this.period), want = (k * Math.PI) / 4, now = this.turn.value;
    const turn = ((((want - now.x) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    now.x = this.last < 0 || tick < this.last || Math.abs(turn) < 0.002 ? want : now.x + turn * Math.min(1, dt * 9);
    now.y = want + Math.PI / 4;
    this.last = tick;
    this.soon.value = this.period - (tick % this.period) <= WARN ? 0.7 + 0.2 * Math.sin(time * 5) : 0;
    this.ring.rotation.y = -now.x;
  }
}
