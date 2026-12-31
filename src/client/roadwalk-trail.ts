// The open walk's trail (server/roadwalk.ts, ROADWALK.trail; TRAIL has the finds): each find is drawn only while lit ground
// reaches it, a pickup until he takes it. Stand-in looks (small shapes in the story thread's colours) until the maps thread
// dresses them: the Lode Fragments, a bright luck ribbon on a hulk, glass pieces, the trimming tool in its wrap at the top of the
// milestone wreck, the old camp's lamp, three bedrolls, the broken door's scratches and its empty hook. And, always there, the
// rope lashing the wreck's ladder. And the lightning far off, seen on the lookout's black water until he has been out there (LOOKOUT).
import * as THREE from "three";
import { LOOKOUT, MILESTONE, MILESTONE_TILES, ROADWALK, TRAIL, type TrailFind } from "../engine/roadwalk.js";
import { duskify } from "./wayside-dress.js";

type Trail = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["roadwalk"]>["trail"]>;

const mat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
  duskify(m);
  return m;
};

/** One find's stand-in, standing on its tile's ground (y 0). */
function look(f: TrailFind): THREE.Group {
  const g = new THREE.Group();
  const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    g.add(b);
    return b;
  };
  switch (f.kind) {
    case "fragments": {
      const m = mat("#7fd6c2", { emissive: "#2e7f73", emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.2 });
      const n = Math.max(1, Math.min(5, ROADWALK.trail.fragments));
      for (let i = 0; i < n; i++) {
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.12 + 0.03 * (i % 2), 0), m);
        const a = (i / n) * Math.PI * 2;
        c.position.set(Math.cos(a) * 0.18, 0.14, Math.sin(a) * 0.18);
        c.rotation.set(i, i * 2, 0);
        c.scale.y = 1.6;
        g.add(c);
      }
      break;
    }
    case "ribbon": {
      // A bright luck ribbon, the kind children tie on the statue for test day, caught on the hulk's north face.
      const red = mat("#e8322e", { emissive: "#6a1210", emissiveIntensity: 0.5 }), gold = mat("#f4c430", { emissive: "#6a5210", emissiveIntensity: 0.5 });
      box(0.5, 0.06, 0.04, red, 0, 1.05, -0.48);
      const tail = box(0.06, 0.55, 0.03, red, -0.12, 0.78, -0.5);
      tail.rotation.z = 0.25;
      const tail2 = box(0.06, 0.45, 0.03, gold, 0.1, 0.82, -0.5);
      tail2.rotation.z = -0.3;
      break;
    }
    case "glass": {
      const m = mat("#bfe8ff", { emissive: "#4a7da0", emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.85 });
      const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.16, 0), m);
      s.scale.set(1.2, 0.35, 0.8);
      s.position.y = 0.06;
      g.add(s);
      break;
    }
    case "keepsake": {
      // The lamplighter's trimming tool, in a wrap as if kept against the wet, hung at the top deck's rail.
      const wrap = mat("#6e5a3e"), cord = mat("#c9b07a");
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.55, 8), wrap);
      b.rotation.z = 0.2;
      b.position.set(0, 0.7, -0.35);
      g.add(b);
      box(0.24, 0.03, 0.24, cord, 0, 0.85, -0.35);
      box(0.03, 0.4, 0.03, cord, 0.02, 1.15, -0.4);
      break;
    }
    case "lamp": {
      // A lamp trimmed the islands' way, standing in the corner (cold).
      const iron = mat("#4a4236"), brass = mat("#b08a4a", { metalness: 0.5, roughness: 0.4 });
      box(0.08, 1.2, 0.08, iron, 0, 0.6, 0);
      box(0.3, 0.32, 0.3, brass, 0, 1.3, 0);
      box(0.36, 0.05, 0.36, iron, 0, 1.49, 0);
      break;
    }
    case "bedroll":
    {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 10), mat("#5b4a3a"));
      roll.rotation.z = Math.PI / 2;
      roll.position.y = 0.16;
      g.add(roll);
      box(0.7, 0.04, 0.5, mat("#6b5a46"), 0, 0.02, 0.3);
      break;
    }
    case "scratches": {
      // Sixty-one nights, scratched in fives on the east wall.
      const m = mat("#d8d0bc", { emissive: "#3a362c", emissiveIntensity: 0.4 });
      // (A stand-in: three rows of fives on the wall's face, the fifth stroke across the four.)
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 5; k++) {
          const s = box(0.01, 0.16, 0.015, m, 0.46, 0.7 + row * 0.22, -0.3 + (k % 4) * 0.05 + Math.floor(k / 4) * 0.08);
          if (k === 4) (s.position.z = -0.22), (s.rotation.x = 1.2);
        }
      break;
    }
    case "hook": {
      // The empty lamp hook by the door.
      const iron = mat("#5a5248", { metalness: 0.6, roughness: 0.5 });
      box(0.05, 0.05, 0.3, iron, 0, 1.4, 0);
      box(0.05, 0.18, 0.05, iron, 0, 1.32, 0.14);
      break;
    }
  }
  return g;
}

export class TrailFx {
  readonly all = new THREE.Group();
  private finds = new Map<string, THREE.Group>();
  private rope: THREE.Group;
  /** Lightning on the water by the lookout: a sheet of violet light, dark but for a short stutter every few seconds. */
  private sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  /** `high`: how high the board's high ground stands (the view's HIGH_Y), for the find on the wreck's top deck. */
  constructor(half: { w: number; h: number }, high: number) {
    const at = (x: number, y: number) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
    const raised = new Set(MILESTONE_TILES.high.map(([x, y]) => `${x},${y}`));
    for (const f of TRAIL) {
      const g = look(f), [wx, wz] = at(f.at[0], f.at[1]);
      g.position.set(wx, raised.has(`${f.at[0]},${f.at[1]}`) ? high : 0, wz);
      g.visible = false;
      this.finds.set(f.id, g);
      this.all.add(g);
    }
    // The ladder, lashed with old rope: a rung across each of its tiles, and the lashing at its sides.
    this.rope = new THREE.Group();
    const rope = mat("#8a7448"), wood = mat("#5a4630");
    const [lx, ly] = [MILESTONE.at[0] + 4, MILESTONE.at[1]];
    for (let y = 7; y <= 12; y++) {
      const [wx, wz] = at(lx, ly + y), lift = ((13 - y) / 7) * high;
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.08), wood);
      rung.position.set(wx, lift + 0.08, wz);
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.12), rope);
      lash.position.set(wx - 0.33, lift + 0.1, wz);
      const lash2 = lash.clone();
      lash2.position.x = wx + 0.33;
      this.rope.add(rung, lash, lash2);
    }
    this.all.add(this.rope);
    const W = LOOKOUT.water, w = W.x1 - W.x0 + 1, h = W.y1 - W.y0 + 1, [x0, z0] = at(W.x0, W.y0);
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: "#9a7cff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sheet.rotation.x = -Math.PI / 2;
    // Over the water, which is drawn late itself.
    this.sheet.renderOrder = 50;
    this.sheet.position.set(x0 - 0.5 + w / 2, 0.05, z0 - 0.5 + h / 2);
    this.all.add(this.sheet);
  }

  step(trail: Trail, time: number, flicker = false) {
    // Two or three quick beats, then dark: each round a little different, none of them bright.
    const n = Math.floor(time / 5.5), t = time - n * 5.5, beat = (at: number, g: number) => (t < at ? 0 : g * Math.exp(-(t - at) * 9));
    const glow = flicker ? beat(0.2, 0.3) + beat(0.42 + (n % 3) * 0.06, 0.45) + (n % 2 ? beat(1.05, 0.22) : 0) : 0;
    this.sheet.visible = glow > 0.01;
    this.sheet.material.opacity = Math.min(0.5, glow);
    const lit = new Set(trail.lit);
    for (const [id, g] of this.finds) {
      g.visible = lit.has(id);
      // A pickup turns a little, so it reads as something to take.
      const f = TRAIL.find((t) => t.id === id)!;
      if (g.visible && !f.sight && f.kind !== "ribbon" && f.kind !== "keepsake") g.rotation.y = time * 0.5;
    }
  }

  dispose() {
    this.all.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose(), (o.material as THREE.Material).dispose();
    });
  }
}
