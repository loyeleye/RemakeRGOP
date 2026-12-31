// The ranking house by day (server/house.ts, engine/house.ts): what the static board can't show. The shutters (shut, a slab in
// the wall; open, a frame with the light through it), the hall's door and the stair's door, and the house's things: the hatch,
// the store, the cellar's mouth, the pegs, the measuring glass, the great bell's rope, the barred door, the lens and its lever.
// A stand-in look (boxes, discs, glow sprites) until the maps thread dresses the house.
import * as THREE from "three";
import { HOUSE } from "../engine/house.js";
import { duskify } from "./wayside-dress.js";

type House = NonNullable<import("../engine/protocol.js").StoryView["house"]>;

const MAX = 24;
const WALL_H = 1.5;

export class HouseFx {
  readonly all = new THREE.Group();
  private slab: THREE.InstancedMesh;
  private frame: THREE.InstancedMesh;
  private door: THREE.InstancedMesh;
  private beams: THREE.Sprite[] = [];
  private seen = "";
  private lampRings: THREE.Mesh[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private mats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];

  constructor(
    glow: (color: string, size: number, opacity?: number) => THREE.Sprite,
    private half: { w: number; h: number },
  ) {
    const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
      duskify(m);
      this.mats.push(m);
      return m;
    };
    const geo = <G extends THREE.BufferGeometry>(g: G) => (this.geos.push(g), g);
    this.slab = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, WALL_H, 1)), mat("#4a3a2a"), MAX);
    this.frame = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, 0.18, 1)), mat("#6b5338"), MAX);
    this.door = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, WALL_H * 0.92, 1)), mat("#5d3f22"), 2);
    this.slab.position.y = WALL_H / 2;
    this.frame.position.y = WALL_H - 0.09;
    this.door.position.y = (WALL_H * 0.92) / 2;
    this.slab.count = this.frame.count = this.door.count = 0;
    this.all.add(this.slab, this.frame, this.door);
    // The keepers' lamps: a warm ring on the ground where each one's light falls, the ground where he is seen and caught, so
    // the lamp going by the hall's door reads from inside (the gameplay thread, 31 Dec).
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(geo(new THREE.RingGeometry(HOUSE.lamp - 0.18, HOUSE.lamp + 0.05, 48).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: "#ffc76a", transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
      this.mats.push(r.material as THREE.Material);
      r.visible = false;
      r.renderOrder = 4;
      this.lampRings.push(r);
      this.all.add(r);
    }
    for (let i = 0; i < MAX; i++) {
      const s = glow("#fff1c8", 1.6, 0.55);
      s.visible = false;
      this.beams.push(s);
      this.all.add(s);
    }
    const at = (p: readonly [number, number], y = 0) => new THREE.Vector3(p[0] + 0.5 - half.w, y, p[1] + 0.5 - half.h);
    const flat = (p: readonly [number, number], color: string, w = 0.9, d = 0.9) => {
      const m = new THREE.Mesh(geo(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)), mat(color));
      m.position.copy(at(p, 0.16));
      this.all.add(m);
    };
    // The hatch (dark iron), the store (its three tiles), the cellar's mouth.
    flat(HOUSE.hatch, "#1d1d22");
    for (const s of HOUSE.store) flat(s, "#7a6a4a");
    flat(HOUSE.cellar, "#0c0c10");
    // The pegs: a rail with three hoods and his lantern, shut.
    const pegs = new THREE.Mesh(geo(new THREE.BoxGeometry(0.9, 0.08, 0.12)), mat("#6b5338"));
    pegs.position.copy(at(HOUSE.pegs, 1.2));
    const lantern = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 8)), mat("#3a3a40", { metalness: 0.4 }));
    lantern.position.copy(at(HOUSE.pegs, 0.98)).add(new THREE.Vector3(0.25, 0, 0));
    // The measuring glass on its stand.
    const glass = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 10)), mat("#bfe6ff", { emissive: "#3c6a88", emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }));
    glass.position.copy(at(HOUSE.glass, 0.6));
    // The great bell's rope.
    const rope = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6)), mat("#a08458"));
    rope.position.copy(at(HOUSE.bellRope, 1.2));
    // The barred door at the head of the covered way: bars across its tile.
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.03, 0.03, WALL_H, 6)), mat("#2a2a30", { metalness: 0.6 }));
      bar.position.copy(at(HOUSE.liftDoor, WALL_H / 2)).add(new THREE.Vector3(-0.58, 0, -0.36 + i * 0.24));
      this.all.add(bar);
    }
    // The lens in its frame on the roof (its frame is the board's solid block), and the lever that shuts it.
    const lens = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.25, 1.25, 0.12, 24)), mat("#d9f0ff", { emissive: "#7ab0d0", emissiveIntensity: 0.7, transparent: true, opacity: 0.8, metalness: 0.2, roughness: 0.15 }));
    lens.position.copy(at([HOUSE.lens[0], HOUSE.lens[1]], WALL_H + 0.1)).add(new THREE.Vector3(0, 0, 0.5));
    const lever = new THREE.Mesh(geo(new THREE.BoxGeometry(0.1, 0.9, 0.1)), mat("#4a4a52", { metalness: 0.5 }));
    lever.position.copy(at(HOUSE.lever, 0.45));
    lever.rotation.z = 0.5;
    this.all.add(pegs, lantern, glass, rope, lens, lever);
  }

  step(h: House, time: number) {
    const at = (x: number, y: number) => [x + 0.5 - this.half.w, y + 0.5 - this.half.h] as const;
    this.lampRings.forEach((r, i) => {
      const l = h.lamps[i];
      r.visible = !!l;
      if (!l) return;
      const [wx, wz] = at(l.x, l.y);
      // Eased toward its tile, as the keeper walks between ticks.
      r.position.x += (wx - r.position.x) * (r.userData.on ? 0.2 : 1);
      r.position.z += (wz - r.position.z) * (r.userData.on ? 0.2 : 1);
      r.position.y = 0.2;
      r.userData.on = true;
      (r.material as THREE.MeshBasicMaterial).opacity = 0.42 + 0.12 * Math.sin(time * 3);
    });
    const key = h.shutters.map((s) => (s.open ? 1 : 0)).join("") + "|" + h.doors.map((d) => (d.open ? 1 : 0)).join("");
    if (key !== this.seen) {
      this.seen = key;
      let n = 0, f = 0;
      h.shutters.forEach((s, i) => {
        const [wx, wz] = at(s.x, s.y);
        if (!s.open) this.slab.setMatrixAt(n++, this.m.makeTranslation(wx, 0, wz));
        else this.frame.setMatrixAt(f++, this.m.makeTranslation(wx, 0, wz));
        const b = this.beams[i]!;
        b.visible = s.open;
        b.position.set(wx, 0.9, wz);
      });
      this.slab.count = n;
      this.frame.count = f;
      let d = 0;
      for (const door of h.doors) {
        if (door.open) continue;
        const [wx, wz] = at(door.x, door.y);
        this.door.setMatrixAt(d++, this.m.compose(this.v.set(wx, 0, wz), this.q, this.one));
      }
      this.door.count = d;
      for (const im of [this.slab, this.frame, this.door]) (im.instanceMatrix.needsUpdate = true), im.computeBoundingSphere();
    }
    // The light through an open shutter breathes a little.
    for (const b of this.beams) if (b.visible) (b.material as THREE.SpriteMaterial).opacity = 0.45 + 0.1 * Math.sin(time * 1.3 + b.position.x);
  }

  dispose() {
    this.all.removeFromParent();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const s of this.beams) (s.material as THREE.SpriteMaterial).dispose();
  }
}
