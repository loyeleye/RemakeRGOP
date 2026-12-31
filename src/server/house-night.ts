// Arc 1 Part 3, slice 2: the night's first fight, in the ranking house (engine/house.ts has the plan, HOUSE's places and NIGHT's
// dials). A rough on the day's board, with stand-in looks and no final lines, for Ladi to play the feel.
//
// The gameplay thread's brief (gameplay/part3/house-night-build-brief.md, 30 Dec, and its changes of 31 Dec): every shutter is
// open, the keepers are in the cellar, the ranked stand in their rows and shine, and the lesson's ten lights lie asleep in the
// hall, five along each side. Two offspring come in at the hall's south end and can't leave the hall. They go for his open lantern
// first, then the nearest lit loose light, then the brightest person. He wakes lights where they lie with his lantern, baits with
// it, and climbs to the lens while the marks over the outer lamps fill. Shutting the lens is the checkpoint. The three at the
// roof's edge draw the two up and away; back in the hall he wakes the lights he left asleep, and while the two eat them he takes up
// to eight people out to the cellar. The main unit takes the rest to the lift, scripted.
//
// Ladi's rules: a door or a lever only works when light is on it; no offspring takes his light or catches him without a warning
// (the turn and the held gaze, as built). The rest is the brief's draft or the build's, and every number is a dial.

import { Board, DIRS, Mover, Tile, cheb, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { HALL, HOUSE, HOUSE_ROWS, NIGHT, RANKS_ON_ROOF, SHUTTERS, TOP_RANKS, byBrightness, inHall, inHouse, onRoof, rankedPlaces, type Shutter } from "../engine/house.js";
import { MEAL, mealLeft } from "../engine/meal.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const H = HOUSE, N = NIGHT, O = NIGHT.offspring;
const ROOK_ID = 1, GUARD_ID = 2, CHILD_ID = 3, MAN_ID = 4, NEWEST_ID = 5, RANKED0 = 6;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
const at = (b: Board, p: { x: number; y: number }) => p.y * b.width + p.x;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type XY = { x: number; y: number };
/** The fight's five parts, as the brief names them. */
export type NightPart = "A" | "B" | "C" | "D" | "E" | "end";
/** Why a try was lost: an offspring reached one of the ranked, one had him (its held gaze), or a mark filled (a third came). */
export type NightLoss = "reached" | "caught" | "mark";

interface Offspring {
  slot: number;
  x: number;
  y: number;
  face: number;
  /** In the hall (`in`), not yet come (`out`), drawn up and away by the three on the roof (`away`, D), or come over the roof
   *  into the south ring after a long flash at the cellar (`ring`, E). */
  where: "out" | "in" | "away" | "ring";
  state: "idle" | "person" | "food" | "eat" | "hunt";
  /** The person it is going for (a player id), or the light it is going for or eating (a wisp id); -1 none. */
  target: number;
  eye: number;
  meals: number;
  /** While eating, the tick it will have eaten the light. */
  until: number;
  /** Back from the roof: this much faster. It goes up once (`up`), and is back at tick `back`. */
  plus: number;
  up: boolean;
  back: number;
}

/** What the stand-in sees. */
export interface NightBotView {
  tick: number;
  rook: XY;
  part: NightPart;
  lantern: boolean;
  /** The lights asleep in the hall, where they lie. */
  asleep: { id: number; x: number; y: number }[];
  /** Lights lit and loose in the hall (laid), with their ids, and the one in his staff. */
  laid: { id: number; x: number; y: number; eaten: boolean }[];
  held: number | null;
  offspring: { slot: number; x: number; y: number; where: Offspring["where"]; state: Offspring["state"]; target: number; eye: number }[];
  /** The people the two would go for, brightest first (where they stand). */
  people: { id: number; x: number; y: number }[];
  marks: number;
  lensShut: boolean;
  lever: number;
  cellarOpen: boolean;
  following: number;
  through: number;
  losses: NightLoss[];
  lost: boolean;
  end: boolean;
}

export type NightAct = { to?: XY; tap?: XY; pull?: number; push?: number; lantern?: boolean } | null;

export class HouseNightRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private seedN = 1;
  private open: boolean[] = SHUTTERS.map(() => true);
  private gaps = new Set<number>();
  private flights = new Map<number, Pt>();
  private going: { id: string; at: Pt } | null = null;
  /** His lantern, open or shut; the lights still asleep in the hall; and how long each woken light still holds the one that eats it. */
  private lantern = false;
  private asleep = new Set<number>();
  private eatSecs = new Map<number, number>();
  /** The tick his lantern opened by the cellar door (-1: not), and the tick one came over the roof. */
  private flashFrom = -1;
  private overAt = -1;
  private off: Offspring[] = [];
  /** The marks (s filled toward the first), the lens, the lever held from (tick, -1 not), and the checkpoint. */
  private marks = 0;
  private lensShut = false;
  private leverFrom = -1;
  private check: Snapshot | null = null;
  private awayUntil = -1;
  /** When the lens shut on this try (the lever, or the restore at it): the stair's cap counts from here. */
  private leverAt = -1;
  /** E: his followers in their order, the main unit's, who is through (the cellar, the lift), the cellar door, his trail. */
  private followers: number[] = [];
  private mainUnit: number[] = [];
  private through = new Set<number>();
  private cellarOpen = false;
  private cellarLit = -1;
  private trail: Pt[] = [];
  private eAt = -1;
  private lost: { at: number; why: NightLoss } | null = null;
  readonly losses: NightLoss[] = [];
  private end: { at: number; done?: true } | null = null;
  private leftHall = false;
  /** Each part's first tick, and the losses by part, for the stand-in's times. */
  readonly times: Partial<Record<string, number>> = {};
  readonly lossAt: { part: NightPart; why: NightLoss; tick: number }[] = [];
  bot: ((v: NightBotView) => NightAct) | null = null;
  readonly run = "housen";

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
    // His lantern: the page's shard button (Space, H), sent as the runs' show/hide.
    if (msg.t === "fight") {
      if (msg.shard) this.setLantern(!this.lantern);
      return;
    }
    if (msg.t !== "act") return;
    const g = this.game;
    if (msg.toggleMode) g.command(ROOK_ID, { toggleMode: true });
    const action = cleanAction(msg.action, g);
    if (!action) return;
    const mode = msg.toggleMode ? (this.rook().mode === "pull" ? "push" : "pull") : this.rook().mode;
    if (action.kind === "staff") return void (mode === "push" ? this.push(action.wisp) : this.pull(action.wisp));
    if (action.kind === "walk") return this.tap(action.to);
    g.command(ROOK_ID, { action });
  }

  start() {
    this.seedN = this.seed() || 1;
    const shrine = shrineById(H.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    board.shade = new Uint8Array(board.width * board.height);
    board.shade[at(board, { x: H.hatch[0], y: H.hatch[1] })] = 1;
    board.torches = this.gaps = new Set();
    const ranked = rankedPlaces().filter(([x, y]) => !(x === H.newest[0] && y === H.newest[1]));
    const roster = [
      { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
      { id: GUARD_ID, guild: 0 as Guild, name: "The lift's guard" },
      { id: CHILD_ID, guild: 0 as Guild, name: "The child at the head" },
      { id: MAN_ID, guild: 0 as Guild, name: "A grown man by the door" },
      { id: NEWEST_ID, guild: 0 as Guild, name: "The newest, hooded" },
      ...ranked.map((_, i) => ({ id: RANKED0 + i, guild: 0 as Guild, name: "One of the ranked" })),
    ];
    this.game = new Game({ ...shrine, board }, roster, this.seedN, [N.beds.length, 0], { roundTicks: 1e9 });
    // No bank here: the board's middle is moved off open ground, where it would hold a light still (engine/board.ts).
    buryBank(this.game.board);
    const g = this.game;
    g.pullReach = H.pullReach;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    g.wisps.forEach((w) => g.noBank.add(w.id));
    this.put(ROOK_ID, H.place);
    this.put(GUARD_ID, H.guard);
    // The child at the head holds the bell rope; the three top ranks serve the roof, at the lens.
    this.put(CHILD_ID, H.bellRope);
    this.put(MAN_ID, H.man);
    this.put(NEWEST_ID, H.newest);
    ranked.forEach(([x, y], i) => {
      const top = TOP_RANKS.findIndex(([tx, ty]) => tx === x && ty === y);
      this.put(RANKED0 + i, top >= 0 ? RANKS_ON_ROOF[top]! : [x, y]);
    });
    // Every shutter open, inner and outer.
    this.open = SHUTTERS.map(() => true);
    SHUTTERS.forEach((_, i) => this.setShutter(i, true));
    // The cellar is barred from inside.
    this.setCellar(false);
    this.flights.clear();
    this.going = null;
    this.lantern = false;
    this.eatSecs.clear();
    this.asleep = new Set();
    g.wisps.forEach((w) => this.toBed(w.id));
    this.flashFrom = this.overAt = -1;
    this.off = O.enter.map(([x, y], slot) => ({ slot, x, y, face: -Math.PI / 2, where: "out" as const, state: "idle" as const, target: -1, eye: -1, meals: 0, until: -1, plus: 0, up: false, back: -1 }));
    this.marks = 0;
    this.lensShut = false;
    this.leverFrom = -1;
    this.check = null;
    this.awayUntil = -1;
    this.followers = [];
    this.mainUnit = [];
    this.through.clear();
    this.cellarOpen = false;
    this.cellarLit = -1;
    this.trail = [];
    this.eAt = -1;
    this.lost = null;
    this.end = null;
    this.leftHall = false;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.doors();
    this.mark("A");
    this.say("", "(The child at the head rings the bell over two gaps in the rows. The house does its drill. The lines are the story thread's.)");
    this.say("", "Two of them are coming into the hall. Hold the rows: the lesson's lights lie asleep along both sides, and your lantern wakes them. It draws the two as well.");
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
      if (g.tick - this.end.at >= secs(N.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.lost) {
      g.tick++;
      if (g.tick - this.lost.at >= secs(N.lost)) this.again();
      return this.broadcast();
    }
    this.drive();
    const before = { ...this.rook().pos };
    g.step();
    this.flight();
    this.wakeStep();
    this.stairs(before);
    this.doors();
    this.answerGoing();
    this.leverStep();
    this.marksStep();
    if (!this.lost) this.offStep(before);
    if (!this.lost) this.eStep();
    this.partStep();
    this.broadcast();
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView());
    if (!a) return;
    if (a.lantern !== undefined && a.lantern !== this.lantern) this.setLantern(a.lantern);
    if (a.tap) this.tap(pt(a.tap.x, a.tap.y));
    else if (a.push !== undefined) this.push(a.push);
    else if (a.pull !== undefined) this.pull(a.pull);
    else if (a.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): NightBotView {
    const g = this.game, me = this.rook().pos;
    const held = this.live().find((w) => this.heldByRook(w.id));
    return {
      tick: g.tick,
      rook: { ...me },
      part: this.part(),
      lantern: this.lantern,
      asleep: [...this.asleep].map((id) => ({ id, ...this.game.wisps[id]!.pos })),
      laid: this.laidLights().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, eaten: this.off.some((o) => o.state === "eat" && o.target === w.id) })),
      held: held ? held.id : null,
      offspring: this.off.map((o) => ({ slot: o.slot, x: o.x, y: o.y, where: o.where, state: o.state, target: o.target, eye: o.eye })),
      people: this.targets().map((id) => ({ id, ...this.player(id).pos })),
      marks: this.marks / N.marks.first,
      lensShut: this.lensShut,
      lever: this.leverFrom >= 0 ? Math.min(1, (g.tick - this.leverFrom) / secs(N.lever)) : 0,
      cellarOpen: this.cellarOpen,
      following: this.followers.filter((id) => !this.through.has(id)).length,
      through: this.followers.filter((id) => this.through.has(id)).length,
      losses: [...this.losses],
      lost: !!this.lost,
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

  private setShutter(i: number, open: boolean) {
    const b = this.game.board, s = SHUTTERS[i]!, k = at(b, { x: s.at[0], y: s.at[1] });
    this.open[i] = open;
    b.tiles[k] = open ? Tile.Floor : Tile.Wall;
    if (open) this.gaps.add(k);
    else this.gaps.delete(k);
    b.version++;
  }

  private setCellar(open: boolean) {
    const b = this.game.board, k = at(b, { x: H.cellar[0], y: H.cellar[1] });
    this.cellarOpen = open;
    b.tiles[k] = open ? Tile.Floor : Tile.Wall;
    b.version++;
  }

  /** The hall's door and the stair's door: open while light is on them (Ladi's rule), shut (wall) in the dark. */
  private doors() {
    const b = this.game.board;
    for (const d of [H.door, H.stair]) {
      const p = pt(d[0], d[1]), k = at(b, p), lit = this.doorLit(p);
      const want = lit ? Tile.Floor : Tile.Wall;
      if (!lit && this.game.players.some((q) => q.pos.x === p.x && q.pos.y === p.y)) continue;
      if (b.tiles[k] !== want) (b.tiles[k] = want), b.version++;
    }
  }

  // ------------------------------------------------------------------ light

  /** Lit by the ranked: the hall and the walls round it, while anyone still shines in it. */
  private hallLit(p: XY) {
    return p.x >= HALL.x0 - 1 && p.x <= HALL.x1 + 1 && p.y >= HALL.y0 - 1 && p.y <= HALL.y1 + 1 && this.shining().length > 0;
  }

  /** Light on a tile, not counting the hall's: a lit light, his open lantern, the guard's lamp, an open shutter's beam. */
  private lightOn(p: XY) {
    if (this.laidLights().some((w) => Math.hypot(w.pos.x - p.x, w.pos.y - p.y) <= H.glow)) return true;
    if (this.lantern && Math.hypot(this.rook().pos.x - p.x, this.rook().pos.y - p.y) <= N.lantern) return true;
    if (Math.hypot(this.player(GUARD_ID).pos.x - p.x, this.player(GUARD_ID).pos.y - p.y) <= H.lamp) return true;
    // The beams through the shutters go out with the lens.
    return !this.lensShut && SHUTTERS.some((s, i) => this.open[i] && this.inBeam(s, p));
  }

  private inBeam(s: Shutter, p: XY) {
    const [ax, ay] = s.axis;
    for (let d = -H.beam; d <= H.beam; d++) if (s.at[0] + ax * d === p.x && s.at[1] + ay * d === p.y) return true;
    return false;
  }

  private doorLit(p: XY) {
    return (inHouse(p) && this.hallLit(p)) || this.lightOn(p);
  }

  private stored(p: XY) {
    return H.store.some(([x, y]) => x === p.x && y === p.y);
  }
  private heldByRook(id: number) {
    const a = this.rook().action;
    return a.kind === "staff" && a.wisp === id;
  }
  /** A lit light: on the board and awake. */
  private laidLights() {
    return this.live().filter((w) => !this.asleep.has(w.id));
  }
  /** One the two can go for: lit, loose (not in his staff, not flying), in the hall. */
  private food(id: number) {
    const w = this.game.wisps[id]!;
    return !this.game.away.has(id) && !this.asleep.has(id) && !this.heldByRook(id) && !this.flights.has(id) && inHall(w.pos);
  }

  private setLantern(open: boolean) {
    if (!this.playing()) return;
    this.lantern = open;
    if (open) this.mark("lantern");
  }

  // ------------------------------------------------------------------ the lesson's lights, asleep

  /** Back where it was set out for the morning, asleep (each light has its own place, by its id). */
  private toBed(id: number) {
    const g = this.game, w = g.wisps[id]!, [x, y] = N.beds[id % N.beds.length]!;
    g.away.delete(id);
    w.pos = w.prev = pt(x, y);
    w.target = null;
    w.holder = null;
    this.asleep.add(id);
    this.eatSecs.set(id, O.eat);
  }

  /** His open lantern beside a sleeping light wakes it, where it lies (as he wakes any light). */
  private wakeStep() {
    if (!this.lantern || !this.playing()) return;
    const me = this.rook().pos;
    if (onRoof(me)) return;
    for (const id of [...this.asleep]) {
      const p = this.game.wisps[id]!.pos;
      if (Math.hypot(p.x - me.x, p.y - me.y) > N.wakeReach) continue;
      this.asleep.delete(id);
      this.mark("woke");
      if (this.lensShut) this.mark("wokeE");
    }
  }

  // ------------------------------------------------------------------ the staff (the day's)

  private pull(id: number) {
    if (!this.playing()) return;
    if (this.flights.has(id) || this.game.away.has(id) || this.asleep.has(id) || this.off.some((o) => o.state === "eat" && o.target === id)) return;
    const me = this.rook();
    this.going = null;
    this.game.command(ROOK_ID, { action: { kind: "staff", wisp: id }, ...(me.mode !== "pull" ? { toggleMode: true } : {}) });
  }

  private push(id: number) {
    if (!this.playing()) return;
    const g = this.game, w = g.wisps[id], me = this.rook();
    if (!w || g.away.has(id) || this.asleep.has(id) || this.flights.has(id) || this.off.some((o) => o.state === "eat" && o.target === id)) return;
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
        if (next.x < 0 || next.y < 0 || next.x >= b.width || next.y >= HOUSE_ROWS) {
          this.flights.delete(id);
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

  // ------------------------------------------------------------------ the stair, the roof, the lever

  private stairs(before: Pt) {
    const me = this.rook();
    if (me.pos.x === H.stair[0] && me.pos.y === H.stair[1]) return void this.put(ROOK_ID, H.roofLanding);
    if (me.pos.x === H.roofDown[0] && me.pos.y === H.roofDown[1] && !(before.x === me.pos.x && before.y === me.pos.y)) this.put(ROOK_ID, H.stairFoot);
  }

  /** The lever, held: he stands by it this long and the lens shuts. Lit by the lens while it is open (Ladi's rule). */
  private leverStep() {
    if (this.leverFrom < 0 || this.lensShut) return;
    const me = this.rook().pos;
    if (cheb(me, pt(H.lever[0], H.lever[1])) > 1 || this.rook().action.kind === "walk") return void (this.leverFrom = -1);
    if (this.game.tick - this.leverFrom < secs(N.lever)) return;
    this.lensShut = true;
    this.leverFrom = -1;
    this.leverAt = this.game.tick;
    this.mark("lens");
    this.say("", "The lens shuts. The beams from the shutters go out, and the marks stop. Below, the city: the house's glow gone, the lift bright, the low lights by the doors.");
    this.say("", "(One of the three says what it will cost the streets, and they step back. The line is the story thread's, not final.)");
    this.say("", "(The three walk to the roof's edge and shine.)");
    // The beams through the shutters go out with the lens: the shutters stay open, but nothing pours through them.
    this.check = this.snapshot();
  }

  // ------------------------------------------------------------------ the marks

  private marksStep() {
    if (this.lensShut || this.part() === "end") return;
    this.marks += ((this.lantern ? N.marks.open : 1) * TICK_MS) / 1000;
    if (this.marks >= N.marks.first) this.lose("mark");
  }

  // ------------------------------------------------------------------ the two

  /** Who shines in the hall now (not through to the cellar or the lift, not on the roof). */
  private shining() {
    return this.game.players.filter((p) => p.id !== ROOK_ID && p.id !== GUARD_ID && !this.through.has(p.id) && inHall(p.pos));
  }

  /** The people they would go for, brightest first: whoever still shines in the hall, the main unit's too until they are out. */
  private targets(): number[] {
    const order = byBrightness();
    const here = this.shining();
    const rank = (p: { pos: Pt }) => {
      const i = order.findIndex(([x, y]) => x === p.pos.x && y === p.pos.y);
      return i < 0 ? order.length + (p.pos.y === H.man[1] ? 1 : 0) : i;
    };
    return here.sort((a, b) => rank(a) - rank(b)).map((p) => p.id);
  }

  private clampIn(p: XY): XY {
    const m = O.margin;
    return { x: Math.max(HALL.x0 + m, Math.min(HALL.x1 - m, p.x)), y: Math.max(HALL.y0 + m, Math.min(HALL.y1 - m, p.y)) };
  }

  /** The one come over the roof keeps to the south ring's middle. */
  private clampRing(p: XY): XY {
    return { x: Math.max(2, Math.min(33, p.x)), y: Math.max(20.5, Math.min(21.5, p.y)) };
  }

  private walk(o: Offspring, to: XY, speed: number, stopAt: number) {
    const t = o.where === "ring" ? this.clampRing(to) : this.clampIn(to), dx = t.x - o.x, dy = t.y - o.y, d = Math.hypot(dx, dy);
    if (d <= stopAt + 0.01) return void (d > 0.01 && (o.face = Math.atan2(dy, dx)));
    o.face = Math.atan2(dy, dx);
    const k = Math.min(speed, d - stopAt);
    (o.x += (dx / d) * k), (o.y += (dy / d) * k);
  }

  /** When the two on the roof come down: N.awayAfter after he is back in the hall (E begun), and never later than
   *  N.awayCap after the lever, so the stair can't be waited out. */
  private stairBack() {
    const cap = this.leverAt + secs(N.awayCap);
    return this.eAt >= 0 ? Math.min(cap, this.eAt + secs(N.awayAfter)) : cap;
  }

  /** A pace, with the step each light eaten adds and the roof's, never past the limit (Ladi, 31 Dec: small step, limited). */
  private speed(o: Offspring, base: number) {
    return Math.min(Math.max(base, O.cap), base + o.meals * O.faster + o.plus);
  }

  private offStep(before: Pt) {
    const g = this.game, me = this.rook().pos;
    // They come in at the south end a beat after the start; back from the roof when D's time is up.
    for (const o of this.off) {
      if (o.where === "out" && g.tick >= (this.times.A ?? 0) + secs(O.enterAfter)) (o.where = "in"), this.mark("in");
      // Up there they wait for him: a beat after he steps back into the hall, or at the cap (D, 31 Dec).
      if (o.where === "away") o.back = Math.min(o.back, this.stairBack());
      if (o.where === "away" && g.tick >= o.back) {
        const [x, y] = O.enter[o.slot]!;
        Object.assign(o, { where: "in", x, y, state: "idle", target: -1, eye: -1, plus: o.plus + N.backFaster });
        this.mark("back");
        this.say("", "They are back in the hall, and faster.");
      }
    }
    // D: the lens shut, the three at the roof's edge are the brightest thing in the house for one with no loose light of its own
    // to eat: it leaves the hall upward (each once, as its last light is gone).
    if (this.lensShut && !this.lantern) {
      for (const o of this.off) {
        if (o.up || o.where !== "in" || o.state === "eat") continue;
        if (this.live().some((w) => this.food(w.id) && !this.off.some((q) => q !== o && q.state === "eat" && q.target === w.id))) continue;
        Object.assign(o, { where: "away", state: "idle", target: -1, eye: -1, up: true, back: this.stairBack() });
        this.awayUntil = Math.max(this.awayUntil, o.back);
        this.mark("away");
        this.say("", "One of them leaves the hall upward, toward the three on the roof.");
      }
    }
    const inside = this.off.filter((o) => o.where === "in");
    // His open lantern first (on the roof they don't see it: the build's, until the roof's fight is drawn).
    if (this.lantern && !onRoof(me)) {
      for (const o of inside) {
        if (o.state === "eat") this.leaveMeal(o);
        if (o.state !== "hunt") (o.state = "hunt"), (o.target = ROOK_ID), (o.eye = -1);
        const seen = this.look(o);
        if (seen === "caught") return this.lose("caught");
        if (seen === "free") this.walk(o, me, this.speed(o, O.hunt), O.size / 2 + 0.6);
      }
    } else {
      for (const o of inside) if (o.state === "hunt") (o.state = "idle"), (o.target = -1), (o.eye = -1);
      // Then the nearest lit loose light: each light to the nearest one free of a meal, one each.
      const free = inside.filter((o) => o.state !== "eat");
      const lights = this.live().filter((w) => this.food(w.id) && !inside.some((o) => o.state === "eat" && o.target === w.id));
      const claim = new Map<number, number>();
      for (const o of free) {
        let best = -1, bd = 1e9;
        for (const w of lights) {
          if ([...claim.values()].includes(w.id)) continue;
          const d = Math.hypot(w.pos.x - o.x, w.pos.y - o.y);
          if (d < bd) (bd = d), (best = w.id);
        }
        if (best >= 0) claim.set(o.slot, best);
      }
      const people = this.targets();
      let pi = 0;
      for (const o of inside) {
        if (o.state === "eat") {
          if (!this.food(o.target) && !this.heldByRook(o.target)) (o.state = "idle"), (o.target = -1);
          else if (g.tick >= o.until) {
            g.away.set(o.target, 1e9);
            this.eatSecs.delete(o.target);
            o.meals++;
            (o.state = "idle"), (o.target = -1);
            this.mark("eaten");
          }
          continue;
        }
        const w = claim.get(o.slot);
        if (w !== undefined) {
          const p = g.wisps[w]!.pos, t = this.clampIn(p);
          (o.state = "food"), (o.target = w);
          if (Math.hypot(p.x - o.x, p.y - o.y) <= O.size / 2 + O.reach || Math.hypot(t.x - o.x, t.y - o.y) < 0.05) {
            o.state = "eat";
            o.until = g.tick + secs(this.eatSecs.get(w) ?? O.eat);
            o.face = Math.atan2(p.y - o.y, p.x - o.x);
          } else this.walk(o, p, this.speed(o, O.food), 0);
          continue;
        }
        // Then the brightest person: the first goes for the head of the hall, the second for the next, and so on down the rows.
        const id = people[Math.min(pi++, people.length - 1)];
        if (id === undefined) {
          (o.state = "idle"), (o.target = -1);
          continue;
        }
        const p = this.player(id).pos;
        (o.state = "person"), (o.target = id);
        if (Math.hypot(p.x - o.x, p.y - o.y) <= O.size / 2 + O.reach) return this.lose("reached");
        this.walk(o, p, this.speed(o, O.pace), 0);
        // Clamped short of a person by the wall: there is still nothing between them.
        const t = this.clampIn(p);
        if (Math.hypot(t.x - o.x, t.y - o.y) < 0.05 && Math.hypot(p.x - o.x, p.y - o.y) <= O.size / 2 + O.reach + 0.5) return this.lose("reached");
      }
    }
    // The one come over the roof into the south ring (a long flash at the cellar): it hunts him while his lantern is open, the
    // turn and the gaze first; shut, it goes for the nearest of his people out there.
    for (const o of this.off.filter((q) => q.where === "ring")) {
      if (this.lantern) {
        if (o.state !== "hunt") (o.state = "hunt"), (o.target = ROOK_ID), (o.eye = -1);
        const seen = this.look(o);
        if (seen === "caught") return this.lose("caught");
        if (seen === "free") this.walk(o, me, this.speed(o, O.hunt), O.size / 2 + 0.6);
        continue;
      }
      const out = this.followers.filter((id) => !this.through.has(id) && !inHall(this.player(id).pos)).map((id) => ({ id, p: this.player(id).pos })).sort((a, b) => Math.hypot(a.p.x - o.x, a.p.y - o.y) - Math.hypot(b.p.x - o.x, b.p.y - o.y))[0];
      if (!out) {
        (o.state = "idle"), (o.target = -1), (o.eye = -1);
        continue;
      }
      (o.state = "person"), (o.target = out.id), (o.eye = -1);
      if (Math.hypot(out.p.x - o.x, out.p.y - o.y) <= O.size / 2 + O.reach) return this.lose("reached");
      this.walk(o, out.p, this.speed(o, O.pace), 0);
    }
    // A body is in his way: he can't walk through one.
    for (const o of this.off.filter((q) => q.where === "in" || q.where === "ring")) {
      if (Math.hypot(me.x - o.x, me.y - o.y) >= O.size / 2) continue;
      const r = this.rook();
      r.pos = pt(before.x, before.y);
      if (r.action.kind === "walk") r.action = { kind: "idle" };
    }
  }

  private leaveMeal(o: Offspring) {
    // The light it was eating keeps what is left of its time.
    const left = Math.max(1, o.until - this.game.tick);
    this.eatSecs.set(o.target, (left * TICK_MS) / 1000);
    (o.state = "idle"), (o.target = -1);
  }

  /** The road's eye (run 4's): near him and facing him it stands and turns, then holds; only a held tick with him in its cone has him. */
  private look(o: Offspring): "caught" | "looking" | "free" {
    const E = O.eye, me = this.rook().pos, dMe = Math.hypot(me.x - o.x, me.y - o.y) - O.size / 2;
    const off = () => wrap(Math.atan2(me.y - o.y, me.x - o.x) - o.face);
    const sees = () => this.game.board.canSee(pt(Math.round(o.x), Math.round(o.y)), me);
    if (o.eye < 0) {
      if (dMe > E.range || Math.abs(off()) > (E.aim * Math.PI) / 180 || !sees()) return "free";
      o.eye = 0;
    }
    o.eye++;
    const tn = (E.track * Math.PI) / 180, a = off();
    o.face += Math.abs(a) <= tn ? a : Math.sign(a) * tn;
    if (o.eye <= E.ticks) return "looking";
    if (o.eye > E.ticks + E.hold) return (o.eye = -1), "free";
    return Math.abs(off()) <= (E.cone * Math.PI) / 180 && dMe <= E.range + E.slack && sees() ? "caught" : "looking";
  }

  // ------------------------------------------------------------------ E: the last pin, and two ways out

  /** Back in the hall with the lens shut: up to NIGHT.follow follow him, and the main unit takes the rest. */
  private startE() {
    const g = this.game;
    this.eAt = g.tick;
    this.mark("E");
    const order = byBrightness();
    const rank = (id: number) => {
      const p = this.player(id).pos, i = order.findIndex(([x, y]) => x === p.x && y === p.y);
      return i < 0 ? -1 : i;
    };
    // The newest first, with the hood on; then the dimmest, from the back.
    const hall = this.shining().map((p) => p.id).filter((id) => id !== CHILD_ID && id !== NEWEST_ID);
    hall.sort((a, b) => rank(b) - rank(a));
    this.followers = [NEWEST_ID, ...hall].slice(0, N.follow);
    this.mainUnit = this.shining().map((p) => p.id).filter((id) => !this.followers.includes(id));
    this.trail = [{ ...this.rook().pos }];
    this.say("", "(Seeing one of them inside the walls moves the ranked. The hall empties two ways.)");
    this.say("", `${this.followers.length} follow you, the newest first with the hood on. The guards come in by the east ring for the rest.`);
  }

  private eStep() {
    // E begins when he is back in the hall with the lens shut: the ranked are moved by what they have seen.
    if (this.eAt < 0 && this.lensShut && inHall(this.rook().pos)) this.startE();
    if (this.eAt < 0 || this.end) return;
    const g = this.game, me = this.rook().pos;
    const last = this.trail[this.trail.length - 1]!;
    if (last.x !== me.x || last.y !== me.y) this.trail.push({ ...me });
    // His people: each a couple of steps behind the one before, along the way he went.
    this.followers.forEach((id, i) => {
      if (this.through.has(id)) return;
      const p = this.player(id);
      if (this.cellarOpen && cheb(p.pos, pt(H.cellar[0], H.cellar[1])) <= 1) return void (this.through.add(id), this.put(id, [H.cellar[0], H.cellar[1]]), this.mark("through"));
      const k = this.trail.length - 1 - 2 * (i + 1);
      const to = this.cellarOpen ? pt(H.cellar[0], H.cellar[1]) : k >= 0 ? this.trail[k]! : null;
      if (!to) return;
      if (p.pathGoal?.x !== to.x || p.pathGoal?.y !== to.y || p.action.kind !== "walk") g.command(id, { action: { kind: "walk", to } });
    });
    // The main unit's: scripted, out by the hall's door and up the east ring to the covered way, one a beat.
    const lift = pt(H.liftDoor[0] - 1, H.liftDoor[1]);
    this.mainUnit.forEach((id, i) => {
      if (this.through.has(id)) return;
      const p = this.player(id);
      if (cheb(p.pos, lift) <= 0) return void (this.through.add(id), this.mark("lift"));
      if (g.tick - this.eAt < i) return;
      if (p.action.kind !== "walk") g.command(id, { action: { kind: "walk", to: lift } });
    });
    // Held open at the cellar door too long, it brings one over the roof and down into the south ring (D, 31 Dec).
    const atCellar = cheb(me, pt(H.cellar[0], H.cellar[1])) <= 2;
    if (this.lantern && atCellar) {
      if (this.flashFrom < 0) this.flashFrom = g.tick;
      const o = this.off.filter((q) => q.where === "in").sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
      if (this.overAt < 0 && o && g.tick - this.flashFrom > secs(N.flash)) {
        if (o.state === "eat") this.leaveMeal(o);
        Object.assign(o, { where: "ring", x: Math.max(2, me.x - 10), y: 21, state: "idle", target: -1, eye: -1 });
        o.face = 0;
        this.overAt = g.tick;
        this.mark("over");
        this.say("", "One of them comes over the roof and down into the south ring.");
      }
    } else this.flashFrom = -1;
    // The cellar's door: barred, and it needs light on it; then it is unbarred from inside (S: by Maren, no line).
    if (!this.cellarOpen) {
      const by = cheb(me, pt(H.cellar[0], H.cellar[1])) <= 1;
      if (by && this.lantern) {
        if (this.cellarLit < 0) (this.cellarLit = g.tick), this.say("", "Light on the cellar door. Someone inside unbars it.");
        if (g.tick - this.cellarLit >= secs(1)) this.setCellar(true), this.mark("cellar");
      } else this.cellarLit = -1;
    }
    if (this.followers.every((id) => this.through.has(id)) && this.mainUnit.every((id) => this.through.has(id))) {
      this.end = { at: g.tick };
      this.mark("end");
      this.say("", "The last of your people are through the cellar. Nobody is left shining in the hall.");
      this.say("", "(The child at the head goes up the lift with the main unit, proud.)");
    }
  }

  // ------------------------------------------------------------------ the parts, losing, the checkpoint

  private part(): NightPart {
    if (this.end) return "end";
    if (this.eAt >= 0) return "E";
    if (this.lensShut) return "D";
    if (onRoof(this.rook().pos)) return "C";
    return this.leftHall ? "B" : "A";
  }

  private partStep() {
    // B, the climb: out of the hall with lights woken behind him.
    if (!inHall(this.rook().pos) && this.times.woke !== undefined && !onRoof(this.rook().pos) && !this.lensShut) this.leftHall = true;
    const p = this.part();
    this.mark(p);
  }

  private lose(why: NightLoss) {
    if (this.lost || this.end) return;
    this.lost = { at: this.game.tick, why };
    this.losses.push(why);
    this.lossAt.push({ part: this.part(), why, tick: this.game.tick });
    this.rook().action = { kind: "idle" };
    this.going = null;
    this.say("", why === "caught" ? "Its gaze holds you." : why === "mark" ? "A mark fills over the outer lamps: a third is here." : "It has reached one of the ranked.");
  }

  /** Lost: again from the checkpoint once the lens is shut, else from the start of A. */
  private again() {
    if (this.check) return this.restore(this.check);
    // (The losses so far are kept: start() leaves them.)
    this.start();
  }

  private snapshot(): Snapshot {
    const g = this.game;
    return {
      people: g.players.map((p) => ({ id: p.id, x: p.pos.x, y: p.pos.y })),
      wisps: g.wisps.map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, away: g.away.has(w.id) })),
      asleep: [...this.asleep],
      eat: [...this.eatSecs],
      off: this.off.map((o) => ({ ...o })),
      lantern: this.lantern,
    };
  }

  private restore(s: Snapshot) {
    const g = this.game;
    this.lost = null;
    for (const p of s.people) this.put(p.id, [p.x, p.y]);
    for (const w of s.wisps) {
      const q = g.wisps[w.id]!;
      q.pos = q.prev = pt(w.x, w.y);
      q.target = null;
      q.holder = null;
      if (w.away) g.away.set(w.id, 1e9);
      else g.away.delete(w.id);
    }
    this.asleep = new Set(s.asleep);
    this.eatSecs = new Map(s.eat);
    this.leverAt = g.tick;
    // Never a try he can't win: at least NIGHT.keepAtLeast asleep in the hall, put back in their places (D, 31 Dec).
    for (const w of g.wisps) if (this.asleep.size < N.keepAtLeast && g.away.has(w.id)) this.toBed(w.id);
    this.flashFrom = this.overAt = -1;
    this.off = s.off.map((o) => ({ ...o, state: o.state === "hunt" ? "idle" : o.state, eye: -1 }));
    this.lantern = false;
    this.flights.clear();
    this.going = null;
    this.awayUntil = -1;
    this.followers = [];
    this.mainUnit = [];
    this.through.clear();
    this.setCellar(false);
    this.cellarLit = -1;
    this.trail = [];
    this.eAt = -1;
    this.leverFrom = -1;
    this.say("", "Again from the lens.");
  }

  // ------------------------------------------------------------------ taps

  private things(): { id: string; at: Pt }[] {
    return [
      ...H.store.map(([x, y]) => ({ id: "store", at: pt(x, y) })),
      { id: "stair", at: pt(H.stair[0], H.stair[1]) },
      { id: "lever", at: pt(H.lever[0], H.lever[1]) },
      { id: "lens", at: pt(H.lens[0], H.lens[1] + 1) },
      { id: "cellar", at: pt(H.cellar[0], H.cellar[1]) },
      { id: "bell", at: pt(H.bellRope[0], H.bellRope[1]) },
    ];
  }

  tap(to: Pt) {
    if (!this.playing()) return;
    const g = this.game;
    this.going = null;
    if (this.leverFrom >= 0 && !(to.x === H.lever[0] && to.y === H.lever[1])) this.leverFrom = -1;
    const thing = this.things().find((t) => t.at.x === to.x && t.at.y === to.y);
    if (thing) {
      if (cheb(this.rook().pos, thing.at) <= 1) return g.command(ROOK_ID, { action: { kind: "idle" } }), this.answer(thing);
      const beside = this.beside(thing.at);
      if (!beside) return;
      this.going = thing;
      return void g.command(ROOK_ID, { action: { kind: "walk", to: beside } });
    }
    if (!g.board.passable(to, Mover.Walker)) return;
    g.command(ROOK_ID, { action: { kind: "walk", to } });
  }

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
    if (cheb(this.rook().pos, t.at) <= 1) return (this.going = null), this.game.command(ROOK_ID, { action: { kind: "idle" } }), this.answer(t);
    if (this.rook().action.kind !== "walk") this.going = null;
  }

  private answer(t: { id: string; at: Pt }) {
    if (t.id === "stair") return this.doorLit(t.at) ? void this.game.command(ROOK_ID, { action: { kind: "walk", to: t.at } }) : this.say("", "The stair door won't open in the dark. Your lantern would light it.");
    if (t.id === "lever") {
      if (this.lensShut) return this.say("", "The lens is shut.");
      // Lit by the lens while it is open.
      this.leverFrom = this.game.tick;
      return this.say("", "You lean on the lever.");
    }
    if (t.id === "lens") return this.say("", this.lensShut ? "The lens, shut. The city below is dark but for the lift and the low lights by the doors." : "The lens gathers the ranked's light and throws it over the streets.");
    if (t.id === "cellar") return this.cellarOpen ? undefined : this.say("", this.lantern ? "Light on the cellar door." : "The cellar door is barred from inside. It needs light on it.");
    if (t.id === "bell") return this.say("The child at the head", "(A line here: the story thread's, not written yet.)");
  }

  // ------------------------------------------------------------------ the view

  private pools(): { x: number; y: number; r: number }[] {
    const out: { x: number; y: number; r: number }[] = [];
    // The ranked shine where they stand; the lens and the three on the roof.
    for (const p of this.shining()) out.push({ x: p.pos.x, y: p.pos.y, r: 1.9 });
    for (const [x, y] of RANKS_ON_ROOF) out.push({ x, y, r: 1.9 });
    if (!this.lensShut) out.push({ x: H.lens[0], y: H.lens[1], r: 3.2 });
    out.push({ ...this.player(GUARD_ID).pos, r: H.lamp + 0.4 });
    for (const w of this.laidLights()) out.push({ x: w.pos.x, y: w.pos.y, r: H.glow });
    if (this.lantern) out.push({ ...this.rook().pos, r: N.lantern });
    if (!this.lensShut) SHUTTERS.forEach((s) => out.push({ x: s.at[0], y: s.at[1], r: 1.2 }));
    return out;
  }

  storyView(): StoryView {
    const g = this.game, b = g.board, E = O.eye;
    const gone = [...this.through];
    const run1 = { banks: 0, of: 1, lit: 0, warmth: -1, of3: 1, dark: false, shades: [], near: 99, tries: this.losses.length };
    const herd = this.off.filter((o) => o.where === "in" || o.where === "ring").map((o) => ({ slot: o.slot, x: o.x, y: o.y, face: o.face, size: O.size, ...(o.state === "eat" ? { eating: true as const, ...(MEAL.on ? { meal: mealLeft(o.until, g.tick, secs(O.eat)) } : {}) } : {}), ...(o.eye > 0 ? { eye: Math.min(1, Math.round((o.eye / E.ticks) * 100) / 100), ...(o.eye > E.ticks ? { gaze: true as const } : {}) } : {}) }));
    const house: NonNullable<StoryView["house"]> = {
      step: "bell",
      untagged: g.players.filter((p) => p.id >= RANKED0 || p.id === NEWEST_ID).map((p) => p.id),
      shutters: SHUTTERS.map((s, i) => ({ x: s.at[0], y: s.at[1], open: this.open[i]!, axis: s.axis[0] ? ("x" as const) : ("y" as const) })),
      doors: [H.door, H.stair, H.cellar].map(([x, y]) => ({ x, y, open: b.tiles[y * b.width + x] !== Tile.Wall })),
      lamps: [{ ...this.player(GUARD_ID).pos }],
      stored: this.asleep.size,
      out: 0,
      met: [],
      night: {
        part: this.part(),
        marks: Math.round(Math.min(1, this.marks / N.marks.first) * 100) / 100,
        ...(this.lensShut ? { lensShut: true as const } : {}),
        ...(this.leverFrom >= 0 ? { lever: Math.round(Math.min(1, (g.tick - this.leverFrom) / secs(N.lever)) * 100) / 100 } : {}),
        asleep: [...this.asleep],
        shard: { shown: this.lantern },
        ...(this.off.some((o) => o.where === "away") ? { away: Math.ceil(((Math.min(...this.off.filter((o) => o.where === "away").map((o) => o.back)) - g.tick) * TICK_MS) / 1000) } : {}),
        ...(this.eAt >= 0 ? { follow: { of: this.followers.length, through: this.followers.filter((id) => this.through.has(id)).length } } : {}),
        tries: this.losses.length,
        ...(this.lost ? { lost: this.lost.why } : {}),
      },
      ...(this.lost ? { caught: true as const } : {}),
      ...(this.end ? { end: { at: this.end.at, ...(this.end.done ? { done: true as const } : {}) } } : {}),
    };
    return { run: N.title, movement: 0, title: N.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1, dusk: { pools: this.pools(), sky: 0.14, gone, herd, herdOf: this.off.length }, house };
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

  /** The debug menu: start again; straight to the lever; straight to E (the lens shut, four left asleep, at the hall's door). */
  debug(cmd: string) {
    if (cmd === "restart") return this.start();
    const g = this.game, leave = (n: number) => {
      for (const id of [...this.asleep]) if (this.asleep.size > n) this.asleep.delete(id), g.away.set(id, 1e9);
    };
    if (cmd === "lever" && !this.lensShut) {
      this.leftHall = true;
      this.put(ROOK_ID, [H.lever[0] - 1, H.lever[1]]);
    }
    if (cmd === "e" && this.eAt < 0) {
      leave(N.keepAtLeast);
      this.leftHall = true;
      if (!this.lensShut) (this.lensShut = true), this.mark("lens"), (this.check = this.snapshot());
      this.leverAt = g.tick;
      this.put(ROOK_ID, [H.door[0], H.door[1] - 1]);
      // D just begun: the two are away, drawn up by the three on the roof.
      this.awayUntil = this.stairBack();
      for (const o of this.off) Object.assign(o, { where: "away", state: "idle", target: -1, eye: -1, up: true, back: this.awayUntil });
      this.mark("away");
    }
    this.doors();
    this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, off: this.off.map((o) => ({ ...o })), lantern: this.lantern, asleep: new Set(this.asleep), marks: this.marks, lensShut: this.lensShut, check: !!this.check, followers: [...this.followers], mainUnit: [...this.mainUnit], through: new Set(this.through), cellarOpen: this.cellarOpen, eAt: this.eAt, lost: this.lost, end: this.end, times: { ...this.times }, lines: this.lines };
  }
}

interface Snapshot {
  people: { id: number; x: number; y: number }[];
  wisps: { id: number; x: number; y: number; away: boolean }[];
  asleep: number[];
  eat: [number, number][];
  off: Offspring[];
  lantern: boolean;
}
