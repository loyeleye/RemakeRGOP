// What a player skin (engine/skins.ts) needs on top of its model: its cloth in the guild's colour, and the guild's staff.

import * as THREE from "three";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { HELD_CLIPS, type SkinDef } from "../engine/skins.js";

/** How much brighter the dyed cloth is than the cloth it was: the guild's colour has to show from high above. */
const DYE_LIFT = 2;
/** Cloth is dyed where the texture's alpha is under this (engine/skins.ts). */
const CLOTH = 200;

const dyes = new Map<string, THREE.Texture>();

/** The skin's texture with its cloth in this colour, folds and shading kept. Made once for each skin and colour. */
export function dyedTexture(map: THREE.Texture, skin: SkinDef, color: string): THREE.Texture {
  const key = `${skin.id} ${color}`, have = dyes.get(key);
  if (have) return have;
  const img = map.image as CanvasImageSource & { width: number; height: number };
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height), d = px.data, n = parseInt(color.slice(1), 16);
  const to = [n >> 16, (n >> 8) & 255, n & 255], top = Math.max(...to);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! >= CLOTH) continue;
    const k = Math.min(1, (Math.max(d[i]!, d[i + 1]!, d[i + 2]!) / 255) * DYE_LIFT) * (255 / top);
    d[i + 3] = 255;
    for (let j = 0; j < 3; j++) d[i + j] = to[j]! * k;
  }
  g.putImageData(px, 0, 0);
  const t = new THREE.CanvasTexture(c);
  // Read the way the model's own texture is.
  t.flipY = map.flipY;
  t.colorSpace = map.colorSpace;
  t.channel = map.channel;
  (t.wrapS = map.wrapS), (t.wrapT = map.wrapT);
  t.anisotropy = map.anisotropy;
  dyes.set(key, t);
  return t;
}

/** How tall a guild's lamplighter stands in the world. */
const ROBE_TALL = 1.8;

interface Staff {
  geometry: THREE.BufferGeometry;
  /** Its foot, below the hand. */
  foot: number;
  material: THREE.Material;
}
const staffs = new Map<THREE.Object3D, Staff | null>();

/** Stand a rigged body as its idle clip starts, and bring its matrices up to date. */
function stand(body: THREE.Object3D, idle?: THREE.AnimationClip) {
  if (idle) {
    const mixer = new THREE.AnimationMixer(body);
    mixer.clipAction(idle).play();
    mixer.update(0);
  }
  body.updateMatrixWorld(true);
}

/**
 * The staff cut out of a guild's model (it is one mesh with its lamplighter, on a bone of its own), as it is held when they
 * stand idle: measured from the holding hand, upright, in shares of the lamplighter's height (the models are one unit tall).
 */
function staffOf(robe: THREE.Object3D, idle?: THREE.AnimationClip): Staff | null {
  if (staffs.has(robe)) return staffs.get(robe)!;
  const body = skeletonClone(robe);
  stand(body, idle);
  const hand = body.getObjectByName("handR");
  let out: Staff | null = null;
  body.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (out || !hand || !m.isSkinnedMesh) return;
    const k = m.skeleton.bones.findIndex((b) => b.name === "staff"), src = m.geometry, index = src.index;
    if (k < 0 || !index) return;
    m.skeleton.update();
    const { position, uv, skinIndex, skinWeight } = src.attributes as Record<string, THREE.BufferAttribute>;
    const own = (i: number) => {
      let w = 0;
      for (let c = 0; c < 4; c++) if (skinIndex!.getComponent(i, c) === k) w += skinWeight!.getComponent(i, c);
      return w > 0.5;
    };
    const at = hand.getWorldPosition(new THREE.Vector3()), v = new THREE.Vector3(), pos: number[] = [], uvs: number[] = [];
    for (let t = 0; t < index.count; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (!tri.every(own)) continue;
      for (const i of tri) {
        m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).sub(at);
        pos.push(v.x, v.y, v.z);
        uvs.push(uv!.getX(i), uv!.getY(i));
      }
    }
    if (!pos.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    // The shaft runs through the bone, not beside it: centre it on its lower part.
    geometry.computeBoundingBox();
    const foot = -geometry.boundingBox!.min.y;
    let x = 0, z = 0, n = 0;
    for (let i = 0; i < pos.length; i += 3) if (pos[i + 1]! < 0) (x += pos[i]!), (z += pos[i + 2]!), n++;
    if (n) geometry.translate(-x / n, 0, -z / n);
    geometry.computeVertexNormals();
    out = { geometry, foot, material: (Array.isArray(m.material) ? m.material[0]! : m.material).clone() };
  });
  staffs.set(robe, out);
  return out;
}

/** The clips a skin plays in a round: its own that carry a staff, under the names the guilds' models use. */
export function heldClips(clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  return HELD_CLIPS.flatMap((name) => {
    const c = clips.find((a) => a.name === `held-${name}`);
    return c ? [Object.assign(c.clone(), { name })] : [];
  });
}

/** Put the guild's staff in a skin's right hand. It is named as the robe's staff bone is, so the lantern's glow rides on it. */
export function giveStaff(body: THREE.Object3D, clips: THREE.AnimationClip[], robe: THREE.Object3D, robeIdle?: THREE.AnimationClip) {
  const made = staffOf(robe, robeIdle), hold = body.getObjectByName("prop_R");
  if (!made || !hold) return;
  // Measured on a copy standing at ease: how high the hand is, and how big the bone's units are.
  const at = skeletonClone(body);
  at.position.set(0, 0, 0);
  at.rotation.set(0, 0, 0);
  stand(at, heldClips(clips).find((c) => c.name === "idle"));
  const bone = at.getObjectByName("prop_R")!, unit = bone.getWorldScale(new THREE.Vector3()).y, high = bone.getWorldPosition(new THREE.Vector3()).y;
  const staff = new THREE.Mesh(made.geometry, made.material);
  staff.name = "staff";
  staff.castShadow = true;
  staff.frustumCulled = false;
  // As tall as it is in the guild's own hand, whoever holds it, and held so that its foot stands just off the ground.
  staff.scale.setScalar(ROBE_TALL / unit);
  staff.position.y = (made.foot * ROBE_TALL + 0.03 - high) / unit;
  hold.add(staff);
}
