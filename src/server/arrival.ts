// Arc 1 Part 2, the arrival at the wreck city (engine/arrival.ts has the beats and whose they are): a scene on the
// city's board with no controls. They walk in; the Fixer meets them with his one line; coin goes into her hand; the
// boy runs to his mother at her door down the street and does not look back; Rook looks at Solenne and she meets
// it; the Fixer turns to Rook. Then it hands on to run 7.

import { ARRIVAL } from "../engine/arrival.js";
import { Mover, pt, type Pt } from "../engine/board.js";
import { CITY, CITY_PLACE, cityTile, type XY } from "../engine/city.js";
import { Game, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import { panelTicks, type PanelsId } from "../engine/panels.js";
import { TICK_MS } from "../engine/game.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { realClock, type Clock } from "./room.js";

const ROOK_ID = 1, SOLENNE_ID = 2, FEN_ID = 3, FIXER_ID = 4, MOTHER_ID = 5;
type Step = "wide" | "in" | "line" | "coin" | "run" | "mother" | "look" | "job" | "done";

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
  private done = false;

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
        if (msg.t === "panels" && this.panels && msg.done === this.panels.n) (this.panels = null), this.broadcast();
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
    this.game = new Game(shrineById(CITY.shrine), roster, this.seed(), [0, 0], 1e9);
    this.put(ROOK_ID, A.starts.rook);
    this.put(SOLENNE_ID, A.starts.solenne);
    this.put(FEN_ID, A.starts.fen);
    this.put(FIXER_ID, P.arrival.fixerMeets);
    this.put(MOTHER_ID, P.doors.fenMother.stand);
    this.step = "wide";
    this.at = 0;
    this.panels = { id: "city-wide", n: ++this.panelsN, ticks: 0 };
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  onTick() {
    const g = this.game, A = ARRIVAL, P = CITY_PLACE.arrival;
    if (this.done) return;
    if (this.panels) {
      if (++this.panels.ticks <= Math.ceil((panelTicks(this.panels.id) * TICK_MS) / this.beatMs)) return;
      this.panels = null;
    }
    g.step();
    const since = g.tick - this.at, T = (sec: number) => Math.max(1, Math.round((sec * 1000) / this.beatMs));
    const next = (s: Step) => ((this.step = s), (this.at = g.tick));
    const there = (id: number, to: Pt, r = 0) => cheb(this.player(id).pos, to) <= r;
    switch (this.step) {
      case "wide":
        // The three walk in to where the maps thread stops them, her first.
        this.walk(SOLENNE_ID, this.free(P.solenneStops, SOLENNE_ID));
        this.walk(FEN_ID, this.free(P.fenStops, FEN_ID));
        this.walk(ROOK_ID, this.free(P.rookStops, ROOK_ID));
        next("in");
        break;
      case "in":
        if ([SOLENNE_ID, FEN_ID, ROOK_ID].every((id) => this.player(id).action.kind !== "walk") || since >= A.most) this.lines.push({ who: A.line.who, text: A.line.text, player: FIXER_ID, quiet: true }), next("line");
        break;
      case "line":
        // He steps up to her with the coin.
        if (since >= T(A.hold.line)) this.walk(FIXER_ID, this.beside(this.player(SOLENNE_ID).pos, this.player(FIXER_ID).pos)), (this.coin = g.tick + 2), next("coin");
        break;
      case "coin":
        if (since >= T(A.hold.coin)) {
          // A door opens down the street: the boy runs, and does not look back.
          const fen = this.player(FEN_ID);
          fen.run = true;
          this.walk(FEN_ID, this.beside(this.player(MOTHER_ID).pos, fen.pos));
          next("run");
        }
        break;
      case "run":
        if (there(FEN_ID, this.player(MOTHER_ID).pos, 1) || since >= A.most) next("mother");
        break;
      case "mother":
        if (since >= T(A.hold.mother)) next("look");
        break;
      case "look":
        if (since >= T(A.hold.look)) next("job");
        break;
      case "job":
        if (since >= T(A.hold.job)) next("done"), (this.done = true);
        break;
    }
    this.broadcast();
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

  /** Who faces whom, a beat at a time. The boy never looks back once he runs. */
  private looks() {
    const at = (id: number) => this.player(id).pos, to = (id: number, on: number) => ({ id, x: at(on).x, y: at(on).y });
    const s = this.step, out: { id: number; x: number; y: number }[] = [];
    if (s === "wide" || s === "in") return [to(FIXER_ID, SOLENNE_ID)];
    out.push(to(MOTHER_ID, FEN_ID));
    if (s === "line") out.push(to(FIXER_ID, SOLENNE_ID), to(SOLENNE_ID, FIXER_ID), to(ROOK_ID, FIXER_ID), to(FEN_ID, FIXER_ID));
    else if (s === "coin") out.push(to(FIXER_ID, SOLENNE_ID), to(SOLENNE_ID, FIXER_ID), to(ROOK_ID, SOLENNE_ID), to(FEN_ID, MOTHER_ID));
    else if (s === "run" || s === "mother") out.push(to(FIXER_ID, SOLENNE_ID), to(SOLENNE_ID, FEN_ID), to(ROOK_ID, FEN_ID), to(FEN_ID, MOTHER_ID));
    else if (s === "look") out.push(to(FIXER_ID, SOLENNE_ID), to(SOLENNE_ID, ROOK_ID), to(ROOK_ID, SOLENNE_ID), to(FEN_ID, MOTHER_ID));
    else out.push(to(FIXER_ID, ROOK_ID), to(SOLENNE_ID, ROOK_ID), to(ROOK_ID, FIXER_ID), to(FEN_ID, MOTHER_ID));
    return out;
  }

  storyView(): StoryView {
    return {
      run: ARRIVAL.title, movement: 0, title: ARRIVAL.title, ring: null, mark: null, kes: 0, rival: null, note: "",
      arrival: { looks: this.looks(), ...(this.step === "coin" && this.coin >= 0 ? { coin: { tick: this.coin, from: FIXER_ID, to: SOLENNE_ID } } : {}), ...(this.done ? { done: true as const } : {}) },
      ...(this.panels ? { panels: { id: this.panels.id, n: this.panels.n } } : {}),
    };
  }

  view(): RoomView {
    return {
      code: "STORY", phase: "playing", host: ROOK_ID, shrine: CITY.shrine, teams: 2,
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
    return { game: this.game, step: this.step, panels: this.panels, done: this.done, ids: { rook: ROOK_ID, her: SOLENNE_ID, fen: FEN_ID, fixer: FIXER_ID, mother: MOTHER_ID } };
  }
}

const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
