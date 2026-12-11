// Part 2, run 9, the shuttered lantern (engine/city9.ts has the dials; server/city.ts the room it stands on).
//
// The Fixer's biggest job: bring the alleys' lights to his warehouse brazier before the tower's bell, when the buyers
// come. The lantern is the fist's one key. Open, it throws a beam the way he faces: one tile wide, twice the old pool's
// reach, and nothing beside or behind him. Pulls go along the beam. Shut, he is dark and can't pull. He aims by
// facing, standing, before he opens. Three alleys turn away from the yard; down their barred side alleys the lights
// lie six to eight tiles past a barricade, where only the beam reaches. A light drawn to a corner rests there and is
// drawn again from the next mouth, so the job is a route in an order. The north route's far side alley is flooded:
// there the lantern makes its first pull over water (R16), for a short window that then recharges. The brazier is the
// bank (the board's own middle is inside a building, so the round's own copy of the board has its bank moved here).
// Nightshades keep to the alleys' dark and come for him from beside and behind the beam; nobody else is about. Lost:
// the bell before the brazier is lit, or his warmth; the round again. Won: the brazier lit; the picture holds on it, and
// the page moves on to the Fixer's door. No lines are spoken in the run: the story thread owns them all.

import { Mover, pt, type Pt } from "../engine/board.js";
import type { Game, Wisp } from "../engine/game.js";
import type { ClientMsg, ServerMsg } from "../engine/protocol.js";
import { CITY_MAP, CITY_PLACE, cityAt, cityTile, type CityView, type XY } from "../engine/city.js";
import { RUN9, RUN9_START_THOUGHT, RUN9_WATER_THOUGHT, beamRadius, beamTiles, face8, nextStand, standOn, type LanternView } from "../engine/city9.js";
import { CityRoom, ROOK_ID, walkField, type CityBotCmd, type CityFigure, type Pool } from "./city.js";
import { replay, type RunRecording } from "./recorder.js";

/** The eight ways, clockwise on the board from north. */
const WAYS: [number, number][] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

const P9 = CITY_PLACE.run9;

/** What a bot sees of run 9 each tick (board tiles). */
export interface Run9BotView {
  run: 9;
  tick: number;
  /** Ticks left before the bell. */
  left: number;
  /** The lantern is open. */
  shard: boolean;
  warmth: number;
  /** He stands outside every light (the beam does not light his own tile). */
  dark: boolean;
  rook: Pt;
  /** The way he faces, and the beam's tiles now (none while it is shut). */
  face: Pt;
  beam: Pt[];
  banks: number;
  need: number;
  /** The lantern over water: its state, and the ticks left of it. */
  water: { state: "ready" | "open" | "recharging"; left: number };
  /** Each light: where it is, whether it is at its own spot, whether his pull has it, and whether it is in the beam. */
  wisps: { id: number; x: number; y: number; home: boolean; held: boolean; lit: boolean }[];
  shades: { x: number; y: number; on: boolean }[];
  /** The brazier's middle tile; a light within 2 tiles of it is banked. */
  brazier: Pt;
  /** Turn him, where he stands, to face a tile (the nearest of the eight ways). With `aim.open` 0 a turn shuts the lantern. False: he is walking, or faces it already. */
  aim(to: Pt): boolean;
  game: Game;
}
export type Run9Bot = (v: Run9BotView) => CityBotCmd | null;

const same = (a: Pt, b: Pt) => a.x === b.x && a.y === b.y;

/**
 * The stand-in for the gameplay thread's bots (room.auto): it takes the lights a leg at a time. For each light it knows
 * the tile to stand on to draw it one leg nearer the brazier (engine/city9.ts nextStand); it goes to the nearest such
 * tile (lights already on their way first), turns to them, opens, and pulls until they rest at his feet; from the yard's
 * tile the pull banks them. It walks with the lantern open, and waits out the water's recharge on other lights. Not a
 * tuned player.
 */
export const standIn9: Run9Bot = (v) => {
  const g = v.game, b = g.board, me = g.players.find((p) => p.id === ROOK_ID)!;
  const walk = walkField(b, me.pos), far = (q: Pt) => walk[q.y * b.width + q.x]!;
  // Each light that is not at his feet, with the tile to draw it from. One down the flooded alley waits while the lantern
  // recharges, unless he is at its mouth already or the lantern will be ready by the time he is.
  const all = v.wisps.flatMap((w) => {
    const stand = nextStand(w);
    if (!stand || far(stand) < 0) return [];
    const wet = b.lineTiles(w, stand).some((t) => g.lawWater(t));
    if (wet && v.water.state === "recharging" && !same(me.pos, stand) && v.water.left > far(stand) / 2 + 2) return [];
    return [{ w, stand, at: standOn(stand), cost: far(stand) + (w.home ? 6 : 0) }];
  });
  // While every light is wanted, a route's farthest alley first: the nearer alley's lights join them on the way home.
  const every = v.need - v.banks >= v.wisps.length;
  // A light in the beam that is on no route (the first round's, in the yard): one pull and it is in.
  const loose = v.wisps.find((w) => w.lit && !nextStand(w));
  if (loose && v.shard && me.action.kind !== "walk") return me.action.kind === "staff" ? null : { action: { kind: "staff", wisp: loose.id }, toggleMode: me.mode !== "pull" };
  const jobs = all.filter((j) => !every || !j.w.home || !all.some((o) => o.w.home && o.at && j.at && o.at.route === j.at.route && o.at.out > j.at.out));
  if (!jobs.length) return me.action.kind === "idle" ? null : { action: { kind: "idle" } };
  // Keep to the stand he chose while it still has lights to draw; else the cheapest.
  const kept = plans.get(g), job = (kept && jobs.find((j) => same(j.stand, kept))) || jobs.reduce((a, c) => (c.cost < a.cost ? c : a));
  plans.set(g, job.stand);
  if (!same(me.pos, job.stand)) {
    if (me.action.kind === "walk") return v.shard ? null : { shard: true };
    // On his way, a straight stretch at a time, the lantern open so the beam goes ahead of him. An alley turns, and the
    // beam does not see round the corner: with a nightshade standing in the next stretch he turns the beam down it first.
    const path = b.walkPath(me.pos, job.stand), step = (i: number) => pt(path[i]!.x - (path[i - 1] ?? me.pos).x, path[i]!.y - (path[i - 1] ?? me.pos).y);
    if (!path.length) return null;
    let n = 1;
    while (n < path.length && n < RUN9.shard.reach && same(step(n), step(0))) n++;
    const leg = path.slice(0, n), end = leg[n - 1]!, way = step(0);
    if (v.shades.some((s) => leg.some((t) => t.x === Math.round(s.x) && t.y === Math.round(s.y)))) {
      if (!same(way, v.face)) {
        v.aim(end);
        return RUN9.aim.open > 0 ? null : { shard: true };
      }
      return v.shard ? null : { shard: true };
    }
    return { action: { kind: "walk", to: end }, toggleRun: !me.run, ...(v.shard ? {} : { shard: true }) };
  }
  if (me.action.kind === "walk") return null;
  // Dark where he stands, nothing in hand yet, and a nightshade close: the beam on it first, so it is gone while he
  // draws. Once at a time: then the lights, whose own glow keeps him once the first is at his feet.
  const swept = sweeps.get(g) ?? -99;
  if (v.dark && me.action.kind !== "staff" && v.tick - swept > SWEEP.every) {
    const lit = (q: Pt) => v.beam.some((t) => same(t, q));
    const near = v.shades.map((s) => pt(Math.round(s.x), Math.round(s.y))).filter((s) => !lit(s) && Math.max(Math.abs(s.x - me.pos.x), Math.abs(s.y - me.pos.y)) <= SWEEP.near).sort((a, c) => Math.hypot(a.x - me.pos.x, a.y - me.pos.y) - Math.hypot(c.x - me.pos.x, c.y - me.pos.y))[0];
    const to = near && face8(me.pos, near);
    if (near && to) {
      sweeps.set(g, v.tick);
      if (!same(to, v.face)) {
        v.aim(near);
        return RUN9.aim.open > 0 ? null : { shard: true };
      }
      if (!v.shard) return { shard: true };
    }
  }
  // The lights to draw from here, the nearest first.
  const here = jobs.filter((j) => same(j.stand, job.stand)).sort((a, c) => Math.hypot(a.w.x - me.pos.x, a.w.y - me.pos.y) - Math.hypot(c.w.x - me.pos.x, c.w.y - me.pos.y));
  const first = here[0]!.w, want = face8(me.pos, first);
  if (want && !same(want, v.face)) {
    v.aim(first);
    return RUN9.aim.open > 0 ? null : { shard: true };
  }
  if (!v.shard) return { shard: true };
  if (me.action.kind === "staff") return null;
  return { action: { kind: "staff", wisp: first.id }, toggleMode: me.mode !== "pull" };
};
const plans = new WeakMap<Game, Pt>();
const sweeps = new WeakMap<Game, number>();
/** The stand-in turns the beam on a nightshade this near (tiles) before it draws, and not again for this many ticks. */
const SWEEP = { near: 3, every: 5 };

/** A recording of run 9 (server/recorder.ts). Its frames: the round, the game's tick, Rook's tile, the lantern, his warmth, the way he faces, the lights banked and the water's state. */
export type Run9Recording = RunRecording;

/** Plays a run 9 recording back in a fresh room, tick for tick (its dials are set on RUN9; put them back yourself if other tests share them). */
export function replayRun9(rec: Run9Recording, each?: (r: Run9Room, at: number) => void): Run9Room {
  return replay(rec, RUN9, (seed) => new Run9Room({ every: () => () => {} }, seed), each);
}

export class Run9Room extends CityRoom<typeof RUN9, Run9BotView> {
  readonly run = 9 as const;
  /** Open, pulls go along the beam; shut, he pulls as on the road, but never over water (canTouch). */
  protected override pullsNeedShard = false;
  private waterSaid = -1e9;
  protected startSaid = false;
  /** The first round's marks (RUN9.lesson.marks): the tile marked now, and how many he has stood on. */
  private standMark: Pt | null = null;
  private relays = 0;
  /** The first round's light in the yard (RUN9.lesson.light): its id, or -1. */
  private lessonLight = -1;
  get R() {
    return RUN9;
  }
  /** The lantern over water: the tick its window opened (-1: shut), the tick it is ready again, and the round's first pull over water. */
  private wetAt = -1;
  private readyAt = 0;
  private first: { tick: number; x: number; y: number } | null = null;
  /** The tick of the last light banked, and the tick the bell came with the brazier unlit. */
  /** Ticks he has stood by the lit brazier toward his next mark of warmth (RUN9.mend). */
  private mending = 0;
  private fed = -1;
  private rung = -1;
  private readonly brazier = this.bankTile();
  /** The tile lights are brought to (the warehouse brazier; the street's lamp room has its own). */
  protected bankTile(): Pt {
    return cityTile(P9.brazier);
  }

  protected start(): { rook: XY; others: CityFigure[]; spots: readonly XY[]; extra?: readonly XY[] } {
    return { rook: P9.start.rook, others: [], spots: P9.lights.map((l) => l.at), extra: RUN9.lesson.light > 0 && this.tries === 0 ? [RUN9.lesson.at] : [] };
  }

  protected begin() {
    const g = this.game, me = this.rook();
    this.wetAt = -1;
    this.readyAt = 0;
    this.first = null;
    this.fed = -1;
    this.rung = -1;
    this.mending = 0;
    this.waterSaid = -1e9;
    this.standMark = null;
    this.relays = 0;
    this.lessonLight = this.spotOf.length > Math.min(Math.round(RUN9.wisps), P9.lights.length) ? this.spotOf.length - 1 : -1;
    // The warehouse brazier is the bank: the round has its own copy of the board (CityRoom.round), so only its bank moves.
    g.moveBank(this.brazier);
    g.waterLight = null;
    me.run = true;
    me.facing = pt(Math.sign(RUN9.face.x), Math.sign(RUN9.face.y));
    // Pulls go along the beam; one that has to cross water opens the lantern's window as it takes hold.
    g.reachRule = (p, w) => p.id === ROOK_ID && this.canTouch(w.id) && this.takeHold(w);
    if (RUN9.beam.pull > 1) g.pullBoost.set(ROOK_ID, Math.min(2, RUN9.beam.pull));
  }

  // ------------------------------------------------------------------ the lantern

  /** The beam's tiles now: none while it is shut. */
  beam(): Pt[] {
    return this.shard ? beamTiles(this.game.board, this.rook().pos, this.rook().facing, RUN9.shard.reach) : [];
  }

  private beamPools(): Pool[] {
    const r = beamRadius(RUN9.beam.width);
    return this.beam().map((q) => ({ x: q.x, y: q.y, r }));
  }

  /** In the beam: lit by it (its line's own tiles at 1 wide). */
  inBeam(p: { x: number; y: number }) {
    return this.inLight(p, 0, this.beamPools());
  }

  /** The lantern has no round pool: the ground's light, and the beam ahead of him while it is open. His own tile is not in it. */
  pools(): Pool[] {
    return [...this.ground(), ...this.beamPools()];
  }

  /** Open: only a light in the beam. Shut: one within `shut.reach` of him with no water between. */
  protected canTouch(wisp: number) {
    const w = this.game.wisps[wisp];
    if (!w || !super.canTouch(wisp)) return false;
    if (this.shard) return this.inBeam(w.pos);
    const me = this.rook().pos;
    return RUN9.shut.reach > 0 && Math.max(Math.abs(me.x - w.pos.x), Math.abs(me.y - w.pos.y)) <= RUN9.shut.reach && !this.wet(w);
  }

  /**
   * Turn him, where he stands, to face a tile: the nearest of the eight ways. Aiming is done standing, and (aim.open 0)
   * with the lantern shut: a turn shuts it, and he opens it again himself. False: he is walking, or faces it already.
   */
  aim(to: Pt): boolean {
    if (!this.playing()) return false;
    const me = this.rook(), f = face8(me.pos, to);
    if (!f || same(f, me.facing) || me.action.kind === "walk" || me.path.length) return false;
    if (this.shard && RUN9.aim.open <= 0) this.turnKey();
    me.facing = f;
    if (me.action.kind === "staff") me.action = { kind: "idle" };
    return true;
  }

  /** Turn him one of the eight ways round where he stands (`by` 1: clockwise on the board, -1: the other way). */
  turn(by: number): boolean {
    if (!this.game || !this.playing() || !by) return false;
    const me = this.rook(), i = WAYS.findIndex((w) => w[0] === Math.sign(me.facing.x) && w[1] === Math.sign(me.facing.y));
    const w = WAYS[(((i < 0 ? 0 : i) + Math.sign(by)) % 8 + 8) % 8]!;
    return this.aim(pt(Math.round(me.pos.x) + w[0], Math.round(me.pos.y) + w[1]));
  }

  /**
   * How the page turns him without a step. A tap on a light that is not in the beam turns him to it. `aim` (a key, or a
   * flick of the stick) turns him a way, or one way round. And (aim.tap 1) a walk to a tile next to him, while he
   * stands and does not face it, is a turn and not a step: the same tap again walks.
   */
  connect(send: (m: ServerMsg) => void) {
    const link = super.connect(send);
    return {
      message: (raw: string) => {
        let msg: ClientMsg | null = null;
        try {
          msg = JSON.parse(raw) as ClientMsg;
        } catch {
          msg = null;
        }
        if (msg && this.game && this.playing()) {
          const me = this.rook();
          if (msg.t === "aim") {
            this.recMsg(msg);
            if (msg.turn) this.turn(msg.turn);
            else if (Number.isFinite(msg.x) && Number.isFinite(msg.y)) this.aim(pt(Math.round(me.pos.x) + Math.sign(msg.x ?? 0), Math.round(me.pos.y) + Math.sign(msg.y ?? 0)));
            return;
          }
          const to = msg.t === "act" && msg.action?.kind === "walk" ? msg.action.to : null;
          if (RUN9.aim.tap > 0 && to && Number.isFinite(to.x) && Number.isFinite(to.y)) {
            const dx = Math.round(to.x) - Math.round(me.pos.x), dy = Math.round(to.y) - Math.round(me.pos.y);
            if (Math.max(Math.abs(dx), Math.abs(dy)) === 1 && this.aim(pt(Math.round(to.x), Math.round(to.y)))) return void this.recMsg(msg);
          }
        }
        link.message(raw);
        if (!msg || msg.t !== "act" || msg.action?.kind !== "staff" || !this.game || !this.playing()) return;
        const id = msg.action.wisp, w = Number.isInteger(id) ? this.game.wisps[id] : undefined;
        if (!w || this.game.away.has(w.id)) return;
        // The lantern shut and water between: his thought, and no pull.
        if (!this.shard) {
          if (RUN9.shut.reach > 0 && this.wet(w) && this.game.tick - this.waterSaid >= RUN9.shut.again) {
            this.waterSaid = this.game.tick;
            this.send?.({ t: "say", lines: [{ who: RUN9_WATER_THOUGHT.who, text: RUN9_WATER_THOUGHT.text, thought: true, quiet: true, player: ROOK_ID }] });
          }
          return;
        }
        if (this.inBeam(w.pos)) return;
        // With aim.open 1 the turn leaves the lantern open, and the same tap takes hold if the beam is on it now.
        if (this.aim(w.pos) && this.canTouch(w.id)) this.game.command(ROOK_ID, { action: { kind: "staff", wisp: w.id } });
      },
      close: link.close,
    };
  }

  // ------------------------------------------------------------------ water (R16)

  private waterState(): "ready" | "open" | "recharging" {
    return this.wetAt >= 0 ? "open" : this.game.tick < this.readyAt ? "recharging" : "ready";
  }

  /** Ticks left of the water's window, or of its recharge (0: ready). */
  private waterLeft() {
    const state = this.waterState(), g = this.game;
    return state === "open" ? Math.max(0, RUN9.water.hold - 1 - (g.tick - this.wetAt)) : state === "recharging" ? this.readyAt - g.tick : 0;
  }

  /** His pull on this light has water to cross: it is over water, or water lies on the line from it to him. */
  private wet(w: Wisp) {
    const g = this.game;
    return g.board.lineTiles(w.pos, this.rook().pos).some((t) => g.lawWater(t));
  }

  /** As his pull takes hold: if it has water to cross and the lantern is ready, its window opens. Always true (the engine stops a pull at the bank by itself). */
  private takeHold(w: Wisp) {
    const g = this.game;
    if (this.waterState() === "ready" && RUN9.water.hold > 0 && this.wet(w)) {
      this.wetAt = g.tick;
      g.waterLight = ROOK_ID;
      this.first ??= { tick: g.tick, x: w.pos.x, y: w.pos.y };
    }
    return true;
  }

  // ------------------------------------------------------------------ the round

  protected fixed(): Pool[] {
    const out: Pool[] = [{ ...this.brazier, r: this.brazierPool() }];
    if (RUN9.door.pool > 0) out.push({ ...cityAt(CITY_PLACE.doors.warehouse.door), r: RUN9.door.pool });
    return out;
  }

  private banks() {
    return this.game.scores[0] ?? 0;
  }

  private lit() {
    return Math.max(0, Math.min(1, this.banks() / Math.max(1, RUN9.need)));
  }

  private brazierPool() {
    const B = RUN9.brazier, k = this.lit();
    return k <= 0 ? B.low : B.low + (B.pool - B.low) * k;
  }

  /** Where they stand: the alleys only (the yard is the warehouse's; they cross it only to come for him), and never within `shades.back` of him: one caught in the beam goes off, not onto him. */
  protected shadeGround(p: Pt) {
    const me = this.rook().pos, ch = letterAt(p);
    return (ch === ":" || ch === "w") && Math.hypot(p.x - me.x, p.y - me.y) > RUN9.shades.back;
  }

  /** Light snuffs them: one the beam (or any light) is on takes no hold of him. */
  protected mayHold(s: { x: number; y: number }) {
    return !this.inLight(s);
  }

  protected held() {
    return this.rung >= 0 && this.closing < 0;
  }

  protected play() {
    const g = this.game, R = RUN9, me = this.rook();
    // His thought as the first round starts.
    if (!this.startSaid && this.send) (this.startSaid = true), this.send({ t: "say", lines: [{ who: RUN9_START_THOUGHT.who, text: RUN9_START_THOUGHT.text, thought: true, quiet: true, player: ROOK_ID }] });
    this.stepMark();
    // The bell came first: a moment on the tower, then the black.
    if (this.rung >= 0) {
      if (g.tick - this.rung >= R.bellTicks) this.lose("bell");
      return;
    }
    // The water's window shuts after its `hold` ticks (the tick it opened is the first), and the lantern recharges.
    if (this.wetAt >= 0 && g.tick - this.wetAt >= R.water.hold - 1) {
      this.wetAt = -1;
      this.readyAt = g.tick + R.water.recharge;
      g.waterLight = null;
    }
    // Each light banked: the brazier flares, and a mark of warmth comes back.
    if (g.banks.length) {
      this.fed = g.tick;
      this.warmth = Math.min(R.warmth, this.warmth + R.warmthBack * g.banks.length);
    }
    // By the brazier with a light in it, his warmth comes back a mark at a time.
    const M = R.mend, by = Math.hypot(me.pos.x - this.brazier.x, me.pos.y - this.brazier.y);
    if (M.ticks > 0 && this.banks() >= 1 && this.warmth < R.warmth && by <= Math.max(M.near, this.brazierPool())) {
      if (++this.mending >= M.ticks) (this.mending = 0), (this.warmth = Math.min(R.warmth, this.warmth + 1));
    } else this.mending = 0;
    // The spots fill again together (refill): a banked light stays away until the last of them is in.
    if (R.refill > 0 && g.away.size < g.wisps.length) for (const id of g.away.keys()) g.away.set(id, g.tick + Math.max(1, R.respawnPause) + 1);
    if (this.banks() >= R.need) {
      g.twin.delete(ROOK_ID);
      return this.win();
    }
    if (me.action.kind !== "staff" || me.mode !== "pull") return;
    // A light that has left the beam is let go (the engine would walk him after it).
    const mine = g.wisps[me.action.wisp];
    if (mine && !g.away.has(mine.id) && !same(mine.pos, me.pos) && !(this.shard ? this.inBeam(mine.pos) : this.canTouch(mine.id))) return this.letGo(mine.id);
    if (!this.shard) return;
    // One pull draws a second light in the beam with it (beam.hold 2): the nearest other one.
    if (R.beam.hold >= 2 && !g.twin.has(ROOK_ID)) {
      const own = me.action.wisp;
      const other = this.live().filter((w) => w.id !== own && !same(w.pos, me.pos) && !g.board.inBankZone(w.pos) && this.inBeam(w.pos)).sort((a, c) => Math.hypot(a.pos.x - me.pos.x, a.pos.y - me.pos.y) - Math.hypot(c.pos.x - me.pos.x, c.pos.y - me.pos.y) || a.id - c.id)[0];
      if (other) g.twin.set(ROOK_ID, other.id);
    }
    // The lantern draws a light right to his feet (beam.feet): one that has stopped in front of him comes onto his tile and is let go.
    if (R.beam.feet > 0) {
      const front = pt(me.pos.x + me.facing.x, me.pos.y + me.facing.y);
      for (const id of [me.action.wisp, g.twin.get(ROOK_ID)]) {
        const w = id === undefined ? undefined : g.wisps[id];
        if (!w || g.away.has(w.id) || !same(w.pos, front) || w.target || g.slipsAt(ROOK_ID, w.pos)) continue;
        w.pos = { ...me.pos };
        this.letGo(w.id);
      }
    }
  }

  /**
   * The first round's mark: the tile to stand on for the nearest light he cannot draw from where he is (one already on its
   * way home before one still at its spot). None while the yard's own light is still out, on a round again, or once he has
   * stood on `lesson.marks` of them.
   */
  private stepMark() {
    const g = this.game, me = this.rook().pos, L = RUN9.lesson;
    if (this.standMark && same(me, this.standMark)) (this.standMark = null), this.relays++;
    if (this.tries > 0 || this.relays >= L.marks || this.rung >= 0 || this.end || (this.lessonLight >= 0 && this.banks() === 0)) return void (this.standMark = null);
    const far = (q: Pt) => Math.hypot(q.x - me.x, q.y - me.y);
    const all = this.live().filter((w) => !g.board.inBankZone(w.pos)).flatMap((w) => {
      const stand = nextStand(w.pos);
      return stand && !same(stand, me) ? [{ stand, cost: far(stand) + (this.atSpot(w.id) ? 100 : 0) }] : [];
    });
    // The mark stays where it is while it is still a tile to draw from.
    if (this.standMark && all.some((j) => same(j.stand, this.standMark!))) return;
    this.standMark = all.length ? { ...all.reduce((a, c) => (c.cost < a.cost ? c : a)).stand } : null;
  }

  /** His pull lets go of one light; if it held two, the other is now the pull's own. */
  private letGo(wisp: number) {
    const g = this.game, me = this.rook(), other = g.twin.get(ROOK_ID);
    if (other === wisp) return void g.twin.delete(ROOK_ID);
    if (me.action.kind !== "staff" || me.action.wisp !== wisp) return;
    g.twin.delete(ROOK_ID);
    me.action = other === undefined ? { kind: "idle" } : { kind: "staff", wisp: other };
    if (other === undefined) me.beam = null;
  }

  protected glassOut() {
    this.rung = this.game.tick;
    this.rook().action = { kind: "idle" };
  }

  protected ending() {
    return !!this.end && this.game.tick - this.end.at >= RUN9.end.hold;
  }

  /** The picture holds on the lit brazier at the end. */
  protected eye() {
    return this.end ? this.brazier : this.rook().pos;
  }

  lanternView(): LanternView {
    const g = this.game, R = RUN9, me = this.rook(), state = this.waterState(), tower = cityTile(P9.bellTower);
    const left = this.waterLeft();
    return {
      face: { ...me.facing },
      beam: this.end ? 0 : this.beam().length,
      width: R.beam.width,
      banks: this.banks(),
      need: R.need,
      ...(this.fed >= 0 ? { fed: this.fed } : {}),
      flare: R.brazier.flare,
      brazier: { ...this.brazier, r: +this.brazierPool().toFixed(2), lit: +this.lit().toFixed(3) },
      water: { state, left, of: state === "recharging" ? R.water.recharge : R.water.hold, ...(this.first ? { first: this.first } : {}) },
      tower: { ...tower, ...(this.rung >= 0 ? { rung: this.rung } : {}) },
      ...(this.standMark ? { mark: { ...this.standMark } } : {}),
      ...(R.lesson.goal > 0 ? { goal: true as const } : {}),
    };
  }

  protected extra(): Partial<CityView> {
    const e = this.end;
    return {
      doors: [{ ...cityAt(CITY_PLACE.doors.warehouse.door), r: RUN9.door.pool }],
      lantern: this.lanternView(),
      ...(e ? { end: { at: e.at, part: "hold" as const, look: { ...this.brazier } } } : {}),
    };
  }

  botView(): Run9BotView {
    const g = this.game, me = this.rook(), state = this.waterState();
    return {
      run: 9,
      tick: g.tick,
      left: RUN9.glass - g.tick,
      shard: this.shard,
      warmth: this.warmth,
      dark: !this.inLight(me.pos),
      rook: { ...me.pos },
      face: { ...me.facing },
      beam: this.beam(),
      banks: this.banks(),
      need: RUN9.need,
      water: { state, left: this.waterLeft() },
      wisps: this.live().filter((w) => !g.board.inBankZone(w.pos)).map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, home: this.atSpot(w.id), held: w.holder !== null, lit: this.inBeam(w.pos) })),
      shades: this.shades.filter((s) => !s.gone).map((s) => ({ x: s.x, y: s.y, on: s.on })),
      brazier: { ...this.brazier },
      aim: (to) => this.aim(to),
      game: g,
    };
  }

  private atSpot(wisp: number) {
    const w = this.game.wisps[wisp], q = this.spotOf[wisp];
    return !!w && !!q && same(w.pos, q);
  }

  protected standIn(v: Run9BotView) {
    return standIn9(v);
  }

  /**
   * "win": the brazier lit now. "lose": the bell now. "near": one light short, with a light on the yard's north tile for
   * him to draw in. "water": he stands at the flooded alley's mouth, facing it, the lantern open and ready. "dark": his
   * warmth down to one mark.
   */
  protected debugMore(cmd: string) {
    if (!this.playing()) return;
    const g = this.game;
    if (cmd === "win") (g.scores[0] = RUN9.need), this.play();
    else if (cmd === "lose") this.glassOut();
    else if (cmd === "near") {
      g.scores[0] = Math.max(this.banks(), RUN9.need - 1);
      const w = this.live()[0], at = cityTile(P9.routes.north[0]!);
      if (w) (w.pos = w.prev = { ...at }), (w.target = null);
      this.place(ROOK_ID, [P9.routes.north[0]![0], P9.routes.north[0]![1] + RUN9.yardStep + 2]);
      this.rook().facing = pt(0, -1);
      this.clear();
    } else if (cmd === "water") {
      const bar = P9.bars["north-far"]!, from = cityTile(bar.from), over = cityTile(bar.barricade);
      this.place(ROOK_ID, bar.from);
      this.rook().facing = pt(over.x - from.x, over.y - from.y);
      if (!this.shard) this.turnKey();
      this.wetAt = -1;
      this.readyAt = 0;
      g.waterLight = null;
      this.clear();
    } else if (cmd === "dark") this.warmth = Math.min(this.warmth, 1);
  }

  /** The debug page has just stood him somewhere: a nightshade that is right there goes off to the dark (the next tick finds it a place). */
  private clear() {
    const me = this.rook().pos;
    for (const s of this.shades) if (Math.hypot(s.x - me.x, s.y - me.y) <= RUN9.shades.back) (s.gone = true), (s.on = false);
  }

  protected frameMore() {
    const f = this.rook().facing;
    return { face: [f.x, f.y], banks: this.banks(), water: this.waterState() };
  }

  /** For tests and bots. */
  get state() {
    const me = this.rook();
    return { ...this.base, banks: this.banks(), face: { ...me.facing }, beam: this.beam(), water: this.waterState(), first: this.first, rung: this.rung, fed: this.fed, spots: this.spotOf, brazier: this.brazier, brazierPool: this.brazierPool(), mark: this.standMark, relays: this.relays };
  }
}

/** The maps thread's letter at a board tile. */
function letterAt(p: Pt) {
  return CITY_MAP[p.y]?.[p.x] ?? "#";
}
