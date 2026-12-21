/**
 * Dark Harvest's gazes drawn as the story mode's fight draws one: a standing lens over what the gaze covers that
 * bends whatever is seen through it, its ripples running in toward the eye, with a faint shimmer so it still reads
 * in the dark, and motes of light drawn in to the eye. The waves and the material are the story's own
 * (offspring-dress.ts, FIGHT_LOOK.warp), so the two read as the same thing.
 */
import * as THREE from "three";

/** The story's numbers: how far the lens bends at full, how tall it stands, how fast its ripples run in, the shimmer, and the motes. */
export const GAZE_WARP = { strength: 2.2, high: 2.4, pull: 0.9, shimmer: 0.35, motes: 14, color: "#e8f6ff", size: 0.35 };

let warpTex: THREE.Texture | null = null;
let shimmerTex: THREE.Texture | null = null;

/** A tiling field of soft bumps as a normal map, and the same waves as a shimmer. */
function warpTextures() {
  if (warpTex && shimmerTex) return { normal: warpTex, shimmer: shimmerTex };
  const n = 128;
  const h = (u: number, v: number) => Math.sin(2 * Math.PI * (u * 3 + v)) + 0.6 * Math.sin(2 * Math.PI * (v * 4 - u * 2)) + 0.4 * Math.sin(2 * Math.PI * (u * 5 + v * 3));
  const c = document.createElement("canvas"), c2 = document.createElement("canvas");
  c.width = c.height = c2.width = c2.height = n;
  const x = c.getContext("2d")!, img = x.createImageData(n, n), x2 = c2.getContext("2d")!, im2 = x2.createImageData(n, n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = i / n, v = j / n, e = 1 / n, dx = (h(u + e, v) - h(u - e, v)) / (2 * e), dy = (h(u, v + e) - h(u, v - e)) / (2 * e);
      const len = Math.hypot(dx * 0.02, dy * 0.02, 1), o = (j * n + i) * 4;
      img.data[o] = 128 + 127 * ((-dx * 0.02) / len);
      img.data[o + 1] = 128 + 127 * ((-dy * 0.02) / len);
      img.data[o + 2] = 255 / len;
      img.data[o + 3] = 255;
      const s = Math.max(0, h(u, v) / 2);
      im2.data[o] = im2.data[o + 1] = im2.data[o + 2] = Math.round(255 * Math.min(1, s * s));
      im2.data[o + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  x2.putImageData(im2, 0, 0);
  const wrap = (t: THREE.Texture) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.5, 0.5);
    return t;
  };
  warpTex = wrap(new THREE.CanvasTexture(c));
  shimmerTex = wrap(new THREE.CanvasTexture(c2));
  return { normal: warpTex, shimmer: shimmerTex };
}

/** The lens over a flat shape drawn in x, y (pointing along +x), stood up `high` tall. Its bend and shimmer start at 0. */
export function gazeLens(shape: THREE.Shape, high = GAZE_WARP.high) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: high, bevelEnabled: false, curveSegments: 24 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, high, 0);
  const t = warpTextures();
  // Each lens scrolls its own copy of the maps, so two gazes don't fight over one offset.
  const normal = t.normal.clone(), shimmer = t.shimmer.clone();
  normal.needsUpdate = shimmer.needsUpdate = true;
  const mat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", metalness: 0, roughness: 0, transmission: 1, thickness: 1.2, ior: 1.25, normalMap: normal, normalScale: new THREE.Vector2(0, 0), emissive: new THREE.Color(GAZE_WARP.color), emissiveMap: shimmer, emissiveIntensity: 0, transparent: true, opacity: 1, depthWrite: false });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 5;
  return m;
}

/** Sets a lens's bend and shimmer for how far into its gaze it is (`k`, 0 to 1), its ripples running in toward the eye. */
export function stepLens(lens: THREE.Mesh, k: number, time: number) {
  const m = lens.material as THREE.MeshPhysicalMaterial;
  m.normalScale.setScalar(GAZE_WARP.strength * k * k);
  // The maps are drawn from +x toward the eye at 0: run them back along x.
  m.normalMap!.offset.set(time * GAZE_WARP.pull, time * 0.13);
  m.emissiveMap!.offset.copy(m.normalMap!.offset);
  m.emissiveIntensity = GAZE_WARP.shimmer * k;
}

let moteTex: THREE.Texture | null = null;
/** A soft round mote of light. */
export function gazeMote() {
  if (!moteTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const x = c.getContext("2d")!, g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0.5)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    moteTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex, color: GAZE_WARP.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(GAZE_WARP.size);
  s.renderOrder = 63;
  return s;
}
