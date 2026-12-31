// Part 3's Bazaar (server/bazaar.ts), stand-in looks: the stalls as counters under striped awnings, the hanging lamps down the
// street, the stall game's two mats (one for the keeper's round, one for his partner's), the shut stall's board, the cart stop's
// post, and a faint ring at each voice not yet heard. The bodies and the light are the dusk's.
import * as THREE from "three";
import { BAZAAR } from "../engine/bazaar.js";

type View = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["bazaar"]>>;

export class BazaarFx {
  readonly all = new THREE.Group();
  private built = false;
  private voices = new Map<string, THREE.Mesh>();
  private mats = new Map<string, THREE.Mesh>();
  private at: (x: number, y: number) => readonly [number, number];

  constructor(half: { w: number; h: number }) {
    this.at = (x, y) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
  }

  private flat(color: string, opacity: number) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  }

  private build(v: View) {
    this.built = true;
    const wood = new THREE.MeshStandardMaterial({ color: "#6b4a2e", roughness: 0.9 });
    const cloths = ["#a8432f", "#d8b25a", "#3f6b5a", "#6a4a7a"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, side: THREE.DoubleSide }));
    BAZAAR.stalls.forEach(([x0, y0, x1, y1], i) => {
      const [ax, az] = this.at(x0, y0), [bx, bz] = this.at(x1, y1);
      const w = bx - ax + 1, d = bz - az + 1, cx = (ax + bx) / 2, cz = (az + bz) / 2;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, 0.9, d * 0.9), wood);
      counter.position.set(cx, 0.45, cz);
      counter.castShadow = counter.receiveShadow = true;
      const awning = new THREE.Mesh(new THREE.PlaneGeometry(w, d + 0.8), cloths[i % cloths.length]!);
      awning.rotation.x = -Math.PI / 2 + (y0 < BAZAAR.h / 2 ? -0.25 : 0.25);
      awning.position.set(cx, 2.3, cz + (y0 < BAZAAR.h / 2 ? 0.4 : -0.4));
      this.all.add(counter, awning);
    });
    const iron = new THREE.MeshStandardMaterial({ color: "#2c2a28", roughness: 0.7, metalness: 0.4 });
    for (const l of v.lamps) {
      const [x, z] = this.at(l.x, l.y);
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: "#ffe2a0", emissive: "#ffb85a", emissiveIntensity: 2 }));
      glass.position.set(x, 2.8, z);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4), iron);
      chain.position.set(x, 3.3, z);
      this.all.add(glass, chain);
    }
    // The shut stall's board, and the cart stop's post.
    const [sx, sz] = this.at(v.shop.x, v.shop.y);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.08), new THREE.MeshStandardMaterial({ color: "#3a3028", roughness: 1 }));
    board.position.set(sx, 0.9, sz - 0.6);
    const [px, pz] = this.at(v.cart.x, v.cart.y);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2, 8), iron);
    post.position.set(px, 1, pz);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.06), new THREE.MeshStandardMaterial({ color: "#c8a46a", roughness: 0.9 }));
    sign.position.set(px, 1.9, pz);
    this.all.add(board, post, sign);
  }

  step(v: View, time: number) {
    if (!this.built) this.build(v);
    for (const m of v.stall.mats) {
      let mesh = this.mats.get(m.level);
      if (!mesh) {
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), this.flat(m.level === "easy" ? "#e7c27a" : "#e7897a", 0.75));
        mesh.rotation.x = -Math.PI / 2;
        const [x, z] = this.at(m.x, m.y);
        mesh.position.set(x, 0.05, z);
        this.all.add(mesh);
        this.mats.set(m.level, mesh);
      }
      (mesh.material as THREE.MeshBasicMaterial).opacity = v.stall.ask?.level === m.level ? 1 : 0.55 + 0.15 * Math.sin(time * 2.5);
    }
    for (const q of v.voices) {
      let ring = this.voices.get(q.place);
      if (!ring) {
        ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 28), this.flat("#f3ead8", 0.4));
        ring.rotation.x = -Math.PI / 2;
        const [x, z] = this.at(q.x, q.y);
        ring.position.set(x, 0.04, z);
        this.all.add(ring);
        this.voices.set(q.place, ring);
      }
      ring.visible = !q.heard;
    }
  }

  dispose() {
    this.all.removeFromParent();
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose?.();
    });
  }
}
