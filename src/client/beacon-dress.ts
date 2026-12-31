// Part 3's beacon (server/beacon.ts), stand-in looks: the hungry ones' path round the post drawn on the ground (their warning:
// the gameplay thread's brief, after Ladi's rule that nothing takes his light without a warning he can see), the beacon's post,
// and the road's six lamp posts, dark until a light is banked in one. The bodies, the pools and the eyes are the dusk's.
import * as THREE from "three";
import { BEACON } from "../engine/beacon.js";
import { duskify } from "./wayside-dress.js";

type View = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["beacon"]>>;

const mat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
  duskify(m);
  return m;
};

export class BeaconFx {
  readonly all = new THREE.Group();
  private path: THREE.Mesh;
  private pathMat: THREE.MeshBasicMaterial;
  private edge: THREE.Mesh;
  private smell: THREE.Mesh;
  /** While the fire flares: where the line will be once it ends, dashed. */
  private next = new THREE.Group();
  private nextR = -1;
  private dashes: THREE.Group;
  private r = -1;
  private posts: { cap: THREE.Mesh; lit: THREE.MeshStandardMaterial; dark: THREE.MeshStandardMaterial }[] = [];
  private flame: THREE.Mesh;
  /** The way back to the ring of each that has eaten: a band like the path's, its edges at their bodies' reach. */
  private ways: { g: THREE.Group; band: THREE.Mesh; l: THREE.Mesh; r: THREE.Mesh }[] = [];

  constructor(private half: { w: number; h: number }) {
    const at = (x: number, y: number) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
    // Their path: a worn band on the ground, scuffed with dashes the way they go round.
    this.pathMat = new THREE.MeshBasicMaterial({ color: "#d9b27a", transparent: true, opacity: 0.35, depthWrite: false });
    this.edge = new THREE.Mesh(new THREE.RingGeometry(1, 1.1, 96), new THREE.MeshBasicMaterial({ color: "#e86a4a", transparent: true, opacity: 0.35, depthWrite: false }));
    this.edge.rotation.x = -Math.PI / 2;
    // The line inside which one of them notices a lit light (their smell): inside it a light is bait, outside it is safe until he
    // sends it. Drawn as the house draws its keepers' lamps' reach: a faint warm ring on the ground.
    this.smell = new THREE.Mesh(new THREE.RingGeometry(1, 1.1, 128), new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0.4, depthWrite: false }));
    this.smell.rotation.x = -Math.PI / 2;
    this.path = new THREE.Mesh(new THREE.RingGeometry(1, 2, 96), this.pathMat);
    this.path.rotation.x = -Math.PI / 2;
    this.dashes = new THREE.Group();
    const [px, pz] = at(BEACON.post[0], BEACON.post[1]);
    this.path.position.set(px, 0.03, pz);
    this.edge.position.set(px, 0.032, pz);
    this.smell.position.set(px, 0.034, pz);
    this.next.position.set(px, 0.036, pz);
    this.all.add(this.edge, this.smell, this.next);
    const edgeMat = (this.edge.material as THREE.MeshBasicMaterial).clone();
    for (let i = 0; i < BEACON.hungry.count; i++) {
      const g = new THREE.Group(), plane = (w: number, m: THREE.Material) => {
        const q = new THREE.Mesh(new THREE.PlaneGeometry(1, w), m);
        q.rotation.x = -Math.PI / 2;
        return q;
      };
      const band = plane(0.9, this.pathMat), l = plane(0.12, edgeMat), r = plane(0.12, edgeMat);
      band.position.y = 0.03;
      (l.position.y = 0.032), (r.position.y = 0.032);
      (l.position.z = -BEACON.hungry.body), (r.position.z = BEACON.hungry.body);
      g.add(band, l, r);
      g.visible = false;
      this.all.add(g);
      this.ways.push({ g, band, l, r });
    }
    this.dashes.position.set(px, 0.035, pz);
    this.all.add(this.path, this.dashes);
    // The beacon's post: a tall iron mast with its basket, the glow on it the dusk's pool.
    const iron = mat("#3a3630", { metalness: 0.4 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.6, 8), iron);
    mast.position.set(px, 1.3, pz);
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.4, 10, 1, true), iron);
    basket.position.set(px, 2.7, pz);
    this.flame = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), new THREE.MeshBasicMaterial({ color: "#ffcf6a" }));
    this.flame.position.set(px, 2.85, pz);
    this.all.add(mast, basket, this.flame);
    // The road's lamp posts.
    for (const [x, y] of BEACON.posts) {
      const [wx, wz] = at(x, y);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), iron);
      pole.position.set(wx, 0.7, wz);
      const dark = mat("#4a4136"), lit = mat("#ffd27a", { emissive: "#ffb347", emissiveIntensity: 1.2 });
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), dark);
      cap.position.set(wx, 1.5, wz);
      this.all.add(pole, cap);
      this.posts.push({ cap, lit, dark });
    }
  }

  step(v: View, time: number) {
    // The path follows the ring as the glow grows or falls: a worn track where they walk, and a faint edge at their bodies'
    // reach outside it (inside that edge they knock him down).
    if (Math.abs(v.ring.r - this.r) > 0.05) {
      this.r = v.ring.r;
      this.path.geometry.dispose();
      this.path.geometry = new THREE.RingGeometry(Math.max(0.2, this.r - 0.45), this.r + 0.45, 96);
      this.edge.geometry.dispose();
      this.edge.geometry = new THREE.RingGeometry(this.r + BEACON.hungry.body - 0.06, this.r + BEACON.hungry.body + 0.06, 96);
      this.smell.geometry.dispose();
      this.smell.geometry = new THREE.RingGeometry(this.r + BEACON.hungry.smell - 0.08, this.r + BEACON.hungry.smell + 0.08, 128);
      for (const d of this.dashes.children) (d as THREE.Mesh).geometry.dispose();
      this.dashes.clear();
      const n = Math.max(12, Math.round(this.r * 4)), m = new THREE.MeshBasicMaterial({ color: "#e8c890", transparent: true, opacity: 0.4, depthWrite: false });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, d = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.08), m);
        d.rotation.x = -Math.PI / 2;
        d.rotation.z = -a - Math.PI / 2;
        d.position.set(Math.cos(a) * this.r, 0, Math.sin(a) * this.r);
        this.dashes.add(d);
      }
    }
    // While the fire flares, the line's next place, dashed: the flare's length of warning before it reaches a waiting light.
    const nr = v.ring.next === undefined ? -1 : v.ring.next + BEACON.hungry.smell;
    if (nr !== this.nextR) {
      this.nextR = nr;
      for (const d of this.next.children) (d as THREE.Mesh).geometry.dispose();
      this.next.clear();
      if (nr > 0) {
        const n = Math.round(nr * 3), m = new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0.6, depthWrite: false });
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2, d = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.14), m);
          d.rotation.x = -Math.PI / 2;
          d.rotation.z = -a - Math.PI / 2;
          d.position.set(Math.cos(a) * nr, 0, Math.sin(a) * nr);
          this.next.add(d);
        }
      }
    }
    // The way back of each that has eaten, from it to the ring.
    this.ways.forEach((w, i) => {
      const b = v.hungry[i]?.back;
      w.g.visible = !!b;
      if (!b) return;
      const [x0, z0] = [b.x0 + 0.5 - this.half.w, b.y0 + 0.5 - this.half.h], [x1, z1] = [b.x1 + 0.5 - this.half.w, b.y1 + 0.5 - this.half.h];
      const len = Math.max(0.1, Math.hypot(x1 - x0, z1 - z0));
      w.g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      w.g.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      for (const m of [w.band, w.l, w.r]) m.scale.x = len + 0.9;
    });
    // A slow pulse on the band, so it reads as a thing to keep off.
    this.pathMat.opacity = 0.3 + 0.1 * Math.sin(time * 2);
    v.posts.forEach((p, i) => {
      const q = this.posts[i];
      if (q) q.cap.material = p.lit ? q.lit : q.dark;
    });
    const s = 0.6 + (v.fire.glow / v.fire.of) * 1.1 + (v.fire.flare ? 0.4 : 0);
    this.flame.scale.setScalar(s * (1 + 0.05 * Math.sin(time * 9)));
  }

  dispose() {
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }
}
