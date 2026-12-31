// Part 3's street at night (server/street-night.ts), stand-in looks: the ward's reach on the ground as a faint cone (bright while
// it flares), a faint ring in her colour at each of her places [the gameplay thread's draft, 31 Dec], and, while a light is lit in the doorway, the line inside which the offspring notices his people (twice
// as far as in the dark). The bodies, the pools and the eyes are the dusk's.
import * as THREE from "three";

type View = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["streetNight"]>>;

export class StreetNightFx {
  readonly all = new THREE.Group();
  private cone: THREE.Mesh;
  private coneMat = new THREE.MeshBasicMaterial({ color: "#bfd8ff", transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide });
  private rings: THREE.Mesh[] = [];
  private ringMat = new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0.22, depthWrite: false });
  private notice: THREE.Mesh;
  private noticeR = -1;
  private at: (x: number, y: number) => readonly [number, number];

  constructor(half: { w: number; h: number }, ward: { x: number; y: number; dir: number; half: number; reach: number }) {
    this.at = (x, y) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
    // The ground is x east, z south: a board angle (0 east, 90 south) is the same turn about y, the other way round.
    const a = (ward.dir * Math.PI) / 180, h = (ward.half * Math.PI) / 180;
    this.cone = new THREE.Mesh(new THREE.CircleGeometry(ward.reach, 48, -(a + h), 2 * h), this.coneMat);
    this.cone.rotation.x = -Math.PI / 2;
    const [wx, wz] = this.at(ward.x, ward.y);
    this.cone.position.set(wx, 0.03, wz);
    this.notice = new THREE.Mesh(new THREE.RingGeometry(1, 1.1, 128), new THREE.MeshBasicMaterial({ color: "#e86a4a", transparent: true, opacity: 0.45, depthWrite: false }));
    this.notice.rotation.x = -Math.PI / 2;
    this.notice.visible = false;
    this.all.add(this.cone, this.notice);
  }

  step(v: View) {
    this.coneMat.opacity = v.ward.flare ? 0.28 : 0.08;
    // Her places: the same faint ring at each, none marked as hers (her light shows where she waits).
    if (this.rings.length !== v.solenne.places.length) {
      for (const m of this.rings) this.all.remove(m), m.geometry.dispose();
      this.rings = v.solenne.places.map((p) => {
        const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.02, 48), this.ringMat);
        m.rotation.x = -Math.PI / 2;
        const [x, z] = this.at(p.x, p.y);
        m.position.set(x, 0.035, z);
        this.all.add(m);
        return m;
      });
    }
    this.notice.visible = !!v.notice;
    if (v.notice) {
      if (Math.abs(v.notice.r - this.noticeR) > 0.05) {
        this.noticeR = v.notice.r;
        this.notice.geometry.dispose();
        this.notice.geometry = new THREE.RingGeometry(this.noticeR - 0.08, this.noticeR + 0.08, 128);
      }
      const [x, z] = this.at(v.notice.x, v.notice.y);
      this.notice.position.set(x, 0.036, z);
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
