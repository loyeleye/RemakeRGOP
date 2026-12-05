// Part 2's hub, the Fixer's place (server/hub.ts), on the maps thread's board (engine/hub.ts) and dressed plainly in
// code until it is dressed properly: board floors and a packed-earth yard, walls as blocks (cut low on the street
// side so the room shows), his counter, the stove, the trestle table, a bench, the stair up (shut), the high back
// window with the lift's lit column in it, the back door, and in the yard the cart, crates, the jobs board, the gate
// to the dark field and a lamp. A ring on the ground marks the Fixer while standing at him would open the list.
// World units are tiles, the origin at the board's middle, x east and z south.

import * as THREE from "three";
import { HUB_ROWS } from "../engine/hub.js";
import type { StoryView } from "../engine/protocol.js";

type Hub = NonNullable<StoryView["hub"]>;

/** The look's numbers (the build's). */
export const HUB_LOOK = {
  floor: "#6b5a48", yard: "#57503f", street: "#4a463f", wall: "#55504a", wallTop: "#3f3b36",
  /** Wall heights: the street side is cut low; the wall between room and yard; the rest. */
  h: { street: 0.4, mid: 2.3, side: 1.5, yard: 1.3 },
  wood: "#6a5038", dark: "#44372a", iron: "#35332f", cloth: "#7a7262",
  /** The high back window: its glass, and the lift's column in it. */
  glass: "#1c2430", column: "#ffe9b0",
  stove: { lit: "#ff9a4a", cold: "#201c1a" },
  ring: { color: "#ffe2a0", r: 0.8, pulse: 0.2, sec: 1.6 },
  /** The room's own light (the stove's once it is lit) and the yard lamp's. */
  light: { room: "#e6dccb", warm: "#ffd2a0", cold: 0.8, lit: 1.3, lamp: "#ffcf8a" },
};

const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });

export class HubFx {
  readonly all = new THREE.Group();
  private ring: THREE.Mesh;

  constructor(visit: Hub["visit"]) {
    const L = HUB_LOOK, rows = HUB_ROWS, W = rows[0]!.length, H = rows.length, hw = W / 2, hh = H / 2;
    const lit = visit >= 2;
    const M = {
      wall: mat(L.wall), top: mat(L.wallTop), wood: mat(L.wood), dark: mat(L.dark), iron: mat(L.iron, { roughness: 0.6, metalness: 0.4 }), cloth: mat(L.cloth, { roughness: 1 }),
      glass: mat(L.glass, { roughness: 0.3 }), column: new THREE.MeshBasicMaterial({ color: L.column }),
      fire: new THREE.MeshBasicMaterial({ color: lit ? L.stove.lit : L.stove.cold }),
    };
    /** A block on tile (x, y), `w` by `d` tiles, from `y0` up `h`. */
    const block = (x: number, y: number, h: number, m: THREE.Material, o: { w?: number; d?: number; y0?: number; dx?: number; dz?: number } = {}) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(o.w ?? 1, h, o.d ?? 1), m);
      b.position.set(x + 0.5 - hw + (o.dx ?? 0), (o.y0 ?? 0) + h / 2, y + 0.5 - hh + (o.dz ?? 0));
      b.castShadow = b.receiveShadow = true;
      this.all.add(b);
      return b;
    };
    const ground = (x0: number, y0: number, x1: number, y1: number, color: string, y = 0) => {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat(color, { roughness: 1 }));
      g.rotation.x = -Math.PI / 2;
      g.position.set((x0 + x1) / 2 - hw, y, (y0 + y1) / 2 - hh);
      g.receiveShadow = true;
      this.all.add(g);
    };
    // The dark all round, his street, the yard's earth and the room's boards.
    ground(-30, -30, W + 30, H + 30, "#141318", -0.02);
    ground(-6, H - 1, W + 6, H + 3, L.street, -0.01);
    ground(0, 1, W, 14, L.yard);
    ground(0, 13, W, H - 1, L.floor);
    // The boards' seams.
    for (let x = 1; x < W - 1; x += 1) block(x, 14, 0.004, M.dark, { w: 0.03, d: 10, dz: 4.5, dx: -0.5, y0: 0.002 });

    const wallH = (y: number) => (y === H - 2 ? L.h.street : y === 13 ? L.h.mid : y < 13 ? L.h.yard : L.h.side);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const c = rows[y]![x]!;
        if (c === "#") block(x, y, wallH(y), M.wall);
        else if (c === "v") {
          // The high back window: wall below and above, the glass between, the lit column in it.
          block(x, y, 1.3, M.wall);
          block(x, y, L.h.mid - 2, M.wall, { y0: 2 });
          block(x, y, 0.7, M.glass, { y0: 1.3, d: 0.5 });
        } else if (c === "w") block(x, y, L.h.street, M.glass);
        else if (c === "E") block(x, y, 0.06, M.dark);
        else if (c === "B") {
          for (const dx of [-0.45, 0.45]) block(x, y, 2.1, M.dark, { w: 0.1, dx });
          block(x, y, 0.2, M.dark, { y0: 2.1 });
        } else if (c === "C") block(x, y, 1, M.wood);
        else if (c === "S") block(x, y, 1.05, M.iron);
        else if (c === "T") block(x, y, 0.1, M.wood, { y0: 0.7 });
        else if (c === "b") block(x, y, 0.45, M.wood, { d: 0.5 });
        else if (c === "^") block(x, y, 0.5 * (23 - y), M.dark);
        else if (c === "k") block(x, y, 0.3, M.wood, { y0: 0.5 });
        else if (c === "c") block(x, y, 0.7 + ((x * 7 + y * 3) % 3) * 0.12, M.dark, { w: 0.86, d: 0.86 });
        else if (c === "J") (block(x, y, L.h.yard, M.wall), block(x, y, 0.8, M.cloth, { y0: 0.4, w: 0.1, dx: 0.5, d: 0.9 }));
        else if (c === "G") block(x, y, L.h.yard + 0.5, M.iron, { d: 0.3 });
        else if (c === "D") (block(x, y, L.h.yard, M.wall), block(x, y, 1.1, M.dark, { w: 0.1, dx: -0.5, d: 0.8 }));
        else if (c === "l") {
          block(x, y, 2, M.wood, { w: 0.12, d: 0.12 });
          block(x, y, 0.25, new THREE.MeshBasicMaterial({ color: L.light.lamp }), { y0: 1.9, w: 0.22, d: 0.22 });
          const p = new THREE.PointLight(L.light.lamp, 6, 9, 1.6);
          p.position.set(x + 0.5 - hw, 2.2, y + 0.5 - hh);
          this.all.add(p);
        }
      }
    // The lift's lit column in the back window (over the order's wall, far off): one bright upright in the glass.
    block(8.5, 13, 0.7, M.column, { y0: 1.3, w: 0.16, d: 0.52 });
    // The table's legs, the cart's wheels and shafts, the stove's pipe and its mouth.
    for (const [x, y] of [[10, 18], [14, 18], [10, 19], [14, 19]] as const) block(x, y, 0.7, M.dark, { w: 0.12, d: 0.12 });
    for (const y of [2, 3]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 14), M.dark);
      wh.rotation.x = Math.PI / 2;
      wh.position.set(3.5 - hw, 0.5, y + (y === 2 ? 0.05 : 0.95) - hh);
      this.all.add(wh);
    }
    block(1.5, 18.5, 1.6, M.iron, { y0: 1.05, w: 0.2, d: 0.2 });
    block(2, 18.5, 0.35, M.fire, { y0: 0.3, w: 0.84, d: 0.5, dx: 0.1 });
    // The room's light: low and cold on the first night, the stove's once it is lit.
    for (const z of [16.5, 21.5]) {
      const room = new THREE.PointLight(lit ? L.light.warm : L.light.room, (lit ? L.light.lit : L.light.cold) * 14, 22, 1.2);
      room.position.set(8.5 - hw, 3.4, z - hh);
      this.all.add(room);
    }
    if (lit) {
      const glow = new THREE.PointLight(L.stove.lit, 8, 6, 1.6);
      glow.position.set(3 - hw, 0.7, 19 - hh);
      this.all.add(glow);
    }

    this.ring = new THREE.Mesh(new THREE.RingGeometry(L.ring.r * 0.82, L.ring.r, 40), new THREE.MeshBasicMaterial({ color: L.ring.color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.all.add(this.ring);
  }

  step(o: { hub: Hub; half: { w: number; h: number }; time: number }) {
    const { hub, half, time } = o, R = HUB_LOOK.ring;
    this.ring.visible = !!hub.fixer.live;
    this.ring.position.set(hub.fixer.x + 0.5 - half.w, 0.05, hub.fixer.y + 0.5 - half.h);
    this.ring.scale.setScalar(1 + R.pulse * (0.5 + 0.5 * Math.sin((time / R.sec) * Math.PI * 2)));
  }

  dispose() {
    this.all.parent?.remove(this.all);
    this.all.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
