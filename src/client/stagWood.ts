// The lantern stags' wood (the new Night Glade): its grass and trodden track, the thickets, the roots of the great old
// tree arching over the brazier, and the stags, festival floats of bent wood and paper that roll round the track.
// Everything here is made in code, after the concept pictures.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GameSnapshot } from "../engine/game.js";
import type { Shrine } from "../engine/maps.js";
import { Tile } from "../engine/board.js";
import { isBush, type StagCourse } from "../engine/stagPlan.js";
import { asPlant } from "./seeThrough.js";

/** Radius of the ground, from the brazier, that the great tree's roots stand in. */
const ROOTS = 5.5;
/** How large a stag is drawn: its cart just fills the 3x3 tiles it covers. */
const SIZE = 0.92;

const hash = (x: number, y: number, k = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

type V3 = readonly [number, number, number];

/** A tube through some points that tapers from one radius to another, a little knobbly. */
function limb(pts: V3[], r0: number, r1: number, segments = 20, sides = 8, knobs = 0.1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, segments, 1, sides, false), pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const at = curve.getPointAt(i / segments), r = r0 + ((r1 - r0) * i) / segments;
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(pos, k).sub(at).multiplyScalar(r * (1 - knobs + 2 * knobs * hash(j % sides, i, pts.length)));
      pos.setXYZ(k, at.x + v.x, at.y + v.y, at.z + v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Collects shapes by what they are made of, so that a whole model is a few meshes. */
class Kit {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(mat: THREE.Material, geo: THREE.BufferGeometry, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: V3 = [1, 1, 1]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size));
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    (this.parts.get(mat) ?? this.parts.set(mat, []).get(mat)!).push(g);
  }
  build(shadow = true): THREE.Group {
    const out = new THREE.Group();
    for (const [mat, geos] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geos)!, mat);
      mesh.castShadow = shadow && !(mat instanceof THREE.MeshBasicMaterial);
      mesh.receiveShadow = !(mat instanceof THREE.MeshBasicMaterial);
      out.add(mesh);
    }
    return out;
  }
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A soft round light. */
const lightSpot = () =>
  canvas(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.35, "rgba(255,255,255,0.38)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });

/** Dabs of small leaves, some of them lit. */
const leafCloth = () =>
  canvas(256, 256, (g) => {
    g.fillStyle = "#4d7684";
    g.fillRect(0, 0, 256, 256);
    const shades = ["#3d6474", "#5f8f9a", "#79b0b4", "#476f86", "#a5dcd2"];
    for (let i = 0; i < 1500; i++) {
      const x = hash(i, 1) * 256, y = hash(i, 2) * 256, r = 2.5 + hash(i, 3) * 4;
      g.fillStyle = shades[Math.floor(hash(i, 4) ** 1.4 * shades.length)]!;
      // Drawn again past each edge, so the cloth has no seam.
      for (const dx of [-256, 0, 256])
        for (const dy of [-256, 0, 256]) {
          if (x + dx < -8 || x + dx > 264 || y + dy < -8 || y + dy > 264) continue;
          g.beginPath();
          g.ellipse(x + dx, y + dy, r, r * 0.55, hash(i, 5) * 3.14, 0, 6.29);
          g.fill();
        }
    }
  });

interface StagRig {
  root: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Object3D[];
}

export class StagWoodView {
  readonly root = new THREE.Group();
  /** The grass of the whole island, for the floor. */
  readonly ground: THREE.Texture;
  private course: StagCourse;
  private track: THREE.CatmullRomCurve3;
  private stags: StagRig[] = [];
  /** The great tree: its roots as they are in play, faded out above head height, and the whole of it, for the lobby. */
  private roots = new THREE.Group();
  private tree = new THREE.Group();
  private glow = lightSpot();

  constructor(private shrine: Shrine, private low: boolean, private toX: (x: number) => number, private toZ: (y: number) => number) {
    const c = shrine.board.center;
    this.course = shrine.gimmicks.stags!.course;
    // The track's tiles, with their corners rubbed off.
    let pts = this.course.track.map(([x, y]) => [x, y] as [number, number]);
    const n = pts.length;
    for (let k = 0; k < 4; k++) pts = pts.map((p, i) => [0, 1].map((a) => (pts[(i + n - 1) % n]![a]! + 2 * p[a]! + pts[(i + 1) % n]![a]!) / 4) as [number, number]);
    this.track = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(toX(c.x + x), 0, toZ(c.y + y))), true);
    this.ground = this.paintGround();
    this.layTrack();
    this.plantThickets();
    this.growTree();
    for (const i of this.course.starts) {
      const s = this.makeStag();
      this.stags.push(s);
      this.place(s, i, 0);
    }
  }

  /** The point on the track at a place, which need not be a whole one. */
  private on(i: number) {
    const n = this.course.track.length;
    return this.track.getPoint((((i % n) + n) % n) / n);
  }

  private place(s: StagRig, i: number, time: number) {
    const at = this.on(i), ahead = this.on(i + 0.9), behind = this.on(i - 0.9);
    s.root.position.set(at.x, 0, at.z);
    s.root.rotation.y = -Math.atan2(ahead.z - behind.z, ahead.x - behind.x);
    for (const w of s.wheels) w.rotation.z = -i / 0.4;
    s.body.position.y = Math.abs(Math.sin(i * 1.7)) * 0.035;
    s.body.rotation.z = Math.sin(time * 5 + i) * 0.012;
  }

  /** Once a frame: `t` is how far through the tick we are. `whole`: nobody is playing, so the great tree is shown to its top. */
  update(prev: GameSnapshot | null, snap: GameSnapshot, t: number, time: number, whole: boolean) {
    const n = this.course.track.length;
    this.roots.visible = !whole;
    this.tree.visible = whole;
    this.stags.forEach((s, k) => {
      const now = snap.stags?.[k]?.i ?? this.course.starts[k]!, was = prev?.stags?.[k]?.i ?? now;
      const by = (now - was + n) % n;
      // (More than a tick's roll is a round starting over: it is just there.)
      this.place(s, by > 6 ? now : was + by * Math.min(1, t), time);
    });
  }

  // ---------------------------------------------------------------- ground and track

  private paintGround(): THREE.Texture {
    const b = this.shrine.board, W = b.width, H = b.height, px = this.low ? 16 : 30;
    const t = canvas(W * px, H * px, (g) => {
      g.fillStyle = "#3a7c66";
      g.fillRect(0, 0, W * px, H * px);
      // Broad washes of colour, then strokes of grass.
      const washes = ["#33706a", "#468e68", "#316a66", "#529468"];
      for (let i = 0; i < 420; i++) {
        const x = hash(i, 11) * W * px, y = hash(i, 12) * H * px, r = (1.2 + hash(i, 13) * 2.6) * px;
        const f = g.createRadialGradient(x, y, 0, x, y, r), col = washes[i % washes.length]!;
        f.addColorStop(0, col + "88");
        f.addColorStop(1, col + "00");
        g.fillStyle = f;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // Under the thickets it is dark.
      b.tiles.forEach((k, i) => {
        if (k !== Tile.Wall && !isBush(b, i)) return;
        const x = ((i % W) + 0.5) * px, y = (Math.floor(i / W) + 0.5) * px, r = px * 1.15;
        const f = g.createRadialGradient(x, y, 0, x, y, r);
        f.addColorStop(0, "rgba(14,34,44,0.55)");
        f.addColorStop(1, "rgba(14,34,44,0)");
        g.fillStyle = f;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      });
      const blades = ["#1f5250", "#4a8a68", "#5c9a70", "#25605c"];
      g.lineCap = "round";
      const strokes = (many: number, cols: string[], len: number) => {
        for (let i = 0; i < many; i++) {
          const x = hash(i, 21) * W * px, y = hash(i, 22) * H * px, a = -1.57 + (hash(i, 23) - 0.5) * 1.3, l = px * len * (0.5 + hash(i, 24));
          g.strokeStyle = cols[Math.floor(hash(i, 25) * cols.length)]! + "66";
          g.lineWidth = px * 0.05;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
          g.stroke();
        }
      };
      strokes(this.low ? 9000 : 26000, blades, 0.3);
      // The trodden earth the track lies in: dabs all along it, ragged at the edges.
      const at = new THREE.Vector3(), N = Math.round(this.course.track.length * 18.3);
      const earth = ["#7c6450", "#8a7058", "#6c5848", "#957c60"];
      for (const [from, wide, alpha] of [[0, 1.75, "2e"], [1, 1.35, "77"], [2, 1.0, "99"]] as const)
        for (let i = 0; i < N; i++) {
          this.track.getPoint(i / N, at);
          const a = hash(i, 31 + from) * 6.283, r = Math.sqrt(hash(i, 34 + from)) * wide;
          g.fillStyle = earth[Math.floor(hash(i, 37 + from) * earth.length)]! + alpha;
          g.beginPath();
          g.ellipse((at.x + W / 2 + Math.cos(a) * r) * px, (at.z + H / 2 + Math.sin(a) * r) * px, px * 0.4, px * 0.26, hash(i, 40) * 3.14, 0, 6.29);
          g.fill();
        }
    });
    // The floor's own coordinates are tiles from the middle.
    t.repeat.set(1 / W, 1 / H);
    t.offset.set(0.5, 0.5);
    return t;
  }

  private layTrack() {
    const kit = new Kit();
    const plank = new THREE.MeshStandardMaterial({ color: "#8a5c38", roughness: 0.95 }), rail = new THREE.MeshStandardMaterial({ color: "#5c3b26", roughness: 0.85 });
    const n = this.course.track.length, sleepers = Math.round(n * 1.27), bits = Math.round(n * 2.44), a = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < sleepers; i++) {
      this.track.getPointAt(i / sleepers, a);
      this.track.getTangentAt(i / sleepers, d);
      kit.add(plank, new THREE.BoxGeometry(0.24, 0.07, 1.75 + hash(i, 1) * 0.2), [a.x, 0.045, a.z], [0, -Math.atan2(d.z, d.x) + (hash(i, 2) - 0.5) * 0.08, 0]);
    }
    for (const side of [-0.6, 0.6]) {
      const line = Array.from({ length: bits }, (_, i) => {
        this.track.getPointAt(i / bits, a);
        this.track.getTangentAt(i / bits, d);
        return new THREE.Vector3(a.x - d.z * side, 0.12, a.z + d.x * side);
      });
      kit.add(rail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, true), bits * 2, 0.055, 6, true));
    }
    this.root.add(kit.build());
  }

  // ---------------------------------------------------------------- thickets

  /** The rim's trees and the low bushes inside it, one a tile, drawn all together. Staffs reach over the bushes, so they stand no higher than a waist. */
  private plantThickets() {
    const b = this.shrine.board, W = b.width, c = b.center;
    const spots: { x: number; y: number; h: number; s: number; bush: boolean }[] = [];
    b.tiles.forEach((t, i) => {
      const x = i % W, y = Math.floor(i / W);
      const bush = isBush(b, i);
      if ((t !== Tile.Wall && !bush) || Math.hypot(x - c.x, y - c.y) < ROOTS) return;
      const s = hash(x, y);
      // How far this tree may lean over the tiles around it: one with a path just north of it stays low.
      const open = b.tiles[i - W] === Tile.Floor || b.tiles[i - 2 * W] === Tile.Floor;
      spots.push({ x: this.toX(x) + (s - 0.5) * 0.35, y: this.toZ(y) + (hash(y, x) - 0.5) * 0.35, h: bush ? 0.32 + s * 0.14 : open ? 1.15 + s * 0.35 : 1.75 + s * 0.8, s, bush });
    });
    const ball = new THREE.IcosahedronGeometry(1, this.low ? 1 : 2);
    {
      const p = ball.getAttribute("position") as THREE.BufferAttribute, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        v.multiplyScalar(1 + 0.09 * Math.sin(v.x * 7 + v.y * 5) * Math.cos(v.z * 7 - v.y * 3));
        p.setXYZ(i, v.x, v.y, v.z);
      }
      // Rounded: each corner's light is worked out from the middle, not face by face.
      const n = ball.getAttribute("normal") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) (v.fromBufferAttribute(p, i).normalize(), n.setXYZ(i, v.x, v.y, v.z));
    }
    const cloth = leafCloth();
    const leaf = new THREE.MeshStandardMaterial({ map: cloth, emissiveMap: cloth, emissive: "#3f93a8", emissiveIntensity: 0.36, roughness: 0.9 });
    const bark = new THREE.MeshStandardMaterial({ color: "#54424f", roughness: 1 });
    const per = this.low ? 2 : 3;
    const crowns = new THREE.InstancedMesh(ball, leaf, spots.length * per);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.15, 1, 6).translate(0, 0.5, 0), bark, spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    const shades = ["#9fe0f0", "#b4f4dc", "#8cc0f4", "#c4ffe4", "#9cdce0"];
    spots.forEach((t, i) => {
      trunks.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, 0, t.y), q.identity(), new THREE.Vector3(1, t.h, 1)));
      for (let k = 0; k < per; k++) {
        const a = t.s * 6.28 + k * 2.4, out = k ? 0.34 : 0, r = (k ? 0.42 : t.bush ? 0.52 : 0.62) * (0.85 + hash(i, k, 3) * 0.35);
        q.setFromEuler(e.set(a, a * 2, 0));
        crowns.setMatrixAt(i * per + k, m.compose(new THREE.Vector3(t.x + Math.cos(a) * out, t.h * (k === 2 ? 0.55 : 0.92) - k * 0.06, t.y + Math.sin(a) * out), q, new THREE.Vector3(r, r * (t.bush ? 0.68 : 0.86), r)));
        crowns.setColorAt(i * per + k, col.set(shades[Math.floor(hash(i, k, 7) * shades.length)]!).multiplyScalar(0.8 + hash(i, k, 8) * 0.35));
      }
    });
    for (const im of [crowns, trunks]) (im.castShadow = im.receiveShadow = true), (im.frustumCulled = false);
    asPlant(crowns);
    this.root.add(crowns, trunks);

    // Lantern posts stand in the thickets' front row, never where anyone walks.
    const kit = new Kit(), post = new THREE.MeshStandardMaterial({ color: "#6d4830", roughness: 0.9 }), lit = new THREE.MeshBasicMaterial({ color: "#ffce7a" });
    const at = new THREE.Vector3(), used: THREE.Vector3[] = [], n = this.course.track.length, near = spots.map((t) => ({ t, d: Math.min(...this.course.track.map((_, i) => (this.track.getPoint(i / n, at), Math.hypot(at.x - t.x, at.z - t.y)))) })).filter((p) => p.d < 3.9).sort((p, r) => p.d - r.d);
    for (const { t } of near) {
      const p = new THREE.Vector3(t.x, 0, t.y);
      if (used.some((u) => u.distanceTo(p) < 5)) continue;
      used.push(p);
      const h = t.h + 0.95;
      kit.add(post, new THREE.CylinderGeometry(0.05, 0.07, h, 6), [p.x, h / 2, p.z]);
      kit.add(lit, new THREE.CylinderGeometry(0.17, 0.13, 0.36, 8), [p.x, h + 0.15, p.z]);
      kit.add(post, new THREE.ConeGeometry(0.27, 0.2, 8), [p.x, h + 0.43, p.z]);
      this.root.add(this.light(p.x, h + 0.15, p.z, 1.9, "#ffbd66", 0.6));
    }
    this.root.add(kit.build());

    // Pale mushrooms at the thickets' feet, too small to look like something in the way.
    const caps: THREE.Matrix4[] = [];
    b.tiles.forEach((t, i) => {
      const x = i % W, y = Math.floor(i / W);
      if (t !== Tile.Floor || hash(x, y, 50) > (this.low ? 0.12 : 0.3) || ![1, -1, W, -W].some((o) => b.tiles[i + o] === Tile.Wall)) return;
      for (let k = 0; k < 3; k++) {
        const r = 0.06 + hash(x, y, 51 + k) * 0.06;
        caps.push(new THREE.Matrix4().compose(new THREE.Vector3(this.toX(x) + (hash(x, y, 54 + k) - 0.5) * 0.8, r * 1.3, this.toZ(y) + (hash(x, y, 57 + k) - 0.5) * 0.8), new THREE.Quaternion(), new THREE.Vector3(r, r, r)));
      }
    });
    const cap = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5, 0, 6.3, 0, 1.7), new THREE.MeshStandardMaterial({ color: "#c8fff4", emissive: "#58d8cc", emissiveIntensity: 0.8 }), caps.length);
    caps.forEach((k, i) => cap.setMatrixAt(i, k));
    cap.frustumCulled = false;
    this.root.add(cap);
  }

  private light(x: number, y: number, z: number, size: number, color: string, strength: number): THREE.Sprite {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, opacity: strength, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    return s;
  }

  // ---------------------------------------------------------------- the great tree

  /** Its roots stand on the wall tiles round the brazier, each on two of them, and lean in to meet over the fire. */
  private growTree() {
    const b = this.shrine.board, W = b.width, c = b.center;
    const feet: [number, number][][] = [];
    b.tiles.forEach((t, i) => {
      const x = (i % W) - c.x, y = Math.floor(i / W) - c.y;
      if (t !== Tile.Wall || Math.hypot(x, y) >= ROOTS) return;
      const f = feet.find((g) => g.some(([a, d]) => Math.abs(a - x) + Math.abs(d - y) === 1));
      if (f) f.push([x, y]);
      else feet.push([[x, y]]);
    });
    const mx = this.toX(c.x), mz = this.toZ(c.y);
    const bark = canvas(128, 256, (g) => {
      g.fillStyle = "#9a7a80";
      g.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 420; i++) {
        g.strokeStyle = ["#6c5262", "#b8969a", "#7c6070", "#c8a8a0"][i % 4]! + "88";
        g.lineWidth = 1 + hash(i, 1) * 2.5;
        const x = hash(i, 2) * 128, y = hash(i, 3) * 256;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 14 + hash(i, 5) * 26, y + (hash(i, 4) - 0.5) * 8);
        g.stroke();
      }
    });
    bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
    bark.repeat.set(3, 2);
    const wood = new THREE.MeshStandardMaterial({ map: bark, roughness: 1 });
    // In play the legs thin away above head height, so nothing hides the fire.
    const fading = new THREE.MeshStandardMaterial({ map: bark, roughness: 1, transparent: true });
    fading.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vUp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvUp = position.y;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vUp;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(2.0, 4.0, vUp);");
    };
    const kit = new Kit(), short = new Kit();
    for (const f of feet) {
      const x = f.reduce((s, p) => s + p[0], 0) / f.length, z = f.reduce((s, p) => s + p[1], 0) / f.length;
      const [p, q] = [f[0]!, f[f.length - 1]!];
      // Two toes, one to a tile, joining into the leg.
      for (const [tx, tz] of [p, q]) {
        const toe = limb([[mx + tx * 1.04, -0.2, mz + tz * 1.04], [mx + tx, 0.5, mz + tz], [mx + x * 0.96, 1.5, mz + z * 0.96], [mx + x * 0.86, 2.6, mz + z * 0.86]], 0.44, 0.34);
        kit.add(wood, toe);
        short.add(fading, toe);
      }
      const leg = limb([[mx + x * 0.98, 0.9, mz + z * 0.98], [mx + x * 0.84, 3, mz + z * 0.84], [mx + x * 0.45, 5.6, mz + z * 0.45], [mx, 8, mz]], 0.5, 0.95, 26, 10);
      kit.add(wood, leg);
      short.add(fading, leg);
    }
    kit.add(wood, limb([[mx, 6.8, mz], [mx + 0.3, 9.4, mz - 0.2], [mx - 0.2, 12, mz]], 1.5, 1.05, 16, 12));
    const cloth = leafCloth();
    cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    cloth.repeat.set(3, 2);
    const leaves = ["#8fd0ff", "#b0f4ec", "#86b8ff"].map((color) => new THREE.MeshStandardMaterial({ color, map: cloth, emissiveMap: cloth, emissive: "#3f93a8", emissiveIntensity: 0.4, roughness: 0.9 }));
    const puff = new THREE.SphereGeometry(1, 24, 16), lit = new THREE.MeshBasicMaterial({ color: "#ffd88e" });
    const crown = (x: number, y: number, z: number, r: number, k: number) => kit.add(leaves[k % 3]!, puff, [mx + x, y, mz + z], [0, k, 0], [r * 1.15, r * 0.74, r * 1.15]);
    crown(0, 15, 0, 2.9, 1);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283 + 0.3, r = 4 + hash(i, 8) * 1.4, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 12.6 + hash(i, 9) * 1.6;
      kit.add(wood, limb([[mx, 10.2, mz], [mx + x * 0.45, 11.6, mz + z * 0.45], [mx + x, y, mz + z]], 0.5, 0.18, 10, 7));
      for (let j = 0; j < 3; j++) crown(x + (hash(i, j + 20) - 0.5) * 2.2, y + 0.5 + hash(i, j + 30), z + (hash(j, i + 40) - 0.5) * 2.2, 1.5 + hash(i, j) * 0.7, i + j);
      for (let j = 0; j < 2; j++) {
        const lx = mx + x * (0.6 + 0.35 * j), lz = mz + z * (0.6 + 0.35 * j), ly = 10 - hash(i, j + 3) * 1.6;
        kit.add(wood, new THREE.CylinderGeometry(0.015, 0.015, 2.6, 4), [lx, ly + 1.4, lz]);
        kit.add(lit, new THREE.SphereGeometry(0.2, 10, 8), [lx, ly, lz]);
        this.tree.add(this.light(lx, ly, lz, 1.6, "#ffbd66", 0.5));
      }
    }
    this.tree.add(kit.build());
    this.roots.add(short.build(false));
    this.roots.visible = false;
    this.root.add(this.roots, this.tree);
  }

  // ---------------------------------------------------------------- the stags

  private makeStag(): StagRig {
    const root = new THREE.Group(), body = new THREE.Group();
    root.scale.setScalar(SIZE);
    root.add(body);
    this.root.add(root);
    // Paper over ribs: seams and patches, lit from inside.
    const sheet = canvas(256, 128, (g) => {
      g.fillStyle = "#f6dca6";
      g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 40; i++) {
        g.fillStyle = ["#ffe9bd", "#eccb8c", "#f9e2b2"][i % 3]! + "aa";
        g.fillRect(hash(i, 1) * 256, hash(i, 2) * 128, 18 + hash(i, 3) * 40, 10 + hash(i, 4) * 26);
      }
      g.strokeStyle = "#b98a4c88";
      for (let i = 0; i < 12; i++) {
        g.beginPath();
        g.moveTo(i * 22, 0);
        g.lineTo(i * 22 + (hash(i, 6) - 0.5) * 12, 128);
        g.stroke();
      }
    });
    const paper = new THREE.MeshStandardMaterial({ map: sheet, emissiveMap: sheet, emissive: "#ff9c38", emissiveIntensity: 0.42, roughness: 0.8 });
    const wood = new THREE.MeshStandardMaterial({ color: "#8a5732", roughness: 0.9 }), rib = new THREE.MeshStandardMaterial({ color: "#6a4028", roughness: 0.9 });
    const staff = new THREE.MeshStandardMaterial({ color: "#c09a68", roughness: 0.85 }), lit = new THREE.MeshBasicMaterial({ color: "#ffe0a0" });
    // The cart: planks and two axles, with a wheel at each corner.
    const cart = new Kit();
    for (let k = 0; k < 5; k++) cart.add(wood, new THREE.BoxGeometry(2.7, 0.13, 0.27), [0, 0.62, -0.58 + k * 0.29]);
    for (const x of [-0.95, 0.95]) cart.add(rib, new THREE.BoxGeometry(0.16, 0.14, 1.6), [x, 0.5, 0]);
    root.add(cart.build());
    const wheels: THREE.Object3D[] = [];
    for (const x of [-0.95, 0.95])
      for (const z of [-0.84, 0.84]) {
        const w = new Kit();
        w.add(rib, new THREE.TorusGeometry(0.36, 0.07, 7, 20));
        for (let k = 0; k < 3; k++) w.add(wood, new THREE.BoxGeometry(0.07, 0.68, 0.06), [0, 0, 0], [0, 0, (k * Math.PI) / 3]);
        w.add(rib, new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), [0, 0, 0], [Math.PI / 2, 0, 0]);
        const g = w.build();
        g.position.set(x, 0.42, z);
        root.add(g);
        wheels.push(g);
      }
    const k = new Kit(), ball = new THREE.SphereGeometry(1, 22, 14);
    // Barrel, chest and rump.
    k.add(paper, ball, [-0.1, 2.05, 0], [0, 0, 0.05], [0.98, 0.5, 0.42]);
    k.add(paper, ball, [0.55, 2.16, 0], [0, 0, 0.5], [0.52, 0.5, 0.4]);
    k.add(paper, ball, [-0.72, 2.1, 0], [0, 0, 0], [0.46, 0.48, 0.41]);
    for (let i = 0; i < 6; i++) {
      const x = -0.78 + i * 0.3, r = Math.sqrt(Math.max(0.1, 1 - ((x + 0.1) / 1.12) ** 2));
      k.add(rib, new THREE.TorusGeometry(1, 0.045, 5, 26), [x, 2.07, 0], [0, Math.PI / 2, 0], [0.47 * r, 0.56 * r, 1]);
    }
    for (const [x, z, f] of [[-0.78, 0.24, -0.12], [-0.68, -0.24, 0.1], [0.58, 0.22, 0.14], [0.68, -0.22, -0.08]] as const) {
      k.add(paper, limb([[x, 1.95, z], [x + f, 1.35, z], [x - f * 0.4, 0.74, z]], 0.17, 0.065, 10, 8, 0.03));
      k.add(rib, new THREE.SphereGeometry(0.085, 8, 6), [x + f, 1.35, z]);
      k.add(rib, new THREE.CylinderGeometry(0.07, 0.09, 0.12, 8), [x - f * 0.4, 0.73, z]);
    }
    // Neck and head.
    k.add(paper, limb([[0.72, 2.25, 0], [1.06, 2.75, 0], [1.24, 3.3, 0]], 0.36, 0.19, 12, 10, 0.03));
    for (const [x, y, r] of [[0.92, 2.55, 0.31], [1.12, 2.92, 0.25]] as const) k.add(rib, new THREE.TorusGeometry(r, 0.03, 5, 18), [x, y, 0], [1.2, Math.PI / 2, 0]);
    k.add(paper, ball, [1.42, 3.42, 0], [0, 0, -0.32], [0.36, 0.2, 0.18]);
    k.add(paper, ball, [1.7, 3.3, 0], [0, 0, -0.32], [0.2, 0.12, 0.11]);
    k.add(rib, new THREE.SphereGeometry(0.05, 8, 6), [1.88, 3.25, 0]);
    for (const s of [-1, 1]) {
      k.add(rib, new THREE.SphereGeometry(0.035, 6, 5), [1.52, 3.5, 0.155 * s]);
      k.add(paper, new THREE.ConeGeometry(0.075, 0.36, 7), [1.14, 3.58, 0.27 * s], [1.25 * s, 0, 0.3]);
      // Antlers: old staffs lashed together, each tip with its lantern.
      k.add(staff, limb([[1.24, 3.55, 0.09 * s], [1.02, 4.15, 0.44 * s], [1.02, 4.85, 0.84 * s], [1.3, 5.4, 0.9 * s]], 0.07, 0.04, 14, 7, 0.06));
      k.add(staff, limb([[1.04, 4.1, 0.42 * s], [1.42, 4.5, 0.56 * s], [1.62, 4.95, 0.54 * s]], 0.05, 0.032, 8, 6, 0.06));
      k.add(staff, limb([[1.02, 4.6, 0.7 * s], [0.62, 5.05, 1.02 * s], [0.5, 5.45, 1.1 * s]], 0.05, 0.032, 8, 6, 0.06));
      for (const [x, y, z] of [[1.62, 5, 0.54], [0.5, 5.5, 1.1], [1.3, 5.46, 0.9]] as const) {
        k.add(lit, new THREE.SphereGeometry(0.12, 10, 8), [x, y, z * s]);
        body.add(this.light(x, y, z * s, 0.95, "#ffbd66", 0.6));
      }
      for (const x of [-0.5, 0.4]) k.add(lit, new THREE.CylinderGeometry(0.1, 0.08, 0.22, 8), [x, 1.42, 0.5 * s]);
    }
    k.add(paper, new THREE.ConeGeometry(0.11, 0.36, 8), [-1.18, 2.34, 0], [0, 0, 1]);
    body.add(k.build());
    body.add(this.light(0, 2.2, 0, 4.4, "#ff9c40", 0.3));
    // The light it throws on the ground.
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: this.glow, color: "#ffa04a", opacity: 0.38, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.15;
    root.add(pool);
    return { root, body, wheels };
  }
}
