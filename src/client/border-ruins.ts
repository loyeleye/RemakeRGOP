// The border road's fallen buildings and its dead ends' blockages, modelled (the maps thread, 8 Dec; Ladi, of the plain
// stand-in blocks: "the ruins for the lamp run looks a little low poly / low res"). Same tiles and the same heights as the
// stand-ins, so nothing the run reads, and nothing the eye could see before, changes: every building tile ("B") stays
// a building, each building's outer walls stand as tall as the stand-in block on that tile (2 to 3), and no stone
// leaves its tile. What is new is the look: the masses are split into houses of a few tiles, each a shell of coursed
// stone with broken, stepped tops, a few empty windows, its inside fallen into rubble with a charred beam or two; a
// dead end's blockage ("X") is a heap of fallen blocks and a beam. One merged mesh per material.
// World units are tiles, x east and z south, as border-dress.ts.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTex, rng } from "./wayside-ground.js";

/** The look's numbers (the maps thread's, tuned by eye). */
export const RUIN_LOOK = {
  /** A house is at most this many tiles across (x) and deep (z); the grid is offset so they don't line up street to street. */
  lot: [4, 3] as [number, number],
  /** The outer walls: as tall as the stand-in (h, the same hash), this thick, cut into this many steps a tile; a step drops to `low` of the wall at worst. */
  wall: { h: [2, 3] as [number, number], thick: 0.3, steps: 3, low: 0.55 },
  /** The walls between two houses of one mass: lower, and broken more. */
  inner: { h: [1.1, 2.1] as [number, number], low: 0.35 },
  /** A window in a step this often, where the wall is tall enough: its sill and head. */
  window: { odds: 0.2, sill: 0.95, head: 1.5, min: 1.7, wide: 0.34 },
  /** The fallen inside: a bed of rubble this high, and this many loose blocks on each tile, this big. */
  rubble: { bed: [0.2, 0.75] as [number, number], blocks: [2, 4] as [number, number], size: [0.14, 0.36] as [number, number] },
  /** A charred beam in this share of houses. */
  beam: { odds: 0.55, color: "#2a221c", thick: 0.13 },
  /** The blockage heap: this many blocks, up to the stand-in's height. */
  heap: { blocks: [9, 14] as [number, number], h: [0.9, 1.7] as [number, number] },
  /** The stone: its tint over the coursed texture, the rubble's over its rough one, and how much darker a wall's foot is. */
  stone: "#7c7a76",
  rough: "#7d766b",
  foot: 0.62,
};

/** A number from 0 to 1 that is always the same for a tile (the stand-ins' own, so the heights match). */
const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Coursed rubble stone: rows of blocks of uneven length, dark mortar, each block its own grey-brown, grime and lichen. One tile is one repeat. */
function stoneTex() {
  return canvasTex(512, (g, r) => {
    g.fillStyle = "#4a4540";
    g.fillRect(0, 0, 512, 512);
    const rows = 5, rh = 512 / rows;
    for (let i = 0; i < rows; i++) {
      let x = -r() * 60;
      while (x < 512) {
        const w = 70 + r() * 90, l = 100 + r() * 30, warm = r() * 8;
        g.fillStyle = `rgb(${l + warm},${l + warm * 0.5 - 4},${l - 10 - warm * 0.4})`;
        const j = 2 + r() * 2;
        g.beginPath();
        g.roundRect(x + j, i * rh + j, w - 2 * j, rh - 2 * j, 5);
        g.fill();
        // A worn face: light on the top edge, a darker underside, a few pits.
        g.fillStyle = "rgba(255,250,235,0.10)";
        g.fillRect(x + j + 2, i * rh + j, w - 2 * j - 4, 3);
        g.fillStyle = "rgba(0,0,0,0.16)";
        g.fillRect(x + j + 2, i * rh + rh - j - 5, w - 2 * j - 4, 4);
        for (let k = 0; k < 5; k++) {
          g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.14})`;
          g.beginPath();
          g.arc(x + j + r() * (w - 2 * j), i * rh + j + r() * (rh - 2 * j), 1 + r() * 3, 0, Math.PI * 2);
          g.fill();
        }
        x += w;
      }
    }
    // Grime streaks down from the courses, and lichen.
    for (let k = 0; k < 70; k++) {
      const x = r() * 512, y = r() * 512, h = 20 + r() * 90;
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, "rgba(20,16,12,0.22)");
      gr.addColorStop(1, "rgba(20,16,12,0)");
      g.fillStyle = gr;
      g.fillRect(x, y, 3 + r() * 8, h);
    }
    for (let k = 0; k < 140; k++) {
      g.fillStyle = `rgba(${90 + r() * 30},${100 + r() * 30},${60 + r() * 20},${0.12 + r() * 0.18})`;
      g.beginPath();
      g.arc(r() * 512, r() * 512, 1 + r() * 4, 0, Math.PI * 2);
      g.fill();
    }
  }, 1, 7);
}

/** Old charred wood: dark grain along u. */
function beamTex() {
  return canvasTex(128, (g, r) => {
    g.fillStyle = "#3a3029";
    g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 60; k++) {
      g.strokeStyle = `rgba(${r() < 0.5 ? "0,0,0" : "120,100,80"},${0.1 + r() * 0.25})`;
      g.lineWidth = 1 + r() * 2;
      const y = r() * 128;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(40, y + r() * 6 - 3, 90, y + r() * 6 - 3, 128, y + r() * 4 - 2);
      g.stroke();
    }
  }, 1, 11);
}

/** Rough broken stone for the rubble: blotches and grit, no courses. */
function roughTex() {
  return canvasTex(256, (g, r) => {
    g.fillStyle = "#77706a";
    g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 900; k++) {
      const l = 70 + r() * 80;
      g.fillStyle = `rgba(${l + 8},${l + 2},${l - 6},${0.25 + r() * 0.4})`;
      g.beginPath();
      g.arc(r() * 256, r() * 256, 1 + r() * 7, 0, Math.PI * 2);
      g.fill();
    }
    for (let k = 0; k < 60; k++) {
      g.strokeStyle = `rgba(20,16,12,${0.2 + r() * 0.3})`;
      g.lineWidth = 1;
      const x = r() * 256, y = r() * 256;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 40);
      g.stroke();
    }
  }, 1, 13);
}

/** Smooth value noise along a line and over the ground, from the tile hash. */
const fade = (t: number) => t * t * (3 - 2 * t);
const noise1 = (u: number, seed: number) => {
  const i = Math.floor(u), f = u - i;
  return hash(i, seed) * (1 - fade(f)) + hash(i + 1, seed) * fade(f);
};
const noise2 = (x: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(z), fx = fade(x - i), fz = fade(z - j);
  const a = hash(i + 0.31, j + 0.77), b = hash(i + 1.31, j + 0.77), c = hash(i + 0.31, j + 1.77), d = hash(i + 1.31, j + 1.77);
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
};

/** Collects pieces into one geometry, every piece's UVs laid in world space (so a stone is a stone's size everywhere) and shaded darker at its foot. */
class Pieces {
  private parts: THREE.BufferGeometry[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private n = new THREE.Vector3();
  /** `g` moved to (x, y, z), turned by (rx, ry, rz), tinted `tint`; `foot` is how dark it is at the ground (1: not at all). */
  put(g: THREE.BufferGeometry, x: number, y: number, z: number, tint = 1, ry = 0, rx = 0, rz = 0, foot = RUIN_LOOK.foot) {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(this.m.compose(new THREE.Vector3(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    g.computeVertexNormals();
    const p = g.getAttribute("position"), nm = g.getAttribute("normal"), uv = new Float32Array(p.count * 2), c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
      this.n.set(Math.abs(nm.getX(i)), Math.abs(nm.getY(i)), Math.abs(nm.getZ(i)));
      const [u, v] = this.n.y >= this.n.x && this.n.y >= this.n.z ? [px, pz] : this.n.x >= this.n.z ? [pz, py] : [px, py];
      uv[i * 2] = u;
      uv[i * 2 + 1] = v;
      const k = tint * (foot + (1 - foot) * Math.min(1, Math.max(0, py) / 0.9));
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", p);
    out.setAttribute("normal", nm);
    out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    out.setAttribute("color", new THREE.BufferAttribute(c, 3));
    this.parts.push(out);
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, tint = 1, ry = 0, rx = 0, rz = 0, foot?: number) {
    if (w > 0.01 && h > 0.01 && d > 0.01) this.put(new THREE.BoxGeometry(w, h, d), x, y, z, tint, ry, rx, rz, foot);
  }
  /** A broken stone: a dodecahedron pulled out of shape, `s` across, flattened. */
  rock(s: number, x: number, y: number, z: number, r: () => number, tint = 1) {
    const g = new THREE.DodecahedronGeometry(s / 2, 0), p = g.getAttribute("position");
    const sx = 0.8 + r() * 0.7, sy = 0.45 + r() * 0.35, sz = 0.8 + r() * 0.5;
    // Pull each corner a little, the same for every copy of a corner, so the faces stay closed.
    const moved = new Map<string, [number, number, number]>();
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!moved.has(k)) moved.set(k, [1 + (r() - 0.5) * 0.35, 1 + (r() - 0.5) * 0.35, 1 + (r() - 0.5) * 0.35]);
      const f = moved.get(k)!;
      p.setXYZ(i, p.getX(i) * sx * f[0], p.getY(i) * sy * f[1], p.getZ(i) * sz * f[2]);
    }
    this.put(g, x, y, z, tint, r() * Math.PI * 2, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6, 1);
  }
  /**
   * A wall `len` long from (x, z) along `ry`, `thick` deep, its top the broken line `top(u)` (u from 0 to len), with
   * square-headed window holes at the `windows` (their middles along it).
   */
  wall(len: number, thick: number, top: (u: number) => number, x: number, z: number, ry: number, windows: number[], tint = 1) {
    const sh = new THREE.Shape(), n = Math.max(4, Math.round(len * 7));
    sh.moveTo(0, 0);
    sh.lineTo(len, 0);
    for (let i = n; i >= 0; i--) sh.lineTo((len * i) / n, top((len * i) / n));
    sh.closePath();
    const W = RUIN_LOOK.window;
    for (const at of windows) {
      const h = new THREE.Path(), a = at - W.wide / 2, b = at + W.wide / 2;
      h.moveTo(a, W.sill);
      h.lineTo(b, W.sill);
      h.lineTo(b, W.head);
      h.lineTo(a, W.head);
      h.closePath();
      sh.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -thick / 2);
    this.put(g, x, 0, z, tint, ry);
  }
  mesh(mat: THREE.Material, low: boolean) {
    if (!this.parts.length) return null;
    const geo = mergeGeometries(this.parts);
    this.parts.forEach((g) => g.dispose());
    this.parts = [];
    const o = new THREE.Mesh(geo, mat);
    o.castShadow = !low;
    o.receiveShadow = true;
    return o;
  }
}

/** The ruins on `B` (building tiles) and `X` (blockage tiles). `tweak` lays the dusk's dark on each material; `tall`: how high the outer walls stand, if not the border road's. */
export function borderRuins(B: readonly [number, number][], X: readonly [number, number][], tweak: (m: THREE.Material) => void, low = false, tall: [number, number] = RUIN_LOOK.wall.h) {
  const L = RUIN_LOOK, group = new THREE.Group(), stone = new Pieces(), rubble = new Pieces(), wood = new Pieces(), r = rng(808);
  const key = (x: number, z: number) => `${x},${z}`;
  const isB = new Set(B.map(([x, z]) => key(x, z)));
  const standIn = (x: number, z: number) => tall[0] + (tall[1] - tall[0]) * hash(x, z);
  // A house: the lot of the grid it falls in, offset by row band so the lots don't line up.
  const lot = (x: number, z: number) => {
    const zi = Math.floor((z + 1) / L.lot[1]);
    return `${Math.floor((x + (zi % 2 ? 2 : 0)) / L.lot[0])}:${zi}`;
  };
  const T = L.wall.thick;
  for (const [x, z] of B) {
    const id = lot(x, z), top0 = standIn(x, z);
    // Each side of the tile: an outer wall where the street (or open ground) is, a lower inner wall where another house of the mass is.
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const nx = x + dx, nz = z + dz, outer = !isB.has(key(nx, nz));
      if (!outer && (lot(nx, nz) === id || nx * 1000 + nz < x * 1000 + z)) continue;
      const low = outer ? L.wall.low : L.inner.low, cap = outer ? top0 : L.inner.h[0] + (L.inner.h[1] - L.inner.h[0]) * hash(x + 0.5 * dx, z + 0.5 * dz);
      // The wall runs along the side, west to east or north to south, its outer face on the tile's edge (an inner wall on the shared edge).
      const along = dx === 0, off = outer ? 0.5 - T / 2 : 0.5, ext = outer ? T / 2 : 0;
      const x0 = along ? x - 0.5 - ext : x + dx * off, z0 = along ? z + dz * off : z - 0.5 - ext, len = 1 + 2 * ext;
      const seed = along ? 13 + z * 2 + dz : 71 + x * 2 + dx, w0 = along ? x0 : z0;
      // The broken top: smooth noise along the wall's line (so it carries on round a tile's edge), with deep bites, never over the stand-in's height.
      const top = (u: number) => {
        const t = w0 + u, k = 0.85 * noise1(t * 0.7, seed) + 0.15 * noise1(t * 3, seed + 5), bite = noise1(t * 1.1, seed + 9) < 0.18 ? 0.6 : 1;
        return Math.max(0.35, cap * (low + (1 - low) * k) * bite);
      };
      const wins = outer && hash(x * 9.7 + dx, z * 8.3 + dz) < L.window.odds && top(0.5) > L.window.min ? [0.5 + ext] : [];
      stone.wall(len, outer ? T : 0.22, top, x0, z0, along ? 0 : -Math.PI / 2, wins, 0.88 + 0.2 * hash(x * 5.3 + dx, z * 4.1 + dz));
    }
    // The fallen inside: a mound of rubble, broken stones on it.
    const N = 3, mound = new THREE.PlaneGeometry(1, 1, N, N).rotateX(-Math.PI / 2), mp = mound.getAttribute("position");
    for (let i = 0; i < mp.count; i++) {
      const wx = x + mp.getX(i), wz = z + mp.getZ(i);
      mp.setY(i, L.rubble.bed[0] + (L.rubble.bed[1] - L.rubble.bed[0]) * noise2(wx * 1.4, wz * 1.4) + 0.05 * hash(wx * 7, wz * 7));
    }
    rubble.put(mound, x, 0, z, 0.8, 0, 0, 0, 1);
    // Deep inside a mass, where the lamps barely reach, one stone a tile.
    const deep = [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => isB.has(key(x + i, z + j))));
    const n = deep ? 1 : L.rubble.blocks[0] + Math.floor(r() * (L.rubble.blocks[1] - L.rubble.blocks[0] + 1));
    for (let i = 0; i < n; i++) {
      const s = L.rubble.size[0] + r() * (L.rubble.size[1] - L.rubble.size[0]), px = x + (r() - 0.5) * 0.6, pz = z + (r() - 0.5) * 0.6;
      const bed = L.rubble.bed[0] + (L.rubble.bed[1] - L.rubble.bed[0]) * noise2(px * 1.4, pz * 1.4);
      if (r() < 0.35) stone.box(s * 1.4, s * 0.6, s * 0.8, px, bed + s * 0.2, pz, 0.8 + r() * 0.25, r() * Math.PI, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7, 1);
      else rubble.rock(s, px, bed + s * 0.12, pz, r, 0.75 + r() * 0.35);
    }
  }
  // A charred beam or two in some houses: from a wall top down into the rubble, inside the house.
  const lots = new Map<string, [number, number][]>();
  for (const t of B) lots.set(lot(...t), [...(lots.get(lot(...t)) ?? []), t]);
  for (const [, tiles] of lots) {
    if (tiles.length < 2 || hash(tiles[0]![0] * 0.37, tiles[0]![1] * 0.71) > L.beam.odds) continue;
    const a = tiles[Math.floor(r() * tiles.length)]!, b = tiles.find((t) => Math.abs(t[0] - a[0]) + Math.abs(t[1] - a[1]) === 1) ?? a;
    const top = standIn(...a) * 0.75, len = 1.5, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, rise = Math.atan2(top - 0.5, len);
    wood.box(len, L.beam.thick, L.beam.thick * 1.2, mx, top / 2 + 0.25, mz, 0.9, -Math.atan2(b[1] - a[1], b[0] - a[0]) + (r() - 0.5) * 0.3, 0, r() < 0.5 ? rise : -rise, 1);
  }
  // The blockages: a heap of fallen blocks and broken stone, the biggest at the bottom, and a beam across it.
  for (const [x, z] of X) {
    const top = L.heap.h[0] + (L.heap.h[1] - L.heap.h[0]) * hash(x, z), n = L.heap.blocks[0] + Math.floor(r() * (L.heap.blocks[1] - L.heap.blocks[0] + 1));
    const heap = new THREE.SphereGeometry(0.46, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hp = heap.getAttribute("position");
    for (let i = 0; i < hp.count; i++) hp.setY(i, hp.getY(i) * (top * 0.5) / 0.46 * (0.85 + 0.3 * hash(hp.getX(i) * 9 + x, hp.getZ(i) * 9 + z)));
    rubble.put(heap, x, 0, z, 0.8, 0, 0, 0, 1);
    for (let i = 0; i < n; i++) {
      const f = i / n, s = 0.44 - 0.24 * f, y = top * 0.25 + f * top * 0.6, px = x + (r() - 0.5) * (0.62 - 0.4 * f), pz = z + (r() - 0.5) * (0.62 - 0.4 * f);
      if (i % 2) stone.box(s * (1.2 + r() * 0.5), s * 0.7, s, px, y, pz, 0.78 + r() * 0.3, r() * Math.PI, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7, 1);
      else rubble.rock(s, px, y, pz, r, 0.8 + r() * 0.3);
    }
    wood.box(1.05, L.beam.thick, L.beam.thick * 1.2, x, top * 0.55, z, 0.9, r() * Math.PI, 0, 0.5 * (r() - 0.5), 1);
  }
  const sm = new THREE.MeshStandardMaterial({ map: stoneTex(), color: L.stone, roughness: 1, vertexColors: true });
  const rm = new THREE.MeshStandardMaterial({ map: roughTex(), color: L.rough, roughness: 1, vertexColors: true });
  const wm = new THREE.MeshStandardMaterial({ map: beamTex(), color: L.beam.color, roughness: 1, vertexColors: true });
  for (const m of [sm, rm, wm]) tweak(m);
  for (const o of [stone.mesh(sm, low), rubble.mesh(rm, low), wood.mesh(wm, low)]) if (o) group.add(o);
  return group;
}
