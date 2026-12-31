// Arc 1 Part 3, the night's third fight: the crossing (engine/crossing.ts has the board and every dial). A rough on a plain board,
// stand-in looks, no final lines.
//
// The two offspring turn for the lift [L card, 30 Dec 5:23 PM] and cross the long street west, eating door-lights on the way. A
// door-light holds one while it eats (a full one longer than a low one); drained, it gutters, and dies unless he feeds it a light
// from the gutter. He lures them east one at a time with his open lantern (show, hide and walk), out past the outer lamps into the
// dark strip, where with his lantern shut the beacon's glow or a lit post turns it home. Lost only when one reaches the small gate,
// or when one has him, and that only after its turn and held gaze [L, 30 Dec 7:06 PM]. Won when both are gone to the beacon.
//
// What the day hands it (helped places, the fire, the posts) is set by the testing panel in the rough.

import { Board, Mover, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { CROSSING, DOOR_LIGHTS, GUTTER_LIGHTS, NO_DAY, PLACES, freeAt, quarterAt, startsFull, type CrossDay, type PlaceId } from "../engine/crossing.js";
import { MEAL, mealLeft } from "../engine/meal.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const C = CROSSING, O = CROSSING.offspring;
const ROOK_ID = 1;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const MID = 9.5;

type XY = { x: number; y: number };
/** Why a try was lost: one reached the small gate, or one had him (after its turn and gaze). */
export type CrossLoss = "gate" | "caught";

interface Door {
  x: number;
  y: number;
  /** 0 to 1: what is left to eat (a full one starts at 1, a low one at low/full). */
  level: number;
  state: "burn" | "gutter" | "dead";
  /** When it began to gutter, and until when it flares (a fed light). */
  since: number;
  flare: number;
}

interface Offspring {
  slot: number;
  x: number;
  y: number;
  face: number;
  /** Not come yet (`wait`), crossing west, going for food, eating a door-light, hunting him, standing where it lost him, drawn off
   *  by the hunters, turning for the beacon, walking home, gone. */
  state: "wait" | "west" | "food" | "eat" | "hunt" | "lost" | "off" | "turn" | "home" | "gone";
  /** The door-light (its index) or loose light (wisp id, + 1000) it goes for or eats; -1 none. */
  target: number;
  eye: number;
  /** Until when it stands (lost, turning) or is away (off). */
  until: number;
  /** The opening of his lantern it last hunted him on: it won't turn on him again until he shuts it and opens it again. */
  hunted: number;
  /** Door-lights eaten down and loose lights eaten (each adds `perMeal` to its paces while `meals` is on). */
  meals: number;
}

export interface CrossBotView {
  tick: number;
  rook: XY;
  lantern: boolean;
  warmth: number;
  freeAt: number;
  doors: { i: number; x: number; y: number; state: Door["state"]; level: number; flare: boolean; eaten: boolean }[];
  sleeping: { id: number; x: number; y: number }[];
  lights: { id: number; x: number; y: number; held: boolean; flying: boolean }[];
  offs: { slot: number; x: number; y: number; state: Offspring["state"]; eye: number; target: number }[];
  lost: CrossLoss | null;
  losses: CrossLoss[];
  end: boolean;
}

export type CrossAct = { to?: XY; pull?: number; push?: number; lantern?: boolean } | null;

export interface CrossingView {
  doors: { x: number; y: number; state: Door["state"]; level: number; flare?: true; q: string }[];
  alive: number;
  of: number;
  /** The quarter he is in, by name. */
  where: string;
  shard: { shown: boolean };
  warmth: number;
  /** How many are gone to the beacon, of two. */
  gone: number;
  /** Where one has to be taken, past the lamps (x on the board, and tiles past the lamps). */
  freeAt: number;
  day: CrossDay;
  thought?: string;
  tries: number;
  lost?: CrossLoss;
  end?: { at: number; done?: true; alive: number };
}

export class CrossingRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  day: CrossDay = structuredClone(NO_DAY);
  private lantern = false;
  /** Ladi's small step a meal, limited (31 Dec). On; the testing panel's "meals" turns it off to compare. */
  meals = true;
  /** The meal step and cap in use (the engine's by default; the tests try others). */
  perMeal: number = O.perMeal;
  mealCap: number = O.mealCap;
  private warmth = 1;
  private sleeping = new Map<number, Pt>();
  private flights = new Map<number, { x: number; y: number; dx: number; dy: number; left: number }>();
  private doors: Door[] = [];
  private off: Offspring[] = [];
  private huntersDone = false;
  /** Each opening of his lantern, counted: one hunt for each (the gameplay thread, 31 Dec). */
  private opening = 0;
  private thought = -1;
  private lost: { at: number; why: CrossLoss } | null = null;
  readonly losses: CrossLoss[] = [];
  /** Each loss's where and when, for the stand-in's report: the offspring's x when it was lost. */
  readonly lossAt: { why: CrossLoss; tick: number; x: number }[] = [];
  private end: { at: number; done?: true } | null = null;
  /** Each mark's first tick on this try. */
  readonly times: Partial<Record<string, number>> = {};
  /** The nearest the gate either came on this try (x of its west edge). */
  nearest = 999;
  /** Ticks into this try. */
  private t0 = 0;
  bot: ((v: CrossBotView) => CrossAct) | null = null;
  readonly run = "crossing";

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
      if (msg.shard) this.setLantern(!this.lantern);
      return;
    }
    if (msg.t !== "act") return;
    const g = this.game;
    if (msg.toggleMode) g.command(ROOK_ID, { toggleMode: true });
    const action = cleanAction(msg.action, g);
    if (!action) return;
    const mode = msg.toggleMode ? (this.rook().mode === "pull" ? "push" : "pull") : this.rook().mode;
    // A light being eaten is held where it is (MEAL): the staff can't take it.
    if (action.kind === "staff" && this.eaten(action.wisp)) return;
    if (action.kind === "staff" && mode === "push") return void this.push(action.wisp);
    g.command(ROOK_ID, { action });
  }

  /** The fight from its start, with the day as the panel has it. */
  start() {
    this.s = this.seed() || 1;
    const shrine = shrineById(C.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    this.game = new Game({ ...shrine, board }, [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }], this.s, [GUTTER_LIGHTS.length, 0], { roundTicks: 1e9 });
    // No bank here: the board's middle is moved off open ground, where it would hold a light still (engine/board.ts).
    buryBank(this.game.board);
    const g = this.game;
    g.pullReach = C.pullReach;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    this.sleeping.clear();
    this.flights.clear();
    g.wisps.forEach((w, i) => {
      const [x, y] = GUTTER_LIGHTS[i]!;
      w.pos = w.prev = pt(x, y);
      (w.target = null), (w.holder = null);
      g.away.set(w.id, 1e9);
      g.noBank.add(w.id);
      this.sleeping.set(w.id, w.pos);
    });
    const full = startsFull(this.day);
    this.doors = DOOR_LIGHTS.map((d, i) => ({ x: d.x, y: d.y, level: full[i] ? 1 : C.door.low / C.door.full, state: "burn", since: -1, flare: -1 }));
    this.leftover.clear();
    this.off = O.starts.map(([x, y], slot) => ({ slot, x, y, face: Math.PI, state: slot === 0 ? "west" : "wait", target: -1, eye: -1, until: 0, hunted: -1, meals: 0 }));
    this.huntersDone = false;
    this.thought = -1;
    this.lantern = false;
    this.warmth = 1;
    this.lost = null;
    this.end = null;
    this.nearest = 999;
    this.t0 = g.tick;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.put(C.start);
    this.mark("start");
    this.broadcast();
  }

  /** The panel: set one thing the day hands over, and start again from the top. */
  /** What the town hands the night (engine/town.ts: crossDay), set before he connects. */
  preset(d: CrossDay) {
    this.day = { ...d, helped: { ...d.helped }, posts: [...d.posts] as [boolean, boolean] };
  }

  setDay(d: Omit<Partial<CrossDay>, "helped"> & { helped?: Partial<Record<PlaceId, boolean>> }) {
    this.day = { ...this.day, ...d, helped: { ...this.day.helped, ...(d.helped ?? {}) } };
    this.losses.length = 0;
    this.lossAt.length = 0;
    this.start();
  }

  private playing() {
    return !!this.game && !this.end && !this.lost;
  }

  onTick() {
    const g = this.game;
    if (!g || this.end?.done) return;
    if (this.end) {
      g.tick++;
      if (g.tick - this.end.at >= secs(C.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.lost) {
      g.tick++;
      if (g.tick - this.lost.at >= secs(C.lost)) this.start();
      return this.broadcast();
    }
    this.drive();
    const before = { ...this.rook().pos };
    g.step();
    this.flight();
    this.wake();
    this.banks();
    this.doorStep();
    this.offStep(before);
    if (!this.lost) this.chill();
    if (!this.lost && this.off.every((o) => o.state === "gone")) (this.end = { at: g.tick }), this.mark("end"), (this.rook().action = { kind: "idle" });
    this.broadcast();
  }

  private lose(why: CrossLoss, x: number) {
    if (this.lost || this.end) return;
    this.lost = { at: this.game.tick, why };
    this.losses.push(why);
    this.lossAt.push({ why, tick: this.game.tick - this.t0, x: Math.round(x) });
    this.mark(`lost-${why}`);
    this.rook().action = { kind: "idle" };
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView());
    if (!a) return;
    if (a.lantern !== undefined && a.lantern !== this.lantern) this.setLantern(a.lantern);
    if (a.push !== undefined) this.push(a.push);
    else if (a.pull !== undefined && !this.eaten(a.pull)) this.game.command(ROOK_ID, { action: { kind: "staff", wisp: a.pull }, ...(this.rook().mode !== "pull" ? { toggleMode: true } : {}) });
    else if (a.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): CrossBotView {
    const g = this.game;
    return {
      tick: g.tick - this.t0,
      rook: { ...this.rook().pos },
      lantern: this.lantern,
      warmth: this.warmth,
      freeAt: freeAt(this.day),
      doors: this.doors.map((d, i) => ({ i, x: d.x, y: d.y, state: d.state, level: d.level, flare: g.tick < d.flare, eaten: this.off.some((o) => o.state === "eat" && o.target === i) })),
      sleeping: [...this.sleeping].map(([id, p]) => ({ id, x: p.x, y: p.y })),
      lights: this.live().map((w) => {
        const f = this.flights.get(w.id);
        return { id: w.id, x: f ? f.x : w.pos.x, y: f ? f.y : w.pos.y, held: this.held(w.id), flying: !!f };
      }),
      offs: this.off.map((o) => ({ slot: o.slot, x: o.x, y: o.y, state: o.state, eye: o.eye, target: o.target })),
      lost: this.lost?.why ?? null,
      losses: [...this.losses],
      end: !!this.end,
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
  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }
  /** A loose light one of them is eating now (MEAL). */
  private eaten(id: number) {
    return this.off.some((o) => o.state === "eat" && o.target === id + 1000);
  }
  /** What is left of a meal of a loose light it was made to leave (ticks), by light (as in the hall). */
  private leftover = new Map<number, number>();
  private leaveMeal(o: Offspring) {
    if (o.state === "eat" && o.target >= 1000) this.leftover.set(o.target - 1000, Math.max(1, o.until - this.game.tick));
  }
  /** With MEAL on, the food each free one goes for this tick (by slot): one going for food keeps to it while it can sense it,
   *  and the rest are matched nearest pair first. */
  private claims = new Map<number, number>();
  private claim() {
    const g = this.game, out = new Map<number, number>(), taken = new Set<number>();
    const free = this.off.filter((o) => o.state === "west" || o.state === "food" || (o.state === "eat" && o.target >= 1000));
    const opts = (o: Offspring) => {
      const ahead = (x: number) => x <= o.x + 1;
      // A door's call comes first (as before), then loose lights and burning door-lights by distance.
      const flares = this.doors.map((d, i) => ({ i, d: Math.hypot(d.x - o.x, d.y - o.y) - 1000 })).filter(({ i, d }) => g.tick < this.doors[i]!.flare && d + 1000 <= O.call);
      const loose = this.live().map((w) => ({ i: w.id + 1000, p: this.at(w.id) })).filter(({ p }) => ahead(p.x) && Math.hypot(p.x - o.x, p.y - o.y) <= O.smell).map(({ i, p }) => ({ i, d: Math.hypot(p.x - o.x, p.y - o.y) }));
      const doors = this.doors.map((d, i) => ({ i, d, far: Math.hypot(d.x - o.x, d.y - o.y) })).filter(({ d, far }) => d.state === "burn" && ahead(d.x) && far <= O.smell).map(({ i, far }) => ({ i, d: far }));
      return [...flares, ...loose, ...doors];
    };
    // Keeping to it: an eater keeps its light; one going for food keeps it while it is still there to sense.
    for (const o of free) {
      if (o.state === "eat") (out.set(o.slot, o.target), taken.add(o.target));
      else if (o.state === "food" && o.target >= 0 && !taken.has(o.target)) {
        // (A door's call still comes first, as before: it turns one that is on its way to other food.)
        const q = opts(o), kept = q.find((x) => x.i === o.target);
        if (kept && !q.some((x) => x.d < 0 && x.i !== o.target)) (out.set(o.slot, o.target), taken.add(o.target));
      }
    }
    const pairs = free.filter((o) => !out.has(o.slot)).flatMap((o) => opts(o).map((q) => ({ slot: o.slot, i: q.i, d: q.d })));
    pairs.sort((a, b) => a.d - b.d);
    for (const q of pairs) if (!out.has(q.slot) && !taken.has(q.i)) (out.set(q.slot, q.i), taken.add(q.i));
    this.claims = out;
  }
  private held(id: number) {
    const a = this.rook().action;
    return a.kind === "staff" && a.wisp === id;
  }
  private mark(k: string) {
    if (this.times[k] === undefined) this.times[k] = this.game.tick - this.t0;
  }
  private at(id: number): XY {
    const f = this.flights.get(id), w = this.game.wisps[id]!;
    return f ? { x: f.x, y: f.y } : w.pos;
  }
  private facing(): XY {
    const f = this.rook().facing;
    return f.x || f.y ? { x: f.x, y: f.y } : { x: -1, y: 0 };
  }
  private setLantern(open: boolean) {
    if (open && !this.lantern) this.opening++;
    this.lantern = open;
    if (open) this.mark("lantern");
  }
  private doorR(d: Door) {
    return d.state === "dead" ? 0 : d.state === "gutter" ? 1 : 1.5 + 1.5 * d.level;
  }

  /** The lights that stay where they are: the lift, the outer lamps, the burning door-lights, the lit posts, the beacon's glow. */
  private world(): { x: number; y: number; r: number }[] {
    return [
      { x: C.lift.x, y: C.lift.y, r: C.lift.r },
      ...C.lamps.ys.map((y) => ({ x: C.lamps.x, y, r: C.lamps.r })),
      ...this.doors.filter((d) => d.state !== "dead").map((d) => ({ x: d.x, y: d.y, r: this.doorR(d) })),
      ...C.posts.flatMap(([x, y], i) => (this.day.posts[i] ? [{ x, y, r: C.postGlow }] : [])),
      { x: C.glow.x, y: C.glow.y, r: this.day.fire === "high" ? C.glow.high : C.glow.steady },
    ];
  }
  private inLight(p: XY) {
    const me = this.rook().pos;
    if (this.lantern && Math.hypot(p.x - me.x, p.y - me.y) <= C.lantern.pool) return true;
    if (this.world().some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= q.r)) return true;
    return this.live().some((w) => Math.hypot(this.at(w.id).x - p.x, this.at(w.id).y - p.y) <= C.lightGlow);
  }

  // ------------------------------------------------------------------ lights

  /** His open lantern by a sleeping light in the gutter wakes it, where it lies. */
  private wake() {
    if (!this.lantern) return;
    const g = this.game, me = this.rook().pos;
    for (const [id, p] of [...this.sleeping]) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > C.lantern.wake) continue;
      g.away.delete(id);
      const w = g.wisps[id]!;
      w.pos = w.prev = p;
      (w.target = null), (w.holder = null);
      this.sleeping.delete(id);
      this.mark("woke");
    }
  }

  /** A push: the light flies on from him; aimed near a door-light, to it. */
  private push(id: number) {
    const g = this.game, w = g.wisps[id], me = this.rook().pos;
    if (!w || g.away.has(id) || this.flights.has(id) || Math.hypot(w.pos.x - me.x, w.pos.y - me.y) > C.push.reach) return;
    let dx = w.pos.x - me.x, dy = w.pos.y - me.y;
    if (!dx && !dy) ({ x: dx, y: dy } = this.facing());
    const aim = (C.push.aim * Math.PI) / 180, a = Math.atan2(dy, dx);
    const to = this.doors
      .filter((d) => d.state !== "dead")
      .map((d) => ({ d, off: Math.abs(wrap(Math.atan2(d.y - w.pos.y, d.x - w.pos.x) - a)), far: Math.hypot(d.x - w.pos.x, d.y - w.pos.y) }))
      .filter((q) => q.off <= aim && q.far <= C.push.far)
      .sort((p, q) => p.far - q.far)[0];
    if (to) (dx = to.d.x - w.pos.x), (dy = to.d.y - w.pos.y);
    const d = Math.hypot(dx, dy) || 1;
    this.flights.set(id, { x: w.pos.x, y: w.pos.y, dx: dx / d, dy: dy / d, left: C.push.far });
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
      let go = Math.min(C.push.speed, f.left), stopped = false;
      while (go > 0 && !stopped) {
        const k = Math.min(0.5, go), nx = f.x + f.dx * k, ny = f.y + f.dy * k, q = pt(Math.round(nx), Math.round(ny));
        if (!b.inside(q) || !b.passable(q, Mover.Wisp)) stopped = true;
        else (f.x = nx), (f.y = ny), (go -= k), (f.left -= k);
        if (this.bankAt({ x: f.x, y: f.y }) !== null) break;
      }
      w.prev = w.pos;
      w.pos = pt(Math.round(f.x), Math.round(f.y));
      if (stopped || f.left <= 0) this.flights.delete(id);
    }
  }

  private bankAt(p: XY): number | null {
    const i = this.doors.findIndex((d) => d.state !== "dead" && Math.hypot(p.x - d.x, p.y - d.y) <= C.bank);
    return i >= 0 ? i : null;
  }

  /** A light at a door-light that still burns or gutters feeds it: full again, and it flares. */
  private banks() {
    const g = this.game;
    for (const w of this.live()) {
      const i = this.bankAt(this.at(w.id));
      if (i === null) continue;
      g.away.set(w.id, 1e9);
      this.flights.delete(w.id);
      if (this.held(w.id)) this.rook().action = { kind: "idle" };
      const d = this.doors[i]!;
      Object.assign(d, { level: 1, state: "burn", since: -1, flare: g.tick + C.door.flare });
      this.mark("fed");
    }
  }

  /** Eaten down, a door-light gutters; guttering, it dies unless fed. */
  private doorStep() {
    const g = this.game, per = TICK_MS / 1000 / C.door.full;
    this.doors.forEach((d, i) => {
      if (d.state === "gutter" && g.tick - d.since >= secs(C.door.gutter)) (d.state = "dead"), this.mark("dead");
      if (d.state !== "burn") return;
      const eaters = this.off.filter((o) => o.state === "eat" && o.target === i);
      if (!eaters.length) return;
      d.level = Math.max(0, d.level - per * eaters.length);
      if (d.level > 0) return;
      (d.state = "gutter"), (d.since = g.tick);
      for (const o of eaters) {
        (o.state = "west"), (o.target = -1), o.meals++;
        // Rook's thought, the first time one leaves a door-light that still burns (guttering).
        if (this.thought < 0) (this.thought = g.tick), this.say("Rook", C.thought);
      }
    });
  }

  // ------------------------------------------------------------------ the offspring

  /** A pace, with what its meals add while `meals` is on. */
  private sp(o: Offspring, base: number) {
    if (!this.meals) return base;
    const v = base + this.perMeal * o.meals;
    return this.mealCap > 0 ? Math.min(this.mealCap, Math.max(base, v)) : v;
  }

  private walk(o: Offspring, to: XY, speed: number, stopAt: number) {
    const dx = to.x - o.x, dy = to.y - o.y, d = Math.hypot(dx, dy);
    if (d <= stopAt + 0.01) return;
    o.face = Math.atan2(dy, dx);
    const k = Math.min(speed, d - stopAt);
    (o.x += (dx / d) * k), (o.y = Math.min(C.h - 1 - O.size / 2, Math.max(1 + O.size / 2, o.y + (dy / d) * k)));
  }

  /** The road's eye: near him and facing him it stands and turns, then holds; only a held tick with him in its cone has him. */
  private look(o: Offspring): "caught" | "looking" | "free" {
    const E = O.eye, me = this.rook().pos, dMe = Math.hypot(me.x - o.x, me.y - o.y) - O.size / 2;
    const off = () => wrap(Math.atan2(me.y - o.y, me.x - o.x) - o.face);
    if (o.eye < 0) {
      if (dMe > E.range || Math.abs(off()) > (E.aim * Math.PI) / 180) return "free";
      o.eye = 0;
    }
    o.eye++;
    const tn = (E.track * Math.PI) / 180, a = off();
    o.face += Math.abs(a) <= tn ? a : Math.sign(a) * tn;
    if (o.eye <= E.ticks) return "looking";
    if (o.eye > E.ticks + E.hold) return (o.eye = -1), "free";
    return Math.abs(off()) <= (E.cone * Math.PI) / 180 && dMe <= E.range + E.slack ? "caught" : "looking";
  }

  /** What it would go for: a fed light's flare within call (even east), else the nearest burning door-light or loose light within
   *  smell, west of it or beside it, that the other isn't eating. */
  private food(o: Offspring): number {
    const g = this.game;
    if (MEAL.on) return this.claims.get(o.slot) ?? -1;
    const taken = (i: number) => this.off.some((q) => q !== o && (q.state === "eat" || q.state === "food") && q.target === i);
    const flare = this.doors
      .map((d, i) => ({ i, d: Math.hypot(d.x - o.x, d.y - o.y) }))
      .filter(({ i, d }) => g.tick < this.doors[i]!.flare && d <= O.call && !taken(i))
      .sort((a, b) => a.d - b.d)[0];
    if (flare) return flare.i;
    const ahead = (x: number) => x <= o.x + 1;
    const loose = this.live()
      .map((w) => ({ i: w.id + 1000, p: this.at(w.id) }))
      .filter(({ i, p }) => ahead(p.x) && Math.hypot(p.x - o.x, p.y - o.y) <= O.smell && !taken(i))
      .map(({ i, p }) => ({ i, d: Math.hypot(p.x - o.x, p.y - o.y) }));
    const doors = this.doors
      .map((d, i) => ({ i, d, far: Math.hypot(d.x - o.x, d.y - o.y) }))
      .filter(({ i, d, far }) => d.state === "burn" && ahead(d.x) && far <= O.smell && !taken(i))
      .map(({ i, far }) => ({ i, d: far }));
    return [...loose, ...doors].sort((a, b) => a.d - b.d)[0]?.i ?? -1;
  }

  private offStep(before: Pt) {
    const g = this.game, me = this.rook().pos, free = freeAt(this.day);
    if (MEAL.on) this.claim();
    for (const o of this.off) {
      if (o.state === "gone") continue;
      if (o.state === "wait") {
        if (g.tick - this.t0 >= secs(O.after)) (o.state = "west"), this.mark("second");
        continue;
      }
      if (o.state === "off") {
        if (g.tick >= o.until) (o.state = "west"), this.mark("hunters-back");
        continue;
      }
      if (o.state === "turn") {
        // Its head turns for the beacon first, then it walks home.
        o.face += wrap(0 - o.face) * 0.5;
        if (g.tick >= o.until) o.state = "home";
        continue;
      }
      if (o.state === "home") {
        this.walk(o, { x: C.w + 6, y: MID }, this.sp(o, O.home), 0);
        if (o.x >= C.w + 3) (o.state = "gone"), this.mark(`gone-${o.slot}`), this.mark(`gone${this.off.filter((q) => q.state === "gone").length}`);
        continue;
      }
      // His open lantern near enough: it turns on him (it leaves what it was eating). One at a time [D]: while one hunts him the
      // other doesn't turn on him, and goes on eating its way west. One hunt for each opening of the lantern.
      const dMe = Math.hypot(me.x - o.x, me.y - o.y);
      if (this.lantern && o.state !== "hunt" && o.hunted !== this.opening && dMe <= O.see && !this.off.some((q) => q !== o && q.state === "hunt") && g.board.canSee(pt(Math.round(o.x), Math.round(o.y)), me)) this.leaveMeal(o), (o.state = "hunt"), (o.hunted = this.opening), (o.eye = -1), (o.target = -1), this.mark("lured");
      if (o.state === "hunt") {
        if (!this.lantern) {
          // Past the lamps and far enough out, with his lantern shut: the beacon's glow or a lit post is the brightest thing it sees.
          if (o.x >= free) (o.state = "turn"), (o.until = g.tick + O.turn), (o.eye = -1), this.mark("turned");
          else (o.state = "lost"), (o.until = g.tick + O.lose), (o.eye = -1);
          continue;
        }
        const seen = this.look(o);
        if (seen === "caught") return this.lose("caught", o.x);
        if (seen === "free") this.walk(o, me, this.sp(o, O.hunt), O.size / 2 + 0.6);
        continue;
      }
      if (o.state === "lost") {
        if (g.tick >= o.until) o.state = "west";
        continue;
      }
      if (o.state === "eat" && o.target >= 1000) {
        // A meal of a loose light (MEAL): it holds it there for the hall's time, and takes nothing else.
        const id = o.target - 1000;
        if (g.away.has(id)) (o.state = "west"), (o.target = -1);
        else if (g.tick < o.until) continue;
        else {
          g.away.set(id, 1e9);
          (o.state = "west"), (o.target = -1), o.meals++, this.mark("ate-loose");
          continue;
        }
      }
      if (o.state === "eat") {
        const d = this.doors[o.target];
        if (d && d.state === "burn") continue;
        (o.state = "west"), (o.target = -1);
      }
      // Drilled with the hunters: the first into their quarter is drawn off down a side street, once.
      if (this.day.helped.hunters && !this.huntersDone && quarterAt(o.x) === "hunters") {
        (this.huntersDone = true), (o.state = "off"), (o.until = g.tick + secs(C.hunters.draw)), (o.target = -1), this.mark("hunters");
        continue;
      }
      const f = this.food(o);
      if (f >= 1000) {
        const id = f - 1000, p = this.at(id);
        (o.state = "food"), (o.target = f);
        if (MEAL.on && Math.hypot(p.x - o.x, p.y - o.y) <= O.size / 2 + O.eatLoose) {
          const fl = this.flights.get(id);
          if (fl) {
            const w = g.wisps[id]!;
            (w.prev = w.pos), (w.pos = pt(Math.round(fl.x), Math.round(fl.y)));
            this.flights.delete(id);
          }
          if (this.held(id)) this.rook().action = { kind: "idle" };
          (o.state = "eat"), (o.until = g.tick + (this.leftover.get(id) ?? secs(MEAL.secs))), this.leftover.delete(id), this.mark("meal");
          o.face = Math.atan2(p.y - o.y, p.x - o.x);
        } else if (Math.hypot(p.x - o.x, p.y - o.y) <= O.size / 2 + O.eatLoose) {
          g.away.set(id, 1e9);
          this.flights.delete(id);
          if (this.held(id)) this.rook().action = { kind: "idle" };
          (o.state = "west"), (o.target = -1), o.meals++, this.mark("ate-loose");
        } else this.walk(o, p, this.sp(o, O.pace * 1.5), 0);
      } else if (f >= 0) {
        const d = this.doors[f]!;
        (o.state = "food"), (o.target = f);
        if (Math.hypot(d.x - o.x, d.y - o.y) <= O.size / 2 + O.reach) (o.state = "eat"), this.mark("eat");
        else this.walk(o, d, this.sp(o, O.pace * 1.5), O.size / 2 + O.reach - 0.2);
      } else {
        (o.state = "west"), (o.target = -1);
        this.walk(o, { x: o.x - 2, y: o.y + Math.sign(MID - o.y) * Math.min(1, Math.abs(MID - o.y)) }, this.sp(o, O.pace), 0);
      }
      this.nearest = Math.min(this.nearest, o.x - O.size / 2);
      if (o.x - O.size / 2 <= C.gate.x) return this.lose("gate", o.x);
    }
    // A hunting one's body is only in his way.
    for (const o of this.off) {
      if (o.state !== "hunt" || Math.hypot(me.x - o.x, me.y - o.y) > O.size / 2) continue;
      const r = this.rook();
      r.pos = pt(before.x, before.y);
      if (r.action.kind === "walk") r.action = { kind: "idle" };
    }
  }

  // ------------------------------------------------------------------ the cold

  /** In the dark strip, or by a dead door-light's foot, his warmth runs down; lit, it comes back. At none, his lantern opens. */
  private chill() {
    const per = TICK_MS / 1000, me = this.rook().pos;
    const cold = !this.inLight(me) && (me.x > C.lamps.x + C.lamps.r || this.doors.some((d) => d.state === "dead" && Math.hypot(me.x - d.x, me.y - d.y) <= C.door.cold));
    if (!cold) return void (this.warmth = Math.min(1, this.warmth + per / C.cold.warm));
    this.warmth = Math.max(0, this.warmth - per / C.cold.alone);
    if (this.warmth > 0) return;
    // Out of warmth: back to the outer lamps, lantern shut; the one he was leading turns west again.
    if (me.x > C.lamps.x) {
      this.put([C.lamps.x - 1, 10]);
      this.setLantern(false);
      for (const o of this.off) if (o.state === "hunt") (o.state = "lost"), (o.until = this.game.tick + O.lose), (o.eye = -1);
      this.mark("cold");
    }
  }

  // ------------------------------------------------------------------ views

  private say(who: string, text: string) {
    this.lines.push({ who, text });
  }

  private pools(): { x: number; y: number; r: number }[] {
    const me = this.rook().pos, g = this.game;
    return [
      ...this.world().map((q) => ({ ...q, r: q.r })),
      ...this.doors.flatMap((d) => (g.tick < d.flare ? [{ x: d.x, y: d.y, r: this.doorR(d) + 1 }] : [])),
      { x: me.x, y: me.y, r: this.lantern ? C.lantern.pool : 0.6 },
      ...this.live().map((w) => ({ ...this.at(w.id), r: C.lightGlow })),
      // The sleeping lights in the gutters: a faint glint each.
      ...[...this.sleeping.values()].map((p) => ({ x: p.x, y: p.y, r: 0.4 })),
    ];
  }

  private crossingView(): CrossingView {
    const g = this.game, alive = this.doors.filter((d) => d.state !== "dead").length;
    const q = quarterAt(this.rook().pos.x);
    return {
      doors: this.doors.map((d, i) => ({ x: d.x, y: d.y, state: d.state, level: Math.round(d.level * 100) / 100, ...(g.tick < d.flare ? { flare: true as const } : {}), q: DOOR_LIGHTS[i]!.q })),
      alive,
      of: this.doors.length,
      where: q ? C.quarters.find((k) => k.id === q)!.name : this.rook().pos.x > C.lamps.x ? "Past the outer lamps" : this.rook().pos.x <= C.gate.x ? "The lift's foot" : "By the house",
      shard: { shown: this.lantern },
      warmth: Math.round(this.warmth * 100) / 100,
      gone: this.off.filter((o) => o.state === "gone").length,
      freeAt: freeAt(this.day),
      day: structuredClone(this.day),
      ...(this.thought >= 0 && g.tick - this.thought < secs(6) ? { thought: C.thought } : {}),
      tries: this.losses.length,
      ...(this.lost ? { lost: this.lost.why } : {}),
      ...(this.end ? { end: { at: this.end.at, ...(this.end.done ? { done: true as const } : {}), alive } } : {}),
    };
  }

  storyView(): StoryView {
    const E = O.eye;
    const run1 = { banks: 0, of: 1, lit: 0, warmth: -1, of3: 1, dark: false, shades: [], near: 99, tries: this.losses.length };
    const herd = this.off
      .filter((o) => o.state !== "gone" && o.state !== "wait" && o.state !== "off")
      .map((o) => ({ slot: o.slot, x: o.x, y: o.y, face: o.face, size: O.size, ...(o.state === "eat" ? { eating: true as const } : {}), ...(o.state === "eat" && o.target >= 1000 ? { meal: mealLeft(o.until, this.game.tick, secs(MEAL.secs)) } : {}), ...(o.eye > 0 ? { eye: Math.min(1, Math.round((o.eye / E.ticks) * 100) / 100), ...(o.eye > E.ticks ? { gaze: true as const } : {}) } : {}) }));
    return { run: C.title, movement: 0, title: C.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1, dusk: { pools: this.pools(), sky: 0.12, herd, herdOf: this.off.length }, crossing: this.crossingView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: C.shrine,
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

  /** The testing panel and debug: `restart`, `fire:steady|high`, `post:0|1`, `help:<place>`, `help:all`, `help:none`, `end`. */
  debug(cmd: string) {
    if (cmd === "restart") return void (this.losses.length = 0, this.lossAt.length = 0, this.start());
    if (cmd === "meal") return void ((MEAL.on = !MEAL.on), (this.losses.length = 0), (this.lossAt.length = 0), this.start());
    if (cmd === "meals") return void ((this.meals = !this.meals), (this.losses.length = 0), (this.lossAt.length = 0), this.start());
    if (cmd === "fire:steady" || cmd === "fire:high") return this.setDay({ fire: cmd.slice(5) as CrossDay["fire"] });
    if (cmd.startsWith("post:")) {
      const i = Number(cmd.slice(5)), posts = [...this.day.posts] as [boolean, boolean];
      posts[i] = !posts[i];
      return this.setDay({ posts });
    }
    if (cmd === "help:all" || cmd === "help:none") return this.setDay({ helped: Object.fromEntries(PLACES.map((p) => [p, cmd === "help:all"])) as Record<PlaceId, boolean> });
    if (cmd.startsWith("help:")) {
      const p = cmd.slice(5) as PlaceId;
      if (PLACES.includes(p)) return this.setDay({ helped: { [p]: !this.day.helped[p] } });
    }
    if (cmd === "end") {
      for (const o of this.off) o.state = "gone";
    }
  }
}
