// Arc 1 Part 2, the arrival at the wreck city (engine/arrival.ts has the beats, which are Ladi's own draft): a scene
// on the city's board with no controls, at Fen's mother's door. It hands on to run 7.

import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { voiced } from "../engine/voiced.js";
import { ARRIVAL, bubbles } from "../engine/arrival.js";
import { Mover, pt, type Pt } from "../engine/board.js";
import { CITY, CITY_PLACE, cityTile, type XY } from "../engine/city.js";
import { Game, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import { panelTicks, type PanelsId } from "../engine/panels.js";
import { TICK_MS } from "../engine/game.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1, SOLENNE_ID = 2, FEN_ID = 3, FIXER_ID = 4, MOTHER_ID = 5;
type Step = "wide" | "in" | "greet" | "call" | "hug" | "blood" | "thought" | "wash" | "thanks" | "inside" | "coin" | "leave" | "thank" | "ask" | "answer" | "name" | "done";

export class ArrivalRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private step: Step = "wide";
  /** The tick this step began. */
  private at = 0;
  private panels: { id: PanelsId; n: number; ticks: number } | null = null;
  private panelsN = 0;
  private coin = -1;
  /** Who has gone indoors or off up the street: not drawn. */
  private gone: number[] = [];
  /** How long the line now up holds (beats). */
  private read = 0;
  /** The rest of a long line, a bubble at a time. */
  private tail: StoryLine[] = [];
  private done = false;
  /** The Fixer has said who he is: his tag reads his name (until then, "???"). */
  private named = false;

  beatMs = ARRIVAL.beatMs;
  /** Played as part of Part 2's chain: the end hands on to the page. */
  chain = false;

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
        if (msg.t === "ping") return send({ t: "pong", at: Number(msg.at) || 0 });
        if (msg.t === "hello") return (this.send = send), send({ t: "welcome", you: ROOK_ID, token: "" }), this.begin();
        // The still is over: the scene goes on at once, not at the next beat (so the three are walking as the city's picture lifts).
        if (msg.t === "panels" && this.panels && msg.done === this.panels.n) (this.panels = null), this.onTick();
      },
      close: () => {
        this.send = null;
        this.endClock();
      },
    };
  }

  begin() {
    const A = ARRIVAL, P = CITY_PLACE;
    const roster = [
      { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
      { id: SOLENNE_ID, guild: 0 as Guild, name: "Solenne" },
      { id: FEN_ID, guild: 0 as Guild, name: "Fen" },
      { id: FIXER_ID, guild: 0 as Guild, name: "The Fixer" },
      { id: MOTHER_ID, guild: 0 as Guild, name: "Fen's mother" },
    ];
    // No wisps and a clock that never runs out.
    this.game = new Game(shrineById(CITY.shrine), roster, this.seed(), [0, 0], { roundTicks: 1e9 });
    this.put(ROOK_ID, A.starts.rook);
    this.put(SOLENNE_ID, A.starts.solenne);
    this.put(FEN_ID, A.starts.fen);
    this.put(FIXER_ID, A.stops.fixer);
    this.put(MOTHER_ID, P.doors.fenMother.stand);
    this.step = "wide";
    this.at = 0;
    this.gone = [];
    this.coin = -1;
    this.done = this.named = false;
    this.tail = [];
    this.panels = { id: "city-wide", n: ++this.panelsN, ticks: 0 };
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  private show(id: PanelsId) {
    this.panels = { id, n: ++this.panelsN, ticks: 0 };
  }

  onTick() {
    const g = this.game, A = ARRIVAL, L = A.lines, door = cityTile(CITY_PLACE.doors.fenMother.door);
    if (this.done) return;
    if (this.panels) {
      if (++this.panels.ticks <= Math.ceil((panelTicks(this.panels.id) * TICK_MS) / this.beatMs)) return;
      this.panels = null;
    }
    // Already walking when the first picture lifts (Ladi, 5 Dec: "It should show them as already walking"): the three are sent up the
    // street to her door, Solenne first, before this beat's step, so their first stride is in it.
    if (this.step === "wide") {
      this.walk(SOLENNE_ID, this.free(A.stops.solenne, SOLENNE_ID));
      this.walk(FEN_ID, this.free(A.stops.fen, FEN_ID));
      this.walk(ROOK_ID, this.free(A.stops.rook, ROOK_ID));
      this.step = "in";
      this.at = g.tick;
    }
    g.step();
    const since = g.tick - this.at, T = (sec: number) => Math.max(1, Math.round((sec * 1000) / this.beatMs));
    const next = (s: Step) => ((this.step = s), (this.at = g.tick));
    const there = (id: number, to: Pt, r = 0) => cheb(this.player(id).pos, to) <= r;
    // A bubble is up for its reading time, and a voiced one for at least its clip and a breath.
    const readT = (l: StoryLine) => T(Math.max(A.read.base + l.text.length * A.read.perChar, (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0) + 0.5));
    const say = (l: { who: string; text: string; thought?: true }, by: number, s: Step) => {
      const [first, ...rest] = bubbles(l.text).map((text): StoryLine => ({ who: l.who, text, player: by, ...(voiced(l.who, text) ? (l.thought ? { aloud: true as const } : {}) : { quiet: true as const }), ...(l.thought ? { thought: true as const } : {}) }));
      this.lines.push(first!);
      this.tail = rest;
      this.read = readT(first!);
      next(s);
    };
    // Indoors: toward the door if it can be stood on, then not drawn.
    const goIn = (id: number) => g.board.passable(door, Mover.Walker) && this.walk(id, door);
    // A long line's next bubble, when the one up has been read; the scene waits for the last of them.
    if (this.tail.length) {
      if (since >= this.read) {
        const l = this.tail.shift()!;
        this.lines.push(l);
        this.read = readT(l);
        this.at = g.tick;
      }
      this.herOut();
      return this.broadcast();
    }
    switch (this.step) {
      case "in":
        if ([SOLENNE_ID, FEN_ID, ROOK_ID].every((id) => this.player(id).action.kind !== "walk") || since >= A.most) say(L.greet, FIXER_ID, "greet");
        break;
      case "greet":
        if (since >= this.read) {
          // His mother, from her door: the boy runs to her.
          const fen = this.player(FEN_ID);
          fen.run = true;
          this.walk(FEN_ID, this.beside(this.player(MOTHER_ID).pos, fen.pos));
          say(L.call, MOTHER_ID, "call");
        }
        break;
      case "call":
        if (there(FEN_ID, this.player(MOTHER_ID).pos, 1) || since >= A.most) next("hug");
        break;
      case "hug":
        // The homecoming's stills: the hug, Rook watching, his fist, and the blood with her line and the boy's on it.
        if (since >= T(A.hold.hug)) this.show("home"), next("blood");
        break;
      case "blood":
        say(L.thought, ROOK_ID, "thought");
        break;
      case "thought":
        if (since >= this.read) (this.player(FEN_ID).run = false), goIn(FEN_ID), say(L.wash, MOTHER_ID, "wash");
        break;
      case "wash":
        if (since >= T(A.hold.door) && !this.gone.includes(FEN_ID)) this.gone.push(FEN_ID);
        // Her thanks is said on its still.
        if (since >= Math.max(this.read, T(A.hold.door))) this.show("home-thanks"), next("thanks");
        break;
      case "thanks":
        goIn(MOTHER_ID), next("inside");
        break;
      case "inside":
        if (since >= T(A.hold.door)) {
          this.gone.push(MOTHER_ID);
          // The Fixer steps up to her with the bag.
          this.walk(FIXER_ID, this.beside(this.player(SOLENNE_ID).pos, this.player(FIXER_ID).pos));
          this.coin = g.tick + 2;
          next("coin");
        }
        break;
      case "coin":
        // She leaves for the hub without a word: back down the street to his door.
        if (since >= T(A.hold.coin)) this.walk(SOLENNE_ID, this.free(A.starts.solenne, SOLENNE_ID)), next("leave");
        break;
      case "leave":
        if (since >= T(A.hold.leave)) say(L.thank, FIXER_ID, "thank");
        break;
      case "thank":
        if (since >= this.read) say(L.ask, ROOK_ID, "ask");
        break;
      case "ask":
        if (since >= this.read) say(L.answer, FIXER_ID, "answer");
        break;
      case "answer":
        if (since >= this.read) say(L.name, FIXER_ID, "name");
        break;
      case "name":
        // His tag reads his name from the end of that line on.
        if (since >= this.read) this.named = true;
        if (since >= this.read + T(A.hold.after)) next("done"), (this.done = true);
        break;
    }
    this.herOut();
    this.broadcast();
  }

  /** She walks out of the scene, back down the street the way they came (Ladi, 5 Dec: "She needs to walk out of the scene"): not drawn only once she is past the picture's edge. */
  private herOut() {
    const left = this.step === "leave" || this.step === "thank" || this.step === "ask" || this.step === "answer" || this.step === "name";
    if (!left || this.gone.includes(SOLENNE_ID)) return;
    const her = this.player(SOLENNE_ID);
    if (cheb(her.pos, this.player(ROOK_ID).pos) >= ARRIVAL.out) this.gone.push(SOLENNE_ID);
    // (Held up on the way: she keeps going.)
    else if (her.action.kind !== "walk") this.walk(SOLENNE_ID, this.free(ARRIVAL.starts.solenne, SOLENNE_ID));
  }

  // ------------------------------------------------------------------ board

  private put(id: number, at: XY) {
    const p = this.player(id);
    p.pos = p.prev = this.free(at, id);
    p.run = false;
  }
  /** The tile, or the nearest open one to it. */
  private free(at: XY, me: number): Pt {
    const g = this.game, t = cityTile(at);
    const ok = (q: Pt) => g.board.inside(q) && g.board.passable(q, Mover.Walker) && !g.players.some((p) => p.id !== me && p.pos.x === q.x && p.pos.y === q.y);
    if (ok(t)) return t;
    for (let r = 1; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && ok(pt(t.x + dx, t.y + dy))) return pt(t.x + dx, t.y + dy);
    return t;
  }
  /** The open tile next to `at` nearest `from`. */
  private beside(at: Pt, from: Pt): Pt {
    const g = this.game;
    let best = at, bd = Infinity;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const q = pt(at.x + dx, at.y + dy);
        if ((!dx && !dy) || !g.board.passable(q, Mover.Walker) || g.players.some((p) => p.pos.x === q.x && p.pos.y === q.y && !(q.x === from.x && q.y === from.y))) continue;
        const d = Math.hypot(q.x - from.x, q.y - from.y);
        if (d < bd) (best = q), (bd = d);
      }
    return best;
  }
  private walk(id: number, to: Pt) {
    this.game.command(id, { action: { kind: "walk", to } });
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  // ------------------------------------------------------------------ wire

  private broadcast() {
    if (this.lines.length) {
      const lines = this.lines;
      this.lines = [];
      this.send?.({ t: "say", lines });
    }
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: this.beatMs });
  }
  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  /** Who faces whom, a beat at a time. */
  private looks() {
    const at = (id: number) => this.player(id).pos, to = (id: number, on: number) => ({ id, x: at(on).x, y: at(on).y });
    const s = this.step, out: { id: number; x: number; y: number }[] = [];
    if (s === "wide" || s === "in") return [to(FIXER_ID, SOLENNE_ID), to(MOTHER_ID, FEN_ID)];
    const all = (on: number, but: number[] = []) => [ROOK_ID, SOLENNE_ID, FIXER_ID].filter((id) => !but.includes(id)).map((id) => to(id, on));
    if (s === "greet") out.push(to(FIXER_ID, SOLENNE_ID), to(SOLENNE_ID, FIXER_ID), to(ROOK_ID, FIXER_ID), to(FEN_ID, FIXER_ID), to(MOTHER_ID, FEN_ID));
    else if (s === "call" || s === "hug") out.push(...all(FEN_ID), to(FEN_ID, MOTHER_ID), to(MOTHER_ID, FEN_ID));
    // "That's his blood, mom": the boy turns to him (there is no clip for pointing), and she looks where he does.
    else if (s === "blood" || s === "thought") out.push(...all(FEN_ID), to(FEN_ID, ROOK_ID), to(MOTHER_ID, ROOK_ID));
    else if (s === "wash") out.push(...all(MOTHER_ID), to(MOTHER_ID, FEN_ID));
    else if (s === "thanks") out.push(...all(MOTHER_ID), to(MOTHER_ID, SOLENNE_ID));
    else if (s === "inside") out.push(...all(MOTHER_ID));
    else if (s === "coin") out.push(to(FIXER_ID, SOLENNE_ID), to(SOLENNE_ID, FIXER_ID), to(ROOK_ID, SOLENNE_ID));
    else if (s === "leave") out.push(to(FIXER_ID, SOLENNE_ID), to(ROOK_ID, SOLENNE_ID));
    else out.push(to(FIXER_ID, ROOK_ID), to(ROOK_ID, FIXER_ID));
    return out;
  }

  storyView(): StoryView {
    return {
      run: ARRIVAL.title, movement: 0, title: ARRIVAL.title, ring: null, mark: null, kes: 0, rival: null, note: "",
      arrival: { looks: this.looks(), ...(this.step === "coin" && this.coin >= 0 ? { coin: { tick: this.coin, from: FIXER_ID, to: SOLENNE_ID } } : {}), ...(this.gone.length ? { gone: [...this.gone] } : {}), ...(this.named ? { named: true as const } : {}), ...(this.done ? { done: true as const } : {}) },
      ...(this.panels ? { panels: { id: this.panels.id, n: this.panels.n } } : {}),
    };
  }

  view(): RoomView {
    return {
      code: "STORY", ...storyRoomBase(), phase: "playing", host: ROOK_ID, shrine: CITY.shrine, teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
      countdown: 0, lastScores: null, roundTicks: this.game.roundTicks, story: this.storyView(),
    };
  }

  /** The debug menu's "win": on to the next piece. */
  debug(cmd: "win") {
    if (cmd === "win") (this.done = true), this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, step: this.step, panels: this.panels, done: this.done, named: this.named, gone: this.gone, ids: { rook: ROOK_ID, her: SOLENNE_ID, fen: FEN_ID, fixer: FIXER_ID, mother: MOTHER_ID } };
  }
}

const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
