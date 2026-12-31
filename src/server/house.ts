// Arc 1 Part 3, slice 1: the ranking house by day (engine/house.ts has the plan and every dial). A rough on a plain board,
// with stand-in looks and no final lines, for Ladi to play the feel.
//
// Rook is the lowest in a house of ranked brights. He has no shard by day (his lantern hangs shut on the pegs), and there is no
// cold and no nightshade inside. He is given the measuring glass and calls the lesson, then carries its loose lights to the store.
// From there nothing tells him what to do: a keeper's lamp fills the west ring, a shut shutter rings its bell and draws the keeper
// to it, a pushed light flies straight through open shutters (and out of the house through two in a line), the hatch lets him
// through but no light, and the stair's door at the top of the dark north ring opens only with a light on it. On the roof he finds
// the lens and the lever that shuts it; the drill bell rings once; and the day is over when he is back in his place.
//
// Ladi's rules (30 Dec): a door or a lever only works when light is on it; the lens has a lever that shuts it. The rest is the
// gameplay thread's draft (gameplay/part3/house-day-build-brief.md) or the build's, and the night (the next slice) will set the
// same state: the shutters, the keepers, the store's lights and the lens's lever.

import { Board, DIRS, Mover, Tile, cheb, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { HALL, HOUSE, HOUSE_ROWS, RANKS_ON_ROOF, SHUTTERS, TOP_RANKS, inHall, inHouse, onRoof, rankedPlaces, type Shutter } from "../engine/house.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const H = HOUSE;
const ROOK_ID = 1, KEEPER_ID = 2, GUARD_ID = 3, CHILD_ID = 4, MAN_ID = 5, NEWEST_ID = 6, RANKED0 = 7;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
const at = (b: Board, p: { x: number; y: number }) => p.y * b.width + p.x;

type XY = { x: number; y: number };
/** The day's steps, as the brief numbers them: the glass (1), then free (2 to 6), the roof (7), the bell, and back to his place. */
export type HouseStep = "start" | "glass" | "lesson" | "carry" | "roof" | "bell" | "end";
type HouseView = NonNullable<StoryView["house"]>;

/** A keeper's errand: answering a shutter's bell, fetching a loose light to the store, going to the cellar at the drill. */
type Errand = { kind: "bell"; s: number; at: number } | { kind: "fetch"; w: number } | { kind: "store"; w: number } | { kind: "cellar" };
interface Keeper {
  id: number;
  post: Pt;
  /** The guard never answers a bell or fetches: he stands at the lift with his lamp (rule 4). */
  still: boolean;
  lamp: boolean;
  errand: Errand | null;
  /** The tick he began opening a shutter again (rule 4), -1 while not. */
  opening: number;
  carry: number;
  inCellar: boolean;
}

/** Something he can tap: a shutter's lever, a door, a person, a thing in the hall or on the roof. */
interface Thing {
  id: string;
  at: Pt;
  /** Answered from across the room, in sight within this many tiles (the lift across the well): no need to go up to it. */
  far?: number;
}

/** What the stand-in sees. */
export interface HouseBotView {
  tick: number;
  rook: XY;
  step: HouseStep;
  gauge: number | null;
  keeper: XY;
  keeperErrand: string | null;
  lights: { id: number; x: number; y: number; held: boolean; flying: boolean; stored: boolean }[];
  shut: string[];
  caught: boolean;
  caughtTimes: number;
  roof: boolean;
  end: boolean;
}

export class HouseRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private seedN = 1;
  private step: HouseStep = "start";
  /** The glass: the rows he has taken it down, the needle (0 to 1), and the tick the lesson may climb again after a wrong call. */
  private rows = new Set<number>();
  private needle = H.gauge.rest;
  private climbFrom = -1;
  /** The needle over the last few ticks, newest first. */
  private seenNeedle: number[] = [];
  /** The shutters' state (true: open), and the walker-blocking set the board reads for an open one. */
  private open: boolean[] = SHUTTERS.map((s) => s.open);
  private gaps = new Set<number>();
  private keepers: Keeper[] = [];
  /** Lights flying from a push (rule 6): the way, a tile at a time. */
  private flights = new Map<number, Pt>();
  /** Lights sent out of the house over the city (gone for the day). */
  private out = new Set<number>();
  private met = new Set<string>();
  private going: Thing | null = null;
  private caught = -1;
  private caughtTimes = 0;
  private roofAt = -1;
  private bellAt = -1;
  private ranksUp = false;
  private end: { at: number; done?: true } | null = null;
  /** Each step's first tick, for the stand-in's times. */
  readonly times: Partial<Record<string, number>> = {};
  /** The stand-in: each tick, a walk, a pull or push, a tap on a tile, or the call. */
  bot: ((v: HouseBotView) => { to?: XY; pull?: number; push?: number; tap?: XY; call?: true } | null) | null = null;
  readonly run = "house";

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
    if (msg.t === "house") {
      if (msg.call) this.call();
      return;
    }
    if (msg.t !== "act" || !this.playing()) return;
    const g = this.game;
    if (msg.toggleMode) g.command(ROOK_ID, { toggleMode: true });
    const action = cleanAction(msg.action, g);
    if (!action) return;
    // The way the staff is turned once this message's toggle is in.
    const mode = msg.toggleMode ? (this.rook().mode === "pull" ? "push" : "pull") : this.rook().mode;
    if (action.kind === "staff") return void (mode === "push" ? this.push(action.wisp) : this.pull(action.wisp));
    if (action.kind === "walk") return this.tap(action.to);
    g.command(ROOK_ID, { action });
  }

  start() {
    this.seedN = this.seed() || 1;
    const shrine = shrineById(H.shrine), b0 = shrine.board;
    // Its own copy of the board: the shutters open and shut, the doors with the light on them.
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    // The hatch: he goes through, no light does (rule 7).
    board.shade = new Uint8Array(board.width * board.height);
    board.shade[at(board, { x: H.hatch[0], y: H.hatch[1] })] = 1;
    board.torches = this.gaps = new Set();
    const ranked = rankedPlaces().filter(([x, y]) => !(x === H.newest[0] && y === H.newest[1]));
    const roster = [
      { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
      { id: KEEPER_ID, guild: 0 as Guild, name: "The house's keeper" },
      { id: GUARD_ID, guild: 0 as Guild, name: "The lift's guard" },
      { id: CHILD_ID, guild: 0 as Guild, name: "The child at the head" },
      { id: MAN_ID, guild: 0 as Guild, name: "A grown man by the door" },
      { id: NEWEST_ID, guild: 0 as Guild, name: "The newest, hooded" },
      ...ranked.map((_, i) => ({ id: RANKED0 + i, guild: 0 as Guild, name: `One of the ranked` })),
    ];
    this.game = new Game({ ...shrine, board }, roster, this.seedN, [H.lesson.length, 0], { roundTicks: 1e9 });
    // No bank here: the board's middle is moved off open ground, where it would hold a light still (engine/board.ts).
    buryBank(this.game.board);
    const g = this.game;
    g.pullReach = H.pullReach;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    // The lesson's lights are not out until the lesson is over; no light here is ever banked.
    g.wisps.forEach((w) => ((w.pos = w.prev = pt(H.lesson[0]![0], H.lesson[0]![1])), (w.target = null), (w.holder = null), g.away.set(w.id, 1e9), g.noBank.add(w.id)));
    this.put(ROOK_ID, H.place);
    this.put(KEEPER_ID, H.keeper);
    this.put(GUARD_ID, H.guard);
    this.put(CHILD_ID, H.child);
    this.put(MAN_ID, H.man);
    this.put(NEWEST_ID, H.newest);
    ranked.forEach((p, i) => this.put(RANKED0 + i, p));
    this.keepers = [
      { id: KEEPER_ID, post: pt(H.keeper[0], H.keeper[1]), still: false, lamp: true, errand: null, opening: -1, carry: -1, inCellar: false },
      { id: GUARD_ID, post: pt(H.guard[0], H.guard[1]), still: true, lamp: true, errand: null, opening: -1, carry: -1, inCellar: false },
    ];
    this.open = SHUTTERS.map((s) => s.open);
    SHUTTERS.forEach((_, i) => this.setShutter(i, this.open[i]!));
    this.step = "start";
    this.rows.clear();
    this.needle = H.gauge.rest;
    this.climbFrom = -1;
    this.flights.clear();
    this.out.clear();
    this.met.clear();
    this.going = null;
    this.caught = -1;
    this.caughtTimes = 0;
    this.roofAt = this.bellAt = -1;
    this.ranksUp = false;
    this.end = null;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.mark("start");
    this.doors();
    this.say("", "Take the measuring glass from beside the door.");
    this.broadcast();
  }

  private playing() {
    return !!this.game && !this.end && this.caught < 0;
  }

  onTick() {
    const g = this.game;
    if (!g || this.end?.done) return;
    if (this.end) {
      g.tick++;
      if (g.tick - this.end.at >= secs(H.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.caught >= 0) {
      g.tick++;
      if (g.tick - this.caught >= secs(H.caught)) this.backToPlace();
      return this.broadcast();
    }
    this.drive();
    const before = { ...this.rook().pos };
    g.step();
    this.flight();
    this.stairs(before);
    this.doors();
    this.keeperStep();
    this.carried();
    this.answerGoing();
    this.glassStep();
    this.roofStep();
    this.seen();
    this.broadcast();
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView());
    if (!a) return;
    if (a.call) this.call();
    if (a.tap) this.tap(pt(a.tap.x, a.tap.y));
    else if (a.push !== undefined) this.push(a.push);
    else if (a.pull !== undefined) this.pull(a.pull);
    else if (a.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): HouseBotView {
    const g = this.game, k = this.keepers[0]!, me = this.rook().pos;
    return {
      tick: g.tick,
      rook: { ...me },
      step: this.step,
      gauge: this.step === "lesson" || this.step === "glass" ? this.needle : null,
      keeper: { ...this.player(KEEPER_ID).pos },
      keeperErrand: k.errand?.kind ?? null,
      lights: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, held: this.heldByRook(w.id), flying: this.flights.has(w.id), stored: this.stored(w.pos) })),
      shut: SHUTTERS.filter((_, i) => !this.open[i]).map((s) => s.id),
      caught: this.caught >= 0,
      caughtTimes: this.caughtTimes,
      roof: onRoof(me),
      end: !!this.end,
    };
  }

  // ------------------------------------------------------------------ the people and the board

  private rook() {
    return this.player(ROOK_ID);
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }
  private put(id: number, p: readonly [number, number] | Pt) {
    const q = this.player(id), x = "x" in p ? p.x : p[0], y = "x" in p ? p.y : p[1];
    q.pos = q.prev = pt(x, y);
    q.action = { kind: "idle" };
    // A walk planned from where he was is dropped, and so is one sent this tick.
    q.path = [];
    q.pathGoal = null;
    this.game.command(id, { action: { kind: "idle" } });
  }
  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }
  private mark(k: string) {
    this.times[k] ??= this.game.tick;
  }
  private say(who: string, text: string) {
    this.lines.push({ who, text });
  }

  /** A shutter open (light goes through it, he doesn't) or shut (wall). */
  private setShutter(i: number, open: boolean) {
    const b = this.game.board, s = SHUTTERS[i]!, k = at(b, { x: s.at[0], y: s.at[1] });
    this.open[i] = open;
    b.tiles[k] = open ? Tile.Floor : Tile.Wall;
    if (open) this.gaps.add(k);
    else this.gaps.delete(k);
    b.version++;
  }

  /** The hall's door and the stair's door: open while light is on them (Ladi's rule), shut (wall) in the dark. */
  private doors() {
    const b = this.game.board;
    for (const d of [H.door, H.stair]) {
      const p = pt(d[0], d[1]), k = at(b, p), lit = this.doorLit(p);
      const want = lit ? Tile.Floor : Tile.Wall;
      // Never shut on someone standing in it.
      if (!lit && this.game.players.some((q) => q.pos.x === p.x && q.pos.y === p.y)) continue;
      if (b.tiles[k] !== want) (b.tiles[k] = want), b.version++;
    }
  }

  // ------------------------------------------------------------------ light

  /** The hall is lit by the ranked, by day (and as hard as it can after the drill bell): its floor and the walls round it. */
  private hallLit(p: XY) {
    return p.x >= HALL.x0 - 1 && p.x <= HALL.x1 + 1 && p.y >= HALL.y0 - 1 && p.y <= HALL.y1 + 1;
  }

  /** A light on this tile, not counting the hall's: a light within its glow, a keeper's lit lamp, or an open shutter's beam. */
  private lightOn(p: XY) {
    if (this.live().some((w) => Math.hypot(w.pos.x - p.x, w.pos.y - p.y) <= H.glow)) return true;
    if (this.keepers.some((k) => k.lamp && !k.inCellar && Math.hypot(this.player(k.id).pos.x - p.x, this.player(k.id).pos.y - p.y) <= H.lamp)) return true;
    return SHUTTERS.some((s, i) => this.open[i] && this.inBeam(s, p));
  }

  private inBeam(s: Shutter, p: XY) {
    const [ax, ay] = s.axis;
    for (let d = -H.beam; d <= H.beam; d++) if (s.at[0] + ax * d === p.x && s.at[1] + ay * d === p.y) return true;
    return false;
  }

  private doorLit(p: XY) {
    return (inHouse(p) && this.hallLit(p)) || this.lightOn(p);
  }

  /** A shutter's lever: lit while it is open (the light pours through it), else only by a light by it (Ladi's rule). */
  private leverLit(i: number) {
    const s = SHUTTERS[i]!;
    return this.open[i]! || this.lightOn({ x: s.at[0], y: s.at[1] });
  }

  private stored(p: XY) {
    return H.store.some(([x, y]) => x === p.x && y === p.y);
  }
  private heldByRook(id: number) {
    const a = this.rook().action;
    return a.kind === "staff" && a.wisp === id;
  }
  private carriedBy(id: number) {
    return this.keepers.find((k) => k.carry === id);
  }
  /** A loose lit light: lying out, not in the store, not in his staff, not flying, not in a keeper's hand. */
  private loose(id: number) {
    const w = this.game.wisps[id]!;
    return !this.game.away.has(id) && !this.stored(w.pos) && !this.heldByRook(id) && !this.flights.has(id) && !this.carriedBy(id);
  }

  // ------------------------------------------------------------------ the staff

  /** A pull, the runs' pull (the light can be carried by pulling it along); never one a keeper has or one in flight. */
  private pull(id: number) {
    if (!this.playing()) return;
    if (this.flights.has(id) || this.carriedBy(id) || this.game.away.has(id)) return;
    const me = this.rook();
    this.going = null;
    this.game.command(ROOK_ID, { action: { kind: "staff", wisp: id }, ...(me.mode !== "pull" ? { toggleMode: true } : {}) });
  }

  /**
   * A push (rule 6): the light leaves the staff and keeps going in a straight line, the way from him to it (one of the eight),
   * through open shutters and over the well, until a wall, a shut shutter or the hatch stops it.
   */
  private push(id: number) {
    if (!this.playing()) return;
    const g = this.game, w = g.wisps[id], me = this.rook();
    if (!w || g.away.has(id) || this.flights.has(id) || this.carriedBy(id)) return;
    if (cheb(me.pos, w.pos) > H.pushReach || !g.board.canSee(me.pos, w.pos)) return;
    const a = Math.atan2(w.pos.y - me.pos.y, w.pos.x - me.pos.x), k = Math.round(a / (Math.PI / 4));
    const dir = pt(Math.round(Math.cos((k * Math.PI) / 4)), Math.round(Math.sin((k * Math.PI) / 4)));
    if (!dir.x && !dir.y) return;
    if (this.heldByRook(id)) g.command(ROOK_ID, { action: { kind: "idle" } });
    me.action = { kind: "idle" };
    w.target = null;
    w.holder = null;
    this.going = null;
    this.flights.set(id, dir);
  }

  private flight() {
    const g = this.game, b = g.board;
    for (const [id, d] of [...this.flights]) {
      const w = g.wisps[id]!;
      w.prev = { ...w.pos };
      w.target = null;
      w.holder = null;
      for (let n = 0; n < H.flight; n++) {
        const next = pt(w.pos.x + d.x, w.pos.y + d.y);
        // Through the outer wall's open shutter: out over the city, gone.
        if (next.x < 0 || next.y < 0 || next.x >= b.width || next.y >= HOUSE_ROWS) {
          this.flights.delete(id);
          this.out.add(id);
          g.away.set(id, 1e9);
          this.say("", "The light sails out over the city.");
          break;
        }
        if (!b.canStep(w.pos, d.x, d.y, Mover.Wisp)) {
          this.flights.delete(id);
          break;
        }
        w.pos = next;
      }
    }
  }

  // ------------------------------------------------------------------ the stair and the roof

  private stairs(before: Pt) {
    const me = this.rook();
    if (me.pos.x === H.stair[0] && me.pos.y === H.stair[1]) {
      this.put(ROOK_ID, H.roofLanding);
      if (this.roofAt < 0) (this.roofAt = this.game.tick), this.mark("roof"), (this.step = this.step === "bell" ? "bell" : "roof");
      return;
    }
    if (me.pos.x === H.roofDown[0] && me.pos.y === H.roofDown[1] && !(before.x === me.pos.x && before.y === me.pos.y)) this.put(ROOK_ID, H.stairFoot);
  }

  private roofStep() {
    const g = this.game;
    if (this.roofAt < 0) return;
    if (this.bellAt < 0 && g.tick - this.roofAt >= secs(H.bell)) this.drill();
    if (this.bellAt >= 0 && !this.ranksUp && g.tick - this.bellAt >= secs(H.ranksUp)) {
      // The three top ranks who serve the roof come up (Ladi). They believe the house protects the streets; nobody mentions the lift.
      this.ranksUp = true;
      TOP_RANKS.forEach(([x, y], i) => {
        const p = g.players.find((q) => q.pos.x === x && q.pos.y === y);
        if (p) this.put(p.id, RANKS_ON_ROOF[i]!);
      });
      this.say("", "(The three top ranks come up to the lens. Their lines are the story thread's, and none is written yet.)");
    }
    // Back in his place after the drill: the day is over.
    if (this.bellAt >= 0 && !onRoof(this.rook().pos) && cheb(this.rook().pos, pt(H.place[0], H.place[1])) === 0) (this.end = { at: g.tick }), (this.step = "end"), this.mark("end");
  }

  /** The drill bell, once: every shutter opens, the keepers put out their lamps and go down to the cellar, the hall shines its hardest. */
  private drill() {
    this.bellAt = this.game.tick;
    this.step = "bell";
    this.mark("bell");
    SHUTTERS.forEach((_, i) => this.setShutter(i, true));
    for (const k of this.keepers) {
      k.lamp = false;
      k.opening = -1;
      if (k.carry >= 0) this.toStore(k.carry), (k.carry = -1);
      k.errand = { kind: "cellar" };
    }
    this.needle = H.gauge.peak;
    this.say("", "The drill bell rings, once, through the whole house.");
  }

  // ------------------------------------------------------------------ the keepers

  /** A keeper's way round the ring: open ground in the house, never the hall, its door, the hatch or the stair. */
  private keeperPath(from: Pt, to: Pt, cellar = false): Pt[] {
    const b = this.game.board, W = b.width, N = W * HOUSE_ROWS;
    const ok = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= W || y >= HOUSE_ROWS) return false;
      const p = pt(x, y);
      if (inHall(p) || (x === H.hatch[0] && y === H.hatch[1]) || (x === H.door[0] && y === H.door[1]) || (x === H.stair[0] && y === H.stair[1])) return false;
      return b.passable(p, Mover.Walker) && (cellar || !(x === H.cellar[0] && y === H.cellar[1]) || (to.x === x && to.y === y));
    };
    const prev = new Int32Array(N).fill(-1), s = from.y * W + from.x, goal = to.y * W + to.x;
    const q = [s];
    prev[s] = s;
    for (let i = 0; i < q.length; i++) {
      const c = q[i]!;
      if (c === goal) break;
      const cx = c % W, cy = (c - cx) / W;
      for (const d of DIRS) {
        const nx = cx + d.x, ny = cy + d.y, n = ny * W + nx;
        if (!ok(nx, ny) || prev[n]! >= 0) continue;
        if (d.x && d.y && (!ok(cx + d.x, cy) || !ok(cx, cy + d.y))) continue;
        prev[n] = c;
        q.push(n);
      }
    }
    if (prev[goal]! < 0) return [];
    const out: Pt[] = [];
    for (let c = goal; c !== s; c = prev[c]!) out.push(pt(c % W, (c - (c % W)) / W));
    return out.reverse();
  }

  private moveToward(k: Keeper, to: Pt) {
    const p = this.player(k.id);
    if (p.pos.x === to.x && p.pos.y === to.y) return true;
    const path = this.keeperPath(p.pos, to, k.errand?.kind === "cellar");
    if (!path.length) return false;
    p.prev = { ...p.pos };
    p.pos = path[0]!;
    return p.pos.x === to.x && p.pos.y === to.y;
  }

  /** The ring's side of a shutter, where a keeper stands to open it. */
  private ringSide(i: number): Pt {
    const s = SHUTTERS[i]!, [ax, ay] = s.axis;
    const a = pt(s.at[0] + ax, s.at[1] + ay), b = pt(s.at[0] - ax, s.at[1] - ay);
    const ringy = (p: Pt) => this.game.board.inside(p) && p.y < HOUSE_ROWS && !inHall(p) && this.game.board.passable(p, Mover.Walker);
    return ringy(a) ? a : b;
  }

  /** Rule 4: a shutter shut rings its bell, and the house's keeper comes by the ring to open it again (if he can get to it). */
  private bell(i: number) {
    const k = this.keepers[0]!, p = this.player(k.id);
    if (!k.lamp || k.inCellar) return;
    if (!this.keeperPath(p.pos, this.ringSide(i)).length && !(p.pos.x === this.ringSide(i).x && p.pos.y === this.ringSide(i).y)) return;
    this.mark(`bell-${SHUTTERS[i]!.id}`);
    this.bells.push(i);
  }
  private bells: number[] = [];

  private keeperStep() {
    const g = this.game;
    for (const k of this.keepers) {
      const p = this.player(k.id);
      p.action = { kind: "idle" };
      if (k.inCellar) continue;
      const e = k.errand;
      if (e?.kind === "cellar") {
        if (this.moveToward(k, pt(H.cellar[0], H.cellar[1]))) k.inCellar = true;
        continue;
      }
      if (k.still) continue;
      // Rule 5 (a light he has picked up goes with him); rule 4's bells first, then a loose light he can see, else his post.
      if (!e) {
        const s = this.bells.shift();
        if (s !== undefined) k.errand = { kind: "bell", s, at: g.tick };
        else {
          const w = this.live().find((w) => this.loose(w.id) && !inHall(w.pos) && inHouse(w.pos) && Math.hypot(w.pos.x - p.pos.x, w.pos.y - p.pos.y) <= H.fetch && g.board.canSee(p.pos, w.pos));
          if (w) k.errand = { kind: "fetch", w: w.id };
        }
      }
      const f = k.errand;
      if (!f) {
        this.moveToward(k, k.post);
        continue;
      }
      if (f.kind === "bell") {
        if (this.open[f.s]) {
          k.errand = null;
          continue;
        }
        if (k.opening >= 0) {
          if (g.tick - k.opening >= secs(H.reopen)) (k.opening = -1), this.setShutter(f.s, true), (k.errand = null), this.mark(`reopened-${SHUTTERS[f.s]!.id}`);
          continue;
        }
        if (this.moveToward(k, this.ringSide(f.s))) k.opening = g.tick;
        continue;
      }
      if (f.kind === "fetch") {
        const w = g.wisps[f.w]!;
        if (!this.loose(f.w)) {
          k.errand = null;
          continue;
        }
        if (cheb(p.pos, w.pos) <= 1 || this.moveToward(k, w.pos)) {
          k.carry = f.w;
          k.errand = { kind: "store", w: f.w };
          this.mark("fetched");
        }
        continue;
      }
      if (f.kind === "store") {
        const to = pt(H.store[2]![0], H.store[2]![1]);
        if (cheb(p.pos, to) <= 1 || this.moveToward(k, to)) {
          this.toStore(f.w);
          k.carry = -1;
          k.errand = null;
        }
      }
    }
  }

  /** A light a keeper carries goes with him (drawn at his side). */
  private carried() {
    for (const k of this.keepers) {
      if (k.carry < 0) continue;
      const w = this.game.wisps[k.carry]!, p = this.player(k.id);
      w.prev = { ...w.pos };
      w.pos = { ...p.pos };
      w.target = null;
      w.holder = null;
    }
  }

  /** Into the store, on the tile with fewest lights. */
  private toStore(id: number) {
    const g = this.game, w = g.wisps[id]!;
    const n = (x: number, y: number) => this.live().filter((q) => q.id !== id && q.pos.x === x && q.pos.y === y).length;
    const [x, y] = [...H.store].sort((a, b) => n(a[0], a[1]) - n(b[0], b[1]))[0]!;
    w.prev = { ...w.pos };
    w.pos = pt(x, y);
    w.target = null;
    w.holder = null;
    this.flights.delete(id);
  }

  /** Rule 3: a keeper sees him only where his own lamp falls; out of the hall, seen is caught. */
  private seen() {
    const me = this.rook().pos, g = this.game;
    if (inHall(me) || !inHouse(me) || this.end) return;
    for (const k of this.keepers) {
      if (!k.lamp || k.inCellar) continue;
      const p = this.player(k.id).pos;
      if (Math.hypot(p.x - me.x, p.y - me.y) <= H.lamp && g.board.canSee(p, me)) {
        this.caught = g.tick;
        this.caughtTimes++;
        this.mark("caught");
        this.rook().action = { kind: "idle" };
        this.going = null;
        this.say("", "Caught. Back to your place.");
        return;
      }
    }
  }

  /** Caught: back in his place; every loose light goes back to the store; the house's keeper back at his post. Nothing else is lost. */
  private backToPlace() {
    const g = this.game;
    this.caught = -1;
    this.put(ROOK_ID, H.place);
    for (const w of this.live()) if (!this.stored(w.pos)) this.toStore(w.id);
    this.flights.clear();
    for (const k of this.keepers) {
      if (k.carry >= 0) (k.carry = -1);
      if (!k.still && k.errand?.kind !== "bell") (k.errand = null), this.put(k.id, k.post);
    }
    void g;
  }

  // ------------------------------------------------------------------ taps

  /** The things he can tap, where they are now. */
  private things(): Thing[] {
    const P = (id: number) => this.player(id).pos;
    const out: Thing[] = [
      ...SHUTTERS.map((s) => ({ id: `shutter:${s.id}`, at: pt(s.at[0], s.at[1]) })),
      { id: "stair", at: pt(H.stair[0], H.stair[1]) },
      { id: "glass", at: pt(H.glass[0], H.glass[1]) },
      { id: "pegs", at: pt(H.pegs[0], H.pegs[1]) },
      { id: "bell", at: pt(H.bellRope[0], H.bellRope[1]) },
      { id: "lens", at: pt(H.lens[0], H.lens[1] + 1) },
      { id: "lever", at: pt(H.lever[0], H.lever[1]) },
      { id: "lift", at: pt(H.liftDoor[0], H.liftDoor[1]), far: 16 },
      { id: "child", at: P(CHILD_ID) },
      { id: "man", at: P(MAN_ID) },
      { id: "newest", at: P(NEWEST_ID) },
    ];
    return out;
  }

  /** A tap on a tile: a thing there is gone up to and answered; else he goes there (or as near as he can stand). */
  tap(to: Pt) {
    if (!this.playing()) return;
    const g = this.game, me = this.rook();
    this.going = null;
    const thing = this.things().find((t) => t.at.x === to.x && t.at.y === to.y);
    if (thing) {
      if (this.reach(thing)) return g.command(ROOK_ID, { action: { kind: "idle" } }), this.answer(thing);
      const beside = this.beside(thing.at);
      if (!beside) return;
      this.going = thing;
      return void g.command(ROOK_ID, { action: { kind: "walk", to: beside } });
    }
    if (!g.board.passable(to, Mover.Walker)) return;
    g.command(ROOK_ID, { action: { kind: "walk", to } });
    void me;
  }

  private reach(t: Thing) {
    const me = this.rook().pos;
    if (t.far) return Math.hypot(me.x - t.at.x, me.y - t.at.y) <= t.far && this.game.board.canSee(me, t.at);
    return cheb(me, t.at) <= 1;
  }

  /** The open tile beside `p` with the shortest way to it from where he is. */
  private beside(p: Pt): Pt | null {
    const g = this.game, me = this.rook().pos;
    let best: Pt | null = null, len = 1e9;
    for (const d of DIRS) {
      const q = pt(p.x + d.x, p.y + d.y);
      if (!g.board.inside(q) || !g.board.passable(q, Mover.Walker)) continue;
      const n = q.x === me.x && q.y === me.y ? 0 : g.board.walkPath(me, q).length || 1e9;
      if (n < len) (len = n), (best = q);
    }
    return len < 1e9 ? best : null;
  }

  private answerGoing() {
    const t = this.going;
    if (!t || !this.playing()) return;
    // A person may have moved: follow them.
    const now = this.things().find((q) => q.id === t.id) ?? t;
    if (this.reach(now)) return (this.going = null), this.game.command(ROOK_ID, { action: { kind: "idle" } }), this.answer(now);
    if (this.rook().action.kind !== "walk") this.going = null;
  }

  private answer(t: Thing) {
    const [kind, id] = t.id.split(":");
    if (kind === "shutter") {
      const i = SHUTTERS.findIndex((s) => s.id === id);
      if (!this.leverLit(i)) return this.say("", "It's too dark here to work the shutter's lever.");
      const was = this.open[i]!;
      this.setShutter(i, !was);
      this.mark(`${was ? "shut" : "opened"}-${id}`);
      if (was) this.bell(i), this.say("", "The shutter's little bell rings.");
      return;
    }
    // Lit, it is open, and he goes up; in the dark it won't open (Ladi's rule).
    if (kind === "stair") return this.doorLit(t.at) ? void this.game.command(ROOK_ID, { action: { kind: "walk", to: t.at } }) : this.say("", "The stair door won't open in the dark.");
    if (kind === "glass") {
      if (this.step !== "start") return;
      this.step = "glass";
      this.mark("glass");
      return this.say("", "The measuring glass. Take it down the rows, front to back.");
    }
    if (kind === "pegs") return this.say("", "The hoods hang on the pegs, and your lantern, shut, with the shard in it. Not by day.");
    if (kind === "bell") return this.say("", "The great bell's rope.");
    if (kind === "lens") return this.say("", "The lens in its frame. Below it, the city, the house's glow on every street, and far across it the lift, the brightest light in view.");
    if (kind === "lever") return this.say("", "The lever that shuts the lens. By day it won't move.");
    if (kind === "lift") return (this.mark("lift"), this.say("", "Across the well: the guard's lamp, and a barred door. Through the bars, a long covered passage with the lift's light at its far end."));
    // The three he meets here (L who they are). Their lines are the story thread's: none is written yet.
    this.met.add(kind!);
    const who = kind === "child" ? "The child at the head" : kind === "man" ? "A grown man by the door" : "The newest, hooded";
    this.say(who, "(A line here: the story thread's, not written yet.)");
  }

  // ------------------------------------------------------------------ the glass (step 1)

  /** He calls it when the needle sits between the marks. */
  call() {
    if (this.step !== "lesson" || !this.playing() || this.climbFrom > this.game.tick) return;
    // Judged on what he saw: the needle now or a beat ago (his tap takes a moment to arrive).
    if (this.seenNeedle.some((n) => n >= H.gauge.low && n <= H.gauge.top)) {
      this.step = "carry";
      this.mark("called");
      this.lessonLights();
      this.say("The child at the head", "(The lesson is called. The line is the story thread's.)");
      this.say("", "Carry the lesson's lights to the store, by the door and round the south ring.");
      return;
    }
    this.mark("miscalled");
    this.needle = H.gauge.rest;
    this.seenNeedle = [];
    this.climbFrom = this.game.tick + secs(H.gauge.again);
    this.say("The child at the head", "(Not yet: again. The line is the story thread's.)");
  }

  private glassStep() {
    const g = this.game, me = this.rook().pos;
    if (this.step === "glass") {
      if (inHall(me)) for (const y of H.rows) if (Math.abs(me.y - y) <= 0) this.rows.add(y);
      if (this.rows.size === H.rows.length) {
        this.step = "lesson";
        this.mark("lesson");
        this.climbFrom = g.tick + secs(1);
        this.say("The child at the head", "(A lesson is called, and every one of them shines harder. The line is the story thread's.)");
        this.say("", "Call it when the needle sits between the marks.");
      }
    }
    if (this.step === "lesson") this.seenNeedle = [this.needle, ...this.seenNeedle].slice(0, 3);
    if (this.step === "lesson" && g.tick >= this.climbFrom) {
      this.needle = Math.min(H.gauge.peak, this.needle + (H.gauge.climb * TICK_MS) / 1000);
      // Too far: the child calls it again.
      if (this.needle >= H.gauge.peak) (this.needle = H.gauge.rest), (this.climbFrom = g.tick + secs(H.gauge.again)), this.mark("overshot"), this.say("The child at the head", "(Too far: again. The line is the story thread's.)");
    }
    if (this.step === "carry") {
      const left = this.live().filter((w) => !this.stored(w.pos)).length;
      if (!left && !this.times.stored) this.mark("stored"), this.say("", "The lesson's lights are all in the store.");
    }
  }

  private lessonLights() {
    const g = this.game;
    g.wisps.forEach((w, i) => {
      const [x, y] = H.lesson[i]!;
      g.away.delete(w.id);
      w.pos = w.prev = pt(x, y);
      w.target = null;
      w.holder = null;
    });
  }

  // ------------------------------------------------------------------ the view

  private pools(): { x: number; y: number; r: number }[] {
    const g = this.game, out: { x: number; y: number; r: number }[] = [];
    // The hall, lit by the ranked (harder after the drill).
    const r = this.bellAt >= 0 ? 2.4 : 2.05;
    for (let y = HALL.y0 + 0.5; y <= HALL.y1; y += 2.5) for (let x = HALL.x0 + 0.5; x <= HALL.x1; x += 2.5) out.push({ x, y, r });
    // The roof, open to the day.
    for (let y = HOUSE_ROWS + 3; y <= HOUSE_ROWS + 7; y += 2.5) for (let x = 12; x <= 22; x += 2.5) out.push({ x, y, r: 2.2 });
    for (const k of this.keepers) if (k.lamp && !k.inCellar) out.push({ ...this.player(k.id).pos, r: H.lamp + 0.4 });
    for (const w of this.live()) out.push({ x: w.pos.x, y: w.pos.y, r: H.glow });
    SHUTTERS.forEach((s, i) => this.open[i] && out.push({ x: s.at[0], y: s.at[1], r: 1.2 }));
    void g;
    return out;
  }

  private houseView(): HouseView {
    const g = this.game, b = g.board;
    return {
      step: this.step,
      untagged: g.players.filter((p) => p.id >= RANKED0).map((p) => p.id),
      ...(this.step === "glass" || this.step === "lesson" ? { gauge: { needle: Math.round(this.needle * 100) / 100, low: H.gauge.low, top: H.gauge.top, ...(this.step === "lesson" ? { call: true as const } : {}) } } : {}),
      shutters: SHUTTERS.map((s, i) => ({ x: s.at[0], y: s.at[1], open: this.open[i]!, axis: s.axis[0] ? ("x" as const) : ("y" as const) })),
      doors: [H.door, H.stair].map(([x, y]) => ({ x, y, open: b.tiles[y * b.width + x] !== Tile.Wall })),
      lamps: this.keepers.filter((k) => k.lamp && !k.inCellar).map((k) => ({ ...this.player(k.id).pos })),
      stored: this.live().filter((w) => this.stored(w.pos)).length,
      out: this.out.size,
      met: [...this.met],
      ...(this.caught >= 0 ? { caught: true as const } : {}),
      ...(this.bellAt >= 0 ? { bell: this.bellAt } : {}),
      ...(this.end ? { end: { at: this.end.at, ...(this.end.done ? { done: true as const } : {}) } } : {}),
    };
  }

  storyView(): StoryView {
    const gone = this.keepers.filter((k) => k.inCellar).map((k) => k.id);
    // The dark between the pools is drawn as the open walk's is (the view's run 1 dark), with nothing of run 1's own on it.
    const run1 = { banks: 0, of: 1, lit: 0, warmth: -1, of3: 1, dark: false, shades: [], near: 99, tries: 0 };
    return { run: H.title, movement: 0, title: H.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1, dusk: { pools: this.pools(), sky: 0.5, gone }, house: this.houseView() };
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
      players: g.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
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

  /** The debug menu: start again; straight to the roof's foot with a light by the stair door; straight to the drill. */
  debug(cmd: string) {
    if (cmd === "restart") return this.start();
    if (cmd === "free" && (this.step === "start" || this.step === "glass" || this.step === "lesson")) (this.step = "carry"), this.lessonLights(), this.mark("called");
    if (cmd === "stair") {
      if (this.step === "start" || this.step === "glass" || this.step === "lesson") (this.step = "carry"), this.lessonLights();
      const w = this.live()[0];
      if (w) (w.pos = w.prev = pt(H.stairFoot[0] + 1, H.stairFoot[1])), this.flights.delete(w.id);
      this.put(ROOK_ID, H.stairFoot);
    }
    if (cmd === "drill" && this.bellAt < 0) this.drill();
    this.doors();
    this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, step: this.step, needle: this.needle, open: [...this.open], keepers: this.keepers.map((k) => ({ ...k, pos: { ...this.player(k.id).pos } })), flights: new Map(this.flights), out: new Set(this.out), caught: this.caught, caughtTimes: this.caughtTimes, roofAt: this.roofAt, bellAt: this.bellAt, ranksUp: this.ranksUp, end: this.end, met: [...this.met], times: { ...this.times }, lines: this.lines };
  }
}
