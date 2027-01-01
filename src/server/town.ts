// Part 3, the town: the streets that join it (engine/town.ts has the plan and every dial). Rook on the lowgrounds city by day at
// full size, through the moving window the city walk uses (server/citywalk.ts). A threshold on each place's street takes him
// in: the room asks the page to go (`enter`), and the page comes back to it with `back` when he leaves or the place is done.
// Caravans run a ring through the eight stops, placed from the clock (engine/town.ts: CARAVAN); at a stop with one standing he
// asks the carter and rides to any stop, seen or not, shown at both ends and faded between. The Fixer's row shows who he
// has helped. The small gate stays shut while the beacon burns low; with it steady or high, the gate asks once more, Solenne is
// paid, and he is led down the covered way to the hall's door, after which nothing in the town can be reached again.

import { Mover, pt, type Pt } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { LOWGROUNDS, districtAt, nearEdge, windowFor, windowId } from "../engine/lowgrounds.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { storyRoomBase } from "../engine/story-view.js";
import { PLACES, type PlaceId } from "../engine/crossing.js";
import { CARAVAN, COVERED, TOWN, TOWN_PLACES, caravanAt, caravanLoop, cartsAt, gateOpen, newTown, nextCaravan, ringPoint, tally, type TownPlace, type TownState, type XY } from "../engine/town.js";
import { DayLantern, type DayLanternView } from "./day-lantern.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const T = TOWN, C = COVERED;
const ROOK_ID = 1, FIXER_ID = 2, GUARD_ID = 3, WATCH_ID = 4, SOL_ID = 5, UNIT_ID = 6, ROW0 = 10;
const secs = (s: number, beat: number) => Math.max(1, Math.round((s * 1000) / beat));
/** A district's name as the town shows it: the drained district's is never shown [S, 1 Jan]. */
const shown = (d: string | null) => (d === "The drained district" ? null : d);
/** The carter's words [S draft, 1 Jan]: the first time, and after. The porter is the carter on the first one by the Fixer's row. */
const CARTER = { first: "Up on the tail board if you're riding. Where to?", after: "Where to?" };

/** Someone on the streets: where they stand (city tiles). */
interface Figure {
  id: number;
  name: string;
  at: XY;
}

const NAMES: Record<TownPlace, string> = {
  pickers: "the pickers' quarter",
  hunters: "the hunters' yard",
  edge: "the edge watch",
  halls: "the growing halls",
  fallen: "the fallen",
  bazaar: "the Bazaar",
  beacon: "the beacon",
};

export interface TownView {
  phase: "town" | "paid" | "led" | "done";
  /** He has stepped through a threshold: the page takes him in. */
  enter: TownPlace | null;
  /** The caravans' stops (city tiles), by name, and whether each is on his map; the one he stands at (its index), if any. */
  stops: { x: number; y: number; name: string; onMap: boolean }[];
  at: number | null;
  /** The ride's dark middle: the page fades to black. */
  riding: boolean;
  /** The caravans in his window: each one's carts (city tiles, last first) and the stop it stands at, if any. */
  caravans: { carts: [number, number][]; stop: number | null }[];
  /** The caravan he rides while it is seen pulling out or in (its carts, last first: he is on that one's tail board). */
  mine: [number, number][] | null;
  /** At a stop with a caravan standing: the carter asks, and every stop is on the list, his own greyed [D]. */
  carter: { who: string; text: string; list: { name: string; here: boolean }[] } | null;
  /** At a stop with none standing: seconds until the next pulls in. */
  next: number | null;
  /** The places on his map, with their thresholds (city tiles), and which are helped. */
  places: { place: TownPlace; name: string; x: number; y: number; seen: boolean; helped: boolean }[];
  /** The window's corner (city tiles) and where he is in the city. */
  origin: { x: number; y: number };
  city: { x: number; y: number };
  district: string | null;
  gate: { x: number; y: number; open: boolean };
  tally: number;
  beacon: TownState["beacon"];
  brass: number;
  fragments: number;
  note: { text: string; at: number } | null;
  /** A question for the player [D: the camp's ask]. */
  ask?: { text: string; choices: string[]; no: string };
  /** His lantern by day (server/day-lantern.ts): open or shut, the meter, who turns or goes in, the cutpurse (board tiles). */
  lantern: DayLanternView;
  /** The covered way: how far along (0 to 1) and the doorway's light behind him (its radius). */
  led?: { along: number; door: number };
  done?: true;
}

export class TownRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private ox = 0;
  private oy = 0;
  private goal: Pt | null = null;
  private lines: StoryLine[] = [];
  /** Everything the town keeps (engine/town.ts). The page loads it before connecting and saves it on `onSave`. */
  state: TownState = newTown();
  onSave: ((s: TownState) => void) | null = null;
  /** Set by the page before connecting, when he comes back out of a place: he stands at its threshold. */
  back: { place: TownPlace } | null = null;
  phase: TownView["phase"] = "town";
  private enter: TownPlace | null = null;
  /** Thresholds he has to step off before they take him again. */
  private away = new Set<TownPlace>();
  /** A ride: from and to which stop, ticks since it began, and the last cart's place along the ring while it is seen. */
  private riding: { from: number; to: number; k: number; out: number; fade: number; in: number; along: number | null } | null = null;
  /**
   * A caravan the clock is bent for [D, second pass]: brought in to his stop from his window's edge when none is due within the
   * wait, or the opening's one, held at the Fixer's row's stop until he leaves the row or rides. Where it is along the ring comes
   * from `from` at `t0` to its stop at `arrive`, standing until `leave`, then on at the caravans' pace.
   */
  private extra: { stop: number; from: number; t0: number; arrive: number; leave: number } | null = null;
  /** The opening [D]: when he is first free, no caravan moves down the Fixer's row until he leaves it or rides. */
  private opening = false;
  /** His lantern by day [L, 1 Jan: "Let it open"]: a new room is a new visit to the streets, so the meter starts empty. */
  readonly lamp = new DayLantern(this.beatMs, 1);
  /** What the carter said at the stop he stands at, kept while he stays. */
  private carterSaid: { stop: number; who: string; text: string } | null = null;
  private note: { text: string; at: number } | null = null;
  private ask: (TownView["ask"] & { kind: "gate" | "fixer" }) | null = null;
  /** Asks he has said "not yet" to, until he steps away. */
  private declined = new Set<"gate" | "fixer">();
  private paid: { at: number; said: boolean } | null = null;
  private led: { at: number; unit: number } | null = null;
  moves = 0;
  buildMs = 0;
  /** A stand-in player for the tests: called each tick, it may walk him (city tiles) or ride or answer. */
  bot: ((r: TownRoom) => { to?: XY; ride?: number; answer?: boolean } | null) | null = null;

  constructor(
    private clock: Clock = realClock,
    private seed: () => number = () => Math.floor(Math.random() * 2 ** 31),
  ) {}

  get beatMs() {
    return this.phase === "led" ? C.beat : TICK_MS / T.pace;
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
        if (msg.t === "ping") return send({ t: "pong", at: Number(msg.at) || 0 });
        if (msg.t === "hello") return (this.send = send), send({ t: "welcome", you: ROOK_ID, token: "" }), this.begin();
        if (msg.t === "act") return this.act(msg);
        if (msg.t === "fight" && msg.shard) return this.lantern();
        if (msg.t === "answer") return this.answer(!!msg.yes);
      },
      close: () => {
        this.send = null;
        this.endClock();
      },
    };
  }

  begin() {
    const b = this.back;
    this.back = null;
    // Through the small gate already: nothing in the town can be reached again.
    if (this.state.gate) return (this.phase = "done"), this.place(T.start[0], T.start[1]);
    if (b) {
      this.away.add(b.place);
      const [x, y] = T.thresholds[b.place];
      this.place(x, y);
    } else this.place(T.start[0], T.start[1]);
    // First free on the Fixer's row: the first caravan stands at its stop, clear of the people, and none moves down the row.
    if (!b && !this.state.told.carter && !this.state.stops.some(Boolean) && !this.state.seen.length) {
      this.opening = true;
      const t = this.time();
      this.extra = { stop: 0, from: caravanLoop().at[0]!, t0: t, arrive: t, leave: Infinity };
    }
    this.restartClock();
  }

  // ------------------------------------------------------------------ the window

  /** Puts him at a city tile (or the nearest open one), on a window round it. */
  place(x: number, y: number) {
    const w = windowFor(x, y);
    this.useWindow(w.ox, w.oy, pt(x, y));
    this.goal = null;
    this.broadcast();
  }

  /** Who stands on the streets now: the Fixer, the gate's guard, the old watchman, the row's people for what he has helped, Solenne while she is paid. */
  private figures(): Figure[] {
    const f: Figure[] = [
      { id: FIXER_ID, name: "The Fixer", at: T.fixer },
      { id: GUARD_ID, name: "The gate's guard", at: T.guard },
      { id: WATCH_ID, name: "The old watchman", at: T.watchman },
    ];
    let id = ROW0;
    for (const p of PLACES) for (const r of T.row[p]) (this.state.helped[p] && f.push({ id, name: r.name, at: r.at }), id++);
    if (this.phase === "paid") f.push({ id: SOL_ID, name: "Solenne", at: T.solenne });
    return f;
  }

  private inWindow([x, y]: XY, ox = this.ox, oy = this.oy) {
    return x >= ox && y >= oy && x < ox + LOWGROUNDS.win && y < oy + LOWGROUNDS.win;
  }

  /** A new board for the window at (ox, oy), with him at city tile `at` (or the nearest open tile to it). */
  private useWindow(ox: number, oy: number, at: Pt) {
    const t0 = performance.now();
    const shrine = shrineById(windowId(ox, oy, true));
    // The cutpurse keeps his place in the city as the window moves.
    this.lamp.shift(this.ox - ox, this.oy - oy);
    this.ox = ox;
    this.oy = oy;
    const here = this.figures().filter((f) => this.inWindow(f.at, ox, oy));
    const tick = this.game?.tick ?? 0;
    this.game = new Game(shrine, [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, ...here.map((f) => ({ id: f.id, guild: 0 as Guild, name: f.name }))], this.seed(), [0, 0], { roundTicks: 1e9 });
    this.game.tick = tick;
    const me = this.rook();
    me.pos = me.prev = this.open(pt(at.x - ox, at.y - oy));
    me.run = false;
    for (const f of here) {
      const p = this.game.players.find((q) => q.id === f.id)!;
      p.pos = p.prev = this.open(pt(f.at[0] - ox, f.at[1] - oy));
      p.run = false;
    }
    this.buildMs = Math.round(performance.now() - t0);
  }

  /** The room's people changed (the row after a place is helped, Solenne at the gate): the board is built again round him. */
  private refigure() {
    const me = this.rook().pos;
    this.useWindow(this.ox, this.oy, pt(me.x + this.ox, me.y + this.oy));
  }

  // ------------------------------------------------------------------ input

  private act(msg: Extract<ClientMsg, { t: "act" }>) {
    if ((this.phase !== "town" && this.phase !== "paid") || this.riding || this.enter) return;
    const g = this.game, action = cleanAction(msg.action, g);
    if (!action) return;
    if (action.kind !== "walk") return (this.goal = null), void g.command(ROOK_ID, { action: { kind: "idle" } });
    this.walkTo(pt(action.to.x + this.ox, action.to.y + this.oy));
  }

  /** The lantern's button: on the streets, not while riding or stepping into a place. */
  lantern() {
    if (this.phase !== "town" || this.riding || this.enter) return;
    this.lamp.toggle();
    this.broadcast();
  }

  /** Walks him toward a city tile: inside the window, straight there; outside it, to the window's nearest tile on the way. */
  private walkTo(city: Pt) {
    const to = pt(city.x - this.ox, city.y - this.oy);
    if (!this.game.board.inside(to)) return;
    const t = this.open(to);
    this.goal = pt(t.x + this.ox, t.y + this.oy);
    this.game.command(ROOK_ID, { action: { kind: "walk", to: t } });
  }

  /** The player's answer to the ask showing. */
  private answer(yes: boolean) {
    const a = this.ask;
    if (!a) return;
    this.ask = null;
    if (!yes) return void this.declined.add(a.kind);
    if (a.kind === "fixer") {
      this.state.told.fixer = true;
      this.say(FIXER_ID, "(Asked, the Fixer tells Rook the truth about what was done to the hunters: the story thread's line.)");
      return this.save();
    }
    // Through the gate: Solenne is paid, then the covered way.
    this.lamp.shut();
    this.phase = "paid";
    this.paid = { at: this.game.tick, said: false };
    this.refigure();
    this.say(GUARD_ID, "(The gate's guard pays Solenne for him: the story thread's line.)");
  }

  /** The town's clock (s): where every caravan is comes from this alone. */
  time() {
    return (this.game.tick * this.beatMs) / 1000;
  }
  /** A caravan stands at stop `i` now: one on the timetable, or the one the clock was bent for. */
  standing(i: number) {
    const t = this.time(), e = this.extra;
    return nextCaravan(i, t) === 0 || (!!e && e.stop === i && t >= e.arrive && t < e.leave);
  }
  /** The bent-for caravan's last cart's place along the ring at time `t`. */
  private extraAlong(t: number) {
    const e = this.extra!, at = caravanLoop().at[e.stop]!;
    if (t < e.arrive) return e.from + ((at - e.from) * (t - e.t0)) / Math.max(1e-6, e.arrive - e.t0);
    return t < e.leave ? at : at + CARAVAN.speed * (t - e.leave);
  }
  /**
   * Bending the clock for him [D]: the opening ends once he leaves the Fixer's row; the caravan brought in goes once it is out of
   * his window; at a stop with none standing and none due within the wait, one is brought in from his window's edge.
   */
  private caravanTick() {
    const t = this.time(), L = caravanLoop(), K = CARAVAN;
    if (this.opening && districtAt(this.city().x, this.city().y) !== "The Fixer's row") this.endOpening();
    const e = this.extra;
    if (e && t >= e.leave && (t - e.leave > 30 || !cartsAt(this.extraAlong(t)).some(([x, y]) => this.inWindow([x, y])))) this.extra = null;
    const i = this.atStop();
    if (i === null || this.standing(i) || nextCaravan(i, t) <= K.wait || (this.extra && t < this.extra.leave)) return;
    // Back along the ring from the stop to his window's edge, but no more than it can cover in the wait at twice its pace.
    const at = L.at[i]!, most = Math.round(K.speed * 2 * (K.wait - 1));
    let d = 1;
    while (d < most && this.inWindow(L.path[(((at - d - 1) % L.len) + L.len) % L.len]!)) d++;
    this.extra = { stop: i, from: at - d, t0: t, arrive: t + K.wait - 1, leave: t + K.wait - 1 + K.dwell };
  }
  private endOpening() {
    this.opening = false;
    if (this.extra && this.extra.leave === Infinity) this.extra.leave = this.time();
  }
  /** A ride from the stop he stands at, on the caravan standing there, to any other stop [L: even one he hasn't been to]. */
  ride(i: number) {
    const at = this.atStop();
    if (this.phase !== "town" || this.riding || this.enter || at === null || at === i || !T.stops[i] || !this.standing(at)) return false;
    const K = CARAVAN, b = this.beatMs;
    this.riding = { from: at, to: i, k: 0, out: secs(K.out, b), fade: secs(K.fade, b), in: secs(K.in, b), along: caravanLoop().at[at]! };
    // A ride shuts the lantern [D].
    this.lamp.shut();
    // He is on the one that stood there: the bent-for one is his now.
    if (this.extra?.stop === at) this.extra = null;
    if (this.opening) this.endOpening();
    this.carterSaid = null;
    this.goal = null;
    this.rook().action = { kind: "idle" };
    this.broadcast();
    return true;
  }
  isRiding() {
    return !!this.riding;
  }

  /** A ride's tick: out along the ring from the stop, the dark, then in along the ring to the other stop, and off. */
  private rideTick() {
    const r = this.riding!, L = caravanLoop(), v = (CARAVAN.speed * this.beatMs) / 1000, total = r.out + r.fade + r.in;
    r.k++;
    this.game.tick++;
    if (r.k <= r.out) this.rideTo(L.at[r.from]! + v * r.k);
    else if (r.k < r.out + r.fade) r.along = null;
    else if (r.k === r.out + r.fade) {
      const along = L.at[r.to]! - v * r.in, [x, y] = ringPoint(along);
      this.place(Math.round(x), Math.round(y));
      r.along = along;
      return;
    } else if (r.k < total) this.rideTo(L.at[r.to]! - v * (total - r.k));
    else {
      const [x, y] = T.stops[r.to]!;
      this.riding = null;
      this.place(x, y);
      this.caravanTick();
      this.stops();
      return this.broadcast();
    }
    this.broadcast();
  }
  /** Puts him on the tail board at a place along the ring. */
  private rideTo(along: number) {
    const me = this.rook(), [x, y] = ringPoint(along);
    this.riding!.along = along;
    me.prev = me.pos;
    me.pos = this.open(pt(Math.round(x) - this.ox, Math.round(y) - this.oy));
  }

  // ------------------------------------------------------------------ the tick

  onTick() {
    if (this.phase === "led") return this.ledTick();
    if (this.phase === "done") return this.broadcast();
    const g = this.game, me = this.rook();
    const b = this.bot?.(this);
    if (b?.answer !== undefined && this.ask) this.answer(b.answer);
    if (b?.ride !== undefined) this.ride(b.ride);
    if (b?.to && (this.phase === "town" || this.phase === "paid") && !this.riding && !this.enter) this.walkTo(pt(b.to[0], b.to[1]));
    if (this.riding) return this.rideTick();
    if (this.enter) return this.broadcast();
    g.step();
    if (me.action.kind !== "walk") this.goal = null;
    this.slide();
    if (this.phase === "paid") this.paidTick();
    else this.caravanTick(), this.lanternTick(), this.stops(), this.carter(), this.thresholds(), this.people(), this.gate();
    this.broadcast();
  }

  /** Near an edge with more city past it: the window moves to centre on him, and his walk goes on from there. */
  private slide() {
    const me = this.rook();
    if (!nearEdge(this.ox, this.oy, me.pos.x, me.pos.y)) return;
    const at = pt(me.pos.x + this.ox, me.pos.y + this.oy), w = windowFor(at.x, at.y);
    if (w.ox === this.ox && w.oy === this.oy) return;
    const goal = this.goal;
    this.useWindow(w.ox, w.oy, at);
    this.moves++;
    if (goal) {
      const to = pt(goal.x - w.ox, goal.y - w.oy);
      if (this.game.board.inside(to)) this.game.command(ROOK_ID, { action: { kind: "walk", to: this.open(to) } });
      else this.goal = null;
    }
  }

  /** The lantern by day: the street answers, the meter fills, and full, the cutpurse comes (server/day-lantern.ts). */
  private lanternTick() {
    const g = this.game, me = this.rook();
    const ev = this.lamp.step(g.tick, g.board, me.pos, g.players.filter((p) => p.id !== ROOK_ID), this.state.purse.brass);
    if (ev?.told) this.flash("Someone hooded has stepped out of a doorway.");
    if (ev?.took !== undefined) {
      this.state.purse.brass -= ev.took;
      if (ev.took) this.flash(`${ev.took} Brass taken.`);
      this.save();
    }
  }

  /** Arriving at a stop, on foot or riding, puts it on his map; the first time, its name shows. */
  private stops() {
    const i = this.atStop();
    if (i === null || this.state.stops[i]) return;
    this.state.stops[i] = true;
    this.flash(T.stopNames[i]!);
    this.save();
  }

  /** At a stop with a caravan standing, the carter asks where to [S draft]: the long line the first time, then "Where to?". */
  private carter() {
    const i = this.atStop();
    if (i === null || !this.standing(i)) return void (this.carterSaid = null);
    if (this.carterSaid?.stop === i) return;
    const first = !this.state.told.carter;
    this.carterSaid = { stop: i, who: first && i === 0 ? "The porter" : "The lead carter", text: first ? CARTER.first : CARTER.after };
    if (first) (this.state.told.carter = true), this.save();
  }

  /** The thresholds: near one, its place goes on his map; on it, he goes in (once he has stepped off it since). */
  private thresholds() {
    const c = this.city();
    for (const p of TOWN_PLACES) {
      const [x, y] = T.thresholds[p], d = Math.hypot(c.x - x, c.y - y);
      if (d <= T.see && !this.state.seen.includes(p)) (this.state.seen.push(p), this.save());
      if (d >= T.stepOff) this.away.delete(p);
      if (d > T.stepIn || this.away.has(p)) continue;
      this.away.add(p);
      this.enter = p;
      this.goal = null;
      this.rook().action = { kind: "idle" };
      return;
    }
  }

  /** The Fixer (and the truth about the hunters, if their people are on his row), and the old watchman who points out the beacon. */
  private people() {
    const c = this.city();
    const near = ([x, y]: XY) => Math.hypot(c.x - x, c.y - y) <= T.near;
    if (!near(T.fixer)) this.declined.delete("fixer");
    const here = (id: number) => !this.lamp.gone.has(id);
    if (near(T.fixer) && here(FIXER_ID) && this.state.helped.hunters && !this.state.told.fixer && !this.ask && !this.declined.has("fixer"))
      this.ask = { kind: "fixer", text: "Ask the Fixer what was done to the hunters?", choices: ["Ask him"], no: "Not now" };
    if (near(T.watchman) && here(WATCH_ID) && !this.state.told.watchman) {
      this.state.told.watchman = true;
      if (!this.state.seen.includes("beacon")) this.state.seen.push("beacon");
      this.say(WATCH_ID, "(The old watchman points out the beacon, past the outer lamps north of here: the story thread's line.)");
      this.flash("Marked on your map: the beacon.");
      this.save();
    }
  }

  /** The small gate: shut while the beacon burns low; open, it asks once more [D], then Solenne is paid and he is led away. */
  private gate() {
    const c = this.city(), near = Math.hypot(c.x - T.gate[0], c.y - T.gate[1]) <= T.gateReach;
    if (!near) return void this.declined.delete("gate");
    if (!gateOpen(this.state)) {
      if (!this.state.told.guard) {
        this.state.told.guard = true;
        if (!this.state.seen.includes("beacon")) this.state.seen.push("beacon");
        this.say(GUARD_ID, "(The gate's guard says the small gate stays shut while the beacon burns low: the story thread's line.)");
        this.save();
      } else if (!this.note || this.game.tick - this.note.at > secs(6, this.beatMs)) this.flash("The small gate is shut while the beacon burns low.");
      return;
    }
    if (!this.ask && !this.declined.has("gate"))
      this.ask = { kind: "gate", text: "Through the small gate? There is no coming back to the town after it.", choices: ["Go through"], no: "Not yet" };
  }

  /** Solenne is paid by the gate: for a few seconds she is in reach, and he talks to her or lets her go [S]. */
  private paidTick() {
    const p = this.paid!, c = this.city(), g = this.game;
    const fen = this.state.helped.pickers;
    if (fen && !p.said && Math.hypot(c.x - T.solenne[0], c.y - T.solenne[1]) <= T.talkReach) {
      p.said = true;
      this.say(ROOK_ID, "A boy called Fen said to thank you.");
    }
    if (g.tick - p.at < secs(T.paidFor, this.beatMs)) return;
    if (fen && !p.said) this.lines.push({ who: "Rook", text: "...", player: ROOK_ID, quiet: true, draft: true });
    this.state.gate = true;
    this.save();
    this.beginLed();
  }

  // ------------------------------------------------------------------ the covered way

  private beginLed() {
    this.phase = "led";
    this.paid = null;
    const shrine = shrineById(C.shrine);
    this.game = new Game(shrine, [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, { id: UNIT_ID, guild: 0 as Guild, name: "A unit man" }], this.seed(), [0, 0], { roundTicks: 1e9 });
    const me = this.rook(), u = this.game.players.find((q) => q.id === UNIT_ID)!;
    me.pos = me.prev = pt(C.start[0], C.start[1]);
    u.pos = u.prev = pt(C.start[0] + C.ahead, C.start[1]);
    me.run = u.run = false;
    this.led = { at: this.game.tick, unit: C.start[0] + C.ahead };
    this.restartClock();
    this.broadcast();
  }

  /** The led walk: the unit man's lamp goes ahead, he follows it; no choices [D]. At the hall's door it is done. */
  private ledTick() {
    const g = this.game, me = this.rook(), l = this.led!;
    l.unit = Math.min(C.end[0], l.unit + 1);
    g.command(UNIT_ID, { action: { kind: "walk", to: pt(l.unit, C.end[1]) } });
    g.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.min(C.end[0], l.unit - C.ahead), C.end[1]) } });
    g.step();
    if (me.pos.x >= C.end[0] - C.ahead && l.unit >= C.end[0]) (this.phase = "done"), this.endClock();
    this.broadcast();
  }

  // ------------------------------------------------------------------ helpers

  /** The stop he stands at, if any. */
  atStop(): number | null {
    if (this.phase !== "town") return null;
    const c = this.city();
    const i = T.stops.findIndex(([x, y]) => Math.hypot(c.x - x, c.y - y) <= T.stopReach);
    return i < 0 ? null : i;
  }
  /** Where he is, in city tiles. */
  city(): Pt {
    const me = this.rook().pos;
    return pt(me.x + this.ox, me.y + this.oy);
  }
  private open(t: Pt): Pt {
    const b = this.game?.board;
    if (!b) return t;
    const ok = (q: Pt) => b.inside(q) && b.passable(q, Mover.Walker);
    if (ok(t)) return t;
    for (let r = 1; r < 40; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const q = pt(t.x + dx, t.y + dy);
          if (ok(q)) return q;
        }
    return t;
  }
  rook() {
    return this.game.players.find((p) => p.id === ROOK_ID)!;
  }
  private say(player: number, text: string) {
    const who = this.game.players.find((p) => p.id === player)?.name ?? (player === ROOK_ID ? "Rook" : "");
    this.lines.push({ who, text, player, quiet: true, draft: true });
  }
  private flash(text: string) {
    this.note = { text, at: this.game.tick };
  }
  private save() {
    this.onSave?.(structuredClone(this.state));
  }
  private restartClock() {
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
  }
  private endClock() {
    this.stop?.();
    this.stop = null;
  }
  private broadcast() {
    if (this.lines.length) this.send?.({ t: "say", lines: this.lines.splice(0) });
    else if (!this.send) this.lines.length = 0;
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: this.beatMs });
  }

  // ------------------------------------------------------------------ views

  townView(): TownView {
    const c = this.city(), s = this.state, g = this.game;
    const led = !!this.led && (this.phase === "led" || this.phase === "done");
    return {
      phase: this.phase,
      enter: this.enter,
      stops: T.stops.map(([x, y], i) => ({ x, y, name: T.stopNames[i]!, onMap: s.stops[i]! })),
      at: this.atStop(),
      riding: !!this.riding && this.riding.along === null,
      ...this.caravanView(),
      lantern: this.lamp.view(),
      places: TOWN_PLACES.map((p) => ({ place: p, name: NAMES[p], x: T.thresholds[p][0], y: T.thresholds[p][1], seen: s.seen.includes(p) || (p !== "beacon" && p !== "bazaar" && s.purse.heard.includes(p as PlaceId)), helped: p === "beacon" ? gateOpen(s) : p !== "bazaar" && s.helped[p as PlaceId] })),
      origin: { x: this.ox, y: this.oy },
      city: { x: c.x, y: c.y },
      district: led ? null : shown(districtAt(c.x, c.y)),
      gate: { x: T.gate[0], y: T.gate[1], open: gateOpen(s) },
      tally: tally(s),
      beacon: s.beacon,
      brass: s.purse.brass,
      fragments: s.purse.fragments,
      note: this.note && g.tick - this.note.at < secs(5, this.beatMs) ? this.note : null,
      ...(this.ask ? { ask: { text: this.ask.text, choices: this.ask.choices, no: this.ask.no } } : {}),
      ...(led ? { led: { along: Math.min(1, (this.rook().pos.x - C.start[0]) / (C.end[0] - C.start[0])), door: Math.max(0, 4 * (1 - (this.rook().pos.x - C.start[0]) / C.shrink)) } } : {}),
      ...(this.phase === "done" ? { done: true as const } : {}),
    };
  }

  /** The caravans in his window (placed from the clock), the one he rides, and the carter's ask or the wait at his stop. */
  private caravanView(): Pick<TownView, "caravans" | "mine" | "carter" | "next"> {
    const on = this.phase === "town" || this.phase === "paid", t = this.time(), L = caravanLoop(), r = this.riding;
    const mine = on && r && r.along !== null ? cartsAt(r.along) : null;
    const caravans: TownView["caravans"] = [];
    if (on)
      for (let k = 0; k < L.count; k++) {
        const c = caravanAt(k, t), carts = cartsAt(c.along);
        if (!carts.some(([x, y]) => this.inWindow([x, y]))) continue;
        // The one he rides is drawn as his; a timetabled one where his is would be the same caravan twice.
        if (r && (mine ?? []).some(([x, y]) => carts.some(([a, b]) => Math.hypot(a - x, b - y) < 4))) continue;
        if (r && c.stop === r.from && r.k <= r.out) continue;
        // The opening: none down the Fixer's row but the one held at its stop.
        if (this.opening && carts.some(([x, y]) => districtAt(Math.round(x), Math.round(y)) === "The Fixer's row")) continue;
        caravans.push({ carts, stop: c.stop });
      }
    const e = this.extra;
    if (on && e) {
      const carts = cartsAt(this.extraAlong(t));
      if (carts.some(([x, y]) => this.inWindow([x, y]))) caravans.push({ carts, stop: t >= e.arrive && t < e.leave ? e.stop : null });
    }
    const at = this.atStop(), cs = this.carterSaid;
    const carter = !r && cs && at === cs.stop ? { who: cs.who, text: cs.text, list: T.stopNames.map((name, i) => ({ name, here: i === at })) } : null;
    const due = e && e.stop === at && t < e.arrive ? e.arrive - t : Infinity;
    const next = !r && at !== null && !carter ? Math.ceil(Math.min(due, nextCaravan(at, t))) : null;
    return { caravans, mine, carter, next };
  }

  storyView(): StoryView {
    const ledNow = !!this.led && (this.phase === "led" || this.phase === "done");
    const title = ledNow ? C.title : T.title;
    const base = { run: title, movement: 0, title, ring: null, mark: null, kes: 0, rival: null, note: "" };
    if (ledNow) {
      // The covered way is light-tight [S]: the lit doorway shrinking behind him, then only the unit man's lamp.
      const u = this.game.players.find((q) => q.id === UNIT_ID)!, v = this.townView();
      const pools = [{ x: u.pos.x, y: u.pos.y, r: C.lamp }, ...(v.led!.door > 0 ? [{ x: C.door[0], y: C.door[1], r: v.led!.door }] : [])];
      const run1 = { banks: 0, of: 1, lit: 0, warmth: -1, of3: 1, dark: false, shades: [], near: 99, tries: 0 };
      return { ...base, run1, dusk: { pools, sky: 0, gone: [] }, town: v };
    }
    const cue = this.phase === "town" ? this.lamp.cue(this.rook().pos, this.ox, this.oy) : undefined;
    return { ...base, citywalk: { at: this.city(), origin: { x: this.ox, y: this.oy }, district: shown(districtAt(this.city().x, this.city().y)), pace: T.pace }, town: this.townView(), ...(cue ? { cue } : {}) };
  }

  view(): RoomView {
    const led = !!this.led && (this.phase === "led" || this.phase === "done");
    return {
      code: "STORY", ...storyRoomBase(), phase: "playing", host: ROOK_ID, shrine: led ? C.shrine : windowId(this.ox, this.oy, true), teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: false })),
      countdown: 0, lastScores: null, roundTicks: this.game.roundTicks, story: this.storyView(),
    };
  }

  /**
   * The testing panel: `help:<place>` toggles a place helped; `help:all` / `help:none`; `beacon:low|steady|high|none`; `stops`
   * puts every stop on his map; `jump:<place>` puts him by a threshold; `fresh` a new town; `brass` +5 Brass.
   */
  debug(cmd: string) {
    const [k, v] = cmd.split(":"), s = this.state;
    if (k === "help" && v === "all") for (const p of PLACES) s.helped[p] = true;
    else if (k === "help" && v === "none") for (const p of PLACES) s.helped[p] = false;
    else if (k === "help" && PLACES.includes(v as PlaceId)) s.helped[v as PlaceId] = !s.helped[v as PlaceId];
    if (k === "beacon") s.beacon = v === "none" ? null : { level: v as "low" | "steady" | "high", posts: [true, true, true, true, true, true] };
    if (k === "stops") s.stops = s.stops.map(() => true);
    if (k === "brass") s.purse.brass += 5;
    if (k === "fresh") (this.state = newTown()), (this.phase = "town"), (this.away.clear());
    this.save();
    if (k === "jump" && TOWN_PLACES.includes(v as TownPlace)) {
      // Beside the threshold, a step past its reach, so walking onto it takes him in.
      const [x, y] = T.thresholds[v as TownPlace];
      return this.place(x, y + T.stepOff + 1);
    }
    if (k === "gate") return this.place(T.gate[0], T.gate[1] + 4);
    if (this.phase === "town") this.refigure();
    this.broadcast();
  }

  /** The page took him in: the room waits, then is closed. For tests: clear it as if he came straight back out. */
  clearEnter() {
    this.enter = null;
  }
}
