// Arc 1 Part 3, the night's second fight: the street outside the ranking house (engine/street-night.ts has the board and every
// dial). A rough on a plain board, stand-in looks, no final lines.
//
// His people, the ones he brought out of the hall, wait in a dark doorway on the street. One of the two offspring walks the street
// between them and the west end; within a few tiles of the doorway it sees them [L, 30 Dec 5:26 PM: one off the lens is faint,
// seen only from close by], turns, holds its gaze, and goes for them. Solenne comes in from the lift's side, all but spent, to a
// spot of her own, outside the ward's cone (her hold is light in use, and would flare the ward), and he lures the offspring to
// her with his open lantern, round the ward. She holds its eye for a while, and in that time his people cross behind it to the west end.
// Nightshades come to the doorway's dark and press a person: pressed long enough, the person shines, the ward sees them, and the
// guards take them. A lit light pulled through a nightshade clears it.
//
// Lost at once if it reaches a person, or him (each only after its turn and gaze); more than three taken starts it again too.

import { Board, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { MEAL, mealLeft } from "../engine/meal.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { STREET_DAY, STREET_LIGHTS, STREET_NIGHT, inDoorway, inWard, type StreetDay } from "../engine/street-night.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const S = STREET_NIGHT, O = STREET_NIGHT.offspring;
const ROOK_ID = 1, SOL_ID = 2, PEOPLE0 = 3;
const PLACES: XY[] = S.solenne.places.map(([x, y]) => ({ x, y }));
const ALLEY: XY = { x: S.people.to[0], y: S.people.to[1] };
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const DOOR = { x: S.doorway.x + (S.doorway.w - 1) / 2, y: S.h - 2.5 };

type XY = { x: number; y: number };
/** Why a try was lost: it reached one of his people, it had him (its held gaze), or more than three were taken. */
export type StreetLoss = "reached" | "caught" | "taken";

interface Person {
  i: number;
  x: number;
  y: number;
  state: "in" | "walk" | "safe" | "shine" | "taken";
  /** When it left the doorway (walk), or began to shine (shine). */
  at: number;
}
interface Shade {
  id: number;
  x: number;
  y: number;
  /** The person it presses, and for how many ticks so far. */
  on: number;
  press: number;
}
interface Offspring {
  x: number;
  y: number;
  face: number;
  state: "walk" | "turn" | "rush" | "hunt" | "lost" | "held" | "toher" | "food" | "eat";
  /** The person it saw (turn, rush), or the light it goes for or eats (food, eat; a wisp id), -1 none. */
  target: number;
  eye: number;
  until: number;
  to: XY;
  /** Let go by Solenne: walking back toward the doorway along his people's lane, at `back`. */
  back?: boolean;
  /** Lights it has eaten: each adds `perMeal` to its paces, up to `mealCap`. */
  meals: number;
}

export interface StreetBotView {
  tick: number;
  rook: XY;
  lantern: boolean;
  off: { x: number; y: number; state: Offspring["state"]; eye: number; target: number };
  /** The place she stands at or walks to (`spot`, its index `at`); `waiting` once her opening walk is done and she stands; her
   * `places`; `holding` while she holds its eye; `held` once a hold has ended; `holds` how many she has made. */
  solenne: { x: number; y: number; spot: XY; at: number; waiting: boolean; places: XY[]; holding: boolean; held: boolean; holds: number };
  people: { i: number; x: number; y: number; state: Person["state"] }[];
  shades: { id: number; x: number; y: number; on: number; press: number }[];
  sleeping: { id: number; x: number; y: number }[];
  lights: { id: number; x: number; y: number; held: boolean }[];
  lost: StreetLoss | null;
  losses: StreetLoss[];
  end: boolean;
}
export type StreetAct = { to?: XY; pull?: number; lantern?: boolean } | null;

export interface StreetNightView {
  shard: { shown: boolean };
  /** `still`: its eye is on them, and they stand where they are. */
  people: { x: number; y: number; state: Person["state"]; press?: number; still?: true }[];
  shades: { x: number; y: number }[];
  ward: { x: number; y: number; dir: number; half: number; reach: number; flare?: true };
  /** While a lit light is in the doorway: how near the offspring must come to notice his people (twice as far), round the doorway. */
  notice?: { x: number; y: number; r: number };
  /** Her places (a faint ring in her colour at each), the one she stands at or walks to, whether she waits there, and her hold. */
  solenne: { x: number; y: number; places: XY[]; at: number; waiting?: true; hold?: number };
  kept: number;
  of: number;
  taken: number;
  day: StreetDay;
  note?: string;
  after?: string[];
  tries: number;
  lost?: StreetLoss;
  end?: { at: number; done?: true; kept: number };
}

export class StreetNightRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  day: StreetDay = { ...STREET_DAY };
  private lantern = false;
  /** A lit loose light is food [L, 31 Dec]. On; the testing panel's "food" turns it off to compare. */
  lightsFood = true;
  private sleeping = new Map<number, Pt>();
  private people: Person[] = [];
  private shades: Shade[] = [];
  private nextShade = 0;
  private shadeAt = 0;
  private off!: Offspring;
  private sol = { x: S.solenne.from[0], y: S.solenne.from[1], at: S.solenne.tour[0]!, tour: 0, pauseUntil: -1, holdFrom: -1, holdEnd: -1, came: false, holds: 0, armed: true };
  private note: { text: string; at: number } | null = null;
  private moving = false;
  /** Each time she moved to the place it had committed to: how far off it was (its edge) when she got there. */
  readonly arrivals: number[] = [];
  private wardFlare = -1;
  private lost: { at: number; why: StreetLoss } | null = null;
  readonly losses: StreetLoss[] = [];
  private end: { at: number; done?: true } | null = null;
  readonly times: Partial<Record<string, number>> = {};
  private t0 = 0;
  bot: ((v: StreetBotView) => StreetAct) | null = null;
  readonly run = "streetn";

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
    // A light being eaten is held where it is (MEAL): the staff can't take it.
    if (MEAL.on && action.kind === "staff" && this.off.state === "eat" && this.off.target === action.wisp) return;
    g.command(ROOK_ID, { action });
  }

  start() {
    this.s = this.seed() || 1;
    const shrine = shrineById(S.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    // Solenne and his people are figures on the board, put where the room has them each tick (they never act for themselves).
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, { id: SOL_ID, guild: 0 as Guild, name: "Solenne" }, ...Array.from({ length: S.people.most }, (_, i) => ({ id: PEOPLE0 + i, guild: 0 as Guild, name: "One of yours" }))];
    this.game = new Game({ ...shrine, board }, roster, this.s, [STREET_LIGHTS.length, 0], { roundTicks: 1e9 });
    // No bank here: the board's middle is moved off open ground, where it would hold a light still (engine/board.ts).
    buryBank(this.game.board);
    const g = this.game;
    g.pullReach = S.pullReach;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    this.sleeping.clear();
    g.wisps.forEach((w, i) => {
      const [x, y] = STREET_LIGHTS[i]!;
      w.pos = w.prev = pt(x, y);
      (w.target = null), (w.holder = null);
      g.away.set(w.id, 1e9);
      g.noBank.add(w.id);
      this.sleeping.set(w.id, w.pos);
    });
    const n = Math.min(S.people.most, inDoorway(this.day));
    this.people = Array.from({ length: n }, (_, i) => ({ i, x: S.doorway.x + (i % S.doorway.w), y: S.h - 2 - Math.floor(i / S.doorway.w), state: "in" as const, at: -1 }));
    this.shades = [];
    this.shadeAt = g.tick + secs(S.shades.first);
    const [ox, oy] = O.start;
    this.off = { x: ox, y: oy, face: 0, state: "walk", target: -1, eye: -1, until: 0, to: { x: ox, y: oy }, meals: 0 };
    this.pickWay();
    this.sol = { x: S.solenne.from[0], y: S.solenne.from[1], at: S.solenne.tour[0]!, tour: 0, pauseUntil: -1, holdFrom: -1, holdEnd: -1, came: false, holds: 0, armed: true };
    this.lantern = false;
    this.moving = false;
    this.note = null;
    this.wardFlare = -1;
    this.lost = null;
    this.end = null;
    this.t0 = g.tick;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.put(S.start);
    this.figures();
    this.mark("start");
    this.broadcast();
  }

  /** What the town hands the street fight (engine/town.ts: streetDay), set before he connects. */
  preset(d: Partial<StreetDay>) {
    this.day = { ...this.day, ...d };
  }

  setDay(d: Partial<StreetDay>) {
    this.day = { ...this.day, ...d, brought: Math.max(0, Math.min(S.people.most, d.brought ?? this.day.brought)) };
    this.losses.length = 0;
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
      if (g.tick - this.end.at >= secs(S.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.lost) {
      g.tick++;
      if (g.tick - this.lost.at >= secs(S.lost)) this.start();
      return this.broadcast();
    }
    this.drive();
    const before = { ...this.rook().pos };
    g.step();
    this.wake();
    this.solenneStep();
    this.wardStep();
    this.peopleStep();
    this.shadeStep();
    if (!this.lost) this.offStep(before);
    this.figures();
    const left = this.people.filter((p) => p.state !== "taken" && p.state !== "shine");
    if (!this.lost && this.people.length && left.every((p) => p.state === "safe") && this.people.every((p) => p.state !== "shine")) {
      this.end = { at: g.tick };
      this.mark("end");
      this.rook().action = { kind: "idle" };
      // She shuts his lantern with one finger [L card]: it is shut when the crossing opens.
      this.lantern = false;
      for (const l of S.after) this.say("Solenne (draft)", l);
    }
    if (!this.lost && !this.people.length && g.tick - this.t0 > secs(5)) (this.end = { at: g.tick }), this.mark("end");
    this.broadcast();
  }

  private lose(why: StreetLoss) {
    if (this.lost || this.end) return;
    this.lost = { at: this.game.tick, why };
    this.losses.push(why);
    this.mark(`lost-${why}`);
    this.rook().action = { kind: "idle" };
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView());
    if (!a) return;
    if (a.lantern !== undefined) this.lantern = a.lantern;
    if (a.pull !== undefined && !(MEAL.on && this.off.state === "eat" && this.off.target === a.pull)) this.game.command(ROOK_ID, { action: { kind: "staff", wisp: a.pull }, ...(this.rook().mode !== "pull" ? { toggleMode: true } : {}) });
    else if (a.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): StreetBotView {
    const g = this.game, o = this.off;
    return {
      tick: g.tick - this.t0,
      rook: { ...this.rook().pos },
      lantern: this.lantern,
      off: { x: o.x, y: o.y, state: o.state, eye: o.eye, target: o.target },
      solenne: { x: this.sol.x, y: this.sol.y, spot: { ...this.place() }, at: this.sol.at, waiting: this.waiting(), places: PLACES.map((p) => ({ ...p })), holding: this.holding(), held: this.sol.holdEnd >= 0 && g.tick >= this.sol.holdEnd, holds: this.sol.holds },
      people: this.people.map((p) => ({ i: p.i, x: p.x, y: p.y, state: p.state })),
      shades: this.shades.map((s) => ({ ...s })),
      sleeping: [...this.sleeping].map(([id, p]) => ({ id, x: p.x, y: p.y })),
      lights: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, held: this.held(w.id) })),
      lost: this.lost?.why ?? null,
      losses: [...this.losses],
      end: !!this.end,
    };
  }

  // ------------------------------------------------------------------ helpers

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
  /** Solenne and his people, on the tiles where the room has them (off the board when not drawn). */
  private figures() {
    const g = this.game, at = (id: number, x: number, y: number) => {
      const p = g.players.find((q) => q.id === id)!, to = pt(Math.max(0, Math.min(S.w - 1, Math.round(x))), Math.max(0, Math.min(S.h - 1, Math.round(y))));
      p.prev = p.pos;
      p.pos = to;
      p.action = { kind: "idle" };
    };
    at(SOL_ID, this.sol.x, this.sol.y);
    for (let i = 0; i < S.people.most; i++) {
      const q = this.people[i];
      at(PEOPLE0 + i, q ? q.x : 0, q ? q.y : 0);
    }
  }
  /** Who isn't drawn: Solenne before she comes, people past the west end or taken, and the places no one holds. */
  private hidden(): number[] {
    const out: number[] = this.sol.came ? [] : [SOL_ID];
    for (let i = 0; i < S.people.most; i++) {
      const q = this.people[i];
      if (!q || q.state === "safe" || q.state === "taken") out.push(PEOPLE0 + i);
    }
    return out;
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
  private say(who: string, text: string) {
    this.lines.push({ who, text });
  }
  /** The person its eye is on (turned to them, or coming for them), -1 none. */
  private eyed() {
    const o = this.off;
    return o.state === "turn" || o.state === "rush" ? o.target : -1;
  }
  private holding() {
    const t = this.game.tick;
    return this.sol.holdFrom >= 0 && t < this.sol.holdEnd;
  }
  /** A lit loose light in the doorway shows them from farther (it is light where they stand). */
  private doorLit() {
    return this.live().some((w) => Math.hypot(w.pos.x - DOOR.x, w.pos.y - DOOR.y) <= 2.5);
  }

  /**
   * His open lantern in the ward's cone flares it [D, 31 Dec], and a flare sends the guards with hand lamps to take one person still
   * in the doorway, once each `flareGap` s [B].
   */
  private wardStep() {
    const g = this.game;
    if (!this.lantern || !inWard(this.rook().pos)) return;
    if (this.wardFlare >= 0 && g.tick - this.wardFlare < secs(S.ward.flareGap)) return;
    this.wardFlare = g.tick;
    this.mark("flare");
    const p = this.people.find((q) => q.state === "in" && !this.shades.some((s) => s.on === q.i));
    if (p) (p.state = "shine"), (p.at = g.tick), this.mark("flare-taken");
  }

  // ------------------------------------------------------------------ lights and nightshades

  private wake() {
    if (!this.lantern) return;
    const g = this.game, me = this.rook().pos;
    for (const [id, p] of [...this.sleeping]) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > S.lantern.wake) continue;
      g.away.delete(id);
      const w = g.wisps[id]!;
      w.pos = w.prev = p;
      (w.target = null), (w.holder = null);
      this.sleeping.delete(id);
      this.mark("woke");
    }
  }

  /** One comes to the doorway's dark about every `every` ticks, and presses a person still in it. A lit light near it clears it. */
  private shadeStep() {
    const g = this.game, H = S.shades;
    const inside = this.people.filter((p) => p.state === "in");
    if (g.tick >= this.shadeAt && inside.length && !this.doorLit()) {
      this.shadeAt = g.tick + H.every;
      const free = inside.filter((p) => !this.shades.some((s) => s.on === p.i));
      if (free.length) {
        const p = free[Math.floor(this.rand() * free.length)]!;
        this.shades.push({ id: this.nextShade++, x: p.x, y: p.y + 0.6, on: p.i, press: 0 });
        this.mark("shade");
      }
    }
    for (const s of [...this.shades]) {
      if (this.live().some((w) => Math.hypot(w.pos.x - s.x, w.pos.y - s.y) <= H.clear)) {
        this.shades.splice(this.shades.indexOf(s), 1);
        this.mark("cleared");
        continue;
      }
      const p = this.people[s.on]!;
      if (p.state !== "in") {
        this.shades.splice(this.shades.indexOf(s), 1);
        continue;
      }
      if (++s.press < H.press) continue;
      // Pressed long enough, the person does what the house taught, and shines: the ward sees them, and the guards take them.
      this.shades.splice(this.shades.indexOf(s), 1);
      (p.state = "shine"), (p.at = g.tick);
      this.wardFlare = g.tick;
      this.mark("shone");
    }
    for (const p of this.people)
      if (p.state === "shine" && g.tick - p.at >= secs(3)) {
        p.state = "taken";
        this.mark("taken");
        if (this.people.filter((q) => q.state === "taken").length > H.taken) return this.lose("taken");
      }
  }

  // ------------------------------------------------------------------ Solenne and his people

  /** Where she stands, or is walking to. */
  private place() {
    return PLACES[this.sol.at]!;
  }
  /** Standing at one of her places (not walking between them). */
  private atPlace() {
    const p = this.place();
    return Math.hypot(p.x - this.sol.x, p.y - this.sol.y) <= 0.05;
  }
  /** Waiting at a place, her light a crack: the opening walk done, standing, not holding. */
  private waiting() {
    return this.sol.tour >= S.solenne.tour.length && this.atPlace() && !this.holding();
  }

  /**
   * As the fight opens she walks her side once and stands a moment at each of her places, then waits at the last [S]. She moves
   * between them only once the offspring, hunting him, has committed to one [S]. Each time it comes within her reach while she
   * stands at a place she holds its eye, then turns her light down at once; it has to go a little farther off before she can hold
   * it again.
   */
  private solenneStep() {
    const g = this.game, sol = this.sol, H = S.solenne, o = this.off;
    if (g.tick - this.t0 < secs(H.after)) return;
    if (!sol.came) (sol.came = true), this.mark("solenne");
    if (sol.tour < H.tour.length) {
      sol.at = H.tour[sol.tour]!;
      if (this.atPlace()) {
        if (sol.pauseUntil < 0) sol.pauseUntil = g.tick + secs(H.pause);
        if (g.tick >= sol.pauseUntil && sol.tour < H.tour.length - 1) (sol.tour++, (sol.pauseUntil = -1));
        else if (g.tick >= sol.pauseUntil) (sol.tour = H.tour.length), this.mark("waits");
      }
    } else if (o.state === "hunt" && !this.holding()) {
      // Committed: it is within `commit` of one of her places and heading for it. Keyed to it alone, never to him [S].
      const to = PLACES.map((p, i) => ({ i, d: Math.hypot(p.x - o.x, p.y - o.y) - O.size / 2, off: Math.abs(wrap(Math.atan2(p.y - o.y, p.x - o.x) - o.face)) }))
        .filter((q) => q.d <= H.commit && q.off <= (H.heading * Math.PI) / 180)
        .sort((a, b) => a.d - b.d)[0];
      if (to && to.i !== sol.at) (sol.at = to.i), (sol.armed = true), (this.moving = true), this.mark("moves");
    }
    const to = this.place(), dx = to.x - sol.x, dy = to.y - sol.y, d = Math.hypot(dx, dy);
    if (d > 0.05) {
      const k = Math.min(H.walk, d);
      (sol.x += (dx / d) * k), (sol.y += (dy / d) * k);
      if (d <= k + 0.01) (sol.x = to.x), (sol.y = to.y);
      else return;
      // There: how far off it was when she got there (it must not be within her reach yet).
      if (this.moving) (this.moving = false), this.arrivals.push(Math.round((Math.hypot(o.x - sol.x, o.y - sol.y) - O.size / 2) * 10) / 10);
    }
    const gap = Math.hypot(o.x - sol.x, o.y - sol.y) - O.size / 2;
    if (this.holding() || o.state === "held") return;
    if (!sol.armed) return void (gap > H.reach + H.rearm && (sol.armed = true));
    if (gap <= H.reach) {
      (sol.holdFrom = g.tick), (sol.holdEnd = g.tick + secs(H.hold)), sol.holds++, (sol.armed = false);
      Object.assign(o, { state: "held", eye: -1, target: -1 });
      this.mark("hold");
      this.mark(`hold-${H.names[sol.at]}`);
    }
  }

  /** While she holds it they leave the doorway one by one, and cross behind it, straight to the alley on the north side. */
  private peopleStep() {
    const g = this.game;
    if (this.sol.holdFrom < 0) return;
    let k = 0;
    const eyed = this.eyed();
    for (const p of this.people) {
      // The one its eye is on stands where they are, as the house taught them [S].
      if (p.i === eyed) {
        if (p.state === "in" || p.state === "walk") k++;
        continue;
      }
      if (p.state === "in" && this.holding() && g.tick >= this.sol.holdFrom + k * S.people.gap) (p.state = "walk"), (p.at = g.tick);
      if (p.state === "in" || p.state === "walk") k++;
      if (p.state !== "walk") continue;
      const to = ALLEY, dx = to.x - p.x, dy = to.y - p.y, d = Math.hypot(dx, dy);
      const step = Math.min(S.people.walk, d);
      if (d > 0) (p.x += (dx / d) * step), (p.y += (dy / d) * step);
      if (d <= step + 0.01) p.state = "safe";
    }
    if (this.people.some((p) => p.state === "safe")) this.mark("first-safe");
  }

  // ------------------------------------------------------------------ the offspring

  private pickWay() {
    const [x0, x1] = O.range;
    this.off.to = { x: x0 + this.rand() * (x1 - x0), y: 7 + this.rand() * 9 };
  }

  private walk(to: XY, speed: number, stopAt: number) {
    const o = this.off, dx = to.x - o.x, dy = to.y - o.y, d = Math.hypot(dx, dy);
    if (d <= stopAt + 0.01) return true;
    o.face = Math.atan2(dy, dx);
    const k = Math.min(speed, d - stopAt);
    (o.x += (dx / d) * k), (o.y = Math.min(S.h - 3 - O.size / 2, Math.max(S.house.y1 + 1 + O.size / 2, o.y + (dy / d) * k)));
    return false;
  }

  private look(): "caught" | "looking" | "free" {
    const o = this.off, E = O.eye, me = this.rook().pos, dMe = Math.hypot(me.x - o.x, me.y - o.y) - O.size / 2;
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

  /** The person it would see: one in the doorway or crossing, within its sight (farther with light in the doorway). */
  private seen(): Person | null {
    const o = this.off, far = O.see * (this.doorLit() ? 2 : 1);
    return (
      this.people
        .filter((p) => (p.state === "in" || p.state === "walk") && Math.hypot(p.x - o.x, p.y - o.y) - O.size / 2 <= far)
        .sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y))[0] ?? null
    );
  }

  private offStep(before: Pt) {
    const g = this.game, o = this.off, me = this.rook().pos;
    if (o.state === "held") {
      o.face = Math.atan2(this.sol.y - o.y, this.sol.x - o.x);
      // Let go, it walks back up the street along their lane, and sees anyone still in the open.
      if (g.tick >= this.sol.holdEnd) (o.state = "walk"), (o.back = true), (o.to = { x: DOOR.x, y: S.h - 3 - O.size / 2 }), this.mark("released");
      return;
    }
    const dMe = Math.hypot(me.x - o.x, me.y - o.y);
    if (this.lantern && o.state !== "hunt" && dMe <= O.lure) (o.state = "hunt"), (o.eye = -1), (o.target = -1), this.mark("lured");
    if (o.state === "hunt") {
      if (!this.lantern) {
        // Shut, and her light a crack near enough: it turns on hers [S].
        const toHer = this.waiting() && this.sol.armed && Math.hypot(this.sol.x - o.x, this.sol.y - o.y) - O.size / 2 <= S.solenne.turnOn;
        if (toHer) return void ((o.state = "toher"), (o.eye = -1), this.mark("to-her"));
        return void ((o.state = "lost"), (o.until = g.tick + O.lose), (o.eye = -1));
      }
      const seen = this.look();
      if (seen === "caught") return this.lose("caught");
      if (seen === "free") this.walk(me, this.sp(O.hunt), O.size / 2 + 0.6);
      // Its body is only in his way.
      if (Math.hypot(me.x - o.x, me.y - o.y) <= O.size / 2) {
        const r = this.rook();
        r.pos = pt(before.x, before.y);
        if (r.action.kind === "walk") r.action = { kind: "idle" };
      }
      return;
    }
    if (o.state === "lost") {
      if (g.tick >= o.until) (o.state = "walk"), this.pickWay();
      return;
    }
    if (o.state === "toher") {
      // To her light; she holds it once it is within her reach (solenneStep). If she has walked off, it loses the light.
      if (!this.waiting() && !this.holding()) return void ((o.state = "lost"), (o.until = g.tick + O.lose));
      this.walk(this.sol, this.sp(O.hunt), 0.5);
      return;
    }
    if (o.state === "turn") {
      // It has seen them: it turns to face them and holds its gaze, then goes for them.
      const p = this.people[o.target]!;
      o.face += wrap(Math.atan2(p.y - o.y, p.x - o.x) - o.face) * 0.5;
      o.eye++;
      if (g.tick >= o.until) (o.state = "rush"), (o.eye = -1);
      return;
    }
    if (o.state === "rush") {
      const p = this.people[o.target]!;
      if (p.state !== "in" && p.state !== "walk") return void ((o.state = "walk"), this.pickWay());
      // At its hunting pace; lost before it touches them, so no frame shows a person reached [S].
      if (this.walk(p, this.sp(O.hunt), O.size / 2 + O.reach)) return this.lose("reached");
      return;
    }
    if (this.lightsFood && this.feed()) return;
    const p = this.seen();
    if (p) {
      Object.assign(o, { state: "turn", target: p.i, eye: 0, until: g.tick + O.turn });
      this.mark("saw");
      return;
    }
    if (this.walk(o.to, this.sp(o.back ? O.back : O.pace), 0.5)) (o.back = false), this.pickWay();
  }

  /** A pace, with the step each light it has eaten adds, never past `mealCap` (Ladi, 31 Dec). */
  private sp(base: number) {
    return Math.min(Math.max(base, O.mealCap), base + O.perMeal * this.off.meals);
  }

  /**
   * With `lightsFood` (on): before people, the nearest lit loose light it can see (not in his staff) draws it; it eats it where it
   * lies, as in the hall, and the light is gone, and its paces go up a step. True while it goes for one or eats.
   */
  private feed() {
    const g = this.game, o = this.off, F = O.food;
    if (o.state === "eat") {
      const w = g.wisps[o.target];
      if (!w || g.away.has(w.id)) return void ((o.state = "walk"), (o.target = -1), this.pickWay()), false;
      if (g.tick >= o.until) {
        g.away.set(w.id, 1e9);
        (w.target = null), (w.holder = null);
        if (this.held(w.id)) this.rook().action = { kind: "idle" };
        o.meals++;
        (o.state = "walk"), (o.target = -1), this.mark("ate-light"), this.pickWay();
      }
      return true;
    }
    const seen = this.live().filter((q) => !this.held(q.id) && Math.hypot(q.pos.x - o.x, q.pos.y - o.y) - O.size / 2 <= F.see);
    // With MEAL on, one going for a light keeps to it while it can still see it.
    const kept = MEAL.on && o.state === "food" ? seen.find((q) => q.id === o.target) : undefined;
    const w = kept ?? seen.sort((a, b) => Math.hypot(a.pos.x - o.x, a.pos.y - o.y) - Math.hypot(b.pos.x - o.x, b.pos.y - o.y))[0];
    if (!w) {
      if (o.state === "food") (o.state = "walk"), (o.target = -1), this.pickWay();
      return false;
    }
    (o.state = "food"), (o.target = w.id), this.mark("food");
    if (this.walk(w.pos, this.sp(F.pace), O.size / 2 + F.reach)) {
      (o.state = "eat"), (o.until = g.tick + secs(F.eat)), this.mark("eat");
      if (MEAL.on && this.held(w.id)) this.rook().action = { kind: "idle" };
    }
    return true;
  }

  // ------------------------------------------------------------------ views

  private pools(): { x: number; y: number; r: number }[] {
    const me = this.rook().pos, g = this.game;
    return [
      { x: me.x, y: me.y, r: this.lantern ? S.lantern.pool : 0.6 },
      { x: S.ward.at[0], y: S.ward.at[1], r: g.tick - this.wardFlare < secs(2) ? 3 : 1.2 },
      // Hers: full while she holds, a crack while she waits, and down while she walks.
      { x: this.sol.x, y: this.sol.y, r: this.holding() ? 2.5 : this.waiting() ? 0.9 : 0.4 },
      // Theirs, faint; the one its eye is on thins as it comes [S].
      ...this.people.filter((p) => p.state === "in" || p.state === "walk").map((p) => ({ x: p.x, y: p.y, r: this.eyed() === p.i ? 0.6 * Math.max(0.15, Math.min(1, (Math.hypot(p.x - this.off.x, p.y - this.off.y) - O.size / 2 - O.reach) / O.see)) : 0.6 })),
      ...this.live().map((w) => ({ x: w.pos.x, y: w.pos.y, r: S.lightGlow })),
      ...[...this.sleeping.values()].map((p) => ({ x: p.x, y: p.y, r: 0.4 })),
      ...this.people.filter((p) => p.state === "shine").map((p) => ({ x: p.x, y: p.y, r: 2 })),
      // The guards' hand lamps, at the ward.
      { x: S.ward.at[0] + 1, y: S.ward.at[1] + 1, r: 0.8 },
    ];
  }

  private streetView(): StreetNightView {
    const g = this.game, kept = this.people.filter((p) => p.state === "safe").length;
    return {
      shard: { shown: this.lantern },
      people: this.people.map((p) => {
        const s = this.shades.find((q) => q.on === p.i);
        return { x: p.x, y: p.y, state: p.state, ...(s ? { press: Math.round((s.press / S.shades.press) * 100) / 100 } : {}), ...(this.eyed() === p.i ? { still: true as const } : {}) };
      }),
      shades: this.shades.map((s) => ({ x: s.x, y: s.y })),
      ward: { x: S.ward.at[0], y: S.ward.at[1], dir: S.ward.dir, half: S.ward.half, reach: S.ward.reach, ...(g.tick - this.wardFlare < secs(2) ? { flare: true as const } : {}) },
      ...(this.doorLit() ? { notice: { x: DOOR.x, y: DOOR.y, r: O.see * 2 + O.size / 2 } } : {}),
      solenne: { x: this.sol.x, y: this.sol.y, places: PLACES.map((p) => ({ ...p })), at: this.sol.at, ...(this.waiting() ? { waiting: true as const } : {}), ...(this.holding() ? { hold: Math.round(((this.sol.holdEnd - g.tick) / secs(S.solenne.hold)) * 100) / 100 } : {}) },
      kept,
      of: this.people.length,
      taken: this.people.filter((p) => p.state === "taken").length,
      day: { ...this.day },
      ...(this.note && g.tick - this.note.at < secs(3) ? { note: this.note.text } : {}),
      ...(this.end ? { after: S.after } : {}),
      tries: this.losses.length,
      ...(this.lost ? { lost: this.lost.why } : {}),
      ...(this.end ? { end: { at: this.end.at, ...(this.end.done ? { done: true as const } : {}), kept } } : {}),
    };
  }

  storyView(): StoryView {
    const o = this.off, E = O.eye;
    const me = this.rook().pos;
    const run1 = { banks: 0, of: 1, lit: 0, warmth: -1, of3: 1, dark: false, shades: this.shades.map((q) => ({ id: q.id, x: q.x, y: q.y, on: true })), near: Math.min(99, ...this.shades.map((q) => Math.hypot(q.x - me.x, q.y - me.y))), tries: this.losses.length };
    const herd = [{ slot: 0, x: o.x, y: o.y, face: o.face, size: O.size, ...(o.state === "eat" ? { eating: true as const, ...(MEAL.on ? { meal: mealLeft(o.until, this.game.tick, secs(O.food.eat)) } : {}) } : {}), ...(o.state === "hunt" && o.eye > 0 ? { eye: Math.min(1, Math.round((o.eye / E.ticks) * 100) / 100), ...(o.eye > E.ticks ? { gaze: true as const } : {}) } : {}), ...(o.state === "turn" ? { eye: 1, gaze: true as const } : {}) }];
    return { run: S.title, movement: 0, title: S.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1, dusk: { pools: this.pools(), sky: 0.12, gone: this.hidden(), herd, herdOf: 1 }, streetNight: this.streetView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: S.shrine,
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

  /** The testing panel: `restart`, `brought:+` / `brought:-`, `hunters`, `edge`. */
  debug(cmd: string) {
    if (cmd === "meal") return void ((MEAL.on = !MEAL.on), (this.losses.length = 0), this.start());
    if (cmd === "restart") return void ((this.losses.length = 0), this.start());
    if (cmd === "brought:+" || cmd === "brought:-") return this.setDay({ brought: this.day.brought + (cmd.endsWith("+") ? 1 : -1) });
    if (cmd === "hunters" || cmd === "edge") return this.setDay({ [cmd]: !this.day[cmd] });
    if (cmd === "food") return void ((this.lightsFood = !this.lightsFood), (this.losses.length = 0), this.start());
  }
}
