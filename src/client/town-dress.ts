// Part 3's town (server/town.ts), stand-in looks over the city window's plain blocks: a ring at each threshold (gold once the
// place is on his map, faint before, green once it is helped), a post with a lamp at each cart stop (lit once open), the small
// gate's two posts, and the lift's lit column over the order's wall, seen from every street [D]. Rebuilt when the window moves.
import * as THREE from "three";

type View = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["town"]>>;

/** The lift, inside the small gate (city tiles), and its column's height. */
const LIFT = { x: 4.5, y: -66, h: 60 };

export class TownFx {
  readonly all = new THREE.Group();
  private key = "";
  private rings: { mesh: THREE.Mesh; place: string }[] = [];
  private lamps: THREE.Mesh[] = [];
  private column: THREE.Mesh | null = null;
  private at: (x: number, y: number) => readonly [number, number];

  constructor(half: { w: number; h: number }) {
    this.at = (x, y) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
  }

  private clear() {
    for (const c of [...this.all.children]) {
      this.all.remove(c);
      c.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose());
      });
    }
    this.rings = [];
    this.lamps = [];
    this.column = null;
  }

  private build(v: View) {
    this.clear();
    const ox = v.origin.x, oy = v.origin.y, n = 256;
    const inside = (x: number, y: number, pad = 0) => x >= ox - pad && y >= oy - pad && x < ox + n + pad && y < oy + n + pad;
    const flat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    for (const p of v.places) {
      if (!inside(p.x, p.y)) continue;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 32), flat("#f6d27a", 0.6));
      ring.rotation.x = -Math.PI / 2;
      const [x, z] = this.at(p.x - ox, p.y - oy);
      ring.position.set(x, 0.06, z);
      this.all.add(ring);
      this.rings.push({ mesh: ring, place: p.place });
    }
    const iron = new THREE.MeshStandardMaterial({ color: "#2c2a28", roughness: 0.7, metalness: 0.4 });
    for (const s of v.stops) {
      if (!inside(s.x, s.y)) continue;
      const [x, z] = this.at(s.x - ox, s.y - oy);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 8), iron);
      post.position.set(x + 1.5, 1.3, z);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshStandardMaterial({ color: "#ffe2a0", emissive: "#ffb85a", emissiveIntensity: 0 }));
      lamp.position.set(x + 1.5, 2.75, z);
      this.all.add(post, lamp);
      this.lamps.push(lamp);
    }
    if (inside(v.gate.x, v.gate.y)) {
      const [x, z] = this.at(v.gate.x - ox, v.gate.y - oy);
      for (const dx of [-2.2, 2.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3, 0.5), new THREE.MeshStandardMaterial({ color: "#4a4440", roughness: 0.9 }));
        post.position.set(x + dx, 1.5, z - 1.2);
        this.all.add(post);
      }
    }
    // The lift's column: lit all day, not rising [S]. Drawn from any window within sight of it.
    if (inside(LIFT.x, LIFT.y, 400)) {
      const [x, z] = this.at(LIFT.x - ox, LIFT.y - oy);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, LIFT.h, 16, 1, true), flat("#ffe6a8", 0.35));
      col.position.set(x, LIFT.h / 2, z);
      this.all.add(col);
      this.column = col;
    }
  }

  step(v: View, time: number) {
    const key = `${v.origin.x},${v.origin.y}|${v.phase}`;
    if (key !== this.key) (this.key = key), v.phase === "town" || v.phase === "paid" ? this.build(v) : this.clear();
    for (const r of this.rings) {
      const p = v.places.find((q) => q.place === r.mesh.userData.place || q.place === r.place)!;
      const m = r.mesh.material as THREE.MeshBasicMaterial;
      m.color.set(p.helped ? "#8fe0a0" : "#f6d27a");
      m.opacity = p.seen ? 0.55 + 0.2 * Math.sin(time * 2) : 0.15;
    }
    let i = 0;
    for (const s of v.stops) {
      const lamp = this.lamps[i];
      if (!lamp || !(s.x >= v.origin.x && s.y >= v.origin.y && s.x < v.origin.x + 256 && s.y < v.origin.y + 256)) continue;
      (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = s.open ? 2 : 0;
      i++;
    }
    if (this.column) (this.column.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.05 * Math.sin(time * 0.7);
  }

  dispose() {
    this.clear();
  }
}
