// The full meter's offspring, as the open road has them (server/roadwalk.ts, R.herd and R.it): for the town's places that keep
// the lantern rule (the pickers' field, the beacon road). The gameplay thread (31 Dec): "Use the open road's rule exactly as
// built there, since Ladi set it by hand: they start at one and another comes for every 3 seconds the lantern stays open, up to
// five, and one that reaches him with it open drinks the shard's light after its turn and gaze, with the road's own hint. He is
// not sent back by the touch."
//
// The same dials as the road (ROADWALK.herd, ROADWALK.it) and the same steps, copied from the road's room so that room is left
// as it is: they walk in from out of every light, hunt him while the light is open and near, else the lights he has woken
// (eating each), else come on and find the covered light close by. Their eye stands, turns and holds before it takes anything.

import { TICK_MS } from "../engine/game.js";
import { ROADWALK } from "../engine/roadwalk.js";

const R = ROADWALK;
type XY = { x: number; y: number };

export interface Hunter {
  slot: number;
  x: number;
  y: number;
  face: number;
  after: "rook" | "shard" | "light" | "near" | "leave";
  food: number;
  eat: number;
  over: boolean;
  /** Its eye on him (R.it.eye): ticks since it began to turn, -1 not looking. */
  eye: number;
  meals: number;
}

/** What the room lends the herd. */
export interface HerdWorld {
  me(): XY;
  /** His light is open. */
  open(): boolean;
  /** The woken lights it may eat, where they are. */
  food(): { id: number; x: number; y: number }[];
  /** A light eaten: gone for good (the room puts it out and lets go of it). */
  eat(id: number): void;
  /** How far out of every light p is (tiles past the nearest pool's edge; below 0 inside one). */
  darkness(p: XY): number;
  /** Ground one can walk in from: any tile it might stand on. */
  field(): readonly XY[];
  /** Whether a body can stand at (x, y). */
  passable(x: number, y: number): boolean;
  rand(): number;
}

export class Herd {
  list: Hunter[] = [];
  /** The light's open seconds since they began to come. */
  openFull = 0;
  /** The tick his light was drunk (-1, not). */
  sapped = -1;

  constructor(private w: HerdWorld) {}

  reset() {
    this.list = [];
    this.openFull = 0;
    this.sapped = -1;
  }

  /** One tick, once the meter is full and the tell is over. Returns true the tick it drinks his light. */
  step(tick: number): boolean {
    const H = R.herd, I = R.it, per = TICK_MS / 1000, w = this.w, me = w.me();
    if (w.open()) this.openFull += per;
    const want = this.sapped >= 0 ? 0 : Math.min(H.most, H.first + Math.floor(this.openFull / H.every));
    while (this.list.length < want) {
      const at = this.place();
      if (!at) break;
      const slot = [0, 1, 2, 3, 4, 5, 6, 7].find((n) => !this.list.some((h) => h.slot === n))!;
      this.list.push({ slot, ...at, face: Math.atan2(me.y - at.y, me.x - at.x), after: "near", food: -1, eat: 0, over: false, eye: -1, meals: 0 });
    }
    for (const h of [...this.list]) {
      const dm = Math.hypot(me.x - h.x, me.y - h.y), dark = w.darkness(h) > 1;
      // Gone off out of sight: leaving, it is gone; too far behind, another walks in nearer.
      if (h.after === "leave" ? dm > H.enter[0] && dark : dm > H.far && dark) {
        const at = h.after === "leave" ? null : this.place();
        if (at) Object.assign(h, at, { after: "near", food: -1, eat: 0, over: false, eye: -1, meals: 0 });
        else this.list = this.list.filter((o) => o !== h);
        continue;
      }
      let goal: XY = me, speed = dm > H.unseen ? I.fast : I.slow, stopAt = 0;
      const open = w.open() && dm <= I.see;
      const food = h.after === "leave" || open ? undefined : w.food().sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
      if (h.after === "leave") goal = { x: h.x + (h.x - me.x) * 4, y: h.y + (h.y - me.y) * 4 };
      else if (open) (h.after = "rook"), (speed = I.fast);
      else if (food) (h.after = "light"), (goal = food), (stopAt = 1.2);
      else h.after = dm <= H.nose ? "shard" : "near";
      if (h.after !== "light") (h.food = -1), (h.eat = 0);
      // Its eye: it stands, turns, holds; a held gaze with him in its cone drinks the light. The covered light close by is what
      // it came for, so that is caught as the open one is.
      if (h.after !== "rook" && h.after !== "shard") h.eye = -1;
      else {
        const seen = this.look(h);
        if (seen === "caught") return this.sap(tick), true;
        if (seen === "looking") {
          h.over = false;
          continue;
        }
      }
      const d = Math.hypot(goal.x - h.x, goal.y - h.y);
      h.over = h.after === "light" && d <= stopAt + 0.2;
      if (h.over && food) {
        if (h.food !== food.id) (h.food = food.id), (h.eat = 0);
        h.eat += per;
        if (h.eat >= H.eat) {
          w.eat(food.id);
          (h.food = -1), (h.eat = 0), (h.over = false), h.meals++;
        }
      }
      const M = H.meals;
      this.steer(h, goal, M.on ? Math.min(Math.max(speed, M.cap), speed + M.per * h.meals) : speed, stopAt);
    }
    return false;
  }

  /** His light drunk: shut for good until the room gives it back, and they leave. */
  private sap(tick: number) {
    if (this.sapped >= 0) return;
    this.sapped = tick;
    for (const h of this.list) (h.after = "leave"), (h.over = false);
  }

  /** He can't walk through one: true if `p` is inside a body. */
  inBody(p: XY) {
    return this.list.some((h) => Math.hypot(p.x - h.x, p.y - h.y) <= R.it.body);
  }

  /** Somewhere for one to walk in from: `enter` tiles off, out of every light, clear of the others. */
  private place(): XY | null {
    const w = this.w, me = w.me(), H = R.herd, field = w.field();
    if (!field.length) return null;
    for (let k = 0; k < 120; k++) {
      const q = field[Math.floor(w.rand() * field.length)]!;
      const d = Math.hypot(q.x - me.x, q.y - me.y);
      if (d < H.enter[0] || d > H.enter[1] + Math.floor(k / 40) * 3 || w.darkness(q) < 2) continue;
      if (this.list.some((h) => Math.hypot(h.x - q.x, h.y - q.y) < R.it.size)) continue;
      return { x: q.x, y: q.y };
    }
    // A small board: as far off as the dark allows.
    let best: XY | null = null, bd = -1;
    for (const q of field) {
      const d = Math.hypot(q.x - me.x, q.y - me.y);
      if (w.darkness(q) < 2 || this.list.some((h) => Math.hypot(h.x - q.x, h.y - q.y) < R.it.size)) continue;
      if (d > bd) (bd = d), (best = { x: q.x, y: q.y });
    }
    return best;
  }

  /**
   * Its eye on him (R.it.eye, run 4's): within `range` tiles of its edge and facing him within `aim` degrees, it stops and turns
   * after him `track` degrees a tick for `ticks` ticks (the warning), then holds its gaze `hold` ticks. Only on a held tick, with
   * him within `cone` degrees of its face and `range` + `slack` tiles of its edge, has it him.
   */
  private look(b: Hunter): "caught" | "looking" | "free" {
    const E = R.it.eye, me = this.w.me(), dMe = Math.hypot(me.x - b.x, me.y - b.y) - R.it.size / 2;
    const off = () => wrap(Math.atan2(me.y - b.y, me.x - b.x) - b.face);
    if (b.eye < 0) {
      if (dMe > E.range || Math.abs(off()) > (E.aim * Math.PI) / 180) return "free";
      b.eye = 0;
    }
    b.eye++;
    const tn = (E.track * Math.PI) / 180, a = off();
    b.face += Math.abs(a) <= tn ? a : Math.sign(a) * tn;
    if (b.eye <= E.ticks) return "looking";
    if (b.eye > E.ticks + E.hold) return (b.eye = -1), "free";
    return Math.abs(off()) <= (E.cone * Math.PI) / 180 && dMe <= E.range + E.slack ? "caught" : "looking";
  }

  /** A step toward `goal`, turned as the yard's; it goes round what it can't cross. */
  private steer(h: Hunter, goal: XY, speed: number, stopAt: number) {
    const I = R.it, dx = goal.x - h.x, dy = goal.y - h.y, d = Math.hypot(dx, dy);
    const df = wrap(Math.atan2(dy, dx) - h.face);
    if (d > 0.3) h.face += Math.max(-I.turn, Math.min(I.turn, df));
    if (d <= stopAt || Math.abs(df) >= 1.2) return;
    const k = Math.min(speed, d - stopAt), a0 = Math.atan2(dy, dx);
    for (const da of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const nx = h.x + Math.cos(a0 + da) * k, ny = h.y + Math.sin(a0 + da) * k;
      if (!this.w.passable(Math.round(nx), Math.round(ny))) continue;
      if (this.list.some((o) => o !== h && Math.hypot(o.x - nx, o.y - ny) < I.body * 1.6 && Math.hypot(o.x - nx, o.y - ny) < Math.hypot(o.x - h.x, o.y - h.y))) continue;
      (h.x = nx), (h.y = ny);
      return;
    }
  }

  /** For the page: as the road draws its herd (StoryView.dusk.herd). */
  view(slot0: number) {
    const E = R.it.eye;
    return this.list.map((h) => ({
      slot: slot0 + h.slot,
      x: h.x,
      y: h.y,
      face: h.face,
      size: R.it.size,
      ...(h.over ? { eating: true as const } : {}),
      ...(h.eye > 0 ? { eye: Math.min(1, Math.round((h.eye / E.ticks) * 100) / 100), ...(h.eye > E.ticks ? { gaze: true as const } : {}) } : {}),
    }));
  }
}

function wrap(a: number) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
