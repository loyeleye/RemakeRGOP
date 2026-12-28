// Life on the Myth Reel: the home splash flies over empty shrines, so a few of its shots get
// something happening in them. Offspring prowl Night Glade, lantern bugs drift over Fairy
// Glade, and on one shot a dawn and a dusk lamplighter (a Hard bot and a perfect one) play a real round,
// pulling their orbs in to the brazier. Everything here only feeds the renderer: nothing is sent
// anywhere, and it stops the moment a room opens.

import { Mover, Tile, pt, type Pt } from "../engine/board.js";
import { BOT_HARD, botCommand, type BotStyle } from "../engine/bot.js";
import { Game, TICK_MS, type GameOptions, type GameSnapshot } from "../engine/game.js";
import { shrineFor, type Shrine } from "../engine/maps.js";
import type { Flame } from "../engine/protocol.js";
import type { PowerSnapshot } from "../engine/powerups.js";

export type ReelLifeKind = "offspring" | "bugs" | "play";

export interface ReelFrame {
  prev: GameSnapshot | null;
  snap: GameSnapshot;
  t: number;
  /** Where the camera should look (tile coords), and how much closer than the whole-shrine view. */
  focus: { x: number; y: number };
  zoom: number;
}

/**
 * The gameplay shot: a Hard bot (dawn) against a perfect one (dusk). The perfect bot is Hard
 * with every slip taken out (never dawdles, never lapses into Medium play, never forgets the
 * team) and the tap-juggling trick that good players use.
 */
const REEL_BOTS: Record<number, BotStyle> = {
  1: BOT_HARD,
  2: { pushy: 3, sloppiness: 0, lapse: 0, coop: true, coopLapse: 0, taps: true },
};

const noPower = (): PowerSnapshot => ({
  tokens: [], walls: [], frozen: [], pulses: [], solar: [], chain: [], drift: [], flares: [], waves: [], coast: [], eyes: [], bugs: [], dark: null,
});

/** A walker that strolls tile paths to random spots, stopping now and then to look about. */
interface Prowler {
  path: Pt[];
  /** Tiles walked along `path`. */
  d: number;
  /** Standing still until this time (ms), its eye charging as it stares. */
  restUntil: number;
  restFrom: number;
  face: number;
  x: number;
  y: number;
}

const PROWL_SPEED = 1.1; // tiles a second: the walk clip's pace at 2.6 tiles wide
const BUG_COUNT = 10;
const PROWLERS = 3;
/** A reel shot's length in ticks (7 s), with one to spare. */
const SHOT_TICKS = 13;

function along(path: Pt[], d: number): { x: number; y: number; dx: number; dy: number } {
  let left = Math.max(0, d);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= len || i === path.length - 1) {
      const k = len ? Math.min(1, left / len) : 1;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y };
    }
    left -= len;
  }
  const p = path[path.length - 1]!;
  return { x: p.x, y: p.y, dx: 0, dy: 0 };
}

function pathLength(path: Pt[]) {
  let n = 0;
  for (let i = 1; i < path.length; i++) n += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
  return n;
}

export class ReelLife {
  private base: GameSnapshot;
  private walkable: Pt[] = [];
  private prowlers: Prowler[] = [];
  private bugSeeds: { r: number; speed: number; phase: number; wobble: number; drift: number }[] = [];
  /** The gameplay shot's round, tick by tick, and the tick its shot starts at. */
  private round: GameSnapshot[] = [];
  private from = 4;
  private origin = 0;
  private last = 0;

  constructor(readonly kind: ReelLifeKind, readonly shrine: Shrine, empty: GameSnapshot) {
    this.base = empty;
    const b = shrine.board;
    const c = b.center;
    if (kind === "offspring") {
      for (let y = 0; y < b.height; y++)
        for (let x = 0; x < b.width; x++) {
          const p = pt(x, y);
          // Open ground in the clearing round the brazier, a few tiles off it, and clear of trees and
          // boulders (Night Wood's canopies would hide an offspring under them).
          const d = Math.hypot(x - c.x, y - c.y);
          if (!b.passable(p, Mover.Walker) || b.tile(p) === Tile.Brazier || d <= 3 || d > 11) continue;
          let clear = true;
          for (let dy = -2; dy <= 2 && clear; dy++) for (let dx = -2; dx <= 2; dx++) if (b.tile(pt(x + dx, y + dy)) === Tile.Rock) (clear = false);
          if (clear) this.walkable.push(p);
        }
      for (let i = 0; i < PROWLERS && this.walkable.length; i++) {
        const s = this.walkable[Math.floor(Math.random() * this.walkable.length)]!;
        this.prowlers.push({ path: [s], d: 0, restUntil: 0, restFrom: 0, face: Math.random() * Math.PI * 2, x: s.x, y: s.y });
      }
    }
    if (kind === "bugs") {
      const reach = Math.min(b.width, b.height) / 2;
      for (let i = 0; i < BUG_COUNT; i++)
        this.bugSeeds.push({
          r: reach * (0.12 + 0.24 * ((i * 0.618) % 1)),
          speed: (0.16 + 0.1 * ((i * 0.37) % 1)) * (i % 2 ? 1 : -1),
          phase: (i / BUG_COUNT) * Math.PI * 2,
          wobble: 0.6 + (i % 3) * 0.5,
          drift: 0.5 + ((i * 0.29) % 1),
        });
    }
  }

  frame(now: number): ReelFrame {
    const dt = this.last ? Math.min(100, now - this.last) : 0;
    this.last = now;
    if (this.kind === "play") return this.play(now);
    const power = noPower();
    if (this.kind === "offspring") {
      this.prowlers.forEach((p, i) => {
        this.prowl(p, now, dt);
        const back = along(p.path, p.d - PROWL_SPEED * (TICK_MS / 1000));
        const moving = now >= p.restUntil && p.d < pathLength(p.path);
        // Awake and hunting: it walks when it moved; stopped, it stares, its eye charging red.
        const staring = now < p.restUntil;
        const warnLeft = staring ? 5 * Math.max(0, (p.restUntil - now) / (p.restUntil - p.restFrom)) : 0;
        power.eyes.push({ id: i, guild: i % 2, x: p.x, y: p.y, px: moving ? back.x : p.x, py: moving ? back.y : p.y, wake: 0, left: 99, warn: staring ? 0 : null, warnLeft, face: p.face });
      });
    }
    if (this.kind === "bugs") {
      const c = this.shrine.board.center;
      const at = (s: (typeof this.bugSeeds)[number], ms: number) => {
        const k = ms / 1000;
        const a = s.phase + k * s.speed;
        const r = s.r + Math.sin(k * s.drift + s.phase) * s.wobble * 1.5;
        return { x: c.x + Math.cos(a) * r + Math.sin(k * 0.7 * s.drift) * s.wobble, y: c.y + Math.sin(a) * r + Math.cos(k * 0.5 * s.drift) * s.wobble };
      };
      this.bugSeeds.forEach((s, i) => {
        const p = at(s, now), q = at(s, now - TICK_MS);
        power.bugs.push({ id: i, guild: i % 2, x: p.x, y: p.y, px: q.x, py: q.y, wisp: -1, carrying: false });
      });
    }
    const snap = { ...this.base, power };
    // Night Glade: the camera stays on the first offspring (they keep to open ground, off any canopies).
    // Fairy Glade: in close on the brazier, where the bugs circle.
    const lead = this.prowlers[0];
    const c = this.shrine.board.center;
    const focus = lead ? { x: lead.x + 0.5, y: lead.y + 0.5 } : { x: c.x + 0.5, y: c.y + 0.5 };
    // t = 1 with prev set: the renderer draws each at (x, y) and reads its heading from (px, py).
    return { prev: this.base, snap, t: 1, focus, zoom: lead ? 2.8 : 2.6 };
  }

  private prowl(p: Prowler, now: number, dt: number) {
    if (now < p.restUntil) return;
    const len = pathLength(p.path);
    if (p.d >= len) {
      // Arrived: look about a while, then pick somewhere new.
      if (p.path.length > 1) {
        p.restFrom = now;
        p.restUntil = now + 1800 + Math.random() * 1600;
        p.path = [p.path[p.path.length - 1]!];
        p.d = 0;
        return;
      }
      const from = pt(Math.round(p.x), Math.round(p.y));
      for (let tries = 0; tries < 6; tries++) {
        const to = this.walkable[Math.floor(Math.random() * this.walkable.length)]!;
        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        if (dist < 4 || dist > 14) continue;
        const path = this.shrine.board.walkPath(from, to);
        if (path.length < 3) continue;
        p.path = [from, ...path.filter((q) => !(q.x === from.x && q.y === from.y))];
        p.d = 0;
        break;
      }
      return;
    }
    p.d = Math.min(len, p.d + PROWL_SPEED * (dt / 1000));
    const s = along(p.path, p.d);
    p.x = s.x;
    p.y = s.y;
    if (s.dx || s.dy) p.face = Math.atan2(s.dy, s.dx);
  }

  /**
   * The gameplay shot: a real round between the two bots. The whole round is played out first,
   * then the shot shows the stretch of it where the most orbs go in.
   */
  private play(now: number): ReelFrame {
    if (!this.round.length) {
      const g = new Game(this.shrine, [
        { id: 1, guild: 0, name: "Dawn" },
        { id: 2, guild: 1, name: "Dusk" },
      ], (Math.random() * 1e9) | 0);
      this.round.push(g.snapshot());
      while (!g.finished) {
        for (const p of g.players) {
          const cmd = botCommand(g, p.id, REEL_BOTS[p.id]!);
          if (cmd) g.command(p.id, cmd);
        }
        g.step();
        this.round.push(g.snapshot());
      }
      const total = (k: number) => this.round[k]!.scores.reduce((a, b) => a + b, 0);
      let best = 0;
      for (let w = 4; w + SHOT_TICKS < this.round.length; w++) {
        // Banks in the shot, not in its first or last second.
        const n = total(w + SHOT_TICKS - 2) - total(w + 2);
        if (n > best) (best = n), (this.from = w);
      }
      this.origin = now;
    }
    const k = (now - this.origin) / TICK_MS;
    const i = Math.min(this.round.length - 1, this.from + 1 + Math.floor(k));
    const t = k - Math.floor(k);
    const snap = this.round[i]!;
    const prev = this.round[i - 1]!;
    const ps = snap.players;
    const c = this.shrine.board.center;
    const focus = ps.length
      ? { x: ps.reduce((n, p) => n + p.px + (p.x - p.px) * t, 0) / ps.length + 0.5, y: ps.reduce((n, p) => n + p.py + (p.y - p.py) * t, 0) / ps.length + 0.5 }
      : { x: c.x + 0.5, y: c.y + 0.5 };
    return { prev, snap, t, focus, zoom: 2.5 };
  }
}

export interface FilmRound {
  shrine: string;
  seed: number;
  /** Bots on each side. */
  each: number;
  ticks: number;
  opts?: GameOptions;
  /** The flame on each side's staffs (amber if not given). */
  flames?: [Flame, Flame];
}

/**
 * A real round of any match type between Hard bots, for filming (tools/menu-capture.cjs). The same
 * request always plays the same round, so a stretch of it can be picked first and filmed later.
 */
export function filmRound(r: FilmRound): { shrine: Shrine; snaps: GameSnapshot[]; flames: Map<number, Flame> } {
  const shrine = shrineFor(r.shrine, 2, r.seed);
  const seats = Array.from({ length: r.each * 2 }, (_, i) => ({ id: i + 1, guild: (i % 2) as 0 | 1, name: "" }));
  const g = new Game(shrine, seats, r.seed, undefined, { roundTicks: 2000, ...r.opts });
  let n = r.seed >>> 0;
  const rand = () => {
    // mulberry32
    n = (n + 0x6d2b79f5) >>> 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const snaps = [g.snapshot()];
  while (!g.finished && snaps.length < r.ticks) {
    for (const p of g.players) {
      const cmd = botCommand(g, p.id, { ...BOT_HARD, lapse: 0, coopLapse: 0 }, rand);
      if (cmd) g.command(p.id, cmd);
    }
    g.step();
    snaps.push(g.snapshot());
  }
  return { shrine, snaps, flames: new Map(r.flames ? seats.map((p) => [p.id, r.flames![p.guild]]) : []) };
}
