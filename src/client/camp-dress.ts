// The crew's camp, warm (Part 2, the camp walk): the maps thread's walk pieces (CAMP_PIECES, from
// models/crew-yard.pack.json and models/warm-camp.pack.json, base64 glbs by name; run 2 has the brazier
// yard's, RUN2_PIECES), the lamps' lights and the cooking fire's flicker (CAMP_LIGHTS; run 2 has none,
// RUN2_LIGHTS), and the nightshades at the light's edge: the cast thread's
// blurred cut-out (models/nightshade.glb, its `reach` clip), leaning in with their fingers stopped at the
// light. They hold a pose, and change to another only while the camera is not on them (the brief: they
// never walk). World units are tiles, the origin at the brazier, x east and z south.

import * as THREE from "three";
import { standInDone, tryStandIn } from "./loading.js";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CAMP_LIGHTS, CAMP_PIECES } from "../engine/camp.js";
import { DAY } from "../engine/day.js";

type Light = (typeof CAMP_LIGHTS)[number];
import { RUN2, RUN2_PIECES } from "../engine/run2.js";
import type { StoryView } from "../engine/protocol.js";
import { parsePacked, yardPackFile } from "./yard-dress.js";

type Camp = NonNullable<StoryView["camp"]>;

/** The look's numbers (the build's): lamp strength and reach, the fire's flicker, the nightshades' size, how often one moves (s) and how far along the edge (tiles), and how far off the camera must be. */
export const CAMP_LOOK = {
  lamp: { power: 7, reach: 7.5 },
  fire: { power: 16, reach: 9, flicker: 0.3 },
  shade: { height: 2.3, every: [4, 6] as const, along: 0.9, offCam: 5, sway: 0.15 },
};

/**
 * The day passing into dusk (the build's): a lamp comes up over `rise` seconds once it is lit, with a flash this big;
 * the lamp hand's pole goes up to it for `poleSec`, from her hands (`hand` up, `fwd` toward the lamp) to the lamp's
 * head; the poles lying by her stump (`len` long, `thick`); how strong the cook's fire reads under the day's sun.
 */
/** The second night's bar across the gateway while the gate is barred (server/night2.ts): a plain beam, the build's stand-in until a shut gate is modelled. Tiles long, metres up, its lift when it comes off (s). */
export const BAR_LOOK = { len: 3.1, thick: 0.16, h: 1.0, color: "#4a3626", liftSec: 0.5 };

export const DAY_LOOK = {
  rise: 0.9,
  flash: { size: 2.2, sec: 0.5 },
  pole: { sec: 0.8, hand: 1.05, fwd: 0.3, thick: 0.035, color: "#5a4632", hook: "#2a2622", len: 2.9 },
  fireByDay: 0.55,
};

/** A long hooked pole (code-drawn): a shaft along +x from the origin, a small dark hook at the far end. */
function makePole(len: number) {
  const P = DAY_LOOK.pole, g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(P.thick, P.thick, 1, 6), new THREE.MeshStandardMaterial({ color: P.color, roughness: 1, metalness: 0 }));
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.5;
  shaft.castShadow = true;
  const stem = new THREE.Group();
  stem.add(shaft);
  stem.scale.x = len;
  g.add(stem);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 5, 10, Math.PI * 1.2), new THREE.MeshStandardMaterial({ color: P.hook, roughness: 1, metalness: 0 }));
  hook.position.set(len, 0.08, 0);
  g.add(hook);
  g.userData.stem = stem;
  g.userData.hook = hook;
  return g;
}

/** The poles' glint while she says "Don't touch those." (the build's, for Ladi's eye): its colour, how strong, and how fast it beats (a second). */
export const POLE_GLINT = { color: "#ffd9a0", k: 0.9, rate: 2.2, ease: 6 };
/** `k` 0 to 1: how far the poles show up. */
export function glintPoles(root: THREE.Object3D, k: number, time: number) {
  root.traverse((o) => {
    if (o.name !== "day-pole") return;
    o.traverse((m) => {
      const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!mat?.emissive) return;
      mat.emissive.set(POLE_GLINT.color);
      mat.emissiveIntensity = k * POLE_GLINT.k * (0.65 + 0.35 * Math.sin(time * Math.PI * 2 * POLE_GLINT.rate));
    });
  });
}

/** The lamp hand's long hooked poles lying by her stump (DAY.poles). */
export function dressDayPoles(group: THREE.Group) {
  for (const p of DAY.poles) {
    const o = makePole(DAY_LOOK.pole.len);
    o.position.set(p.at[0], 0.05, p.at[1]);
    o.rotation.y = (p.yaw * Math.PI) / 180;
    o.name = "day-pole";
    group.add(o);
  }
}

let warm: Promise<Record<string, string>> | null = null;
function warmPackFile() {
  warm ??= fetch("models/warm-camp.pack.json").then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))));
  return warm;
}

let pieces: Promise<Record<string, THREE.Object3D>> | null = null;
function loadPieces() {
  pieces ??= Promise.all([yardPackFile().catch(() => ({})), warmPackFile().catch(() => ({}))])
    .then(([a, b]) => ({ ...a, ...b }) as Record<string, string>)
    .then((b64s) => {
      const want = new Set([...CAMP_PIECES, ...RUN2_PIECES].map((p) => p.m));
      return Promise.all(Object.entries(b64s).filter(([n]) => want.has(n)).map(([n, b64]) => parsePacked(b64).then((g) => [n, dressed(g.scene)] as const)));
    })
    .then((es) => Object.fromEntries(es));
  return pieces;
}

/** The game contract's look: no metal, rough, lit a little by its own paint. */
export function dressed(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats as THREE.MeshStandardMaterial[]) {
      mat.metalness = 0;
      mat.roughness = 1;
      if (mat.map) {
        mat.emissiveMap = mat.map;
        mat.emissive = new THREE.Color("#ffffff");
      } else mat.emissive = mat.color.clone();
      mat.emissiveIntensity = 0.08;
    }
  });
  return root;
}

/** The warm camp's pieces (the walk's, or run 2's with the gate barred), added to `group` once they are in. */
export function dressCamp(group: THREE.Group, which: readonly { m: string; at: [number, number]; yaw?: number }[] = CAMP_PIECES) {
  loadPieces()
    .then((ms) => {
      if (!group.parent) return;
      for (const p of which) {
        const src = ms[p.m];
        if (!src) continue;
        const o = src.clone();
        o.name = p.m;
        o.position.set(p.at[0], 0, p.at[1]);
        o.rotation.y = ((p.yaw ?? 0) * Math.PI) / 180;
        group.add(o);
      }
    })
    .catch(() => {
      /* missing: the yard stays bare */
    });
}

let shadeModel: Promise<GLTF | null> | null = null;
export function loadShade() {
  const plain = new GLTFLoader().register((parser) => {
    (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(parser.options.manager);
    return { name: "plain_textures" };
  });
  shadeModel ??= new Promise<GLTF | null>((ok) =>
    new GLTFLoader().load("models/nightshade.glb", ok, undefined, () => {
      const second = "models/nightshade.glb.txt";
      tryStandIn("models/nightshade.glb", second);
      fetch(second)
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .then((b64) => {
          plain.parse(Uint8Array.from(atob(b64.trim()), (c) => c.charCodeAt(0)).buffer, "", ok, () => ok(null));
          standInDone(second, true);
        })
        .catch(() => {
          standInDone(second, false);
          ok(null);
        });
    }),
  );
  return shadeModel;
}

/** The camp's lights and its nightshades, stepped each frame while the walk is on. */
export class CampFx {
  readonly all = new THREE.Group();
  private lamps: { light: THREE.PointLight; halo: THREE.Sprite; haloK: number; base: number; fire: boolean; k: number; litAt: number }[] = [];
  /** The day passing into dusk: the lamp hand's pole, up to the lamp she is lighting; the flash as it catches. */
  private pole: THREE.Group | null = null;
  /** The second night's bar across the gateway, and the time it came off (-1 while it is on). */
  private bar: THREE.Mesh | null = null;
  private barOff = -1;
  private poleAt = -9;
  private poleTo = new THREE.Vector3();
  private flash: THREE.Sprite | null = null;
  private lastSpark = -1;
  private shades: { root: THREE.Object3D; mixer: THREE.AnimationMixer | null; act: THREE.AnimationAction | null; home: THREE.Vector3; face: number; next: number; off: number; jumpAt?: number; fallback: THREE.Mesh | null }[] = [];
  /** How much of the nightshades is left as they leave (1: all there). */
  private shadeK = 1;
  private last = 0;
  private disposed = false;

  constructor(glow: (color: string, size: number, opacity?: number) => THREE.Sprite, lights: readonly Light[] = CAMP_LIGHTS) {
    const L = CAMP_LOOK;
    for (const l of lights) {
      const fire = !!l.fire;
      const light = new THREE.PointLight(l.c, fire ? L.fire.power : L.lamp.power, fire ? L.fire.reach : L.lamp.reach, 1.6);
      light.position.set(l.at[0], l.h + (fire ? 0.3 : 0.4), l.at[1]);
      this.all.add(light);
      if ("reach" in l && l.reach) light.distance = l.reach;
      if ("power" in l && l.power) light.intensity = l.power;
      const haloK = fire ? 0.55 : 0.45, halo = glow(l.c, fire ? 1.8 : 0.9, haloK);
      halo.position.copy(light.position);
      this.all.add(halo);
      this.lamps.push({ light, halo, haloK, base: light.intensity, fire, k: 1, litAt: -9 });
    }
    this.glow = glow;
  }
  private glow: (color: string, size: number, opacity?: number) => THREE.Sprite;

  /** The nightshades, placed as the view gives their spots (board tiles; `half` turns them into world units): all at once in the camp walk, one by one as the day goes to dusk. */
  private placeShades(c: Camp, half: { w: number; h: number }, turn?: number) {
    const S = CAMP_LOOK.shade;
    for (const [i, s] of c.shades.entries()) {
      if (i < this.shades.length) continue;
      const at = new THREE.Vector3(s.x + 0.5 - half.w, 0, s.y + 0.5 - half.h);
      // Facing the light: toward the board's middle.
      let face = Math.atan2(-at.x, -at.z);
      // Run 2: a flat cut-out is never more than `turn` off facing the eye (south) or straight away from it.
      if (turn !== undefined) face = Math.abs(face) <= Math.PI / 2 ? Math.max(-turn, Math.min(turn, face)) : Math.sign(face) * Math.max(Math.PI - turn, Math.abs(face));
      // Until the model is in, a soft dark slab stands in.
      const slab = new THREE.Mesh(new THREE.PlaneGeometry(0.9, S.height), new THREE.MeshBasicMaterial({ color: "#05040a", transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      slab.position.y = S.height / 2;
      const root = new THREE.Group();
      root.add(slab);
      root.position.copy(at);
      root.rotation.y = face;
      this.all.add(root);
      const sh: (typeof this.shades)[number] = { root, mixer: null, act: null, home: at.clone(), face, next: 2 + i * 1.3, off: 0, fallback: slab };
      this.shades.push(sh);
      void loadShade().then((g) => {
        if (!g || this.disposed) return;
        // A skinned clone: a plain clone(true) keeps the first one's bones, and every copy is drawn where they are (the board's middle).
        const m = cloneSkinned(g.scene);
        // Normalize to one unit tall, then to a tall adult; black, never lit by the scene.
        const box = new THREE.Box3().setFromObject(m), h = Math.max(0.01, box.max.y - box.min.y);
        m.scale.setScalar(S.height / h);
        m.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const src = mesh.material as THREE.MeshStandardMaterial;
          mesh.material = new THREE.MeshBasicMaterial({ map: src.map ?? null, color: "#000000", transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, depthWrite: false });
          mesh.frustumCulled = false;
        });
        if (sh.fallback) sh.root.remove(sh.fallback), (sh.fallback = null);
        sh.root.add(m);
        const mixer = new THREE.AnimationMixer(m);
        const clip = g.animations.find((a) => a.name === "reach") ?? g.animations.find((a) => a.name === "idle");
        if (clip) {
          const a = mixer.clipAction(clip);
          a.play();
          // Each holds its own moment of the lean, and trembles there.
          a.time = Math.random() * clip.duration;
          sh.act = a;
        }
        sh.mixer = mixer;
      });
    }
  }

  step(o: { /** Run 2: how far a nightshade may be turned from the eye (RUN2.shades.turn). */ turn?: number; /** The nightshades draw back from the light and are gone, over this many seconds (run 2). */ leave?: number; /** Run 2: a nightshade whose spot has moved is there at once, each at its own moment within this many seconds. */ jump?: number; c: Camp; time: number; half: { w: number; h: number }; camAt: { x: number; z: number }; day?: NonNullable<Camp["day"]>; by?: THREE.Vector3 }) {
    const L = CAMP_LOOK, dt = Math.min(0.1, Math.max(0, o.time - this.last)), first = this.last === 0;
    this.last = o.time;
    // Fewer than stand here (the day's dawn is over and they have gone): cleared, so the dusk's come one by one to their own spots.
    if (o.c.shades.length < this.shades.length) {
      for (const sh of this.shades) sh.root.removeFromParent();
      this.shades = [];
      this.shadeK = 1;
    }
    if (o.c.shades.length > this.shades.length) this.placeShades(o.c, o.half, o.turn);
    // The cooking fire flickers; the lamps hold steady with a faint breath.
    for (const [i, l] of this.lamps.entries()) {
      const f = l.fire ? 1 + L.fire.flicker * (Math.sin(o.time * 13.1) * 0.5 + Math.sin(o.time * 7.3 + 1) * 0.3 + Math.sin(o.time * 23.7) * 0.2) : 1 + 0.03 * Math.sin(o.time * 1.7 + i);
      // The day passing into dusk: a lamp is dark until the lamp hand lights it, then comes up; the fire reads weaker under the sun.
      if (o.day) {
        const want = l.fire ? (o.day.dusk === undefined ? DAY_LOOK.fireByDay : 1) : o.day.lit.includes(i) ? 1 : 0;
        l.k = first ? want : l.k + Math.sign(want - l.k) * Math.min(Math.abs(want - l.k), dt / DAY_LOOK.rise);
      }
      // The teaser after the end: a lamp is put out and is dark in a moment; the fire dies a little slower.
      if (o.c.teaser) {
        const want = l.fire ? (o.c.teaser.fire ? 0 : 1) : o.c.teaser.out.includes(i) ? 0 : 1;
        l.k = first ? want : l.k + Math.sign(want - l.k) * Math.min(Math.abs(want - l.k), dt / (l.fire ? 0.6 : 0.18));
      }
      l.light.intensity = l.base * f * l.k;
      l.light.visible = l.k > 0.001;
      (l.halo.material as THREE.SpriteMaterial).opacity = l.haloK * l.k;
      l.halo.visible = l.k > 0.001;
    }
    if (o.day) this.stepPole(o.day, o.time, o.by);
    if (o.c.night2 || this.bar) this.stepBar(o.c.night2, o.time, o.half);
    // A nightshade moves only while the camera is not on it: then it is somewhere a little different along the edge.
    // Leaving (run 2): they fade where they stand; back at once if the room starts over.
    const k0 = this.shadeK;
    this.shadeK = o.leave ? Math.max(0, this.shadeK - dt / Math.max(0.05, o.leave)) : 1;
    if (this.shadeK !== k0 || this.shadeK < 1) {
      for (const sh of this.shades) {
        sh.root.visible = this.shadeK > 0;
        // In place: a nightshade never slides (Ladi, 8 Dec: "Make them fade in place").
        sh.root.traverse((q) => {
          const m = (q as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          if (!m || Array.isArray(m)) return;
          m.userData.full ??= m.opacity;
          m.opacity = (m.userData.full as number) * this.shadeK;
        });
      }
    }
    for (const [i, sh] of this.shades.entries()) {
      sh.mixer?.update(dt * 0.25);
      if (this.shadeK < 1) continue;
      // Its spot has moved (run 2, the fire warm: they are past the walls). A nightshade never walks (Ladi, 8 Dec: "the
      // shadows don't actually move. they teleport ... thats part of their lore"): it is here, then it is there, each at its own moment.
      const to = o.c.shades[i], tx = to ? to.x + 0.5 - o.half.w : sh.home.x, tz = to ? to.y + 0.5 - o.half.h : sh.home.z;
      if (o.jump && Math.hypot(tx - sh.home.x, tz - sh.home.z) > 0.01) {
        sh.jumpAt ??= o.time + Math.random() * o.jump;
        if (o.time < sh.jumpAt) continue;
        delete sh.jumpAt;
        sh.home.set(tx, 0, tz);
        sh.off = 0;
        sh.root.position.copy(sh.home);
        continue;
      }
      const seen = Math.hypot(sh.root.position.x - o.camAt.x, sh.root.position.z - o.camAt.z) < L.shade.offCam;
      if (o.time < sh.next || seen) continue;
      sh.next = o.time + L.shade.every[0] + Math.random() * (L.shade.every[1] - L.shade.every[0]);
      sh.off = (Math.random() * 2 - 1) * L.shade.along;
      // Along the edge: across the line to the board's middle.
      const ax = Math.cos(sh.face), az = -Math.sin(sh.face);
      sh.root.position.set(sh.home.x + ax * sh.off, 0, sh.home.z + az * sh.off);
      sh.root.rotation.y = sh.face + (Math.random() * 2 - 1) * L.shade.sway;
      if (sh.act) sh.act.time = Math.random() * sh.act.getClip().duration;
    }
  }

  /** The second night: the bar lies across the gateway while the gate is barred, and lifts away when it comes off. */
  private stepBar(n: Camp["night2"], time: number, half: { w: number; h: number }) {
    const B = BAR_LOOK;
    if (n?.bar && !this.bar) {
      this.bar = new THREE.Mesh(new THREE.BoxGeometry(B.len, B.thick, B.thick), new THREE.MeshStandardMaterial({ color: B.color, roughness: 0.9 }));
      this.bar.position.set(n.bar.x + 0.5 - half.w, B.h, n.bar.y + 0.5 - half.h);
      this.bar.castShadow = true;
      this.all.add(this.bar);
      this.barOff = -1;
    }
    if (!this.bar) return;
    if (n?.bar) return void ((this.bar.visible = true), (this.bar.position.y = B.h), (this.barOff = -1));
    // Off: it lifts and is gone.
    if (this.barOff < 0) this.barOff = time;
    const k = Math.min(1, (time - this.barOff) / B.liftSec);
    this.bar.position.y = B.h + 0.5 * k;
    this.bar.visible = k < 1;
  }

  /** The lamp hand's pole goes up to the lamp as she lights it, and the lamp flashes as it catches. */
  private stepPole(day: NonNullable<Camp["day"]>, time: number, by?: THREE.Vector3) {
    const D = DAY_LOOK, sp = day.spark;
    if (sp && sp.tick !== this.lastSpark) {
      // Not for a lamp lit before this view opened.
      const fresh = this.lastSpark !== -1 || day.lit.length <= 1;
      this.lastSpark = sp.tick;
      const l = this.lamps[sp.lamp];
      if (l && fresh) {
        this.poleAt = time;
        this.poleTo.copy(l.light.position);
        this.flash ??= this.glow("#ffe2b0", D.flash.size, 0);
        this.flash.position.copy(l.light.position);
        this.all.add(this.flash);
      }
    } else if (!sp && this.lastSpark === -1) this.lastSpark = -2;
    const age = time - this.poleAt;
    if (this.flash) {
      const k = age / D.flash.sec;
      this.flash.visible = k >= 0 && k < 1;
      (this.flash.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - k);
      this.flash.scale.setScalar(D.flash.size * (0.6 + 0.6 * k));
    }
    const up = !!by && age >= 0 && age < D.pole.sec;
    if (up && !this.pole) (this.pole = makePole(1)), this.all.add(this.pole);
    if (this.pole) this.pole.visible = up;
    if (!up || !this.pole || !by) return;
    // From her hands, a little toward the lamp, to the lamp's head: up fast, held, down.
    const k = age / D.pole.sec, lift = Math.min(1, k / 0.25) * (1 - Math.max(0, (k - 0.75) / 0.25));
    const from = new THREE.Vector3(by.x, D.pole.hand, by.z), flat = new THREE.Vector3(this.poleTo.x - by.x, 0, this.poleTo.z - by.z);
    const far = Math.max(0.01, flat.length());
    flat.multiplyScalar(1 / far);
    from.addScaledVector(flat, D.pole.fwd);
    const tip = new THREE.Vector3().copy(this.poleTo).lerp(new THREE.Vector3(from.x + flat.x * far * 0.6, D.pole.hand + 0.2, from.z + flat.z * far * 0.6), 1 - lift);
    const dir = tip.clone().sub(from), len = dir.length();
    this.pole.position.copy(from);
    this.pole.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.normalize());
    (this.pole.userData.stem as THREE.Object3D).scale.x = len;
    (this.pole.userData.hook as THREE.Object3D).position.x = len;
  }

  dispose() {
    this.disposed = true;
    this.all.removeFromParent();
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
    });
  }
}

type Run2 = NonNullable<StoryView["run2"]>;

/** Run 2's look (the build's): a crew light's fizz at the rim, the lines of light, the cage bars lit. */
export const RUN2_LOOK = {
  puff: { color: "#9a9088", size: 0.9, sec: 0.7, rise: 0.8 },
  line: { width: 0.1, y: 0.03, glow: 0.5 },
  bars: { color: "#ffc878", power: 1.6, rise: 0.4 },
};

/** Run 2 on the board: a puff where a crew light gutters past warm; at the end the lines of light from the brazier's rim to the cart's door, and the cart's bars lit. */
export class Run2Fx {
  readonly all = new THREE.Group();
  private puffs: { s: THREE.Sprite; at: number }[] = [];
  private lastFizz = -1;
  private lines: THREE.Mesh[] = [];
  private linesAt = -1;
  private litAt = -1;
  private bars: THREE.MeshStandardMaterial[] | null = null;

  constructor(
    private glow: (color: string, size: number, opacity?: number) => THREE.Sprite,
    private yard: THREE.Object3D,
  ) {
    const L = RUN2.end.lines, K = RUN2_LOOK.line;
    const [fx, fz] = L.from, [tx, tz] = L.to, len = Math.hypot(tx - fx, tz - fz), ang = Math.atan2(tz - fz, tx - fx);
    // Across the line's way: the three lie side by side.
    const nx = -Math.sin(ang), nz = Math.cos(ang);
    for (let i = 0; i < L.count; i++) {
      const off = (i - (L.count - 1) / 2) * L.spacing;
      const geo = new THREE.PlaneGeometry(1, K.width);
      geo.translate(0.5, 0, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: L.colour, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -ang;
      m.position.set(fx + nx * off, K.y, fz + nz * off);
      m.scale.x = 0.001;
      m.visible = false;
      m.userData.len = len;
      this.all.add(m);
      this.lines.push(m);
    }
  }

  /** The cart's bar material, its own copy so the next run starts dull. */
  private findBars() {
    if (this.bars) return this.bars;
    const found: THREE.MeshStandardMaterial[] = [];
    this.yard.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const out = mats.map((mat) => {
        if (!/cage-bars/.test(mat.name)) return mat;
        const c = (mat as THREE.MeshStandardMaterial).clone();
        found.push(c);
        return c;
      });
      if (out.some((x, i) => x !== mats[i])) m.material = Array.isArray(m.material) ? out : out[0]!;
    });
    if (found.length) this.bars = found;
    return this.bars;
  }

  step(o: { r: Run2; time: number; half: { w: number; h: number }; tickMs: number }) {
    const { r, time } = o, P = RUN2_LOOK.puff;
    // A crew light that gutters past warm: a grey puff at the rim, rising and gone.
    if (r.fizz && r.fizz.tick !== this.lastFizz) {
      this.lastFizz = r.fizz.tick;
      const s = this.glow(P.color, P.size, 0.7);
      s.position.set(r.fizz.x + 0.5 - o.half.w, 0.8, r.fizz.y + 0.5 - o.half.h);
      this.all.add(s);
      this.puffs.push({ s, at: time });
    }
    this.puffs = this.puffs.filter((p) => {
      const k = (time - p.at) / P.sec;
      if (k >= 1) return void this.all.remove(p.s), false;
      p.s.position.y += P.rise * 0.016;
      (p.s.material as THREE.SpriteMaterial).opacity = 0.7 * (1 - k);
      p.s.scale.setScalar(P.size * (1 + k));
      return true;
    });
    const e = r.end;
    // The lines run from the rim to the cart's door, building to the last instant.
    if (e?.lines !== undefined && this.linesAt < 0) this.linesAt = time;
    if (this.linesAt >= 0) {
      const k = Math.min(1, (time - this.linesAt) / RUN2.end.linesSec);
      for (const m of this.lines) {
        m.visible = true;
        m.scale.x = Math.max(0.001, (m.userData.len as number) * k * k);
      }
    }
    // The bars take the light.
    if (e?.lit !== undefined && this.litAt < 0) this.litAt = time;
    const bars = this.findBars();
    if (bars) {
      const B = RUN2_LOOK.bars, k = this.litAt < 0 ? 0 : Math.min(1, (time - this.litAt) / B.rise);
      for (const b of bars) {
        if (!b.userData.dull) b.userData.dull = { c: b.emissive.clone(), i: b.emissiveIntensity };
        const d = b.userData.dull as { c: THREE.Color; i: number };
        b.emissive.copy(d.c).lerp(new THREE.Color(B.color), k);
        b.emissiveIntensity = d.i + (B.power - d.i) * k;
      }
    }
  }

  dispose() {
    // The bars go dull again, for the next time the run is played on the same yard.
    for (const b of this.bars ?? []) {
      const d = b.userData.dull as { c: THREE.Color; i: number } | undefined;
      if (d) b.emissive.copy(d.c), (b.emissiveIntensity = d.i);
    }
    this.all.removeFromParent();
    this.all.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
  }
}
