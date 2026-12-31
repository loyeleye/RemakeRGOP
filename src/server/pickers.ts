// Arc 1 Part 3, the town: the pickers' quarter (engine/pickers.ts has the board and every dial). A rough on a plain board,
// stand-in looks, no lines.
//
// The pickers' rule [D, the brief's]: the three keep together and only step on lit ground. They follow him along any unbroken
// lit way and stop at its edge; they never step into the dark. Lit ground is the quarter, its last lamp's circle, and the circle
// of every woken light (held or lying), and his open lantern's small pool (the lantern rule, below).
//
// Pull the light out from under them and they freeze and call out: a ring fills over them for 6 s. Relight their ground in that
// time and nothing is lost; if not, they go back to the last find they loaded (or the lamp, if none), keeping their loads, and
// a light is lit there for them [D, 31 Dec]. Out of warmth, he is back on the lit ground where they stand, warm; the lights and
// the pickers stay where they are. A mistake costs one stretch; nothing restarts the whole field.
//
// The lantern (Ladi, 31 Dec: "Real light, and always seen"): open, it is light. It warms him, wakes a sleeping light and lights
// ground the pickers will step on; the staff no longer needs it. Nothing out here sees it at once, so the open road's meter
// fills while it is open (engine/seen.ts). Full, something is seen coming and the pickers stop where they are; then the open
// road's offspring come, as the road has them (server/herd.ts; the gameplay thread, 31 Dec): one, and one more for every 3 s
// the lantern stays open, up to five. One whose turn and gaze catch him with it open drinks its light (the road's hint); he is
// not sent back by it. Then the cold does it: out of warmth while they are out, he is back at the lamp with the lantern given
// back, the meter empty, and any light they ate asleep where it began.

import { Board, pt, type Pt } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { PICKERS, PICKER_FINDS, PICKER_LIGHTS, pickersOpen } from "../engine/pickers.js";
import { SeenMeter } from "../engine/seen.js";
import { ROADWALK } from "../engine/roadwalk.js";
import { Herd } from "./herd.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const P = PICKERS, W = P.w, H = P.h;
const ROOK_ID = 1, PICK0 = 2, FEN_ID = 5, MOTHER_ID = 6;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
type XY = { x: number; y: number };

export type PickersMode = "wait" | "follow" | "load" | "frozen" | "back";
interface Shade {
  id: number;
  x: number;
  y: number;
  next: number;
  on: boolean;
  grip: number;
  gone: number;
}

export interface PickersBotView {
  tick: number;
  rook: XY;
  lantern: boolean;
  warmth: number;
  pickers: XY[];
  mode: PickersMode;
  carrying: number;
  home: number;
  /** Finds still to load (their spot), and the light lit for them where they went back to, if any. */
  finds: { id: string; x: number; y: number }[];
  camp: XY | null;
  sleeping: { id: number; x: number; y: number }[];
  lights: { id: number; x: number; y: number; held: boolean }[];
  held: number | null;
  end: boolean;
  lost: boolean;
  /** The road's meter (0 to 1); `coming`, it is full and something is on its way; `herd`, the offspring out; `sapped`, his light drunk. */
  seen: number;
  coming: boolean;
  herd: XY[];
  sapped: boolean;
}
export type PickersAct = { to?: XY; pull?: number; lantern?: boolean; stop?: true } | null;

export interface PickersView {
  shard: { shown: boolean; /** The tick an offspring drank its light (server/herd.ts): shut, and greyed, until he is back. */ sapped?: number };
  warmth: number;
  hint?: number;
  lamp: { x: number; y: number; r: number };
  rack: { x: number; y: number; r: number };
  finds: { id: string; x: number; y: number; name: string; taken?: true }[];
  /** The light lit for them at the last find they loaded, once they have been sent back to it. */
  camp?: { x: number; y: number; r: number };
  pickers: { x: number; y: number }[];
  mode: PickersMode;
  /** While frozen: how much of the ring has filled (0 to 1). While loading: how far along. */
  ring?: number;
  load?: number;
  carrying: number;
  home: number;
  of: number;
  /** Times they froze, and times they went back (to the last find they loaded, or the lamp), this play. */
  froze: number;
  sentBack: number;
  lost?: true;
  end?: { at: number; pay: number; done?: true };
  /** The road's meter (0 to 1), and once it is full, that something is coming (`out`, it has walked in). */
  attention: number;
  coming?: { out: boolean };
}

export class PickersRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  private lantern = false;
  /** The road's meter, and what comes when it is full (Ladi's lantern rule). */
  readonly seen = new SeenMeter();
  private readonly field: XY[] = [];
  /** The full meter's offspring (server/herd.ts). */
  readonly herd = new Herd({
    me: () => this.rook().pos,
    open: () => this.lantern,
    food: () => this.live().filter((w) => !this.held(w.id)).map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y })),
    eat: (id) => this.eatLight(id),
    darkness: (p) => this.darkness(p),
    field: () => this.field,
    passable: (x, y) => x > P.quarter + 1 && x < W && y >= 0 && y < H && pickersOpen(x, y),
    rand: () => this.rand(),
  });
  /** Times one drank his lantern's light, this play. */
  sapped = 0;
  /** Lights the offspring ate (they come back asleep when he is back at the lamp). */
  private eatenLights = new Set<number>();
  private warmth = 1;
  private hintAt = -1;
  private sleeping = new Map<number, Pt>();
  /** Ticks each woken light has been out on its own (see strays). */
  private lone = new Map<number, number>();
  /** Lights that went back to sleep where they lay. */
  slept = 0;
  private shades: Shade[] = [];
  private nextShade = 0;
  private snuffed: { tick: number; x: number; y: number } | null = null;
  private marked = -1;
  private lit = new Uint8Array(W * H);
  private litTick = -1;
  pickers: XY[] = [];
  mode: PickersMode = "wait";
  private before: PickersMode = "follow";
  private freezeAt = -1;
  private loadLeft = 0;
  private loading: string | null = null;
  /** The last find they loaded, in order. */
  private loaded: string[] = [];
  /** The light lit for them where they were last sent back to. */
  camp: XY | null = null;
  private backAt = -1;
  carrying = 0;
  home = 0;
  private taken = new Set<string>();
  froze = 0;
  sentBack = 0;
  /** Where the pickers stood each time they froze (for the stand-in's report). */
  readonly freezes: XY[] = [];
  private lost: { at: number } | null = null;
  readonly losses: number[] = [];
  private end: { at: number; done?: true } | null = null;
  readonly times: Partial<Record<string, number>> = {};
  private t0 = 0;
  bot: ((v: PickersBotView, room: PickersRoom) => PickersAct) | null = null;
  readonly run = "pickers";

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
      if (msg.shard && this.herd.sapped < 0) this.lantern = !this.lantern;
      return;
    }
    if (msg.t !== "act") return;
    const g = this.game;
    if (msg.toggleMode) g.command(ROOK_ID, { toggleMode: true });
    const action = cleanAction(msg.action, g);
    if (!action) return;
    g.command(ROOK_ID, { action });
  }

  start() {
    this.s = this.seed() || 1;
    const shrine = shrineById(P.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    // The board's middle falls in the wreck field, and the engine holds still any light within two tiles of it (its bank).
    // There is no bank here, so the middle is moved into the houses, where no light can go.
    board.center = pt(5, 4);
    const roster = [
      { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
      ...[0, 1, 2].map((i) => ({ id: PICK0 + i, guild: 0 as Guild, name: "A picker" })),
      { id: FEN_ID, guild: 0 as Guild, name: "Fen" },
      { id: MOTHER_ID, guild: 0 as Guild, name: "Fen's mother" },
    ];
    this.game = new Game({ ...shrine, board }, roster, this.s, [PICKER_LIGHTS.length, 0], { roundTicks: 1e9 });
    const g = this.game;
    g.pullReach = P.pullReach;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    this.sleeping.clear();
    g.wisps.forEach((w, i) => {
      const [x, y] = PICKER_LIGHTS[i]!;
      w.pos = w.prev = pt(x, y);
      (w.target = null), (w.holder = null);
      g.away.set(w.id, 1e9);
      g.noBank.add(w.id);
      this.sleeping.set(w.id, w.pos);
    });
    this.field.length = 0;
    for (let y = 1; y < H - 1; y++) for (let x = P.lamp.at[0] + P.lamp.r + 2; x < W - 1; x++) if (pickersOpen(x, y)) this.field.push({ x, y });
    this.pickers = P.pickers.map(([x, y]) => ({ x, y }));
    this.mode = "wait";
    this.freezeAt = this.backAt = -1;
    this.loading = null;
    this.carrying = this.home = this.froze = this.sentBack = this.slept = 0;
    this.lone.clear();
    this.freezes.length = 0;
    this.taken.clear();
    this.loaded = [];
    this.camp = null;
    this.lantern = false;
    this.seen.reset();
    this.herd.reset();
    this.eatenLights.clear();
    this.warmth = 1;
    this.hintAt = -1;
    this.lost = null;
    this.losses.length = 0;
    this.end = null;
    this.litTick = -1;
    this.t0 = g.tick;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.shades = [];
    this.nextShade = 0;
    this.put(P.start);
    for (let i = 0; i < P.shades.count; i++) this.addShade(3 + i);
    this.figures();
    this.mark("start");
    this.broadcast();
  }

  private playing() {
    return !!this.game && !this.end && !this.lost;
  }

  onTick() {
    const g = this.game;
    if (!g || this.end?.done) return;
    if (this.end) {
      g.tick++;
      if (g.tick - this.end.at >= secs(P.endBeat)) this.end.done = true;
      return this.broadcast();
    }
    if (this.lost) {
      g.tick++;
      if (g.tick - this.lost.at >= secs(P.lost)) {
        this.lost = null;
        this.warmth = 1;
        // Out of warmth while the offspring are out (the gameplay thread, 31 Dec): back at the lamp, the lantern his again, the
        // meter empty, and the lights they ate asleep where they began. Otherwise back on the lit ground where the pickers stand.
        if (this.seen.fullAt >= 0) this.backToLamp();
        else this.put(this.byThem());
      }
      return this.broadcast();
    }
    this.drive();
    const before = { ...this.rook().pos };
    // The staff pulls and pushes without the lantern (Ladi's lantern rule, as on the open road).
    g.step();
    // He can't walk through an offspring's body (as on the road).
    if (this.herd.inBody(this.rook().pos)) (this.rook().pos = pt(before.x, before.y)), this.rook().action.kind === "walk" && (this.rook().action = { kind: "idle" });
    this.litTick = -1;
    this.wake();
    this.attend();
    if (this.lost) return this.broadcast();
    this.pickersStep();
    this.strays();
    this.hunt();
    this.chill();
    this.figures();
    if (!this.end && this.home >= PICKER_FINDS.length) {
      this.end = { at: g.tick };
      this.mark("end");
      this.rook().action = { kind: "idle" };
    }
    this.broadcast();
  }

  /**
   * Sent back [D, 31 Dec]: to the last find they loaded, with a light lit there for them, or to the lamp if they have loaded
   * none. They keep what they carry. He leads them on again from there.
   */
  private sendBack() {
    const last = PICKER_FINDS.find((f) => f.id === this.loaded[this.loaded.length - 1]);
    if (!last) {
      this.pickers = P.pickers.map(([x, y]) => ({ x, y }));
      this.mode = "wait";
    } else {
      this.camp = { x: last.at[0], y: last.at[1] };
      this.pickers = this.openNear(this.camp, this.pickers.length, P.people.relight - 1);
      this.mode = "follow";
    }
    this.litTick = -1;
  }
  /** `n` open tiles nearest `at`, within `r` of it, nearest first. */
  private openNear(at: XY, n: number, r: number): XY[] {
    const out: (XY & { d: number })[] = [];
    for (let y = Math.floor(at.y - r); y <= Math.ceil(at.y + r); y++)
      for (let x = Math.floor(at.x - r); x <= Math.ceil(at.x + r); x++) {
        const d = Math.hypot(x - at.x, y - at.y);
        if (d <= r && pickersOpen(x, y)) out.push({ x, y, d });
      }
    out.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    return out.slice(0, n).map(({ x, y }) => ({ x, y }));
  }
  /** Out of warmth, he comes to on the lit ground nearest where the pickers stand, off their tiles. */
  private byThem(): readonly [number, number] {
    const L = this.litGround(), c = this.pickers[0]!, taken = new Set(this.pickers.map((p) => Math.round(p.y) * W + Math.round(p.x)));
    taken.add(P.fen[1] * W + P.fen[0]).add(P.mother[1] * W + P.mother[0]);
    let best = -1, bd = Infinity;
    for (let i = 0; i < W * H; i++) {
      if (L[i] !== 1 || taken.has(i)) continue;
      const x = i % W, y = (i - x) / W, d = Math.hypot(x - c.x, y - c.y);
      if (d < bd - 1e-9) (bd = d), (best = i);
    }
    if (best < 0) return [P.lamp.at[0] + 1, P.lamp.at[1]];
    const x = best % W;
    return [x, (best - x) / W];
  }

  // ------------------------------------------------------------------ lit ground

  /** The pickers' lit ground, this tick: the quarter's floor, the lamp's circle, every woken light's circle (open tiles only). */
  litGround(): Uint8Array {
    const g = this.game;
    if (this.litTick === g.tick) return this.lit;
    const L = this.lit;
    L.fill(0);
    const disc = (cx: number, cy: number, r: number) => {
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++)
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) if (Math.hypot(x - cx, y - cy) <= r && pickersOpen(x, y)) L[y * W + x] = 1;
    };
    for (let y = P.q0; y <= P.q1; y++) for (let x = 1; x <= P.quarter; x++) if (pickersOpen(x, y)) L[y * W + x] = 1;
    disc(P.lamp.at[0], P.lamp.at[1], P.lamp.r);
    disc(P.rack.at[0], P.rack.at[1], P.rack.r);
    if (this.camp) disc(this.camp.x, this.camp.y, P.people.relight);
    for (const w of this.live()) disc(w.pos.x, w.pos.y, P.light.r);
    // His open lantern is light: ground the pickers will step on (Ladi's lantern rule).
    if (this.lantern) disc(this.rook().pos.x, this.rook().pos.y, P.lantern.pool);
    this.litTick = g.tick;
    return L;
  }
  litAt(x: number, y: number) {
    const tx = Math.round(x), ty = Math.round(y);
    return tx >= 0 && ty >= 0 && tx < W && ty < H && this.litGround()[ty * W + tx] === 1;
  }
  /** Lit for warmth and for the nightshades: lit ground, or his lantern's pool. */
  private inLight(p: XY, slack = 0) {
    const me = this.rook().pos;
    if (this.lantern && Math.hypot(p.x - me.x, p.y - me.y) <= P.lantern.pool + slack) return true;
    if (Math.hypot(p.x - P.lamp.at[0], p.y - P.lamp.at[1]) <= P.lamp.r + slack) return true;
    if (Math.hypot(p.x - P.rack.at[0], p.y - P.rack.at[1]) <= P.rack.r + slack) return true;
    if (this.camp && Math.hypot(p.x - this.camp.x, p.y - this.camp.y) <= P.people.relight + slack) return true;
    if (p.x <= P.quarter + slack) return true;
    return this.live().some((w) => Math.hypot(w.pos.x - p.x, w.pos.y - p.y) <= P.light.r + slack);
  }
  private warmAt(p: XY) {
    return this.litAt(p.x, p.y);
  }
  private atRack(p: XY) {
    return Math.hypot(p.x - P.rack.at[0], p.y - P.rack.at[1]) <= P.rack.r;
  }

  // ------------------------------------------------------------------ the pickers

  /** The lit way from (x, y): every tile of it reached over lit ground, with the step it was reached from (-1 at the start). */
  litWay(x: number, y: number): Int32Array {
    const L = this.litGround(), from = new Int32Array(W * H).fill(-2), s = Math.round(y) * W + Math.round(x);
    if (L[s] !== 1) return from;
    from[s] = -1;
    const q = [s];
    for (let i = 0; i < q.length; i++) {
      const c = q[i]!, cx = c % W, cy = (c - cx) / W;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = cx + dx, ny = cy + dy, n = ny * W + nx;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || L[n] !== 1 || from[n] !== -2) continue;
          // No cutting a corner past wreckage.
          if (dx && dy && (L[cy * W + nx] !== 1 || L[ny * W + cx] !== 1)) continue;
          from[n] = c;
          q.push(n);
        }
    }
    return from;
  }

  /** Lit ground joined, over lit ground, to the lamp or to a tile a picker stands on. */
  private keptGround(): Uint8Array {
    const L = this.litGround(), k = new Uint8Array(W * H), q: number[] = [];
    const seed = (x: number, y: number) => {
      const i = Math.round(y) * W + Math.round(x);
      if (L[i] === 1 && !k[i]) (k[i] = 1), q.push(i);
    };
    seed(P.lamp.at[0], P.lamp.at[1]);
    seed(P.rack.at[0], P.rack.at[1]);
    if (this.camp) seed(this.camp.x, this.camp.y);
    for (const p of this.pickers) seed(p.x, p.y);
    for (let i = 0; i < q.length; i++) {
      const c = q[i]!, cx = c % W, cy = (c - cx) / W;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy, n = ny * W + nx;
          if ((dx || dy) && nx >= 0 && ny >= 0 && nx < W && ny < H && L[n] === 1 && !k[n]) (k[n] = 1), q.push(n);
        }
    }
    return k;
  }

  /** A light left out on its own too long goes back to sleep where it first lay, so the field can always be finished. */
  private strays() {
    const g = this.game, me = this.rook(), kept = this.keptGround();
    for (const w of this.live()) {
      const mine = me.action.kind === "staff" && me.action.wisp === w.id;
      const by = Math.hypot(w.pos.x - me.pos.x, w.pos.y - me.pos.y) <= P.light.r + 2;
      if (mine || by || kept[w.pos.y * W + w.pos.x]) {
        this.lone.delete(w.id);
        continue;
      }
      const n = (this.lone.get(w.id) ?? 0) + 1;
      this.lone.set(w.id, n);
      if (n < secs(P.light.stray)) continue;
      this.lone.delete(w.id);
      const [x, y] = PICKER_LIGHTS[w.id]!;
      w.pos = w.prev = pt(x, y);
      (w.target = null), (w.holder = null);
      g.away.set(w.id, 1e9);
      this.sleeping.set(w.id, w.pos);
      this.slept++;
      this.litTick = -1;
      this.mark(`slept-${this.slept}`);
    }
  }

  private pickersStep() {
    const g = this.game, me = this.rook().pos, lead = this.pickers[0]!, R = P.people;
    // Something is seen coming: they stop where they are [S] for the tell, and don't follow him on. Once the offspring are out
    // they follow again (else nothing but the cold would ever move them on); the danger to them is the lights being eaten.
    if (this.seen.fullAt >= 0 && !this.seen.comes(g.tick) && this.mode === "follow" && this.pickers.every((p) => this.litAt(p.x, p.y))) return;
    if (this.mode === "back") {
      if (g.tick >= this.backAt) this.sendBack();
      return;
    }
    // Off lit ground (the light pulled from under them): they freeze and call out, and the ring fills.
    const dark = this.pickers.some((p) => !this.litAt(p.x, p.y));
    if (this.mode !== "wait" && this.mode !== "frozen" && dark) {
      (this.before = this.mode), (this.mode = "frozen"), (this.freezeAt = g.tick);
      this.froze++;
      this.freezes.push({ x: Math.round(lead.x), y: Math.round(lead.y) });
      this.mark("froze");
    }
    if (this.mode === "frozen") {
      if (!dark) return void ((this.mode = this.before), this.mark("relit"));
      if (g.tick - this.freezeAt < secs(R.freeze)) return;
      // Too long in the dark: they go back to the last find they loaded (or the lamp), with what they carry.
      this.sentBack++;
      this.loading = null;
      (this.mode = "back"), (this.backAt = g.tick + secs(R.back));
      this.mark("sent-back");
      return;
    }
    if (this.mode === "wait") {
      if (Math.hypot(me.x - lead.x, me.y - lead.y) <= R.meet) (this.mode = "follow"), this.mark("met");
      return;
    }
    if (this.mode === "load") {
      if (--this.loadLeft > 0) return;
      const id = this.loading!;
      this.taken.add(id), this.loaded.push(id), this.carrying++;
      this.loading = null;
      this.mode = "follow";
      this.mark(`loaded-${this.taken.size}`);
      return;
    }
    // Following. Across at the rack lamp with all three loads: done.
    if (this.carrying >= PICKER_FINDS.length && this.pickers.every((p) => this.atRack(p))) {
      this.home += this.carrying;
      this.carrying = 0;
      this.mark(`home-${this.home}`);
    }
    // A find within reach: they stop and load.
    const f = PICKER_FINDS.find((q) => !this.taken.has(q.id) && Math.hypot(lead.x - q.at[0], lead.y - q.at[1]) <= R.reach);
    if (f) {
      this.loading = f.id;
      this.mode = "load";
      this.loadLeft = secs(R.load);
      return;
    }
    // Along the lit way toward him: to him if the way reaches him, else to its edge nearest him.
    const from = this.litWay(lead.x, lead.y), L = this.litGround();
    let goal = -1;
    const mine = Math.round(me.y) * W + Math.round(me.x);
    if (from[mine] !== -2) goal = mine;
    else {
      let best = Infinity;
      for (let i = 0; i < W * H; i++) {
        if (from[i] === -2 || L[i] !== 1) continue;
        const x = i % W, y = (i - x) / W, d = Math.hypot(x - me.x, y - me.y);
        if (d < best - 1e-9) (best = d), (goal = i);
      }
    }
    if (goal < 0) return;
    const gx = goal % W, gy = (goal - gx) / W;
    if (Math.hypot(gx - lead.x, gy - lead.y) < 0.3 || (goal === mine && Math.hypot(me.x - lead.x, me.y - lead.y) <= R.stopAt)) return this.close();
    // They keep together: the first waits while the last is well behind.
    const tail = this.pickers[this.pickers.length - 1]!;
    if (Math.hypot(tail.x - lead.x, tail.y - lead.y) > R.gap * (this.pickers.length - 1) + 2.5) return this.close();
    // The next tile on the way.
    let step = goal;
    const s = Math.round(lead.y) * W + Math.round(lead.x);
    while (from[step]! >= 0 && from[step] !== s) step = from[step]!;
    const sx = step % W, sy = (step - sx) / W;
    const speed = this.carrying ? R.laden : R.walk;
    const dx = sx - lead.x, dy = sy - lead.y, d = Math.hypot(dx, dy);
    if (d > 0) (lead.x += (dx / d) * Math.min(speed, d)), (lead.y += (dy / d) * Math.min(speed, d));
    this.close();
  }

  /** The other two keep close behind the first, each on the way the first has come (they keep together). */
  private close() {
    const R = P.people, speed = this.carrying ? R.laden : R.walk;
    for (let i = 1; i < this.pickers.length; i++) {
      const a = this.pickers[i - 1]!, b = this.pickers[i]!, d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d <= R.gap) continue;
      const k = Math.min(speed * 1.2, d - R.gap);
      // Straight on toward the one ahead, or else toward the next tile on the lit way to them (round a corner, not into it).
      const from = this.litWay(a.x, a.y), next = from[Math.round(b.y) * W + Math.round(b.x)]!;
      const aims: XY[] = [a];
      if (next >= 0) aims.push({ x: next % W, y: (next - (next % W)) / W });
      for (const t of aims) {
        const td = Math.hypot(t.x - b.x, t.y - b.y);
        if (td < 1e-6) continue;
        const nx = b.x + ((t.x - b.x) / td) * Math.min(k, td), ny = b.y + ((t.y - b.y) / td) * Math.min(k, td);
        // Never onto dark ground.
        if (this.litAt(nx, ny)) {
          (b.x = nx), (b.y = ny);
          break;
        }
      }
    }
  }

  // ------------------------------------------------------------------ lights, cold and nightshades

  /**
   * The lantern is always seen (Ladi's lantern rule). Out here nothing answers it at once, so the road's meter fills while it is
   * open. Full: for a moment something is seen to be coming, then the open road's offspring come (server/herd.ts).
   */
  private attend() {
    const g = this.game;
    if (this.seen.step(g.tick, this.lantern)) this.mark("seen-full");
    if (!this.seen.comes(g.tick)) return;
    this.mark("comer");
    if (this.herd.step(g.tick)) {
      this.sapped++;
      this.lantern = false;
      this.mark("sapped");
    }
  }

  /** How far p is out of every light (tiles past the nearest pool's edge; below 0 inside one). */
  private darkness(p: XY) {
    const me = this.rook().pos;
    const pools = [
      { x: P.lamp.at[0], y: P.lamp.at[1], r: P.lamp.r },
      { x: P.rack.at[0], y: P.rack.at[1], r: P.rack.r },
      ...(this.camp ? [{ x: this.camp.x, y: this.camp.y, r: P.people.relight }] : []),
      ...(this.lantern ? [{ x: me.x, y: me.y, r: P.lantern.pool }] : []),
      ...this.live().map((w) => ({ x: w.pos.x, y: w.pos.y, r: P.light.r })),
    ];
    return Math.min(p.x - P.quarter, ...pools.map((q) => Math.hypot(p.x - q.x, p.y - q.y) - q.r));
  }

  /** One of them ate a woken light: gone until he is back at the lamp. */
  private eatLight(id: number) {
    const g = this.game, w = g.wisps[id]!, me = this.rook();
    if (me.action.kind === "staff" && me.action.wisp === id) me.action = { kind: "idle" };
    (w.target = null), (w.holder = null);
    g.away.set(id, 1e9);
    this.lone.delete(id);
    this.eatenLights.add(id);
    this.litTick = -1;
    this.mark("ate");
  }

  /** Back at the lamp after the cold, with the offspring out: the lantern his again, the meter empty, the eaten lights asleep. */
  private backToLamp() {
    const g = this.game;
    for (const id of this.eatenLights) {
      const [x, y] = PICKER_LIGHTS[id]!, w = g.wisps[id]!;
      w.pos = w.prev = pt(x, y);
      (w.target = null), (w.holder = null);
      g.away.set(id, 1e9);
      this.sleeping.set(id, w.pos);
    }
    this.eatenLights.clear();
    this.seen.reset();
    this.herd.reset();
    this.litTick = -1;
    // Beside the lamp, on its near side.
    this.put([P.lamp.at[0] - 2, P.lamp.at[1]]);
    this.mark("lamp");
  }

  private wake() {
    if (!this.lantern) return;
    const g = this.game, me = this.rook().pos;
    for (const [id, p] of [...this.sleeping]) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > P.light.wake) continue;
      g.away.delete(id);
      const w = g.wisps[id]!;
      w.pos = w.prev = p;
      (w.target = null), (w.holder = null);
      this.sleeping.delete(id);
      this.litTick = -1;
      this.mark(`woke-${PICKER_LIGHTS.length - this.sleeping.size}`);
    }
  }

  private placeShade(): XY {
    const me = this.rook().pos, S = P.shades;
    for (let k = 0; k < 60; k++) {
      const q = this.field[Math.floor(this.rand() * this.field.length)]!;
      const d = Math.hypot(q.x - me.x, q.y - me.y);
      if (d >= S.near && d <= S.far && !this.inLight(q, 1)) return { x: q.x, y: q.y };
    }
    const q = this.field[Math.floor(this.rand() * this.field.length)]!;
    return { x: q.x, y: q.y };
  }
  private addShade(still: number) {
    this.shades.push({ id: this.nextShade++, ...this.placeShade(), next: this.game.tick + still, on: false, grip: 0, gone: -1 });
  }

  /** The road's nightshades: they hop toward him through the dark, hold on when they reach him, and light puts them out. */
  private hunt() {
    const g = this.game, S = P.shades, me = this.rook(), lit = this.inLight(me.pos);
    for (const s of this.shades) {
      if (s.gone >= 0) {
        if (g.tick >= s.gone) Object.assign(s, this.placeShade(), { gone: -1, on: false, next: g.tick + 1 });
        continue;
      }
      if (this.inLight(s, -0.5)) {
        this.snuffed = { tick: g.tick, x: s.x, y: s.y };
        (s.gone = g.tick + secs(S.back)), (s.on = false);
        continue;
      }
      const dx = me.pos.x - s.x, dy = me.pos.y - s.y, d = Math.hypot(dx, dy);
      if (!lit && d <= S.hold1) {
        if (!s.on) (s.on = true), (s.grip = S.again), (this.marked = g.tick);
        else if (--s.grip <= 0) (s.grip = S.again), (this.marked = g.tick);
        continue;
      }
      if (d > S.free) s.on = false;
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
          if (!this.inLight({ x: nx, y: ny }) && nx > P.quarter + 1) {
            (s.x = nx), (s.y = ny), (moved = true);
            break;
          }
        }
        if (moved) break;
      }
    }
  }

  /** The dark is cold [L]: off lit ground his warmth goes in 6 s, faster for each nightshade on him; lit, it comes back. */
  private chill() {
    const C = P.cold, per = TICK_MS / 1000, me = this.rook().pos;
    if (this.warmAt(me)) return void (this.warmth = Math.min(1, this.warmth + per / C.warm));
    const on = this.shades.filter((s) => s.gone < 0 && s.on).length;
    this.warmth = Math.max(0, this.warmth - per / C.alone - (on * per) / C.perShade);
    if (this.hintAt < 0 && this.warmth <= C.hint) this.hintAt = this.game.tick;
    if (this.warmth <= 0) {
      this.lost = { at: this.game.tick };
      this.losses.push(this.game.tick - this.t0);
      this.lantern = false;
      this.rook().action = { kind: "idle" };
      this.mark("cold");
    }
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView(), this);
    if (!a) return;
    if (a.lantern !== undefined && this.herd.sapped < 0) this.lantern = a.lantern;
    if (a.stop) return void this.game.command(ROOK_ID, { action: { kind: "idle" } });
    if (a.pull !== undefined) this.game.command(ROOK_ID, { action: { kind: "staff", wisp: a.pull }, ...(this.rook().mode !== "pull" ? { toggleMode: true } : {}) });
    else if (a.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(Math.round(a.to.x), Math.round(a.to.y)) } });
  }

  botView(): PickersBotView {
    const a = this.rook().action;
    return {
      tick: this.game.tick - this.t0,
      rook: { ...this.rook().pos },
      lantern: this.lantern,
      warmth: this.warmth,
      pickers: this.pickers.map((p) => ({ ...p })),
      mode: this.mode,
      carrying: this.carrying,
      home: this.home,
      finds: PICKER_FINDS.filter((f) => !this.taken.has(f.id) && this.loading !== f.id).map((f) => ({ id: f.id, x: f.at[0], y: f.at[1] })),
      camp: this.camp ? { ...this.camp } : null,
      sleeping: [...this.sleeping].map(([id, p]) => ({ id, x: p.x, y: p.y })),
      lights: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, held: this.held(w.id) })),
      held: a.kind === "staff" ? a.wisp : null,
      end: !!this.end,
      lost: !!this.lost,
      seen: this.seen.level,
      coming: this.seen.fullAt >= 0,
      herd: this.herd.list.map((h) => ({ x: h.x, y: h.y })),
      sapped: this.herd.sapped >= 0,
    };
  }

  // ------------------------------------------------------------------ helpers

  rook() {
    return this.game.players[0]!;
  }
  get tick() {
    return this.game.tick - this.t0;
  }
  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }
  private put(p: readonly [number, number]) {
    const q = this.rook();
    q.pos = q.prev = pt(p[0], p[1]);
    q.action = { kind: "idle" };
    q.path = [];
    q.pathGoal = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
  }
  private figures() {
    const g = this.game, at = (id: number, x: number, y: number) => {
      const p = g.players.find((q) => q.id === id)!;
      p.prev = p.pos;
      p.pos = pt(Math.max(0, Math.min(W - 1, Math.round(x))), Math.max(0, Math.min(H - 1, Math.round(y))));
      p.action = { kind: "idle" };
    };
    this.pickers.forEach((p, i) => at(PICK0 + i, p.x, p.y));
    at(FEN_ID, P.fen[0], P.fen[1]);
    at(MOTHER_ID, P.mother[0], P.mother[1]);
  }
  private live() {
    return this.game.wisps.filter((w) => !this.game.away.has(w.id));
  }
  private held(id: number) {
    const a = this.rook().action;
    return a.kind === "staff" && a.wisp === id;
  }
  private mark(k: string) {
    if (this.times[k] === undefined) this.times[k] = this.game.tick - this.t0;
  }

  // ------------------------------------------------------------------ views

  private pools(): { x: number; y: number; r: number }[] {
    const me = this.rook().pos;
    const fixed = [
      { x: P.lamp.at[0], y: P.lamp.at[1], r: P.lamp.r },
      { x: P.rack.at[0], y: P.rack.at[1], r: P.rack.r },
      ...(this.camp ? [{ x: this.camp.x, y: this.camp.y, r: P.people.relight }] : []),
      // The quarter's own lamps: it is lit all through.
      ...[5, 12, 19, 25].map((x) => ({ x, y: 20, r: 6 })),
    ];
    const rest = [...this.live().map((w) => ({ x: w.pos.x, y: w.pos.y, r: P.light.r })), ...[...this.sleeping.values()].map((p) => ({ x: p.x, y: p.y, r: 0.4 }))].sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    return [{ x: me.x, y: me.y, r: this.lantern ? P.lantern.pool : 0.6 }, ...fixed, ...rest].slice(0, 16);
  }

  private pickersView(): PickersView {
    const g = this.game, R = P.people;
    return {
      shard: { shown: this.lantern, ...(this.herd.sapped >= 0 ? { sapped: this.herd.sapped } : {}) },
      warmth: Math.round(this.warmth * 100) / 100,
      ...(this.hintAt >= 0 ? { hint: this.hintAt } : {}),
      lamp: { x: P.lamp.at[0], y: P.lamp.at[1], r: P.lamp.r },
      rack: { x: P.rack.at[0], y: P.rack.at[1], r: P.rack.r },
      finds: PICKER_FINDS.map((f) => ({ id: f.id, x: f.at[0], y: f.at[1], name: f.name, ...(this.taken.has(f.id) ? { taken: true as const } : {}) })),
      ...(this.camp ? { camp: { x: this.camp.x, y: this.camp.y, r: P.people.relight } } : {}),
      pickers: this.pickers.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })),
      mode: this.mode,
      ...(this.mode === "frozen" ? { ring: Math.min(1, Math.round(((g.tick - this.freezeAt) / secs(R.freeze)) * 100) / 100) } : {}),
      ...(this.mode === "load" ? { load: Math.round((1 - this.loadLeft / secs(R.load)) * 100) / 100 } : {}),
      carrying: this.carrying,
      home: this.home,
      of: PICKER_FINDS.length,
      froze: this.froze,
      sentBack: this.sentBack,
      ...(this.lost ? { lost: true as const } : {}),
      ...(this.end ? { end: { at: this.end.at, pay: P.pay, ...(this.end.done ? { done: true as const } : {}) } } : {}),
      attention: Math.round(this.seen.level * 100) / 100,
      ...(this.seen.fullAt >= 0 ? { coming: { out: this.herd.list.length > 0 } } : {}),
    };
  }

  storyView(): StoryView {
    const me = this.rook().pos, up = this.shades.filter((s) => s.gone < 0);
    const run1 = {
      banks: 1,
      of: 1,
      lit: 0,
      warmth: Math.ceil(this.warmth * 3),
      of3: 3,
      dark: !this.warmAt(me),
      shades: up.map((s) => ({ id: s.id, x: s.x, y: s.y, on: s.on })),
      near: Math.min(99, ...up.map((s) => Math.hypot(s.x - me.x, s.y - me.y))),
      ...(this.snuffed ? { snuffed: this.snuffed } : {}),
      ...(this.marked >= 0 ? { marked: this.marked } : {}),
      ...(this.lost ? { closing: this.lost.at } : {}),
      tries: this.losses.length,
    };
    return { run: P.title, movement: 0, title: P.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1, dusk: { pools: this.pools(), sky: 0.14, gone: [], herdOf: ROADWALK.herd.most, herd: this.herd.view(0) }, pickers: this.pickersView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: P.shrine,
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

  /** The testing panel: `restart`; `wake` (every sleeping light woken where it lies). */
  debug(cmd: string) {
    if (cmd === "restart") return this.start();
    if (cmd === "wake") {
      const g = this.game;
      for (const [id, p] of [...this.sleeping]) {
        g.away.delete(id);
        const w = g.wisps[id]!;
        w.pos = w.prev = p;
        this.sleeping.delete(id);
      }
      this.litTick = -1;
      return this.broadcast();
    }
  }
}
