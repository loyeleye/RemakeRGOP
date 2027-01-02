// Arc 1 Part 2, the open walk from the yard to run 5 (engine/roadwalk.ts has the board and every dial). A rough first
// version on a plain board, for Ladi to play the feel. Nothing here is ruled.
//
// Rook's shard is the only light that moves: shut, a little leaks through his fingers; open, it is his pool, which
// keeps the nightshades off and wakes the pale lights asleep in the wrecks. A woken light lights a little ground round
// it, can be pulled the way the runs pull (ordinary lights: with the shard shut too), and goes back to sleep where it
// lies once he is well past it. Solenne and the boy walk dark, stop at each site for the boy, and walk on when her
// patience runs out, whether he is with them or not: the hidden timer. The nightshades are the runs': in the dark they
// come for him and the cold takes his warmth; at none the dark closes and he starts again at the edge of the last site.
// In the yard, an ordinary light by the north gate draws the offspring across the way out. Shut, it can't see him; open,
// he is the brightest thing it can see.

import { Board, Mover, Tile, pt, type Pt, buryBank } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { EggFight } from "./roadwalk-fight.js";
import { COLD, EGG, TRAIL, TRAIL_CLEAR_AT, TRAIL_SHADES, GATE_LIGHT, HER_WAY, IT_START, MID, ROADWALK, ROAD_X, ROOK_START, SITES, SLEEPERS, YARD, siteReached, inBounds } from "../engine/roadwalk.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1, SOLENNE_ID = 2, FEN_ID = 3, HAND_ID = 4;
const R = ROADWALK;
/** The egg's own wisps, after the gate's light and the sleepers: on the rocks, at the camp's bank, stranded on the ledge, loose in the camp. */
const EGG_WISPS: readonly (readonly [number, number])[] = [...EGG.rocks, EGG.bankWisp, EGG.stranded, ...EGG.loose];
const EGG0 = SLEEPERS.length + 1;
/** The lights inside the fight's two (a bar each, Ladi's count): kept off the board until a strike tears one out. */
const INSIDE = ROADWALK.egg.fight.bars.reduce((a, b) => a + b, 0);
type Elem = "frost" | "fire";
/** The egg's round at the old brazier: the tick it began, the lights banked, and how it ended. */
type Round = { at: number; score: number; end?: "pass" | "fail" };
/** After the win: the tick the lamp hand comes out, the lines she has said, when the next is due, and whether she has gone. */
type Hand = { out: number; said: number; next: number; going: boolean; gone: boolean };

type XY = { x: number; y: number };
type Run1 = NonNullable<StoryView["run1"]>;
type RoadView = NonNullable<StoryView["roadwalk"]>;
interface Shade {
  id: number;
  x: number;
  y: number;
  next: number;
  on: boolean;
  grip: number;
  gone: number;
  /**
   * One of the bedrolls' own (R.trail.shades; Ladi, 30 Dec): it never leaves its bedroll. Light on it fades it out over
   * R.trail.fade s (`fade`, the tick it began; it can't touch him meanwhile), and it is back R.trail.back s after the light there
   * has gone (`out`, the tick it went; `dark`, the tick the light left).
   */
  bed?: boolean;
  fade?: number;
  out?: number;
  dark?: number;
}
interface It {
  x: number;
  y: number;
  face: number;
  after: "rook" | "light" | "fire";
  over: boolean;
  /** Its eye on him (R.it.eye): ticks since it began to turn, -1 not looking. */
  eye: number;
}
/** One of the full meter's offspring (R.herd): its body slot on the page (kept while it lives), what it is after, and its meal so far. */
interface Hunter {
  slot: number;
  x: number;
  y: number;
  face: number;
  after: "rook" | "shard" | "light" | "near" | "leave";
  /** The light it is eating, and for how long (s). */
  food: number;
  eat: number;
  over: boolean;
  /** Its eye on him (R.it.eye): ticks since it began to turn, -1 not looking. */
  eye: number;
  /** Lights it has eaten (R.herd.meals). */
  meals?: number;
}

/** What the bots see: enough to check that nothing jams. */
export interface RoadBotView {
  tick: number;
  rook: XY;
  shard: boolean;
  her: XY;
  site: number;
  waiting: boolean;
  it: XY | null;
  gateLight: XY | null;
  closing: boolean;
  tries: number;
  end: boolean;
  warmth: number;
  attention: number;
  sapped: boolean;
  herd: XY[];
}

export class RoadWalkRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  private shard = R.shard.start > 0;
  /** Lights asleep where they lie (id to tile). A light that is away and not here has gone into the fire. */
  private sleeping = new Map<number, Pt>();
  private shades: Shade[] = [];
  /** The trail's finds (R.trail, TRAIL): what he has taken (with what the device kept from earlier plays) and the sights he has seen lit. A restart or the rescue keeps both. */
  private finds = { found: new Set<string>(), seen: new Set<string>(), lit: [] as string[] };
  /** What the device kept from earlier plays: those finds are taken already and don't lie there again (set before connect). */
  trailKept: string[] = [];
  private nextShade = 0;
  /** His warmth, 0 to 1 (R.cold). */
  private warmth = 1;
  private marked = -1;
  private snuffed: { tick: number; x: number; y: number } | null = null;
  private closing = -1;
  private tries = 0;
  /** The attention meter (0 to 1), and whether her warning and her "too much" are said (each once a walk; full, it stays full). */
  private attention = 0;
  private warned = false;
  /** The rescue at no warmth (R.rescue): when it began, when she reached him, and whether it is over (the walk ends with it). */
  private rescue: { at: number; met: number; over?: true; /** The film is up, and the room waits for the page. */ filming: boolean } | null = null;
  private toldFull = false;
  /** The full meter's offspring (R.herd), the shard's open seconds since it filled, whether the shard is sapped, and her "too much" line waiting for him to be by her. */
  private herd: Hunter[] = [];
  private openFull = 0;
  private sapped = -1;
  /** The tick the cold's hint was given (R.coldHint): once a play, so a restart after a loss doesn't give it again. */
  private coldHintAt = -1;
  private leaveSaid = false;
  /** The furthest site he has reached: a loss there starts him at its edge. */
  private site = 0;
  /** Her: where she is (a fraction of a tile), the stop she is walking to, and the tick she walks on from the one she is at (-1: walking). */
  private her: XY = { x: 0, y: 0 };
  private leg = 0;
  private waitTill = -1;
  private dotsSaid = false;
  /** Her first wait of the walk (the camp, before he has been with them): walking on from it, no "...". */
  private opening = false;
  /** The boy's trail: where she has stood, newest last; he walks `fenBack` tiles back along it. */
  private trail: XY[] = [];
  private it: It | null = null;
  private field: Pt[] = [];
  private end: { at: number; done?: true } | null = null;
  /**
   * The easter egg (R.egg): the shard's charge and its uses, the stone he is holding it to and for how long, the pull in hand (one
   * use a pull), which wisps are frosted or embers, the water frozen (tile indices), the hedges burnt, the old brazier lit.
   */
  private seedAt = 7;
  private egg = { charge: null as { elem: Elem; uses: number } | null, stone: -1, held: 0, pull: -1, frosted: new Set<number>(), ember: new Set<number>(), rime: [] as number[], burnt: [] as number[], lit: false, round: null as Round | null, fire: 0, fight: null as EggFight | null, hand: null as Hand | null, found: false, seen: false, shown: [] as number[] };

  /** Played as part of Part 2's chain: the end hands on to the next piece. */
  chain = false;
  /** The bots: answer each tick with an action and whether to turn the shard. */
  bot: ((v: RoadBotView) => { to?: XY; pull?: number; push?: number; shard?: boolean } | null) | null = null;
  readonly run = "roadwalk";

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
        this.start();
        this.endClock();
        this.stop = this.clock.every(TICK_MS, () => this.onTick());
        return;
      case "fight":
        if (msg.shard && this.playing() && this.sapped < 0) this.shard = !this.shard;
        // He lets a charge go early (and a stone he still stands at starts over). Lights that took it keep it.
        if (msg.drop && this.playing() && this.egg.charge) (this.egg.charge = null), (this.egg.held = 0);
        if (msg.hit && this.playing() && this.egg.fight) this.egg.fight.strike();
        return;
      case "on": {
        // The rescue's film is over, and the walk with it. Or it couldn't be shown: the scene plays on the board.
        const r = this.rescue;
        if (!r?.filming) return;
        r.filming = false;
        if (msg.live) r.at = this.game.tick;
        else this.endRescue(), this.broadcast();
        return;
      }
      case "act": {
        if (!this.playing()) return;
        if (msg.toggleRun || msg.toggleMode) this.game.command(ROOK_ID, { toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode });
        const action = cleanAction(msg.action, this.game);
        if (action) this.game.command(ROOK_ID, { action });
        return;
      }
    }
  }

  /** From the top (no `again`), or again from the edge of the site he last reached. */
  start(again = false) {
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, { id: SOLENNE_ID, guild: 0 as Guild, name: "Solenne" }, { id: FEN_ID, guild: 0 as Guild, name: "The boy" }];
    // The egg's lamp hand, under the old camp's cart and unseen until she comes out.
    if (R.egg.on) roster.push({ id: HAND_ID, guild: 0 as Guild, name: "The lamp hand" });
    this.s = this.seed() || 1;
    const shrine = shrineById(R.shrine), b0 = shrine.board;
    // Its own copy of the board: the egg's hedges burn and its water freezes (the shrine's board is the view's, drawn as it was).
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    if (!again) this.egg = { charge: null, stone: -1, held: 0, pull: -1, frosted: new Set(), ember: new Set(), rime: [], burnt: [], lit: false, round: null, fire: 0, fight: null, hand: null, found: false, seen: false, shown: [] };
    // A round cut short (he was caught) is lost, and the fire sinks.
    if (this.egg.round && !this.egg.round.end) (this.egg.round = null), (this.egg.lit = false);
    if (R.egg.on) EGG.hedges.forEach((h, i) => this.egg.burnt.includes(i) || h.forEach(([x, y]) => (board.tiles[y * board.width + x] = Tile.Hedge)));
    for (const i of this.egg.rime) board.tiles[i] = Tile.Rime;
    this.game = new Game({ ...shrine, board }, roster, this.s + this.tries, [EGG0 + (R.egg.on ? EGG_WISPS.length + INSIDE : 0), 0], { roundTicks: 1e9 });
    // No bank here: the board's middle is moved off open ground, where it would hold a light still (engine/board.ts).
    buryBank(this.game.board);
    const g = this.game;
    // A plain pull won't carry a light over water (the law of the water, as the story runs).
    g.waterLawHere = R.egg.on;
    g.pullReach = R.pullReach;
    // A light that goes into the yard's fire stays there.
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    // The gate's light, awake; the rest asleep where they lie.
    this.sleeping.clear();
    g.wisps.forEach((w, i) => {
      const at = i === 0 ? GATE_LIGHT : i < EGG0 ? SLEEPERS[i - 1]! : EGG_WISPS[i - EGG0] ?? EGG.brazier;
      w.pos = w.prev = pt(at[0], at[1]);
      // The lights inside the two: off the board until one is torn out.
      if (i >= EGG0 + EGG_WISPS.length) g.away.set(w.id, 1e9);
      w.target = null;
      w.holder = null;
      if (i > 0 && i < EGG0) this.sleeping.set(w.id, w.pos), g.away.set(w.id, 1e9);
      // The egg's own: off the board, unseen, until it is within his sight (Ladi, 30 and 31 Dec).
      if (R.egg.on && i >= EGG0 && i < EGG0 + EGG_WISPS.length && !this.egg.shown.includes(i - EGG0)) g.away.set(w.id, 1e9);
    });
    this.field = [];
    const b = g.board;
    for (let y = 0; y < YARD.y0; y++) for (let x = 0; x < b.width; x++) if (b.passable(pt(x, y), Mover.Walker)) this.field.push(pt(x, y));
    const at = again && this.site > 0 ? SITES[this.site]! : null;
    this.put(ROOK_ID, at ? at.edge : ROOK_START);
    // Her: at the start already at her first wait (the camp), out of the offspring's sight, walking on after R.her.first s;
    // again, standing at the site's stop with the boy, her patience fresh. The boy at her side, as at any stop.
    const first = SITES.findIndex((s) => !(s as { pass?: boolean }).pass), stop = at ?? SITES[first]!;
    const from = stop.stop;
    this.her = { x: from[0], y: from[1] };
    this.leg = at ? this.site : first;
    this.opening = !at;
    this.waitTill = g.tick + (at ? this.patience() : Math.max(1, Math.round((R.her.first * 1000) / TICK_MS)));
    this.trail = [{ ...this.her }];
    this.put(SOLENNE_ID, from);
    this.put(FEN_ID, [from[0] - 1, from[1] + 1]);
    if (R.egg.on) this.put(HAND_ID, EGG.handAt);
    // The offspring crouches over the gate's light, until he is out of the yard.
    this.it = at ? null : { x: IT_START[0], y: IT_START[1], face: -Math.PI / 2, after: "light", over: true, eye: -1 };
    this.shard = R.shard.start > 0;
    // The meter fills once a walk: a restart keeps it (and her lines said) as it was.
    if (!again) (this.attention = 0), (this.warned = this.toldFull = this.leaveSaid = false), (this.openFull = 0), (this.sapped = -1);
    this.herd = [];
    this.warmth = 1;
    this.shades = [];
    for (let i = 0; i < R.shades.count; i++) this.addShade(3 + i);
    if (R.trail.on && R.trail.shades) for (const [x, y] of TRAIL_SHADES) this.shades.push({ id: this.nextShade++, x, y, next: g.tick + 3, on: false, grip: 0, gone: -1, bed: true });
    if (!again) for (const id of this.trailKept) this.finds.found.add(id);
    this.marked = -1;
    this.snuffed = null;
    this.closing = -1;
    this.rescue = null;
    this.end = null;
    this.broadcast();
  }

  private playing() {
    return !!this.game && this.closing < 0 && !this.end && !this.rescue;
  }

  onTick() {
    const g = this.game;
    if (!g || this.end?.done) return;
    if (this.closing >= 0) {
      g.tick++;
      if ((g.tick - this.closing) * TICK_MS >= R.closeSec * 1000) (this.tries++, this.start(true));
      else this.broadcast();
      return;
    }
    if (this.rescue) return this.stepRescue();
    if (this.end) {
      g.tick++;
      if (g.tick - this.end.at >= R.beat) this.end.done = true;
      return this.broadcast();
    }
    this.drive();
    const before = this.rook().pos, away0 = this.egg.fight && !this.egg.fight.end ? new Set(g.away.keys()) : null;
    g.step();
    // In the fight a light banked into the old brazier stays there: one more for it to drink.
    if (away0) for (const id of g.away.keys()) if (!away0.has(id) && g.board.inBankZone(g.wisps[id]!.pos)) this.egg.fire++;
    this.body(before);
    this.dark(before);
    this.eggStep();
    this.attend();
    this.wakeAndSleep();
    this.walkHer();
    this.offspring();
    this.herdStep();
    this.hunt();
    this.site = Math.max(this.site, siteReached(this.rook().pos.y));
    this.chill();
    this.trailStep();
    if (this.warmth <= 0 && R.cold.atZero === "catch") (this.closing = g.tick), (this.rook().action = { kind: "idle" });
    if (this.warmth <= 0 && R.cold.atZero === "rescue") (this.rescue = { at: g.tick, met: -1, filming: !!R.rescue.film }), (this.rook().action = { kind: "idle" }), (this.shard = false), (this.herd = []);
    if (this.end) this.herd = [];
    const me = this.rook().pos;
    // The road ends by the cold fire, once she is there waiting for him (Ladi: she waits at the cold fire until he comes);
    // before she has come, walking past it does nothing.
    if (this.herAtFire() && Math.hypot(me.x - COLD.at[0], me.y - COLD.at[1]) <= R.meet + 1.5) (this.end = { at: g.tick }), (this.rook().action = { kind: "idle" });
    this.broadcast();
  }

  // ------------------------------------------------------------------ the bots

  private drive() {
    if (!this.bot) return;
    const v = this.botView(), a = this.bot(v);
    if (!a) return;
    if (a.shard !== undefined && a.shard !== this.shard && this.sapped < 0) this.shard = a.shard;
    // The staff pulls or pushes (it toggles to the way asked).
    const way = a.push !== undefined ? "push" : "pull", wisp = a.push ?? a.pull;
    if (wisp !== undefined) this.game.command(ROOK_ID, { action: { kind: "staff", wisp }, ...(this.rook().mode !== way ? { toggleMode: true } : {}) });
    else if (a.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): RoadBotView {
    const g = this.game, gl = g.wisps[0]!;
    return {
      tick: g.tick,
      rook: { ...this.rook().pos },
      shard: this.shard,
      her: { ...this.her },
      site: this.site,
      waiting: this.waitTill >= 0,
      it: this.it ? { x: this.it.x, y: this.it.y } : null,
      gateLight: g.away.has(gl.id) ? null : { ...gl.pos },
      closing: this.closing >= 0,
      tries: this.tries,
      end: !!this.end,
      warmth: this.warmth,
      attention: this.attention,
      sapped: this.sapped >= 0,
      herd: this.herd.map((h) => ({ x: h.x, y: h.y })),
    };
  }

  // ------------------------------------------------------------------ light

  private rook() {
    return this.player(ROOK_ID);
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }
  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }
  private put(id: number, at: readonly [number, number]) {
    const p = this.player(id);
    p.pos = p.prev = pt(at[0], at[1]);
    p.action = { kind: "idle" };
  }
  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }
  private patience() {
    const [a, b] = R.her.patience;
    return a + Math.floor(this.rand() * (b - a + 1));
  }

  /** The lit ground: the yard's fire, his open pool, and round each woken light. His shut fist's leak lights only the ground at his feet. */
  /** The lights that stay where they are: the yard's fire, the ruins' clearing, and the old brazier once it is lit. */
  private world(): { x: number; y: number; r: number }[] {
    const out = [{ x: MID.x, y: MID.y, r: R.fire + 0.5 }];
    if (R.egg.on && this.egg.seen) out.push({ ...EGG.ruinLight });
    if (this.egg.lit) out.push({ x: EGG.brazier[0], y: EGG.brazier[1], r: R.egg.light });
    return out;
  }

  /** Light on a tile: the world's, his open pool, a woken light's, and Solenne's and Fen's (Ladi, 1 Jan: they ward off the nightshades; `company` false leaves theirs out). */
  private inLight(p: XY, slack = 0, company = true) {
    const me = this.rook().pos;
    if (this.world().some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= q.r + slack)) return true;
    if (company && this.byTheirLight(p, slack)) return true;
    if (this.shard && Math.hypot(p.x - me.x, p.y - me.y) <= R.shard.open + slack) return true;
    return this.live().some((w) => Math.hypot(w.pos.x - p.x, w.pos.y - p.y) <= R.glow + slack);
  }

  /** Within Solenne's or the boy's own light (R.theirLight): it warms him (Ladi, 31 Dec). */
  private byTheirLight(p: XY, slack = 0) {
    return ([[SOLENNE_ID, R.theirLight.solenne], [FEN_ID, R.theirLight.fen]] as const).some(([id, r]) => {
      const q = this.player(id).pos;
      return Math.hypot(p.x - q.x, p.y - q.y) <= r + slack;
    });
  }

  /** How far p is from lit ground, not counting his open shard (that pool goes with him): 0 or less is lit. */
  private darkness(p: XY) {
    let d = Math.min(...this.world().map((q) => Math.hypot(p.x - q.x, p.y - q.y) - q.r));
    for (const w of this.live()) d = Math.min(d, Math.hypot(w.pos.x - p.x, w.pos.y - p.y) - R.glow);
    return d;
  }

  /**
   * The dark is a wall: with the shard shut, or past the walk's bounds, a step onto ground no world light reaches is taken back. If he is already in the dark
   * (a light went back to sleep, or a restart put him there), he may still step toward the nearest light.
   */
  private dark(before: Pt) {
    const me = this.rook();
    if (!R.darkBlocks || this.closing >= 0) return;
    // The open shard lights his ground, inside the walk's bounds only: past them, only lights in the world count.
    if (this.shard && inBounds(me.pos)) return;
    if (me.pos.x === before.x && me.pos.y === before.y) return;
    const now = this.darkness(me.pos);
    if (now <= 0 || now < this.darkness(before)) return;
    me.pos = before;
    if (me.action.kind === "walk") me.action = { kind: "idle" };
  }

  /** The shard's price: the meter fills open and drains shut; her warning past a third, and at full she walks on, and it stays full. */
  private attend() {
    const A = R.attention, per = TICK_MS / 1000;
    // Full once, it stays full (Ladi, 28 Dec): it doesn't drain and fill again, and her lines don't come again.
    if (this.toldFull) return void (this.attention = 1);
    // Over the water in the egg's camp her meter stops, and she warns no more there.
    if (this.inCamp() || this.egg.fight) return;
    this.attention = Math.max(0, Math.min(1, this.attention + (this.shard ? per / A.fill : A.drain > 0 ? -per / A.drain : 0)));
    if (this.shard && !this.warned && this.attention >= A.warn) {
      this.warned = true;
      this.lines.push({ who: "Solenne", text: R.attentionLines.warn, player: SOLENNE_ID, quiet: true, draft: true });
    }
    if (this.attention >= 1 && !this.toldFull) {
      this.toldFull = true;
      // The full meter brings the offspring out (herdStep); her line waits for him to be by her (leaveLine).
      if (R.herd.on) return;
      this.lines.push({ who: "Solenne", text: R.attentionLines.full, player: SOLENNE_ID, quiet: true, draft: true });
      // She walks on now: the site's wait is over.
      if (this.waitTill >= 0) this.waitTill = this.game.tick;
    }
  }

  /** Full (R.herd): once he is by her, she says it to his face, and that ends the stretch: run 5 opens. */
  private leaveLine() {
    const H = R.herd, me = this.rook().pos;
    if (!H.on || !this.toldFull || this.leaveSaid || this.end || Math.hypot(me.x - this.her.x, me.y - this.her.y) > H.ear) return;
    this.leaveSaid = true;
    this.lines.push({ who: "Solenne", text: R.attentionLines.full, player: SOLENNE_ID, quiet: true, draft: true });
    this.end = { at: this.game.tick + Math.ceil((H.hold * 1000) / TICK_MS) - R.beat };
    this.rook().action = { kind: "idle" };
    this.herd = [];
  }

  private pools(): { x: number; y: number; r: number }[] {
    const me = this.rook().pos, out = [{ x: MID.x, y: MID.y, r: R.fire }, { x: me.x, y: me.y, r: this.shard ? R.shard.open : R.shard.shut }, ...this.world().slice(1).map((q) => ({ ...q, r: q.r - 0.5 }))];
    // Solenne and the boy carry a light of their own (Ladi, 31 Dec), so they are always seen, and it warms him.
    for (const [id, r] of [[SOLENNE_ID, R.theirLight.solenne], [FEN_ID, R.theirLight.fen]] as const) {
      const p = this.player(id).pos;
      out.push({ x: p.x, y: p.y, r });
    }
    // The lamp hand carries a small light of her own while she is out.
    const h = this.egg.hand;
    if (h && !h.gone) {
      const p = this.player(HAND_ID).pos;
      out.push({ x: p.x, y: p.y, r: 1.8 });
    }
    for (const w of this.live()) if (out.length < 16) out.push({ x: w.pos.x, y: w.pos.y, r: R.glow });
    return out;
  }

  /** His open pool wakes a sleeping light; a light he has left well behind him (along the road, north) goes back to sleep where it lies. */
  private wakeAndSleep() {
    const g = this.game, me = this.rook().pos;
    for (const [id, at] of [...this.sleeping]) {
      if (!this.shard || Math.hypot(at.x - me.x, at.y - me.y) > R.shard.open) continue;
      const w = g.wisps[id]!;
      g.away.delete(id);
      w.pos = w.prev = at;
      w.target = null;
      w.holder = null;
      this.sleeping.delete(id);
    }
    for (const w of this.live()) {
      const held = w.holder !== null || w.target !== null || (me && this.rook().action.kind === "staff" && (this.rook().action as { wisp: number }).wisp === w.id);
      if (held || w.pos.y - me.y <= R.sleepBehind || this.egg.frosted.has(w.id) || this.campAt(w.pos)) continue;
      this.sleeping.set(w.id, w.pos);
      g.away.set(w.id, 1e9);
    }
  }

  // ------------------------------------------------------------------ the easter egg

  /** Over the water, in the old camp (R.egg). */
  private inCamp() {
    return this.campAt(this.rook().pos);
  }

  private campAt(p: XY) {
    const C = EGG.camp;
    return R.egg.on && p.x >= C.x0 && p.x <= C.x1 && p.y >= C.y0 && p.y <= C.y1;
  }

  /** The stone he is holding the open shard to, and its charge (frost: the ruins' frost stone and the pen's; fire: the ledge's). */
  private stoneBy(): { i: number; elem: Elem; at: readonly [number, number] } | null {
    const me = this.rook().pos, by = (p: readonly [number, number]) => Math.max(Math.abs(p[0] - me.x), Math.abs(p[1] - me.y)) <= R.egg.reach;
    if (by(EGG.stones[EGG.frost]!)) return { i: 0, elem: "frost", at: EGG.stones[EGG.frost]! };
    if (by(EGG.penStone)) return { i: 1, elem: "frost", at: EGG.penStone };
    if (by(EGG.fireStone)) return { i: 2, elem: "fire", at: EGG.fireStone };
    return null;
  }

  /**
   * Ladi (30 Dec): the egg was the most visible thing on the map. Its lights and the ruins' glow are hidden until they are within
   * his sight (Ladi, 31 Dec: R.see, a box), shard open or not: each light as it comes into it, the glow once its clearing does.
   * Once seen they are there for the rest of the walk.
   */
  private eggArrive() {
    const E = this.egg, g = this.game, L = EGG.ruinLight;
    if (!E.seen && this.inSight({ x: L.x, y: L.y }, L.r)) E.seen = true;
    EGG_WISPS.forEach((at, i) => {
      if (E.shown.includes(i) || !this.inSight({ x: at[0], y: at[1] })) return;
      E.shown.push(i);
      const w = g.wisps[EGG0 + i]!;
      g.away.delete(w.id);
      w.pos = w.prev = pt(at[0], at[1]);
    });
  }
  /** Within his sight in the dark (R.see, a box as the staff's reach is measured), `slack` farther. */
  private inSight(p: XY, slack = 0) {
    const me = this.rook().pos;
    return Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y)) <= R.see + slack;
  }

  private eggStep() {
    if (R.egg.on) this.eggArrive();
    const E = this.egg, G = R.egg, g = this.game, b = g.board, per = TICK_MS / 1000, me = this.rook();
    if (!G.on) return;
    // A charge: the open shard held to a stone for `chargeSec` s.
    const st = this.shard ? this.stoneBy() : null;
    if (!st) (E.stone = -1), (E.held = 0);
    else {
      if (E.stone !== st.i) (E.stone = st.i), (E.held = 0);
      E.held += per;
      if (E.held >= G.chargeSec && (E.charge?.elem !== st.elem || E.charge.uses < G.uses)) E.charge = { elem: st.elem, uses: G.uses };
    }
    // A pull spends one use, and the light takes the charge.
    let changed = false;
    const pulling = me.action.kind === "staff" ? me.action.wisp : -1;
    // A pull or a push spends a use once the staff has the light (in reach and in sight): through a hedge it can't grip, so it costs
    // nothing and burns nothing (Ladi, 30 Dec: he pushes an ember light into a hedge to burn it).
    const w0 = pulling >= 0 ? g.wisps[pulling] : undefined;
    const grips = !!w0 && Math.max(Math.abs(w0.pos.x - me.pos.x), Math.abs(w0.pos.y - me.pos.y)) <= g.pullReach && b.canSee(me.pos, pt(Math.round(w0.pos.x), Math.round(w0.pos.y)));
    const into = E.charge ? (E.charge.elem === "frost" ? E.frosted : E.ember) : null;
    if (pulling >= 0 && pulling !== E.pull && into && !into.has(pulling) && grips) {
      into.add(pulling);
      if (--E.charge!.uses <= 0) E.charge = null;
    }
    E.pull = grips ? pulling : -1;
    // Frost: the still water freezes ahead of a frosted light as it comes to him.
    const w = pulling >= 0 && E.frosted.has(pulling) ? g.wisps[pulling] : undefined;
    if (w) {
      const dx = me.pos.x - w.pos.x, dy = me.pos.y - w.pos.y, n = Math.max(Math.abs(dx), Math.abs(dy));
      for (let k = 1; k <= Math.min(2, n); k++) {
        const x = Math.round(w.pos.x + (dx * k) / n), y = Math.round(w.pos.y + (dy * k) / n), i = y * b.width + x;
        if (b.tiles[i] !== Tile.Water || !this.still(x, y)) {
          if (b.tiles[i] === Tile.Rime || b.tiles[i] === Tile.Floor) continue;
          break;
        }
        b.tiles[i] = Tile.Rime;
        E.rime.push(i);
        changed = true;
      }
    }
    // Fire: an ember light that reaches a hedge burns it to ash, the whole of it, for good.
    for (const id of E.ember) {
      const e = g.wisps[id]!;
      if (g.away.has(id)) continue;
      for (const h of EGG.hedges) {
        const by = h.find(([x, y]) => Math.max(Math.abs(x - e.pos.x), Math.abs(y - e.pos.y)) <= 1);
        if (by) changed = this.burn(by[0], by[1]) || changed;
      }
      // Into the old brazier's rim: it catches.
      if (!E.lit && !E.fight && Math.hypot(e.pos.x - EGG.brazier[0], e.pos.y - EGG.brazier[1]) <= G.rim) {
        E.lit = true;
        g.away.set(id, 1e9);
        e.target = null;
        if (me.action.kind === "staff" && me.action.wisp === id) me.action = { kind: "idle" };
        this.roundStart();
      }
    }
    if (changed) b.version++;
    this.roundStep();
    this.fightStep();
  }

  /** The round passed: the fire holds its lights, and the two come (one try a walk). */
  private fightStart() {
    const E = this.egg, room = this;
    E.fight = new EggFight({
      game: this.game,
      rookPos: () => this.rook().pos,
      shardOpen: () => this.shard,
      charge: () => E.charge?.elem ?? null,
      spend: () => void (E.charge && --E.charge.uses <= 0 && (E.charge = null)),
      frosted: E.frosted,
      ember: E.ember,
      get fire() {
        return E.fire;
      },
      set fire(n: number) {
        E.fire = n;
      },
      sap: () => room.sap(),
      // The lights inside them first, then any of the egg's own off the board (eaten, or in the fire).
      spare: () => [...Array(INSIDE).keys()].map((i) => EGG0 + EGG_WISPS.length + i).concat(EGG_WISPS.map((_, i) => EGG0 + i)).filter((id) => this.game.away.get(id) === 1e9),
    });
  }

  /** The fight's tick, and the lights he banks into the fire meanwhile (they stay there, for it to drink). The loss puts the fire out. */
  private fightStep() {
    const E = this.egg, f = E.fight;
    if (!f) return;
    f.step();
    if (f.end === "lost" && E.lit) E.lit = false;
    if (f.end === "won") this.handStep();
  }

  /** After the win: the lamp hand comes out from under the cart, says her lines and goes; the carved stone; his thought, and the end. */
  private handStep() {
    const E = this.egg, H = R.egg.hand, g = this.game, f = E.fight!, sec = (s: number) => Math.ceil((s * 1000) / TICK_MS);
    if (!E.hand) {
      if (g.tick - f.endAt < sec(H.after)) return;
      E.hand = { out: g.tick, said: 0, next: g.tick + sec(H.kneel), going: false, gone: false };
      this.put(HAND_ID, EGG.handAt);
    }
    const h = E.hand, me = this.rook().pos;
    if (h.said < H.lines.length && g.tick >= h.next) {
      const text = H.lines[h.said]!;
      this.lines.push({ who: "The lamp hand", text, player: HAND_ID, quiet: true });
      // His "..." after the first.
      if (h.said === 0) this.lines.push({ who: "Rook", text: "...", player: ROOK_ID, thought: true, quiet: true });
      h.said++;
      h.next = g.tick + sec(H.gap + 1.2 + text.length * 0.06);
      // The last she says walking: she goes along his trail.
      if (h.said === H.lines.length - 1) (h.going = true), this.handWalk(0);
    }
    if (h.going && !h.gone) {
      const p = this.player(HAND_ID);
      if (p.action.kind === "idle" && !p.path.length) {
        const k = EGG.handWay.findIndex(([x, y]) => x === p.pos.x && y === p.pos.y);
        if (k >= 0 && k < EGG.handWay.length - 1) this.handWalk(k + 1);
        else if (k === EGG.handWay.length - 1 || h.said >= H.lines.length) h.gone = Math.hypot(p.pos.x - me.x, p.pos.y - me.y) > 10 || k === EGG.handWay.length - 1;
      }
    }
    // The carved stone, once she has pointed it out: he picks it up by stepping onto it. His thought, and the end, wait for her
    // last line (she says it as she goes).
    if (!E.found && h.said >= 3 && me.x === EGG.prize[0] && me.y === EGG.prize[1]) E.found = true;
    if (E.found && h.said >= H.lines.length && !this.end) {
      this.lines.push({ who: "Rook", text: H.thought, player: ROOK_ID, thought: true, quiet: true });
      this.end = { at: g.tick + Math.ceil((2.5 * 1000) / TICK_MS) };
      this.rook().action = { kind: "idle" };
    }
  }

  private handWalk(k: number) {
    const [x, y] = EGG.handWay[k]!;
    this.game.command(HAND_ID, { action: { kind: "walk", to: pt(x, y) } });
  }

  /** The old brazier catches: the round begins. It is the bank now, and a light he banks comes back on a free spot in the camp. */
  private roundStart() {
    const g = this.game, E = this.egg;
    g.moveBank(pt(EGG.brazier[0], EGG.brazier[1]));
    E.round = { at: g.tick, score: 0 };
    g.respawnPause = 0;
    g.onReturn = (w) => {
      if (!E.round || E.round.end) return;
      E.round.score++;
      // It loses any charge, and comes back on a free spot, the farthest of three picked at random from him.
      E.frosted.delete(w.id), E.ember.delete(w.id);
      const me = this.rook().pos, taken = new Set(g.wisps.filter((o) => o !== w && !g.away.has(o.id)).map((o) => `${o.pos.x},${o.pos.y}`));
      const free = EGG.spots.filter(([x, y]) => !taken.has(`${x},${y}`) && !(x === me.x && y === me.y));
      const pick = [0, 1, 2].map(() => free[Math.floor(this.rnd() * free.length)]).filter((p): p is readonly [number, number] => !!p);
      const at = pick.sort((a, b) => Math.hypot(b[0] - me.x, b[1] - me.y) - Math.hypot(a[0] - me.x, a[1] - me.y))[0];
      if (at) w.pos = w.prev = pt(at[0], at[1]);
      this.sleeping.delete(w.id);
    };
  }

  /** The round's clock. At the end he has passed (more than the bar) or not; either way the lights stop coming back. */
  private roundStep() {
    const g = this.game, E = this.egg, G = R.egg, r = E.round;
    if (!r || r.end || ((g.tick - r.at) * TICK_MS) / 1000 < G.roundSec) return;
    r.end = r.score > G.bar ? "pass" : "fail";
    g.respawnPause = 1e9;
    g.onReturn = null;
    if (r.end === "pass") (E.fire = G.fire), this.fightStart();
    else if (G.relight) (E.lit = false), (E.round = null), g.moveBank(pt(MID.x, MID.y));
  }

  /** The room's own draw from the seed, for the round's spots. */
  private rnd() {
    this.seedAt = (this.seedAt * 1103515245 + 12345) % 2147483648;
    return this.seedAt / 2147483648;
  }

  /** Burns the hedge standing at (x, y), the whole of it, to ash for good. */
  private burn(x: number, y: number) {
    const i = EGG.hedges.findIndex((h) => h.some(([hx, hy]) => hx === x && hy === y)), b = this.game.board;
    if (i < 0 || this.egg.burnt.includes(i)) return false;
    this.egg.burnt.push(i);
    for (const [hx, hy] of EGG.hedges[i]!) b.tiles[hy * b.width + hx] = Tile.Floor;
    return true;
  }

  /**
   * Where the road's nightshades don't go (Ladi, 2 Jan: "nightshades shouldn't follow you to the water on the easter egg"): the
   * egg's water and `shadeBank` tiles round it, and the old camp past it. While he is there none takes hold of him, and one
   * there goes, as in light.
   */
  private shadeBarred(p: XY) {
    const W = EGG.water, k = EGG.shadeBank;
    return R.egg.on && ((p.x >= W.x0 - k && p.x <= W.x1 + k && p.y >= W.y0 - k && p.y <= W.y1 + k) || this.campAt(p));
  }

  /** Still water: the egg's gap and its pool (the only water on the walk). */
  private still(x: number, y: number) {
    const inside = (r: { x0: number; x1: number; y0: number; y1: number }) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
    return inside(EGG.water) || inside(EGG.pool);
  }

  // ------------------------------------------------------------------ her and the boy

  /** She walks stop to stop, waits there for the boy for her patience, and walks on. The boy keeps behind her, and at a stop stands beside her. */
  private walkHer() {
    const g = this.game, H = R.her;
    if (this.waitTill >= 0) {
      // The opening wait: he has come up to them, so they walk on soon (Ladi, 31 Dec).
      const me = this.rook().pos, go = g.tick + Math.max(1, Math.round((H.go * 1000) / TICK_MS));
      if (this.opening && go < this.waitTill && Math.hypot(me.x - this.her.x, me.y - this.her.y) <= H.joined) this.waitTill = go;
      if (g.tick < this.waitTill || this.leg >= HER_WAY.length - 1) return this.placeBoth();
      this.waitTill = -1;
      const passed = (SITES[this.leg] as { pass?: boolean } | undefined)?.pass || this.opening;
      this.opening = false;
      this.leg++;
      // Walking on with him off the road: her "...", once (not past a stop she never waited at).
      if (!passed && !this.dotsSaid && Math.abs(this.rook().pos.x - ROAD_X) > H.offRoad) {
        this.dotsSaid = true;
        this.lines.push({ who: "Solenne", text: "...", player: SOLENNE_ID, thought: true, quiet: true });
      }
    }
    const to = HER_WAY[this.leg]!, dx = to[0] - this.her.x, dy = to[1] - this.her.y, d = Math.hypot(dx, dy);
    if (d <= H.pace) {
      this.her = { x: to[0], y: to[1] };
      // A stop she walks past (the gate's) she leaves on the next beat.
      this.waitTill = g.tick + ((SITES[this.leg] as { pass?: boolean } | undefined)?.pass ? 0 : this.patience());
    } else this.her = { x: this.her.x + (dx / d) * H.pace, y: this.her.y + (dy / d) * H.pace };
    const last = this.trail.at(-1)!;
    if (Math.hypot(this.her.x - last.x, this.her.y - last.y) >= 0.5) this.trail.push({ ...this.her });
    if (this.trail.length > 40) this.trail.shift();
    this.placeBoth();
  }

  /** She has come to her place by the cold fire, the road's last stop. */
  herAtFire() {
    return this.leg >= HER_WAY.length - 1 && Math.hypot(this.her.x - COLD.her[0], this.her.y - COLD.her[1]) < 0.01;
  }

  private placeBoth() {
    this.place(SOLENNE_ID, this.her);
    // Waiting, the boy stands at her side; walking, `fenBack` back along her trail.
    let f: XY = { x: this.her.x - 1, y: this.her.y + 1 };
    if (this.waitTill < 0) {
      let left = R.her.fenBack;
      for (let i = this.trail.length - 1; i > 0 && left > 0; i--) {
        const a = this.trail[i]!, b = this.trail[i - 1]!, seg = Math.hypot(a.x - b.x, a.y - b.y);
        if (seg >= left) {
          f = { x: a.x + ((b.x - a.x) * left) / seg, y: a.y + ((b.y - a.y) * left) / seg };
          left = 0;
        } else (left -= seg), (f = b);
      }
    }
    this.place(FEN_ID, f);
  }

  private place(id: number, at: XY) {
    const p = this.player(id), to = pt(Math.round(at.x), Math.round(at.y));
    if (this.game.players.some((q) => q.id !== id && q.pos.x === to.x && q.pos.y === to.y)) return;
    p.prev = p.pos;
    p.pos = to;
  }

  // ------------------------------------------------------------------ the offspring in the yard

  /** He can't walk through it: a step into its body is taken back. */
  private body(before: Pt) {
    const it = this.it, me = this.rook();
    const inside = (b: XY | null) => !!b && Math.hypot(me.pos.x - b.x, me.pos.y - b.y) <= R.it.body;
    if (!inside(it) && !this.herd.some(inside)) return;
    me.pos = before;
    if (me.action.kind === "walk") me.action = { kind: "idle" };
  }

  private offspring() {
    const it = this.it, g = this.game, me = this.rook().pos, I = R.it;
    if (!it) return;
    // Once he is out by the gate it stays in the yard, and is no more of his.
    if (me.y < YARD.y0 - 3) return void (this.it = null);
    const dm = Math.hypot(me.x - it.x, me.y - it.y);
    let goal: XY, speed = I.slow;
    if (this.shard && dm <= I.see) (it.after = "rook"), (goal = me), (speed = I.fast);
    else {
      const food = this.live().filter((w) => w.pos.y > YARD.y0 && w.pos.y < YARD.y1).sort((a, b) => Math.hypot(a.pos.x - it.x, a.pos.y - it.y) - Math.hypot(b.pos.x - it.x, b.pos.y - it.y))[0];
      if (food) (it.after = "light"), (goal = food.pos);
      else (it.after = "fire"), (goal = { x: MID.x, y: MID.y + 3 });
    }
    const dx = goal.x - it.x, dy = goal.y - it.y, d = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    let df = want - it.face;
    while (df > Math.PI) df -= 2 * Math.PI;
    while (df < -Math.PI) df += 2 * Math.PI;
    // Its eye (Ladi, 31 Dec: never the shard taken without warning): near and facing him it stands, turns, then holds its gaze,
    // and only a held gaze with him in its cone has him. Shut the shard and it is after other things, and lets go.
    if (it.after !== "rook") it.eye = -1;
    else {
      const seen = this.look(it);
      if (seen === "caught") {
        // It drinks the shard's light (R.herd.sapCatch), or the old catch: black, and again from the edge.
        if (R.herd.sapCatch) return this.sap();
        this.closing = g.tick;
        this.rook().action = { kind: "idle" };
        return;
      }
      if (seen === "looking") return void (it.over = false);
    }
    if (d > 0.3) it.face += Math.max(-I.turn, Math.min(I.turn, df));
    // Over its food it crouches, its body over the light; it keeps off the fire's own stones.
    const stopAt = it.after === "rook" ? 0 : it.after === "light" ? 1.2 : 0.5;
    it.over = d <= stopAt + 0.2;
    if (d > stopAt && Math.abs(df) < 1.2) {
      const k = Math.min(speed, d - stopAt);
      const nx = it.x + (dx / d) * k, ny = it.y + (dy / d) * k;
      // It stays inside the yard's walls.
      it.x = Math.max(YARD.x0 + 3, Math.min(YARD.x1 - 3, nx));
      it.y = Math.max(YARD.y0 + 2.5, Math.min(YARD.y1 - 3, ny));
    }
  }

  /**
   * An offspring's eye on him (R.it.eye, run 4's): within `range` tiles of its edge and facing him within `aim` degrees, it
   * stops and turns after him `track` degrees a tick for `ticks` ticks (the warning), then holds its gaze `hold` ticks. Only on a
   * held tick, with him within `cone` degrees of its face and `range` + `slack` tiles of its edge, has it him. A gaze that
   * misses lets go, and it can begin again.
   */
  private look(b: { x: number; y: number; face: number; eye: number }): "caught" | "looking" | "free" {
    const E = R.it.eye, me = this.rook().pos, dMe = Math.hypot(me.x - b.x, me.y - b.y) - R.it.size / 2;
    const off = () => {
      let a = Math.atan2(me.y - b.y, me.x - b.x) - b.face;
      while (a > Math.PI) a -= 2 * Math.PI;
      while (a < -Math.PI) a += 2 * Math.PI;
      return a;
    };
    if (b.eye < 0) {
      if (dMe > E.range || Math.abs(off()) > (E.aim * Math.PI) / 180) return "free";
      b.eye = 0;
    }
    b.eye++;
    const tn = (E.track * Math.PI) / 180, a = off();
    b.face += Math.abs(a) <= tn ? a : Math.sign(a) * tn;
    if (b.eye <= E.ticks) return "looking";
    if (b.eye > E.ticks + E.hold) return (b.eye = -1), "free";
    return Math.abs(off()) <= (E.cone * Math.PI) / 180 && dMe <= E.range + E.slack ? "caught" : "looking";
  }

  // ------------------------------------------------------------------ the full meter's offspring

  /** The shard's light drunk: shut for good this stretch, the hint and the greyed button on the page, and they leave. */
  private sap() {
    if (this.sapped >= 0) return;
    this.sapped = this.game.tick;
    this.shard = false;
    for (const h of this.herd) (h.after = "leave"), (h.over = false);
  }

  /** Somewhere for one to walk in from: `enter` tiles off, out of every light, clear of the others. */
  private placeHunter(): XY | null {
    const me = this.rook().pos, H = R.herd;
    // Further off if nowhere that near is dark (by the yard's fire).
    for (let k = 0; k < 120; k++) {
      const q = this.field[Math.floor(this.rand() * this.field.length)]!;
      const d = Math.hypot(q.x - me.x, q.y - me.y);
      if (d < H.enter[0] || d > H.enter[1] + Math.floor(k / 40) * 3 || this.darkness(q) < 2 || this.inLight(q, 2)) continue;
      if (this.herd.some((h) => Math.hypot(h.x - q.x, h.y - q.y) < R.it.size)) continue;
      return { x: q.x, y: q.y };
    }
    return null;
  }

  /** Full (R.herd): they come, one more each `every` s open, up to `most`; each hunts him, or his lights, or the covered shard. */
  private herdStep() {
    const H = R.herd, I = R.it, g = this.game, per = TICK_MS / 1000, me = this.rook().pos;
    if (!H.on) return;
    this.leaveLine();
    if (!this.toldFull || this.end) return;
    if (this.shard && !this.inCamp()) this.openFull += per;
    const want = this.sapped >= 0 ? 0 : Math.min(H.most, H.first + Math.floor(this.openFull / H.every));
    while (this.herd.length < want) {
      const at = this.placeHunter();
      if (!at) break;
      const slot = [0, 1, 2, 3, 4, 5, 6, 7].find((n) => !this.herd.some((h) => h.slot === n))!;
      this.herd.push({ slot, ...at, face: Math.atan2(me.y - at.y, me.x - at.x), after: "near", food: -1, eat: 0, over: false, eye: -1 });
    }
    for (const h of [...this.herd]) {
      const dm = Math.hypot(me.x - h.x, me.y - h.y), dark = this.darkness(h) > 1 && !this.inLight(h, 1);
      // Gone off out of sight: leaving, it is gone; too far behind, another walks in nearer.
      if (h.after === "leave" ? dm > H.enter[0] && dark : dm > H.far && dark) {
        const at = h.after === "leave" ? null : this.placeHunter();
        if (at) Object.assign(h, at, { after: "near", food: -1, eat: 0, over: false, eye: -1, meals: 0 });
        else this.herd = this.herd.filter((o) => o !== h);
        continue;
      }
      let goal: XY = me, speed = dm > H.unseen ? I.fast : I.slow, stopAt = 0;
      // Food: the road's woken lights. The egg's own lights, off the road to the west, are no more theirs than a sleeper is.
      const food = h.after === "leave" || (this.shard && dm <= I.see) ? undefined : this.live().filter((w) => w.holder === null && w.id < EGG0).sort((a, b) => Math.hypot(a.pos.x - h.x, a.pos.y - h.y) - Math.hypot(b.pos.x - h.x, b.pos.y - h.y))[0];
      if (h.after === "leave") goal = { x: h.x + (h.x - me.x) * 4, y: h.y + (h.y - me.y) * 4 };
      else if (this.shard && dm <= I.see) (h.after = "rook"), (speed = I.fast);
      else if (food) (h.after = "light"), (goal = food.pos), (stopAt = 1.2);
      else h.after = dm <= H.nose ? "shard" : "near";
      if (h.after !== "light") (h.food = -1), (h.eat = 0);
      // Its eye, as the yard's: it stands, turns, holds; a held gaze with him in its cone drinks the shard's light. The covered
      // shard close by is what it came for, so that is caught as the open one is.
      if (h.after !== "rook" && h.after !== "shard") h.eye = -1;
      else {
        const seen = this.look(h);
        if (seen === "caught") return void this.sap();
        if (seen === "looking") {
          h.over = false;
          continue;
        }
      }
      const d = Math.hypot(goal.x - h.x, goal.y - h.y);
      h.over = h.after === "light" && d <= stopAt + 0.2;
      if (h.over && food) {
        if (h.food !== food.id) (h.food = food.id), (h.eat = 0);
        h.eat += per;
        if (h.eat >= H.eat) {
          // Eaten: that light is gone for good (it doesn't sleep again, or wake).
          const r = this.rook();
          if (r.action.kind === "staff" && r.action.wisp === food.id) r.action = { kind: "idle" };
          food.target = null;
          g.away.set(food.id, 1e9);
          this.sleeping.delete(food.id);
          (h.food = -1), (h.eat = 0), (h.over = false), (h.meals = (h.meals ?? 0) + 1);
        }
      }
      const M = H.meals;
      // (Leaving, it makes for the nearest ground far enough from him to be gone.)
      const out = h.after !== "leave" ? goal : this.field.reduce<{ q: XY; d: number } | null>((m, q) => {
        const d = Math.hypot(q.x - h.x, q.y - h.y);
        return Math.hypot(q.x - me.x, q.y - me.y) > H.enter[0] + 1 && (!m || d < m.d) ? { q, d } : m;
      }, null)?.q ?? goal;
      const way = this.wayTo(h, out);
      this.steer(h, way, M.on ? Math.min(Math.max(speed, M.cap), speed + M.per * (h.meals ?? 0)) : speed, way === goal ? stopAt : 0);
    }
  }

  /**
   * Where to head for `goal` from `h`: straight at it, or, with a house between, the furthest spot in plain sight along the shortest
   * way round (the field is built up since 31 Dec, and a step to one side is not enough to get round a house).
   */
  private wayTo(h: XY, goal: XY): XY {
    const b = this.game.board, W = b.width, open = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < b.height && b.passable(pt(x, y), Mover.Walker);
    const plain = (q: XY) => {
      const n = Math.ceil(Math.hypot(q.x - h.x, q.y - h.y) * 3);
      for (let k = 1; k < n; k++) if (!open(Math.round(h.x + ((q.x - h.x) * k) / n), Math.round(h.y + ((q.y - h.y) * k) / n))) return false;
      return true;
    };
    const gx = Math.round(goal.x), gy = Math.round(goal.y), hx = Math.round(h.x), hy = Math.round(h.y);
    if (!b.inside(pt(gx, gy)) || plain(goal)) return goal;
    // Steps back from the goal to where it stands.
    const next = new Map<number, number>([[gy * W + gx, -1]]), queue = [gy * W + gx], from = hy * W + hx;
    for (let i = 0; i < queue.length && !next.has(from); i++) {
      const c = queue[i]!, x = c % W, y = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const k = (y + dy) * W + x + dx;
        if (next.has(k) || Math.abs(x + dx - hx) > 40 || Math.abs(y + dy - hy) > 40 || !open(x + dx, y + dy) || (dx && dy && !(open(x + dx, y) && open(x, y + dy)))) continue;
        next.set(k, c), queue.push(k);
      }
    }
    if (!next.has(from)) return goal;
    let best: XY | null = null;
    for (let c = next.get(from)!, k = 0; c >= 0 && k < 14; c = next.get(c)!, k++) {
      const q = { x: c % W, y: (c / W) | 0 };
      if (!best || plain(q)) best = q;
      else break;
    }
    return best ?? goal;
  }

  /** A step toward `goal`, turned as the yard's; it goes round what it can't cross (the board's hard edges, the others' bodies). */
  private steer(h: Hunter, goal: XY, speed: number, stopAt: number) {
    const I = R.it, b = this.game.board, dx = goal.x - h.x, dy = goal.y - h.y, d = Math.hypot(dx, dy);
    let df = Math.atan2(dy, dx) - h.face;
    while (df > Math.PI) df -= 2 * Math.PI;
    while (df < -Math.PI) df += 2 * Math.PI;
    if (d > 0.3) h.face += Math.max(-I.turn, Math.min(I.turn, df));
    if (d <= stopAt || Math.abs(df) >= 1.2) return;
    const k = Math.min(speed, d - stopAt), a0 = Math.atan2(dy, dx);
    for (const da of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const nx = h.x + Math.cos(a0 + da) * k, ny = h.y + Math.sin(a0 + da) * k, at = pt(Math.round(nx), Math.round(ny));
      if (at.x < 0 || at.y < 0 || at.x >= b.width || at.y >= b.height || !b.passable(at, Mover.Walker)) continue;
      if (Math.hypot(nx - MID.x, ny - MID.y) <= 2) continue;
      if (this.herd.some((o) => o !== h && Math.hypot(o.x - nx, o.y - ny) < I.body * 1.6 && Math.hypot(o.x - nx, o.y - ny) < Math.hypot(o.x - h.x, o.y - h.y))) continue;
      (h.x = nx), (h.y = ny);
      return;
    }
  }

  // ------------------------------------------------------------------ the trail

  /**
   * The trail's finds: a pickup shows while it is within his sight (R.see, Ladi 31 Dec: "Same with any drops") or lit, and is his
   * once he stands within R.trail.reach of it; a sight shows, and is seen, only once lit.
   */
  private trailStep() {
    const F = this.finds;
    F.lit = [];
    if (!R.trail.on) return;
    const me = this.rook().pos;
    for (const f of TRAIL) {
      if (F.found.has(f.id) || !(this.inLight({ x: f.at[0], y: f.at[1] }, 0, false) || (!f.sight && this.inSight({ x: f.at[0], y: f.at[1] })))) continue;
      F.lit.push(f.id);
      if (f.sight) F.seen.add(f.id);
      else {
        const t = f.take ?? f.at;
        if (Math.max(Math.abs(t[0] - me.x), Math.abs(t[1] - me.y)) <= R.trail.reach && this.game.board.level(me) === this.game.board.level(pt(t[0], t[1]))) F.found.add(f.id), (F.lit = F.lit.filter((i) => i !== f.id));
      }
    }
  }
  /** What the trail has to show: for the view, and for tests. */
  trailView(): NonNullable<RoadView["trail"]> {
    return { lit: [...this.finds.lit], found: [...this.finds.found], seen: [...this.finds.seen] };
  }

  // ------------------------------------------------------------------ the nightshades

  private placeShade(): XY {
    const me = this.rook().pos, S = R.shades;
    for (let k = 0; k < 60; k++) {
      const q = this.field[Math.floor(this.rand() * this.field.length)]!;
      const d = Math.hypot(q.x - me.x, q.y - me.y);
      if (d >= S.near && d <= S.far && !this.inLight(q, 1) && !this.nearBeds(q) && !this.shadeBarred(q)) return { x: q.x, y: q.y };
    }
    // None at his distance (by the egg's water, say): anywhere on the field out of the light and off the ground they keep from.
    for (let k = 0; k < 200; k++) {
      const q = this.field[Math.floor(this.rand() * this.field.length)]!;
      if (!this.inLight(q, 1) && !this.nearBeds(q) && !this.shadeBarred(q)) return { x: q.x, y: q.y };
    }
    const q = this.field[Math.floor(this.rand() * this.field.length)]!;
    return { x: q.x, y: q.y };
  }
  /** Inside the ground the road's own nightshades keep off, round the bedrolls (R.trail.clear; 0: none). */
  private nearBeds(p: XY, slack = 0) {
    const T = R.trail;
    return T.on && T.shades && T.clear > 0 && Math.hypot(p.x - TRAIL_CLEAR_AT[0], p.y - TRAIL_CLEAR_AT[1]) < T.clear + slack;
  }
  private addShade(still: number) {
    this.shades.push({ id: this.nextShade++, ...this.placeShade(), next: this.game.tick + still, on: false, grip: 0, gone: -1 });
  }

  private hunt() {
    const g = this.game, S = R.shades, me = this.rook(), lit = this.inLight(me.pos) || this.shadeBarred(me.pos);
    for (const s of this.shades) {
      if (s.gone >= 0) {
        if (g.tick >= s.gone) Object.assign(s, this.placeShade(), { gone: -1, on: false, next: g.tick + 1 });
        continue;
      }
      if (s.bed) {
        this.bedShade(s, lit, Math.hypot(me.pos.x - s.x, me.pos.y - s.y));
        continue;
      }
      // Light came over where it stood (his pool opened on it, or a light woke by it): it is gone, and comes back off in the dark.
      if (this.inLight(s, -0.5) || this.shadeBarred(s)) {
        this.snuffed = { tick: g.tick, x: s.x, y: s.y };
        (s.gone = g.tick + S.back), (s.on = false);
        continue;
      }
      // The bedrolls' ground is the three's: a road one inside it drifts out, a jump at a time, and takes nothing from him there.
      if (this.nearBeds(s)) {
        s.on = false;
        if (g.tick < s.next) continue;
        s.next = g.tick + S.hold[0];
        const ox = s.x - TRAIL_CLEAR_AT[0], oy = s.y - TRAIL_CLEAR_AT[1], o = Math.hypot(ox, oy) || 1, k = S.jump[1];
        (s.x += (ox / o) * k), (s.y += (oy / o) * k);
        continue;
      }
      const dx = me.pos.x - s.x, dy = me.pos.y - s.y, d = Math.hypot(dx, dy);
      if (!lit && d <= S.hold1) {
        if (!s.on) (s.on = true), (s.grip = S.again), this.mark();
        else if (--s.grip <= 0) (s.grip = S.again), this.mark();
        continue;
      }
      if (d > S.free) s.on = false;
      // Too far behind him to matter: it comes round again ahead of him.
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
          if (!this.inLight({ x: nx, y: ny }) && !this.shadeBarred({ x: nx, y: ny }) && ny < YARD.y0 && !this.nearBeds({ x: nx, y: ny })) {
            (s.x = nx), (s.y = ny), (moved = true);
            break;
          }
        }
        if (moved) break;
      }
    }
  }

  /**
   * A bedroll's own (Ladi, 30 Dec): "They stick to their bedrolls even when they see the light but eventually dissipate (over 2
   * seconds) with a weird scream and reappear if the light there goes out for at least 3 seconds", and "They can't hurt you if the
   * light is shown". Light is the finds' test (lit ground on its tile). Light that leaves before it is gone lets it come back to
   * itself (the build's reading). In the dark it stands where it is and takes from him only if he comes within its reach.
   */
  private bedShade(s: Shade, lit: boolean, d: number) {
    const g = this.game, T = R.trail, S = R.shades, sec = (t: number) => ((g.tick - t) * TICK_MS) / 1000, here = this.inLight(s);
    if (s.out !== undefined) {
      if (here) s.dark = undefined;
      else if (s.dark === undefined) s.dark = g.tick;
      else if (sec(s.dark) >= T.back) s.out = s.dark = s.fade = undefined;
      return;
    }
    if (here) {
      s.on = false;
      if (s.fade === undefined) s.fade = g.tick;
      else if (sec(s.fade) >= T.fade) (s.out = g.tick), (s.fade = undefined);
      return;
    }
    s.fade = undefined;
    if (!lit && d <= S.hold1) {
      if (!s.on) (s.on = true), (s.grip = S.again), this.mark();
      else if (--s.grip <= 0) (s.grip = S.again), this.mark();
    } else if (d > S.free) s.on = false;
  }

  /** The rescue (R.rescue), beat by beat. */
  private stepRescue() {
    const g = this.game, Q = R.rescue, r = this.rescue!, me = this.rook(), sec = (from: number) => ((g.tick - from) * TICK_MS) / 1000;
    g.tick++;
    // The nightshades are off him: it is her he sees.
    for (const s of this.shades) if (s.gone < 0) (s.gone = g.tick + 999), (s.on = false);
    // The film is up: the room holds until the page says it's over (handle, "on").
    if (r.filming) return this.broadcast();
    if (r.met < 0) {
      // Down, then she comes out of the dark up the road, and stops before him.
      if (sec(r.at) >= Q.down) {
        // From wherever she was: out of the dark `from` tiles up the road from him (unseen until she is by him).
        if (this.her.y > me.pos.y - Q.front || Math.hypot(this.her.x - me.pos.x, this.her.y - me.pos.y) > Q.from + 0.5) (this.her = { x: me.pos.x, y: me.pos.y - Q.from }), (this.trail = [{ ...this.her }]);
        const to = { x: me.pos.x, y: me.pos.y - Q.front }, dx = to.x - this.her.x, dy = to.y - this.her.y, d = Math.hypot(dx, dy);
        if (d <= Q.pace) {
          this.her = to;
          r.met = g.tick;
          this.lines.push({ who: "Solenne", text: Q.line, player: SOLENNE_ID, quiet: true });
        } else this.her = { x: this.her.x + (dx / d) * Q.pace, y: this.her.y + (dy / d) * Q.pace };
        this.trail.push({ ...this.her });
        this.waitTill = -1;
        this.placeBoth();
      }
    } else if (sec(r.met) < Q.hold + Q.up + Q.black) {
      // Her line said, she is already walking away up the road, not looking back; the boy goes after her.
      this.her = { x: this.her.x, y: this.her.y - R.her.pace };
      this.trail.push({ ...this.her });
      this.placeBoth();
    } else this.endRescue();
    return this.broadcast();
  }

  /** The rescue is over: the walk ends there, under its black, and the page goes on to run 5 (Ladi, 31 Dec: "just skip to run 5. Don't show them walking out of the map"). */
  private endRescue() {
    const g = this.game, r = this.rescue!;
    r.over = true;
    this.end = { at: g.tick, done: true };
    this.rook().action = { kind: "idle" };
  }

  /** A nightshade's touch: marked, for the picture; its cold is in chill(). */
  private mark() {
    this.marked = this.game.tick;
  }

  /** The dark is cold: off lit ground his warmth drains, faster for each nightshade on him; on lit ground it comes back. */
  private chill() {
    const C = R.cold, per = TICK_MS / 1000, me = this.rook().pos;
    const lit = (C.shardWarms ? this.inLight(me) : this.darkness(me) <= 0) || this.byTheirLight(me);
    if (lit) return void (this.warmth = Math.min(1, this.warmth + per / C.warm));
    const on = this.shades.filter((s) => s.gone < 0 && s.on).length;
    this.warmth = Math.max(0, this.warmth - per / C.alone - (on * per) / C.perShade);
    if (R.coldHint.on && this.coldHintAt < 0 && this.sapped < 0 && this.warmth <= R.coldHint.at) this.coldHintAt = this.game.tick;
  }

  // ------------------------------------------------------------------ views

  private looks(): RoadView["looks"] {
    const me = this.rook(), fen = this.player(FEN_ID).pos;
    const pulled = me.action.kind === "staff" ? this.game.wisps[me.action.wisp]?.pos : undefined;
    // She watches the road ahead (at the end, him); the boy looks at whatever Rook is looking at (the light he is pulling, else Rook).
    // In the rescue, coming to him, she looks at him; her line said, she looks up the road and never back.
    const herLook = this.end || (this.rescue && !this.rescue.over && this.rescue.met < 0) ? me.pos : { x: this.her.x, y: this.her.y - 6 };
    return [
      { id: SOLENNE_ID, ...herLook },
      { id: FEN_ID, ...(pulled ?? (Math.hypot(me.pos.x - fen.x, me.pos.y - fen.y) > 0.5 ? me.pos : { x: fen.x, y: fen.y - 3 })) },
    ];
  }

  private roadView(): RoadView {
    return {
      shard: { shown: this.shard, ...(this.sapped >= 0 ? { sapped: this.sapped } : {}) },
      ...(this.coldHintAt >= 0 ? { coldHint: this.coldHintAt } : {}),
      ...((this.toldFull && R.herd.on && R.herd.hideFull) || this.egg.lit || this.egg.fight ? {} : { attention: Math.round(this.attention * 100) / 100 }),
      ...(R.egg.on ? { egg: this.eggView() } : {}),
      ...(R.trail.on ? { trail: this.trailView() } : {}),
      see: { box: R.see, reach: R.pullReach, asleep: [...this.sleeping.values()].filter((p) => this.inSight(p)).map((p) => ({ x: p.x, y: p.y })) },
      warmth: Math.round(this.warmth * 100) / 100,
      ...(this.rescue && !this.rescue.over ? { rescue: { film: this.rescue.filming ? R.rescue.film : null } } : {}),
      site: this.site,
      looks: this.looks(),
      tries: this.tries,
      ...(this.end ? { end: { at: this.end.at, ...(this.end.done ? { done: true as const } : {}) } } : {}),
    };
  }

  private eggView(): NonNullable<RoadView["egg"]> {
    const E = this.egg, W = this.game.board.width;
    // Where the look wants it (egg.showFill): while a stone is filling the shard (not once it is full of that stone's charge, when nothing more comes).
    const st = R.egg.showFill && E.held > 0 && this.shard ? this.stoneBy() : null, fills = !!st && !(E.charge?.elem === st.elem && E.charge.uses >= R.egg.uses);
    return {
      ...(st && fills ? { charging: { elem: st.elem, k: Math.min(1, E.held / R.egg.chargeSec), x: st.at[0], y: st.at[1] } } : {}),
      ...(E.charge ? { charge: { ...E.charge } } : {}),
      rime: E.rime.map((i) => [i % W, Math.floor(i / W)] as [number, number]),
      hedges: EGG.hedges.flatMap((h, i) => (E.burnt.includes(i) ? [] : h.map(([x, y]) => [x, y] as [number, number]))),
      frosted: [...E.frosted],
      ember: [...E.ember],
      ...(E.lit ? { lit: true as const } : {}),
      ...(E.round ? { round: { score: E.round.score, bar: R.egg.bar, left: Math.max(0, Math.ceil(R.egg.roundSec - ((this.game.tick - E.round.at) * TICK_MS) / 1000)), ...(E.round.end ? { end: E.round.end } : {}) } } : {}),
      ...(E.fire || E.fight ? { fire: E.fire } : {}),
      ...(E.fight ? { fight: E.fight.view() } : {}),
      ...(E.hand && E.hand.said >= 3 && !E.found ? { prize: { x: EGG.prize[0], y: EGG.prize[1] } } : {}),
      ...(E.found ? { found: true as const } : {}),
    };
  }

  run1View(): Run1 {
    const me = this.rook().pos, up = this.shades.filter((s) => s.gone < 0 && s.out === undefined);
    return {
      // The yard's fire, as the board's brazier: lit, its circle the yard's.
      banks: 1,
      of: 1,
      lit: R.fire,
      warmth: Math.ceil(this.warmth * R.warmth),
      of3: R.warmth,
      dark: !this.inLight(me),
      shades: up.map((s) => ({ id: s.id, x: s.x, y: s.y, on: s.on, ...(s.fade !== undefined ? { fade: Math.min(1, ((this.game.tick - s.fade) * TICK_MS) / 1000 / R.trail.fade) } : {}) })),
      near: Math.min(99, ...up.map((s) => Math.hypot(s.x - me.x, s.y - me.y))),
      ...(this.snuffed ? { snuffed: this.snuffed } : {}),
      ...(this.marked >= 0 ? { marked: this.marked } : {}),
      ...(this.closing >= 0 ? { closing: this.closing } : this.blackAt() >= 0 ? { closing: this.blackAt() } : {}),
      tries: this.tries,
    };
  }

  /** In the rescue she is seen once she stands before him (his shut fist lights almost nothing), until she has walked off. */
  private herBy(id: number) {
    const r = this.rescue, me = this.rook().pos, her = this.player(SOLENNE_ID).pos;
    return id === SOLENNE_ID && !!r && !r.over && !R.rescue.film && Math.hypot(her.x - me.x, her.y - me.y) <= R.rescue.from - 2;
  }

  /** The rescue's cut to black: the beat it began, or -1. Under the film the board goes black once the film covers it, and stays so until the next piece is up. */
  private blackAt() {
    const r = this.rescue;
    if (r?.over) return this.end!.at;
    if (r?.filming) return this.game.tick >= r.at + 2 ? r.at + 2 : -1;
    if (!r || r.met < 0) return -1;
    const at = r.met + Math.ceil(((R.rescue.hold + R.rescue.up) * 1000) / TICK_MS);
    return this.game.tick >= at ? at : -1;
  }

  /** Down on one knee: from no warmth until he is up, `hold` s after her line. */
  private kneeling() {
    const r = this.rescue;
    return !!r && !r.filming && !r.over && (r.met < 0 || ((this.game.tick - r.met) * TICK_MS) / 1000 < R.rescue.hold);
  }

  private dusk(): NonNullable<StoryView["dusk"]> {
    const pools = this.pools();
    // Out of every pool a figure is not seen (Solenne and the boy carry their own).
    const seen = (id: number) => {
      const p = this.player(id).pos;
      return pools.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.r + 0.5);
    };
    const it = this.it;
    return {
      pools,
      sky: R.sky,
      gone: [SOLENNE_ID, FEN_ID].filter((id) => !seen(id) && !this.herBy(id)).concat(R.egg.on && (!this.egg.hand || this.egg.hand.gone || !seen(HAND_ID)) ? [HAND_ID] : []),
      kneel: (this.kneeling() ? [ROOK_ID] : []).concat(this.egg.hand && this.game.tick < this.egg.hand.out + Math.ceil((R.egg.hand.kneel * 1000) / TICK_MS) ? [HAND_ID] : []),
      ...(it ? { it: { x: it.x, y: it.y, face: it.face, size: R.it.size, ...(it.over ? { eating: true as const } : {}), ...this.eyeView(it) } } : {}),
      ...(R.herd.on ? { herdOf: R.herd.most, herd: this.herd.map((h) => ({ slot: h.slot, x: h.x, y: h.y, face: h.face, size: R.it.size, ...(h.over ? { eating: true as const } : {}), ...this.eyeView(h) })) } : {}),
    };
  }

  /** Its eye for the page: how far it has turned (0 to 1), and `gaze` while it holds. */
  private eyeView(b: { eye: number }) {
    const E = R.it.eye;
    if (b.eye <= 0) return {};
    return { eye: Math.min(1, Math.round((b.eye / E.ticks) * 100) / 100), ...(b.eye > E.ticks ? { gaze: true as const } : {}) };
  }

  storyView(): StoryView {
    return { run: R.title, movement: 0, title: R.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1: this.run1View(), dusk: this.dusk(), roadwalk: this.roadView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: R.shrine,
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
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: TICK_MS });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  /** The debug page: start again; lose here; go straight to the end. */
  debug(cmd: "restart" | "lose" | "win") {
    if (cmd === "restart") (this.site = 0), (this.tries = 0), this.start();
    else if (cmd === "lose") (this.warmth = 0), (this.closing = this.game.tick);
    else this.put(ROOK_ID, [COLD.at[0], COLD.at[1] + 3]);
  }

  /** For tests: the state as it stands. */
  get state() {
    return { tick: this.game.tick, site: this.site, tries: this.tries, end: this.end, it: this.it, her: { ...this.her }, leg: this.leg, waiting: this.waitTill >= 0, sleeping: this.sleeping.size, warmth: this.warmth, closing: this.closing, rescue: this.rescue ? { ...this.rescue } : null, herd: this.herd.map((h) => ({ ...h })), sapped: this.sapped >= 0, toldFull: this.toldFull, leaveSaid: this.leaveSaid, egg: { ...this.egg, charge: this.egg.charge ? { ...this.egg.charge } : null, round: this.egg.round ? { ...this.egg.round } : null } };
  }
}
