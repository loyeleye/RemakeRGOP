// Part 3's hunters' yard (server/hunters.ts), stand-in looks: a mark painted on the ground for each drill (the one under way
// bright, the ones done faint), a wedge on the ground in front of their leader that shows which way he faces (his turn is the
// tell), and while he holds his gaze, a red ring round him that fills before the lunge. The posts and the two braziers are plain
// stand-ins too (the yard's board has no place dressing). The bodies and the light are the dusk's.
import * as THREE from "three";

type View = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["hunters"]>>;

export class HuntersFx {
  readonly all = new THREE.Group();
  private marks = new Map<string, THREE.Mesh>();
  private wedge: THREE.Mesh;
  private ring: THREE.Mesh;
  private ringFill = -1;
  private built = false;
  private coals: THREE.MeshStandardMaterial[] = [];
  private at: (x: number, y: number) => readonly [number, number];

  constructor(half: { w: number; h: number }) {
    this.at = (x, y) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
    const flat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    // The wedge: 50 degrees of a disc, 1.6 tiles out, pointing along +x before it is turned.
    this.wedge = new THREE.Mesh(new THREE.CircleGeometry(1.6, 16, -Math.PI * (25 / 180), Math.PI * (50 / 180)), flat("#f3ead8", 0.35));
    this.wedge.rotation.x = -Math.PI / 2;
    this.all.add(this.wedge);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 40), flat("#ff7a5a", 0.9));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.all.add(this.ring);
  }

  /** The posts, and the brazier and the second fire's stand: iron bowls on legs, their coals glowing when lit. */
  private build(v: View) {
    this.built = true;
    const wood = new THREE.MeshStandardMaterial({ color: "#6b4a2e", roughness: 0.9 }), iron = new THREE.MeshStandardMaterial({ color: "#2c2a28", roughness: 0.7, metalness: 0.4 });
    for (let y = v.posts.y0; y <= v.posts.y1; y++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 0.28), wood);
      const [x, z] = this.at(v.posts.x, y);
      m.position.set(x, 0.75, z);
      m.castShadow = true;
      this.all.add(m);
    }
    for (const [p, r] of [[v.brazier, 0.55], [v.stand, 0.38]] as const) {
      const [x, z] = this.at(p.x, p.y), g = new THREE.Group();
      g.position.set(x, 0, z);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.7, r * 0.6, 16), iron);
      bowl.position.y = 0.7;
      const coal = new THREE.MeshStandardMaterial({ color: "#3a1a0c", emissive: "#ff8a3a", emissiveIntensity: 0, roughness: 1 });
      const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.06, 16), coal);
      top.position.y = 0.7 + r * 0.3;
      for (const a of [0, 2.1, 4.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.06), iron);
        leg.position.set(Math.cos(a) * r * 0.6, 0.35, Math.sin(a) * r * 0.6);
        g.add(leg);
      }
      g.add(bowl, top);
      this.coals.push(coal);
      this.all.add(g);
    }
  }

  step(v: View, time: number) {
    if (!this.built) this.build(v);
    this.coals[0]!.emissiveIntensity = 1.6 + 0.3 * Math.sin(time * 5);
    this.coals[1]!.emissiveIntensity = v.fire ? 1.3 + 0.3 * Math.sin(time * 6 + 1) : 0;
    v.drills.forEach((d, i) => {
      let m = this.marks.get(d.id);
      if (!m) {
        m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 32), new THREE.MeshBasicMaterial({ color: "#e7c27a", transparent: true, depthWrite: false, side: THREE.DoubleSide }));
        m.rotation.x = -Math.PI / 2;
        this.marks.set(d.id, m);
        this.all.add(m);
      }
      const [x, z] = this.at(d.x, d.y);
      m.position.set(x, 0.03, z);
      const now = i === v.drill && !v.end;
      (m.material as THREE.MeshBasicMaterial).opacity = now ? 0.6 + 0.25 * Math.sin(time * 3) : d.done ? 0.25 : 0.12;
    });
    const o = v.leader, [lx, lz] = this.at(o.x, o.y);
    // Board y runs south, the scene's z with it: a turn of `face` on the board is the same turn about -y here.
    this.wedge.position.set(lx, 0.05, lz);
    this.wedge.rotation.z = -o.face;
    (this.wedge.material as THREE.MeshBasicMaterial).color.set(o.mode === "gaze" ? "#ff7a5a" : o.mode === "lured" || o.mode === "fire" ? "#ffd9a0" : "#f3ead8");
    this.ring.visible = o.eye !== undefined;
    if (o.eye !== undefined) {
      const fill = Math.max(0.02, o.eye);
      if (Math.abs(fill - this.ringFill) > 0.01) {
        this.ringFill = fill;
        this.ring.geometry.dispose();
        this.ring.geometry = new THREE.RingGeometry(0.9, 1.1, 40, 1, Math.PI / 2, fill * Math.PI * 2);
      }
      this.ring.position.set(lx, 0.07, lz);
    }
  }

  dispose() {
    this.all.traverse((m) => {
      const mesh = m as THREE.Mesh;
      mesh.geometry?.dispose();
      (mesh.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
