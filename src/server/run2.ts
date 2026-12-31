// Arc 1 Part 2, piece 2: run 2, the crew's brazier (engine/run2.ts has the place, the numbers and the
// words). A standard run with no clock and no way to lose: Rook and three of the crew pull for one
// brazier; past warm only his lights take, a crew light at the rim fizzes out uncounted, and the crew
// bring him lights to finish instead. On the sixteenth bank control is taken from the player: Rook
// walks for the cart, the lines of light run under his boots, the cage lights, and two of the crew take
// his arms. No results screen: the walk's `done` hands on to the next piece.

import { voiced } from "../engine/voiced.js";
import { pt, type Pt } from "../engine/board.js";
import { BOT_MEDIUM, botCommand } from "../engine/bot.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { crewCommand, type CrewState } from "../engine/kindling.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { RUN2 } from "../engine/run2.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import type { CampLine } from "../engine/camp.js";
import { panelTicks, type PanelsId } from "../engine/panels.js";
import { cleanAction } from "./granny.js";
import { YARD_BOY, YardEnding, YardWalkIn, yardLineTicks } from "./run2-scene.js";
import { run3Starts } from "../engine/run2-scene.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1;
/** The crew's ids, in RUN2.people's order. */
const ID: Record<string, number> = Object.fromEntries(RUN2.people.map((p, i) => [p.key, 2 + i]));
const PULLERS = RUN2.people.filter((p) => "pulls" in p).map((p) => ID[p.key]!);

type Run2 = NonNullable<StoryView["run2"]>;

export class Run2Room {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  /** Banks that counted, and the crew's that fizzed past warm (with the tick and where). */
  private filled = 0;
  private fizz: { tick: number; x: number; y: number } | null = null;
  private fizzed = 0;
  /** Who last pulled each light, so a bank knows whose it was. */
  private lastPull = new Map<number, number>();
  private crew = new Map<number, CrewState>();
  /** Barks: the next tick one is due, the last said and by whom, and the tick of the last line of any kind. */
  private nextBark = RUN2.bark.first;
  private lastBark = -1;
  /** The barks already said this run: each is said once at most (Ladi, 13 Dec: "make the people not repeat their lines"). */
  private barked = new Set<number>();
  private lastBarker = -1;
  private lastRookBank = -99;
  private fizzSay = false;
  private ladSaid = false;
  private ladUntil = -1;
  private idleBark = RUN2.bark.first;
  private lastLine = -99;
  /** The tick the line now being said ends on. */
  private lineEnd = -99;
  /** The ending: the tick it began, his steps since, when the lines ran and the bars lit, when both had him, and done. */
  private end: { at: number; steps: number; from: Pt; lines?: number; lit?: number; held?: number; done?: true } | null = null;
  /** Rook's banks, for tests. */
  private rookBanks = 0;
  /** The walk in before the run (RUN2.walkIn), while it is under way; and the ending on the board (RUN2.end.scene), from the end of the cheer. server/run2-scene.ts. */
  private inn: YardWalkIn | null = null;
  private yard: YardEnding | null = null;
  /** A still up over the paused map (engine/panels.ts): the room waits for the page, or `panelTicks` at most. */
  private panels: { id: PanelsId; n: number; ticks: number } | null = null;
  private panelsN = 0;
  /** The tick the nightshades past the walls leave (RUN2.shades), or -1. */
  private shadesGo = -1;

  /** Played as part of Part 2's chain: the end hands on to the page. */
  chain = false;
  /** The offspring's coming, to Solenne's light, is a film on the page (engine/film.ts "yard"). */
  film = false;
  /** For the screenshot scripts: an average player's bot plays Rook. */
  auto = false;
  beatMs = TICK_MS;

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
    switch (msg.t) {
      case "ping":
        return send({ t: "pong", at: Number(msg.at) || 0 });
      case "hello":
        this.send = send;
        send({ t: "welcome", you: ROOK_ID, token: "" });
        return this.begin();
      case "panels":
        if (this.panels && msg.done === this.panels.n) this.panels = null;
        return;
      case "on":
        // Shown at once, not on the next tick: the page holds the film's white until it hears.
        return this.yard?.filmed(!!msg.live) ? this.broadcast() : undefined;
      case "act": {
        // Once it is full he is not the player's any more.
        if (this.end || this.inn?.locked) return;
        const action = cleanAction(msg.action, this.game);
        this.game.command(ROOK_ID, { action, toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode });
        return;
      }
    }
  }

  /** With RUN2.walkIn, first the walk in from the north gate, on a board with no lights out; `walked`: that is over, and the run starts as it always has. */
  begin(walked = false) {
    const shrine = shrineById(RUN2.shrine);
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, ...RUN2.people.map((p) => ({ id: ID[p.key]!, guild: 0 as Guild, name: p.name }))];
    this.inn = this.yard = this.panels = null;
    this.shadesGo = -1;
    if (RUN2.walkIn && !walked) {
      this.game = new Game(shrine, roster, this.seed(), [0, 0], { roundTicks: 1e9 });
      this.filled = this.fizzed = this.rookBanks = 0;
      this.fizz = this.end = null;
      this.inn = new YardWalkIn(this.game, TICK_MS, ID, this.auto);
      this.restartClock(TICK_MS);
      return this.broadcast();
    }
    // No clock: it ends when the brazier is full.
    this.game = new Game(shrine, roster, this.seed(), [RUN2.wisps, 0], { roundTicks: 1e9 });
    this.game.respawnPause = RUN2.respawnPause;
    this.s = this.seed() || 1;
    const c = this.game.board.center;
    const put = (id: number, at: readonly [number, number]) => {
      const p = this.player(id);
      p.pos = p.prev = pt(c.x + Math.round(at[0]), c.y + Math.round(at[1]));
    };
    put(ROOK_ID, RUN2.rook);
    for (const p of RUN2.people) put(ID[p.key]!, p.at);
    this.filled = this.fizzed = this.rookBanks = 0;
    this.fizz = this.end = null;
    this.lastPull.clear();
    this.crew = new Map(PULLERS.map((id) => [id, { wisp: null, fed: null, drop: null, skip: new Map() }]));
    this.nextBark = RUN2.bark.first;
    this.lastBark = this.lastBarker = -1;
    this.barked.clear();
    this.lastRookBank = -99;
    this.fizzSay = false;
    this.ladSaid = false;
    this.ladUntil = -1;
    this.idleBark = RUN2.bark.first;
    this.lastLine = -99;
    this.lineEnd = -99;
    this.restartClock(TICK_MS);
    this.broadcast();
  }

  private restartClock(ms: number) {
    this.endClock();
    this.beatMs = ms;
    this.stop = this.clock.every(ms, () => this.onTick());
  }

  onTick() {
    const g = this.game;
    if (this.end?.done) return;
    // A still is up: everything waits for it (or for panelTicks, if the page never answers).
    if (this.panels) {
      if (++this.panels.ticks <= panelTicks(this.panels.id)) return;
      this.panels = null;
    }
    // The walk in: nobody pulls; on his place, his thought, and then the run.
    if (this.inn) {
      const start = this.inn.tick();
      if (this.inn.line) this.lines.push(this.inn.line), (this.inn.line = null);
      if (start) return this.flush(), this.begin(true);
      g.step();
      return this.broadcast();
    }
    if (this.end) this.ending();
    else {
      if (this.auto) {
        const cmd = botCommand(g, ROOK_ID, BOT_MEDIUM, () => this.rand());
        if (cmd) g.command(ROOK_ID, cmd);
      }
      this.pull();
    }
    const was = new Map(g.wisps.map((w) => [w.id, { x: w.pos.x, y: w.pos.y }]));
    g.step();
    for (const p of g.players)
      if (p.action.kind === "staff") {
        // He takes up a light one of the crew had been bringing: the gate one's "Left one's yours, friend!".
        // (From the lantern man, once Outrider has said why: his own "Take it, take it, it's doing nothing with me.".)
        const from = this.lastPull.get(p.action.wisp) ?? ROOK_ID;
        if (!this.end && p.id === ROOK_ID && this.filled >= RUN2.warm && from !== ROOK_ID) this.bark(from === ID.lantern && this.fizzed > 0 && !this.fizzSay ? 13 : 0);
        this.lastPull.set(p.action.wisp, p.id);
      }
    // He runs by the cook's pot: "Mind the pot!".
    if (!this.end) {
      const me = this.player(ROOK_ID), cook = this.player(ID.cook!);
      if (me.action.kind === "walk" && Math.max(Math.abs(me.pos.x - cook.pos.x), Math.abs(me.pos.y - cook.pos.y)) <= RUN2.bark.potNear) this.bark(2);
    }
    if (!this.end) this.count(was);
    this.broadcast();
  }

  // ------------------------------------------------------------------ the run

  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }

  /** The crew pull for it, badly; past warm they bring him lights instead, and dawdle. */
  private pull() {
    const g = this.game, warm = this.filled >= RUN2.warm;
    for (const id of PULLERS) {
      let cmd;
      if (warm) {
        if (this.rand() < RUN2.dawdle) continue;
        const st = this.crew.get(id)!;
        cmd = crewCommand(g, id, ROOK_ID, st, [...this.crew.values()].filter((x) => x !== st));
      } else cmd = botCommand(g, id, RUN2.crew, () => this.rand());
      if (cmd) g.command(id, cmd);
    }
  }

  private count(was: Map<number, { x: number; y: number }>) {
    const g = this.game;
    let scored = -1;
    for (const b of g.banks) {
      const who = this.lastPull.get(b.wisp) ?? 0;
      this.lastPull.delete(b.wisp);
      // Past warm a crew light gutters at the rim and does not count (it comes back out like any other).
      if (who !== ROOK_ID && this.filled >= RUN2.warm) {
        this.fizzed++;
        this.fizz = { tick: g.tick, ...(was.get(b.wisp) ?? g.board.center) };
        // The first one: Outrider says what it means (once, after any line just said). After that, the lantern man's "I've got it. I haven't got it.".
        if (this.fizzed === 1 && RUN2.firstFizz.on) this.fizzSay = true;
        // (The lamp hand's own: "Mine went out! It went right in and it went out.".)
        else this.bark(who === ID.lamp ? 11 : 1);
        continue;
      }
      if (who === ROOK_ID) {
        this.rookBanks++;
        // His light goes in: two close together and the lantern man's "Slower, friend, you'll show us up."; else, now and then, the lamp hand's "He doesn't even look at them.".
        const quick = g.tick - this.lastRookBank <= RUN2.bark.quick;
        this.lastRookBank = g.tick;
        scored = quick ? 4 : this.rand() < 0.5 ? 3 : 12;
      }
      // The lamp hand's own light goes in and counts (the first half): "That was mine! Did anybody see? That one was mine.".
      else if (who === ID.lamp) scored = 10;
      this.filled++;
      for (const o of RUN2.outrider) if (o.at === this.filled) this.say(o.line);
      if (RUN2.lampHand.at === this.filled) this.say(RUN2.lampHand.line);
      if (this.filled >= RUN2.banks) return this.full();
    }
    // Outrider on the first fizz, once the line before it has had `quiet` ticks.
    if (this.fizzSay && g.tick - this.lastLine >= RUN2.firstFizz.quiet) (this.fizzSay = false), (this.nextBark = g.tick + RUN2.bark.gap), this.say(RUN2.firstFizz.line);
    // (After the meter's own lines, which come first.)
    if (scored >= 0) this.bark(scored);
    // When it has been quiet a while, one of the three Ladi named for the timer (8 Dec: "It's too quiet, some of the lines don't have to be event driven", like "I've got it. I haven't got it", "Mind the pot!" and "Slower, friend"; that last only once he has banked a light).
    if (g.tick >= this.idleBark) {
      const B = RUN2.bark, high = this.filled >= RUN2.warm;
      const pool = [...B.idle, ...(high ? B.high : [])].filter((i) => !this.barked.has(i) && (i !== 0 || high) && (i !== 4 || this.rookBanks > 0) && (i !== B.lad || !this.ladSaid));
      if (pool.length) this.bark(pool[Math.floor(this.rand() * pool.length)]!, true);
    }
  }

  /**
   * A crew bark, said because of something that just happened (Ladi, 8 Dec: prompted by what he does with the lights or by
   * his scoring, never at random): `i` is its place in RUN2.barks. Not before `first`, not while a line is being said, not within the
   * random wait after the last bark (`wait` seconds, or none `none` of the time), never a line already said this run, and each only `chance` of the times it could be said.
   */
  private bark(i: number, sure = false) {
    const g = this.game, B = RUN2.bark;
    if (g.tick < B.first || g.tick < this.nextBark || g.tick < this.lineEnd || this.barked.has(i)) return;
    if (!sure && this.rand() >= B.chance[i]!) return;
    this.idleBark = g.tick + B.every[0] + Math.floor(this.rand() * (B.every[1] - B.every[0]));
    const id = ID[RUN2.people.find((p) => p.name === RUN2.barkBy[i])!.key]!;
    this.lastBark = i;
    this.barked.add(i);
    this.lastBarker = id;
    if (i === B.lad) (this.ladSaid = true), (this.ladUntil = g.tick + B.ladLook);
    this.say({ who: this.player(id).name, text: RUN2.barks[i]! });
    // The wait before the next (Ladi, 8 Dec: "a random number between 2 and 10 seconds and 20% chance that there is no
    // cooldown"), counted from this line's end so that two voices never run over each other.
    const wait = this.rand() < B.none ? 0 : B.wait[0] + this.rand() * (B.wait[1] - B.wait[0]);
    this.nextBark = this.lineEnd + Math.round((wait * 1000) / TICK_MS);
  }

  // ------------------------------------------------------------------ how it ends

  /** Full: the crew cheer, and he is already walking for the cart at his fast, unnoticed walk. */
  private full() {
    const g = this.game, rook = this.player(ROOK_ID);
    this.end = { at: g.tick, steps: 0, from: rook.pos };
    for (const id of PULLERS) g.command(id, { action: { kind: "idle" } });
    // The ending on the board: through the cheer he walks back to the rim, where Outrider is.
    if (!RUN2.end.cage && RUN2.end.scene) (rook.run = false), this.walk(ROOK_ID, this.tile(RUN2.end.yard.rook));
    if (!RUN2.end.cage) return;
    g.stride.set(ROOK_ID, RUN2.end.stride);
    rook.run = false;
    this.walk(ROOK_ID, this.tile(RUN2.end.held));
  }

  private ending() {
    const g = this.game, e = this.end!, E = RUN2.end, rook = this.player(ROOK_ID);
    rook.run = false;
    // No cage (the yard brief): the cheer, then on.
    if (!E.cage) {
      const cheered = (g.tick - e.at) * this.beatMs >= E.cheerSec * 1000;
      // The scene on the board (server/run2-scene.ts), from the end of the cheer; its stills pause the room.
      if (E.scene) {
        if (cheered) this.yard ??= new YardEnding(g, this.beatMs, ID, this.film && RUN2.end.yard.gate.on === 1 && !!RUN2.end.yard.gate.after.white.on);
        this.yard?.tick();
        // Its lines (drafts): Rook's thoughts are unvoiced bubbles.
        for (const l of this.yard?.said.splice(0) ?? []) {
          if (l.who === "Rook") this.lines.push({ who: "Rook", text: l.text, player: ROOK_ID, ...(l.thought ? { thought: true as const, ...(voiced("Rook", l.text) ? { aloud: true as const } : {}) } : voiced("Rook", l.text) ? {} : { quiet: true }), ...(l.ruled ? {} : { draft: true as const }) });
          else this.say({ who: l.who, text: l.text });
          // The shapes past the walls leave once his hooks line has been read and its strip is off the map (RUN2.shades).
          if (l.who === "Outrider" && l.text === E.yard.lines.lure.filter((x) => x.who === "Outrider").at(-1)?.text && this.shadesGo < 0) this.shadesGo = g.tick + yardLineTicks(l, this.beatMs) + Math.max(0, Math.round((RUN2.shades.leaveSec * 1000) / this.beatMs));
        }
        if (this.yard?.panel) (this.panels = { id: this.yard.panel, n: ++this.panelsN, ticks: 0 }), (this.yard.panel = null);
        if (this.yard?.done) (e.done = true), this.endClock();
        return;
      }
      if (cheered) (e.done = true), this.endClock();
      return;
    }
    if (rook.pos.x !== rook.prev.x || rook.pos.y !== rook.prev.y) e.steps++;
    // On his second step the lines run from the rim to the cart's door; when they reach it the bars light.
    if (e.lines === undefined && e.steps >= E.linesAfterSteps) e.lines = g.tick;
    if (e.lines !== undefined && e.lit === undefined && (g.tick - e.lines) * this.beatMs >= E.linesSec * 1000) {
      e.lit = g.tick;
      // Two of the crew close in from the sides.
      for (const h of E.holders) this.walk(ID[h.key]!, this.tile(h.at));
    }
    const at = (id: number, q: readonly [number, number]) => {
      const p = this.player(id).pos, t = this.tile(q);
      return p.x === t.x && p.y === t.y;
    };
    if (e.lit !== undefined && e.held === undefined && at(ROOK_ID, E.held) && E.holders.every((h) => at(ID[h.key]!, h.at))) e.held = g.tick;
    if (e.held !== undefined && (g.tick - e.held) * this.beatMs >= E.holdSec * 1000) {
      e.done = true;
      this.endClock();
    }
    // If anyone is stuck, the picture still holds and goes on (a few seconds' grace past the lines).
    if (e.lit !== undefined && e.held === undefined && (g.tick - e.lit) * this.beatMs > 8000) e.held = g.tick;
  }

  // ------------------------------------------------------------------ board

  private tile(at: readonly [number, number]): Pt {
    const c = this.game.board.center;
    return pt(Math.round(c.x + at[0]), Math.round(c.y + at[1]));
  }

  private walk(id: number, to: Pt) {
    this.game.command(id, { action: { kind: "walk", to } });
  }

  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  // ------------------------------------------------------------------ wire

  private say(l: CampLine) {
    const id = RUN2.people.find((p) => p.name === l.who) ? ID[RUN2.people.find((p) => p.name === l.who)!.key]! : -1;
    // All of run 2's words are the story thread's drafts.
    // Voiced where its clip is in (Part 2's batch, 30 Nov); otherwise a silent bubble.
    this.lines.push({ who: l.who, text: l.text, player: id, ...(voiced(l.who, l.text) ? {} : { quiet: true }), ...(l.final ? {} : { draft: true }) });
    this.lastLine = this.game.tick;
    // Where its clip ends (a line with none: the old `quiet`).
    const sec = VOICE_SECONDS[`${l.who}|${l.text}`];
    this.lineEnd = this.game.tick + (sec ? Math.ceil((sec * 1000) / TICK_MS) : RUN2.bark.quiet);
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
    const snap = this.game.snapshot();
    // Solenne and the boy are the ending's own walkers, on the board only once they come in.
    if (this.yard) snap.players.push(...this.yard.figures(snap.players[0]!));
    // Until then the boy stands by the wagons, where the ending has him (RUN2.boy).
    else if (this.boyOn()) snap.players.push({ ...snap.players[0]!, id: YARD_BOY.id, name: YARD_BOY.name, ...this.boyAt(), px: this.boyAt().x, py: this.boyAt().y, run: false, beam: null, slipped: false, slid: false, walkTo: null });
    this.send?.({ t: "tick", snap, tickMs: this.beatMs });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  /** The boy by the wagons before the ending takes him over: only where the ending starts him there too (the entrance prototypes). */
  private boyOn() {
    return !!RUN2.boy && !!RUN2.end.yard.gate.on && !RUN2.end.cage && !!RUN2.end.scene;
  }
  private boyAt() {
    const c = this.game.board.center, at = run3Starts().boy;
    return { x: c.x + at[0], y: c.y + at[1] };
  }

  /** Outrider watches Rook from the rim; the cook stands by the cart. */
  private looks() {
    if (this.yard) return this.yard.looks();
    const rook = this.player(ROOK_ID).pos, cart = this.tile([-3, 8]);
    const out = [{ id: ID.outrider!, x: rook.x, y: rook.y }];
    // The boy faces the brazier.
    if (this.boyOn()) out.push({ id: YARD_BOY.id, x: this.game.board.center.x, y: this.game.board.center.y });
    // The cook faces her cart; the boy while she calls "Lad!" to him.
    if (!this.end?.lit) out.push(this.game.tick < this.ladUntil && this.boyOn() ? { id: ID.cook!, ...this.boyAt() } : { id: ID.cook!, x: cart.x, y: cart.y });
    return out;
  }

  run2View(): Run2 {
    const e = this.end;
    return {
      // The offspring has eaten the fire (the ending on the board): every light is out.
      filled: this.yard?.state.fed !== undefined && this.yard.state.fed >= 0 ? 0 : this.filled,
      of: RUN2.banks,
      warm: RUN2.warm,
      ...(this.fizz ? { fizz: this.fizz } : {}),
      looks: this.looks(),
      shades: (this.filled < RUN2.warm ? RUN2.shades.inside : RUN2.shades.spots).map(([x, y]) => ({ x: this.game.board.center.x + x, y: this.game.board.center.y + y })),
      ...(this.shadesGo >= 0 ? { shadesGo: this.shadesGo } : {}),
      ...(e ? { end: { at: e.at, ...(e.lines !== undefined ? { lines: e.lines } : {}), ...(e.lit !== undefined ? { lit: e.lit } : {}), ...(e.held !== undefined ? { held: e.held } : {}), ...(e.done ? { done: true as const } : {}) } } : {}),
      ...(this.inn ? { scene: { in: this.inn.view() } } : e && RUN2.end.scene && !RUN2.end.cage ? { scene: { end: this.yard?.view() ?? { tick: this.game.tick, beat: "cheer" as const, eye: { x: this.game.board.center.x, y: this.game.board.center.y, span: 0 } } } } : {}),
    };
  }

  storyView(): StoryView {
    return { run: RUN2.title, movement: 0, title: RUN2.title, ...(this.panels ? { panels: { id: this.panels.id, n: this.panels.n } } : {}), ring: this.inn?.ring ?? null, mark: null, kes: 0, rival: null, note: "", run2: this.run2View() };
  }

  view(): RoomView {
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: RUN2.shrine,
      teams: 2,
      players: [...this.game.players, ...(this.yard ? this.yard.names() : this.boyOn() ? [YARD_BOY] : [])].map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
      countdown: 0,
      lastScores: null,
      roundTicks: this.game.roundTicks,
      story: this.storyView(),
    };
  }

  /** For tests. */
  get state() {
    return { game: this.game, filled: this.filled, fizzed: this.fizzed, rookBanks: this.rookBanks, end: this.end, ids: ID, crew: this.crew, inn: this.inn, yard: this.yard, panels: this.panels, shadesGo: this.shadesGo };
  }
}
