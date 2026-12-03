// Part 2's day walk between runs 5 and 6 (server/daywalk.ts), dressed with STAND-INS until the maps thread's four
// stretches land: plain blocks for the things by the road (the marker post, the far thread of light and the beacon
// tower seen from the rise, a hooded lamp, the loaded cart, the small hood on its hook, the sign), the dead brazier,
// and the shapes that stand at the far end of the unlamped path. A ring on the ground marks a thing a tap still answers.
// World units are tiles, the origin at the board's middle, x east and z south.

import * as THREE from "three";
import { DAYWALK, DAYWALK_HOUSES, pathY, roadY, type Stretch } from "../engine/daywalk.js";
import type { StoryView } from "../engine/protocol.js";

type Walk = NonNullable<StoryView["daywalk"]>;

/** The look's numbers (the build's). */
export const DAYWALK_LOOK = {
  /** Tiles on the screen's short side: the eye goes with him. */
  viewSpan: 22,
  /** The stand-in road: packed earth a shade paler than the land, three tiles wide; the side path one. */
  road: { color: "#b9b09c", path: "#a39a88", land: "#8f8672", dusk: "#7a6c62" },
  ring: { color: "#ffe2a0", r: 0.75, pulse: 0.25, sec: 1.6 },
  shape: { color: "#07060c", opacity: 0.88, w: 0.8, h: 1.9, sway: 0.05, ease: 2.5 },
  cold: { color: "#9cc4ff" },
};

const box = (w: number, h: number, d: number, color: string, y = h / 2, emissive?: string) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...(emissive ? { emissive, emissiveIntensity: 1.6 } : {}) }));
  m.position.y = y;
  return m;
};

function thing(kind: string): THREE.Group {
  const g = new THREE.Group();
  if (kind === "post") g.add(box(0.14, 1.7, 0.14, "#6b6257"), Object.assign(box(0.9, 0.1, 0.1, "#6b6257", 1.5)), Object.assign(box(0.1, 0.1, 0.9, "#6b6257", 1.3)));
  else if (kind === "thread") {
    // Far off: a thin bright line going up, a walled smudge at its foot.
    const line = box(0.06, 9, 0.06, "#fff2c8", 4.5, "#ffe9a8");
    g.add(line, box(1.6, 0.35, 0.5, "#4a4650", 0.18));
  } else if (kind === "tower") g.add(box(0.7, 2.6, 0.7, "#3c3840"), box(0.9, 0.5, 0.9, "#ffb050", 2.85, "#ff9a30"));
  else if (kind === "lamp") g.add(box(0.12, 1.5, 0.12, "#3a3a40"), box(0.42, 0.5, 0.42, "#8a7a62", 1.7));
  else if (kind === "cart") g.add(box(1.5, 0.5, 0.9, "#6a5038", 0.55), box(1.1, 0.5, 0.7, "#8c8068", 1.0), box(0.12, 0.6, 1.1, "#2c2620", 0.3));
  else if (kind === "hook") g.add(box(0.08, 1.1, 0.08, "#4a4038"), box(0.3, 0.36, 0.3, "#7c7c80", 0.95));
  else if (kind === "sign") {
    const post = box(0.14, 1.5, 0.14, "#5a4a3a");
    post.rotation.z = 0.12;
    const board = box(1.1, 0.6, 0.08, "#8a7458", 1.35);
    board.rotation.z = 0.12;
    g.add(post, board);
  }
  return g;
}

export class DaywalkFx {
  readonly all = new THREE.Group();
  private things = new Map<string, { root: THREE.Group; ring: THREE.Mesh }>();
  private shapes: { root: THREE.Mesh; at: THREE.Vector3 }[] = [];
  private brazier: THREE.Group | null = null;
  private last = 0;

  constructor(n: Stretch) {
    const L = DAYWALK_LOOK.road, hw = DAYWALK.w / 2, hh = DAYWALK.h / 2;
    const strip = (x: number, y: number, w: number, d: number, color: string) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x + 0.5 - hw, 0.07, y + 0.5 - hh);
      m.receiveShadow = true;
      this.all.add(m);
    };
    // The land: one flat sheet of dry earth over the theme's floor, until the maps thread's ground is in.
    const land = new THREE.Mesh(new THREE.PlaneGeometry(DAYWALK.w + 60, DAYWALK.h + 60), new THREE.MeshStandardMaterial({ color: n === 4 ? L.dusk : L.land, roughness: 1 }));
    land.rotation.x = -Math.PI / 2;
    land.position.y = 0.05;
    land.receiveShadow = true;
    this.all.add(land);
    for (let x = 0; x < DAYWALK.w; x++) strip(x, roadY(n, x), 1.02, 3, L.color);
    // The hamlet's houses: plain blocks with a darker roof and an open doorway toward the lane.
    if (n === 3)
      for (const [hx, hy] of DAYWALK_HOUSES) {
        const h = new THREE.Group(), south = hy > roadY(3, hx);
        h.add(box(5, 2.3, 3, "#7c7468"), box(5.3, 0.35, 3.3, "#4a443e", 2.45), Object.assign(box(0.9, 1.6, 0.1, "#1a1614", 0.8), {}));
        h.children[2]!.position.z = south ? -1.5 : 1.5;
        h.position.set(hx + 0.5 - hw, 0, hy + 0.5 - hh);
        this.all.add(h);
      }
    if (n === 4) for (let i = 1; i <= DAYWALK.fork.len + DAYWALK.fork.wall; i++) strip(DAYWALK.fork.x + i, pathY(Math.min(i, DAYWALK.fork.len)), 1.02, 1.4, L.path);
  }

  step(o: { w: Walk; half: { w: number; h: number }; time: number }) {
    const { w, half, time } = o, L = DAYWALK_LOOK, dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    for (const t of w.things) {
      let e = this.things.get(t.id);
      if (!e) {
        const root = thing(t.kind);
        root.position.set(t.x + 0.5 - half.w, 0, t.y + 0.5 - half.h);
        const ring = new THREE.Mesh(new THREE.RingGeometry(L.ring.r * 0.82, L.ring.r, 40), new THREE.MeshBasicMaterial({ color: L.ring.color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2;
        // The far things stand past the rise's edge: their ring lies where he can stand and tap.
        ring.position.set(0, 0.09, t.kind === "thread" || t.kind === "tower" ? 1 : 0);
        root.add(ring);
        this.all.add(root);
        this.things.set(t.id, (e = { root, ring }));
      }
      e.ring.visible = !!t.live;
      const k = 1 + L.ring.pulse * (0.5 + 0.5 * Math.sin((time / L.ring.sec) * Math.PI * 2));
      e.ring.scale.setScalar(k);
    }
    // The shapes: dark slabs, one per spot, easing to wherever the view has them (they step back as she comes).
    while (this.shapes.length < w.shapes.length) {
      const s = w.shapes[this.shapes.length]!, S = L.shape;
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(S.w / 2, Math.max(0.1, S.h * s.h - S.w), 4, 10), new THREE.MeshBasicMaterial({ color: S.color, transparent: true, opacity: S.opacity, depthWrite: false }));
      const at = new THREE.Vector3(s.x + 0.5 - half.w, (S.h * s.h) / 2, s.y + 0.5 - half.h);
      m.position.copy(at);
      this.all.add(m);
      this.shapes.push({ root: m, at });
    }
    this.shapes.forEach((s, i) => {
      const v = w.shapes[i];
      s.root.visible = !!v;
      if (!v) return;
      s.at.set(v.x + 0.5 - half.w, s.at.y, v.y + 0.5 - half.h);
      s.root.position.lerp(s.at, Math.min(1, dt * L.shape.ease));
      s.root.rotation.z = Math.sin(time * 0.7 + i * 1.9) * L.shape.sway;
    });
    if (w.brazier && !this.brazier) {
      const g = new THREE.Group();
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.5, 0.6, 16), new THREE.MeshStandardMaterial({ color: "#3a3430", roughness: 0.95 }));
      bowl.position.y = 0.6;
      g.add(bowl, box(0.5, 0.3, 0.5, "#2a2624", 0.15));
      g.position.set(w.brazier.x + 0.5 - half.w, 0, w.brazier.y + 0.5 - half.h);
      this.all.add(g);
      this.brazier = g;
    }
  }

  dispose() {
    this.all.parent?.remove(this.all);
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
