// Arc 1 Part 3, the town: the fallen (engine/fallen.ts has the board and every dial). A rough on a plain board, stand-in looks, no
// lines.
//
// Five decks one above another (laid out up the page), joined by ladders and the hoist shaft. Each deck's door is a grate that only
// opens with light on it [L]. He can't take a light up a ladder. He sends one up the shaft instead: pushed into it, it rises past
// every deck and stops at the first shut hatch. He climbs after it in the dark on his 6 seconds [L], and pulls it off the shaft and
// through that deck's grate. Each deck's own sleeping light is the way back if he loses it. Out of warmth he is back on the last deck
// whose door he opened; nothing else is lost. Through the top deck's door, the shrine, and it is done.

import { Board, DIRS, Mover, Tile, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { FALLEN, deckOf, deckY0, onBoard, pastGrate } from "../engine/fallen.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const F = FALLEN;
const ROOK_ID = 1, FALLEN0 = 2;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const P = (l: readonly [number, number]) => pt(l[0], l[1]);
type XY = { x: number; y: number };

export interface FallenBotView {
  tick: number;
  rook: XY;
  deck: number;
  lantern: boolean;
  warmth: number;
  climbing: boolean;
  held: number | null;
  lights: { id: number; x: number; y: number; deck: number; flying: boolean; asleep: boolean }[];
  /** Each deck's hatch (in its ceiling): open, and stuck. */
  hatches: { open: boolean; stuck: boolean; ladderShut?: boolean }[];
  /** Each deck's grate: open now. */
  grates: boolean[];
  /** The last deck whose door he opened (0: none yet). */
  door: number;
  backs: number;
  walking: boolean;
  end: boolean;
}
export type FallenAct = { to?: XY; pull?: number; push?: number; lever?: true; lantern?: boolean; idle?: true } | null;

export interface FallenView {
  shard: { shown: boolean };
  /** The lantern-as-light test is on (FallenRoom.lanternLight). */
  lanternLight?: true;
  /** With it, the ladders' hatches obey the levers too; and which decks' ladder hatches are shut (indices). */
  laddersLock?: true;
  ladderShut?: number[];
  warmth: number;
  /** "Cold": shown once 75% of his warmth is gone [L]. */
  cold?: true;
  decks: { y0: number; grate: boolean; hatch: "open" | "shut" | "stuck" | null; adds: string }[];
  /** Where each deck's shaft, lever, ladders are (board tiles), for the look. */
  shaft: { x: number; rows: number[] };
  lever: XY;
  ladder: XY;
  ups: (XY | null)[];
  fire: XY & { r: number };
  rail: XY[];
  lamp: XY;
  /** Every light (lit, flying, or asleep), and the lit pools for the dark. */
  lights: { x: number; y: number; asleep: boolean }[];
  pools: { x: number; y: number; r: number }[];
  deck: number;
  door: number;
  climbing?: true;
  note?: string;
  backs: number;
  end?: { at: number; done?: true };
}

export class FallenRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private lantern = false;
  private warmth = 1;
  private sleeping = new Map<number, Pt>();
  private flights = new Map<number, Pt>();
  private hatchOpen: boolean[] = [];
  private gratesOpen: boolean[] = [];
  private door = 0;
  private climb: { at: number; to: Pt } | null = null;
  private back: { at: number } | null = null;
  private going: { kind: "lever" } | null = null;
  private ladderAim: Pt | null = null;
  /**
   * The lantern as light (the gameplay thread's test, 31 Dec; on by default since Ladi's lantern ruling, 31 Dec: "Real light, and
   * always seen"; the panel's "lantern" cycles it). Open, it warms him, opens a
   * grate and works a lever like any light; but while it is open every hatch above his deck is held shut, the shaft's (seen closing)
   * and the ladder's (he can't climb on up), with a call from the foot the first time. Shut, the ladders let go; a shaft hatch it
   * shut stays shut until he works its lever. Deck 3's stuck hatch stays stuck. No timers.
   */
  lanternLight = true;
  /**
   * The second test (the gameplay thread, 31 Dec): with lanternLight, the ladder's hatch obeys the deck's lever too. Any hatch the
   * lantern shut, shaft or ladder, stays shut after he closes it, until he works that deck's lever with one of the wreck's lights on
   * it (lantern light on a lever doesn't count).
   */
  laddersLock = true;
  /** Each deck's ladder hatch (over its ladder on up), shut by the lantern (laddersLock). */
  private ladderShut: boolean[] = [];
  private called = false;
  private ladderHeld = -9;
  private note: { text: string; at: number } | null = null;
  private end: { at: number; done?: true } | null = null;
  readonly times: Partial<Record<string, number>> = {};
  /** Each time the cold sent him back: from which deck, and when (s). */
  readonly backs: { deck: number; at: number }[] = [];
  /** Each climb up a ladder: from deck to deck, and how long (s) he was in the dark from the last lit tile to the next. */
  readonly darks: { from: number; to: number; secs: number }[] = [];
  private darkSince = -1;
  /** The longest he has been in the dark at a stretch, on a deck or between them (s). */
  darkMost = 0;
  private darkFrom = 1;
  private t0 = 0;
  bot: ((v: FallenBotView) => FallenAct) | null = null;
  readonly run = "fallen";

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
    const mode = msg.toggleMode ? (this.rook().mode === "pull" ? "push" : "pull") : this.rook().mode;
    if (action.kind === "staff") return void (mode === "push" ? this.push(action.wisp) : this.pull(action.wisp));
    if (action.kind === "walk") return this.tap(pt(action.to.x, action.to.y));
    g.command(ROOK_ID, { action });
  }

  start() {
    const shrine = shrineById(F.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, ...F.fallen.map((_, i) => ({ id: FALLEN0 + i, guild: 0 as Guild, name: "One of the fallen" }))];
    this.game = new Game({ ...shrine, board }, roster, this.seed() || 1, [F.decks, 0], { roundTicks: 1e9 });
    buryBank(this.game.board);
    const g = this.game;
    g.pullReach = F.pullReach;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    this.sleeping.clear();
    this.flights.clear();
    g.wisps.forEach((w, i) => {
      const at = P(onBoard(i + 1, F.deckDefs[i]!.own));
      w.pos = w.prev = at;
      (w.target = null), (w.holder = null);
      g.away.set(w.id, 1e9);
      g.noBank.add(w.id);
      this.sleeping.set(w.id, at);
    });
    this.hatchOpen = F.deckDefs.map((d) => d.hatch === "stuck");
    this.gratesOpen = F.deckDefs.map(() => true);
    for (let d = 1; d <= F.decks; d++) this.setGrate(d, false);
    this.lantern = false;
    this.called = false;
    this.ladderHeld = -9;
    this.ladderShut = F.deckDefs.map(() => false);
    this.warmth = 1;
    this.door = 0;
    this.climb = null;
    this.back = null;
    this.going = null;
    this.ladderAim = null;
    this.note = null;
    this.end = null;
    this.backs.length = 0;
    this.darks.length = 0;
    this.darkMost = 0;
    this.darkSince = -1;
    this.t0 = g.tick;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.put(ROOK_ID, P(onBoard(1, F.start)));
    F.fallen.forEach((l, i) => this.put(FALLEN0 + i, P(onBoard(1, l))));
    this.mark("start");
    // At the foot the fallen ask how he fell; "I fell." [S]. One of them tells him everyone who lands here tries the climb once [S].
    this.say("(The fallen's lines at the foot are the story thread's.)");
    this.broadcast();
  }

  private playing() {
    return !!this.game && !this.end;
  }

  onTick() {
    const g = this.game;
    if (!g || this.end?.done) return;
    if (this.end) {
      g.tick++;
      if (g.tick - this.end.at >= secs(F.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.back) {
      g.tick++;
      if (g.tick - this.back.at >= secs(F.backBeat)) this.sendBack();
      return this.broadcast();
    }
    if (this.climb) {
      g.tick++;
      this.flight();
      this.warm();
      if (!this.back && g.tick - this.climb.at >= secs(F.climb)) {
        const to = this.climb.to;
        this.climb = null;
        this.put(ROOK_ID, to);
      }
      return this.broadcast();
    }
    const before = { ...this.rook().pos };
    this.drive();
    g.step();
    this.flight();
    this.grates();
    this.wake();
    this.holdHatches();
    this.arrive();
    this.ladders(before);
    this.doors();
    this.warm();
    this.broadcast();
  }

  // ------------------------------------------------------------------ the staff and the shaft

  private pull(id: number) {
    if (!this.playing() || this.climb || this.flights.has(id) || this.game.away.has(id)) return;
    this.going = null;
    this.game.command(ROOK_ID, { action: { kind: "staff", wisp: id }, ...(this.rook().mode !== "pull" ? { toggleMode: true } : {}) });
  }

  /** A push: the light leaves the staff and goes on in a straight line (one of the eight), until something solid or a shut grate stops it, or it reaches the shaft. */
  private push(id: number) {
    if (!this.playing() || this.climb) return;
    const g = this.game, w = g.wisps[id], me = this.rook();
    if (!w || g.away.has(id) || this.flights.has(id)) return;
    if (cheb(me.pos, w.pos) > F.pushReach || !g.board.canSee(me.pos, w.pos)) return;
    const a = Math.atan2(w.pos.y - me.pos.y, w.pos.x - me.pos.x), k = Math.round(a / (Math.PI / 4));
    const dir = pt(Math.round(Math.cos((k * Math.PI) / 4)), Math.round(Math.sin((k * Math.PI) / 4)));
    if (!dir.x && !dir.y) return;
    if (this.held(id)) g.command(ROOK_ID, { action: { kind: "idle" } });
    me.action = { kind: "idle" };
    (w.target = null), (w.holder = null);
    this.going = null;
    this.mark("push");
    // Already over the shaft (it stopped under a shut hatch): any push sends it up.
    if (this.inShaft(w.pos)) return void (this.hatchOpen[deckOf(w.pos.y) - 1] && this.rise(id));
    this.flights.set(id, dir);
  }

  private inShaft(p: Pt) {
    const d = deckOf(p.y);
    return d > 0 && p.x === F.shaft[0] && F.shaft[1].includes(p.y - deckY0(d));
  }

  private flight() {
    const g = this.game, b = g.board;
    for (const [id, d] of [...this.flights]) {
      const w = g.wisps[id]!;
      w.prev = { ...w.pos };
      (w.target = null), (w.holder = null);
      for (let n = 0; n < F.flight; n++) {
        if (!b.canStep(w.pos, d.x, d.y, Mover.Wisp)) {
          this.flights.delete(id);
          break;
        }
        w.pos = pt(w.pos.x + d.x, w.pos.y + d.y);
        if (this.inShaft(w.pos)) {
          this.rise(id);
          break;
        }
      }
    }
  }

  /** In the shaft: up past every deck whose hatch is open, to the first shut one (or the top). It stops there, in that deck's shaft. */
  private rise(id: number) {
    const w = this.game.wisps[id]!;
    let d = deckOf(w.pos.y);
    const row = w.pos.y - deckY0(d);
    while (d < F.decks && this.hatchOpen[d - 1]) d++;
    w.pos = w.prev = pt(F.shaft[0], deckY0(d) + row);
    this.flights.delete(id);
    this.mark("sent");
    this.mark(`sent-to-${d}`);
  }

  // ------------------------------------------------------------------ the decks

  private setGrate(d: number, open: boolean) {
    if (this.gratesOpen[d - 1] === open) return;
    const b = this.game.board, y0 = deckY0(d);
    // Not shut on anyone standing in it, or on a light in it.
    if (!open && (this.game.players.some((p) => p.pos.x === F.partX && deckOf(p.pos.y) === d && F.grate.includes(p.pos.y - y0)) || this.live().some((w) => w.pos.x === F.partX && deckOf(w.pos.y) === d && F.grate.includes(w.pos.y - y0)))) return;
    this.gratesOpen[d - 1] = open;
    for (const y of F.grate) b.tiles[(y0 + y) * b.width + F.partX] = open ? Tile.Floor : Tile.Rock;
    b.version++;
  }

  /** A grate is open while a lit light is on it (within `doorLit` of it) [L]. */
  private grates() {
    for (let d = 1; d <= F.decks; d++) {
      const y0 = deckY0(d);
      const me = this.rook().pos;
      const lit = this.live().some((w) => F.grate.some((y) => Math.hypot(w.pos.x - F.partX, w.pos.y - (y0 + y)) <= F.doorLit)) || (this.ownLight() && !this.climb && F.grate.some((y) => Math.hypot(me.x - F.partX, me.y - (y0 + y)) <= F.doorLit));
      this.setGrate(d, lit);
    }
  }

  /** The first time he is past a deck's grate, that deck's door counts as opened (where the cold sends him back to). The top's: done. */
  private doors() {
    const me = this.rook().pos, d = deckOf(me.y);
    if (!d || !pastGrate(me.x) || d <= this.door) return;
    this.door = d;
    this.mark(`door-${d}`);
    if (d === F.decks) {
      this.end = { at: this.game.tick };
      this.mark("end");
      this.rook().action = { kind: "idle" };
      // The shrine: the rail, the lamp never lit, the ring of outer lamps below [S]. The story thread's, not written here.
      this.say("(At the top: the rail and the lamp. The story thread's lines.)");
    }
  }

  /**
   * Going to a ladder (tapping it) and getting there climbs it: up from the ladder on up (any light on his staff stays below), down
   * from where the one from below comes up. Only crossing a ladder's tile on the way somewhere else doesn't.
   */
  private ladders(before: Pt) {
    const me = this.rook(), d = deckOf(me.pos.y), aim = this.ladderAim;
    if (!d || !aim || me.pos.x !== aim.x || me.pos.y !== aim.y) return;
    // The ladder's hatch is held shut over him while his lantern is open as light: he climbs the moment he shuts it.
    if ((this.ownLight() || (this.laddersLock && this.ladderShut[d - 1])) && d < F.decks && me.pos.x === onBoard(d, F.ladder)[0] && me.pos.y === onBoard(d, F.ladder)[1]) {
      if (this.ladderHeld !== this.game.tick - 1) this.flash(this.ownLight() ? "The hatch over the ladder is held shut while your lantern is open." : "The hatch over the ladder is shut. Its lever, with a light on it, opens it.");
      this.ladderHeld = this.game.tick;
      return;
    }
    this.ladderAim = null;
    void before;
    const [lx, ly] = [me.pos.x, me.pos.y - deckY0(d)];
    if (d < F.decks && lx === F.ladder[0] && ly === F.ladder[1]) return this.startClimb(P(onBoard(d + 1, F.deckDefs[d]!.up!)), d, d + 1);
    const up = F.deckDefs[d - 1]!.up;
    if (up && lx === up[0] && ly === up[1]) {
      const [x, y] = onBoard(d - 1, F.ladder);
      return this.startClimb(pt(x, y + 1), d, d - 1);
    }
  }

  private startClimb(to: Pt, from: number, toDeck: number) {
    const g = this.game, me = this.rook();
    if (me.action.kind === "staff") g.command(ROOK_ID, { action: { kind: "idle" } });
    me.action = { kind: "idle" };
    me.path = [];
    me.pathGoal = null;
    this.going = null;
    this.climb = { at: g.tick, to };
    this.ladderAim = null;
    this.mark(`climb-${from}-${toDeck}`);
  }

  private leverDeck() {
    const me = this.rook().pos, d = deckOf(me.y);
    return d && cheb(me, P(onBoard(d, F.lever))) <= 1 ? d : 0;
  }

  /** The hatch lever: works only with a lit light on it [L]. Deck 3's is stuck. */
  private lever() {
    const d = this.leverDeck();
    if (!d || d === F.decks) return;
    const lv = P(onBoard(d, F.lever));
    const real = this.live().some((w) => Math.hypot(w.pos.x - lv.x, w.pos.y - lv.y) <= F.leverLit);
    if (!this.ownLight() && !real) return this.flash("It's too dark here to work the lever.");
    // A wreck light on it opens the ladder's hatch too (laddersLock); lantern light alone doesn't hold it open.
    if (this.laddersLock && real && !this.ownLight() && this.ladderShut[d - 1]) (this.ladderShut[d - 1] = false), this.mark(`ladder-open-${d}`);
    if (F.deckDefs[d - 1]!.hatch === "stuck") return this.flash("The hatch above is stuck open. The lever won't move it.");
    this.hatchOpen[d - 1] = !this.hatchOpen[d - 1];
    this.mark(`hatch-${d}-${this.hatchOpen[d - 1] ? "open" : "shut"}`);
  }

  private wake() {
    if (!this.lantern) return;
    const g = this.game, me = this.rook().pos;
    for (const [id, p] of [...this.sleeping]) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > F.wake || deckOf(p.y) !== deckOf(me.y)) continue;
      g.away.delete(id);
      const w = g.wisps[id]!;
      w.pos = w.prev = p;
      (w.target = null), (w.holder = null);
      this.sleeping.delete(id);
      this.mark("woke");
      this.mark(`woke-${deckOf(p.y)}`);
    }
  }

  // ------------------------------------------------------------------ the cold

  private litAt(p: Pt) {
    const d = deckOf(p.y);
    if (d === 1) {
      const [fx, fy] = onBoard(1, F.fire.at);
      if (Math.hypot(p.x - fx, p.y - fy) <= F.fire.r) return true;
    }
    return this.live().some((w) => deckOf(w.pos.y) === d && Math.hypot(w.pos.x - p.x, w.pos.y - p.y) <= F.glow);
  }

  /** His open lantern, as light (lanternLight). */
  private ownLight() {
    return this.lanternLight && this.lantern;
  }
  /** While his lantern is open as light: every shaft hatch above his deck shuts and is held (the stuck one stays as it is). */
  private holdHatches() {
    if (!this.ownLight() || this.climb) return;
    const d = deckOf(this.rook().pos.y);
    if (!d) return;
    let shut = false;
    for (let i = d - 1; i < F.decks - 1; i++) {
      if (this.laddersLock && !this.ladderShut[i]) (this.ladderShut[i] = true), this.mark(`ladder-held-${i + 1}`), (shut = true);
      if (F.deckDefs[i]!.hatch !== "shut" || !this.hatchOpen[i]) continue;
      this.hatchOpen[i] = false;
      this.mark(`held-${i + 1}`);
      shut = true;
    }
    if (!shut && this.called) return;
    if (!this.called) (this.called = true), this.mark("call"), this.say("(A call from the foot as the hatches above slam shut: the story thread's line.)");
  }

  private warm() {
    const g = this.game, me = this.rook().pos, per = TICK_MS / 1000;
    const lit = !this.climb && (this.litAt(me) || this.ownLight());
    if (lit) {
      if (this.darkSince >= 0) {
        const to = deckOf(me.y);
        const secs = Math.round(((g.tick - this.darkSince) * TICK_MS) / 100) / 10;
        if (to !== this.darkFrom) this.darks.push({ from: this.darkFrom, to, secs });
        this.darkMost = Math.max(this.darkMost, secs);
        this.darkSince = -1;
      }
      this.warmth = Math.min(1, this.warmth + per / F.warmth.back);
      return;
    }
    if (this.darkSince < 0) (this.darkSince = g.tick), (this.darkFrom = deckOf(me.y) || this.darkFrom);
    this.warmth = Math.max(0, this.warmth - per / F.warmth.alone);
    if (this.warmth > 0 || this.back) return;
    this.back = { at: g.tick };
    const d = this.climb ? deckOf(this.climb.to.y) : deckOf(me.y);
    this.backs.push({ deck: d, at: ((g.tick - this.t0) * TICK_MS) / 1000 });
    this.mark("back");
    this.flash("Too cold. Back to the last deck whose door you opened.");
  }

  /** Back on the last deck whose door he opened, by its ladder on up (or at the foot), warm again. Nothing else changes. */
  private sendBack() {
    this.back = null;
    this.climb = null;
    this.darkSince = -1;
    const at = this.door ? (() => {
      const [x, y] = onBoard(this.door, F.ladder);
      return pt(x, y - 1);
    })() : P(onBoard(1, F.start));
    this.put(ROOK_ID, at);
    this.warmth = 1;
    this.lantern = false;
  }

  // ------------------------------------------------------------------ taps

  tap(to: Pt) {
    if (!this.playing() || this.climb) return;
    const g = this.game, d = deckOf(to.y);
    this.going = null;
    if (d && to.x === F.lever[0] && to.y - deckY0(d) === F.lever[1]) {
      if (this.leverDeck() === d) return g.command(ROOK_ID, { action: { kind: "idle" } }), this.lever();
      const beside = this.beside(to);
      if (!beside) return;
      this.going = { kind: "lever" };
      return void g.command(ROOK_ID, { action: { kind: "walk", to: beside } });
    }
    if (!g.board.passable(to, Mover.Walker)) return;
    // A ladder: climbed once he gets there.
    const lx = to.x, ly = to.y - deckY0(d), up = d ? F.deckDefs[d - 1]!.up : null;
    this.ladderAim = d && ((d < F.decks && lx === F.ladder[0] && ly === F.ladder[1]) || (up && lx === up[0] && ly === up[1])) ? to : null;
    const me = this.rook().pos;
    if (this.ladderAim && me.x === to.x && me.y === to.y) return this.ladders(me);
    g.command(ROOK_ID, { action: { kind: "walk", to } });
  }

  private arrive() {
    if (!this.going) return;
    if (this.leverDeck()) return (this.going = null), this.game.command(ROOK_ID, { action: { kind: "idle" } }), this.lever();
    if (this.rook().action.kind !== "walk") this.going = null;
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

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView());
    if (!a) return;
    if (a.lantern !== undefined) this.lantern = a.lantern;
    if (a.lever) return this.tap(P(onBoard(deckOf(this.rook().pos.y), F.lever)));
    if (a.push !== undefined) return this.push(a.push);
    if (a.pull !== undefined) return this.pull(a.pull);
    if (a.idle) return void this.game.command(ROOK_ID, { action: { kind: "idle" } });
    if (a.to) this.tap(pt(Math.round(a.to.x), Math.round(a.to.y)));
  }

  botView(): FallenBotView {
    const g = this.game, a = this.rook().action;
    return {
      tick: g.tick - this.t0,
      rook: { ...this.rook().pos },
      deck: deckOf(this.rook().pos.y),
      lantern: this.lantern,
      warmth: this.warmth,
      climbing: !!this.climb || !!this.back,
      held: a.kind === "staff" ? a.wisp : null,
      lights: g.wisps.map((w) => {
        const s = this.sleeping.get(w.id);
        const p = s ?? w.pos;
        return { id: w.id, x: p.x, y: p.y, deck: deckOf(p.y), flying: this.flights.has(w.id), asleep: !!s };
      }),
      hatches: this.hatchOpen.map((open, i) => ({ open, stuck: F.deckDefs[i]!.hatch === "stuck", ...(this.ladderShut[i] ? { ladderShut: true } : {}) })),
      grates: [...this.gratesOpen],
      door: this.door,
      backs: this.backs.length,
      walking: a.kind === "walk" || !!this.going,
      end: !!this.end,
    };
  }

  // ------------------------------------------------------------------ helpers

  private rook() {
    return this.game.players[0]!;
  }
  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }
  private held(id: number) {
    const a = this.rook().action;
    return a.kind === "staff" && a.wisp === id;
  }
  private put(id: number, p: Pt) {
    const q = this.game.players.find((x) => x.id === id)!;
    q.pos = q.prev = pt(p.x, p.y);
    q.action = { kind: "idle" };
    q.path = [];
    q.pathGoal = null;
    this.game.command(id, { action: { kind: "idle" } });
  }
  private mark(k: string) {
    if (this.times[k] === undefined) this.times[k] = this.game.tick - this.t0;
  }
  private say(text: string) {
    this.lines.push({ who: "", text });
  }
  private flash(text: string) {
    this.note = { text, at: this.game.tick };
  }

  // ------------------------------------------------------------------ views

  private fallenView(): FallenView {
    const g = this.game, [fx, fy] = onBoard(1, F.fire.at);
    const lights = [...this.live().map((w) => ({ x: w.pos.x, y: w.pos.y, asleep: false })), ...[...this.sleeping.values()].map((p) => ({ x: p.x, y: p.y, asleep: true }))];
    return {
      shard: { shown: this.lantern },
      ...(this.lanternLight ? { lanternLight: true as const, ...(this.laddersLock ? { laddersLock: true as const } : {}), ladderShut: this.ladderShut.map((x, i) => (x || (this.ownLight() && i >= deckOf(this.rook().pos.y) - 1 && i < F.decks - 1) ? i : -1)).filter((i) => i >= 0) } : {}),
      warmth: Math.round(this.warmth * 100) / 100,
      ...(this.warmth <= 1 - F.warmth.hint ? { cold: true as const } : {}),
      decks: F.deckDefs.map((d, i) => ({ y0: deckY0(i + 1), grate: this.gratesOpen[i]!, hatch: d.hatch === null ? null : d.hatch === "stuck" ? "stuck" : this.hatchOpen[i] ? "open" : "shut", adds: d.adds })),
      shaft: { x: F.shaft[0], rows: [...F.shaft[1]] },
      lever: { x: F.lever[0], y: F.lever[1] },
      ladder: { x: F.ladder[0], y: F.ladder[1] },
      ups: F.deckDefs.map((d) => (d.up ? { x: d.up[0], y: d.up[1] } : null)),
      fire: { x: fx, y: fy, r: F.fire.r },
      rail: F.rail.map((l) => {
        const [x, y] = onBoard(F.decks, l);
        return { x, y };
      }),
      lamp: (() => {
        const [x, y] = onBoard(F.decks, F.lamp);
        return { x, y };
      })(),
      lights,
      pools: [{ x: fx, y: fy, r: F.fire.r }, ...this.live().map((w) => ({ x: w.pos.x, y: w.pos.y, r: F.glow }))],
      deck: deckOf(this.rook().pos.y),
      door: this.door,
      ...(this.climb ? { climbing: true as const } : {}),
      ...(this.note && g.tick - this.note.at < secs(4) ? { note: this.note.text } : {}),
      backs: this.backs.length,
      ...(this.end ? { end: { ...this.end } } : {}),
    };
  }

  storyView(): StoryView {
    return { run: F.title, movement: 0, title: F.title, ring: null, mark: null, kes: 0, rival: null, note: "", fallen: this.fallenView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: F.shrine,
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

  /** The testing panel: `restart`; `up` (to the next deck, by its door, with the deck's own light woken beside him). */
  debug(cmd: string) {
    if (cmd === "restart") return this.start();
    // The panel's button goes off, then the lantern as light, then with the ladders on the levers too, then off.
    if (cmd === "lantern") return void (this.lanternLight && !this.laddersLock ? (this.laddersLock = true) : ((this.lanternLight = !this.lanternLight), (this.laddersLock = false)), this.start());
    if (cmd === "up" && !this.end) {
      const d = Math.min(F.decks, Math.max(1, deckOf(this.rook().pos.y)) + 1);
      this.door = Math.max(this.door, d - 1);
      const [x, y] = onBoard(d, F.deckDefs[d - 1]!.up!);
      this.put(ROOK_ID, pt(x, y));
      this.climb = null;
      this.warmth = 1;
    }
  }
}
