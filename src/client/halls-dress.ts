// Part 3's growing halls (server/halls.ts), stand-in looks: the floor dark where the lamp's light doesn't lie and warm where it
// does, each rib's panels (a slab across a shut opening, a low frame round an open one), the eight beds (bare soil greening as they
// grow, ringed while the light is on them), the lamp, and the tender's household's window in the south side of the hull.

import * as THREE from "three";
import type { HallsView } from "../server/halls.js";

const WALL_H = 1.5;

export class HallsFx {
  readonly all = new THREE.Group();
  private at: (x: number, y: number) => readonly [number, number];
  private dark: THREE.InstancedMesh;
  private warm: THREE.InstancedMesh;
  private slab: THREE.InstancedMesh;
  private frame: THREE.InstancedMesh;
  private beds: { soil: THREE.Mesh; ring: THREE.Mesh }[] = [];
  private lamp: THREE.Mesh;
  private window: THREE.Mesh;
  private seen = "";
  private m = new THREE.Matrix4();

  constructor(half: { w: number; h: number }, private w: number, private h: number) {
    this.at = (x, y) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
    const tile = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.dark = new THREE.InstancedMesh(tile, this.mat("#05070c", 0.62), w * h);
    this.warm = new THREE.InstancedMesh(tile, this.mat("#ffcf80", 0.16), w * h);
    this.slab = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, WALL_H, 1), new THREE.MeshLambertMaterial({ color: "#6a5a48" }), 32);
    this.frame = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.18, 1.1), new THREE.MeshLambertMaterial({ color: "#8f7a5e" }), 32);
    for (const im of [this.dark, this.warm, this.slab, this.frame]) (im.count = 0), (im.frustumCulled = false), this.all.add(im);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), this.mat("#ffd890", 1));
    this.all.add(this.lamp);
    this.window = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.2), this.mat("#ffd890", 1));
    this.all.add(this.window);
  }

  private mat(color: string, opacity: number) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false });
  }

  step(v: HallsView, time: number) {
    const key = JSON.stringify([v.lit, v.openings.map((o) => (o.open ? 1 : 0))]);
    if (key !== this.seen) {
      this.seen = key;
      const lit = new Set<number>();
      for (const [y, x0, x1] of v.lit) for (let x = x0; x <= x1; x++) lit.add(y * this.w + x);
      let d = 0, l = 0;
      for (let y = 1; y < this.h - 1; y++)
        for (let x = 1; x < this.w - 1; x++) {
          const [wx, wz] = this.at(x, y);
          if (lit.has(y * this.w + x)) this.warm.setMatrixAt(l++, this.m.makeTranslation(wx, 0.03, wz));
          else this.dark.setMatrixAt(d++, this.m.makeTranslation(wx, 0.04, wz));
        }
      this.dark.count = d;
      this.warm.count = l;
      let s = 0, f = 0;
      for (const o of v.openings) {
        const [wx, wz] = this.at(o.x, o.y);
        if (o.open) this.frame.setMatrixAt(f++, this.m.makeTranslation(wx, 0.09, wz));
        else this.slab.setMatrixAt(s++, this.m.makeTranslation(wx, WALL_H / 2, wz));
      }
      this.slab.count = s;
      this.frame.count = f;
      for (const im of [this.dark, this.warm, this.slab, this.frame]) im.instanceMatrix.needsUpdate = true;
    }
    v.beds.forEach((b, i) => {
      let m = this.beds[i];
      if (!m) {
        const soil = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), this.mat("#5a4030", 1));
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 24).rotateX(-Math.PI / 2), this.mat("#ffe2a0", 0.9));
        const [wx, wz] = this.at(b.x, b.y);
        soil.position.set(wx, 0.07, wz);
        ring.position.set(wx, 0.08, wz);
        this.all.add(soil, ring);
        m = this.beds[i] = { soil, ring };
      }
      (m.soil.material as THREE.MeshBasicMaterial).color.set("#5a4030").lerp(new THREE.Color("#5fc05a"), b.grown);
      m.soil.scale.setScalar(b.grown >= 1 ? 1.1 : 1);
      m.ring.visible = b.lit && b.grown < 1;
      (m.ring.material as THREE.MeshBasicMaterial).opacity = 0.6 + 0.3 * Math.sin(time * 4 + i);
    });
    const [lx, lz] = this.at(v.lamp.x, v.lamp.y);
    this.lamp.position.set(lx, 1.2, lz);
    const lm = this.lamp.material as THREE.MeshBasicMaterial;
    lm.color.set(v.burning ? "#ffd890" : "#4a4038");
    this.lamp.scale.setScalar(v.burning ? 0.8 + 0.5 * v.ration + 0.04 * Math.sin(time * 5) : 0.7);
    const [wx, wz] = this.at(v.window.x, v.window.y);
    this.window.position.set(wx, 1.1, wz - 0.4);
    (this.window.material as THREE.MeshBasicMaterial).color.set(v.window.dark ? "#14161c" : "#ffd890");
  }

  dispose() {
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
