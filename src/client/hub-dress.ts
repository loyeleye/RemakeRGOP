// Part 2's hub, the Fixer's place (server/hub.ts), on the maps thread's board (engine/hub.ts), dressed by the maps
// thread (5 Dec): a front room of old boards off his street door, his counter against the back wall under the high
// window with the lift's lit column in it, shelves either side, the stove in the north-west corner, the trestle table,
// the bench by the door and the stair up along the west wall (shut until the lounge is built). Behind the back door, a
// walled yard of trodden earth: run 7's cart, empty now, crates, the jobs board under its own little roof, the gate to
// the dark field (shut), two spare doors (shut) and the yard's lamp. Round it all, the wreck city's houses, kept low
// where they would stand between the camera and the board.
//
// Everything is placed from the board's own letters (HUB_ROWS), so a moved table or stair moves here with the rows.
// The street side is cut low, as a drawing cuts a wall, so the room shows. World units are tiles, the origin at the
// board's middle, x east and z south. The look's numbers are HUB_LOOK.

import * as THREE from "three";
import { HUB_ROWS } from "../engine/hub.js";
import type { StoryView } from "../engine/protocol.js";
import { frontTex, roofTex } from "./city-look.js";

type Hub = NonNullable<StoryView["hub"]>;

/** The look's numbers (the maps thread's). */
export const HUB_LOOK = {
  floor: "#8a6f52", yard: "#6a5c48", street: "#4f4a43", wall: "#b4aa9a", wallTop: "#5a534b", plaster: "#c9bba3",
  /** Wall heights: the street side is cut low; the wall between room and yard; the room's sides; the yard's. */
  h: { street: 0.45, mid: 2.4, side: 1.6, yard: 1.35 },
  wood: "#7a5a3c", dark: "#3f3125", iron: "#3a3734", cloth: "#8a7f68", paper: "#e8dfc8",
  /** The high back window: its glass, and the lift's column in it. */
  glass: "#1c2632", column: "#ffe9b0",
  stove: { lit: "#ff9a4a", cold: "#2a2420" },
  ring: { color: "#ffe2a0", r: 0.8, pulse: 0.2, sec: 1.6 },
  /** The room's own light (cold on the first night, the stove's and the wall lamps' after), and the yard lamp's. */
  light: { room: "#d8dce6", warm: "#ffcf98", cold: 0.75, lit: 1.25, lamp: "#ffcf8a" },
  /** The houses round it: how far out they go, and how high they may stand on each side. */
  city: { ring: 7, north: 5.5, side: 3.2, south: 0.7 },
};

const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Old boards, one tile to the picture, running east-west: each its own tone, worn paler down the middle, nail heads. */
function boardsTex() {
  return canvas(128, 128, (g) => {
    const n = 5, bh = 128 / n;
    for (let i = 0; i < n; i++) {
      const v = 150 + hash(i, 1, 70) * 60;
      g.fillStyle = `rgb(${v},${v * 0.8},${v * 0.6})`;
      g.fillRect(0, i * bh, 128, bh);
      for (let k = 0; k < 14; k++) {
        g.fillStyle = `rgba(60,40,25,${0.08 + hash(i, k, 71) * 0.12})`;
        g.fillRect(0, i * bh + hash(i, k, 72) * bh, 128, 1);
      }
      const wear = g.createLinearGradient(0, i * bh, 0, (i + 1) * bh);
      wear.addColorStop(0, "rgba(0,0,0,0.25)");
      wear.addColorStop(0.5, "rgba(255,240,220,0.08)");
      wear.addColorStop(1, "rgba(0,0,0,0.3)");
      g.fillStyle = wear;
      g.fillRect(0, i * bh, 128, bh);
      // the board's end, somewhere along it
      const e = hash(i, 3, 73) * 128;
      g.fillStyle = "rgba(30,20,12,0.7)";
      g.fillRect(e, i * bh, 2, bh);
      g.fillStyle = "rgba(20,15,10,0.6)";
      for (const x of [e + 5, e - 6]) g.fillRect((x + 128) % 128, i * bh + 4, 2, 2), g.fillRect((x + 128) % 128, i * bh + bh - 6, 2, 2);
      g.fillStyle = "rgba(20,14,8,0.9)";
      g.fillRect(0, i * bh, 128, 1.5);
    }
  });
}

/** Trodden earth for the yard: grey-brown, stones, ruts where the cart turns. */
function yardTex() {
  return canvas(256, 256, (g) => {
    g.fillStyle = "#8c7d66";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 220; i++) {
      const x = hash(i, 1, 80) * 256, y = hash(i, 2, 80) * 256, r = 8 + hash(i, 3, 80) * 30, d = hash(i, 4, 80) < 0.5;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, d ? "rgba(60,50,38,0.25)" : "rgba(180,165,140,0.18)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 160; i++) {
      const v = 90 + hash(i, 5, 81) * 80;
      g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.88})`;
      g.beginPath();
      g.ellipse(hash(i, 6, 81) * 256, hash(i, 7, 81) * 256, 1 + hash(i, 8, 81) * 3, 1 + hash(i, 9, 81) * 2, hash(i, 10, 81) * 3, 0, 7);
      g.fill();
    }
  });
}

/** Lime plaster over stone, patched and stained: the room's inside walls. */
function plasterTex() {
  return canvas(128, 128, (g) => {
    g.fillStyle = "#d8ccb4";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 60; i++) {
      const x = hash(i, 1, 90) * 128, y = hash(i, 2, 90) * 128, r = 6 + hash(i, 3, 90) * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, hash(i, 4, 90) < 0.3 ? "rgba(120,110,95,0.35)" : "rgba(170,155,130,0.25)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // where the plaster has come away: the stones under it
    for (let i = 0; i < 4; i++) {
      const x = hash(i, 5, 91) * 110, y = hash(i, 6, 91) * 110;
      g.fillStyle = "#8d8476";
      g.fillRect(x, y, 14 + hash(i, 7, 91) * 12, 8 + hash(i, 8, 91) * 8);
      g.strokeStyle = "rgba(50,45,40,0.6)";
      g.strokeRect(x + 2, y + 2, 8, 5);
    }
    // the damp line along its foot
    const foot = g.createLinearGradient(0, 100, 0, 128);
    foot.addColorStop(0, "rgba(80,70,60,0)");
    foot.addColorStop(1, "rgba(80,70,60,0.5)");
    g.fillStyle = foot;
    g.fillRect(0, 100, 128, 28);
  });
}

/** The jobs board's notices: a cork-brown board with papers pinned at odd angles. */
function noticesTex() {
  return canvas(128, 96, (g) => {
    g.fillStyle = "#5a4430";
    g.fillRect(0, 0, 128, 96);
    for (let i = 0; i < 9; i++) {
      const x = 8 + hash(i, 1, 95) * 100, y = 6 + hash(i, 2, 95) * 66, w = 18 + hash(i, 3, 95) * 14, h = 16 + hash(i, 4, 95) * 14;
      g.save();
      g.translate(x + w / 2, y + h / 2);
      g.rotate((hash(i, 5, 95) - 0.5) * 0.35);
      const v = 200 + hash(i, 6, 95) * 40;
      g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.82})`;
      g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle = "rgba(40,35,30,0.55)";
      for (let k = 0; k < 4; k++) g.fillRect(-w / 2 + 3, -h / 2 + 4 + k * 4, w * (0.5 + hash(i, k, 96) * 0.4), 1.2);
      g.fillStyle = "#8a2a1e";
      g.fillRect(-1.5, -h / 2 + 1, 3, 3);
      g.restore();
    }
  });
}

export class HubFx {
  readonly all = new THREE.Group();
  private ring: THREE.Mesh;
  private doorRing: THREE.Mesh;
  private flames: { m: THREE.Mesh; base: number }[] = [];

  constructor(visit: Hub["visit"]) {
    const L = HUB_LOOK, rows = HUB_ROWS, W = rows[0]!.length, H = rows.length, hw = W / 2, hh = H / 2;
    const lit = visit >= 2;
    const at = (x: number, y: number) => rows[y]?.[x] ?? " ";
    /** Where each letter is (board columns and rows). */
    const where = (c: string) => {
      const out: [number, number][] = [];
      rows.forEach((r, y) => [...r].forEach((ch, x) => ch === c && out.push([x, y])));
      return out;
    };
    const box = (c: string) => {
      const p = where(c);
      if (!p.length) return null;
      const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs) + 1, y0: Math.min(...ys), y1: Math.max(...ys) + 1 };
    };
    // the room's rows (between the wall with the back window and the street wall)
    const midRow = where("v")[0]?.[1] ?? 13, streetRow = where("E")[0]?.[1] ?? H - 2;

    const tex = (t: THREE.Texture, rx = 1, ry = 1) => (t.repeat.set(rx, ry), t);
    const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
    const M = {
      wall: std(L.wall, { map: tex(frontTex(1), 0.5, 0.5) }),
      plaster: std(L.plaster, { map: plasterTex() }),
      top: std(L.wallTop),
      wood: std(L.wood, { map: tex(frontTex(2), 0.5, 0.5) }),
      plain: std(L.wood),
      dark: std(L.dark),
      iron: std(L.iron, { roughness: 0.6, metalness: 0.4 }),
      cloth: std(L.cloth, { roughness: 1 }),
      paper: std(L.paper, { roughness: 1 }),
      glass: std(L.glass, { roughness: 0.2, metalness: 0.2 }),
      column: new THREE.MeshBasicMaterial({ color: L.column }),
      fire: new THREE.MeshBasicMaterial({ color: lit ? L.stove.lit : L.stove.cold }),
      notices: std("#ffffff", { map: noticesTex() }),
      rock: std("#8c8478", { map: tex(frontTex(0), 0.5, 0.5) }),
      roof: std("#9a9088", { map: tex(roofTex(), 0.25, 0.25) }),
      houses: [0, 1, 2, 3].map((k) => std("#a49a8e", { map: tex(frontTex(k), 1, 1) })),
    };
    const world = (x: number, y: number) => [x - hw, y - hh] as const;
    /** A box with its footprint from (x0, y0) to (x1, y1) in board units, from height `b` up to `t`. */
    const slab = (x0: number, y0: number, x1: number, y1: number, b: number, t: number, m: THREE.Material | THREE.Material[], rot = 0) => {
      const g = new THREE.BoxGeometry(x1 - x0, t - b, y1 - y0);
      const mesh = new THREE.Mesh(g, m);
      const [cx, cz] = world((x0 + x1) / 2, (y0 + y1) / 2);
      mesh.position.set(cx, (b + t) / 2, cz);
      mesh.rotation.y = rot;
      mesh.castShadow = mesh.receiveShadow = true;
      this.all.add(mesh);
      return mesh;
    };
    const plane = (x0: number, y0: number, x1: number, y1: number, m: THREE.Material, y = 0) => {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), m);
      g.rotation.x = -Math.PI / 2;
      const [cx, cz] = world((x0 + x1) / 2, (y0 + y1) / 2);
      g.position.set(cx, y, cz);
      g.receiveShadow = true;
      this.all.add(g);
      return g;
    };

    // --- The ground: his street, the yard's earth, the room's boards, the dark beyond.
    plane(-40, -40, W + 40, H + 40, std("#16151a", { roughness: 1 }), -0.03);
    plane(0, 1, W, midRow, std(L.yard, { map: tex(yardTex(), (W / 6) | 0, ((midRow - 1) / 6) | 0), roughness: 1 }));
    plane(0, midRow + 1, W, streetRow, std(L.floor, { map: tex(boardsTex(), W, streetRow - midRow - 1) }), 0.002);

    // --- The walls. Room side: plaster; outside and the yard: the city's reused masonry. Tops capped.
    const wallH = (y: number) => (y === streetRow ? L.h.street : y === midRow ? L.h.mid : y < midRow ? L.h.yard : L.h.side);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const c = at(x, y);
        if (c !== "#" && c !== "J" && c !== "D" && c !== "v") continue;
        const h = wallH(y), inRoom = y > midRow && y < streetRow, mm = inRoom || y === midRow ? [M.wall, M.wall, M.top, M.wall, M.wall, M.plaster] : M.wall;
        // the room's side walls show plaster on their inner face (east face of the west wall, west face of the east wall)
        const faces = inRoom ? (x === 0 ? [M.plaster, M.wall, M.top, M.wall, M.wall, M.wall] : [M.wall, M.plaster, M.top, M.wall, M.wall, M.wall]) : mm;
        if (c === "v") {
          // The high back window: wall below and above, the frame, the glass, the column in it.
          slab(x, y, x + 1, y + 1, 0, 1.25, faces as THREE.Material[]);
          slab(x, y, x + 1, y + 1, 2.05, h, faces as THREE.Material[]);
          slab(x, y + 0.35, x + 1, y + 0.65, 1.25, 2.05, M.glass);
          slab(x, y + 0.62, x + 1, y + 0.8, 1.17, 1.25, M.plain); // the sill
        } else slab(x, y, x + 1, y + 1, 0, h, faces as THREE.Material[]);
        // a capping stone, a little proud, every tile its own height
        slab(x - 0.03, y - 0.03, x + 1.03, y + 1.03, h, h + 0.08 + hash(x, y, 1) * 0.05, M.top);
      }
    // the window's frame and its mullion, and the lift's column far off in it
    const v = box("v");
    if (v) {
      for (const x of [v.x0, v.x1]) slab(x - 0.07, v.y0 + 0.3, x + 0.07, v.y0 + 0.7, 1.2, 2.1, M.plain);
      slab(v.x0, v.y0 + 0.3, v.x1, v.y0 + 0.7, 2.05, 2.13, M.plain);
      slab((v.x0 + v.x1) / 2 - 0.04, v.y0 + 0.34, (v.x0 + v.x1) / 2 + 0.04, v.y0 + 0.62, 1.25, 2.05, M.plain);
      const cx = v.x0 + (v.x1 - v.x0) * 0.62;
      slab(cx - 0.08, v.y0 + 0.4, cx + 0.08, v.y0 + 0.45, 1.25, 2.05, M.column);
      const cool = new THREE.PointLight("#cfe0ff", 2.2, 5, 1.8);
      const [qx, qz] = world(cx, v.y1 + 0.6);
      cool.position.set(qx, 1.7, qz);
      this.all.add(cool);
    }

    // --- The back door to the yard: its frame in the mid wall, the leaf standing open into the yard.
    for (const [x, y] of where("B")) {
      for (const dx of [0, 0.88]) slab(x + dx, y, x + dx + 0.12, y + 1, 0, 2.1, M.plain);
      slab(x, y, x + 1, y + 1, 2.1, L.h.mid, M.wall);
      slab(x, y, x + 1, y + 1, 2.1, 2.2, M.plain);
      const leaf = slab(0, 0, 0.8, 0.06, 0.02, 2.0, M.wood);
      const [lx, lz] = world(x + 0.12, y);
      leaf.geometry.translate(0.4, 0, 0);
      leaf.position.set(lx, 1.01, lz);
      leaf.rotation.y = 1.2;
    }

    // --- The street door: two leaves standing open into the room, cut as low as the street wall; the threshold.
    const doors = where("E");
    if (doors.length) {
      const x0 = Math.min(...doors.map((d) => d[0])), x1 = Math.max(...doors.map((d) => d[0])) + 1, y = doors[0]![1];
      slab(x0, y + 0.1, x1, y + 0.9, 0, 0.05, M.dark);
      for (const [hx, dir] of [[x0, -1], [x1, 1]] as const) {
        slab(hx - 0.1, y, hx + 0.1, y + 1, 0, L.h.street + 0.15, M.plain);
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(1, L.h.street, 0.07).translate(dir * -0.5, L.h.street / 2, 0), M.wood);
        const [lx, lz] = world(hx, y + 0.1);
        leaf.position.set(lx, 0, lz);
        leaf.rotation.y = dir * -1.3;
        this.all.add(leaf);
      }
    }
    // --- The street window: a low cut through its frame, the sill, the glass.
    for (const [x, y] of where("w")) {
      slab(x, y, x + 1, y + 1, 0, L.h.street * 0.7, M.wall);
      slab(x - 0.02, y + 0.05, x + 1.02, y + 0.5, L.h.street * 0.7, L.h.street * 0.7 + 0.07, M.plain);
      slab(x, y + 0.42, x + 1, y + 0.5, L.h.street * 0.7, L.h.street + 0.05, M.glass);
    }

    // --- His counter: boards on a plinth, a worn top that overhangs, and his things on it.
    const C = box("C");
    if (C) {
      slab(C.x0 + 0.05, C.y0, C.x1 - 0.05, C.y1 - 0.15, 0, 0.12, M.dark);
      slab(C.x0 + 0.08, C.y0 + 0.05, C.x1 - 0.08, C.y1 - 0.2, 0.12, 0.95, M.wood);
      slab(C.x0, C.y0, C.x1, C.y1 - 0.05, 0.95, 1.03, M.plain);
      // a ledger, open; a cash box; a small lamp at the east end; a jar of pegs
      const top = 1.03, mid = (C.x0 + C.x1) / 2;
      slab(mid - 0.35, C.y1 - 0.7, mid + 0.15, C.y1 - 0.35, top, top + 0.04, M.paper, 0.1);
      slab(mid - 0.12, C.y1 - 0.7, mid - 0.08, C.y1 - 0.35, top + 0.04, top + 0.05, M.dark, 0.1);
      slab(C.x0 + 0.3, C.y0 + 0.3, C.x0 + 0.75, C.y0 + 0.65, top, top + 0.22, M.iron);
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.24, 10), M.glass);
      const [jx, jz] = world(C.x0 + 1.1, C.y0 + 0.4);
      jar.position.set(jx, top + 0.12, jz);
      this.all.add(jar);
      this.lamp(C.x1 - 0.4, C.y0 + 0.5, top, lit ? 1 : 0.55, world);
    }
    // shelves on the back wall either side of the window: two boards, boxes and jars on them
    // (Ladi, 5 Dec: "The hub puts a shelf where the passageway leading to the room behind the main room is." A shelf
    // runs only along wall: it stops a little short of any opening in the back wall and takes up again past it.)
    const solid = (x: number) => ((c) => c === "#" || c === "J" || c === "D")(at(x, midRow));
    const runs: [number, number][] = [];
    if (v)
      for (const [a0, a1] of [[1, v.x0 - 0.6], [v.x1 + 0.6, W - 1]] as const)
        for (let x = Math.floor(a0), from = -1; x <= Math.ceil(a1); x++) {
          const ok = x < Math.ceil(a1) && solid(x);
          if (ok && from < 0) from = x;
          if (!ok && from >= 0) {
            // a cut end (at an opening) stands 0.2 back from it; the ends at the window and the corners stay where they were
            runs.push([from === Math.floor(a0) ? a0 : from + 0.2, x === Math.ceil(a1) ? a1 : x - 0.2]);
            from = -1;
          }
        }
    if (v)
      for (const [s0, s1] of runs) {
        if (s1 - s0 < 1) continue;
        const y = midRow + 1;
        for (const sh of [1.1, 1.65]) {
          slab(s0, y, s1, y + 0.32, sh, sh + 0.05, M.plain);
          for (let k = 0; s0 + 0.2 + k * 0.42 < s1 - 0.3; k++) {
            const r = hash(k, sh * 10, 3);
            if (r < 0.25) continue;
            const x = s0 + 0.2 + k * 0.42, hgt = 0.15 + r * 0.25;
            if (r < 0.6) slab(x, y + 0.05, x + 0.32, y + 0.28, sh + 0.05, sh + 0.05 + hgt, r < 0.45 ? M.wood : M.cloth);
            else {
              const j = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, hgt, 8), r < 0.8 ? M.glass : M.iron);
              const [a, b] = world(x + 0.15, y + 0.17);
              j.position.set(a, sh + 0.05 + hgt / 2, b);
              this.all.add(j);
            }
          }
        }
      }

    // --- The stove: an iron box on legs, its door (the fire in it once lit), a kettle, the pipe up into the wall.
    const S = box("S");
    if (S) {
      const x0 = S.x0 + 0.1, x1 = S.x1 - 0.1, y0 = S.y0 + 0.15, y1 = S.y1 - 0.1;
      for (const [x, y] of [[x0, y0], [x1 - 0.1, y0], [x0, y1 - 0.1], [x1 - 0.1, y1 - 0.1]] as const) slab(x, y, x + 0.1, y + 0.1, 0, 0.25, M.iron);
      slab(x0, y0, x1, y1, 0.25, 1.0, M.iron);
      slab(x0 - 0.04, y0 - 0.04, x1 + 0.04, y1 + 0.04, 1.0, 1.06, M.iron);
      // the door on its east side, toward the room, and the fire behind its grate
      const fire = slab(x1 - 0.02, y0 + 0.35, x1 + 0.03, y1 - 0.35, 0.4, 0.8, M.fire);
      for (let k = 0; k < 4; k++) slab(x1 + 0.03, y0 + 0.38 + k * ((y1 - y0 - 0.76) / 3.2), x1 + 0.06, y0 + 0.42 + k * ((y1 - y0 - 0.76) / 3.2), 0.4, 0.8, M.iron);
      if (lit) this.flames.push({ m: fire, base: 1 });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, L.h.mid + 0.6, 10), M.iron);
      const [px, pz] = world(x0 + 0.35, y0 + 0.3);
      pipe.position.set(px, 1.06 + (L.h.mid + 0.6) / 2, pz);
      this.all.add(pipe);
      const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8).scale(1, 0.75, 1), M.dark);
      const [kx, kz] = world(x1 - 0.4, y1 - 0.45);
      kettle.position.set(kx, 1.16, kz);
      this.all.add(kettle);
      // wood stacked beside it, against the west wall
      for (let k = 0; k < 6; k++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 6).rotateX(Math.PI / 2), M.plain);
        const [lx, lz] = world(S.x0 + 0.15 + (k % 3) * 0.14, S.y0 - 0.45 + 0.02 * k);
        log.position.set(lx, 0.07 + Math.floor(k / 3) * 0.13, lz);
        this.all.add(log);
      }
      if (lit) {
        const glow = new THREE.PointLight(L.stove.lit, 9, 7, 1.6);
        const [gx, gz] = world(x1 + 0.4, (y0 + y1) / 2);
        glow.position.set(gx, 0.7, gz);
        this.all.add(glow);
      }
    }

    // --- The trestle table: a plank top on two trestles, cups and a bottle once people come in.
    const T = box("T");
    if (T) {
      const x0 = T.x0 + 0.05, x1 = T.x1 - 0.05, y0 = T.y0 + 0.15, y1 = T.y1 - 0.15;
      slab(x0, y0, x1, y1, 0.72, 0.8, M.wood);
      for (const x of [x0 + 0.4, x1 - 0.5]) {
        for (const y of [y0 + 0.1, y1 - 0.18]) slab(x, y, x + 0.1, y + 0.08, 0, 0.72, M.plain);
        slab(x, y0 + 0.1, x + 0.1, y1 - 0.1, 0.3, 0.38, M.plain);
      }
      slab(x0 + 0.45, (y0 + y1) / 2 - 0.04, x1 - 0.45, (y0 + y1) / 2 + 0.04, 0.33, 0.39, M.plain);
      if (lit)
        for (let k = 0; k < 5; k++) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8), k === 2 ? M.glass : M.iron);
          const [cx, cz] = world(x0 + 0.5 + hash(k, 1, 4) * (x1 - x0 - 1), y0 + 0.2 + hash(k, 2, 4) * (y1 - y0 - 0.4));
          cup.position.set(cx, 0.86, cz);
          this.all.add(cup);
        }
    }

    // --- The bench by the door.
    for (const [x, y] of where("b")) {
      slab(x + 0.05, y + 0.25, x + 0.95, y + 0.7, 0.42, 0.48, M.wood);
      for (const dx of [0.12, 0.78]) slab(x + dx, y + 0.3, x + dx + 0.1, y + 0.65, 0, 0.42, M.plain);
    }

    // --- The stair up, along the west wall: steps rising north to the floor above, a rail on its open side. Shut for now.
    const U = box("^");
    if (U) {
      const n = (U.y1 - U.y0) * 3, rise = L.h.mid / n;
      for (let i = 0; i < n; i++) {
        const y = U.y1 - (i + 1) / 3;
        slab(U.x0 + 0.05, y, U.x1, y + 1 / 3, 0, rise * (i + 1), M.dark);
        slab(U.x0 + 0.05, y - 0.02, U.x1, y + 0.08, rise * (i + 1) - 0.02, rise * (i + 1) + 0.02, M.plain);
      }
      // the rail: posts and a hand rail following the steps
      for (let i = 0; i <= n; i += 3) {
        const y = U.y1 - i / 3 - 0.05, h = rise * i + 0.9;
        slab(U.x1 - 0.06, y - 0.06, U.x1 + 0.06, y + 0.06, 0, h, M.plain);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, Math.hypot(U.y1 - U.y0, L.h.mid)), M.plain);
      const [rx, rz] = world(U.x1, (U.y0 + U.y1) / 2);
      rail.position.set(rx, L.h.mid / 2 + 0.9, rz);
      rail.rotation.x = Math.atan2(L.h.mid, U.y1 - U.y0);
      this.all.add(rail);
      // a cloth hung across the stair's head: shut until the lounge is built
      slab(U.x0 + 0.05, U.y0 - 0.05, U.x1, U.y0 + 0.02, L.h.mid, L.h.mid + 0.9, M.cloth);
    }

    // --- Wall lamps in the room: one on each side wall, lit after the first night.
    for (const [x, y] of [[0.75, midRow + 4.5], [W - 0.75, midRow + 4.5]] as const) {
      slab(x - 0.1, y - 0.1, x + 0.1, y + 0.1, 1.55, 1.6, M.iron);
      this.lamp(x, y, 1.6, lit ? 1 : 0, world);
    }

    // --- The yard. The cart (run 7's, empty now): bed, sides, two wheels, its shafts down on the earth.
    const K = box("k");
    if (K) {
      const x0 = K.x0 + 0.2, x1 = K.x1 - 1.1, y0 = K.y0 + 0.2, y1 = K.y1 - 0.2;
      slab(x0, y0, x1, y1, 0.6, 0.68, M.wood);
      for (const y of [y0, y1 - 0.08]) slab(x0, y, x1, y + 0.08, 0.68, 0.95, M.plain);
      slab(x0, y0, x0 + 0.08, y1, 0.68, 0.95, M.plain);
      for (const [y, s] of [[y0 - 0.06, -1], [y1 + 0.06, 1]] as const) {
        const wheel = new THREE.Group();
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 18), M.dark);
        wheel.add(rim);
        for (let k = 0; k < 6; k++) {
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.95, 0.04), M.plain);
          sp.rotation.z = (k * Math.PI) / 6;
          wheel.add(sp);
        }
        const [wx, wz] = world((x0 + x1) / 2, y + s * 0.02);
        wheel.position.set(wx, 0.5, wz);
        this.all.add(wheel);
      }
      for (const y of [y0 + 0.2, y1 - 0.3]) {
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 0.07), M.plain);
        const [sx, sz] = world(x1 + 0.7, y + 0.05);
        shaft.position.set(sx, 0.33, sz);
        shaft.rotation.z = 0.33;
        this.all.add(shaft);
      }
      // a tarp folded in the bed
      slab(x0 + 0.3, y0 + 0.2, x0 + 1.4, y1 - 0.2, 0.68, 0.8, M.cloth);
    }
    // crates, stacked two high in places
    for (const [x, y] of where("c")) {
      const r = hash(x, y, 9), s = 0.8 + r * 0.12;
      const c1 = slab(x + 0.5 - s / 2, y + 0.5 - s / 2, x + 0.5 + s / 2, y + 0.5 + s / 2, 0, s, M.wood);
      c1.rotation.y = (r - 0.5) * 0.3;
      if (r > 0.55) slab(x + 0.25, y + 0.25, x + 0.85, y + 0.85, s, s + 0.6, M.wood).rotation.y = r * 0.8;
    }
    // the jobs board on the yard's west wall, under its own little roof
    const J = box("J");
    if (J) {
      slab(J.x1, J.y0 + 0.1, J.x1 + 0.08, J.y1 - 0.1, 0.45, 1.3, M.notices);
      slab(J.x1, J.y0 + 0.05, J.x1 + 0.1, J.y0 + 0.12, 0, 1.5, M.plain);
      slab(J.x1, J.y1 - 0.12, J.x1 + 0.1, J.y1 - 0.05, 0, 1.5, M.plain);
      const roof = slab(J.x1 - 0.05, J.y0, J.x1 + 0.45, J.y1, 1.5, 1.56, M.plain);
      roof.rotation.z = -0.35;
    }
    // the gate to the dark field: two plank leaves banded with iron between stone posts, shut
    const G = box("G");
    if (G) {
      for (const x of [G.x0 - 0.25, G.x1 - 0.05]) slab(x, G.y0, x + 0.3, G.y1, 0, L.h.yard + 0.6, M.wall);
      slab(G.x0 + 0.05, G.y0 + 0.4, G.x1 - 0.05, G.y0 + 0.6, 0, L.h.yard + 0.4, M.wood);
      for (const h of [0.35, L.h.yard + 0.05]) slab(G.x0 + 0.05, G.y0 + 0.58, G.x1 - 0.05, G.y0 + 0.64, h, h + 0.1, M.iron);
      slab((G.x0 + G.x1) / 2 - 0.02, G.y0 + 0.6, (G.x0 + G.x1) / 2 + 0.02, G.y0 + 0.66, 0, L.h.yard + 0.4, M.dark);
    }
    // the spare doors: plank doors in the east wall, shut, each in a stone frame
    for (const [x, y] of where("D")) {
      slab(x - 0.06, y + 0.12, x + 0.02, y + 0.88, 0, 1.25, M.wood);
      slab(x - 0.1, y + 0.05, x + 0.05, y + 0.14, 0, 1.4, M.wall);
      slab(x - 0.1, y + 0.86, x + 0.05, y + 0.95, 0, 1.4, M.wall);
      slab(x - 0.08, y + 0.3, x - 0.05, y + 0.36, 0.6, 0.66, M.iron);
    }
    // the yard's lamp on its post
    for (const [x, y] of where("l")) {
      slab(x + 0.44, y + 0.44, x + 0.56, y + 0.56, 0, 2.0, M.plain);
      slab(x + 0.44, y + 0.3, x + 0.56, y + 0.56, 1.92, 2.0, M.plain);
      this.lamp(x + 0.5, y + 0.3, 1.7, 1, world, 6, 9);
    }
    // barrels and a trough along the yard's walls
    for (const [x, y, r] of [[W - 2.3, 2.5, 0.32], [W - 1.6, 2.4, 0.3], [W - 2, 11.5, 0.32], [1.6, 5.2, 0.3]] as const) {
      if (at(Math.floor(x), Math.floor(y)) !== ",") continue;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, 0.8, 12), M.wood);
      const [bx, bz] = world(x, y);
      b.position.set(bx, 0.4, bz);
      this.all.add(b);
    }

    // --- The city round it: houses packed against the hub on three sides, kept low south of the street (between the
    // camera and the room) and low near the side walls, taller to the north, where they hide nothing.
    const Cy = L.city, street = 3;
    plane(-Cy.ring, streetRow + 1, W + Cy.ring, streetRow + 1 + street, std(L.street, { map: tex(frontTex(0), 6, 0.9) }), -0.005);
    // lots of 3 by 2 tiles, each one height and one front, built tile by tile so they follow the hub's walls
    const lotOf = (x: number, y: number) => [Math.floor((x + 41 + (Math.floor((y + 40) / 2) % 2) * 1.5) / 3), Math.floor((y + 40) / 2)] as const;
    for (let y = -Cy.ring; y < H + Cy.ring; y++)
      for (let x = -Cy.ring; x < W + Cy.ring; x++) {
        if (x >= 0 && x < W && y >= 1 && y <= streetRow) continue; // the hub itself
        if (G && y < 1 && x >= G.x0 - 1 && x < G.x1 + 1) continue; // the way out past the gate
        if (y > streetRow && y <= streetRow + street) continue; // his street
        const [lx, ly] = lotOf(x, y), r = hash(lx, ly, 13), k = Math.floor(hash(lx, ly, 15) * 4);
        const out = Math.max(x < 0 ? -x : x >= W ? x - W + 1 : 0, y < 1 ? 1 - y : 0);
        const south = y > streetRow + street;
        const cap = south ? Cy.south : y < 1 && x >= 0 && x < W ? Cy.north : Math.min(Cy.north, Cy.side * 0.5 + out * 0.55);
        const h = Math.max(0.35, Math.min(cap, 1.8 + r * 3.5)) - (south ? hash(x, y, 14) * 0.25 : 0);
        slab(x, y, x + 1, y + 1, 0, h, [M.houses[k]!, M.houses[k]!, h >= 1.6 ? M.roof : M.top, M.houses[k]!, M.houses[k]!, M.houses[k]!]);
      }
    // the street's houses' fronts facing his door get a lit window here and there, after the first night
    if (lit)
      for (let x = -Cy.ring + 1; x < W + Cy.ring - 1; x += 3) {
        if (hash(x, 2, 16) < 0.5) continue;
        const g = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.25), new THREE.MeshBasicMaterial({ color: "#ffb25a" }));
        const [gx, gz] = world(x + 0.5, -0.01);
        g.position.set(gx, Cy.north * 0.6, gz);
        this.all.add(g);
      }

    // --- The room's light: low and cold on the first night, warm once the stove and the lamps are lit.
    for (const z of [midRow + 3.5, streetRow - 2.5]) {
      const room = new THREE.PointLight(lit ? L.light.warm : L.light.room, (lit ? L.light.lit : L.light.cold) * 14, 22, 1.2);
      const [rx, rz] = world(W / 2, z);
      room.position.set(rx, 3.4, rz);
      this.all.add(room);
    }

    this.ring = new THREE.Mesh(new THREE.RingGeometry(L.ring.r * 0.82, L.ring.r, 40), new THREE.MeshBasicMaterial({ color: L.ring.color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.all.add(this.ring);
    // The same ring at the street door while it is open (engine/street.ts).
    this.doorRing = this.ring.clone();
    this.all.add(this.doorRing);
  }

  /** A small lamp: its cage, the flame's glow (0 cold, 1 lit), and its light. */
  private lamp(x: number, y: number, base: number, on: number, world: (x: number, y: number) => readonly [number, number], power = 3, reach = 5) {
    const [lx, lz] = world(x, y);
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.26, 6), new THREE.MeshStandardMaterial({ color: HUB_LOOK.iron, roughness: 0.6, metalness: 0.4, wireframe: true }));
    cage.position.set(lx, base + 0.15, lz);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: on ? HUB_LOOK.light.lamp : "#3a332c" }));
    flame.position.set(lx, base + 0.14, lz);
    this.all.add(cage, flame);
    if (on) {
      this.flames.push({ m: flame, base: 1 });
      const p = new THREE.PointLight(HUB_LOOK.light.lamp, power * on, reach, 1.6);
      p.position.set(lx, base + 0.3, lz);
      this.all.add(p);
    }
  }

  step(o: { hub: Hub; half: { w: number; h: number }; time: number }) {
    const { hub, half, time } = o, R = HUB_LOOK.ring;
    this.ring.visible = !!hub.fixer.live;
    this.ring.position.set(hub.fixer.x + 0.5 - half.w, 0.05, hub.fixer.y + 0.5 - half.h);
    this.ring.scale.setScalar(1 + R.pulse * (0.5 + 0.5 * Math.sin((time / R.sec) * Math.PI * 2)));
    this.doorRing.visible = !!hub.door;
    if (hub.door) this.doorRing.position.set(hub.door.x + 1 - half.w, 0.05, hub.door.y + 0.5 - half.h);
    this.doorRing.scale.copy(this.ring.scale);
    // the flames breathe a little
    this.flames.forEach((f, i) => f.m.scale.setScalar(f.base * (0.9 + 0.1 * Math.sin(time * 7.3 + i * 1.7) + 0.05 * Math.sin(time * 13.1 + i))));
  }

  dispose() {
    this.all.parent?.remove(this.all);
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mm = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mm) ? mm : mm ? [mm] : []) x.dispose?.();
    });
  }
}
