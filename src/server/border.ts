// Arc 1 Part 2, the border run: lighting the road with Fen (engine/border.ts has the place, the words and every
// dial; the design is the gameplay thread's part2-border-run-v2.md). Fen sparks a post into a small circle; Rook
// banks lights into it and it grows; full, it reaches the next post, Fen walks on and lights that one. Run 1's
// nightshades and warmth: they come for him through the dark and stop at any light's edge; one beside him in the
// dark takes a mark; a light he pulls snuffs any it passes, and a lamp's circle any it reaches as it grows.
// v3 (Ladi's ruling of 1 Dec, 4:38 PM, relayed by the maps and gameplay threads; the gameplay thread's brief): the
// road forks at its second lamp. With that lamp full Fen waits on the fallen building's nose until Rook has picked a
// branch, by walking three tiles down it or by leaving a light on its first post's rim; the other branch stays dark
// that try. The west street has more lights, nearer, and two more nightshades; the east arcade fewer lights, some
// past its wall, which no nightshade crosses. At no warmth the dark closes over him, every lamp goes dark, and he and
// Fen start again at the camp gate with the branch open. The join lamp, full, reaches the yard's apron; Fen looks
// back up the lit road, and the next piece.

import { Board, Mover, Tile, cheb, pt, type Pt } from "../engine/board.js";
import { BORDER, BORDER_ARCADE, BORDER_SIDES, BORDER_SPLIT, borderDown, borderLit, borderPath, borderPost } from "../engine/border.js";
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
/** A post's rim: the game's own bank zone, so a light left on it goes in when the post catches. */
const RIM = 2;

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
  /** The fork: the branch taken this try (-1 until he picks: 0 west, 1 east); the fork's post while the choice is open (-1 otherwise); the posts lit this try, in order. */
  private branch = -1;
  private choosing = -1;
  private path: number[] = [];
  /** The lights kept out of play while fewer lie at a time than the most any stretch has. */
  private spare = new Set<number>();
  /** The arcade wall's tiles (board index): no nightshade stands in it or crosses it. The ways round it: either mouth of each open arch, and just past each end. */
  private wall = new Set<number>();
  private passes: XY[] = [];
  /** The walk's stand-in: which of its stops down the lit branch he is making for. */
  private way = 0;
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

  /** The road from the top: every post dead, all of them in the camp's light, Outrider's ask said. `again`: after a loss, when nothing said or scripted is played twice. */
  private begin(again = false) {
    const shrine = shrineById(BORDER.shrine), b0 = shrine.board;
    // The bank moves from post to post, so this round has its own copy of the board (the shrine's is the view's too).
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    this.o = pt(b0.center.x, b0.center.y);
    this.field = [];
    this.open = [];
    for (let y = 0; y < board.height; y++) for (let x = 0; x < board.width; x++) if (board.tile(pt(x, y)) === Tile.Floor) this.open.push(pt(x, y));
    this.wall = new Set(BORDER_ARCADE.map(([x, y]) => (this.o.y + y) * board.width + this.o.x + x));
    this.passes = [];
    for (const x of new Set(BORDER_ARCADE.map((t) => t[0]))) {
      const ys = BORDER_ARCADE.filter((t) => t[0] === x).map((t) => t[1]), lo = Math.min(...ys), hi = Math.max(...ys);
      this.passes.push({ x: this.o.x + x, y: this.o.y + lo - 1.5 }, { x: this.o.x + x, y: this.o.y + hi + 1.5 });
      for (let y = lo; y <= hi; y++) if (!ys.includes(y)) this.passes.push({ x: this.o.x + x + 1, y: this.o.y + y }, { x: this.o.x + x - 1, y: this.o.y + y });
    }
    this.lamps = BORDER.posts.map(() => ({ lit: false, fed: 0, of: BORDER.banks, small: false }));
    this.at = -1;
    this.branch = this.choosing = -1;
    this.path = [];
    this.spare.clear();
    this.way = 0;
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
    // As many lights as the stretch with the most has; the rest wait out of play until a stretch wants them.
    this.game = new Game(sh, roster, this.drawSeed() + this.tries, [this.walk ? 0 : Math.max(1, BORDER.wisps, BORDER.west.wisps, BORDER.east.wisps), 0], 1e9);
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
    // The lines and the scripted small flame are played once: not again when the road is begun again after a loss (the brief).
    if (!again) (this.said.clear(), (this.smallDone = false));
    if (this.walk) return this.beginWalk();
    // No lamp to feed yet: the bank waits at the first post, and nothing banks until it is lit.
    this.aim(0);
    this.fenGoes(0, this.tile(BORDER.fenFirst), this.asked || again ? BORDER.fen.asked : BORDER.fen.first);
    for (let i = 0; i < BORDER.shades.start; i++) this.addShade(BORDER.shades.still);
  }

  /** The walk: the lamps of one branch's road full (BORDER.walk.branch), the other branch's two dark; him at the gate with Outrider at his shoulder and the rest in a file behind, the nightshades standing where the light stops. */
  private beginWalk() {
    const W = BORDER.walk;
    this.branch = W.branch ? 1 : 0;
    this.path = borderPath(this.branch);
    for (const i of this.path) Object.assign(this.lamps[i]!, { lit: true, fed: this.lamps[i]!.of });
    this.at = this.next = this.path.at(-1)!;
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
    // The nightshades: round the lit posts' edge, a little past it, wherever that is dark open ground and not too near the last one placed.
    this.shades = [];
    const g = this.game, far = (p: XY) => this.shades.every((s) => Math.hypot(s.x - p.x, s.y - p.y) >= W.shades.apart);
    for (const i of this.path) {
      const c = this.post(i), R = this.lit(i) + W.shades.past;
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2 + i, p = { x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R }, t = pt(Math.round(p.x), Math.round(p.y));
        if (g.board.inside(t) && g.board.passable(t, Mover.Walker) && !this.inPool(p, 1) && far(p)) this.shades.push({ id: this.shades.length, ...p, next: 1e9, on: false, grip: 0, gone: -1, where: "edge" });
      }
    }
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
    if (this.auto && me.action.kind !== "walk") {
      // Down the lit branch: by Fen's spots under its two posts, then onto the apron.
      const stops = this.path.filter((i) => BORDER.posts[i]!.branch).map((i) => this.tile(BORDER.posts[i]!.fen));
      while (this.way < stops.length && cheb(me.pos, stops[this.way]!) <= 2) this.way++;
      g.command(ROOK_ID, { action: { kind: "walk", to: this.free(stops[this.way] ?? pt(this.o.x + 1, this.o.y + W.apronRow + 1), ROOK_ID) } });
    }
    const last = this.trail.at(-1)!;
    if (last.x !== me.pos.x || last.y !== me.pos.y) this.trail.push(pt(me.pos.x, me.pos.y));
    if (this.trail.length > 40) this.trail.shift();
    // Outrider a tile off his west shoulder; the others where he was, three tiles back and on, a tile apart.
    const go = (id: number, to: Pt) => {
      const p = this.player(id), t = this.free(to, id);
      // (Where a post or the fallen building's nose has put Outrider a step behind, he makes it up.)
      p.run = id === OUTRIDER_ID && cheb(p.pos, t) > 1;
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
    // The dark has closed over him: a moment black, then the road again from the camp gate.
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
    this.choose();
    // (On the west branch's posts more of them stand; they go as he leaves it.)
    const want = Math.min(BORDER.shades.most, BORDER.shades.start + Math.floor(banks / BORDER.shades.per)) + this.nums().shades;
    while (this.shades.length < want) this.addShade(4);
    while (this.shades.length > want) this.shades.pop();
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

  /** `at`, or the open tile nearest it that nobody else stands on (nor is bound for: `also`). */
  private free(at: Pt, id: number, also: Pt[] = []): Pt {
    const b = this.game.board, taken = (q: Pt) => this.game.players.some((p) => p.id !== id && p.pos.x === q.x && p.pos.y === q.y) || also.some((p) => p.x === q.x && p.y === q.y);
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

  /** The numbers for post i (the one in play, if none is given): a branch's own on its posts, the road's otherwise. */
  private nums(i = this.next) {
    const side = BORDER.posts[i]?.branch, B = side === "west" ? BORDER.west : side === "east" ? BORDER.east : null;
    return B ? { wisps: B.wisps, near: B.near, far: B.far, shades: B.shades } : { wisps: BORDER.wisps, near: BORDER.band.near, far: BORDER.band.far, shades: 0 };
  }

  /** A light for a branch's post lies on that branch's side of the fallen building (the build's: one across it could not be brought round). */
  private onSide(q: XY, i: number) {
    const side = BORDER.posts[i]?.branch;
    return !side || (side === "west" ? q.x - this.o.x < BORDER_SPLIT : q.x - this.o.x > BORDER_SPLIT);
  }

  /** The bank goes to post i (its solid tile's rim). Nothing banks there until it is lit. */
  private aim(i: number) {
    const g = this.game;
    g.moveBank(this.tile(BORDER.posts[i]!.tile));
    this.next = i;
    for (const w of g.wisps) g.noBank.add(w.id);
    this.reband(i);
    this.lights(this.nums(i).wisps);
  }

  /** `n` lights at a time from here on. One too many goes out of play: the farthest from the post in play that is not on its rim. One wanted comes into the band, one after another. */
  private lights(n: number) {
    const g = this.game, c = g.board.center, out = g.wisps.filter((w) => !this.spare.has(w.id));
    while (out.length > Math.max(0, n)) {
      const loose = out.filter((w) => !g.board.inBankZone(w.pos) || g.away.has(w.id));
      if (!loose.length) break;
      const w = loose.reduce((a, q) => (Math.hypot(q.pos.x - c.x, q.pos.y - c.y) > Math.hypot(a.pos.x - c.x, a.pos.y - c.y) ? q : a));
      out.splice(out.indexOf(w), 1);
      this.spare.add(w.id);
      g.away.set(w.id, 1e9);
    }
    let k = 1;
    for (const w of g.wisps) {
      if (out.length >= n) break;
      if (!this.spare.delete(w.id)) continue;
      out.push(w);
      g.away.set(w.id, g.tick + BORDER.regather * k++);
    }
  }

  /** By the rim of a post that the fork at post i leads to: no light lies there by chance (one there is his choice). */
  private byFork(q: Pt, i: number) {
    const P = BORDER.posts[i]!;
    return P.next.length > 1 && P.next.some((id) => cheb(q, this.tile(BORDER.posts[borderPost(id)]!.tile)) <= RIM + 1);
  }

  /** The lights' field: open ground this far from the post in play, out of every pool and a little past its own edge; on a branch, on its side; and never by the rim of a post a fork leads to. */
  private reband(i = Math.max(0, this.at)) {
    const p = this.post(i), R = this.lit(i), N = this.nums(i), lo = N.near, hi = N.far;
    const ok = (q: Pt, a: number, b: number) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      return d >= a && d <= b && !this.inPool(q, 0.5) && this.onSide(q, i) && !this.byFork(q, i);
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
    this.path.push(i);
    this.crewAt = g.tick + BORDER.crewAfter;
    g.noBank.clear();
    this.reband();
    // The lights left behind the band come back in it, one after another.
    const p = this.post(i), N = this.nums(i), lo = N.near, hi = N.far;
    let k = 1;
    for (const w of this.live()) {
      const d = Math.hypot(w.pos.x - p.x, w.pos.y - p.y);
      if (d <= hi && d >= Math.min(lo, 2.5) && !this.inPool(w.pos, -0.5) && this.onSide(w.pos, i) && !this.byFork(w.pos, i)) continue;
      if (g.board.inBankZone(w.pos)) continue;
      g.away.set(w.id, g.tick + BORDER.regather * k++);
    }
    for (const s of this.up()) if (Math.hypot(s.x - p.x, s.y - p.y) <= this.lit(i) + 0.5) this.snuff(s, "edge");
  }

  /** The newest lamp is full: it reaches the next post, and Fen walks on to light it; at the fork he waits for Rook's choice; the last one ends the road. */
  private filled() {
    const g = this.game, i = this.at, P = BORDER.posts[i]!;
    if (i === 0) this.sayOnce("full1");
    const nx = P.next.map(borderPost).filter((k) => k >= 0);
    if (!nx.length) return this.full();
    if (nx.length === 1) {
      this.aim(nx[0]!);
      return this.fenGoes(nx[0]!, this.tile(P.fen));
    }
    // The fork: it reaches both branches' first posts. Fen goes to his spot on the nose and waits. No post is in play
    // until Rook picks one, so the bank is put by (the board's corner, in the camp's wall) and no push flies home.
    this.choosing = i;
    this.next = -1;
    g.moveBank(pt(0, 0));
    g.pushHome = 0;
    this.reband(i);
    this.fenTo = this.free(this.tile(P.fen), FEN_ID);
  }

  /** The fork (the brief): with its lamp full, he picks a branch by walking `fork.walk` tiles down its street, or by leaving a light on its first post's rim. */
  private choose() {
    if (this.choosing < 0) return;
    const me = this.rook().pos, d = borderDown(me.x - this.o.x, me.y - this.o.y);
    if (d && d.down >= BORDER.fork.walk) return this.take(d.branch);
    for (const id of BORDER.posts[this.choosing]!.next) {
      const P = BORDER.posts[borderPost(id)], t = P && this.tile(P.tile);
      // At rest there (one only passing on its way to him is not left).
      if (P?.branch && t && this.live().some((w) => cheb(w.pos, t) <= RIM && w.pos.x === w.prev.x && w.pos.y === w.prev.y)) return this.take(BORDER_SIDES.indexOf(P.branch));
    }
  }

  /** He has picked: that branch's first post is the one in play, Fen walks onto its street and sparks it (a light on its rim goes in as it catches), and the other branch stays dark this try. */
  private take(b: number) {
    const g = this.game, k = BORDER.posts[this.choosing]?.next.map(borderPost).find((q) => BORDER.posts[q]?.branch === BORDER_SIDES[b]);
    if (this.choosing < 0 || k === undefined) return;
    this.branch = b;
    this.choosing = -1;
    g.pushHome = BORDER.pushHome;
    this.aim(k);
    this.fenGoes(k, this.tile(b ? BORDER.fork.east : BORDER.fork.west));
  }

  /** The crew's three walk to post `P`'s spots (two of the board's are the same tile: nobody stands on another). */
  private crewTo(P: (typeof BORDER.posts)[number]) {
    const bound: Pt[] = [];
    for (const k of ["outrider", "pack", "tend"] as const) {
      const to = this.free(this.tile(P[k]), CREW_IDS[k], bound);
      bound.push(to);
      this.game.command(CREW_IDS[k], { action: { kind: "walk", to } });
    }
  }

  /** The crew come on one lamp behind the newest: to the camp's edge for the first, then post to post down the branch taken. */
  private crewStep() {
    const g = this.game;
    if (this.crewAt < 0 || g.tick < this.crewAt) return;
    this.crewAt = -1;
    const behind = BORDER.posts[this.path.at(-2) ?? -1];
    if (behind) this.crewTo(behind);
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
      if (p.x < 0 || p.y < 0 || p.x >= g.board.width || p.y >= g.board.height || this.walled(p, p)) continue;
      if (!this.inLight(p, 0.5) && Math.hypot(p.x - me.x, p.y - me.y) >= 3) return p;
    }
    return { x: me.x + S.far, y: me.y };
  }

  /** The arcade wall stands between two points (or on one): no nightshade crosses it, so on the east branch they come from the west, from ahead, through its two open arches or round its ends. */
  private walled(a: XY, b: XY) {
    if (!this.wall.size) return false;
    const W = this.game.board.width, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.25));
    for (let k = 0; k <= n; k++) if (this.wall.has(Math.round(a.y + ((b.y - a.y) * k) / n) * W + Math.round(a.x + ((b.x - a.x) * k) / n))) return true;
    return false;
  }

  /** Where a nightshade at `a` makes for to get at him: him, or with the arcade wall between them the nearest way round it that it can go straight to (an arch's mouth, a wall's end). */
  private roundWall(a: XY, me: XY): XY {
    if (!this.walled(a, me)) return me;
    let best = me, bd = Infinity;
    for (const q of this.passes) {
      const d = Math.hypot(q.x - a.x, q.y - a.y);
      if (d < 0.3 || this.walled(a, q)) continue;
      const cost = d + Math.hypot(me.x - q.x, me.y - q.y) + (this.walled(q, me) ? 3 : 0);
      if (cost < bd) (bd = cost), (best = q);
    }
    return best;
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
      // (With the arcade wall between them it makes for the way round, and stops short of him only.)
      const to = this.roundWall(s, me.pos), far = to === me.pos ? Math.max(0, d - 0.9) : Math.hypot(to.x - s.x, to.y - s.y);
      const step = Math.min(S.jump[0] + Math.floor(this.rand() * (S.jump[1] - S.jump[0] + 1)), far);
      const a0 = Math.atan2(to.y - s.y, to.x - s.x);
      for (const da of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5]) {
        let k = step;
        for (; k > 0.2; k -= 0.5) {
          const nx = s.x + Math.cos(a0 + da) * k, ny = s.y + Math.sin(a0 + da) * k;
          if (!this.inLight({ x: nx, y: ny }) && !this.walled(s, { x: nx, y: ny })) {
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

  /**
   * He wakes (Ladi's ruling of 1 Dec, 4:38 PM: "Let's try starting over from the camp gate"; the brief's lose rule):
   * every lamp dark, he and Fen at the camp gate again, his warmth whole, the nightshades as at the start, the lights
   * gathered somewhere new, the branch open to pick again. The small flame, Fen's two lines and Outrider's ask are not
   * played again.
   */
  private wake() {
    this.tries++;
    this.begin(true);
  }

  // ------------------------------------------------------------------ the end

  /** The join lamp is full: the road is lit to the yard. */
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
    this.crewTo(P);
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
  /** A light a stone held back: where he goes to pull it from instead, and until when he keeps to that. */
  private botRound: { wisp: number; x: number; y: number; to: Pt; until: number } | null = null;
  /** A plain stand-in for Rook (screenshots, the debug page, tests): fetch the light nearest the lamp, a few tiles at a time, and feed it; wait in the light while there is no lamp to feed; at the fork, walk down its branch (BORDER.auto.branch). */
  private standIn(): Command | null {
    const g = this.game, b = g.board, me = this.rook(), i = this.at;
    if (this.choosing >= 0) {
      // The fork: onto the street of its branch, as far down it as picks it, by the nearest such tile.
      const side = BORDER.auto.branch ? 1 : 0;
      let to: Pt | null = null;
      for (const q of this.open) {
        const d = borderDown(q.x - this.o.x, q.y - this.o.y);
        if (d && d.branch === side && d.down === BORDER.fork.walk && (!to || Math.hypot(q.x - me.pos.x, q.y - me.pos.y) < Math.hypot(to.x - me.pos.x, to.y - me.pos.y))) to = q;
      }
      return to && !(me.action.kind === "walk" && me.action.to.x === to.x && me.action.to.y === to.y) ? { action: { kind: "walk", to } } : null;
    }
    // Between lamps (the newest full, Fen on his way to the next): nothing to feed.
    if (i < 0 || this.next !== i) return null;
    const c = b.center, ws = this.live().filter((w) => !b.inBankZone(w.pos) && (this.botSkip.get(w.id) ?? 0) <= g.tick);
    if (!ws.length) return null;
    const w = ws.reduce((a, q) => (Math.hypot(q.pos.x - c.x, q.pos.y - c.y) < Math.hypot(a.pos.x - c.x, a.pos.y - c.y) ? q : a));
    // Home is beside the post: a light he pulls stops next to him, and that has to be on the post's rim.
    const home = cheb(me.pos, c) <= 1;
    const reach = cheb(me.pos, w.pos) <= g.pullReach && b.canSee(me.pos, w.pos);
    const pull: Command = { action: { kind: "staff", wisp: g.wisps.indexOf(w) }, ...(me.mode === "push" ? { toggleMode: true } : {}) };
    const pulling = me.action.kind === "staff" && me.action.wisp === g.wisps.indexOf(w);
    // Going round a stone for this light: to the place picked, and pull from there until it has come.
    const rd = this.botRound;
    if (rd && (rd.wisp !== w.id || g.tick >= rd.until || rd.x !== w.pos.x || rd.y !== w.pos.y)) this.botRound = null;
    else if (rd) return me.pos.x !== rd.to.x || me.pos.y !== rd.to.y ? (me.action.kind === "walk" ? null : { action: { kind: "walk", to: rd.to } }) : pulling ? null : pull;
    if (reach && (home || cheb(me.pos, w.pos) > 1)) {
      // A light a stone holds back from him (it has not moved for a few ticks of pulling): he goes round, to where its
      // first step toward him is open (an arch of the arcade, a heap's other side); with nowhere to, another one, for a while.
      const k = this.botHeld;
      if (k && k.wisp === w.id && k.x === w.pos.x && k.y === w.pos.y) {
        if (++k.n > 3) {
          this.botHeld = null;
          const to = this.roundTo(w.pos);
          if (to) this.botRound = { wisp: w.id, x: w.pos.x, y: w.pos.y, to, until: g.tick + 30 };
          else this.botSkip.set(w.id, g.tick + 40);
        }
      } else this.botHeld = { wisp: w.id, x: w.pos.x, y: w.pos.y, n: 0 };
      return pulling ? null : pull;
    }
    // Beside him and not home yet: a few tiles toward the lamp, keeping it in reach. Out of reach: toward it. Both by
    // the board's own way round what stands between (the fallen building, the arcade's arches), as far along it as
    // still leaves the light in reach and in sight.
    const way = b.walkPath(me.pos, reach ? c : w.pos, true).slice(0, reach ? 3 : Math.max(1, cheb(me.pos, w.pos) - g.pullReach + 1));
    let best: Pt | null = null;
    for (const q of way) if (!reach || (cheb(q, w.pos) <= g.pullReach && b.canSee(q, w.pos))) best = q;
    return best ? { action: { kind: "walk", to: best } } : pull;
  }

  /** Where to pull a held-back light from: a tile in reach and sight of it from which its first step is open, by the shortest way there and on to the lamp. Null: none but where he stands. */
  private roundTo(at: Pt): Pt | null {
    const g = this.game, b = g.board, me = this.rook().pos, R = g.pullReach;
    let best: Pt | null = null, bd = Infinity;
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const q = pt(at.x + dx, at.y + dy);
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 2 || (q.x === me.x && q.y === me.y) || !b.inside(q) || !b.passable(q, Mover.Walker) || !b.canSee(q, at)) continue;
        if (!b.canStep(at, Math.sign(dx), Math.sign(dy), Mover.Wisp)) continue;
        const d = b.walkPath(q, b.center, true).length + 0.5 * b.walkPath(me, q).length;
        if (d < bd) (bd = d), (best = q);
      }
    return best;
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
      ...(this.branch >= 0 ? { branch: this.branch } : {}),
      ...(this.choosing >= 0 ? { fork: true as const } : {}),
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

  /** The debug page's buttons: the road again; the newest lamp full; his warmth gone; at the fork, a branch picked for him. */
  debug(cmd: "restart" | "win" | "lose" | "lamp" | "west" | "east") {
    this.recorder?.debug(cmd);
    if (!this.game) return;
    if (cmd === "restart") return (this.tries = 0), this.begin(), this.broadcast();
    if (this.end || this.closing >= 0) return;
    if (this.walk) return cmd === "win" ? void ((this.end = { at: this.game.tick }), this.broadcast()) : undefined;
    if (cmd === "lose") this.warmth = 0;
    const l = this.lamps[this.at];
    if (cmd === "lamp" && l?.lit && l.fed < l.of) (l.fed = l.of), this.filled();
    if (cmd === "west" || cmd === "east") this.take(cmd === "east" ? 1 : 0);
    if (cmd === "win") {
      // Every post of his road lit and full (by the stand-in's branch, if he has not picked one).
      this.spark = null;
      if (this.branch < 0) this.branch = BORDER.auto.branch ? 1 : 0;
      this.choosing = -1;
      this.path = borderPath(this.branch);
      for (const i of this.path) Object.assign(this.lamps[i]!, { lit: true, fed: this.lamps[i]!.of });
      this.at = this.next = this.path.at(-1)!;
      this.game.pushHome = BORDER.pushHome;
      this.game.moveBank(this.tile(BORDER.posts[this.at]!.tile));
      this.full();
    }
    this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, warmth: this.warmth, shades: this.shades, tries: this.tries, end: this.end, closing: this.closing, lamps: this.lamps, at: this.at, next: this.next, spark: this.spark, field: this.field, origin: this.o, branch: this.branch, fork: this.choosing >= 0, path: this.path };
  }
}

/** Plays a recording of the border run back (server/recorder.ts): a fresh room, the recorded seeds, dials and commands. */
export function replayBorder(rec: BorderRecording, each?: (r: BorderRoom, at: number) => void) {
  return replay(rec, BORDER, (seed) => new BorderRoom({ every: () => () => {}, after: () => () => {} } as unknown as Clock, seed), each);
}
