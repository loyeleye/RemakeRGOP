// Run 9's own things on the city's board (Part 2, the shuttered lantern), drawn in code: the lantern's beam on the ground,
// the warehouse brazier's fire as the lights come in, the flooded drain's water, and the bell in the tower. city-dress.ts
// draws the place and calls this with the run's view; world units are tiles, as there.

import * as THREE from "three";
import { CITY, cityChar, type CityView } from "../engine/city.js";

/** The look's numbers (the build's). */
export const CITY9_LOOK = {
  /** The beam on the ground: its colour, and its colour while the lantern carries over water. */
  beam: { color: "#ffd9a0", wet: "#bfe4ff", opacity: 0.5, spread: 1.5, y: 0.19 },
  /** The brazier's fire at full: flames this high, a glow this wide; a banked light makes it leap by `leap` for a moment. */
  fire: { h: 2.5, glow: 8, color: "#ffb24a", core: "#fff0c0", leap: 0.35 },
  /** The flooded drain, laid over the beam's strip so it stays water in the light; `open`: its sheen while the lantern carries over it. */
  water: { color: "#1c3f60", sheen: "#7fb8e6", y: 0.2, opacity: 0.88, still: 0.22, open: 0.7 },
  /** The bell: hung on the tower's south face, this high and this far out from its tile's middle; how far it swings; and the small lamp over it, so the run's clock can be found in the dark. */
  bell: { y: 8.3, out: 0.8, r: 0.36, swing: 0.5, color: "#b08a3e", lamp: "#ffc27a", glow: 1.7 },
  /** The first round's mark where to stand next: a faint warm patch on the ground, breathing slowly. */
  mark: { color: "#ffe2a8", size: 1.7, opacity: 0.34, y: 0.21 },
};

const W = CITY.x1 - CITY.x0 + 1, H = CITY.y1 - CITY.y0 + 1;
/** A board point (tiles from the board's corner, as the room sends them) in the world. */
const bx = (x: number) => x + 0.5 - W / 2, bz = (y: number) => y + 0.5 - H / 2;

function gradient(draw: (g: CanvasRenderingContext2D) => void, w = 128, h = 32) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class City9Fx {
  readonly all = new THREE.Group();
  private beam: THREE.Mesh;
  private beamMat: THREE.MeshBasicMaterial;
  private flames: THREE.Mesh[] = [];
  private glow: THREE.Sprite;
  private waterMat: THREE.MeshStandardMaterial;
  private ring: THREE.Mesh;
  private bell: THREE.Group;
  private arm: THREE.Mesh;
  private lamp: THREE.Sprite;
  private mark: THREE.Mesh;
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];
  private placed = false;
  private lit = 0;

  constructor(parent: THREE.Group, tweak: (m: THREE.Material) => void) {
    const L = CITY9_LOOK, mat = <T extends THREE.Material>(m: T, dusk = false) => (this.mats.push(m), dusk && tweak(m), m);
    // The beam: a strip of light on the ground from his feet, brightest by him, soft at its sides and its far end.
    const strip = gradient((g) => {
      const along = g.createLinearGradient(0, 0, 128, 0);
      along.addColorStop(0, "rgba(255,255,255,0.95)");
      along.addColorStop(0.7, "rgba(255,255,255,0.6)");
      along.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = along;
      g.fillRect(0, 0, 128, 32);
      const across = g.createLinearGradient(0, 0, 0, 32);
      across.addColorStop(0, "rgba(0,0,0,1)");
      across.addColorStop(0.3, "rgba(0,0,0,0)");
      across.addColorStop(0.7, "rgba(0,0,0,0)");
      across.addColorStop(1, "rgba(0,0,0,1)");
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = across;
      g.fillRect(0, 0, 128, 32);
    });
    this.texs.push(strip);
    this.beamMat = mat(new THREE.MeshBasicMaterial({ map: strip, color: L.beam.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    // The strip runs along +x from its near end, so it can be turned about his feet.
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), this.beamMat);
    this.beam.renderOrder = 4;
    this.beam.visible = false;
    this.all.add(this.beam);

    // The brazier's fire: three flames and a glow, nothing while it is cold.
    const fire = mat(new THREE.MeshBasicMaterial({ color: L.fire.color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const core = mat(new THREE.MeshBasicMaterial({ color: L.fire.core, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    for (const [ox, oz, s, m] of [[0, 0, 1, core], [-0.42, 0.18, 0.72, fire], [0.38, -0.2, 0.8, fire], [0.05, 0.4, 0.6, fire]] as const) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.42 * s, 1, 7).translate(0, 0.5, 0), m);
      f.userData = { ox, oz, s };
      f.visible = false;
      this.flames.push(f);
      this.all.add(f);
    }
    const dot = gradient((g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, "rgba(255,255,255,1)");
      r.addColorStop(0.3, "rgba(255,255,255,0.5)");
      r.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    }, 64, 64);
    this.texs.push(dot);
    this.glow = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: dot, color: L.fire.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    this.all.add(this.glow);

    // The flooded drain: still dark water on its tiles.
    this.waterMat = mat(new THREE.MeshStandardMaterial({ color: L.water.color, emissive: L.water.sheen, emissiveIntensity: L.water.still, roughness: 0.15, metalness: 0.2, transparent: true, opacity: L.water.opacity, depthWrite: false }), true);
    for (let y = CITY.y0; y <= CITY.y1; y++)
      for (let x = CITY.x0; x <= CITY.x1; x++) {
        if (cityChar(x, y) !== "~") continue;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.waterMat);
        m.position.set(bx(x - CITY.x0), L.water.y, bz(y - CITY.y0));
        m.renderOrder = 5;
        this.all.add(m);
      }
    // The first pull over it: one ring going out over the water.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), mat(new THREE.MeshBasicMaterial({ color: L.beam.wet, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })));
    this.ring.renderOrder = 4;
    this.ring.visible = false;
    this.all.add(this.ring);

    // The tower's bell, on an arm from its south face, with a small lamp over it.
    this.bell = new THREE.Group();
    const bronze = mat(new THREE.MeshBasicMaterial({ color: L.bell.color, fog: false }));
    const body = new THREE.Mesh(new THREE.CylinderGeometry(L.bell.r * 0.45, L.bell.r, L.bell.r * 1.5, 12, 1, true), bronze);
    body.position.y = -L.bell.r * 0.75;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(L.bell.r * 0.46, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), bronze);
    this.bell.add(body, cap);
    this.arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, L.bell.out), mat(new THREE.MeshBasicMaterial({ color: "#2c2a2a", fog: false })));
    this.lamp = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: dot, color: L.bell.lamp, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    this.lamp.scale.setScalar(L.bell.glow);
    this.all.add(this.bell, this.arm, this.lamp);
    // The first round's mark on the ground.
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat(new THREE.MeshBasicMaterial({ map: dot, color: L.mark.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    this.mark.renderOrder = 6;
    this.mark.visible = false;
    this.all.add(this.mark);
    parent.add(this.all);
  }

  /** Each frame, from the run's view: `rook` is where his figure is drawn now; `time` in seconds. */
  step(o: { city: CityView; rook: { x: number; z: number } | null; tick: number; t: number; time: number }) {
    const v = o.city.lantern, L = CITY9_LOOK;
    this.all.visible = !!v;
    if (!v) return;
    if (!this.placed) {
      this.placed = true;
      for (const f of this.flames) f.position.set(bx(v.brazier.x) + f.userData.ox, 0.5, bz(v.brazier.y) + f.userData.oz);
      this.glow.position.set(bx(v.brazier.x), 1.2, bz(v.brazier.y));
      this.bell.position.set(bx(v.tower.x), L.bell.y, bz(v.tower.y) + L.bell.out);
      this.arm.position.set(bx(v.tower.x), L.bell.y + 0.08, bz(v.tower.y) + L.bell.out / 2);
      this.lamp.position.set(bx(v.tower.x), L.bell.y + 0.2, bz(v.tower.y) + L.bell.out + 0.1);
    }
    // The beam, the way he faces, as long as it gets before a wall.
    const on = v.beam > 0 && !!o.rook, diag = v.face.x && v.face.y ? Math.SQRT2 : 1;
    this.beam.visible = on;
    if (on) {
      const wet = v.water.state === "open";
      this.beam.position.set(o.rook!.x, L.beam.y, o.rook!.z);
      this.beam.rotation.y = -Math.atan2(v.face.y, v.face.x);
      this.beam.scale.set((v.beam + 0.5) * diag, 1, v.width * L.beam.spread);
      this.beamMat.color.set(wet ? L.beam.wet : L.beam.color);
      this.beamMat.opacity = L.beam.opacity * (0.92 + 0.08 * Math.sin(o.time * 7));
    }
    // The fire: up with each light banked, leaping as one comes in.
    this.lit += (v.brazier.lit - this.lit) * 0.08;
    const now = o.tick + o.t, fed = v.fed === undefined ? 99 : now - v.fed, leap = fed >= 0 && fed < v.flare ? L.fire.leap * (1 - fed / Math.max(1, v.flare)) : 0;
    const k = this.lit > 0.001 ? Math.min(1.4, 0.25 + 0.75 * this.lit + leap) : 0;
    this.flames.forEach((f, i) => {
      f.visible = k > 0;
      const s = f.userData.s as number, flick = 0.86 + 0.14 * Math.sin(o.time * (9 + i * 2.3) + i);
      f.scale.set(0.55 + 0.6 * k, L.fire.h * k * s * flick, 0.55 + 0.6 * k);
    });
    this.glow.material.opacity = k > 0 ? Math.min(0.85, 0.3 + 0.5 * k) : 0;
    this.glow.scale.setScalar(L.fire.glow * (0.3 + 0.7 * k));
    // The water: a sheen while the lantern carries over it, and a ring at the round's first pull across.
    const first = v.water.first, since = first ? (now - first.tick) * 0.6 : 99;
    this.waterMat.emissiveIntensity = v.water.state === "open" ? L.water.open : L.water.still;
    this.ring.visible = since >= 0 && since < 1.6;
    if (this.ring.visible && first) {
      const u = since / 1.6;
      this.ring.position.set(bx(first.x), L.water.y + 0.05, bz(first.y));
      this.ring.scale.setScalar(0.4 + 2.6 * u);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - u);
    }
    // The mark where to stand next, fading in and out as it comes and goes.
    const mk = this.mark.material as THREE.MeshBasicMaterial;
    if (v.mark) this.mark.position.set(bx(v.mark.x), L.mark.y, bz(v.mark.y));
    mk.opacity += ((v.mark ? L.mark.opacity * (0.75 + 0.25 * Math.sin(o.time * 2.4)) : 0) - mk.opacity) * 0.1;
    this.mark.visible = mk.opacity > 0.01;
    this.mark.scale.setScalar(L.mark.size);
    // The bell hangs still all night; it swings over the last stretch, and when it has come.
    const c = o.city, ringing = v.tower.rung !== undefined || (!c.end && c.left > 0 && c.left <= c.bell.last);
    this.bell.rotation.z = ringing ? Math.sin(o.time * 5.2) * L.bell.swing : this.bell.rotation.z * 0.9;
    this.lamp.material.opacity = ringing ? 0.7 + 0.25 * Math.sin(o.time * 10.4) : 0.55;
  }

  dispose() {
    this.all.removeFromParent();
    this.all.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
  }
}
