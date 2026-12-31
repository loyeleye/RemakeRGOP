// Arc 1 Part 3, the town: the hunters' yard (engine/hunters.ts has the board and every dial). A rough on a plain board, stand-in
// looks, no lines.
//
// Their leader is hooded, his eyes bound [S]. He moves by the offspring's rules [D]: with Rook's lantern open within his sight he
// turns on the spot to face it (the turn is the tell), then comes straight at it and stops short of him; a post in his way
// stops him. Shut, he stands, and after 4 s turns back to the brazier and goes to it. Let close in front of him with the lantern
// open, or kept turning too long without being led anywhere, he holds his gaze on Rook (the warning, shown), then lunges: Rook
// still in front of him and near is tagged. Shut the lantern or step out of it in time and the lunge misses or never comes. He
// gains while the light stays on him, so an opening held too long brings him in: show, hide before he closes, show again.
//
// Three drills: lead him to a mark and leave him on it, lantern shut. A tag, his taking the second fire, or him back at the
// brazier starts that drill again; nothing else is lost. After the third, the yard counts as helped.

import { Board, pt, type Pt } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { HUNTERS, huntersOpen } from "../engine/hunters.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const H = HUNTERS, W = H.w, HT = H.h, L = H.leader, E = H.eye;
const ROOK_ID = 1, LEADER_ID = 2, WATCH0 = 3;
const WIFE_ID = WATCH0 + H.watchers.length, CHILD_ID = WIFE_ID + 1;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
const deg = Math.PI / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
type XY = { x: number; y: number };

/**
 * What he is doing: by the brazier; lured (turning to the light, or coming at it); lost it (standing, counting his 4 s); going
 * back to the brazier; holding his gaze (the lunge's warning); dazed after a missed lunge; going for the second fire.
 */
export type LeaderMode = "home" | "lured" | "lost" | "going" | "gaze" | "daze" | "fire";
/** Why a drill started again. */
export type Again = "tag" | "home" | "fire";

export interface HuntersBotView {
  tick: number;
  rook: XY;
  lantern: boolean;
  leader: XY & { face: number; mode: LeaderMode; eye: number };
  drill: number;
  mark: XY;
  fire: XY | null;
  /** A beat is playing (a tag, a drill starting again, or the next drill coming up): nothing moves. */
  beat: boolean;
  end: boolean;
}
export type HuntersAct = { to?: XY; lantern?: boolean; stop?: true } | null;

export interface HuntersView {
  shard: { shown: boolean };
  leader: { x: number; y: number; face: number; mode: LeaderMode; eye?: number };
  drills: { id: string; name: string; x: number; y: number; done?: true }[];
  /** The drill under way (0 to 2), and how far he has been left settled on its mark with the lantern shut (0 to 1). */
  drill: number;
  settle?: number;
  fire?: { x: number; y: number };
  /** The yard's things, for the stand-in looks: the line of posts, the brazier, and the second fire's stand (lit or not). */
  posts: { x: number; y0: number; y1: number };
  brazier: { x: number; y: number };
  stand: { x: number; y: number };
  /** Times each drill was started again, by why. */
  again: Record<Again, number>;
  beat?: { why: Again | "done"; at: number };
  end?: { at: number; done?: true };
}

/** One lunge: the tick it came, and how many ticks his held gaze was shown before it. */
export interface Lunge {
  at: number;
  warned: number;
  tagged: boolean;
  why: "close" | "restless";
}

export class HuntersRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  lantern = false;
  leader = { x: 0, y: 0, face: 0 };
  mode: LeaderMode = "home";
  private eye = 0;
  private gazeWhy: "close" | "restless" = "close";
  private until = -1;
  private lostAt = -1;
  /** Where he stood each tick since he was last by the brazier (for the restless lunge). */
  private trail: XY[] = [];
  private left = false;
  /** Ticks the light has been on him in this one opening (his gain), and the longest opening this play. */
  private onHim = 0;
  longestOpen = 0;
  private openNow = 0;
  drill = 0;
  private settled = 0;
  private beat: { why: Again | "done"; at: number; until: number } | null = null;
  readonly again: Record<Again, number> = { tag: 0, home: 0, fire: 0 };
  /** Each drill's starts again, by why. */
  readonly againBy: Record<Again, number>[] = H.drills.map(() => ({ tag: 0, home: 0, fire: 0 }));
  readonly lunges: Lunge[] = [];
  private end: { at: number; done?: true } | null = null;
  readonly times: Partial<Record<string, number>> = {};
  private t0 = 0;
  bot: ((v: HuntersBotView, room: HuntersRoom) => HuntersAct) | null = null;
  readonly run = "hunters";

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
    if (msg.t === "ping") return send({ t: "pong", at: Number(msg.at) || 0 });
    if (msg.t === "hello") {
      this.send = send;
      send({ t: "welcome", you: ROOK_ID, token: "" });
      this.start();
      this.endClock();
      this.stop = this.clock.every(TICK_MS, () => this.onTick());
      return;
    }
    if (!this.game || this.end) return;
    if (msg.t === "fight") {
      if (msg.shard) this.lantern = !this.lantern;
      return;
    }
    if (msg.t !== "act" || this.beat) return;
    const g = this.game;
    const action = cleanAction(msg.action, g);
    if (!action) return;
    g.command(ROOK_ID, { action });
  }

  start() {
    this.s = this.seed() || 1;
    const shrine = shrineById(H.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    const roster = [
      { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
      { id: LEADER_ID, guild: 0 as Guild, name: "Their leader, hooded" },
      ...H.watchers.map((_, i) => ({ id: WATCH0 + i, guild: 0 as Guild, name: "A hunter" })),
      { id: WIFE_ID, guild: 0 as Guild, name: "His wife" },
      { id: CHILD_ID, guild: 0 as Guild, name: "Their child" },
    ];
    this.game = new Game({ ...shrine, board }, roster, this.s, [0, 0], { roundTicks: 1e9 });
    const g = this.game;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    this.lantern = false;
    this.drill = 0;
    for (const k of Object.keys(this.again) as Again[]) this.again[k] = 0;
    this.againBy.forEach((a) => ((a.tag = 0), (a.home = 0), (a.fire = 0)));
    this.lunges.length = 0;
    this.longestOpen = this.openNow = 0;
    this.beat = null;
    this.end = null;
    this.t0 = g.tick;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.home();
    this.put(H.start);
    this.figures();
    this.mark("start");
    this.broadcast();
  }

  /** Him back by the brazier, facing out, the drill's count started over. */
  private home() {
    this.leader = { x: H.home[0], y: H.home[1], face: Math.PI / 2 };
    this.mode = "home";
    this.eye = 0;
    this.until = this.lostAt = -1;
    this.trail = [];
    this.left = false;
    this.settled = 0;
    this.onHim = 0;
  }

  onTick() {
    const g = this.game;
    if (!g || this.end?.done) return;
    if (this.end) {
      g.tick++;
      if (g.tick - this.end.at >= secs(H.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.beat) {
      g.tick++;
      if (g.tick >= this.beat.until) {
        const why = this.beat.why;
        this.beat = null;
        if (why === "done") {
          this.drill++;
          if (this.drill >= H.drills.length) {
            this.end = { at: g.tick };
            this.mark("end");
            this.lantern = false;
          }
        }
        this.home();
      }
      this.figures();
      return this.broadcast();
    }
    this.drive();
    g.step();
    this.step();
    this.settle();
    this.figures();
    this.broadcast();
  }

  // ------------------------------------------------------------------ their leader

  private fireOn() {
    return H.drills[this.drill]?.id === "fire";
  }

  private step() {
    const g = this.game, o = this.leader, me = this.rook().pos;
    const dR = Math.hypot(me.x - o.x, me.y - o.y), seen = this.lantern && dR <= L.see;
    this.openNow = this.lantern ? this.openNow + 1 : 0;
    this.longestOpen = Math.max(this.longestOpen, this.openNow);
    this.onHim = seen ? this.onHim + 1 : 0;
    if (Math.hypot(o.x - H.home[0], o.y - H.home[1]) > 2) this.left = true;
    if (this.mode === "daze") {
      if (g.tick >= this.until) this.mode = seen ? "lured" : "lost", (this.lostAt = g.tick);
      return;
    }
    if (this.mode === "gaze") {
      // Shut, he loses it, and the lunge never comes.
      if (!this.lantern) return void ((this.mode = "lost"), (this.lostAt = g.tick), (this.eye = 0));
      this.eye++;
      const a = wrap(Math.atan2(me.y - o.y, me.x - o.x) - o.face);
      o.face += Math.abs(a) <= E.track * deg ? a : Math.sign(a) * E.track * deg;
      if (this.eye < E.ticks) return;
      const off = Math.abs(wrap(Math.atan2(me.y - o.y, me.x - o.x) - o.face));
      const tagged = dR <= E.leap && off <= E.cone * deg;
      this.lunges.push({ at: g.tick - this.t0, warned: this.eye, tagged, why: this.gazeWhy });
      this.trail = [];
      if (tagged) {
        // The lunge: he is on him.
        const k = Math.max(0, dR - 0.8) / Math.max(dR, 1e-6);
        (o.x += (me.x - o.x) * k), (o.y += (me.y - o.y) * k);
        return this.again1("tag");
      }
      this.mode = "daze";
      this.until = g.tick + secs(E.daze);
      this.eye = 0;
      return;
    }
    // Near the second fire he takes it, unless Rook is as near to him as it is.
    if (this.fireOn()) {
      const f = H.fire.at, dF = Math.hypot(f[0] - o.x, f[1] - o.y);
      // Rook's body between them hides it: near the line from him to it, and nearer him.
      const ux = (f[0] - o.x) / (dF || 1), uy = (f[1] - o.y) / (dF || 1), along = (me.x - o.x) * ux + (me.y - o.y) * uy;
      const hidden = along > 0 && along < dF && Math.abs((me.x - o.x) * uy - (me.y - o.y) * ux) <= H.fire.between;
      if (dF <= H.fire.near && !hidden && !(seen && dR <= dF)) {
        this.mode = "fire";
        if (dF <= H.fire.reach) return this.again1("fire");
        this.toward({ x: f[0], y: f[1] }, 0.4);
        return;
      }
    }
    if (seen) {
      if (this.mode !== "lured") this.mode = "lured";
      this.trail.push({ x: o.x, y: o.y });
      const a = wrap(Math.atan2(me.y - o.y, me.x - o.x) - o.face);
      // Close in front of him with the light open: the gaze, then the lunge.
      if (dR <= E.range && Math.abs(a) <= E.aim * deg) return this.gaze("close");
      // Kept turning, led nowhere.
      const n = secs(H.restless.s), back = this.trail[this.trail.length - 1 - n];
      if (back && Math.hypot(o.x - back.x, o.y - back.y) < H.restless.moved) return this.gaze("restless");
      this.toward(me, L.stopAt, this.onHim > secs(L.gain.after) ? L.gain.fast : L.walk);
      return;
    }
    if (this.mode === "lured" || this.mode === "fire") (this.mode = "lost"), (this.lostAt = g.tick);
    if (this.mode === "lost") {
      this.trail.push({ x: o.x, y: o.y });
      if (g.tick - this.lostAt >= secs(L.lose)) (this.mode = "going"), (this.trail = []);
      return;
    }
    if (this.mode === "going") {
      if (this.walkHome()) {
        if (this.left) return this.again1("home");
        this.mode = "home";
      }
    }
  }

  private gaze(why: "close" | "restless") {
    this.mode = "gaze";
    this.gazeWhy = why;
    this.eye = 0;
    this.mark(`gaze-${why}`);
  }

  /** Turn on the spot toward `to`; once facing it, come straight at it and stop `stop` short. A post or a wall stops him. */
  private toward(to: XY, stop: number, speed: number = L.walk) {
    const o = this.leader, a = wrap(Math.atan2(to.y - o.y, to.x - o.x) - o.face);
    o.face += Math.abs(a) <= L.turn * deg ? a : Math.sign(a) * L.turn * deg;
    if (Math.abs(wrap(Math.atan2(to.y - o.y, to.x - o.x) - o.face)) > L.moveArc * deg) return;
    const d = Math.hypot(to.x - o.x, to.y - o.y), step = Math.min(speed, d - stop);
    if (step <= 0) return;
    const nx = o.x + ((to.x - o.x) / d) * step, ny = o.y + ((to.y - o.y) / d) * step;
    if (!huntersOpen(nx, ny)) return;
    (o.x = nx), (o.y = ny);
  }

  /** Back to the brazier by the yard's ways (he knows them blind). True once he is there. */
  private walkHome(): boolean {
    const o = this.leader, hx = H.home[0], hy = H.home[1];
    if (Math.hypot(o.x - hx, o.y - hy) <= 0.6) return (o.x = hx), (o.y = hy), true;
    const dist = this.homeField();
    const cx = Math.round(o.x), cy = Math.round(o.y);
    let best = { x: hx, y: hy }, bd = dist[cy * W + cx] ?? Infinity;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (!huntersOpen(nx, ny) || (dx && dy && (!huntersOpen(cx + dx, cy) || !huntersOpen(cx, cy + dy)))) continue;
        const d = dist[ny * W + nx]!;
        if (d < bd) (bd = d), (best = { x: nx, y: ny });
      }
    if (bd === Infinity) return (o.x = hx), (o.y = hy), true;
    const d = Math.hypot(best.x - o.x, best.y - o.y);
    if (d > 0) {
      const k = Math.min(L.walk, d) / d;
      (o.x += (best.x - o.x) * k), (o.y += (best.y - o.y) * k);
      o.face = Math.atan2(best.y - o.y, best.x - o.x) || o.face;
    }
    return false;
  }
  private field: Float64Array | null = null;
  private homeField() {
    if (this.field) return this.field;
    const d = new Float64Array(W * HT).fill(Infinity), q = [H.home[1] * W + H.home[0]];
    d[q[0]!] = 0;
    for (let i = 0; i < q.length; i++) {
      const c = q[i]!, cx = c % W, cy = (c - cx) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cx + dx, ny = cy + dy, n = ny * W + nx;
        if (huntersOpen(nx, ny) && d[n] === Infinity) (d[n] = d[c]! + 1), q.push(n);
      }
    }
    return (this.field = d);
  }

  /** That drill starts again [D]: a beat, then him back by the brazier. Rook stays where he is. */
  private again1(why: Again) {
    this.again[why]++;
    this.againBy[this.drill]![why]++;
    this.mark(`again-${why}`);
    this.beat = { why, at: this.game.tick, until: this.game.tick + secs(why === "tag" ? H.beat.tag : H.beat.again) };
    this.lantern = why === "tag" ? false : this.lantern;
    this.rook().action = { kind: "idle" };
  }

  /** Left standing on the mark with the lantern shut: the drill is done. */
  private settle() {
    const d = H.drills[this.drill];
    if (!d || this.beat) return;
    const o = this.leader, on = Math.hypot(o.x - d.mark[0], o.y - d.mark[1]) <= H.reach;
    if (on && !this.lantern && (this.mode === "lost" || this.mode === "home")) this.settled++;
    else this.settled = 0;
    if (this.settled < secs(H.settle)) return;
    this.mark(`done-${d.id}`);
    this.beat = { why: "done", at: this.game.tick, until: this.game.tick + secs(H.beat.next) };
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView(), this);
    if (!a) return;
    if (a.lantern !== undefined) this.lantern = a.lantern;
    const g = this.game;
    if (a.stop) return void g.command(ROOK_ID, { action: { kind: "idle" } });
    if (a.to) g.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): HuntersBotView {
    const d = H.drills[Math.min(this.drill, H.drills.length - 1)]!;
    return {
      tick: this.game.tick - this.t0,
      rook: { ...this.rook().pos },
      lantern: this.lantern,
      leader: { ...this.leader, mode: this.mode, eye: this.mode === "gaze" ? this.eye : 0 },
      drill: this.drill,
      mark: { x: d.mark[0], y: d.mark[1] },
      fire: this.fireOn() ? { x: H.fire.at[0], y: H.fire.at[1] } : null,
      beat: !!this.beat,
      end: !!this.end,
    };
  }

  // ------------------------------------------------------------------ helpers

  rook() {
    return this.game.players[0]!;
  }
  get tick() {
    return this.game.tick - this.t0;
  }
  private put(p: readonly [number, number]) {
    const q = this.rook();
    q.pos = q.prev = pt(p[0], p[1]);
    q.action = { kind: "idle" };
    q.path = [];
    q.pathGoal = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
  }
  private figures() {
    const g = this.game, at = (id: number, x: number, y: number) => {
      const p = g.players.find((q) => q.id === id)!;
      p.prev = p.pos;
      p.pos = pt(x, y) as Pt;
      p.action = { kind: "idle" };
    };
    at(LEADER_ID, this.leader.x, this.leader.y);
    H.watchers.forEach(([x, y], i) => at(WATCH0 + i, x, y));
    at(WIFE_ID, H.wife[0], H.wife[1]);
    at(CHILD_ID, H.child[0], H.child[1]);
  }
  private mark(k: string) {
    if (this.times[k] === undefined) this.times[k] = this.game.tick - this.t0;
  }

  // ------------------------------------------------------------------ views

  private pools(): { x: number; y: number; r: number }[] {
    const me = this.rook().pos;
    return [
      { x: me.x, y: me.y, r: this.lantern ? 2.5 : 0.6 },
      { x: H.brazier.at[0], y: H.brazier.at[1], r: H.brazier.glow },
      ...(this.fireOn() ? [{ x: H.fire.at[0], y: H.fire.at[1], r: H.fire.glow }] : []),
    ];
  }

  private huntersView(): HuntersView {
    const o = this.leader;
    return {
      shard: { shown: this.lantern },
      leader: { x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10, face: Math.round(o.face * 100) / 100, mode: this.mode, ...(this.mode === "gaze" ? { eye: Math.min(1, Math.round(((this.eye + 1) / E.ticks) * 100) / 100) } : {}) },
      drills: H.drills.map((d, i) => ({ id: d.id, name: d.name, x: d.mark[0], y: d.mark[1], ...(i < this.drill ? { done: true as const } : {}) })),
      drill: Math.min(this.drill, H.drills.length - 1),
      ...(this.settled > 0 ? { settle: Math.min(1, Math.round((this.settled / secs(H.settle)) * 100) / 100) } : {}),
      ...(this.fireOn() ? { fire: { x: H.fire.at[0], y: H.fire.at[1] } } : {}),
      posts: { ...H.posts },
      brazier: { x: H.brazier.at[0], y: H.brazier.at[1] },
      stand: { x: H.fire.at[0], y: H.fire.at[1] },
      again: { ...this.again },
      ...(this.beat ? { beat: { why: this.beat.why, at: this.beat.at } } : {}),
      ...(this.end ? { end: { at: this.end.at, ...(this.end.done ? { done: true as const } : {}) } } : {}),
    };
  }

  storyView(): StoryView {
    const run1 = { banks: 0, of: 1, lit: 0, warmth: -1, of3: 1, dark: false, shades: [], near: 99, tries: this.again.tag + this.again.home + this.again.fire };
    return { run: H.title, movement: 0, title: H.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1, dusk: { pools: this.pools(), sky: 0.5, gone: [] }, hunters: this.huntersView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: H.shrine,
      teams: 2,
      players: g.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: false })),
      countdown: 0,
      lastScores: null,
      roundTicks: g.roundTicks,
      story: this.storyView(),
    };
  }

  private broadcast() {
    if (this.lines.length) this.send?.({ t: "say", lines: this.lines.splice(0) });
    else if (!this.send) this.lines.length = 0;
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: TICK_MS });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  /** The testing panel: `restart`; `next` (the drill under way counted done). */
  debug(cmd: string) {
    if (cmd === "restart") return this.start();
    if (cmd === "next" && !this.end && !this.beat) {
      this.beat = { why: "done", at: this.game.tick, until: this.game.tick + 1 };
      return this.broadcast();
    }
  }
}
