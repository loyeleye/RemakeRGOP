// Wildlife: small creatures that drift about a map for the look of it. They are drawn on this
// device only, never touch the rules, and the lower Performance steps leave them out entirely.
// One caught in an offspring's or a fist's blast is gone for the round: it fades out as a short
// trail of pale after-images.

import * as THREE from "three";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Board, Mover, pt } from "../engine/board.js";

/**
 * How one modelled animal moves. Speeds are tiles a second; `far` keeps it to the map's outskirts.
 * Every model is rigged, but only a `rig` animal plays its own "move" and "idle" clips: the ones big
 * enough, or long enough, for it to show. The small ones hop and bob as a whole, which costs nothing.
 */
interface Kind { speed: number; gait: "hop" | "sway" | "wiggle" | "walk" | "flutter"; lift: number; beat: number; roam: number; rest: [number, number]; far?: boolean; rig?: boolean; }
const KINDS: Record<string, Kind> = {
  squirrel: { speed: 2.2, gait: "hop", lift: 0.16, beat: 11, roam: 6, rest: [1, 4] },
  chickadee: { speed: 1.2, gait: "hop", lift: 0.08, beat: 14, roam: 3, rest: [1, 3] },
  "tree-frog": { speed: 1.4, gait: "hop", lift: 0.22, beat: 6, roam: 3, rest: [3, 8] },
  "box-turtle": { speed: 0.25, gait: "sway", lift: 0, beat: 5, roam: 3, rest: [4, 10] },
  "ash-moth": { speed: 1.1, gait: "flutter", lift: 0.6, beat: 3, roam: 5, rest: [2, 6] },
  salamander: { speed: 1.3, gait: "wiggle", lift: 0, beat: 12, roam: 4, rest: [3, 8] },
  "kangaroo-rat": { speed: 2.4, gait: "hop", lift: 0.2, beat: 12, roam: 5, rest: [2, 6] },
  gecko: { speed: 1.8, gait: "wiggle", lift: 0, beat: 16, roam: 3, rest: [3, 9] },
  snake: { speed: 0.4, gait: "walk", lift: 0, beat: 2, roam: 3, rest: [3, 8], rig: true },
  verdin: { speed: 1.2, gait: "hop", lift: 0.08, beat: 14, roam: 3, rest: [1, 3] },
  camel: { speed: 1.1, gait: "walk", lift: 0, beat: 4, roam: 6, rest: [5, 14], far: true, rig: true },
  "snowshoe-hare": { speed: 2.4, gait: "hop", lift: 0.24, beat: 9, roam: 6, rest: [2, 7] },
  ptarmigan: { speed: 1, gait: "hop", lift: 0.06, beat: 12, roam: 3, rest: [2, 5] },
  lemming: { speed: 1.6, gait: "hop", lift: 0.07, beat: 15, roam: 3, rest: [1, 4] },
  reindeer: { speed: 1.1, gait: "walk", lift: 0, beat: 4.5, roam: 6, rest: [5, 14], far: true, rig: true },
  "dall-sheep": { speed: 1, gait: "walk", lift: 0, beat: 5, roam: 5, rest: [5, 14], far: true, rig: true },
};

/** What a map keeps: butterflies drawn in code, and how many of each modelled animal. */
export const WILDLIFE: Record<string, { butterflies?: number; animals?: Record<string, number> }> = {
  "thornwood-maze": { butterflies: 26, animals: { squirrel: 6, chickadee: 9, "tree-frog": 6, "box-turtle": 4 } },
  "ember-road": { animals: { "ash-moth": 14, salamander: 8 } },
  "six-hearths": { animals: { "kangaroo-rat": 8, gecko: 8, snake: 4, verdin: 9, camel: 4 } },
  "aqueduct-courts": { animals: { "snowshoe-hare": 8, ptarmigan: 8, lemming: 8, reindeer: 4, "dall-sheep": 4 } },
};

const LOOK = { speed: 1.3, rest: [1.5, 5], roam: 5, height: 0.55, fade: 0.9, ghosts: 4, tints: ["#fff4d6", "#cfe6ff", "#ffc98a", "#e8d2ff"] };

interface Critter {
  root: THREE.Group;
  /** A butterfly's two wings; a modelled animal has its kind instead. */
  wings?: [THREE.Mesh, THREE.Mesh];
  kind?: Kind;
  /** Where it is and where it's heading, in tiles. */
  x: number; y: number; tx: number; ty: number;
  restUntil: number;
  phase: number;
  face: number;
  restFor?: number;
  /** A `rig` animal: its mixer, its two loops, and which one is playing. */
  mixer?: THREE.AnimationMixer;
  move?: THREE.AnimationAction;
  idle?: THREE.AnimationAction;
  moving?: boolean;
}

interface Ghost { root: THREE.Object3D; mat: THREE.MeshBasicMaterial; born: number; lag: number; }

export class Wildlife {
  private group = new THREE.Group();
  private critters: Critter[] = [];
  private ghosts: Ghost[] = [];
  private last = -1;
  private wing: THREE.BufferGeometry;
  private mats: THREE.MeshBasicMaterial[];
  private seed = 1;

  constructor(private scene: THREE.Scene, private board: Board, id: string, private place: (x: number, y: number) => THREE.Vector3, model: (name: string, use: (o: THREE.Object3D, clips: THREE.AnimationClip[]) => void) => void) {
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
    // Modelled animals. The big ones keep to the outskirts: the walkable ground farthest from the middle.
    const cx = board.width / 2, cy = board.height / 2;
    const reach = (x: number, y: number) => Math.hypot((x - cx) / cx, (y - cy) / cy);
    const all: number[] = [];
    for (let y = 0; y < board.height; y++) for (let x = 0; x < board.width; x++) if (this.open(x, y)) all.push(reach(x, y));
    all.sort((a, b) => a - b);
    this.farFrom = all[Math.floor(all.length * 0.86)] ?? 0;
    for (const [name, count] of Object.entries(WILDLIFE[id]?.animals ?? {})) {
      const kind = KINDS[name];
      if (!kind) continue;
      const spots: [number, number][] = [];
      for (let k = 0; k < count * 400 && spots.length < count; k++) {
        const x = Math.floor(this.rnd() * board.width), y = Math.floor(this.rnd() * board.height);
        if (this.open(x, y) && (!kind.far || reach(x, y) >= this.farFrom)) spots.push([x, y]);
      }
      for (const [x, y] of spots)
        model(name, (o, clips) => {
          if (this.gone) return;
          const root = new THREE.Group();
          root.add(o);
          this.group.add(root);
          const c: Critter = { root, kind, x, y, tx: x, ty: y, restUntil: 0.01 + this.rnd() * 6, phase: this.rnd() * 9, face: this.rnd() * 6.28 };
          const move = clips.find((a) => a.name === "move"), idle = clips.find((a) => a.name === "idle");
          if (kind.rig && move && idle) {
            c.mixer = new THREE.AnimationMixer(o);
            c.move = c.mixer.clipAction(move);
            c.idle = c.mixer.clipAction(idle);
            c.idle.play();
            // Not every camel chews in step.
            c.mixer.setTime(this.rnd() * 5);
          }
          this.critters.push(c);
        });
    }
    scene.add(this.group);
  }
  private farFrom = 0;
  private gone = false;

  private rnd() {
    const v = Math.sin(this.seed++ * 127.1) * 43758.5453;
    return v - Math.floor(v);
  }

  private open(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.board.width && y < this.board.height && this.board.passable(pt(x, y), Mover.Walker);
  }

  private far(x: number, y: number) {
    const cx = this.board.width / 2, cy = this.board.height / 2;
    return Math.hypot((x - cx) / cx, (y - cy) / cy) >= this.farFrom;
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
        const root = skeletonClone(c.root);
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
        if (!c.restUntil) c.restUntil = time + (c.restFor ?? LOOK.rest[0]! + this.rnd() * (LOOK.rest[1]! - LOOK.rest[0]!));
        else if (time >= c.restUntil) {
          // Pick a spot a few tiles off that it can reach in a straight line over open ground.
          const roam = c.kind ? c.kind.roam : LOOK.roam;
          for (let k = 0; roam > 0 && k < 6; k++) {
            const a = this.rnd() * 6.28, r = 1.5 + this.rnd() * roam;
            const tx = Math.round(c.x + Math.cos(a) * r), ty = Math.round(c.y + Math.sin(a) * r);
            let ok = this.open(tx, ty) && (!c.kind?.far || this.far(tx, ty));
            for (let s = 0.5; ok && s < r; s += 0.5) ok = this.open(Math.round(c.x + ((tx - c.x) * s) / r), Math.round(c.y + ((ty - c.y) * s) / r));
            if (ok) {
              c.tx = tx; c.ty = ty; c.restUntil = 0;
              break;
            }
          }
          if (c.restUntil) c.restUntil = time + 1;
          else if (c.kind) c.restFor = c.kind.rest[0] + this.rnd() * (c.kind.rest[1] - c.kind.rest[0]);
        }
      } else {
        const step = Math.min(d, (c.kind ? c.kind.speed : LOOK.speed) * dt);
        c.x += (dx / d) * step;
        c.y += (dy / d) * step;
        c.face = Math.atan2(dy, dx);
      }
      const p = this.place(c.x, c.y);
      if (c.mixer) {
        // A rigged animal walks, slithers or grazes with its own bones; the game only moves and turns it.
        if (c.moving !== !resting) {
          c.moving = !resting;
          const to = resting ? c.idle! : c.move!, from = resting ? c.move! : c.idle!;
          to.reset().play();
          from.crossFadeTo(to, 0.3, false);
        }
        c.mixer.update(dt);
        c.root.position.set(p.x, p.y, p.z);
        // Turn over a moment, so a camel does not snap round.
        let turn = -c.face - c.root.rotation.y;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        c.root.rotation.y += turn * Math.min(1, dt * 5);
        continue;
      }
      if (c.kind) {
        // A small animal: its whole body hops, bobs or wiggles. Its bones stay at rest.
        const k = c.kind, beat = time * k.beat + c.phase;
        let up = 0, turn = 0, squash = k.gait === "walk" ? 1 : 1 + Math.sin(time * 1.7 + c.phase) * 0.025;
        if (k.gait === "flutter") up = resting ? 0 : k.lift + Math.sin(beat) * 0.12;
        else if (k.gait === "wiggle") turn = (resting ? 0.04 : 0.22) * Math.sin(beat);
        else if (!resting) {
          up = Math.abs(Math.sin(beat)) * k.lift;
          if (k.gait === "hop") squash = 0.92 + Math.abs(Math.sin(beat)) * 0.14;
          if (k.gait === "sway") turn = Math.sin(beat) * 0.08;
        }
        c.root.position.set(p.x, p.y + up, p.z);
        c.root.rotation.y = -c.face + turn;
        c.root.scale.set(1, squash, 1);
        continue;
      }
      const bob = Math.sin(time * 3.1 + c.phase) * 0.12, sway = resting ? 0 : Math.sin(time * 5.3 + c.phase) * 0.14;
      c.root.position.set(p.x - Math.sin(c.face) * sway, p.y + (resting ? 0.08 : LOOK.height + bob), p.z + Math.cos(c.face) * sway);
      c.root.rotation.y = -c.face + Math.PI / 2;
      // Wings beat fast in flight and open and close slowly at rest.
      const flap = resting ? 0.5 + Math.sin(time * 2 + c.phase) * 0.45 : Math.abs(Math.sin(time * 22 + c.phase)) * 1.25;
      c.wings![0].rotation.z = flap;
      c.wings![1].rotation.z = -flap;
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
    this.gone = true;
    this.scene.remove(this.group);
    this.wing.dispose();
    for (const m of this.mats) m.dispose();
    for (const g of this.ghosts) g.mat.dispose();
  }
}
