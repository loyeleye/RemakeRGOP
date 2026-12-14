// Arc 1 Part 2, run 8, the lamp line (the wreck city's second night). CityRoom (server/city.ts) gives the board, the
// shard in his fist, the dark and its pools, the nightshades and his warmth, the glass and its bell, the lost round and
// the recorder; this adds the street's six lamps, its people, the thieves and the lesson.
//
// The order's curfew douses the shop street's lamp line at dusk, and the shopkeepers pay him to relight it. Each lamp is
// a small brazier on a post: a few lights banked into it and it holds, then it burns down, gutters (its flame shrinks
// and its ring of light pulls in) and wants one more. He pulls lights out of the cross alleys with the shard open, and
// an open shard is worth stealing. The first of a round's thieves walks up as he pulls, with no warning: its head turns
// to his hand and its walk quickens toward him, where a passer-by only glances and looks away. Covered a few ticks, a
// thief loses interest and walks on. One that reaches the open shard takes it as it passes: he is knocked down (runs 3
// and 4's knockdown), then, the first time, thinks the story thread's LOCKED thought, and the game's own prompt starts
// the round again. Lost too: the glass run out with too few lamps lit, or his warmth to the nightshades in the dark
// stretches. Won: every lamp lit (the last is on Zohra's street), or the glass run out with enough of them lit.
// Nothing but the thought and the prompt is ruled; every number is a dial (engine/city8.ts).

import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { voiced } from "../engine/voiced.js";
import { DIRS, Mover, pt, type Board, type Pt } from "../engine/board.js";
import { TICK_MS, type Game } from "../engine/game.js";
import type { ClientMsg, ServerMsg, StoryLine } from "../engine/protocol.js";
import { CITY_PLACE, cityAt, cityTile, type CityView } from "../engine/city.js";
import { LANTERN, RUN8, RUN8_LINES, RUN8_PORTS, type Run8Lamp, type Run8Person, type Run8View } from "../engine/city8.js";
import { CityRoom, ROOK_ID, pullLeg, walkField, type CityBotCmd, type CityFigure, type Pool } from "./city.js";
import { replay, type RunRecording } from "./recorder.js";

const P8 = CITY_PLACE.run8;

interface Lamp {
  /** The post's tile (board tiles). */
  at: Pt;
  banks: number;
  lit: boolean;
  left: number;
  /** It has burned out since it was lit: it needs `relight` banks, not `need`. */
  out: boolean;
  fed: number;
}
type Kind = "keeper" | "passer" | "thief";
interface Person {
  id: number;
  kind: Kind;
  /** Board tiles, between tiles as they walk; the tile they are stepping to. */
  x: number;
  y: number;
  dir: number;
  next: Pt | null;
  /** The way in they came by and the one they walk to (RUN8_PORTS; -1: none), and its tile. */
  from: number;
  port: number;
  to: Pt | null;
  /** Ticks left standing idle at a doorway (`door`: which way in it is, -1 none); then gone, if `leave`. */
  idle: number;
  door: number;
  leave: boolean;
  /** A glance: ticks left of it, and the tick they may look again. */
  look: number;
  lookAt: number;
  /** A thief after the shard: ticks since its head turned (-1: not), covered ticks in a row, and the tick it may notice again. */
  hunt: number;
  dark: number;
  rest: number;
  has: boolean;
}

/** What a bot sees of run 8 each tick (board tiles). `people` is what a player can see; each one's `kind` and `hunting` are the truth, for reports. */
export interface Run8BotView {
  run: 8;
  tick: number;
  /** Ticks left on the glass. */
  left: number;
  shard: boolean;
  warmth: number;
  rook: Pt;
  lamps: Run8Lamp[];
  lit: number;
  enough: number;
  people: (Run8Person & { kind: Kind; hunting: boolean })[];
  /** Each light: where it is, whether it is still at its own spot, and whether he holds it. */
  wisps: { id: number; x: number; y: number; home: boolean; held: boolean }[];
  shades: { x: number; y: number; on: boolean }[];
  /** A thief has the shard (play is held), and the retry prompt is up. */
  taken: boolean;
  retry: boolean;
  thefts: number;
  game: Game;
}
export type Run8Bot = (v: Run8BotView) => CityBotCmd | null;

const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * The stand-in for the gameplay thread's bots (room.auto). It picks a lamp (lampToFeed), takes the light that is the
 * shortest job, and brings it by pulls, a leg at a time, to the lamp. It covers the shard whenever someone who is not in a shop's doorway has their head turned to his hand
 * nearby or is quickening toward him, and opens it again when nobody is. Not a tuned player.
 */
export const standIn8: Run8Bot = (v) => {
  const g = v.game, b = g.board, me = g.players.find((p) => p.id === ROOK_ID)!, T = RUN8.thief;
  if (v.taken) return null;
  // A head turned to his hand comes `turn` ticks before the quickened walk, so covering at the head turn is in time; with
  // no such beat, anyone close might be on him before he can.
  const near = T.take + T.speed + 0.3, wide = near + 2 * T.speed + 0.5;
  const danger = v.people.some((p) => !p.keeper && ((T.turn < 1 && far(p, me.pos) <= near) || ((p.look || p.quick) && far(p, me.pos) <= wide)));
  if (danger) return v.shard ? { shard: true } : me.action.kind === "idle" ? null : { action: { kind: "idle" } };
  if (!v.shard) return { shard: true };
  const run = (to: Pt): CityBotCmd => (me.pos.x === to.x && me.pos.y === to.y ? {} : { action: { kind: "walk", to }, toggleRun: !me.run });
  const lamp = lampToFeed(v);
  let job = jobs.get(g) ?? null;
  // A job is done once its light is gone (banked), and dropped when another lamp wants feeding first.
  if (job && (job.lamp !== lamp || !v.wisps.some((q) => q.id === job!.wisp))) (job = null), jobs.delete(g);
  if (!job) {
    if (lamp < 0) return me.action.kind === "staff" ? { action: { kind: "idle" } } : null;
    const L = v.lamps[lamp]!, feed = feedTile(b, L);
    if (!feed) return null;
    const field = walkField(b, feed, undefined, Mover.Wisp);
    const cost = (w: { x: number; y: number }) => field[w.y * b.width + w.x]! + 0.5 * far(w, me.pos);
    const free = v.wisps.filter((w) => field[w.y * b.width + w.x]! >= 0).sort((a, c) => cost(a) - cost(c));
    if (!free[0]) return null;
    job = { lamp, wisp: free[0].id, field, stand: null, still: 0, at: null };
    jobs.set(g, job);
  }
  const w = g.wisps[job.wisp]!, here = w.pos;
  // The light has stopped short of where this leg should leave it (or was never moved): plan the leg from where it is.
  const moved = !job.at || job.at.x !== here.x || job.at.y !== here.y;
  job.still = moved ? 0 : job.still + 1;
  job.at = { ...here };
  if (!job.stand || (job.still >= 2 && !(me.action.kind === "walk"))) {
    const leg = pullLeg(g, here, job.field, walkField(b, me.pos));
    if (!leg) return (jobs.delete(g), { action: { kind: "idle" } });
    job.stand = leg.stand;
    job.still = 0;
  }
  const st = job.stand;
  if (me.pos.x !== st.x || me.pos.y !== st.y) return run(st);
  if (me.action.kind === "staff" && me.action.wisp === w.id) return null;
  return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" };
};
const jobs = new WeakMap<Game, { lamp: number; wisp: number; field: Int32Array; stand: Pt | null; still: number; at: Pt | null }>();

/**
 * The stand-in's lamp. Only lamps lit when the glass runs out count, and a lamp burns `burn` ticks, so before the
 * glass's last `burn` it banks each lamp down the line to one short of holding (banks in an unlit lamp keep), and
 * feeds a lit one only when it gutters; over the last `burn` it gives each lamp the one light that sees it to the end,
 * the fewest-short first, then the nearest. With every lamp one short and time left, it lights them down the line. -1: none.
 */
function lampToFeed(v: Run8BotView): number {
  const L = RUN8.lamp, lamps = v.lamps.map((l, i) => ({ l, i }));
  if (v.left < L.burn) {
    const short = lamps.filter(({ l }) => !l.lit || l.left < v.left).map((q) => ({ ...q, n: q.l.lit ? 1 : q.l.need - q.l.banks }));
    return short.sort((a, c) => a.n - c.n || far(a.l, v.rook) - far(c.l, v.rook))[0]?.i ?? -1;
  }
  const gut = lamps.filter(({ l }) => l.lit && l.gutter).sort((a, c) => a.l.left - c.l.left)[0];
  if (gut) return gut.i;
  const prime = lamps.find(({ l }) => !l.lit && l.banks < l.need - 1);
  return prime?.i ?? v.lamps.findIndex((l) => !l.lit);
}

/** The open tile beside a lamp's post that a light is brought to (the first of the four sides that is street). */
function feedTile(b: Board, lamp: { x: number; y: number }): Pt | null {
  return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([dx, dy]) => pt(lamp.x + dx, lamp.y + dy)).find((q) => b.passable(q, Mover.Walker)) ?? null;
}

/** A recording of run 8 (server/recorder.ts). Its frames: the round, the game's tick, Rook's tile, the shard, his warmth, the lamps lit, each lamp's banks or ticks left, the people on the street, and the thefts so far. */
export type Run8Recording = RunRecording;

/** Plays a run 8 recording back in a fresh room, tick for tick (its dials are set on RUN8; put them back yourself if other tests share them). */
export function replayRun8(rec: Run8Recording, each?: (r: Run8Room, at: number) => void): Run8Room {
  return replay(rec, RUN8, (seed) => new Run8Room({ every: () => () => {} }, seed), each);
}

/** The lantern scene's two (piece 8e): players of the room, so they stand in their own figures and her lines sit over her. */
const ZOHRA_ID = 2, NIECE_ID = 3;

export class Run8Room extends CityRoom<typeof RUN8, Run8BotView> {
  readonly run = 8 as const;
  get R() {
    return RUN8;
  }
  private lamps: Lamp[] = [];
  private people: Person[] = [];
  private ids = 0;
  /** The tick the round's first thief comes (-1: he has not pulled yet), whether it has, and the ticks the next thief and the next passer-by come. */
  private firstAt = -1;
  private firstCame = false;
  private nextThief = -1;
  private nextPasser = 0;
  /** A thief has the shard: when, who, his knockdown, whether the thought (if any) is said, and the tick the prompt went up (-1: not yet). */
  private taken: { at: number; by: number; from: Pt; to: Pt; said: boolean; prompt: number } | null = null;
  private asked = false;
  /** Thefts since the room was made (the thought is the first one's), and whether the thought has been thought. */
  private thefts = 0;
  private thought = false;
  /** How it was won: every lamp lit, or the glass run out with enough of them. */
  private won: "all" | "night" | null = null;
  private lineSaid = false;
  /** Piece 8e (engine/city8.ts LANTERN): the room opens on the run already won, and its end is Zohra's lantern. */
  scene = false;
  /** The scene's lines said so far, and whether the shard is shut in the lantern. */
  private sceneSaid = 0;
  private shut = false;
  /** Each way in's steps from everywhere (the board is the same every round). */
  private fields = new Map<string, Int32Array>();
  private out: ((m: ServerMsg) => void) | null = null;
  /** Every line said, in order (for tests and reports). */
  readonly said: StoryLine[] = [];

  /** The base's link, and after it the one message that is run 8's own: the retry prompt pressed. */
  connect(send: (m: ServerMsg) => void) {
    this.out = send;
    const link = super.connect(send);
    const message = (raw: string) => {
      link.message(raw);
      let msg: ClientMsg;
      try {
        msg = JSON.parse(raw) as ClientMsg;
      } catch {
        return;
      }
      if (msg.t === "on" && this.prompting()) this.asked = true;
    };
    this.inbox = message;
    return {
      message,
      close: () => {
        this.out = this.inbox = null;
        link.close();
      },
    };
  }

  /** The retry prompt's button, from the page: sent as the client's own message, so it is in the recording. */
  private inbox: ((raw: string) => void) | null = null;
  retry() {
    this.inbox?.(JSON.stringify({ t: "on" }));
  }

  protected start(): { rook: typeof P8.start.rook; others: CityFigure[]; spots: typeof P8.wisps } {
    // The lantern scene: Zohra at her door and her hooded niece behind her, in their own figures.
    if (this.scene) return { rook: P8.end.rook, others: [{ id: ZOHRA_ID, name: "Zohra", at: P8.end.zohra }, { id: NIECE_ID, name: "Zohra's niece", at: P8.end.niece }], spots: P8.wisps };
    return { rook: P8.start.rook, others: [], spots: P8.wisps };
  }

  protected begin() {
    const R = RUN8, g = this.game;
    this.lamps = P8.lamps.map((l) => ({ at: cityTile(l), banks: 0, lit: false, left: 0, out: false, fed: -1 }));
    this.people = [];
    this.ids = 0;
    // The shopkeepers, each in a doorway, facing the street.
    for (const s of CITY_PLACE.shops) {
      const at = cityTile(s.stand), door = cityTile(s.door);
      this.people.push({ ...this.person("keeper", at), dir: Math.atan2(at.y - door.y, at.x - door.x) });
    }
    this.firstAt = -1;
    this.firstCame = false;
    this.nextThief = -1;
    this.nextPasser = g.tick + this.between(0, R.people.everyMin);
    this.taken = null;
    this.asked = false;
    this.won = null;
    this.lineSaid = false;
    this.sceneSaid = 0;
    this.shut = false;
    this.rook().run = true;
  }

  private person(kind: Kind, at: Pt): Person {
    return { id: ++this.ids, kind, x: at.x, y: at.y, dir: Math.PI / 2, next: null, from: -1, port: -1, to: null, idle: 0, door: -1, leave: false, look: 0, lookAt: 0, hunt: -1, dark: 0, rest: 0, has: false };
  }

  /** A whole number from `a` to `b`, from the room's own seed. */
  private between(a: number, b: number) {
    const lo = Math.round(Math.min(a, b)), hi = Math.round(Math.max(a, b));
    return lo + Math.floor(this.rand() * (hi - lo + 1));
  }

  // ------------------------------------------------------------------ the lamps

  private need(l: Lamp) {
    return Math.max(1, Math.round(l.out ? RUN8.lamp.relight : RUN8.lamp.need));
  }

  /** A lamp's ring of light now (tiles): none unlit, full while it burns, pulling in over its last stretch. */
  private ring(l: Lamp) {
    const L = RUN8.lamp;
    if (!l.lit) return 0;
    return l.left >= L.gutter ? L.pool : L.pool * (L.low + (1 - L.low) * Math.max(0, l.left / Math.max(1, L.gutter)));
  }

  private litCount() {
    return this.lamps.filter((l) => l.lit).length;
  }

  /** A light goes into a lamp: one nearer holding, or (lit) full again. */
  private feed(l: Lamp) {
    const L = RUN8.lamp;
    l.fed = this.game.tick;
    if (l.lit) return void (l.left = L.burn);
    if (++l.banks >= this.need(l)) (l.lit = true), (l.left = L.burn), (l.banks = 0), (l.out = false);
  }

  /** The lamps burn down, and every light near a post goes into it. */
  private burnAndBank() {
    const g = this.game, R = RUN8;
    for (const l of this.lamps) if (l.lit && --l.left <= 0) (l.lit = false), (l.left = 0), (l.banks = 0), (l.out = true);
    for (const w of this.live()) {
      const l = this.lamps.find((q) => far(q.at, w.pos) <= R.lamp.bank);
      if (!l) continue;
      this.feed(l);
      g.away.set(w.id, g.tick + Math.max(1, R.respawnPause));
      // The game's own bank, for the page's chime.
      g.banks.push({ tick: g.tick, wisp: w.id, guild: 0 });
      this.warmth = Math.min(R.warmth, this.warmth + Math.max(0, R.warmBack));
      const me = this.rook();
      if (me.action.kind === "staff" && me.action.wisp === w.id) me.action = { kind: "idle" };
    }
  }

  protected fixed(): Pool[] {
    const R = RUN8, out: Pool[] = this.lamps.map((l) => ({ x: l.at.x, y: l.at.y, r: this.ring(l) }));
    // A shop's doorway opens with light in it once its lamp holds.
    if (R.door.pool > 0) this.lamps.forEach((l, i) => l.lit && CITY_PLACE.shops[i] && out.push({ ...cityAt(CITY_PLACE.shops[i]!.door), r: R.door.pool }));
    if (this.won === "all") out.push({ ...cityAt(CITY_PLACE.doors.zohra.door), r: Math.max(R.door.pool, 2) });
    // The shard, in whoever has it now.
    const thief = this.people.find((p) => p.has);
    if (thief) out.push({ x: thief.x, y: thief.y, r: R.shard.pool * 0.6 });
    return out;
  }

  /** The shop street, its alleys and Zohra's street: the Fixer's street at its foot is not theirs. */
  protected shadeGround(p: Pt) {
    return p.y - cityTile([0, 0]).y <= -6;
  }

  protected held() {
    return !!this.taken && this.closing < 0 && !this.end;
  }

  // ------------------------------------------------------------------ the street's people

  private field(to: Pt) {
    const k = `${to.x},${to.y}`;
    let f = this.fields.get(k);
    if (!f) this.fields.set(k, (f = walkField(this.game.board, to)));
    return f;
  }

  /** Walk someone along a field (each tile's steps from where they are going) by `speed` tiles; true once there. */
  private walk(p: Person, field: Int32Array, speed: number) {
    const b = this.game.board, W = b.width;
    for (let left = speed, k = 0; left > 1e-6 && k < 8; k++) {
      if (!p.next) {
        const c = pt(Math.round(p.x), Math.round(p.y)), here = field[c.y * W + c.x]!;
        if (here <= 0) return here === 0;
        const n = DIRS.map((d) => pt(c.x + d.x, c.y + d.y)).find((q) => b.inside(q) && field[q.y * W + q.x] === here - 1 && b.canStep(c, q.x - c.x, q.y - c.y, Mover.Walker));
        if (!n) return false;
        p.next = n;
      }
      const dx = p.next.x - p.x, dy = p.next.y - p.y, d = Math.hypot(dx, dy);
      if (d > 1e-9) p.dir = Math.atan2(dy, dx);
      if (d <= left) (p.x = p.next.x), (p.y = p.next.y), (left -= d), (p.next = null);
      else (p.x += (dx / d) * left), (p.y += (dy / d) * left), (left = 0);
    }
    const c = pt(Math.round(p.x), Math.round(p.y));
    return !p.next && field[c.y * W + c.x] === 0;
  }

  /** Someone new on the street, by a way in: at a doorway they stand idle first; then they walk to another way out. */
  private enter(kind: "passer" | "thief", port: number): Person {
    const R = RUN8, P = RUN8_PORTS[port]!, at = cityTile(P.at[Math.floor(this.rand() * P.at.length)]!);
    const p = this.person(kind, at);
    p.from = port;
    // Out by another way: never the one they came by.
    const busy = (i: number) => this.people.some((q) => q.door === i || (q.port === i && !q.leave));
    const others = RUN8_PORTS.map((_, i) => i).filter((i) => i !== port && (RUN8_PORTS[i]!.kind === "alley" || !busy(i)));
    p.port = others[Math.floor(this.rand() * others.length)]!;
    const Q = RUN8_PORTS[p.port]!;
    p.to = cityTile(Q.at[Math.floor(this.rand() * Q.at.length)]!);
    if (P.kind === "door") (p.idle = this.between(R.people.idleMin, R.people.idleMax)), (p.door = port), (p.dir = this.doorDir(port));
    this.people.push(p);
    return p;
  }

  /** The way someone in a doorway faces: out of it, to the street. */
  private doorDir(port: number) {
    const d = P8.idleDoors[port - (RUN8_PORTS.length - P8.idleDoors.length)];
    return d ? Math.atan2(d.stand[1] - d.door[1], d.stand[0] - d.door[0]) : Math.PI / 2;
  }

  /** A doorway with nobody standing in it (-1: none), or any alley end. */
  private freePort(kind: "alley" | "door") {
    const busy = (i: number) => this.people.some((q) => q.door === i || (q.port === i && !q.leave));
    const ok = RUN8_PORTS.map((P, i) => ({ P, i })).filter(({ P, i }) => P.kind === kind && (kind === "alley" || !busy(i)));
    return ok.length ? ok[Math.floor(this.rand() * ok.length)]!.i : -1;
  }

  /** The alley end nearest him by the street (his steps to it). */
  private nearestAlley(not = -1) {
    const b = this.game.board, toHim = walkField(b, this.rook().pos);
    let best = -1, bd = Infinity;
    RUN8_PORTS.forEach((P, i) => {
      if (P.kind !== "alley" || i === not) return;
      const q = cityTile(P.at[0]!), d = toHim[q.y * b.width + q.x]!;
      if (d >= 0 && d < bd) (bd = d), (best = i);
    });
    return best;
  }

  /** The street's comings and goings, the glances, the thieves and their tell. True: a thief has the shard. */
  private street(): boolean {
    const R = RUN8, g = this.game, T = R.thief, Pp = R.people, me = this.rook(), open = this.shard;
    // The round's first thief walks up as he pulls; the rest come in their own time after it.
    if (!this.firstCame && this.firstAt < 0 && me.action.kind === "staff") this.firstAt = g.tick + Math.max(0, Math.round(T.first));
    const thieves = () => this.people.filter((p) => p.kind === "thief").length;
    if (!this.firstCame && this.firstAt >= 0 && g.tick >= this.firstAt && T.max >= 1) {
      this.firstCame = true;
      const port = this.nearestAlley();
      if (port >= 0) {
        const p = this.enter("thief", port);
        if (open) p.hunt = Math.max(0, Math.round(T.turn));
      }
      this.nextThief = g.tick + this.between(T.everyMin, T.everyMax);
    } else if (this.firstCame && g.tick >= this.nextThief) {
      this.nextThief = g.tick + this.between(T.everyMin, T.everyMax);
      if (thieves() < Math.round(T.max)) {
        const door = this.rand() < T.idle ? this.freePort("door") : -1, port = door >= 0 ? door : this.freePort("alley");
        const p = this.enter("thief", port);
        // In by an alley with the shard open: it came for it.
        if (open && RUN8_PORTS[port]!.kind === "alley") p.hunt = Math.max(0, Math.round(T.turn));
      }
    }
    if (g.tick >= this.nextPasser) {
      this.nextPasser = g.tick + this.between(Pp.everyMin, Pp.everyMax);
      if (this.people.filter((p) => p.kind === "passer").length < Math.round(Pp.count)) {
        const door = this.rand() < Pp.idle ? this.freePort("door") : -1;
        this.enter("passer", door >= 0 ? door : this.freePort("alley"));
      }
    }
    let toHim: Int32Array | null = null;
    const gone: Person[] = [];
    for (const p of this.people) {
      const d = far(p, me.pos);
      if (p.kind === "thief") {
        if (p.hunt >= 0) {
          // Covered a few ticks in a row, it loses interest and walks on.
          p.dark = open ? 0 : p.dark + 1;
          if (p.dark >= Math.max(1, Math.round(T.lose))) (p.hunt = -1), (p.dark = 0), (p.rest = g.tick + Math.max(0, Math.round(T.again)));
          else p.hunt++;
        } else if (open && g.tick >= p.rest && (T.see <= 0 || d <= T.see)) (p.hunt = 0), (p.dark = 0);
      } else {
        // Anyone else: a glance at his hand, and away.
        if (p.look > 0) p.look--;
        else if (open && d <= Pp.glance && g.tick >= p.lookAt) (p.look = Math.max(1, Math.round(Pp.glanceTicks))), (p.lookAt = g.tick + p.look + Math.max(0, Math.round(Pp.glanceAgain)));
      }
      if (p.kind === "keeper") continue;
      // Its head has turned: its walk quickens, toward him.
      if (p.hunt >= Math.round(T.turn) && p.hunt >= 0) {
        (p.idle = 0), (p.door = -1);
        this.walk(p, (toHim ??= walkField(g.board, me.pos)), T.speed);
        if (open && far(p, me.pos) <= T.take) return this.take(p), true;
        continue;
      }
      if (p.idle > 0) {
        if (--p.idle <= 0) p.leave ? gone.push(p) : (p.door = -1);
        continue;
      }
      if (!p.to || !this.walk(p, this.field(p.to), Pp.speed)) continue;
      // There: off the board by an alley's end, or into a doorway after standing in it a while.
      if (RUN8_PORTS[p.port]?.kind === "door") (p.idle = this.between(Pp.idleMin, Pp.idleMax)), (p.door = p.port), (p.leave = true), (p.dir = this.doorDir(p.port)), (p.to = null);
      else gone.push(p);
    }
    if (gone.length) this.people = this.people.filter((p) => !gone.includes(p));
    return false;
  }

  /** A thief takes the shard as it passes: he is knocked aside and down, and it is off with it by another alley. */
  private take(p: Person) {
    const g = this.game, b = g.board, K = RUN8.knock, me = this.rook(), from = { ...me.pos };
    // Knocked the way it was going, as far as the ground allows.
    const way = Math.hypot(me.pos.x - p.x, me.pos.y - p.y) > 0.05 ? Math.atan2(me.pos.y - p.y, me.pos.x - p.x) : p.dir;
    const dirs = [...DIRS].sort((a, c) => Math.abs(turn(Math.atan2(a.y, a.x) - way)) - Math.abs(turn(Math.atan2(c.y, c.x) - way)));
    let to = from;
    for (const d of dirs) {
      let at = from, n = 0;
      while (n < Math.round(K.aside) && b.canStep(at, d.x, d.y, Mover.Walker)) (at = pt(at.x + d.x, at.y + d.y)), n++;
      if (n > 0) {
        to = at;
        break;
      }
    }
    me.pos = me.prev = { ...to };
    me.action = { kind: "idle" };
    this.shard = false;
    this.thefts++;
    p.has = true;
    p.hunt = -1;
    p.next = null;
    p.port = this.nearestAlley(p.from);
    const P = RUN8_PORTS[p.port];
    p.to = P ? cityTile(P.at[0]!) : null;
    this.taken = { at: g.tick, by: p.id, from, to, said: false, prompt: -1 };
    this.asked = false;
  }

  /** The prompt is up and waiting. */
  private prompting() {
    return !!this.taken && this.taken.prompt >= 0 && this.game.tick >= this.taken.prompt;
  }

  /** After a theft, play held: the thief off with it, his knockdown, the thought the first time, then the game's prompt; pressed, the round again. */
  private afterTheft() {
    const R = RUN8, g = this.game, t = this.taken!, thief = this.people.find((p) => p.id === t.by);
    if (thief?.to && this.walk(thief, this.field(thief.to), R.thief.flee)) this.people = this.people.filter((p) => p !== thief);
    const n = g.tick - t.at;
    if (!t.said && n >= Math.max(0, Math.round(R.knock.down))) {
      t.said = true;
      const think = !this.thought || R.lesson.thoughtEvery > 0;
      if (think) (this.thought = true), this.say({ ...RUN8_LINES.lesson, player: ROOK_ID, thought: true, ...(voiced(RUN8_LINES.lesson.who, RUN8_LINES.lesson.text) ? { aloud: true } : {}) });
      t.prompt = g.tick + (think ? Math.max(1, Math.round(R.lesson.read)) : 1);
    }
    if (!this.prompting()) return;
    const bot = !!this.bot || this.auto;
    if (this.asked || (bot && g.tick >= t.prompt + Math.max(0, Math.round(R.lesson.auto)))) {
      this.tries++;
      this.round();
    }
  }

  private say(l: StoryLine) {
    this.said.push(l);
    this.out?.({ t: "say", lines: [l] });
  }

  // ------------------------------------------------------------------ the round

  protected play() {
    // The lantern scene: the street as the run left it, every lamp lit, nobody else about and nothing in the dark.
    if (this.scene) {
      for (const l of this.lamps) (l.lit = true), (l.left = RUN8.lamp.burn), (l.banks = 0), (l.out = false);
      this.people = this.people.filter((p) => p.kind === "keeper");
      for (const s of this.shades) s.gone = true;
      this.shard = true;
      return this.finish("all");
    }
    if (this.taken) return this.afterTheft();
    this.burnAndBank();
    if (RUN8.lamp.all > 0 && this.lamps.every((l) => l.lit)) return this.finish("all");
    this.street();
  }

  protected glassOut() {
    if (this.litCount() >= Math.round(RUN8.lamp.enough)) this.finish("night");
    else this.lose("night");
  }

  private finish(how: "all" | "night") {
    this.won = how;
    this.win();
    // His place by the last lamp, on Zohra's street.
    if (how === "all") this.game.command(ROOK_ID, { action: { kind: "walk", to: cityTile(P8.end.rook) } });
  }

  protected ending() {
    const E = RUN8.end, n = this.end ? this.game.tick - this.end.at : 0;
    if (this.scene) return this.lantern(n);
    if (this.won !== "all") return n >= E.nightHold;
    // Her line is the story thread's draft: marked; voiced where it has a clip.
    if (E.line > 0 && !this.lineSaid && n >= E.lineAt) (this.lineSaid = true), this.say({ ...RUN8_LINES.zohra, ...(voiced(RUN8_LINES.zohra.who, RUN8_LINES.zohra.text) ? {} : { quiet: true }), draft: true });
    return n >= E.hold;
  }

  /** The lantern scene, `n` ticks in: each line at its time, the shard shut away after the second, then the hold. True once it is over. */
  private lantern(n: number) {
    const S = LANTERN, ticks = (sec: number) => Math.ceil((sec * 1000) / TICK_MS);
    let at = S.first, shutAt = -1;
    S.lines.forEach((l, i) => {
      if (i === S.shutAfter) (shutAt = at + S.beat), (at = shutAt + S.shut);
      if (i === this.sceneSaid && n >= ticks(at)) {
        this.sceneSaid++;
        this.say({ ...l, player: l.who === "Rook" ? ROOK_ID : ZOHRA_ID, ...(voiced(l.who, l.text) ? {} : { quiet: true as const }) });
      }
      at += Math.max(S.read.base + l.text.length * S.read.perChar, (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0) + 0.5);
    });
    if (shutAt >= 0 && !this.shut && n >= ticks(shutAt)) (this.shut = true), (this.shard = false);
    return n >= ticks(at + S.hold);
  }

  /** At the end with every lamp lit, the picture is on her door and him. */
  protected eye() {
    if (!this.end || this.won !== "all") return this.rook().pos;
    const a = cityAt(P8.end.rook), z = cityAt(P8.end.zohra);
    return { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 };
  }

  private lampView(l: Lamp): Run8Lamp {
    const L = RUN8.lamp;
    return { x: l.at.x, y: l.at.y, banks: l.banks, need: this.need(l), lit: l.lit, left: l.left, of: L.burn, r: +this.ring(l).toFixed(3), gutter: l.lit && l.left < L.gutter, ...(l.fed >= 0 ? { fed: l.fed } : {}) };
  }

  private personView(p: Person): Run8Person {
    const T = RUN8.thief;
    return {
      id: p.id,
      x: +p.x.toFixed(3),
      y: +p.y.toFixed(3),
      dir: +p.dir.toFixed(3),
      ...(p.kind === "keeper" ? { keeper: true as const } : {}),
      ...(p.hunt >= 0 || p.look > 0 ? { look: true as const } : {}),
      ...(p.hunt >= 0 && p.hunt >= Math.round(T.turn) ? { quick: true as const } : {}),
      ...(p.has ? { has: true as const } : {}),
    };
  }

  private run8View(): Run8View {
    const R = RUN8, e = this.end, t = this.taken;
    return {
      lamps: this.lamps.map((l) => this.lampView(l)),
      lit: this.litCount(),
      enough: Math.round(R.lamp.enough),
      people: this.people.map((p) => ({ ...this.personView(p), ...(this.dbg.see && p.kind === "thief" ? { thief: true as const } : {}) })),
      ...(t ? { taken: { tick: t.at, by: t.by, thrown: { from: t.from, to: t.to, tick: t.at, ticks: Math.max(1, Math.round(R.knock.down)) } } } : {}),
      ...(this.prompting() ? { retry: { at: t!.prompt, text: RUN8_LINES.retry } } : {}),
      ...(e ? { end: { at: e.at, ...(this.won === "all" && !this.scene ? { zohra: cityAt(P8.end.zohra) } : {}), ...(this.shut ? {} : { leak: true as const }) } } : {}),
      ...(this.scene ? { scene: true as const } : {}),
    };
  }

  protected extra(): Partial<CityView> {
    const R = RUN8, e = this.end, eye = this.eye();
    const doors = this.lamps.flatMap((l, i) => (l.lit && R.door.pool > 0 && CITY_PLACE.shops[i] ? [{ ...cityAt(CITY_PLACE.shops[i]!.door), r: R.door.pool }] : []));
    if (this.won === "all") doors.push({ ...cityAt(CITY_PLACE.doors.zohra.door), r: Math.max(R.door.pool, 2) });
    return {
      // No `lamps`: the posts' heads are this run's own to draw (a flame that shrinks as it burns down; city8-dress.ts).
      doors,
      // The bell repeats only while the night would be lost: with enough lamps lit there is no emergency.
      ...(this.litCount() >= Math.round(R.lamp.enough) ? { bell: { last: 0, every: R.bell.every } } : {}),
      // The shard is gone from his hand while a thief has it; at the end his fist leaks light whether or not it is open.
      ...(this.taken || this.shut ? { shard: { shown: false, glow: 0, of: 1 } } : e ? { shard: { shown: true, glow: this.shard ? 1 : 0.4, of: 1 } } : {}),
      // The end's picture (the page eases to `look`, less its own offset north): on her door and him, or on him.
      ...(e ? { end: { at: e.at, part: "hold" as const, look: { x: eye.x, y: eye.y + 2.5 } } } : {}),
      run8: this.run8View(),
    };
  }

  botView(): Run8BotView {
    const g = this.game, R = RUN8;
    return {
      run: 8,
      tick: g.tick,
      left: R.glass - g.tick,
      shard: this.shard,
      warmth: this.warmth,
      rook: { ...this.rook().pos },
      lamps: this.lamps.map((l) => this.lampView(l)),
      lit: this.litCount(),
      enough: Math.round(R.lamp.enough),
      people: this.people.map((p) => ({ ...this.personView(p), kind: p.kind, hunting: p.hunt >= 0 })),
      wisps: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, home: this.atSpot(w.id), held: w.holder !== null })),
      shades: this.shades.filter((s) => !s.gone).map((s) => ({ x: s.x, y: s.y, on: s.on })),
      taken: !!this.taken,
      retry: this.prompting(),
      thefts: this.thefts,
      game: g,
    };
  }

  private atSpot(wisp: number) {
    const w = this.game.wisps[wisp], q = this.spotOf[wisp];
    return !!w && !!q && w.pos.x === q.x && w.pos.y === q.y;
  }

  protected standIn(v: Run8BotView) {
    return standIn8(v);
  }

  /**
   * "win": every lamp lit now, him by the last. "lose": the glass out now with too few lit. "thief": one comes for him now
   * by the nearest alley. "take": one takes the shard now. "lamp": the next lamp down the line is lit. "gutter": every lit
   * lamp to the start of its gutter. "near": five lit, him at the last with a light beside him.
   */
  protected debugMore(cmd: string) {
    if (cmd === "retry") return void (this.prompting() && (this.asked = true));
    if (!this.playing()) return;
    const R = RUN8, L = R.lamp, light = (l: Lamp) => ((l.lit = true), (l.left = L.burn), (l.banks = 0), (l.out = false), (l.fed = this.game.tick));
    if (cmd === "win") {
      this.lamps.forEach(light);
      this.place(ROOK_ID, P8.end.rook);
      this.finish("all");
    } else if (cmd === "lose") {
      this.lamps.forEach((l, i) => i >= Math.round(L.enough) - 1 && ((l.lit = false), (l.left = 0)));
      this.glassOut();
    } else if (cmd === "thief") {
      const port = this.nearestAlley();
      if (port >= 0) (this.firstCame = true), (this.enter("thief", port).hunt = this.shard ? Math.max(0, Math.round(R.thief.turn)) : -1);
      if (this.nextThief < 0) this.nextThief = this.game.tick + this.between(R.thief.everyMin, R.thief.everyMax);
    } else if (cmd === "take") {
      const me = this.rook().pos, p = this.person("thief", pt(me.x, me.y));
      // It comes at him from the south, the way the eye looks.
      const from = [pt(me.x, me.y + 1), pt(me.x + 1, me.y), pt(me.x - 1, me.y), pt(me.x, me.y - 1)].find((q) => this.game.board.passable(q, Mover.Walker)) ?? me;
      (p.x = from.x), (p.y = from.y), (p.from = -1);
      this.people.push(p);
      this.shard = true;
      this.take(p);
    } else if (cmd === "lamp") {
      const l = this.lamps.find((q) => !q.lit);
      if (l) light(l);
    } else if (cmd === "gutter") {
      for (const l of this.lamps) if (l.lit) l.left = Math.min(l.left, L.gutter);
    } else if (cmd === "near") {
      this.lamps.slice(0, -1).forEach(light);
      this.place(ROOK_ID, [36, -39]);
      const last = this.lamps.at(-1)!;
      (last.lit = false), (last.out = false), (last.banks = Math.max(0, this.need(last) - 1));
      const w = this.live()[0];
      if (w) (w.pos = w.prev = cityTile([33, -39])), (w.target = null), (w.holder = null);
    }
  }

  protected frameMore() {
    return {
      lit: this.litCount(),
      lamps: this.lamps.map((l) => (l.lit ? l.left : -l.banks)),
      people: this.people.filter((p) => p.kind !== "keeper").map((p) => [p.id, +p.x.toFixed(3), +p.y.toFixed(3), p.kind === "thief" ? (p.has ? 3 : p.hunt >= 0 ? 2 : 1) : 0]),
      thefts: this.thefts,
    };
  }

  /** For tests and bots. */
  get state() {
    return { ...this.base, lamps: this.lamps, people: this.people, taken: this.taken, thefts: this.thefts, won: this.won, shut: this.shut, prompting: this.prompting(), spots: this.spotOf, lit: this.litCount() };
  }
}

/** An angle brought into -pi to pi. */
function turn(a: number) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
