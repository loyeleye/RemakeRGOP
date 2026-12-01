// Arc 1 Part 2, run 5: the first wayside fire (engine/wayside.ts has the place and every dial). Dusk on
// the road: bank 12 before the glass runs out while the lit ground shrinks in from the board's sides
// toward the road and the brazier. The shard in his fist is open at the start: a lit pool round him and
// pulls of 6 tiles. Covered, he is dark and can't pull. The nightshades stand at the dark's edge and walk
// in with it; they never cross lit ground, and take hold only when he is dark (run 1's numbers and its
// three warmth marks). A wisp left resting in the dark dims, then sleeps, unseen, until his open pool
// wakes it. Fen and Solenne sit at the brazier and don't help; Fen turns to the nearest lit light. The
// glass running out, or his warmth, costs the fire and starts the round again. Nothing here is ruled.

import { Mover, pt, type Board, type Pt } from "../engine/board.js";
import { Game, TICK_MS, type Command, type GameSnapshot, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { RUN5, RUN5_SPOTS, duskDist, duskHalf, run5Fire } from "../engine/wayside.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const ROOK_ID = 1;
const SOLENNE_ID = 2;
const FEN_ID = 3;

type Run1 = NonNullable<StoryView["run1"]>;
type Wayside = NonNullable<StoryView["wayside"]>;
interface Shade {
  id: number;
  x: number;
  y: number;
  /** Its place along the road (board y from the brazier) and its side (-1 west, 1 east): where it stands at the dark's edge. */
  row: number;
  side: -1 | 1;
  next: number;
  on: boolean;
  grip: number;
}

/** What a bot hook sees each tick, and may answer with a command and the shard key (the gameplay thread's bots). */
export interface WaysideBotView {
  tick: number;
  left: number;
  banks: number;
  of: number;
  shard: boolean;
  warmth: number;
  half: number;
  rook: Pt;
  fire: Pt;
  wisps: { id: number; x: number; y: number; asleep: boolean; dim: boolean; held: boolean }[];
  shades: { x: number; y: number; on: boolean }[];
  game: Game;
}
export type WaysideBot = (v: WaysideBotView) => (Command & { shard?: boolean }) | null;

/**
 * The stand-in for the gameplay thread's bots (room.auto): it goes for the nearest light it can see and pushes it home
 * from behind, toward the fire, running between; it leaves the shard open. Not a tuned player.
 */
export const standIn: WaysideBot = (v) => {
  const g = v.game, me = g.players.find((p) => p.id === ROOK_ID)!, c = v.fire;
  if (!v.shard) return { shard: true };
  const w = v.wisps.filter((q) => !q.asleep).sort((a, b) => Math.hypot(a.x - me.pos.x, a.y - me.pos.y) - Math.hypot(b.x - me.pos.x, b.y - me.pos.y))[0];
  if (!w) return { action: { kind: "walk", to: { x: c.x - 2, y: c.y } } };
  // A push home can wedge a light in a corner of the wall stubs: then it goes to the rim and pulls it in.
  const st = stuck.get(g) ?? new Map<number, { x: number; y: number; n: number }>();
  stuck.set(g, st);
  const was = st.get(w.id), held = me.action.kind === "staff" && me.action.wisp === w.id;
  const n = was && was.x === w.x && was.y === w.y && held ? was.n + 1 : held ? 0 : (was?.n ?? 0) >= 3 ? was!.n : 0;
  st.set(w.id, { x: w.x, y: w.y, n });
  if (n >= 3) {
    const rim = [...[-2, -1, 0, 1, 2].flatMap((k) => [[k, -2], [k, 2], [-2, k], [2, k]] as [number, number][])].map(([x, y]) => ({ x: c.x + x, y: c.y + y })).filter((q) => g.board.passable(q as Pt, Mover.Walker)).sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y))[0];
    if (rim && (me.pos.x !== rim.x || me.pos.y !== rim.y)) return { action: { kind: "walk", to: rim }, toggleRun: !me.run };
    if (held && g.wisps[w.id]!.target) return null;
    return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" };
  }
  if (held && g.wisps[w.id]!.target) return null;
  const ox = w.x - c.x, oy = w.y - c.y, od = Math.hypot(ox, oy) || 1;
  const ax = w.x - me.pos.x, ay = w.y - me.pos.y, ad = Math.hypot(ax, ay) || 1;
  const behind = (ax * -ox + ay * -oy) / (ad * od);
  if (ad <= 7 && behind > Math.cos((30 * Math.PI) / 180) && g.board.canSee(me.pos, g.wisps[w.id]!.pos)) return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "push" };
  const b = g.board, to = { x: Math.max(0, Math.min(b.width - 1, Math.round(w.x + (ox / od) * 2))), y: Math.max(0, Math.min(b.height - 1, Math.round(w.y + (oy / od) * 2))) };
  return { action: { kind: "walk", to }, toggleRun: !me.run };
};
const stuck = new WeakMap<Game, Map<number, { x: number; y: number; n: number }>>();

export class Run5Room {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  private shades: Shade[] = [];
  private warmth: number = RUN5.warmth;
  private shard = true;
  /** The spawn field, rebuilt each tick from what is lit (Game reads it where it is). */
  private field: Pt[] = [];
  /** Wisps asleep in the dark, and how long each has rested there; whether each was last put down by a pull (it rests longer before it sleeps). */
  private asleep = new Set<number>();
  private rest = new Map<number, number>();
  private flown = new Set<number>();
  private marked = -1;
  private warned = -1;
  private brushed: { tick: number; x: number; y: number } | null = null;
  private closing = -1;
  private why: "glass" | "warmth" | null = null;
  private tries = 0;
  private end: { at: number; done?: true } | null = null;

  /** Played as part of Part 2's chain: the end hands on to the page. */
  chain = false;
  /** For the screenshot scripts: the stand-in bot plays Rook. */
  auto = false;
  /** The gameplay thread's bots: called each tick in place of `auto`; its answer is Rook's command (and `shard: true` turns the key). */
  bot: WaysideBot | null = null;
  /** Called at the start of every round (the bot's start hook). */
  onRound: ((r: Run5Room) => void) | null = null;
  /** The debug menu: stand still, and see sleeping wisps and the nightshades through the dark. */
  dbg = { paused: false, see: false };

  constructor(
    private clock: Clock = realClock,
    private seed: () => number = () => Math.floor(Math.random() * 2 ** 31),
  ) {}

  connect(send: (m: ServerMsg) => void) {
    return {
      message: (raw: string) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(raw) as ClientMsg;
        } catch {
          return;
        }
        this.handle(msg, send);
      },
      close: () => {
        this.send = null;
        this.endClock();
      },
    };
  }

  private handle(msg: ClientMsg, send: (m: ServerMsg) => void) {
    switch (msg.t) {
      case "ping":
        return send({ t: "pong", at: Number(msg.at) || 0 });
      case "hello":
        this.send = send;
        send({ t: "welcome", you: ROOK_ID, token: "" });
        this.tries = 0;
        this.s = this.seed() || 1;
        this.round();
        this.endClock();
        this.stop = this.clock.every(TICK_MS, () => this.onTick());
        return;
      case "fight":
        if (msg.shard && !this.end && this.closing < 0) this.turnKey();
        return;
      case "act": {
        if (this.end || this.closing >= 0) return;
        if (msg.toggleRun || msg.toggleMode) this.game.command(ROOK_ID, { toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode });
        const action = cleanAction(msg.action, this.game);
        if (!action) return;
        if (action.kind === "staff" && !this.canTouch(action.wisp)) return;
        this.game.command(ROOK_ID, { action });
        return;
      }
    }
  }

  /** Open or cover the shard. Covered, any pull lets go. */
  turnKey() {
    this.shard = !this.shard;
    const me = this.rook();
    if (!this.shard && me.action.kind === "staff") me.action = { kind: "idle" };
  }

  /** Only with the shard open, and never a sleeping wisp. */
  private canTouch(wisp: number) {
    return this.shard && !this.asleep.has(wisp) && !this.game.away.has(wisp);
  }

  /** A round from their arrival: the brazier dead, the glass full, his warmth whole, the shard open. */
  round() {
    const shrine = shrineById(RUN5.shrine);
    this.field = [];
    this.reband(shrine.board, 0);
    const sh = { ...shrine, spawnField: this.field, farField: [], farShare: 0 };
    this.game = new Game(
      sh,
      [
        { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
        { id: SOLENNE_ID, guild: 0 as Guild, name: "Solenne" },
        { id: FEN_ID, guild: 0 as Guild, name: "Fen" },
      ],
      this.seed() + this.tries,
      [RUN5.wisps, 0],
      1e9,
    );
    const g = this.game;
    g.respawnPause = RUN5.respawnPause;
    g.pullReach = RUN5.shard.reach;
    g.pushHome = RUN5.pushHome;
    g.homeBend = RUN5.homeBend;
    g.reachRule = (p, w) => p.id === ROOK_ID && this.canTouch(w.id) && Math.max(Math.abs(p.pos.x - w.pos.x), Math.abs(p.pos.y - w.pos.y)) <= RUN5.shard.reach;
    const c = g.board.center;
    const put = (id: number, [x, y]: readonly [number, number]) => {
      const p = g.players.find((q) => q.id === id)!;
      p.pos = p.prev = pt(c.x + Math.round(x), c.y + Math.round(y));
      p.run = false;
    };
    put(ROOK_ID, RUN5.rook);
    put(SOLENNE_ID, RUN5.solenne);
    put(FEN_ID, RUN5.fen);
    this.reband();
    const taken = new Set<string>();
    for (const w of g.wisps) {
      const free = this.field.filter((q) => !taken.has(`${q.x},${q.y}`));
      const q = free[Math.floor(this.rand() * free.length)];
      if (q) (w.pos = w.prev = { ...q } as never), taken.add(`${q.x},${q.y}`);
    }
    this.warmth = RUN5.warmth;
    this.shard = RUN5.shard.open > 0;
    this.asleep.clear();
    this.rest.clear();
    this.flown.clear();
    this.marked = -1;
    this.warned = -1;
    this.brushed = null;
    this.closing = -1;
    this.why = null;
    this.end = null;
    this.shades = [];
    for (let i = 0; i < RUN5.shades.count; i++) {
      const side: -1 | 1 = i % 2 ? 1 : -1, row = -13 + Math.round((26 * Math.floor(i / 2)) / Math.max(1, Math.ceil(RUN5.shades.count / 2) - 1)) + Math.round((this.rand() - 0.5) * 4);
      const at = this.edgeAt(row, side);
      this.shades.push({ id: i, x: at.x, y: at.y, row, side, next: g.tick + 1 + Math.floor(this.rand() * 3), on: false, grip: 0 });
    }
    this.onRound?.(this);
  }

  onTick() {
    const g = this.game;
    if (this.end?.done || this.dbg.paused) return;
    // The fire has gone: a moment black, then the round again.
    if (this.closing >= 0) {
      if ((g.tick - this.closing) * TICK_MS >= RUN5.closeSec * 1000) {
        this.tries++;
        this.round();
      } else g.tick++;
      return this.broadcast();
    }
    if (this.end) {
      g.step();
      if ((g.tick - this.end.at) * TICK_MS >= RUN5.endSec * 1000) (this.end.done = true), this.endClock();
      return this.broadcast();
    }
    this.drive();
    const banksBefore = g.scores[0]!;
    g.step();
    const br = g.brushes.at(-1);
    if (br) this.brushed = { tick: br.tick, x: br.x, y: br.y };
    const banks = g.scores[0]!;
    if (banks > banksBefore) this.warmth = Math.min(RUN5.warmth, this.warmth + (banks - banksBefore));
    if (banks >= RUN5.banks) return this.full();
    this.reband();
    this.sleep();
    this.hunt();
    const left = RUN5.glass - g.tick;
    if (left === RUN5.warn) this.warned = g.tick;
    if (left <= 0) this.lose("glass");
    else if (this.warmth <= 0) this.lose("warmth");
    this.broadcast();
  }

  /** Rook's bot, when one plays him: the gameplay thread's hook, or the stand-in. */
  private drive() {
    const g = this.game;
    if (this.bot) {
      const cmd = this.bot(this.botView());
      if (cmd?.shard) this.turnKey();
      if (cmd && (cmd.action || cmd.toggleRun || cmd.toggleMode)) {
        if (cmd.action?.kind === "staff" && !this.canTouch(cmd.action.wisp)) return;
        g.command(ROOK_ID, cmd);
      }
      return;
    }
    if (!this.auto) return;
    const cmd = standIn(this.botView());
    if (cmd?.shard) this.turnKey();
    if (cmd && (cmd.action || cmd.toggleRun || cmd.toggleMode)) g.command(ROOK_ID, cmd);
  }

  botView(): WaysideBotView {
    const g = this.game, c = g.board.center;
    return {
      tick: g.tick,
      left: RUN5.glass - g.tick,
      banks: g.scores[0]!,
      of: RUN5.banks,
      shard: this.shard,
      warmth: this.warmth,
      half: duskHalf(g.tick),
      rook: { ...this.rook().pos } as Pt,
      fire: { ...c } as Pt,
      wisps: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, asleep: this.asleep.has(w.id), dim: (this.rest.get(w.id) ?? 0) > 0, held: w.holder !== null })),
      shades: this.shades.map((s) => ({ x: s.x, y: s.y, on: s.on })),
      game: g,
    };
  }

  // ------------------------------------------------------------------ the light

  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }

  private rook() {
    return this.game.players.find((p) => p.id === ROOK_ID)!;
  }

  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }

  /** Board tiles to the brazier's frame. */
  private rel(p: { x: number; y: number }) {
    const c = this.game.board.center;
    return { x: p.x - c.x, y: p.y - c.y };
  }

  /** On the day's last light: the road and the paving round the brazier, while the glass lasts. */
  private dayLit(p: { x: number; y: number }, slack = 0) {
    const r = this.rel(p);
    return duskDist(r.x, r.y) < duskHalf(this.game.tick) + slack;
  }

  /** In the light: the day's, his open pool, the fire's circle, or near a loose light that is awake. */
  private inLight(p: { x: number; y: number }, slack = 0) {
    const g = this.game, me = this.rook().pos, r = this.rel(p);
    if (this.dayLit(p, slack)) return true;
    if (this.shard && Math.hypot(p.x - me.x, p.y - me.y) <= RUN5.shard.pool + slack) return true;
    const F = run5Fire(g.scores[0]!);
    if (F > 0 && Math.hypot(r.x, r.y) <= F + 0.5 + slack) return true;
    return this.live().some((w) => !this.asleep.has(w.id) && Math.hypot(w.pos.x - p.x, w.pos.y - p.y) <= RUN5.glow + slack);
  }

  /** The lights appear on lit ground, `margin` tiles in from the dark's edge, at the maps thread's spots while any are far enough in, else on any such ground. */
  private reband(b: Board = this.game.board, tick = this.game.tick) {
    const c = b.center, half = duskHalf(tick), M = RUN5.margin;
    const ok = (x: number, y: number) => {
      const r = { x: x - c.x, y: y - c.y };
      return b.passable(pt(x, y), Mover.Walker) && Math.hypot(r.x, r.y) >= RUN5.least && duskDist(r.x, r.y) < half - M;
    };
    let f = RUN5_SPOTS_ON(c).filter((q) => ok(q.x, q.y));
    if (f.length < RUN5.wisps + 2) {
      const more: Pt[] = [];
      for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (ok(x, y)) more.push(pt(x, y));
      f = f.concat(more);
    }
    this.field.length = 0;
    this.field.push(...f);
  }

  /** A light resting in the dark dims, then sleeps; one he has just pulled rests a little longer first. His open pool wakes one. */
  private sleep() {
    const g = this.game, me = this.rook().pos, S = RUN5.sleep;
    for (const w of this.live()) {
      const moving = w.holder !== null || w.target !== null || w.pos.x !== w.prev.x || w.pos.y !== w.prev.y;
      const inPool = this.shard && Math.hypot(w.pos.x - me.x, w.pos.y - me.y) <= RUN5.shard.pool;
      if (this.asleep.has(w.id)) {
        if (inPool) (this.asleep.delete(w.id), this.rest.delete(w.id));
        continue;
      }
      if (moving) {
        this.rest.delete(w.id);
        if (w.holder !== null) this.flown.add(w.id);
        continue;
      }
      if (this.dayLit(w.pos) || inPool) {
        this.rest.delete(w.id);
        this.flown.delete(w.id);
        continue;
      }
      const n = (this.rest.get(w.id) ?? 0) + 1;
      this.rest.set(w.id, n);
      if (n >= (this.flown.has(w.id) ? S.flight : S.dim)) (this.asleep.add(w.id), this.flown.delete(w.id));
    }
    // A banked or respawned light starts fresh.
    for (const id of [...this.asleep]) if (g.away.has(id)) this.asleep.delete(id);
  }

  // ------------------------------------------------------------------ the nightshades

  /** Where a nightshade stands for this row and side: just past the dark's edge, walking out from the road's line (board tiles). */
  private edgeAt(row: number, side: -1 | 1): { x: number; y: number } {
    const g = this.game, c = g.board.center, half = duskHalf(g.tick), R = RUN5.road;
    const cl = R.at + R.amp * Math.sin(((row + 16) / 32) * Math.PI * R.turns);
    let x = cl;
    for (let k = 0; k < 60 && duskDist(x, row) < half + RUN5.shades.edge; k++) x += side * 0.5;
    return { x: c.x + x, y: c.y + row };
  }

  private onBoard(p: { x: number; y: number }) {
    const b = this.game.board;
    return p.x >= -0.5 && p.y >= -0.5 && p.x <= b.width - 0.5 && p.y <= b.height - 0.5;
  }

  private hunt() {
    const g = this.game, S = RUN5.shades, me = this.rook(), dark = !this.inLight(me.pos);
    for (const s of this.shades) {
      const dx = me.pos.x - s.x, dy = me.pos.y - s.y, d = Math.hypot(dx, dy);
      // Beside him in the dark: it has hold, a mark now and one more each `again` ticks.
      if (dark && d <= S.hold1) {
        if (!s.on) (s.on = true), (s.grip = S.again), this.mark();
        else if (--s.grip <= 0) (s.grip = S.again), this.mark();
        continue;
      }
      if (d > S.free) s.on = false;
      // Light reaching it (the dusk is only ever shrinking, so this is his pool or a light): it steps back out to the edge.
      if (this.inLight(s)) {
        const at = this.edgeAt(s.row, s.side);
        if (!this.inLight(at)) Object.assign(s, at);
        continue;
      }
      if (g.tick < s.next) continue;
      s.next = g.tick + S.hold[0] + Math.floor(this.rand() * (S.hold[1] - S.hold[0] + 1));
      // In the dark he is theirs to come for (run 1's held pose and jump); else each walks in with the dark's edge.
      const goal = dark && d < 12 ? { x: me.pos.x, y: me.pos.y } : this.edgeAt(s.row, s.side);
      const gx = goal.x - s.x, gy = goal.y - s.y, gd = Math.hypot(gx, gy);
      if (gd < 0.2) continue;
      const want = S.jump[0] + Math.floor(this.rand() * (S.jump[1] - S.jump[0] + 1));
      const step = Math.min(want, dark && d < 12 ? Math.max(0, d - 0.9) : gd);
      const a0 = Math.atan2(gy, gx);
      for (const da of [0, 0.5, -0.5, 1.0, -1.0]) {
        let k = step;
        for (; k > 0.2; k -= 0.5) {
          const nx = s.x + Math.cos(a0 + da) * k, ny = s.y + Math.sin(a0 + da) * k;
          if (!this.inLight({ x: nx, y: ny })) {
            s.x = nx;
            s.y = ny;
            break;
          }
        }
        if (k > 0.2) break;
      }
    }
  }

  private mark() {
    this.warmth = Math.max(0, this.warmth - 1);
    this.marked = this.game.tick;
  }

  // ------------------------------------------------------------------ the end

  /** The glass gone, or his warmth: the fire stays dead, a moment black, the round again. */
  private lose(why: "glass" | "warmth") {
    this.closing = this.game.tick;
    this.why = why;
    this.rook().action = { kind: "idle" };
  }

  /** Twelve: the fire is lit, and it is quiet a moment before the camp. */
  private full() {
    const g = this.game;
    this.end = { at: g.tick };
    this.rook().action = { kind: "idle" };
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    this.broadcast();
  }

  /** The debug menu's actions. */
  debug(cmd: "restart" | "win" | "lose") {
    if (cmd === "restart") (this.tries++, this.round());
    else if (cmd === "win") {
      this.game.scores[0] = RUN5.banks;
      this.full();
    } else if (cmd === "lose" && !this.end && this.closing < 0) this.lose("glass");
    this.broadcast();
  }

  // ------------------------------------------------------------------ wire

  private flush() {
    if (!this.lines.length) return;
    const lines = this.lines;
    this.lines = [];
    this.send?.({ t: "say", lines });
  }

  private snap(): GameSnapshot {
    const s = this.game.snapshot(), see = this.dbg.see;
    for (const w of s.wisps) {
      if (this.asleep.has(w.id) && !see) w.away = true;
      const n = this.rest.get(w.id);
      if (n && !this.asleep.has(w.id)) w.dim = Math.min(0.85, n / (this.flown.has(w.id) ? RUN5.sleep.flight : RUN5.sleep.dim));
    }
    return s;
  }

  private broadcast() {
    this.flush();
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.snap(), tickMs: TICK_MS });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  run1View(): Run1 {
    const g = this.game, me = this.rook().pos, banks = g.scores[0]!;
    const shown = this.shades.filter((s) => this.onBoard(s));
    const near = Math.min(99, ...shown.map((s) => Math.hypot(s.x - me.x, s.y - me.y)));
    const e = this.end;
    return {
      banks,
      of: RUN5.banks,
      lit: e ? RUN5.fire.full : run5Fire(banks),
      warmth: this.warmth,
      of3: RUN5.warmth,
      dark: !this.inLight(me),
      shades: e ? [] : shown.map((s) => ({ id: s.id, x: s.x, y: s.y, on: s.on })),
      near,
      ...(this.brushed ? { brushed: this.brushed } : {}),
      ...(this.marked >= 0 ? { marked: this.marked } : {}),
      ...(this.closing >= 0 ? { closing: this.closing } : {}),
      tries: this.tries,
      ...(e ? { end: { at: e.at, ...(e.done ? { done: true as const } : {}) } } : {}),
    };
  }

  waysideView(): Wayside {
    const g = this.game, me = this.rook().pos, c = g.board.center;
    // Fen turns to the nearest light he can see; Solenne keeps her watch east over the broken wall.
    const fen = g.players.find((p) => p.id === FEN_ID)!.pos, sol = g.players.find((p) => p.id === SOLENNE_ID)!.pos;
    const lit = this.live().filter((w) => !this.asleep.has(w.id));
    const nearest = lit.sort((a, b) => Math.hypot(a.pos.x - fen.x, a.pos.y - fen.y) - Math.hypot(b.pos.x - fen.x, b.pos.y - fen.y))[0];
    return {
      run: 5,
      left: Math.max(0, RUN5.glass - g.tick),
      of: RUN5.glass,
      half: this.end ? RUN5.dusk.end : duskHalf(g.tick),
      road: { ...RUN5.road },
      rim: RUN5.dusk.rim,
      shard: { shown: this.shard, glow: this.shard ? 1 : 0, of: 1 },
      pool: RUN5.shard.pool,
      reach: RUN5.shard.reach,
      fire: this.end ? RUN5.fire.full : run5Fire(g.scores[0]!),
      glow: RUN5.glow,
      asleep: [...this.asleep],
      looks: [
        ...(nearest ? [{ id: FEN_ID, x: nearest.pos.x, y: nearest.pos.y }] : []),
        { id: SOLENNE_ID, x: sol.x + 6, y: sol.y },
        ...(this.end ? [{ id: FEN_ID, x: c.x, y: c.y }] : []),
      ],
      ...(this.warned >= 0 ? { warned: this.warned } : {}),
      bell: RUN5.bell,
      ...(this.why ? { why: this.why } : {}),
      ...(this.dbg.see ? { see: true as const } : {}),
      me: { x: me.x, y: me.y },
    };
  }

  storyView(): StoryView {
    return { run: RUN5.title, movement: 0, title: RUN5.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1: this.run1View(), wayside: this.waysideView() };
  }

  view(): RoomView {
    return {
      code: "STORY",
      phase: "playing",
      host: ROOK_ID,
      shrine: RUN5.shrine,
      teams: 2,
      players: [
        { id: ROOK_ID, name: "Rook", guild: 0 as Guild, flame: "amber" as const, connected: true, bot: false },
        { id: SOLENNE_ID, name: "Solenne", guild: 0 as Guild, flame: "amber" as const, connected: true, bot: true },
        { id: FEN_ID, name: "Fen", guild: 0 as Guild, flame: "amber" as const, connected: true, bot: true },
      ],
      countdown: 0,
      lastScores: null,
      roundTicks: RUN5.glass,
      story: this.storyView(),
    };
  }

  /** For tests and bots. */
  get state() {
    return { game: this.game, warmth: this.warmth, shades: this.shades, tries: this.tries, end: this.end, closing: this.closing, why: this.why, shard: this.shard, asleep: this.asleep, half: duskHalf(this.game.tick), fire: run5Fire(this.game.scores[0]!) };
  }
}

/** The maps thread's spots on this board. */
function RUN5_SPOTS_ON(c: Pt): Pt[] {
  return RUN5_SPOTS.map(([x, y]) => pt(c.x + x, c.y + y));
}
