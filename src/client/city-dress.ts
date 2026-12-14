// The wreck city (Part 2, runs 7 to 9): the place, drawn in code from the maps thread's rows (engine/city.ts). No models
// and no pictures: every block, the order's wall, the small gate, the lamp posts, the cart and the lift's column are
// boxes, posts and painted canvases made here. World units are tiles, the origin at the board's middle, x east and z south.
//
// The game's camera looks north and down, so a tall block would hide the street behind it. Each solid tile is only as
// high as it can be without ever covering the middle of a walkable tile, wherever on the screen it falls (capOf): a
// street's south side is a knee-high broken wall with the roofs climbing away behind it, its north side a full front.
// The dark and its pools are the seam's (StoryView.dusk, wayside-dress.ts): everything that stands above the ground takes
// that dark on its own material (duskify), so a front is lit where a lamp's pool reaches its foot.

import { parsePacked } from "./yard-dress.js";
import * as THREE from "three";
import { CITY, CITY_MAP, CITY_PLACE, cityChar, type CityRun, type CityView } from "../engine/city.js";
import { City9Fx } from "./city9-dress.js";
import { cityWrecks, wreckCeiling, wreckMeshes } from "./city-wrecks.js";
import { WINDOW_TIME, cityGroundTex, frontGlowTex, frontTex, heightDark, roofTex, windowGlow } from "./city-look.js";

/** The look's numbers (the build's). Heights and sizes in tiles. */
export const CITY_LOOK = {
  /** How far a thing of height 1 can cover the ground north of it and to its side, at the worst places on the screen. */
  cover: { north: 1.1, side: 0.5, low: 0.35 },
  /** The blocks: the heights a lot can be, and how much each tile is knocked about. */
  block: { heights: [2.4, 3.1, 3.8, 4.6, 5.6, 6.6], lot: 3, ragged: 0.45, color: "#5d5650", roof: "#3b3835" },
  /** The order's wall: higher than anything below it, in cleaner dressed stone. */
  wall: { h: 7.5, color: "#a9a69c", top: "#8f8c84", merlon: 0.7 },
  gate: { h: 3.2, crack: 0.42, wood: "#4a3524", iron: "#2c2a2a", inside: "#ffd9a0" },
  /** The lamps: a plain post, its head, and the glow when it is lit. */
  lamp: { h: 2.5, color: "#ffc27a", glow: 1.5, post: "#2b2927" },
  gateLamp: { h: 2.3, glow: 1.4 },
  /** A lamp's or a loose light's light on the ground: a warm wash over its pool (the pools themselves are the dark's). His own shard's pool has none: the porter does not go by it. */
  wash: { color: "#ffb060", opacity: 0.3 },
  /**
   * The night's own light is low, so what a pool shows would be dim: the ground and the stone are painted this much
   * brighter than they are, and the dark takes them back down everywhere a pool is not.
   */
  lift: { ground: 2.6, stone: 2.2, wall: 2.0, front: 1.9 },
  door: { h: 1.8, wood: "#5a4028", lit: "#ffb866" },
  /** The Fixer's door from the street (the way back into the hub): the ring on the ground before it, its slow pulse (a second), and the light the open door throws. */
  streetDoor: { ring: "#ffd98a", r: 0.55, pulse: 2.4, power: 14, reach: 6 },
  /** The third night's ball (a stitched leather ball, drawn in code: nothing to credit) and the marks of its game: his row's squares, the square it crossed on, and the kicker's arrow. `feet`/`side`: where it lies from whoever has it; `hop`: how high a kick lifts. */
  ball: { r: 0.17, glow: 0.35, color: "#8a6a48", feet: 0.38, side: 0.12, hop: 0.45, square: "#ffe9b0", squareA: 0.16, wantA: 0.4, cross: "#ffd98a", crossA: 0.55, arrow: 1.5, arrowColor: "#fff3cf", arrowAhead: 1.5 },
  /** The lift's lit column beyond the gate, and the two far beacons. */
  column: { r: 0.7, h: 70, color: "#dcecff", glow: 9 },
  beacon: { h: 26, size: 22, color: "#fff2d0" },
  cart: { w: 0.78, l: 1.25, h: 0.5, wheel: 0.34, wood: "#6b4c2e", crate: "#8a6a40", crates: 3 },
  bar: { h: 0.8, color: "#4a3a2a" },
  ground: { px: 16, street: "#7a7166", alley: "#544c43", under: "#17161a", beyond: "#2a2c31", far: "#0b0c11" },
};

const W = CITY.x1 - CITY.x0 + 1, H = CITY.y1 - CITY.y0 + 1;
/** A city tile's middle in the world. */
const wx = (x: number) => x - CITY.x0 + 0.5 - W / 2, wz = (y: number) => y - CITY.y0 + 0.5 - H / 2;
/** A board point (tiles from the board's corner, as the room sends them) in the world. */
const bx = (x: number) => x + 0.5 - W / 2, bz = (y: number) => y + 0.5 - H / 2;

const walkable = (ch: string) => ch === "." || ch === ":" || ch === "w" || ch === "~" || ch === "@" || ch === "B";
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * The most a solid tile may stand without covering the middle of any walkable tile north of it or beside it, anywhere on
 * the screen: the eye looks north and down, so a point `north` tiles past a thing's edge is covered for each tile of its
 * height at the top of the screen, and `side` tiles to its side at the screen's edges.
 */
function capOf(x: number, y: number) {
  const C = CITY_LOOK.cover;
  let cap = 99;
  for (let dy = 0; dy <= 9; dy++)
    for (let dx = -8; dx <= 8; dx++) {
      if (!walkable(cityChar(x + dx, y - dy))) continue;
      const n = dy - 0.8, s = Math.abs(dx) - 0.7;
      if (dy === 0 && dx === 0) continue;
      if (s > 1.85 * (dy + 0.5)) continue;
      cap = Math.min(cap, Math.max(n / C.north, s / C.side, C.low));
    }
  return cap;
}

/** The lot a tile's block is part of (a few tiles each way, shifted row by row so the blocks are not a grid). */
function lotOf(x: number, y: number): [number, number] {
  const B = CITY_LOOK.block, ly = Math.floor(y / B.lot);
  return [Math.floor((x + (ly % 2) * 1.5 + hash(ly, 7) * 2) / (B.lot + (hash(ly, 3) < 0.4 ? 1 : 0))), ly];
}
/** Which of the four fronts a lot is built of (city-look.ts): island rock, reused masonry, timber, daub and cloth. */
const frontOf = (x: number, y: number) => {
  const [lx, ly] = lotOf(x, y);
  return Math.floor(hash(lx, ly, 8) * 4);
};

/** How high each tile stands (0: open ground, a post's tile, the gate's way). */
function heights() {
  const B = CITY_LOOK.block, out = new Float32Array(W * H);
  for (let y = CITY.y0; y <= CITY.y1; y++)
    for (let x = CITY.x0; x <= CITY.x1; x++) {
      const ch = cityChar(x, y), i = (y - CITY.y0) * W + x - CITY.x0;
      if (walkable(ch) || ch === "#" || ch === "P" || ch === "L" || ch === "G") continue;
      if (ch === "W" || ch === "K") {
        out[i] = CITY_LOOK.wall.h;
        continue;
      }
      // A lot is a few tiles each way, shifted row by row so the blocks are not a grid; each tile a little off its lot's height.
      const [lx, ly] = lotOf(x, y);
      let h = ch === "T" ? 10 : B.heights[Math.floor(hash(lx, ly, 1) * B.heights.length)]!;
      h += (hash(x, y, 2) - 0.6) * B.ragged * (hash(x, y, 5) < 0.2 ? 3 : 1);
      const cap = capOf(x, y);
      h = Math.max(CITY_LOOK.cover.low * (0.8 + 0.5 * hash(x, y, 4)), Math.min(h, cap * (0.86 + 0.14 * hash(x, y, 3))));
      // Under a floating wreck (city-wrecks.ts) a house is cut down to clear its underside.
      h = Math.min(h, wreckCeiling(cityWrecks(capOf), x, y));
      // A doorway stands as a doorway whatever is round it.
      if (ch === "d" || ch === "n") h = Math.max(h, CITY_LOOK.door.h + 0.25);
      out[i] = h;
    }
  return out;
}

/** Quads into one geometry, each with its own corners (flat faces), a colour and a place on the stone's picture. */
class Quads {
  private pos: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private c = new THREE.Color();
  /** Corners counter-clockwise seen from outside. */
  quad(p: [number, number, number][], uv: [number, number][], color: string, shade = 1) {
    const n = this.pos.length / 3;
    this.c.set(color).multiplyScalar(shade);
    for (let i = 0; i < 4; i++) (this.pos.push(...p[i]!), this.uv.push(...uv[i]!), this.col.push(this.c.r, this.c.g, this.c.b));
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  /** A box from (x0, y0, z0) to (x1, y1, z1), without its floor; `front` is how bright its south face is painted against its top. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: string, shade = 1, front = 0.92) {
    const S = 0.5;
    this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0 * S, z1 * S], [x1 * S, z1 * S], [x1 * S, z0 * S], [x0 * S, z0 * S]], color, shade);
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0 * S, y0 * S], [x1 * S, y0 * S], [x1 * S, y1 * S], [x0 * S, y1 * S]], color, shade * front);
    this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[x1 * S, y0 * S], [x0 * S, y0 * S], [x0 * S, y1 * S], [x1 * S, y1 * S]], color, shade * 0.6);
    this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[z1 * S, y0 * S], [z0 * S, y0 * S], [z0 * S, y1 * S], [z1 * S, y1 * S]], color, shade * 0.78);
    this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[z0 * S, y0 * S], [z1 * S, y0 * S], [z1 * S, y1 * S], [z0 * S, y1 * S]], color, shade * 0.78);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Stone in courses, pale so the faces' own colours show through it: `even` for the wall's dressed blocks, else patched and broken. */
function courses(even: boolean) {
  return canvas(256, 256, (g) => {
    g.fillStyle = "#e8e6e2";
    g.fillRect(0, 0, 256, 256);
    const rows = even ? 4 : 8, rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const n = even ? 2 : 3 + Math.floor(hash(r, 1, 9) * 3), off = (r % 2) * (256 / n / 2) + (even ? 0 : hash(r, 2, 9) * 30);
      for (let k = 0; k < n; k++) {
        const x = off + (k * 256) / n, v = even ? 222 + hash(r, k, 10) * 24 : 150 + hash(r, k, 10) * 95;
        g.fillStyle = `rgb(${v},${v - (even ? 2 : 8)},${v - (even ? 6 : 18)})`;
        for (const xx of [x, x - 256]) g.fillRect(xx + 1, r * rh + 1, 256 / n - 2, rh - 2);
      }
    }
    // Soot and damp, more of it on the city's own stone.
    for (let i = 0; i < (even ? 30 : 160); i++) {
      const x = hash(i, 1, 11) * 256, y = hash(i, 2, 11) * 256, rad = 6 + hash(i, 3, 11) * (even ? 20 : 34);
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, even ? "rgba(90,90,96,0.16)" : "rgba(30,26,24,0.4)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

/** The ground, one picture for the whole board: cobbled streets, trodden alleys, nothing under the blocks. */
function groundTex(low: boolean) {
  const G = CITY_LOOK.ground, px = low ? 8 : G.px;
  return canvas(W * px, H * px, (g) => {
    g.fillStyle = G.under;
    g.fillRect(0, 0, W * px, H * px);
    for (let y = CITY.y0; y <= CITY.y1; y++)
      for (let x = CITY.x0; x <= CITY.x1; x++) {
        const ch = cityChar(x, y), X = (x - CITY.x0) * px, Y = (y - CITY.y0) * px;
        const street = ch === "." || ch === "P" || ch === "L" || ch === "B", alley = ch === ":" || ch === "w" || ch === "@" || ch === "~";
        if (ch === "#" || ch === "G") {
          g.fillStyle = G.beyond;
          g.fillRect(X, Y, px, px);
          g.fillStyle = "rgba(0,0,0,0.3)";
          g.fillRect(X, Y, px, 1), g.fillRect(X, Y, 1, px);
          continue;
        }
        if (!street && !alley) continue;
        g.fillStyle = street ? G.street : G.alley;
        g.fillRect(X, Y, px, px);
        if (street) {
          // Cobbles: three rows of stones to a tile, each its own grey.
          const n = 3, s = px / n;
          for (let r = 0; r < n; r++)
            for (let k = 0; k < n; k++) {
              const v = 96 + hash(x * 3 + k, y * 3 + r, 12) * 62, o = (r % 2) * s * 0.5;
              g.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
              g.fillRect(X + ((k * s + o) % px) + 0.5, Y + r * s + 0.5, s - 1, s - 1);
            }
        } else
          for (let k = 0; k < 5; k++) {
            const v = 40 + hash(x * 5 + k, y, 13) * 60;
            g.fillStyle = `rgba(${v + 10},${v},${v - 8},0.5)`;
            g.fillRect(X + hash(x, y, 14 + k) * (px - 2), Y + hash(y, x, 20 + k) * (px - 2), 2, 2);
          }
      }
  }, false);
}

let glowMap: THREE.Texture | null = null;
function glowTex() {
  return (glowMap ??= canvas(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }, false));
}
function glow(color: string, size: number, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size);
  return s;
}

/** Where the cart is at a tick: its place (board tiles), its heading, and how far along its line. */
interface CartAt {
  x: number;
  y: number;
  dir: number;
  at: number;
}
interface Lamp {
  key: string;
  head: THREE.MeshStandardMaterial;
  glow: THREE.Sprite;
  size: number;
}

/**
 * The city on the board: built once for the shrine, then stepped with the run's view (which lamps are lit, the gate, the
 * cart). `tweak` is given every material that stands above the ground (the seam's duskify).
 */
export class CityFx {
  readonly all = new THREE.Group();
  private lamps: Lamp[] = [];
  /** The washes of light on the ground, one for each of the dark's pools. */
  private washes: THREE.Mesh[] = [];
  private gateLamps: Lamp[] = [];
  private leaves: THREE.Group[] = [];
  private inside: THREE.MeshBasicMaterial;
  private cart: { root: THREE.Group; crates: THREE.Mesh[]; wheels: THREE.Mesh[]; from: CartAt; to: CartAt; seen: number } | null = null;
  private bars: { run: number; group: THREE.Group } | null = null;
  /** Run 9's own things (city9-dress.ts): the beam, the brazier's fire, the water, the bell. */
  private run9: City9Fx | null = null;
  private wood: THREE.MeshStandardMaterial;
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];

  constructor(private tweak: (m: THREE.Material) => void, low = false) {
    const L = CITY_LOOK, hs = heights(), hAt = (x: number, y: number) => (x < CITY.x0 || x > CITY.x1 || y < CITY.y0 || y > CITY.y1 ? 0 : hs[(y - CITY.y0) * W + x - CITY.x0]!);
    const mat = <T extends THREE.Material>(m: T, dusk = true) => (this.mats.push(m), dusk && tweak(m), m);
    const tex = <T extends THREE.Texture>(t: T) => (this.texs.push(t), t);

    // The ground: the board's own picture, and dark land out past it on every side (no sea of cloud under a city).
    const G = L.ground, groundMap = cityGroundTex(W, H, low ? 12 : 30, (x, y) => cityChar(x + CITY.x0, y + CITY.y0), { street: G.street, alley: G.alley, under: G.under, beyond: G.beyond });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), mat(new THREE.MeshStandardMaterial({ map: tex(groundMap), roughness: 0.95 }), false));
    (ground.material as THREE.MeshStandardMaterial).color.setScalar(L.lift.ground);
    ground.position.y = 0.012;
    const far = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), mat(new THREE.MeshBasicMaterial({ color: L.ground.far }), false));
    far.position.y = -0.03;
    this.all.add(ground, far);
    // The wrecks of island still floating low over the city, the houses built under them (city-wrecks.ts).
    this.all.add(wreckMeshes(cityWrecks(capOf), wx, wz, (m) => mat(m, false), low));

    // The blocks and the wall: one face for each side that stands above its neighbour.
    // the blocks by the front they are built of, their roofs on their own (city-look.ts), and the wall
    const fronts = [new Quads(), new Quads(), new Quads(), new Quads()], roofs = new Quads(), wall = new Quads();
    for (let y = CITY.y0; y <= CITY.y1; y++)
      for (let x = CITY.x0; x <= CITY.x1; x++) {
        const h = hAt(x, y);
        if (h <= 0) continue;
        const ch = cityChar(x, y), isWall = ch === "W" || ch === "K", q = isWall ? wall : fronts[frontOf(x, y)]!, S = 0.5;
        const x0 = wx(x) - 0.5, x1 = x0 + 1, z0 = wz(y) - 0.5, z1 = z0 + 1;
        const tone = isWall ? 0.94 + 0.06 * hash(x, y, 6) : 0.72 + 0.4 * hash(Math.floor(x / 2), Math.floor(y / 2), 6);
        // a roof (above a man's height) is its own: patched timber, cloth and rock, not lit by the street's pools; a low
        // broken wall's top stays with its stone
        const roofed = !isWall && h >= 2.2, R = 0.25;
        if (roofed) roofs.quad([[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], [[x0 * R, z1 * R], [x1 * R, z1 * R], [x1 * R, z0 * R], [x0 * R, z0 * R]], "#ffffff", 0.75 + 0.5 * hash(x, y, 40));
        else q.quad([[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], [[x0 * S, z1 * S], [x1 * S, z1 * S], [x1 * S, z0 * S], [x0 * S, z0 * S]], isWall ? L.wall.top : L.block.roof, tone);
        const side = (nx: number, ny: number, p: [number, number, number, number], along: (v: number) => number, shade: number) => {
          const n = Math.min(h, hAt(nx, ny));
          if (n >= h - 0.01) return;
          const [ax, az, cx, cz] = p;
          q.quad([[ax, n, az], [cx, n, cz], [cx, h, cz], [ax, h, az]], [[along(0) * S, n * S], [along(1) * S, n * S], [along(1) * S, h * S], [along(0) * S, h * S]], isWall ? L.wall.color : L.block.color, tone * shade);
        };
        // The fronts that face the eye (south) are painted brightest: the night's light is all from above, and a front would be black.
        const F = L.lift.front;
        side(x, y + 1, [x0, z1, x1, z1], (v) => x0 + v, F);
        side(x, y - 1, [x1, z0, x0, z0], (v) => x1 - v, 0.7);
        side(x + 1, y, [x1, z1, x1, z0], (v) => z1 - v, F * 0.75);
        side(x - 1, y, [x0, z0, x0, z1], (v) => z0 + v, F * 0.75);
        // The wall's top: a merlon on every other tile of its south edge.
        if (isWall && cityChar(x, y + 1) !== "W" && cityChar(x, y + 1) !== "K" && (x & 1) === 0) wall.box(x0 + 0.1, h, z1 - 0.45, x1 - 0.1, h + L.wall.merlon, z1, L.wall.color, 1, L.lift.front);
      }
    // Over the gate's way the wall goes on: its lintel.
    const [gx0, gy0, gx1, gy1] = CITY_PLACE.run7.gate;
    wall.box(wx(gx0) - 0.5, L.gate.h, wz(gy0) - 0.5, wx(gx1) + 0.5, L.wall.h, wz(gy1) + 0.5, L.wall.color, 0.97, L.lift.front);
    for (let x = gx0; x <= gx1; x += 2) wall.box(wx(x) - 0.4, L.wall.h, wz(gy1) + 0.05, wx(x) + 0.4, L.wall.h + L.wall.merlon, wz(gy1) + 0.5, L.wall.color, 1, L.lift.front);
    const stone = mat(new THREE.MeshStandardMaterial({ map: tex(courses(false)), vertexColors: true, roughness: 0.95 }));
    // the fronts: each kind its own picture, a storey to it, with the same lift as the stone; dark above a lamp's height
    const frontMats = fronts.map((_, k) => {
      const m = new THREE.MeshStandardMaterial({ map: tex(frontTex(k)), vertexColors: true, roughness: 0.95 });
      m.color.setScalar(L.lift.stone * (k === 2 ? 1.25 : k === 3 ? 0.95 : 1));
      mat(m);
      heightDark(m, 2.9, 0.55);
      windowGlow(m, tex(frontGlowTex(k)));
      return m;
    });
    const roofMat = new THREE.MeshStandardMaterial({ map: tex(roofTex()), vertexColors: true, roughness: 1 });
    roofMat.color.setScalar(L.lift.stone);
    mat(roofMat);
    heightDark(roofMat, 0, 0.7, 0.1);
    const dressed = mat(new THREE.MeshStandardMaterial({ map: tex(courses(true)), vertexColors: true, roughness: 0.8 }));
    stone.color.setScalar(L.lift.stone);
    dressed.color.setScalar(L.lift.wall);
    fronts.forEach((q, k) => this.all.add(new THREE.Mesh(q.geometry(), frontMats[k])));
    this.all.add(new THREE.Mesh(roofs.geometry(), roofMat), new THREE.Mesh(wall.geometry(), dressed));
    // Each pool's wash on the ground, laid over the dark: as many as the dark has pools.
    const washGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(washGeo, mat(new THREE.MeshBasicMaterial({ map: glowTex(), color: L.wash.color, transparent: true, opacity: L.wash.opacity, depthWrite: false, blending: THREE.AdditiveBlending }), false));
      m.position.y = 0.16;
      m.renderOrder = 3;
      m.visible = false;
      this.washes.push(m);
      this.all.add(m);
    }

    this.wood = mat(new THREE.MeshStandardMaterial({ color: L.gate.wood, roughness: 0.9 }));
    const iron = mat(new THREE.MeshStandardMaterial({ color: L.gate.iron, roughness: 0.6, metalness: 0.4 }));

    // The small gate: two leaves hung at the way's sides, shut all night; light inside, seen only through the crack.
    const gz = wz(gy1) + 0.42, gw = (gx1 - gx0 + 1) / 2;
    this.inside = mat(new THREE.MeshBasicMaterial({ color: L.gate.inside, fog: false }), false);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(gw * 2, L.gate.h), this.inside);
    back.position.set((wx(gx0) + wx(gx1)) / 2, L.gate.h / 2, wz(gy0) - 0.3);
    this.all.add(back);
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(s < 0 ? wx(gx0) - 0.5 : wx(gx1) + 0.5, 0, gz);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(gw - 0.02, L.gate.h - 0.05, 0.14), this.wood);
      leaf.position.set((-s * gw) / 2, L.gate.h / 2, 0);
      hinge.add(leaf);
      for (const yy of [0.5, 1.6, 2.7]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(gw - 0.1, 0.12, 0.18), iron);
        band.position.set((-s * gw) / 2, yy, 0);
        hinge.add(band);
      }
      this.leaves.push(hinge);
      this.all.add(hinge);
    }

    // Lamp posts (the wall lane's and the lamp line's), the gate's two plain lamps on the wall, doors, and the rest.
    const post = mat(new THREE.MeshStandardMaterial({ color: L.lamp.post, roughness: 0.8 }));
    const doorMat = mat(new THREE.MeshStandardMaterial({ color: L.door.wood, roughness: 0.9 }));
    const crate = mat(new THREE.MeshStandardMaterial({ color: L.cart.crate, roughness: 0.9 }));
    const head = () => mat(new THREE.MeshStandardMaterial({ color: "#3a332a", emissive: L.lamp.color, emissiveIntensity: 0, roughness: 0.6 }), false);
    for (let y = CITY.y0; y <= CITY.y1; y++)
      for (let x = CITY.x0; x <= CITY.x1; x++) {
        const ch = cityChar(x, y), X = wx(x), Z = wz(y);
        if (ch === "P" || ch === "L") {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, L.lamp.h, 6), post);
          p.position.set(X, L.lamp.h / 2, Z);
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 8), post);
          foot.position.set(X, 0.15, Z);
          const m = head(), box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.3), m);
          box.position.set(X, L.lamp.h + 0.18, Z);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 4).rotateY(Math.PI / 4), post);
          cap.position.set(X, L.lamp.h + 0.46, Z);
          const g = glow(L.lamp.color, L.lamp.glow, 0);
          g.position.set(X, L.lamp.h + 0.18, Z);
          this.all.add(p, foot, box, cap, g);
          this.lamps.push({ key: `${x - CITY.x0},${y - CITY.y0}`, head: m, glow: g, size: L.lamp.glow });
        } else if (ch === "K") {
          const m = head(), box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.3), m);
          box.position.set(X, L.gateLamp.h, Z + 0.72);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.3), iron);
          arm.position.set(X, L.gateLamp.h + 0.24, Z + 0.62);
          const g = glow(L.lamp.color, L.gateLamp.glow, 0);
          g.position.set(X, L.gateLamp.h, Z + 0.8);
          this.all.add(box, arm, g);
          this.gateLamps.push({ key: "", head: m, glow: g, size: L.gateLamp.glow });
        } else if (ch === "d" || ch === "n") {
          // A door on the side its keeper stands at; Zohra's shutter, a board over a window, the same way.
          const to = ([[0, 1], [1, 0], [-1, 0], [0, -1]] as const).find(([dx, dy]) => walkable(cityChar(x + dx, y + dy)));
          if (!to) continue;
          const win = ch === "n", m = head(), hh = win ? 0.7 : L.door.h;
          const lit = new THREE.Mesh(new THREE.BoxGeometry(to[0] ? 0.06 : 0.7, hh, to[0] ? 0.7 : 0.06), m);
          lit.position.set(X + to[0] * 0.5, win ? 1.2 : hh / 2, Z + to[1] * 0.5);
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(to[0] ? 0.1 : 0.62, hh - 0.08, to[0] ? 0.62 : 0.1), doorMat);
          leaf.position.set(X + to[0] * 0.52, win ? 1.2 : hh / 2 - 0.04, Z + to[1] * 0.52);
          const g = glow(L.door.lit, 1.8, 0);
          g.position.set(X + to[0] * 0.7, 1.3, Z + to[1] * 0.7);
          this.all.add(lit, leaf, g);
          // Lit (a pool the run puts on this door): the leaf stands open, and the doorway shows its light.
          this.lamps.push({ key: `${x - CITY.x0},${y - CITY.y0}`, head: m, glow: g, size: 1.8 });
          m.userData.leaf = leaf;
        } else if (ch === "@") {
          // A low barricade of crates: nobody walks past it; a light, sight and reach do.
          for (const [ox, oz, s, hy] of [[-0.2, 0.1, 0.5, 0.25], [0.24, -0.12, 0.44, 0.22], [0.02, 0.02, 0.4, 0.68]] as const) {
            const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crate);
            c.position.set(X + ox, hy, Z + oz);
            c.rotation.y = hash(x, y, 30 + s) * 1.2;
            this.all.add(c);
          }
        } else if (ch === "T") {
          const roof = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 4).rotateY(Math.PI / 4), stone);
          roof.position.set(X, hAt(x, y) + 0.7, Z);
          this.all.add(roof);
        }
      }
    // The warehouse brazier (run 9): a wide cold bowl of stone on its three tiles square.
    {
      const [bxc, byc] = CITY_PLACE.run9.brazier;
      const ash = mat(new THREE.MeshStandardMaterial({ color: "#6a625a", roughness: 1 }));
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.05, 0.55, 20), dressed), dark = new THREE.Mesh(new THREE.CircleGeometry(1.05, 20).rotateX(-Math.PI / 2), ash);
      bowl.position.set(wx(bxc), 0.28, wz(byc));
      dark.position.set(wx(bxc), 0.56, wz(byc));
      this.all.add(bowl, dark);
    }

    // The lift's lit column beyond the gate, and the two beacons far outside the city: bright, steady, never in the dark.
    {
      const C = L.column, [cx, cy] = CITY_PLACE.liftColumn;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(C.r, C.r, C.h, 12, 1, true), mat(new THREE.MeshBasicMaterial({ color: C.color, fog: false }), false));
      col.position.set(wx(cx), C.h / 2, wz(cy));
      this.all.add(col);
      for (const yy of [3, 9, 17]) {
        const g = glow(C.color, C.glow, 0.5);
        g.position.set(wx(cx), yy, wz(cy));
        this.all.add(g);
      }
      for (const [x, y] of CITY_PLACE.beacons) {
        const b = glow(L.beacon.color, L.beacon.size, 1);
        b.position.set(wx(x), L.beacon.h, wz(y));
        this.all.add(b);
      }
    }
  }

  /** The cart: a flat bed on two wheels, shafts to the porter ahead, the Fixer's crates on it. */
  private makeCart() {
    const C = CITY_LOOK.cart, root = new THREE.Group(), wood = this.wood;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(C.w, 0.1, C.l), wood);
    bed.position.y = C.h;
    root.add(bed);
    const wheels: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(C.wheel, C.wheel, 0.07, 14).rotateZ(Math.PI / 2), wood);
      w.position.set((s * (C.w + 0.08)) / 2, C.wheel, 0.1);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, C.l), wood);
      rail.position.set((s * (C.w - 0.05)) / 2, C.h + 0.12, 0);
      // The shafts run forward (the cart heads along -z here) to the porter's hands.
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.0), wood);
      shaft.position.set((s * (C.w - 0.1)) / 2, C.h + 0.12, -C.l / 2 - 0.45);
      shaft.rotation.x = -0.25;
      root.add(w, rail, shaft);
      wheels.push(w);
    }
    const crateMat = new THREE.MeshStandardMaterial({ color: C.crate, roughness: 0.9 });
    this.mats.push(crateMat);
    this.tweak(crateMat);
    const crates: THREE.Mesh[] = [];
    for (let i = 0; i < C.crates; i++) {
      const s = 0.46 - i * 0.04, c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
      this.all.add(c);
      crates.push(c);
    }
    this.all.add(root);
    const none: CartAt = { x: 0, y: 0, dir: 0, at: 0 };
    return { root, crates, wheels, from: none, to: none, seen: -1 };
  }

  /** What a run shuts (CITY_PLACE.closed): a board fence across each way, where the tile is open ground on the map. */
  private makeBars(run: CityRun) {
    const B = CITY_LOOK.bar, group = new THREE.Group(), shut = CITY_PLACE.closed[run], has = (x: number, y: number) => shut.some(([a, b]) => a === x && b === y);
    for (const [x, y] of shut) {
      if (!walkable(cityChar(x, y))) continue;
      const ns = has(x, y - 1) || has(x, y + 1);
      const board = new THREE.Mesh(new THREE.BoxGeometry(ns ? 0.16 : 1, B.h, ns ? 1 : 0.16), this.wood);
      board.position.set(wx(x), B.h / 2, wz(y));
      const rail = new THREE.Mesh(new THREE.BoxGeometry(ns ? 0.26 : 1, 0.1, ns ? 1 : 0.26), this.wood);
      rail.position.set(wx(x), B.h, wz(y));
      group.add(board, rail);
    }
    this.all.add(group);
    return { run, group };
  }

  /**
   * The third night's ball and its game (server/street-lamp.ts; the look is CITY_LOOK.ball): a small leather ball at
   * someone's feet or in the air between the two; and while monkey in the middle is played, his row's squares marked on
   * the ground, an arrow lying on the ground in front of whoever kicks next, drawn the way the kicker sees it (straight ahead, or
   * hooked to their own left or right), and the square the ball crossed on, lit. `s`: the street's view, in board tiles.
   */
  private ball: { ball: THREE.Mesh; row: THREE.Mesh[]; arrow: THREE.Mesh; arrows: Record<string, THREE.Texture> } | null = null;
  stepBall(s: { ball?: { at?: { x: number; y: number }; toward?: number; from?: { x: number; y: number }; to?: { x: number; y: number }; via?: { x: number; y: number }; t0?: number; t1?: number; stop?: true }; game?: { x0: number; y: number; cols: number; kicker: number; kick: "straight" | "late" | "early"; side?: "left" | "right"; south: boolean; soon?: number; cross?: number[]; want?: number }; people: { id: number; x: number; y: number }[] } | null, tick: number, time: number, at: (id: number) => { x: number; z: number } | null) {
    if (!s?.ball) {
      if (this.ball) (this.ball.ball.visible = this.ball.arrow.visible = false), this.ball.row.forEach((m) => (m.visible = false));
      return;
    }
    const B = CITY_LOOK.ball, bx = (x: number) => x + 0.5 - W / 2, bz = (y: number) => y + 0.5 - H / 2;
    if (!this.ball) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(B.r, 12, 8), new THREE.MeshStandardMaterial({ color: B.color, roughness: 0.9 }));
      const arrows: Record<string, THREE.Texture> = {};
      for (const kind of ["straight", "late", "early"] as const) {
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const g = c.getContext("2d")!;
        g.strokeStyle = g.fillStyle = "#fff";
        g.lineWidth = 16;
        g.lineCap = g.lineJoin = "round";
        g.beginPath();
        // Up the picture is the way the kicker faces.
        // Ladi's sketch (9 Dec), drawn bending to the right: "late" goes up and hooks over at its head; "early" comes in from the side at its foot and then goes straight up.
        if (kind === "straight") g.moveTo(64, 112), g.lineTo(64, 40);
        else if (kind === "late") g.moveTo(36, 114), g.bezierCurveTo(36, 44, 44, 34, 86, 34);
        else g.moveTo(14, 104), g.bezierCurveTo(70, 104, 82, 96, 82, 42);
        g.stroke();
        g.beginPath();
        if (kind === "straight") g.moveTo(64, 10), g.lineTo(38, 46), g.lineTo(90, 46);
        else if (kind === "late") g.moveTo(120, 34), g.lineTo(84, 8), g.lineTo(84, 60);
        else g.moveTo(82, 10), g.lineTo(56, 46), g.lineTo(108, 46);
        g.fill();
        arrows[kind] = new THREE.CanvasTexture(c);
      }
      const arrow = new THREE.Mesh(new THREE.PlaneGeometry(B.arrow, B.arrow).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: arrows.straight!, color: B.arrowColor, transparent: true, depthWrite: false, depthTest: false }));
      this.all.add(ball, arrow);
      this.mats.push(ball.material as THREE.Material, arrow.material as THREE.Material);
      this.ball = { ball, row: [], arrow, arrows };
      // The cast thread's ball (models/wreck.pack.json "street-ball": diameter 1, its middle at its origin) takes the plain sphere's place once it is in.
      fetch("models/wreck.pack.json")
        .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))))
        .then((p) => (p["street-ball"] ? parsePacked(p["street-ball"]) : Promise.reject(new Error("no ball"))))
        .then((gl) => {
          const m = gl.scene;
          m.scale.setScalar(B.r * 2);
          // Lit a little by its own paint, as the yard's models are: the lane is dark and it was lost in it (Ladi, 9 Dec: "It still looks like a code generated ball").
          m.traverse((o) => {
            const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (mat?.color) (mat.emissive = mat.color.clone()), (mat.emissiveIntensity = B.glow), this.mats.push(mat);
          });
          ball.add(m);
          (ball.material as THREE.Material).visible = false;
        })
        .catch(() => {
          /* the plain sphere stays */
        });
    }
    const K = this.ball, b = s.ball;
    K.ball.visible = true;
    if (b.from && b.to && b.t0 !== undefined && b.t1 !== undefined) {
      const u = Math.max(0, Math.min(1, (tick - b.t0) / Math.max(1, b.t1 - b.t0)));
      let x: number, y: number;
      if (b.via) {
        // By way of his row, in the curve's own shape (Ladi: "The ball travels in the shape of the curve"): steadily down the lane, and across it
        // slowly then fast or fast then slow, by how far across it is at his row (a third, a half or two thirds). Caught, it stops with him there.
        const d = b.to.x - b.from.x, f = d ? Math.max(0.2, Math.min(0.8, (b.via.x - b.from.x) / d)) : 0.5, p = Math.log(f) / Math.log(0.5);
        const v = b.stop ? Math.min(0.5, u) : u, fix = b.via.x - (b.from.x + d * f);
        x = b.from.x + d * Math.pow(v, p) + fix * (1 - Math.abs(2 * v - 1));
        y = b.from.y + (b.to.y - b.from.y) * v;
      } else (x = b.from.x + (b.to.x - b.from.x) * u), (y = b.from.y + (b.to.y - b.from.y) * u);
      K.ball.position.set(bx(x), B.r + B.hop * Math.sin(Math.PI * u), bz(y));
      K.ball.rotation.x = time * 9;
    } else if (b.at) {
      // At someone's feet: a little toward the other one along the lane (their own drawn place, so it glides with them); in the dark, just in front of Fen.
      const who = s.people.find((q) => q.x === b.at!.x && q.y === b.at!.y), w = who ? at(who.id) : null, to = b.toward ?? 0;
      K.ball.position.set((w ? w.x : bx(b.at.x)) + B.side, B.r, (w ? w.z : bz(b.at.y)) + (to || 1) * B.feet);
    }
    const G = s.game;
    while (G && K.row.length < G.cols) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: B.square, transparent: true, opacity: B.squareA, depthWrite: false }));
      this.all.add(m);
      this.mats.push(m.material as THREE.Material);
      K.row.push(m);
    }
    K.row.forEach((m, i) => {
      m.visible = !!G && i < G.cols;
      if (!G || i >= G.cols) return;
      m.position.set(bx(G.x0 + i), 0.04, bz(G.y));
      const hit = G.cross?.includes(i);
      (m.material as THREE.MeshBasicMaterial).color.set(hit ? B.cross : B.square);
      // The square he was sent to is lit until he stands on it, so a tap is seen to have landed.
      (m.material as THREE.MeshBasicMaterial).opacity = hit ? B.crossA : G.want === i ? B.wantA : B.squareA;
    });
    const kicker = G ? s.people.find((q) => q.id === G.kicker) : undefined;
    K.arrow.visible = !!G && !!kicker && !G.cross;
    if (G && kicker && !G.cross) {
      const w = at(kicker.id), mat = K.arrow.material as THREE.MeshBasicMaterial, tex = K.arrows[G.kick]!;
      if (mat.map !== tex) (mat.map = tex), (mat.needsUpdate = true);
      // Hooked to the kicker's left: the right-hand picture, mirrored. The picture's top is turned the way the kicker faces, south or north along the lane.
      K.arrow.scale.set(G.side === "left" ? -1 : 1, 1, 1);
      K.arrow.rotation.y = G.south ? Math.PI : 0;
      // On the ground in front of the kicker, down the lane: nobody stands between them and his row.
      K.arrow.position.set(w ? w.x : bx(kicker.x), 0.06, (w ? w.z : bz(kicker.y)) + (G.south ? 1 : -1) * B.arrowAhead);
      // The kick is near: the arrow beats.
      mat.opacity = G.soon ? 0.6 + 0.4 * Math.sin(time * 14) : 0.9;
    }
  }

  /**
   * The Fixer's street (Ladi, 5 Dec: "Where is the fixer's door? I don't see any affordance signaling where his door is? It just feels
   * like I left the hub and got teleported to the middle of the street"): the door behind the tile he comes out on stands open and
   * lit, warm light falls from it onto the street, and a ring on the ground in front of it marks the way back in, as the hub's street
   * door is marked. `stand`: that tile, in board tiles; null puts it all away. Called after `step`, which would shut an unlit door.
   */
  private doorMark: { ring: THREE.Mesh; light: THREE.PointLight } | null = null;
  markDoor(stand: { x: number; y: number } | null, time: number) {
    if (!stand) {
      if (this.doorMark) this.doorMark.ring.visible = this.doorMark.light.visible = false;
      return;
    }
    const D = CITY_LOOK.streetDoor;
    if (!this.doorMark) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(D.r * 0.8, D.r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: D.ring, transparent: true, opacity: 0.8, depthWrite: false }));
      const light = new THREE.PointLight(CITY_LOOK.door.lit, D.power, D.reach, 1.6);
      this.all.add(ring, light);
      this.mats.push(ring.material as THREE.Material);
      this.doorMark = { ring, light };
    }
    const { ring, light } = this.doorMark, x = stand.x + CITY.x0, y = stand.y + CITY.y0;
    ring.visible = light.visible = true;
    ring.position.set(wx(x), 0.05, wz(y));
    ring.scale.setScalar(1 + 0.08 * Math.sin(time * D.pulse));
    light.position.set(wx(x), 1.4, wz(y) - 0.2);
    // the door itself: whichever door stands beside that tile
    for (const l of this.lamps) {
      const leaf = l.head.userData.leaf as THREE.Mesh | undefined;
      if (!leaf) continue;
      const [kx, ky] = l.key.split(",").map(Number) as [number, number];
      if (Math.abs(kx - stand.x) + Math.abs(ky - stand.y) !== 1) continue;
      l.head.emissiveIntensity = 1.6;
      l.glow.material.opacity = 0.7;
      leaf.visible = false;
    }
  }

  /** Each frame, from the run's view: `t` is how far through the tick the picture is (0 to 1); `pools` are the dark's (StoryView.dusk). */
  step(o: { city: CityView; pools: readonly { x: number; y: number; r: number }[]; rook: { x: number; z: number } | null; t: number; tick: number; time: number }) {
    const { city: c } = o, L = CITY_LOOK, k = Math.max(0, Math.min(1, o.t));
    WINDOW_TIME.value = o.time;
    if (!this.bars || this.bars.run !== c.run) {
      if (this.bars) this.all.remove(this.bars.group);
      this.bars = this.makeBars(c.run);
    }
    if (c.lantern || this.run9) (this.run9 ??= new City9Fx(this.all, this.tweak)).step(o);
    // Lamps and lit doors: the ones the run has a pool on.
    const lit = new Set([...(c.lamps ?? []), ...(c.doors ?? [])].filter((l) => l.r > 0).map((l) => `${Math.round(l.x)},${Math.round(l.y)}`));
    for (const l of this.lamps) {
      const on = lit.has(l.key) ? 1 : 0;
      l.head.emissiveIntensity = on * 1.6;
      l.glow.material.opacity = on * 0.7;
      const leaf = l.head.userData.leaf as THREE.Mesh | undefined;
      if (leaf) leaf.visible = !on;
    }
    let wn = 0;
    for (const p of o.pools) {
      const w = this.washes[wn];
      // Every pool but his own (the one of the shard's size, on him).
      const his = !!o.rook && c.shard.shown && p.r === c.pool && Math.abs(bx(p.x) - o.rook.x) < 1.2 && Math.abs(bz(p.y) - o.rook.z) < 1.2;
      if (!w || p.r <= 0.2 || his) continue;
      w.visible = true;
      w.position.set(bx(p.x), 0.16, bz(p.y));
      w.scale.set(p.r * 2.2, 1, p.r * 2.2);
      wn++;
    }
    for (; wn < this.washes.length; wn++) this.washes[wn]!.visible = false;
    // The gate's two lamps go down with the glass, and are out once it has shut on him.
    const gl = c.gate?.lamps ?? 0;
    for (const l of this.gateLamps) {
      l.head.emissiveIntensity = 1.6 * gl;
      l.glow.material.opacity = 0.7 * Math.min(1, gl * 1.4);
      l.glow.scale.setScalar(l.size * (0.45 + 0.55 * gl));
    }
    const open = c.gate?.open ?? 0;
    this.leaves.forEach((h, i) => (h.rotation.y = (i ? -1 : 1) * open * L.gate.crack));
    this.inside.color.set(L.gate.inside).multiplyScalar(open > 0 ? 1 : 0);

    const v = c.cart;
    if (!v) {
      if (this.cart) (this.cart.root.visible = false), this.cart.crates.forEach((m) => (m.visible = false));
      return;
    }
    const cart = (this.cart ??= this.makeCart());
    if (o.tick !== cart.seen) {
      const now: CartAt = { x: v.x, y: v.y, dir: v.dir, at: v.at };
      // A new round puts it back at the start: no glide across the city.
      cart.from = cart.seen < 0 || Math.hypot(v.x - cart.to.x, v.y - cart.to.y) > 3 ? now : cart.to;
      cart.to = now;
      cart.seen = o.tick;
    }
    let dd = cart.to.dir - cart.from.dir;
    while (dd > Math.PI) dd -= 2 * Math.PI;
    while (dd < -Math.PI) dd += 2 * Math.PI;
    const x = bx(cart.from.x + (cart.to.x - cart.from.x) * k), z = bz(cart.from.y + (cart.to.y - cart.from.y) * k), dir = cart.from.dir + dd * k;
    cart.root.visible = true;
    cart.root.position.set(x, 0, z);
    // Its front is -z here; its heading is atan2(dy, dx) on the board (x east, y south).
    cart.root.rotation.y = -dir - Math.PI / 2;
    for (const w of cart.wheels) w.rotation.x = -(cart.from.at + (cart.to.at - cart.from.at) * k) / L.cart.wheel;
    // The crates: on the cart; at the end they go in through the gate one at a time.
    const n = cart.crates.length, gone = (1 - v.crates) * n, [gx0, , gx1, gy1] = CITY_PLACE.run7.gate;
    const door = { x: (wx(gx0) + wx(gx1)) / 2, z: wz(gy1) + 0.1 };
    cart.crates.forEach((m, i) => {
      // The top one first.
      const u = gone - (n - 1 - i), s = (m.geometry as THREE.BoxGeometry).parameters.width;
      // Stacked two and one, a little askew.
      const lx = i === 2 ? 0 : (i ? 1 : -1) * 0.02, lz = i === 2 ? 0 : (i ? 1 : -1) * 0.27, ly = L.cart.h + 0.05 + s / 2 + (i === 2 ? 0.44 : 0);
      const cs = Math.cos(cart.root.rotation.y), sn = Math.sin(cart.root.rotation.y);
      const hx = x + lx * cs + lz * sn, hz = z - lx * sn + lz * cs;
      m.visible = u < 1;
      m.rotation.y = cart.root.rotation.y + (i - 1) * 0.12;
      if (u <= 0) return void m.position.set(hx, ly, hz);
      m.position.set(hx + (door.x - hx) * u, ly + (0.9 - ly) * u + Math.sin(Math.PI * u) * 0.25, hz + (door.z - hz) * u);
    });
  }

  dispose() {
    this.run9?.dispose();
    this.all.removeFromParent();
    this.all.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
  }
}
