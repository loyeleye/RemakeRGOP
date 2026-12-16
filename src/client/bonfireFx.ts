// The Bonfire match type's ring of fire, in 3D, with three looks:
//  - active: a ring of flame on the ground with flames licking up round its rim, embers rising
//    inside, a charge arc filling round the rim over the 3 s between scoring pulses, then the pulse
//    itself: a shockwave in the scoring guild's colour (pale gold when nobody scores) and "+N".
//  - next spot: a ghost ring of slowly turning dashes with a few embers, shown for the last
//    seconds before it moves, so players can head there early.
//  - moving: the whole ring glides there over 3 s, dimmer (it doesn't score on the way), its
//    flames streaming back and a trail of embers left behind, so it can be followed by eye.
// Code-drawn: shaders, sprites and canvas textures, no art files.

import * as THREE from "three";

export const BONFIRE_LOOK = {
  fire: "#ff6a12",
  hot: "#ffb347",
  ghost: "#ffb45a",
  /** Flames round the rim, and embers inside it. */
  flames: 26,
  embers: 40,
  /** The pulse: how far the shockwave runs past the rim (tiles) and how long it lasts (s). */
  wave: { reach: 1.8, sec: 0.8 },
  /** "+N" rises this high (tiles) over this long (s). */
  plus: { rise: 1.6, sec: 1.3 },
  /** Ember trail while it moves: one dropped every `every` s, each lasting `life` s. */
  trail: { every: 0.04, life: 1.4 },
};

// ---------------------------------------------------------------- textures

let flameTex: THREE.Texture | null = null;
export function flameTexture() {
  if (flameTex) return flameTex;
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(16, 46, 1, 16, 40, 30);
  gr.addColorStop(0, "rgba(255,255,230,1)");
  gr.addColorStop(0.25, "rgba(255,210,120,0.95)");
  gr.addColorStop(0.6, "rgba(255,120,40,0.5)");
  gr.addColorStop(1, "rgba(255,60,10,0)");
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(16, 2);
  g.bezierCurveTo(30, 26, 30, 50, 16, 62);
  g.bezierCurveTo(2, 50, 2, 26, 16, 2);
  g.fill();
  flameTex = new THREE.CanvasTexture(c);
  return flameTex;
}

let dotTex: THREE.Texture | null = null;
export function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.4, "rgba(255,255,255,0.5)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

function textSprite(text: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.font = "800 46px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 8;
  g.strokeStyle = "rgba(0,0,0,0.7)";
  g.strokeText(text, 64, 34);
  g.fillStyle = color;
  g.fillText(text, 64, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false }));
  s.scale.set(1.6, 0.8, 1);
  s.renderOrder = 10;
  return s;
}

// ---------------------------------------------------------------- the ground ring shader

const RING_VERT = /* glsl */ `
varying vec2 vUv;
varying vec2 vP;
void main() {
  vUv = uv;
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// A band of flowing fire round the rim, a faint warm floor inside it, and the charge arc.
const RING_FRAG = /* glsl */ `
uniform float uTime;
uniform float uR;
uniform float uStrength;
uniform float uCharge;
uniform float uDash;
uniform vec3 uFire;
uniform vec3 uHot;
varying vec2 vP;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  float d = length(vP);
  float a = atan(vP.y, vP.x);
  float u = a / 6.2831853 + 0.5;
  // The band: brightest at the rim, ragged with noise that flows round it.
  float n = noise(vec2(u * 40.0 - uTime * 1.5, d * 3.0 - uTime * 2.0)) * 0.6 + noise(vec2(u * 90.0 + uTime, uTime * 3.0)) * 0.4;
  float band = smoothstep(0.45, 0.0, abs(d - uR) - n * 0.18);
  // The ghost: a clean, thin dashed line rather than ragged fire.
  band = mix(band, smoothstep(0.16, 0.0, abs(d - uR)), step(0.99, uDash));
  // Dashes, for the ghost of the next spot (uDash 1) and the travelling ring (uDash 0.5).
  float dash = step(0.5, fract(u * 24.0 + uTime * 0.25));
  band *= mix(1.0, dash, uDash);
  // The floor inside: a faint glow, warmer near the rim.
  float floorGlow = smoothstep(uR, 0.0, d) * 0.12 + smoothstep(uR - 0.9, uR, d) * step(d, uR) * 0.18;
  // The charge arc: a hot line just inside the rim that fills round it before each pulse.
  float arc = step(u, uCharge) * smoothstep(0.09, 0.0, abs(d - (uR - 0.32)));
  vec3 col = mix(uFire, uHot, clamp(band * n * 1.2 - 0.3, 0.0, 1.0)) * band * 0.75 + uFire * floorGlow * (1.0 - uDash) * 0.8 + uHot * arc * 0.9;
  float alpha = clamp(band + floorGlow * (1.0 - uDash) + arc, 0.0, 1.0) * uStrength;
  gl_FragColor = vec4(col * uStrength, alpha);
}`;

export function ringMesh(r: number, fire: string = BONFIRE_LOOK.fire, hot: string = BONFIRE_LOOK.hot) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uR: { value: r },
      uStrength: { value: 1 },
      uCharge: { value: 0 },
      uDash: { value: 0 },
      uFire: { value: new THREE.Color(fire) },
      uHot: { value: new THREE.Color(hot) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r + 0.6, 96), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  m.renderOrder = 2;
  return m;
}

// ---------------------------------------------------------------- the glow wall

// A tall, see-through curtain of light standing on the rim: brightest at the ground, fading out
// toward the top, with soft streaks of heat rising up it.
const WALL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const WALL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uStrength;
uniform vec3 uFire;
uniform vec3 uHot;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  float h = vUv.y;
  float fade = pow(1.0 - h, 1.1);
  float streak = noise(vec2(vUv.x * 60.0, h * 3.0 - uTime * 1.2)) * 0.7 + noise(vec2(vUv.x * 140.0 + uTime * 0.3, h * 6.0 - uTime * 2.0)) * 0.3;
  float a = fade * (0.35 + 0.65 * streak) * uStrength;
  vec3 col = mix(uFire, uHot, fade * streak);
  gl_FragColor = vec4(col * a, a);
}`;

/** The wall's height (tiles) and how bright it is when burning, moving, and at a pulse's flare. */
export const BONFIRE_WALL = { height: 7, flareOut: 1.2, burning: 1.6, moving: 0.8, flare: 1.0 };

function wallMesh(r: number) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: WALL_VERT,
    fragmentShader: WALL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: BONFIRE_WALL.burning },
      uFire: { value: new THREE.Color(BONFIRE_LOOK.fire) },
      uHot: { value: new THREE.Color(BONFIRE_LOOK.hot) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r + BONFIRE_WALL.flareOut, r, BONFIRE_WALL.height, 96, 1, true), mat);
  m.position.y = BONFIRE_WALL.height / 2 + 0.02;
  m.renderOrder = 3;
  return m;
}

// ---------------------------------------------------------------- the bonfire

interface Ember {
  s: THREE.Sprite;
  born: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface BonfireView {
  /** World position of the ring's centre now (interpolated while it moves), and of the next spot. */
  at: { x: number; z: number };
  next: { x: number; z: number } | null;
  r: number;
  state: "active" | "moving";
  /** Show the next spot (the last few seconds before it moves). */
  showNext: boolean;
  /** 0 to 1: how far through the 3 s between pulses. */
  charge: number;
  /** A pulse just happened: who scored (a colour) and how much, or null colour for nobody. */
  pulse: { color: string | null; points: number } | null;
  /** The direction it travels in (world x, z), while moving. */
  heading: { x: number; z: number } | null;
}

export class BonfireFx {
  readonly root = new THREE.Group();
  private ring: THREE.Mesh;
  private ghost: THREE.Mesh;
  private ghostRoot = new THREE.Group();
  private wall: THREE.Mesh;
  private ghostWall: THREE.Mesh;
  private flames: THREE.Sprite[] = [];
  private embers: Ember[] = [];
  private trail: Ember[] = [];
  private waves: { m: THREE.Mesh; born: number }[] = [];
  private pluses: { s: THREE.Sprite; born: number }[] = [];
  private light: THREE.PointLight;
  private lastDrop = 0;
  private flare = 0;
  private world: THREE.Object3D;

  constructor(world: THREE.Object3D, private r: number) {
    this.world = world;
    this.ring = ringMesh(r);
    this.root.add(this.ring);
    this.ghost = ringMesh(r);
    this.ghostRoot.add(this.ghost);
    this.wall = wallMesh(r);
    this.root.add(this.wall);
    this.ghostWall = wallMesh(r);
    this.ghostRoot.add(this.ghostWall);
    const flameMat = new THREE.SpriteMaterial({ map: flameTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < BONFIRE_LOOK.flames; i++) {
      const s = new THREE.Sprite(flameMat.clone());
      s.center.set(0.5, 0);
      this.flames.push(s);
      this.root.add(s);
    }
    const dotMat = new THREE.SpriteMaterial({ map: dotTexture(), color: new THREE.Color(BONFIRE_LOOK.hot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < BONFIRE_LOOK.embers; i++) {
      const s = new THREE.Sprite(dotMat.clone());
      this.root.add(s);
      this.embers.push({ s, born: -Math.random() * 3, life: 1.5 + Math.random() * 1.5, vx: 0, vy: 0, vz: 0 });
    }
    this.light = new THREE.PointLight(BONFIRE_LOOK.fire, 6, r * 4, 2);
    this.light.position.y = 1.2;
    this.root.add(this.light);
    world.add(this.root);
    world.add(this.ghostRoot);
  }

  update(time: number, dt: number, v: BonfireView) {
    const moving = v.state === "moving";
    this.root.position.set(v.at.x, 0, v.at.z);
    const u = this.ring.material as THREE.ShaderMaterial;
    u.uniforms.uTime!.value = time;
    u.uniforms.uStrength!.value = moving ? 0.6 : 1;
    u.uniforms.uDash!.value = moving ? 0.5 : 0;
    u.uniforms.uCharge!.value = moving ? 0 : v.charge;

    // The pulse: a shockwave, a flare of the flames, and "+N".
    if (v.pulse) {
      const col = v.pulse.color ?? BONFIRE_LOOK.hot;
      const wave = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1, 96),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      );
      wave.rotation.x = -Math.PI / 2;
      wave.position.set(v.at.x, 0.08, v.at.z);
      this.world.add(wave);
      this.waves.push({ m: wave, born: time });
      this.flare = 1;
      if (v.pulse.color && v.pulse.points > 0) {
        const s = textSprite(`+${v.pulse.points}`, v.pulse.color);
        s.position.set(v.at.x, 1.4, v.at.z);
        this.world.add(s);
        this.pluses.push({ s, born: time });
      }
    }
    this.flare = Math.max(0, this.flare - dt * 2.5);
    for (const w of [...this.waves]) {
      const k = (time - w.born) / BONFIRE_LOOK.wave.sec;
      if (k >= 1) {
        this.world.remove(w.m);
        w.m.geometry.dispose();
        (w.m.material as THREE.Material).dispose();
        this.waves.splice(this.waves.indexOf(w), 1);
        continue;
      }
      w.m.scale.setScalar(this.r + BONFIRE_LOOK.wave.reach * k);
      (w.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
    }
    for (const p of [...this.pluses]) {
      const k = (time - p.born) / BONFIRE_LOOK.plus.sec;
      if (k >= 1) {
        this.world.remove(p.s);
        p.s.material.map?.dispose();
        p.s.material.dispose();
        this.pluses.splice(this.pluses.indexOf(p), 1);
        continue;
      }
      p.s.position.y = 1.4 + BONFIRE_LOOK.plus.rise * k;
      p.s.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    }

    // Flames round the rim: they flicker, flare on a pulse, burn low while it moves and lean back
    // from the way it's going.
    const lean = v.heading && moving ? v.heading : null;
    this.flames.forEach((s, i) => {
      const a = (i / this.flames.length) * Math.PI * 2 + time * 0.15;
      const flick = 0.55 + 0.45 * Math.abs(Math.sin(time * (5 + (i % 5)) + i * 1.7));
      const h = (moving ? 0.45 : 0.75 + this.flare * 0.8) * flick + 0.15 * (0.5 + 0.5 * v.charge);
      s.position.set(Math.cos(a) * this.r, 0.02, Math.sin(a) * this.r);
      if (lean) s.position.add(new THREE.Vector3(-lean.x, 0, -lean.z).multiplyScalar(0.25 * flick));
      s.scale.set(0.32 + 0.1 * flick, h, 1);
      s.material.opacity = moving ? 0.45 : 0.7;
    });

    // Embers inside the ring, rising and fading.
    for (const e of this.embers) {
      let age = time - e.born;
      if (age > e.life || age < 0) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * this.r;
        e.s.position.set(Math.cos(a) * d, 0.1, Math.sin(a) * d);
        e.born = time;
        e.life = 1.2 + Math.random() * 1.6;
        e.vx = (Math.random() - 0.5) * 0.3;
        e.vz = (Math.random() - 0.5) * 0.3;
        e.vy = 0.5 + Math.random() * 0.7;
        age = 0;
      }
      const k = age / e.life;
      e.s.position.x += e.vx * dt;
      e.s.position.y += e.vy * dt * (1 + this.flare);
      e.s.position.z += e.vz * dt;
      e.s.scale.setScalar(0.12 * (1 - k) + 0.03);
      e.s.material.opacity = (moving ? 0.4 : 0.9) * Math.sin(Math.PI * k);
    }

    // Moving: drop a trail of embers behind it, left in the world where it passed.
    if (moving && time - this.lastDrop > BONFIRE_LOOK.trail.every) {
      this.lastDrop = time;
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: new THREE.Color(i ? BONFIRE_LOOK.fire : BONFIRE_LOOK.hot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.position.set(v.at.x + Math.cos(a) * this.r * Math.random(), 0.15, v.at.z + Math.sin(a) * this.r * Math.random());
        this.world.add(s);
        this.trail.push({ s, born: time, life: BONFIRE_LOOK.trail.life, vx: 0, vy: 0.4 + Math.random() * 0.4, vz: 0 });
      }
    }
    for (const e of [...this.trail]) {
      const k = (time - e.born) / e.life;
      if (k >= 1) {
        this.world.remove(e.s);
        e.s.material.dispose();
        this.trail.splice(this.trail.indexOf(e), 1);
        continue;
      }
      e.s.position.y += e.vy * dt;
      e.s.scale.setScalar(0.28 * (1 - k) + 0.05);
      e.s.material.opacity = 0.8 * (1 - k);
    }

    this.light.intensity = (moving ? 3 : 6) + this.flare * 10 + Math.sin(time * 9) * 0.8;
    const wu = (this.wall.material as THREE.ShaderMaterial).uniforms;
    wu.uTime!.value = time;
    wu.uStrength!.value = (moving ? BONFIRE_WALL.moving : BONFIRE_WALL.burning) + this.flare * BONFIRE_WALL.flare;

    // The next spot's ghost: turning dashes, breathing.
    this.ghostRoot.visible = !!v.next && v.showNext && !moving;
    if (v.next && this.ghostRoot.visible) {
      this.ghostRoot.position.set(v.next.x, 0, v.next.z);
      const g = this.ghost.material as THREE.ShaderMaterial;
      g.uniforms.uTime!.value = time;
      g.uniforms.uDash!.value = 1;
      g.uniforms.uStrength!.value = 1.1 + 0.4 * Math.sin(time * 5);
      g.uniforms.uCharge!.value = 0;
      const gw = (this.ghostWall.material as THREE.ShaderMaterial).uniforms;
      gw.uTime!.value = time;
      gw.uStrength!.value = 0.3 + 0.12 * Math.sin(time * 5);
    }
  }

  dispose() {
    this.world.remove(this.root);
    this.world.remove(this.ghostRoot);
    for (const w of this.waves) this.world.remove(w.m);
    for (const p of this.pluses) this.world.remove(p.s);
    for (const e of this.trail) this.world.remove(e.s);
    this.ring.geometry.dispose();
    this.ghost.geometry.dispose();
    this.wall.geometry.dispose();
    this.ghostWall.geometry.dispose();
  }
}
