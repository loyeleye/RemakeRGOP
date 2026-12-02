// Arc 1 Part 2, the border run: lighting the road with Fen (engine/border.ts has the place, the words and every
// dial; the design is the gameplay thread's part2-border-run-v2.md). Fen sparks a post into a small circle; Rook
// banks lights into it and it grows; full, it reaches the next post, Fen walks on and lights that one. Run 1's
// nightshades and warmth: they come for him through the dark and stop at any light's edge; one beside him in the
// dark takes a mark; a light he pulls snuffs any it passes, and a lamp's circle any it reaches as it grows. At no
// warmth the dark closes over him, the newest lamp goes back to Fen's flame and he wakes on lit ground behind it.
// The fourth lamp, full, joins the yard's apron; Fen looks back up the lit road, and the next piece.

import { Board, Mover, Tile, cheb, pt, type Pt } from "../engine/board.js";
import { BORDER, borderLit } from "../engine/border.js";
import { CREW, type CampLine } from "../engine/camp.js";
import { Game, TICK_MS, type Command, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { Recorder, replay, type RunRecording } from "./recorder.js";
import { realClock, type Clock } from "./room.js";

const ROOK_ID = 1, FEN_ID = 2, OUTRIDER_ID = 3, PACK_ID = 4, TEND_ID = 5, LANTERN_ID = 6, COOK_ID = 7;
/** The walk's file behind him, in order: the boy last. */
const FILE = [PACK_ID, TEND_ID, LANTERN_ID, COOK_ID, FEN_ID];
const CREW_IDS = { outrider: OUTRIDER_ID, pack: PACK_ID, tend: TEND_ID } as const;

type Run1 = NonNullable<StoryView["run1"]>;
type BorderView = NonNullable<StoryView["border"]>;
type XY = { x: number; y: number };
interface Shade {
  id: number;
  x: number;
  y: number;
  next: number;
  on: boolean;
  grip: number;
  gone: number;
  where: "edge" | "far";
}
/** A post's lamp: unlit until Fen's spark lands; then its banks of how many, and whether it is the scripted small one. */
interface Lamp {
  lit: boolean;
  fed: number;
  of: number;
  small: boolean;
}

export interface BorderRecording extends RunRecording {
  frames: { at: number; tick: number; rook: [number, number]; lamp: number; fed: number; warmth: number; tries: number }[];
}

export class BorderRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  /** The board's middle as the maps thread drew it: every spot in engine/border.ts is from here (the game's own centre moves with the bank). */
  private o: Pt = pt(0, 0);
  private lamps: Lamp[] = [];
  /** The newest lit post, -1 before the first; the post Fen is on his way to light (or -1). */
  private at = -1;
  private next = -1;
  /** Fen: where he is walking to, the tick he may spark (once there), his spark in the air, and the tick the round began. */
  private fenTo: Pt | null = null;
  private fenWait = 0;
  private spark: { tick: number; x: number; y: number; post: number } | null = null;
  private crewAt = -1;
  private shades: Shade[] = [];
  private nextShade = 0;
  private warmth: number = BORDER.warmth;
  private field: Pt[] = [];
  private open: Pt[] = [];
  private snuffed: { tick: number; x: number; y: number } | null = null;
  private brushed: { tick: number; x: number; y: number } | null = null;
  private marked = -1;
  private lastBanks = 0;
  private closing = -1;
  private tries = 0;
  private said = new Set<string>();
  private smallDone = false;
  private end: { at: number; look?: number; done?: true } | null = null;

  /** The walk down the lit road afterwards (BORDER.walk), not the run: set before hello. */
  walk = false;
  /** Where he has been (the walk): the file behind him follows it. */
  private trail: Pt[] = [];

  /** Which run this is, for the debug page and the recording. */
  readonly run = "border";
  /** Played as part of Part 2's chain: the end hands on to the next piece. */
  chain = false;
  /** Outrider's ask was heard in the piece before (the day passing into dusk): it is not said again here, and Fen sets off after `askedWait` ticks. */
  asked = false;
  /** The stand-in plays Rook (the debug page, ?p2=auto:1). */
  auto = false;
  /** The debug page: the run stands still; every nightshade is sent whether or not it is up. */
  dbg = { paused: false, see: false };
  beatMs = TICK_MS;
  private recorder: Recorder | null = null;
  get rec(): BorderRecording | null {
    return (this.recorder?.rec as BorderRecording | undefined) ?? null;
  }
  /** Start recording this run (before hello). */
  record() {
    this.recorder = new Recorder(this.run, BORDER, this.auto);
  }
  private drawSeed() {
    const n = this.seed();
    return this.recorder ? this.recorder.seed(n) : n;
  }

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
    this.recorder?.msg(msg);
    switch (msg.t) {
      case "ping":
        return send({ t: "pong", at: Number(msg.at) || 0 });
      case "hello":
        this.send = send;
        send({ t: "welcome", you: ROOK_ID, token: "" });
        this.tries = 0;
        this.begin();
        this.endClock();
        this.stop = this.clock.every(TICK_MS, () => this.onTick());
        return;
      case "act": {
        if (this.end || this.closing >= 0) return;
        const action = cleanAction(msg.action, this.game);
        this.game.command(ROOK_ID, { action, toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode });
        return;
      }
    }
  }

  /** The road from the top: every post dead, all of them in the camp's light, Outrider's ask said. */
  private begin() {
    const shrine = shrineById(BORDER.shrine), b0 = shrine.board;
    // The bank moves from post to post, so this round has its own copy of the board (the shrine's is the view's too).
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    this.o = pt(b0.center.x, b0.center.y);
    this.field = [];
    this.open = [];
    for (let y = 0; y < board.height; y++) for (let x = 0; x < board.width; x++) if (board.tile(pt(x, y)) === Tile.Floor) this.open.push(pt(x, y));
    this.lamps = BORDER.posts.map(() => ({ lit: false, fed: 0, of: BORDER.banks, small: false }));
    this.at = -1;
    // The lights lie out in the first post's band from the start, seen in the dark (the Game reads this field where it is).
    this.reband(0);
    const sh = { ...shrine, board, spawnField: this.field, farField: [], farShare: 0 };
    const roster = [
      { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
      // Nobody has told Rook the boy's name: his tag is "The boy", as in the camp.
      { id: FEN_ID, guild: 0 as Guild, name: CREW.boy },
      { id: OUTRIDER_ID, guild: 0 as Guild, name: BORDER.crew.outrider },
      { id: PACK_ID, guild: 0 as Guild, name: BORDER.crew.pack },
      { id: TEND_ID, guild: 0 as Guild, name: BORDER.crew.tend },
      // The walk has all of them.
      ...(this.walk ? [{ id: LANTERN_ID, guild: 0 as Guild, name: CREW.lantern }, { id: COOK_ID, guild: 0 as Guild, name: CREW.cook }] : []),
    ];
    this.s = this.drawSeed() || 1;
    this.game = new Game(sh, roster, this.drawSeed() + this.tries, [this.walk ? 0 : BORDER.wisps, 0], 1e9);
    const g = this.game;
    g.respawnPause = BORDER.respawnPause;
    g.pullReach = BORDER.pullReach;
    g.pushHome = BORDER.pushHome;
    g.homeBend = BORDER.homeBend;
    g.blockTell = true;
    this.put(ROOK_ID, BORDER.rook);
    this.put(FEN_ID, BORDER.fen0);
    for (const k of ["outrider", "pack", "tend"] as const) this.put(CREW_IDS[k], BORDER.crew0[k]);
    for (const p of g.players) p.run = false;
    if (BORDER.fen.speed !== 1) g.stride.set(FEN_ID, BORDER.fen.speed);
    this.crewAt = -1;
    this.spark = null;
    this.warmth = BORDER.warmth;
    this.shades = [];
    this.nextShade = 0;
    this.snuffed = this.brushed = null;
    this.marked = -1;
    this.lastBanks = 0;
    this.closing = -1;
    this.end = null;
    this.said.clear();
    this.smallDone = false;
    if (this.walk) return this.beginWalk();
    // No lamp to feed yet: the bank waits at the first post, and nothing banks until it is lit.
    this.aim(0);
    this.fenGoes(0, this.tile(BORDER.fenFirst), this.asked ? BORDER.fen.asked : BORDER.fen.first);
    for (let i = 0; i < BORDER.shades.start; i++) this.addShade(BORDER.shades.still);
  }

  /** The walk: every lamp full, him at the gate with Outrider at his shoulder and the rest in a file behind, the nightshades standing where the light stops. */
  private beginWalk() {
    const W = BORDER.walk;
    this.lamps.forEach((l) => ((l.lit = true), (l.fed = l.of)));
    this.at = this.next = this.lamps.length - 1;
    this.fenTo = null;
    const start = this.tile(W.rook);
    this.rook().pos = this.rook().prev = start;
    // They stand in the gateway behind him, in their order.
    this.trail = [];
    for (let k = W.behind + FILE.length + 2; k >= 0; k--) this.trail.push(pt(start.x, start.y - Math.min(k, 2)));
    const out = this.player(OUTRIDER_ID);
    out.pos = out.prev = this.free(pt(start.x - 1, start.y), OUTRIDER_ID);
    FILE.forEach((id, i) => {
      const p = this.player(id);
      p.pos = p.prev = this.free(this.tile(W.file[i] ?? W.rook), id);
    });
    this.shades = W.shades.map(([x, y], i) => ({ id: i, x: this.o.x + x, y: this.o.y + y, next: 1e9, on: false, grip: 0, gone: -1, where: "edge" as const })).filter((s) => !this.inPool(s, 0.3));
    this.nextShade = this.shades.length;
  }

  /** The walk's tick: he walks, they keep with him; the yard's apron ends it. */
  private walkTick() {
    const g = this.game, W = BORDER.walk, me = this.rook();
    if (this.end) {
      g.step();
      if ((g.tick - this.end.at) * TICK_MS >= W.endSec * 1000) (this.end.done = true), this.endClock();
      return this.broadcast();
    }
    if (this.auto && me.action.kind !== "walk") g.command(ROOK_ID, { action: { kind: "walk", to: this.free(pt(this.o.x + 1, this.o.y + W.apronRow + 1), ROOK_ID) } });
    const last = this.trail.at(-1)!;
    if (last.x !== me.pos.x || last.y !== me.pos.y) this.trail.push(pt(me.pos.x, me.pos.y));
    if (this.trail.length > 40) this.trail.shift();
    // Outrider a tile off his west shoulder; the others where he was, three tiles back and on, a tile apart.
    const go = (id: number, to: Pt) => {
      const p = this.player(id), t = this.free(to, id);
      if (p.pos.x !== t.x || p.pos.y !== t.y) g.command(id, { action: { kind: "walk", to: t } });
    };
    go(OUTRIDER_ID, pt(me.pos.x - 1, me.pos.y));
    FILE.forEach((id, i) => go(id, this.trail[Math.max(0, this.trail.length - 1 - W.behind - i)]!));
    g.step();
    if (me.pos.y - this.o.y >= W.apronRow) (this.end = { at: g.tick }), (me.action = { kind: "idle" });
    this.broadcast();
  }

  onTick() {
    if (this.dbg.paused || this.end?.done || !this.game) return;
    this.recorder?.tick(BORDER, this.auto);
    this.tick();
    if (this.recorder) {
      const me = this.rook().pos, l = this.lamps[Math.max(0, this.at)]!;
      this.recorder.frame({ tick: this.game.tick, rook: [me.x, me.y], lamp: this.at, fed: l.fed, warmth: this.warmth, tries: this.tries });
    }
  }

  private tick() {
    const g = this.game;
    if (this.walk) return this.walkTick();
    // The dark has closed over him: a moment black, then he wakes on lit ground behind the newest lamp, and it is small again.
    if (this.closing >= 0) {
      if ((g.tick - this.closing) * TICK_MS >= BORDER.closeSec * 1000) this.wake();
      else g.tick++;
      return this.broadcast();
    }
    if (this.end) return this.ending();
    if (this.auto) {
      const cmd = this.standIn();
      if (cmd) g.command(ROOK_ID, cmd);
    }
    // Outrider's ask at the gate, as play opens (a tick in, so it is a bubble over him and not a card).
    if (g.tick >= 1 && !this.asked) this.sayOnce("gate");
    this.fenStep();
    g.step();
    const br = g.brushes.at(-1);
    if (br) this.brushed = { tick: br.tick, x: br.x, y: br.y };
    const banks = g.scores[0]!;
    if (banks > this.lastBanks) {
      const n = banks - this.lastBanks, l = this.lamps[this.at];
      this.lastBanks = banks;
      if (l?.lit) {
        l.fed = Math.min(l.of, l.fed + n);
        this.warmth = Math.min(BORDER.warmth, this.warmth + 1);
        // The circle grows: any nightshade it reaches is snuffed, and comes back at its new edge.
        const p = this.post(this.at), R = this.lit(this.at);
        for (const s of this.up()) if (Math.hypot(s.x - p.x, s.y - p.y) <= R + 0.5) this.snuff(s, "edge");
        if (l.fed >= l.of) this.filled();
        else this.reband();
      }
    }
    const want = Math.min(BORDER.shades.most, BORDER.shades.start + Math.floor(banks / BORDER.shades.per));
    while (this.shades.length < want) this.addShade(4);
    this.crewStep();
    this.hunt();
    if (this.warmth <= 0 && this.closing < 0 && !this.end) {
      this.closing = g.tick;
      this.rook().action = { kind: "idle" };
    }
    this.broadcast();
  }

  // ------------------------------------------------------------------ the lamps

  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }

  private rook() {
    return this.player(ROOK_ID);
  }

  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  /** A spot in engine/border.ts (from the board's middle) as a board point, and as the nearest tile. */
  private at2(at: readonly [number, number]): XY {
    return { x: this.o.x + at[0], y: this.o.y + at[1] };
  }
  private tile(at: readonly [number, number]): Pt {
    return pt(Math.round(this.o.x + at[0]), Math.round(this.o.y + at[1]));
  }

  private put(id: number, at: readonly [number, number]) {
    const p = this.player(id);
    p.pos = p.prev = this.free(this.tile(at), id);
  }

  /** `at`, or the open tile nearest it that nobody else stands on. */
  private free(at: Pt, id: number): Pt {
    const b = this.game.board, taken = (q: Pt) => this.game.players.some((p) => p.id !== id && p.pos.x === q.x && p.pos.y === q.y);
    let best = at, bd = Infinity;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const q = pt(at.x + dx, at.y + dy), d = Math.hypot(dx, dy);
        if (d < bd && b.inside(q) && b.passable(q, Mover.Walker) && !taken(q)) (best = q), (bd = d);
      }
    return best;
  }

  /** Where post i's lamp hangs (board point). */
  private post(i: number): XY {
    return this.at2(BORDER.posts[i]!.at);
  }

  /** Post i's lit circle now (0 unlit). */
  private lit(i: number) {
    const l = this.lamps[i];
    return l?.lit ? borderLit(l.fed, l.of, l.small) : 0;
  }

  /** Every pool of lamplight on the road: the camp's border, the yard's apron, each lit post. */
  private pools(): { x: number; y: number; r: number }[] {
    const out = [...BORDER.camp, BORDER.apron].map((p) => ({ x: this.o.x + p.x, y: this.o.y + p.y, r: p.r }));
    this.lamps.forEach((l, i) => l.lit && out.push({ ...this.post(i), r: this.lit(i) }));
    return out;
  }

  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }

  /** In the light: inside any pool (and half a tile), or near any light. */
  private inLight(p: XY, slack = 0) {
    return this.pools().some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.r + 0.5 + slack) || this.live().some((w) => Math.hypot(w.pos.x - p.x, w.pos.y - p.y) <= BORDER.glow + slack);
  }
  private inPool(p: XY, slack = 0) {
    return this.pools().some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.r + slack);
  }

  /** The bank goes to post i (its solid tile's rim). Nothing banks there until it is lit. */
  private aim(i: number) {
    const g = this.game;
    g.moveBank(this.tile(BORDER.posts[i]!.tile));
    this.next = i;
    for (const w of g.wisps) g.noBank.add(w.id);
    this.reband(i);
  }

  /** The lights' field: open ground this far from the post in play, out of every pool and a little past its own edge. */
  private reband(i = Math.max(0, this.at)) {
    const p = this.post(i), R = this.lit(i), lo = BORDER.band.near, hi = BORDER.band.far;
    const ok = (q: Pt, a: number, b: number) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      return d >= a && d <= b && !this.inPool(q, 0.5);
    };
    let f = this.open.filter((q) => ok(q, Math.max(lo, R + BORDER.past), hi));
    if (f.length < 6) f = this.open.filter((q) => ok(q, R + BORDER.past, hi + 3));
    if (f.length < 3) f = this.open.filter((q) => !this.inPool(q));
    this.field.length = 0;
    this.field.push(...f);
  }

  /** Fen sets off to light post i from `to`, sparking no sooner than `wait` ticks from now. */
  private fenGoes(i: number, to: Pt, wait = 0) {
    this.next = i;
    this.fenTo = this.free(to, FEN_ID);
    this.fenWait = this.game.tick + wait;
  }

  /** Fen: walks to his spot, sparks the next post, and the spark lands. */
  private fenStep() {
    const g = this.game, fen = this.player(FEN_ID), F = BORDER.fen;
    if (this.spark) {
      if (g.tick - this.spark.tick >= F.spark) this.catch(this.spark.post);
      return;
    }
    if (!this.fenTo) return;
    if (fen.pos.x !== this.fenTo.x || fen.pos.y !== this.fenTo.y) {
      if (fen.action.kind !== "walk") g.command(FEN_ID, { action: { kind: "walk", to: this.fenTo } });
      return;
    }
    if (g.tick < this.fenWait || this.next < 0 || this.lamps[this.next]?.lit) return;
    this.spark = { tick: g.tick, x: fen.pos.x, y: fen.pos.y, post: this.next };
    this.fenTo = null;
  }

  /** The spark lands: the post catches, small. It is the newest lamp, and the lights can bank in it. */
  private catch(i: number) {
    const g = this.game, l = this.lamps[i]!, S = BORDER.small;
    this.spark = null;
    l.lit = true;
    l.fed = 0;
    // The scripted one: the first time this post is lit, a flame that nearly dies, one bank more to feed.
    l.small = S.post === i + 1 && !this.smallDone;
    l.of = BORDER.banks + (l.small ? 1 : 0);
    if (l.small) (this.smallDone = true), this.sayOnce("small");
    if (i === 0) this.sayOnce("first");
    this.at = i;
    this.crewAt = g.tick + BORDER.crewAfter;
    g.noBank.clear();
    this.reband();
    // The lights left behind the band come back in it, one after another.
    const p = this.post(i), lo = BORDER.band.near, hi = BORDER.band.far;
    let k = 1;
    for (const w of this.live()) {
      const d = Math.hypot(w.pos.x - p.x, w.pos.y - p.y);
      if (d <= hi && d >= Math.min(lo, 2.5) && !this.inPool(w.pos, -0.5)) continue;
      if (g.board.inBankZone(w.pos)) continue;
      g.away.set(w.id, g.tick + BORDER.regather * k++);
    }
    for (const s of this.up()) if (Math.hypot(s.x - p.x, s.y - p.y) <= this.lit(i) + 0.5) this.snuff(s, "edge");
  }

  /** The newest lamp is full: it reaches the next post, and Fen walks on to light it; the last one ends the road. */
  private filled() {
    const i = this.at, P = BORDER.posts[i]!;
    if (i === 0) this.sayOnce("full1");
    if (i + 1 >= BORDER.posts.length) return this.full();
    this.aim(i + 1);
    this.fenGoes(i + 1, this.tile(P.fen));
  }

  /** The crew come on one lamp behind the newest: to the camp's edge for the first, then post to post. */
  private crewStep() {
    const g = this.game;
    if (this.crewAt < 0 || g.tick < this.crewAt) return;
    this.crewAt = -1;
    const behind = BORDER.posts[this.at - 1];
    if (!behind) return;
    for (const k of ["outrider", "pack", "tend"] as const) g.command(CREW_IDS[k], { action: { kind: "walk", to: this.free(this.tile(behind[k]), CREW_IDS[k]) } });
  }

  // ------------------------------------------------------------------ the nightshades (run 1's)

  private up() {
    return this.shades.filter((s) => s.gone < 0);
  }

  private place(where: "edge" | "far"): XY {
    const g = this.game, me = this.rook().pos, S = BORDER.shades, i = Math.max(0, this.at), c = this.post(i), R = this.lit(i);
    for (let k = 0; k < 300; k++) {
      const a = this.rand() * Math.PI * 2;
      const p =
        where === "edge" && R > 0
          ? { x: c.x + Math.cos(a) * (R + 1 + this.rand()), y: c.y + Math.sin(a) * (R + 1 + this.rand()) }
          : { x: me.x + Math.cos(a) * (S.backFar + this.rand() * 2), y: me.y + Math.sin(a) * (S.backFar + this.rand() * 2) };
      if (p.x < 0 || p.y < 0 || p.x >= g.board.width || p.y >= g.board.height) continue;
      if (!this.inLight(p, 0.5) && Math.hypot(p.x - me.x, p.y - me.y) >= 3) return p;
    }
    return { x: me.x + S.far, y: me.y };
  }

  private addShade(still: number) {
    const p = this.place("far");
    this.shades.push({ id: this.nextShade++, ...p, next: this.game.tick + still, on: false, grip: 0, gone: -1, where: "far" });
  }

  private snuff(s: Shade, where: "edge" | "far") {
    this.snuffed = { tick: this.game.tick, x: s.x, y: s.y };
    s.gone = this.game.tick + BORDER.shades.back;
    s.on = false;
    s.where = where;
  }

  private hunt() {
    const g = this.game, S = BORDER.shades, me = this.rook(), lit = this.inLight(me.pos);
    const pulled = me.action.kind === "staff" ? g.wisps[me.action.wisp] : undefined;
    for (const s of this.shades) {
      if (s.gone >= 0) {
        if (g.tick >= s.gone) Object.assign(s, this.place(s.where), { gone: -1, on: false, next: g.tick + 1 });
        continue;
      }
      // Light reached it (a lamp lit or grown over where it stood): it is gone.
      if (this.inPool(s)) {
        this.snuff(s, "edge");
        continue;
      }
      if (pulled && !g.away.has(pulled.id) && Math.hypot(pulled.pos.x - s.x, pulled.pos.y - s.y) <= S.snuff) {
        this.snuff(s, "far");
        continue;
      }
      const dx = me.pos.x - s.x, dy = me.pos.y - s.y, d = Math.hypot(dx, dy);
      if (!lit && d <= S.hold1) {
        if (!s.on) (s.on = true), (s.grip = S.again), this.mark();
        else if (--s.grip <= 0) (s.grip = S.again), this.mark();
        continue;
      }
      if (d > S.free) s.on = false;
      if (g.tick < s.next) continue;
      s.next = g.tick + S.hold[0] + Math.floor(this.rand() * (S.hold[1] - S.hold[0] + 1));
      const step = Math.min(S.jump[0] + Math.floor(this.rand() * (S.jump[1] - S.jump[0] + 1)), Math.max(0, d - 0.9));
      const a0 = Math.atan2(dy, dx);
      for (const da of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5]) {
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

  /** He wakes: the newest lamp back to Fen's flame, its banks lost; his warmth whole; on lit ground behind it. */
  private wake() {
    const g = this.game, i = this.at;
    this.tries++;
    this.closing = -1;
    this.warmth = BORDER.warmth;
    const l = this.lamps[i];
    // (Between lamps, the newest full and Fen on his way to the next, there is no fire to lose: he only wakes.)
    if (l?.lit && this.next === i) (l.fed = 0), (l.small = false), (l.of = BORDER.banks);
    // Behind it: by Fen's spot under the lamp before (lit, near its edge), or at the camp's edge for the first.
    const back = i > 0 ? this.tile(BORDER.posts[i - 1]!.fen) : this.tile(BORDER.rook);
    const me = this.rook();
    me.pos = me.prev = this.free(pt(back.x + (i > 0 ? 2 : 0), back.y), ROOK_ID);
    me.action = { kind: "idle" };
    this.shades = [];
    for (let k = 0; k < BORDER.shades.start; k++) this.addShade(BORDER.shades.still);
    this.reband();
    // The lights come back somewhere else in the band, one after another, so a bad lie of them is not met again try after try (the gameplay thread's bots, 1 Dec).
    let k = 1;
    for (const w of this.live()) g.away.set(w.id, g.tick + 1 + BORDER.regather * k++);
    g.tick++;
  }

  // ------------------------------------------------------------------ the end

  /** The fourth lamp is full: the road is lit to the yard. */
  private full() {
    const g = this.game;
    this.end = { at: g.tick };
    this.shades = [];
    this.rook().action = { kind: "idle" };
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    const P = BORDER.posts[this.at]!;
    this.fenTo = this.free(this.tile(P.fen), FEN_ID);
    g.command(FEN_ID, { action: { kind: "walk", to: this.fenTo } });
    // The road is lit to the yard: the crew come on to the last lamp.
    for (const k of ["outrider", "pack", "tend"] as const) g.command(CREW_IDS[k], { action: { kind: "walk", to: this.free(this.tile(P[k]), CREW_IDS[k]) } });
    this.crewAt = -1;
    this.broadcast();
  }

  private ending() {
    const g = this.game, e = this.end!, E = BORDER.end, fen = this.player(FEN_ID);
    g.step();
    // Fen, at his spot past the last lamp, turns and looks back up the lit road.
    const there = !this.fenTo || (fen.pos.x === this.fenTo.x && fen.pos.y === this.fenTo.y);
    if (e.look === undefined && there && (g.tick - e.at) * TICK_MS >= E.lookSec * 1000) e.look = g.tick;
    if (e.look !== undefined && (g.tick - e.look) * TICK_MS >= E.holdSec * 1000) {
      e.done = true;
      this.endClock();
    }
    // If Fen is stuck, it still ends.
    if (e.look === undefined && (g.tick - e.at) * TICK_MS > 15000) e.look = g.tick;
    this.broadcast();
  }

  // ------------------------------------------------------------------ the stand-in

  private botSkip = new Map<number, number>();
  private botHeld: { wisp: number; x: number; y: number; n: number } | null = null;
  /** A plain stand-in for Rook (screenshots, the debug page, tests): fetch the light nearest the lamp, a few tiles at a time, and feed it; wait in the light while there is no lamp to feed. */
  private standIn(): Command | null {
    const g = this.game, b = g.board, me = this.rook(), i = this.at;
    // Between lamps (the newest full, Fen on his way to the next): nothing to feed.
    if (i < 0 || this.next !== i) return null;
    const c = b.center, ws = this.live().filter((w) => !b.inBankZone(w.pos) && (this.botSkip.get(w.id) ?? 0) <= g.tick);
    if (!ws.length) return null;
    const w = ws.reduce((a, q) => (Math.hypot(q.pos.x - c.x, q.pos.y - c.y) < Math.hypot(a.pos.x - c.x, a.pos.y - c.y) ? q : a));
    // Home is beside the post: a light he pulls stops next to him, and that has to be on the post's rim.
    const home = cheb(me.pos, c) <= 1;
    const reach = cheb(me.pos, w.pos) <= g.pullReach && b.canSee(me.pos, w.pos);
    const pull: Command = { action: { kind: "staff", wisp: g.wisps.indexOf(w) }, ...(me.mode === "push" ? { toggleMode: true } : {}) };
    if (reach && (home || cheb(me.pos, w.pos) > 1)) {
      // A light a stone holds back from him (it has not moved for a few ticks of pulling): another one, for a while.
      const k = this.botHeld;
      if (k && k.wisp === w.id && k.x === w.pos.x && k.y === w.pos.y) {
        if (++k.n > 3) (this.botSkip.set(w.id, g.tick + 40), (this.botHeld = null));
      } else this.botHeld = { wisp: w.id, x: w.pos.x, y: w.pos.y, n: 0 };
      return me.action.kind === "staff" && me.action.wisp === g.wisps.indexOf(w) ? null : pull;
    }
    // Beside him and not home yet: a few tiles toward the lamp, keeping it in reach. Out of reach: toward it.
    const to = reach ? c : w.pos, want = reach ? 3 : Math.max(1, cheb(me.pos, w.pos) - g.pullReach + 1);
    let best: Pt | null = null, bd = Infinity;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const q = pt(me.pos.x + dx, me.pos.y + dy);
        if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > want || !b.passable(q, Mover.Walker)) continue;
        if (reach && (cheb(q, w.pos) > g.pullReach || !b.canSee(q, w.pos))) continue;
        const d = Math.hypot(q.x - to.x, q.y - to.y);
        if (d < bd) (bd = d), (best = q);
      }
    return best ? { action: { kind: "walk", to: best } } : pull;
  }

  // ------------------------------------------------------------------ wire

  private sayOnce(key: keyof typeof BORDER.lines) {
    if (this.said.has(key)) return;
    this.said.add(key);
    this.say(BORDER.lines[key]);
  }

  private say(l: CampLine) {
    const id = l.who === "Rook" ? ROOK_ID : l.who === BORDER.crew.outrider ? OUTRIDER_ID : FEN_ID;
    // All of it is the story thread's draft, and none of it is voiced.
    this.lines.push({ who: l.who, text: l.text, player: id, quiet: true, ...(l.final ? {} : { draft: true }) });
  }

  private flush() {
    if (!this.lines.length) return;
    const lines = this.lines;
    this.lines = [];
    this.send?.({ t: "say", lines });
  }

  private broadcast() {
    this.flush();
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: TICK_MS });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  /** Who faces where: Fen the post he is lighting (at the end, back up the road); Outrider Fen's hand as a post lights, Rook otherwise; the two crew the newest lamp. */
  private looks(): BorderView["looks"] {
    // On the walk they look where they are going.
    if (this.walk) return [];
    const out: BorderView["looks"] = [], rook = this.rook().pos, fen = this.player(FEN_ID).pos;
    const newest = this.at >= 0 ? this.post(this.at) : this.post(0);
    const fenAt = this.end?.look !== undefined ? this.at2(BORDER.rook) : this.next >= 0 ? this.post(this.next) : newest;
    out.push({ id: FEN_ID, ...fenAt });
    out.push({ id: OUTRIDER_ID, ...(this.spark || (this.fenTo && !this.end) ? fen : rook) });
    out.push({ id: PACK_ID, ...newest }, { id: TEND_ID, ...newest });
    return out;
  }

  borderView(): BorderView {
    const g = this.game, banks = g.scores[0]!, e = this.end;
    return {
      ...(this.walk ? { walk: true as const } : {}),
      lamps: this.lamps.map((l, i) => ({ ...this.post(i), r: this.lit(i), fed: l.fed, of: l.of, ...(l.small ? { small: true as const } : {}) })),
      at: this.at,
      fen: FEN_ID,
      ...(this.spark ? { spark: { ...this.spark, ticks: BORDER.fen.spark } } : {}),
      banks,
      song: banks >= BORDER.song.second ? 2 : banks >= BORDER.song.first ? 1 : 0,
      looks: this.looks(),
      tries: this.tries,
      ...(e ? { end: { at: e.at, ...(e.look !== undefined ? { look: e.look } : {}), ...(e.done ? { done: true as const } : {}) } } : {}),
    };
  }

  run1View(): Run1 {
    const g = this.game, me = this.rook().pos, l = this.lamps[Math.max(0, this.at)]!;
    const shown = this.dbg.see ? this.shades : this.up();
    const near = Math.min(99, ...this.up().map((s) => Math.hypot(s.x - me.x, s.y - me.y)));
    return {
      // The pips are the newest lamp's: its banks of how many.
      banks: this.at < 0 ? 0 : l.fed,
      of: l.of,
      lit: 0,
      warmth: this.warmth,
      of3: BORDER.warmth,
      dark: !this.inLight(me),
      shades: shown.map((s) => ({ id: s.id, x: s.x, y: s.y, on: s.on })),
      near,
      ...(this.snuffed ? { snuffed: this.snuffed } : {}),
      ...(this.brushed ? { brushed: this.brushed } : {}),
      ...(this.marked >= 0 ? { marked: this.marked } : {}),
      ...(this.closing >= 0 ? { closing: this.closing } : {}),
      tries: this.tries,
      ...(this.end ? { end: { at: this.end.at } } : {}),
    };
  }

  /** The dark's pools: every lamp and the camp's and the yard's light, and each light out in the dark (16 at most). */
  private dusk(): NonNullable<StoryView["dusk"]> {
    const pools = this.pools().filter((p) => p.r > 0);
    for (const w of this.live()) if (pools.length < 16 && !this.inPool(w.pos, -0.5)) pools.push({ x: w.pos.x, y: w.pos.y, r: BORDER.glow });
    return { pools: pools.slice(0, 16), sky: BORDER.sky };
  }

  storyView(): StoryView {
    return { run: BORDER.title, movement: 0, title: BORDER.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1: this.run1View(), dusk: this.dusk(), border: this.borderView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      phase: "playing",
      host: ROOK_ID,
      shrine: BORDER.shrine,
      teams: 2,
      players: g.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
      countdown: 0,
      lastScores: null,
      roundTicks: g.roundTicks,
      story: this.storyView(),
    };
  }

  /** The debug page's buttons: the road again; the newest lamp full; his warmth gone. */
  debug(cmd: "restart" | "win" | "lose" | "lamp") {
    this.recorder?.debug(cmd);
    if (!this.game) return;
    if (cmd === "restart") return (this.tries = 0), this.begin(), this.broadcast();
    if (this.end || this.closing >= 0) return;
    if (this.walk) return cmd === "win" ? void ((this.end = { at: this.game.tick }), this.broadcast()) : undefined;
    if (cmd === "lose") this.warmth = 0;
    const l = this.lamps[this.at];
    if (cmd === "lamp" && l?.lit && l.fed < l.of) (l.fed = l.of), this.filled();
    if (cmd === "win") {
      // Every post lit and full.
      this.spark = null;
      this.lamps.forEach((q) => ((q.lit = true), (q.fed = q.of)));
      this.at = this.lamps.length - 1;
      this.game.moveBank(this.tile(BORDER.posts[this.at]!.tile));
      this.full();
    }
    this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, warmth: this.warmth, shades: this.shades, tries: this.tries, end: this.end, closing: this.closing, lamps: this.lamps, at: this.at, next: this.next, spark: this.spark, field: this.field, origin: this.o };
  }
}

/** Plays a recording of the border run back (server/recorder.ts): a fresh room, the recorded seeds, dials and commands. */
export function replayBorder(rec: BorderRecording, each?: (r: BorderRoom, at: number) => void) {
  return replay(rec, BORDER, (seed) => new BorderRoom({ every: () => () => {}, after: () => () => {} } as unknown as Clock, seed), each);
}
