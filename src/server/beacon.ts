// Arc 1 Part 3: the beacon, the one required town quest (engine/beacon.ts has the board and every dial). A rough on a plain board,
// stand-in looks, no final lines.
//
// The road: he lights the six dead posts on his way out, each with a light banked into it, through the cold and the nightshades.
// The gathering: the fire's glow burns down; four hungry ones walk a ring two tiles inside its edge, the ring moving with it; three
// full ones sleep at the post's foot. His open shard is a beam the way he faces, and a hungry one it falls on breaks from the ring
// and hunts him, with run 4's eye (it stands, turns, holds) before it can have him. A lit loose light draws the nearest one out of
// the ring to eat it (the gap). A light banked into the beacon feeds it, and the flare draws every hungry one in to the post for
// ten ticks. Three feeds bring it to steady. Back along the lit road, and the quest is over.
//
// No loss comes without a warning the player can see (Ladi, 31 Dec): the ring's path is drawn on the ground, a knock-down in it
// sends him back without his light being taken, and a hunting one turns and holds its gaze first.
//
// The lantern (Ladi, 31 Dec: "Real light, and always seen"): open, it warms him, wakes a light and snuffs nightshades, and the
// staff never needs it. In the gathering a hungry one its beam falls on comes at once. On the road nothing sees it at once, so the
// open road's meter fills while it is open (engine/seen.ts); full, something is seen coming, then the open road's offspring come
// as the road has them (server/herd.ts; the gameplay thread, 31 Dec): one, one more for every 3 s the lantern stays open, up to
// five, and one whose turn and gaze catch him with it open drinks its light (the road's hint). He is not sent back by that; the
// cold does the rest, and out of warmth he is back at the last lit post with his light given back and the meter empty. The road
// is his trade now: in each dark gap one woken light is a stepping stone on the road and the other goes into the post.
//
// The road's nightshades keep off lit ground (the gameplay thread, 31 Dec, the canon: light snuffs them): none follows him onto
// ground a woken light or a lit post lights, and one on him is gone the moment he steps onto it. His lantern is for a shade only
// when he is caught between lights.

import { Board, Mover, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { MEAL, mealLeft } from "../engine/meal.js";
import { BEACON, CITY_EDGE, CITY_LAMPS, GATHER_LIGHTS, ROAD_LIGHTS, inGathering } from "../engine/beacon.js";
import { SeenMeter } from "../engine/seen.js";
import { ROADWALK } from "../engine/roadwalk.js";
import { Herd } from "./herd.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const B = BEACON;
const ROOK_ID = 1;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
const wrap = (a: number) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

type XY = { x: number; y: number };
export type Level = "low" | "steady" | "high";
/** Why a try was lost: knocked down in the ring's path, caught by a hunting one's gaze, the fire out, or out of warmth. */
export type Loss = "knocked" | "caught" | "out" | "cold" | "seen";

interface Hungry {
  slot: number;
  x: number;
  y: number;
  face: number;
  /** Where it is on the ring (radians round the post). */
  angle: number;
  speed: number;
  state: "ring" | "food" | "eat" | "hunt" | "flare" | "back";
  /** The light it is going to eat, or eats (-1: none). */
  food: number;
  /** With MEAL on: the tick its meal ends (eat). */
  until: number;
  /** Its eye on him (the road's): ticks since it began to turn, -1 not looking. */
  eye: number;
  /** Meals eaten (each makes it faster), and the flare it last ate at. */
  meals: number;
  flareAte: number;
}
interface Shade {
  id: number;
  x: number;
  y: number;
  next: number;
  on: boolean;
  grip: number;
  gone: number;
}

export interface BeaconBotView {
  tick: number;
  /** The road's meter (0 to 1), whether something is coming for the lantern, the offspring out, and whether his light is drunk. */
  seen: number;
  /** The road's nightshades up now: where, and whether one is on him. */
  shades: { x: number; y: number; on: boolean }[];
  coming: boolean;
  herd: XY[];
  sapped: boolean;
  rook: XY;
  face: XY;
  shard: boolean;
  warmth: number;
  glow: number;
  level: Level;
  feeds: number;
  fed: boolean;
  flare: boolean;
  ringR: number;
  /** Where the ring will be once a flare ends (the dashed line): its radius now when there is no flare. */
  ringNext: number;
  posts: boolean[];
  /** Lights asleep where they lie. */
  sleeping: { id: number; x: number; y: number }[];
  /** Loose lights awake: on the ground, held by his staff, or flying from a push. */
  lights: { id: number; x: number; y: number; held: boolean; flying: boolean }[];
  hungry: { slot: number; x: number; y: number; angle: number; state: Hungry["state"]; eye: number; food: number; until: number }[];
  lost: Loss | null;
  losses: Loss[];
  end: boolean;
}

export type BeaconView = NonNullable<StoryView["beacon"]>;

export class BeaconRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  private shard = false;
  /** The road's meter, and what comes when it is full (Ladi's lantern rule). */
  readonly seen = new SeenMeter();
  /** The full meter's offspring (server/herd.ts), and how often one drank his light. */
  readonly herd = new Herd({
    me: () => this.rook().pos,
    open: () => this.shard,
    food: () => this.live().filter((w) => !this.held(w.id) && !this.flights.has(w.id) && !inGathering(w.pos)).map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y })),
    eat: (id) => this.eatLight(id),
    darkness: (p) => this.darkness(p),
    field: () => this.field,
    passable: (x, y) => x >= 0 && y >= 0 && x < B.w && y < B.h && !inGathering({ x, y }) && this.game.board.passable(pt(x, y), Mover.Walker),
    rand: () => this.rand(),
  });
  sapped = 0;
  /** Road lights the offspring ate, and where each was first asleep (they come back asleep there after the cold). */
  private eatenLights = new Set<number>();
  /** The longest stretch, in ticks, he has spent on the road out of every light (the lantern's included), and the one he is in. */
  darkMost = 0;
  private darkNow = 0;
  private warmth = 1;
  private hintAt = -1;
  private shades: Shade[] = [];
  private nextShade = 0;
  private marked = -1;
  private snuffed: { tick: number; x: number; y: number } | null = null;
  private field: Pt[] = [];
  private sleeping = new Map<number, Pt>();
  /** The gathering's lights' own places, and whether he has been in the gathering since they were last put back. */
  private home = new Map<number, Pt>();
  private beenIn = false;
  /** Pushed lights in the air: where (a fraction of a tile), which way, and how far they may still go. */
  private flights = new Map<number, { x: number; y: number; dx: number; dy: number; left: number }>();
  private lit: boolean[] = B.posts.map(() => false);
  /** The fire: its glow now, what it was at the last feed (a loss goes back to it), the feeds, and the flare's end tick. */
  private glow: number = B.fire.start;
  private atFeed: number = B.fire.start;
  private feeds = 0;
  private flareUntil = -1;
  /** The glow the ring goes by: the glow, but held at its old value until a flare ends. */
  private ringGlow: number = B.fire.start;
  private flareN = 0;
  private fed = -1;
  /** Once he has left the gathering with it steady or better, the fire is as he left it (the night reads it). */
  private leftAt: number | null = null;
  private hungry: Hungry[] = [];
  private fullAwake = false;
  private lost: { at: number; why: Loss } | null = null;
  readonly losses: Loss[] = [];
  private end: { at: number; done?: true } | null = null;
  /** Each mark's first tick, for the stand-in's times. */
  readonly times: Partial<Record<string, number>> = {};
  bot: ((v: BeaconBotView) => { to?: XY; pull?: number; push?: number; shard?: boolean } | null) | null = null;
  readonly run = "beacon";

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
    if (msg.t === "fight") {
      if (msg.shard && this.playing() && this.herd.sapped < 0) this.shard = !this.shard;
      return;
    }
    if (msg.t !== "act" || !this.playing()) return;
    const g = this.game;
    if (msg.toggleMode) g.command(ROOK_ID, { toggleMode: true });
    if (msg.toggleRun) g.command(ROOK_ID, { toggleRun: true });
    const action = cleanAction(msg.action, g);
    if (!action) return;
    const mode = msg.toggleMode ? (this.rook().mode === "pull" ? "push" : "pull") : this.rook().mode;
    // A light being eaten is held where it is (MEAL): the staff can't take it.
    if (action.kind === "staff" && this.eaten(action.wisp)) return;
    if (action.kind === "staff" && mode === "push") return void this.push(action.wisp);
    g.command(ROOK_ID, { action });
  }

  start() {
    this.s = this.seed() || 1;
    const shrine = shrineById(B.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    const lights = [...ROAD_LIGHTS, ...GATHER_LIGHTS];
    this.game = new Game({ ...shrine, board }, [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }], this.s, [lights.length, 0], { roundTicks: 1e9 });
    // No bank here: the board's middle is moved off open ground, where it would hold a light still (engine/board.ts).
    buryBank(this.game.board);
    const g = this.game;
    g.pullReach = B.pullReach;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    this.sleeping.clear();
    g.wisps.forEach((w, i) => {
      const [x, y] = lights[i]!;
      w.pos = w.prev = pt(x, y);
      (w.target = null), (w.holder = null);
      g.away.set(w.id, 1e9);
      g.noBank.add(w.id);
      this.sleeping.set(w.id, w.pos);
      if (i >= ROAD_LIGHTS.length) this.home.set(w.id, w.pos);
    });
    this.beenIn = false;
    this.field = [];
    for (let y = 0; y < board.height; y++) for (let x = 0; x < board.width; x++) if (!inGathering({ x, y }) && board.passable(pt(x, y), Mover.Walker)) this.field.push(pt(x, y));
    this.put(B.start);
    this.lit = B.posts.map(() => false);
    this.glow = this.atFeed = B.fire.start;
    this.feeds = 0;
    this.flareUntil = -1;
    this.ringGlow = this.glow;
    this.fed = -1;
    this.leftAt = null;
    this.fullAwake = false;
    this.losses.length = 0;
    this.restocks = 0;
    this.eats = 0;
    this.end = null;
    this.hintAt = -1;
    this.seen.reset();
    this.herd.reset();
    this.eatenLights.clear();
    this.sapped = 0;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.leftover.clear();
    this.hungry = Array.from({ length: B.hungry.count }, (_, i) => ({ slot: i, x: 0, y: 0, face: 0, angle: (i * 2 * Math.PI) / B.hungry.count + Math.PI / 4, speed: B.hungry.pace, state: "ring" as const, food: -1, until: -1, eye: -1, meals: 0, flareAte: -1 }));
    this.again();
    this.mark("start");
    this.broadcast();
  }

  /** Back to playing after a loss (or at the start): warm, shard shut, the hungry ones on the ring, the nightshades placed afresh. */
  private again() {
    const g = this.game, ring = this.ringR();
    this.shard = false;
    // Out of warmth with the offspring out (the gameplay thread, 31 Dec): his light his again, the meter empty, and the road
    // lights they ate asleep where they began.
    if (this.seen.fullAt >= 0) this.herdGone();
    this.darkNow = 0;
    this.warmth = 1;
    this.flights.clear();
    for (const w of g.wisps) if (w.holder !== null || w.target) (w.holder = null), (w.target = null);
    for (const h of this.hungry) {
      Object.assign(h, { state: "ring", food: -1, eye: -1, x: B.post[0] + Math.cos(h.angle) * ring, y: B.post[1] + Math.sin(h.angle) * ring });
      h.face = h.angle + Math.PI / 2;
    }
    this.shades = [];
    for (let i = 0; i < B.shades.count; i++) this.addShade(3 + i);
    this.marked = -1;
    this.snuffed = null;
    this.lost = null;
  }

  private playing() {
    return !!this.game && !this.end && !this.lost;
  }

  onTick() {
    const g = this.game;
    if (!g || this.end?.done) return;
    if (this.end) {
      g.tick++;
      if (g.tick - this.end.at >= secs(B.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.lost) {
      g.tick++;
      if (g.tick - this.lost.at >= secs(B.lost.sec)) this.restart();
      return this.broadcast();
    }
    this.drive();
    const before = { ...this.rook().pos };
    g.step();
    this.flight();
    this.wake();
    this.banks();
    this.burn();
    if (g.tick >= this.flareUntil) this.ringGlow = this.glow;
    if (!this.lost) this.hungryStep(before);
    if (!this.lost) this.hunt();
    if (!this.lost) this.chill();
    if (!this.lost) this.attend();
    const me = this.rook().pos;
    this.restock(me);
    if (this.fed >= 0 && this.leftAt === null && !inGathering(me)) (this.leftAt = this.glow), this.mark("left");
    if (this.fed >= 0 && me.x <= B.home && !this.lost) (this.end = { at: g.tick }), this.mark("end"), (this.rook().action = { kind: "idle" });
    this.broadcast();
  }

  /**
   * Out of the gathering and back on the road past its last lamp post, the gathering's lights are all back asleep where they lay
   * at first, the fire as it is: the one required quest can't run out of lights (the gameplay thread, 31 Dec). Not one he holds.
   */
  private restock(me: XY) {
    if (inGathering(me)) return void (this.beenIn = true);
    if (!this.beenIn || me.x > B.posts[B.posts.length - 1]![0]) return;
    this.beenIn = false;
    const g = this.game;
    let n = 0;
    for (const [id, p] of this.home) {
      if (this.held(id) || this.sleeping.has(id)) continue;
      const w = g.wisps[id]!;
      w.pos = w.prev = p;
      (w.target = null), (w.holder = null);
      g.away.set(id, 1e9);
      this.flights.delete(id);
      this.sleeping.set(id, p);
      n++;
    }
    for (const h of this.hungry) if (h.state === "food" || h.state === "eat") (h.state = "back"), (h.food = -1);
    this.leftover.clear();
    if (n) this.mark("restock"), this.restocks++;
  }
  /** How many times the gathering's lights were put back, and how many lights the hungry ones have eaten. */
  restocks = 0;
  eats = 0;

  /** A try lost: a beat of black, then again from the edge, with the fire as it was at the last feed (out of warmth: as it is). */
  private lose(why: Loss) {
    if (this.lost || this.end) return;
    this.lost = { at: this.game.tick, why };
    this.losses.push(why);
    this.mark(`lost-${why}`);
    this.rook().action = { kind: "idle" };
    if (why === "out") this.fullAwake = true;
  }

  private restart() {
    const why = this.lost!.why, me = this.rook().pos;
    if (why !== "cold") this.glow = this.atFeed;
    (this.flareUntil = -1), (this.ringGlow = this.glow);
    this.fullAwake = false;
    if ((why === "cold" || why === "seen") && !inGathering(me)) {
      // Back to the last lit post behind him (west), or the city's edge.
      const back = B.posts.map((p, i) => ({ p, i })).filter(({ p, i }) => this.lit[i] && p[0] <= me.x + 1).pop();
      this.put(back ? [back.p[0], B.road.mid] : B.start);
    } else this.put([Math.max(B.road.x1 + 1, Math.round(B.post[0] - this.glow - B.lost.edge)), B.post[1]]);
    this.again();
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView());
    if (!a) return;
    if (a.shard !== undefined && this.herd.sapped < 0) this.shard = a.shard;
    if (a.push !== undefined) this.push(a.push);
    else if (a.pull !== undefined && !this.eaten(a.pull)) this.game.command(ROOK_ID, { action: { kind: "staff", wisp: a.pull }, ...(this.rook().mode !== "pull" ? { toggleMode: true } : {}) });
    else if (a.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): BeaconBotView {
    const g = this.game, me = this.rook();
    return {
      tick: g.tick,
      rook: { ...me.pos },
      face: this.facing(),
      shard: this.shard,
      warmth: this.warmth,
      glow: this.glow,
      level: this.level(),
      feeds: this.feeds,
      fed: this.fed >= 0,
      flare: g.tick < this.flareUntil,
      ringR: this.ringR(),
      ringNext: this.ringR(this.glow),
      posts: [...this.lit],
      sleeping: [...this.sleeping].map(([id, p]) => ({ id, x: p.x, y: p.y })),
      lights: this.live().map((w) => {
        const f = this.flights.get(w.id);
        return { id: w.id, x: f ? f.x : w.pos.x, y: f ? f.y : w.pos.y, held: this.held(w.id), flying: !!f };
      }),
      hungry: this.hungry.map((h) => ({ slot: h.slot, x: h.x, y: h.y, angle: h.angle, state: h.state, eye: h.eye, food: h.food, until: h.until })),
      lost: this.lost?.why ?? null,
      losses: [...this.losses],
      end: !!this.end,
      seen: this.seen.level,
      shades: this.shades.filter((q) => q.gone < 0).map((q) => ({ x: q.x, y: q.y, on: q.on })),
      coming: this.seen.fullAt >= 0,
      herd: this.herd.list.map((h) => ({ x: h.x, y: h.y })),
      sapped: this.herd.sapped >= 0,
    };
  }

  // ------------------------------------------------------------------ the board and its light

  private rook() {
    return this.game.players[0]!;
  }
  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }
  private put(p: readonly [number, number]) {
    const q = this.rook();
    q.pos = q.prev = pt(p[0], p[1]);
    q.action = { kind: "idle" };
    q.path = [];
    q.pathGoal = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
  }
  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }
  /** A light one of them is eating now (MEAL). */
  private eaten(id: number) {
    return this.hungry.some((h) => h.state === "eat" && h.food === id);
  }
  /** What is left of a meal it was made to leave (ticks), by light: the next to eat it takes only that long (as in the hall). */
  private leftover = new Map<number, number>();
  private leaveMeal(h: Hungry) {
    if (h.state === "eat" && h.food >= 0) this.leftover.set(h.food, Math.max(1, h.until - this.game.tick));
  }
  private held(id: number) {
    const a = this.rook().action;
    return a.kind === "staff" && a.wisp === id;
  }
  private mark(k: string) {
    if (this.times[k] === undefined) this.times[k] = this.game.tick;
  }
  private at(id: number): XY {
    const f = this.flights.get(id), w = this.game.wisps[id]!;
    return f ? { x: f.x, y: f.y } : w.pos;
  }

  /** The way he faces (the way he last walked; east to begin with). */
  private facing(): XY {
    const f = this.rook().facing;
    return f.x || f.y ? { x: f.x, y: f.y } : { x: 1, y: 0 };
  }

  /** The open shard's beam on p: within `reach` tiles the way he faces, within `cone` degrees (plus `margin` tiles across), in his sight. */
  private inBeam(p: XY, reach: number, margin = 0) {
    if (!this.shard) return false;
    const me = this.rook().pos, f = this.facing(), dx = p.x - me.x, dy = p.y - me.y, d = Math.hypot(dx, dy);
    if (d < 0.5) return true;
    if (d - margin > reach) return false;
    const off = Math.abs(wrap(Math.atan2(dy, dx) - Math.atan2(f.y, f.x))), slack = Math.atan2(margin, d);
    if (off > (B.shard.cone * Math.PI) / 180 + slack) return false;
    return this.game.board.canSee(me, pt(Math.round(p.x), Math.round(p.y)));
  }

  /** The lights that stay where they are: the lit posts, the beacon's glow, the city's lamps far off. */
  private world(): { x: number; y: number; r: number }[] {
    return [
      { x: B.post[0], y: B.post[1], r: this.glow },
      CITY_EDGE,
      ...B.posts.flatMap(([x, y], i) => (this.lit[i] ? [{ x, y, r: B.postGlow }] : [])),
    ];
  }

  private inLight(p: XY, slack = 0) {
    const me = this.rook().pos;
    if (this.world().some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= q.r + slack)) return true;
    if (this.shard && (Math.hypot(p.x - me.x, p.y - me.y) <= B.shard.pool + slack || this.inBeam(p, B.shard.reach))) return true;
    return this.live().some((w) => {
      const q = this.at(w.id);
      return Math.hypot(q.x - p.x, q.y - p.y) <= B.glow + slack;
    });
  }

  /** Inside the beacon's glow: no cold, no nightshades. */
  private inGlow(p: XY) {
    return Math.hypot(p.x - B.post[0], p.y - B.post[1]) <= this.glow;
  }

  /** The ring sits `inside` tiles inside the glow's edge, as the glow was before a flare: it moves out only when the flare ends, so
   * the line where they notice a light gives the flare's length of warning before it reaches a waiting light (Ladi's rule on
   * warnings; the gameplay thread, 31 Dec). */
  ringR(glow = this.ringGlow) {
    return Math.max(2, glow - B.hungry.inside);
  }

  level(g = this.glow): Level {
    return g >= B.fire.high ? "high" : g >= B.fire.steady ? "steady" : "low";
  }

  // ------------------------------------------------------------------ lights

  /** His open pool or beam on a sleeping light wakes it, where it lies. */
  private wake() {
    if (!this.shard) return;
    const g = this.game, me = this.rook().pos;
    for (const [id, p] of [...this.sleeping]) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > B.shard.pool + 0.5 && !this.inBeam(p, B.shard.reach)) continue;
      g.away.delete(id);
      const w = g.wisps[id]!;
      w.pos = w.prev = p;
      (w.target = null), (w.holder = null);
      this.sleeping.delete(id);
      this.mark(`woke-${id}`);
    }
  }

  /** A push: the light flies straight on from him through it (B.push), until it is banked, eaten, or stops against something. */
  private push(id: number) {
    const g = this.game, w = g.wisps[id], me = this.rook().pos;
    if (!w || g.away.has(id) || this.flights.has(id) || Math.hypot(w.pos.x - me.x, w.pos.y - me.y) > B.push.reach) return;
    let dx = w.pos.x - me.x, dy = w.pos.y - me.y;
    if (!dx && !dy) ({ x: dx, y: dy } = this.facing());
    // Near enough the beacon's line, it goes to the beacon.
    const px = B.post[0] - w.pos.x, py = B.post[1] - w.pos.y;
    const home = Math.hypot(px, py) > 0 && Math.abs(wrap(Math.atan2(dy, dx) - Math.atan2(py, px))) <= (B.push.aim * Math.PI) / 180;
    if (home) (dx = px), (dy = py);
    const d = Math.hypot(dx, dy);
    // Off the beacon's line it goes a few tiles and stops (a bait sent in at a slant).
    this.flights.set(id, { x: w.pos.x, y: w.pos.y, dx: dx / d, dy: dy / d, left: home ? B.push.far : B.push.slant });
    (w.target = null), (w.holder = null);
    if (this.held(id)) this.rook().action = { kind: "idle" };
    this.mark("push");
  }

  private flight() {
    const g = this.game, b = g.board;
    for (const [id, f] of [...this.flights]) {
      const w = g.wisps[id]!;
      if (g.away.has(id)) {
        this.flights.delete(id);
        continue;
      }
      let go = Math.min(B.push.speed, f.left);
      let stopped = false;
      while (go > 0 && !stopped) {
        const k = Math.min(0.5, go), nx = f.x + f.dx * k, ny = f.y + f.dy * k, at = pt(Math.round(nx), Math.round(ny));
        if (!b.inside(at) || !b.passable(at, Mover.Wisp)) stopped = true;
        else (f.x = nx), (f.y = ny), (go -= k), (f.left -= k);
        if (this.bankAt({ x: f.x, y: f.y }) !== null) break;
      }
      w.prev = w.pos;
      w.pos = pt(Math.round(f.x), Math.round(f.y));
      if (stopped || f.left <= 0) this.flights.delete(id);
    }
  }

  /** What a light at p would be banked into: the beacon ("beacon"), a dead post (its index), or nothing. */
  private bankAt(p: XY): "beacon" | number | null {
    if (Math.hypot(p.x - B.post[0], p.y - B.post[1]) <= B.bank + 0.5) return "beacon";
    const i = B.posts.findIndex(([x, y], k) => !this.lit[k] && Math.hypot(p.x - x, p.y - y) <= B.bank);
    return i >= 0 ? i : null;
  }

  /** A light at a dead post lights it for good; at the beacon it feeds the fire, and the fire flares. */
  private banks() {
    const g = this.game;
    for (const w of this.live()) {
      const to = this.bankAt(this.at(w.id));
      if (to === null) continue;
      g.away.set(w.id, 1e9);
      this.flights.delete(w.id);
      if (this.held(w.id)) this.rook().action = { kind: "idle" };
      if (to === "beacon") {
        this.glow = Math.min(B.fire.most, this.glow + B.fire.feed);
        this.atFeed = this.glow;
        this.feeds++;
        this.flareUntil = g.tick + secs(B.fire.flare);
        this.flareN++;
        this.mark(`feed-${this.feeds}`);
        if (this.fed < 0 && this.glow >= B.fire.steady) (this.fed = g.tick), this.mark("steady");
        if (this.glow >= B.fire.high) this.mark("high");
      } else {
        this.lit[to] = true;
        this.mark(`post-${to}`);
      }
    }
  }

  /** The fire does not burn down (B.fire); this only marks when he first comes into the gathering, for the stand-in's times. */
  private burn() {
    if (this.leftAt !== null) return;
    if (this.times.gathering === undefined) {
      if (!inGathering(this.rook().pos)) return;
      this.mark("gathering");
    }
  }

  // ------------------------------------------------------------------ the hungry ones

  private hungryStep(before: Pt) {
    const g = this.game, H = B.hungry, me = this.rook().pos, ring = this.ringR(), flare = g.tick < this.flareUntil;
    // The lit loose lights each one would go for: the nearest within its smell, each light to the one nearest it.
    const claims = new Map<number, number>();
    // One already going for a light keeps to it while it can still smell it (a light flying past doesn't turn it).
    for (const h of this.hungry) {
      if (h.state === "eat" && h.food >= 0 && !this.game.away.has(h.food)) {
        claims.set(h.food, h.slot);
        continue;
      }
      if (h.state !== "food" || h.food < 0 || this.game.away.has(h.food) || (flare && h.flareAte !== this.flareN)) continue;
      const p = this.at(h.food);
      if (Math.hypot(p.x - h.x, p.y - h.y) <= H.smell) claims.set(h.food, h.slot);
    }
    // The rest, nearest pair first: a light is the food of the free one nearest it, whichever light came first.
    const pairs: { id: number; slot: number; d: number }[] = [];
    for (const w of this.live()) {
      if (claims.has(w.id)) continue;
      const p = this.at(w.id);
      for (const h of this.hungry) {
        if (h.state === "hunt" || h.state === "eat" || (flare && h.state === "flare")) continue;
        const d = Math.hypot(p.x - h.x, p.y - h.y);
        if (d <= H.smell) pairs.push({ id: w.id, slot: h.slot, d });
      }
    }
    pairs.sort((p, q) => p.d - q.d);
    for (const { id, slot } of pairs) if (!claims.has(id) && ![...claims.values()].includes(slot)) claims.set(id, slot);
    for (const h of this.hungry) {
      // The beam falls on it: it breaks from whatever it is doing, and hunts him.
      if (h.state !== "hunt" && this.inBeam(h, H.see, H.size / 2)) this.leaveMeal(h), (h.state = "hunt"), (h.eye = -1), (h.food = -1), this.mark("broke");
      if (h.state === "hunt") {
        if (!this.shard) {
          // It has lost him: it goes for the nearest lit light near where it is (the light at his feet), or back to the ring.
          (h.state = "back"), (h.eye = -1);
          const near = this.live().map((w) => ({ id: w.id, d: Math.hypot(this.at(w.id).x - h.x, this.at(w.id).y - h.y) })).filter((q) => q.d <= H.smell * 2 && ![...claims.keys()].includes(q.id)).sort((a, b) => a.d - b.d)[0];
          if (near) claims.set(near.id, h.slot);
        } else {
          const seen = this.look(h);
          if (seen === "caught") return this.lose("caught");
          if (seen === "free") this.walk(h, me, this.sp(h, H.fast), H.size / 2 + 0.6);
          continue;
        }
      }
      if (flare && h.flareAte !== this.flareN && h.state !== "eat") {
        h.state = "flare";
        const d = Math.hypot(h.x - B.post[0], h.y - B.post[1]);
        if (d <= H.size / 2 + 1) (h.flareAte = this.flareN), (h.meals++), (h.state = "back");
        else this.walk(h, { x: B.post[0], y: B.post[1] }, this.sp(h, h.speed), 0);
        continue;
      }
      if (h.state === "flare") h.state = "back";
      const mine = [...claims].find(([, s]) => s === h.slot)?.[0];
      if (h.state === "eat" && mine !== h.food) (h.state = "back"), (h.food = -1);
      if (mine !== undefined) {
        const p = this.at(mine);
        if (MEAL.on && h.state !== "eat" && Math.hypot(p.x - h.x, p.y - h.y) <= H.size / 2 + H.eat) {
          // The meal (MEAL): it holds the light where it is, and takes the hall's time over it (or what was left of it).
          const f = this.flights.get(mine);
          if (f) {
            const w = g.wisps[mine]!;
            (w.prev = w.pos), (w.pos = pt(Math.round(f.x), Math.round(f.y)));
            this.flights.delete(mine);
          }
          if (this.held(mine)) this.rook().action = { kind: "idle" };
          (h.state = "eat"), (h.food = mine), (h.until = g.tick + (this.leftover.get(mine) ?? secs(MEAL.secs)));
          this.leftover.delete(mine);
          h.face = Math.atan2(p.y - h.y, p.x - h.x);
          this.mark("meal");
          continue;
        }
        if (h.state === "eat") {
          if (g.tick < h.until) continue;
        } else (h.state = "food"), (h.food = mine);
        if (h.state === "eat" || Math.hypot(p.x - h.x, p.y - h.y) <= H.size / 2 + H.eat) {
          // Eaten, for good: and it is faster for it.
          g.away.set(mine, 1e9);
          this.flights.delete(mine);
          if (this.held(mine)) this.rook().action = { kind: "idle" };
          h.meals++;
          (h.state = "back"), (h.food = -1);
          this.mark("eaten");
          this.eats++;
        } else this.walk(h, p, this.sp(h, h.speed), 0);
        continue;
      }
      if (h.state === "food") (h.state = "back"), (h.food = -1);
      const on = { x: B.post[0] + Math.cos(h.angle) * ring, y: B.post[1] + Math.sin(h.angle) * ring };
      if (h.state === "back") {
        // Back to the ring, at the nearest point of it.
        h.angle = Math.atan2(h.y - B.post[1], h.x - B.post[0]);
        const to = { x: B.post[0] + Math.cos(h.angle) * ring, y: B.post[1] + Math.sin(h.angle) * ring };
        if (Math.hypot(to.x - h.x, to.y - h.y) <= h.speed) (h.x = to.x), (h.y = to.y), (h.state = "ring");
        else this.walk(h, to, this.sp(h, h.speed), 0);
        continue;
      }
      // On the ring: round it, and out or in with the glow.
      h.angle += (this.sp(h, h.speed)) / ring;
      const to = { x: B.post[0] + Math.cos(h.angle) * ring, y: B.post[1] + Math.sin(h.angle) * ring };
      h.face = Math.atan2(to.y - h.y, to.x - h.x);
      const d = Math.hypot(to.x - h.x, to.y - h.y), k = Math.min(d, Math.max(h.speed * 2, 0.5));
      if (d > 0) (h.x += ((to.x - h.x) / d) * k), (h.y += ((to.y - h.y) / d) * k);
      void on;
    }
    // In one's path: knocked down (its path is drawn; his light is not taken). A hunting one's body is only in his way.
    for (const h of this.hungry) {
      const d = Math.hypot(me.x - h.x, me.y - h.y);
      if (d > H.body) continue;
      if (h.state === "hunt") {
        const r = this.rook();
        r.pos = pt(before.x, before.y);
        if (r.action.kind === "walk") r.action = { kind: "idle" };
        continue;
      }
      return this.lose("knocked");
    }
  }

  /** Where one walking back goes: from where it is to the nearest point of the ring (drawn on the ground as the ring's path is). */
  private wayBack(h: Hungry) {
    const r = this.ringR(), a = Math.atan2(h.y - B.post[1], h.x - B.post[0]), r2 = (n: number) => Math.round(n * 100) / 100;
    return { x0: r2(h.x), y0: r2(h.y), x1: r2(B.post[0] + Math.cos(a) * r), y1: r2(B.post[1] + Math.sin(a) * r) };
  }

  /** A pace, with the step each meal adds, never past the limit (Ladi, 31 Dec: small step, limited). */
  private sp(h: Hungry, base: number) {
    return Math.min(Math.max(base, B.hungry.cap), base + h.meals * B.hungry.faster);
  }

  private walk(h: Hungry, to: XY, speed: number, stopAt: number) {
    const dx = to.x - h.x, dy = to.y - h.y, d = Math.hypot(dx, dy);
    if (d <= stopAt + 0.01) return;
    h.face = Math.atan2(dy, dx);
    const k = Math.min(speed, d - stopAt);
    (h.x += (dx / d) * k), (h.y += (dy / d) * k);
  }

  /** The road's eye (run 4's): near him and facing him it stands and turns, then holds; only a held tick with him in its cone has him. */
  private look(h: Hungry): "caught" | "looking" | "free" {
    const E = B.hungry.eye, me = this.rook().pos, dMe = Math.hypot(me.x - h.x, me.y - h.y) - B.hungry.size / 2;
    const off = () => wrap(Math.atan2(me.y - h.y, me.x - h.x) - h.face);
    if (h.eye < 0) {
      if (dMe > E.range || Math.abs(off()) > (E.aim * Math.PI) / 180) return "free";
      h.eye = 0;
    }
    h.eye++;
    const tn = (E.track * Math.PI) / 180, a = off();
    h.face += Math.abs(a) <= tn ? a : Math.sign(a) * tn;
    if (h.eye <= E.ticks) return "looking";
    if (h.eye > E.ticks + E.hold) return (h.eye = -1), "free";
    return Math.abs(off()) <= (E.cone * Math.PI) / 180 && dMe <= E.range + E.slack ? "caught" : "looking";
  }

  // ------------------------------------------------------------------ the cold and the nightshades (the road's)

  private placeShade(): XY {
    const me = this.rook().pos, S = B.shades;
    for (let k = 0; k < 60; k++) {
      const q = this.field[Math.floor(this.rand() * this.field.length)]!;
      const d = Math.hypot(q.x - me.x, q.y - me.y);
      if (d >= S.near && d <= S.far && !this.inLight(q, 1) && !this.inGlow(q)) return { x: q.x, y: q.y };
    }
    const q = this.field[Math.floor(this.rand() * this.field.length)]!;
    return { x: q.x, y: q.y };
  }
  private addShade(still: number) {
    this.shades.push({ id: this.nextShade++, ...this.placeShade(), next: this.game.tick + still, on: false, grip: 0, gone: -1 });
  }

  /** Lit by something that stays: a woken light, a lit post, the beacon's glow, the city's edge (not his lantern). */
  private stillLit(p: XY) {
    if (this.world().some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= q.r)) return true;
    return this.live().some((w) => {
      const q = this.at(w.id);
      return Math.hypot(q.x - p.x, q.y - p.y) <= B.glow;
    });
  }

  private hunt() {
    const g = this.game, S = B.shades, me = this.rook(), lit = this.inLight(me.pos), still = this.stillLit(me.pos);
    for (const s of this.shades) {
      if (s.gone >= 0) {
        if (g.tick >= s.gone) Object.assign(s, this.placeShade(), { gone: -1, on: false, next: g.tick + 1 });
        continue;
      }
      // Light snuffs them (the gameplay thread, 31 Dec): one on him is gone the moment he steps onto lit ground.
      if (this.inLight(s, -0.5) || this.inGlow(s) || (s.on && still)) {
        this.snuffed = { tick: g.tick, x: s.x, y: s.y };
        (s.gone = g.tick + secs(S.back)), (s.on = false);
        continue;
      }
      const dx = me.pos.x - s.x, dy = me.pos.y - s.y, d = Math.hypot(dx, dy);
      if (!lit && d <= S.hold1) {
        if (!s.on) (s.on = true), (s.grip = S.again), (this.marked = g.tick);
        else if (--s.grip <= 0) (s.grip = S.again), (this.marked = g.tick);
        continue;
      }
      if (d > S.free) s.on = false;
      if (d > S.far + 6) {
        Object.assign(s, this.placeShade(), { on: false, next: g.tick + 2 });
        continue;
      }
      if (g.tick < s.next) continue;
      s.next = g.tick + S.hold[0] + Math.floor(this.rand() * (S.hold[1] - S.hold[0] + 1));
      const step = Math.min(S.jump[0] + Math.floor(this.rand() * (S.jump[1] - S.jump[0] + 1)), Math.max(0, d - 0.9));
      const a0 = Math.atan2(dy, dx);
      for (const da of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5]) {
        let k = step, moved = false;
        for (; k > 0.2; k -= 0.5) {
          const nx = s.x + Math.cos(a0 + da) * k, ny = s.y + Math.sin(a0 + da) * k;
          // The nightshades keep off the hungry ones' ground [D, mine]: the gathering's dark has only the cold.
          if (!this.inLight({ x: nx, y: ny }) && !this.inGlow({ x: nx, y: ny }) && !inGathering({ x: nx, y: ny })) {
            (s.x = nx), (s.y = ny), (moved = true);
            break;
          }
        }
        if (moved) break;
      }
    }
  }

  /** The dark is cold [L]: off lit ground his warmth goes in 6 s, faster for each nightshade on him; lit, it comes back. */
  /**
   * The lantern is always seen (Ladi's lantern rule). On the road nothing answers it at once, so the meter fills while it is open
   * (not in the gathering, where a hungry one its beam falls on answers it). Full: for a moment something is seen coming, then
   * it walks in from the dark and comes for him; if it reaches him, he is back at the last lit post [B].
   */
  private attend() {
    const g = this.game, me = this.rook().pos;
    if (!inGathering(me)) {
      this.darkNow = this.inLight(me) ? 0 : this.darkNow + 1;
      this.darkMost = Math.max(this.darkMost, this.darkNow);
    } else this.darkNow = 0;
    if (this.seen.step(g.tick, this.shard, inGathering(me))) this.mark("seen-full");
    if (!this.seen.comes(g.tick)) return;
    // Sapped and in the gathering, where the cold can't reach him: his light comes back at the gathering's fire, where it can be
    // seen to (the gameplay thread, 31 Dec: the hint's "another light source" coming true), and they are gone. Off the road
    // they don't follow him.
    if (inGathering(me)) {
      if (this.herd.sapped < 0) return;
      if (this.inGlow(me)) return void (this.herdGone(), this.mark("gathering-back"));
      return void this.herd.step(g.tick);
    }
    this.mark("comer");
    if (this.herd.step(g.tick)) {
      this.sapped++;
      this.shard = false;
      this.mark("sapped");
    }
  }

  /** How far p is out of every light (tiles past the nearest pool's edge; below 0 inside one). */
  private darkness(p: XY) {
    const me = this.rook().pos;
    let d = Math.min(...this.world().map((q) => Math.hypot(p.x - q.x, p.y - q.y) - q.r));
    if (this.shard) d = Math.min(d, Math.hypot(p.x - me.x, p.y - me.y) - B.shard.pool);
    for (const w of this.live()) {
      const q = this.at(w.id);
      d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y) - B.glow);
    }
    return d;
  }

  /** One of them ate a road light: gone until the cold sends him back. */
  private eatLight(id: number) {
    const g = this.game, w = g.wisps[id]!, me = this.rook();
    if (me.action.kind === "staff" && me.action.wisp === id) me.action = { kind: "idle" };
    (w.target = null), (w.holder = null);
    g.away.set(id, 1e9);
    this.flights.delete(id);
    this.eatenLights.add(id);
    this.mark("ate");
  }

  /** The offspring gone: his light his again, the meter empty, and the road lights they ate asleep where they began. */
  private herdGone() {
    const g = this.game;
    for (const id of this.eatenLights) {
      const [x, y] = [...ROAD_LIGHTS, ...GATHER_LIGHTS][id]!, w = g.wisps[id]!;
      w.pos = w.prev = pt(x, y);
      (w.target = null), (w.holder = null);
      g.away.set(id, 1e9);
      this.sleeping.set(id, w.pos);
    }
    this.eatenLights.clear();
    this.seen.reset();
    this.herd.reset();
  }

  private chill() {
    const C = B.cold, per = TICK_MS / 1000, me = this.rook().pos;
    // No cold on the gathering's ground (the gameplay thread, 31 Dec): the hungry ones are the only danger there.
    if (inGathering(me) || this.inLight(me) || this.inGlow(me)) return void (this.warmth = Math.min(1, this.warmth + per / C.warm));
    const on = this.shades.filter((s) => s.gone < 0 && s.on).length;
    this.warmth = Math.max(0, this.warmth - per / C.alone - (on * per) / C.perShade);
    if (this.hintAt < 0 && this.warmth <= C.hint) this.hintAt = this.game.tick;
    if (this.warmth <= 0) this.lose("cold");
  }

  // ------------------------------------------------------------------ views

  private pools(): { x: number; y: number; r: number }[] {
    const me = this.rook().pos, f = this.facing(), fl = Math.hypot(f.x, f.y) || 1;
    const first = [{ x: B.post[0], y: B.post[1], r: this.glow + (this.game.tick < this.flareUntil ? 1 : 0) }, { x: me.x, y: me.y, r: this.shard ? B.shard.pool : 0.6 }];
    // The beam: pools along the way he faces.
    if (this.shard) for (const [k, r] of [[2.5, 1.3], [4.5, 1.8], [6.5, 2.3]] as const) first.push({ x: me.x + (f.x / fl) * k, y: me.y + (f.y / fl) * k, r });
    const rest = [
      CITY_EDGE,
      ...B.posts.flatMap(([x, y], i) => (this.lit[i] ? [{ x, y, r: B.postGlow }] : [])),
      ...this.live().map((w) => ({ ...this.at(w.id), r: B.glow })),
      ...CITY_LAMPS,
    ].sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    return [...first, ...rest].slice(0, 16);
  }

  private beaconView(): BeaconView {
    const g = this.game, H = B.hungry;
    return {
      shard: { shown: this.shard, ...(this.herd.sapped >= 0 ? { sapped: this.herd.sapped } : {}) },
      warmth: Math.round(this.warmth * 100) / 100,
      ...(!inGathering(this.rook().pos) || this.seen.level > 0 ? { attention: Math.round(this.seen.level * 100) / 100 } : {}),
      ...(this.seen.fullAt >= 0 ? { coming: { out: this.herd.list.length > 0 } } : {}),
      fire: { glow: Math.round(this.glow * 10) / 10, level: this.level(), of: B.fire.most, steady: B.fire.steady, high: B.fire.high, ...(g.tick < this.flareUntil ? { flare: true as const } : {}) },
      ring: { x: B.post[0], y: B.post[1], r: Math.round(this.ringR() * 10) / 10, ...(this.ringGlow < this.glow ? { next: Math.round(this.ringR(this.glow) * 10) / 10 } : {}) },
      post: { x: B.post[0], y: B.post[1] },
      posts: B.posts.map(([x, y], i) => ({ x, y, lit: this.lit[i]! })),
      feeds: this.feeds,
      ...(this.fed >= 0 ? { fed: true as const } : {}),
      ...(this.hintAt >= 0 ? { hint: this.hintAt } : {}),
      ...(this.lost ? { lost: this.lost.why } : {}),
      ...(this.leftAt !== null ? { left: { glow: Math.round(this.leftAt * 10) / 10, level: this.level(this.leftAt), posts: [...this.lit] } } : {}),
      ...(this.end ? { end: { at: this.end.at, ...(this.end.done ? { done: true as const } : {}) } } : {}),
      hungry: this.hungry.map((h) => ({ slot: h.slot, state: h.state, ...(h.state === "back" ? { back: this.wayBack(h) } : {}), ...(h.eye > 0 ? { eye: Math.min(1, Math.round((h.eye / H.eye.ticks) * 100) / 100), ...(h.eye > H.eye.ticks ? { gaze: true as const } : {}) } : {}) })),
    };
  }

  run1View() {
    const me = this.rook().pos, up = this.shades.filter((s) => s.gone < 0);
    return {
      banks: 1,
      of: 1,
      lit: 0,
      warmth: Math.ceil(this.warmth * 3),
      of3: 3,
      dark: !this.inLight(me) && !this.inGlow(me),
      shades: up.map((s) => ({ id: s.id, x: s.x, y: s.y, on: s.on })),
      near: Math.min(99, ...up.map((s) => Math.hypot(s.x - me.x, s.y - me.y))),
      ...(this.snuffed ? { snuffed: this.snuffed } : {}),
      ...(this.marked >= 0 ? { marked: this.marked } : {}),
      ...(this.lost ? { closing: this.lost.at } : {}),
      tries: this.losses.length,
    };
  }

  private dusk(): NonNullable<StoryView["dusk"]> {
    const H = B.hungry;
    const bodies = [
      ...this.hungry.map((h) => ({ slot: h.slot, x: h.x, y: h.y, face: h.face, size: H.size, ...(h.state === "eat" ? { eating: true as const, meal: mealLeft(h.until, this.game.tick, secs(MEAL.secs)) } : {}), ...(h.eye > 0 ? { eye: Math.min(1, Math.round((h.eye / H.eye.ticks) * 100) / 100), ...(h.eye > H.eye.ticks ? { gaze: true as const } : {}) } : {}) })),
      // The full ones, asleep at the post's foot (crouched, as one eating); awake when the fire is out.
      ...B.full.map(([x, y], i) => ({ slot: H.count + i, x, y, face: Math.atan2(B.post[1] - y, B.post[0] - x) + Math.PI, size: H.size + 1, ...(this.fullAwake ? {} : { eating: true as const }) })),
    ];
    // The full meter's offspring after the gathering's own bodies.
    return { pools: this.pools(), sky: 0.16, herdOf: H.count + B.full.length + ROADWALK.herd.most, herd: [...bodies, ...this.herd.view(H.count + B.full.length)] };
  }

  storyView(): StoryView {
    return { run: B.title, movement: 0, title: B.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1: this.run1View(), dusk: this.dusk(), beacon: this.beaconView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: B.shrine,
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

  /** The debug menu: start again; skip the road (every post lit, him at the gathering's edge); bring the fire to steady. */
  debug(cmd: string) {
    if (cmd === "restart") return this.start();
    if (cmd === "meal") return void ((MEAL.on = !MEAL.on), this.start());
    if (cmd === "road") {
      this.lit = B.posts.map(() => true);
      this.put([B.road.x1 - 2, B.road.mid]);
      return this.broadcast();
    }
    if (cmd === "steady") {
      this.glow = this.atFeed = this.ringGlow = B.fire.steady + 0.5;
      if (this.fed < 0) (this.fed = this.game.tick), this.mark("steady");
      return this.broadcast();
    }
  }
}
