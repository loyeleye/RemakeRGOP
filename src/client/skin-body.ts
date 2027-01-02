// What a player skin (engine/skins.ts) needs on top of its model: its cloth in the guild's colour, and the guild's staff.

import * as THREE from "three";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { dyed, type SkinDef } from "../engine/skins.js";

/** How much brighter the dyed cloth is than the cloth it was: the guild's colour has to show from high above. */
const DYE_LIFT = 3;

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
    const r = d[i]!, gr = d[i + 1]!, b = d[i + 2]!, hi = Math.max(r, gr, b), span = hi - Math.min(r, gr, b);
    if (hi < 20 || !span) continue;
    const h = 60 * (hi === r ? ((gr - b) / span + 6) % 6 : hi === gr ? (b - r) / span + 2 : (r - gr) / span + 4);
    if (!dyed(skin.dye, h, span / hi)) continue;
    const k = Math.min(1, (hi / 255) * DYE_LIFT) * (255 / top);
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

interface Staff {
  geometry: THREE.BufferGeometry;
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
    geometry.computeVertexNormals();
    out = { geometry, material: (Array.isArray(m.material) ? m.material[0]! : m.material).clone() };
  });
  staffs.set(robe, out);
  return out;
}

/** How far the staff leans forward (radians) in each thing they do: its lantern goes toward the wisp as the arm goes up. */
const LEAN = { walk: 0.06, run: 0.3, pull: 0.5, push: 0.75 };
/** From the wrist to the palm, as a share of the forearm's length. */
const PALM = 0.3;

interface Held {
  staff: THREE.Mesh;
  hand: THREE.Object3D;
  arm: THREE.Object3D;
  /** The staff's foot, below the grip (body units). */
  foot: number;
}
const grip = new THREE.Vector3(), elbow = new THREE.Vector3();

/** Put the guild's staff in a skin's right hand. It is named as the robe's staff bone is, so the lantern's glow rides on it. */
export function giveStaff(body: THREE.Object3D, robe: THREE.Object3D, robeIdle?: THREE.AnimationClip) {
  const made = staffOf(robe, robeIdle), hand = body.getObjectByName("hand_R"), arm = body.getObjectByName("foreArm_R");
  if (!made || !hand || !arm) return;
  const staff = new THREE.Mesh(made.geometry, made.material);
  staff.name = "staff";
  staff.castShadow = true;
  staff.frustumCulled = false;
  // As tall as it is in the guild's own hand, whoever holds it.
  staff.scale.setScalar(1.8 / body.scale.x);
  made.geometry.computeBoundingBox();
  body.userData.held = { staff, hand, arm, foot: -made.geometry.boundingBox!.min.y * staff.scale.y } satisfies Held;
  body.add(staff);
  holdStaff(body, { stride: 0, run: 0, pull: 0, push: 0 });
}

/**
 * Keep a skin's staff in its hand, after its clip has moved. The cast's clips were posed with empty hands, so the staff takes
 * only its place from the hand: how it leans goes by what they are doing (each 0 to 1).
 */
export function holdStaff(body: THREE.Object3D, now: { stride: number; run: number; pull: number; push: number }) {
  const h = body.userData.held as Held | undefined;
  if (!h) return;
  body.worldToLocal(h.hand.getWorldPosition(grip));
  body.worldToLocal(h.arm.getWorldPosition(elbow));
  grip.addScaledVector(elbow.sub(grip), -PALM);
  const lean = Math.min(LEAN.push, Math.min(1, now.stride) * LEAN.walk + now.run * (LEAN.run - LEAN.walk) + now.pull * LEAN.pull + now.push * LEAN.push);
  // Its foot never goes through the ground: a shorter figure holds it higher up.
  grip.y = Math.max(grip.y, h.foot * Math.cos(lean));
  h.staff.position.copy(grip);
  h.staff.rotation.x = lean;
}
