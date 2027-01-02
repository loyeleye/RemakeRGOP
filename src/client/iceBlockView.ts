// Whoever Bramble Mere's nightshade children have caught in the dark (engine/shadeKids.ts, IceBlocks): a diamond of ice closed
// round them, standing on its point, and for a moment the two who did it, hand on the ice. It gives no light of its own.
// It thins over its last seconds, and goes in a burst of shards.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { GameSnapshot } from "../engine/game.js";
import { child } from "./shadeKidsView.js";

/** Seconds: how fast the ice grows, how long the children stay by it, how long the shards fly; ticks over which it thins. */
const LOOK = { grow: 0.35, stay: 2.4, shards: 0.7, thin: 6 };

interface Block { root: THREE.Group; gem: THREE.Group; ice: THREE.MeshStandardMaterial; edge: THREE.LineBasicMaterial; kids: THREE.Sprite[]; from: number; x: number; z: number }

/** How far off the ground whoever is in it hangs (tiles). */
export const ICE_LIFT = 0.55;
/** The diamond: how tall, how high its widest point, how wide there, and how many sides. Its lower tip touches the grass. */
const GEM = { h: 3.2, girdle: 1.55, r: 1.12, sides: 6 };

/** A cut diamond standing on its point: a long six-sided crown and a shorter foot, with flat faces. */
function gemGeometry() {
  const top = new THREE.ConeGeometry(GEM.r, GEM.h - GEM.girdle, GEM.sides, 1, true), foot = new THREE.ConeGeometry(GEM.r, GEM.girdle, GEM.sides, 1, true);
  top.translate(0, (GEM.h - GEM.girdle) / 2, 0);
  foot.rotateX(Math.PI);
  foot.translate(0, -GEM.girdle / 2, 0);
  return mergeGeometries([top, foot])!;
}

export class IceBlocksView {
  readonly root = new THREE.Group();
  private blocks = new Map<number, Block>();
  private shards: { m: THREE.Mesh; v: THREE.Vector3; from: number }[] = [];
  private geo = gemGeometry();
  private edges = new THREE.EdgesGeometry(this.geo, 20);
  private chip = new THREE.TetrahedronGeometry(0.28);
  private chipMat = new THREE.MeshStandardMaterial({ color: "#d4f0ff", emissive: "#4a9ccc", emissiveIntensity: 0.6, roughness: 0.2, flatShading: true });

  constructor(private toX: (x: number) => number, private toZ: (y: number) => number) {}

  private make(time: number): Block {
    const root = new THREE.Group();
    const ice = new THREE.MeshStandardMaterial({ color: "#bfe6ff", roughness: 0.12, transparent: true, opacity: 0.5, depthWrite: false, emissive: "#2f7cb0", emissiveIntensity: 0.55, flatShading: true });
    const edge = new THREE.LineBasicMaterial({ color: "#eefaff", transparent: true, opacity: 0.85, depthWrite: false });
    const gem = new THREE.Group(), body = new THREE.Mesh(this.geo, ice), line = new THREE.LineSegments(this.edges, edge);
    gem.position.y = GEM.girdle;
    body.renderOrder = line.renderOrder = 4;
    gem.add(body, line);
    root.add(gem);
    const kids = [-1, 1].map((side) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: child("ring", side > 0, side > 0) }));
      s.scale.set(1.7, 2.1, 1);
      s.position.set(side * 1.45, 1.05, 0.35);
      s.renderOrder = 5;
      root.add(s);
      return s;
    });
    this.root.add(root);
    return { root, gem, ice, edge, kids, from: time, x: 0, z: 0 };
  }

  update(snap: GameSnapshot, t: number, time: number) {
    const v = snap.blocks, now = new Set(v?.iced.map(([id]) => id));
    for (const [id, b] of this.blocks) {
      if (now.has(id)) continue;
      this.root.remove(b.root);
      b.ice.dispose();
      b.edge.dispose();
      b.kids.forEach((s) => s.material.dispose());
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
      // It closes round them from its middle out.
      b.gem.scale.setScalar(up);
      // Its last seconds: thinner, and trembling.
      b.edge.opacity = 0.35 + 0.5 * Math.max(0, thin);
      b.ice.opacity = 0.2 + 0.24 * Math.max(0, thin);
      b.gem.rotation.y = 0.26 + (thin < 1 ? Math.sin(time * 40) * 0.02 : 0);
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
