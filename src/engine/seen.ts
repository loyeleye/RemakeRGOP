// One rule for the lantern (Ladi, 31 Dec: "Real light, and always seen"). The card beside it: "It warms him and opens what light
// opens. Anything in sight answers at once; if nothing is, your road meter fills." This file is the second half, for the places
// where nothing is in sight: the open road's meter, per place, and the thing that comes when it is full.
//
// Marks: [L] Ladi's own, [D] the gameplay thread's draft (gameplay/part3/lantern-rule-build-brief.md), [B] the build's pick.

import { TICK_MS } from "./game.js";

export const SEEN = {
  /** The open road's meter [L, 31 Dec, PR 161]: 30 s of open lantern from empty to full, and it never drains. Per place [D]. */
  fill: 30,
  /** On screen it turns red past this much (the open road's). */
  warn: 2 / 3,
  /**
   * Full [B]: for `tell` s something is seen to be coming (the pickers stop where they are [S]), then it walks in from `enter`
   * tiles off, out of every light, at the open road's offspring pace (`pace` tiles a tick, the yard's `fast`), round what's solid.
   * Within `reach` of him it has him: the place's own loss.
   */
  tell: 3,
  enter: [16, 22] as const,
  pace: 0.9,
  reach: 2.2,
};

const ticks = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));

/** The meter: fills while the lantern is open with nothing in sight to answer it, never drains, and stays full. */
export class SeenMeter {
  level = 0;
  /** The tick it filled, or -1. */
  fullAt = -1;
  /** Ticks the lantern has been open in this place, all told (for the proofs). */
  openTicks = 0;
  reset() {
    this.level = 0;
    this.fullAt = -1;
  }
  /** One tick: `open`, the lantern is open; `answered`, something in sight answers it instead (the meter then doesn't move). */
  step(tick: number, open: boolean, answered = false) {
    if (open) this.openTicks++;
    if (!open || answered || this.fullAt >= 0) return false;
    this.level = Math.min(1, this.level + TICK_MS / 1000 / SEEN.fill);
    if (this.level >= 1) return (this.fullAt = tick), true;
    return false;
  }
  /** Something is seen coming (the tell), and it is out (walking in). */
  telling(tick: number) {
    return this.fullAt >= 0 && tick - this.fullAt < ticks(SEEN.tell);
  }
  comes(tick: number) {
    return this.fullAt >= 0 && tick - this.fullAt >= ticks(SEEN.tell);
  }
}

type Open = (x: number, y: number) => boolean;

/**
 * What comes [B]: one figure, walking in from out of every light and coming for him round what's solid. `step` returns true the
 * tick it has him.
 */
export class Comer {
  x = 0;
  y = 0;
  private w: number;
  private h: number;
  constructor(private open: Open, w: number, h: number) {
    this.w = w;
    this.h = h;
  }
  /** Where it walks in from: an open tile `enter` off him, not lit, the furthest from any light; seeded. */
  enterAt(me: { x: number; y: number }, lit: (x: number, y: number) => boolean, rand: () => number) {
    const [r0, r1] = SEEN.enter, cand: { x: number; y: number }[] = [];
    for (let y = 1; y < this.h - 1; y++)
      for (let x = 1; x < this.w - 1; x++) {
        const d = Math.hypot(x - me.x, y - me.y);
        if (d >= r0 && d <= r1 && this.open(x, y) && !lit(x, y)) cand.push({ x, y });
      }
    const p = cand.length ? cand[Math.floor(rand() * cand.length)]! : { x: Math.max(1, Math.min(this.w - 2, Math.round(me.x + r0))), y: Math.round(me.y) };
    this.x = p.x;
    this.y = p.y;
  }
  /** On toward him at its pace, over the open tiles' shortest way. */
  step(me: { x: number; y: number }) {
    if (Math.hypot(me.x - this.x, me.y - this.y) <= SEEN.reach) return true;
    const W = this.w, H = this.h, gx = Math.round(me.x), gy = Math.round(me.y);
    const dist = new Int32Array(W * H).fill(-1);
    const q = [gy * W + gx];
    dist[q[0]!] = 0;
    for (let i = 0; i < q.length; i++) {
      const c = q[i]!, cx = c % W, cy = (c - cx) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cx + dx, ny = cy + dy, n = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist[n]! >= 0 || !this.open(nx, ny)) continue;
        dist[n] = dist[c]! + 1;
        q.push(n);
      }
    }
    let left = SEEN.pace;
    while (left > 1e-6) {
      const tx = Math.round(this.x), ty = Math.round(this.y);
      let best: { x: number; y: number } | null = null, bd = dist[ty * W + tx]! >= 0 ? dist[ty * W + tx]! : Infinity;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = tx + dx, ny = ty + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const d = dist[ny * W + nx]!;
        if (d >= 0 && d < bd) (bd = d), (best = { x: nx, y: ny });
      }
      const aim = best ?? { x: me.x, y: me.y }, dx = aim.x - this.x, dy = aim.y - this.y, len = Math.hypot(dx, dy);
      if (len < 1e-6) break;
      const go = Math.min(left, len);
      this.x += (dx / len) * go;
      this.y += (dy / len) * go;
      left -= go;
      if (Math.hypot(me.x - this.x, me.y - this.y) <= SEEN.reach) return true;
    }
    return Math.hypot(me.x - this.x, me.y - this.y) <= SEEN.reach;
  }
}
