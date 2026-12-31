// Part 3's pickers' quarter (server/pickers.ts), stand-in looks: a ring on the ground at each find still to load (the far one,
// with the pole from his sky, a shade warmer), a ring at each dropped pile, and while the three are frozen on dark ground, a red
// ring round them that fills as the 6 seconds run. The bodies, the lit ground and the cold are the dusk's.
import * as THREE from "three";

type View = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["pickers"]>>;

export class PickersFx {
  readonly all = new THREE.Group();
  private finds = new Map<string, THREE.Mesh>();
  private piles: THREE.Mesh[] = [];
  private ring: THREE.Mesh;
  private ringFill = -1;
  private at: (x: number, y: number) => readonly [number, number];

  constructor(half: { w: number; h: number }) {
    this.at = (x, y) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.8, 48), new THREE.MeshBasicMaterial({ color: "#ff7a5a", transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.all.add(this.ring);
  }

  private disc(color: string, r: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.14, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    this.all.add(m);
    return m;
  }

  step(v: View, time: number) {
    for (const f of v.finds) {
      let m = this.finds.get(f.id);
      if (!m) this.finds.set(f.id, (m = this.disc(f.id === "far" ? "#ffcf8a" : "#e7b45a", 0.9)));
      const [x, z] = this.at(f.x, f.y);
      m.position.set(x, 0.035, z);
      m.visible = !f.taken;
      (m.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.2 * Math.sin(time * 2);
    }
    while (this.piles.length < v.piles.length) this.piles.push(this.disc("#c9a46a", 0.7));
    this.piles.forEach((m, i) => {
      const p = v.piles[i];
      m.visible = !!p;
      if (p) {
        const [x, z] = this.at(p.x, p.y);
        m.position.set(x, 0.035, z);
      }
    });
    this.ring.visible = v.ring !== undefined;
    if (v.ring !== undefined) {
      const fill = Math.max(0.02, v.ring);
      if (Math.abs(fill - this.ringFill) > 0.01) {
        this.ringFill = fill;
        this.ring.geometry.dispose();
        this.ring.geometry = new THREE.RingGeometry(1.6, 1.8, 48, 1, Math.PI / 2, fill * Math.PI * 2);
      }
      const n = v.pickers.length, cx = v.pickers.reduce((a, p) => a + p.x, 0) / n, cy = v.pickers.reduce((a, p) => a + p.y, 0) / n;
      const [x, z] = this.at(cx, cy);
      this.ring.position.set(x, 0.06, z);
    }
  }

  dispose() {
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
