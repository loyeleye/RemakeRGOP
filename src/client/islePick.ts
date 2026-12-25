import { ISLE0, PLAZA, quarterFacing, quarterOf } from "../engine/harvest.js";
import { Tile } from "../engine/board.js";
import type { Shrine } from "../engine/maps.js";
import { contourLoops, type P2 } from "./contour.js";

// Lighthouse Point, picking an island to hunt on behind a mask: which island a spot picks, and the shape of each.

/**
 * The dark island a click at this tile picks, or null where it picks none (a lit home, or off the map). The sea
 * counts as the nearest island's, and the lighthouse island as the dark island on that side of it.
 */
export function islePicked(shrine: Shrine, x: number, y: number): number | null {
  const plan = shrine.gimmicks.harvest, b = shrine.board;
  if (!plan?.isles || x < 0 || y < 0 || x >= b.width || y >= b.height) return null;
  const dx = x - b.center.x, dy = y - b.center.y, q = quarterOf(plan, dx, dy);
  return q === PLAZA ? quarterFacing(dx, dy, plan) : q >= ISLE0 ? q : null;
}

export interface IsleShape {
  /** Its shoreline, in board coordinates (a tile's middle is at +0.5), the outer edge first. */
  loops: P2[][];
  /** The box round its land, in board coordinates. */
  box: { x0: number; y0: number; x1: number; y1: number };
}

const shapes = new WeakMap<Shrine, Map<number, IsleShape>>();

/** The land of one dark island: its shoreline, smoothed off the tiles, and the box round it. */
export function isleShape(shrine: Shrine, isle: number): IsleShape {
  let of = shapes.get(shrine);
  if (!of) shapes.set(shrine, (of = new Map()));
  const had = of.get(isle);
  if (had) return had;
  const plan = shrine.gimmicks.harvest!, b = shrine.board, W = b.width, H = b.height;
  const land = new Uint8Array(W * H), box = { x0: W, y0: H, x1: 0, y1: 0 };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = b.tiles[y * W + x];
      if (t === Tile.Water || t === Tile.Edge || quarterOf(plan, x - b.center.x, y - b.center.y) !== isle) continue;
      land[y * W + x] = 1;
      box.x0 = Math.min(box.x0, x);
      box.y0 = Math.min(box.y0, y);
      box.x1 = Math.max(box.x1, x + 1);
      box.y1 = Math.max(box.y1, y + 1);
    }
  // Each point's share of land in the nine tiles round it: the line runs where that is just under half, so the steps of the tiles are rounded off.
  const field = (x: number, y: number) => {
    let n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (x + i >= 0 && y + j >= 0 && x + i < W && y + j < H) n += land[(y + j) * W + x + i]!;
    return 0.4 - n / 9;
  };
  const loops = contourLoops(field, box.x0 - 2, box.y0 - 2, box.x1 + 2, box.y1 + 2, 1).map((l) => l.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })));
  const shape = { loops, box };
  of.set(isle, shape);
  return shape;
}
