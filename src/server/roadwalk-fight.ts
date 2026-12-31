// The open walk's easter egg, its fight (ROADWALK.egg.fight; the rules are Ladi's, 29 Dec, listed at the foot of the storyboard).
// Two offspring come to the lit old brazier, one bigger with 8 bars and one with 6. Each bar is a light inside it. A strike in
// its back tears one out; it eats a frosted light and he strikes it at once with a fire-charged shard, three. A plain or ember
// light it eats is a bar back; a frosted one roots it, its gaze still live, and gives nothing. At no bars it turns to the fire
// to drink, a bar back for each light it drinks there; it dies only there, to the strike that takes its last bar. Its eye
// is run 4's: near him and facing him, it turns, then holds, and a shard that glows in its cone is the loss. One try.
import { Mover, pt, type Pt } from "../engine/board.js";
import { TICK_MS, type Game, type Wisp } from "../engine/game.js";
import { OFFSPRING } from "../engine/offspring.js";
import { EGG, ROADWALK } from "../engine/roadwalk.js";

const F = () => ROADWALK.egg.fight;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));

/** What the fight needs of the walk's room. */
export interface FightHost {
  game: Game;
  rookPos(): Pt;
  shardOpen(): boolean;
  /** The charge on the shard, and spending one use of it. */
  charge(): "frost" | "fire" | null;
  spend(): void;
  frosted: Set<number>;
  ember: Set<number>;
  /** The lights in the fire (it drinks them). */
  fire: number;
  /** The loss: the shard's light taken. */
  sap(): void;
  /** The egg's own lights that are off the board now (eaten, or in the fire): a light torn out of one comes back as one of these. */
  spare(): number[];
}

/** In the old camp, or at its edge. */
const inCamp = (p: { x: number; y: number }) => p.x >= EGG.camp.x0 - 1 && p.x <= EGG.camp.x1 + 1 && p.y >= EGG.camp.y0 - 1 && p.y <= EGG.camp.y1 + 1;

export interface Body {
  slot: number;
  x: number;
  y: number;
  face: number;
  size: number;
  bars: number;
  max: number;
  after: "wisp" | "rook" | "fire";
  target: number;
  /** Rooted (a frosted light) until this tick: it turns and looks, but doesn't move. Frozen (a frosted strike): nothing. */
  rootTill: number;
  frozenTill: number;
  /** The tick it last ate a frosted light (the trick: a fire strike at once takes three). */
  frostAt: number;
  /** Lights it has eaten off the ground (G.meals). */
  meals?: number;
  /** At the fire, drinking: the tick of the next mouthful. */
  drinkAt: number;
  /** Its eye on him: ticks since it began to turn (-1: not looking). */
  eye: number;
  /** Dead since this tick (-1: alive). */
  dead: number;
  /** Gone off into the dark after the loss. */
  gone?: true;
}

export type FightView = { bodies: { slot: number; x: number; y: number; face: number; size: number; bars: number; max: number; drink?: number; rooted?: true; frozen?: true; strike?: 1 | 2; eye?: number; gaze?: true; dead?: true }[]; end?: "won" | "lost" };

export class EggFight {
  bodies: Body[] = [];
  end: "won" | "lost" | null = null;
  endAt = -1;
  private comeAt: number;

  constructor(private h: FightHost) {
    const g = h.game, G = F(), [bx, by] = EGG.brazier;
    this.comeAt = g.tick + secs(G.delay);
    // They come in from the dark at the camp's two ends, away from the brazier's light.
    this.bodies = G.bars.map((bars, i) => {
      const y = i === 0 ? EGG.camp.y0 + 1 : EGG.camp.y1 - 1;
      return { slot: i, x: bx, y, face: Math.atan2(by - y, 0), size: G.sizes[i]!, bars, max: bars, after: "fire" as const, target: -1, rootTill: -1, frozenTill: -1, frostAt: -99, drinkAt: -1, eye: -1, dead: -1 };
    });
  }

  private get tick() {
    return this.h.game.tick;
  }

  step() {
    if (this.end || this.tick < this.comeAt) return;
    for (const b of this.bodies) if (b.dead < 0 && !b.gone) this.stepBody(b);
    if (this.end) return;
    if (this.bodies.every((b) => b.dead >= 0)) (this.end = "won"), (this.endAt = this.tick);
  }

  /** The lights it can see: every light still on the ground (in the camp they are all awake). */
  private food(): Wisp[] {
    const g = this.h.game;
    return g.wisps.filter((w) => !g.away.has(w.id) && inCamp(w.pos));
  }

  private stepBody(b: Body) {
    const G = F(), g = this.h.game, me = this.h.rookPos(), [bx, by] = EGG.brazier;
    if (this.tick < b.frozenTill) return;
    const atFire = Math.hypot(bx - b.x, by - b.y) <= b.size / 2 + G.fireReach;
    // Empty: to the fire, to drink.
    if (b.bars <= 0 || b.drinkAt >= 0) {
      b.after = "fire";
      b.eye = -1;
      if (!atFire) return void this.walk(b, bx, by);
      this.turnTo(b, bx, by);
      if (b.drinkAt < 0) b.drinkAt = this.tick + secs(G.drink);
      if (this.tick >= b.drinkAt) {
        if (this.h.fire > 0 && b.bars < b.max) (this.h.fire--, b.bars++);
        b.drinkAt = this.tick + secs(G.drink);
      }
      // Full again, or nothing left to drink and something in it: back to the hunt.
      if (b.bars >= b.max || (this.h.fire <= 0 && b.bars > 0)) b.drinkAt = -1;
      return;
    }
    // A light on the ground, the nearest; else him: the open shard from anywhere, the covered one close by; else the fire.
    const food = this.food().sort((p, q) => Math.hypot(p.pos.x - b.x, p.pos.y - b.y) - Math.hypot(q.pos.x - b.x, q.pos.y - b.y))[0];
    const dMe = Math.hypot(me.x - b.x, me.y - b.y) - b.size / 2;
    if (food) (b.after = "wisp"), (b.target = food.id);
    else if (this.h.shardOpen() || dMe <= G.short) (b.after = "rook"), (b.target = -1);
    else (b.after = "fire"), (b.target = -1);
    if (b.after !== "rook") b.eye = -1;
    const rooted = this.tick < b.rootTill;
    if (b.after === "wisp" && food) {
      if (Math.hypot(food.pos.x - b.x, food.pos.y - b.y) <= b.size / 2 + G.reach) return this.eat(b, food);
      if (!rooted) this.walk(b, food.pos.x, food.pos.y);
      else this.turnTo(b, food.pos.x, food.pos.y);
      return;
    }
    if (b.after === "fire") {
      if (!atFire && !rooted) this.walk(b, bx, by);
      return;
    }
    // Him: run 4's eye. Near enough and facing him, it turns, then holds; a glowing shard in its cone is the loss.
    const E = G.eye, off = Math.abs(this.angleOff(b, me.x, me.y));
    if (b.eye < 0) {
      if (dMe > E.range || off > E.aim) return rooted ? this.turnTo(b, me.x, me.y) : this.walk(b, me.x, me.y, E.range * 0.8);
      b.eye = 0;
    }
    b.eye++;
    this.turnTo(b, me.x, me.y, E.track);
    if (b.eye <= E.ticks) return;
    if (b.eye > E.ticks + E.hold) return void (b.eye = -1);
    // A covered shard is what it came for (nothing brighter left), so it catches as the open one does.
    if (this.angleOff(b, me.x, me.y) <= E.cone && dMe <= E.range + E.slack) this.lose();
  }

  private eat(b: Body, w: Wisp) {
    const g = this.h.game, G = F();
    g.away.set(w.id, 1e9);
    w.target = null;
    for (const p of g.players) if (p.action.kind === "staff" && p.action.wisp === w.id) p.action = { kind: "idle" };
    b.meals = (b.meals ?? 0) + 1;
    if (this.h.frosted.has(w.id)) (b.rootTill = this.tick + secs(G.root)), (b.frostAt = this.tick);
    else b.bars = Math.min(b.max, b.bars + 1);
    this.h.frosted.delete(w.id), this.h.ember.delete(w.id);
  }

  /** Is he behind it and near enough to strike: 2 (a tap strikes), 1 (near, not behind), 0. */
  strikable(b: Body): 0 | 1 | 2 {
    const W = OFFSPRING.wound, me = this.h.rookPos();
    if (b.dead >= 0 || b.gone || this.end) return 0;
    const d = Math.hypot(me.x - b.x, me.y - b.y) - b.size / 2;
    if (d > W.near) return 0;
    return this.angleOff(b, me.x, me.y) >= W.behind ? 2 : 1;
  }

  /** A tap on its back. The charge spends a use; the trick takes three bars; at the fire the last bar kills. True: it struck. */
  strike(): boolean {
    const G = F(), b = this.bodies.filter((o) => this.strikable(o) === 2).sort((p, q) => this.dist(p) - this.dist(q))[0];
    if (!b) return false;
    const ch = this.h.charge();
    if (ch) this.h.spend();
    const trick = ch === "fire" && this.tick - b.frostAt <= secs(G.trick);
    const take = trick ? G.trickBars : 1;
    if (ch === "frost") b.frozenTill = this.tick + secs(G.freeze);
    const [bx, by] = EGG.brazier, atFire = Math.hypot(bx - b.x, by - b.y) <= b.size / 2 + G.fireReach;
    const torn = Math.min(take, b.bars);
    if (atFire && b.bars - take <= 0) (b.dead = this.tick), (b.bars = 0);
    else b.bars = Math.max(0, b.bars - take);
    if (b.dead < 0) this.tear(b, torn);
    b.eye = -1;
    return true;
  }

  /** Lights torn out of it: they drop loose by him, awake, out of the lights it has eaten. */
  private tear(b: Body, n: number) {
    const g = this.h.game, me = this.h.rookPos();
    const spare = this.h.spare();
    for (let k = 0; k < n && k < spare.length; k++) {
      const w = g.wisps[spare[k]!]!, a = Math.atan2(me.y - b.y, me.x - b.x) + (k - (n - 1) / 2) * 0.7;
      const at = pt(Math.round(me.x - Math.cos(a) * 1.5), Math.round(me.y - Math.sin(a) * 1.5));
      g.away.delete(w.id);
      w.pos = w.prev = g.board.passable(at, Mover.Walker) ? at : pt(me.x, me.y);
      w.target = null;
      w.holder = null;
    }
  }

  /** The loss: the shard's light is taken, they drink the fire, the lights fade, and they go. */
  lose() {
    if (this.end) return;
    this.end = "lost";
    this.endAt = this.tick;
    this.h.sap();
    this.h.fire = 0;
    const g = this.h.game;
    for (const w of g.wisps) if (!g.away.has(w.id) && inCamp(w.pos)) g.away.set(w.id, 1e9);
    for (const b of this.bodies) b.gone = true;
  }

  private dist(b: Body) {
    const me = this.h.rookPos();
    return Math.hypot(me.x - b.x, me.y - b.y);
  }

  /** Degrees between its facing and the way to (x, y). */
  private angleOff(b: Body, x: number, y: number) {
    let off = Math.atan2(y - b.y, x - b.x) - b.face;
    while (off > Math.PI) off -= 2 * Math.PI;
    while (off < -Math.PI) off += 2 * Math.PI;
    return (Math.abs(off) * 180) / Math.PI;
  }

  private turnTo(b: Body, x: number, y: number, maxDeg = F().turn) {
    let off = Math.atan2(y - b.y, x - b.x) - b.face;
    while (off > Math.PI) off -= 2 * Math.PI;
    while (off < -Math.PI) off += 2 * Math.PI;
    const m = (maxDeg * Math.PI) / 180;
    b.face += Math.max(-m, Math.min(m, off));
  }

  /** It turns to face where it is going before it goes, as run 4's does; it stops `stop` tiles short (from its edge). */
  private walk(b: Body, x: number, y: number, stop = 0) {
    const G = F();
    this.turnTo(b, x, y);
    if (this.angleOff(b, x, y) > 45) return;
    const d = Math.hypot(x - b.x, y - b.y) - b.size / 2 - stop;
    if (d <= 0) return;
    const M = G.meals, pace = M.on ? Math.min(Math.max(G.speed, M.cap), G.speed + M.per * (b.meals ?? 0)) : G.speed;
    const s = Math.min(pace, d);
    b.x += Math.cos(b.face) * s;
    b.y += Math.sin(b.face) * s;
    // Never over the fire itself: it stands at the rim.
    const [bx, by] = EGG.brazier, fd = Math.hypot(b.x - bx, b.y - by), fmin = b.size / 2 + 1;
    if (fd > 0 && fd < fmin) (b.x = bx + ((b.x - bx) / fd) * fmin), (b.y = by + ((b.y - by) / fd) * fmin);
    // Kept apart from the other.
    for (const o of this.bodies) {
      if (o === b || o.dead >= 0 || o.gone) continue;
      const dx = b.x - o.x, dy = b.y - o.y, gap = Math.hypot(dx, dy), min = (b.size + o.size) / 2;
      if (gap > 0 && gap < min * 0.8) (b.x += (dx / gap) * (min * 0.8 - gap) * 0.5), (b.y += (dy / gap) * (min * 0.8 - gap) * 0.5);
    }
  }

  view(): FightView {
    const G = F();
    return {
      // A dead one shows while it comes apart (run 4's death ticks), then is gone.
      bodies: this.bodies.filter((b) => !b.gone && (b.dead < 0 || this.tick - b.dead <= OFFSPRING.death.ticks)).map((b) => {
        const s = this.strikable(b);
        return {
          slot: b.slot,
          x: Math.round(b.x * 100) / 100,
          y: Math.round(b.y * 100) / 100,
          face: Math.round(b.face * 1000) / 1000,
          size: b.size,
          bars: b.bars,
          max: b.max,
          ...(b.drinkAt >= 0 ? { drink: Math.round((1 - (b.drinkAt - this.tick) / secs(G.drink)) * 100) / 100 } : {}),
          ...(this.tick < b.rootTill ? { rooted: true as const } : {}),
          ...(this.tick < b.frozenTill ? { frozen: true as const } : {}),
          ...(s ? { strike: s } : {}),
          ...(b.eye > 0 ? { eye: Math.min(1, b.eye / G.eye.ticks), ...(b.eye > G.eye.ticks ? { gaze: true as const } : {}) } : {}),
          ...(b.dead >= 0 ? { dead: true as const } : {}),
        };
      }),
      ...(this.end ? { end: this.end } : {}),
    };
  }
}
