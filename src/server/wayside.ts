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
// Run 6, the second wayside fire (v5, the fire as a decoy): the culvert, with water (the water law: no light
// carries a wisp over it) and two ways in. The nightshades keep to its dark corners. He banks, and Fen carries
// lights from the reeds by himself. At tick 40 on the calm board Solenne stops and turns to face the exit it will
// use; her one pull over the water sweeps every lit loose light into the brazier, the fire big; she gloves, walks
// Fen to the hide in the tunnel mouth (he drops his light there), the two stills (the first round), then the tell
// (the nightshades go, the lights by its exit dim, the stream goes dull), the sound, and it comes in. It turns its
// whole body to the hide, then follows R2: open, him; covered, the nearest food (a loose light, the fire while big
// or just fed), else her in the hide. He opens the shard behind it to strike its back; three tears and it bolts
// back out, and that is the win: whatever fire is left is camp 2's.
//
// Run 5: the glass running out or his warmth costs the fire and starts the round again. Run 6: his warmth, it
// reaching him with the shard open, or reaching the hide. Nothing here is ruled.

import { DIRS, Mover, Tile, pt, type Board, type Pt } from "../engine/board.js";
import { Game, TICK_MS, type Command, type GameSnapshot, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { panelTicks, type PanelsId } from "../engine/panels.js";
import { voiced } from "../engine/voiced.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { HEAVY, stirView, type Stir } from "../engine/heavy.js";
import { OFFSPRING } from "../engine/offspring.js";
import { CAMPS, RUN5, RUN5_BRIDGE, RUN5_SPOTS, RUN6, RUN6_PLACE, RUN6_PULL_HINTS, duskDist, duskHalf, inZone, run5Fire } from "../engine/wayside.js";
import { cleanAction } from "./granny.js";
import { Recorder, replay, type RunRecording } from "./recorder.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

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
  /** Its glow, 1 open to 0 gone: covered in run 6 it takes RUN6.shard.dim ticks to go, and the offspring has him until it has. */
  glow: number;
  warmth: number;
  half: number;
  rook: Pt;
  fire: Pt;
  /** `flying`: run 6, the light she is pulling over the water (nobody else can touch it). */
  wisps: { id: number; x: number; y: number; asleep: boolean; dim: boolean; held: boolean; carried: boolean; flying?: true }[];
  shades: { x: number; y: number; on: boolean }[];
  /** Run 6: the offspring once it is in (board tiles, what it is after), and the boy. */
  it?: { x: number; y: number; after: string | null; face?: number; eating?: boolean };
  /** `?r6=pull` (RUN6.pull): what it carries, its wound, a pull under way, the ring on its back, its eye, a leap under way, away after one, bolting. */
  r6?: { carry: number; wound: boolean; torn: number; pulling: number; ring: 0 | 1 | 2; look: boolean; leap: boolean; /** The light the boy dropped at the hide (null before). */ boy: number | null; away: boolean; /** Ticks left of its rest after a leap (-1, none). */ restLeft: number; bolt: boolean };
  /** Run 6, v5: the fire's size (banks), the tears in its back, and what it is going for now ("hide", "fire", "light", "rook"; null before it is in, or bolting). */
  fireLevel?: number;
  tears?: number;
  target?: "hide" | "fire" | "light" | "rook" | null;
  fen: Pt;
  game: Game;
}
export type WaysideBot = (v: WaysideBotView) => (Command & { shard?: boolean; /** A tap on its back (run 6). */ hit?: boolean }) | null;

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
  // The nearest light it can see; one over the stream is the long way round (see ferry).
  const d = (q: { x: number; y: number }) => Math.hypot(q.x - me.pos.x, q.y - me.pos.y);
  const open = v.wisps.filter((q) => !q.asleep && !q.carried && !q.flying).sort((a, b) => d(a) - d(b));
  const w = open[0];
  if (!w) return { action: { kind: "walk", to: { x: c.x - 2, y: c.y } } };
  if (overWater(g.board, w)) return ferry(g, me, w);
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

/** Over the water from the fire: the straight line from the brazier to it crosses water. */
export function overWater(b: Board, p: { x: number; y: number }) {
  const c = b.center, n = Math.ceil(Math.hypot(p.x - c.x, p.y - c.y) * 3);
  for (let i = 1; i < n; i++) if (b.tile(pt(Math.round(c.x + ((p.x - c.x) * i) / n), Math.round(c.y + ((p.y - c.y) * i) / n))) === Tile.Water) return true;
  return false;
}

/**
 * The far bank: ground he can walk to from the fire only by the way over (run 5's footbridge, run 6's fallen arch). The
 * way over itself is not the far bank.
 */
export function farSide(b: Board, run: 5 | 6, p: { x: number; y: number }) {
  let m = farMaps.get(b);
  if (!m) {
    const c = b.center, way = new Set<number>(), W = b.width;
    if (run === 5) for (const [x, y] of RUN5_BRIDGE) way.add((c.y + y) * W + c.x + x);
    else {
      const [x0, y0, x1, y1] = RUN6_PLACE.archTiles;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) way.add((c.y + y) * W + c.x + x);
    }
    m = new Uint8Array(W * b.height).fill(1);
    const queue: Pt[] = [];
    for (let y = 0; y < b.height; y++) for (let x = 0; x < W; x++) if (b.inBankZone(pt(x, y)) && b.passable(pt(x, y), Mover.Walker)) (m[y * W + x] = 0), queue.push(pt(x, y));
    for (let i = 0; i < queue.length; i++) {
      const q = queue[i]!;
      for (const dd of DIRS.slice(0, 4)) {
        const n = pt(q.x + dd.x, q.y + dd.y), k = n.y * W + n.x;
        if (!b.inside(n) || !m[k] || !b.passable(n, Mover.Walker)) continue;
        m[k] = 0;
        if (!way.has(k)) queue.push(n);
      }
    }
    for (const k of way) m[k] = 0;
    farMaps.set(b, m);
  }
  const x = Math.round(p.x), y = Math.round(p.y);
  return b.inside(pt(x, y)) && b.passable(pt(x, y), Mover.Walker) && m[y * b.width + x] === 1;
}
const farMaps = new WeakMap<Board, Uint8Array>();

/**
 * The stand-in's long way round, in legs: stand in line with the light (straight or diagonal), on dry ground nearer home,
 * with no water between, and pull it beside him; then the next leg from there.
 */
function ferry(g: Game, me: Game["players"][number], w: { id: number; x: number; y: number }): Command {
  const b = g.board, at = pt(w.x, w.y), stopped = g.bankStops.some((q) => q.wisp === w.id);
  if (me.action.kind === "walk" || (!stopped && me.action.kind === "staff" && me.action.wisp === w.id && g.wisps[w.id]!.target)) return {};
  const D = homeDist(b), k = (q: Pt) => q.y * b.width + q.x, R = g.pullReach;
  let best: Pt | null = null, bd = D[k(at)]! - 1;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 2 || (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy))) continue;
      const q = pt(at.x + dx, at.y + dy);
      if (!b.inside(q) || !b.passable(q, Mover.Walker) || D[k(q)]! >= bd || !dryRun(b, at, q)) continue;
      (best = q), (bd = D[k(q)]!);
    }
  if (!best) return { action: { kind: "walk", to: homeWay(b, at)[1] ?? at }, toggleRun: !me.run };
  if (me.pos.x === best.x && me.pos.y === best.y) return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" };
  return { action: { kind: "walk", to: best }, toggleRun: !me.run };
}

/** Each tile's walk to the brazier's rim (breadth first; unreachable: a large number), by board. */
function homeDist(b: Board): Int32Array {
  const had = homeDists.get(b);
  if (had) return had;
  const D = new Int32Array(b.width * b.height).fill(1e6), queue: Pt[] = [];
  for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (b.inBankZone(pt(x, y)) && b.passable(pt(x, y), Mover.Walker)) (D[y * b.width + x] = 0), queue.push(pt(x, y));
  for (let i = 0; i < queue.length; i++) {
    const q = queue[i]!;
    for (const dd of DIRS.slice(0, 4)) {
      const n = pt(q.x + dd.x, q.y + dd.y);
      if (!b.inside(n) || !b.passable(n, Mover.Walker) || D[n.y * b.width + n.x]! <= D[q.y * b.width + q.x]! + 1) continue;
      D[n.y * b.width + n.x] = D[q.y * b.width + q.x]! + 1;
      queue.push(n);
    }
  }
  homeDists.set(b, D);
  return D;
}
const homeDists = new WeakMap<Board, Int32Array>();

/** A light pulled from a to b steps diagonally, then straight: true if none of those steps is water or blocked. */
function dryRun(b: Board, a: Pt, to: Pt) {
  let x = a.x, y = a.y;
  while (Math.abs(to.x - x) + Math.abs(to.y - y) > 1 && !(Math.abs(to.x - x) === 1 && Math.abs(to.y - y) === 1)) {
    x += Math.sign(to.x - x);
    y += Math.sign(to.y - y);
    const q = pt(x, y);
    if (b.tile(q) === Tile.Water || !b.passable(q, Mover.Wisp)) return false;
  }
  return true;
}

/** A walker's way from a tile to the brazier's rim (breadth first), the tile itself first. */
function homeWay(b: Board, from: Pt): Pt[] {
  const k = (q: Pt) => q.y * b.width + q.x, back = new Map<number, Pt | null>([[k(from), null]]), queue = [from];
  while (queue.length) {
    const q = queue.shift()!;
    if (b.inBankZone(q)) {
      const out: Pt[] = [];
      for (let at: Pt | null = q; at; at = back.get(k(at)) ?? null) out.unshift(at);
      return out;
    }
    for (const dd of DIRS.slice(0, 4)) {
      const n = pt(q.x + dd.x, q.y + dd.y);
      if (!b.inside(n) || back.has(k(n)) || !b.passable(n, Mover.Walker)) continue;
      back.set(k(n), q);
      queue.push(n);
    }
  }
  return [from];
}

type Dials = typeof RUN5 | typeof RUN6;
/** An angle into -π..π. */
function wrap(a: number) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
/** Her line as her sweep starts: Ladi's own (1 Dec, via the gameplay thread). A caption; her voice to come. */
const RUN6_SWEEP_LINE = "Salvage, watch that shard and keep the fire fed.";
/** Run 6, v5's round, tick by tick (-1: not yet). */
interface V5 {
  /** She stopped and faced its exit. */
  faced: number;
  /** Her sweep started (glove off); the lights in flight, where each is; those banked; when the last one banked. */
  sweep: number;
  flight: Map<number, { x: number; y: number }>;
  swept: number[];
  banked: number;
  /** Tiles of her walk owed (her pace is fractional); she has the boy by the shoulder; they are in the hide; the light he dropped there. */
  pace: number;
  /** Where the boy goes to meet her (halfway, from her turn), and his steps owed. */
  meet: Pt | null;
  fenPace: number;
  /** The light he goes for first, empty-handed at her turn (-1: none near him). */
  fenWant: number | null;
  took: number;
  hid: number;
  dropped: number | null;
  /** The tell starts; the sound at its exit; it is in; it has turned to the hide (R2 `look` ticks on). */
  tellAt: number;
  heardAt: number;
  inAt: number;
  looked: number;
  /** The lights nearest its exit, dimmed at the tell. */
  dimmed: number[];
  /** Tears in its back, a strike this opening of the shard, the last one (where its back was), and its bolt. */
  tears: number;
  struck: boolean;
  torn: { tick: number; x: number; y: number } | null;
  bolt: number;
  /** Its eye on him: ticks left of its turn, and of its gaze. */
  look: number;
  gaze: number;
  /** She holds its eye (the round is lost; `caught`: it had him in its gaze, else it reached the hide), and (the end) she is back at her place. */
  eye: number;
  caught: boolean;
  home: number;
  /** Its leap (RUN6.leap): ticks in a row turning after him, the tick it goes (gathering; -1 not), and the leap under way. */
  spin: number;
  gather: number;
  /** The leap it owes after a second tear: covering the shard does not call it off. */
  forced: boolean;
  /** Landed from a leap: the tick it stands until (-1: not), and whether its eye turns on him then (not after the far leap a tear sends it on). */
  rest: number;
  restLook: boolean;
  leap: { from: { x: number; y: number }; to: { x: number; y: number }; t0: number; ticks: number; /** The far leap a tear sends it on: no eye when it lands. */ far?: true; /** The very far one (strike.wide). */ wide?: true } | null;
  /** `?r6=pull` (RUN6.pull): the lights it carries, run 4's loose wound open, lights torn since it opened, ticks left of a pull, and each strike (his distance from its back edge, and lights torn before the wound shut). */
  carry: number;
  wound: boolean;
  /** Lights this wound allows before it shuts (RUN6.pull: tears at the fire, loose at a loose meal). */
  woundMax: number;
  woundTorn: number;
  pulling: number;
  strikes: { d: number; off: number; torn: number }[];
  /** The rework's hints given this round. */
  hinted: string[];
  /** The drink's first light, from the fire into it (RUN6.pull), for the picture. */
  sip: { tick: number; x: number; y: number } | null;
}
function freshV5(): V5 {
  return { faced: -1, sweep: -1, flight: new Map(), swept: [], banked: -1, pace: 0, meet: null, fenPace: 0, fenWant: null, took: -1, hid: -1, dropped: null, tellAt: -1, heardAt: -1, inAt: -1, looked: -1, dimmed: [], forced: false, tears: 0, struck: false, torn: null, bolt: -1, look: 0, gaze: 0, eye: -1, caught: false, home: -1, spin: 0, gather: -1, leap: null, rest: -1, restLook: false, carry: RUN6.pull.carry, wound: false, woundMax: 0, woundTorn: 0, pulling: 0, strikes: [], hinted: [], sip: null };
}
type Why = "glass" | "warmth" | "rook" | "fen" | "hide";
interface It {
  x: number;
  y: number;
  face: number;
  /** What it is after now (a wisp's id, "rook", "fen" or "brazier"), and the tick it finishes eating. */
  after: string | null;
  eat: number;
  eaten: number;
}

/**
 * A recording of a wayside run (server/recorder.ts; ?rec=1, and the debug page's "Save recording"). Its frames: the round,
 * the game's tick, Rook's tile, the shard, and the offspring's place and face.
 */
export interface WaysideRecording extends RunRecording {
  run: 5 | 6;
  frames: { at: number; round: number; tick: number; rook: [number, number]; shard: boolean; it: [number, number, number] | null }[];
}

/**
 * Plays a recording back in a fresh room, tick for tick (its dials are set on RUN5 or RUN6 as recorded; put them back
 * yourself afterwards if other tests share them). `each` is called after every room tick. Returns the room at the end.
 */
export function replayWayside(rec: WaysideRecording, each?: (r: WaysideRoom, at: number) => void): WaysideRoom {
  return replay(rec, rec.run === 6 ? RUN6 : RUN5, (seed) => new WaysideRoom(rec.run, { every: () => () => {} }, seed), each);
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
  /** The heavy light stirring at a covered pull, and whether Rook has had his thought about it (once a run). */
  private stir: Stir | null = null;
  /** Run 5: his covered pulls at a heavy light that have failed, and whether he has ever shown the shard since. */
  private heavyFails = 0;
  private shardShown = false;
  /** Run 6: the tick a covered shard's glow is gone (-1: open, or long covered). */
  private dimUntil = -1;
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
  private exit: "A" | "B" | "C" = "B";
  private fed = -99;
  private carry: number | null = null;
  private fenNext = 0;
  private saved = -1;
  /** Run 6, v5: her warning, her sweep, the walk to the hide, the stills, the tell, its coming, and driving it off. */
  private v5: V5 = freshV5();
  /** The far-bank cluster's lights that were away last tick (so one coming back goes to its spot). */
  private clusterAway = new Set<number>();
  /** Story panels up (engine/panels.ts): the room waits while they show. */
  private panels: { id: PanelsId; n: number; ticks: number } | null = null;
  private panelsN = 0;
  /** Whether the run has shown run 6's stills (the first round only). */
  private stillsSpent = false;
  /** Run 5, her impatience: when she turned to watch his long walk, whether he has reached the far bank, and when it ended; and whether the run has had it. */
  private imp: { at: number; wisp: number | null; dots: number; done: number } | null = null;
  private impSpent = false;
  /** Run 5: her words before the run have been said (once; not on a retry). */
  private walkSaid = false;
  /** Run 5: ticks the first round still waits for her line. */
  private lineHold = 0;

  chain = false;
  /** The stand-in bot plays Rook (the screenshot scripts, ?p2=auto:1). */
  auto = false;
  /** The gameplay thread's bots: called each tick in place of `auto`; its answer is Rook's command (and `shard: true` turns the key). */
  bot: WaysideBot | null = null;
  /** Called at the start of every round (the bot's start hook). */
  onRound: ((r: WaysideRoom) => void) | null = null;
  /** The debug menu: stand still, and see sleeping wisps and the nightshades through the dark. */
  dbg = { paused: false, see: false };
  /** The recording (server/recorder.ts), from the first message on. */
  private recorder: Recorder | null = null;
  get rec(): WaysideRecording | null {
    return (this.recorder?.rec as WaysideRecording | undefined) ?? null;
  }

  /** Start recording (before the client's hello, so the seeds and every message are in it). */
  record() {
    this.recorder = new Recorder(this.run, this.R, this.auto);
  }

  private drawSeed() {
    const n = this.seed();
    return this.recorder ? this.recorder.seed(n) : n;
  }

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
        this.recorder?.msg(msg);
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
        this.impSpent = this.stillsSpent = this.walkSaid = false;
        this.s = this.drawSeed() || 1;
        this.round();
        this.endClock();
        this.stop = this.clock.every(TICK_MS, () => this.onTick());
        return;
      case "fight":
        if (msg.shard && this.playing()) this.turnKey();
        else if (msg.hit && this.playing()) this.strike();
        return;
      case "panels":
        if (this.panels && msg.done === this.panels.n) (this.panels = null), this.broadcast();
        return;
      case "act": {
        if (!this.playing() || this.down > 0) return;
        if (msg.toggleRun || msg.toggleMode) this.game.command(ROOK_ID, { toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode });
        const action = cleanAction(msg.action, this.game);
        if (!action) return;
        if (action.kind === "staff" && !this.canTouch(action.wisp)) return void this.stirIt(action.wisp);
        this.game.command(ROOK_ID, { action });
        return;
      }
    }
  }

  private playing() {
    return !this.end && this.closing < 0 && this.saved < 0;
  }

  /** Open or cover the shard. Covered, a pull of a heavy light lets go (an ordinary one carries on). Run 6: opened behind it, a strike. */
  turnKey() {
    this.shard = !this.shard;
    if (this.shard) this.shardShown = true;
    const me = this.rook();
    if (!this.shard && me.action.kind === "staff" && this.isHeavy(me.action.wisp)) {
      // A heavy light let go settles where it is.
      const w = this.game.wisps[me.action.wisp];
      if (w) w.target = null;
      me.action = { kind: "idle" };
    }
    // Covered, its glow takes a moment to go (run 6): the offspring still has him until it has.
    this.dimUntil = !this.shard && this.run === 6 ? this.game.tick + Math.max(0, Math.round(RUN6.shard.dim)) : -1;
    if (!this.shard) (this.v5.struck = false), this.run === 6 && RUN6.pull.on && this.v5.wound && this.shutWound();
    else if (this.run === 6) RUN6.pull.on ? this.pullStrike() : this.strike();
  }

  /**
   * What the offspring goes by: the shard open, or covered so lately that its glow has not gone (RUN6.shard.dim; Ladi, 5 Dec: "Run 6 has a
   * cheese method because there is no cooldown for making the shard invisible again ... set the cooldown to 2-3 seconds like in run 4").
   */
  private seen() {
    return this.shard || this.game.tick < this.dimUntil;
  }

  /** The shard's glow, 1 open to 0 gone. */
  private glowNow() {
    const dim = Math.max(1, Math.round(RUN6.shard.dim));
    return this.shard ? 1 : Math.max(0, Math.min(1, (this.dimUntil - this.game.tick) / dim));
  }

  /** A heavy light (engine/heavy.ts): here, every light while the run's `heavy.all` is on. */
  private isHeavy(_wisp: number) {
    return this.R.heavy.all > 0;
  }

  /**
   * A pull that was refused: if it was a heavy light within his reach and only the covered shard stopped it, it stirs (leans toward
   * him, settles back). Run 5, the first time: his thought.
   */
  private stirIt(wisp: number) {
    const g = this.game, w = g.wisps[wisp], me = this.rook();
    if (this.shard || !w || !this.isHeavy(wisp) || !this.free(wisp)) return;
    if (Math.max(Math.abs(me.pos.x - w.pos.x), Math.abs(me.pos.y - w.pos.y)) > this.R.shard.reach || !g.board.canSee(me.pos, w.pos)) return;
    if (this.stir && g.tick < this.stir.until) return;
    this.stir = { wisp, until: g.tick + HEAVY.stir };
    if (this.run !== 5 || this.shardShown) return;
    const n = ++this.heavyFails, l = n === 1 ? HEAVY.thought : n === HEAVY.againAt ? HEAVY.again : null;
    if (l) this.lines.push({ who: l.who, text: l.text, player: ROOK_ID, thought: true, quiet: true });
  }

  /** Only an ordinary light, or a heavy one with the shard open; and never a sleeping light or the one the boy carries. */
  private canTouch(wisp: number) {
    return (this.shard || !this.isHeavy(wisp)) && this.free(wisp);
  }

  /** A light nothing else has a claim on: not asleep, away, carried, in her pull, or the one the boy is going for. */
  private free(wisp: number) {
    return !this.asleep.has(wisp) && !this.game.away.has(wisp) && wisp !== this.carry && !this.inFlight(wisp) && !(this.v5.fenWant === wisp && this.v5.hid < 0);
  }

  /** A light she is pulling over the water, until it is on the rim. */
  private inFlight(wisp: number) {
    return this.v5.flight.has(wisp);
  }

  /** A round from the start: the brazier dead, the glass full, his warmth whole, the shard open. */
  round() {
    (this.thrown = null), (this.down = 0);
    const R = this.R, shrine = shrineById(R.shrine);
    this.v5 = freshV5();
    this.panels = null;
    this.imp = null;
    this.field = [];
    this.reband(shrine.board, 0, 0);
    const sh = { ...shrine, spawnField: this.field, farField: [], farShare: 0 };
    this.game = new Game(
      sh,
      [
        { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
        { id: SOLENNE_ID, guild: 0 as Guild, name: "Solenne" },
        { id: FEN_ID, guild: 0 as Guild, name: "Fen" },
      ],
      this.drawSeed() + this.tries,
      [R.wisps + (this.run === 6 ? RUN6.cluster.tiles.length + (RUN6.pull.on ? RUN6.pull.carry : 0) : 0), 0],
      { roundTicks: 1e9 },
    );
    const g = this.game;
    g.respawnPause = R.respawnPause;
    g.pullReach = R.shard.reach;
    g.pushHome = R.pushHome;
    g.homeBend = R.homeBend;
    g.waterLawHere = true;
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
    // Run 5: every light of the first round is over the stream (farOnly, in reband). Run 6: the far-bank cluster's lights at their spots.
    this.clusterAway.clear();
    g.wisps.forEach((w) => {
      // `?r6=pull`: the lights it carries, away until torn out of it.
      if (this.run === 6 && RUN6.pull.on && w.id >= RUN6.wisps + RUN6.cluster.tiles.length) return void g.away.set(w.id, 1e9);
      const cl = this.clusterSpot(w.id);
      if (cl) return void (w.pos = w.prev = cl as never);
      const free = this.field.filter((f) => !taken.has(`${f.x},${f.y}`));
      const q = free[Math.floor(this.rand() * free.length)];
      if (q) (w.pos = w.prev = { ...q } as never), taken.add(`${q.x},${q.y}`);
    });
    this.warmth = R.warmth;
    this.shard = R.shard.open > 0 && !(R.heavy.all > 0 && R.heavy.firstRoundCovered > 0 && this.tries === 0);
    this.stir = null;
    this.dimUntil = -1;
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
    this.camp = null;
    this.it = null;
    const from = RUN6_PLACE.exitFrom;
    this.exit = from[Math.min(from.length - 1, Math.floor(this.rand() * from.length))]!;
    this.fed = -99;
    this.carry = null;
    this.fenNext = 0;
    this.saved = -1;
    this.imp = null;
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
    // Run 5: her words before the run, once (never on a retry). The story thread's draft in Ladi's wording, so it carries the draft mark.
    if (this.run === 5 && !this.walkSaid) (this.walkSaid = true), (this.lineHold = Math.ceil((RUN5.lineSec * 1000) / TICK_MS)), this.lines.push({ ...RUN5.line, player: SOLENNE_ID, draft: true });
    this.onRound?.(this);
  }

  onTick() {
    if (this.end?.done || this.dbg.paused) return;
    this.recorder?.tick(this.R, this.auto);
    this.tick();
    if (this.recorder) {
      const g = this.game, me = this.rook().pos, it = this.it;
      this.recorder.frame({ round: this.tries, tick: g.tick, rook: [me.x, me.y], shard: this.shard, it: it ? [+it.x.toFixed(3), +it.y.toFixed(3), +it.face.toFixed(4)] : null });
    }
  }

  private tick() {
    const g = this.game, R = this.R;
    // Story panels up: the room waits for the client, or `panelTicks` at most.
    if (this.panels) {
      if (++this.panels.ticks <= panelTicks(this.panels.id)) return;
      this.panels = null;
    }
    // Run 5, the first round: it waits for her line. The glass does not run and nobody moves.
    if (this.lineHold > 0) return void (this.lineHold--, this.broadcast());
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
      // Run 6: she comes out of the hide, takes her glove off and walks back to her place at the fire, the boy with her.
      const home = this.run !== 6 || this.walkHome();
      if (home && this.v5.home < 0) this.v5.home = g.tick;
      const from = this.run === 6 ? this.v5.home : this.end.at;
      const over = (home && (g.tick - from) * TICK_MS >= R.endSec * 1000) || g.tick - this.end.at > 80;
      // The camp (CAMPS), on this board, before the run is done.
      if (over && (!CAMPS.on || this.campStep())) (this.end.done = true), this.endClock();
      this.flush();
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
    // Run 6, v5: banking 12 no longer wins (driving it off does).
    if (this.run === 5 && banks >= R.banks) return this.full();
    if (this.carry !== null && g.away.has(this.carry)) this.carry = null;
    this.reband();
    this.sleep();
    if (this.run === 5) this.impatience();
    if (this.run === 6) {
      this.cluster();
      this.warning();
      this.sweepStep();
      this.toHide();
      this.fen();
      this.tellStep();
      this.offspring();
      if (RUN6.pull.on) this.pullStep();
      this.underIt();
      if (this.end || this.closing >= 0) return this.broadcast();
    }
    if (this.run === 5 || this.v5.tellAt < 0 || g.tick < this.v5.tellAt) this.hunt();
    // Run 6 has no glass (v5): its coming is set by her warning, and the glass is dropped once it is in.
    const left = this.run === 6 ? 1 : R.glass - g.tick;
    if (this.run === 5 && left === R.warn) this.warned = g.tick;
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
    if (cmd?.hit && this.playing()) this.strike();
    if (this.down > 0) return;
    if (cmd && (cmd.action || cmd.toggleRun || cmd.toggleMode)) {
      if (cmd.action?.kind === "staff" && !this.canTouch(cmd.action.wisp)) return void this.stirIt(cmd.action.wisp);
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
      glow: this.glowNow(),
      warmth: this.warmth,
      half: this.run === 5 ? duskHalf(g.tick) : -1,
      rook: { ...this.rook().pos } as Pt,
      fire: { ...c } as Pt,
      wisps: this.live().map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y, asleep: this.asleep.has(w.id), dim: (this.rest.get(w.id) ?? 0) > 0, held: w.holder !== null, carried: w.id === this.carry, ...(this.inFlight(w.id) ? { flying: true as const } : {}) })),
      shades: this.shades.map((s) => ({ x: s.x, y: s.y, on: s.on })),
      ...(it ? { it: { x: it.x, y: it.y, after: it.after, face: it.face, eating: it.eat >= 0 } } : {}),
      ...(this.run === 6 ? { fireLevel: g.scores[0]!, tears: this.v5.tears, target: this.target() } : {}),
      ...(this.run === 6 && RUN6.pull.on ? { r6: { carry: this.v5.carry, wound: this.v5.wound, torn: this.v5.woundTorn, pulling: this.v5.pulling, ring: this.pullRing(), look: this.v5.look > 0 || this.v5.gaze > 0, leap: !!this.v5.leap || this.v5.gather >= 0, boy: this.v5.dropped, away: this.v5.rest >= 0, restLeft: this.v5.rest >= 0 ? this.v5.rest - g.tick : -1, bolt: this.v5.bolt >= 0 } } : {}),
      fen: { ...this.player(FEN_ID).pos } as Pt,
      game: g,
    };
  }

  // ------------------------------------------------------------------ the light

  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }

  /** Run 6: thrown clear and down this many ticks more (underIt). */
  private down = 0;
  private thrown: { from: { x: number; y: number }; to: { x: number; y: number }; tick: number; ticks: number } | null = null;
  /**
   * Run 6: under its body (he walked in under it, or it came over him), he is thrown clear and lies down a moment, as in
   * run 3 (OFFSPRING.knockdown; Ladi, 11 Dec). Not while it leaps or its eye has him: those have their own ends.
   */
  private underIt() {
    const g = this.game, it = this.it, v = this.v5, K = OFFSPRING.knockdown;
    if (this.down > 0) return void this.down--;
    if (!RUN6.under || !K.on || !it || v.leap || v.eye >= 0 || !this.playing()) return;
    const me = this.player(ROOK_ID), px = me.pos.x, py = me.pos.y, size = RUN6.offspring.size;
    const d = Math.hypot(px - it.x, py - it.y);
    if (d >= size / 2) return;
    const c = g.board.center, a = d > 0.01 ? Math.atan2(py - it.y, px - it.x) : Math.atan2(c.y - it.y, c.x - it.x);
    for (let k = Math.ceil(size / 2) + K.aside; k >= 1; k--) {
      const to = pt(Math.round(it.x + Math.cos(a) * k), Math.round(it.y + Math.sin(a) * k));
      if (g.board.inside(to) && g.board.passable(to, Mover.Walker) && !g.players.some((p) => p !== me && p.pos.x === to.x && p.pos.y === to.y)) {
        me.pos = me.prev = to;
        break;
      }
    }
    this.thrown = { from: { x: px, y: py }, to: { x: me.pos.x, y: me.pos.y }, tick: g.tick, ticks: K.down };
    me.path = [];
    me.pathGoal = null;
    g.command(ROOK_ID, { action: { kind: "idle" } });
    this.down = K.down;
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
  /**
   * Run 5, every round (retries included), until he has banked a light: every light, the opening's and each one after, comes in over
   * the stream, so the footbridge is his first job (Ladi, 1 Dec: "Can you make all the first orbs spawn across the
   * bridge?"). While they are all over there, the first one banked is a far one. A retry opens the same way, so it is no walkover at glass 320.
   */
  private farOnly(banks = this.game.scores[0]!) {
    return this.run === 5 && banks === 0;
  }

  /** Where a light may lie now: open ground, not too near the fire, lit (run 5: inside the dusk by its margin; run 6: out of the dark corners). */
  private openGround(): Pt[] {
    const b = this.game.board, c = b.center, R = this.R, half = duskHalf(this.game.tick), out: Pt[] = [];
    for (let y = 0; y < b.height; y++)
      for (let x = 0; x < b.width; x++) {
        const q = pt(x, y), r = { x: x - c.x, y: y - c.y };
        if (!b.passable(q, Mover.Walker) || Math.hypot(r.x, r.y) < R.least) continue;
        if (this.run === 5 ? duskDist(r.x, r.y) < half - RUN5.margin : !inZone(r.x, r.y)) out.push(q);
      }
    return out;
  }

  private reband(b: Board = this.game.board, tick = this.game.tick, banks = this.game.scores[0]!) {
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
    // Over the stream only while farOnly holds, unless the dusk has taken the whole far bank: then anywhere lit, so the field never empties.
    const far = this.farOnly(banks);
    const pick = (only: boolean) => {
      let f = RUN5_SPOTS.map(([x, y]) => pt(c.x + x, c.y + y)).filter((q) => ok(q.x, q.y) && (!only || farSide(b, 5, q)));
      if (f.length < R.wisps + 2) {
        const more: Pt[] = [];
        for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (ok(x, y) && (!only || farSide(b, 5, pt(x, y)))) more.push(pt(x, y));
        f = f.concat(more);
      }
      return f;
    };
    let f = pick(far);
    if (!f.length && far) f = pick(false);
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

  // ------------------------------------------------------------------ her impatience (run 5, v4)

  /** On the footbridge (run 5). */
  private onBridge(p: { x: number; y: number }) {
    const c = this.game.board.center;
    return RUN5_BRIDGE.some(([x, y]) => p.x === c.x + x && p.y === c.y + y);
  }

  /**
   * The first round only: the first time he goes the long way round, by the footbridge, she turns to watch him. Her one "..."
   * comes when the first far-bank light he is bringing home is within reach of the fire's rim, so the player is looking at
   * the fire (Ladi, 1 Dec); a moment later she looks back at the dark. If he never brings one home, no "...".
   */
  private impatience() {
    const g = this.game, me = this.rook(), I = RUN5.impatience, c = g.board.center;
    if (!this.imp) {
      if (this.impSpent || this.tries > 0 || !this.onBridge(me.pos)) return;
      this.imp = { at: g.tick, wisp: null, dots: -1, done: -1 };
      this.impSpent = true;
    }
    const m = this.imp;
    if (m.done >= 0) return;
    if (m.dots >= 0) {
      if (g.tick - m.dots >= I.after) m.done = g.tick;
      return;
    }
    // The light he is bringing home: the first far-bank one his staff takes; lost to the dark or gone, the next one.
    if (m.wisp !== null && (g.away.has(m.wisp) || this.asleep.has(m.wisp))) m.wisp = null;
    if (m.wisp === null && me.action.kind === "staff" && this.farBank(g.wisps[me.action.wisp]!.pos)) m.wisp = me.action.wisp;
    if (m.wisp === null) return;
    const w = g.wisps[m.wisp]!;
    if (Math.max(Math.abs(w.pos.x - c.x), Math.abs(w.pos.y - c.y)) <= 2 + I.near) this.impDots();
  }

  private impDots() {
    this.imp!.dots = this.game.tick;
    this.lines.push({ who: "Solenne", text: "...", player: SOLENNE_ID, thought: true, quiet: true });
  }

  /** Her watch: on him while he is over the bridge, beyond it, or bringing that light home, and through her "..."; then the boy's look, from her to him. */
  private impLooks(): { id: number; x: number; y: number }[] {
    const m = this.imp, g = this.game, I = RUN5.impatience;
    if (!m || m.done >= 0) return [];
    const me = this.rook().pos, sol = this.player(SOLENNE_ID).pos;
    if (m.dots < 0 && m.wisp === null && !this.onBridge(me) && !this.farBank(me)) return [];
    const out = [{ id: SOLENNE_ID, x: me.x, y: me.y }], k = m.dots < 0 ? -1 : g.tick - m.dots;
    if (k >= 0 && k < I.fen[0]) out.push({ id: FEN_ID, x: sol.x, y: sol.y });
    else if (k >= I.fen[0] && k < I.fen[0] + I.fen[1]) out.push({ id: FEN_ID, x: me.x, y: me.y });
    return out;
  }

  // ------------------------------------------------------------------ her one pull over the water (run 6, v4)

  /** Over the water from the fire: the straight line from the brazier to it crosses the stream. */
  private farBank(p: { x: number; y: number }) {
    return farSide(this.game.board, this.run, p);
  }

  // ------------------------------------------------------------------ run 6, v5: her warning, her sweep, the hide

  /** A far-bank cluster light's spot (the cluster's lights are the last ids), or null for any other light. */
  private clusterSpot(id: number): Pt | null {
    if (this.run !== 6) return null;
    const T = RUN6.cluster.tiles, k = id - RUN6.wisps;
    if (k < 0 || k >= T.length) return null;
    const c = this.game.board.center, [x, y] = T[k]!;
    return pt(c.x + x, c.y + y);
  }

  /** Until her sweep the cluster keeps filling: each of its lights that comes back comes back to its spot. */
  private cluster() {
    const g = this.game;
    for (const w of g.wisps) {
      const at = this.clusterSpot(w.id);
      if (!at) continue;
      if (g.away.has(w.id)) {
        this.clusterAway.add(w.id);
        continue;
      }
      if (!this.clusterAway.delete(w.id) || this.v5.sweep >= 0) continue;
      w.pos = w.prev = at;
      w.target = null;
      this.asleep.delete(w.id);
      this.rest.delete(w.id);
    }
  }

  private hideAt(): Pt {
    const c = this.game.board.center, [x, y] = RUN6.v5.hide;
    return pt(c.x + x, c.y + y);
  }

  /** At `turnAt`, every round, on the calm board: she stops and faces the exit it will use; `face` ticks on, her sweep. */
  private warning() {
    const g = this.game, V = RUN6.v5, v = this.v5;
    if (v.faced < 0 && g.tick >= V.turnAt && !this.it) v.faced = g.tick;
    if (v.faced >= 0 && v.sweep < 0 && g.tick - v.faced >= V.face) this.startSweep();
  }

  /** Her one pull over the water (R35), Ladi's "grab all visible orbs": every lit loose light on the board but the one the boy carries, all at once. */
  private startSweep() {
    const g = this.game, v = this.v5, me = this.rook();
    v.sweep = g.tick;
    for (const w of this.live()) {
      if (w.id === this.carry || w.id === v.fenWant || this.asleep.has(w.id)) continue;
      if (me.action.kind === "staff" && me.action.wisp === w.id) me.action = { kind: "idle" };
      w.holder = null;
      w.target = null;
      this.rest.delete(w.id);
      v.flight.set(w.id, { x: w.pos.x, y: w.pos.y });
    }
    this.lines.push({ who: "Solenne", text: RUN6_SWEEP_LINE, player: SOLENNE_ID, ...(voiced("Solenne", RUN6_SWEEP_LINE) ? {} : { quiet: true }) });
  }

  /** Her lights: they hang while her glove comes off, then come straight to the rim together, where each banks. */
  private sweepStep() {
    const v = this.v5, g = this.game, c = g.board.center, S = RUN6.sun;
    if (v.sweep < 0 || v.banked >= 0) return;
    for (const [id, f] of [...v.flight]) {
      const w = g.wisps[id]!;
      if (g.banks.some((b) => b.wisp === id) || g.away.has(id)) {
        v.flight.delete(id);
        v.swept.push(id);
        continue;
      }
      w.holder = null;
      w.target = null;
      w.prev = w.pos;
      if (g.board.inBankZone(w.pos) || g.tick - v.sweep < S.gloveoff) continue;
      const dx = c.x - f.x, dy = c.y - f.y, d = Math.hypot(dx, dy) || 1, k = Math.min(S.speed, Math.max(0, d - 2)) / d;
      f.x += dx * k;
      f.y += dy * k;
      let at = pt(Math.round(f.x), Math.round(f.y));
      if (g.board.tile(at) === Tile.Brazier) at = pt(Math.round(c.x - (dx / d) * 2), Math.round(c.y - (dy / d) * 2));
      w.pos = at;
    }
    if (v.flight.size || g.tick - v.sweep < S.gloveoff) return;
    v.banked = g.tick;
    // The board empty: they come back from `after` ticks on, one a tick, in the usual field.
    v.swept.forEach((id, k) => g.away.has(id) && g.away.set(id, g.tick + RUN6.v5.after + k));
  }

  /**
   * Glove on, to the boy (`walk` tiles a tick), him by the shoulder, and together to the hide (`lead`); there he drops his
   * light, and the stills (the first round). The tell starts `tellLead` ticks after she takes him, while they walk.
   */
  private toHide() {
    const g = this.game, v = this.v5, V = RUN6.v5, sol = this.player(SOLENNE_ID), fen = this.player(FEN_ID);
    if (v.banked < 0 || v.hid >= 0 || g.tick - v.banked < RUN6.sun.gloveon) return;
    // She takes him once he has the light he went for (if he went for one).
    const wants = v.fenWant !== null && v.fenWant >= 0 && this.carry === null && !g.away.has(v.fenWant);
    const hide = this.hideAt(), near = () => !wants && Math.max(Math.abs(sol.pos.x - fen.pos.x), Math.abs(sol.pos.y - fen.pos.y)) <= 1;
    sol.prev = sol.pos;
    if (v.took < 0) {
      v.pace += V.walk;
      for (; v.pace >= 1 && !near(); v.pace--) {
        if (Math.max(Math.abs(sol.pos.x - fen.pos.x), Math.abs(sol.pos.y - fen.pos.y)) <= 1) break;
        const next = this.stepOn(sol.pos, fen.pos);
        if (!next) break;
        sol.pos = next;
      }
      if (!near()) return;
      v.took = g.tick;
      v.pace = 0;
      v.tellAt = g.tick + V.tellLead;
      return;
    }
    fen.prev = fen.pos;
    v.pace += V.lead;
    for (; v.pace >= 1; v.pace--) {
      const next = this.stepOn(sol.pos, hide);
      if (!next) break;
      fen.pos = sol.pos;
      sol.pos = next;
    }
    if (this.carry !== null) {
      const w = g.wisps[this.carry]!;
      w.pos = w.prev = { ...fen.pos } as Pt;
      w.target = null;
    }
    if (sol.pos.x !== hide.x || sol.pos.y !== hide.y) return;
    v.hid = g.tick;
    // He drops the light he carries, still lit, near the hide: the first loose light near them.
    if (this.carry !== null) {
      const w = g.wisps[this.carry]!;
      w.pos = w.prev = this.ground({ x: hide.x + V.drop[0], y: hide.y + V.drop[1] });
      w.target = null;
      this.rest.delete(w.id);
      v.dropped = this.carry;
      this.carry = null;
    }
    if (this.tries === 0 && !this.stillsSpent) (this.stillsSpent = true), (this.panels = { id: "run6-tell", n: ++this.panelsN, ticks: 0 });
  }

  /**
   * The tell, from when she takes him: the nightshades pull back and go, the lights nearest its exit dim, the stream goes
   * dull. The sound at its exit `sound` ticks after the hide (after the stills, where they show), and it is in `heard` after.
   */
  private tellStep() {
    const g = this.game, v = this.v5, V = RUN6.v5, c = g.board.center, ex = RUN6_PLACE.exits[this.exit];
    if (v.tellAt < 0 || g.tick < v.tellAt) return;
    if (g.tick === v.tellAt) {
      const e = { x: c.x + ex[0], y: c.y + ex[1] }, d = (w: { pos: Pt }) => Math.hypot(w.pos.x - e.x, w.pos.y - e.y);
      v.dimmed = this.live().filter((w) => !this.asleep.has(w.id) && w.id !== this.carry).sort((a, b) => d(a) - d(b)).slice(0, V.dim).map((w) => w.id);
    }
    if (v.heardAt < 0) {
      for (const sh of this.shades) {
        const dx = sh.x - c.x, dy = sh.y - c.y, d = Math.hypot(dx, dy) || 1;
        sh.x += (dx / d) * 1.5;
        sh.y += (dy / d) * 1.5;
        sh.on = false;
      }
      // Not while the stills are up: the room does not tick then, so this is the first tick after them.
      if (v.hid >= 0 && !this.panels && g.tick >= v.hid + V.sound) (v.heardAt = g.tick), (this.shades = []);
      return;
    }
    if (!this.it && g.tick - v.heardAt >= RUN6.offspring.heard) this.comeIn();
  }

  /** In at its exit, facing in toward the fire. */
  private comeIn() {
    const c = this.game.board.center, ex = RUN6_PLACE.exits[this.exit];
    this.v5.inAt = this.game.tick;
    // `?r6=pull`: the supply closes once it is in; no light comes back (RUN6.pull).
    if (RUN6.pull.on) {
      const g = this.game;
      g.respawnPause = 1e9;
      for (const [id, t] of g.away) if (t < 1e9) g.away.set(id, 1e9);
    }
    this.it = { x: c.x + ex[0], y: c.y + ex[1], face: Math.atan2(-ex[1], -ex[0]), after: "hide", eat: -1, eaten: 0 };
  }

  /** Run 6's end: out of the hide, her glove off, and back to her place at the fire, the boy with her. True once both are there. */
  private walkHome() {
    const g = this.game, c = g.board.center, sol = this.player(SOLENNE_ID), fen = this.player(FEN_ID);
    if (this.v5.hid < 0) return true;
    if (g.tick - this.end!.at < RUN6.sun.gloveoff) return false;
    const to = pt(c.x + Math.round(RUN6.solenne[0]), c.y + Math.round(RUN6.solenne[1])), fto = pt(c.x + Math.round(RUN6.fen0[0]), c.y + Math.round(RUN6.fen0[1]));
    const a = this.stepOn(sol.pos, to), b = this.stepOn(fen.pos, fto);
    sol.prev = sol.pos;
    fen.prev = fen.pos;
    if (a) sol.pos = a;
    if (b) fen.pos = b;
    return !a && !b;
  }

  /** The boy, during her sweep: staring at her hand, then his own held out over the water. */
  private fenStill() {
    const v = this.v5, S = RUN6.sun;
    if (v.sweep < 0 || v.took >= 0) return null;
    const k = this.game.tick - v.sweep - S.gloveoff;
    return k < 0 ? null : k < S.stare ? "stare" : k < S.stare + S.reach ? "reach" : null;
  }

  /** What the two at the fire are doing, for their clips (the view falls back to idle where the cast has none). */
  private acts(): { id: number; act: string }[] {
    const g = this.game, v = this.v5, S = RUN6.sun, out: { id: number; act: string }[] = [];
    // The camp after the run: the three sit at the fire once they are at their places (Ladi, 6 Dec: that she never sits was a misunderstanding
    // of an earlier note of theirs; she sits with them while Rook says the creed). In camp 2 she gets up for her one step nearer the fire and sits again there.
    if (this.camp && this.camp.i >= 0) return [ROOK_ID, FEN_ID, ...(this.game.tick < this.camp.up ? [] : [SOLENNE_ID])].map((id) => ({ id, act: "sit" }));
    // Run 5: she stands on watch (no act: she idles on her feet); he stirs the pot (his pointing, until the cast's clip is in).
    if (this.run === 5) return [{ id: FEN_ID, act: "stir" }];
    const t = g.tick;
    const sol = this.end && v.hid >= 0 ? (t - this.end.at < S.gloveoff ? "gloveoff" : null)
      : v.eye >= 0 ? "hold"
      : v.hid >= 0 ? "hide"
      : v.took >= 0 ? "lead"
      : v.banked >= 0 ? (t - v.banked < S.gloveon ? "gloveon" : null)
      : v.sweep >= 0 ? (t - v.sweep < S.gloveoff ? "gloveoff" : "sunpull")
      : v.faced >= 0 ? "face" : null;
    if (sol && this.saved < 0) out.push({ id: SOLENNE_ID, act: sol });
    const f = this.fenStill() ?? (this.end ? null : v.hid >= 0 ? "hide" : v.took >= 0 && t - v.took < 2 ? "hood" : null);
    if (f) out.push({ id: FEN_ID, act: f });
    return out;
  }

  /** The debug menu: her warning now (she faces the exit; the rest follows as in play). */
  private sunNow() {
    if (this.v5.faced < 0 && !this.it) this.v5.faced = this.game.tick;
  }

  /**
   * None in his hand and none within `grab` at her turn: he has one lit in his hand anyway (the gameplay thread: his dropped
   * light is the run's real threat, so every round has it). One out of play first, then a dark one, then the nearest loose one.
   */
  private fenGift(): number {
    const g = this.game, b = g.board, me = this.player(FEN_ID).pos, d = (w: { pos: Pt }) => Math.hypot(w.pos.x - me.x, w.pos.y - me.y);
    const pick =
      g.wisps.find((w) => g.away.has(w.id)) ??
      this.live().filter((w) => this.asleep.has(w.id) && w.holder === null).sort((a, z) => d(a) - d(z))[0] ??
      this.live().filter((w) => w.holder === null && !this.inFlight(w.id) && !b.inBankZone(w.pos)).sort((a, z) => d(a) - d(z))[0];
    if (!pick) return -1;
    g.away.delete(pick.id);
    this.asleep.delete(pick.id);
    this.rest.delete(pick.id);
    this.flown.delete(pick.id);
    pick.holder = null;
    pick.target = null;
    pick.pos = pick.prev = { ...me } as Pt;
    this.carry = pick.id;
    return pick.id;
  }

  /** Fen, by himself: to his patch in the reeds, the nearest lit loose light within reach of him there, and carry it to the fire's west rim, slowly. */
  private fen() {
    const g = this.game, F = RUN6.fen, P = RUN6_PLACE, c = g.board.center, me = this.player(FEN_ID);
    // v5: once she has him by the shoulder, he walks with her (toHide). From her turn to the exit he comes to meet her
    // halfway, his light still with him (he is watching her anyway; the gameplay thread, to shorten the wait).
    const v = this.v5;
    if (v.took >= 0) return;
    if (v.faced >= 0) {
      const sol = this.player(SOLENNE_ID).pos;
      // His light: the one he carries, else the nearest lit light, which he goes and takes first (her sweep leaves it him and
      // Rook can't pull it). It is the one he drops at the hide. He keeps off the rim, so it never banks in his hands.
      const b = g.board, d = (w: { pos: Pt }) => Math.hypot(w.pos.x - me.pos.x, w.pos.y - me.pos.y);
      if (v.fenWant === null)
        v.fenWant = this.carry ?? this.live().filter((w) => !this.asleep.has(w.id) && w.holder === null && !this.inFlight(w.id) && !b.inBankZone(w.pos) && !farSide(b, 6, w.pos) && d(w) <= RUN6.v5.grab).sort((a, z) => d(a) - d(z))[0]?.id ?? this.fenGift();
      const want = v.fenWant >= 0 && this.carry === null && !g.away.has(v.fenWant) ? g.wisps[v.fenWant]! : null;
      if (want && Math.max(Math.abs(want.pos.x - me.pos.x), Math.abs(want.pos.y - me.pos.y)) <= 1) (this.carry = want.id), this.rest.delete(want.id);
      const meet = () => {
        let q = this.ground({ x: (me.pos.x + sol.x) / 2, y: (me.pos.y + sol.y) / 2 });
        for (let k = 0; k < 8 && b.inBankZone(q); k++) q = this.stepOn(q, me.pos) ?? me.pos;
        return q;
      };
      const goal = this.carry === null && want ? want.pos : (v.meet ??= meet());
      me.prev = me.pos;
      v.fenPace += RUN6.v5.meet;
      for (; v.fenPace >= 1; v.fenPace--) {
        const next = this.stepOn(me.pos, goal);
        // `?r6=pull`: his way to his light is across the fire's rim, where he never steps: he picks again (a stall the rework's extra lights turned up on one seed).
        if (RUN6.pull.on && this.carry === null && want && (!next || b.inBankZone(next))) v.fenWant = null;
        if (!next || b.inBankZone(next) || (this.carry !== null && Math.max(Math.abs(me.pos.x - sol.x), Math.abs(me.pos.y - sol.y)) <= 1)) break;
        me.pos = next;
      }
      if (this.carry !== null) {
        const w = g.wisps[this.carry]!;
        w.pos = w.prev = { ...me.pos } as Pt;
        w.target = null;
      }
      return;
    }
    if (g.tick < this.fenNext || this.fenStill()) return;
    this.fenNext = g.tick + Math.max(1, Math.round(1 / F.speed));
    const at = (x: number, y: number) => pt(c.x + x, c.y + y);
    let to: Pt;
    if (this.carry !== null) {
      const end = P.fenRoute[P.fenRoute.length - 1]!;
      to = at(end[0], end[1]);
    } else {
      const free = this.live().filter((w) => !this.asleep.has(w.id) && w.holder === null && w.target === null && !(this.it?.after === String(w.id)) && !this.inFlight(w.id) && Math.hypot(w.pos.x - me.pos.x, w.pos.y - me.pos.y) <= F.near);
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

  /** What it can go for: him while the shard is open; else the nearest loose lit light, or the fire while it is big or just fed (drawn on by `draw`); else her, in the hide. */
  private choose(): { key: string; at: { x: number; y: number } } {
    const g = this.game, it = this.it!, me = this.rook().pos, c = g.board.center, O = RUN6.offspring;
    if (this.seen()) return { key: "rook", at: me };
    const food: { key: string; at: { x: number; y: number } }[] = [];
    for (const w of this.live()) if (!this.asleep.has(w.id) && !this.inFlight(w.id)) food.push({ key: w.id === this.carry ? "fen" : String(w.id), at: w.pos });
    const banks = g.scores[0]!, big = banks >= O.big;
    // `?r6=pull`: the canon order (the gameplay thread, 31 Dec 9:58 AM; Ladi: a lit loose light it can see is always food): the
    // nearest lit loose light it can see comes before the fire, however near or big the fire is.
    if (RUN6.pull.on) {
      const at = pt(Math.round(it.x), Math.round(it.y)), seen = food.filter((f) => g.board.canSee(at, pt(Math.round(f.at.x), Math.round(f.at.y))));
      // It keeps to the light it is after for as long as that light is lit and loose, seen or not (two lights either side, or going in
      // and out of its sight, had it turning between them for good; the gameplay thread, 31 Dec 10:17 AM).
      const kept = food.find((f) => f.key === it.after);
      if (kept) return kept;
      const next = seen.sort((a, b) => Math.hypot(a.at.x - it.x, a.at.y - it.y) - Math.hypot(b.at.x - it.x, b.at.y - it.y))[0];
      // The opening move's hint, the first time it turns for the light the boy dropped.
      if (next && this.v5.dropped !== null && next.key === String(this.v5.dropped)) this.pullHint("boy");
      if (next) return next;
    }
    if (banks > 0 && (g.tick - this.fed < O.flare || big)) food.push({ key: "brazier", at: c });
    if (!food.length) return { key: "hide", at: this.hideAt() };
    // `?r6=pull`: the big fire's draw is its own dial (RUN6.pull.draw).
    const draw = RUN6.pull.on ? RUN6.pull.draw : O.draw;
    const gap = (f: (typeof food)[number]) => Math.hypot(f.at.x - it.x, f.at.y - it.y) - (f.key === "brazier" ? O.reachBrazier + (big ? draw : 0) : 0);
    return food.sort((a, b) => gap(a) - gap(b))[0]!;
  }

  /** What it is going for, for the bots. */
  private target(): "hide" | "fire" | "light" | "rook" | null {
    const it = this.it, a = it?.after;
    if (!it || this.v5.bolt >= 0 || a == null) return null;
    return a === "hide" || a === "rook" ? a : a === "brazier" ? "fire" : "light";
  }

  /** Turns it toward `want` (radians) by at most `offspring.turn`; how far off it still is after (radians). */
  private turnIt(it: It, want: number) {
    // `?r6=pull`: its turn with the wound open (RUN6.pull.turn; its usual turn unless the gameplay thread sets one).
    const T = ((RUN6.pull.on && this.v5.wound ? RUN6.pull.turn : RUN6.offspring.turn) * Math.PI) / 180, d = wrap(want - it.face);
    if (Math.abs(d) <= T) return (it.face = want), 0;
    it.face = wrap(it.face + Math.sign(d) * T);
    return Math.abs(d) - T;
  }

  /** On toward `goal` along the ground (round the water, over the arch), `speed` tiles; on the spot first while its way is more than `moveArc` off its face (R3). */
  private goIt(it: It, goal: { x: number; y: number }, speed: number, reach: number) {
    const target = this.ground(goal), here = pt(Math.round(it.x), Math.round(it.y));
    const first = this.stepOn(here, target) ?? target;
    let hx = first.x - it.x, hy = first.y - it.y;
    if (Math.hypot(hx, hy) < 0.3) (hx = goal.x - it.x), (hy = goal.y - it.y);
    if (Math.hypot(hx, hy) < 0.01) return;
    if (this.turnIt(it, Math.atan2(hy, hx)) > (RUN6.offspring.moveArc * Math.PI) / 180) return;
    let left = speed;
    for (let k = 0; k < 4 && left > 0.01; k++) {
      const at = pt(Math.round(it.x), Math.round(it.y)), next = this.stepOn(at, target) ?? target;
      const dx = next.x - it.x, dy = next.y - it.y, dd = Math.hypot(dx, dy);
      if (dd < 0.01) break;
      const m = Math.min(left, dd);
      it.x += (dx / dd) * m;
      it.y += (dy / dd) * m;
      left -= m;
      if (Math.hypot(goal.x - it.x, goal.y - it.y) <= reach) break;
    }
  }

  private offspring() {
    const it = this.it;
    if (!it) return;
    const g = this.game, O = RUN6.offspring, V = RUN6.v5, K = RUN6.strike, v = this.v5, c = g.board.center, hide = this.hideAt();
    // She holds its eye (her memory, as in run 4): it stands; then the round is lost.
    if (v.eye >= 0) {
      if (g.tick - v.eye >= V.eye) this.lose(v.caught ? "rook" : "hide");
      return;
    }
    // Its leap under way: along the line, facing where it lands; down, its eye already turned on him.
    if (v.leap) return this.stepLeap(it);
    // Gathering itself to leap: it faces him; covering the shard calls it off.
    if (v.gather >= 0) return this.gather(it);
    // Just landed: it stands; then (by him) its eye starts to turn.
    if (v.rest >= 0) {
      if (g.tick < v.rest) return;
      v.rest = -1;
      if (v.restLook && this.seen()) v.look = RUN6.eye.ticks;
    }
    // Its eye on him (run 4's, harsher: RUN6.eye): it stands and stares; covering the shard lets him go.
    if (v.look > 0 || v.gaze > 0) {
      this.stare(it);
      v.spin = v.eye >= 0 || !this.seen() ? 0 : v.spin + 1;
      return this.spun(it);
    }
    // Three tears: back out the way it came, slowly; out, the win.
    if (v.bolt >= 0) {
      const ex = RUN6_PLACE.exits[this.exit], out = { x: c.x + ex[0], y: c.y + ex[1] };
      it.after = null;
      if (Math.hypot(out.x - it.x, out.y - it.y) <= 1) return this.full();
      return this.goIt(it, out, K.bolt, 0.5);
    }
    // In: its whole body to the hide first, and it holds there.
    if (v.looked < 0) {
      it.after = "hide";
      if (this.turnIt(it, Math.atan2(hide.y - it.y, hide.x - it.x)) <= 0.001) v.looked = g.tick;
      return;
    }
    if (g.tick - v.looked < V.look) return;
    // Eating: it stays where it is until it has finished; the shard opened turns it from its food.
    if (it.eat >= 0 && this.seen()) (it.eat = -1), (it.after = null);
    if (it.eat >= 0) {
      if (g.tick < it.eat) return;
      it.eat = -1;
      // A light eaten puts one back in it, never past what it came with (RUN6.pull).
      if (RUN6.pull.on && it.after !== null && it.after !== "rook" && it.after !== "hide") (v.carry = Math.min(RUN6.pull.carry, v.carry + 1)), (v.tears = RUN6.pull.carry - v.carry);
      // `?r6=pull`: the fire paid at the drink's start (above), so not again here.
      if (it.after === "brazier") RUN6.pull.on || (g.scores[0] = Math.max(0, g.scores[0]! - 1));
      else if (it.after !== null && it.after !== "rook" && it.after !== "fen" && it.after !== "hide") {
        const id = Number(it.after), w = g.wisps[id];
        if (w && !g.away.has(id)) {
          g.away.set(id, RUN6.pull.on ? 1e9 : g.tick + RUN6.respawnPause);
          w.holder = null;
          const me = this.rook();
          if (me.action.kind === "staff" && me.action.wisp === id) me.action = { kind: "idle" };
        }
      }
      it.eaten++;
      it.after = null;
    }
    const goal = this.choose();
    it.after = goal.key;
    const E = RUN6.eye;
    const reach = (goal.key === "brazier" ? O.reachBrazier : goal.key === "rook" ? E.range : O.reach) + O.size / 2;
    const d = Math.hypot(goal.at.x - it.x, goal.at.y - it.y);
    // Near enough, and turned to him within `aim`: its eye starts to turn (run 4's eye, in place of the touch).
    if (goal.key === "rook" && d <= reach) {
      if (this.turnIt(it, Math.atan2(goal.at.y - it.y, goal.at.x - it.x)) <= (E.aim * Math.PI) / 180) v.look = E.ticks;
      v.spin++;
      return this.spun(it);
    }
    v.spin = 0;
    if (d <= reach) {
      if (goal.key === "fen") return this.save();
      // At the hide, or food by it: it turns to her, and she holds its eye.
      if (goal.key === "hide" || Math.hypot(goal.at.x - hide.x, goal.at.y - hide.y) <= V.hideNear) {
        it.face = Math.atan2(hide.y - it.y, hide.x - it.x);
        it.after = "hide";
        v.eye = g.tick;
        return;
      }
      it.face = Math.atan2(goal.at.y - it.y, goal.at.x - it.x);
      it.eat = g.tick + (goal.key === "brazier" ? O.eatBanked : O.eatLoose);
      if (RUN6.pull.on && goal.key === "brazier") {
        // The fire pays first and it is paid last (the gameplay thread, 31 Dec 10:17 AM): one light leaves the fire on the drink's
        // first tick (the gold mote), and reaches it only at the drink's end; a strike before then puts the mote out. So no strike
        // at the fire is free, and a full drink costs the fire one, as it always did.
        g.scores[0] = Math.max(0, g.scores[0]! - 1);
        v.sip = { tick: g.tick, x: c.x, y: c.y };
        if (!this.shard) this.pullHint("drink");
      }
      return;
    }
    // Faster the more it has eaten (offspring.slow to offspring.speed; Ladi may want it faster after play).
    // `?r6=pull`: Ladi's step and limit (RUN6.pull), never past `cap` of his pace.
    const pace = RUN6.pull.on ? Math.min(RUN6.pull.cap, RUN6.pull.start + RUN6.pull.step * it.eaten) : O.slow + ((O.speed - O.slow) * Math.min(it.eaten, O.full)) / O.full;
    this.goIt(it, goal.at, pace, reach);
  }

  /**
   * Its eye (run 4's, OFFSPRING.eye, with RUN6.eye's numbers): it turns over `ticks` while it stands and follows him
   * `track` degrees a tick; once turned, its gaze holds `hold` more ticks, sweeping after him `sweep` a tick. On any of
   * those ticks, with the shard still open and him within `cone` degrees of its face and `range` + `slack` tiles of its
   * front, he is caught: she holds its eye, and the round is lost. The shard covered first, the eye lets go.
   */
  private stare(it: It) {
    const g = this.game, E = RUN6.eye, v = this.v5, me = this.rook().pos, size = RUN6.offspring.size;
    if (!this.seen()) return void (v.look = v.gaze = 0);
    const tn = ((v.look > 0 ? E.track : E.sweep) * Math.PI) / 180;
    const turned = v.look > 0 ? --v.look === 0 : true;
    if (v.look === 0 && turned) {
      if (v.gaze === 0) v.gaze = E.hold + 1;
      v.gaze--;
      const off = wrap(Math.atan2(me.y - it.y, me.x - it.x) - it.face), d = Math.hypot(me.x - it.x, me.y - it.y) - size / 2;
      if (Math.abs(off) <= (E.cone * Math.PI) / 180 && d <= E.range + E.slack) {
        v.look = v.gaze = 0;
        v.caught = true;
        v.eye = g.tick;
        it.after = "rook";
        this.rook().action = { kind: "idle" };
        return;
      }
    }
    if (v.look > 0 || v.gaze > 0) {
      const dd = wrap(Math.atan2(me.y - it.y, me.x - it.x) - it.face);
      it.face = wrap(it.face + (Math.abs(dd) <= tn ? dd : Math.sign(dd) * tn));
    }
  }

  /** Turning after him `leap.spin` ticks in a row: it stops, and gathers itself to leap (RUN6.leap). */
  private spun(it: It) {
    const v = this.v5;
    if (!RUN6.leap.on || v.spin < RUN6.leap.spin || v.eye >= 0 || !this.seen()) return;
    // Run 4's rule: no leap of its own with its wound open (RUN6.pull).
    if (RUN6.pull.on && v.wound) return;
    v.spin = 0;
    v.look = v.gaze = 0;
    v.gather = this.game.tick + RUN6.leap.tell;
    it.after = "rook";
  }

  /** The leap's tell: facing him for `tell` ticks, then away, landing its edge `land` short of him on dry ground (not by the hide). */
  private gather(it: It) {
    const g = this.game, v = this.v5, L = RUN6.leap, O = RUN6.offspring, me = this.rook().pos, b = g.board, hide = this.hideAt();
    if (!this.seen() && !v.forced) return void ((v.gather = -1), (v.spin = 0));
    this.turnIt(it, Math.atan2(me.y - it.y, me.x - it.x));
    if (g.tick < v.gather) return;
    v.gather = -1;
    // Torn, it leaps far from him (run 4's bolt), the farthest such spot it can find; else its own leap, to land by him.
    const far = v.forced && RUN6.strike.far > 0;
    v.forced = false;
    v.spin = 0;
    const base = Math.atan2(it.y - me.y, it.x - me.x);
    const radii = far ? [RUN6.strike.far, RUN6.strike.far - 2, RUN6.strike.far - 4].filter((r) => r > O.size / 2 + L.land) : [];
    // Half the time (`strike.wide`) the far leap is a very far one: to the dry ground farthest from him that he could walk to (Ladi, 5 Dec).
    if (far && this.rand() < RUN6.strike.wide) {
      const spots: { q: Pt; d: number }[] = [];
      for (let y = 0; y < b.height; y++)
        for (let x = 0; x < b.width; x++) {
          const q = pt(x, y), d = Math.hypot(x - me.x, y - me.y);
          if (d <= RUN6.strike.far || !b.passable(q, Mover.Walker) || b.tile(q) === Tile.Water || Math.hypot(x - hide.x, y - hide.y) <= RUN6.v5.hideNear) continue;
          spots.push({ q, d });
        }
      spots.sort((x, y) => y.d - x.d);
      const to = spots.slice(0, 40).find((s) => b.walkPath(me, s.q).length > 0)?.q;
      if (to) {
        it.eat = -1;
        v.leap = { from: { x: it.x, y: it.y }, to: { x: to.x, y: to.y }, t0: g.tick, ticks: Math.max(1, L.ticks + RUN6.strike.wideTicks), far: true as const, wide: true as const };
        return;
      }
    }
    for (const R of [...radii, O.size / 2 + L.land]) {
      const away = R > O.size / 2 + L.land;
      for (const da of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
        const to = { x: me.x + Math.cos(base + da) * R, y: me.y + Math.sin(base + da) * R }, q = pt(Math.round(to.x), Math.round(to.y));
        if (!b.inside(q) || !b.passable(q, Mover.Walker) || b.tile(q) === Tile.Water) continue;
        if (Math.hypot(to.x - hide.x, to.y - hide.y) <= RUN6.v5.hideNear) continue;
        it.eat = -1;
        v.leap = { from: { x: it.x, y: it.y }, to, t0: g.tick, ticks: Math.max(1, L.ticks), ...(away ? { far: true as const } : {}) };
        return;
      }
    }
  }

  /** A leap under way; landed, it faces him and its eye starts to turn (the charge: Ladi, no catch the moment it lands). */
  private stepLeap(it: It) {
    const g = this.game, v = this.v5, L = v.leap!, me = this.rook().pos, k = Math.min(1, (g.tick - L.t0) / L.ticks);
    it.x = L.from.x + (L.to.x - L.from.x) * k;
    it.y = L.from.y + (L.to.y - L.from.y) * k;
    it.face = Math.atan2(L.to.y - L.from.y, L.to.x - L.from.x);
    if (k < 1) return;
    v.leap = null;
    it.face = Math.atan2(me.y - it.y, me.x - it.x);
    it.after = "rook";
    // Down, it stands a moment: after a far leap for `strike.away` and no eye; by him for `leap.rest`, and then its eye turns.
    const rest = Math.max(0, Math.round(L.far ? (RUN6.pull.on ? RUN6.pull.away : RUN6.strike.away) : RUN6.leap.rest));
    if (rest > 0) (v.rest = g.tick + rest), (v.restLook = !L.far);
    else if (!L.far && this.seen()) v.look = RUN6.eye.ticks;
  }

  /** Where to strike, for the ring on its back: 0 none; 1 the shard is out and he is in reach but not behind it; 2 a strike would land now. */
  private ring(): 0 | 1 | 2 {
    const it = this.it, v = this.v5, K = RUN6.strike;
    if (this.run === 6 && RUN6.pull.on) return this.pullRing();
    if (this.run !== 6 || !it || !this.shard || v.struck || v.bolt >= 0 || v.eye >= 0 || v.leap) return 0;
    const me = this.rook().pos, d = Math.hypot(me.x - it.x, me.y - it.y), off = wrap(Math.atan2(me.y - it.y, me.x - it.x) - it.face);
    if (d > K.near + RUN6.offspring.size / 2) return 0;
    // Just torn: nothing lands again yet.
    if (v.torn && this.game.tick - v.torn.tick < K.again) return 1;
    return Math.abs(off) < (K.behind * Math.PI) / 180 ? 1 : 2;
  }

  // ------------------------------------------------------------------ `?r6=pull` (RUN6.pull)

  /** His distance from its back edge, and how far round from its face he stands (radians, 0 in front). */
  private fromBack() {
    const it = this.it!, me = this.rook().pos, half = RUN6.offspring.size / 2;
    const bx = it.x - Math.cos(it.face) * half, by = it.y - Math.sin(it.face) * half;
    return { d: Math.hypot(me.x - bx, me.y - by), off: Math.abs(wrap(Math.atan2(me.y - it.y, me.x - it.x) - it.face)) };
  }

  /** The strike: the shard opened in its back half, in reach of its back edge, while it eats. Its meal breaks (it turns on him) and run 4's loose wound opens. */
  /** The story thread's placeholder hints (drafts for Ladi), each once a round. */
  private pullHint(k: keyof typeof RUN6_PULL_HINTS) {
    const v = this.v5;
    if (v.hinted.includes(k)) return;
    v.hinted.push(k);
    this.lines.push({ who: "Hint", text: RUN6_PULL_HINTS[k], player: ROOK_ID, thought: true, quiet: true, draft: true });
  }

  private pullStrike() {
    const it = this.it, v = this.v5, P = RUN6.pull, g = this.game;
    if (!it || it.eat < 0 || v.wound || v.bolt >= 0 || v.eye >= 0 || v.leap || v.gather >= 0) return;
    // Its back opens only while it drinks at the fire (RUN6.pull.fire).
    const atFire = it.after === "brazier";
    if (!atFire && RUN6.pull.loose <= 0) return;
    const f = this.fromBack();
    if (f.off < (P.behind * Math.PI) / 180 || f.d > P.reach) return;
    v.wound = true;
    // The fire's drink allows `tears`; a loose meal `loose` (the story thread's middle way, a dial).
    v.woundMax = atFire ? P.tears : P.loose;
    v.woundTorn = 0;
    v.pulling = 0;
    v.look = v.gaze = v.spin = 0;
    v.gather = -1;
    v.forced = false;
    v.strikes.push({ d: Math.round(f.d * 10) / 10, off: Math.round((f.off * 180) / Math.PI), torn: 0 });
    // Her light lands on its open back (the story thread's condition): the flash where its back is.
    const back = RUN6.offspring.size * 0.4;
    v.torn = { tick: g.tick, x: it.x - Math.cos(it.face) * back, y: it.y - Math.sin(it.face) * back };
    it.eat = -1;
    it.after = "rook";
  }

  /** A tap on its back with the wound open and the shard out, in reach: a pull (run 4's, `pull` ticks a light). */
  private pullHit() {
    const v = this.v5;
    if (!this.it || !v.wound || !this.shard || v.pulling > 0 || this.fromBack().d > RUN6.pull.reach) return;
    v.pulling = RUN6.pull.pull;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
  }

  /** For the ring on its back: 2 a pull would take hold now; 1 the wound is open but he is out of reach, or it eats and he is behind it in reach with the shard shut (show it to strike); 0 none. */
  private pullRing(): 0 | 1 | 2 {
    const it = this.it, v = this.v5, P = RUN6.pull;
    if (this.run !== 6 || !it || v.bolt >= 0 || v.eye >= 0 || v.leap) return 0;
    const f = this.fromBack();
    if (v.wound) return this.shard && f.d <= P.reach ? 2 : 1;
    return !this.shard && it.eat >= 0 && (P.loose > 0 || it.after === "brazier") && f.off >= (P.behind * Math.PI) / 180 && f.d <= P.reach ? 1 : 0;
  }

  /** A pull under way: done, one light torn out of it. */
  private pullStep() {
    const v = this.v5;
    if (v.pulling <= 0) return;
    if (!v.wound || !this.shard || !this.it) return void (v.pulling = 0);
    if (--v.pulling === 0) this.tearOut();
  }

  /** One light out of the wound: it settles by him, lit, a heavy light of this board. Three torn shuts the wound; empty, it bolts. */
  private tearOut() {
    const g = this.game, it = this.it!, v = this.v5, P = RUN6.pull, b = g.board, me = this.rook().pos;
    const id = [...g.away].filter(([, t]) => t >= 1e9).map(([i]) => i).find((i) => i !== this.carry);
    if (id === undefined) return;
    let at: Pt | null = null;
    // A pulled light comes to the one pulling (the gameplay thread, 31 Dec 10:03 AM): it settles a tile or two off him, not
    // flung (run 4's fling stays in run 4). Never on another light; room round it for its body where there is any.
    const by = () => {
      const a = this.rand() * 2 * Math.PI, d = 1 + this.rand();
      return pt(Math.round(me.x + Math.cos(a) * d), Math.round(me.y + Math.sin(a) * d));
    };
    for (let k = 0; k < 80 && !at; k++) {
      const q = by(), loose = k >= 40;
      if (q.x === me.x && q.y === me.y) continue;
      // Never into the fire's rim: a light landing there would bank itself (never-banks fed the fire that way for 30 minutes).
      if (!b.inside(q) || !b.passable(q, Mover.Walker) || b.tile(q) === Tile.Water || b.inBankZone(q)) continue;
      // Room round it for its body, so it can reach the light to eat it back (a light it can't reach stalls the round: the supply is closed).
      let room = !loose;
      for (let dy = -2; dy <= 2 && room; dy++) for (let dx = -2; dx <= 2 && room; dx++) { const r = pt(q.x + dx, q.y + dy); if (!b.inside(r) || !b.passable(r, Mover.Walker) || b.tile(r) === Tile.Water) room = false; }
      if (!room && !loose) continue;
      if (this.live().some((w) => w.pos.x === q.x && w.pos.y === q.y)) continue;
      at = q;
    }
    if (!at) at = pt(Math.round(me.x), Math.round(me.y));
    const w = g.wisps[id]!;
    g.away.delete(id);
    w.pos = w.prev = at;
    (w.target = null), (w.holder = null);
    this.asleep.delete(id);
    v.carry--;
    v.tears = P.carry - v.carry;
    v.woundTorn++;
    v.strikes[v.strikes.length - 1]!.torn++;
    this.pullHint("torn");
    const back = RUN6.offspring.size * 0.4;
    v.torn = { tick: g.tick, x: it.x - Math.cos(it.face) * back, y: it.y - Math.sin(it.face) * back };
    if (v.carry <= 0) return void ((v.wound = false), (v.pulling = 0), (v.bolt = g.tick), (v.look = v.gaze = 0), (v.gather = -1));
    if (v.woundTorn >= v.woundMax) this.shutWound();
  }

  /** The wound shuts (three torn, or he covered): it leaps far, whatever the shard (the strike's far leap). */
  private shutWound() {
    const v = this.v5;
    v.wound = false;
    v.pulling = 0;
    v.woundTorn = 0;
    if (v.bolt >= 0 || v.eye >= 0 || !this.it) return;
    v.look = v.gaze = v.spin = 0;
    v.gather = this.game.tick + RUN6.leap.tell;
    v.forced = true;
  }

  /** He opened the shard (or tapped its back with it open) behind it, near its back edge: a strike, one each opening. After `strike.tears` it bolts; after every second one before that it leaps. */
  strike() {
    if (this.run === 6 && RUN6.pull.on) return this.pullHit();
    const it = this.it, v = this.v5, K = RUN6.strike, g = this.game;
    if (this.run !== 6 || !it || !this.shard || v.struck || v.bolt >= 0 || v.eye >= 0 || v.leap) return;
    if (this.ring() !== 2) return;
    v.struck = true;
    v.tears++;
    v.look = v.gaze = v.spin = 0;
    v.gather = -1;
    v.forced = false;
    const back = RUN6.offspring.size * 0.4;
    v.torn = { tick: g.tick, x: it.x - Math.cos(it.face) * back, y: it.y - Math.sin(it.face) * back };
    it.eat = -1;
    it.after = "rook";
    // Torn, it whips round on him: he is in front of it now, and has to get behind it again.
    if (v.tears < K.tears) it.face = Math.atan2(this.rook().pos.y - it.y, this.rook().pos.x - it.x);
    if (v.tears >= K.tears) v.bolt = g.tick;
    // Every second tear short of the last: it leaps (its tell first), shard out or not.
    else if (RUN6.leap.on && K.leapEvery > 0 && v.tears % K.leapEvery === 0) (v.gather = g.tick + RUN6.leap.tell), (v.forced = true);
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

  /** Run 5, twelve: the fire is lit. Run 6, it is driven off: what fire is left is camp 2's. Then quiet a moment before the camp. */
  private full() {
    const g = this.game;
    this.end = { at: g.tick };
    this.it = null;
    this.rook().action = { kind: "idle" };
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    this.carry = null;
    this.broadcast();
  }

  // ------------------------------------------------------------------ the camp

  private camp: { i: number; until: number; from: number; looks: Map<number, "fire" | "rook" | "her" | "fen" | "away">; fen: boolean; her: boolean; /** She is up for her step nearer the fire until this tick (camp 2), or -1. */ up: number } | null = null;
  /** One tick of the camp after the run (CAMPS): Rook to his place by the fire, then its steps in order. True once it is over. */
  private campStep() {
    const g = this.game, R = this.R, c = g.board.center, steps = this.run === 5 ? CAMPS.camp1 : CAMPS.camp2;
    const ids = { rook: ROOK_ID, her: SOLENNE_ID, fen: FEN_ID };
    if (!this.camp) {
      this.camp = { i: -1, until: -1, from: g.tick, looks: new Map(), fen: false, her: false, up: -1 };
      // Everyone to their seat by the fire (CAMPS.seats).
      for (const k of ["rook", "her", "fen"] as const) g.command(ids[k], { action: { kind: "walk", to: pt(c.x + Math.round(CAMPS.seats[k][0]), c.y + Math.round(CAMPS.seats[k][1])) } });
    }
    const C = this.camp;
    if (C.i < 0) {
      if ([ROOK_ID, SOLENNE_ID, FEN_ID].some((id) => this.player(id).action.kind === "walk") && g.tick - C.from < CAMPS.gather) return false;
      (C.i = 0), (C.until = g.tick);
    }
    if (g.tick < C.until) return false;
    const st = steps[C.i];
    if (!st) return true;
    C.i++;
    for (const l of st.look ?? []) C.looks.set(ids[l.who], l.at);
    if (st.panels) this.panels = { id: st.panels, n: ++this.panelsN, ticks: 0 };
    if (st.name === "fen") C.fen = true;
    if (st.name === "her") C.her = true;
    if (st.step) {
      // Her one step nearer the fire.
      const sol = this.player(SOLENNE_ID), a = this.stepOn(sol.pos, pt(c.x, c.y));
      sol.prev = sol.pos;
      if (a && Math.max(Math.abs(a.x - c.x), Math.abs(a.y - c.y)) > 1) sol.pos = a;
    }
    let sec = st.wait ?? 0;
    if (st.say) {
      const y = st.say;
      const has = voiced(y.who, y.text);
      this.lines.push({ who: y.who, text: y.text, player: ids[y.who === "Rook" ? "rook" : y.who === "Fen" ? "fen" : "her"], ...(y.thought ? { thought: true as const, ...(has ? { aloud: true as const } : {}) } : {}), ...(has ? {} : { quiet: true as const }), ...(y.draft ? { draft: true as const } : {}) });
      // A voiced line holds for its clip.
      sec += Math.max(CAMPS.lineSec + y.text.length * CAMPS.perChar, has ? VOICE_SECONDS[`${y.who}|${y.text}`]! + CAMPS.afterClip : 0);
    }
    C.until = g.tick + Math.max(1, Math.ceil((sec * 1000) / TICK_MS));
    // She is on her feet for the step and sits again where it leaves her, before the names (the story thread's draft, 6 Dec: seated and still from then on).
    if (st.step) C.up = C.until - 1;
    return false;
  }
  /** Where each head is turned in the camp, as the view's looks. */
  private campLooks(): { id: number; x: number; y: number }[] {
    if (!this.camp) return [];
    const c = this.game.board.center, at = (id: number) => this.player(id).pos;
    return [...this.camp.looks].map(([id, to]) => {
      if (to === "fire") return { id, x: c.x, y: c.y };
      if (to === "away" && id === SOLENNE_ID) return { id, x: at(id).x + CAMPS.herAway[0] * CAMPS.away, y: at(id).y + CAMPS.herAway[1] * CAMPS.away };
      if (to === "away") return { id, x: at(id).x + (at(id).x - c.x) * CAMPS.away, y: at(id).y + (at(id).y - c.y) * CAMPS.away };
      const q = at(to === "rook" ? ROOK_ID : to === "her" ? SOLENNE_ID : FEN_ID);
      return { id, x: q.x, y: q.y };
    });
  }

  /** The debug menu's actions. "come" (run 6) brings the offspring in now; "sun" (run 6) starts her warning now. */
  debug(cmd: "restart" | "win" | "lose" | "come" | "sun") {
    this.recorder?.debug(cmd);
    if (cmd === "restart") (this.tries++, this.round());
    else if (cmd === "win") {
      if (this.run === 5) this.game.scores[0] = this.R.banks;
      this.full();
    } else if (cmd === "lose" && this.playing()) this.lose("glass");
    else if (cmd === "sun" && this.run === 6 && this.playing()) this.sunNow();
    else if (cmd === "sun" && this.run === 5 && this.playing() && !this.imp) {
      this.imp = { at: this.game.tick, wisp: null, dots: -1, done: -1 };
      this.impSpent = true;
      this.impDots();
    }
    else if (cmd === "come" && this.run === 6 && !this.it && this.playing()) this.comeIn();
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
      // Run 6's tell: the lights nearest its exit dim.
      if (this.v5.tellAt >= 0 && this.game.tick >= this.v5.tellAt && this.v5.dimmed.includes(w.id)) w.dim = Math.max(w.dim ?? 0, 0.6);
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
      lit: e && this.run === 5 ? R.fire.full : run5Fire(banks, R),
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
    const g = this.game, me = this.rook().pos, c = g.board.center, R = this.R, O = RUN6.offspring, v = this.v5;
    // Fen turns to the nearest light he can see (in run 6, the way he walks); Solenne keeps her watch (run 5, east over the broken wall; run 6, on the boy).
    const fen = this.player(FEN_ID).pos, sol = this.player(SOLENNE_ID).pos;
    const lit = this.live().filter((w) => !this.asleep.has(w.id) && w.id !== this.carry);
    const nearest = lit.sort((a, b) => Math.hypot(a.pos.x - fen.x, a.pos.y - fen.y) - Math.hypot(b.pos.x - fen.x, b.pos.y - fen.y))[0];
    const it = this.it, ex = RUN6_PLACE.exits[this.exit], exit = { x: c.x + ex[0], y: c.y + ex[1] }, fenAt = this.fenStill();
    const lead = [...v.flight.keys()][0];
    const cl = RUN6.cluster.tiles[0]!;
    const t = g.tick;
    // Run 6, v5: where she looks. Her warning, the exit; her sweep, the first light in flight; then the fire; in the hide, it (or the road it will come by).
    const solLook = this.run === 5 ? { x: c.x + RUN5.watch[0], y: c.y + RUN5.watch[1] }
      : it && (this.saved >= 0 || v.eye >= 0 || v.hid >= 0) && !this.end ? { x: it.x, y: it.y }
      : v.hid >= 0 && !this.end ? exit
      : lead !== undefined ? { ...g.wisps[lead]!.pos }
      : v.banked >= 0 && t - v.banked < RUN6.sun.gloveon ? { x: c.x, y: c.y }
      : v.faced >= 0 && v.sweep < 0 ? exit
      : this.end ? { x: c.x, y: c.y } : { x: fen.x, y: fen.y };
    const warn = this.run === 6 && v.faced >= 0 && v.sweep < 0;
    return {
      run: this.run,
      left: this.run === 6 ? R.glass : Math.max(0, R.glass - g.tick),
      of: R.glass,
      half: this.run === 6 ? -1 : this.end ? RUN5.dusk.end : duskHalf(g.tick),
      road: { ...RUN5.road },
      rim: RUN5.dusk.rim,
      ...(this.run === 6 ? { zones: RUN6_PLACE.zones.map((z) => [...z] as [number, number, number, number]) } : {}),
      shard: { shown: this.shard, glow: +this.glowNow().toFixed(2), of: 1 },
      ...(R.heavy.all > 0 ? { heavy: g.wisps.map((w) => w.id) } : {}),
      ...(stirView(this.stir, g.tick) ? { stir: stirView(this.stir, g.tick)! } : {}),
      pool: R.shard.pool,
      reach: R.shard.reach,
      fire: this.end && this.run === 5 ? R.fire.full : run5Fire(g.scores[0]!, R),
      glow: R.glow,
      asleep: [...this.asleep],
      ...(this.camp ? { camp: { ...(this.camp.fen ? { fen: true as const } : {}), ...(this.camp.her ? { her: true as const } : {}) } } : {}),
      looks: [
        // The camp's heads first, then her impatience: the view takes the first look it finds for each of them.
        ...this.campLooks(),
        ...this.impLooks(),
        // Run 5: the boy is at his pot, facing the fire (his glances at her and at Rook, above, come first).
        ...(this.run === 5 ? [{ id: FEN_ID, x: c.x, y: c.y }] : []),
        // Her sweep: the boy stares at her hand, then over the water where the cluster was.
        ...(fenAt === "stare" ? [{ id: FEN_ID, x: sol.x, y: sol.y }] : fenAt === "reach" ? [{ id: FEN_ID, x: c.x + cl[0], y: c.y + cl[1] }] : []),
        // Her warning: Rook turns his head to her.
        ...(warn ? [{ id: ROOK_ID, x: sol.x, y: sol.y }] : []),
        { id: SOLENNE_ID, ...solLook },
        ...(this.end ? [{ id: FEN_ID, x: c.x, y: c.y }] : []),
      ],
      ...(this.warned >= 0 ? { warned: this.warned } : {}),
      bell: R.bell,
      ...(this.why ? { why: this.why } : {}),
      ...(this.dbg.see ? { see: true as const } : {}),
      me: { x: me.x, y: me.y },
      ...(this.run === 6 && v.heardAt >= 0 ? { heard: { tick: v.heardAt, x: exit.x, y: exit.y } } : {}),
      ...(this.thrown ? { thrown: this.thrown } : {}),
      ...(it ? { it: { x: it.x, y: it.y, face: it.face, size: O.size, after: it.after, ...(it.eat >= 0 ? { eating: true as const } : {}) } } : {}),
      ...(this.carry !== null ? { carry: this.carry } : {}),
      ...(this.saved >= 0 ? { saved: this.saved } : {}),
      acts: this.acts(),
      ...(this.run === 5 ? { pot: { x: c.x, y: c.y, fuel: Math.min(1, g.scores[0]! / RUN5.banks), state: (g.scores[0]! >= Math.ceil(RUN5.banks * RUN5.pot.bubbleShare) ? 2 : g.scores[0]! >= RUN5.pot.steam ? 1 : 0) as 0 | 1 | 2 } } : {}),
      ...(lead !== undefined && t - v.sweep >= RUN6.sun.gloveoff ? { sun: { by: SOLENNE_ID, wisp: lead, all: [...v.flight.keys()] } } : {}),
      ...(this.run === 6
        ? {
            v5: {
              ...(warn ? { nudge: { x: sol.x, y: sol.y, tick: v.faced } } : {}),
              ...(v.tellAt >= 0 && t >= v.tellAt ? { tell: v.tellAt } : {}),
              ...(v.hid >= 0 ? { hide: { ...this.hideAt() } } : {}),
              tears: v.tears,
              of: RUN6.strike.tears,
              ...(this.ring() ? { ring: this.ring() as 1 | 2 } : {}),
              ...(v.torn ? { torn: { ...v.torn } } : {}),
              ...(v.sip ? { sip: { ...v.sip } } : {}),
              ...(v.bolt >= 0 ? { bolt: v.bolt } : {}),
              ...(v.eye >= 0 ? { eye: v.eye, ...(v.caught ? { caught: true as const } : {}) } : {}),
              ...(v.look > 0 || v.gaze > 0 ? { stare: { left: v.look, of: RUN6.eye.ticks, cone: RUN6.eye.cone, r: RUN6.eye.range + RUN6.eye.slack, ...(v.look === 0 ? { gaze: v.gaze, hold: RUN6.eye.hold } : {}) } } : {}),
              ...(v.gather >= 0 ? { gather: { go: v.gather, of: RUN6.leap.tell } } : {}),
              ...(v.leap ? { leap: v.leap } : {}),
            },
          }
        : {}),
    };
  }

  storyView(): StoryView {
    const R = this.R;
    return { run: R.title, movement: 0, title: R.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1: this.run1View(), wayside: this.waysideView(), ...(this.panels ? { panels: { id: this.panels.id, n: this.panels.n } } : {}) };
  }

  view(): RoomView {
    return {
      code: "STORY",
      ...storyRoomBase(),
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
    return { game: this.game, warmth: this.warmth, shades: this.shades, tries: this.tries, end: this.end, closing: this.closing, why: this.why, shard: this.shard, asleep: this.asleep, half: this.run === 5 ? duskHalf(this.game.tick) : -1, fire: run5Fire(this.game.scores[0]!, this.R), it: this.it, exit: this.exit, carry: this.carry, saved: this.saved, fen: this.player(FEN_ID).pos, v5: this.v5, panels: this.panels, imp: this.imp, impSpent: this.impSpent };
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
