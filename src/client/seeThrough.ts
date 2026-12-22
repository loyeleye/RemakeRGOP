// Wisps and teleporters show through plants: whatever part of one a plant covers is drawn again over
// the plant, faintly. Walls, hills, houses and people still hide them outright.
//
// How a pixel is known to be "covered by a plant" (the stencil buffer, one bit each):
//   1. everything solid is drawn first, as always;
//   2. then wisps and teleporters, which set a bit wherever they can be seen;
//   3. then the plants, which set another bit wherever they are drawn;
//   4. last, the faint copies, only where both bits are set and the copy lies behind what is there now.
// So nothing is worked out per plant, and the copies of every wisp are three draw calls in all.

import * as THREE from "three";

/** Stencil bits: a wisp's or stone's body, the soft light round it, and a plant. */
const BODY = 1, LIGHT = 2, PLANT = 4;
/** Drawing order within the solid things (0 is everything else), and of the copies among the see-through ones. */
const HIDEABLE_ORDER = 0.1, PLANT_ORDER = 0.2, COPY_ORDER = 0.3;
/** How strongly what a plant covers still shows. */
const SHOWS = { orb: 0.6, stone: 0.5, disc: 0.3, glow: 0.45 };

type Bits = Pick<THREE.Material, "stencilWrite" | "stencilRef" | "stencilFunc" | "stencilFuncMask" | "stencilWriteMask" | "stencilFail" | "stencilZFail" | "stencilZPass">;
const sets = (bit: number): Bits => ({
  stencilWrite: true, stencilRef: bit, stencilFunc: THREE.AlwaysStencilFunc, stencilFuncMask: 0xff, stencilWriteMask: bit,
  stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.ReplaceStencilOp,
});
/** For a copy: only behind a plant. A body's copy clears its bit as it goes, so its far side isn't laid over its near one. */
const behindPlant = (bit: number) => ({
  ...sets(bit), stencilRef: bit | PLANT, stencilFunc: THREE.EqualStencilFunc, stencilFuncMask: bit | PLANT,
  stencilZPass: bit === BODY ? THREE.ZeroStencilOp : THREE.KeepStencilOp,
  transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth,
});

function eachMesh(o: THREE.Object3D, use: (m: THREE.Mesh, mats: THREE.Material[]) => void) {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh) use(m, Array.isArray(m.material) ? m.material : [m.material]);
  });
}

/** Marks everything in `o` as a plant: wisps and teleporters show faintly through it. (Clones of it keep the mark.) */
export function asPlant<T extends THREE.Object3D>(o: T): T {
  eachMesh(o, (m, mats) => {
    m.renderOrder = mats.every((mat) => mat.transparent) ? 0 : PLANT_ORDER;
    for (const mat of mats) Object.assign(mat, sets(PLANT));
  });
  return o;
}

/** The kit models that are plants, by file name. */
export const isPlantModel = (path: string) => /(^|\/)(palm-|jungle-bush|bush-|thorn-bush|shrub-|fir-|bare-tree|tree-|flower-clump)/.test(path);

/** Marks a solid mesh as something that shows through plants. What covers it needs its copy too (`stoneCopy`, `SeeThrough.orb`). */
export function asHideable<T extends THREE.Mesh>(m: T): T {
  m.renderOrder = HIDEABLE_ORDER;
  for (const mat of Array.isArray(m.material) ? m.material : [m.material]) Object.assign(mat, sets(BODY));
  return m;
}

/** The faint copy of a teleporter's stone (a mesh already passed to asHideable). */
export function stoneCopy(im: THREE.InstancedMesh): THREE.InstancedMesh {
  const src = im.material as THREE.Material, mat = Object.assign(src.clone(), behindPlant(BODY), { opacity: SHOWS.stone });
  const copy = new THREE.InstancedMesh(im.geometry, mat, im.count);
  copy.instanceMatrix = im.instanceMatrix;
  // (The carved rune goes first: the stone's copy must not be laid where the rune is.)
  copy.renderOrder = COPY_ORDER + (src.name === "stone_rune" ? 0 : 0.01);
  copy.frustumCulled = false;
  return copy;
}

interface Glow { at: THREE.Vector3; color: THREE.Color; size: number; strength: number }

/** The faint copies of every wisp, and of the light round wisps and teleporters. One for the whole view. */
export class SeeThrough {
  private orbs: THREE.InstancedMesh;
  private marks: THREE.InstancedMesh;
  private glows: THREE.InstancedMesh;
  private pads: Glow[] = [];
  private nOrbs = 0;
  private nGlows = 0;
  private m = new THREE.Matrix4();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  private upright = new THREE.Quaternion();

  constructor(scene: THREE.Scene, orb: THREE.BufferGeometry, glow: THREE.Texture, private most = 160) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const batch = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => {
      const im = new THREE.InstancedMesh(geo, mat, most);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0, this.c);
      im.frustumCulled = false;
      im.renderOrder = order;
      im.count = 0;
      scene.add(im);
      return im;
    };
    this.orbs = batch(orb, new THREE.MeshBasicMaterial({ ...behindPlant(BODY), opacity: SHOWS.orb }), COPY_ORDER);
    // Light is soft and writes nothing itself, so where it could be seen is marked by an unseen square of its size.
    this.marks = batch(quad, new THREE.MeshBasicMaterial({ ...sets(LIGHT), colorWrite: false, depthWrite: false }), HIDEABLE_ORDER);
    this.glows = batch(quad, new THREE.MeshBasicMaterial({ ...behindPlant(LIGHT), map: glow, blending: THREE.AdditiveBlending }), COPY_ORDER);
  }

  /** A new shrine: its teleporters are laid afresh. */
  clearPads() {
    this.pads = [];
  }

  /** A teleporter's light: the pool on the ground (`disc`, already in place) and the glow over it. */
  pad(disc: THREE.Mesh, glow: THREE.Sprite, into: THREE.Object3D) {
    const mark = new THREE.Mesh(disc.geometry, new THREE.MeshBasicMaterial({ ...sets(LIGHT), colorWrite: false, depthWrite: false }));
    const copy = new THREE.Mesh(disc.geometry, new THREE.MeshBasicMaterial({ ...behindPlant(LIGHT), color: (disc.material as THREE.MeshBasicMaterial).color, opacity: SHOWS.disc }));
    mark.renderOrder = HIDEABLE_ORDER;
    copy.renderOrder = COPY_ORDER;
    for (const o of [mark, copy]) (o.position.copy(disc.position), o.quaternion.copy(disc.quaternion), into.add(o));
    this.pads.push({ at: glow.position.clone(), color: glow.material.color.clone(), size: glow.scale.x, strength: glow.material.opacity });
  }

  /** Starts a frame's list of wisps. */
  begin() {
    this.nOrbs = this.nGlows = 0;
  }

  /** One wisp, as it is drawn this frame. */
  orb(at: THREE.Vector3, core: THREE.Mesh, halo: THREE.Sprite, toCam: THREE.Quaternion) {
    if (this.nOrbs >= this.most) return;
    const i = this.nOrbs++;
    this.orbs.setMatrixAt(i, this.m.compose(at, this.upright, core.scale));
    // (The wisp itself is far brighter than white. Its copy is not, or it would shine through as if nothing were there.)
    this.orbs.setColorAt(i, this.c.copy((core.material as THREE.MeshBasicMaterial).color).multiplyScalar(0.45));
    this.glow(at, halo.material.color, halo.scale.x, halo.material.opacity, toCam);
  }

  private glow(at: THREE.Vector3, color: THREE.Color, size: number, strength: number, toCam: THREE.Quaternion) {
    if (this.nGlows >= this.most) return;
    const i = this.nGlows++;
    this.m.compose(at, toCam, this.s.setScalar(size));
    this.marks.setMatrixAt(i, this.m);
    this.glows.setMatrixAt(i, this.m);
    this.glows.setColorAt(i, this.c.copy(color).multiplyScalar(strength * SHOWS.glow));
  }

  /** Ends the list: the teleporters' lights join it, and it goes to the graphics card. */
  end(toCam: THREE.Quaternion) {
    for (const p of this.pads) this.glow(p.at, p.color, p.size, p.strength, toCam);
    this.orbs.count = this.nOrbs;
    this.marks.count = this.glows.count = this.nGlows;
    for (const im of [this.orbs, this.marks, this.glows]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }
}
