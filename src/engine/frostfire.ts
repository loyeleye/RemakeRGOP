// Fire and ice stones (the map earned by winning the open walk's hidden fight; working id "frostfire").
//
// The brazier stands on an island in a ring of water, inside a ring of something that burns (Tile.Hedge to the rules:
// it stops feet, wisps and sight). A fire stone and an ice stone stand on each side. East and west are awake together,
// then north and south. Waiting by an awake stone charges the next few pulls and pushes:
//   fire: a burning wisp that comes up against the ring burns a small gap in it. It also melts ice and frees trapped wisps.
//   ice:  a frosted wisp pulled over water freezes a path that lamplighters can walk on.
// Now and then the whole lake freezes for a few seconds.

import { Board, Tile, pt, type Pt } from "./board.js";

export type Element = "fire" | "ice";

/** All lengths in ticks (600 ms) unless they say otherwise. */
export const FROSTFIRE = {
  /** How long one pair of sides is awake, and how long before the change the next pair starts to glow. */
  turn: 42,
  turnWarn: 8,
  /** Standing by a stone this long charges you, for this many pulls or pushes. */
  charge: 3,
  uses: 5,
  /** How long a wisp keeps the fire or frost a staff gave it. */
  carry: 25,
  /** A frozen path lasts this long, and it thins for the last few of them. */
  ice: 33,
  iceWarn: 6,
  /** A burnt gap is 2 to 5 tiles long, opens a tile a tick, and grows back this long after. */
  burn: [2, 5],
  regrow: 50,
  regrowWarn: 6,
  /** The cold snap: its first tick, how often it comes, how long it lasts and how long the frost creeps in before it. */
  snapFirst: 65,
  snapEvery: 80,
  snap: 17,
  snapWarn: 8,
  /** A freed wisp that is banked turns up trapped somewhere else after this long. */
  trapAgain: 20,
} as const;

/** The gimmick as a map gives it: stones and traps as offsets from the brazier. */
export interface FrostfirePlan {
  stones: { at: [number, number]; kind: Element; pair: 0 | 1 }[];
  /** Where a wisp can be trapped: in a block of ice on the lake, or in a tangle on land. */
  traps: { at: [number, number]; kind: "block" | "tangle" }[];
  /** How many wisps are trapped at once. */
  trapped: number;
}

/**
 * Which set of stones is awake on this tick, and how many ticks until it changes. 0: east and west, 1: north and south;
 * on the three-guild board, 0: by the starts, 1: midway between them.
 */
export function stoneTurn(tick: number) {
  return { pair: (Math.floor(tick / FROSTFIRE.turn) % 2) as 0 | 1, left: FROSTFIRE.turn - (tick % FROSTFIRE.turn) };
}

/** The cold snap on this tick: ticks until it starts (while the frost creeps in) or ticks left of it, or null. */
export function snapAt(tick: number): { in: number; left: number } | null {
  const t = tick - FROSTFIRE.snapFirst + FROSTFIRE.snapWarn;
  if (t < 0) return null;
  const k = t % FROSTFIRE.snapEvery;
  if (k < FROSTFIRE.snapWarn) return { in: FROSTFIRE.snapWarn - k, left: 0 };
  const left = FROSTFIRE.snap - (k - FROSTFIRE.snapWarn);
  return left > 0 ? { in: 0, left } : null;
}

/** What a client is told each tick. */
export interface FrostfireView {
  /** Frozen water: tile, ticks left. */
  ice: number[];
  /** Burnt ring tiles: tile, ticks until it grows back. */
  burnt: number[];
  /** Tiles that caught fire on this tick. */
  lit: number[];
  /** Lamplighters with a charge: id, element, pulls left. */
  charges: [number, Element, number][];
  /** Lamplighters taking a charge: id, element, ticks stood. */
  taking: [number, Element, number][];
  /** Wisps burning or frosted: id, element, ticks left. */
  wisps: [number, Element, number][];
  /** Trapped wisps: id, which of the plan's traps holds it. */
  trapped: [number, number][];
  /** Freed wisps nobody has taken yet. */
  loose: number[];
}

interface Walker { heldUntil: number; id: number; pos: Pt; moved: boolean; path: Pt[]; pathGoal: Pt | null }
interface Light { id: number; pos: Pt; frozen: number; touched: boolean; skate: Pt | null; target: Pt | null }

const near = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Frostfire {
  readonly stones: { pos: Pt; kind: Element; pair: 0 | 1 }[];
  readonly traps: { pos: Pt; kind: "block" | "tangle" }[];
  /** Every tile of the ring, burnt or not, and every tile of water, frozen or not. */
  readonly ring: number[] = [];
  readonly lake: number[] = [];
  readonly charges = new Map<number, { kind: Element; uses: number }>();
  readonly taking = new Map<number, { kind: Element; n: number }>();
  readonly lit = new Map<number, { kind: Element; until: number }>();
  /** Trapped wisps and the trap each is in. */
  readonly trapped = new Map<number, number>();
  /** Freed, and not taken by a guild yet. */
  readonly loose = new Set<number>();
  /** The wisps that turn up trapped. */
  readonly strays = new Set<number>();
  private iceUntil = new Map<number, number>();
  private burnt = new Map<number, number>();
  private fires: { at: number; n: number; from: number }[] = [];
  private caught: number[] = [];
  /** The wisp each staff had hold of on the last tick. */
  private grip = new Map<number, { wisp: number; tick: number }>();

  constructor(private board: Board, plan: FrostfirePlan, private int: (n: number) => number) {
    const c = board.center, at = ([x, y]: [number, number]) => pt(c.x + x, c.y + y);
    this.stones = plan.stones.map((s) => ({ ...s, pos: at(s.at) }));
    this.traps = plan.traps.map((t) => ({ kind: t.kind, pos: at(t.at) }));
    board.tiles.forEach((t, i) => (t === Tile.Hedge ? this.ring.push(i) : t === Tile.Water && this.lake.push(i)));
  }

  private i(p: Pt) {
    return p.y * this.board.width + p.x;
  }
  private p(i: number) {
    return pt(i % this.board.width, Math.floor(i / this.board.width));
  }

  awake(pair: 0 | 1, tick: number) {
    return stoneTurn(tick).pair === pair;
  }

  /** An empty trap for a stray, or null if every one is taken. */
  trapFor(id: number): Pt | null {
    const used = new Set(this.trapped.values());
    const free = this.traps.map((_, k) => k).filter((k) => !used.has(k));
    if (!free.length) return null;
    const k = free[this.int(free.length)]!;
    this.trapped.set(id, k);
    this.loose.delete(id);
    this.lit.delete(id);
    return this.traps[k]!.pos;
  }

  /** A staff has hold of a wisp this tick. Taking hold of one afresh spends a charge on it. */
  gripped(player: number, wisp: number, tick: number) {
    const had = this.grip.get(player);
    this.grip.set(player, { wisp, tick });
    if (had && had.wisp === wisp && had.tick >= tick - 1) return;
    const c = this.charges.get(player);
    if (!c) return;
    const on = this.lit.get(wisp);
    if (on?.kind === c.kind && on.until > tick) return;
    this.lit.set(wisp, { kind: c.kind, until: tick + FROSTFIRE.carry });
    if (--c.uses <= 0) this.charges.delete(player);
  }

  /** After everyone has moved. `free` lets a trapped wisp go. */
  tick(tick: number, players: Walker[], wisps: Light[], free: (id: number) => void) {
    this.caught = [];
    this.takeCharges(tick, players);
    for (const [id, e] of this.lit) if (e.until <= tick) this.lit.delete(id);
    let changed = false;
    const snap = snapAt(tick);
    if (snap && !snap.in) for (const i of this.lake) changed = this.freeze(i, tick + snap.left, tick, snap.left === FROSTFIRE.snap) || changed;
    for (const w of wisps) {
      const e = this.lit.get(w.id);
      if (!e) continue;
      if (e.kind === "ice") {
        // Only on the end of a staff: let go, it slides to the end of its path and stops there.
        if (w.touched) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) changed = this.freeze(this.i(pt(w.pos.x + dx, w.pos.y + dy)), tick + FROSTFIRE.ice, tick) || changed;
        continue;
      }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) changed = this.melt(this.i(pt(w.pos.x + dx, w.pos.y + dy))) || changed;
      for (const [id, k] of this.trapped)
        if (near(this.traps[k]!.pos, w.pos)) {
          this.trapped.delete(id);
          this.loose.add(id);
          free(id);
        }
      const hit = this.ring.find((i) => !this.burnt.has(i) && near(this.p(i), w.pos));
      if (hit === undefined) continue;
      // It burns from the side the wisp came up against, and that is the end of the wisp's fire.
      const c = this.board.center, [lo, hi] = FROSTFIRE.burn;
      this.fires.push({ at: Math.atan2(w.pos.y - c.y, w.pos.x - c.x), n: lo + this.int(hi - lo + 1), from: tick });
      this.lit.delete(w.id);
    }
    changed = this.burn(tick) || changed;
    const on = new Set([...players, ...wisps].map((o) => this.i(o.pos)));
    for (const [i, until] of this.burnt) {
      // It never grows back through anybody.
      if (until > tick || on.has(i)) continue;
      this.burnt.delete(i);
      this.board.tiles[i] = Tile.Hedge;
      changed = true;
    }
    for (const [i, until] of this.iceUntil) if (until <= tick) changed = this.melt(i) || changed;
    if (!changed) return;
    this.board.version++;
    this.ashore(players);
  }

  private takeCharges(tick: number, players: Walker[]) {
    for (const p of players) {
      const s = p.moved || p.heldUntil > tick ? undefined : this.stones.find((s) => this.awake(s.pair, tick) && near(s.pos, p.pos));
      const c = s && this.charges.get(p.id);
      if (!s || (c && c.kind === s.kind && c.uses === FROSTFIRE.uses)) {
        this.taking.delete(p.id);
        continue;
      }
      const t = this.taking.get(p.id), n = t?.kind === s.kind ? t.n + 1 : 1;
      if (n < FROSTFIRE.charge) this.taking.set(p.id, { kind: s.kind, n });
      else {
        this.taking.delete(p.id);
        this.charges.set(p.id, { kind: s.kind, uses: FROSTFIRE.uses });
      }
    }
  }

  /** Freezes a tile of open water, or keeps it frozen for longer. In a cold snap, a hole fire has made stays open. */
  private freeze(i: number, until: number, tick: number, start = true): boolean {
    const t = this.board.tiles[i];
    if (t === Tile.Rime && this.iceUntil.has(i)) {
      if (until > this.iceUntil.get(i)!) this.iceUntil.set(i, until);
      return false;
    }
    if (t !== Tile.Water || !start || until <= tick) return false;
    this.board.tiles[i] = Tile.Rime;
    this.iceUntil.set(i, until);
    return true;
  }

  private melt(i: number): boolean {
    if (!this.iceUntil.delete(i)) return false;
    this.board.tiles[i] = Tile.Water;
    return true;
  }

  /** Fires run along the ring from where they caught, a tile a tick, and always burn right through it. */
  private burn(tick: number): boolean {
    const c = this.board.center;
    let any = false;
    this.fires = this.fires.filter((f) => {
      const long = Math.min(f.n, tick - f.from + 1);
      for (const i of this.ring) {
        if (this.burnt.has(i)) continue;
        const p = this.p(i), r = Math.hypot(p.x - c.x, p.y - c.y);
        if (Math.abs(turnTo(f.at, Math.atan2(p.y - c.y, p.x - c.x))) * r > long / 2 + 0.25) continue;
        this.burnt.set(i, tick + FROSTFIRE.regrow);
        this.board.tiles[i] = Tile.Floor;
        this.caught.push(i);
        any = true;
      }
      return long < f.n;
    });
    return any;
  }

  /** Whoever the ice has melted under floats to the nearest dry ground, the brazier's side if it is a tie. */
  private ashore(players: Walker[]) {
    const b = this.board, c = b.center;
    for (const p of players) {
      if (b.tile(p.pos) !== Tile.Water) continue;
      let best: Pt | null = null, far = Infinity;
      for (let y = 0; y < b.height; y++)
        for (let x = 0; x < b.width; x++) {
          if (b.tiles[y * b.width + x] !== Tile.Floor) continue;
          const d = Math.hypot(x - p.pos.x, y - p.pos.y) + Math.hypot(x - c.x, y - c.y) * 1e-4;
          if (d < far) (far = d), (best = pt(x, y));
        }
      if (best) p.pos = best;
      // Its way on no longer starts under its feet.
      p.path = [];
      p.pathGoal = null;
    }
  }

  view(tick: number): FrostfireView {
    return {
      ice: [...this.iceUntil].flatMap(([i, u]) => [i, u - tick]),
      burnt: [...this.burnt].flatMap(([i, u]) => [i, Math.max(0, u - tick)]),
      lit: this.caught,
      charges: [...this.charges].map(([id, c]) => [id, c.kind, c.uses]),
      taking: [...this.taking].map(([id, c]) => [id, c.kind, c.n]),
      wisps: [...this.lit].map(([id, e]) => [id, e.kind, e.until - tick]),
      trapped: [...this.trapped],
      loose: [...this.loose],
    };
  }
}
