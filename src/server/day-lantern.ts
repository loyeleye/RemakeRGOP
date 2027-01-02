// The lantern by day in the city: the town's streets (server/town.ts) and the Bazaar (server/bazaar.ts). Ladi, 1 Jan, asked
// whether it should open there: "Let it open". The rest is the gameplay thread's draft for a rough (town-streets-build-brief.md,
// "The lantern on the streets and in the Bazaar by day") [D], the people's answers placeholders for the story thread.
//
// Under the lantern's one rule (Ladi, 31 Dec: "Real light, and always seen"). Open, it is his pool. The street answers [S draft,
// 1 Jan]: everyone within `turn` tiles who can see it turns to it; after `after` s those within `near` go indoors or step back out
// of its pool, and come back `back` s after he shuts it. Nobody gathers: the street emptying round him is the warning. (The
// town's streets have no door-lights or shutters of their own yet to close.) The road's meter fills while it is open (engine/seen.ts: 30 s, never
// drains) and starts empty each time he steps onto the streets from a place. Full, the city answers and not the dark: no
// offspring come by day. A cutpurse comes out of the nearest doorway, seen standing there `tell` s before he comes [L's warning
// rule]: run 8's hooded figure, grown, faceless [S]. Reaching him with it still open, he takes up to `takes` Brass, never the
// lantern, and is gone; nobody speaks of it after [S]. Shut first, he turns away. No order's men or wards by day [S]. Once robbed,
// the visit's cutpurse is spent. It shows nothing the story hides by day: by day the streets are lit, and the lantern adds only
// his own glow. A spot that shows only in his light can be added later through `lightOnly` and the shared cue (LightCue).

import { Mover, pt, type Board, type Pt } from "../engine/board.js";
import { TICK_MS } from "../engine/game.js";
import type { LightCue } from "../engine/protocol.js";
import { Comer, SEEN } from "../engine/seen.js";

export const DAY_LANTERN = {
  /** His pool open (tiles), as on the edge watch. */
  pool: 2,
  /** Everyone within this who can see it turns to it (tiles); after `after` s those within `near` go in, back `back` s after it shuts. */
  turn: 10,
  near: 6,
  after: 2,
  back: 3,
  /** The cutpurse: how far off the doorway he comes out of may be (tiles), how long he is seen standing there first (s), what he takes, and how long he is seen going (s). */
  door: [8, 16] as readonly [number, number],
  tell: 3,
  /**
   * [B, after the gameplay thread's check of 1 Jan: a stand-in who kept walking was never reached]. He steps out of a doorway
   * ahead of Rook on the way he is heading (the nearest within `ahead` radians of it; the nearest of all if he is standing
   * still), and once he sets out he walks at `chase` times Rook's pace on the streets, so a player on the move is caught too.
   * However soon he is beside him, nothing is taken until `shutFor` s after he was first seen: the time to shut it stays.
   */
  ahead: 0.8,
  chase: 1.3,
  shutFor: 7.5,
  takes: 3,
  going: 2,
  /** Spots that show only in his light [D: later, with the shared cue]: none yet. */
  lightOnly: [] as { x: number; y: number; r: number }[],
  cueSee: 10,
};
const D = DAY_LANTERN;

export interface DayLanternView {
  shard: { shown: boolean };
  /** The road's meter (0 to 1). */
  attention: number;
  /** The cutpurse (board tiles): seen in his doorway, coming, or going (he took something, or turned away). */
  thief?: { x: number; y: number; phase: "tell" | "coming" | "going" };
  /** Who turns to face the open lantern (board tiles: where they look). */
  looks: { id: number; x: number; y: number }[];
  /** Who has gone indoors or stepped back out of its pool: not drawn. */
  gone: number[];
}

export type DayLanternEvent = { told?: true; took?: number; turned?: true } | null;

export class DayLantern {
  open = false;
  /** The road's meter (engine/seen.ts's numbers, counted at this room's beat): 0 to 1, never draining; the tick it filled, or -1. */
  level = 0;
  fullAt = -1;
  /** What the cutpurse has banked toward his next step (each one SEEN.pace tiles). */
  private pace = 0;
  /** Where he was a second ago and the ticks since, for the way he is heading. */
  private trail: Pt[] = [];
  /**
   * `beatMs`: this room's tick (the town's streets tick faster than the game's TICK_MS). `runner`: Rook's pace there in tiles a
   * tick; the cutpurse walks `chase` times it. Without it, the comer's own pace a game tick.
   */
  constructor(private beatMs = TICK_MS, private runner?: number) {}
  private secs(s: number) {
    return Math.max(1, Math.round((s * 1000) / this.beatMs));
  }
  /** The visit's cutpurse has robbed him: no other comes until he steps onto the streets from a place again. */
  robbed = false;
  private thief: { comer: Comer; door: Pt; phase: "tell" | "coming" | "going"; at: number; told: number; from?: Pt } | null = null;
  private looks: DayLanternView["looks"] = [];
  /** The tick it was opened (or -1), the tick it was shut, and who has gone in. */
  private openedAt = -1;
  private shutAt = -1;
  readonly gone = new Set<number>();

  /** The page's button: open or shut. */
  toggle() {
    this.open = !this.open;
  }
  /** Shut, and no cutpurse (a ride, or he is placed somewhere new). */
  shut() {
    this.open = false;
    this.thief = null;
    this.gone.clear();
  }
  /** The window moved by (dx, dy) board tiles: the cutpurse keeps his place in the city. */
  shift(dx: number, dy: number) {
    const t = this.thief;
    if (!t) return;
    t.comer.x += dx;
    t.comer.y += dy;
    t.door = pt(t.door.x + dx, t.door.y + dy);
    if (t.from) t.from = pt(t.from.x + dx, t.from.y + dy);
  }
  /** The rough's doorway: the nearest street tile beside something solid, between `door`'s distances from him. */
  private doorway(board: Board, me: Pt, head: { x: number; y: number } | null): Pt | null {
    const ok = (x: number, y: number) => board.inside(pt(x, y)) && board.passable(pt(x, y), Mover.Walker);
    let best: Pt | null = null, bd = Infinity;
    const [r0, r1] = D.door;
    for (let dy = -r1; dy <= r1; dy++)
      for (let dx = -r1; dx <= r1; dx++) {
        const d = Math.hypot(dx, dy), x = me.x + dx, y = me.y + dy;
        if (d < r0 || d > r1 || !ok(x, y)) continue;
        if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => board.inside(pt(x + a!, y + b!)) && !ok(x + a!, y + b!))) continue;
        // Ahead of him on the way he is heading, when he is moving.
        if (head && Math.acos(Math.max(-1, Math.min(1, (dx * head.x + dy * head.y) / d))) > D.ahead) continue;
        if (d < bd) (bd = d), (best = pt(x, y));
      }
    return best ?? (head ? this.doorway(board, me, null) : null);
  }
  /** Sight on the board: nothing solid on the straight line between two tiles. */
  private sees(board: Board, a: Pt, b: Pt) {
    const n = Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)));
    for (let i = 1; i < n; i++) {
      const q = pt(Math.round(a.x + ((b.x - a.x) * i) / n), Math.round(a.y + ((b.y - a.y) * i) / n));
      if (!board.inside(q) || !board.passable(q, Mover.Walker)) return false;
    }
    return true;
  }

  /** One tick, with him at `me` (board tiles) among `people`, and his Brass. */
  step(tick: number, board: Board, me: Pt, people: { id: number; pos: Pt }[], brass: number): DayLanternEvent {
    this.trail.push(me);
    const back = Math.max(1, Math.round(1000 / this.beatMs));
    if (this.trail.length > back + 1) this.trail.shift();
    if (this.open && this.openedAt < 0) this.openedAt = tick;
    if (!this.open && this.openedAt >= 0) (this.openedAt = -1), (this.shutAt = tick);
    const seeing = this.open ? people.filter((p) => !this.gone.has(p.id) && Math.hypot(p.pos.x - me.x, p.pos.y - me.y) <= D.turn && this.sees(board, p.pos, me)) : [];
    this.looks = seeing.map((p) => ({ id: p.id, x: me.x, y: me.y }));
    // The street empties round him: those near go in after a moment, and come back a while after it is shut.
    if (this.open && tick - this.openedAt >= this.secs(D.after)) for (const p of seeing) if (Math.hypot(p.pos.x - me.x, p.pos.y - me.y) <= D.near) this.gone.add(p.id);
    if (!this.open && this.gone.size && tick - this.shutAt >= this.secs(D.back)) this.gone.clear();
    if (this.open && this.fullAt < 0) {
      this.level = Math.min(1, this.level + this.beatMs / 1000 / SEEN.fill);
      if (this.level >= 1) this.fullAt = tick;
    }
    const t = this.thief;
    if (!t) {
      if (!this.open || this.robbed || this.fullAt < 0) return null;
      const was = this.trail[0]!, hx = me.x - was.x, hy = me.y - was.y, hd = Math.hypot(hx, hy);
      const door = this.doorway(board, me, hd >= 1 ? { x: hx / hd, y: hy / hd } : null);
      if (!door) return null;
      const comer = new Comer((x, y) => board.inside(pt(x, y)) && board.passable(pt(x, y), Mover.Walker), board.width, board.height);
      comer.x = door.x;
      comer.y = door.y;
      this.thief = { comer, door, phase: "tell", at: tick, told: tick };
      return { told: true };
    }
    if (t.phase === "going") {
      if (tick - t.at >= this.secs(D.going)) this.thief = null;
      else {
        const k = (tick - t.at) / this.secs(D.going), f = t.from!;
        t.comer.x = f.x + (t.door.x - f.x) * k;
        t.comer.y = f.y + (t.door.y - f.y) * k;
      }
      return null;
    }
    // Shut before he reaches him: he turns away.
    if (!this.open) return this.go(tick), { turned: true };
    if (t.phase === "tell") {
      if (tick - t.at >= this.secs(D.tell)) (t.phase = "coming"), (t.at = tick);
      return null;
    }
    this.pace += this.runner !== undefined ? (this.runner * D.chase) / SEEN.pace : this.beatMs / TICK_MS;
    let had = false;
    for (; this.pace >= 1 && !had; this.pace--) had = t.comer.step(me);
    if (had) this.pace = 0;
    // Beside him: he keeps there, and takes only once the time to shut it has run.
    if (!had || tick - t.told < this.secs(D.shutFor)) return null;
    const took = Math.min(D.takes, Math.max(0, brass));
    this.robbed = true;
    this.go(tick);
    return { took };
  }
  private go(tick: number) {
    const t = this.thief!;
    t.phase = "going";
    t.at = tick;
    t.from = pt(t.comer.x, t.comer.y);
  }

  view(): DayLanternView {
    const t = this.thief;
    return {
      shard: { shown: this.open },
      attention: Math.round(this.level * 100) / 100,
      ...(t ? { thief: { x: Math.round(t.comer.x * 10) / 10, y: Math.round(t.comer.y * 10) / 10, phase: t.phase } } : {}),
      looks: this.looks,
      gone: [...this.gone],
    };
  }
  /** The shared cue for spots that show only in his light (none yet), within `cueSee` of him while it is open. */
  cue(me: Pt, ox = 0, oy = 0): LightCue | undefined {
    if (!this.open) return undefined;
    const rings = D.lightOnly.filter((s) => Math.hypot(s.x - ox - me.x, s.y - oy - me.y) <= D.cueSee).map((s) => ({ x: s.x - ox, y: s.y - oy, r: s.r, state: "met" as const }));
    return rings.length ? { asleep: [], rings } : undefined;
  }
}
