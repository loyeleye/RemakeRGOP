// Blowholes as drawn: a cracked mouth that rumbles, a blast, the arc it throws you along, and the marked spot where you land.
import * as THREE from "three";
import { blowIn, type Blowhole } from "../engine/game.js";

/** How high a throw rises over the straight line from vent to landing, in tiles. */
export const FLY_HIGH = 7;

/** How far above the ground something thrown is, `k` of the way (0 to 1) through its flight. */
export const flyLift = (k: number) => 4 * FLY_HIGH * k * (1 - k);

/** Each pair of vents has its own colour, on the vent, its arc and its landing spot. */
const PAIR_COLORS = ["#ff6a3a", "#5ab4ff"];
const DOTS = 15, PUFFS = 7;

interface Drawn {
  hole: Blowhole;
  color: THREE.Color;
  mouth: THREE.Group;
  /** The stand-in mouth, until the model is in. */
  plain: THREE.Group;
  core: THREE.MeshBasicMaterial;
  plume: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  puffs: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  ring: THREE.MeshBasicMaterial;
  fill: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  dots: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  hot: THREE.Mesh;
  /** The model's own glowing cracks, once it's in. */
  cracks: THREE.MeshStandardMaterial[];
}

export class Blowholes {
  private drawn: Drawn[] = [];

  /** `at` gives the scene point on the ground at a board tile. */
  constructor(into: THREE.Group, holes: Blowhole[], private every: number, private warn: number, at: (x: number, y: number) => THREE.Vector3) {
    const phases = [...new Set(holes.map((h) => h.phase))];
    const rock = new THREE.MeshStandardMaterial({ color: "#3a2c28", roughness: 0.95, flatShading: true });
    const glow = (color: THREE.Color, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    for (const hole of holes) {
      const color = new THREE.Color(PAIR_COLORS[phases.indexOf(hole.phase) % PAIR_COLORS.length]!);
      const from = at(hole.pos.x, hole.pos.y), to = at(hole.to.x, hole.to.y);
      const mouth = new THREE.Group(), plain = new THREE.Group();
      mouth.position.copy(from);
      mouth.add(plain);
      const bed = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), rock);
      bed.rotation.x = -Math.PI / 2;
      bed.position.y = 0.04;
      bed.receiveShadow = true;
      plain.add(bed);
      // A ring of low broken rocks round the lip: you walk over it, so it never stands higher than an ankle.
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * Math.PI * 2, size = 0.24 + ((i * 7) % 5) * 0.035;
        const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), rock);
        stone.position.set(Math.cos(a) * 1.36, 0.05, Math.sin(a) * 1.36);
        stone.scale.y = 0.6;
        stone.rotation.set(i, i * 2.1, 0);
        stone.castShadow = true;
        plain.add(stone);
      }
      const core = glow(color, 0.5);
      const hot = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24), core);
      hot.rotation.x = -Math.PI / 2;
      hot.position.y = 0.09;
      mouth.add(hot);
      const cracks: THREE.MeshStandardMaterial[] = [];
      const plume = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.7, 6, 18, 1, true), glow(new THREE.Color("#ffd9a8"), 0));
      mouth.add(plume);
      const puffs = Array.from({ length: PUFFS }, () => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), glow(new THREE.Color("#d8c4b4"), 0));
        mouth.add(m);
        return m;
      });
      into.add(mouth);
      // Where it sets you down: always marked, brightest while its vent rumbles.
      const ring = glow(color, 0.4);
      const mark = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.58, 40), ring);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1.35, 32), glow(color, 0));
      for (const m of [mark, fill]) {
        m.rotation.x = -Math.PI / 2;
        m.position.copy(to);
        m.position.y += 0.07;
        into.add(m);
      }
      const dots = Array.from({ length: DOTS }, (_, i) => {
        const k = (i + 1) / (DOTS + 1);
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glow(color, 0));
        m.position.lerpVectors(from, to, k);
        m.position.y += flyLift(k) + 0.6;
        into.add(m);
        return m;
      });
      this.drawn.push({ hole, color, mouth, plain, core, plume, puffs, ring, fill, dots, hot, cracks });
    }
  }

  /** Swap the stand-in mouth for the model once it has arrived. */
  dress(make: (use: (o: THREE.Object3D) => void) => void) {
    this.drawn.forEach((d, i) =>
      make((o) => {
        o.rotation.y = i * 1.9;
        d.plain.visible = false;
        o.userData.shakes = true;
        // Its cracks glow in the pair's own colour, so each needs its own material.
        o.traverse((c) => {
          const m = c as THREE.Mesh;
          if (!m.isMesh) return;
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          m.material = mat;
          d.cracks.push(mat);
        });
        d.hot.position.y = 0.2;
        d.mouth.add(o);
      }),
    );
  }

  /** `t` is how far through the tick we are, 0 to 1. */
  update(tick: number, t: number, time: number) {
    const now = Math.min(1, t);
    for (const d of this.drawn) {
      const wait = blowIn(tick, this.every, d.hole.phase);
      // Ticks since it last blew, and until it blows again. (The throw starts as the tick it blows on begins to be drawn.)
      const since = (wait === 0 ? 0 : this.every - wait) + now, left = wait === 0 ? this.every - now : wait - now;
      const rumble = left <= this.warn ? 1 - left / this.warn : 0, on = left <= this.warn;
      const blast = Math.max(0, 1 - since / 1.6);
      const shake = on ? 0.02 + rumble * 0.06 : 0;
      d.plain.position.set(Math.sin(time * 61) * shake, 0, Math.cos(time * 53) * shake);
      for (const o of d.mouth.children) if (o.userData.shakes) o.position.set(Math.sin(time * 61) * shake, o.position.y, Math.cos(time * 53) * shake);
      d.core.opacity = Math.min(1, 0.35 + rumble * 0.6 + blast);
      d.core.color.copy(d.color).multiplyScalar(0.8 + rumble * 1.6 + blast * 3);
      for (const c of d.cracks) c.emissive.copy(d.color).multiplyScalar(0.7 + rumble * 1.5 + blast * 2);
      d.plume.material.opacity = blast * 0.7;
      d.plume.scale.set(1, 0.25 + (1 - blast) * 0.75, 1);
      d.plume.position.y = 3 * d.plume.scale.y;
      d.puffs.forEach((p, i) => {
        // Puffs of dust and steam: small and quick in the rumble, thrown high by the blast.
        const k = (time * 1.4 + i / PUFFS) % 1, a = i * 2.4;
        const high = blast > 0 ? 5 : 1.6;
        p.position.set(Math.cos(a) * (0.5 + k * 0.7), 0.2 + k * high, Math.sin(a) * (0.5 + k * 0.7));
        p.scale.setScalar((0.6 + k * 1.3) * (blast > 0 ? 1.6 : 1));
        p.material.opacity = (1 - k) * Math.max(blast * 0.6, on ? 0.25 + rumble * 0.3 : 0);
      });
      const beat = on ? 0.5 + 0.5 * Math.sin(time * (8 + rumble * 10)) : 0;
      d.ring.opacity = on ? 0.95 : 0.35 + blast * 0.5;
      d.ring.color.copy(d.color).multiplyScalar(on ? 1.8 : 1);
      d.fill.material.opacity = on ? 0.2 + 0.25 * beat : blast * 0.35;
      d.dots.forEach((m, i) => {
        // The arc runs from the vent to the spot, as a chain of lights setting off one after another.
        const run = (time * 1.6 - i / DOTS) % 1;
        m.material.opacity = on ? 0.3 + 0.7 * Math.pow(1 - ((run + 1) % 1), 3) : 0;
      });
    }
  }
}
