// The ruins' six stones and the old camp's two (Ladi, 31 Dec, picked "Carved" of three looks). Every stone is the same worn rock
// with its mark cut into it, and nothing glows until it fills his shard (roadwalk-charge.ts lights the mark): the frost stone's cut is lined pale, the fire stone's burnt black. The other five
// each have their own shape and their own mark, cut and bare (Ladi, 28 Dec: "all the stones look different than each other").
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTex, rng, roughStone, stoneTex } from "./wayside-ground.js";

type XY = readonly [number, number];
type G = CanvasRenderingContext2D;

/** The marks, drawn in a box from -1 to 1 (y down). None is a spiral sun, a clock or an hourglass (the story's limits). */
export const MARKS: Record<string, (g: G) => void> = {
  // a stem with slants off it, left, right and left again
  tally: (g) => (line(g, [0, -1], [0, 1]), line(g, [0, -0.35], [-0.6, -0.8]), line(g, [0, 0.12], [0.6, -0.33]), line(g, [0, 0.6], [-0.6, 0.15]), dot(g, 0.5, 0.6)),
  // two crescents back to back, a dot in each
  moons: (g) => (arc(g, -0.95, 0, 0.78, -1.05, 1.05), arc(g, 0.95, 0, 0.78, Math.PI - 1.05, Math.PI + 1.05), dot(g, -0.72, 0), dot(g, 0.72, 0)),
  // a cup, a drop inside it, a bar under it
  gate: (g) => (arc(g, 0, -0.2, 0.74, -0.75, Math.PI + 0.75), dot(g, 0, -0.32), line(g, [-0.5, 0.95], [0.5, 0.95])),
  // two poles crossed, their feet tied, a dot between
  poles: (g) => (line(g, [-0.72, 0.85], [0.42, -1]), line(g, [0.72, 0.85], [-0.42, -1]), line(g, [-0.72, 0.85], [0.72, 0.85]), dot(g, 0, 0.4)),
  // a ring on a stem, a smaller ring at its foot
  rings: (g) => (arc(g, 0, -0.52, 0.46, 0, 7), line(g, [0, -0.06], [0, 0.5]), arc(g, 0, 0.74, 0.24, 0, 7)),
  // frost: six arms from an empty middle, each forked at its tip, the lowest one long, like a root
  frost: (g) => {
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), out = k === 3 ? 1.3 : 0.9, f = 0.56;
      line(g, [c * 0.2, s * 0.2 - 0.05], [c * out, s * out - 0.05]);
      for (const d of [-0.62, 0.62]) line(g, [c * f, s * f - 0.05], [c * f + Math.cos(a + d) * 0.3, s * f - 0.05 + Math.sin(a + d) * 0.3]);
    }
  },
  // fire: one tongue curling over, a smaller one inside it, three embers under them
  fire: (g) => {
    g.beginPath();
    g.moveTo(-0.2, 0.55);
    g.bezierCurveTo(-0.95, 0.2, -0.6, -0.35, -0.2, -0.6), g.bezierCurveTo(0.02, -0.75, 0.05, -0.9, 0, -1.1);
    g.bezierCurveTo(0.45, -0.8, 0.5, -0.5, 0.36, -0.25), g.bezierCurveTo(0.5, -0.28, 0.56, -0.36, 0.6, -0.48);
    g.bezierCurveTo(0.9, 0.05, 0.6, 0.45, 0.2, 0.55);
    g.stroke();
    line(g, [0, 0.42], [0.04, -0.1]);
    dot(g, -0.5, 0.95), dot(g, 0, 0.95), dot(g, 0.5, 0.95);
  },
};
function line(g: G, a: XY, b: XY) {
  g.beginPath(), g.moveTo(a[0], a[1]), g.lineTo(b[0], b[1]), g.stroke();
}
function arc(g: G, x: number, y: number, r: number, a: number, b: number) {
  g.beginPath(), g.arc(x, y, r, a, b), g.stroke();
}
function dot(g: G, x: number, y: number) {
  g.beginPath(), g.arc(x, y, 0.13, 0, 7), g.fill();
}

interface Stone {
  /** Its outline from the front, feet at y 0 (tiles). */
  shape: XY[];
  deep: number;
  mark: keyof typeof MARKS;
  /** Where the mark sits on its face and how big (half its width). */
  at: [number, number, number];
  /** How far it leans back, and how it is turned. */
  lean: number;
  turn: number;
}
/** In the order of EGG.stones: every one a different shape; 4 is the frost stone. */
const RUIN: Stone[] = [
  { shape: [[-0.36, 0], [0.38, 0], [0.34, 1.0], [0.2, 1.62], [0.02, 1.86], [-0.22, 1.5], [-0.34, 0.8]], deep: 0.34, mark: "tally", at: [0.01, 0.95, 0.27], lean: 0.42, turn: 0.22 },
  { shape: [[-0.62, 0], [0.6, 0], [0.66, 0.5], [0.44, 0.92], [-0.1, 1.0], [-0.55, 0.8], [-0.68, 0.4]], deep: 0.42, mark: "moons", at: [0, 0.5, 0.42], lean: 0.75, turn: -0.3 },
  { shape: [[-0.5, 0], [0.5, 0], [0.5, 1.05], [0.42, 1.2], [-0.4, 1.24], [-0.5, 1.1]], deep: 0.5, mark: "gate", at: [0, 0.66, 0.37], lean: 0.4, turn: 0.06 },
  { shape: [[-0.42, 0], [0.42, 0], [0.45, 0.85], [0.36, 1.18], [0.15, 1.36], [-0.15, 1.37], [-0.36, 1.2], [-0.46, 0.86]], deep: 0.32, mark: "poles", at: [0, 0.78, 0.33], lean: 0.5, turn: 0.34 },
  { shape: [[-0.46, 0], [0.48, 0], [0.5, 0.8], [0.42, 1.55], [0.2, 1.74], [0.1, 1.28], [-0.06, 1.24], [-0.2, 1.5], [-0.42, 1.34], [-0.5, 0.7]], deep: 0.4, mark: "frost", at: [0, 0.7, 0.37], lean: 0.46, turn: -0.12 },
  // (It stands against the ruin's south wall, so its mark is high, over the wall's top.)
  { shape: [[-0.52, 0], [0.5, 0], [0.6, 0.9], [0.5, 1.5], [0.05, 1.72], [-0.3, 1.5], [-0.62, 1.56], [-0.6, 0.7]], deep: 0.4, mark: "rings", at: [0.02, 1.02, 0.42], lean: 0.62, turn: -0.1 },
];
const FIRE: Stone = { shape: [[-0.5, 0], [0.46, 0], [0.56, 0.5], [0.5, 1.0], [0.3, 1.34], [0.36, 1.9], [0.02, 1.66], [-0.26, 1.34], [-0.42, 1.02], [-0.56, 0.55]], deep: 0.42, mark: "fire", at: [0, 0.74, 0.38], lean: 0.44, turn: 0.1 };

type Kind = "plain" | "frost" | "fire";
const ROCK: Record<Kind, string> = { plain: "#cfc8b8", frost: "#cdd3d6", fire: "#b8917c" };
/** What each cut is lined with. */
const CUT: Record<Kind, string> = { plain: "#2c2620", frost: "#e9f6ff", fire: "#120c0a" };

/** The faces of the stones that charge, by their place in the world ("x,z"), dark until ChargeFx lights the mark. */
export const CHARGE_FACES = new Map<string, { elem: "frost" | "fire"; mat: THREE.MeshStandardMaterial }>();

/** The stone's face: its own rock with the mark cut in it, and how deep it is (a bump). */
function face(s: Stone, kind: Kind, size: number, seed: number) {
  const N = 512, px = N / size, [mx, my, mr] = s.at;
  const mark = (g: G, w: number, style: string, dx = 0, dy = 0) => {
    g.save();
    g.translate(N / 2 + mx * px + dx, N - my * px + dy);
    g.scale(mr * px, mr * px);
    g.lineWidth = w * thin, g.lineCap = "round", g.lineJoin = "round";
    g.strokeStyle = g.fillStyle = style;
    MARKS[s.mark]!(g);
    g.restore();
  };
  const thin = kind === "plain" ? 1 : 0.68;
  const stone = (g: G, r: () => number) => {
    g.drawImage(stoneTex(seed).image as HTMLCanvasElement, 0, 0, N, N);
    if (kind === "fire") {
      // soot, thickest round the mark
      const gr = g.createRadialGradient(N / 2, N - my * px, 10, N / 2, N - my * px, N * 0.42);
      gr.addColorStop(0, "rgba(20,12,8,0.75)"), gr.addColorStop(1, "rgba(20,12,8,0)");
      g.fillStyle = gr, g.fillRect(0, 0, N, N);
    }
  };
  const map = canvasTex(N, (g, r) => {
    stone(g, r);
    // the cut: its lower lip catches light, its wall is dark, its floor what it is lined with
    mark(g, 0.36, "rgba(255,244,220,0.45)", 0, 5);
    mark(g, 0.34, "#1c1712");
    mark(g, kind === "plain" ? 0.24 : 0.2, CUT[kind]);
  }, 1, seed);
  const bump = canvasTex(N, (g) => {
    g.fillStyle = "#fff", g.fillRect(0, 0, N, N);
    mark(g, 0.36, "#777"), mark(g, 0.24, "#000");
  }, 1, seed);
  bump.colorSpace = THREE.NoColorSpace;
  // Only the mark, for the stones that charge: what of the face lights when one fills his shard.
  const lit = kind === "plain" ? null : canvasTex(N, (g) => {
    g.fillStyle = "#000", g.fillRect(0, 0, N, N);
    g.shadowColor = "#fff", g.shadowBlur = 26;
    mark(g, 0.24, "#fff");
  }, 1, seed);
  return { map, bump, lit };
}

/** The six stones of the ruins (`frost`: which is the frost stone) and the camp's two, each in the tile it stands on (world places). */
export function chargeStones(ruins: readonly XY[], frost: number, fire: XY, pen: XY, tweak: (m: THREE.Material) => void, shadow = true) {
  const all = new THREE.Group(), side = stoneTex(17);
  CHARGE_FACES.clear();
  const mat = (o: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, ...o });
    tweak(m);
    return m;
  };
  const mesh = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = shadow;
    o.receiveShadow = true;
    to.add(o);
    return o;
  };
  const stand = (s: Stone, [x, z]: XY, kind: Kind, seed: number) => {
    const r = rng(900 + seed), at = new THREE.Group(), up = new THREE.Group();
    at.position.set(x, 0, z), at.rotation.y = s.turn;
    up.rotation.x = -s.lean, up.position.set(0, -0.06, s.lean * 0.35);
    at.add(up), all.add(at);
    const size = 2, bare = mat({ map: side, color: ROCK[kind] });
    // The slab: its outline with a worn edge, knocked about a little; its face apart from the rest, which is bare rock.
    const sh = new THREE.Shape(s.shape.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: s.deep, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelOffset: -0.07, bevelSegments: 2, steps: 2 });
    g.translate(0, 0, -s.deep);
    const p = g.getAttribute("position"), jig = (k: number) => { const v = Math.sin(k * 91.7 + seed) * 43758.5; return v - Math.floor(v) - 0.5; };
    const front: number[] = [], rest: number[] = [], fuv: number[] = [], ruv: number[] = [];
    for (let i = 0; i < p.count; i += 3) {
      const onFace = [0, 1, 2].every((k) => p.getZ(i + k) > 0.085);
      for (let k = 0; k < 3; k++) {
        const X = p.getX(i + k), Y = p.getY(i + k), Z = p.getZ(i + k), h = Math.round(X * 50) * 3.1 + Math.round(Y * 50) * 7.7 + Math.round(Z * 50) * 1.3;
        const q = Z > 0.085 ? 0 : 0.07;
        (onFace ? front : rest).push(X + jig(h) * q, Y + jig(h + 5) * q, Z + jig(h + 9) * q);
        if (onFace) fuv.push(X / size + 0.5, Y / size);
        else ruv.push((X + Z) / 2, Y / 2);
      }
    }
    const geo = (v: number[], uv: number[]) => {
      const o = new THREE.BufferGeometry();
      o.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)), o.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      o.computeVertexNormals();
      return o;
    };
    const f = face(s, kind, size, 30 + seed);
    const front1 = mat({ map: f.map, bumpMap: f.bump, bumpScale: 4, color: ROCK[kind], flatShading: false, ...(f.lit ? { emissiveMap: f.lit, emissive: kind === "fire" ? "#ff5a14" : "#4fa8ff", emissiveIntensity: 0 } : {}) });
    if (f.lit) CHARGE_FACES.set(`${x},${z}`, { elem: kind === "fire" ? "fire" : "frost", mat: front1 });
    mesh(up, geo(front, fuv), front1);
    up.updateMatrix();
    const rock = [geo(rest, ruv).applyMatrix4(up.matrix)];
    // Small stones packed round its foot.
    for (let k = 0; k < 4; k++) {
      const a = r() * 6.28, d = 0.22 + r() * 0.16;
      rock.push(roughStone(d, d * 0.6, d, r).toNonIndexed().rotateY(r() * 6).translate(Math.cos(a) * 0.55, 0.04, Math.sin(a) * 0.4 + 0.12));
    }
    mesh(at, mergeGeometries(rock), bare);
  };
  ruins.forEach((q, i) => stand(RUIN[i]!, q, i === frost ? "frost" : "plain", i));
  stand(FIRE, fire, "fire", 6);
  // The camp's own frost stone: the same stone, turned the other way.
  stand({ ...RUIN[4]!, turn: 0.2 }, pen, "frost", 7);
  return all;
}
