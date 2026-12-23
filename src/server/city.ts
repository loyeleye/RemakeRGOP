// Arc 1 Part 2, the wreck city's runs (engine/city.ts has the board, the places and every dial).
//
// CityRoom is what runs 7, 8 and 9 share: the round on the one city board with that run's streets shut, the shard in
// his fist (one key: open, a lit pool and pulls; covered, dark, and he still pulls), the night as pools of light (the room's
// own pools, a glow round each loose light, his open pool), the nightshades that keep to the dark and come for him only
// when he is dark (run 1's warmth marks), the glass with its one warning and its bell over the last stretch, a lost
// round's close and retry, the end, the debug page's hooks, the bots' hooks and the recorder. A run adds its own places,
// its own tick (`play`) and its own picture (`extra`).
//
// Run 7, the Fixer's job (Run7Room): the Fixer's porter pulls a cart of crates up the wall lane from the Fixer's door to
// the small gate, and walks only where it is lit; at the light's edge he stops and waits. The lane's lamps are few. Rook
// pulls lights out of the side alleys into the dark gaps ahead and leaves them lit. The gate's two lamps dim as the
// curfew glass runs, its bell rings over the last stretch, and it shuts at curfew. The nightshades stand in the dark
// gaps and never go for the cart or the porter. Lost: curfew before the cart is in, or his warmth; the round again.
// Won: the cart at the gate; it opens a crack, the crates go in, it shuts with him outside, and the picture holds on
// the shut gate and the lift's lit column. Nothing here is ruled; every number is a dial.

import { panelTicks, type PanelsId } from "../engine/panels.js";
import { DIRS, Mover, pt, type Board, type Pt } from "../engine/board.js";
import { Game, TICK_MS, flingOffset, slideStep, type Command, type GameSnapshot, type Guild, type Wisp } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryView } from "../engine/protocol.js";
import { CITY_PLACE, RUN7, SHARD_DIMS, cityAt, cityBoard, cityTile, pathAt, pathLength, type CityDials, type CityRun, type CityView, type XY } from "../engine/city.js";
import { HEAVY, stirView, type Stir } from "../engine/heavy.js";
import { cleanAction } from "./granny.js";
import { Recorder, replay, type RunRecording } from "./recorder.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

export const ROOK_ID = 1;

type Run1 = NonNullable<StoryView["run1"]>;
type Dusk = NonNullable<StoryView["dusk"]>;
/** A pool of light on the board (board tiles). */
export interface Pool {
  x: number;
  y: number;
  r: number;
}
interface Shade {
  id: number;
  x: number;
  y: number;
  /** Where it stands when it isn't coming for him. */
  home: Pt;
  next: number;
  on: boolean;
  grip: number;
  /** Lit out of every dark place near it: not there until the dark is back. */
  gone: boolean;
}
/** What a bot answers each tick: a command for Rook, and `shard: true` to turn the key. */
export type CityBotCmd = Command & { shard?: boolean };
/** Who else is on the board with him: a name, a place (city tiles), and whether the figure runs. */
export interface CityFigure {
  id: number;
  name: string;
  at: XY;
}

/** Each walkable tile's steps from `from` (8-way, no corner cutting; -1 where there is no way), through tiles `ok` allows. */
export function walkField(b: Board, from: Pt, ok?: (p: Pt) => boolean, who: Mover = Mover.Walker): Int32Array {
  const W = b.width, d = new Int32Array(W * b.height).fill(-1), q: Pt[] = [from];
  d[from.y * W + from.x] = 0;
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!;
    for (const dir of DIRS) {
      const n = pt(p.x + dir.x, p.y + dir.y);
      if (!b.inside(n) || d[n.y * W + n.x] !== -1 || !b.canStep(p, dir.x, dir.y, who) || (ok && !ok(n))) continue;
      d[n.y * W + n.x] = d[p.y * W + p.x]! + 1;
      q.push(n);
    }
  }
  return d;
}

export abstract class CityRoom<D extends CityDials = CityDials, V = unknown> {
  protected send: ((m: ServerMsg) => void) | null = null;
  protected game!: Game;
  private stop: (() => void) | null = null;
  private s = 1;
  protected shades: Shade[] = [];
  protected warmth = 3;
  protected shard = true;
  /** How full the shard is (0 to 1), where the run's dials let it run down (`shard.fill`). */
  protected light = 1;
  /** Rook has had his thought about it dimming (once a sitting). */
  private dimSaid = false;
  protected marked = -1;
  protected warned = -1;
  protected closing = -1;
  protected why: string | null = null;
  protected tries = 0;
  protected end: { at: number; done?: true } | null = null;
  /** Each light's own spot (board tiles), by wisp id: where it lies at the start and comes back to. */
  protected spotOf: Pt[] = [];
  /** Each tile's steps from Rook's start on this run's board (-1: not this run's ground; its closed tiles keep him off the rest). */
  protected reachable: Int32Array = new Int32Array(0);

  chain = false;
  /** The stand-in bot plays Rook (the screenshot scripts, ?p2=auto:1). */
  auto = false;
  /** The gameplay thread's bots: called each tick in place of `auto`; its answer is Rook's command (and `shard: true` turns the key). */
  bot: ((v: V) => CityBotCmd | null) | null = null;
  /** Called at the start of every round (the bot's start hook). */
  onRound: ((r: this) => void) | null = null;
  /** The debug page: stand still, and see every nightshade through the dark. */
  dbg = { paused: false, see: false };
  /** The recording (server/recorder.ts), from the first message on. */
  private recorder: Recorder | null = null;
  get rec(): RunRecording | null {
    return this.recorder?.rec ?? null;
  }

  /** A message a run answers itself, before the shared handling: it goes in the recording as every other does. */
  protected recMsg(msg: ClientMsg) {
    this.recorder?.msg(msg);
  }

  abstract readonly run: CityRun;
  /** This run's dials, read live so the debug page and ?p2= reach them. */
  abstract get R(): D;
  /** Where Rook starts, who else is on the board, and the spots the lights lie at (city tiles). */
  protected abstract start(): { rook: XY; others: CityFigure[]; spots: readonly XY[]; extra?: readonly XY[] };
  /** The run's own state, set back at the start of a round (the game is made and everyone placed). */
  protected abstract begin(): void;
  /** The run's own pools of light now (lamps and the like), besides the loose lights' and his own. */
  protected abstract fixed(): Pool[];
  /** Where a nightshade may stand, of the ground he can reach in this run (it must be dark as well). */
  protected abstract shadeGround(p: Pt): boolean;
  /** Who the nightshades keep clear of, and by how far (run 7: the porter and his cart), as if each stood in a pool. */
  protected keepOff(): Pool[] {
    return [];
  }
  /** The run's own tick, after the game has stepped (it may win or lose). */
  protected abstract play(): void;
  /** The glass has run out. */
  protected abstract glassOut(): void;
  /** The end playing out, a tick at a time; true once the page may move on. */
  protected abstract ending(): boolean;
  /** The run's part of the picture. */
  protected abstract extra(): Partial<CityView>;
  /** What a bot sees, and the stand-in that can finish the run. */
  abstract botView(): V;
  protected abstract standIn(v: V): CityBotCmd | null;
  /** The run's own debug commands (after restart, win and lose). */
  protected abstract debugMore(cmd: string): void;
  /** What a frame of the recording holds besides the round, the game's tick, Rook's tile and the shard. */
  protected abstract frameMore(): Record<string, unknown>;

  constructor(
    protected clock: Clock = realClock,
    private seed: () => number = () => Math.floor(Math.random() * 2 ** 31),
  ) {}

  /** Start recording (before the client's hello, so the seeds and every message are in it). */
  record() {
    this.recorder = new Recorder(this.run, this.R, this.auto);
  }

  private drawSeed() {
    const n = this.seed();
    return this.recorder ? this.recorder.seed(n) : n;
  }

  connect(send: (m: ServerMsg) => void) {
    return {
      message: (raw: string) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(raw) as ClientMsg;
        } catch {
          return;
        }
        this.recorder?.msg(msg);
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
        this.s = this.drawSeed() || 1;
        this.round();
        this.endClock();
        this.stop = this.clock.every(TICK_MS, () => this.onTick());
        return;
      case "fight":
        if (msg.shard && this.playing()) this.turnKey();
        return;
      case "panels":
        if (this.panels && msg.done === this.panels.n) (this.panels = null), this.broadcast();
        return;
      case "act": {
        if (!this.playing()) return;
        if (msg.toggleRun || msg.toggleMode) this.game.command(ROOK_ID, { toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode });
        const action = cleanAction(msg.action, this.game);
        if (!action) return;
        if (action.kind === "staff" && !this.canTouch(action.wisp)) return void this.stirIt(action.wisp);
        this.game.command(ROOK_ID, { action });
        return;
      }
    }
  }

  /** The round is on: not ending, not closing, and nothing of the run's own holding it. */
  protected playing() {
    return !this.end && this.closing < 0 && !this.held();
  }

  /** The run holds play a moment (run 7: the gate shutting at curfew, before the black). */
  protected held() {
    return false;
  }

  /** Open or cover the shard. Covered, any pull lets go. */
  turnKey() {
    const F = this.R.shard.fill;
    // Run too far down, it stays covered until it has filled a little.
    if (F && !this.shard && this.light < F.least) return;
    this.shard = !this.shard;
    const me = this.rook();
    if (!this.shard && me.action.kind === "staff" && (this.pullsNeedShard || this.heavy.has(me.action.wisp))) {
      // A heavy light let go settles where it is.
      const w = this.game.wisps[me.action.wisp];
      if (w && this.heavy.has(w.id)) w.target = null;
      me.action = { kind: "idle" };
    }
  }

  /**
   * Whether a pull needs the shard open. No (Ladi, 5 Dec, 6:28 PM: "We don't need to make the shard required to pull ... right now it's
   * mostly to give rook a glow"): open, it is his light and keeps the nightshades off; covered, he is dark and still pulls. Run 9's
   * lantern is the one that does: its beam is what draws a light.
   */
  protected pullsNeedShard = false;

  /** Only a light that is there (and, where the run says so, only with the shard open; a run may forbid more). */
  protected canTouch(wisp: number) {
    return (this.shard || !(this.pullsNeedShard || this.heavy.has(wisp))) && !this.game.away.has(wisp);
  }

  /** The heavy lights (engine/heavy.ts), by id: a light keeps its spot, so the lights of the spots nearest the run's line (a run names it). */
  protected heavy = new Set<number>();
  protected stir: Stir | null = null;

  /** A refused pull on a heavy light in his reach, the shard covered: it stirs (leans toward him, settles back). */
  protected stirIt(wisp: number) {
    const g = this.game, w = g.wisps[wisp], me = this.rook();
    if (this.shard || !w || !this.heavy.has(wisp) || g.away.has(wisp)) return;
    if (Math.max(Math.abs(me.pos.x - w.pos.x), Math.abs(me.pos.y - w.pos.y)) > this.R.shard.reach || !g.board.canSee(me.pos, w.pos)) return;
    if (this.stir && g.tick < this.stir.until) return;
    this.stir = { wisp, until: g.tick + HEAVY.stir };
  }

  /** This run's board: the shrine's, with the run's closed tiles solid (a room may cut its own). */
  protected boardFor(base: Board): Board {
    return cityBoard(base, this.run);
  }

  /** A round from the start: the glass full, his warmth whole, the lights at their spots. */
  round() {
    const R = this.R, shrine = shrineById(R.shrine), st = this.start();
    const board = this.boardFor(shrine.board);
    const spots = st.spots.map(cityTile).filter((q) => board.passable(q, Mover.Wisp));
    const n = Math.max(0, Math.min(Math.round(R.wisps), spots.length));
    // A run's own lights beyond its dial's count (run 9's first-round light in the yard).
    const extra = (st.extra ?? []).map(cityTile).filter((q) => board.passable(q, Mover.Wisp));
    this.spotOf = [...spots.slice(0, n), ...extra];
    this.heavy = new Set();
    this.stir = null;
    this.game = new Game(
      { ...shrine, board, spawnField: spots.length ? spots : shrine.spawnField, farField: [], farShare: 0 },
      [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, ...st.others.map((o) => ({ id: o.id, guild: 0 as Guild, name: o.name }))],
      this.drawSeed() + this.tries,
      [n + extra.length, 0],
      { roundTicks: 1e9 },
    );
    const g = this.game;
    g.respawnPause = R.respawnPause;
    g.pullReach = R.shard.reach;
    g.waterLawHere = true;
    g.blockTell = true;
    g.reachRule = (p, w) => p.id === ROOK_ID && this.canTouch(w.id) && Math.max(Math.abs(p.pos.x - w.pos.x), Math.abs(p.pos.y - w.pos.y)) <= this.R.shard.reach;
    // A light that went out comes back at its own spot.
    g.onReturn = (w) => this.toSpot(w);
    g.wisps.forEach((w) => this.toSpot(w));
    this.place(ROOK_ID, st.rook);
    for (const o of st.others) this.place(o.id, o.at);
    this.reachable = walkField(board, this.rook().pos);
    this.warmth = R.warmth;
    this.shard = R.shard.open > 0;
    this.light = 1;
    this.marked = -1;
    this.warned = -1;
    this.closing = -1;
    this.why = null;
    this.end = null;
    this.begin();
    this.shades = [];
    // One to each dark stretch of the run's ground, the widest first, and round again while there are more of them.
    const gaps = this.darkGaps();
    for (let i = 0; i < R.shades.count && gaps.length; i++) {
      const gap = gaps[i % gaps.length]!;
      let at = gap[Math.floor(this.rand() * gap.length)]!;
      for (let k = 0; k < 12 && this.shades.some((s) => Math.hypot(s.x - at.x, s.y - at.y) < 3); k++) at = gap[Math.floor(this.rand() * gap.length)]!;
      this.shades.push({ id: i, x: at.x, y: at.y, home: at, next: g.tick + 1 + Math.floor(this.rand() * 3), on: false, grip: 0, gone: false });
    }
    this.onRound?.(this);
  }

  private toSpot(w: Wisp) {
    const q = this.spotOf[w.id];
    if (q) w.pos = w.prev = { ...q };
    w.target = null;
  }

  /** Stand someone on a city tile (a point between tiles rounds up). */
  protected place(id: number, at: XY) {
    const p = this.player(id), q = cityTile(at);
    p.pos = p.prev = q;
    p.action = { kind: "idle" };
  }

  /** A still over the run's end (engine/panels.ts), raised by a run on the tick it is due. */
  protected panels: { id: PanelsId; n: number; ticks: number } | null = null;
  private panelsN = 0;
  /** The still due on this tick of the end, if any. */
  protected endPanels(): PanelsId | null {
    return null;
  }

  onTick() {
    if (this.end?.done || this.dbg.paused) return;
    this.recorder?.tick(this.R, this.auto);
    this.tick();
    if (this.recorder) {
      const me = this.rook().pos;
      this.recorder.frame({ round: this.tries, tick: this.game.tick, rook: [me.x, me.y], shard: this.shard, warmth: this.warmth, ...this.frameMore() });
    }
  }

  private tick() {
    const g = this.game, R = this.R;
    // The round is lost: a moment black, then the round again.
    if (this.closing >= 0) {
      if ((g.tick - this.closing) * TICK_MS >= R.closeSec * 1000) {
        this.tries++;
        this.round();
      } else g.tick++;
      return this.broadcast();
    }
    if (this.end) {
      // A still over the end (endPanels): everything waits for it, or for panelTicks if the page never answers.
      if (this.panels) {
        if (++this.panels.ticks <= panelTicks(this.panels.id)) return this.broadcast();
        this.panels = null;
      }
      g.step();
      const due = this.endPanels();
      if (due) this.panels = { id: due, n: ++this.panelsN, ticks: 0 };
      if (this.ending()) (this.end.done = true), this.endClock();
      return this.broadcast();
    }
    if (this.held()) {
      g.tick++;
      this.play();
      return this.broadcast();
    }
    this.drive();
    this.shardFill();
    g.step();
    this.play();
    if (this.end || this.closing >= 0 || this.held()) return this.broadcast();
    this.hunt();
    const left = R.glass - g.tick;
    if (left === R.warn) this.warned = g.tick;
    if (left <= 0) this.glassOut();
    else if (this.warmth <= 0) this.lose("warmth");
    this.broadcast();
  }

  /** Rook's bot, when one plays him: the gameplay thread's hook, or the stand-in. */
  private drive() {
    const play = this.bot ?? (this.auto ? (v: V) => this.standIn(v) : null);
    if (!play) return;
    const cmd = play(this.botView());
    if (cmd?.shard) this.turnKey();
    if (cmd && (cmd.action || cmd.toggleRun || cmd.toggleMode)) {
      if (cmd.action?.kind === "staff" && !this.canTouch(cmd.action.wisp)) return void this.stirIt(cmd.action.wisp);
      this.game.command(ROOK_ID, cmd);
    }
  }

  // ------------------------------------------------------------------ the light

  protected rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }

  protected player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  protected rook() {
    return this.player(ROOK_ID);
  }

  /** The lights that are there (not gone out and waiting to come back). */
  protected live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }

  /** The pools the ground is lit by, without his own: the run's, and the glow round each loose light. */
  protected ground(): Pool[] {
    const glow = this.R.glow;
    return [...this.fixed().filter((p) => p.r > 0), ...this.live().map((w) => ({ x: w.pos.x, y: w.pos.y, r: glow }))];
  }

  /** Every pool: the ground's, and his own while the shard is open. */
  pools(): Pool[] {
    const me = this.rook().pos;
    return this.shard ? [...this.ground(), { x: me.x, y: me.y, r: this.shardPool() }] : this.ground();
  }

  /** His own pool now: the dial's, smaller as the shard runs down. */
  protected shardPool() {
    const S = this.R.shard, F = S.fill;
    // To two places, as the dark's pools are sent, so the page can tell his pool from the others by its size.
    return F ? Math.round(S.pool * (F.small + (1 - F.small) * this.light) * 100) / 100 : S.pool;
  }

  /** Her light away from her: uncovered it runs down, and run right down it covers itself; covered it fills. */
  private shardFill() {
    const F = this.R.shard.fill;
    if (!F) return;
    if (!this.shard) return void (this.light = Math.min(1, this.light + 1 / Math.max(1, F.back)));
    this.light = Math.max(0, this.light - 1 / Math.max(1, F.full));
    if (this.light <= F.thought && !this.dimSaid) (this.dimSaid = true), this.send?.({ t: "say", lines: [{ who: SHARD_DIMS.who, text: SHARD_DIMS.text, thought: true, quiet: true, draft: true, player: ROOK_ID }] });
    if (this.light <= 0) this.shard = false;
  }

  /** In the light: inside any pool (by `slack` tiles more). */
  protected inLight(p: { x: number; y: number }, slack = 0, pools: Pool[] = this.pools()) {
    return pools.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.r + slack);
  }

  // ------------------------------------------------------------------ the nightshades

  /** The run's dark ground as its separate stretches (each joined up, at least 3 tiles), the widest first. */
  private darkGaps(): Pt[][] {
    const b = this.game.board, W = b.width, left = new Map<number, Pt>(this.darkGround().map((q) => [q.y * W + q.x, q])), out: Pt[][] = [];
    for (const [k0, q0] of left) {
      const gap = [q0];
      left.delete(k0);
      for (let i = 0; i < gap.length; i++)
        for (const dir of DIRS) {
          const n = left.get((gap[i]!.y + dir.y) * W + gap[i]!.x + dir.x);
          if (n && Math.abs(n.x - gap[i]!.x) <= 1 && b.canStep(gap[i]!, dir.x, dir.y, Mover.Walker)) (left.delete(n.y * W + n.x), gap.push(n));
        }
      if (gap.length >= 3) out.push(gap);
    }
    return out.sort((a, c) => c.length - a.length);
  }

  /** The run's dark ground now: where a nightshade may stand. */
  private darkGround(): Pt[] {
    const b = this.game.board, pools = [...this.pools(), ...this.keepOff()], out: Pt[] = [];
    for (let y = 0; y < b.height; y++)
      for (let x = 0; x < b.width; x++) {
        const q = pt(x, y);
        if (this.reachable[y * b.width + x]! >= 0 && this.shadeGround(q) && !this.inLight(q, 0.5, pools)) out.push(q);
      }
    return out;
  }

  /** The dark tile of the run's ground nearest a point, within `far` tiles (null: none). */
  private darkNear(p: { x: number; y: number }, pools: Pool[], far = 10): Pt | null {
    const b = this.game.board, c = pt(Math.round(p.x), Math.round(p.y));
    let best: Pt | null = null, bd = Infinity;
    for (let dy = -far; dy <= far; dy++)
      for (let dx = -far; dx <= far; dx++) {
        const q = pt(c.x + dx, c.y + dy), d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d >= bd || !b.inside(q) || !(this.reachable[q.y * b.width + q.x]! >= 0) || !this.shadeGround(q) || this.inLight(q, 0.3, pools)) continue;
        (best = q), (bd = d);
      }
    return best;
  }

  /**
   * Run 1's nightshades on the city's ground: each keeps to its dark place and never stands in light. Light reaching one
   * sends it to the nearest dark; with none near, it is gone until the dark is back. They come for him only while he is
   * dark (covered, outside every pool), along the dark ground; beside him they take hold, a warmth mark now and one more
   * every `again` ticks.
   */
  private hunt() {
    const g = this.game, b = g.board, S = this.R.shades, me = this.rook(), lit = this.pools(), dark = !this.inLight(me.pos, 0, lit);
    // Where they will not stand: in any light, or near whoever the run keeps them off.
    const pools = [...lit, ...this.keepOff()];
    // His way in, through the dark only (he is in it himself).
    const toHim = dark ? walkField(b, me.pos, (q) => !this.inLight(q, 0, pools)) : null;
    for (const s of this.shades) {
      const d = Math.hypot(me.pos.x - s.x, me.pos.y - s.y);
      if (dark && !s.gone && d <= S.hold1 && this.mayHold(s)) {
        if (!s.on) (s.on = true), (s.grip = S.again), this.mark();
        else if (--s.grip <= 0) (s.grip = S.again), this.mark();
        continue;
      }
      if (d > S.free) s.on = false;
      if (s.gone || this.inLight(s, 0, pools)) {
        const at = this.darkNear(s.gone ? s.home : s, pools);
        s.gone = !at;
        if (at) (s.x = at.x), (s.y = at.y), (s.on = false);
        continue;
      }
      if (g.tick < s.next) continue;
      s.next = g.tick + S.hold[0] + Math.floor(this.rand() * (S.hold[1] - S.hold[0] + 1));
      const want = S.jump[0] + Math.floor(this.rand() * (S.jump[1] - S.jump[0] + 1));
      const at = pt(Math.round(s.x), Math.round(s.y));
      const near = toHim ? toHim[at.y * b.width + at.x]! : -1;
      const chase = near >= 0 && near <= S.reach;
      // Its own place, unless that is lit now (then it stays where it has got to).
      const field = chase ? toHim! : (s.home.x === at.x && s.home.y === at.y) || this.inLight(s.home, 0, pools) ? null : walkField(b, s.home, (q) => !this.inLight(q, 0, pools));
      if (!field) continue;
      let cur = at;
      for (let k = 0; k < want; k++) {
        const here = field[cur.y * b.width + cur.x]!;
        if (here <= 0) break;
        // Beside him is as near as it comes (it takes hold from there): from a corner of his tile it steps round to a side.
        const near1 = chase && here === 1, held = Math.hypot(cur.x - me.pos.x, cur.y - me.pos.y) <= S.hold1;
        if (near1 && held) break;
        const next = DIRS.map((dir) => pt(cur.x + dir.x, cur.y + dir.y)).find((n) => b.inside(n) && b.canStep(cur, n.x - cur.x, n.y - cur.y, Mover.Walker) && (near1 ? field[n.y * b.width + n.x] === 1 && Math.hypot(n.x - me.pos.x, n.y - me.pos.y) <= S.hold1 : field[n.y * b.width + n.x] === here - 1));
        if (!next) break;
        cur = next;
      }
      (s.x = cur.x), (s.y = cur.y);
    }
  }

  /** Whether a nightshade beside him may take hold now (run 9: not one that stands in light, his beam's or any other). */
  protected mayHold(_s: { x: number; y: number }) {
    return true;
  }

  private mark() {
    this.warmth = Math.max(0, this.warmth - 1);
    this.marked = this.game.tick;
  }

  // ------------------------------------------------------------------ the end

  /** The round is lost: a moment black, the round again. */
  protected lose(why: string) {
    this.closing = this.game.tick;
    this.why = why;
    this.rook().action = { kind: "idle" };
  }

  /** The run is won: its end plays out (`ending`), then the page moves on. */
  protected win() {
    this.end = { at: this.game.tick };
    this.rook().action = { kind: "idle" };
    this.broadcast();
  }

  /** The debug page's actions: restart, win, lose, and the run's own. */
  debug(cmd: string) {
    this.recorder?.debug(cmd);
    if (cmd === "restart") (this.tries++, this.round());
    else this.debugMore(cmd);
    this.broadcast();
  }

  // ------------------------------------------------------------------ wire

  /** A light's dimness on screen (0 to 1), where a run dims them. */
  protected dimOf(_wisp: number): number {
    return 0;
  }

  private snap(): GameSnapshot {
    const s = this.game.snapshot();
    for (const w of s.wisps) {
      const d = this.dimOf(w.id);
      if (d > 0) w.dim = Math.min(0.85, d);
    }
    return s;
  }

  protected broadcast() {
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.snap(), tickMs: TICK_MS });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  run1View(): Run1 {
    const me = this.rook().pos, e = this.end;
    const shown = this.shades.filter((s) => !s.gone);
    return {
      banks: 0,
      of: 1,
      lit: 0,
      warmth: this.warmth,
      of3: this.R.warmth,
      dark: !this.inLight(me),
      shades: e ? [] : shown.map((s) => ({ id: s.id, x: s.x, y: s.y, on: s.on })),
      near: Math.min(99, ...shown.map((s) => Math.hypot(s.x - me.x, s.y - me.y))),
      ...(this.marked >= 0 ? { marked: this.marked } : {}),
      ...(this.closing >= 0 ? { closing: this.closing } : {}),
      tries: this.tries,
      ...(e ? { end: { at: e.at, ...(e.done ? { done: true as const } : {}) } } : {}),
    };
  }

  /** The dark and its pools (StoryView.dusk takes 16 at most): the ones nearest what the picture is on. */
  duskView(): Dusk {
    const c = this.eye();
    const near = this.pools().map((p) => ({ p, d: Math.hypot(p.x - c.x, p.y - c.y) - p.r })).sort((a, b) => a.d - b.d).slice(0, 16);
    return { pools: near.map(({ p }) => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), r: +p.r.toFixed(2) })), sky: this.R.sky };
  }

  /** What the picture is on (board tiles): Rook, unless a run's end holds it elsewhere. */
  protected eye(): { x: number; y: number } {
    return this.rook().pos;
  }

  cityView(): CityView {
    const R = this.R, g = this.game;
    return {
      run: this.run,
      left: Math.max(0, R.glass - g.tick),
      of: R.glass,
      ...(this.heavy.size ? { heavy: [...this.heavy] } : {}),
      ...(stirView(this.stir, this.game.tick) ? { stir: stirView(this.stir, this.game.tick)! } : {}),
      shard: { shown: this.shard, glow: this.shard ? 1 : 0, of: 1, ...(R.shard.fill ? { fill: this.light, ...(!this.shard && this.light < R.shard.fill.least ? { low: true as const } : {}) } : {}) },
      pool: this.shardPool(),
      reach: R.shard.reach,
      ...(this.warned >= 0 ? { warned: this.warned } : {}),
      bell: { ...R.bell },
      ...(this.why ? { why: this.why } : {}),
      ...(this.dbg.see ? { see: true as const } : {}),
      ...this.extra(),
    };
  }

  storyView(): StoryView {
    const R = this.R;
    return { run: R.title, movement: 0, title: R.title, ...(this.panels ? { panels: { id: this.panels.id, n: this.panels.n } } : {}), ring: null, mark: null, kes: 0, rival: null, note: "", run1: this.run1View(), dusk: this.duskView(), city: this.cityView() };
  }

  view(): RoomView {
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: this.R.shrine,
      teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
      countdown: 0,
      lastScores: null,
      roundTicks: this.R.glass,
      story: this.storyView(),
    };
  }

  /** For tests and bots. */
  get base() {
    return { game: this.game, warmth: this.warmth, shades: this.shades, tries: this.tries, end: this.end, closing: this.closing, why: this.why, shard: this.shard };
  }
}

// ---------------------------------------------------------------------- bots' helpers (any city run)

/** Where a light at `light` ends up if he stands on `stand` and pulls until it stops: the engine's own steps (round a post, along a wall). Null: he can't reach or see it from there, at the start or on its way. */
export function pullEnd(g: Game, stand: Pt, light: Pt): Pt | null {
  const b = g.board, R = g.pullReach;
  let at = light;
  for (let k = 0; k < 2 * R + 4; k++) {
    if (Math.max(Math.abs(stand.x - at.x), Math.abs(stand.y - at.y)) > R || !b.canSee(stand, at)) return null;
    const off = flingOffset(stand, at, "pull");
    if (off.x === 0 && off.y === 0) break;
    const step = slideStep(b, at, Math.sign(off.x), Math.sign(off.y), Math.abs(off.x), Math.abs(off.y));
    if (!step) break;
    at = pt(at.x + step[0], at.y + step[1]);
  }
  return at;
}

/**
 * One leg of bringing a light to a tile by pulls: where to stand so that pulling it until it stops leaves it nearest the
 * goal. `field` is each tile's steps from the goal for a light (walkField with Mover.Wisp); `walk` each tile's steps
 * from where he is (walkField), so he only stands where he can get to, the nearer the better. Null: no pull brings it nearer.
 */
export function pullLeg(g: Game, light: Pt, field: Int32Array, walk: Int32Array): { stand: Pt; lands: Pt } | null {
  const b = g.board, W = b.width, R = g.pullReach, at = field[light.y * W + light.x]!;
  let best: { stand: Pt; lands: Pt } | null = null, bd = at < 0 ? Infinity : at, bw = Infinity;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const stand = pt(light.x + dx, light.y + dy);
      if (!b.inside(stand) || (dx === 0 && dy === 0)) continue;
      const w = walk[stand.y * W + stand.x]!;
      if (w < 0) continue;
      const lands = pullEnd(g, stand, light);
      if (!lands) continue;
      const d = field[lands.y * W + lands.x]!;
      if (d < 0 || d > bd || (d === bd && (d === at || w >= bw))) continue;
      (best = { stand, lands }), (bd = d), (bw = w);
    }
  return best;
}

// ---------------------------------------------------------------------- run 7

const PORTER_ID = 2;
const P7 = CITY_PLACE.run7;

/** What a bot sees of run 7 each tick (board tiles). */
export interface Run7BotView {
  run: 7;
  tick: number;
  /** Ticks left on the curfew glass. */
  left: number;
  shard: boolean;
  /** How full the shard is (0 to 1): it runs down uncovered and fills covered, and cannot be uncovered below RUN7.shard.fill.least. */
  light: number;
  warmth: number;
  rook: Pt;
  /** The cart: how far along its line of how far, where it is, and the porter (his place, and whether he is waiting at the dark's edge). */
  cart: { at: number; of: number; x: number; y: number };
  porter: { x: number; y: number; waiting: boolean };
  /** The pools that light the porter's way now. */
  pools: Pool[];
  /** How far along the cart's line the porter's way first goes dark (null: lit to the gate), and his place there. */
  dark: { at: number; x: number; y: number } | null;
  /** Each light: where it is, whether it is still at its own spot, and whether he holds it. */
  wisps: { id: number; x: number; y: number; home: boolean; held: boolean; dim: boolean; /** A heavy light: it comes only with the shard shown. */ heavy?: true }[];
  shades: { x: number; y: number; on: boolean }[];
  /** The porter's place when the cart is `at` along its line (for planning). */
  porterAt(at: number): { x: number; y: number };
  game: Game;
}
export type Run7Bot = (v: Run7BotView) => CityBotCmd | null;

/**
 * The stand-in for the gameplay thread's bots (room.auto): it finds where the porter's way first goes dark, takes the
 * light at its own spot that is the shortest job, and brings it by pulls, a leg at a time, to the porter's line just past
 * the dark's edge; then the next. Not a tuned player.
 */
export const standIn7: Run7Bot = (v) => {
  const g = v.game, b = g.board, me = g.players.find((p) => p.id === ROOK_ID)!;
  const run = (to: Pt): CityBotCmd => (me.pos.x === to.x && me.pos.y === to.y ? {} : { action: { kind: "walk", to }, toggleRun: !me.run });
  // The shard is only his glow and runs down (the gameplay thread's policy, 5 Dec): covered on lit ground, shown on dark ground while a
  // nightshade is within 5 tiles, where it has filled enough to show. The pulling goes on either way.
  const F = RUN7.shard.fill;
  if (F) {
    const lit = v.pools.some((q) => !(v.shard && q.x === me.pos.x && q.y === me.pos.y) && Math.hypot(q.x - me.pos.x, q.y - me.pos.y) <= q.r);
    // A heavy light comes only with the shard shown: it shows it at the stand for that pull, and waits there while the shard is too dim.
    const j = jobs.get(g), hv = !!j && !!v.wisps.find((q) => q.id === j.wisp)?.heavy && !!j.stand && me.pos.x === j.stand.x && me.pos.y === j.stand.y;
    const want = hv || (!lit && v.shades.some((q) => Math.hypot(q.x - me.pos.x, q.y - me.pos.y) <= 5));
    if (want !== v.shard && (!want || v.light >= F.least)) return { shard: true };
    if (hv && !v.shard) return null;
  } else if (!v.shard) return { shard: true };
  let job = jobs.get(g) ?? null;
  // A job is done once its light lies still on its tile, or is gone.
  if (job) {
    const w = v.wisps.find((q) => q.id === job!.wisp);
    if (!w || (w.x === job.to.x && w.y === job.to.y)) (job = null), jobs.delete(g);
  }
  if (!job) {
    if (!v.dark) return me.action.kind === "staff" ? { action: { kind: "idle" } } : null;
    // Just past the dark's edge on his line, so the new pool joins the lit ground behind it.
    const glow = RUN7.glow, p = v.porterAt(v.dark.at + Math.max(0.5, glow - 0.75));
    let to = pt(Math.round(p.x), Math.round(p.y));
    if (!b.passable(to, Mover.Wisp) || !b.passable(to, Mover.Walker)) to = pt(Math.round(v.dark.x), Math.round(v.dark.y));
    const field = walkField(b, to, undefined, Mover.Wisp);
    const free = v.wisps.filter((w) => w.home && field[w.y * b.width + w.x]! >= 0).sort((a, c) => field[a.y * b.width + a.x]! + Math.hypot(a.x - me.pos.x, a.y - me.pos.y) - (field[c.y * b.width + c.x]! + Math.hypot(c.x - me.pos.x, c.y - me.pos.y)));
    if (!free[0]) return null;
    job = { wisp: free[0].id, to, field, stand: null, still: 0, at: null };
    jobs.set(g, job);
  }
  const w = g.wisps[job.wisp]!, here = w.pos;
  // The light has stopped short of where this leg should leave it (or was never moved): plan the leg from where it is.
  const moved = !job.at || job.at.x !== here.x || job.at.y !== here.y;
  job.still = moved ? 0 : job.still + 1;
  job.at = { ...here };
  if (!job.stand || (job.still >= 2 && !(me.action.kind === "walk"))) {
    const leg = pullLeg(g, here, job.field, walkField(b, me.pos));
    if (!leg) return (jobs.delete(g), { action: { kind: "idle" } });
    job.stand = leg.stand;
    job.still = 0;
  }
  const st = job.stand;
  if (me.pos.x !== st.x || me.pos.y !== st.y) return run(st);
  if (me.action.kind === "staff" && me.action.wisp === w.id) return null;
  return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" };
};
const jobs = new WeakMap<Game, { wisp: number; to: Pt; field: Int32Array; stand: Pt | null; still: number; at: Pt | null }>();

/** A recording of run 7 (server/recorder.ts). Its frames: the round, the game's tick, Rook's tile, the shard, his warmth, and how far along the cart is. */
export type Run7Recording = RunRecording;

/** Plays a run 7 recording back in a fresh room, tick for tick (its dials are set on RUN7; put them back yourself if other tests share them). */
export function replayRun7(rec: Run7Recording, each?: (r: Run7Room, at: number) => void): Run7Room {
  return replay(rec, RUN7, (seed) => new Run7Room({ every: () => () => {} }, seed), each);
}

export class Run7Room extends CityRoom<typeof RUN7, Run7BotView> {
  readonly run = 7 as const;
  get R() {
    return RUN7;
  }
  /** How far along its line the cart is (tiles), whether the porter stepped this tick, and the tick the gate shut at curfew. */
  private at = 0;
  private stepped = false;
  private shut = -1;
  /** Ticks each light has rested off its own spot (RUN7.stay). */
  private rest = new Map<number, number>();
  private readonly len = pathLength(P7.cart);

  protected start() {
    return { rook: P7.start.rook, others: [{ id: PORTER_ID, name: "The porter", at: P7.start.porter }], spots: P7.wisps };
  }

  protected begin() {
    this.at = 0;
    this.stepped = false;
    this.shut = -1;
    this.rest.clear();
    this.rook().run = true;
    this.player(PORTER_ID).run = false;
    this.standPorter();
    // The heavy lights: those of the spots nearest the porter's line.
    const near = (q: Pt) => {
      let d = Infinity;
      for (let at = 0; at <= this.len; at += 0.5) d = Math.min(d, Math.hypot(this.porterAt(at).x - q.x, this.porterAt(at).y - q.y));
      return d;
    };
    const order = this.spotOf.map((q, id) => ({ id, d: near(q) })).sort((x, y) => x.d - y.d || x.id - y.id);
    for (const o of order.slice(0, Math.max(0, Math.round(RUN7.heavy.near)))) this.heavy.add(o.id);
  }

  /** The gate's lamps: full at the start, down to `low` of that as the glass runs, out once it has shut. */
  private gateLamps() {
    const R = RUN7, k = Math.max(0, Math.min(1, 1 - this.game.tick / Math.max(1, R.glass)));
    if (this.shut >= 0) return 0;
    if (this.end) return this.endPart() === "hold" || this.endPart() === "done" ? 0 : this.endGlow;
    return R.gate.low + (1 - R.gate.low) * k;
  }
  /** The lamps as they were when the cart came in (they hold there while the crates go in). */
  private endGlow = 1;

  protected fixed(): Pool[] {
    const R = RUN7, door = cityAt(CITY_PLACE.doors.fixer.door), gate = R.gate.pool * this.gateLamps();
    return [
      ...P7.lamps.map((l) => ({ ...cityAt(l), r: R.lamp.pool })),
      { ...door, r: R.door.pool },
      ...P7.gateLamps.map((l) => ({ ...cityAt(l), r: gate })),
    ];
  }

  /** The lane north of the Fixer's street and its alleys: the Fixer's own street is his people's. */
  protected shadeGround(p: Pt) {
    return p.y - cityTile([0, 0]).y <= -6;
  }

  protected held() {
    return this.shut >= 0 && this.closing < 0;
  }

  /** They never go for the cart or the porter: none stands within `shades.off` of either. */
  protected keepOff(): Pool[] {
    const r = RUN7.shades.off, c = this.cartAt(), p = this.porterAt(this.at);
    return [{ x: c.x, y: c.y, r }, { x: p.x, y: p.y, r }];
  }

  protected canTouch(wisp: number) {
    if (!super.canTouch(wisp)) return false;
    const out = RUN7.out;
    if (out <= 0 || !this.atSpot(wisp)) return true;
    return this.live().filter((w) => !this.atSpot(w.id)).length < out;
  }

  private atSpot(wisp: number) {
    const w = this.game.wisps[wisp], q = this.spotOf[wisp];
    return !!w && !!q && w.pos.x === q.x && w.pos.y === q.y;
  }

  /** The porter's place (board coordinates, between tiles) when the cart is `at` along its line: `lead` ahead of it, `side` to the left of the way it heads. */
  porterAt(at: number): { x: number; y: number } {
    const C = RUN7.cart, c = pathAt(P7.cart, at), p = pathAt(P7.cart, at + C.lead);
    const dx = p[0] - c[0], dy = p[1] - c[1], d = Math.hypot(dx, dy) || 1;
    // Left of the way he heads, y growing south: heading north, west.
    return cityAt([p[0] + (dy / d) * C.side, p[1] - (dx / d) * C.side]);
  }

  /** The cart's place (board coordinates) and heading. */
  private cartAt(at = this.at) {
    const c = pathAt(P7.cart, at), n = pathAt(P7.cart, at + 0.01);
    return { ...cityAt(c), dir: Math.atan2(n[1] - c[1], n[0] - c[0]) };
  }

  /** Lit ground for the porter: inside a lamp's pool or a loose light's (and Rook's own, if `porter.rook` says so), by `edge`. */
  private litFor(p: { x: number; y: number }, pools = this.porterPools()) {
    return this.inLight(p, -RUN7.porter.edge, pools);
  }

  private porterPools(): Pool[] {
    return RUN7.porter.rook > 0 ? this.pools() : this.ground();
  }

  /** Put the porter's figure on the tile he is at: his own, or the cart's line or its other side where a lamp post stands in his way. */
  private standPorter() {
    const b = this.game.board, C = RUN7.cart, p = this.player(PORTER_ID);
    const mine = this.porterAt(this.at), mid = cityAt(pathAt(P7.cart, this.at + C.lead));
    const other = { x: 2 * mid.x - mine.x, y: 2 * mid.y - mine.y };
    const to = [mine, other, mid].map((q) => pt(Math.round(q.x), Math.round(q.y))).find((q) => b.passable(q, Mover.Walker));
    if (to && (to.x !== p.pos.x || to.y !== p.pos.y)) (p.facing = pt(Math.sign(to.x - p.pos.x), Math.sign(to.y - p.pos.y))), (p.pos = to), (p.moved = true);
  }

  protected play() {
    const g = this.game, R = RUN7;
    // Curfew: the gate's lamps are out and it stays shut; a moment, then the black.
    if (this.shut >= 0) {
      if (g.tick - this.shut >= R.shutTicks) this.lose("curfew");
      return;
    }
    this.burn();
    // The porter: on while the ground he would step onto is lit, a part-step at a time; at the light's edge he waits.
    const pools = this.porterPools(), from = this.at;
    for (let left = R.cart.speed; left > 1e-9 && this.at < this.len; ) {
      const d = Math.min(Math.max(0.05, R.porter.step), left, this.len - this.at);
      if (!this.litFor(this.porterAt(this.at + d), pools)) break;
      this.at += d;
      left -= d;
    }
    this.stepped = this.at > from;
    this.standPorter();
    if (this.at >= this.len - 1e-6) {
      this.at = this.len;
      this.endGlow = this.gateLamps();
      // He is kept back from the gate: the maps thread's place for him, behind the cart.
      const held = cityTile(P7.end.rookHeld);
      this.win();
      g.command(ROOK_ID, { action: { kind: "walk", to: held } });
    }
  }

  /** RUN7.stay: a light left resting off its spot burns that long, dims, goes out, and is back at its spot after the pause. */
  private burn() {
    const g = this.game, R = RUN7;
    if (R.stay <= 0) return void this.rest.clear();
    for (const w of this.live()) {
      const moving = w.holder !== null || w.target !== null || w.pos.x !== w.prev.x || w.pos.y !== w.prev.y;
      if (moving || this.atSpot(w.id)) {
        this.rest.delete(w.id);
        continue;
      }
      const n = (this.rest.get(w.id) ?? 0) + 1;
      this.rest.set(w.id, n);
      if (n >= R.stay + R.dim) (this.rest.delete(w.id), g.away.set(w.id, g.tick + Math.max(1, R.respawnPause)));
    }
  }

  protected dimOf(wisp: number) {
    const n = this.rest.get(wisp) ?? 0;
    return RUN7.stay > 0 && n > RUN7.stay ? (n - RUN7.stay) / Math.max(1, RUN7.dim) : 0;
  }

  protected glassOut() {
    this.shut = this.game.tick;
    this.rook().action = { kind: "idle" };
  }

  /** Which part of the end is playing, by the ticks since the cart came in. */
  /** 7e, the gate (the story thread's beat, ruled by Ladi 11 Dec: "One still, no lines"): as the crates start in, the crack in the gate. */
  private crackAt = -1;
  protected endPanels(): PanelsId | null {
    if (!RUN7.crack || !this.end || this.crackAt === this.end.at || this.endPart() !== "crates") return null;
    this.crackAt = this.end.at;
    return "run7-crack";
  }

  private endPart(): "open" | "crates" | "shut" | "hold" | "done" {
    const E = RUN7.end, n = this.end ? this.game.tick - this.end.at : 0;
    return n < E.open ? "open" : n < E.open + E.crates ? "crates" : n < E.open + E.crates + E.shut ? "shut" : n < E.open + E.crates + E.shut + E.hold ? "hold" : "done";
  }

  protected ending() {
    return this.endPart() === "done";
  }

  /** The picture holds on the gate once the cart is in. */
  protected eye() {
    return this.end ? this.gateEye() : this.rook().pos;
  }

  private gateEye() {
    const [x0, y0, x1, y1] = P7.gate, a = cityAt([x0, y0]), c = cityAt([x1, y1]);
    return { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
  }

  protected extra(): Partial<CityView> {
    const R = RUN7, g = this.game, E = R.end, c = this.cartAt(), e = this.end;
    const n = e ? g.tick - e.at : 0, part = e ? this.endPart() : null;
    // The gate: shut all night; a crack as the crates go in; shut again.
    const open = !e ? 0 : n < E.open ? n / Math.max(1, E.open) : n < E.open + E.crates ? 1 : Math.max(0, 1 - (n - E.open - E.crates) / Math.max(1, E.shut));
    const crates = !e ? 1 : n < E.open ? 1 : Math.max(0, 1 - (n - E.open) / Math.max(1, E.crates));
    return {
      cart: { x: +c.x.toFixed(3), y: +c.y.toFixed(3), dir: +c.dir.toFixed(4), at: +this.at.toFixed(3), of: this.len, pips: Math.min(R.pips, Math.floor((this.at / this.len) * R.pips + 1e-6)), pipsOf: R.pips, waiting: !e && this.shut < 0 && !this.stepped && this.at < this.len, crates: +crates.toFixed(3) },
      porter: PORTER_ID,
      lamps: P7.lamps.map((l) => ({ ...cityAt(l), r: R.lamp.pool })),
      doors: [{ ...cityAt(CITY_PLACE.doors.fixer.door), r: R.door.pool }],
      gate: { lamps: +this.gateLamps().toFixed(3), open: +open.toFixed(3), ...(this.shut >= 0 ? { shut: this.shut } : {}) },
      ...(e && part ? { end: { at: e.at, part: part === "done" ? ("hold" as const) : part, look: this.gateEye() } } : {}),
    };
  }

  botView(): Run7BotView {
    const g = this.game, c = this.cartAt(), p = this.porterAt(this.at), pools = this.porterPools();
    let dark: Run7BotView["dark"] = null;
    for (let at = this.at; at <= this.len + 1e-6 && !dark; at += 0.25) {
      const q = this.porterAt(Math.min(this.len, at));
      if (!this.litFor(q, pools)) dark = { at: Math.min(this.len, at), x: q.x, y: q.y };
    }
    return {
      run: 7,
      tick: g.tick,
      left: RUN7.glass - g.tick,
      shard: this.shard,
      light: this.light,
      warmth: this.warmth,
      rook: { ...this.rook().pos },
      cart: { at: this.at, of: this.len, x: c.x, y: c.y },
      porter: { x: p.x, y: p.y, waiting: !this.stepped && this.at < this.len },
      pools,
      dark,
      wisps: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, home: this.atSpot(w.id), held: w.holder !== null, dim: this.dimOf(w.id) > 0, ...(this.heavy.has(w.id) ? { heavy: true as const } : {}) })),
      shades: this.shades.filter((s) => !s.gone).map((s) => ({ x: s.x, y: s.y, on: s.on })),
      porterAt: (at) => this.porterAt(at),
      game: g,
    };
  }

  protected standIn(v: Run7BotView) {
    return standIn7(v);
  }

  /** "win": the cart at the gate now. "lose": curfew now. "near": the cart at the last lamp, to look at the gate's end. */
  protected debugMore(cmd: string) {
    if (!this.playing()) return;
    if (cmd === "win") (this.at = this.len - 1e-9), this.play();
    else if (cmd === "lose") this.glassOut();
    else if (cmd === "near") {
      this.at = Math.max(this.at, this.len - 8);
      this.standPorter();
      this.place(ROOK_ID, [5, -36]);
    }
  }

  protected frameMore() {
    return { cart: +this.at.toFixed(3) };
  }

  /** For tests and bots. */
  get state() {
    return { ...this.base, at: this.at, len: this.len, shut: this.shut, waiting: !this.stepped && this.at < this.len, porter: this.player(PORTER_ID).pos, spots: this.spotOf, gate: this.gateLamps() };
  }
}
