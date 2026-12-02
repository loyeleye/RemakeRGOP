// Run 2's ending on its board (engine/run2-scene.ts has the plan and the dials; server/run2-scene.ts runs it): what the
// page draws that the board's own people do not. The offspring is the fight's own (offspring-dress.ts OffspringFx), fed a
// small view made here from the scene's; with it come her light and the boy's as they walk in, and her shove's flash.
// Drawn in code: Lumi's lantern, dark, in Outrider's hand, in the air and where it lies; the blows on its back, which do
// nothing; the dust as the west cart goes. The smashed cart is run 3's own model, from the yard's pack. No light is made
// here, so nothing lights the corner where the lantern lies. On a phone the eye is taken to where it happens.

import * as THREE from "three";
import { OFFSPRING } from "../engine/offspring.js";
import type { StoryView } from "../engine/protocol.js";
import { RUN2, RUN2_PIECES } from "../engine/run2.js";
import type { Run2SceneView } from "../engine/run2-scene.js";
import { dressed } from "./camp-dress.js";
import { OffspringFx } from "./offspring-dress.js";
import { playFightSound } from "./offspring-sfx.js";
import type { Camera } from "./view3d.js";
import { applyP2 } from "./wayside-debug.js";
import { parsePacked, yardPackFile } from "./yard-dress.js";

// Run 2's dials from the link, read as the page opens so the cards either side of the run (client/part2.ts) follow them too.
if (typeof location !== "undefined") applyP2("2", RUN2);

type End = NonNullable<Run2SceneView["end"]>;
type Fight = NonNullable<StoryView["fight"]>;
/** What a blow needs of a figure's animation (view3d's CastAnim). */
type Swing = { has(move: string): boolean; hold(move: string, timeScale?: number, fade?: number): boolean; release(): void };

/** How it looks: this thread's picks. */
export const RUN2_SCENE_LOOK = {
  /** Lumi's lantern, as the stills draw it: its size (tiles), its brass and its dark glass; how high it is carried, and how it lies. It gives no light. */
  lantern: { w: 0.5, h: 0.76, metal: "#8f6e2e", glass: "#14213f", hand: 1.0, side: 0.4, lie: 0.26, spin: 9 },
  /** A blow on its back: a pale spark, and gone (how long is RUN2.end.yard.fx, with the swing's and the dust's). */
  hit: { color: "#e8e2d4", size: 1.6 },
  /** The cart going: dust, a few puffs spreading and rising. */
  dust: { color: "#6f675d", n: 6, size: 1.6, spread: 1.6, rise: 1.2 },
  /** The entrance prototypes: how low it is drawn curled and flat (of its height), how fast it gets there; and a furrow. */
  pose: { curl: 0.45, flat: 0.14, ease: 0.2 },
  furrow: { w: 0.5, l: 2.2, color: "#070504", opacity: 0.8 },
  /** Her on the map in the entrance prototypes: a plain hooded stand-in until the cast has her figure. Its height (tiles), its colours, and how fast body and head turn. */
  her: { h: 1.75, cloak: "#23202b", tunic: "#4d5a3a", skin: "#c79f80", hair: "#c4552a", turn: 0.25, soft: 0.75 },
  /** Far enough off the board that her light and the boy's are not seen before they come in. */
  away: -400,
};

function darkLantern() {
  const K = RUN2_SCENE_LOOK.lantern, g = new THREE.Group();
  // Its own colours, whatever light is on it or none: it is seen where it lies in the dark, and lights nothing.
  const metal = new THREE.MeshBasicMaterial({ color: K.metal });
  const glass = new THREE.MeshBasicMaterial({ color: K.glass });
  const box = (w: number, h: number, d: number, y: number, m: THREE.Material) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.y = y;
    g.add(o);
  };
  box(K.w, K.h * 0.12, K.w, K.h * 0.06, metal);
  box(K.w * 0.78, K.h * 0.62, K.w * 0.78, K.h * 0.43, glass);
  box(K.w, K.h * 0.14, K.w, K.h * 0.81, metal);
  box(K.w * 0.5, K.h * 0.1, K.w * 0.5, K.h * 0.93, metal);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(K.w * 0.3, K.w * 0.05, 6, 14), metal);
  ring.position.y = K.h * 1.08;
  g.add(ring);
  return g;
}

/** Her stand-in: a cloak, a hooded head with her hair at its front, turned to face +z. Its own colours, like the offspring's: seen in the dark. */
function herFigure() {
  const H = RUN2_SCENE_LOOK.her, mat = (c: string) => new THREE.MeshBasicMaterial({ color: c });
  const root = new THREE.Group(), head = new THREE.Group(), k = H.h / 1.55;
  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.34, 1.1, 10).translate(0, 0.55, 0), mat(H.cloak));
  const tunic = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.06).translate(0, 0.62, 0.24), mat(H.tunic));
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8).scale(1.15, 0.8, 0.85).translate(0, 1.1, 0), mat(H.cloak));
  head.position.y = 1.36;
  head.add(
    new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat(H.skin)),
    new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateX(-0.45), mat(H.cloak)),
    new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.05).translate(-0.11, -0.16, 0.13), mat(H.hair)),
    new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.05).translate(0.11, -0.16, 0.13), mat(H.hair)),
  );
  root.add(cloak, tunic, chest, head);
  // Drawn over her own light, in this order, so the glow never hides her.
  let order = 10;
  root.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.renderOrder = order++;
    (m.material as THREE.MeshBasicMaterial).depthTest = false;
  });
  root.scale.setScalar(k);
  return { root, head };
}

/** A cook-pot or a cart wheel, whole and broken: plain stand-ins in their own colours, until the yard has pieces for them. */
function propPair(kind: "pot" | "wheel") {
  const iron = new THREE.MeshBasicMaterial({ color: "#74727d" }), wood = new THREE.MeshBasicMaterial({ color: "#a37443" });
  const whole = new THREE.Group(), broken = new THREE.Group();
  if (kind === "pot") {
    whole.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.75).translate(0, 0.42, 0), iron));
    for (const [x, z, r] of [[-0.35, 0.1, 0.4], [0.3, -0.25, 1.9], [0.15, 0.4, 3.3]] as const) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 4, 0, Math.PI * 0.7, Math.PI * 0.45, Math.PI * 0.5), iron);
      p.position.set(x, 0.12, z), p.rotation.set(1.3, r, 0);
      broken.add(p);
    }
  } else {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 6, 18), wood);
    rim.position.set(0, 0.6, 0), (rim.rotation.x = -0.25);
    whole.add(rim);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.06), wood);
      sp.position.copy(rim.position), sp.rotation.set(-0.25, 0, (i * Math.PI) / 4);
      whole.add(sp);
    }
    for (const [x, z, r, a] of [[-0.3, 0.1, 0.3, 2.2], [0.35, -0.2, 2.4, 1.8]] as const) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 6, 10, a), wood);
      arc.position.set(x, 0.07, z), arc.rotation.set(-Math.PI / 2, 0, r);
      broken.add(arc);
    }
    for (const [x, z, r] of [[0.1, 0.35, 0.7], [-0.45, -0.3, 2], [0.5, 0.3, 1.2]] as const) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), wood);
      sp.position.set(x, 0.05, z), (sp.rotation.y = r);
      broken.add(sp);
    }
  }
  return { whole, broken };
}

export class Run2SceneFx {
  readonly all = new THREE.Group();
  private off: OffspringFx;
  private lantern = darkLantern();
  private sparks: { s: THREE.Sprite; at: number }[] = [];
  private lastHit = -1;
  private dust: { s: THREE.Sprite; at: number; dx: number; dz: number }[] = [];
  /** The cart in the gap: the whole one (the yard's own piece), run 3's smashed one once it is in, and whether they have been changed over. */
  private smashedSrc: THREE.Object3D | null = null;
  private whole: THREE.Object3D | null = null;
  private smashed: THREE.Object3D | null = null;
  private smashSeen = -1;
  /** The strikers mid-swing: their clip is let go when the swing is over. */
  private swings: { a: Swing; at: number }[] = [];
  /** For its sounds: the leap under way, and the blows heard. */
  private leapT0 = -1;
  private struck = false;
  private furrows: THREE.Mesh[] = [];
  private fig = herFigure();
  private props: { whole: THREE.Object3D; broken: THREE.Object3D }[] = [];
  private figYaw = 0;
  private preloaded = false;

  constructor(
    private glow: (color: string, size: number, opacity?: number) => THREE.Sprite,
    private yard: THREE.Object3D,
    scene: THREE.Object3D,
  ) {
    this.off = new OffspringFx(glow);
    this.off.all.visible = false;
    this.all.add(this.off.all);
    this.lantern.visible = false;
    this.all.add(this.lantern);
    this.fig.root.visible = false;
    this.all.add(this.fig.root);
    scene.add(this.all);
    yardPackFile()
      .then((b64s) => (b64s["yard-wagon-smashed"] ? parsePacked(b64s["yard-wagon-smashed"]) : null))
      .then((g) => (this.smashedSrc = g ? dressed(g.scene) : null))
      .catch(() => {
        /* missing: the whole cart stays */
      });
    // The fight's sounds, asked for now so they are in by the time it comes over the wall.
    if (RUN2.end.yard.sounds) playFightSound("");
  }

  private sound(n: string) {
    if (RUN2.end.yard.sounds) playFightSound(n);
  }

  step(o: { s: End; t: number; time: number; half: { w: number; h: number }; at: (id: number) => THREE.Vector3 | undefined; anim?: (id: number) => Swing | undefined }) {
    const { s, time } = o, K = RUN2_SCENE_LOOK, t = Math.max(0, Math.min(1, o.t));
    const wx = (x: number) => x + 0.5 - o.half.w, wz = (y: number) => y + 0.5 - o.half.h;
    const lerp = (a: number, b: number) => a + (b - a) * t;

    // The offspring, her light and the boy's: the fight's own drawing, from a view made of the scene's.
    this.off.all.visible = !!s.it;
    if (s.it) {
      const her = s.her, boy = s.boy;
      const f: Fight = {
        run: 3,
        part: "play",
        tick: s.tick,
        it: { x: s.it.x, y: s.it.y, face: s.it.face, after: null, inside: 0, held: false, wound: 0, ...(s.it.leap ? { leap: s.it.leap } : {}) },
        her: {
          x: her ? lerp(her.px, her.x) : K.away,
          y: her ? lerp(her.py, her.y) : K.away,
          light: her?.light ?? 0,
          full: her?.full ?? OFFSPRING.her.full,
          glow: her?.light ?? 0,
          doing: "rest",
          left: 0,
          of: 0,
          ...(s.shove !== undefined ? { flash: { kind: "shove" as const, tick: s.shove } } : {}),
        },
        fen: { x: boy ? lerp(boy.px, boy.x) : K.away, y: boy ? lerp(boy.py, boy.y) : K.away, light: OFFSPRING.light.fen3 },
        banked: 0,
        wisps: OFFSPRING.wisps.length,
        asleep: [],
        cycle: 0,
        catches: 0,
        down: 0,
        pulling: 0,
      };
      this.off.herSoft = s.her?.fig ? K.her.soft : 0;
      this.off.step({ f, t: o.t, time, half: o.half, rook: null });
      // The entrance prototypes: dropped and curled, or lying flat (squashed toward the ground, eased).
      const low = s.pose === "curl" ? K.pose.curl : s.pose === "flat" ? K.pose.flat : 1;
      this.off.all.scale.y += (low - this.off.all.scale.y) * K.pose.ease;
      // Its sounds, the fight's own: its hop as it leaves the ground, its landing.
      const lp = s.it.leap;
      if (lp && lp.t0 !== this.leapT0) (this.leapT0 = lp.t0), this.sound("hop");
      if (!lp && this.leapT0 >= 0) (this.leapT0 = -1), this.sound("land");
    }

    // Her, in the entrance prototypes: she faces the way she walks; her head turns to `look` and stays there.
    const hf = s.her?.fig ? s.her : null;
    this.fig.root.visible = !!hf;
    if (hf) {
      if (!this.preloaded) (this.preloaded = true), ["her", "lantern", "miss", "fingers", "stop", "walk", "down", "bridge", "thehand", "under"].forEach((n) => (new Image().src = `story/p2-entrance-${n}.webp`)), (new Image().src = "story/p2-arrival-k-v2.webp");
      const dx = hf.x - hf.px, dy = hf.y - hf.py, turn = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * K.her.turn;
      if (dx || dy) this.figYaw = turn(this.figYaw, Math.atan2(dx, dy));
      this.fig.root.position.set(wx(lerp(hf.px, hf.x)), 0, wz(lerp(hf.py, hf.y)));
      this.fig.root.rotation.y = this.figYaw;
      this.fig.head.rotation.y = turn(this.fig.head.rotation.y, hf.look ? Math.atan2(hf.look.x - hf.x, hf.look.y - hf.y) - this.figYaw : 0);
    }

    // The blows on its back: a spark each, and nothing more.
    for (const h of s.hits ?? []) {
      if (h.tick <= this.lastHit) continue;
      this.lastHit = h.tick;
      const sp = this.glow(K.hit.color, K.hit.size, 0.9);
      sp.position.set(wx(h.x), 1.5, wz(h.y));
      this.all.add(sp);
      this.sparks.push({ s: sp, at: time });
      if (!this.struck) (this.struck = true), this.sound("strike");
      const sw = h.by !== undefined ? o.anim?.(h.by) : undefined;
      if (sw?.has("push") && sw.hold("push")) this.swings.push({ a: sw, at: time });
    }
    // Out of reach: the cook-pot and the cart wheel beside her line, whole until a blow lands on them, then in pieces.
    (s.props ?? []).forEach((q, i) => {
      let m = this.props[i];
      if (!m) {
        m = propPair(q.kind);
        for (const g of [m.whole, m.broken]) g.position.set(wx(q.x), 0, wz(q.y)), this.all.add(g);
        this.props.push(m);
      }
      m.whole.visible = !q.broken;
      m.broken.visible = q.broken;
    });
    // The marks its feet left as it was walked back: dark strips on the ground, which stay.
    for (const f of (s.furrows ?? []).slice(this.furrows.length)) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(K.furrow.w, K.furrow.l), new THREE.MeshBasicMaterial({ color: K.furrow.color, transparent: true, opacity: K.furrow.opacity, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = Math.PI / 4;
      m.position.set(wx(f.x), 0.04, wz(f.y));
      this.furrows.push(m);
      this.all.add(m);
    }

    this.swings = this.swings.filter((p) => (time - p.at < RUN2.end.yard.fx.swingSec ? true : (p.a.release(), false)));
    this.sparks = this.sparks.filter((p) => {
      const k = (time - p.at) / RUN2.end.yard.fx.hitSec;
      if (k >= 1) return void (p.s.removeFromParent(), p.s.material.dispose()), false;
      p.s.material.opacity = 0.9 * (1 - k);
      p.s.scale.setScalar(K.hit.size * (0.6 + 0.8 * k));
      return true;
    });

    // Lumi's lantern, dark: in his hand, through the air, and where it lies.
    const L = s.lantern, lan = this.lantern, KL = K.lantern;
    lan.visible = !!L;
    if (L?.by !== undefined) {
      const p = o.at(L.by);
      if (p) lan.position.set(p.x + KL.side, KL.hand, p.z), lan.rotation.set(0, 0, 0);
      else lan.visible = false;
    } else if (L?.fly) {
      const F = L.fly, k = Math.max(0, Math.min(1, (s.tick - 1 + t - F.t0) / F.ticks));
      lan.position.set(wx(F.from.x + (F.to.x - F.from.x) * k), KL.hand * (1 - k) + KL.lie * k + Math.sin(Math.PI * k) * F.up, wz(F.from.y + (F.to.y - F.from.y) * k));
      lan.rotation.set(k * KL.spin, 0, k * KL.spin * 0.6);
    } else if (L?.at) {
      lan.position.set(wx(L.at.x), KL.lie, wz(L.at.y));
      lan.rotation.set(0, 0.6, Math.PI / 2);
    }

    // The west cart in the gap, smashed: the whole one out, run 3's in, and dust.
    if (s.smash !== undefined && this.smashSeen < 0) {
      this.smashSeen = time;
      const C = RUN2.end.yard.chase;
      for (let i = 0; i < K.dust.n; i++) {
        const a = (i / K.dust.n) * Math.PI * 2, sp = this.glow(K.dust.color, K.dust.size, 0.6);
        sp.position.set(C.cart[0] + 0.6, 0.7, C.cart[1]);
        this.all.add(sp);
        this.dust.push({ s: sp, at: time, dx: Math.cos(a), dz: Math.sin(a) });
      }
      this.sound("land");
    }
    if (this.smashSeen >= 0 && !this.smashed && this.smashedSrc) {
      const C = RUN2.end.yard.chase;
      this.whole = this.yard.children.find((ch) => Math.abs(ch.position.x - C.cart[0]) < 0.01 && Math.abs(ch.position.z - C.cart[1]) < 0.01) ?? null;
      if (this.whole) this.whole.visible = false;
      this.smashed = this.smashedSrc.clone();
      this.smashed.position.set(C.smashed[0], 0, C.smashed[1]);
      this.smashed.rotation.y = ((RUN2_PIECES.find((p) => p.at[0] === C.cart[0] && p.at[1] === C.cart[1])?.yaw ?? 90) * Math.PI) / 180;
      this.yard.add(this.smashed);
    }
    this.dust = this.dust.filter((p) => {
      const k = (time - p.at) / RUN2.end.yard.fx.dustSec;
      if (k >= 1) return void (p.s.removeFromParent(), p.s.material.dispose()), false;
      const C = RUN2.end.yard.chase;
      p.s.position.set(C.cart[0] + 0.6 + p.dx * K.dust.spread * k, 0.7 + K.dust.rise * k, C.cart[1] + p.dz * K.dust.spread * k);
      p.s.material.opacity = 0.6 * (1 - k);
      p.s.scale.setScalar(K.dust.size * (0.7 + k));
      return true;
    });
  }

  dispose() {
    // The cart whole again, for the next time the run is played on the same yard.
    if (this.whole) this.whole.visible = true;
    this.smashed?.removeFromParent();
    for (const p of this.swings) p.a.release();
    this.off.dispose();
    for (const p of [...this.sparks, ...this.dust]) p.s.material.dispose();
    this.all.removeFromParent();
    this.lantern.traverse((m) => (m as THREE.Mesh).geometry?.dispose?.());
  }
}

/** While it plays he is not the player's to move: the buttons that walk him and pull are put away, and are back after. */
let hudOff = false;
function hud(off: boolean) {
  if (off === hudOff || typeof document === "undefined") return;
  hudOff = off;
  for (const id of ["stick", "run", "run2", "mode", "next", "staff"]) {
    const el = document.getElementById(id);
    if (el) el.style.visibility = off ? "hidden" : "";
  }
}

/** While the scene plays on a phone, or zoomed in: the eye is taken off him to where it happens, and is as it was when it is over. */
let eyeFrom: { scale: number; follow: boolean; cx: number; cy: number; small: boolean } | null = null;
export function run2SceneEye(cam: Camera, s: End | undefined) {
  hud(!!s);
  if (!s || !s.eye.span) {
    // Over: the view he had before it, so the next board opens as it would have.
    if (eyeFrom) (cam.scale = eyeFrom.scale), (cam.follow = eyeFrom.follow), (eyeFrom = null);
    return;
  }
  const small = cam.compact || cam.zoomedIn, follow = !!s.eye.follow;
  if (!eyeFrom) {
    if (!(small || follow) || cam.scale === 0) return;
    eyeFrom = { scale: cam.scale, follow: cam.follow, cx: cam.cx, cy: cam.cy, small };
    cam.follow = false;
  }
  // On a full screen the eye was taken only to follow her: once she has stopped, it eases back to where it was, and is let go.
  if (!follow && !eyeFrom.small) {
    const G = RUN2.end.yard.gate, f = eyeFrom;
    cam.scale += (f.scale - cam.scale) * G.eyeEase;
    cam.cx += (f.cx - cam.cx) * G.eyeEase;
    cam.cy += (f.cy - cam.cy) * G.eyeEase;
    if (Math.abs(cam.scale - f.scale) < 0.01 * f.scale) (cam.scale = f.scale), (cam.cx = f.cx), (cam.cy = f.cy), (cam.follow = f.follow), (eyeFrom = null);
    return;
  }
  const E = RUN2.end.yard.eye, ease = follow ? RUN2.end.yard.gate.eyeEase : E.ease, want = follow ? cam.w / s.eye.span : Math.min(cam.scale, cam.w / s.eye.span);
  cam.scale += (want - cam.scale) * ease;
  cam.cx += (s.eye.x + 0.5 - cam.cx) * ease;
  cam.cy += (s.eye.y + 0.5 - cam.cy) * ease;
}
