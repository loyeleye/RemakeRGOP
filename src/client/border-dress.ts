// The border road (Part 2, the border run): the maps thread's place (BORDER_PIECES, from models/warm-camp.pack.json,
// crew-yard.pack.json and wreck.pack.json, base64 glbs by name) on open dark ground, the old street running from the
// camp's gate at the north end to the brazier yard's at the south; and the run on it: each post's lamp, small when
// Fen sparks it and wider a bank at a time, the camp's and the yard's own lights, and Fen's spark from his hand to
// the post. The dark is the dusk's (wayside-dress.ts: every material here takes it, lit only in the room's pools).
// World units are tiles, the origin at the board's middle, x east and z south.
// The fork (the maps thread's draft 3): the street splits round the fallen building and joins again. The building and
// the east branch's arcade wall are not modelled yet (pieces-fork-3.json: "to be modelled"), so plain dark stone
// blocks stand on their tiles, low for the building and about 3 m for the wall (the build's stand-ins).

import * as THREE from "three";
import { BORDER, BORDER_ARCADE, BORDER_FALLEN, BORDER_PIECES, BORDER_PLAN, borderPath } from "../engine/border.js";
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
  /** The stand-in blocks until the maps thread's models are in: the fallen building (low: each tile's block this high, none over the board's 1.5) and the arcade wall (the board's 3, a little thinner than its tile). */
  fallen: { color: "#57524b", h: [0.6, 1.5] as [number, number] },
  arcade: { color: "#4f4a44", h: 3, thick: 0.8 },
};

type Run = { c: number; half: number } | null;
const H2 = (BORDER_PLAN.length - 1) / 2, W2 = (BORDER_PLAN[0]!.length - 1) / 2;
/** A row's street tiles from column `from` to `to` (its ':' tiles and Rook's start): their centre and half-width, from the board's middle. */
function runOf(row: string, from = 0, to = row.length - 1): Run {
  const xs = [...row].flatMap((ch, x) => ((ch === ":" || ch === "1") && x >= from && x <= to ? [x] : []));
  return xs.length ? { c: (Math.min(...xs) + Math.max(...xs)) / 2 - W2, half: (Math.max(...xs) - Math.min(...xs) + 1) / 2 } : null;
}
/**
 * The street's strands, each its rows' centre and half-width by board row: the trunk north of the fallen building, the
 * west branch and the east branch beside it, and the trunk south of it. Each is drawn as its own ribbon, the branches'
 * ends run a little way into the trunk so they join it.
 */
const FORK = { first: BORDER_PLAN.findIndex((r) => r.includes("B")), last: BORDER_PLAN.map((r) => r.includes("B")).lastIndexOf(true) };
const STRANDS: { rows: Run[]; z0: number; z1: number }[] =
  FORK.first < 0
    ? [{ rows: BORDER_PLAN.map((r) => runOf(r)), z0: -H2 - 14, z1: H2 + 16 }]
    : [
        { rows: BORDER_PLAN.map((r, j) => (j < FORK.first ? runOf(r) : null)), z0: -H2 - 14, z1: FORK.first - 1 - H2 + 0.6 },
        { rows: BORDER_PLAN.map((r, j) => (j >= FORK.first && j <= FORK.last ? runOf(r, 0, r.indexOf("B")) : null)), z0: FORK.first - H2 - 1.6, z1: FORK.last - H2 + 1.6 },
        { rows: BORDER_PLAN.map((r, j) => (j >= FORK.first && j <= FORK.last ? runOf(r, r.lastIndexOf("B")) : null)), z0: FORK.first - H2 - 1.6, z1: FORK.last - H2 + 1.6 },
        { rows: BORDER_PLAN.map((r, j) => (j > FORK.last ? runOf(r) : null)), z0: FORK.last + 1 - H2 - 0.6, z1: H2 + 16 },
      ];
/** A strand at z: its nearest own row (past its ends, its end row). */
function roadAt(rows: Run[], z: number): { c: number; half: number } {
  const first = rows.findIndex((r) => r), last = rows.map((r) => !!r).lastIndexOf(true);
  return rows[Math.max(first, Math.min(last, Math.round(z + H2)))] ?? { c: 0, half: 2.5 };
}

/** A number from 0 to 1 that is always the same for a tile. */
const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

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
  // The old street: a ribbon down the rows' own road tiles, on through the camp's gate at the north end and the yard's at the south; round the fallen building, a ribbon each side of it.
  const street = new THREE.MeshStandardMaterial({ map: streetTex(), color: L.road, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  tweak(street);
  for (const strand of STRANDS) {
    const pts: number[] = [], uvs: number[] = [], idx: number[] = [];
    let n = 0;
    const step = low ? 1 : 0.5;
    for (let z = strand.z0; z <= strand.z1 + 1e-6; z += step) {
      const a = roadAt(strand.rows, z - 1), b = roadAt(strand.rows, z), c = roadAt(strand.rows, z + 1);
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
    const road = new THREE.Mesh(geo, street);
    road.receiveShadow = true;
    road.renderOrder = 1;
    group.add(road);
  }
  // The fallen building and the arcade wall, until they are modelled: a plain dark stone block on each of their tiles.
  {
    const blocks = (tiles: readonly [number, number][], color: string, size: (x: number, y: number) => [number, number, number]) => {
      if (!tiles.length) return;
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 1 });
      tweak(mat);
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, tiles.length), m = new THREE.Matrix4();
      tiles.forEach(([x, y], i) => {
        const [w, h, d] = size(x, y);
        im.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, h / 2, y));
      });
      im.castShadow = im.receiveShadow = true;
      group.add(im);
    };
    // Low broken walls and heaped stone: every block a different height, the outer ones lower.
    const inB = new Set(BORDER_FALLEN.map(([x, y]) => `${x},${y}`));
    blocks(BORDER_FALLEN, L.fallen.color, (x, y) => {
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inB.has(`${x + dx!},${y + dy!}`));
      return [1, L.fallen.h[0] + (L.fallen.h[1] - L.fallen.h[0]) * hash(x, y) * (edge ? 0.6 : 1), 1];
    });
    blocks(BORDER_ARCADE, L.arcade.color, () => [L.arcade.thick, L.arcade.h, 1]);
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
  /** Which of the road's lights is this post's (the two branches' posts share theirs: only one branch is lit on a try). */
  slot: number;
  halo: THREE.Sprite;
  /** Its lit radius as drawn (eased toward the room's), and when it last caught. */
  r: number;
  caught: number;
}

/** The border run on the board, stepped each frame: the posts' lamps, the camp's and the yard's lights, Fen's spark. */
export class BorderFx {
  readonly all = new THREE.Group();
  private lamps: LampFig[] = [];
  private lights: THREE.PointLight[] = [];
  private spark: THREE.Sprite;
  private flash: THREE.Sprite;
  private flashAt = -99;
  private last = 0;

  constructor(private glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {
    const L = BORDER_LOOK, P = L.lamp;
    // Every light is made here, once, so the scene's lights never change in number during the run: one for each lamp
    // of a try (five), which a branch's post and its twin on the other branch share.
    const ways = [borderPath(0), borderPath(1)];
    BORDER.posts.forEach((p, i) => {
      const slot = Math.max(0, ...ways.map((w) => w.indexOf(i))), halo = glow(P.color, P.halo[0], 0.8);
      halo.position.set(p.at[0] + P.dx, P.h, p.at[1]);
      halo.visible = false;
      this.all.add(halo);
      this.lamps.push({ slot, halo, r: 0, caught: -99 });
      if (!this.lights[slot]) {
        const light = (this.lights[slot] = new THREE.PointLight(P.color, 0, 1, 1.5));
        light.position.set(p.at[0] + P.dx, P.h + 0.3, p.at[1]);
        this.all.add(light);
      }
    });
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
    for (const light of this.lights) light.intensity = 0;
    b.lamps.forEach((l, i) => {
      const f = this.lamps[i];
      if (!f) return;
      if (l.r > 0 && f.r === 0) (f.caught = time), (this.flashAt = time), this.flash.position.copy(f.halo.position);
      // The circle opens over about half a second, not at a step.
      f.r = l.r <= 0 ? 0 : f.r + (l.r - f.r) * Math.min(1, dt * 5);
      const k = Math.max(0, Math.min(1, (f.r - BORDER.small.lit) / (BORDER.lamp.full - BORDER.small.lit)));
      const flick = 1 + 0.06 * Math.sin(time * 9 + i * 2.1) + 0.04 * Math.sin(time * 23 + i);
      f.halo.visible = f.r > 0;
      f.halo.scale.setScalar((P.halo[0] + (P.halo[1] - P.halo[0]) * k) * flick);
      // Its light: the slot's, standing at whichever of its posts is lit.
      const light = this.lights[f.slot];
      if (!light || f.r <= 0) return;
      light.position.set(f.halo.position.x, P.h + 0.3, f.halo.position.z);
      light.intensity = (P.power[0] + (P.power[1] - P.power[0]) * k) * flick;
      light.distance = Math.max(1, f.r + P.beyond);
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
