// A simple lamplighter bot. For its nearest wisp it tries every tile it could pull from,
// plays the pull forward (a pull stops one tile short of you, and the archway pillars stop
// wisps and sight), and walks to the tile that brings the wisp closest to banking soonest.
// Usually that's two pulls: up to a gap in the archways, then through it from across the brazier. With `pushy`
// set it also shoves rival wisps that get close to the rim.
// Used for practice rivals, tests and (later) story-mode opponents.

import { FROSTFIRE, stoneTurn } from "./frostfire.js";
import { pullsIn } from "./angles.js";
import { Board, DIRS, Mover, Tile, cheb, isSlick, pt, samePt, type Pt } from "./board.js";
import { linePlace, trackTile } from "./stagPlan.js";
import type { Gimmicks } from "./maps.js";
import { BLOW_FLIGHT, BONFIRE, FOE_ENERGY, blowIn, CRYSTAL_FLIGHT, PONDS_FLIGHT, NIGHT, PULL_REACH, PUSH_REACH, flingOffset, nightAt, quarterOf as plateQuarter, wispMove, type Command, type Game, type Lamplighter, type Wisp } from "./game.js";
import { FERRY, HARVEST, MASK, MASK_KINDS, cageReach, inGrass, inLine, inRound, inSweep, isBehind, ISLE0, maskMay, oppositeIsle, PLAZA, ROAD, SWEEP, quarterFacing, quarterOf, railLoop, regionsBeside, regionsOf, type HarvestRole, type MaskKind } from "./harvest.js";
import { BOT_CHILD } from "./bot-child.js";
import { BOLD, BURNT, EXPECT, HABITS_EASY, HABITS_HARD, HABITS_MEDIUM, LATE, POINT_SCALE, TEMPERS, hurried, type HarvestHabits, type Temper } from "./bot-habits.js";
import { POWER, spotOk, type HeldItem, type UseItem } from "./powerups.js";

/** The pull's reach the bot is planning with: the game's own, set each time it is asked for a command (run 10 sets its own). */
let REACH = PULL_REACH;

export interface BotStyle {
  /** Push rival wisps within this many tiles of the brazier rim (0 = never). */
  pushy: number;
  /** Chance per decision to dawdle for a tick (keeps easy bots beatable). */
  sloppiness: number;
  /**
   * Juggle: tap whichever of its wisps needs a nudge from where it stands (a one-tick touch
   * sends a wisp 2 tiles, so tapping in turn keeps several moving), and only walk when none
   * can be brought in from here. This is how good players score in the orb game.
   */
  taps?: boolean;
  /** Pull along the 4 straight directions (wisp and bot share a row or column) whenever any straight pull helps. */
  straightOnly?: boolean;
  /**
   * Imperfect judgment: [best, second best]. Each decision picks the best option with the
   * first chance, the second best with the second, and otherwise has a lapse and plays like
   * the Medium bot (no taps, best walking plan) for that decision.
   */
  pick?: [number, number];
  /** Chance per decision to lapse and play like the Medium bot for that decision. */
  lapse?: number;
  /** Before each new move, stand still for a random number of ticks in this range. */
  wait?: [number, number];
  /**
   * Plays as a team with other co-op bots on its guild: some hold home squares by the
   * archways and pull in whatever comes into reach, the rest fetch wisps and feed them to
   * the home squares, and nobody chases a wisp a teammate already has.
   */
  coop?: boolean;
  /** Chance per decision to forget the team and play alone. */
  coopLapse?: number;
  /**
   * Beginner's mistakes (story children: weak but busy, never standing still to think).
   * earlyRelease: chance per tick of a pull in flight that it lets go too soon, so the wisp
   * stops short. poorSpot: chance per decision it walks to the second-best spot. wrongWisp:
   * chance, each time it picks a wisp, that it goes for a random one of its own instead of
   * the nearest, and sticks with it.
   */
  earlyRelease?: number;
  poorSpot?: number;
  wrongWisp?: number;
  /** Power-ups: token detours and item use (defaults by level). */
  items?: BotItems;
  /** Dark Harvest: how many places it looks at before it lands as a mask (8 if not given). */
  looks?: number;
  /**
   * Dark Harvest, hearing a hidden cage charge nearby: "ignore" it; "run" for cover at once; or read it, and once
   * one shows, take the best way out in the ticks left. It reads it by "trap", how the last few cages it saw went
   * about trapping the one each was after; by "offset", where the last few it heard came down against where it
   * stood when each began to hum; or ("read") by one of the two, picked by each bot for the round. ("read" if not
   * given; with nothing seen yet it runs.)
   */
  hum?: "ignore" | "run" | "read" | "trap" | "offset";
  /**
   * Dark Harvest, wearing the cage: play the hum. It comes down where someone will be when its catch lands: in the
   * way of someone on the move, or between someone busy where they stand and the light they would run for.
   * (Otherwise it comes down only right on top of someone standing still.)
   */
  cagey?: boolean;
  /** Dark Harvest: how much of the map it follows, and the slips a person makes (bot-habits.ts). Without, it follows everything and makes none. */
  habits?: HarvestHabits;
}

/** Story children (run 3): Medium's straight pulls, never waiting, with beginner's mistakes mixed in. Tune per child. */
export { BOT_CHILD };

/** Power-ups by level: Easy rarely strays for a token and uses items late and loosely; Hard is sharp. */
const ITEMS_EASY: BotItems = { reach: 3, use: 0.25, fumble: 0.4 };
const ITEMS_MEDIUM: BotItems = { reach: 5, use: 0.5, fumble: 0.15 };
const ITEMS_HARD: BotItems = { reach: 9, use: 0.9, fumble: 0 };
const itemsFor = (style: BotStyle): BotItems => style.items ?? ITEMS_HARD;
/** A fist bot dashes at someone only this near (tiles): see the fist in harvestCommand. */
const FIST_GOES_AT = 5;

// In Dark Harvest the levels differ by their habits, in bot-habits.ts; pushy, lapse, coop and straightOnly do next to nothing there.
/** Easy: Medium's straight pulls, but it stops to think for 3 to 12 ticks before each new move. (Too slow to look round before a landing.) */
export const BOT_EASY: BotStyle = { pushy: 0, sloppiness: 0.3, straightOnly: true, wait: [3, 12], items: ITEMS_EASY, looks: 0, hum: "ignore", habits: HABITS_EASY };
/** Medium: pulls only, along the 4 straight directions, and dawdles. Never pushes. */
export const BOT_MEDIUM: BotStyle = { pushy: 0, sloppiness: 0.3, straightOnly: true, items: ITEMS_MEDIUM, looks: 3, hum: "run", habits: HABITS_MEDIUM };
/**
 * Hard: walks to the best spot for its nearest wisp and holds it in, and pushes rivals about
 * to bank, but half its decisions are Medium ones. It never taps: juggling wisps with taps is
 * left as the trick a human can learn to beat it.
 */
export const BOT_HARD: BotStyle = { pushy: 3, sloppiness: 0.15, lapse: 1 / 2, coop: true, coopLapse: 0.7, items: ITEMS_HARD, hum: "read", cagey: true, habits: HABITS_HARD };
export const BOT_LEVELS = { easy: BOT_EASY, medium: BOT_MEDIUM, hard: BOT_HARD } as const;
export type BotLevel = keyof typeof BOT_LEVELS;
/** Kept for older callers: the old "sharper bot". */
export const BOT_FAIR = BOT_HARD;

/** What a bot is up to, for the debug overlay. */
export interface BotTrace {
  /** solo, half (coording by halves), anchor (home square) or fetcher. */
  role: string;
  /** Its half when coording: east, west, north or south. */
  half?: string;
  /** Its home square when anchoring, as an offset from the brazier. */
  home?: string;
  /** Who it's teamed with (names), if anyone. */
  team?: string;
  /** What it decided this tick, in words. */
  intent: string;
  /** Dark Harvest: where it thinks a cage it hears, and can't see, is. */
  heard?: Pt;
  /** Bonfire: the wisp it last set out to fetch. */
  fetch?: number;
  /** Bonfire: the ring that fetch was for. */
  fetchRing?: string;
  /** Bonfire: wisps given up on for this ring, and the wisp and tile it is pulling now and for how many ticks it hasn't moved. */
  snagged?: number[];
  dragAt?: string;
  dragFor?: number;
  /** Nightfall: the lamp post it is taking, how long it has been at it, and posts it has given up on. */
  lamp?: number;
  lampFor?: number;
  lampSkip?: number[];
}

const traces = new WeakMap<Game, Map<number, BotTrace>>();

/** The bots' latest traces for this game (for the debug overlay). */
export function botTraces(game: Game): Map<number, BotTrace> {
  let m = traces.get(game);
  if (!m) traces.set(game, (m = new Map()));
  return m;
}

function note(game: Game, id: number, t: Partial<BotTrace>) {
  const m = botTraces(game);
  m.set(id, { role: "solo", intent: "", ...m.get(id), ...t });
}

/** A tile as an offset from the brazier, e.g. "(+3,-2)". */
function off(game: Game, p: Pt): string {
  const c = game.board.center;
  const f = (n: number) => (n > 0 ? "+" + n : String(n));
  return `(${f(p.x - c.x)},${f(p.y - c.y)})`;
}

export function botCommand(game: Game, id: number, style: BotStyle, rand: () => number = Math.random): Command | null {
  REACH = game.pullReach;
  const cmd = decide(game, id, style, rand);
  if (game.blowholes.length) return dodgeBlowhole(game, id, rideBlowhole(game, id, cmd), style, rand);
  if (game.frostfire && !style.straightOnly) return useStones(game, id, cmd);
  return game.shrine.gimmicks.plateHold && !style.straightOnly ? useSlab(game, id, cmd) : cmd;
}

/** How many steps a slab has to save a bot before it goes by one, and how far off it looks for one. */
const SLAB_WORTH = 3, SLAB_NEAR = 7;
const sunkBoards = new WeakMap<Game, Map<string, { version: number; board: Board }>>();

/** The board as it would be with somebody on this quarter's slab: its gates open, and the arches beside it shut. */
function sunkBoard(game: Game, q: string): Board {
  let all = sunkBoards.get(game);
  if (!all) sunkBoards.set(game, (all = new Map()));
  const b = game.board, had = all.get(q);
  if (had?.version === b.version) return had.board;
  const board = new Board(b.width, b.height, [...b.tiles]);
  for (const g of game.gates) if (plateQuarter(g.dx, g.dy) === q) board.tiles[g.p.y * b.width + g.p.x] = Tile.Gate;
  for (const a of game.waysIn) if (a.beside.includes(q)) board.tiles[a.p.y * b.width + a.p.x] = Tile.Wall;
  all.set(q, { version: b.version, board });
  return board;
}

/**
 * Slabs that sink a corner of the ring for a while (Old Bastion): on its way somewhere, or going to fetch a wisp, a bot
 * runs over a slab first when that is quicker, counting the walk to the slab. Easy bots don't.
 */
function useSlab(game: Game, id: number, cmd: Command | null): Command | null {
  const me = game.players.find((p) => p.id === id);
  if (!me) return cmd;
  const b = game.board, W = b.width, act = cmd?.action ?? me.action;
  if (act.kind !== "walk" && act.kind !== "staff") return cmd;
  // A wisp already coming in is seen home first.
  if (act.kind === "staff" && game.wisps[act.wisp]?.target) return cmd;
  const slabs: { q: string; at: Pt }[] = [];
  for (const { q, at } of slabsOf(game)) {
    if (cheb(at, me.pos) > SLAB_NEAR || game.gates.some((g) => plateQuarter(g.dx, g.dy) === q && b.tile(g.p) === Tile.Gate)) continue;
    const had = slabs.find((s) => s.q === q);
    if (!had) slabs.push({ q, at });
    else if (cheb(at, me.pos) < cheb(had.at, me.pos)) had.at = at;
  }
  if (!slabs.length) return cmd;
  const steps = (board: Board, from: Pt, to: Pt) => {
    if (samePt(from, to)) return 0;
    const way = board.walkPath(from, to);
    return way.length && samePt(way.at(-1)!, to) ? way.length : Infinity;
  };
  // Where it is going to pull from, what it will pull, and what that costs as things stand.
  const wisp = act.kind === "staff"
    ? game.wisps[act.wisp]
    : game.wisps.filter((w) => w.guild === me.guild && !b.inBankZone(w.pos) && cheb(w.pos, act.to) <= PULL_REACH).sort((p, q) => cheb(p.pos, act.to) - cheb(q.pos, act.to))[0];
  const to = act.kind === "walk" ? act.to : me.pos;
  const pull = (board: Board, from: Pt) => {
    if (!wisp || wisp.guild !== me.guild || cheb(from, wisp.pos) > PULL_REACH || !board.canSee(from, wisp.pos)) return 0;
    const { end, ticks } = simulatePull(board, from, wisp.pos, 30, game.shrine.gimmicks);
    return ticks + bankDistances(board)[end.y * W + end.x]! * 2.5;
  };
  const now = steps(b, me.pos, to) + pull(b, to);
  let best: { at: Pt; cost: number } | null = null;
  for (const s of slabs) {
    const there = steps(b, me.pos, s.at);
    if (there > SLAB_NEAR) continue;
    const open = sunkBoard(game, s.q);
    let after = steps(open, s.at, to) + pull(open, to);
    // Or straight through the sunk corner to the fire's near side, pulling the wisp in behind it.
    if (wisp && wisp.guild === me.guild)
      for (let r = 3; r <= 6; r++) {
        const from = pt(b.center.x + Math.sign(s.at.x - b.center.x) * r, b.center.y + Math.sign(s.at.y - b.center.y) * r);
        for (const f of [from, pt(2 * b.center.x - from.x, 2 * b.center.y - from.y)]) {
          const p = pull(open, f);
          if (p) after = Math.min(after, steps(open, s.at, f) + p);
        }
      }
    if (there + after + SLAB_WORTH <= now && (!best || there + after < best.cost)) best = { at: s.at, cost: there + after };
  }
  if (!best) return cmd;
  note(game, id, { intent: `sink the corner from the slab at ${off(game, best.at)}` });
  return { ...cmd, action: { kind: "walk", to: best.at } };
}

/** Fire and ice stones: how near a stone has to be, and how long a walk it has to have ahead, for a bot to stop for a charge. */
const STONE_NEAR = 8, STONE_WALK = 10;

/**
 * Fire and ice stones (Bramble Mere): with a long way round ahead of it, a bot stops at an awake stone close by. Frost
 * then does its work as the bot pulls wisps in over the water. With fire, it shoves one of its own wisps into the
 * brambles (or at a trapped one) from where it stands, if one is in line. A freed stray in reach, it takes. Easy and
 * Medium bots do none of this on purpose.
 */
/** In the dark: how many steps out of the light a bot will run. */
const DARK_DASH = 4;
/** How far off a bot goes to help a guild mate out of the ice, and for the fire to do it; and how many ticks it must save. */
const SAVE_NEAR = 24, SAVE_STONE = 14, SAVE_LEFT = 10;

function useStones(game: Game, id: number, cmd: Command | null): Command | null {
  const me = game.players.find((p) => p.id === id), f = game.frostfire!;
  if (!me) return cmd;
  const b = game.board, c = b.center, act = cmd?.action ?? me.action;
  const pull = { ...me, mode: "pull" as const }, push = { ...me, mode: "push" as const };
  // Darkness here means the children: whoever is out of the light too long is shut in ice. Get to a light, and keep to them.
  if (game.isDark() && me.heldUntil <= game.tick) {
    const to = act.kind === "walk" ? b.walkPath(me.pos, act.to) : [];
    if (!game.lit(me.pos)) {
      if (!to.slice(0, DARK_DASH).some((q) => game.lit(q))) {
        const lights = [b.center, ...game.wisps.filter((w) => !game.away.has(w.id)).map((w) => w.pos)].sort((p, q) => cheb(p, me.pos) - cheb(q, me.pos));
        for (const l of lights.slice(0, 4)) {
          const stop = b.walkPath(me.pos, l, true).find((q) => game.lit(q));
          if (!stop) continue;
          note(game, id, { intent: `dark: to the light at ${off(game, stop)}` });
          return { ...cmd, action: { kind: "walk", to: stop } };
        }
      }
    } else {
      let run = 0, far = 0;
      for (const q of to) far = Math.max(far, (run = game.lit(q) ? 0 : run + 1));
      if (far > DARK_DASH) {
        note(game, id, { intent: "dark: waiting in the light" });
        return { ...cmd, action: { kind: "idle" } };
      }
    }
  }
  const saved = saveFriend(game, me, cmd);
  if (saved) return saved;
  for (const s of f.loose) {
    if (!game.canAffect(pull, game.wisps[s]!) || !game.inReach(pull, game.wisps[s]!)) continue;
    note(game, id, { intent: `take the freed wisp ${s}` });
    return { action: { kind: "staff", wisp: s }, toggleMode: me.mode !== "pull" };
  }
  const has = f.charges.get(id), out = Math.hypot(me.pos.x - c.x, me.pos.y - c.y);
  for (const w of game.wisps) {
    if (w.guild !== me.guild || game.away.has(w.id) || b.inBankZone(w.pos) || !game.inReach(push, w)) continue;
    const lit = f.lit.get(w.id)?.kind === "fire";
    if (!lit && has?.kind !== "fire") continue;
    const dx = Math.sign(w.pos.x - me.pos.x), dy = Math.sign(w.pos.y - me.pos.y);
    // Only a push straight down a line goes just where it is meant to.
    if (dx && dy && Math.abs(w.pos.x - me.pos.x) !== Math.abs(w.pos.y - me.pos.y)) continue;
    let hit = false;
    for (let k = 0; k <= 6 && !hit; k++) {
      const at = pt(w.pos.x + dx * k, w.pos.y + dy * k);
      if (!b.passable(at, Mover.Wisp)) {
        // From outside it opens the way in; from inside there is nothing to gain.
        hit = b.tile(at) === Tile.Hedge && out > Math.hypot(at.x - c.x, at.y - c.y);
        break;
      }
      hit = [...f.trapped.values()].some((t) => cheb(f.traps[t]!.pos, at) <= 1);
    }
    if (!hit) continue;
    note(game, id, { intent: `shove burning wisp ${w.id} on` });
    return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "push" };
  }
  if (has || act.kind !== "walk") return cmd;
  const turn = stoneTurn(game.tick);
  const near = f.stones
    .filter((s) => s.pair === turn.pair && cheb(s.pos, me.pos) <= STONE_NEAR)
    .sort((p, q) => cheb(p.pos, me.pos) - cheb(q.pos, me.pos));
  if (!near.length || b.walkPath(me.pos, act.to).length < STONE_WALK) return cmd;
  for (const s of near) {
    if (cheb(s.pos, me.pos) <= 1) {
      if (turn.left <= FROSTFIRE.charge) continue;
      note(game, id, { intent: `charge at the ${s.kind} stone` });
      return { ...cmd, action: { kind: "idle" } };
    }
    const way = b.walkPath(me.pos, s.pos, true);
    if (!way.length || way.length > STONE_NEAR + 2 || turn.left < way.length / 2 + FROSTFIRE.charge + 2) continue;
    const stop = way.find((q) => cheb(q, s.pos) <= 1);
    if (!stop) continue;
    note(game, id, { intent: `go to the ${s.kind} stone` });
    return { ...cmd, action: { kind: "walk", to: stop } };
  }
  return cmd;
}

/**
 * A guild mate shut in ice: with fire in the staff, stand beside them and pull a wisp in, and it burns them out. Without
 * it, charge at a fire stone first if one is awake nearby.
 */
function saveFriend(game: Game, me: Game["players"][number], cmd: Command | null): Command | null {
  const ice = game.iceBlocks?.iced;
  if (!ice?.size || ice.has(me.id)) return null;
  const f = game.frostfire!, b = game.board, pull = { ...me, mode: "pull" as const };
  const mate = game.players.filter((p) => p.guild === me.guild && (ice.get(p.id) ?? 0) - game.tick > SAVE_LEFT && cheb(p.pos, me.pos) <= SAVE_NEAR).sort((p, q) => cheb(p.pos, me.pos) - cheb(q.pos, me.pos))[0];
  if (!mate) return null;
  const go = (at: Pt, why: string): Command | null => {
    const stop = b.walkPath(me.pos, at, true).find((q) => cheb(q, at) <= 1);
    if (!stop) return null;
    note(game, me.id, { intent: why });
    return { ...cmd, action: { kind: "walk", to: stop } };
  };
  if (f.charges.get(me.id)?.kind === "fire" || game.wisps.some((w) => w.guild === me.guild && f.lit.get(w.id)?.kind === "fire" && game.inReach(pull, w))) {
    if (cheb(mate.pos, me.pos) > 1) return go(mate.pos, `to ${mate.name}, shut in ice`);
    const w = game.wisps
      .filter((w) => w.guild === me.guild && !game.away.has(w.id) && !b.inBankZone(w.pos) && game.inReach(pull, w))
      .sort((p, q) => Number(f.lit.has(q.id)) - Number(f.lit.has(p.id)) || cheb(p.pos, me.pos) - cheb(q.pos, me.pos))[0];
    if (!w) return null;
    note(game, me.id, { intent: `burn ${mate.name} out of the ice with wisp ${w.id}` });
    return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" };
  }
  const turn = stoneTurn(game.tick);
  const s = f.stones.filter((s) => s.kind === "fire" && s.pair === turn.pair && cheb(s.pos, me.pos) <= SAVE_STONE).sort((p, q) => cheb(p.pos, me.pos) - cheb(q.pos, me.pos))[0];
  if (!s || turn.left <= FROSTFIRE.charge) return null;
  if (cheb(s.pos, me.pos) > 1) return go(s.pos, `fire for ${mate.name}, shut in ice`);
  note(game, me.id, { intent: "charge at the fire stone" });
  return { ...cmd, action: { kind: "idle" } };
}

const slabTiles = new WeakMap<Game, { q: string; at: Pt }[]>();
/** Every slab tile, with the quarter whose gates it opens. */
function slabsOf(game: Game): { q: string; at: Pt }[] {
  let out = slabTiles.get(game);
  if (out) return out;
  const b = game.board, c = b.center;
  out = b.tiles.flatMap((t, i) => {
    const at = pt(i % b.width, Math.floor(i / b.width));
    return t === Tile.Plate ? [{ q: plateQuarter(at.x - c.x, at.y - c.y), at }] : [];
  });
  slabTiles.set(game, out);
  return out;
}

/** How many ticks sooner a blowhole has to get a bot there before it takes one instead of walking. */
const RIDE_WORTH = 2;
/** The tick each bot last chose to ride, so that it isn't sent off the vent it is waiting on. */
const riding = new WeakMap<Game, Map<number, number>>();

/**
 * On a long walk, take a blowhole when that gets there sooner: walk to the nearest corner of its mouth, wait for it to
 * blow, and go on from the landing. It is worked out afresh each tick, so a bot whose plans change just walks off again.
 */
function rideBlowhole(game: Game, id: number, cmd: Command | null): Command | null {
  const me = game.players.find((p) => p.id === id);
  if (!me || game.aloft(me)) return cmd;
  const act = cmd?.action ?? me.action;
  if (act.kind !== "walk") return cmd;
  const b = game.board, { every } = game.shrine.gimmicks.blowholes!;
  const ticks = (from: Pt, to: Pt) => (samePt(from, to) ? 0 : Math.ceil(b.walkPath(from, to).length / 2));
  const onFoot = ticks(me.pos, act.to);
  if (onFoot < BLOW_FLIGHT + RIDE_WORTH + 2) return cmd;
  let best: { to: Pt; cost: number } | null = null;
  for (const h of game.blowholes) {
    const step = pt(Math.max(-1, Math.min(1, me.pos.x - h.pos.x)), Math.max(-1, Math.min(1, me.pos.y - h.pos.y)));
    const stand = pt(h.pos.x + step.x, h.pos.y + step.y), land = pt(h.to.x + step.x, h.to.y + step.y);
    const there = ticks(me.pos, stand);
    if (there + BLOW_FLIGHT + RIDE_WORTH > onFoot) continue;
    // It has to be on the vent by the end of a tick, for the blow on the next one or a later one.
    const blows = there + 1 + blowIn(game.tick + there + 1, every, h.phase);
    const cost = blows + BLOW_FLIGHT + ticks(land, act.to);
    if (cost + RIDE_WORTH <= onFoot && (!best || cost < best.cost)) best = { to: stand, cost };
  }
  if (!best) return cmd;
  if (!riding.has(game)) riding.set(game, new Map());
  riding.get(game)!.set(id, game.tick);
  note(game, id, { intent: `ride the blowhole at ${off(game, best.to)}` });
  if (samePt(me.pos, best.to)) return { ...cmd, action: { kind: "idle" } };
  return { ...cmd, action: { kind: "walk", to: best.to } };
}

/**
 * A vent about to blow under a bot that isn't there for the ride: step off it, or stop short of it. It has the next
 * step to do it in, because the vent blows before anyone moves on the tick after. Bots miss some, the easy ones more.
 */
function dodgeBlowhole(game: Game, id: number, cmd: Command | null, style: BotStyle, rand: () => number): Command | null {
  const me = game.players.find((p) => p.id === id);
  if (!me || game.aloft(me) || riding.get(game)?.get(id) === game.tick) return cmd;
  const { every } = game.shrine.gimmicks.blowholes!, b = game.board;
  const h = game.blowholes.find((o) => blowIn(game.tick + 1, every, o.phase) === 1 && cheb(o.pos, me.pos) <= 3);
  if (!h) return cmd;
  const act = cmd?.action ?? me.action, on = (p: Pt) => cheb(p, h.pos) <= 1;
  const path = act.kind === "walk" ? b.walkPath(me.pos, act.to).slice(0, 2) : [];
  if (!on(path.at(-1) ?? me.pos)) return cmd;
  if (rand() < style.sloppiness * (style.wait ? 2 : 1)) return cmd;
  note(game, id, { intent: "keep off the blowhole" });
  if (!on(me.pos)) return { ...cmd, action: { kind: "idle" } };
  // The nearest way off, towards where it was going, or where it can still reach the wisp it was working.
  const to = act.kind === "walk" ? act.to : null, wisp = act.kind === "staff" ? game.wisps[act.wisp]?.pos : null;
  let best: { to: Pt; cost: number } | null = null;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const p = pt(h.pos.x + dx, h.pos.y + dy);
      if (on(p) || !b.passable(p, Mover.Walker) || cheb(p, me.pos) > 2) continue;
      const steps = b.walkPath(me.pos, p);
      if (steps.length > 2 || !steps.length || !samePt(steps.at(-1)!, p)) continue;
      const cost = steps.length + (to ? cheb(p, to) : wisp && !b.canSee(p, wisp) ? 5 : 0);
      if (!best || cost < best.cost) best = { to: p, cost };
    }
  return best ? { ...cmd, action: { kind: "walk", to: best.to } } : cmd;
}

function decide(game: Game, id: number, style: BotStyle, rand: () => number = Math.random): Command | null {
  const me = game.players.find((p) => p.id === id);
  if (!me) return null;
  // Slow bots think first, then decide (as a team player or not) when the wait is up.
  // (A mask with habits doesn't stop to think before every move: it rests now and then after what it does, see harvestCommand.)
  if (style.habits && me.hv?.role === "mask") thinking.get(game)?.delete(id);
  else if (style.wait || (game.opts.harvest && style.habits?.wait && !(style.habits.late === "hurry" && game.roundTicks - game.tick <= LATE.ticks))) return waited(game, id, style, rand);
  if (game.opts.harvest && me.hv && me.hv.role !== "gatherer") return harvestCommand(game, me, style, rand);
  {
    const pc = powerCommand(game, me, style, rand);
    if (pc !== undefined) return pc;
  }
  if (game.opts.harvest) return harvestCommand(game, me, style, rand);
  if (game.opts.bonfire) return bonfireCommand(game, me, style, rand);
  if (game.sluice) {
    const cmd = sluiceCommand(game, me) ?? nookCommand(game, me);
    if (cmd) return cmd;
  }
  if (game.stags.length) {
    const sc = stagCommand(game, me, style, rand);
    if (sc !== undefined) return sc;
  }
  // Teamwork lapses like the rest of a bot's judgment: among bots, some team decisions are
  // solo ones. With a person on the team it always plays along, so they can count on it.
  const team = style.coop ? coopTeam(game, me) : null;
  if (team && (team.people > 0 || rand() >= (style.coopLapse ?? 0))) {
    {
      const cmd = coopCommand(game, me, team, style, rand);
      if (cmd !== undefined) return cmd;
    }
  } else if (team) note(game, id, { intent: "teamwork lapse: playing solo this tick" });
  if (!team) note(game, id, { role: "solo", half: undefined, home: undefined, team: undefined });
  if (style.lapse && rand() < style.lapse) {
    if (!team) note(game, id, { intent: "lapse: a Medium move" });
    return decide(game, id, BOT_MEDIUM, rand);
  }
  const c = game.board.center;
  // Not one on the rim, waiting off the board, or (with dry hands, run 4) out on the water.
  const live = (w: Wisp) => !game.board.inBankZone(w.pos) && !game.away.has(w.id) && !game.slipsAt(id, w.pos) && !ridingOff(game, me, w);

  // Shove a rival wisp that's about to be banked. In Last light every bank refuels a rival's
  // flame, and a golden wisp is worth 5, so those get shoved from further out.
  if (style.pushy > 0) {
    const ll = game.opts.lastLight ? 2 : 0;
    const threat = game.wisps
      .filter((w) => w.guild !== me.guild && live(w) && cheb(w.pos, c) <= 2 + style.pushy + ll + (w.golden ? 3 : 0) && w.target)
      .filter((w) => !game.opts.lastLight || (game.flames[w.guild] ?? 0) > 0)
      .sort((a, b) => cheb(a.pos, c) - cheb(b.pos, c))[0];
    if (threat && me.energy >= FOE_ENERGY.cost && game.inReach({ ...me, mode: "push" }, threat)) {
      note(game, id, { intent: `push rival wisp ${threat.id} away from the rim` });
      if (me.action.kind === "staff" && me.action.wisp === threat.id && me.mode === "push") return null;
      return { action: { kind: "staff", wisp: threat.id }, toggleMode: me.mode !== "push" };
    }
  }

  const fixMode = me.mode !== "pull";
  // This decision's judgment: best, second best, or a lapse into Medium play.
  let rank = 0;
  let taps = !!style.taps;
  if (style.pick) {
    const r = rand();
    if (r >= style.pick[0] + style.pick[1]) taps = false;
    else if (r >= style.pick[0]) rank = 1;
  }
  if (style.poorSpot && rand() < style.poorSpot) rank = 1;
  if (taps && !me.moved && rand() >= style.sloppiness) {
    const tap = pickTap(game, me, rank);
    if (tap !== null) {
      if (me.action.kind === "staff" && me.action.wisp === tap && !fixMode) return null;
      return { action: { kind: "staff", wisp: tap }, toggleMode: fixMode || undefined };
    }
  }
  // Keep holding a wisp we're already pulling while it's in flight, or while we're still
  // walking into reach of it.
  if (me.action.kind === "staff" && !fixMode) {
    const w = game.wisps[me.action.wisp];
    const stuck = me.beam === w?.id && w && w.prev.x === w.pos.x && w.prev.y === w.pos.y;
    if (w && w.guild === me.guild && live(w) && !me.slipped && !stuck && (w.target || me.beam !== w.id)) {
      if (style.earlyRelease && me.beam === w.id && w.target && rand() < style.earlyRelease) {
        note(game, id, { intent: `let go of wisp ${w.id} too soon` });
        return { action: { kind: "idle" } };
      }
      return null;
    }
  }
  if (rand() < style.sloppiness) return fixMode ? { toggleMode: true } : null;

  const dist = bankDistances(game.board);
  const W = game.board.width;
  const mine = game.wisps
    .filter((w) => (w.guild === me.guild || (w.golden && !w.goldHeld && me.energy >= FOE_ENERGY.claim)) && live(w))
    // Nearest to banking first, but a golden wisp (worth 5) is worth a detour.
    .sort((a, b) => (dist[a.pos.y * W + a.pos.x] ?? 0) - (a.golden ? 8 : 0) - ((dist[b.pos.y * W + b.pos.x] ?? 0) - (b.golden ? 8 : 0)));
  let target = mine[0];
  if (style.wrongWisp && target) target = stickyChoice(game, id, mine, target, style.wrongWisp, rand);
  if (!target) return fixMode ? { toggleMode: true, action: { kind: "idle" } } : null;

  const spot = planSpot(game, me.id, me.pos, target, rank, !!style.straightOnly);
  note(game, id, { intent: spot ? `wisp ${target.id}: pull from ${off(game, spot)}` : `wisp ${target.id}: pull from here` });
  if (!spot) return { action: { kind: "staff", wisp: target.id }, toggleMode: fixMode || undefined };
  const atSpot = me.pos.x === spot.x && me.pos.y === spot.y;
  if (!atSpot) {
    if (me.action.kind === "walk" && me.action.to.x === spot.x && me.action.to.y === spot.y) return fixMode ? { toggleMode: true } : null;
    return { action: { kind: "walk", to: spot }, toggleMode: fixMode || undefined };
  }
  return { action: { kind: "staff", wisp: target.id }, toggleMode: fixMode || undefined };
}

/** Per game, the wisp each mistake-prone bot has set its heart on (see wrongWisp). */
const chosen = new WeakMap<Game, Map<number, { wisp: number; wrong: boolean; at: number }>>();

function stickyChoice(game: Game, id: number, mine: Wisp[], best: Wisp, chance: number, rand: () => number): Wisp {
  let m = chosen.get(game);
  if (!m) chosen.set(game, (m = new Map()));
  const had = m.get(id);
  // A banked wisp comes back elsewhere under the same id: that's a fresh choice.
  const still = had && !game.banks.some((b) => b.wisp === had.wisp) && mine.find((w) => w.id === had.wisp);
  if (still) return had!.wrong ? still : best;
  const wrong = mine.length > 1 && rand() < chance;
  const pick = wrong ? mine.filter((w) => w !== best)[Math.floor(rand() * (mine.length - 1))]! : best;
  m.set(id, { wisp: pick.id, wrong, at: game.tick });
  return pick;
}

/**
 * Bonfire: stand in the ring, shove rival wisps out of it, and pull your own in (a pull brings a
 * wisp to you, so from inside the ring it lands in the ring). When nothing of yours is in reach,
 * go and drag the nearest one closer. When the ring is about to move (or gliding), head for where
 * it's going instead. Golden wisps count 3, so they come first.
 */
/** Can a wisp at `from` come straight to `to`? A pulled wisp heads straight for you and stops against a house, a wall or open sky. */
function clearPull(game: Game, from: Pt, to: Pt): boolean {
  const b = game.board;
  const n = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let k = 1; k < n; k++) {
    const q = pt(Math.round(from.x + ((to.x - from.x) * k) / n), Math.round(from.y + ((to.y - from.y) * k) / n));
    if (!b.passable(q, Mover.Wisp)) return false;
  }
  return true;
}

/**
 * An angle spot (angles.ts) this wisp lies in, undisturbed, and the tile by the torch that a Hard bot pulls it from: the
 * nearest that works as the board stands. The others don't know the angles and go round.
 */
function angleStand(game: Game, me: Game["players"][number], w: Wisp, style: BotStyle, reach: number): { fire: Pt; stand: Pt } | null {
  if (style.straightOnly || w.holder !== null) return null;
  const a = game.shrine.angles?.find((q) => samePt(q.at, w.pos));
  if (!a) return null;
  const stand = a.stands.filter((p) => pullsIn(game.board, p, a.at, a.fire, reach)).sort((p, q) => cheb(p, me.pos) - cheb(q, me.pos))[0];
  return stand ? { fire: a.fire, stand } : null;
}

function bonfireCommand(game: Game, me: Game["players"][number], style: BotStyle, rand: () => number): Command | null {
  const soon = !game.bonfireMoving() && game.bonfireNext !== null && game.bonfireMoveIn() <= BONFIRE.warn;
  const ring = soon ? game.bonfireNext! : game.bonfireAt;
  const inRing = (p: Pt) => Math.hypot(p.x - ring.x, p.y - ring.y) <= BONFIRE.radius;
  const near = (a: Wisp, b: Wisp) => cheb(a.pos, me.pos) - (a.golden ? 4 : 0) - (cheb(b.pos, me.pos) - (b.golden ? 4 : 0));
  if (rand() < style.sloppiness) return null;
  // Keep hold of a wisp already on its way.
  if (me.action.kind === "staff") {
    const w = game.wisps[me.action.wisp];
    if (w && me.beam === w.id && w.target && (me.mode === "pull" ? !inRing(w.pos) && cheb(w.pos, me.pos) > 1 && (clearPull(game, w.pos, me.pos) || pullsIn(game.board, me.pos, w.pos, ring, BONFIRE.radius)) : inRing(w.pos))) {
      // Unless it has stopped coming (snagged on a corner): then it is left for this ring.
      const tr = botTraces(game).get(me.id);
      const spot = `${w.id}:${w.pos.x},${w.pos.y}`;
      const stuck = tr?.dragAt === spot ? (tr.dragFor ?? 0) + 1 : 0;
      note(game, me.id, { dragAt: spot, dragFor: stuck });
      if (stuck < 4) return null;
      note(game, me.id, { snagged: [...(tr?.snagged ?? []), w.id], fetch: undefined, dragFor: 0 });
    }
  }
  if (style.pushy > 0 && !soon && !game.bonfireMoving() && me.energy >= FOE_ENERGY.cost) {
    const rival = game.wisps.filter((w) => w.guild !== me.guild && inRing(w.pos) && game.inReach({ ...me, mode: "push" }, w)).sort(near)[0];
    if (rival) {
      note(game, me.id, { intent: `bonfire: push rival wisp ${rival.id} out of the ring` });
      return { action: { kind: "staff", wisp: rival.id }, toggleMode: me.mode !== "push" || undefined };
    }
  }
  // Nightfall shrines: nightshades stand in the dark and come for anyone they see who isn't in the light.
  const nf = game.shrine.gimmicks.nightfall;
  const night = !!nf && game.isNight();
  const shades = night ? game.standers.filter((st) => !st.out) : [];
  const shadeNear = (p: Pt, r: number) => shades.some((st) => cheb(st.pos, p) <= r);
  const hunted = () => night && shadeNear(me.pos, NIGHT_FLEE);
  const fixMode = me.mode !== "pull" || undefined;
  const walk = (to: Pt, why: string): Command | null => {
    // At night, with a nightshade in sight, a bot standing in the light doesn't step out of it.
    const stepOut = () => {
      const first = game.board.walkPath(me.pos, to)[0];
      return !game.nightLit(to, me.guild) || (!!first && !game.nightLit(first, me.guild));
    };
    if (hunted() && game.nightLit(me.pos, me.guild) && stepOut()) {
      note(game, me.id, { intent: "night: waiting in the light" });
      return me.action.kind === "walk" ? { action: { kind: "idle" }, toggleMode: fixMode } : fixMode ? { toggleMode: true } : null;
    }
    note(game, me.id, { intent: why });
    if (me.action.kind === "walk" && samePt(me.action.to, to)) return fixMode ? { toggleMode: true } : null;
    return { action: { kind: "walk", to }, toggleMode: fixMode };
  };
  // Dusk: the nightshades come out where the lanes are darkest, so the last ticks of day are for getting to a light.
  const dusk = !!nf && !night && nightAt(game.tick, nf).left <= DUSK_HOME;
  if ((dusk || (night && shadeNear(me.pos, NIGHT_FLEE))) && !game.nightLit(me.pos, me.guild)) {
    // In the dark with one close (or about to be): make for the nearest light (a hearth, one of our lamp posts, any wisp).
    const lights: Pt[] = [...game.shrine.hearths, ...game.posts.filter((l) => l.owner === me.guild).map((l) => l.pos), ...game.wisps.map((w) => w.pos)];
    const to = lights.sort((x, y) => cheb(x, me.pos) - cheb(y, me.pos))[0];
    const step = to && nearestWalkable(game, to, me.pos);
    if (step) return walk(step, dusk ? `dusk: getting to the light at ${off(game, step)}` : `night: a nightshade is close, back to the light at ${off(game, step)}`);
  }
  // By day, a lamp post near me that isn't ours is worth a few ticks: it is our light when night comes.
  if (nf && !night && !soon && game.posts.length && me.action.kind !== "staff") {
    const tr0 = botTraces(game).get(me.id);
    const skip = tr0?.lampSkip ?? [];
    const dayLeft = nightAt(game.tick, nf).left;
    const hold = game.shrine.gimmicks.lampPosts?.hold ?? 5;
    const mates = game.players.filter((p) => p.guild === me.guild && p.id !== me.id);
    const post = game.posts
      .map((l, i) => ({ l, i, d: cheb(l.pos, me.pos) }))
      .filter(
        ({ l, i, d }) =>
          l.owner !== me.guild &&
          !skip.includes(i) &&
          d <= LAMP_RANGE &&
          d + hold + 3 <= dayLeft &&
          // One of us is enough, and a post a rival is standing at can't be taken.
          !mates.some((m) => cheb(m.pos, l.pos) < d || (cheb(m.pos, l.pos) === d && m.id < me.id)) &&
          !game.players.some((p) => p.guild !== me.guild && cheb(p.pos, l.pos) <= 1),
      )
      .sort((x, y) => x.d - y.d)[0];
    if (post) {
      const forTicks = tr0?.lamp === post.i ? (tr0.lampFor ?? 0) + 1 : 0;
      if (forTicks > LAMP_RANGE * 2 + hold + 6) {
        // Can't get to it (walled off from here): leave it alone for the rest of the round.
        note(game, me.id, { lampSkip: [...skip, post.i], lamp: undefined, lampFor: 0 });
      } else {
        note(game, me.id, { lamp: post.i, lampFor: forTicks });
        if (post.d <= 1) {
          note(game, me.id, { intent: `lamp: lighting the post at ${off(game, post.l.pos)}` });
          return me.action.kind === "idle" ? null : { action: { kind: "idle" } };
        }
        const by = nearestWalkable(game, post.l.pos, me.pos);
        if (by) return walk(by, `lamp: going to light the post at ${off(game, post.l.pos)}`);
      }
    }
  }
  const mine = game.wisps
    .filter((w) => (w.guild === me.guild || (w.golden && !w.goldHeld && me.energy >= FOE_ENERGY.claim)) && !inRing(w.pos) && !game.board.inBankZone(w.pos))
    // At night a wisp with a nightshade standing near it is left until morning.
    .filter((w) => !night || !shadeNear(w.pos, NIGHT_AVOID))
    .sort(near);
  if (hunted() && game.nightLit(me.pos, me.guild)) {
    // Safe in the light: a wisp in reach can still be brought in from here, and a wisp on a staff snuffs a nightshade it passes.
    const w = mine.find((w) => cheb(w.pos, me.pos) > 1 && game.inReach({ ...me, mode: "pull" }, w) && clearPull(game, w.pos, me.pos));
    if (w) {
      note(game, me.id, { intent: `night: pull wisp ${w.id} in from the light` });
      return { action: { kind: "staff", wisp: w.id }, toggleMode: fixMode };
    }
  }
  // Knowing the angles: a wisp in an angle spot by this ring comes in from the right tile, with one pull.
  if (!game.bonfireMoving() || soon)
    for (const w of mine) {
      const a = cheb(me.pos, ring) <= 6 ? angleStand(game, me, w, style, BONFIRE.radius) : null;
      if (!a || !samePt(a.fire, ring) || game.players.some((p) => p.id !== me.id && p.guild === me.guild && cheb(p.pos, a.stand) < cheb(me.pos, a.stand))) continue;
      if (!samePt(me.pos, a.stand)) return walk(a.stand, `bonfire: to the angle at ${off(game, a.stand)} for wisp ${w.id}`);
      note(game, me.id, { intent: `bonfire: pull wisp ${w.id} round its stones` });
      return { action: { kind: "staff", wisp: w.id }, toggleMode: fixMode };
    }
  const pull = inRing(me.pos) ? mine.find((w) => game.inReach({ ...me, mode: "pull" }, w) && clearPull(game, w.pos, me.pos)) : undefined;
  if (pull && cheb(pull.pos, me.pos) <= 1) {
    // It has come right up to me and is still outside: I'm on the ring's near edge. Step across the
    // ring, away from it, so the next pull brings it in.
    let far: Pt | null = null;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const q = pt(ring.x + dx, ring.y + dy);
        if (!game.board.inside(q) || !inRing(q) || !game.board.passable(q, Mover.Walker)) continue;
        if (!far || Math.hypot(q.x - pull.pos.x, q.y - pull.pos.y) > Math.hypot(far.x - pull.pos.x, far.y - pull.pos.y)) far = q;
      }
    if (far && !samePt(far, me.pos)) return walk(far, `bonfire: step across the ring so wisp ${pull.id} follows me in`);
  }
  if (pull) {
    note(game, me.id, { intent: `bonfire: pull wisp ${pull.id} into the ring` });
    return { action: { kind: "staff", wisp: pull.id }, toggleMode: fixMode };
  }
  // With nothing to fetch, or the fire about to move, the ring is the place to be. Otherwise fetch,
  // even from just outside the ring: stepping back in first only sends me out again next tick.
  if (soon || mine.length === 0) {
    if (!inRing(me.pos)) {
      // The nearest walkable tile in the ring.
      let best: Pt | null = null;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const q = pt(ring.x + dx, ring.y + dy);
          if (!game.board.inside(q) || !inRing(q) || !game.board.passable(q, Mover.Walker)) continue;
          if (!best || cheb(q, me.pos) < cheb(best, me.pos)) best = q;
        }
      if (best) return walk(best, soon ? `bonfire: get to the next spot at ${off(game, best)}` : `bonfire: walk into the ring at ${off(game, best)}`);
    }
    if (mine.length === 0 || soon) {
      note(game, me.id, { intent: "bonfire: hold the ring" });
      return fixMode ? { toggleMode: true, action: { kind: "idle" } } : null;
    }
  }
  // Fetch: stand on the ring side of our nearest wisp, just in reach, and pull it toward the ring.
  // "Ring side" is by the walk there, not the crow's flight: on winding roads the two differ.
  const b = game.board;
  const toRing = walkField(game, ring);
  const at = (p: Pt) => toRing[p.y * b.width + p.x]!;
  // A wisp may hang over lava: measure it from the nearest ground.
  const ground = (p: Pt): Pt | null => {
    let best: Pt | null = null;
    for (let r = 0; r <= 3 && !best; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const q = pt(p.x + dx, p.y + dy);
          if (b.inside(q) && at(q) >= 0 && (!best || at(q) < at(best))) best = q;
        }
    return best;
  };
  // Step down the walk toward the ring.
  const downhill = (from: Pt, steps: number): Pt => {
    let p = from;
    for (let k = 0; k < steps; k++) {
      let next: Pt | null = null;
      for (const { x: dx, y: dy } of DIRS) {
        const q = pt(p.x + dx, p.y + dy);
        if (b.inside(q) && at(q) >= 0 && at(q) < at(next ?? p) && b.canStep(p, dx, dy, Mover.Walker)) next = q;
      }
      if (!next) break;
      p = next;
    }
    return p;
  };
  const myWay = at(me.pos);
  // The wisp to fetch: the one with the shortest trip, me to it and on to the ring, by the walk both
  // ways (on winding roads the crow's flight says little). Once picked it is kept until it is in the
  // ring or the ring moves on, so a long walk round isn't given up halfway for another.
  const ringKey = `${ring.x},${ring.y}`;
  const tr = botTraces(game).get(me.id);
  const groundedAll = mine.map((w) => ({ w, g: ground(w.pos) })).filter((t): t is { w: Wisp; g: Pt } => t.g !== null);
  // A wisp that wouldn't budge (snagged on a corner) is left for this ring.
  const snagged = tr?.fetchRing === ringKey ? (tr.snagged ?? []) : [];
  const grounded = groundedAll.filter((t) => !snagged.includes(t.w.id) || groundedAll.every((o) => snagged.includes(o.w.id)));
  let trip = tr?.fetchRing === ringKey ? grounded.find((t) => t.w.id === tr.fetch) : undefined;
  if (!trip) {
    const fromMe = new Int32Array(b.width * b.height).fill(-1);
    fromMe[me.pos.y * b.width + me.pos.x] = 0;
    const queue: Pt[] = [me.pos];
    for (let n = 0; n < queue.length; n++) {
      const p = queue[n]!;
      for (const { x: dx, y: dy } of DIRS) {
        const q = pt(p.x + dx, p.y + dy);
        if (!b.inside(q) || fromMe[q.y * b.width + q.x]! >= 0 || !b.canStep(p, dx, dy, Mover.Walker)) continue;
        fromMe[q.y * b.width + q.x] = fromMe[p.y * b.width + p.x]! + 1;
        queue.push(q);
      }
    }
    const walkTo = (p: Pt) => fromMe[p.y * b.width + p.x]!;
    trip = grounded
      .map((t) => ({ ...t, cost: (walkTo(t.g) < 0 ? 999 : walkTo(t.g)) + at(t.g) - (t.w.golden ? 8 : 0) }))
      .sort((x, y) => x.cost - y.cost)[0];
  }
  if (!trip) return walk(mine[0]!.pos, `bonfire: go to wisp ${mine[0]!.id}`);
  note(game, me.id, { fetchRing: ringKey, snagged });
  const w = trip.w;
  note(game, me.id, { fetch: w.id });
  // Where to pull it from: of the tiles that can see it down a clear line, the one nearest the ring by
  // the walk there. On a straight road that is as far ahead as the staff reaches; at a corner it is the
  // corner, and the next pull takes it on from there.
  const wAt = at(trip.g);
  let best: Pt | null = null;
  for (let dy = -PULL_REACH; dy <= PULL_REACH; dy++)
    for (let dx = -PULL_REACH; dx <= PULL_REACH; dx++) {
      const q = pt(w.pos.x + dx, w.pos.y + dy);
      if ((!dx && !dy) || !b.inside(q)) continue;
      const a = at(q);
      if (a < 0 || a >= wAt || (best && (a > at(best) || (a === at(best) && cheb(q, me.pos) >= cheb(best, me.pos))))) continue;
      if (!game.inReach({ ...me, pos: q, mode: "pull" }, w) || !clearPull(game, w.pos, q)) continue;
      best = q;
    }
  if (best) {
    // Close enough to the best spot already, and the wisp still has ground to cover: pull from here.
    const here = game.inReach({ ...me, mode: "pull" }, w) && clearPull(game, w.pos, me.pos) && myWay >= 0 && myWay < wAt && cheb(me.pos, w.pos) > 1;
    if (samePt(best, me.pos) || (here && myWay <= at(best) + 2)) {
      note(game, me.id, { intent: `bonfire: drag wisp ${w.id} toward the ring` });
      return { action: { kind: "staff", wisp: w.id }, toggleMode: fixMode };
    }
    // Can't get to that spot (it is up a ledge from here): after a few ticks going nowhere, leave this wisp.
    const spot = `walk:${w.id}:${me.pos.x},${me.pos.y}`;
    const stuck = tr?.dragAt === spot ? (tr.dragFor ?? 0) + 1 : 0;
    note(game, me.id, { dragAt: spot, dragFor: stuck });
    if (stuck >= 4) {
      note(game, me.id, { snagged: [...snagged, w.id], fetch: undefined, dragFor: 0 });
      return null;
    }
    return walk(best, `bonfire: fetch wisp ${w.id} from ${off(game, best)}`);
  }
  return walk(trip.g, `bonfire: go to wisp ${w.id}`);
}

/**
 * How near a nightshade must be before a bot in the dark runs for the light, and how near to a wisp before
 * the bot leaves it be. A nightshade sees as far as NIGHT.sight and keeps pace with a lamplighter, so
 * anything closer than that in the dark is already being hunted.
 */
const NIGHT_FLEE = NIGHT.sight + 4;
/** How many ticks before nightfall a bot out in the dark turns for a light. */
const DUSK_HOME = 10;
const NIGHT_AVOID = NIGHT.sight;
/** How far a bot will go out of its way, by day, to take a lamp post. */
const LAMP_RANGE = 12;

/** The walkable tile beside `at` (or `at` itself) nearest to `from`. */
function nearestWalkable(game: Game, at: Pt, from: Pt): Pt | null {
  let best: Pt | null = null;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const q = pt(at.x + dx, at.y + dy);
      if (!game.board.inside(q) || !game.board.passable(q, Mover.Walker)) continue;
      if (!best || cheb(q, from) < cheb(best, from)) best = q;
    }
  return best;
}

// ---------------------------------------------------------------- Dark Harvest
// A bot gathers by default: it takes the wisp and brazier that make the shortest job, riding a lantern
// line or stepping through a teleport stone when that is the quicker way there, and it leaves a wisp by
// the rails for the Harvest Cart when the cart is coming. Now and then one goes through the arch and
// hunts a quarter as a mask. A gatherer a mask is closing on burns a wisp and turns on it if it can; if
// it can't, it gets out of the mask's sight: onto a light band, into the long grass, or away down a
// lantern line.
// A bot is told what a player's screen would show and no more (Game.harvestSees): its own guild's wisps
// and people wherever they are, and rivals, their wisps and the cart only where it can see them. What
// it saw a moment ago it remembers, and a guild's bots tell each other.

/** What one bot remembers from tick to tick. */
/**
 * How a cage tried to trap the one it was after: where it came down against them, as so many tiles ahead of the
 * way they were going and so many to their right (or, if they were standing, how far off them it was).
 */
interface CageTrap {
  ahead: number;
  right: number;
  standing: boolean;
}

/** The way someone is going, one of the eight, from where they were a tick ago (or null if they were standing). */
function goingOf(p: { pos: Pt; prev: Pt }): Pt | null {
  const x = Math.sign(p.pos.x - p.prev.x), y = Math.sign(p.pos.y - p.prev.y);
  return x || y ? pt(x, y) : null;
}

/** A cage's trap, from where it came down and where its mark was and was going. */
export function cageTrap(cage: Pt, mark: Pt, going: Pt | null): CageTrap {
  const dx = cage.x - mark.x, dy = cage.y - mark.y;
  if (!going) return { ahead: 0, right: Math.hypot(dx, dy), standing: true };
  const n = Math.hypot(going.x, going.y), fx = going.x / n, fy = going.y / n;
  // (y grows southward, so a walker going north (0,-1) has east (1,0) on its right.)
  return { ahead: dx * fx + dy * fy, right: dx * -fy + dy * fx, standing: false };
}

/** Where `trap` would come down on someone at `at` going `going` (on the spot, if the way they go is no clue). */
export function cageTrapAt(trap: CageTrap, at: Pt, going: Pt | null): { x: number; y: number } {
  if (trap.standing || !going) return { x: at.x, y: at.y };
  const n = Math.hypot(going.x, going.y), fx = going.x / n, fy = going.y / n;
  return { x: at.x + trap.ahead * fx - trap.right * fy, y: at.y + trap.ahead * fy + trap.right * fx };
}

/** Where someone a cage was after ended up, as far as a bot saw: on a light band, in long grass, where they stood, or elsewhere. */
type CageReact = "light" | "grass" | "stayed" | "other";

/**
 * The nearest cover from `at` of one kind, within 14 tiles: a tile of light band, or of long grass far enough off
 * that a mask where they stood couldn't see in. (Where someone who hears a cage and can't see it would run.)
 */
/** Lighthouse Point: when each mask bot came onto the lighthouse island. */
const onLight = new WeakMap<Game, Map<number, number>>();

/**
 * Lighthouse Point: a mask bot takes the drowned road ahead of the beam, to the island across or the lighthouse
 * island, whichever the beam reaches last; and off the lighthouse island again once there's nobody to hunt there.
 *
 * TODO (Ladi, 23 Dec): refine bot behaviour on Lighthouse Point. Mask bots use the drowned road unevenly: seeded bot
 * rounds of 9 minutes had 2, 3, 7, 7 and 8 dives between eight bots, and unseeded ones 2 to 13. Bots also never plan
 * round the Ferry's timetable or leave the lighthouse island as its nightshades build up.
 */
function roadMove(game: Game, me: Lamplighter, h: HarvestRole, prey: readonly Lamplighter[], walk: (to: Pt, why: string) => Command | null, takes: () => boolean, linger: number): Command | null | undefined {
  const plan = game.shrine.gimmicks.harvest!, isles = plan.isles!, c = game.board.center;
  const here = quarterOf(plan, me.pos.x - c.x, me.pos.y - c.y);
  const ends = [h.quarter, oppositeIsle(isles, h.quarter), PLAZA].filter((e) => game.roadGoes(h.quarter, here, e) && game.roadEnd(here, e) && game.roadEnd(e, here));
  if (!ends.length) return undefined;
  // Ticks until the beam reaches a spot (a lap, if it never does: the lighthouse island).
  const until = (p: Pt) => {
    for (let k = 0; k < SWEEP.lap; k += 2) if (inSweep(plan, p.x - c.x, p.y - c.y, game.tick + k)) return k;
    return SWEEP.lap;
  };
  const best = () => [...ends].sort((a, b) => until(game.roadEnd(b, here)!) - until(game.roadEnd(a, here)!))[0]!;
  const go = (to: number, why: string): Command | null => {
    const end = game.roadEnd(here, to)!;
    if (cheb(me.pos, end) <= ROAD.reach) {
      note(game, me.id, { intent: `harvest mask: diving, ${why}` });
      return { hv: { k: "dive", q: to } };
    }
    return walk(end, `harvest mask: to the drowned road, ${why}`);
  };
  let seen = onLight.get(game);
  if (!seen) onLight.set(game, (seen = new Map()));
  if (here !== PLAZA) seen.delete(me.id);
  if (here >= ISLE0) {
    const end = game.roadEnd(here, ends[0]!)!, walkFor = cheb(me.pos, end) + 4;
    // The beam is coming: to the road while there's time, and under.
    if (until(me.pos) <= walkFor + 8 || until(end) <= walkFor + 4) return takes() ? go(best(), "ahead of the beam") : undefined;
    return undefined;
  }
  if (here === PLAZA) {
    if (!seen.has(me.id)) seen.set(me.id, game.tick);
    const quiet = !prey.some((p) => cheb(p.pos, me.pos) <= 14);
    if (quiet && game.tick - seen.get(me.id)! > 25 * linger) {
      const to = best();
      if (until(game.roadEnd(to, here)!) > 45 && takes()) return go(to, "back out to the islands");
    }
  }
  return undefined;
}

function coverFrom(game: Game, at: Pt, kind: "light" | "grass"): Pt | null {
  const plan = game.shrine.gimmicks.harvest, c = game.board.center, b = game.board;
  if (!plan) return null;
  for (let r = 1; r <= 14; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const p = pt(at.x + dx, at.y + dy);
        if (!b.inside(p) || !b.passable(p, Mover.Walker)) continue;
        if (kind === "light" ? quarterOf(plan, p.x - c.x, p.y - c.y, game.tick) < 0 : r >= HARVEST.grassSeeMask + 2 && quarterOf(plan, p.x - c.x, p.y - c.y) >= 0 && inGrass(plan, p.x - c.x, p.y - c.y)) return p;
      }
  return null;
}

interface HarvestMem {
  /** The tick it next goes for a mask, ticks with nothing to hunt, and the tick it last asked at the arch (-1 never, -2 on its way there). */
  maskAt: number;
  idle: number;
  asked: number;
  /** A mask: where the gatherer it was after was last seen, and when. */
  lost: { at: Pt; tick: number } | null;
  /** A mask's beat: the brazier it is walking to (an index into game.braziers) and since when, the last few it has been by, and how long it has stood still. */
  beat: { i: number; since: number } | null;
  been: number[];
  still: number;
  /** Choosing where to land: how many places it has looked at, and a rival wisp the looks have shown. */
  looks: number;
  bait: Pt | null;
  /** A gatherer: where it last saw a mask close by (or the mark of one landing), and when. */
  scare: { at: Pt; tick: number } | null;
  /** Where it set out for to get out of that mask's sight, and what is there. */
  refuge: { at: Pt; why: string } | null;
  /** A hidden cage heard charging: where the bot stood when the hum began, and the tick the cage showed (if it has). */
  hum: { at: Pt; tick: number; shown: number; going: Pt | null } | null;
  /** How the last few cages it saw tried to trap the one each was after (newest last). */
  cages: CageTrap[];
  /** Where the last few cages it heard came down, against where it stood when each began to hum (newest last). */
  offsets: Pt[];
  /** Which of those it goes by this round, when its style leaves that to it. */
  reads: "trap" | "offset" | null;
  /** The cage charges already counted in `cages` (by mask and tick), so that one seen for three ticks counts once. */
  cagesSeen: string[];
  /** (A cagey bot.) Where the last few that cages were after ended up, as far as it saw. */
  reacts: CageReact[];
  /** The cages it is watching now: who each is after, where they were when it began watching, and where last seen. */
  watching: Map<number, { target: number; from: Pt; last: Pt }>;
  /** (A cagey cage.) Who it is setting a trap for, and (once it is coming down) until when it holds whatever is under it. */
  stalk: number | null;
  ambush: number;
  /** (A cage.) How many ticks it means to hold its catch, which says how wide it comes down. */
  cageHold: number;
  /** The wisp it is taking to the cart, and the rail tile (an index into the loop) it means the cart to find it by. */
  meet: { wisp: number; j: number } | null;
  /** A long walk in hand: where it is going in the end, and the stretch of it ordered now. */
  leg: { to: Pt; via: Pt } | null;
  /** Wisps it stood beside and found no way to pull toward a brazier (a thicket between): by wisp and brazier, where the wisp lay and when. */
  stuck: Map<string, { at: Pt; tick: number }>;
  /** (With habits, from here on.) Its guild's wisps it knows of: where each was when it last kept track of it, and when. */
  known: Map<number, { at: Pt; tick: number }>;
  /** The tick it next looks the whole map over, and the tick it last knew where the cart was. */
  glanceAt: number;
  cartSeen: number;
  /** Masks (and landings) in view: since when, when last, and the tick it notices each. */
  spotted: Map<number, { last: number; from: number }>;
  /** The quarter it likes best this round (Harvest Cross), and whether it heeds its guild's word on this hunt. */
  favourite: number;
  heeds: boolean;
  /** Its personality this round, and its level's habits as that has them. */
  temper: Temper;
  habits: HarvestHabits | undefined;
  /** Where it last was as a gatherer, the last hurt it took, and the places where it was caught. */
  last: { at: Pt; hurt: number } | null;
  burnt: { at: Pt; tick: number }[];
  /** The masks it has seen rivals wear, newest last, and when it last saw each rival's. */
  worn: MaskKind[];
  wornAt: Map<number, number>;
  /** A fright it is panicking at: until when, and to where (or on the spot, or for the light). */
  fright: { until: number; to: Pt | null; light: boolean } | null;
  /** A mask: what it was in the middle of a tick ago, and the tick until which it rests. */
  doing: string;
  restUntil: number;
  /** A mask with the beam on its way: whether it thinks of the drowned road this time, and when it made up its mind. */
  road: { tick: number; takes: boolean } | null;
  /** How it goes about the wisp it is on: cleanly, clicked from where it stood, or from close up (first walking up to it, then by short pulls). */
  manner: { wisp: number; at: Pt; tick: number; since: number; how: "clean" | "drag" | "close" | "short"; angle: boolean } | null;
}

/** The pull each bot has in hand: which wisp to which brazier, the nearest it has got the wisp, and when that was. */
const pullsFor = new WeakMap<Game, Map<number, { tag: string; best: number; tick: number; /** Close by and still short: it is being drawn in from on the brazier itself, since this tick. */ close?: number }>>();

/** Lighthouse Point: the island each bot last boarded the Ferry at, so that it doesn't step straight back off there. */
const ferryFrom = new WeakMap<Game, Map<number, number>>();

/** What a guild's bots tell each other. */
interface HarvestTeam {
  /** Rival gatherers seen out in the dark: where, and when. */
  tips: Map<number, { at: Pt; tick: number }>;
  /** The cart as one of them last saw it: where on its loop, how fast, and when. */
  cart: { i: number; tick: number; speed: number } | null;
  /** The wisp each gatherer has set out for, so that two of them don't make the same trip: who, and the tick they last meant it. */
  claims: Map<number, { by: number; tick: number }>;
}

const harvestPlans = new WeakMap<Game, Map<number, HarvestMem>>();
const harvestTeams = new WeakMap<Game, Map<number, HarvestTeam>>();

/**
 * A gatherer gets away from a mask within `flee` tiles and a defender goes for one within `fight`. A bot's
 * masks come `maskEvery` ticks apart and last `maskFor`; with nothing in sight for `bored` ticks it comes
 * off early. A mask goes to where it last saw someone for `lost` ticks, and a guild acts on a sighting for
 * `word`. A gatherer goes on to its hiding place, or lies low in the grass, for `lie` ticks after it last saw
 * the mask (unless it is by then more than `clear` tiles from the spot), and for `wary` ticks leaves the wisps
 * within `wide` tiles of that spot.
 * A lantern line or stone is worth taking on a walk of `hopOver` ticks or more that it shortens by `hopSaves`.
 * A walk of more than `stretch` tiles is ordered that much at a time (the game finds a whole path at once,
 * and one right across this map costs it a good part of a tick).
 * A wisp it can't pull toward a brazier from where it lies goes elsewhere for the next `stuck` ticks, while it is
 * within `stuckBy` tiles of that place (so that it isn't brought straight back to the same thicket).
 * The cart: the guild trusts its last sight of it for `cartNews` ticks, leaves a wisp by the rails no more
 * than `cartAhead` ticks ahead of it, pulls one at most `cartPull` tiles to get it there, and sets out only
 * with `cartSpare` ticks in hand.
 */
const HV_BOT = { flee: 9, fight: 12, maskEvery: 220, maskFor: 110, bored: 80, lost: 12, word: 60, lie: 10, clear: 24, wary: 40, wide: 10, hopOver: 12, hopSaves: 5, stretch: 26, stuck: 60, stuckBy: 30, cartNews: 60, cartAhead: 45, cartPull: 9, cartSpare: 4, cageOff: [9, 10, 11, 8], cageMemory: 3, reactMemory: 5 };

/** A lantern line or a pair of teleport stones, one way: come to `from` on foot and `ticks` later you are at `to`. */
interface Hop {
  from: Pt;
  to: Pt;
  ticks: number;
  by: "line" | "stone";
}

const hopCache = new WeakMap<Game, Hop[]>();

function harvestHops(game: Game): Hop[] {
  let hops = hopCache.get(game);
  if (hops) return hops;
  const c = game.board.center;
  hops = [];
  for (const [a, b] of game.shrine.gimmicks.harvest?.lines ?? []) {
    const A = pt(c.x + a![0]!, c.y + a![1]!), B = pt(c.x + b![0]!, c.y + b![1]!), ticks = Math.ceil(cheb(A, B) / HARVEST.lineSpeed);
    hops.push({ from: A, to: B, ticks, by: "line" }, { from: B, to: A, ticks, by: "line" });
  }
  for (const [ax, ay, bx, by] of game.shrine.gimmicks.stones ?? []) {
    const A = pt(ax!, ay!), B = pt(bx!, by!);
    hops.push({ from: A, to: B, ticks: 1, by: "stone" }, { from: B, to: A, ticks: 1, by: "stone" });
  }
  // Lighthouse Point's teleporters go one way only.
  for (const [ax, ay, bx, by] of game.shrine.gimmicks.portals ?? []) hops.push({ from: pt(ax!, ay!), to: pt(bx!, by!), ticks: 1, by: "stone" });
  hopCache.set(game, hops);
  return hops;
}

/** Each walkable tile's piece of land (an island, a home, the lighthouse island), or -1 for the sea. Only for maps of islands. */
const landCache = new WeakMap<Game, Int32Array>();
function landOf(game: Game): Int32Array {
  let land = landCache.get(game);
  if (land) return land;
  const b = game.board, W = b.width;
  land = new Int32Array(b.tiles.length).fill(-1);
  let n = 0;
  for (let i = 0; i < land.length; i++) {
    if (land[i] !== -1 || !b.passable(pt(i % W, Math.floor(i / W)), Mover.Walker)) continue;
    const open = [i];
    land[i] = n;
    while (open.length) {
      const k = open.pop()!, p = pt(k % W, Math.floor(k / W));
      for (const d of DIRS) {
        const q = k + d.y * W + d.x;
        if (land[q] === -1 && b.canStep(p, d.x, d.y, Mover.Walker)) (land[q] = n), open.push(q);
      }
    }
    n++;
  }
  landCache.set(game, land);
  return land;
}

/**
 * Over a sea of islands: the quickest chain of teleporters from `from` to `to`, its first one, and the whole trip's
 * length in ticks. Null when there is no way.
 */
function isleWay(game: Game, from: Pt, to: Pt, guild?: number): { first: Pt; ticks: number; hop: Hop | null } | null {
  const land = landOf(game), W = game.board.width;
  // (A spot nobody stands on, such as a brazier, is on the land round it.)
  const landAt = (p: Pt) => {
    for (let r = 0; r <= 2; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const n = land[(p.y + dy) * W + p.x + dx];
          if (n !== undefined && n >= 0) return n;
        }
    return -1;
  };
  const goal = landAt(to), here = landAt(from);
  if (here === goal) return { first: to, ticks: runTicks(from, to), hop: null };
  // Dijkstra over where each teleporter lets you out, from where you stand. (Only a handful of teleporters: plain arrays do.)
  // An escape teleporter is one more, for whoever's home it takes them to.
  const start = guild === undefined ? undefined : game.shrine.starts[guild]?.[0];
  const escapes: Hop[] = start ? (game.shrine.gimmicks.escapes ?? []).map(([x, y]) => ({ from: pt(x!, y!), to: start, ticks: 1, by: "stone" })) : [];
  const hops = [...harvestHops(game).filter((h) => h.by === "stone"), ...escapes];
  const best = hops.map(() => Infinity), firstOf: (Hop | null)[] = hops.map(() => null), done = hops.map(() => false);
  const at = (i: number) => land[hops[i]!.from.y * W + hops[i]!.from.x];
  hops.forEach((h, i) => {
    if (at(i) === here) (best[i] = runTicks(from, h.from) + 1 + h.ticks), (firstOf[i] = h);
  });
  let out: { first: Pt; ticks: number; hop: Hop | null } | null = null;
  for (;;) {
    let i = -1;
    for (let k = 0; k < hops.length; k++) if (!done[k] && best[k]! < Infinity && (i < 0 || best[k]! < best[i]!)) i = k;
    if (i < 0) break;
    done[i] = true;
    const h = hops[i]!, there = land[h.to.y * W + h.to.x];
    if (there === goal) {
      const t = best[i]! + runTicks(h.to, to);
      if (!out || t < out.ticks) out = { first: firstOf[i]!.from, ticks: t, hop: firstOf[i]! };
      continue;
    }
    for (let k = 0; k < hops.length; k++) {
      if (done[k] || at(k) !== there) continue;
      const t = best[i]! + runTicks(h.to, hops[k]!.from) + 1 + hops[k]!.ticks;
      if (t < best[k]!) (best[k] = t), (firstOf[k] = firstOf[i]!);
    }
  }
  return out;
}

/**
 * Would a wisp at `at`, pulled by a gatherer standing on `from`, go over a teleport stone on its way in?
 * (A wisp that touches one is at its partner, the width of the map away.)
 */
function overStone(game: Game, from: Pt, at: Pt): boolean {
  const stones = harvestHops(game).filter((hop) => hop.by === "stone");
  if (!stones.length) return false;
  let w = at;
  for (let t = 0; t < PULL_REACH + 2; t++) {
    const off = flingOffset(from, w, "pull");
    if (!off.x && !off.y) return false;
    const mv = wispMove(game.board, w, Math.sign(off.x), Math.sign(off.y), Math.abs(off.x), Math.abs(off.y));
    if (!mv || mv.bounce) return false;
    w = pt(w.x + mv.step[0], w.y + mv.step[1]);
    if (stones.some((hop) => samePt(hop.from, w))) return true;
  }
  return false;
}

/** Ticks to run from one tile to another: two tiles a tick as the crow flies. (A light band is quicker and a thicket in the way slower, but it is near enough.) */
const runTicks = (a: Pt, b: Pt) => cheb(a, b) / 2;

/**
 * The quickest way for a gatherer to get from `from` to `to`: on foot, or by one lantern line or pair of
 * stones when that takes a good piece out of the trip. `first` is where to walk to now.
 */
export function harvestWay(game: Game, from: Pt, to: Pt, guild?: number): { first: Pt; ticks: number; hop: Hop | null } {
  // Over the sea there is no walking: only a chain of teleporters. (No way at all, and it might as well walk at it.)
  if (game.shrine.gimmicks.harvest?.isles) return isleWay(game, from, to, guild) ?? { first: to, ticks: Infinity, hop: null };
  const foot = { first: to, ticks: runTicks(from, to), hop: null as Hop | null };
  if (foot.ticks < HV_BOT.hopOver) return foot;
  let best = foot;
  for (const hop of harvestHops(game)) {
    // A tick to step on, and the ride or the stone's blink.
    const ticks = runTicks(from, hop.from) + 1 + hop.ticks + runTicks(hop.to, to);
    if (ticks < best.ticks) best = { first: hop.from, ticks, hop };
  }
  return best.ticks <= foot.ticks - HV_BOT.hopSaves ? best : foot;
}

function harvestCommand(game: Game, me: Me, style: BotStyle, rand: () => number): Command | null {
  const hint: { onto: Pt | null } = { onto: null };
  const cmd = harvestThink(game, me, style, rand, hint);
  return me.hv!.role === "gatherer" && !me.hv!.ride ? harvestStep(game, me, cmd, hint.onto) : cmd;
}

/**
 * Whoever ends a tick on a lantern line's post, or on a teleport stone, is carried off. A gatherer whose
 * walk isn't meant to take one (`onto` is the one it does mean) breaks step a tile short of it, and passes
 * over it on the next tick.
 */
export function harvestStep(game: Game, me: Me, cmd: Command | null, onto: Pt | null): Command | null {
  const act = cmd?.action ?? me.action;
  if (act.kind !== "walk") return cmd;
  const run = game.onBand(me.pos) ? HARVEST.bandRun : 2;
  const steps = me.run && me.mudUntil <= game.tick ? (me.speedUntil > game.tick ? Math.max(POWER.speedSteps, run) : run) : 1;
  // (An escape teleporter home is one to keep off too, unless it's the one meant.)
  const outs = (game.shrine.gimmicks.escapes ?? []).map(([x, y]): Hop => ({ from: pt(x!, y!), to: pt(x!, y!), ticks: 1, by: "stone" }));
  const stray = [...harvestHops(game), ...outs].filter((hop) => cheb(hop.from, me.pos) >= 1 && cheb(hop.from, me.pos) <= steps && cheb(hop.from, act.to) < cheb(me.pos, act.to) && !(onto && samePt(onto, hop.from)));
  if (!stray.length) return cmd;
  // The way it will go: the path it is on, or for a new order the one the game is about to find.
  const path = !cmd?.action && me.pathGoal && samePt(me.pathGoal, act.to) ? me.path : game.board.walkPath(me.pos, act.to);
  const n = Math.min(steps, path.length), end = path[n - 1];
  if (n < 2 || !end || !stray.some((hop) => samePt(hop.from, end))) return cmd;
  note(game, me.id, { intent: `${botTraces(game).get(me.id)?.intent ?? "harvest"} (a short step, so as not to be carried off at ${off(game, end)})` });
  return { ...cmd, action: { kind: "walk", to: path[n - 2]! } };
}

/** The mask a bot takes at the arch: any of the four, and one that no guild-mate is wearing when there is one, so a guild's masks differ. */
export function botMask(game: Game, me: Me, rand: () => number): MaskKind {
  const worn = new Set(game.players.filter((p) => p.guild === me.guild && p.id !== me.id && p.hv && p.hv.role !== "gatherer").map((p) => p.hv!.kind));
  const free = MASK_KINDS.filter((k) => !worn.has(k)), from = free.length ? free : MASK_KINDS;
  return from[Math.min(from.length - 1, Math.floor(rand() * from.length))]!;
}

/** A bot's personality for the round: one that no guild-mate has while there is one, if its level has them. */
function temperOf(style: BotStyle, rand: () => number, mates: Temper[]): { temper: Temper; habits: HarvestHabits | undefined } {
  if (!style.habits?.tempers.length) return { temper: "steady", habits: style.habits };
  const all = style.habits.tempers, free = all.filter((t) => !mates.includes(t)), from = free.length ? free : all;
  const temper = from[Math.min(from.length - 1, Math.floor(rand() * from.length))]!;
  return { temper, habits: TEMPERS[temper](style.habits) };
}

/** Is a mask close by now news to it: none was, these last few ticks? */
const startled = (my: HarvestMem, tick: number) => !my.scare || tick - my.scare.tick > HV_BOT.lie;

function harvestThink(game: Game, me: Me, style: BotStyle, rand: () => number, hint: { onto: Pt | null }): Command | null {
  const h = me.hv!, b = game.board, c = b.center, plan = game.shrine.gimmicks.harvest!;
  let mem = harvestPlans.get(game);
  if (!mem) harvestPlans.set(game, (mem = new Map()));
  let my = mem.get(me.id);
  // Each bot's first mask comes at its own time, so a guild's bots don't all go at once.
  if (!my) mem.set(me.id, (my = { maskAt: 60 + Math.floor(rand() * HV_BOT.maskEvery), idle: 0, asked: -1, lost: null, beat: null, been: [], still: 0, looks: 0, bait: null, scare: null, refuge: null, hum: null, cages: [], cagesSeen: [], offsets: [], reads: null, reacts: [], watching: new Map(), stalk: null, ambush: -1, cageHold: 0, meet: null, leg: null, stuck: new Map(), known: new Map(), glanceAt: 0, cartSeen: -9999, spotted: new Map(), favourite: -1, heeds: true, doing: "", restUntil: 0, road: null, manner: null, ...temperOf(style, rand, [...mem].filter(([id]) => game.players.find((p) => p.id === id)?.guild === me.guild).map(([, m]) => m.temper)), last: null, burnt: [], worn: [], wornAt: new Map(), fright: null }));
  let teams = harvestTeams.get(game);
  if (!teams) harvestTeams.set(game, (teams = new Map()));
  let team = teams.get(me.guild);
  if (!team) teams.set(me.guild, (team = { tips: new Map(), cart: null, claims: new Map() }));
  const quarter = (p: Pt) => quarterOf(plan, p.x - c.x, p.y - c.y);
  const near = (p: Pt) => cheb(p, me.pos);
  // The last minute: a Medium bot hurries; a Hard one protects a lead, and without one it gambles.
  const late = game.roundTicks - game.tick <= LATE.ticks ? my.habits?.late ?? "same" : "same";
  const hab = my.habits && late === "hurry" ? hurried(my.habits) : my.habits;
  const lead = game.scores[me.guild]! - Math.max(...game.scores.filter((_, i) => i !== me.guild), 0);
  const safe = late === "play" && lead > 0;
  // Behind by enough for this bot to see it: it takes more risks, and looks harder for what is worth more.
  const bold = !!hab && (-lead >= hab.behind * (plan.isles ? POINT_SCALE : 1) || (late === "play" && lead <= 0));
  if (hab?.learns) {
    // Caught: hurt since it last looked, and back at home. It remembers where that was.
    my.burnt = my.burnt.filter((k) => game.tick - k.tick <= BURNT.ticks);
    if (my.last && me.hurtBy === "eye" && me.hurtAt !== my.last.hurt && cheb(my.last.at, me.pos) > BURNT.near) my.burnt = [...my.burnt, { at: my.last.at, tick: game.tick }].slice(-BURNT.most);
    my.last = h.role === "gatherer" ? { at: me.pos, hurt: me.hurtAt } : null;
  }
  const walk = (to: Pt, why: string): Command | null => {
    note(game, me.id, { intent: why });
    if (me.action.kind === "walk" && samePt(me.action.to, to)) return null;
    return { action: { kind: "walk", to } };
  };
  // The rivals on this bot's screen: everything it does about a rival starts from these.
  const rivals = game.players.filter((p) => p.guild !== me.guild && game.harvestSeesPlayer(me, p));
  // (With habits, a mask makes out fewer of the rivals at the edge of its sight.)
  const linger = hab?.linger ?? 1;
  const gatherers = rivals.filter((p) => p.hv?.role === "gatherer" && (!hab || h.role !== "mask" || near(p.pos) <= hab.sight));
  // What it sees it tells its guild: where a rival is out in the dark (one seen back on a light band has left
  // wherever they were), and where the cart is on its rails.
  for (const p of gatherers)
    if (quarter(p.pos) >= 0) team.tips.set(p.id, { at: p.pos, tick: game.tick });
    else team.tips.delete(p.id);
  const rails = railLoop(b, plan);
  if (game.cart && game.harvestSees(me, rails[game.cart.i]!)) team.cart = { i: game.cart.i, tick: game.tick, speed: game.cartSpeed() };

  if (hab?.expects)
    for (const p of rivals)
      if (p.hv?.role === "mask") {
        // (Out of sight for a good while, it is counted as another go with the mask.)
        if (game.tick - (my.wornAt.get(p.id) ?? -9999) > 60) my.worn = [...my.worn, p.hv.kind].slice(-6);
        my.wornAt.set(p.id, game.tick);
      }
  // A cagey bot watches every cage it can see, its own too, and who each is after (whoever not of the cage's guild
  // is nearest it when it first sees it charge), and keeps how they moved while it could see them.
  if (style.cagey) {
    const sees = (p: Me) => p.id === me.id || p.guild === me.guild || game.harvestSeesPlayer(me, p);
    for (const cage of game.players)
      if (cage.hv?.role === "mask" && cage.hv.kind === "cage" && cage.hv.charge && sees(cage) && !my.watching.has(cage.id)) {
        const mark = game.players.filter((p) => p.guild !== cage.guild && p.hv?.role !== "mask" && sees(p)).sort((x, y) => cheb(x.pos, cage.pos) - cheb(y.pos, cage.pos))[0];
        if (mark) my.watching.set(cage.id, { target: mark.id, from: mark.pos, last: mark.pos });
      }
    for (const [id, w] of my.watching) {
      const cage = game.players.find((p) => p.id === id), mark = game.players.find((p) => p.id === w.target);
      // (Not a jump home, or down a line or through a stone: that is no part of how they got away.)
      if (mark && sees(mark) && cheb(mark.pos, w.last) <= 4) w.last = mark.pos;
      if (cage && sees(cage) && cage.hv?.role === "mask" && cage.hv.charge) continue;
      // Its catch has come (or it has gone from sight): where they ended up. Lost from sight at the edge of the light
      // or of the long grass, that is where they went (a mask can't see onto the cross, nor far into the grass).
      my.watching.delete(id);
      const gone = !mark || !sees(mark), by = (r: number, hit: (p: Pt) => boolean) => DIRS.concat([pt(0, 0)]).some((d) => Array.from({ length: r + 1 }, (_, i) => pt(w.last.x + d.x * i, w.last.y + d.y * i)).some(hit));
      const ended: CageReact =
        quarter(w.last) < 0 || (gone && by(2, (p) => b.inside(p) && quarter(p) < 0)) ? "light"
        : inGrass(plan, w.last.x - c.x, w.last.y - c.y) || (gone && by(1, (p) => inGrass(plan, p.x - c.x, p.y - c.y))) ? "grass"
        : cheb(w.last, w.from) <= 2 ? "stayed" : "other";
      my.reacts = [...my.reacts, ended].slice(-HV_BOT.reactMemory);
    }
  }
  if (h.role === "down" || h.role === "landing" || h.role === "picking") return null;
  if (h.role === "aboard") {
    // On the Ferry: it steps off at the first other island where one of its guild's wisps lies, or after most of a lap.
    const dock = game.ferryDock(), from = ferryFrom.get(game)?.get(me.id);
    if (!dock || dock.isle === from) return null;
    const here = ISLE0 + dock.isle;
    // (Not at an island a rival holds firmly, unless it has been aboard a good while: that hold costs too much to wear down.)
    const t = game.isleTally[dock.isle], firm = !!t && t.holder >= 0 && t.holder !== me.guild && t.tally >= FERRY.claim * 3 && game.tick - h.since < SWEEP.lap * 0.3;
    if ((!firm && game.wisps.some((w) => w.guild === me.guild && quarter(w.pos) === here)) || game.tick - h.since >= SWEEP.lap * 0.6) {
      note(game, me.id, { intent: `harvest: stepping off the Ferry at island ${dock.isle}` });
      return { hv: { k: "alight" } };
    }
    return null;
  }
  if (h.role === "choosing") {
    const homes = game.braziers.filter((z) => z.home >= 0 && z.home !== me.guild).map((z) => z.pos);
    if (hab && h.quarter < 0) my.heeds = hab.word >= 1 || rand() < hab.word;
    const word = !my.heeds ? undefined : [...team.tips.values()].filter((t) => game.tick - t.tick <= HV_BOT.word).sort((x, y) => y.tick - x.tick)[0];
    if (h.quarter < 0) {
      // First a quarter: the one the guild last saw a rival out in. With no word of one, a quarter beside a rival's home.
      my.looks = 0;
      my.bait = null;
      // (Word of one in the plaza: the quarter that side of it.)
      let q = word ? (quarter(word.at) === PLAZA ? quarterFacing(word.at.x - c.x, word.at.y - c.y, plan) : quarter(word.at)) : -1;
      if (!regionsOf(plan).includes(q)) q = -1;
      if (q < 0) {
        const beside = [...new Set(homes.flatMap((z) => regionsBeside(plan, z.x - c.x, z.y - c.y)))], all = regionsOf(plan);
        q = beside.length ? beside[Math.floor(rand() * beside.length)]! : all[Math.floor(rand() * all.length)]!;
      }
      note(game, me.id, { intent: `harvest: choosing quarter ${q}` });
      return { hv: { k: "quarter", q } };
    }
    // (Never where the beam is, or is about to be.)
    const q = h.quarter, inQ = (p: Pt) => maskMay(plan, p.x - c.x, p.y - c.y, q, game.tick) && !inSweep(plan, p.x - c.x, p.y - c.y, game.tick, SWEEP.warn);
    const by = (at: Pt, rings: number[]) => rings.flatMap((r) => DIRS.map((d) => pt(at.x + d.x * r, at.y + d.y * r))).find((p) => game.canLand(p) && inQ(p)) ?? null;
    const land = (at: Pt, why: string): Command => {
      note(game, me.id, { intent: `harvest: landing ${why}, at ${off(game, at)}` });
      return { hv: { k: "land", x: at.x, y: at.y } };
    };
    // Then a spot in it. A rival the look shows: down beside them.
    const prey = gatherers.filter((p) => inQ(p.pos)).sort((x, y) => near(x.pos) - near(y.pos))[0];
    // A cage comes down further off, past where they would see its mark, and walks in unseen.
    const beside = prey && by(prey.pos, h.kind === "cage" ? HV_BOT.cageOff : [3, 4, 5, 6]);
    if (prey && beside) return land(beside, `${h.kind === "cage" ? "out of sight of" : "by"} ${prey.name}`);
    // A rival wisp it shows is worth remembering: something to eat, and somebody will come for it.
    my.bait ??= game.wisps.find((w) => w.guild !== me.guild && inQ(w.pos) && game.harvestSees(me, w.pos))?.pos ?? null;
    // It looks round where the guild last saw a rival, then at the quarter's braziers, the ones nearest the rivals' homes first.
    const out = (p: Pt) => Math.min(999, ...homes.map((z) => cheb(z, p)));
    const spots = [...(word && inQ(word.at) ? [word.at] : []), ...game.braziers.map((z) => z.pos).filter(inQ).sort((x, y) => out(x) - out(y))];
    if (my.looks < Math.min(spots.length, style.looks ?? 8) && HARVEST.choose - (game.tick - h.since) > 2) {
      const at = spots[my.looks++]!;
      note(game, me.id, { intent: `harvest: looking round ${off(game, at)}` });
      return { hv: { k: "hover", x: at.x, y: at.y } };
    }
    // Nobody in any of them: down by a wisp of theirs, or by the first place it looked.
    const bait = my.bait && by(my.bait, [2, 3]);
    if (bait) return land(bait, "by a rival wisp");
    const first = spots[0] && by(spots[0], [2, 3, 4]);
    if (first) return land(first, "where they may come");
    note(game, me.id, { intent: "harvest: choosing a landing" });
    return null;
  }
  if (h.role === "mask") {
    if (h.back >= 0 || h.jump) return null;
    const kind = h.kind, k = MASK[kind];
    if (hab?.rest) {
      // What it was at has just ended (a gaze, a dash, a leap, a meal, a dive): now and then it takes a moment.
      const doing = h.charge ? "gaze" : h.dash ? "dash" : h.eat ? "eat" : h.dive ? "dive" : "";
      if (my.doing && !doing && rand() < hab.rest.chance) my.restUntil = game.tick + hab.rest.ticks[0] + Math.floor(rand() * (hab.rest.ticks[1] - hab.rest.ticks[0] + 1));
      my.doing = doing;
      if (game.tick < my.restUntil) {
        note(game, me.id, { intent: `harvest mask: taking a moment` });
        return me.action.kind === "idle" ? null : { action: { kind: "idle" } };
      }
    }
    // A fist that missed its dash lies where it stopped: nothing it asks for is heard.
    if (game.tick < h.stuck) return null;
    const q = h.quarter, inQ = (p: Pt) => maskMay(plan, p.x - c.x, p.y - c.y, q, game.tick);
    // Lighthouse Point: the drowned road, ahead of the beam.
    if (plan.isles && h.charge === null && h.eat === null) {
      // (Whether it thinks of the road at all it settles once for each time the beam comes round.)
      const takes = () => {
        if (!hab || hab.road >= 1) return true;
        if (!my!.road || game.tick - my!.road.tick > SWEEP.lap / 4) my!.road = { tick: game.tick, takes: rand() < hab.road };
        return my!.road.takes;
      };
      const road = roadMove(game, me, h, gatherers, walk, takes, linger);
      if (road !== undefined) return road;
    }
    const nearest = (x: { pos: Pt }, y: { pos: Pt }) => near(x.pos) - near(y.pos);
    const far = (p: Pt) => Math.hypot(p.x - me.pos.x, p.y - me.pos.y);
    const gaze = (at: Pt, why: string): Command => {
      note(game, me.id, { intent: why });
      return { hv: { k: "gaze", x: at.x, y: at.y } };
    };
    /** A cage's catch, held `hold` ticks (none: a tap, let go at once). */
    const cage = (hold: number, why: string): Command => {
      my!.cageHold = hold;
      if (hold > 0) return gaze(me.pos, why);
      note(game, me.id, { intent: why });
      return { hv: { k: "release" } };
    };
    const turn = (id: number) => game.players.findIndex((p) => p.id === id);
    /**
     * Where someone will stand when this mask's turn comes on the tick `at`, if they keep going as they are.
     * (Everyone moves once a tick, in turn: someone whose turn comes after the mask's has made one move fewer.)
     */
    const ahead = (p: { id: number; pos: Pt; prev: Pt }, at: number) => {
      const n = Math.max(0, at - game.tick - (turn(p.id) > turn(me.id) ? 1 : 0)), vx = p.pos.x - p.prev.x, vy = p.pos.y - p.prev.y;
      return Math.max(Math.abs(vx), Math.abs(vy)) > 3 ? p.pos : pt(p.pos.x + vx * n, p.pos.y + vy * n);
    };
    // Whoever its gaze could reach, in the open.
    const inReach = gatherers.filter((p) => far(p.pos) <= k.len && b.canSee(me.pos, p.pos)).sort(nearest);
    if (kind === "cage") {
      // Its catch is held for as long as it means to (so as wide as it means it to come down), then let go.
      if (h.charge && h.charge.at === null) {
        if (game.tick - (h.charge.held ?? game.tick) >= my.cageHold) {
          note(game, me.id, { intent: `harvest cage: letting go, ${cageReach(game.tick - (h.charge.held ?? game.tick))} tiles wide` });
          return { hv: { k: "release" } };
        }
        note(game, me.id, { intent: `harvest cage: holding its catch, unseen` });
        return null;
      }
      // What its catch would take: whoever and whatever is under it, whatever stands between.
      const wide = h.charge?.reach ?? HARVEST.cageTap;
      const under = gatherers.filter((p) => inRound(me.pos, p.pos, wide)).sort(nearest)[0];
      const meal = game.wisps.find((w) => w.guild !== me.guild && inRound(me.pos, w.pos, wide));
      if (h.charge) {
        // Its catch is under way, and it holds for as long as there is something under it to take. With nothing
        // left there it lets the catch go, for whatever comes next below. (A trap it set holds to the end: the one
        // it is for is not there yet.)
        if (game.tick <= my.ambush) {
          note(game, me.id, { intent: `harvest cage: coming down, waiting for them to run in` });
          return null;
        }
        if (under || meal) {
          my.idle = 0;
          if (under) my.lost = { at: under.pos, tick: game.tick };
          note(game, me.id, { intent: `harvest cage: coming down over ${under ? under.name : `wisp ${meal!.id}`}` });
          return null;
        }
      } else if (style.cagey) {
        // Hard: it plays the hum. Whoever hears it runs, most likely for the nearest light, so it comes down where
        // they will be when its catch lands: in the way of someone on the move, or between someone busy where they
        // stand and their nearest light.
        // (The shortest hold that has them under it when it comes down: a wider catch is a longer wait.)
        let lead: { p: Me; hold: number } | undefined;
        for (const p of gatherers)
          if (!samePt(p.pos, p.prev) && !lead)
            for (let hold = 0; hold <= HARVEST.cageHold && !lead; hold += HARVEST.cageGrow)
              if (inRound(me.pos, ahead(p, game.tick + 1 + hold + k.charge), cageReach(hold))) lead = { p, hold };
        if (lead && rand() >= style.sloppiness) {
          my.idle = 0;
          my.lost = { at: lead.p.pos, tick: game.tick };
          return cage(lead.hold, `harvest cage: coming down where ${lead.p.name} is going`);
        }
        // Whoever it is setting a trap for, while they are in sight; or else someone busy where they stand.
        const stalked = my.stalk === null ? undefined : gatherers.find((p) => p.id === my.stalk && inQ(p.pos) && cheb(p.pos, me.pos) <= HARVEST.cageHear + 4);
        const busy = stalked ?? gatherers.filter((p) => samePt(p.pos, p.prev) && inQ(p.pos) && cheb(p.pos, me.pos) <= HARVEST.cageHear + 2).sort(nearest)[0];
        my.stalk = null;
        const trap = (who: Me, why: string) => {
          my.idle = 0;
          my.lost = { at: who.pos, tick: game.tick };
          // A trap is held to its widest.
          my.ambush = game.tick + 1 + HARVEST.cageHold + k.charge;
          return cage(HARVEST.cageHold, why);
        };
        // With some seen, it goes by where the last few ended up once a cage began on them (the likeliest of: their
        // nearest light, long grass, or where they stood), and comes down over that place for this one, close enough
        // that they hear it and run.
        const likeliest = (["light", "grass", "stayed"] as const).map((r) => [r, my.reacts.filter((x) => x === r).length] as const).sort((x, y) => y[1] - x[1])[0]!;
        const then = busy && likeliest[1] > 0 ? (likeliest[0] === "stayed" ? busy.pos : coverFrom(game, busy.pos, likeliest[0])) : null;
        if (busy && then) {
          let spot: Pt | null = null;
          for (let dy = -k.len; dy <= k.len; dy++)
            for (let dx = -k.len; dx <= k.len; dx++) {
              const p = pt(then.x + dx, then.y + dy);
              if (!b.inside(p) || !inQ(p) || !b.passable(p, Mover.Walker) || !inRound(p, then, k.len) || cheb(p, busy.pos) > HARVEST.cageHear) continue;
              if (!spot || near(p) < near(spot)) spot = p;
            }
          if (spot && samePt(spot, me.pos)) {
            if (rand() >= style.sloppiness) return trap(busy, `harvest cage: coming down where ${busy.name} will run to (${likeliest[0]})`);
          } else if (spot) {
            my.stalk = busy.id;
            return walk(spot, `harvest cage: to where ${busy.name} will run to`);
          }
        }
        let light: Pt | null = null;
        for (let r = 1; busy && r <= 2 * k.len && !light; r++)
          light = DIRS.map((d) => pt(busy.pos.x + d.x * r, busy.pos.y + d.y * r)).find((p) => b.inside(p) && b.passable(p, Mover.Walker) && quarter(p) < 0) ?? null;
        if (busy && light && !then) {
          // A spot in its own quarter with them, and the light they would run to, both under it: the nearest such.
          let spot: Pt | null = null;
          for (let dy = -k.len; dy <= k.len; dy++)
            for (let dx = -k.len; dx <= k.len; dx++) {
              const p = pt(light.x + dx, light.y + dy);
              if (!b.inside(p) || !inQ(p) || !b.passable(p, Mover.Walker) || !inRound(p, busy.pos, k.len) || !inRound(p, light, k.len)) continue;
              if (!spot || near(p) < near(spot)) spot = p;
            }
          if (spot && samePt(spot, me.pos)) {
            if (rand() >= style.sloppiness) return trap(busy, `harvest cage: coming down between ${busy.name} and the light`);
          } else if (spot) {
            my.stalk = busy.id;
            return walk(spot, `harvest cage: into the way of ${busy.name} to the light`);
          }
        }
      }
      if (!h.charge && under && cheb(under.pos, me.pos) <= 1 && samePt(under.pos, under.prev) && rand() >= style.sloppiness) {
        // Nobody has seen it. Right on top of someone standing still, it comes down at once: a tap. (Someone on the
        // move would be out from under it before it came down: it goes on following them, which costs it nothing.)
        my.idle = 0;
        my.lost = { at: under.pos, tick: game.tick };
        return cage(0, `harvest cage: a tap over ${under.name}`);
      }
    }
    if (kind === "needle") {
      const mark = inReach[0];
      /** Where to aim for someone to be in its line when it goes off, if they keep going as they are: nowhere, if that is out of its reach or its sight. */
      const shot = (p: Me): Pt | null => {
        const to = ahead(p, game.tick + 1 + k.charge);
        // Coming straight at it they would be on top of it by then: a line laid at them now lies along their way in.
        if (samePt(to, me.pos)) return p.pos;
        return far(to) <= k.len && b.canSee(me.pos, to) ? to : null;
      };
      if (h.charge) {
        // Its line is fixed. It holds while whoever it is for will still be in it when it goes off. When they have
        // stepped out of it, it aims again (which begins the charge again) if there is a shot to be had, and if
        // not it gives the gaze up for whatever comes next below, which is running after them.
        if (mark) {
          my.idle = 0;
          my.lost = { at: mark.pos, tick: game.tick };
          if (inLine(me.pos, h.face, ahead(mark, h.charge.at!), k.len) || rand() < style.sloppiness) return null;
          const to = shot(mark);
          if (to) return gaze(to, `harvest needle: aiming again at ${mark.name}`);
        } else if (!gatherers.length) return null;
      } else {
        // Someone well inside its reach, who will still be in it when the line goes off: it aims there. Someone
        // running straight from it won't be, and it doesn't waste a look on them: it runs them down.
        const seen = inReach.filter((p) => far(p.pos) <= k.len - 1)[0], to = seen && shot(seen);
        if (seen && to && rand() >= style.sloppiness) {
          my.idle = 0;
          my.lost = { at: seen.pos, tick: game.tick };
          return gaze(to, `harvest needle: aiming at ${seen.name}`);
        }
      }
    }
    if (kind === "fist") {
      // Whoever it goes at with its dash: within five tiles. The dash itself goes seven, but it is one go, and from
      // farther off they see it wind up in time to step aside; there its long gaze serves it better.
      const close = gatherers.filter((p) => far(p.pos) <= FIST_GOES_AT && b.canSee(me.pos, p.pos)).sort(nearest)[0];
      if (h.dash) {
        // Winding up: it keeps its aim on them, which costs it nothing. With nobody left to go at it calls the
        // dash off, with whatever it does next below, sooner than throw itself at nothing and lie stuck.
        if (close) {
          my.idle = 0;
          my.lost = { at: close.pos, tick: game.tick };
          const to = ahead(close, h.dash.at);
          if (samePt(h.dash.to, to) || samePt(to, me.pos)) return null;
          note(game, me.id, { intent: `harvest fist: its dash follows ${close.name}` });
          return { hv: { k: "dash", x: to.x, y: to.y } };
        }
      } else if (!h.charge && close && rand() >= style.sloppiness) {
        // Within a tile of it they are its already, if they are in front of it or beside it: its hand needs no
        // order. It walks at them, which turns it to one who has got behind it. (A gaze would only busy its hand.)
        if (cheb(close.pos, me.pos) <= 1) {
          my.idle = 0;
          my.lost = { at: close.pos, tick: game.tick };
          return walk(close.pos, `harvest fist: grabbing ${close.name}`);
        }
        // Near enough to dash at, too far to grab where it stands.
        const to = ahead(close, game.tick + 1 + HARVEST.fistWind);
        if (!samePt(to, me.pos)) {
          my.idle = 0;
          my.lost = { at: close.pos, tick: game.tick };
          note(game, me.id, { intent: `harvest fist: winding up to dash at ${close.name}` });
          return { hv: { k: "dash", x: to.x, y: to.y } };
        }
      }
    }
    if (k.gaze === "cone") {
      if (h.charge) {
        // Its gaze is under way: it keeps its eye on the nearest of them, as fast as the eye turns. With nobody
        // left in its reach it gives the gaze up for whatever comes next below, which is going after them.
        const mark = inReach[0];
        if (mark) {
          my.idle = 0;
          my.lost = { at: mark.pos, tick: game.tick };
          if (samePt(h.charge.to, mark.pos) || rand() < style.sloppiness) return null;
          note(game, me.id, { intent: `harvest mask: its gaze follows ${mark.name}` });
          return { hv: { k: "gaze", x: mark.pos.x, y: mark.pos.y } };
        }
        if (!gatherers.length) return null;
      }
      // Someone well inside the gaze's reach: look at them.
      const seen = inReach.filter((p) => far(p.pos) <= k.len - 1)[0];
      if (seen && !h.charge && rand() >= style.sloppiness) {
        my.idle = 0;
        my.lost = { at: seen.pos, tick: game.tick };
        note(game, me.id, { intent: `harvest mask: gazing at ${seen.name}` });
        return { hv: { k: "gaze", x: seen.pos.x, y: seen.pos.y } };
      }
    }
    if (h.eat) return null;
    const food = game.wisps.filter((w) => w.guild !== me.guild && inQ(w.pos) && !w.target && w.holder === null && game.harvestSees(me, w.pos)).sort(nearest)[0];
    const prey = gatherers.sort(nearest)[0];
    if (prey) my.lost = { at: prey.pos, tick: game.tick };
    if (prey && (!food || near(prey.pos) < near(food.pos) + 4)) {
      my.idle = 0;
      // Too far off to look at, near enough to leap at: it comes down three tiles short of them, inside its gaze's reach.
      const d = far(prey.pos);
      if (k.jumps && d > HARVEST.gazeLen + 1 && d <= HARVEST.jump + 3 && game.tick >= h.jumped + HARVEST.jumpEvery && rand() >= style.sloppiness) {
        const to = pt(Math.round(me.pos.x + ((prey.pos.x - me.pos.x) * (d - 3)) / d), Math.round(me.pos.y + ((prey.pos.y - me.pos.y) * (d - 3)) / d));
        const land = game.maskLanding(me.pos, to, q);
        if (land && far(land) >= 4 && Math.hypot(land.x - prey.pos.x, land.y - prey.pos.y) <= HARVEST.gazeLen - 1) {
          note(game, me.id, { intent: `harvest mask: leaping at ${prey.name}` });
          return { hv: { k: "jump", x: to.x, y: to.y } };
        }
      }
      return walk(prey.pos, `harvest mask: after ${prey.name}`);
    }
    if (food) {
      my.idle = 0;
      if (kind === "cage") {
        // A cage eats what is under it: it walks in until a tap reaches the wisp (a wisp lying still won't run, and a
        // tap is quicker than a hold), and comes down.
        if (inRound(me.pos, food.pos, HARVEST.cageTap)) return cage(0, `harvest cage: coming down over wisp ${food.id}`);
        return walk(food.pos, `harvest mask: to wisp ${food.id}`);
      }
      if (!k.beside) {
        // A fist can't eat a wisp it stands by: its gaze does that, from as far off as it reaches.
        if (far(food.pos) <= k.len - 1 && b.canSee(me.pos, food.pos)) return h.charge && samePt(h.charge.to, food.pos) ? null : gaze(food.pos, `harvest fist: its gaze on wisp ${food.id}`);
      } else if (near(food.pos) <= 1) {
        note(game, me.id, { intent: `harvest mask: eating wisp ${food.id}` });
        return { hv: { k: "eat", wisp: food.id } };
      }
      const by = nearestWalkable(game, food.pos, me.pos);
      if (by) return walk(by, `harvest mask: to wisp ${food.id}`);
    }
    // They were in sight a moment ago: to where it last saw them.
    // (A stubborn one casts about there for a while yet.)
    const stubborn = hab?.stubborn ?? 1;
    if (my.lost && game.tick - my.lost.tick > HV_BOT.lost * stubborn) my.lost = null;
    else if (my.lost && near(my.lost.at) <= 1) {
      const at = my.lost.at, next = stubborn > 1 ? nearestWalkable(game, pt(at.x + Math.floor(rand() * 13) - 6, at.y + Math.floor(rand() * 13) - 6), me.pos) : null;
      my.lost = next && inQ(next) && near(next) > 1 ? { at: next, tick: my.lost.tick } : null;
    }
    if (my.lost) return walk(my.lost.at, `harvest mask: to where it last saw someone, ${off(game, my.lost.at)}`);
    // Nothing in sight. When that has gone on too long, or its time is up, the mask comes off.
    if (++my.idle >= HV_BOT.bored * linger || game.tick - my.asked >= HV_BOT.maskFor * linger) {
      my.maskAt = game.tick + Math.floor((HV_BOT.maskEvery + Math.floor(rand() * HV_BOT.maskEvery)) * (hab?.maskGap ?? 1));
      my.idle = 0;
      my.lost = null;
      my.beat = null;
      my.been = [];
      note(game, me.id, { intent: "harvest mask: taking it off" });
      return { hv: { k: "unmask" } };
    }
    // Until then it walks a beat, from brazier to brazier in its quarter: that is where gatherers have to come.
    my.still = samePt(me.pos, me.prev) ? my.still + 1 : 0;
    const site = (i: number) => game.braziers[i]!.pos;
    if (!my.beat || near(site(my.beat.i)) <= 3 || my.still >= 3 || game.tick - my.beat.since > 60) {
      if (my.beat) my.been = [...my.been, my.beat.i].slice(-3);
      const next = game.braziers.map((_, i) => i).filter((i) => inQ(site(i)) && !my!.been.includes(i)).sort((x, y) => near(site(x)) - near(site(y)))[0];
      my.beat = next === undefined ? null : { i: next, since: game.tick };
      my.still = 0;
    }
    if (plan.isles && q >= ISLE0 && quarter(me.pos) === q) {
      // Lighthouse Point: with the Ferry due at its island, it waits a little inland of the dock, out of the lamp's reach,
      // for whoever steps off.
      const call = game.ferryCalls.find((k) => ISLE0 + k.isle === q);
      const due = call ? (((call.at - game.tick) % SWEEP.lap) + SWEEP.lap) % SWEEP.lap : Infinity;
      if (call && (due <= 25 || due >= SWEEP.lap - call.wait)) {
        const dx = call.dock.x - c.x, dy = call.dock.y - c.y, d = Math.hypot(dx, dy) || 1, back = FERRY.lamp + 3;
        const wait = nearestWalkable(game, pt(Math.round(call.dock.x + (dx / d) * back), Math.round(call.dock.y + (dy / d) * back)), me.pos);
        if (wait && inQ(wait) && Math.hypot(wait.x - call.dock.x, wait.y - call.dock.y) > FERRY.lamp + 1) {
          if (far(wait) <= 1) {
            note(game, me.id, { intent: "harvest mask: waiting by the dock for the Ferry" });
            return null;
          }
          return walk(wait, "harvest mask: to the dock, ahead of the Ferry");
        }
      }
    }
    if (!my.beat) return null;
    return walk(nearestWalkable(game, site(my.beat.i), me.pos) ?? site(my.beat.i), `harvest mask: on its beat, to the brazier at ${off(game, site(my.beat.i))}`);
  }

  // ---- a gatherer (and, with flames, a defender)
  if (h.ride) {
    note(game, me.id, { intent: "harvest: on the lantern line" });
    return null;
  }
  const defender = h.defUntil > game.tick;
  // A mask in view isn't one it has noticed yet: that takes a moment, and longer while its staff is on a wisp.
  const noticed = (id: number) => {
    if (!hab || (!hab.notice && !hab.busy)) return true;
    let s = my!.spotted.get(id);
    if (!s || game.tick - s.last > 5) my!.spotted.set(id, (s = { last: game.tick, from: game.tick + hab.notice + (me.action.kind === "staff" ? Math.floor(rand() * (hab.busy + 1)) : 0) }));
    s.last = game.tick;
    return game.tick >= s.from;
  };
  const masks = rivals.filter((p) => p.hv?.role === "mask" && noticed(p.id));
  const flee = Math.max(4, (hab?.flee ?? HV_BOT.flee) - (bold ? BOLD.flee : 0) + (safe ? LATE.shy : 0));
  // A landing doesn't say which mask is coming (nor whose): a bot that has seen rivals keep to one expects that one.
  const often = MASK_KINDS.find((k) => my!.worn.length >= 2 && my!.worn.filter((x) => x === k).length > my!.worn.length / 2);
  const fleeMark = often ? EXPECT[often] : flee;
  const hunter = masks.filter((p) => near(p.pos) <= HV_BOT.fight).sort((x, y) => near(x.pos) - near(y.pos))[0];
  const dark = quarter(me.pos) >= 0;
  const grassy = (p: Pt) => inGrass(plan, p.x - c.x, p.y - c.y);
  const hops = harvestHops(game);
  const isHop = (p: Pt) => hops.some((hop) => samePt(hop.from, p));
  // A long walk, a stretch at a time: to a tile `stretch` tiles along the straight line, and on from there when it is nearly reached.
  const stride = (to: Pt, why: string): Command | null => {
    const d = near(to);
    if (d <= HV_BOT.stretch) {
      my!.leg = null;
      return walk(to, why);
    }
    if (!my!.leg || !samePt(my!.leg.to, to) || near(my!.leg.via) <= 6) {
      let via = to;
      for (let k = HV_BOT.stretch; k > HV_BOT.stretch - 8 && via === to; k--) {
        const q = pt(Math.round(me.pos.x + ((to.x - me.pos.x) * k) / d), Math.round(me.pos.y + ((to.y - me.pos.y) * k) / d));
        if (b.passable(q, Mover.Walker) && !isHop(q)) via = q;
      }
      my!.leg = { to, via };
    }
    return walk(my!.leg.via, why);
  };
  // A walk somewhere, by a lantern line or a stone when that is the quicker way.
  const go = (to: Pt, why: string): Command | null => {
    const way = harvestWay(game, me.pos, to, me.guild);
    if (!way.hop) return stride(to, why);
    const name = way.hop.by === "line" ? "lantern line" : "stone";
    hint.onto = way.first;
    if (!samePt(me.pos, way.first)) return stride(way.first, `${why}, by the ${name} at ${off(game, way.first)}`);
    // Standing on it already (it brought us here): a step off, and back on.
    const aside = DIRS.map((d) => pt(me.pos.x + d.x, me.pos.y + d.y)).find((p) => b.canStep(me.pos, p.x - me.pos.x, p.y - me.pos.y, Mover.Walker));
    return aside ? walk(aside, `${why}: stepping off the ${name} to take it again`) : stride(to, why);
  };
  if (hunter && defender) {
    // Round behind it, then the strike: it only tells from the back.
    const at = hunter.pos, face = hunter.hv!.face;
    if (near(at) <= 1 && isBehind(at, face, me.pos)) {
      note(game, me.id, { intent: `harvest defender: striking ${hunter.name}` });
      return { hv: { k: "strike", id: hunter.id } };
    }
    // The tile at its back, or the nearest one beside it that is behind it.
    const back = pt(Math.round(at.x - Math.cos(face)), Math.round(at.y - Math.sin(face)));
    const behind = [back, ...DIRS.map((d) => pt(at.x + d.x, at.y + d.y)).sort((x, y) => near(x) - near(y))].find((p) => b.inside(p) && b.passable(p, Mover.Walker) && isBehind(at, face, p));
    if (behind) return walk(behind, `harvest defender: getting behind ${hunter.name}`);
    // No way round its back (it has it to a thicket): nothing a staff can do, so it is a mask to get away from.
  }
  // What it gets away from: the nearest mask it can see, or the mark on the ground where one is about to land.
  const marks = [
    ...game.players.filter((p) => p.guild !== me.guild && p.hv?.role === "landing" && p.hv.land && game.harvestSees(me, p.hv.land) && noticed(p.id)).map((p) => p.hv!.land!),
    // ...or where one that is gathering to leap will come down: that is marked on the ground too.
    ...game.players.flatMap((p) => {
      const to = p.guild !== me.guild && p.hv?.role === "mask" && p.hv.jump ? game.maskLanding(p.pos, p.hv.jump.to, p.hv.quarter) : null;
      return to && game.harvestSees(me, to) && noticed(p.id) ? [to] : [];
    }),
  ];
  // (How near is too near goes by the mask: a cage, once it shows, stands still, and reaches as far as it was held for.)
  const cageWide = (p: Me) => p.hv?.charge?.reach ?? MASK.cage.len;
  const wary = (p: Me) => (p.hv!.kind === "cage" ? cageWide(p) + 2 : flee);
  // A hidden cage charging close by is heard, not seen. Easy bots pay it no mind; the others run for cover; a Hard
  // one runs from where it thinks the cage is, by where the last few it heard came down against it.
  const hum = style.hum ?? "read";
  const heard = hum !== "ignore" && game.hearsCage(me);
  // (A cage it can see, it knows where it is: that is only to get clear of if it is close.)
  const seenCage = masks.find((p) => p.hv!.kind === "cage" && p.hv!.charge !== null);
  const caging = seenCage && near(seenCage.pos) <= cageWide(seenCage) + 3 ? seenCage : undefined;
  if (!heard && !seenCage) my.hum = null;
  else if (heard && !my.hum) my.hum = { at: me.pos, tick: game.tick, shown: -1, going: goingOf(me) ?? (me.action.kind === "walk" ? goingOf({ pos: me.action.to, prev: me.pos }) : null) };
  if (my.hum && seenCage && my.hum.shown < 0) {
    my.hum.shown = game.tick;
    my.offsets = [...my.offsets, pt(seenCage.pos.x - my.hum.at.x, seenCage.pos.y - my.hum.at.y)].slice(-HV_BOT.cageMemory);
  }
  // Every cage it sees come down, it works out who it was after (whoever was nearest it then) and how it went
  // about trapping them: on top of them, ahead of the way they were going, or off to a side for them to run into.
  for (const c of masks)
    if (c.hv!.kind === "cage" && c.hv!.charge) {
      const key = `${c.id}:${c.hv!.charge.at}`;
      if (my.cagesSeen.includes(key)) continue;
      const mark = [me, ...game.players.filter((p) => p.guild !== c.guild && p.hv?.role !== "mask" && p.id !== me.id && game.harvestSeesPlayer(me, p))].sort((x, y) => cheb(x.pos, c.pos) - cheb(y.pos, c.pos))[0]!;
      my.cagesSeen = [...my.cagesSeen, key].slice(-2 * HV_BOT.cageMemory);
      my.cages = [...my.cages, cageTrap(c.pos, mark.pos, goingOf(mark))].slice(-HV_BOT.cageMemory);
    }
  const reads = hum === "trap" || hum === "offset" || hum === "read";
  if (reads && my.hum && caging && dark) {
    // It shows for its last three ticks. The first, the bot keeps to its plan; then the best way out from under it
    // in the two left: the nearest tile out of its reach that a run gets to in time, or else as far off as it can.
    if (game.tick - my.hum.shown >= 1) {
      const reach = 2 * 2;
      let out: { at: Pt; d: number } | null = null, far: { at: Pt; from: number } | null = null;
      for (let dy = -reach; dy <= reach; dy++)
        for (let dx = -reach; dx <= reach; dx++) {
          const p = pt(me.pos.x + dx, me.pos.y + dy), d = Math.max(Math.abs(dx), Math.abs(dy));
          if (!b.inside(p) || !b.passable(p, Mover.Walker)) continue;
          if (!inRound(caging.pos, p, cageWide(caging))) {
            if (!out || d < out.d) out = { at: p, d };
          } else if (!far || cheb(p, caging.pos) > far.from) far = { at: p, from: cheb(p, caging.pos) };
        }
      if (out) return walk(out.at, `harvest: the cage shows, out from under it to ${off(game, out.at)}`);
      if (far) return walk(far.at, `harvest: the cage shows, no way out in time, running anyway`);
    } else if (my.refuge && near(my.refuge.at) >= 1) return walk(my.refuge.at, `harvest: the cage shows, keeping to the plan for now`);
  }
  // Where the heard cage is thought to be: where the bot stood when it began to hum; or (Hard, having seen some)
  // the way the last few set their traps, with itself taken for the one it is after, going the way it was going
  // when the hum began. (So it doesn't go on the way a cage would have it go.)
  // Or (by "offset") where it stood when the hum began, moved by where the last few it heard came down against that.
  const guess = (): Pt | null => {
    if (!my!.hum || seenCage) return null;
    if (!reads) return my!.hum.at;
    const by = hum === "read" ? (my!.reads ??= rand() < 0.5 ? "trap" : "offset") : hum;
    const at = by === "trap" ? my!.cages.map((t) => cageTrapAt(t, me.pos, my!.hum!.going)) : my!.offsets.map((o) => ({ x: my!.hum!.at.x + o.x, y: my!.hum!.at.y + o.y }));
    if (at.length === 0) return my!.hum.at;
    return pt(Math.round(at.reduce((t, q) => t + q.x, 0) / at.length), Math.round(at.reduce((t, q) => t + q.y, 0) / at.length));
  };
  const heardAt = heard ? guess() : null;
  note(game, me.id, { heard: heardAt ?? undefined });
  const danger = [...masks.filter((p) => near(p.pos) <= wary(p)).map((p) => p.pos), ...marks.filter((at) => near(at) <= fleeMark), ...(heardAt ? [heardAt] : [])].sort((x, y) => near(x) - near(y))[0];
  const fresh = !!danger && startled(my, game.tick);
  if (danger) my.scare = { at: danger, tick: game.tick };
  const scared = my.scare ? game.tick - my.scare.tick : 9999;
  if (danger && dark && fresh && hab && hab.panic > 0 && rand() < hab.panic) {
    // It panics. Easy: it stands there, or runs just the way it shouldn't. Medium: for the light, whatever is nearer.
    const wrong = hab.panics === "blind" && rand() < 0.5 ? nearestWalkable(game, pt(me.pos.x + 2 * Math.sign(danger.x - me.pos.x) * 3, me.pos.y + 2 * Math.sign(danger.y - me.pos.y) * 3), me.pos) : null;
    my.fright = { until: game.tick + 4 + Math.floor(rand() * 4), to: wrong, light: hab.panics === "light" };
  }
  if (my.fright && (game.tick >= my.fright.until || !dark)) my.fright = null;
  if (my.fright && !my.fright.light) {
    if (my.fright.to && near(my.fright.to) > 0) return walk(my.fright.to, `harvest: a mask is close, panicking, running the wrong way`);
    note(game, me.id, { intent: "harvest: a mask is close, frozen with fright" });
    return me.action.kind === "idle" ? null : { action: { kind: "idle" } };
  }
  const forLight = !!my.fright;
  if (danger && dark) {
    my.refuge = null;
    // (Not for a cage that is only heard: it is somewhere close, and the bot gets out from under it.)
    const fuel = !forLight && danger !== heardAt && (style.pushy > 0 || rand() < 0.35) ? game.wisps.find((w) => w.guild === me.guild && !w.golden && near(w.pos) <= HARVEST.burnReach && game.inReach({ ...me, mode: "pull" }, w)) : undefined;
    if (fuel) {
      note(game, me.id, { intent: `harvest: burning wisp ${fuel.id} to stand and fight` });
      return { hv: { k: "burn", wisp: fuel.id } };
    }
    // In long grass, and too far off for it to see in: it doesn't know we are here. Stay down.
    // (Grass hides nobody from a cage: it takes everyone under it.)
    if (!forLight && danger !== heardAt && grassy(me.pos) && cheb(me.pos, danger) > HARVEST.grassSeeMask) {
      note(game, me.id, { intent: "harvest: hiding in the long grass, a mask is close" });
      return me.action.kind === "idle" ? null : { action: { kind: "idle" } };
    }
    // Out of its sight, by whichever is nearest: a light band (a mask sees nothing on one), grass too far from
    // it to see into, or a lantern line or stone we can reach before it reaches us.
    let best: { at: Pt; cost: number; why: string } | null = null;
    const offer = (at: Pt, cost: number, why: string) => {
      if (!best || cost < best.cost) best = { at, cost, why };
    };
    for (let dy = -14; dy <= 14; dy++)
      for (let dx = -14; dx <= 14; dx++) {
        const p = pt(me.pos.x + dx, me.pos.y + dy), d = Math.max(Math.abs(dx), Math.abs(dy)), from = cheb(p, danger);
        if (d === 0 || !b.inside(p) || !b.passable(p, Mover.Walker)) continue;
        if (quarter(p) < 0) offer(p, d - from * 0.25, "running for the light");
        else if (!forLight && grassy(p) && !isHop(p) && from >= HARVEST.grassSeeMask + 2 && from >= cheb(me.pos, danger)) offer(p, d - from * 0.25 + 1.5, "hiding in the long grass");
      }
    for (const hop of hops) {
      const d = near(hop.from);
      if (d >= 1 && d <= 8 && cheb(hop.from, danger) >= d + 2) offer(hop.from, d - cheb(hop.from, danger) * 0.25 - 1, hop.by === "line" ? "away down the lantern line" : "away through the stone");
    }
    if (best) {
      const { at, why } = best as { at: Pt; why: string };
      if (isHop(at)) hint.onto = at;
      my.refuge = { at, why };
      return walk(at, `harvest: a mask is close, ${why} at ${off(game, at)}`);
    }
  }
  // It was close a moment ago and may still be, though it is out of sight now. (Unless a line or a stone has
  // since carried the bot clear of it: that has done the hiding.)
  if (!danger && my.scare && scared <= HV_BOT.lie && dark && near(my.scare.at) <= HV_BOT.clear) {
    // Still on the way to where it was getting out of the mask's sight: it goes on there.
    const to = my.refuge && near(my.refuge.at) >= 1 ? my.refuge : null;
    if (to) {
      if (isHop(to.at)) hint.onto = to.at;
      return walk(to.at, `harvest: a mask was close, still ${to.why} at ${off(game, to.at)}`);
    }
    // In the long grass, too far from where the mask was for it to see in: lie low a little longer.
    if (grassy(me.pos) && cheb(me.pos, my.scare.at) > HARVEST.grassSeeMask) {
      note(game, me.id, { intent: "harvest: lying low in the long grass" });
      return me.action.kind === "idle" ? null : { action: { kind: "idle" } };
    }
  }
  // Time for a mask: to the arch, and through it.
  const arch = game.arches[me.guild];
  const out = game.players.filter((p) => p.guild === me.guild && p.hv && p.hv.role !== "gatherer").length;
  const mates = game.players.filter((p) => p.guild === me.guild).length;
  if (arch && !defender && !safe && game.tick >= my.maskAt - (bold ? BOLD.sooner : 0) && h.lock <= game.tick && out < Math.min(HARVEST.maskCap, Math.max(1, mates - 1)) && (mates > 1 || rand() < 0.5 || my.asked === -2)) {
    my.asked = -2;
    if (near(arch) <= 2) {
      my.asked = game.tick;
      const mask = botMask(game, me, rand);
      note(game, me.id, { intent: `harvest: through the arch, for the ${mask === "needle" ? "needle eye" : mask} mask` });
      return { hv: { k: "arch", kind: mask } };
    }
    const by = nearestWalkable(game, arch, me.pos);
    if (by) return go(by, "harvest: going to the arch for a mask");
  } else if (game.tick >= my.maskAt && my.asked !== -2) my.maskAt = game.tick + Math.floor(HV_BOT.maskEvery / 2);

  if (plan.isles && quarter(me.pos) === PLAZA && h.defUntil <= game.tick) {
    // Lighthouse Point: a nightshade close by. It gets away from it before anything else: one that reaches it costs its guild SHADES.hit points.
    const shades = game.standers.filter((s) => !s.out && b.level(s.pos) === b.level(me.pos) && Math.hypot(s.pos.x - me.pos.x, s.pos.y - me.pos.y) <= 4.5);
    if (shades.length) {
      const clear = (q: Pt) => Math.min(...shades.map((s) => Math.hypot(s.pos.x - q.x, s.pos.y - q.y)));
      let best: Pt | null = null, most = clear(me.pos);
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -4; dx <= 4; dx++) {
          const q = pt(me.pos.x + dx, me.pos.y + dy);
          if (!b.inside(q) || !b.passable(q, Mover.Walker) || b.level(q) !== b.level(me.pos) || isHop(q)) continue;
          const d = clear(q);
          if (d > most + 0.5 && b.walkPath(me.pos, q, true).length <= 6) (best = q), (most = d);
        }
      // An escape teleporter on this tier, if one is closer than the nightshade is to it: straight home.
      const outs = (game.shrine.gimmicks.escapes ?? []).map(([x, y]) => pt(x!, y!)).filter((q) => b.level(q) === b.level(me.pos) && cheb(q, me.pos) <= 14 && clear(q) > cheb(q, me.pos) / 2 + 1);
      const out = outs.sort((x, y) => cheb(x, me.pos) - cheb(y, me.pos))[0];
      if (out) return go(out, "harvest: to an escape teleporter, away from a nightshade");
      if (best) return go(best, "harvest: getting away from a nightshade");
    }
  }
  if (rand() < style.sloppiness) return null;
  const fixMode = me.mode !== "pull" || undefined;
  // Keep hold of a wisp that is still coming.
  if (me.action.kind === "staff") {
    const w = game.wisps[me.action.wisp];
    // (Looked at again every so often, in case it has stopped coming: see the pull's watch below.)
    const pull = pullsFor.get(game)?.get(me.id);
    if (w && me.beam === w.id && w.target && near(w.pos) > 1 && (!pull || game.tick - pull.tick <= 25 * (hab?.stubborn ?? 1))) return null;
  }
  // Where the cart should be by now, going by the guild's last sight of it. (Not when that is old, or it was running then: the guess would be too far out.)
  const N = rails.length;
  // (With habits it goes by the guild's sight of it only while it is near enough to follow, or just after a look at the whole map.)
  if (hab) {
    const glance = game.tick >= my.glanceAt;
    if (glance) my.glanceAt = game.tick + hab.glance[0] + Math.floor(rand() * (hab.glance[1] - hab.glance[0] + 1));
    if (game.cart && (glance || near(rails[game.cart.i]!) <= hab.aware)) my.cartSeen = game.tick;
    for (const w of game.wisps) {
      const k = my.known.get(w.id);
      if (w.guild === me.guild && (glance || near(w.pos) <= hab.aware)) my.known.set(w.id, { at: w.pos, tick: game.tick });
      // (Banked, and up again elsewhere; or a rival's now.)
      else if (k && (w.guild !== me.guild || cheb(k.at, w.pos) > 8 || game.tick - k.tick > hab.recall)) my.known.delete(w.id);
    }
    if (my.favourite < 0 && !plan.isles) {
      const home = game.braziers.find((z) => z.home === me.guild)?.pos, beside = home ? regionsBeside(plan, home.x - c.x, home.y - c.y) : regionsOf(plan);
      my.favourite = beside[Math.floor(rand() * beside.length)] ?? -1;
    }
  }
  const sense = !hab ? 1 : (hab.sense + (bold ? (1 - hab.sense) * BOLD.sense : 0)) * (late === "play" && bold ? 1.5 : 1);
  const settled = !hab || bold ? 0 : hab.settled, base = plan.isles ? quarter(me.pos) : my.favourite;
  const follows = (p: Pt) => !hab || near(p) <= hab.aware;
  const cartAt = game.cart && team.cart && (!hab || game.tick - my.cartSeen <= HV_BOT.cartNews) && game.tick - team.cart.tick <= HV_BOT.cartNews && team.cart.speed === 1 ? (team.cart.i + (game.tick - team.cart.tick)) % N : -1;
  /** For a wisp and a rail tile: how far the wisp lies from it, if the cart will come by in time for us to get the wisp there with `spare` ticks in hand. Else -1. */
  const meets = (w: Wisp, j: number, spare: number) => {
    const at = rails[j]!, lead = (j - cartAt + N) % N, d = Math.hypot(w.pos.x - at.x, w.pos.y - at.y);
    // A run to the rail, a tick for the staff to take hold, and the wisp a tile a tick. It is pulled from on the rail
    // itself, so that it comes to rest beside it; the wisp has to be in the staff's reach and sight from there.
    if (lead < 1 || lead > HV_BOT.cartAhead || game.cartShutAt(at) || d < 2 || d > HV_BOT.cartPull || runTicks(me.pos, at) + 2 + (d - 1) + spare > lead) return -1;
    return b.passable(at, Mover.Walker) && !isHop(at) && game.inReach({ ...me, pos: at, mode: "pull" }, w) && clearPull(game, w.pos, at) && !overStone(game, at, w.pos) ? d : -1;
  };
  // The trip that costs least: my way to the wisp, and its way to a brazier that pays us, or to the rails ahead of the cart.
  const pays = game.braziers.filter((z) => z.worth > 0 && (z.home === -1 || z.home === me.guild));
  const taken = new Set(game.players.filter((p) => p.guild === me.guild && p.id !== me.id && p.action.kind === "staff" && follows(p.pos)).map((p) => (p.action as { wisp: number }).wisp));
  const claimed = (w: Wisp) => {
    const k = team!.claims.get(w.id);
    return !!k && k.by !== me.id && game.tick - k.tick <= 3 && follows(game.players.find((p) => p.id === k.by)?.pos ?? w.pos);
  };
  let trip: { w: Wisp; z: Pt; cost: number; j: number } | null = null;
  for (const w of game.wisps) {
    if (w.guild !== me.guild || (hab && !my.known.has(w.id)) || taken.has(w.id) || claimed(w) || masks.some((m) => cheb(m.pos, w.pos) <= 6)) continue;
    // Where a mask was a little while ago is no place to stand pulling.
    if (my.scare && scared <= HV_BOT.wary * (bold ? 0.5 : 1) && cheb(my.scare.at, w.pos) <= HV_BOT.wide) continue;
    // Where it was caught this round, it would sooner not go again; and what a stubborn one has begun on, it keeps at.
    const past = (my.burnt.some((k) => cheb(k.at, w.pos) <= BURNT.near) ? BURNT.cost : 0) - (hab && hab.stubborn > 1 && my.manner?.wisp === w.id ? 4 * hab.stubborn : 0);
    const reach = past + (settled && quarter(w.pos) !== base ? settled : 0) + 2 * harvestWay(game, me.pos, w.pos, me.guild).ticks + (plan.isles && quarter(w.pos) === PLAZA ? 14 + 10 * game.standers.filter((sh) => !sh.out && Math.hypot(sh.pos.x - w.pos.x, sh.pos.y - w.pos.y) <= 10).length : 0);
    if (cartAt >= 0) {
      // Lying by the rails with the cart on its way: it is as good as banked. Leave it there.
      let waits = false;
      for (let k = 0; k <= HV_BOT.cartAhead && !waits; k++) {
        const at = rails[(cartAt + k) % N]!;
        waits = !game.cartShutAt(at) && Math.hypot(w.pos.x - at.x, w.pos.y - at.y) <= HARVEST.bank;
      }
      if (waits) continue;
      // Or it can be got there: the rail tile nearest the wisp that the cart comes to late enough. (One already set out for is kept while it can still be made.)
      let j = my.meet?.wisp === w.id && meets(w, my.meet.j, 0) >= 0 ? my.meet.j : -1;
      if (j < 0)
        for (let k = 2; k <= HV_BOT.cartAhead; k++) {
          const i = (cartAt + k) % N, d = meets(w, i, HV_BOT.cartSpare);
          if (d >= 0 && (j < 0 || d < meets(w, j, HV_BOT.cartSpare))) j = i;
        }
      if (j >= 0) {
        const cost = reach + Math.hypot(w.pos.x - rails[j]!.x, w.pos.y - rails[j]!.y) * 1.2 - (HARVEST.cartWorth - 1) * 6 * sense;
        if (!trip || cost < trip.cost) trip = { w, z: rails[j]!, cost, j };
      }
    }
    for (const z of pays) {
      // Lighthouse Point: a wisp is banked on the island it lies on (there is sea between it and any other brazier).
      if (plan.isles && quarter(z.pos) !== quarter(w.pos)) continue;
      // Not the brazier it has just found this wisp can't be pulled toward.
      const no = my.stuck.size ? my.stuck.get(`${w.id}>${z.pos.x},${z.pos.y}`) : undefined;
      if (no && cheb(no.at, w.pos) <= HV_BOT.stuckBy && game.tick - no.tick <= HV_BOT.stuck) continue;
      let cost = reach + Math.hypot(w.pos.x - z.pos.x, w.pos.y - z.pos.y) * 1.2 - ((z.worth - 1) * 6 + (w.golden ? 10 : 0)) * sense;
      if (z.isle !== undefined) {
        // Lighthouse Point: an island is worth its value to whoever holds it when the Ferry calls. A rival's hold
        // has to be worn down first; one of our own that is well ahead needs no more.
        const t = game.isleTally[z.isle]!;
        cost -= (t.value / FERRY.value[1]) * 8 * sense;
        if (t.holder >= 0 && t.holder !== me.guild) cost += t.tally * 1.5 * sense;
        else if (t.holder === me.guild && t.tally >= FERRY.claim * 3) cost += 6 * sense;
        // The Ferry is due there soon, and this wisp can be in before it: the payout is there for the taking
        // (or, of a rival's thin hold, for the spoiling), and no one has long to answer it.
        const call = game.ferryCalls.find((k) => k.isle === z.isle);
        if (call) {
          const due = (((call.at - game.tick) % SWEEP.lap) + SWEEP.lap) % SWEEP.lap, need = reach / 2 + Math.hypot(w.pos.x - z.pos.x, w.pos.y - z.pos.y) + 2;
          const thin = t.holder !== me.guild ? t.tally <= FERRY.claim * 2 : t.tally < FERRY.claim * 3;
          if (thin && due <= 45 && need < due) cost -= 7 * sense;
        }
      } else if (plan.isles) cost += 3;
      if (!trip || cost < trip.cost) trip = { w, z: z.pos, cost, j: -1 };
    }
  }
  if (plan.isles) {
    // Lighthouse Point: with nothing of its own to fetch on this island, it takes the Ferry on from the dock.
    const f = game.ferryNow(), here = quarter(me.pos), calls = game.ferryCalls;
    const mine = f ? calls.find((k) => ISLE0 + k.isle === here) : undefined;
    if (f && mine && (!trip || quarter(trip.w.pos) !== here)) {
      const docked = f.docked >= 0 && calls[f.docked] === mine, due = docked ? 0 : calls[f.to] === mine ? f.left : Infinity;
      if (docked && cheb(me.pos, mine.dock) <= FERRY.reach) {
        let froms = ferryFrom.get(game);
        if (!froms) ferryFrom.set(game, (froms = new Map()));
        froms.set(me.id, mine.isle);
        note(game, me.id, { intent: `harvest: boarding the Ferry at island ${mine.isle}` });
        return { hv: { k: "board" } };
      }
      // It is in, or nearly: to the dock, if that can be made before it goes.
      const there = runTicks(me.pos, mine.dock);
      if (due <= 12 && there + 1 < due + (docked ? f.left : mine.wait)) return cheb(me.pos, mine.dock) <= 1 ? null : go(nearestWalkable(game, mine.dock, me.pos) ?? mine.dock, "harvest: to the dock, for the Ferry");
    }
  }
  if (!trip) {
    // Nothing it knows of to fetch: it looks the map over soon.
    if (hab) my.glanceAt = Math.min(my.glanceAt, game.tick + 3);
    return null;
  }
  if (hab) {
    // A fresh wisp: how it goes about this one.
    const { w } = trip, was = my.manner;
    if (!was || was.wisp !== w.id || game.tick - was.tick > 20 || cheb(was.at, w.pos) > 8) {
      const roll = hab.wrongSpot + hab.closeUp > 0 ? rand() : 1, slips = trip.j < 0 && near(w.pos) <= 20 && quarter(w.pos) === quarter(me.pos);
      my.manner = { wisp: w.id, at: w.pos, tick: game.tick, since: game.tick, how: !slips ? "clean" : roll < hab.wrongSpot ? "drag" : roll < hab.wrongSpot + hab.closeUp ? "close" : "clean", angle: hab.angles >= 1 || rand() < hab.angles };
    } else (was.at = w.pos), (was.tick = game.tick);
    const m = my.manner!;
    // Clicked from where it stood: its legs take it into reach, and the wisp comes to it there, wherever that is.
    if (m.how === "drag") {
      if (near(w.pos) > 2 && game.tick - m.since <= 15) {
        team.claims.set(w.id, { by: me.id, tick: game.tick });
        note(game, me.id, { intent: `harvest: pulling wisp ${w.id} from the wrong spot` });
        return me.action.kind === "staff" && me.action.wisp === w.id && !fixMode ? null : { action: { kind: "staff", wisp: w.id }, toggleMode: fixMode };
      }
      m.how = "clean";
    }
    if (m.how === "close") {
      const by = near(w.pos) > 2 && game.tick - m.since <= 25 ? nearestWalkable(game, w.pos, me.pos) : null;
      if (by) {
        team.claims.set(w.id, { by: me.id, tick: game.tick });
        return { ...(go(by, `harvest: right up to wisp ${w.id}`) ?? {}), toggleMode: fixMode };
      }
      m.how = "short";
    }
  }
  // Knowing the angles: a wisp in an angle spot goes to the brazier the spot is for, from the right tile by it.
  const angle = trip.j < 0 && (!hab || my.manner!.angle) ? angleStand(game, me, trip.w, hab ? { ...style, straightOnly: false } : style, HARVEST.bank) : null;
  if (angle && pays.some((q) => samePt(q.pos, angle.fire))) {
    const { w } = trip;
    team.claims.set(w.id, { by: me.id, tick: game.tick });
    if (samePt(me.pos, angle.stand)) {
      note(game, me.id, { intent: `harvest: pulling wisp ${w.id} round its stones` });
      return { action: { kind: "staff", wisp: w.id }, toggleMode: fixMode };
    }
    return { ...(go(angle.stand, `harvest: to the angle at ${off(game, angle.stand)} for wisp ${w.id}`) ?? {}), toggleMode: fixMode };
  }
  const { w, z } = trip, forCart = trip.j >= 0;
  my.meet = forCart ? { wisp: w.id, j: trip.j } : null;
  team.claims.set(w.id, { by: me.id, tick: game.tick });
  const where = forCart ? `the rails at ${off(game, z)}, for the cart` : `the brazier at ${off(game, z)}`;
  const d = Math.hypot(z.x - w.pos.x, z.y - w.pos.y) || 1;
  const ux = (z.x - w.pos.x) / d, uy = (z.y - w.pos.y) / d;
  // For the cart: stand on the rail, and the wisp comes to rest beside it. For a brazier: stand past it from the
  // wisp, as far along as the staff reaches, so the pull carries the wisp in. (Not right beside the wisp: a pull
  // from there moves nothing.)
  let spot: Pt | null = forCart ? z : null;
  for (let k = Math.min(hab && my.manner!.how === "short" ? 4 : PULL_REACH - 1, Math.ceil(d) + 2); k >= 2 && !spot; k--) {
    const want = pt(Math.round(w.pos.x + ux * k), Math.round(w.pos.y + uy * k));
    for (const q of [want, ...DIRS.map((o) => pt(want.x + o.x, want.y + o.y))])
      if (b.inside(q) && b.passable(q, Mover.Walker) && !isHop(q) && cheb(q, w.pos) >= 2 && game.inReach({ ...me, pos: q, mode: "pull" }, w) && clearPull(game, w.pos, q) && !overStone(game, q, w.pos)) {
        spot = q;
        break;
      }
  }
  {
    const pull = pullsFor.get(game)?.get(me.id);
    if (pull?.close !== undefined && pull.tag === `${w.id}>${z.x},${z.y}` && game.tick - pull.close <= 20) {
      const by = besideFire(game, z, w.pos);
      if (by && !samePt(me.pos, by)) return { ...(go(by, `harvest: beside the brazier at ${off(game, z)}, to draw wisp ${w.id} in`) ?? {}), toggleMode: fixMode };
      if (by) {
        note(game, me.id, { intent: `harvest: drawing wisp ${w.id} in from beside the brazier at ${off(game, z)}` });
        return { action: { kind: "staff", wisp: w.id }, toggleMode: fixMode };
      }
    }
  }
  if (!spot) {
    // Beside it, and still nowhere to pull it from: something a wisp can't cross lies between it and that brazier.
    // It goes to another brazier, or the bot goes for another wisp.
    if (near(w.pos) <= 2) {
      my.stuck.set(`${w.id}>${z.x},${z.y}`, { at: w.pos, tick: game.tick });
      note(game, me.id, { intent: `harvest: wisp ${w.id} can't be pulled to the brazier at ${off(game, z)} from where it lies` });
      return null;
    }
    return go(nearestWalkable(game, w.pos, me.pos) ?? w.pos, `harvest: going to wisp ${w.id}`);
  }
  if (samePt(spot, me.pos) || (!forCart && game.inReach({ ...me, mode: "pull" }, w) && clearPull(game, w.pos, me.pos) && !overStone(game, me.pos, w.pos) && near(w.pos) > 1 && Math.hypot(me.pos.x - z.x, me.pos.y - z.y) < d)) {
    // A pull that gets the wisp no nearer for a long while (a bay or a thicket lies between) is given up: another brazier, or another wisp.
    let pulls = pullsFor.get(game);
    if (!pulls) pullsFor.set(game, (pulls = new Map()));
    const pull = pulls.get(me.id), tag = `${w.id}>${z.x},${z.y}`;
    // (Lighthouse Point only: on Harvest Cross nothing lies between a wisp and the brazier it is drawn to.)
    if (!plan.isles) pulls.delete(me.id);
    else if (!pull || pull.tag !== tag || d < pull.best - 0.5) pulls.set(me.id, { tag, best: d, tick: game.tick });
    else if (!forCart && game.tick - pull.tick > 25 * (hab?.stubborn ?? 1) && pull.close === undefined && d <= 4 && besideFire(game, z, w.pos)) {
      // It lies just short of the brazier: stood right behind the brazier, the staff draws it the last step in.
      pull.close = game.tick;
    } else if (!forCart && game.tick - pull.tick > 25 * (hab?.stubborn ?? 1) && (pull.close === undefined || game.tick - pull.close > 20)) {
      pulls.delete(me.id);
      my.stuck.set(tag, { at: w.pos, tick: game.tick });
      note(game, me.id, { intent: `harvest: wisp ${w.id} comes no nearer the brazier at ${off(game, z)}` });
      // (The staff comes off it, or the bot would stand holding it for good.)
      return { action: { kind: "walk", to: me.pos } };
    }
    note(game, me.id, { intent: `harvest: pulling wisp ${w.id} to ${where}` });
    return { action: { kind: "staff", wisp: w.id }, toggleMode: fixMode };
  }
  return { ...(go(spot, `harvest: fetching wisp ${w.id} from ${off(game, spot)}, for ${where}`) ?? {}), toggleMode: fixMode };
}

/** The tile beside a brazier, on the far side of it from a wisp, to draw the wisp in from. (Nobody can stand on the brazier.) */
function besideFire(game: Game, fire: Pt, wisp: Pt): Pt | null {
  const far = (p: Pt) => Math.hypot(p.x - wisp.x, p.y - wisp.y);
  return DIRS.map((d) => pt(fire.x + d.x, fire.y + d.y))
    .filter((p) => game.board.inside(p) && game.board.passable(p, Mover.Walker) && clearPull(game, wisp, p))
    .sort((p, q) => far(q) - far(p))[0] ?? null;
}

/** Per game: steps on foot to the bonfire ring from every tile (-1 where you can't walk there), kept until the ring or the board changes. */
const ringWalks = new WeakMap<Game, { key: string; field: Int32Array }>();

function walkField(game: Game, ring: Pt): Int32Array {
  const b = game.board;
  const key = `${ring.x},${ring.y},${b.version}`;
  const had = ringWalks.get(game);
  if (had && had.key === key) return had.field;
  const field = new Int32Array(b.width * b.height).fill(-1);
  const queue: Pt[] = [];
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const q = pt(ring.x + dx, ring.y + dy);
      if (b.inside(q) && Math.hypot(dx, dy) <= BONFIRE.radius && b.passable(q, Mover.Walker)) {
        field[q.y * b.width + q.x] = 0;
        queue.push(q);
      }
    }
  for (let n = 0; n < queue.length; n++) {
    const p = queue[n]!;
    const d = field[p.y * b.width + p.x]!;
    for (const { x: dx, y: dy } of DIRS) {
      const q = pt(p.x + dx, p.y + dy);
      if (!b.inside(q) || field[q.y * b.width + q.x]! >= 0 || !b.canStep(q, -dx, -dy, Mover.Walker)) continue;
      field[q.y * b.width + q.x] = d + 1;
      queue.push(q);
    }
  }
  ringWalks.set(game, { key, field });
  return field;
}

/** Tiles a tick: nobody's legs are quicker than this, so a slow bot that has moved faster was carried. */
const CARRIED = 4;
/** Per game, each slow bot's tick to act on (and the move it's thinking about, and where and when it thought of it). */
const thinking = new WeakMap<Game, Map<number, { until: number; cmd: Command | null; at: Pt; tick: number }>>();

function waited(game: Game, id: number, style: BotStyle, rand: () => number): Command | null {
  const [lo, hi] = (style.wait ?? style.habits?.wait)!;
  let all = thinking.get(game);
  if (!all) thinking.set(game, (all = new Map()));
  const t = all.get(id);
  if (t) {
    if (game.tick < t.until) return null;
    all.delete(id);
    // Carried off meanwhile, farther than legs go (a teleport stone, a lantern line, sent home): what it had in
    // mind was for where it stood. It thinks again from where it is.
    const me = game.players.find((p) => p.id === id);
    if (me && cheb(me.pos, t.at) > CARRIED * (game.tick - t.tick) + 2) return null;
    return t.cmd;
  }
  const cmd = botCommand(game, id, { ...style, wait: undefined, habits: style.habits && { ...style.habits, wait: undefined } }, rand);
  if (!cmd) return null;
  const me = game.players.find((p) => p.id === id);
  all.set(id, { until: game.tick + lo + Math.floor(rand() * (hi - lo + 1)), cmd, at: me?.pos ?? pt(0, 0), tick: game.tick });
  return null;
}

const UNREACHABLE = 0x7fff;
const bankCache = new WeakMap<Board, { version: number; d: Int16Array }>();

/** In a stag's line and out of this lamplighter's reach: it goes as fast as they can run, so there's no use in chasing it. */
const ridingOff = (game: Game, me: Me, w: Wisp) => game.stags.length > 0 && game.onStag(w.id) && !game.inReach({ ...me, mode: "pull" }, w);

/** How many ticks ahead a bot looks along the stags' track, and how near the fire (in wisp steps) a wisp must pass to be worth waiting for. */
const STAG_AHEAD = 10;
const STAG_NEAR = 9;

/**
 * Lantern stags: wait by the fire for a wisp of its own guild that a stag is bringing past, and pull it out of the line
 * where that banks it soonest. Undefined to play on as usual, when a loose wisp is the better bet.
 */
function stagCommand(game: Game, me: Me, style: BotStyle, rand: () => number): Command | null | undefined {
  const b = game.board, W = b.width, bank = bankDistances(b), { speed, course } = game.shrine.gimmicks.stags!;
  const steps = (p: Pt) => bank[p.y * W + p.x]!;
  // Busy with a pull already.
  if (me.action.kind === "staff" && me.mode === "pull" && game.wisps[me.action.wisp]?.target && !game.onStag(me.action.wisp)) return undefined;
  const mates = game.players.filter((p) => p.id !== me.id && p.guild === me.guild);
  let best: { w: Wisp; t: number; at: Pt; cost: number } | null = null;
  for (const s of game.stags)
    s.line.forEach((id, k) => {
      const w = game.wisps[id]!;
      if (w.guild !== me.guild || mates.some((m) => m.action.kind === "staff" && m.action.wisp === id)) return;
      for (let t = 0; t <= STAG_AHEAD; t++) {
        const at = trackTile(course, b.center, linePlace(course, s.i + speed * t, k)), d = steps(at);
        if (d > STAG_NEAR) continue;
        // Whoever is nearer to where it passes has it.
        if (mates.some((m) => cheb(m.pos, at) < cheb(me.pos, at))) continue;
        // Being there in time counts too, and a wisp in hand is worth more than one to come.
        const late = Math.max(0, Math.ceil((cheb(me.pos, at) - PULL_REACH) / 2) - t);
        const cost = t * 1.2 + d + late * 4;
        if (!best || cost < best.cost) best = { w, t, at, cost };
      }
    });
  if (!best) return undefined;
  const { w, t, at, cost } = best as { w: Wisp; t: number; at: Pt; cost: number };
  const loose = game.wisps.some((o) => o.guild === me.guild && !b.inBankZone(o.pos) && !game.onStag(o.id) && steps(o.pos) + Math.max(0, cheb(o.pos, me.pos) - PULL_REACH) <= cost);
  if (loose) return undefined;
  // Easy and Medium bots often don't think of it.
  if (rand() < style.sloppiness * (style.straightOnly ? 2 : 1)) return undefined;
  const toggleMode = me.mode !== "pull" || undefined;
  const banks = game.inReach({ ...me, mode: "pull" }, w) && b.inBankZone(simulatePull(b, me.pos, w.pos, 30, game.shrine.gimmicks).end);
  if (t === 0 && banks) {
    note(game, me.id, { intent: `stag: pull wisp ${w.id} out of the line` });
    return { action: { kind: "staff", wisp: w.id }, toggleMode };
  }
  const spot = planSpot(game, me.id, me.pos, { ...w, pos: at }, 0, false);
  if (!spot) return undefined;
  if (samePt(me.pos, spot)) {
    if (t === 0) return { action: { kind: "staff", wisp: w.id }, toggleMode };
    note(game, me.id, { intent: `stag: wait for wisp ${w.id} to come past` });
    return me.action.kind === "idle" ? (toggleMode ? { toggleMode } : null) : { action: { kind: "idle" }, toggleMode };
  }
  note(game, me.id, { intent: `stag: meet wisp ${w.id} from ${off(game, spot)}` });
  if (me.action.kind === "walk" && samePt(me.action.to, spot)) return toggleMode ? { toggleMode } : null;
  return { action: { kind: "walk", to: spot }, toggleMode };
}

/** For each tile, how many wisp steps it is from the brazier rim (going round the archways). */
export function bankDistances(board: Board): Int16Array {
  const cached = bankCache.get(board);
  if (cached && cached.version === board.version) return cached.d;
  const W = board.width, H = board.height;
  const d = new Int16Array(W * H).fill(UNREACHABLE);
  const q: Pt[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (board.inBankZone(pt(x, y))) {
        d[y * W + x] = 0;
        q.push(pt(x, y));
      }
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!;
    for (const dir of DIRS) {
      const n = pt(p.x + dir.x, p.y + dir.y);
      if (!board.inside(n) || d[n.y * W + n.x]! !== UNREACHABLE) continue;
      // A wisp at n could step onto p.
      if (!board.canStep(n, -dir.x, -dir.y, Mover.Wisp)) continue;
      d[n.y * W + n.x] = d[p.y * W + p.x]! + 1;
      q.push(n);
    }
  }
  // A wisp can't rest on ice, it skates on: count ending there as well short of banking.
  for (let i = 0; i < W * H; i++) if (isSlick(board.tiles[i]!) && d[i]! > 0 && d[i]! < UNREACHABLE) d[i] = d[i]! + 6;
  bankCache.set(board, { version: board.version, d });
  return d;
}

/** Where the wisp ends up if pulled from `from` until it stops, and how many ticks it takes. */
/** The shrine's gimmicks, plus the laws of water for this puller: where a pull of theirs stops at the bank. */
export type PullRules = Gimmicks & { wet?: (p: Pt) => boolean };
export function pullRules(game: Game, id: number): PullRules {
  return { ...game.shrine.gimmicks, wet: (p) => game.slipsAt(id, p) };
}

export function simulatePull(board: Board, from: Pt, start: Pt, maxTicks = 30, gimmicks: PullRules = {}, reach = REACH): { end: Pt; ticks: number } {
  let w = start;
  // Once it's turned by a crystal or out of a moon pond, the staff has let go: it just flies.
  let skate: Pt | null = null;
  let glide = 0;
  const c = board.center;
  for (let t = 1; t <= maxTicks; t++) {
    if (board.inBankZone(w)) return { end: w, ticks: t };
    let target: Pt | null = null;
    if (!skate) {
      if (cheb(from, w) > reach || !board.canSee(from, w)) return { end: w, ticks: t };
      const off = flingOffset(from, w, "pull");
      if (!off.x && !off.y) return { end: w, ticks: t };
      target = pt(w.x + off.x, w.y + off.y);
    }
    // One step, or two on a petal bed.
    for (let k = 0; k < 2; k++) {
      let dx: number, dy: number, ax: number, ay: number;
      if (skate) [dx, dy, ax, ay] = [skate.x, skate.y, 1, 1];
      else if (target && !samePt(target, w)) [dx, dy, ax, ay] = [Math.sign(target.x - w.x), Math.sign(target.y - w.y), Math.abs(target.x - w.x), Math.abs(target.y - w.y)];
      else break;
      const mv = wispMove(board, w, dx, dy, ax, ay);
      if (!mv) {
        if (skate) return { end: w, ticks: t };
        break;
      }
      if (mv.bounce) {
        skate = mv.bounce;
        glide = CRYSTAL_FLIGHT;
        target = null;
      }
      const prev = w;
      const next = pt(w.x + mv.step[0], w.y + mv.step[1]);
      // The laws of water: without a water light the pull stops at the bank.
      if (!skate && gimmicks.wet && gimmicks.wet(next) && !gimmicks.wet(prev)) return { end: w, ticks: t };
      w = next;
      if (gimmicks.ponds && board.tile(w) === Tile.Water && board.tile(prev) !== Tile.Water) {
        const twin = pt(2 * c.x - w.x, 2 * c.y - w.y);
        if (board.tile(twin) === Tile.Water) {
          skate = pt(mv.step[0], mv.step[1]);
          glide = PONDS_FLIGHT + 1;
          target = null;
          w = twin;
        }
      }
      if (skate) {
        if (glide > 0) glide--;
        if (glide === 0) return { end: w, ticks: t + 1 };
      }
      if (board.inBankZone(w) || board.tile(w) !== Tile.Bloom) break;
    }
  }
  return { end: w, ticks: maxTicks };
}

interface Plan {
  wisp: number;
  at: number;
  /** The board's version, where slabs open and shut its corners. */
  version: number;
  spot: Pt | null;
}
const plans = new WeakMap<Game, Map<number, Plan>>();

/**
 * The tile to pull this wisp from: the one that gets it closest to banking soonest, counting
 * the walk there. Kept until the wisp moves.
 */
export function planSpot(game: Game, id: number, me: Pt, wisp: Wisp, rank = 0, straightOnly = false): Pt | null {
  REACH = game.pullReach;
  const board = game.board;
  const W = board.width;
  let mine = plans.get(game);
  if (!mine) plans.set(game, (mine = new Map()));
  const at = wisp.pos.y * W + wisp.pos.x;
  const old = mine.get(id);
  const version = game.shrine.gimmicks.plateHold || game.frostfire ? board.version : 0;
  if (old && old.wisp === wisp.id && old.at === at && old.version === version) return old.spot;

  const bank = bankDistances(board);
  // Walking distance from me to every tile.
  const walk = new Int16Array(W * board.height).fill(UNREACHABLE);
  walk[me.y * W + me.x] = 0;
  const q: Pt[] = [me];
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!;
    for (const d of DIRS) {
      if (!board.canStep(p, d.x, d.y, Mover.Walker)) continue;
      const n = pt(p.x + d.x, p.y + d.y);
      if (walk[n.y * W + n.x]! !== UNREACHABLE) continue;
      walk[n.y * W + n.x] = walk[p.y * W + p.x]! + 1;
      q.push(n);
    }
  }
  const now = bank[at]!;
  const rules = pullRules(game, id);
  const options: { s: Pt; cost: number; end: number }[] = [];
  const stuckOptions: { s: Pt; cost: number; end: number }[] = [];
  for (let dy = -REACH; dy <= REACH; dy++)
    for (let dx = -REACH; dx <= REACH; dx++) {
      const s = pt(wisp.pos.x + dx, wisp.pos.y + dy);
      if (!board.inside(s) || (dx === 0 && dy === 0)) continue;
      const wk = walk[s.y * W + s.x]!;
      // Nobody can stand still on ice to pull from it.
      if (wk === UNREACHABLE || board.tile(s) === Tile.Ice || !board.canSee(s, wisp.pos)) continue;
      const { end, ticks } = simulatePull(board, s, wisp.pos, 30, rules);
      const left = bank[end.y * W + end.x]!;
      if (left >= now) {
        // No better: but a wisp wedged where nothing brings it closer has to be moved out first.
        if (samePt(end, wisp.pos) || left >= UNREACHABLE) continue;
        stuckOptions.push({ s, cost: wk + ticks + left * 2.5 + 50, end: end.y * W + end.x });
        continue;
      }
      // Easy bots avoid angled pulls: they take one only when no straight pull helps.
      const angled = straightOnly && dx !== 0 && dy !== 0 ? 1000 : 0;
      options.push({ s, cost: wk + ticks + left * 2.5 + angled, end: end.y * W + end.x });
    }
  if (options.length === 0) options.push(...stuckOptions);
  options.sort((a, b) => a.cost - b.cost);
  // The second best is the best plan that ends the wisp somewhere else, so it's a real choice.
  const best = options[0];
  const pickd = rank > 0 && best ? options.find((o) => o.end !== best.end) ?? best : best;
  const spot = pickd ? pickd.s : null;
  mine.set(id, { wisp: wisp.id, at, version, spot });
  return spot;
}

/**
 * The wisp to touch this tick without moving, or null if none is worth it from here: one that
 * a pull from here brings closer to banking and that is about to stop (a wisp still with 2
 * tiles to go can be left alone a tick). Prefers the one that banks soonest.
 */
function pickTap(game: Game, me: Game["players"][number], rank = 0): number | null {
  const board = game.board;
  const W = board.width;
  const bank = bankDistances(board);
  const ranked: { id: number; score: number }[] = [];
  let moving: number | null = null;
  for (const w of game.wisps) {
    if (w.guild !== me.guild || board.inBankZone(w.pos) || game.away.has(w.id)) continue;
    if (!game.inReach({ ...me, mode: "pull" }, w)) continue;
    const now = bank[w.pos.y * W + w.pos.x]!;
    const { end, ticks } = simulatePull(board, me.pos, w.pos, 30, pullRules(game, me.id));
    const left = bank[end.y * W + end.x]!;
    if (left >= now) continue;
    const stalled = w.prev.x === w.pos.x && w.prev.y === w.pos.y;
    const needs = !w.target || cheb(w.pos, w.target) <= 1 || (stalled && w.holder === me.id);
    if (!needs) {
      moving = w.id;
      continue;
    }
    ranked.push({ id: w.id, score: left * 4 + ticks });
  }
  ranked.sort((a, b) => a.score - b.score);
  const best = (ranked[Math.min(rank, ranked.length - 1)] ?? null)?.id ?? null;
  return best ?? (moving !== null && me.action.kind === "staff" ? me.action.wisp : null);
}

// ------------------------------------------------------------------ co-op

/** Per game, the ids of co-op bots (they sign in the first time they're asked to move). */
const coopBots = new WeakMap<Game, Set<number>>();

interface Team {
  /** Co-op bots on my guild, by id. */
  bots: number[];
  /** Home squares held by the first bots in `bots`: one per anchor. */
  homes: Pt[];
  /** Where teammates who aren't co-op bots (people) are holding still by the court: fed like home squares. */
  partners: Pt[];
  /** How many people are on the team. */
  people: number;
}

/** Per game, where each player was last seen and since which tick they've stood there. */
const stillSince = new WeakMap<Game, Map<number, { x: number; y: number; since: number }>>();

/** My guild's co-op team, or null if I'm the only co-op bot on it. */
function coopTeam(game: Game, me: Game["players"][number]): Team | null {
  let set = coopBots.get(game);
  if (!set) coopBots.set(game, (set = new Set()));
  set.add(me.id);
  const bots = game.players.filter((p) => p.guild === me.guild && set.has(p.id)).map((p) => p.id).sort((a, b) => a - b);
  const people = game.players.filter((p) => p.guild === me.guild && !set.has(p.id));
  if (bots.length + people.length < 2) return null;
  // A person standing still in or by the court for a couple of ticks is holding a square:
  // feed them. One who's off fetching is fed by a bot on a home square instead.
  let still = stillSince.get(game);
  if (!still) stillSince.set(game, (still = new Map()));
  const c = game.board.center;
  const ring = Math.max(...game.shrine.rings.map((r) => r.radius), 4);
  const partners: Pt[] = [];
  for (const p of people) {
    const was = still.get(p.id);
    if (!was || was.x !== p.pos.x || was.y !== p.pos.y) still.set(p.id, { x: p.pos.x, y: p.pos.y, since: game.tick });
    else if (game.tick - was.since >= 2 && cheb(p.pos, c) <= ring + 3) partners.push(p.pos);
  }
  // Half the bots (rounded up) hold home squares and the rest fetch; with a person holding a
  // square, rounded down, so a lone bot fetches for them.
  const anchors = partners.length ? Math.floor(bots.length / 2) : Math.ceil(bots.length / 2);
  return { bots, homes: anchors ? homeSquares(game, anchors) : [], partners, people: people.length };
}

const homeCache = new WeakMap<Game, Pt[]>();

/**
 * The best home squares: tiles in or just outside the court that the most spawn tiles can be
 * pulled straight into the brazier from (from across it, so they fly over the rim). Each extra one is as far round as can be from those
 * already taken, so anchors cover different sides, like players on opposite home squares.
 */
export function homeSquares(game: Game, n: number): Pt[] {
  const cached = homeCache.get(game);
  if (cached) return cached.slice(0, n);
  const board = game.board, c = board.center;
  const ring = Math.max(...game.shrine.rings.map((r) => r.radius), 4);
  const all = game.shrine.spawnField.length ? game.shrine.spawnField : game.shrine.wispSpawns.flat();
  // Big fields are sampled: an even spread of up to 120 tiles is plenty to rank squares by.
  const field = all.length > 120 ? all.filter((_, i) => i % Math.ceil(all.length / 120) === 0) : all;
  const scored: { s: Pt; score: number }[] = [];
  for (let dy = -(ring + 3); dy <= ring + 3; dy++)
    for (let dx = -(ring + 3); dx <= ring + 3; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      const s = pt(c.x + dx, c.y + dy);
      // In the court or just outside it: wherever wisps across the brazier come in from.
      if (d < 2 || !board.inside(s) || board.tile(s) !== Tile.Floor || board.inBankZone(s)) continue;
      let score = 0;
      for (const f of field) {
        if (cheb(f, s) > REACH || !board.canSee(s, f)) continue;
        if (board.inBankZone(simulatePull(board, s, f, 30, game.shrine.gimmicks).end)) score++;
      }
      if (score > 0) scored.push({ s, score });
    }
  scored.sort((a, b) => b.score - a.score);
  const out: Pt[] = [];
  const angle = (p: Pt) => Math.atan2(p.y - c.y, p.x - c.x);
  while (out.length < 4 && out.length < scored.length) {
    if (!out.length) {
      out.push(scored[0]!.s);
      continue;
    }
    // Score, weighted by how far round it is from the nearest square already chosen.
    let best = -1, bestV = -1;
    scored.forEach((o, i) => {
      if (out.some((h) => samePt(h, o.s))) return;
      const sep = Math.min(...out.map((h) => Math.abs(Math.atan2(Math.sin(angle(o.s) - angle(h)), Math.cos(angle(o.s) - angle(h))))));
      const v = o.score * (sep / Math.PI);
      if (v > bestV) [best, bestV] = [i, v];
    });
    if (best < 0) break;
    out.push(scored[best]!.s);
  }
  homeCache.set(game, out);
  return out.slice(0, n);
}

/**
 * A co-op bot's move, or undefined to fall back on its usual play. Anchors hold their home
 * square and pull in what comes into reach; fetchers leave a teammate's wisp alone and
 * prefer pulls that land a wisp where a home square can bank it.
 */
function coopCommand(game: Game, me: Game["players"][number], team: Team, style: BotStyle, rand: () => number): Command | null | undefined {
  // Two on a team coord the classic way: a half of the shrine each.
  const mates = game.players.filter((p) => p.guild === me.guild && p.id !== me.id);
  // On small shrines, that is. On big ones the wisps are too far out for it: there one holds
  // a home square and the other fetches.
  if (mates.length === 1 && !bigShrine(game)) return halfCommand(game, me, mates[0]!, rand, style, team.people > 0);
  const board = game.board, W = board.width;
  const fixMode = me.mode !== "pull";
  const live = (w: Wisp) => w.guild === me.guild && !board.inBankZone(w.pos) && !game.away.has(w.id) && !ridingOff(game, me, w);
  const slot = team.bots.indexOf(me.id);
  const home = team.homes[slot];
  const bank = bankDistances(board);
  // Wisps my teammates are working on (pulling, or walking to pull).
  const claimed = new Set<number>();
  for (const p of game.players)
    if (p.id !== me.id && p.guild === me.guild && p.action.kind === "staff") claimed.add(p.action.wisp);

  note(game, me.id, { role: home ? "anchor" : "fetcher", home: home ? off(game, home) : undefined, half: undefined, team: mateNames(game, me) });
  if (home) {
    // Anchor. Pull in the wisp that banks soonest from here.
    if (me.action.kind === "staff" && !fixMode) {
      const w = game.wisps[me.action.wisp];
      if (w && live(w) && !me.slipped && w.target && samePt(me.pos, home)) return null;
    }
    if (samePt(me.pos, home)) {
      let pick: { id: number; score: number } | null = null;
      for (const w of game.wisps) {
        if (!live(w) || !game.inReach({ ...me, mode: "pull" }, w)) continue;
        const { end, ticks } = simulatePull(board, me.pos, w.pos, 30, pullRules(game, me.id));
        const left = bank[end.y * W + end.x]!;
        if (left >= bank[w.pos.y * W + w.pos.x]!) continue;
        const score = left * 4 + ticks;
        if (!pick || score < pick.score) pick = { id: w.id, score };
      }
      if (pick) {
        note(game, me.id, { intent: `on home square: bank wisp ${pick.id}` });
        return { action: { kind: "staff", wisp: pick.id }, toggleMode: fixMode || undefined };
      }
      // Nothing in reach: wait here if a fetcher is bringing one in or one is nearly in reach;
      // otherwise go and get one like anyone would.
      const incoming = game.wisps.some((w) => live(w) && claimed.has(w.id));
      note(game, me.id, { intent: incoming ? "on home square: waiting for a feed" : "on home square: nothing coming, fetching one myself" });
      if (incoming && team.homes.length < team.bots.length + team.people) return fixMode ? { toggleMode: true } : me.action.kind === "idle" ? null : { action: { kind: "idle" } };
      return undefined;
    }
    // Off the square: finish the wisp I went for, then head back when there's work there.
    if (me.action.kind === "staff" && live(game.wisps[me.action.wisp]!)) return undefined;
    if (me.action.kind === "walk" && samePt(me.action.to, home)) return null;
    if (game.wisps.some((w) => live(w) && cheb(w.pos, home) <= REACH && !claimed.has(w.id))) {
      note(game, me.id, { intent: "back to home square: a wisp is in reach there" });
      return { action: { kind: "walk", to: home }, toggleMode: fixMode || undefined };
    }
    return undefined;
  }

  // Fetcher.
  if (me.action.kind === "staff" && !fixMode) {
    const w = game.wisps[me.action.wisp];
    const stuck = me.beam === w?.id && w && samePt(w.prev, w.pos);
    if (w && live(w) && !claimed.has(w.id) && !me.slipped && !stuck && (w.target || me.beam !== w.id)) return null;
  }
  if (rand() < style.sloppiness) return fixMode ? { toggleMode: true } : null;
  // A wisp an anchor can already bank from its square is theirs.
  const homes = [...team.homes.filter((h) => team.bots.some((id, i) => i < team.homes.length && samePt(game.players.find((p) => p.id === id)?.pos ?? pt(-1, -1), h))), ...team.partners];
  const anchorHas = (w: Wisp) =>
    homes.some((h) => cheb(h, w.pos) <= REACH && board.canSee(h, w.pos) && board.inBankZone(simulatePull(board, h, w.pos, 30, game.shrine.gimmicks).end)) ||
    // A person holding a square gets anything in their reach that they're working: one left
    // sitting there for a few ticks is fair game.
    (restingFor(game, w) < 6 && team.partners.some((h) => cheb(h, w.pos) <= REACH && board.canSee(h, w.pos)));
  const targets = game.wisps.filter((w) => live(w) && !claimed.has(w.id) && !anchorHas(w));
  let mine = fetching.get(game);
  if (!mine) fetching.set(game, (mine = new Map()));
  // Stick with the wisp I set out for while it's still mine to fetch.
  let target = targets.find((w) => w.id === mine!.get(me.id));
  if (!target) {
    if (!targets.length) return undefined;
    // Nearest to me: fetching is about getting there first.
    target = targets.sort((a, b) => cheb(a.pos, me.pos) - cheb(b.pos, me.pos))[0]!;
    mine.set(me.id, target.id);
  }
  const fed = feedSpot(game, me.pos, target, homes, team.partners);
  const spot = fed ?? planSpot(game, me.id, me.pos, target, 0, false);
  note(game, me.id, { intent: fed ? `fetch wisp ${target.id}: feed it from ${off(game, fed)}` : `fetch wisp ${target.id}: bring it in myself` });
  if (!spot) return { action: { kind: "staff", wisp: target.id }, toggleMode: fixMode || undefined };
  if (!samePt(me.pos, spot)) {
    if (me.action.kind === "walk" && samePt(me.action.to, spot)) return fixMode ? { toggleMode: true } : null;
    return { action: { kind: "walk", to: spot }, toggleMode: fixMode || undefined };
  }
  return { action: { kind: "staff", wisp: target.id }, toggleMode: fixMode || undefined };
}

/**
 * The best tile to pull this wisp from so it lands where a held home square can bank it in
 * one pull, if that's quicker than taking it all the way in myself. Null if no such feed.
 */
/** Per game, where each wisp was last seen and since which tick it's sat there. */
const resting = new WeakMap<Game, Map<number, { x: number; y: number; since: number }>>();

/** How many ticks this wisp has sat still. */
function restingFor(game: Game, w: Wisp): number {
  let m = resting.get(game);
  if (!m) resting.set(game, (m = new Map()));
  const r = m.get(w.id);
  if (!r || r.x !== w.pos.x || r.y !== w.pos.y) {
    m.set(w.id, { x: w.pos.x, y: w.pos.y, since: game.tick });
    return 0;
  }
  return game.tick - r.since;
}

/** Per game, the wisp each fetcher has set out for. */
const fetching = new WeakMap<Game, Map<number, number>>();

const feeds = new WeakMap<Game, Map<number, { key: string; spot: Pt | null }>>();

function feedSpot(game: Game, me: Pt, wisp: Wisp, homes: Pt[], partners: Pt[] = []): Pt | null {
  if (!homes.length) return null;
  let cache = feeds.get(game);
  if (!cache) feeds.set(game, (cache = new Map()));
  const key = `${wisp.pos.x},${wisp.pos.y},${homes.map((h) => h.x + "," + h.y).join(";")}`;
  const hit = cache.get(wisp.id);
  if (hit && hit.key === key) return hit.spot;
  const spot = findFeed(game, me, wisp, homes, partners);
  cache.set(wisp.id, { key, spot });
  return spot;
}

function findFeed(game: Game, me: Pt, wisp: Wisp, homes: Pt[], partners: Pt[]): Pt | null {
  const board = game.board;
  const g = game.shrine.gimmicks;
  let best: { s: Pt; cost: number } | null = null;
  for (let dy = -REACH; dy <= REACH; dy++)
    for (let dx = -REACH; dx <= REACH; dx++) {
      const s = pt(wisp.pos.x + dx, wisp.pos.y + dy);
      if (!board.inside(s) || (dx === 0 && dy === 0) || !board.passable(s, Mover.Walker) || board.tile(s) === Tile.Ice) continue;
      // Keep off a person's square: that's their spot.
      if (partners.some((h) => cheb(h, s) <= 1)) continue;
      if (!board.canSee(s, wisp.pos)) continue;
      const walk = cheb(me, s);
      if (walk > 12) continue;
      const { end, ticks } = simulatePull(board, s, wisp.pos, 30, g);
      if (board.inBankZone(end)) {
        // With a person holding a square, feeding them is the point: finishing it myself
        // has to be a good deal quicker.
        const cost = walk + ticks + (partners.length ? 10 : 0);
        if (!best || cost < best.cost) best = { s, cost };
        continue;
      }
      for (const h of homes) {
        if (cheb(h, end) > REACH || !board.canSee(h, end)) continue;
        const fin = simulatePull(board, h, end, 30, g);
        if (!board.inBankZone(fin.end)) continue;
        const cost = walk + ticks + fin.ticks;
        if (!best || cost < best.cost) best = { s, cost };
      }
    }
  return best?.s ?? null;
}

// ------------------------------------------------------------------ half-shrine coording

/**
 * Per game, each bot's half: the axis (x or y) and the side of the brazier (+1 or -1) it
 * works from, and how long its partner has been on that same side (to swap if they stay).
 */
const halves = new WeakMap<Game, Map<number, { axis: "x" | "y"; side: number; crowded: number; fixed?: boolean }>>();

/**
 * Coording with one teammate, the way pairs play the orb game: each takes a half of the
 * shrine and moves about inside the archways there. Wisps across the brazier on the
 * partner's side are pulled in over the rim from my half. A wisp on my side that's out of my
 * partner's reach I pull in until they can reach it, so they never have to leave their half.
 */
export function halfCommand(game: Game, me: Game["players"][number], mate: Game["players"][number], rand: () => number = Math.random, style: BotStyle = BOT_HARD, adapt = true): Command | null | undefined {
  const board = game.board, c = board.center, W = board.width;
  const g = game.shrine.gimmicks;
  const fixMode = me.mode !== "pull";
  const live = (w: Wisp) => w.guild === me.guild && !board.inBankZone(w.pos) && !game.away.has(w.id) && !ridingOff(game, me, w);
  // My half: opposite my partner, along whichever axis they're furthest out on.
  let all = halves.get(game);
  if (!all) halves.set(game, (all = new Map()));
  let half = all.get(me.id);
  const mdx = mate.pos.x - c.x, mdy = mate.pos.y - c.y;
  // At the start I take the far side straight away: the half across the brazier from where
  // my guild starts (my partner is starting there too).
  // Two bots don't chase each other's position: they split east-west, lower id west.
  // (Until both have moved once a bot can look like a person, so this can replace a guess.)
  if (!adapt && !half?.fixed) {
    half = { axis: "x", side: me.id < mate.id ? -1 : 1, crowded: 0, fixed: true };
    all.set(me.id, half);
  }
  if (!half) {
    const axis = Math.abs(mdx) >= Math.abs(mdy) ? "x" : "y";
    const m = axis === "x" ? mdx : mdy;
    half = { axis, side: m > 0 ? -1 : m < 0 ? 1 : me.id % 2 ? 1 : -1, crowded: 0 };
    all.set(me.id, half);
  }
  const along = (p: Pt) => (half!.axis === "x" ? p.x - c.x : p.y - c.y);
  // If my partner lingers somewhere that calls for a different split (on my half, or out to
  // the north or south when we split east-west, or the other way round), I adapt: I take
  // the half opposite them along whichever axis they're further out on.
  // Moving about their own half (into its corners, say) doesn't count: to change the axis
  // they have to be clearly further out on the other one.
  const cur = half.axis === "x" ? mdx : mdy, other = half.axis === "x" ? mdy : mdx;
  const swapAxis = Math.abs(other) >= Math.abs(cur) + 2;
  const wantAxis: "x" | "y" = swapAxis ? (half.axis === "x" ? "y" : "x") : half.axis;
  const m = swapAxis ? other : cur;
  const wantSide = m > 0 ? -1 : 1;
  if (adapt && Math.abs(m) >= 2 && (wantAxis !== half.axis || wantSide !== half.side)) {
    if (++half.crowded >= 5) all.set(me.id, (half = { axis: wantAxis, side: wantSide, crowded: 0 }));
  } else half.crowded = 0;
  const sideName = half.axis === "x" ? (half.side > 0 ? "east" : "west") : half.side > 0 ? "south" : "north";
  const prev = botTraces(game).get(me.id);
  note(game, me.id, { role: "half", half: sideName, home: undefined, team: mate.name });
  if (prev?.half && prev.half !== sideName) note(game, me.id, { intent: `partner moved: switching to the ${sideName} half` });
  const mine = (p: Pt) => along(p) * half!.side >= 1;
  const theirs = (p: Pt) => along(p) * half!.side <= -1;

  // The court tiles on my half, inside the archways and off the rim.
  // (With no archways, the ground round the fire is the court: inside the great tree's roots, where there are stags.)
  const inner = game.shrine.rings.length ? Math.min(...game.shrine.rings.map((r) => r.radius)) : g.stags ? 4 : 5;
  const court: Pt[] = [];
  // Inside the archways; if that's all ice (or too cramped), just outside them too.
  for (const reach of [inner - 1, inner + 2]) {
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) {
        const s = pt(c.x + dx, c.y + dy);
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (d < 3 || (reach > inner - 1 && d <= inner - 1) || !mine(s) || !board.passable(s, Mover.Walker) || board.tile(s) === Tile.Ice) continue;
        court.push(s);
      }
    if (court.length >= 6) break;
  }
  const mateReach = (p: Pt) => cheb(mate.pos, p) <= REACH && board.canSee(mate.pos, p);
  // Each of us stands just off the brazier on our own side, level with its middle (the
  // classic east-west coord; north-south is the same turned a quarter). From there the
  // shrine splits by who can bank a wisp without moving, not by a straight line.
  const spotFor = (side: number): Pt => {
    const ideal = half!.axis === "x" ? pt(c.x + side * 3, c.y) : pt(c.x, c.y + side * 3);
    const ok = (p: Pt) => board.inside(p) && board.passable(p, Mover.Walker) && board.tile(p) !== Tile.Ice && !board.inBankZone(p);
    if (ok(ideal)) return ideal;
    let near: Pt | null = null;
    for (let r = 1; r <= 4 && !near; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const q = pt(ideal.x + dx, ideal.y + dy);
          const a = half!.axis === "x" ? q.x - c.x : q.y - c.y;
          if (a * side >= 1 && ok(q) && (!near || cheb(q, ideal) < cheb(near, ideal))) near = q;
        }
    return near ?? ideal;
  };
  const home = spotFor(half.side), mateHome = spotFor(-half.side);
  const bankable = (from: Pt, p: Pt) =>
    cheb(from, p) <= REACH && !samePt(from, p) && board.canSee(from, p) && board.inBankZone(simulatePull(board, from, p, 30, g).end);
  /** "me" if it's mine to bank from my spot, "mate" if theirs, "fetch" if neither spot can bank it. */
  const owner = (w: Wisp): "me" | "mate" | "fetch" => {
    const a = bankable(home, w.pos), b = bankable(mateHome, w.pos);
    if (a && b) return mine(w.pos) || (along(w.pos) === 0 && me.id < mate.id) ? "me" : "mate";
    return a ? "me" : b ? "mate" : "fetch";
  };
  const go = (to: Pt, wisp: number): Command | null => {
    if (!samePt(me.pos, to)) {
      if (me.action.kind === "walk" && samePt(me.action.to, to)) return fixMode ? { toggleMode: true } : null;
      return { action: { kind: "walk", to }, toggleMode: fixMode || undefined };
    }
    if (me.action.kind === "staff" && me.action.wisp === wisp && !fixMode && game.wisps[wisp]!.target) return null;
    return { action: { kind: "staff", wisp }, toggleMode: fixMode || undefined };
  };
  // Keep at a pull that's still going.
  if (me.action.kind === "staff" && !fixMode && mate.action.kind !== "staff") {
    const w = game.wisps[me.action.wisp];
    if (w && live(w) && w.target && me.beam === w.id) return null;
  }
  if (rand() < style.sloppiness) return fixMode ? { toggleMode: true } : null;
  const busy = mate.action.kind === "staff" ? mate.action.wisp : -1;

  // 1. Bank a wisp from my half: one on their side (it flies over the rim), or any I can.
  let best: { s: Pt; id: number; cost: number } | null = null;
  for (const w of game.wisps) {
    if (!live(w) || w.id === busy) continue;
    // Mine to bank from my spot; theirs only if they're elsewhere and can't reach it.
    // A wisp neither spot reaches is whoever's half it's on (a step or two inside the court
    // often banks it).
    const own = owner(w);
    if (own === "fetch" && !(mine(w.pos) || (along(w.pos) === 0 && me.id < mate.id))) continue;
    for (const s of court) {
      if (cheb(s, w.pos) > REACH || samePt(s, w.pos) || !board.canSee(s, w.pos)) continue;
      const { end, ticks } = simulatePull(board, s, w.pos, 30, g);
      if (!board.inBankZone(end)) continue;
      const cost = cheb(me.pos, s) + ticks + cheb(s, home) * 0.5 + (own === "mate" ? (mateReach(w.pos) ? 30 : 8) : 0);
      if (!best || cost < best.cost) best = { s, id: w.id, cost };
    }
  }
  if (best && best.cost < 30) {
    note(game, me.id, { intent: `bank wisp ${best.id} from ${off(game, best.s)}${theirs(game.wisps[best.id]!.pos) ? " (on partner's side)" : ""}` });
    return go(best.s, best.id);
  }

  // 2. Fetch: a wisp on my side that neither of us can bank from our spot. Go out for it and
  // pull it in until one of us can.
  let feed: { s: Pt; id: number; cost: number } | null = null;
  for (const w of game.wisps) {
    if (!live(w) || w.id === busy || owner(w) !== "fetch") continue;
    // On the middle line, the lower id goes for it.
    if (!(mine(w.pos) || (along(w.pos) === 0 && me.id < mate.id))) continue;
    for (let dy = -REACH; dy <= REACH; dy++)
      for (let dx = -REACH; dx <= REACH; dx++) {
        const s = pt(w.pos.x + dx, w.pos.y + dy);
        if ((!dx && !dy) || !board.inside(s) || !board.passable(s, Mover.Walker) || board.tile(s) === Tile.Ice || !board.canSee(s, w.pos)) continue;
        const { end, ticks } = simulatePull(board, s, w.pos, 30, g);
        if (!mateReach(end) && !board.inBankZone(end) && !bankable(home, end) && !bankable(mateHome, end)) continue;
        // Staying in my half's court is best; stepping out costs more.
        const cost = cheb(me.pos, s) * (mine(s) && cheb(s, c) < inner ? 1 : 1.5) + ticks;
        if (!feed || cost < feed.cost) feed = { s, id: w.id, cost };
      }
  }
  if (feed) {
    note(game, me.id, { intent: `fetch wisp ${feed.id} from ${off(game, feed.s)} (out of reach of both spots)` });
    return go(feed.s, feed.id);
  }
  if (best) {
    note(game, me.id, { intent: `bank wisp ${best.id} from ${off(game, best.s)} (long one)` });
    return go(best.s, best.id);
  }
  note(game, me.id, { intent: `nothing to do: back to my spot ${off(game, home)}` });

  // 3. Nothing to do: back to my spot beside the brazier.
  if (!samePt(me.pos, home)) return go(home, -1);
  return fixMode ? { toggleMode: true } : me.action.kind === "idle" ? null : { action: { kind: "idle" } };
}

/** Sluice gates: with a wheel close by, turn it when the wave would sweep rivals out of the dry channel, and none of its own guild. */
function sluiceCommand(game: Game, me: Game["players"][number]): Command | null {
  const lay = game.sluice!, W = game.board.width;
  // Mid-pull on a wisp of its own, a bot sees it home first.
  if (me.action.kind === "staff" && game.wisps[me.action.wisp]?.guild === me.guild) return null;
  for (const [end, at] of lay.wheels.entries()) {
    const e = game.sluiceEnds[end]!;
    if (samePt(me.pos, at) || cheb(me.pos, at) > 6 || e.free > game.tick + 3) continue;
    const dry = game.players.filter((p) => { const t = lay.tiles.get(p.pos.y * W + p.pos.x); return t?.end === end && t.side !== e.open; });
    if (!dry.length || dry.some((p) => p.guild === me.guild)) continue;
    // By the steps, not as the crow flies: from the grass or a dry channel the ledge is a walk round.
    const way = game.board.walkPath(me.pos, at);
    if (!way.length || way.length > 6 || !samePt(way.at(-1)!, at)) continue;
    note(game, me.id, { intent: `turn a wheel on ${dry.length} in the dry channel` });
    return me.action.kind === "walk" && samePt(me.action.to, at) ? {} : { action: { kind: "walk", to: at }, ...(me.run ? {} : { toggleRun: true }) };
  }
  return null;
}

/** Steps on foot to the nearest of these tiles, for every tile within `max` of one. */
function stepsTo(board: Game["board"], from: Pt[], max: number): Map<number, number> {
  const out = new Map(from.map((p) => [p.y * board.width + p.x, 0])), q = [...from];
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!, d = out.get(p.y * board.width + p.x)!;
    if (d === max) continue;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const n = pt(p.x + dx, p.y + dy), k = n.y * board.width + n.x;
        if (!board.inside(n) || out.has(k) || !board.canStep(n, -dx, -dy, Mover.Walker)) continue;
        out.set(k, d + 1);
        q.push(n);
      }
  }
  return out;
}

const nookStands = new WeakMap<Game, Pt[][]>();
/**
 * Stone folds: for each one, the tiles beside the fire from which a single pull brings its wisp all the way over. (The
 * channels are left out: they aren't always dry.)
 */
function standsFor(game: Game): Pt[][] {
  let out = nookStands.get(game);
  if (out) return out;
  const b = game.board, c = b.center;
  out = game.shrine.farField.map((spot) => {
    const stands: Pt[] = [];
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const p = pt(c.x + x, c.y + y);
        if (cheb(p, c) < 3 || cheb(p, spot) > PULL_REACH || b.tile(p) !== Tile.Floor || !b.canSee(p, spot)) continue;
        if (cheb(simulatePull(b, p, spot, 30, game.shrine.gimmicks).end, c) <= 5) stands.push(p);
      }
    return stands;
  });
  nookStands.set(game, out);
  return out;
}

/** A wisp of ours lying in a stone fold: pull it through the gap from beside the fire, not the long way round. */
function nookCommand(game: Game, me: Game["players"][number]): Command | null {
  if (me.slipped || (me.action.kind === "staff" && game.wisps[me.action.wisp]?.guild === me.guild && game.wisps[me.action.wisp]?.target)) return null;
  for (const [i, spot] of game.shrine.farField.entries()) {
    const w = game.wisps.find((q) => q.guild === me.guild && samePt(q.pos, spot)), stands = standsFor(game)[i]!;
    if (!w || w.holder !== null || !stands.length) continue;
    // Steps to the nearest stand as the water lies now: the river can make a near one a long way round.
    const steps = stepsTo(game.board, stands, 6);
    const far = (p: Pt) => steps.get(p.y * game.board.width + p.x) ?? 99;
    const mine = far(me.pos);
    // One of us goes: whoever is nearest, and only if it's close by.
    if (mine === 99 || game.players.some((p) => p.guild === me.guild && p.id !== me.id && (far(p.pos) < mine || (far(p.pos) === mine && p.id < me.id)))) continue;
    if (mine === 0) {
      note(game, me.id, { intent: `wisp ${w.id}: pull it through the gap in the fold` });
      return { action: { kind: "staff", wisp: w.id }, toggleMode: me.mode !== "pull" || undefined };
    }
    const to = stands.reduce((a, s) => (cheb(s, me.pos) < cheb(a, me.pos) ? s : a));
    note(game, me.id, { intent: `line up with the gap in the fold for wisp ${w.id}` });
    return me.action.kind === "walk" && samePt(me.action.to, to) ? {} : { action: { kind: "walk", to } };
  }
  return null;
}

/** A shrine whose wisps appear well out past the court (Old Bastion, Sunwell Terrace). */
function bigShrine(game: Game): boolean {
  const field = game.shrine.spawnField;
  if (!field.length) return false;
  const c = game.board.center;
  const mid = field.map((p) => cheb(p, c)).sort((a, b) => a - b)[field.length >> 1]!;
  return mid > 12;
}

function mateNames(game: Game, me: Game["players"][number]): string {
  return game.players.filter((p) => p.guild === me.guild && p.id !== me.id).map((p) => p.name).join(", ");
}

// ---------------------------------------------------------------- power-ups

/** How a bot handles power-ups: how far it detours for a token, and how sharp its item use is. */
export interface BotItems {
  /** Walks to a token at most this many tiles away (Chebyshev), if it'll get there before the token fades. */
  reach: number;
  /** Chance per decision that it thinks about its item at all (lower = slower and patchier use). */
  use: number;
  /** Chance a use is a plain guess (wrong moment, nearest spot) instead of the rule's pick. */
  fumble: number;
}
type Me = Game["players"][number];

/**
 * Power-ups: use the item in hand when its moment comes, or walk to a nearby token. Returns
 * undefined when there's nothing item-related to do, so the bot plays its normal game.
 */
export function powerCommand(game: Game, me: Me, style: BotStyle, rand: () => number = Math.random): Command | null | undefined {
  if (!game.opts.powerups) return undefined;
  const it = itemsFor(style);
  // An awake Evil Eye looking this way: step out of its cone, sideways to its gaze.
  if (rand() < it.use) {
    const eye = game.eyes.find((e) => game.tick >= e.wakeAt && cheb(e.pos, me.pos) <= POWER.eyeSight + 1 && game.inCone(e, me.pos));
    if (eye) {
      const side = [pt(-Math.round(Math.sin(eye.face) * 4), Math.round(Math.cos(eye.face) * 4)), pt(Math.round(Math.sin(eye.face) * 4), -Math.round(Math.cos(eye.face) * 4))];
      for (const d of side) {
        const to = pt(me.pos.x + d.x, me.pos.y + d.y);
        if (!game.board.inside(to) || !game.board.passable(to, Mover.Walker) || game.inCone(eye, to)) continue;
        note(game, me.id, { intent: `dodge the Evil Eye to ${off(game, to)}` });
        if (me.action.kind === "walk" && samePt(me.action.to, to)) return me.run ? null : { toggleRun: true };
        return { action: { kind: "walk", to }, toggleRun: !me.run || undefined };
      }
    }
  }
  // Moonbeam running: work the orbs only it can reach.
  if (me.reachUntil > game.tick) {
    const far = longReachTarget(game, me);
    if (far) {
      note(game, me.id, { intent: `long ${far.mode} on wisp ${far.w.id}` });
      if (me.action.kind === "staff" && me.action.wisp === far.w.id && me.mode === far.mode) return null;
      return { action: { kind: "staff", wisp: far.w.id }, toggleMode: me.mode !== far.mode || undefined };
    }
  }
  const held = me.items.filter((x): x is NonNullable<typeof x> => !!x);
  if (held.length) {
    if (rand() >= it.use) return undefined;
    if (game.slots > 1 && game.tick < me.nextUse) return undefined;
    for (let slot = 0; slot < game.slots; slot++) {
      const item = me.items[slot];
      if (!item) continue;
      const use = itemUse(game, me, item, it, rand);
      if (use) {
        note(game, me.id, { intent: `use ${item.kind}` });
        return { use: slot ? { ...use, slot } : use };
      }
    }
    // Inventory full: nothing to do with items until one is used.
    if (held.length >= game.slots) return undefined;
  }
  // Walk to a token if one is close, will still be there, and isn't a kind it already holds.
  const tok = game.tokens
    .map((t) => ({ t, d: cheb(me.pos, t) }))
    // (A grove's own token never fades, and a fist guards it: bots leave those alone for now.)
    .filter(({ t, d }) => d <= it.reach && t.until - game.tick > d + 1 && t.until < 1e8 && (!!game.opts.doubles || !held.some((h) => h.kind === t.kind)))
    .sort((a, b) => a.d - b.d)[0];
  if (!tok) return undefined;
  const to = pt(tok.t.x, tok.t.y);
  note(game, me.id, { intent: `fetch the ${tok.t.kind} token at ${off(game, to)}` });
  if (me.action.kind === "walk" && samePt(me.action.to, to)) return null;
  return { action: { kind: "walk", to } };
}

/**
 * With Moonbeam: an orb of its own that only the longer reach gets to and that a pull from here
 * would bank, or failing that a rival orb close to the brazier that only the longer push reaches.
 */
function longReachTarget(game: Game, me: Me): { w: Wisp; mode: "pull" | "push" } | null {
  const b = game.board;
  const far = (w: Wisp, base: number) => {
    const d = cheb(me.pos, w.pos);
    return d > base && d <= base * POWER.reachTimes && b.canSee(me.pos, w.pos);
  };
  const live = (w: Wisp) => !b.inBankZone(w.pos);
  const own = game.wisps
    .filter((w) => live(w) && w.guild === me.guild && far(w, PULL_REACH))
    .filter((w) => b.inBankZone(simulatePull(b, me.pos, w.pos, 40, game.shrine.gimmicks, PULL_REACH * POWER.reachTimes).end))
    .sort((x, y) => cheb(me.pos, y.pos) - cheb(me.pos, x.pos))[0];
  if (own) return { w: own, mode: "pull" };
  if (me.energy < FOE_ENERGY.cost) return null;
  const dist = bankDistances(b);
  const toBank = (w: Wisp) => dist[w.pos.y * b.width + w.pos.x] ?? UNREACHABLE;
  const threat = game.wisps
    .filter((w) => live(w) && w.guild !== me.guild && !w.golden && toBank(w) <= 8 && far(w, PUSH_REACH))
    .sort((x, y) => toBank(x) - toBank(y))[0];
  return threat ? { w: threat, mode: "push" } : null;
}

/**
 * Wave: try each way and starting spot it could send a wave from, and score where the orbs it
 * would sweep end up: closer to the brazier for its own, further for rivals'. Walls and the like
 * are left out, so it's a guess.
 */
function bestWave(game: Game, me: Me, dist: ArrayLike<number>): { at: { x: number; y: number }; gain: number } | null {
  const b = game.board;
  const toBank = (p: Pt) => (b.inside(p) ? (dist[p.y * b.width + p.x] ?? UNREACHABLE) : UNREACHABLE);
  let best: { at: { x: number; y: number }; gain: number } | null = null;
  for (const d of [pt(1, 0), pt(-1, 0), pt(0, 1), pt(0, -1), pt(1, 1), pt(1, -1), pt(-1, 1), pt(-1, -1)]) {
    const side = pt(-d.y, d.x);
    for (let k = 1; k <= POWER.placeReach; k++) {
      const at = pt(me.pos.x + d.x * k, me.pos.y + d.y * k);
      if (!spotOk("tide", b, me.pos, at)) break;
      let gain = 0;
      for (const w of game.wisps) {
        if (b.inBankZone(w.pos) || w.frozen > game.tick) continue;
        // How far along the wave's way it sits from the start, and how far off to the side.
        const rx = w.pos.x - at.x, ry = w.pos.y - at.y;
        const along = d.x && d.y ? Math.min(rx * d.x, ry * d.y) : rx * d.x + ry * d.y;
        const off = Math.abs(rx * side.x + ry * side.y) / (d.x && d.y ? 2 : 1);
        if (along < 0 || along > POWER.wave || off > POWER.waveHalf + 0.5) continue;
        const moved = POWER.wave - along;
        const end = pt(w.pos.x + d.x * moved, w.pos.y + d.y * moved);
        const before = toBank(w.pos), after = toBank(end);
        if (before >= UNREACHABLE || after >= UNREACHABLE) continue;
        gain += w.guild === me.guild ? before - after : Math.min(after - before, before <= 8 ? 8 : 0);
      }
      if (!best || gain > best.gain) best = { at: { x: at.x, y: at.y }, gain };
    }
  }
  return best;
}

/** The rules for each item: when it's worth using, and where. Null means hold on to it for now. */
function itemUse(game: Game, me: Me, item: HeldItem, it: BotItems, rand: () => number): UseItem | null {
  const b = game.board;
  const c = b.center;
  const live = (w: Wisp) => !b.inBankZone(w.pos);
  const mine = game.wisps.filter((w) => w.guild === me.guild && live(w));
  const rivals = game.wisps.filter((w) => w.guild !== me.guild && live(w));
  const rivalPeople = game.players.filter((q) => q.guild !== me.guild);
  const expiring = item.until - game.tick <= 3;
  const fumble = rand() < it.fumble;
  const dist = bankDistances(b);
  const toBank = (w: Wisp) => dist[w.pos.y * b.width + w.pos.x] ?? UNREACHABLE;
  // A rival wisp on its way in: moving, and close to the brazier.
  const threats = rivals.filter((w) => toBank(w) <= 8).sort((x, y) => toBank(x) - toBank(y));
  const inReach = (p: Pt) => cheb(me.pos, p) <= POWER.placeReach;
  switch (item.kind) {
    case "fetch":
      if (game.opts.bonfire) {
        // Bonfire: have them brought into the fire if it burns within reach; with the item about to go, to its own feet.
        const f = game.bonfireAt;
        if (mine.length >= 1 && !game.bonfireMoving() && spotOk("fetch", b, me.pos, f)) return { at: { x: f.x, y: f.y } };
        return expiring ? { at: { x: me.pos.x, y: me.pos.y } } : null;
      }
      if (game.opts.harvest) {
        // Dark Harvest: to the nearest brazier that pays its guild, if one is within reach; with the item about to go, to its own feet.
        const z = game.braziers.filter((z) => z.worth > 0 && (z.home === -1 || z.home === me.guild) && spotOk("fetch", b, me.pos, z.pos)).sort((p, q) => cheb(me.pos, p.pos) - cheb(me.pos, q.pos))[0];
        if (z && mine.length) return { at: { x: z.pos.x, y: z.pos.y } };
        return expiring ? { at: { x: me.pos.x, y: me.pos.y } } : null;
      }
    // falls through
    case "double":
    case "chain":
      return mine.length >= (item.kind === "fetch" ? 1 : 2) || expiring || fumble ? {} : null;
    case "solar":
      // Charge orbs by touching them: worth it when it has some of its own in play.
      // Or to get out of the ice.
      return mine.length >= 1 || expiring || game.iceBlocks?.iced.has(me.id) ? {} : null;
    case "mud":
      return rivalPeople.length > 0 ? {} : null;
    case "speed":
      // Worth it with a way to go.
      return (me.path.length >= 6 && me.run) || expiring || fumble ? {} : null;
    case "reach": {
      // Worth it when the longer reach would bank an orb of its own, or push away a threat.
      const pretend = { ...me, reachUntil: game.tick + POWER.reach };
      return longReachTarget(game, pretend) || expiring || fumble ? {} : null;
    }
    case "tide": {
      // A wave: the spot and way that most helps, its own orbs swept toward the brazier and rivals' away.
      const best = bestWave(game, me, dist);
      return best && (best.gain >= 4 || ((expiring || fumble) && best.gain > 0)) ? { at: best.at } : null;
    }
    case "dark": {
      // Everyone suffers in the dark: only worth it when ahead.
      const best = Math.max(0, ...game.scores.filter((_, g) => g !== me.guild));
      return (game.scores[me.guild] ?? 0) > best || expiring ? {} : null;
    }
    case "inertia":
      // On itself: its own pulls run all the way in. (A second use ends it, which a bot never needs.)
      if (item.gaveTo !== undefined) return null;
      return mine.length > 0 ? { player: me.id } : null;
    case "freeze": {
      const w = threats.find((w) => inReach(w.pos)) ?? (fumble ? rivals.find((w) => inReach(w.pos)) : undefined);
      return w ? { at: { x: w.pos.x, y: w.pos.y } } : null;
    }
    case "flare": {
      // Light it in the path of a rival wisp heading in (it lights after 5 s, so aim at the rim).
      const w = threats.find((w) => inReach(w.pos));
      if (!w) return null;
      const step = pt(Math.sign(c.x - w.pos.x), Math.sign(c.y - w.pos.y));
      const at = pt(w.pos.x + step.x * 2, w.pos.y + step.y * 2);
      return spotOk("flare", b, me.pos, at) ? { at } : null;
    }
    case "wall": {
      // Block the next tile of a rival wisp in flight toward the brazier.
      for (const w of threats) {
        if (!w.target) continue;
        const at = pt(w.pos.x + Math.sign(w.target.x - w.pos.x), w.pos.y + Math.sign(w.target.y - w.pos.y));
        if (samePt(at, w.pos)) continue;
        if (spotOk("wall", b, me.pos, at) && !game.players.some((q) => samePt(q.pos, at)) && !game.wisps.some((o) => samePt(o.pos, at))) return { at };
      }
      return null;
    }
    case "eye": {
      // Drop it among rivals, well away from itself. (Dark Harvest: never on the cross, where no offspring may stand.)
      const far = rivalPeople.filter((q) => cheb(q.pos, me.pos) >= 9 && !game.onBand(q.pos));
      const q = far[Math.floor(rand() * far.length)];
      if (!q) return null;
      return spotOk("eye", b, me.pos, q.pos) ? { at: { x: q.pos.x, y: q.pos.y } } : null;
    }
    case "jump": {
      // Jump next to its own wisp that's farthest out, when that's a long walk away.
      // (In Bonfire, next to the wisp it has set out to fetch.)
      const fetching = game.opts.bonfire ? botTraces(game).get(me.id)?.fetch : undefined;
      const w = game.opts.bonfire
        ? mine.find((w) => w.id === fetching && cheb(w.pos, me.pos) >= 8)
        : mine.filter((w) => cheb(w.pos, me.pos) >= 8).sort((x, y) => toBank(y) - toBank(x))[0];
      if (!w) return null;
      for (const d of DIRS) {
        const at = pt(w.pos.x + d.x, w.pos.y + d.y);
        if (spotOk("jump", b, me.pos, at) && !game.players.some((q) => samePt(q.pos, at)) && !game.wisps.some((o) => samePt(o.pos, at))) return { at };
      }
      return null;
    }
  }
  return null;
}
