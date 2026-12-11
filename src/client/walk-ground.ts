// The day walk's ground (Part 2, between runs 5 and 6): the maps thread's dressing of their four stretches, so the road
// reads as a real road across wreck land by day, not painted strips. Drawn in code. Nothing here changes play: every
// walkable tile stays level at the ground's height, and everything that stands is on a solid tile or off the board.
// World units are tiles, the origin at the board's middle, x along the road (east) and z across it (south).
//
// What it draws: the land to the horizon, low and broken, rising and falling only off the board (so the walkers stay on
// level ground): on stretch 2 the land falls away all round the crest and steeply past the rise's edge; on stretch 4
// banks of wreck rise either side of the side path, so it reads as going down into a cut. The road as a worn track on
// past both ends. The wrecks: heaps of old dressed stone and timber, on the board's wreck tiles and scattered out to the
// horizon. The order's road posts, cold, their cages empty. And the hamlet's houses (stretch 3): low walls of daub,
// boards and reused stone, lean-to plank roofs, every door open.

import * as THREE from "three";
import { WALK_BOARDS } from "../engine/daywalk-boards.js";
import { walkPieces, type Stretch } from "../engine/daywalk.js";
import { frontTex, roofTex } from "./city-look.js";
import { earthTex, rng, roadTex, roughStone, stoneTex } from "./wayside-ground.js";

/** The look's numbers (the maps thread's). */
export const WALK_GROUND = {
  /** The road's centre line ribbon: half-width past the board's road half, and how far it runs on past each end. */
  road: { extra: 0.9, on: 90 },
  /** How high the land is off the board: low lumps near it, rolling far off. */
  land: { lump: 0.35, hill: 1.1 },
  /** Stretch 2: the road's height along it (metres over the start), from the maps thread's profile; the land round the
   * crest falls by the road's height, and past the rise's edge by `drop` more. */
  rise: { road: [[0, 0], [20, 0.8], [34, 2.6], [42, 2.8], [56, 2.0], [70, 1.6]] as [number, number][], drop: 7 },
  /** Stretch 4: the side path's fall from the fork (metres), shown as banks rising either side of it. */
  cut: { fall: [[0, 0], [8, 0.6], [20, 1.6], [24, 1.8]] as [number, number][], reach: 5 },
  /** Ground colours (multiplied over the earth): the lane and yard packed, the side path trodden dark, the dark ground. */
  tint: { yard: "#c8bca4", path: "#e4d8c0", dark: "#3a3440", wreck: "#8c8070", far: "#b8ae98" },
  /** The order's road posts: every `every` tiles along the road, `off` tiles to its left. */
  posts: { every: 27, off: 7.2 },
  /** Houses: wall height, the lean-to's high side (on the lane) and its overhang. */
  house: { wall: 1.35, ridge: 1.75, over: 0.25 },
  stone: ["#bdb3a2", "#a89e8e", "#c9bfae", "#968c7c", "#b0a48e"],
  timber: ["#5a4838", "#4a3c30", "#6a5644"],
};

const W_OK = new Set(["r", ".", "y", "d", "p"]);
const smooth = (a: number, b: number, t: number) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const along = (pts: [number, number][], x: number) => {
  if (x <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!, [bx, by] = pts[i]!;
    if (x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax);
  }
  return pts[pts.length - 1]![1];
};

/** Draws stretch `n`'s ground and pieces into `group`. */
export function dressWalkGround(group: THREE.Group, n: Stretch, low = false) {
  const B = WALK_BOARDS[n], rows = B.rows, f = B.frame, Wd = rows[0]!.length, Hd = rows.length, hw = Wd / 2, hh = Hd / 2;
  const L = WALK_GROUND, r = rng(70 + n);
  const add = (o: THREE.Object3D) => (group.add(o), o);
  /** Board tile at a world point, and the world point of a frame point. */
  const tileAt = (x: number, z: number) => rows[Math.floor(z + hh)]?.[Math.floor(x + hw)];
  const wx = (fx: number) => fx - f.x0 + 0.5 - hw, wz = (fy: number) => fy - f.y0 + 0.5 - hh;
  const spot = (k: string) => B.spots[k] as [number, number];

  // Distance (tiles) from every tile of a margin round the board to the nearest walkable tile: the ground is level on the
  // board's walkable tiles and rises or falls only away from them.
  const M = 24, GW = Wd + 2 * M, GH = Hd + 2 * M, dist = new Float32Array(GW * GH).fill(1e9);
  const pathDist = new Float32Array(GW * GH).fill(1e9);
  {
    const q: number[] = [], qp: number[] = [];
    for (let y = 0; y < Hd; y++)
      for (let x = 0; x < Wd; x++) {
        const c = rows[y]![x]!, i = (y + M) * GW + x + M;
        if (W_OK.has(c)) (dist[i] = 0), q.push(i);
        if (c === "p") (pathDist[i] = 0), qp.push(i);
      }
    const sweep = (d: Float32Array, queue: number[]) => {
      // a few chamfer passes are enough at this size
      for (let pass = 0; pass < 2; pass++) {
        for (let y = 1; y < GH - 1; y++)
          for (let x = 1; x < GW - 1; x++) {
            const i = y * GW + x;
            d[i] = Math.min(d[i]!, d[i - 1]! + 1, d[i - GW]! + 1, d[i - GW - 1]! + 1.41, d[i - GW + 1]! + 1.41);
          }
        for (let y = GH - 2; y > 0; y--)
          for (let x = GW - 2; x > 0; x--) {
            const i = y * GW + x;
            d[i] = Math.min(d[i]!, d[i + 1]! + 1, d[i + GW]! + 1, d[i + GW + 1]! + 1.41, d[i + GW - 1]! + 1.41);
          }
      }
      void queue;
    };
    sweep(dist, q);
    sweep(pathDist, qp);
  }
  const sample = (d: Float32Array, x: number, z: number, far: number) => {
    // the least of the four tiles round a corner, so a vertex on a walkable tile's edge is level with it
    let m = 1e9;
    for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) {
      const gx = Math.floor(x + ox + hw) + M, gy = Math.floor(z + oz + hh) + M;
      m = Math.min(m, gx < 0 || gy < 0 || gx >= GW || gy >= GH ? 1e9 : d[gy * GW + gx]!);
    }
    if (m < 1e8) return m;
    // past the margin: how far outside the board, plus the margin
    const ox = Math.max(0, Math.abs(x) - hw), oz = Math.max(0, Math.abs(z) - hh);
    return Math.max(far, M + Math.hypot(ox, oz) * 0.5);
  };
  const roadPts = B.road.map(([x, y]) => [wx(x), wz(y)] as [number, number]);
  const roadZ = (x: number) => along(roadPts, x);
  const edge = n === 2 ? [wx(spot("riseEdge")[0]), wz(spot("riseEdge")[1])] : null;
  const fork = n === 4 ? [wx(spot("fork")[0]), wz(spot("fork")[1])] : null;

  /** The ground's height at (x, z). */
  const height = (x: number, z: number) => {
    const d = sample(dist, x, z, 30);
    if (d <= 0) return 0;
    const hill = (Math.sin(x * 0.045 + 0.7 * n) * Math.cos(z * 0.05) * 1.0 + Math.sin(x * 0.11 - z * 0.08) * 0.45 + Math.sin(x * 0.31 + z * 0.27) * 0.15) * L.land.hill;
    const lump = (Math.sin(x * 1.3 + z * 0.4) * 0.5 + Math.sin(x * 0.5 - z * 1.7) * 0.5) * L.land.lump;
    let h = lump * smooth(0.3, 2, d) + hill * smooth(4, 30, d);
    // so the road on past the board's ends stays on level ground
    const pastEnd = Math.abs(x) > hw - 1 ? smooth(L.road.extra + 2.5, 9, Math.abs(z - roadZ(x))) : 1;
    h *= pastEnd;
    if (n === 2) {
      // the crest: the land falls all round by the road's height there and on down, far off; past the rise's edge, a
      // long fall to the low ground the view looks out over
      const roadH = along(L.rise.road, x + hw - 0.5 + f.x0);
      h -= (roadH * smooth(0.5, 9, d) + 3 * smooth(8, 45, d)) * pastEnd;
      // (all along: the board's left side is the high ground's edge, the rise's spur its furthest point)
      if (edge) h -= L.rise.drop * smooth(edge[1]! + 0.5, edge[1]! - 7, z) * (0.55 + 0.45 * (1 - smooth(10, 30, Math.abs(x - edge[0]!))));
    }
    if (n === 4 && fork) {
      // banks of wreck rising either side of the side path, higher the further it goes down from the fork
      const pd = sample(pathDist, x, z, 99);
      if (pd < L.cut.reach + 3) {
        const down = along(L.cut.fall, Math.hypot(x - fork[0]!, z - fork[1]!));
        h += down * (1 - smooth(L.cut.reach, L.cut.reach + 3, pd)) * smooth(0, 1.4, d);
      }
    }
    return h;
  };

  // --- The land.
  {
    const S = n === 2 ? 520 : 340, N = low ? 150 : n === 2 ? 340 : 260;
    const geo = new THREE.PlaneGeometry(S, S, N, N);
    geo.rotateX(-Math.PI / 2);
    const p = geo.getAttribute("position");
    const col: number[] = [];
    const c = new THREE.Color(), T = L.tint;
    const yard = new THREE.Color(T.yard), path = new THREE.Color(T.path), dark = new THREE.Color(T.dark), wreck = new THREE.Color(T.wreck), far = new THREE.Color(T.far);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, height(x, z) - 0.02);
      const t = tileAt(x, z), d = sample(dist, x, z, 30);
      c.setRGB(1, 1, 1).lerp(new THREE.Color("#d8dcb8"), 0.18 + 0.18 * Math.sin(x * 0.27 + z * 0.19));
      if (t === "y" || t === "d") c.multiply(yard);
      else if (t === "p") c.multiply(path);
      else if (t === "x") c.copy(dark);
      else if (d > 0.5) c.lerp(wreck, 0.25 + 0.2 * Math.sin(x * 0.9 + z * 1.3));
      if (d > 26) c.lerp(far, Math.min(1, (d - 26) / 60));
      if (n === 4) c.multiplyScalar(0.92);
      // the earth's blotches are softer by day
      c.multiplyScalar(1.12);
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const map = earthTex();
    map.repeat.set(S / 9, S / 9);
    const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1 }));
    land.position.x = 0;
    land.receiveShadow = true;
    add(land);
  }

  // --- Stretch 4: the side path as a narrow worn tread of its own, from the fork down to the sign and a little past, so
  // a player at the fork sees there is a way down.
  if (n === 4) {
    const mid: [number, number][] = [];
    for (let y = Hd - 1; y >= 0; y--) {
      const xs = [...rows[y]!].flatMap((c, x) => (c === "p" ? [x] : []));
      if (xs.length) mid.push([xs.reduce((a, b) => a + b, 0) / xs.length + 0.5 - hw, y + 0.5 - hh]);
    }
    // smoothed, from the fork outward
    const pts: number[] = [], uvs: number[] = [], idx: number[] = [];
    let v = 0;
    mid.forEach(([x, z], i) => {
      const a = mid[Math.max(0, i - 1)]!, b = mid[Math.min(mid.length - 1, i + 1)]!;
      const sx = (a[0] + x * 2 + b[0]) / 4, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      if (i) v += Math.hypot(x - mid[i - 1]![0], z - mid[i - 1]![1]) / 6;
      const half = 1.05 - 0.35 * (i / mid.length), y = height(sx, z) + 0.015;
      pts.push(sx - nx * half, y, z - nz * half, sx + nx * half, y, z + nz * half);
      uvs.push(0, v, 1, v);
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const tread = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: roadTex(), color: "#f4ead8", transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, side: THREE.DoubleSide }));
    tread.renderOrder = 1;
    add(tread);
  }

  // --- The road: a worn track along the maps thread's centre line, on past both ends of the board.
  {
    const pts: number[] = [], uvs: number[] = [], idx: number[] = [];
    const half = B.roadHalf + L.road.extra;
    let k = 0, v = 0, prev: [number, number] | null = null;
    for (let x = -hw - L.road.on; x <= hw + L.road.on; x += 0.5) {
      const z = roadZ(x);
      if (prev) v += Math.hypot(x - prev[0], z - prev[1]) / 6;
      prev = [x, z];
      const wob = Math.sin(x * 0.9) * 0.12 + Math.sin(x * 0.37) * 0.2;
      // through the hamlet the lane is the road's width to the houses' fronts
      const wide = n === 3 ? 1.4 * smooth(-hw + 18, -hw + 22, x) * (1 - smooth(-hw + 55, -hw + 59, x)) : 0;
      pts.push(x, 0.012, z - half - wide + wob, x, 0.012, z + half + wide + wob * 0.6);
      uvs.push(0, v, 1, v);
      if (k > 0) idx.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
      k++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: roadTex(), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, side: THREE.DoubleSide }));
    road.receiveShadow = true;
    road.renderOrder = 1;
    add(road);
  }

  // --- The wrecks: on the board's wreck tiles, heaps of old dressed stone and broken timber, low; and out over the land
  // to the horizon, more of the same and bigger, some standing.
  {
    const stoneMap = stoneTex(5 + n);
    const stoneMats = L.stone.map((c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(1.25), map: stoneMap, roughness: 0.95 }));
    const woodMats = L.timber.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
    const heap = (x: number, z: number, size: number, y0: number) => {
      const g = new THREE.Group();
      const count = 2 + Math.floor(r() * 3 * size);
      for (let i = 0; i < count; i++) {
        const w = (0.35 + r() * 0.5) * size, h = (0.2 + r() * 0.35) * size, d = (0.3 + r() * 0.45) * size;
        const m = new THREE.Mesh(roughStone(w, h, d, r), stoneMats[Math.floor(r() * stoneMats.length)]!);
        m.position.set((r() - 0.5) * 0.7 * size, y0 + h * 0.35 + (i > 1 ? h * 0.5 * r() : 0), (r() - 0.5) * 0.7 * size);
        m.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
      if (r() < 0.55) {
        // a beam, broken, lying across the heap or stuck up out of it
        const len = (1.1 + r() * 1.4) * size, beam = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16 * size, 0.18 * size), woodMats[Math.floor(r() * woodMats.length)]!);
        beam.position.set((r() - 0.5) * 0.4, y0 + 0.25 * size, (r() - 0.5) * 0.4);
        beam.rotation.set((r() - 0.5) * 0.3, r() * 3, r() < 0.3 ? 0.6 + r() * 0.5 : (r() - 0.5) * 0.3);
        beam.castShadow = true;
        g.add(beam);
      }
      g.position.set(x, 0, z);
      add(g);
    };
    for (let y = 0; y < Hd; y++)
      for (let x = 0; x < Wd; x++) if (rows[y]![x] === "#") heap(x + 0.5 - hw, y + 0.5 - hh, 0.9, height(x + 0.5 - hw, y + 0.5 - hh));
    const far = low ? 90 : 180;
    for (let i = 0; i < far; i++) {
      const x = (r() - 0.5) * 300, z = (r() - 0.5) * 240;
      const d = sample(dist, x, z, 30);
      if (d < 2.5 || (Math.abs(x) > hw - 2 && Math.abs(z - roadZ(x)) < 6)) continue;
      if (n === 2 && edge && Math.abs(x - edge[0]!) < 7 && z < edge[1]! && z > edge[1]! - 6) continue; // the view from the edge stays open
      heap(x, z, 1 + r() * 1.6 * smooth(3, 40, d), height(x, z));
    }
  }

  // --- Dry scrub and stones on the land near the road (none on the road or the paths), so the ground has a grain close to.
  {
    const blade = new THREE.ConeGeometry(0.05, 0.42, 3);
    blade.translate(0, 0.21, 0);
    const tufts: THREE.Matrix4[] = [], stones: THREE.Matrix4[] = [], tc: THREE.Color[] = [], sc: THREE.Color[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sv = new THREE.Vector3();
    const count = low ? 2500 : 6000;
    for (let i = 0; i < count; i++) {
      const x = (r() - 0.5) * (Wd + 40), z = (r() - 0.5) * (Hd + 40), t = tileAt(x, z);
      if (t === "r" || t === "p" || t === "y" || t === "d" || t === "x" || t === "H") continue;
      if (Math.abs(z - roadZ(x)) < B.roadHalf + L.road.extra + 0.3) continue;
      const y = height(x, z);
      if (r() < 0.62) {
        // a tuft: three to five blades leaning out
        const k = 3 + Math.floor(r() * 3), s0 = 0.6 + r() * 0.8;
        const col = new THREE.Color(["#a89a60", "#8f8a52", "#b4a470", "#7c7648"][Math.floor(r() * 4)]!);
        for (let j = 0; j < k; j++) {
          e.set((r() - 0.5) * 0.9, r() * 6.3, (r() - 0.5) * 0.9);
          q.setFromEuler(e);
          m.compose(v.set(x + (r() - 0.5) * 0.2, y, z + (r() - 0.5) * 0.2), q, sv.set(s0, s0 * (0.7 + r() * 0.6), s0));
          tufts.push(m.clone());
          tc.push(col);
        }
      } else {
        const s1 = 0.08 + r() * r() * 0.3;
        e.set(r() * 3, r() * 3, r() * 3);
        q.setFromEuler(e);
        m.compose(v.set(x, y + s1 * 0.2, z), q, sv.set(s1 * (1 + r()), s1, s1 * (1 + r() * 0.6)));
        stones.push(m.clone());
        const k = 0.65 + r() * 0.35;
        sc.push(new THREE.Color(k, k * 0.96, k * 0.9));
      }
    }
    const ti = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial({ color: "#ffffff" }), tufts.length);
    tufts.forEach((mm, i) => (ti.setMatrixAt(i, mm), ti.setColorAt(i, tc[i]!)));
    add(ti);
    const si = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: "#c8bca8", roughness: 1, flatShading: true }), stones.length);
    stones.forEach((mm, i) => (si.setMatrixAt(i, mm), si.setColorAt(i, sc[i]!)));
    si.receiveShadow = true;
    add(si);
  }

  // --- The order's road posts by the road, cold: iron, an empty cage on an arm (the side path has none).
  if (n !== 3) {
    const iron = new THREE.MeshStandardMaterial({ color: "#3a3836", roughness: 0.6, metalness: 0.5 });
    const post = (x: number, z: number) => {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.3, 8), iron);
      shaft.position.y = 1.15;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.05), iron);
      arm.position.set(0.22, 2.15, 0);
      const cage = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.34, 0.025), iron);
        bar.position.set(Math.cos((k * Math.PI) / 2) * 0.12, 0, Math.sin((k * Math.PI) / 2) * 0.12);
        cage.add(bar);
      }
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 4), iron);
      cap.position.y = 0.22;
      cap.rotation.y = Math.PI / 4;
      cage.add(cap);
      cage.position.set(0.45, 1.88, 0);
      g.add(shaft, arm, cage);
      g.position.set(x, height(x, z), z);
      g.rotation.y = Math.PI / 2;
      g.rotation.z = (r() - 0.5) * 0.06;
      g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
      add(g);
    };
    for (let x = -hw - L.road.on + 8 + n * 5; x < hw + L.road.on; x += L.posts.every) {
      const z = roadZ(x) - L.posts.off;
      if (tileAt(x, z) && W_OK.has(tileAt(x, z)!)) continue;
      post(x, z);
    }
  }

  // --- The hamlet's houses (stretch 3): low walls, lean-to plank roofs high on the lane side, every door open.
  if (n === 3) {
    const H = L.house;
    const fronts = [1, 2, 3].map((k) => {
      const t = frontTex(k);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, color: k === 2 ? "#fff4e4" : "#f0e6d8" });
    });
    const roofMap = roofTex();
    const roofMat = new THREE.MeshStandardMaterial({ map: roofMap, roughness: 1, color: "#e6d8c4", side: THREE.DoubleSide });
    const dark = new THREE.MeshBasicMaterial({ color: "#140f0c" });
    const { houses } = walkPieces(n);
    const laneZ = roadZ(0);
    houses.forEach(([x0, y0, x1, y1], hi) => {
      const mat = fronts[hi % fronts.length]!;
      const ax = x0 - hw, bx = x1 + 1 - hw, az = y0 - hh, bz = y1 + 1 - hh;
      const north = (az + bz) / 2 < laneZ;
      // a doorway on an edge row: that row is the doorway's recess, the roof stops short of it
      const doorRows = new Set<number>();
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (rows[y]![x] === "d") doorRows.add(y);
      const rz0 = doorRows.has(y0) ? az + 1 : az, rz1 = doorRows.has(y1) ? bz - 1 : bz;
      // walls: a slab per face, the doorways cut out of them
      const faceZ = (z: number, inset: number, doors: number[]) => {
        const cuts = doors.map((x) => [x - hw + 0.12, x + 1 - hw - 0.12]).sort((a, b) => a[0]! - b[0]!);
        let from = ax;
        for (const [c0, c1] of [...cuts, [bx, bx]]) {
          if (c0! - from > 0.05) {
            const w = c0! - from, g = new THREE.BoxGeometry(w, H.wall, 0.28);
            const uv = g.getAttribute("uv");
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.5 + from * 0.5, 0.28 + uv.getY(i) * H.wall * 0.5);
            const m = new THREE.Mesh(g, mat);
            m.position.set(from + w / 2, H.wall / 2, z + inset);
            m.castShadow = m.receiveShadow = true;
            add(m);
          }
          from = c1!;
        }
      };
      const doorsOn = (y: number) => [...Array(x1 - x0 + 1).keys()].map((k) => x0 + k).filter((x) => rows[y]![x] === "d");
      faceZ(az, 0.14, doorsOn(y0));
      faceZ(bz, -0.14, doorsOn(y1));
      for (const x of [ax + 0.14, bx - 0.14]) {
        const d = bz - az, g = new THREE.BoxGeometry(0.28, H.wall, d);
        const m = new THREE.Mesh(g, mat);
        m.position.set(x, H.wall / 2, (az + bz) / 2);
        m.castShadow = m.receiveShadow = true;
        add(m);
      }
      // inside: dark, so an open door shows the dark within
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(bx - ax - 0.5, bz - az - 0.5).rotateX(-Math.PI / 2), dark);
      floor.position.set((ax + bx) / 2, 0.03, (az + bz) / 2);
      add(floor);
      // the lane-side door, open: a dark doorway in the face that looks on the lane (where the house has no real doorway there)
      const laneFace = north ? bz - 0.01 : az + 0.01;
      if (!doorRows.has(north ? y1 : y0)) {
        const dxw = ax + 1.2 + ((hi * 1.7) % Math.max(0.5, bx - ax - 2.6));
        const door = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.15), dark);
        door.position.set(dxw + 0.35, 0.58, laneFace + (north ? 0.02 : -0.02));
        if (!north) door.rotation.y = Math.PI;
        add(door);
        // the door itself, standing open against the wall
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.68), new THREE.MeshStandardMaterial({ color: "#5a4636", roughness: 0.9 }));
        leaf.position.set(dxw + 0.75, 0.56, laneFace + (north ? 0.36 : -0.36));
        leaf.rotation.y = north ? -0.35 : 0.35;
        leaf.castShadow = true;
        add(leaf);
      }
      // the lean-to roof: high on the lane side, low at the back, over the house but not its doorway recesses
      const hiZ = north ? rz1 + H.over : rz0 - H.over, loZ = north ? rz0 - H.over : rz1 + H.over;
      const pos = [ax - H.over, H.ridge, hiZ, bx + H.over, H.ridge, hiZ, bx + H.over, H.wall, loZ, ax - H.over, H.wall, loZ];
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      const R = 0.3;
      g.setAttribute("uv", new THREE.Float32BufferAttribute([ax * R, hiZ * R, bx * R, hiZ * R, bx * R, loZ * R, ax * R, loZ * R], 2));
      g.setIndex(north ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]);
      g.computeVertexNormals();
      const roof = new THREE.Mesh(g, roofMat);
      roof.castShadow = roof.receiveShadow = true;
      add(roof);
      // the gable ends under the lean-to
      for (const x of [ax + 0.14, bx - 0.14]) {
        const tri = new THREE.BufferGeometry();
        tri.setAttribute("position", new THREE.Float32BufferAttribute([x, H.wall, hiZ, x, H.ridge, hiZ, x, H.wall, loZ], 3));
        tri.setIndex([0, 1, 2, 0, 2, 1]);
        tri.computeVertexNormals();
        add(new THREE.Mesh(tri, new THREE.MeshStandardMaterial({ color: "#6a5a4a", roughness: 1, side: THREE.DoubleSide })));
      }
    });
  }
}
