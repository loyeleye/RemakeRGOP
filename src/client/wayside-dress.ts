// The wayside fires (Part 2, runs 5 and 6): the dusk over the board. One plane just above the ground and the road's flags,
// darkened by a shader wherever the day's last light has gone (the maps thread's duskDist against the
// glass's half-width), with soft edges, and lit again round his open shard, the fire's circle and each
// loose light that is awake. World units are tiles, the origin at the brazier, x east and z south.
// The nightshades, his glow and the fire are run 1's (wreck-dress.ts and view3d's stepRun1).

import * as THREE from "three";
import type { StoryView } from "../engine/protocol.js";

type Wayside = NonNullable<StoryView["wayside"]>;

/** The look's numbers (the build's): how dark the dark is, how soft its edge, and the sky's light from the start of the glass to its end. */
export const WAYSIDE_LOOK = {
  dark: { color: "#05060c", alpha: 0.86, soft: 1.2 },
  /** The scene's light: this share of the theme's at the start of the glass, and at its end. */
  sky: { start: 0.95, end: 0.22 },
  /** His glow with the shard open: about the pool's reach; covered, none. */
  shard: { power: 3.2, color: "#ffe2b0", h: 1.6, beyond: 1.5 },
};

const MAX_LIGHTS = 8;

export class WaysideFx {
  readonly all = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private lights = Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3(0, 0, -1));

  constructor(w: number, h: number) {
    const L = WAYSIDE_LOOK.dark;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uHalf: { value: 24 },
        uRoad: { value: new THREE.Vector3(-6, 1.8, 1.2) },
        uRim: { value: 1.5 },
        uSoft: { value: L.soft },
        uColor: { value: new THREE.Color(L.color) },
        uAlpha: { value: L.alpha },
        uLights: { value: this.lights },
      },
      vertexShader: `varying vec2 vB; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vB = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform float uHalf; uniform vec3 uRoad; uniform float uRim; uniform float uSoft; uniform vec3 uColor; uniform float uAlpha;
        uniform vec3 uLights[${MAX_LIGHTS}];
        varying vec2 vB;
        void main() {
          float cl = uRoad.x + uRoad.y * sin((vB.y + 16.0) / 32.0 * 3.14159265 * uRoad.z);
          float d = min(abs(vB.x - cl), length(vB) - uRim);
          float dark = smoothstep(uHalf - uSoft * 0.5, uHalf + uSoft, d);
          for (int i = 0; i < ${MAX_LIGHTS}; i++) {
            vec3 L = uLights[i];
            if (L.z <= 0.0) continue;
            dark *= smoothstep(L.z - uSoft * 0.6, L.z + uSoft * 0.8, length(vB - L.xy));
          }
          gl_FragColor = vec4(uColor, uAlpha * dark);
        }`,
    });
    // Wide enough to cover the board and a margin past it, so the dark has no hard edge at the board's own.
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w + 30, h + 30), this.mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.14;
    plane.renderOrder = 2;
    this.all.add(plane);
  }

  /** Each frame: the dusk's half-width and the light pools (board tiles, the brazier at the board's centre). */
  step(o: { w: Wayside; half: { w: number; h: number }; wisps: { x: number; y: number }[]; rook: { x: number; z: number } | null }) {
    const { w } = o, u = this.mat.uniforms;
    u.uHalf!.value = w.see ? 99 : w.half;
    (u.uRoad!.value as THREE.Vector3).set(w.road.at, w.road.amp, w.road.turns);
    u.uRim!.value = w.rim;
    // The board's centre tile sits at world (0.5, 0.5) from its corner; the brazier is the origin of the dusk's own frame.
    let n = 0;
    const put = (x: number, y: number, r: number) => n < MAX_LIGHTS && this.lights[n++]!.set(x, y, r);
    if (o.rook && w.shard.shown) put(o.rook.x, o.rook.z, w.pool);
    if (w.fire > 0) put(0, 0, w.fire + 0.5);
    for (const p of o.wisps) put(p.x, p.y, w.glow);
    for (; n < MAX_LIGHTS; n++) this.lights[n]!.set(0, 0, -1);
  }

  dispose() {
    this.all.removeFromParent();
    this.all.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
    this.mat.dispose();
  }
}
