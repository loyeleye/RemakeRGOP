// Run 5's stream, as scenery (Ladi, 1 Dec: the bright blue strip "doesn't extend fully to the top and bottom of the
// screen so it doesn't look like a real stream"). The board's water tiles are engine/wayside.ts's and play is theirs;
// this only draws it: a channel cut a little into the land, its banks sloping down through dry earth and mud to the
// water, the water dark and murky, moving north, catching the dusk; stones in it and reeds at its edges; and the same
// stream carried on past both ends of the board out of sight. World units are tiles, the origin at the brazier, x east
// and z south. The centre line on the board is the water tiles' own (smoothed), and past the board the maps thread's
// formula, x = 9 + 1.2 sin((y + 16) / 32 * PI * 1.6), carries on from where the board leaves it.

import * as THREE from "three";
import { RUN5_ROWS } from "../engine/wayside.js";

/** The look's numbers (the build's). Heights are from the land (at -0.04), half-widths from the centre line. */
export const STREAM_LOOK = {
  /** The water: its surface, and its half-width at the waterline. */
  water: { y: -0.22, half: 1.33 },
  /** The channel's cross-section, centre to bank top: half-width, height. The bank top wavers (bankTop). */
  profile: [[0, -0.36], [0.7, -0.35], [1.0, -0.32], [1.25, -0.25], [1.45, -0.16], [1.65, -0.08], [1.85, -0.04]] as [number, number][],
  /** Colours down the bank: dry earth at the top, mud, wet mud at the water, the bed. */
  bank: ["#3a3124", "#3d3426", "#463a2a", "#4f412d", "#66563c", "#7b6a4c", "#8a7a58"],
  deep: "#1c2829", shallow: "#4a4634", sky: "#8480a6", haze: "#e9a978", glint: "#ffe2b8", foam: "#b9b09a",
  /** How fast it runs (tiles a second; negative is north, back toward the yard and the depths: Ladi, 3 Dec, "Yes flip the water"), and how far it goes on past the board each way. */
  flow: -0.5, far: 210,
};

/** The scene's time and the sky's share of its light (view3d sets both), so the water dims with the dusk. */
export const STREAM_U = { uSTime: { value: 0 }, uSSky: { value: 1 } };

const Y0 = -16, N = RUN5_ROWS.length;
const f = (y: number) => 9 + 1.2 * Math.sin(((y + 16) / 32) * Math.PI * 1.6);

/** The water tiles' centre in each row of the board (the bridge's rows filled from those either side), smoothed. */
const CENTRES = (() => {
  const raw = RUN5_ROWS.map((row) => {
    const xs = [...row].flatMap((c, x) => (c === "~" ? [x - 20] : []));
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
  });
  for (let i = 0; i < N; i++) {
    if (!Number.isNaN(raw[i]!)) continue;
    let a = i, b = i;
    while (a >= 0 && Number.isNaN(raw[a]!)) a--;
    while (b < N && Number.isNaN(raw[b]!)) b++;
    raw[i] = a < 0 ? raw[b]! : b >= N ? raw[a]! : raw[a]! + ((raw[b]! - raw[a]!) * (i - a)) / (b - a);
  }
  const k = [1, 2, 3, 2, 1];
  return raw.map((_, i) => k.reduce((s, w, j) => s + w * raw[Math.max(0, Math.min(N - 1, i + j - 2))]!, 0) / 9);
})();

/** The stream's centre line at z (world, any distance off the board). */
export function streamCentre(z: number) {
  const zc = Math.max(Y0, Math.min(Y0 + N - 1, z)), i = Math.min(N - 2, Math.floor(zc - Y0)), t = zc - Y0 - i;
  return CENTRES[i]! + (CENTRES[i + 1]! - CENTRES[i]!) * t + f(z) - f(zc);
}
/** Where the bank meets the land, each side (side -1 west, 1 east): it wavers a little along the stream. */
export function bankTop(z: number, side: number) {
  return 1.85 + 0.1 * Math.sin(z * 0.7 + side * 2.1) + 0.05 * Math.sin(z * 1.9 + 1 + side);
}
/** True when (x, z) is in the stream's channel or within `pad` of it: for keeping scrub and stones off it. */
export function nearStream(x: number, z: number, pad = 0) {
  const d = x - streamCentre(z);
  return Math.abs(d) < bankTop(z, Math.sign(d) || 1) + pad;
}

const GLSL_NOISE = /* glsl */ `
float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1, 0)), u.x), mix(sHash(i + vec2(0, 1)), sHash(i + vec2(1, 1)), u.x), u.y);
}`;
const GLSL_CENTRE = /* glsl */ `
uniform float uSC[${N}];
float sF(float y) { return 9.0 + 1.2 * sin((y + 16.0) / 32.0 * 3.14159265 * 1.6); }
float sCentre(float z) {
  float zc = clamp(z, ${Y0}.0, ${Y0 + N - 1}.0);
  int i = int(min(${N - 2}.0, floor(zc - ${Y0}.0)));
  float t = zc - ${Y0}.0 - float(i);
  return mix(uSC[i], uSC[i + 1], t) + sF(z) - sF(zc);
}
float sBank(float z, float side) { return 1.85 + 0.1 * sin(z * 0.7 + side * 2.1) + 0.05 * sin(z * 1.9 + 1.0 + side); }`;

/** The land's material: a hole where the channel is, so the banks below show. */
export function cutForStream(mat: THREE.Material) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    sh.uniforms.uSC = { value: CENTRES };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vCutW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvCutW = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vCutW;\n${GLSL_CENTRE}`)
      .replace("void main() {", "void main() {\n{ float d = vCutW.x - sCentre(vCutW.y); if (abs(d) < sBank(vCutW.y, d < 0.0 ? -1.0 : 1.0)) discard; }");
  };
  mat.customProgramCacheKey = () => `cut|${key}`;
  mat.needsUpdate = true;
}

/** Stations along the stream: close on the board, wider apart off it. */
function stations() {
  const zs: number[] = [];
  for (let z = -STREAM_LOOK.far; z <= STREAM_LOOK.far; z += Math.abs(z) < 22 ? 0.25 : Math.abs(z) < 60 ? 0.75 : 2) zs.push(z);
  return zs;
}

/** A small seeded random, so the stream is the same on every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

/** Mud: speckle and soft dark blotches, to multiply the bank's colours by. */
function mudTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!, r = rng(5);
  g.fillStyle = "#d8d0c0";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const x = r() * 256, y = r() * 256, rad = 6 + r() * 28;
    for (const ox of [-256, 0, 256])
      for (const oy of [-256, 0, 256]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        gr.addColorStop(0, `rgba(60,48,32,${0.15 + r() * 0.2})`);
        gr.addColorStop(1, "rgba(60,48,32,0)");
        g.fillStyle = gr;
        g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
  }
  for (let i = 0; i < 5000; i++) {
    const v = r();
    g.fillStyle = v < 0.5 ? "rgba(40,32,22,0.3)" : "rgba(235,225,200,0.12)";
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The channel's height at half-width d from the centre (|d|). */
function bankY(d: number) {
  const P = STREAM_LOOK.profile;
  if (d >= P[P.length - 1]![0]) return P[P.length - 1]![1];
  for (let i = 1; i < P.length; i++) if (d <= P[i]![0]) return P[i - 1]![1] + ((P[i]![1] - P[i - 1]![1]) * (d - P[i - 1]![0])) / (P[i]![0] - P[i - 1]![0]);
  return P[0]![1];
}

/**
 * The stream: its channel and banks, the water, stones and reeds. `tweak(mat)` is given every material (for the dusk).
 * The land's material is cut with cutForStream by the caller.
 */
export function dressWaysideStream(group: THREE.Group, tweak: (m: THREE.Material) => void, low = false) {
  const L = STREAM_LOOK, zs = stations(), r = rng(29);
  const add = (o: THREE.Object3D) => (group.add(o), o);

  // --- The channel: a ribbon across the stream from bank top to bank top, its profile sloping down to the bed.
  {
    const P = L.profile, cols = L.bank.map((c) => new THREE.Color(c));
    const across: { d: number; i: number }[] = [];
    for (let i = P.length - 1; i > 0; i--) across.push({ d: -P[i]![0], i });
    for (let i = 0; i < P.length; i++) across.push({ d: P[i]![0], i });
    const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
    const W = across.length + 2; // and a lip each side tucked under the land's edge
    zs.forEach((z, k) => {
      const c = streamCentre(z), tw = bankTop(z, -1), te = bankTop(z, 1);
      const row: [number, number, THREE.Color][] = [];
      row.push([c - tw - 0.06, -0.05, cols[cols.length - 1]!]);
      for (const a of across) {
        const top = a.d < 0 ? tw : te, s = top / P[P.length - 1]![0];
        // the bank's slope a little uneven along the stream
        const jig = a.i > 0 && a.i < P.length - 1 ? (Math.sin(z * 2.3 + a.i * 1.7) * 0.012 + (r() - 0.5) * 0.01) : 0;
        row.push([c + a.d * s, P[a.i]![1] + jig, cols[a.i]!]);
      }
      row.push([c + te + 0.06, -0.05, cols[cols.length - 1]!]);
      for (const [x, y, cc] of row) {
        pos.push(x, y, z);
        col.push(cc.r, cc.g, cc.b);
        uv.push(x / 2.2, z / 2.2);
      }
      if (k > 0) for (let j = 0; j < W - 1; j++) {
        const a = (k - 1) * W + j, b = k * W + j;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: mudTex(), vertexColors: true, roughness: 0.95 });
    tweak(mat);
    const ch = new THREE.Mesh(geo, mat);
    ch.receiveShadow = true;
    add(ch);
  }

  // --- The water: dark and murky, moving north in streaks, shallower and browner at its edges, the dusk sky's colour on it
  // where it is seen low, and a few glints. A ribbon a little wider than the waterline, its edges under the banks.
  {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const hw = L.water.half + 0.14;
    zs.forEach((z, k) => {
      const c = streamCentre(z);
      for (let j = 0; j <= 4; j++) {
        const u = -1 + j / 2;
        pos.push(c + u * hw, L.water.y, z);
        uv.push((u * hw) / L.water.half, z);
      }
      if (k > 0) for (let j = 0; j < 4; j++) {
        const a = (k - 1) * 5 + j, b = k * 5 + j;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.32, metalness: 0, transparent: true, depthWrite: false });
    const u = {
      uDeep: { value: new THREE.Color(L.deep) }, uShallow: { value: new THREE.Color(L.shallow) }, uSkyC: { value: new THREE.Color(L.sky) }, uHaze: { value: new THREE.Color(L.haze) },
      uGlint: { value: new THREE.Color(L.glint) }, uFoam: { value: new THREE.Color(L.foam) }, uFlow: { value: L.flow },
    };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, STREAM_U);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vSUv; varying vec3 vSW;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvSUv = uv; vSW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec2 vSUv; varying vec3 vSW;\nuniform vec3 uDeep, uShallow, uSkyC, uHaze, uGlint, uFoam; uniform float uFlow, uSTime, uSSky;\n${GLSL_NOISE}
float sFlow(vec2 p) { float t = uSTime * uFlow; return sNoise(vec2(p.x * 3.6, p.y * 0.7 - t * 0.8)) * 0.5 + sNoise(vec2(p.x * 7.0, p.y * 1.8 - t * 1.6)) * 0.3 + sNoise(vec2(p.x * 14.0, p.y * 4.5 - t * 2.6)) * 0.2; }`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
  vec2 sp = vec2(vSUv.x * 1.33, vSW.z);
  float fl = sFlow(sp), edge = abs(vSUv.x);
  vec3 wc = mix(uDeep, uShallow, smoothstep(0.35, 1.0, edge));
  wc *= 0.85 + 0.4 * smoothstep(0.45, 0.85, fl);
  // a thin scum of foam and grit at the waterline, broken up
  wc = mix(wc, uFoam, 0.3 * smoothstep(0.86, 0.98, edge) * smoothstep(0.4, 0.7, sNoise(sp * vec2(3.0, 1.4) + uSTime * vec2(0.0, -0.3))));
  diffuseColor.rgb = wc;
  diffuseColor.a = mix(0.9, 0.45, smoothstep(0.7, 1.05, edge));`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
  { float e = 0.05, a0 = sFlow(sp), ax = sFlow(sp + vec2(e, 0.0)), az = sFlow(sp + vec2(0.0, e));
    normal = normalize(normal + (viewMatrix * vec4((a0 - ax) * 0.7, 0.0, (a0 - az) * 0.7, 0.0)).xyz); }`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
  { vec3 vd = normalize(cameraPosition - vSW);
    float fres = pow(1.0 - clamp(vd.y, 0.0, 1.0), 3.0);
    // the dusk sky on it, stronger where it is seen low and along the moving streaks
    float streak = smoothstep(0.5, 0.85, fl);
    float open = 1.0 - smoothstep(0.8, 1.05, edge);
    totalEmissiveRadiance += (uSkyC * (0.09 + 0.4 * fres) + uHaze * 0.13 * streak) * uSSky * open;
    // and a few small glints, moving with it
    float gl = smoothstep(0.93, 0.99, sNoise(vec2(sp.x * 11.0, sp.y * 5.0 - uSTime * uFlow * 2.4)));
    totalEmissiveRadiance += uGlint * gl * streak * 0.35 * uSSky; }`,
        );
    };
    mat.customProgramCacheKey = () => "wayside-stream";
    tweak(mat);
    const w = new THREE.Mesh(geo, mat);
    w.renderOrder = 1;
    add(w);
  }

  // --- Stones: a few in the stream breaking its surface, more half sunk in the mud at its edges, some up the banks.
  {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.getAttribute("position");
    const rr = rng(3);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.85 + rr() * 0.3), p.getY(i) * (0.85 + rr() * 0.3), p.getZ(i) * (0.85 + rr() * 0.3));
    geo.computeVertexNormals();
    const mats: THREE.Matrix4[] = [], tints: THREE.Color[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const n = low ? 260 : 520;
    for (let i = 0; i < n; i++) {
      const z = (r() - 0.5) * 2 * (r() < 0.75 ? 40 : 120);
      if (z > 11.6 && z < 15.4) continue; // the footbridge's ends
      const side = r() < 0.5 ? -1 : 1, band = r();
      // in the water (a few), at the waterline (most), up the bank (some)
      const d = band < 0.15 ? r() * 1.0 : band < 0.75 ? 1.1 + r() * 0.4 : 1.45 + r() * 0.35;
      const s = band < 0.15 ? 0.12 + r() * 0.16 : 0.07 + r() * 0.16;
      const x = streamCentre(z) + side * d;
      e.set(r() * 3, r() * 6, r() * 3);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, Math.max(bankY(d), band < 0.15 ? -0.36 : -1) + s * 0.25, z), q, new THREE.Vector3(s, s * (0.5 + r() * 0.3), s * (0.8 + r() * 0.4)));
      mats.push(m.clone());
      const wet = d < 1.4;
      tints.push(new THREE.Color().setHSL(0.08 + r() * 0.04, 0.12 + r() * 0.1, wet ? 0.2 + r() * 0.1 : 0.34 + r() * 0.14));
    }
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55, flatShading: true });
    tweak(mat);
    const si = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((mm, i) => (si.setMatrixAt(i, mm), si.setColorAt(i, tints[i]!)));
    si.castShadow = si.receiveShadow = true;
    add(si);
  }

  // --- Reeds: clumps at the water's edge and just in it, thicker in places, none at the footbridge; a few with heads.
  {
    const blade = new THREE.ConeGeometry(0.022, 1, 3, 1, true);
    blade.translate(0, 0.5, 0);
    const head = new THREE.CapsuleGeometry(0.03, 0.12, 2, 6);
    const reeds: THREE.Matrix4[] = [], tints: THREE.Color[] = [], heads: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let z = -90; z <= 90; z += 0.35) {
      if (z > 11.4 && z < 15.6) continue;
      for (const side of [-1, 1]) {
        // clumps come and go along the bank
        const thick = Math.sin(z * 0.31 + side * 1.3) * 0.5 + Math.sin(z * 0.83 + side) * 0.3;
        if (thick < (Math.abs(z) < 20 ? -0.15 : 0.1) || r() < 0.35) continue;
        const cz = z + (r() - 0.5) * 0.3, d = 1.05 + r() * 0.5, cx = streamCentre(cz) + side * d;
        const n = 4 + Math.floor(r() * (thick > 0.3 ? 12 : 7));
        for (let k = 0; k < n; k++) {
          const lean = 0.18 + r() * 0.15;
          e.set((r() - 0.5) * lean, r() * 6, (r() - 0.5) * lean + side * 0.08);
          q.setFromEuler(e);
          const h = 0.45 + r() * 0.55;
          const px = cx + (r() - 0.5) * 0.4, pz = cz + (r() - 0.5) * 0.4;
          const base = bankY(Math.abs(px - streamCentre(pz))) - 0.02;
          m.compose(new THREE.Vector3(px, base, pz), q, new THREE.Vector3(1, h, 1));
          reeds.push(m.clone());
          tints.push(new THREE.Color().setHSL(0.14 + r() * 0.07, 0.35 + r() * 0.2, 0.3 + r() * 0.18));
          if (r() < 0.1) {
            const top = new THREE.Vector3(0, h * 0.92, 0).applyQuaternion(q).add(new THREE.Vector3(px, base, pz));
            heads.push(new THREE.Matrix4().compose(top, q, new THREE.Vector3(1, 1, 1)));
          }
        }
      }
    }
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, side: THREE.DoubleSide });
    tweak(mat);
    const ri = new THREE.InstancedMesh(blade, mat, reeds.length);
    reeds.forEach((mm, i) => (ri.setMatrixAt(i, mm), ri.setColorAt(i, tints[i]!)));
    add(ri);
    const hm = new THREE.MeshStandardMaterial({ color: "#5a3e26", roughness: 1 });
    tweak(hm);
    const hi = new THREE.InstancedMesh(head, hm, heads.length);
    heads.forEach((mm, i) => hi.setMatrixAt(i, mm));
    add(hi);
  }
}
