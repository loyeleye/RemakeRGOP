// Power-up token animations: each kind's own little effect loop around its floating model.
// Static chain, for example, sends a violet spark crackling once round the token every 4 s.
//
// Use: one TokenFx per token. Add fx.root to the token's root group (the group at ground level
// under the token), then every frame call fx.update(time, dt, centreY), where centreY is the
// height of the bobbing model's centre above the ground (0.9 + bob in view3d). Effects that sit
// on the model follow the bob; ripples, splats and falling pebbles land on the ground (y = 0).
// Call fx.dispose() when the token goes. Colours come from POWER_COLORS.
import * as THREE from "three";
import { POWER_COLORS, type PowerKind } from "../engine/powerups.js";

// ---------------------------------------------------------------- textures (drawn once)

type TexKind = "dot" | "star" | "puff" | "ring" | "blob";
const TEX: Partial<Record<TexKind, THREE.Texture>> = {};

function texture(k: TexKind) {
  const have = TEX[k];
  if (have) return have;
  const S = 64, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const h = S / 2;
  const radial = (stops: [number, string][]) => {
    const gr = g.createRadialGradient(h, h, 0, h, h, h);
    for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
  };
  if (k === "dot") radial([[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.45)"], [1, "rgba(255,255,255,0)"]]);
  if (k === "puff") radial([[0, "rgba(255,255,255,0.55)"], [0.6, "rgba(255,255,255,0.2)"], [1, "rgba(255,255,255,0)"]]);
  if (k === "blob") radial([[0, "rgba(255,255,255,1)"], [0.55, "rgba(255,255,255,0.95)"], [0.75, "rgba(255,255,255,0.3)"], [1, "rgba(255,255,255,0)"]]);
  if (k === "ring") radial([[0, "rgba(255,255,255,0)"], [0.72, "rgba(255,255,255,0)"], [0.86, "rgba(255,255,255,0.9)"], [1, "rgba(255,255,255,0)"]]);
  if (k === "star") {
    radial([[0, "rgba(255,255,255,0.9)"], [0.25, "rgba(255,255,255,0.25)"], [1, "rgba(255,255,255,0)"]]);
    g.fillStyle = "#fff";
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, r = i % 2 ? S * 0.07 : S * 0.48;
      g.lineTo(h + Math.cos(a) * r, h + Math.sin(a) * r);
    }
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  TEX[k] = t;
  return t;
}

/** A camera-facing sprite. Additive ones are boosted so the bloom catches them. */
function sprite(k: TexKind, color: THREE.ColorRepresentation, boost = 2, additive = true) {
  const col = new THREE.Color(color);
  if (additive) col.multiplyScalar(boost);
  return new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture(k), color: col, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }),
  );
}

/** A flat ring or splat lying on the ground. */
function groundDecal(k: TexKind, color: THREE.ColorRepresentation, boost = 1.6, additive = true) {
  const col = new THREE.Color(color);
  if (additive) col.multiplyScalar(boost);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: texture(k), color: col, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

// ---------------------------------------------------------------- particles

interface Bit {
  s: THREE.Sprite;
  p: THREE.Vector3;
  v: THREE.Vector3;
  age: number;
  life: number;
  size0: number;
  size1: number;
  gravity: number;
  drag: number;
  alpha: number;
  twinkle: number;
  floor: boolean;
  onLand?: (p: THREE.Vector3) => void;
}

/** A small pool of sprites that fly, fall, shrink or grow, and fade. */
class Bits {
  private free: THREE.Sprite[] = [];
  private live: Bit[] = [];
  constructor(
    private parent: THREE.Object3D,
    private tex: TexKind,
    private color: THREE.ColorRepresentation,
    private boost = 2,
    private additive = true,
  ) {}
  emit(p: THREE.Vector3, v: THREE.Vector3, o: { life: number; size0: number; size1?: number; gravity?: number; drag?: number; alpha?: number; twinkle?: number; floor?: boolean; onLand?: (p: THREE.Vector3) => void }) {
    const s = this.free.pop() ?? sprite(this.tex, this.color, this.boost, this.additive);
    s.visible = true;
    this.parent.add(s);
    this.live.push({ s, p: p.clone(), v: v.clone(), age: 0, life: o.life, size0: o.size0, size1: o.size1 ?? o.size0, gravity: o.gravity ?? 0, drag: o.drag ?? 0, alpha: o.alpha ?? 1, twinkle: o.twinkle ?? 0, floor: o.floor ?? false, onLand: o.onLand });
  }
  update(dt: number, floorY = -Infinity) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i]!;
      b.age += dt;
      b.v.y -= b.gravity * dt;
      if (b.drag) b.v.multiplyScalar(Math.max(0, 1 - b.drag * dt));
      b.p.addScaledVector(b.v, dt);
      const landed = b.floor && b.p.y <= floorY;
      if (b.age >= b.life || landed) {
        if (landed && b.onLand) b.onLand(b.p.clone().setY(floorY));
        b.s.visible = false;
        this.parent.remove(b.s);
        this.free.push(b.s);
        this.live.splice(i, 1);
        continue;
      }
      const u = b.age / b.life;
      b.s.position.copy(b.p);
      b.s.scale.setScalar(b.size0 + (b.size1 - b.size0) * u);
      // falling bits (drips, pebbles, drops) stay solid until they land
      const fade = b.floor ? Math.min(1, b.age * 12) : Math.min(1, u * 8) * (1 - u * u);
      const tw = b.twinkle ? 0.55 + 0.45 * Math.sin(b.age * b.twinkle) : 1;
      (b.s.material as THREE.SpriteMaterial).opacity = b.alpha * fade * tw;
    }
  }
  dispose() {
    for (const b of this.live) this.parent.remove(b.s);
    for (const s of [...this.free, ...this.live.map((b) => b.s)]) (s.material as THREE.Material).dispose();
    this.live = [];
    this.free = [];
  }
}

/** Fires once each time a repeating clock passes the start of its period. */
class Beat {
  private last = -1;
  constructor(private period: number, private offset: number) {}
  /** Seconds into the current period. */
  at(t: number) {
    return (((t + this.offset) % this.period) + this.period) % this.period;
  }
  hit(t: number) {
    const n = Math.floor((t + this.offset) / this.period);
    const fire = this.last >= 0 && n !== this.last;
    this.last = n;
    return fire;
  }
}

/** Draw over the model: for light that comes from inside it (the eye, the sun, the lantern). */
const overModel = <T extends THREE.Sprite>(s: T) => {
  s.material.depthTest = false;
  s.renderOrder = 2;
  return s;
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const onRing = (r: number, a: number, y = 0) => V(Math.cos(a) * r, y, Math.sin(a) * r);

// ---------------------------------------------------------------- the effect

type Tick = (t: number, dt: number) => void;

export class TokenFx {
  /** Add this to the token's ground-level root. */
  readonly root = new THREE.Group();
  /** Follows the model's bob: effects on the token itself. */
  private float = new THREE.Group();
  private pools: Bits[] = [];
  private tick: Tick;
  private centreY = 0.9;

  /**
   * @param kind which power-up
   * @param size the token's size in world units (its longest side; 0.63 in view3d, 0.55 x 1.15)
   * @param seed anything per token (its id), so tokens of one kind don't beat in step
   */
  constructor(readonly kind: PowerKind, private size = 0.63, seed = 0) {
    this.root.add(this.float);
    this.tick = this.build(kind, ((seed * 0.6180339) % 1) * 4);
  }

  update(time: number, dt: number, centreY = 0.9) {
    this.centreY = centreY;
    this.float.position.y = centreY;
    dt = Math.min(dt, 0.1);
    this.tick(time, dt);
    for (const p of this.pools) p.update(dt, -centreY);
  }

  dispose() {
    for (const p of this.pools) p.dispose();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh | THREE.Line | THREE.Sprite;
      if ("geometry" in m && m.geometry && !(o as THREE.Sprite).isSprite) m.geometry.dispose();
      if ("material" in m && m.material) (m.material as THREE.Material).dispose();
    });
    this.root.removeFromParent();
  }

  private pool(tex: TexKind, color: THREE.ColorRepresentation, boost = 2, additive = true, parent: THREE.Object3D = this.float) {
    const p = new Bits(parent, tex, color, boost, additive);
    this.pools.push(p);
    return p;
  }

  private build(kind: PowerKind, off: number): Tick {
    const S = this.size, col = POWER_COLORS[kind];
    const R = S * 0.62; // just outside the model

    switch (kind) {
      // Static chain: every 4 s a violet spark crackles once round the token (0.7 s), leaving
      // a jagged bolt behind its head, then spits a few sparks. Small crackles between.
      case "chain": {
        const beat = new Beat(4, off);
        const N = 14;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        const bolt = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: new THREE.Color("#e2d4ff").multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        const glowLine = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        glowLine.scale.setScalar(1.04);
        const head = sprite("star", "#f1e8ff", 1.8);
        const halo = sprite("dot", col, 1.2);
        this.float.add(bolt, glowLine, head, halo);
        const beads = Array.from({ length: N }, () => {
          const s = sprite("dot", "#c9b2ff", 1.8);
          this.float.add(s);
          return s;
        });
        const sparks = this.pool("star", "#e9dcff", 2);
        const RUN = 0.7, TRAIL = 1.7;
        const pathAt = (a: number) => V(Math.cos(a) * R, Math.sin(a * 2.0) * S * 0.18, Math.sin(a) * R);
        let crackle = 0;
        return (t, dt) => {
          if (beat.hit(t)) crackle = 0;
          const u = beat.at(t) / RUN;
          const on = u < 1.15;
          bolt.visible = glowLine.visible = head.visible = halo.visible = on;
          const pos = geo.getAttribute("position") as THREE.BufferAttribute;
          if (on) {
            const ease = 1 - Math.pow(1 - Math.min(u, 1), 2);
            const a = ease * Math.PI * 2 + 0.3;
            const fade = u > 1 ? 1 - (u - 1) / 0.15 : 1;
            for (let i = 0; i < N; i++) {
              const ai = a - (TRAIL * i) / (N - 1);
              const p = pathAt(ai);
              const j = i === 0 ? 0 : S * 0.07;
              p.add(V(rnd(-j, j), rnd(-j, j), rnd(-j, j)));
              pos.setXYZ(i, p.x, p.y, p.z);
              beads[i]!.position.copy(p);
              beads[i]!.visible = true;
              beads[i]!.scale.setScalar(S * (0.16 - 0.1 * (i / N)) * fade * (0.7 + Math.random() * 0.6));
            }
            pos.needsUpdate = true;
            const flick = 0.6 + Math.random() * 0.4;
            (bolt.material as THREE.LineBasicMaterial).opacity = fade * flick;
            (glowLine.material as THREE.LineBasicMaterial).opacity = 0.6 * fade * flick;
            const hp = pathAt(a);
            head.position.copy(hp);
            head.scale.setScalar(S * (0.28 + Math.random() * 0.12) * fade);
            head.material.rotation = Math.random() * Math.PI;
            halo.position.copy(hp);
            halo.scale.setScalar(S * 0.45 * fade);
            if (Math.random() < dt * 30) sparks.emit(hp, V(rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1)).multiplyScalar(S * 1.2), { life: rnd(0.15, 0.3), size0: S * 0.1, size1: 0, drag: 3 });
            if (u >= 1 && crackle === 0) {
              crackle = 1;
              for (let i = 0; i < 9; i++) sparks.emit(hp, V(rnd(-1, 1), rnd(-0.3, 1.2), rnd(-1, 1)).normalize().multiplyScalar(S * rnd(1.5, 3)), { life: rnd(0.25, 0.5), size0: S * 0.14, size1: 0, gravity: S * 3, drag: 2 });
            }
          } else for (const b of beads) b.visible = false;
          // idle crackle: a tiny spark winks on a link now and then
          if (!on && Math.random() < dt * 1.6) sparks.emit(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(S * 0.4), V(), { life: 0.12, size0: S * 0.2, size1: S * 0.05 });
        };
      }

      // Double pull: two golden motes circle the token in step, opposite each other, and
      // every 3 s they swing in, touch, flash and swing back out.
      case "double": {
        const beat = new Beat(3, off);
        const motes = [sprite("star", "#fff1c2", 2.4), sprite("star", "#fff1c2", 2.4)];
        const flash = sprite("dot", col, 2.6);
        this.float.add(...motes, flash);
        const trail = this.pool("dot", col, 2);
        return (t, dt) => {
          const b = beat.at(t), pull = b < 0.6 ? Math.sin((b / 0.6) * Math.PI) : 0;
          const r = R * (1 - 0.85 * pull);
          motes.forEach((m, i) => {
            const a = t * 2.4 + i * Math.PI;
            m.position.copy(onRing(r, a, Math.sin(t * 2.4 + i) * S * 0.1));
            m.scale.setScalar(S * (0.22 + 0.12 * pull));
            m.material.rotation = t * 2;
            if (Math.random() < dt * 20) trail.emit(m.position, V(0, S * 0.1, 0), { life: 0.4, size0: S * 0.1, size1: 0, alpha: 0.7 });
          });
          flash.visible = pull > 0.7;
          flash.scale.setScalar(S * 1.4 * Math.max(0, pull - 0.7) * 3.3);
        };
      }

      // Freeze: icy glints twinkle on the token, and every 4 s a frost ring breathes out
      // across the ground with a puff of snow motes.
      case "freeze": {
        const beat = new Beat(4, off);
        const ring = groundDecal("ring", col, 1.8);
        this.root.add(ring);
        const glints = this.pool("star", "#ffffff", 2.6);
        const snow = this.pool("dot", col, 1.6, true, this.root);
        return (t, dt) => {
          if (beat.hit(t)) for (let i = 0; i < 16; i++) {
            const a = rnd(0, Math.PI * 2);
            snow.emit(onRing(S * 0.3, a, 0.05), onRing(S * rnd(1.4, 2.2), a, S * rnd(0.2, 0.6)), { life: rnd(0.8, 1.3), size0: S * 0.1, size1: S * 0.02, drag: 1.5, twinkle: 18 });
          }
          const u = beat.at(t) / 1.3;
          ring.visible = u < 1;
          ring.position.y = 0.02;
          ring.scale.setScalar(S * (0.6 + 3.2 * u));
          (ring.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9;
          if (Math.random() < dt * 5) glints.emit(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(S * 0.42), V(0, S * 0.05, 0), { life: 0.45, size0: S * 0.26, size1: 0 });
        };
      }

      // Tide: every 3.5 s a ripple spreads under the token, and droplets leap from the conch,
      // arc and fall back, each leaving a tiny ring where it lands.
      case "tide": {
        const beat = new Beat(3.5, off);
        const rings = [0, 1].map(() => {
          const r = groundDecal("ring", col, 1.5);
          this.root.add(r);
          return r;
        });
        const plips = this.pool("ring", col, 1.4, true, this.root);
        const drops = this.pool("dot", "#c9fbff", 1.8);
        const land = (p: THREE.Vector3) => plips.emit(V(p.x, 0.03, p.z), V(), { life: 0.5, size0: S * 0.1, size1: S * 0.6, alpha: 0.8 });
        return (t, dt) => {
          if (beat.hit(t)) for (let i = 0; i < 7; i++) {
            const a = rnd(0, Math.PI * 2);
            drops.emit(V(0, S * 0.35, 0), onRing(S * rnd(0.5, 1.2), a, S * rnd(2, 3)), { life: 3, size0: S * 0.13, size1: S * 0.08, gravity: S * 9, floor: true, onLand: (p) => land(p.add(V(0, this.centreY, 0))) });
          }
          rings.forEach((r, i) => {
            const u = ((beat.at(t) - i * 0.35) / 1.6);
            r.visible = u > 0 && u < 1;
            r.position.y = 0.02;
            r.scale.setScalar(S * (0.5 + 2.6 * u));
            (r.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.8;
          });
          void dt;
        };
      }

      // Evil Eye: every 3 s the eye fixes on you: a crimson glare flares at its heart while a
      // rose ring closes in round it like an iris narrowing; ember motes drift off between.
      case "eye": {
        const beat = new Beat(3, off);
        const glare = overModel(sprite("star", "#ff4f7d", 2.6));
        const core = overModel(sprite("dot", col, 2.4));
        const iris = sprite("ring", col, 2.2);
        this.float.add(iris, core, glare);
        const motes = this.pool("dot", col, 1.8);
        return (t, dt) => {
          const b = beat.at(t);
          const u = b / 0.9;
          const on = u < 1;
          iris.visible = on;
          iris.scale.setScalar(S * (2.4 - 1.6 * Math.min(1, u)));
          iris.material.opacity = on ? Math.sin(Math.min(1, u) * Math.PI) * 0.9 : 0;
          const g = b > 0.6 && b < 1.2 ? Math.sin(((b - 0.6) / 0.6) * Math.PI) : 0;
          glare.scale.setScalar(S * (0.2 + 1.1 * g));
          glare.material.rotation = t * 0.7;
          glare.material.opacity = 0.3 + 0.7 * g;
          core.scale.setScalar(S * (0.5 + 0.15 * Math.sin(t * 5)));
          core.material.opacity = 0.35 + 0.4 * g;
          if (Math.random() < dt * 3) motes.emit(V(rnd(-1, 1), rnd(-0.3, 0.5), rnd(-1, 1)).normalize().multiplyScalar(S * 0.45), V(0, S * 0.5, 0), { life: 1.2, size0: S * 0.08, size1: 0, alpha: 0.8 });
        };
      }

      // Earth Wall: every 4 s the stone shudders loose a few pebbles that drop to the ground and
      // kick up dust; moss-green motes drift round it.
      case "wall": {
        const beat = new Beat(4, off);
        const pebbles = this.pool("blob", "#7a5e43", 1, false);
        const dust = this.pool("puff", "#b9a684", 1, false, this.root);
        const spores = this.pool("dot", col, 1.7);
        const puff = (p: THREE.Vector3) => {
          for (let i = 0; i < 3; i++) dust.emit(V(p.x, 0.05, p.z), V(rnd(-1, 1), rnd(0.3, 0.8), rnd(-1, 1)).multiplyScalar(S * 0.5), { life: 0.8, size0: S * 0.15, size1: S * 0.5, drag: 2, alpha: 0.55 });
        };
        return (t, dt) => {
          if (beat.hit(t)) for (let i = 0; i < 4; i++) {
            const a = rnd(0, Math.PI * 2);
            pebbles.emit(onRing(S * 0.25, a, rnd(-0.1, 0.2) * S), onRing(S * rnd(0.4, 1), a, S * rnd(0.3, 1)), { life: 3, size0: S * rnd(0.08, 0.13), gravity: S * 9, floor: true, onLand: (p) => puff(p) });
          }
          if (Math.random() < dt * 2.5) spores.emit(onRing(R, rnd(0, 7), rnd(-0.4, 0.3) * S), V(0, S * 0.35, 0), { life: 1.4, size0: S * 0.07, size1: 0, twinkle: 9 });
        };
      }

      // Darkness: violet smoke curls up off the moon all the time, two pale stars wink round it,
      // and every 4 s the light round it sinks: a dark shroud swells and fades.
      case "dark": {
        const beat = new Beat(4, off);
        const smoke = this.pool("puff", "#3a2b66", 1, false);
        const wisps = this.pool("puff", col, 1.3);
        const shroud = sprite("puff", "#120a24", 1, false);
        this.float.add(shroud);
        const stars = [sprite("star", "#e8e2ff", 2.4), sprite("star", "#e8e2ff", 2.4)];
        this.float.add(...stars);
        return (t, dt) => {
          if (Math.random() < dt * 6) smoke.emit(V(rnd(-0.2, 0.2) * S, S * 0.1, rnd(-0.2, 0.2) * S), V(rnd(-0.1, 0.1), 0.6, rnd(-0.1, 0.1)).multiplyScalar(S), { life: 1.6, size0: S * 0.2, size1: S * 0.7, drag: 0.6, alpha: 0.55 });
          if (Math.random() < dt * 3) wisps.emit(V(rnd(-0.3, 0.3) * S, 0, rnd(-0.3, 0.3) * S), V(0, S * 0.5, 0), { life: 1.2, size0: S * 0.15, size1: S * 0.4, alpha: 0.5 });
          stars.forEach((s, i) => {
            const a = t * 0.9 + i * Math.PI;
            s.position.copy(onRing(R * 0.95, a, Math.sin(a * 1.5) * S * 0.2));
            const w = Math.max(0, Math.sin(t * (2.2 + i) + i * 2));
            s.scale.setScalar(S * (0.08 + 0.2 * w));
          });
          const u = beat.at(t) / 1.4;
          shroud.visible = u < 1;
          shroud.scale.setScalar(S * (1 + 2.4 * u));
          shroud.material.opacity = Math.sin(Math.min(1, u) * Math.PI) * 0.75;
        };
      }

      // Solar Jump: every 3 s a spray of golden motes leaps off the sandal in a high arc and
      // falls back; a little feather of light floats down between.
      case "jump": {
        const beat = new Beat(3, off);
        const motes = this.pool("star", "#fff6c8", 2.4);
        const feathers = this.pool("dot", col, 2);
        return (t, dt) => {
          if (beat.hit(t)) {
            const dir = rnd(0, Math.PI * 2);
            for (let i = 0; i < 10; i++) motes.emit(V(0, S * 0.1, 0), onRing(S * rnd(0.6, 1.0), dir + rnd(-0.4, 0.4), S * rnd(3.2, 4.2)), { life: rnd(0.9, 1.2), size0: S * 0.2, size1: S * 0.04, gravity: S * 8, twinkle: 20 });
          }
          if (Math.random() < dt * 1.2) feathers.emit(V(rnd(-1, 1) * S * 0.5, S * 0.6, rnd(-1, 1) * S * 0.5), V(0, -S * 0.25, 0), { life: 1.8, size0: S * 0.12, size1: S * 0.05, alpha: 0.8, twinkle: 6 });
        };
      }

      // Inertia: a pink swirl of motes spins round the top all the time, and every 4 s it
      // whips faster and flings a few motes out that keep going.
      case "inertia": {
        const beat = new Beat(4, off);
        const swirl = Array.from({ length: 6 }, () => {
          const s = sprite("dot", col, 2.2);
          this.float.add(s);
          return s;
        });
        const trail = this.pool("dot", col, 1.8);
        const flung = this.pool("star", "#ffd6ee", 2.4);
        let ang = 0;
        return (t, dt) => {
          const b = beat.at(t), whip = b < 0.8 ? Math.sin((b / 0.8) * Math.PI) : 0;
          ang += dt * (3 + 9 * whip);
          if (beat.hit(t)) for (let i = 0; i < 5; i++) {
            const a = ang + (i * Math.PI * 2) / 5;
            flung.emit(onRing(R, a, -S * 0.1), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(S * 2.2), { life: 0.9, size0: S * 0.16, size1: S * 0.04 });
          }
          swirl.forEach((s, i) => {
            const a = ang + (i * Math.PI * 2) / swirl.length;
            const p = onRing(R * (0.9 + 0.15 * whip), a, -S * 0.1 + Math.sin(a * 2) * S * 0.08);
            s.position.copy(p);
            s.scale.setScalar(S * (0.1 + 0.08 * whip));
            if (Math.random() < dt * (10 + 30 * whip)) trail.emit(p, V(), { life: 0.35, size0: S * 0.08, size1: 0, alpha: 0.7 });
          });
        };
      }

      // Mud: every 3 s a fat drip slides off the jug, falls and splats on the ground; a bubble
      // swells on the top and pops between drips.
      case "mud": {
        const beat = new Beat(3, off);
        const drips = this.pool("blob", "#4a2c14", 1, false);
        const splats = this.pool("blob", "#8a5a32", 1, false, this.root);
        const rings = this.pool("ring", "#c9a27a", 1, false, this.root);
        const bubbles = this.pool("ring", "#d8b48a", 1.2);
        const bubble = new Beat(3, off + 1.5);
        const splat = (p: THREE.Vector3) => {
          splats.emit(V(p.x, 0.04, p.z), V(), { life: 1.4, size0: S * 0.6, size1: S * 0.85, alpha: 0.95 });
          rings.emit(V(p.x, 0.05, p.z), V(), { life: 0.6, size0: S * 0.3, size1: S * 1.4, alpha: 0.9 });
          for (let i = 0; i < 6; i++) splats.emit(V(p.x, 0.05, p.z), V(rnd(-1, 1), rnd(0.8, 1.5), rnd(-1, 1)).multiplyScalar(S * 0.9), { life: 0.4, size0: S * 0.1, size1: S * 0.05, gravity: S * 7 });
        };
        return (t) => {
          if (beat.hit(t)) {
            const a = rnd(0, Math.PI * 2);
            drips.emit(onRing(S * 0.55, a, S * 0.25), V(0, -S * 0.1, 0), { life: 3, size0: S * 0.26, size1: S * 0.3, gravity: S * 6, floor: true, onLand: (p) => splat(p.add(V(0, this.centreY, 0))) });
          }
          if (bubble.hit(t)) bubbles.emit(V(rnd(-0.1, 0.1) * S, S * 0.38, rnd(-0.1, 0.1) * S), V(0, S * 0.1, 0), { life: 0.6, size0: S * 0.05, size1: S * 0.28, alpha: 0.8 });
        };
      }

      // Flare: embers stream up off the torch and its flame flickers; every 4 s it pops a
      // bright burst of sparks that arc out and fall.
      case "flare": {
        const beat = new Beat(4, off);
        const flame = sprite("dot", "#ff8a3d", 2.6);
        const tip = V(0, S * 0.36, 0);
        this.float.add(flame);
        const embers = this.pool("dot", "#ffb35c", 2.4);
        const sparks = this.pool("star", "#ffd08a", 2.8);
        return (t, dt) => {
          flame.position.copy(tip);
          flame.scale.setScalar(S * (0.55 + 0.15 * Math.sin(t * 23) + 0.1 * Math.sin(t * 37)));
          if (Math.random() < dt * 14) embers.emit(tip.clone().add(V(rnd(-1, 1) * S * 0.05, 0, rnd(-1, 1) * S * 0.05)), V(rnd(-0.2, 0.2), rnd(0.9, 1.4), rnd(-0.2, 0.2)).multiplyScalar(S), { life: rnd(0.6, 1), size0: S * 0.09, size1: 0, twinkle: 25 });
          if (beat.hit(t)) for (let i = 0; i < 14; i++) sparks.emit(tip, V(rnd(-1, 1), rnd(1.2, 2.2), rnd(-1, 1)).multiplyScalar(S * 1.6), { life: rnd(0.6, 1), size0: S * 0.16, size1: S * 0.03, gravity: S * 7 });
        };
      }

      // Solar: a crown of light motes circles the sun, and every 4 s it blazes: a bright
      // turning star flares over it and a warm ring of light spreads on the ground.
      case "solar": {
        const beat = new Beat(4, off);
        const blaze = overModel(sprite("star", "#fff3c4", 2.8));
        const bloom = overModel(sprite("dot", col, 2.4));
        this.float.add(bloom, blaze);
        const crown = Array.from({ length: 8 }, () => {
          const s = sprite("star", col, 2.2);
          this.float.add(s);
          return s;
        });
        const ring = groundDecal("ring", col, 1.8);
        this.root.add(ring);
        return (t) => {
          const b = beat.at(t), u = b / 0.9, g = u < 1 ? Math.sin(u * Math.PI) : 0;
          blaze.scale.setScalar(S * (0.3 + 1.7 * g));
          blaze.material.rotation = t * 0.6;
          blaze.material.opacity = 0.25 + 0.75 * g;
          bloom.scale.setScalar(S * (0.8 + 0.7 * g));
          bloom.material.opacity = 0.3 + 0.4 * g;
          crown.forEach((s, i) => {
            const a = t * 0.8 + (i * Math.PI * 2) / crown.length;
            s.position.copy(onRing(R, a, Math.sin(a * 3 + t) * S * 0.05));
            s.scale.setScalar(S * (0.1 + 0.05 * Math.sin(t * 6 + i) + 0.1 * g));
            s.material.rotation = t;
          });
          const r = b / 1.4;
          ring.visible = r < 1;
          ring.position.y = 0.02;
          ring.scale.setScalar(S * (0.6 + 2.8 * r));
          (ring.material as THREE.MeshBasicMaterial).opacity = (1 - r) * 0.7;
        };
      }

      // Fetcher: two tiny glow-bugs loop round the lantern on wobbly paths, leaving faint
      // trails; every 4 s the lantern breathes brighter and lets out a little puff of sparkles.
      case "fetch": {
        const beat = new Beat(4, off);
        const glow = overModel(sprite("dot", col, 2.2));
        this.float.add(glow);
        const bugs = [sprite("dot", "#fff0c0", 2.8), sprite("dot", "#fff0c0", 2.8)];
        this.float.add(...bugs);
        const trail = this.pool("dot", col, 1.6);
        const puff = this.pool("star", "#fff1c9", 2.6);
        return (t, dt) => {
          bugs.forEach((s, i) => {
            const k = t * (1.7 + i * 0.4) + i * 2;
            const p = V(Math.cos(k) * R, Math.sin(k * 2.3) * S * 0.25, Math.sin(k * 1.3) * R * 0.8);
            s.position.copy(p);
            s.scale.setScalar(S * (0.1 + 0.04 * Math.sin(t * 15 + i)));
            if (Math.random() < dt * 18) trail.emit(p, V(), { life: 0.5, size0: S * 0.06, size1: 0, alpha: 0.6 });
          });
          const b = beat.at(t), g = b < 1 ? Math.sin(b * Math.PI) : 0;
          glow.scale.setScalar(S * (0.8 + 0.6 * g));
          glow.material.opacity = 0.35 + 0.45 * g;
          if (beat.hit(t)) for (let i = 0; i < 10; i++) puff.emit(V(0, 0, 0), V(rnd(-1, 1), rnd(0.2, 1.2), rnd(-1, 1)).normalize().multiplyScalar(S * 1.2), { life: rnd(0.7, 1.1), size0: S * 0.14, size1: 0, drag: 1.5, twinkle: 16 });
        };
      }
      // Moonbeam (reach): a moon glows in the crystal and silver motes drift up; every 4 s the
      // moon brightens and two rings spread on the ground, the second to twice the first's reach.
      case "reach": {
        const beat = new Beat(4, off);
        const moon = overModel(sprite("dot", "#e8f0ff", 2.2));
        this.float.add(moon);
        const rings = [0, 1].map(() => {
          const r = groundDecal("ring", col, 1.7);
          this.root.add(r);
          return r;
        });
        const motes = this.pool("star", "#eef3ff", 2.2);
        return (t, dt) => {
          const b = beat.at(t), g = b < 0.9 ? Math.sin((b / 0.9) * Math.PI) : 0;
          moon.scale.setScalar(S * (0.45 + 0.3 * g + 0.05 * Math.sin(t * 3)));
          rings.forEach((r, i) => {
            const u = (b - 0.2 - i * 0.3) / 1.1;
            r.visible = u > 0 && u < 1;
            r.position.y = 0.02;
            r.scale.setScalar(S * (0.5 + (i ? 4.4 : 2.2) * u));
            (r.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.75;
          });
          if (Math.random() < dt * 3) motes.emit(V(rnd(-1, 1), rnd(-0.6, 0.2), rnd(-1, 1)).normalize().multiplyScalar(S * 0.35), V(0, S * 0.45, 0), { life: 1.3, size0: S * 0.1, size1: 0, twinkle: 10 });
        };
      }
      // Tailwind (speed): three mint gusts spiral up and round the feather, trailing wisps. Every 3.5 s
      // a gust whips them round three times as fast, flicks a ring out along the ground and throws streaks past.
      case "speed": {
        const beat = new Beat(3.5, off);
        const glow = sprite("dot", col, 1.2);
        this.float.add(glow);
        const heads = [0, 1, 2].map(() => {
          const h = sprite("dot", "#f2fff8", 2.4);
          this.float.add(h);
          return h;
        });
        const ring = groundDecal("ring", col, 1.7);
        this.root.add(ring);
        const trail = this.pool("dot", col, 2.2);
        const streaks = this.pool("star", "#eafff4", 2);
        let spin = 0;
        return (t, dt) => {
          const b = beat.at(t);
          const gust = b < 0.7 ? Math.sin((b / 0.7) * Math.PI) : 0;
          spin += dt * (2.4 + 5 * gust);
          glow.scale.setScalar(S * (0.22 + 0.03 * Math.sin(t * 5) + 0.14 * gust));
          heads.forEach((h, i) => {
            const u = (spin * 0.16 + i / 3) % 1; // climbs the helix, then starts again at the bottom
            const a = spin + (i * Math.PI * 2) / 3;
            const r = S * (0.46 - 0.12 * u);
            h.position.copy(onRing(r, a, S * (-0.42 + 0.84 * u)));
            const fade = Math.sin(u * Math.PI);
            h.scale.setScalar(S * (0.09 + 0.05 * gust) * (0.4 + 0.6 * fade));
            if (Math.random() < dt * (24 + 30 * gust)) trail.emit(h.position, V(), { life: 0.35 + 0.15 * gust, size0: S * 0.08 * fade, size1: 0, alpha: 0.8 });
          });
          const u = (b - 0.05) / 0.9;
          ring.visible = u > 0 && u < 1;
          ring.position.y = 0.02;
          ring.scale.setScalar(S * (0.6 + 3 * u));
          (ring.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.6;
          if (gust > 0.3 && Math.random() < dt * 26) {
            const a = rnd(0, Math.PI * 2);
            streaks.emit(onRing(S * 0.55, a, rnd(-0.3, 0.35) * S), onRing(S * 2.6, a + Math.PI / 2, 0), { life: 0.4, size0: S * 0.1, size1: 0 });
          }
        };
      }
    }
  }
}
