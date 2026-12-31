// The wayside fires (Part 2, runs 5 and 6): the dusk over the board. One plane just above the ground and the road's flags,
// darkened by a shader wherever the day's last light has gone (the maps thread's duskDist against the
// glass's half-width), with soft edges, and lit again round his open shard, the fire's circle and each
// loose light that is awake. World units are tiles, the origin at the brazier, x east and z south.
// The nightshades, his glow and the fire are run 1's (wreck-dress.ts and view3d's stepRun1). In run 6 the dark
// is only the culvert's corners, and the offspring walks in: the fight's model (offspring-dress.ts), its own clips.

import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { StoryView } from "../engine/protocol.js";
import { RUN6 } from "../engine/wayside.js";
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
 * `above`: only from this height up (tiles), for what stands on a board whose flat plane of dark (y 0.14) already covers the ground.
 */
export function duskify(mat: THREE.Material, above?: number) {
  const over = above === undefined ? "" : ` * step(${above.toFixed(3)}, vDuskY)`;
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
      .replace("#include <fog_fragment>", `gl_FragColor.rgb = mix(gl_FragColor.rgb, uColor, uAlpha * duskDark(vDuskW) * (uZoneMode > 0.5 ? 1.0 - smoothstep(1.6, 2.8, vDuskY) : 1.0)${over});\n#include <fog_fragment>`);
  };
  mat.customProgramCacheKey = () => `dusk${over}|${key}`;
  mat.needsUpdate = true;
}

/** Run 6's offspring: a move of more than this many tiles in one tick is not a walk, so it is shown where it is. */
const IT_SNAP = 4;

/** Run 6, the catch: the gaze's cone flares and burns out over `sec` seconds; its colour, its opacity at the start, how much harder than a full look the lens bends, and its glow. */
const CONE_HIT = { sec: 0.9, color: "#fff6d8", opacity: 0.85, bend: 2.2, glow: 1.6 };

/** An offspring's body on the board: its model, clips, and where it was drawn from and to. */
type Body = { root: THREE.Group; mixer: THREE.AnimationMixer | null; acts: Map<string, THREE.AnimationAction>; now: string; from: { x: number; y: number; face: number }; to: { x: number; y: number; face: number }; seen: number; real: boolean; leapT0: number };

export class WaysideFx {
  readonly all = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private lights = DUSK_LIGHTS;
  private zones = DUSK_ZONES;
  /** Run 6: the offspring (the fight's model from the yard's pack, or a placeholder until it is in), and the clip it plays. */
  private it: Body | null = null;
  private last = 0;
  /** Run 6, v5: a burst of her sunlight where his strike tore its back. */
  private tear: THREE.Sprite | null = null;
  private sip: THREE.Sprite | null = null;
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

  /** How deep the dark lies (the road's own, unless a place has its own). */
  darken(alpha: number = WAYSIDE_LOOK.dark.alpha) {
    DUSK_U.uAlpha.value = alpha;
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
    this.stepIt(o);
    this.stepTear(o);
    this.stepSip(o);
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
    this.moveBody(this.it, f, o, dt);
  }

  /** One offspring's body: from where it was drawn to where it is now over the tick, turned the way it goes, its clip. */
  private moveBody(it: Body, f: NonNullable<Wayside["it"]>, o: { w: Wayside; half: { w: number; h: number }; t: number; time: number; tick: number }, dt: number) {
    const W = (x: number) => x + 0.5 - o.half.w, Z = (y: number) => y + 0.5 - o.half.h;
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
    const ring = it.root.userData.ring as THREE.Mesh | undefined, rs = o.w.v5?.ring ?? 0;
    if (ring) {
      (ring.material as THREE.MeshBasicMaterial).opacity = rs === 2 ? 0.75 + 0.25 * Math.sin(o.time * 8) : rs === 1 ? 0.35 : 0;
      ring.scale.setScalar(rs === 2 ? 1 + 0.18 * Math.sin(o.time * 8) : 1);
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
   * `?r6=pull`: the drink's light, a gold mote that leaves the fire on its first tick and reaches its body at the drink's end
   * (the gameplay thread: the player sees it go). A strike before then breaks the drink and puts the mote out.
   */
  private stepSip(o: { w: Wayside; half: { w: number; h: number }; t: number; tick: number }) {
    const S = o.w.v5?.sip, it = o.w.it, k = S ? (o.tick - S.tick + o.t) / RUN6.offspring.eatBanked : 9;
    if (!S || !it || k > 1 || (k > 0.2 && !it.eating)) return void (this.sip && (this.sip.visible = false));
    if (!this.sip) {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 64;
      const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "#fff6d8");
      gr.addColorStop(0.4, "#ffc95acc");
      gr.addColorStop(1, "#ff9a2000");
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
      this.sip = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      this.all.add(this.sip);
    }
    const e = Math.min(1, Math.max(0, k)), x = S.x + (it.x - S.x) * e, y = S.y + (it.y - S.y) * e;
    this.sip.visible = true;
    this.sip.position.set(x + 0.5 - o.half.w, 0.8 + 1.4 * Math.sin(Math.PI * e), y + 0.5 - o.half.h);
    this.sip.scale.setScalar(1.1);
    this.sip.material.opacity = 1 - 0.6 * e;
  }

  private hitEye = -1;
  private hitAt = 0;

  /**
   * Its eye: exactly where the catch can land (server stare(): within `cone` of its face from its centre, and no more than
   * `r` past its edge, so under its body too; Ladi, 1 Dec 2:25 PM, "shade that area with the distortion"). A pale cone on
   * the ground that firms up as the eye turns, then hot while its gaze holds, and run 4's warping lens over the same area,
   * bending more the longer it looks.
   */
  private stepCone(o: { w: Wayside; half: { w: number; h: number }; t: number; time: number }) {
    const S = o.w.v5?.stare, f = o.w.it, v = o.w.v5;
    // The catch: the cone it was looking down flares white where it stands and burns out (CONE_HIT.sec), the lens bent hard.
    if (v?.eye !== undefined && v.caught && this.cone) {
      if (this.hitEye !== v.eye) (this.hitEye = v.eye), (this.hitAt = o.time);
      const k = 1 - Math.min(1, (o.time - this.hitAt) / CONE_HIT.sec), mat = this.cone.mesh.material as THREE.MeshBasicMaterial, lm = this.cone.lens.material as THREE.MeshPhysicalMaterial;
      this.cone.mesh.visible = this.cone.lens.visible = k > 0;
      mat.color.set(CONE_HIT.color);
      mat.opacity = CONE_HIT.opacity * k;
      lm.normalScale.setScalar(FIGHT_LOOK.warp.strength * CONE_HIT.bend * k);
      lm.emissiveIntensity = CONE_HIT.glow * k;
      return;
    }
    if (v?.eye === undefined) this.hitEye = -1;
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

  /** The open walk's eyes: one cone for each offspring looking at him, reused frame to frame. */
  private eyes: THREE.Mesh[] = [];

  /**
   * The open walk's offspring (the yard's, the full meter's, the egg's two): its eye on him, drawn where the take can land (its
   * cone, `r` past its edge), as run 6's. Pale and firming up while it turns (`eye` 0 to 1), then warm and pulsing while its
   * gaze holds (`gaze`). Ladi, 31 Dec: never the shard taken without a warning the player can see.
   */
  stepEyes(list: readonly { x: number; y: number; face: number; size: number; eye?: number; gaze?: true }[], o: { cone: number; r: number; half: { w: number; h: number }; t: number }) {
    const look = list.filter((b) => b.eye !== undefined);
    look.forEach((b, i) => {
      const rad = b.size / 2 + o.r, key = `${o.cone}|${rad}`;
      let m = this.eyes[i];
      if (!m || m.userData.key !== key) {
        if (m) this.all.remove(m), m.geometry.dispose();
        const a = (o.cone * Math.PI) / 180, g = new THREE.CircleGeometry(rad, 32, -a, 2 * a);
        g.rotateX(-Math.PI / 2);
        m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#f3efe0", transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        m.renderOrder = 3;
        m.userData.key = key;
        this.all.add(m);
        this.eyes[i] = m;
      }
      const mat = m.material as THREE.MeshBasicMaterial;
      m.visible = true;
      m.position.set(b.x + 0.5 - o.half.w, 0.2, b.y + 0.5 - o.half.h);
      m.rotation.y = -b.face;
      mat.color.set(b.gaze ? "#ffd27a" : "#f3efe0");
      mat.opacity = b.gaze ? 0.3 + 0.1 * Math.sin(o.t * Math.PI * 2) : 0.08 + 0.18 * (b.eye ?? 0);
    });
    for (let i = look.length; i < this.eyes.length; i++) this.eyes[i]!.visible = false;
  }

  /** The open walk's full meter: its offspring's bodies, all made at the start (`herdOf`) and reused, so none is built mid-walk. */
  private herd: Body[] = [];
  private herdLast = 0;
  /** Each one's meal of a loose light (engine/meal.ts), on the ground round it: a faint whole ring and, over it, what is left. */
  private meals = new Map<number, { g: THREE.Group; left: THREE.Mesh; at: number }>();
  /** The open walk's easter egg: the fight's two bodies, each made at its own size the first time it shows. */
  private egg = new Map<number, Body>();
  private eggLast = 0;
  private eggDied = new Map<number, number>();

  /** The egg's fight (server/roadwalk-fight.ts): its bodies, drawn as the herd's are; a dead one sinks and goes. */
  stepEggBodies(list: readonly { slot: number; x: number; y: number; face: number; size: number; dead?: true; frozen?: true }[], o: { half: { w: number; h: number }; t: number; time: number; tick: number }) {
    const dt = Math.min(0.1, Math.max(0, o.time - this.eggLast));
    this.eggLast = o.time;
    for (const [slot, b] of this.egg) if (!list.some((f) => f.slot === slot)) (b.root.visible = false), (b.seen = -1);
    for (const f of list) {
      let b = this.egg.get(f.slot);
      if (!b) (b = this.makeIt(f.size)), this.egg.set(f.slot, b);
      this.moveBody(b, { ...f, after: null } as unknown as NonNullable<Wayside["it"]>, { w: { it: f } as unknown as Wayside, ...o }, f.frozen ? 0 : dt);
      // Dead: it sinks as its light tears out of it, over run 4's death beat.
      if (f.dead && !this.eggDied.has(f.slot)) this.eggDied.set(f.slot, o.time);
      const died = this.eggDied.get(f.slot);
      if (f.dead && died !== undefined) b.root.scale.set(1, Math.max(0.05, 1 - (o.time - died) * 0.3), 1);
    }
  }
  private stepHerd(list: readonly { slot: number; x: number; y: number; face: number; size: number; eating?: true; meal?: number }[], of: number, o: { half: { w: number; h: number }; t: number; time: number; tick: number }) {
    const dt = Math.min(0.1, Math.max(0, o.time - this.herdLast));
    this.herdLast = o.time;
    const size = list[0]?.size ?? 5;
    while (this.herd.length < of) {
      const b = this.makeIt(size);
      b.root.visible = false;
      this.herd.push(b);
    }
    this.herd.forEach((b, i) => {
      const f = list.find((h) => h.slot === i);
      const m = this.meals.get(i);
      if (m) m.g.visible = f?.meal !== undefined;
      if (!f) return void ((b.root.visible = false), (b.seen = -1));
      this.moveBody(b, { ...f, after: null } as NonNullable<Wayside["it"]>, { w: { it: f } as unknown as Wayside, ...o }, dt);
      if (f.meal !== undefined) this.stepMeal(i, f.size, f.meal, b.root.position);
    });
  }

  private stepMeal(slot: number, size: number, left: number, at: THREE.Vector3) {
    const r0 = size * 0.62, r1 = size * 0.62 + 0.35;
    let m = this.meals.get(slot);
    if (!m) {
      const g = new THREE.Group();
      const mat = (o: number) => new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
      const whole = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), mat(0.18));
      const part = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), mat(0.85));
      for (const q of [whole, part]) (q.rotation.x = -Math.PI / 2), (q.renderOrder = 9);
      part.position.y = 0.01;
      g.add(whole, part);
      this.all.add(g);
      m = { g, left: part, at: -1 };
      this.meals.set(slot, m);
    }
    if (Math.abs(m.at - left) >= 0.01) {
      m.left.geometry.dispose();
      // From the top (its far side on the page), running down the other way round as the meal goes.
      m.left.geometry = new THREE.RingGeometry(r0, r1, 64, 1, Math.PI / 2, Math.max(0.001, left) * 2 * Math.PI);
      m.at = left;
    }
    m.g.visible = true;
    m.g.position.set(at.x, 0.12, at.z);
  }

  private makeIt(size: number): Body {
    const root = new THREE.Group();
    // Until the model is in: a dark, low body with one pale eye on its front edge.
    const body = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9, 1.1, size * 0.9), new THREE.MeshStandardMaterial({ color: "#14121a", roughness: 0.9 }));
    body.position.y = 0.9;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshStandardMaterial({ color: "#e8e4d8", emissive: "#a8a490", emissiveIntensity: 0.6 }));
    eye.position.set(0, 1.4, size * 0.45);
    root.add(body, eye);
    // Where to strike (run 4's ring, Ladi 2 Dec: "show the circle"): flat on its back, faint in reach, pulsing when a tap strikes.
    const ring = new THREE.Mesh(new THREE.RingGeometry(size * 0.16, size * 0.22, 40), new THREE.MeshBasicMaterial({ color: "#5fe3ff", transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, size * 0.36 + 0.3, -size * 0.2);
    ring.renderOrder = 10;
    root.add(ring);
    root.userData.ring = ring;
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
  stepPools(pools: readonly { x: number; y: number; r: number }[], half: { w: number; h: number }, it?: { it: NonNullable<Wayside["it"]>; t: number; time: number; tick: number }, herd?: { list: readonly { slot: number; x: number; y: number; face: number; size: number; eating?: true }[]; of: number; t: number; time: number; tick: number }) {
    const u = this.mat.uniforms;
    u.uHalf!.value = -99;
    u.uZoneMode!.value = 0;
    this.lights.forEach((l, i) => {
      const p = pools[i];
      if (p) l.set(p.x + 0.5 - half.w, p.y + 0.5 - half.h, p.r);
      else l.set(0, 0, -1);
    });
    // The open walk's yard: an offspring on the dark board, drawn as run 6's.
    if (it) this.stepIt({ w: { it: it.it } as Wayside, half, t: it.t, time: it.time, tick: it.tick });
    else if (this.it) this.it.root.visible = false;
    if (herd) this.stepHerd(herd.list, herd.of, { half, t: herd.t, time: herd.time, tick: herd.tick });
    else for (const b of this.herd) (b.root.visible = false), (b.seen = -1);
    if (this.cone) this.cone.mesh.visible = this.cone.lens.visible = false;
    if (this.tear) this.tear.visible = false;
  }

  dispose() {
    this.all.removeFromParent();
    this.all.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
    this.mat.dispose();
  }
}
