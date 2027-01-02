// The open walk's stone charges, as they look (server/roadwalk.ts, ROADWALK.egg; Ladi, 2 Jan: the ice "should look like a connected
// path of real frost", the power-up "should get an HD touch up", and the shard's light "should have a different hue and additional
// effect based on the current charge"). Three things:
//   RimeSheet  the frozen lanes, one sheet of frost over every frozen tile, creeping out as each tile freezes
//   ChargeFx   while a stone fills the shard: the element drawn out of it, and the ring round him that closes as it fills. Only with
//              ROADWALK.egg.showFill, off on this walk and kept for stones later in the game (Ladi, 2 Jan);
//              when the charge takes, the stone itself: its mark blazes, a wave goes out from it, and it cools over a few seconds (Ladi, 2 Jan: "an
//              effect for a stone that just charged a shard would help too")
//              after:      the light of a charged shard, pale blue with frost settling round him, or red-orange with embers rising
// All of it is drawn in code. Nothing here says how many uses are left: that is the button's pips alone (Ladi, 30 Dec).
import * as THREE from "three";
import { EGG, ROADWALK } from "../engine/roadwalk.js";
import { CHARGE_FACES } from "./charge-stones.js";

type Egg = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["roadwalk"]>["egg"]>;
export type Elem = "frost" | "fire";

/** The look's numbers (the build's, tuned by eye). */
export const CHARGE_LOOK = {
  /** A light's colours: what his sight and his open shard throw, the glow in his hand, the wash on the ground, the flecks. */
  frost: { lamp: "#8fc4ff", hand: "#6db8ff", wash: "#3f8fe0", fleck: "#dff2ff" },
  fire: { lamp: "#ff6a2a", hand: "#ff5a14", wash: "#ff4a10", fleck: "#ffb050" },
  /** Seconds a tile takes to freeze over, to look at (he can step on it at once). */
  grow: 0.7,
  /** Seconds a stone takes to cool once it has filled his shard, and how brightly its mark burns (while it fills, and at its height). */
  cool: 6,
  mark: [0.9, 3.4] as const,
  /** Seconds the flash lasts when the charge takes. */
  flash: 0.9,
  /** Seconds his light takes to change colour. */
  turn: 0.5,
};

const NOISE = /* glsl */ `
  float cHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float cNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float cFbm(vec2 p) { return 0.5 * cNoise(p) + 0.3 * cNoise(p * 2.13 + 7.1) + 0.2 * cNoise(p * 4.37 + 3.7); }
`;

/** The tiles that can freeze: the flooded gap and the camp's pool, and a tile round them. */
const BOX = (() => {
  const a = EGG.water, b = EGG.pool, x0 = Math.min(a.x0, b.x0) - 2, y0 = Math.min(a.y0, b.y0) - 2;
  return { x0, y0, w: Math.max(a.x1, b.x1) + 3 - x0, h: Math.max(a.y1, b.y1) + 3 - y0 };
})();

export class RimeSheet {
  readonly mesh: THREE.Mesh;
  private born: Float32Array<ArrayBuffer>;
  private map: THREE.DataTexture;
  private time = { value: 0 };
  private placed = false;

  /** `box`: the tiles that can ever freeze. `day`: paler, for plain daylight (the walk's lamps are strong). */
  constructor(private box: { x0: number; y0: number; w: number; h: number } = BOX, day = false) {
    this.born = new Float32Array(box.w * box.h).fill(-1);
    this.map = new THREE.DataTexture(this.born, this.box.w, this.box.h, THREE.RedFormat, THREE.FloatType);
    this.map.minFilter = this.map.magFilter = THREE.NearestFilter;
    this.map.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uBorn: { value: this.map }, uNow: this.time });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vTile;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvTile = uv * vec2(${box.w}.0, ${box.h}.0);`);
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec2 vTile; uniform sampler2D uBorn; uniform float uNow; float rimeRough; vec2 rimeTilt;
          ${NOISE}
          // How much frost lies at a point: each frozen tile gives a soft round of it, and rounds side by side run together into one path.
          float rimeField(vec2 p) {
            vec2 c = floor(p); float f = 0.0;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
              vec2 q = c + vec2(float(i), float(j));
              if (q.x < 0.0 || q.y < 0.0 || q.x >= ${box.w}.0 || q.y >= ${box.h}.0) continue;
              float b = texelFetch(uBorn, ivec2(q), 0).r;
              if (b < 0.0) continue;
              vec2 d = p - q - 0.5;
              float k = max(0.0, 1.0 - dot(d, d) / 1.9);
              f += k * k * smoothstep(0.0, ${CHARGE_LOOK.grow.toFixed(2)}, uNow - b);
            }
            return f;
          }
          // Fern frost: blades off a stem, leaning with it, in patches that each grow their own way.
          float fern(vec2 p) {
            float best = 0.0; vec2 c = floor(p);
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
              vec2 q = c + vec2(float(i), float(j)); float h = cHash(q + 5.0);
              vec2 d = p - q - vec2(h, cHash(q + 19.0));
              float a = floor(h * 6.0) * 1.0472 + cHash(q + 3.0) * 0.5, ca = cos(a), sa = sin(a);
              d = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
              float in1 = smoothstep(0.95, 0.15, length(d)), side = abs(d.y);
              float stem = smoothstep(0.035, 0.0, side);
              float blade = smoothstep(0.30, 0.0, abs(fract((d.x - side * 0.6) * 7.0) - 0.5)) * smoothstep(0.42, 0.05, side);
              best = max(best, in1 * max(stem, blade * 0.8));
            }
            return best;
          }`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            vec2 p = vTile;
            float f = rimeField(p);
            if (f < 0.3) discard;
            // The edge creeps out in fingers: the ferns reach past the ice.
            float fe = fern(p * 1.7), rough = cFbm(p * 2.6);
            float edge = f + (rough - 0.5) * 0.42 + fe * 0.16;
            float ice = smoothstep(0.60, 0.70, edge), deep = smoothstep(0.78, 1.25, edge);
            if (ice < 0.01) discard;
            float fine = fern(p * 4.3 + 11.0), snow = cFbm(p * 5.0 + 20.0);
            // Dark clear ice where it is thin, rime thick and white over the middle, a bright lip where it meets the water.
            vec3 clear = vec3(0.13, 0.34, 0.50), white = vec3(0.80, 0.90, 0.97);
            float cover = clamp(0.20 + deep * 0.20 + (snow - 0.45) * 1.9 + fe * 0.42 + fine * 0.26, 0.0, 1.0);
            vec3 col = mix(clear, white, cover);
            float lip = ice * (1.0 - smoothstep(0.70, 0.84, edge));
            col = mix(col, vec3(0.93, 0.98, 1.0), lip * 0.75);
            // Long cracks under the rime, pale with a dark heart.
            vec2 w = p + vec2(cNoise(p * 1.3), cNoise(p * 1.3 + 40.0)) * 0.9;
            float crack = abs(cNoise(w * 0.9 + 60.0) - 0.5);
            col = mix(col, vec3(0.90, 0.97, 1.0), smoothstep(0.030, 0.010, crack) * 0.5);
            col = mix(col, vec3(0.12, 0.25, 0.36), smoothstep(0.008, 0.002, crack) * 0.6);
            // (The walk's lamps are strong: a white this dark comes out as snow under them, and keeps its grain.)
            diffuseColor.rgb = col * col * ${day ? "vec3(0.50, 0.60, 0.66)" : "vec3(0.17, 0.27, 0.42)"};
            diffuseColor.a = ice * mix(0.72, 0.98, cover);
            rimeRough = mix(0.62, 0.95, cover);
            rimeTilt = vec2(cNoise(p * 9.0) - 0.5, cNoise(p * 9.0 + 31.0) - 0.5) * (0.35 + cover * 0.5);
          }`,
        )
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = rimeRough;")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(rimeTilt.x, 0.0, rimeTilt.y, 0.0)).xyz);")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          {
            // Its own faint cold, so it reads blue-white under amber lamps, and a grain of it that catches the light now and then.
            totalEmissiveRadiance += diffuseColor.rgb * vec3(0.25, 0.55, 0.80) * ${day ? "0.35" : "1.0"};
            vec2 g = floor(vTile * 15.0); float s = cHash(g + 2.0);
            totalEmissiveRadiance += vec3(0.5, 0.65, 0.8) * step(0.982, s) * pow(0.5 + 0.5 * sin(uNow * (0.8 + s * 1.7) + s * 900.0), 10.0) * smoothstep(0.5, 0.1, length(fract(vTile * 15.0) - 0.5));
          }`,
        );
    };
    mat.customProgramCacheKey = () => `rime:${box.w}x${box.h}:${day}`;
    // (Its rows run south with z, as the board's do.)
    const geo = new THREE.PlaneGeometry(this.box.w, this.box.h).rotateX(-Math.PI / 2), uv = geo.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    this.mesh = new THREE.Mesh(geo, mat);
    // Just over the water (order 0), under his feet and the plane of dark (y 0.14, order 2).
    this.mesh.position.y = 0.035;
    this.mesh.renderOrder = 0.5;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  /** `tiles`: every frozen tile, with how whole it still is as it melts (1, if left out). The ones there when he comes in are frozen already; a new one creeps over. */
  step(tiles: readonly (readonly [number, number, number?])[], half: { w: number; h: number }, time: number) {
    this.time.value = time;
    this.mesh.visible = tiles.length > 0;
    this.mesh.position.x = this.box.x0 + this.box.w / 2 - half.w;
    this.mesh.position.z = this.box.y0 + this.box.h / 2 - half.h;
    const on = new Set<number>();
    let changed = false;
    for (const [x, y, whole] of tiles) {
      const i = (y - this.box.y0) * this.box.w + x - this.box.x0;
      if (x < this.box.x0 || y < this.box.y0 || x >= this.box.x0 + this.box.w || y >= this.box.y0 + this.box.h) continue;
      on.add(i);
      if (whole !== undefined && whole < 1) (this.born[i] = time - CHARGE_LOOK.grow * (0.45 + 0.4 * whole)), (changed = true);
      else if (this.born[i]! < 0) (this.born[i] = this.placed ? time : 0), (changed = true);
    }
    // A new play: the water is open again.
    for (let i = 0; i < this.born.length; i++) if (this.born[i]! >= 0 && !on.has(i)) (this.born[i] = -1), (changed = true);
    this.placed = true;
    if (changed) this.map.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.map.dispose();
  }
}

const FLECK_VS = /* glsl */ `
  attribute float aSeed; attribute float aLife; varying float vLife; varying float vSeed; uniform float uPx;
  void main() {
    vLife = aLife; vSeed = aSeed;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aLife <= 0.0 ? 0.0 : uPx * (0.6 + 0.8 * fract(aSeed * 7.3)) * projectionMatrix[1][1] / -mv.z;
  }`;
/** A fleck: a six-armed crystal turning as it falls, or a spark with a hot heart. */
const FLECK_FS = /* glsl */ `
  varying float vLife; varying float vSeed; uniform vec3 uColor; uniform float uFire; uniform float uTime;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p), a;
    if (r > 1.0) discard;
    vec3 col = uColor;
    if (uFire > 0.5) { a = pow(1.0 - r, 2.2) * 1.5; col = mix(uColor, vec3(1.0, 0.92, 0.7), smoothstep(0.45, 0.0, r)); }
    else {
      float t = atan(p.y, p.x) + uTime * (fract(vSeed * 3.7) - 0.5) * 2.0, k = abs(fract(t / 1.0472 + 0.5) - 0.5) * 1.0472 * r;
      a = smoothstep(0.13, 0.03, k) * smoothstep(1.0, 0.75, r) + 0.45 * pow(1.0 - r, 3.0);
    }
    gl_FragColor = vec4(col * 1.3, a * vLife);
  }`;

const GROUND_VS = /* glsl */ `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** On the ground round him: the charged light's wash, and the ring that closes as the shard fills. Distances in tiles. */
const GROUND_FS = /* glsl */ `
  varying vec2 vP; uniform vec3 uColor; uniform vec3 uHot; uniform float uFire; uniform float uTime; uniform float uWash; uniform float uReach; uniform float uFill; uniform float uRing; uniform float uFlash;
  ${NOISE}
  void main() {
    float r = length(vP), th = atan(vP.x, -vP.y), turn = fract(th / 6.28318);
    // (Which way from the middle, for noise round a circle with no seam in it.)
    vec2 dir = vP / max(r, 0.001);
    vec3 col = vec3(0.0);
    if (uWash > 0.001) {
      // Frost: still, in feathers, brightest at its rim. Fire: it licks outward and wavers.
      float n = uFire > 0.5 ? cFbm(dir * 2.0 + vP * 0.6 + vec2(0.3, 0.9) * uTime) : cFbm(vP * 2.4);
      float reach = uReach * (uFire > 0.5 ? 0.94 + 0.12 * n : 0.97 + 0.06 * n);
      float inside = smoothstep(reach, reach - (uFire > 0.5 ? 2.6 : 1.6), r);
      float rim = smoothstep(reach - 0.75, reach - 0.12, r) * smoothstep(reach, reach - 0.1, r);
      float body = uFire > 0.5 ? (0.05 + 0.26 * n) : (0.08 + 0.16 * n);
      float vein = uFire > 0.5 ? smoothstep(0.45, 0.75, n) : smoothstep(0.06, 0.0, abs(n - 0.5));
      col += uColor * (inside * body + rim * (uFire > 0.5 ? 0.05 + vein * 0.5 : 0.14 + vein * 0.6)) * uWash;
    }
    if (uRing > 0.001) {
      float R = 1.15, wob = uFire > 0.5 ? (cNoise(dir * 5.0 + uTime * 2.0) - 0.3) * 0.16 : 0.0, d = r - R;
      float on = step(turn, uFill), lead = smoothstep(0.06, 0.0, abs(turn - uFill)) * step(0.01, uFill);
      float track = smoothstep(0.05, 0.02, abs(d)) * 0.22;
      // Frost grows out of the ring in spines; fire stands on it in tongues.
      float spine = pow(abs(sin(th * 18.0)), 6.0) * (0.10 + 0.14 * cHash(vec2(floor(th * 18.0 / 3.14159), 4.0)));
      float lick = max(0.0, cNoise(dir * 14.0 + uTime * 2.2) * 0.7 + cNoise(dir * 31.0 - uTime * 3.1) * 0.3 - 0.25) * 0.62;
      float outer = uFire > 0.5 ? lick + 0.05 : spine + 0.05;
      float band = smoothstep(outer, outer * 0.35, d - wob * 0.3) * smoothstep(-0.10, -0.04, d);
      float core = smoothstep(0.055, 0.015, abs(d));
      col += uColor * track * uRing + (uColor * band * 0.95 + uHot * core * 0.9) * on * uRing + uHot * lead * smoothstep(0.24, 0.0, abs(d)) * uRing;
    }
    if (uFlash > 0.001) {
      float R = mix(4.2, 0.9, uFlash), w = mix(0.5, 0.22, uFlash);
      col += (uColor + uHot * 0.5) * smoothstep(w, 0.0, abs(r - R)) * uFlash * 0.9;
    }
    if (max(col.r, max(col.g, col.b)) < 0.004) discard;
    gl_FragColor = vec4(col, 1.0);
  }`;

const FLECKS = 72;
interface Fleck { from: THREE.Vector3; t: number; of: number; way: "in" | "round" | "off"; spin: number; seed: number }

export class ChargeFx {
  readonly all = new THREE.Group();
  /** The charge his open light shows now, and how far its colour has come in, 0 to 1 (the view tints his lamp and his hand by it). */
  elem: Elem | null = null;
  tint = 0;
  private fill = 0;
  private ring = 0;
  private flash = 0;
  /** The charge he had last step; null before the first, so one he comes in with is no news. */
  private had: string | null = null;
  private last = -1;
  private due = 0;
  private burst = 0;
  /** The stone filling him or cooling after it: its element, where it stands, and how hot it is, 1 down to 0. */
  private from: { elem: Elem; x: number; z: number; hot: number } | null = null;
  private wave: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private ground: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private flecks: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private list: Fleck[] = [];
  /** The stone's own light while it gives. */
  private stone: THREE.Sprite;
  private v = new THREE.Vector3();

  constructor(glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {
    const u = (v: number) => ({ value: v });
    const size = ROADWALK.shard.open * 2 + 2;
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        vertexShader: GROUND_VS,
        fragmentShader: GROUND_FS,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uFire: u(0), uTime: u(0), uWash: u(0), uReach: u(ROADWALK.shard.open), uFill: u(0), uRing: u(0), uFlash: u(0) },
      }),
    );
    // Over the dark plane and the ice, under the figures.
    this.ground.renderOrder = 3;
    // The same round the stone, for its wave (its own numbers).
    this.wave = new THREE.Mesh(this.ground.geometry, this.ground.material.clone());
    this.wave.renderOrder = 3;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FLECKS * 3), 3));
    geo.setAttribute("aLife", new THREE.BufferAttribute(new Float32Array(FLECKS), 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(FLECKS), 1));
    this.flecks = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({ vertexShader: FLECK_VS, fragmentShader: FLECK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color() }, uFire: u(0), uTime: u(0), uPx: u(60) } }),
    );
    // (They move each frame: their bounds would be out of date.)
    this.flecks.frustumCulled = false;
    this.flecks.renderOrder = 6;
    this.stone = glow("#ffffff", 2.2, 0);
    this.stone.renderOrder = 5;
    this.all.add(this.ground, this.wave, this.flecks, this.stone);
  }

  /** `rook`: where he is drawn; `hand`: the shard in his hand, when it shows; `open`: the shard is shown; `px`: the canvas's height in pixels. */
  step(o: { egg: Egg; rook: THREE.Vector3; hand: THREE.Vector3 | null; open: boolean; half: { w: number; h: number }; time: number; px: number }) {
    const { egg, rook, time } = o, L = CHARGE_LOOK, dt = this.last < 0 ? 0 : Math.max(0, Math.min(0.1, time - this.last));
    this.last = time;
    const ch = egg.charging, held = egg.charge?.elem ?? null, now = ch?.elem ?? held;
    // A full charge just taken: the flash. (A charge is new when the element or the count goes up.)
    const has = egg.charge ? `${egg.charge.elem}${egg.charge.uses}` : "";
    if (this.had !== null && has !== this.had && egg.charge?.uses === ROADWALK.egg.uses) this.take(egg.charge.elem, rook);
    this.had = has;
    this.flash = Math.max(0, this.flash - dt / L.flash);
    // The room counts in ticks: the ring runs on between them at the same pace, never past the next.
    if (ch) this.fill = Math.abs(ch.k - this.fill) > 0.3 ? ch.k : Math.max(this.fill, Math.min(ch.k + 0.12, 1, this.fill + dt / ROADWALK.egg.chargeSec));
    else if (this.ring <= 0) this.fill = 0;
    const ease = (v: number, to: number, sec: number) => v + Math.sign(to - v) * Math.min(Math.abs(to - v), dt / sec);
    this.ring = ease(this.ring, ch ? 1 : 0, 0.3);
    this.stepStone(o, dt);
    // The colour: the charge he holds, or the one coming in as it comes. Another element's fades out before the new one shows.
    const want = o.open && !egg.found ? (ch ? Math.max(held === ch.elem ? 1 : 0, this.fill * 0.6) : held ? 1 : 0) : 0;
    if (now && this.elem !== now && this.tint <= 0.02) this.elem = now;
    this.tint = ease(this.tint, this.elem === now ? want : 0, L.turn);
    if (!now && this.tint <= 0) this.elem = null;
    const elem = this.elem ?? now;
    this.all.visible = !!elem && (this.tint > 0 || this.ring > 0 || this.flash > 0 || this.list.length > 0 || !!this.from);
    if (!elem || !this.all.visible) return;
    const C = L[elem], fire = elem === "fire" ? 1 : 0, g = this.ground.material.uniforms;
    this.ground.position.set(rook.x, 0.17, rook.z);
    g.uColor!.value.set(C.wash), g.uHot!.value.set(C.fleck);
    g.uFire!.value = fire, g.uTime!.value = time;
    g.uWash!.value = this.tint * (fire ? 0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 4.3) : 1);
    g.uFill!.value = this.fill, g.uRing!.value = this.ring, g.uFlash!.value = this.flash;
    const sx = this.from?.x ?? 0, sz = this.from?.z ?? 0;
    // Flecks: out of the stone into the shard while it fills; round him while he holds a charge and the shard is open.
    this.due += dt * (ch ? 16 + 20 * this.fill : this.tint * (fire ? 13 : 15));
    for (; this.due >= 1; this.due--) {
      if (this.list.length >= FLECKS) continue;
      const a = Math.random() * 6.28, d = Math.sqrt(Math.random()), seed = Math.random(), spin = Math.random() < 0.5 ? -1 : 1;
      if (ch) this.list.push({ from: new THREE.Vector3(sx + Math.cos(a) * d * 0.45, 0.35 + Math.random() * 1.1, sz + 0.2 + Math.sin(a) * d * 0.3), t: 0, of: 0.9 + Math.random() * 0.5, way: "in", spin, seed });
      else this.list.push({ from: new THREE.Vector3(rook.x + Math.cos(a) * d * 2.9, fire ? 0.1 : 1.9 + Math.random() * 0.9, rook.z + Math.sin(a) * d * 2.9), t: 0, of: fire ? 1.1 + Math.random() : 2 + Math.random() * 1.4, way: "round", spin, seed });
    }
    // The stone that has just filled him: a burst off it, then a few more as it cools.
    if (this.from && !ch) {
      this.burst += dt * 9 * this.from.hot;
      for (; this.burst >= 1; this.burst--) {
        if (this.list.length >= FLECKS) continue;
        const a = Math.random() * 6.28, d = 0.25 + Math.random() * (this.from.hot > 0.95 ? 0.9 : 0.4);
        this.list.push({ from: new THREE.Vector3(sx + Math.cos(a) * d, 0.3 + Math.random() * 1.2, sz + 0.2 + Math.sin(a) * d * 0.7), t: 0, of: 1.2 + Math.random() * 1.2, way: "off", spin: 1, seed: Math.random() });
      }
    }
    const to = o.hand ?? this.v.set(rook.x, 1, rook.z).clone(), geo = this.flecks.geometry;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute, life = geo.getAttribute("aLife") as THREE.BufferAttribute, sd = geo.getAttribute("aSeed") as THREE.BufferAttribute;
    this.list = this.list.filter((f) => (f.t += dt / f.of) < 1);
    for (let i = 0; i < FLECKS; i++) {
      const f = this.list[i];
      if (!f) {
        life.setX(i, 0);
        continue;
      }
      const k = f.t;
      if (f.way === "in") {
        // A curl on the way over, tightening as it nears his hand.
        const e = k * k * (3 - 2 * k), w = Math.sin(k * Math.PI) * 0.45, a = k * 7 * f.spin + f.seed * 6.28;
        this.v.copy(f.from).lerp(to, e).add(new THREE.Vector3(Math.cos(a) * w, Math.sin(k * Math.PI) * 0.35 + Math.sin(a) * w * 0.5, Math.sin(a) * w));
      } else if (fire) this.v.copy(f.from).add(new THREE.Vector3(Math.sin(k * 6 + f.seed * 20) * 0.22, k * 2.3, Math.cos(k * 5 + f.seed * 9) * 0.15));
      else this.v.copy(f.from).add(new THREE.Vector3(Math.sin(k * 5 + f.seed * 20) * 0.3, -k * (f.from.y - 0.2), Math.cos(k * 4 + f.seed * 9) * 0.2));
      pos.setXYZ(i, this.v.x, this.v.y, this.v.z);
      life.setX(i, Math.min(1, k * 6) * Math.min(1, (1 - k) * 4) * (f.way === "round" ? Math.max(0.15, this.tint) : 1));
      sd.setX(i, f.seed);
    }
    pos.needsUpdate = life.needsUpdate = sd.needsUpdate = true;
    const p = this.flecks.material.uniforms;
    p.uColor!.value.set(C.fleck), (p.uFire!.value = fire), (p.uTime!.value = time), (p.uPx!.value = o.px * 0.5 * (fire ? 0.1 : 0.15));
  }

  /** The charge takes: the flash, and the stone beside him that gave it (none beside him, as after a rewind: nothing shows). */
  private take(elem: Elem, rook: THREE.Vector3) {
    let best: { x: number; z: number } | null = null, near = ROADWALK.egg.reach + 1.5;
    for (const [at, f] of CHARGE_FACES) {
      const [x, z] = at.split(",").map(Number) as [number, number], d = Math.hypot(x - rook.x, z - rook.z);
      if (f.elem === elem && d < near) (near = d), (best = { x, z });
    }
    if (!best) return;
    this.dark();
    this.from = { elem, ...best, hot: 1 };
    this.flash = 1;
    this.burst = 26;
  }

  /** The stone that fills him: its mark lights as it gives, blazes when the charge takes, sends out a wave, and cools. */
  private stepStone(o: { egg: Egg; half: { w: number; h: number }; time: number }, dt: number) {
    const ch = o.egg.charging, L = CHARGE_LOOK;
    if (ch) {
      const x = ch.x + 0.5 - o.half.w, z = ch.y + 0.5 - o.half.h;
      if (this.from && (this.from.x !== x || this.from.z !== z)) this.dark();
      this.from ??= { elem: ch.elem, x, z, hot: 0 };
    }
    const S = this.from;
    if (!S) return void ((this.stone.visible = this.wave.visible = false));
    S.hot = Math.max(0, S.hot - dt / L.cool);
    const C = L[S.elem], fire = S.elem === "fire", wave = Math.max(0, (S.hot - 1) * (L.cool / 1.4) + 1), giving = this.ring * this.fill;
    // Hot at first, then a long tail; a fire's wavers, a frost's holds still.
    const burn = S.hot * S.hot * (fire ? 1 + 0.18 * Math.sin(o.time * 9) * Math.sin(o.time * 3.7) : 1);
    const face = CHARGE_FACES.get(`${S.x},${S.z}`);
    if (face) face.mat.emissiveIntensity = Math.max(L.mark[0] * giving, L.mark[1] * burn);
    this.stone.visible = true;
    this.stone.position.set(S.x, 0.95, S.z + 0.25);
    this.stone.material.color.set(C.hand).multiplyScalar(1.6);
    this.stone.material.opacity = Math.max(this.ring * (0.1 + 0.2 * this.fill + 0.03 * Math.sin(o.time * 7)), 0.55 * burn);
    this.stone.scale.setScalar(1.7 + Math.max(giving * 0.9, burn * 1.8));
    const u = this.wave.material.uniforms;
    this.wave.visible = wave > 0;
    this.wave.position.set(S.x, 0.171, S.z);
    u.uColor!.value.set(C.wash), u.uHot!.value.set(C.fleck), (u.uFire!.value = fire ? 1 : 0), (u.uFlash!.value = wave);
    if (!ch && S.hot <= 0 && this.ring <= 0) this.dark();
  }

  /** Its mark is bare rock again. */
  private dark() {
    const S = this.from, face = S && CHARGE_FACES.get(`${S.x},${S.z}`);
    if (face) face.mat.emissiveIntensity = 0;
    this.from = null;
  }

  dispose() {
    this.dark();
    this.all.removeFromParent();
    for (const m of [this.ground, this.wave, this.flecks]) m.geometry.dispose(), m.material.dispose();
    this.stone.material.dispose();
  }
}
