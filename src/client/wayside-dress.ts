// The wayside fires (Part 2, runs 5 and 6): the dusk over the board. One plane just above the ground and the road's flags,
// darkened by a shader wherever the day's last light has gone (the maps thread's duskDist against the
// glass's half-width), with soft edges, and lit again round his open shard, the fire's circle and each
// loose light that is awake. World units are tiles, the origin at the brazier, x east and z south.
// The nightshades, his glow and the fire are run 1's (wreck-dress.ts and view3d's stepRun1). In run 6 the dark
// is only the culvert's corners, and the offspring walks in: the fight's model (offspring-dress.ts), its own clips.

import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { StoryView } from "../engine/protocol.js";
import { FIGHT_LOOK, gazeLens, offspringModel } from "./offspring-dress.js";

type Wayside = NonNullable<StoryView["wayside"]>;

/** The look's numbers (the build's): how dark the dark is, how soft its edge, and the sky's light from the start of the glass to its end. */
/** Run 6's leap (RUN6.leap), as run 4's lunge: how high it goes at the top (tiles), and how far it sinks as it gathers (of its height). */
export const LEAP_LOOK = { jump: 2, crouch: 0.22 };

export const WAYSIDE_LOOK = {
  dark: { color: "#05060c", alpha: 0.86, soft: 1.2 },
  /** The scene's light: this share of the theme's at the start of the glass, and at its end. */
  sky: { start: 0.95, end: 0.22 },
  /** His glow with the shard open: about the pool's reach; covered, none. */
  shard: { power: 3.2, color: "#ffe2b0", h: 1.6, beyond: 1.5 },
  /** Run 6, her sunlight: the gold of her beam over the water. */
  sun: { color: "#ffc23a" },
  /** The low stone they sit on at the fire: thigh height at Rook's scale, and its radius. */
  seat: { h: 0.5, r: 0.38, color: "#6d6457" },
};

const MAX_LIGHTS = 16;
const MAX_ZONES = 4;

/** The dusk's state, one set for the whole scene: the dark plane reads it, and so does every material duskify() is given. */
const DUSK_LIGHTS = Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3(0, 0, -1));
const DUSK_ZONES = Array.from({ length: MAX_ZONES }, () => new THREE.Vector4(0, 0, -1, -1));
const DUSK_U = {
  uHalf: { value: 99 },
  uRoad: { value: new THREE.Vector3(-6, 1.8, 1.2) },
  uRim: { value: 1.5 },
  uSoft: { value: WAYSIDE_LOOK.dark.soft },
  uColor: { value: new THREE.Color(WAYSIDE_LOOK.dark.color) },
  uAlpha: { value: WAYSIDE_LOOK.dark.alpha },
  uLights: { value: DUSK_LIGHTS },
  uZoneMode: { value: 0 },
  uZones: { value: DUSK_ZONES },
  uBoard: { value: new THREE.Vector2(20.5, 16.5) },
};
/** How dark the dusk is at a point on the ground (world x, z): 0 lit, 1 gone. */
const DUSK_GLSL = /* glsl */ `
  uniform float uHalf; uniform vec3 uRoad; uniform float uRim; uniform float uSoft; uniform vec3 uColor; uniform float uAlpha;
  uniform vec3 uLights[${MAX_LIGHTS}];
  uniform float uZoneMode; uniform vec4 uZones[${MAX_ZONES}]; uniform vec2 uBoard;
  float duskDark(vec2 vB) {
    float dark;
    if (uZoneMode > 0.5) {
      // Run 6: dark only in the culvert's dark corners, with soft edges.
      dark = 0.0;
      for (int i = 0; i < ${MAX_ZONES}; i++) {
        vec4 z = uZones[i];
        if (z.z < z.x) continue;
        vec2 c = (z.xy + z.zw) * 0.5, h = (z.zw - z.xy) * 0.5 + 0.5;
        // full dark over the zone's own tiles; outside, a long soft falloff with rounded corners and a wavering edge,
        // so it reads as shadow pooling in the corner, not a black rectangle (the maps thread)
        float sd = length(max(abs(vB - c) - h + 0.8, 0.0)) - 0.8;
        sd += 0.35 * sin(vB.x * 1.3 + vB.y * 0.7) + 0.25 * sin(vB.x * 0.5 - vB.y * 1.7 + 1.3);
        float k = 1.0 - smoothstep(-0.2, uSoft * 3.0, max(sd, 0.0));
        dark = max(dark, k * k * (2.0 - k));
      }
    } else {
      // Past the board's north and south ends the road runs straight on (run 5's land goes on to the horizon).
      float cl = uRoad.x + uRoad.y * sin((clamp(vB.y, -uBoard.y, uBoard.y) + 16.0) / 32.0 * 3.14159265 * uRoad.z);
      float d = min(abs(vB.x - cl), length(vB) - uRim);
      dark = smoothstep(uHalf - uSoft * 0.5, uHalf + uSoft, d);
      // Run 5's land runs on past the board: the dark goes on over it the same way, and fades out only far off, in the haze.
      dark *= 1.0 - smoothstep(120.0, 190.0, max(abs(vB.x) - uBoard.x, abs(vB.y) - uBoard.y));
    }
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      vec3 L = uLights[i];
      if (L.z <= 0.0) continue;
      dark *= smoothstep(L.z - uSoft * 0.6, L.z + uSoft * 0.8, length(vB - L.xy));
    }
    return dark;
  }`;

/**
 * Run 5's land is not flat (it rolls off to the horizon, and has walls, scrub and a footbridge on it), so a flat plane of
 * dark can't cover it: each of its materials takes the dusk itself, the same dark the plane would lay, before the fog.
 */
export function duskify(mat: THREE.Material) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    Object.assign(sh.uniforms, DUSK_U);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vDuskW; varying float vDuskY;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n{ vec4 dw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ndw = instanceMatrix * dw;\n#endif\ndw = modelMatrix * dw; vDuskW = dw.xz; vDuskY = dw.y; }",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vDuskW; varying float vDuskY;\n${DUSK_GLSL}`)
      // run 6's dark corners lie on the ground: not on the embankment's top or the road over the tunnel
      .replace("#include <fog_fragment>", "gl_FragColor.rgb = mix(gl_FragColor.rgb, uColor, uAlpha * duskDark(vDuskW) * (uZoneMode > 0.5 ? 1.0 - smoothstep(1.6, 2.8, vDuskY) : 1.0));\n#include <fog_fragment>");
  };
  mat.customProgramCacheKey = () => `dusk|${key}`;
  mat.needsUpdate = true;
}

/** Run 6's offspring: a move of more than this many tiles in one tick is not a walk, so it is shown where it is. */
const IT_SNAP = 4;

export class WaysideFx {
  readonly all = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private lights = DUSK_LIGHTS;
  private zones = DUSK_ZONES;
  /** Run 6: the offspring (the fight's model from the yard's pack, or a placeholder until it is in), and the clip it plays. */
  private it: { root: THREE.Group; mixer: THREE.AnimationMixer | null; acts: Map<string, THREE.AnimationAction>; now: string; from: { x: number; y: number; face: number }; to: { x: number; y: number; face: number }; seen: number; real: boolean; leapT0: number } | null = null;
  private last = 0;
  /** Run 6, v5: a burst of her sunlight where his strike tore its back. */
  private tear: THREE.Sprite | null = null;
  /** Run 6, v5: its eye's cone on the ground while the eye turns and its gaze holds (run 4's eye). */
  private cone: { mesh: THREE.Mesh; lens: THREE.Mesh; key: string } | null = null;

  /** `land`: run 5, whose own materials take the dusk (duskify), so the flat plane is not drawn. */
  constructor(w: number, h: number, land = false) {
    DUSK_U.uBoard.value.set(w / 2, h / 2);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...DUSK_U },
      vertexShader: `varying vec2 vB;
        #include <fog_pars_vertex>
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vB = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `${DUSK_GLSL}
        varying vec2 vB;
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = vec4(uColor, uAlpha * duskDark(vB));
          #include <fog_fragment>
        }`,
    });
    // Wide enough to cover the board and a margin past it, so the dark has no hard edge at the board's own.
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w + 30, h + 30), this.mat);
    plane.visible = !land;
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.14;
    plane.renderOrder = 2;
    this.all.add(plane);
  }

  /** Run 5: Fen's pot at the brazier's rim, a plain stand-in in its own colours: cold; then steam rising; then the stew bubbling too. */
  private pot: { root: THREE.Group; steam: THREE.Mesh[]; bubbles: THREE.Mesh[] } | null = null;
  private stepPot(o: { w: Wayside; half: { w: number; h: number }; time: number }) {
    const q = o.w.pot;
    if (!q) return void (this.pot && (this.pot.root.visible = false));
    if (!this.pot) {
      const root = new THREE.Group(), mat = (c: string, a = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: a < 1, opacity: a, depthWrite: a >= 1 });
      root.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.7).translate(0, 0.42, 0), mat("#4a4850")));
      const stew = new THREE.Mesh(new THREE.CircleGeometry(0.27, 14).rotateX(-Math.PI / 2).translate(0, 0.6, 0), mat("#8a5a2e"));
      const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04).translate(0, 0.25, 0), mat("#b08a5a"));
      spoon.position.set(0.1, 0.55, 0);
      spoon.rotation.z = -0.5;
      for (const s of [-1, 1]) root.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.05).translate(s * 0.26, 0.1, 0), mat("#35333a")));
      root.add(stew, spoon);
      const steam = [0, 1, 2].map(() => new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat("#e9e4da", 0.35)));
      const bubbles = [0, 1, 2, 3].map((i) => {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat("#c58a4a"));
        b.position.set(Math.cos(i * 1.7) * 0.14, 0.61, Math.sin(i * 1.7) * 0.14);
        return b;
      });
      root.add(...steam, ...bubbles);
      this.all.add(root);
      this.pot = { root, steam, bubbles };
    }
    const P = this.pot;
    P.root.visible = true;
    P.root.position.set(q.x + 0.5 - o.half.w, 0, q.y + 0.5 - o.half.h);
    P.steam.forEach((m, i) => {
      const k = (o.time * 0.45 + i / 3) % 1;
      m.visible = q.state >= 1;
      m.position.set(Math.sin(o.time * 1.3 + i * 2) * 0.08, 0.7 + k * 0.9, Math.cos(o.time + i) * 0.06);
      m.scale.setScalar(0.6 + k * 0.9);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - k);
    });
    P.bubbles.forEach((m, i) => {
      const k = (o.time * 1.6 + i * 0.27) % 1;
      m.visible = q.state >= 2;
      m.scale.setScalar(0.4 + k * 1.1);
    });
  }

  /** Each frame: the dusk's half-width and the light pools (board tiles, the brazier at the board's centre). */
  step(o: { w: Wayside; half: { w: number; h: number }; wisps: { x: number; y: number }[]; rook: { x: number; z: number } | null; t: number; time: number; tick: number }) {
    const { w } = o, u = this.mat.uniforms;
    u.uHalf!.value = w.see ? 99 : w.half;
    (u.uRoad!.value as THREE.Vector3).set(w.road.at, w.road.amp, w.road.turns);
    u.uRim!.value = w.rim;
    u.uZoneMode!.value = w.zones && !w.see ? 1 : 0;
    this.zones.forEach((z, i) => {
      const q = w.zones?.[i];
      if (q) z.set(q[0], q[1], q[2], q[3]);
      else z.set(0, 0, -1, -1);
    });
    this.stepPot(o);
    this.stepIt(o);
    this.stepTear(o);
    this.stepCone(o);
    // The board's centre tile sits at world (0.5, 0.5) from its corner; the brazier is the origin of the dusk's own frame.
    let n = 0;
    const put = (x: number, y: number, r: number) => n < MAX_LIGHTS && this.lights[n++]!.set(x, y, r);
    if (o.rook && w.shard.shown) put(o.rook.x, o.rook.z, w.pool);
    if (w.fire > 0) put(0, 0, w.fire + 0.5);
    for (const p of o.wisps) put(p.x, p.y, w.glow);
    for (; n < MAX_LIGHTS; n++) this.lights[n]!.set(0, 0, -1);
  }

  /** The offspring: from where it was drawn to where it is now over each tick, turned the way it goes; walking, or eating where it stands. */
  private stepIt(o: { w: Wayside; half: { w: number; h: number }; t: number; time: number; tick: number }) {
    const f = o.w.it, dt = Math.min(0.1, Math.max(0, o.time - this.last));
    this.last = o.time;
    if (!f) {
      // Gone from the board: the next time it shows, it shows where it is, not gliding in from where it last stood.
      if (this.it) (this.it.root.visible = false), (this.it.seen = -1);
      return;
    }
    if (!this.it) this.it = this.makeIt(f.size);
    const it = this.it, W = (x: number) => x + 0.5 - o.half.w, Z = (y: number) => y + 0.5 - o.half.h;
    if (o.tick !== it.seen) {
      // A new round, a gap in the ticks, or a place too far to have walked to in one tick (and no leap): it is simply
      // there (Ladi, 1 Dec: at run 6's start it was flung in from the top left).
      const far = Math.hypot(f.x - it.to.x, f.y - it.to.y) > IT_SNAP && !o.w.v5?.leap;
      const fresh = it.seen < 0 || o.tick < it.seen || o.tick > it.seen + 2 || far;
      it.from = fresh ? { x: f.x, y: f.y, face: f.face } : { ...it.to };
      it.to = { x: f.x, y: f.y, face: f.face };
      it.seen = o.tick;
    }
    const k = Math.max(0, Math.min(1, o.t));
    let df = it.to.face - it.from.face;
    while (df > Math.PI) df -= 2 * Math.PI;
    while (df < -Math.PI) df += 2 * Math.PI;
    it.root.visible = true;
    // Its leap (RUN6.leap): smooth along the line in an arc over its ticks, as run 4's; gathering, it sinks (run 4's crouch).
    const lp = o.w.v5?.leap, ga = o.w.v5?.gather;
    if (lp) {
      const u = Math.max(0, Math.min(1, (o.tick - 1 + k - lp.t0) / lp.ticks));
      it.root.position.set(W(lp.from.x + (lp.to.x - lp.from.x) * u), Math.sin(Math.PI * u) * LEAP_LOOK.jump, Z(lp.from.y + (lp.to.y - lp.from.y) * u));
    } else it.root.position.set(W(it.from.x + (it.to.x - it.from.x) * k), 0, Z(it.from.y + (it.to.y - it.from.y) * k));
    const sink = ga ? Math.max(0, Math.min(1, (o.tick - (ga.go - ga.of) + k) / ga.of)) : 0;
    it.root.scale.set(1, 1 - LEAP_LOOK.crouch * sink, 1);
    if (lp && lp.t0 !== it.leapT0 && it.acts.has("leap")) {
      it.leapT0 = lp.t0;
      const a = it.acts.get("leap")!;
      a.timeScale = 1.8 / Math.max(0.6, lp.ticks * 0.6);
      it.acts.get(it.now)?.fadeOut(0.1);
      a.reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.1).play();
      a.clampWhenFinished = true;
      it.now = "leap";
    }
    // The model faces +Z; its heading is atan2(dy, dx) on the board (x east, y south).
    it.root.rotation.y = Math.PI / 2 - (it.from.face + df * k);
    const moving = Math.hypot(it.to.x - it.from.x, it.to.y - it.from.y) > 0.05;
    const want = lp ? "leap" : f.eating ? "feed" : moving ? "walk" : "idle";
    if (it.mixer && want !== it.now) {
      const next = it.acts.get(want) ?? it.acts.get("idle");
      if (next) {
        it.acts.get(it.now)?.fadeOut(0.2);
        next.reset().fadeIn(0.2).play();
        it.now = want;
      }
    }
    it.mixer?.update(dt);
  }

  /** Run 6, v5: the last tear in its back, a gold burst over a second or so. */
  private stepTear(o: { w: Wayside; half: { w: number; h: number }; t: number; tick: number }) {
    const T = o.w.v5?.torn, k = T ? (o.tick - T.tick + o.t) / 2 : 9;
    if (!T || k > 1) return void (this.tear && (this.tear.visible = false));
    if (!this.tear) {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 64;
      const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "#fff6d8");
      gr.addColorStop(0.35, "#ffc95acc");
      gr.addColorStop(1, "#ff9a2000");
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
      this.tear = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      this.all.add(this.tear);
    }
    this.tear.visible = true;
    this.tear.position.set(T.x + 0.5 - o.half.w, 1.3, T.y + 0.5 - o.half.h);
    this.tear.scale.setScalar(1.2 + 2.4 * k);
    this.tear.material.opacity = 1 - k;
  }

  /**
   * Its eye: exactly where the catch can land (server stare(): within `cone` of its face from its centre, and no more than
   * `r` past its edge, so under its body too; Ladi, 1 Dec 2:25 PM, "shade that area with the distortion"). A pale cone on
   * the ground that firms up as the eye turns, then hot while its gaze holds, and run 4's warping lens over the same area,
   * bending more the longer it looks.
   */
  private stepCone(o: { w: Wayside; half: { w: number; h: number }; t: number; time: number }) {
    const S = o.w.v5?.stare, f = o.w.it;
    if (!S || !f) {
      if (this.cone) this.cone.mesh.visible = this.cone.lens.visible = false;
      return;
    }
    const size = f.size, key = `${S.cone}|${S.r}|${size}`;
    if (!this.cone || this.cone.key !== key) {
      if (this.cone) {
        this.all.remove(this.cone.mesh, this.cone.lens);
        this.cone.mesh.geometry.dispose();
        this.cone.lens.geometry.dispose();
      }
      const a = (S.cone * Math.PI) / 180, g = new THREE.CircleGeometry(size / 2 + S.r, 32, -a, 2 * a);
      g.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#f3efe0", transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      mesh.renderOrder = 3;
      const lens = gazeLens(0, size / 2 + S.r, S.cone);
      lens.renderOrder = 5;
      this.all.add(mesh, lens);
      this.cone = { mesh, lens, key };
    }
    const { mesh: m, lens } = this.cone, mat = m.material as THREE.MeshBasicMaterial, it = this.it;
    m.visible = lens.visible = true;
    // Where the drawn body is now (it stands while it stares), turned its way: the cone's 0 is +x on the board, -z in the world.
    const p = it?.root.position, x = p ? p.x : f.x + 0.5 - o.half.w, z = p ? p.z : f.y + 0.5 - o.half.h;
    m.position.set(x, 0.2, z);
    m.rotation.y = -f.face;
    lens.position.set(x, 0, z);
    lens.rotation.y = -f.face;
    const gaze = S.gaze !== undefined, hold = S.hold ?? 0;
    mat.color.set(gaze ? "#ffd27a" : "#f3efe0");
    // Light, so the lens's bend shows through it.
    mat.opacity = gaze ? 0.24 + 0.08 * Math.sin(o.t * Math.PI * 2) : 0.06 + 0.14 * (1 - S.left / Math.max(1, S.of));
    // How long it has looked, of the whole turn and hold (run 4's stepWarp): the bend and the shimmer grow with it.
    const W = FIGHT_LOOK.warp, k = Math.min(1, (S.of - S.left + (gaze && hold ? hold - S.gaze! : 0) + Math.max(0, Math.min(1, o.t))) / (S.of + hold));
    const lm = lens.material as THREE.MeshPhysicalMaterial;
    lm.normalScale.setScalar(W.strength * k * k);
    lm.normalMap!.offset.set(o.time * W.pull, o.time * 0.13);
    lm.emissiveMap?.offset.copy(lm.normalMap!.offset);
    lm.emissiveIntensity = W.shimmer * k;
  }

  private makeIt(size: number) {
    const root = new THREE.Group();
    // Until the model is in: a dark, low body with one pale eye on its front edge.
    const body = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9, 1.1, size * 0.9), new THREE.MeshStandardMaterial({ color: "#14121a", roughness: 0.9 }));
    body.position.y = 0.9;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshStandardMaterial({ color: "#e8e4d8", emissive: "#a8a490", emissiveIntensity: 0.6 }));
    eye.position.set(0, 1.4, size * 0.45);
    root.add(body, eye);
    this.all.add(root);
    const it = { root, mixer: null as THREE.AnimationMixer | null, acts: new Map<string, THREE.AnimationAction>(), now: "", from: { x: 0, y: 0, face: 0 }, to: { x: 0, y: 0, face: 0 }, seen: -1, real: false, leapT0: -1 };
    void offspringModel().then((m) => {
      if (!m || !root.parent) return;
      const o = cloneSkinned(m.scene);
      o.scale.setScalar(size / 3.38);
      root.remove(body, eye);
      root.add(o);
      it.mixer = new THREE.AnimationMixer(o);
      for (const c of m.clips) it.acts.set(c.name, it.mixer.clipAction(c));
      it.real = true;
    });
    return it;
  }

  /**
   * StoryView.dusk (the border run, the wreck city): dark over everything but these pools (board tiles; the board's
   * half-size puts them in the world). Nothing else of the wayside fires is drawn.
   */
  stepPools(pools: readonly { x: number; y: number; r: number }[], half: { w: number; h: number }) {
    const u = this.mat.uniforms;
    u.uHalf!.value = -99;
    u.uZoneMode!.value = 0;
    this.lights.forEach((l, i) => {
      const p = pools[i];
      if (p) l.set(p.x + 0.5 - half.w, p.y + 0.5 - half.h, p.r);
      else l.set(0, 0, -1);
    });
    if (this.it) this.it.root.visible = false;
    if (this.cone) this.cone.mesh.visible = this.cone.lens.visible = false;
    if (this.tear) this.tear.visible = false;
  }

  dispose() {
    this.all.removeFromParent();
    this.all.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
    this.mat.dispose();
  }
}
