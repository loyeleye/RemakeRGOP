// Power-up effects worn by a lamplighter in the 3D view: Solar's star-power aura, Static chain's
// crackle, Double's twin motes, Inertia's slow orbit and Mud's drips. Drawn in code, no art assets.
import * as THREE from "three";
import { POWER_COLORS } from "../engine/powerups.js";

const HSV = /* glsl */ `
vec3 hsv(float h, float s, float v) {
  vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return v * mix(vec3(1.0), k, s);
}`;

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }`;

/** Solar: a silver-white flame aura licking upward (Ultra Instinct), its edge cycling through the rainbow (star power). */
const AURA_FS = /* glsl */ `
uniform float uTime, uOn;
varying vec2 vUv;
${HSV}
${NOISE}
void main() {
  vec2 c = vUv - vec2(0.5, 0.4);
  c.x *= 1.5;
  float n = fbm(vec2(vUv.x * 5.0, vUv.y * 3.2 - uTime * 2.6));
  float r = length(vec2(c.x, c.y * 0.6));
  float edge = 0.3 + n * (0.18 + vUv.y * 0.35);
  float shell = smoothstep(edge, edge - 0.07, r) - 0.9 * smoothstep(edge - 0.07, edge - 0.2, r);
  float tongues = smoothstep(0.55, 0.9, n) * smoothstep(0.2, 0.85, vUv.y) * smoothstep(edge + 0.22, edge - 0.04, r);
  float a = (shell + tongues * 0.9) * smoothstep(0.0, 0.1, vUv.y) * uOn;
  vec3 silver = vec3(0.85, 0.92, 1.0);
  vec3 rainbow = hsv(fract(uTime * 0.4 + vUv.y * 0.7 + n * 0.3), 0.65, 1.0);
  vec3 col = mix(silver, rainbow, 0.65 + 0.25 * sin(uTime * 3.0));
  gl_FragColor = vec4(col * a * 0.75, a);
}`;

const UV_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Star sparkles. uMode 0: rise around the body. 1: orbit the waist. 2: drip from the hem. */
const SPARK_VS = /* glsl */ `
attribute float aSeed;
uniform float uTime, uMode, uSize, uH, uR, uPx;
varying float vA, vSeed;
void main() {
  float s = aSeed;
  float sp = 0.6 + fract(s * 7.13) * 0.8;
  vec3 p;
  if (uMode < 0.5) {
    float t = fract(uTime * 0.45 * sp + s);
    float a = s * 18.85 + uTime * 0.8 * sp;
    float r = uR * (0.5 + 0.5 * fract(s * 3.7));
    p = vec3(cos(a) * r, t * uH, sin(a) * r);
    vA = sin(t * 3.1416) * (0.5 + 0.5 * sin(uTime * 12.0 * sp + s * 40.0));
  } else if (uMode < 1.5) {
    float a = s * 6.283 + uTime * 1.6 * sp * (fract(s * 9.1) > 0.5 ? 1.0 : -1.0);
    p = vec3(cos(a) * uR, uH * (0.3 + 0.45 * fract(s * 5.3)) + sin(uTime * 3.0 + s * 9.0) * 0.08, sin(a) * uR);
    vA = 0.6 + 0.4 * sin(uTime * 6.0 + s * 20.0);
  } else {
    float t = fract(uTime * 0.8 * sp + s);
    float a = s * 31.4;
    float r = uR * (0.45 + 0.55 * fract(s * 2.9));
    p = vec3(cos(a) * r, uH * (0.42 - t * 0.42), sin(a) * r);
    vA = 1.0 - t;
  }
  vSeed = s;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.6 + 0.8 * fract(s * 11.0)) * uPx / -mv.z;
}`;

const SPARK_FS = /* glsl */ `
uniform float uTime, uRainbow, uStar;
uniform vec3 uColor;
varying float vA, vSeed;
${HSV}
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  float core = exp(-d * d * 60.0);
  float rays = exp(-abs(q.x) * 38.0) * exp(-abs(q.y) * 5.0) + exp(-abs(q.y) * 38.0) * exp(-abs(q.x) * 5.0);
  float a = (core + rays * uStar) * vA;
  vec3 col = uRainbow > 0.5 ? hsv(fract(vSeed * 3.0 + uTime * 0.5), 0.5, 1.0) : uColor;
  gl_FragColor = vec4(col * a * 1.6, a);
}`;

function sparks(count: number, mode: number, opts: { size: number; h: number; r: number; color?: string; rainbow?: boolean; star?: number }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) seeds[i] = (i + Math.random()) / count;
  g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  const m = new THREE.ShaderMaterial({
    vertexShader: SPARK_VS,
    fragmentShader: SPARK_FS,
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: mode },
      uSize: { value: opts.size },
      uH: { value: opts.h },
      uR: { value: opts.r },
      uColor: { value: new THREE.Color(opts.color ?? "#ffffff") },
      uRainbow: { value: opts.rainbow ? 1 : 0 },
      uStar: { value: opts.star ?? 0.8 },
      uPx: { value: 400 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.visible = false;
  return pts;
}

/**
 * Tailwind's wind: thin streaks that sweep back past the runner along the way they're heading, and swirl up
 * round them when they stand still. Each streak is a quad stretched along its path and turned to face the camera.
 */
const STREAK_VS = `
attribute float aSeed;
attribute vec2 aCorner;
uniform float uTime, uMove;
varying float vA;
vec3 path(float ph, float seed, out vec3 dir) {
  float side = seed < 0.5 ? -1.0 : 1.0;
  float r = 0.38 + 0.22 * fract(seed * 7.3);
  float h = 0.15 + 1.5 * fract(seed * 13.7);
  // Moving: from just ahead of the chest to well behind, bowing out to the side a little.
  vec3 pm = vec3(side * r * (0.8 + 0.4 * sin(ph * 3.1416)), h, mix(0.7, -1.5, ph));
  vec3 dm = vec3(side * r * 0.4 * cos(ph * 3.1416) * 3.1416, 0.0, -2.2);
  // Still: a rising swirl round the body.
  float a = seed * 6.2832 + ph * 4.0 + uTime * 0.6;
  float rs = 0.45 + 0.15 * fract(seed * 5.1);
  vec3 ps = vec3(cos(a) * rs, h * 0.7 + ph * 0.6, sin(a) * rs);
  vec3 ds = vec3(-sin(a) * rs * 4.0, 0.6, cos(a) * rs * 4.0);
  dir = normalize(mix(ds, dm, uMove));
  return mix(ps, pm, uMove);
}
void main() {
  float ph = fract(uTime * mix(0.9, 1.7, uMove) + aSeed * 5.0);
  vec3 dir;
  vec3 p = path(ph, aSeed, dir);
  float len = mix(0.35, 0.7, uMove);
  p -= dir * len * (1.0 - aCorner.x);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 dv = normalize((modelViewMatrix * vec4(dir, 0.0)).xyz);
  vec3 sideV = normalize(cross(dv, vec3(0.0, 0.0, 1.0)));
  mv.xyz += sideV * aCorner.y * 0.03 * (0.4 + 0.6 * aCorner.x);
  vA = sin(ph * 3.1416) * aCorner.x;
  gl_Position = projectionMatrix * mv;
}`;
const STREAK_FS = `
uniform vec3 uColor;
uniform float uOn;
varying float vA;
void main() {
  float a = vA * uOn;
  gl_FragColor = vec4(uColor * a * 1.8, a);
}`;

function windStreaks(count: number, color: string) {
  const pos = new Float32Array(count * 4 * 3);
  const seed = new Float32Array(count * 4);
  const corner = new Float32Array(count * 4 * 2);
  const idx: number[] = [];
  for (let i = 0; i < count; i++) {
    const sd = (i + 0.5) / count;
    [[0, -1], [0, 1], [1, -1], [1, 1]].forEach(([x, y], k) => {
      seed[i * 4 + k] = sd;
      corner.set([x!, y!], (i * 4 + k) * 2);
    });
    const o = i * 4;
    idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  g.setAttribute("aCorner", new THREE.BufferAttribute(corner, 2));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    vertexShader: STREAK_VS,
    fragmentShader: STREAK_FS,
    uniforms: { uTime: { value: 0 }, uMove: { value: 0 }, uOn: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export interface WornState {
  solar?: number;
  chain?: number;
  double?: number;
  inertia?: number;
  mud?: number;
  reach?: number;
  /** Tailwind ticks left. */
  speed?: number;
}

/** The effects one lamplighter can wear; add `group` to the player's root and call update each frame. */
export class WornFx {
  readonly group = new THREE.Group();
  /** 0 to 1 blends for the body shader. */
  solar = 0;
  mud = 0;
  private aura: THREE.Mesh;
  private solarSparks = sparks(46, 0, { size: 0.2, h: 2.3, r: 0.6, rainbow: true, star: 1 });
  private doubleMotes = sparks(10, 1, { size: 0.22, h: 1.8, r: 0.5, color: POWER_COLORS.double });
  private inertiaMotes = sparks(16, 1, { size: 0.14, h: 1.2, r: 0.75, color: POWER_COLORS.inertia, star: 0.3 });
  private chainSparks = sparks(14, 1, { size: 0.18, h: 1.7, r: 0.42, color: POWER_COLORS.chain, star: 1 });
  /** Moonbeam: a wide, low ring of motes, as far out as the staff now reaches. */
  private reachMotes = sparks(20, 1, { size: 0.16, h: 0.7, r: 1.15, color: POWER_COLORS.reach, star: 0.6 });
  /** Tailwind: wind streaks (turned to the way the runner is heading) and pale dust kicked up at the feet. */
  private wind = windStreaks(14, POWER_COLORS.speed);
  private windOn = 0;
  private windMove = 0;
  private heading = 0;
  private lastPos = new THREE.Vector3(NaN, 0, 0);
  private dust = sparks(16, 0, { size: 0.16, h: 0.35, r: 0.4, color: "#e8efe6", star: 0 });
  private mudDrips = sparks(14, 2, { size: 0.11, h: 1.8, r: 0.38, color: "#6e4a22", star: 0 });
  private bolts: THREE.LineSegments;
  private boltAt = 0;
  private light = new THREE.PointLight("#fff4d0", 0, 4, 1.6);

  constructor() {
    this.aura = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 2.4),
      new THREE.ShaderMaterial({
        vertexShader: UV_VS,
        fragmentShader: AURA_FS,
        uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.aura.position.y = 1.2;
    this.aura.visible = false;
    this.aura.renderOrder = 5;
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 7 * 2 * 3), 3));
    this.bolts = new THREE.LineSegments(
      bg,
      new THREE.LineBasicMaterial({ color: new THREE.Color(POWER_COLORS.chain).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.bolts.frustumCulled = false;
    this.bolts.visible = false;
    this.light.position.y = 1.1;
    this.group.add(this.aura, this.solarSparks, this.doubleMotes, this.inertiaMotes, this.reachMotes, this.mudDrips, this.chainSparks, this.bolts, this.light, this.wind, this.dust);
  }

  /** px: pixels per world unit at distance 1 (half the drawing height times the projection's y scale). */
  update(s: WornState, time: number, dt: number, camQuat: THREE.Quaternion, px: number) {
    const k = 1 - Math.exp(-6 * dt);
    this.solar += ((s.solar ? 1 : 0) - this.solar) * k;
    this.mud += ((s.mud ? 1 : 0) - this.mud) * k;

    const au = (this.aura.material as THREE.ShaderMaterial).uniforms;
    au.uTime!.value = time;
    au.uOn!.value = this.solar * (0.6 + 0.12 * Math.sin(time * 9));
    this.aura.visible = this.solar > 0.02;
    this.aura.quaternion.copy(camQuat);
    this.light.intensity = this.solar * (3 + Math.sin(time * 7) * 0.8);
    this.light.color.setHSL((time * 0.4) % 1, 0.4, 0.75);

    for (const [pts, on] of [
      [this.solarSparks, this.solar > 0.05],
      [this.doubleMotes, !!s.double],
      [this.inertiaMotes, !!s.inertia],
      [this.mudDrips, this.mud > 0.3],
      [this.reachMotes, !!s.reach],
      [this.chainSparks, !!s.chain],
    ] as const) {
      pts.visible = on;
      if (on) {
        const u = (pts.material as THREE.ShaderMaterial).uniforms;
        u.uTime!.value = time;
        u.uPx!.value = px;
      }
    }

    // Tailwind: work out which way the runner is going from how far the group moved since last frame.
    const here = this.group.getWorldPosition(new THREE.Vector3());
    const dx = here.x - this.lastPos.x, dz = here.z - this.lastPos.z;
    const moved = Number.isFinite(dx) && dt > 0 ? Math.hypot(dx, dz) / dt : 0;
    this.lastPos.copy(here);
    if (moved > 0.4) {
      const want = Math.atan2(dx, dz);
      let d = want - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * Math.min(1, 10 * dt);
    }
    this.windOn += ((s.speed ? 1 : 0) - this.windOn) * k;
    this.windMove += ((moved > 0.4 ? 1 : 0) - this.windMove) * (1 - Math.exp(-5 * dt));
    this.wind.visible = this.windOn > 0.02;
    this.wind.rotation.y = this.heading;
    const wu = (this.wind.material as THREE.ShaderMaterial).uniforms;
    wu.uTime!.value = time;
    wu.uMove!.value = this.windMove;
    wu.uOn!.value = this.windOn;
    this.dust.visible = !!s.speed && this.windMove > 0.3;
    if (this.dust.visible) {
      const du = (this.dust.material as THREE.ShaderMaterial).uniforms;
      du.uTime!.value = time;
      du.uPx!.value = px;
    }

    // Static chain: three jagged bolts around the body, redrawn every 70 ms.
    this.bolts.visible = !!s.chain;
    if (s.chain && time - this.boltAt > 0.07) {
      this.boltAt = time;
      const pos = this.bolts.geometry.getAttribute("position") as THREE.BufferAttribute;
      let i = 0;
      for (let b = 0; b < 3; b++) {
        const a0 = Math.random() * Math.PI * 2;
        let prev = new THREE.Vector3(Math.cos(a0) * 0.45, 0.2 + Math.random() * 0.4, Math.sin(a0) * 0.45);
        for (let j = 0; j < 7; j++) {
          const a = a0 + (j + 1) * 0.35 + (Math.random() - 0.5) * 0.4;
          const r = 0.4 + Math.random() * 0.15;
          const next = new THREE.Vector3(Math.cos(a) * r, prev.y + 0.12 + (Math.random() - 0.3) * 0.15, Math.sin(a) * r);
          pos.setXYZ(i++, prev.x, prev.y, prev.z);
          pos.setXYZ(i++, next.x, next.y, next.z);
          prev = next;
        }
      }
      pos.needsUpdate = true;
      (this.bolts.material as THREE.LineBasicMaterial).opacity = 0.6 + Math.random() * 0.4;
    }
  }
}

/** Body shader pieces for Solar's shimmer and Mud's stain (spliced into the lamplighter material). */
export const WORN_FRAG_COMMON = `uniform float uSolar, uMud, uTime;\nvarying float vH;\n${HSV}`;
export const WORN_FRAG_COLOR = `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.17, 0.07), uMud * 0.9 * (1.0 - smoothstep(0.3, 0.62, vH)));`;
export const WORN_FRAG_EMISSIVE = `totalEmissiveRadiance += uSolar * hsv(fract(uTime * 0.6 + vH * 1.2), 0.45, 1.0) * (0.45 + 0.2 * sin(uTime * 17.0 + vH * 30.0));`;
