// Part 3's town (server/town.ts), stand-in looks over the city window's plain blocks: a ring at each threshold (gold once the
// place is on his map, faint before, green once it is helped), a post with a lamp at each caravan stop (all lit: every stop is
// open), the small gate's two posts, and the lift's lit column over the order's wall, seen from every street [D]. Rebuilt when
// the window moves. The caravans are blocks for the rough [S: two or three covered hand carts in a line, pulled by carters, a
// hooded lamp at the front and one at the back, no animals]: placed each tick from the room's clock, eased between ticks.
// The cutpurse who answers his open lantern by day (server/day-lantern.ts) is a block too: run 8's hooded figure, grown and
// faceless [S], a dark hooded capsule in his doorway, then coming, then going.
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
  /** The caravans drawn: one group each, reused, with each cart's and carter's place eased toward the room's. */
  private vans: { g: THREE.Group; parts: THREE.Object3D[] }[] = [];
  private vanMats: { cover: THREE.Material; wood: THREE.Material; carter: THREE.Material; lamp: THREE.Material } | null = null;
  private at: (x: number, y: number) => readonly [number, number];
  private thief: THREE.Group | null = null;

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
    this.vans = [];
    this.vanMats = null;
    this.thief = null;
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
      (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = s.onMap ? 2.4 : 1.6;
      i++;
    }
    if (this.column) (this.column.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.05 * Math.sin(time * 0.7);
    this.caravans(v);
    this.cutpurse(v);
  }

  /** The cutpurse (board tiles, as the room gives him), eased between ticks, turned toward where he is going. */
  private cutpurse(v: View) {
    const t = v.phase === "town" ? v.lantern?.thief : undefined;
    if (!t) return void (this.thief && (this.thief.visible = false, (this.thief.userData.placed = false)));
    if (!this.thief) {
      const g = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: "#221d1b", roughness: 0.95 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.0, 4, 10), cloth);
      body.position.y = 0.85;
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 10), cloth);
      hood.position.y = 1.78;
      g.add(body, hood);
      this.all.add(g);
      this.thief = g;
    }
    const [x, z] = this.at(t.x, t.y), o = this.thief, dx = x - o.position.x, dz = z - o.position.z;
    o.visible = true;
    this.ease(o, x, z, Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : o.rotation.y);
  }

  /** A caravan's carts, last first, as the room gives them (city tiles): a covered cart on each, a carter before the first. */
  private caravans(v: View) {
    const all = v.phase === "town" || v.phase === "paid" ? [...v.caravans.map((c) => c.carts), ...(v.mine ? [v.mine] : [])] : [];
    while (this.vans.length < all.length) this.vans.push(this.newVan());
    this.vans.forEach((van, k) => {
      const carts = all[k];
      van.g.visible = !!carts;
      if (!carts) return;
      const n = carts.length;
      for (let j = 0; j < n; j++) {
        const [cx, cy] = carts[j]!, [nx, ny] = carts[Math.min(n - 1, j + 1)]!, [px, py] = carts[Math.max(0, j - 1)]!;
        const [x, z] = this.at(cx - v.origin.x, cy - v.origin.y), yaw = Math.atan2(nx - px, ny - py);
        this.ease(van.parts[j]!, x, z, yaw);
      }
      // The carter, a step ahead of the first cart.
      const [hx, hy] = carts[n - 1]!, [bx, by] = carts[Math.max(0, n - 2)]!, d = Math.hypot(hx - bx, hy - by) || 1;
      const [x, z] = this.at(hx - v.origin.x + ((hx - bx) / d) * 1.8, hy - v.origin.y + ((hy - by) / d) * 1.8);
      this.ease(van.parts[n]!, x, z, Math.atan2(hx - bx, hy - by));
    });
  }
  private ease(o: THREE.Object3D, x: number, z: number, yaw: number) {
    const far = Math.hypot(o.position.x - x, o.position.z - z) > 6 || !o.userData.placed;
    o.userData.placed = true;
    if (far) o.position.set(x, o.position.y, z), (o.rotation.y = yaw);
    else {
      o.position.x += (x - o.position.x) * 0.2;
      o.position.z += (z - o.position.z) * 0.2;
      let dy = yaw - o.rotation.y;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      o.rotation.y += dy * 0.2;
    }
  }
  private newVan() {
    const m = (this.vanMats ??= {
      cover: new THREE.MeshStandardMaterial({ color: "#b9ab8e", roughness: 0.95, side: THREE.DoubleSide }),
      wood: new THREE.MeshStandardMaterial({ color: "#4a3626", roughness: 0.9 }),
      carter: new THREE.MeshStandardMaterial({ color: "#5d5448", roughness: 0.9 }),
      lamp: new THREE.MeshStandardMaterial({ color: "#ffe2a0", emissive: "#ffb85a", emissiveIntensity: 2 }),
    });
    const g = new THREE.Group(), parts: THREE.Object3D[] = [];
    for (let j = 0; j < 3; j++) {
      const cart = new THREE.Group();
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 2.2), m.wood);
      bed.position.y = 0.55;
      // The cover: a half tube along the cart, arched upward.
      const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.1, 10, 1, true, Math.PI / 2, Math.PI), m.cover);
      cover.rotation.x = Math.PI / 2;
      cover.position.y = 0.68;
      cart.add(bed, cover);
      for (const s of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 12), m.wood);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(s * 0.72, 0.42, 0);
        cart.add(wheel);
      }
      // A hooded lamp at the back of the last cart and the front of the first.
      if (j === 0 || j === 2) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), m.lamp);
        lamp.position.set(0, 1.45, j === 0 ? -1.15 : 1.15);
        cart.add(lamp);
      }
      parts.push(cart);
    }
    const carter = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 4, 8), m.carter);
    carter.position.y = 0.75;
    const holder = new THREE.Group();
    holder.add(carter);
    parts.push(holder);
    g.add(...parts);
    this.all.add(g);
    return { g, parts };
  }

  dispose() {
    this.clear();
  }
}
