// The shrines. Each is an island with its own coastline. Only the northern half is drawn (plus the west half of the
// brazier row up to the centre tile); the south half is that drawing turned 180 degrees
// with Dawn and Dusk swapped, so neither guild ever gets the better side.
//
//   .  floor        #  shrine wall     o  boulder       ~  pool     (space) open sky
//   ≈  deep pool (a plain pull slips over it; only a water light holds)
//   *  ice (slides you the way you face)
//   B  brazier      a  Dawn wisp spawn b  Dusk wisp spawn
//   H  Bonfire hearth (floor)
//   1  Dawn start   2  Dusk start   :  rift (open sky: wisps float over, nobody walks)
//   U  high ground (one level up)   S  stairs between high ground and low
//   L  street lantern   G  lantern-lit bridge (there only while its nearest lantern burns)
//   X  open sky, drawn on purpose (a blank turns to floor in the four-way build)
//   D  bridge over a pool (with `drawbridges`, raised while its nearest pressure plate _ is held)   T  turntable spoke
import { GARDEN_PLAN, GARDEN_PLAN_FOUR, GARDEN_PLAN_THREE, gardenRows } from "./gardenPlan.js";
import { type SluicePlan, sluiceLayout, sluiceTile } from "./sluice.js";
import { GLADE_THREE, GLADE_FOUR } from "./stagBoards.js";
import { GLADE_COURSE, GLADE_ROWS, type StagCourse, type Stags } from "./stagPlan.js";
import { TIDEPOOL_FOUR, TIDEPOOL_THREE } from "./tidepoolPlan.js";
import { CASCADE_FALLS_FOUR, CASCADE_FALLS_THREE } from "./cascadeFallsPlan.js";
import { BASTION_FOUR, BASTION_THREE, BASTION_TWO } from "./oldBastionPlan.js";
import { GEODE_FOUR, GEODE_THREE, GEODE_TWO } from "./crystalSpirePlan.js";
import { SUNDIAL_COURT_FOUR, SUNDIAL_COURT_THREE, SUNDIAL_COURT_TWO } from "./sundialCourtPlan.js";
import { CASTLE_FOUR, CASTLE_THREE, CASTLE_TWO } from "./castleRisePlan.js";
import { EMBER_QUARRY_FOUR, EMBER_QUARRY_THREE } from "./emberQuarryPlan.js";
import { GLACIER_FOUR, GLACIER_THREE, GLACIER_TWO } from "./glacierPlan.js";
import { SIX_HEARTHS_DRESS, SIX_HEARTHS_ROWS } from "./sixHearthsPlan.js";
import { SIX_HEARTHS_FOUR_DRESS, SIX_HEARTHS_FOUR_ROWS } from "./sixHearthsFourPlan.js";
import { AQUEDUCT_FOUR_BRIDGES, AQUEDUCT_FOUR_PLOTS, AQUEDUCT_FOUR_ROWS } from "./aqueductCourtsFourPlan.js";

import { DYING, craterBoard, craterTiles } from "./dying.js";
import { SV_WELLS, sieveRows, svCoast, svOutline } from "./sieve.js";
import { OFFSPRING, oyCoast, oyOutline, yardRows } from "./offspring.js";
import { CAMP, CAMP_ROWS, campCoast, campOutline } from "./camp.js";
import { RUN2, RUN2_ROWS } from "./run2.js";
import { TRIAL, TRIAL_ROWS } from "./trial.js";
import { RUN1, RUN1_ROWS } from "./run1.js";
import { BORDER, BORDER_ROWS } from "./border.js";
import { MILESTONE_TILES, ROADWALK, ROADWALK_ROWS } from "./roadwalk.js";
import { BEACON, BEACON_ROWS } from "./beacon.js";
import { HOUSE, houseRows } from "./house.js";
import { CROSSING, CROSSING_ROWS } from "./crossing.js";
import { STREET_NIGHT, STREET_NIGHT_ROWS } from "./street-night.js";
import { PICKERS, PICKERS_ROWS } from "./pickers.js";
import { HUNTERS, HUNTERS_ROWS } from "./hunters.js";
import { BAZAAR, BAZAAR_ROWS } from "./bazaar.js";
import { COVERED, coveredRows } from "./town.js";
import { EDGE, EDGE_ROWS } from "./edge.js";
import { HALLS, HALLS_ROWS } from "./halls.js";
import { FALLEN, FALLEN_ROWS, onBoard as fallenAt } from "./fallen.js";
import { DAYWALK, daywalkRows, roadY, type Stretch } from "./daywalk.js";
import { RUN5, RUN5_ROWS, RUN6, RUN6_ROWS } from "./wayside.js";
import { CITY, CITY_ROWS, cityShrine } from "./city.js";
import { HUB, hubRows, hubTile } from "./hub.js";
import { LO_FRAME, LO_OVAL, RESCUE, loCoast, loFromSlip, loOutline, lowOneRows } from "./rescue.js";
import { SHIP, SHIP_DECK, SHIP_FRAME, shipRows } from "./shiphome.js";
import { KF_FAR, KF_OVAL, KF_LOBES, kfCoast, kfOutline, kiteFellRows } from "./kitefell.js";
import { TIDEPOOL, TP_FRAME, tidepoolRows, tpCoast, tpOutline, tpTiles } from "./tidepool.js";
import { COVE, CV_FRAME, CV_ISLE, coveFlats, coveRows, cvCoast, cvFromBrazier, cvOutline } from "./cove.js";
import { HS_CENTRE, HS_FAR, HS_LOBES, horseshoeRows, hsCoast, hsOval } from "./horseshoe.js";
import { type FrostfirePlan } from "./frostfire.js";
import { cheb, Board, DIRS, Mover, Tile, pt, type Pt } from "./board.js";
import { MATCH_MODES, type MatchMode } from "./protocol.js";
import { mazeLayout } from "./maze.js";
import { CART_CLEAR, HARVEST, POINT_WISPS, inBand, quarterOf, railLine, railLoop, type HarvestPlan } from "./harvest.js";
/** The Dark Harvest plan counts from the centre of its square. */
const HV_C = (DARK_HARVEST.size - 1) / 2;
import { judgeAngle, layHomeMarks, layMarks, markCopies, mazeAngles, scatterAngle, stepsFrom, torchGround, type AngleMark, type AngleSpot } from "./angles.js";
import { ANGLE_MARKS } from "./angleMarks.js";
import { BONFIRE, mazePlan } from "./game.js";
import { DARK_HARVEST, DARK_HARVEST_ROWS, DARK_HARVEST_TWO_ROWS } from "./darkHarvestPlan.js";
import { LIGHTHOUSE, LIGHTHOUSE_ISLES, LIGHTHOUSE_SETS, lighthouseLayout, lighthouseSet, type LighthouseLayout } from "./lighthousePlan.js";
import { LOWGROUNDS, parseWindowId, windowRows } from "./lowgrounds.js";

/** A set piece from a shrine's model kit. */
export interface Dress {
  kit: string;
  x: number;
  y: number;
  /** Quarter turns clockwise seen from above. */
  turn?: number;
  /** A free turn in radians (three.js rotation.y), for pieces a kit's layout places; used instead of `turn`. */
  yaw?: number;
  /** Height above the ground, for a flat piece that must lie just over the floor. */
  lift?: number;
  scale?: number;
}

/** A whole board at play size, with its set pieces, if it has any, as offsets from the centre, and its stags' course if it has them. */
export interface BoardPlan {
  rows: string[];
  blowholes?: [number, number, number, number, number][];
  alcoves?: [number, number][];
  stags?: StagCourse;
  /** Hard-to-reach wisp spots (see `nookSpawns`). */
  nooks?: [number, number][];
  /** Sluice gates that stand differently from the two-guild board's. */
  sluice?: Pick<SluicePlan, "ends" | "wheel" | "top" | "channels">;
  /** Its own far-out wisps, if they differ from the two-guild board's. */
  farSpawns?: { band: [number, number]; share: number };
}

export interface ShrineDef {
  /** A story map (Parts 1 and 2): its rows are read by STORY_TILE_OF, with its props, buildings and paths. */
  story?: true;
  /** Boards drawn for three guilds and for four, each as its own map (without them, the two-guild one is turned to make four). */
  many?: { three: BoardPlan; four: BoardPlan };
  /** Set pieces to stand on the board (see Dress). */
  dress?: Dress[];
  /** House plots as [x, y, w, d] from the centre, drawn for the west half and mirrored: one house each. */
  plots?: number[][];
  id: string;
  name: string;
  blurb: string;
  rows: string[];
  /**
   * The island's shape. The drawing's outer wall is dropped, the grid gets a margin, and every
   * tile outside this outline becomes open sky. Without it the shrine is the plain rectangle.
   */
  isle?: IsleShape;
  /** Drawing-to-play scale (default MAP_SCALE). Tests use 1. */
  scale?: number;
  /** The archway rings round the brazier, innermost first (default [RING]). */
  rings?: Ring[];
  /**
   * Where wisps appear: every floor tile this far from the centre (Euclidean, in played
   * tiles), shared by all guilds and picked at random. Default SPAWN_BAND.
   */
  spawnBand?: [number, number];
  /** Wisps appear over water and sandbars in that band too, as often as on dry floor. */
  spawnWet?: boolean;
  /** The shrine's own trick, if any. */
  gimmicks?: Gimmicks;
  /** A share of wisps (0..1) that appear in a second, farther band instead. */
  /** `from`: the wisps from that id up are always far, and the rest never, in place of the share. */
  farSpawns?: { band: [number, number]; share: number; from?: number };
  /** A share of wisps (0..1) appear on these exact tiles instead (from the centre), never two on one tile at once. */
  nookSpawns?: { at: [number, number][]; share: number };
  /** Angle spots round the map's own fire (see angles.ts), one side's, turned by quarters for the rest, and the share of wisps (0..1) that come up in them. */
  homeAngles?: { marks: readonly AngleMark[]; share: number };
  /**
   * Hard-to-reach places behind walls, as offsets from the centre, that a wisp can be pulled out of from a few tiles
   * near the fire if you know them. `share` of all wisps (0..1) appear there, out of the `farSpawns` share.
   * `four` are the ones on the island for three or four guilds.
   */
  alcoves?: { spots: [number, number][]; four?: [number, number][]; share: number };
  /** Wisps appear on high ground too, not only on the floor. */
  highSpawns?: boolean;
  /** A share of wisps (0..1) appear on the market tiles (`z`) instead: the bazaars of a town. */
  marketShare?: number;
  /** The most wisps one walk-in court (a joined patch of market tiles) holds at once. */
  marketCap?: number;
  /** A share of wisps appear on pools in this band instead (of those not sent far out). */
  poolSpawns?: { band: [number, number]; share: number };
  /** The rows are the whole island, not half of a point-symmetric one (story islands). */
  full?: boolean;
  /**
   * Built for Bonfire: the fire burns only on the hearths drawn as `H`, in this order.
   * "clockwise" visits them round the island; "road" steps one hearth at a time along the
   * arms, toward the guild with the lowest score.
   */
  hearths?: "clockwise" | "road";
  /** Match types this shrine is offered for (default: all of them). */
  modes?: MatchMode[];
  /** A big Bonfire shrine: the length a Bonfire round here runs unless the host picks one. */
  bonfireSeconds?: number;
  /**
   * A four-guild board drawn as its own map: the whole grid at play size, the same from all four
   * sides. Without it the four-guild board is the two-guild one's north-west quarter turned four times.
   */
  fourRows?: string[];
  /** What differs on the four-guild board: gimmicks placed by tile (they replace the two-guild ones of the same name), its Bonfire lengths and its own set pieces. */
  /**
   * `whole`: `fourRows` is the board as drawn, not one quarter to fold four ways, so the land about the
   * routes can differ from side to side. `plots`: its houses, as [x, y, w, d] from the top-left corner.
   */
  four?: { gimmicks?: Partial<Gimmicks>; bonfireRange?: [number, number]; bonfireSeconds?: number; dress?: Dress[]; whole?: boolean; plots?: number[][] };
  /**
   * The two-guild board drawn whole, at play size, when the two sides are not each other turned round:
   * the routes match in length, but the land about them need not. `rows` is then unused.
   */
  fullRows?: string[];
  /**
   * `fullRows` draws the coast of a two-guild island that stands alone in the sky: its outline is traced from
   * the land in the drawing. `isle` is then only the shape of the four-guild island.
   */
  tracedCoast?: boolean;
  /** A shrine with its own Bonfire lengths: the shortest and longest round, in seconds (default 3 to 10 minutes). */
  bonfireRange?: [number, number];
  /** A big Bonfire shrine: how long the fire burns in one place, in ticks (default BONFIRE.hold), since the walk between hearths is long. */
  bonfireHold?: number;
  /** And how long it takes to move on, in ticks (default BONFIRE.travel). 92 + 8 is one minute a hearth. */
  bonfireTravel?: number;
  /** A big shrine: wisps per guild (default 3), and how many of them always wait by that guild's own gate. */
  wisps?: number;
  gateWisps?: number;
}

export interface Gimmicks {
  /**
   * The tide turns every this many ticks: while it comes in, a loose wisp on a pool drifts a
   * tile a tick toward the brazier; while it goes out, away from it.
   */
  tide?: number;
  /** Pools are streams running clockwise round the brazier: a loose wisp on one is carried a tile a tick. */
  current?: "swirl";
  /**
   * Sandbars (`u`): dry ground for `low` ticks, then under water for `high`, and round again, starting
   * dry. Whoever stands on one when it floods floats to the nearest dry ground. The tide never moves a wisp.
   */
  sandbars?: { low: number; high: number };
  /** Stones of fire and ice, a ring that burns and a lake that freezes (see frostfire.ts). */
  frostfire?: FrostfirePlan;
  /** Pools are linked moon ponds: a wisp flying into one comes out of its mirror image across the brazier. */
  ponds?: boolean;
  /** Rivers, each with a gate that sends it down one of two channels (see sluice.ts). */
  sluice?: SluicePlan;
  /** Vents erupt every this many ticks, flinging a wisp on one up to 6 tiles toward the brazier. */
  vents?: number;
  /**
   * Blowholes: 3x3 vents that throw whoever and whatever stands on them to a set spot. Each one blows every
   * `every` ticks and rumbles for the last `warn` of them. `at` is [vent x, vent y, landing x, landing y, phase],
   * from the centre: a vent blows on the ticks where tick % every === phase.
   */
  blowholes?: { every: number; warn: number; at: [number, number, number, number, number][] };
  /** A whole castle, drawn by castleView.ts: the high ground is a wall you can walk along. A portcullis someone held up drops once they step out. */
  castle?: boolean;
  /** Portcullises change every this many ticks: east and west gates open while north and south are shut, then the other way. */
  portcullis?: number;
  /** Side doors (`=`) in a town wall: the north one stands open for this many ticks, then the south one, never both. */
  sideDoors?: number;
  /**
   * A town with a main gate and a side door for each guild (all `=`): the main gates stand open for
   * this many ticks while the side doors are shut, then the other way round, all four quarters in step.
   */
  gateTurns?: number;
  /** Mist banks drift round the brazier, hiding wisps behind and inside them from sight. */
  mist?: boolean;
  /**
   * Lantern stags, floats on wheels, run round a track (stagPlan.ts), one for each guild, evenly spaced, and never stop. Loose wisps
   * fall in behind them, and some banked wisps come back at the end of a line.
   */
  stags?: Stags;
  /** The walled garden (gardenPlan.ts). For show only: how it is drawn, and a burst of petals from the fire now and then as a wisp is banked. */
  garden?: boolean;
  /** The inside of a split-open geode, drawn by geodeView.ts. Looks only: the mirrors play as they do anywhere. */
  geode?: boolean;
  /** The glade in the toadstool ring (the new Fairy Ring), drawn by gladeView.ts. Looks only. */
  glade?: boolean;
  /**
   * The lit circle: each wisp banked, by any guild, lights one of the ring's standing stones (LIT_STONES). When
   * all are lit there is a rush for `rush` ticks: every new wisp appears in `band` (tiles from the centre). Then the
   * stones go dark and the count starts again. `call`: loose wisps farther out than the band also fly in as the rush
   * begins.
   */
  circle?: { rush: number; band: [number, number]; call?: boolean };
  /** Pressure plates (`_`): someone standing on one opens the shortcut gates (`=`) in its quarter. */
  plates?: boolean;
  /** With `plates`: a slab need only be stepped on, and its gates then stay open this many ticks after the last foot leaves it. */
  plateHold?: number;
  /**
   * With `plateHold`: the four ways into the ring round the fire, `ring` tiles out and `half` tiles to each side of the
   * middle. While a corner is open, stone stands in the two ways in beside it (never on anyone, or on a wisp).
   */
  plateShuts?: { ring: number; half: number };
  /** Drawbridges (`D`): each span is raised (lava) while someone stands on its nearest pressure plate (`_`). */
  drawbridges?: boolean;
  /** Thin ice: every ice tile cracks a little each time someone steps onto it, breaks to water once they step off the last time, and freezes back later. */
  thinIce?: boolean;
  /** Dark Harvest: light bands in an X, dark quarters, braziers to bank at and the Harvest Cart on its rails (see harvest.ts). */
  harvest?: HarvestPlan;
  /** A town wall round the board: its corners, in tiles from the centre. */
  townWall?: [number, number][];
  /**
   * The ice cutters' floe, drawn whole by floeView.ts: high ice shelves with ice slides down to a frozen pool. Its ice is
   * fast: anyone on it slides `glide` tiles a tick (a run is two).
   */
  floe?: { glide: number };
  /** Lanterns (`L`) light when a wisp passes beside them; each lantern-lit bridge (`G`) is only there while its nearest lantern burns. */
  lanterns?: boolean;
  /**
   * The Great Wheel (`T` spokes at all eight points): four spokes in a cross are down at a time. Every
   * this many ticks the wheel swings an eighth of a turn and carries whoever stands on a spoke.
   */
  turntable?: number;
  /**
   * Gatehouses round the Great Wheel: one at each of the four main landings (west, east, north, south), this
   * many tiles from the centre. Each is two towers with a doorway between: you walk through, and the
   * towers block sight.
   */
  gatehouses?: number;
  /**
   * Steam vents: each puffs a cloud of radius `r` for `on` ticks out of every `period`, one after
   * another. Steam hides what's inside it, like mist. `at` is each vent's place from the centre; the
   * other guilds' vents are these turned round.
   */
  steam?: { period: number; on: number; r: number; at: [number, number][]; at4?: [number, number][] };
  /** A hedge maze: its walls are hedges, and (on screen) you see only what you have a clear line to. */
  maze?: boolean;
  /** Teleport stones (`O`), in pairs: [x, y, x, y] in board tiles. Whoever or whatever comes to rest on one is at the other. */
  stones?: number[][];
  /** One-way teleporters (`O`): [x, y, to x, to y] in board tiles. Whoever or whatever comes to rest on the first is at the second. */
  portals?: number[][];
  /** Escape teleporters (`O`): [x, y] in board tiles. A gatherer or defender who steps onto one is back at their own home. */
  escapes?: number[][];
  /** Groves: [fist x, fist y, prize x, prize y] in tiles from the centre. A fist guards each grove's timed power-up. */
  groves?: number[][];
  /**
   * Day and night: the round alternates `day` ticks of daylight and `night` ticks of dark, starting in
   * daylight. At night only the hearths and a guild's own lamp posts are lit ground.
   */
  nightfall?: { day: number; night: number };
  /**
   * Lamp posts (`L`): by day, a guild standing alone beside one for `hold` ticks takes it. At night it
   * lights the ground within `r` tiles for that guild only.
   */
  lampPosts?: { r: number; hold: number };
  /**
   * Ember gusts: every `every` ticks the next hearth round blows down its lane to the middle, over the
   * lane tiles from `from` to `from + len` steps out. Whoever stands there is knocked back down the lane.
   */
  gusts?: { every: number; from: number; len: number };
  /**
   * Caravans that work the outer road by day and can be ridden. `route`: the road's turning points, from
   * the centre, in order round the loop; `stops`: which of them a caravan stands at for `wait` ticks, to let
   * riders on and off (only `pause` ticks when nobody is standing there to board). There are two, half the stops apart: each drives half the road in a day (`speed`
   * tiles a tick), stands at its last stop for the night lighting `light` tiles round it, and goes back at dawn.
   */
  caravan?: { route: number[][]; stops: number[]; speed: number; wait: number; pause: number; light: number };
  /**
   * A sundial: two shadows, opposite each other, run from the archways to the coast and swing an
   * eighth of a turn every this many ticks. A wisp can't be pulled into a shadow; walkers cross freely.
   */
  sundial?: number;
  /** Sun glyph bands every this many wisp moves out along the way in; a wisp left on one is relayed this many tiles less 2. */
  glyphs?: number;
}

/** Default spawn band: from just past the archways to a couple of pulls out. */
export const SPAWN_BAND: [number, number] = [6, 10];

export interface IsleShape {
  /** Radius along the axes, in tiles from the centre. */
  radius: number;
  /** 2 = round, higher = squarer. */
  squareness: number;
  /** How deep the small coves bite in, as a fraction of the radius. */
  coves: number;
  /** How far the small headlands push out. */
  heads: number;
  seed: number;
  /** Stretch along x and y before turning: an oval, a long strip. */
  stretch?: [number, number];
  /** Turn the whole shape (radians, clockwise on screen). */
  turn?: number;
  /**
   * Big shape-defining waves: [k, amount, phase]. k must be even so the shape is the same
   * turned 180 degrees. k=2 pinches into an hourglass, 4 makes a clover or a cross, 6 a star.
   */
  waves?: [number, number, number][];
  /** Tentacle arms that curl out from the core. They needn't be symmetric. */
  arms?: Arm[];
  /** Bridges between arms. */
  links?: Link[];
}

/**
 * A curling arm of land. It starts inside the core at angle `from` and runs `length` tiles
 * outward, turning `curl` radians as it goes (most of the turn near the tip), narrowing from
 * width[0] to width[1] (half-widths, in tiles). `wiggle` adds a sideways wave.
 */
export interface Arm {
  from: number;
  length: number;
  curl: number;
  width: [number, number];
  wiggle?: number;
  /** Side routes that leave this arm and rejoin it further out. */
  forks?: Fork[];
  /** Clutter scale on this arm (default 1; 0 keeps it clear, for a place to walk). */
  clutter?: number;
}

/**
 * A second route along an arm: it leaves at `from` and rejoins at `to` (0 = arm root, 1 = tip),
 * bowing out `bend` tiles to one side (negative for the other), with half-width `width`.
 * `clutter` scales the boulders, walls and ice on it (1 = like the arm).
 */
export interface Fork {
  from: number;
  to: number;
  bend: number;
  width: number;
  clutter: number;
}

/** A bridge between two arms: from arm a at ta to arm b at tb, bowing out `bend` tiles. */
export interface Link {
  a: number;
  ta: number;
  b: number;
  tb: number;
  bend: number;
  width: number;
  clutter: number;
}

export interface ArmSample {
  x: number;
  y: number;
  /** Half-width here. */
  w: number;
  /** How cluttered this stretch is (1 = normal). */
  c: number;
}

const armCache = new WeakMap<IsleShape, ArmSample[]>();

function armPoint(s: IsleShape, arm: Arm, t: number): { x: number; y: number; w: number } {
  const r = isleRadius(s, arm.from) * 0.6 + arm.length * t;
  const th = arm.from + arm.curl * t * t + Math.sin(t * Math.PI * 3) * (arm.wiggle ?? 0) * t;
  return { x: Math.cos(th) * r, y: Math.sin(th) * r, w: arm.width[0] + (arm.width[1] - arm.width[0]) * t };
}

/** A bowed path from p to q (quadratic curve whose middle sits `bend` tiles off the line). */
function bowed(p: { x: number; y: number }, q: { x: number; y: number }, bend: number, width: number, c: number): ArmSample[] {
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
  const cx = (p.x + q.x) / 2 - (dy / len) * bend * 2, cy = (p.y + q.y) / 2 + (dx / len) * bend * 2;
  const n = Math.ceil((len + Math.abs(bend) * 2) * 2);
  const out: ArmSample[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push({ x: u * u * p.x + 2 * u * t * cx + t * t * q.x, y: u * u * p.y + 2 * u * t * cy + t * t * q.y, w: width, c });
  }
  return out;
}

/** Points along every arm, fork and bridge, half a tile apart, with the half-width there. */
export function armSamples(s: IsleShape): ArmSample[] {
  const hit = armCache.get(s);
  if (hit) return hit;
  const out: ArmSample[] = [];
  for (const arm of s.arms ?? []) {
    const n = Math.ceil(arm.length * 2);
    for (let i = 0; i <= n; i++) out.push({ ...armPoint(s, arm, i / n), c: arm.clutter ?? 1 });
    for (const f of arm.forks ?? []) out.push(...bowed(armPoint(s, arm, f.from), armPoint(s, arm, f.to), f.bend, f.width, f.clutter));
  }
  for (const l of s.links ?? []) {
    const a = s.arms?.[l.a], b = s.arms?.[l.b];
    if (a && b) out.push(...bowed(armPoint(s, a, l.ta), armPoint(s, b, l.tb), l.bend, l.width, l.clutter));
  }
  armCache.set(s, out);
  return out;
}

/** How far outside the land (dx, dy) is, in tiles: negative on land. Core and arms together. */
export function coastDepth(s: IsleShape, dx: number, dy: number, core = (a: number) => isleRadius(s, a)): number {
  let d = Math.hypot(dx, dy) - core(Math.atan2(dy, dx));
  for (const p of armSamples(s)) d = Math.min(d, Math.hypot(dx - p.x, dy - p.y) - p.w);
  return d;
}

/** How far the land reaches from the centre along x or y. */
function landReach(s: IsleShape, core = (a: number) => isleRadius(s, a)): number {
  let reach = 0;
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * Math.PI * 2, r = core(a);
    reach = Math.max(reach, Math.abs(Math.cos(a) * r), Math.abs(Math.sin(a) * r));
  }
  for (const p of armSamples(s)) reach = Math.max(reach, Math.abs(p.x) + p.w, Math.abs(p.y) + p.w);
  return reach;
}

/** How much bigger the played island is than its drawing. */
export const MAP_SCALE = 1.5;

/**
 * How a ring of archways is laid out. Each is described along one side (t runs from -R to R,
 * corners at the ends) and the other three sides are that side turned 90 degrees, so every
 * style is fair to two or four guilds.
 *
 *   gates      pillars all round, one 3-wide arch in the middle of each side (tightest)
 *   open       the corners are open too: arches in the middle, open diagonals (loosest)
 *   diagonals  the middle of each side is walled up; only the open corners let wisps in
 *   pillared   like open, but a lone pillar stands on each corner, so nothing comes in
 *              straight down a diagonal
 *   pinwheel   pillars all round, with each side's gap pushed off centre the same way round,
 *              so no gap lines up with the one across the brazier
 *   colonnade  a pillar on every other tile: lots of 1-wide gaps, but a wisp can't cut
 *              diagonally between two pillars
 *   posts      one post each side of a narrow middle gate; everything else open
 *   circle     no archways at all: eight standing stones (the ring's marks) with open ground between
 */
export type RingStyle = "gates" | "open" | "diagonals" | "pillared" | "pinwheel" | "colonnade" | "posts" | "circle";

export interface Ring {
  /** Chebyshev distance of the pillars from the centre tile. */
  radius: number;
  style: RingStyle;
  /**
   * Deflector stones on the four diagonals at this distance from the centre, inside the ring.
   * They stop wisps and walkers but not sight, so a wisp flung at a corner of the rim glances
   * off one and slides in: most good angles are bank shots off a stone.
   */
  stones?: number;
  /** A round sheet of ice round the rim, out to this radius (the court's corners stay dry). */
  ice?: number;
  /**
   * Crystals in the court, given in one eighth and copied to all eight symmetric places. A
   * crystal is a thin mirror on its tile's diagonal ("/" or "\\" as drawn, north up): it blocks
   * walking and wisps but not sight, and a wisp that flies into it is turned off the mirror.
   */
  crystals?: { x: number; y: number; o: "/" | "\\" }[];
  /** Other tiles (by map character), given in one eighth and copied to all eight symmetric places. */
  marks?: { x: number; y: number; c: string; turns?: boolean }[];
}

/** Every court feature of a ring as offset -> map character. */
export function courtFeatures(ring: Ring): Map<string, string> {
  const out = new Map<string, string>();
  if (ring.ice) {
    const r = ring.ice, R = Math.ceil(r);
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) > 2 && Math.hypot(dx, dy) <= r) out.set(`${dx},${dy}`, "*");
  }
  if (ring.stones) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) out.set(`${sx * ring.stones},${sy * ring.stones}`, "o");
  for (const m of ring.marks ?? []) {
    if (m.turns) {
      // Only the four quarter turns (for pinwheel rings, which have no mirror symmetry).
      let x = m.x, y = m.y;
      for (let k = 0; k < 4; k++) {
        out.set(`${x},${y}`, m.c);
        [x, y] = [-y, x];
      }
      continue;
    }
    for (const [x, y] of [[m.x, m.y], [m.y, m.x]] as const)
      for (const sx of [1, -1]) for (const sy of [1, -1]) out.set(`${x * sx},${y * sy}`, m.c);
  }
  for (const c of ring.crystals ?? [])
    for (const swap of [false, true])
      for (const sx of [1, -1])
        for (const sy of [1, -1]) {
          const x = (swap ? c.y : c.x) * sx, y = (swap ? c.x : c.y) * sy;
          // A mirror flipped on one axis turns into the other diagonal; swapping x and y keeps it.
          const o = sx * sy < 0 ? (c.o === "/" ? "\\" : "/") : c.o;
          out.set(`${x},${y}`, o);
        }
  return out;
}

/**
 * The lit circle's standing stones, as offsets from the centre, in the order they light: clockwise from just east
 * of north. The ring's `marks` put a boulder on each.
 */
export const LIT_STONES: readonly [number, number][] = [[2, -5], [5, -2], [5, 2], [2, 5], [-2, 5], [-5, 2], [-5, -2], [-2, -5]];

export const RING: Ring = { radius: 5, style: "gates" };

/** One line for the lobby on how a shrine's archways play. */
export const RING_NOTES: Record<RingStyle, string> = {
  gates: "Archways: closed corners, one gate per side. Hard to score.",
  open: "Archways: open corners and open gates. Easy to score.",
  diagonals: "Archways: the gates are walled up; wisps come in at the corners.",
  pillared: "Archways: open corners, but a pillar stops straight diagonal shots.",
  pinwheel: "Archways: every gate is off-centre, so nothing lines up across the brazier.",
  colonnade: "Archways: a pillar on every other tile. Lots of narrow ways in.",
  posts: "Archways: a post each side of every gate, wide open corners.",
  circle: "No archways: eight standing stones with open ground between. Easy to score.",
};

/** The lobby line for a shrine's archways (outer ring first when there are two). */
export function ringNote(rings: Ring[]): string {
  if (rings.length > 1) return "Two rings of archways: in through a gate, round the court, in at a corner. Very hard to score.";
  if (!rings[0]) return "";
  const r = rings[0];
  const extra = r.stones ? " Stones by the brazier turn wisps in off the corners." : r.crystals ? " Pull a wisp into a crystal mirror and it flies off at right angles, straight on." : r.ice ? " The brazier stands on a round sheet of ice: let go of a wisp on it and it skates on; step on it and so do you." : "";
  return RING_NOTES[r.style] + extra;
}

/** Is tile t along a side (t from -R to R, centre 0) a pillar? */
function ringPillar(style: RingStyle, R: number, t: number): boolean {
  const a = Math.abs(t);
  switch (style) {
    case "gates":
      return a >= 2;
    case "open":
      return a >= 2 && a <= R - 2;
    case "diagonals":
      return a <= R - 2;
    case "pillared":
      return (a >= 2 && a <= R - 2) || a === R;
    case "pinwheel":
      return t < 1 || t > 3;
    case "colonnade":
      return a >= 2 && a % 2 === 0;
    case "posts":
      return a === 1;
    case "circle":
      return false;
  }
}

/** The pillar tiles of a ring, as offsets from the centre, each once. */
export function ringWalls(ring: Ring): Pt[] {
  const R = ring.radius;
  const seen = new Set<string>();
  const out: Pt[] = [];
  for (let t = -R; t <= R; t++) {
    if (!ringPillar(ring.style, R, t)) continue;
    let x = t, y = -R;
    for (let k = 0; k < 4; k++) {
      const key = `${x},${y}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(pt(x, y));
      }
      [x, y] = [-y, x];
    }
  }
  return out;
}

/** Story places: solid things drawn as themselves. Multi-tile ones are one block of their letter. */
export type PropKind = "fence" | "post" | "bench" | "barrel" | "woodpile" | "flowerbed" | "shrine-wall" | "tree" | "lamp" | "basin" | "statue" | "lookout" | "rail" | "falls" | "skiff" | "shrine" | "stall" | "hesta-house" | "chair" | "kindling"
  | "maudie-house" | "moth-house" | "mabry-house" | "orrin-house" | "nell-house" | "sefa-house" | "wick-house" | "offering" | "mooring" | "boat" | "path-lamp" | "ladder"
  | "beehive" | "garden-plot" | "mat-rack" | "baskets" | "wheelbarrow" | "pane-crate" | "cargo-crates" | "streamer" | "streamer-blue" | "kes-house" | "wind-vane" | "bent-tree" | "referee-stand"
  | "cold-brazier" | "low-lamp" | "low-house" | "ship-figure" | "yard-solid";
export const PROP_CHARS: Record<string, PropKind> = {
  F: "fence", Y: "post", N: "bench", U: "barrel", P: "woodpile", L: "flowerbed", W: "shrine-wall", T: "tree", A: "lamp", Q: "basin", Z: "statue", J: "lookout", E: "rail", V: "falls", K: "skiff", S: "shrine", O: "stall", R: "hesta-house", C: "chair", G: "kindling",
  // The horseshoe island's houses, the Offering stone, and the one boat at its mooring.
  M: "maudie-house", D: "moth-house", g: "mabry-house", I: "orrin-house", e: "nell-house", f: "sefa-house", X: "wick-house", h: "offering", i: "mooring", j: "boat", v: "falls",
  // The lake path's lamp posts, and the lamp trimmer's ladder against one.
  l: "path-lamp", k: "ladder",
  // The yards: hives, garden plots (3x2, walkable), a mat rack (2x1), baskets, a barrow, crates.
  // Kite Fell's streamers: storm violet, and one in Rosalind's blue.
  u: "streamer", y: "streamer-blue",
  // And its own models: Kes's house, the wind vanes, the bent trees, and Lumi's referee stand (open ground: she stands on it).
  "5": "kes-house", "6": "wind-vane", "7": "bent-tree", "8": "referee-stand",
  // The low one (run 9): its own brazier, cold, its path lamps and its houses. All are drawn by the run (rescue-dress.ts).
  "9": "cold-brazier", "0": "low-lamp", "?": "low-house",
  // The ship home (run 10) once had its figure on the deck here; he now stands in the prow, off the map (shiphome.ts SHIP.figure).
  "$": "ship-figure",
  // The crew's yard (the offspring fight): solid ground the yard's own dress draws (walls, carts, the cage).
  "!": "yard-solid",
  q: "beehive", p: "garden-plot", m: "mat-rack", s: "baskets", w: "wheelbarrow", n: "pane-crate", r: "cargo-crates",
};
/** Story places: open ground drawn differently (a worn path, a landing's planks, a terrace's flags). */
export const GROUND_CHARS: Record<string, "path" | "planks" | "terrace"> = { ",": "path", ";": "planks", ":": "terrace" };

export interface Shrine {
  /** Angle spots: places a share of wisps come up in that the right place by a torch can pull from (see angles.ts). */
  angles?: AngleSpot[];
  /** Angle spots round a small map's own fire. They are its far field, in every mode. */
  homeAngles?: AngleSpot[];
  id: string;
  /** A maze redrawn from a seed (`shrineFor` with a seed) carries it; the map as first drawn has none. */
  seed?: number;
  name: string;
  blurb: string;
  board: Board;
  /** Story: a house on the island (Rook's), drawn as a building over its tiles, which nobody walks through. Door on the east side. */
  house?: { x: number; y: number; w: number; h: number };
  /** Story places: things to walk round (solid tiles, drawn as themselves), and worn-path tiles to draw on the grass. */
  props?: { kind: PropKind; x: number; y: number }[];
  paths?: Pt[];
  /** Story places: planks (the landing) and terrace flags, drawn over the grass. */
  ground?: { kind: "planks" | "terrace"; x: number; y: number }[];
  /** Teams this layout seats: 2, or up to 4 on a four-way island. */
  teams: number;
  /** Per team: the drawn spawn marks (kept for the map's look and as a fallback). */
  wispSpawns: Pt[][];
  /** Where wisps appear, shared by every guild. */
  spawnField: Pt[];
  /** A farther-out field that a share of wisps appear in instead (empty for none). */
  farField: Pt[];
  farShare: number;
  /** If set, the wisps from this id up always spawn far, and the rest never. */
  farFrom?: number;
  /** Alcoves in the far field, and how much of the far share goes to them (0..1). */
  alcoves: Pt[];
  alcoveShare: number;
  /** If set, the far field is split into courts (joined patches) and none holds more wisps than this. */
  farCap: number;
  /** Pool tiles that a share of wisps appear on instead (empty for none). */
  poolField: Pt[];
  poolShare: number;
  starts: Pt[][];
  /** The archway rings round the brazier, innermost first. */
  rings: Ring[];
  /** Radius of the island's edge (in tiles from the centre) at angle a, where a = atan2(dy, dx). */
  outline: ((a: number) => number) | null;
  /** Signed distance from the coast at (dx, dy) from the centre, negative on land; null for no island. */
  coast: ((dx: number, dy: number) => number) | null;
  /** True when the island has arms, so its outline isn't one radius per angle. */
  arms: boolean;
  gimmicks: Gimmicks;
  /** The island's shape in played tiles (scaled), or null. */
  isle: IsleShape | null;
  /** Story places drawn from their own shape (the horseshoe): extra plateaus under the parts that stick out, in tiles from the centre. */
  lobes?: { x: number; y: number; r: number }[];
  /** Where the main plateau is hung from when that isn't the board's centre (the horseshoe's brazier is by its west rim): the middle of the land, in tiles from the centre, and the edge's distance from there at each angle. */
  core?: { x: number; y: number; outline: (a: number) => number };
  /** Story: rime here is the comet's glass (dark, an ember glow under it), not frost. */
  glass?: boolean;
  /** Story places: an oval of other ground round the brazier (Kite Fell's race ground), half-sizes in tiles; drawn from textures/floor-<id>-race.webp. */
  raceOval?: { rx: number; ry: number };
  /** Story places: wells, shafts open to the sky below (the Sieve), as offsets from the brazier and radii in tiles. */
  wells?: { x: number; y: number; r: number }[];
  /** Story places: where the lower terraces hang (radians, east is 0, south a quarter turn), to keep them clear of a landing or falls. */
  tierAngles?: number[];
  /** Story places: model turns (radians) by prop kind, or by tile as "x,y", over the usual. */
  turns?: Record<string, number>;
  /** Story places: wash lines (by their west post, "x,y") hung with small pale cloths (a baby's things). */
  smallWash?: string[];
  /** Story: the bank is a landing's slip, where a boat's lamp is filled (run 9). No brazier, dais or fire is drawn at the centre. */
  landing?: boolean;
  /** Story: no brazier at all (the crew's camp): no dais, brazier or fire is drawn, and the board's middle is plain ground. */
  noHearth?: boolean;
  /** Story: the board is a ship's deck in the sky (run 10). No island is drawn under it; the run draws the hull. */
  deck?: boolean;
  /** Story places: named islands of the sky that must be in view from here, in tiles from the centre; `drop` is how far below this one they hang. */
  far?: { x: number; y: number; r: number; drop: number }[];
  /** Story (the Cove): the tiles (by index) that the tide covers and uncovers. Open ground on this board; a round floods them (Game.setTide). */
  tidal?: number[];
  /** Bonfire hearths (drawn `H`), and how the fire moves between them; empty for random spots. */
  hearths: Pt[];
  hearthRoute: "clockwise" | "road" | null;
  modes: MatchMode[];
  /** The length a Bonfire round here runs unless the host picks one. */
  bonfireSeconds?: number;
  /** This shrine's own shortest and longest Bonfire round, in seconds, if it has them. */
  bonfireRange?: [number, number];
  /** How long the bonfire burns in one place here, in ticks (0: the usual time). */
  bonfireHold: number;
  bonfireTravel: number;
  /** Wall tiles that are crags (drawn `M`): impassable mountain between roads, by tile index. */
  crags: number[];
  /** Wall tiles that are a town's rampart (drawn `W`): the town wall itself stands on them. */
  rampart: number[];
  /** Set pieces to stand on the board, by kit name: tiles from the centre, a turn in quarter circles. */
  dress: Dress[];
  /** One house per plot, as [x, y, w, d] in board tiles. */
  plots: number[][];
  /** Wall tiles that are snowed-in gardens (drawn `N`): impassable, but open ground to look at. */
  snow: number[];
  /** Wall tiles that are walled fields (drawn `F`): impassable, drawn as open meadow. */
  fields: number[];
  /** Drawn whole (`fullRows`): the two sides match in their routes, not tile for tile. */
  lopsided: boolean;
  /** The most guilds this shrine has been drawn for. A shrine drawn whole for two has no four-guild board yet. */
  maxGuilds: number;
  /** Wisps per guild here (0: the usual number), and how many always wait by that guild's own gate. */
  wisps: number;
  gateWisps: number;
}

/**
 * The edge of an island at angle a. Built only from even harmonics, so it's the same turned
 * 180 degrees: both guilds always get the same coastline.
 */
export function isleRadius(s: IsleShape, a: number) {
  const t = a - (s.turn ?? 0);
  const [sx, sy] = s.stretch ?? [1, 1];
  const c = Math.cos(t) / sx, sn = Math.sin(t) / sy;
  const n = s.squareness;
  const base = s.radius / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(sn), n), 1 / n);
  let shape = 1;
  for (const [k, amt, ph] of s.waves ?? []) shape += amt * Math.cos(k * t + ph);
  const ph = (k: number) => ((Math.sin(s.seed * 12.9898 + k * 78.233) * 43758.5453) % 1) * Math.PI * 2;
  // A small wobble in [-1, 1]: a few even harmonics with seeded phases.
  const w = Math.cos(2 * a + ph(1)) * 0.2 + Math.cos(6 * a + ph(2)) * 0.45 + Math.cos(10 * a + ph(3)) * 0.35;
  const k = w < 0 ? 1 + w * s.coves : 1 + w * s.heads;
  return base * Math.max(0.2, shape) * k;
}

/** Fountain Square, the middle of Aqueduct Courts, the same on the two-guild and four-guild towns. */
const AQUEDUCT_SQUARE: Dress[] = [
    // Fountain Square, as modelled: the hearth's platform between four quarter basins, ringed paving,
    // snow banks open to the four streets, lamps, benches and barrels (placements from the kit's compact layout).
    { kit: "square-paving-compact", x: 0, y: 0, lift: 0.02 }, { kit: "fountain-hearth", x: 0, y: 0, lift: 0.024 }, { kit: "square-snow-bank-compact", x: 0, y: 0, yaw: -1.1694 }, { kit: "square-snow-bank-compact", x: 0, y: 0, yaw: -0.4014 },
    { kit: "square-snow-bank-short-compact", x: 0, y: 0, yaw: -0.7854 }, { kit: "street-lamp", x: 8.41, y: -3.48, yaw: -1.1781 }, { kit: "street-lamp", x: 3.48, y: -8.41, yaw: -0.3927 }, { kit: "bench", x: 5.94, y: -5.94, yaw: -0.7854 },
    { kit: "barrels-crates", x: 10.06, y: -6.54, yaw: -0.9948 }, { kit: "square-snow-bank-compact", x: 0, y: 0, yaw: 0.4014 }, { kit: "square-snow-bank-compact", x: 0, y: 0, yaw: 1.1694 }, { kit: "square-snow-bank-short-compact", x: 0, y: 0, yaw: 0.7854 },
    { kit: "street-lamp", x: -3.48, y: -8.41, yaw: 0.3927 }, { kit: "street-lamp", x: -8.41, y: -3.48, yaw: 1.1781 }, { kit: "bench", x: -5.94, y: -5.94, yaw: 0.7854 }, { kit: "barrels-crates", x: -6.54, y: -10.06, yaw: 0.576 },
    { kit: "square-snow-bank-compact", x: 0, y: 0, yaw: 1.9722 }, { kit: "square-snow-bank-compact", x: 0, y: 0, yaw: 2.7402 }, { kit: "square-snow-bank-short-compact", x: 0, y: 0, yaw: 2.3562 }, { kit: "street-lamp", x: -8.41, y: 3.48, yaw: 1.9635 },
    { kit: "street-lamp", x: -3.48, y: 8.41, yaw: 2.7489 }, { kit: "bench", x: -5.94, y: 5.94, yaw: 2.3562 }, { kit: "barrels-crates", x: -10.06, y: 6.54, yaw: 2.1468 }, { kit: "square-snow-bank-compact", x: 0, y: 0, yaw: 3.543 },
    { kit: "square-snow-bank-compact", x: 0, y: 0, yaw: 4.311 }, { kit: "square-snow-bank-short-compact", x: 0, y: 0, yaw: 3.927 }, { kit: "street-lamp", x: 3.48, y: 8.41, yaw: -2.7489 }, { kit: "street-lamp", x: 8.41, y: 3.48, yaw: -1.9635 },
    { kit: "bench", x: 5.94, y: 5.94, yaw: -2.3562 }, { kit: "barrels-crates", x: 6.54, y: 10.06, yaw: -2.5656 },
];

/** Six Hearths' caravan road for two guilds: the west half as drawn, then the same turned half round. */
const CARAVAN_WEST = [[-58, 5], [-58, 1], [-59, -8], [-52, -24], [-38, -38], [-22, -47], [-5, -48], [18, -48], [34, -43], [48, -33], [58, -20], [58, -9]];
const CARAVAN_TWO = { route: [...CARAVAN_WEST, ...CARAVAN_WEST.map(([x, y]) => [-x!, -y!])], stops: [0, 6, 9, 10, 12, 18, 21, 22], speed: 6, wait: 10, pause: 3, light: 3 };
/** And for four: one quarter's road from its gate to the next, turned four times. */
const CARAVAN_QUARTER = [[-54, 5], [-54, 9], [-56, 22], [-54, 36], [-50, 44], [-40, 52], [-24, 55], [-8, 54], [1, 52]];
const CARAVAN_FOUR = {
  route: [0, 1, 2, 3].flatMap((k) => CARAVAN_QUARTER.map(([x, y]) => { let p = [x!, y!]; for (let i = 0; i < k; i++) p = [p[1]!, -p[0]!]; return p; })),
  stops: [0, 4, 9, 13, 18, 22, 27, 31], speed: 6, wait: 10, pause: 3, light: 3,
};

/** Lighthouse Point as first drawn: the islands, and one draw of its teleporters and staircases. */
const LIGHTHOUSE_BASE: LighthouseLayout = (() => {
  for (let attempt = 0; attempt < 50; attempt++) {
    const lay = lighthouseLayout(0, attempt);
    if (lay) return lay;
  }
  throw new Error("lighthouse-point: no layout");
})();

/** The new Misty Stones' moor, the same turned half round. Tors (`#`), pools, boulders and the eight stones. */
const MOOR_ROWS = [
  "                                             ",
  "                                             ",
  "                                             ",
  "                                             ",
  "                   .....                     ",
  "             ......#........~~               ",
  "           ........##......~~~~.             ",
  "         .......................##           ",
  "       ........................###..         ",
  "     ....................o...........        ",
  "    ...........o.....................        ",
  "    .......#.......................o..       ",
  "   .................o...o...........2.       ",
  "   ......#o#..o........................      ",
  "   ......##...................o......o.      ",
  "    .............o.........o............     ",
  "    ........~~~................~~~......     ",
  "     ......~~~~...............~~~~......     ",
  "     ......~~~................~~~........    ",
  "     ............o.........o.............    ",
  "      .o......o...................##......   ",
  "      ........................o..#o#......   ",
  "       .1...........o...o.................   ",
  "       ..o.......................#.......    ",
  "        .....................o...........    ",
  "        ...........o....................     ",
  "         ..###........................       ",
  "           ##.......................         ",
  "             .~~~~......##........           ",
  "               ~~........#......             ",
  "                     .....                   ",
  "                                             ",
  "                                             ",
  "                                             ",
  "                                             ",
];

const MOOR_ALCOVES: [number, number][] = [[12, 6], [13, 6], [14, 6], [-12, -6], [-13, -6], [-14, -6]];
/** On the four-guild island the corner stacks make them: behind one, a pull works from 4 or 5 tiles only. */
const MOOR_ALCOVES_FOUR = ([[-11, -11], [-12, -12], [-10, -12], [-11, -13]] as const).flatMap(([x, y]): [number, number][] => [[x, y], [-y, x], [-x, -y], [y, -x]]);

/** Fairy Ring's glade. The new map is the same ground without the two boulders on each side. */
const FAIRY_RING_ROWS = [
  "                                     ",
  "                                     ",
  "                                     ",
  "                                     ",
  "                                     ",
  "                  .                  ",
  "             ...........             ",
  "            .............            ",
  "          .................          ",
  "         ..o.............o..         ",
  "        ..........a..........        ",
  "        ..........b..........        ",
  "       .......................       ",
  "      .........................      ",
  "      .......o.........o.......      ",
  "      .........................      ",
  "      .........................      ",
  "      ....1...............2....      ",
  "     ..............",
];

export const SHRINE_DEFS: ShrineDef[] = [
  {
    id: "moss-hollow",
    name: "Moss Hollow",
    blurb: "A round glade. A few boulders, a pond, long sight lines.",
    isle: { radius: 13.5, squareness: 2.2, coves: 0.12, heads: 0.1, seed: 7 },
    rings: [{ radius: 5, style: "colonnade", marks: [{ x: 8, y: 3, c: "&" }, { x: 8, y: 4, c: "&" }, { x: 7, y: 7, c: "&" }] }],
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "              ........               ",
      "             .....o....              ",
      "            ............             ",
      "           .................         ",
      "         .....................       ",
      "       .....o...~~~~~...o.....       ",
      "      ....a.....~~~~~.....b...       ",
      "      ........................       ",
      "      .....#..a.......b..#....       ",
      "      .....................o..       ",
      "      ...o.....................      ",
      "      ........o................      ",
      "      ..1...................2..      ",
      "      .............",
    ],
  },
  {
    id: "tidepool-steps",
    name: "Tidepool Steps",
    blurb: "A wide lagoon atoll with big tide pools on the way in. Wisps drift over; you can't wade. The tide turns every 20 ticks: a loose wisp on a pool drifts in toward the brazier, then out again.",
    isle: { radius: 12.5, squareness: 2.4, coves: 0.14, heads: 0.08, seed: 11, stretch: [1.35, 0.8] },
    rings: [{ radius: 5, style: "open" }],
    gimmicks: { tide: 20 },
    farSpawns: { band: [11, 15], share: 1 / 3 },
    poolSpawns: { band: [5, 15], share: 0.4 },
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "          .........  .....           ",
      "         ..................          ",
      "        ..........≈.....b.....       ",
      "       ..o...a...≈≈≈...........      ",
      "    .........~~..≈o≈..~~........     ",
      "  ....a.....~~~~..≈..~~~~.....b..    ",
      "  ...........~~.......~~o........    ",
      " ......≈≈≈.................≈≈≈....   ",
      "  ..1..≈≈≈.................≈≈≈..2..  ",
      "  .................",
    ],
  },
  {
    // The rebuilt Tidepool Steps. The one above stays as it is: story mode plays on it, by its id. Both carry the
    // title; only this one is on the lobby's list (see REPLACED_BY).
    id: "tidepool-tide",
    name: "Tidepool Steps",
    blurb: "A lagoon open to the sea, with the fire on an islet in the middle. Two paths of stepping stones are always dry, and you can always wade the two shallow creeks. At low tide four sandbars are too, so run straight in. At high tide they flood, and the water floats you to dry sand. Wisps cross the water either way: pull them in from wherever you stand.",
    rings: [],
    gimmicks: { sandbars: { low: 15, high: 15 } },
    spawnBand: [6, 10],
    spawnWet: true,
    // One wisp in ten lies in a nook.
    farSpawns: { band: [6, 10], share: 0.1 },
    alcoves: { spots: [[-2, -9], [2, 9]], share: 0.1 },
    many: { three: TIDEPOOL_THREE, four: TIDEPOOL_FOUR },
    rows: [],
    // Drawn whole at play size, and the same turned half round. The three rocks by each wreck make a nook: a wisp in it is
    // ten steps from the islet, but at low tide the end of a sandbar, three steps off, has a clear line in.
    // The boards for three guilds and four are drawn by tools/tidepool-plan.py.
    fullRows: [
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXX......XXXXXXXXXXXXXXXXX",
      "XXXXXXXXXX......##...XXXXXXXXXXXXXX",
      "XXXXXXXXX......####....o.XXXXXXXXXX",
      "XXXXXXXX......#............XXXXXXXX",
      "XXXXXX.........##...........XXXXXXX",
      "XXXXX.......~~~~~~~~~~uu.....XXXXXX",
      "XXXX.......u~~~~~~~~~uuuu.....XXXXX",
      "XXX.o.....uuuu~~~~~~uuuu~~...o.XXXX",
      "XX.......~uuuuu.....uuu~~~......XXX",
      "X.......~~~~uu.......u~~~~~......XX",
      "X......~~~~~~.........~~~~~~.....XX",
      "X...1...........BBB...........2...X",
      "X..11...........BBB...........22..X",
      "X...1...........BBB...........2...X",
      "XX.....~~~~~~.........~~~~~~......X",
      "XX......~~~~~u.......uu~~~~.......X",
      "XXX......~~~uuu.....uuuuu~.......XX",
      "XXXX.o...~~uuuu~~~~~~uuuu.....o.XXX",
      "XXXXX.....uuuu~~~~~~~~~u.......XXXX",
      "XXXXXX.....uu~~~~~~~~~~.......XXXXX",
      "XXXXXXX...........##.........XXXXXX",
      "XXXXXXXX............#......XXXXXXXX",
      "XXXXXXXXXX.o....####......XXXXXXXXX",
      "XXXXXXXXXXXXXX...##......XXXXXXXXXX",
      "XXXXXXXXXXXXXXXXX......XXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    ],
  },
  {
    // The map for winning the open walk's hidden fight (Ladi, 1 Jan): a haunted wood round a black lake, after the old camp.
    id: "bramble-mere",
    name: "Bramble Mere",
    blurb: "A dead wood, and a ring of brambles round a black lake with the fire on its island. Stand by a glowing stone to charge your staff. Fire burns gaps in the brambles, ice freezes a path over the water, and only fire frees a trapped wisp. East and west glow together, then north and south.",
    modes: ["timed", "score", "lastlight"],
    rings: [],
    tracedCoast: true,
    gimmicks: {
      frostfire: {
        stones: [
          { at: [-19, -9], kind: "fire", pair: 0 }, { at: [-19, 9], kind: "ice", pair: 0 },
          { at: [19, 9], kind: "fire", pair: 0 }, { at: [19, -9], kind: "ice", pair: 0 },
          { at: [9, -19], kind: "fire", pair: 1 }, { at: [-9, -19], kind: "ice", pair: 1 },
          { at: [-9, 19], kind: "fire", pair: 1 }, { at: [9, 19], kind: "ice", pair: 1 },
        ],
        traps: [
          { at: [-3, -9], kind: "block" }, { at: [3, 9], kind: "block" }, { at: [9, -1], kind: "block" }, { at: [-9, 1], kind: "block" },
          { at: [-12, -15], kind: "tangle" }, { at: [12, 15], kind: "tangle" }, { at: [12, -18], kind: "tangle" }, { at: [-12, 18], kind: "tangle" },
        ],
        trapped: 2,
      },
    },
    // Most wisps lie outside the brambles; some lie on the bank inside them.
    spawnBand: [17.5, 22.5],
    farSpawns: { band: [11.5, 14.6], share: 0.35 },
    rows: [],
    // Drawn whole at play size, and the same turned half round.
    fullRows: [
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXX...........XXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX.................XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXX.......................XXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXX.........................XXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXX.............................XXXXXXXXXXXXX",
      "XXXXXXXXXXXX......o.................o......XXXXXXXXXXXX",
      "XXXXXXXXXXX.................................XXXXXXXXXXX",
      "XXXXXXXXXX...................................XXXXXXXXXX",
      "XXXXXXXXX..............mmmmmmmmm..............XXXXXXXXX",
      "XXXXXXXX.............mmmmmm.mmmmm..............XXXXXXXX",
      "XXXXXXX............mmm..........................XXXXXXX",
      "XXXXXXX..........mmm............................XXXXXXX",
      "XXXXXX..........mm...................mm..........XXXXXX",
      "XXXXX..........mm..........~..........mm..........XXXXX",
      "XXXXX.........mm........~~~~~~~~.......mm.........XXXXX",
      "XXXXX...o.....m.........~~~~~~~~~~......m.....o...XXXXX",
      "XXXX.........mm.....~....~~~~~~~~~~.....mm.........XXXX",
      "XXXX.........m.....~~~...~~~~~~~~~~~.....m.........XXXX",
      "XXXX........mm....~~~~....~~~~~~~~~~~....mm........XXXX",
      "XXX.........m.....~~~~~...~.~~~~~~~~~.....m.........XXX",
      "XXX........mm....~~~~~~........~~~~~~~....mm........XXX",
      "XXX........mm....~~~~~~.........~~~~~~....mm........XXX",
      "XXX........mm....~~~~~~.........~~~~~~....mm........XXX",
      "XXX..1.....mm....~~~~~~...BBB...~~~~~~....mm.....2..XXX",
      "XXX.11.....m....~~~~~~....BBB....~~~~~~....m.....22.XXX",
      "XXX..1.....mm....~~~~~~...BBB...~~~~~~....mm.....2..XXX",
      "XXX........mm....~~~~~~.........~~~~~~....mm........XXX",
      "XXX........mm....~~~~~~.........~~~~~~....mm........XXX",
      "XXX........mm....~~~~~~~........~~~~~~....mm........XXX",
      "XXX.........m.....~~~~~~~~~.~...~~~~~.....m.........XXX",
      "XXXX........mm....~~~~~~~~~~~....~~~~....mm........XXXX",
      "XXXX.........m.....~~~~~~~~~~~...~~~.....m.........XXXX",
      "XXXX.........mm.....~~~~~~~~~~....~.....mm.........XXXX",
      "XXXXX...o.....m......~~~~~~~~~~.........m.....o...XXXXX",
      "XXXXX.........mm.......~~~~~~~~........mm.........XXXXX",
      "XXXXX..........mm..........~..........mm..........XXXXX",
      "XXXXXX..........mm...................mm..........XXXXXX",
      "XXXXXXX............................mmm..........XXXXXXX",
      "XXXXXXX..........................mmm............XXXXXXX",
      "XXXXXXXX..............mmmmm.mmmmmm.............XXXXXXXX",
      "XXXXXXXXX..............mmmmmmmmm..............XXXXXXXXX",
      "XXXXXXXXXX...................................XXXXXXXXXX",
      "XXXXXXXXXXX.................................XXXXXXXXXXX",
      "XXXXXXXXXXXX......o.................o......XXXXXXXXXXXX",
      "XXXXXXXXXXXXX.............................XXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXX.........................XXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXX.......................XXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX.................XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXX...........XXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    ],
  },
  {
    id: "ember-quarry",
    name: "Ember Quarry",
    blurb: "An old quarry cut into a hot mountain, its fire on a pillar over open sky. Blowholes on the outer ledge rumble, then throw whoever and whatever stands on them across, to land beside the fire.",
    rows: [],
    fullRows: [
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXUUUXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXUUUUUUUUXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXUUUUUoUUUUUUoUUXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXUUUUUUUU......UUUUXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXUUUUUU#U..:::...UUUUUXXXXXXXXXXXX",
      "XXXXXXXXXXXUUUUU.#....:::....UUUUUXXXXXXXXXXX",
      "XXXXXXXXXX#UUUSS..##::::::...UUUUUUUXXXXXXXXX",
      "XXXXXXXXXUUUUUSS....::::::...SSUUUUUUXXXXXXXX",
      "XXXXXXXXXUUUUUUU...:::::::...SSUUUUUUUXXXXXXX",
      "XXXXXXXXUUUUU................UUUUUUUUUUXXXXXX",
      "XXXXXXXUUUUUU.................U##UUUUUUXXXXXX",
      "XXXXXXUUUUUUU..................UUUUUUUUXXXXXX",
      "XXXXXUUUUUUUUU#.....:::::......UUUUUUUUUXXXXX",
      "XXXXUUUUUUUUSS.....:::::::.....UUUUUUUUUXXXXX",
      "XXXUUUoUUUUUSS.....:::::::.....SSUUUUU#UUXXXX",
      "XXXUUUUUUUUUUU.....::BBB::.....SSUUUUU#UUUXXX",
      "XXXUUUUUU1UUUU.....::BBB::.....UUUU2UUUUUUXXX",
      "XXXUUU#UUUUUSS.....::BBB::.....UUUUUUUUUUUXXX",
      "XXXXUU#UUUUUSS.....:::::::.....SSUUUUUoUUUXXX",
      "XXXXXUUUUUUUUU.....:::::::.....SSUUUUUUUUXXXX",
      "XXXXXUUUUUUUUU......:::::.....#UUUUUUUUUXXXXX",
      "XXXXXXUUUUUUUU..................UUUUUUUXXXXXX",
      "XXXXXXUUUUUU##U.................UUUUUUXXXXXXX",
      "XXXXXXUUUUUUUUUU................UUUUUXXXXXXXX",
      "XXXXXXXUUUUUUUSS...:::::::...UUUUUUUXXXXXXXXX",
      "XXXXXXXXUUUUUUSS...::::::....SSUUUUUXXXXXXXXX",
      "XXXXXXXXXUUUUUUU...::::::##..SSUUU#XXXXXXXXXX",
      "XXXXXXXXXXXUUUUU....:::....#.UUUUUXXXXXXXXXXX",
      "XXXXXXXXXXXXUUUUU...:::..U#UUUUUUXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXUUUU......UUUUUUUUXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXUUoUUUUUUoUUUUUXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXUUUUUUUUXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXUUUXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    ],
    rings: [],
    highSpawns: true,
    farSpawns: { band: [11, 99], share: 0.2 },
    // Walled in west of the north chasm, and turned half round by the south one: from beside the other end of the bridge
    // a pull brings the wisp out over the open sky; anyone else runs about 9 tiles farther. One wisp in ten lies there (Ladi, 22 Dec).
    alcoves: { spots: [[-4, -11], [4, 11]], share: 0.1 },
    gimmicks: {
      // Two pairs, half a turn apart: north-west and south-east, then north-east and south-west.
      blowholes: { every: 10, warn: 3, at: [[-13, -6, 6, 3, 0], [13, 6, -6, -3, 0], [13, -5, -6, 3, 5], [-13, 5, 6, -3, 5]] },
    },
    many: { three: EMBER_QUARRY_THREE, four: EMBER_QUARRY_FOUR },
  },
  {
    id: "crystal-spire",
    name: "Crystal Spire",
    blurb: "A six-pointed star. Crystal clusters guard the points; sight runs down the arms. Crystal mirrors out among the spawns turn a wisp at right angles and send it flying straight on.",
    isle: { radius: 12.2, squareness: 2, coves: 0.06, heads: 0.06, seed: 9, waves: [[6, 0.3, 0]] },
    rings: [{ radius: 5, style: "open", crystals: [{ x: 7, y: 2, o: "/" }] }],
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "           ...          ..           ",
      "          .....       .....          ",
      "          ....a.     ......          ",
      "          .......   .....b.          ",
      "          .......   .......          ",
      "          ...##.........##.          ",
      "           ................          ",
      "           .......o.......           ",
      "           ...............           ",
      "           ....o.....o....           ",
      "        ..................b..        ",
      "     ....#.................#....     ",
      "    ..1....a..................2..    ",
      "   ................",
    ],
  },
  {
    // The redesign of Crystal Spire (Ladi, 23 Dec).
    id: "crystal-geode",
    name: "Crystal Spire",
    blurb: "The inside of a giant geode, split open to the sky. Eight crystal mirrors stand close round the fire: a wisp pulled into one turns a corner and flies straight on, often into the flames. You can still pull straight in between them.",
    tracedCoast: true,
    rings: [],
    many: { three: GEODE_THREE, four: GEODE_FOUR },
    gimmicks: { geode: true },
    highSpawns: true,
    farSpawns: { band: [11, 15], share: 0.15 },
    // Behind the tall crystals, where only a few places see it.
    alcoves: { spots: GEODE_TWO.alcoves!, share: 0.1 },
    wisps: 3,
    rows: [],
    fullRows: GEODE_TWO.rows,
  },
  {
    id: "cascade-falls",
    name: "Cascade Falls",
    blurb: "Rivers stand between you and the fire, but your staff reaches over them. Run over the wheel on a footbridge to swap which channel its river runs down: the dry one is a path, until the water comes back.",
    rings: [],
    // The channels are nearly a third of the ground by the fire, so that share of the wisps hangs over them. Water never
    // moves a wisp: every one is pulled in, from a bank or a dry bed.
    spawnBand: [5, 9],
    poolSpawns: { band: [4, 9], share: 0.3 },
    // The stone folds out on the two meadows: the way in is six tiles round, but there is a gap in the back that
    // lines up with three tiles beside the fire (and two more in the channel, while it's dry).
    nookSpawns: { at: [[-13, -2], [13, 2]], share: 0.1 },
    gimmicks: {
      sluice: {
        lock: 5,
        wave: 4,
        wheel: [0, -15],
        top: -14,
        channels: [
          "                 wwwwwweee",
          "                wwwwwweeeeee",
          "               wwww     eeeee",
          "              www         eeee",
          "              www          eee",
          "              www          eee",
          "               www        eee",
          "               www       eee",
          "                www     eee",
          "                 www   eee",
          "                 www   eee",
          "                  www eee",
        ],
      },
    },
    rows: [],
    fullRows: [
      "                                           ",
      "                                           ",
      "                                           ",
      "                  UU~~~UUUUUUU             ",
      "                UUUU~~~UUUUUUUU            ",
      "              UUUUUU~~~UUUUUUUUU           ",
      "            UUUUUUUUUUUUUUUUUUUUU          ",
      "         UUUUUUUU~~~~~~UUUUUUUUUU          ",
      "        UUUUoUUU~~~~~~UUUUUUUUUUU          ",
      "        UUUUUUU~~~~UUUUUUUUUUUUoUU         ",
      "       UUUUUUU~~~UUUU##UUUUUUUUUUUU        ",
      "      UUUSSUUU~~~UUUUUUUUUUUSSUUSSU        ",
      "      ...SS.UU~~~UoUUUUUUUUSSS..SS..       ",
      "     ..........~~~UUUSSU..SS.........      ",
      "     ..........~~~...SS...............     ",
      "    ............~~~................o..     ",
      "   ..............~~~..........o........    ",
      "  ..........o....~~~...................    ",
      "  ......o.#.......~~~...................   ",
      "  .................~~~~~................   ",
      "  ........#...o....~BBB~.................  ",
      "  .......#1........~BBB~........2#.......  ",
      "  .................~BBB~....o...#........  ",
      "   ................~~~~~.................  ",
      "   ...................~~~.......#.o......  ",
      "    ...................~~~....o..........  ",
      "    ........o..........~~~..............   ",
      "     ..o................~~~............    ",
      "     ...............SS...~~~..........     ",
      "      .........SS..USSUUU~~~..........     ",
      "       ..SS..SSSUUUUUUUUoU~~~UU.SS...      ",
      "        USSUUSSUUUUUUUUUUU~~~UUUSSUUU      ",
      "        UUUUUUUUUUUU##UUUU~~~UUUUUUU       ",
      "         UUoUUUUUUUUUUUU~~~~UUUUUUU        ",
      "          UUUUUUUUUUU~~~~~~UUUoUUUU        ",
      "          UUUUUUUUUU~~~~~~UUUUUUUU         ",
      "          UUUUUUUUUUUUUUUUUUUUU            ",
      "           UUUUUUUUU~~~UUUUUU              ",
      "            UUUUUUUU~~~UUUU                ",
      "             UUUUUUU~~~UU                  ",
      "                                           ",
      "                                           ",
      "                                           ",
    ],
    many: { three: CASCADE_FALLS_THREE, four: CASCADE_FALLS_FOUR },
  },
  {
    id: "misty-stones",
    name: "Misty Stones",
    blurb: "A cross of four causeways. Standing stones in still pools; reach over them, walk round.",
    isle: { radius: 11.5, squareness: 2.6, coves: 0.05, heads: 0.05, seed: 5, waves: [[4, 0.42, 0]] },
    rings: [{ radius: 5, style: "pillared" }],
    gimmicks: { mist: true },
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                .....                ",
      "               a.....b               ",
      "               .......               ",
      "              ...~o~...              ",
      "              .........              ",
      "              .........              ",
      "              .........              ",
      "              ...~o~...              ",
      "              .........              ",
      "              .........              ",
      "              .........              ",
      "      ..~...................~.       ",
      "    ....o...................o...     ",
      "   ..............................    ",
      "   ...a.......................b2..   ",
      "   ..1.............",
    ],
  },
  {
    // The redesign of Misty Stones. It has the old map's title and its place on the lobby's list (Ladi, 23 Dec).
    id: "misty-moor",
    name: "Misty Stones",
    blurb: "An open moor round eight standing stones. Every wisp banked lights one; light all eight and wisps rush in close for 10 seconds.",
    // The four-guild island only: the two-guild moor is drawn whole.
    isle: { radius: 11.7, squareness: 2.1, coves: 0.05, heads: 0.05, seed: 5 },
    tracedCoast: true,
    rings: [{ radius: 5, style: "circle", marks: [{ x: 5, y: 2, c: "o" }] }],
    gimmicks: { circle: { rush: 17, band: [4, 10], call: true } },
    spawnBand: [6, 10],
    farSpawns: { band: [11, 99], share: 0.3 },
    // Behind the stacks in the east and west: from round (3, 1) and (4, 2) a pull goes through the gap between them;
    // from anywhere else you run 5 or 6 tiles farther. One wisp in ten lies there (Ladi, 22 Dec).
    alcoves: { spots: MOOR_ALCOVES, four: MOOR_ALCOVES_FOUR, share: 0.1 },
    wisps: 3,
    rows: [],
    fullRows: MOOR_ROWS,
    fourRows: MOOR_ROWS,
  },
  {
    id: "blossom-garden",
    name: "Blossom Garden",
    blurb: "A four-petal flower. Flower beds you can reach across but not walk through, and petal paths that hurry a wisp along at 2 tiles a tick.",
    isle: { radius: 12, squareness: 2, coves: 0.05, heads: 0.05, seed: 5, waves: [[4, 0.32, Math.PI]] },
    rings: [{ radius: 5, style: "open", marks: [{ x: 6, y: 0, c: "+" }, { x: 7, y: 0, c: "+" }, { x: 8, y: 0, c: "+" }, { x: 6, y: 6, c: "+" }, { x: 7, y: 7, c: "+" }] }],
    gimmicks: {},
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "        .....           ....         ",
      "       .....1..       ...2....       ",
      "      ..a........    .......b..      ",
      "      ....oo......  .....oo....      ",
      "      ....o...............o....      ",
      "       ........a..o..b........       ",
      "       .......................       ",
      "        ......o.......o......        ",
      "         ...................         ",
      "          .................          ",
      "          ................           ",
      "           ........",
    ],
  },
  {
    // The redesign of Blossom Garden. It has the old map's title and its place on the lobby's list (Ladi, 23 Dec).
    id: "blossom-lawn",
    name: "Blossom Garden",
    blurb: "An open walled lawn with two orchards and two lily ponds. Reach over the clipped hedges and flower beds: from the right spot you can pull out a wisp that others have to run round for.",
    tracedCoast: true,
    rings: [],
    gimmicks: { garden: true },
    spawnBand: [6, 10],
    wisps: 3,
    rows: [],
    fullRows: gardenRows(GARDEN_PLAN),
    many: { three: { rows: gardenRows(GARDEN_PLAN_THREE) }, four: { rows: gardenRows(GARDEN_PLAN_FOUR) } },
  },
  {
    id: "fairy-ring",
    name: "Fairy Ring",
    blurb: "A small glade inside a ring of giant toadstools. Wisps appear close and the gates line up: the place to learn your angles and chase records.",
    isle: { radius: 12, squareness: 2, coves: 0.04, heads: 0.04, seed: 21 },
    rings: [{ radius: 5, style: "posts", stones: 3 }],
    spawnBand: [6, 8],
    rows: FAIRY_RING_ROWS,
  },
  {
    // The redesign of Fairy Ring (Ladi, 24 Dec): the old glade with angle spots all round it. Story mode stays on the old one.
    id: "fairy-glade",
    name: "Fairy Ring",
    blurb: "A round glade among blossom trees, foxgloves and still pools. About one wisp in three lies behind roots or flowers, where a pull catches from almost anywhere. Find the one or two tiles by the fire that bring it straight in.",
    isle: { radius: 12, squareness: 2, coves: 0.04, heads: 0.04, seed: 21 },
    rings: [{ radius: 5, style: "posts", stones: 3 }],
    spawnBand: [6, 8],
    gimmicks: { glade: true },
    // Each brings its wisp in with one pull from two or three tiles by the fire, and saves a walk of ten steps or so.
    homeAngles: { marks: [["hedge", 4, -6, -7], ["shoal", 2, -8, -3], ["posts", 2, -3, -8]], share: 0.3 },
    rows: FAIRY_RING_ROWS.map((r) => r.replaceAll("o", ".")),
  },
  {
    id: "castle-rise",
    name: "Castle Rise",
    blurb: "A walled square with corner bastions. Portcullises in the gates rise and fall every 10 ticks: east and west, then north and south.",
    isle: { radius: 12, squareness: 7, coves: 0.03, heads: 0.03, seed: 3, waves: [[4, 0.13, Math.PI]] },
    rings: [{ radius: 5, style: "pillared", marks: [{ x: 5, y: 0, c: "=" }, { x: 5, y: 1, c: "=" }] }],
    gimmicks: { portcullis: 10 },
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "      ......            ......       ",
      "      ..a......      .......b..      ",
      "      ............ ............      ",
      "      ....######.....######....      ",
      "      ....#...............#....      ",
      "      ....#...............#....      ",
      "       ...#..a....o....b..#....      ",
      "       .......................       ",
      "        ......................       ",
      "        .....................        ",
      "        .1...o.........o....2        ",
      "         ....................        ",
      "         ..........",
    ],
  },
  {
    // The redesign of Castle Rise (Ladi, 23 Dec).
    id: "castle-keep",
    name: "Castle Rise",
    blurb: "A castle in the sky, with the fire in its inner yard. The gold gates, east and west, open for 6 seconds, then the blue ones, north and south. The stairs over the wall are always open, and you can pull a wisp over the wall anywhere.",
    tracedCoast: true,
    rings: [],
    many: { three: CASTLE_THREE, four: CASTLE_FOUR },
    gimmicks: { castle: true, portcullis: 10 },
    highSpawns: true,
    farSpawns: { band: [11, 14], share: 0.15 },
    // Outside a corner wall, where only a few places see it through the gap.
    alcoves: { spots: CASTLE_TWO.alcoves!, share: 0.1 },
    wisps: 3,
    rows: [],
    fullRows: CASTLE_TWO.rows,
  },
  {
    id: "night-glade",
    name: "Night Glade",
    blurb: "A long moonlit ridge lying across the sky. Old trees and two linked moon ponds: a wisp that flies into one comes out of the other, still going the same way.",
    isle: { radius: 14, squareness: 2.3, coves: 0.08, heads: 0.06, seed: 7, stretch: [1.3, 0.62], turn: -Math.PI / 6 },
    rings: [{ radius: 5, style: "pinwheel" }],
    gimmicks: { ponds: true },
    farSpawns: { band: [10, 14], share: 0.5 },
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                         ........    ",
      "                   .......a.......   ",
      "                  ................   ",
      "                ...........##...b.   ",
      "               ...................   ",
      "             ..........~~~....o...   ",
      "          .............~~~.....2..   ",
      "         ...........#.............   ",
      "        .......a.......b..........   ",
      "        .........................    ",
      "      ...1..#...................     ",
      "     ..............",
    ],
  },
  {
    // The redesign of Night Glade. It has the old map's title and its place on the lobby's list (Ladi, 23 Dec).
    id: "night-wood",
    name: "Night Glade",
    blurb: "Lantern stags on wheels race round a dark wood. Loose wisps trail behind them, and some you bank come back on a stag's tail: pull yours off as it passes the fire.",
    tracedCoast: true,
    rings: [],
    many: { three: GLADE_THREE, four: GLADE_FOUR },
    gimmicks: { stags: { course: GLADE_COURSE, speed: 2, reach: 2, again: 5, tail: 0.3, alcove: 0.08 } },
    // Of every ten banked wisps, three come back on a stag, four near the fire and three anywhere in the wood. About one
    // in ten is in an alcove: 8% sent there, and some of the 22% that can be anywhere.
    spawnBand: [6, 10],
    farSpawns: { band: [4, 99], share: 22 / 62 },
    wisps: 3,
    rows: [],
    fullRows: GLADE_ROWS,
  },
  {
    id: "glacier",
    name: "Glacier",
    blurb: "A jagged ice floe. Step on ice and you slide until something stops you or you're off it; let go of a wisp on ice and it skates on the same way. The brazier sits on a round sheet of ice.",
    isle: { radius: 13, squareness: 2.4, coves: 0.04, heads: 0.04, seed: 9, waves: [[10, 0.1, 0], [14, 0.06, 1]] },
    rings: [{ radius: 5, style: "open", ice: 4.6 }],
    farSpawns: { band: [10, 14], share: 0.2 },
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "             ..                      ",
      "             ...    ...              ",
      "             ...#  ....              ",
      "             ..... .....             ",
      "             .......****..           ",
      "       .............****...  .       ",
      "       ..a..****....****...b...      ",
      "       .....***a.....b.........      ",
      "      ....#.****.......***#....      ",
      "       .........***....****...       ",
      "       ..***....***....****..        ",
      "       ..***..........#.....         ",
      "       ..***..............***..      ",
      "      .......#............***.2..    ",
      "    ..1............",
    ],
  },
  {
    // The redesign of Old Bastion (Ladi, 23 Dec). The old map keeps its id and title; only this one is on the lobby's list (see REPLACED_BY).
    id: "bastion-star",
    name: "Old Bastion",
    blurb: "A broken star fort over the clouds. Run over a stone slab and a corner of the ring round the fire sinks for a few seconds, while stone rises in the two arches beside it: one way in opens, two shut.",
    tracedCoast: true,
    rings: [],
    highSpawns: true,
    spawnBand: [6, 12],
    farSpawns: { band: [13, 99], share: 0.3 },
    alcoves: { spots: BASTION_TWO.alcoves!, share: 0.1 },
    gimmicks: { plates: true, plateHold: 10, plateShuts: { ring: 7, half: 2 } },
    wisps: 3,
    rows: [],
    fullRows: BASTION_TWO.rows,
    many: { three: BASTION_THREE, four: BASTION_FOUR },
  },
  {
    // The redesign of Glacier (Ladi, 23 Dec).
    id: "glacier-floe",
    name: "Glacier",
    blurb: "An ice floe where cutters saw blocks from the glacier. Take the ice slide from your shelf and you skate all the way to the fire, faster than you can run; let go of a wisp on ice and it skates on too. Two sets of steps lead back up.",
    tracedCoast: true,
    rings: [],
    many: { three: GLACIER_THREE, four: GLACIER_FOUR },
    gimmicks: { floe: { glide: 3 } },
    highSpawns: true,
    farSpawns: { band: [11, 15], share: 0.2 },
    // Behind a stack of cut ice, where only a few places near the fire see it.
    alcoves: { spots: GLACIER_TWO.alcoves!, share: 0.1 },
    wisps: 3,
    rows: [],
    fullRows: GLACIER_TWO.rows,
  },
  {
    id: "old-bastion",
    name: "Old Bastion",
    blurb: "A huge ruined fortress. Broken walls everywhere and a tight gatehouse round the brazier: every wisp is hard won.",
    isle: { radius: 21, squareness: 3.2, coves: 0.06, heads: 0.05, seed: 4, waves: [[4, 0.06, Math.PI]] },
    // Shortcut gates in the closed corners: shut unless someone holds that quarter's plate.
    // The middle arches are always open, so a lone lamplighter can still score.
    rings: [{ radius: 6, style: "gates", marks: [{ x: 6, y: 6, c: "=" }, { x: 6, y: 5, c: "=" }, { x: 9, y: 9, c: "_" }] }],
    gimmicks: { plates: true },
    spawnBand: [14, 30],
    rows: [
      "                                                         ",
      "                                                         ",
      "                                                         ",
      "                                                         ",
      "                                                         ",
      "                                                         ",
      "                                                         ",
      "                                       ...               ",
      "              .......              .........             ",
      "            .................    ............            ",
      "           .....................o.............           ",
      "           ..............o.................~~~.          ",
      "          .......a.....................b...~~~.          ",
      "          .....................................          ",
      "          ....######...####....#####...####.....         ",
      "          ....#...........................#.....         ",
      "          ....#.............o.............#.b...         ",
      "          ..a.#.........a..............o..#......        ",
      "         .....#..o........#..................o...        ",
      "         ..o........###...#.....b.###............        ",
      "         ...........#...............#............        ",
      "        ............#...............#.....#......        ",
      "        ......#........o......#...........#.....         ",
      "        ......#...............#...........#.....         ",
      "        ..~~..#..................o......o.#.....         ",
      "         .~~......##............................         ",
      "         .~~.........................##.........         ",
      "         .1.....o.............................2.         ",
      "         ....................",
    ],
  },
  {
    id: "sunwell-terrace",
    name: "Sunwell Terrace",
    blurb: "A sprawling sky-kraken of a terrace: five long arms curl out from a double-ringed sunwell. Wisps appear far out on the arms; pass them in as a team.",
    isle: {
      radius: 13, squareness: 2.2, coves: 0.08, heads: 0.06, seed: 12, waves: [[4, 0.1, 0]],
      // Five long tentacles, deliberately not symmetric.
      arms: [
        // Three ways along this one: the arm, a clear loop out one side, a cluttered cut the other.
        { from: 0.1, length: 50, curl: 0.9, width: [2.8, 1.4], wiggle: 0.12, forks: [{ from: 0.3, to: 0.66, bend: 7, width: 1.6, clutter: 0.3 }, { from: 0.36, to: 0.6, bend: -4, width: 1.4, clutter: 2.6 }] },
        { from: 1.35, length: 40, curl: 0.7, width: [2.5, 1.5], wiggle: 0.2, forks: [{ from: 0.45, to: 0.8, bend: -6, width: 1.5, clutter: 0.4 }] },
        { from: 2.45, length: 54, curl: 1.0, width: [3, 1.4], wiggle: 0.08, forks: [{ from: 0.22, to: 0.5, bend: -6, width: 1.5, clutter: 0.3 }, { from: 0.58, to: 0.88, bend: 5, width: 1.4, clutter: 2.4 }] },
        { from: 3.75, length: 42, curl: 0.6, width: [2.6, 1.5], wiggle: 0.22, forks: [{ from: 0.35, to: 0.72, bend: 6, width: 1.5, clutter: 2.5 }] },
        { from: 5.0, length: 46, curl: 0.8, width: [2.8, 1.4], wiggle: 0.14, forks: [{ from: 0.2, to: 0.52, bend: -5, width: 1.5, clutter: 0.3 }] },
      ],
      // Bridges between neighbouring arms: a wisp can be passed across instead of walked round.
      links: [
        { a: 0, ta: 0.78, b: 1, tb: 0.85, bend: 3, width: 1.3, clutter: 1.4 },
        { a: 2, ta: 0.7, b: 3, tb: 0.75, bend: -3, width: 1.3, clutter: 1.4 },
        { a: 3, ta: 0.95, b: 4, tb: 0.8, bend: 2, width: 1.2, clutter: 1 },
        { a: 4, ta: 0.92, b: 0, tb: 0.42, bend: 3, width: 1.3, clutter: 1.2 },
      ],
    },
    rings: [{ radius: 5, style: "posts" }, { radius: 9, style: "open" }],
    gimmicks: { glyphs: 10 },
    spawnBand: [16, 90],
    rows: [
      "                                   ",
      "                                   ",
      "                                   ",
      "               ..                  ",
      "              .....                ",
      "             ........              ",
      "            ............           ",
      "           ......o.......          ",
      "          ..a.......~~b..          ",
      "         ...........~~....         ",
      "         .o.............o..        ",
      "        ~~....a.....b.......       ",
      "      ..~~...................      ",
      "    ...a...................b.      ",
      "    ........................o.     ",
      "    ..o.......................     ",
      "    .1.......................2.    ",
      "    ..............",
    ],
  },
  {
    id: "lantern-market",
    name: "Lantern Market",
    blurb: "A small city quarter, a dim light in the dark: two-pace alleys between houses and stalls, and a little square round the brazier. No open ground and short sight lines; a push down an alley is deadly.",
    isle: { radius: 13.5, squareness: 5, coves: 0.04, heads: 0.03, seed: 31 },
    rings: [{ radius: 5, style: "open" }],
    spawnBand: [8, 14],
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                #####                ",
      "     ###..####..#####..####..###     ",
      "     ###..####.........####..###     ",
      "     ..#.o.......###.......o.#..     ",
      "     ..#...a...o.###.o...b...#..     ",
      "     ..###..###.......###..###..     ",
      "     ..###..###.......###..###..     ",
      "     #...........o.o...........#     ",
      "     #....##...a.....b...##....#     ",
      "     ....#.................#....     ",
      "     .###..##...........##..###.     ",
      "     .###..##...........##..###.     ",
      "     ..1.....................2..     ",
      "     ##..o.................o..##     ",
      "     ..............",
    ],
  },
  {
    id: "shattered-moon",
    name: "Shattered Moon",
    blurb: "An island broken into eight shards round the brazier rock. Wisps float across the rifts; you can't, except on four narrow bridges. Pass wisps shard to shard, and hold the bridges.",
    isle: { radius: 20, squareness: 2, coves: 0.05, heads: 0.04, seed: 17 },
    // Drawn at play size: the rifts must stay unbroken, so no scaling.
    scale: 1,
    rings: [{ radius: 5, style: "gates" }],
    spawnBand: [12, 19],
    rows: [
      "                .........                ",
      "             ::............:             ",
      "           ..::............::.           ",
      "         ....::............::...         ",
      "        .....::............::....        ",
      "       ....o..:...........::......       ",
      "      ........::....o..............      ",
      "     .........::a.......b.:.........     ",
      "    ..........::.........::.o........    ",
      "   ..........o:::........::...........   ",
      "   ...........::::::.::::::...........   ",
      "  ::....a.....::::::.::::::.....b......  ",
      "  ::::.......:::::.....:::::...........  ",
      " ..:::..:...::::.........::::.......:::: ",
      " ......::::::::...........:::..::::::::: ",
      " ......o.:::::.............:::::::::.... ",
      "..........:::...............::::.........",
      ".....1....:::...............:::....2.....",
      "..........::.................::..........",
      "..........::.................::..........",
      ".....................",
    ],
  },
  {
    id: "sundial-court",
    name: "Sundial Court",
    blurb: "A round marble court with the brazier at the hub of a giant sundial. Two long shadows swing an eighth of a turn every 15 ticks; no wisp can be pulled across a shadow. Read the dial and time your shots.",
    isle: { radius: 13.3, squareness: 2, coves: 0.03, heads: 0.03, seed: 41 },
    rings: [{ radius: 5, style: "open", stones: 3 }],
    gimmicks: { sundial: 15 },
    rows: [
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                                     ",
      "                .....                ",
      "             ..o.....o..             ",
      "          #...............#          ",
      "          .................          ",
      "         ..o..a.......b..o..         ",
      "        .....................        ",
      "      #..a.................b..#      ",
      "       .......................       ",
      "      ..o...................o..      ",
      "      .........................      ",
      "      ......o...........o......      ",
      "     .1.......................2.     ",
      "     ...........................     ",
      "     ..............",
    ],
  },
  {
    // The redesign of Sundial Court (Ladi, 23 Dec).
    id: "sundial-observatory",
    name: "Sundial Court",
    blurb: "A hillside observatory, its fire at the heart of a sunken marble dial. A great bronze ring turns over it and swings two long shadows down the garden terraces, an eighth of a turn every 15 ticks. No wisp can be pulled across a shadow.",
    rows: [],
    fullRows: SUNDIAL_COURT_TWO.rows,
    many: { three: SUNDIAL_COURT_THREE, four: SUNDIAL_COURT_FOUR },
    // A plain ring with no arches: bots need one to find their way round the fire.
    rings: [{ radius: 5, style: "circle" }],
    highSpawns: true,
    farSpawns: SUNDIAL_COURT_TWO.farSpawns,
    alcoves: { spots: SUNDIAL_COURT_TWO.alcoves!, share: 0.1 },
    wisps: 3,
    gimmicks: { sundial: 15 },
  },
  {
    id: "six-hearths",
    name: "Six Hearths",
    blurb: "Built for Bonfire. A walled oasis town of six great hearths where the lit country ends. By day you take the lamp posts along the streets; at night each one lights a pool of ground for the guild that holds it, and the dark has something in it. Wisps gather in the two bazaars, a side door in the wall stands open in turn, and each hearth blows embers down its street on a steady beat.",
    // Drawn whole at play size by tools/six-hearths-plan.py, block by block, with every set piece (src/engine/sixHearthsPlan.ts):
    // streets, walls (#), closed yards and open desert (F), the walk-in bazaars and caravanserais (z) with their
    // stalls (o), high ground (U) and its stairs (S), the side doors (=) and open sky (X).
    scale: 1,
    rings: [],
    gimmicks: { nightfall: { day: 83, night: 42 }, lampPosts: { r: 5.5, hold: 5 }, gusts: { every: 12, from: 3, len: 12 }, sideDoors: 50, caravan: CARAVAN_TWO },
    hearths: "clockwise",
    modes: ["bonfire"],
    bonfireSeconds: 240,
    bonfireHold: 58,
    bonfireTravel: 6,
    wisps: 12,
    gateWisps: 2,
    spawnBand: [5, 70],
    marketShare: 0.3,
    marketCap: 2,
    rows: [],
    fullRows: SIX_HEARTHS_ROWS,
    dress: SIX_HEARTHS_DRESS,
    // Three and four guilds play a square town drawn by tools/six-hearths-four-plan.py: a gate in each side, nine hearths,
    // and each quarter's main gate and side door taking turns. The ground is the same for all four; what stands on it is not.
    fourRows: SIX_HEARTHS_FOUR_ROWS,
    // Nine hearths at 64 ticks each is 346 seconds: six minutes lights every guild's two home hearths once.
    four: { dress: SIX_HEARTHS_FOUR_DRESS, gimmicks: { sideDoors: undefined, gateTurns: 50, caravan: CARAVAN_FOUR }, bonfireSeconds: 540 },
  },
  {
    id: "ember-road",
    name: "Ember Road",
    blurb: "Built for Bonfire. Winding roads over open sky, round an old lamp forge. Three roads leave each gate: the mid road by the forge yard and a drawbridge, the high road over the slag terraces, the low road through the casting pits. In the middle the Great Wheel lies flat over a pit of lava: its four spokes are the only way across, and every 15 seconds it swings an eighth of a turn and carries whoever is standing on it. Steam vents hide what's inside them.",
    // Drawn at play size: roads, a lip of lava along them, and open sky (X) everywhere else.
    scale: 1,
    rings: [],
    gimmicks: { drawbridges: true, turntable: 25, gatehouses: 18, steam: { period: 20, on: 12, r: 5.5, at: [[-41, -16], [-18, 27], [-56, -5]], at4: [[-41, -25], [-39, 22], [-56, -5]] } },
    hearths: "road",
    modes: ["bonfire"],
    bonfireSeconds: 240,
    bonfireHold: 92,
    bonfireTravel: 8,
    wisps: 15,
    gateWisps: 2,
    spawnBand: [4, 80],
    rows: [],
    fullRows: [
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMXXXXMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMXXMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMXMMMXXXXXMMMMMMMMMMMMMMMMXMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMM~~~~MMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMM~~~~~~MMMMMMMMMMMMMMMMMMMMMMMXXMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMM~~~~~~~~~MMMMMMMMMMMMMMMMMMMMMXXMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMM~~~~~~~~~MMMMMMMMMMMMMMMMMMMMMXXMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMM~~~~~~~~~MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMM~~~~~~~~~MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMM~~~~~~~~MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMM~~~~~~~MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMM~~~~~MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMM:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM~MMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMM::::::XXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM~~MMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXM::::.::::XXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXMMMMMMMMM~~~~MMMMMMMMMMMMMMMMXXMMMMMMMMMMMM~~~~~MMMMMMMMMMMMMMM:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXM::::....:::XXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXMMMMMMMM~~~~~~~MMMMMMMMMMMMMMMXXXXMMMMMMMMM~~~~~~MMMMMMMMMMMMMM::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXM::...o...:::XXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXMMMMMMMM~~~~..~~:MMMMMMMMMMMMMXXXXXMMMMMMMM~~~U~~~MMMMMMMMMMMMM:::.:::::XXXXXXXXXXXXXXXXXXXXXXXXXM::.......::::XXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXMMMMMMMM~~.....:::MMXXMMMMMMMMXXX:::::::::::~UUU~~~~~MMMMMMMMM::~....::::XXXXXXXXXXXXXXXXXXXXXXXXX::...b.....:::XXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXMMMMMMM~~~..o...::XXXXXXMMMMMXX::::::::::::~UUUUU~~~~~~~~~~~~~~~.......::::::::XXXXXXXXXXXXXXXXXXX:::.........:::XXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXMMMMMM~~~.......::XXXXXXXXXXXX::::UUUU:UUUUUUUUUUS..~~~~~~~~~~~.........::::::::XXXXXXXXXXXXXXXXXXX::::.::.....::XXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXMMM~~~~~...a...::XXXXXXXXXXX:::UUUUUUUUUUUUUaUUUS..................b....:....:::::::XXXXXXXXXXXXXXX::::::::...::XXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXMM::::........:::XXXXXXXXXX:::UUUUUUUUUUUUUUUUUUS.......................o....:::::::::::XXXXXXXXXXXXX::::::...::XXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXM:::.....::..:::XXXXX::::::::UUUUUUoUUUUUUUUU~~US.................::...............:::::::XXXXXXXXXXXXXXX::...::XXXXXXXXXMMXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXX::.....:::::::XXXXX:::::::::UaUUUUUUUUUUUU~~~~~S................::::.............__...::::XXXXXXXXXXXXX:::...::XXXXXXXMMMMMMMXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXX::....:::::::XXXXX:::UUUUUUUUUUUUUUUUUU~~~~~~~~~~~............:::::::...~~~......__....D:::XXXXXXXXXXXX::...:::XXXXXXMMMMMMMMXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXX::...:::XXXXXXXXX:::.SUUUUUUUUUUUUUUUUU~~~~~~~~~~~~..~....:::::::XX::...~~~............DD:::XX::::XXXXX::...::XXXXXXXMMMMMMMMXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXX::...::XXXXXXXXXX::..SUUUUUUUUUUUUUUUU~~~~~~~~~~~~~~~~....:::::XXXX::...~~~............DDD::::::::::XX:::...::XXXXXXXMMMMMMMMMMXXXXX",
      "XXXXXXXXXXXXXXXXXXXXX::...::XXXXXXXXX:::...SUUUUUUUUUaUUUUUU~~~~~~~~~~~~~~~....::XXXXXXX::.....b...~~~.b....DDD.::::..:::::::....:::XXXXXXMMMMMMMMMMMXXXX",
      "XXXXXXXXXXXXXXXXXXXX:::...:::XXXXXXX:::....SUUUUUUUUUUUUUUUUU~~~~~~~~~~~~~~~...:::XXXXXX:::........~~~~.~~~.DDD.........::::.....::::XXXXXMMMMMMMMMMMXXXX",
      "XXXXXXXXXXXXXXXXXXX:::....::::XXXXX:::.....S~~~~~~~~UUUUUUUUU~~~~~~~~~~~~~~~....::XXXXXX::........~~~~~~~~~~DDD......o..::.........::::XXMMMMMMMMMMMMMXXX",
      "XXXXXXXXXXXXXXXXXX:::.......:::::::::...a..~~~~~~~~~~~~~~UUUUU~~~~~~~~~~~~~~....::XXXXXX::....~..~~~~~~~~~~~DDD.b...................::::XMMMMMMMMMMMMMXXX",
      "XXXXXXXXXXXXXXXXX:::.........:::::::......~~~MMMMMM~~~~~~~UUUU~~~~~~~~~~~~~~....::XXXXXX::....~~~~~~~~~~~~~~~DD..~~~~.................:::MMMMMMMMMMMMXXXX",
      "XXXXXXXXXXXXXXXX:::......................~~~MMMMMMMMMMMM~~USSSS~~~~~~~~~~~~~....::XXXXX:::...~~~~~~~~~~~~~~~DDD.~~~~~.........~~.......:::MMMMMMMMMMXXXXX",
      "XXXXXXXXXXXXXXX::::..............o......~~~MMMMMMMMMMMMM~~~....S~~~~~~~~~~~~....::XXXXX::....~~~~~~~~~~~~~~~DDD.~~~~~........~~~~.......:::MMMMMMMMMXXXXX",
      "XXXXXXXXXXXXXX:::.....a~................~~MMMMMMMMMMMMMMM~~.....~~~~~~~~~~~~...:::XXXX:::....~~~~~~~~~~~~~~~DDD.~~~~~......~~~~~~~.......:::MMMXXXXXXXXXX",
      "XXXXXXXXXXXXX:::.......~~~~.............~~~MMMMMMMMMMMMMM~~~.....~~~~~~~~~~....::XXXXX::.....~~~~~~~~~~~~~~~....~~~~....~~~~~~MM~~~~......:::MXXXXXXXXXXX",
      "XXXXXXXXXXXX:::.......~~~~~~.............~~MMMMMMMMMMMMMMM~~~..a.~~~~~~~~~.....::XXXX:::.b..~~~~~~~~~~~~~~~~............~~~~MMMMM~~~~......:::XXXXXXXXXXX",
      "XXXXXXXXXXX:::.......~~~~~~~~~..........~~~MMMMMMMMMMMMMMMM~~.....~~~~~~##.....##XXX:::.....~~~~~~~~~~~~~~~~~..........~~~MMMMMMMMM~~~......::XXXXXXXXXXX",
      "XXXXXXXXXX:::.......~~~~~~~~~.....a....~~~MMMMMMMMMMMMMMMMM~~~....~~~~####.....####X::.....~~~~~~~~~~~~~~~~~~..........~~MMMMMMMMMMM~~~.....::XXXXXXXXXXX",
      "XXXXXXXXX:::......~~~~~~~~~..~~........~~~MMMMMMMMMMMMMMMMMM~~.....~#####~~...~~#####:.....~~~~~~~~~~~~~~~~~~~.......~~~~MMMMMMMMMMMM~~b....:::XXXXXXXXXX",
      "XXXXXXXXX::......~~~~~~~~~..~~~~~.......~~MMMMMMMMMMMMMMMMMM~~~.....###~~~~TTT~~~~###.....~~~~~~~~~~~~~~~~~~~.....~~~~~~MMMMMMMMMMMMM~~......:::XXXXXXXXX",
      "XXXXXXXXX::.....~~~~~~~~~.~~~~~~~~~~....~~~MMMMMMMMMMMMMMMMMM~~......~~~~~~TTT~~~~~~.....~~~~~~~~~~~~~~~~~~~..b...~~~~MMMMMMMMMMMMMMM~~.......::XXXXXXXXX",
      "XXXXXXX::::.....~~~~~~~~.~~~~MMM~~~~.....~~MMMMMMMMMMMMMMMMMM~~~.....~~~~~~TTT~~~~~~.....~~~~~~~~~~~~~~~~~~~.....~~~~~MMMMMMMMMMMMMMM~~~......::XXXXXXXXX",
      "XXXXXX::::......~~~~~~~.~~~MMMMMMM~~~....~~~MMMMMMMMMMMMMMMMMM~~.....~~~~~~TTT~~~~~~.....~~~~~~~~~~~~~~~~~~~....~~~~~~~MMMMMMMMMMMMMMM~~......::XXXXXXXXX",
      "XXXXX:::.......~~~......~~~MMMMMMMM~~.....~~~M~~~MMMMMMMMMMMMM~##...TT~~~~~TTT~~~~~TT...##~~~~~~~~~~~~~~~~~~...~~....~~~~MMMMMMMMMMMMM~~.....:::XXXXXXXXX",
      "XXXX:::..................~~~~~~MMMM~~~...a.~~~~~~~~~MMMMMMMMMMM##~~~TTT~~~~TTT~~~~TTT~~~##~~~~~~~~~~~~~~~~~....~......~~~~~~MMMMMMMMMM~~......::XXXXXXXXX",
      "XXXX::....o..............~~~~~~~~MMM~~......~~~.~~~~~~~~~~~MMM###~~~~TTT~~~TTT~~~TTT~~~~###~~~~~~~~~~~~~~...............~~~~~MMMMMMMMM~~~.....::XXXXXXXXX",
      "XXX:::........................~~~~MM~~~............~~~~~~~~~~M##~~~~~~TTT~~TTT~~TTT~~~~~~##~~~~~~~~~~~............b........~~~~~~MMMMMM~~.....:::XXXXXXXX",
      "XXX::...1...........a......o....~~~MM~~~....__.......DDDD.~~~###~~~~~~~TTT~TTT~TTT~~~~~~~###~~~~~~~~~.......................~~~~~~MMMMM~~......::XXXXXXXX",
      "XXX::............................~~MMM~~~...__.......DDDD...~##~~~~~~~~~TTT...TTT~~~~~~~~~##~~~~~~~~....o.......................~~~MMMM~~~.....:::XXXXXXX",
      "XXX:::...........::::............~~MMMM~~~........a..DDDD......~~~~~~~~~~T.....T~~~~~~~~~~...~~~~~~~...............:.............~~MMMM~~~......:::XXXXXX",
      "XXXX::...........:::::......H....~~~~MM~~~...........DDDD.......TTTTTTTTT.......TTTTTTTTT......~~~~~.............:::::...........~~MMMM~~.o......:::XXXXX",
      "XXXX:::.........:::X:::::.........~~~~~~~......H.....DDDD.......TTTTTTTTT...H...TTTTTTTTT.......DDDD.....H......:::::::..........~~~~M~~~.........:::XXXX",
      "XXXXX:::......o:::XXX::::...........~~~~.............~~~~.......TTTTTTTTT.......TTTTTTTTT.......DDDD...........:::XXX::.....H....~~~~~~~...........::XXXX",
      "XXXXXX:::......::XXXXXX::............................~~~~~~....~~~~~~~~~~T.....T~~~~~~~~~~......DDDD..b........::::XX:::............~~~............:::XXX",
      "XXXXXXX:::.....:::XXXXX::::.....................o....~~~~~~~~##~~~~~~~~~TTT...TTT~~~~~~~~~##....DDDD............::::XX::............................::XXX",
      "XXXXXXXX::......::XXXXXX:::::.......................~~~~~~~~~###~~~~~~~TTT~TTT~TTT~~~~~~~###~~~.DDDD........__....::XX:::....o......b...........2..:::XXX",
      "XXXXXXXX:::.....::XXXXXXXX:::::.......a.............~~~~~~~~~~##~~~~~~TTT~~TTT~~TTT~~~~~~##~~~~~~~~~~~~.....__....:::XX::::........................::XXXX",
      "XXXXXXXXX::.....::XXXXXXXXXX:::::.............~~~..~~~~~~~~~~~###~~~~TTT~~~TTT~~~TTT~~~~###MMM~~~~~~~~~~~~~~~~.....::XXX::::..................o....::XXXX",
      "XXXXXXXXX::.....::XXXXXXXXXXXX:::::.....:....~~~~~~~~~~~~~~~~~~##~~~TTT~~~~TTT~~~~TTT~~~##MMMMMMMMMMMM~~~~~~~~~b...:::XXXX::::::::................:::XXXX",
      "XXXXXXXXX::.....::XXXXXXXXXXXXXX::::...::....~~~~~~~~~~~~~~~~~~##...TT~~~~~TTT~~~~~TT...##~MMMMMMMMMMMMMMMMMM~~.....:::XXXX:::::::.....b~.........::XXXXX",
      "XXXXXXXXX::.....::XXXXXXXXXXXXXXXX:::::::...~~~~~~~~~~~~~~~~~~~~.....~~~~~~TTT~~~~~~.....~~MMMMMMMMMMMMMMMMMM~~~.....::XXXXXX:::..~....~~.....::::::XXXXX",
      "XXXXXXXXX::.....:::XXXXXXXXXXXXXXXX:::::....~~~~~~~~~~~~~~~~~~~~.....~~~~~~TTT~~~~~~.....~~MMMMMMMMMMMMMMMMMMM~~~....:::XXX::::..~~~~~~~~.....:::::XXXXXX",
      "XXXXXXXXX::......:::XXXXXXXXXXXXXXXX:::...a.~~~~~~~~~~~~~~~~~~~......~~~~~~TTT~~~~~~.....~~~MMMMMMMMMMMMMMMMMMM~~....:::::::::..~~~~~~~~......::XXXXXXXXX",
      "XXXXXXXXX:::......::XXXXXXXXXXXXX::::::.....~~~~~~~~~~~~~~~~~~~.....###~~~~TTT~~~~###....~~~~MMMMMMMMMMMMMMMMMM~~......:::::...~~~~~~~~......:::XXXXXXXXX",
      "XXXXXXXXXX:::....a:::XXXXXXXXXXX:::::......~~~~~~~~~~~~~~~~~~~~....~#####~~...~~#####~.....~~MMMMMMMMMMMMMMMMMM~~........::..~~~~~~~~~~.....:::XXXXXXXXXX",
      "XXXXXXXXXXX::......:::XXXXXXXXX:::.........~~~~~~~~~~~~~~~~~~~....~~~M####.....####~~~.....~~~MMMMMMMMMMMMMMMMM~~.....b..:..~~~~~~~~~~.....:::XXXXXXXXXXX",
      "XXXXXXXXXXX:::......::XXXXXXXXX::...........~~~~~~~~~~~~~~~~~~....~~MMMM##.....##~~~~~~.....~~MMMMMMMMMMMMMMMM~~~..........~~~~~~~~~~......::XXXXXXXXXXXX",
      "XXXXXXXXXXXX:::.....:::XXXXXXXX::............~~~~~~~~~~~~~~~~..a..~~MMMM~~.....~~~~~~~~~.b..~~~MMMMMMMMMMMMMMM~~............~~~~~~~.......:::XXXXXXXXXXXX",
      "XXXXXXXXXXXXX::......:::XXX::::::....~~~.....~~~~~~~~~~~~~~~.....~~~MMMM~~....~~~~~~~~~~.....~~~MMMMMMMMMMMMMM~~~...............~~........::XXXXXXXXXXXXX",
      "XXXXXXXXXXXXX:::......:::X::::::....~~~~~.DDD~~~~~~~~~~~~~~~.....~~MMMMM~~....~~~~~~~~~~~.....~~~MMMMMMMMMMMM~~~..................b......:::XXXXXXXXXXXXX",
      "XXXXXXXXXXXXXX:::......:::::........~~~~~.DDD~~~~~~~~~~~~~~.....~~~MMMMM~~....~~~~~~~~~~~S.....~~MMMMMMMMMMMM~~........o................:::XXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXX:::......:::.........~~~~~.DDD~~~~~~~~~~~~~~....~~~MMMMMM~~...~~~~~~~~~~~~~SSSSS~~~MMMMMMMMMMM~~.......::::.............:::XXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXX:::......:...........~~~..DD~~~~~~~~~~~~~~~....~~MMMMMMM~~...~~~~~~~~~~~~~~UUUUU~~~~~~MMMMMM~~~.....:::::::...........:::XXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXX:::....................a.DDD~~~~~~~~~~~~~....~~~MMMMMMM~~...~~~~~~~~~~~~~~~UUUUU~~~~~~~~~~~~~~.b...:::XX::::::.....::::XXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXX:::............:.o......DDD~~~~~~~~~........~~~MMMMMMM~~...~~~~~~~~~~~~~~~~UUUUUUUU~~~~~~~~S......::XXXX::::::...::::XXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX:::.......::::::.......DDD..~..~~~..........~~MMMMMMM~~...~~~~~~~~~~~~~~~~UUUUUUUUU~UUUUUUS.....:::XXXXXXX::....::XXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXMXMM:::.....:::::::::.:::.DDD....a.~.....a.....~~~MMMMMM~~...~~~~~~~~~~~~~~~~~UUUUUbUUUUUUUUUS....:::XXXXXXXX::...:::XXXXXMMXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXMMMMMM::...::::XXXX::::::::DDD............~~~....~~MMM~~~~~....~~~~~~~~~~~~~~~~UUUUUUUUUUUUUUUUS..:::XXXXXXXX:::...::XXMMXMMMMMXXXXXXXXXXX",
      "XXXXXXXXXXXXXXMMMMMMM::...:::XXXXXXX:::X::::D............~~~....~~MM~~~~~........~~~~~~~~~~~~UUUUUUUUUUUUUUUUUS.:::XXXXXXXXX::...:::MMMMMMMMMMXXXXXXXXXXX",
      "XXXXXXXXXXXXXXMMMMMMM::...::XXXXXXXXXXXXX::::............~~~....~~~~~~............~~~~~~~~~~~UUUUUUUUUUUUUUUUU::::XXXXXX::::::...::MMMMMMMMMMMMXXXXXXXXXX",
      "XXXXXXXXXXXXXXMMMMMMM::...::XXXXXXXXXXXXXXX:::...:__............~~~~~...............S~~~~~~UUUUUUUUUUUbU:::::::::XXXXX:::::::....::MMMMMMMMMMMMMXXXXXXXXX",
      "XXXXXXXXXXXXXXMMMMMMM::...::XXXXXXXXXXXXXXXX:::.:::_...............~................SU~~~~UUUUUUUoUUUUU::::::::XXXXXX::::.......:::MMMMMMMMMMMMMMXXXXXXXX",
      "XXXXXXXXXXXXXMMMMMMM:::...::::XXXXXXXXXXXXXXX::::::::::.....o.......................SUU~~UUUUUUUUUUUUUU::XXXXXXXXXXXX::........:::MMMMMMMMMMMMMMMXXXXXXXX",
      "XXXXXXXXXXXXXMMMMMMM::....::::::::XXXXXXXXXXXX:::X::::::::.......a........::::::....SUUUbUUUUUUUUUUUUU:::XXXXXXXXXXMM::..b....:::MMMMMMMMMMMMMMMXXXXXXXXX",
      "XXXXXXXXXXXXXMMMMMMM::.......::::::XXXXXXXXXXXXXXXXXXX:::::::..........::::::::::...SUUUUUUUUUUUUUUU::::XXXXXXXXXXXMM::......:::MMMMMMMMMMMMMMMMXXXXXXXXX",
      "XXXXXXXXXXXXXXMMMMMM:::..........:::XXXXXXXXXXXXXXXXXXXXX:::::........:::::XXXX:::::UUUUUUUU:::::::::::XXXXXXXXXXXMMM::..o...::MMMMMMMMMMMMMMMMMXXXXXXXXX",
      "XXXXXXXXXXXXXXMMMMMMM:::......a...::XXXXXXXXXXXXXXXXXXXXXXXX:::......:::XXXXXXXX:::::UUUUUU::::::::::XXXXXXXXXXXXXMMM::.....:::MMMMXMMMMMMMMMMXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXMMMX:::::.......::XXXXXXXXXXXXXXXXXXXXXXXXX:::::.::::XXXXXXXXXXXX:::UUU::::MMMMXXXXMMMMMXXXXXXXXMMM:::...:::MMMMXXXMMMMMMMMMXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXX:::::..o..:::XXXXXXXXXXXXXXXXXXXXXXXXXX::::::::XXXXXXXXXXXXXX::::::::MMMMMXXXMMMMMMMMMXXXXXMMMM:::::::MMMMMXXXXMMMMMMMMXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXX:::....::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::XXXXXXXXXXXXXXXXX:::::XMMMMMMXMMMMMMMMMMMMXXXXMMMMM:::::MMMMMMXXXXXXXXMMMXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXX:::.::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMXXMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXX::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMXXMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMXXMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMXMMMMMMMMMMMMMXXXXMMXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    ],
    // Four guilds: four gates, and a shared slag terrace on each diagonal.
    fourRows: [
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::.....:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.........:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::......2....::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::...........:::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::::.........o.:..::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::..................:::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::......................::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::::...........................:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::..........o...................:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.......................~..........:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::..........::::..........~~..........::XXXXXXXXXX:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::......a..:::::::::.......~~~~........::::XXXXX:::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::........::::XX:::::......~~~~~~~......::::XXX:::::.:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::......:::::XXXXXXX:::......~~~~~~~.......:::::::.....:::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.....::::::XXXXXXXXX::..b....~~~M~~~.......:::::.......::::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::......:::XXXXXXXXXXX:::.......~~~~~~~~.......:...........::..::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::......:::XXXXXXXXXXXX::..........~~~~~~~..b.........:::.........::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::......:::XXXXXXXXXXX::::.......~~...~~~~~~~........::::::........:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::......:::XXXXXXXXXXX::::.......~~~~~..~~~~~~~.....:::::X::::.b..o..::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.....:::XXXXXXXXXXXX::........~~~~~~~~..~~~~~.....:::XXXX:::......:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::....a::XXXXXXXXXXXX:::........~~MMM~~~~..~~~~.....:::XXXXX:::.....::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.....::XXXXXXXXXXXX::.......o.~~MMMMM~~~~..~~......::XXXXXX:::...:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.....::XXXXXXXXXXXX::....H....~~MMMMMM~~~~..~~.....::XXXXXXX:::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.....::XXXXXXXXXXX:::.........~~MMMMMMMM~~~~~~.....::XXXXXXXX:::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.....::XXXXXXXXXXX::.........~~~MMMMMMMMM~~~~~.....:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.....::XXXXXXXXXX:::.........~~MMMMMMMMMMMMM~~......:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXX:::XXXXXXXXXXXXXXXXXXXXXX:::......:::XXXXXXXXX::.........~~~MMMMMMMMMMM~~~~.......:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXX:::::::XXXXXXXXXXXXXXXXXXX:::........:::XXXXXXXX::......~~~~~MMMMMMMMM~~~~~~~.b....o.::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXX::::.::::XXXXXXXXXXXXXXXXXX::.o.......::::XXXXXX:::......~~~~MMMMMMMMM~~~~~...........::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXX::.....:::XXXXXXXXXXXXXXXXX::....~~~....::XXXXXX::......~~~MMMMMMM~~~~~~..............::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX:::..o...::XXXXXXXXXXXXXXXXX::...~~~~~...:::XXXXX::......~~MMMMMMM~~~~~~~..............:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX::.......::XXXXXXXXXXXXXXXXX::...~~~~~..:::::::::::......~~MMMMMM~~~....................::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX::.......::XXXXXXXXXXXXXXXXX::...~~~~~.....::::::::..a...~~MMMM~~~~.........~~~.........:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX:::..a..:::XXXXXXXXXXXXXXXX:::.a..~~............:::......~~~M~~~~~~........~~~~~.........::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX:::....:::XXXXXXXXXXXXXXXX:::USSS...............::::......~~~~~~...........~~M~~~~~~SSSSS:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXX:::...::::XXXXXXXXXXXXX::::::UUUUUSSSS.~~..................~~~~.....b..~~~~~~~MM~~~~~UUUbUU:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXX:::....:::XXXXXXXXXXXXX::::::UUUUUUUUUU~~~~~~~~..a......................~~~~~~MMMMM~~~UUUUUUU::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXX:::....:::XXXXXXXXXXXX::::U::UUUUUU~~~~~~~~~~~~~~....................~~~~~~MMMMMMMM~~~~~UUUUU:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXX::....:::XXXXXXXXXXX:::::UUUUUUUUUUU~~~~~~~~~~~~~~~~~..........__...~~~~~~MMMMMMMM~~~UUUUUUUU:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXX:::...::XXXXXXXX:::::::.SUUUUUUUUUUUU~~~~~~~~~~~~~~~~~.........__..~~~MMMMMMMMMMM~~~UUUUUUUUUU:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXX::...:::XXXXXX::::::...SaUUUUUUUUUUUU~~~~~~~~~~~~~~~~~...........~~~MMMMMMMMMMM~~~UUUUUUUUUUUU:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXX::....::XXXXX:::.......SUUUUUUUUUoUUUU~~~~~~~~~~~~~~~~.....H......~~MMMMMMMMMMM~~UUUUUUUUUUUUUU::::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXX:::...:::::::::.o......SUUUUUUUUUUUUUUU~~~~~~~~~~~~~~~..o........~~~MMMMMMMMMM~~~UUbUUUUUUUUUUUU::::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXX:::...:::::::.........SUU~UUUUUUUUUUUU~~~~~~~~~~~~~~............~~MMMMMMMMMMM~~UUUUUUUUUUUUUUUS......:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX::...:::.............~~~~UUUUUUUUUUU~~~~~~~~~~~~~~~........b...~~MMMMMMMMMMM~~UUUUUUUUoUUUUUUSb....o.::::::::::XXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX::...................~~~~UUUUUUUUUUU~~~~~~~~~~~~~~~~..........~~~MMMMMMMMMMM~~~UUUUUUUUUUU~UUS........::::::::::XXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX:::..................~~~~~UUUaUUUUUU~~~~~~~~~~~~~~~~~~........~~MMMMMMMMMMMM~~UUUUUUUUUUU~~US..~~~............:::XXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXX:::............a......~~M~~~UUUUUUUUUS.~~~~~~~~~~~~~~~~~~~DDDDD~~MMMMMMMMMM~~~~UUUUUUUUUU~~~US.~~~~~............:::XXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXX:::...................~~~MM~~~UUUUUUUUUS~~~~~~~~~~~~~~~~~~~DDDDD~~MMMMMMMMM~~~~UUUUUUUUUU~~~~US.~~~~~.............:::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXX::.........~~~~~~....~~~MMMM~~~~UU~UUUUS.~~~~~~~~~~~~~~~~~~DDDDD~~MMMMMMMM~~~..SUUS~~~UU~~~~~US..~~~~..............:::XXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXX::::...a.~~~~~~~~~~....~~MMMMMM~~~~~~~~USS..~~~~~~~~~~~~~~~~~DDDDD~~MMMMMMMM~~...SSS.~~~~~~~~~~~...~~~.........b......::::XXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXX::::.....~~~~~.~~M~~....~~~~MMMMMM~~~~~~~.....~~~~~~~~~~~~~~~......~~MMMMMMM~~~.....~~~~~~~~~~~~~~........::::::::......::::XXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXX:::.......~~~~..~~M~~~....~~~~MMMMMMMMMM~~...a..~~~~~~~~~~~~~~.....~~~MMMMMM~~~..b..~~~~~~~~~~~~~~~......:::::::::::.......:::XXXXXXXXXXXXXX",
      "XXXXXXXXXXXX:::.......~~~~~.~~~MM~~......~~MMMMMMMMMM~~~......~~~~~~~~~~~~......~~MMMMMM~~~.....~~~~~~~~~~~~~~~....:..:::XXXXXX:::.......:::XXXXXXXXXXXXX",
      "XXXXXXXXXXX:::.......~~~~~.~~~MMM~~......~~MMMMMMMMMMM~~~~......~~~~~~~~~~.....~~~MMMMM~~~.....~~~~~~~~~~~~~~~~....:::::XXXXXXXX:::.......::XXXXXXXXXXXXX",
      "XXXXXXXXXXX::.......~~~~~..~~MMMM~~~~....~~MMMMMMMMMMMM~~~~.....~~~~~~~~##.....##MMMM~~~~.....~~~~~~~~~~~~~~~~~....::::XXXXXXXXXX::::.....::XXXXXXXXXXXXX",
      "XXXXXXXXXXX::......~~~~~~.~~~MMMMM~~~....~~~MMMMMMMMMMMMM~~~.....~~~~~####.....####M~~~~.....~~~~~~~~~~~~~~~~~~...:::XXXXXXXXXXXXX:::.....:::XXXXXXXXXXXX",
      "XXXXXXXXXXX::.....~~~~~~.~~~MMMMMMM~~....~~~~MMMMMMMMMMMMM~~~.....~~#####~~...~~#####~.......~~~~~~~~~~~~~~~~~~...::XXXXXXXXXXXXXXX:::.....::XXXXXXXXXXXX",
      "XXXXXXXXXX:::.....~~M~~..~~MMMMMMMM~~......~~MMMMMMMMMMMMMM~~~......###~~~~TTT~~~~###......~~~~~~~~~~~~~~~~~~~....::XXXXXXXXXXXXXXXX::.b...:::XXXXXXXXXXX",
      "XXXXXXXXXX::......~~~~~.~~~MMMMMMMM~~......~~MMMMMMMMMMMMMMM~~~......~~~~~~TTT~~~~~~......~~~~~~~~~~~~~~~~~~~.....::XXXXXXXXXXXXXXXX::......:::XXXXXXXXXX",
      "XXXXXXXXX:::.....~~~~~..~~MMMMMMMMM~~~...a.~~MMMMMMMMMMMMMMMM~~......~~~~~~TTT~~~~~~.....~~~~~~~~~~~~~~~~~~~~.b...::XXXXXXXXXXXXXXXX:::......::XXXXXXXXXX",
      "XXXXXXXX:::......~~~~~.~~~MMMMMMMMMM~~~~...~~~MMMMMMMMMMMMMMM~~~.....~~~~~~TTT~~~~~~.....~~~~~~~~~~~~~~~~~~~~...::::XXXXXXXXXXXXXXXXX:::.....:::XXXXXXXXX",
      "XXXXXXXX::......~~~~...~~~MMMMMMMMMMM~~~....~~~~~MMMMMMMMMMMMM~##...TT~~~~~TTT~~~~~TT...##~~~~~~~~~~~~~~~~~~~...:::::::XXXXXXXXXXXXXXX::......::XXXXXXXXX",
      "XXXXXXX:::.....~~~~.....~~~~~~~MMMMMMM~~.....~~~~~~~MMMMMMMMMMM##~~~TTT~~~~TTT~~~~TTT~~~##~~~~~~~~~~~~~~~~~~....::::::::::XXXXXXXXXXXX:::.....::::XXXXXXX",
      "XXXXXX:::::..............~~~~~~~~MMMMM~~~.....~.~~~~~~~~~~~MMM###~~~~TTT~~~TTT~~~TTT~~~~###~~~~~~~~~~~..~~~.....:.....::::::XXXXXXXXXXX::.....:::::XXXXXX",
      "XXXXX:::......................~~~~MMMMM~~..........~~~~~~~~~~M##~~~~~~TTT~~TTT~~TTT~~~~~~##~~~~~~~~~~....................::::::XXXXXXXX::........:::XXXXX",
      "XXXX:::...o.........a......o....~~~MMMM~~~..__.......DDDD.~~~###~~~~~~~TTT~TTT~TTT~~~~~~~###~~~~~~~~~.............b........::::::XXXXX:::.........::XXXXX",
      "XXXX::...........................~~MMMMM~~..__.......DDDD...~##~~~~~~~~~TTT...TTT~~~~~~~~~##~~~~~~~~....o.....................::::XXXX::..o.......::XXXXX",
      "XXXX::...........................~~~MMM~~~........a..DDDD......~~~~~~~~~~T.....T~~~~~~~~~~....~~~~~~............................::XXXX::..........:::XXXX",
      "XXXX::..1..........:::......H....~~~~~~~~~...........DDDD.......TTTTTTTTT.......TTTTTTTTT.......~~~~............................::::X:::...........::XXXX",
      "XXXX::............::::::...........~~~~~.......H.....DDDD.......TTTTTTTTT...H...TTTTTTTTT.......DDDD.....H.......~~~~~...........::::::............::XXXX",
      "XXXX::...........:::X::::............................~~~~.......TTTTTTTTT.......TTTTTTTTT.......DDDD...........~~~~~~~~~....H......:::..........3..::XXXX",
      "XXXX:::..........::XXXX::............................~~~~~~....~~~~~~~~~~T.....T~~~~~~~~~~......DDDD..c........~~~MMM~~~...........................::XXXX",
      "XXXXX::.......o..::XXXX::::.....................o....~~~~~~~~##~~~~~~~~~TTT...TTT~~~~~~~~~##~...DDDD.......__..~~MMMMM~~...........................::XXXX",
      "XXXXX::.........:::XXXXX::::::........d.............~~~~~~~~~###~~~~~~~TTT~TTT~TTT~~~~~~~###~~~.DDDD.......__..~~~MMMM~~~....o......c.........o...:::XXXX",
      "XXXXX:::........::XXXXXXXX::::::....................~~~~~~~~~~##~~~~~~TTT~~TTT~~TTT~~~~~~##M~~~~~~~~~~..........~~MMMMM~~~~......................:::XXXXX",
      "XXXXXX:::::.....::XXXXXXXXXXX::::::.....:.....~~~..~~~~~~~~~~~###~~~~TTT~~~TTT~~~TTT~~~~###MMM~~~~~~~~~~~.~.....~~~MMMMM~~~~~~~~..............:::::XXXXXX",
      "XXXXXXX::::.....:::XXXXXXXXXXXX::::::::::....~~~~~~~~~~~~~~~~~~##~~~TTT~~~~TTT~~~~TTT~~~##MMMMMMMMMMM~~~~~~~.....~~MMMMMMM~~~~~~~.....~~~~.....:::XXXXXXX",
      "XXXXXXXXX::......::XXXXXXXXXXXXXXX:::::::...~~~~~~~~~~~~~~~~~~~##...TT~~~~~TTT~~~~~TT...##~MMMMMMMMMMMMM~~~~~....~~~MMMMMMMMMMM~~~...~~~~......::XXXXXXXX",
      "XXXXXXXXX:::.....:::XXXXXXXXXXXXXXXXX::::...~~~~~~~~~~~~~~~~~~~~.....~~~~~~TTT~~~~~~.....~~~MMMMMMMMMMMMMMM~~~...~~~~MMMMMMMMMM~~~.~~~~~......:::XXXXXXXX",
      "XXXXXXXXXX::......:::XXXXXXXXXXXXXXXX::...d.~~~~~~~~~~~~~~~~~~~~.....~~~~~~TTT~~~~~~......~~MMMMMMMMMMMMMMMM~~.c...~~~MMMMMMMMM~~..~~~~~.....:::XXXXXXXXX",
      "XXXXXXXXXX:::......::XXXXXXXXXXXXXXXX::.....~~~~~~~~~~~~~~~~~~~......~~~~~~TTT~~~~~~......~~~MMMMMMMMMMMMMMM~~......~~MMMMMMMM~~~.~~~~~......::XXXXXXXXXX",
      "XXXXXXXXXXX:::...d.::XXXXXXXXXXXXXXXX::....~~~~~~~~~~~~~~~~~~~......###~~~~TTT~~~~###......~~~MMMMMMMMMMMMMM~~......~~MMMMMMMM~~..~~M~~.....:::XXXXXXXXXX",
      "XXXXXXXXXXXX::.....:::XXXXXXXXXXXXXXX::...~~~~~~~~~~~~~~~~~~.......~#####~~...~~#####~~.....~~~MMMMMMMMMMMMM~~~~....~~MMMMMMM~~~.~~~~~~.....::XXXXXXXXXXX",
      "XXXXXXXXXXXX:::.....:::XXXXXXXXXXXXX:::...~~~~~~~~~~~~~~~~~~.....~~~~M####.....####~~~~~.....~~~MMMMMMMMMMMMM~~~....~~~MMMMM~~~.~~~~~~......::XXXXXXXXXXX",
      "XXXXXXXXXXXXX::.....::::XXXXXXXXXX::::....~~~~~~~~~~~~~~~~~.....~~~~MMMM##.....##~~~~~~~~.....~~~~MMMMMMMMMMMM~~....~~~~MMMM~~..~~~~~.......::XXXXXXXXXXX",
      "XXXXXXXXXXXXX::.......:::XXXXXXXX:::::....~~~~~~~~~~~~~~~~.....~~~MMMMM~~~.....~~~~~~~~~~......~~~~MMMMMMMMMMM~~......~~MMM~~~.~~~~~.......:::XXXXXXXXXXX",
      "XXXXXXXXXXXXX:::.......:::XXXXXX:::..:....~~~~~~~~~~~~~~~.....~~~MMMMMM~~......~~~~~~~~~~~~......~~~MMMMMMMMMM~~......~~MM~~~.~~~~~.......:::XXXXXXXXXXXX",
      "XXXXXXXXXXXXXX:::.......:::::::::::......~~~~~~~~~~~~~~~..d..~~~MMMMMM~~~.....~~~~~~~~~~~~~~..c...~~MMMMMMMMMM~~~~....~~~M~~..~~~~.......:::XXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXX::::......::::::::........~~~~~~~~~~~~~~.....~~~MMMMMMM~~......~~~~~~~~~~~~~~~.....~~~~~~~MMMMMM~~~~....~~M~~.~~~~~.....::::XXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXX::::......d.........~~~...~~~~~~~~~~~.SSS...~~MMMMMMMM~~DDDDD~~~~~~~~~~~~~~~~~..SSU~~~~~~~~MMMMMM~~....~~~~~~~~~~.c...::::XXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXX:::..............~~~~..SU~~~~~UU~~~SUUS..~~~MMMMMMMM~~DDDDD~~~~~~~~~~~~~~~~~~.SUUUU~UU~~~~MMMM~~~....~~~~~~.........::XXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXX:::.............~~~~~.SU~~~~UUUUUUUUUU~~~~MMMMMMMMM~~DDDDD~~~~~~~~~~~~~~~~~~~SUUUUUUUUU~~~MM~~~...................:::XXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXX:::............~~~~~.SU~~~UUUUUUUUUU~~~~MMMMMMMMMM~~DDDDD~~~~~~~~~~~~~~~~~~~.SUUUUUUUUU~~~M~~......c............:::XXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXX:::............~~~..SU~~UUUUUUUUUUU~~MMMMMMMMMMMM~~........~~~~~~~~~~~~~~~~~~UUUUUUcUUU~~~~~..................:::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXX::::::::::........SUU~UUUUUUUUUUU~~~MMMMMMMMMMM~~~..........~~~~~~~~~~~~~~~~UUUUUUUUUUU~~~~...................::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXX::::::::::.o....dSUUUUUUoUUUUUUUU~~MMMMMMMMMMM~~...d........~~~~~~~~~~~~~~~UUUUUUUUUUU~~~~.............:::...::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::......SUUUUUUUUUUUUUUU~~MMMMMMMMMMM~~............~~~~~~~~~~~~~~UUUUUUUUUUUU~UUS.........:::::::...:::XXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::::::UUUUUUUUUUUUdUU~~~MMMMMMMMMM~~~........o..~~~~~~~~~~~~~~~UUUUUUUUUUUUUUUS......o.:::::::::...:::XXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::::::UUUUUUUUUUUUUU~~MMMMMMMMMMM~~......H.....~~~~~~~~~~~~~~~~UUUUoUUUUUUUUUS.......:::XXXXX::....::XXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::UUUUUUUUUUUU~~~MMMMMMMMMMM~~~...........~~~~~~~~~~~~~~~~~UUUUUUUUUUUUcS...::::::XXXXXX:::...::XXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::UUUUUUUUUU~~~MMMMMMMMMMM~~~..__.........~~~~~~~~~~~~~~~~~UUUUUUUUUUUUS.:::::::XXXXXXXX::...:::XXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::UUUUUUUU~~~MMMMMMMM~~~~~~...__..........~~~~~~~~~~~~~~~~~UUUUUUUUUUU:::::XXXXXXXXXXX:::....::XXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::UUUUU~~~~~MMMMMMMM~~~~~~....................~~~~~~~~~~~~~~UUUUUU::U::::XXXXXXXXXXXX:::....:::XXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::UUUUUUU~~~MMMMM~~~~~~......................c..~~~~~~~~UUUUUUUUUU::::::XXXXXXXXXXXXX:::....:::XXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::UUdUUU~~~~~MM~~~~~~~..d.....~~~~..................~~.SSSSUUUUU::::::XXXXXXXXXXXXX::::...:::XXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::SSSSS~~~~~~M~~...........~~~~~~......::::...............SSSU:::XXXXXXXXXXXXXXXX:::....:::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.........~~~~~........~~~~~~M~~~......:::............~~..c.:::XXXXXXXXXXXXXXXX:::..c..:::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.........~~~.........~~~~MMMM~~...c..::::::::.....~~~~~...::XXXXXXXXXXXXXXXXX::.......::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::....................~~~MMMMMM~~......:::::::::::..~~~~~...::XXXXXXXXXXXXXXXXX::.......::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::..............~~~~~~~MMMMMMM~~......::XXXXX:::...~~~~~...::XXXXXXXXXXXXXXXXX::...o..:::XXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::..............~~~~~~MMMMMMM~~~......::XXXXXX::....~~~....::XXXXXXXXXXXXXXXXX:::.....::XXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::...........~~~~~MMMMMMMMM~~~~......:::XXXXXX::::.......o.::XXXXXXXXXXXXXXXXXX::::.::::XXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.o....d.~~~~~~~MMMMMMMMM~~~~~......::XXXXXXXX:::........:::XXXXXXXXXXXXXXXXXXX:::::::XXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.......~~~~MMMMMMMMMMM~~~.........::XXXXXXXXX:::......:::XXXXXXXXXXXXXXXXXXXXXX:::XXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::......~~MMMMMMMMMMMMM~~.........:::XXXXXXXXXX::.....:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.....~~~~~MMMMMMMMM~~~.........::XXXXXXXXXXX::.....::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::XXXXXXXX::.....~~~~~~MMMMMMMM~~.........:::XXXXXXXXXXX::.....::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::::XXXXXXX::.....~~..~~~~MMMMMM~~....H....::XXXXXXXXXXXX::.....::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::...:::XXXXXX::......~~..~~~~MMMMM~~.o.......::XXXXXXXXXXXX::.....::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.....:::XXXXX:::.....~~~~..~~~~MMM~~........:::XXXXXXXXXXXX::c....::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::......:::XXXX:::.....~~~~~..~~~~~~~~........::XXXXXXXXXXXX:::.....::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::..o..d.::::X:::::.....~~~~~~~..~~~~~.......::::XXXXXXXXXXX:::......::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::........::::::........~~~~~~~...~~.......::::XXXXXXXXXXX:::......:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::.........:::.........d..~~~~~~~..........::XXXXXXXXXXXX:::......:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::..::...........:.......~~~~~~~~.......:::XXXXXXXXXXX:::......:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::::::.......:::::.......~~~M~~~....d..::XXXXXXXXX::::::.....:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::::.....:::::::.......~~~~~~~......:::XXXXXXX:::::......:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.:::::XXX::::......~~~~~~~......:::::XX::::........:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::::XXXXX::::........~~~~.......:::::::::..c......::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::XXXXXXXXXX::..........~~..........::::..........:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::..........~.......................:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::...................o..........:::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::...........................::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::::......................::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::::..................::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::..:.o.........::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::...........::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::....4......::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.........:::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::.....:::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    ],
  },
  {
    id: "aqueduct-courts",
    name: "Aqueduct Courts",
    blurb: "Built for Bonfire. A walled canal town in the snow, five-sided, with the aqueduct pouring in at the top. Clean main streets join the gates, the courts and Fountain Square. The outer lanes and the back lanes run out over thin ice: quicker, until it breaks behind you. Two lantern bridges stay up only while their lamps burn.",
    // Drawn whole at play size: streets, canals, thin ice, houses (#), snowed-in gardens (N) and open sky (X) beyond the wall.
    scale: 1,
    rings: [],
    gimmicks: { thinIce: true, lanterns: true, townWall: [[0, -64], [63, -17], [40, 58], [-40, 58], [-63, -17]] },
    dress: [
      { kit: "plain-bridge", x: -14.4, y: 0, turn: 1 }, { kit: "plain-bridge", x: 14.4, y: 0, turn: 1 },
      { kit: "plain-bridge", x: -20, y: 30, turn: 1 }, { kit: "plain-bridge", x: 20, y: 30, turn: 1 },
      ...AQUEDUCT_SQUARE,
    ],
    hearths: "clockwise",
    modes: ["bonfire"],
    bonfireSeconds: 240,
    bonfireHold: 92,
    bonfireTravel: 8,
    wisps: 15,
    gateWisps: 2,
    spawnBand: [3, 70],
    // Three and four guilds: a square town with its corners cut, a gate in each corner ward and a canal arm
    // down each side. The streets, canals and ice are the same turned a quarter; the houses are not.
    fourRows: AQUEDUCT_FOUR_ROWS,
    four: {
      whole: true,
      plots: AQUEDUCT_FOUR_PLOTS,
      dress: [...AQUEDUCT_FOUR_BRIDGES.map(([x, y, turn]) => ({ kit: "plain-bridge", x: x!, y: y!, turn: turn! })), ...AQUEDUCT_SQUARE],
      // The wall's first corner is the water gate, where the aqueduct comes in over the north side.
      gimmicks: { townWall: [[0, -58], [46, -58], [58, -46], [58, 46], [46, 58], [-46, 58], [-58, 46], [-58, -46], [-46, -58]] },
      bonfireSeconds: 540,
    },
    rows: [],
    plots: [[-31,-1,3,3],[-34,-1,3,4],[-41,-1,4,4],[-43,-4,3,3],[-52,-1,3,4],[-53,-4,4,3],[-43,-6,2,2],[-51,-9,3,3],[-53,-11,3,2],[-57,-12,3,2],[-18,-7,3,3],[-26,-11,4,3],[-29,-11,3,3],[-31,-12,2,3],[-38,-16,3,4],[-40,-15,2,3],[-42,-16,2,3],[-42,-19,3,3],[-50,-21,2,3],[-52,-22,2,2],[-16,-10,2,3],[-23,-15,3,4],[-29,-16,4,3],[-36,-18,3,2],[-38,-21,4,3],[-42,-23,2,3],[-41,-25,3,2],[-49,-24,2,2],[-14,-12,2,2],[-20,-18,3,4],[-25,-20,4,3],[-37,-24,3,3],[-36,-28,4,3],[-34,-30,2,2],[-38,-27,2,3],[-12,-14,2,2],[-17,-19,2,3],[-20,-24,3,3],[-24,-26,3,2],[-26,-28,2,3],[-28,-29,2,3],[-29,-31,2,2],[-10,-16,2,3],[-15,-21,2,3],[-15,-29,3,4],[-18,-31,3,4],[-21,-31,3,3],[-23,-33,2,3],[-25,-35,2,3],[-22,-37,3,2],[-8,-17,3,2],[-12,-26,2,3],[-19,-38,3,3],[-15,-39,3,3],[-18,-47,2,3],[-20,-46,2,2],[-6,-20,3,3],[-6,-22,3,2],[-5,-25,3,3],[-11,-30,3,3],[-11,-34,3,4],[-11,-38,3,4],[-11,-40,3,2],[-14,-48,4,3],[-9,-49,4,3],[-16,-48,2,3],[-4,-48,2,3],[-5,17,3,4],[-2,28,2,3],[-4,31,2,3],[-6,35,2,3],[-6,38,4,3],[-7,42,2,3],[-8,45,3,2],[-6,47,3,2],[-3,46,3,3],[-12,53,4,3],[-6,54,3,2],[-8,54,2,2],[-6,21,3,2],[-7,23,3,2],[-9,25,3,2],[-10,27,3,2],[-11,29,3,2],[-12,31,3,2],[-17,44,3,3],[-16,48,4,4],[-11,18,2,3],[-17,27,2,3],[-15,30,3,2],[-20,37,3,3],[-20,40,3,4],[-24,41,4,3],[-23,25,3,3],[-26,33,3,3],[-30,38,3,2],[-31,40,3,2],[-26,44,2,2],[-34,40,3,3],[-17,14,3,2],[-18,16,3,2],[-26,22,4,3],[-26,25,3,3],[-29,33,3,4],[-33,33,4,3],[-35,31,2,3],[-32,36,2,3],[-39,38,3,4],[-36,40,2,3],[-42,36,3,4],[-23,13,4,3],[-25,17,2,3],[-26,20,2,2],[-32,19,3,3],[-33,22,3,3],[-41,27,3,2],[-43,25,3,2],[-42,29,3,3],[-42,32,3,3],[-24,10,2,3],[-32,12,4,4],[-32,16,3,3],[-34,15,2,3],[-34,18,2,3],[-39,14,2,3],[-47,20,4,3],[-45,23,3,2],[-49,17,4,3],[-23,6,3,4],[-30,7,3,3],[-30,10,3,2],[-34,8,3,3],[-34,11,2,3],[-41,9,4,3],[-40,12,3,2],[-50,12,4,3],[-49,15,3,2],[-18,3,3,4],[-22,2,3,3],[-29,2,3,3],[-29,5,3,2],[-34,3,4,3],[-34,6,3,2],[-40,3,3,3],[-40,6,3,3],[-42,6,2,3],[-43,3,2,3],[-51,10,3,2],[-53,3,4,3],[-52,6,3,3],[-28,0,2,2],[-44,0,2,3]],
    fullRows: [
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMXXWXXXXXWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMXWXXXXXWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMWXXXXXWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMWMXXXXWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMWMXXXXWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMWXXXXXWXXXXXXXXMXXMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMWXXXXXWXXXXXXXMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMXXXMMMMMMXXXXMMMMMMMMMMMMMMMMWXXXXXWXXXXXMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMXXXMMMMMMMMMMMMMMMWXX~XXWXXXXXMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMXXMMMMMMMMMMMMMMXWX~~~XWXXXXMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMXXMMMMMMMMMMMMMMXW~~~~~WXXXXMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMXMMMMMMMMMMMMMMXW~~~~~WXXXXXMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMXXXXXXMMMMMMMMMXW~~~~~WXXXXXXMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMXXXXXXXMMMMMMMXXW~~~~~WXXXXXXMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMXXXXXXXXMMMMXXXXW~~~~~WXXXXXXXMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXMMXXXXXW~~~~~WXXXXXXXXMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXW~~~~~WXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXX~~~~~XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXX~~~~~XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXWW~~~~~WWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXWWW~~~~~WWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXWWWW~~~~~WWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMXXMMMMMMXXXMMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXWWWWNN~~~~~NNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMXXMMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXWWWWNNN~~~~~NNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMXXMMMMMMMMMMMMMMMMMXXXXXXXXXXXXWWWWNNNN~~~~~NNNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMXXXMMMMMMMMMMMMMMMXXXXXXXXXXXWWWWNNNNNN~~~~~NNNNNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMXXXXMMMMMMMMMMMMMXXXXXXXXXXXWWWWNNNNNNN~~~~~NNNNNNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMXXXXXMMMMMMMMMMMXXXXXXXXXXXWWWWNNNNNNNN~~~~~NNNNNNNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXWWWWNNNNNNNNNN~~~~~NNNNNNNNNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXWWWWNNNNNNNNNNN~~~~~NNNNNNNNNNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXWWWWNNNNNNNNNNNN~~~~~NNNNNNNNNNNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXWWWWNNNNNNN####NNN~~~~~NNN####NNNNNNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXWWWWN######N####N##~~~~~##N####N######NWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXWWWW########N####N##~~~~~##N####N########WWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXMXXXXXXXXMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXWWWW##########UUUUUU##~~~~~##UUUUUU##########WWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXMMMMMXXXXXXXMMMMMMMMMMMMMMMXXXXXXXXXXXXXXWWWWN####UUUUaUUUUUULUUGGGGGUULUUUUUUbUUUUU###NWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXMMMMMMMMXXXXXMMMMMMMMMMMMMMXXXXXXXXXXXXXXWWWWNNUUUUUUUUUUUUUUUUUUGGGGGUUUUUUUUUUUUUUUUUUNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXMMMMMMMMMXXXXXMMMMXMMMMMMMMXXXXXXXXXXXXXWWWWN*UUUUUUUUUUUUUUUUUUUUGGGGGUUUUUUUUUUUUUUUUUUUUNNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXMMMMMMMMMMMXXXXMMXXXXMMMMMMMXXXXXXXXXXXXWWWW****UUUUUUUUUUUUUUUUUUN~~~~~NUUUUUUUUUUUUUUUUUU***NWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXMMMMMMMMMMMMMXXXXXXXXXXXXMMMMXXXXXXXXXXXXWWW*******UUUUUUUUUUUUUUUUUN~~~~~NUUUUUUUUUUUUUUUUUU******WWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXWWUUU*******UUUUUUUNN###SSSSSN~~~~~NSSSSS###NNNUUUUUU*******UUWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXUUUUUU*******UUUNN###N###.....N~~~~~N.....###N###NNNUU*******UUUUUUXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXUUUUUUUU******N###N###N###....aN~~~~~Nb....###N###N###NU*****UUUUUUUUXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXMMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXWUUUUUUUUUU***######N###N###.....N~~~~~N.....###N###N######***UUUUUUUUUUWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXWUUUUUUUUUUUNNN######NNNNN###.....N~~~~~N.....###NNNNN######NNUUUUUUUUUUUUWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXX**UUUUUUUUUNN##NNNNNNNNNNNN###.*...N~~~~~N..***###NNNNNNNNNNNN##NNUUUUUUUUU*WXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXW****UUUUUaUUUN##NNNNNNNNNNNN###***..N~~~~~N.****###NNNNNNNNNNNN##NNUUbUUUUU*****XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXMMMMMMMMMMMMMMXXXXXXXXXXXXXXXX*******UUUUUUUUU####NNNNNNNNNN###****.N~~~~~N.****###NNNNNNNNNN####UUUUUUUUUU*****WXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXMMMMMMMMMMMMXXXXXXXXXXXXXXXXW*******UUUUUNUUUUN##NNNNNNNNNN###****.N~~~~~N..***###NNNNNNNNNN##NUUUUUUUUUUU******WXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXMMMMMMMMMMMMXXXXXXXXXXXXXXWW.*******UNSSS##USSS########NNNN###.**..N~***~N..***###NNNN########SSSU##SSSUU******..WWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXMMMMMMMMMXXXXXXXXXXXXXXXXWW...*****.##...##N....N######NNNN###.....N*****N......##NNNN######.....N#....##******...WWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXMMXXXXXXXXXXXXXXXXWW........NN##....##N....#########N###.....N*****NN.....##N########.....N##....##NN***.....WWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWW........N####....####......######N###.....N*****NN.....##N######N....N####....####N........WWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWW........######.~*~####N.......N###NNN......N*****NN.....NNN###NNN....NN####.*~N######........WWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXMXXXXXXXXXXXXXXXXXXXXWWWW.......N######******#####......#####N.....NN*****NN......#####N.....#####******######N.......WWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXMMMMMMXXXXXXXXXXXXXXXXWWWWN......#####NNN********N###NN......N##.....###~***~###.....##NN......N###N********NNN#####.....NNWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXMMMMMMMMXXXXXXXXXXXXXXXWWWW##*****.###N###*********~NNNN###.....##.....###~~~~~###.....##......##NNNNN*********###N###.*****##WWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXMMMMMMMMMXXXXXXXXXXXXXXWWWWN##*****##NNN###*********~NNNN###N.....N.....###~~~~~###............###NNNN~*********~##NNN#.******#NWWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXMMMMMMMMMMXXXXXXXXXXXWWWW##NN******##NNN###*********NNNNN###NNN........###N~~~~~N##..........NN###NNNN***********##NNN##******NN##WWWWXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXMMMMMMMMMXXXXXXXXXX.....####******##NN####*********~NNNNNNNNN##..a....###N~~~~~N###....b.N##NNNNNNNNN~*********~###NN##******####.....XXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXMMMMMMMMMMXXXXXXXX.......N##*******NNN####*********####NNNNNN##N......###N~~~~~N###......N##NNNNNN###~*********####NNNN******##N.......XXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXMMMMMMMMMMXXXXXXW.........##******###N####*********####NNNN####.......###N~~~~~N###N......####NNNN####*********####N###******##.........WXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXMMMMMMMMMXXXXXXWW...11.....N******###NNN###*******~####N#####N.......N###N~~~~~N###NN......N#####N####~*******###NNN###.****.N.....22...WWXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXMMMMMMMMXXXXXWWW....11............###NNN###.~~*~~NNNNNNN#####.......###NNN~~~~~NNN###N......#####NNNNNNNN~*...###NNN###............22...WWWWXXXXXXXXXXXXXXXXXXX",
      "XXXXXXMMMMMMMXXXXXXXWWN.................##NN###N.....####NNNNN###N......#####NNN~~~~~NNN#####......N###NNNNN####.....N###NN##N................NWWXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXMMXXXXXXXXWWW.................#######N.....####NN######......N##NN~~~~~~~~~~~~~NN##N.......#####NN####N....N#######N................WWWXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXWWWN................#######.....N####NN###NN......####~~~~~~~~~~~~~~~~~####.......N###NN####NN....#######................NWWWXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXWWNN.................#####....NNNNNNNN###N......N##*~~~~~~~~~~~~~~~~~~~*##N.......###NNNNNNNN....#.###.................NNWWXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXWWWN###.N.....................##NNNNNN###..a...##N****~~~~.......~~~~****N##...b..###NNNNNN##......................N###NWWWXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXWWWN###N###...................#########N......N##*****~~.a.......b.~~*****##N......N#########....................##N###NWWWXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXWWNNNNN###NN.................#########N.....##N******W..WWW...WWW...******N##......########...................N###NNNNNWWXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXWWNNNNNNN###......a...........N#######......##N~****..WWWWW...WWWWW..****~N##N.....#######N...........b......###NNNNNNNWWXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXWWWNNNNNN###.....................NNNN......N##~~***..WWW.W.....W.WWW..***~~##NN.....NNNN....................*###NNNNNNWWWXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXWWNNNNNN###***.........H...........N.....###N~~~~..WWW...........WWW.W~~~~N###.....NN..........H.........***###NNNNNNWWXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXWWNNNNNNNN*****.##......................N###~~~~~.WWWW...........WWWW.~~~~~###N......................##.*****NNNNNNNNWWXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXWWWNNNNNN*******##............a..........###~~~~..WW....~~...~~....WW..~~~~##...........b............##.******NNNNNNWWWXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXWWWNNN####******###.........................~~~~.WW....~~~...~~~....WW.~~~~.........................###*******###NNNWWWXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXWWNNN####******###.........................~~~..WWW..~~~.....~~~..WWW..~~~.........................###N*****####NNNWWXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXWWWNN####******###N.......N................~~~..WW...~~.......~~...WW..~~~........................N###N*****####NNWWWXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXWWWNNN###.*****NN####...######............aDDD.........................DDDb...........N######...####NNN.****###NNNWWWXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXWWNNN###.....##N####...########...........DDD............H............DDD...........########...####N##.....###NNNWWXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXWWWNN###.....##N####...########...........DDD.........................DDD...........########...####N##.....###NNWWWXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXWWWNN###.....##N####...###NN###....###....~~~..WW...~~.......~~...WW..~~~...N###....###NN###...####N#......###NNWWWXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXWWN####......##N###...####N###...N###N###~~~..WWW..~~~.....~~~..WWW..~~~###N###N...###N####...###N##......####NWWXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXWWN####..**..##N###...####N###.a.N###N###~~~~.WW....~~~...~~~....WW.~~~~###N###N.b.###N####...###N##****..####NWWXXXXXXXXXXMMXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXWWW####N*****##N###...####N###...NNNNN###~~~~..WW....~~...~~....WW..~~~~###NNNNN...###N####...###N##*****N####WWWXXXXXXXXMMMMMXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXWWN###*******#####...###NN###...###NN###~~~~~.WWWW...........WWWW.~~~~~###NN###...###NN###...#####******N###NWWXXXXXXXMMMMMMMXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXWWN###*******#####...###N###....###NNNNNN~~~~W.WWW...........WWW..~~~~NNNNNN###...N###N###...#####*******###NWWXXXXXXXMMMMMMMMXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXWWW###*******#####...###N###....###NNNNNN~~~~~..WWW.W.....W.WWW..~~~~~NNNNNN###....###N###...#####*******###WWWXXXXXXXMMMMMMMMXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNNN********####...###N###...N###NNNNNNN~~~~~..WWWWW...WWWWW..~~~~~NNNNNNN###....###N###...####.*******NNNWWWXXXXXXXMMMMMMMMXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXWWN###******.####..a###N###**.##NNNNNNNNN~~~~~~...WWW...WWW..W~~~~~~NNNNNNNNN#...*###N###b..####.*******##NWWXXXXXXXXXXMMMMMXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXWWW###N****..####...##NN###***##NNNNNNNNNN~~~~~~~...........~~~~~~~NNNNNNNNNN##***###NN##...####.*****N###WWWXXXXXXXXXXMMMMXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWN####.....N###...######****##NNNNNNNNNN~~~~~~~~~L.....L~~~~~~~~~NNNNNNNNNN##****######...###N....*####NWWWXXXXXXXXXXXMMXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWN####.....N###...######*****####NNNNNNN~~~~~~~~~~~GGG~~~~~~~~~~~~NNNNNN####N****######...###......####NWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWW####......N##...NN####*****####NN###N~~~~~~~~~~~~GGG~~~~~~~N~~~~N###NN####*****####NN...##N......####WWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWN###......N##...######****N####NN###***~~NNN~~~~~GGG~~~~~NNN~~***###NN####N****######...##N......###NWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWN###....***##...#####N..*.NNNNNN###****~NNNNNNNN.....NNNNNNNN~***N###NNNNNNN**.N#####....#.**...N###NWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWN####..******...#####....##NNNNN###*****NNNNN###.....###NNNNNN****###NNNNN##...N#####....*****..####NWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWW####.*******...#####....##NNNNNNN*****##NNNN###.....###NNNN##*****NNNNNNN##....#####...******.N####WWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWW####N*******...#####.a..##NNNNNN~****N##NNNN###.....###NNNN##N****~NNNNNN##..b.#####N..*******N####WWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNN####*****....#####...##NNNNNNN~~~*~N##NNNN###.....###NNNN##NN*~~~NNNNNNN#....#####N..******####NNWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWN####*****....NN###...##NNNNNN~~~~~NNNNNNN###......N###NNNNNNN~~~~~NNNNNN##...###NNN...*****####NWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWN####..**....NN###....####NNN~~~~~NNNNNNNN###.......###NNNNNNNN~~~~NNNN####...N###NN...***..####NWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNN###........N###....####NNN~~~~~NNNNNNN###.........###NNNNNNN~~~~~NNN####....###N........###NNNWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNN###N........###....####NN~~~~~NNNNNNNN###..........##NNNNNNNN~~~~~NN####....###........N###NNWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNNNN###.........N...N######~~~~NNNNNNN###N**...N.....N###NNNNNNN~~~~######N...NN........###NNNNWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNNN###N............N######~~~~NNNNNNN###****..N...***###NNNNNNN~~~~######N.............###NNNNWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNNNNN###...........N######~~~##NNNNN###******NNN.****N###NNNNN##~~~~#####N............##NNNNNWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNNNNN###.................~~~~##NNNNN###*****##N##*****###NNNNN##~~~~..................##NNNNNWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNNN###..................DDDD##NNNN###..****##N##*****.###NNNN##NDDD..............N...###NNNNWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNNN###....N.............DDDD.N###N###...**N##N##N***...##N###NN.DDDD............NN...###NNNNWWXXXXXXXXXMMMXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNNN###....##...a.......DDDD...######.....##NNNNN##.....######N..DDDD.......b...##N...###NNNWWWXXXXXXXXMMMMMMXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNN###...N##N..........~~~~....NN###.....##NNNNN##N.....##NNN...~~~~.........NN##....###NNNWWXXXXXMMMMMMMMMMMXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNN###....############N~~~~.....NNN.....N##NNNNN##N......NNN.....~~~~###########.....###NNNWWXXXXMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNN###**...N##########~~~~.......a......NNNNNNNNNNNN.....b.......~~~~##########N..***###NNWWWXXXXMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNNNNN****..##########~~~~.............##NNNNNNNNN##.............~~~~##########...***NNNNNWWWXXXXMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXMMMMXXXXXXXWWNN###****..N##N###NN~~~~~N............##NNNNNNNNN##N............N~~~~NN###N##...****###NNWWXXXXXMMMMMMMMMMMMMMXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXMMMMMXXXXXXXWWWN###****...##NNNNN~~~~~###...........##NNNNNNNNN##...........###~~~~~NNNNN##...****###NWWWXXXXXMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMXXXXXWWWN######....#####N~~~~~~###...........####NNNNN####...........###N~~~~~N#####....######NWWWXXXXXMMMMMMMMMMMMMXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMXXXXXXWWN######....NN###*~~~~~N###.....H.....####NNNNN####.....H.....###N~~~~~*###NN...N######NWWXXXXXXMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXMMMMMMMMMXXXXXXWWNNNN###########****~NNN###...........####NNNNN####...........###NN~~****###########NNNNWWXXXXXXMMMMMMMMMMMMXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXMMMMMMMMXXXXXXXWWWNNN###########****#######...........NNNNNNNNNNNNN...........######~*****##########NNNWWWXXXXXXXXMMMMMMMMMXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXMMMMMMXXXXXXXXWWNNNNNN#####NN*****#######..........##NNNNNNNNNNN##.........N#######******N#####NNNNNNWWXXXXXXXXXXXXXXMMXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXMMMMXXXXXXXXXWWNNNNNNN~~~~~~****N#######N.......a.##NNNNNNNNNNN##Nb......NN#######N****~~~~~~~NNNNNNWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNNNNN~~~~~~~***##NNNNNNN###......N##NNNNNNNNNNN##N.....N###NNNNNNN##***~~~~~~~NNNNNWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNNNN~~~***~~~*##NNNNNNN###N.....###NNNNNNNNNNN###.....N###NNNNNNN##*~~~***~~~~NNNNWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNNN~~~*****~~~~NNNNNNNN###N.....###NN###N###NN###.....N###NNNNNNNN~~~~*****~~~NNNNWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNN~~~*******~~~NNNNNNNNNNNN...***N######N######N***..NNNNNNNNNNNNN~~~*******~~~NNWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNN~~~*******~~~NNNNNNNNN####******######N######N****.####NNNNNNNNN~~~*******~~NNNWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNN~~*******~~NNNNNNNNNN####*******...N...N...*******####NNNNNNNNN~~~*******~~NNNWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNN~~~*****~~~NNNNNNNNNN####*******...........*******####NNNNNNNNNN~~~*****~~~NNWWWXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNN~~~~***~~~~NNNNNNNNNN####*******...........*******####NNNNNNNNNN~~~~***~~~~NNWWWXXXXXXXXMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNN~~~~~~~~~~~NNNNNNNNNNNNNNN****.............******NNNNNNNNNNNNNNN~~~~~~~~~~NNNWWXXXXXXMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNNN~~~~~~~~NNNNNNNNNNNNNNN####*...............***##NNNNNNNNNNNNNNN~~~~~~~NNNNNWWXXXXMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWNNNNNNNN~~NNNNNNNNNNNNNNNN#########......N#########NNNNNNNNNNNNNNNNNNNNNNNNNNWWWXXXMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWNNNNNNNNNNNNNNNNNNNNNNNNNN#########NN...NN#########NNNNNNNNNNNNNNNNNNNNNNNNNNWWXXXXMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWXXXXMMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWXXXXXMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWXXXXXMMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXMMXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    ],
  },
  {
    id: "dark-harvest",
    name: "Harvest Cross",
    blurb: "Built for Dark Harvest. Two bands of light cross a dark field. Bank at any brazier, or catch the Harvest Cart on its rails for three times the score.",
    // Drawn whole by tools/dark-harvest-plan.py: a guild home in each corner, light along both diagonals, dark quarters between.
    scale: 1,
    rings: [],
    gimmicks: { harvest: { home: DARK_HARVEST.home, rail: DARK_HARVEST.rail, band: DARK_HARVEST.band, lines: DARK_HARVEST.lines }, stones: DARK_HARVEST.stones.map(([a, b, c, d]) => [a + HV_C, b + HV_C, c + HV_C, d + HV_C]) },
    modes: ["harvest"],
    wisps: 26,
    spawnBand: [8, 140],
    rows: [],
    fullRows: DARK_HARVEST_TWO_ROWS,
    fourRows: DARK_HARVEST_ROWS,
    four: { whole: true },
  },
  {
    id: "lighthouse-point",
    name: "Lighthouse Point",
    blurb: "Built for Dark Harvest. Twelve dark islands, big and small, in a black sea round a lighthouse, in one of four layouts each round. Teleporters link the islands, and where each one leads changes every round.",
    // Drawn in code (lighthousePlan.ts): the lighthouse island in the middle, twelve dark islands scattered round it (one of
    // four sets each round), a home in each corner.
    scale: 1,
    rings: [],
    gimmicks: { harvest: { home: LIGHTHOUSE.corner, rail: 0, band: [0, 0], lines: [], isles: LIGHTHOUSE_ISLES }, portals: LIGHTHOUSE_BASE.portals, escapes: LIGHTHOUSE_BASE.escapes },
    modes: ["harvest"],
    // Each guild's: three on every dark island and two at home (see POINT_WISPS). The lighthouse island has golden wisps only.
    wisps: LIGHTHOUSE.isles * POINT_WISPS.isle + POINT_WISPS.home,
    spawnBand: [8, 200],
    rows: [],
    fullRows: LIGHTHOUSE_BASE.two,
    fourRows: LIGHTHOUSE_BASE.four,
    four: { whole: true },
  },
  {
    id: "thornwood-maze",
    name: "Thornwood Maze",
    blurb: "Built for Bonfire. A great hedge maze, and you see only what the hedges let you. Thin hedges can be cut and grow back, slides take you down off the high corners, and teleport stones in the blind alleys cross the whole maze. A fist guards the Solar Jump in each grove. Rounds here run six minutes or more.",
    // Drawn whole at play size: lanes three wide, old hedge (#), thin hedge (m), high ground (U), stairs (S), slides (E Q Z Y), stones (O).
    scale: 1,
    rings: [],
    gimmicks: { maze: true, stones: [[6, 16, 106, 66], [6, 66, 106, 16], [41, 26, 71, 56], [46, 56, 66, 26]], groves: [[0, -3, 0, 3], [0, -36, 0, -34], [0, 36, 0, 34]] },
    hearths: "clockwise",
    modes: ["bonfire"],
    bonfireSeconds: 360,
    bonfireRange: [360, 1200],
    bonfireHold: 150,
    bonfireTravel: 8,
    wisps: 15,
    gateWisps: 2,
    spawnBand: [4, 70],
    rows: [],
    four: { gimmicks: { stones: [[16, 41, 96, 71], [71, 16, 41, 96], [31, 11, 81, 101], [101, 31, 11, 81]], groves: [[0, -3, 0, 3], [-43, -43, -45, -43], [43, -43, 43, -45], [43, 43, 45, 43], [-43, 43, -43, 45]] }, bonfireRange: [360, 1200] },
    fourRows: [
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXX###########################################################################################################XXX",
      "XXX###########################################################################################################XXX",
      "XXX##..................##.............QQUUUUUUUUUUUUUUUU2UUUUUU##........SSUUUUUUUUUUUUUSS..................##XXX",
      "XXX##..................##.............QQUUUUUUUUUUUUUUUUUUUUUUU##........SSUUUUUUUUUUUUUSS..................##XXX",
      "XXX##..................##.............QQUUUUUUUUUUUUUUUUUUUUUUU##........SSUUUUUUUUUUUUUSS..................##XXX",
      "XXX##...############...##...#################UUU##SSS##UUU##SSS##mmm##...###########################...##...##XXX",
      "XXX##...############...##...#################UUU##SSS##UUU##SSS##mmm##...###########################...##...##XXX",
      "XXX##..................##...##...##...QQUUUUUUUU##...##UUUSS...##........##UUUUUUUUUUUUUSS.............##...##XXX",
      "XXX##..................##...##.O.##...QQUUUUUUUU##...##UUUSS...##........##UUUUUUUUUUUUUSS.............##...##XXX",
      "XXX##..................##...##...##...QQUUUUUUUU##...##UUUSS...##........##UUUUUUUUUUUUUSS.............##...##XXX",
      "XXX##...##........#######...##...##...############...##SSS#######...##...#################...##........##...##XXX",
      "XXX##...##........#######...##...##...############...##SSS#######...##...#################...##........##...##XXX",
      "XXX##...##........##........##...##...##..................##........##...##.............##.............##...##XXX",
      "XXX##...##........##........##...##...##..................##........##.O.##.............##.............##...##XXX",
      "XXX##...##........##........##...##...##..................##........##...##.............##.............##...##XXX",
      "XXX##...##...##...##...#######...##...##...############...##...#######mmm##...#######...############...##...##XXX",
      "XXX##...##...##...##...#######...##...##...############...##...#######mmm##...#######...############...##...##XXX",
      "XXX##...##........##...##........##........##........##...##.............##...##..................##........##XXX",
      "XXX##...##........##...##........##........##........##...##.............##...##..................##........##XXX",
      "XXX##...##........##...##........##........##........##...##.............##...##..................##........##XXX",
      "XXX##SSS##SSS#######...##...#######...H....##mmm##...##...############...##...##...############...############XXX",
      "XXX##SSS##SSS#######...##...#######........##mmm##...##...############...##...##...############...############XXX",
      "XXX##UUU##UUU##........##...##..................##...##.............##.......................##.............##XXX",
      "XXX##UUU##UUU##........##...##..................##...##.............##.......................##.............##XXX",
      "XXX##UUU##UUU##........##...##..................##...##.............##.......................##.............##XXX",
      "XXX##UUU##UUU##...##...##...##...############...##...############...##....H...############...############...##XXX",
      "XXX##UUU##UUU##...##...##...##...############...##...############...##........############...############...##XXX",
      "XXX##UUU##UUU##...##........##.............##........##........##.............##........##.............##...##XXX",
      "XXX##UUU##UUU##...##........##.............##........##........##.............##........##...........O.##...##XXX",
      "XXX##UUU##UUU##...##........##.............##........##........##.............##........##.............##...##XXX",
      "XXX##UUU##UUU##...#######...############...############...############...##...##...##...#################...##XXX",
      "XXX##UUU##UUU##...#######...############...############...############...##...##...##...#################...##XXX",
      "XXX##UUU##UUU##.......................##..................##........##...##...##...##..................##...##XXX",
      "XXX##UUU##UUU##.......................##..................##........##...##...##...##..................##...##XXX",
      "XXX##UUU##UUU##.......................##..................##........##...##...##...##..................##...##XXX",
      "XXX##SSS#################...H....#################...##...##...##...##...#######...##....H...#######YYY##YYY##XXX",
      "XXX##SSS#################........#################...##...##...##...##...#######...##........#######YYY##YYY##XXX",
      "XXX##.............mm............................##...##........##...##...##........##.............##UUU##UUU##XXX",
      "XXX##...........O.mm............................##...##........##...##...##........##.............##UUU##UUU##XXX",
      "XXX##.............mm............................##...##........##...##...##........##.............##UUU##UUU##XXX",
      "XXX##...##...#######...#######...############...##...##...##...##...##...##...#######...#######...##UUU##UUU##XXX",
      "XXX##...##...#######...#######...############...##...##...##...##...##...##...#######...#######...##UUU##UUU##XXX",
      "XXX##...mm........##...##........##.............##...##...##...##........##...##........mm...##...##UUUUUUUU##XXX",
      "XXX##...mm........##...##........##.............##...##...##...##........##...##........mm...##...##UUUUUUUU##XXX",
      "XXX##...mm........##...##........##.............##...##...##...##........##...##........mm...##...##UUUUUUUU##XXX",
      "XXX############...##...##...#######...############...##...##...############...##...#######...##...#######UUU##XXX",
      "XXX############...##...##...#######...############...##...##...############...##...#######...##...#######UUU##XXX",
      "XXX##UUUSS...##........##...##...##...........................................##.............##........SSUUU##XXX",
      "XXX##UUUSS...##........##...##...##...........................................##.............##........SSUUU##XXX",
      "XXX##UUUSS...##........##...##...##...........................................##.............##........SSUUU##XXX",
      "XXX##UUU##SSS############...##...#######...#######.............############...#################...#######UUU##XXX",
      "XXX##UUU##SSS############...##...#######...#######.............############...#################...#######UUU##XXX",
      "XXX##UUUUUUUUSS.............##.....................................................##.............SSUUUUUUUU##XXX",
      "XXX##1UUUUUUUSS.............##.....................................................##.............SSUUUUUUU3##XXX",
      "XXX##UUUUUUUUSS.............##.....................................................##.............SSUUUUUUUU##XXX",
      "XXX##UUU#######...#################...############.............#######...#######...##...############SSS##UUU##XXX",
      "XXX##UUU#######...#################...############.............#######...#######...##...############SSS##UUU##XXX",
      "XXX##UUUSS........##.............##...........................................##...##...##........##...SSUUU##XXX",
      "XXX##UUUSS........##.............##...........................................##...##...##........##...SSUUU##XXX",
      "XXX##UUUSS........##.............##...........................................##...##...##........##...SSUUU##XXX",
      "XXX##UUU#######...##...#######...##...############...##...##...############...#######...##...##...############XXX",
      "XXX##UUU#######...##...#######...##...############...##...##...############...#######...##...##...############XXX",
      "XXX##UUUUUUUU##...##...mm........##...##........##...##...##...##.............##........##...##........mm...##XXX",
      "XXX##UUUUUUUU##...##...mm........##...##........##...##...##...##.............##........##...##........mm...##XXX",
      "XXX##UUUUUUUU##...##...mm........##...##........##...##...##...##.............##........##...##........mm...##XXX",
      "XXX##UUU##UUU##...#######...#######...##...##...##...##...##...##...############...#######...#######...##...##XXX",
      "XXX##UUU##UUU##...#######...#######...##...##...##...##...##...##...############...#######...#######...##...##XXX",
      "XXX##UUU##UUU##.............##........##...##...##........##...##............................mm.............##XXX",
      "XXX##UUU##UUU##.............##........##...##...##........##...##............................mm.O...........##XXX",
      "XXX##UUU##UUU##.............##........##...##...##........##...##............................mm.............##XXX",
      "XXX##ZZZ##ZZZ#######........##...#######...##...##...##...##...#################........#################SSS##XXX",
      "XXX##ZZZ##ZZZ#######...H....##...#######...##...##...##...##...#################....H...#################SSS##XXX",
      "XXX##...##..................##...##...##...##........##..................##.......................##UUU##UUU##XXX",
      "XXX##...##..................##...##...##...##........##..................##.......................##UUU##UUU##XXX",
      "XXX##...##..................##...##...##...##........##..................##.......................##UUU##UUU##XXX",
      "XXX##...#################...##...##...##...############...############...############...#######...##UUU##UUU##XXX",
      "XXX##...#################...##...##...##...############...############...############...#######...##UUU##UUU##XXX",
      "XXX##...##.............##........##.............##........##........##.............##........##...##UUU##UUU##XXX",
      "XXX##...##.O...........##........##.............##........##........##.............##........##...##UUU##UUU##XXX",
      "XXX##...##.............##........##.............##........##........##.............##........##...##UUU##UUU##XXX",
      "XXX##...############...############........##...############...##...############...##...##...##...##UUU##UUU##XXX",
      "XXX##...############...############...H....##...############...##...############...##...##...##...##UUU##UUU##XXX",
      "XXX##.............##.......................##.............##...##..................##...##........##UUU##UUU##XXX",
      "XXX##.............##.......................##.............##...##..................##...##........##UUU##UUU##XXX",
      "XXX##.............##.......................##.............##...##..................##...##........##UUU##UUU##XXX",
      "XXX############...############...##...##...############...##...##mmm##........#######...##...#######SSS##SSS##XXX",
      "XXX############...############...##...##...############...##...##mmm##....H...#######...##...#######SSS##SSS##XXX",
      "XXX##........##..................##...##.............##...##........##........##........##...##........##...##XXX",
      "XXX##........##..................##...##.............##...##........##........##........##...##........##...##XXX",
      "XXX##........##..................##...##.............##...##........##........##........##...##........##...##XXX",
      "XXX##...##...############...#######...##mmm#######...##...############...##...##...#######...##...##...##...##XXX",
      "XXX##...##...############...#######...##mmm#######...##...############...##...##...#######...##...##...##...##XXX",
      "XXX##...##.............##.............##...##........##..................##...##...##........##........##...##XXX",
      "XXX##...##.............##.............##.O.##........##..................##...##...##........##........##...##XXX",
      "XXX##...##.............##.............##...##........##..................##...##...##........##........##...##XXX",
      "XXX##...##........##...#################...##...#######SSS##...############...##...##...#######........##...##XXX",
      "XXX##...##........##...#################...##...#######SSS##...############...##...##...#######........##...##XXX",
      "XXX##...##.............SSUUUUUUUUUUUUU##........##...SSUUU##...##UUUUUUUUEE...##...##...##..................##XXX",
      "XXX##...##.............SSUUUUUUUUUUUUU##........##...SSUUU##...##UUUUUUUUEE...##.O.##...##..................##XXX",
      "XXX##...##.............SSUUUUUUUUUUUUU##........##...SSUUU##...##UUUUUUUUEE...##...##...##..................##XXX",
      "XXX##...##...###########################...##mmm##SSS##UUU##SSS##UUU#################...##...############...##XXX",
      "XXX##...##...###########################...##mmm##SSS##UUU##SSS##UUU#################...##...############...##XXX",
      "XXX##..................SSUUUUUUUUUUUUUSS........##UUUUUUUUUUUUUUUUUUUUUUUEE.............##..................##XXX",
      "XXX##..................SSUUUUUUUUUUUUUSS........##UUUUUUUUUUUUUUUUUUUUUUUEE.............##..................##XXX",
      "XXX##..................SSUUUUUUUUUUUUUSS........##UUUUUU4UUUUUUUUUUUUUUUUEE.............##..................##XXX",
      "XXX###########################################################################################################XXX",
      "XXX###########################################################################################################XXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    ],
    fullRows: [
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXX###########################################################################################################XXX",
      "XXX###########################################################################################################XXX",
      "XXX##UUUUUUUUUUUUUSS.....................................................##........##.............QQUUUUUUUU##XXX",
      "XXX##UUUUUUUUUUUUUSS.....................................................##........##.............QQUUUUUUUU##XXX",
      "XXX##UUUUUUUUUUUUUSS.....................................................##........##.............QQUUUUUUUU##XXX",
      "XXX##UUU#######UUU#####################################...##...#######...##...##...##...#######...#######UUU##XXX",
      "XXX##UUU#######UUU#####################################...##...#######...##...##...##...#######...#######UUU##XXX",
      "XXX##UUUUUUUU##UUU##........mm........##.............##...##...##.............##..................##UUUUUUUU##XXX",
      "XXX##UUUUUUUU##UUU##........mm........##.............##...##...##.............##..................##UUUUUUUU##XXX",
      "XXX##UUUUUUUU##UUU##........mm........##.............##...##...##.............##..................##UUUUUUUU##XXX",
      "XXX#######SSS##SSS##...#######...##...##...##...#######...##...##...################################UUU#######XXX",
      "XXX#######SSS##SSS##...#######...##...##...##...#######...##...##...################################UUU#######XXX",
      "XXX##...mm...##...##.............##........##..................##...##..................##........##UUU##UUU##XXX",
      "XXX##.O.mm...##...##.............##........##..................##...##..................##........##UUU##UOU##XXX",
      "XXX##...mm...##...##.............##........##..................##...##..................##........##UUU##UUU##XXX",
      "XXX##...##...##...##...##...H....#################...##...##...#######...#######........##...##...##SSS##SSS##XXX",
      "XXX##...##...##...##...##........#################...##...##...#######...#######....H...##...##...##SSS##SSS##XXX",
      "XXX##...##...##...##...##........##.............##........##.............##..................##.............##XXX",
      "XXX##...##...##...##...##........##.............##........##.............##..................##.............##XXX",
      "XXX##...##...##...##...##........##.............##........##.............##..................##.............##XXX",
      "XXX##...##...##...##...############...##...##...############...############...##...#######...#################XXX",
      "XXX##...##...##...##...############...##...##...############...############...##...#######...#################XXX",
      "XXX##...##...##...##..................##...##..................##.............##........##...##.............##XXX",
      "XXX##...##...##...##..................##.O.##..................##.O...........##........##...##.............##XXX",
      "XXX##...##...##...##..................##...##..................##.............##........##...##.............##XXX",
      "XXX##...##...##...#################...##mmm##...#######...##...#######...#################...##...#######...##XXX",
      "XXX##...##...##...#################...##mmm##...#######...##...#######...#################...##...#######...##XXX",
      "XXX##........##........##........mm........##........##...##...##........##.............##...##........##...##XXX",
      "XXX##........##........##........mm........##........##...##...##........##.............##...##........##...##XXX",
      "XXX##........##........##........mm........##........##...##...##........##.............##...##........##...##XXX",
      "XXX##SSS############...##...############...##...#######...##...##...#######...#######...##...#######...##SSS##XXX",
      "XXX##SSS############...##...############...##...#######...##...##...#######...#######...##...#######...##SSS##XXX",
      "XXX##UUU##.............##.......................##..................##........##.............##........##UUU##XXX",
      "XXX##UUU##.............##.......................##..................##........##.............##........##UUU##XXX",
      "XXX##UUU##.............##.......................##..................##........##.............##........##UUU##XXX",
      "XXX##UUU##SSS############...######################.............##...##...#################...##...#######UUU##XXX",
      "XXX##UUU##SSS############...######################.............##...##...#################...##...#######UUU##XXX",
      "XXX##UUUUUUUUSS...##...##..................##.......................##..................##...##...SSUUUUUUUU##XXX",
      "XXX##1UUUUUUUSS...##...##..................##.......................##..................##...##...SSUUUUUUU2##XXX",
      "XXX##UUUUUUUUSS...##...##..................##.......................##..................##...##...SSUUUUUUUU##XXX",
      "XXX##UUU#######...##...#################...##...##.............######################...############SSS##UUU##XXX",
      "XXX##UUU#######...##...#################...##...##.............######################...############SSS##UUU##XXX",
      "XXX##UUU##........##.............##........##..................##.......................##.............##UUU##XXX",
      "XXX##UUU##........##.............##........##..................##.......................##.............##UUU##XXX",
      "XXX##UUU##........##.............##........##..................##.......................##.............##UUU##XXX",
      "XXX##SSS##...#######...##...#######...#######...##...##...#######...##...############...##...############SSS##XXX",
      "XXX##SSS##...#######...##...#######...#######...##...##...#######...##...############...##...############SSS##XXX",
      "XXX##...##........##...##.............##........##...##...##........##........mm........##........##........##XXX",
      "XXX##...##........##...##.............##........##...##...##........##........mm........##........##........##XXX",
      "XXX##...##........##...##.............##........##...##...##........##........mm........##........##........##XXX",
      "XXX##...#######...##...#################...#######...##...#######...##mmm##...#################...##...##...##XXX",
      "XXX##...#######...##...#################...#######...##...#######...##mmm##...#################...##...##...##XXX",
      "XXX##.............##...##........##.............##..................##...##..................##...##...##...##XXX",
      "XXX##.............##...##........##...........O.##..................##.O.##..................##...##...##...##XXX",
      "XXX##.............##...##........##.............##..................##...##..................##...##...##...##XXX",
      "XXX#################...#######...##...############...############...##...##...############...##...##...##...##XXX",
      "XXX#################...#######...##...############...############...##...##...############...##...##...##...##XXX",
      "XXX##.............##..................##.............##........##.............##........##...##...##...##...##XXX",
      "XXX##.............##..................##.............##........##.............##........##...##...##...##...##XXX",
      "XXX##.............##..................##.............##........##.............##........##...##...##...##...##XXX",
      "XXX##SSS##SSS##...##...##...H....#######...#######...##...##...#################........##...##...##...##...##XXX",
      "XXX##SSS##SSS##...##...##........#######...#######...##...##...#################....H...##...##...##...##...##XXX",
      "XXX##UUU##UUU##........##..................##...##..................##........##.............##...##...mm...##XXX",
      "XXX##UOU##UUU##........##..................##...##..................##........##.............##...##...mm.O.##XXX",
      "XXX##UUU##UUU##........##..................##...##..................##........##.............##...##...mm...##XXX",
      "XXX#######UUU################################...##...##...#######...##...##...##...#######...##SSS##SSS#######XXX",
      "XXX#######UUU################################...##...##...#######...##...##...##...#######...##SSS##SSS#######XXX",
      "XXX##UUUUUUUU##..................##.............##...##...##.............##........mm........##UUU##UUUUUUUU##XXX",
      "XXX##UUUUUUUU##..................##.............##...##...##.............##........mm........##UUU##UUUUUUUU##XXX",
      "XXX##UUUUUUUU##..................##.............##...##...##.............##........mm........##UUU##UUUUUUUU##XXX",
      "XXX##UUU#######...#######...##...##...##...#######...##...#####################################UUU#######UUU##XXX",
      "XXX##UUU#######...#######...##...##...##...#######...##...#####################################UUU#######UUU##XXX",
      "XXX##UUUUUUUUEE.............##........##.....................................................SSUUUUUUUUUUUUU##XXX",
      "XXX##UUUUUUUUEE.............##........##.....................................................SSUUUUUUUUUUUUU##XXX",
      "XXX##UUUUUUUUEE.............##........##.....................................................SSUUUUUUUUUUUUU##XXX",
      "XXX###########################################################################################################XXX",
      "XXX###########################################################################################################XXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    ],
  },
];

/** How far each gatehouse tower stands from the middle of its doorway, in tiles. */
export const GATEHOUSE_HALF = 4;

/** The gatehouses round a wheel: for each, its place, the way it faces out, and its two tower tiles. */
export function gatehouses(center: Pt, radius: number): { x: number; y: number; angle: number; towers: [Pt, Pt] }[] {
  // Rounds the same on both sides of zero, so the ring stays the same turned round.
  const r = (v: number) => Math.sign(v) * Math.floor(Math.abs(v) + 0.5);
  return Array.from({ length: 4 }, (_, k) => {
    const a = (k * Math.PI) / 2;
    const cx = Math.cos(a) * radius, cy = Math.sin(a) * radius;
    const tower = (side: number) => pt(center.x + r(cx - Math.sin(a) * GATEHOUSE_HALF * side), center.y + r(cy + Math.cos(a) * GATEHOUSE_HALF * side));
    return { x: center.x + cx, y: center.y + cy, angle: a, towers: [tower(1), tower(-1)] };
  });
}

const TILE_OF: Record<string, Tile> = {
  " ": Tile.Edge,
  // Open sky drawn on purpose: it stays sky in the four-way build, where a blank becomes floor.
  X: Tile.Edge,
  // Crags: rugged rock between roads. In the rules it is wall; the shrine lists the tiles so they are drawn as mountains.
  M: Tile.Wall,
  "*": Tile.Ice,
  "#": Tile.Wall,
  o: Tile.Rock,
  "~": Tile.Water,
  /** Deep water (the law of the water): a pool tile where a plain pull slips. Old Tidepool Steps, which story run 4 plays, draws its big pools in it. */
  "≈": Tile.Water,
  B: Tile.Brazier,
  "%": Tile.Rime,
  "+": Tile.Bloom,
  "^": Tile.Vent,
  "=": Tile.Gate,
  "&": Tile.Moss,
  _: Tile.Plate,
  "/": Tile.CrystalA,
  "\\": Tile.CrystalB,
  ":": Tile.Rift,
  D: Tile.Bridge,
  T: Tile.Spoke,
  L: Tile.Lamp,
  U: Tile.High,
  // Two levels up: the top of a hill.
  K: Tile.Peak,
  // A hollow (low ground).
  V: Tile.Low,
  S: Tile.Stair,
  G: Tile.Glow,
  // Snowed-in garden: a wall in the rules, drawn as deep snow.
  N: Tile.Wall,
  // A town wall.
  W: Tile.Wall,
  // A walled field: a wall in the rules, open ground to look at.
  F: Tile.Wall,
  // Slides, by the way they run down: east, west (Q), south (Z), north (Y).
  E: Tile.SlideE,
  Q: Tile.SlideW,
  Z: Tile.SlideS,
  Y: Tile.SlideN,
  // A thin hedge, and a teleport stone.
  m: Tile.Hedge,
  O: Tile.Stone,
  // A sandbar: dry at low tide.
  u: Tile.Sandbar,
};

/**
 * The story maps' legend (Parts 1 and 2: the rows built with `story: true`). Their letters name the props and buildings
 * that stand on the board (PROP_CHARS), so many of them mean something else on the multiplayer maps (TILE_OF).
 */
const STORY_TILE_OF: Record<string, Tile> = {
  " ": Tile.Edge,
  "*": Tile.Ice,
  "#": Tile.Wall,
  // A house (story islands): solid like a wall, drawn as a building.
  H: Tile.Wall,
  l: Tile.Wall,
  k: Tile.Wall,
  // Yard things are solid; a garden plot ("p") stays open ground.
  q: Tile.Wall,
  u: Tile.Wall,
  y: Tile.Wall,
  "5": Tile.Wall,
  "6": Tile.Wall,
  "7": Tile.Wall,
  m: Tile.Wall,
  s: Tile.Wall,
  w: Tile.Wall,
  n: Tile.Wall,
  r: Tile.Wall,
  "!": Tile.Wall,
  // Story places: a fence, a wash-line post, a bench (solid), and a worn path (open ground).
  F: Tile.Wall,
  Y: Tile.Wall,
  N: Tile.Wall,
  U: Tile.Wall,
  P: Tile.Wall,
  L: Tile.Wall,
  W: Tile.Wall,
  T: Tile.Wall,
  A: Tile.Wall,
  Q: Tile.Wall,
  Z: Tile.Wall,
  J: Tile.Wall,
  E: Tile.Wall,
  V: Tile.Wall,
  K: Tile.Wall,
  S: Tile.Wall,
  O: Tile.Wall,
  R: Tile.Wall,
  C: Tile.Wall,
  G: Tile.Wall,
  M: Tile.Wall,
  D: Tile.Wall,
  g: Tile.Wall,
  I: Tile.Wall,
  e: Tile.Wall,
  f: Tile.Wall,
  X: Tile.Wall,
  h: Tile.Wall,
  i: Tile.Wall,
  /** The boat rides on the water: drawn, but the tile stays water. */
  j: Tile.Water,
  /** The horseshoe's falls: the lake's last row at the lip, still water. */
  v: Tile.Water,
  o: Tile.Rock,
  // The low one's cold brazier and lamps: nobody walks through them, but sight and reach carry past.
  "9": Tile.Rock,
  "0": Tile.Rock,
  "?": Tile.Rock,
  "$": Tile.Rock,
  "~": Tile.Water,
  /** Deep water (the law of the water): a pool tile where a plain pull slips. */
  "≈": Tile.Water,
  B: Tile.Brazier,
  "%": Tile.Rime,
  /** A well (the Sieve, run 8): open to the sky below. */
  "@": Tile.Well,
  "+": Tile.Bloom,
  "^": Tile.Vent,
  "=": Tile.Gate,
  "&": Tile.Moss,
  _: Tile.Plate,
  "/": Tile.CrystalA,
  "\\": Tile.CrystalB,
};

const SWAP: Record<string, string> = { a: "b", b: "a", "1": "2", "2": "1" };

/** Completes a half drawing into the full point-symmetric grid. */
export function mirrorRows(half: string[]): string[] {
  const width = half[0]!.length;
  const height = 2 * (half.length - 1) + 1;
  const c = half.length - 1;
  const grid: string[][] = Array.from({ length: height }, () => Array<string>(width).fill("."));
  half.forEach((row, y) => [...row].forEach((ch, x) => (grid[y]![x] = ch)));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const drawn = y < c || (y === c && x <= c);
      if (drawn) continue;
      const src = grid[height - 1 - y]![width - 1 - x]!;
      grid[y]![x] = SWAP[src] ?? src;
    }
  return grid.map((r) => r.join(""));
}

export function buildShrine(def: ShrineDef): Shrine {
  let rows = def.fullRows ?? scaleRows(def.full ? def.rows : mirrorRows(def.rows), def.scale ?? MAP_SCALE);
  const isle = def.tracedCoast ? undefined : scaledIsle(def);
  if (isle) rows = carveIsle(rows, isle);
  rows = addRings(rows, ringsOf(def));
  return finish(def, rows, 2, isle ? (a) => isleRadius(isle, a) : def.tracedCoast ? traceCoast(rows) : null, isle);
}

/** The coastline of a drawn island as a radius per angle: where its land ends along each ray, smoothed. */
function traceCoast(rows: string[]): (a: number) => number {
  const H = rows.length, W = rows[0]!.length, cx = (W - 1) / 2, cy = (H - 1) / 2, N = 256;
  const at = (x: number, y: number) => (" X".includes(rows[y]?.[x] ?? " ") ? 0 : 1); // blank or X: open sky
  const land = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  const raw = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2;
    let r = Math.hypot(W, H) / 2;
    while (r > 2 && land(cx + Math.cos(a) * r, cy + Math.sin(a) * r) < 0.5) r -= 0.1;
    return r;
  });
  const soft = raw.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((s, k) => s + raw[(i + k + N) % N]! * (4 - Math.abs(k)), 0) / 16);
  return (a) => {
    const t = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * N, i = Math.floor(t);
    return soft[i % N]! * (1 - (t - i)) + soft[(i + 1) % N]! * (t - i);
  };
}

const SPAWN_TEAM: Record<string, number> = { a: 0, b: 1, c: 2, d: 3 };
const START_TEAM: Record<string, number> = { "1": 0, "2": 1, "3": 2, "4": 3 };

/** The new Fairy Ring's four pools: a crescent of water along the rim on each diagonal, clear of every start, with a tile of grass kept between it and the brink or any stone. */
function gladePools(board: Board) {
  const { width: W, tiles } = board, c = board.center, land = tiles.slice();
  tiles.forEach((t, i) => {
    const x = (i % W) - c.x, y = Math.floor(i / W) - c.y, r = Math.hypot(x, y);
    const off = Math.abs((((Math.atan2(y, x) / (Math.PI / 2)) % 1) + 1) % 1 - 0.5) * 90;
    if (t !== Tile.Floor || r < 11.6 + (off / 27) ** 2 * 1.4 || off > 27) return;
    if (DIRS.every((d) => land[i + d.y * W + d.x] === Tile.Floor)) tiles[i] = Tile.Water;
  });
  // Only broad water: a tile that is part of no two-by-two block of it is grass again.
  const wet = tiles.map((t) => t === Tile.Water);
  wet.forEach((w, i) => {
    if (w && ![[1, W], [-1, W], [1, -W], [-1, -W]].some(([a, b]) => wet[i + a!] && wet[i + b!] && wet[i + a! + b!])) tiles[i] = Tile.Floor;
  });
}

function finish(def: ShrineDef, rows: string[], teams: number, outline: ((a: number) => number) | null, isle?: IsleShape): Shrine {
  const height = rows.length;
  const width = rows[0]!.length;
  const tiles: Tile[] = [];
  const wispSpawns: Pt[][] = Array.from({ length: teams }, () => []);
  const starts: Pt[][] = Array.from({ length: teams }, () => []);
  const house: Pt[] = [];
  const props: NonNullable<Shrine["props"]> = [];
  const paths: Pt[] = [];
  const ground: NonNullable<Shrine["ground"]> = [];
  const hearthTiles: Pt[] = [];
  const crags: number[] = [];
  const snow: number[] = [];
  const rampart: number[] = [];
  const fields: number[] = [];
  const market: Pt[] = [];
  // A story map reads its rows by its own legend, and its letters for props and buildings; a multiplayer map marks its hearths, crags, snow, walls, fields and market.
  const legend = def.story ? STORY_TILE_OF : TILE_OF, mp = !def.story;
  rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`${def.id}: row ${y} is ${row.length} wide, expected ${width}`);
    [...row].forEach((ch, x) => {
      tiles.push(legend[ch] ?? Tile.Floor);
      if (mp && ch === "H") hearthTiles.push(pt(x, y));
      if (mp && ch === "M") crags.push(y * width + x);
      if (mp && ch === "N") snow.push(y * width + x);
      if (mp && ch === "W") rampart.push(y * width + x);
      if (mp && ch === "F") fields.push(y * width + x);
      if (mp && ch === "z") market.push(pt(x, y));
      const sp = SPAWN_TEAM[ch], st = START_TEAM[ch];
      if (sp !== undefined && sp < teams) wispSpawns[sp]!.push(pt(x, y));
      if (st !== undefined && st < teams) starts[st]!.push(pt(x, y));
      if (def.story && ch === "H") house.push(pt(x, y));
      if (def.story && PROP_CHARS[ch]) props.push({ kind: PROP_CHARS[ch]!, x, y });
      const gk = def.story ? GROUND_CHARS[ch] : undefined;
      if (gk === "path") paths.push(pt(x, y));
      else if (gk) ground.push({ kind: gk, x, y });
    });
  });
  // A spawn or start drawn inside a terrace stands on the terrace, not in a pit: a small patch of
  // floor shut in on every side by raised ground (or by that and a wall) is lifted to match.
  const raised = (i: number) => tiles[i] === Tile.High || tiles[i] === Tile.Stair;
  const seenPit = new Set<number>();
  tiles.forEach((t, start) => {
    if (t !== Tile.Floor || seenPit.has(start)) return;
    const patch = [start];
    let pit = true, high = false;
    seenPit.add(start);
    for (let k = 0; k < patch.length; k++) {
      const i = patch[k]!, x = i % width;
      for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (n >= 0 && n < tiles.length && raised(n)) high = true;
        if (n < 0 || n >= tiles.length || (tiles[n] !== Tile.Floor && tiles[n] !== Tile.Wall && !raised(n))) pit = false;
        else if (tiles[n] === Tile.Floor && !seenPit.has(n)) {
          seenPit.add(n);
          patch.push(n);
        }
      }
    }
    if (pit && high && patch.length <= 6) for (const i of patch) tiles[i] = Tile.High;
  });
  // The brazier is always a 3x3 block at the centre, whatever the ASCII shows.
  const board = new Board(width, height, tiles);
  const deep = rows.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === "≈" ? [y * width + x] : [])));
  if (deep.length) board.deep = new Set(deep);
  // Harvest Cross's hills roll; Lighthouse Point's tiers are climbed by their stairs.
  board.glide = def.gimmicks?.floe?.glide ?? 1;
  board.gentle = !!def.gimmicks?.harvest && !def.gimmicks.harvest.isles;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) tiles[(board.center.y + dy) * width + board.center.x + dx] = Tile.Brazier;
  // (A hearth drawn on the brazier itself is part of its block already.)
  const torches = hearthTiles.map((h) => h.y * width + h.x).filter((i) => tiles[i] !== Tile.Brazier);
  if (torches.length) board.torches = new Set(torches);
  if (def.gimmicks?.gatehouses)
    for (const gh of gatehouses(board.center, def.gimmicks.gatehouses))
      for (const t of gh.towers)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const i = (t.y + dy) * width + t.x + dx;
            // A tower stands on ground or out of the lava, never on a spoke or in the doorway's way.
            if (tiles[i] !== Tile.Spoke && tiles[i] !== Tile.Bridge) tiles[i] = Tile.Wall;
          }
  if (def.gimmicks?.sluice) {
    const channels = sluiceLayout(board, def.gimmicks.sluice).tiles;
    for (const t of channels.values()) tiles[t.i] = sluiceTile(t.side === 0);
    board.beds = new Set(channels.keys());
  }
  const every = def.gimmicks?.glyphs;
  if (every) {
    // Sun glyphs: a band across the way in at every `every` moves, starting two bands out.
    const d = board.bankFlow();
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === Tile.Floor && d[i]! >= 2 * every && d[i]! % every === 0) tiles[i] = Tile.Glyph;
  }
  const hx = house.map((p) => p.x), hy = house.map((p) => p.y);
  const houseBox = house.length ? { x: Math.min(...hx), y: Math.min(...hy), w: Math.max(...hx) - Math.min(...hx) + 1, h: Math.max(...hy) - Math.min(...hy) + 1 } : undefined;
  // The angle spots of a Bonfire map that is drawn whole: their stones go down before the field of wisps is worked out.
  const marks = ANGLE_MARKS[`${def.id}~${teams > 2 ? 4 : 2}`];
  const angles = marks ? layMarks(board, clusterCentres(hearthTiles), marks, Tile.Rock, BONFIRE.radius) : undefined;
  const homeAngles = def.homeAngles && layHomeMarks(board, def.homeAngles.marks.flatMap((m) => markCopies(m, "quarter")), Tile.Rock);
  if (homeAngles) def = { ...def, nookSpawns: { at: homeAngles.map((a) => [a.at.x - board.center.x, a.at.y - board.center.y]), share: def.homeAngles!.share } };
  if (def.gimmicks?.glade) gladePools(board);
  // Ground the harvest cart passes over or close by: no wisp comes up there.
  const byRails = new Set<number>();
  for (const r of def.gimmicks?.harvest ? railLoop(board, def.gimmicks.harvest) : [])
    for (let y = Math.floor(r.y - CART_CLEAR); y <= r.y + CART_CLEAR; y++)
      for (let x = Math.floor(r.x - CART_CLEAR); x <= r.x + CART_CLEAR; x++) if (Math.hypot(r.x - x, r.y - y) <= CART_CLEAR) byRails.add(y * width + x);
  // No wisp appears on or beside a hearth: a ring is held by the wisps a guild brings, not by luck.
  const offHearth = (p: Pt) => !hearthTiles.some((h) => Math.hypot(h.x - p.x, h.y - p.y) <= 4.5);
  return { id: def.id, name: def.name, blurb: def.blurb, board, ...(houseBox ? { house: houseBox } : {}), ...(props.length ? { props } : {}), ...(paths.length ? { paths } : {}), ...(ground.length ? { ground } : {}), teams, ...(angles && { angles }), ...(homeAngles && { homeAngles }), wispSpawns, spawnField: [Tile.Floor, ...(def.spawnWet ? [Tile.Water, Tile.Sandbar] : []), ...(def.highSpawns ? [Tile.High] : [])].flatMap((kind) => spawnField(board, def.spawnBand ?? SPAWN_BAND, kind)).filter(offHearth).filter((p) => !def.gimmicks?.harvest || (!inBand(def.gimmicks.harvest, p.x - board.center.x, p.y - board.center.y) && !byRails.has(p.y * width + p.x))), starts, rings: ringsOf(def), outline, coast: isle && outline ? (dx, dy) => coastDepth(isle, dx, dy, outline) : null, arms: !!isle?.arms?.length, isle: isle ?? null, gimmicks: def.gimmicks ?? {}, farField: def.nookSpawns ? def.nookSpawns.at.map(([x, y]) => pt(board.center.x + x, board.center.y + y)) : def.farSpawns ? [Tile.Floor, ...(def.highSpawns ? [Tile.High] : [])].flatMap((kind) => spawnField(board, def.farSpawns!.band, kind)) : market, farShare: def.nookSpawns?.share ?? def.farSpawns?.share ?? (market.length ? def.marketShare ?? 0 : 0), ...(def.farSpawns?.from !== undefined ? { farFrom: def.farSpawns.from } : {}), alcoves: ((teams > 2 ? def.alcoves?.four : def.alcoves?.spots) ?? []).map(([x, y]) => pt(board.center.x + x, board.center.y + y)), alcoveShare: def.alcoves && def.farSpawns ? def.alcoves.share / def.farSpawns.share : 0, farCap: def.nookSpawns ? 1 : def.farSpawns ? 0 : def.marketCap ?? 0, poolField: def.poolSpawns && def.gimmicks?.sluice ? sluiceField(board, def.gimmicks.sluice, def.poolSpawns.band) : def.poolSpawns ? spawnField(board, def.poolSpawns.band, Tile.Water) : [], poolShare: def.poolSpawns?.share ?? 0, hearths: clusterCentres(hearthTiles), hearthRoute: def.hearths ?? null, modes: def.modes ?? MATCH_MODES.filter((m) => m !== "harvest"), bonfireSeconds: def.bonfireSeconds === undefined ? undefined : Math.max(def.bonfireSeconds, Math.ceil((hearthTiles.length * (((def.bonfireHold || 28) + (def.bonfireTravel || 5)) * 600)) / 1000 / 30) * 30), bonfireRange: bonfireRangeFor(def, teams), wisps: def.wisps ?? 0, gateWisps: def.gateWisps ?? 0, bonfireHold: def.bonfireHold ?? 0, bonfireTravel: def.bonfireTravel ?? 0, crags, snow, rampart, fields, dress: def.dress ?? [], plots: teams > 2 && def.four?.plots ? def.four.plots : (def.plots ?? []).flatMap(([x, y, w, d]) => { const cx = (width - 1) >> 1, cy = (height - 1) >> 1; return [[cx + x!, cy + y!, w!, d!], [cx - (x! + w! - 1), cy + y!, w!, d!]]; }), lopsided: (!!def.fullRows && teams === 2) || (teams > 2 && !!def.four?.whole), maxGuilds: def.fullRows && !def.fourRows && !def.many ? 2 : 4 };
}

/** Every channel tile in the band, wet or dry: a wisp over one stays put, whichever way the water runs. */
function sluiceField(board: Board, plan: SluicePlan, [lo, hi]: [number, number]): Pt[] {
  const c = board.center;
  return [...sluiceLayout(board, plan).tiles.keys()].map((i) => pt(i % board.width, Math.floor(i / board.width))).filter((p) => {
    const r = Math.hypot(p.x - c.x, p.y - c.y);
    return r >= lo && r <= hi;
  });
}

/** One point per clump of touching tiles (a drawn mark can scale up to a 2x2 block): the tile nearest its middle. */
function clusterCentres(tiles: Pt[]): Pt[] {
  const left = new Set(tiles.map((p) => `${p.x},${p.y}`));
  const out: Pt[] = [];
  for (const p of tiles) {
    if (!left.has(`${p.x},${p.y}`)) continue;
    const group: Pt[] = [];
    const stack = [p];
    left.delete(`${p.x},${p.y}`);
    while (stack.length) {
      const q = stack.pop()!;
      group.push(q);
      for (const d of DIRS) {
        const k = `${q.x + d.x},${q.y + d.y}`;
        if (left.has(k)) (left.delete(k), stack.push(pt(q.x + d.x, q.y + d.y)));
      }
    }
    const mx = group.reduce((s, q) => s + q.x, 0) / group.length, my = group.reduce((s, q) => s + q.y, 0) / group.length;
    out.push(group.reduce((b, q) => (Math.hypot(q.x - mx, q.y - my) < Math.hypot(b.x - mx, b.y - my) ? q : b)));
  }
  return out;
}

/**
 * The floor tiles in the band that a wisp could be pulled from into the brazier zone. The
 * board is symmetric, so the field is too, and every guild draws from the same field.
 */
export function spawnField(board: Board, [lo, hi]: [number, number], kind: Tile = Tile.Floor): Pt[] {
  const W = board.width, H = board.height, c = board.center;
  // Tiles a wisp can travel from to reach the zone.
  const ok = new Uint8Array(W * H);
  const q: Pt[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (board.inBankZone(pt(x, y))) {
        ok[y * W + x] = 1;
        q.push(pt(x, y));
      }
  for (let i = 0; i < q.length; i++) {
    const p = q[i]!;
    for (const d of DIRS) {
      const n = pt(p.x + d.x, p.y + d.y);
      if (!board.inside(n) || ok[n.y * W + n.x] || !board.canStep(n, -d.x, -d.y, Mover.Wisp)) continue;
      ok[n.y * W + n.x] = 1;
      q.push(n);
    }
  }
  const out: Pt[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const r = Math.hypot(x - c.x, y - c.y);
      if (r >= lo && r <= hi && ok[y * W + x] && board.tile(pt(x, y)) === kind) out.push(pt(x, y));
    }
  return out;
}

function scaledIsle(def: ShrineDef): IsleShape | undefined {
  const f = def.scale ?? MAP_SCALE;
  return (
    def.isle && {
      ...def.isle,
      radius: def.isle.radius * f,
      arms: def.isle.arms?.map((a) => ({
        ...a,
        length: a.length * f,
        width: [a.width[0] * f, a.width[1] * f] as [number, number],
        forks: a.forks?.map((k) => ({ ...k, bend: k.bend * f, width: k.width * f })),
      })),
      links: def.isle.links?.map((l) => ({ ...l, bend: l.bend * f, width: l.width * f })),
    }
  );
}

const ringsOf = (def: ShrineDef) => def.rings ?? [RING];

/** Rounds half away from zero, so a layout scaled about its centre stays point-symmetric. */
const sround = (v: number) => Math.sign(v) * Math.round(Math.abs(v));

/**
 * Blows a drawing up about its centre tile. Pools, ice, walls and open sky grow with it; spawns,
 * starts and boulders stay single tiles, at their scaled spots.
 */
export function scaleRows(rows: string[], f: number): string[] {
  const H0 = rows.length, W0 = rows[0]!.length;
  const cx0 = Math.floor(W0 / 2), cy0 = Math.floor(H0 / 2);
  const hx = sround(cx0 * f), hy = sround(cy0 * f);
  const out: string[] = [];
  for (let y = -hy; y <= hy; y++) {
    let r = "";
    for (let x = -hx; x <= hx; x++) {
      const sx = sround(x / f), sy = sround(y / f);
      const ch = rows[cy0 + sy]?.[cx0 + sx] ?? " ";
      const point = "ab12oL".includes(ch);
      r += point ? (sround(sx * f) === x && sround(sy * f) === y ? ch : ".") : ch === "B" ? "." : ch;
    }
    out.push(r);
  }
  return out;
}

/**
 * The archway rings. Pillars block walking, wisps and sight, so a wisp has to come in through
 * a gap. Everything else from the brazier out to one tile past the outer ring is cleared, and
 * any spawn or start in there moves out along its ray.
 */
export function addRings(rows: string[], rings: Ring[]): string[] {
  if (rings.length === 0) return rows;
  const H = rows.length, W = rows[0]!.length;
  const cx = Math.floor(W / 2), cy = Math.floor(H / 2);
  const g = rows.map((r) => [...r]);
  const walls = new Set(rings.flatMap(ringWalls).map((p) => `${p.x},${p.y}`));
  const outer = Math.max(...rings.map((r) => r.radius));
  const court = new Map(rings.flatMap((r) => [...courtFeatures(r)]));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x - cx, dy = y - cy;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if (g[y]![x] === " ") continue;
      if (d > outer + 1) {
        // Features out past the archways sit on whatever ground is there (spawns move aside).
        const f = court.get(`${dx},${dy}`);
        if (f && g[y]![x] !== "#") g[y]![x] = f;
        continue;
      }
      const ch = g[y]![x]!;
      if ("abcd1234".includes(ch)) {
        for (let k = outer + 2; ; k++) {
          const nx = cx + sround((dx * k) / d), ny = cy + sround((dy * k) / d);
          if (!g[ny]?.[nx] || g[ny]![nx] === " ") throw new Error(`no room past the ring for (${x},${y})`);
          if (g[ny]![nx] === ".") {
            g[ny]![nx] = ch;
            break;
          }
        }
      }
      // A gate mark can stand in the ring's own wall line (it's a wall whenever it's shut).
      g[y]![x] = court.get(`${dx},${dy}`) === "=" ? "=" : walls.has(`${dx},${dy}`) ? "#" : d > 2 && court.has(`${dx},${dy}`) ? court.get(`${dx},${dy}`)! : d <= 1 ? "B" : ch === "V" ? "V" : "."; // (a sunken court stays sunk)
    }
  return g.map((r) => r.join(""));
}

/**
 * Turn a walled rectangle into an island: drop the outer wall, add a margin, and mark every
 * tile whose centre lies outside the coastline as open sky (" "). The coastline is a radius
 * per angle, so the land is always one piece around the centre.
 */
function carveIsle(rows: string[], isle: IsleShape): string[] {
  const H0 = rows.length, W0 = rows[0]!.length;
  const reach = landReach(isle);
  const MARGIN = Math.max(0, Math.ceil(reach + 1.5 - (Math.min(W0, H0) - 1) / 2));
  const W = W0 + MARGIN * 2, H = H0 + MARGIN * 2;
  const g: string[][] = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => {
      const ox = x - MARGIN, oy = y - MARGIN;
      if (ox < 0 || oy < 0 || ox >= W0 || oy >= H0) return ".";
      const ch = rows[oy]![ox]!;
      const border = ox === 0 || oy === 0 || ox === W0 - 1 || oy === H0 - 1;
      // Sky in the drawing is redrawn by the coastline below.
      return (border && ch === "#") || ch === " " ? "." : ch;
    }),
  );
  const cx = Math.floor(W / 2), cy = Math.floor(H / 2);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x - cx, dy = y - cy;
      const rim = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      const inside = coastDepth(isle, dx, dy);
      // A spawn or start right on the shore is kept (the scaled layout can round onto it).
      if (!rim && (inside <= -0.5 || (inside <= 0.5 && "abcd1234".includes(g[y]![x]!)))) continue;
      if ("abcd1234".includes(g[y]![x]!)) throw new Error(`island edge cuts off a spawn or start at (${x},${y}) d=${inside.toFixed(2)}`);
      g[y]![x] = " ";
    }
  if (isle.arms?.length) scatterArms(g, cx, cy, isle);
  dropIslets(g, cx, cy);
  // Crop to the land plus a ring of sky, keeping the brazier dead centre.
  let ex = 0, ey = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (g[y]![x] !== " ") {
        ex = Math.max(ex, Math.abs(x - cx));
        ey = Math.max(ey, Math.abs(y - cy));
      }
  return g.slice(cy - ey - 1, cy + ey + 2).map((r) => r.slice(cx - ex - 1, cx + ex + 2).join(""));
}

/**
 * The four-way version of an island, for 3 or 4 teams. One quarter of the two-team layout
 * (west of the centre column, from the brazier row up) is turned 90 degrees three times, so
 * all four sides are the same. The coastline is the wider of the shape and the shape turned a
 * quarter, which is the same from all four sides.
 */
export function buildFourWay(def: ShrineDef): Shrine {
  // Use the first quarter (turning the source a quarter at a time) that holds two spawns.
  let err: unknown;
  for (let turn = 0; turn < 4; turn++) {
    try {
      return fourWayFrom(def, turn);
    } catch (e) {
      err = e;
    }
  }
  throw err;
}

/** A quarter turn clockwise of each slide's way down: east to south to west to north. */
const SLIDE_TURN: Record<string, string> = { E: "Z", Z: "Q", Q: "Y", Y: "E" };

function fourWayFrom(def: ShrineDef, turn: number, teams = 4): Shrine {
  const src = def.fourRows ?? scaleRows(mirrorRows(def.rows), def.scale ?? MAP_SCALE);
  const H0 = src.length, W0 = src[0]!.length;
  const scx = Math.floor(W0 / 2), scy = Math.floor(H0 / 2);
  const isle = scaledIsle(def);
  const outline = isle ? (a: number) => Math.max(isleRadius(isle, a), isleRadius(isle, a + Math.PI / 2)) : def.tracedCoast && def.four?.whole ? traceCoast(src) : null;
  let half = Math.max(scx, scy);
  if (isle && outline) half = Math.max(half, Math.ceil(landReach(isle, outline) + 1.5));
  const S = half * 2 + 1;
  // Quarter D: dx <= -1, dy <= 0. Turn k maps (dx, dy) -> (-dy, dx) k times.
  const quarter = (qx: number, qy: number) => {
    let dx = qx, dy = qy;
    for (let k = 0; k < turn; k++) [dx, dy] = [-dy, dx];
    const x = scx + dx, y = scy + dy;
    if (x < 0 || y < 0 || x >= W0 || y >= H0) return ".";
    let ch = src[y]![x]!;
    const border = x === 0 || y === 0 || x === W0 - 1 || y === H0 - 1;
    if (ch === " " || (border && ch === "#")) ch = ".";
    if (ch in SPAWN_TEAM) return "a";
    if (ch in START_TEAM) return "1";
    return ch;
  };
  const g: string[][] = Array.from({ length: S }, () => Array<string>(S).fill("."));
  // A board drawn whole is used as drawn; any other is one quarter, turned to make the four.
  if (def.four?.whole) src.forEach((row, y) => [...row].forEach((ch, x) => (g[y + half - scy]![x + half - scx] = ch === " " ? "X" : ch)));
  else for (let dy = -half; dy <= 0; dy++)
    for (let dx = -half; dx <= -1; dx++) {
      let ch = quarter(dx, dy);
      let x = dx, y = dy;
      for (let k = 0; k < 4; k++) {
        // A slide turns with its quarter.
        if (k > 0 && ch in SLIDE_TURN) ch = SLIDE_TURN[ch]!;
        const out = ch === "a" ? "abcd"[k]! : ch === "1" ? "1234"[k]! : ch;
        g[half + y]![half + x] = out;
        [x, y] = [-y, x];
      }
    }
  // A hearth drawn on the brazier itself (Ember Road's hub) stays a hearth.
  g[half]![half] = src[scy]![scx] === "H" ? "H" : "B";
  const rows = g.map((r) => r.join(""));
  let carved = isle && outline ? carveFolded(rows, (dx, dy) => coastDepth(isle, dx, dy, outline), isle) : rows;
  carved = addRings(carved, ringsOf(def));
  const s = finish(def.four ? { ...def, gimmicks: { ...def.gimmicks, ...def.four.gimmicks }, bonfireRange: def.four.bonfireRange ?? def.bonfireRange, bonfireSeconds: def.four.bonfireSeconds ?? def.bonfireSeconds, dress: def.four.dress ?? def.dress } : def, carved, 4, outline ?? (def.tracedCoast ? traceCoast(carved) : null), isle);
  for (let t = 0; t < teams; t++) {
    // A shrine that scatters its wisps over the field (`wisps`) needs no drawn spawns.
    if (!def.wisps && s.wispSpawns[t]!.length < 2) throw new Error(`${def.id} four-way: team ${t} has ${s.wispSpawns[t]!.length} wisp spawns`);
    if (s.starts[t]!.length < 1) throw new Error(`${def.id} four-way: team ${t} has no start`);
  }
  return s;
}

/**
 * Clutter for the arms, past the core: boulders, short broken walls and ice slicks, placed by a
 * hash of the tile so the same island always gets the same clutter. Never pools, which would
 * cut an arm in two for walkers.
 */
function scatterArms(g: string[][], cx: number, cy: number, isle: IsleShape) {
  const H = g.length, W = g[0]!.length;
  const hash = (x: number, y: number, k: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7 + isle.seed * 17.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const core = (dx: number, dy: number) => Math.hypot(dx, dy) - isleRadius(isle, Math.atan2(dy, dx));
  const land = (x: number, y: number) => g[y]?.[x] === "." && core(x - cx, y - cy) > 1.5;
  const samples = armSamples(isle);
  // Clutter of the route a tile is on: the sample it sits deepest inside.
  const clutter = (dx: number, dy: number) => {
    let best = Infinity, c = 1;
    for (const p of samples) {
      const d = Math.hypot(dx - p.x, dy - p.y) - p.w;
      if (d < best) {
        best = d;
        c = p.c;
      }
    }
    return c;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!land(x, y)) continue;
      const cl = clutter(x - cx, y - cy);
      if (cl <= 0) continue;
      const r = hash(x, y, 1) / cl;
      if (r < 0.028) g[y]![x] = "o";
      else if (r < 0.036) {
        // A short wall, two or three tiles, along x or y.
        const along = hash(x, y, 2) < 0.5;
        const n = 2 + Math.floor(hash(x, y, 3) * 2);
        for (let i = 0; i < n; i++) {
          const tx = along ? x + i : x, ty = along ? y : y + i;
          if (land(tx, ty)) g[ty]![tx] = "#";
        }
      } else if (r < 0.042) {
        // An ice slick about two tiles across.
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++)
            if (i * i + j * j <= 4 + hash(x + i, y + j, 4) * 2 && land(x + i, y + j)) g[y + j]![x + i] = "*";
      }
    }
}

/** Turns land that isn't joined to the centre (8-way, through anything but sky) into sky. */
function dropIslets(g: string[][], cx: number, cy: number) {
  const H = g.length, W = g[0]!.length;
  const seen = new Uint8Array(W * H);
  const q: [number, number][] = [[cx, cy]];
  seen[cy * W + cx] = 1;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]!;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || g[ny]![nx] === " ") continue;
        seen[ny * W + nx] = 1;
        q.push([nx, ny]);
      }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!seen[y * W + x] && g[y]![x] !== " ") g[y]![x] = " ";
}

/** Marks every tile outside the outline as open sky, then crops to the land plus a ring of sky. */
function carveFolded(rows: string[], depth: (dx: number, dy: number) => number, isle?: IsleShape): string[] {
  const S = rows.length, c = Math.floor(S / 2);
  const g = rows.map((r) => [...r]);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x - c, dy = y - c;
      const rim = x === 0 || y === 0 || x === S - 1 || y === S - 1;
      const inside = depth(dx, dy);
      if (!rim && (inside <= -0.5 || (inside <= 0.5 && "abcd1234".includes(g[y]![x]!)))) continue;
      if ("abcd1234".includes(g[y]![x]!)) throw new Error(`four-way island edge cuts off a spawn or start at (${x},${y})`);
      g[y]![x] = " ";
    }
  if (isle?.arms?.length) scatterArms(g, c, c, isle);
  dropIslets(g, c, c);
  let e = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (g[y]![x] !== " ") e = Math.max(e, Math.abs(x - c), Math.abs(y - c));
  return g.slice(c - e - 1, c + e + 2).map((r) => r.slice(c - e - 1, c + e + 2).join(""));
}

// Islands are built on first use, not at import. Building all of them takes over a second
// (sunwell-terrace alone is most of it), and Cloudflare rejects a Worker whose startup runs
// that long, so the server only pays for the islands a room actually plays.
const BUILT = new Map<string, Shrine>();
const FOUR_WAY = new Map<string, Shrine>();

/**
 * Lumi's home pond, for story run 2: a small island, the brazier in the middle, one pool on the
 * east side (far enough out that nobody can pull a wisp on it straight into the brazier from
 * across the fire), and a few boulders round the jams. Not symmetric, and not in the lobby.
 */
/** Lumi's home pond, at `k` times the size across (1 for runs 1 and 2; Granny's game plays it bigger). */
function homePondRows(k = 1): string[] {
  const N = Math.round(31 * k) | 1, c = (N - 1) / 2;
  const g = Array.from({ length: N }, () => Array<string>(N).fill("."));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      // The pool: an oval east of the brazier, 8 to 12 tiles out (times k).
      const px = (x - (c + 10 * k)) / (2.6 * k), py = (y - c) / (5.2 * k);
      if (px * px + py * py <= 1) g[y]![x] = "~";
    }
  // Boulders by the jams (north and west), and a couple out in the open.
  for (const [x, y] of [[13, 6], [17, 6], [6, 12], [6, 18], [9, 24], [21, 24], [10, 9]] as const) g[Math.round(c + (y - 15) * k)]![Math.round(c + (x - 15) * k)] = "o";
  // Rook's house, on the big pond only (4x4): a block-out by the west shore, door facing the brazier.
  if (k > 1) for (let y = c - 1; y <= c + 2; y++) for (let x = c - 16; x <= c - 13; x++) g[y]![x] = "H";
  const sy = Math.round(c + 7 * k);
  g[sy]![c] = "1";
  g[sy]![c + 1] = "2";
  return g.map((r) => r.join(""));
}

/** Run 5's race ground: open dry ground, Rook starting south-west of the fire and Kes south-east. */
/** The story maps. Built on first use, like the islands (see BUILT): building them at import also runs into
 * the import loop with game.ts, which this file needs (BONFIRE, mazePlan) and which needs this file. */
let storyBuilt: Shrine[] | null = null;
export function storyShrines(): Shrine[] {
  return (storyBuilt ??= [
  buildShrine({
    story: true,
    id: "home-pond",
    name: "Home pond",
    blurb: "Lumi's island: a small pond island, the brazier in the middle and a pool to the east.",
    full: true,
    scale: 1,
    isle: { radius: 14.5, squareness: 2.1, coves: 0.06, heads: 0.05, seed: 5, stretch: [1.08, 0.95] },
    rings: [],
    spawnBand: [6, 9],
    rows: homePondRows(),
  }),
  // Granny's game: the same pond half as big again across, so every point is longer walks and longer pulls.
  buildShrine({
    story: true,
    id: "home-pond-big",
    name: "Home pond",
    blurb: "Lumi's island, played big: the brazier in the middle and a pool to the east.",
    full: true,
    scale: 1,
    isle: { radius: 14.5 * 1.5, squareness: 2.1, coves: 0.06, heads: 0.05, seed: 5, stretch: [1.08, 0.95] },
    rings: [],
    spawnBand: [15, 21],
    rows: homePondRows(1.5),
  }),
  // Granny's rematch (optional run 1): the same big pond, in the afternoon (its look is the theme's).
  buildShrine({
    story: true,
    id: "home-pond-afternoon",
    name: "Home pond",
    blurb: "Lumi's island in the afternoon: the brazier in the middle and a pool to the east.",
    full: true,
    scale: 1,
    isle: { radius: 14.5 * 1.5, squareness: 2.1, coves: 0.06, heads: 0.05, seed: 5, stretch: [1.08, 0.95] },
    rings: [],
    spawnBand: [15, 21],
    rows: homePondRows(1.5),
  }),
  // Run 5, the race with Kes, on her island (see kitefell.ts).
  kiteFell(),
  // The free walk between runs: the home island as a horseshoe round its lake (see horseshoe.ts).
  homeIsland(),
  // Runs 6 and 7: the Kindling ground after Hesta's landing, with the glass crater by the brazier (see dying.ts).
  kindlingCrater(),
  // Run 8, a harder job: the Sieve, pale chalk pierced by wells (see sieve.ts).
  sieve(),
  lowOne(),
  shipDeck(),
  // Optional run 2, Lumi's lesson with Kes: the Cove of the home pond (see cove.ts).
  cove(),
  // Optional run 3b, the tide job: Tidepool Steps, terraced (see tidepool.ts).
  tidepoolTerraces(),
  // Part 2, runs 3 and 4: the offspring fight in Solenne's yard (see offspring.ts).
  solenneYard(),
  // Part 2, the camp walk: the same yard before the fight, warm (see camp.ts).
  warmCamp(),
  crewRun2(),
  // Part 2's first flashback: the trial, on the run 2 yard as a stand-in court.
  trialCourt(),
  wreck(),
  // Part 2, the border run: the road from the camp to the brazier yard, lit post by post (see border.ts).
  borderRoad(),
  // Part 2, the open walk from the yard to run 5: a plain board, rough (see roadwalk.ts).
  roadWalk(),
  // Part 3, the ranking house by day: the gameplay thread's plan, rough (see house.ts).
  rankingHouse(),
  // Part 3, the night's third fight: the crossing, one long street (see crossing.ts).
  crossingStreet(),
  streetNight(),
  // Part 3, the town: the pickers' quarter and its wreck field (see pickers.ts).
  pickersQuarter(),
  // Part 3, the town: the hunters' yard (see hunters.ts).
  huntersYard(),
  theBazaar(),
  coveredWay(),
  // Part 3, the town: the edge watch (see edge.ts).
  edgeWatch(),
  // Part 3, the town: the growing halls (see halls.ts).
  growingHalls(),
  // Part 3, the town: the fallen (see fallen.ts).
  theFallen(),
  beaconQuest(),
  // Part 2, run 5: the first wayside fire by the road (see wayside.ts).
  wayside(),
  // Part 2, run 6: the second wayside fire, in a ruined culvert off the road (see wayside.ts).
  culvert(),
  // Part 2, the day walk between runs 5 and 6: four stand-in stretches of road (see daywalk.ts), until the maps thread's land.
  ...([1, 2, 3, 4] as Stretch[]).map(dayStretch),
  // Part 2, runs 7 to 9: the wreck city below the order's wall, one board for all three (see city.ts).
  city(),
  // Part 2, the hub: the Fixer's place between the city's jobs (see hub.ts).
  hub(),
]);
}

/** The crew's camp, warm (Part 2, the camp walk): its own small walled camp at the north end of the border road, its gate open; drawn by camp-dress.ts. */
function warmCamp(): Shrine {
  const def: ShrineDef = { id: CAMP.shrine, name: CAMP.title, blurb: "A small walled camp in a pool of lamplight round a cooking fire, its gate standing open onto the road.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: CAMP_ROWS };
  const sh = finish({ ...def, story: true }, CAMP_ROWS, 2, null);
  // No brazier here: the board's middle is the rows' own ground again.
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[CAMP_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  return { ...sh, coast: campCoast, outline: campOutline, arms: true, lobes: [], core: { x: 0, y: 0, outline: campOutline }, noHearth: true };
}

/** The wreck (Part 2, the wake and run 1): the broken brazier ground, drawn by wreck-dress.ts. */
function wreck(): Shrine {
  const def: ShrineDef = { id: RUN1.shrine, name: RUN1.title, blurb: "A broken brazier ground on a rotten wreck, its brazier dead, the dark all round.", full: true, scale: 1, rings: [], spawnBand: [4, 9], rows: RUN1_ROWS };
  return finish({ ...def, story: true }, RUN1_ROWS, 2, null);
}

/** The border road (Part 2, the border run): the old street from the camp's gate to the brazier yard's, forking round a fallen building, dead lamp posts down it; drawn by border-dress.ts. */
function borderRoad(): Shrine {
  const def: ShrineDef = { id: BORDER.shrine, name: BORDER.title, blurb: "An old street through the dark from the camp's gate to the ruin, dead lamp posts down it.", full: true, scale: 1, rings: [], spawnBand: [BORDER.band.near, BORDER.band.far], rows: BORDER_ROWS };
  const sh = finish({ ...def, story: true }, BORDER_ROWS, 2, null);
  // No brazier here: the board's middle is the rows' own ground again (the bank is the newest post, moved by the room).
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[BORDER_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  return { ...sh, noHearth: true };
}

/** The hub (Part 2, between the city's jobs): the Fixer's front room and yard, the maps thread's draft; drawn by hub-dress.ts. No brazier. */
function hub(): Shrine {
  const rows = hubRows();
  const def: ShrineDef = { id: HUB.shrine, name: HUB.title, blurb: "The Fixer's place: a bare front room off his street door, a walled yard behind.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[rows[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = hubTile(HUB.spots.enter);
  return { ...sh, noHearth: true, starts: [[pt(seat.x, seat.y)], [pt(seat.x, seat.y)]] };
}

/** A stretch of the day walk (Part 2, between runs 5 and 6): a stand-in strip drawn in code, no brazier at its middle. */
function dayStretch(n: Stretch): Shrine {
  const rows = daywalkRows(n);
  const def: ShrineDef = { id: DAYWALK.shrine(n), name: DAYWALK.title, blurb: "A stretch of the old road across the wreck land, by day.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[rows[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(DAYWALK.startX, roadY(n, DAYWALK.startX));
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** The open walk from the yard to run 5 (Part 2): a plain board, a rough first version (roadwalk.ts). The yard's fire is the board's middle. */
function roadWalk(): Shrine {
  const def: ShrineDef = { id: ROADWALK.shrine, name: ROADWALK.title, blurb: "The ruined yard at night, and a causeway of wreckage north to a cold fire.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: ROADWALK_ROWS };
  const sh = finish({ ...def, story: true }, ROADWALK_ROWS, 2, null), b = sh.board, at = ([x, y]: readonly [number, number]) => y * b.width + x;
  // The milestone wreck's hulk (MILESTONE): its upper level, the ladder and back stair, the drop, and the hatch on the back walk (raised moss).
  const M = MILESTONE_TILES;
  for (const p of M.high) b.tiles[at(p)] = Tile.High;
  for (const p of M.stair) b.tiles[at(p)] = Tile.Stair;
  for (const p of M.drop) b.tiles[at(p)] = Tile.Rift;
  for (const p of M.hatch) b.tiles[at(p)] = Tile.Moss;
  b.raised = new Set(M.hatch.map(at));
  b.version++;
  return sh;
}

/** Part 3's crossing at night (engine/crossing.ts): one street from the outer lamps to the lift's foot. No brazier. */
function crossingStreet(): Shrine {
  const def: ShrineDef = { id: CROSSING.shrine, name: CROSSING.title, blurb: "One long street at night, from the outer lamps to the lift's foot.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: CROSSING_ROWS };
  const sh = finish({ ...def, story: true }, CROSSING_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[CROSSING_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(CROSSING.start[0], CROSSING.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's second fight at night (engine/street-night.ts): the street outside the ranking house. No brazier. */
function streetNight(): Shrine {
  const def: ShrineDef = { id: STREET_NIGHT.shrine, name: STREET_NIGHT.title, blurb: "The street outside the ranking house at night, a dark doorway full of his people.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: STREET_NIGHT_ROWS };
  const sh = finish({ ...def, story: true }, STREET_NIGHT_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[STREET_NIGHT_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(STREET_NIGHT.start[0], STREET_NIGHT.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's pickers' quarter (engine/pickers.ts): the lit quarter at the west end, the dark wreck field east of its last lamp. */
function pickersQuarter(): Shrine {
  const def: ShrineDef = { id: PICKERS.shrine, name: PICKERS.title, blurb: "A lit quarter under a fallen island's shelf, and the dark wreck field past its last lamp.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: PICKERS_ROWS };
  const sh = finish({ ...def, story: true }, PICKERS_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[PICKERS_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(PICKERS.start[0], PICKERS.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's Bazaar (engine/bazaar.ts): a covered market street, lit, stalls down both sides, a cart stop at the west end. */
function theBazaar(): Shrine {
  const def: ShrineDef = { id: BAZAAR.shrine, name: BAZAAR.title, blurb: "A covered market street, lit and crowded, stalls down both sides, a cart stop at the west end.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: BAZAAR_ROWS };
  const sh = finish({ ...def, story: true }, BAZAAR_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[BAZAAR_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(BAZAAR.start[0], BAZAAR.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's covered way from the small gate to the house (engine/town.ts): a light-tight corridor, a led stretch. */
function coveredWay(): Shrine {
  const rows = coveredRows();
  const def: ShrineDef = { id: COVERED.shrine, name: COVERED.title, blurb: "A long blind gallery with no windows.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[rows[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(COVERED.start[0], COVERED.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's hunters' yard (engine/hunters.ts): a walled yard with a brazier at its middle, a line of posts, and a second, smaller fire. */
function huntersYard(): Shrine {
  const def: ShrineDef = { id: HUNTERS.shrine, name: HUNTERS.title, blurb: "A walled yard, lit, with a brazier at its middle and marks painted on the ground.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: HUNTERS_ROWS };
  const sh = finish({ ...def, story: true }, HUNTERS_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[HUNTERS_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(HUNTERS.start[0], HUNTERS.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's edge watch (engine/edge.ts): a stretch of the low city's edge, its six outer lamps, the dark ground north of them. */
function edgeWatch(): Shrine {
  const def: ShrineDef = { id: EDGE.shrine, name: EDGE.title, blurb: "A stretch of the low city's edge: six outer lamps, the streets behind them and the dark beyond.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: EDGE_ROWS };
  const sh = finish({ ...def, story: true }, EDGE_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[EDGE_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(EDGE.start[0], EDGE.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's growing halls (engine/halls.ts): one sealed hull, its ribs and their sliding panels, eight beds, a rationed lamp. */
function growingHalls(): Shrine {
  const def: ShrineDef = { id: HALLS.shrine, name: HALLS.title, blurb: "One sealed hull, ribs across it, eight beds and a rationed lamp at the middle.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: HALLS_ROWS };
  const sh = finish({ ...def, story: true }, HALLS_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[HALLS_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(HALLS.start[0], HALLS.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's fallen (engine/fallen.ts): a wreck on its end, five decks laid out up the page, the hoist shaft through them all. */
function theFallen(): Shrine {
  const def: ShrineDef = { id: FALLEN.shrine, name: FALLEN.title, blurb: "Inside a wreck standing on its end: five decks, ladders, one open hoist shaft, the fallen's fire at its foot.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: FALLEN_ROWS };
  const sh = finish({ ...def, story: true }, FALLEN_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[FALLEN_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const [sx, sy] = fallenAt(1, FALLEN.start), seat = pt(sx, sy);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** Part 3's beacon quest (engine/beacon.ts): the unlit road east from the city's edge into the gathering round the beacon. No brazier. */
function beaconQuest(): Shrine {
  const def: ShrineDef = { id: BEACON.shrine, name: BEACON.title, blurb: "An unlit road of dead lamp posts out to the beacon, and the gathering round its fire.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows: BEACON_ROWS };
  const sh = finish({ ...def, story: true }, BEACON_ROWS, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[BEACON_ROWS[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(BEACON.start[0], BEACON.start[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** The ranking house by day (Part 3): the gameplay thread's plan and a stand-in roof room below it (house.ts); no brazier at its middle. */
function rankingHouse(): Shrine {
  const rows = houseRows();
  const def: ShrineDef = { id: HOUSE.shrine, name: HOUSE.title, blurb: "A ranked house of brights: a lit hall in a ring of dark corridors.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const b = sh.board, c = b.center;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) b.tiles[(c.y + dy) * b.width + c.x + dx] = STORY_TILE_OF[rows[c.y + dy]![c.x + dx]!] ?? Tile.Floor;
  const seat = pt(HOUSE.place[0], HOUSE.place[1]);
  return { ...sh, noHearth: true, starts: [[seat], [seat]] };
}

/** The first wayside fire (Part 2, run 5): a dead brazier at an old waystation by the road, the maps thread's draft. */
function wayside(): Shrine {
  const def: ShrineDef = { id: RUN5.shrine, name: RUN5.title, blurb: "A dead brazier at an old waystation by the road, the day going.", full: true, scale: 1, rings: [], spawnBand: [RUN5.least, 23], rows: RUN5_ROWS };
  return finish({ ...def, story: true }, RUN5_ROWS, 2, null);
}

/** The second wayside fire (Part 2, run 6): the outfall basin of an old culvert under the road, its stream and fallen arch, the maps thread's draft. */
function culvert(): Shrine {
  const def: ShrineDef = { id: RUN6.shrine, name: RUN6.title, blurb: "The outfall basin of an old culvert under the road, a stream through it and two ways in.", full: true, scale: 1, rings: [], spawnBand: [RUN6.least, 30], rows: RUN6_ROWS };
  return finish({ ...def, story: true }, RUN6_ROWS, 2, null);
}

/** The wreck city (Part 2, the arrival and runs 7 to 9): the maps thread's one board, drawn by city-dress.ts; no brazier at its middle. */
function city(): Shrine {
  const def: ShrineDef = { id: CITY.shrine, name: CITY.name, blurb: "The wreck city below the order's wall at night: a few lamps, and dark lanes between them.", full: true, scale: 1, rings: [], spawnBand: [4, 60], rows: CITY_ROWS };
  return cityShrine(finish({ ...def, story: true }, CITY_ROWS, 2, null));
}

/** Run 2 in the brazier yard, the old ruin past the camp: the brazier lit by the run (camp-dress.ts). */
function crewRun2(): Shrine {
  const def: ShrineDef = { id: RUN2.shrine, name: RUN2.title, blurb: "An old ruin round a cold brazier, lit only by the crew's lamps.", full: true, scale: 1, rings: [], spawnBand: RUN2.band, rows: RUN2_ROWS };
  const sh = finish({ ...def, story: true }, RUN2_ROWS, 2, null);
  return { ...sh, coast: campCoast, outline: campOutline, arms: true, lobes: [], core: { x: 0, y: 0, outline: campOutline } };
}

/** The flashback's trial (engine/trial.ts): the training hall's court on the training island, its lights close to the bank. */
function trialCourt(): Shrine {
  const def: ShrineDef = { id: TRIAL.shrine, name: TRIAL.title, blurb: "A stone practice court, a sand-glass and a board of chalked tallies.", full: true, scale: 1, rings: [], spawnBand: TRIAL.band, farSpawns: { band: TRIAL.far.band, share: 0, from: TRIAL.far.from }, rows: TRIAL_ROWS, gimmicks: { vents: TRIAL.vents } };
  return finish({ ...def, story: true }, TRIAL_ROWS, 2, null);
}

/** The crew's yard, breached (Part 2, runs 3 and 4): its walls, carts and cage drawn by yard-dress.ts. */
function solenneYard(): Shrine {
  const rows = yardRows();
  const def: ShrineDef = { id: OFFSPRING.shrine, name: "The crew's yard", blurb: "A ruin round a cold brazier, its west wall broken in, and something in it that eats light.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  return { ...sh, coast: oyCoast, outline: oyOutline, arms: true, lobes: [], core: { x: 0, y: 0, outline: oyOutline } };
}

/** The Kindling ground with the crater in it: everything else as run 1's island. */
function kindlingCrater(): Shrine {
  const base = shrineById(DYING.shrine);
  const board = craterBoard(base.board);
  // The stones the comet struck are gone from the drawing too.
  const gone = new Set(craterTiles(base.board).map((p) => `${p.x},${p.y}`));
  return { ...base, id: DYING.craterShrine, name: "The Kindling ground", board, props: base.props?.filter((p) => !gone.has(`${p.x},${p.y}`)), glass: true };
}

/** The Sieve: a plain chalk oval with its wells, and nothing else on it. */
function sieve(): Shrine {
  const rows = sieveRows();
  const def: ShrineDef = { id: "sieve", name: "The Sieve", blurb: "Pale chalk pierced by wells open to the cloud below.", full: true, scale: 1, rings: [], spawnBand: [10, 14], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  return { ...sh, coast: svCoast, outline: svOutline, arms: true, lobes: [], wells: SV_WELLS.map((w) => ({ ...w })) };
}

/** The low one (run 9): a plain oval cut by two long pools, with the landing at its south end. The board's centre is the landing's slip. */
/** The stranger's ship (run 10): a deck 11 by 25, the lamp amidships, open sky all round. */
function shipDeck(): Shrine {
  const rows = shipRows();
  const def: ShrineDef = { id: SHIP.shrine, name: "The ship home", blurb: "The deck of a small ship in the sky, at night.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const c = sh.board.center;
  sh.board.frame = { x: c.x + SHIP_FRAME.x0, y: c.y + SHIP_FRAME.y0, w: SHIP_FRAME.x1 - SHIP_FRAME.x0 + 1, h: SHIP_FRAME.y1 - SHIP_FRAME.y0 + 1 };
  sh.board.phoneSpan = SHIP.phoneSpan;
  // The rules' coast is the deck's edge (the rails).
  const coast = (x: number, y: number) => Math.max(Math.abs(x) - SHIP_DECK.hw, Math.abs(y) - SHIP_DECK.hl) - 0.5;
  const outline = (a: number) => Math.min((SHIP_DECK.hw + 0.5) / Math.abs(Math.cos(a) || 1e-6), (SHIP_DECK.hl + 0.5) / Math.abs(Math.sin(a) || 1e-6));
  return { ...sh, coast, outline, arms: true, lobes: [], landing: true, deck: true };
}

function lowOne(): Shrine {
  const rows = lowOneRows();
  const def: ShrineDef = { id: RESCUE.shrine, name: "The low one", blurb: "A neighbouring island, ankle-deep in cloud. Everyone is leaving.", full: true, scale: 1, rings: [], spawnBand: [14, 34], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const c = sh.board.center;
  sh.board.frame = { x: c.x + LO_FRAME.x0, y: c.y + LO_FRAME.y0, w: LO_FRAME.x1 - LO_FRAME.x0 + 1, h: LO_FRAME.y1 - LO_FRAME.y0 + 1 };
  // On a phone the view takes in half the island's depth, so the line of lamps going cold is seen.
  sh.board.phoneSpan = RESCUE.phoneSpan;
  return { ...sh, coast: loCoast, outline: loFromSlip, arms: true, lobes: [], core: { x: LO_OVAL.x, y: LO_OVAL.y, outline: loOutline }, landing: true };
}

/** The Cove (optional run 2): mostly water, its flats under the tide or out of it. The board's centre is the pond brazier, by its west end. */
function cove(): Shrine {
  const rows = coveRows();
  const def: ShrineDef = { id: COVE.shrine, name: "The Cove", blurb: "The cove of the home pond: mostly water, and the tide comes and goes.", full: true, scale: 1, rings: [], spawnBand: [3, 30], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const b = sh.board, c = b.center;
  b.frame = { x: c.x + CV_FRAME.x0, y: c.y + CV_FRAME.y0, w: CV_FRAME.x1 - CV_FRAME.x0 + 1, h: CV_FRAME.y1 - CV_FRAME.y0 + 1 };
  b.phoneSpan = COVE.phoneSpan;
  const tidal = coveFlats().map(([x, y]) => (c.y + y) * b.width + c.x + x);
  return { ...sh, coast: cvCoast, outline: cvFromBrazier, arms: true, lobes: [], core: { x: CV_ISLE.x, y: CV_ISLE.y, outline: cvOutline }, tidal };
}

/** Tidepool Steps, terraced (optional run 3b): five steps up from the court, a cascade of pools on each side. The strips are open ground on the board; the tide floods them. */
function tidepoolTerraces(): Shrine {
  const rows = tidepoolRows();
  const def: ShrineDef = { id: TIDEPOOL.shrine, name: "Tidepool Steps", blurb: "Marit's island: terraces of tide pools, stepping down to the brazier.", full: true, scale: 1, rings: [], spawnBand: [6, 18], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const b = sh.board, c = b.center;
  b.frame = { x: c.x + TP_FRAME.x0, y: c.y + TP_FRAME.y0, w: TP_FRAME.x1 - TP_FRAME.x0 + 1, h: TP_FRAME.y1 - TP_FRAME.y0 + 1 };
  b.phoneSpan = TIDEPOOL.phoneSpan;
  const tidal = tpTiles("strip").map(({ x, y }) => (c.y + y) * b.width + c.x + x);
  return { ...sh, coast: tpCoast, outline: tpOutline, arms: true, lobes: [], tidal };
}

/** Kite Fell: drawn from the maps thread's shapes, like the home island. */
function kiteFell(): Shrine {
  const { rows, turns, flags } = kiteFellRows();
  const def: ShrineDef = { id: "kite-fell", name: "Kite Fell", blurb: "Kes's island: a plain dry oval with the brazier in the middle, and the wind always up.", full: true, scale: 1, rings: [], spawnBand: [10, 15], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  // The start marks are whole stones, under the starts too.
  const ground = [...(sh.ground ?? []), ...flags.map((f) => ({ kind: "terrace" as const, ...f }))];
  return { ...sh, ground, coast: kfCoast, outline: kfOutline, arms: true, lobes: KF_LOBES, far: KF_FAR, turns, tierAngles: [3.3, 4.4, 1.9], raceOval: KF_OVAL };
}

/** The home island to walk on: drawn from the maps thread's shapes, not an IsleShape. */
function homeIsland(): Shrine {
  const { rows, turns, smallWash } = horseshoeRows();
  const def: ShrineDef = { id: "home-island", name: "Home island", blurb: "Lumi's island, to walk about on: the houses round the lake, the falls, the Kindling ground.", full: true, scale: 1, rings: [], spawnBand: [15, 21], rows };
  const sh = finish({ ...def, story: true }, rows, 2, null);
  const at = (dx: number, dy: number) => hsCoast(dx + HS_CENTRE.x, dy + HS_CENTRE.y);
  // The cliff's outline: how far out the oval's edge is (the bulge and spur have their own plateaus) at each angle from the pond brazier.
  const outline = (a: number) => {
    let r = 1;
    while (r < 200 && hsOval(Math.cos(a) * r + HS_CENTRE.x, Math.sin(a) * r + HS_CENTRE.y) < 0) r += 0.5;
    return r;
  };
  // The plateau hangs from the middle of the land, so its underside tapers under the lake, not out past the west rim.
  const mid = { x: 0, y: 2 };
  const fromMid = (a: number) => {
    let r = 1;
    while (r < 200 && hsOval(Math.cos(a) * r + mid.x, Math.sin(a) * r + mid.y) < 0) r += 0.25;
    return r;
  };
  return { ...sh, coast: at, outline, arms: true, far: HS_FAR.map((f) => ({ ...f, x: f.x - HS_CENTRE.x, y: f.y - HS_CENTRE.y })), core: { x: mid.x - HS_CENTRE.x, y: mid.y - HS_CENTRE.y, outline: fromMid }, lobes: HS_LOBES.map((l) => ({ x: l.x - HS_CENTRE.x, y: l.y - HS_CENTRE.y, r: l.r })), turns, smallWash };
}

export function shrineById(id: string): Shrine {
  const win = parseWindowId(id);
  if (win) return lowgroundsShrine(id, win.ox, win.oy, win.town);
  const def = SHRINE_DEFS.find((d) => d.id === id);
  if (!def) {
    const story = storyShrines().find((s) => s.id === id);
    if (story) return story;
  }
  return builtShrine(def ?? SHRINE_DEFS[0]!);
}

/** Part 3's lowgrounds city, a window of it (engine/lowgrounds.ts): built when asked for, the last few kept. */
const LOWGROUNDS_BUILT = new Map<string, Shrine>();
function lowgroundsShrine(id: string, ox: number, oy: number, town = false): Shrine {
  let s = LOWGROUNDS_BUILT.get(id);
  if (s) return s;
  const rows = windowRows(ox, oy, town);
  const def: ShrineDef = { id, name: LOWGROUNDS.title, blurb: "The lowgrounds city, rough: streets and blocks at full size.", full: true, scale: 1, rings: [], spawnBand: [3, 12], rows };
  s = { ...finish({ ...def, story: true }, rows, 2, null), noHearth: true };
  LOWGROUNDS_BUILT.set(id, s);
  if (LOWGROUNDS_BUILT.size > 4) LOWGROUNDS_BUILT.delete(LOWGROUNDS_BUILT.keys().next().value!);
  return s;
}

/** A shrine from its def, built the first time it is asked for. */
function builtShrine(def: ShrineDef): Shrine {
  let s = BUILT.get(def.id);
  if (!s) {
    try {
      s = buildShrine(def);
    } catch (e) {
      throw new Error(`${def.id}: ${(e as Error).message}`);
    }
    BUILT.set(def.id, s);
  }
  return s;
}

/** Every island, in menu order. Builds any not built yet. */
export function allShrines(): Shrine[] {
  return SHRINE_DEFS.map((d) => shrineById(d.id));
}

/**
 * Maps that have been redrawn, and the map that replaces each. The old one stays in the game (story mode plays on
 * the old Tidepool Steps), but it is off the lobby's list wherever its replacement can be played (Ladi, 23 Dec).
 */
export const REPLACED_BY: Record<string, string> = {
  "tidepool-steps": "tidepool-tide",
  "misty-stones": "misty-moor",
  "blossom-garden": "blossom-lawn",
  "fairy-ring": "fairy-glade",
  "night-glade": "night-wood",
  "castle-rise": "castle-keep",
  glacier: "glacier-floe",
  "crystal-spire": "crystal-geode",
  "sundial-court": "sundial-observatory",
  "old-bastion": "bastion-star",
};

/** Is this map on the lobby's list for a room of this many guilds? An old map is not, where its new version seats them. */
export function inLobby(id: string, teams: number): boolean {
  const next = REPLACED_BY[id];
  return !next || shrineById(next).maxGuilds < Math.max(2, teams);
}

/**
 * The layout for a round with this many teams: the usual island for 2, the four-way island for
 * 3 or 4 (with 3, one side stays empty). Same id either way, so the look and theme match.
 */
/**
 * The Bonfire lengths a shrine can be set to, in seconds: never so short that the fire can't reach one
 * hearth for each guild (to the half minute below), and up to 20 minutes.
 */
function bonfireRangeFor(def: { bonfireRange?: [number, number]; bonfireHold?: number; bonfireTravel?: number }, teams: number): [number, number] {
  const each = (((def.bonfireHold || 28) + (def.bonfireTravel || 5)) * 600) / 1000;
  const fair = Math.floor((teams * each) / 30) * 30;
  return [Math.max(def.bonfireRange?.[0] ?? 180, fair), Math.max(def.bonfireRange?.[1] ?? 0, 1200)];
}

/** A shrine whose board for three or four guilds is drawn as its own map. */
function drawnFor(def: ShrineDef, teams: 3 | 4): Shrine {
  const plan = teams === 3 ? def.many!.three : def.many!.four;
  const { blowholes, sluice, stags } = def.gimmicks ?? {};
  const gimmicks = { ...(plan.blowholes && { blowholes: { ...blowholes!, at: plan.blowholes } }), ...(plan.sluice && { sluice: { ...sluice!, ...plan.sluice } }), ...(plan.stags && { stags: { ...stags!, course: plan.stags } }) };
  const alcoves = plan.alcoves && { spots: [], four: plan.alcoves, share: def.alcoves!.share };
  const nookSpawns = plan.nooks && { at: plan.nooks, share: def.nookSpawns!.share };
  return fourWayFrom({ ...def, fullRows: undefined, fourRows: plan.rows, farSpawns: plan.farSpawns ?? def.farSpawns, four: { whole: true, gimmicks }, alcoves, nookSpawns, wisps: 3 }, 0, teams);
}

export function shrineFor(id: string, teams: number, seed = 0): Shrine {
  const base = shrineById(id);
  if (seed && base.gimmicks.maze) return mazeShrine(base.id, teams, seed);
  if (seed && base.gimmicks.harvest?.isles) return lighthouseShrine(base.id, teams, seed);
  if (seed && base.gimmicks.harvest) return harvestShrine(base.id, teams, seed);
  if (teams <= 2 || base.maxGuilds < teams) return base;
  const def = SHRINE_DEFS.find((d) => d.id === base.id)!, key = def.many ? `${base.id}~${teams}` : base.id;
  let four = FOUR_WAY.get(key);
  if (!four) {
    four = def.many ? drawnFor(def, teams === 3 ? 3 : 4) : buildFourWay(def);
    FOUR_WAY.set(key, four);
  }
  if (teams >= 4) return four;
  return { ...four, teams, wispSpawns: four.wispSpawns.slice(0, teams), starts: four.starts.slice(0, teams) };
}

/** Whether this map is redrawn from a new seed each round. */
export function reshuffles(id: string): boolean {
  const gm = SHRINE_DEFS.find((d) => d.id === id)?.gimmicks;
  return !!gm?.maze || !!gm?.harvest;
}

/** True if every walkable tile can be walked to from each gate and walked home from (a slide goes one way). */
export function walksBothWays(s: Shrine): boolean {
  const b = s.board, W = b.width;
  const out: number[][] = [], back: number[][] = [];
  let all = 0;
  for (let i = 0; i < b.tiles.length; i++) {
    const p = pt(i % W, Math.floor(i / W));
    if (!b.passable(p, Mover.Walker)) continue;
    all++;
    for (const d of DIRS) {
      if (!b.canStep(p, d.x, d.y, Mover.Walker)) continue;
      const k = i + d.y * W + d.x;
      (out[i] ??= []).push(k);
      (back[k] ??= []).push(i);
    }
  }
  // From one gate is enough: if it reaches everywhere and everywhere reaches it, so it is for the others.
  const from = s.starts[0]![0]!.y * W + s.starts[0]![0]!.x;
  for (const g of [out, back]) {
    const seen = new Uint8Array(b.tiles.length), open = [from];
    let n = 1;
    seen[from] = 1;
    while (open.length) for (const k of g[open.pop()!] ?? []) if (!seen[k]) (seen[k] = 1, n++, open.push(k));
    if (n !== all) return false;
  }
  return true;
}

/**
 * Harvest Cross redrawn from `seed`. What stays put: the homes, the light bands, the centre brazier,
 * the cart's rails, the lantern lines, and the two braziers nearest each home. What is drawn afresh,
 * each quarter on its own with no mirroring: the other braziers (five a quarter), the teleport stones
 * (still two a quarter, each to one in the quarter straight across) and the thickets.
 */
function harvestLayout(seed: number, attempt: number): { rows: string[]; two: string[]; stones: number[][] } {
  let a = (seed * 2654435761 + attempt * 40503 + 1) >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const P = DARK_HARVEST, plan = { home: P.home, rail: P.rail, band: P.band, lines: P.lines }, C = HV_C;
  const dist = (x: number, y: number, q: readonly number[]) => Math.hypot(x - q[0]!, y - q[1]!);
  // The cart's line, a point to the tile: nothing is set down on its track.
  const rails: number[][] = [], line = railLine(plan);
  for (let i = 0; i < line.length; i += 8) rails.push([line[i]!, line[i + 1]!]);
  const posts: number[][] = P.lines.flatMap((l) => l.map((q) => [...q]));
  const homes: number[][] = P.homes.map((h) => [...h]);
  // Well inside the dark: `m` tiles clear of a light band and of the map's edge.
  const dark = (x: number, y: number, m: number) =>
    Math.max(Math.abs(x), Math.abs(y)) <= C - 8 - m &&
    // Every step out to m along both diagonals: near the middle a band is thinner than m, and its far side is dark again.
    Array.from({ length: m + 1 }, (_, k) => k).every((k) => [[k, k], [k, -k], [-k, k], [-k, -k]].every(([dx, dy]) => !inBand(plan, x + dx!, y + dy!)));
  const clear = (x: number, y: number, from: number[][], d: number) => from.every((q) => dist(x, y, q) >= d);
  const spot = (quarter: number, ok: (x: number, y: number) => boolean): number[] | null => {
    for (let k = 0; k < 400; k++) {
      const x = Math.round(rnd() * 2 * (C - 8)) - (C - 8), y = Math.round(rnd() * 2 * (C - 8)) - (C - 8);
      if (quarterOf(plan, x, y) === quarter && ok(x, y)) return [x, y];
    }
    return null;
  };
  // The two braziers nearest each home stay where they are drawn: the ones out along the map's edge.
  const fixed = (q: readonly number[]) => Math.max(Math.abs(q[0]!), Math.abs(q[1]!)) >= P.home - 2;
  const braziers: number[][] = P.braziers.filter(fixed).map((q) => [...q]);
  const fresh: number[][] = [];
  for (let quarter = 0; quarter < 4; quarter++)
    for (let n = 0; n < 5; n++) {
      const q = spot(quarter, (x, y) => dark(x, y, 4) && Math.hypot(x, y) >= 22 && clear(x, y, [...braziers, ...fresh], 16) && clear(x, y, posts, 10) && clear(x, y, homes, 25) && clear(x, y, rails, 4));
      if (q) fresh.push(q);
    }
  // Raised ground: hills a level up, walked onto from any side. Two of a quarter's fresh braziers
  // stand on one, and two more plateaus a quarter stand empty, for the longer view from the top.
  const high = new Map<number, string>(), tops: number[][] = [];
  const raise = (cx: number, cy: number, a: number, b: number) => {
    // A hill, not a slab: a rough oval whose edge wanders in and out as it goes round.
    const p1 = rnd() * 6.28, p2 = rnd() * 6.28;
    for (let dy = -b - 1; dy <= b + 1; dy++)
      for (let dx = -a; dx <= a; dx++) {
        const ang = Math.atan2(dy, dx), w = 1.02 + 0.14 * Math.sin(ang * 2 + p1) + 0.1 * Math.sin(ang * 3 + p2);
        if ((dx / a) ** 2 + (dy / b) ** 2 <= w * w) high.set((cy + dy + C) * P.size + cx + dx + C, "U");
      }
    tops.push([cx, cy, Math.max(a, b)]);
  };
  const size = () => 3 + Math.floor(rnd() * 3);
  const roomFor = (x: number, y: number, r: number, own?: number[]) =>
    dark(x, y, r + 5) && clear(x, y, rails, r + 4) && clear(x, y, posts, r + 5) && clear(x, y, homes, r + 20) && tops.every((t) => dist(x, y, t) >= r + t[2]! + 6) &&
    [...braziers, ...fresh].every((q) => q === own || dist(x, y, q) >= r + 6);
  for (let quarter = 0; quarter < 4; quarter++) {
    let on = 0;
    for (const q of fresh) {
      if (on >= 2 || quarterOf(plan, q[0]!, q[1]!) !== quarter) continue;
      const a = size(), b = size();
      if (!roomFor(q[0]!, q[1]!, Math.max(a, b), q)) continue;
      raise(q[0]!, q[1]!, a, b);
      on++;
    }
    for (let n = 0; n < 2; n++) {
      const a = size() + 1, b = size() + 1;
      const q = spot(quarter, (x, y) => Math.hypot(x, y) >= 26 && roomFor(x, y, Math.max(a, b)));
      if (q) raise(q[0]!, q[1]!, a, b);
    }
    // And two hollows: the same rough ovals, sunk instead of raised. Nothing joins them; their sides are gentle.
    for (let n = 0; n < 2; n++) {
      const a = size() + 2, b = size() + 1;
      // A hollow needs less elbow room than a hill: nothing stands in it, so it may lie close to its neighbours.
      const r = Math.max(a, b);
      const fits = (x: number, y: number) =>
        Math.hypot(x, y) >= 22 && dark(x, y, r + 3) && clear(x, y, rails, r + 3) && clear(x, y, posts, r + 4) && clear(x, y, homes, r + 14) &&
        tops.every((t) => dist(x, y, t) >= r + t[2]! + 3) && [...braziers, ...fresh].every((h) => dist(x, y, h) >= r + 4);
      const q = spot(quarter, fits) ?? spot(quarter, fits);
      if (!q) continue;
      const p1 = rnd() * 6.28, p2 = rnd() * 6.28;
      for (let dy = -b - 1; dy <= b + 1; dy++)
        for (let dx = -a - 1; dx <= a + 1; dx++) {
          const ang = Math.atan2(dy, dx), w = 1.02 + 0.14 * Math.sin(ang * 2 + p1) + 0.1 * Math.sin(ang * 3 + p2);
          if ((dx / a) ** 2 + (dy / b) ** 2 <= w * w) high.set((q[1]! + dy + C) * P.size + q[0]! + dx + C, "V");
        }
      tops.push([q[0]!, q[1]!, Math.max(a, b) + 1]);
    }
  }
  const offTops = (x: number, y: number, d: number) => tops.every((t) => dist(x, y, t) >= t[2]! + d);
  const stones: number[][] = [], placed: number[][] = [];
  const stoneOk = (x: number, y: number) => dark(x, y, 4) && Math.hypot(x, y) >= 30 && clear(x, y, [...braziers, ...fresh], 14) && clear(x, y, posts, 8) && clear(x, y, homes, 30) && clear(x, y, rails, 5) && clear(x, y, placed, 20) && offTops(x, y, 6);
  for (const quarter of [0, 1])
    for (let n = 0; n < 2; n++) {
      const s0 = spot(quarter, stoneOk);
      if (s0) placed.push(s0);
      const s1 = s0 && spot(quarter + 2, stoneOk);
      if (!s0 || !s1) continue;
      placed.push(s1);
      stones.push([s0[0]! + C, s0[1]! + C, s1[0]! + C, s1[1]! + C]);
    }
  // The wisp marks either side of each home's band are kept clear too.
  const marks = homes.flatMap(([hx, hy]) => [[Math.round(hx! * 0.2), Math.round(hy! * 0.8)], [Math.round(hx! * 0.8), Math.round(hy! * 0.2)]]);
  const keep = [...braziers, ...fresh, ...placed, ...posts, ...marks, [0, 0]];
  const rocks = new Set<number>();
  for (let quarter = 0; quarter < 4; quarter++)
    for (let n = 0; n < 22; n++) {
      const r = 1.8 + rnd() * 2.4;
      const q = spot(quarter, (x, y) => dark(x, y, Math.ceil(r) + 2) && clear(x, y, rails, r + 2.5) && clear(x, y, keep, r + 5) && clear(x, y, homes, r + 16) && offTops(x, y, r + 5));
      if (!q) continue;
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (Math.hypot(dx, dy * 1.2) <= r + 0.6 * rnd()) rocks.add((q[1]! + dy + C) * P.size + q[0]! + dx + C);
    }
  const isBrazier = new Set([...braziers, ...fresh].map((q) => (q[1]! + C) * P.size + q[0]! + C));
  // Thickets that run together can close off a pocket of ground: fill any tile that can't be walked to from the centre.
  const N = P.size, open = (k: number) => !rocks.has(k) && DARK_HARVEST_ROWS[Math.floor(k / N)]![k % N] !== "X" && !isBrazier.has(k);
  const seen = new Uint8Array(N * N), todo = [C * N + C + 2];
  seen[todo[0]!] = 1;
  for (let i = 0; i < todo.length; i++) {
    const k = todo[i]!;
    for (const n of [k - 1, k + 1, k - N, k + N]) if (n >= 0 && n < N * N && !seen[n] && open(n)) (seen[n] = 1), todo.push(n);
  }
  for (let k = 0; k < N * N; k++) if (!seen[k] && open(k)) rocks.add(k);
  const redraw = (rows: string[]) =>
    rows.map((row, y) =>
      [...row]
        .map((ch, x) => {
          const k = y * P.size + x, home = Math.abs(Math.abs(x - C) - P.home) <= 1 && Math.abs(Math.abs(y - C) - P.home) <= 1, mid = x === C && y === C;
          if (ch === "H" && !home && !mid) ch = ".";
          if (ch === "#") ch = ".";
          if (isBrazier.has(k)) return "H";
          if (ch === "." && high.has(k)) return high.get(k)!;
          return ch === "." && rocks.has(k) ? "#" : ch;
        })
        .join(""),
    );
  return { rows: redraw(DARK_HARVEST_ROWS), two: redraw(DARK_HARVEST_TWO_ROWS), stones };
}

/** A stream of dice for a round's angle spots, apart from the ones its ground is drawn with. */
function angleDice(seed: number) {
  let a = (seed * 2654435761 + 7411) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The braziers of Harvest Cross that have an angle spot this round: any that stand in the dark, by turns from each quarter. */
function crossBraziers(s: Shrine, rnd: () => number): Pt[] {
  const plan = s.gimmicks.harvest!, c = s.board.center, by: Pt[][] = [[], [], [], []];
  for (const h of s.hearths) {
    const q = quarterOf(plan, h.x - c.x, h.y - c.y);
    if (q >= 0 && q < 4 && Math.hypot(h.x - c.x, h.y - c.y) > HARVEST.plaza && Math.min(Math.abs(h.x - c.x), Math.abs(h.y - c.y)) < plan.home) by[q]!.push(h);
  }
  for (const list of by) for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j]!, list[i]!]; }
  return Array.from({ length: Math.max(...by.map((l) => l.length)) }, (_, k) => by.flatMap((l) => (l[k] ? [l[k]!] : []))).flat();
}

/** How many angle spots a quarter of Harvest Cross has. */
const CROSS_ANGLES = 4;

/** A round's Dark Harvest map with angle spots set by its braziers (one at most each), or as it was if they would cut anything off. */
function withAngles(s: Shrine, seed: number, whole: (s: Shrine) => boolean, braziers: (rnd: () => number) => Pt[]): Shrine {
  const b = s.board, c = b.center, W = b.width, plan = s.gimmicks.harvest!, rnd = angleDice(seed), was = b.tiles.slice();
  const field = new Set(s.spawnField.map((p) => p.y * W + p.x));
  const pads = [...(s.gimmicks.stones ?? []), ...(s.gimmicks.portals ?? [])].flatMap(([ax, ay, bx, by]) => [pt(ax!, ay!), pt(bx!, by!)]);
  const free = (p: Pt) => field.has(p.y * W + p.x) && pads.every((q) => cheb(p, q) >= 4) && s.wispSpawns.flat().every((q) => cheb(p, q) >= 3);
  const angles: AngleSpot[] = [], per = [0, 0, 0, 0];
  for (const h of braziers(rnd)) {
    const q = plan.isles ? -1 : quarterOf(plan, h.x - c.x, h.y - c.y);
    if (q >= 0 && per[q]! >= CROSS_ANGLES) continue;
    const spot = scatterAngle(torchGround(b, s.hearths, h, HARVEST.bank), angles.length % 2 === 0, rnd, free);
    if (!spot) continue;
    angles.push(spot);
    if (q >= 0) per[q]!++;
  }
  if (whole(s)) return withSpots(s, angles, was);
  // Some stones cut a corner off: set the spots down again one by one, and leave out those that do.
  was.forEach((t, i) => (b.tiles[i] = t));
  const kept = angles.filter((a) => {
    for (const p of a.blocks) b.tiles[p.y * W + p.x] = Tile.Wall;
    if (whole(s)) return true;
    for (const p of a.blocks) b.tiles[p.y * W + p.x] = was[p.y * W + p.x]!;
    return false;
  });
  return withSpots(s, kept, was);
}

/** Thornwood Maze with its angle spots. The hedges by a hearth stand open while the fire is there, so each has to work that way too. */
function withMazeAngles(s: Shrine, teams: 2 | 4, seed: number): Shrine {
  const b = s.board, W = b.width, was = b.tiles.slice();
  const c = b.center, gm = s.gimmicks;
  const away = [...s.starts.map((t) => t[0]!), ...(gm.stones ?? []).flatMap(([ax, ay, bx, by]) => [pt(ax!, ay!), pt(bx!, by!)]), ...(gm.groves ?? []).flatMap(([fx, fy, px, py]) => [pt(c.x + fx!, c.y + fy!), pt(c.x + px!, c.y + py!)])];
  // From the first gate to every hearth. The maze and its spots are the same from the others.
  const walks = () => { const d = stepsFrom(b, new Set(), [s.starts[0]![0]!], 9999); return s.hearths.map((h) => d.get(h.y * W + h.x) ?? 9999); };
  const before = walks();
  const angles = mazeAngles(b, s.hearths, teams, BONFIRE.radius, angleDice(seed), (p) => away.every((q) => cheb(p, q) >= 4), () => walks().every((d, k) => d <= before[k]! + 1));
  // (The plan of what shifts is worked out from the finished hedges, so this comes last.)
  const made = settled(s, angles, was, walksBothWays), plan = mazePlan(made);
  return { ...made, angles: made.angles!.filter((a) => {
    const i = s.hearths.indexOf(a.fire), open = new Board(W, b.height, b.tiles.slice());
    for (const h of plan) if (h.kind === "fire" && h.hearth === i) for (const t of h.tiles) open.tiles[t] = h.under;
    return !!judgeAngle(torchGround(open, s.hearths, a.fire, BONFIRE.radius), a.at, a.kind);
  }) };
}

/** The map with these spots, whose stones already stand on its board: no wisp comes up where one is. */
const withSpots = (s: Shrine, angles: AngleSpot[], was: Tile[]): Shrine => ({ ...s, angles, spawnField: s.spawnField.filter((p) => s.board.tile(p) === was[p.y * s.board.width + p.x]) });

/** The same, or the map without them if some ground is now cut off. */
function settled(s: Shrine, angles: AngleSpot[], was: Tile[], whole: (s: Shrine) => boolean): Shrine {
  const b = s.board;
  if (!whole(s)) {
    was.forEach((t, i) => (b.tiles[i] = t));
    return { ...s, angles: [] };
  }
  return withSpots(s, angles, was);
}

function harvestShrine(id: string, teams: number, seed: number): Shrine {
  const kind = teams >= 3 ? 4 : 2;
  const key = `${id}~${kind}~${seed}`;
  let s = MAZES.get(key);
  if (!s) {
    const def = SHRINE_DEFS.find((d) => d.id === id)!;
    for (let attempt = 0; attempt < 8 && !s; attempt++) {
      const lay = harvestLayout(seed, attempt);
      try {
        const gimmicks = { ...def.gimmicks, stones: lay.stones };
        const made = kind === 4 ? fourWayFrom({ ...def, fourRows: lay.rows, gimmicks }, 0) : buildShrine({ ...def, fullRows: lay.two, gimmicks });
        if (lay.stones.length === 4 && made.hearths.length === 33 && walksBothWays(made)) s = withAngles({ ...made, seed }, seed, walksBothWays, (rnd) => crossBraziers(made, rnd));
      } catch {
        // This draw doesn't build: try the next.
      }
    }
    s ??= shrineFor(id, kind);
    if (MAZES.size >= 6) MAZES.delete(MAZES.keys().next().value!);
    MAZES.set(key, s);
  }
  if (teams === 3) return { ...s, teams, wispSpawns: s.wispSpawns.slice(0, teams), starts: s.starts.slice(0, teams) };
  return s;
}

/**
 * Lighthouse Point for a round: the same islands, with the teleporters' routes and the staircases drawn from `seed`.
 * A draw that would leave somewhere out of reach is passed over for the next.
 */
function lighthouseShrine(id: string, teams: number, seed: number): Shrine {
  const kind = teams >= 3 ? 4 : 2;
  const key = `${id}~${kind}~${seed}`;
  let s = MAZES.get(key);
  if (!s) {
    const def = SHRINE_DEFS.find((d) => d.id === id)!;
    // The round's island set, and its teleporters and staircases.
    const isles = LIGHTHOUSE_SETS[lighthouseSet(seed)]!;
    for (let attempt = 0; attempt < 24 && !s; attempt++) {
      const lay = lighthouseLayout(seed, attempt, isles);
      if (!lay) continue;
      try {
        const gimmicks = { ...def.gimmicks, harvest: { ...def.gimmicks!.harvest!, isles }, portals: lay.portals, escapes: lay.escapes };
        const made = kind === 4 ? fourWayFrom({ ...def, fourRows: lay.four, gimmicks }, 0) : buildShrine({ ...def, fullRows: lay.two, gimmicks });
        if (reachesAll(made)) s = withAngles({ ...made, seed }, seed, reachesAll, () => isles.dark.map(([x, y]) => pt(made.board.center.x + x, made.board.center.y + y)));
      } catch {
        // This draw doesn't build: try the next.
      }
    }
    s ??= shrineFor(id, kind);
    if (MAZES.size >= 6) MAZES.delete(MAZES.keys().next().value!);
    MAZES.set(key, s);
  }
  if (teams === 3) return { ...s, teams, wispSpawns: s.wispSpawns.slice(0, teams), starts: s.starts.slice(0, teams) };
  return s;
}

/**
 * Can every guild get everywhere and back: on foot, by the one-way teleporters, and home by the escape ones?
 * (Islands in a sea: walking alone reaches nothing past your own shore.)
 */
export function reachesAll(s: Shrine): boolean {
  const b = s.board, W = b.width;
  const hops = new Map<number, number>();
  for (const [x, y, tx, ty] of s.gimmicks.portals ?? []) hops.set(y! * W + x!, ty! * W + tx!);
  const escapes = new Set((s.gimmicks.escapes ?? []).map(([x, y]) => y! * W + x!));
  let all = 0;
  for (let i = 0; i < b.tiles.length; i++) if (b.passable(pt(i % W, Math.floor(i / W)), Mover.Walker)) all++;
  // The steps from each tile, worked out once for all the gates.
  const steps: number[][] = [];
  for (const st of s.starts) {
    const home = st[0]!.y * W + st[0]!.x, seen = new Uint8Array(b.tiles.length), open = [home];
    let count = 1;
    seen[home] = 1;
    while (open.length) {
      const i = open.pop()!, hop = hops.get(i);
      const next = hop !== undefined ? [hop] : escapes.has(i) ? [home] : (steps[i] ??= DIRS.filter((d) => b.canStep(pt(i % W, Math.floor(i / W)), d.x, d.y, Mover.Walker)).map((d) => i + d.y * W + d.x));
      for (const n of next) if (!seen[n]) (seen[n] = 1, count++, open.push(n));
    }
    if (count !== all) return false;
  }
  return true;
}

// The last few mazes drawn: a room plays one for a round, and its screens ask for it every frame.
const MAZES = new Map<string, Shrine>();

/**
 * A maze map redrawn from `seed`: the same clearings, high ground and rules, with the lanes, slides,
 * thin hedges and teleport stones drawn afresh. The same seed always gives the same maze, on the
 * server and on every screen. A draw that would leave somewhere cut off is passed over for the next.
 */
function mazeShrine(id: string, teams: number, seed: number): Shrine {
  const kind = teams >= 3 ? 4 : 2;
  const key = `${id}~${kind}~${seed}`;
  let s = MAZES.get(key);
  if (!s) {
    const def = SHRINE_DEFS.find((d) => d.id === id)!;
    for (let attempt = 0; attempt < 24 && !s; attempt++) {
      const lay = mazeLayout(kind, seed, attempt);
      if (!lay) continue;
      try {
        const made =
          kind === 4
            ? fourWayFrom({ ...def, fourRows: lay.rows, four: { ...def.four, gimmicks: { ...def.four?.gimmicks, stones: lay.stones, groves: lay.groves } } }, 0)
            : buildShrine({ ...def, fullRows: lay.rows, gimmicks: { ...def.gimmicks, stones: lay.stones, groves: lay.groves } });
        if (walksBothWays(made)) s = withMazeAngles({ ...made, seed }, kind, seed);
      } catch {
        // This draw doesn't build (a hearth or spawn it can't place): try the next.
      }
    }
    // No good draw in two dozen tries: fall back on the maze as first drawn.
    s ??= shrineFor(id, kind);
    if (MAZES.size >= 6) MAZES.delete(MAZES.keys().next().value!);
    MAZES.set(key, s);
  }
  if (teams === 3) return { ...s, teams, wispSpawns: s.wispSpawns.slice(0, teams), starts: s.starts.slice(0, teams) };
  return s;
}
