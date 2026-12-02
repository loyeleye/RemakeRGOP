// Part 2, run 8, the lamp line: what run 8 adds to the wreck city's picture (city-dress.ts draws the place). All of it
// is made in code here: each lamp's flame on its post (it shrinks as the lamp gutters), the lights banked in a lamp that
// does not hold yet, the street's people (plain hooded figures until the cast has its own), the thief's tell (the head
// turned to his hand, the quickened walk), the shard carried off, and Rook knocked down as the thief passes: runs 3 and
// 4's knockdown, his own knocked and getup clips at the fight's speeds (offspring-dress.ts FIGHT_LOOK.thrown).
// World units are tiles, the origin at the board's middle, x east and z south.

import * as THREE from "three";
import { CITY, type CityView } from "../engine/city.js";
import { RUN8, type Run8Lamp, type Run8Person } from "../engine/city8.js";
import { CITY_LOOK } from "./city-dress.js";
import { FIGHT_LOOK } from "./offspring-dress.js";
import { duskify } from "./wayside-dress.js";

/** The look's numbers (the build's). Sizes in tiles. */
export const CITY8_LOOK = {
  /** A lamp's flame at full, its heart, and the ember of one that has lights in it but does not hold yet; `up`: over the post's cap, so the head does not hide it. */
  flame: { color: "#ffb45e", size: 2.1, core: "#fff0c4", coreSize: 0.62, ember: "#ff7a36", emberSize: 0.5, fed: 1.5, up: 0.5 },
  /** The lights banked in a lamp that does not hold yet: small marks over its post. */
  pip: { size: 0.2, gap: 0.26, up: 0.55, on: "#ffd98a", off: "#5a4c40" },
  /**
   * The street's people: how tall, their clothes and skins, how far past the night's own light they are painted, and how
   * fast a head turns. `head`: its size over a true one, so its turn can be read from the eye's height. `lit`: how much of
   * their own colour they show where light falls on them (a lamp's ring, a loose light, the shard); `face` and
   * `faceLook`: the same for a face, and for one turned to his hand, which catches the shard's light.
   */
  person: { h: 1.62, robes: ["#6f5a44", "#55606a", "#7a6a3e", "#5d4a52", "#4f5e4a", "#7b5a3a", "#665c58"], skins: ["#c99a72", "#a87850", "#e0b890", "#8a5e40"], lift: 2.1, turn: 0.2, lean: 0.24, neck: 1.7, head: 1.25, lit: 0.3, face: 0.45, faceLook: 1.3 },
  /** Zohra at her door at the end: a leather apron over her clothes. */
  zohra: { robe: "#59483a", apron: "#9a7a52", skin: "#b88a62" },
  /** The shard in a thief's hand. */
  shard: { color: "#fff0b0", size: 0.9 },
  /** The debug page's see-through: a mark under each thief. */
  seen: "#ff5a4a",
};

const W = CITY.x1 - CITY.x0 + 1, H = CITY.y1 - CITY.y0 + 1;
/** A board point (tiles from the board's corner, as the room sends them) in the world. */
const bx = (x: number) => x + 0.5 - W / 2, bz = (y: number) => y + 0.5 - H / 2;
const hash = (n: number, s = 0) => {
  let h = (n * 374761393 + s * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** An angle brought into -pi to pi. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The turn about the upright that faces a figure (its front is +z) the way a board heading (atan2(dy, dx)) points. */
const yawOf = (dir: number) => Math.PI / 2 - dir;

function canvasTex(draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Figure {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  face: THREE.MeshStandardMaterial;
  shard: THREE.Sprite;
  mark: THREE.Mesh;
  from: { x: number; y: number };
  to: { x: number; y: number };
  seen: number;
  yaw: number;
  look: number;
  step: number;
}
interface LampFx {
  flame: THREE.Sprite;
  core: THREE.Sprite;
  pips: THREE.Sprite[];
}
/** What the knockdown needs of Rook's figure (view3d.ts hands it over): his root, his body, his clips, and a way to face him. */
export interface RookRig {
  root: THREE.Object3D;
  body: THREE.Object3D | null;
  anim: { has(move: string): boolean; hold(move: string, timeScale?: number, fade?: number): boolean; release(): void } | null;
  face: (a: number) => void;
}

export class City8Fx {
  readonly all = new THREE.Group();
  private glowMap = canvasTex((g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  private starMap = canvasTex((g) => {
    g.translate(32, 32);
    g.fillStyle = "#fff";
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 9 : 28, a = (i * Math.PI) / 4;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  });
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  /** One for each figure: their face's own (it brightens when it is turned to his hand). */
  private face(color: string) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    m.color.multiplyScalar(CITY8_LOOK.person.lift);
    m.emissive.set(color);
    m.emissiveIntensity = CITY8_LOOK.person.face;
    duskify(m);
    return m;
  }
  private geos: Record<string, THREE.BufferGeometry> = {
    robe: new THREE.CylinderGeometry(0.15, 0.3, 1.02, 9).translate(0, 0.51, 0),
    chest: new THREE.SphereGeometry(0.2, 10, 8).scale(1.15, 0.8, 0.8).translate(0, 1.02, 0),
    arm: new THREE.BoxGeometry(0.09, 0.5, 0.11).translate(0, -0.25, 0),
    head: new THREE.SphereGeometry(0.155, 12, 10),
    hood: new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6).rotateX(-0.5),
    face: new THREE.SphereGeometry(0.1, 8, 6).scale(1, 1.1, 0.5).translate(0, -0.01, 0.115),
    nose: new THREE.BoxGeometry(0.05, 0.05, 0.1).translate(0, -0.02, 0.19),
    apron: new THREE.BoxGeometry(0.34, 0.62, 0.05).translate(0, 0.62, 0.2),
    mark: new THREE.RingGeometry(0.34, 0.46, 20).rotateX(-Math.PI / 2),
  };
  private lamps: LampFx[] = [];
  private people = new Map<number, Figure>();
  private zohra: Figure | null = null;
  private daze: { stars: THREE.Sprite[]; dust: THREE.Sprite } | null = null;
  private clip: { tick: number; anim: NonNullable<RookRig["anim"]>; up: boolean } | null = null;
  private tilted: THREE.Object3D | null = null;
  private last = 0;

  private glow(color: string, size: number, opacity = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowMap, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.scale.setScalar(size);
    return s;
  }

  /** A cloth or skin colour as a material that takes the dark (one for each colour). */
  private mat(color: string) {
    let m = this.mats.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
      m.color.multiplyScalar(CITY8_LOOK.person.lift);
      // Their own colour where light falls on them: the dark (duskify) takes it everywhere else.
      m.emissive.set(color);
      m.emissiveIntensity = CITY8_LOOK.person.lit;
      duskify(m);
      this.mats.set(color, m);
    }
    return m;
  }

  /** Someone of the street: a robe, a hooded head that turns on its own, two arms. Nothing about it says what they are. */
  private figure(seed: number, look?: { robe: string; skin: string; apron?: string }): Figure {
    const P = CITY8_LOOK.person, G = this.geos;
    const robe = this.mat(look?.robe ?? P.robes[Math.floor(hash(seed, 1) * P.robes.length)]!), skin = this.mat(look?.skin ?? P.skins[Math.floor(hash(seed, 2) * P.skins.length)]!);
    const hood = this.mat(P.robes[Math.floor(hash(seed, 3) * P.robes.length)]!);
    const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
    body.add(new THREE.Mesh(G.robe, robe), new THREE.Mesh(G.chest, robe));
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(G.arm, robe);
      arm.position.set(s * 0.25, 1.1, 0.02);
      arm.rotation.z = s * 0.12;
      body.add(arm);
    }
    if (look?.apron) body.add(new THREE.Mesh(G.apron, this.mat(look.apron)));
    head.position.y = 1.3;
    head.scale.setScalar(P.head);
    const face = this.face(look?.skin ?? P.skins[Math.floor(hash(seed, 2) * P.skins.length)]!);
    head.add(new THREE.Mesh(G.head, skin), new THREE.Mesh(G.face, face), new THREE.Mesh(G.nose, face));
    if (!look?.apron) head.add(new THREE.Mesh(G.hood, hood));
    body.add(head);
    const scale = (P.h / 1.5) * (0.94 + 0.12 * hash(seed, 4));
    body.scale.setScalar(scale);
    const shard = this.glow(CITY8_LOOK.shard.color, CITY8_LOOK.shard.size, 0.95);
    shard.position.set(0.25, 0.85, 0.15);
    // Its glow shows over whoever carries it, from any side.
    shard.material.depthTest = false;
    shard.renderOrder = 5;
    shard.visible = false;
    body.add(shard);
    const mark = new THREE.Mesh(G.mark, new THREE.MeshBasicMaterial({ color: CITY8_LOOK.seen, transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
    mark.position.y = 0.2;
    mark.visible = false;
    root.add(body, mark);
    this.all.add(root);
    return { root, body, head, face, shard, mark, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, seen: -1, yaw: 0, look: 0, step: seed * 1.7 };
  }

  private lampFx(): LampFx {
    const F = CITY8_LOOK.flame, P = CITY8_LOOK.pip;
    const flame = this.glow(F.color, F.size, 0), core = this.glow(F.core, F.coreSize, 0);
    const pips = Array.from({ length: 6 }, () => this.glow(P.on, P.size, 0));
    this.all.add(flame, core, ...pips);
    return { flame, core, pips };
  }

  /** A lamp: its flame by how much of its ring is left, or its banked lights while it does not hold. */
  private stepLamp(fx: LampFx, l: Run8Lamp, tick: number, t: number, time: number) {
    const F = CITY8_LOOK.flame, P = CITY8_LOOK.pip, x = bx(l.x), z = bz(l.y), y = CITY_LOOK.lamp.h + 0.18 + F.up;
    const level = l.lit ? Math.max(0.2, Math.min(1, l.r / Math.max(0.1, RUN8.lamp.pool))) : 0;
    // Fed just now: it flares, and settles.
    const since = l.fed === undefined ? 99 : tick - l.fed + t, flare = since < F.fed ? 1 + 0.55 * (1 - since / F.fed) : 1;
    const flick = 0.94 + 0.06 * Math.sin(time * 9 + l.x) * Math.sin(time * 5.3 + l.y);
    fx.flame.position.set(x, y, z);
    fx.core.position.set(x, y, z);
    if (l.lit) {
      fx.flame.material.color.set(F.color);
      fx.flame.scale.setScalar(F.size * level * flare * flick);
      fx.flame.material.opacity = 0.85;
      fx.core.scale.setScalar(F.coreSize * (0.45 + 0.55 * level) * flare);
      fx.core.material.opacity = 1;
    } else {
      // Lights in it that do not hold yet: an ember, bigger for each.
      const k = l.banks / Math.max(1, l.need);
      fx.flame.material.color.set(F.ember);
      fx.flame.scale.setScalar(F.emberSize * (0.6 + k) * flare);
      fx.flame.material.opacity = l.banks > 0 ? 0.75 : 0;
      fx.core.material.opacity = 0;
    }
    fx.pips.forEach((s, i) => {
      const on = !l.lit && i < l.need;
      s.visible = on;
      if (!on) return;
      s.position.set(x + (i - (l.need - 1) / 2) * P.gap, y + P.up, z);
      s.material.color.set(i < l.banks ? P.on : P.off);
      s.material.opacity = i < l.banks ? 1 : 0.55;
      s.scale.setScalar(P.size * (i < l.banks ? 1.5 : 1));
    });
  }

  /** Someone where they are this frame: between this tick's place and the last, facing their way, the head to his hand if it has their eye. */
  private stepFigure(f: Figure, p: Run8Person, o: { tick: number; t: number; time: number; dt: number; hand: { x: number; z: number } | null }) {
    const P = CITY8_LOOK.person;
    if (o.tick !== f.seen) {
      const jump = f.seen < 0 || Math.hypot(p.x - f.to.x, p.y - f.to.y) > 3;
      f.from = jump ? { x: p.x, y: p.y } : f.to;
      f.to = { x: p.x, y: p.y };
      if (jump) f.yaw = yawOf(p.dir);
      f.seen = o.tick;
    }
    const k = Math.max(0, Math.min(1, o.t)), x = bx(f.from.x + (f.to.x - f.from.x) * k), z = bz(f.from.y + (f.to.y - f.from.y) * k);
    const speed = Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y), moving = speed > 0.02;
    f.step += o.dt * (moving ? 7 + 9 * speed : 0);
    f.root.position.set(x, moving ? Math.abs(Math.sin(f.step)) * 0.05 : 0, z);
    const ease = 1 - Math.pow(1 - P.turn, o.dt * 60);
    f.yaw += wrap(yawOf(p.dir) - f.yaw) * ease;
    f.body.rotation.y = f.yaw;
    // A quickened walk leans into it.
    f.body.rotation.x += ((p.quick && moving ? P.lean : 0) - f.body.rotation.x) * ease;
    // The head: to his hand, as far as a neck turns (the body comes round with it when it must), or back to the front.
    const want = p.look && o.hand ? Math.max(-P.neck, Math.min(P.neck, wrap(Math.atan2(o.hand.x - x, o.hand.z - z) - f.yaw))) : 0;
    f.look += (want - f.look) * ease * 1.6;
    f.head.rotation.y = f.look;
    f.head.rotation.x = p.look ? 0.28 : 0;
    f.face.emissiveIntensity += ((p.look ? P.faceLook : P.face) - f.face.emissiveIntensity) * ease * 1.6;
    f.shard.visible = !!p.has;
    f.mark.visible = !!p.thief;
  }

  /** Each frame, from the run's view (none: nothing of run 8 shows). `rook` is his figure, for the knockdown and for where his hand is. */
  step(o: { city: CityView; t: number; tick: number; time: number; rook: RookRig | null }) {
    const v = o.city.run8, dt = Math.min(0.1, Math.max(0, o.time - this.last));
    this.last = o.time;
    this.all.visible = !!v;
    if (!v) return void this.knock(null, o);
    v.lamps.forEach((l, i) => this.stepLamp((this.lamps[i] ??= this.lampFx()), l, o.tick, o.t, o.time));
    const hand = o.rook ? { x: o.rook.root.position.x, z: o.rook.root.position.z } : null, seen = new Set<number>();
    for (const p of v.people) {
      seen.add(p.id);
      let f = this.people.get(p.id);
      if (!f) this.people.set(p.id, (f = this.figure(p.id)));
      this.stepFigure(f, p, { tick: o.tick, t: o.t, time: o.time, dt, hand });
    }
    for (const [id, f] of this.people) if (!seen.has(id)) (this.all.remove(f.root), f.face.dispose(), this.people.delete(id));
    // Zohra, at her door once every lamp is lit: her eyes on his hand.
    const z = v.end?.zohra;
    if (z) {
      const Z = CITY8_LOOK.zohra;
      this.zohra ??= this.figure(9001, { robe: Z.robe, skin: Z.skin, apron: Z.apron });
      this.stepFigure(this.zohra, { id: 9001, x: z.x, y: z.y, dir: Math.PI / 2, look: true }, { tick: 0, t: 1, time: o.time, dt, hand });
    } else if (this.zohra) (this.all.remove(this.zohra.root), this.zohra.face.dispose(), (this.zohra = null));
    this.knock(v.taken?.thrown ?? null, o);
  }

  /**
   * Rook knocked down as the thief passes (after the figures are placed): the fight's knockdown. He is flown along a
   * low arc from his old spot to his new one, down on his own knocked clip, dazed, and up on getup as his ticks down end.
   */
  private knock(th: { from: { x: number; y: number }; to: { x: number; y: number }; tick: number; ticks: number } | null, o: { t: number; tick: number; time: number; rook: RookRig | null }) {
    const T = FIGHT_LOOK.thrown, R = o.rook?.root ?? null, A = o.rook?.anim && o.rook.anim.has("knocked") && o.rook.anim.has("getup") ? o.rook.anim : null;
    const e = th ? o.tick - th.tick + Math.max(0, Math.min(1, o.t)) : 99;
    if (!th || !R || e < 0 || e >= th.ticks + 0.05) {
      if (this.clip) (this.clip.anim.release(), (this.clip = null));
      if (this.tilted) (this.tilted.quaternion.identity(), (this.tilted = null));
      if (this.daze) (this.daze.stars.forEach((s) => (s.visible = false)), (this.daze.dust.visible = false));
      return;
    }
    if (!this.daze) {
      const stars = Array.from({ length: T.stars }, () => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.starMap, color: T.starColor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        s.scale.setScalar(T.starSize);
        s.renderOrder = 5;
        return s;
      });
      const dust = this.glow(T.dust, T.dustSize, 0);
      // Not under `all`: they show whatever run 8's own group does.
      this.all.parent?.add(...stars, dust);
      this.daze = { stars, dust };
    }
    const a = { x: bx(th.from.x), z: bz(th.from.y) }, b = { x: bx(th.to.x), z: bz(th.to.y) };
    const k = Math.min(1, e / T.flight), ease = 1 - (1 - k) * (1 - k);
    let dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1, high = T.high * Math.min(1, len / 1.5);
    (dx /= len), (dz /= len);
    const bounce = k >= 1 ? Math.max(0, Math.sin(Math.min(1, (e - T.flight) / 0.25) * Math.PI)) * 0.08 : 0;
    R.position.set(a.x + (b.x - a.x) * ease, Math.sin(Math.PI * k) * high + bounce, a.z + (b.z - a.z) * ease);
    const v = new THREE.Vector3();
    let up: number;
    if (A && o.rook) {
      // His own clips: knocked as he goes down, held flat, then getup timed to end as his ticks down do.
      const face = Math.atan2(-dx, -dz), getup = 1.6 / T.getupSpeed / 0.6, from = th.ticks - getup;
      o.rook.face(face);
      if (o.rook.body) o.rook.body.rotation.y = face;
      if (this.clip?.tick !== th.tick) (this.clip = { tick: th.tick, anim: A, up: false }), A.hold("knocked", T.knockedSpeed, 0.08);
      if (!this.clip.up && e >= from) (this.clip.up = true), A.hold("getup", T.getupSpeed, 0);
      up = Math.max(0, Math.min(1, (e - from) / getup));
      const lie = Math.min(1, e / (1.1 / T.knockedSpeed / 0.6)) * (1 - up);
      v.set(R.position.x + dx * 1.45 * lie, 1.55 - 1.3 * lie, R.position.z + dz * 1.45 * lie);
    } else {
      // No clips: tipped over backwards, head along the way he was knocked; up again over the last ticks.
      up = Math.max(0, Math.min(1, (e - (th.ticks - T.rise)) / T.rise));
      const tilt = ((T.tilt * Math.PI) / 180) * ease * (1 - up * up * (3 - 2 * up));
      R.quaternion.setFromAxisAngle(v.set(dz, 0, -dx), tilt);
      this.tilted = R;
      v.set(0, 1.55, 0).applyQuaternion(R.quaternion).add(R.position);
    }
    const fade = Math.min(1, Math.max(0, (e - T.flight * 0.6) / 0.2)) * (1 - Math.max(0, up - 0.6) / 0.4);
    this.daze.stars.forEach((s, i) => {
      const ang = o.time * T.starSpin + (i * 2 * Math.PI) / T.stars;
      s.visible = fade > 0.01;
      s.position.set(v.x + Math.cos(ang) * 0.35, v.y + 0.25 + Math.sin(ang * 2) * 0.05, v.z + Math.sin(ang) * 0.35);
      s.material.opacity = fade * (0.75 + 0.25 * Math.sin(o.time * 11 + i));
      s.material.rotation = o.time * 3 + i;
    });
    const d = (e - T.flight) / 0.7, D = this.daze.dust;
    D.visible = d >= 0 && d < 1;
    if (D.visible) {
      D.position.set(b.x + dx * 0.8, 0.25 + d * 0.3, b.z + dz * 0.8);
      D.scale.setScalar(T.dustSize * (0.5 + d));
      D.material.opacity = 0.55 * (1 - d);
    }
  }
}

/** One for each city it is drawn in (view3d.ts builds the city afresh for each board; this goes with it). */
const made = new WeakMap<THREE.Object3D, City8Fx>();
/** Each frame of a city run, after its figures are placed: run 8's own picture, under the city's group. */
export function city8Step(city: THREE.Object3D, o: { city: CityView; t: number; tick: number; time: number; rook: RookRig | null }) {
  let fx = made.get(city);
  if (!fx) {
    if (!o.city.run8) return;
    made.set(city, (fx = new City8Fx()));
    city.add(fx.all);
  }
  fx.step(o);
}
