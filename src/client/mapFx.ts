// Power-up effects on the map, in 3D (they used to be drawn flat on the 2D overlay):
//  - Flare: while it warms up, a pulsing ember glow on the ground in the guild's colour with sparks
//    drifting up and a ring filling as it nears; then a ring of fire with flames round its rim.
//  - Freeze: an icy shockwave rolling out with snow bursting from it; frozen orbs sit in a shell of
//    ice crystals that flickers as they thaw.
//  - Solar charged orbs: a turning gold ring with sparks orbiting the orb.
//  - Static chain: crackling lightning from each wisp to the one it follows; sparks round drifters.
//  - Tide: ripples spreading round rival orbs it slows on water.
//  - Inertia: a pink streak behind a coasting orb.
// Code-drawn: meshes, shaders and sprites, no art files. Positions come from the world (tile to
// world, and each wisp's drawn position).

import * as THREE from "three";
import type { PowerSnapshot } from "../engine/powerups.js";
import { POWER_COLORS } from "../engine/powerups.js";
import { dotTexture, flameTexture } from "./bonfireFx.js";

export const MAP_FX = {
  /** Flare: flames round the rim when it burns. */
  flareFlames: 26,
  /** Freeze shockwave: how long it rolls out (s). */
  freezeSec: 0.7,
  ice: "#cfefff",
  /** Ticks left when a frozen or solar orb starts to flicker. */
  flickerAt: 5,
};

type V = { x: number; z: number };

function additive(color: string | THREE.Color, opacity = 1, map: THREE.Texture | null = dotTexture()) {
  return new THREE.SpriteMaterial({ map, color: new THREE.Color(color), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
}

function hexTint(col: string, k: number) {
  return new THREE.Color(col).multiplyScalar(k);
}

// ---------------------------------------------------------------- flare

/** How a lit Flare looks: the rune ward (Ladi's pick). The others stay reachable with ?flare=haze|lanterns. */
export type FlareLook = "haze" | "lanterns" | "ward";
const FLARE_LOOKS: FlareLook[] = ["haze", "lanterns", "ward"];
export const flareLook: FlareLook = (() => {
  try {
    const q = new URLSearchParams(location.search).get("flare") as FlareLook | null;
    return q && FLARE_LOOKS.includes(q) ? q : "ward";
  } catch {
    return "ward";
  }
})();

const FLAT_VERT = `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NOISE = `
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { s += a * n(p); p *= 2.1; a *= 0.5; } return s; }`;

/**
 * A Flare only stops rival orbs: walking through it is harmless, so it should look like a ward,
 * not a fire. Warming up it's a soft glow with a ring that fills; lit, it's a glowing ring in the
 * guild's colour with one of three insides (see FlareLook).
 */
class FlareFx {
  root = new THREE.Group();
  private glow: THREE.Mesh;
  private fill: THREE.Mesh;
  private rim: THREE.Mesh;
  private mist: THREE.Mesh;
  private runes: THREE.Mesh | null = null;
  private flames: THREE.Sprite[] = [];
  private lanterns: THREE.Sprite[] = [];
  private sparks: { s: THREE.Sprite; born: number; life: number; a: number; d: number }[] = [];
  private light: THREE.PointLight;

  constructor(private r: number, private col: string, private look: FlareLook = flareLook) {
    const g = document.createElement("canvas");
    g.width = g.height = 64;
    const c = g.getContext("2d")!;
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,0.9)");
    gr.addColorStop(0.7, "rgba(255,255,255,0.35)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    this.glow = new THREE.Mesh(
      new THREE.CircleGeometry(r + 0.6, 48),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), color: hexTint(col, 1.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.y = 0.03;
    this.root.add(this.glow);
    // The warm-up ring: fills round as it nears lighting.
    this.fill = new THREE.Mesh(
      new THREE.RingGeometry(r + 0.35, r + 0.5, 64, 1, 0, 0.001),
      new THREE.MeshBasicMaterial({ color: hexTint(col, 2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.fill.rotation.x = -Math.PI / 2;
    this.fill.position.y = 0.05;
    this.root.add(this.fill);

    const R = r + 0.5;
    // The rim: a soft glowing band in the guild's colour, brightest on its line.
    this.rim = new THREE.Mesh(
      new THREE.RingGeometry(R - 0.35, R + 0.35, 96),
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(col) }, uStrength: { value: 1 } },
        vertexShader: FLAT_VERT,
        fragmentShader: `uniform float uTime; uniform vec3 uCol; uniform float uStrength; varying vec2 vP;
          void main() {
            float d = abs(length(vP) - ${R.toFixed(2)}) / 0.35;
            float core = exp(-d * d * 18.0), halo = exp(-d * d * 3.0);
            float a = (core * 0.95 + halo * 0.35) * (0.85 + 0.15 * sin(uTime * 2.2)) * uStrength;
            gl_FragColor = vec4(mix(uCol * 1.6, vec3(1.0), core * 0.35), a);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.rim.rotation.x = -Math.PI / 2;
    this.rim.position.y = 0.08;
    this.rim.renderOrder = 22;
    this.root.add(this.rim);

    // Inside: a drifting misty haze. White for "haze" and "ward", tinted for "lanterns".
    const mistCol = look === "lanterns" ? new THREE.Color(col).lerp(new THREE.Color("#ffffff"), 0.5) : new THREE.Color("#ffffff");
    const mistA = look === "haze" ? 0.5 : look === "lanterns" ? 0.42 : 0.18;
    this.mist = new THREE.Mesh(
      new THREE.CircleGeometry(R, 64),
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uCol: { value: mistCol }, uStrength: { value: 1 } },
        vertexShader: FLAT_VERT,
        fragmentShader: `uniform float uTime; uniform vec3 uCol; uniform float uStrength; varying vec2 vP; ${NOISE}
          void main() {
            float d = length(vP) / ${R.toFixed(2)};
            vec2 q = vP * 0.9;
            float f = fbm(q + vec2(uTime * 0.12, uTime * 0.07)) * 0.6 + fbm(q * 1.8 - vec2(uTime * 0.09, -uTime * 0.15)) * 0.4;
            float a = ${mistA.toFixed(2)} * smoothstep(0.3, 0.75, f) * smoothstep(1.0, 0.7, d) * uStrength;
            gl_FragColor = vec4(uCol, a);
          }`,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mist.rotation.x = -Math.PI / 2;
    this.mist.position.y = 0.1;
    this.mist.renderOrder = 21;
    this.root.add(this.mist);

    if (look === "ward") {
      // A turning circle of rune marks inside the rim, like a ward drawn on the ground.
      this.runes = new THREE.Mesh(
        new THREE.RingGeometry(R - 0.75, R - 0.45, 96),
        new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(col) }, uStrength: { value: 1 } },
          vertexShader: FLAT_VERT,
          fragmentShader: `uniform float uTime; uniform vec3 uCol; uniform float uStrength; varying vec2 vP;
            void main() {
              float ang = atan(vP.y, vP.x) + uTime * 0.25;
              float seg = fract(ang / 6.2831853 * 18.0);
              float mark = step(0.18, seg) * step(seg, 0.62) * (0.6 + 0.4 * step(0.36, seg) * step(seg, 0.44));
              float rr = (length(vP) - ${(R - 0.75).toFixed(2)}) / 0.3;
              float band = smoothstep(0.0, 0.2, rr) * smoothstep(1.0, 0.8, rr);
              gl_FragColor = vec4(mix(uCol * 1.5, vec3(1.0), 0.3), mark * band * 0.85 * uStrength);
            }`,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      this.runes.rotation.x = -Math.PI / 2;
      this.runes.position.y = 0.09;
      this.runes.renderOrder = 22;
      this.root.add(this.runes);
    }

    if (look === "haze") {
      // Soft white flames, low and see-through, drifting over the haze.
      const fm = additive("#ffffff", 0.35, flameTexture());
      for (let i = 0; i < MAP_FX.flareFlames; i++) {
        const s = new THREE.Sprite(fm.clone());
        s.material.color = new THREE.Color("#fffaf0");
        s.center.set(0.5, 0);
        this.flames.push(s);
        this.root.add(s);
      }
    }
    if (look === "lanterns") {
      // Little lights in the guild's colour floating round the rim.
      for (let i = 0; i < 8; i++) {
        const s = new THREE.Sprite(additive(hexTint(col, 1.6), 0.95));
        this.lanterns.push(s);
        this.root.add(s);
      }
    }
    // Motes drifting up: white and slow when lit, the guild's colour while warming.
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(additive(i % 2 ? "#ffffff" : col, 0));
      this.root.add(s);
      this.sparks.push({ s, born: -Math.random() * 2, life: 1 + Math.random(), a: 0, d: 0 });
    }
    this.light = new THREE.PointLight(col, 1.5, (r + 1) * 3, 2);
    this.light.position.y = 1;
    this.root.add(this.light);
  }

  update(time: number, dt: number, lit: number, left: number, warm: number) {
    const burning = lit <= 0;
    const m = this.glow.material as THREE.MeshBasicMaterial;
    m.opacity = 0.2 + 0.12 * Math.sin(time * 6);
    this.glow.visible = !burning;
    this.fill.visible = !burning;
    if (!burning) {
      const k = Math.max(0.001, 1 - lit / Math.max(1, warm));
      this.fill.geometry.dispose();
      this.fill.geometry = new THREE.RingGeometry(this.r + 0.35, this.r + 0.5, 64, 1, Math.PI / 2, -k * Math.PI * 2);
    }
    const fading = left <= MAP_FX.flickerAt && Math.floor(time * 6) % 2 === 1;
    for (const mesh of [this.rim, this.mist, this.runes]) {
      if (!mesh) continue;
      mesh.visible = burning;
      const u = (mesh.material as THREE.ShaderMaterial).uniforms;
      u.uTime!.value = time;
      u.uStrength!.value = fading ? 0.45 : 1;
    }
    this.flames.forEach((s, i) => {
      s.visible = burning;
      if (!burning) return;
      const a = i * 2.39996 + time * 0.12;
      const rr = Math.sqrt((i + 0.5) / this.flames.length) * this.r;
      const sway = 0.5 + 0.5 * Math.sin(time * (1.6 + (i % 3) * 0.4) + i * 1.7);
      s.position.set(Math.cos(a) * rr, 0.05, Math.sin(a) * rr);
      s.scale.set(0.4 + 0.1 * sway, 0.4 + 0.25 * sway, 1);
      s.material.opacity = (fading ? 0.12 : 0.28) * (0.5 + 0.5 * sway);
    });
    this.lanterns.forEach((s, i) => {
      s.visible = burning;
      if (!burning) return;
      const a = (i / this.lanterns.length) * Math.PI * 2 + time * 0.35;
      s.position.set(Math.cos(a) * (this.r + 0.5), 0.55 + 0.12 * Math.sin(time * 2 + i * 1.3), Math.sin(a) * (this.r + 0.5));
      s.scale.setScalar(0.6 + 0.08 * Math.sin(time * 3 + i));
      s.material.opacity = fading ? 0.4 : 0.95;
    });
    for (const p of this.sparks) {
      let age = time - p.born;
      if (age > p.life || age < 0) {
        p.born = time;
        p.life = burning ? 1.6 + Math.random() * 1.2 : 1.2 + Math.random();
        p.a = Math.random() * Math.PI * 2;
        p.d = Math.sqrt(Math.random()) * (this.r + 0.4);
        age = 0;
      }
      const k = age / p.life;
      p.s.position.set(Math.cos(p.a) * p.d, 0.1 + k * (burning ? 1.2 : 0.9), Math.sin(p.a) * p.d);
      p.s.scale.setScalar(0.1 * (1 - k) + 0.03);
      p.s.material.opacity = (burning ? 0.6 : 0.5) * Math.sin(Math.PI * k);
    }
    this.light.intensity = burning ? 1.6 + Math.sin(time * 2) * 0.3 : 1.5 + Math.sin(time * 5) * 0.6;
    void dt;
  }

  dispose() {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }
}

// ---------------------------------------------------------------- the effects

interface Burst {
  obj: THREE.Object3D;
  born: number;
  sec: number;
  step: (k: number) => void;
}

const WAVE_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const WAVE_FS = /* glsl */ `
uniform float uTime, uOn;
uniform vec3 uDeep, uFoam;
varying vec2 vUv;
void main() {
  // u across the front, v from the trough (0) up over the lip (1).
  float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  float streak = 0.5 + 0.5 * sin(vUv.x * 40.0 + uTime * 3.0 + sin(vUv.y * 9.0 - uTime * 4.0) * 2.0);
  float foam = smoothstep(0.62, 0.95, vUv.y + streak * 0.12);
  vec3 col = mix(uDeep, uFoam, foam);
  float a = (0.35 + 0.5 * vUv.y + 0.3 * foam) * edge * uOn;
  gl_FragColor = vec4(col, a);
}`;

const WAKE_FS = /* glsl */ `
uniform float uTime, uOn;
uniform vec3 uDeep, uFoam;
varying vec2 vUv;
void main() {
  // f: 1 at the front of the wave, 0 at the far end of its wake.
  float f = 1.0 - vUv.y;
  float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
  float ripple = 0.5 + 0.5 * sin(vUv.y * 30.0 + uTime * 6.0 + sin(vUv.x * 12.0) * 1.5);
  float foam = smoothstep(0.82, 0.97, f + ripple * 0.05) * (1.0 - smoothstep(0.985, 1.0, f));
  vec3 col = mix(uDeep, uFoam, foam);
  float a = (pow(f, 1.5) * (0.55 + 0.3 * ripple) + foam) * edge * uOn;
  gl_FragColor = vec4(col, a);
}`;

/** A curling wave crest, 3 tiles across (x), rising and curling forward (+z). */
function crestGeometry() {
  const across = 16, up = 12, W = 3.1;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= up; j++) {
    const v = j / up;
    // The profile: a slope up the back, then the lip curling over to the front.
    const a = v * Math.PI * 0.85;
    const z = -1.0 + Math.sin(a) * 1.0 + v * 0.6;
    const y = (1 - Math.cos(a)) * 0.8;
    for (let i = 0; i <= across; i++) {
      const u = i / across;
      // The middle runs a little ahead of the ends.
      pos.push((u - 0.5) * W, y, z + Math.sin(u * Math.PI) * 0.18);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i, b = a + 1, c = a + across + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

interface WaveRig {
  root: THREE.Group;
  crest: THREE.Mesh;
  spray: THREE.Sprite[];
  wake: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  gone: number | null;
  target: THREE.Vector3;
}

export class MapFx {
  private flares = new Map<string, FlareFx>();
  private bursts: Burst[] = [];
  private seenPulses = new Set<string>();
  private ice = new Map<number, THREE.Group>();
  private solar = new Map<number, THREE.Group>();
  private bolts = new Map<string, THREE.Mesh>();
  private boltAt = 0;
  private drift = new Map<number, THREE.Group>();
  private ripples = new Map<number, { g: THREE.Group; rings: THREE.Mesh[] }>();
  private streaks = new Map<number, THREE.Mesh>();
  private waves = new Map<number, WaveRig>();

  constructor(private scene: THREE.Object3D, private guildColors: readonly string[]) {}

  /**
   * One frame. `tile` turns a tile (its corner) into world x/z at its centre; `wisp` gives a
   * wisp's drawn world position (null if not drawn); `slowed` lists orbs Tide is slowing now;
   * `vel` gives a coasting orb's direction (tiles per tick).
   */
  update(
    time: number,
    dt: number,
    tick: number,
    pw: PowerSnapshot | undefined,
    tile: (x: number, y: number) => V,
    wisp: (id: number) => THREE.Vector3 | null,
    slowed: number[],
    vel: (id: number) => V | null,
    flareWarm: number,
  ) {
    // Flares.
    const seenF = new Set<string>();
    for (const f of pw?.flares ?? []) {
      const key = `${f.x},${f.y},${f.guild}`;
      seenF.add(key);
      let fx = this.flares.get(key);
      if (!fx) {
        fx = new FlareFx(f.r, this.guildColors[f.guild] ?? "#ffffff");
        const p = tile(f.x, f.y);
        fx.root.position.set(p.x, 0, p.z);
        this.scene.add(fx.root);
        this.flares.set(key, fx);
      }
      fx.update(time, dt, f.lit, f.left, flareWarm);
    }
    for (const [k, fx] of this.flares) if (!seenF.has(k)) (this.scene.remove(fx.root), fx.dispose(), this.flares.delete(k));

    // Freeze pulses: an icy shockwave and a burst of snow.
    for (const p of pw?.pulses ?? []) {
      const key = `${tick}:${p.x},${p.y}`;
      if (this.seenPulses.has(key)) continue;
      this.seenPulses.add(key);
      const c = tile(p.x, p.y);
      const wave = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1, 72),
        new THREE.MeshBasicMaterial({ color: hexTint(MAP_FX.ice, 1.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      );
      wave.rotation.x = -Math.PI / 2;
      wave.position.set(c.x, 0.06, c.z);
      this.scene.add(wave);
      this.bursts.push({
        obj: wave, born: time, sec: MAP_FX.freezeSec,
        step: (k) => {
          wave.scale.setScalar(0.2 + p.r * k);
          (wave.material as THREE.MeshBasicMaterial).opacity = 1 - k;
        },
      });
      const snow = new THREE.Group();
      snow.position.set(c.x, 0, c.z);
      const flakes: { s: THREE.Sprite; a: number; up: number }[] = [];
      for (let i = 0; i < 24; i++) {
        const s = new THREE.Sprite(additive(MAP_FX.ice, 1));
        snow.add(s);
        flakes.push({ s, a: (i / 24) * Math.PI * 2 + Math.random() * 0.3, up: 0.3 + Math.random() * 0.8 });
      }
      this.scene.add(snow);
      this.bursts.push({
        obj: snow, born: time, sec: MAP_FX.freezeSec * 1.4,
        step: (k) => {
          for (const f of flakes) {
            const d = p.r * Math.min(1, k * 1.3);
            f.s.position.set(Math.cos(f.a) * d, 0.2 + f.up * Math.sin(Math.PI * k), Math.sin(f.a) * d);
            f.s.scale.setScalar(0.18 * (1 - k) + 0.04);
            f.s.material.opacity = 1 - k;
          }
        },
      });
    }
    if (this.seenPulses.size > 60) this.seenPulses.clear();

    // Frozen orbs: an ice crystal shell.
    const frozen = new Map(pw?.frozen ?? []);
    for (const [id, left] of frozen) {
      const at = wisp(id);
      if (!at) continue;
      let g = this.ice.get(id);
      if (!g) {
        g = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: MAP_FX.ice, emissive: new THREE.Color("#7fc8ff"), emissiveIntensity: 0.9, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.7, depthWrite: false });
        const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 0), mat);
        g.add(shell);
        for (let i = 0; i < 6; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 5), mat);
          const a = (i / 6) * Math.PI * 2;
          spike.position.set(Math.cos(a) * 0.55, (i % 2 ? 0.12 : -0.1), Math.sin(a) * 0.38);
          spike.lookAt(new THREE.Vector3(Math.cos(a) * 2, spike.position.y * 3, Math.sin(a) * 2));
          spike.rotateX(Math.PI / 2);
          g.add(spike);
        }
        this.scene.add(g);
        this.ice.set(id, g);
      }
      g.position.copy(at);
      g.rotation.y = time * 0.4;
      g.visible = !(left <= MAP_FX.flickerAt && Math.floor(time * 6) % 2);
    }
    for (const [id, g] of this.ice) if (!frozen.has(id)) (this.scene.remove(g), this.ice.delete(id));

    // Solar charged orbs: a turning gold ring and orbiting sparks.
    const solar = new Map(pw?.solar ?? []);
    for (const [id, left] of solar) {
      const at = wisp(id);
      if (!at) continue;
      let g = this.solar.get(id);
      if (!g) {
        g = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 8, 48), new THREE.MeshBasicMaterial({ color: hexTint(POWER_COLORS.solar, 2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        ring.name = "ring";
        g.add(ring);
        const ring2 = ring.clone();
        ring2.name = "ring2";
        ring2.scale.setScalar(0.8);
        g.add(ring2);
        for (let i = 0; i < 8; i++) {
          const s = new THREE.Sprite(additive(POWER_COLORS.solar, 1));
          s.name = `spark${i}`;
          s.scale.setScalar(0.14);
          g.add(s);
        }
        this.scene.add(g);
        this.solar.set(id, g);
      }
      g.position.copy(at);
      g.getObjectByName("ring")!.rotation.set(time * 1.3, time * 0.7, 0);
      g.getObjectByName("ring2")!.rotation.set(-time * 0.9, 0, time * 1.1);
      for (let i = 0; i < 8; i++) {
        const s = g.getObjectByName(`spark${i}`)!;
        const a = time * 2 + (i / 8) * Math.PI * 2;
        s.position.set(Math.cos(a) * 0.55, Math.sin(a * 2 + i) * 0.15, Math.sin(a) * 0.55);
      }
      g.visible = !(left <= MAP_FX.flickerAt && Math.floor(time * 6) % 2);
    }
    for (const [id, g] of this.solar) if (!solar.has(id)) (this.scene.remove(g), this.solar.delete(id));

    // Static chain: lightning between linked wisps, redrawn jagged every 60 ms.
    const seenB = new Set<string>();
    const redraw = time - this.boltAt > 0.06;
    if (redraw) this.boltAt = time;
    for (const [id, lead] of pw?.chain ?? []) {
      const a = wisp(id), b = wisp(lead);
      if (!a || !b) continue;
      const key = `${id}>${lead}`;
      seenB.add(key);
      let line = this.bolts.get(key);
      if (!line) {
        line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: hexTint(POWER_COLORS.chain, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        this.scene.add(line);
        this.bolts.set(key, line);
      }
      if (redraw || !line.geometry.getAttribute("position")) {
        const n = 10;
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= n; i++) {
          const k = i / n;
          const p = a.clone().lerp(b, k);
          if (i > 0 && i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35));
          pts.push(p);
        }
        // A thin tube rather than a line, since WebGL draws lines one pixel wide.
        const path = new THREE.CurvePath<THREE.Vector3>();
        for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1]!, pts[i]!));
        line.geometry.dispose();
        line.geometry = new THREE.TubeGeometry(path, n * 2, 0.035, 5, false);
      }
    }
    for (const [k, l] of this.bolts) if (!seenB.has(k)) (this.scene.remove(l), l.geometry.dispose(), this.bolts.delete(k));
    const drifting = new Set(pw?.drift ?? []);
    for (const id of drifting) {
      const at = wisp(id);
      if (!at) continue;
      let g = this.drift.get(id);
      if (!g) {
        g = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const s = new THREE.Sprite(additive("#f2e6ff", 1));
          s.scale.setScalar(0.1);
          g.add(s);
        }
        this.scene.add(g);
        this.drift.set(id, g);
      }
      g.position.copy(at);
      g.children.forEach((s, i) => {
        const a = time * 7 + i * 1.6;
        s.position.set(Math.cos(a) * 0.45, Math.sin(a * 1.7) * 0.2, Math.sin(a) * 0.45);
      });
    }
    for (const [id, g] of this.drift) if (!drifting.has(id)) (this.scene.remove(g), this.drift.delete(id));

    // Tide: ripples spreading round orbs it slows on water.
    const slow = new Set(slowed);
    for (const id of slow) {
      const at = wisp(id);
      if (!at) continue;
      let r = this.ripples.get(id);
      if (!r) {
        const g = new THREE.Group();
        const rings: THREE.Mesh[] = [];
        for (let i = 0; i < 3; i++) {
          const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: hexTint(POWER_COLORS.tide, 1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
          m.rotation.x = -Math.PI / 2;
          g.add(m);
          rings.push(m);
        }
        this.scene.add(g);
        r = { g, rings };
        this.ripples.set(id, r);
      }
      r.g.position.set(at.x, 0.06, at.z);
      r.rings.forEach((m, i) => {
        const k = (time * 0.9 + i / 3) % 1;
        m.scale.setScalar(0.3 + k * 1.1);
        (m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
      });
    }
    for (const [id, r] of this.ripples) if (!slow.has(id)) (this.scene.remove(r.g), this.ripples.delete(id));

    // Waves: a curling crest rolling across the field, spray off its lip, a foam wake behind.
    const seenW = new Set<number>();
    for (const v of pw?.waves ?? []) {
      seenW.add(v.id);
      const at = tile(v.x, v.y), ahead = tile(v.x + v.dx, v.y + v.dy);
      let r = this.waves.get(v.id);
      if (!r) {
        const root = new THREE.Group();
        const crest = new THREE.Mesh(
          crestGeometry(),
          new THREE.ShaderMaterial({
            vertexShader: WAVE_VS,
            fragmentShader: WAVE_FS,
            uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uDeep: { value: new THREE.Color("#1d8fa0") }, uFoam: { value: new THREE.Color("#f4ffff") } },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        const wake = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 3),
          new THREE.ShaderMaterial({
            vertexShader: WAVE_VS,
            fragmentShader: WAKE_FS,
            uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uDeep: { value: new THREE.Color("#2ec4c7") }, uFoam: { value: new THREE.Color("#ffffff") } },
            transparent: true,
            depthWrite: false,
          }),
        );
        wake.rotation.x = -Math.PI / 2;
        wake.position.set(0, 0.05, -1.2);
        const spray = Array.from({ length: 10 }, () => new THREE.Sprite(additive("#eaffff", 0)));
        root.add(crest, wake, ...spray);
        // It rises from just behind where it was set off.
        root.position.set(at.x - (ahead.x - at.x) * 0.6, 0, at.z - (ahead.z - at.z) * 0.6);
        root.rotation.y = Math.atan2(ahead.x - at.x, ahead.z - at.z);
        this.scene.add(root);
        r = { root, crest, spray, wake, gone: null, target: new THREE.Vector3() };
        this.waves.set(v.id, r);
      }
      r.target.set(at.x, 0, at.z);
    }
    for (const [id, r] of this.waves) {
      if (!seenW.has(id)) r.gone ??= time;
      const k = 1 - Math.exp(-dt * 10);
      r.root.position.lerp(r.target, k);
      const fade = r.gone === null ? 1 : Math.max(0, 1 - (time - r.gone) / 0.6);
      const u = (r.crest.material as THREE.ShaderMaterial).uniforms;
      u.uTime!.value = time;
      u.uOn!.value = Math.min(1, (u.uOn!.value as number) + dt * 3) * fade;
      // Sinking as it ends.
      r.crest.scale.y = 0.4 + 0.6 * fade;
      r.wake.material.uniforms.uTime!.value = time;
      r.wake.material.uniforms.uOn!.value = u.uOn!.value;
      r.spray.forEach((s, i) => {
        const ph = (time * 1.3 + i / r!.spray.length) % 1;
        s.position.set(((i * 0.37) % 1 - 0.5) * 2.8, 0.95 + ph * 0.6, 0.35 + ph * 0.3);
        s.scale.setScalar(0.12 + 0.18 * (1 - ph));
        s.material.opacity = (1 - ph) * 0.8 * fade;
      });
      if (fade <= 0) (this.scene.remove(r.root), this.waves.delete(id));
    }

    // Inertia: a pink streak trailing a coasting orb.
    const coast = new Set(pw?.coast ?? []);
    for (const id of coast) {
      const at = wisp(id);
      const v = vel(id);
      if (!at || !v) continue;
      let m = this.streaks.get(id);
      if (!m) {
        m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.3), new THREE.MeshBasicMaterial({ color: hexTint(POWER_COLORS.inertia, 1.6), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        this.scene.add(m);
        this.streaks.set(id, m);
      }
      const len = Math.max(0.4, Math.hypot(v.x, v.z) * 1.2);
      m.scale.set(len, 1, 1);
      m.position.set(at.x - (v.x / (Math.hypot(v.x, v.z) || 1)) * len * 0.5, at.y, at.z - (v.z / (Math.hypot(v.x, v.z) || 1)) * len * 0.5);
      m.rotation.set(-Math.PI / 2, 0, -Math.atan2(v.z, v.x));
    }
    for (const [id, m] of this.streaks) if (!coast.has(id)) (this.scene.remove(m), this.streaks.delete(id));

    // Bursts (shockwaves, snow) run their course.
    for (const b of [...this.bursts]) {
      const k = (time - b.born) / b.sec;
      if (k >= 1) {
        this.scene.remove(b.obj);
        this.bursts.splice(this.bursts.indexOf(b), 1);
        continue;
      }
      b.step(k);
    }
  }
}
