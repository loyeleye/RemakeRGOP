// Whoever Bramble Mere's nightshade children have caught in the dark (engine/shadeKids.ts, IceBlocks): a block of ice grown
// up round them with a pale light in it, and for a moment the two who did it, hand on the ice. It thins over its last
// seconds, and goes in a burst of shards.

import * as THREE from "three";
import type { GameSnapshot } from "../engine/game.js";
import { child } from "./shadeKidsView.js";

/** Seconds: how fast the ice grows, how long the children stay by it, how long the shards fly; ticks over which it thins. */
const LOOK = { grow: 0.35, stay: 2.4, shards: 0.7, thin: 6 };

interface Block { root: THREE.Group; ice: THREE.MeshStandardMaterial; edge: THREE.LineBasicMaterial; light: THREE.Sprite; kids: THREE.Sprite[]; from: number; x: number; z: number }

/** A rough upright crystal, wide enough for a lamplighter and a little taller, with smaller ones leaning on it. */
function iceGeometry(k: number) {
  const [r, h] = [[0.72, 2.3], [0.34, 1.25], [0.3, 0.95], [0.38, 0.75]][k]!;
  const g = new THREE.CylinderGeometry(r! * 0.62, r!, h!, 6, 1);
  g.translate(0, h! / 2, 0);
  return g;
}

export class IceBlocksView {
  readonly root = new THREE.Group();
  private blocks = new Map<number, Block>();
  private shards: { m: THREE.Mesh; v: THREE.Vector3; from: number }[] = [];
  private geo = [0, 1, 2, 3].map(iceGeometry);
  private edges = this.geo.map((g) => new THREE.EdgesGeometry(g, 20));
  private chip = new THREE.TetrahedronGeometry(0.28);
  private chipMat = new THREE.MeshStandardMaterial({ color: "#d4f0ff", emissive: "#4a9ccc", emissiveIntensity: 0.6, roughness: 0.2, flatShading: true });

  constructor(private toX: (x: number) => number, private toZ: (y: number) => number, private glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {}

  private make(time: number): Block {
    const root = new THREE.Group();
    const ice = new THREE.MeshStandardMaterial({ color: "#bfe6ff", roughness: 0.12, transparent: true, opacity: 0.5, depthWrite: false, emissive: "#2f7cb0", emissiveIntensity: 0.55, flatShading: true });
    const edge = new THREE.LineBasicMaterial({ color: "#eefaff", transparent: true, opacity: 0.85, depthWrite: false });
    this.geo.forEach((g, k) => {
      const m = new THREE.Mesh(g, ice), a = k * 2.1;
      if (k) (m.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62), (m.rotation.z = -Math.cos(a) * 0.28), (m.rotation.x = Math.sin(a) * 0.28));
      m.renderOrder = 4;
      const line = new THREE.LineSegments(this.edges[k], edge);
      line.renderOrder = 4;
      m.add(line);
      root.add(m);
    });
    const light = this.glow("#8fd4ff", 3, 0.25);
    light.position.y = 1.1;
    root.add(light);
    const kids = [-1, 1].map((side) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: child("ring", side > 0, side > 0) }));
      s.scale.set(1.7, 2.1, 1);
      s.position.set(side * 1.25, 1.05, 0.35);
      s.renderOrder = 5;
      root.add(s);
      return s;
    });
    this.root.add(root);
    return { root, ice, edge, light, kids, from: time, x: 0, z: 0 };
  }

  update(snap: GameSnapshot, t: number, time: number) {
    const v = snap.blocks, now = new Set(v?.iced.map(([id]) => id));
    for (const [id, b] of this.blocks) {
      if (now.has(id)) continue;
      this.root.remove(b.root);
      b.ice.dispose();
      b.edge.dispose();
      [b.light, ...b.kids].forEach((s) => s.material.dispose());
      this.blocks.delete(id);
      if (!v?.out.some((o) => o[0] === id)) continue;
      for (let k = 0; k < 14; k++) {
        const m = new THREE.Mesh(this.chip, this.chipMat), a = k * 2.4;
        m.position.set(b.x, 0.3 + (k % 5) * 0.4, b.z);
        this.shards.push({ m, v: new THREE.Vector3(Math.cos(a) * (2 + (k % 3)), 2 + (k % 4), Math.sin(a) * (2 + (k % 3))), from: time });
        this.root.add(m);
      }
    }
    for (const [id, left] of v?.iced ?? []) {
      const p = snap.players.find((o) => o.id === id);
      if (!p) continue;
      let b = this.blocks.get(id);
      if (!b) this.blocks.set(id, (b = this.make(time)));
      b.x = this.toX(p.px + (p.x - p.px) * Math.min(1, t));
      b.z = this.toZ(p.py + (p.y - p.py) * Math.min(1, t));
      const age = time - b.from, up = Math.min(1, Math.max(0.05, age / LOOK.grow)), thin = Math.min(1, (left - Math.min(1, t)) / LOOK.thin);
      b.root.position.set(b.x, 0, b.z);
      b.root.scale.set(0.9 + 0.1 * up, up, 0.9 + 0.1 * up);
      // Its last seconds: thinner, and trembling.
      b.edge.opacity = 0.35 + 0.5 * Math.max(0, thin);
      b.ice.opacity = 0.24 + 0.34 * Math.max(0, thin);
      b.root.rotation.y = id + (thin < 1 ? Math.sin(time * 40) * 0.02 : 0);
      b.light.material.opacity = 0.22 + 0.06 * Math.sin(time * 2 + id);
      b.kids.forEach((s, k) => {
        s.visible = age < LOOK.stay && (age < LOOK.stay - 0.5 || Math.floor(time * 12 + k) % 2 === 0);
        s.material.map = child(Math.floor(time * 4) % 2 ? "ring" : "ring2", k === 1, k === 1);
      });
    }
    this.shards = this.shards.filter((s) => {
      const a = time - s.from;
      if (a > LOOK.shards || a < 0) return void this.root.remove(s.m), false;
      s.m.position.addScaledVector(s.v, 0.016);
      s.v.y -= 0.22;
      s.m.rotation.set(a * 9, a * 7, 0);
      s.m.scale.setScalar(1 - a / LOOK.shards);
      return true;
    });
  }
}
