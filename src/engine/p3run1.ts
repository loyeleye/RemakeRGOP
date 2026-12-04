// Arc 1 Part 3, run 1: the gathering (the gameplay thread's run plan v5, docs/lanternfall/workflow/a1p3-run-cards-v5.md).
// A self-contained prototype engine on the maps thread's north-east beacon board (engine/p3-beacon-board.ts, draft 1,
// 4 Dec; run 1 is its north side, the camp road): its own clock (one step a tick, 0.6 s), no Game. client/p3proto.ts draws
// it top-down; tools/p3run1-sim.ts bots it.
//
// Scouting the beacon dark. The beacon is a fire on a post in the board's middle; its glow is a circle that shrinks as it
// burns down. The full ones sleep at its foot. The hungry ones walk a ring just inside the glow's edge, 5 tiles across,
// and sweep him if he is in their way. Outside the glow is nightshade ground: dark, they take his warmth (three marks).
// The lantern is a beam the way he faces, 8 tiles; beside and behind it he is dark. He turns standing, and a turn shuts it.
//
// The one rule [Ladi, 2 Dec, "Only where the beam falls"]: an offspring sees a light only where it falls. His lantern is
// seen only by an offspring its beam touches; a lit loose light only by one standing in that light's glow. What it sees it
// goes for in R2's order (the shard, then food, nearest first). A light it can't see doesn't exist to it. So: turn before
// you open; the beam snuffs the nightshades it falls on but must not touch a hungry one; and a gap in the ring is made by
// pulling a sleeping light lit and leaving it by the ring, so the nearest hungry one leaves its path to eat.
//
// Goal: touch the post, and come back to her at the board's edge. Lost: a hungry one reaches him, his third warmth mark,
// or the beacon goes out; the round again. Nothing here is ruled but the one rule above; every number is a dial.

import { BEACON_BOARD as BB } from "./p3-beacon-board.js";

export interface P {
  x: number;
  y: number;
}

/** Every number that sets the feel, in one place (overridable from the page: ?p3=key:val, dots for nested keys). */
export const P3R1 = {
  title: "The gathering",
  /** Where things are (the board's run 1): the post, Solenne on the camp road, and where he starts. */
  post: { x: 0, y: 0 },
  her: { x: BB.run1.her[0], y: BB.run1.her[1] },
  start: { x: BB.run1.rook[0], y: BB.run1.rook[1] },
  /**
   * The beacon: level 0 to 100 at the start, its fall a tick, and its glow's radius at level 0 and 100 (tiles; the
   * board's low and high). Out at 0. The board starts run 1 at glow 16.
   */
  beacon: { level: (100 * (BB.run1.glow - BB.glow.low)) / (BB.glow.high - BB.glow.low), burn: 0.22, low: BB.glow.low, high: BB.glow.high },
  /** The full ones' size (tiles across); where they lie is the board's. They sense nothing while it burns. */
  full: { size: 5 },
  /**
   * The hungry ones: how many (the board draws 4; the card says the ring has no fixed gaps), their body across (tiles),
   * how far inside the glow's edge they walk (the board's 3), their speed on the
   * ring and off it (tiles a tick), how much faster each meal makes them, how fast they turn (degrees a tick), how near
   * to facing a thing they must be before they move toward it (degrees), and how many ticks a meal takes.
   */
  hungry: { n: 10, size: 5, inside: BB.ringOffset, ring: 0.32, chase: 0.55, meal: 0.12, turn: 40, move: 35, eat: 10 },
  /** The lantern: its beam's length (tiles), and how fast a pulled light comes along it (tiles a tick). */
  lantern: { reach: 8, pull: 2 },
  /** A lit loose light's glow (tiles). */
  glow: 2.5,
  /**
   * The nightshades: how many, how near (tiles) they must be to come for him while he is dark, their step (tiles a
   * tick), ticks holding him for a mark, and ticks before one the beam snuffed comes back somewhere dark.
   */
  shades: { n: 6, reach: 6, step: 0.5, hold: 4, back: 30 },
  warmth: 3,
  /** Ticks the lost round's close shows before the round again. */
  close: 4,
};

/** The sleeping lights: the plant first (in the slot in front of the ring), then the bait and the spare. */
export const P3R1_WISPS: P[] = BB.run1.wisps.map(([x, y]) => ({ x, y }));
/** The nightshades' places to stand when they aren't coming for him: in the board's run 1 zone, either side of the camp road. */
const SHADE_HOMES: P[] = [{ x: -6, y: -31 }, { x: 7, y: -28 }, { x: -12, y: -22 }, { x: 10, y: -21 }, { x: -16, y: -33 }, { x: 15, y: -32 }];

const F = BB.frame;
const at = (x: number, y: number) => BB.rows[Math.round(y) - F.y0]?.[Math.round(x) - F.x0] ?? "o";
/** Solid to walk: wreckage, the post, the canal, off the board. */
export const wall = (x: number, y: number) => "oP~".includes(at(x, y));
/** Stops light (the beam, a line of sight): wreckage and the post; light crosses the water. */
export const blocks = (x: number, y: number) => "oP".includes(at(x, y));
/** The board's ground letter at a tile (for drawing). */
export const ground = at;

export type Lose = "swept" | "warmth" | "out";
export interface Hungry {
  id: number;
  x: number;
  y: number;
  /** Facing, radians. */
  face: number;
  /** Its place on the ring (radians), while it walks it. */
  ang: number;
  /** What it is doing: walking the ring, going for the shard (him), going for food (a light's id), eating, or going back. */
  mode: "ring" | "shard" | "food" | "eat" | "back";
  food: number;
  eaten: number;
  until: number;
}
export interface Shade {
  id: number;
  x: number;
  y: number;
  home: P;
  on: boolean;
  grip: number;
  gone: number;
}
export interface LooseLight {
  id: number;
  x: number;
  y: number;
  /** Asleep (unseen, as found), lit (pulled: it glows and is food), eaten. */
  state: "asleep" | "lit" | "eaten";
  /** Being pulled along the beam now. */
  pulled: boolean;
}
export interface P3R1State {
  tick: number;
  rook: P;
  /** Where he is walking to, a step a tick (null: standing). */
  path: P[];
  /** The way he faces: one of the eight. */
  face: P;
  open: boolean;
  /** The light his pull has, if any. */
  pull: number | null;
  warmth: number;
  level: number;
  touched: boolean;
  hungry: Hungry[];
  full: P[];
  shades: Shade[];
  lights: LooseLight[];
  won: number;
  lost: { why: Lose; at: number } | null;
  /** Things that happened this tick, for the page's sounds and tells. */
  events: string[];
  tries: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);

const FULL: P[] = BB.full.map(([x, y]) => ({ x, y }));
const FULL_R = Math.max(...FULL.map((f) => Math.hypot(f.x, f.y)));
/** The glow's radius at a level. */
export function glowR(level: number) {
  const B = P3R1.beacon;
  return level <= 0 ? 0 : B.low + ((B.high - B.low) * Math.min(100, level)) / 100;
}
/** The ring's radius: the hungry ones walk this far from the post. */
export function ringR(level: number) {
  return Math.max(FULL_R + P3R1.full.size / 2 + P3R1.hungry.size / 2, glowR(level) - P3R1.hungry.inside);
}

/** The beam's tiles from where he stands, the way he faces: wreckage stops it. His own tile is not in it. */
export function beamTiles(from: P, face: P, reach = P3R1.lantern.reach): P[] {
  const out: P[] = [];
  if (!face.x && !face.y) return out;
  for (let k = 1; k <= reach; k++) {
    const q = { x: from.x + face.x * k, y: from.y + face.y * k };
    if (blocks(q.x, q.y)) break;
    if (face.x && face.y && blocks(from.x + face.x * k, from.y + face.y * (k - 1)) && blocks(from.x + face.x * (k - 1), from.y + face.y * k)) break;
    out.push(q);
  }
  return out;
}

/** Whether a line of sight between two points is clear of wreckage. */
export function clear(a: P, b: P) {
  const n = Math.ceil(dist(a, b) * 2);
  for (let i = 1; i < n; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / n), y = Math.round(a.y + ((b.y - a.y) * i) / n);
    if (blocks(x, y)) return false;
  }
  return true;
}

/** A walk path (8-way, no corner cutting) from a tile to a tile; [] if none. */
export function walkPath(from: P, to: P): P[] {
  const w = F.x1 - F.x0 + 1, h = F.y1 - F.y0 + 1, ix = (x: number, y: number) => (y - F.y0) * w + (x - F.x0);
  if (wall(to.x, to.y)) return [];
  const prev = new Int32Array(w * h).fill(-1), q = [ix(from.x, from.y)];
  prev[q[0]!] = q[0]!;
  for (let i = 0; i < q.length; i++) {
    const c = q[i]!, cx = (c % w) + F.x0, cy = ((c / w) | 0) + F.y0;
    if (cx === to.x && cy === to.y) break;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const) {
      const nx = cx + dx, ny = cy + dy, n = ix(nx, ny);
      if (nx < F.x0 || ny < F.y0 || nx > F.x1 || ny > F.y1 || wall(nx, ny) || prev[n] !== -1) continue;
      if (dx && dy && (wall(cx + dx, cy) || wall(cx, cy + dy))) continue;
      prev[n] = c;
      q.push(n);
    }
  }
  const end = ix(to.x, to.y);
  if (prev[end] === -1) return [];
  const out: P[] = [];
  for (let c = end; c !== ix(from.x, from.y); c = prev[c]!) out.unshift({ x: (c % w) + F.x0, y: ((c / w) | 0) + F.y0 });
  return out;
}

export function newState(tries = 0): P3R1State {
  const R = P3R1, post = R.post;
  const full = FULL.map((f) => ({ ...f }));
  const r = ringR(R.beacon.level);
  const hungry: Hungry[] = Array.from({ length: R.hungry.n }, (_, i) => {
    const ang = rad(R.hungry.n === BB.hungryStart.length ? BB.hungryStart[i]! : 90 + (360 / R.hungry.n) * i);
    return { id: i, x: post.x + Math.cos(ang) * r, y: post.y + Math.sin(ang) * r, face: ang + Math.PI / 2, ang, mode: "ring", food: -1, eaten: 0, until: 0 };
  });
  return {
    tick: 0,
    rook: { ...R.start },
    path: [],
    face: { x: 0, y: 1 },
    open: false,
    pull: null,
    warmth: R.warmth,
    level: R.beacon.level,
    touched: false,
    hungry,
    full,
    shades: SHADE_HOMES.slice(0, R.shades.n).map((h, i) => ({ id: i, x: h.x, y: h.y, home: h, on: false, grip: 0, gone: 0 })),
    lights: P3R1_WISPS.map((p, i) => ({ id: i, x: p.x, y: p.y, state: "asleep", pulled: false })),
    won: -1,
    lost: null,
    events: [],
    tries,
  };
}

/** What the player can ask for. */
export type P3R1Cmd =
  | { t: "walk"; to: P }
  | { t: "face"; to: P }
  | { t: "open"; on: boolean }
  | { t: "pull"; light: number }
  | { t: "stop" };

const FACES: P[] = [{ x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 }];
/** The nearest of the eight ways from one tile toward another. */
export function face8(from: P, to: P): P | null {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (!dx && !dy) return null;
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return { x: Math.round(Math.cos((a * Math.PI) / 4)) + 0, y: Math.round(Math.sin((a * Math.PI) / 4)) + 0 };
}
export { FACES };

/** Apply a command (between ticks). */
export function command(s: P3R1State, c: P3R1Cmd) {
  if (s.lost || s.won >= 0) return;
  if (c.t === "walk") {
    if (wall(c.to.x, c.to.y)) return;
    s.path = walkPath(s.rook, c.to);
    // Shut, walk (G9): never two at once.
    if (s.path.length && s.open) (s.open = false), s.events.push("shut");
    s.pull = null;
  } else if (c.t === "stop") s.path = [];
  else if (c.t === "face") {
    if (s.path.length) return;
    const f = face8(s.rook, c.to);
    if (!f || (f.x === s.face.x && f.y === s.face.y)) return;
    s.face = f;
    // A turn shuts the lantern (aiming is done shut, standing).
    if (s.open) (s.open = false), s.events.push("shut");
    s.pull = null;
  } else if (c.t === "open") {
    if (s.open === c.on) return;
    // Stand, then open: opening stops the walk.
    if (c.on) s.path = [];
    s.open = c.on;
    s.events.push(c.on ? "open" : "shut");
    if (!c.on) s.pull = null;
  } else if (c.t === "pull") {
    const l = s.lights[c.light];
    if (!l || l.state === "eaten" || !s.open || s.path.length) return;
    if (!beamTiles(s.rook, s.face).some((q) => q.x === Math.round(l.x) && q.y === Math.round(l.y))) return;
    s.pull = l.id;
  }
}

/** Is a point lit (for the nightshades): the beacon's glow, a lit loose light's glow, or the beam while open. */
export function lit(s: P3R1State, p: P) {
  if (dist(p, P3R1.post) <= glowR(s.level)) return true;
  if (s.lights.some((l) => l.state === "lit" && dist(l, p) <= P3R1.glow)) return true;
  if (s.open && beamTiles(s.rook, s.face).some((q) => Math.abs(q.x - p.x) <= 0.6 && Math.abs(q.y - p.y) <= 0.6)) return true;
  return false;
}

/** He is dark: outside the beacon's glow and every lit light's glow (the beam doesn't light his own tile). */
export function dark(s: P3R1State) {
  const p = s.rook;
  return dist(p, P3R1.post) > glowR(s.level) && !s.lights.some((l) => l.state === "lit" && dist(l, p) <= P3R1.glow);
}

/** Does his open beam touch this hungry one's body. */
function beamOn(s: P3R1State, h: P) {
  if (!s.open) return false;
  const r = P3R1.hungry.size / 2;
  return beamTiles(s.rook, s.face).some((q) => dist(q, h) <= r + 0.3);
}

/** Turn toward an angle by at most the turn rate; how far off it still is after. */
function turnTo(h: Hungry, want: number) {
  const T = rad(P3R1.hungry.turn), d = wrap(want - h.face);
  h.face = wrap(h.face + Math.max(-T, Math.min(T, d)));
  return Math.abs(wrap(want - h.face));
}

/** Move a hungry one toward a point: it turns on the spot first, and moves only once it faces it (R3). */
function goTo(h: Hungry, to: P, speed: number) {
  const want = Math.atan2(to.y - h.y, to.x - h.x), off = turnTo(h, want), d = dist(h, to);
  if (off > rad(P3R1.hungry.move) || d < 0.01) return d;
  const k = Math.min(speed, d), nx = h.x + Math.cos(h.face) * k, ny = h.y + Math.sin(h.face) * k;
  // Wreckage and water stop it (its middle can't stand on them): it slides along, or waits.
  if (!wall(nx, ny)) (h.x = nx), (h.y = ny);
  else if (!wall(nx, h.y)) h.x = nx;
  else if (!wall(h.x, ny)) h.y = ny;
  return dist(h, to);
}

/** One tick. */
export function step(s: P3R1State) {
  s.events = [];
  if (s.lost) {
    return;
  }
  if (s.won >= 0) return;
  const R = P3R1, H = R.hungry, post = R.post;
  s.tick++;
  // His walk: a tile a tick.
  if (s.path.length) {
    const n = s.path.shift()!;
    const f = face8(s.rook, n);
    if (f) s.face = f;
    s.rook = n;
  }
  // The beacon burns down.
  s.level = Math.max(0, s.level - R.beacon.burn);
  if (s.level <= 0) return lose(s, "out");
  // The pull: the light comes along the beam to his feet, and lies lit there when it arrives.
  if (s.pull !== null) {
    const l = s.lights[s.pull]!, beam = beamTiles(s.rook, s.face);
    if (!s.open || l.state === "eaten" || !beam.some((q) => dist(q, l) <= 0.75) && dist(l, s.rook) > 0.75) s.pull = null;
    else {
      if (l.state === "asleep") (l.state = "lit"), s.events.push("wake");
      l.pulled = true;
      const d = dist(l, s.rook), k = Math.min(R.lantern.pull, d);
      if (d > 0) (l.x += ((s.rook.x - l.x) / d) * k), (l.y += ((s.rook.y - l.y) / d) * k);
      if (dist(l, s.rook) < 0.01) (l.x = s.rook.x), (l.y = s.rook.y), (l.pulled = false), (s.pull = null), s.events.push("rest");
    }
  }
  for (const l of s.lights) if (l.pulled && s.pull !== l.id) l.pulled = false;
  // Touching the post: standing on one of the four tiles beside it.
  if (!s.touched && BB.run1.touch.some(([x, y]) => s.rook.x === x && s.rook.y === y)) (s.touched = true), s.events.push("touch");
  // The hungry ones.
  const ring = ringR(s.level);
  for (const h of s.hungry) {
    const speed = H.chase + H.meal * h.eaten;
    // What it sees: his beam on it (the shard), else a lit loose light whose glow it stands in (food, nearest first).
    const seesShard = beamOn(s, h);
    const food = s.lights.filter((l) => l.state === "lit" && !l.pulled && dist(l, h) <= R.glow + H.size / 2).sort((a, b) => dist(a, h) - dist(b, h))[0];
    if (seesShard && h.mode !== "eat") {
      if (h.mode !== "shard") s.events.push(`turn:${h.id}`);
      h.mode = "shard";
    } else if (h.mode === "shard" && !s.open) {
      // It can't see him any more: food it stands in, else back to the ring.
      h.mode = food ? "food" : "back";
      h.food = food ? food.id : -1;
    } else if ((h.mode === "ring" || h.mode === "back") && food) {
      h.mode = "food";
      h.food = food.id;
      s.events.push(`turn:${h.id}`);
    }
    if (h.mode === "shard") {
      // It comes for him while it can see him; it reaches him only by getting there (the sweep below).
      goTo(h, s.rook, speed);
    } else if (h.mode === "food") {
      const l = s.lights[h.food];
      if (!l || l.state !== "lit") h.mode = "back";
      else if (goTo(h, l, speed) <= H.size / 2) (h.mode = "eat"), (h.until = s.tick + H.eat), s.events.push(`eat:${h.id}`);
    } else if (h.mode === "eat") {
      if (s.tick >= h.until) {
        const l = s.lights[h.food];
        if (l) l.state = "eaten";
        h.eaten++;
        h.mode = "back";
      }
    } else if (h.mode === "back") {
      const a = Math.atan2(h.y - post.y, h.x - post.x), to = { x: post.x + Math.cos(a) * ring, y: post.y + Math.sin(a) * ring };
      if (goTo(h, to, speed) < 0.4) (h.mode = "ring"), (h.ang = a);
    } else {
      // Walking the ring, clockwise; the ring walks in and out with the glow.
      h.ang += H.ring / Math.max(1, ring);
      const to = { x: post.x + Math.cos(h.ang) * ring, y: post.y + Math.sin(h.ang) * ring };
      h.face = Math.atan2(to.y - h.y, to.x - h.x);
      h.x = to.x;
      h.y = to.y;
    }
    // A body 5 across sweeps him if he is in it.
    if (dist(h, s.rook) <= H.size / 2) return lose(s, "swept");
  }
  // The nightshades: dark ground only. Lit, they are snuffed and come back later somewhere dark.
  const isDark = dark(s);
  for (const sh of s.shades) {
    if (sh.gone > 0) {
      if (s.tick >= sh.gone && !lit(s, sh.home)) (sh.gone = 0), (sh.x = sh.home.x), (sh.y = sh.home.y);
      continue;
    }
    if (lit(s, sh)) {
      sh.gone = s.tick + R.shades.back;
      sh.on = false;
      sh.grip = 0;
      s.events.push(`snuff:${sh.id}`);
      continue;
    }
    const d = dist(sh, s.rook);
    if (isDark && d <= R.shades.reach) {
      if (d <= 0.8) {
        sh.on = true;
        if (++sh.grip >= R.shades.hold) {
          sh.grip = 0;
          s.warmth--;
          s.events.push("mark");
          if (s.warmth <= 0) return lose(s, "warmth");
        }
      } else {
        sh.on = false;
        const k = Math.min(R.shades.step, d);
        const nx = sh.x + ((s.rook.x - sh.x) / d) * k, ny = sh.y + ((s.rook.y - sh.y) / d) * k;
        if (!lit(s, { x: nx, y: ny })) (sh.x = nx), (sh.y = ny);
      }
    } else {
      sh.on = false;
      sh.grip = 0;
      const d2 = dist(sh, sh.home);
      if (d2 > 0.1) {
        const k = Math.min(R.shades.step, d2);
        sh.x += ((sh.home.x - sh.x) / d2) * k;
        sh.y += ((sh.home.y - sh.y) / d2) * k;
      }
    }
  }
  // Back to her with the post touched: won.
  if (s.touched && dist(s.rook, R.her) <= 1.5) (s.won = s.tick), s.events.push("won");
}

function lose(s: P3R1State, why: Lose) {
  s.lost = { why, at: s.tick };
  s.path = [];
  s.open = false;
  s.events.push(`lost:${why}`);
}

/** The words a player can read (labels only; the story thread owns the lines). */
export const P3R1_WORDS = {
  title: "Run 1, the gathering",
  goal: "Touch the post, then come back to her.",
  lost: { swept: "It reached him.", warmth: "The dark took his warmth.", out: "The beacon went out." } as Record<Lose, string>,
  again: "The round again",
  won: "Back with her.",
};
