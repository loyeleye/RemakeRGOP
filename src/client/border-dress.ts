// The border road (Part 2, the border run): the maps thread's place (BORDER_PIECES, from models/warm-camp.pack.json,
// crew-yard.pack.json and wreck.pack.json, base64 glbs by name) on open dark ground, the old street running from the
// camp's gate at the north end to the brazier yard's at the south; and the run on it: each post's lamp, small when
// Fen sparks it and wider a bank at a time, the camp's and the yard's own lights, and Fen's spark from his hand to
// the post. The dark is the dusk's (wayside-dress.ts: every material here takes it, lit only in the room's pools).
// World units are tiles, the origin at the board's middle, x east and z south.
// The maze (the maps thread's board-fork-4, Ladi 5 Dec): the street forks and forks again between fallen buildings,
// with dead ends. Nothing new is modelled yet, so the build draws plain stand-ins: a flat street stone on each street
// tile, tall dark blocks for the buildings, heaped stone for a dead end's blockage, a ring for the dry well, a black
// pit for the drop, a chalk mark or a lean on a post, two dark lines for cart ruts, a glint for coin.

import * as THREE from "three";
import { BORDER, BORDER_PIECES, BORDER_PLAN, borderTiles } from "../engine/border.js";
import { BORDER_RUTS } from "../engine/border-board.js";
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
  /** The stand-ins until the maps thread's models are in: the fallen buildings (each tile's block this high), a dead end's heaped stone, the well's ring, the drop, a post's chalk mark and a dead end post's lean (radians), the ruts, coin. */
  building: { color: "#4f4a44", h: [2, 3] as [number, number] },
  blockage: { color: "#5d574e", h: [0.9, 1.7] as [number, number] },
  well: { color: "#6a645a", r: 0.46, h: 0.55 },
  drop: "#050506",
  chalk: { color: "#e9e4d4", h: 0.85, size: 0.26 },
  lean: 0.3,
  ruts: { color: "#2b2620", wide: 0.1, apart: 0.5, opacity: 0.55 },
  coin: { color: "#ffd76a", size: 0.42, h: 0.18 },
  /** How many lamps cast real light at once (the nearest lit ones to the eye; the rest keep their halo). */
  lights: 8,
};

/**
 * Fen's flare as he lights a lamp (Ladi, 5 Dec: "more of an elemental flare ... glow bright orange and the light starts
 * with a larger orange glow before fading to its current glow"). The look only: nothing the run reads (a lamp's circle,
 * the pools of light, what the nightshades or the lights see) changes. The build's numbers, tuned by eye; ?p2=flare.<path>:<n>
 * sets one (main.ts), the colours aside.
 * `fen`: as his spark leaves his hand he flares: a glow round him this colour, this size (tiles) and opacity at its height,
 * and a light on him this strong and this far (tiles), `h` up; it comes up over `up` seconds and dies over `down`.
 * `lamp`: as the spark lands the lamp catches hot: its halo starts `halo` tiles across (its own is half a tile to a tile and
 * a half) and `opacity` times as bright, its light `size` times as far and `power` times as strong, in this colour, and it
 * eases out to its own over `sec` seconds.
 */
export const FEN_FLARE = {
  fen: { color: "#ff8a1f", size: 3, opacity: 1, power: 20, reach: 4.5, h: 1, up: 0.6, down: 1.2 },
  lamp: { color: "#ff7a1a", halo: 4, size: 2.5, power: 2, opacity: 1.25, sec: 1.5 },
};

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
  const flat = (tiles: readonly [number, number][], mat: THREE.Material, y: number, w = 1, d = 1, yaw?: (x: number, z: number) => number) => {
    if (!tiles.length) return;
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(geo, mat, tiles.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    tiles.forEach(([x, z], i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, yaw ? yaw(x, z) : 0), one)));
    im.receiveShadow = true;
    im.renderOrder = 1;
    group.add(im);
  };
  // The old street: a stone on each street tile and under each post, and on through the camp's gate at the north end and the yard's at the south.
  const street = new THREE.MeshStandardMaterial({ map: streetTex(), color: L.road, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  tweak(street);
  {
    const tiles = [...borderTiles(":"), ...borderTiles("o")];
    const rows = [...new Set(tiles.map((t) => t[1]))].sort((a, b) => a - b), top = rows[0]!, bottom = rows[rows.length - 1]!;
    for (const [row, n, dir] of [[top, 14, -1], [bottom, 16, 1]] as const)
      for (const [x] of tiles.filter((t) => t[1] === row)) for (let k = 1; k <= n; k++) tiles.push([x, row + dir * k]);
    flat(tiles, street, 0.012, 1.04, 1.04);
  }
  // The stand-ins: plain dark stone blocks on the buildings' and the blockages' tiles, every block a different height.
  {
    const blocks = (tiles: readonly [number, number][], color: string, h: [number, number], w = 1) => {
      if (!tiles.length) return;
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 1 });
      tweak(mat);
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, tiles.length), m = new THREE.Matrix4();
      tiles.forEach(([x, y], i) => {
        const hh = h[0] + (h[1] - h[0]) * hash(x, y);
        im.setMatrixAt(i, m.makeScale(w, hh, w).setPosition(x, hh / 2, y));
      });
      im.castShadow = !low;
      im.receiveShadow = true;
      group.add(im);
    };
    blocks(borderTiles("B"), L.building.color, L.building.h);
    blocks(borderTiles("X"), L.blockage.color, L.blockage.h, 0.92);
    // The dry well: a low ring of stone, black inside. The drop: black ground.
    const pit = new THREE.MeshBasicMaterial({ color: L.drop });
    const stone = new THREE.MeshStandardMaterial({ color: L.well.color, roughness: 1 });
    tweak(stone);
    for (const [x, z] of borderTiles("w")) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(L.well.r, L.well.r, L.well.h, 14, 1, true), stone);
      ring.material.side = THREE.DoubleSide;
      ring.position.set(x, L.well.h / 2, z);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(L.well.r, 14), pit);
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(x, L.well.h * 0.6, z);
      group.add(ring, hole);
    }
    flat(borderTiles("v"), pit, 0.02, 1.02, 1.02);
    // Cart ruts on the crew's own way: two dark lines along each rut tile, turned the way the ruts run.
    const rut = new THREE.MeshStandardMaterial({ color: L.ruts.color, roughness: 1, transparent: true, opacity: L.ruts.opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    tweak(rut);
    const along = (x: number, z: number) => {
      let best: [number, number] | null = null, bd = Infinity;
      for (const q of BORDER_RUTS) {
        const d = Math.hypot(q[0] - x, q[1] - z);
        if (d > 0.1 && d < bd) (bd = d), (best = q);
      }
      return best ? Math.atan2(best[0] - x, best[1] - z) : 0;
    };
    for (const side of [-1, 1]) {
      const tiles = BORDER_RUTS.map(([x, z]) => {
        const a = along(x, z);
        return [x + (Math.cos(a) * side * L.ruts.apart) / 2, z - (Math.sin(a) * side * L.ruts.apart) / 2] as [number, number];
      });
      const yaws = new Map(tiles.map((t, i) => [t, along(BORDER_RUTS[i]![0], BORDER_RUTS[i]![1])]));
      flat(tiles, rut, 0.02, L.ruts.wide, 1.15, (x, z) => yaws.get(tiles.find((t) => t[0] === x && t[1] === z)!) ?? 0);
    }
    // A chalk mark on each post of the crew's own way.
    const chalk = new THREE.MeshStandardMaterial({ color: L.chalk.color, roughness: 1, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    tweak(chalk);
    for (const p of BORDER.posts) {
      if (p.clue !== "chalk") continue;
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(L.chalk.size, L.chalk.size * 0.6), chalk);
      mark.position.set(p.at[0], L.chalk.h, p.at[1] - 0.14);
      mark.rotation.y = Math.PI;
      group.add(mark);
    }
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
        // A dead end's post: bent.
        const post = BORDER.posts.find((q) => q.at[0] === p.at[0] && q.at[1] === p.at[1] && p.m === "path-lamp");
        if (post?.clue === "bent") (o.rotation.z = L.lean * (hash(p.at[0], p.at[1]) < 0.5 ? -1 : 1)), (o.rotation.y = hash(p.at[1], p.at[0]) * 6.28);
        group.add(o);
      }
    })
    .catch(() => {
      /* missing: the road stays bare */
    });
}

interface LampFig {
  halo: THREE.Sprite;
  /** Its lit radius as drawn (eased toward the room's), and when it last caught. */
  r: number;
  caught: number;
  /** When it caught from Fen's spark (FEN_FLARE.lamp), or -99. */
  flared: number;
}

/** A flare from 1 at its start to 0 at `sec`, quick at first and settling (0 before and after). */
const ease = (age: number, sec: number) => (age < 0 || age >= sec ? 0 : (1 - age / sec) ** 2);

/** The border run on the board, stepped each frame: the posts' lamps, the camp's and the yard's lights, Fen's spark, coin on the floor. */
export class BorderFx {
  readonly all = new THREE.Group();
  private lamps: LampFig[] = [];
  private lights: THREE.PointLight[] = [];
  private coins = new Map<string, THREE.Sprite>();
  private spark: THREE.Sprite;
  private flash: THREE.Sprite;
  private flashAt = -99;
  private last = 0;
  /** Fen's flare (FEN_FLARE.fen): his glow and his light, the spark it was for, when it began; the posts a spark is on its way to. */
  private fenGlow: THREE.Sprite;
  private fenLight: THREE.PointLight;
  private fenSpark = -1;
  private fenAt = -99;
  private sparked = new Set<number>();
  private hot = new THREE.Color();

  constructor(private glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {
    const L = BORDER_LOOK, P = L.lamp;
    // Every light is made here, once, so the scene's lights never change in number during the run: a pool that the
    // lit lamps nearest the eye take (the maze has seventeen posts; the far ones keep their halo only).
    BORDER.posts.forEach((p) => {
      const halo = glow(P.color, P.halo[0], 0.8);
      halo.position.set(p.at[0] + P.dx, P.h, p.at[1]);
      halo.visible = false;
      this.all.add(halo);
      this.lamps.push({ halo, r: 0, caught: -99, flared: -99 });
    });
    for (let i = 0; i < L.lights; i++) {
      const light = new THREE.PointLight(P.color, 0, 1, 1.5);
      this.lights.push(light);
      this.all.add(light);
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
    // Fen's flare: made here too, unlit until he sparks, so the lights stay the same in number.
    const F = FEN_FLARE.fen;
    this.fenGlow = glow(F.color, F.size, 0);
    this.fenGlow.visible = false;
    this.fenLight = new THREE.PointLight(F.color, 0, F.reach, 1.5);
    this.all.add(this.fenGlow, this.fenLight);
  }

  /** `fen`: his figure's root, for where the spark leaves his hand. `at`: the tick and the share of it gone. `eye`: the tile the eye is on. */
  step(o: { b: Border; half: { w: number; h: number }; time: number; tick: number; t: number; fen: THREE.Object3D | null; eye?: { x: number; y: number } }) {
    const { b, time, half } = o, L = BORDER_LOOK, P = L.lamp, dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    const W = (x: number) => x + 0.5 - half.w, Z = (y: number) => y + 0.5 - half.h;
    const ex = o.eye ? W(o.eye.x) : 0, ez = o.eye ? Z(o.eye.y) : 0;
    const lit: { f: LampFig; k: number; flick: number; d: number; hot: number }[] = [];
    // A new spark: Fen flares, and the post it is going to will catch hot.
    const s = b.spark;
    if (s && s.tick !== this.fenSpark) (this.fenSpark = s.tick), (this.fenAt = time), this.sparked.add(s.post);
    const FL = FEN_FLARE.lamp;
    b.lamps.forEach((l, i) => {
      const f = this.lamps[i];
      if (!f) return;
      if (l.r > 0 && f.r === 0) {
        (f.caught = time), (this.flashAt = time), this.flash.position.copy(f.halo.position);
        // Only a lamp his spark lit: not every lamp at once when the walk opens with the road lit.
        if (this.sparked.delete(i)) f.flared = time;
      }
      if (l.r <= 0) f.flared = -99;
      // The circle opens over about half a second, not at a step.
      f.r = l.r <= 0 ? 0 : f.r + (l.r - f.r) * Math.min(1, dt * 5);
      const k = Math.max(0, Math.min(1, (f.r - BORDER.small.lit) / (BORDER.lamp.full - BORDER.small.lit)));
      const flick = 1 + 0.06 * Math.sin(time * 9 + i * 2.1) + 0.04 * Math.sin(time * 23 + i);
      // Caught hot: bigger, brighter and more orange, easing to its own.
      const hot = ease(time - f.flared, FL.sec), hm = f.halo.material as THREE.SpriteMaterial;
      f.halo.visible = f.r > 0;
      const own = P.halo[0] + (P.halo[1] - P.halo[0]) * k;
      f.halo.scale.setScalar((own + Math.max(0, FL.halo - own) * hot) * flick);
      hm.color.set(P.color).lerp(this.hot.set(FL.color), hot).multiplyScalar(2);
      hm.opacity = Math.min(1, 0.8 * (1 + (FL.opacity - 1) * hot));
      if (f.r > 0) lit.push({ f, k, flick, hot, d: Math.hypot(f.halo.position.x - ex, f.halo.position.z - ez) });
    });
    // The pool's lights stand at the lit lamps nearest the eye.
    lit.sort((p, q) => p.d - q.d);
    this.lights.forEach((light, n) => {
      const l = lit[n];
      light.intensity = 0;
      if (!l) return;
      light.position.set(l.f.halo.position.x, P.h + 0.3, l.f.halo.position.z);
      light.intensity = (P.power[0] + (P.power[1] - P.power[0]) * l.k) * l.flick * (1 + (FL.power - 1) * l.hot);
      light.distance = Math.max(1, l.f.r + P.beyond) * (1 + (FL.size - 1) * l.hot);
      light.color.set(P.color).lerp(this.hot.set(FL.color), l.hot);
    });
    // Fen's flare: up over `up`, down over `down`, on him wherever he is.
    {
      const F = FEN_FLARE.fen, age = time - this.fenAt;
      const k = age < 0 ? 0 : age < F.up ? Math.sin(((age / F.up) * Math.PI) / 2) : ease(age - F.up, F.down);
      const fx = o.fen ? o.fen.position.x : s ? W(s.x) : 0, fz = o.fen ? o.fen.position.z : s ? Z(s.y) : 0;
      this.fenGlow.visible = k > 0.01;
      this.fenGlow.position.set(fx, F.h, fz);
      this.fenGlow.scale.setScalar(F.size * (0.6 + 0.4 * k));
      const gm = this.fenGlow.material as THREE.SpriteMaterial;
      gm.opacity = F.opacity * k;
      gm.color.set(F.color).multiplyScalar(2);
      this.fenLight.position.set(fx, F.h + 0.4, fz);
      this.fenLight.intensity = F.power * k;
      this.fenLight.distance = F.reach;
      this.fenLight.color.set(F.color);
    }
    // Coin on the floor: a small glint, gone once it is picked up.
    for (const c of b.coins ?? []) {
      let s = this.coins.get(c.id);
      if (!s) (s = this.glow(L.coin.color, L.coin.size, 0.9)), s.position.set(W(c.x), L.coin.h, Z(c.y)), this.coins.set(c.id, s), this.all.add(s);
      s.visible = !c.got;
      s.scale.setScalar(L.coin.size * (0.75 + 0.25 * Math.sin(time * 5 + c.x)));
    }
    for (const [id, s] of this.coins) if (!(b.coins ?? []).some((c) => c.id === id)) s.visible = false;
    // Fen's spark: from his hand, in a low arc, to the post's lantern.
    const to = s ? this.lamps[s.post] : undefined;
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
