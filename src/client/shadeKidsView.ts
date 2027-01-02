// Bramble Mere's nightshade children (engine/shadeKids.ts): small blurred figures, darker than the wood, circling hand in
// hand, running and jumping. They never glide. Like every nightshade they are in one place and then the next, so their
// games go by in jerks, a few to a tick. They cast no shadow. One put out by a wisp is pulled up into smoke.

import * as THREE from "three";
import type { GameSnapshot } from "../engine/game.js";
import { KID_GAMES } from "../engine/shadeKids.js";

/** Jerks to a tick, how tall a child is (tiles), and how long one takes to go (s). */
const LOOK = { jerks: 3, tall: 2.15, fade: 1.5 };
type Pose = "ring" | "ring2" | "run1" | "run2" | "crouch" | "leap" | "lost";
type P = readonly [number, number];

/** Limbs as joints, in a box 128 wide and 160 tall with the feet at 146. `frock`: how far the hem flares. */
const POSES: Record<Pose, { head: P; chest: P; hip: P; limbs: P[][]; frock: number }> = {
  ring: { head: [64, 46], chest: [64, 76], hip: [64, 106], limbs: [[[60, 76], [40, 96], [14, 78]], [[68, 76], [88, 96], [114, 78]], [[58, 108], [52, 126], [50, 146]], [[70, 108], [78, 124], [90, 134]]], frock: 22 },
  ring2: { head: [60, 42], chest: [64, 72], hip: [67, 102], limbs: [[[60, 72], [38, 88], [14, 68]], [[68, 72], [90, 88], [114, 68]], [[62, 104], [48, 118], [40, 134]], [[72, 104], [76, 126], [74, 146]]], frock: 25 },
  run1: { head: [78, 44], chest: [70, 70], hip: [60, 100], limbs: [[[70, 72], [88, 84], [104, 72]], [[68, 72], [48, 80], [34, 96]], [[60, 102], [82, 112], [88, 138]], [[58, 102], [42, 118], [18, 120]]], frock: 16 },
  run2: { head: [76, 40], chest: [70, 66], hip: [62, 96], limbs: [[[70, 68], [58, 86], [74, 96]], [[68, 68], [84, 80], [72, 98]], [[62, 98], [66, 122], [56, 146]], [[62, 98], [80, 110], [66, 128]]], frock: 14 },
  crouch: { head: [66, 72], chest: [64, 96], hip: [60, 118], limbs: [[[64, 98], [46, 108], [34, 126]], [[64, 98], [82, 108], [92, 126]], [[58, 120], [80, 124], [66, 146]], [[60, 120], [46, 128], [54, 146]]], frock: 20 },
  leap: { head: [64, 36], chest: [64, 62], hip: [64, 92], limbs: [[[64, 64], [42, 46], [28, 22]], [[64, 64], [86, 46], [100, 22]], [[58, 94], [42, 106], [50, 124]], [[70, 94], [86, 106], [78, 124]]], frock: 26 },
  lost: { head: [64, 40], chest: [64, 70], hip: [64, 102], limbs: [[[64, 72], [44, 52], [50, 18]], [[64, 72], [84, 52], [78, 18]], [[58, 104], [56, 124], [52, 146]], [[70, 104], [72, 124], [76, 146]]], frock: 12 },
};

const made = new Map<string, THREE.CanvasTexture>();
/** A blurred child in one pose. Every other one wears a frock and has longer hair. */
export function child(pose: Pose, frock: boolean, flip: boolean): THREE.CanvasTexture {
  const key = `${pose}${frock}${flip}`, had = made.get(key);
  if (had) return had;
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 160;
  const c = cv.getContext("2d")!, p = POSES[pose];
  if (flip) (c.translate(128, 0), c.scale(-1, 1));
  c.lineCap = c.lineJoin = "round";
  const figure = () => {
    for (const [k, l] of p.limbs.entries()) {
      c.lineWidth = k < 2 ? 10 : 12;
      c.beginPath();
      c.moveTo(...l[0]!);
      c.quadraticCurveTo(...l[1]!, ...l[2]!);
      c.stroke();
    }
    c.lineWidth = 15;
    c.beginPath();
    c.moveTo(...p.head);
    c.lineTo(...p.chest);
    c.stroke();
    const [cx, cy] = p.chest, [hx, hy] = p.hip, hem = frock ? p.frock : 13, low = frock ? 18 : 8;
    c.beginPath();
    c.moveTo(cx - 12, cy - 8);
    c.lineTo(cx + 12, cy - 8);
    c.lineTo(hx + hem, hy + low);
    c.lineTo(hx - hem, hy + low);
    c.closePath();
    c.fill();
    c.beginPath();
    c.ellipse(p.head[0], p.head[1], 17, 18, 0, 0, Math.PI * 2);
    c.fill();
    if (frock) {
      c.beginPath();
      c.ellipse(p.head[0] - 4, p.head[1] + 10, 17, 17, 0.3, 0, Math.PI * 2);
      c.fill();
    }
  };
  // A cold haze round a dark heart, neither with an edge.
  c.filter = "blur(8px)";
  c.fillStyle = c.strokeStyle = "rgba(70,60,110,0.75)";
  figure();
  c.filter = "blur(3px)";
  c.fillStyle = c.strokeStyle = "#07050d";
  figure();
  // Their feet are hardly there.
  c.filter = "none";
  c.setTransform(1, 0, 0, 1, 0, 0);
  const thin = c.createLinearGradient(0, 118, 0, 154);
  thin.addColorStop(0, "rgba(0,0,0,0)");
  thin.addColorStop(1, "rgba(0,0,0,0.7)");
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = thin;
  c.fillRect(0, 108, 128, 52);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  made.set(key, t);
  return t;
}

interface Shown { s: THREE.Sprite; x: number; y: number; px: number; py: number; game: number; tick: number; flip: boolean }

export class KidsView3d {
  readonly root = new THREE.Group();
  private shown = new Map<number, Shown>();
  private going: { s: THREE.Sprite; puffs: THREE.Sprite[]; from: number; x: number; z: number }[] = [];
  private seen = -1;

  constructor(private toX: (x: number) => number, private toZ: (y: number) => number, private glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {}

  private sprite() {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    s.scale.set(LOOK.tall * 0.8, LOOK.tall, 1);
    this.root.add(s);
    return s;
  }

  update(snap: GameSnapshot, t: number, time: number) {
    const v = snap.kids;
    if (!v) return;
    if (snap.tick !== this.seen) {
      this.seen = snap.tick;
      const here = new Set<number>();
      for (const [id, x10, y10, game] of v.kids) {
        here.add(id);
        const x = x10 / 10, y = y10 / 10, o = this.shown.get(id);
        if (o) {
          (o.px = o.x), (o.py = o.y), (o.x = x), (o.y = y), (o.tick = snap.tick);
          if (Math.abs(o.x - o.px) > 0.05) o.flip = o.x < o.px;
        } else this.shown.set(id, { s: this.sprite(), x, y, px: x, py: y, game, tick: snap.tick, flip: id % 2 === 0 });
      }
      for (const [id, x, y] of v.faded) this.lose(this.shown.get(id), id, x / 10, y / 10, time);
      // The rest have simply gone: there, and then not.
      for (const [id, o] of this.shown)
        if (!here.has(id)) {
          this.drop(o.s);
          this.shown.delete(id);
        }
    }
    const jerk = Math.min(LOOK.jerks, Math.floor(Math.min(1, t) * LOOK.jerks) + 1), k = jerk / LOOK.jerks;
    for (const [id, o] of this.shown) {
      const beat = o.tick * LOOK.jerks + jerk, game = KID_GAMES[o.game]!, step = beat + id;
      let pose: Pose, up = 0;
      if (game === "jump") {
        const j = step % 4;
        pose = j === 0 ? "crouch" : j === 2 ? "leap" : j === 1 ? "leap" : "ring2";
        up = [0, 0.45, 0.8, 0.25][j]!;
      } else if (game === "run") pose = step % 2 ? "run1" : "run2";
      else (pose = step % 2 ? "ring" : "ring2"), (up = step % 2 ? 0 : 0.12);
      o.s.material.map = child(pose, id % 2 === 1, game === "run" && o.flip);
      // (Never quite the same strength from one jerk to the next.)
      o.s.material.opacity = 0.9 + 0.1 * Math.sin(beat * 2.3 + id);
      o.s.position.set(this.toX(o.px + (o.x - o.px) * k), LOOK.tall * 0.5 + up, this.toZ(o.py + (o.y - o.py) * k));
    }
    this.going = this.going.filter((g) => {
      const a = (time - g.from) / LOOK.fade;
      if (a >= 1 || a < 0) {
        [g.s, ...g.puffs].forEach((s) => this.drop(s));
        return false;
      }
      // Drawn up thin out of its own feet, and the smoke of it drifts off.
      g.s.scale.set(LOOK.tall * 0.8 * (1 - 0.7 * a * a), LOOK.tall * (1 + 0.7 * a), 1);
      g.s.position.set(g.x + Math.sin(time * 24) * 0.05, LOOK.tall * 0.62 + a * 2, g.z);
      g.s.material.opacity = (1 - a) ** 0.6;
      g.puffs.forEach((s, n) => {
        const w = n * 2.4, r = 0.2 + a * (0.9 + 0.3 * (n % 3));
        s.position.set(g.x + Math.cos(w + a) * r, 0.4 + (n % 4) * 0.35 + a * 1.6, g.z + Math.sin(w + a) * r);
        s.scale.setScalar(0.8 + a * 1.6);
        s.material.opacity = 0.8 * Math.sin(Math.PI * Math.min(1, a * 1.1 + 0.08));
      });
      return true;
    });
  }

  private lose(o: Shown | undefined, id: number, x: number, y: number, time: number) {
    const s = o?.s ?? this.sprite();
    this.shown.delete(id);
    s.material.map = child("lost", id % 2 === 1, false);
    // (Over the light of the wisp that did it, or that would hide it.)
    s.renderOrder = 6;
    const puffs = Array.from({ length: 9 }, (_, n) => {
      const p = this.glow(n % 3 ? "#1a1428" : "#4b4470", 0.6, 0);
      p.material.blending = THREE.NormalBlending;
      p.renderOrder = 5;
      this.root.add(p);
      return p;
    });
    this.going.push({ s, puffs, from: time, x: this.toX(x), z: this.toZ(y) });
  }

  private drop(s: THREE.Sprite) {
    this.root.remove(s);
    s.material.dispose();
  }
}
