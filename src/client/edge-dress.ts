// Part 3's edge watch (server/edge.ts), stand-in looks: each outer lamp's level as a bar laid on the ground beside its post (it
// fills northward, out toward the dark) with its two plain marks,
// and the warnings. Over the top mark, a pair of eyes far out on the dark ground turns toward that lamp; under the low mark, a cold
// strip on the ground to the next lamp. Both brighten as the 10 s run out.

import * as THREE from "three";
import type { EdgeView } from "../server/edge.js";

const H = 3;

export class EdgeFx {
  readonly all = new THREE.Group();
  private lamps: { bar: THREE.Mesh; fill: THREE.Mesh; eyes: THREE.Group; cold: THREE.Mesh }[] = [];
  private at: (x: number, y: number) => readonly [number, number];

  constructor(half: { w: number; h: number }) {
    this.at = (x, y) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
  }

  private mat(color: string, opacity: number) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false });
  }

  private make(l: EdgeView["lamps"][number]) {
    // Laid flat: the group's local y runs north on the ground (from just south of the post).
    const g = new THREE.Group();
    const [x, z] = this.at(l.x, l.y);
    g.position.set(x + 0.9, 0.05, z + 0.5);
    g.rotation.x = -Math.PI / 2;
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.6, H), this.mat("#2a2520", 0.9));
    bar.position.y = H / 2;
    g.add(bar);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1), this.mat("#f0c070", 0.95));
    fill.position.z = 0.005;
    g.add(fill);
    // The two marks: plain lines across the bar, no writing.
    for (const m of [l.low, l.top]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.09), this.mat("#f3ead8", 0.95));
      line.position.set(0, (m / l.most) * H, 0.01);
      g.add(line);
    }
    this.all.add(g);
    // The eyes, far out on the dark ground north of the lamp.
    const eyes = new THREE.Group();
    for (const dx of [-0.4, 0.4]) {
      const e = new THREE.Mesh(new THREE.CircleGeometry(0.26, 16), this.mat("#9fd8ff", 0));
      e.position.set(dx, 0, 0);
      eyes.add(e);
    }
    eyes.position.set(x, 0.9, z - 6);
    eyes.visible = false;
    this.all.add(eyes);
    // The cold strip, from this lamp halfway to each neighbour.
    const cold = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.4), this.mat("#7fb6e0", 0));
    cold.rotation.x = -Math.PI / 2;
    cold.position.set(x, 0.03, z + 1);
    cold.visible = false;
    this.all.add(cold);
    return { bar, fill, eyes, cold };
  }

  step(v: EdgeView, time: number) {
    v.lamps.forEach((l, i) => {
      const m = (this.lamps[i] ??= this.make(l));
      const k = Math.max(0.01, l.level / l.most);
      m.fill.scale.y = k * H;
      m.fill.position.y = (k * H) / 2;
      const fm = m.fill.material as THREE.MeshBasicMaterial;
      fm.color.set(l.state === "over" ? "#ff8a5a" : l.state === "low" ? "#8aa6c0" : "#f0c070");
      const w = l.warn ?? 0, pulse = 0.5 + 0.5 * Math.sin(time * (4 + w * 8));
      m.eyes.visible = l.state === "over";
      if (m.eyes.visible) {
        // Turned toward the lamp: the pair faces the lamp and comes a little nearer as the warning runs on.
        const [, z] = this.at(l.x, l.y);
        m.eyes.position.z = z - 6 + w * 2;
        m.eyes.children.forEach((e) => ((e as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.5 * w);
        m.eyes.lookAt(m.eyes.position.x, 0.9, z);
      }
      m.cold.visible = l.state === "low";
      if (m.cold.visible) (m.cold.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.25 * w * pulse;
    });
  }

  dispose() {
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
