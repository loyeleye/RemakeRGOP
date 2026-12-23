// The puffball bowl (the new Moss Hollow): its mossy ground, which rises from the brazier to a rim and falls away to
// the coast, the puffballs on the rim, and the puff as one bursts. The puffballs and moss are stand-ins, drawn in
// code, until their models are made.

import * as THREE from "three";
import type { Shrine } from "../engine/maps.js";
import { Tile, type Board } from "../engine/board.js";

/** How high the rim stands over the brazier. */
const RIM = 1.5;

const hash = (x: number, y: number, k: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Soft patches, 0 to 1, a few tiles across. */
const patchy = (x: number, y: number) => {
  const n = (u: number, v: number) => {
    const i = Math.floor(u), j = Math.floor(v), s = smooth(0, 1, u - i), t = smooth(0, 1, v - j);
    return (hash(i, j, 1) * (1 - s) + hash(i + 1, j, 1) * s) * (1 - t) + (hash(i, j + 1, 1) * (1 - s) + hash(i + 1, j + 1, 1) * s) * t;
  };
  return n(x * 0.5, y * 0.5) * 0.65 + n(x * 1.3 + 7, y * 1.3) * 0.35;
};

/** How high the bowl's ground stands at a (fractional) tile: 0 round the brazier, RIM at the rim, 0 again at the coast. */
export function bowlHeight(b: Board): (x: number, y: number) => number {
  const W = b.width, H = b.height;
  const low = (x: number, y: number) => {
    const t = b.tiles[y * W + x];
    return t === Tile.Low || t === Tile.Brazier ? 1 : 0;
  };
  // A boulder down in the bowl stands on the bowl's ground.
  const isLow = (x: number, y: number) => low(x, y) || (b.tiles[y * W + x] === Tile.Rock && low(x - 1, y) + low(x + 1, y) + low(x, y - 1) + low(x, y + 1) >= 2) ? 1 : 0;
  const bowl = new Float32Array(W * H), land = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      bowl[y * W + x] = isLow(x, y);
      land[y * W + x] = b.tiles[y * W + x] === Tile.Edge ? 0 : 1;
    }
  const soft = (a: Float32Array, x: number, y: number, s: number) => {
    let v = 0, n = 0;
    const r = Math.ceil(s * 2.5), cx = Math.round(x), cy = Math.round(y);
    for (let j = cy - r; j <= cy + r; j++)
      for (let i = cx - r; i <= cx + r; i++) {
        const w = Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (2 * s * s));
        n += w;
        if (i >= 0 && j >= 0 && i < W && j < H) v += a[j * W + i]! * w;
      }
    return v / n;
  };
  const c = b.center;
  return (x, y) => {
    // The brazier's own ground is level.
    const level = smooth(3, 4.5, Math.hypot(x - c.x, y - c.y));
    return RIM * level * (1 - soft(bowl, x, y, 1.7)) * smooth(0.42, 0.95, soft(land, x, y, 1));
  };
}

interface Ball {
  root: THREE.Group;
  skin: THREE.MeshStandardMaterial;
  husk: THREE.Group;
  /** As drawn: 0 a bud, 1 ripe. */
  size: number;
  was: number;
  /** When it last burst (s), or -99. */
  burst: number;
}

const PALE = new THREE.Color("#f3e9d4"), GREEN = new THREE.Color("#b9c98a");
const CLOUDS = 26;

export class PuffballView {
  readonly root = new THREE.Group();
  readonly height: (x: number, y: number) => number;
  private balls = new Map<number, Ball>();
  private clouds: { spr: THREE.Sprite; from: THREE.Vector3; to: THREE.Vector3; born: number; size: number }[] = [];
  private ring: THREE.Mesh;
  private dust: THREE.Texture;

  constructor(private shrine: Shrine, private low: boolean, private toX: (x: number) => number, private toZ: (y: number) => number) {
    const b = shrine.board;
    this.height = bowlHeight(b);
    this.root.add(this.makeGround(b), this.makeMoss(b));
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const g = cv.getContext("2d")!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(250,240,214,0.95)");
    gr.addColorStop(0.5, "rgba(246,234,204,0.5)");
    gr.addColorStop(1, "rgba(246,234,204,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    this.dust = new THREE.CanvasTexture(cv);
    b.tiles.forEach((t, i) => t === Tile.Puff && this.balls.set(i, this.makeBall(i % b.width, Math.floor(i / b.width), i)));
    // The reach of the puffball you stand beside: what a pop would blow away.
    this.ring = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#fff3cf", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    this.ring.renderOrder = 5;
    this.root.add(this.ring);
  }

  private makeGround(b: Board): THREE.Mesh {
    const N = this.low ? 2 : 4, nx = (b.width - 1) * N + 1, ny = (b.height - 1) * N + 1, c = b.center;
    const pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3), idx: number[] = [];
    const out = new Uint8Array(nx * ny);
    const deep = new THREE.Color("#3f7a34"), light = new THREE.Color("#8bb348"), worn = new THREE.Color("#8a7048"), k = new THREE.Color();
    const wide = (x: number, y: number) => {
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (b.tile({ x: Math.round(x) + i, y: Math.round(y) + j }) !== Tile.Edge && Math.round(x) + i >= 0 && Math.round(x) + i < b.width && Math.round(y) + j >= 0 && Math.round(y) + j < b.height) return true;
      return false;
    };
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = i / N, y = j / N, n = j * nx + i, h = this.height(x, y);
        const r = Math.hypot(x - c.x, y - c.y);
        // Where the slope runs out it sinks under the island's own grass, so the two meet in a soft line.
        pos.set([this.toX(x), h + 0.02 - 0.45 * (1 - smooth(0, 0.16, h)) * smooth(6, 9, r), this.toZ(y)], n * 3);
        k.copy(deep).lerp(light, Math.min(1, (h / RIM) * 0.75 + 0.08)).multiplyScalar(0.72 + patchy(x, y) * 0.5);
        k.lerp(worn, 0.75 * (1 - smooth(2.4, 4, r + patchy(x * 2, y * 2))));
        col.set([k.r, k.g, k.b], n * 3);
        // Past the coast's last tile the island's own grass takes over.
        out[n] = wide(x, y) ? 0 : 1;
      }
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const n = j * nx + i;
        if (out[n] && out[n + 1] && out[n + nx] && out[n + nx + 1]) continue;
        idx.push(n, n + nx, n + 1, n + 1, n + nx, n + nx + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    m.receiveShadow = true;
    return m;
  }

  /** Moss cushions scattered over the ground, low enough never to look like an obstacle. */
  private makeMoss(b: Board): THREE.InstancedMesh {
    const c = b.center, spots: [number, number, number][] = [];
    for (let i = 0; i < b.tiles.length; i++) {
      const t = b.tiles[i], x = i % b.width, y = Math.floor(i / b.width);
      if (t !== Tile.Floor && t !== Tile.Low) continue;
      if (Math.hypot(x - c.x, y - c.y) < 4) continue;
      const n = Math.floor(patchy(x + 20, y) ** 3 * (this.low ? 6 : 12) + hash(x, y, 9) * 0.6);
      for (let k = 0; k < n; k++) spots.push([x + hash(x, y, 20 + k) - 0.5, y + hash(x, y, 40 + k) - 0.5, hash(x, y, 60 + k)]);
    }
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 1 }), spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const shades = ["#4f8a38", "#5c9639", "#477f35", "#6a9f3e"];
    spots.forEach(([x, y, r], i) => {
      const s = 0.14 + r * r * 0.42;
      im.setMatrixAt(i, m.compose(new THREE.Vector3(this.toX(x), this.height(x, y), this.toZ(y)), q.setFromAxisAngle(up, r * 40), new THREE.Vector3(s * 1.25, s * 0.36, s)));
      im.setColorAt(i, col.set(shades[Math.floor(r * 97) % shades.length]!));
    });
    im.receiveShadow = true;
    return im;
  }

  private makeBall(x: number, y: number, seed: number): Ball {
    const root = new THREE.Group(), husk = new THREE.Group();
    const gy = this.height(x, y);
    root.position.set(this.toX(x), gy, this.toZ(y));
    husk.position.copy(root.position);
    const skin = new THREE.MeshStandardMaterial({ color: PALE, roughness: 0.85 });
    // Wider than it is tall and drawn in at the foot, so it reads as a mushroom and not a pot.
    const geo = new THREE.SphereGeometry(0.78, 28, 20), p = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const vy = p.getY(i) / 0.78, foot = vy < -0.2 ? 1 - 0.38 * (-vy - 0.2) : 1, dent = 1 - 0.1 * Math.max(0, vy - 0.75) * 4;
      p.setXYZ(i, p.getX(i) * foot, p.getY(i) * 0.88 * dent, p.getZ(i) * foot);
    }
    geo.computeVertexNormals();
    const body = new THREE.Mesh(geo, skin);
    body.position.y = 0.6;
    body.castShadow = body.receiveShadow = true;
    root.add(body);
    // Soft warts, thickest on the crown.
    const warts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshStandardMaterial({ color: "#dfcfa8", roughness: 1 }), 46);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < 46; i++) {
      const a = hash(seed, i, 1) * Math.PI * 2, e = 0.15 + (1 - hash(seed, i, 2) ** 1.6) * 1.2, s = 0.028 + hash(seed, i, 3) * 0.03;
      warts.setMatrixAt(i, m.compose(new THREE.Vector3(Math.cos(a) * Math.cos(e) * 0.77, 0.6 + Math.sin(e) * 0.67, Math.sin(a) * Math.cos(e) * 0.77), q, new THREE.Vector3(s, s * 0.8, s)));
    }
    root.add(warts);
    // What is left when it bursts: its skin, split open and lying flat.
    const torn = new THREE.MeshStandardMaterial({ color: "#d6c49b", roughness: 1, side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + hash(seed, i, 5) * 0.4;
      const flap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 4), torn);
      flap.scale.z = 0.3;
      flap.position.set(Math.cos(a) * 0.4, 0.12, Math.sin(a) * 0.4);
      flap.rotation.set(0, -a - Math.PI / 2, 0);
      flap.rotateX(1.25);
      husk.add(flap);
    }
    husk.visible = false;
    this.root.add(root, husk);
    return { root, skin, husk, size: 1, was: 0, burst: -99 };
  }

  private puff(x: number, y: number, time: number, reach: number) {
    const n = this.low ? CLOUDS / 2 : CLOUDS;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, r = reach * (0.35 + 0.65 * Math.sqrt(Math.random()));
      const tx = x + Math.cos(a) * r, ty = y + Math.sin(a) * r;
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dust, transparent: true, depthWrite: false, opacity: 0 }));
      this.root.add(spr);
      this.clouds.push({
        spr, born: time, size: 1.5 + Math.random() * 1.5,
        from: new THREE.Vector3(this.toX(x), this.height(x, y) + 0.8, this.toZ(y)),
        to: new THREE.Vector3(this.toX(tx), this.height(tx, ty) + 0.4 + Math.random() * 0.8, this.toZ(ty)),
      });
    }
  }

  /** `t` is how far the frame is between ticks; `me` is where the viewer stands. */
  update(puffs: number[] | undefined, t: number, time: number, dt: number, me: { x: number; y: number } | undefined) {
    const { reach, regrow } = this.shrine.gimmicks.puffs!, W = this.shrine.board.width;
    let near: { i: number; d: number } | null = null;
    for (let k = 0; k < (puffs?.length ?? 0); k += 2) {
      const i = puffs![k]!, left = puffs![k + 1]!, ball = this.balls.get(i);
      if (!ball) continue;
      const x = i % W, y = Math.floor(i / W);
      if (left === regrow && ball.was !== regrow) {
        ball.burst = time;
        ball.size = 0;
        this.puff(x, y, time, reach);
      }
      ball.was = left;
      const grown = left <= 0 ? 1 : 1 - Math.max(0, left - t) / regrow;
      ball.size += (grown - ball.size) * Math.min(1, dt * 8);
      // Ripe, it breathes; touched, it swells and shakes for the tick before it bursts.
      const lit = left === -1, s = 0.2 + ball.size;
      const swell = lit ? 1 + 0.22 * t : left === 0 ? 1 + 0.025 * Math.sin(time * 2.4 + i) : 1;
      ball.root.scale.set(s * swell, s * swell * (lit ? 1.05 : 1), s * swell);
      ball.root.rotation.z = lit ? Math.sin(time * 55) * 0.05 : 0;
      ball.skin.color.copy(GREEN).lerp(PALE, smooth(0.5, 1, ball.size));
      const age = time - ball.burst;
      ball.root.visible = age > 1.3 || age < 0;
      ball.husk.visible = age >= 0 && age < 1.3;
      ball.husk.scale.setScalar(age < 0.8 ? 1 : Math.max(0.01, 1 - (age - 0.8) / 0.5));
      if (me && left === 0) {
        const d = Math.max(Math.abs(me.x - x), Math.abs(me.y - y));
        if (d <= 2.2 && (!near || d < near.d)) near = { i, d };
      }
    }
    for (let k = this.clouds.length - 1; k >= 0; k--) {
      const c = this.clouds[k]!, age = (time - c.born) / 1.5;
      if (age >= 1 || age < 0) {
        this.root.remove(c.spr);
        c.spr.material.dispose();
        this.clouds.splice(k, 1);
        continue;
      }
      const out = 1 - (1 - age) ** 4;
      c.spr.position.lerpVectors(c.from, c.to, out);
      c.spr.scale.setScalar(c.size * (0.35 + out));
      c.spr.material.opacity = 0.9 * (1 - age);
    }
    const mat = this.ring.material as THREE.MeshBasicMaterial;
    if (near && this.ring.userData.i !== near.i) {
      this.ring.userData.i = near.i;
      this.ring.geometry.dispose();
      this.ring.geometry = this.ringAt(near.i % W, Math.floor(near.i / W), reach);
    }
    mat.opacity += ((near ? 0.55 : 0) - mat.opacity) * Math.min(1, dt * 8);
    this.ring.visible = mat.opacity > 0.01;
  }

  /** A thin ring lying on the ground, `r` tiles round a spot. It leaves out what lies past the coast. */
  private ringAt(x: number, y: number, r: number): THREE.BufferGeometry {
    const pos: number[] = [], n = 120, b = this.shrine.board;
    const at = (a: number, q: number) => {
      const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q;
      return [this.toX(px), this.height(px, py) + 0.12, this.toZ(py)] as const;
    };
    for (let i = 0; i < n; i++) {
      if (i % 4 === 3) continue;
      const a = (i / n) * Math.PI * 2, z = ((i + 1) / n) * Math.PI * 2;
      const tx = Math.round(x + Math.cos(a) * r), ty = Math.round(y + Math.sin(a) * r);
      if (tx < 0 || ty < 0 || tx >= b.width || ty >= b.height || b.tile({ x: tx, y: ty }) === Tile.Edge) continue;
      const p = [at(a, r - 0.06), at(a, r + 0.06), at(z, r - 0.06), at(z, r + 0.06)] as const;
      pos.push(...p[0], ...p[2], ...p[1], ...p[1], ...p[2], ...p[3]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    return geo;
  }

  /** How high the ground stands at a spot in the scene. */
  heightAt(wx: number, wz: number) {
    const b = this.shrine.board;
    return this.height(wx + b.width / 2 - 0.5, wz + b.height / 2 - 0.5);
  }

  /** The puffballs' tiles and how high the middle of each is drawn, for clicks. */
  spots(): { x: number; y: number; h: number }[] {
    const W = this.shrine.board.width;
    return [...this.balls.keys()].map((i) => ({ x: i % W, y: Math.floor(i / W), h: this.height(i % W, Math.floor(i / W)) + 0.6 }));
  }
}
