// Life on the Myth Reel: the home splash flies over empty shrines, so a few of its shots get
// something happening in them. Offspring prowl the night glade, lantern bugs drift over the fairy
// ring, and on one shot a dawn and a dusk lamplighter (two practice bots) play a real round,
// pulling their orbs in to the brazier. Everything here only feeds the renderer: nothing is sent
// anywhere, and it stops the moment a room opens.

import { Mover, Tile, pt, type Pt } from "../engine/board.js";
import { botCommand, type BotStyle } from "../engine/bot.js";
import { Game, TICK_MS, type GameSnapshot } from "../engine/game.js";
import type { Shrine } from "../engine/maps.js";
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

/** Practice bots that pull and never shove, so the shot reads as the basic game. */
const REEL_BOT: BotStyle = { pushy: 0, sloppiness: 0.08 };

const noPower = (): PowerSnapshot => ({
  tokens: [], walls: [], frozen: [], pulses: [], solar: [], chain: [], drift: [], flares: [], tide: [], coast: [], eyes: [], bugs: [], dark: null,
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
  private game: Game | null = null;
  private prevSnap: GameSnapshot | null = null;
  private snap: GameSnapshot | null = null;
  private stepAt = 0;
  private last = 0;

  constructor(readonly kind: ReelLifeKind, readonly shrine: Shrine, empty: GameSnapshot) {
    this.base = empty;
    const b = shrine.board;
    const c = b.center;
    if (kind === "offspring") {
      for (let y = 0; y < b.height; y++)
        for (let x = 0; x < b.width; x++) {
          const p = pt(x, y);
          // Open ground a few tiles off the brazier, where an offspring has room to turn.
          if (b.passable(p, Mover.Walker) && b.tile(p) !== Tile.Brazier && Math.hypot(x - c.x, y - c.y) > 3) this.walkable.push(p);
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
          r: reach * (0.18 + 0.4 * ((i * 0.618) % 1)),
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
    // Night glade: the camera keeps to the first offspring. Fairy ring: in on the ring itself.
    const lead = this.prowlers[0];
    const c = this.shrine.board.center;
    const focus = lead ? { x: lead.x + 0.5, y: lead.y + 0.5 } : { x: c.x + 0.5, y: c.y + 0.5 };
    // t = 1 with prev set: the renderer draws each at (x, y) and reads its heading from (px, py).
    return { prev: this.base, snap, t: 1, focus, zoom: lead ? 2.4 : 1.7 };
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

  /** The gameplay shot: a real round between two pulling bots, stepped on the game's own clock. */
  private play(now: number): ReelFrame {
    if (!this.game || this.game.finished) {
      this.game = new Game(this.shrine, [
        { id: 1, guild: 0, name: "Dawn" },
        { id: 2, guild: 1, name: "Dusk" },
      ], (Math.random() * 1e9) | 0);
      // A few ticks in, so they're already on their way when the shot opens.
      for (let i = 0; i < 4; i++) this.tick();
      this.stepAt = now;
    }
    // Back after the rest of the reel: carry on from here, without racing to catch up.
    if (now - this.stepAt > TICK_MS * 3) this.stepAt = now - TICK_MS;
    while (now - this.stepAt >= TICK_MS) {
      this.tick();
      this.stepAt += TICK_MS;
    }
    const t = Math.min(1, (now - this.stepAt) / TICK_MS);
    const snap = this.snap!;
    const ps = snap.players;
    const c = this.shrine.board.center;
    const focus = ps.length
      ? { x: ps.reduce((n, p) => n + p.px + (p.x - p.px) * t, 0) / ps.length + 0.5, y: ps.reduce((n, p) => n + p.py + (p.y - p.py) * t, 0) / ps.length + 0.5 }
      : { x: c.x + 0.5, y: c.y + 0.5 };
    return { prev: this.prevSnap, snap, t, focus, zoom: 2.5 };
  }

  private tick() {
    const g = this.game!;
    for (const p of g.players) {
      const cmd = botCommand(g, p.id, REEL_BOT);
      if (cmd) g.command(p.id, cmd);
    }
    g.step();
    this.prevSnap = this.snap;
    this.snap = g.snapshot();
  }
}
