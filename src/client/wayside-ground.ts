// The wayside fire's ground (Part 2, run 5): the maps thread's dressing, so the board reads as a real roadside at dusk
// and not a block-out (Ladi, 1 Dec: "It looks unfinished / like a 3d prototype rather than a real road"). Drawn in code.
// Nothing here changes play: the tiles, wisp spots, stream and footbridge are engine/wayside.ts's; every piece is
// placed on a tile that is already solid, or is flat or low enough not to read as an obstacle (scrub, ruts, stones
// set in the ground). World units are tiles, the origin at the brazier, x east and z south.
//
// What it draws: open land to the horizon instead of the floating island; the road as a worn earth track with two
// wheel ruts and a stony crown, running on past the board both ways; the old paving round the brazier as uneven
// flags; the waystation's broken wall, the rubble and the milestone as real stone; the stream's muddy banks, stones
// and reeds; a plank footbridge with posts and a rail; dry grass and low scrub; and far off to the north, the
// burning yard's glow and smoke where they came from.

import * as THREE from "three";
import { RUN5_BRIDGE, RUN5_ROWS, RUN5_SPOTS } from "../engine/wayside.js";

/** The look's numbers (the maps thread's). */
export const WAYSIDE_GROUND = {
  /** The road's centre line and half-width: the maps thread's (wayside.py). */
  road: { at: -6, amp: 1.8, turns: 1.2, half: 2.5 },
  earth: "#6e5f45",
  grass: ["#8a7f4e", "#7a7444", "#9a8a56", "#6c6a3e"],
  stone: ["#d8cfc0", "#c4baa9", "#e2d8c6", "#b5ab9a"],
  /** The burning yard, behind them to the north: its glow low on the horizon, and smoke. */
  yard: { at: [-10, -170] as [number, number], color: "#ff7a2e", size: 46 },
};

const X0 = -20, Y0 = -16;
const tileAt = (x: number, y: number) => RUN5_ROWS[y - Y0]?.[x - X0];
const cl = (y: number) => WAYSIDE_GROUND.road.at + WAYSIDE_GROUND.road.amp * Math.sin(((y + 16) / 32) * Math.PI * WAYSIDE_GROUND.road.turns);

/** A small seeded random, so the dressing is the same on every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, repeat = 1, seed = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, rng(seed));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Dry earth with grass: speckle and soft blotches. */
function earthTex() {
  return canvasTex(512, (g, r) => {
    g.fillStyle = "#a8996e";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const x = r() * 512, y = r() * 512, rad = 10 + r() * 46;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.5 ? "rgba(70,58,38," : r() < 0.6 ? "rgba(120,118,70," : "rgba(150,132,90,";
      gr.addColorStop(0, c + (0.1 + r() * 0.14) + ")");
      gr.addColorStop(1, c + "0)");
      g.fillStyle = gr;
      // drawn wrapped, so the repeat has no seams
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
        g.save();
        g.translate(ox, oy);
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        g.restore();
      }
    }
    for (let i = 0; i < 9000; i++) {
      const v = r();
      g.fillStyle = v < 0.4 ? "rgba(60,50,32,0.35)" : v < 0.8 ? "rgba(150,140,90,0.35)" : "rgba(200,190,150,0.3)";
      g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
    }
  }, 1, 7);
}

/** The road: packed earth along v, two ruts, a stony crown, soft edges (alpha). u runs across the road, v along it. */
function roadTex() {
  return canvasTex(512, (g, r) => {
    g.clearRect(0, 0, 512, 512);
    const across = g.createLinearGradient(0, 0, 512, 0);
    across.addColorStop(0, "rgba(150,132,100,0)");
    across.addColorStop(0.1, "rgba(150,132,100,0.85)");
    across.addColorStop(0.5, "rgba(170,152,118,1)");
    across.addColorStop(0.9, "rgba(150,132,100,0.85)");
    across.addColorStop(1, "rgba(150,132,100,0)");
    g.fillStyle = across;
    g.fillRect(0, 0, 512, 512);
    // the ruts: two darker, damp bands a cart's width apart, a little wavy
    for (const u0 of [0.3, 0.7]) {
      for (let y = 0; y < 512; y += 2) {
        const u = u0 * 512 + Math.sin(y / 37) * 4 + Math.sin(y / 11) * 1.5;
        const gr = g.createLinearGradient(u - 26, 0, u + 26, 0);
        gr.addColorStop(0, "rgba(80,64,44,0)");
        gr.addColorStop(0.5, "rgba(80,64,44,0.55)");
        gr.addColorStop(1, "rgba(80,64,44,0)");
        g.fillStyle = gr;
        g.fillRect(u - 26, y, 52, 2);
      }
    }
    // stones and grit, most on the crown and the edges
    for (let i = 0; i < 1400; i++) {
      const u = r(), y = r() * 512;
      const w = Math.abs(u - 0.3) < 0.07 || Math.abs(u - 0.7) < 0.07 ? 0.2 : 1;
      if (r() > w) continue;
      const s = 1 + r() * (r() < 0.1 ? 7 : 3);
      const sh = 120 + r() * 70;
      g.fillStyle = `rgba(${sh},${sh - 8},${sh - 22},${0.5 + r() * 0.4})`;
      g.beginPath();
      g.ellipse(u * 512, y, s, s * (0.6 + r() * 0.4), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // grass creeping in at the verges and along the crown
    for (let i = 0; i < 900; i++) {
      const edge = r() < 0.5 ? r() * 0.14 : 1 - r() * 0.14;
      const u = r() < 0.85 ? edge : 0.5 + (r() - 0.5) * 0.06;
      g.strokeStyle = `rgba(${110 + r() * 40},${110 + r() * 30},${60 + r() * 20},0.7)`;
      g.lineWidth = 1;
      const x = u * 512, y = r() * 512;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 5);
      g.stroke();
    }
  }, 1, 11);
}

/** Flags: worn stone slabs with dark joints. */
function stoneTex(seed: number) {
  return canvasTex(256, (g, r) => {
    g.fillStyle = "#9c9384";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) {
      const v = 110 + r() * 80;
      g.fillStyle = `rgba(${v},${v - 6},${v - 16},0.35)`;
      g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3);
    }
    for (let i = 0; i < 40; i++) {
      const x = r() * 256, y = r() * 256, rad = 8 + r() * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const lich = r() < 0.4;
      gr.addColorStop(0, lich ? "rgba(140,140,90,0.35)" : "rgba(70,62,52,0.25)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, 1, seed);
}

/** The worn stone of the waystation (its hearth, too: view3d's dais in run 5). */
export function waysideStoneMap() {
  const t = stoneTex(21);
  t.repeat.set(2, 2);
  return t;
}

/** Rough stone geometry: a box or ball with its corners knocked about. */
function roughStone(w: number, h: number, d: number, r: () => number, round = false) {
  const geo = round ? new THREE.IcosahedronGeometry(0.5, 1) : new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (r() - 0.5) * 0.28;
    p.setXYZ(i, p.getX(i) * w * k, p.getY(i) * h * (1 + (r() - 0.5) * 0.2), p.getZ(i) * d * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function dressWaysideGround(group: THREE.Group, low = false) {
  const r = rng(51);
  const L = WAYSIDE_GROUND;
  const stoneMap = stoneTex(3);
  const stoneMats = L.stone.map((c) => new THREE.MeshStandardMaterial({ color: c, map: stoneMap, roughness: 0.95 }));
  const add = (o: THREE.Object3D) => (group.add(o), o);
  const solid = (x: number, y: number) => tileAt(x, y) === "#";
  const water = (x: number, y: number) => tileAt(x, y) === "~";
  const bridge = new Set(RUN5_BRIDGE.map(([x, y]) => `${x},${y}`));
  const spot = new Set(RUN5_SPOTS.map(([x, y]) => `${x},${y}`));
  // Distance to the stream (tiles), for the banks' mud and reeds.
  const nearWater = (x: number, z: number, d: number) => {
    for (let dy = -Math.ceil(d); dy <= Math.ceil(d); dy++)
      for (let dx = -Math.ceil(d); dx <= Math.ceil(d); dx++) if (water(Math.round(x) + dx, Math.round(z) + dy) && Math.hypot(dx, dy) <= d) return true;
    return false;
  };

  // --- The land: flat over the board, rolling gently off to the horizon. Vertex colours: drier by the road, greener and
  // darker toward the stream's banks, browner far off.
  {
    const S = 420, N = low ? 120 : 200;
    const geo = new THREE.PlaneGeometry(S, S, N, N);
    geo.rotateX(-Math.PI / 2);
    const p = geo.getAttribute("position");
    const col: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const off = Math.max(0, Math.max(Math.abs(x) - 24, Math.abs(z) - 20));
      const hill = off > 0 ? (Math.sin(x * 0.045) * Math.cos(z * 0.038) * 2.2 + Math.sin(x * 0.11 + z * 0.07) * 0.7) * Math.min(1, off / 18) : 0;
      // the road runs on both ways; keep it flat
      const onRoad = Math.abs(x - cl(Math.max(-16, Math.min(16, z)))) < 5 && Math.abs(z) > 16 ? 0 : 1;
      p.setY(i, hill * onRoad - 0.04);
      // multipliers over the earth texture: a little greener in swales, darker and damp by the stream, duller far off
      c.setRGB(1, 1, 1).lerp(new THREE.Color("#d8e0b0"), 0.25 + 0.25 * Math.sin(x * 0.3 + z * 0.17));
      if (nearWater(x, z, 2.6)) c.lerp(new THREE.Color("#8a8060"), 0.5);
      if (off > 30) c.lerp(new THREE.Color("#b0a890"), Math.min(1, (off - 30) / 80));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const map = earthTex();
    map.repeat.set(S / 16, S / 16);
    const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1 }));
    land.receiveShadow = true;
    add(land);
  }

  // --- The road: a ribbon along its centre line, on past the board's ends to the horizon, north (the yard) and south (the city).
  {
    const pts: number[] = [], uvs: number[] = [], idx: number[] = [];
    const half = L.road.half + 0.9;
    let n = 0, v = 0;
    let prev: [number, number] | null = null;
    for (let z = -200; z <= 200; z += 0.5) {
      const zz = Math.max(-16, Math.min(16, z));
      const x = cl(zz) + (z < -16 ? (z + 16) * 0.06 : z > 16 ? (z - 16) * -0.04 : 0);
      if (prev) v += Math.hypot(x - prev[0], z - prev[1]) / 6;
      prev = [x, z];
      const wob = Math.sin(z * 0.9) * 0.12 + Math.sin(z * 0.37) * 0.2;
      pts.push(x - half + wob, 0.012, z, x + half + wob * 0.6, 0.012, z);
      uvs.push(0, v, 1, v);
      if (n > 0) idx.push(2 * n - 2, 2 * n, 2 * n - 1, 2 * n - 1, 2 * n, 2 * n + 1);
      n++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: roadTex(), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    road.receiveShadow = true;
    road.renderOrder = 1;
    add(road);
  }

  // --- The old paving round the brazier: uneven flags on the board's paved tiles near it, some sunk, some missing.
  {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const flags: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let y = -7; y <= 7; y++)
      for (let x = -7; x <= 7; x++) {
        if (tileAt(x, y) !== ":" && tileAt(x, y) !== "1") continue;
        if (Math.abs(x - cl(y)) <= L.road.half + 0.5 && Math.hypot(x, y) > 3.2) continue; // the road's own ground is the track
        if (Math.hypot(x, y) > 5.6) continue;
        // two flags to a tile, offset like laid stone; a few gone
        const cut = 0.3 + r() * 0.4, rot = r() < 0.5;
        for (const [ox0, oz0, w0, d0] of [[-0.5 + cut / 2, 0, cut, 0.95], [cut / 2, 0, 1 - cut, 0.95]] as const) {
          const [ox, oz, w, d] = rot ? [oz0, ox0, d0, w0] : [ox0, oz0, w0, d0];
          if (r() < 0.07) continue;
          const h = 0.06 + r() * 0.05;
          e.set((r() - 0.5) * 0.05, (r() - 0.5) * 0.12, (r() - 0.5) * 0.05);
          q.setFromEuler(e);
          m.compose(new THREE.Vector3(x + ox + (r() - 0.5) * 0.05, h / 2 - 0.01 - (r() < 0.15 ? 0.03 : 0), y + oz + (r() - 0.5) * 0.05), q, new THREE.Vector3(w - 0.04, h, d - 0.05 - r() * 0.1));
          flags.push(m.clone());
        }
      }
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: "#e6ddcc", map: stoneTex(9), roughness: 0.95 }), flags.length);
    flags.forEach((mm, i) => {
      inst.setMatrixAt(i, mm);
      const k = 0.85 + r() * 0.25;
      inst.setColorAt(i, new THREE.Color(k, k * 0.98, k * 0.93));
    });
    inst.receiveShadow = true;
    add(inst);
  }

  // --- The solid tiles: by the brazier, the waystation's broken wall (coursed stone, jagged tops); the milestone by the
  // road's west edge; elsewhere, heaps of rubble.
  const wallTiles: [number, number][] = [], rubbleTiles: [number, number][] = [];
  for (let y = -16; y <= 16; y++)
    for (let x = -20; x <= 20; x++) {
      if (!solid(x, y)) continue;
      if (Math.hypot(x, y) <= 7.5 && x > 2) wallTiles.push([x, y]);
      else rubbleTiles.push([x, y]);
    }
  const milestone = rubbleTiles.find(([x, y]) => y === -7 && x < cl(y) && x > cl(y) - 4);
  for (const [x, y] of wallTiles) {
    const g = new THREE.Group();
    const courses = 3 + Math.floor(r() * 3);
    // runs: lay the stones along the wall's line (north-south if the neighbours are above/below)
    const ns = solid(x, y - 1) || solid(x, y + 1);
    let yy = 0;
    for (let k = 0; k < courses; k++) {
      const ch = 0.22 + r() * 0.12;
      let along = -0.5;
      while (along < 0.5) {
        const len = 0.28 + r() * 0.3;
        if (k === courses - 1 && r() < 0.35) {
          along += len;
          continue;
        }
        const st = new THREE.Mesh(roughStone(ns ? 0.5 : len, ch, ns ? len : 0.5, r), stoneMats[Math.floor(r() * stoneMats.length)]);
        const a = along + len / 2;
        st.position.set(ns ? (r() - 0.5) * 0.05 : a, yy + ch / 2, ns ? a : (r() - 0.5) * 0.05);
        st.castShadow = st.receiveShadow = true;
        g.add(st);
        along += len + 0.02;
      }
      yy += ch;
    }
    g.position.set(x, 0, y);
    add(g);
    // a few fallen stones at its foot
    for (let k = 0; k < 2; k++) {
      const st = new THREE.Mesh(roughStone(0.3 + r() * 0.2, 0.18, 0.25 + r() * 0.2, r, true), stoneMats[k % stoneMats.length]);
      st.position.set(x + (r() - 0.5) * 0.9, 0.06, y + (r() - 0.5) * 0.9);
      st.rotation.y = r() * 6;
      st.castShadow = true;
      if (!solid(Math.round(st.position.x), Math.round(st.position.z))) st.scale.setScalar(0.6);
      add(st);
    }
  }
  for (const [x, y] of rubbleTiles) {
    if (milestone && x === milestone[0] && y === milestone[1]) continue;
    const n = 5 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      const s = k === 0 ? 0.55 + r() * 0.2 : 0.18 + r() * 0.3;
      const st = new THREE.Mesh(roughStone(s, s * (0.5 + r() * 0.4), s * (0.7 + r() * 0.4), r, r() < 0.5), stoneMats[Math.floor(r() * stoneMats.length)]);
      st.position.set(x + (r() - 0.5) * 0.7, s * 0.25, y + (r() - 0.5) * 0.7);
      st.rotation.set((r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6);
      st.castShadow = st.receiveShadow = true;
      add(st);
    }
  }
  if (milestone) {
    const [x, y] = milestone;
    const stone = new THREE.Mesh(roughStone(0.42, 1.05, 0.3, rng(77)), stoneMats[1]);
    stone.position.set(x, 0.5, y);
    stone.rotation.set(0.04, 0.3, -0.06);
    stone.castShadow = true;
    add(stone);
    // its rounded head, and a worn notch where a mark was, too weathered to read
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), stoneMats[1]);
    head.scale.set(1, 0.5, 0.7);
    head.position.set(x, 1.02, y);
    head.rotation.y = 0.3;
    add(head);
  }

  // --- The stream's banks: wet stones along the edge and reeds in clumps, not on the bridge, never on a wisp's spot.
  {
    const reedGeo = new THREE.ConeGeometry(0.03, 1, 3);
    reedGeo.translate(0, 0.5, 0);
    const reeds: THREE.Matrix4[] = [];
    const bankStones: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let y = -20; y <= 20; y++)
      for (let x = 2; x <= 20; x++) {
        if (water(x, y) || bridge.has(`${x},${y}`) || spot.has(`${x},${y}`)) continue;
        const edge = water(x - 1, y) || water(x + 1, y);
        if (!edge && !(water(x - 2, y) || water(x + 2, y))) continue;
        const toward = water(x - 1, y) ? -1 : water(x + 1, y) ? 1 : water(x - 2, y) ? -1 : 1;
        // reeds: a clump on most bank tiles, thinner a tile back
        const clumps = edge ? 2 : r() < 0.4 ? 1 : 0;
        for (let c = 0; c < clumps; c++) {
          const cx = x + toward * (0.25 + r() * 0.2), cz = y + (r() - 0.5) * 0.9;
          const n = 6 + Math.floor(r() * 8);
          for (let k = 0; k < n; k++) {
            e.set((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4);
            q.setFromEuler(e);
            const h = 0.5 + r() * 0.7;
            m.compose(new THREE.Vector3(cx + (r() - 0.5) * 0.35, 0, cz + (r() - 0.5) * 0.35), q, new THREE.Vector3(1, h, 1));
            reeds.push(m.clone());
          }
        }
        if (edge && r() < 0.7) {
          const s = 0.16 + r() * 0.22;
          e.set(r(), r() * 6, r());
          q.setFromEuler(e);
          m.compose(new THREE.Vector3(x + toward * 0.45, 0.02, y + (r() - 0.5) * 0.8), q, new THREE.Vector3(s, s * 0.6, s));
          bankStones.push(m.clone());
        }
      }
    const ri = new THREE.InstancedMesh(reedGeo, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 }), reeds.length);
    reeds.forEach((mm, i) => {
      ri.setMatrixAt(i, mm);
      ri.setColorAt(i, new THREE.Color().setHSL(0.13 + r() * 0.05, 0.4, 0.42 + r() * 0.16));
    });
    add(ri);
    const si = new THREE.InstancedMesh(roughStone(1, 1, 1, r, true), new THREE.MeshStandardMaterial({ color: "#a39a8a", map: stoneMap, roughness: 0.6 }), bankStones.length);
    bankStones.forEach((mm, i) => si.setMatrixAt(i, mm));
    si.castShadow = true;
    add(si);
  }

  // --- The stream's colour: a murky olive tint laid over the game's water, so it reads as a ditch stream, not a pool.
  {
    const tiles: number[] = [];
    for (let y = -16; y <= 16; y++) for (let x = -20; x <= 20; x++) if (water(x, y)) tiles.push(x, y);
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const tint = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: "#34402a", transparent: true, opacity: 0.5, depthWrite: false }), tiles.length / 2);
    const m = new THREE.Matrix4();
    for (let i = 0; i < tiles.length / 2; i++) tint.setMatrixAt(i, m.makeTranslation(tiles[2 * i]!, 0.04, tiles[2 * i + 1]!));
    tint.renderOrder = 3;
    add(tint);
  }

  // --- The footbridge: two stringers on posts set in the banks, planks across, a rail on its north side and a rope on its south.
  {
    const xs = RUN5_BRIDGE.map(([x]) => x), ys = RUN5_BRIDGE.map(([, y]) => y);
    const x0 = Math.min(...xs) - 0.9, x1 = Math.max(...xs) + 0.9, z0 = Math.min(...ys) - 0.5, z1 = Math.max(...ys) + 0.5;
    const wood = new THREE.MeshStandardMaterial({ color: "#6e5236", roughness: 0.9 });
    const grey = new THREE.MeshStandardMaterial({ color: "#7d6c58", roughness: 0.95 });
    const deckY = 0.32;
    for (const z of [z0 + 0.15, z1 - 0.15]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.14, 0.16), wood);
      s.position.set((x0 + x1) / 2, deckY - 0.1, z);
      s.castShadow = true;
      add(s);
    }
    for (let x = x0 + 0.1; x < x1; x += 0.26) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, z1 - z0 - (r() < 0.2 ? 0.25 : 0)), r() < 0.3 ? grey : wood);
      p.position.set(x, deckY + (r() - 0.5) * 0.015, (z0 + z1) / 2 + (r() - 0.5) * 0.06);
      p.rotation.y = (r() - 0.5) * 0.04;
      p.castShadow = p.receiveShadow = true;
      add(p);
    }
    // ramps of packed earth up to it at both ends
    for (const [x, dir] of [[x0, -1], [x1, 1]] as const) {
      const ramp = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, deckY, 12, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: "#7a6a4c", roughness: 1 }));
      ramp.rotation.y = dir < 0 ? Math.PI / 2 : -Math.PI / 2;
      ramp.position.set(x, deckY / 2 - 0.02, (z0 + z1) / 2);
      ramp.receiveShadow = true;
      add(ramp);
    }
    const posts: [number, number][] = [[x0 + 0.1, z0], [x1 - 0.1, z0], [(x0 + x1) / 2, z0], [x0 + 0.1, z1], [x1 - 0.1, z1]];
    for (const [x, z] of posts) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.25, 6), wood);
      p.position.set(x, 0.55, z);
      p.castShadow = true;
      add(p);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.1, 0.07, 0.07), wood);
    rail.position.set((x0 + x1) / 2, 1.08, z0);
    rail.rotation.z = 0.02;
    add(rail);
    const rope = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0 + 0.1, 1.05, z1), new THREE.Vector3((x0 + x1) / 2, 0.82, z1), new THREE.Vector3(x1 - 0.1, 1.05, z1)), 16, 0.02, 5),
      new THREE.MeshStandardMaterial({ color: "#a08a62", roughness: 1 }),
    );
    add(rope);
  }

  // --- Dry grass and low scrub on the open ground: none on the road, the paving, the banks' first tile or a wisp's spot,
  // and nothing taller than knee height inside the board.
  {
    const blade = new THREE.ConeGeometry(0.05, 1, 3, 1, true);
    blade.translate(0, 0.5, 0);
    const tufts: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const N = low ? 1600 : 3600;
    for (let i = 0; i < N; i++) {
      const x = -60 + r() * 120, z = -45 + r() * 90;
      const tx = Math.round(x), tz = Math.round(z);
      const inBoard = tx >= -20 && tx <= 20 && tz >= -16 && tz <= 16;
      const t = tileAt(tx, tz);
      if (inBoard && t !== ".") continue;
      if (Math.abs(x - cl(Math.max(-16, Math.min(16, z)))) < L.road.half + 0.6) continue;
      if (spot.has(`${tx},${tz}`)) continue;
      if (Math.hypot(x, z) < 6) continue;
      // a tuft: a few blades leaning out from one root
      const n = 4 + Math.floor(r() * 5);
      const h0 = (inBoard ? 0.22 : 0.3) + r() * (inBoard ? 0.25 : 0.45);
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2, lean = 0.25 + r() * 0.45;
        e.set(Math.cos(a) * lean, 0, Math.sin(a) * lean);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(x + (r() - 0.5) * 0.12, 0, z + (r() - 0.5) * 0.12), q, new THREE.Vector3(1, h0 * (0.7 + r() * 0.5), 1));
        tufts.push(m.clone());
      }
    }
    const gi = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide }), tufts.length);
    tufts.forEach((mm, i) => {
      gi.setMatrixAt(i, mm);
      gi.setColorAt(i, new THREE.Color(L.grass[Math.floor(r() * L.grass.length)]!).multiplyScalar(1.25 + r() * 0.4));
    });
    add(gi);
    // low bushes: a few on the board's open ground, more past its edges
    const bush = new THREE.IcosahedronGeometry(0.5, 1);
    const bmat = new THREE.MeshStandardMaterial({ color: "#5d5f36", roughness: 1, flatShading: true });
    for (let i = 0; i < 70; i++) {
      const x = -50 + r() * 100, z = -40 + r() * 80;
      const tx = Math.round(x), tz = Math.round(z);
      const inBoard = tx >= -21 && tx <= 21 && tz >= -17 && tz <= 17;
      if (inBoard && (tileAt(tx, tz) !== "." || spot.has(`${tx},${tz}`) || r() < 0.6)) continue;
      if (Math.abs(x - cl(Math.max(-16, Math.min(16, z)))) < 4 || Math.hypot(x, z) < 7) continue;
      const s = inBoard ? 0.35 + r() * 0.2 : 0.6 + r() * 0.9;
      const b = new THREE.Mesh(bush, bmat);
      b.scale.set(s * (1 + r() * 0.5), s * 0.6, s * (1 + r() * 0.4));
      b.position.set(x, s * 0.2, z);
      b.rotation.y = r() * 6;
      b.castShadow = true;
      add(b);
    }
  }

  // --- Past the board: a few dead trees and ruined stubs on the land, so it reads as country with a road through it.
  {
    const bark = new THREE.MeshStandardMaterial({ color: "#3e342b", roughness: 1 });
    const tree = (x: number, z: number, h: number, seed: number) => {
      const rr = rng(seed), t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * h * 0.3, 0.22 * h * 0.3, h, 6), bark);
      trunk.position.y = h / 2;
      t.add(trunk);
      for (let k = 0; k < 5; k++) {
        const len = h * (0.3 + rr() * 0.3);
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * h, 0.05 * h, len, 5), bark);
        br.position.set(0, h * (0.55 + rr() * 0.4), 0);
        br.rotation.set((rr() - 0.5) * 1.6, rr() * 6, (rr() - 0.5) * 1.6);
        br.translateY(len / 2);
        t.add(br);
      }
      t.position.set(x, 0, z);
      t.traverse((o) => ((o as THREE.Mesh).castShadow = true));
      add(t);
    };
    tree(-26, -10, 5.5, 3);
    tree(27, 6, 4.8, 4);
    tree(-31, 13, 6.2, 5);
    tree(30, -18, 5, 6);
    tree(-24, 24, 4.4, 8);
    for (const [x, z, n] of [[-34, -26, 4], [36, 22, 3], [-44, 6, 5], [42, -6, 3]] as const) {
      for (let k = 0; k < n; k++) {
        const h = 0.8 + r() * 1.8;
        const st = new THREE.Mesh(roughStone(1 + r() * 0.8, h, 0.6, r), stoneMats[k % stoneMats.length]);
        st.position.set(x + k * 1.1 + (r() - 0.5) * 0.4, h / 2 - 0.05, z + (r() - 0.5) * 0.8);
        st.rotation.y = 0.3 + (r() - 0.5) * 0.2;
        st.castShadow = true;
        add(st);
      }
    }
  }

  // --- The burning yard, far behind them to the north: a low orange glow on the horizon under a slow column of smoke.
  {
    const glowTex = canvasTex(128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,200,140,1)");
      gr.addColorStop(0.25, "rgba(255,130,50,0.7)");
      gr.addColorStop(1, "rgba(255,90,20,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    });
    const [gx, gz] = L.yard.at;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: L.yard.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.scale.set(L.yard.size * 1.6, L.yard.size * 0.7, 1);
    glow.position.set(gx, 4, gz);
    add(glow);
    const smokeTex = canvasTex(128, (g, rr) => {
      for (let i = 0; i < 40; i++) {
        const x = 64 + (rr() - 0.5) * 50, y = 64 + (rr() - 0.5) * 50, rad = 14 + rr() * 26;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, "rgba(70,60,62,0.35)");
        gr.addColorStop(1, "rgba(70,60,62,0)");
        g.fillStyle = gr;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }, 1, 13);
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: k < 2 ? "#a0644a" : "#5a5058", transparent: true, depthWrite: false, opacity: 0.75 - k * 0.08, fog: false }));
      const sc = 18 + k * 9;
      s.scale.set(sc, sc, 1);
      s.position.set(gx + k * 5 + Math.sin(k) * 3, 8 + k * 11, gz - k * 4);
      add(s);
    }
  }
}
