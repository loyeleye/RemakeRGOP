// Bramble Mere's nightshade children (Ladi, 2 Jan): what is left of some children, still at play in the wood. A few at a
// time play by the stones: in a ring, running, or jumping. Just before the lake freezes, one for each guild circles the
// brazier. They touch nobody and stop nothing. A wisp on the move near one is the end of it.

import { Board, Tile, pt, type Pt } from "./board.js";
import { snapAt } from "./frostfire.js";

/** Lengths in ticks (600 ms), distances in tiles. */
export const KIDS = {
  /** How many groups play by the stones at once, how long a group stays and how long until the next one. */
  groups: 2,
  stay: [26, 42],
  gap: [5, 11],
  /** How far in from the board's trees they play. */
  edge: 3.6,
  /** A moving wisp this close puts one out. Round the brazier, where wisps are always coming in, it has to go through one. */
  reach: 1.8,
  through: 0.9,
  /** A group doesn't turn up with a wisp or a lamplighter this close. */
  shy: 3.2,
  /** Round the brazier: how far out, from how long before a freeze to how long after it starts. */
  brazier: 3.1,
  before: 7,
  after: 3,
} as const;

export const KID_GAMES = ["ring", "run", "jump", "brazier"] as const;
export type KidGame = (typeof KID_GAMES)[number];

/** What a client is told each tick, in tenths of a tile. */
export interface KidsView {
  /** id, x, y, which of KID_GAMES. */
  kids: [number, number, number, number][];
  /** Put out by a wisp on this tick: id, x, y. (One that is merely gone has left.) */
  faded: [number, number, number][];
}

interface Kid { id: number; x: number; y: number; slot: number }
interface Group { game: KidGame; kids: Kid[]; size: number; from: number; until: number; /** Where they play: a middle, or an angle round the brazier. */ at: Pt; angle: number; way: 1 | -1 }
interface Light { pos: Pt; prev: Pt }

/** How far p is from the line a to b. */
function gap(p: { x: number; y: number }, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

export class ShadeKids {
  private groups: Group[] = [];
  private faded: KidsView["faded"] = [];
  private next: number[];
  private ids = 0;
  /** Angles round the brazier with room to play, by the stones. */
  private spots: number[] = [];
  private r: number;
  /** How far from the brazier they play by the stones. */
  private out: number;

  /** `seed` is theirs alone, so they change nothing else in a round. */
  constructor(private board: Board, stones: Pt[], private guilds: number, seed: number) {
    this.r = seed >>> 0 || 1;
    const c = board.center;
    this.out = c.x - KIDS.edge;
    for (const s of stones)
      for (const turn of [-0.2, 0, 0.2]) {
        const a = Math.atan2(s.y - c.y, s.x - c.x) + turn, m = this.place(a, this.out);
        if (this.open(m.x, m.y)) this.spots.push(a);
      }
    this.next = Array.from({ length: KIDS.groups }, (_, k) => 4 + k * 9);
  }

  private rand() {
    this.r = (Math.imul(this.r, 1664525) + 1013904223) >>> 0;
    return this.r / 4294967296;
  }
  private between([lo, hi]: readonly [number, number] | readonly number[]) {
    return lo! + Math.floor(this.rand() * (hi! - lo! + 1));
  }
  private place(a: number, r: number) {
    const c = this.board.center;
    return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
  }
  private open(x: number, y: number) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (this.board.tile(pt(Math.round(x) + dx, Math.round(y) + dy)) !== Tile.Floor) return false;
    return true;
  }

  private start(tick: number, near: Pt[]): Group | null {
    const free = this.spots.filter((a) => {
      const m = this.place(a, this.out);
      return near.every((p) => Math.hypot(p.x - m.x, p.y - m.y) > KIDS.shy) && this.groups.every((g) => g.game === "brazier" || Math.hypot(g.at.x - m.x, g.at.y - m.y) > 9);
    });
    if (!free.length) return null;
    const angle = free[Math.floor(this.rand() * free.length)]!, m = this.place(angle, this.out), game = KID_GAMES[Math.floor(this.rand() * 3)]!;
    const size = game === "ring" ? 4 : game === "run" ? 3 : 2;
    return this.group(game, size, tick, tick + this.between(KIDS.stay), m, angle);
  }

  private group(game: KidGame, size: number, from: number, until: number, at: Pt, angle: number): Group {
    const g: Group = { game, size, from, until, at, angle, way: this.rand() < 0.5 ? 1 : -1, kids: [] };
    for (let slot = 0; slot < size; slot++) g.kids.push({ id: ++this.ids, x: at.x, y: at.y, slot });
    this.move(g, from);
    return g;
  }

  private move(g: Group, tick: number) {
    const t = tick - g.from;
    for (const k of g.kids) {
      if (g.game === "ring" || g.game === "brazier") {
        // Round and round, hand in hand.
        const r = g.game === "ring" ? 1.35 : KIDS.brazier, a = g.angle + (k.slot / g.size) * Math.PI * 2 + g.way * t * (g.game === "ring" ? 0.5 : 0.42);
        (k.x = g.at.x + Math.cos(a) * r), (k.y = g.at.y + Math.sin(a) * r);
      } else if (g.game === "run") {
        // One after another along the edge of the trees, a little way and back.
        const s = t * 0.085 - k.slot * 0.085, swing = Math.abs(((s + 100) % 0.68) - 0.34) - 0.17, p = this.place(g.angle + g.way * swing, this.out + 0.5 * Math.sin(t * 0.9 + k.slot * 2));
        (k.x = p.x), (k.y = p.y);
      } else {
        // Two side by side, turning about each other now and then.
        const a = g.angle + Math.floor(t / 6) * 0.7 * g.way + k.slot * Math.PI;
        (k.x = g.at.x + Math.cos(a) * 0.75), (k.y = g.at.y + Math.sin(a) * 0.75);
      }
    }
  }

  tick(tick: number, players: { pos: Pt }[], wisps: Light[]) {
    this.faded = [];
    for (const g of this.groups) this.move(g, tick);
    const snap = snapAt(tick), ring = this.groups.find((g) => g.game === "brazier");
    if (snap?.in && snap.in <= KIDS.before && !ring && !this.ringed) {
      this.ringed = true;
      this.groups.push(this.group("brazier", this.guilds, tick, tick + snap.in + KIDS.after, this.board.center, this.rand() * 6.28));
    }
    if (!snap?.in) this.ringed = false;
    this.groups = this.groups.filter((g) => g.until > tick && g.kids.length);
    for (let k = 0; k < this.next.length; k++) {
      if (this.next[k]! > tick || this.groups.filter((g) => g.game !== "brazier").length >= KIDS.groups) continue;
      const g = this.start(tick, [...players, ...wisps].map((o) => o.pos));
      if (!g) break;
      this.groups.push(g);
      this.next[k] = g.until + this.between(KIDS.gap);
    }
    for (const w of wisps) {
      if (w.pos.x === w.prev.x && w.pos.y === w.prev.y) continue;
      for (const g of this.groups)
        g.kids = g.kids.filter((k) => {
          if (gap(k, w.prev, w.pos) > (g.game === "brazier" ? KIDS.through : KIDS.reach)) return true;
          this.faded.push([k.id, Math.round(k.x * 10), Math.round(k.y * 10)]);
          return false;
        });
    }
  }
  /** This freeze's ring has been out already. */
  private ringed = false;

  view(): KidsView {
    return { kids: this.groups.flatMap((g) => g.kids.map((k) => [k.id, Math.round(k.x * 10), Math.round(k.y * 10), KID_GAMES.indexOf(g.game)] as [number, number, number, number])), faded: this.faded };
  }
}

/**
 * What the children do to whoever is caught in the dark (Ladi, 2 Jan): while Darkness is on, a couple of seconds out of
 * the light and they shut you in a block of ice. It melts by itself after a while. A burning wisp, or using Solar in there, breaks it at once.
 */
export const ICE_BLOCK = {
  /** Ticks in the dark (just over two seconds), and how many of them have gone by when you hear them. */
  dark: 4,
  heard: 2,
  /** How long the ice lasts if the host hasn't said, in seconds, and what the host can pick. */
  seconds: 25,
  range: { min: 5, max: 60, step: 5 },
  /** Ticks after getting out before they can start on you again. */
  spare: 5,
  /** A burning wisp this close breaks it. */
  reach: 1,
  /** Warmth lost a tick in there while it is dark: a third of the usual, as the ice itself is the price (Ladi, 2 Jan). */
  drain: 5,
} as const;

/** What a client is told each tick. */
export interface IceBlockView {
  /** In the ice: who, and ticks left. */
  iced: [number, number][];
  /** Alone in the dark with the children close: who, and ticks left to get to a light. */
  heard: [number, number][];
  /** Out of it on this tick: who, and whether a wisp got them out (1) or it melted (0). */
  out: [number, 0 | 1 | 2][];
}

interface Caught { id: number; pos: Pt; heldUntil: number; solarUntil: number }

export class IceBlocks {
  readonly iced = new Map<number, number>();
  private dark = new Map<number, number>();
  private spare = new Map<number, number>();
  private out: IceBlockView["out"] = [];

  constructor(private ticks: number) {}

  /** After everyone has moved. `lit` is whether a spot has light, or null while it isn't dark. */
  tick(tick: number, players: Caught[], lit: ((p: Pt) => boolean) | null, fires: Pt[]) {
    this.out = [];
    for (const p of players) {
      const until = this.iced.get(p.id);
      if (until !== undefined) {
        const saved = fires.some((f) => Math.max(Math.abs(f.x - p.pos.x), Math.abs(f.y - p.pos.y)) <= ICE_BLOCK.reach);
        // Solar thaws whoever puts it on in there (Ladi, 2 Jan).
        const sun = p.solarUntil > tick;
        if (!saved && !sun && until > tick) continue;
        this.iced.delete(p.id);
        this.spare.set(p.id, tick + ICE_BLOCK.spare);
        this.out.push([p.id, sun ? 2 : saved ? 1 : 0]);
        p.heldUntil = 0;
      }
      if (!lit || lit(p.pos) || (this.spare.get(p.id) ?? 0) > tick) {
        this.dark.delete(p.id);
        continue;
      }
      const n = (this.dark.get(p.id) ?? 0) + 1;
      this.dark.set(p.id, n);
      if (n < ICE_BLOCK.dark) continue;
      this.dark.delete(p.id);
      this.iced.set(p.id, tick + this.ticks);
      p.heldUntil = tick + this.ticks;
    }
  }

  view(tick: number): IceBlockView | undefined {
    const heard = [...this.dark].filter(([, n]) => n >= ICE_BLOCK.heard).map(([id, n]): [number, number] => [id, ICE_BLOCK.dark - n]);
    if (!this.iced.size && !heard.length && !this.out.length) return undefined;
    return { iced: [...this.iced].map(([id, u]) => [id, u - tick]), heard, out: this.out };
  }
}
