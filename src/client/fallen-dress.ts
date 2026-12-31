// Part 3's fallen (server/fallen.ts), stand-in looks: the dark over every deck but the pools of light (the fallen's fire, each lit
// light), each deck's grate (bars when shut), the shaft with its hatch above (a plate: shut, open, or stuck open, tinted), the ladders
// (rungs), the sleeping lights (dim), and at the top the rail and the lamp that is never lit.

import * as THREE from "three";
import type { FallenView } from "../server/fallen.js";

export class FallenFx {
  readonly all = new THREE.Group();
  private at: (x: number, y: number) => readonly [number, number];
  private dark: THREE.InstancedMesh;
  private bars: THREE.InstancedMesh;
  private plates: THREE.Mesh[] = [];
  private sleepers: THREE.Mesh[] = [];
  private seen = "";
  private built = false;
  private m = new THREE.Matrix4();

  constructor(half: { w: number; h: number }, private w: number, private h: number) {
    this.at = (x, y) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
    this.dark = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.mat("#04060b", 0.7), w * h);
    this.bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 1.3, 0.12), new THREE.MeshLambertMaterial({ color: "#7c6a55" }), 64);
    for (const im of [this.dark, this.bars]) (im.count = 0), (im.frustumCulled = false), this.all.add(im);
  }

  private mat(color: string, opacity: number) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false });
  }

  private ladderPlates: THREE.Mesh[] = [];
  /** The things that never move: ladders, the fire, the rail, the lamp. */
  private build(v: FallenView) {
    this.built = true;
    const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, h: number, op = 1) => {
      const mesh = new THREE.Mesh(geo, this.mat(color, op));
      const [wx, wz] = this.at(x, y);
      mesh.position.set(wx, h, wz);
      this.all.add(mesh);
      return mesh;
    };
    v.decks.forEach((d, i) => {
      // The ladder on up (not on the top deck), and where the one from below comes up.
      if (i < v.decks.length - 1) add(new THREE.BoxGeometry(0.8, 0.06, 0.8), "#c8a46a", v.ladder.x, d.y0 + v.ladder.y, 0.06);
      // Its hatch (the lantern test): a plate over it while it is shut.
      if (i < v.decks.length - 1) (this.ladderPlates[i] = add(new THREE.BoxGeometry(1, 0.08, 1), "#4a4a52", v.ladder.x, d.y0 + v.ladder.y, 1.6)).visible = false;
      const up = v.ups[i];
      if (up) add(new THREE.BoxGeometry(0.8, 0.06, 0.8), "#9a8a6a", up.x, d.y0 + up.y, 0.06);
      // The lever beside the shaft.
      add(new THREE.CylinderGeometry(0.12, 0.12, 1, 8), "#d0b080", v.lever.x, d.y0 + v.lever.y, 1.2);
      // The hatch plate, over the shaft (not on the top deck).
      if (d.hatch) this.plates[i] = add(new THREE.BoxGeometry(0.9, 0.08, 3), "#555", v.shaft.x, d.y0 + v.shaft.rows[1]!, 1.6);
    });
    add(new THREE.CylinderGeometry(0.6, 0.8, 0.5, 12), "#ff9a40", v.fire.x, v.fire.y, 0.3);
    for (const r of v.rail) add(new THREE.BoxGeometry(0.2, 0.9, 0.9), "#8a7a66", r.x, r.y, 0.45);
    add(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 8), "#6a6a70", v.lamp.x, v.lamp.y, 0.8);
    add(new THREE.SphereGeometry(0.3, 12, 8), "#30343c", v.lamp.x, v.lamp.y, 1.7);
  }

  step(v: FallenView, time: number) {
    if (!this.built) this.build(v);
    const key = JSON.stringify([v.pools.map((p) => [Math.round(p.x), Math.round(p.y)]), v.decks.map((d) => d.grate)]);
    if (key !== this.seen) {
      this.seen = key;
      let n = 0;
      for (let y = 0; y < this.h; y++)
        for (let x = 0; x < this.w; x++) {
          if (v.pools.some((p) => Math.hypot(p.x - x, p.y - y) <= p.r)) continue;
          const [wx, wz] = this.at(x, y);
          this.dark.setMatrixAt(n++, this.m.makeTranslation(wx, 0.04, wz));
        }
      this.dark.count = n;
      this.dark.instanceMatrix.needsUpdate = true;
      let b = 0;
      v.decks.forEach((d) => {
        if (d.grate) return;
        for (const gy of [4, 5, 6])
          for (const off of [-0.3, 0, 0.3]) {
            const [wx, wz] = this.at(11, d.y0 + gy);
            this.bars.setMatrixAt(b++, this.m.makeTranslation(wx, 0.65, wz + off));
          }
      });
      this.bars.count = b;
      this.bars.instanceMatrix.needsUpdate = true;
    }
    this.ladderPlates.forEach((p, i) => p && (p.visible = !!v.ladderShut?.includes(i)));
    v.decks.forEach((d, i) => {
      const p = this.plates[i];
      if (!p) return;
      (p.material as THREE.MeshBasicMaterial).color.set(d.hatch === "stuck" ? "#a05a3a" : d.hatch === "open" ? "#6a8a5a" : "#4a4a52");
      p.visible = d.hatch !== "open";
    });
    // The sleeping lights: dim, breathing.
    const asleep = v.lights.filter((l) => l.asleep);
    asleep.forEach((l, i) => {
      let s = this.sleepers[i];
      if (!s) (s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), this.mat("#9fb8d8", 0.5))), this.all.add(s), (this.sleepers[i] = s);
      const [wx, wz] = this.at(l.x, l.y);
      s.position.set(wx, 0.4, wz);
      s.visible = true;
      (s.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.15 * Math.sin(time * 1.5 + i);
    });
    for (let i = asleep.length; i < this.sleepers.length; i++) this.sleepers[i]!.visible = false;
  }

  dispose() {
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
