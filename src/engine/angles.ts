// Angle spots on the maps built for Bonfire and Dark Harvest: places where a wisp lies behind a few stones (corn, bushes,
// a notch in a hedge) a short way from a torch. From one to a few tiles right by the torch a single pull brings it round
// them and in; from anywhere else near there it catches, and you have to walk out to it.
//
// The shapes come in two kinds. The familiar ones are lifted from the small maps, stones and all, and are worked from the
// same side, so whoever knows them there knows them here. The new ones are found nowhere else.
import { cheb, DIRS, Mover, pt, Tile, type Board, type Pt } from "./board.js";
import { flingOffset, PULL_REACH, wispMove } from "./game.js";

export interface AngleShape {
  /** The small map it comes from, or null for a new one. */
  from: string | null;
  /** The tiles that block the wisp, from where it lies. */
  blocks: readonly (readonly [number, number])[];
  /** A familiar shape: the box the stand lies in on the map it comes from, from the wisp: [x0, y0, x1, y1]. */
  stand?: readonly [number, number, number, number];
  /** Dark Harvest: where the brazier can stand, from the wisp, so that the shape works on open ground (a test holds them to it). */
  braziers: readonly (readonly [number, number])[];
}

export const ANGLE_SHAPES = {
  /** Two pairs of stones that close to a funnel, in line with the fire: the folds of Cascade Falls. */
  fold: { from: "cascade-falls", blocks: [[-2, 1], [2, 1], [-1, 2], [1, 2]], stand: [-1, 4, 1, 10], braziers: [[0, 10], [1, 9], [-1, 9]] },
  /** Shut in but for one end, and brought out on the slant: the wreck of Tidepool Steps and Ember Quarry's alcove. */
  alcove: { from: "tidepool-tide", blocks: [[-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]], stand: [8, 4, 10, 5], braziers: [[9, 4], [9, 5], [10, 4], [8, 5]] },
  /** Round behind a row of stones and out by its one-tile gap: Misty Stones. */
  gap: { from: "misty-moor", blocks: [[-1, 0], [-1, -2], [0, -2], [1, -2]], stand: [-10, -6, -8, -4], braziers: [[-9, -6], [-9, -5], [-8, -6], [-10, -5]] },
  /** Down the end of a hedge and along the back of the next: Blossom Garden. */
  hedge: { from: "blossom-lawn", blocks: [[0, -1], [0, 1], [1, 1], [-1, 2], [-2, 2], [-3, 2]], stand: [-10, 4, -5, 9], braziers: [[-9, 5], [-9, 4], [-10, 4], [-8, 5]] },
  /** New: round three posts set wide apart, a turn at each. */
  posts: { from: null, blocks: [[0, 1], [3, 1], [4, 4]], braziers: [[9, 4], [9, 5], [8, 5], [8, 6], [6, 9]] },
  /** New: a crooked row right beside the wisp, and the way in is down the back of it. */
  dogleg: { from: null, blocks: [[1, 0], [2, 1], [2, 2]], braziers: [[9, -3], [7, 8], [7, 9], [6, 9]] },
  /** New: three stones out in the open. Nothing is near the wisp, and every pull but one or two runs aground on them. */
  shoal: { from: null, blocks: [[3, 2], [3, 3], [2, 4]], braziers: [[9, 4], [8, 4], [3, 9], [3, 8]] },
} as const satisfies Record<string, AngleShape>;
export type AngleShapeId = keyof typeof ANGLE_SHAPES;

/** What an angle spot is made of: a shape, "lie" for ground that makes one by itself, or "notch" for a gap cut in a hedge. */
export type AngleKind = AngleShapeId | "lie" | "notch";
/** An angle spot as a map lists it: what it is, which way it is turned (see `turned`) and where its wisp lies, from the centre. */
export type AngleMark = readonly [kind: AngleKind, turn: number, x: number, y: number];

export interface AngleSpot {
  kind: AngleKind;
  /** Where the wisp lies. */
  at: Pt;
  /** The torch it is for. */
  fire: Pt;
  /** The tiles by the torch from which one pull brings it all the way in. */
  stands: Pt[];
  /** Steps on foot from the nearest of them to the wisp's side: the walk that knowing the angle saves. */
  saves: number;
  /** The tiles its stones stand on. */
  blocks: Pt[];
}

/** How the spots are held to being worth knowing. */
export const ANGLE = {
  /** This share of wisps is sent to one. With those that wait by the gates left out, that makes about one in ten, as on the small maps. */
  share: 0.12,
  /** "By the torch": this near it. */
  near: 5,
  /** At most this many tiles by the torch may work, and at most half of those that would on open ground. (A fold is in line with the fire, so it allows more.) */
  stands: 4,
  foldStands: 9,
  /** The walk it must save. */
  saves: 6,
  /** No stone stands closer to a torch than this. */
  clear: 4,
  /** Bonfire: with fewer ticks than this left at a hearth, its angle spots are no longer filled; the next hearth's are. */
  late: 12,
} as const;

/** One of the eight ways to lay a shape down: 0-3 are quarter turns, 4-7 the same mirrored. */
export function turned(k: number, x: number, y: number): [number, number] {
  if (k >= 4) x = -x;
  for (let n = k % 4; n > 0; n--) [x, y] = [-y, x];
  return [x || 0, y || 0];
}

/** Does pulling from `stand` bring a wisp at `at` within `reach` tiles of the torch? */
export function pullsIn(board: Board, stand: Pt, at: Pt, fire: Pt, reach: number): boolean {
  let w = at;
  for (let t = 0; t < 24; t++) {
    if (Math.hypot(w.x - fire.x, w.y - fire.y) <= reach) return true;
    if (cheb(stand, w) > PULL_REACH || !board.canSee(stand, w)) return false;
    const o = flingOffset(stand, w, "pull");
    if (!o.x && !o.y) return false;
    const m = wispMove(board, w, Math.sign(o.x), Math.sign(o.y), Math.abs(o.x), Math.abs(o.y));
    if (!m || m.bounce) return false;
    w = pt(w.x + m.step[0], w.y + m.step[1]);
  }
  return false;
}

/** The same on open ground, with the torch at (0, 0). */
function pullsInOpen(sx: number, sy: number, x: number, y: number, reach: number): boolean {
  for (let t = 0; t < 24; t++) {
    if (Math.hypot(x, y) <= reach) return true;
    const o = flingOffset(pt(sx, sy), pt(x, y), "pull");
    if (!o.x && !o.y) return false;
    x += Math.sign(o.x);
    y += Math.sign(o.y);
  }
  return false;
}

/** The ground by one torch, and how near it a wisp has to come. */
export interface TorchGround {
  board: Board;
  fire: Pt;
  reach: number;
  torches: ReadonlySet<number>;
  /** Where a lamplighter can stand by it. (Nobody can stand on a torch.) */
  stands: Pt[];
}
export function torchGround(board: Board, fires: readonly Pt[], fire: Pt, reach: number): TorchGround {
  const torches = new Set(fires.map((p) => p.y * board.width + p.x));
  const beside = DIRS.map((d) => pt(fire.x + d.x, fire.y + d.y)).filter((p) => board.passable(p, Mover.Walker));
  const stands = [...stepsFrom(board, torches, beside, ANGLE.near).keys()].map((i) => pt(i % board.width, Math.floor(i / board.width))).filter((p) => cheb(p, fire) <= ANGLE.near);
  return { board, fire, reach, torches, stands };
}

/** The same for a small map's own fire, a block of nine tiles: a wisp banks anywhere in the square two tiles about its middle. */
export function brazierGround(board: Board): TorchGround {
  const fire = board.center, stands: Pt[] = [];
  for (let y = -ANGLE.near; y <= ANGLE.near; y++)
    for (let x = -ANGLE.near; x <= ANGLE.near; x++) if (board.passable(pt(fire.x + x, fire.y + y), Mover.Walker)) stands.push(pt(fire.x + x, fire.y + y));
  // (The square's corners are 2.83 tiles out and the next tiles past its sides 3, so this reach is that square.)
  return { board, fire, reach: 2.9, torches: new Set(), stands };
}

/** Steps on foot from the nearest of `from` to every tile within `max` of one, by tile index; it stops at the first in `until`. */
export function stepsFrom(board: Board, torches: ReadonlySet<number>, from: readonly Pt[], max: number, until?: ReadonlySet<number>): Map<number, number> {
  const W = board.width, d = new Map(from.map((p) => [p.y * W + p.x, 0])), q = [...from];
  for (const p of q) {
    const n0 = d.get(p.y * W + p.x)!;
    if (n0 >= max || until?.has(p.y * W + p.x)) break;
    for (const k of DIRS) {
      const i = (p.y + k.y) * W + p.x + k.x;
      if (d.has(i) || torches.has(i) || !board.canStep(p, k.x, k.y, Mover.Walker)) continue;
      // No cutting past a torch's corner either.
      if (k.x && k.y && (torches.has(p.y * W + p.x + k.x) || torches.has((p.y + k.y) * W + p.x))) continue;
      d.set(i, n0 + 1);
      q.push(pt(p.x + k.x, p.y + k.y));
    }
  }
  return d;
}

/** Is a wisp at `at` an angle spot for this torch as the board now stands? Its stands and the walk it saves, or null. */
export function judgeAngle(g: TorchGround, at: Pt, kind: AngleKind): Pick<AngleSpot, "stands" | "saves"> | null {
  const { board, fire, reach } = g, most = kind === "fold" ? ANGLE.foldStands : ANGLE.stands;
  const stands: Pt[] = [];
  for (const s of g.stands) {
    if (cheb(s, at) > PULL_REACH || !board.passable(s, Mover.Walker)) continue;
    if (pullsIn(board, s, at, fire, reach) && stands.push(s) > most) return null;
  }
  if (!stands.length) return null;
  if (kind !== "fold") {
    const open = g.stands.filter((s) => cheb(s, at) <= PULL_REACH && board.passable(s, Mover.Walker) && pullsInOpen(s.x - fire.x, s.y - fire.y, at.x - fire.x, at.y - fire.y, reach));
    if (stands.length * 2 > open.length) return null;
  }
  const beside = new Set<number>();
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const p = pt(at.x + dx, at.y + dy);
      if (board.inside(p) && board.canSee(p, at)) beside.add(p.y * board.width + p.x);
    }
  // (Tiles are reached nearest first, so the first one beside the wisp is the end of the shortest walk.)
  const steps = stepsFrom(board, g.torches, stands, 40, beside);
  let saves = 40;
  for (const i of beside) saves = Math.min(saves, steps.get(i) ?? 40);
  return saves >= ANGLE.saves ? { stands, saves } : null;
}

/** The tiles a spot's stones stand on, for a wisp at `at`. */
export const blocksOf = (kind: AngleKind, turn: number, at: Pt): Pt[] =>
  kind === "lie" || kind === "notch" ? [] : ANGLE_SHAPES[kind].blocks.map(([x, y]) => turned(turn, x, y)).map(([x, y]) => pt(at.x + x, at.y + y));

/** A familiar shape has to be worked from the side it is worked from on its own map. */
export function sameSide(kind: AngleKind, turn: number, at: Pt, stands: readonly Pt[]): boolean {
  const box = kind === "lie" || kind === "notch" ? undefined : (ANGLE_SHAPES[kind] as AngleShape).stand;
  if (!box) return true;
  for (let y = box[1]; y <= box[3]; y++)
    for (let x = box[0]; x <= box[2]; x++) {
      const [tx, ty] = turned(turn, x, y);
      if (stands.some((s) => s.x === at.x + tx && s.y === at.y + ty)) return true;
    }
  return false;
}

/**
 * Sets a spot's stones down on the board (`stone`: what they are here) and judges it, or puts the board back and gives
 * null. `partly`: some of its stones may stand there already, as a maze's hedges do; `blocks` are then only the new ones.
 */
export function layAngle(g: TorchGround, mark: AngleMark, stone: Tile, partly = false): AngleSpot | null {
  const { board, fire } = g, [kind, turn, x, y] = mark, at = pt(board.center.x + x, board.center.y + y);
  const blocks = blocksOf(kind, turn, at), W = board.width, all = [...blocks, at];
  if (all.some((p) => !board.inside(p)) || blocks.some((p) => cheb(p, fire) < ANGLE.clear)) return null;
  const was = all.map((p) => board.tile(p));
  if (kind === "notch" ? was[0] !== Tile.Wall : was.some((t, i) => t !== Tile.Floor && !(partly && t === stone && i < blocks.length))) return null;
  for (const p of blocks) board.tiles[p.y * W + p.x] = stone;
  if (kind === "notch") board.tiles[at.y * W + at.x] = Tile.Floor;
  const how = judgeAngle(g, at, kind);
  if (how && sameSide(kind, turn, at, how.stands)) return { kind, at, fire, blocks: blocks.filter((_, i) => was[i] !== stone), ...how };
  all.forEach((p, i) => (board.tiles[p.y * W + p.x] = was[i]!));
  return null;
}

/** Takes a spot in a maze up again: its new hedges, or the hedge its notch was cut from. */
function lift(board: Board, s: AngleSpot) {
  for (const p of s.blocks) board.tiles[p.y * board.width + p.x] = Tile.Floor;
  if (s.kind === "notch") board.tiles[s.at.y * board.width + s.at.x] = Tile.Wall;
}

/** A mark and the same one for the other guilds: the board turned half round, mirrored west to east, or turned by quarters. */
export function markCopies([kind, turn, x, y]: AngleMark, fold: "half" | "mirror" | "quarter"): AngleMark[] {
  const spin = (q: number): AngleMark => {
    const [a, b] = turned(q, x, y);
    return [kind, (((turn % 4) + q) % 4) + (turn >= 4 ? 4 : 0), a, b];
  };
  if (fold === "half") return [spin(0), spin(2)];
  if (fold === "quarter") return [0, 1, 2, 3].map(spin);
  return [spin(0), [kind, ((4 - (turn % 4)) % 4) + (turn >= 4 ? 0 : 4), -x || 0, y]];
}

/** Lays down a drawn map's own list of spots. Every one has to work: the list was made for this very ground. */
export function layMarks(board: Board, fires: readonly Pt[], marks: readonly AngleMark[], stone: Tile, reach: number): AngleSpot[] {
  const spots = marks.map((m) => {
    const at = pt(board.center.x + m[2], board.center.y + m[3]);
    const fire = fires.reduce((p, q) => (cheb(q, at) < cheb(p, at) ? q : p));
    const spot = layAngle(torchGround(board, fires, fire, reach), m, stone);
    if (!spot) throw new Error(`angle spot ${m.join(" ")} doesn't work here: run tools/angle-spots.ts again`);
    return spot;
  });
  return stillGood(board, fires, spots, reach);
}

/** The same round a small map's own fire. */
export function layHomeMarks(board: Board, marks: readonly AngleMark[], stone: Tile): AngleSpot[] {
  const g = brazierGround(board), spots = marks.flatMap((m) => layAngle(g, m, stone) ?? []);
  const good = spots.flatMap((s) => {
    const how = judgeAngle(g, s.at, s.kind);
    return how ? [{ ...s, ...how }] : [];
  });
  if (good.length < marks.length) throw new Error("an angle spot by the fire doesn't work here");
  return good;
}

/** The spots as they are once all the stones are down: one laid later may have changed or spoiled an earlier one. */
function stillGood(board: Board, fires: readonly Pt[], spots: readonly AngleSpot[], reach: number): AngleSpot[] {
  return spots.flatMap((s) => {
    const how = judgeAngle(torchGround(board, fires, s.fire, reach), s.at, s.kind);
    return how ? [{ ...s, ...how }] : [];
  });
}

const FAMILIAR = (Object.keys(ANGLE_SHAPES) as AngleShapeId[]).filter((k) => ANGLE_SHAPES[k].from);
const FRESH = (Object.keys(ANGLE_SHAPES) as AngleShapeId[]).filter((k) => !ANGLE_SHAPES[k].from);

function shuffled<T>(xs: readonly T[], rnd: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Dark Harvest: sets a spot by one brazier of open country, or none if there is no room. `familiar` picks which sort is
 * tried first. `free` says where a stone or a wisp may stand; the ground round them has to be bare too, so the shape reads.
 */
export function scatterAngle(g: TorchGround, familiar: boolean, rnd: () => number, free: (p: Pt) => boolean): AngleSpot | null {
  const { board, fire } = g;
  const kinds = [...shuffled(familiar ? FAMILIAR : FRESH, rnd), ...shuffled(familiar ? FRESH : FAMILIAR, rnd)];
  for (const kind of kinds)
    for (const turn of shuffled([0, 1, 2, 3, 4, 5, 6, 7], rnd))
      for (const [bx, by] of shuffled<readonly [number, number]>(ANGLE_SHAPES[kind].braziers, rnd)) {
        const [dx, dy] = turned(turn, bx, by), at = pt(fire.x - dx, fire.y - dy);
        const bare = [at, ...blocksOf(kind, turn, at)].every((p) => free(p) && DIRS.every((d) => board.tile(pt(p.x + d.x, p.y + d.y)) !== Tile.Wall));
        const spot = bare && layAngle(g, [kind, turn, at.x - board.center.x, at.y - board.center.y], Tile.Wall);
        if (spot) return spot;
      }
  return null;
}

/**
 * Thornwood Maze: a few spots by each hearth, the same for every guild. A shape is made up of the hedges that stand there
 * already and at most two new tiles of hedge; a "lie" is ground where the hedges make a spot by themselves, and a "notch"
 * is a bay a tile deep cut in one. `keeps` says whether nobody's walk has grown longer.
 */
export function mazeAngles(board: Board, hearths: readonly Pt[], teams: 2 | 4, reach: number, rnd: () => number, free: (p: Pt) => boolean, keeps: () => boolean): AngleSpot[] {
  const c = board.center, fold = teams === 2 ? "half" : "quarter", out: AngleSpot[] = [], done = new Set<string>();
  const grounds = new Map(hearths.map((h) => [h, torchGround(board, hearths, h, reach)]));
  const nearest = (p: Pt) => hearths.reduce((a, b) => (cheb(b, p) < cheb(a, p) ? b : a));
  for (const h of hearths) {
    if (done.has(`${h.x},${h.y}`)) continue;
    for (const [, , x, y] of markCopies(["lie", 0, h.x - c.x, h.y - c.y], fold)) done.add(`${c.x + x},${c.y + y}`);
    const near: Pt[] = [];
    for (let y = h.y - 10; y <= h.y + 10; y++) for (let x = h.x - 10; x <= h.x + 10; x++) if (cheb(pt(x, y), h) >= 6 && board.inside(pt(x, y)) && free(pt(x, y))) near.push(pt(x, y));
    // Two rounds of the shapes, familiar ones and new ones by turns, then whatever the hedges give.
    for (const kinds of [FAMILIAR, FRESH, ["lie", "notch"] as const]) {
      let tries = 0, got = false;
      for (const at of shuffled(near, rnd)) {
        for (const kind of shuffled<AngleKind>(kinds, rnd)) {
          const t = board.tile(at);
          if (kind === "notch" ? t !== Tile.Wall || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => board.tile(pt(at.x + dx!, at.y + dy!)) === Tile.Floor) : t !== Tile.Floor) continue;
          for (const turn of kind === "lie" || kind === "notch" ? [0] : shuffled([0, 1, 2, 3, 4, 5, 6, 7], rnd)) {
            const fresh = blocksOf(kind, turn, at).filter((p) => board.tile(p) !== Tile.Wall);
            if (fresh.length > 2 || fresh.some((p) => board.tile(p) !== Tile.Floor || !free(p))) continue;
            if (++tries > 450) break;
            const spots: AngleSpot[] = [];
            for (const m of markCopies([kind, turn, at.x - c.x, at.y - c.y], fold)) {
              const spot = layAngle(grounds.get(nearest(pt(c.x + m[2], c.y + m[3])))!, m, Tile.Wall, true);
              if (!spot) break;
              spots.push(spot);
            }
            got = spots.length === teams && [...out, ...spots].every((s, i, all) => all.every((o, j) => i === j || cheb(o.at, s.at) >= 4)) && (!fresh.length || keeps());
            if (got) out.push(...spots);
            else for (const s of spots) lift(board, s);
            if (got) break;
          }
          if (got || tries > 450) break;
        }
        if (got || tries > 450) break;
      }
    }
  }
  return stillGood(board, hearths, out, reach);
}
