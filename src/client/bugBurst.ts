// Lantern bug "burst into sparkles" effect. Pair it with the model's "burst" clip: play the clip
// once (LoopOnce, clampWhenFinished) and call spawnBugBurst at the same moment, at the bug's
// lantern_core world position. Remove the bug's rig when the clip finishes (0.7 s).
import * as THREE from "three";

let STAR: THREE.Texture | null = null;
/** A soft four-point star, drawn once. */
function starTexture() {
  if (STAR) return STAR;
  const S = 64, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const glow = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  glow.addColorStop(0, "rgba(255,255,255,0.9)");
  glow.addColorStop(0.25, "rgba(255,255,255,0.25)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, S, S);
  g.fillStyle = "#fff";
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, r = i % 2 ? S * 0.07 : S * 0.48;
    g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
  }
  g.fill();
  STAR = new THREE.CanvasTexture(c);
  return STAR;
}

interface Bit { s: THREE.Sprite; v: THREE.Vector3; life: number; age: number; size: number; spin: number }

export class BugBurst {
  readonly root = new THREE.Group();
  private bits: Bit[] = [];
  private flash: THREE.Sprite;
  private age = 0;

  /**
   * @param pos   world position (the bug's lantern_core)
   * @param scale the bug's size in world units (its body height); 0.6 for the demo
   * @param tint  optional wisp colour mixed into some sparkles (e.g. when it was carrying)
   */
  constructor(pos: THREE.Vector3, scale = 0.6, tint?: THREE.ColorRepresentation, count = 64) {
    this.root.position.copy(pos);
    const tex = starTexture();
    const palette = [new THREE.Color("#fff4d6"), new THREE.Color("#ffd27a"), new THREE.Color("#ffe9b0"), new THREE.Color("#ffffff")];
    if (tint) palette.push(new THREE.Color(tint), new THREE.Color(tint));
    for (let i = 0; i < count; i++) {
      // Every other star is solid in the team colour (normal blending), so the burst still reads on
      // light stone, where glowing white-gold alone washes out.
      const solid = i % 2 === 1;
      const col = solid ? new THREE.Color(tint ?? "#ff9a00") : palette[i % palette.length]!.clone().multiplyScalar(2.2);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: col, transparent: true, depthWrite: false, depthTest: false, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending }));
      s.renderOrder = 10;
      // Outward on a sphere, a bit more up than down, like the lantern breathing out.
      const dir = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.6 - 0.5, Math.random() * 2 - 1).normalize();
      const speed = scale * (1.8 + Math.random() * 2.6);
      const size = scale * (0.16 + Math.random() * 0.22);
      s.scale.setScalar(size);
      this.root.add(s);
      this.bits.push({ s, v: dir.multiplyScalar(speed), life: 0.9 + Math.random() * 0.8, age: -Math.random() * 0.08, size, spin: (Math.random() - 0.5) * 8 });
    }
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color("#fff1c9").multiplyScalar(3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.flash.scale.setScalar(0.001);
    this.root.add(this.flash);
    this.flashSize = scale * 2.6;
  }
  private flashSize: number;

  /** Advance; returns false when finished (then remove root from the scene). */
  update(dt: number) {
    this.age += dt;
    // A quick white-gold pop at the lantern.
    const f = this.age / 0.18;
    this.flash.scale.setScalar(f < 1 ? this.flashSize * Math.sin(f * Math.PI) + 0.001 : 0.001);
    this.flash.material.rotation += dt * 3;
    let alive = f < 1;
    for (const b of this.bits) {
      b.age += dt;
      if (b.age < 0) { b.s.visible = false; alive = true; continue; }
      b.s.visible = true;
      const t = b.age / b.life;
      if (t >= 1) { b.s.visible = false; continue; }
      alive = true;
      b.v.multiplyScalar(Math.exp(-3.2 * dt)); // drag: fast out, then hang and drift
      b.v.y += 0.35 * dt;                      // a gentle lift, like embers
      b.s.position.addScaledVector(b.v, dt);
      const twinkle = 0.65 + 0.35 * Math.sin(b.age * 38 + b.spin * 10);
      b.s.material.opacity = (1 - t) ** 0.8 * twinkle;
      b.s.scale.setScalar(b.size * (t < 0.15 ? t / 0.15 : 1 - 0.5 * t));
      b.s.material.rotation += b.spin * dt;
    }
    return alive;
  }

  dispose() {
    for (const b of this.bits) b.s.material.dispose();
    this.flash.material.dispose();
    this.root.removeFromParent();
  }
}

/** Convenience: add a burst to the scene and return it; call .update(dt) each frame until false. */
export function spawnBugBurst(scene: THREE.Object3D, pos: THREE.Vector3, scale = 0.6, tint?: THREE.ColorRepresentation) {
  const b = new BugBurst(pos, scale, tint);
  scene.add(b.root);
  return b;
}
