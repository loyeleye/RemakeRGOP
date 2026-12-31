// The shrine grid: tiles, movement rules, line of sight and walking paths.
// x grows to the east, y grows to the south, (0,0) is the north-west corner.

export interface Pt {
  x: number;
  y: number;
}

export const pt = (x: number, y: number): Pt => ({ x, y });
export const samePt = (a: Pt, b: Pt) => a.x === b.x && a.y === b.y;
export const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0);

export enum Tile {
  Floor = 0,
  /** Solid shrine wall: blocks walking, wisps and the staff's reach. */
  Wall = 1,
  /** Boulder: blocks walking and wisps, but a staff can reach over it. */
  Rock = 2,
  /** Shallow pool: lamplighters can't wade it, wisps float over it. */
  Water = 3,
  /** The brazier itself: nobody stands in it; wisps that reach its rim are banked. */
  Brazier = 4,
  /** Past the island's edge: open sky. Nobody walks or floats out there, but sight and reach carry across. */
  Edge = 5,
  /** Ice: open ground, but a lamplighter who starts a tick on it slides a tile the way they face. */
  Ice = 6,
  /**
   * Crystal mirrors, drawn "/" (A) and "\\" (B) with north up: they block walking and wisps but
   * not sight, and a wisp flying into one is turned off the mirror (see wispMove).
   */
  CrystalA = 7,
  CrystalB = 8,
  /** Rime: frosted ice that boots grip, so lamplighters walk it like floor, but wisps skate on it as on ice. */
  Rime = 9,
  /** Petal bed: open ground that hurries a wisp along: one crossing it moves 2 tiles a tick. */
  Bloom = 10,
  /** Ember vent: open ground that erupts every few ticks, flinging a wisp on it toward the brazier. */
  Vent = 11,
  /** Portcullis: a gate in the archways that is open or shut by the clock (shut, it's a wall). */
  Gate = 12,
  /** Moss: a thick tuft you can walk through, but it holds wisps back like a boulder until it's torn away. */
  Moss = 13,
  /** Pressure plate: stand on one and the shortcut gates on its side of the brazier open. */
  Plate = 14,
  /** Sun glyph: a wisp left resting on one is relayed along the way toward the brazier. */
  Glyph = 15,
  /** Rift: a crack of open sky through the island. Wisps float over it and sight carries; nobody can cross on foot. */
  Rift = 16,
  /** Drawbridge: a span across lava that's down (floor) unless someone holds its pressure plate; up, it's lava. */
  Bridge = 17,
  /** Turntable spoke: a bridge off the middle island that's only down while the turntable points it out. */
  Spoke = 18,
  /** Street lantern: lit for a while whenever a wisp passes beside it. Open ground. */
  Lamp = 19,
  /** Lantern-lit bridge: there (floor) only while its nearest lantern is lit; otherwise water. */
  Glow = 20,
  /** High ground: open floor one level up. Lamplighters reach it only by stairs; wisps cross its edge anywhere, slower up and quicker down. */
  High = 21,
  /** Stairs: open floor that joins high ground and low. */
  Stair = 22,
  /** A slide: steep ground off a height. On foot you can only go down it, the way it faces (east, west, south, north); wisps cross it either way. */
  SlideE = 23,
  SlideW = 24,
  SlideS = 25,
  SlideN = 26,
  /** A thin hedge: it blocks the way and the view like a wall until someone cuts it, and it grows back. */
  Hedge = 27,
  /** A teleport stone: whoever or whatever comes to rest on one is at its partner. Open ground. */
  Stone = 28,
  /** A hollow: open floor one level down. You walk in and out of it freely; a wisp crosses its rim slower coming up and quicker going down. */
  Low = 29,
  /** The top of a hill: open floor two levels up, reached only by stairs from high ground (Lighthouse Point's top tier). */
  Peak = 30,
  /** Sandbar: open ground at low tide. At high tide the round turns it to water, and back (see Gimmicks.sandbars). */
  Sandbar = 31,
  /** A well: a shaft open to the sky below. Nobody walks on it; wisps float over it, and sight and reach carry across. It is not water. */
  Well = 32,
}

/** The way a slide tile runs downhill, or null for any other tile. */
export const slideDir = (t: Tile): [number, number] | null =>
  t === Tile.SlideE ? [1, 0] : t === Tile.SlideW ? [-1, 0] : t === Tile.SlideS ? [0, 1] : t === Tile.SlideN ? [0, -1] : null;

/** A tile's height: 1 on high ground, -1 in a hollow, 0 everywhere else (stairs count as low for a wisp). */
export const levelOf = (t: Tile) => (t === Tile.Peak ? 2 : t === Tile.High ? 1 : t === Tile.Low ? -1 : 0);

/** In mist you can still make out anything this close (Chebyshev tiles). */
export const MIST_CLEAR = 2;

/** Do wisps skate on this tile? */
export const isSlick = (t: Tile) => t === Tile.Ice || t === Tile.Rime;

/** Is this tile a crystal mirror? */
export const isCrystal = (t: Tile) => t === Tile.CrystalA || t === Tile.CrystalB;

/** Who is moving: decides which tiles are passable. */
export enum Mover {
  Sight,
  Wisp,
  Walker,
}

/** Offsets in the order paths try them: straight steps first, then diagonals. */
export const DIRS: readonly Pt[] = [
  pt(-1, 0), pt(1, 0), pt(0, -1), pt(0, 1),
  pt(-1, -1), pt(1, -1), pt(-1, 1), pt(1, 1),
];

export class Board {
  /** The board's middle, where the brazier is and the bank zone round it. Fixed, but for a story round on its own copy of the board, whose bank moves (Game.moveBank: the border run's newest lamp post). */
  center: Pt;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly tiles: Tile[],
  ) {
    this.center = pt(Math.floor(width / 2), Math.floor(height / 2));
  }

  /** Deep water: pool tiles (by index) where a plain pull slips. The rest of the water is shallow. */
  deep: Set<number> | null = null;
  isDeep(p: Pt) {
    return !!this.deep && this.tile(p) === Tile.Water && this.deep.has(p.y * this.width + p.x);
  }

  /** Story boards whose centre is not their middle (the low one): the part worth looking at, in tiles. The camera fits and centres on it. */
  frame: { x: number; y: number; w: number; h: number } | null = null;
  /** On a phone, how many tiles the short side of the screen shows when the camera follows the player (12 when not set). */
  phoneSpan: number | null = null;

  /** Bumped whenever the tiles change during a round (portcullises), so caches know. */
  version = 0;
  /** Rolling land: every slope is walked up and down anywhere, and height only changes how fast a wisp travels. */
  gentle = false;
  /** Tiles someone slides in a tick on ice (see the `floe` gimmick). A run is two. */
  glide = 1;
  /** Dry channel beds (Cascade Falls): you can drop into one off a ledge, but not climb back up out of it. Set before the board is walked. */
  beds: ReadonlySet<number> | null = null;
  /** Tiles that stand one level up whatever they are (a hatch of moss on a hulk's upper walk, the open walk's milestone wreck). Set before the board is walked. */
  raised: ReadonlySet<number> | null = null;

  /**
   * One-tile torches: the hearths of the Bonfire maps and the fire baskets of the Dark Harvest maps. Nobody can walk
   * onto one, but wisps, reach and sight cross it as they do open floor. (From on top of one, a pull from any side
   * scored.) Set before the board is walked.
   */
  torches: ReadonlySet<number> | null = null;

  private deckHigh: Set<number> | null = null;
  /**
   * How high the ground stands at p: 1 on high ground, -1 in a hollow, 0 elsewhere. A lantern-lit bridge that lands on
   * high ground is a deck at that height, so nothing changes level stepping on or off it.
   */
  level(p: Pt): number {
    const t = this.tile(p);
    if (this.raised && this.inside(p) && this.raised.has(p.y * this.width + p.x)) return 1;
    if (t === Tile.Peak) return 2;
    if (t === Tile.High) return 1;
    if (t === Tile.Low) return -1;
    if (t !== Tile.Glow) return 0;
    if (!this.deckHigh) {
      const set = new Set<number>(), seen = new Set<number>(), W = this.width;
      this.tiles.forEach((q, i) => {
        if (q !== Tile.Glow || seen.has(i)) return;
        const patch = [i];
        let high = false;
        seen.add(i);
        for (let k = 0; k < patch.length; k++) {
          const j = patch[k]!, x = j % W;
          for (const n of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
            if (n < 0 || n >= this.tiles.length) continue;
            if (this.tiles[n] === Tile.High) high = true;
            else if (this.tiles[n] === Tile.Glow && !seen.has(n)) { seen.add(n); patch.push(n); }
          }
        }
        if (high) for (const j of patch) set.add(j);
      });
      this.deckHigh = set;
    }
    return this.deckHigh.has(p.y * this.width + p.x) ? 1 : 0;
  }

  /** Mist: tiles that block sight (but not walking or wisps) this tick, or null for none. */
  fog: Uint8Array | null = null;

  /** Sundial shadows: tiles a wisp can't enter this tick (walkers and sight pass), or null for none. */
  shade: Uint8Array | null = null;

  /**
   * How many wisp moves each tile is from the bank zone (-1 where a wisp can't get there).
   * Used to lay sun glyphs and to send a relayed wisp the short way in.
   */
  bankFlow(): Int32Array {
    const W = this.width, H = this.height;
    const d = new Int32Array(W * H).fill(-1);
    const q: Pt[] = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const p = pt(x, y);
        if (this.inBankZone(p) && this.passable(p, Mover.Wisp) && this.tile(p) !== Tile.Brazier) {
          d[y * W + x] = 0;
          q.push(p);
        }
      }
    for (let i = 0; i < q.length; i++) {
      const p = q[i]!;
      for (const dir of DIRS) {
        const n = pt(p.x + dir.x, p.y + dir.y);
        if (!this.inside(n) || d[n.y * W + n.x] !== -1) continue;
        if (!this.canStep(n, -dir.x, -dir.y, Mover.Wisp)) continue;
        d[n.y * W + n.x] = d[p.y * W + p.x]! + 1;
        q.push(n);
      }
    }
    return d;
  }

  inside(p: Pt) {
    return p.x >= 0 && p.y >= 0 && p.x < this.width && p.y < this.height;
  }

  tile(p: Pt): Tile {
    return this.inside(p) ? this.tiles[p.y * this.width + p.x]! : Tile.Wall;
  }

  passable(p: Pt, who: Mover): boolean {
    const t = this.tile(p);
    if (who === Mover.Sight && this.fog && this.inside(p) && this.fog[p.y * this.width + p.x]) return false;
    if (who === Mover.Wisp && this.shade && this.inside(p) && this.shade[p.y * this.width + p.x]) return false;
    if (who === Mover.Walker && this.torches && this.inside(p) && this.torches.has(p.y * this.width + p.x)) return false;
    switch (t) {
      case Tile.Wall:
      case Tile.Hedge:
        return false;
      case Tile.Rock:
      case Tile.Edge:
      case Tile.CrystalA:
      case Tile.CrystalB:
        return who === Mover.Sight;
      case Tile.Water:
      case Tile.Rift:
      case Tile.Well:
      case Tile.Brazier:
        return who !== Mover.Walker;
      case Tile.Moss:
        // A thick tuft: you wade through it, but it holds a wisp back.
        return who !== Mover.Wisp;
      default:
        return true;
    }
  }

  /**
   * Can something at p take one step of (dx, dy)? Diagonal steps may not cut a corner:
   * both straight neighbours have to be open as well as the destination.
   */
  canStep(p: Pt, dx: number, dy: number, who: Mover): boolean {
    if ((dx === 0 && dy === 0) || Math.abs(dx) > 1 || Math.abs(dy) > 1) return false;
    const to = pt(p.x + dx, p.y + dy);
    if (!this.inside(to) || !this.passable(to, who)) return false;
    if (who === Mover.Walker) {
      // A ledge: on foot you change level only by the stairs.
      const a = this.tile(p), z = this.tile(to);
      const sa = slideDir(a), sz = slideDir(z);
      // (A teleport stone lies on whatever ground is round it.)
      const joins = (t: Tile) => t === Tile.Stair || t === Tile.Stone;
      // (A hollow's sides are gentle: you walk down into one and up out of it anywhere.)
      if (!this.gentle && this.level(p) !== this.level(to) && Math.max(this.level(p), this.level(to)) > 0 && !joins(a) && !joins(z) && !sa && !sz) return false;
      if (this.beds?.has(p.y * this.width + p.x) && this.level(to) > 0) return false;
      // A slide only goes down: you step onto it and along it the way it runs, never against it or across it.
      if (sz && dx * sz[0] + dy * sz[1] <= 0) return false;
      if (sa && dx * sa[0] + dy * sa[1] <= 0) return false;
    }
    if (dx !== 0 && dy !== 0) {
      return this.passable(pt(p.x + dx, p.y), who) && this.passable(pt(p.x, p.y + dy), who);
    }
    return true;
  }

  /** The rim around the brazier where a wisp is banked: within 2 tiles of the centre. */
  inBankZone(p: Pt) {
    return Math.abs(p.x - this.center.x) <= 2 && Math.abs(p.y - this.center.y) <= 2;
  }

  /**
   * The tiles a line from a to b crosses, in order, a included. Diagonal moves are split
   * into a straight step and then the diagonal, so a corner between two walls blocks the
   * line.
   */
  lineTiles(a: Pt, b: Pt): Pt[] {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    const out: Pt[] = [a];
    for (let i = 1; i <= n; i++) {
      const fx = a.x + (dx * i) / n;
      const fy = a.y + (dy * i) / n;
      out.push(pt(roundSym(fx, a.x), roundSym(fy, a.y)));
    }
    return out;
  }

  /**
   * Clear line of sight between a and b: nothing solid strictly between them and no
   * corner squeezed between two solid tiles. A line traced from either end counts, so
   * sight is always mutual.
   */
  canSee(a: Pt, b: Pt): boolean {
    // Mist hides only what's more than a couple of tiles off.
    if (this.fog && cheb(a, b) <= MIST_CLEAR) {
      const fog = this.fog;
      this.fog = null;
      const seen = this.traceClear(a, b) || this.traceClear(b, a);
      this.fog = fog;
      return seen;
    }
    return this.traceClear(a, b) || this.traceClear(b, a);
  }

  private traceClear(a: Pt, b: Pt): boolean {
    const line = this.lineTiles(a, b);
    for (let i = 1; i < line.length; i++) {
      const p = line[i - 1]!;
      const q = line[i]!;
      const last = i === line.length - 1;
      if (!last && !this.passable(q, Mover.Sight)) return false;
      if (q.x !== p.x && q.y !== p.y) {
        // A diagonal hop is blocked only if both corners are solid.
        const c1 = this.passable(pt(q.x, p.y), Mover.Sight);
        const c2 = this.passable(pt(p.x, q.y), Mover.Sight);
        if (!c1 && !c2) return false;
      }
    }
    return true;
  }

  /**
   * Shortest walking path (8-way, no corner cutting) from `from` toward `to`, not including
   * `from`. If `to` can't be reached, walks to the reachable tile closest to it. With
   * `stopAdjacent`, the path ends on a tile next to `to` (used to approach a wisp).
   */
  walkPath(from: Pt, to: Pt, stopAdjacent = false): Pt[] {
    // Dijkstra over ticks, knowing that a step onto ice turns into a slide: the step's far end
    // is wherever the slide stops. Only the first steps matter, since a slide clears the path
    // and it is planned again from where the slide ends.
    const W = this.width, N = W * this.height, tiles = this.tiles;
    const done = (x: number, y: number) => (stopAdjacent ? Math.max(Math.abs(x - to.x), Math.abs(y - to.y)) <= 1 && (x !== to.x || y !== to.y) : x === to.x && y === to.y);
    if (done(from.x, from.y) || !this.inside(from)) return [];
    const fk = from.y * W + from.x;
    const steps = this.walkerSteps();
    const cost = new Int32Array(N).fill(-1), parent = new Int32Array(N), entry = new Int32Array(N);
    // The order a tile was first put in the open set: between tiles of one cost the earlier comes out first, which
    // is what settles which of two ways of the same length is taken.
    const first = new Int32Array(N);
    const closed = new Uint8Array(N);
    cost[fk] = 0;
    parent[fk] = -1;
    // The open set, a heap by cost and then by that order. (A list searched from end to end, with every step asked
    // of the board afresh, was a quarter of a second a search across Harvest Cross.) A tile put in again at a lower
    // cost leaves its old entry behind, which comes out after the tile is closed and is passed over.
    const hc: number[] = [0], hs: number[] = [0], hk: number[] = [fk];
    let seq = 1;
    const before = (a: number, b: number) => hc[a]! < hc[b]! || (hc[a] === hc[b] && hs[a]! < hs[b]!);
    const swap = (a: number, b: number) => {
      const c = hc[a]!, q = hs[a]!, k = hk[a]!;
      hc[a] = hc[b]!;
      hs[a] = hs[b]!;
      hk[a] = hk[b]!;
      hc[b] = c;
      hs[b] = q;
      hk[b] = k;
    };
    const push = (c: number, q: number, k: number) => {
      let i = hc.length;
      hc.push(c);
      hs.push(q);
      hk.push(k);
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (!before(i, up)) break;
        swap(i, up);
        i = up;
      }
    };
    const pop = (): number => {
      const k = hk[0]!, last = hc.length - 1;
      swap(0, last);
      hc.pop();
      hs.pop();
      hk.pop();
      for (let i = 0; ; ) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < last && before(l, m)) m = l;
        if (r < last && before(r, m)) m = r;
        if (m === i) break;
        swap(i, m);
        i = m;
      }
      return k;
    };
    let best = fk;
    let bestD = dist2(from, to);
    let found = -1;
    while (hc.length > 0 && found < 0) {
      const ck = pop();
      if (closed[ck]) continue;
      closed[ck] = 1;
      const cx = ck % W, cy = (ck - cx) / W;
      if (done(cx, cy)) {
        found = ck;
        break;
      }
      const dd = (cx - to.x) ** 2 + (cy - to.y) ** 2;
      if (dd < bestD) {
        bestD = dd;
        best = ck;
      }
      // The steps a walker can take from here: asked of the board once, and kept while the tiles stay as they are.
      let open = steps[ck]!;
      if (!(open & 256)) {
        const cur = pt(cx, cy);
        open = 256;
        for (let i = 0; i < 8; i++) if (this.canStep(cur, DIRS[i]!.x, DIRS[i]!.y, Mover.Walker)) open |= 1 << i;
        steps[ck] = open;
      }
      for (let i = 0; i < 8; i++) {
        if (!(open & (1 << i))) continue;
        const d = DIRS[i]!, nk = ck + d.x + d.y * W;
        let k = nk;
        let c = 1;
        if (tiles[nk] === Tile.Ice && !done(cx + d.x, cy + d.y)) {
          const nx = pt(cx + d.x, cy + d.y), end = this.slideEnd(nx, d);
          // A step costs half a tick. (Slow ice counts its tiles as steps, which is how those maps have always played.)
          const far = cheb(nx, end);
          c += this.glide > 1 ? Math.ceil(far / this.glide) * 2 : far;
          k = end.y * W + end.x;
        }
        const nc = cost[ck]! + c;
        if (cost[k]! >= 0 && cost[k]! <= nc) continue;
        if (cost[k]! < 0) first[k] = seq++;
        cost[k] = nc;
        parent[k] = ck;
        entry[k] = nk;
        push(nc, first[k]!, k);
      }
    }
    const path: Pt[] = [];
    for (let k = found >= 0 ? found : best; k !== fk; k = parent[k]!) {
      const e = entry[k]!;
      // A slide's far end isn't walked to: only its first step onto the ice is.
      if (e !== k) path.length = 0;
      path.push(pt(e % W, Math.floor(e / W)));
    }
    return path.reverse();
  }

  /** walkPath's memory of the board: see walkerSteps. */
  private steps: Uint16Array | null = null;
  private stepsOf: Uint8Array | null = null;
  private stepsGentle = false;
  /**
   * For each tile, which of the eight steps (bit i for DIRS[i]) a walker can take from it, and bit 8 once that has
   * been worked out. It holds for the tiles as they were when it was begun: every call looks the board over, and
   * starts again if a tile has changed since (a gate, a hedge, a bridge, ice gone to water).
   */
  private walkerSteps(): Uint16Array {
    const t = this.tiles, n = t.length, was = this.stepsOf;
    let same = !!this.steps && !!was && was.length === n && this.stepsGentle === this.gentle;
    if (same) for (let i = 0; i < n; i++) if (was![i] !== t[i]) {
      same = false;
      break;
    }
    if (!same) {
      this.steps = new Uint16Array(n);
      this.stepsOf = new Uint8Array(t);
      this.stepsGentle = this.gentle;
    }
    return this.steps!;
  }

  /** Where a walker who steps onto ice at p going d ends up: glancing off things like a wisp, until stopped or off the ice. */
  slideEnd(p: Pt, d: Pt): Pt {
    let cur = p, dx = d.x, dy = d.y;
    for (let i = 0; i < 64 && this.tile(cur) === Tile.Ice; i++) {
      let step: [number, number] | null = null;
      if (this.canStep(cur, dx, dy, Mover.Walker)) step = [dx, dy];
      else if (dx !== 0 && dy !== 0) {
        const okX = this.canStep(cur, dx, 0, Mover.Walker), okY = this.canStep(cur, 0, dy, Mover.Walker);
        if (okX && !okY) step = [dx, 0];
        else if (okY && !okX) step = [0, dy];
      }
      if (!step) break;
      [dx, dy] = step;
      cur = pt(cur.x + dx, cur.y + dy);
    }
    return cur;
  }

}

function dist2(a: Pt, b: Pt) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

function roundSym(v: number, origin: number) {
  const f = Math.floor(v);
  const frac = v - f;
  if (Math.abs(frac - 0.5) < 1e-9) return v > origin ? f : f + 1;
  return Math.round(v);
}

/**
 * Story rooms with no bank: the engine holds still any light within 2 tiles of a board's middle (its bank zone), and banks
 * it there unless it is kept off. On a board with no bank that is a dead spot on open ground. This moves the middle to the
 * first spot, from the board's top left, with no open ground within 2 tiles, or off the board if there is none.
 */
export function buryBank(b: Board) {
  const open = (x: number, y: number) => x >= 0 && y >= 0 && x < b.width && y < b.height && b.passable(pt(x, y), Mover.Wisp);
  for (let s = 0; s < b.width + b.height; s++)
    for (let x = Math.max(0, s - b.height + 1); x <= Math.min(s, b.width - 1); x++) {
      const y = s - x;
      let clear = true;
      for (let dy = -2; dy <= 2 && clear; dy++) for (let dx = -2; dx <= 2 && clear; dx++) if (open(x + dx, y + dy)) clear = false;
      if (clear) return void (b.center = pt(x, y));
    }
  b.center = pt(-10, -10);
}
