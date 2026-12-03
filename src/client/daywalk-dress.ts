// Part 2's day walk between runs 5 and 6 (server/daywalk.ts), on the maps thread's four boards (engine/daywalk-boards.ts)
// and dressed plainly until they dress them: the ground painted tile by tile (road, yard, side path, the dark ground
// past the sign), the hamlet's houses as low blocks with their doorways open, cold lamp posts along the lane, plain
// blocks for the things by the road, and the shapes that stand at the far end of the unlamped path. A ring on the
// ground marks a thing a tap still answers. World units are tiles, the origin at the board's middle, x east and z south.

import * as THREE from "three";
import { DAYWALK_THINGS, walkPieces, walkSize, type Stretch } from "../engine/daywalk.js";
import { WALK_BOARDS } from "../engine/daywalk-boards.js";
import type { StoryView } from "../engine/protocol.js";

type Walk = NonNullable<StoryView["daywalk"]>;

/** The look's numbers (the build's). */
export const DAYWALK_LOOK = {
  /** Tiles on the screen's short side: the eye goes with him. */
  viewSpan: 22,
  /** The ground: the road's packed earth a shade paler than the land, the side path, the hamlet's yard, the dark ground past the sign; the land at dusk (stretch 4). */
  road: { color: "#b9b09c", path: "#a39a88", yard: "#9a917e", dark: "#2b2733", land: "#8f8672", dusk: "#7a6c62", duskRoad: "#a2978a" },
  /** A house: its walls' height and its roof's (low, so a doorway on its far side still shows who stands in it). */
  house: { wall: 1.3, roof: 0.2, color: "#7c7468", roofColor: "#5c544a" },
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
  private last = 0;

  constructor(n: Stretch) {
    const L = DAYWALK_LOOK.road, H = DAYWALK_LOOK.house, { w: W, h: Hh } = walkSize(n), hw = W / 2, hh = Hh / 2, rows = WALK_BOARDS[n].rows;
    const mats = new Map<string, THREE.MeshStandardMaterial>();
    const mat = (color: string) => mats.get(color) ?? (mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })), mats.get(color)!);
    /** A flat strip over tiles x0..x1 of row y. */
    const strip = (x0: number, x1: number, y: number, color: string) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 1.02, 1.02), mat(color));
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1 + 1) / 2 - hw, 0.07, y + 0.5 - hh);
      m.receiveShadow = true;
      this.all.add(m);
    };
    // The land: one flat sheet of dry earth over the theme's floor.
    const land = new THREE.Mesh(new THREE.PlaneGeometry(W + 60, Hh + 60), new THREE.MeshStandardMaterial({ color: n === 4 ? L.dusk : L.land, roughness: 1 }));
    land.rotation.x = -Math.PI / 2;
    land.position.y = 0.05;
    land.receiveShadow = true;
    this.all.add(land);
    // The road, the yard, the side path and the dark ground, a strip for each run of tiles.
    const paint: Record<string, string> = { r: n === 4 ? L.duskRoad : L.color, l: n === 4 ? L.duskRoad : L.color, y: L.yard, c: L.yard, p: L.path, S: L.path, x: L.dark };
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; ) {
        const c = paint[row[x]!];
        let x1 = x;
        while (x1 + 1 < row.length && paint[row[x1 + 1]!] === c) x1++;
        if (c) strip(x, x1, y, c);
        x = x1 + 1;
      }
    });
    // The hamlet's houses: low blocks, row by row, so a doorway is a gap somebody can stand in.
    const { houses, lamps } = walkPieces(n);
    for (const [x0, y0, x1, y1] of houses)
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; ) {
          if (rows[y]![x] !== "H") { x++; continue; }
          let xe = x;
          while (xe + 1 <= x1 && rows[y]![xe + 1] === "H") xe++;
          const wall = box(xe - x + 1, H.wall, 1, H.color), roof = box(xe - x + 1, H.roof, 1, H.roofColor, H.wall + H.roof / 2);
          for (const m of [wall, roof]) (m.position.x = (x + xe + 1) / 2 - hw), (m.position.z = y + 0.5 - hh), this.all.add(m);
          x = xe + 1;
        }
    // The lane's lamp posts, cold (the yard's hooded one is a thing of its own).
    for (const [x, y] of lamps) {
      if (DAYWALK_THINGS[n].some((t) => t.at[0] === x && t.at[1] === y)) continue;
      const g = thing("lamp");
      g.position.set(x + 0.5 - hw, 0, y + 0.5 - hh);
      this.all.add(g);
    }
  }

  step(o: { w: Walk; half: { w: number; h: number }; time: number }) {
    const { w, half, time } = o, L = DAYWALK_LOOK, dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    for (const t of w.things) {
      let e = this.things.get(t.id);
      if (!e) {
        const root = thing(t.kind);
        // The cart fills two tiles by two.
        const off = t.kind === "cart" ? 1 : 0.5;
        root.position.set(t.x + off - half.w, 0, t.y + off - half.h);
        const ring = new THREE.Mesh(new THREE.RingGeometry(L.ring.r * 0.82, L.ring.r, 40), new THREE.MeshBasicMaterial({ color: L.ring.color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(0, 0.09, 0);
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
