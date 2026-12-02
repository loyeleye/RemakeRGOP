// The border road (Part 2, the border run): the maps thread's place (BORDER_PIECES, from models/warm-camp.pack.json,
// crew-yard.pack.json and wreck.pack.json, base64 glbs by name) on open dark ground, the old street running from the
// camp's gate at the north end to the brazier yard's at the south; and the run on it: each post's lamp, small when
// Fen sparks it and wider a bank at a time, the camp's and the yard's own lights, and Fen's spark from his hand to
// the post. The dark is the dusk's (wayside-dress.ts: every material here takes it, lit only in the room's pools).
// World units are tiles, the origin at the board's middle, x east and z south.

import * as THREE from "three";
import { BORDER, BORDER_PIECES, BORDER_ROWS } from "../engine/border.js";
import type { StoryView } from "../engine/protocol.js";
import { dressed } from "./camp-dress.js";
import { canvasTex, earthTex } from "./wayside-ground.js";
import { parsePacked, yardPackFile } from "./yard-dress.js";

type Border = NonNullable<StoryView["border"]>;

/** The look's numbers (the build's). */
export const BORDER_LOOK = {
  /** The ground: the earth's tint at night, and the street's. */
  earth: "#8d8676",
  road: "#b4ab9c",
  /** A post's lamp: where its lantern hangs (the maps thread: about 0.25 east, 1.35 up), its colour, its light from Fen's flame to full, how far past its circle the light carries, and its halo's size the same way. */
  lamp: { dx: 0.25, h: 1.35, color: "#ffb468", power: [6, 34] as [number, number], beyond: 3.5, halo: [0.5, 1.5] as [number, number] },
  /** The camp's two gate lamps and the yard's apron (always lit). */
  fixed: { power: 12, beyond: 4 },
  /** The road is long: the eye starts this close (tiles on the screen's short side) and goes with him.  */
  viewSpan: 24,
  /** Fen's spark: its colour and size, how high it arcs, and the flash where it lands (s). */
  spark: { color: "#ffe9b0", size: 0.55, arc: 1.4, hand: 1.1, flash: 2.2, flashSec: 0.5 },
};

/** The road's centre and half-width on each board row (from the rows' ':' tiles), by board y from the middle. */
const ROAD = BORDER_ROWS.map((row) => {
  const xs = [...row].flatMap((ch, x) => (ch === ":" || ch === "1" ? [x] : []));
  return xs.length ? { c: (Math.min(...xs) + Math.max(...xs)) / 2 - (row.length - 1) / 2, half: (Math.max(...xs) - Math.min(...xs) + 1) / 2 } : null;
});
const H2 = (BORDER_ROWS.length - 1) / 2;
function roadAt(z: number): { c: number; half: number } {
  const first = ROAD.findIndex((r) => r), last = ROAD.length - 1;
  const i = Math.max(first, Math.min(last, Math.round(z + H2)));
  return ROAD[i] ?? { c: 0, half: 2.5 };
}

/** Old worn street stones: uneven setts in rows across the street, dark joints, a few sunk or missing, earth showing at the edges (alpha). u runs across, v along. */
function streetTex() {
  return canvasTex(512, (g, r) => {
    g.clearRect(0, 0, 512, 512);
    const rows = 12, rh = 512 / rows;
    for (let j = 0; j < rows; j++) {
      let x = -r() * 30;
      while (x < 512) {
        const w = 34 + r() * 44, u = (x + w / 2) / 512;
        // The verges are broken: fewer stones toward each edge.
        const edge = Math.min(u, 1 - u);
        if (r() < (edge < 0.1 ? 0.55 : edge < 0.18 ? 0.2 : 0.04)) {
          x += w;
          continue;
        }
        const s = 118 + r() * 46, warm = r() * 10;
        g.fillStyle = `rgb(${s + warm},${s + warm * 0.5},${s - 6})`;
        const y = j * rh + 2 + r() * 2, h = rh - 4 - r() * 2;
        g.beginPath();
        (g as CanvasRenderingContext2D & { roundRect?: (x: number, y: number, w: number, h: number, r: number) => void }).roundRect?.(x + 2, y, w - 4, h, 5);
        g.fill();
        // a worn face: lighter in the middle, a chip of shadow on one side
        const gr = g.createLinearGradient(x, y, x, y + h);
        gr.addColorStop(0, "rgba(255,250,235,0.12)");
        gr.addColorStop(1, "rgba(30,24,18,0.22)");
        g.fillStyle = gr;
        g.fillRect(x + 2, y, w - 4, h);
        x += w;
      }
    }
    // grit and moss in the joints
    for (let i = 0; i < 2600; i++) {
      const v = r();
      g.fillStyle = v < 0.5 ? "rgba(40,34,26,0.35)" : v < 0.85 ? "rgba(96,104,70,0.3)" : "rgba(190,180,160,0.25)";
      g.fillRect(r() * 512, r() * 512, 1 + r() * 2.5, 1 + r() * 2.5);
    }
  }, 1, 23);
}

let packs: Promise<Record<string, THREE.Object3D>> | null = null;
function loadPieces(tweak: (m: THREE.Material) => void) {
  const file = (n: string) => fetch(`models/${n}.pack.json`).then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))));
  packs ??= Promise.all([yardPackFile().catch(() => ({})), file("warm-camp").catch(() => ({})), file("wreck").catch(() => ({}))])
    .then(([a, b, c]) => ({ ...a, ...b, ...c }) as Record<string, string>)
    .then((b64s) => {
      const want = new Set(BORDER_PIECES.map((p) => p.m));
      return Promise.all(Object.entries(b64s).filter(([n]) => want.has(n)).map(([n, b64]) => parsePacked(b64).then((gl) => [n, dressed(gl.scene)] as const)));
    })
    .then((es) => {
      const done = new Set<THREE.Material>();
      for (const [, o] of es)
        o.traverse((q) => {
          const m = (q as THREE.Mesh).material;
          for (const x of m ? (Array.isArray(m) ? m : [m]) : []) if (!done.has(x)) (done.add(x), tweak(x));
        });
      return Object.fromEntries(es);
    });
  return packs;
}

/** The road's ground and every piece on it, added to `group`. `tweak` lays the dusk's dark on each material. */
export function dressBorder(group: THREE.Group, tweak: (m: THREE.Material) => void, low = false) {
  const L = BORDER_LOOK;
  // The land: flat dark earth to the horizon.
  {
    const S = 420, geo = new THREE.PlaneGeometry(S, S, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const map = earthTex();
    map.repeat.set(S / 16, S / 16);
    const mat = new THREE.MeshStandardMaterial({ map, color: L.earth, roughness: 1 });
    tweak(mat);
    const land = new THREE.Mesh(geo, mat);
    land.position.y = -0.04;
    land.receiveShadow = true;
    group.add(land);
  }
  // The old street: a ribbon down the rows' own road tiles, on through the camp's gate at the north end and the yard's at the south.
  {
    const pts: number[] = [], uvs: number[] = [], idx: number[] = [];
    let n = 0;
    const step = low ? 1 : 0.5;
    for (let z = -H2 - 14; z <= H2 + 16; z += step) {
      const a = roadAt(z - 1), b = roadAt(z), c = roadAt(z + 1);
      // eased over three rows, so the street bends and does not step
      const cx = (a.c + 2 * b.c + c.c) / 4, half = (a.half + 2 * b.half + c.half) / 4 + 0.35;
      pts.push(cx - half, 0.012, z, cx + half, 0.012, z);
      uvs.push(0, z / 6, 1, z / 6);
      if (n > 0) idx.push(2 * n - 2, 2 * n, 2 * n - 1, 2 * n - 1, 2 * n, 2 * n + 1);
      n++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: streetTex(), color: L.road, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    tweak(mat);
    const road = new THREE.Mesh(geo, mat);
    road.receiveShadow = true;
    road.renderOrder = 1;
    group.add(road);
  }
  loadPieces(tweak)
    .then((ms) => {
      if (!group.parent) return;
      for (const p of BORDER_PIECES) {
        const src = ms[p.m];
        if (!src) continue;
        const o = src.clone();
        o.position.set(p.at[0], 0, p.at[1]);
        o.rotation.y = ((p.yaw ?? 0) * Math.PI) / 180;
        group.add(o);
      }
    })
    .catch(() => {
      /* missing: the road stays bare */
    });
}

interface LampFig {
  light: THREE.PointLight;
  halo: THREE.Sprite;
  /** Its lit radius as drawn (eased toward the room's), and when it last caught. */
  r: number;
  caught: number;
}

/** The border run on the board, stepped each frame: the posts' lamps, the camp's and the yard's lights, Fen's spark. */
export class BorderFx {
  readonly all = new THREE.Group();
  private lamps: LampFig[] = [];
  private spark: THREE.Sprite;
  private flash: THREE.Sprite;
  private flashAt = -99;
  private last = 0;

  constructor(private glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {
    const L = BORDER_LOOK, P = L.lamp;
    // Every light is made here, once, so the scene's lights never change in number during the run.
    for (const p of BORDER.posts) {
      const light = new THREE.PointLight(P.color, 0, 1, 1.5), halo = glow(P.color, P.halo[0], 0.8);
      light.position.set(p.at[0] + P.dx, P.h + 0.3, p.at[1]);
      halo.position.set(p.at[0] + P.dx, P.h, p.at[1]);
      halo.visible = false;
      this.all.add(light, halo);
      this.lamps.push({ light, halo, r: 0, caught: -99 });
    }
    for (const p of [...BORDER.camp, BORDER.apron]) {
      const light = new THREE.PointLight(P.color, L.fixed.power, p.r + L.fixed.beyond, 1.5), halo = glow(P.color, 0.9, 0.6);
      light.position.set(p.x + (p === BORDER.apron ? 0 : P.dx), P.h + 0.3, p.y);
      halo.position.set(light.position.x, P.h, p.y);
      this.all.add(light, halo);
    }
    this.spark = glow(L.spark.color, L.spark.size, 0.95);
    this.flash = glow(L.spark.color, L.spark.flash, 0.9);
    this.spark.visible = this.flash.visible = false;
    this.all.add(this.spark, this.flash);
  }

  /** `fen`: his figure's root, for where the spark leaves his hand. `at`: the tick and the share of it gone. */
  step(o: { b: Border; half: { w: number; h: number }; time: number; tick: number; t: number; fen: THREE.Object3D | null }) {
    const { b, time, half } = o, L = BORDER_LOOK, P = L.lamp, dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    const W = (x: number) => x + 0.5 - half.w, Z = (y: number) => y + 0.5 - half.h;
    b.lamps.forEach((l, i) => {
      const f = this.lamps[i];
      if (!f) return;
      if (l.r > 0 && f.r === 0) (f.caught = time), (this.flashAt = time), this.flash.position.copy(f.halo.position);
      // The circle opens over about half a second, not at a step.
      f.r = l.r <= 0 ? 0 : f.r + (l.r - f.r) * Math.min(1, dt * 5);
      const k = Math.max(0, Math.min(1, (f.r - BORDER.small.lit) / (BORDER.lamp.full - BORDER.small.lit)));
      const flick = 1 + 0.06 * Math.sin(time * 9 + i * 2.1) + 0.04 * Math.sin(time * 23 + i);
      f.light.intensity = f.r > 0 ? (P.power[0] + (P.power[1] - P.power[0]) * k) * flick : 0;
      f.light.distance = Math.max(1, f.r + P.beyond);
      f.halo.visible = f.r > 0;
      f.halo.scale.setScalar((P.halo[0] + (P.halo[1] - P.halo[0]) * k) * flick);
    });
    // Fen's spark: from his hand, in a low arc, to the post's lantern.
    const s = b.spark, to = s ? this.lamps[s.post] : undefined;
    this.spark.visible = !!s && !!to;
    if (s && to) {
      const k = Math.max(0, Math.min(1, (o.tick - s.tick + o.t) / Math.max(1, s.ticks)));
      const fx = o.fen ? o.fen.position.x : W(s.x), fz = o.fen ? o.fen.position.z : Z(s.y);
      const tx = to.halo.position.x, tz = to.halo.position.z;
      this.spark.position.set(fx + (tx - fx) * k, L.spark.hand + (P.h - L.spark.hand) * k + Math.sin(k * Math.PI) * L.spark.arc, fz + (tz - fz) * k);
      this.spark.scale.setScalar(L.spark.size * (0.8 + 0.3 * Math.sin(time * 40)));
    }
    const fk = (time - this.flashAt) / L.spark.flashSec;
    this.flash.visible = fk >= 0 && fk < 1;
    if (this.flash.visible) ((this.flash.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - fk) * (1 - fk)), this.flash.scale.setScalar(L.spark.flash * (0.5 + fk));
  }

  dispose() {
    this.all.removeFromParent();
    this.all.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
  }
}
