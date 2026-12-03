// Part 2's day walk between runs 5 and 6 (server/daywalk.ts), on the maps thread's four boards (engine/daywalk-boards.ts)
// and dressed plainly until they dress them: the ground painted tile by tile (road, yard, side path, the dark ground
// past the sign), the hamlet's houses as low blocks with their doorways open, cold lamp posts along the lane, plain
// blocks for the things by the road, and the shapes that stand at the far end of the unlamped path. A ring on the
// ground marks a thing a tap still answers. World units are tiles, the origin at the board's middle, x east and z south.

import * as THREE from "three";
import { DAYWALK_THINGS, walkPieces, walkSize, type Stretch } from "../engine/daywalk.js";
import type { StoryView } from "../engine/protocol.js";
import { dressWalkGround } from "./walk-ground.js";

type Walk = NonNullable<StoryView["daywalk"]>;

/** The look's numbers (the build's). */
export const DAYWALK_LOOK = {
  /** Tiles on the screen's short side: the eye goes with him. */
  viewSpan: 22,
  /** The ground: the road's packed earth a shade paler than the land, the side path, the hamlet's yard, the dark ground past the sign; the land at dusk (stretch 4). */
  road: { color: "#b9b09c", path: "#a39a88", yard: "#9a917e", dark: "#2b2733", land: "#8f8672", dusk: "#7a6c62", duskRoad: "#a2978a" },
  /** A house: its walls' height and its roof's (low, so a doorway on its far side still shows who stands in it). */
  house: { wall: 1.3, roof: 0.2, color: "#7c7468", roofColor: "#5c544a" },
  ring: { color: "#ffe2a0", r: 0.75, pulse: 0.25, sec: 1.6 },
  shape: { color: "#07060c", opacity: 0.88, w: 0.8, h: 1.9, sway: 0.05, ease: 2.5 },
  cold: { color: "#9cc4ff" },
};

const box = (w: number, h: number, d: number, color: string, y = h / 2, emissive?: string) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...(emissive ? { emissive, emissiveIntensity: 1.6 } : {}) }));
  m.position.y = y;
  return m;
};

const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
const piece = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = true;
  return o;
};

/** The words on the sign, painted by hand on weathered boards. */
function signTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#8a7458";
  g.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 32) (g.fillStyle = "rgba(40,28,18,0.5)"), g.fillRect(0, y, 256, 2);
  for (let i = 0; i < 40; i++) (g.fillStyle = `rgba(60,44,30,${0.1 + Math.random() * 0.2})`), g.fillRect(Math.random() * 256, Math.random() * 128, 30 + Math.random() * 60, 1);
  g.fillStyle = "#1e1612";
  g.font = "bold 21px serif";
  g.textAlign = "center";
  for (const [t, y] of [["PATH AHEAD", 30], ["HAS NO LAMPS.", 56], ["BEWARE OF", 86], ["NIGHTSHADES.", 112]] as const) g.fillText(t, 128 + (Math.random() - 0.5) * 4, y);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function thing(kind: string): THREE.Group {
  const g = new THREE.Group();
  const iron = mat("#3a3836", { roughness: 0.6, metalness: 0.5 }), stone = mat("#a89e8e"), wood = mat("#6a5038"), dark = mat("#4a3a2c");
  if (kind === "post") {
    // the marker post: a squared stone post with an iron cap, and iron arms out every way, one mark cut into each
    g.add(piece(new THREE.BoxGeometry(0.3, 1.5, 0.3), stone, 0, 0.75), piece(new THREE.BoxGeometry(0.36, 0.12, 0.36), iron, 0, 1.56));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + 0.3, arm = new THREE.Group();
      arm.add(piece(new THREE.BoxGeometry(0.55, 0.12, 0.04), iron, 0.42, 0, 0), piece(new THREE.BoxGeometry(0.03, 0.08, 0.05), mat("#d8c8a0"), 0.5, 0, 0));
      arm.position.y = 1.25 - k * 0.12;
      arm.rotation.y = a;
      g.add(arm);
    }
  } else if (kind === "thread") {
    // Far off: a thin bright line going up, a walled smudge at its foot.
    const line = box(0.06, 9, 0.06, "#fff2c8", 4.5, "#ffe9a8");
    g.add(line, box(1.6, 0.35, 0.5, "#4a4650", 0.18));
  } else if (kind === "tower") g.add(box(0.7, 2.6, 0.7, "#3c3840"), box(0.9, 0.5, 0.9, "#ffb050", 2.85, "#ff9a30"));
  else if (kind === "lamp") {
    // a hamlet lamp: a timber post, an iron bracket, the lamp trimmed and filled, a cloth hood tied down over it
    const cloth = mat("#8c8476", { roughness: 1 });
    g.add(piece(new THREE.CylinderGeometry(0.07, 0.09, 1.9, 7), wood, 0, 0.95), piece(new THREE.BoxGeometry(0.4, 0.05, 0.05), iron, 0.15, 1.82));
    g.add(piece(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 8), iron, 0.3, 1.6));
    const hood = piece(new THREE.ConeGeometry(0.22, 0.46, 9, 1, true), cloth, 0.3, 1.66);
    (hood.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    g.add(hood, piece(new THREE.TorusGeometry(0.15, 0.018, 5, 12), mat("#4a3a2a"), 0.3, 1.56, 0, Math.PI / 2));
  } else if (kind === "cart") {
    // the loaded handcart: a plank bed on two wheels, its shafts down on the ground, sacks and bundles under a tied cloth
    const cart = new THREE.Group();
    cart.add(piece(new THREE.BoxGeometry(1.5, 0.08, 0.95), wood, 0, 0.62));
    for (const z of [-0.47, 0.47]) cart.add(piece(new THREE.BoxGeometry(1.5, 0.22, 0.05), wood, 0, 0.75, z));
    for (const z of [-0.55, 0.55]) cart.add(piece(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 14), dark, 0.1, 0.42, z, Math.PI / 2));
    for (const z of [-0.36, 0.36]) cart.add(piece(new THREE.BoxGeometry(1.2, 0.06, 0.06), wood, -1.2, 0.36, z, 0, 0, 0.42));
    const sack = mat("#b4a280", { roughness: 1 });
    cart.add(piece(new THREE.SphereGeometry(0.32, 8, 6), sack, -0.35, 0.9, -0.2), piece(new THREE.SphereGeometry(0.3, 8, 6), sack, 0.05, 0.92, 0.22), piece(new THREE.BoxGeometry(0.5, 0.36, 0.5), mat("#7a6448"), 0.42, 0.88, -0.1, 0, 0.3));
    cart.add(piece(new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat("#6e7262", { roughness: 1 }), 0, 0.9, 0));
    cart.children.at(-1)!.scale.set(1.3, 0.55, 0.85);
    cart.rotation.y = 0.35;
    g.add(cart);
  } else if (kind === "hook") g.add(box(0.08, 1.1, 0.08, "#4a4038"), box(0.3, 0.36, 0.3, "#7c7c80", 0.95));
  else if (kind === "sign") {
    // a board on a leaning post, the words painted on it
    const sign = new THREE.Group();
    sign.add(piece(new THREE.BoxGeometry(0.13, 1.8, 0.13), mat("#4e4032"), 0, 0.9));
    sign.add(piece(new THREE.BoxGeometry(1.15, 0.6, 0.06), new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.95 }), 0.05, 1.42, 0.08));
    sign.rotation.set(-0.5, 0, 0.16);
    g.add(sign);
  }
  return g;
}

export class DaywalkFx {
  readonly all = new THREE.Group();
  private things = new Map<string, { root: THREE.Group; ring: THREE.Mesh }>();
  private shapes: { root: THREE.Mesh; at: THREE.Vector3 }[] = [];
  private last = 0;

  constructor(n: Stretch) {
    const { w: W, h: Hh } = walkSize(n), hw = W / 2, hh = Hh / 2;
    // The ground, the road, the wrecks, the road posts and the hamlet's houses: the maps thread's (walk-ground.ts).
    dressWalkGround(this.all, n);
    const { lamps } = walkPieces(n);
    // The lane's lamp posts, cold (the yard's hooded one is a thing of its own).
    for (const [x, y] of lamps) {
      if (DAYWALK_THINGS[n].some((t) => t.at[0] === x && t.at[1] === y)) continue;
      const g = thing("lamp");
      g.position.set(x + 0.5 - hw, 0, y + 0.5 - hh);
      this.all.add(g);
    }
  }

  step(o: { w: Walk; half: { w: number; h: number }; time: number }) {
    const { w, half, time } = o, L = DAYWALK_LOOK, dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    for (const t of w.things) {
      let e = this.things.get(t.id);
      if (!e) {
        const root = thing(t.kind);
        // The cart fills two tiles by two.
        const off = t.kind === "cart" ? 1 : 0.5;
        root.position.set(t.x + off - half.w, 0, t.y + off - half.h);
        const ring = new THREE.Mesh(new THREE.RingGeometry(L.ring.r * 0.82, L.ring.r, 40), new THREE.MeshBasicMaterial({ color: L.ring.color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(0, 0.09, 0);
        root.add(ring);
        this.all.add(root);
        this.things.set(t.id, (e = { root, ring }));
      }
      e.ring.visible = !!t.live;
      const k = 1 + L.ring.pulse * (0.5 + 0.5 * Math.sin((time / L.ring.sec) * Math.PI * 2));
      e.ring.scale.setScalar(k);
    }
    // The shapes: dark slabs, one per spot, easing to wherever the view has them (they step back as she comes).
    while (this.shapes.length < w.shapes.length) {
      const s = w.shapes[this.shapes.length]!, S = L.shape;
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(S.w / 2, Math.max(0.1, S.h * s.h - S.w), 4, 10), new THREE.MeshBasicMaterial({ color: S.color, transparent: true, opacity: S.opacity, depthWrite: false }));
      const at = new THREE.Vector3(s.x + 0.5 - half.w, (S.h * s.h) / 2, s.y + 0.5 - half.h);
      m.position.copy(at);
      this.all.add(m);
      this.shapes.push({ root: m, at });
    }
    this.shapes.forEach((s, i) => {
      const v = w.shapes[i];
      s.root.visible = !!v;
      if (!v) return;
      s.at.set(v.x + 0.5 - half.w, s.at.y, v.y + 0.5 - half.h);
      s.root.position.lerp(s.at, Math.min(1, dt * L.shape.ease));
      s.root.rotation.z = Math.sin(time * 0.7 + i * 1.9) * L.shape.sway;
    });
  }

  dispose() {
    this.all.parent?.remove(this.all);
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
