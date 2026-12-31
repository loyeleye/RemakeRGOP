// The ruins' six stones and the old camp's two (Ladi, 31 Dec: "I don't think we actually discussed the official design of the
// charged stones yet"). DRAFT LOOKS, one of which Ladi picks: ?stones=a, b or c; without it the plain stand-in rocks stay.
//   a  carved: every stone the same worn rock with its mark cut into it; the frost stone's cut is lined pale, the fire stone's burnt black
//   b  crystal: the rock has split, and raw crystal grows in the split
//   c  weathered: the frost stone is rimed over and the fire stone scorched, and so is the ground at their feet
// The other five are the same in all three: each its own shape, each its own mark, cut and bare.
import * as THREE from "three";
import { canvasTex, rng, roughStone, stoneTex } from "./wayside-ground.js";

export type StoneLook = "a" | "b" | "c";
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
const ROCK = { plain: "#cfc8b8", a: { frost: "#cdd3d6", fire: "#b8917c" }, b: { frost: "#b4bac4", fire: "#6d625e" }, c: { frost: "#d6ebfa", fire: "#352d2a" } } as const;

/** The stone's face: its own rock with the mark cut in it; how deep it is (a bump), and what of it gives light. */
function face(s: Stone, kind: Kind, look: StoneLook, size: number, seed: number) {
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
  const cut = kind === "plain" ? "#2c2620" : kind === "frost" ? (look === "c" ? "#25323c" : "#e9f6ff") : look === "a" ? "#120c0a" : "#ff8a3c";
  const stone = (g: G, r: () => number) => {
    g.drawImage(stoneTex(seed).image as HTMLCanvasElement, 0, 0, N, N);
    if (kind === "fire" && look !== "b") {
      // soot, thickest round the mark
      const gr = g.createRadialGradient(N / 2, N - my * px, 10, N / 2, N - my * px, N * 0.42);
      gr.addColorStop(0, "rgba(20,12,8,0.75)"), gr.addColorStop(1, "rgba(20,12,8,0)");
      g.fillStyle = gr, g.fillRect(0, 0, N, N);
    }
    if (kind === "frost" && look === "c")
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(240,250,255,${0.1 + r() * 0.35})`;
        g.beginPath(), g.arc(r() * N, r() * N, 2 + r() * 12, 0, 7), g.fill();
      }
  };
  const map = canvasTex(N, (g, r) => {
    stone(g, r);
    // the cut: its lower lip catches light, its wall is dark, its floor what it is lined with
    mark(g, 0.36, "rgba(255,244,220,0.45)", 0, 5);
    mark(g, 0.34, "#1c1712");
    mark(g, kind === "plain" ? 0.24 : 0.2, cut);
  }, 1, seed);
  const bump = canvasTex(N, (g) => {
    g.fillStyle = "#fff", g.fillRect(0, 0, N, N);
    mark(g, 0.36, "#777"), mark(g, 0.24, "#000");
  }, 1, seed);
  bump.colorSpace = THREE.NoColorSpace;
  let glow: THREE.Texture | null = null;
  if ((kind === "fire" && look !== "a") || (kind === "frost" && look === "b"))
    glow = canvasTex(N, (g, r) => {
      g.fillStyle = "#000", g.fillRect(0, 0, N, N);
      mark(g, 0.2, "#fff");
      if (kind === "fire" && look === "c") {
        // cracks still hot
        g.strokeStyle = "rgba(255,255,255,0.75)";
        for (let k = 0; k < 7; k++) {
          let x = N * (0.25 + r() * 0.5), y = N * (0.2 + r() * 0.75), a = r() * 6.28;
          g.lineWidth = 3 + r() * 3;
          g.beginPath(), g.moveTo(x, y);
          for (let j = 0; j < 6; j++) (a += (r() - 0.5) * 1.3), (x += Math.cos(a) * 24), (y += Math.sin(a) * 24), g.lineTo(x, y);
          g.stroke();
        }
      }
    }, 1, seed + 1);
  return { map, bump, glow };
}

/** The six stones of the ruins and the camp's two, in `look`, each in the tile it stands on. */
export function chargeStones(look: StoneLook, ruins: readonly XY[], fire: XY, pen: XY, tweak: (m: THREE.Material) => void) {
  const all = new THREE.Group(), side = stoneTex(17);
  const mat = (o: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, ...o });
    tweak(m);
    return m;
  };
  const mesh = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    to.add(o);
    return o;
  };
  const stand = (s: Stone, [x, z]: XY, kind: Kind, seed: number) => {
    const r = rng(900 + seed), at = new THREE.Group(), up = new THREE.Group();
    at.position.set(x, 0, z), at.rotation.y = s.turn;
    up.rotation.x = -s.lean, up.position.set(0, -0.06, s.lean * 0.35);
    at.add(up), all.add(at);
    const size = 2, col = kind === "plain" ? ROCK.plain : ROCK[look][kind];
    // The slab: its outline with a worn edge, knocked about a little; its face apart from the rest, which is bare rock.
    const sh = new THREE.Shape(s.shape.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: s.deep, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelOffset: -0.07, bevelSegments: 2, steps: 2 }).toNonIndexed();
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
    const f = face(s, kind, look, size, 30 + seed);
    mesh(up, geo(front, fuv), mat({ map: f.map, bumpMap: f.bump, bumpScale: 4, color: col, flatShading: false, ...(f.glow ? { emissiveMap: f.glow, emissive: kind === "fire" ? "#ff5a14" : "#5fb4ff", emissiveIntensity: kind === "fire" ? 1.3 : 0.7 } : {}) }));
    mesh(up, geo(rest, ruv), mat({ map: side, color: col }));
    // Small stones packed round its foot.
    for (let k = 0; k < 4; k++) {
      const a = r() * 6.28, d = 0.22 + r() * 0.16;
      const c = mesh(at, roughStone(d, d * 0.6, d, r), mat({ map: side, color: kind === "fire" && look === "c" ? "#3a322e" : col }));
      c.position.set(Math.cos(a) * 0.55, 0.04, Math.sin(a) * 0.4 + 0.12), c.rotation.y = r() * 6;
    }
    if (kind === "plain") return;
    const frost = kind === "frost";
    if (look === "b") {
      // raw crystal, out of the split in its top and at its foot
      const cry = mat({ color: frost ? "#a9dcff" : "#ff9a3a", emissive: frost ? "#3f8fd0" : "#d8480c", emissiveIntensity: frost ? 0.55 : 0.4, roughness: 0.25 });
      const spike = (to: THREE.Object3D, X: number, Y: number, Z: number, h: number, w: number, rx: number, rz: number) => {
        const c = mesh(to, new THREE.CylinderGeometry(w * 0.75, w, h * 0.7, 6).translate(0, h * 0.35, 0), cry), tip = mesh(c, new THREE.ConeGeometry(w * 0.75, h * 0.3, 6).translate(0, h * 0.85, 0), cry);
        tip.castShadow = false;
        c.position.set(X, Y, Z), c.rotation.set(rx, r() * 3, rz);
      };
      const top = frost ? 1.14 : 1.4;
      for (const [X, h, w, rz] of [[0.02, 0.82, 0.14, 0], [-0.17, 0.55, 0.11, 0.35], [0.18, 0.6, 0.1, -0.3], [-0.05, 0.42, 0.09, 0.12]] as const) spike(up, X + (frost ? 0 : 0.12), top, -0.1 + r() * 0.16, h, w, 0.15 + r() * 0.3, rz);
      for (const [X, Z, h, rz] of [[-0.52, 0.34, 0.36, 0.5], [-0.4, 0.46, 0.24, 0.2], [0.5, 0.36, 0.3, -0.5]] as const) spike(at, X, 0, Z, h * 1.25, 0.09, 0.4, rz);
    }
    if (look === "c") {
      // the ground it has changed: hoar frost, or ash and cinders
      const t = canvasTex(256, (c, q) => {
        c.clearRect(0, 0, 256, 256);
        const edge = (a: number) => 0.74 + 0.1 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 7 + 2) + 0.05 * Math.sin(a * 13);
        const wash = c.createRadialGradient(128, 128, 20, 128, 128, 100);
        wash.addColorStop(0, frost ? "rgba(214,236,250,0.75)" : "rgba(12,9,7,0.85)"), wash.addColorStop(1, frost ? "rgba(214,236,250,0)" : "rgba(12,9,7,0)");
        c.fillStyle = wash, c.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 5200; i++) {
          const a = q() * 6.28, d = Math.sqrt(q()) * 126 * edge(a), v = 1 - d / 126;
          c.fillStyle = frost ? `rgba(232,246,255,${0.25 + 0.4 * v})` : `rgba(${q() < 0.12 ? "130,122,116" : "14,10,8"},${0.2 + 0.4 * v})`;
          c.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 0.8 + q() * 1.5, 0.8 + q() * 1.5);
        }
      }, 1, 70 + seed);
      const d = mesh(at, new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), mat({ map: t, ...(frost ? { emissive: "#4f86b0", emissiveMap: t, emissiveIntensity: 0.8 } : {}), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      d.position.y = 0.02, d.castShadow = false, d.renderOrder = -1;
      if (frost) {
        // rime standing on its top edge, and ice hanging from the split
        const ice = mat({ color: "#eef8ff", emissive: "#6fa8c8", emissiveIntensity: 0.18, roughness: 0.4 });
        for (let k = 0; k < 26; k++) {
          const a = s.shape[2 + Math.floor(r() * (s.shape.length - 3))]!, b = s.shape[2 + Math.floor(r() * (s.shape.length - 3))]!, near = Math.abs(a[0] - b[0]) < 0.35 ? r() : 0;
          const c = mesh(up, new THREE.ConeGeometry(0.03 + r() * 0.035, 0.12 + r() * 0.16, 5), ice);
          c.position.set(a[0] + (b[0] - a[0]) * near, a[1] + (b[1] - a[1]) * near + 0.03, -r() * s.deep), c.rotation.set((r() - 0.5) * 1.2, 0, (r() - 0.5) * 1.4 - a[0] * 1.2);
        }
      } else
        for (let k = 0; k < 14; k++) {
          const a = r() * 6.28, q = 0.6 + r() * 0.5, e = 0.05 + r() * 0.07, hot = r() < 0.3;
          const c = mesh(at, roughStone(e, e, e, r, true), mat({ color: hot ? "#ff7a30" : "#1c1614", ...(hot ? { emissive: "#ff4a10", emissiveIntensity: 1 } : {}) }));
          c.position.set(Math.cos(a) * q, 0.04, Math.sin(a) * q + 0.1);
        }
    }
  };
  ruins.forEach((q, i) => stand(RUIN[i]!, q, i === 4 ? "frost" : "plain", i));
  stand(FIRE, fire, "fire", 6);
  // The camp's own frost stone: the same mark on a smaller one, turned the other way.
  stand({ ...RUIN[4]!, turn: 0.2 }, pen, "frost", 7);
  return all;
}
