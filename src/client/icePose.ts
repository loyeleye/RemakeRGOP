// Caught by the ice mid-panic (Bramble Mere): the figure's own bones turned into one of a few frightened poses and left
// there, with its clips stopped. No clip is needed for it, so it works on any model with the lamplighters' bones or the cast's.

import * as THREE from "three";

type V = readonly [number, number, number];
/**
 * Which way each part points, as the figure sees it: out to its own side, up, forward. `lean` tips the back (negative is
 * away), `look` turns the head: up, and to its left.
 */
interface Panic { lean: number; look: readonly [number, number]; armL: [V, V]; armR: [V, V]; legL: [V, V]; legR: [V, V] }

const PANICS: Panic[] = [
  // An arm thrown up before the face, the staff flung wide, a foot sliding back.
  { lean: -0.3, look: [-0.3, -0.45], armL: [[0.45, 0.35, 0.85], [-0.55, 0.85, 0.35]], armR: [[0.9, 0.35, -0.1], [0.45, 0.85, 0.3]], legL: [[0.25, -0.85, 0.6], [0.1, -1, -0.35]], legR: [[0.3, -0.95, -0.35], [0.1, -0.8, -0.7]] },
  // Reaching up for the way out, head thrown back.
  { lean: -0.16, look: [-0.6, 0.15], armL: [[0.4, 0.95, 0.35], [-0.05, 1, 0.25]], armR: [[0.75, 0.1, 0.55], [0.1, 0.75, 0.7]], legL: [[0.2, -0.95, 0.35], [0.05, -0.85, -0.6]], legR: [[0.25, -1, -0.15], [0.1, -1, -0.3]] },
  // Cowering: bent over, both arms up round the head, knees together.
  { lean: 0.34, look: [0.15, 0.4], armL: [[0.65, 0.6, 0.5], [-0.5, 0.85, 0.1]], armR: [[0.7, 0.45, 0.55], [-0.2, 0.95, 0.2]], legL: [[0.05, -0.75, 0.75], [0.05, -0.85, -0.65]], legR: [[0.05, -0.8, 0.65], [0.1, -0.8, -0.75]] },
];

const find = (body: THREE.Object3D, ...names: string[]) => names.map((n) => body.getObjectByName(n)).find(Boolean) ?? null;

/** Puts the figure in one of the poses, and returns what puts its bones back as they were. */
export function panic(body: THREE.Object3D, which: number): () => void {
  const p = PANICS[which % PANICS.length]!, was: [THREE.Object3D, THREE.Quaternion][] = [];
  const inv = new THREE.Quaternion(), at = new THREE.Vector3(), to = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Quaternion();
  body.updateWorldMatrix(true, true);
  body.getWorldQuaternion(inv);
  const world = inv.clone();
  /** Turns a bone by a turn given in the figure's own space. */
  const turn = (bone: THREE.Object3D, by: THREE.Quaternion) => {
    was.push([bone, bone.quaternion.clone()]);
    bone.parent!.getWorldQuaternion(up);
    // world turn = W * by * W^-1, brought into the bone's parent's space.
    const w = world.clone().multiply(by).multiply(world.clone().invert());
    bone.quaternion.premultiply(up.clone().invert().multiply(w).multiply(up));
    bone.updateWorldMatrix(false, true);
  };
  /** Points a bone, which runs from itself to `end`, along `dir`. */
  const point = (bone: THREE.Object3D | null, end: THREE.Object3D | null, dir: V, side: number) => {
    if (!bone || !end) return;
    bone.getWorldPosition(at);
    end.getWorldPosition(to);
    to.sub(at).normalize().applyQuaternion(world.clone().invert());
    turn(bone, q.setFromUnitVectors(to, new THREE.Vector3(dir[0] * side, dir[1], dir[2]).normalize()).clone());
  };
  const spine = find(body, "spine"), head = find(body, "head");
  if (spine) turn(spine, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), p.lean));
  if (head) turn(head, new THREE.Quaternion().setFromEuler(new THREE.Euler(p.look[0], p.look[1], 0, "YXZ")));
  for (const [s, arm, leg] of [["L", p.armL, p.legL], ["R", p.armR, p.legR]] as const) {
    const upper = find(body, `upper_arm${s}`, `upperArm_${s}`), fore = find(body, `forearm${s}`, `foreArm_${s}`), hand = find(body, `hand${s}`, `hand_${s}`);
    const thigh = find(body, `thigh${s}`, `thigh_${s}`), shin = find(body, `shin${s}`, `shin_${s}`), foot = find(body, `foot${s}`, `foot_${s}`);
    const side = s === "L" ? 1 : -1;
    point(upper, fore, arm[0], side);
    point(fore, hand, arm[1], side);
    point(thigh, shin, leg[0], side);
    point(shin, foot, leg[1], side);
  }
  return () => was.reverse().forEach(([b, r]) => b.quaternion.copy(r));
}
