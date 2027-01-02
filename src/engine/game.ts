// The tick engine. Everything that happens in a round happens inside `Game.step()`, once per
// 600 ms tick, in a fixed order, from the actions players have queued. Same seed and same
// actions give the same round on the server and in tests.
//
// Order inside a tick:
//   1. Wisps move one tile toward their targets (set by staffs on earlier ticks), then any
//      wisp on the brazier rim is banked.
//   2. Lamplighters act in join order: walk (1 tile, or 2 when running), or use the staff.
// So a staff touch shows up as wisp movement on the *next* tick, and a lamplighter who walks
// into reach on one tick only touches the wisp on the tick after.

import { type SluiceEnd, type SluiceLayout, newSluice, sluiceLayout, sluiceTile, sluiceWet } from "./sluice.js";
import { FROSTFIRE, Frostfire, type FrostfireView } from "./frostfire.js";
import { ICE_BLOCK, IceBlocks, type IceBlockView, ShadeKids, type KidsView } from "./shadeKids.js";
import { ANGLE, pullsIn } from "./angles.js";
import { Board, DIRS, Mover, Tile, cheb, isCrystal, isSlick, pt, samePt, sign, type Pt } from "./board.js";
import { linePlace, stagOn, trackTile, type Stags } from "./stagPlan.js";
import { LIT_STONES, spawnField, type Shrine } from "./maps.js";
import { HARVEST, MASK, MASK_KINDS, MASK_TIME, archOf, cageReach, cartOnLine, cartTiles, gazeFaces, gazeTurned, inBand, inGrass, inMaskGaze, inSweep, isBehind, ISLE0, FERRY, SHADES, POINT_WISPS, POINT_GOLD, ferryAt, ferryRound, type FerryCall, oppositeIsle, quarterOf as harvestQuarter, maskMay, ROAD, SWEEP, PLAZA, railLoop, railRound, regionLanding, regionsOf, type HarvestOrder, type HarvestRole, type MaskKind } from "./harvest.js";
import { POWER, POWER_KINDS, multicastCount, spotOk, type HeldItem, type PlacedWall, type PowerKind, type PowerSnapshot, type Token, type UseItem } from "./powerups.js";

export const TICK_MS = 600;
export const ROUND_TICKS = 200;
export const COUNTDOWN_TICKS = 5;
/** How far a staff reaches when pulling (Chebyshev tiles, with line of sight). */
export const PULL_REACH = 10;
/** Experimental: teammates pulling one wisp on the same tick pull it toward the point between them. */
export const TEAM_PULL = true;
/** How many tiles a wisp turned by a crystal flies straight on before it stops. */
export const CRYSTAL_FLIGHT = 8;
/** How far a wisp flies on out of a moon pond. */
export const PONDS_FLIGHT = 3;

/** How far a vent flings a wisp. */
export const VENT_FLIGHT = 6;

/** Is a portcullis at (dx, dy) from the centre open on this tick? East-west ones open first. */
export function gateOpen(tick: number, period: number, dx: number, dy: number) {
  const eastWest = Math.abs(dx) >= Math.abs(dy);
  return (Math.floor(tick / period) % 2 === 0) === eastWest;
}

/** Is a town's side door open on this tick? The north door (dy < 0) stands open first, then the south, never both. */
export function sideDoorOpen(tick: number, period: number, dy: number) {
  return (Math.floor(tick / period) % 2 === 0) === dy < 0;
}

/**
 * A town whose main gates and side doors take turns: is this gate open on this tick? A main gate lies
 * on the street that runs in to the middle, so it is close to one of the board's two centre lines; a
 * side door is far from both. The main gates stand open first.
 */
export function gateTurnOpen(tick: number, period: number, dx: number, dy: number) {
  const main = Math.min(Math.abs(dx), Math.abs(dy)) < 12;
  return (Math.floor(tick / period) % 2 === 0) === main;
}

/** Where a sundial's shadows lie, from SUNDIAL_FROM tiles out to the edge of the board. */
export const SUNDIAL_FROM = 7;

/** Which of the sundial's eight positions it's in on this tick. */
export function sundialStep(tick: number, period: number) {
  return Math.floor(tick / period) % 8;
}

/** The tiles of the two opposite shadows at position k (0 points east, then an eighth of a turn clockwise each). */
export function sundialTiles(board: Board, k: number): Pt[] {
  const c = board.center;
  const out: Pt[] = [];
  const seen = new Set<number>();
  for (const a of [(k * Math.PI) / 4, (k * Math.PI) / 4 + Math.PI]) {
    const reach = Math.hypot(board.width, board.height);
    for (let d = SUNDIAL_FROM; d <= reach; d += 0.25) {
      const p = pt(Math.round(c.x + Math.cos(a) * d), Math.round(c.y + Math.sin(a) * d));
      if (!board.inside(p)) break;
      const i = p.y * board.width + p.x;
      if (seen.has(i)) continue;
      seen.add(i);
      if (board.tile(p) !== Tile.Edge) out.push(p);
    }
  }
  return out;
}

/** How long a blowhole's throw takes, in ticks. In the air nobody can use a staff, and no staff can touch a wisp. */
export const BLOW_FLIGHT = 2;

export interface Blowhole {
  /** The middle of its 3x3 mouth, and of where it sets you down. */
  pos: Pt;
  to: Pt;
  phase: number;
}

/** A map's blowholes, in board tiles. */
export function blowholesOf(shrine: Shrine): Blowhole[] {
  const c = shrine.board.center;
  return (shrine.gimmicks.blowholes?.at ?? []).map(([x, y, lx, ly, phase]) => ({ pos: pt(c.x + x, c.y + y), to: pt(c.x + lx, c.y + ly), phase }));
}

/** Ticks until a blowhole next blows, counted from `tick`: 0 on the tick it does. */
export const blowIn = (tick: number, every: number, phase: number) => (((phase - tick) % every) + every) % every;

/** Something thrown by a blowhole: where from, and the tick it left the ground. (Its `pos` is already where it lands.) */
interface Flight {
  from: Pt;
  at: number;
}

/** Does a vent erupt on this tick? */
export function ventErupts(tick: number, period: number) {
  return tick % period === 0;
}

/** Where the mist banks are on this tick (centre and radius in tiles). */
export function mistBanks(tick: number, center: Pt): { x: number; y: number; r: number }[] {
  // Four banks drift round the brazier, one lap every MIST_LAP ticks, so every guild gets the same.
  const a0 = (tick / MIST_LAP) * Math.PI * 2;
  return [0, 1, 2, 3].map((k) => {
    const a = a0 + (k * Math.PI) / 2;
    return { x: center.x + Math.cos(a) * MIST_ORBIT, y: center.y + Math.sin(a) * MIST_ORBIT, r: MIST_RADIUS };
  });
}

/** Which quarter round the brazier an offset falls in, as "sx,sy". */
export const quarterOf = (dx: number, dy: number) => `${sign(dx)},${sign(dy)}`;

/** The quarters with somebody standing on a pressure plate: their shortcut gates are open. */
export function platesHeld(board: Board, players: readonly { pos: Pt }[]): Set<string> {
  const c = board.center;
  const out = new Set<string>();
  for (const p of players) if (board.tile(p.pos) === Tile.Plate) out.add(quarterOf(p.pos.x - c.x, p.pos.y - c.y));
  return out;
}

/** The ways into the ring that slabs shut (Gimmicks.plateShuts): each tile, from the centre, and the two quarters beside it. */
export function plateArches({ ring, half }: { ring: number; half: number }): { dx: number; dy: number; beside: [string, string] }[] {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]].flatMap(([x, y]) =>
    Array.from({ length: 2 * half + 1 }, (_, k) => ({
      dx: x! * ring + y! * (k - half),
      dy: y! * ring + x! * (k - half),
      beside: (x ? [quarterOf(x, -1), quarterOf(x, 1)] : [quarterOf(-1, y!), quarterOf(1, y!)]) as [string, string],
    })),
  );
}

/** Thin ice: steps an ice tile takes before it breaks, and how many ticks broken ice stays water. */
export const THIN_ICE = { steps: 3, refreeze: 20, glide: 3 };
/** Lanterns: how long one burns after a wisp passes beside it. */
export const LANTERN_BURN = 20;

/**
 * Nightfall (Six Hearths). At night a hearth lights `hearth` tiles round it for everyone and a wisp
 * `wisp` tiles; a guild's own lamp posts light their own radius. Few standers come out at dusk; one that
 * sees someone doubles, once, while its quarter of the map has had fewer than `cap` tonight; someone just let
 * go is left alone for `spare` ticks. Standers stand in the dark: `standers`
 * of them, which see an unlit lamplighter within `sight` tiles and step `stride` tiles toward them every
 * `beat` ticks. One that reaches someone takes hold for `grip` ticks and costs their guild a point.
 * `dusk`: the last ticks of daylight, when the warning shows.
 */
/**
 * Thornwood Maze. `cut`: ticks stood beside a thin hedge to cut it; `regrow`: ticks until it grows back;
 * `grove`: ticks after a grove's Solar Jump is taken before the next; the fist sees `fistSight` tiles,
 * charges `fistCharge` ticks, blasts `fistBlast` tiles, sleeps `fistSleep` ticks when a wisp is in the
 * blast and rests `fistRest` after any other; roamers charge `roamCharge` ticks (4 s) and give up on
 * anyone more than `leash` tiles from where they were roaming.
 *
 * The maze shifts a little during a round. `bud`: ticks of warning (about 5 s) before any open gap
 * grows shut. Fire hedges: the `fireHedges` nearest stretches of hedge within `fireReach` tiles of a
 * hearth stand open while the bonfire is there (or on its way there). Growing season: every
 * `thinEvery` ticks, `thinPer` more old hedges on every guild's side thin into ones you can cut, up
 * to `thinMax` times. Hedge gates: `gates` gaps a side, in two groups that take turns, each open for
 * `gateOpen` ticks and then shut for `gateShut`. Nothing shifts within `shiftClear` tiles of a gate
 * yard, a grove or a teleport stone.
 */
export const MAZE = { bud: 8, fireHedges: 2, fireReach: 14, thinEvery: 150, thinPer: 2, thinMax: 12, gates: 4, gateOpen: 25, gateShut: 25, shiftClear: 6, cut: 4, regrow: 50, grove: 50, fistSight: 8, fistCharge: 7, fistBlast: 8, fistSleep: 33, fistRest: 5, roamers: 2, roamCharge: 7, leash: 8, speedEvery: 33, speedLife: 67, speedSets: 2, speedClear: 7 } as const;

/** Thornwood's blocked sight: how far you see on the ground and from high ground. */
export const SIGHT = { low: 9, high: 16, wisp: 5 } as const;

/**
 * What one lamplighter can see in the maze, a 1 per tile. A clear line reaches `SIGHT.low`
 * tiles and stops at walls and standing hedges (`cut` holds the tiles of hedges cut down);
 * from high ground you see over them and farther. `also` are things always shown, each with
 * a margin of tiles around it: your guild's wisps and people, and the lit fire.
 */
export function mazeSight(b: Board, cut: ReadonlySet<number>, me: Pt, also: { x: number; y: number; r: number }[], reach: { low: number; high: number } = SIGHT): Uint8Array {
  const W = b.width, H = b.height, now = new Uint8Array(W * H);
  const high = b.tiles[me.y * W + me.x] === Tile.High;
  const R = high ? reach.high : reach.low;
  const solid = (x: number, y: number) => {
    // A hedge that is down is open whatever the board says: the client's board is the round's first.
    const t = b.tiles[y * W + x];
    return (t === Tile.Wall || t === Tile.Hedge) && !cut.has(y * W + x);
  };
  for (let ty = Math.max(0, me.y - R); ty <= Math.min(H - 1, me.y + R); ty++)
    for (let tx = Math.max(0, me.x - R); tx <= Math.min(W - 1, me.x + R); tx++) {
      const dx = tx - me.x, dy = ty - me.y;
      if (dx * dx + dy * dy > R * R + R) continue;
      let clear = true;
      if (!high) {
        const n = Math.max(Math.abs(dx), Math.abs(dy));
        for (let k = 1; k < n && clear; k++) if (solid(Math.round(me.x + (dx * k) / n), Math.round(me.y + (dy * k) / n))) clear = false;
      }
      if (clear) now[ty * W + tx] = 1;
    }
  for (const a of also) {
    const cx = Math.round(a.x), cy = Math.round(a.y);
    for (let y = Math.max(0, cy - a.r); y <= Math.min(H - 1, cy + a.r); y++)
      for (let x = Math.max(0, cx - a.r); x <= Math.min(W - 1, cx + a.r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= a.r * a.r + a.r) now[y * W + x] = 1;
  }
  return now;
}

/** Is a hedge gate of this group open on this tick, and for how many more ticks does it stay as it is? */
export function gatePhase(tick: number, group: number): { open: boolean; left: number } {
  const period = MAZE.gateOpen + MAZE.gateShut, t = (((tick + group * MAZE.gateOpen) % period) + period) % period;
  return t < MAZE.gateOpen ? { open: true, left: MAZE.gateOpen - t } : { open: false, left: period - t };
}

/** One stretch of hedge that changes in a round. */
export interface MazeHedge {
  /**
   * `thin`: can be cut from the start. `old`: solid until the growing season thins it (they thin in
   * this order, `MAZE.thinPer` on every side at a time). `fire`: stands open while the bonfire is at
   * `hearth` (an index into the shrine's hearths). `gate`: opens and shuts on the beat of its `group`.
   */
  kind: "thin" | "old" | "fire" | "gate";
  tiles: number[];
  /** What it stands on, and so what is left when it is down. */
  under: Tile;
  hearth?: number;
  group?: number;
}

const mazePlans = new WeakMap<Shrine, MazeHedge[]>();

/**
 * Every stretch of hedge that can change during a round on a maze, in the order of the snapshot's
 * `hedges`: the thin ones in board order, then fire hedges, gates and old hedges. Worked out from
 * the shrine alone, so the screen and the rules agree. Each choice is made with all of its turned
 * copies, so every guild's side of the maze shifts alike. On the round's first board fire hedges,
 * gates and old hedges are all plain wall.
 */
export function mazePlan(shrine: Shrine): MazeHedge[] {
  const had = mazePlans.get(shrine);
  if (had) return had;
  const b = shrine.board, W = b.width, H = b.height, c = b.center, gm = shrine.gimmicks;
  const plan: MazeHedge[] = [];
  if (!gm.maze) return plan;
  // The thin hedges: each clump of hedge tiles, in board order.
  const seen = new Set<number>();
  b.tiles.forEach((t, i) => {
    if (t !== Tile.Hedge || seen.has(i)) return;
    const tiles: number[] = [];
    const open = [i];
    seen.add(i);
    let high = false;
    while (open.length) {
      const k = open.pop()!;
      tiles.push(k);
      for (const d of [1, -1, W, -W]) {
        const n = k + d;
        if (n < 0 || n >= b.tiles.length || (Math.abs(d) === 1 && Math.floor(n / W) !== Math.floor(k / W))) continue;
        if (b.tiles[n] === Tile.High) high = true;
        if (b.tiles[n] === Tile.Hedge && !seen.has(n)) {
          seen.add(n);
          open.push(n);
        }
      }
    }
    plan.push({ kind: "thin", tiles: tiles.sort((x, y) => x - y), under: high ? Tile.High : Tile.Floor });
  });
  // Stretches of old hedge that could open: a block the size of a thin hedge, on the maze's own
  // grid, solid wall with a lane of plain floor along both faces.
  const turns = shrine.teams > 2 ? 4 : 2;
  const turn = (x: number, y: number): [number, number] => (turns === 2 ? [2 * c.x - x, 2 * c.y - y] : [c.x - (y - c.y), c.y + (x - c.x)]);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? Tile.Edge : b.tiles[y * W + x]!);
  const keep: Pt[] = [...shrine.starts.flat(), ...(gm.groves ?? []).flatMap(([fx, fy, px, py]) => [pt(c.x + fx!, c.y + fy!), pt(c.x + px!, c.y + py!)]), ...(gm.stones ?? []).flatMap(([ax, ay, bx, by]) => [pt(ax!, ay!), pt(bx!, by!)])];
  const blocks = new Map<string, number[]>();
  for (const [w, h] of [[3, 2], [2, 3]] as const) {
    const like = plan.find((p) => {
      const xs = p.tiles.map((i) => i % W), ys = p.tiles.map((i) => Math.floor(i / W));
      return p.tiles.length === 6 && Math.max(...xs) - Math.min(...xs) + 1 === w && Math.max(...ys) - Math.min(...ys) + 1 === h;
    });
    const px = like ? like.tiles[0]! % W % 5 : w === 3 ? 0 : 3, py = like ? Math.floor(like.tiles[0]! / W) % 5 : w === 3 ? 3 : 0;
    for (let y = py; y + h <= H; y += 5)
      for (let x = px; x + w <= W; x += 5) {
        const tiles: number[] = [];
        let ok = true;
        for (let dy = 0; dy < h && ok; dy++)
          for (let dx = 0; dx < w && ok; dx++) {
            ok = at(x + dx, y + dy) === Tile.Wall;
            tiles.push((y + dy) * W + x + dx);
          }
        // The lane on either face.
        for (let k = 0; k < 3 && ok; k++) ok = w === 3 ? at(x + k, y - 1) === Tile.Floor && at(x + k, y + h) === Tile.Floor : at(x - 1, y + k) === Tile.Floor && at(x + w, y + k) === Tile.Floor;
        if (ok && keep.some((q) => cheb(q, pt(x + 1, y + 1)) <= MAZE.shiftClear)) ok = false;
        if (ok) blocks.set(tiles.join(","), tiles);
      }
  }
  // A block and its turned copies go together, or not at all.
  const orbitOf = (tiles: number[]): number[][] | null => {
    const out = [tiles];
    for (let k = 1; k < turns; k++) {
      const next = out[k - 1]!.map((i) => {
        const [x, y] = turn(i % W, Math.floor(i / W));
        return y * W + x;
      }).sort((p, q) => p - q);
      if (!blocks.has(next.join(","))) return null;
      out.push(next);
    }
    // A block that turns onto itself is listed once.
    return out.filter((t, i) => out.findIndex((o) => o[0] === t[0]) === i);
  };
  const used = new Set<string>();
  const take = (o: number[][]) => o.forEach((t) => used.add(t.join(",")));
  const free = (o: number[][]) => o.every((t) => !used.has(t.join(",")));
  const mid = (tiles: number[]) => pt(tiles[2]! % W, Math.floor(tiles[2]! / W));
  const orbits = [...blocks.values()].map(orbitOf).filter((o): o is number[][] => !!o && o[0]![0] === Math.min(...o.map((t) => t[0]!)));
  // Fire hedges: the nearest stretches to each hearth, and the same ones, turned, for its turned copies.
  const hearths = shrine.hearths;
  const hearthAt = (x: number, y: number) => hearths.findIndex((q) => q.x === x && q.y === y);
  const done = new Set<number>();
  const fire: MazeHedge[] = [];
  hearths.forEach((h0, i) => {
    if (done.has(i)) return;
    const copies = [i];
    let q: [number, number] = [h0.x, h0.y];
    for (let k = 1; k < turns; k++) {
      q = turn(q[0], q[1]);
      copies.push(hearthAt(q[0], q[1]));
    }
    copies.forEach((k) => done.add(k));
    const dist = (o: number[][]) => Math.hypot(mid(o[0]!).x - h0.x, mid(o[0]!).y - h0.y);
    // Any copy of a block may be the one by this hearth: turn the orbit so that one leads.
    const near = orbits
      .flatMap((o) => o.map((_, k) => [...o.slice(k), ...o.slice(0, k)]))
      .filter((o) => o.length === turns && free(o) && dist(o) <= MAZE.fireReach && dist(o) > 3)
      .sort((p, r) => dist(p) - dist(r) || p[0]![0]! - r[0]![0]!);
    let got = 0;
    for (const o of near) {
      if (got >= MAZE.fireHedges) break;
      if (!free(o)) continue;
      take(o);
      got++;
      // The block's k-th turn stands by the hearth's k-th turn.
      o.forEach((tiles, k) => {
        const hi = copies[k]!;
        if (hi >= 0) fire.push({ kind: "fire", tiles, under: Tile.Floor, hearth: hi });
      });
    }
  });
  // The rest in an order that the maze's seed fixes: first the gates, then the growing season's.
  const mix = (n: number) => {
    let v = (n ^ Math.imul(shrine.seed ?? 0, 2654435761)) >>> 0;
    v = Math.imul(v ^ (v >>> 15), 2246822507) >>> 0;
    v = Math.imul(v ^ (v >>> 13), 3266489909) >>> 0;
    return (v ^ (v >>> 16)) >>> 0;
  };
  const rest = orbits.filter(free).sort((p, r) => mix(p[0]![0]!) - mix(r[0]![0]!) || p[0]![0]! - r[0]![0]!);
  // Gates stand well apart from each other, so the beat matters in more than one corner.
  const gateOrbits: number[][][] = [];
  for (const o of rest) {
    if (gateOrbits.length >= MAZE.gates) break;
    if (gateOrbits.some((g) => g.some((t) => o.some((u) => cheb(mid(t), mid(u)) < 10)))) continue;
    gateOrbits.push(o);
    take(o);
  }
  const gates = gateOrbits.flatMap((o, i) => o.map((tiles): MazeHedge => ({ kind: "gate", tiles, under: Tile.Floor, group: i % 2 })));
  const old = rest.filter(free).slice(0, MAZE.thinMax * MAZE.thinPer).flatMap((o) => o.map((tiles): MazeHedge => ({ kind: "old", tiles, under: Tile.Floor })));
  plan.push(...fire, ...gates, ...old);
  mazePlans.set(shrine, plan);
  return plan;
}

/** `mazeSight` for one player of a snapshot. `hedgeTiles` are each hedge's tiles, in the snapshot's hedge order (`mazePlan`). */
export function sightOf(b: Board, snap: GameSnapshot, hedgeTiles: number[][], id: number): Uint8Array | null {
  const me = snap.players.find((p) => p.id === id);
  if (!me) return null;
  const cut = new Set<number>();
  (snap.hedges ?? []).forEach((v, i) => {
    if (v < 0) for (const t of hedgeTiles[i] ?? []) cut.add(t);
  });
  const also: { x: number; y: number; r: number }[] = [];
  for (const p of snap.players) if (p.guild === me.guild) also.push({ x: p.x, y: p.y, r: 1 });
  // A guild's own wisps are lights: each shows the ground round it, hedges or no.
  for (const w of snap.wisps) if (w.guild === me.guild) also.push({ x: w.x, y: w.y, r: SIGHT.wisp });
  if (snap.bonfire) also.push({ x: snap.bonfire.x, y: snap.bonfire.y, r: Math.ceil(snap.bonfire.r) + 1 });
  return mazeSight(b, cut, pt(me.x, me.y), also);
}

/** A fist's blast: a cone `MAZE.fistBlast` tiles long the way it faces, 4 tiles wide at the far end. */
export function inBlast(f: { pos: Pt; face: number }, at: Pt) {
  const dx = at.x - f.pos.x, dy = at.y - f.pos.y;
  const along = dx * Math.cos(f.face) + dy * Math.sin(f.face);
  const off = Math.abs(-dx * Math.sin(f.face) + dy * Math.cos(f.face));
  return along > 0 && along <= MAZE.fistBlast + 0.5 && off <= 0.6 + along * 0.19;
}

export interface Fist {
  id: number;
  pos: Pt;
  /** Where its Solar Jump appears. */
  prize: Pt;
  face: number;
  /** float: closed and watching; charge: open, eye lit, turning after its target; asleep: closed on the ground; rest: closed after a blast. */
  state: "float" | "charge" | "asleep" | "rest";
  until: number;
  target: number | null;
  /** The tick it last fired on. */
  firedAt: number;
  nextPrize: number;
  had: boolean;
}

export const NIGHT = { hearth: 6, wisp: 2.5, standers: 4, cap: 3, spare: 8, sight: 14, stride: 2, beat: 2, grip: 5, dusk: 8, knock: 3, see: 7, seeHigh: 11, shadeSeen: 10 } as const;

/**
 * What one lamplighter can see at night on a nightfall shrine, a 1 per tile (null by day, and for
 * someone not playing). You see `NIGHT.see` tiles round yourself where no wall is in the way (farther
 * from a terrace), and wherever is lit: every hearth, the fire, your guild's lamp posts, people and
 * wisps, and a caravan's lantern. A rival's wisp lights only the ground right round it.
 */
export function nightSightOf(shrine: Shrine, snap: GameSnapshot, id: number): Uint8Array | null {
  const gm = shrine.gimmicks, b = shrine.board;
  // (Tick 0, before the round's first step, reads as the last tick of a night: it is day.)
  if (!gm.nightfall || !snap.night?.night || snap.tick < 1) return null;
  const me = snap.players.find((p) => p.id === id);
  if (!me) return null;
  const also: { x: number; y: number; r: number }[] = [];
  for (const h of shrine.hearths) also.push({ x: h.x, y: h.y, r: NIGHT.hearth });
  if (snap.bonfire) also.push({ x: snap.bonfire.x, y: snap.bonfire.y, r: Math.ceil(snap.bonfire.r) + 1 });
  for (const p of snap.players) if (p.guild === me.guild) also.push({ x: p.x, y: p.y, r: 2 });
  for (const w of snap.wisps) also.push({ x: w.x, y: w.y, r: w.guild === me.guild ? SIGHT.wisp : Math.floor(NIGHT.wisp) });
  if (gm.lampPosts) {
    const W = b.width;
    lanternLayout(b).forEach((l, i) => {
      if (snap.posts?.[i]?.[0] === me.guild) also.push({ x: l.lamp % W, y: Math.floor(l.lamp / W), r: Math.ceil(gm.lampPosts!.r) });
    });
  }
  for (const c of snap.caravans ?? []) also.push({ x: c.x, y: c.y, r: gm.caravan?.light ?? 3 });
  return mazeSight(b, new Set(), pt(Math.round(me.x), Math.round(me.y)), also, { low: NIGHT.see, high: NIGHT.seeHigh });
}

/**
 * Lighthouse Point: may a mask of this island go by the drowned road between these two hunting grounds? Between
 * its own island, the one across, and the lighthouse island (PLAZA), any way round.
 */
export function roadGoes(shrine: Shrine, quarter: number, from: number, to: number): boolean {
  const isles = shrine.gimmicks.harvest?.isles;
  if (!isles || quarter < ISLE0 || from === to) return false;
  const ends = [quarter, oppositeIsle(isles, quarter), PLAZA];
  return ends.includes(from) && ends.includes(to);
}

const ROAD_ENDS = new WeakMap<Board, Map<string, Pt | null>>();
/**
 * Lighthouse Point: the drowned road's end on hunting ground `on`, for the way to `toward`. On a dark island it's
 * the one end, on the shore farthest from the lighthouse (the Ferry's dock is on the near shore: see dockOf, and the
 * two are kept well apart); on the lighthouse island, the end on its shore facing that island. Every end has dry ground
 * all round it, so its whole ring of stones shows (Ladi, 23 Dec: at the very tip of a shore most of it lay in the sea).
 */
export function roadEnd(shrine: Shrine, on: number, toward: number): Pt | null {
  const plan = shrine.gimmicks.harvest, isles = plan?.isles, b = shrine.board;
  if (!plan || !isles) return null;
  let ends = ROAD_ENDS.get(b);
  if (!ends) ROAD_ENDS.set(b, (ends = new Map()));
  const key = on === PLAZA ? `${on}>${toward}` : `${on}`;
  if (ends.has(key)) return ends.get(key)!;
  const c = b.center;
  let best: Pt | null;
  if (on === PLAZA) {
    const isle = isles.dark[toward - ISLE0];
    if (!isle) return null;
    const r = Math.hypot(isle[0], isle[1]);
    best = shoreSpot(shrine, on, pt(Math.round(c.x + (isle[0] / r) * (isles.light - 2)), Math.round(c.y + (isle[1] / r) * (isles.light - 2))), false, true);
  } else best = shoreSpot(shrine, on, c, true, true);
  ends.set(key, best);
  return best;
}

/** Lighthouse Point: the Ferry's dock on dark island `isle` (counted from 0), on its shore nearest the lighthouse. */
export function dockOf(shrine: Shrine, isle: number): Pt | null {
  const b = shrine.board;
  if (!shrine.gimmicks.harvest?.isles) return null;
  let ends = ROAD_ENDS.get(b);
  if (!ends) ROAD_ENDS.set(b, (ends = new Map()));
  const key = `dock${isle}`;
  if (!ends.has(key)) ends.set(key, shoreSpot(shrine, ISLE0 + isle, b.center, false));
  return ends.get(key)!;
}

/**
 * The way an island's pier runs: straight out from the shore at its dock, away from the land round it (a unit step).
 * A dock is the island's nearest ground to the lighthouse, but the shore there seldom faces it squarely, and a pier
 * laid toward the lighthouse left some shores at a slant (Ladi, 22 Dec). It never turns more than a quarter away.
 */
export function dockWay(shrine: Shrine, isle: number): Pt | null {
  const dock = dockOf(shrine, isle), b = shrine.board, c = b.center;
  if (!dock) return null;
  const tx = c.x - dock.x, ty = c.y - dock.y, tl = Math.hypot(tx, ty) || 1;
  let lx = 0, ly = 0;
  for (let y = -5; y <= 5; y++)
    for (let x = -5; x <= 5; x++) {
      const q = pt(dock.x + x, dock.y + y);
      if (x * x + y * y <= 25 && b.inside(q) && b.tile(q) !== Tile.Water) (lx -= x), (ly -= y);
    }
  const l = Math.hypot(lx, ly);
  if (l < 1e-6 || (lx * tx + ly * ty) / (l * tl) < 0.5) return { x: tx / tl, y: ty / tl };
  return { x: lx / l, y: ly / l };
}

/** The ground-level tile of hunting ground `on` nearest to `aim`, or (`far`) farthest from it. `dry`: only one with open ground all round it. */
function shoreSpot(shrine: Shrine, on: number, aim: Pt, far: boolean, dry = false): Pt | null {
  const plan = shrine.gimmicks.harvest!, b = shrine.board, c = b.center;
  const open = (q: Pt) => b.passable(q, Mover.Walker) && b.level(q) === 0 && b.tile(q) !== Tile.Stair;
  let best: Pt | null = null, bestD = Infinity;
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      const q = pt(x, y);
      if (!open(q)) continue;
      if (harvestQuarter(plan, x - c.x, y - c.y) !== on) continue;
      const d = Math.hypot(x - aim.x, y - aim.y) * (far ? -1 : 1);
      if (d >= bestD) continue;
      if (dry && ![-1, 0, 1].every((ey) => [-1, 0, 1].every((ex) => open(pt(x + ex, y + ey))))) continue;
      (bestD = d), (best = q);
    }
  return best;
}

/**
 * Dark Harvest: what one lamplighter sees. The light bands are always in view, whole. Out in the dark
 * a lamplighter sees HARVEST.see tiles round themselves (thickets block it), a short way round their
 * guild-mates, and HARVEST.seeWisp round their guild's wisps. Null when the round isn't a harvest.
 */
export function harvestSightOf(shrine: Shrine, snap: GameSnapshot, id: number): Uint8Array | null {
  const plan = shrine.gimmicks.harvest, b = shrine.board;
  if (!plan || !snap.harvest) return null;
  const me = snap.players.find((p) => p.id === id);
  if (!me) return null;
  const W = b.width, c = b.center, at = pt(Math.round(me.x), Math.round(me.y));
  if (me.hv?.role === "mask") {
    // A mask sees farther in the dark, but the light is a blinding wall: nothing on a band or past it.
    const seen = mazeSight(b, new Set(), at, [], { low: HARVEST.maskSee, high: HARVEST.maskSee });
    for (let y = 0; y < b.height; y++) for (let x = 0; x < W; x++) if (!maskMay(plan, x - c.x, y - c.y, me.hv.quarter ?? -1, snap.tick)) seen[y * W + x] = 0;
    return seen;
  }
  const also: { x: number; y: number; r: number }[] = [];
  for (const p of snap.players) if (p.guild === me.guild && p.id !== id && (!p.hv || p.hv.role === "gatherer" || p.hv.role === "mask")) also.push({ x: p.x, y: p.y, r: 3 });
  for (const w of snap.wisps) if (w.guild === me.guild) also.push({ x: w.x, y: w.y, r: HARVEST.seeWisp });
  // Choosing where to land: a look at the ground round where they point.
  if (me.hv?.role === "choosing" && me.hv.hover) also.push({ x: me.hv.hover[0], y: me.hv.hover[1], r: HARVEST.hoverSee });
  const seen = mazeSight(b, new Set(), at, also, { low: HARVEST.see, high: HARVEST.see });
  for (let y = 0; y < b.height; y++) for (let x = 0; x < W; x++) if (inBand(plan, x - c.x, y - c.y, snap.tick)) seen[y * W + x] = 1;
  return seen;
}

/** Is it night on this tick, and how many ticks until that changes? The round opens in daylight. */
export function nightAt(tick: number, nf: { day: number; night: number }): { night: boolean; left: number } {
  const span = nf.day + nf.night;
  const t = (((tick - 1) % span) + span) % span;
  return t >= nf.day ? { night: true, left: span - t } : { night: false, left: nf.day - t };
}

/**
 * Ember gusts: each hearth's lane, as the way a walker takes from it to the middle, from `from` steps
 * out for `len` steps, with the open ground beside each step. `spine` is the middle of the lane in
 * order; `at` maps every lane tile to its step along the spine.
 */
export function gustLanes(board: Board, hearths: Pt[], g: { from: number; len: number }): { spine: Pt[]; at: Map<number, number> }[] {
  const W = board.width;
  return hearths.map((h) => {
    const path = board.walkPath(h, board.center, true);
    const spine = path.slice(g.from, g.from + g.len);
    const at = new Map<number, number>();
    spine.forEach((p, k) => at.set(p.y * W + p.x, k));
    spine.forEach((p, k) => {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const q = pt(p.x + dx, p.y + dy), i = q.y * W + q.x;
        if (!at.has(i) && board.tile(q) === Tile.Floor) at.set(i, k);
      }
    });
    return { spine, at };
  });
}

/** Which hearth's lane gusts next, and in how many ticks (0: on this tick). */
export function gustAt(tick: number, every: number, hearths: number): { i: number; in: number } {
  const left = (every - (tick % every)) % every;
  return { i: Math.floor((tick + left) / every) % hearths, in: left };
}

/** Lantern-lit bridges: each lantern's tile and the bridge tiles it holds up. */
export function lanternLayout(board: Board): { lamp: number; tiles: number[] }[] {
  const W = board.width;
  const out: { lamp: number; tiles: number[] }[] = [];
  board.tiles.forEach((t, i) => t === Tile.Lamp && out.push({ lamp: i, tiles: [] }));
  board.tiles.forEach((t, i) => {
    if (t !== Tile.Glow || !out.length) return;
    let best = out[0]!, bd = Infinity;
    for (const l of out) {
      const d = Math.hypot((l.lamp % W) - (i % W), Math.floor(l.lamp / W) - Math.floor(i / W));
      if (d < bd) [bd, best] = [d, l];
    }
    best.tiles.push(i);
  });
  return out;
}

/** Ember Road's moving bridges: drawbridge spans, each with the pressure plate nearest it, and turntable spokes. */
export interface BridgeLayout {
  spans: { tiles: number[]; plates: number[] }[];
  spokes: { i: number; k: number }[];
}

/** Find the drawbridge spans and turntable spokes on a shrine's board (as drawn, everything down). */
export function bridgeLayout(board: Board): BridgeLayout {
  const W = board.width;
  const c = board.center;
  const plates: number[] = [];
  const seen = new Set<number>();
  const spans: BridgeLayout["spans"] = [];
  const spokes: BridgeLayout["spokes"] = [];
  board.tiles.forEach((t, i) => t === Tile.Plate && plates.push(i));
  board.tiles.forEach((t, i) => {
    const x = i % W, y = Math.floor(i / W);
    if (t === Tile.Spoke) {
      const k = Math.round(Math.atan2(y - c.y, x - c.x) / (Math.PI / 4));
      spokes.push({ i, k: ((k % 8) + 8) % 8 });
    }
    if (t !== Tile.Bridge || seen.has(i)) return;
    const tiles = [i];
    seen.add(i);
    for (let n = 0; n < tiles.length; n++) {
      const q = tiles[n]!;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = (q % W) + dx, ny = Math.floor(q / W) + dy;
          const j = ny * W + nx;
          if (nx < 0 || ny < 0 || nx >= W || ny >= board.height || seen.has(j) || board.tiles[j] !== Tile.Bridge) continue;
          seen.add(j);
          tiles.push(j);
        }
    }
    const mx = tiles.reduce((s, q) => s + (q % W), 0) / tiles.length;
    const my = tiles.reduce((s, q) => s + Math.floor(q / W), 0) / tiles.length;
    let plate = -1, best = Infinity;
    for (const p of plates) {
      const d = Math.hypot((p % W) - mx, Math.floor(p / W) - my);
      if (d < best) [best, plate] = [d, p];
    }
    // A drawn plate scales up to a little block of tiles: any of them works it.
    const block = plate < 0 ? [] : plates.filter((p) => Math.abs((p % W) - (plate % W)) <= 2 && Math.abs(Math.floor(p / W) - Math.floor(plate / W)) <= 2);
    spans.push({ tiles, plates: block });
  });
  return { spans, spokes };
}

/**
 * For every sandbar tile, the nearest ground that stays dry. Ties go to the one nearer the brazier, then to
 * the one further clockwise, so the answer is the same for both guilds on a board turned half round.
 */
export function floatSpots(board: Board): Map<number, Pt> {
  const W = board.width, c = board.center, out = new Map<number, Pt>();
  const dry: Pt[] = [];
  board.tiles.forEach((t, i) => t === Tile.Floor && dry.push(pt(i % W, Math.floor(i / W))));
  board.tiles.forEach((t, i) => {
    if (t !== Tile.Sandbar) return;
    const x = i % W, y = Math.floor(i / W);
    const rank = (p: Pt) => [Math.hypot(p.x - x, p.y - y), Math.hypot(p.x - c.x, p.y - c.y), -((x - c.x) * (p.y - c.y) - (y - c.y) * (p.x - c.x))];
    let best: Pt | null = null, bestRank: number[] = [];
    for (const p of dry) {
      const r = rank(p), k = r.findIndex((v, n) => Math.abs(v - (bestRank[n] ?? Infinity)) > 1e-9);
      if (!best || (k >= 0 && r[k]! < bestRank[k]!)) (best = p), (bestRank = r);
    }
    if (best) out.set(i, best);
  });
  return out;
}

/** How many eighths of a turn the Great Wheel has made by this tick. Its four spokes lie on the even points, then the odd. */
export function turntableStep(tick: number, period: number) {
  return Math.floor(tick / period) % 8;
}

/** Where each steam vent stands on a board: the drawn ones, and the same turned round for the other guilds. */
export function steamVents(center: Pt, steam: { at: readonly [number, number][]; at4?: readonly [number, number][] }, teams: number): Pt[] {
  const out: Pt[] = [];
  const four = teams > 2;
  for (const [dx, dy] of four ? (steam.at4 ?? steam.at) : steam.at) {
    if (four) {
      // The four-guild board is the same from all four sides: one guild's vents, turned round.
      if (!steam.at4 && (dx > -1 || dy > 0)) continue;
      let x = dx, y = dy;
      for (let k = 0; k < 4; k++) (out.push(pt(center.x + x, center.y + y)), ([x, y] = [-y, x]));
    } else out.push(pt(center.x + dx, center.y + dy), pt(center.x - dx, center.y - dy));
  }
  return out;
}

/** Is vent number `i` puffing on this tick? They take turns, so the steam moves round the map. */
export function steamOn(tick: number, period: number, on: number, i: number) {
  return (tick + i * 7) % period < on;
}

/** The moving-bridge tiles that are down on this tick: spans whose plate nobody holds, and the spokes the turntable points out. */
export function bridgesDown(layout: BridgeLayout, width: number, tick: number, period: number | undefined, players: readonly { pos: Pt }[]): Set<number> {
  const held = new Set(players.map((p) => p.pos.y * width + p.pos.x));
  const down = new Set<number>();
  for (const s of layout.spans) if (!s.plates.some((p) => held.has(p))) s.tiles.forEach((i) => down.add(i));
  if (period) {
    const k = turntableStep(tick, period);
    for (const s of layout.spokes) if (s.k % 2 === k % 2) down.add(s.i);
  }
  return down;
}

/** Is the tide coming in on this tick (it turns every `period` ticks, starting in)? */
export function tideIn(tick: number, period: number) {
  return Math.floor(tick / period) % 2 === 0;
}
/** Are the sandbars under water after this tick? They start dry. */
export function sandbarsFlooded(tick: number, s: { low: number; high: number }) {
  return tick % (s.low + s.high) >= s.low;
}
/** How many ticks from now the sandbars next flood or dry out. */
export function tideTurnsIn(tick: number, s: { low: number; high: number }) {
  const at = tick % (s.low + s.high);
  return (at < s.low ? s.low : s.low + s.high) - at;
}
/** Mist banks: how far out they drift, how big they are, and how many ticks a lap takes. */
export const MIST_ORBIT = 9;
export const MIST_RADIUS = 2.2;
export const MIST_LAP = 150;
/** Moss: taps it takes to break a tuft, how often it grows (ticks), and how much there can be. */
export const MOSS_HP = 2;
export const MOSS_GROW = 6;
export const MOSS_MAX = 64;
/**
 * The tide puller against the clocked tide: drawn the way the tide runs, a wisp comes two tiles
 * a tick; drawn against it, it only moves one tick in this many.
 */
export const TIDE_AGAINST = 3;
/** Pushing reaches less far than pulling. */
export const PUSH_REACH = 8;
/** A light sent home by a push (pushHome) goes on this many ticks once nobody holds it, as far as a plain push carries it, then stops (Ladi, 11 Dec: "pushes should stop moving after 2 ticks if you aren't holding onto the orb"). */
export const PUSH_FREE = 2;
export const WISPS_PER_GUILD = 3;
/** On a shrine with gate wisps, how far from a guild's start still counts as its gate. */
export const GATE_REACH = 7;
/** Ticks a wisp sits on the rim before it's banked. */
export const BANK_TICKS = 2;

/** 0 = Dawn, 1 = Dusk, 2 = Tide, 3 = Grove. Two-team rounds use only Dawn and Dusk. */
export type Guild = 0 | 1 | 2 | 3;
export const MAX_TEAMS = 4;
export type StaffMode = "pull" | "push";

export type Action =
  | { kind: "idle" }
  | { kind: "walk"; to: Pt }
  | { kind: "staff"; wisp: number };

/** What a client sends: an action, plus optional toggles applied at the start of its tick. */
export interface Command {
  action?: Action;
  toggleRun?: boolean;
  toggleMode?: boolean;
  /** Power-ups: use the item in the inventory (with a spot, for the ones that need one). */
  use?: UseItem;
  /** Dark Harvest: take a mask, land, gaze, eat, unmask, burn a wisp or strike. */
  hv?: HarvestOrder;
}

export interface GameOptions {
  /** Power-ups on the field (the multiplayer demo). Off unless the room turns them on. */
  powerups?: boolean;
  /** Ticks after a token is taken or fades before the next appears (default POWER.tokenGap). */
  tokenGap?: number;
  /** Timed match: the round's length in ticks (default ROUND_TICKS). */
  roundTicks?: number;
  /** Score match: the first guild to this many points wins. The round still ends at roundTicks as a cap. */
  target?: number;
  /** Bonfire: the brazier doesn't score; a ring of fire that moves around the shrine scores the wisps held in it. */
  bonfire?: boolean;
  /** Last light: each guild's flame burns down and banking feeds it; a guild whose flame goes out is out. */
  lastLight?: boolean;
  /** Dark Harvest (a harvest shrine only): wisps are banked at any brazier and in the Harvest Cart, and the dark hides what you can't see. */
  harvest?: boolean;
  /** Golden wisp: every 30 s one wisp turns golden and is worth 5. */
  golden?: boolean;
  /** Dark Harvest: each mask comes off by itself after its own time (MASK_TIME). On unless set false. */
  maskTimer?: boolean;
  /** Bramble Mere: how many seconds the ice holds whoever the children catch in the dark. */
  iceSeconds?: number;
  /** Inventory slots per lamplighter (default: 2 on the maps built for Bonfire, 1 elsewhere). */
  slots?: number;
  /** How often each random power-up turns up, as ratios of each other (the item screen; 0 or missing is off). Default: all alike. */
  weights?: Partial<Record<PowerKind, number>>;
  /** Tokens appear in multiples: the odds of 1, 2, 3 and 4 as ratios (default MULTICAST), or false for one at a time. */
  multicast?: false | readonly number[];
  /** With two slots, a lamplighter may hold two of the same power-up (off by default). */
  doubles?: boolean;
}

/** Bonfire: the ring's reach (tiles from its centre), how often it moves, and how often it scores. */
/**
 * Bonfire: the ring's radius (tiles); how long it burns in one spot (ticks, 17 s), then how long it
 * takes to glide to the next (5 ticks, 3 s, no scoring on the way); a scoring pulse every `every`
 * ticks (3 s) while it burns; a golden wisp counts `golden`; and the next spot shows for its last `warn` ticks.
 */
/** `idle`: a wisp someone has moved goes back to a spawn after this many ticks (30 s) with no staff on it, unless it sits in the burning ring. */
export const BONFIRE = { radius: 2.5, hold: 28, travel: 5, every: 5, golden: 3, warn: 8, idle: 50 } as const;
/** Last light: a full flame (60 s), and what a banked wisp gives back (15 s). */
export const LAST_LIGHT = { full: 100, bank: 25 } as const;
/** Golden wisp: how often one appears (30 s) and what it's worth when banked. */
/** Golden wisp: worth `value`, or `solar` if it was also solar charged; any guild can pull it, and a touch makes it theirs. */
/**
 * Rival orbs cost energy: each tick your staff is on another guild's orb uses `cost`, and each
 * tick it isn't refills `refill`, up to `full`. So 8 ticks on rival orbs empties it, and it takes
 * 10 ticks to fill again. Below `cost` you can't touch a rival orb. Claiming a rival's golden
 * wisp costs `claim` (5 ticks' worth) at once, and you need that much to try. After a tick that
 * cost energy, nothing refills for `rest` ticks, so it never refills while you're draining it.
 * A rival who gets a staff on a wisp its guild isn't holding keeps it for `first` ticks before that guild can take it back (Ladi, 22 Dec).
 */
export const FOE_ENERGY = { full: 80, cost: 10, refill: 8, claim: 50, rest: 2, first: 2 } as const;

/**
 * Golden wisp. The first guild to touch a fresh one has it. From then on rivals can't pull it or bank
 * it: they can only push it away. If its guild keeps no staff on it for `loose` ticks (about 5 s) it
 * goes free again, and the next touch has it. A Freeze outlasts that, so one that catches a claimed golden wisp frees it.
 */
export const GOLDEN = { every: 50, value: 5, solar: 6, loose: 8 } as const;

/** Control of a contested wisp: who touched it last, and how many quiet ticks since. */
export enum Grip {
  Free = 0,
  Held = 1,
  Easing = 2,
  Loose = 3,
}

/** A wave from the Tide token: its front's middle tile, the way it rolls, and the orbs it carries. */
export interface Wave {
  id: number;
  guild: Guild;
  at: Pt;
  dir: Pt;
  left: number;
  carry: number[];
}

/** A Fetcher lantern bug: it flies at walk speed to its orb, over anything in the way, then carries it straight to the brazier. */
export interface Bug {
  id: number;
  guild: Guild;
  pos: Pt;
  prev: Pt;
  wisp: number;
  carrying: boolean;
  /** Where its orb was last tick (a big jump means it was eaten, scored or burnt: pick another). */
  seen: Pt;
  /** It fades at this tick. */
  until: number;
  /** Bonfire and Dark Harvest: the tile its player chose; it sets its orb down there. */
  to?: Pt;
}

export interface Wisp {
  /** The tick it last went through a teleport stone. */
  ported?: number;
  /** Halfway up a ledge to this tile: it spent last tick on the climb and steps up on this one. */
  climb?: Pt | null;
  /** Thrown by a blowhole. */
  flight?: Flight | null;
  id: number;
  guild: Guild;
  pos: Pt;
  prev: Pt;
  target: Pt | null;
  /** Ticks spent on the brazier rim. */
  rimTicks: number;
  holder: number | null;
  /** A rival who took hold of it while its guild had no staff on it, and the tick they did: they keep it for FOE_ENERGY.first ticks. */
  foeBy?: number;
  foeAt?: number;
  grip: Grip;
  touched: boolean;
  /** Bonfire: someone has moved it since it last spawned, and the ticks since a staff was last on it. */
  stirred?: boolean;
  idle?: number;
  /** Skating across ice: the way it keeps sliding each tick. No staff can grip it meanwhile. */
  skate: Pt | null;
  /** Ticks left of a crystal's straight flight (it flies on whatever the ground until it runs out). */
  glide: number;
  /** Teammates pulling it together this tick (the midpoint of all of them is what it heads for). */
  pullers: number[];
  /** Lantern stags: the last tick a staff was on it. A stag leaves it be for a few ticks after. */
  staffAt?: number;
  /** Tiles left of a sun glyph's relay toward the brazier (0 when it isn't being relayed). */
  relay: number;
  /** Power-ups: frozen until this tick (0 when not frozen). */
  frozen: number;
  /** Static chain: the wisp this one follows, one tile behind (null when not linked). */
  lead: number | null;
  /** Static chain: a chain-mate scored, so this one drifts to the brazier on its own. */
  drift: boolean;
  /** Solar charged until this tick (0 when not). */
  solar: number;
  /** Inertia: the lamplighter whose pull or push it is coasting on (null when none). */
  coastBy: number | null;
  /** Golden wisp: worth GOLDEN.value when banked. Anyone can pull it, and a touch claims it. */
  golden?: boolean;
  /** A claimed golden wisp's own guild, which it goes back to once it's banked. */
  home?: Guild;
  /** Golden: its guild has claimed it, so rivals can only push it. */
  goldHeld?: boolean;
  /** Golden and free, with rival guilds reaching for it on the same tick: the lamplighter who gets it. */
  goldFirst?: number;
  /** Golden: the last tick its own guild had a staff on it. */
  goldTouch?: number;
}

export interface Lamplighter {
  /** Dark Harvest: which role they are playing (set only in a harvest round). */
  hv?: HarvestRole;
  /** Thrown by a blowhole. */
  flight?: Flight | null;
  id: number;
  /** Energy for touching rival orbs (see FOE_ENERGY), and whether the staff was on one this tick. */
  energy: number;
  foeTouch: boolean;
  /** The last tick the staff was refused a rival orb for want of energy. */
  tiredAt: number;
  /** The last tick that cost energy (refilling waits FOE_ENERGY.rest ticks after it). */
  spentAt: number;
  /** Join order inside the round: lower goes first and wins standing-wisp ties. */
  order: number;
  guild: Guild;
  name: string;
  pos: Pt;
  prev: Pt;
  run: boolean;
  mode: StaffMode;
  action: Action;
  path: Pt[];
  pathGoal: Pt | null;
  /** The way this lamplighter last stepped: one of the eight directions, or (0,0) before the first step. */
  facing: Pt;
  /** Moved on this tick. */
  moved: boolean;
  /** Slid on ice this tick instead of acting. */
  slid: boolean;
  /** The wisp this lamplighter is holding with the staff, for drawing the beam. */
  beam: number | null;
  /** Lost a tie for the current wisp: the staff does nothing until a fresh click. */
  slipped: boolean;
  /** The slip is the water's (laws of water), checked again each tick. */
  wetSlip?: boolean;
  /** Power-ups: the items in this lamplighter's inventory, in slot order (at most Game.slots). */
  items: (HeldItem | null)[];
  /** Power-ups: with two slots, no item can be used before this tick (a short gap after each use). */
  nextUse: number;
  /** Power-ups: Double pull lasts until this tick; the second wisp the staff holds. */
  doubleUntil: number;
  second: number | null;
  /** The second wisp's beam this tick, for drawing (Double pull, or the trial's twin hold, Game.twin). */
  beam2: number | null;
  /** Power-ups: muddied by a rival, so can't run, until this tick. */
  mudUntil: number;
  /** Power-ups: Moonbeam, pulls and pushes reach twice as far, until this tick. */
  reachUntil: number;
  /** Tailwind: runs half as fast again until this tick. */
  speedUntil: number;
  /** Static chain, Inertia and Solar run until these ticks; Solar has this many charges left. */
  chainUntil: number;
  inertiaUntil: number;
  solarUntil: number;
  solarLeft: number;
  /** Darkness: warmth, 0 to 100. */
  warmth: number;
  /** Nightfall: a stander has hold of this lamplighter until this tick. */
  /** The tick they last went through a teleport stone or made a Solar Jump, and where from. */
  ported: number;
  portFrom: Pt;
  heldUntil: number;
  /** Evil Eye: an offspring leaves this lamplighter alone until this tick. */
  spareUntil: number;
  /** The last tick an offspring's gaze or the nightshades hurt this lamplighter (for the flinch), and which. */
  hurtAt: number;
  hurtBy: "eye" | "shade" | "gust" | null;
}

/** An offspring from an Evil Eye. */
interface Offspring {
  id: number;
  guild: Guild;
  pos: Pt;
  prev: Pt;
  wakeAt: number;
  until: number;
  /** The lamplighter it has its eye on, and the tick it may go for them (the 3 s warning). */
  warn: number | null;
  warnUntil: number;
  nextJump: number;
  /** The way it faces, in radians (where its eye's cone points). */
  face: number;
  /** Thornwood's roamers: where it was last roaming, and the way it is walking now. It never jumps and never hunts wisps, but its gaze eats any it catches. */
  roam?: { anchor: Pt; path: Pt[] };
}

export interface BankEvent {
  tick: number;
  wisp: number;
  guild: Guild;
}

export interface GameSnapshot {
  tick: number;
  /** Moss tufts as flat [tile index, taps left] pairs, on shrines that have moss. */
  moss?: number[];
  /** Lantern stags: each one's place on the track, and the wisps in its line by id, front first. */
  stags?: { i: number; line: number[] }[];
  /** The lit circle: how many of its stones are lit, and the ticks left of the rush (0: no rush on). */
  circle?: { lit: number; rush: number };
  /** Fire and ice stones (see frostfire.ts). */
  frostfire?: FrostfireView;
  /** The nightshade children at play on that map (see shadeKids.ts). */
  kids?: KidsView;
  /** Bramble Mere in the dark: who is in the ice, and who is about to be (only when there is something to tell). */
  blocks?: IceBlockView;
  /** Thin ice as flat [tile index, steps taken] pairs; -1 steps means broken to water for now. */
  ice?: number[];
  /** Sluice gates, clockwise from the north: [the channel the water is sent down, the tick it was, ticks until the wheel turns again]. */
  sluice?: [number, number, number][];
  /** Ticks each lantern has left to burn, in lanternLayout order. */
  lamps?: number[];
  /** Nightfall: is it night, and how many ticks until that changes. */
  night?: { night: boolean; left: number };
  /** Nightfall: each lamp post in lanternLayout order as [owner, guild taking it, ticks held]; -1 is nobody. */
  posts?: [number, number, number][];
  /** The caravans: where each is and was, whether it stands at a stop (and so can be boarded or left), and who rides. */
  /** `rest`: done for the day, and the ticks until it sets off again at dawn. */
  caravans?: { x: number; y: number; px: number; py: number; standing: boolean; riders: number[]; rest?: number }[];
  /** Nightfall: the standers out tonight. */
  standers?: { id: number; x: number; y: number; px: number; py: number }[];
  /** Ember gusts: the next lane to blow, in how many ticks, and the lane that blew on this tick (-1: none). */
  gust?: { i: number; in: number; fired: number };
  /**
   * Thornwood Maze: each hedge of `mazePlan`, in its order: ticks of cutting so far (0 for one that
   * just stands), or minus the ticks until it grows shut (-1 while something stands in the gap; at
   * `MAZE.bud` or nearer it is budding; a fire hedge held open by the bonfire reads -999). Old hedges
   * the growing season hasn't reached yet are left off the end: `hedgesThin` is how many old hedges
   * have thinned. A gate that is shut opens in `gatePhase(tick, group).left` ticks.
   */
  hedges?: number[];
  hedgesThin?: number;
  /** Thornwood Maze: the fists over the groves. `left`: ticks until it fires, wakes or may open again. */
  fists?: { id: number; x: number; y: number; face: number; state: Fist["state"]; left: number; fired: boolean }[];
  /** One score per team in the round. */
  scores: number[];
  wisps: { id: number; guild: Guild; x: number; y: number; px: number; py: number; rim: number; holder: number | null; gold?: boolean; /** Golden and claimed by its guild: the ticks left before it goes free if they stay off it (GOLDEN.loose while they hold it). */ kept?: number; /** Halfway up a ledge to this tile. */ up?: [number, number]; /** Thrown by a blowhole: ticks in the air so far, and how many the throw takes. */ fly?: [number, number]; rooted?: number; away?: boolean; /** How far gone a wisp outside the light is: 0 just out of it, 1 about to go out. */ dim?: number; /** Height under the falling law, 0 (down) to 1 (full). */ h?: number }[];
  /** Bonfire: the ring's centre, reach and ticks until it moves; who scored on this tick, if anyone. */
  /**
   * Bonfire: where it burns (or, while moving, where it's going), its radius, and its state.
   * active: burning at (x, y); it starts moving in `moveIn` ticks, to `next`, and pulses (scores) in `pulseIn`.
   * moving: gliding from `from` to (x, y), `travel` ticks into `travelOf`; nothing scores.
   * `held`: each guild's count inside the ring now (golden counts 3); `scored`: who scored on this tick and how much.
   */
  bonfire?: {
    x: number; y: number; r: number;
    state: "active" | "moving";
    moveIn: number; pulseIn: number;
    next: { x: number; y: number } | null;
    from: { x: number; y: number } | null; travel: number; travelOf: number;
    held: number[];
    scored: Guild | null; points: number;
  };
  /** Last light: each guild's flame in ticks (0 = out). */
  flames?: number[];
  /**
   * Dark Harvest: the cart (where it is and was, as tiles and as places on its rails (`i`, `pi`: railTrack), its tiles a tick,
   * whether it is on a light band) and what was banked this tick, where, for how much.
   */
  harvest?: {
    cart: { x: number; y: number; px: number; py: number; i: number; pi: number; speed: number; shut: boolean } | null;
    /** (`tally`: Lighthouse Point, a wisp put on a dark island's tally: how much it added for its guild, or took off a rival's.) */
    banked: { x: number; y: number; guild: Guild; points: number; tally?: number }[];
    /** Lighthouse Point: the Ferry (where it is, in tiles; the island it waits at or -1; the island it calls at next; ticks until it goes or arrives) and each dark island's [holder or -1, tally, value]. */
    ferry?: { x: number; y: number; at: number; next: number; left: number; paid: { isle: number; guild: number; points: number }[]; /** The wisps aboard, by id: they are drawn on it. */ cargo: number[] } | null;
    isles?: [number, number, number][];
    /** Points a mask's gaze stole this tick (sent to the two guilds it moved between). */
    stolen?: { x: number; y: number; from: Guild; to: Guild; who: number; by: number; points: number }[];
    /**
     * Where a mask is about to come down, and the ticks left: through the arch, or (`jump`) at the end of a leap.
     * `by` is whose it is, so that they are always shown their own; nobody else is sent it.
     */
    marks: { x: number; y: number; left: number; jump?: true; by?: number }[];
    /** Gazes that went off this tick: from where, and which way. */
    gazes: { x: number; y: number; face: number; kind: MaskKind; len: number }[];
    /** Each guild's curtained arch. */
    arches: { x: number; y: number; guild: Guild }[];
  };
  players: {
    /**
     * Dark Harvest: their role and its clocks, in ticks left. A mask's `charge` is until its eye is charged (the
     * whole count while it still turns to face its aim), `gazed` is set on each tick its gaze is on, `jump` is
     * until it leaps, `leapt` the tick it does, and `jumpIn` until it may jump again.
     * `by` is the defender who put a mask out, while it is down.
     * `lock`, `hover` and `jumpIn` are sent to themselves only.
     */
    hv?: { role: HarvestRole["role"]; kind?: MaskKind; by?: number; swept?: boolean; dive?: [number, number, number, number, number]; face: number; hum?: boolean; post?: boolean; charge?: number; held?: number; reach?: number; gazed?: boolean; jump?: number; leapt?: boolean; jumpIn?: number; wind?: number; dashed?: boolean; grabbed?: boolean; stuck?: number; unseen?: boolean; back?: number; eat?: number; time?: number; def?: number; flames?: number; lock?: number; full?: boolean; left?: number; hover?: [number, number]; quarter?: number; ride?: boolean };
    id: number;
    guild: Guild;
    name: string;
    x: number;
    y: number;
    px: number;
    py: number;
    run: boolean;
    mode: StaffMode;
    beam: number | null;
    slipped: boolean;
    /** Sliding on ice this tick. */
    slid: boolean;
    /** Went through a teleport stone on this tick (so it isn't drawn as a walk). */
    port?: [number, number];
    /** Thrown by a blowhole: ticks in the air so far, and how many the throw takes. */
    fly?: [number, number];
    walkTo: Pt | null;
    /** Energy for rival orbs, 0 to FOE_ENERGY.full (left out when full). */
    energy?: number;
    /** Set on the tick the staff was refused a rival orb for want of energy. */
    tired?: boolean;
    /** Power-ups: the items held, one entry per inventory slot (null when empty), with ticks left on each; then effects on this lamplighter (ticks left). */
    items?: ({ kind: PowerKind; left: number; active?: boolean } | null)[];
    /** Two slots: ticks until an item can be used again after the last use. */
    wait?: number;
    double?: number;
    mud?: number;
    /** Moonbeam: ticks left with the staff reaching twice as far. */
    reach?: number;
    beam2?: number | null;
    chain?: number;
    inertia?: number;
    /** Tailwind: ticks left of running half as fast again. */
    speed?: number;
    solar?: number;
    solarLeft?: number;
    warmth?: number;
    /** Hurt within the last few ticks: by which, and on what tick (the client flinches once per tick). */
    hurt?: { by: "eye" | "shade" | "gust"; at: number };
    /** Nightfall: a stander has hold of them for this many more ticks. */
    held?: number;
  }[];
  banks: BankEvent[];
  /** The storm light's string of wisps, head first (story run 5), and whether it is being pulled. */
  string?: number[];
  stringLive?: boolean;
  /** Who carries the storm light, so the view can run its sparks from their lantern. */
  stormLight?: number;
  /** The light law (story runs 6 and 7): the flame's level (0 to 100), how far its light reaches in tiles, wisps that went out this tick, and whether wisps held in the ground stay lit. */
  flame?: number;
  lit?: number;
  /** Where the cloud's edge is, tiles from the brazier, when the cloud and not the dark takes wisps. */
  cloud?: number;
  outs?: { tick: number; wisp: number }[];
  /** The falling law: wisps that fell away this tick, where, and whether over a well. */
  falls?: { tick: number; wisp: number; x: number; y: number; well: boolean }[];
  rootLit?: boolean;
  /** Pulls stopped at the bank this tick (the laws of water): who, which wisp, and the water tile it met. */
  stops?: { player: number; wisp: number; x: number; y: number }[];
  /** Power-ups on the field, when they're on. */
  power?: PowerSnapshot;
}

/** Small seeded PRNG (mulberry32): wisp respawns must be the same on every replay. */
export class Rng {
  constructor(private s: number) {}
  next() {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n: number) {
    return Math.floor(this.next() * n);
  }
}

/**
 * Where a staff touch sends a wisp, as an offset from the wisp. The wisp is flung up to 2
 * tiles along the line from the lamplighter, snapped to one of 16 compass directions by
 * how steep the line is. A pull never sends a wisp past the tile in front of the puller.
 */
/**
 * The step a wisp takes toward a target (dx, dy are -1, 0 or 1; ax, ay how far it still has
 * to go on each axis). If the straight or diagonal step is blocked it slides along the
 * obstacle on the axis it has further to go; if both are as far and both are open it stops,
 * because picking one would favour one side of the island. Null means it stops dead.
 */
export function slideStep(board: Board, from: Pt, dx: number, dy: number, ax: number, ay: number, who = Mover.Wisp): [number, number] | null {
  if (board.canStep(from, dx, dy, who)) return [dx, dy];
  if (dx === 0 || dy === 0) return null;
  const okX = board.canStep(from, dx, 0, who);
  const okY = board.canStep(from, 0, dy, who);
  if (okX && (!okY || ax > ay)) return [dx, 0];
  if (okY && (!okX || ay > ax)) return [0, dy];
  return null;
}

/** The way a crystal mirror turns a wisp heading (dx, dy). y grows south, so "/" runs from SW to NE. */
export function reflect(t: Tile, dx: number, dy: number): [number, number] {
  return t === Tile.CrystalA ? [-dy, -dx] : [dy, dx];
}

/**
 * One wisp step toward a target, with the shrine's tricks: a wisp flying into a crystal is
 * turned off its mirror and flies straight on the new way (`bounce` is the new heading and it
 * takes its first step that way this tick). Otherwise it is slideStep. Null: it stops.
 */
export function wispMove(board: Board, from: Pt, dx: number, dy: number, ax: number, ay: number): { step: [number, number]; bounce: Pt | null } | null {
  const hit = board.tile(pt(from.x + dx, from.y + dy));
  if (isCrystal(hit)) {
    const [rx, ry] = reflect(hit, dx, dy);
    if (rx !== dx || ry !== dy) {
      const s = slideStep(board, from, rx, ry, Math.abs(rx), Math.abs(ry));
      return s ? { step: s, bounce: pt(rx, ry) } : null;
    }
  }
  const s = slideStep(board, from, dx, dy, ax, ay);
  return s ? { step: s, bounce: null } : null;
}

export function flingOffset(from: Pt, wisp: Pt, mode: StaffMode): Pt {
  // Direction from wisp toward the lamplighter.
  const dx = from.x - wisp.x;
  const dy = from.y - wisp.y;
  const sx = sign(dx);
  const sy = sign(dy);
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  let ox: number;
  let oy: number;
  if (ay > 2 * ax) [ox, oy] = [0, 2 * sy];
  else if (ay > ax) [ox, oy] = [sx, 2 * sy];
  else if (ay === ax) [ox, oy] = [2 * sx, 2 * sy];
  else if (2 * ay >= ax) [ox, oy] = [2 * sx, sy];
  else [ox, oy] = [2 * sx, 0];
  if (mode === "push") return pt(-ox || 0, -oy || 0);
  // Don't pull it onto or past the lamplighter: stop one tile short.
  const capX = dx - sx;
  const capY = dy - sy;
  return pt(Math.abs(ox) < Math.abs(capX) ? ox : capX, Math.abs(oy) < Math.abs(capY) ? oy : capY);
}

export interface JoinSpec {
  id: number;
  guild: Guild;
  name: string;
}

export class Game {
  readonly board: Board;
  /** The portcullis tiles, if any, as offsets from the centre too. */
  readonly gates: { p: Pt; dx: number; dy: number }[] = [];
  /** Slabs that shut the arches beside their corner: every arch tile, and whether stone stands on it now. */
  readonly waysIn: { p: Pt; beside: [string, string]; shut: boolean }[] = [];
  private bridges: BridgeLayout | null = null;
  /** Thin ice: steps taken on each ice tile, when each broken one freezes back, and where each lamplighter last stood. */
  private iceSteps = new Map<number, number>();
  /** Ice tiles glided across this tick without stopping on them. */
  private glided: number[] = [];
  private iceBroken = new Map<number, number>();
  private stoodOn = new Map<number, number>();
  private lanterns: { lamp: number; tiles: number[]; until: number }[] = [];
  /** Nightfall: the lamp posts, who holds each (-1: nobody) and who is taking it. */
  posts: { pos: Pt; owner: number; taking: number; held: number }[] = [];
  /** Nightfall: the standers. `out`: snuffed or spent for this night. */
  standers: { id: number; home: Pt; pos: Pt; prev: Pt; out: boolean; /** Has doubled tonight. */ split?: boolean; /** A double: gone for good at dawn. */ extra?: boolean }[] = [];
  private standerIds = 0;
  private lanes: { spine: Pt[]; at: Map<number, number> }[] = [];
  /** The caravans' road as a closed loop of tiles, and where on it the stops are, in order. */
  road: Pt[] = [];
  roadStops: number[] = [];
  /**
   * Each caravan: where on the road it is and was, which way it is going, the ticks left of its wait at a stop,
   * the stops left in today's run, the day it finished on (-1 while running), who rides, and who is walking up to board.
   */
  caravans: { i: number; prev: Pt; dir: 1 | -1; wait: number; left: number; doneDay: number; riders: Set<number>; boarding: Set<number> }[] = [];
  /** The lane that gusted on this tick (for drawing), or -1. */
  private gusted = -1;
  /** Moss tufts by tile index, and how many more taps each takes to break. */
  private mossHp = new Map<number, number>();
  /** The lantern stags: each one's place on the track, and the wisps in its line by id, front first. */
  stags: { i: number; line: number[] }[] = [];
  /** Sun glyph relays: each tile's distance in wisp moves from the bank zone. */
  private flow: Int32Array | null = null;
  tick = 0;
  scores: number[];
  wisps: Wisp[] = [];
  players: Lamplighter[] = [];
  /** The map's blowholes, if it has any. */
  readonly blowholes: Blowhole[];
  banks: BankEvent[] = [];
  private rng: Rng;
  private queued = new Map<number, Command>();
  /**
   * Story runs: jammed wisps. One staff holds a jammed wisp but can't move it; it only moves
   * when two pull together (toward the point between them).
   */
  heavy = new Set<number>();
  /** Story: wisps held fast in the ground (run 3's earth hold), and by whom. Nothing moves them while they're here. */
  rooted = new Map<number, number>();
  /** Story: wisps that sit on the rim without banking for now (Hesta waiting on her match point). */
  noBank = new Set<number>();
  /**
   * The storm law (story run 5, gameplay/run5-prototype-brief.md): a storm light strings wisps
   * together, and a strung wisp follows the string.
   * 1. When the storm light takes hold of one of her own wisps from within `stringReach` tiles, it
   *    joins her string, at the end. A string holds up to `stringMax`.
   * 2. While she pulls the wisp at the head, every wisp behind it steps toward the wisp in front
   *    of it, a tile a tick, and stops beside it.
   * 3. A wisp leaves the string when it is banked, or when the wisp in front is more than
   *    `stringLink` tiles off or out of its sight; a broken link drops it and all behind it.
   * Nobody else can string. `string` is head first.
   */
  stormLight: number | null = null;
  string: number[] = [];
  stringMax = 3;
  stringReach = 2;
  stringLink = 6;
  /** How close a follower comes to the wisp in front before it stops (1: right beside it). */
  stringGap = 1;
  /** The head is being pulled this tick (or riding in on the rim), so the string is moving. */
  stringLive = false;
  /** This tick's joins and breaks, for the story's lines and the crackle. */
  stringEvents: { kind: "join" | "break"; wisp: number }[] = [];
  /**
   * The light law (story runs 6 and 7, gameplay/runs6-7-prototype-brief.md): the brazier's flame
   * has a level, the ground is lit as far as the flame reaches, and a wisp left outside the light
   * dims and goes out.
   * 1. `flame` runs 0 to 100. Every tick it loses `flameDrain` (never below `flameFloor`); every
   *    bank adds `flameFeed`.
   * 2. The lit ground is a circle round the brazier, `lightRadius(flame)` tiles across the middle.
   * 3. A wisp outside the light that no staff is on counts a tick; one back in the light, or
   *    under a staff, starts again from nothing. At `dimTicks` it goes
   *    out: it leaves play (`outs`), and comes back like a banked wisp, without scoring.
   * 4. A wisp held in the ground (`rooted`) while `rootedLit` is set stays lit and never counts.
   * null: no flame, and none of this applies.
   */
  flame: number | null = null;
  flameFeed = 0;
  flameDrain = 0;
  flameFloor = 0;
  /** Ticks outside the light before a wisp goes out (0: wisps don't dim). */
  dimTicks = 0;
  /** Ticks each wisp has counted outside the light. */
  dark = new Map<number, number>();
  /** The cloud (runs 6 and 7 reworked): when set, wisps are lost beyond this many tiles from the brazier, in the cloud, and not beyond the flame's light. The room moves it, in steps. */
  cloudAt: number | null = null;
  /** This tick's wisps that went out. */
  outs: { tick: number; wisp: number }[] = [];
  /** Ticks a wisp that went out stays gone. */
  outPause = 1;
  /** Story run 7: wisps held in the ground stay lit lights, not stones (Hesta's helping hold). */
  rootedLit = false;
  /**
   * Story run 7, the glass: a wisp on rime slides to the brazier by itself, out of every staff's
   * grip, and banks.
   */
  slideHome = false;
  /**
   * The falling law (story run 8, gameplay/run8-prototype-brief.md): every wisp has a height, 0
   * to 100. Untouched, it loses `fallRate` a tick. A staff on it lifts it: `liftTap` on the tick
   * the staff first reaches it, `liftHold` for every tick the staff stays. At 0 it is gone
   * (`falls`, with whether it was over a well), without scoring, and another comes in its place
   * after `outPause`. A wisp on the brazier's rim no longer falls. Height changes nothing else:
   * a low wisp pulls and taps exactly as a high one.
   * `fallRate` 0: no heights, and none of this applies.
   */
  fallRate = 0;
  liftTap = 0;
  liftHold = 0;
  /** Each wisp's height; one not listed is at full height. */
  height = new Map<number, number>();
  /** A wisp no staff can lift (run 8's first, which is not his to save), or null. */
  pastSaving: number | null = null;
  /** This tick's wisps that fell away. */
  falls: { tick: number; wisp: number; x: number; y: number; well: boolean }[] = [];
  /** Wisps a staff was on last tick, to tell a staff arriving from one staying. */
  private lifted = new Set<number>();
  /** Story: nobody can push another side's wisps (run 5: no shoving). */
  noShove = false;
  /** How far a pull reaches in this game (tiles), where a run sets its own (run 10). The stand-in bot still plans with the usual reach. */
  pullReach = PULL_REACH;
  /**
   * Run 1, the dark run (Ladi, 1 Dec: "you should be able to push them to the brazier to score"): a push aimed
   * within this many degrees of the brazier sends the light on into it, round anything in its way, held or let go.
   * 0 (every other game): a push moves a light only along its line, as ever.
   */
  pushHome = 0;
  /** A light sent home bends from the push's heading onto the brazier over about this many tiles, an arc, not a turn at a wall. */
  homeBend = 3;
  /** The lights a push has sent home (pushHome), on their way to the brazier: the push's heading, and tiles gone since. */
  private homing = new Map<number, { h: Pt; n: number; flow?: true; free?: number }>();
  /** The board's way to the rim from every tile (Board.bankFlow), worked out the first time a light pushed home needs it. */
  private flowCache: Int32Array | null = null;
  /**
   * Story (the border run): the bank moves to another tile, the newest lamp's post. Only for a round on its own copy of
   * the board (the room gives the Game a shrine with a fresh Board). Lights on their way to the old one are let go.
   */
  moveBank(to: Pt) {
    this.board.center = pt(to.x, to.y);
    this.board.version++;
    this.flowCache = null;
    if (this.flow) this.flow = this.board.bankFlow();
    for (const w of this.wisps) if (this.homing.has(w.id)) w.target = null;
    this.homing.clear();
  }
  /** A pull that can't move its light past a stone slips (grey beam) instead of holding it still forever. Off unless a room turns it on. */
  blockTell = false;
  /** This tick's stones a light sent home brushed past on its way (run 1 shows a spark there, so he learns they are there). */
  brushes: { tick: number; wisp: number; x: number; y: number }[] = [];
  /**
   * Holding two at once (the flashback's trial, Ladi 30 Nov: "she can hold up to 2 pulls simultaneously"): a player id
   * to a second wisp, touched on each tick she touches her staff's own, as a normal pull from where she stands. Set by
   * the room; dropped when it goes out of reach, and moved up to her staff when the first one banks.
   */
  twin = new Map<number, number>();
  /** A story run's own rule for what a pull reaches, in place of the square (run 10: from the rail, everything out over it). */
  reachRule: ((p: Lamplighter, w: Wisp) => boolean) | null = null;
  /** Ticks a banked wisp stays gone before it comes back (0: straight back, as in a match). */
  respawnPause = 0;
  /** Banked wisps that are gone for now, and the tick each comes back. They wait, unseen, on the rim. */
  away = new Map<number, number>();
  /**
   * Story: a player whose pulls run faster, by this factor (1.5: an extra tile every other tick).
   * Only a held wisp being pulled toward its target hurries.
   */
  pullBoost = new Map<number, number>();
  /**
   * The laws of water (gameplay thread's events doc, agreed by Ladi 23 Nov), in the story runs:
   * 1. Only a water light can pull or push a wisp that is over water; anyone else slips (the grey beam).
   * 2. A pull without a water light can't carry a wisp onto water: it stops at the bank, on land.
   * 3. While the water light holds a wisp over water, her partner can pull it too (a team pull).
   * 4. Story runs only (waterLawHere); practice keeps the old behaviour.
   * Switch: "all" water, "deep" only (the ≈ tiles), or "off".
   */
  static waterLaw: "all" | "deep" | "off" = "all";
  /** Extend the laws to every board, practice too. */
  static waterLawEverywhere = false;
  waterLawHere = false;
  /** Who carries a water light (Lumi): she holds on any water. The tide puller always does too. */
  waterLight: number | null = null;
  private hasLight(id: number | null | undefined) {
    return id != null && (id === this.waterLight || id === this.tidePuller);
  }
  private lawOn() {
    return Game.waterLaw !== "off" && (this.waterLawHere || Game.waterLawEverywhere);
  }
  /** Whether water at `at` is the kind the law covers. */
  lawWater(at: Pt) {
    return this.lawOn() && this.board.tile(at) === Tile.Water && (Game.waterLaw === "all" || this.board.isDeep(at));
  }
  /** Whether this lamplighter's staff slips on a wisp at `at` (no water light, over water). */
  slipsAt(id: number, at: Pt) {
    return !this.hasLight(id) && this.lawWater(at);
  }
  /** Ticks on which a pull without a light was stopped at the bank (for the story runs' lines). */
  bankStops: { tick: number; player: number; wisp: number; water: Pt }[] = [];
  /** The laws of water, law 5: moving water (tide or current) carries a loose wisp about its pool but
   *  never puts it ashore; it stops at the water's edge. On in the story runs that set it (run 4);
   *  every board once the water laws are settled. */
  tideStaysWet = false;
  /** A walker whose stride is scaled (tiles a tick times this), for the walkable map's speed trial. */
  stride = new Map<number, number>();
  private strideOwed = new Map<number, number>();
  /** Story: where a wisp comes back, if not the usual spawn (called after it's placed). */
  onReturn: ((w: Wisp) => void) | null = null;
  /**
   * Story runs: the player whose pull is a tide pull (Lumi). When she takes hold of a wisp on
   * water, every loose wisp on that pool drifts a tile a tick toward her for as long as she holds.
   */
  tidePuller: number | null = null;
  /** Story (the Cove): her pull draws only the loose wisps within this many tiles of her; null draws the whole pool. */
  tideDraw: number | null = null;
  /** Story (the Cove): the tide comes in over the flats (Shrine.tidal), or goes out and leaves them wet stone. `only`: just these of them (Tidepool Steps, a step at a time). */
  setTide(isIn: boolean, only?: Iterable<number>) {
    for (const i of only ?? this.shrine.tidal ?? []) this.board.tiles[i] = isIn ? Tile.Water : Tile.Floor;
    this.pools = null;
    this.board.version++;
  }
  /** Each water tile's pool (its connected stretch of water), worked out when first needed. */
  private pools: Int32Array | null = null;
  /** The wisp the tide puller took hold of on water, and its pool, while she holds it. */
  private tideHold: { wisp: number; pool: number } | null = null;
  /** This tick's tide-pull steps, by wisp. */
  private drift = new Map<number, Pt>();
  /** How many wisps the tide puller's pull moved this tick (story: noticing it). */
  get drifting() {
    return this.drift.size;
  }
  // Power-ups (only used when opts.powerups is on).
  tokens: Token[] = [];
  walls: PlacedWall[] = [];
  private tokenSpots: Pt[] = [];
  private nextToken: number = POWER.firstToken;
  private tokenIds = 0;
  private lastKind: PowerKind | null = null;
  /** Harvest Cross: the quarter the last item came down in, so the next goes elsewhere. */
  private lastQuarter = -1;
  private pulses: PowerSnapshot["pulses"] = [];
  /** Waves (the Tide token) rolling across the field. */
  waves: Wave[] = [];
  private waveIds = 0;
  flares: { x: number; y: number; guild: Guild; lit: number; until: number }[] = [];
  /** The way to the brazier from every tile, for chain-mates drifting in (rebuilt when walls change). */
  private drain: { version: number; d: Int32Array } | null = null;
  eyes: Offspring[] = [];
  /** Fetcher lantern bugs. */
  bugs: Bug[] = [];
  private bugIds = 0;
  private eyeIds = 0;
  /** Random power-ups, as the room set them. A map's own power-ups appear whatever this says. */
  private randomTokens = true;
  /** Inventory slots each lamplighter has: 2 on the maps built for Bonfire, else 1. */
  readonly slots: number;
  /** Thornwood Maze: thin hedges (their tiles, what they stand on, the cut so far, and the tick a cut one grows back). */
  hedges: { tiles: number[]; under: Tile; cut: number; downUntil: number; kind: MazeHedge["kind"]; hearth?: number; group?: number; solid?: boolean }[] = [];
  /** Thornwood Maze: how many old hedges the growing season has thinned. */
  hedgesThin = 0;
  /** Teleport stones: tile index to its partner's (one way only, for a one-way teleporter). */
  private stones = new Map<number, number>();
  /** Escape teleporters: tile indices. A gatherer who steps onto one is back at their own home. */
  private escapes = new Set<number>();
  /** Dark Harvest's lantern lines: a post's tile index to the far post. */
  private linePosts = new Map<number, Pt>();
  /** Dark Harvest's golden wisps: the one each dark quarter has out (a wisp's id), and when the next may come. */
  private goldOf: (number | null)[] = [null, null, null, null];
  private goldNext: number[] = [];
  fists: Fist[] = [];
  /** Sluice gates: the channels, what each end's wheel is set to, and who is riding a wave (the tiles they have left to go). */
  sluice: SluiceLayout | null = null;
  sluiceEnds: SluiceEnd[] = [];
  private rides = new Map<number, Pt[]>();
  /** Darkness: the tick it falls and the tick it lifts (0 when none is coming). */
  darkAt = 0;
  darkUntil = 0;

  constructor(
    readonly shrine: Shrine,
    roster: JoinSpec[],
    seed: number,
    /** Wisps for every guild, or one count per guild (a story run can leave a guild with none). */
    wispsPerGuild: number | readonly number[] = shrine.wisps || WISPS_PER_GUILD,
    readonly opts: GameOptions = {},
  ) {
    const gm = shrine.gimmicks ?? {};
    this.slots = Math.max(1, Math.min(2, opts.slots ?? (shrine.modes.length === 1 && shrine.modes[0] === "bonfire" ? 2 : 1)));
    if (gm.groves) {
      // A map's own power-ups are part of the map: the room's switch only decides the random ones.
      this.randomTokens = !!opts.powerups;
      (this as { opts: GameOptions }).opts = { ...opts, powerups: true };
    }
    const gp = gm.portcullis || gm.plates || gm.sideDoors || gm.gateTurns;
    const moving = gm.drawbridges || gm.turntable;
    // Gates and mist change the board mid-round, so this round gets its own copy of it.
    const moss = shrine.board.tiles.includes(Tile.Moss);
    // Earth walls do too.
    this.board = gp || moving || gm.thinIce || gm.lanterns || gm.mist || gm.sundial || gm.sandbars || gm.frostfire || gm.sluice || moss || gm.maze || this.opts.powerups || shrine.tidal ? new Board(shrine.board.width, shrine.board.height, shrine.board.tiles.slice()) : shrine.board;
    this.board.gentle = shrine.board.gentle;
    this.board.glide = shrine.board.glide;
    this.board.beds = shrine.board.beds;
    this.board.raised = shrine.board.raised;
    this.board.torches = shrine.board.torches;
    if (shrine.tidal) (this.board.deep = shrine.board.deep), (this.board.frame = shrine.board.frame), (this.board.phoneSpan = shrine.board.phoneSpan);
    if (gm.glyphs) this.flow = this.board.bankFlow();
    if (gm.sundial) this.setShade();
    if (gm.sluice) {
      this.sluice = sluiceLayout(shrine.board, gm.sluice);
      this.sluiceEnds = newSluice(gm.sluice);
    }
    if (gm.lanterns) {
      // Every lantern starts lit, so the first crossing is there to be seen.
      this.lanterns = lanternLayout(shrine.board).map((l) => ({ ...l, until: LANTERN_BURN }));
    }
    if (gm.lampPosts) {
      const W = shrine.board.width;
      this.posts = lanternLayout(shrine.board).map((l) => ({ pos: pt(l.lamp % W, Math.floor(l.lamp / W)), owner: -1, taking: -1, held: 0 }));
    }
    if (gm.gusts && shrine.hearths.length) this.lanes = gustLanes(shrine.board, shrine.hearths, gm.gusts);
    if (gm.caravan) {
      // Walk the road from turning point to turning point to lay it out tile by tile.
      const c = shrine.board.center;
      const pts = gm.caravan.route.map(([x, y]) => pt(c.x + x!, c.y + y!));
      const road: Pt[] = [];
      const at: number[] = [];
      pts.forEach((p, k) => {
        at.push(road.length);
        road.push(p, ...shrine.board.walkPath(p, pts[(k + 1) % pts.length]!).slice(0, -1));
      });
      this.road = road;
      this.roadStops = gm.caravan.stops.map((k) => at[k]!);
      // Two, half the stops apart. Each stands at its end of the road first, for anyone boarding.
      const half = this.roadStops.length / 2;
      this.caravans = [0, half].map((k) => ({ i: this.roadStops[k]!, prev: road[this.roadStops[k]!]!, dir: 1 as const, wait: gm.caravan!.wait, left: half, doneDay: -1, riders: new Set<number>(), boarding: new Set<number>() }));
    }
    if (gm.nightfall) this.standers = this.standerHomes().map((home) => ({ id: this.standerIds++, home, pos: home, prev: home, out: true }));
    if (moving) {
      this.bridges = bridgeLayout(shrine.board);
      this.setBridges();
    }
    if (gm.stags) this.stags = gm.stags.course.starts.map((i) => ({ i, line: [] }));
    if (gm.sandbars) this.floats = floatSpots(shrine.board);
    // (A raised hatch, Board.raised, is moss that never tears away.)
    if (moss) this.board.tiles.forEach((t, i) => t === Tile.Moss && !this.board.raised?.has(i) && this.mossHp.set(i, MOSS_HP));
    if (gm.mist) this.setMist();
    if (gm.steam) {
      this.steamAt = steamVents(this.board.center, gm.steam, shrine.teams);
      this.setSteam();
    }
    if (gp) {
      const c = this.board.center;
      this.board.tiles.forEach((t, i) => {
        if (t !== Tile.Gate) return;
        const p = pt(i % this.board.width, Math.floor(i / this.board.width));
        this.gates.push({ p, dx: p.x - c.x, dy: p.y - c.y });
      });
      if (gm.plateShuts) for (const a of plateArches(gm.plateShuts)) this.waysIn.push({ p: pt(c.x + a.dx, c.y + a.dy), beside: a.beside, shut: false });
      this.setGates();
    }
    this.blowholes = blowholesOf(shrine);
    this.rng = new Rng(seed);
    this.scores = Array<number>(this.teams).fill(0);
    const used = new Set<string>();
    for (let g = 0 as Guild; g < this.teams; g = (g + 1) as Guild) {
      const n = typeof wispsPerGuild === "number" ? wispsPerGuild : (wispsPerGuild[g] ?? 0);
      for (let i = 0; i < n; i++) {
        const w: Wisp = {
          id: this.wisps.length,
          guild: g,
          pos: pt(0, 0),
          prev: pt(0, 0),
          target: null,
          rimTicks: 0,
          holder: null,
          grip: Grip.Free,
          touched: false,
          skate: null,
          glide: 0,
          pullers: [],
          relay: 0,
          frozen: 0,
          lead: null,
          drift: false,
          solar: 0,
          coastBy: null,
        };
        this.placeWisp(w, used);
        this.wisps.push(w);
      }
    }
    if (gm.frostfire) {
      this.frostfire = new Frostfire(this.board, gm.frostfire, (n) => this.rng.int(n));
      this.shadeKids = new ShadeKids(this.board, this.frostfire.stones.map((s) => s.pos), this.teams, seed * 7919 + 13);
      this.iceBlocks = new IceBlocks(Math.round(((this.opts.iceSeconds ?? ICE_BLOCK.seconds) * 1000) / TICK_MS));
      // The strays are on top of every guild's own, and nobody's until they are freed.
      for (let i = 0; i < gm.frostfire.trapped; i++) {
        const w: Wisp = { ...this.wisps[0]!, id: this.wisps.length, guild: (i % this.teams) as Guild, pullers: [] };
        this.frostfire.strays.add(w.id);
        this.wisps.push(w);
        this.trapStray(w);
      }
    }
    const seen = [0, 0, 0, 0];
    roster.forEach((r, order) => {
      const starts = shrine.starts[r.guild];
      if (!starts) throw new Error(`guild ${r.guild} has no seat on this shrine (${this.teams} teams)`);
      const base = starts[seen[r.guild]! % starts.length]!;
      // Spread team-mates out around their start tiles.
      const spot = this.nearestFree(base, Math.floor(seen[r.guild]! / starts.length));
      seen[r.guild]!++;
      this.players.push({
        id: r.id,
        energy: FOE_ENERGY.full,
        foeTouch: false,
        tiredAt: -1,
        spentAt: -99,
        order,
        guild: r.guild,
        name: r.name,
        pos: spot,
        prev: spot,
        run: true,
        mode: "pull",
        action: { kind: "idle" },
        path: [],
        pathGoal: null,
        facing: pt(0, 0),
        moved: false,
        slid: false,
        beam: null,
        slipped: false,
        items: [],
        nextUse: 0,
        doubleUntil: 0,
        second: null,
        beam2: null,
        mudUntil: 0,
        reachUntil: 0,
        speedUntil: 0,
        chainUntil: 0,
        inertiaUntil: 0,
        solarUntil: 0,
        solarLeft: 0,
        warmth: 100,
        heldUntil: 0,
        ported: -1,
        portFrom: pt(0, 0),
        spareUntil: 0,
        hurtAt: -99,
        hurtBy: null,
      });
    });
    // Harvest Cross roams the whole island, so its items can turn up anywhere on it, each in a
    // different quarter from the last: its tiles fair to every start are only two small patches
    // either side of the bonfire.
    if (this.opts.powerups) this.tokenSpots = gm.harvest ? this.openSpots() : this.fairSpots();
    if (gm.maze) this.growMaze();
    else this.pairStones();
    if (opts.bonfire) {
      // Open ground away from the brazier that's fair to every guild's start.
      // Spots fair to every guild, off the brazier, with the whole ring on open, dry ground.
      const open = (q: Pt) => {
        let n = 0, ok = 0;
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) {
            if (Math.hypot(dx, dy) > BONFIRE.radius) continue;
            const p = pt(q.x + dx, q.y + dy);
            n++;
            if (this.board.tile(p) === Tile.Water || this.board.tile(p) === Tile.Rift) return false;
            if (this.board.passable(p, Mover.Walker)) ok++;
          }
        return ok / n >= 0.85;
      };
      const fair = this.fairSpots().filter((q) => cheb(q, this.board.center) >= 3 && this.board.passable(q, Mover.Walker));
      const clear = fair.filter(open);
      const hearths = this.shrine.hearths;
      // A road always has a middle hearth: on a four-guild cross it's the old brazier itself.
      const mid = this.shrine.hearthRoute === "road" && !hearths.some((q) => cheb(q, this.board.center) <= 1) ? [this.board.center] : [];
      this.bonfireSpots = hearths.length >= 2 ? [...mid, ...hearths] : clear.length >= 2 ? clear : fair;
      this.bonfireAt = this.pickBonfire(null);
      this.bonfireMoves = this.shrine.bonfireHold || BONFIRE.hold;
      this.bonfireNext = this.pickBonfire(this.bonfireAt);
    }
    if (opts.lastLight) this.flames = new Array(this.teams).fill(LAST_LIGHT.full);
    if (opts.harvest && gm.harvest) this.harvestSetup();
  }

  /** Teams in this round: as many as the shrine has spawn sets (2 or, on a four-way island, up to 4). */
  get teams() {
    return this.shrine.teams;
  }

  /** How many ticks this round lasts. */
  get roundTicks() {
    return this.opts.roundTicks ?? ROUND_TICKS;
  }

  get finished() {
    if (this.opts.target && this.scores.some((s) => s >= this.opts.target!)) return true;
    if (this.opts.lastLight && this.teams > 1 && this.flames.filter((f) => f > 0).length <= 1) return true;
    return this.tick >= this.roundTicks;
  }

  /** Queue a command for the next tick. A later command in the same tick replaces the action. */
  command(playerId: number, cmd: Command) {
    const prev = this.queued.get(playerId) ?? {};
    this.queued.set(playerId, {
      action: cmd.action ?? prev.action,
      toggleRun: !!prev.toggleRun !== !!cmd.toggleRun,
      toggleMode: !!prev.toggleMode !== !!cmd.toggleMode,
      use: cmd.use ?? prev.use,
      hv: cmd.hv ?? prev.hv,
    });
  }

  removePlayer(playerId: number) {
    this.players = this.players.filter((p) => p.id !== playerId);
    for (const w of this.wisps) if (w.holder === playerId) w.holder = null;
  }

  /** Is this in the air, thrown by a blowhole? */
  aloft(o: { flight?: Flight | null }) {
    return !!o.flight && this.tick - o.flight.at < BLOW_FLIGHT;
  }

  /**
   * The blowholes due on this tick throw everyone and every wisp on them, tile for tile, to their landing spots.
   * A wisp leaves every staff's grip. A frozen one is stuck fast, and stays.
   */
  private blow() {
    const { every } = this.shrine.gimmicks.blowholes!;
    for (const h of this.blowholes) {
      if (blowIn(this.tick, every, h.phase) !== 0) continue;
      const land = (p: Pt) => pt(p.x + h.to.x - h.pos.x, p.y + h.to.y - h.pos.y);
      for (const p of this.players) {
        if (cheb(p.pos, h.pos) > 1 || this.aloft(p)) continue;
        p.flight = { from: p.pos, at: this.tick };
        p.pos = land(p.pos);
        p.action = { kind: "idle" };
        p.second = null;
        p.path = [];
        p.pathGoal = null;
      }
      for (const w of this.wisps) {
        if (cheb(w.pos, h.pos) > 1 || w.frozen > this.tick || this.aloft(w)) continue;
        w.flight = { from: w.pos, at: this.tick };
        w.pos = land(w.pos);
        w.target = null;
        w.skate = null;
        w.glide = 0;
        w.climb = null;
        w.touched = false;
        this.letGo(w);
      }
    }
  }

  /** Where something in the air is drawn this tick: from, to, and how much of the throw is behind it. Null on the ground. */
  private flightView(o: { pos: Pt; flight?: Flight | null }) {
    if (!this.aloft(o)) return null;
    const f = o.flight!, k = this.tick - f.at;
    const on = (n: number) => pt(Math.round(f.from.x + ((o.pos.x - f.from.x) * n) / BLOW_FLIGHT), Math.round(f.from.y + ((o.pos.y - f.from.y) * n) / BLOW_FLIGHT));
    const a = on(k), z = on(k + 1);
    return { x: z.x, y: z.y, px: a.x, py: a.y, fly: [k, BLOW_FLIGHT] as [number, number] };
  }

  step() {
    if (this.finished) return;
    this.tick++;
    this.banks = [];
    this.bankStops = [];
    this.brushes = [];
    this.harvestBanked = [];
    this.ferryPaid = [];
    this.harvestStolen = [];
    this.harvestGazes = [];
    if (this.cart) this.cartTick();
    if (this.ferryCalls.length) this.ferryTick();
    if (this.harvesting && this.shrine.gimmicks.harvest?.isles) this.shadeTick();
    for (const w of this.wisps) w.pullers = [];
    if (this.opts.powerups) this.powerTick();
    // (Lighthouse Point's golden wisps are part of the map: they come whether or not the lobby's golden wisp setting is on.)
    if (this.shrine.gimmicks.harvest?.isles && this.opts.harvest) this.pointGold();
    else if (this.opts.golden) (this.opts.harvest ? this.harvestGold() : this.goldTick());
    this.goldLoose();
    const g = this.shrine.gimmicks;
    // (The castle looks every tick, so a gate held up by someone standing in it drops as soon as they step out.)
    if ((g?.portcullis && (g.castle || this.tick % g.portcullis === 0)) || g?.plates || g?.sideDoors || g?.gateTurns) this.setGates();
    if (g?.mist) this.setMist();
    if (this.bridges && g?.turntable && this.tick % g.turntable === 0) this.turnWheel();
    if (this.bridges) this.setBridges();
    if (g?.steam) this.setSteam();
    if (this.sluice) this.runSluice();
    if (g?.sundial && (this.tick === 1 || this.tick % g.sundial === 0)) this.setShade();
    if (this.mossHp.size && this.tick % MOSS_GROW === 0) this.growMoss();
    if (g?.vents && ventErupts(this.tick, g.vents)) {
      const c = this.board.center;
      for (const w of this.wisps) {
        if (this.board.tile(w.pos) !== Tile.Vent) continue;
        // The vent erupts: off it goes toward the brazier, out of every staff's grip.
        w.skate = pt(sign(c.x - w.pos.x), sign(c.y - w.pos.y));
        w.glide = VENT_FLIGHT;
        w.target = null;
        w.touched = false;
        this.letGo(w);
      }
    }
    this.drift.clear();
    if (this.tidePuller !== null) this.tidePull();
    this.stringEvents = [];
    const head = this.string.length ? this.wisps[this.string[0]!] : undefined;
    // Pulled last tick by the storm light, or already riding in on the rim behind such a pull.
    this.stringLive = !!head && ((head.touched && head.holder === this.stormLight) || (this.stringLive && this.board.inBankZone(head.pos)));
    if (this.blowholes.length) this.blow();
    if (this.rushUntil && this.tick >= this.rushUntil) this.stonesLit = this.rushUntil = 0;
    for (const w of this.wisps) this.stepWisp(w);
    if (this.string.length) this.stepString();
    if (this.flame !== null) this.stepLight();
    if (this.rushCalls) this.callWisps();
    if (this.opts.bonfire) this.bonfireTick();
    if (this.opts.lastLight) this.burnFlames();
    if (this.opts.powerups) {
      this.chainPass();
      this.burnInFlares();
    }
    this.goldRace();
    for (const p of this.players) this.stepPlayer(p);
    for (const w of this.wisps) w.goldFirst = undefined;
    if (g?.sandbars) this.tideTick(g.sandbars);
    if (this.frostfire)
      this.frostfire.tick(this.tick, this.players, this.wisps, (id) => {
        this.wisps[id]!.frozen = 0;
        this.away.delete(id);
      });
    this.shadeKids?.tick(this.tick, this.players, this.wisps);
    this.iceBlocks?.tick(this.tick, this.players, this.isDark() ? (p) => this.lit(p) : null, this.wisps.filter((w) => !this.away.has(w.id) && this.frostfire!.lit.get(w.id)?.kind === "fire").map((w) => w.pos));
    if (g?.lampPosts) this.postTick();
    if (g?.gusts && this.lanes.length) this.gustTick();
    for (const cv of this.caravans) this.caravanTick(cv);
    if (g?.stags) this.stagTick(g.stags);
    if (g?.nightfall) this.nightTick();
    if (g?.thinIce) this.iceTick();
    if (this.stones.size || this.escapes.size) this.stoneTick();
    if (this.linePosts.size) this.lineTick();
    if (this.hedges.length) this.hedgeTick();
    if (this.fists.length) this.fistTick();
    if (this.lanterns.length) this.lanternTick();
    for (const w of this.wisps) {
      if (!w.touched && w.grip !== Grip.Free) {
        w.grip = (w.grip + 1) % 4;
        // Let go for good: nobody holds it now. (A stale holder kept a golden wisp claimed for ever, and kept a parked wisp from drifting home.)
        if (w.grip === Grip.Free) w.holder = null;
      }
    }
    if (this.opts.powerups) {
      this.pickUpTokens();
      this.stepBugs();
      if (this.waves.length) this.stepWaves();
      this.stepEyes();
      // An offspring that moved next to a lantern bug breaks it too.
      const awake = this.eyes.filter((e) => this.tick >= e.wakeAt);
      const caught = this.bugs.filter((b) => awake.some((e) => cheb(e.pos, b.pos) <= 1));
      if (caught.length) this.bugs = this.bugs.filter((b) => !caught.includes(b));
      for (const b of caught) if (b.carrying) this.dropped(b);
      this.warmUp();
    }
    if (this.fallRate > 0) this.stepFall();
  }

  // ---------------------------------------------------------------- wisps

  /** The falling law: untouched wisps lose height, a staff lifts them, and one that reaches the ground is gone. */
  private stepFall() {
    this.falls = [];
    const now = new Set<number>();
    for (const w of this.wisps) {
      if (this.away.has(w.id)) {
        this.height.delete(w.id);
        continue;
      }
      const h = this.height.get(w.id) ?? 100;
      if (w.touched && w.id !== this.pastSaving) {
        now.add(w.id);
        this.height.set(w.id, Math.min(100, h + (this.lifted.has(w.id) ? this.liftHold : this.liftTap)));
        continue;
      }
      // Riding in on the rim: as good as banked.
      if (this.board.inBankZone(w.pos) && w.id !== this.pastSaving) continue;
      const to = h - this.fallRate;
      if (to > 0) {
        this.height.set(w.id, to);
        continue;
      }
      this.height.delete(w.id);
      this.falls.push({ tick: this.tick, wisp: w.id, x: w.pos.x, y: w.pos.y, well: this.board.tile(w.pos) === Tile.Well });
      this.letGo(w);
      w.holder = null;
      w.target = null;
      w.skate = null;
      this.away.set(w.id, this.tick + Math.max(1, this.outPause));
    }
    this.lifted = now;
  }

  /** The light law: the flame drains, and wisps left outside its light dim and go out. */
  private stepLight() {
    this.outs = [];
    this.flame = Math.max(Math.min(this.flame!, this.flameFloor), this.flame! - this.flameDrain);
    if (this.dimTicks <= 0) return void this.dark.clear();
    const lit = this.cloudAt ?? lightRadius(this.flame), c = this.board.center;
    for (const w of this.wisps) {
      if (this.away.has(w.id) || (this.rootedLit && this.rooted.has(w.id)) || Math.hypot(w.pos.x - c.x, w.pos.y - c.y) <= lit) {
        this.dark.delete(w.id);
        continue;
      }
      // A staff on it brings its light back: it starts again from nothing when he lets go.
      if (w.touched || this.players.some((p) => p.beam === w.id)) {
        this.dark.delete(w.id);
        continue;
      }
      const n = (this.dark.get(w.id) ?? 0) + 1;
      if (n < this.dimTicks) {
        this.dark.set(w.id, n);
        continue;
      }
      // Out: a fade, and it is gone. It comes back as a new wisp would.
      this.dark.delete(w.id);
      this.outs.push({ tick: this.tick, wisp: w.id });
      this.letGo(w);
      w.holder = null;
      w.target = null;
      w.skate = null;
      this.rooted.delete(w.id);
      this.string = this.string.filter((id) => id !== w.id);
      this.away.set(w.id, this.tick + Math.max(1, this.outPause));
    }
  }

  /**
   * The tide puller took hold of a wisp on water: for as long as she holds it, the loose wisps on
   * that pool drift to her (even once the one she holds has left the water).
   */
  private tidePull() {
    const p = this.players.find((q) => q.id === this.tidePuller);
    const held = p?.beam != null ? this.wisps[p.beam] : undefined;
    if (!p || !held || !held.touched) {
      this.tideHold = null;
      return;
    }
    if (this.tideHold?.wisp !== held.id) this.tideHold = this.board.tile(held.pos) === Tile.Water ? { wisp: held.id, pool: this.poolOf(held.pos) } : null;
    if (!this.tideHold) return;
    const pool = this.tideHold.pool;
    for (const w of this.wisps) {
      if (w === held || w.touched || w.target || w.skate || this.board.inBankZone(w.pos)) continue;
      if (this.board.tile(w.pos) !== Tile.Water || this.poolOf(w.pos) !== pool) continue;
      if (this.tideDraw !== null && cheb(w.pos, p.pos) > this.tideDraw) continue;
      const to = this.tideStep(w.pos, p.pos);
      if (!to) continue;
      // Moving water and her pull add up (laws of water, 6): with the flow she draws them two tiles
      // a tick; against it, they barely move; across it, as usual. The flow is the tide (toward the
      // brazier while it comes in, away while it goes out) or the current (round the brazier).
      const flow = this.flowAt(w.pos);
      let at = to;
      if (flow) {
        const along = (to.x - w.pos.x) * flow.x + (to.y - w.pos.y) * flow.y;
        if (along > 0) {
          const more = this.tideStep(to, p.pos, w);
          if (more && this.board.tile(more) === Tile.Water) at = more;
        } else if (along < 0 && this.tick % TIDE_AGAINST !== 0) continue;
      }
      this.drift.set(w.id, at);
    }
  }

  /** Which way the water runs at `at` this tick (a unit step), or null where it's still. The same
   *  directions the loose-wisp drift uses. */
  private flowAt(at: Pt): Pt | null {
    const { tide, current } = this.shrine.gimmicks;
    if (!tide && !current) return null;
    const c = this.board.center;
    if (tide) {
      const dir = tideIn(this.tick, tide) ? 1 : -1;
      return pt(dir * sign(c.x - at.x), dir * sign(c.y - at.y));
    }
    const ox = at.x - c.x, oy = at.y - c.y;
    return Math.abs(oy) >= Math.abs(ox) ? pt(-sign(oy), 0) : pt(0, sign(ox));
  }

  /** One tile from `from` toward the tide puller at `to`, over open water or ground, or null. */
  private tideStep(from: Pt, to: Pt, self?: Wisp): Pt | null {
    const mv = wispMove(this.board, from, sign(to.x - from.x), sign(to.y - from.y), Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    if (!mv || mv.bounce) return null;
    const at = pt(from.x + mv.step[0], from.y + mv.step[1]);
    if (samePt(at, to) || this.wisps.some((o) => o !== self && !samePt(o.pos, from) && samePt(o.pos, at))) return null;
    return at;
  }

  /** Story: moss laid by the run (a thicket), as if it had grown there. */
  addMoss(at: Pt) {
    const i = at.y * this.board.width + at.x;
    if (this.board.tile(at) !== Tile.Floor) return;
    this.board.tiles[i] = Tile.Moss;
    this.mossHp.set(i, MOSS_HP);
    this.board.version++;
  }

  /** Story: one tear at the tuft on this tile (a partner clearing the way), as a tap would. */
  tearMoss(at: Pt) {
    const i = at.y * this.board.width + at.x;
    const hp = this.mossHp.get(i);
    if (hp === undefined) return false;
    if (hp > 1) this.mossHp.set(i, hp - 1);
    else {
      this.mossHp.delete(i);
      this.board.tiles[i] = Tile.Floor;
      this.board.version++;
    }
    return true;
  }

  private poolOf(at: Pt) {
    if (!this.pools) {
      const W = this.board.width, H = this.board.height;
      const pools = new Int32Array(W * H).fill(-1);
      let n = 0;
      for (let i = 0; i < W * H; i++) {
        if (pools[i] !== -1 || this.board.tiles[i] !== Tile.Water) continue;
        const q = [i];
        pools[i] = n;
        for (let k = 0; k < q.length; k++) {
          const x = q[k]! % W, y = Math.floor(q[k]! / W);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (pools[j] === -1 && this.board.tiles[j] === Tile.Water) {
              pools[j] = n;
              q.push(j);
            }
          }
        }
        n++;
      }
      this.pools = pools;
    }
    return this.pools[at.y * this.board.width + at.x]!;
  }

  private stepWisp(w: Wisp) {
    // Touched last tick: a staff is still on it, and a pull beats the ice.
    const held = w.touched;
    w.touched = false;
    w.prev = w.pos;
    // Sent home by a push and let go: it goes on as far as a plain push would, then stops.
    const hm = this.homing.get(w.id);
    if (hm) {
      hm.free = held ? 0 : (hm.free ?? 0) + 1;
      if (hm.free >= PUSH_FREE) {
        this.homing.delete(w.id);
        if (w.target && samePt(w.target, this.board.center)) w.target = null;
      }
    }
    if (this.rooted.has(w.id)) {
      w.target = null;
      return;
    }
    const back = this.away.get(w.id);
    if (back !== undefined) {
      w.target = null;
      if (this.tick < back) return;
      this.away.delete(w.id);
      if (this.frostfire?.strays.has(w.id)) return this.trapStray(w);
      this.placeWisp(w, new Set(this.wisps.filter((o) => o !== w).map((o) => key(o.pos))));
      w.prev = w.pos;
      this.onReturn?.(w);
      return;
    }
    if (this.aloft(w)) return;
    if (this.opts.bonfire) {
      // A wisp parked and left alone drifts home, so nobody can stock every hearth ahead of the fire.
      if (held || w.holder !== null) {
        w.stirred = true;
        w.idle = 0;
      } else if (w.stirred && !(this.inBonfire(w.pos) && !this.bonfireMoving())) {
        w.idle = (w.idle ?? 0) + 1;
        if (w.idle >= BONFIRE.idle) {
          this.placeWisp(w, new Set(this.wisps.filter((o) => o !== w).map((o) => key(o.pos))));
          w.prev = w.pos;
          w.stirred = false;
          w.idle = 0;
          return;
        }
      }
    }
    // Frozen: it doesn't move, and no staff can touch it (see canAffect).
    if (w.frozen > this.tick && !this.board.inBankZone(w.pos)) return;
    if (this.opts.harvest) {
      if (this.harvestBank(w)) return;
    } else if (this.board.inBankZone(w.pos) && !this.opts.bonfire) {
      w.target = null;
      this.homing.delete(w.id);
      if (this.noBank.has(w.id)) {
        w.rimTicks = 0;
        return;
      }
      w.rimTicks++;
      // Nobody can keep tugging a wisp that's already on the rim.
      if (w.rimTicks >= 1) this.letGo(w);
      if (w.rimTicks >= BANK_TICKS) {
        this.bankWisp(w);
        if (this.opts.powerups) this.chainScored(w);
        if (this.flame !== null) this.flame = Math.min(100, this.flame + this.flameFeed);
        this.dark.delete(w.id);
        // Banked: it leaves the string, and the one behind it moves up.
        this.string = this.string.filter((id) => id !== w.id);
        if (this.respawnPause > 0) {
          w.rimTicks = 0;
          this.away.set(w.id, this.tick + this.respawnPause);
          return;
        }
        this.comeBack(w);
        w.prev = w.pos;
        this.onReturn?.(w);
      }
      return;
    }
    // Past saving: no staff moves it. It goes down where it hangs.
    if (w.id === this.pastSaving) {
      w.target = null;
      w.skate = null;
      return;
    }
    // Strung behind a moving head: it follows the wisp in front (stepString), whatever it was doing.
    if (this.stringLive && this.string.indexOf(w.id) > 0) {
      w.target = null;
      w.skate = null;
      return;
    }
    if (this.slideHome && this.board.tile(w.pos) === Tile.Rime) {
      // On the glass: it knows the way. Whoever had it has let go.
      this.letGo(w);
      w.holder = null;
      w.target = null;
      const c = this.board.center;
      w.skate = pt(sign(c.x - w.pos.x), sign(c.y - w.pos.y));
      this.moveWisp(w, false);
      return;
    }
    if (held) {
      w.glide = 0;
      w.relay = 0;
    }
    const tide = this.drift.get(w.id);
    if (tide) {
      w.pos = tide;
      return;
    }
    const borne = !held && this.borne(w);
    // Left resting on a sun glyph (a lantern bug flies its orb over them): it's relayed in, two tiles a tick, the short way round.
    if (this.flow && !held && !borne && !w.relay && !w.target && !w.skate && this.board.tile(w.pos) === Tile.Glyph) w.relay = this.shrine.gimmicks.glyphs! - 2;
    if (w.relay > 0 && !held) {
      for (let k = 0; k < 2 && w.relay > 0; k++) {
        const from = w.pos;
        const next = this.flowStep(w.pos);
        if (!next) {
          w.relay = 0;
          break;
        }
        w.pos = next;
        w.relay--;
        this.afterStep(w, from);
        if (this.board.inBankZone(w.pos)) w.relay = 0;
      }
      return;
    }
    if (this.opts.powerups) {
      // Linked in a static chain: it moves with the wisp ahead (see chainPass).
      if (w.lead !== null && !held) return;
      // Carried by a lantern bug: it goes where the bug goes (see stepBugs).
      if (borne) return;
      // A chain-mate scored: it drifts in a tile a tick.
      if (w.drift && !held && !w.target) {
        const next = this.drainStep(w);
        if (next) {
          const from = w.pos;
          w.pos = next;
          this.afterStep(w, from);
        } else w.drift = false;
        return;
      }
      // Carried by a wave: it goes where the wave goes (see stepWaves).
      if (!held && this.waves.some((v) => v.carry.includes(w.id))) return;
      if (w.solar > this.tick) this.shatterAhead(w);
    }
    this.moveWisp(w, held);
    const boost = held && w.holder !== null ? this.pullBoost.get(w.holder) : undefined;
    if (boost && boost > 1 && w.target && !this.board.inBankZone(w.pos)) {
      const f = boost - 1;
      if (Math.floor(this.tick * f) > Math.floor((this.tick - 1) * f)) this.moveWisp(w, held);
    }
    // Petal beds hurry a moving wisp: a second step this tick.
    if (this.board.tile(w.pos) === Tile.Bloom && !samePt(w.pos, w.prev) && (w.target || w.skate) && !this.board.inBankZone(w.pos)) this.moveWisp(w, held);
  }

  /**
   * The string, after the wisps have moved: each follower steps toward the wisp in front of it
   * while the head is pulled, then any link that is too long or can't see breaks.
   */
  private stepString() {
    const at = (i: number) => this.wisps[this.string[i]!]!;
    if (this.stringLive)
      for (let i = 1; i < this.string.length; i++) {
        const w = at(i), front = at(i - 1);
        if (this.board.inBankZone(w.pos) || this.away.has(w.id) || this.rooted.has(w.id)) continue;
        // They close right up behind a wisp that has reached the rim.
        if (cheb(w.pos, front.pos) > (this.board.inBankZone(front.pos) ? 1 : this.stringGap)) this.stringStep(w, front.pos);
      }
    for (let i = 1; i < this.string.length; i++) {
      const w = at(i), front = at(i - 1);
      if (cheb(w.pos, front.pos) <= this.stringLink && this.board.canSee(w.pos, front.pos)) continue;
      for (const id of this.string.slice(i)) this.stringEvents.push({ kind: "break", wisp: id });
      this.string.length = i;
      break;
    }
  }

  /**
   * One step of a strung follower toward the wisp in front. Today it steps like any wisp: walls
   * and the sky's edge stop it, and so does water without a light. (Run 9 means to pull a string
   * across gaps: the exemption would go here, by stepping with its own mover instead of
   * Mover.Wisp, since nothing else moves a follower while the string is live.)
   */
  private stringStep(w: Wisp, to: Pt) {
    const dx = to.x - w.pos.x, dy = to.y - w.pos.y;
    const s = slideStep(this.board, w.pos, sign(dx), sign(dy), Math.abs(dx), Math.abs(dy), Mover.Wisp);
    if (!s) return;
    const next = pt(w.pos.x + s[0], w.pos.y + s[1]);
    if (isCrystal(this.board.tile(next))) return;
    if (this.lawWater(next) && !this.lawWater(w.pos) && !this.hasLight(this.stormLight)) return;
    const from = w.pos;
    w.pos = next;
    this.afterStep(w, from);
  }

  /** One tile of a wisp's travel this tick: its pull, its skate or crystal flight, or the tide. */
  private moveWisp(w: Wisp, held: boolean) {
    const from = w.pos;
    this.moveOnce(w, held);
    if (!samePt(from, w.pos)) this.afterStep(w, from);
  }

  /** Shrine tricks that act when a wisp lands on a tile. */
  private afterStep(w: Wisp, from: Pt) {
    const g = this.shrine.gimmicks;
    if (this.stones.size && !samePt(w.pos, from)) {
      // Onto a teleport stone: it is at the stone's partner, still in whatever staff has it.
      const W = this.board.width, to = this.stones.get(w.pos.y * W + w.pos.x);
      if (to !== undefined) {
        w.pos = pt(to % W, Math.floor(to / W));
        w.target = null;
        w.ported = this.tick;
      }
    }
    if (g.ponds && this.board.tile(w.pos) === Tile.Water && this.board.tile(from) !== Tile.Water) {
      // Into a moon pond: out of its twin across the brazier, flying on the same way.
      const c = this.board.center;
      const twin = pt(2 * c.x - w.pos.x, 2 * c.y - w.pos.y);
      if (this.board.tile(twin) === Tile.Water) {
        w.skate = pt(sign(w.pos.x - from.x), sign(w.pos.y - from.y));
        w.glide = PONDS_FLIGHT;
        w.target = null;
        w.pos = twin;
        this.letGo(w);
      }
    }
  }

  private moveOnce(w: Wisp, held: boolean) {
    if (w.skate && !held) {
      // Skating on ice with nobody pulling, or flying off a crystal: on it goes the same way
      // until it stops, leaves the ice, or its crystal flight runs out.
      w.target = null;
      const mv = wispMove(this.board, w.pos, w.skate.x, w.skate.y, 1, 1);
      if (!mv) {
        w.skate = null;
        w.glide = 0;
        return;
      }
      if (mv.bounce) {
        w.skate = mv.bounce;
        w.glide = CRYSTAL_FLIGHT;
      }
      w.pos = pt(w.pos.x + mv.step[0], w.pos.y + mv.step[1]);
      if (w.glide > 0) w.glide--;
      if (w.glide === 0 && !isSlick(this.board.tile(w.pos))) w.skate = null;
      return;
    }
    if (!w.target || samePt(w.target, w.pos)) {
      w.target = null;
      // Loose on a pool when the tide runs: it drifts a tile in or out.
      const { tide } = this.shrine.gimmicks;
      if (tide && !held && this.board.tile(w.pos) === Tile.Water) {
        const c = this.board.center;
        const dir = tideIn(this.tick, tide) ? 1 : -1;
        const tx = dir * sign(c.x - w.pos.x), ty = dir * sign(c.y - w.pos.y);
        const mv = (tx || ty) && wispMove(this.board, w.pos, tx, ty, Math.abs(c.x - w.pos.x), Math.abs(c.y - w.pos.y));
        const to = mv && !mv.bounce ? pt(w.pos.x + mv.step[0], w.pos.y + mv.step[1]) : null;
        if (to && !(this.tideStaysWet && this.board.tile(to) !== Tile.Water)) w.pos = to;
      }
      return;
    }
    w.skate = null;
    // Sent home by a push (run 1): it arcs in to the fire, round anything in its way.
    const hm = samePt(w.target, this.board.center) ? this.homing.get(w.id) : undefined;
    const home = hm && this.stepHome(w, hm);
    const mv = hm ? (home ? { step: home, bounce: null } : null) : wispMove(this.board, w.pos, sign(w.target.x - w.pos.x), sign(w.target.y - w.pos.y), Math.abs(w.target.x - w.pos.x), Math.abs(w.target.y - w.pos.y));
    if (!mv) {
      // A pull stopped dead by a stone's corner: with the tell on, his staff slips (the water law's grey beam) until he
      // reaches again, rather than holding a light that never moves (the gameplay thread, run 6 bots, 1 Dec).
      if (this.blockTell && w.holder !== null) {
        const p = this.players.find((q) => q.id === w.holder);
        if (p && p.mode === "pull" && p.action.kind === "staff" && p.action.wisp === w.id) p.slipped = true;
      }
      w.target = null;
      return;
    }
    if (mv.bounce) {
      // Off a crystal: it flies straight on the new way, out of every staff's grip.
      w.target = null;
      w.skate = mv.bounce;
      w.glide = CRYSTAL_FLIGHT - 1;
      this.letGo(w);
      w.pos = pt(w.pos.x + mv.step[0], w.pos.y + mv.step[1]);
      return;
    }
    const [dx, dy] = mv.step;
    // Law 2: a pull or fling without a water light stops at the bank instead of going out on the water.
    const next = pt(w.pos.x + dx, w.pos.y + dy);
    if (this.lawWater(next) && !this.lawWater(w.pos) && !this.hasLight(w.holder) && !w.pullers.some((id) => this.hasLight(id))) {
      w.target = null;
      if (w.holder != null) this.bankStops.push({ tick: this.tick, player: w.holder, wisp: w.id, water: next });
      return;
    }
    // Gravity: the tile that climbs a ledge takes two ticks, and a wisp coming down one runs a tile further.
    const rise = this.board.level(next) - this.board.level(w.pos);
    if (rise > 0 && !(w.climb && w.climb.x === w.pos.x + dx && w.climb.y === w.pos.y + dy)) {
      w.climb = next;
      return;
    }
    w.climb = null;
    w.pos = pt(w.pos.x + dx, w.pos.y + dy);
    if (rise < 0 && !samePt(w.pos, w.target)) {
      const on = wispMove(this.board, w.pos, sign(w.target.x - w.pos.x), sign(w.target.y - w.pos.y), Math.abs(w.target.x - w.pos.x), Math.abs(w.target.y - w.pos.y));
      if (on && !on.bounce && this.board.level(pt(w.pos.x + on.step[0], w.pos.y + on.step[1])) === this.board.level(w.pos)) w.pos = pt(w.pos.x + on.step[0], w.pos.y + on.step[1]);
    }
    if (samePt(w.pos, w.target)) w.target = null;
    // On ice it keeps its way: the moment nobody is pulling it, it skates on.
    if (isSlick(this.board.tile(w.pos)) && !this.board.inBankZone(w.pos)) w.skate = pt(dx, dy);
  }

  /** The last tick each quarter's gates stay open, where slabs hold them a while (see Gimmicks.plateHold). */
  private plateUntil = new Map<string, number>();

  /**
   * Open and shut the gates for this tick: by the clock (portcullises) or by who stands on the
   * pressure plates. Shut, a gate is wall, but it never drops on a wisp or a lamplighter in it.
   */
  private setGates() {
    const { portcullis, plates, sideDoors, gateTurns } = this.shrine.gimmicks;
    const now = plates ? platesHeld(this.board, this.players) : null;
    const hold = this.shrine.gimmicks.plateHold ?? 0;
    if (now) for (const q of now) this.plateUntil.set(q, this.tick + hold);
    const held = now && hold ? new Set([...this.plateUntil].filter(([, t]) => t >= this.tick).map(([q]) => q)) : now;
    let changed = false;
    for (const g of this.gates) {
      const i = g.p.y * this.board.width + g.p.x;
      const open = held ? held.has(quarterOf(g.dx, g.dy)) : gateTurns ? gateTurnOpen(this.tick, gateTurns, g.dx, g.dy) : sideDoors ? sideDoorOpen(this.tick, sideDoors, g.dy) : gateOpen(this.tick, portcullis!, g.dx, g.dy);
      const blocked = this.wisps.some((w) => samePt(w.pos, g.p)) || this.players.some((p) => samePt(p.pos, g.p));
      const t = open || blocked ? Tile.Gate : Tile.Wall;
      if (this.board.tiles[i] !== t) {
        this.board.tiles[i] = t;
        changed = true;
      }
    }
    for (const a of this.waysIn) {
      const i = a.p.y * this.board.width + a.p.x, shut = a.beside.some((q) => held!.has(q));
      if (shut === a.shut) continue;
      if (shut && (this.board.tiles[i] !== Tile.Floor || this.wisps.some((w) => samePt(w.pos, a.p)) || this.players.some((p) => samePt(p.pos, a.p)))) continue;
      a.shut = shut;
      this.board.tiles[i] = shut ? Tile.Wall : Tile.Floor;
      changed = true;
    }
    if (changed) this.board.version++;
  }

  /** Move the water a tick on down the channels. Anyone its front reaches rides it to the pool. */
  private runSluice() {
    const lay = this.sluice!, b = this.board, W = b.width, { wave } = this.shrine.gimmicks.sluice!;
    let changed = false;
    for (const t of lay.tiles.values()) {
      const tile = sluiceTile(sluiceWet(t, this.sluiceEnds, this.tick, wave));
      if (b.tiles[t.i] === tile) continue;
      b.tiles[t.i] = tile;
      changed = true;
    }
    if (!changed) return;
    b.version++;
    for (const p of this.players) {
      const t = lay.tiles.get(p.pos.y * W + p.pos.x);
      if (!t || this.rides.has(p.id) || b.tile(p.pos) !== Tile.Water) continue;
      const way: Pt[] = [];
      for (let at = this.downstream(p.pos); at && lay.tiles.has(at.y * W + at.x); at = this.downstream(at)) way.push(at);
      way.push(lay.banks[t.end]![t.side]!);
      this.rides.set(p.id, way);
    }
  }

  /** The next tile down a channel from p: one nearer the pool, straight on if it can be. Null off the channels. */
  private downstream(p: Pt): Pt | null {
    const lay = this.sluice!, W = this.board.width, t = lay.tiles.get(p.y * W + p.x);
    if (!t) return null;
    const c = this.board.center;
    let best: Pt | null = null, score = Infinity;
    for (const d of DIRS) {
      const n = pt(p.x + d.x, p.y + d.y), q = lay.tiles.get(n.y * W + n.x);
      const next = t.left === 0 ? this.board.inBankZone(n) : q && q.end === t.end && q.side === t.side && q.left < t.left;
      if (!next || !this.board.canStep(p, d.x, d.y, Mover.Wisp)) continue;
      const s = Math.hypot(n.x - c.x, n.y - c.y);
      if (s < score) [score, best] = [s, n];
    }
    return best;
  }

  /**
   * The way on foot from `from` to `to`, going by where the water will lie once any wave has run its course. By the
   * water as it is this tick, someone crossing a footbridge would set off for a shore their own wheel is cutting off,
   * turn back over the wheel, and so on for ever.
   */
  private sluiceWay(from: Pt, to: Pt): Pt[] {
    const b = this.board, tiles = b.tiles.slice();
    for (const t of this.sluice!.tiles.values()) tiles[t.i] = sluiceTile(this.sluiceEnds[t.end]!.open === t.side);
    const settled = new Board(b.width, b.height, tiles);
    settled.beds = b.beds;
    settled.raised = b.raised;
    settled.torches = b.torches;
    const way = settled.walkPath(from, to), end = way.at(-1);
    return end && samePt(end, to) ? way : b.walkPath(from, to);
  }

  /** Someone has run onto p: if it is a wheel that will turn, that end's water changes channels. Says whether one did. */
  private tryWheel(p: Pt): boolean {
    let turned = false;
    this.sluice!.wheels.forEach((at, end) => {
      const e = this.sluiceEnds[end]!;
      if (!samePt(at, p) || this.tick < e.free) return;
      e.open = 1 - e.open;
      e.turned = this.tick;
      e.free = this.tick + this.shrine.gimmicks.sluice!.lock;
      turned = true;
    });
    return turned;
  }

  /**
   * The Great Wheel swings an eighth of a turn: everyone standing on a spoke, and every wisp over
   * one, rides round with it to the matching place on the next point of the rim.
   */
  private turnWheel() {
    const lay = this.bridges!;
    const b = this.board;
    const c = b.center;
    const arm = new Map(lay.spokes.map((s) => [s.i, s.k]));
    const ride = (pos: Pt): Pt => {
      const k = arm.get(pos.y * b.width + pos.x);
      if (k === undefined || b.tile(pos) !== Tile.Spoke) return pos;
      const dx = pos.x - c.x, dy = pos.y - c.y;
      const tx = c.x + (dx - dy) * Math.SQRT1_2, ty = c.y + (dx + dy) * Math.SQRT1_2;
      let best = pos, bd = Infinity;
      for (const s of lay.spokes) {
        if (s.k !== (k + 1) % 8) continue;
        const d = Math.hypot((s.i % b.width) - tx, Math.floor(s.i / b.width) - ty);
        if (d < bd) [bd, best] = [d, pt(s.i % b.width, Math.floor(s.i / b.width))];
      }
      return best;
    };
    for (const p of this.players) {
      const to = ride(p.pos);
      if (samePt(to, p.pos)) continue;
      p.pos = to;
      // The way it was walking no longer starts under its feet: find it again from here.
      p.path = [];
      p.pathGoal = null;
    }
    for (const w of this.wisps) w.pos = ride(w.pos);
    // An Evil Eye's offspring standing on a spoke rides round too, so the turn never leaves it over the pit.
    for (const e of this.eyes) e.pos = ride(e.pos);
  }

  /** Lay this tick's steam: a cloud over every vent that's puffing. It hides what's inside, but walkers and wisps go through. */
  private setSteam() {
    const st = this.shrine.gimmicks.steam!;
    const b = this.board;
    const fog = b.fog ?? (b.fog = new Uint8Array(b.width * b.height));
    fog.fill(0);
    this.steamAt.forEach((v, i) => {
      if (!steamOn(this.tick, st.period, st.on, i)) return;
      for (let y = Math.floor(v.y - st.r); y <= Math.ceil(v.y + st.r); y++)
        for (let x = Math.floor(v.x - st.r); x <= Math.ceil(v.x + st.r); x++)
          if (b.inside(pt(x, y)) && Math.hypot(x - v.x, y - v.y) <= st.r) fog[y * b.width + x] = 1;
    });
  }

  /**
   * Raise and lower Ember Road's bridges for this tick. Up, a bridge is lava (wisps float over, nobody
   * walks), but it never rises under a lamplighter standing on it.
   */
  private steamAt: Pt[] = [];

  private setBridges() {
    const lay = this.bridges!;
    const b = this.board;
    const down = bridgesDown(lay, b.width, this.tick, this.shrine.gimmicks.turntable, this.players);
    const on = new Set(this.players.map((p) => p.pos.y * b.width + p.pos.x));
    let changed = false;
    const set = (i: number, kind: Tile) => {
      const t = down.has(i) || on.has(i) ? kind : Tile.Water;
      if (b.tiles[i] !== t) {
        b.tiles[i] = t;
        changed = true;
      }
    };
    for (const s of lay.spans) for (const i of s.tiles) set(i, Tile.Bridge);
    for (const s of lay.spokes) set(s.i, Tile.Spoke);
    if (changed) b.version++;
  }

  /**
   * Thin ice. Stepping onto an ice tile cracks it a little; once it has taken THIN_ICE.steps it breaks
   * to water the moment nobody is standing on it, and freezes back THIN_ICE.refreeze ticks later.
   */
  private iceTick() {
    const b = this.board;
    let changed = false;
    const on = new Set<number>();
    for (const p of this.players) {
      const i = p.pos.y * b.width + p.pos.x;
      on.add(i);
      if (this.stoodOn.get(p.id) !== i) {
        this.stoodOn.set(p.id, i);
        if (b.tiles[i] === Tile.Ice) this.iceSteps.set(i, (this.iceSteps.get(i) ?? 0) + 1);
      }
    }
    for (const i of this.glided) if (b.tiles[i] === Tile.Ice) this.iceSteps.set(i, (this.iceSteps.get(i) ?? 0) + 1);
    this.glided = [];
    for (const [i, n] of this.iceSteps) {
      if (n < THIN_ICE.steps || on.has(i)) continue;
      b.tiles[i] = Tile.Water;
      this.iceSteps.delete(i);
      this.iceBroken.set(i, this.tick + THIN_ICE.refreeze);
      changed = true;
    }
    for (const [i, at] of this.iceBroken) {
      if (this.tick < at) continue;
      b.tiles[i] = Tile.Ice;
      this.iceBroken.delete(i);
      changed = true;
    }
    if (changed) b.version++;
  }

  /** Each sandbar tile, and the dry tile the water floats you to from it. */
  private floats = new Map<number, Pt>();

  /** The sandbars flood or dry out. It comes after everyone has moved, so whoever is still on one is caught and floats off. */
  private tideTick(s: { low: number; high: number }) {
    const high = sandbarsFlooded(this.tick, s);
    if (high === sandbarsFlooded(this.tick - 1, s)) return;
    const b = this.board, W = b.width, now = high ? Tile.Water : Tile.Sandbar;
    for (const i of this.floats.keys()) {
      // Under an Earth Wall the ground changes all the same.
      const wall = this.walls.find((w) => w.y * W + w.x === i);
      if (wall) wall.under = now;
      else b.tiles[i] = now;
    }
    b.version++;
    if (!high) return;
    for (const p of this.players) {
      const to = this.floats.get(p.pos.y * W + p.pos.x);
      if (!to) continue;
      p.pos = to;
      // Its way on no longer starts under its feet: find it again from here.
      p.path = [];
      p.pathGoal = null;
    }
    for (const e of this.eyes) e.pos = this.floats.get(e.pos.y * W + e.pos.x) ?? e.pos;
  }

  private pairStones() {
    const W = this.board.width;
    for (const [ax, ay, bx, by] of this.shrine.gimmicks.stones ?? []) {
      this.stones.set(ay! * W + ax!, by! * W + bx!);
      this.stones.set(by! * W + bx!, ay! * W + ax!);
    }
    for (const [ax, ay, bx, by] of this.shrine.gimmicks.portals ?? []) this.stones.set(ay! * W + ax!, by! * W + bx!);
    for (const [x, y] of this.shrine.gimmicks.escapes ?? []) this.escapes.add(y! * W + x!);
  }

  /** Thornwood Maze: find the thin hedges, pair the stones, and set out the fists and roamers. */
  private growMaze() {
    const b = this.board, W = b.width, gm = this.shrine.gimmicks;
    for (const h of mazePlan(this.shrine)) this.hedges.push({ tiles: h.tiles, under: h.under, cut: 0, downUntil: 0, kind: h.kind, hearth: h.hearth, group: h.group, solid: h.kind === "old" });
    this.pairStones();
    const c = b.center;
    (gm.groves ?? []).forEach(([fx, fy, px, py], i) => {
      const prize = pt(c.x + px!, c.y + py!);
      this.fists.push({ id: i, pos: pt(c.x + fx!, c.y + fy!), prize, face: Math.atan2(py! - fy!, px! - fx!), state: "float", until: 0, target: null, firedAt: -99, nextPrize: MAZE.grove, had: false });
    });
    // The roamers: one out in each half of the maze, a half turn apart.
    for (let i = 0; i < MAZE.roamers; i++) {
      const s = i % 2 ? -1 : 1, far = 12 + 10 * Math.floor(i / 2);
      const at = this.nearestFree(pt(c.x + s * far, c.y + s * far), 0);
      this.eyes.push({ id: this.eyeIds++, guild: 0, pos: at, prev: at, wakeAt: 0, until: 1e9, warn: null, warnUntil: 0, nextJump: 1e9, face: 0, roam: { anchor: at, path: [] } });
    }
  }

  /** An offspring eats an orb: it is gone from where it was and appears somewhere new. True if it was solar charged. */
  private eatWisp(w: Wisp) {
    // (A wisp aboard the Ferry is out of everything's reach.)
    if (this.stowed.has(w.id)) return false;
    const full = w.solar > this.tick;
    // In Dark Harvest an eaten golden wisp is spent, as a banked one is: its quarter waits for the next.
    if (this.opts.harvest) w.golden = false;
    this.unlink(w);
    for (const o of this.wisps) if (o.lead === w.id) o.lead = null;
    this.letGo(w);
    w.drift = false;
    w.coastBy = null;
    w.frozen = 0;
    w.solar = 0;
    w.skate = null;
    w.glide = 0;
    w.relay = 0;
    this.placeWisp(w, new Set(this.wisps.filter((o) => o !== w).map((o) => key(o.pos))));
    w.prev = w.pos;
    return full;
  }

  /** A roamer with nobody to stare at: it walks the lanes to somewhere picked at random, then somewhere else. */
  private roamStep(e: Offspring) {
    const b = this.board, r = e.roam!;
    for (let tries = 0; tries < 2; tries++) {
      const next = r.path[0];
      if (next && b.canStep(e.pos, next.x - e.pos.x, next.y - e.pos.y, Mover.Walker)) {
        r.path.shift();
        e.face = Math.atan2(next.y - e.pos.y, next.x - e.pos.x);
        e.pos = next;
        r.anchor = next;
        return;
      }
      // Nowhere to go, or a hedge grew back across the way: somewhere new, up to 30 tiles off.
      for (let k = 0; k < 12; k++) {
        const q = pt(e.pos.x + this.rng.int(61) - 30, e.pos.y + this.rng.int(61) - 30);
        if (!b.inside(q) || b.tile(q) !== Tile.Floor) continue;
        r.path = b.walkPath(e.pos, q);
        if (r.path.length) break;
      }
    }
  }

  /** Is this tile on one of Dark Harvest's light bands? */
  onBand(q: Pt) {
    const plan = this.shrine.gimmicks.harvest, c = this.board.center;
    return !!plan && inBand(plan, q.x - c.x, q.y - c.y, this.tick);
  }

  /** Dark Harvest: a gatherer who walks onto a lantern line's post takes the line, and slides to the far post. */
  private lineTick() {
    const W = this.board.width;
    for (const p of this.players) {
      const h = p.hv;
      if (!h || h.role !== "gatherer" || h.ride || h.rode === this.tick || !p.moved || samePt(p.pos, p.prev)) continue;
      const to = this.linePosts.get(p.pos.y * W + p.pos.x);
      if (to) this.takeLine(p, h, to);
    }
  }

  /** Off along the line from the post they stand on to the far one. */
  private takeLine(p: Lamplighter, h: HarvestRole, to: Pt) {
    // Every tile of the straight run, so the slide is drawn tile by tile and a gaze can still find them.
    const n = Math.max(Math.abs(to.x - p.pos.x), Math.abs(to.y - p.pos.y));
    h.ride = Array.from({ length: n }, (_, i) => pt(Math.round(p.pos.x + ((to.x - p.pos.x) * (i + 1)) / n), Math.round(p.pos.y + ((to.y - p.pos.y) * (i + 1)) / n)));
    p.action = { kind: "idle" };
    p.beam = null;
    p.path = [];
    p.pathGoal = null;
  }

  /** The lantern line post within `HARVEST.board` tiles of a lamplighter, the nearest if two are: the one a Ride order takes. */
  linePostNear(at: Pt): Pt | null {
    const W = this.board.width;
    let best: Pt | null = null, d = Infinity;
    for (const i of this.linePosts.keys()) {
      const q = pt(i % W, Math.floor(i / W)), e = Math.hypot(q.x - at.x, q.y - at.y);
      if (cheb(q, at) <= HARVEST.board && e < d) (best = q), (d = e);
    }
    return best;
  }

  /** Arrive on a teleport stone on foot and you are at its partner; step off and on again to go back. */
  private stoneTick() {
    const W = this.board.width;
    for (const p of this.players) {
      if (!p.moved || samePt(p.pos, p.prev) || (p.hv && p.hv.role !== "gatherer")) continue;
      const k = p.pos.y * W + p.pos.x;
      // An escape teleporter: straight back to your own home.
      const home = this.escapes.has(k) ? this.nearestFree(this.shrine.starts[p.guild]?.[0] ?? this.board.center, 0) : null;
      const to = home ? home.y * W + home.x : this.stones.get(k);
      if (to === undefined) continue;
      p.portFrom = p.pos;
      p.pos = pt(to % W, Math.floor(to / W));
      p.path = [];
      p.pathGoal = null;
      if (p.action.kind === "walk") p.action = { kind: "idle" };
      p.ported = this.tick;
    }
  }

  /**
   * Stand still beside a thin hedge and you cut it through; it grows back once nothing stands in the gap.
   * The maze shifts by itself too: fire hedges stand open round the bonfire's hearth, gates open and shut
   * on their beat, and every so often a few more old hedges thin. Whatever shuts gives `MAZE.bud` ticks
   * of warning and waits for the gap to be empty.
   */
  private hedgeTick() {
    const b = this.board, W = b.width;
    let changed = false;
    // Growing season: the next old hedges on every side thin into ones that can be cut.
    if (this.tick > 0 && this.tick % MAZE.thinEvery === 0) {
      const turns = this.teams > 2 ? 4 : 2, old = this.hedges.filter((h) => h.kind === "old");
      // Old hedges come in sets of turned copies; a set on the axis is shorter, so count whole sets by their tiles.
      let sets = 0;
      while (sets < MAZE.thinPer && this.hedgesThin < old.length) {
        const first = old[this.hedgesThin]!;
        const images = new Set(this.turned(first.tiles, turns));
        while (this.hedgesThin < old.length && images.has(old[this.hedgesThin]!.tiles[0]!)) {
          const h = old[this.hedgesThin++]!;
          h.solid = false;
          for (const i of h.tiles) b.tiles[i] = Tile.Hedge;
          changed = true;
        }
        sets++;
      }
    }
    const fireAt = this.opts.bonfire ? this.shrine.hearths.findIndex((q) => samePt(q, this.bonfireAt)) : -1;
    for (const h of this.hedges) {
      if (h.solid) continue;
      if (h.kind === "fire" || h.kind === "gate") {
        const gate = h.kind === "gate" ? gatePhase(this.tick, h.group ?? 0) : null;
        const want = gate ? gate.open : h.hearth === fireAt;
        if (want) {
          // Open, or stay open: a gate until its beat ends, a fire hedge for as long as the fire stays.
          const until = gate ? this.tick + gate.left : 1e9;
          if (!h.downUntil) {
            for (const i of h.tiles) b.tiles[i] = h.under;
            changed = true;
          }
          h.downUntil = until;
          continue;
        }
        if (!h.downUntil) continue;
        // The fire has gone: the warning starts now.
        if (h.downUntil >= 1e9) h.downUntil = this.tick + MAZE.bud;
      }
      if (h.downUntil) {
        if (this.tick < h.downUntil) continue;
        const on = (q: Pt) => h.tiles.includes(q.y * W + q.x);
        if (this.players.some((p) => on(p.pos)) || this.wisps.some((w) => on(w.pos)) || this.eyes.some((e) => on(e.pos)) || this.tokens.some((t) => on(pt(t.x, t.y)))) continue;
        // Something set down in the gap (a conjured wall): wait for it to go.
        if (h.tiles.some((i) => b.tiles[i] !== h.under)) continue;
        for (const i of h.tiles) b.tiles[i] = h.kind === "fire" || h.kind === "gate" ? Tile.Wall : Tile.Hedge;
        h.downUntil = 0;
        h.cut = 0;
        changed = true;
        continue;
      }
      if (h.kind === "fire" || h.kind === "gate") continue;
      const beside = this.players.some((p) => !p.moved && p.heldUntil <= this.tick && h.tiles.some((i) => Math.abs((i % W) - p.pos.x) + Math.abs(Math.floor(i / W) - p.pos.y) === 1));
      h.cut = beside ? h.cut + 1 : 0;
      if (h.cut < MAZE.cut) continue;
      for (const i of h.tiles) b.tiles[i] = h.under;
      h.downUntil = this.tick + MAZE.regrow;
      changed = true;
    }
    if (changed) b.version++;
  }

  /** The first tile of each turned copy of a block of tiles (itself included). */
  private turned(tiles: number[], turns: number): number[] {
    const W = this.board.width, c = this.board.center;
    let cur = tiles;
    const out = [Math.min(...cur)];
    for (let k = 1; k < turns; k++) {
      cur = cur.map((i) => {
        const x = i % W, y = Math.floor(i / W);
        return turns === 2 ? (2 * c.y - y) * W + (2 * c.x - x) : (c.y + (x - c.x)) * W + (c.x - (y - c.y));
      });
      out.push(Math.min(...cur));
    }
    return out;
  }

  /**
   * The fists that guard the groves. Each floats closed over its grove until it sees someone, then
   * opens and charges, turning after them. Its blast catches everyone in it as a roamer's gaze would,
   * unless a wisp is in the blast: then nobody is caught and the fist drops asleep.
   */
  /**
   * Thornwood's Tailwinds: on their own clock (nothing to do with the room's random power-ups),
   * one appears on a lane away from the groves, with its twin the same walk from every other gate,
   * so no guild is nearer. At most `speedSets` such sets lie about at once.
   */
  private tailwindTick() {
    if (this.tick === 0 || this.tick % MAZE.speedEvery !== 0) return;
    const turns = this.teams > 2 ? 4 : 2;
    if (this.tokens.filter((t) => t.kind === "speed").length >= MAZE.speedSets * turns) return;
    const b = this.board, c = b.center;
    const images = (p: Pt) => {
      const out = [p];
      for (let k = 1; k < turns; k++) {
        const q = out[k - 1]!, dx = q.x - c.x, dy = q.y - c.y;
        out.push(turns === 2 ? pt(c.x - dx, c.y - dy) : pt(c.x - dy, c.y + dx));
      }
      return out;
    };
    const busy = new Set([...this.wisps.map((w) => key(w.pos)), ...this.players.map((p) => key(p.pos)), ...this.tokens.map((t) => key(t))]);
    const ok = (q: Pt) =>
      b.tile(q) === Tile.Floor && !busy.has(key(q)) && this.fists.every((f) => cheb(f.prize, q) > MAZE.speedClear && cheb(f.pos, q) > MAZE.speedClear) && cheb(q, c) > MAZE.speedClear;
    const spots = this.shrine.spawnField.filter((q) => images(q).every(ok));
    if (spots.length === 0) return;
    for (const q of images(spots[this.rng.int(spots.length)]!)) this.tokens.push({ id: this.tokenIds++, kind: "speed", x: q.x, y: q.y, until: this.tick + MAZE.speedLife });
  }

  private fistTick() {
    this.tailwindTick();
    for (const f of this.fists) {
      // Its grove's Solar Jump: always the same power-up, and always there again a while after it is taken.
      const has = this.tokens.some((t) => t.x === f.prize.x && t.y === f.prize.y);
      if (f.had && !has) f.nextPrize = this.tick + MAZE.grove;
      if (!has && this.tick >= f.nextPrize) this.tokens.push({ id: this.tokenIds++, kind: "jump", x: f.prize.x, y: f.prize.y, until: 1e9 });
      f.had = has || this.tick >= f.nextPrize;
      const people = this.players.filter((p) => p.spareUntil <= this.tick);
      const sees = (q: Pt) => Math.hypot(q.x - f.pos.x, q.y - f.pos.y) <= MAZE.fistSight + 0.5 && this.board.canSee(f.pos, q);
      if (f.state === "asleep" || f.state === "rest") {
        if (this.tick < f.until) continue;
        f.state = "float";
      }
      if (f.state === "float") {
        const seen = people.filter((p) => sees(p.pos)).sort((a, b) => Math.hypot(a.pos.x - f.pos.x, a.pos.y - f.pos.y) - Math.hypot(b.pos.x - f.pos.x, b.pos.y - f.pos.y))[0];
        if (!seen) continue;
        f.state = "charge";
        f.target = seen.id;
        f.until = this.tick + MAZE.fistCharge;
        f.face = Math.atan2(seen.pos.y - f.pos.y, seen.pos.x - f.pos.x);
        continue;
      }
      const tgt = this.players.find((p) => p.id === f.target);
      if (tgt && sees(tgt.pos)) this.turnEye(f as unknown as Offspring, tgt.pos, POWER.eyeTrack);
      if (this.tick < f.until) continue;
      f.firedAt = this.tick;
      f.target = null;
      const hit = (q: Pt) => inBlast(f, q) && this.board.canSee(f.pos, q);
      if (this.wisps.some((w) => hit(w.pos))) {
        f.state = "asleep";
        f.until = this.tick + MAZE.fistSleep;
        continue;
      }
      for (const p of people) {
        if (!hit(p.pos)) continue;
        this.scores[p.guild] = Math.max(0, this.scores[p.guild]! - POWER.eyeCost);
        p.spareUntil = this.tick + POWER.eyeSpare;
        p.hurtAt = this.tick;
        p.hurtBy = "eye";
      }
      f.state = "rest";
      f.until = this.tick + MAZE.fistRest;
    }
  }

  /** A Freeze power-up freezes the broken thin ice inside its blast back at once. */
  private refreezeIce(at: Pt, r: number) {
    const W = this.board.width;
    let changed = false;
    for (const i of [...this.iceBroken.keys()]) {
      if (Math.hypot((i % W) - at.x, Math.floor(i / W) - at.y) > r) continue;
      this.board.tiles[i] = Tile.Ice;
      this.iceBroken.delete(i);
      changed = true;
    }
    if (changed) this.board.version++;
  }

  /** Ticks each lantern has catch from any wisp passing beside them, and their bridges are only there while they burn. */
  private lanternTick() {
    const b = this.board;
    const W = b.width;
    const on = new Set(this.players.map((p) => p.pos.y * W + p.pos.x));
    let changed = false;
    for (const l of this.lanterns) {
      const lx = l.lamp % W, ly = Math.floor(l.lamp / W);
      if (this.wisps.some((w) => Math.abs(w.pos.x - lx) <= 1 && Math.abs(w.pos.y - ly) <= 1)) l.until = this.tick + LANTERN_BURN;
      const lit = this.tick < l.until;
      for (const i of l.tiles) {
        const t = lit || on.has(i) ? Tile.Glow : Tile.Water;
        if (b.tiles[i] !== t) {
          b.tiles[i] = t;
          changed = true;
        }
      }
    }
    if (changed) b.version++;
  }

  /** Lay the sundial's shadows where they fall on this tick. */
  private setShade() {
    const b = this.board;
    const shade = b.shade ?? (b.shade = new Uint8Array(b.width * b.height));
    shade.fill(0);
    for (const p of sundialTiles(b, sundialStep(this.tick, this.shrine.gimmicks.sundial!))) shade[p.y * b.width + p.x] = 1;
    b.version++;
  }

  /** Lay this tick's mist: it hides what's behind it, but walkers and wisps go through. */
  private setMist() {
    const b = this.board;
    const fog = b.fog ?? (b.fog = new Uint8Array(b.width * b.height));
    fog.fill(0);
    for (const m of mistBanks(this.tick, b.center))
      for (let y = Math.floor(m.y - m.r); y <= Math.ceil(m.y + m.r); y++)
        for (let x = Math.floor(m.x - m.r); x <= Math.ceil(m.x + m.r); x++)
          if (b.inside(pt(x, y)) && Math.hypot(x - m.x, y - m.y) <= m.r) fog[y * b.width + x] = 1;
  }

  /**
   * Moss creeps: a tuft spreads to a free tile next to it, or now and then a new one takes root
   * out in the field. It grows the same on every guild's side.
   */
  private growMoss() {
    if (this.mossHp.size >= MOSS_MAX) return;
    const b = this.board, W = b.width, c = b.center;
    const tufts = [...this.mossHp.keys()];
    let at: Pt;
    if (this.rng.next() < 0.25 && this.shrine.spawnField.length) at = this.shrine.spawnField[this.rng.int(this.shrine.spawnField.length)]!;
    else {
      const i = tufts[this.rng.int(tufts.length)]!;
      const d = DIRS[this.rng.int(4)]!;
      at = pt((i % W) + d.x, Math.floor(i / W) + d.y);
    }
    const dx = at.x - c.x, dy = at.y - c.y;
    const images = this.teams === 4 ? [pt(dx, dy), pt(-dy, dx), pt(-dx, -dy), pt(dy, -dx)] : [pt(dx, dy), pt(-dx, -dy)];
    const taken = (q: Pt) => this.wisps.some((w) => samePt(w.pos, q)) || this.players.some((p) => samePt(p.pos, q));
    const spots = images.map((o) => pt(c.x + o.x, c.y + o.y));
    // Never in the court or on anything: only plain ground well out from the archways.
    if (cheb(at, c) < 8 || spots.some((q) => b.tile(q) !== Tile.Floor || taken(q))) return;
    for (const q of spots) {
      b.tiles[q.y * W + q.x] = Tile.Moss;
      this.mossHp.set(q.y * W + q.x, MOSS_HP);
    }
    b.version++;
  }

  /** A fresh tap on a wisp the moss is holding back tears at the tuft in its way. */
  private chipMoss(p: Lamplighter, w: Wisp) {
    const off = flingOffset(p.pos, w.pos, p.mode);
    const sx = sign(off.x), sy = sign(off.y);
    if (!sx && !sy) return;
    const W = this.board.width;
    for (const d of [pt(sx, sy), pt(sx, 0), pt(0, sy)]) {
      if (!d.x && !d.y) continue;
      const q = pt(w.pos.x + d.x, w.pos.y + d.y);
      const i = q.y * W + q.x;
      const hp = this.mossHp.get(i);
      if (hp === undefined) continue;
      if (hp > 1) this.mossHp.set(i, hp - 1);
      else {
        this.mossHp.delete(i);
        this.board.tiles[i] = Tile.Floor;
        this.board.version++;
      }
      return;
    }
  }

  /** One tile nearer the bank zone along the glyphs' flow, or null if there's no way. */
  private flowStep(p: Pt): Pt | null {
    const f = this.flow!, W = this.board.width;
    const d = f[p.y * W + p.x]!;
    if (d <= 0) return null;
    for (const dir of DIRS) {
      const n = pt(p.x + dir.x, p.y + dir.y);
      if (this.board.inside(n) && f[n.y * W + n.x] === d - 1 && this.board.canStep(p, dir.x, dir.y, Mover.Wisp)) return n;
    }
    return null;
  }

  /** Every staff on this wisp lets go. */
  private letGo(w: Wisp) {
    for (const p of this.players) {
      if (this.twin.get(p.id) === w.id) this.twin.delete(p.id);
      if (p.action.kind === "staff" && p.action.wisp === w.id) {
        p.action = { kind: "idle" };
        p.beam = null;
        // Holding two: the other one is now the staff's own.
        const other = this.twin.get(p.id);
        if (other !== undefined) (this.twin.delete(p.id), (p.action = { kind: "staff", wisp: other }));
      }
    }
  }

  /** The ground by each guild's gate, where its sure wisps wait (big shrines only). */
  private gateField: Pt[][] | null = null;

  /** Tiles a wisp can appear on within a few steps of each guild's start. */
  private gateSpots(): Pt[][] {
    if (this.gateField) return this.gateField;
    const b = this.board;
    return (this.gateField = this.shrine.starts.map((st) => {
      const s = st[0];
      const out: Pt[] = [];
      if (!s) return out;
      for (let y = s.y - GATE_REACH; y <= s.y + GATE_REACH; y++)
        for (let x = s.x - GATE_REACH; x <= s.x + GATE_REACH; x++) {
          const p = pt(x, y);
          const t = b.inside(p) ? b.tile(p) : Tile.Edge;
          if ((t === Tile.Floor || t === Tile.High) && Math.hypot(x - s.x, y - s.y) <= GATE_REACH && !samePt(p, s)) out.push(p);
        }
      return out;
    }));
  }

  private pointFields: Pt[][] | null = null;
  /**
   * Lighthouse Point: a wisp goes where its guild is shortest of them. Each guild keeps POINT_WISPS.isle on every dark
   * island and .home at home, so one banked comes back on the same ground. None lie on the lighthouse island (see pointGold).
   */
  private placePointWisp(w: Wisp, taken: Set<string>): boolean {
    const plan = this.shrine.gimmicks.harvest, isles = plan?.isles;
    if (!plan || !isles) return false;
    const b = this.board, c = b.center, n = isles.dark.length, tiers = SHADES.tiers.length;
    // Grounds: the dark islands, then the lighthouse island's tiers, then (last) home.
    const ground = (q: Pt) => {
      const r = harvestQuarter(plan, q.x - c.x, q.y - c.y);
      return r >= ISLE0 ? r - ISLE0 : r === PLAZA ? n + Math.min(tiers - 1, b.level(q)) : n + tiers;
    };
    // (For the count, the lighthouse island is one ground: a guild's wisps there lie on any of its tiers.)
    const one = (k: number) => (k < n ? k : k < n + tiers ? n : n + 1);
    if (!this.pointFields) {
      const fields: Pt[][] = Array.from({ length: n + tiers }, () => []);
      for (const q of this.shrine.spawnField) {
        const k = ground(q);
        if (k < n || (k < n + tiers && b.level(q) === 0)) fields[k]!.push(q);
      }
      // The upper tiers are not in the shrine's field: any open floor there, off the stairs and the teleporters, a step clear of the braziers.
      const W = b.width, gm = this.shrine.gimmicks;
      const stones = new Set([...(gm.portals ?? []).flatMap(([ax, ay, bx, by]) => [ay! * W + ax!, by! * W + bx!]), ...(gm.escapes ?? []).map(([x, y]) => y! * W + x!)]);
      const byBrazier = (q: Pt) => {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (b.inside(pt(q.x + dx, q.y + dy)) && b.tile(pt(q.x + dx, q.y + dy)) === Tile.Brazier) return true;
        return false;
      };
      for (let y = c.y - isles.light; y <= c.y + isles.light; y++)
        for (let x = c.x - isles.light; x <= c.x + isles.light; x++) {
          const q = pt(x, y);
          if (!b.inside(q) || b.level(q) < 1 || !b.passable(q, Mover.Walker) || b.tile(q) === Tile.Stair || stones.has(y * W + x) || byBrazier(q)) continue;
          if (harvestQuarter(plan, x - c.x, y - c.y) === PLAZA) fields[n + Math.min(tiers - 1, b.level(q))]!.push(q);
        }
      this.pointFields = fields;
    }
    const have = new Array<number>(n + 2).fill(0);
    for (const o of this.wisps) if (o !== w && o.guild === w.guild) have[one(ground(o.pos))]!++;
    const want = (k: number) => (k < n ? POINT_WISPS.isle : k === n ? 0 : POINT_WISPS.home);
    let short: number[] = [], most = 0;
    for (let k = 0; k <= n + 1; k++) {
      const d = want(k) - have[k]!;
      if (d > most) (most = d), (short = [k]);
      else if (d === most && d > 0) short.push(k);
    }
    if (!short.length) return false;
    const k = short[this.rng.int(short.length)]!;
    const angle = k < n ? this.angleSpot(taken, (at) => ground(at) === k) : null;
    if (angle) {
      this.setWisp(w, angle, taken);
      return true;
    }
    const spots = k < n ? this.pointFields[k]! : this.shrine.wispSpawns[w.guild] ?? [];
    const free = spots.filter((s) => !taken.has(key(s)));
    const from = free.length ? free : spots;
    if (!from.length) return false;
    w.pos = from[this.rng.int(from.length)]!;
    w.prev = w.pos;
    w.target = null;
    w.rimTicks = 0;
    w.holder = null;
    w.grip = Grip.Free;
    taken.add(key(w.pos));
    return true;
  }

  /** Puts a wisp down, at rest and in nobody's hands. */
  private setWisp(w: Wisp, at: Pt, taken: Set<string>) {
    w.pos = at;
    w.prev = at;
    w.target = null;
    w.rimTicks = 0;
    w.holder = null;
    w.grip = Grip.Free;
    taken.add(key(at));
  }

  /**
   * A free angle spot for a wisp now and then (ANGLE.share), or null for none this time. In Bonfire it is one by the
   * hearth where the fire burns, or by the next one when it is about to leave or the first are full, so the spots are
   * worth something when they fill. `among`: only these.
   */
  private angleSpot(taken: Set<string>, among?: (at: Pt) => boolean): Pt | null {
    const all = this.shrine.angles;
    // The spots lead to hearths and braziers, which only these two modes light.
    if (!all?.length || !(this.opts.bonfire || this.opts.harvest) || this.rng.next() >= ANGLE.share) return null;
    const reach = this.opts.harvest ? HARVEST.bank : BONFIRE.radius;
    // (A gate, a hedge or a drawbridge may stand differently now: one stand at least has to work as things are.)
    const free = all.filter((a) => !taken.has(key(a.at)) && (!among || among(a.at)) && a.stands.some((p) => pullsIn(this.board, p, a.at, a.fire, reach)));
    let from = free;
    if (this.opts.bonfire && this.bonfireNext) {
      const by = (h: Pt | null) => (h ? free.filter((a) => samePt(a.fire, h)) : []);
      const here = this.bonfireMoveIn() > ANGLE.late ? by(this.bonfireAt) : [];
      from = here.length ? here : by(this.bonfireNext);
    }
    return from.length ? from[this.rng.int(from.length)]!.at : null;
  }

  private placeWisp(w: Wisp, taken: Set<string>) {
    if (this.shrine.gimmicks.harvest?.isles && this.placePointWisp(w, taken)) return;
    // A big shrine keeps a couple of each guild's wisps by its own gate: a sure place to go when you're behind.
    const need = this.shrine.gateWisps;
    const gate = need ? this.gateSpots()[w.guild] : undefined;
    const st = this.shrine.starts[w.guild]?.[0];
    if (gate?.length && st) {
      const there = this.wisps.filter((o) => o !== w && o.guild === w.guild && Math.hypot(o.pos.x - st.x, o.pos.y - st.y) <= GATE_REACH).length;
      if (there < need) {
        const free = gate.filter((s) => !taken.has(key(s)));
        const from = free.length > 0 ? free : gate;
        w.pos = from[this.rng.int(from.length)]!;
        w.prev = w.pos;
        w.target = null;
        w.rimTicks = 0;
        w.holder = null;
        w.grip = Grip.Free;
        taken.add(key(w.pos));
        return;
      }
    }
    // One in ten comes up in an angle spot, on the maps that have them.
    const angle = this.angleSpot(taken);
    if (angle) return this.setWisp(w, angle, taken);
    const rush = this.rushUntil > this.tick;
    // Some shrines send a share of wisps farther out.
    let farField = rush ? [] : this.shrine.farField ?? [];
    if (farField.length > 0 && this.shrine.farCap > 0) {
      // Walk-in courts: leave out any court that already holds its fill of loose wisps.
      const court = this.courts();
      const held = new Map<number, number>();
      for (const o of this.wisps) {
        const c = o === w ? undefined : court.get(key(o.pos));
        if (c !== undefined) held.set(c, (held.get(c) ?? 0) + 1);
      }
      farField = farField.filter((s) => (held.get(court.get(key(s))!) ?? 0) < this.shrine.farCap);
    }
    const far = farField.length > 0 && (this.shrine.farFrom !== undefined ? w.id >= this.shrine.farFrom : this.rng.next() < this.shrine.farShare);
    // A few of those lie in the alcoves, if the shrine has any with room.
    const nooks = far && this.shrine.alcoveShare ? this.shrine.alcoves.filter((s) => !taken.has(key(s))) : [];
    if (nooks.length && this.rng.next() < this.shrine.alcoveShare) farField = nooks;
    // And some on pools, where the tide will take them, or over a river's channels, where they stay put.
    const pool = !far && this.shrine.poolField?.length > 0 && this.rng.next() < this.shrine.poolShare;
    const spawns = rush ? this.rushField : far ? farField : pool ? this.shrine.poolField : this.shrine.spawnField.length > 0 ? this.shrine.spawnField : this.shrine.wispSpawns[w.guild]!;
    // A capped court takes wisps only as its own share, never from the wider field.
    const outside = !far && this.shrine.farCap > 0 ? this.courts() : null;
    const free = spawns.filter((s) => !taken.has(key(s)) && !outside?.has(key(s)));
    const from = free.length > 0 ? free : spawns;
    w.pos = from[this.rng.int(from.length)]!;
    w.prev = w.pos;
    w.target = null;
    w.rimTicks = 0;
    w.holder = null;
    w.grip = Grip.Free;
    taken.add(key(w.pos));
  }

  private courtOf: Map<string, number> | null = null;
  /** Which court each far-field tile belongs to: tiles that touch (corners count) share one. */
  private courts() {
    if (this.courtOf) return this.courtOf;
    const of = new Map<string, number>(), tiles = new Map(this.shrine.farField.map((s) => [key(s), s]));
    let n = 0;
    for (const [k, s] of tiles) {
      if (of.has(k)) continue;
      const todo = [s];
      of.set(k, n);
      while (todo.length) {
        const a = todo.pop()!;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const b = tiles.get(key({ x: a.x + dx, y: a.y + dy }));
            if (b && !of.has(key(b))) {
              of.set(key(b), n);
              todo.push(b);
            }
          }
      }
      n++;
    }
    return (this.courtOf = of);
  }

  // ---------------------------------------------------------------- lamplighters

  private stepPlayer(p: Lamplighter) {
    const cmd = this.queued.get(p.id);
    this.queued.delete(p.id);
    // Energy for rival orbs: last tick's touch on one uses it, a tick off refills it.
    if (p.foeTouch) {
      p.energy = Math.max(0, p.energy - FOE_ENERGY.cost);
      p.spentAt = this.tick;
    } else if (this.tick - p.spentAt >= FOE_ENERGY.rest) p.energy = Math.min(FOE_ENERGY.full, p.energy + FOE_ENERGY.refill);
    p.foeTouch = false;
    // Thrown by a blowhole: they can do nothing in the air. An order given on the way is carried out on landing.
    if (this.aloft(p)) {
      if (cmd) this.queued.set(p.id, cmd);
      p.prev = p.pos;
      p.moved = false;
      p.beam = null;
      p.beam2 = null;
      return;
    }
    // Last light: a guild whose flame is out stands snuffed for the rest of the round.
    if (this.opts.lastLight && this.flames[p.guild] === 0) {
      p.prev = p.pos;
      p.moved = false;
      p.action = { kind: "idle" };
      p.beam = null;
      return;
    }
    // Dark Harvest: a mask, or someone choosing, landing, down or on a defender's strike, takes their tick here.
    if (this.harvesting && this.harvestPlayer(p, cmd)) return;
    // Nightfall: a stander has hold of them. They stand where they are and the staff does nothing.
    if (p.heldUntil > this.tick) {
      p.prev = p.pos;
      p.moved = false;
      p.action = { kind: "idle" };
      p.beam = null;
      p.path = [];
      p.pathGoal = null;
      return;
    }
    // A caravan: a rider sits out the tick, staff down. While it stands at a stop, any order steps them
    // off. An order to walk onto one while it stands is how you board (see caravanTick).
    if (this.caravans.length) {
      const order = cmd?.action && cmd.action.kind !== "idle" ? cmd.action : null;
      const mine = this.caravans.find((cv) => cv.riders.has(p.id));
      if (mine && order && (mine.wait > 0 || mine.doneDay >= 0)) mine.riders.delete(p.id);
      else if (mine) {
        p.prev = p.pos;
        p.moved = false;
        p.action = { kind: "idle" };
        p.beam = null;
        p.path = [];
        p.pathGoal = null;
        return;
      } else if (order)
        for (const cv of this.caravans) {
          if ((cv.wait > 0 || cv.doneDay >= 0) && order.kind === "walk" && cheb(order.to, this.road[cv.i]!) <= 1) cv.boarding.add(p.id);
          else cv.boarding.delete(p.id);
        }
    }
    // Riding a sluice wave: the water has you, but an order given on the way is carried out once you're ashore.
    const ride = this.rides.get(p.id);
    if (ride) {
      if (cmd?.toggleRun) p.run = !p.run;
      if (cmd?.toggleMode) p.mode = p.mode === "pull" ? "push" : "pull";
      if (cmd?.action) p.action = cmd.action;
      p.prev = p.pos;
      const over = ride.splice(0, this.shrine.gimmicks.sluice!.wave);
      const to = over[over.length - 1]!;
      p.facing = pt(sign(to.x - p.pos.x), sign(to.y - p.pos.y));
      p.pos = to;
      p.moved = true;
      p.slid = true;
      p.beam = null;
      p.beam2 = null;
      p.path = [];
      p.pathGoal = null;
      if (!ride.length) this.rides.delete(p.id);
      return;
    }
    p.prev = p.pos;
    p.moved = false;
    p.slid = false;
    if (cmd?.toggleRun) p.run = !p.run;
    if (cmd?.toggleMode) {
      p.mode = p.mode === "pull" ? "push" : "pull";
      // Switching to pull on a rival wisp drops it.
      if (p.action.kind === "staff" && !this.canAffect(p, this.wisps[p.action.wisp]!)) p.action = { kind: "idle" };
    }
    let fresh = false;
    if (cmd?.action) {
      fresh = true;
      // Double pull: a click on a second wisp of yours keeps the first one in the staff too.
      const was = p.action;
      const now = cmd.action;
      if (p.doubleUntil > this.tick && now.kind === "staff" && was.kind === "staff" && was.wisp !== now.wisp) p.second = was.wisp;
      else if (now.kind !== "staff") p.second = null;
      p.action = now;
      p.slipped = false;
      if (now.kind === "staff" && this.opts.powerups) this.solarCharge(p, this.wisps[now.wisp]);
    }
    if (p.doubleUntil <= this.tick) p.second = null;
    p.beam = null;
    p.beam2 = null;
    // Any order but her staff's own pull lets a second hold go.
    if (p.action.kind !== "staff") this.twin.delete(p.id);

    // Ice: start a tick on it and you slide a tile the way you're going, and that's your tick:
    // you've lost your footing. Like a wisp, you glance off what you hit and slide on until
    // something stops you or you leave the ice; then your order carries on.
    const f = p.facing;
    const slide = this.board.tile(p.pos) === Tile.Ice && (f.x || f.y) ? slideStep(this.board, p.pos, f.x, f.y, 1, 1, Mover.Walker) : null;
    if (slide) {
      p.facing = pt(slide[0], slide[1]);
      p.pos = pt(p.pos.x + slide[0], p.pos.y + slide[1]);
      // Fast ice (thin ice, and the ice cutters' floe): a glide covers more tiles a tick while there is ice under you.
      // On thin ice every tile you cross takes the wear of a step.
      const far = this.shrine.gimmicks.thinIce ? THIN_ICE.glide : this.board.glide;
      for (let k = 1; k < far && this.board.tile(p.pos) === Tile.Ice; k++) {
        const on = slideStep(this.board, p.pos, p.facing.x, p.facing.y, 1, 1, Mover.Walker);
        if (!on) break;
        if (this.shrine.gimmicks.thinIce) this.glided.push(p.pos.y * this.board.width + p.pos.x);
        p.facing = pt(on[0], on[1]);
        p.pos = pt(p.pos.x + on[0], p.pos.y + on[1]);
      }
      p.moved = true;
      p.slid = true;
      p.path = [];
      p.pathGoal = null;
      return;
    }

    switch (p.action.kind) {
      case "idle":
        p.path = [];
        p.pathGoal = null;
        break;
      case "walk": {
        const to = p.action.to;
        if (!p.pathGoal || !samePt(p.pathGoal, to)) {
          p.path = this.sluice ? this.sluiceWay(p.pos, to) : this.board.walkPath(p.pos, to);
          p.pathGoal = to;
        }
        this.walk(p);
        if (p.path.length === 0) {
          p.action = { kind: "idle" };
          p.pathGoal = null;
        }
        break;
      }
      case "staff": {
        const w = this.wisps[p.action.wisp];
        if (!w || !this.canAffect(p, w)) {
          p.action = { kind: "idle" };
          break;
        }
        // The laws of water: water is in the way of a pull like any obstacle. Without a water light
        // you walk round to a spot where the pull won't cross it, then take hold.
        const round = this.roundWater(p, w);
        if (round) {
          p.path = samePt(round, p.pos) ? [] : this.board.walkPath(p.pos, round);
          p.pathGoal = null;
          if (p.path.length) {
            this.walk(p);
            break;
          }
        }
        if (this.inReach(p, w)) {
          // A free golden wisp two guilds reached for at once: this tick it goes to the winner of that race.
          if (w.goldFirst !== undefined && w.goldFirst !== p.id && this.players.find((q) => q.id === w.goldFirst)?.guild !== p.guild) break;
          p.path = [];
          p.pathGoal = null;
          // Another guild's orb takes energy; out of it, the staff lets go.
          // (A Dark Harvest defender's staff tires on their own guild's wisps the same way.)
          if ((w.guild !== p.guild && !(p.mode === "pull" && this.frostfire?.loose.has(w.id))) || (p.hv && p.hv.defUntil > this.tick)) {
            if (p.energy < (w.golden && !w.goldHeld ? FOE_ENERGY.claim : FOE_ENERGY.cost)) {
              p.tiredAt = this.tick;
              p.action = { kind: "idle" };
              break;
            }
            // A fresh golden wisp's cost is paid when it's claimed (claimGold); a claimed one is pushed like any rival wisp.
            if (!w.golden || w.goldHeld) p.foeTouch = true;
          }
          if (!this.touch(p, w, fresh)) break;
          if (w.golden && w.guild === p.guild) {
            w.goldHeld = true;
            w.goldTouch = this.tick;
          }
          this.touchSecond(p, w);
          this.touchTwin(p, w);
        } else {
          // Out of reach or out of sight: walk toward the wisp, re-aiming as it drifts. The
          // staff can't be used on a tick spent walking, so it takes hold next tick.
          p.path = this.board.walkPath(p.pos, w.pos, true);
          p.pathGoal = null;
          this.walk(p);
        }
        break;
      }
    }
  }

  /** Her second hold, touched as a normal pull from where she stands; out of reach or gone, it is let go. */
  private touchTwin(p: Lamplighter, first: Wisp) {
    const id = this.twin.get(p.id);
    if (id === undefined) return;
    const w = this.wisps[id];
    if (!w || w === first || this.away.has(w.id) || !this.canAffect(p, w) || !this.inReach(p, w)) return void this.twin.delete(p.id);
    const beam = p.beam;
    this.touch(p, w, false);
    p.beam2 = w.id;
    p.beam = beam;
  }

  /**
   * A tick of walking down `p.path`. `pace`, when given, is the most tiles it covers at a run, whatever else would
   * hurry it. A pace between whole tiles is kept on average: 1.5 is a tile one tick and two the next.
   */
  private walk(p: Lamplighter, pace?: number) {
    // Dark Harvest: the light bands are the highway, a run on one is a tile a tick quicker.
    const hw = this.harvesting && this.onBand(p.pos) ? HARVEST.bandRun : 2;
    const at = pace === undefined ? undefined : Math.floor((this.tick + 1) * pace) - Math.floor(this.tick * pace);
    const quick = at ?? (p.speedUntil > this.tick ? Math.max(POWER.speedSteps, hw) : hw);
    let steps = p.run && p.mudUntil <= this.tick ? quick : 1;
    // A trial on the walkable map: one walker's stride scaled, the part-tiles carried to the next tick.
    const f = this.stride.get(p.id);
    if (f !== undefined) {
      const due = (this.strideOwed.get(p.id) ?? 0) + steps * f;
      steps = Math.floor(due);
      this.strideOwed.set(p.id, due - steps);
    }
    for (let i = 0; i < steps && p.path.length > 0; i++) {
      // In the maze a hedge may have grown across the way since the path was found: find another.
      // (Or the water may have come down a channel, or the ice melted.)
      if ((this.hedges.length || this.sluice || this.frostfire) && !this.board.canStep(p.pos, p.path[0]!.x - p.pos.x, p.path[0]!.y - p.pos.y, Mover.Walker)) {
        p.path = !p.pathGoal ? [] : this.sluice ? this.sluiceWay(p.pos, p.pathGoal) : this.board.walkPath(p.pos, p.pathGoal);
        if (p.path.length === 0) break;
        // The way lies down a channel that is still draining: wait on its edge.
        if (this.sluice && !this.board.canStep(p.pos, p.path[0]!.x - p.pos.x, p.path[0]!.y - p.pos.y, Mover.Walker)) break;
      }
      const next = p.path.shift()!;
      p.facing = pt(sign(next.x - p.pos.x), sign(next.y - p.pos.y));
      p.pos = next;
      p.moved = true;
      if (this.sluice && this.tryWheel(next) && p.pathGoal) p.path = this.sluiceWay(next, p.pathGoal);
      if (this.opts.powerups) this.takeToken(p, next);
      // Stepping onto ice ends the step: the slide takes over next tick.
      if (this.board.tile(next) === Tile.Ice) break;
    }
  }

  /**
   * The laws of water, for a pull without a water light on a wisp on land: if the straight line
   * from here to it crosses water, the nearest tile (by walking) where it doesn't, in reach and in
   * sight, preferring the brazier's side of the wisp. Null when nothing is in the way.
   */
  roundWater(p: Lamplighter, w: Wisp): Pt | null {
    if (p.mode !== "pull" || !this.lawOn() || this.hasLight(p.id) || this.lawWater(w.pos)) return null;
    if (this.hasLight(w.holder) || w.pullers.some((id) => this.hasLight(id))) return null;
    const wet = (q: Pt) => this.board.lineTiles(q, w.pos).some((t) => this.lawWater(t));
    if (!wet(p.pos)) return null;
    const b = this.board, W = b.width, c = b.center;
    const seen = new Set<number>([p.pos.y * W + p.pos.x]);
    let ring: Pt[] = [p.pos];
    let best: Pt | null = null;
    let bestCost = Infinity;
    for (let d = 0; ring.length && d < bestCost; d++) {
      const next: Pt[] = [];
      for (const q of ring) {
        if (cheb(q, w.pos) <= this.pullReach && !samePt(q, w.pos) && b.canSee(q, w.pos) && !wet(q)) {
          const cost = d + (cheb(q, c) > cheb(w.pos, c) ? 6 : 0);
          if (cost < bestCost) (bestCost = cost), (best = q);
        }
        for (const dir of DIRS) {
          if (!b.canStep(q, dir.x, dir.y, Mover.Walker)) continue;
          const n = pt(q.x + dir.x, q.y + dir.y);
          const k = n.y * W + n.x;
          if (seen.has(k)) continue;
          seen.add(k);
          next.push(n);
        }
      }
      ring = next;
    }
    return best;
  }

  /** Pull works on your own guild's wisps; push works on any wisp. A golden wisp on the rim is locked to its guild, and rivals can only push a claimed one. */
  canAffect(p: Lamplighter, w: Wisp) {
    if (this.noShove && w.guild !== p.guild) return false;
    if (w.frozen > this.tick || this.aloft(w)) return false;
    // Carried by a wave: no staff can take it back until the wave lets it go.
    if (this.waves.length && this.waves.some((v) => v.carry.includes(w.id))) return false;
    // A golden wisp on the rim is its bringer's: no rival can knock it off and bank it themselves.
    if (w.golden && w.guild !== p.guild && !this.opts.bonfire && this.board.inBankZone(w.pos)) return false;
    return p.mode === "push" || w.guild === p.guild || (!!w.golden && !w.goldHeld) || !!this.frostfire?.loose.has(w.id);
  }

  /**
   * Two guilds reach for a free golden wisp on the same tick: the guild that is behind on score has it,
   * and level scores are a coin toss. (Without this the lamplighter who joined the room first would win every time.)
   */
  private goldRace() {
    this.wisps.forEach((w, i) => {
      if (!w.golden || w.goldHeld) return;
      // A command sent this tick isn't the lamplighter's action yet, so look at it first.
      const doing = (p: Lamplighter) => this.queued.get(p.id)?.action ?? p.action;
      const on = this.players.filter(
        (p) => doing(p).kind === "staff" && (doing(p) as { wisp: number }).wisp === i && this.canAffect(p, w) && this.inReach(p, w) && (p.guild === w.guild || p.energy >= FOE_ENERGY.claim),
      );
      if (new Set(on.map((p) => p.guild)).size < 2) return;
      const low = Math.min(...on.map((p) => this.scores[p.guild]!));
      const best = on.filter((p) => this.scores[p.guild] === low);
      w.goldFirst = best[this.rng.int(best.length)]!.id;
    });
  }

  /** A claimed golden wisp its guild has left alone for long enough goes free: the next touch has it. */
  private goldLoose() {
    for (const w of this.wisps) {
      if (!w.golden || !w.goldHeld) continue;
      const by = w.holder === null ? undefined : this.players.find((p) => p.id === w.holder);
      // A frozen one can't be touched, so the count runs on: a rival's Freeze shakes a claimed golden wisp loose.
      if ((by && by.guild === w.guild) || (!this.opts.bonfire && this.board.inBankZone(w.pos))) w.goldTouch = this.tick;
      else if (this.tick - (w.goldTouch ?? this.tick) >= GOLDEN.loose) w.goldHeld = false;
    }
  }

  /** A fresh golden wisp belongs to whoever touches it first. */
  private claimGold(p: Lamplighter, w: Wisp) {
    if (!w.golden || w.goldHeld || w.guild === p.guild) return;
    if (p.energy < FOE_ENERGY.claim) return;
    // Claiming costs 5 ticks of energy: 4 now, and this tick counts as a touch (no refill, 1 more).
    p.energy -= FOE_ENERGY.claim - FOE_ENERGY.cost;
    p.foeTouch = true;
    w.home ??= w.guild;
    w.guild = p.guild;
  }

  /** How far this lamplighter's staff reaches right now, in its current mode. */
  reachOf(p: Lamplighter) {
    const base = p.mode === "pull" ? this.pullReach : PUSH_REACH;
    return this.opts.powerups && p.reachUntil > this.tick ? base * POWER.reachTimes : base;
  }

  /** A push this way from here heads within `deg` degrees of the brazier. */
  private aimedHome(at: Pt, off: Pt, deg: number) {
    const c = this.board.center, tx = c.x - at.x, ty = c.y - at.y;
    if (!tx && !ty) return false;
    const cos = (off.x * tx + off.y * ty) / (Math.hypot(off.x, off.y) * Math.hypot(tx, ty));
    return cos >= Math.cos((deg * Math.PI) / 180) - 1e-9;
  }

  /**
   * A light sent home: its step this tick. Its way bends from the push's heading onto the brazier over homeBend
   * tiles; it takes the open step nearest that way that still brings it nearer the fire. Where the step it wanted
   * is shut by a stone, it brushes past it (brushes). Null: nowhere nearer is open.
   */
  private stepHome(w: Wisp, hm: { h: Pt; n: number; flow?: true }): [number, number] | null {
    const c = this.board.center, b = this.board, fx = c.x - w.pos.x, fy = c.y - w.pos.y, fl = Math.hypot(fx, fy);
    const hl = Math.hypot(hm.h.x, hm.h.y) || 1, a = Math.min(1, (hm.n + 1) / Math.max(1, this.homeBend));
    const vx = ((1 - a) * hm.h.x) / hl + (a * fx) / fl, vy = ((1 - a) * hm.h.y) / hl + (a * fy) / fl, vl = Math.hypot(vx, vy) || 1;
    let best: [number, number] | null = null, bc = -2, want: Pt | null = null, wc = -2;
    for (const d of DIRS) {
      const cos = (d.x * vx + d.y * vy) / (Math.hypot(d.x, d.y) * vl);
      if (cos > wc + 1e-9) (wc = cos), (want = d);
      if (Math.hypot(fx - d.x, fy - d.y) >= fl - 1e-9 || !b.canStep(w.pos, d.x, d.y, Mover.Wisp)) continue;
      if (cos > bc + 1e-9) (bc = cos), (best = [d.x, d.y]);
    }
    // Nothing nearer to be had (a pocket in the stones): from here it follows the ground's own way round to the rim instead.
    if (!best || hm.flow) {
      hm.flow = true;
      best = null;
      const flow = (this.flowCache ??= b.bankFlow()), at = flow[w.pos.y * b.width + w.pos.x] ?? -1;
      let low = at;
      for (const d of DIRS) {
        if (!b.canStep(w.pos, d.x, d.y, Mover.Wisp)) continue;
        const f = flow[(w.pos.y + d.y) * b.width + w.pos.x + d.x] ?? -1;
        if (f >= 0 && (low < 0 || f < low)) (low = f), (best = [d.x, d.y]);
      }
      if (!best) return null;
    }
    hm.n++;
    if (want && (want.x !== best[0] || want.y !== best[1]) && !b.canStep(w.pos, want.x, want.y, Mover.Wisp)) {
      const stone = [pt(w.pos.x + want.x, w.pos.y + want.y), pt(w.pos.x + want.x, w.pos.y), pt(w.pos.x, w.pos.y + want.y)].find((q) => !b.passable(q, Mover.Wisp));
      if (stone) this.brushes.push({ tick: this.tick, wisp: w.id, x: stone.x, y: stone.y });
    }
    return best;
  }

  inReach(p: Lamplighter, w: Wisp) {
    if (samePt(p.pos, w.pos)) return false;
    if (p.mode === "pull" && this.reachRule) return this.reachRule(p, w) && this.board.canSee(p.pos, w.pos);
    if (cheb(p.pos, w.pos) > this.reachOf(p)) return false;
    // A solar charged orb can be pulled from behind an Earth Wall.
    if (this.opts.powerups && w.solar > this.tick && this.walls.length) return this.withoutWalls(() => this.board.canSee(p.pos, w.pos));
    return this.board.canSee(p.pos, w.pos);
  }

  /** A staff on a wisp for this tick. False if the wisp is gone from there (see powerTouch). */
  private touch(p: Lamplighter, w: Wisp, fresh: boolean): boolean {
    if (fresh) p.slipped = false;
    // The laws of water: no light, no hold over water, pull or push; but a partner can join the
    // light's own pull on a wisp she has hold of. Checked afresh each tick (not a sticky slip).
    if (p.wetSlip) (p.slipped = false), (p.wetSlip = false);
    if (this.slipsAt(p.id, w.pos) && !(p.mode === "pull" && this.hasLight(w.holder) && w.grip === Grip.Held)) {
      p.slipped = p.wetSlip = true;
      p.beam = w.id;
      return true;
    }
    if (fresh && this.mossHp.size) this.chipMoss(p, w);
    // Pulling together: a teammate already pulled this wisp this tick, so it heads for the
    // point between all of them instead.
    if (TEAM_PULL && p.mode === "pull" && w.touched && w.pullers.length > 0 && !w.pullers.includes(p.id)) {
      p.slipped = false;
      p.beam = w.id;
      w.pullers.push(p.id);
      const pullers = w.pullers.map((id) => this.players.find((q) => q.id === id)!);
      const mx = pullers.reduce((a, q) => a + q.pos.x, 0) / pullers.length;
      const my = pullers.reduce((a, q) => a + q.pos.y, 0) / pullers.length;
      const base = w.pos;
      // Round the midpoint toward the wisp, so it never aims past where they meet.
      const mid = pt(base.x + Math.trunc(mx - base.x), base.y + Math.trunc(my - base.y));
      const off = samePt(mid, base) ? pt(0, 0) : flingOffset(mid, base, "pull");
      w.target = (off.x === 0 && off.y === 0) || this.rooted.has(w.id) || this.away.has(w.id) ? null : pt(base.x + off.x, base.y + off.y);
      return true;
    }
    // A rival got to it first while this guild had no staff on it: theirs for now. The staff stays on it and takes it back when that runs out.
    if (!p.slipped && this.yields(p, w)) {
      p.beam = w.id;
      return true;
    }
    if (!p.slipped && this.loses(p, w)) p.slipped = true;
    p.beam = w.id;
    if (p.slipped) return true;
    this.claimGold(p, w);
    if (this.frostfire) {
      // A freed stray is its first puller's. A push sends it on and leaves it anybody's.
      if (p.mode === "pull" && this.frostfire.loose.delete(w.id)) w.guild = p.guild;
      this.frostfire.gripped(p.id, w.id, this.tick);
    }
    const off = flingOffset(p.pos, w.pos, p.mode);
    // Already right in front of the puller: the touch holds it but it doesn't move. A jammed
    // wisp doesn't move for one staff either; a second puller joining moves it (above).
    w.target = (off.x === 0 && off.y === 0) || (this.heavy.has(w.id) && p.mode === "pull") || this.rooted.has(w.id) || this.away.has(w.id) ? null : pt(w.pos.x + off.x, w.pos.y + off.y);
    // Once it is on its way home, a push that still has it going forward (not back) keeps it so as it goes round things.
    const was = this.homing.get(w.id);
    this.homing.delete(w.id);
    if (w.target && p.mode === "push" && this.pushHome > 0 && this.aimedHome(w.pos, off, was ? 90 : this.pushHome)) {
      w.target = { ...this.board.center };
      this.homing.set(w.id, { h: off, n: was?.n ?? 0, ...(was?.flow ? { flow: true as const } : {}) });
    }
    if (this.opts.powerups && !this.powerTouch(p, w, off)) {
      p.beam = null;
      return false;
    }
    // A rival taking hold of a wisp afresh: the tick is noted, for the head start it earns them.
    if (p.guild === w.guild) w.foeBy = w.foeAt = undefined;
    else if (w.foeBy !== p.id || w.holder !== p.id || w.grip !== Grip.Held) (w.foeBy = p.id), (w.foeAt = this.tick);
    w.holder = p.id;
    w.grip = Grip.Held;
    w.touched = true;
    w.pullers = p.mode === "pull" ? [p.id] : [];
    // The storm law: her touch from close by strings it, at the end.
    if (p.id === this.stormLight && p.mode === "pull" && w.guild === p.guild && !this.string.includes(w.id) && this.string.length < this.stringMax && cheb(p.pos, w.pos) <= this.stringReach) {
      this.string.push(w.id);
      this.stringEvents.push({ kind: "join", wisp: w.id });
    }
    return true;
  }

  /**
   * First click wins for a moment (Ladi, 22 Dec): a rival who put a staff on this wisp before its guild did, while
   * that guild had no hold of it, keeps it for FOE_ENERGY.first ticks, as long as their staff stays on it (out of
   * energy, it lets go). Then its guild takes it back as ever. Two staffs landing on the same tick: its guild's wins.
   */
  private yields(p: Lamplighter, w: Wisp) {
    if (p.guild !== w.guild || w.holder === null || w.holder !== w.foeBy || w.grip !== Grip.Held || w.foeAt === undefined) return false;
    const holder = this.players.find((q) => q.id === w.holder);
    return !!holder && holder.guild !== w.guild && this.tick > w.foeAt && this.tick < w.foeAt + FOE_ENERGY.first;
  }

  /**
   * Does p lose the wisp to whoever holds it? A wisp in flight can't be taken. A standing
   * wisp goes to whoever joined first, unless it has been loose for two quiet ticks.
   */
  private loses(p: Lamplighter, w: Wisp) {
    if (w.holder === null || w.holder === p.id || w.grip === Grip.Free) return false;
    const holder = this.players.find((q) => q.id === w.holder);
    if (!holder) return false;
    // Your own guild's orb: you always win it back from a rival, and a rival never takes it from you.
    const mine = (q: Lamplighter) => q.guild === w.guild;
    if (mine(p) && !mine(holder)) return false;
    // A rival can't take it while its guild's staff is on it, but the tick that staff leaves it, they can (their energy meter is the limit).
    if (!mine(p) && mine(holder)) return w.grip === Grip.Held;
    if (w.target) return true;
    if (w.grip === Grip.Loose) return false;
    return p.order > holder.order;
  }

  // ---------------------------------------------------------------- power-ups

  /** Start of a tick: items, walls and tokens run out, queued items are used, a token may appear. */
  private powerTick() {
    this.pulses = [];
    for (const p of this.players) {
      p.items = p.items.map((it) => (it && it.until <= this.tick ? null : it));
      if (p.inertiaUntil && p.inertiaUntil <= this.tick) this.endInertia(p);
      if (p.solarUntil <= this.tick) p.solarLeft = 0;
    }
    // A static chain ends when its guild's Static chain does (wisps already drifting keep going).
    for (const w of this.wisps) if (w.lead !== null && !this.chainOn(w.guild)) w.lead = null;
    this.flares = this.flares.filter((f) => f.until > this.tick);
    const W = this.board.width;
    this.walls = this.walls.filter((w) => {
      if (w.until > this.tick) return true;
      const i = w.y * W + w.x;
      if (this.board.tiles[i] === Tile.Wall) this.board.tiles[i] = w.under;
      this.board.version++;
      return false;
    });
    this.tokens = this.tokens.filter((t) => {
      return t.until > this.tick;
    });
    for (const p of this.players) {
      const q = this.queued.get(p.id);
      if (!q?.use) continue;
      const use = q.use;
      delete q.use;
      // Nor does a mask use one it was already carrying: it keeps it (while it lasts) for when the mask comes off.
      if (p.hv && p.hv.role !== "gatherer") continue;
      this.useItem(p, use);
    }
    // Tokens arrive at random, whatever happened to the last one: every tick has the same small
    // chance, so gaps follow an exponential spread around the slider's average. Short gaps are the
    // most common (doubles happen), with quiet spells between. A gap is never under 2 ticks (1.2 s)
    // or over 3x the average. If the field is full when one is due, that one is skipped. A spawn
    // drops one token or, now and then, several different ones at once (multicast).
    if (this.randomTokens && this.tick >= this.nextToken) {
      if (this.tokens.filter((t) => t.until < 1e8 && t.kind !== "speed").length < this.tokenCap()) {
        const n = this.opts.multicast === false ? 1 : multicastCount(this.rng.next(), this.opts.multicast);
        const drop: PowerKind[] = [];
        for (let k = 0; k < n; k++) {
          const kind = this.spawnToken(drop);
          if (!kind) break;
          drop.push(kind);
        }
      }
      this.nextToken = this.tick + this.drawTokenGap();
    }
  }

  /** One random gap: exponential with the slider's mean, kept between 2 ticks and 3x the mean. */
  private drawTokenGap() {
    const mean = this.tokenGap();
    const raw = -mean * Math.log(1 - this.rng.next());
    return Math.max(2, Math.min(3 * mean, Math.round(raw)));
  }

  /** How many tokens the field holds at once: more as the slider speeds up (2 at the slowest, up to 5; one more with 3+ guilds). */
  tokenCap() {
    const cap = Math.max(2, Math.min(5, Math.round(POWER.tokenLife / this.tokenGap()) + 1));
    return cap + (this.teams > 2 ? 1 : 0);
  }

  private tokenGap() {
    return this.opts.tokenGap ?? POWER.tokenGap;
  }

  /** One random token, never the kind that came last nor one already in this drop. Returns its kind, or null if none could go down. */
  private spawnToken(not: readonly PowerKind[] = []): PowerKind | null {
    const weight = (k: PowerKind) => (this.opts.weights ? Math.max(0, this.opts.weights[k] ?? 0) : 1);
    const on = POWER_KINDS.filter((k) => weight(k) > 0);
    let kinds = on.filter((k) => k !== this.lastKind && !not.includes(k));
    // With only one kind switched on, it may come again (but a drop is still a mix).
    if (kinds.length === 0) kinds = on.filter((k) => !not.includes(k));
    if (kinds.length === 0) return null;
    // Picked in proportion to the item screen's sliders.
    let roll = this.rng.next() * kinds.reduce((a, k) => a + weight(k), 0);
    const kind = kinds.find((k) => (roll -= weight(k)) < 0) ?? kinds[kinds.length - 1]!;
    const busy = new Set([...this.wisps.map((w) => key(w.pos)), ...this.players.map((p) => key(p.pos)), ...this.tokens.map((t) => key(t))]);
    const W = this.board.width;
    const spots = this.tokenSpots.filter((q) => !busy.has(key(q)) && this.board.passable(q, Mover.Walker) && !this.stones.has(q.y * W + q.x) && !this.escapes.has(q.y * W + q.x));
    if (spots.length === 0) return null;
    let at = spots[this.rng.int(spots.length)]!;
    const plan = this.shrine.gimmicks.harvest;
    if (plan) {
      // Spread out: a random spot in a different quarter from the last item's (the cross between them counts as none).
      const c = this.board.center;
      const quarter = (q: Pt) => harvestQuarter(plan, q.x - c.x, q.y - c.y);
      // (On a map of islands a home is no quarter at all, and it takes its turn with the rest.)
      const elsewhere = spots.filter((q) => (quarter(q) >= 0 || !!plan.isles) && quarter(q) !== this.lastQuarter);
      if (elsewhere.length) at = elsewhere[this.rng.int(elsewhere.length)]!;
      this.lastQuarter = quarter(at);
    }
    this.lastKind = kind;
    this.tokens.push({ id: this.tokenIds++, kind, x: at.x, y: at.y, until: this.tick + POWER.tokenLife });
    return kind;
  }

  /**
   * Step onto a token with an empty slot and it's yours. With two slots, a token of a kind you
   * already hold stays on the field for someone else (unless the room allows doubles).
   */
  private takeToken(p: Lamplighter, at: Pt) {
    // In Dark Harvest a power-up is a lamplighter's to take: a mask goes over it and leaves it lying, and nobody
    // who is away through the arch (or down) takes one from where they stood.
    if (p.hv && p.hv.role !== "gatherer") return;
    const i = this.tokens.findIndex((t) => t.x === at.x && t.y === at.y);
    if (i < 0) return;
    const t = this.tokens[i]!;
    if (!this.opts.doubles && p.items.some((it) => it?.kind === t.kind)) return;
    const slot = this.freeSlot(p);
    if (slot < 0) return;
    this.tokens.splice(i, 1);
    p.items[slot] = { kind: t.kind, until: this.tick + POWER.hold };
  }

  /** The first empty slot in p's inventory, or -1 when it's full. */
  private freeSlot(p: Lamplighter) {
    for (let k = 0; k < this.slots; k++) if (!p.items[k]) return k;
    return -1;
  }

  private pickUpTokens() {
    for (const p of this.players) this.takeToken(p, p.pos);
  }

  /**
   * Where tokens may appear: spawn-field tiles about the same walk from every guild's start, so
   * no side is favoured. Falls back to the whole spawn field.
   */
  /** A wisp reaches the brazier: its guild scores (and in Last light, its flame is fed). */
  private bankWisp(w: Wisp) {
    const solar = this.opts.powerups && w.solar > this.tick;
    const value = w.golden ? (solar ? GOLDEN.solar : GOLDEN.value) : solar ? 2 : 1;
    w.golden = false;
    w.goldHeld = false;
    // The guild that banked it scores; a claimed golden wisp then goes back to its own guild.
    const g = w.guild;
    if (w.home !== undefined) {
      w.guild = w.home;
      w.home = undefined;
    }
    if (this.opts.lastLight) {
      if (this.flames[g] === 0) return;
      this.flames[g] = Math.min(LAST_LIGHT.full, this.flames[g]! + LAST_LIGHT.bank * value);
    }
    this.scores[g]! += value;
    this.banks.push({ tick: this.tick, wisp: w.id, guild: g });
    this.lightStone();
  }

  // ---------------------------------------------------------------- the lit circle

  /** The lit circle: stones lit so far, the tick the rush ends (0: none on), and whether it has just begun. */
  private stonesLit = 0;
  private rushUntil = 0;
  private rushCalls = false;
  /** Where wisps appear during a rush. */
  private rushField: Pt[] = [];

  /** A wisp was banked: one more stone lights, and the last one starts the rush. Banks during a rush light nothing. */
  private lightStone() {
    const circle = this.shrine.gimmicks.circle;
    if (!circle || this.rushUntil) return;
    if (++this.stonesLit < LIT_STONES.length) return;
    this.rushUntil = this.tick + circle.rush;
    this.rushCalls = !!circle.call;
    if (!this.rushField.length) this.rushField = spawnField(this.board, circle.band);
  }

  /** With `call`, as the rush begins: every wisp lying far out that nobody has hold of flies in. */
  private callWisps() {
    this.rushCalls = false;
    const c = this.board.center, far = this.shrine.gimmicks.circle!.band[1];
    for (const w of this.wisps) {
      if (Math.hypot(w.pos.x - c.x, w.pos.y - c.y) <= far) continue;
      if (w.pullers.length || w.holder !== null || w.target || w.skate || w.goldHeld || w.lead !== null || w.frozen > this.tick || this.borne(w)) continue;
      const from = w.prev;
      this.placeWisp(w, new Set(this.wisps.filter((o) => o !== w).map((o) => key(o.pos))));
      // It is seen to fly there, rather than vanish and turn up.
      w.prev = from;
    }
  }

  // ---------------------------------------------------------------- lantern stags

  /** Fire and ice stones, on a map that has them (see frostfire.ts). */
  frostfire: Frostfire | null = null;
  /** Whoever the nightshade children have shut in ice (see shadeKids.ts). */
  iceBlocks: IceBlocks | null = null;
  shadeKids: ShadeKids | null = null;

  /** A stray turns up held fast in an empty trap. No staff can touch it until fire frees it. */
  private trapStray(w: Wisp) {
    const at = this.frostfire!.trapFor(w.id);
    if (!at) return void this.away.set(w.id, this.tick + FROSTFIRE.trapAgain);
    w.pos = w.prev = at;
    w.target = w.skate = null;
    w.rimTicks = w.glide = 0;
    w.holder = null;
    w.grip = Grip.Free;
    w.frozen = Number.MAX_SAFE_INTEGER;
    // Off the board as far as everyone else goes; the map draws it in its trap.
    this.away.set(w.id, Number.MAX_SAFE_INTEGER);
  }

  /** A banked wisp comes back: on a shrine with stags, some do at the end of a stag's line and some in an alcove. */
  private comeBack(w: Wisp) {
    if (this.frostfire?.strays.has(w.id)) {
      // Out of sight for a while, then trapped again somewhere else.
      this.away.set(w.id, this.tick + FROSTFIRE.trapAgain);
      return;
    }
    const stags = this.shrine.gimmicks.stags;
    const taken = new Set(this.wisps.filter((o) => o !== w).map((o) => key(o.pos)));
    const roll = stags ? this.rng.next() : 1;
    if (!stags || roll >= stags.tail + stags.alcove) return this.placeWisp(w, taken);
    if (roll < stags.tail) {
      const s = this.stags[this.rng.int(this.stags.length)]!;
      s.line.push(w.id);
      w.pos = w.prev = trackTile(stags.course, this.board.center, linePlace(stags.course, s.i, s.line.length - 1));
    } else {
      const c = this.board.center, free = stags.course.alcoves.map(([x, y]) => pt(c.x + x, c.y + y)).filter((p) => !taken.has(key(p)));
      w.pos = w.prev = free[this.rng.int(free.length)]!;
    }
    w.target = w.skate = null;
    w.rimTicks = w.glide = 0;
    w.holder = null;
    w.grip = Grip.Free;
    w.staffAt = undefined;
  }

  /** Is this wisp in a stag's line? */
  onStag(id: number) {
    return this.stags.some((s) => s.line.includes(id));
  }

  /** Nothing else has this wisp, so a stag can take it or keep it. */
  private stagMay(w: Wisp) {
    if (w.touched || w.frozen > this.tick || w.lead !== null || w.drift || w.coastBy !== null || this.board.inBankZone(w.pos)) return false;
    if (this.opts.bonfire && this.inBonfire(w.pos)) return false;
    return !this.wisps.some((o) => o.lead === w.id) && !this.borne(w) && !this.waves.some((v) => v.carry.includes(w.id));
  }

  /** The stags roll on. Loose wisps near one fall in behind it, each line follows, and anyone in the way is slid aside. */
  private stagTick(cfg: Stags) {
    const c = this.board.center;
    for (const w of this.wisps) if (w.touched) w.staffAt = this.tick;
    for (const s of this.stags) s.line = s.line.filter((id) => this.stagMay(this.wisps[id]!));
    for (const s of this.stags) {
      for (let k = 0; k < cfg.speed; k++) {
        s.i = stagOn(cfg.course, s.i, 1);
        const at = trackTile(cfg.course, c, s.i);
        for (const w of this.wisps) {
          if (cheb(w.pos, at) > cfg.reach || this.onStag(w.id) || !this.stagMay(w)) continue;
          if (w.staffAt !== undefined && this.tick - w.staffAt < cfg.again) continue;
          s.line.push(w.id);
          w.target = w.skate = null;
          w.glide = 0;
          w.holder = null;
          w.grip = Grip.Free;
        }
      }
      s.line.forEach((id, k) => (this.wisps[id]!.pos = trackTile(cfg.course, c, linePlace(cfg.course, s.i, k))));
    }
    for (const p of this.players) if (this.underStag(p.pos)) this.stepAside(p);
  }

  /** Is this tile under a stag? Each covers 3x3. */
  underStag(p: Pt) {
    const course = this.shrine.gimmicks.stags?.course;
    return !!course && this.stags.some((s) => cheb(p, trackTile(course, this.board.center, s.i)) <= 1);
  }

  /** Slides someone in a stag's way to the nearest open ground, the side they were heading for if there's a choice. They keep hold of their wisp. */
  private stepAside(p: Lamplighter) {
    const to = p.pathGoal ?? p.prev, seen = new Set([key(p.pos)]);
    let ring = [p.pos];
    for (let n = 1; ring.length; n++) {
      const next: Pt[] = [];
      for (const q of ring)
        for (const d of DIRS) {
          const at = pt(q.x + d.x, q.y + d.y);
          if (seen.has(key(at)) || !this.board.canStep(q, d.x, d.y, Mover.Walker)) continue;
          seen.add(key(at));
          next.push(at);
        }
      const open = next.filter((q) => !this.underStag(q));
      if (open.length) {
        p.pos = open.reduce((a, q) => (Math.hypot(q.x - to.x, q.y - to.y) < Math.hypot(a.x - to.x, a.y - to.y) ? q : a));
        p.moved = true;
        p.path = [];
        p.pathGoal = null;
        return;
      }
      ring = next;
    }
  }

  // ---------------------------------------------------------------- dark harvest

  /** Dark Harvest: every brazier, what a wisp banked there is worth, and whose home it is (-1 for anyone's). */
  braziers: { pos: Pt; worth: number; home: number; /** Lighthouse Point: the dark island (its number) whose tally a wisp banked here goes to. */ isle?: number }[] = [];
  /** Lighthouse Point: the Ferry's calls, and each dark island's tally: who holds it (-1 for nobody), by how much, and what the Ferry pays for it. */
  ferryCalls: FerryCall[] = [];
  isleTally: { holder: number; tally: number; value: number }[] = [];
  /** Lighthouse Point: the wisps riding the Ferry with a gatherer, by wisp, and the island payouts of this tick. */
  private stowed = new Map<number, number>();
  private ferryPaid: { isle: number; guild: number; points: number }[] = [];
  /** Lighthouse Point: the nightshades put out, and the tick each comes back. */
  private shadeBack = new Map<number, number>();
  /** Lighthouse Point: the points banked on the lighthouse island of late, for the nightshades it calls up. */
  private shadeTab: { tick: number; points: number }[] = [];
  /** Those that struck a gatherer: each comes back at a new post. */
  private shadeMoved = new Set<number>();
  /** The tick each nightshade last stepped: they move a tile every SHADES.pace ticks. */
  private shadeStep = new Map<number, number>();
  /** The Harvest Cart: where on its rails it is and was, and the ticks of the wisps lately banked in it. */
  cart: { i: number; pi: number; prev: Pt; banks: { tick: number; points: number }[]; swept: Pt[] } | null = null;
  private rails: Pt[] = [];
  private harvestBanked: { x: number; y: number; guild: Guild; points: number; tally?: number }[] = [];
  /** Points a mask's gaze stole this tick: where, from which guild to which, from whom and by whom. */
  private harvestStolen: { x: number; y: number; from: Guild; to: Guild; who: number; by: number; points: number }[] = [];
  private harvestGazes: { x: number; y: number; face: number; kind: MaskKind; len: number }[] = [];
  /** Each guild's curtained arch (null for a guild that isn't playing). */
  arches: (Pt | null)[] = [];

  private freshRole(): HarvestRole {
    return { role: "gatherer", kind: "standard", since: 0, hover: null, land: null, quarter: -1, face: 0, charge: null, gazed: -99, jump: null, jumped: -99, dash: null, dashed: -99, grabbed: -99, stuck: 0, shown: 0, eat: null, back: -1, defUntil: 0, flames: 0, lock: 0, strike: null };
  }

  /** Is this a tile a mask may come down on: open ground out in the dark? */
  canLand(q: Pt) {
    const plan = this.shrine.gimmicks.harvest, c = this.board.center;
    return !!plan && this.board.inside(q) && this.board.passable(q, Mover.Walker) && harvestQuarter(plan, q.x - c.x, q.y - c.y) >= 0;
  }

  /**
   * Dark Harvest: does this lamplighter see the ground at `at`? One tile of harvestSightOf, worked out by
   * itself. It is what the bots go by, so that they are told no more than a player's screen shows.
   */
  harvestSees(p: Lamplighter, at: Pt): boolean {
    const plan = this.shrine.gimmicks.harvest, b = this.board, c = b.center, h = p.hv;
    if (!plan || !h) return true;
    if (!b.inside(at)) return false;
    const disc = (o: Pt, r: number) => (at.x - o.x) ** 2 + (at.y - o.y) ** 2 <= r * r + r;
    // A clear line from where they stand: a thicket stops it, unless they look down from a hilltop.
    const clear = () => {
      if (b.level(p.pos) > 0) return true;
      const dx = at.x - p.pos.x, dy = at.y - p.pos.y, n = Math.max(Math.abs(dx), Math.abs(dy));
      for (let k = 1; k < n; k++) {
        const t = b.tile(pt(Math.round(p.pos.x + (dx * k) / n), Math.round(p.pos.y + (dy * k) / n)));
        if (t === Tile.Wall || t === Tile.Hedge) return false;
      }
      return true;
    };
    if (h.role === "mask") return maskMay(plan, at.x - c.x, at.y - c.y, h.quarter, this.tick) && disc(p.pos, HARVEST.maskSee) && clear();
    if (inBand(plan, at.x - c.x, at.y - c.y, this.tick)) return true;
    if (disc(p.pos, HARVEST.see) && clear()) return true;
    if (h.role === "choosing" && h.hover && disc(h.hover, HARVEST.hoverSee)) return true;
    if (this.wisps.some((w) => w.guild === p.guild && disc(w.pos, HARVEST.seeWisp))) return true;
    return this.players.some((q) => q.guild === p.guild && q.id !== p.id && (!q.hv || q.hv.role === "gatherer" || q.hv.role === "mask") && disc(q.pos, 3));
  }

  /** Dark Harvest: does this lamplighter hear a rival cage charging within `cageHear` tiles? (What the screen tells
   *  a player as "hum"; it says nothing of where.) */
  hearsCage(p: Lamplighter): boolean {
    return (
      p.hv?.role === "gatherer" &&
      this.players.some((q) => q.guild !== p.guild && q.hv?.role === "mask" && q.hv.kind === "cage" && q.hv.charge !== null && Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y) <= HARVEST.cageHear)
    );
  }

  /**
   * Dark Harvest: is lamplighter `q` on `p`'s screen? As snapshotFor has it: their own guild always; a rival only
   * in sight, and not when the long grass hides them or they are away through the arch. A mask is the exception
   * to "always": the cross blinds it, so it sees none of its own guild on a band or past one.
   */
  harvestSeesPlayer(p: Lamplighter, q: Lamplighter): boolean {
    const plan = this.shrine.gimmicks.harvest, c = this.board.center;
    if (!plan || p.id === q.id) return true;
    // (A mask just put out is seen where it fell for its first two ticks down, as in the snapshot.)
    if (q.hv && q.hv.role !== "gatherer" && q.hv.role !== "mask" && !(q.hv.role === "down" && this.tick - q.hv.since <= 1)) return false;
    if (q.guild === p.guild && (p.hv?.role !== "mask" || maskMay(plan, q.pos.x - c.x, q.pos.y - c.y, p.hv.quarter, this.tick))) return true;
    if (q.hv && q.guild !== p.guild && !this.maskShows(q.hv)) return false;
    if (!this.harvestSees(p, q.pos)) return false;
    return !(inGrass(plan, q.pos.x - c.x, q.pos.y - c.y) && cheb(p.pos, q.pos) > (p.hv?.role === "mask" ? HARVEST.grassSeeMask : HARVEST.grassSee));
  }

  /** Where a region's masks land when they don't choose: the middle of a quarter's outer edge, or of a dark island. */
  private edgeLanding(quarter: number): Pt {
    const c = this.board.center, r = Math.floor(this.board.width / 2) - 3, plan = this.shrine.gimmicks.harvest!;
    const [ex, ey] = regionLanding(plan, quarter, r), far = Math.max(Math.abs(ex), Math.abs(ey));
    // (In from the edge until there's ground to stand on; on an island, out from its middle.)
    if (plan.isles) return this.nearestFree(pt(c.x + ex, c.y + ey), 0);
    for (let k = 0; k < far; k++) {
      const q = pt(c.x + Math.round((ex * (far - k)) / far), c.y + Math.round((ey * (far - k)) / far));
      if (this.canLand(q)) return q;
    }
    return c;
  }

  /**
   * Sent home: put down at their own start with nothing in the staff. An order they gave this tick is dropped
   * with the rest: it was for where they stood, and from home it would be a walk right across the map.
   */
  private harvestHome(p: Lamplighter) {
    const base = this.shrine.starts[p.guild]?.[0] ?? this.board.center;
    p.pos = p.prev = this.nearestFree(base, 0);
    p.action = { kind: "idle" };
    this.queued.delete(p.id);
    p.beam = null;
    p.path = [];
    p.pathGoal = null;
    p.hurtAt = this.tick;
    p.hurtBy = "eye";
    if (p.hv) (p.hv.defUntil = 0), (p.hv.flames = 0), (p.hv.strike = null), (p.hv.ride = null);
  }

  /** A mask's way to `to` without leaving its quarter: as near as its quarter lets it get. */
  private maskPath(from: Pt, to: Pt, quarter: number): Pt[] {
    const b = this.board, W = b.width, plan = this.shrine.gimmicks.harvest!, c = b.center;
    const ok = (q: Pt) => b.inside(q) && b.passable(q, Mover.Walker) && maskMay(plan, q.x - c.x, q.y - c.y, quarter, this.tick);
    const came = new Map<number, number>([[from.y * W + from.x, -1]]);
    const q = [from];
    let best = from, bestD = Math.hypot(from.x - to.x, from.y - to.y);
    for (let i = 0; i < q.length && bestD > 0; i++) {
      const p = q[i]!;
      for (const d of DIRS) {
        const n = pt(p.x + d.x, p.y + d.y), k = n.y * W + n.x;
        if (came.has(k) || !ok(n) || !b.canStep(p, d.x, d.y, Mover.Walker)) continue;
        came.set(k, p.y * W + p.x);
        q.push(n);
        const dist = Math.hypot(n.x - to.x, n.y - to.y);
        if (dist < bestD) (bestD = dist), (best = n);
      }
    }
    const path: Pt[] = [];
    for (let k = best.y * W + best.x; k !== from.y * W + from.x; k = came.get(k)!) path.unshift(pt(k % W, Math.floor(k / W)));
    return path;
  }

  /**
   * One tick of a mask's gaze being on: rival gatherers in it go home, rival wisps in it are eaten, and a
   * defender loses a flame. A gaze takes one flame from each defender, however long it holds them.
   */
  private gazeOn(p: Lamplighter, h: HarvestRole, burned: number[]) {
    h.gazed = this.tick;
    // (A cage reaches as far as it was held for.)
    const len = (h.kind === "cage" ? h.charge?.reach : undefined) ?? MASK[h.kind].len;
    this.harvestGazes.push({ x: p.pos.x, y: p.pos.y, face: h.face, kind: h.kind, len });
    // A cage comes down over what is under it, whatever stands between. The others look along the ground.
    const hit = (at: Pt) => inMaskGaze(h.kind, p.pos, h.face, at, len) && (MASK[h.kind].gaze === "round" || this.board.canSee(p.pos, at));
    for (const q of this.players) {
      if (q.guild === p.guild || !q.hv || q.hv.role !== "gatherer" || !hit(q.pos)) continue;
      if (q.hv.defUntil > this.tick) {
        if (burned.includes(q.id)) continue;
        burned.push(q.id);
        // (A cage takes two: catching a defender three times over is a lot to ask of it.)
        q.hv.flames -= h.kind === "cage" ? HARVEST.cageBurn : 1;
        if (q.hv.flames > 0) {
          q.hurtAt = this.tick;
          q.hurtBy = "eye";
          continue;
        }
        // (A defender's light is no gatherer's haul: hitting one, even out, steals nothing. Ladi, 21 Dec.)
      } else this.harvestSteal(p, q);
      this.harvestHome(q);
    }
    if (MASK[h.kind].eats) for (const w of [...this.wisps]) if (w.guild !== p.guild && hit(w.pos)) this.eatWisp(w);
  }

  /**
   * A mask's gaze lands on a rival: it steals `steal` points from their guild for its own (Ladi, 21 Dec), or what
   * they have if that is less.
   */
  private harvestSteal(mask: Lamplighter, from: Lamplighter) {
    const points = Math.min(HARVEST.steal, this.scores[from.guild]!);
    if (points <= 0) return;
    this.scores[from.guild]! -= points;
    this.scores[mask.guild]! += points;
    this.harvestStolen.push({ x: from.pos.x, y: from.pos.y, from: from.guild, to: mask.guild, who: from.id, by: mask.id, points });
  }

  /** A cage lets go of its held catch: it will come down `charge` ticks from now, as wide as it was held for. */
  private cageLetGo(h: HarvestRole) {
    const g = h.charge!;
    g.reach = cageReach(this.tick - (g.held ?? this.tick));
    g.at = this.tick + MASK.cage.charge;
  }

  /** Lighthouse Point: may a mask of this island go by the drowned road between these two hunting grounds? */
  roadGoes(quarter: number, from: number, to: number): boolean {
    return roadGoes(this.shrine, quarter, from, to);
  }

  /** Lighthouse Point: the drowned road's end on hunting ground `on`, for the way to `toward`. */
  roadEnd(on: number, toward: number): Pt | null {
    return roadEnd(this.shrine, on, toward);
  }

  /** Do rivals see this mask? All but the cage, always. A cage only once its held catch is let go, until a moment after it comes down. Never one under the sea. */
  maskShows(h: HarvestRole): boolean {
    if (h.dive) return false;
    if (h.role !== "mask" || h.kind !== "cage") return true;
    return this.tick < h.shown || (h.charge !== null && h.charge.at !== null);
  }

  /** Ground a mask of this quarter can stand on. */
  private maskGround(q: Pt, quarter: number): boolean {
    const plan = this.shrine.gimmicks.harvest!, c = this.board.center;
    return this.board.inside(q) && this.board.passable(q, Mover.Walker) && maskMay(plan, q.x - c.x, q.y - c.y, quarter, this.tick) && !this.ferryLit(q);
  }

  /**
   * The fist's grab, from where it stands: the nearest rival gatherer within a tile of it, in front of it or
   * beside it, is caught and sent home. A defender it costs a flame, and throws back too far to step straight
   * round to its back. Someone behind it is out of its reach: that is the way in for a defender.
   */
  private fistGrab(p: Lamplighter, h: HarvestRole): boolean {
    const far = (q: Lamplighter) => Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    const prey = this.players
      .filter((q) => q.guild !== p.guild && q.hv?.role === "gatherer" && !q.hv.ride && cheb(p.pos, q.pos) <= 1 && !isBehind(p.pos, h.face, q.pos))
      .sort((a, b) => far(a) - far(b))[0];
    if (!prey) return false;
    h.grabbed = this.tick;
    const dx = sign(prey.pos.x - p.pos.x), dy = sign(prey.pos.y - p.pos.y);
    if (dx || dy) h.face = Math.atan2(dy, dx);
    const q = prey.hv!;
    if (q.defUntil > this.tick && --q.flames > 0) {
      const fx = dx || Math.round(Math.cos(h.face)), fy = dy || Math.round(Math.sin(h.face));
      for (let i = 0; i < HARVEST.fistFling && this.board.canStep(prey.pos, fx, fy, Mover.Walker); i++) prey.pos = pt(prey.pos.x + fx, prey.pos.y + fy);
      // Whatever they were about is knocked out of them: the strike has to be ordered again.
      prey.action = { kind: "idle" };
      prey.path = [];
      prey.pathGoal = null;
      prey.beam = null;
      this.queued.delete(prey.id);
      q.strike = null;
      prey.hurtAt = this.tick;
      prey.hurtBy = "eye";
      return true;
    }
    this.harvestHome(prey);
    return true;
  }

  /** The landing of every jump being gathered for: where it will come down, and the ticks until it does. */
  private jumpMarks(): NonNullable<GameSnapshot["harvest"]>["marks"] {
    const out: NonNullable<GameSnapshot["harvest"]>["marks"] = [];
    for (const p of this.players) {
      const h = p.hv;
      if (h?.role !== "mask" || !h.jump) continue;
      const to = this.maskLanding(p.pos, h.jump.to, h.quarter);
      if (to) out.push({ x: to.x, y: to.y, left: Math.max(0, h.jump.at - this.tick), jump: true, by: p.id });
    }
    return out;
  }

  /**
   * Where a mask's jump toward `to` comes down: up to HARVEST.jump tiles off, on ground it could stand on, in
   * its own quarter. It can't leap a band of light, so aimed over one, or at anything else it can't come down
   * on, it lands as far along the way there as it can.
   */
  maskLanding(from: Pt, to: Pt, quarter: number): Pt | null {
    const plan = this.shrine.gimmicks.harvest, b = this.board, c = b.center;
    const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy);
    if (!plan || !len) return null;
    const ok = (q: Pt) =>
      !samePt(q, from) && Math.hypot(q.x - from.x, q.y - from.y) <= HARVEST.jump + 0.5 && b.inside(q) && b.passable(q, Mover.Walker) && maskMay(plan, q.x - c.x, q.y - c.y, quarter, this.tick);
    for (let d = Math.min(HARVEST.jump, len); d > 0; d--) {
      const aim = pt(Math.round(from.x + (dx / len) * d), Math.round(from.y + (dy / len) * d));
      let best: Pt | null = null, bestD = Infinity;
      for (let oy = -2; oy <= 2; oy++)
        for (let ox = -2; ox <= 2; ox++) {
          const q = pt(aim.x + ox, aim.y + oy), off = Math.hypot(ox, oy);
          if (off < bestD && ok(q)) (bestD = off), (best = q);
        }
      if (best) return best;
    }
    return null;
  }

  /** How many of a guild are behind a mask or on their way to one, inside the arch included: the ones `maskCap` counts. */
  private masksOf(guild: number): number {
    return this.players.filter((q) => q.guild === guild && q.hv && q.hv.role !== "gatherer" && q.hv.role !== "down" && q.hv.role !== "aboard").length;
  }

  private roleView(p: Lamplighter, h: HarvestRole): NonNullable<GameSnapshot["players"][number]["hv"]> {
    const left = (until: number) => (until > this.tick ? until - this.tick : undefined);
    const masked = h.role === "mask";
    const clock = { picking: HARVEST.pick, choosing: HARVEST.choose, landing: HARVEST.warn, down: HARVEST.down }[h.role as string];
    return {
      role: h.role,
      kind: h.role === "gatherer" ? undefined : h.kind,
      by: h.role === "down" ? h.by : undefined,
      swept: h.role === "down" && h.swept ? true : undefined,
      dive: h.dive ? ([h.dive.from.x, h.dive.from.y, h.dive.to.x, h.dive.to.y, h.dive.at - this.tick] as [number, number, number, number, number]) : undefined,
      ride: h.ride ? true : undefined,
      post: (h.role === "gatherer" && !h.ride && this.linePosts.size > 0 && this.linePostNear(p.pos) !== null) || undefined,
      face: h.face,
      charge: h.charge ? (h.charge.at === null ? MASK[h.kind].charge : Math.max(0, h.charge.at - this.tick)) : undefined,
      // A cage's catch: the ticks it has been held so far, while it is; and how far it reaches (so far, while held).
      held: h.kind === "cage" && h.charge && h.charge.at === null ? this.tick - (h.charge.held ?? this.tick) : undefined,
      reach: h.kind === "cage" && h.charge ? (h.charge.reach ?? cageReach(this.tick - (h.charge.held ?? this.tick))) : undefined,
      gazed: h.gazed === this.tick || undefined,
      jump: h.jump ? Math.max(0, h.jump.at - this.tick) : undefined,
      leapt: h.jumped === this.tick || undefined,
      jumpIn: masked && MASK[h.kind].jumps ? left(h.jumped + HARVEST.jumpEvery) : undefined,
      wind: h.dash ? Math.max(0, h.dash.at - this.tick) : undefined,
      dashed: h.dashed === this.tick || undefined,
      grabbed: h.grabbed === this.tick || undefined,
      stuck: masked ? left(h.stuck) : undefined,
      unseen: (masked && !this.maskShows(h)) || undefined,
      back: h.back >= 0 ? Math.max(0, HARVEST.back - (this.tick - h.back)) : undefined,
      eat: h.eat && h.eat.since >= 0 ? Math.max(0, HARVEST.eat - (this.tick - h.eat.since)) : undefined,
      time: masked && h.maskUntil ? left(h.maskUntil) : undefined,
      def: left(h.defUntil),
      flames: h.defUntil > this.tick ? h.flames : undefined,
      lock: left(h.lock),
      full: (h.role === "gatherer" && this.masksOf(p.guild) >= HARVEST.maskCap) || undefined,
      left: clock === undefined ? undefined : Math.max(0, clock - (this.tick - h.since)),
      hover: h.hover ? [h.hover.x, h.hover.y] : undefined,
      quarter: (h.role === "mask" || h.role === "choosing") && h.quarter >= 0 ? h.quarter : undefined,
    };
  }

  /** A mask is taken, and there is no way back: next a dark quarter, then a landing in it. */
  private throughArch(h: HarvestRole, kind: MaskKind | undefined) {
    h.role = "choosing";
    h.kind = kind && MASK_KINDS.includes(kind) ? kind : "standard";
    h.since = this.tick;
    h.hover = null;
    h.quarter = -1;
  }

  /** One tick of a Dark Harvest role. True when the role has used the lamplighter's tick. */
  private harvestPlayer(p: Lamplighter, cmd: Command | undefined): boolean {
    const h = (p.hv ??= this.freshRole());
    const o = cmd?.hv, plan = this.shrine.gimmicks.harvest!, c = this.board.center;
    const still = () => {
      p.prev = p.pos;
      p.moved = false;
      p.action = { kind: "idle" };
      p.beam = null;
      p.beam2 = null;
      p.path = [];
      p.pathGoal = null;
    };
    switch (h.role) {
      case "down":
        still();
        if (this.tick - h.since >= HARVEST.down) {
          h.role = "gatherer";
          this.harvestHome(p);
          h.lock = this.tick + HARVEST.lock;
        }
        return true;
      case "aboard": {
        // Lighthouse Point, on the Ferry: nothing reaches them. They step off at a dock it waits at.
        still();
        const dock = this.ferryDock();
        if (o?.k === "alight" && dock) {
          p.pos = p.prev = this.nearestFree(dock.dock, 0);
          h.role = "gatherer";
          h.since = this.tick;
          for (const [w, rider] of this.stowed) {
            if (rider !== p.id) continue;
            this.stowed.delete(w);
            const wisp = this.wisps[w];
            if (wisp) (wisp.frozen = 0), (wisp.pos = wisp.prev = p.pos);
          }
        }
        return true;
      }
      case "picking":
        // Inside the arch, off the field: the masks are laid out, and nothing out there reaches them.
        still();
        if (o?.k === "arch") this.throughArch(h, o.kind);
        else if (o?.k === "leave" || this.tick - h.since >= HARVEST.pick) {
          h.role = "gatherer";
          h.lock = this.tick + HARVEST.pickShut;
        }
        return true;
      case "choosing": {
        still();
        // Two steps. First a quarter, seeing nothing new; it is final, and the clock starts again.
        // Then a spot in it, with a look round wherever they point, in that quarter only.
        // (Not where the beam is, or is about to be.)
        const inQ = (x: number, y: number) => maskMay(plan, x - c.x, y - c.y, h.quarter, this.tick) && !inSweep(plan, x - c.x, y - c.y, this.tick, SWEEP.warn);
        if (h.quarter < 0) {
          if (o?.k === "quarter" && regionsOf(plan).includes(o.q)) (h.quarter = o.q), (h.since = this.tick);
        } else if (o?.k === "hover" && this.board.inside(pt(o.x, o.y)) && inQ(o.x, o.y)) h.hover = pt(o.x, o.y);
        let land = h.quarter >= 0 && o?.k === "land" && inQ(o.x, o.y) && this.canLand(pt(o.x, o.y)) ? pt(o.x, o.y) : null;
        if (!land && this.tick - h.since >= HARVEST.choose) {
          // Out of time: the edge of the quarter they chose, or else of the nearer one beside their home.
          const q = h.quarter >= 0 ? h.quarter : regionsOf(plan).reduce((a, k) => (cheb(this.edgeLanding(k), p.pos) < cheb(this.edgeLanding(a), p.pos) ? k : a), 0);
          land = this.edgeLanding(q);
        }
        if (land) {
          h.role = "landing";
          h.since = this.tick;
          h.land = land;
          // Come down in the plaza, it is still of the quarter it chose: the one it may go back out into.
          const lq = harvestQuarter(plan, land.x - c.x, land.y - c.y);
          if (lq >= 0 && lq !== PLAZA) h.quarter = lq;
          h.hover = null;
        }
        return true;
      }
      case "landing":
        still();
        if (this.tick - h.since >= HARVEST.warn) {
          h.role = "mask";
          p.pos = p.prev = h.land!;
          h.face = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
          h.charge = null;
          h.jump = null;
          h.jumped = -99;
          h.dash = null;
          h.dashed = h.grabbed = -99;
          h.stuck = h.shown = 0;
          h.eat = null;
          h.back = -1;
          h.land = null;
          h.maskUntil = this.opts.maskTimer === false ? 0 : this.tick + MASK_TIME[h.kind];
        }
        return true;
      case "mask":
        // Lighthouse Point: under the sea on the drowned road, until it surfaces at the far end.
        if (h.dive) {
          still();
          if (this.tick >= h.dive.at) {
            p.pos = p.prev = h.dive.to;
            p.moved = true;
            h.dive = null;
          }
          return true;
        }
        if (plan.isles && o?.k === "dive" && h.back < 0 && !h.jump && !h.dash && h.charge === null && h.eat === null) {
          const here = harvestQuarter(plan, p.pos.x - c.x, p.pos.y - c.y), from = this.roadEnd(here, o.q), to = this.roadEnd(o.q, here);
          if (from && to && this.roadGoes(h.quarter, here, o.q) && cheb(p.pos, from) <= ROAD.reach) {
            still();
            h.dive = { from: p.pos, to, at: this.tick + ROAD.dive, q: o.q };
            return true;
          }
        }
        // Lighthouse Point: the beam puts out any mask it reaches.
        if (plan.isles && (inSweep(plan, p.pos.x - c.x, p.pos.y - c.y, this.tick) || this.ferryLit(p.pos))) {
          h.role = "down";
          h.since = this.tick;
          h.by = undefined;
          h.swept = true;
          h.charge = null;
          h.jump = null;
          h.dash = null;
          h.stuck = 0;
          h.eat = null;
          h.back = -1;
          return false;
        }
        return this.maskTick(p, h, cmd);
      case "gatherer": {
        if (h.ride) {
          // On the line: no steering, no staff, no stopping until the far post.
          still();
          const got = h.ride.splice(0, HARVEST.lineSpeed);
          const at = got[got.length - 1]!;
          p.facing = pt(sign(at.x - p.pos.x), sign(at.y - p.pos.y));
          p.pos = at;
          p.moved = true;
          if (h.ride.length === 0) (h.ride = null), (h.rode = this.tick);
          return true;
        }
        if (h.defUntil && h.defUntil <= this.tick) (h.defUntil = 0), (h.flames = 0), (h.strike = null);
        const defender = h.defUntil > this.tick;
        const arch = this.arches[p.guild];
        if ((o?.k === "arch" || o?.k === "tent") && arch && !defender && h.lock <= this.tick && cheb(p.pos, arch) <= 2 && this.masksOf(p.guild) < HARVEST.maskCap) {
          still();
          // Inside first, to pick a mask in safety; or straight through with one named.
          if (o.k === "tent") (h.role = "picking"), (h.since = this.tick);
          else this.throughArch(h, o.kind);
          return true;
        }
        if (o?.k === "board") {
          // Lighthouse Point: onto the Ferry from its dock, with the wisps their staff holds.
          const dock = this.ferryDock();
          if (dock && cheb(p.pos, dock.dock) <= FERRY.reach) {
            for (const w of this.wisps) {
              if (w.holder !== p.id || this.stowed.has(w.id)) continue;
              this.letGo(w);
              w.target = null;
              w.frozen = this.tick + 2;
              w.pos = w.prev = dock.dock;
              this.stowed.set(w.id, p.id);
            }
            still();
            p.pos = p.prev = dock.dock;
            h.role = "aboard";
            h.since = this.tick;
            h.strike = null;
            return true;
          }
        }
        if (o?.k === "ride" && h.rode !== this.tick) {
          // Ride, from beside a post: a step onto it and off along the line, no aiming at the post tile needed.
          const post = this.linePostNear(p.pos);
          if (post) {
            still();
            p.facing = pt(sign(post.x - p.pos.x), sign(post.y - p.pos.y));
            p.pos = post;
            p.moved = true;
            this.takeLine(p, h, this.linePosts.get(post.y * this.board.width + post.x)!);
            return true;
          }
        }
        if (o?.k === "burn") {
          // A wisp is burned from close by: within HARVEST.burnReach tiles, and in sight.
          const can = (w: Wisp | undefined): w is Wisp => !!w && w.guild === p.guild && !w.golden && cheb(p.pos, w.pos) <= HARVEST.burnReach && this.inReach(p, w);
          // With none named it is the closest one: one press, for when there is no time to pick.
          const far = (w: Wisp) => Math.hypot(w.pos.x - p.pos.x, w.pos.y - p.pos.y);
          const w = o.wisp !== undefined ? this.wisps[o.wisp] : this.wisps.filter(can).sort((x, y) => far(x) - far(y) || x.id - y.id)[0];
          if (can(w)) {
            this.eatWisp(w);
            h.flames = defender ? Math.min(HARVEST.flames, h.flames + 1) : HARVEST.flames;
            h.defUntil = Math.max(h.defUntil, this.tick) + HARVEST.defFor;
          }
        }
        if (o?.k === "strike" && h.defUntil > this.tick) h.strike = o.id;
        else if (cmd?.action) h.strike = null;
        if (h.strike === null || h.defUntil <= this.tick) return false;
        // On a strike: close on the mask, and with a step behind it, put it out.
        const t = this.players.find((q) => q.id === h.strike);
        // (A cage nobody can see can't be gone for.)
        if (!t?.hv || t.hv.role !== "mask" || t.guild === p.guild || !this.maskShows(t.hv)) {
          h.strike = null;
          return false;
        }
        p.prev = p.pos;
        p.moved = false;
        p.beam = null;
        p.beam2 = null;
        p.action = { kind: "idle" };
        if (cheb(p.pos, t.pos) <= 1) {
          if (isBehind(t.pos, t.hv.face, p.pos)) {
            t.hv.role = "down";
            t.hv.since = this.tick;
            t.hv.by = p.id;
            t.hv.swept = false;
            t.hv.charge = null;
            t.hv.jump = null;
            t.hv.dash = null;
            t.hv.stuck = 0;
            t.hv.eat = null;
            t.hv.back = -1;
            h.strike = null;
          }
        } else {
          p.path = this.board.walkPath(p.pos, t.pos, true);
          p.pathGoal = null;
          this.walk(p);
        }
        return true;
      }
    }
  }

  /**
   * A mask's tick: it walks within its quarter, gazes, jumps, eats a still wisp it stands by, or takes the
   * mask off. One thing at a time: a new order calls off what it was doing, but for a gaze order while
   * it gazes, which only steers the gaze, and a jump order while it gathers, which only moves the jump.
   * Which of these a mask can do, and how fast, goes by its kind (MASK). An order its kind has no use for is lost.
   */
  private maskTick(p: Lamplighter, h: HarvestRole, cmd: Command | undefined): boolean {
    const o = cmd?.hv, act = cmd?.action, k = MASK[h.kind];
    p.prev = p.pos;
    p.moved = false;
    p.beam = null;
    p.beam2 = null;
    if (cmd?.toggleRun) p.run = !p.run;
    const halt = () => {
      p.action = { kind: "idle" };
      p.path = [];
      p.pathGoal = null;
    };
    // Giving a gaze up. A cage that had shown itself stays seen a moment longer: it can't just wink out.
    const drop = () => {
      if (h.kind === "cage" && h.charge && this.maskShows(h)) h.shown = this.tick + 1 + HARVEST.cageShown;
      h.charge = null;
    };
    // The standard goes as any lamplighter does. The others have their own pace: a slow mask is slow whatever it carries.
    const pace = h.kind === "standard" ? undefined : k.run;
    // A fist that missed its dash lies where it stopped, facing the way it went, until it can lift again.
    // Its time is up (the mask timer): the mask comes off where it stands, whatever it was doing, and the arch
    // stays shut to them a while, so that the others in the guild get their turn.
    if (h.maskUntil && this.tick >= h.maskUntil) {
      drop();
      halt();
      h.role = "gatherer";
      h.back = -1;
      h.jump = null;
      h.dash = null;
      h.eat = null;
      h.maskUntil = 0;
      h.lock = this.tick + HARVEST.lock;
      return true;
    }
    if (this.tick <= h.stuck) {
      halt();
      return true;
    }
    if (h.back >= 0) {
      // Taking the mask off: five ticks stood still. Any other order calls it off.
      if (act?.kind === "walk" || o?.k === "gaze" || o?.k === "release" || o?.k === "jump" || o?.k === "dash" || o?.k === "eat") h.back = -1;
      else {
        halt();
        if (this.tick - h.back >= HARVEST.back) {
          h.role = "gatherer";
          h.back = -1;
          h.charge = null;
          h.jump = null;
          h.dash = null;
          h.eat = null;
        }
        return true;
      }
    }
    if (o?.k === "unmask") {
      h.back = this.tick;
      drop();
      h.jump = null;
      h.dash = null;
      h.eat = null;
      halt();
      return true;
    }
    if (o?.k === "gaze") {
      const to = pt(o.x, o.y);
      if (k.gaze === "cone") {
        if (h.charge) h.charge.to = to;
        else h.charge = { to, at: null, burned: [] };
      } else if (k.gaze === "line") {
        // The needle's eye looks down its line at once, and the line is fixed from then on. A new aim begins the charge again.
        if (!samePt(to, p.pos)) h.face = Math.atan2(to.y - p.pos.y, to.x - p.pos.x);
        h.charge = { to, at: this.tick + k.charge, burned: [] };
      } else if (!h.charge) {
        // The cage's has no aim: it opens over where it stands, and is held, unseen, until it is let go (below).
        // Asked again while it is held or coming down, it just goes on.
        h.charge = { to: p.pos, at: null, burned: [], held: this.tick };
      }
      h.jump = null;
      h.dash = null;
      h.eat = null;
      halt();
    } else if (o?.k === "release") {
      if (h.kind === "cage") {
        // Let go: it shows, and comes down `charge` ticks later, as wide as it was held for. With nothing held, a tap.
        if (!h.charge) h.charge = { to: p.pos, at: null, burned: [], held: this.tick };
        if (h.charge.at === null) this.cageLetGo(h);
        h.jump = null;
        h.dash = null;
        h.eat = null;
        halt();
      }
    } else if (o?.k === "jump") {
      // Not while the last jump is still in its legs: the order is lost, and what it was doing goes on.
      if (k.jumps && this.tick >= h.jumped + HARVEST.jumpEvery) {
        const to = pt(o.x, o.y);
        // Where it will come down is marked on the ground from the first tick. So a new aim starts the gathering
        // again: a mark that moved on the last tick would warn nobody.
        if (!h.jump || !samePt(h.jump.to, to)) h.jump = { to, at: this.tick + HARVEST.jumpCharge };
        drop();
        h.eat = null;
        halt();
      }
    } else if (o?.k === "dash") {
      if (h.kind === "fist") {
        const to = pt(o.x, o.y);
        // It goes on walking as it winds up (Ladi, 21 Dec), so whoever it is after gains nothing on it meanwhile.
        if (h.dash) h.dash.to = to;
        else h.dash = { to, at: this.tick + HARVEST.fistWind };
        drop();
      }
    } else if (o?.k === "eat") {
      if (k.beside) {
        h.eat = { wisp: o.wisp, since: -1 };
        drop();
        h.jump = null;
        halt();
      }
    } else if (act?.kind === "walk") {
      drop();
      h.jump = null;
      // A fist winding up walks on and keeps its dash.
      h.eat = null;
      p.action = act;
      p.pathGoal = null;
    } else if (act) {
      // Stop (S, or the gaze's own button while it is under way) calls a gaze or a dash off and stands still.
      if (act.kind === "idle") {
        drop();
        h.dash = null;
      }
      halt();
    }
    if (h.jump) {
      // Gathering: it stands and turns to where it will go, which is the tell. Then it is there.
      h.face = gazeTurned(p.pos, h.face, h.jump.to, HARVEST.gazeTurn);
      if (this.tick >= h.jump.at) {
        const to = this.maskLanding(p.pos, h.jump.to, h.quarter);
        if (to) {
          h.face = Math.atan2(to.y - p.pos.y, to.x - p.pos.x);
          p.facing = pt(sign(to.x - p.pos.x), sign(to.y - p.pos.y));
          p.pos = to;
          p.moved = true;
          h.jumped = this.tick;
        }
        h.jump = null;
      }
      return true;
    }
    if (h.dash && this.tick < h.dash.at) {
      // Winding up: it draws back and turns to where it will go, which is the tell, and walks on as it does.
      if (p.action.kind === "walk") {
        const to = p.action.to;
        if (!p.pathGoal || !samePt(p.pathGoal, to)) {
          p.path = this.maskPath(p.pos, to, h.quarter);
          p.pathGoal = to;
        }
        this.walk(p, pace);
        if (p.path.length === 0) halt();
      }
      h.face = gazeTurned(p.pos, h.face, h.dash.to, HARVEST.gazeTurn);
      return true;
    }
    if (h.dash) {
      // Then it goes, straight, the whole fistDash tiles the way it was aimed, however near the aim was (Ladi,
      // 21 Dec: one real attempt, unlike the needle eye), and grabs whoever it comes within a tile of on the way.
      // Where it was walking to is forgotten.
      h.face = gazeTurned(p.pos, h.face, h.dash.to, HARVEST.gazeTurn);
      if (this.tick >= h.dash.at) {
        const from = p.pos, to = h.dash.to, len = Math.hypot(to.x - from.x, to.y - from.y);
        h.dash = null;
        halt();
        h.dashed = this.tick;
        if (len) h.face = Math.atan2(to.y - from.y, to.x - from.x);
        const way = h.face;
        let caught = this.fistGrab(p, h);
        for (let d = 1; !caught && d <= HARVEST.fistDash; d++) {
          const next = pt(Math.round(from.x + Math.cos(way) * d), Math.round(from.y + Math.sin(way) * d));
          if (samePt(next, p.pos)) continue;
          // It stops at the edge of the light, and at anything it can't cross. From there its grab still reaches a tile on.
          if (!this.maskGround(next, h.quarter) || !this.board.canStep(p.pos, next.x - p.pos.x, next.y - p.pos.y, Mover.Walker)) break;
          p.facing = pt(next.x - p.pos.x, next.y - p.pos.y);
          p.pos = next;
          p.moved = true;
          caught = this.fistGrab(p, h);
        }
        // A miss: it lies there, its back open, for fistStuck ticks.
        if (!caught) h.stuck = this.tick + HARVEST.fistStuck;
      }
      return true;
    }
    if (h.charge) {
      const g = h.charge;
      if (k.gaze !== "cone") {
        // A cage held at its widest for `cageGrace` ticks more lets go by itself: it can't hide for ever.
        if (g.at === null) {
          if (this.tick - (g.held ?? this.tick) >= HARVEST.cageHold + HARVEST.cageGrace) this.cageLetGo(h);
          return true;
        }
        // The needle's line and the cage's ring are fixed when they are asked for: they charge, go off once, and are done.
        if (this.tick >= g.at!) {
          this.gazeOn(p, h, g.burned);
          if (this.tick >= g.at! + k.hold) drop();
        }
        return true;
      }
      // The run 4 eye. It turns to face its aim; then the eye charges, following a new aim slowly; then
      // the gaze is on for the tick it is charged and gazeHold more, sweeping after the aim a little faster.
      if (g.at === null) {
        h.face = gazeTurned(p.pos, h.face, g.to, HARVEST.gazeTurn);
        if (gazeFaces(p.pos, h.face, g.to, HARVEST.gazeAim)) g.at = this.tick + k.charge;
      } else if (this.tick < g.at) h.face = gazeTurned(p.pos, h.face, g.to, HARVEST.gazeTrack);
      else {
        h.face = gazeTurned(p.pos, h.face, g.to, HARVEST.gazeSweep);
        this.gazeOn(p, h, g.burned);
        if (this.tick >= g.at + k.hold) h.charge = null;
      }
      return true;
    }
    if (h.eat) {
      const w = this.wisps[h.eat.wisp];
      if (!w || w.guild === p.guild) h.eat = null;
      else if (cheb(p.pos, w.pos) <= 1) {
        // Beside it: it has to lie still, in nobody's staff, for the whole count.
        h.face = Math.atan2(w.pos.y - p.pos.y, w.pos.x - p.pos.x) || h.face;
        if (h.eat.since < 0 || w.holder !== null || !samePt(w.pos, w.prev)) h.eat.since = this.tick;
        if (this.tick - h.eat.since >= HARVEST.eat) {
          this.eatWisp(w);
          h.eat = null;
        }
      } else {
        h.eat.since = -1;
        p.path = this.maskPath(p.pos, w.pos, h.quarter);
        if (p.path.length && samePt(p.path[p.path.length - 1]!, w.pos)) p.path.pop();
        this.walk(p, pace);
        if (p.moved) h.face = Math.atan2(p.facing.y, p.facing.x);
        // It can't be reached from this quarter.
        if (!p.moved && cheb(p.pos, w.pos) > 1) h.eat = null;
      }
      return true;
    }
    // A fist on the move, or standing: whoever is within its reach it has, and that is its tick.
    if (h.kind === "fist" && this.fistGrab(p, h)) return true;
    if (p.action.kind === "walk") {
      const to = p.action.to;
      if (!p.pathGoal || !samePt(p.pathGoal, to)) {
        p.path = this.maskPath(p.pos, to, h.quarter);
        p.pathGoal = to;
      }
      this.walk(p, pace);
      if (p.moved) h.face = Math.atan2(p.facing.y, p.facing.x);
      if (p.path.length === 0) halt();
      // And whoever its step has brought within reach.
      if (h.kind === "fist" && p.moved) this.fistGrab(p, h);
    }
    return true;
  }

  /** Dark Harvest is being played (on a map built for it). */
  private harvesting = false;

  private harvestSetup() {
    this.harvesting = true;
    const plan = this.shrine.gimmicks.harvest!, c = this.board.center;
    this.braziers = this.shrine.hearths.map((h) => {
      if (cheb(h, c) <= 1) return { pos: h, worth: HARVEST.centre, home: -1 };
      // A home brazier is the one its guild starts round. (With fewer than four guilds an empty corner's is nobody's.)
      const home = this.shrine.starts.findIndex((st) => st.some((q) => cheb(q, h) <= 5));
      const corner = Math.abs(Math.abs(h.x - c.x) - plan.home) <= 1 && Math.abs(Math.abs(h.y - c.y) - plan.home) <= 1;
      return { pos: h, worth: corner ? HARVEST.home : HARVEST.quarter, home: corner ? (home >= 0 ? home : -2) : -1 };
    });
    if (plan.isles) this.lighthouseSetup();
    this.rails = railLoop(this.board, plan);
    // The cart sets off from somewhere new each game: anywhere on its rails out in the dark. (Lighthouse Point has no cart.)
    const outs = this.rails.map((q, i) => i).filter((i) => !this.onBand(this.rails[i]!) && cheb(this.rails[i]!, c) > 12);
    if (outs.length) {
      const top = outs[this.rng.int(outs.length)]!;
      this.cart = { i: top, pi: top, prev: this.rails[top]!, banks: [], swept: this.cartTouches(top, top) };
    }
    this.arches = this.shrine.starts.map((_, g) => {
      const home = this.braziers.find((z) => z.home === g);
      return home ? this.nearestFree(archOf(this.board, home.pos), 0) : null;
    });
    for (const [a, b] of plan.lines) {
      const A = pt(c.x + a![0]!, c.y + a![1]!), B = pt(c.x + b![0]!, c.y + b![1]!);
      this.linePosts.set(A.y * this.board.width + A.x, B);
      this.linePosts.set(B.y * this.board.width + B.x, A);
    }
    for (const p of this.players) p.hv = this.freshRole();
  }

  /**
   * Lighthouse Point: what each brazier is, the Ferry's round, every island's first value and the nightshades.
   * Homes score nothing; a dark island's braziers feed its tally; the lighthouse island's pay at once.
   */
  private lighthouseSetup() {
    const plan = this.shrine.gimmicks.harvest!, isles = plan.isles!, c = this.board.center;
    for (const z of this.braziers) {
      const q = harvestQuarter(plan, z.pos.x - c.x, z.pos.y - c.y);
      if (z.home !== -1) z.worth = 0;
      else if (q >= ISLE0) (z.isle = q - ISLE0), (z.worth = 1);
      else z.worth = cheb(z.pos, c) <= 1 ? FERRY.top : FERRY.tier;
    }
    this.ferryCalls = ferryRound(c, isles.dark.map((_, i) => dockOf(this.shrine, i)), isles.dark.map((_, i) => dockWay(this.shrine, i)), this.board);
    this.isleTally = isles.dark.map((_, i) => ({ holder: -1, tally: 0, value: this.isleValue(i) }));
    // Nightshades: so many to a tier, spread round it, each on open ground of its own tier.
    const b = this.board, rings = [[isles.tiers[0] + 2, isles.light - 2], [isles.tiers[1] + 2, isles.tiers[0] - 2], [3, isles.tiers[1] - 2]] as const;
    this.standers = [];
    SHADES.tiers.forEach((n, tier) => {
      const [from, to] = rings[tier]!, start = this.rng.next() * Math.PI * 2;
      for (let k = 0; k < n; k++) {
        const a = start + (k / n) * Math.PI * 2, r = (from + to) / 2;
        const want = pt(Math.round(c.x + Math.cos(a) * r), Math.round(c.y + Math.sin(a) * r));
        let home: Pt | null = null, best = Infinity;
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) {
            const q = pt(want.x + dx, want.y + dy), d = Math.hypot(dx, dy);
            if (d < best && b.inside(q) && b.passable(q, Mover.Walker) && b.level(q) === tier && b.tile(q) !== Tile.Stair && !this.stones.has(q.y * b.width + q.x) && !this.escapes.has(q.y * b.width + q.x)) (home = q), (best = d);
          }
        if (home) this.standers.push({ id: this.standerIds++, home, pos: home, prev: home, out: false });
      }
    });
  }

  /** A dark island's next value. The bigger islands (the first of them) tend to draw more, the smallest less; none is sure of it. */
  private isleValue(i: number): number {
    const [lo, hi] = FERRY.value, draw = () => lo + this.rng.int(hi - lo + 1), n = this.shrine.gimmicks.harvest!.isles!.dark.length;
    return i < FERRY.big ? Math.max(draw(), draw()) : i >= n - FERRY.big ? Math.min(draw(), draw()) : draw();
  }

  /** The Ferry and the island tallies, for the snapshot. */
  private ferryView(): { ferry?: NonNullable<GameSnapshot["harvest"]>["ferry"]; isles?: [number, number, number][] } {
    const f = this.ferryNow();
    if (!f) return {};
    return {
      ferry: { x: f.x, y: f.y, at: f.docked >= 0 ? this.ferryCalls[f.docked]!.isle : -1, next: this.ferryCalls[f.docked >= 0 ? f.docked : f.to]!.isle, left: f.left, paid: this.ferryPaid, cargo: [...this.stowed.keys()] },
      isles: this.isleTally.map((t) => [t.holder, t.tally, t.value] as [number, number, number]),
    };
  }

  /** Where the Ferry is this tick (see ferryAt), or null where there is none. */
  ferryNow() {
    return this.ferryCalls.length ? ferryAt(this.board.center, this.ferryCalls, this.tick) : null;
  }

  /** The dock the Ferry is waiting at, or null while it is under way. */
  ferryDock(): FerryCall | null {
    const f = this.ferryNow();
    return f && f.docked >= 0 ? this.ferryCalls[f.docked]! : null;
  }

  /** Is this tile in the light of the Ferry's lamp: by the dock it waits at? No mask may stand there. */
  ferryLit(q: Pt): boolean {
    const d = this.ferryDock();
    return !!d && Math.hypot(q.x - d.dock.x, q.y - d.dock.y) <= FERRY.lamp;
  }

  /**
   * The Ferry's tick. On the tick it reaches a dock it collects the island: the guild holding it is paid its value,
   * the island goes neutral and draws a new one. Its riders come ashore onto the dock with it (still aboard, until
   * they step off), and the wisps they brought stay with them.
   */
  private ferryTick() {
    const f = this.ferryNow();
    if (!f) return;
    if (f.docked >= 0 && f.left === this.ferryCalls[f.docked]!.wait) {
      const call = this.ferryCalls[f.docked]!, isle = this.isleTally[call.isle]!;
      if (isle.holder >= 0 && isle.tally > 0) {
        this.scores[isle.holder] = (this.scores[isle.holder] ?? 0) + isle.value;
        this.ferryPaid.push({ isle: call.isle, guild: isle.holder, points: isle.value });
        const z = this.braziers.find((k) => k.isle === call.isle);
        if (z) this.harvestBanked.push({ x: z.pos.x, y: z.pos.y, guild: isle.holder as Guild, points: isle.value });
      }
      isle.holder = -1;
      isle.tally = 0;
      isle.value = this.isleValue(call.isle);
      for (const p of this.players) if (p.hv?.role === "aboard") p.pos = p.prev = call.dock;
    }
    for (const [w, rider] of this.stowed) {
      const wisp = this.wisps[w], p = this.players.find((q) => q.id === rider);
      if (!wisp || !p || p.hv?.role !== "aboard") {
        this.stowed.delete(w);
        if (wisp) wisp.frozen = 0;
        continue;
      }
      wisp.pos = wisp.prev = p.pos;
      wisp.target = null;
      wisp.frozen = this.tick + 2;
    }
  }

  /**
   * The nightshades of the lighthouse island. Each keeps to its own tier: it comes a tile a tick for the nearest
   * gatherer it sees there, keeps clear of defenders (who put it out from a tile off) and of every offspring, and wanders when it sees nobody.
   * One that reaches a gatherer strikes once (SHADES.hit points from their guild) and is gone, back a few ticks later
   * somewhere else on its tier. One a defender puts out is back a few ticks later at its post.
   */
  private shadeTick() {
    const b = this.board, plan = this.shrine.gimmicks.harvest!, c = b.center;
    const onIsle = (q: Pt) => harvestQuarter(plan, q.x - c.x, q.y - c.y) === PLAZA;
    const prey = this.players.filter((p) => p.hv?.role === "gatherer" && !p.hv.ride && onIsle(p.pos));
    const defenders = prey.filter((p) => p.hv!.defUntil > this.tick), gatherers = prey.filter((p) => p.hv!.defUntil <= this.tick);
    // Offspring, a guild's masks and an Evil Eye's alike, mean nothing to a nightshade: it neither keeps away from them nor goes for them (Ladi, 22 Dec).
    const taken = new Set(this.standers.filter((s) => !s.out).map((s) => key(s.pos)));
    // Open ground on a tier, well away from every gatherer.
    const post = (tier: number): Pt | undefined => {
      const W = b.width, n = plan.isles!.dark.length;
      const open = (this.pointFields?.[n + tier] ?? []).filter((q) => !taken.has(key(q)) && b.tile(q) !== Tile.Stair && !this.stones.has(q.y * W + q.x) && !this.escapes.has(q.y * W + q.x));
      const clear = (q: Pt) => Math.min(Infinity, ...prey.map((p) => Math.hypot(p.pos.x - q.x, p.pos.y - q.y)));
      const far = open.filter((q) => clear(q) >= SHADES.far);
      return far.length ? far[this.rng.int(far.length)]! : [...open].sort((x, y) => clear(y) - clear(x))[0];
    };
    // The island answers to scoring: one more nightshade for every so many points banked on it of late, one a tick
    // as the tab climbs. As it falls they go, one a tick, those already put out first.
    this.shadeTab = this.shadeTab.filter((k) => this.tick - k.tick < SHADES.tab);
    const want = Math.min(SHADES.most, Math.floor(this.shadeTab.reduce((n, k) => n + k.points, 0) / SHADES.per));
    const extras = this.standers.filter((s) => s.extra);
    if (extras.length < want) {
      const spot = post(this.rng.int(SHADES.tiers.length));
      if (spot) (this.standers.push({ id: this.standerIds++, home: spot, pos: spot, prev: spot, out: false, extra: true }), taken.add(key(spot)));
    } else if (extras.length > want) {
      const gone = extras.find((s) => s.out) ?? extras[0]!;
      if (!gone.out) taken.delete(key(gone.pos));
      this.standers = this.standers.filter((s) => s !== gone);
      this.shadeBack.delete(gone.id);
      this.shadeMoved.delete(gone.id);
      this.shadeStep.delete(gone.id);
    }
    for (const s of this.standers) {
      if (s.out) {
        if ((this.shadeBack.get(s.id) ?? 0) > this.tick) continue;
        // One that struck comes back somewhere else on its tier, well away from every gatherer there.
        if (this.shadeMoved.delete(s.id)) {
          const spot = post(b.level(s.home));
          if (spot) s.home = spot;
        }
        if (!taken.has(key(s.home))) (s.out = false), (s.pos = s.prev = s.home), taken.add(key(s.home));
        continue;
      }
      s.prev = s.pos;
      // A defender within a tile puts it out.
      if (defenders.some((d) => cheb(d.pos, s.pos) <= 1)) {
        s.out = true;
        taken.delete(key(s.pos));
        this.shadeBack.set(s.id, this.tick + SHADES.back);
        continue;
      }
      const tier = b.level(s.home), dist = (q: Pt, p: Pt) => Math.hypot(q.x - p.x, q.y - p.y);
      const fear = defenders.filter((d) => dist(d.pos, s.pos) <= SHADES.shy + 1);
      const target = gatherers.filter((g) => dist(g.pos, s.pos) <= SHADES.see).sort((x, y) => dist(x.pos, s.pos) - dist(y.pos, s.pos) || x.id - y.id)[0];
      const steps: Pt[] = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const q = pt(s.pos.x + dx, s.pos.y + dy);
          if (b.inside(q) && b.canStep(s.pos, dx, dy, Mover.Walker) && b.level(q) === tier && b.tile(q) !== Tile.Stair && onIsle(q) && !taken.has(key(q))) steps.push(q);
        }
      let next: Pt | null = null;
      const nearestFear = (q: Pt) => Math.min(...fear.map((d) => dist(d.pos, q)));
      if (fear.length) {
        // Away from the light.
        const best = steps.sort((x, y) => nearestFear(y) - nearestFear(x))[0];
        if (best && nearestFear(best) > nearestFear(s.pos)) next = best;
      } else if (target) {
        if (cheb(target.pos, s.pos) > 1) {
          const best = steps.sort((x, y) => dist(x, target.pos) - dist(y, target.pos))[0];
          if (best && dist(best, target.pos) < dist(s.pos, target.pos)) next = best;
        }
      } else if (steps.length && this.rng.int(3) === 0) {
        // Nobody in sight: it drifts about, never far from its post.
        const near = steps.filter((q) => dist(q, s.home) <= 7);
        if (near.length) next = near[this.rng.int(near.length)]!;
      }
      // A tile every `pace` ticks: after a step it stands the next tick out.
      if (next && this.tick - (this.shadeStep.get(s.id) ?? -99) < SHADES.pace) next = null;
      if (next) (taken.delete(key(s.pos)), (s.pos = next), taken.add(key(next)), this.shadeStep.set(s.id, this.tick));
      for (const g of gatherers) {
        if (cheb(g.pos, s.pos) > 1 || b.level(g.pos) !== tier) continue;
        const had = this.scores[g.guild] ?? 0, loss = Math.min(had, SHADES.hit);
        this.scores[g.guild] = had - loss;
        g.hurtAt = this.tick;
        g.hurtBy = "shade";
        if (loss > 0) this.harvestBanked.push({ x: g.pos.x, y: g.pos.y, guild: g.guild, points: -loss });
        // It strikes once and is gone, to come back somewhere else.
        s.out = true;
        taken.delete(key(s.pos));
        this.shadeBack.set(s.id, this.tick + SHADES.back);
        this.shadeMoved.add(s.id);
        break;
      }
    }
  }

  /** The cart's speed now, in tiles a tick: faster for every wisp banked in it lately, so it can't be camped. */
  cartSpeed() {
    let n = 0;
    for (const k of this.cart?.banks ?? []) if (this.tick - k.tick < HARVEST.boostFor) n += k.points;
    return HARVEST.cartSteps.find(([from]) => n >= from)![1];
  }

  /** Is the cart on a light band, or rounding the bonfire at the middle of the cross (where it takes no wisps)? */
  cartShut() {
    return !this.cart || this.cartShutAt(this.rails[this.cart.i]!);
  }

  /** Would the cart be shut at this tile of its rails: on a light band, or on its ring round the bonfire? */
  cartShutAt(at: Pt) {
    const plan = this.shrine.gimmicks.harvest, c = this.board.center;
    return !plan || inBand(plan, at.x - c.x, at.y - c.y) || Math.hypot(at.x - c.x, at.y - c.y) <= railRound() + 0.5;
  }

  private cartTick() {
    const cart = this.cart;
    if (!cart || !this.rails.length) return;
    cart.prev = this.rails[cart.i]!;
    cart.pi = cart.i;
    cart.banks = cart.banks.filter((k) => this.tick - k.tick < HARVEST.boostFor);
    // Every tile its body touches on the way takes wisps this tick: one against its side counts, and a fast cart skips none.
    cart.i = (cart.i + this.cartSpeed()) % this.rails.length;
    cart.swept = this.cartTouches(cart.pi, cart.i);
  }

  /** The tiles the cart's body touches rolling from one tile of its loop to another further on: where it is, for banking. */
  private cartTouches(from: number, to: number): Pt[] {
    const plan = this.shrine.gimmicks.harvest;
    if (!plan) return [];
    return cartTiles(this.board, plan, cartOnLine(this.board, plan, from, from, 1), cartOnLine(this.board, plan, to, to, 1));
  }

  /** Dark Harvest: a wisp within reach of a brazier it may be banked in, or of the cart, scores at once. True if it was banked. */
  private harvestBank(w: Wisp): boolean {
    if (w.frozen > this.tick) return false;
    const near = (q: Pt) => Math.hypot(q.x - w.pos.x, q.y - w.pos.y) <= HARVEST.bank + (this.board.tile(q) === Tile.Brazier ? 1 : 0);
    let worth = 0, at: Pt | null = null, isle: number | undefined;
    const cartAt = this.cart && this.rails[this.cart.i];
    // The cart takes any wisp by the rails as it rolls past, pushed there or held (none appears there by itself).
    if (cartAt && !this.cartShut() && this.cart!.swept.some(near)) (worth = HARVEST.cartWorth), (at = cartAt);
    else {
      const b = this.braziers.find((z) => z.worth > 0 && (z.home === -1 || z.home === w.guild) && near(z.pos));
      if (b) (worth = b.worth), (at = b.pos), (isle = b.isle);
    }
    if (!at) return false;
    const g = w.guild, before = this.scores[g]!;
    this.letGo(w);
    w.target = null;
    this.bankWisp(w);
    // bankWisp scored it once: the brazier's worth multiplies that.
    const base = this.scores[g]! - before, points = base * worth;
    if (at === cartAt) this.cart!.banks.push({ tick: this.tick, points: base });
    this.scores[g] = before + points;
    if (isle !== undefined && this.isleTally[isle]) {
      // Lighthouse Point: a dark island's brazier scores nothing now. The wisp goes on the island's tally: for its
      // holder (or to claim it), or against a rival's hold. The Ferry pays the holder when it calls.
      const t = this.isleTally[isle]!, by = base * FERRY.claim;
      this.scores[g] = before;
      if (t.holder === g || t.holder < 0 || t.tally <= 0) (t.holder = g), (t.tally = Math.max(0, t.tally) + by);
      else if ((t.tally -= by) <= 0) (t.tally = 0), (t.holder = -1);
      this.harvestBanked.push({ x: at.x, y: at.y, guild: g, points: 0, tally: t.holder === g ? by : -by });
    } else {
      this.harvestBanked.push({ x: at.x, y: at.y, guild: g, points });
      const plan = this.shrine.gimmicks.harvest, c = this.board.center;
      if (plan?.isles && points > 0 && harvestQuarter(plan, at.x - c.x, at.y - c.y) === PLAZA) this.shadeTab.push({ tick: this.tick, points });
    }
    this.placeWisp(w, new Set(this.wisps.filter((o) => o !== w).map((o) => key(o.pos))));
    w.prev = w.pos;
    return true;
  }

  // ---------------------------------------------------------------- match types

  /** Bonfire: where the ring is, when it moves next and where to, and who scored on this tick. */
  bonfireAt: Pt = pt(0, 0);
  bonfireNext: Pt | null = null;
  private bonfireMoves = 0;
  /** While it glides: where from, and the tick it arrives (it burns again from then). */
  bonfireFrom: Pt | null = null;
  private bonfireArrives = 0;
  bonfirePoints = 0;
  private bonfireSpots: Pt[] = [];
  bonfireScored: Guild | null = null;

  /** Is this tile inside the bonfire ring? */
  inBonfire(p: Pt) {
    return !this.bonfireMoving() && Math.hypot(p.x - this.bonfireAt.x, p.y - this.bonfireAt.y) <= BONFIRE.radius;
  }

  /** Ticks until the bonfire next sets off (0 or less once it has). */
  bonfireMoveIn() {
    return this.bonfireMoves - this.tick;
  }

  /** Is the bonfire gliding to its next spot? */
  bonfireMoving() {
    return this.tick < this.bonfireArrives;
  }

  /** Each guild's hold on the ring right now (a golden wisp counts 3). */
  bonfireHeld() {
    const held = new Array<number>(this.teams).fill(0);
    for (const w of this.wisps) if (this.inBonfire(w.pos)) held[w.guild]! += w.golden ? BONFIRE.golden : 1;
    return held;
  }

  private pickBonfire(not: Pt | null): Pt {
    const route = this.shrine.hearths.length >= 2 ? this.shrine.hearthRoute : null;
    if (route) return this.nextHearth(route, not);
    const far = this.bonfireSpots.filter((q) => !not || Math.hypot(q.x - not.x, q.y - not.y) >= 5);
    const pool = far.length ? far : this.bonfireSpots;
    return pool[this.rng.int(pool.length)] ?? this.board.center;
  }

  /**
   * The next hearth on a Bonfire shrine's route. Clockwise: round the island in turn. Road: one
   * hearth along the arms, toward the end of the guild with the lowest score (a tie picks at random).
   */
  private nextHearth(route: "clockwise" | "road", from: Pt | null): Pt {
    const c = this.board.center;
    const spots = this.bonfireSpots;
    const ang = (p: Pt) => Math.atan2(p.y - c.y, p.x - c.x);
    const dist = (p: Pt) => Math.hypot(p.x - c.x, p.y - c.y);
    if (route === "clockwise") {
      const ring = [...spots].sort((a, b) => ang(a) - ang(b));
      if (!from) return ring[this.rng.int(ring.length)]!;
      const i = ring.findIndex((p) => samePt(p, from));
      return ring[(i + 1) % ring.length]!;
    }
    // Road: arms run out from the middle hearth, one per guild's end.
    const mid = spots.reduce((b, p) => (dist(p) < dist(b) ? p : b));
    if (!from) return mid;
    const armOf = (p: Pt) => Math.round(ang(p) / (Math.PI / 2));
    const homeArm = (g: number) => {
      const st = this.shrine.starts[g] ?? [];
      const sx = st.reduce((s, p) => s + p.x, 0) / (st.length || 1), sy = st.reduce((s, p) => s + p.y, 0) / (st.length || 1);
      // The arm whose direction is nearest the guild's starts.
      let best: Pt | null = null;
      for (const p of spots) {
        if (samePt(p, mid)) continue;
        const d = Math.abs(Math.atan2(Math.sin(ang(p) - Math.atan2(sy - c.y, sx - c.x)), Math.cos(ang(p) - Math.atan2(sy - c.y, sx - c.x))));
        if (!best || d < Math.abs(Math.atan2(Math.sin(ang(best) - Math.atan2(sy - c.y, sx - c.x)), Math.cos(ang(best) - Math.atan2(sy - c.y, sx - c.x))))) best = p;
      }
      return best ? armOf(best) : 0;
    };
    const low = Math.min(...this.scores);
    const lows = this.scores.flatMap((s, g) => (s === low ? [g] : []));
    const target = homeArm(lows[this.rng.int(lows.length)]!);
    const onArm = (a: number) => spots.filter((p) => !samePt(p, mid) && armOf(p) === a).sort((p, q) => dist(p) - dist(q));
    if (samePt(from, mid)) return onArm(target)[0] ?? mid;
    const arm = onArm(armOf(from));
    const i = arm.findIndex((p) => samePt(p, from));
    const inward = i > 0 ? arm[i - 1]! : mid;
    if (armOf(from) !== target) return inward;
    return arm[i + 1] ?? inward;
  }

  private bonfireTick() {
    // Time to go: glide to the next spot (announced for the last few ticks), then burn there.
    if (this.tick >= this.bonfireMoves) {
      // The fire leaves, and the wisps left in its ring go with it: each turns up somewhere new. One on a staff stays.
      if (this.tick > 0) {
        const taken = new Set(this.wisps.map((o) => key(o.pos)));
        for (const w of this.wisps) {
          if (!this.inBonfire(w.pos) || w.touched || w.grip === Grip.Held) continue;
          this.placeWisp(w, taken);
          w.prev = w.pos;
          w.stirred = false;
          w.idle = 0;
        }
      }
      this.bonfireFrom = this.bonfireAt;
      this.bonfireAt = this.bonfireNext ?? this.pickBonfire(this.bonfireAt);
      this.bonfireNext = this.pickBonfire(this.bonfireAt);
      this.bonfireArrives = this.tick + (this.shrine.bonfireTravel || BONFIRE.travel);
      this.bonfireMoves = this.bonfireArrives + (this.shrine.bonfireHold || BONFIRE.hold);
    }
    this.bonfireScored = null;
    this.bonfirePoints = 0;
    if (this.bonfireMoving() || this.bonfirePulseIn() !== 0) return;
    // The pulse: the guild with the most wisps in the ring scores them (a golden one counts 3); a tie scores nobody.
    const held = this.bonfireHeld();
    const top = Math.max(...held);
    if (top === 0 || held.filter((h) => h === top).length > 1) return;
    const g = held.indexOf(top) as Guild;
    this.scores[g]! += top;
    this.bonfireScored = g;
    this.bonfirePoints = top;
  }

  /** Ticks to the next scoring pulse: every BONFIRE.every ticks after it starts burning in a spot. */
  private bonfirePulseIn() {
    const since = this.tick - this.bonfireArrives;
    return since <= 0 ? BONFIRE.every : (BONFIRE.every - (since % BONFIRE.every)) % BONFIRE.every;
  }

  /** Last light: each guild's flame, in ticks; 0 is out. */
  flames: number[] = [];

  private burnFlames() {
    for (let g = 0; g < this.teams; g++) if (this.flames[g]! > 0) this.flames[g]!--;
  }

  /** Who won: the last guild alight in Last light, otherwise the highest score; null for a tie. */
  winner(): Guild | null {
    if (this.opts.lastLight) {
      const lit = this.flames.flatMap((f, g) => (f > 0 ? [g] : []));
      if (lit.length === 1) return lit[0] as Guild;
      if (lit.length > 1) {
        const top = Math.max(...lit.map((g) => this.flames[g]!));
        const best = lit.filter((g) => this.flames[g] === top);
        return best.length === 1 ? (best[0] as Guild) : null;
      }
      return null;
    }
    const top = Math.max(...this.scores);
    const best = this.scores.flatMap((s, g) => (s === top ? [g] : []));
    return best.length === 1 ? (best[0] as Guild) : null;
  }

  /**
   * Dark Harvest: each dark quarter has its own golden wisp, set down somewhere in it at random. The first comes
   * `goldFirst` ticks in (give or take `goldSpread`); once it is banked or eaten, that quarter's next waits `goldGap`.
   */
  private harvestGold() {
    const plan = this.shrine.gimmicks.harvest, c = this.board.center;
    if (!plan) return;
    for (let q = 0; q < 4; q++) {
      this.goldNext[q] ??= HARVEST.goldFirst + this.rng.int(HARVEST.goldSpread + 1);
      const id = this.goldOf[q];
      if (id !== null && id !== undefined) {
        if (this.wisps[id]?.golden) continue;
        this.goldOf[q] = null;
        this.goldNext[q] = this.tick + HARVEST.goldGap;
      }
      if (this.tick < this.goldNext[q]!) continue;
      const taken = new Set(this.wisps.map((w) => key(w.pos)));
      const spots = this.shrine.spawnField.filter((s) => harvestQuarter(plan, s.x - c.x, s.y - c.y) === q && !taken.has(key(s)));
      const pool = this.wisps.filter((w) => !w.golden && w.holder === null && !w.touched && !this.borne(w) && w.frozen <= this.tick && w.lead === null);
      if (!spots.length || !pool.length) continue;
      const w = pool[this.rng.int(pool.length)]!;
      this.letGo(w);
      w.pos = w.prev = spots[this.rng.int(spots.length)]!;
      w.target = null;
      w.golden = true;
      w.stirred = false;
      w.idle = 0;
      this.goldOf[q] = w.id;
    }
  }

  private tierBag: number[] = [];
  /** A tier of the lighthouse island, each as likely as the next: drawn from a shuffled bag of the three, so no run of draws leaves one out. */
  private pointTier(): number {
    if (!this.tierBag.length) {
      this.tierBag = SHADES.tiers.map((_, t) => t);
      for (let i = this.tierBag.length - 1; i > 0; i--) {
        const j = this.rng.int(i + 1);
        [this.tierBag[i], this.tierBag[j]] = [this.tierBag[j]!, this.tierBag[i]!];
      }
    }
    return this.tierBag.pop()!;
  }
  private pointGoldOf: (number | null)[] = [];
  private pointGoldNext: number[] = [];
  /**
   * Lighthouse Point: the lighthouse island keeps POINT_GOLD.count golden wisps, each set down on a tier drawn at
   * random, and POINT_GOLD.top more that are always on its top tier. Each is one of a guild's own loose wisps turned golden (the guild with the fewest of its own out as gold
   * gives the next), and goes back to its guild's islands once it is banked.
   */
  private pointGold() {
    const isles = this.shrine.gimmicks.harvest?.isles, fields = this.pointFields;
    if (!isles || !fields) return;
    const n = isles.dark.length;
    for (let k = 0; k < POINT_GOLD.count + POINT_GOLD.top; k++) {
      this.pointGoldNext[k] ??= POINT_GOLD.first;
      const id = this.pointGoldOf[k];
      if (id !== null && id !== undefined) {
        if (this.wisps[id]?.golden) continue;
        this.pointGoldOf[k] = null;
        this.pointGoldNext[k] = this.tick + POINT_GOLD.gap;
      }
      if (this.tick < this.pointGoldNext[k]!) continue;
      const taken = new Set(this.wisps.map((w) => key(w.pos)));
      // (Never within a brazier's reach: one set down there was banked on the spot, 5 points to its guild for nothing.)
      const clear = (s: Pt) => this.braziers.every((z) => Math.hypot(z.pos.x - s.x, z.pos.y - s.y) > HARVEST.bank + 2);
      const spots = fields[n + (k < POINT_GOLD.count ? this.pointTier() : SHADES.tiers.length - 1)]!.filter((s) => !taken.has(key(s)) && clear(s));
      const out = new Array<number>(this.teams).fill(0);
      for (const w of this.wisps) if (w.golden) out[w.home ?? w.guild]!++;
      const least = Math.min(...out);
      const pool = this.wisps.filter((w) => !w.golden && out[w.guild] === least && w.holder === null && !w.touched && !this.borne(w) && w.frozen <= this.tick && w.lead === null);
      if (!spots.length || !pool.length) continue;
      const w = pool[this.rng.int(pool.length)]!;
      this.letGo(w);
      w.pos = w.prev = spots[this.rng.int(spots.length)]!;
      w.target = null;
      w.golden = true;
      w.stirred = false;
      w.idle = 0;
      this.pointGoldOf[k] = w.id;
    }
  }

  private goldTick() {
    if (this.tick % GOLDEN.every !== 0 || this.wisps.some((w) => w.golden)) return;
    const pool = this.wisps.filter((w) => !this.board.inBankZone(w.pos) && w.frozen <= this.tick && (!this.opts.lastLight || this.flames[w.guild] !== 0));
    if (pool.length) pool[this.rng.int(pool.length)]!.golden = true;
  }

  private fairSpots(): Pt[] {
    const field = this.shrine.spawnField.length ? this.shrine.spawnField : this.shrine.wispSpawns.flat();
    const dists: Int32Array[] = [];
    for (let g = 0; g < this.teams; g++) {
      const start = this.shrine.starts[g]?.[0];
      if (start) dists.push(this.walkDistances(start));
    }
    const W = this.board.width;
    const spread = field.map((q) => {
      if (this.board.inBankZone(q)) return Infinity;
      const d = dists.map((a) => a[q.y * W + q.x]!);
      return d.some((v) => v < 0) ? Infinity : Math.max(...d) - Math.min(...d);
    });
    const best = Math.min(...spread);
    if (!Number.isFinite(best)) return field.slice();
    return field.filter((_, i) => spread[i]! <= best + 2);
  }

  /**
   * Every tile a lamplighter can walk to from the first start, outside the brazier's ring. On a map of islands nobody
   * walks from one to the next, so there it is every island's open ground (it was the first guild's home alone, and
   * power-ups never left the homes: Ladi, 22 Dec).
   */
  private openSpots(): Pt[] {
    const start = this.shrine.starts[0]?.[0];
    if (!start) return this.fairSpots();
    const isles = !!this.shrine.gimmicks.harvest?.isles;
    const d = this.walkDistances(start), W = this.board.width, out: Pt[] = [];
    for (let y = 0; y < this.board.height; y++)
      for (let x = 0; x < W; x++) {
        const q = pt(x, y);
        if ((isles ? this.board.tile(q) !== Tile.Stair : d[y * W + x]! > 0) && !this.board.inBankZone(q) && this.board.passable(q, Mover.Walker)) out.push(q);
      }
    return out.length ? out : this.fairSpots();
  }

  /** Walking steps from one tile to every other (-1 where you can't walk). */
  private walkDistances(from: Pt): Int32Array {
    const W = this.board.width;
    const d = new Int32Array(W * this.board.height).fill(-1);
    d[from.y * W + from.x] = 0;
    const q: Pt[] = [from];
    for (let i = 0; i < q.length; i++) {
      const c = q[i]!;
      for (const dir of DIRS) {
        if (!this.board.canStep(c, dir.x, dir.y, Mover.Walker)) continue;
        const n = pt(c.x + dir.x, c.y + dir.y);
        if (d[n.y * W + n.x] !== -1) continue;
        d[n.y * W + n.x] = d[c.y * W + c.x]! + 1;
        q.push(n);
      }
    }
    return d;
  }

  /** Use the item in one of p's slots. A use that can't happen (a bad spot) keeps the item. */
  private useItem(p: Lamplighter, use: UseItem) {
    const slot = use.slot === 1 && this.slots > 1 ? 1 : 0;
    const item = p.items[slot];
    if (!item) return;
    // Two slots: a short gap after each use, so both can't go off on the same beat. Ending an
    // Inertia you gave (a second click) isn't a use and needs no gap.
    if (this.slots > 1 && this.tick < p.nextUse && item.gaveTo === undefined) return;
    const at = use.at && Number.isInteger(use.at.x) && Number.isInteger(use.at.y) ? pt(use.at.x, use.at.y) : null;
    let used = false;
    switch (item.kind) {
      case "double":
        p.doubleUntil = this.tick + POWER.double;
        used = true;
        break;
      case "reach":
        p.reachUntil = this.tick + POWER.reach;
        used = true;
        break;
      case "speed":
        p.speedUntil = this.tick + POWER.speed;
        used = true;
        break;
      case "mud":
        for (const q of this.players) if (q.guild !== p.guild) q.mudUntil = this.tick + POWER.mud;
        used = true;
        break;
      case "chain":
        p.chainUntil = this.tick + POWER.chain;
        used = true;
        break;
      case "tide": {
        // A wave: from the clicked spot, rolling away from you.
        if (!at || !spotOk("tide", this.board, p.pos, at)) break;
        const wave: Wave = { id: this.waveIds++, guild: p.guild, at, dir: pt(sign(at.x - p.pos.x), sign(at.y - p.pos.y)), left: POWER.wave, carry: [] };
        this.waveGather(wave);
        this.waves.push(wave);
        used = true;
        break;
      }
      case "fetch": {
        // In Bonfire and Dark Harvest you choose where they bring your orbs.
        const choose = this.opts.bonfire || this.opts.harvest;
        if (choose && (!at || !spotOk("fetch", this.board, p.pos, at))) break;
        // Two lantern bugs, each after a different one of your orbs (see bugPick).
        for (let k = 0; k < POWER.fetchBugs; k++) {
          const w = this.bugPick(p.guild, p.pos, (choose && at) || this.board.center);
          if (!w) break;
          this.bugs.push({ id: this.bugIds++, guild: p.guild, pos: p.pos, prev: p.pos, wisp: w.id, carrying: false, seen: w.pos, until: this.tick + POWER.fetchLife, ...(choose && at ? { to: at } : {}) });
          used = true;
        }
        break;
      }
      case "solar":
        p.solarUntil = this.tick + POWER.solar;
        p.solarLeft = POWER.solarOrbs;
        used = true;
        break;
      case "eye":
        // Dark Harvest: no offspring stands on the cross, whoever sent it.
        if (!at || !spotOk("eye", this.board, p.pos, at) || this.onBand(at)) break;
        this.eyes.push({ id: this.eyeIds++, guild: p.guild, pos: at, prev: at, wakeAt: this.tick + POWER.eyeWake, until: this.tick + POWER.eyeWake + POWER.eyeLife, warn: null, warnUntil: 0, nextJump: 0, face: Math.PI / 2 });
        used = true;
        break;
      case "dark":
        // A second Darkness never adds time (Ladi, 2 Jan). While it is dark it starts the timer again from full, with no
        // countdown. While one is still counting down, that one goes on as it was.
        if (this.isDark()) this.darkUntil = this.tick + POWER.dark;
        else if (this.darkUntil <= this.tick) {
          this.darkAt = this.tick + POWER.darkCountdown;
          this.darkUntil = this.darkAt + POWER.dark;
        }
        used = true;
        break;
      case "flare":
        if (!at || !spotOk("flare", this.board, p.pos, at)) break;
        this.flares.push({ x: at.x, y: at.y, guild: p.guild, lit: this.tick + POWER.flareGlow, until: this.tick + POWER.flareGlow + POWER.flare });
        used = true;
        break;
      case "inertia": {
        // A second click ends it early; the item stays in the inventory until then.
        if (item.gaveTo !== undefined) {
          const q = this.players.find((o) => o.id === item.gaveTo);
          if (q) this.endInertia(q);
          used = true;
          break;
        }
        const q = this.players.find((o) => o.id === use.player);
        if (!q || cheb(p.pos, q.pos) > POWER.inertiaReach) break;
        q.inertiaUntil = this.tick + (q === p ? POWER.inertiaSelf : POWER.inertiaOther);
        item.gaveTo = q.id;
        item.until = q.inertiaUntil;
        p.nextUse = this.tick + POWER.useGap;
        return;
      }
      case "jump":
        if (at && spotOk("jump", this.board, p.pos, at)) {
          p.ported = this.tick;
          p.portFrom = p.pos;
          p.pos = at;
          p.prev = at;
          p.path = [];
          p.pathGoal = null;
          p.facing = pt(0, 0);
          if (p.action.kind === "walk") p.action = { kind: "idle" };
          used = true;
        }
        break;
      case "wall": {
        if (!at || !spotOk("wall", this.board, p.pos, at)) break;
        const i = at.y * this.board.width + at.x;
        const under = this.board.tiles[i]!;
        const taken = this.wisps.some((w) => samePt(w.pos, at)) || this.players.some((q) => samePt(q.pos, at)) || this.tokens.some((t) => samePt(t, at));
        if (taken) break;
        this.board.tiles[i] = Tile.Wall;
        this.board.version++;
        this.walls.push({ x: at.x, y: at.y, until: this.tick + POWER.wall, under });
        used = true;
        break;
      }
      case "freeze": {
        if (!at || !spotOk("freeze", this.board, p.pos, at)) break;
        for (const w of this.wisps) {
          if (w.guild === p.guild || this.board.inBankZone(w.pos) || w.solar > this.tick) continue;
          if (Math.hypot(w.pos.x - at.x, w.pos.y - at.y) > POWER.freezeRadius) continue;
          w.frozen = this.tick + POWER.freeze;
          w.coastBy = null;
          w.drift = false;
          this.unlink(w);
          w.target = null;
          w.skate = null;
          w.glide = 0;
          w.relay = 0;
          w.touched = false;
          w.holder = null;
          w.grip = Grip.Free;
          this.letGo(w);
        }
        this.refreezeIce(at, POWER.freezeRadius);
        this.pulses.push({ x: at.x, y: at.y, r: POWER.freezeRadius, guild: p.guild });
        used = true;
        break;
      }
    }
    if (!used) return;
    if (item.gaveTo === undefined) p.nextUse = this.tick + POWER.useGap;
    if (p.items[slot] === item) p.items[slot] = null;
  }

  /**
   * A touch under power-ups: it breaks a static chain, stops a drift, and Inertia makes it go all the way.
   * False if the touch cost the orb: knocked off its lantern bug out of reach, it has come back somewhere else.
   */
  private powerTouch(p: Lamplighter, w: Wisp, off: Pt): boolean {
    // Any staff on the orb a lantern bug carries breaks the bug (it drops the orb).
    const bug = this.bugs.find((b) => b.carrying && b.wisp === w.id);
    if (bug) {
      this.bugs = this.bugs.filter((b) => b.wisp !== w.id);
      if (this.dropped(bug)) return false;
    }
    this.unlink(w);
    w.drift = false;
    w.coastBy = null;
    if (p.inertiaUntil <= this.tick || w.solar > this.tick || (off.x === 0 && off.y === 0)) return true;
    const sx = sign(off.x), sy = sign(off.y);
    if (p.mode === "pull") {
      // All the way in: to the tile in front of the puller on the wisp's side.
      w.target = pt(p.pos.x + sign(w.pos.x - p.pos.x), p.pos.y + sign(w.pos.y - p.pos.y));
      if (samePt(w.target, w.pos)) w.target = null;
    } else {
      // On and on, the way it was pushed, until it sticks.
      const far = 4 * Math.max(this.board.width, this.board.height);
      w.target = pt(w.pos.x + off.x * far, w.pos.y + off.y * far);
      if (!sx && !sy) w.target = null;
    }
    if (w.target) w.coastBy = p.id;
    return true;
  }

  private endInertia(q: Lamplighter) {
    q.inertiaUntil = 0;
    // Its orbs stop the moment it ends.
    for (const w of this.wisps)
      if (w.coastBy === q.id) {
        w.coastBy = null;
        w.target = null;
      }
    for (const o of this.players) o.items = o.items.map((it) => (it?.gaveTo === q.id ? null : it));
  }

  /** Solar: a click on one of your orbs while charging charges it. */
  private solarCharge(p: Lamplighter, w: Wisp | undefined) {
    if (!w || p.solarUntil <= this.tick || p.solarLeft <= 0 || (w.guild !== p.guild && (!w.golden || w.goldHeld)) || w.solar > this.tick) return;
    this.claimGold(p, w);
    w.solar = this.tick + POWER.solarCharge;
    w.frozen = 0;
    p.solarLeft--;
  }

  /** A solar charged orb heading into an Earth Wall shatters it. */
  private shatterAhead(w: Wisp) {
    const d = w.target ? pt(sign(w.target.x - w.pos.x), sign(w.target.y - w.pos.y)) : w.skate;
    if (!d || (!d.x && !d.y)) return;
    for (const q of [pt(w.pos.x + d.x, w.pos.y + d.y), pt(w.pos.x + d.x, w.pos.y), pt(w.pos.x, w.pos.y + d.y)]) {
      const i = this.walls.findIndex((x) => x.x === q.x && x.y === q.y);
      if (i < 0) continue;
      const [wall] = this.walls.splice(i, 1);
      this.board.tiles[wall!.y * this.board.width + wall!.x] = wall!.under;
      this.board.version++;
    }
  }

  /** Run f with the Earth Walls lifted (for what a solar orb can be seen through). */
  private withoutWalls<T>(f: () => T): T {
    const W = this.board.width;
    for (const w of this.walls) this.board.tiles[w.y * W + w.x] = w.under;
    try {
      return f();
    } finally {
      for (const w of this.walls) this.board.tiles[w.y * W + w.x] = Tile.Wall;
    }
  }

  /** The tiles of a wave's front: its middle and one either side, across the way it rolls. */
  private waveFront(v: Wave): Pt[] {
    const side = pt(-v.dir.y, v.dir.x), out: Pt[] = [];
    for (let k = -POWER.waveHalf; k <= POWER.waveHalf; k++) {
      const q = pt(v.at.x + side.x * k, v.at.y + side.y * k);
      if (this.board.inside(q)) out.push(q);
    }
    // A diagonal front leaves gaps between its tiles: fill them, so no orb slips through.
    if (v.dir.x && v.dir.y) for (const q of [...out]) {
      const f = pt(q.x + v.dir.x, q.y);
      if (this.board.inside(f) && !out.some((o) => samePt(o, f))) out.push(f);
    }
    return out;
  }

  /** Orbs on a wave's front join it: out of any staff, chain or flight. */
  private waveGather(v: Wave) {
    const front = this.waveFront(v);
    const busy = new Set(this.waves.flatMap((o) => o.carry));
    for (const w of this.wisps) {
      if (busy.has(w.id) || !front.some((q) => samePt(q, w.pos))) continue;
      if (w.frozen > this.tick || this.board.inBankZone(w.pos)) continue;
      if (this.borne(w)) continue;
      // A rival's solar charged orb: nothing stops it, a wave included.
      if (w.solar > this.tick && w.guild !== v.guild) continue;
      this.unlink(w);
      this.letGo(w);
      w.target = null;
      w.drift = false;
      w.coastBy = null;
      w.skate = null;
      w.glide = 0;
      w.relay = 0;
      v.carry.push(w.id);
    }
  }

  /** Each wave rolls a tile, taking its orbs with it until something stops them, and picks up what it meets. */
  private stepWaves() {
    const keep: Wave[] = [];
    for (const v of this.waves) {
      if (v.left <= 0) continue;
      v.carry = v.carry.filter((id) => {
        const w = this.wisps[id];
        if (!w || w.frozen > this.tick || this.board.inBankZone(w.pos)) return false;
        const mv = wispMove(this.board, w.pos, v.dir.x, v.dir.y, 1, 1);
        if (!mv || mv.bounce) return false;
        const from = w.pos;
        w.pos = pt(w.pos.x + mv.step[0], w.pos.y + mv.step[1]);
        this.afterStep(w, from);
        if (this.opts.bonfire) (w.stirred = true), (w.idle = 0);
        // Turned off its way (a teleport stone, a moon pond): the wave has lost it.
        return samePt(w.pos, pt(from.x + v.dir.x, from.y + v.dir.y)) && !w.skate;
      });
      v.at = pt(v.at.x + v.dir.x, v.at.y + v.dir.y);
      v.left--;
      if (!this.board.inside(v.at)) continue;
      this.waveGather(v);
      if (v.left > 0) keep.push(v);
    }
    this.waves = keep;
  }

  private chainOn(g: Guild) {
    return this.players.some((p) => p.guild === g && p.chainUntil > this.tick);
  }

  /** Take w out of its chain, and everything behind it with it. Touching a chain's head changes nothing. */
  private unlink(w: Wisp) {
    if (w.lead === null) return;
    w.lead = null;
    for (let cur = w; ; ) {
      const f = this.wisps.find((o) => o.lead === cur.id);
      if (!f) break;
      f.lead = null;
      cur = f;
    }
  }

  /** The wisps in w's chain, w included. */
  private chainOf(w: Wisp): Wisp[] {
    let head = w;
    for (let i = 0; head.lead !== null && i < this.wisps.length; i++) head = this.wisps[head.lead]!;
    const out = [head];
    for (let cur: Wisp | undefined = head; cur; ) {
      cur = this.wisps.find((o) => o.lead === cur!.id);
      if (cur && !out.includes(cur)) out.push(cur);
      else break;
    }
    return out;
  }

  /** A chain-mate scored: the rest of the chain drifts to the brazier. */
  private chainScored(w: Wisp) {
    const mates = this.chainOf(w).filter((o) => o !== w);
    for (const o of this.wisps) if (o.lead === w.id) o.lead = null;
    w.lead = null;
    for (const o of mates) {
      o.lead = null;
      o.drift = true;
      o.target = null;
      o.skate = null;
    }
  }

  /**
   * Static chain, after wisps move: followers step into the tile the wisp ahead just left, then
   * any of a guild's wisps that passed through another of its wisps picks it up at its tail.
   */
  private chainPass() {
    const heads = this.wisps.filter((w) => w.lead === null && this.wisps.some((o) => o.lead === w.id));
    for (const h of heads) {
      let ahead = h;
      for (let f = this.wisps.find((o) => o.lead === ahead.id); f; f = this.wisps.find((o) => o.lead === ahead.id)) {
        if (!samePt(ahead.pos, ahead.prev) && !samePt(f.pos, ahead.prev) && !this.board.inBankZone(f.pos)) {
          const from = f.pos;
          f.prev = f.pos;
          f.pos = ahead.prev;
          f.target = null;
          f.skate = null;
          this.afterStep(f, from);
        }
        ahead = f;
      }
    }
    for (const a of this.wisps) {
      if (samePt(a.pos, a.prev) || !this.chainOn(a.guild) || this.board.inBankZone(a.pos) || a.drift) continue;
      for (const b of this.wisps) {
        if (b === a || b.guild !== a.guild || !samePt(b.pos, a.pos) || b.frozen > this.tick || b.drift) continue;
        const chain = this.chainOf(a);
        if (chain.includes(b)) continue;
        // b (and anything behind it) joins the end of a's chain.
        this.unlinkFrom(b);
        b.lead = chain[chain.length - 1]!.id;
        b.target = null;
        b.skate = null;
        this.letGo(b);
      }
    }
  }

  /** Cut b loose from whatever it follows, keeping what follows it. */
  private unlinkFrom(b: Wisp) {
    b.lead = null;
  }

  /** A tile nearer the brazier for a drifting wisp, or null if it can't get any nearer. */
  private drainStep(w: Wisp): Pt | null {
    if (!this.drain || this.drain.version !== this.board.version) this.drain = { version: this.board.version, d: this.board.bankFlow() };
    const f = this.drain.d, W = this.board.width;
    const d = f[w.pos.y * W + w.pos.x]!;
    if (d <= 0) return null;
    for (const dir of DIRS) {
      const n = pt(w.pos.x + dir.x, w.pos.y + dir.y);
      if (this.board.inside(n) && f[n.y * W + n.x] === d - 1 && this.board.canStep(w.pos, dir.x, dir.y, Mover.Wisp)) return n;
    }
    return null;
  }

  /** Flares: a rival orb that moves into a burning flare dissipates and appears somewhere else. */
  private burnInFlares() {
    for (const f of this.flares) {
      if (f.lit > this.tick) continue;
      for (const w of this.wisps) {
        if (w.guild === f.guild || samePt(w.pos, w.prev) || w.solar > this.tick || this.board.inBankZone(w.pos)) continue;
        if (Math.hypot(w.pos.x - f.x, w.pos.y - f.y) > POWER.flareRadius) continue;
        this.unlink(w);
        for (const o of this.wisps) if (o.lead === w.id) o.lead = null;
        this.letGo(w);
        w.drift = false;
        w.coastBy = null;
        w.frozen = 0;
        w.skate = null;
        w.glide = 0;
        w.relay = 0;
        this.placeWisp(w, new Set(this.wisps.filter((o) => o !== w).map((o) => key(o.pos))));
        w.prev = w.pos;
      }
    }
  }

  isDark() {
    return this.darkUntil > this.tick && this.tick >= this.darkAt;
  }

  /**
   * Where the round's fire stands, for the light it gives in the dark: the brazier in the middle, or in Bonfire the
   * fire itself, wherever it has got to (it glides from one hearth to the next, and its light goes with it).
   */
  fireSpot(): { x: number; y: number } {
    if (!this.opts.bonfire) return this.board.center;
    const to = this.bonfireAt, from = this.bonfireFrom;
    if (!this.bonfireMoving() || !from) return to;
    const of = this.shrine.bonfireTravel || BONFIRE.travel, k = Math.max(0, Math.min(1, (of - (this.bonfireArrives - this.tick)) / of));
    return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
  }

  /** Is this spot lit: near the fire, any orb, a solar charged orb, or a lamplighter with Solar on? */
  lit(at: Pt) {
    const c = this.fireSpot();
    if (Math.hypot(at.x - c.x, at.y - c.y) <= POWER.lightBrazier) return true;
    if (this.players.some((p) => p.solarUntil > this.tick && Math.hypot(at.x - p.pos.x, at.y - p.pos.y) <= POWER.lightWorn)) return true;
    return this.wisps.some((w) => Math.hypot(at.x - w.pos.x, at.y - w.pos.y) <= (w.solar > this.tick ? POWER.lightSolar : POWER.lightOrb));
  }

  // ---------------------------------------------------------------- nightfall

  /** Is it night (a nightfall shrine only)? */
  isNight() {
    const nf = this.shrine.gimmicks.nightfall;
    return !!nf && nightAt(this.tick, nf).night;
  }

  /** At night, is this spot lit for this guild: by a hearth, a wisp, or one of the guild's own lamp posts? */
  nightLit(at: Pt, guild: number) {
    // A caravan's lantern, for anyone.
    const light = this.shrine.gimmicks.caravan?.light ?? 0;
    if (this.caravans.some((cv) => Math.hypot(at.x - this.road[cv.i]!.x, at.y - this.road[cv.i]!.y) <= light)) return true;
    if (this.shrine.hearths.some((h) => Math.hypot(at.x - h.x, at.y - h.y) <= NIGHT.hearth)) return true;
    const r = this.shrine.gimmicks.lampPosts?.r ?? 0;
    if (this.posts.some((l) => l.owner === guild && Math.hypot(at.x - l.pos.x, at.y - l.pos.y) <= r)) return true;
    return this.wisps.some((w) => Math.hypot(at.x - w.pos.x, at.y - w.pos.y) <= (w.solar > this.tick ? POWER.lightSolar : NIGHT.wisp));
  }

  /**
   * A caravan: by day it drives its half of the outer road, standing a while at each stop. Riders go with it
   * and can do nothing else until it next stands. It ends the day at its far stop and stays there through the
   * night, lantern lit. At dawn it goes back the other way, so each gate has one leaving and one arriving every day.
   */
  private caravanTick(cv: Game["caravans"][number]) {
    const cfg = this.shrine.gimmicks.caravan!, n = this.road.length;
    const at = this.road[cv.i]!;
    // A rider who was knocked off it, or sent home, is no longer aboard.
    for (const id of [...cv.riders]) if (!this.players.some((p) => p.id === id && samePt(p.pos, at))) cv.riders.delete(id);
    if (cv.wait > 0 || cv.doneDay >= 0) {
      for (const id of [...cv.boarding]) {
        const p = this.players.find((q) => q.id === id);
        if (!p) cv.boarding.delete(id);
        else if (p.heldUntil <= this.tick && cheb(p.pos, at) <= 1) {
          cv.boarding.delete(id);
          cv.riders.add(id);
          p.pos = at;
          p.action = { kind: "idle" };
          p.path = [];
          p.pathGoal = null;
        }
      }
    } else cv.boarding.clear();
    cv.prev = at;
    const nf = this.shrine.gimmicks.nightfall;
    const night = !!nf && nightAt(this.tick, nf).night;
    const day = nf ? Math.floor(this.tick / (nf.day + nf.night)) : 0;
    const half = this.roadStops.length / 2;
    if (cv.doneDay >= 0) {
      if (night || day === cv.doneDay) return;
      // Dawn: it stands a while for anyone boarding, then goes back over the stops it came by.
      cv.doneDay = -1;
      cv.dir = cv.dir === 1 ? -1 : 1;
      cv.left = half - cv.left;
      cv.wait = cfg.wait;
      return;
    }
    if (cv.wait > 0) {
      cv.wait--;
      return;
    }
    for (let k = 0; k < cfg.speed; k++) {
      cv.i = (cv.i + cv.dir + n) % n;
      if (!this.roadStops.includes(cv.i)) continue;
      cv.left--;
      // Its last stop of the day, or night has caught it on the road: here it stays.
      if (cv.left <= 0 || night) cv.doneDay = day;
      else {
        // It waits for anyone standing at the stop to board; with nobody there it only pauses, long enough to step off.
        const stop = this.road[cv.i]!;
        cv.wait = this.players.some((p) => !cv.riders.has(p.id) && cheb(p.pos, stop) <= 3) ? cfg.wait : cfg.pause;
      }
      break;
    }
    const to = this.road[cv.i]!;
    for (const p of this.players)
      if (cv.riders.has(p.id)) {
        p.pos = to;
        p.moved = true;
      }
  }

  /** Ticks until a caravan that is done for the day sets off again: the next dawn, and its wait at the stop. */
  private caravanRest() {
    const nf = this.shrine.gimmicks.nightfall, cfg = this.shrine.gimmicks.caravan;
    if (!nf || !cfg) return 0;
    const cycle = nf.day + nf.night;
    return cycle - (this.tick % cycle) + cfg.wait;
  }

  /** Where the standers stand at nightfall: out on the lanes, far from every hearth, lamp post and gate, the same for both sides. */
  private standerHomes(): Pt[] {
    const b = this.shrine.board, c = b.center;
    const far = (p: Pt) =>
      this.shrine.hearths.every((h) => Math.hypot(p.x - h.x, p.y - h.y) > NIGHT.hearth + 3) &&
      this.shrine.starts.flat().every((s) => Math.hypot(p.x - s.x, p.y - s.y) > 12) &&
      Math.hypot(p.x - c.x, p.y - c.y) > 6;
    // One side's ground: left of the middle, and the middle column above it.
    const side = this.shrine.spawnField.filter((p) => (p.x < c.x || (p.x === c.x && p.y < c.y)) && b.tile(p) === Tile.Floor && far(p));
    const picked: Pt[] = [];
    const each = Math.floor(NIGHT.standers / 2);
    // Spread them: each next one is the spot farthest from those already picked (the first, the one nearest the middle).
    while (picked.length < each && side.length) {
      let best = side[0]!, bd = -Infinity;
      for (const p of side) {
        const d = picked.length ? Math.min(...picked.map((q) => Math.hypot(p.x - q.x, p.y - q.y))) : -Math.hypot(p.x - c.x, p.y - c.y);
        if (d > bd) [bd, best] = [d, p];
      }
      picked.push(best);
    }
    return [...picked, ...picked.map((p) => pt(2 * c.x - p.x, 2 * c.y - p.y))];
  }

  /** Lamp posts: by day, a guild standing alone beside one for long enough takes it. */
  private postTick() {
    const hold = this.shrine.gimmicks.lampPosts!.hold;
    const night = this.isNight();
    for (const l of this.posts) {
      const by = night ? [] : [...new Set(this.players.filter((p) => cheb(p.pos, l.pos) <= 1).map((p) => p.guild as number))];
      if (by.length !== 1 || by[0] === l.owner) {
        l.taking = -1;
        l.held = 0;
        continue;
      }
      l.held = l.taking === by[0] ? l.held + 1 : 1;
      l.taking = by[0]!;
      if (l.held >= hold) {
        l.owner = l.taking;
        l.taking = -1;
        l.held = 0;
      }
    }
  }

  /** Ember gusts: on the beat, the next hearth blows down its lane, knocking lamplighters and loose wisps down it. */
  private gustTick() {
    const g = this.shrine.gimmicks.gusts!;
    this.gusted = -1;
    const next = gustAt(this.tick, g.every, this.lanes.length);
    if (next.in !== 0) return;
    const lane = this.lanes[next.i]!;
    if (!lane.spine.length) return;
    this.gusted = next.i;
    const W = this.board.width;
    const blown = (pos: Pt): Pt | null => {
      const k = lane.at.get(pos.y * W + pos.x);
      return k === undefined ? null : lane.spine[Math.min(lane.spine.length - 1, k + NIGHT.knock)]!;
    };
    for (const p of this.players) {
      const to = blown(p.pos);
      if (!to || samePt(to, p.pos)) continue;
      p.pos = to;
      p.path = [];
      p.pathGoal = null;
      p.action = { kind: "idle" };
      p.beam = null;
      p.hurtAt = this.tick;
      p.hurtBy = "gust";
    }
    const taken = new Set(this.wisps.map((w) => key(w.pos)));
    for (const w of this.wisps) {
      const to = blown(w.pos);
      if (!to || taken.has(key(to))) continue;
      taken.add(key(to));
      w.pos = to;
      w.target = null;
      this.letGo(w);
    }
  }

  /** Night: the standers come out at dusk, step toward whoever is unlit, take hold of anyone they reach, and go at dawn. */
  private nightTick() {
    const nf = this.shrine.gimmicks.nightfall!;
    const now = nightAt(this.tick, nf);
    if (!now.night) {
      // Dawn: the doubles are gone for good, the rest wait for dusk.
      if (this.standers.some((s) => s.extra)) this.standers = this.standers.filter((s) => !s.extra);
      for (const s of this.standers) s.out = true;
      return;
    }
    const first = now.left === nf.night;
    const c0 = this.board.center;
    const quarter = (p: Pt) => (p.x < c0.x ? 0 : 1) + (p.y < c0.y ? 0 : 2);
    if (first) {
      this.standers = this.standers.filter((s) => !s.extra);
      for (const s of this.standers) {
        s.out = false;
        s.split = false;
        s.pos = s.prev = s.home;
      }
      // The night prize: a golden wisp by the well in the middle. It is part of the map, so it comes whether
      // or not the lobby's golden wisp setting (the random ones) is on.
      if (!this.wisps.some((w) => w.golden)) this.nightPrize();
    }
    for (const s of [...this.standers]) {
      if (s.out) continue;
      s.prev = s.pos;
      // A wisp on a staff that passes through it snuffs it for the night.
      if (this.wisps.some((w) => (w.holder !== null || w.touched) && cheb(w.pos, s.pos) <= 1)) {
        s.out = true;
        continue;
      }
      const prey = this.players
        .filter((p) => p.heldUntil + NIGHT.spare <= this.tick && cheb(p.pos, s.pos) <= NIGHT.sight && !this.nightLit(p.pos, p.guild))
        .sort((a, b) => cheb(a.pos, s.pos) - cheb(b.pos, s.pos) || a.id - b.id)[0];
      if (!prey) continue;
      // It has seen someone: it doubles, once, unless its quarter of the map has had its fill tonight.
      if (!s.split) {
        s.split = true;
        const q = quarter(s.pos);
        if (this.standers.filter((o) => quarter(o.home) === q).length < NIGHT.cap) {
          const taken = new Set(this.standers.filter((o) => !o.out).map((o) => key(o.pos)));
          const spot = DIRS.map((d) => pt(s.pos.x + d.x, s.pos.y + d.y)).find(
            (p) => this.board.passable(p, Mover.Walker) && !taken.has(key(p)) && !this.players.some((pl) => samePt(pl.pos, p) || this.nightLit(p, pl.guild)),
          );
          if (spot) this.standers.push({ id: this.standerIds++, home: spot, pos: spot, prev: s.pos, out: false, extra: true });
        }
      }
      if (this.tick % NIGHT.beat === 0) {
        // No in-between: it is where it was, then it is two steps closer. It stops where the light for its prey begins.
        const path = this.board.walkPath(s.pos, prey.pos, true);
        for (let k = 0; k < NIGHT.stride && k < path.length; k++) {
          if (this.nightLit(path[k]!, prey.guild) || cheb(s.pos, prey.pos) <= 1) break;
          s.pos = path[k]!;
        }
      }
      if (cheb(s.pos, prey.pos) <= 1) {
        // It takes hold: they are stuck, their guild loses a point, and the stander is spent.
        prey.heldUntil = this.tick + NIGHT.grip;
        prey.hurtAt = this.tick;
        prey.hurtBy = "shade";
        this.scores[prey.guild] = Math.max(0, this.scores[prey.guild]! - 1);
        for (const w of this.wisps) if (w.holder === prey.id) w.holder = null;
        s.out = true;
      }
    }
  }

  /** The night prize: one loose wisp turns golden and appears beside the well in the middle. */
  private nightPrize() {
    const c = this.board.center;
    const taken = new Set(this.wisps.map((w) => key(w.pos)));
    const spots: Pt[] = [];
    for (let y = c.y - 3; y <= c.y + 3; y++)
      for (let x = c.x - 3; x <= c.x + 3; x++) {
        const p = pt(x, y);
        if (this.board.tile(p) === Tile.Floor && !taken.has(key(p))) spots.push(p);
      }
    const pool = this.wisps.filter((w) => w.holder === null && !w.touched && !this.borne(w) && !(this.opts.bonfire && this.inBonfire(w.pos)) && w.frozen <= this.tick && w.lead === null);
    if (!spots.length || !pool.length) return;
    const w = pool[this.rng.int(pool.length)]!;
    w.pos = w.prev = spots[this.rng.int(spots.length)]!;
    w.target = null;
    w.golden = true;
    w.stirred = false;
    w.idle = 0;
  }

  /** Darkness: out of the light your warmth drains; when it's gone your guild loses a point. */
  private warmUp() {
    for (const p of this.players) {
      if (!this.isDark() || this.lit(p.pos)) {
        p.warmth = 100;
        continue;
      }
      p.warmth = Math.max(0, p.warmth - (this.iceBlocks?.iced.has(p.id) ? ICE_BLOCK.drain : POWER.warmthDrain));
      if (p.warmth === 0) {
        this.scores[p.guild] = Math.max(0, this.scores[p.guild]! - 1);
        p.warmth = 50;
        p.hurtAt = this.tick;
        p.hurtBy = "shade";
      }
    }
  }

  /**
   * Evil Eye: each offspring wakes, then hunts everyone, the summoner's guild included. A
   * lamplighter within 6 tiles makes it stop and stare: its eye charges for 3 s, then catches
   * whoever is in its cone (the run 4 eye). Otherwise it walks at the nearest orb or
   * lamplighter and eats orbs it reaches, and with nothing within 6 tiles it jumps up to 10
   * tiles toward the nearest target every 3 s.
   */
  private stepEyes() {
    this.eyes = this.eyes.filter((e) => e.until > this.tick);
    const plan = this.shrine.gimmicks.harvest, mid = this.board.center;
    for (const e of this.eyes) {
      e.prev = e.pos;
      if (this.tick < e.wakeAt) continue;
      // Dark Harvest: whoever is off the field (inside the arch, coming down, or struck out) is out of its reach.
      const people = this.players.filter((p) => p.spareUntil <= this.tick && (!p.hv || p.hv.role === "gatherer" || p.hv.role === "mask"));
      // Dark Harvest: like a mask, it keeps to the dark quarter it stands in. It never steps or leaps onto the cross,
      // and it doesn't set off after anything it would have to cross the light to reach.
      const home = plan ? harvestQuarter(plan, e.pos.x - mid.x, e.pos.y - mid.y) : -1;
      const may = (q: Pt) => !plan || maskMay(plan, q.x - mid.x, q.y - mid.y, home, this.tick);
      const leapTo = (aim: Pt) => (plan ? this.maskLanding(e.pos, aim, home) : this.landing(aim));
      // Staring, as run 4's eye: it stands and turns after its target while the eye charges,
      // then its gaze holds a few ticks, sweeping after them, and catches everyone in its cone.
      if (e.warn !== null) {
        const tgt = this.players.find((p) => p.id === e.warn);
        const gazing = this.tick >= e.warnUntil;
        if (tgt) this.turnEye(e, tgt.pos, gazing ? POWER.eyeSweep : POWER.eyeTrack);
        if (!gazing) continue;
        for (const p of people) {
          if (!this.inCone(e, p.pos)) continue;
          this.scores[p.guild] = Math.max(0, this.scores[p.guild]! - POWER.eyeCost);
          p.spareUntil = this.tick + POWER.eyeSpare;
          p.hurtAt = this.tick;
          p.hurtBy = "eye";
        }
        // A roamer never hunts orbs, but any orb caught in its gaze is eaten.
        if (e.roam) for (const w of [...this.wisps]) if (!this.board.inBankZone(w.pos) && this.inCone(e, w.pos)) this.eatWisp(w);
        if (this.tick >= e.warnUntil + POWER.eyeHold || !tgt || tgt.spareUntil > this.tick) e.warn = null;
        continue;
      }
      // With two or more players within 15 tiles and its jump ready, it jumps after the farthest one,
      // so it doesn't stick to one player all the time.
      const around = people.filter((p) => cheb(p.pos, e.pos) <= POWER.eyeRoam);
      if (around.length >= 2 && this.tick >= e.nextJump) {
        const far = around.reduce((a, b) => (cheb(b.pos, e.pos) > cheb(a.pos, e.pos) ? b : a));
        const d = Math.min(POWER.eyeJump, Math.max(0, cheb(far.pos, e.pos) - 1));
        if (d > 0) {
          const len = Math.hypot(far.pos.x - e.pos.x, far.pos.y - e.pos.y) || 1;
          const aim = pt(Math.round(e.pos.x + ((far.pos.x - e.pos.x) / len) * d), Math.round(e.pos.y + ((far.pos.y - e.pos.y) / len) * d));
          e.pos = leapTo(aim) ?? e.pos;
          e.nextJump = this.tick + POWER.eyeJumpEvery;
          e.face = Math.atan2(far.pos.y - e.pos.y, far.pos.x - e.pos.x);
          continue;
        }
      }
      const seen = people.filter((p) => cheb(p.pos, e.pos) <= POWER.eyeSight && this.board.canSee(e.pos, p.pos)).sort((a, b) => cheb(a.pos, e.pos) - cheb(b.pos, e.pos))[0];
      if (seen) {
        // It turns to face them first (quickly), then the eye starts to charge.
        if (!this.turnEye(e, seen.pos, POWER.eyeTurn, POWER.eyeAim)) continue;
        e.warn = seen.id;
        e.warnUntil = this.tick + (e.roam ? MAZE.roamCharge : POWER.eyeWarn);
        continue;
      }
      // Someone near but behind cover: it knows it can't hit them from here. If its jump is ready it
      // leaps to the nearest spot that can see them; otherwise it walks around the cover after them.
      // A roamer gives up on anyone who has got more than its leash from where it was roaming.
      const hidden = people.filter((p) => cheb(p.pos, e.pos) <= POWER.eyeSight && (!e.roam || cheb(p.pos, e.roam.anchor) <= MAZE.leash)).sort((a, b) => cheb(a.pos, e.pos) - cheb(b.pos, e.pos))[0];
      if (hidden) {
        if (e.roam) e.roam.path = [];
        const spot = this.tick >= e.nextJump ? this.vantage(e.pos, hidden.pos, may) : null;
        if (spot) {
          e.pos = spot;
          e.nextJump = this.tick + POWER.eyeJumpEvery;
        } else {
          for (let k = 0; k < POWER.eyeSpeed && cheb(e.pos, hidden.pos) > 1; k++) {
            const path = this.board.walkPath(e.pos, hidden.pos, true);
            if (!path.length || !may(path[0]!)) break;
            e.pos = path[0]!;
            if (this.board.canSee(e.pos, hidden.pos)) break;
          }
        }
        if (!samePt(e.pos, e.prev)) e.face = Math.atan2(hidden.pos.y - e.pos.y, hidden.pos.x - e.pos.x);
        continue;
      }
      if (e.roam) {
        this.roamStep(e);
        continue;
      }
      const prey = this.wisps.filter((w) => !this.board.inBankZone(w.pos));
      const targets = [...prey.map((w) => ({ pos: w.pos, wisp: w as Wisp | undefined })), ...people.map((p) => ({ pos: p.pos, wisp: undefined }))].filter((t) => may(t.pos)).sort((a, b) => cheb(a.pos, e.pos) - cheb(b.pos, e.pos));
      const target = targets[0];
      if (!target) continue;
      if (cheb(target.pos, e.pos) > POWER.eyeSight && this.tick >= e.nextJump) {
        // Nothing within 6 tiles: a jump toward the nearest target.
        const d = Math.min(POWER.eyeJump, Math.max(0, cheb(target.pos, e.pos) - 1));
        const len = Math.hypot(target.pos.x - e.pos.x, target.pos.y - e.pos.y) || 1;
        const aim = pt(Math.round(e.pos.x + ((target.pos.x - e.pos.x) / len) * d), Math.round(e.pos.y + ((target.pos.y - e.pos.y) / len) * d));
        e.pos = leapTo(aim) ?? e.pos;
        e.nextJump = this.tick + POWER.eyeJumpEvery;
      } else {
        for (let k = 0; k < POWER.eyeSpeed && cheb(e.pos, target.pos) > 1; k++) {
          const path = this.board.walkPath(e.pos, target.pos, true);
          if (!path.length || !may(path[0]!)) break;
          e.pos = path[0]!;
        }
      }
      if (!samePt(e.pos, e.prev)) e.face = Math.atan2(e.pos.y - e.prev.y, e.pos.x - e.prev.x);
      // It eats any orb it reaches.
      const w = target.wisp;
      if (!w || cheb(e.pos, w.pos) > 1) continue;
      // A solar charged orb fills it up: it's gone.
      if (this.eatWisp(w)) e.until = this.tick;
    }
    this.eyes = this.eyes.filter((e) => e.until > this.tick);
  }

  /**
   * Fetcher lantern bugs fly a tile a tick (diagonals too) straight at their orb, over water, walls and
   * anything else in the way, pick it up, then carry it straight to the brazier, where it scores as
   * they vanish (in Bonfire and Dark Harvest, to the tile their player chose). They're fragile: a
   * staff on their orb (see powerTouch), an awake offspring next to them, or the dark (unless
   * they already carry their orb) breaks them, and they drop what they carry.
   */
  private stepBugs() {
    const c = this.board.center;
    const awake = this.eyes.filter((e) => this.tick >= e.wakeAt);
    const keep: Bug[] = [];
    for (const b of this.bugs) {
      b.prev = b.pos;
      if (this.tick >= b.until) continue;
      let w = this.wisps[b.wisp];
      if (!w) continue;
      if (b.carrying) {
        // Something else moved the orb it carries (a flare, a respawn): it's lost it.
        if (!samePt(w.pos, b.pos)) continue;
        // Frozen in its grip: the bug breaks.
        if (w.frozen > this.tick) continue;
      } else if (w.frozen > this.tick || cheb(w.pos, b.seen) > 3 || (!this.opts.bonfire && !this.opts.harvest && this.board.inBankZone(w.pos))) {
        // Its orb was frozen, eaten, scored or burnt away: it picks another at random.
        const next = this.bugPick(b.guild, b.pos, b.to ?? c, b.until - this.tick, b.wisp);
        if (!next) continue;
        b.wisp = next.id;
        w = next;
      }
      // The dark breaks a bug out of the light, unless it carries its orb.
      if (!b.carrying && this.isDark() && !this.lit(b.pos)) continue;
      if (awake.some((e) => cheb(e.pos, b.pos) <= 1)) continue;
      // In Bonfire and Dark Harvest the bug carries its orb to the tile its player chose.
      const goal = b.carrying ? b.to ?? (this.opts.bonfire ? this.bonfireAt : c) : w.pos;
      if (!samePt(b.pos, goal)) {
        b.pos = pt(b.pos.x + sign(goal.x - b.pos.x), b.pos.y + sign(goal.y - b.pos.y));
      }
      if (awake.some((e) => cheb(e.pos, b.pos) <= 1)) continue;
      if (!b.carrying && this.isDark() && !this.lit(b.pos)) continue;
      if (!b.carrying && samePt(b.pos, w.pos)) {
        // An orb in someone's staff as it arrives breaks it.
        if (w.touched || w.holder !== null) continue;
        b.carrying = true;
        this.unlink(w);
        this.letGo(w);
        w.target = null;
        w.drift = false;
        w.coastBy = null;
        w.skate = null;
        w.glide = 0;
        w.relay = 0;
      }
      b.seen = w.pos;
      if (b.carrying) {
        w.prev = w.pos;
        w.pos = b.pos;
        if (this.opts.bonfire) {
          // Set down inside the ring, the bug vanishes; the orb then counts like any other someone has moved.
          w.stirred = true;
          w.idle = 0;
          if (samePt(w.pos, b.to ?? this.bonfireAt)) continue;
        } else if (this.opts.harvest) {
          // Set down: a brazier or the cart within reach takes it on the next tick, as it takes any orb.
          if (samePt(w.pos, b.to ?? c)) continue;
        } else if (this.board.inBankZone(w.pos)) {
          // Home: it scores as the bug vanishes.
          this.bankWisp(w);
          this.chainScored(w);
          this.comeBack(w);
          w.prev = w.pos;
          continue;
        }
        // Flying into a static chain of its guild: the bug breaks and the orb joins the chain's tail.
        const link = this.wisps.find((o) => o !== w && o.guild === w!.guild && samePt(o.pos, b.pos) && (o.lead !== null || this.wisps.some((x) => x.lead === o.id)));
        if (link) {
          const chain = this.chainOf(link);
          w.lead = chain[chain.length - 1]!.id;
          continue;
        }
      }
      keep.push(b);
    }
    const lost = this.bugs.filter((b) => b.carrying && !keep.includes(b));
    this.bugs = keep;
    for (const b of lost) this.dropped(b);
  }

  /** Is a lantern bug carrying this orb? */
  private borne(w: Wisp) {
    return this.bugs.some((b) => b.carrying && b.wisp === w.id);
  }

  /**
   * A lantern bug has lost its orb, which stays where it dropped if a lamplighter can reach it there: on foot, or over
   * water or a rift with a pull. Anywhere else (too far out, on a wall or a boulder, past the island's edge) it's gone,
   * and comes back somewhere new as an eaten one does (Ladi, 23 Dec). True if so.
   */
  private dropped(bug: Bug): boolean {
    const w = this.wisps[bug.wisp]!, b = this.board;
    // Banked, eaten or burnt, it has already come back elsewhere (perhaps over a pool); in a static chain, it goes where the chain does.
    if (!samePt(w.pos, bug.pos) || w.lead !== null) return false;
    // (Nobody can stand on a brazier or a torch, but an orb is set down on one.)
    if (b.passable(w.pos, Mover.Walker) || b.tile(w.pos) === Tile.Brazier || b.torches?.has(w.pos.y * b.width + w.pos.x)) return false;
    if ((b.tile(w.pos) === Tile.Water || b.tile(w.pos) === Tile.Rift) && this.pullable(w.pos)) return false;
    this.eatWisp(w);
    return true;
  }

  /** Is there somewhere to stand and pull a wisp at `at` from? Mist doesn't count against it: it drifts off. */
  private pullable(at: Pt): boolean {
    const b = this.board, fog = b.fog;
    b.fog = null;
    try {
      for (let dy = -PULL_REACH; dy <= PULL_REACH; dy++)
        for (let dx = -PULL_REACH; dx <= PULL_REACH; dx++) {
          const q = pt(at.x + dx, at.y + dy);
          if (b.passable(q, Mover.Walker) && b.canSee(q, at)) return true;
        }
      return false;
    } finally {
      b.fog = fog;
    }
  }

  /**
   * An orb of this guild for a lantern bug to fetch from `from` to `to`: not frozen, not on the rim, not another
   * bug's. A random one of those there's time to bring (in Dark Harvest, where they lie far and wide, the soonest
   * brought), or if there's time for none, the soonest brought of
   * those it can reach at all.
   */
  private bugPick(guild: Guild, from: Pt, to: Pt, left: number = POWER.fetchLife, not = -1): Wisp | null {
    const taken = new Set(this.bugs.map((b) => b.wisp));
    const pool = this.wisps.filter((w) => w.guild === guild && w.id !== not && !taken.has(w.id) && (this.opts.bonfire ? !this.inBonfire(w.pos) : this.opts.harvest || !this.board.inBankZone(w.pos)) && w.frozen <= this.tick);
    const trip = (w: Wisp) => cheb(from, w.pos) + cheb(w.pos, to);
    const fits = pool.filter((w) => trip(w) < left);
    if (fits.length && !this.opts.harvest) return fits[this.rng.int(fits.length)]!;
    return (fits.length ? fits : pool.filter((w) => cheb(from, w.pos) < left)).sort((v, w) => trip(v) - trip(w))[0] ?? null;
  }

  /** Is this spot in an offspring's cone: within 6 tiles, within 35 degrees either side of where it faces, and in its sight? */
  inCone(e: { pos: Pt; face: number }, at: Pt) {
    const dx = at.x - e.pos.x, dy = at.y - e.pos.y;
    if (Math.hypot(dx, dy) > POWER.eyeSight + 0.5) return false;
    if (!dx && !dy) return true;
    // Walls, pillars and Earth Walls block its gaze (boulders and pools don't).
    return Math.abs(angleTo(e.face, Math.atan2(dy, dx))) <= POWER.eyeCone / 2 && this.board.canSee(e.pos, at);
  }

  /** Turn an offspring toward a spot by at most `step` radians; true once it faces it within `within`. */
  private turnEye(e: Offspring, at: Pt, step: number, within = 0) {
    const want = Math.atan2(at.y - e.pos.y, at.x - e.pos.x);
    const d = angleTo(e.face, want);
    e.face += Math.max(-step, Math.min(step, d));
    return Math.abs(angleTo(e.face, want)) <= within + 1e-9;
  }

  /** The closest tile (within a jump) an offspring could stand on and see `at` from, within its sight. */
  private vantage(from: Pt, at: Pt, may: (q: Pt) => boolean = () => true): Pt | null {
    let best: Pt | null = null, bestD = Infinity;
    for (let dy = -POWER.eyeJump; dy <= POWER.eyeJump; dy++)
      for (let dx = -POWER.eyeJump; dx <= POWER.eyeJump; dx++) {
        const q = pt(from.x + dx, from.y + dy);
        if (!this.board.inside(q) || !this.board.passable(q, Mover.Walker) || samePt(q, at) || !may(q)) continue;
        if (cheb(q, at) > POWER.eyeSight - 1 || !this.board.canSee(q, at)) continue;
        const d = Math.hypot(dx, dy) + cheb(q, at) * 0.01;
        if (d < bestD) { bestD = d; best = q; }
      }
    return best;
  }

  /** The nearest tile to `at` an offspring could stand on. */
  private landing(at: Pt): Pt | null {
    for (let r = 0; r <= 4; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const q = pt(at.x + dx, at.y + dy);
          if (this.board.inside(q) && this.board.passable(q, Mover.Walker)) return q;
        }
    return null;
  }

  /** Double pull: the staff also pulls the second wisp it holds, if it's in reach. It never walks for it. */
  private touchSecond(p: Lamplighter, first: Wisp) {
    if (p.second === null || p.doubleUntil <= this.tick || p.mode !== "pull") return;
    const w = this.wisps[p.second];
    if (!w || w === first || !this.canAffect(p, w) || !this.inReach(p, w)) return;
    const beam = p.beam, slipped = p.slipped;
    p.slipped = false;
    const kept = this.touch(p, w, false);
    if (!kept) p.second = null;
    p.beam2 = p.slipped || !kept ? null : w.id;
    p.beam = beam;
    p.slipped = slipped;
  }

  /**
   * The snapshot one player is sent. In the maze it leaves out what they can't see: rival
   * lamplighters, wisps that aren't their guild's, roaming offspring and fists. Elsewhere,
   * and for someone not playing, it's the whole snapshot.
   */
  snapshotFor(id: number, whole: GameSnapshot = this.snapshot()): GameSnapshot {
    if (this.shrine.gimmicks.nightfall) {
      // At night you are sent only the rivals, rival wisps and nightshades that you can see.
      const seen = nightSightOf(this.shrine, whole, id);
      if (!seen) return whole;
      const W = this.board.width, me = whole.players.find((p) => p.id === id)!, guild = me.guild;
      const at = (x: number, y: number) => seen[Math.round(y) * W + Math.round(x)] === 1;
      return {
        ...whole,
        players: whole.players.filter((p) => p.guild === guild || at(p.x, p.y)),
        // A nightshade shows from farther off than the ground does: anywhere within NIGHT.shadeSeen tiles of you.
        standers: whole.standers?.filter((s) => at(s.x, s.y) || Math.hypot(s.x - me.x, s.y - me.y) <= NIGHT.shadeSeen),
      };
    }
    if (whole.harvest) {
      // Dark Harvest: rivals, rival wisps and the cart are sent only while you can see them.
      const seen = harvestSightOf(this.shrine, whole, id);
      if (!seen) return whole;
      const W = this.board.width, self = whole.players.find((p) => p.id === id)!, guild = self.guild;
      const at = (x: number, y: number) => seen[Math.round(y) * W + Math.round(x)] === 1;
      const cart = whole.harvest.cart, hv = whole.harvest;
      // The long grass hides whoever stands in it, mask or lamplighter, from any rival more than a few tiles off. A mask's eyes are keener: it sees into the grass twice as far.
      const plan = this.shrine.gimmicks.harvest!, c = this.board.center;
      const hidden = (p: GameSnapshot["players"][number]) =>
        inGrass(plan, Math.round(p.x) - c.x, Math.round(p.y) - c.y) && Math.max(Math.abs(p.x - self.x), Math.abs(p.y - self.y)) > (self.hv?.role === "mask" ? HARVEST.grassSeeMask : HARVEST.grassSee);
      // Someone in the arch, coming down or struck out is nowhere to be seen (but by themselves). A mask just put
      // out is seen where it fell for its first two ticks down, for whoever can see the spot, so it can be seen to go.
      // So is a rival's cage, until it shows itself.
      const fell = (h: NonNullable<GameSnapshot["players"][number]["hv"]>) => h.role === "down" && (h.left ?? 0) >= HARVEST.down - 1;
      const out = (p: GameSnapshot["players"][number]) => !!p.hv && ((p.hv.role !== "gatherer" && p.hv.role !== "mask" && p.hv.role !== "aboard" && !fell(p.hv)) || (!!p.hv.unseen && p.guild !== guild));
      // To a mask the cross is a blinding light: it sees nothing on a band or past one, its own guild's
      // lamplighters, masks and wisps included. Everyone else always knows where their own guild is.
      const blind = self.hv?.role === "mask" ? self.hv.quarter : undefined;
      const ours = (x: number, y: number) => blind === undefined || maskMay(plan, Math.round(x) - c.x, Math.round(y) - c.y, blind, this.tick);
      // A rival cage charging nearby is heard before it is seen: a lamplighter within `cageHear` tiles is told
      // something is charging close by, but not where.
      const hum =
        self.hv?.role === "gatherer" &&
        whole.players.some((q) => q.guild !== guild && q.hv?.role === "mask" && q.hv.kind === "cage" && q.hv.charge !== undefined && Math.hypot(q.x - self.x, q.y - self.y) <= HARVEST.cageHear);
      return {
        ...whole,
        players: whole.players
          .filter((p) => p.id === id || (!out(p) && (p.hv?.role === "aboard" || (p.guild === guild && ours(p.x, p.y)) || (at(p.x, p.y) && !hidden(p)))))
          .map((p) => (!p.hv ? p : p.id === id ? (hum ? { ...p, hv: { ...p.hv, hum: true } } : p) : { ...p, hv: { ...p.hv, lock: undefined, full: undefined, hover: undefined, jumpIn: undefined } })),
        wisps: whole.wisps.filter((w) => (w.guild === guild && ours(w.x, w.y)) || at(w.x, w.y) || !!hv.ferry?.cargo.includes(w.id)),
        // A nightshade shows from a little farther off than the ground does, so it is seen coming.
        standers: whole.standers?.filter((s) => at(s.x, s.y) || Math.hypot(s.x - self.x, s.y - self.y) <= SHADES.see),
        harvest: {
          ...hv,
          cart: cart && at(cart.x, cart.y) ? cart : null,
          banked: hv.banked.filter((k) => (k.guild === guild && ours(k.x, k.y)) || at(k.x, k.y)),
          stolen: hv.stolen?.filter((k) => k.from === guild || k.to === guild),
          marks: hv.marks.filter((m) => m.by === id || at(m.x, m.y)).map(({ by: _by, ...m }) => m),
          gazes: hv.gazes.filter((g) => at(g.x, g.y)),
          arches: hv.arches,
        },
      };
    }
    if (!this.shrine.gimmicks.maze) return whole;
    const W = this.board.width;
    const seen = sightOf(this.board, whole, this.hedges.map((h) => h.tiles), id);
    if (!seen) return whole;
    const self = whole.players.find((p) => p.id === id)!, guild = self.guild;
    const at = (x: number, y: number) => seen[Math.round(y) * W + Math.round(x)] === 1;
    // An offspring charging its gaze still shows to whoever that gaze could catch: the one it stares at and anyone
    // standing in its cone. (Its line to them is judged a little more kindly than theirs to it, round a hedge's corner.)
    const here = pt(Math.round(self.x), Math.round(self.y));
    const aimed = (e: { x: number; y: number; face: number; warn: number | null }) => e.warn !== null && (e.warn === id || this.inCone({ pos: pt(e.x, e.y), face: e.face }, here));
    const wisps = whole.wisps.filter((w) => w.guild === guild || at(w.x, w.y));
    const shown = new Set(wisps.map((w) => w.id));
    const pairs = <T extends [number, ...unknown[]]>(l: T[] | undefined) => l?.filter((e) => shown.has(e[0]));
    const pw = whole.power;
    return {
      ...whole,
      wisps,
      players: whole.players.filter((p) => p.guild === guild || at(p.x, p.y)),
      fists: whole.fists?.filter((f) => at(f.x, f.y)),
      power: pw && {
        ...pw,
        // An offspring shows only in sight: one charging far off in the maze is nobody's business but those it could catch.
        eyes: pw.eyes.filter((e) => at(e.x, e.y) || aimed(e)),
        frozen: pairs(pw.frozen)!,
        solar: pairs(pw.solar)!,
        chain: pairs(pw.chain)!,
        drift: pw.drift.filter((w) => shown.has(w)),
        coast: pw.coast.filter((w) => shown.has(w)),
      },
    };
  }

  snapshot(): GameSnapshot {
    return {
      tick: this.tick,
      scores: [...this.scores],
      wisps: this.wisps.map((w) => ({
        id: w.id,
        guild: w.guild,
        x: w.pos.x,
        y: w.pos.y,
        px: w.prev.x,
        py: w.prev.y,
        ...this.flightView(w),
        port: w.ported === this.tick || undefined,
        rim: w.rimTicks,
        holder: w.holder,
        ...(this.rooted.has(w.id) ? { rooted: this.rooted.get(w.id)! } : {}),
        ...(this.away.has(w.id) ? { away: true } : {}),
        ...(this.dark.has(w.id) && this.dimTicks > 0 ? { dim: this.dark.get(w.id)! / this.dimTicks } : {}),
        ...(this.fallRate > 0 && !this.away.has(w.id) ? { h: (this.height.get(w.id) ?? 100) / 100 } : {}),
        ...(w.golden ? { gold: true } : {}),
        ...(w.golden && w.goldHeld ? { kept: Math.max(0, GOLDEN.loose - (this.tick - (w.goldTouch ?? this.tick))) } : {}),
        ...(w.climb ? { up: [w.climb.x, w.climb.y] as [number, number] } : {}),
      })),
      players: this.players.map((p) => ({
        ...(p.hv ? { hv: this.roleView(p, p.hv) } : {}),
        id: p.id,
        guild: p.guild,
        name: p.name,
        x: p.pos.x,
        y: p.pos.y,
        px: p.prev.x,
        py: p.prev.y,
        ...this.flightView(p),
        run: p.run,
        mode: p.mode,
        beam: p.beam,
        slipped: p.slipped,
        slid: p.slid,
        port: p.ported === this.tick ? [p.portFrom.x, p.portFrom.y] : undefined,
        walkTo: p.action.kind === "walk" ? p.action.to : null,
        energy: p.energy < FOE_ENERGY.full ? p.energy : undefined,
        tired: p.tiredAt === this.tick || undefined,
        ...(this.opts.powerups
          ? {
              items: Array.from({ length: this.slots }, (_, k) => {
                const it = p.items[k];
                return it ? { kind: it.kind, left: it.until - this.tick, active: it.gaveTo !== undefined || undefined } : null;
              }),
              wait: Math.max(0, p.nextUse - this.tick) || undefined,
              double: Math.max(0, p.doubleUntil - this.tick) || undefined,
              mud: Math.max(0, p.mudUntil - this.tick) || undefined,
              reach: Math.max(0, p.reachUntil - this.tick) || undefined,
              speed: Math.max(0, p.speedUntil - this.tick) || undefined,
              beam2: p.beam2,
              chain: Math.max(0, p.chainUntil - this.tick) || undefined,
              inertia: Math.max(0, p.inertiaUntil - this.tick) || undefined,
              solar: Math.max(0, p.solarUntil - this.tick) || undefined,
              solarLeft: p.solarUntil > this.tick ? p.solarLeft : undefined,
              warmth: this.isDark() ? p.warmth : undefined,
              hurt: p.hurtBy && this.tick - p.hurtAt < 4 ? { by: p.hurtBy, at: p.hurtAt } : undefined,
            }
          : {}),
        ...(this.shrine.gimmicks.nightfall || this.lanes.length
          ? { hurt: p.hurtBy && this.tick - p.hurtAt < 4 ? { by: p.hurtBy, at: p.hurtAt } : undefined, held: Math.max(0, p.heldUntil - this.tick) || undefined }
          : {}),
      })),
      banks: this.banks,
      ...(this.string.length ? { string: [...this.string], stringLive: this.stringLive } : {}),
      ...(this.stormLight != null ? { stormLight: this.stormLight } : {}),
      ...(this.flame !== null ? { flame: this.flame, lit: lightRadius(this.flame), ...(this.cloudAt !== null ? { cloud: this.cloudAt } : {}), outs: this.outs.length ? this.outs : undefined, rootLit: this.rootedLit || undefined } : {}),
      ...(this.falls.length ? { falls: this.falls } : {}),
      stops: this.bankStops.length ? this.bankStops.map((b) => ({ player: b.player, wisp: b.wisp, x: b.water.x, y: b.water.y })) : undefined,
      ...(this.opts.bonfire
        ? {
            bonfire: {
              x: this.bonfireAt.x,
              y: this.bonfireAt.y,
              r: BONFIRE.radius,
              state: this.bonfireMoving() ? ("moving" as const) : ("active" as const),
              moveIn: Math.max(0, this.bonfireMoves - this.tick),
              pulseIn: this.bonfireMoving() ? BONFIRE.every : this.bonfirePulseIn(),
              next: this.bonfireNext ? { x: this.bonfireNext.x, y: this.bonfireNext.y } : null,
              from: this.bonfireMoving() && this.bonfireFrom ? { x: this.bonfireFrom.x, y: this.bonfireFrom.y } : null,
              travel: this.bonfireMoving() ? (this.shrine.bonfireTravel || BONFIRE.travel) - (this.bonfireArrives - this.tick) : 0,
              travelOf: this.shrine.bonfireTravel || BONFIRE.travel,
              held: this.bonfireHeld(),
              scored: this.bonfireScored,
              points: this.bonfirePoints,
            },
          }
        : {}),
      ...(this.shrine.gimmicks.harvest && this.opts.harvest ? { harvest: { cart: this.cart ? { x: this.rails[this.cart.i]!.x, y: this.rails[this.cart.i]!.y, px: this.cart.prev.x, py: this.cart.prev.y, i: this.cart.i, pi: this.cart.pi, speed: this.cartSpeed(), shut: this.cartShut() } : null, banked: this.harvestBanked, stolen: this.harvestStolen, ...this.ferryView(),
        marks: [
          ...this.players.filter((p) => p.hv?.role === "landing").map((p) => ({ x: p.hv!.land!.x, y: p.hv!.land!.y, left: Math.max(0, HARVEST.warn - (this.tick - p.hv!.since)), by: p.id })),
          ...this.jumpMarks(),
        ],
        gazes: this.harvestGazes,
        arches: this.arches.flatMap((a, g) => (a ? [{ x: a.x, y: a.y, guild: g as Guild }] : [])),
      } } : {}),
      ...(this.opts.lastLight ? { flames: this.flames.length ? [...this.flames] : new Array(this.teams).fill(LAST_LIGHT.full) } : {}),
      stags: this.stags.length ? this.stags.map((s) => ({ i: s.i, line: [...s.line] })) : undefined,
      circle: this.shrine.gimmicks.circle ? { lit: this.stonesLit, rush: Math.max(0, this.rushUntil - this.tick) } : undefined,
      moss: this.mossHp.size ? [...this.mossHp].flat() : undefined,
      frostfire: this.frostfire?.view(this.tick),
      kids: this.shadeKids?.view(),
      blocks: this.iceBlocks?.view(this.tick),
      ice: this.shrine.gimmicks.thinIce ? [...[...this.iceSteps].flat(), ...[...this.iceBroken.keys()].flatMap((i) => [i, -1])] : undefined,
      sluice: this.sluice ? this.sluiceEnds.map((e) => [e.open, e.turned, Math.max(0, e.free - this.tick)] as [number, number, number]) : undefined,
      lamps: this.lanterns.length ? this.lanterns.map((l) => Math.max(0, l.until - this.tick)) : undefined,
      night: this.shrine.gimmicks.nightfall ? nightAt(this.tick, this.shrine.gimmicks.nightfall) : undefined,
      posts: this.posts.length ? this.posts.map((l) => [l.owner, l.taking, l.held] as [number, number, number]) : undefined,
      caravans: this.caravans.length ? this.caravans.map((cv) => ({ x: this.road[cv.i]!.x, y: this.road[cv.i]!.y, px: cv.prev.x, py: cv.prev.y, standing: cv.wait > 0 || cv.doneDay >= 0, riders: [...cv.riders], rest: cv.doneDay >= 0 ? this.caravanRest() : undefined })) : undefined,
      standers: this.standers.length ? this.standers.filter((s) => !s.out).map((s) => ({ id: s.id, x: s.pos.x, y: s.pos.y, px: s.prev.x, py: s.prev.y })) : undefined,
      hedges: this.hedges.length ? this.hedges.filter((h) => !h.solid).map((h) => (h.downUntil ? -Math.max(1, Math.min(999, h.downUntil - this.tick)) : h.cut)) : undefined,
      hedgesThin: this.hedges.length ? this.hedgesThin : undefined,
      fists: this.fists.length ? this.fists.map((f) => ({ id: f.id, x: f.pos.x, y: f.pos.y, face: f.face, state: f.state, left: Math.max(0, f.until - this.tick), fired: f.firedAt === this.tick })) : undefined,
      gust: this.lanes.length ? { ...gustAt(this.tick, this.shrine.gimmicks.gusts!.every, this.lanes.length), fired: this.gusted } : undefined,
      power: this.opts.powerups
        ? {
            tokens: this.tokens.map((t) => ({ ...t })),
            walls: this.walls.map((w) => ({ x: w.x, y: w.y, left: w.until - this.tick })),
            frozen: this.wisps.filter((w) => w.frozen > this.tick && !this.stowed.has(w.id)).map((w) => [w.id, w.frozen - this.tick] as [number, number]),
            pulses: this.pulses,
            solar: this.wisps.filter((w) => w.solar > this.tick).map((w) => [w.id, w.solar - this.tick] as [number, number]),
            chain: this.wisps.filter((w) => w.lead !== null).map((w) => [w.id, w.lead!] as [number, number]),
            drift: this.wisps.filter((w) => w.drift).map((w) => w.id),
            flares: this.flares.map((f) => ({ x: f.x, y: f.y, r: POWER.flareRadius, guild: f.guild, lit: Math.max(0, f.lit - this.tick), left: f.until - this.tick })),
            waves: this.waves.map((v) => ({ id: v.id, guild: v.guild, x: v.at.x, y: v.at.y, dx: v.dir.x, dy: v.dir.y, left: v.left, carry: v.carry })),
            coast: this.wisps.filter((w) => w.coastBy !== null).map((w) => w.id),
            eyes: this.eyes.map((e) => ({
              id: e.id,
              guild: e.guild,
              x: e.pos.x,
              y: e.pos.y,
              px: e.prev.x,
              py: e.prev.y,
              wake: Math.max(0, e.wakeAt - this.tick),
              left: e.until - this.tick,
              warn: e.warn,
              warnLeft: e.warn === null ? 0 : Math.max(0, e.warnUntil - this.tick),
              face: e.face,
              roam: e.roam ? true : undefined,
            })),
            bugs: this.bugs.map((b) => ({ id: b.id, guild: b.guild, x: b.pos.x, y: b.pos.y, px: b.prev.x, py: b.prev.y, wisp: b.wisp, carrying: b.carrying })),
            dark: this.darkUntil > this.tick ? { in: Math.max(0, this.darkAt - this.tick), left: this.darkUntil - Math.max(this.tick, this.darkAt) } : null,
          }
        : undefined,
    };
  }

  nearestFree(base: Pt, skip: number): Pt {
    const taken = new Set(this.players.map((p) => key(p.pos)));
    const cands: Pt[] = [];
    for (let r = 0; r <= 3; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const q = pt(base.x + dx, base.y + dy);
          if (this.board.passable(q, Mover.Walker) && !taken.has(key(q))) cands.push(q);
        }
    return cands[Math.min(skip, cands.length - 1)] ?? base;
  }
}

const key = (p: Pt) => `${p.x},${p.y}`;

/** How far the brazier's light reaches for a flame level: 14 tiles at 100, 4 at 10, and closing to nothing below that. */
export function lightRadius(flame: number) {
  return flame >= 10 ? 4 + ((Math.min(100, flame) - 10) / 90) * 10 : 0.4 * Math.max(0, flame);
}

/** The signed turn from angle a to angle b, in (-pi, pi]. */
const angleTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
