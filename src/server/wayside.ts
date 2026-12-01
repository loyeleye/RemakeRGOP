// Arc 1 Part 2, runs 5 and 6: the wayside fires (engine/wayside.ts has the places and every dial).
//
// Run 5, the first wayside fire: dusk on the road. Bank 12 before the glass runs out while the lit ground
// shrinks in from the board's sides toward the road and the brazier. The shard in his fist is open at the
// start: a lit pool round him and pulls of 6 tiles. Covered, he is dark and can't pull. The nightshades
// stand at the dark's edge and walk in with it; they never cross lit ground, and take hold only when he is
// dark (run 1's numbers and its three warmth marks). A wisp left resting in the dark dims, then sleeps,
// unseen, until his open pool wakes it. Fen and Solenne sit at the brazier and don't help; Fen turns to
// the nearest lit light.
//
// Run 6, the second wayside fire: the culvert, with water (the water law: no light carries a wisp over it)
// and two ways in. The nightshades keep to its dark corners. At tick 40 an offspring comes in by one of the
// two exits, heard there first: open, it comes for him; covered, for the nearest food (a loose light, the
// one Fen carries, or the brazier just after a bank). Fen, by himself, carries one light at a time from
// the reeds to the fire. If it reaches the boy, Solenne steps in for him and the fire goes.
//
// Either run: the glass running out, his warmth, or (run 6) it reaching him or the boy, costs the fire and
// starts the round again. Nothing here is ruled.

import { DIRS, Mover, pt, type Board, type Pt } from "../engine/board.js";
import { Game, TICK_MS, type Command, type GameSnapshot, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { RUN5, RUN5_SPOTS, RUN6, RUN6_PLACE, duskDist, duskHalf, inZone, run5Fire } from "../engine/wayside.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const ROOK_ID = 1;
const SOLENNE_ID = 2;
const FEN_ID = 3;

type Run1 = NonNullable<StoryView["run1"]>;
type Wayside = NonNullable<StoryView["wayside"]>;
interface Shade {
  id: number;
  x: number;
  y: number;
  /** Its place along the road (board y from the brazier) and its side (-1 west, 1 east): where it stands at the dark's edge. */
  row: number;
  side: -1 | 1;
  next: number;
  on: boolean;
  grip: number;
}

/** What a bot hook sees each tick, and may answer with a command and the shard key (the gameplay thread's bots). */
export interface WaysideBotView {
  run: 5 | 6;
  tick: number;
  left: number;
  banks: number;
  of: number;
  shard: boolean;
  warmth: number;
  half: number;
  rook: Pt;
  fire: Pt;
  wisps: { id: number; x: number; y: number; asleep: boolean; dim: boolean; held: boolean; carried: boolean }[];
  shades: { x: number; y: number; on: boolean }[];
  /** Run 6: the offspring once it is in (board tiles, what it is after), and the boy. */
  it?: { x: number; y: number; after: string | null };
  fen: Pt;
  game: Game;
}
export type WaysideBot = (v: WaysideBotView) => (Command & { shard?: boolean }) | null;

/**
 * The stand-in for the gameplay thread's bots (room.auto): it goes for the nearest light it can see and pushes it home
 * from behind, toward the fire, running between; it leaves the shard open. Not a tuned player.
 */
export const standIn: WaysideBot = (v) => {
  const g = v.game, me = g.players.find((p) => p.id === ROOK_ID)!, c = v.fire;
  // Run 6: it comes for the open shard, so cover when it is near and run from it; open again once it is well off.
  if (v.it) {
    const d = Math.hypot(v.it.x - me.pos.x, v.it.y - me.pos.y);
    if (v.shard && d < 7) return { shard: true };
    if (!v.shard && d < 10) {
      const ax = me.pos.x - v.it.x, ay = me.pos.y - v.it.y, al = Math.hypot(ax, ay) || 1, b = g.board;
      const to = { x: Math.max(0, Math.min(b.width - 1, Math.round(me.pos.x + (ax / al) * 4))), y: Math.max(0, Math.min(b.height - 1, Math.round(me.pos.y + (ay / al) * 4))) };
      return { action: { kind: "walk", to }, toggleRun: !me.run };
    }
  }
  if (!v.shard) return { shard: true };
  const w = v.wisps.filter((q) => !q.asleep && !q.carried).sort((a, b) => Math.hypot(a.x - me.pos.x, a.y - me.pos.y) - Math.hypot(b.x - me.pos.x, b.y - me.pos.y))[0];
  if (!w) return { action: { kind: "walk", to: { x: c.x - 2, y: c.y } } };
  // A push home can wedge a light in a corner of the wall stubs: then it goes to the rim and pulls it in.
  const st = stuck.get(g) ?? new Map<number, { x: number; y: number; n: number }>();
  stuck.set(g, st);
  const was = st.get(w.id), held = me.action.kind === "staff" && me.action.wisp === w.id;
  const n = was && was.x === w.x && was.y === w.y && held ? was.n + 1 : held ? 0 : (was?.n ?? 0) >= 3 ? was!.n : 0;
  st.set(w.id, { x: w.x, y: w.y, n });
  if (n >= 3) {
    const rim = [...[-2, -1, 0, 1, 2].flatMap((k) => [[k, -2], [k, 2], [-2, k], [2, k]] as [number, number][])].map(([x, y]) => ({ x: c.x + x, y: c.y + y })).filter((q) => g.board.passable(q as Pt, Mover.Walker)).sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y))[0];
    if (rim && (me.pos.x !== rim.x || me.pos.y !== rim.y)) return { action: { kind: "walk", to: rim }, toggleRun: !me.run };
    if (held && g.wisps[w.id]!.target) return null;
    return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" };
  }
  if (held && g.wisps[w.id]!.target) return null;
  const ox = w.x - c.x, oy = w.y - c.y, od = Math.hypot(ox, oy) || 1;
  const ax = w.x - me.pos.x, ay = w.y - me.pos.y, ad = Math.hypot(ax, ay) || 1;
  const behind = (ax * -ox + ay * -oy) / (ad * od);
  if (ad <= 7 && behind > Math.cos((30 * Math.PI) / 180) && g.board.canSee(me.pos, g.wisps[w.id]!.pos)) return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "push" };
  const b = g.board, to = { x: Math.max(0, Math.min(b.width - 1, Math.round(w.x + (ox / od) * 2))), y: Math.max(0, Math.min(b.height - 1, Math.round(w.y + (oy / od) * 2))) };
  return { action: { kind: "walk", to }, toggleRun: !me.run };
};
const stuck = new WeakMap<Game, Map<number, { x: number; y: number; n: number }>>();

type Dials = typeof RUN5 | typeof RUN6;
type Why = "glass" | "warmth" | "rook" | "fen";
interface It {
  x: number;
  y: number;
  face: number;
  /** What it is after now (a wisp's id, "rook", "fen" or "brazier"), and the tick it finishes eating. */
  after: string | null;
  eat: number;
  eaten: number;
}

export class WaysideRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  private shades: Shade[] = [];
  private warmth = 3;
  private shard = true;
  private field: Pt[] = [];
  private asleep = new Set<number>();
  private rest = new Map<number, number>();
  private flown = new Set<number>();
  private marked = -1;
  private warned = -1;
  private brushed: { tick: number; x: number; y: number } | null = null;
  private flick: { tick: number; x: number; y: number } | null = null;
  private closing = -1;
  private why: Why | null = null;
  private tries = 0;
  private end: { at: number; done?: true } | null = null;
  /** Run 6: the offspring (once in), the exit it comes by, the tick the brazier was last fed, Fen's carried light, and her save (tick). */
  private it: It | null = null;
  private exit: "A" | "B" = "A";
  private fed = -99;
  private carry: number | null = null;
  private fenNext = 0;
  private saved = -1;

  chain = false;
  /** The stand-in bot plays Rook (the screenshot scripts, ?p2=auto:1). */
  auto = false;
  /** The gameplay thread's bots: called each tick in place of `auto`; its answer is Rook's command (and `shard: true` turns the key). */
  bot: WaysideBot | null = null;
  /** Called at the start of every round (the bot's start hook). */
  onRound: ((r: WaysideRoom) => void) | null = null;
  /** The debug menu: stand still, and see sleeping wisps and the nightshades through the dark. */
  dbg = { paused: false, see: false };

  constructor(
    readonly run: 5 | 6,
    private clock: Clock = realClock,
    private seed: () => number = () => Math.floor(Math.random() * 2 ** 31),
  ) {}

  /** This run's dials (RUN5 or RUN6), read live so the debug menu and ?p2= reach them. */
  get R(): Dials {
    return this.run === 6 ? RUN6 : RUN5;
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
        this.tries = 0;
        this.s = this.seed() || 1;
        this.round();
        this.endClock();
        this.stop = this.clock.every(TICK_MS, () => this.onTick());
        return;
      case "fight":
        if (msg.shard && this.playing()) this.turnKey();
        return;
      case "act": {
        if (!this.playing()) return;
        if (msg.toggleRun || msg.toggleMode) this.game.command(ROOK_ID, { toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode });
        const action = cleanAction(msg.action, this.game);
        if (!action) return;
        if (action.kind === "staff" && !this.canTouch(action.wisp)) return;
        this.game.command(ROOK_ID, { action });
        return;
      }
    }
  }

  private playing() {
    return !this.end && this.closing < 0 && this.saved < 0;
  }

  /** Open or cover the shard. Covered, any pull lets go. */
  turnKey() {
    this.shard = !this.shard;
    const me = this.rook();
    if (!this.shard && me.action.kind === "staff") me.action = { kind: "idle" };
  }

  /** Only with the shard open, and never a sleeping light or the one the boy carries. */
  private canTouch(wisp: number) {
    return this.shard && !this.asleep.has(wisp) && !this.game.away.has(wisp) && wisp !== this.carry;
  }

  /** A round from the start: the brazier dead, the glass full, his warmth whole, the shard open. */
  round() {
    const R = this.R, shrine = shrineById(R.shrine);
    this.field = [];
    this.reband(shrine.board, 0);
    const sh = { ...shrine, spawnField: this.field, farField: [], farShare: 0 };
    this.game = new Game(
      sh,
      [
        { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
        { id: SOLENNE_ID, guild: 0 as Guild, name: "Solenne" },
        { id: FEN_ID, guild: 0 as Guild, name: "Fen" },
      ],
      this.seed() + this.tries,
      [R.wisps, 0],
      1e9,
    );
    const g = this.game;
    g.respawnPause = R.respawnPause;
    g.pullReach = R.shard.reach;
    g.pushHome = R.pushHome;
    g.homeBend = R.homeBend;
    g.waterLawHere = this.run === 6;
    g.blockTell = true;
    g.reachRule = (p, w) => p.id === ROOK_ID && this.canTouch(w.id) && Math.max(Math.abs(p.pos.x - w.pos.x), Math.abs(p.pos.y - w.pos.y)) <= this.R.shard.reach;
    const c = g.board.center;
    const put = (id: number, [x, y]: readonly [number, number]) => {
      const p = g.players.find((q) => q.id === id)!;
      p.pos = p.prev = pt(c.x + Math.round(x), c.y + Math.round(y));
      p.run = false;
    };
    put(ROOK_ID, R.rook);
    put(SOLENNE_ID, R.solenne);
    put(FEN_ID, this.run === 6 ? RUN6.fen0 : RUN5.fen);
    this.reband();
    const taken = new Set<string>();
    for (const w of g.wisps) {
      const free = this.field.filter((q) => !taken.has(`${q.x},${q.y}`));
      const q = free[Math.floor(this.rand() * free.length)];
      if (q) (w.pos = w.prev = { ...q } as never), taken.add(`${q.x},${q.y}`);
    }
    this.warmth = R.warmth;
    this.shard = R.shard.open > 0;
    this.asleep.clear();
    this.rest.clear();
    this.flown.clear();
    this.marked = -1;
    this.warned = -1;
    this.brushed = null;
    this.flick = null;
    this.closing = -1;
    this.why = null;
    this.end = null;
    this.it = null;
    this.exit = this.rand() < 0.5 ? "A" : "B";
    this.fed = -99;
    this.carry = null;
    this.fenNext = 0;
    this.saved = -1;
    this.shades = [];
    for (let i = 0; i < R.shades.count; i++) {
      if (this.run === 5) {
        const side: -1 | 1 = i % 2 ? 1 : -1, row = -13 + Math.round((26 * Math.floor(i / 2)) / Math.max(1, Math.ceil(R.shades.count / 2) - 1)) + Math.round((this.rand() - 0.5) * 4);
        const at = this.edgeAt(row, side);
        this.shades.push({ id: i, x: at.x, y: at.y, row, side, next: g.tick + 1 + Math.floor(this.rand() * 3), on: false, grip: 0 });
      } else {
        const at = this.zoneSpot(i % RUN6_PLACE.zones.length);
        this.shades.push({ id: i, x: at.x, y: at.y, row: i % RUN6_PLACE.zones.length, side: 1, next: g.tick + 1 + Math.floor(this.rand() * 3), on: false, grip: 0 });
      }
    }
    this.onRound?.(this);
  }

  onTick() {
    const g = this.game, R = this.R;
    if (this.end?.done || this.dbg.paused) return;
    // The fire has gone: a moment black, then the round again.
    if (this.closing >= 0) {
      if ((g.tick - this.closing) * TICK_MS >= R.closeSec * 1000) {
        this.tries++;
        this.round();
      } else g.tick++;
      return this.broadcast();
    }
    if (this.end) {
      g.step();
      if ((g.tick - this.end.at) * TICK_MS >= R.endSec * 1000) (this.end.done = true), this.endClock();
      return this.broadcast();
    }
    // Her save: she has stepped in for the boy; a moment, and the fire goes.
    if (this.saved >= 0) {
      g.tick++;
      if (g.tick - this.saved >= RUN6.saveTicks) this.lose("fen");
      return this.broadcast();
    }
    this.drive();
    const banksBefore = g.scores[0]!;
    g.step();
    const br = g.brushes.at(-1);
    if (br) this.brushed = { tick: br.tick, x: br.x, y: br.y };
    const banks = g.scores[0]!;
    if (banks > banksBefore) (this.warmth = Math.min(R.warmth, this.warmth + (banks - banksBefore))), (this.fed = g.tick);
    if (banks >= R.banks) return this.full();
    if (this.carry !== null && g.away.has(this.carry)) this.carry = null;
    this.reband();
    this.sleep();
    if (this.run === 6) (this.fen(), this.offspring());
    this.hunt();
    const left = R.glass - g.tick;
    if (left === R.warn) this.warned = g.tick;
    if (this.closing >= 0 || this.saved >= 0) return this.broadcast();
    if (left <= 0) this.lose("glass");
    else if (this.warmth <= 0) this.lose("warmth");
    this.broadcast();
  }

  /** Rook's bot, when one plays him: the gameplay thread's hook, or the stand-in. */
  private drive() {
    const g = this.game, play = this.bot ?? (this.auto ? standIn : null);
    if (!play) return;
    const cmd = play(this.botView());
    if (cmd?.shard) this.turnKey();
    if (cmd && (cmd.action || cmd.toggleRun || cmd.toggleMode)) {
      if (cmd.action?.kind === "staff" && !this.canTouch(cmd.action.wisp)) return;
      g.command(ROOK_ID, cmd);
    }
  }

  botView(): WaysideBotView {
    const g = this.game, c = g.board.center, it = this.it;
    return {
      run: this.run,
      tick: g.tick,
      left: this.R.glass - g.tick,
      banks: g.scores[0]!,
      of: this.R.banks,
      shard: this.shard,
      warmth: this.warmth,
      half: this.run === 5 ? duskHalf(g.tick) : -1,
      rook: { ...this.rook().pos } as Pt,
      fire: { ...c } as Pt,
      wisps: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, asleep: this.asleep.has(w.id), dim: (this.rest.get(w.id) ?? 0) > 0, held: w.holder !== null, carried: w.id === this.carry })),
      shades: this.shades.map((s) => ({ x: s.x, y: s.y, on: s.on })),
      ...(it ? { it: { x: it.x, y: it.y, after: it.after } } : {}),
      fen: { ...this.player(FEN_ID).pos } as Pt,
      game: g,
    };
  }

  // ------------------------------------------------------------------ the light

  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }

  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  private rook() {
    return this.player(ROOK_ID);
  }

  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }

  /** Board tiles to the brazier's frame. */
  private rel(p: { x: number; y: number }) {
    const c = this.game.board.center;
    return { x: p.x - c.x, y: p.y - c.y };
  }

  /** Lit without any light of his: run 5, the day's last (the road and the paving round the brazier); run 6, anywhere outside the culvert's dark corners. */
  private dayLit(p: { x: number; y: number }, slack = 0) {
    const r = this.rel(p);
    if (this.run === 6) return !inZone(r.x, r.y);
    return duskDist(r.x, r.y) < duskHalf(this.game.tick) + slack;
  }

  /** In the light: the day's, his open pool, the fire's circle, or near a loose light that is awake. */
  private inLight(p: { x: number; y: number }, slack = 0) {
    const g = this.game, me = this.rook().pos, r = this.rel(p), R = this.R;
    if (this.dayLit(p, slack)) return true;
    if (this.shard && Math.hypot(p.x - me.x, p.y - me.y) <= R.shard.pool + slack) return true;
    const F = run5Fire(g.scores[0]!, R);
    if (F > 0 && Math.hypot(r.x, r.y) <= F + 0.5 + slack) return true;
    return this.live().some((w) => !this.asleep.has(w.id) && Math.hypot(w.pos.x - p.x, w.pos.y - p.y) <= R.glow + slack);
  }

  /**
   * Where lights appear. Run 5: on lit ground, `margin` tiles in from the dark's edge, at the maps thread's spots while
   * any are far enough in, else on any such ground. Run 6: the maps thread's spots.
   */
  private reband(b: Board = this.game.board, tick = this.game.tick) {
    const c = b.center, R = this.R;
    if (this.run === 6) {
      const f = RUN6_PLACE.spots.map(([x, y]) => pt(c.x + x, c.y + y)).filter((q) => b.passable(q, Mover.Walker));
      this.field.length = 0;
      this.field.push(...f);
      return;
    }
    const half = duskHalf(tick), M = RUN5.margin;
    const ok = (x: number, y: number) => {
      const r = { x: x - c.x, y: y - c.y };
      return b.passable(pt(x, y), Mover.Walker) && Math.hypot(r.x, r.y) >= R.least && duskDist(r.x, r.y) < half - M;
    };
    let f = RUN5_SPOTS.map(([x, y]) => pt(c.x + x, c.y + y)).filter((q) => ok(q.x, q.y));
    if (f.length < R.wisps + 2) {
      const more: Pt[] = [];
      for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (ok(x, y)) more.push(pt(x, y));
      f = f.concat(more);
    }
    this.field.length = 0;
    this.field.push(...f);
  }

  /** A light resting in the dark dims, then sleeps; one he has just pulled rests a little longer first. His open pool wakes one. */
  private sleep() {
    const g = this.game, me = this.rook().pos, R = this.R, S = R.sleep;
    for (const w of this.live()) {
      if (w.id === this.carry) continue;
      const moving = w.holder !== null || w.target !== null || w.pos.x !== w.prev.x || w.pos.y !== w.prev.y;
      const inPool = this.shard && Math.hypot(w.pos.x - me.x, w.pos.y - me.y) <= R.shard.pool;
      if (this.asleep.has(w.id)) {
        if (inPool) (this.asleep.delete(w.id), this.rest.delete(w.id));
        continue;
      }
      if (moving) {
        this.rest.delete(w.id);
        if (w.holder !== null) this.flown.add(w.id);
        continue;
      }
      if (this.dayLit(w.pos) || inPool) {
        this.rest.delete(w.id);
        this.flown.delete(w.id);
        continue;
      }
      const n = (this.rest.get(w.id) ?? 0) + 1;
      this.rest.set(w.id, n);
      if (n >= (this.flown.has(w.id) ? S.flight : S.dim)) (this.asleep.add(w.id), this.flown.delete(w.id));
    }
    for (const id of [...this.asleep]) if (g.away.has(id)) this.asleep.delete(id);
  }

  // ------------------------------------------------------------------ run 6: the boy and the offspring

  /** One step along the ground's way from `from` to `to` (Walker tiles; water and walls are in the way). */
  private stepOn(from: Pt, to: Pt): Pt | null {
    const b = this.game.board, W = b.width;
    if (from.x === to.x && from.y === to.y) return null;
    const d = new Int32Array(W * b.height).fill(-1), q: Pt[] = [to];
    d[to.y * W + to.x] = 0;
    for (let i = 0; i < q.length; i++) {
      const p = q[i]!;
      for (const dir of DIRS) {
        const n = pt(p.x + dir.x, p.y + dir.y);
        if (!b.inside(n) || d[n.y * W + n.x] !== -1 || !b.canStep(n, -dir.x, -dir.y, Mover.Walker)) continue;
        d[n.y * W + n.x] = d[p.y * W + p.x]! + 1;
        if (n.x === from.x && n.y === from.y) return p;
        q.push(n);
      }
    }
    return null;
  }

  /** The nearest open tile to a point (for a target that sits on the brazier or off the walkable ground). */
  private ground(p: { x: number; y: number }): Pt {
    const b = this.game.board, base = pt(Math.round(p.x), Math.round(p.y));
    for (let r = 0; r < 6; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const q = pt(base.x + dx, base.y + dy);
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && b.inside(q) && b.passable(q, Mover.Walker)) return q;
        }
    return base;
  }

  /** Fen, by himself: to his patch in the reeds, the nearest lit loose light within reach of him there, and carry it to the fire's west rim, slowly. */
  private fen() {
    const g = this.game, F = RUN6.fen, P = RUN6_PLACE, c = g.board.center, me = this.player(FEN_ID);
    if (g.tick < this.fenNext) return;
    this.fenNext = g.tick + Math.max(1, Math.round(1 / F.speed));
    const at = (x: number, y: number) => pt(c.x + x, c.y + y);
    let to: Pt;
    if (this.carry !== null) {
      const end = P.fenRoute[P.fenRoute.length - 1]!;
      to = at(end[0], end[1]);
    } else {
      const free = this.live().filter((w) => !this.asleep.has(w.id) && w.holder === null && w.target === null && !(this.it?.after === String(w.id)) && Math.hypot(w.pos.x - me.pos.x, w.pos.y - me.pos.y) <= F.near);
      const w = free.sort((a, b) => Math.hypot(a.pos.x - me.pos.x, a.pos.y - me.pos.y) - Math.hypot(b.pos.x - me.pos.x, b.pos.y - me.pos.y))[0];
      if (w && Math.max(Math.abs(w.pos.x - me.pos.x), Math.abs(w.pos.y - me.pos.y)) <= 1) {
        this.carry = w.id;
        this.rest.delete(w.id);
        to = me.pos;
      } else if (w) to = w.pos;
      else {
        const [x0, y0, x1, y1] = P.fenPatch;
        to = at(Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2));
      }
    }
    const next = this.stepOn(me.pos, to);
    if (next) (me.prev = me.pos), (me.pos = next);
    if (this.carry !== null) {
      const w = g.wisps[this.carry]!;
      w.pos = w.prev = { ...me.pos } as Pt;
      w.target = null;
    }
  }

  /** What it can go for: him while the shard is open; else the nearest loose lit light (the boy's too), or the brazier while it flares from a bank. */
  private choose(): { key: string; at: { x: number; y: number } } | null {
    const g = this.game, it = this.it!, me = this.rook().pos, c = g.board.center, O = RUN6.offspring;
    if (this.shard) return { key: "rook", at: me };
    const food: { key: string; at: { x: number; y: number } }[] = [];
    for (const w of this.live()) if (!this.asleep.has(w.id)) food.push({ key: w.id === this.carry ? "fen" : String(w.id), at: w.pos });
    if (g.scores[0]! > 0 && g.tick - this.fed < O.flare) food.push({ key: "brazier", at: c });
    if (!food.length) return null;
    const gap = (f: (typeof food)[number]) => Math.hypot(f.at.x - it.x, f.at.y - it.y) - (f.key === "brazier" ? O.reachBrazier : 0);
    return food.sort((a, b) => gap(a) - gap(b))[0]!;
  }

  private offspring() {
    const g = this.game, O = RUN6.offspring, c = g.board.center;
    const ex = RUN6_PLACE.exits[this.exit];
    if (!this.it) {
      if (g.tick >= O.at) this.it = { x: c.x + ex[0], y: c.y + ex[1], face: 0, after: null, eat: -1, eaten: 0 };
      return;
    }
    const it = this.it;
    // Eating: it stays where it is until it has finished.
    if (it.eat >= 0) {
      if (g.tick < it.eat) return;
      it.eat = -1;
      if (it.after === "brazier") g.scores[0] = Math.max(0, g.scores[0]! - 1);
      else if (it.after !== null && it.after !== "rook" && it.after !== "fen") {
        const id = Number(it.after), w = g.wisps[id];
        if (w && !g.away.has(id)) {
          g.away.set(id, g.tick + RUN6.respawnPause);
          w.holder = null;
          const me = this.rook();
          if (me.action.kind === "staff" && me.action.wisp === id) me.action = { kind: "idle" };
        }
      }
      it.eaten++;
      it.after = null;
    }
    const goal = this.choose();
    it.after = goal?.key ?? null;
    if (!goal) return;
    const reach = (goal.key === "brazier" ? O.reachBrazier : O.reach) + O.size / 2;
    const d = Math.hypot(goal.at.x - it.x, goal.at.y - it.y);
    if (d <= reach) {
      if (goal.key === "rook") return this.lose("rook");
      if (goal.key === "fen") return this.save();
      it.eat = g.tick + (goal.key === "brazier" ? O.eatBanked : O.eatLoose);
      return;
    }
    // On toward it along the ground (round the water, over the arch), faster the more it has eaten.
    let left = O.slow + ((O.speed - O.slow) * Math.min(it.eaten, O.full)) / O.full;
    const target = this.ground(goal.at);
    for (let k = 0; k < 4 && left > 0.01; k++) {
      const here = pt(Math.round(it.x), Math.round(it.y)), next = this.stepOn(here, target) ?? target;
      const dx = next.x - it.x, dy = next.y - it.y, dd = Math.hypot(dx, dy);
      if (dd < 0.01) break;
      const m = Math.min(left, dd);
      it.x += (dx / dd) * m;
      it.y += (dy / dd) * m;
      it.face = Math.atan2(dy, dx);
      left -= m;
      if (Math.hypot(goal.at.x - it.x, goal.at.y - it.y) <= reach) break;
    }
  }

  /** It reached the boy: Solenne steps in for him (never for Rook). The boy is kept; the fire goes. */
  private save() {
    const g = this.game, fen = this.player(FEN_ID), sol = this.player(SOLENNE_ID), it = this.it!;
    this.saved = g.tick;
    const ax = fen.pos.x - it.x, ay = fen.pos.y - it.y, ad = Math.hypot(ax, ay) || 1;
    sol.prev = sol.pos;
    sol.pos = this.ground({ x: fen.pos.x - ax / ad, y: fen.pos.y - ay / ad });
    this.flick = { tick: g.tick, x: (sol.pos.x + it.x) / 2, y: (sol.pos.y + it.y) / 2 };
    it.x -= (ax / ad) * 3;
    it.y -= (ay / ad) * 3;
    it.after = null;
    if (this.carry !== null) (g.away.set(this.carry, g.tick + RUN6.respawnPause), (this.carry = null));
    this.rook().action = { kind: "idle" };
  }

  // ------------------------------------------------------------------ the nightshades

  /** Run 5: where a nightshade stands for this row and side, just past the dark's edge, walking out from the road's line (board tiles). */
  private edgeAt(row: number, side: -1 | 1): { x: number; y: number } {
    const g = this.game, c = g.board.center, half = duskHalf(g.tick), R = RUN5.road;
    const cl = R.at + R.amp * Math.sin(((row + 16) / 32) * Math.PI * R.turns);
    let x = cl;
    for (let k = 0; k < 60 && duskDist(x, row) < half + RUN5.shades.edge; k++) x += side * 0.5;
    return { x: c.x + x, y: c.y + row };
  }

  /** Run 6: a spot in one of the culvert's dark zones (board tiles). */
  private zoneSpot(z: number): { x: number; y: number } {
    const c = this.game.board.center, [x0, y0, x1, y1] = RUN6_PLACE.zones[z]!;
    return { x: c.x + x0 + this.rand() * (x1 - x0), y: c.y + y0 + this.rand() * (y1 - y0) };
  }

  /** Where each stands when it isn't coming for him. */
  private home(s: Shade) {
    if (this.run === 5) return this.edgeAt(s.row, s.side);
    const c = this.game.board.center, [x0, y0, x1, y1] = RUN6_PLACE.zones[s.row]!;
    return { x: c.x + Math.max(x0, Math.min(x1, s.x - c.x)), y: c.y + Math.max(y0, Math.min(y1, s.y - c.y)) };
  }

  private onBoard(p: { x: number; y: number }) {
    const b = this.game.board;
    return p.x >= -0.5 && p.y >= -0.5 && p.x <= b.width - 0.5 && p.y <= b.height - 0.5;
  }

  private hunt() {
    const g = this.game, S = this.R.shades, me = this.rook(), dark = !this.inLight(me.pos);
    for (const s of this.shades) {
      const dx = me.pos.x - s.x, dy = me.pos.y - s.y, d = Math.hypot(dx, dy);
      // Beside him in the dark: it has hold, a mark now and one more each `again` ticks.
      if (dark && d <= S.hold1) {
        if (!s.on) (s.on = true), (s.grip = S.again), this.mark();
        else if (--s.grip <= 0) (s.grip = S.again), this.mark();
        continue;
      }
      if (d > S.free) s.on = false;
      // Light reaching it: it steps back to where it stands.
      if (this.inLight(s)) {
        const at = this.run === 5 ? this.home(s) : this.zoneSpot(s.row);
        if (!this.inLight(at)) Object.assign(s, at);
        continue;
      }
      if (g.tick < s.next) continue;
      s.next = g.tick + S.hold[0] + Math.floor(this.rand() * (S.hold[1] - S.hold[0] + 1));
      // In the dark he is theirs to come for (run 1's held pose and jump); else each keeps to its place at the dark's edge.
      const goal = dark && d < 12 ? { x: me.pos.x, y: me.pos.y } : this.home(s);
      const gx = goal.x - s.x, gy = goal.y - s.y, gd = Math.hypot(gx, gy);
      if (gd < 0.2) continue;
      const want = S.jump[0] + Math.floor(this.rand() * (S.jump[1] - S.jump[0] + 1));
      const step = Math.min(want, dark && d < 12 ? Math.max(0, d - 0.9) : gd);
      const a0 = Math.atan2(gy, gx);
      for (const da of [0, 0.5, -0.5, 1.0, -1.0]) {
        let k = step;
        for (; k > 0.2; k -= 0.5) {
          const nx = s.x + Math.cos(a0 + da) * k, ny = s.y + Math.sin(a0 + da) * k;
          if (!this.inLight({ x: nx, y: ny })) {
            s.x = nx;
            s.y = ny;
            break;
          }
        }
        if (k > 0.2) break;
      }
    }
  }

  private mark() {
    this.warmth = Math.max(0, this.warmth - 1);
    this.marked = this.game.tick;
  }

  // ------------------------------------------------------------------ the end

  /** The fire stays dead (or goes): a moment black, the round again. */
  private lose(why: Why) {
    this.closing = this.game.tick;
    this.why = why;
    this.rook().action = { kind: "idle" };
  }

  /** Twelve: the fire is lit, and it is quiet a moment before the camp. */
  private full() {
    const g = this.game;
    this.end = { at: g.tick };
    this.it = null;
    this.rook().action = { kind: "idle" };
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    this.carry = null;
    this.broadcast();
  }

  /** The debug menu's actions. "come" (run 6) brings the offspring in now. */
  debug(cmd: "restart" | "win" | "lose" | "come") {
    if (cmd === "restart") (this.tries++, this.round());
    else if (cmd === "win") {
      this.game.scores[0] = this.R.banks;
      this.full();
    } else if (cmd === "lose" && this.playing()) this.lose("glass");
    else if (cmd === "come" && this.run === 6 && !this.it && this.playing()) {
      const c = this.game.board.center, ex = RUN6_PLACE.exits[this.exit];
      this.it = { x: c.x + ex[0], y: c.y + ex[1], face: 0, after: null, eat: -1, eaten: 0 };
    }
    this.broadcast();
  }

  // ------------------------------------------------------------------ wire

  private flush() {
    if (!this.lines.length) return;
    const lines = this.lines;
    this.lines = [];
    this.send?.({ t: "say", lines });
  }

  private snap(): GameSnapshot {
    const s = this.game.snapshot(), see = this.dbg.see, S = this.R.sleep;
    for (const w of s.wisps) {
      if (this.asleep.has(w.id) && !see) w.away = true;
      const n = this.rest.get(w.id);
      if (n && !this.asleep.has(w.id)) w.dim = Math.min(0.85, n / (this.flown.has(w.id) ? S.flight : S.dim));
    }
    return s;
  }

  private broadcast() {
    this.flush();
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.snap(), tickMs: TICK_MS });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  run1View(): Run1 {
    const g = this.game, me = this.rook().pos, banks = g.scores[0]!, R = this.R;
    const shown = this.shades.filter((s) => this.onBoard(s));
    const near = Math.min(99, ...shown.map((s) => Math.hypot(s.x - me.x, s.y - me.y)));
    const e = this.end;
    return {
      banks,
      of: R.banks,
      lit: e ? R.fire.full : run5Fire(banks, R),
      warmth: this.warmth,
      of3: R.warmth,
      dark: !this.inLight(me),
      shades: e ? [] : shown.map((s) => ({ id: s.id, x: s.x, y: s.y, on: s.on })),
      near,
      ...(this.flick ? { snuffed: this.flick } : {}),
      ...(this.brushed ? { brushed: this.brushed } : {}),
      ...(this.marked >= 0 ? { marked: this.marked } : {}),
      ...(this.closing >= 0 ? { closing: this.closing } : {}),
      tries: this.tries,
      ...(e ? { end: { at: e.at, ...(e.done ? { done: true as const } : {}) } } : {}),
    };
  }

  waysideView(): Wayside {
    const g = this.game, me = this.rook().pos, c = g.board.center, R = this.R, O = RUN6.offspring;
    // Fen turns to the nearest light he can see (in run 6, the way he walks); Solenne keeps her watch (run 5, east over the broken wall; run 6, on the boy).
    const fen = this.player(FEN_ID).pos, sol = this.player(SOLENNE_ID).pos;
    const lit = this.live().filter((w) => !this.asleep.has(w.id) && w.id !== this.carry);
    const nearest = lit.sort((a, b) => Math.hypot(a.pos.x - fen.x, a.pos.y - fen.y) - Math.hypot(b.pos.x - fen.x, b.pos.y - fen.y))[0];
    const it = this.it, ex = RUN6_PLACE.exits[this.exit];
    return {
      run: this.run,
      left: Math.max(0, R.glass - g.tick),
      of: R.glass,
      half: this.run === 6 ? -1 : this.end ? RUN5.dusk.end : duskHalf(g.tick),
      road: { ...RUN5.road },
      rim: RUN5.dusk.rim,
      ...(this.run === 6 ? { zones: RUN6_PLACE.zones.map((z) => [...z] as [number, number, number, number]) } : {}),
      shard: { shown: this.shard, glow: this.shard ? 1 : 0, of: 1 },
      pool: R.shard.pool,
      reach: R.shard.reach,
      fire: this.end ? R.fire.full : run5Fire(g.scores[0]!, R),
      glow: R.glow,
      asleep: [...this.asleep],
      looks: [
        ...(this.run === 5 && nearest ? [{ id: FEN_ID, x: nearest.pos.x, y: nearest.pos.y }] : []),
        this.run === 5 ? { id: SOLENNE_ID, x: sol.x + 6, y: sol.y } : it && this.saved >= 0 ? { id: SOLENNE_ID, x: it.x, y: it.y } : { id: SOLENNE_ID, x: fen.x, y: fen.y },
        ...(this.end ? [{ id: FEN_ID, x: c.x, y: c.y }] : []),
      ],
      ...(this.warned >= 0 ? { warned: this.warned } : {}),
      bell: R.bell,
      ...(this.why ? { why: this.why } : {}),
      ...(this.dbg.see ? { see: true as const } : {}),
      me: { x: me.x, y: me.y },
      ...(this.run === 6 && g.tick >= O.at - O.heard ? { heard: { tick: O.at - O.heard, x: c.x + ex[0], y: c.y + ex[1] } } : {}),
      ...(it ? { it: { x: it.x, y: it.y, face: it.face, size: O.size, after: it.after, ...(it.eat >= 0 ? { eating: true as const } : {}) } } : {}),
      ...(this.carry !== null ? { carry: this.carry } : {}),
      ...(this.saved >= 0 ? { saved: this.saved } : {}),
    };
  }

  storyView(): StoryView {
    const R = this.R;
    return { run: R.title, movement: 0, title: R.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1: this.run1View(), wayside: this.waysideView() };
  }

  view(): RoomView {
    return {
      code: "STORY",
      phase: "playing",
      host: ROOK_ID,
      shrine: this.R.shrine,
      teams: 2,
      players: [
        { id: ROOK_ID, name: "Rook", guild: 0 as Guild, flame: "amber" as const, connected: true, bot: false },
        { id: SOLENNE_ID, name: "Solenne", guild: 0 as Guild, flame: "amber" as const, connected: true, bot: true },
        { id: FEN_ID, name: "Fen", guild: 0 as Guild, flame: "amber" as const, connected: true, bot: true },
      ],
      countdown: 0,
      lastScores: null,
      roundTicks: this.R.glass,
      story: this.storyView(),
    };
  }

  /** For tests and bots. */
  get state() {
    return { game: this.game, warmth: this.warmth, shades: this.shades, tries: this.tries, end: this.end, closing: this.closing, why: this.why, shard: this.shard, asleep: this.asleep, half: this.run === 5 ? duskHalf(this.game.tick) : -1, fire: run5Fire(this.game.scores[0]!, this.R), it: this.it, exit: this.exit, carry: this.carry, saved: this.saved, fen: this.player(FEN_ID).pos };
  }
}

/** Run 5, the first wayside fire. */
export class Run5Room extends WaysideRoom {
  constructor(clock?: Clock, seed?: () => number) {
    super(5, clock, seed);
  }
}

/** Run 6, the second wayside fire. */
export class Run6Room extends WaysideRoom {
  constructor(clock?: Clock, seed?: () => number) {
    super(6, clock, seed);
  }
}
