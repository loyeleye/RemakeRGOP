// Rook knocked down and thrown clear (run 3's knockdown, FIGHT_LOOK.thrown): flown along a low arc from his old spot to
// his new one, down on his own knocked clip, dazed, and up on getup as his ticks down end. Run 8's thief and run 6's offspring use it.
import * as THREE from "three";
import { FIGHT_LOOK } from "./offspring-dress.js";

/** What the knockdown needs of Rook's figure (view3d.ts hands it over): his root, his body, his clips, and a way to face him. */
export interface RookRig {
  root: THREE.Object3D;
  body: THREE.Object3D | null;
  anim: { has(move: string): boolean; hold(move: string, timeScale?: number, fade?: number): boolean; release(): void } | null;
  face: (a: number) => void;
}

/** A throw as a room's view gives it: board tiles from and to, the tick it began and how many ticks he is down. */
export type Thrown = { from: { x: number; y: number }; to: { x: number; y: number }; tick: number; ticks: number };

function canvasTex(draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class KnockFx {
  private glowMap = canvasTex((g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  private starMap = canvasTex((g) => {
    g.translate(32, 32);
    g.fillStyle = "#fff";
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 9 : 28, a = (i * Math.PI) / 4;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  });
  private daze: { stars: THREE.Sprite[]; dust: THREE.Sprite } | null = null;
  private clip: { tick: number; anim: NonNullable<RookRig["anim"]>; up: boolean } | null = null;
  private tilted: THREE.Object3D | null = null;

  private glow(color: string, size: number, opacity = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowMap, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.scale.setScalar(size);
    return s;
  }

  /** Each frame, after the figures are placed. `parent` takes the stars and dust; `bx`, `bz` turn board tiles into the world's x and z. */
  step(th: Thrown | null, o: { t: number; tick: number; time: number; rook: RookRig | null; parent: THREE.Object3D; bx: (x: number) => number; bz: (y: number) => number }) {
    const T = FIGHT_LOOK.thrown, R = o.rook?.root ?? null, A = o.rook?.anim && o.rook.anim.has("knocked") && o.rook.anim.has("getup") ? o.rook.anim : null;
    const e = th ? o.tick - th.tick + Math.max(0, Math.min(1, o.t)) : 99;
    if (!th || !R || e < 0 || e >= th.ticks + 0.05) {
      if (this.clip) (this.clip.anim.release(), (this.clip = null));
      if (this.tilted) (this.tilted.quaternion.identity(), (this.tilted = null));
      if (this.daze) (this.daze.stars.forEach((s) => (s.visible = false)), (this.daze.dust.visible = false));
      return;
    }
    if (!this.daze) {
      const stars = Array.from({ length: T.stars }, () => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.starMap, color: T.starColor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        s.scale.setScalar(T.starSize);
        s.renderOrder = 5;
        return s;
      });
      const dust = this.glow(T.dust, T.dustSize, 0);
      o.parent.add(...stars, dust);
      this.daze = { stars, dust };
    }
    const a = { x: o.bx(th.from.x), z: o.bz(th.from.y) }, b = { x: o.bx(th.to.x), z: o.bz(th.to.y) };
    const k = Math.min(1, e / T.flight), ease = 1 - (1 - k) * (1 - k);
    let dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1, high = T.high * Math.min(1, len / 1.5);
    (dx /= len), (dz /= len);
    const bounce = k >= 1 ? Math.max(0, Math.sin(Math.min(1, (e - T.flight) / 0.25) * Math.PI)) * 0.08 : 0;
    R.position.set(a.x + (b.x - a.x) * ease, Math.sin(Math.PI * k) * high + bounce, a.z + (b.z - a.z) * ease);
    const v = new THREE.Vector3();
    let up: number;
    if (A && o.rook) {
      // His own clips: knocked as he goes down, held flat, then getup timed to end as his ticks down do.
      const face = Math.atan2(-dx, -dz), getup = 1.6 / T.getupSpeed / 0.6, from = th.ticks - getup;
      o.rook.face(face);
      if (o.rook.body) o.rook.body.rotation.y = face;
      if (this.clip?.tick !== th.tick) (this.clip = { tick: th.tick, anim: A, up: false }), A.hold("knocked", T.knockedSpeed, 0.08);
      if (!this.clip.up && e >= from) (this.clip.up = true), A.hold("getup", T.getupSpeed, 0);
      up = Math.max(0, Math.min(1, (e - from) / getup));
      const lie = Math.min(1, e / (1.1 / T.knockedSpeed / 0.6)) * (1 - up);
      v.set(R.position.x + dx * 1.45 * lie, 1.55 - 1.3 * lie, R.position.z + dz * 1.45 * lie);
    } else {
      // No clips: tipped over backwards, head along the way he was knocked; up again over the last ticks.
      up = Math.max(0, Math.min(1, (e - (th.ticks - T.rise)) / T.rise));
      const tilt = ((T.tilt * Math.PI) / 180) * ease * (1 - up * up * (3 - 2 * up));
      R.quaternion.setFromAxisAngle(v.set(dz, 0, -dx), tilt);
      this.tilted = R;
      v.set(0, 1.55, 0).applyQuaternion(R.quaternion).add(R.position);
    }
    const fade = Math.min(1, Math.max(0, (e - T.flight * 0.6) / 0.2)) * (1 - Math.max(0, up - 0.6) / 0.4);
    this.daze.stars.forEach((s, i) => {
      const ang = o.time * T.starSpin + (i * 2 * Math.PI) / T.stars;
      s.visible = fade > 0.01;
      s.position.set(v.x + Math.cos(ang) * 0.35, v.y + 0.25 + Math.sin(ang * 2) * 0.05, v.z + Math.sin(ang) * 0.35);
      s.material.opacity = fade * (0.75 + 0.25 * Math.sin(o.time * 11 + i));
      s.material.rotation = o.time * 3 + i;
    });
    const d = (e - T.flight) / 0.7, D = this.daze.dust;
    D.visible = d >= 0 && d < 1;
    if (D.visible) {
      D.position.set(b.x + dx * 0.8, 0.25 + d * 0.3, b.z + dz * 0.8);
      D.scale.setScalar(T.dustSize * (0.5 + d));
      D.material.opacity = 0.55 * (1 - d);
    }
  }
}
