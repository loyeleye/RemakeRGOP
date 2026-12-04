// The ruined culvert's ground (Part 2, run 6): the maps thread's dressing, so the board reads as a real place and not a
// block-out (Ladi, 1 Dec, on run 5: "It looks unfinished / like a 3d prototype", "make it look more realistic", and the
// water running fully off the screen so it reads as a real stream; and on run 6: "make the Run 6 map look more realistic
// as well"). Drawn in code, 0 Spark. Nothing here changes play: the tiles, the water, the spots and the zones are
// engine/wayside.ts's (RUN6_ROWS, RUN6_PLACE); every solid piece stands on a tile that is already solid, and what stands
// on open ground is flat or low (flags, silt, reeds, scrub). World units are tiles, the origin at the brazier, x east and
// z south.
//
// What it draws: the outfall basin of an old culvert, sunk below the land, its floor of old flags gone to silt and weeds;
// the road's high embankment across the north with its stone face, and the culvert's tunnel through it, a dark arch
// over the stream and the dry ledge (exit A), its mouth between two wing walls (the hide); the basin's ruined walls with
// the gully breach in the south (exit B) and the drain grate in the east; the stream in through the grate, round the
// basin and away north through the tunnel, in a channel with muddy banks, carried on past the board both ways out of
// sight (east and then south, upstream; north, downstream, beyond the road, toward the yard and the depths); the fallen arch lying across it, the one dry way over;
// the apron's broken parapet by the fire, the fallen blocks, the spur that walls off the far-bank pocket; reeds in
// Fen's patch and at the water; open country round about, the road on top of the bank running off east and west.

import * as THREE from "three";
import { RUN6_PLACE, RUN6_ROWS } from "../engine/wayside.js";
import { STREAM_U } from "./wayside-stream.js";
import { canvasTex, earthTex, roadTex, rng, stoneTex } from "./wayside-ground.js";

/** The look's numbers (the maps thread's). Heights are metres (tiles) from the basin's floor. */
export const CULVERT_LOOK = {
  /** The land round the basin, the road's embankment, and the basin's walls (its floor is 0). */
  land: 0.9,
  bank: 3.3,
  wall: 1.35,
  /** Inside the basin's walls; the tunnel's slot through the embankment (x); the vault over it (z); the embankment (z). */
  basin: { x0: -23.5, x1: 11.5, z0: -6.5, z1: 20.5 },
  slot: { x0: -19.5, x1: -9.5 },
  vault: { z0: -16.5, z1: -7.7 },
  emb: { foot: -23, top: -16.5, face: -6.5 },
  road: { z: -14, half: 2.1 },
  /** The gully breach (exit B) and the drain grate (z). */
  breach: { x0: 2.5, x1: 7.5 },
  /** The fallen south-west corner (exit C, bottom left): the west wall ends at z0, the south wall starts at x1; between them a
   * heap of the corner's stones and a worn way out and down to the south-west, on the line x + z = -3. */
  corner: { z0: 15.6, x1: -18.4, at: [-22, 19] as [number, number] },
  grate: { x: 12, z0: 8.5, z1: 12.5 },
  /** The stream: the maps thread's culvert.json line (in tiles from the brazier), and on past the board each way. */
  stream: [
    [-26, -210], [-23, -120], [-19, -60], [-18, -34], [-18, -22], [-18, -11], [-18, -3], [-15.5, 3], [-11, 8], [-6, 10.5], [0, 11], [6, 11],
    [12, 10.5], [18, 10.6], [25, 12], [31, 16.5], [34.5, 25], [36, 45], [42, 90], [38, 210],
  ] as [number, number][],
  /** The stream's bite into the bank at the spur's head (the maps thread's 9553f7f): one tile of water. */
  bite: [[9, 11.2], [9, 13.1]] as [number, number][],
  water: { y: -0.22, deep: "#18221f", shallow: "#3f3b2b", sky: "#8a86a8", haze: "#e2ae80", glint: "#ffe6c0", foam: "#b8ae98", flow: -0.45 },
  // (flow: negative runs north, out of the basin and back under the road toward the yard and the depths: Ladi, 3 Dec, "Yes flip the water")
  /** The channel across, from the centre: [distance, height] in the basin. Out in the land it cuts deeper (to the land's height). */
  profile: [[0, -0.42], [1.2, -0.4], [1.6, -0.3], [1.85, -0.2], [2.05, -0.1], [2.3, 0]] as [number, number][],
  stone: ["#bdb3a2", "#a89e8e", "#c9bfae", "#968c7c", "#b0a48e"],
  grass: ["#8a7f4e", "#7a7444", "#9a8a56", "#6c6a3e"],
};

const L = CULVERT_LOOK;
const X0 = -24, Y0 = -22;
/** The run's own tile at (x, z), tiles from the brazier ("#" solid, "~" water, "." open, " " off the board). */
const tileAt = (x: number, z: number) => RUN6_ROWS[Math.round(z) - Y0]?.[Math.round(x) - X0];
const smooth = (a: number, b: number, t: number) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

// --- The stream's centre line: smoothed through the maps thread's points, and a grid of its segments for distances.
const LINE = (() => {
  const curve = new THREE.CatmullRomCurve3(L.stream.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  // close together on the board, further apart far off
  const pts: [number, number][] = [];
  const n = 2400;
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n);
    pts.push([p.x, p.z]);
  }
  return pts;
})();
const CELL = 4;
type Seg = [number, number, number, number];
function segGrid(lines: [number, number][][], pad: number) {
  const grid = new Map<string, Seg[]>();
  for (const pts of lines)
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!;
      const s: Seg = [ax, az, bx, bz];
      for (let cx = Math.floor((Math.min(ax, bx) - pad) / CELL); cx <= Math.floor((Math.max(ax, bx) + pad) / CELL); cx++)
        for (let cz = Math.floor((Math.min(az, bz) - pad) / CELL); cz <= Math.floor((Math.max(az, bz) + pad) / CELL); cz++) {
          const k = `${cx},${cz}`;
          (grid.get(k) ?? grid.set(k, []).get(k)!).push(s);
        }
    }
  return grid;
}
const SEGS = segGrid([LINE], 6);
const BITE = segGrid([L.bite], 6);
function distIn(grid: Map<string, Seg[]>, x: number, z: number) {
  const ss = grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
  if (!ss) return 99;
  let best = 99;
  for (const [ax, az, bx, bz] of ss) {
    const vx = bx - ax, vz = bz - az, l = vx * vx + vz * vz;
    const u = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l)) : 0;
    const d = Math.hypot(x - ax - u * vx, z - az - u * vz);
    if (d < best) best = d;
  }
  return best;
}
/** Distance from (x, z) to the stream's centre line (the bite counts, narrower). */
export function culvertStreamDist(x: number, z: number) {
  return Math.min(distIn(SEGS, x, z), distIn(BITE, x, z) * 1.7);
}

function profile(d: number) {
  const P = L.profile;
  if (d >= P[P.length - 1]![0]) return P[P.length - 1]![1];
  for (let i = 1; i < P.length; i++) if (d <= P[i]![0]) return P[i - 1]![1] + ((P[i]![1] - P[i - 1]![1]) * (d - P[i - 1]![0])) / (P[i]![0] - P[i - 1]![0]);
  return P[0]![1];
}

const B = L.basin, S = L.slot, V = L.vault, E = L.emb;
const inBasin = (x: number, z: number) => x >= B.x0 && x <= B.x1 && z >= B.z0 && z <= B.z1;
const inSlot = (x: number) => x >= S.x0 && x <= S.x1;
/** The gully south of the breach: its middle line, and its floor rising from the basin's to the land's. */
/** How far out along the way from the fallen corner (0 at exit C, outward to the south-west), and how far off its line. */
const cornerWay = (x: number, z: number) => {
  const [cx, cz] = L.corner.at;
  return { along: (cz - z + (x - cx)) / -Math.SQRT2, off: Math.abs(x - cx + z - cz) / Math.SQRT2 };
};
const gullyX = (z: number) => 5 + Math.sin((z - 21) * 0.16) * 2.2 + Math.max(0, z - 34) * 0.25;
/** The inlet north of the embankment: the cutting the stream comes down from the land in. */
const inletFloor = (z: number) => L.land * smooth(E.foot, E.foot - 9, z);

/** Rolling country far off; flat round the basin, along the road, the channels and the gully. */
function hills(x: number, z: number) {
  const off = Math.max(0, Math.max(Math.abs(x + 6) - 34, Math.abs(z - 4) - 32));
  if (off <= 0) return 0;
  const k = Math.min(1, off / 22);
  const hl = (Math.sin(x * 0.043) * Math.cos(z * 0.037) * 2.4 + Math.sin(x * 0.1 + z * 0.07) * 0.8 + 1.2) * k;
  const keep = smooth(4, 12, Math.abs(z - L.road.z)) * smooth(5, 14, culvertStreamDist(x, z));
  return Math.max(0, hl) * keep;
}

/** The ground's height at (x, z): the basin, the land, the embankment, the slot, the gully and the channel cut into them. */
export function culvertHeight(x: number, z: number) {
  const dS = culvertStreamDist(x, z);
  let h: number;
  if (z < E.face && z > E.foot) {
    // the embankment: its stone face on the south (the basin's north wall), its top, its slope down to the land north;
    // through it, the slot: the tunnel's floor under the vault, and its mouth, the stream in its channel by the ledge
    // (over the vault the bank runs on unbroken: the vault is under it)
    if (!inSlot(x) || z < V.z1 - 0.01) return z > E.top ? L.bank : L.land + (L.bank - L.land) * smooth(E.foot, E.top, z);
    h = 0;
  } else if (z <= E.foot && inSlot(x) && z > E.foot - 10) h = inletFloor(z);
  else if (z >= E.face && z < E.face + 6 && (x < B.x0 - 1 || x > B.x1 + 1)) {
    // east and west of the basin the bank comes down to the land on its south side too, an earth slope
    const out = Math.min(1, Math.max(B.x0 - 1 - x, x - B.x1 - 1) / 1.5);
    h = L.land + hills(x, z) + (L.bank - L.land) * (1 - smooth(E.face, E.face + 6, z)) * out;
    if (out < 1) h = Math.max(h, L.land);
  }
  else if (inBasin(x, z)) h = 0;
  else {
    h = L.land + hills(x, z);
    // the gully, down to the breach
    if (z > B.z1 - 0.01) {
      const g = Math.abs(x - gullyX(z)) - (2.6 + Math.max(0, z - 26) * 0.08);
      const floor = L.land * smooth(B.z1, 36, z);
      if (g < 1.6) h = Math.min(h, floor + (L.land - floor) * smooth(0, 1.6, g));
    }
    // the worn way down through the fallen corner
    const w = cornerWay(x, z);
    if (w.along > 0) {
      const g = w.off - (2.4 + w.along * 0.08), floor = L.land * smooth(2, 13, w.along);
      if (g < 1.8) h = Math.min(h, floor + (L.land - floor) * smooth(0, 1.8, g));
    }
  }
  // the channel: in the basin to its profile; up in the land cut down to the same bed, its banks steeper
  if (dS < 4) {
    const p = profile(dS);
    h = h <= 0.01 ? Math.min(h, p) : Math.min(h, dS < 1.9 ? p : p + (h - p) * smooth(1.9, 3.4, dS));
  }
  return h;
}

/** Where the flags are (1) and where it is earth (0): the basin's floor and the tunnel's mouth, silted toward the water. */
function flagWeight(x: number, z: number, dS: number, r: () => number) {
  const basin = inBasin(x, z) || (inSlot(x) && z > V.z1 - 0.5 && z < E.face + 0.01);
  if (!basin) return 0;
  // silt: in the corners, at the water, in drifts
  const drift = Math.sin(x * 0.37 + z * 0.21) * 0.5 + Math.sin(x * 0.13 - z * 0.41 + 1.3) * 0.5;
  const corner = Math.max(smooth(B.x0 + 4, B.x0, x), smooth(B.z1 - 4, B.z1, z), smooth(B.x1 - 3, B.x1, x) * 0.7);
  const patch = smooth(0.55, 0.95, Math.sin(x * 0.61 + 2.1) * Math.sin(z * 0.47 - 0.7) * 0.6 + Math.sin(x * 1.3 - z * 0.9) * 0.4);
  return Math.max(0, Math.min(1, 1 - smooth(2.7, 1.9, dS) - 0.6 * smooth(0.25, 0.9, drift) - 0.7 * corner - 0.8 * patch + (r() - 0.5) * 0.15));
}

/** Old flags: big uneven slabs, dark joints with silt and moss in them, worn. 4 tiles to the texture. */
function flagTex() {
  return canvasTex(1024, (g, r) => {
    g.fillStyle = "#5a5246";
    g.fillRect(0, 0, 1024, 1024);
    // slabs in courses, each course a little offset, slabs of uneven length
    const row = 1024 / 5.2;
    for (let y = 0, ci = 0; y < 1024 - 2; y += row, ci++) {
      let x = -r() * 200;
      while (x < 1024) {
        const w = 150 + r() * 170;
        const v = 128 + r() * 50, lich = r() < 0.25;
        for (const ox of [0, 1024]) {
          const x0 = x + 4 - ox, y0 = y + 4, ww = w - 8, hh = row - 8;
          if (x0 + ww < 0 || x0 > 1024) continue;
          g.fillStyle = `rgb(${v},${v - 6},${v - 18})`;
          g.beginPath();
          g.moveTo(x0 + r() * 6, y0 + r() * 6);
          g.lineTo(x0 + ww - r() * 6, y0 + r() * 6);
          g.lineTo(x0 + ww - r() * 6, y0 + hh - r() * 6);
          g.lineTo(x0 + r() * 6, y0 + hh - r() * 6);
          g.closePath();
          g.fill();
          // wear and stains on the slab
          for (let k = 0; k < 6; k++) {
            const sx = x0 + r() * ww, sy = y0 + r() * hh, rad = 10 + r() * 40;
            const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rad);
            gr.addColorStop(0, lich ? "rgba(130,135,80,0.35)" : r() < 0.5 ? "rgba(60,52,40,0.22)" : "rgba(220,212,190,0.18)");
            gr.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = gr;
            g.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
          }
          // a crack now and then
          if (r() < 0.35) {
            g.strokeStyle = "rgba(50,44,36,0.7)";
            g.lineWidth = 1.5;
            g.beginPath();
            let cx = x0 + r() * ww, cy = y0;
            g.moveTo(cx, cy);
            for (let s = 0; s < 6; s++) (cx += (r() - 0.5) * 30), (cy += hh / 6), g.lineTo(cx, cy);
            g.stroke();
          }
        }
        x += w;
      }
    }
    // moss and grass in the joints
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() < 0.6 ? `rgba(${90 + r() * 30},${100 + r() * 30},${50 + r() * 20},0.6)` : "rgba(40,34,26,0.5)";
      g.fillRect(r() * 1024, r() * 1024, 1 + r() * 3, 1 + r() * 3);
    }
    // grit over all of it
    for (let i = 0; i < 12000; i++) {
      const v = 90 + r() * 120;
      g.fillStyle = `rgba(${v},${v - 6},${v - 18},0.25)`;
      g.fillRect(r() * 1024, r() * 1024, 1 + r() * 2, 1 + r() * 2);
    }
  }, 1, 61);
}

/** Dressed stone for a block's faces: pale, finely grained, a little lichen, grime toward its edges (a worn arris). */
function blockTex() {
  return canvasTex(256, (g, r) => {
    g.fillStyle = "#cdc4b3";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const v = 150 + r() * 90;
      g.fillStyle = `rgba(${v},${v - 6},${v - 18},0.3)`;
      g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * 256, y = r() * 256, rad = 6 + r() * 22;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() < 0.5 ? "rgba(150,150,100,0.3)" : "rgba(90,80,66,0.18)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // grime at the edges
    for (const [x0, y0, x1, y1] of [[0, 0, 24, 0], [256, 0, 232, 0], [0, 0, 0, 24], [0, 256, 0, 232]] as const) {
      const gr = g.createLinearGradient(x0, y0, x1 || x0, y1 || y0);
      gr.addColorStop(0, "rgba(70,60,48,0.45)");
      gr.addColorStop(1, "rgba(70,60,48,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
    }
  }, 1, 33);
}

/** Wet mud and silt, for the banks and the silted corners (multiplied by the vertex colours). */
const MUD = new THREE.Color("#6f604a"), SILT = new THREE.Color("#b5a88a"), WETMUD = new THREE.Color("#4d4232"), GRASSY = new THREE.Color("#c9c79a");

/**
 * The culvert's ground and pieces, into `group`. `tweak(mat)` is given every material (view3d gives it the dusk's
 * duskify, so the dark corners are dark on them). `dull` is view3d's water dulling (the tell: the stream stops reflecting).
 */
export function dressCulvertGround(group: THREE.Group, tweak: (m: THREE.Material) => void, dull: { value: number }, low = false) {
  const r = rng(66);
  const add = (o: THREE.Object3D) => (group.add(o), o);
  const mats: THREE.Material[] = [];
  const M = <T extends THREE.Material>(m: T) => (mats.push(m), m);
  const solid = (x: number, z: number) => tileAt(x, z) === "#";
  const spots = new Set([...RUN6_PLACE.spots].map(([x, y]) => `${x},${y}`));
  const [ax0, az0, ax1, az1] = RUN6_PLACE.archTiles;
  const onArch = (x: number, z: number) => x >= ax0 - 0.5 && x <= ax1 + 0.5 && z >= az0 - 2.5 && z <= az1 + 1.5;

  // --- The ground: one height field, fine over the board, coarser further out, coarsest to the horizon. The flags of the
  // basin blend over the earth (a second map, by a weight on each vertex), vertex colours for mud, silt and grass.
  const earth = earthTex(), flags = flagTex();
  const groundMat = M(new THREE.MeshStandardMaterial({ map: earth, vertexColors: true, roughness: 1 }));
  {
    const fu = { uFlags: { value: flags } };
    groundMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, fu);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aFlag; varying float vFlag; varying vec2 vFUv; varying vec2 vEUv;")
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvFlag = aFlag; { vec4 fw = modelMatrix * vec4(position, 1.0); vFUv = fw.xz / 5.0; vEUv = fw.xz / 14.0; }");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D uFlags; varying float vFlag; varying vec2 vFUv; varying vec2 vEUv;")
        .replace(
          "#include <map_fragment>",
          "diffuseColor *= texture2D(map, vEUv);\n diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uFlags, vFUv).rgb * 1.25, vFlag * 0.88);",
        );
    };
    groundMat.customProgramCacheKey = () => "culvert-ground";
    // the map is sampled by hand (vEUv); its own uv is not used, but the map's define must stay on
    const field = (x0: number, z0: number, x1: number, z1: number, step: number, sink: (x: number, z: number) => number) => {
      const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
      const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array((nx + 1) * (nz + 1) * 3), fl = new Float32Array((nx + 1) * (nz + 1));
      const c = new THREE.Color();
      let i = 0;
      for (let j = 0; j <= nz; j++)
        for (let k = 0; k <= nx; k++, i++) {
          const x = x0 + k * step, z = z0 + j * step, dS = culvertStreamDist(x, z);
          const h = culvertHeight(x, z) + sink(x, z);
          pos[i * 3] = x, pos[i * 3 + 1] = h, pos[i * 3 + 2] = z;
          fl[i] = flagWeight(x, z, dS, r);
          // colours: earth and grass up top, drier on the embankment, mud down the banks, wet at the water, silt in the basin
          c.setRGB(1, 1, 1);
          if (h > 0.4) c.lerp(GRASSY, 0.25 + 0.25 * Math.sin(x * 0.3 + z * 0.17));
          if (dS < 3.4 && h < L.land + 0.3) c.lerp(MUD, smooth(3.4, 2.1, dS) * 0.8);
          if (dS < 2.1 && h < L.land + 0.3) c.lerp(WETMUD, smooth(2.1, 1.7, dS));
          if (inBasin(x, z) && dS > 2.2) c.lerp(SILT, 0.15 + 0.15 * Math.sin(x * 0.5 - z * 0.3));
          // damp stains and dry patches, so the floor is not one even tone
          if (inBasin(x, z)) c.multiplyScalar(0.8 + 0.12 * Math.sin(x * 0.83 + z * 0.29) + 0.1 * Math.sin(x * 0.21 - z * 0.67 + 1.1) + 0.06 * Math.sin(x * 2.3 + z * 1.7));
          // the tunnel's mouth and the inlet: damp, dark
          if (inSlot(x) && z < E.face && z > E.foot - 10 && h < 1.2) c.multiplyScalar(0.62);
          const far = Math.max(Math.abs(x + 6) - 40, Math.abs(z - 4) - 40);
          if (far > 0) c.lerp(new THREE.Color("#b0a890"), Math.min(1, far / 90));
          col[i * 3] = c.r, col[i * 3 + 1] = c.g, col[i * 3 + 2] = c.b;
        }
      const idx: number[] = [];
      for (let j = 0; j < nz; j++)
        for (let k = 0; k < nx; k++) {
          const a = j * (nx + 1) + k, b2 = a + 1, cc = a + nx + 1, d = cc + 1;
          idx.push(a, cc, b2, b2, cc, d);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      geo.setAttribute("aFlag", new THREE.BufferAttribute(fl, 1));
      geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((nx + 1) * (nz + 1) * 2), 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, groundMat);
      mesh.receiveShadow = true;
      add(mesh);
    };
    // fine over the board (tile edges fall on its vertices, so the walls' steps sit under the walls), then wider rings
    const F = { x0: -36, x1: 30, z0: -34, z1: 34 };
    field(F.x0, F.z0, F.x1, F.z1, low ? 0.5 : 0.25, () => 0);
    const inside = (x: number, z: number, m: number) => x > F.x0 + m && x < F.x1 - m && z > F.z0 + m && z < F.z1 - m;
    const G = { x0: -110, x1: 100, z0: -110, z1: 110 };
    field(G.x0, G.z0, G.x1, G.z1, low ? 1.5 : 1, (x, z) => (inside(x, z, 2) ? -4 : -0.03));
    field(-420, -420, 420, 420, 6, (x, z) => (x > G.x0 + 8 && x < G.x1 - 8 && z > G.z0 + 8 && z < G.z1 - 8 ? -4 : -0.08));
  }

  // --- The water: dark, murky, moving downstream, the late sky on it where it is seen low; a ribbon along the line (its
  // edges under the banks, so the banks give its shape), and a little pool in the bite.
  {
    const hw = 2.5, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let along = 0;
    LINE.forEach(([x, z], i) => {
      const [px, pz] = LINE[Math.max(0, i - 1)]!, [nx2, nz2] = LINE[Math.min(LINE.length - 1, i + 1)]!;
      if (i > 0) along += Math.hypot(x - px, z - pz);
      let tx = nx2 - px, tz = nz2 - pz;
      const l = Math.hypot(tx, tz) || 1;
      (tx /= l), (tz /= l);
      for (let j = 0; j <= 4; j++) {
        const u = -1 + j / 2;
        pos.push(x - tz * u * hw, L.water.y, z + tx * u * hw);
        uv.push((u * hw) / 1.85, along);
      }
      if (i > 0) for (let j = 0; j < 4; j++) {
        const a = (i - 1) * 5 + j, b2 = i * 5 + j;
        idx.push(a, a + 1, b2, a + 1, b2 + 1, b2);
      }
    });
    // the bite: a short stub of the same water
    const base = pos.length / 3;
    const [bx0, bz0] = L.bite[0]!, [bx1, bz1] = L.bite[1]!;
    for (let s = 0; s <= 4; s++) {
      const z = bz0 + ((bz1 - bz0) * s) / 4, x = bx0 + ((bx1 - bx0) * s) / 4;
      for (let j = 0; j <= 4; j++) {
        const u = -1 + j / 2;
        pos.push(x + u * 1.4, L.water.y, z);
        uv.push(u * 0.75, 6 + s * 0.3);
      }
      if (s > 0) for (let j = 0; j < 4; j++) {
        const a = base + (s - 1) * 5 + j, b2 = base + s * 5 + j;
        idx.push(a, a + 1, b2, a + 1, b2 + 1, b2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setIndex(idx);
    const W = L.water;
    const mat = M(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.42, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const u = {
      uDeep: { value: new THREE.Color(W.deep) }, uShallow: { value: new THREE.Color(W.shallow) }, uSkyC: { value: new THREE.Color(W.sky) }, uHaze: { value: new THREE.Color(W.haze) },
      uGlint: { value: new THREE.Color(W.glint) }, uFoam: { value: new THREE.Color(W.foam) }, uFlow: { value: W.flow }, uDull: dull,
    };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, STREAM_U);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vSUv; varying vec3 vSW;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvSUv = uv; vSW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec2 vSUv; varying vec3 vSW;
uniform vec3 uDeep, uShallow, uSkyC, uHaze, uGlint, uFoam; uniform float uFlow, uSTime, uSSky, uDull;
float cHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cNoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(cHash(i), cHash(i + vec2(1, 0)), u.x), mix(cHash(i + vec2(0, 1)), cHash(i + vec2(1, 1)), u.x), u.y); }
float cFlow(vec2 p) { float t = uSTime * uFlow; return cNoise(vec2(p.x * 3.6, p.y * 0.7 - t * 0.8)) * 0.5 + cNoise(vec2(p.x * 7.0, p.y * 1.8 - t * 1.6)) * 0.3 + cNoise(vec2(p.x * 14.0, p.y * 4.5 - t * 2.6)) * 0.2; }`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
  vec2 sp = vec2(vSUv.x * 1.3, vSUv.y);
  float fl = cFlow(sp), edge = abs(vSUv.x);
  vec3 wc = mix(uDeep, uShallow, smoothstep(0.4, 1.0, edge));
  wc *= 0.85 + 0.4 * smoothstep(0.45, 0.85, fl) * (1.0 - 0.7 * uDull);
  wc = mix(wc, uFoam, 0.28 * smoothstep(0.88, 1.0, edge) * smoothstep(0.4, 0.7, cNoise(sp * vec2(3.0, 1.4) + uSTime * vec2(0.0, -0.3))));
  diffuseColor.rgb = wc;
  diffuseColor.a = mix(0.92, 0.5, smoothstep(0.75, 1.1, edge));`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
  { float e = 0.05, a0 = cFlow(sp), ax = cFlow(sp + vec2(e, 0.0)), az = cFlow(sp + vec2(0.0, e));
    normal = normalize(normal + (1.0 - uDull) * (viewMatrix * vec4((a0 - ax) * 0.7, 0.0, (a0 - az) * 0.7, 0.0)).xyz); }`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
  { vec3 vd = normalize(cameraPosition - vSW);
    float fres = pow(1.0 - clamp(vd.y, 0.0, 1.0), 3.0);
    float streak = smoothstep(0.5, 0.85, fl);
    float open = 1.0 - smoothstep(0.8, 1.1, edge);
    float live = 1.0 - uDull;
    totalEmissiveRadiance += (uSkyC * (0.05 + 0.3 * fres) + uHaze * 0.1 * streak) * uSSky * open * live;
    float gl = smoothstep(0.93, 0.99, cNoise(vec2(sp.x * 11.0, sp.y * 5.0 - uSTime * uFlow * 2.4)));
    totalEmissiveRadiance += uGlint * gl * streak * 0.3 * uSSky * live; }`,
        );
    };
    mat.customProgramCacheKey = () => "culvert-water";
    const w = new THREE.Mesh(geo, mat);
    w.renderOrder = 1;
    add(w);
  }

  // --- Stone. One rough block, instanced for every course of every wall, the parapet, the spur and the fallen blocks.
  const stoneMap = blockTex();
  // a dressed block, its faces a little out of true and its arrises worn
  const blockGeo = (() => {
    const geo = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), p = geo.getAttribute("position"), rr = rng(4);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), corner = Math.abs(x) + Math.abs(y) + Math.abs(z) > 1.4 ? 0.9 : 1;
      p.setXYZ(i, x * corner * (1 + (rr() - 0.5) * 0.06), y * corner * (1 + (rr() - 0.5) * 0.05), z * corner * (1 + (rr() - 0.5) * 0.06));
    }
    geo.computeVertexNormals();
    return geo;
  })();
  const blocks: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();
  const block = (x: number, y: number, z: number, w: number, h: number, d: number, rot = 0, tilt = 0, shade = 1) => {
    eu.set(tilt * (r() - 0.5), rot, tilt * (r() - 0.5));
    q.setFromEuler(eu);
    mm.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d));
    const base = new THREE.Color(L.stone[Math.floor(r() * L.stone.length)]!);
    blocks.push({ m: mm.clone(), c: base.multiplyScalar(shade * (0.85 + r() * 0.25)) });
  };
  /**
   * A wall of coursed stone from (x0, z0) to (x1, z1) (along x or along z), `thick` through, from `y0` to a top that
   * wavers round `top` (ruined: lower in places, a course or two gone), and a few fallen blocks at its foot on `side`.
   */
  const wall = (x0: number, z0: number, x1: number, z1: number, y0: number, top: number, thick: number, ruin = 0.5, side = 0, shade = 1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, rot = Math.atan2(-uz, ux);
    const ch = 0.3;
    for (let y = y0, ci = 0; y < top - 0.05; y += ch, ci++) {
      let s = ci % 2 ? -0.35 : 0;
      while (s < len) {
        const w = Math.min(len - Math.max(0, s), 0.55 + r() * 0.45);
        const mid = Math.max(0, s) + w / 2;
        // the ruined top: how high the wall still stands here
        const stand = top - ruin * (0.5 + 0.5 * Math.sin(mid * 0.7 + x0 * 0.3 + z0 * 0.2)) * (0.5 + r() * 0.8) - (r() < 0.06 ? 0.6 : 0);
        if (y + ch * 0.5 < stand && w > 0.15) {
          const cx = x0 + ux * mid, cz = z0 + uz * mid;
          block(cx + (r() - 0.5) * 0.04, y + ch / 2, cz + (r() - 0.5) * 0.04, w - 0.03, ch - 0.02, thick * (0.92 + r() * 0.1), rot + (r() - 0.5) * 0.04, 0.03, shade);
        }
        s += w;
      }
    }
    // fallen at its foot
    if (side)
      for (let s = 0.5; s < len; s += 1.2 + r() * 2.5) {
        if (r() < 0.5) continue;
        const cx = x0 + ux * s - uz * side * (thick / 2 + 0.3 + r() * 0.4), cz = z0 + uz * s + ux * side * (thick / 2 + 0.3 + r() * 0.4);
        const t = tileAt(cx, cz);
        if (t !== "#" && (inBasin(cx, cz) || t === "~")) continue; // nothing on open ground inside the board
        block(cx, culvertHeight(cx, cz) + 0.1, cz, 0.45 + r() * 0.3, 0.26, 0.4 + r() * 0.2, r() * 3, 0.5, shade);
      }
  };
  const W = L.wall;
  // the basin's walls: west, south (the breach in it), east (the grate in it). Their basin face on the tile's edge.
  const C = L.corner;
  wall(-24, B.z0 - 0.2, -24, C.z0, 0, W, 1, 0.6, 1);
  wall(C.x1, 21, L.breach.x0 - 0.2, 21, 0, W, 1, 0.7, 1);
  // the fallen corner (exit C): the walls' broken ends, stepping down, and the corner's stones spilled out along the way
  // down and heaped either side of it, none inside the basin's open floor
  for (let i = 0; i < 3; i++) {
    block(-24 + (r() - 0.5) * 0.1, 0.22 + 0.1 * (2 - i), C.z0 + 0.4 + i * 0.55, 0.95, 0.45 + 0.25 * (2 - i), 0.5, (r() - 0.5) * 0.3, 0.25);
    block(C.x1 - 0.4 - i * 0.55, 0.22 + 0.1 * (2 - i), 21 + (r() - 0.5) * 0.1, 0.5, 0.45 + 0.25 * (2 - i), 0.95, (r() - 0.5) * 0.3, 0.25);
  }
  for (let i = 0; i < 46; i++) {
    const along = 1.2 + r() * 9, side = (r() < 0.5 ? -1 : 1) * (0.6 + r() * r() * 3.4);
    const [cx, cz] = C.at;
    const x = cx - (along - side) / Math.SQRT2, z = cz + (along + side) / Math.SQRT2;
    if (inBasin(x, z) || (Math.abs(side) < 1.6 && r() < 0.7)) continue; // the way itself is mostly clear
    const s = 0.35 + r() * 0.5 * (1 - along / 12);
    block(x, culvertHeight(x, z) + s * 0.25, z, s * 1.5, s * 0.75, s * 1.2, r() * 3, 0.45, 0.9);
  }
  wall(L.breach.x1 + 0.2, 21, 12.5, 21, 0, W, 1, 0.7, 1);
  wall(12, B.z0 - 0.2, 12, L.grate.z0 - 0.15, 0, W, 1, 0.5, -1);
  wall(12, L.grate.z1 + 0.15, 12, 21, 0, W, 1, 0.5, -1);
  // the breach's broken ends, lower
  for (const x of [L.breach.x0 - 0.6, L.breach.x1 + 0.6]) block(x, 0.25, 21 + (r() - 0.5) * 0.3, 0.7, 0.5, 0.9, r(), 0.3);
  // the embankment's stone face, the basin's north side, and the wing walls of the tunnel's mouth, with the headwall
  wall(-24.5, -7, S.x0 - 1, -7, 0, L.bank + 0.1, 1, 0.25, 1, 0.9);
  wall(S.x1 + 1, -7, 12.5, -7, 0, L.bank + 0.1, 1, 0.25, 1, 0.9);
  wall(S.x0 - 0.5, V.z1, S.x0 - 0.5, E.face, 0, L.bank + 0.1, 1, 0.2, 0, 0.85);
  wall(S.x1 + 0.5, V.z1, S.x1 + 0.5, E.face, 0, L.bank + 0.1, 1, 0.2, 0, 0.85);
  // the inlet's walls north of the embankment, stepping down with its slope
  for (const x of [S.x0 - 0.5, S.x1 + 0.5])
    for (let z = V.z0; z > E.foot - 6; z -= 1) {
      const top = z > E.top ? L.bank : Math.max(L.land + 0.4, L.land + (L.bank - L.land) * smooth(E.foot, E.top, z) + 0.3);
      wall(x, z, x, z - 1, inletFloor(z) - 0.2, top, 1, 0.15);
    }
  // the apron's broken parapet by the fire, low; the spur that walls off the far-bank pocket; the fallen blocks
  for (let z = Math.round(B.z0 + 0.5); z <= 20; z++)
    for (let x = -23; x <= 11; x++) {
      if (!solid(x, z) || Math.hypot(x, z) < 1.6) continue;
      const parapet = Math.hypot(x, z) < 4.5, spur = x >= 9 && z >= 13;
      if (parapet) wall(x - 0.5, z, x + 0.5, z, 0, 0.75 + r() * 0.2, 0.85, 0.35);
      else if (spur) {
        // the old wing wall's spur, fallen into a ragged line of big blocks
        block(x, 0.32, z, 0.95, 0.62, 0.95, (r() - 0.5) * 0.3, 0.15, 0.95);
        block(x + (r() - 0.5) * 0.15, 0.8 + r() * 0.1, z + (r() - 0.5) * 0.15, 0.8, 0.4, 0.8, r(), 0.25);
      } else {
        // a fallen block of the culvert: big dressed stone, tipped, half sunk in the silt, and a smaller one beside it
        block(x + (r() - 0.5) * 0.1, 0.32, z + (r() - 0.5) * 0.1, 0.95, 0.7, 0.9, r() * 3, 0.35, 0.95);
        block(x + (r() - 0.5) * 0.3, 0.78, z + (r() - 0.5) * 0.3, 0.6, 0.35, 0.55, r() * 3, 0.5);
      }
    }

  // --- The fallen arch: the old span lying across the stream, its voussoirs side by side making a rough deck at the
  // floor's height (the one dry way over), a few lying broken in the water either side.
  {
    const cx = (ax0 + ax1) / 2, cz = (az0 + az1) / 2;
    // find where the water is under it, so the deck reaches bank to bank
    let zN = cz, zS = cz;
    while (culvertStreamDist(cx, zN) < 2.4 && zN > cz - 6) zN -= 0.25;
    while (culvertStreamDist(cx, zS) < 2.4 && zS < cz + 6) zS += 0.25;
    // the span lay down across the stream: its big dressed stones in rough staggered courses, a deck at the floor's
    // height, joints open between them, a few tipped
    let row = 0;
    for (let z = zN - 0.35; z < zS + 0.3; row++) {
      const dz = 0.62 + r() * 0.3;
      for (let x = ax0 - 0.45 + (row % 2 ? 0.45 : 0) * r(); x < ax1 + 0.45; ) {
        const dx = Math.min(ax1 + 0.5 - x, 0.75 + r() * 0.45);
        if (dx > 0.25) block(x + dx / 2, -0.2 + (r() < 0.12 ? 0.05 : 0), z + dz / 2, dx - 0.07, 0.56, dz - 0.07, (r() - 0.5) * 0.1, r() < 0.15 ? 0.1 : 0.025, 1.3);
        x += dx;
      }
      z += dz;
    }
    // its keystone end and a broken springer lying askew at the banks
    block(ax0 - 0.9, 0.05, zN + 0.2, 0.7, 0.4, 1.1, 0.5, 0.2);
    block(ax1 + 0.9, 0.05, zS - 0.3, 0.6, 0.35, 0.9, -0.4, 0.25);
    // pieces of it in the stream, up- and downstream of the deck
    for (let i = 0; i < 9; i++) {
      const x = (r() < 0.5 ? ax0 - 1 - r() * 2 : ax1 + 1 + r() * 2), z = cz + (r() - 0.5) * 2.2;
      if (culvertStreamDist(x, z) > 1.5) continue;
      block(x, -0.25, z, 0.5 + r() * 0.3, 0.32, 0.45 + r() * 0.3, r() * 3, 0.8, 0.8);
    }
  }

  {
    const mat = M(new THREE.MeshStandardMaterial({ map: stoneMap, color: "#ffffff", roughness: 0.92 }));
    const im = new THREE.InstancedMesh(blockGeo, mat, blocks.length);
    blocks.forEach((b2, i) => (im.setMatrixAt(i, b2.m), im.setColorAt(i, b2.c)));
    im.castShadow = im.receiveShadow = true;
    add(im);
  }

  // --- The tunnel: the vault through the embankment over the stream and the ledge, its arch on the headwall, dark inside.
  {
    const x0 = S.x0 - 1, x1 = S.x1 + 1, spring = 2.0, crown = 2.75, top = L.bank - 0.06;
    const hx0 = S.x0, hx1 = S.x1, mid = (hx0 + hx1) / 2, half = (hx1 - hx0) / 2;
    // a segmental arch: the radius that rises (crown - spring) over the half-span
    const rise = crown - spring, R = (half * half + rise * rise) / (2 * rise), cy = crown - R, a0 = Math.asin(half / R);
    // the vault's section: the headwall's outline with the arch cut up into it from below
    const sh = new THREE.Shape();
    sh.moveTo(x0, -0.5);
    sh.lineTo(hx0, -0.5);
    sh.lineTo(hx0, spring);
    for (let i = 0; i <= 24; i++) {
      const a = -a0 + (2 * a0 * i) / 24;
      sh.lineTo(mid + Math.sin(a) * R, cy + Math.cos(a) * R);
    }
    sh.lineTo(hx1, -0.5);
    sh.lineTo(x1, -0.5);
    sh.lineTo(x1, top);
    sh.lineTo(x0, top);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: V.z1 - V.z0, bevelEnabled: false, curveSegments: 24 });
    // the shape is drawn in x, y; extruded along z from V.z0 to V.z1
    geo.translate(0, 0, V.z0);
    const face = M(new THREE.MeshStandardMaterial({ map: stoneTex(14), color: "#d2c8b6", roughness: 0.95 }));
    const inner = M(new THREE.MeshStandardMaterial({ color: "#2a2620", roughness: 1 }));
    const vault = new THREE.Mesh(geo, [face, inner]);
    vault.castShadow = vault.receiveShadow = true;
    add(vault);

    // the arch's ring of voussoirs on the headwall, and its keystone
    for (let i = 0; i <= 14; i++) {
      const a = -a0 + (2 * a0 * i) / 14;
      const px = mid + Math.sin(a) * (R + 0.22), py = cy + Math.cos(a) * (R + 0.22);
      const v = new THREE.Mesh(new THREE.BoxGeometry(i === 7 ? 0.5 : 0.42, i === 7 ? 0.62 : 0.5, 0.25), face);
      v.position.set(px, py, V.z1 + 0.1);
      v.rotation.z = -a;
      v.castShadow = true;
      add(v);
    }
    // the dark inside: soot and damp on the ledge's floor under it, fading out at the mouth
    const shadeTex = canvasTex(64, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, "rgba(8,8,10,0.9)");
      gr.addColorStop(0.75, "rgba(8,8,10,0.75)");
      gr.addColorStop(1, "rgba(8,8,10,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    shadeTex.wrapS = shadeTex.wrapT = THREE.ClampToEdgeWrapping;
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(hx1 - hx0, V.z1 - V.z0 + 1.2), M(new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false })));
    dark.rotation.x = -Math.PI / 2;
    dark.position.set(mid, 0.02, (V.z0 + V.z1 + 1.2) / 2);
    dark.renderOrder = 2;
    add(dark);
  }

  // --- The road along the embankment's top, running off east and west.
  {
    const pts: number[] = [], uvs: number[] = [], idx: number[] = [];
    const half = L.road.half + 0.9;
    let n = 0, v = 0, prev: [number, number] | null = null;
    for (let x = -260; x <= 260; x += 0.75) {
      const z = L.road.z + Math.sin(x * 0.012) * (Math.abs(x) > 40 ? 3 : 0) * smooth(40, 90, Math.abs(x));
      if (prev) v += Math.hypot(x - prev[0], z - prev[1]) / 6;
      prev = [x, z];
      const y = L.bank + 0.02;
      pts.push(x, y, z + half, x, y, z - half);
      uvs.push(0, v, 1, v);
      if (n > 0) idx.push(2 * n - 2, 2 * n - 1, 2 * n, 2 * n - 1, 2 * n + 1, 2 * n);
      n++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = M(new THREE.MeshStandardMaterial({ map: roadTex(), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, side: THREE.DoubleSide }));
    const road = new THREE.Mesh(geo, mat);
    road.receiveShadow = true;
    road.renderOrder = 1;
    add(road);
    // a broken kerb of stones along the road's south edge, over the basin
    for (let x = -26; x <= 14; x += 0.7 + r() * 0.6) {
      if (r() < 0.35) continue;
      block(x, L.bank + 0.1, L.road.z + L.road.half + 0.7 + (r() - 0.5) * 0.2, 0.5, 0.25, 0.4, r() * 0.4, 0.3);
    }
  }

  // --- The grate where the stream leaves: a stone frame in the east wall, iron bars down into the water, a lintel.
  {
    const G = L.grate, iron = M(new THREE.MeshStandardMaterial({ color: "#3a332d", roughness: 0.6, metalness: 0.5 }));
    const frame = M(new THREE.MeshStandardMaterial({ map: stoneMap, color: "#b2a898", roughness: 0.9 }));
    for (const z of [G.z0 - 0.05, G.z1 + 0.05]) {
      const j = new THREE.Mesh(new THREE.BoxGeometry(1.05, W + 0.25, 0.4), frame);
      j.position.set(G.x, (W + 0.25) / 2 - 0.3, z);
      j.castShadow = true;
      add(j);
    }

    for (let z = G.z0 + 0.2; z < G.z1 - 0.1; z += 0.26) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, W + 0.6, 6), iron);
      bar.position.set(G.x - 0.1, (W + 0.6) / 2 - 0.5, z);
      bar.rotation.z = (r() - 0.5) * 0.05;
      add(bar);
    }
    for (const y of [0.25, W - 0.2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, G.z1 - G.z0), iron);
      rail.position.set(G.x - 0.1, y, (G.z0 + G.z1) / 2);
      add(rail);
    }
    // the rubbish the grate holds back: sticks and weed against its bars
    for (let i = 0; i < 14; i++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.6 + r() * 0.8, 5), M(new THREE.MeshStandardMaterial({ color: "#4a3a28", roughness: 1 })));
      st.position.set(G.x - 0.4 - r() * 0.5, L.water.y + 0.03, G.z0 + 0.4 + r() * (G.z1 - G.z0 - 0.8));
      st.rotation.set(Math.PI / 2, r() * 3, 0);
      add(st);
    }
  }

  // --- Reeds: thick in Fen's patch (open ground: low, knee to waist high), in clumps at the water's edge, none on the
  // arch, the spots or the hide; and along the channels outside.
  {
    const blade = new THREE.ConeGeometry(0.03, 1, 3, 1, true);
    blade.translate(0, 0.5, 0);
    const head = new THREE.CapsuleGeometry(0.03, 0.12, 2, 6);
    const reeds: THREE.Matrix4[] = [], tints: THREE.Color[] = [], heads: THREE.Matrix4[] = [];
    const [hx, hz] = [-16, -8];
    const clump = (cx: number, cz: number, n: number, hmax: number) => {
      for (let k = 0; k < n; k++) {
        const lean = 0.15 + r() * 0.2;
        eu.set((r() - 0.5) * lean, r() * 6, (r() - 0.5) * lean);
        q.setFromEuler(eu);
        const h = hmax * (0.55 + r() * 0.45), px = cx + (r() - 0.5) * 0.45, pz = cz + (r() - 0.5) * 0.45;
        const y = culvertHeight(px, pz) - 0.02;
        mm.compose(new THREE.Vector3(px, y, pz), q, new THREE.Vector3(1, h, 1));
        reeds.push(mm.clone());
        tints.push(new THREE.Color().setHSL(0.12 + r() * 0.09, 0.32 + r() * 0.2, 0.42 + r() * 0.2));
        if (r() < 0.12) heads.push(new THREE.Matrix4().compose(new THREE.Vector3(0, h * 0.92, 0).applyQuaternion(q).add(new THREE.Vector3(px, y, pz)), q, new THREE.Vector3(1, 1, 1)));
      }
    };
    const [fx0, fz0, fx1, fz1] = RUN6_PLACE.fenPatch;
    for (let x = fx0 - 0.4; x <= fx1 + 0.4; x += 0.55)
      for (let z = fz0 - 0.4; z <= fz1 + 0.4; z += 0.55) {
        if (spots.has(`${Math.round(x)},${Math.round(z)}`) && r() < 0.7) continue;
        if (r() < 0.25) continue;
        clump(x + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.3, 5 + Math.floor(r() * 7), 0.85);
      }
    // at the water: walk the line, clumps either side at the waterline
    for (let i = 0; i < LINE.length; i += 2) {
      const [x, z] = LINE[i]!, [x2, z2] = LINE[Math.min(LINE.length - 1, i + 2)]!;
      const far = Math.max(Math.abs(x + 6) - 34, Math.abs(z - 4) - 34);
      if (far > 80) continue;
      const tx = x2 - x, tz = z2 - z, l = Math.hypot(tx, tz) || 1;
      for (const side of [-1, 1]) {
        const thick = Math.sin(i * 0.05 + side) * 0.5 + Math.sin(i * 0.13 + side * 2) * 0.3;
        if (thick < 0.05 || r() < 0.55) continue;
        const d = 1.55 + r() * 0.35, cx = x - (tz / l) * side * d, cz = z + (tx / l) * side * d;
        if (onArch(cx, cz) || Math.hypot(cx - hx, cz - hz) < 1.5) continue;
        if (inSlot(cx) && cz < E.face && cz > V.z0) continue; // none in the tunnel
        if (Math.abs(cx - L.grate.x) < 1.2) continue;
        clump(cx, cz, 4 + Math.floor(r() * (thick > 0.35 ? 10 : 5)), inBasin(cx, cz) ? 0.8 : 1.1);
      }
    }
    const mat = M(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, side: THREE.DoubleSide }));
    const ri = new THREE.InstancedMesh(blade, mat, reeds.length);
    reeds.forEach((m2, i) => (ri.setMatrixAt(i, m2), ri.setColorAt(i, tints[i]!)));
    add(ri);
    const hm = M(new THREE.MeshStandardMaterial({ color: "#5a3e26", roughness: 1 }));
    const hi = new THREE.InstancedMesh(head, hm, Math.max(1, heads.length));
    heads.forEach((m2, i) => hi.setMatrixAt(i, m2));
    hi.count = heads.length;
    add(hi);
  }

  // --- Stones in the stream and at its edges, rubble on the floor (small, flat, set in the silt), weeds in the joints.
  {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.getAttribute("position");
    const rr = rng(3);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.85 + rr() * 0.3), p.getY(i) * (0.85 + rr() * 0.3), p.getZ(i) * (0.85 + rr() * 0.3));
    geo.computeVertexNormals();
    const ms: THREE.Matrix4[] = [], cs: THREE.Color[] = [];
    for (let i = 0; i < (low ? 500 : 1000); i++) {
      const j = Math.floor(r() * LINE.length), [x, z] = LINE[j]!;
      if (Math.max(Math.abs(x + 6) - 34, Math.abs(z - 4) - 34) > 60) continue;
      const a = r() * Math.PI * 2, d = r() < 0.2 ? r() * 1.2 : 1.3 + r() * 0.9;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (onArch(px, pz)) continue;
      const s = d < 1.2 ? 0.12 + r() * 0.16 : 0.06 + r() * 0.14;
      eu.set(r() * 3, r() * 6, r() * 3);
      q.setFromEuler(eu);
      mm.compose(new THREE.Vector3(px, culvertHeight(px, pz) + s * 0.2, pz), q, new THREE.Vector3(s, s * (0.5 + r() * 0.3), s * (0.8 + r() * 0.4)));
      ms.push(mm.clone());
      cs.push(new THREE.Color().setHSL(0.08 + r() * 0.04, 0.12 + r() * 0.1, d < 1.9 ? 0.2 + r() * 0.1 : 0.34 + r() * 0.14));
    }
    // rubble on the basin's floor: low chips of stone, more by the walls and the blocks
    for (let i = 0; i < (low ? 220 : 420); i++) {
      const x = B.x0 + r() * (B.x1 - B.x0), z = B.z0 + r() * (B.z1 - B.z0);
      const nearWall = Math.min(x - B.x0, B.x1 - x, z - B.z0, B.z1 - z) < 2 || [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dz]) => solid(Math.round(x) + dx!, Math.round(z) + dz!));
      if (!nearWall && r() < 0.6) continue;
      if (culvertStreamDist(x, z) < 2.3 || Math.hypot(x, z) < 2.8 || spots.has(`${Math.round(x)},${Math.round(z)}`)) continue;
      const s = 0.06 + r() * 0.12;
      eu.set(r() * 0.5, r() * 6, r() * 0.5);
      q.setFromEuler(eu);
      mm.compose(new THREE.Vector3(x, s * 0.15, z), q, new THREE.Vector3(s * 1.4, s * 0.45, s));
      ms.push(mm.clone());
      cs.push(new THREE.Color(L.stone[Math.floor(r() * L.stone.length)]!).multiplyScalar(0.55 + r() * 0.3));
    }
    const mat = M(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6, flatShading: true }));
    const si = new THREE.InstancedMesh(geo, mat, ms.length);
    ms.forEach((m2, i) => (si.setMatrixAt(i, m2), si.setColorAt(i, cs[i]!)));
    si.castShadow = si.receiveShadow = true;
    add(si);
  }

  // --- Grass: weeds come up through the basin's floor (short, sparse, in its silted parts) and grow long on the land.
  {
    const blade = new THREE.ConeGeometry(0.05, 1, 3, 1, true);
    blade.translate(0, 0.5, 0);
    const tufts: THREE.Matrix4[] = [], cs: THREE.Color[] = [];
    const N = low ? 2600 : 5600;
    for (let i = 0; i < N; i++) {
      const x = -70 + r() * 130, z = -50 + r() * 110;
      const inB = inBasin(x, z), dS = culvertStreamDist(x, z);
      if (inB) {
        if (r() < 0.55 || tileAt(x, z) !== "." || spots.has(`${Math.round(x)},${Math.round(z)}`) || Math.hypot(x, z) < 3.2) continue;
        if (flagWeight(x, z, dS, () => 0.5) > 0.7 && r() < 0.8) continue;
      }
      if (dS < 2.3) continue;
      if (Math.abs(z - L.road.z) < L.road.half + 0.4 || (z < E.face && z > E.top - 0.2 && !inB && Math.abs(z - L.road.z) < 4)) continue;
      if (inSlot(x) && z < E.face && z > E.foot - 10) continue;
      if (Math.abs(z - 21) < 0.6 || Math.abs(x + 24) < 0.6 || (Math.abs(x - 12) < 0.6 && z > B.z0 && z < 21.5)) continue;
      const y = culvertHeight(x, z);
      const n = 4 + Math.floor(r() * 5), h0 = inB ? 0.15 + r() * 0.2 : 0.3 + r() * 0.45;
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2, lean = 0.25 + r() * 0.45;
        eu.set(Math.cos(a) * lean, 0, Math.sin(a) * lean);
        q.setFromEuler(eu);
        mm.compose(new THREE.Vector3(x + (r() - 0.5) * 0.12, y - 0.02, z + (r() - 0.5) * 0.12), q, new THREE.Vector3(1, h0 * (0.7 + r() * 0.5), 1));
        tufts.push(mm.clone());
        cs.push(new THREE.Color(L.grass[Math.floor(r() * L.grass.length)]!).multiplyScalar(1.2 + r() * 0.4));
      }
    }
    const gm = M(new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide }));
    const gi = new THREE.InstancedMesh(blade, gm, tufts.length);
    tufts.forEach((m2, i) => (gi.setMatrixAt(i, m2), gi.setColorAt(i, cs[i]!)));
    add(gi);
    // bushes and a few dead trees out on the land, none on the road or the bank's face
    const bush = new THREE.IcosahedronGeometry(0.5, 1);
    const bmat = M(new THREE.MeshStandardMaterial({ color: "#5d5f36", roughness: 1, flatShading: true }));
    for (let i = 0; i < 110; i++) {
      const x = -80 + r() * 150, z = -60 + r() * 130;
      if (inBasin(x, z) || (x > B.x0 - 1.5 && x < B.x1 + 1.5 && z > B.z0 - 1 && z < B.z1 + 1.5)) continue;
      if (z < E.face + 1 && z > E.foot - 1) continue;
      if (culvertStreamDist(x, z) < 3.5 || Math.abs(x - gullyX(z)) < 4.5 && z > 20) continue;
      const s = 0.6 + r() * 1.0, b2 = new THREE.Mesh(bush, bmat);
      b2.scale.set(s * (1 + r() * 0.5), s * 0.6, s * (1 + r() * 0.4));
      b2.position.set(x, culvertHeight(x, z) + s * 0.15, z);
      b2.rotation.y = r() * 6;
      b2.castShadow = true;
      add(b2);
    }
    const bark = M(new THREE.MeshStandardMaterial({ color: "#3e3328", roughness: 1 }));
    for (let i = 0; i < 16; i++) {
      const x = -70 + r() * 130, z = -50 + r() * 110;
      if (x > B.x0 - 3 && x < B.x1 + 3 && z > E.foot - 2 && z < B.z1 + 3) continue;
      if (culvertStreamDist(x, z) < 4 || Math.abs(z - L.road.z) < 5) continue;
      const h = 2.5 + r() * 3, y = culvertHeight(x, z);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * h * 0.3, 0.2 * h * 0.3, h, 6), bark);
      tr.position.set(x, y + h / 2, z);
      tr.rotation.z = (r() - 0.5) * 0.2;
      tr.castShadow = true;
      add(tr);
      for (let k = 0; k < 3; k++) {
        const len = h * (0.3 + r() * 0.3), br = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * h, 0.045 * h, len, 5), bark);
        br.position.set(x + (r() - 0.5) * 0.4, y + h * (0.5 + r() * 0.4), z + (r() - 0.5) * 0.4);
        br.rotation.set((r() - 0.5) * 1.6, r() * 6, (r() - 0.5) * 1.6);
        add(br);
      }
    }
  }

  for (const m of new Set(mats)) tweak(m);
}
