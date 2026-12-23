import * as THREE from "three";

/**
 * Dark Harvest: a defender puts a mask out (Ladi, 21 Dec: "a hit animation combined with a light burst effect and
 * the offspring fades into light like it does in the story mode run 4"). In seconds from the hit:
 * a streak of light from the defender's staff to the mask (`streak`), a burst where it lands (`burst`: how long,
 * how big) with a ring of light running out over the ground (`ring`: how long, how far); the mask shakes and burns
 * white from inside (`burn`), plays its fall, and comes apart into light that spirals up (`motes`, `rise`,
 * `spread`) as it fades (`fade`: from, to). Run 4's death (offspring-dress.ts, FIGHT_LOOK.death), quicker: the mask
 * is down for 8 ticks (4.8 s) and the whole of this is done in under 3.
 */
export const PUT_OUT_LOOK = {
  flash: "#fff4d6",
  hot: "#ffe2a0",
  streak: 0.14,
  burst: 0.5,
  burstSize: 5.5,
  ring: [0.9, 6] as const,
  ringColor: "#ffd890",
  burn: 0.9,
  heat: 3.5,
  shake: 0.07,
  fade: [0.9, 2.3] as const,
  motes: 36,
  rise: 3.6,
  spread: 2.2,
  moteSize: 0.45,
  /** How long its fall takes, whatever the clip's own length (s). */
  fall: 1.3,
  /** How long the defender's own strike plays (s). */
  strike: 0.7,
};

type Mote = { s: THREE.Sprite; a: number; up: number; out: number; t0: number };

/** One mask being put out. It owns the mask's model from the hit on, and lets it go when it is done. */
export class PutOut {
  readonly at: number;
  private all = new THREE.Group();
  private flash: THREE.Sprite;
  private streak: THREE.Sprite;
  private ring: THREE.Mesh;
  private motes: Mote[];
  private mats: THREE.Material[] = [];
  private base: THREE.Vector3;
  done = false;

  constructor(
    private scene: THREE.Object3D,
    glow: THREE.Texture,
    at: number,
    pos: THREE.Vector3,
    private from: THREE.Vector3 | null,
    private body: { root: THREE.Object3D; mixer: THREE.AnimationMixer; actions: Record<string, THREE.AnimationAction> } | null,
    private drop: () => void,
  ) {
    const L = PUT_OUT_LOOK;
    this.at = at;
    this.base = pos.clone();
    const sprite = (c: string, size: number) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.setScalar(size);
      s.renderOrder = 6;
      this.all.add(s);
      return s;
    };
    this.flash = sprite(L.flash, L.burstSize);
    // (It is bigger than the mask is tall: drawn over the ground, so the ground doesn't cut its lower half off flat.)
    this.flash.material.depthTest = false;
    this.flash.position.set(pos.x, pos.y + 1.2, pos.z);
    this.streak = sprite(L.flash, 1.2);
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 48),
      new THREE.MeshBasicMaterial({ color: L.ringColor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.set(pos.x, pos.y + 0.06, pos.z);
    this.all.add(this.ring);
    this.motes = Array.from({ length: L.motes }, (_, i) => ({
      s: sprite(i % 3 ? L.hot : L.flash, L.moteSize * (0.6 + Math.random() * 0.8)),
      a: Math.random() * Math.PI * 2,
      up: L.rise * (0.6 + Math.random() * 0.6),
      out: L.spread * (0.5 + Math.random() * 0.7),
      t0: 0.1 + (i / L.motes) * 1.5,
    }));
    scene.add(this.all);
    if (body) {
      // Its own materials, cloned so the burn and the fade are this one's alone.
      body.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const list = Array.isArray(m.material) ? m.material : [m.material];
        const own = list.map((x) => {
          const c = x.clone();
          c.transparent = true;
          c.userData.o0 = x.opacity;
          if ((c as THREE.MeshStandardMaterial).emissive) c.userData.e0 = (c as THREE.MeshStandardMaterial).emissiveIntensity;
          this.mats.push(c);
          return c;
        });
        m.material = Array.isArray(m.material) ? own : own[0]!;
      });
      // Its fall: the clip it has for one, played over `fall` seconds.
      const fall = body.actions.die ?? body.actions.slump ?? body.actions.stunned;
      if (fall) {
        body.mixer.stopAllAction();
        fall.reset();
        fall.setLoop(THREE.LoopOnce, 1);
        fall.clampWhenFinished = true;
        fall.paused = false;
        fall.timeScale = fall.getClip().duration / L.fall;
        fall.play();
      }
    }
  }

  step(time: number, dt: number) {
    const L = PUT_OUT_LOOK, s = time - this.at, sm = (a: number, b: number) => Math.max(0, Math.min(1, (s - a) / (b - a)));
    // The strike: a streak of light from the staff to the mask.
    const k = sm(0, L.streak);
    this.streak.visible = !!this.from && s < L.streak + 0.08;
    if (this.from && this.streak.visible) {
      this.streak.position.lerpVectors(this.from, new THREE.Vector3(this.base.x, this.base.y + 1.2, this.base.z), k);
      this.streak.material.opacity = 1;
    }
    // The burst where it lands, and a second, softer one as the mask goes.
    const b = sm(0, L.burst), late = Math.sin(Math.PI * sm(L.fade[1] - 0.5, L.fade[1] + 0.3));
    const fl = Math.max(s < L.burst ? 1 - b : 0, 0.6 * late);
    this.flash.visible = fl > 0.01;
    this.flash.material.opacity = 0.95 * fl;
    this.flash.scale.setScalar(L.burstSize * (s < L.burst ? 0.5 + 0.8 * b : 0.7 + 0.4 * late));
    // A ring of light runs out over the ground.
    const r = sm(0, L.ring[0]);
    this.ring.visible = r > 0 && r < 1;
    this.ring.scale.setScalar(0.4 + L.ring[1] * (1 - (1 - r) * (1 - r)));
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - r);
    // Its light, torn out of it and spiralling up and away.
    for (const m of this.motes) {
      const q = sm(m.t0, m.t0 + 1.3), e = 1 - (1 - q) * (1 - q), a = m.a + e * 2.2;
      m.s.visible = q > 0 && q < 1;
      m.s.position.set(this.base.x + Math.cos(a) * m.out * e, this.base.y + 1 + m.up * e, this.base.z + Math.sin(a) * m.out * e);
      m.s.material.opacity = Math.sin(Math.PI * q) * 0.95;
    }
    // The mask: it shakes, burns white from inside as it falls, and fades into the light.
    if (this.body) {
      this.body.mixer.update(dt);
      const hot = sm(0, L.burn), gone = sm(L.fade[0], L.fade[1]), shake = L.shake * (1 - sm(0, 1.4));
      this.body.root.position.set(this.base.x + (Math.random() * 2 - 1) * shake, this.base.y, this.base.z + (Math.random() * 2 - 1) * shake);
      for (const m of this.mats) {
        const sm2 = m as THREE.MeshStandardMaterial;
        if (sm2.emissive && sm2.userData.e0 !== undefined) {
          sm2.emissive.set(L.hot);
          sm2.emissiveIntensity = (sm2.userData.e0 as number) + L.heat * hot * (1 - gone);
        }
        m.opacity = (m.userData.o0 as number) * (1 - gone);
      }
      this.body.root.scale.setScalar(1 - 0.2 * gone);
      this.body.root.visible = gone < 1;
    }
    if (s > Math.max(L.fade[1] + 0.35, m0(this.motes) + 1.3)) this.dispose();
  }

  dispose() {
    if (this.done) return;
    this.done = true;
    this.scene.remove(this.all);
    for (const o of this.all.children) {
      const m = o as THREE.Mesh | THREE.Sprite;
      (m.material as THREE.Material).dispose();
      if ((m as THREE.Mesh).geometry && !(m as THREE.Sprite).isSprite) (m as THREE.Mesh).geometry.dispose();
    }
    if (this.body) this.drop();
    for (const m of this.mats) m.dispose();
  }
}

const m0 = (motes: Mote[]) => motes.reduce((t, m) => Math.max(t, m.t0), 0);
