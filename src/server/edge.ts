// Arc 1 Part 3, the town: the edge watch (engine/edge.ts has the board and every dial). A rough on a plain board, stand-in looks,
// no lines.
//
// Six outer lamps sink, each at its own speed. He wakes the gutters' lights with his lantern, pulls them to a lamp with his staff,
// and banks them into it with his lantern open: each bank adds 2. Below its low mark a lamp shows its warning (it dims, and the
// watchman calls it); over its top mark, its own warning (something far out in the dark turns its head toward it). Left out of its marks for 10 s, a lamp is missed and set back just over its low mark. One round of about 3 minutes; the
// watchman walks ahead of him with a hand lamp and is at the far end as it finishes. Two missed and the watchman takes the stretch
// back: again from the start. The first time he overfeeds a lamp, the watchman corrects him (his words are the story thread's).

//
// The lantern (Ladi, 31 Dec: "Real light, and always seen"): nothing on the edge answers it at once, so the open road's meter fills
// while it is open (engine/seen.ts), banking included. Full, the far thing that turns its head for an overfull lamp turns it toward
// him, a moment, and the watchman takes the stretch back (again from the start). No change to the round itself.
import { Board, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, LightCue, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { SeenMeter, SEEN } from "../engine/seen.js";
import { EDGE, EDGE_LIGHTS } from "../engine/edge.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const E = EDGE, L = EDGE.lamps;
const ROOK_ID = 1, WATCH_ID = 2;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
type XY = { x: number; y: number };

export type LampState = "ok" | "low" | "over";
interface Lamp {
  x: number;
  y: number;
  level: number;
  /** Out of its marks since this tick (low or over), or -1. */
  since: number;
  missed: number;
}

export interface EdgeBotView {
  tick: number;
  rook: XY;
  lantern: boolean;
  lamps: { i: number; x: number; y: number; level: number; sink: number; state: LampState; since: number }[];
  sleeping: { id: number; x: number; y: number }[];
  lights: { id: number; x: number; y: number; held: boolean }[];
  held: number | null;
  missed: number;
  lost: boolean;
  losses: number;
  end: boolean;
  seen: number;
}
export type EdgeAct = { to?: XY; pull?: number; lantern?: boolean } | null;

export interface EdgeView {
  shard: { shown: boolean };
  /** The road's meter (0 to 1); `turned`, it is full and the far thing has turned toward him. */
  attention: number;
  turned?: true;
  /** Each lamp: its level and marks (0 to `most`), and its warning while out of its marks (how far into the 10 s, 0 to 1). */
  lamps: { x: number; y: number; level: number; low: number; top: number; most: number; state: LampState; warn?: number; missed: number }[];
  /** The watchman with his hand lamp. */
  watch: XY;
  /** How far the round is (0 to 1), and how many missed of the most that may be. */
  round: number;
  missed: number;
  missable: number;
  note?: string;
  tries: number;
  lost?: true;
  end?: { at: number; done?: true };
}

export class EdgeRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  private lantern = false;
  /** The road's meter (Ladi's lantern rule); `lostBy` what ended the last try. */
  readonly seen = new SeenMeter();
  readonly lostBy: ("missed" | "seen")[] = [];
  private sleeping = new Map<number, Pt>();
  private lamps: Lamp[] = [];
  private corrected = false;
  private note: { text: string; at: number } | null = null;
  private lost: { at: number } | null = null;
  readonly losses: number[] = [];
  private end: { at: number; done?: true } | null = null;
  readonly times: Partial<Record<string, number>> = {};
  /** Every warning a lamp showed: which lamp, how long it showed (s), and whether it ended in a miss. */
  readonly warnings: { i: number; kind: LampState; secs: number; missed: boolean }[] = [];
  private t0 = 0;
  /** The cue: the tick each lamp was last banked into, the hints already shown (once a place, kept across tries), and how long he has waited at a spot. */
  private bankedAt = new Map<number, number>();
  readonly hinted = new Set<"wake" | "feed">();
  private idle: { kind: "wake" | "feed"; since: number } | null = null;
  bot: ((v: EdgeBotView) => EdgeAct) | null = null;
  readonly run = "edge";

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
    if (!this.playing()) return;
    if (msg.t === "fight") {
      if (msg.shard) this.lantern = !this.lantern;
      return;
    }
    if (msg.t !== "act") return;
    const g = this.game;
    if (msg.toggleMode) g.command(ROOK_ID, { toggleMode: true });
    const action = cleanAction(msg.action, g);
    if (!action) return;
    g.command(ROOK_ID, { action });
  }

  start() {
    this.s = this.seed() || 1;
    const shrine = shrineById(E.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    // The watchman is a figure on the board, put where the room has him each tick.
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, { id: WATCH_ID, guild: 0 as Guild, name: "The watchman" }];
    this.game = new Game({ ...shrine, board }, roster, this.s, [EDGE_LIGHTS.length, 0], { roundTicks: 1e9 });
    // No bank here: the board's middle is moved off open ground, where it would hold a light still (engine/board.ts).
    buryBank(this.game.board);
    const g = this.game;
    g.pullReach = E.pullReach;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    this.sleeping.clear();
    this.bankedAt.clear();
    this.idle = null;
    g.wisps.forEach((w, i) => {
      const [x, y] = EDGE_LIGHTS[i]!;
      w.pos = w.prev = pt(x, y);
      (w.target = null), (w.holder = null);
      g.away.set(w.id, 1e9);
      g.noBank.add(w.id);
      this.sleeping.set(w.id, w.pos);
    });
    this.lamps = L.x.map((x, i) => ({ x, y: E.edgeY, level: L.level[i]!, since: -1, missed: 0 }));
    this.lantern = false;
    this.seen.reset();
    this.corrected = false;
    this.note = null;
    this.lost = null;
    this.end = null;
    this.t0 = g.tick;
    this.warnings.length = 0;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.put(E.start);
    this.figures();
    this.mark("start");
    this.broadcast();
  }

  private playing() {
    return !!this.game && !this.end && !this.lost;
  }

  onTick() {
    const g = this.game;
    if (!g || this.end?.done) return;
    if (this.end) {
      g.tick++;
      if (g.tick - this.end.at >= secs(E.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.lost) {
      g.tick++;
      if (g.tick - this.lost.at >= secs(E.lost)) this.start();
      return this.broadcast();
    }
    this.drive();
    g.step();
    this.wake();
    this.banks();
    this.hints();
    this.attend();
    if (this.lost) return this.broadcast();
    this.lampStep();
    this.figures();
    if (!this.lost && g.tick - this.t0 >= secs(E.round)) {
      this.end = { at: g.tick };
      this.mark("end");
      this.rook().action = { kind: "idle" };
      this.lantern = false;
      // Here the watchman points out the beacon, far off and low, and says what became of the man who had this stretch [L, S]:
      // the story thread's lines, not written here.
      this.say("(The watchman's lines at the last lamp are the story thread's.)");
    }
    this.broadcast();
  }

  private missedCount() {
    return this.lamps.reduce((n, l) => n + l.missed, 0);
  }

  // ------------------------------------------------------------------ the lamps

  private state(l: Lamp): LampState {
    return l.level < L.low ? "low" : l.level > L.top ? "over" : "ok";
  }

  /** Each sinks at its own speed. Out of its marks, its warning shows; left `warn` s, it is missed and set back just over its low mark. */
  private lampStep() {
    const g = this.game, per = TICK_MS / 1000;
    this.lamps.forEach((l, i) => {
      l.level = Math.max(0, l.level - L.sink[i]! * per);
      const st = this.state(l);
      if (st === "ok") {
        if (l.since >= 0) this.warnings.push({ i, kind: l.level < (L.low + L.top) / 2 ? "low" : "over", secs: ((g.tick - l.since) * TICK_MS) / 1000, missed: false });
        l.since = -1;
        return;
      }
      if (l.since < 0) (l.since = g.tick), this.mark(`warn-${st}`);
      if (g.tick - l.since < secs(E.warn)) return;
      // Missed: over, the watchman shutters it down to its low mark; under, it goes dark and he relights it low. Either way just over the mark.
      this.warnings.push({ i, kind: st, secs: ((g.tick - l.since) * TICK_MS) / 1000, missed: true });
      l.missed++;
      l.level = L.low + E.reset;
      l.since = -1;
      this.mark(`missed-${i}`);
      this.flash(st === "over" ? "The watchman shutters that lamp down himself. It counts as missed." : "That lamp went out. The watchman relights it himself, low. It counts as missed.");
      if (this.missedCount() > E.missable) this.lose();
    });
  }

  /** A light within `bank` of a post, with him standing by it and his lantern open, is banked into that lamp: it adds `add`. */
  private banks() {
    const me = this.rook();
    if (!this.lantern || me.action.kind === "walk") return;
    const g = this.game;
    for (const w of this.live()) {
      const i = this.lamps.findIndex((l) => Math.hypot(w.pos.x - l.x, w.pos.y - l.y) <= E.bank && Math.hypot(me.pos.x - l.x, me.pos.y - l.y) <= E.by);
      if (i < 0) continue;
      const l = this.lamps[i]!;
      g.away.set(w.id, 1e9);
      if (this.held(w.id)) this.rook().action = { kind: "idle" };
      l.level = Math.min(L.most, l.level + E.add);
      this.mark("bank");
      this.mark(`bank-${i}`);
      this.bankedAt.set(i, g.tick);
      // The first time he overfeeds one, the watchman corrects him: his trade is keeping lamps low [S: his words to come].
      if (l.level > L.top && !this.corrected) (this.corrected = true), this.mark("corrected"), this.flash("The watchman stops you: too high. (His words are the story thread's.)");
    }
  }

  private wake() {
    if (!this.lantern) return;
    const g = this.game, me = this.rook().pos;
    for (const [id, p] of [...this.sleeping]) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > E.lantern.wake) continue;
      g.away.delete(id);
      const w = g.wisps[id]!;
      w.pos = w.prev = p;
      (w.target = null), (w.holder = null);
      this.sleeping.delete(id);
      this.mark("woke");
    }
  }

  /**
   * Where opening the lantern would do something now: by a light asleep (it would wake), or standing by a post with a woken light
   * at it (it would bank). Null if nowhere.
   */
  private wouldWork(): "wake" | "feed" | null {
    const me = this.rook().pos;
    if ([...this.sleeping.values()].some((p) => Math.hypot(p.x - me.x, p.y - me.y) <= E.lantern.wake)) return "wake";
    const ready = this.lamps.some((l) => this.state(l) !== "over" && Math.hypot(me.x - l.x, me.y - l.y) <= E.by && this.live().some((w) => Math.hypot(w.pos.x - l.x, w.pos.y - l.y) <= E.bank));
    return ready ? "feed" : null;
  }

  /** One hint a place, once [D]: the first time he has stood at a waiting spot for a few seconds with the lantern shut. */
  private hints() {
    if (!E.cue.on) return;
    const k = this.lantern || this.rook().action.kind === "walk" ? null : this.wouldWork(), g = this.game;
    if (!k || this.hinted.has(k)) return void (this.idle = null);
    if (this.idle?.kind !== k) this.idle = { kind: k, since: g.tick };
    if (g.tick - this.idle.since < secs(E.cue.hintAfter)) return;
    this.hinted.add(k);
    this.idle = null;
    this.mark(`hint-${k}`);
    this.flash(E.hints[k]);
  }

  /** The light cue (engine/protocol.ts LightCue): lights asleep and lamp posts within sight, and the button while opening would work. */
  cue(): LightCue | undefined {
    if (!E.cue.on) return undefined;
    const me = this.rook().pos, g = this.game, near = (x: number, y: number) => Math.hypot(x - me.x, y - me.y) <= E.cue.see;
    const still = this.rook().action.kind !== "walk";
    const rings = this.lamps.flatMap((l, i): LightCue["rings"] => {
      // Over its top mark a lamp needs nothing; feeding it would be wrong, so it has no ring (after the moment it was banked).
      const banked = (this.bankedAt.get(i) ?? -1e9) + secs(E.cue.held) > g.tick;
      if (!near(l.x, l.y) || (this.state(l) === "over" && !banked)) return [];
      const light = this.live().some((w) => Math.hypot(w.pos.x - l.x, w.pos.y - l.y) <= E.bank);
      const by = Math.hypot(me.x - l.x, me.y - l.y) <= E.by;
      const state = banked || (light && by && this.lantern && still) ? "met" : light ? "near" : "wait";
      return [{ x: l.x, y: l.y, r: E.bank, state }];
    });
    return {
      asleep: [...this.sleeping.values()].filter((p) => near(p.x, p.y)).map((p) => ({ x: p.x, y: p.y })),
      rings,
      ...(!this.lantern && this.playing() && this.wouldWork() ? { button: true as const } : {}),
    };
  }

  private lose(by: "missed" | "seen" = "missed") {
    if (this.lost || this.end) return;
    this.lost = { at: this.game.tick };
    this.losses.push(this.game.tick - this.t0);
    this.lostBy.push(by);
    this.mark("lost");
    this.rook().action = { kind: "idle" };
    this.flash(by === "seen" ? "It saw the lantern. The watchman takes the stretch back. (Ask him again.)" : "Two missed. The watchman takes the stretch back. (Ask him again.)");
  }

  /**
   * The lantern is always seen (Ladi's lantern rule): the meter fills while it is open. Full, far out in the dark the thing turns
   * its head toward him (the note says so), and after the tell the watchman takes the stretch back.
   */
  private attend() {
    const g = this.game;
    if (this.seen.step(g.tick, this.lantern)) this.mark("seen-full"), this.flash("Far out in the dark, something turns its head toward your lantern.");
    if (this.seen.fullAt >= 0 && g.tick - this.seen.fullAt >= secs(SEEN.tell)) this.lose("seen");
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView());
    if (!a) return;
    if (a.lantern !== undefined) this.lantern = a.lantern;
    if (a.pull !== undefined) this.game.command(ROOK_ID, { action: { kind: "staff", wisp: a.pull }, ...(this.rook().mode !== "pull" ? { toggleMode: true } : {}) });
    else if (a.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): EdgeBotView {
    const g = this.game, a = this.rook().action;
    return {
      tick: g.tick - this.t0,
      rook: { ...this.rook().pos },
      lantern: this.lantern,
      lamps: this.lamps.map((l, i) => ({ i, x: l.x, y: l.y, level: l.level, sink: L.sink[i]!, state: this.state(l), since: l.since < 0 ? -1 : g.tick - l.since })),
      sleeping: [...this.sleeping].map(([id, p]) => ({ id, x: p.x, y: p.y })),
      lights: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, held: this.held(w.id) })),
      held: a.kind === "staff" ? a.wisp : null,
      missed: this.missedCount(),
      lost: !!this.lost,
      losses: this.losses.length,
      end: !!this.end,
      seen: this.seen.level,
    };
  }

  // ------------------------------------------------------------------ helpers

  private rook() {
    return this.game.players[0]!;
  }
  private put(p: readonly [number, number]) {
    const q = this.rook();
    q.pos = q.prev = pt(p[0], p[1]);
    q.action = { kind: "idle" };
    q.path = [];
    q.pathGoal = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
  }
  /** Where the watchman is: ahead of him along the street, from the first lamp to the last over the round. */
  private watchAt(): XY {
    const g = this.game, k = Math.min(1, (g.tick - this.t0) / secs(E.round));
    const x0 = L.x[0]! - 2, x1 = L.x[L.x.length - 1]! + 2;
    return { x: x0 + (x1 - x0) * k, y: E.edgeY + 2 };
  }
  private figures() {
    const g = this.game, p = g.players.find((q) => q.id === WATCH_ID)!, w = this.watchAt();
    p.prev = p.pos;
    p.pos = pt(Math.round(w.x), Math.round(w.y));
    p.action = { kind: "idle" };
  }
  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }
  private held(id: number) {
    const a = this.rook().action;
    return a.kind === "staff" && a.wisp === id;
  }
  private mark(k: string) {
    if (this.times[k] === undefined) this.times[k] = this.game.tick - this.t0;
  }
  private say(text: string) {
    this.lines.push({ who: "", text });
  }
  private flash(text: string) {
    this.note = { text, at: this.game.tick };
  }

  // ------------------------------------------------------------------ views

  private pools(): { x: number; y: number; r: number }[] {
    const me = this.rook().pos, w = this.watchAt();
    return [
      { x: me.x, y: me.y, r: this.lantern ? E.lantern.pool : 0.6 },
      { x: w.x, y: w.y, r: 1.4 },
      // Each lamp's light, by its level; below the low mark it dims sharply (the warning), too small to be seen from the next.
      ...this.lamps.map((l) => ({ x: l.x, y: l.y + 1, r: l.level < L.low ? 0.6 + l.level * 0.4 : 1 + l.level * 0.75 })),
      ...this.live().map((q) => ({ x: q.pos.x, y: q.pos.y, r: E.lightGlow })),
      ...[...this.sleeping.values()].map((p) => ({ x: p.x, y: p.y, r: 0.4 })),
    ];
  }

  private edgeView(): EdgeView {
    const g = this.game;
    return {
      shard: { shown: this.lantern },
      attention: Math.round(this.seen.level * 100) / 100,
      ...(this.seen.fullAt >= 0 ? { turned: true as const } : {}),
      lamps: this.lamps.map((l) => {
        const st = this.state(l);
        return { x: l.x, y: l.y, level: Math.round(l.level * 100) / 100, low: L.low, top: L.top, most: L.most, state: st, ...(st !== "ok" && l.since >= 0 ? { warn: Math.min(1, Math.round(((g.tick - l.since) / secs(E.warn)) * 100) / 100) } : {}), missed: l.missed };
      }),
      watch: this.watchAt(),
      round: Math.min(1, Math.round(((g.tick - this.t0) / secs(E.round)) * 1000) / 1000),
      missed: this.missedCount(),
      missable: E.missable,
      ...(this.note && g.tick - this.note.at < secs(4) ? { note: this.note.text } : {}),
      tries: this.losses.length,
      ...(this.lost ? { lost: true as const } : {}),
      ...(this.end ? { end: { at: this.end.at, ...(this.end.done ? { done: true as const } : {}) } } : {}),
    };
  }

  storyView(): StoryView {
    const me = this.rook().pos;
    const run1 = { banks: 0, of: 1, lit: 0, warmth: -1, of3: 1, dark: false, shades: [], near: 99, tries: this.losses.length };
    void me;
    const cue = this.cue();
    return { run: E.title, movement: 0, title: E.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1, dusk: { pools: this.pools(), sky: 0.12, gone: [], herd: [], herdOf: 0 }, edge: this.edgeView(), ...(cue ? { cue } : {}) };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: E.shrine,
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

  /** The testing panel: `restart`, `miss` (a lamp missed, to see the take-back). */
  debug(cmd: string) {
    if (cmd === "restart") return void ((this.losses.length = 0), this.start());
    if (cmd === "skip") return void (this.t0 = this.game.tick - secs(E.round) + 1);
  }
}
