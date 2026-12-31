// Part 3's lowgrounds city, the rough walk (engine/lowgrounds.ts): its solid tiles as one instanced block each, plain on
// purpose. A window has tens of thousands of them, too many for the per-tile props other boards get.

import * as THREE from "three";
import { Tile, type Board } from "../engine/board.js";

export function lowgroundsBlocks(b: Board, worldX: (x: number) => number, worldZ: (y: number) => number, duskify: (m: THREE.Material) => void): THREE.Object3D {
  const W = b.width, H = b.height, at: number[] = [];
  for (let i = 0; i < W * H; i++) if (b.tiles[i] === Tile.Wall) at.push(i);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: "#5b5248", roughness: 0.95 });
  duskify(mat);
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, at.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  at.forEach((i, k) => {
    const x = i % W, y = Math.floor(i / W);
    m.compose(p.set(worldX(x), 0, worldZ(y)), q, s.set(1, 1.4, 1));
    mesh.setMatrixAt(k, m);
  });
  mesh.count = at.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.frustumCulled = false;
  return mesh;
}
