// Wildlife: small creatures that drift about a map for the look of it. They are drawn on this
// device only, never touch the rules, and the lower Performance steps leave them out entirely.
// One caught in an offspring's or a fist's blast is gone for the round: it fades out as a short
// trail of pale after-images.

import * as THREE from "three";
import { Board, Mover, pt } from "../engine/board.js";

/** What a map keeps. `fly` creatures are drawn in code; walkers wait on their models. */
export const WILDLIFE: Record<string, { butterflies: number }> = {
  "thornwood-maze": { butterflies: 26 },
};

const LOOK = { speed: 1.3, rest: [1.5, 5], roam: 5, height: 0.55, fade: 0.9, ghosts: 4, tints: ["#fff4d6", "#cfe6ff", "#ffc98a", "#e8d2ff"] };

interface Critter {
  root: THREE.Group;
  wings: [THREE.Mesh, THREE.Mesh];
  /** Where it is and where it's heading, in tiles. */
  x: number; y: number; tx: number; ty: number;
  restUntil: number;
  phase: number;
  face: number;
}

interface Ghost { root: THREE.Group; mat: THREE.MeshBasicMaterial; born: number; lag: number; }

export class Wildlife {
  private group = new THREE.Group();
  private critters: Critter[] = [];
  private ghosts: Ghost[] = [];
  private last = -1;
  private wing: THREE.BufferGeometry;
  private mats: THREE.MeshBasicMaterial[];
  private seed = 1;

  constructor(private scene: THREE.Scene, private board: Board, id: string, private place: (x: number, y: number) => THREE.Vector3) {
    const want = WILDLIFE[id]?.butterflies ?? 0;
    this.wing = new THREE.BufferGeometry();
    // One wing: a small kite hinged on its inner edge (x = 0).
    this.wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.1, 0.2, 0, -0.16, 0.17, 0, 0.1, 0, 0, 0.09], 3));
    this.wing.setIndex([0, 1, 2, 0, 2, 3]);
    this.mats = LOOK.tints.map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false }));
    for (let k = 0; k < want * 30 && this.critters.length < want; k++) {
      const x = Math.floor(this.rnd() * board.width), y = Math.floor(this.rnd() * board.height);
      if (!this.open(x, y)) continue;
      const root = new THREE.Group();
      const mat = this.mats[this.critters.length % this.mats.length]!;
      const a = new THREE.Mesh(this.wing, mat), b = new THREE.Mesh(this.wing, mat);
      b.scale.x = -1;
      root.add(a, b);
      this.group.add(root);
      this.critters.push({ root, wings: [a, b], x, y, tx: x, ty: y, restUntil: this.rnd() * 3, phase: this.rnd() * 9, face: this.rnd() * 6.28 });
    }
    scene.add(this.group);
  }

  private rnd() {
    const v = Math.sin(this.seed++ * 127.1) * 43758.5453;
    return v - Math.floor(v);
  }

  private open(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.board.width && y < this.board.height && this.board.passable(pt(x, y), Mover.Walker);
  }

  /** Each living creature's tile and drawing, for the maze's blocked sight to hide. */
  each(fn: (x: number, y: number, o: THREE.Object3D) => void) {
    for (const c of this.critters) fn(c.x, c.y, c.root);
  }

  /** A blast: every creature inside it is gone, leaving after-images that fade. */
  blast(inside: (x: number, y: number) => boolean, time: number) {
    this.critters = this.critters.filter((c) => {
      if (!inside(Math.round(c.x), Math.round(c.y))) return true;
      this.group.remove(c.root);
      for (let i = 0; i < LOOK.ghosts; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
        const root = c.root.clone();
        root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat; });
        // Each copy hangs a little further back along the way it was flying.
        root.position.x -= Math.cos(c.face) * 0.16 * i;
        root.position.z -= Math.sin(c.face) * 0.16 * i;
        root.scale.setScalar(1 + i * 0.12);
        this.group.add(root);
        this.ghosts.push({ root, mat, born: time, lag: i * 0.09 });
      }
      return false;
    });
  }

  update(time: number) {
    const dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    for (const c of this.critters) {
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
      const resting = d < 0.05;
      if (resting) {
        if (!c.restUntil) c.restUntil = time + LOOK.rest[0]! + this.rnd() * (LOOK.rest[1]! - LOOK.rest[0]!);
        else if (time >= c.restUntil) {
          // Pick a spot a few tiles off that it can reach in a straight line over open ground.
          for (let k = 0; k < 6; k++) {
            const a = this.rnd() * 6.28, r = 1.5 + this.rnd() * LOOK.roam;
            const tx = Math.round(c.x + Math.cos(a) * r), ty = Math.round(c.y + Math.sin(a) * r);
            let ok = this.open(tx, ty);
            for (let s = 0.5; ok && s < r; s += 0.5) ok = this.open(Math.round(c.x + ((tx - c.x) * s) / r), Math.round(c.y + ((ty - c.y) * s) / r));
            if (ok) {
              c.tx = tx; c.ty = ty; c.restUntil = 0;
              break;
            }
          }
          if (c.restUntil) c.restUntil = time + 1;
        }
      } else {
        const step = Math.min(d, LOOK.speed * dt);
        c.x += (dx / d) * step;
        c.y += (dy / d) * step;
        c.face = Math.atan2(dy, dx);
      }
      const p = this.place(c.x, c.y);
      const bob = Math.sin(time * 3.1 + c.phase) * 0.12, sway = resting ? 0 : Math.sin(time * 5.3 + c.phase) * 0.14;
      c.root.position.set(p.x - Math.sin(c.face) * sway, p.y + (resting ? 0.08 : LOOK.height + bob), p.z + Math.cos(c.face) * sway);
      c.root.rotation.y = -c.face + Math.PI / 2;
      // Wings beat fast in flight and open and close slowly at rest.
      const flap = resting ? 0.5 + Math.sin(time * 2 + c.phase) * 0.45 : Math.abs(Math.sin(time * 22 + c.phase)) * 1.25;
      c.wings[0].rotation.z = flap;
      c.wings[1].rotation.z = -flap;
    }
    this.ghosts = this.ghosts.filter((g) => {
      const k = (time - g.born - g.lag) / LOOK.fade;
      if (k >= 1) {
        this.group.remove(g.root);
        g.mat.dispose();
        return false;
      }
      g.mat.opacity = k < 0 ? 0 : 0.85 * (1 - k) * (1 - k);
      g.root.position.y += dt * 0.25;
      return true;
    });
  }

  dispose() {
    this.scene.remove(this.group);
    this.wing.dispose();
    for (const m of this.mats) m.dispose();
    for (const g of this.ghosts) g.mat.dispose();
  }
}
