// The flashback's trial: the maps thread's training hall (models/training-island.pack.json, base64 glbs by name;
// TRIAL_PIECES in engine/trial.ts), approved by Ladi on 30 Nov. The colonnade roof is drawn see-through so the walks
// under it stay readable from the game's camera (its own piece for that). World units are tiles, the origin at the
// bank, x east and z south.

import * as THREE from "three";
import { TRIAL_PIECES, trialTilePieces } from "../engine/trial.js";
import { dressed } from "./camp-dress.js";
import { parsePacked } from "./yard-dress.js";

/** How see-through the colonnade roof is over the walks (the build's pick). */
const ROOF_OPACITY = 0.35;

let pieces: Promise<Record<string, THREE.Object3D>> | null = null;
function loadPieces() {
  pieces ??= fetch("models/training-island.pack.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))))
    .then((b64s) => Promise.all(Object.entries(b64s).map(([n, b64]) => parsePacked(b64).then((g) => [n, dressed(g.scene)] as const))))
    .then((es) => Object.fromEntries(es));
  return pieces;
}

/** The training hall's pieces, added to `group` once they are in. */
export function dressTrial(group: THREE.Group) {
  loadPieces()
    .then((ms) => {
      if (!group.parent) return;
      for (const p of [...TRIAL_PIECES, ...trialTilePieces()]) {
        const src = ms[p.m];
        if (!src) continue;
        const o = src.clone();
        o.position.set(p.at[0], 0, p.at[1]);
        o.rotation.y = ((p.yaw ?? 0) * Math.PI) / 180;
        if (p.m === "trial-hall-roof")
          o.traverse((x) => {
            const m = x as THREE.Mesh;
            if (!m.isMesh) return;
            m.castShadow = false;
            m.material = (Array.isArray(m.material) ? m.material : [m.material]).map((mat) => Object.assign(mat.clone(), { transparent: true, opacity: ROOF_OPACITY, depthWrite: false }))[0]!;
          });
        group.add(o);
      }
    })
    .catch(() => {
      /* missing: the court stays bare */
    });
}
