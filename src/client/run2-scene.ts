// Run 2's ending on its board (engine/run2-scene.ts has the plan and the dials; server/run2-scene.ts runs it): what the
// page draws that the board's own people do not. The offspring is the fight's own (offspring-dress.ts OffspringFx), fed a
// small view made here from the scene's; with it come her light and the boy's as they walk in, and her shove's flash.
// Drawn in code: Lumi's lantern, dark, in Outrider's hand, in the air and where it lies; the blows on its back, which do
// nothing; the dust as the west cart goes. The smashed cart is run 3's own model, from the yard's pack. No light is made
// here, so nothing lights the corner where the lantern lies. On a phone the eye is taken to where it happens.

import * as THREE from "three";
import { OFFSPRING } from "../engine/offspring.js";
import { TICK_MS } from "../engine/game.js";
import type { StoryView } from "../engine/protocol.js";
import { RUN2, RUN2_PIECES } from "../engine/run2.js";
import type { Run2SceneView } from "../engine/run2-scene.js";
import { dressed } from "./camp-dress.js";
import { OffspringFx } from "./offspring-dress.js";
import { furrowMesh, LEFT, propPair } from "./run2-left.js";
import { fightDrink, playFightSound } from "./offspring-sfx.js";
import type { Camera } from "./view3d.js";
import { applyP2 } from "./wayside-debug.js";
import { parsePacked, yardPackFile } from "./yard-dress.js";

// Run 2's dials from the link, read as the page opens so the cards either side of the run (client/part2.ts) follow them too.
if (typeof location !== "undefined") applyP2("2", RUN2);

type End = NonNullable<Run2SceneView["end"]>;

/** The boy's hood coming off (the cast thread's snag and unsnag, 3 Dec): the hooded figure plays `snag`, and at its peak, his arms over his head, the hood-down figure takes its place and plays `unsnag`. */
export const FEN_HOOD = { swapSec: 0.42, unsnagSec: 1.2 };
/** True from when his hood is seen up until the snag's peak has passed: the hooded figure keeps standing for the snag. */
let hoodSnagging = false;
/** Which of the boy's figures stands in run 2's ending now: hooded (with the snag), or hood down. */
export function fenHoodFigure(end: End): "fen-snag" | "fen-hood-down" {
  return !end.boy || end.boy.lit === false || hoodSnagging ? "fen-snag" : "fen-hood-down";
}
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
  /** The entrance prototypes: how low it is drawn curled and flat (of its height), how fast it gets there. */
  pose: { curl: 0.45, flat: 0.14, ease: 0.2 },
  /**
   * The walk's ring of light (End.ring), as the stop still has it: an upright hoop a hand in front of her palm, facing it.
   * `ahead`: tiles from her toward it; `y`: its middle off the ground; `r`, `tube`: the hoop; `glow`: a wider, fainter hoop
   * round it; `inSec`: it opens from a point; `pulse`: its breathing; waves: every `everySec` a copy leaves it and runs to
   * it, `grow` times as wide by then, fading (the push); `outSec`: it fades once it is over the wall.
   */
  ring: { color: "#f4f8ff", ahead: 0.9, y: 1.15, r: 0.5, tube: 0.045, glow: 0.16, glowA: 0.28, opacity: 0.95, inSec: 0.25, pulse: 0.06, everySec: 0.55, waveSec: 0.5, grow: 2.2, waves: 3, outSec: 0.4 },
  /** Her bar of light in The walk's ending: its colour, width (tiles), height off the ground and strength. */
  bar: { color: "#eaf2ff", width: 0.9, y: 0.9, opacity: 0.95 },
  /** Her on the map in the entrance prototypes: a plain hooded stand-in until the cast has her figure. Its height (tiles), its colours, and how fast body and head turn. */
  her: { h: 1.75, cloak: "#23202b", tunic: "#4d5a3a", skin: "#c79f80", hair: "#c4552a", face: "#f3e2cf", turn: 0.25, soft: 0.75 },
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
    // Her face: a pale patch on the front of the hood only, so which way her head is turned can be told from far off.
    new THREE.Mesh(new THREE.SphereGeometry(0.225, 10, 8, Math.PI / 2 - 0.65, 1.3, 0.85, 1.1), mat(H.face)),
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
  /** The yard's walls: whole until the cart is smashed, then the breached walls of runs 3 and 4 (the maps thread, 25 Dec), so the yard matches the fight from the smash on. */
  private breachedSrc: THREE.Object3D | null = null;
  private walls: THREE.Object3D | null = null;
  private breached: THREE.Object3D | null = null;
  private smashed: THREE.Object3D | null = null;
  private smashSeen = -1;
  /** The strikers mid-swing: their clip is let go when the swing is over. */
  private swings: { a: Swing; at: number }[] = [];
  /** His hood: 0 up, 1 the snag playing, 2 the hands coming down, 3 done (or never seen up). */
  private hood: { stage: 0 | 1 | 2 | 3; at: number; a?: Swing } = { stage: 3, at: 0 };
  private lastF: Fight | null = null;
  /** After the figures are placed: Rook down from her flash and getting up, the fight's own knockdown. */
  throwRook(o: { s: End; t: number; time: number; half: { w: number; h: number }; rook: THREE.Object3D | null; rig: Parameters<OffspringFx["throwRook"]>[0]["rig"] }) {
    if (!this.lastF) return;
    const { thrown: _, ...f } = this.lastF;
    this.off.throwRook({ f: { ...f, tick: o.s.tick, ...(o.s.thrown ? { thrown: o.s.thrown } : {}) }, t: o.t, time: o.time, half: o.half, rook: o.rook, rig: o.rig });
  }
  private stepHood(lit: boolean, a: Swing | undefined, time: number) {
    const H = this.hood;
    if (!lit) return void ((H.stage = 0), (hoodSnagging = true));
    if (H.stage === 0) (H.stage = 1), (H.at = time), (H.a = a), (hoodSnagging = !!a?.has("snag") && a.hold("snag", 1, 0.05));
    else if (H.stage === 1 && time - H.at >= FEN_HOOD.swapSec) {
      hoodSnagging = false;
      // The hood-down figure is a new one: its hands start over his head and come down.
      if (a && a !== H.a && a.has("unsnag")) (H.stage = 2), (H.at = time), (H.a = a), a.hold("unsnag", 1, 0);
      else if (time - H.at > FEN_HOOD.swapSec + 1) (H.stage = 3), H.a?.release();
    } else if (H.stage === 2 && time - H.at > FEN_HOOD.unsnagSec) (H.stage = 3), H.a?.release();
  }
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
    this.off.carry = false;
    (LEFT.props = []), (LEFT.furrows = []);
    this.off.all.visible = false;
    this.all.add(this.off.all);
    this.lantern.visible = false;
    this.all.add(this.lantern);
    // Her bar of light across the yard (The walk's ending): a flat pale strip a hand above the ground, drawn over everything.
    this.barMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: RUN2_SCENE_LOOK.bar.color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.barMesh.rotation.x = -Math.PI / 2;
    this.barMesh.renderOrder = 9;
    this.barMesh.visible = false;
    this.all.add(this.barMesh);
    // The walk's ring of light at her palm, and the copies of it that run to it (RUN2_SCENE_LOOK.ring).
    const R = RUN2_SCENE_LOOK.ring, hoop = (tube: number, a: number) => new THREE.Mesh(new THREE.TorusGeometry(R.r, tube, 10, 48), new THREE.MeshBasicMaterial({ color: R.color, transparent: true, opacity: a, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.ringFx.add(hoop(R.tube, R.opacity), hoop(R.glow, R.glowA));
    for (let i = 0; i < R.waves; i++) this.ringWaves.push(hoop(R.tube * 1.4, 0));
    this.ringFx.visible = false;
    this.all.add(this.ringFx);
    for (const w of this.ringWaves) (w.visible = false), this.all.add(w);
    this.fig.root.visible = false;
    this.all.add(this.fig.root);
    scene.add(this.all);
    yardPackFile()
      .then((b64s) => (b64s["yard-wagon-smashed"] ? parsePacked(b64s["yard-wagon-smashed"]) : null))
      .then((g) => (this.smashedSrc = g ? dressed(g.scene) : null))
      .catch(() => {
        /* missing: the whole cart stays */
      });
    yardPackFile()
      .then((b64s) => (b64s["yard-walls-breached"] ? parsePacked(b64s["yard-walls-breached"]) : null))
      .then((g) => (this.breachedSrc = g ? dressed(g.scene) : null))
      .catch(() => {
        /* missing: the whole walls stay */
      });
    // The fight's sounds, asked for now so they are in by the time it comes over the wall.
    if (RUN2.end.yard.sounds) playFightSound("");
  }

  private drank = false;
  private barMesh: THREE.Mesh;
  private ringFx = new THREE.Group();
  private ringWaves: THREE.Mesh[] = [];
  private sound(n: string) {
    if (RUN2.end.yard.sounds) playFightSound(n);
  }

  /** The walk's ring of light (End.ring): between her palm and it, opening, breathing, and sending its copies to it. */
  private stepRing(s: End, t: number, hx: number, hy: number, wx: (x: number) => number, wz: (y: number) => number) {
    const R = RUN2_SCENE_LOOK.ring, g = s.ring, it = s.it;
    const age = g ? ((s.tick - g.tick + t) * TICK_MS) / 1000 : -1, gone = g?.until !== undefined ? ((s.tick - g.until + t) * TICK_MS) / 1000 : -1;
    const k = !g || !it || age < 0 ? 0 : Math.min(1, age / R.inSec) * (gone < 0 ? 1 : Math.max(0, 1 - gone / R.outSec));
    this.ringFx.visible = k > 0;
    for (const w of this.ringWaves) w.visible = false;
    if (!k || !it) return;
    const ax = wx(hx), az = wz(hy), bx = wx(it.x), bz = wz(it.y), d = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / d, uz = (bz - az) / d;
    const face = Math.atan2(ux, uz), at = Math.min(R.ahead, d * 0.4);
    this.ringFx.position.set(ax + ux * at, R.y, az + uz * at);
    this.ringFx.rotation.set(0, face, 0);
    this.ringFx.scale.setScalar(k * (1 + R.pulse * Math.sin(age * 9)));
    this.ringFx.children.forEach((m, i) => (((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (i ? R.glowA : R.opacity) * k));
    // The push: each copy leaves the ring and runs to it, wider and fainter as it goes; none once it is over the wall.
    if (gone >= 0) return;
    this.ringWaves.forEach((w, i) => {
      const u = (age - R.inSec - i * R.everySec) / R.waveSec, j = u - Math.floor(u / (R.everySec * R.waves / R.waveSec)) * ((R.everySec * R.waves) / R.waveSec);
      if (u < 0 || j > 1) return;
      const reach = at + (d - at - 0.6) * j;
      w.visible = true;
      w.position.set(ax + ux * reach, R.y, az + uz * reach);
      w.rotation.set(0, face, 0);
      w.scale.setScalar(1 + (R.grow - 1) * j);
      (w.material as THREE.MeshBasicMaterial).opacity = R.opacity * 0.7 * (1 - j);
    });
  }

  step(o: { s: End; t: number; time: number; half: { w: number; h: number }; at: (id: number) => THREE.Vector3 | undefined; anim?: (id: number) => Swing | undefined }) {
    const { s, time } = o, K = RUN2_SCENE_LOOK, t = Math.max(0, Math.min(1, o.t));
    const wx = (x: number) => x + 0.5 - o.half.w, wz = (y: number) => y + 0.5 - o.half.h;
    const lerp = (a: number, b: number) => a + (b - a) * t;
    if (s.boy) this.stepHood(s.boy.lit !== false, o.anim?.(s.boy.id), time);

    // The offspring, her light and the boy's: the fight's own drawing, from a view made of the scene's.
    this.off.all.visible = !!s.it;
    if (s.it) {
      const her = s.her, boy = s.boy;
      const f: Fight = {
        run: 3,
        part: "play",
        tick: s.tick,
        it: { x: s.it.x, y: s.it.y, face: s.it.face, after: s.drink ? ("brazier" as const) : null, ...(s.drink ? { eating: true as const } : {}), inside: 0, held: false, wound: 0, ...(s.it.leap ? { leap: s.it.leap } : {}) },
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
        // His hood up (The walk, until it snags): he is put out of sight, so no light of his shows.
        fen: { x: boy && boy.lit !== false ? lerp(boy.px, boy.x) : K.away, y: boy && boy.lit !== false ? lerp(boy.py, boy.y) : K.away, light: OFFSPRING.light.fen3 },
        banked: 0,
        wisps: OFFSPRING.wisps.length,
        asleep: [],
        cycle: 0,
        catches: 0,
        down: 0,
        pulling: 0,
      };
      // Her bar of light: full at once, then fading over its seconds.
      const B = K.bar, age = s.bar ? ((s.tick - s.bar.tick + t) * TICK_MS) / 1000 : 99, bk = s.bar && age >= 0 && age < RUN2.end.yard.gate.after.barSec ? 1 - age / RUN2.end.yard.gate.after.barSec : 0;
      this.barMesh.visible = bk > 0;
      if (s.bar && bk > 0) {
        const ax = wx(s.bar.from.x), az = wz(s.bar.from.y), bx = wx(s.bar.to.x), bz = wz(s.bar.to.y), len = Math.hypot(bx - ax, bz - az);
        this.barMesh.position.set((ax + bx) / 2, B.y, (az + bz) / 2);
        this.barMesh.scale.set(len, B.width * (0.6 + 0.4 * bk), 1);
        this.barMesh.rotation.z = -Math.atan2(bz - az, bx - ax);
        (this.barMesh.material as THREE.MeshBasicMaterial).opacity = B.opacity * bk;
      }
      this.stepRing(s, t, f.her.x, f.her.y, wx, wz);
      // Its drink loop, for as long as its face is in the fire (the fight's own sound).
      if (RUN2.end.yard.sounds && !!s.drink !== this.drank) fightDrink((this.drank = !!s.drink));
      this.off.herSoft = s.her?.fig ? K.her.soft : 0;
      this.off.step({ f, t: o.t, time, half: o.half, rook: null });
      this.lastF = f;
      // The entrance prototypes: dropped and curled, or lying flat (squashed toward the ground, eased).
      const low = s.pose === "curl" ? K.pose.curl : s.pose === "flat" ? K.pose.flat : 1;
      this.off.all.scale.y += (low - this.off.all.scale.y) * K.pose.ease;
      // Its sounds, the fight's own: its hop as it leaves the ground, its landing.
      const lp = s.it.leap;
      if (lp && lp.t0 !== this.leapT0) (this.leapT0 = lp.t0), this.sound("hop");
      if (!lp && this.leapT0 >= 0) (this.leapT0 = -1), this.sound("land");
    }

    // Her, in the entrance prototypes: she faces the way she walks; her head turns to `look` and stays there.
    // Her stand-in shows only while her own model is not in (Ladi, 8 Dec: the stand-in was drawn over her model all through the entrance).
    const hf = s.her?.fig && !o.anim?.(s.her.id) ? s.her : null;
    this.fig.root.visible = !!hf;
    if (hf) {
      if (!this.preloaded) (this.preloaded = true), ["her", "lantern", "miss", "fingers", "stop", "walk", "down", "bridge", "thehand", "under"].forEach((n) => (new Image().src = `story/p2-entrance-${n}.webp`)), (new Image().src = "story/p2-arrival-k-v2.webp"), ["p2-ending-hood", "p2-ending-leap", "part2-yard-close-v6", "part2-yard-close-v8-glow", "part2-yard-close-v8-rays", "part2-yard-close-v8-rays2"].forEach((n) => (new Image().src = `story/${n}.webp`));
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
    // What the ending leaves for run 3 (run2-left.ts): the broken things and the furrows, where they lie.
    LEFT.props = (s.props ?? []).filter((q) => q.broken).map((q) => ({ x: wx(q.x), z: wz(q.y), kind: q.kind }));
    LEFT.furrows = (s.furrows ?? []).map((f) => ({ x: wx(f.x), z: wz(f.y) }));
    // The marks its feet left as it was walked back: dark strips on the ground, which stay.
    for (const f of (s.furrows ?? []).slice(this.furrows.length)) {
      const m = furrowMesh();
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
    // The wall breaks with it: the whole walls out, runs 3 and 4's breached ones in.
    if (this.smashSeen >= 0 && !this.breached && this.breachedSrc) {
      this.walls = this.yard.children.find((ch) => ch.name === "yard-walls") ?? null;
      if (this.walls) this.walls.visible = false;
      this.breached = this.breachedSrc.clone();
      this.breached.name = "yard-walls-breached";
      this.yard.add(this.breached);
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
    hoodSnagging = false;
    if (this.drank) fightDrink((this.drank = false));
    // The cart whole again, for the next time the run is played on the same yard.
    if (this.whole) this.whole.visible = true;
    this.smashed?.removeFromParent();
    if (this.walls) this.walls.visible = true;
    this.breached?.removeFromParent();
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
/**
 * Her blast blinds him (gate.after.white): the screen goes white, then his eyes open: dark lids part over the map, with a half-blink,
 * while the map's blur clears. A screen effect only; the room says when each starts.
 */
let blindEl: { el: HTMLElement; top: HTMLElement; bot: HTMLElement; white: number | null; lids: number | null; t0: number; /** Frames drawn with his eyes shut. */ shut: number } | null = null;
/** His eyes are opening, with the board drawn behind them: the film's white may go. */
export const eyesDrawn = () => !!blindEl && blindEl.lids !== null && blindEl.shut > SHUT;
/** His eyes stay shut this many frames: the first ones, with everyone new on the board, can take long, and would use up the opening. */
const SHUT = 3;
function blind(s: End | undefined) {
  if (typeof document === "undefined") return;
  const W = RUN2.end.yard.gate.after.white, board = document.getElementById("board"), now = performance.now();
  if (!s || (s.white === undefined && s.lids === undefined)) {
    if (blindEl) blindEl.el.remove(), (blindEl = null), board && (board.style.filter = "");
    return;
  }
  if (!blindEl) {
    const el = document.createElement("div"), top = document.createElement("div"), bot = document.createElement("div");
    el.id = "blind";
    (top.className = "lid top"), (bot.className = "lid bot");
    el.append(top, bot);
    document.body.append(el);
    blindEl = { el, top, bot, white: null, lids: null, t0: now, shut: 0 };
  }
  const B = blindEl;
  if (s.lids !== undefined) {
    if (B.lids !== s.lids) (B.lids = s.lids), (B.shut = 0);
    if (++B.shut <= SHUT) B.t0 = now;
    const k = Math.min(1, (now - B.t0) / 1000 / W.lidsSec);
    if (k >= 1) return void ((B.el.style.display = "none"), board && (board.style.filter = ""));
    // Open a little, a half-blink, then fully.
    const open = k < 0.35 ? (k / 0.35) * 0.5 : k < 0.5 ? 0.5 - ((k - 0.35) / 0.15) * W.blink : 0.5 - W.blink + ((k - 0.5) / 0.5) * (0.5 + W.blink);
    B.el.style.display = "";
    B.el.style.background = `rgba(255,255,255,${Math.max(0, 1 - k / 0.3)})`;
    B.top.style.height = B.bot.style.height = `${(1 - Math.max(0, Math.min(1, open))) * 56}%`;
    if (board) board.style.filter = `blur(${(W.blur * (1 - k)).toFixed(1)}px)`;
    return;
  }
  if (B.white !== s.white) (B.white = s.white!), (B.t0 = now);
  B.el.style.background = `rgba(255,255,255,${Math.min(1, (now - B.t0) / 1000 / W.fadeSec)})`;
  B.top.style.height = B.bot.style.height = "0%";
}

export function run2SceneEye(cam: Camera, s: End | undefined) {
  hud(!!s);
  blind(s);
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
  // The hand-off: under the white the view is put straight on him, and it keeps up with the pan east.
  const W = RUN2.end.yard.gate.after.white, blindNow = (s.white !== undefined || s.lids !== undefined) && s.eye.span === W.rookSpan;
  const E = RUN2.end.yard.eye, ease = blindNow ? 1 : s.lids !== undefined ? W.ease : follow ? RUN2.end.yard.gate.eyeEase : E.ease, want = follow ? cam.w / s.eye.span : Math.min(cam.scale, cam.w / s.eye.span);
  cam.scale += (want - cam.scale) * ease;
  cam.cx += (s.eye.x + 0.5 - cam.cx) * ease;
  cam.cy += (s.eye.y + 0.5 - cam.cy) * ease;
}
