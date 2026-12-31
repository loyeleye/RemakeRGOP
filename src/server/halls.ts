// Arc 1 Part 3, the town: the growing halls (engine/halls.ts has the board and every dial). A rough on a plain board, stand-in
// looks, no lines.
//
// One sealed hull and its rationed lamp. Ribs cross it; each rib has more openings than panels, and a panel slides: he taps a shut
// opening, it opens, and the panel slides onto the nearest open one of that rib, which shuts. The light goes out from the lamp through
// whatever is open, in straight lines along the openings' rows, and a bed grows only while it lies on it. He sets the panels as he
// likes with the lamp out (free), then asks the tender for the lamp, and while the ration burns he slides panels to bring the light to
// the rest. All eight in one ration and the halls count as helped. If the ration ends first, what grew stays grown and the tender
// lights another when he asks: the tender's own household's, and their window, on the hull's south side, stays dark from then on [S].

//
// The lantern (Ladi, 31 Dec: "Real light, and always seen"): he has it here, and its light grows a bed like any other. A ward
// stands by the lamp [S: the order takes its share of that lamp]. Light in use in the sealed hull rouses it: for a second it is
// seen to stir, then it flares, the order's man shutters the hall's lamp, and the hall is shut to him until he asks for the next
// ration (the gameplay thread, 31 Dec: the ward takes no light, since nothing else in the game does and that light is Solenne's).
// Shut, nothing grows and no panel slides; what grew stays grown. So the lantern alone grows a bed a second a ration [B].
import { Board, DIRS, Mover, Tile, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { HALLS, litBy, type RibId } from "../engine/halls.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const A = HALLS;
const ROOK_ID = 1, TENDER_ID = 2, WARD_ID = 3;
/** The lantern here [B]: its pool grows a bed within `pool`; the ward stirs `stir` s before it flares. Where the ward stands. */
const LANTERN = { pool: 2, stir: 1 };
const WARD: readonly [number, number] = [A.lamp[0] + 1, A.lamp[1] - 1];
/** The ward's flare on screen (the story thread's tightening of my note, 31 Dec; a note, not a spoken line). */
const SHUT_NOTE = "The ward by the lamp flared at your lantern, and the order's man has shuttered the hall's lamp. Ask the tender for the next ration. What grew stays grown.";
const RIBS = Object.keys(A.ribs) as RibId[];
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
type XY = { x: number; y: number };

export interface HallsBotView {
  tick: number;
  rook: XY;
  /** Each rib's open rows now. */
  open: Record<RibId, number[]>;
  beds: { x: number; y: number; grown: number; lit: boolean }[];
  /** The ration: burning, and seconds of it left; how many lit so far. */
  burning: boolean;
  left: number;
  rations: number;
  walking: boolean;
  end: boolean;
  lantern: boolean;
  /** The ward: stirring (0 to 1 of its second), and roused (it has flared, and the hall is shut to him until the next ration). */
  stir: number;
  roused: boolean;
}
/** A stand-in's act: walk to a tile, slide a rib's panel to open a row, or ask for the lamp. */
export type HallsAct = { to?: XY; slide?: { rib: RibId; row: number }; ask?: true; lantern?: boolean } | null;

export interface HallsView {
  /** The ribs: each opening (x, y) and whether it is open. */
  openings: { rib: RibId; x: number; y: number; open: boolean }[];
  /** Each bed: how grown (0 to 1), and whether the light lies on it now. */
  beds: { x: number; y: number; grown: number; lit: boolean }[];
  /** The lit floor, row by row: [y, x0, x1] runs. Empty with the lamp out. */
  lit: [number, number, number][];
  lamp: XY;
  tender: XY;
  /** The ration: burning, how much is left (0 to 1), and how many have been lit. */
  burning: boolean;
  ration: number;
  rations: number;
  /** The tender's household's window: dark once their ration is burned. */
  window: XY & { dark: boolean };
  shard: { shown: boolean };
  /** The ward by the lamp: where, how far into its stir (0 to 1), and roused once it has flared. */
  ward: XY & { stir: number; roused?: true };
  note?: string;
  end?: { at: number; helped: boolean; done?: true };
}

export class HallsRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private open: Record<RibId, number[]> = { W2: [], W1: [], E1: [], E2: [] };
  private grown: number[] = [];
  /** The ration burning: the tick it was lit, or -1 with the lamp out. */
  private lit = -1;
  private rations = 0;
  private lantern = false;
  private stir = 0;
  private roused = false;
  /** Times the ward flared, and how many of those put out a burning ration. */
  flares = 0;
  flaredOut = 0;
  private going: { kind: "slide"; rib: RibId; row: number } | { kind: "ask" } | null = null;
  private note: { text: string; at: number } | null = null;
  private end: { at: number; helped: boolean; done?: true } | null = null;
  readonly times: Partial<Record<string, number>> = {};
  /** Each slide made: when (s since the lamp was first lit, or -1 before), the rib and the row opened. */
  readonly slides: { at: number; rib: RibId; row: number }[] = [];
  private t0 = 0;
  private firstLit = -1;
  bot: ((v: HallsBotView) => HallsAct) | null = null;
  readonly run = "halls";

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
      if (msg.shard && this.playing()) this.lantern = !this.lantern;
      return;
    }
    if (!this.playing() || msg.t !== "act") return;
    const action = cleanAction(msg.action, this.game);
    if (action?.kind === "walk") this.tap(pt(action.to.x, action.to.y));
  }

  start() {
    const shrine = shrineById(A.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, { id: TENDER_ID, guild: 0 as Guild, name: "The tender" }, { id: WARD_ID, guild: 0 as Guild, name: "A ward" }];
    this.game = new Game({ ...shrine, board }, roster, this.seed() || 1, [0, 0], { roundTicks: 1e9 });
    buryBank(this.game.board);
    const g = this.game;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    for (const r of RIBS) this.setRib(r, A.ribs[r].open);
    this.grown = A.beds.map(() => 0);
    this.lit = -1;
    this.rations = 0;
    this.lantern = false;
    this.stir = 0;
    this.roused = false;
    this.flares = this.flaredOut = 0;
    this.going = null;
    this.note = null;
    this.end = null;
    this.t0 = g.tick;
    this.firstLit = -1;
    this.slides.length = 0;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.put(ROOK_ID, A.start);
    this.put(TENDER_ID, A.tender);
    this.put(WARD_ID, WARD);
    this.mark("start");
    // Here the tender shows him one bed and one shutter [S for who]: the story thread's lines, not written here.
    this.say("(The tender's lines showing a bed and a shutter are the story thread's.)");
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
      if (g.tick - this.end.at >= secs(A.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    this.drive();
    g.step();
    this.put(TENDER_ID, A.tender);
    this.put(WARD_ID, WARD);
    this.arrive();
    this.ward();
    this.grow();
    this.broadcast();
  }

  // ------------------------------------------------------------------ the panels and the light

  /** Sets a rib's open rows: open openings are floor, shut ones wall. */
  private setRib(r: RibId, rows: readonly number[]) {
    const b = this.game.board, x = A.ribs[r].x;
    this.open[r] = [...rows];
    for (const y of A.ribs[r].rows) {
      const k = y * b.width + x;
      b.tiles[k] = rows.includes(y) ? Tile.Floor : Tile.Wall;
    }
    b.version++;
  }

  /** A shut opening opens, and the panel slides onto the nearest open one of the rib (by rows along it), which shuts. */
  private slide(r: RibId, row: number) {
    const rows = this.open[r];
    if (rows.includes(row) || !A.ribs[r].rows.includes(row)) return false;
    const shut = [...rows].sort((a, b) => Math.abs(a - row) - Math.abs(b - row))[0];
    if (shut === undefined) return false;
    // Nobody standing in the opening it would shut.
    const x = A.ribs[r].x;
    if (this.game.players.some((p) => p.pos.x === x && p.pos.y === shut)) return this.flash("Someone's standing in the way of that panel."), false;
    this.setRib(r, [...rows.filter((y) => y !== shut), row]);
    this.slides.push({ at: this.firstLit < 0 ? -1 : ((this.game.tick - this.firstLit) * TICK_MS) / 1000, rib: r, row });
    this.mark("slid");
    if (this.burning()) this.mark("slid-lit");
    return true;
  }

  private burning() {
    return this.lit >= 0;
  }
  private lightOn() {
    return litBy(this.open);
  }

  /**
   * The ward by the lamp (Ladi's lantern rule: anything in sight answers at once). His open lantern stirs it, a second it can be
   * seen to; then it flares, the order's man shutters the hall's lamp (a burning ration is over), and the hall is shut to him until
   * he asks for the next ration. It takes nothing of his lantern's (the gameplay thread, 31 Dec).
   */
  private ward() {
    if (!this.lantern || this.roused) return void (this.stir = 0);
    if (++this.stir === 1) this.mark("stir");
    if (this.stir < secs(LANTERN.stir)) return;
    this.roused = true;
    this.stir = 0;
    this.mark("flare");
    this.flare();
  }
  private flare() {
    this.flares++;
    if (this.burning()) (this.lit = -1), this.flaredOut++, this.mark("flared-out");
    this.flash(SHUT_NOTE);
  }
  /** His open lantern's pool, while the hall is open to him. */
  private lanternOn(x: number, y: number) {
    const me = this.rook().pos;
    return this.lantern && !this.roused && Math.hypot(x - me.x, y - me.y) <= LANTERN.pool;
  }

  private grow() {
    if (!this.burning() && !this.lantern) return;
    const g = this.game, lampOn = this.lightOn(), on = (x: number, y: number) => (this.burning() && lampOn(x, y)) || this.lanternOn(x, y);
    A.beds.forEach(([x, y], i) => {
      if (on(x, y) && this.grown[i]! < A.grow) {
        this.grown[i] = Math.min(A.grow, this.grown[i]! + TICK_MS / 1000);
        if (this.grown[i]! >= A.grow) this.mark(`grown-${i}`), this.mark(`grown${this.count()}`);
      }
    });
    if (this.count() === A.beds.length) {
      this.lit = -1;
      const helped = this.rations === 1;
      this.end = { at: g.tick, helped };
      this.mark("end");
      this.times.left = Math.round((A.ration - ((g.tick - this.ration0) * TICK_MS) / 1000) * 10) / 10;
      this.rook().action = { kind: "idle" };
      // Here the tender's lines at the last bed are the story thread's.
      this.say("(The tender's lines at the last bed are the story thread's.)");
      return;
    }
    if (this.burning() && g.tick - this.lit >= secs(A.ration)) {
      this.lit = -1;
      this.mark("ration-out");
      this.flash(this.rations === 1 ? "The ration's burned out. What grew stays grown. The tender will light another if you ask." : "The ration's burned out. What grew stays grown.");
    }
  }
  private ration0 = 0;

  private count() {
    return this.grown.filter((n) => n >= A.grow).length;
  }

  private ask() {
    if (this.burning() || this.end) return;
    this.rations++;
    this.lit = this.ration0 = this.game.tick;
    // A new ration: the ward settles.
    (this.roused = false), (this.stir = 0);
    if (this.firstLit < 0) this.firstLit = this.game.tick;
    this.mark(`ration${this.rations}`);
    if (this.rations === 2) this.flash("The tender lights another ration: the tender's own household's. Their window stays dark tonight.");
  }

  // ------------------------------------------------------------------ taps

  /** A tap: an opening of a rib is gone up to and slid; the tender or the lamp, he asks for the lamp; else he walks there. */
  tap(to: Pt) {
    if (!this.playing()) return;
    const g = this.game;
    this.going = null;
    const rib = RIBS.find((r) => A.ribs[r].x === to.x && A.ribs[r].rows.includes(to.y));
    if (rib) return this.goTo({ kind: "slide", rib, row: to.y }, to);
    const t = this.tenderAt();
    if ((to.x === t.x && to.y === t.y) || (to.x === A.lamp[0] && to.y === A.lamp[1])) return this.goTo({ kind: "ask" }, t);
    if (!g.board.passable(to, Mover.Walker)) return;
    g.command(ROOK_ID, { action: { kind: "walk", to } });
  }

  private goTo(job: NonNullable<HallsRoom["going"]>, at: Pt) {
    const g = this.game, me = this.rook().pos;
    if (cheb(me, at) <= 1) return g.command(ROOK_ID, { action: { kind: "idle" } }), this.answer(job);
    const beside = this.beside(at);
    if (!beside) return;
    this.going = job;
    g.command(ROOK_ID, { action: { kind: "walk", to: beside } });
  }

  private arrive() {
    const j = this.going;
    if (!j) return;
    const at = j.kind === "slide" ? pt(A.ribs[j.rib].x, j.row) : this.tenderAt();
    if (cheb(this.rook().pos, at) <= 1) return (this.going = null), this.game.command(ROOK_ID, { action: { kind: "idle" } }), this.answer(j);
    if (this.rook().action.kind !== "walk") this.going = null;
  }

  private answer(j: NonNullable<HallsRoom["going"]>) {
    if (j.kind === "ask") return this.ask();
    // Shut to him since the ward flared: no panel slides until the next ration.
    if (this.roused) return void this.flash("The hall is shut to you until you ask for the next ration.");
    this.slide(j.rib, j.row);
  }

  /** The open tile beside `p` with the shortest way to it from where he is. */
  private beside(p: Pt): Pt | null {
    const g = this.game, me = this.rook().pos;
    let best: Pt | null = null, len = 1e9;
    for (const d of DIRS) {
      const q = pt(p.x + d.x, p.y + d.y);
      if (!g.board.inside(q) || !g.board.passable(q, Mover.Walker)) continue;
      if (q.x === A.tender[0] && q.y === A.tender[1]) continue;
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
    if (a.ask) this.goTo({ kind: "ask" }, this.tenderAt());
    else if (a.slide) this.goTo({ kind: "slide", rib: a.slide.rib, row: a.slide.row }, pt(A.ribs[a.slide.rib].x, a.slide.row));
    else if (a.to) (this.going = null), this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): HallsBotView {
    const g = this.game, on = this.lightOn();
    return {
      tick: g.tick - this.t0,
      rook: { ...this.rook().pos },
      open: { W2: [...this.open.W2], W1: [...this.open.W1], E1: [...this.open.E1], E2: [...this.open.E2] },
      beds: A.beds.map(([x, y], i) => ({ x, y, grown: this.grown[i]!, lit: this.burning() && on(x, y) })),
      burning: this.burning(),
      left: this.burning() ? A.ration - ((g.tick - this.lit) * TICK_MS) / 1000 : 0,
      rations: this.rations,
      walking: this.rook().action.kind === "walk" || !!this.going,
      end: !!this.end,
      lantern: this.lantern,
      stir: this.roused ? 1 : this.stir / secs(LANTERN.stir),
      roused: this.roused,
    };
  }

  /** The order he grew them in, and the seconds of the ration left at the end (or how many unlit when the first ration went out). */
  results() {
    const order = A.beds.map((_, i) => ({ i, at: this.times[`grown-${i}`] ?? -1 })).filter((b) => b.at >= 0).sort((a, b) => a.at - b.at).map((b) => b.i);
    return { order, left: this.times.left, unlitAtFirstOut: this.times["ration-out"] !== undefined ? this.unlitAt1 : 0, rations: this.rations, helped: !!this.end?.helped };
  }
  private get unlitAt1() {
    // How many weren't grown when the first ration went out: every bed grown after that mark, plus any still unlit.
    const out = this.times["ration-out"]!;
    return A.beds.filter((_, i) => (this.times[`grown-${i}`] ?? 1e9) > out).length;
  }

  // ------------------------------------------------------------------ helpers

  private rook() {
    return this.game.players[0]!;
  }
  private tenderAt(): Pt {
    return pt(A.tender[0], A.tender[1]);
  }
  private put(id: number, p: readonly [number, number]) {
    const q = this.game.players.find((x) => x.id === id)!;
    if (id !== ROOK_ID) {
      q.prev = q.pos;
      q.pos = pt(p[0], p[1]);
      q.action = { kind: "idle" };
      return;
    }
    q.pos = q.prev = pt(p[0], p[1]);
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

  private litRuns(): [number, number, number][] {
    if (!this.burning()) return [];
    const on = this.lightOn(), out: [number, number, number][] = [];
    for (let y = 1; y < A.h - 1; y++) {
      let x0 = -1;
      for (let x = 1; x <= A.w - 1; x++) {
        const l = x < A.w - 1 && on(x, y) && !(x === A.lamp[0] && y === A.lamp[1]);
        if (l && x0 < 0) x0 = x;
        if (!l && x0 >= 0) out.push([y, x0, x - 1]), (x0 = -1);
      }
    }
    return out;
  }

  private hallsView(): HallsView {
    const g = this.game, on = this.lightOn();
    return {
      openings: RIBS.flatMap((r) => A.ribs[r].rows.map((y) => ({ rib: r, x: A.ribs[r].x, y, open: this.open[r].includes(y) }))),
      beds: A.beds.map(([x, y], i) => ({ x, y, grown: Math.round((this.grown[i]! / A.grow) * 100) / 100, lit: this.burning() && on(x, y) })),
      lit: this.litRuns(),
      lamp: { x: A.lamp[0], y: A.lamp[1] },
      tender: this.tenderAt(),
      burning: this.burning(),
      ration: this.burning() ? Math.max(0, 1 - (g.tick - this.lit) / secs(A.ration)) : 0,
      rations: this.rations,
      window: { x: A.window[0], y: A.window[1], dark: this.rations >= 2 },
      shard: { shown: this.lantern },
      ward: { x: WARD[0], y: WARD[1], stir: this.roused ? 1 : Math.round((this.stir / secs(LANTERN.stir)) * 100) / 100, ...(this.roused ? { roused: true as const } : {}) },
      ...(this.note && g.tick - this.note.at < secs(5) ? { note: this.note.text } : {}),
      ...(this.end ? { end: { ...this.end } } : {}),
    };
  }

  storyView(): StoryView {
    return { run: A.title, movement: 0, title: A.title, ring: null, mark: null, kes: 0, rival: null, note: "", halls: this.hallsView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: A.shrine,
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

  /** The testing panel: `restart`; `grow` (every bed but one grown, to see the end); `out` (the ration to its last seconds). */
  debug(cmd: string) {
    if (cmd === "restart") return this.start();
    if (cmd === "grow") this.grown = this.grown.map((n, i) => (i === 0 ? n : A.grow));
    if (cmd === "out" && this.burning()) this.lit = this.game.tick - secs(A.ration) + secs(3);
  }
}
