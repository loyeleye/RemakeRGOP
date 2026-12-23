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
// v4 (Ladi, 5 Dec; the gameplay thread's rules): the fork is a small maze. Any post is open whose lamp before it is
// full; where a full lamp leads to one unlit post Fen goes on to it, and otherwise he waits (at a fork, on its spot;
// from a dead end, back at the nearest lamp with an open way) until Rook picks an open post, by walking three tiles
// down its street or leaving a light on its rim. Lights lie round the lamp in play, or round Fen while he waits, never
// on an open street. Coin lies past two dead ends; walking onto it picks it up, and it is kept after a loss.

import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { boxMark } from "../engine/boxed.js";
import { voiced } from "../engine/voiced.js";
import { Board, Mover, Tile, cheb, pt, type Pt } from "../engine/board.js";
import { BORDER, borderDown, borderLit, borderOpen, borderPath, borderPost } from "../engine/border.js";
import { CREW, type CampLine } from "../engine/camp.js";
import { Game, TICK_MS, flingOffset, wispMove, type Command, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { Recorder, replay, type RunRecording } from "./recorder.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1, FEN_ID = 2, OUTRIDER_ID = 3, PACK_ID = 4, TEND_ID = 5, LANTERN_ID = 6, COOK_ID = 7;
/** The walk's file behind him, in order. The boy is not in it: he walks at Rook's side. */
const FILE = [PACK_ID, TEND_ID, LANTERN_ID, COOK_ID];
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
  /** After the small lamp, the boy waits by a full lamp for Rook to come back into its light (BORDER.waits): where he goes next, since when he waits, and the tick he turned to Rook (-1 not yet). */
  private fenHold: { i: number; to: Pt; since: number; faced: number } | null = null;
  /** The tick the boy's "Like that?" was said, or -1; the ticks the end's lines were said. */
  private smallAt = -1;
  private endAt: { steady?: number; dots?: number; done?: number } = {};
  /** The walk's end at the yard: the ticks the cook's line and his thought were said. */
  private walkSaid: { cook?: number; thought?: number } = {};
  private spark: { tick: number; x: number; y: number; post: number } | null = null;
  private crewAt = -1;
  private shades: Shade[] = [];
  private nextShade = 0;
  private warmth: number = BORDER.warmth;
  private field: Pt[] = [];
  private open: Pt[] = [];
  private byPost = new Set<number>();
  private snuffed: { tick: number; x: number; y: number } | null = null;
  private brushed: { tick: number; x: number; y: number } | null = null;
  private marked = -1;
  private lastBanks = 0;
  private closing = -1;
  private tries = 0;
  private said = new Set<string>();
  private smallDone = false;
  /** The post where Fen waits while Rook's choice is open (-1 otherwise); the posts lit this try, in order. */
  private choosing = -1;
  private path: number[] = [];
  /** Coin found (the dead end's post id): this sitting's and, from the page, earlier ones'. Kept after a loss. */
  private coins = new Set<string>();
  private before = new Set<string>();
  /** The walk afterwards: the posts he lit on the run (ids; the page keeps them). Empty: the straight way's. */
  route: string[] = [];
  /** Walking distance from each post over open ground (board index; -1 where it cannot be reached), worked out when first asked for. */
  private far = new Map<number, Int16Array>();
  /** The lights kept out of play while fewer lie at a time than the most any stretch has. */
  private spare = new Set<number>();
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
    /** Coin found in earlier sittings (the dead ends' post ids): it does not lie there again. */
    found: string[] = [],
  ) {
    for (const id of found) this.coins.add(id), this.before.add(id);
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
    // No light lies right beside a post: one behind a post from him cannot be pulled straight.
    this.byPost = new Set(BORDER.posts.flatMap((P) => {
      const t = this.tile(P.tile);
      return [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => (t.y + dy) * board.width + t.x + dx));
    }));
    this.far.clear();
    this.lamps = BORDER.posts.map(() => ({ lit: false, fed: 0, of: BORDER.banks, small: false }));
    this.at = -1;
    this.choosing = -1;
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
    this.game = new Game(sh, roster, this.drawSeed() + this.tries, [this.walk ? 0 : Math.max(1, BORDER.wisps), 0], { roundTicks: 1e9 });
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
    this.fenHold = null;
    this.smallAt = -1;
    this.endAt = {};
    if (this.walk) return this.beginWalk();
    // No lamp to feed yet: the bank waits at the first post, and nothing banks until it is lit.
    this.aim(0);
    this.fenGoes(0, this.tile(BORDER.fenFirst), this.asked || again ? BORDER.fen.asked : BORDER.fen.first);
    for (let i = 0; i < BORDER.shades.start; i++) this.addShade(BORDER.shades.still);
  }

  /** The walk: the lamps he lit on the run full (`route`; the straight way's if it was not told), the rest dark; him at the gate with Outrider at his shoulder and the rest in a file behind, the nightshades standing where the light stops. */
  private beginWalk() {
    const W = BORDER.walk;
    const lit = this.route.map(borderPost).filter((i) => i >= 0);
    this.path = lit.length ? lit : W.route.map(borderPost);
    for (const i of this.path) Object.assign(this.lamps[i]!, { lit: true, fed: this.lamps[i]!.of });
    this.at = this.next = borderPath("straight").at(-1)!;
    this.fenTo = null;
    const start = this.tile(W.rook);
    this.rook().pos = this.rook().prev = start;
    // They stand in the gateway behind him, in their order.
    this.trail = [];
    for (let k = W.behind + FILE.length + 2; k >= 0; k--) this.trail.push(pt(start.x, start.y - Math.min(k, 2)));
    const out = this.player(OUTRIDER_ID);
    out.pos = out.prev = this.free(pt(start.x - 1, start.y), OUTRIDER_ID);
    const boy = this.player(FEN_ID);
    boy.pos = boy.prev = this.free(pt(start.x + 1, start.y), FEN_ID);
    this.walkSaid = {};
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
      // At the yard: the cook, to the boy; then his thought; then on.
      const S = this.walkSaid, sec = (t: number) => ((g.tick - t) * TICK_MS) / 1000, read = (l: CampLine) => Math.max(2, l.text.length * 0.06, (voiced(l.who, l.text) ? VOICE_SECONDS[`${l.who}|${l.text}`]! : 0) + 0.4);
      // She comes up to the boy first, so it is plain who she means (Ladi, 8 Dec): to his far shoulder from Rook, or `W.cookSec` at most.
      if (S.cook === undefined) {
        const cook = this.player(COOK_ID), boy = this.player(FEN_ID), to = this.free(pt(boy.pos.x + 1, boy.pos.y), COOK_ID);
        if (cheb(cook.pos, boy.pos) > 1 && sec(this.end.at) < W.cookSec) {
          if (cook.action.kind !== "walk") g.command(COOK_ID, { action: { kind: "walk", to } });
        } else (cook.action = { kind: "idle" }), (S.cook = g.tick), this.say(W.lines.cook);
      }
      else if (S.thought === undefined && sec(S.cook) >= read(W.lines.cook)) (S.thought = g.tick), this.say(W.lines.thought);
      else if (S.thought !== undefined && sec(S.thought) >= read(W.lines.thought) + W.endSec) (this.end.done = true), this.endClock();
      return this.broadcast();
    }
    if (this.auto && me.action.kind !== "walk") {
      // Down the straight way: by Fen's spot under each of its posts, then onto the apron.
      const stops = borderPath("straight").map((i) => this.tile(BORDER.posts[i]!.fen));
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
      p.run = (id === OUTRIDER_ID || id === FEN_ID) && cheb(p.pos, t) > 1;
      if (p.pos.x !== t.x || p.pos.y !== t.y) g.command(id, { action: { kind: "walk", to: t } });
    };
    go(OUTRIDER_ID, pt(me.pos.x - 1, me.pos.y));
    // The boy keeps at his other shoulder.
    go(FEN_ID, pt(me.pos.x + 1, me.pos.y));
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
    this.pickUp();
    const want = Math.min(BORDER.shades.most, BORDER.shades.start + Math.floor(banks / BORDER.shades.per));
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

  /** Walking distance from post i over open ground, by board index (-1: not reached). */
  private walkFrom(i: number): Int16Array {
    let d = this.far.get(i);
    if (d) return d;
    const b = this.game?.board ?? shrineById(BORDER.shrine).board, W = b.width, t = this.tile(BORDER.posts[i]!.tile);
    d = new Int16Array(W * b.height).fill(-1);
    const q: number[] = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const n = pt(t.x + dx, t.y + dy);
        if ((dx || dy) && b.inside(n) && b.passable(n, Mover.Walker)) (d[n.y * W + n.x] = 1), q.push(n.y * W + n.x);
      }
    for (let h = 0; h < q.length; h++) {
      const k = q[h]!, x = k % W, y = (k - x) / W;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const n = pt(x + dx, y + dy);
          if ((!dx && !dy) || !b.inside(n) || d[n.y * W + n.x]! >= 0 || !b.passable(n, Mover.Walker)) continue;
          d[n.y * W + n.x] = d[k]! + 1;
          q.push(n.y * W + n.x);
        }
    }
    this.far.set(i, d);
    return d;
  }

  /** The open posts now, and each one's full lamp before it (the one nearest `from`). */
  private openPosts(): number[] {
    return borderOpen((i) => !!this.lamps[i]?.lit, (i) => !!this.lamps[i]?.lit && this.lamps[i]!.fed >= this.lamps[i]!.of);
  }
  private parentOf(k: number): number {
    const full = BORDER.posts[k]!.parents.map(borderPost).filter((i) => this.lamps[i]?.lit && this.lamps[i]!.fed >= this.lamps[i]!.of);
    const fen = this.game ? this.player(FEN_ID).pos : pt(0, 0);
    return full.sort((a, b) => Math.hypot(this.post(a).x - fen.x, this.post(a).y - fen.y) - Math.hypot(this.post(b).x - fen.x, this.post(b).y - fen.y))[0] ?? -1;
  }

  /** On an open post's street (past its first tiles) or by its rim: no light lies there by chance, since one there is his choice. `but`: the post in play, whose street is his already. */
  private onOpen(q: XY, but = -1) {
    const x = q.x - this.o.x, y = q.y - this.o.y;
    for (const k of this.openNow) {
      if (k === but) continue;
      const P = BORDER.posts[k]!;
      if (cheb(pt(Math.round(q.x), Math.round(q.y)), this.tile(P.tile)) <= RIM + 1) return true;
      for (const id of P.parents) {
        const d = borderDown(k, borderPost(id), x, y);
        if (d && d.off <= BORDER.fork.near + 1 && d.down >= 1.5) return true;
      }
    }
    return false;
  }
  /** The open posts, worked out once a tick (`reband` asks about every open tile). */
  private openNow: number[] = [];

  /** The bank goes to post i (its solid tile's rim). Nothing banks there until it is lit. */
  private aim(i: number) {
    const g = this.game;
    g.moveBank(this.tile(BORDER.posts[i]!.tile));
    this.next = i;
    for (const w of g.wisps) g.noBank.add(w.id);
    this.reband(i);
    this.lights(BORDER.wisps);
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

  /**
   * The lights' field: open ground that can be walked to, this far (by walking) from the post in play, past its own
   * edge, and never on another open post's street or rim. Dark ground first; where there is too little of it (a dead
   * end's last lamp, or while Fen waits at a fork whose lamp is full), lit ground too.
   */
  private reband(i = Math.max(0, this.at)) {
    const p = this.post(i), R = this.lit(i), far = this.walkFrom(i), W = this.game?.board.width ?? shrineById(BORDER.shrine).board.width;
    const lo = BORDER.band.near, hi = BORDER.band.far, mine = this.choosing >= 0 ? -1 : i;
    this.openNow = this.openPosts();
    // A fork's lamp in play: the streets it will open are kept clear too, so he is not standing down one as it fills.
    const nx = BORDER.posts[i]!.next.map(borderPost).filter((k) => k >= 0 && !this.lamps[k]?.lit);
    if (this.choosing < 0 && nx.length > 1) for (const k of nx) if (!this.openNow.includes(k)) this.openNow.push(k);
    const ok = (q: Pt, a: number, b: number, dark: boolean) => {
      const d = far[q.y * W + q.x]!;
      return d >= a && d <= b && Math.hypot(q.x - p.x, q.y - p.y) >= Math.min(a, R + BORDER.past) && (!dark || !this.inPool(q, 0.5)) && !this.byPost.has(q.y * W + q.x) && !this.onOpen(q, mine);
    };
    let f = this.open.filter((q) => ok(q, Math.max(lo, R + BORDER.past), hi, true));
    if (f.length < 6) f = this.open.filter((q) => ok(q, R + BORDER.past, hi + 3, true));
    if (f.length < 6) f = this.open.filter((q) => ok(q, lo, hi + 3, false));
    if (f.length < 3) f = this.open.filter((q) => ok(q, 2, hi + 6, false));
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
    // Rook's answer to "Like that?".
    if (this.smallAt >= 0 && (g.tick - this.smallAt) * TICK_MS >= BORDER.holdSec * 1000) this.sayOnce("hold");
    const h = this.fenHold;
    if (h) {
      const W = BORDER.waits, p = this.post(this.at), rook = this.rook().pos;
      const back = Math.hypot(rook.x - p.x, rook.y - p.y) <= this.lit(this.at) + 0.5 || (g.tick - h.since) * TICK_MS >= W.most * 1000;
      if (h.faced < 0 && back) h.faced = g.tick;
      if (h.faced >= 0 && (g.tick - h.faced) * TICK_MS >= W.faceSec * 1000) (this.fenHold = null), this.fenGoes(h.i, h.to);
      return;
    }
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
    if (l.small) (this.smallDone = true), (this.smallAt = this.said.has("small") ? -1 : g.tick), this.sayOnce("small");
    if (i === 0) this.sayOnce("first");
    this.at = i;
    this.botBeen.clear();
    this.path.push(i);
    this.crewAt = g.tick + BORDER.crewAfter;
    g.noBank.clear();
    this.reband();
    // The lights left behind the band come back in it, one after another.
    const p = this.post(i), far = this.walkFrom(i), hi = BORDER.band.far;
    let k = 1;
    for (const w of this.live()) {
      const d = far[w.pos.y * g.board.width + w.pos.x] ?? -1;
      if (d >= 2 && d <= hi && !this.onOpen(w.pos, i)) continue;
      if (g.board.inBankZone(w.pos)) continue;
      g.away.set(w.id, g.tick + BORDER.regather * k++);
    }
    for (const s of this.up()) if (Math.hypot(s.x - p.x, s.y - p.y) <= this.lit(i) + 0.5) this.snuff(s, "edge");
  }

  /**
   * The newest lamp is full. The road's end: it is lit to the yard. One unlit post on from it: Fen walks on and lights
   * that. Otherwise the choice is Rook's: at a fork Fen waits on its spot; from a dead end, or where the way on is lit
   * already, he walks back to the nearest lamp with an open way and waits there.
   */
  private filled() {
    const i = this.at, P = BORDER.posts[i]!;
    if (i === 0) this.sayOnce("full1");
    const nx = P.next.map(borderPost).filter((k) => k >= 0);
    if (!nx.length && !P.deadEnd) return this.full();
    const dark = nx.filter((k) => !this.lamps[k]!.lit);
    if (nx.length === 1 && dark.length === 1) {
      this.aim(dark[0]!);
      // After the small lamp he waits here for Rook to come back in from the dark, and turns to him, before he walks on.
      if (BORDER.waits.on && this.smallDone && !this.auto) return void (this.fenHold = { i: dark[0]!, to: this.tile(P.fen), since: this.game.tick, faced: -1 });
      return this.fenGoes(dark[0]!, this.tile(P.fen));
    }
    this.wait(dark.length ? i : this.back(i));
  }

  /** The lamp Fen goes back to from post i: the fork the board names for a dead end, if a way is still open there; else the nearest lamp with one. */
  private back(i: number): number {
    const open = this.openPosts(), has = (k: number) => open.some((q) => BORDER.posts[q]!.parents.includes(BORDER.posts[k]!.id));
    const named = borderPost(BORDER.posts[i]!.deadEnd?.turnBack ?? "");
    if (named >= 0 && has(named)) return named;
    const at = this.post(i);
    const all = BORDER.posts.map((_, k) => k).filter(has).sort((a, b) => Math.hypot(this.post(a).x - at.x, this.post(a).y - at.y) - Math.hypot(this.post(b).x - at.x, this.post(b).y - at.y));
    return all[0] ?? i;
  }

  /** Fen waits at post i for Rook's choice. No post is in play until he picks one, so the bank is put by (the board's corner, in the camp's wall) and no push flies home. */
  private wait(i: number) {
    const g = this.game;
    this.armed = false;
    this.choosing = i;
    this.next = -1;
    g.moveBank(pt(0, 0));
    g.pushHome = 0;
    this.reband(i);
    // A light that lies on an open post's street or by its rim was not left there by him: it comes back in the field, so nothing is picked by chance.
    let n = 1;
    for (const w of this.live()) if (this.onOpen(w.pos)) g.away.set(w.id, g.tick + BORDER.regather * n++);
    this.fenTo = this.free(this.tile(BORDER.posts[i]!.fen), FEN_ID);
  }

  /** While Fen waits: he has come back beside a lamp with an open way since the wait began (only then does walking down a street pick it). */
  private armed = false;

  /** The choice (the gameplay thread's v4): he picks an open post by walking `fork.walk` tiles down its street, or by leaving a light on its rim. */
  private choose() {
    if (this.choosing < 0) return;
    const F = BORDER.fork, me = this.rook().pos, x = me.x - this.o.x, y = me.y - this.o.y, open = this.openPosts();
    let best = -1, bd = Infinity;
    for (const k of open)
      for (const id of BORDER.posts[k]!.parents) {
        const from = borderPost(id), l = this.lamps[from];
        if (!l?.lit || l.fed < l.of) continue;
        const d = borderDown(k, from, x, y);
        if (d && d.down >= F.walk && d.off <= F.near && d.off < bd) (bd = d.off), (best = k);
      }
    // A street is his way about the maze, so standing down one as the lamp fills picks nothing: he has to have come back beside a lamp with an open way since Fen began to wait, and then walk down one.
    const byLamp = open.some((k) => BORDER.posts[k]!.parents.some((id) => {
      const from = borderPost(id), l = this.lamps[from];
      return !!l?.lit && l.fed >= l.of && Math.hypot(this.post(from).x - me.x, this.post(from).y - me.y) < F.walk;
    }));
    if (best < 0 && byLamp) this.armed = true;
    if (best >= 0 && this.armed) return this.take(best);
    for (const k of open) {
      const t = this.tile(BORDER.posts[k]!.tile);
      // At rest there (one only passing on its way to him is not left).
      if (this.live().some((w) => cheb(w.pos, t) <= RIM && w.pos.x === w.prev.x && w.pos.y === w.prev.y)) return this.take(k);
    }
  }

  /** He has picked: that post is the one in play, and Fen walks onto its street and sparks it (a light on its rim goes in as it catches). */
  private take(k: number) {
    const g = this.game, from = this.parentOf(k);
    if (this.choosing < 0 || from < 0 || this.lamps[k]?.lit) return;
    this.choosing = -1;
    g.pushHome = BORDER.pushHome;
    this.aim(k);
    // From the tile of its street nearest `fork.fen` short of it.
    const P = BORDER.posts[k]!, st = P.street[BORDER.posts[from]!.id] ?? [];
    const spot = st.slice().sort((a, b) => Math.abs(Math.hypot(a[0] - P.at[0], a[1] - P.at[1]) - BORDER.fork.fen) - Math.abs(Math.hypot(b[0] - P.at[0], b[1] - P.at[1]) - BORDER.fork.fen))[0];
    this.fenGoes(k, this.tile(spot ?? BORDER.posts[from]!.fen));
  }

  /** Coin on the floor past a dead end's lamp: walking onto it picks it up. */
  private pickUp() {
    const me = this.rook().pos;
    for (const P of BORDER.posts) if (P.coin && !this.coins.has(P.id) && cheb(this.tile(P.coin), me) <= BORDER.coin.reach) this.coins.add(P.id);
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

  /** A fallen building or a blockage stands between two points (or on one): no nightshade crosses it. */
  private walled(a: XY, b: XY) {
    const bd = this.game.board, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.25));
    for (let k = 0; k <= n; k++) {
      const q = pt(Math.round(a.x + ((b.x - a.x) * k) / n), Math.round(a.y + ((b.y - a.y) * k) / n));
      if (!bd.inside(q) || bd.tile(q) === Tile.Wall) return true;
    }
    return false;
  }

  /** Where a nightshade at `a` makes for to get at him: him, or with a building between them the farthest step of the way round that it can go straight to. */
  private roundWall(a: XY, me: XY): XY {
    if (!this.walled(a, me)) return me;
    const way = this.game.board.walkPath(pt(Math.round(a.x), Math.round(a.y)), pt(Math.round(me.x), Math.round(me.y)), true);
    let best: XY = a;
    for (const q of way.slice(0, 8)) if (!this.walled(a, q)) best = q;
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
      // (With a building between them it makes for the way round, and stops short of him only.)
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
    // He looks back and says nothing. Rook's line; when it has been read the boy turns to him ("..."); then Outrider's; when that has been read, on.
    const L = BORDER.lines, A = this.endAt, sec = (t: number) => ((g.tick - t) * TICK_MS) / 1000, read = (l: CampLine) => Math.max(2, l.text.length * 0.06, (voiced(l.who, l.text) ? VOICE_SECONDS[`${l.who}|${l.text}`]! : 0) + 0.4);
    if (e.look !== undefined && A.steady === undefined && sec(e.look) >= E.steadySec) (A.steady = g.tick), this.sayOnce("steady");
    if (A.steady !== undefined && A.dots === undefined && sec(A.steady) >= read(L.steady)) (A.dots = g.tick), this.sayOnce("dots");
    if (A.dots !== undefined && A.done === undefined && sec(A.dots) >= E.dotsSec) (A.done = g.tick), this.sayOnce("done");
    if (A.done !== undefined && sec(A.done) >= read(L.done) + E.afterSec) {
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
  /** Where he has had each light on this lamp (a way round that only takes it back to one of these is no way). */
  private botBeen = new Map<number, Set<number>>();
  /** A light a stone held back: where he goes to pull it from instead, and until when he keeps to that. */
  private botRound: { wisp: number; x: number; y: number; to: Pt; until: number } | null = null;
  /** A plain stand-in for Rook (screenshots, the debug page, tests): fetch the light nearest the lamp, a few tiles at a time, and feed it; wait in the light while there is no lamp to feed; at the fork, walk down its branch (BORDER.auto.branch). */
  private standIn(): Command | null {
    const g = this.game, b = g.board, me = this.rook(), i = this.at;
    if (this.choosing >= 0) {
      // His way (BORDER.auto.route): the first of its posts that is open, by the nearest tile of its street that picks it.
      const R = BORDER.auto.route, want = R === "straight" || R === "long" ? borderPath(R) : [...borderPath(R), ...borderPath("straight")];
      const open = this.openPosts(), k = want.find((q) => open.includes(q)) ?? open[0];
      if (k === undefined) return null;
      const from = this.parentOf(k);
      let to: Pt | null = null, td = Infinity;
      // Standing down a street as the lamp filled: back beside Fen's lamp first.
      if (!this.armed) {
        const by = this.free(this.tile(BORDER.posts[this.choosing]!.pack), ROOK_ID);
        return me.action.kind === "walk" && me.action.to.x === by.x && me.action.to.y === by.y ? null : { action: { kind: "walk", to: by } };
      }
      for (const q of this.open) {
        const d = borderDown(k, from, q.x - this.o.x, q.y - this.o.y);
        if (!d || d.down < BORDER.fork.walk || d.off > 0.6) continue;
        const far = d.down + 0.01 * Math.hypot(q.x - me.pos.x, q.y - me.pos.y);
        if (far < td) (td = far), (to = q);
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
          const to = this.roundTo(w.pos, this.botBeen.get(w.id));
          if (to) this.botRound = { wisp: w.id, x: w.pos.x, y: w.pos.y, to, until: g.tick + 30 };
          else this.botSkip.set(w.id, g.tick + 40);
        }
      } else {
        this.botHeld = { wisp: w.id, x: w.pos.x, y: w.pos.y, n: 0 };
        const been = this.botBeen.get(w.id) ?? new Set<number>();
        this.botBeen.set(w.id, been.add(w.pos.y * b.width + w.pos.x));
      }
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
  private roundTo(at: Pt, been?: Set<number>): Pt | null {
    const g = this.game, b = g.board, me = this.rook().pos, R = g.pullReach;
    let best: Pt | null = null, bd = Infinity;
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const q = pt(at.x + dx, at.y + dy);
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 2 || (q.x === me.x && q.y === me.y) || !b.inside(q) || !b.passable(q, Mover.Walker) || !b.canSee(q, at)) continue;
        // The light's own first step when pulled from there (the game's rule, not a guess).
        const off = flingOffset(q, at, "pull"), mv = wispMove(b, at, Math.sign(off.x), Math.sign(off.y), Math.abs(off.x), Math.abs(off.y));
        if (!mv) continue;
        // (A pull that takes the light further from the lamp is a last resort.)
        const to = pt(at.x + mv.step[0], at.y + mv.step[1]), away = (b.walkPath(to, b.center, true).length > b.walkPath(at, b.center, true).length ? 20 : 0) + (been?.has(to.y * b.width + to.x) ? 50 : 0);
        const d = b.walkPath(q, b.center, true).length + 0.5 * b.walkPath(me, q).length + away;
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
    const id = l.who === "Rook" ? ROOK_ID : l.who === BORDER.crew.outrider ? OUTRIDER_ID : l.who === CREW.cook ? COOK_ID : FEN_ID;
    // Rook's thoughts are silent bubbles; a spoken line with a clip is voiced.
    if (l.who === "Rook" && !l.said) return void this.lines.push({ who: "Rook", text: l.text, player: ROOK_ID, thought: true, ...(l.final ? {} : { draft: true }) });
    this.lines.push({ who: l.who, text: l.text, player: id, ...boxMark(l), ...(voiced(l.who, l.text) ? {} : { quiet: true }), ...(l.final ? {} : { draft: true }) });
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
    // On the walk they look where they are going; at the yard the cook turns to the boy and he to her.
    if (this.walk) return this.walkSaid.cook !== undefined ? [{ id: COOK_ID, ...this.player(FEN_ID).pos }, { id: FEN_ID, ...this.player(COOK_ID).pos }] : [];
    const out: BorderView["looks"] = [], rook = this.rook().pos, fen = this.player(FEN_ID).pos;
    const newest = this.at >= 0 ? this.post(this.at) : this.post(0);
    // At the end he looks back up the road, then turns to Rook with his "..."; waiting by a full lamp, he turns to Rook once Rook is back in its light.
    const fenAt = this.endAt.dots !== undefined || (this.fenHold && this.fenHold.faced >= 0) ? rook : this.end?.look !== undefined ? this.at2(BORDER.rook) : this.next >= 0 ? this.post(this.next) : newest;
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
      ...(this.choosing >= 0 ? { fork: true as const, open: this.openPosts() } : {}),
      coins: BORDER.posts.flatMap((P, i) => {
        // Seen once the lamp before it is lit (it glints from that light), until it is picked up; one found in an earlier sitting is not there.
        const got = this.coins.has(P.id), shown = P.coin && !this.walk && !this.before.has(P.id) && (got || this.lamps[i]!.lit || P.parents.some((id) => this.lamps[borderPost(id)]?.lit));
        return P.coin && shown ? [{ id: P.id, ...this.tile(P.coin), ...(got ? { got: true as const } : {}) }] : [];
      }),
      found: [...this.coins],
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
      ...storyRoomBase(),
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
  debug(cmd: "restart" | "win" | "lose" | "lamp" | "pick" | `route:${string}`) {
    this.recorder?.debug(cmd);
    // The stand-in's way: "straight", "long", or a dead end's post to light first.
    if (cmd.startsWith("route:")) {
      const r = cmd.slice(6);
      if (r === "straight" || r === "long" || BORDER.posts.some((P) => P.id === r && P.deadEnd)) BORDER.auto.route = r;
      return;
    }
    if (!this.game) return;
    if (cmd === "restart") return (this.tries = 0), this.begin(), this.broadcast();
    if (this.end || this.closing >= 0) return;
    if (this.walk) return cmd === "win" ? void ((this.end = { at: this.game.tick }), this.broadcast()) : undefined;
    if (cmd === "lose") this.warmth = 0;
    const l = this.lamps[this.at];
    if (cmd === "lamp" && l?.lit && l.fed < l.of) (l.fed = l.of), this.filled();
    // The stand-in's next post, picked for him.
    if (cmd === "pick" && this.choosing >= 0) {
      const R = BORDER.auto.route, want = R === "straight" || R === "long" ? borderPath(R) : [...borderPath(R), ...borderPath("straight")], open = this.openPosts();
      const k = want.find((q) => open.includes(q)) ?? open[0];
      if (k !== undefined) this.take(k);
    }
    if (cmd === "win") {
      // Every post of the straight way lit and full, with whatever else he has lit.
      this.spark = null;
      this.choosing = -1;
      for (const i of borderPath("straight")) (this.lamps[i]!.lit || this.path.push(i)), Object.assign(this.lamps[i]!, { lit: true, fed: this.lamps[i]!.of });
      this.at = this.next = borderPath("straight").at(-1)!;
      this.game.pushHome = BORDER.pushHome;
      this.game.moveBank(this.tile(BORDER.posts[this.at]!.tile));
      this.full();
    }
    this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, warmth: this.warmth, shades: this.shades, tries: this.tries, end: this.end, closing: this.closing, lamps: this.lamps, at: this.at, next: this.next, spark: this.spark, field: this.field, origin: this.o, fork: this.choosing >= 0, waitAt: this.choosing, open: this.game ? this.openPosts() : [], path: this.path, coins: this.coins };
  }
}

/** Plays a recording of the border run back (server/recorder.ts): a fresh room, the recorded seeds, dials and commands. */
export function replayBorder(rec: BorderRecording, each?: (r: BorderRoom, at: number) => void) {
  return replay(rec, BORDER, (seed) => new BorderRoom({ every: () => () => {}, after: () => () => {} } as unknown as Clock, seed), each);
}
