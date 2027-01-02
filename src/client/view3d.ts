// The 3D shrine: a floating stone plaza above a sea of cloud at dusk, lit by the brazier's
// fire and the wisps' own glow. Three.js with bloom. Game state comes in as snapshots; this
// file only draws them.

import { lowgroundsBlocks } from "./lowgrounds-dress.js";
import { VALLEY_REACH, makeValley } from "./valley.js";
import { SluiceView, meadow, sluiceDrawBoard, sluiceWater } from "./sluiceView.js";
import { PutOut, PUT_OUT_LOOK } from "./putOutFx";
import * as THREE from "three";
import { TokenFx } from "./tokenFx.js";
import { BonfireFx } from "./bonfireFx.js";
import { MapFx } from "./mapFx.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { BugBurst, spawnBugBurst } from "./bugBurst.js";
import { POWER, POWER_COLORS, POWER_KINDS, type PowerKind } from "../engine/powerups.js";
import { WornFx, type WornState, WORN_FRAG_COLOR, WORN_FRAG_COMMON, WORN_FRAG_EMISSIVE } from "./playerfx.js";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Board, Mover, Tile, pt, slideDir } from "../engine/board.js";
import { Blowholes, flyLift } from "./blowholes.js";
import { blowholesOf, TICK_MS, inBlast, sightOf, nightSightOf, harvestSightOf, dockOf, dockWay, roadEnd, sideDoorOpen, gateTurnOpen, mazePlan, PULL_REACH, PUSH_REACH, SUNDIAL_FROM, bridgeLayout, bridgesDown, lanternLayout, MAZE, NIGHT, gustLanes, THIN_ICE, type BridgeLayout, gateOpen, mistBanks, steamOn, steamVents, sundialStep, sundialTiles, platesHeld, quarterOf, MOSS_HP, type GameSnapshot, type Guild } from "../engine/game.js";
import { GATEHOUSE_HALF, armSamples, gatehouses, ringWalls, type Ring, type Shrine } from "../engine/maps.js";
import { ROADWALK } from "../engine/roadwalk.js";
import { BEACON } from "../engine/beacon.js";
import { HOUSE } from "../engine/house.js";
import { CROSSING } from "../engine/crossing.js";
import { STREET_NIGHT } from "../engine/street-night.js";
import { PICKERS } from "../engine/pickers.js";
import { HUNTERS } from "../engine/hunters.js";
import { BAZAAR } from "../engine/bazaar.js";
import { HALLS } from "../engine/halls.js";
import { FALLEN } from "../engine/fallen.js";
import { bandHalf, cartOnLine, FERRY, ferryBerth, ferryRound, type FerryCall, grassAt, inBand, ISLE0, lightInto, onRails, PLAZA, railGap, railLine, railXY, RAIL_GAUGE, RAIL_HALF, HARVEST, MASK, ROAD, roadDone, SWEEP, sweepAngle, type MaskKind } from "../engine/harvest.js";
import { duneWidth, makeLagoon, tidalCoast, tidalShelf, type Lagoon } from "./lagoon.js";
import { contourLoops } from "./contour.js";
import { DIAL_Y, ObservatoryView, TERRACE_Y } from "./observatoryView.js";
import { asHideable, asPlant, isPlantModel, SeeThrough, stoneCopy } from "./seeThrough.js";
import { clipToScreen, frameBox } from "./project.js";
import { StagWoodView } from "./stagWood.js";
import { BASTION_Y, BastionView } from "./bastion.js";
import { isBush, trackTile } from "../engine/stagPlan.js";
import { LitCircleView } from "./litCircle.js";
import { GardenView } from "./garden.js";
import { BrambleMere, ELEMENT } from "./brambleMere.js";
import { stoneTurn } from "../engine/frostfire.js";
import { ICE_LIFT } from "./iceBlockView.js";
import { panic } from "./icePose.js";
import { GladeView } from "./gladeView.js";
import { GeodeView, geodeSlopes } from "./geodeView.js";
import { FloeView } from "./floeView.js";
import { CastleView, castleStairs } from "./castleView.js";
import { fistReachSound } from "./offspringSfx.js";
import { GAZE_WARP, gazeLens, gazeMote, stepLens } from "./gazeLens.js";
import { FLAME_COLORS, type Flame } from "../engine/protocol.js";
import { makeCloud, makeCurtain, makeIsland, makeWaterfall } from "./islands.js";
import { DYING, crowdSpot, terraceHeight } from "../engine/dying.js";
import { DRESS, dressVerge, quarryPit, sieveGrain, sieveMask, sievePaths, wellLoop } from "./sieve-dress.js";
import { SIEVE } from "../engine/sieve.js";
import { RESCUE_LOOK, RescueFx, type VillagerRig } from "./rescue-dress.js";
import { OffspringFx } from "./offspring-dress.js";
import { dressField } from "./field-dress.js";
import { dressYard } from "./yard-dress.js";
import { CampFx, Run2Fx, POLE_GLINT, dressCamp, dressDayPoles, glintPoles } from "./camp-dress.js";
import { Run2SceneFx } from "./run2-scene.js";
import { RUN2, RUN2_LIGHTS, RUN2_PIECES } from "../engine/run2.js";
import { TRIAL } from "../engine/trial.js";
import { RUN1 } from "../engine/run1.js";
import { WAYSIDE_LOOK, WaysideFx, duskify } from "./wayside-dress.js";
import { unsaidName } from "./part2.js";
import { CHARGE_LOOK, ChargeFx } from "./roadwalk-charge.js";
import { EggFx } from "./roadwalk-egg.js";
import { HouseFx } from "./house-dress.js";
import { TrailFx } from "./roadwalk-trail.js";
import { ROADWALK_LOOK, RoadLamps, dressRoadwalk } from "./roadwalk-ground.js";
import { BeaconFx } from "./beacon-dress.js";
import { StreetNightFx } from "./street-night-dress.js";
import { PickersFx } from "./pickers-dress.js";
import { HuntersFx } from "./hunters-dress.js";
import { BazaarFx } from "./bazaar-dress.js";
import { TownFx } from "./town-dress.js";
import { COVERED } from "../engine/town.js";
import { EdgeFx } from "./edge-dress.js";
import { EDGE } from "../engine/edge.js";
import { HallsFx } from "./halls-dress.js";
import { FallenFx } from "./fallen-dress.js";
import { DaywalkFx } from "./daywalk-dress.js";
import { HubFx } from "./hub-dress.js";
import { HUB } from "../engine/hub.js";
import { STREAM_U, dressWaysideStream } from "./wayside-stream.js";
import { dressWaysideGround, waysideStoneMap } from "./wayside-ground.js";
import { RUN5, RUN6 } from "../engine/wayside.js";
import { CITY } from "../engine/city.js";
import { HEAVY } from "../engine/heavy.js";
import { CityFx } from "./city-dress.js";
import { city8Step } from "./city8-dress.js";
import { KnockFx } from "./knock.js";
import { dressCulvertGround } from "./culvert-ground.js";
import { Run1Fx, WRECK_LOOK, dressWreck } from "./wreck-dress.js";
import { BorderFx, dressBorder } from "./border-dress.js";
import { BORDER } from "../engine/border.js";
import { dressTrial } from "./trial-dress.js";
import { CAMP, shownName } from "../engine/camp.js";
import { OFFSPRING } from "../engine/offspring.js";
import { VILLAGERS, VILLAGER_BASES, tintVillager, type Villager } from "./villagers.js";
import { RematchFx } from "./rematch-dress.js";
import { CoveFx } from "./cove-dress.js";
import { KiteFx } from "./kite-dress.js";
import { TidepoolFx } from "./tidepool-dress.js";
import { drawOptHud } from "./opt-hud.js";
import { SHIP_LOOK, ShipFx } from "./ship-dress.js";
import { SHIP, SHIP_DECK } from "../engine/shiphome.js";
import { RESCUE } from "../engine/rescue.js";
import { ambientParticles, CAMP_DAY, campDusk, LIGHTS, mixLook, makeBuilding, makeTileProp, makeVolcano, themeFor, type PropKind, type Theme } from "./themes.js";
import { DAY, DAY_LAMPS } from "../engine/day.js";
import { standInDone, tryStandIn, type PerfStep } from "./loading.js";
import { WILDLIFE, Wildlife } from "./wildlife.js";
import { dyedTexture, giveStaff, heldClips } from "./skin-body.js";
import { skinById, type SkinDef } from "../engine/skins.js";

// A flat-shaded face seen edge-on (the needles of rock that hang far under a big island) can lose all precision in
// its screen-space normal. Normalising the zero vector that is left gives a broken pixel (NaN), and bloom smears one
// broken pixel into a black block across the screen. Such a face is turned to the camera instead.
const FLAT_NORMAL = "vec3 normal = normalize( cross( fdx, fdy ) );";
THREE.ShaderChunk.normal_fragment_begin = THREE.ShaderChunk.normal_fragment_begin.replace(
  FLAT_NORMAL,
  "vec3 flatN = cross( fdx, fdy );\n\tfloat flatL = dot( flatN, flatN );\n\tvec3 normal = flatL > 0.0 && flatL < 1.0e30 ? flatN * inversesqrt( flatL ) : vec3( 0.0, 0.0, 1.0 );",
);

export const GUILD_COLORS: readonly string[] = ["#ffcf5a", "#b07cff", "#4fd6ff", "#6fe07a"];
export const GUILD_NAMES: readonly string[] = ["Dawn", "Dusk", "Tide", "Grove"];
/** A golden wisp is pure white (Ladi's pick of four looks, 22 Dec): no guild's colour, and not the Dawn guild's yellow. */
const WISP_GOLD = "#ffffff";

const PITCH = THREE.MathUtils.degToRad(56);
/** Seconds a pull stopped at the bank shows: the broken beam and the wisp's bump. */
const STOP_FX = 0.7;
const FOV = 38;

export interface DrawState {
  shrine: Shrine;
  prev: GameSnapshot | null;
  snap: GameSnapshot;
  t: number;
  me: number;
  flames: Map<number, Flame>;
  /** Story runs: which character model each player wears (rook, lumi, wick, moth, kes). */
  cast?: Map<number, string>;
  /** Multiplayer and practice: the skin each player wears (engine/skins.ts), for those not in the guild robe. */
  skins?: Map<number, string>;
  hoverWisp: number | null;
  now: number;
  /** Story figures who aren't playing, standing on the island (tile coords) and turning to watch you. */
  watchers?: { cast: string; x: number; y: number }[];
  /** Run 9: the player whose name is breaking up in static just now (the shadow has cut her off). */
  staticOn?: number;
  /** Story run 1 only: a flight of steps leaving the island at this spot (tile coords), heading north. For looks: nobody walks them. */
  steps?: { x: number; y: number };
  /** The free walk on the pond: Lumi's lantern, left by the water (tile coords). Something to find and tap. */
  /** Lumi's lantern on the ground: by the water on the free walk, glowing a little; `dark` unlit (in the yard after the kill). */
  lantern?: { x: number; y: number; dark?: boolean };
  /** The walks: time of day on the island (see LIGHTS). */
  light?: string;
  /** Runs 6 and 7, the dying brazier (see StoryView.dying). */
  /** Run 8, the Sieve (see StoryView.sieve). */
  sieve?: { warn?: number[]; drain?: number; look?: { x: number; y: number }; pull?: NonNullable<NonNullable<import("../engine/protocol.js").StoryView["sieve"]>["pull"]> };
  dying?: NonNullable<import("../engine/protocol.js").StoryView["dying"]>;
  /** Run 9, the rescue (see StoryView.rescue). */
  rescue?: NonNullable<import("../engine/protocol.js").StoryView["rescue"]>;
  /** The optional runs (see StoryView.opt). */
  opt?: NonNullable<import("../engine/protocol.js").StoryView["opt"]>;
  /** Run 10, the ship home (see StoryView.ship). */
  ship?: NonNullable<import("../engine/protocol.js").StoryView["ship"]>;
  /** Part 2, runs 3 and 4, the offspring fight (see StoryView.fight). */
  fight?: NonNullable<import("../engine/protocol.js").StoryView["fight"]>;
  /** The walk on the island (1 to 5): the Willing Girl has ribbons from walk 3, fresh flowers in walk 5. */
  walk?: number;
  /** A walk's people who face somewhere while they stand (Maudie toward the dock in walk 7). */
  looks?: { id: number; x: number; y: number }[];
  /** Part 2, the camp walk (see StoryView.camp), and where the camera looks (board tiles), so the nightshades move only off camera. */
  camp?: NonNullable<import("../engine/protocol.js").StoryView["camp"]>;
  /** Part 2's run 1: the dark run (the lit circle, his warmth, the nightshades, the end). */
  run1?: NonNullable<import("../engine/protocol.js").StoryView["run1"]>;
  /** Part 2's border run: the posts' lamps and Fen's spark (border-dress.ts); beside `run1` and `dusk`. */
  border?: NonNullable<import("../engine/protocol.js").StoryView["border"]>;
  /** The dark with pools of light (the border run, the wreck city), drawn over run 1's nightshades. */
  dusk?: NonNullable<import("../engine/protocol.js").StoryView["dusk"]>;
  /** The open walk's easter egg (roadwalk-egg.ts): the hedges, the frozen lanes, the charged lights, the old brazier. */
  roadEgg?: NonNullable<NonNullable<import("../engine/protocol.js").StoryView["roadwalk"]>["egg"]>;
  /** Part 3's ranking house by day (server/house.ts): its shutters, doors and things. */
  house?: NonNullable<import("../engine/protocol.js").StoryView["house"]>;
  /** The open walk's trail (roadwalk-trail.ts): the finds lit now. */
  roadTrail?: NonNullable<NonNullable<import("../engine/protocol.js").StoryView["roadwalk"]>["trail"]>;
  /** The open walk: his shard is shown (its glow in his hand, as on the wayside road, lit ground or not). */
  roadShard?: boolean;
  /** The open walk's sight in the dark (ROADWALK.see): its box drawn round him, the staff's real reach, and the lights asleep in it. */
  roadSee?: NonNullable<NonNullable<import("../engine/protocol.js").StoryView["roadwalk"]>["see"]>;
  /** The shared light cue (engine/protocol.ts LightCue): lights asleep near him, rings on the spots that need light. */
  cue?: import("../engine/protocol.js").LightCue;
  /** Part 3's beacon (server/beacon.ts): the ring's path, the post and the road's lamp posts. */
  beacon?: NonNullable<import("../engine/protocol.js").StoryView["beacon"]>;
  /** Part 3's street at night (server/street-night.ts): the ward's cone, her spot, the doorway's notice line. */
  streetNight?: NonNullable<import("../engine/protocol.js").StoryView["streetNight"]>;
  /** Part 3's pickers' quarter (server/pickers.ts): the finds, the dropped piles, the ring while the three are frozen. */
  pickers?: NonNullable<import("../engine/protocol.js").StoryView["pickers"]>;
  /** Part 3's hunters' yard (server/hunters.ts): the marks, their leader's facing and gaze, the second fire. */
  hunters?: NonNullable<import("../engine/protocol.js").StoryView["hunters"]>;
  /** Part 3's Bazaar (server/bazaar.ts): the stalls, the lamps, the stall game's mats, the voices not yet heard. */
  bazaar?: NonNullable<import("../engine/protocol.js").StoryView["bazaar"]>;
  /** Part 3's town (server/town.ts): the thresholds, the cart's stops, the gate, the lift's column. */
  town?: NonNullable<import("../engine/protocol.js").StoryView["town"]>;
  /** Part 3's edge watch (server/edge.ts): the lamps' levels and marks, and their warnings. */
  edge?: NonNullable<import("../engine/protocol.js").StoryView["edge"]>;
  /** Part 3's growing halls (server/halls.ts): the panels, the lit floor, the beds, the tender's window. */
  halls?: NonNullable<import("../engine/protocol.js").StoryView["halls"]>;
  /** Part 3's fallen (server/fallen.ts): the dark and its pools, the grates, hatches, ladders, the fire, the rail. */
  fallen?: NonNullable<import("../engine/protocol.js").StoryView["fallen"]>;
  /** Part 2's wayside fires (runs 5 and 6): the dusk, the shard, the glass; drawn over run 1's dark and nightshades. */
  wayside?: NonNullable<import("../engine/protocol.js").StoryView["wayside"]>;
  /** Part 2's wreck city (runs 7 to 9): the run's view, for city-dress.ts and his shard. */
  city?: import("../engine/city.js").CityView;
  /** Part 2's run 2: the brazier filling, the fizz, and how it ends. */
  run2?: NonNullable<import("../engine/protocol.js").StoryView["run2"]>;
  trial?: NonNullable<import("../engine/protocol.js").StoryView["trial"]>;
  daywalk?: NonNullable<import("../engine/protocol.js").StoryView["daywalk"]>;
  /** Part 2's hub (server/hub.ts). */
  hub?: NonNullable<import("../engine/protocol.js").StoryView["hub"]>;
  /** The Fixer has not said who he is: his tag reads "???". */
  fixerUnsaid?: boolean;
  /** Part 2 before camp 2: her tag is "???" and the boy's "The boy", whatever the room. */
  unsaid?: boolean;
  arrival?: NonNullable<import("../engine/protocol.js").StoryView["arrival"]>;
  camAt?: { x: number; y: number };
  /** The Fixer's street: the tile in front of his door (board tiles), the way back in. */
  streetDoor?: { x: number; y: number };
  /** The street's third night: the ball and its game (CityFx.stepBall). */
  street?: import("../engine/protocol.js").StoryView["street"];
  /** A tick's length now (ms). */
  tickMs?: number;
  /** Dark Harvest: what my next click on the ground will aim, if anything. */
  hvAim?: "gaze" | "jump" | "dash" | null;
}

// ------------------------------------------------------------------ camera

/**
 * A tilted perspective camera that keeps the old 2D camera's interface: `scale` is roughly
 * pixels per tile at the look-at point, `cx, cy` is the tile it looks at.
 */
/** The brazier's fire, its parts. */
type FireParts = { fire: THREE.Object3D; embers: THREE.Object3D; glow: THREE.Sprite; pillar: THREE.Mesh } | null;

export class Camera {
  scale = 30;
  /** Radians round the shrine; 0 looks north, as in play. */
  yaw = 0;
  cx = 13;
  cy = 13;
  follow = true;
  /** The ending: 0 on the board, 1 lifted off it and tilted up at the sky. */
  lift = 0;
  w = 1;
  h = 1;
  readonly three = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1300);
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  board: Board | null = null;

  get compact() {
    return Math.min(this.w, this.h) < 640;
  }

  private get dist() {
    return this.h / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * Math.max(1, this.scale));
  }

  fitBoard(board: Board) {
    this.board = board;
    // Fit the whole plaza with a little sky around it.
    this.scale = this.fitScale(board);
  }

  /** Closer than the whole-board view, so the camera should track the player. */
  get zoomedIn() {
    return !!this.board && this.scale > this.fitScale(this.board) * 1.05;
  }

  fitScale(board: Board) {
    const f = board.frame;
    return Math.min(this.w / ((f?.w ?? board.width) + 6), this.h / (((f?.h ?? board.height) + 4) * 0.95));
  }

  /** Zoomed out past the plaza, the camera tips down toward the horizon to show the island. */
  private get pitch() {
    const b = this.board;
    if (!b) return PITCH;
    const fit = this.fitScale(b);
    const lo = this.minScale(b);
    if (this.scale >= fit || fit <= lo) return PITCH;
    const t = (fit - this.scale) / (fit - lo);
    return PITCH - THREE.MathUtils.degToRad(28) * t * t * (3 - 2 * t);
  }

  private minScale(board: Board) {
    const f = board.frame;
    return Math.min(this.w / ((f?.w ?? board.width) + 44), this.h / ((f?.h ?? board.height) + 44));
  }

  /** Where the camera would look, and how close, to have this box of tiles whole on the screen inside a margin (in pixels). */
  viewOf(box: { x0: number; y0: number; x1: number; y1: number }, margin: { top: number; bottom: number; side: number }) {
    return frameBox(box, { w: this.w, h: this.h, fov: THREE.MathUtils.degToRad(FOV), pitch: PITCH }, margin);
  }

  phoneZoom() {
    this.scale = Math.min(this.w, this.h) / (this.board?.phoneSpan ?? 12);
  }

  /** A board too big to play from the whole-board view (Lighthouse Point): it opens close in on the player, about 24 tiles high. */
  bigBoardZoom(board: Board) {
    this.board = board;
    this.scale = Math.min(this.w, this.h) / 24;
  }

  update() {
    const b = this.board;
    const ox = b ? b.width / 2 : 13;
    const oy = b ? b.height / 2 : 13;
    const target = new THREE.Vector3(this.cx - ox, 0, this.cy - oy);
    const d = this.dist;
    const cam = this.three;
    cam.aspect = this.w / this.h;
    const pitch = this.pitch;
    // yaw turns the camera round the shrine (the splash and lobby backdrop); play keeps it at 0.
    cam.position.set(target.x + Math.sin(this.yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d + this.lift * d * 0.6, target.z + Math.cos(this.yaw) * Math.cos(pitch) * d);
    cam.lookAt(target.x, target.y + this.lift * d * 1.2, target.z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** Screen pixel to (fractional) tile coordinates on the ground. */
  toTile(sx: number, sy: number) {
    const ndc = new THREE.Vector2((sx / this.w) * 2 - 1, -(sy / this.h) * 2 + 1);
    this.ray.setFromCamera(ndc, this.three);
    const hit = new THREE.Vector3();
    const b = this.board;
    if (!this.ray.ray.intersectPlane(this.ground, hit)) return { x: -99, y: -99 };
    return { x: hit.x + (b ? b.width / 2 : 13), y: hit.z + (b ? b.height / 2 : 13) };
  }

  private clip = new THREE.Vector4();

  /**
   * Where a spot is on the screen. A spot behind the camera has no place on it: the usual divide would mirror it back
   * into view (on a big map, with the camera close in, that is anything far enough south). See clipToScreen.
   */
  toScreen(tx: number, ty: number, h = 0) {
    const b = this.board, cam = this.three;
    const v = this.clip.set(tx - (b ? b.width / 2 : 13), h, ty - (b ? b.height / 2 : 13), 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
    return clipToScreen(v.x, v.y, v.w, this.w, this.h);
  }

  /** Is this spot in front of the camera, where it can be seen at all? */
  inFront(tx: number, ty: number, h = 0) {
    const b = this.board, cam = this.three;
    return this.clip.set(tx - (b ? b.width / 2 : 13), h, ty - (b ? b.height / 2 : 13), 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix).w > 1e-4;
  }

  clamp(board: Board) {
    this.board = board;
    const lo = this.minScale(board);
    const hi = Math.min(this.w, this.h) / 5;
    this.scale = Math.max(lo, Math.min(hi, this.scale));
    this.cx = Math.max(0, Math.min(board.width, this.cx));
    this.cy = Math.max(0, Math.min(board.height, this.cy));
  }
}

// ------------------------------------------------------------------ assets

type ModelName = "dawn" | "dusk" | "brazier" | "monolith" | "boulder" | "lantern-bug";
/** Story characters with a model of their own so far. Others wear their guild's robe. */
const CAST_MODELS = ["rook", "lumi", "hesta", "wick", "moth", "nell", "sefa", "kes", "maudie", "mabry", "orrin", "solenne", "fen", "outrider", "crew-cook", "crew-lantern", "crew-gate", "crew-lamp"] as const;
/** Each character's height against Rook's (models come in at one height). Lumi is nine. */
// The crew's and the boy's heights are the story thread's bio (Rook 1.00), which Ladi said to go with (the cast thread, 29 Nov).
export const CAST_SCALE: Record<string, number> = { "rook-sit": 1, "outrider-sit": 1.0, "crew-cook-sit": 0.88, "crew-lantern-sit": 0.97, "crew-gate-sit": 1.08, "crew-lamp-sit": 0.92, "fen-sit": 0.84, lumi: 0.7, nell: 0.76, sefa: 0.6, hesta: 0.95, hesta16: 0.9, hesta16s: 0.9, wick: 1.05, moth: 0.95, kes: 0.95, orrin: 1.05, maudie: 0.92, mabry: 0.78, jarek: 1.05, manu: 1.08, garrick: 1.0, hania: 0.92, marit: 0.92, sina: 0.95, ferryman: 1.05, tilda: 0.88, solenne: 1.04, "solenne-run6": 1.04, fen: 0.84, "fen-run5": 0.84, "fen-run6": 0.84, "fen-snag": 0.84, "fen-hood-down": 0.84, outrider: 1.0, "crew-cook": 0.88, "crew-lantern": 0.97, "crew-gate": 1.08, "crew-lamp": 0.92, "skin-lamp-hand": 0.92, "skin-gate-man": 1.12, "skin-lantern-man": 0.97, "skin-cook": 0.88, porter: 1.06, porterson: 0.97, niece: 0.9, zohra: 0.94 };
/** How much a character's own colours light it, so dark skin and cloth read under any island's light. */
const CAST_FLAT = 0.25;
const models: Partial<Record<string, THREE.Object3D>> = {};
/** The cast's animation clips (idle, walk, run, pull, push), by model. */
const clips: Partial<Record<string, THREE.AnimationClip[]>> = {};
const modelWaiters: (() => void)[] = [];
/** The lamplighters' animation clips (idle, walk, run, pull, push, hurt, celebrate), when the rigged models are in. */
const modelClips: Partial<Record<ModelName, THREE.AnimationClip[]>> = {};
/** The lantern bug's wing-beat and sparkle loop. */
let bugClip: THREE.AnimationClip | null = null;
/** Its "burst" clip, played once as it breaks or scores. */
let bugBurstClip: THREE.AnimationClip | null = null;
function setBugClips(clips: THREE.AnimationClip[]) {
  bugClip = clips.find((c) => c.name === "flutter") ?? clips[0] ?? null;
  bugBurstClip = clips.find((c) => c.name === "burst") ?? null;
}
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader();

/**
 * For locked-down pages: no WebAssembly decoder (those copies are stored uncompressed) and
 * textures read through <img> rather than fetch.
 */
const plainLoader = new GLTFLoader().register((parser) => {
  (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(parser.options.manager);
  return { name: "plain_textures" };
});

/** Story buildings, loaded as delivered: already placed (one unit a tile, feet at y=0, door to +X), never normalized. */
const PLACE_MODELS = ["rook-house", "rook-house-big", "fence", "washpost", "bench", "barrel", "woodpile", "flowerbed", "hesta-house", "hesta-chair", "skiff", "landing", "shrine", "kindling-brazier", "falls", "shrine-wall", "shade-tree", "lamp-pedestal", "spout-basin", "willing-girl", "willing-girl-ribbons", "statue-flowers", "lookout-post", "landing-rail", "maudie-house", "moth-house", "mabry-house", "orrin-house", "wick-house", "nell-house", "sefa-house", "path-lamp", "jarek-ladder", "beehive", "garden-plot", "mat-rack", "baskets", "wheelbarrow", "pane-crate", "cargo-crates", "offering-stone", "offering-boat", "offering-mooring", "kes-house", "wind-vane", "bent-tree", "referee-stand", "sieve-well-pit", "sieve-cutters-hut-a", "sieve-cutters-hut-b", "sieve-block-stacks", "sieve-stone-cart", "sieve-hoist", "sieve-tally-table", "ship-hull", "ship-sail", "ship-lamp", "ship-rope-coil", "ship-tiller", "isle-kite-fell", "isle-orchard", "isle-mill", "isle-steps", "low-house-a", "low-house-b", "low-house-c", "rescue-boat", "kes-drop", "cold-brazier"];

export function loadModels() {
  for (const n of PLACE_MODELS) {
    const done = (g: GLTF) => {
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.metalness = 0;
        mat.roughness = 0.9;
        if (mat.map) {
          mat.emissiveMap = mat.map;
          mat.emissive = new THREE.Color("#ffffff");
          mat.emissiveIntensity = 0.15;
        }
      });
      models[n] = g.scene;
      modelWaiters.forEach((f) => f());
    };
    // Missing in both copies: the block-out stays.
    loadGlb(`models/${n}.glb`, done);
  }
  for (const n of ["dawn", "dusk", "brazier", "monolith", "boulder", "lantern-bug", ...CAST_MODELS] as string[]) loadFigure(n);
}

/** A model that is brought to one unit tall, with its clips (the cast, and the props that stand in for anything). */
function loadFigure(n: string) {
  loader.load(
    `models/${n}.glb`,
    (g: GLTF) => {
      clips[n] = g.animations;
      if (n === "lantern-bug") setBugClips(g.animations);
      if (n === "dawn" || n === "dusk") modelClips[n] = g.animations;
      models[n] = n === "lantern-bug" ? normalizeBug(g.scene) : normalize(g.scene, n === "monolith", LEANS[n]);
      modelWaiters.forEach((f) => f());
    },
    undefined,
    () => {
      // Hosts that won't serve .glb (the shareable demo page) get it as base64 text instead.
      const second = `models/${n}.glb.txt`;
      tryStandIn(`models/${n}.glb`, second);
      fetch(second)
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .then((b64) => {
          const bin = Uint8Array.from(atob(b64.trim()), (c) => c.charCodeAt(0));
          plainLoader.parse(bin.buffer, "", (g: GLTF) => {
            clips[n] = g.animations;
            if (n === "lantern-bug") setBugClips(g.animations);
            if (n === "dawn" || n === "dusk") modelClips[n] = g.animations;
            models[n] = n === "lantern-bug" ? normalizeBug(g.scene) : normalize(g.scene, n === "monolith", LEANS[n]);
            modelWaiters.forEach((f) => f());
          });
          standInDone(second, true);
        })
        .catch(() => {
          /* missing model: the procedural stand-in stays */
          standInDone(second, false);
        });
    },
  );
}

/** The rest of the village, seen only on Hesta's terrace in runs 6 and 7: asked for when it first shows. */
const CROWD_MODELS = ["jarek", "hania", "manu", "garrick", "marit", "sina"] as const;
let crowdAsked = false;
function loadCrowd() {
  if (crowdAsked) return;
  crowdAsked = true;
  for (const n of CROWD_MODELS) loadFigure(n);
}

/** The ferryman, seen only on the ship home (run 10): asked for when it first opens. */
let ferryAsked = false;
function loadFerryman() {
  if (ferryAsked) return;
  ferryAsked = true;
  loadFigure("ferryman");
}

/** Tilda, the Sieve's keeper, seen only in run 8: asked for when the Sieve is first dressed. */
let tildaAsked = false;
function loadTilda() {
  if (tildaAsked) return;
  tildaAsked = true;
  loadFigure("tilda");
}

/**
 * Hesta at 16 in her trainee kit (the cast thread's flashback figures, 30 Nov), in the flashback's trial with her practice
 * staff in her right hand (hesta16s, the same figure with the staff on a prop bone; Ladi, 1 Dec: "We can do the practice
 * staff"): asked for when the hall is dressed. hesta16, empty-handed, is kept for her home island and the muster.
 */
let hesta16Asked = false;
function loadHesta16() {
  if (hesta16Asked) return;
  hesta16Asked = true;
  loadFigure("hesta16s");
}

/** Run 2's end, her entrance: a small pale light of her own on her figure. `k` its strength at her full light (0 is off), its reach (tiles) and falloff, and where it hangs from her feet (toward the eye and above her, so her face and front catch it). The build's numbers. */
export const HER_LAMP = { k: 14, color: "#e4ecff", reach: 4.5, decay: 1.6, at: [0, 2.3, 1.1] as const };

/**
 * Run 6, v5: Solenne and the boy standing only, with her face, lead, hide and hold and his hood and hide (the cast
 * thread's solenne-run6 and fen-run6, 1 Dec): asked for when run 6 opens; until they are in, the usual figures stand.
 */
let run6CastAsked = false;
export function run6Cast(base: string) {
  if (!run6CastAsked) (run6CastAsked = true), loadFigure("solenne-run6"), loadFigure("fen-run6");
  return models[`${base}-run6`] ? `${base}-run6` : base;
}

/** Run 5: the boy at his pot, hood up, a wooden spoon in his hand, with his stir (the cast thread's fen-stir-rigged and stewpot-stand, 2 Dec): asked for when run 5 opens; until they are in, his usual figure stands and there is no pot. */
let run5CastAsked = false;
export function run5Cast(base: string) {
  if (!run5CastAsked) (run5CastAsked = true), loadFigure("fen-run5"), loadFigure("stewpot-stand");
  return models[`${base}-run5`] ? `${base}-run5` : base;
}
/** The boy with his hood torn off, and the hooded figure that has the snag (the cast thread's fen-hood-down-rigged and fen-snag-rigged, 3 Dec): asked for when run 2's ending or the fight opens; until they are in, his usual figure stands. */
/** Rook with the catch (the cast thread's rook-catch-rigged, 7 Dec: rook's own clips and "catch"): asked for when the camp walk opens, and worn from the lantern man's throw on. */
let catchCastAsked = false;
export function catchCast() {
  if (!catchCastAsked) (catchCastAsked = true), loadFigure("rook-catch");
  return models["rook-catch"] ? "rook-catch" : "rook";
}
let hoodCastAsked = false;
export function hoodCast(name: "fen-snag" | "fen-hood-down") {
  if (!hoodCastAsked) (hoodCastAsked = true), loadFigure("fen-snag"), loadFigure("fen-hood-down");
  // The snag only when the hood-down figure is in too, so he never snags and stays hooded.
  return models["fen-hood-down"] && models[name] ? name : "fen";
}
/** The Fixer and Fen's mother (the cast thread's fixer2-rigged and fenmom-rigged, 1 Dec): asked for when the arrival at the city opens; until they are in, a crew figure stands. */
let arrivalCastAsked = false;
export function arrivalCast(name: "fixer" | "fenmom") {
  if (!arrivalCastAsked) (arrivalCastAsked = true), loadFigure("fixer"), loadFigure("fenmom");
  return models[name] ? name : name === "fixer" ? "crew-gate" : "crew-lamp";
}
/** Lumi's lantern in Outrider's hand in the teaser: its height (of his), and his toss of it (seconds in the air and in the hand, how high in world units, how far it tips). The toss is the build's. */
const TOSS_Q = new THREE.Quaternion(), TOSS_X = new THREE.Vector3(1, 0, 0);
export const TOSS = {
  size: 0.18, lit: 0.8, air: 0.8, rest: 0.5, height: 0.8, tip: 0.5,
  /** His right arm (radians about each bone's own x): how far the upper arm and forearm are held forward, the dip before a toss and at the catch, the flick up as it leaves (over the first `flick` of its time in the air), how far the hand follows it, the wind-up's length (s), and the share of the air time the catch gives over. */
  arm: { upper: -0.35, fore: -1.1, sit: { upper: -0.1, fore: -0.35 }, dip: 0.3, up: -0.9, follow: -0.25, wind: 0.18, flick: 0.3, give: 0.2 },
};
/** Zohra's shut lantern on Rook's left hip (the cast thread's numbers, production/props/README.md, 6 Dec): where its ring hangs, and its height, in his body's units. */
export const HIP_LANTERN = { at: [0.11, 0.47, 0.02] as const, size: 0.12 };
/** Lumi's lantern on the same hip: this many times the shut lantern's size (the build's, so it can be seen at the camp's zoom). */
export const HIP_LUMI = 1.6;
/** Lumi's lantern hangs on Rook's hip (CAMP.toss): on the first night once it is thrown back, through the day, the lamp run, the second night and the road, and in run 2 until Outrider takes it. */
export function lumiOnHip(st: { camp?: { teaser?: unknown; lantern?: { hip?: true }; day?: unknown; night2?: unknown }; border?: unknown; run2?: { scene?: { end?: { lantern?: unknown } } } }): boolean {
  if (!CAMP.toss.on) return false;
  if (st.camp) return !st.camp.teaser && (st.camp.lantern ? !!st.camp.lantern.hip : !!st.camp.day || !!st.camp.night2);
  if (st.border) return true;
  return !!st.run2 && !st.run2.scene?.end?.lantern;
}
/** The city's own people (the cast thread's porter-rigged, porterson-rigged and zohra-rigged, 1 Dec; Ladi, 5 Dec: "Zohra and the Porter's son are missing 3d models"): asked for when the street or a city run opens; until they are in, a crew figure stands. */
let cityCastAsked = false;
export function cityCast(name: "porter" | "porterson" | "zohra" | "niece" | "cityyoung" | "hob") {
  if (!cityCastAsked) (cityCastAsked = true), loadFigure("porter"), loadFigure("porterson"), loadFigure("zohra"), loadFigure("niece"), loadFigure("cityyoung"), loadFigure("hob"), loadFigure("lantern-shut");
  return models[name] ? name : name === "porter" ? "crew-gate" : name === "zohra" ? "crew-cook" : "crew-lamp";
}
/**
 * The camp's sitting figures (the cast thread's sit rigs, 6 Dec, drafts: each rig's own clips plus a looping "sit", the cloth over the thighs
 * following the legs; Fen's has "sitground" too). Used only while seated, as the cast thread asks: walking looks worse on them. Asked for
 * when someone first sits; until one is in, the standing figure stays.
 */
const SIT_CASTS = ["rook", "outrider", "crew-cook", "crew-lantern", "crew-gate", "crew-lamp", "fen"];
let sitCastAsked = false;
export function sitCast(name: string) {
  if (!SIT_CASTS.includes(name)) return name;
  if (!sitCastAsked) (sitCastAsked = true), SIT_CASTS.forEach((n) => loadFigure(`${n}-sit`));
  return models[`${name}-sit`] ? `${name}-sit` : name;
}
const SEAT_NORTH = -0.5;
/** The camp's gateway: how far west of the tile's middle the open leaf's gap is, the gate's row from the board's middle (the pieces stand half a tile north of it), and the tiles either side over which a walker eases across. */
const CAMP_GATE = { dx: -0.75, row: 4.5, over: 2.5 };
/** Where the underside of a seated figure's thighs is, of its height (the cast thread's numbers): a seat higher than that lifts the figure onto it. */
const SIT_CONTACT: Record<string, number> = { "fen-sit": 0.21 };
/** Where the pot goes in the boy's own space (the cast thread's README), and the low stone it stands on. */
const STEW = {
  at: [-0.025, -0.25, 0.19] as const, clips: ["cold", "steaming", "bubbling"] as const, fade: 0.6,   /** Told apart on the map (the gameplay thread, 2 Dec): the pot this much bigger than the cast made it; a plume of steam over it, drawn over the board, growing with every bank ([at the first bank, at full]: puffs, tiles tall, rises a second, opacity, puff size); a warm glint on its rim while it bubbles, pulsing with his stir. */
  scale: 1.6,
  push: 0.3,
  plume: { puffs: [3, 10] as const, tall: [0.8, 1.6] as const, speed: [0.25, 0.65] as const, alpha: [0.35, 0.65] as const, size: [0.13, 0.21] as const, lean: 0.35, color: "#f3efe6" },
  glint: { color: "#ffb45a", alpha: 0.85, beat: 1.6 },
};

/** Run 9's villagers are asked for when that run first opens, not with the page: six models nobody else needs. */
let villagersAsked = false;
function loadVillagers() {
  if (villagersAsked) return;
  villagersAsked = true;
  for (const n of VILLAGER_BASES) loadFigure(n);
}

/**
 * One villager, as a figure of its own: its base's model at its height, lit by its own colours
 * as the cast is, in its skin and outfit colours, with its clips. Null until its model is in.
 */
function villagerRig(v: Villager): VillagerRig | null {
  const model = models[v.base], anims = clips[v.base];
  if (!model || !anims?.length) return null;
  const root = cloneSkinned(model);
  root.scale.multiplyScalar(v.height);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
    const c = (m.material as THREE.MeshStandardMaterial).clone();
    if (c.map) {
      c.emissiveMap = c.map;
      c.emissive = new THREE.Color("#ffffff");
      c.emissiveIntensity = VILLAGERS.flat;
    }
    m.material = c;
  });
  // Last, as the cast thread says: a later clone would drop the colours.
  tintVillager(root, v.skin, v.outfit);
  const mixer = new THREE.AnimationMixer(root), actions = new Map(anims.map((c) => [c.name, mixer.clipAction(c)] as const));
  const mats: THREE.MeshStandardMaterial[] = [];
  root.traverse((o) => (o as THREE.Mesh).isMesh && mats.push((o as THREE.Mesh).material as THREE.MeshStandardMaterial));
  let cur = "", last = 0, shade = 1;
  return {
    root,
    shade(k: number) {
      if (Math.abs(k - shade) < 0.004) return;
      shade = k;
      for (const m of mats) m.color.setScalar(k), (m.emissiveIntensity = VILLAGERS.flat * k);
    },
    play(clip: string) {
      const next = actions.get(clip) ?? actions.get("idle");
      if (!next || cur === clip) return;
      const prev = actions.get(cur);
      next.reset().play();
      // Each starts somewhere of its own in the clip, so that no two move together.
      next.time = v.phase * next.getClip().duration;
      if (prev && prev !== next) next.crossFadeFrom(prev, 0.35, false);
      cur = clip;
    },
    update(time: number, still: boolean) {
      const dt = last ? Math.min(0.1, time - last) : 0;
      last = time;
      if (!still) mixer.update(dt);
    },
  };
}

/** The power-up token models (one per kind), once loaded. */
const tokenModels: Partial<Record<PowerKind, THREE.Object3D>> = {};

/** Is this token's model in? Until then the overlay draws a diamond. */
export function tokenModelReady(k: PowerKind) {
  return !!tokenModels[k];
}

/** A .glb, or on hosts that won't serve one, its base64 copy with meshopt undone (models/…glb.txt). */
function loadGlb(path: string, done: (g: GLTF) => void) {
  loader.load(path, done, undefined, () => {
    const second = `${path}.txt`;
    tryStandIn(path, second);
    fetch(second)
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((b64) => {
        const bin = Uint8Array.from(atob(b64.trim()), (c) => c.charCodeAt(0));
        plainLoader.parse(bin.buffer, "", done);
        standInDone(second, true);
      })
      .catch(() => {
        /* missing model: whatever stands in for it stays */
        standInDone(second, false);
      });
  });
}

/** Ember Road's modelled kit (models/ember-road): 1 unit a tile, base on y 0, front +Z. Loaded the first time the shrine is drawn. */
const KIT = ["gatehouse", "crater-rim", "wheel-hub", "wheel-spoke", "vent-chimney", "crucible", "slag-heap-small", "rubble", "rim-bell"] as const;
type KitName = (typeof KIT)[number];
const kit: Partial<Record<KitName, THREE.Object3D>> = {};
const kitWaiters: Partial<Record<KitName, ((o: THREE.Object3D) => void)[]>> = {};
let kitAsked = false;
/** Hand `use` a copy of a kit piece now, or as soon as it has loaded. Until then whatever stands in for it stays. */
function withKit(name: KitName, use: (o: THREE.Object3D) => void) {
  if (!kitAsked) {
    kitAsked = true;
    for (const n of KIT)
      loadGlb(`models/ember-road/${n}.glb`, (g) => {
        g.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          m.castShadow = m.receiveShadow = true;
          // The pieces are dark basalt and soot; under this shrine's dusk they need lifting to read.
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.color) mat.color.multiplyScalar(2.4);
          if (mat.emissiveMap) mat.emissiveIntensity = 1.6;
        });
        kit[n] = g.scene;
        (kitWaiters[n] ?? []).forEach((f) => f(g.scene.clone()));
        delete kitWaiters[n];
      });
  }
  const have = kit[name];
  if (have) use(have.clone());
  else (kitWaiters[name] ??= []).push(use);
}

/** Any other shrine's modelled kit (models/<shrine>/<name>.glb), loaded the first time a piece is asked for. */
const kitModels = new Map<string, THREE.Object3D | ((o: THREE.Object3D) => void)[]>();
function withModel(path: string, use: (o: THREE.Object3D) => void) {
  const have = kitModels.get(path);
  if (have && !Array.isArray(have)) return use(have.clone());
  if (Array.isArray(have)) return void have.push(use);
  kitModels.set(path, [use]);
  loadGlb(`models/${path}.glb`, (g) => {
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = m.receiveShadow = true;
    });
    if (isPlantModel(path)) asPlant(g.scene);
    const waiting = kitModels.get(path) as ((o: THREE.Object3D) => void)[];
    kitModels.set(path, g.scene);
    waiting.forEach((f) => f(g.scene.clone()));
  });
}

/** A rigged kit model: every user gets its own bones (a plain clone would share them) and the model's clips. */
const rigModels = new Map<string, { scene: THREE.Object3D; clips: THREE.AnimationClip[] } | ((o: THREE.Object3D, clips: THREE.AnimationClip[]) => void)[]>();
function withRig(path: string, use: (o: THREE.Object3D, clips: THREE.AnimationClip[]) => void) {
  const have = rigModels.get(path);
  if (have && !Array.isArray(have)) return use(skeletonClone(have.scene), have.clips);
  if (Array.isArray(have)) return void have.push(use);
  rigModels.set(path, [use]);
  loadGlb(`models/${path}.glb`, (g) => {
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      // A skinned mesh's bounds are its rest pose's, so it is never culled by them.
      if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; }
    });
    const waiting = rigModels.get(path) as ((o: THREE.Object3D, clips: THREE.AnimationClip[]) => void)[];
    const got = { scene: g.scene, clips: g.animations };
    rigModels.set(path, got);
    waiting.forEach((f) => f(skeletonClone(got.scene), got.clips));
  });
}

/** The run 4 offspring (rigged, clips idle, walk, crawl, feed, stagger, stunned, recoil, stunshut, leap, die), once loaded. */
let offspringModel: { scene: THREE.Object3D; clips: THREE.AnimationClip[]; width: number } | null = null;

/** Is the offspring model in? Until then the overlay draws the plain eye. */
export function offspringModelReady() {
  return !!offspringModel;
}

/** A mask's view of the cross: how many tiles the glare spills into its own quarter, how far past a band the light takes to die away, and how strong the spill is at the band's edge. */
const GLARE = { spill: 4.5, far: 11, wash: 0.92 };

/** How the offspring is drawn: its width in tiles (measured from the model: hands at y 0, facing +Z), and the eye's charge colour. */
export const OFFSPRING_LOOK = { wide: 2.6, charge: "#ff3b6b" };

/** How a jump (teleport stone or Solar Jump) looks: seconds for the backwards walk, the flare and the spent lantern, and how far the copy walks. */
/**
 * A jump: the stream arcs over in `draw` s, holds until `hold`, and is drawn in by `spool`; the lantern stays spent
 * for `spent` s. The arc rises `rise` tiles plus `risePer` for each tile jumped, up to `riseMax`, and is `width` wide.
 */
const PORT_LOOK = { lit: 5, draw: 0.4, hold: 0.55, spool: 1.25, flare: 0.33, spent: 1.2, rise: 1.6, risePer: 0.22, riseMax: 9, core: "#ffffff" };
const SPENT = new THREE.Color("#5a5d63");
const WISP_GEO = new THREE.SphereGeometry(0.24, 24, 16);
/** The walls and boulders of a shrine that are plants, so wisps show faintly through them (seeThrough.ts). */
const PLANT_PROPS = new Set<PropKind>(["glowtree", "flowerbed", "hydrangea", "hedge", "corn"]);
/** Dark Harvest: a mask sees its own guild's wisps as dim hollow rings, turned to face the view. */
const WISP_RING_GEO = new THREE.RingGeometry(0.24, 0.33, 28);
const WISP_RING_MAT = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });

/**
 * The Sogni offspring, a drop-in for the original (same joints, clips and nodes). Every offspring in Thornwood Maze
 * and on Harvest Cross wears it: the roamers, an Evil Eye item's offspring, and Dark Harvest's standard mask.
 */
let roamerModel: { scene: THREE.Object3D; clips: THREE.AnimationClip[]; width: number } | null = null;
let roamerAsked = false;
function loadRoamerModel() {
  if (roamerAsked) return;
  roamerAsked = true;
  loadOffspringInto("models/thornwood-maze/roamer.glb", (m) => (roamerModel = m));
}

export function loadOffspringModel() {
  loadOffspringInto("models/offspring.glb", (m) => (offspringModel = m));
}

function loadOffspringInto(url: string, done: (m: { scene: THREE.Object3D; clips: THREE.AnimationClip[]; width: number }) => void) {
  loadGlb(url, (g) => {
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      // The lights it has eaten and its wound belong to the story fight; here it starts empty.
      if (/^light_\d$|^wound$/.test(m.name)) m.visible = false;
    });
    const size = new THREE.Box3().setFromObject(g.scene, true).getSize(new THREE.Vector3());
    done({ scene: g.scene, clips: g.animations, width: Math.max(size.x, size.z) || 3.38 });
  });
}

/** Thornwood Maze's fist (models/thornwood-maze/fist.glb): pivot on the ground, palm at y 1.6, facing +Z. Loaded the first time the maze is drawn. */
let fistModel: { scene: THREE.Object3D; clips: THREE.AnimationClip[] } | null = null;
let fistAsked = false;
function loadFist() {
  if (fistAsked) return;
  fistAsked = true;
  loadGlb("models/thornwood-maze/fist.glb", (g) => {
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = true;
    });
    fistModel = { scene: g.scene, clips: g.animations };
  });
}

/**
 * Dark Harvest's other three masks. The fist is Thornwood's fist, with clips of its own for the wind-up, the grab and
 * the slump after a miss; the needle eye and the cage are this map's alone. All three are rigged Sogni models, a tile
 * to the unit, feet on the ground, facing +Z.
 */
const MASK_MODELS = { needle: "dark-harvest/needle-eye", cage: "dark-harvest/cage" } as const;
function loadMaskModels() {
  loadFist();
  for (const path of Object.values(MASK_MODELS)) withRig(path, () => {});
}
/** That mask's model, once it is in. (None for the standard mask, which wears the offspring.) */
function maskModel(kind: MaskKind): { scene: THREE.Object3D; clips: THREE.AnimationClip[] } | null {
  if (kind === "standard") return null;
  if (kind === "fist") return fistModel;
  const have = rigModels.get(MASK_MODELS[kind]);
  return have && !Array.isArray(have) ? have : null;
}
/** The cage model's charge clip was made for a six-tick charge; the held catch and the fall after it share it out. */
const CAGE_CLIP_TICKS = 6;

/**
 * How each mask is drawn: its size against its model's own, how high its player's name sits over it, and how wide the
 * ring in its guild's colour is under it.
 */
const MASK_LOOK: Record<MaskKind, { scale: number; tall: number; ring: number }> = {
  standard: { scale: 1, tall: 2.05, ring: 0.75 },
  fist: { scale: 1.2, tall: 3.7, ring: 0.9 },
  needle: { scale: 1, tall: 1.8, ring: 1.3 },
  cage: { scale: 1, tall: 5.6, ring: 1.8 },
};
/**
 * The fist's grab clip carries the hand this far forward and leaves it there, and its slump starts from there. In the
 * game it is the fist itself that moves, so the drawing takes that much back as the grab plays: the hand lunges and
 * ends over the tile the fist is on.
 */
const FIST_LUNGE = 1.55;
/** One of those masks on the board: its model and clips, the clip it is in, and what the drawing remembers of it. */
type MaskRig = {
  kind: MaskKind;
  root: THREE.Group;
  body: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  clip: string;
  face: number;
  lastTick: number;
  /** The move it last made that plays through once (a grab, its gaze going off, the cage coming down), and when it began. */
  shot: string;
  at: number;
  eye: THREE.MeshStandardMaterial | null;
  /** The cage's own materials: it is drawn faint to its guild while rivals can't see it, and fades in and out for them. */
  skins: THREE.Material[];
  faint: number;
  /** The fist's eye is painted on, so its charge is a light in front of the palm. */
  light: THREE.PointLight | null;
  /** The fist's gaze has gone off (its fire clip plays once); the cage has come down and holds its bars shut. */
  fired: boolean;
  /** How far through its charge the fist's countdown has got, in ticks, eased. */
  prog: number;
};

/** A tiling patch of clipped leaves for the maze's hedges. */
function hedgeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#2c5a2a";
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 520; i++) {
    const px = hash(i, 3) * 128, py = hash(i, 7) * 128, r = 3 + hash(i, 11) * 5, k = hash(i, 13);
    x.fillStyle = k < 0.3 ? "#1d4420" : k < 0.75 ? "#35702f" : "#4f8f3a";
    // Drawn again across each edge so the patch tiles.
    for (const ox of [-128, 0, 128])
      for (const oy of [-128, 0, 128]) {
        x.beginPath();
        x.ellipse(px + ox, py + oy, r, r * 0.55, hash(i, 17) * Math.PI, 0, Math.PI * 2);
        x.fill();
      }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function loadTokenModels() {
  // Tailwind is never a random token, so it isn't in POWER_KINDS, but it has a model all the same.
  for (const k of [...POWER_KINDS, "speed" as PowerKind])
    loadGlb(`models/powerups/${k}.glb`, (g) => {
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.castShadow = true;
      });
      tokenModels[k] = g.scene;
    });
}

/**
 * Image-to-3D reconstructions from a three-quarter view can come out leaning. Stand a tall
 * model up straight: tilt it so the line from the centre of its base to the centre of its top
 * is vertical.
 */
function straighten(o: THREE.Object3D) {
  o.updateMatrixWorld(true);
  const pts: THREE.Vector3[] = [];
  o.traverse((m) => {
    const mesh = m as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute("position");
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
  });
  if (pts.length < 10) return;
  pts.sort((a, b) => a.y - b.y);
  const k = Math.max(1, Math.floor(pts.length * 0.12));
  const mean = (arr: THREE.Vector3[]) => arr.reduce((acc, v) => acc.add(v), new THREE.Vector3()).divideScalar(arr.length);
  const axis = mean(pts.slice(-k)).sub(mean(pts.slice(0, k))).normalize();
  o.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(axis, new THREE.Vector3(0, 1, 0)));
  o.updateMatrixWorld(true);
}

/**
 * Models that were made leaning, and the way their own "up" points. The brazier's bowl and foot lean 17.6 degrees
 * together, so it stood on the edge of its foot and looked as if it floated (Ladi, 24 Dec).
 */
const LEANS: Record<string, THREE.Vector3> = { brazier: new THREE.Vector3(-0.004, 1, 0.3175).normalize() };

/** Centre a model on x/z, stand it on y=0 and scale it to 1 unit tall. */
function normalize(o: THREE.Object3D, upright = false, lean?: THREE.Vector3) {
  if (upright) straighten(o);
  if (lean) o.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(lean, new THREE.Vector3(0, 1, 0)));
  // (Turned, a model's own box no longer fits it: measured point by point, or it would hang above the ground.)
  const box = new THREE.Box3().setFromObject(o, !!lean);
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const wrap = new THREE.Group();
  o.position.set(-c.x, -box.min.y, -c.z);
  wrap.add(o);
  wrap.scale.setScalar(1 / size.y);
  o.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      const mesh = m as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      // Pixal3D exports metallic=1; these are painted stone and cloth.
      mat.metalness = 0;
      mat.roughness = 0.85;
      mat.side = THREE.FrontSide;
    }
  });
  wrap.userData.aspect = { w: size.x / size.y, d: size.z / size.y };
  return wrap;
}

/** Is the Fetcher lantern bug model in? Until then the overlay draws a placeholder bug. */
export function bugModelReady() {
  return !!models["lantern-bug"];
}

/**
 * The lantern bug: sized from its body alone (the wings move), centred on it, 1 unit tall.
 * Only the body gets the matte override; the wings are two-sided and see-through, and neither
 * they nor the sparkles cast shadows.
 */
function normalizeBug(o: THREE.Object3D) {
  o.updateMatrixWorld(true);
  const body = o.getObjectByName("body") ?? o;
  const box = new THREE.Box3().setFromObject(body);
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const wrap = new THREE.Group();
  o.position.set(-c.x, -c.y, -c.z);
  wrap.add(o);
  wrap.scale.setScalar(1 / size.y);
  body.traverse((m) => {
    const mesh = m as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.metalness = 0;
    mat.roughness = 0.8;
  });
  return wrap;
}

function tex(path: string, repeat: number, fallback?: string) {
  const t = texLoader.load(path, undefined, undefined, () => {
    if (fallback) texLoader.load(fallback, (img) => {
      t.image = img.image;
      t.needsUpdate = true;
    });
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ------------------------------------------------------------------ shaders

const SKY_VS = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FS = /* glsl */ `
varying vec3 vDir;
uniform float uTime;
uniform vec3 uZenith;
uniform vec3 uSky;
uniform vec3 uHaze;
uniform vec3 uBelow;
uniform float uStars;
uniform float uDisc;
uniform float uAurora;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uSky, uZenith, smoothstep(0.1, 0.75, h));
  col = mix(uHaze, col, smoothstep(-0.05, 0.22, h));
  // Below the horizon: open sky beneath the cloud sea, deepening straight down.
  vec3 below = mix(uBelow, uHaze, smoothstep(-0.9, -0.1, h));
  col = mix(below, col, smoothstep(-0.25, -0.02, h));
  // The sun (or, at night, a pale moon) and stars.
  vec3 sunDir = normalize(vec3(-0.5, 0.45, -0.75));
  float s = max(0.0, dot(d, sunDir));
  col += mix(vec3(1.0, 0.92, 0.75), vec3(0.75, 0.85, 1.0), uStars) * (pow(s, 400.0) * 3.0 + pow(s, 12.0) * mix(0.35, 0.12, uStars)) * uDisc;
  if (uStars > 0.0) {
    vec3 cell = floor(d * 160.0);
    float star = step(0.9965, hash(cell)) * smoothstep(-0.1, 0.3, h);
    col += vec3(star) * uStars * (0.6 + 0.4 * sin(uTime * 2.0 + hash(cell + 1.0) * 40.0));
  }
  if (uAurora > 0.0) {
    // Curtains of light hung across the sky: folded bands that sway, green low and violet high.
    float az = atan(d.z, d.x);
    float fold = sin(az * 3.0 + uTime * 0.05) * 0.10 + sin(az * 7.0 - uTime * 0.08) * 0.05;
    float band = smoothstep(0.10, 0.0, abs(h - 0.30 - fold)) + 0.6 * smoothstep(0.08, 0.0, abs(h - 0.48 - fold * 1.4));
    float rays = 0.55 + 0.45 * sin(az * 90.0 + sin(az * 13.0 + uTime * 0.2) * 4.0);
    vec3 glow = mix(vec3(0.20, 0.95, 0.60), vec3(0.50, 0.35, 0.95), smoothstep(0.25, 0.55, h));
    col += glow * band * rays * uAurora * 0.55;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const CLOUD_FS = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform vec3 uTint;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  vec2 p = vUv * 10.0 + vec2(uTime * 0.01, uTime * 0.005);
  float n = fbm(p + fbm(p * 0.6));
  float r = length(vUv - 0.5) * 2.0;
  // Bright billowing tops, cool blue-grey in the hollows.
  vec3 col = mix(uTint * vec3(0.62, 0.70, 0.86), uTint, smoothstep(0.35, 0.8, n));
  float alpha = smoothstep(0.42, 0.68, n) * smoothstep(1.0, 0.4, r);
  gl_FragColor = vec4(col, alpha);
}`;

/** The cloud seen far down a quarry pit's shaft: drifting, pale, darker at the shaft's wall. */
const PIT_CLOUD_FS = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
float whash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(whash(i), whash(i + vec2(1, 0)), u.x), mix(whash(i + vec2(0, 1)), whash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float n = wnoise(p * 2.2 + vec2(uTime * 0.03, uTime * 0.012)) * 0.6 + wnoise(p * 5.0 - vec2(uTime * 0.02, 0.0)) * 0.4;
  // Far down and in shadow: mostly dark, the cloud only glimpsed moving.
  vec3 col = mix(vec3(0.09, 0.10, 0.13), vec3(0.40, 0.45, 0.52), n * n);
  col *= 1.0 - 0.7 * smoothstep(0.35, 1.0, r);
  gl_FragColor = vec4(col, 1.0);
}`;

const UV_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** The Sieve's wells: pale cloud drifting far below, and the shaft's far wall in shade. */
const WELL_FS = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
float whash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(whash(i), whash(i + vec2(1, 0)), u.x), mix(whash(i + vec2(0, 1)), whash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  // The far wall shows as a crescent on the side away from the eye; the mouth below it is cloud.
  float inner = length(p - vec2(0.0, -0.3));
  float wall = smoothstep(0.78, 0.84, inner);
  float n = wnoise(p * 2.2 + vec2(uTime * 0.03, uTime * 0.012)) * 0.6 + wnoise(p * 5.0 - vec2(uTime * 0.02, 0.0)) * 0.4;
  vec3 cloud = mix(vec3(0.60, 0.68, 0.78), vec3(0.84, 0.88, 0.92), n);
  // Deeper toward the near side, where the eye looks straight down.
  cloud *= 0.86 + 0.14 * smoothstep(-0.9, 0.6, p.y);
  float depth = clamp((p.y + 1.0) * 0.5, 0.0, 1.0);
  vec3 chalk = mix(vec3(0.30, 0.32, 0.40), vec3(0.62, 0.61, 0.60), depth);
  vec3 col = mix(cloud, chalk, wall);
  // A thin dark lip where the ground stops.
  col *= 1.0 - 0.35 * smoothstep(0.93, 1.0, r);
  gl_FragColor = vec4(col, 1.0);
}`;

/** Run 4, the dark: the yard's sky and moon light as shares of the day's (enough to make out walls and carts), how far her flood brings it back, and how fast it changes (per second). */
const FIGHT_DARK = { hemi: 0.12, sun: 0.05, flood: 0.45, ease: 4 };

/** The Sieve's light: the sun's and the sky's colour at the start, and each one's strength at the start and at the end; and the cold colours they drain to. */
const SIEVE_LIGHT = { sun: ["#ffd9a0", 2.6, 1.5] as const, sky: ["#fff3e0", 0.95, 1.3] as const };
/** Run 8's pull, second take: the cold colour of its rings and threads. */
const PULL_COLD = "#9cc8f0";
/** The same cold, dark enough to read on the drawn Sieve's pale paving. */
const PULL_DARK = "#1d3350";
const SIEVE_COLD = { sun: new THREE.Color("#e6ecf2"), sky: new THREE.Color("#e9edf0") };

/** The falling law's look (run 8): how high a wisp at full height floats, where the low sun throws its shadow, and how long a fall takes to watch. */
const FALL = { /** Wisps and their shadows are drawn this much bigger under the law, so height reads with the whole island in view. */ big: 1.5, low: 0.32, high: 1.95, sun: [1.15, 0.55] as const, groundSec: 0.9, wellSec: 2.6, wellDrop: 9 };

/**
 * The night the island goes down, on the board: warm firelight in the middle (the brazier's own
 * light), dark ground past `uLit`, and pale cold cloud past `uCloud`, its edge uneven and slowly
 * turning over. The same shader draws the veil a little above the ground, which only has the cloud.
 */
const NIGHT_CLOUD_FS = /* glsl */ `
varying vec2 vUv;
uniform float uLit;
uniform float uDark;
uniform float uCloud;
uniform float uCloudA;
uniform float uVeil;
uniform float uTime;
uniform vec3 uTint;
float chash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(chash(i), chash(i + vec2(1, 0)), u.x), mix(chash(i + vec2(0, 1)), chash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 p = (vUv - 0.5) * 160.0;
  float r = length(p);
  float n = cnoise(p * 0.33 + vec2(uTime * 0.05, uTime * 0.02)) * 0.7 + cnoise(p * 0.9 - vec2(uTime * 0.07, 0.0)) * 0.3;
  float edge = uCloud + (n - 0.5) * 1.6;
  float cloud = smoothstep(edge - 0.35, edge + 0.9, r);
  float body = cnoise(p * 0.5 + vec2(uTime * 0.03, -uTime * 0.02));
  vec3 pale = mix(vec3(0.50, 0.57, 0.70), vec3(0.80, 0.85, 0.93), body) * uTint;
  // The edge itself is the brightest line of it, so it reads as something coming.
  pale += vec3(0.10, 0.10, 0.10) * (1.0 - smoothstep(0.0, 1.6, abs(r - edge - 0.4))) * uTint;
  float dark = smoothstep(uLit - 1.2, uLit + 1.6, r) * uDark * (1.0 - uVeil);
  float a = mix(dark, mix(uCloudA, uCloudA * 0.62, uVeil), cloud);
  gl_FragColor = vec4(mix(vec3(0.012, 0.016, 0.045), pale, cloud), a);
}`;

/** The crowd's lamps, against their sizes in DYING.crowd; and the ground's lurch: seconds, how far the eye dips (down) or rises (up), and how hard it shakes. */
const CROWD_LAMP = 1.5;
const LURCH = { sec: 0.6, dip: 1.1, rise: 0.7, shake: 0.22 };
/** Run 7's wall of cloud at the rim: how far out it stands and how tall it starts. */
const CLOUD_WALL = { at: 13.6, high: DYING.seven.wallHigh };
/** The cloud is drawn this far outside where it takes a wisp, since its edge is uneven; and how dull it is while the fire is still up (it is the brightest thing on the board by the end). */
const CLOUD_DRAW = { out: 1, dull: 0.62 };

/** Run 6, v5's tell: 0 the water as usual, 1 flat and dark, with no reflection (eased in by the view). */
const WATER_DULL = { value: 0 };
const WATER_FS = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform sampler2D uMask;
uniform vec2 uSize;
uniform float uIce;
uniform float uDull;
uniform vec2 uShift;
uniform vec2 uSrc;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  // The pools' soft outline: a blurred tile mask, its edge roughened with noise.
  vec2 t = vUv * uSize;
  vec2 warp = vec2(noise(t * 0.9 + 3.1), noise(t * 0.9 + 7.7)) - 0.5;
  float m = texture2D(uMask, vUv + warp * 0.7 / uSize).r + (noise(t * 1.7) - 0.5) * 0.14 + (noise(t * 4.3) - 0.5) * 0.05;
  float shore = smoothstep(0.30, 0.40, m);
  float body = smoothstep(0.46, 0.52, m);
  if (shore < 0.01) discard;
  vec3 col;
  if (uIce > 6.5) {
    // The glade's still pools at night: dusk violet, with the rose of the trees and the moon's silver lying on them.
    float lie = noise(vec2(t.x * 0.55 + uTime * 0.03, t.y * 1.5 - uTime * 0.02));
    float silver = smoothstep(0.62, 0.9, noise(vec2(t.x * 0.7 - uTime * 0.05, t.y * 3.2 + uTime * 0.04)));
    col = mix(vec3(0.055, 0.05, 0.17), vec3(0.34, 0.13, 0.30), smoothstep(0.3, 0.8, lie) * 0.8);
    col = mix(col, vec3(0.62, 0.58, 0.86), silver * 0.5);
    float brim = body * (1.0 - smoothstep(0.52, 0.60, m));
    col = mix(col, vec3(1.0, 0.86, 0.95), brim * 0.55);
    gl_FragColor = vec4(mix(vec3(0.07, 0.08, 0.09), col, body), mix(0.35, 0.96, body) * shore);
    return;
  }
  if (uIce > 5.5) {
    // The comet's glass: dark, with an ember glow moving slowly under it.
    float vein = noise(t * 1.4 + vec2(uTime * 0.05, -uTime * 0.04));
    float glow = smoothstep(0.4, 0.8, vein) * (0.55 + 0.25 * sin(uTime * 0.9 + vein * 9.0));
    col = mix(vec3(0.035, 0.03, 0.055), vec3(1.0, 0.42, 0.08), glow * 0.9);
    float sheen = smoothstep(0.75, 0.95, noise(vec2(t.x * 0.5 + t.y * 0.8, t.y * 2.4)));
    col += vec3(0.25, 0.3, 0.45) * sheen * 0.35;
    col = mix(vec3(0.16, 0.1, 0.08), col, body);
    gl_FragColor = vec4(col, mix(0.7, 0.97, body) * shore);
    return;
  }
  if (uIce > 4.5) {
    // A sea at night (Lighthouse Point): near black, long slow swells catching a little starlight, pale foam on the shore.
    vec2 q = t * 0.35;
    float sw = noise(q + vec2(uTime * 0.05, uTime * 0.03)) * 0.6 + noise(q * 2.3 - vec2(uTime * 0.04, 0.0)) * 0.4;
    float glint = smoothstep(0.72, 0.95, noise(t * 1.4 + vec2(uTime * 0.2, -uTime * 0.15))) * 0.35;
    col = mix(vec3(0.010, 0.020, 0.040), vec3(0.035, 0.075, 0.120), sw) + vec3(0.10, 0.14, 0.20) * glint;
    float surf = body * (1.0 - smoothstep(0.52, 0.60, m)) * (0.55 + 0.45 * sin(uTime * 1.3 + t.x * 0.4 + t.y * 0.3));
    // (The black lake of Bramble Mere, 5.2: the same water with next to no light in it.)
    if (uIce > 5.1) col = col * vec3(0.42, 0.36, 0.30) + vec3(0.004, 0.006, 0.006);
    col = mix(col, vec3(0.55, 0.62, 0.70), surf * 0.45);
    gl_FragColor = vec4(mix(vec3(0.05, 0.05, 0.06), col, body), mix(0.35, 0.98, body) * shore);
    return;
  }
  if (uIce > 3.5) {
    // A quay is shallow next to a lava channel, and however low the camera looks the far wall never
    // takes more than about a tile of the canal, so the water always shows.
    vec2 sh = uShift * 0.45;
    sh *= min(1.0, 1.1 / max(0.001, length(sh * uSize)));
    // A town canal: the water lies a quay's depth below the street. Looking down at a slant you see the
    // far quay wall first (dressed stone under a cap of snow) and the water beyond it.
    float seen = 1.0;
    for (int k = 1; k <= 10; k++) {
      vec2 q2 = vUv + sh * (float(k) / 10.0);
      float mk = texture2D(uMask, q2).r;
      if (mk < 0.42) { seen = float(k - 1) / 10.0; break; }
    }
    float edge = smoothstep(0.40, 0.46, texture2D(uMask, vUv).r);
    if (edge < 0.01) discard;
    // A coping of dressed stone runs round the whole canal, so every bank reads as a built quay.
    float cope = 1.0;
    for (int k = 0; k < 8; k++) {
      float an = float(k) * 0.7854;
      cope = min(cope, texture2D(uMask, vUv + vec2(cos(an), sin(an)) * 0.34 / uSize).r);
    }
    if (cope < 0.5) {
      float along = fract((t.x + t.y) * 0.9) ;
      col = vec3(0.66, 0.66, 0.70) * (0.88 + 0.2 * noise(t * 5.0));
      col = mix(col, vec3(0.30, 0.30, 0.34), step(0.9, along) * 0.5);
      gl_FragColor = vec4(col, edge);
      return;
    }
    if (seen < 1.0) {
      float course = floor(seen * 5.0);
      float joint = step(0.9, fract(seen * 5.0)) + step(0.94, fract(t.x * 1.4 + course * 0.5));
      col = mix(vec3(0.62, 0.60, 0.57), vec3(0.42, 0.41, 0.42), seen * 0.8) * (0.9 + 0.2 * noise(t * 6.0));
      col = mix(col, vec3(0.25, 0.25, 0.28), min(1.0, joint) * 0.55);
      // Snow lies along the top of the wall, and the stone is dark and wet at the waterline.
      col = mix(vec3(0.95, 0.97, 1.0), col, smoothstep(0.06, 0.14, seen));
      col = mix(col, vec3(0.10, 0.14, 0.18), smoothstep(0.82, 1.0, seen) * 0.8);
      gl_FragColor = vec4(col, edge);
      return;
    }
    // The water runs. Which way a canal lies is read off the mask: of four headings, the one along which
    // the water carries on furthest. It flows that way, away from the water gate where it enters the town.
    vec2 wp = (vUv + sh) * uSize;
    float s0 = 0.0, s1 = 0.0, s2 = 0.0, s3 = 0.0;
    for (int k = 1; k <= 2; k++) {
      float d = float(k) * 1.8;
      s0 += texture2D(uMask, (wp + vec2(d, 0.0)) / uSize).r + texture2D(uMask, (wp - vec2(d, 0.0)) / uSize).r;
      s1 += texture2D(uMask, (wp + vec2(d, d) * 0.707) / uSize).r + texture2D(uMask, (wp - vec2(d, d) * 0.707) / uSize).r;
      s2 += texture2D(uMask, (wp + vec2(0.0, d)) / uSize).r + texture2D(uMask, (wp - vec2(0.0, d)) / uSize).r;
      s3 += texture2D(uMask, (wp + vec2(-d, d) * 0.707) / uSize).r + texture2D(uMask, (wp - vec2(-d, d) * 0.707) / uSize).r;
    }
    vec2 dbl = vec2(s0 - s2, s1 - s3);
    float lane = smoothstep(0.25, 1.2, length(dbl)), th2 = 0.5 * atan(dbl.y, dbl.x);
    vec2 dir = vec2(cos(th2), sin(th2)), away = wp - uSrc;
    float al = dot(dir, away) / max(0.001, length(away));
    dir *= al < 0.0 ? -1.0 : 1.0;
    // Open basins and the line where the flow parts have no heading: there the water only laps.
    vec2 flow = dir * lane * smoothstep(0.08, 0.45, abs(al)) * 2.6;
    float f0 = fract(uTime * 0.22), f1 = fract(uTime * 0.22 + 0.5);
    vec2 pa = wp * 1.5 - flow * f0 * 2.2, pb = wp * 1.5 - flow * f1 * 2.2 + 5.3;
    // Smear the ripples along the current, so they draw out into streaks where it runs.
    float lap = uTime * 0.25, n0 = 0.0, n1 = 0.0;
    mat2 rot = mat2(0.82, 0.57, -0.57, 0.82);
    vec2 smear = dir * lane * 0.5;
    for (int k = 0; k < 4; k++) {
      vec2 o = smear * (float(k) - 1.5);
      n0 += noise(rot * (pa + o) + lap) * 0.17 + noise(rot * (pa + o) * 2.1 - lap) * 0.08;
      n1 += noise(rot * (pb + o) + lap) * 0.17 + noise(rot * (pb + o) * 2.1 - lap) * 0.08;
    }
    float w = mix(n0, n1, abs(1.0 - 2.0 * f0));
    col = mix(vec3(0.03, 0.13, 0.22), vec3(0.10, 0.34, 0.48), smoothstep(0.38, 0.66, w) * 0.7);
    col += smoothstep(0.62, 0.72, w) * 0.14;
    // The near quay shades the water at its foot.
    float nearEdge = 1.0 - smoothstep(0.42, 0.60, texture2D(uMask, vUv + sh * 1.6).r);
    col *= 1.0 - 0.55 * nearEdge;
    gl_FragColor = vec4(col, edge);
    return;
  }
  if (uIce > 2.5) {
    // Lava lies in a channel below the floor. Looking down into it at a slant you see the far bank's rock
    // face first and the lava beyond it, so shift the view by the channel's depth along the line of sight.
    float seen = 1.0;
    for (int k = 1; k <= 10; k++) {
      vec2 q2 = vUv + uShift * (float(k) / 10.0);
      float mk = texture2D(uMask, q2 + warp * 0.7 / uSize).r + (noise(q2 * uSize * 1.7) - 0.5) * 0.14;
      if (mk < 0.40) { seen = float(k - 1) / 10.0; break; }
    }
    if (seen < 1.0) {
      // The bank: dark basalt in ledges, lit from below by the lava.
      float strata = noise(vec2(t.x * 2.3, seen * 9.0)) * 0.5 + noise(t * 5.1) * 0.5;
      col = mix(vec3(0.60, 0.17, 0.03), vec3(0.030, 0.022, 0.024), smoothstep(0.0, 0.6, seen + (strata - 0.5) * 0.3));
      col *= 0.7 + 0.6 * strata;
      col = mix(col, vec3(0.03, 0.025, 0.03), smoothstep(0.86, 1.0, seen) * 0.0);
      gl_FragColor = vec4(col, shore);
      return;
    }
    vec2 lt = (vUv + uShift) * uSize;
    float lm = texture2D(uMask, vUv + uShift).r;
    vec2 q = lt * 0.9;
    float flow = noise(q + vec2(uTime * 0.12, uTime * 0.07)) * 0.6 + noise(q * 2.7 - uTime * 0.09) * 0.4;
    float crack = 1.0 - smoothstep(0.012, 0.045, abs(flow - 0.5));
    float heat = smoothstep(0.42, 0.85, lm);
    col = mix(vec3(0.05, 0.012, 0.008), vec3(0.40, 0.075, 0.012), heat * 0.45);
    col = mix(col, vec3(1.0, 0.45, 0.08), crack * (0.45 + heat * 0.5));
    // The near bank throws a shadow onto the lava at its foot.
    float nearEdge = 1.0 - smoothstep(0.40, 0.56, texture2D(uMask, vUv + uShift * 1.5).r);
    col *= 1.0 - 0.6 * nearEdge;
    gl_FragColor = vec4(col * 1.2, shore);
    return;
  }
  if (uIce > 1.5) {
    // A rift: a drop into the dark sky far below, a thin crumbled lip, and faint mist rising.
    float lip = shore * (1.0 - smoothstep(0.38, 0.44, m));
    vec2 q = t * 0.7;
    float drift = noise(vec2(q.x * 1.3, q.y * 1.3 - uTime * 0.35)) * 0.6 + noise(q * 3.1 + uTime * 0.2) * 0.4;
    float deep = smoothstep(0.42, 0.75, m);
    col = mix(vec3(0.10, 0.11, 0.20), vec3(0.005, 0.008, 0.03), deep);
    col += vec3(0.30, 0.36, 0.60) * smoothstep(0.62, 0.95, drift) * 0.18 * deep;
    col = mix(col, vec3(0.30, 0.28, 0.34), lip * 0.9);
    gl_FragColor = vec4(col, shore);
    return;
  }
  if (uIce > 0.5) {
    float streak = noise(vec2(t.x * 0.6 + t.y * 0.9, t.y * 3.0));
    vec3 deep = vec3(0.30, 0.66, 0.90);
    vec3 lit = vec3(0.86, 0.97, 1.0);
    col = mix(deep, lit, smoothstep(0.35, 0.9, streak) * 0.7 + smoothstep(0.52, 0.8, m) * 0.15);
    col = mix(vec3(0.92, 0.97, 1.0), col, body);
    gl_FragColor = vec4(col * 1.05, mix(0.5, 0.92, body) * shore);
    return;
  }
  vec2 p = t * 1.6;
  float w = sin(p.x * 1.3 + uTime * 1.4) * sin(p.y * 1.1 - uTime * 1.1) + sin((p.x + p.y) * 0.7 + uTime);
  vec3 deep = vec3(0.01, 0.13, 0.24);
  vec3 lit = vec3(0.12, 0.56, 0.72);
  // Shallower (lighter) near the edge, deeper in the middle.
  float depth = smoothstep(0.5, 0.85, m);
  col = mix(lit, deep, depth);
  col = mix(col, lit, smoothstep(0.6, 1.9, w) * 0.45 * (1.0 - uDull));
  // Run 6's tell: the stream stops reflecting, flat and dark.
  col = mix(col, deep * 0.55, uDull * 0.8);
  // A thin line of foam where the water meets the stone.
  float foam = body * (1.0 - smoothstep(0.52, 0.58, m)) * (1.0 - uDull * 0.85);
  col = mix(col, vec3(0.92, 0.97, 1.0), foam * 0.7);
  // Outside the water: a dark wet band on the stone.
  vec3 wet = vec3(0.10, 0.10, 0.09);
  gl_FragColor = vec4(mix(wet, col, body), mix(0.35, 0.96, body) * shore);
}`;

const PILLAR_FS = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform vec3 uColor;
void main() {
  float fade = pow(vUv.y, 2.5);
  float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float flick = 0.85 + 0.15 * sin(uTime * 3.0 + vUv.y * 20.0);
  gl_FragColor = vec4(uColor * flick, fade * edge * edge * 0.35);
}`;

const BEAM_FS = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform vec3 uColor;
uniform float uDash;
void main() {
  float core = 1.0 - abs(vUv.y - 0.5) * 2.0;
  float dash = uDash > 0.5 ? step(0.5, fract(vUv.x * 6.0 - uTime * 3.0)) : 1.0;
  float pulse = 0.7 + 0.3 * sin(vUv.x * 30.0 - uTime * 12.0);
  gl_FragColor = vec4(uColor * 2.0 * pulse, core * core * dash);
}`;

const PARTICLE_VS = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uSize;
uniform float uRise;
uniform float uSpread;
varying float vLife;
void main() {
  float life = fract(uTime * 0.35 + aSeed);
  vLife = life;
  vec3 p = position;
  float ang = aSeed * 50.0 + uTime * 0.6;
  p.x += sin(ang) * uSpread * (0.3 + life);
  p.z += cos(ang * 1.3) * uSpread * (0.3 + life);
  p.y += life * uRise;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (1.0 - life) * (300.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const PARTICLE_FS = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uColor2;
varying float vLife;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(mix(uColor, uColor2, vLife) * 1.6, a * (1.0 - vLife) * 0.8);
}`;

function particles(count: number, color: string, color2: string, size: number, rise: number, spread: number, radius: number) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3);
    seed[i] = Math.random();
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    vertexShader: PARTICLE_VS,
    fragmentShader: PARTICLE_FS,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: size },
      uRise: { value: rise },
      uSpread: { value: spread },
      uColor: { value: new THREE.Color(color) },
      uColor2: { value: new THREE.Color(color2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.6)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const GLOW = glowTexture();

/**
 * A soft mask of every tile of one kind: a disc on each tile, blurred, so neighbouring tiles
 * melt into one rounded pool. The water shader thresholds it into a natural outline.
 */
/**
 * A crystal mirror: a tall thin glowing slab standing on its tile's diagonal, "/" (SW to NE)
 * or "\\" (NW to SE) as the map draws it, so you can read which way it turns a wisp.
 */
function makeMirror(x: number, z: number, slash: boolean, colour: string): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = slash ? Math.PI / 4 : -Math.PI / 4;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.5, 0.14),
    new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.45, roughness: 0.3, metalness: 0 }),
  );
  slab.position.y = 0.85;
  g.add(slab);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.2), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  edge.position.y = 1.62;
  g.add(edge);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.18, 6), new THREE.MeshStandardMaterial({ color: "#6a5a80", roughness: 0.8 }));
  base.position.y = 0.09;
  g.add(base);
  return g;
}

/** A vent: a dark cracked ring with an ember core and a plume that rises on eruption. */
function makeVent(x: number, z: number, rimless = false): { g: THREE.Group; plume: THREE.Mesh; core: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  g.position.set(x, 0.03, z);
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.6, 14), new THREE.MeshStandardMaterial({ color: "#3a2a24", roughness: 0.95 }));
  rim.rotation.x = -Math.PI / 2;
  // The trial court's vents have the hall's own collar (trial-dress.ts) instead.
  if (!rimless) g.add(rim);
  const core = new THREE.MeshStandardMaterial({ color: "#ff7a2a", emissive: "#ff5a10", emissiveIntensity: 0.6 });
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14), core);
  hole.rotation.x = -Math.PI / 2;
  hole.position.y = 0.005;
  g.add(hole);
  const plume = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 2.4, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: "#ffb060", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
  );
  plume.rotation.x = Math.PI;
  plume.position.y = 1.2;
  g.add(plume);
  return { g, plume, core };
}

/** A portcullis: two posts and an iron grille that drops shut or lifts open. */
const GATE_STONE = new THREE.MeshStandardMaterial({ color: "#3b3634", roughness: 0.95 });
const GATE_DARK = new THREE.MeshStandardMaterial({ color: "#2a2625", roughness: 0.95 });
const GATE_BRONZE = new THREE.MeshStandardMaterial({ color: "#8a5a2b", roughness: 0.5, metalness: 0.6 });
const GATE_GLOW = new THREE.MeshStandardMaterial({ color: "#ffb35a", emissive: "#ff8a2a", emissiveIntensity: 2.2 });

/**
 * A forge gatehouse: two basalt towers with bronze caps and a lit arch between them. It stands
 * where a spoke of the Great Wheel meets its road, facing out along `angle`; you walk through the arch.
 */
function makeGatehouse(x: number, z: number, angle: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = -angle;
  const add = (m: THREE.Mesh, px: number, py: number, pz: number) => {
    m.position.set(px, py, pz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  for (const side of [-1, 1]) {
    const tz = side * GATEHOUSE_HALF;
    add(new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.5, 2.9), GATE_DARK), 0, 0.25, tz);
    add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 4.2, 2.5), GATE_STONE), 0, 2.1, tz);
    add(new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 2.8), GATE_BRONZE), 0, 3.4, tz);
    // Battlements, then a bronze cap.
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), GATE_STONE), cx * 0.95, 4.5, tz + cz * 0.95);
    const cap = add(new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.4, 4), GATE_BRONZE), 0, 4.9, tz);
    cap.rotation.y = Math.PI / 4;
    // A lit slit on the faces you see coming and going.
    for (const face of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.35), GATE_GLOW), face * 1.27, 2.4, tz);
  }
  // The arch: a beam across, a little pitched roof on it, and a lantern hung in the doorway.
  const span = GATEHOUSE_HALF * 2 - 2.5;
  add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, span), GATE_STONE), 0, 3.55, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, span), GATE_BRONZE), 0, 3.15, 0);
  const roof = add(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, span, 3), GATE_DARK), 0, 4.15, 0);
  roof.rotation.x = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), GATE_BRONZE), 0, 2.85, 0);
  const lamp = add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), GATE_GLOW), 0, 2.5, 0);
  lamp.castShadow = false;
  return g;
}

/**
 * A bridge doesn't rest on the paving: at each end a dressed-stone landing is set into the quay, wider than
 * the deck, with a snow-capped pier at each corner. `o` is the placed bridge; the feet go where its ends are.
 */
function addBridgeFeet(o: THREE.Object3D, into: THREE.Object3D) {
  o.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const alongX = size.x > size.z, wide = alongX ? size.z : size.x, half = (alongX ? size.x : size.z) / 2;
  const stone = new THREE.MeshStandardMaterial({ map: tex("textures/aqueduct-wall.webp", 1), color: "#a9abb8", roughness: 0.95 });
  const cap = new THREE.MeshStandardMaterial({ color: "#f2f6ff", roughness: 1 });
  const feet = new THREE.Group();
  for (const s of [-1, 1]) {
    const at = (along: number, across: number, y: number) => (alongX ? new THREE.Vector3(mid.x + s * along, y, mid.z + across) : new THREE.Vector3(mid.x + across, y, mid.z + s * along));
    const slab = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 1.0 : wide + 0.7, 0.07, alongX ? wide + 0.7 : 1.0), stone);
    slab.position.copy(at(half - 0.2, 0, 0.035));
    slab.receiveShadow = true;
    feet.add(slab);
    for (const side of [-1, 1]) {
      const pw = Math.min(0.34, wide * 0.16), ph = pw * 1.8;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pw), stone);
      pier.position.copy(at(half + 0.05, side * (wide / 2 + pw * 0.35), ph / 2));
      pier.castShadow = pier.receiveShadow = true;
      const snow = new THREE.Mesh(new THREE.BoxGeometry(pw * 1.15, 0.07, pw * 1.15), cap);
      snow.position.copy(pier.position).setY(ph + 0.035);
      feet.add(pier, snow);
    }
  }
  into.add(feet);
}

function makeGate(x: number, z: number, eastWest: boolean): { g: THREE.Group; grille: THREE.Group } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  // The grille spans across the way a walker passes through it.
  if (eastWest) g.rotation.y = Math.PI / 2;
  const stone = new THREE.MeshStandardMaterial({ color: "#8a8178", roughness: 0.9 });
  for (const s of [-0.55, 0.55]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 0.3), stone);
    post.position.set(s, 1.1, 0);
    g.add(post);
  }
  const grille = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: "#3b3a40", metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < 5; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.9, 0.06), iron);
    bar.position.set(-0.4 + i * 0.2, 0.95, 0);
    grille.add(bar);
  }
  for (const h of [0.5, 1.4]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.06), iron);
    rail.position.y = h;
    grille.add(rail);
  }
  g.add(grille);
  return { g, grille };
}

/** A tuft of moss: a low, lumpy green mound. */
const MOSS_GEO = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const MOSS_MAT = new THREE.MeshStandardMaterial({ color: "#4f8a3a", roughness: 1, flatShading: true });
function makeMoss(x: number, z: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  // Each tuft gets its own material so a torn one can wither on its own.
  const mat = MOSS_MAT.clone();
  const rnd = (k: number) => fract(Math.sin(seed * 31.7 + k * 12.9) * 43758.5);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(MOSS_GEO, mat);
    const s = 0.55 + rnd(i) * 0.4;
    m.scale.set(s, 0.5 + rnd(i + 9) * 0.5, s);
    m.position.set((rnd(i + 3) - 0.5) * 0.5, 0, (rnd(i + 6) - 0.5) * 0.5);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

const MOSS_BIT_GEO = new THREE.BoxGeometry(0.12, 0.06, 0.12);

/** A pressure plate: a worn stone slab with a groove; it lights up while someone stands on it. */
function makePlate(x: number, z: number): { g: THREE.Group; glow: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.9), new THREE.MeshStandardMaterial({ color: "#8d867c", roughness: 0.9 }));
  slab.position.y = 0.04;
  g.add(slab);
  const glow = new THREE.MeshStandardMaterial({ color: "#d9c48a", emissive: "#ffcf5a", emissiveIntensity: 0.1 });
  const inlay = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.3, 16), glow);
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = 0.085;
  g.add(inlay);
  return { g, glow };
}

/**
 * A moving bridge slab: a basalt deck with glowing seams (bronze for the turntable's spokes). A raised
 * drawbridge stands on end; a spoke sinks and leaves a faint mark on the lava.
 */
const SLAB_GEO = new THREE.BoxGeometry(0.98, 0.16, 0.98);
const SLAB_MAT = new THREE.MeshStandardMaterial({ color: "#3a302c", roughness: 0.85 });
const SPOKE_MAT = new THREE.MeshStandardMaterial({ color: "#a07a48", roughness: 0.7 });
const STONE_MAT = new THREE.MeshStandardMaterial({ color: "#d8ccb4", roughness: 0.9 });
const GLOWDECK_MAT = new THREE.MeshStandardMaterial({ color: "#e8c98a", emissive: "#ffb040", emissiveIntensity: 0.35, roughness: 0.8 });
/** A street lantern: an iron post with a glass lamp that glows while it burns. */
function makeLamp(x: number, z: number): { g: THREE.Group; glass: THREE.MeshStandardMaterial; halo: THREE.Sprite } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const iron = new THREE.MeshStandardMaterial({ color: "#2e2a30", roughness: 0.6, metalness: 0.4 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.7, 8), iron);
  post.position.y = 0.85;
  g.add(post);
  const glass = new THREE.MeshStandardMaterial({ color: "#6a5a40", emissive: "#ffb040", emissiveIntensity: 0 });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.3), glass);
  lamp.position.y = 1.85;
  g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 4), iron);
  cap.position.y = 2.12;
  cap.rotation.y = Math.PI / 4;
  g.add(cap);
  const halo = glowSprite("#ffc060", 2.2, 0.8);
  halo.position.y = 1.85;
  g.add(halo);
  return { g, glass, halo };
}
/** A crack across one thin-ice tile; it darkens as the tile takes more steps. */
const CRACK_GEO = (() => {
  const pts = [-0.45, -0.1, -0.1, 0.05, -0.1, 0.05, 0.1, -0.3, -0.1, 0.05, 0.05, 0.4, 0.05, 0.4, 0.42, 0.3, 0.1, -0.3, 0.4, -0.42];
  const pos: number[] = [];
  for (let k = 0; k < pts.length; k += 2) pos.push(pts[k]!, 0, pts[k + 1]!);
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
})();
const RAIL_GEO = new THREE.BoxGeometry(1.0, 0.28, 0.1);
const GHOST_GEO = new THREE.RingGeometry(0.3, 0.42, 4, 1, Math.PI / 4);
const SEAM_MAT = new THREE.MeshStandardMaterial({ color: "#ffb060", emissive: "#ff7a20", emissiveIntensity: 1.4 });
const SEAM_GEO = new THREE.BoxGeometry(0.9, 0.02, 0.06);
function makeBridgeSlab(x: number, z: number, spoke: boolean, seed: number, stone: boolean, alongX: boolean, glow = false): { g: THREE.Group; slab: THREE.Group; ghost: THREE.MeshBasicMaterial | null } {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  const g = new THREE.Group();
  root.add(g);
  // A sunk spoke leaves a faint square on the lava, so you can see where the bridge will rise.
  let ghost: THREE.MeshBasicMaterial | null = null;
  if (spoke || glow) {
    ghost = new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true, opacity: 0, depthWrite: false });
    const mark = new THREE.Mesh(GHOST_GEO, ghost);
    mark.rotation.x = -Math.PI / 2;
    mark.position.y = 0.05;
    mark.renderOrder = 5;
    root.add(mark);
  }
  if (stone) {
    // A town footbridge: a pale stone deck, humped a little, with a low parapet either side.
    const deck = new THREE.Mesh(SLAB_GEO, glow ? GLOWDECK_MAT : STONE_MAT);
    deck.position.y = 0.1;
    g.add(deck);
    for (const s of [-0.46, 0.46]) {
      const rail = new THREE.Mesh(RAIL_GEO, STONE_MAT);
      rail.position.set(alongX ? 0 : s, 0.3, alongX ? s : 0);
      if (!alongX) rail.rotation.y = Math.PI / 2;
      g.add(rail);
    }
    return { g: root, slab: g, ghost };
  }
  const deck = new THREE.Mesh(SLAB_GEO, spoke ? SPOKE_MAT : SLAB_MAT);
  deck.position.y = 0.06;
  deck.rotation.y = ((seed % 7) - 3) * 0.01;
  g.add(deck);
  for (const s of [-0.25, 0.25]) {
    const seam = new THREE.Mesh(SEAM_GEO, SEAM_MAT);
    seam.position.set(0, 0.15, s);
    if (seed % 2) seam.rotation.y = Math.PI / 2;
    g.add(seam);
  }
  return { g: root, slab: g, ghost };
}

/** How far high ground stands above the floor. */
/** How far high ground stands above the floor. A forge mesa is a real cliff; a garden terrace is a step. */
let HIGH_Y = 0.7;

/** The walls and boulders that stand on high ground: those with more of it round them than floor. */
function ledgeTiles(b: Board): Set<number> {
  const out = new Set<number>();
  b.tiles.forEach((t, i) => {
    if (t !== Tile.Wall && t !== Tile.Rock) return;
    let high = 0, low = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const n = b.tile({ x: (i % b.width) + dx, y: Math.floor(i / b.width) + dy });
        if (n === Tile.High) high++;
        else if (n === Tile.Floor) low++;
      }
    if (high > low) out.add(i);
  });
  return out;
}

/** The quarry's steps. */
let quarryStone: { top: THREE.MeshStandardMaterial; side: THREE.MeshStandardMaterial } | null = null;

/** A sun glyph: a gold rune set flat in the floor. */
const GLYPH_GEO = new THREE.RingGeometry(0.12, 0.44, 8);
const GLYPH_MAT = new THREE.MeshStandardMaterial({ color: "#ffd36a", emissive: "#ffb830", emissiveIntensity: 0.9, transparent: true, opacity: 0.95 });
function makeGlyph(x: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(GLYPH_GEO, GLYPH_MAT);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.035, z);
  return m;
}

/** A mist bank: a few soft, overlapping translucent puffs. */
function makeMist(r: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: "#eef2f7", transparent: true, opacity: 0.32, depthWrite: false });
  const geo = new THREE.SphereGeometry(1, 14, 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const m = new THREE.Mesh(geo, mat);
    const s = r * (0.55 + (i % 3) * 0.12);
    m.scale.set(s, s * 0.55, s);
    m.position.set(Math.cos(a) * r * 0.45, 0.8 + (i % 2) * 0.4, Math.sin(a) * r * 0.45);
    g.add(m);
  }
  return g;
}

/** A petal bed: a soft pink patch scattered with petals, flat on the floor. */
function makePetals(x: number, z: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.03, z);
  const rnd = (k: number) => fract(Math.sin(seed * 51.3 + k * 17.7) * 43758.5);
  const bed = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), new THREE.MeshStandardMaterial({ color: "#f7b6d2", emissive: "#f48fbf", emissiveIntensity: 0.25, roughness: 0.9, transparent: true, opacity: 0.85 }));
  bed.rotation.x = -Math.PI / 2;
  g.add(bed);
  const petal = new THREE.CircleGeometry(0.09, 5);
  const mat = new THREE.MeshStandardMaterial({ color: "#fff0f6", emissive: "#ffd1e6", emissiveIntensity: 0.3 });
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(petal, mat);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = rnd(i) * 6.28;
    p.position.set((rnd(i + 20) - 0.5) * 1.0, 0.01, (rnd(i + 40) - 0.5) * 1.0);
    g.add(p);
  }
  return g;
}

/** Sundial: how many ticks before the shadows swing their next place shows. */
const SUNDIAL_WARN = 5;
/** A sundial shadow's width in the world: room for its widest, softest far end. */
const SHADE_WIDE = 2;
/** How much of a sundial shadow's length (from its far end) its sides curve in over to a point. */
const SHADE_POINT = 0.2;
/** About how long a sundial shadow runs, in tiles (12.4 to 13.8 on Sundial Court): sizes its rounded corners. */
const SHADE_LONG = 13;
const shadeGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let shadeTex: THREE.CanvasTexture | null = null;
/**
 * A sundial shadow, drawn once: crisp and dark by the dial's peg, a little wider, softer and paler
 * toward its far end (as a real shadow's edge blurs the farther it falls), whose sides then curve in
 * to a sharp point. By the dial its corners are a little rounded.
 * Along the picture is along the shadow; across is SHADE_WIDE world units.
 */
function sundialShadeTex(): THREE.CanvasTexture {
  if (shadeTex) return shadeTex;
  const W = 256, H = 64;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, H);
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let x = 0; x < W; x++) {
    const u = (x + 0.5) / W;
    // Half its width and the blur of its edge, in world units: the shadow line's tiles stay covered.
    // Over its last stretch the sides curve in to a sharp point, and the edge sharpens with them.
    const t = Math.max(0, (u - (1 - SHADE_POINT)) / SHADE_POINT);
    const narrow = (1 - t) ** 1.8;
    // By the dial its two corners are a little rounded (the shadows run about 13 tiles).
    const along = u * SHADE_LONG, r = 0.2;
    const round = along < r ? r - Math.sqrt(r * r - (r - along) ** 2) : 0;
    const half = (0.56 + 0.14 * u) * narrow - round, blur = (0.05 + 0.2 * u) * (0.25 + 0.75 * narrow);
    const ends = smooth(0, 0.004, u);
    for (let y = 0; y < H; y++) {
      const d = Math.abs((y + 0.5) / H - 0.5) * SHADE_WIDE;
      const edge = smooth(half + blur, half - blur, d);
      const core = 0.82 + 0.18 * Math.max(0, 1 - (d / half) ** 2);
      const a = edge * core * ends * (1 - 0.15 * u);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  shadeTex = new THREE.CanvasTexture(c);
  shadeTex.colorSpace = THREE.SRGBColorSpace;
  shadeTex.anisotropy = 4;
  return shadeTex;
}

function poolMask(b: Board, kind: Tile, underBridges = false): THREE.Texture | null {
  const PX = 16;
  const c = document.createElement("canvas");
  c.width = b.width * PX;
  c.height = b.height * PX;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  let any = false;
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      // Rime paints as ice.
      const same = (t: Tile | undefined) => t === kind || (kind === Tile.Ice && t === Tile.Rime) || (underBridges && kind === Tile.Water && (t === Tile.Bridge || t === Tile.Spoke || t === Tile.Glow));
      if (!same(b.tiles[y * b.width + x])) continue;
      any = true;
      g.beginPath();
      g.arc((x + 0.5) * PX, (y + 0.5) * PX, PX * 0.6, 0, Math.PI * 2);
      g.fill();
      // Join to the right and below so pools are one body, not beads.
      if (same(b.tiles[y * b.width + x + 1]) && x + 1 < b.width) g.fillRect((x + 0.5) * PX, (y + 0.5) * PX - PX * 0.45, PX, PX * 0.9);
      if (y + 1 < b.height && same(b.tiles[(y + 1) * b.width + x])) g.fillRect((x + 0.5) * PX - PX * 0.45, (y + 0.5) * PX, PX * 0.9, PX);
      if (kind !== Tile.Rift) continue;
      // Rifts are cracks: join diagonal steps into one line, and run them out past the coast
      // so the crack visibly splits the island instead of stopping short of the edge.
      g.lineWidth = PX * 0.9;
      g.strokeStyle = "#fff";
      for (const [dx, dy] of [[1, 1], [-1, 1]] as const) {
        if (!same(b.tiles[(y + dy) * b.width + x + dx]) || x + dx < 0 || x + dx >= b.width || y + dy >= b.height) continue;
        g.beginPath();
        g.moveTo((x + 0.5) * PX, (y + 0.5) * PX);
        g.lineTo((x + dx + 0.5) * PX, (y + dy + 0.5) * PX);
        g.stroke();
      }
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= b.width || ny >= b.height || b.tiles[ny * b.width + nx] !== Tile.Edge) continue;
          g.beginPath();
          g.arc((nx + 0.5) * PX, (ny + 0.5) * PX, PX * 0.75, 0, Math.PI * 2);
          g.fill();
        }
    }
  if (!any) return null;
  const out = document.createElement("canvas");
  out.width = c.width;
  out.height = c.height;
  const o = out.getContext("2d")!;
  o.filter = `blur(${PX * 0.45}px)`;
  o.drawImage(c, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

const SHADE_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const SHADE_HARD_GEO = new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2);

/** A steady pseudo-random number in 0..1 from two whole numbers. */
function hash(a: number, b: number) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A stander: a blurred human outline, darker than the dark. Drawn once. */
let STANDER: THREE.CanvasTexture | null = null;
let SHADE: THREE.CanvasTexture | null = null;
/** A soft dark blot, to put a figure in shadow. */
function shadeTexture() {
  if (SHADE) return SHADE;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  const g = c.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, "rgba(6,4,14,1)");
  g.addColorStop(0.55, "rgba(6,4,14,0.75)");
  g.addColorStop(1, "rgba(6,4,14,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  SHADE = new THREE.CanvasTexture(cv);
  return SHADE;
}

function standerTexture() {
  if (STANDER) return STANDER;
  const cv = document.createElement("canvas");
  cv.width = 96;
  cv.height = 160;
  const c = cv.getContext("2d")!;
  c.filter = "blur(5px)";
  c.fillStyle = "#0a0612";
  c.beginPath();
  c.ellipse(48, 28, 13, 15, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(30, 48);
  c.quadraticCurveTo(48, 38, 66, 48);
  c.lineTo(72, 104);
  c.lineTo(62, 104);
  c.lineTo(60, 150);
  c.lineTo(50, 150);
  c.lineTo(48, 108);
  c.lineTo(46, 150);
  c.lineTo(36, 150);
  c.lineTo(34, 104);
  c.lineTo(24, 104);
  c.closePath();
  c.fill();
  c.filter = "blur(9px)";
  c.fillStyle = "rgba(40,20,70,0.5)";
  c.fillRect(20, 20, 56, 130);
  STANDER = new THREE.CanvasTexture(cv);
  STANDER.colorSpace = THREE.SRGBColorSpace;
  return STANDER;
}

/**
 * A rider on a lantern line sits in a chair hung from the cable. Where their feet would stand is this far under
 * the cable: room for the seat's frame to close over their head and hold a lamp.
 */
const RIDE_DROP = 2.45;
/** A cable clears the land under it by this much: the chair, its rider's dangling feet, and air enough to show they are off the ground. */
const CABLE_CLEAR = RIDE_DROP + 0.55;
/** Over standing corn a cable keeps this much above the soil, so a rider's feet skim the tassels and the seat stays out of the stand. */
const CABLE_OVER_CORN = RIDE_DROP + 2.1;
/** Harvest Cross's lantern lines: a cable leaves its posts this high and sags this far between them, unless a hill or a cornfield is in its way. */
const CABLE_TOP = 4.1, CABLE_SAG = 0.45;
/** The post model ties its cable on this high. A taller post is the same model, stretched. */
const POST_H = 3.55;
/** A cable's own thickness (its radius), and the widest it is drawn when the view is far out. */
const ROPE_THIN = 0.02, ROPE_FAT = 0.055;
/** How many seats a cable can step aside for: the 24 that wait at the posts, and 8 riders. */
const ROPE_SEATS = 32;
/** An instance scaled to nothing, to take it out of sight. */
const NO_SIZE = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
/** Where a seat hangs on its line: its feet at `pos`, turned `yaw` about its hanger, at `size` of its full size (it shrinks toward its trolley, so it stays on the cable). */
function seatMatrix(pos: THREE.Vector3, yaw: number, size = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(pos.x, pos.y + RIDE_DROP * (1 - size), pos.z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new THREE.Vector3(size, size, size));
}
/**
 * Sitting down: a thigh swings out in front about the hips' own side-to-side axis, and the shin folds back at the
 * knee, a little less, so the feet dangle out in front. The whole figure leans back into the seat by SIT_BACK.
 */
const SIT_THIGH = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.45);
const SIT_SHIN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.2);
const SIT_BACK = 0.16;
/** Sliding down a bank (Cascade Falls): how far they lean back, how low they sit, and how far their thighs come up. */
const SLIDE = { back: 0.36, drop: 0.26, legs: 0.8 };

/** Harvest Cross: a seat that waits by a lantern line's post, a tile in from it. */
interface ParkedSeat {
  /** Which of the lines it is on, and the tile it hangs over. */
  line: number;
  x: number;
  y: number;
  /** Where its feet are in the world, and the way it faces at rest: down its line. */
  pos: THREE.Vector3;
  yaw: number;
  /** Off its hook: a rider on its line sits in a seat right there, which stands in for it. */
  off: boolean;
  /** Which way the last rider to stand in for it was facing. */
  riderYaw: number;
  /** How far round from its rest it came back on, to swing out of (0 when it is a new seat running out). */
  turn: number;
  /** How far through coming back it is: 1 at rest, and under 0 while it waits to begin. */
  t: number;
}

/**
 * Harvest Cross: the seat a lamplighter rides a lantern line in, as one piece. A painted wooden chair that closes
 * round its rider: a tall slatted back they lean into, a slatted side under each arm board, and a bar across the lap.
 * Nothing is under their feet, which dangle. An iron frame stands up behind the chair and closes over the rider's
 * head, like the frame of a lantern, to a two-wheeled trolley that runs on the cable. A small blue lamp hangs under
 * its peak. Its origin is where the rider's feet would stand, RIDE_DROP under the cable, and it faces +Z, the way it
 * travels.
 */
let CHAIR: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial } | null = null;
function chairParts() {
  if (CHAIR) return CHAIR;
  const paint = (hex: string) => new THREE.Color(hex).toArray();
  const BOARD = paint("#b5672a"), DARK = paint("#7c421b"), IRON = paint("#474b61"), BRASS = paint("#b08a45"), LAMP = [1.0, 1.9, 2.4];
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, col: number[], x: number, y: number, z: number, rx = 0, rz = 0) => {
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(1, 1, 1)));
    const n = g.getAttribute("position").count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set(col, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const HALF = 0.45, PEAK = RIDE_DROP - 0.05, SHOULDER = 2, BACK = -0.48;
  // The seat: three planks front to back. A rider's knees come to its front edge.
  [-0.2, -0.03, 0.14].forEach((z, i) => add(box(HALF * 2, 0.06, 0.165), i === 1 ? DARK : BOARD, 0, 0.5, z));
  // A tall back of four slats, up to the rider's shoulders, leaning as far as they lean.
  [0.72, 0.96, 1.2, 1.44].forEach((y, i) => add(box(HALF * 2, 0.2, 0.05), i % 2 ? DARK : BOARD, 0, y, -0.3 - (y - 0.53) * SIT_BACK, -SIT_BACK));
  for (const sx of [-1, 1]) {
    // Each side is closed in to the height of its arm: two slats, a post at the front, and the arm board on top.
    for (const y of [0.63, 0.78]) add(box(0.04, 0.11, 0.5), BOARD, sx * HALF, y, -0.04);
    add(box(0.06, 0.4, 0.06), IRON, sx * HALF, 0.68, 0.22);
    add(box(0.1, 0.05, 0.58), DARK, sx * HALF, 0.89, -0.03);
    // The frame: an upright behind each back corner of the chair to above the rider's head, then in to the peak. It
    // stands behind the rider, so from the side it doesn't cross in front of them. A rail ties its foot to the seat.
    add(box(0.06, SHOULDER - 0.44, 0.06), IRON, sx * (HALF + 0.03), (SHOULDER + 0.44) / 2, BACK);
    const run = HALF + 0.03, up = PEAK - SHOULDER;
    add(box(0.06, Math.hypot(run, up) + 0.04, 0.06), IRON, (sx * run) / 2, (SHOULDER + PEAK) / 2, BACK, 0, sx * Math.atan2(run, up));
    add(box(0.05, 0.05, 0.3), IRON, sx * (HALF + 0.03), 0.47, BACK + 0.13);
  }
  // A bar across the lap, from arm to arm.
  add(box(HALF * 2 + 0.1, 0.04, 0.04), IRON, 0, 0.93, 0.25);
  // The trolley that runs on the cable: a plate and two wheels.
  add(box(0.07, 0.18, 0.52), IRON, 0, RIDE_DROP, BACK);
  for (const dz of [-0.18, 0.18]) add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 10), BRASS, 0, RIDE_DROP + 0.13, BACK + dz, 0, Math.PI / 2);
  // A small lamp on a hook under the peak, a little forward of the frame so no part of the frame crosses it.
  add(box(0.03, 0.03, 0.17), IRON, 0, PEAK - 0.06, BACK + 0.07);
  add(box(0.03, 0.1, 0.03), IRON, 0, PEAK - 0.11, BACK + 0.14);
  add(box(0.15, 0.19, 0.15), LAMP, 0, PEAK - 0.25, BACK + 0.14);
  const geo = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  // Night here is dim and blue: like the kit's pieces, the seat carries a little of its own colour as glow.
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.35;");
  };
  mat.customProgramCacheKey = () => "harvest-chair";
  return (CHAIR = { geo, mat });
}

/** A closed band of `seg` quads, its corners to be set by drapeBand: a ring on the ground that can follow the land. */
function bandGeometry(seg: number) {
  const g = new THREE.BufferGeometry(), idx: number[] = [];
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3));
  for (let i = 0; i < seg; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setIndex(idx);
  return g;
}

/**
 * A mark on the ground: a band (see bandGeometry), and the same band again drawn faintly over whatever stands in
 * front of it. Long grass and a body would otherwise hide a warning that lies on the ground, and in the grass is
 * where it is needed most. Set how strongly it shows with markFade.
 */
function markBand(seg: number, color: string) {
  const geo = bandGeometry(seg);
  const make = (through: boolean) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, depthTest: !through, side: THREE.DoubleSide, fog: false }));
    m.frustumCulled = false;
    m.renderOrder = through ? 61 : 62;
    return m;
  };
  const band = make(false);
  band.add(make(true));
  return band;
}
function markFade(band: THREE.Mesh, opacity: number, through = 0.6) {
  (band.material as THREE.MeshBasicMaterial).opacity = opacity;
  ((band.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = opacity * through;
}

function glowSprite(color: string, size: number, opacity = 1) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: GLOW, color: new THREE.Color(color).multiplyScalar(2), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  s.scale.setScalar(size);
  return s;
}

const TMP_COLOR = new THREE.Color();

/** Lighthouse Point: whether teleporters that lead to the lighthouse island get their own red stone (models/lighthouse-point/danger-stone.glb). On since Ladi okayed the Sogni take (22 Dec). */
const DANGER_STONE = true;

/** Dark Harvest: a defender's light. How far it reaches over the ground (tiles), and how finely its sheet is cut. */
const WARD = { color: "#ffb45a", reach: 2.6, rings: 6, seg: 28, halo: 3.1 };
/** How strongly each part shows at full strength: the halo, the pool on the ground, and the pool over what stands in it. */
const WARD_LOOK = { halo: 0.13, pool: 0.42, through: 0.1 };
/**
 * The defender's own count: a thin ring on the ground round their feet that runs down with the time their light has
 * left. Tiles out from the feet, how finely it is cut, and the seconds from which it turns red and gutters.
 */
const WARD_CLOCK = { r0: 1.2, r1: 1.36, seg: 56, low: 5, color: "#ffc46b", lowColor: "#ff6a4a", track: 0.16, arc: 0.95 };
/**
 * The light a defender carries: a halo on the figure and a pool of it on the ground. k is how strongly it burns now.
 * Their own also has its count: the ring, the most time it has had since the last wisp kindled, and the time last seen.
 */
interface WardLight { halo: THREE.Sprite; pool: THREE.Mesh; k: number; clock: { track: THREE.Mesh; arc: THREE.Mesh } | null; max: number; seen: number }

/**
 * A defender's light. The pool is a round sheet of rings, brightest in the middle and gone by the rim, whose points
 * are laid on the land each frame, so it follows a hillside (a flat disc is cut in half by any slope). The same
 * sheet is drawn again, faintly, over whatever stands in it: long grass, corn and the figure catch the light too.
 */
function wardLight(): WardLight {
  const { rings, seg } = WARD, n = (rings + 1) * (seg + 1);
  const geo = new THREE.BufferGeometry(), col = new Float32Array(n * 3), idx: number[] = [];
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (let r = 0; r <= rings; r++) {
    const f = r / rings, v = (1 - f * f) ** 2;
    col.fill(v, r * (seg + 1) * 3, (r + 1) * (seg + 1) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  for (let r = 0; r < rings; r++)
    for (let k = 0; k < seg; k++) {
      const a = r * (seg + 1) + k, b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  geo.setIndex(idx);
  const sheet = (through: boolean) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: WARD.color, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: !through, side: THREE.DoubleSide, fog: false }),
    );
    m.frustumCulled = false;
    m.renderOrder = through ? 41 : 40;
    return m;
  };
  const pool = sheet(false);
  pool.add(sheet(true));
  // The halo is drawn over whatever is there. Tested against the ground, the land in front of the figure cut the
  // bottom off it along a line, and on a hillside along the hill's own outline.
  const halo = glowSprite(WARD.color, WARD.halo, 0);
  halo.material.depthTest = false;
  halo.renderOrder = 39;
  halo.position.y = 1.0;
  return { halo, pool, k: 0, clock: null, max: 0, seen: 0 };
}

/** The ring of a defender's count: a faint whole circle, and over it the part that is left. */
function wardClock() {
  const band = (order: number) => {
    const m = new THREE.Mesh(bandGeometry(WARD_CLOCK.seg), new THREE.MeshBasicMaterial({ color: WARD_CLOCK.color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  };
  return { track: band(42), arc: band(43) };
}

// ------------------------------------------------------------------ scene

/** One hedge of a maze that changes in a round: its thin form, and the solid form an old hedge has first. */
interface MazeBush { group: THREE.Group; thin: THREE.Group; solid: THREE.Group | null; k: number; cells: number[]; kind: string }

interface PlayerRig {
  /** Shut in ice: what puts their bones back as they were. */
  thaw?: () => void;
  /** His left hand's bone, looked up once (a heavy light leans toward it). */
  fistL?: THREE.Object3D | null;
  root: THREE.Group;
  body: THREE.Object3D | null;
  bodyKind: string | null;
  ring: THREE.Mesh;
  lantern: THREE.Sprite;
  beam: THREE.Mesh;
  /** A second beam, for the flashback's trial, where she holds two at once. */
  /** Run 6, v5: her sweep's beams, one to each light in flight past the first (the first is `beam`). */
  sunBeams?: THREE.Mesh[];
  beam2?: THREE.Mesh;
  facing: number;
  guild: Guild;
  /** The story character this player is, if they have a model of their own. */
  cast: string | null;
  /** The skin they wear over the guild's own clips and staff (never with a `cast`). */
  skin: SkinDef | null;
  /** The stone they sit on at a wayside fire. */
  seat?: THREE.Mesh;
  /** Hesta's snack bubble: the honey drop, bitten away in time with her snack clip. */
  snack?: THREE.Sprite;
  /** A stone cast in progress: when it began, its glow on her, and its ring running out over the ground. */
  stoneCast?: { at: number; glow: THREE.Sprite; ring: THREE.Mesh };
  /** Procedural animation: stride phase and blends, smoothed each frame. */
  anim: PoseState;
  /** Power-up effects the lamplighter is wearing (Solar's aura and the rest). */
  worn: WornFx;
  /** The tick of the last jump drawn, and until when the lantern is spent (dim and grey) after it. */
  portTick: number;
  spentUntil: number;
  /** How far into a slide down a bank they are: 0 on their feet, 1 sat back with their legs out in front. */
  slide: number;
  /** When their slide last kicked up dust. */
  scuffed: number;
  /** Harvest Cross: the seat they ride a lantern line in, made the first time they ride. */
  chair: THREE.Mesh | null;
  /** The last tick the rules had them on a lantern line, and the tick that ride began (when they stepped onto its post). */
  rideTick: number;
  rideStart: number;
  /** Dark Harvest: the white glow a mask sees round a rival lamplighter, made the first time one is seen so. */
  prey: THREE.Sprite | null;
  /** Dark Harvest: the warm light they carry while a defender, made the first time they kindle a wisp. */
  ward: WardLight | null;
}

/**
 * The lamplighter models are single meshes with no skeleton, so they're animated in the vertex
 * shader: the robe's hem strides left and right, the staff side swings about the hand, and the
 * whole figure leans and bobs. Hurt flashes the robe and knocks the figure back.
 */
interface PoseState {
  last: number;
  phase: number;
  stride: number;
  run: number;
  pull: number;
  push: number;
  hurt: number;
  hurtAt: number;
  hurtCol: THREE.Color;
  /** In the body's own space: the top of the staff (where the lantern glows) and the hand it pivots on. */
  staffTop: THREE.Vector3 | null;
  hand: THREE.Vector3 | null;
  /** Rigged models: their mixer and clips, the clip playing, the staff bone and its length to the lantern. */
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  clip: string;
  oneShotUntil: number;
  cheerUntil: number;
  /** Dark Harvest: a mask they put out. Their strike plays until `strikeUntil`, turned to `strikeFace`. */
  strikeUntil: number;
  strikeFace: number;
  staffBone: THREE.Object3D | null;
  /** Where the lantern sits in the staff bone's own space. */
  lanternOnBone: THREE.Vector3;
  /**
   * Rigged models: each leg's thigh and shin bones, how each is turned when the lamplighter is sitting, and, while
   * they are being sat down, how their clip last left them (a clip only writes a bone when its value changes, so
   * the legs are handed back to it as it left them before it runs again).
   */
  legs: { thigh: THREE.Object3D; shin: THREE.Object3D; thighSat: THREE.Quaternion; shinSat: THREE.Quaternion; thighWas: THREE.Quaternion; shinWas: THREE.Quaternion; turned: boolean }[];
  u: {
    uPhase: { value: number };
    uStride: { value: number };
    uArm: { value: number };
    uHurt: { value: number };
    uHurtCol: { value: THREE.Color };
    uSolar: { value: number };
    uMud: { value: number };
    uTime: { value: number };
  };
}

function newPose(): PoseState {
  const hurtCol = new THREE.Color("#ff3030");
  return {
    last: -1, phase: 0, stride: 0, run: 0, pull: 0, push: 0, hurt: 0, hurtAt: -99, hurtCol, staffTop: null, hand: null,
    mixer: null, actions: new Map(), clip: "", oneShotUntil: 0, cheerUntil: 0, strikeUntil: 0, strikeFace: 0, staffBone: null, lanternOnBone: new THREE.Vector3(), legs: [],
    u: {
      uPhase: { value: 0 },
      uStride: { value: 0 },
      uArm: { value: 0 },
      uHurt: { value: 0 },
      uHurtCol: { value: hurtCol },
      uSolar: { value: 0 },
      uMud: { value: 0 },
      uTime: { value: 0 },
    },
  };
}

/** Give each of a body's meshes its own material that bends with the pose (see PoseState). */
function rigBody(body: THREE.Object3D, pose: PoseState) {
  body.updateMatrixWorld(true);
  const toBody = body.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const meshes: THREE.Mesh[] = [];
  body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    meshes.push(m);
    // getVertexPosition applies the skin too, so a rigged model is measured as it's drawn at rest.
    const mm = toBody.clone().multiply(m.matrixWorld);
    const v = new THREE.Vector3();
    const n = m.geometry.getAttribute("position").count;
    for (let i = 0; i < n; i += 2) box.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(mm));
  });
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  // The staff: the highest point well out on the -x side.
  let top: THREE.Vector3 | null = null;
  const v = new THREE.Vector3();
  for (const m of meshes) {
    const count = m.geometry.getAttribute("position").count;
    const mm = toBody.clone().multiply(m.matrixWorld);
    for (let i = 0; i < count; i += 3) {
      m.getVertexPosition(i, v).applyMatrix4(mm);
      if ((v.x - c.x) / (size.x / 2) < -0.6 && (!top || v.y > top.y)) top = v.clone();
    }
  }
  pose.staffTop = top;
  pose.hand = new THREE.Vector3(c.x - (size.x / 2) * 0.45, box.min.y + size.y * 0.55, c.z);
  for (const m of meshes) {
    const meshToBody = toBody.clone().multiply(m.matrixWorld);
    const bodyToMesh = meshToBody.clone().invert();
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mt) => {
      const mat = mt.clone() as THREE.MeshStandardMaterial;
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, pose.u, {
          uToBody: { value: meshToBody },
          uToMesh: { value: bodyToMesh },
          uBox: { value: new THREE.Vector4(c.x, box.min.y, c.z, size.y) },
          uHalf: { value: new THREE.Vector2(size.x / 2, size.z / 2) },
        });
        sh.vertexShader = sh.vertexShader
          .replace(
            "#include <common>",
            `#include <common>
uniform float uPhase, uStride, uArm;
uniform mat4 uToBody, uToMesh;
uniform vec4 uBox;
uniform vec2 uHalf;
varying float vH;
vec3 rotX(vec3 p, vec3 o, float a) { p -= o; float c = cos(a), s = sin(a); return o + vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }`,
          )
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
{
  vec3 p = (uToBody * vec4(transformed, 1.0)).xyz;
  float h = (p.y - uBox.y) / uBox.w;
  float sx = (p.x - uBox.x) / uHalf.x;
  vH = h;
  // Hem: the two halves of the robe stride opposite ways, most at the ground.
  float leg = 1.0 - smoothstep(0.0, 0.4, h);
  float side = clamp(sx * 2.5, -1.0, 1.0);
  p.z += leg * side * sin(uPhase) * uStride * uBox.w * 0.11;
  p.y += leg * max(0.0, side * cos(uPhase)) * uStride * uBox.w * 0.025;
  // Staff side (-x) swings about the hand.
  float arm = smoothstep(-0.25, -0.6, sx);
  p = mix(p, rotX(p, vec3(uBox.x - uHalf.x * 0.45, uBox.y + uBox.w * 0.55, uBox.z), uArm), arm);
  transformed = (uToMesh * vec4(p, 1.0)).xyz;
}`,
          );
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", `#include <common>\nuniform float uHurt;\nuniform vec3 uHurtCol;\n${WORN_FRAG_COMMON}`)
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>\n${WORN_FRAG_COLOR}\ndiffuseColor.rgb = mix(diffuseColor.rgb, uHurtCol, uHurt * 0.75);`,
          )
          .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += uHurtCol * uHurt;\n${WORN_FRAG_EMISSIVE}`);
      };
      mat.customProgramCacheKey = () => "lamplighter-pose";
      return mat;
    });
    m.material = Array.isArray(m.material) ? mats : mats[0]!;
  }
}

interface WispRig {
  root: THREE.Group;
  core: THREE.Mesh;
  halo: THREE.Sprite;
  /** How brightly this wisp would light the ground; the nearest few to the view get a real light. */
  glow: number;
  guild: number;
  trail: THREE.Points;
  lastX: number;
  lastY: number;
  /** How it is drawn now: 0 as itself, 1 a dim hollow ring, 2 bright white. The last two are what a mask sees. */
  look: 0 | 1 | 2;
  /** A golden wisp: drawn pure white, whichever guild it came from (Ladi, 22 Dec). */
  gold?: boolean;
  ring: THREE.Mesh | null;
  /** Run 3's earth hold: a ring of stones risen round a wisp held fast. Made when first needed. */
  stones?: THREE.Group;
  /** The stone crust that closes over a held wisp, its glow showing only through the cracks. */
  crust?: THREE.Group;
  /** When it was first seen held (seconds), for the crust closing over it. */
  rootedAt?: number;
  /** The line of earth from the holder's lantern to it. */
  earth?: THREE.Mesh;
  /** Run 7: when her helping line was last on it. */
  heldLit?: number;
  /** A heavy light's dress: its knot of light (two coils turning), its still pool, how far it has lifted and leant (0 to 1). */
  heavy?: { knot: THREE.Group; coil: THREE.Mesh; inner: THREE.Mesh; pool: THREE.Mesh; seal: THREE.Group; ink: THREE.MeshBasicMaterial; rings: { spin: THREE.Group; sparks: THREE.Sprite[]; speed: number; turn: number }[]; last: number; up: number; lean: number };
  /** Run 8: its shadow on the chalk, soft and hard. */
  shade?: [THREE.Mesh, THREE.Mesh];
  /** Run 8: the wisp's glow on pale chalk, a soft warm stain round it (an added glow would vanish on white). */
  aura?: THREE.Sprite;
  /** Run 8's tug: how far its flame leans toward the nearest well (0 to 1), and where core and halo sit unleant. */
  lean?: number;
  base?: [THREE.Vector3, THREE.Vector3];
}

/** Seconds the earth line takes to reach a wisp before the stone starts closing over it. */
const EARTH_LINE = 0.35;
/** The snack bubble against the snack clip's own time (cast thread's timing.json): in at 0.3 s, a bite at each of `bites` (then crumbs, then a sparkle), out over `out`; `size` in tiles. */
/** The storm string: its violet, the light that runs along it, and how long a join flashes (seconds). */
/** every: seconds between sparks down the string (3 ticks); hop: seconds a spark takes over each link; crack: how long a wisp stays lit; jags: bends in a link; leash: past this far from her head wisp, the lantern's own link isn't drawn. */
const STORM = { line: "#7b2ff2", light: "#c9a2ff", flash: 0.45, every: 1.8, hop: 0.15, crack: 0.32, jags: 6, leash: 14 };
/** The moored skiff: bob in tiles (tie is the bow lantern in the model's own space), roll in radians, seconds a bob, rope links and slack, shade strength. */
const MOORING = { bob: 0.06, roll: 0.026, period: 3.6, links: 10, slack: 0.3, shade: 0.4, tie: [1.1, 0.65, -0.05] as const };
const SNACK = { frames: 7, in: 0.3, bites: [1.45, 1.85, 2.25, 2.65, 2.95, 3.1], outFrom: 3.3, outTo: 3.45, size: 3.4 };
/** Hesta's stone cast: the fist snaps shut 0.3 s into the 1.2 s clip; the glow holds from there to its end; the ring runs out at `speed` tiles a second to `reach`. */
const STONE_CAST = { snap: 0.3, hold: 0.9, speed: 22, reach: 70 };
/** Seconds after the hold by which the earth line has faded out. */
const EARTH_FADE = 4.5;

/** Stone closing over a wisp: a rough shell, and bright cracks where the light gets out. */
function makeCrust(col: string): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(0.34, 1);
  // Rough it up so it reads as rock, not a ball.
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const k = 1 + Math.sin(i * 12.9898) * 0.09;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const shell = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#7a6654", roughness: 1, flatShading: true }));
  g.add(shell);
  // A few cracks only: every fifth crease of the shell.
  const edges = new THREE.EdgesGeometry(geo, 25).getAttribute("position");
  const keep: number[] = [];
  for (let i = 0; i < edges.count; i += 2) if ((i / 2) % 5 === 0) keep.push(edges.getX(i), edges.getY(i), edges.getZ(i), edges.getX(i + 1), edges.getY(i + 1), edges.getZ(i + 1));
  const crackGeo = new THREE.BufferGeometry();
  crackGeo.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3));
  const cracks = new THREE.LineSegments(crackGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.4) }));
  cracks.scale.setScalar(1.01);
  g.add(cracks);
  return g;
}

/** A ring of rough stones pushed up out of the ground (the earth hold's mark; placeholder). */
function makeStones(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#7d6a58", roughness: 0.95, flatShading: true });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.04, 0), mat);
    st.position.set(Math.cos(a) * 0.42, 0.12 + (i % 2) * 0.06, Math.sin(a) * 0.42);
    st.rotation.set(i, i * 1.3, i * 0.7);
    st.scale.y = 1.4;
    g.add(st);
  }
  return g;
}

/** A solid stone stair about an arch wide, climbing north (toward -z) from where it's placed. */
/** A block-out cottage, w by d tiles: plaster walls, a pitched thatch roof, a door and a lit window on the east side (+x). */
function makeHouse(w: number, d: number, look: { wall?: string; roof?: string; wallH?: number } = {}): THREE.Group {
  const g = new THREE.Group();
  const wallH = look.wallH ?? 1.9, roofH = 1.4;
  const plaster = new THREE.MeshStandardMaterial({ color: look.wall ?? "#e6d6b8", roughness: 0.9 });
  const thatch = new THREE.MeshStandardMaterial({ color: look.roof ?? "#9a7444", roughness: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: "#5a3a22", roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, wallH, d - 0.2), plaster);
  body.position.y = wallH / 2;
  // The roof: a ridge running north-south, overhanging a little.
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-w / 2 - 0.25, 0);
  roofShape.lineTo(w / 2 + 0.25, 0);
  roofShape.lineTo(0, roofH);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.3, bevelEnabled: false });
  roofGeo.translate(0, 0, -(d + 0.3) / 2);
  const roof = new THREE.Mesh(roofGeo, thatch);
  roof.position.y = wallH;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.7), wood);
  door.position.set(w / 2 - 0.08, 0.6, 0.5);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.55), new THREE.MeshBasicMaterial({ color: "#ffd27a" }));
  win.position.set(w / 2 - 0.08, 1.15, -0.8);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.4), new THREE.MeshStandardMaterial({ color: "#7d6a5a", roughness: 0.9 }));
  chimney.position.set(-w / 4, wallH + roofH * 0.6, -d / 4);
  for (const m of [body, roof, door, chimney]) (m.castShadow = true), (m.receiveShadow = true);
  g.add(body, roof, door, win, chimney);
  return g;
}

/** Story places on the walking island, as block-outs: w by d tiles, centred. */
/**
 * The bigger places the maps thread has drawn: the model for each, and how it sits on its plot.
 * The shrine's steps face +X as built, turned to face the path to its west; the skiff is moored
 * west of its post.
 */
const PLACE_OF: Record<string, { model: string; rot?: number; dx?: number; y?: number }> = {
  // The horseshoe island's houses (doors on +Z; each island turns them), the Offering stone sunk
  // so about 0.4 shows above the water, the one boat and its mooring.
  "maudie-house": { model: "maudie-house" },
  "moth-house": { model: "moth-house" },
  "mabry-house": { model: "mabry-house" },
  "orrin-house": { model: "orrin-house" },
  "wick-house": { model: "wick-house" },
  "kes-house": { model: "kes-house" },
  // Nell's and Sefa's fronts (the serving hatch, the porch) are on +Z, like the doors of the rest.
  "nell-house": { model: "nell-house" },
  "sefa-house": { model: "sefa-house" },
  offering: { model: "offering-stone", y: -0.6 },
  mooring: { model: "offering-mooring", dx: 0.5 },
  boat: { model: "offering-boat", y: 0.08 },
  "hesta-house": { model: "hesta-house" },
  chair: { model: "hesta-chair" },
  shrine: { model: "shrine", rot: Math.PI },
  stall: { model: "stall" },
  kindling: { model: "kindling-brazier" },
  falls: { model: "falls" },
  skiff: { model: "skiff", dx: -0.9, y: -0.35 },
};

/**
 * Window lights (maps thread): each house model's emissive map with its glass lit warm. On at dusk
 * and night, off by day; Arc 3 will keep them off. Swapped on the shared material, so every copy follows.
 */
const WINDOW_LIT: Record<string, string> = {
  "rook-house-big": "rook", "maudie-house": "maudie", "moth-house": "moth", "orrin-house": "orrin", "wick-house": "wick",
  "nell-house": "nell", "sefa-house": "sefa", "mabry-house": "mabry", "hesta-house": "hesta",
};
const litMaps = new Map<string, THREE.Texture>();
/**
 * Which path lamps are out of sorts on each walk, by their order on the island (north to south):
 * guttering ones flicker, dead ones stay dark. Walk 5 has two guttering (story thread, 23 Nov).
 */
const LAMP_ODD: Record<number, { gutter?: number[]; dead?: number[] }> = { 5: { gutter: [3, 10] } };
let lampLitMap: THREE.Texture | null = null;
function lampLit() {
  if (!lampLitMap) {
    lampLitMap = new THREE.TextureLoader().load("models/lit/path-lamp-lit.webp");
    lampLitMap.flipY = false;
    lampLitMap.colorSpace = THREE.SRGBColorSpace;
  }
  return lampLitMap;
}
function setWindows(on: boolean) {
  for (const [model, file] of Object.entries(WINDOW_LIT)) {
    const root = models[model];
    if (!root || root.userData.windows === on) continue;
    root.userData.windows = on;
    let lit = litMaps.get(file);
    if (on && !lit) {
      lit = new THREE.TextureLoader().load(`models/lit/${file}-lit.webp`);
      lit.flipY = false;
      lit.colorSpace = THREE.SRGBColorSpace;
      litMaps.set(file, lit);
    }
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.userData.paint ??= { map: mat.emissiveMap, k: mat.emissiveIntensity };
      mat.emissiveMap = on ? lit! : mat.userData.paint.map;
      mat.emissiveIntensity = on ? 1 : mat.userData.paint.k;
      mat.emissive = new THREE.Color("#ffffff");
      mat.needsUpdate = true;
    });
  }
}

/** Yard props: each its own model, one a tile (the rest are drawn as one block per place). */
const YARD = new Set(["fence", "post", "bench", "barrel", "woodpile", "flowerbed", "shrine-wall", "tree", "lamp", "basin", "statue", "lookout", "rail", "path-lamp", "ladder", "beehive", "garden-plot", "mat-rack", "baskets", "wheelbarrow", "pane-crate", "cargo-crates", "streamer", "streamer-blue", "wind-vane", "bent-tree", "referee-stand", "cold-brazier", "low-lamp", "low-house", "ship-figure", "yard-solid"]);
/** Yard things drawn from their own model: tiles wide and deep, and the block-out's height. */
const YARD_THINGS: Record<string, [number, number, number]> = {
  beehive: [1, 1, 1], "garden-plot": [3, 2, 0.3], "mat-rack": [2, 1, 1.9], baskets: [1, 1, 0.4], wheelbarrow: [1, 1, 0.7], "pane-crate": [1, 1, 0.7], "cargo-crates": [1, 1, 1.3],
};

function makePlace(kind: string, w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  if (kind === "falls") {
    // A stream over the north rim: a bright channel on the ground, and a sheet of water dropping away.
    const water = new THREE.MeshStandardMaterial({ color: "#7fd0f0", emissive: "#3aa0d0", emissiveIntensity: 0.35, transparent: true, opacity: 0.85, roughness: 0.2 });
    add(new THREE.BoxGeometry(w, 0.06, d + 0.6), water, 0, 0.04, 0.3);
    const sheet = add(new THREE.PlaneGeometry(w * 0.9, 12), water, 0, -6, -d / 2 - 0.6);
    sheet.material = water.clone();
    (sheet.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    const mist = glowSprite("#dff4ff", 4, 0.5);
    mist.position.set(0, -1.5, -d / 2 - 1);
    g.add(mist);
  } else if (kind === "skiff") {
    // Rook's skiff, moored just off the rim (west), with a mooring post.
    const hull = std("#6b4a2c");
    const boat = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, d + 1.2), hull);
    body.position.y = 0.1;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 4), hull);
    bow.rotation.x = -Math.PI / 2;
    bow.position.set(0, 0.1, -(d + 1.2) / 2 - 0.4);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.6), std("#efe6d0", { side: THREE.DoubleSide }));
    sail.position.set(0, 1.3, 0);
    sail.rotation.y = Math.PI / 2;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2), hull);
    mast.position.y = 1.1;
    boat.add(body, bow, mast, sail);
    boat.position.set(-1.6, -0.2, 0);
    g.add(boat);
    add(new THREE.CylinderGeometry(0.1, 0.12, 1.1), hull, 0, 0.55, 0);
  } else if (kind === "shrine") {
    // A small open shrine: a stone base, four pillars, a pointed roof, a light inside.
    const stone = std("#d8d0c0");
    add(new THREE.BoxGeometry(w, 0.3, d), stone, 0, 0.15, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.14, 0.16, 2.2), stone, sx * (w / 2 - 0.35), 1.4, sz * (d / 2 - 0.35));
    const roof = add(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.4, 4), std("#5a6e8a"), 0, 3.2, 0);
    roof.rotation.y = Math.PI / 4;
    const orb = glowSprite("#ffe0a0", 1.4);
    orb.position.y = 1.3;
    g.add(orb);
  } else if (kind === "stall") {
    // Orrin's stall: a table under an awning.
    const wood = std("#7a5434");
    add(new THREE.BoxGeometry(w, 0.1, d * 0.8), wood, 0, 0.8, 0);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.1, 1.9, 0.1), wood, sx * (w / 2 - 0.1), 0.95, -d * 0.35);
    add(new THREE.BoxGeometry(w + 0.3, 0.06, d + 0.3), std("#c75a4a"), 0, 1.9, 0);
    const pane = add(new THREE.BoxGeometry(0.3, 0.4, 0.05), new THREE.MeshBasicMaterial({ color: "#ffe6a0" }), 0.2, 1.05, 0);
    pane.castShadow = false;
  } else if (kind === "hesta-house") {
    // Her house: grey stone, a dark roof, the door to the south (toward her chair and the brazier). Always shut.
    const house = makeHouse(d, w, { wall: "#b8b2a6", roof: "#6a6474" });
    house.rotation.y = -Math.PI / 2;
    g.add(house);
  } else if (kind.endsWith("-house") && kind !== "hesta-house") {
    g.add(makeHouse(w, d));
  } else if (kind === "offering") {
    add(new THREE.BoxGeometry(w, 1, d * 0.8), std("#9a968c"), 0, 0.5, 0);
  } else if (kind === "mooring") {
    add(new THREE.BoxGeometry(w + 1, 0.15, 1.2), std("#8a6440"), 0.5, 0.4, 0);
  } else if (kind === "boat") {
    add(new THREE.BoxGeometry(w, 0.4, 1.1), std("#efe6d0"), 0, 0.2, 0);
  } else if (kind === "chair") {
    const wood = std("#6a4a30");
    add(new THREE.BoxGeometry(0.6, 0.08, 0.55), wood, 0, 0.5, 0);
    add(new THREE.BoxGeometry(0.6, 0.7, 0.08), wood, 0, 0.85, -0.25);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.5, 0.06), wood, sx * 0.25, 0.25, sz * 0.22);
  } else if (kind === "kindling") {
    // The great brazier of the Kindling ground: a wide stone bowl on a stepped base, and its fire.
    const stone = std("#8a7a6a");
    add(new THREE.CylinderGeometry(w / 2, w / 2 + 0.2, 0.5, 24), stone, 0, 0.25, 0);
    add(new THREE.CylinderGeometry(w / 2 - 0.6, w / 2 - 0.4, 0.5, 24), stone, 0, 0.75, 0);
    add(new THREE.CylinderGeometry(w / 2 - 0.2, w / 2 - 1.1, 0.9, 24, 1, true), std("#5e5048", { side: THREE.DoubleSide }), 0, 1.45, 0);
    const fire = glowSprite("#ff9a3a", w * 0.8, 0.7);
    fire.position.y = 2.2;
    g.add(fire);
    const core = glowSprite("#ffe0a0", w * 0.35, 0.8);
    core.position.y = 2;
    g.add(core);
  }
  return g;
}

/** A small hand lantern standing on the ground: a dark frame round a warm glow, with a ring handle. */
function makeLantern(): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: "#3b2a1c", roughness: 0.7 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.06, 8), frame);
  base.position.y = 0.03;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 8), frame);
  cap.position.y = 0.42;
  const glowMat = new THREE.MeshBasicMaterial({ color: "#ffc76a", transparent: true, opacity: 0.85 });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8), glowMat);
  glass.position.y = 0.21;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 16), frame);
  handle.position.y = 0.53;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: "#ffb24a", transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(1.1);
  halo.position.y = 0.22;
  const light = new THREE.PointLight("#ffb24a", 1.2, 3.5, 2);
  light.position.y = 0.3;
  for (const m of [base, cap, glass, handle]) m.castShadow = true;
  g.add(base, cap, glass, handle, halo, light);
  g.userData.glow = glowMat;
  return g;
}

function makeSteps(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#c9bda8", roughness: 0.85 });
  const rise = 0.22, run = 0.5, n = 14, w = 1.7;
  for (let i = 0; i < n; i++) {
    const h = (i + 1) * rise;
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, run), mat);
    step.position.set(0, h / 2, -i * run - run / 2);
    g.add(step);
  }
  return g;
}

/** A story character's model, at their height, lit flat-ish: the model's own colours glow a little. */
/** What a cast member is doing, for their animation. */
export type CastMove = "idle" | "walk" | "run" | "pull" | "push" | "snack";
/** The wayside fires' acts (StoryView.wayside.acts), and the clips that stand in for each until the cast's own are in. */
const WAYSIDE_ACTS: Record<string, string[]> = { holdbowl: ["holdbowl", "sit", "idle"], sitlap: ["sitlap", "sit", "idle"], stir: ["stir", "idle"], sit: ["sit", "idle"], sitground: ["sitground", "sit", "idle"], standup: ["standup", "idle"], gloveoff: ["gloveoff", "idle"], sunpull: ["sunpull", "pull"], gloveon: ["gloveon", "idle"], sitdown: ["sitdown", "sit", "idle"], stare: ["idle"], reach: ["reach", "pull"], sitreach: ["sitreach", "sit"], face: ["face", "idle"], lead: ["lead"], hide: ["hide", "crouch", "idle"], hold: ["hold", "idle"], hood: ["hood", "idle"] };
/** The cast's one-shots: played once and held on their last frame until the next act (the cast thread's sequence, 1 Dec). */
const ONE_SHOTS = new Set(["standup", "gloveoff", "gloveon", "sitdown", "reach", "sitreach", "hood"]);

/** The street game's "kick" clip (seconds): when the foot meets the ball, and how long it runs. */
const STREET_KICK = { foot: 0.28, sec: 0.6 };
/** How long Rook's "staffdown" runs before the bowl is in his hands (seconds; the cast thread's clip is 1.6). */
const ROOK_STAFF_DOWN = 1.6;
/**
 * The bowl held by the crew sat at dinner (the cast thread's camp-bowl.glb and "holdbowl" clip, 8 Dec, drafts): its size as a share of the
 * figure's height, where its middle sits from the bowl hand's wrist (shares of the height: his left, up, forward), and the build's steam.
 */
export const CAMP_BOWL = { on: 1, size: 0.09, off: [-0.055, 0.03, 0.01] as const, steam: { sec: 2.4, rise: 0.26, size: 0.1, k: 0.3 } };
/**
 * The clouds over the camp walks (the build's, for Ladi's eye): how high they hang (world units; the eye is well above them),
 * how fast they drift (tiles a second) and how much of the shadows' racing they take in the afternoon lapse, their colour by
 * night, and how solid they are by day and by night.
 */
export const CAMP_CLOUD = {
  h: 4, drift: 1.1, race: 0.8, night: "#07090d", dayK: 0.82, nightK: 0.7,
  /** How far they travel before coming round again (tiles), and the shadow under each: how far off to the side it falls, and how dark. */
  span: 68, shadow: { dx: 1.5, dz: 2, k: 0.3 },
  /** Over Rook a cloud goes see-through (Ladi, 7 Dec): how solid it stays there, how far past its edge it starts to thin (tiles), and how fast it changes (a second). */
  overRook: { k: 0.22, edge: 2.5, rate: 3 },
  /** Each cloud: where it starts (x across, z up and down the camp, from its middle), how wide it is (tiles), and how fast against the rest. */
  puffs: [[-30, -9, 13, 1], [-18, 5, 9, 1.25], [-5, -3, 15, 0.85], [8, 9, 10, 1.15], [19, -10, 12, 0.95], [28, 3, 8, 1.3]] as [number, number, number, number][],
};

/** One mixer per character: crossfades between its looping clips; push plays once, then back to idle. */
class CastAnim {
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private cur: CastMove | null = null;
  private last = 0;
  constructor(root: THREE.Object3D, anims: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(root);
    for (const c of anims) {
      const a = this.mixer.clipAction(c);
      if (c.name === "push" || ONE_SHOTS.has(c.name)) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      this.actions.set(c.name, a);
    }
    this.mixer.addEventListener("finished", () => {
      if (this.casting) {
        // Back to whatever she was doing: the next set() crossfades out of the cast.
        this.casting = false;
        this.cur = "cast" as CastMove;
      } else if (this.cur === "push") this.set("idle");
    });
  }
  private casting = false;
  /** A one-shot "cast" clip (Hesta's stone cast), over whatever is playing; false if the model has none. */
  cast() {
    const next = this.actions.get("cast");
    if (!next || this.casting) return !!next;
    const prev = this.cur ? this.actions.get(this.cur) : undefined;
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
    next.reset().play();
    if (prev && prev !== next) next.crossFadeFrom(prev, 0.12, false);
    this.casting = true;
    this.cur = "cast" as CastMove;
    return true;
  }
  has(move: string) {
    return this.actions.has(move);
  }
  /** A one-shot held on its last frame (Rook's knocked, getup), over whatever is playing, until release(); `fade` 0 cuts straight to it. */
  hold(move: string, timeScale = 1, fade = 0.1) {
    const next = this.actions.get(move);
    if (!next) return false;
    const prev = this.held ? this.actions.get(this.held) : this.cur ? this.actions.get(this.cur) : undefined;
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
    next.timeScale = timeScale;
    next.reset().play();
    if (prev && prev !== next) fade > 0 ? next.crossFadeFrom(prev, fade, false) : prev.stop();
    this.held = move;
    return true;
  }
  /** Back from a held one-shot: the next set() crossfades out of it. */
  release() {
    if (!this.held) return;
    this.cur = this.held as CastMove;
    this.held = null;
  }
  private held: string | null = null;
  /** How far into this clip she is, in seconds; null when it isn't the one playing. */
  at(move: string) {
    return this.cur === move && !this.casting ? (this.actions.get(move)?.time ?? null) : null;
  }
  /** A clip to stand in for idle (the boy's cower in the fight), or null for its own. */
  idleAs: string | null = null;
  /** Ask for a move; a push already playing finishes first. */
  set(move: CastMove) {
    if (this.casting || this.held) return;
    if (move === "idle" && this.idleAs && this.actions.has(this.idleAs)) move = this.idleAs as CastMove;
    if (move === this.cur || (this.cur === "push" && move === "idle")) return;
    const next = this.actions.get(move) ?? this.actions.get("idle");
    if (!next) return;
    const prev = this.cur ? this.actions.get(this.cur) : undefined;
    next.reset().play();
    if (prev && prev !== next) next.crossFadeFrom(prev, move === "push" ? 0.1 : 0.2, false);
    this.cur = move;
  }
  update(nowSec: number) {
    const dt = this.last ? Math.min(0.1, nowSec - this.last) : 0;
    this.last = nowSec;
    this.mixer.update(dt);
  }
}

function castBody(cast: string): THREE.Object3D | null {
  const model = models[cast];
  if (!model) return null;
  // Rigged models need their skeleton cloned with them.
  const body = cloneSkinned(model);
  body.scale.multiplyScalar(1.8 * (CAST_SCALE[cast] ?? 1));
  if (cast.endsWith("-sit")) body.userData.sitRig = true;
  const anims = clips[cast] ?? [];
  if (anims.length) body.userData.anim = new CastAnim(body, anims);
  body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mt) => {
      const c = mt.clone() as THREE.MeshStandardMaterial;
      if (c.map) {
        c.emissiveMap = c.map;
        c.emissive = new THREE.Color("#ffffff");
        c.emissiveIntensity = CAST_FLAT;
      }
      return c;
    });
    m.material = Array.isArray(m.material) ? mats : mats[0]!;
  });
  return body;
}

/** One caravan as drawn: its model, lantern glass and light, the pool it throws at night, and its camels' walk. */
/** How many riders a caravan shows. */
const CARAVAN_SEATS = 4;
type CaravanView = { root: THREE.Group; lamp: THREE.MeshStandardMaterial; canopy: THREE.MeshStandardMaterial | null; glow: THREE.PointLight | null; pool: THREE.Mesh; yaw: number; mixer: THREE.AnimationMixer | null; move: THREE.AnimationAction | null; idle: THREE.AnimationAction | null; moving: boolean; last: number; wheels: { node: THREE.Object3D; r: number }[]; at: THREE.Vector3 | null };

type Vec3 = [number, number, number];
/** One frame of a menu film: where the camera stands, and what is put in front of it. */
export interface FilmShot {
  pos: Vec3;
  look: Vec3;
  fov: number;
  light?: Pick<Theme, "sky" | "fog" | "clouds" | "hemi" | "sun" | "exposure" | "sunAt">;
  bloom?: number;
  fog?: number;
  /** How strongly the shrine's own brazier lights what stands round it. */
  fire?: number;
  /** The colour of the light on a lagoon's water, which the film's own lights don't reach. */
  water?: string;
  /** A round in play: its lamplighters and wisps stay in the picture, and the camera's places are counted from this tile. */
  live?: [number, number];
  /** Pulls of light, staff to wisp. A place given as an actor's number is the lantern on that actor's staff, wherever the clip has it. */
  beams?: { from: Vec3 | number; to: Vec3; color: string; wide: number }[];
  actors?: { model: string; at: Vec3; yaw: number; clip?: string; /** How far through the film (0 to 1): the clip plays a whole number of times in it. */ u: number; size?: number }[];
  glows?: { at: Vec3 | number; color: string; size?: number; core?: number; haze?: number; /** Seen through what is in front of it, like a flame through its lantern's glass. */ through?: boolean; scale?: number; power: number; reach?: number }[];
}
/** The middle of the lantern on a lamplighter's staff, in the staff bone's own space: it stays put there while the staff moves. */
function staffLantern(root: THREE.Object3D): { bone: THREE.Bone; at: THREE.Vector3 } | null {
  let found: { bone: THREE.Bone; at: THREE.Vector3 } | null = null;
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (found || !m.isSkinnedMesh) return;
    const k = m.skeleton.bones.findIndex((b) => b.name === "staff");
    if (k < 0) return;
    const { position, skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const own = new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[k]!, m.bindMatrix), pts: THREE.Vector3[] = [];
    for (let i = 0; i < position!.count; i++) {
      let w = 0;
      for (let c = 0; c < 4; c++) if (skinIndex!.getComponent(i, c) === k) w += skinWeight!.getComponent(i, c);
      if (w > 0.6) pts.push(new THREE.Vector3().fromBufferAttribute(position!, i).applyMatrix4(own));
    }
    if (pts.length < 10) return;
    // Along the staff's long side, the lantern is the thicker end.
    const size = new THREE.Box3().setFromPoints(pts).getSize(new THREE.Vector3());
    const ax = size.x > size.y && size.x > size.z ? "x" : size.y > size.z ? "y" : "z";
    pts.sort((a, b) => a[ax] - b[ax]);
    const lo = pts[0]![ax], hi = pts.at(-1)![ax], len = hi - lo;
    const ends = [pts.filter((q) => q[ax] < lo + len * 0.2), pts.filter((q) => q[ax] > hi - len * 0.2)].map((e) => new THREE.Box3().setFromPoints(e));
    const girth = (b: THREE.Box3) => { const d = b.getSize(new THREE.Vector3()); d[ax] = 0; return d.length(); };
    found = { bone: m.skeleton.bones[k]!, at: (girth(ends[0]!) > girth(ends[1]!) ? ends[0]! : ends[1]!).getCenter(new THREE.Vector3()) };
  });
  return found;
}
/** Models a film has asked for (they load once). */
const filmAsked = new Set<string>();
/** The skins' models already sent for: one loads only once somebody in the room wears it. */
const skinAsked = new Set<string>();
const FILM_SECONDS = 9;

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private shrineGroup = new THREE.Group();
  private shrineId = "";
  private distantPush = 0;
  /** Story boards: how far out the clouds go for a big board (and the Cove's tidal reach). The multiplayer maps use cloudClear. */
  private cloudPush = 0;
  /** How far out the sky's cloud puffs must keep so none lies on a wide island's ground. */
  private cloudClear = 0;
  private timeUniforms: { value: number }[] = [];
  private blowholes: Blowholes | null = null;
  /** Obstacles that stand up on high ground, not in a pit in it (quarry maps only), by tile. */
  private ledged: Set<number> | null = null;
  private vents: { plume: THREE.Mesh; core: THREE.MeshStandardMaterial }[] = [];
  private gates: { grille: THREE.Group; dx: number; dy: number; lift: number }[] = [];
  private gimmicks: Shrine["gimmicks"] = {};
  private plates: { glow: THREE.MeshStandardMaterial; q: string; i: number }[] = [];
  /** Ember Road's steam vents, in board tiles. */
  private steamAt: { x: number; y: number }[] = [];
  /** Ember Road's drawbridges and turntable spokes: each slab eases toward up or down. */
  private bridges: { slab: THREE.Object3D; ghost: THREE.MeshBasicMaterial | null; i: number; spoke: boolean; lift: number; wheel?: boolean }[] = [];
  /** The Great Wheel: its four spokes as one piece that swings an eighth of a turn at a time. */
  private wheel: THREE.Group | null = null;
  private bridgeLay: BridgeLayout | null = null;
  /** How far the view slides across a sunken pool's bed, in mask UV: its depth along the line of sight. */
  private poolShift = { value: new THREE.Vector2() };
  private boardSize = new THREE.Vector2(1, 1);
  private lamps: { glass: THREE.MeshStandardMaterial; halo: THREE.Sprite }[] = [];
  private lampLay: { lamp: number; tiles: number[] }[] = [];
  /** A town's modelled lantern bridges: each stands over its tiles while its lantern burns, and sinks away when it goes out. */
  private glowSpans: { obj: THREE.Object3D; tiles: number[]; lift: number }[] = [];
  private poolMats = new Map<Tile, THREE.ShaderMaterial>();
  private cracks = new Map<number, THREE.LineSegments>();
  private iceKey = "";
  private mists: THREE.Group[] = [];
  /** Sundial shadows: the pair cast now and the faint pair of where they fall next, how long each runs at each place, and where the swing has got to. */
  private shade: {
    group: THREE.Group;
    now: { pivot: THREE.Group; mat: THREE.MeshBasicMaterial; sides: THREE.Mesh[] };
    next: { pivot: THREE.Group; mat: THREE.MeshBasicMaterial; sides: THREE.Mesh[] };
    lens: [number, number][];
    ang: number;
    len: number[];
  } | null = null;
  /** The lantern stags, and the wood they run round. */
  private stagWood: StagWoodView | null = null;
  /** The broken star fort (the new Old Bastion), and until which tick each of its corners stays down. */
  private fort: BastionView | null = null;
  private fortOpen = new Map<string, number>();
  private mossRigs = new Map<number, THREE.Group>();
  private mossHp = new Map<number, { hp: number; hit: number }>();
  private mossBits: { obj: THREE.Mesh; v: THREE.Vector3; born: number }[] = [];
  private players = new Map<number, PlayerRig>();
  private watchers = new Map<string, THREE.Object3D>();
  /** Story run 1's steps off the island (see DrawState.steps). */
  private steps: THREE.Group | null = null;
  /** The pond's lantern (see DrawState.lantern). */
  private lantern: THREE.Group | null = null;
  private wisps = new Map<number, WispRig>();
  private wispGuild = new Map<number, number>();
  /** Pulls stopped at the bank (the laws of water), by wisp: when, by whom, and the water tile it met. */
  private stopFx = new Map<number, { at: number; player: number; x: number; y: number }>();
  private stopSnap: GameSnapshot | null = null;
  /** The brazier's fire, kept so a flame level (runs 6 and 7) can shrink and grow it. */
  private fireParts: FireParts = null;
  private fireAt = new THREE.Vector3();
  /** What shows of wisps and teleporters where a plant covers them. */
  private seeThrough = new SeeThrough(this.scene, WISP_GEO, GLOW);
  private wispLights: THREE.PointLight[] = [];
  /**
   * The same number of point lights in every frame (Dec 2026). three.js builds each lit material's shader for the exact
   * number of lights in the scene, so one light coming or going (a hidden player's glow, a lantern bug) made it rebuild
   * every lit shader on the map in a single frame: 21 of them two seconds into a Lighthouse Point round. Dark spare
   * lights make the count up to a budget that only grows, a few at a time, and starts again with each map.
   */
  private spareLights: THREE.PointLight[] = [];
  private lightBudget = 0;
  private evenLights() {
    let lit = 0;
    this.scene.traverseVisible((o) => {
      if ((o as THREE.PointLight).isPointLight && !o.userData.spare) lit++;
    });
    if (lit > this.lightBudget) this.lightBudget = Math.ceil((lit + 1) / 4) * 4;
    const spare = this.lightBudget - lit;
    while (this.spareLights.length < spare) {
      const l = new THREE.PointLight("#000000", 0, 1, 2);
      l.userData.spare = true;
      this.spareLights.push(l);
      this.scene.add(l);
    }
    this.spareLights.forEach((l, i) => (l.visible = i < spare));
  }
  private wispMid = new THREE.Vector3();
  /** Power-up effects on the map in 3D: flares, freeze, frozen orbs, solar, chain, tide, inertia. */
  private mapFx: MapFx | null = null;
  /** Fetcher lantern bugs: the model, a weak warm light, and where its lantern glass is. */
  private tokens = new Map<number, { root: THREE.Group; spin: THREE.Object3D | null; kind: PowerKind; glow: THREE.Sprite; fx: TokenFx }>();
  private lastTokenTime = 0;
  private bonfire: BonfireFx | null = null;
  /** Earth Wall boulders, by tile: when each rose, and when it started sinking (once gone). */
  private earthWalls = new Map<string, { root: THREE.Group; rock: THREE.Object3D; dust: THREE.Sprite; born: number; gone: number | null; seed: number }>();
  /** The brazier's own fire, put out in Bonfire (where it doesn't score). */
  private brazierFlames: THREE.Object3D[] = [];
  private bonfireTick = -1;
  /** Evil Eye offspring: the model, its mixer and clip, its eye's material, and where it was last tick. */
  private offspring = new Map<number, { root: THREE.Group; mixer: THREE.AnimationMixer; actions: Record<string, THREE.AnimationAction>; clip: string; eye: THREE.MeshStandardMaterial | null; face: number; leapUntil: number; lastTick: number; squat: number }>();
  /** Dark Harvest's fist, needle eye and cage, by the player wearing each. */
  private masks = new Map<number, MaskRig>();
  /** Dark Harvest: masks going into the light, and which downs (player and tick) have been started. */
  private putOuts: PutOut[] = [];
  private putOutSeen = new Set<string>();
  private bugs = new Map<number, { root: THREE.Group; body: THREE.Object3D | null; mixer: THREE.AnimationMixer | null; light: THREE.PointLight; core: THREE.Vector3; hang: THREE.Vector3; face: number; guild: number; carrying: boolean }>();
  private bugClock = 0;
  /** Bugs playing their burst clip, and the sparkle bursts they left. */
  private dyingBugs: { root: THREE.Group; mixer: THREE.AnimationMixer | null; left: number }[] = [];
  private bursts: BugBurst[] = [];
  private brazierLight = new THREE.PointLight("#ff9a4a", 60, 30, 1.6);
  private rim: THREE.LineSegments | null = null;
  private reach: THREE.LineLoop;
  /** The open walk's sight box (ROADWALK.see), drawn as the reach square is, and the dim glows of the lights asleep inside it. */
  private seeBox: THREE.LineLoop | null = null;
  /** The open walk's cover (Ladi, 31 Dec): the dark over everything past his box, but for Solenne's and Fen's light and the lights he has woken. */
  /** The open walk's lamplight (roadwalk-ground.ts). */
  private roadLamps: RoadLamps | null = null;
  private walkCover: { mesh: THREE.Mesh; tex: THREE.DataTexture; key: string; w: number; h: number } | null = null;

  private asleepGlows: THREE.Sprite[] = [];
  private cueGlows: THREE.Sprite[] = [];
  private cueRings: THREE.Mesh[] = [];
  private walkMark: THREE.Mesh;
  /** The camp walk: his place by the fire, a gold ring on the ground with a pointer bobbing over it (Ladi, 2 Dec). */
  private seatMark: THREE.Group;
  private brazierSlot = new THREE.Group();
  private propSlots: { kind: PropKind; group: THREE.Group; seed: number }[] = [];
  private low: boolean;
  /** Where the Performance setting draws Dark Harvest's gaze lens (PerfStep.lens). */
  private perfLens = { phone: false, desk: true };
  /** Lean because of the device itself (a phone, few cores), whatever the Performance slider says. */
  private baseLow: boolean;
  /** The Performance slider's cap on device pixels per CSS pixel. */
  private maxRatio = 2;
  /** Wildlife (src/client/wildlife.ts): off on the lower Performance steps. `wildSeen` is what each offspring and fist was doing last tick. */
  private wildOn = true;
  private wild: { life: Wildlife; key: string } | null = null;
  private wildSeen = new Map<string, number>();
  private floaters: { obj: THREE.Object3D; y: number; phase: number; drift: number }[] = [];
  private skyU = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color() },
    uSky: { value: new THREE.Color() },
    uHaze: { value: new THREE.Color() },
    uBelow: { value: new THREE.Color() },
    uStars: { value: 0 },
    uDisc: { value: 1 },
    uAurora: { value: 0 },
  };
  private cloudTint = { value: new THREE.Color("#ffffff") };
  /** Nightfall (the hill village): what is drawn for it, and how far into night the light has gone (0 day, 1 night). */
  /** Thornwood Maze: its thin hedges (in board order), teleport stones' glows, and the fists' rigs. */
  private maze: {
    hedges: MazeBush[];
    stones: THREE.Sprite[];
    fists: Map<number, { root: THREE.Group; mixer: THREE.AnimationMixer; actions: Record<string, THREE.AnimationAction>; clip: string; light: THREE.PointLight; face: number; until: number; state: string; then: string; reachAt: number; stillUntil: number }>;
  } | null = null;
  /** Slides: how high the ground stands at each slide tile. */
  private slideY = new Map<number, number>();
  /** The new Sundial Court draws its own ground, props and shadows. */
  private observatory: ObservatoryView | null = null;
  /** Cascade Falls' sluice gates, when this shrine has them. */
  private sluice: SluiceView | null = null;
  /** A shrine with sandbars: its lagoon, whose water rises and falls. */
  private lagoon: Lagoon | null = null;
  /** How far onto its cable each lamplighter on a lantern line is: 0 on the ground, 1 hanging, eased between. */
  private hang = new Map<number, number>();
  /** When the last frame was drawn, in seconds, for eases that should take the same time at any frame rate. */
  private lastFrame = 0;
  private mazeTime = 0;
  /** Jumps being drawn: the pale copy left behind, the flare at each end, and the ash off the spent lantern. */
  private ports: { born: number; last: number; along: (u: number, out?: THREE.Vector3) => THREE.Vector3; stream: THREE.Mesh; flares: THREE.Sprite[]; embers: { s: THREE.Sprite; off: THREE.Vector3; lag: number }[]; ash: { s: THREE.Sprite; v: THREE.Vector3 }[]; head: THREE.Sprite[]; sparks: { s: THREE.Sprite; u: number; seed: number; off: THREE.Vector3 }[] }[] = [];
  /** Thornwood's blocked sight: a dark sheet over what you can't see, and what it hid. */
  private shroud: { mesh: THREE.Mesh; tex: THREE.DataTexture; known: Uint8Array; now: Uint8Array; key: string; hid: THREE.Object3D[] } | null = null;
  /** Dark Harvest, as a mask sees it: the cross as a wall of blinding light, with nothing to be seen past it. */
  private glare: THREE.Mesh | null = null;
  /** Lighthouse Point's beam: the light on the ground everyone sees, and the wall of glare a mask sees. */
  /** The lit circle: its stones and the ground of its rush. */
  private circle: LitCircleView | null = null;
  private garden: GardenView | null = null;
  private mere: BrambleMere | null = null;
  private glade: GladeView | null = null;
  private castle: CastleView | null = null;
  private sweep: { ground: THREE.Mesh; glare: THREE.Mesh; roads: THREE.Group; bubbles: THREE.InstancedMesh } | null = null;
  /** Lighthouse Point: the lighthouse, the Ferry and its docks, each island's value over its brazier, and the nightshades. */
  /** Lighthouse Point: how high the Ferry's deck is over the water, for whoever rides it (it goes by which boat is drawn). */
  private ferryDeck = 0.85;
  private point: { all: THREE.Group; boat: THREE.Group; calls: FerryCall[]; lamp: THREE.Mesh; labels: { sp: THREE.Sprite; cv: HTMLCanvasElement; tex: THREE.CanvasTexture; key: string }[]; shades: Map<number, THREE.Sprite>; was: { x: number; y: number; tick: number } | null; at: { x: number; y: number } | null } | null = null;
  /** The glare is drawn by itself, over the finished frame: in the main scene its white would bloom across the whole screen. */
  private glareScene = new THREE.Scene();
  /** Where the viewer just jumped from: kept lit for a moment so they see their own afterimage. */
  private portLit: { x: number; y: number; until: number } | null = null;
  private village: {
    pools: { mesh: THREE.Mesh; post: number }[];
    gusts: { mesh: THREE.Mesh; flash: number }[];
    standers: Map<number, THREE.Sprite>;
    /** A rival standing in the viewer's own lamplight at night: the shade drawn over them. */
    shades: Map<number, THREE.Sprite>;
    /** The caravans on the outer road (stand-ins until the model arrives), each with its lantern and the light it throws at night. */
    caravans: CaravanView[];
    day: { hemi: number; sun: number; exposure: number };
  } | null = null;
  /** Dark Harvest: the Harvest Cart and its fire. */
  private harvest: { cart: THREE.Group; yaw: number; wheels: THREE.Object3D[]; embers: THREE.MeshStandardMaterial[]; at: THREE.Vector3 | null; arches: THREE.Group | null; marks: THREE.Mesh[]; leaps: THREE.Group[]; shapes: Map<MaskKind, THREE.Group[]>; rings: Map<number, THREE.Mesh> } | null = null;
  private nightK = 0;
  private hemi = new THREE.HemisphereLight("#cfe2ff", "#5a6a50", 1.15);
  private sun = new THREE.DirectionalLight("#fff1d6", 3.0);
  private distant = new THREE.Group();
  private theme: Theme = themeFor("");

  /** Where each wisp was last drawn, in tiles and height: on high ground and mid-climb it is not where a plain lerp puts it. */
  private wispDrawn = new Map<number, { x: number; y: number; h: number }>();

  /**
   * Harvest Cross's lantern lines as hung: each cable's run in tiles from its first post, how high it leaves its
   * posts, and how far it sags between them.
   */
  private cables: { ax: number; ay: number; ux: number; uy: number; top: number; sag: number }[] = [];

  /** How much fatter than its own thin rope a lantern line's cable is drawn, so it keeps its width on screen from far off. */
  private ropeGrow = { value: 0 };
  /**
   * Every seat on the lantern lines, waiting or ridden: where it hangs (x and z) and whether it is there (1 or 0). A
   * cable is not drawn where it would cross in front of a seat, and so across whoever sits in it. Waiting seats come
   * first, one for each of `parked`, then riders.
   */
  private ropeSeats = { value: Array.from({ length: ROPE_SEATS }, () => new THREE.Vector3()) };
  /** Along the ground, the way from the land to the camera. */
  private ropeToCam = { value: new THREE.Vector2(0, 1) };
  /**
   * The seats that wait by the lantern lines' posts. One is off its hook while a rider's own seat stands in for it.
   * When it is back, it swings round on its trolley if a rider came in on it (they left it facing the post), and a
   * new one runs out if the one that waited there was ridden away.
   */
  private parked: { im: THREE.InstancedMesh; at: ParkedSeat[] } | null = null;

  /** The lantern line that passes nearest tile (x, y): which of `cables` it is (-1 with none hung), and how far along it that spot is (0 at its first post, 1 at its second). */
  private cableNear(x: number, y: number) {
    let near = Infinity, line = -1, at = 0;
    this.cables.forEach((c, i) => {
      const t = Math.min(1, Math.max(0, ((x - c.ax) * c.ux + (y - c.ay) * c.uy) / (c.ux * c.ux + c.uy * c.uy || 1))), d = Math.hypot(x - c.ax - c.ux * t, y - c.ay - c.uy * t);
      if (d < near) (near = d), (line = i), (at = t);
    });
    return { line, at };
  }

  /** How high the cable hangs over tile (x, y), on the lantern line that passes nearest. */
  private cableOver(x: number, y: number) {
    const { line, at } = this.cableNear(x, y), c = this.cables[line];
    return c ? c.top - c.sag * Math.sin(Math.PI * at) : 0;
  }

  /** How high each lamplighter's feet were last drawn: up a hill, down in a hollow, on a wagon's floor, or hanging from a lantern line. */
  private feet = new Map<number, number>();

  /** The height of a player's feet as drawn, for the name laid over their head. */
  footY(id: number) {
    return this.feet.get(id) ?? 0;
  }

  /** The screen point of a wisp as drawn, for rings and tap targets laid over it. */
  wispScreen(id: number) {
    const w = this.wispDrawn.get(id);
    return w ? this.cam.toScreen(w.x + 0.5, w.y + 0.5, w.h) : null;
  }
  /** Whether a wisp is in the picture at all: false while the maze's or the night's dark, or a run, has it hidden. */
  wispShown = (id: number) => this.wisps.get(id)?.root.visible ?? true;

  constructor(readonly canvas: HTMLCanvasElement, readonly cam: Camera) {
    this.baseLow = cam.compact || (navigator.hardwareConcurrency ?? 8) <= 4;
    this.low = this.baseLow;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.low, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // For the camp gate's two halves (stepCampGate).
    this.renderer.localClippingEnabled = true;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.low;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.fog = new THREE.FogExp2("#9dbde8", 0.0028);
    this.scene.background = new THREE.Color("#8fb4e6");

    // Sky dome.
    this.timeUniforms.push(this.skyU.uTime);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(600, 32, 16),
      new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    // The dome travels with the camera, so zooming out over a big island never reaches its edge.
    sky.onBeforeRender = (_r, _s, cam) => sky.position.copy(cam.position);
    sky.frustumCulled = false;
    this.scene.add(sky);

    // Sea of cloud far below.
    const cloudU = { value: 0 };
    this.timeUniforms.push(cloudU);
    const clouds = new THREE.Mesh(
      new THREE.PlaneGeometry(1400, 1400),
      new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: CLOUD_FS, uniforms: { uTime: cloudU, uTint: this.cloudTint }, transparent: true, depthWrite: false, fog: false }),
    );
    clouds.rotation.x = -Math.PI / 2;
    clouds.position.y = -18;
    this.scene.add(clouds);

    // Distant sky islands are built with each shrine, in its palette.
    this.scene.add(this.distant);

    // Light: cool moonlight, warm brazier.
    this.scene.add(this.hemi);
    const moon = this.sun;
    moon.position.set(-16, 26, -22);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const sc = moon.shadow.camera;
    sc.left = sc.bottom = -20;
    sc.right = sc.top = 20;
    sc.near = 1;
    sc.far = 80;
    moon.shadow.bias = -0.0006;
    this.scene.add(moon);
    this.brazierLight.position.set(0, 2.6, 0);
    this.scene.add(this.brazierLight);

    this.scene.add(this.shrineGroup);

    this.reach = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineDashedMaterial({ color: "#fff3c4", dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0.35 }),
    );
    this.scene.add(this.reach);
    this.walkMark = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.36, 32),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7, depthWrite: false }),
    );
    this.walkMark.rotation.x = -Math.PI / 2;
    this.scene.add(this.walkMark);
    this.seatMark = new THREE.Group();
    const seatMat = new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0.9, depthWrite: false, depthTest: false });
    const seatRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.52, 40), seatMat);
    seatRing.rotation.x = -Math.PI / 2;
    seatRing.position.y = 0.06;
    const seatTip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 4), seatMat);
    seatTip.rotation.x = Math.PI;
    seatTip.name = "tip";
    for (const m of [seatRing, seatTip]) m.renderOrder = 20;
    this.seatMark.add(seatRing, seatTip);
    this.seatMark.visible = false;
    this.scene.add(this.seatMark);

    // Counted across all of a frame's passes (drawStats), so reset by hand before each frame.
    this.renderer.info.autoReset = false;
    // (With a stencil, which is how wisps and teleporters show through plants: see seeThrough.ts.)
    this.composer = new EffectComposer(this.renderer);
    this.composer.renderTarget1.stencilBuffer = this.composer.renderTarget2.stencilBuffer = true;
    this.composer.addPass(new RenderPass(this.scene, cam.three));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.45, 0.9);
    // Bloom blurs whatever is bright, and a broken pixel (NaN or infinite) blurs into a black block that covers the
    // screen. The step that picks out what glows drops such a pixel, so the worst it can do is stay one pixel.
    const glows = this.bloom.materialHighPassFilter;
    glows.fragmentShader = glows.fragmentShader.replace(
      "float v = luminance( texel.xyz );",
      "float v = luminance( texel.xyz );\n\t\t\tif ( isnan( v ) || isinf( v ) || ! ( v < 1.0e6 ) ) { texel = vec4( 0.0 ); v = 0.0; }",
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    modelWaiters.push(() => this.refreshProps());
  }

  /** Sky, fog, light and the distant islands for one island's theme. */
  private applyTheme(th: Theme) {
    this.theme = th;
    this.applyLight(th);
    this.buildDistantIslands(th);
  }

  /** A theme's light alone (sky, fog, the two lights, exposure): cheap enough to do every frame while a day passes. `puffs`: the far cloud puffs take its cloud colour too. */
  private applyLight(th: Pick<Theme, "sky" | "fog" | "clouds" | "hemi" | "sun" | "exposure" | "sunAt">, puffs = false) {
    const u = this.skyU;
    u.uZenith.value.set(th.sky.zenith);
    u.uSky.value.set(th.sky.sky);
    u.uHaze.value.set(th.sky.haze);
    u.uBelow.value.set(th.sky.below);
    u.uStars.value = th.sky.stars;
    u.uDisc.value = th.sky.disc ?? 1;
    u.uAurora.value = th.sky.aurora ?? 0;
    (this.scene.fog as THREE.FogExp2).color.set(th.fog);
    (this.scene.background as THREE.Color).set(th.sky.sky);
    this.cloudTint.value.set(th.clouds);
    this.hemi.color.set(th.hemi[0]);
    this.hemi.groundColor.set(th.hemi[1]);
    this.hemi.intensity = th.hemi[2];
    this.sun.color.set(th.sun[0]);
    this.sun.intensity = th.sun[1];
    // Where the sun stands: high in the north-west, unless the island has its own hour.
    this.sun.position.set(...(th.sunAt ?? ([-16, 26, -22] as [number, number, number])));
    // A low sun throws long shadows: its shadow camera takes in more ground.
    const sc = this.sun.shadow.camera, reach = th.sunAt ? 30 : 20;
    if (sc.right !== reach) (sc.left = sc.bottom = -reach), (sc.right = sc.top = reach), sc.updateProjectionMatrix();
    this.renderer.toneMappingExposure = th.exposure;
    this.dayLight = { hemi: th.hemi[2], sun: th.sun[1], exposure: th.exposure };
    if (puffs) for (const o of this.distant.children) if ((o as THREE.Sprite).isSprite) ((o as THREE.Sprite).material as THREE.SpriteMaterial).color.set(th.clouds);
  }

  private filmSet = new Map<string, { root: THREE.Object3D; mixer: THREE.AnimationMixer | null; clip: string }>();

  /** Film a shot for the menus (tools/menu-capture.cjs): the scene as last drawn, with its own actors and lights, seen from any point and in another light. */
  film(shot: FilmShot): boolean {
    if (shot.light) this.applyLight(shot.light, true);
    this.bloom.strength = shot.bloom ?? 0.55;
    if (shot.fog !== undefined) (this.scene.fog as THREE.FogExp2).density = shot.fog;
    // The markings that help a player aim mean nothing in a picture.
    this.reach.visible = this.walkMark.visible = false;
    if (this.rim) this.rim.visible = false;
    if (!shot.live) {
      for (const r of this.players.values()) r.root.visible = r.beam.visible = false;
      for (const w of this.wisps.values()) w.root.visible = false;
    }
    if (shot.fire !== undefined) this.brazierLight.intensity = shot.fire;
    if (shot.water) this.lagoon?.light.set(shot.water);
    let ready = true;
    const seen = new Set<string>();
    shot.actors?.forEach((a, i) => {
      const key = `actor${i}:${a.model}`;
      seen.add(key);
      let on = this.filmSet.get(key);
      if (!on) {
        if (!models[a.model]) {
          if (!filmAsked.has(a.model)) filmAsked.add(a.model), loadFigure(a.model);
          ready = false;
          return;
        }
        const root = cloneSkinned(models[a.model]!);
        root.scale.multiplyScalar(1.8 * (a.size ?? CAST_SCALE[a.model] ?? 1));
        root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) (m.frustumCulled = false), (m.castShadow = m.receiveShadow = true);
        });
        on = { root, mixer: clips[a.model]?.length ? new THREE.AnimationMixer(root) : null, clip: "" };
        this.scene.add(root);
        this.filmSet.set(key, on);
      }
      on.root.position.set(...a.at);
      on.root.rotation.y = a.yaw;
      const clip = clips[a.model]?.find((c) => c.name === a.clip);
      if (on.mixer && clip) {
        if (on.clip !== clip.name) on.mixer.stopAllAction(), on.mixer.clipAction(clip).play(), (on.clip = clip.name);
        on.mixer.setTime(((a.u * Math.max(1, Math.round(FILM_SECONDS / clip.duration))) % 1) * clip.duration);
      }
    });
    const place = (at: Vec3 | number): THREE.Vector3 => {
      if (typeof at !== "number") return new THREE.Vector3(...at);
      const root = this.filmSet.get(`actor${at}:${shot.actors?.[at]?.model}`)?.root, lamp = root && (root.userData.lantern ??= staffLantern(root)) as ReturnType<typeof staffLantern>;
      if (!root || !lamp) return new THREE.Vector3();
      root.updateMatrixWorld(true);
      return lamp.bone.localToWorld(lamp.at.clone());
    };
    shot.glows?.forEach((g, i) => {
      const key = `glow${i}:${g.color}:${g.size}:${g.core}:${g.haze}:${g.reach}`;
      seen.add(key);
      let on = this.filmSet.get(key);
      if (!on) {
        const root = new THREE.Group();
        if (g.size) root.add(glowSprite(g.color, g.size, g.haze ?? 0.4));
        if (g.core) {
          const core = new THREE.Mesh(new THREE.SphereGeometry(g.core, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(g.color).lerp(new THREE.Color("#fff"), 0.5).multiplyScalar(2.2), depthTest: !g.through, transparent: !!g.through }));
          if (g.through) core.renderOrder = 5;
          root.add(core);
        }
        root.add(new THREE.PointLight(g.color, 1, g.reach ?? 14, 1.7));
        on = { root, mixer: null, clip: "" };
        this.scene.add(root);
        this.filmSet.set(key, on);
      }
      on.root.position.copy(place(g.at));
      on.root.scale.setScalar(g.scale ?? 1);
      (on.root.children.at(-1) as THREE.PointLight).intensity = g.power;
    });
    shot.beams?.forEach((g, i) => {
      const key = `beam${i}:${g.color}`;
      seen.add(key);
      let on = this.filmSet.get(key);
      if (!on) {
        const mat = (k: number, o: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(g.color).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
        const rod = (r: number) => new THREE.CylinderGeometry(r, r * 0.5, 1, 12, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
        const root = new THREE.Group();
        root.add(new THREE.Mesh(rod(1), mat(1, 0.25)), new THREE.Mesh(rod(0.35), mat(3, 1)));
        on = { root, mixer: null, clip: "" };
        this.scene.add(root);
        this.filmSet.set(key, on);
      }
      const from = place(g.from), to = new THREE.Vector3(...g.to);
      on.root.position.copy(from);
      on.root.lookAt(to);
      on.root.scale.set(g.wide, g.wide, from.distanceTo(to));
    });
    for (const [k, v] of this.filmSet) v.root.visible = seen.has(k);
    const three = this.cam.three;
    three.fov = shot.fov;
    const b = this.cam.board, from = shot.live && b ? new THREE.Vector3(this.worldX(b, shot.live[0]), 0, this.worldZ(b, shot.live[1])) : new THREE.Vector3();
    three.position.set(...shot.pos).add(from);
    three.up.set(0, 1, 0);
    three.lookAt(from.add(new THREE.Vector3(...shot.look)));
    three.updateProjectionMatrix();
    three.updateMatrixWorld();
    this.composer.render();
    return ready;
  }

  private buildDistantIslands(th: Theme) {
    this.distant.clear();
    this.floaters = [];
    const fallU = { value: 0 };
    this.timeUniforms.push(fallU);
    if (th.grounded) return;
    const n = this.low ? 7 : 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.sin(i * 4.7) * 0.25;
      const r = 48 + ((i * 37) % 5) * 14 + this.distantPush;
      const size = 3 + ((i * 53) % 7) * 1.4;
      const isl = makeIsland({ rx: size, rz: size * (0.7 + ((i * 17) % 5) * 0.08), depth: size * 2.4, squareness: 2.2, seed: i * 13 + 5, segments: 64, rings: 24, lobes: 0.5, ledge: i % 3 === 0 ? size * 0.3 : 0, spires: this.low ? 1 : 3, grass: th.grass, soil: th.soil, rock: th.rock });
      const y = -6 + ((i * 29) % 9) * 2.2 - (r - 48) * 0.12;
      isl.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      isl.rotation.y = i;
      const trees = 1 + (i % 3);
      for (let t = 0; t < trees; t++) {
        const tree = th.scatter(size * 0.45, i * 7 + t);
        const ta = t * 2.1 + i;
        tree.position.set(Math.cos(ta) * size * 0.45, 0, Math.sin(ta) * size * 0.35);
        isl.add(tree);
      }
      if (i % 2 === 0) {
        const fall = makeWaterfall(size * 0.25, size * 3.5, fallU);
        fall.position.set(0, -0.05, size * 0.7);
        isl.add(fall);
      }
      this.distant.add(isl);
      this.floaters.push({ obj: isl, y, phase: i * 1.3, drift: 0.4 + (i % 3) * 0.2 });
    }
    // Soft cloud puffs drifting between the islands.
    for (let i = 0; i < (this.low ? 10 : 18); i++) {
      const a = (i / 18) * Math.PI * 2 + i;
      // Pushed out with the far islands on a big board, so no puff sits inside the island itself.
      const r = Math.max(30 + this.cloudPush, this.cloudClear) + ((i * 41) % 60);
      const c = makeCloud(16 + (i % 4) * 7, th.clouds, th.sky.stars ? 0.25 : 0.45);
      const y = -10 + ((i * 23) % 10);
      c.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      this.distant.add(c);
      this.floaters.push({ obj: c, y, phase: i, drift: 0.2 });
    }
  }

  /**
   * The Performance slider: how sharp to draw, whether the sun casts shadows, and whether shrines
   * are built lean. Going lean (or back) rebuilds the shrine on the next frame.
   */
  setPerf(p: PerfStep, w: number, h: number, dpr: number) {
    const low = this.baseLow || p.low;
    this.perfLens = p.lens;
    if (low !== this.low) {
      this.low = low;
      this.shrineId = "";
    }
    this.maxRatio = p.ratio;
    this.wildOn = p.wildlife;
    this.sun.castShadow = p.shadows && !this.baseLow;
    this.resize(w, h, dpr);
  }

  /** What the last frame cost to draw, for tools/ measurements. */
  drawStats() {
    let lights = 0;
    this.scene.traverse((o) => { if ((o as THREE.PointLight).isPointLight && o.visible) lights++; });
    return { triangles: this.renderer.info.render.triangles, calls: this.renderer.info.render.calls, lights };
  }

  /** True once the shrine last asked for is built (its models may still be arriving). */
  built(shrine: Shrine): boolean {
    return shrine.id + "~" + shrine.teams + "~" + (shrine.seed ?? 0) === this.shrineId;
  }

  resize(w: number, h: number, dpr: number) {
    const ratio = Math.min(dpr, this.low ? 1.5 : 2, this.maxRatio);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w * (this.low ? 0.5 : 1), h * (this.low ? 0.5 : 1));
  }

  /** A story place's own things: worn paths on the grass, a fence, a wash line between posts, a bench. */
  private addPlace(shrine: Shrine, b: Board) {
    const g = this.shrineGroup;
    // The worn path: soft discs of packed earth, textured in world space so overlaps never show.
    const pathTiles = shrine.paths ?? [];
    if (pathTiles.length) {
      const disc = new THREE.CircleGeometry(0.85, 14);
      const pos = disc.getAttribute("position"), idx = disc.getIndex()!;
      const verts: number[] = [], uvs: number[] = [], index: number[] = [];
      for (const [i, p] of pathTiles.entries()) {
        const cx = this.worldX(b, p.x) + Math.sin(i * 1.7) * 0.15, cz = this.worldZ(b, p.y) + Math.cos(i * 2.3) * 0.15;
        const base = verts.length / 3;
        for (let k = 0; k < pos.count; k++) {
          // The disc lies in x/y; on the ground y becomes -z.
          const x = cx + pos.getX(k), z = cz - pos.getY(k);
          verts.push(x, 0.02, z);
          uvs.push(x / 6, -z / 6);
        }
        for (let k = 0; k < idx.count; k += 3) index.push(base + idx.getX(k), base + idx.getX(k + 1), base + idx.getX(k + 2));
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(index);
      geo.computeVertexNormals();
      const map = tex(`textures/path-${shrine.id}.webp`, 1);
      const path = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 1, color: "#ffffff", polygonOffset: true, polygonOffsetFactor: -1 }));
      path.receiveShadow = true;
      g.add(path);
    }
    const wood = new THREE.MeshStandardMaterial({ color: "#7a5434", roughness: 0.85 });
    const props = shrine.props ?? [];
    const has = (x: number, y: number, kind: string) => props.some((q) => q.kind === kind && q.x === x && q.y === y);
    const box = (w: number, h: number, d: number, mat: THREE.Material, y = h / 2) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.y = y;
      m.castShadow = true;
      return m;
    };
    const LINE_H = 2.25;
    for (const p of props) {
      const wx = this.worldX(b, p.x), wz = this.worldZ(b, p.y);
      if (p.kind === "fence") {
        // One section a tile, along X; a run north to south turns it. A corner gets both.
        const ew = has(p.x - 1, p.y, "fence") || has(p.x + 1, p.y, "fence");
        const ns = has(p.x, p.y - 1, "fence") || has(p.x, p.y + 1, "fence");
        for (const rot of [...(ew || !ns ? [0] : []), ...(ns ? [Math.PI / 2] : [])]) {
          const f = new THREE.Group();
          f.add(box(0.12, 0.8, 0.12, wood), box(1, 0.08, 0.07, wood, 0.3), box(1, 0.08, 0.07, wood, 0.62));
          this.placeSlot("fence", f, wx, wz, rot);
        }
      } else if (p.kind === "post") {
        // A T-post, crossbar across the line; the lines run east to the next post on this row.
        const t = new THREE.Group();
        t.add(box(0.14, 2.4, 0.14, wood), box(0.1, 0.1, 1.5, wood, 2.3));
        this.placeSlot("washpost", t, wx, wz, Math.PI / 2);
        const other = props.find((q) => q.kind === "post" && q.y === p.y && q.x > p.x);
        if (!other) continue;
        const len = other.x - p.x;
        // A baby's things (Mele's, on Sefa's line): half size, cream, pale pink and pale blue.
        const small = shrine.smallWash?.includes(`${p.x},${p.y}`) ?? false;
        const cloths = small ? ["#f6efdc", "#f3d3d8", "#d3e4f3"] : ["#e8d7b0", "#9fc4e8", "#e8a0a0", "#f4f0e6"];
        const cw = small ? 0.3 : 0.55, ch = small ? 0.36 : 0.7;
        for (const side of [-1, 1]) {
          const line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), new THREE.MeshStandardMaterial({ color: "#eee6d6" }));
          line.rotation.z = Math.PI / 2;
          line.position.set(wx + len / 2, LINE_H, wz + side * 0.66);
          g.add(line);
          // Small things hang closer together.
          for (let k = small ? 0.5 : 1; k < len; k += small ? 0.5 : 1) {
            if (!small && (k + (side > 0 ? 1 : 0)) % 2) continue;
            if (small && (Math.round(k * 2) + (side > 0 ? 1 : 0)) % 3 === 0) continue;
            const cloth = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), new THREE.MeshStandardMaterial({ color: cloths[((small ? Math.round(k * 2) : k) + side + 4) % cloths.length], side: THREE.DoubleSide, roughness: 1 }));
            cloth.position.set(wx + k, LINE_H - ch / 2 - 0.02, wz + side * 0.66);
            cloth.castShadow = true;
            g.add(cloth);
          }
        }
      } else if (p.kind === "bench") {
        if (has(p.x - 1, p.y, "bench")) continue;
        const long = has(p.x + 1, p.y, "bench") ? 2 : 1;
        // The model's back is on -Z, so it faces south: toward the Willing Girl if she's just south
        // of it; otherwise turned round to look north over the water.
        const bench = new THREE.Group();
        bench.add(box(long * 0.95, 0.08, 0.45, wood, 0.45), box(long * 0.95, 0.4, 0.06, wood, 0.7));
        bench.children[1]!.position.z = -0.2;
        const facesStatue = props.some((q) => q.kind === "statue" && q.y > p.y && q.y - p.y <= 5 && Math.abs(q.x - p.x) <= 2);
        this.placeSlot("bench", bench, wx + (long - 1) / 2, wz, shrine.turns?.[`${p.x},${p.y}`] ?? (facesStatue ? 0 : Math.PI));
      } else if (p.kind === "statue") {
        // The Willing Girl, facing south out to the sky. Her ribbons and flowers come with the walks.
        const st = new THREE.Group();
        st.add(box(1.1, 0.9, 1.1, new THREE.MeshStandardMaterial({ color: "#b9b2a4", roughness: 1 })));
        const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.1, 10), new THREE.MeshStandardMaterial({ color: "#c8c0b0", roughness: 1 }));
        fig.position.y = 1.95;
        st.add(fig);
        this.statueSlot = this.placeSlot("willing-girl", st, wx, wz, shrine.turns?.statue ?? 0);
        this.flowers = this.placeSlot("statue-flowers", box(0.5, 0.3, 0.4, new THREE.MeshStandardMaterial({ color: "#e8d27a", roughness: 1 })), wx, wz + 0.85);
        this.flowers.visible = false;
        this.statueWalk = -1;
      } else if (p.kind === "path-lamp") {
        const post = new THREE.Group();
        post.add(box(0.14, 2.4, 0.14, wood, 0), box(0.3, 0.4, 0.3, new THREE.MeshStandardMaterial({ color: "#d9c88a", roughness: 1 }), 2));
        const turn = shrine.turns?.[`${p.x},${p.y}`] ?? 0;
        const slot = this.placeSlot("path-lamp", post, wx, wz, turn);
        // Its glow: a soft light where the lantern hangs (the model's +X), on when the lamp is lit.
        const glow = glowSprite("#ffb65a", 1.5, 0);
        glow.position.set(wx + Math.cos(turn) * 0.42, 2.05, wz - Math.sin(turn) * 0.42);
        g.add(glow);
        // And a small bright flame just over the lantern's cap, so it reads from above (the glass is upright).
        const core = glowSprite("#ffe2a0", 0.55, 0);
        core.position.set(glow.position.x, 2.7, glow.position.z);
        g.add(core);
        this.pathLamps.push({ slot, glow, core, mats: [], state: "off", seed: p.x * 7.3 + p.y * 3.1 });
      } else if (p.kind === "ladder") {
        // Leaning on the lamp post beside it (toward the model's +X).
        const turn = shrine.turns?.[`${p.x},${p.y}`] ?? 0;
        this.placeSlot("jarek-ladder", box(0.5, 2.2, 0.12, wood), wx + Math.cos(turn) * 0.45, wz - Math.sin(turn) * 0.45, turn);
      } else if (p.kind === "streamer" || p.kind === "streamer-blue") {
        // A pole with a long cloth flying east in the wind (a block-out until the maps thread draws one).
        const pole = box(0.1, 3.2, 0.1, wood);
        pole.position.x = wx;
        pole.position.z = wz;
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.5, 8, 1), new THREE.MeshStandardMaterial({ color: p.kind === "streamer" ? "#8e5ae0" : "#3f7fe0", emissive: p.kind === "streamer" ? "#3a1f70" : "#16356e", side: THREE.DoubleSide, roughness: 1 }));
        cloth.position.set(wx + 1, 2.95, wz);
        cloth.castShadow = true;
        g.add(pole, cloth);
        this.streamers.push({ cloth, seed: p.x * 1.7 + p.y * 2.3 });
      } else if (p.kind === "wind-vane") {
        this.placeSlot("wind-vane", box(0.2, 3, 0.2, wood), wx, wz);
      } else if (p.kind === "bent-tree") {
        // Blown east: the trunk stands on its tile, the crown streams off to +X.
        this.placeSlot("bent-tree", box(0.3, 3.4, 0.3, wood), wx + 0.8, wz);
      } else if (p.kind === "referee-stand") {
        // Lumi's box, cloth side north to the race; whoever stands on its tile stands on the top step.
        this.placeSlot("referee-stand", box(1.4, 0.68, 1.1, wood), wx, wz);
        this.perch = { x: p.x, y: p.y, h: 0.68 };
      } else if (p.kind === "lookout") {
        this.placeSlot("lookout-post", box(0.2, 1.9, 0.2, wood), wx, wz);
      } else if (p.kind === "rail") {
        if (has(p.x - 1, p.y, "rail")) continue;
        const two = has(p.x + 1, p.y, "rail");
        this.placeSlot("landing-rail", box(two ? 2 : 1, 1, 0.12, wood), wx + (two ? 0.5 : 0), wz);
      } else if (YARD_THINGS[p.kind]) {
        // One model for its whole block of tiles, placed from the top-left one.
        if (has(p.x - 1, p.y, p.kind) || has(p.x, p.y - 1, p.kind)) continue;
        const [w, d, h] = YARD_THINGS[p.kind]!;
        this.placeSlot(p.kind, box(w * 0.9, h, d * 0.8, wood), wx + (w - 1) / 2, wz + (d - 1) / 2, shrine.turns?.[`${p.x},${p.y}`] ?? 0);
      } else if (p.kind === "barrel") {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.9, 12), wood);
        m.position.y = 0.45;
        m.castShadow = true;
        this.placeSlot("barrel", m, wx, wz);
      } else if (p.kind === "woodpile") {
        this.placeSlot("woodpile", box(0.9, 0.9, 0.9, wood), wx, wz);
      } else if (p.kind === "shrine-wall") {
        // Two tiles a section, end to end along the run; a north-south run turns them.
        const ns = has(p.x, p.y - 1, "shrine-wall") || has(p.x, p.y + 1, "shrine-wall");
        const run = props.filter((q) => q.kind === "shrine-wall" && (ns ? q.x === p.x : q.y === p.y)).map((q) => (ns ? q.y : q.x));
        const k = (ns ? p.y : p.x) - Math.min(...run);
        if (k % 2) continue;
        const two = has(p.x + (ns ? 0 : 1), p.y + (ns ? 1 : 0), "shrine-wall");
        const stone = new THREE.MeshStandardMaterial({ color: "#c9a878", roughness: 1 });
        this.placeSlot("shrine-wall", box(2, 1.3, 0.8, stone), wx + (!ns && two ? 0.5 : 0), wz + (ns && two ? 0.5 : 0), ns ? Math.PI / 2 : 0);
      } else if (p.kind === "tree") {
        const t = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.6, 8), wood);
        trunk.position.y = 0.8;
        const crown = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 10), new THREE.MeshStandardMaterial({ color: "#5f8f45", roughness: 1 }));
        crown.position.y = 2.3;
        t.add(trunk, crown);
        t.traverse((o) => ((o as THREE.Mesh).castShadow = true));
        this.placeSlot("shade-tree", t, wx, wz);
      } else if (p.kind === "lamp") {
        this.placeSlot("lamp-pedestal", box(0.6, 1.3, 0.6, new THREE.MeshStandardMaterial({ color: "#b9b2a4", roughness: 1 })), wx, wz);
      } else if (p.kind === "basin") {
        // Turned so the spout pours toward the path, west.
        this.placeSlot("spout-basin", box(1.1, 0.5, 1.1, new THREE.MeshStandardMaterial({ color: "#a9a296", roughness: 1 })), wx, wz, Math.PI);
      } else if (p.kind === "flowerbed") {
        const bed = new THREE.Group();
        bed.add(box(0.95, 0.35, 0.95, wood), box(0.85, 0.2, 0.85, new THREE.MeshStandardMaterial({ color: "#6f9fd8", roughness: 1 }), 0.45));
        this.placeSlot("flowerbed", bed, wx, wz);
      }
    }
    this.fillHouse();
    // Ground that isn't grass: the landing's planks, the terrace's flags.
    const planks = new THREE.MeshStandardMaterial({ color: "#8a6440", roughness: 0.9 });
    const flags = new THREE.MeshStandardMaterial({ color: "#b9b2a4", roughness: 0.95 });
    // The landing's planks are one place: the maps thread's landing, sunk so its deck is a low step.
    const deck = new THREE.Group();
    const decks = (shrine.ground ?? []).filter((q) => q.kind !== "terrace");
    // Run 5's road and paving are wayside-ground.ts's (the maps thread's dressing), not flag tiles.
    for (const q of shrine.id === RUN5.shrine || shrine.id === RUN6.shrine || shrine.id === BORDER.shrine ? [] : (shrine.ground ?? [])) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.98, q.kind === "terrace" ? 0.12 : 0.08, 0.98), q.kind === "terrace" ? flags : planks);
      tile.position.set(this.worldX(b, q.x), q.kind === "terrace" ? 0.06 : 0.04, this.worldZ(b, q.y));
      tile.receiveShadow = true;
      (q.kind === "terrace" ? g : deck).add(tile);
    }
    // The great brazier stands on the Kindling ground's flags, not on a square of grass.
    if ((shrine.ground ?? []).some((q) => q.kind === "terrace"))
      for (const p of props) {
        if (p.kind !== "kindling") continue;
        const tile = new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 1), flags);
        tile.position.set(this.worldX(b, p.x), 0.06, this.worldZ(b, p.y));
        tile.receiveShadow = true;
        g.add(tile);
      }
    if (decks.length) {
      const xs = decks.map((q) => q.x), ys = decks.map((q) => q.y);
      const cx = this.worldX(b, (Math.min(...xs) + Math.max(...xs)) / 2), cz = this.worldZ(b, (Math.min(...ys) + Math.max(...ys)) / 2);
      deck.position.set(-cx, 0, -cz);
      const holder = new THREE.Group();
      holder.add(deck);
      // The maps thread's 5x3 landing, long axis east to west, turned so its lamp stands at the water end.
      // (Kite Fell's runs east: turned the other way, its post at the east end.)
      const lt = shrine.turns?.landing ?? Math.PI, ls = lt === 0 ? -1 : 1;
      this.placeSlot("landing", holder, cx, cz, lt, -1);
      // Its lantern, on the post at the water end, burns with the path lamps (the last of them, for a walk's guttering or dead list).
      const glow = glowSprite("#ffb65a", 1.5, 0), core = glowSprite("#ffe2a0", 0.55, 0);
      glow.position.set(cx - 2.2 * ls, 1.95, cz - 1.25 * ls);
      this.landingPost = new THREE.Vector3(cx - 2.0 * ls, 0.95, cz - 0.72 * ls);
      core.position.set(cx - 2.2 * ls, 2.25, cz - 1.25 * ls);
      g.add(glow, core);
      const lit = new THREE.Group();
      lit.userData.filled = true;
      this.pathLamps.push({ slot: lit, glow, core, mats: [], state: "off", seed: 5.5 });
    }
    // The bigger places, one block each (placeholders until the maps thread draws them).
    const boxes = new Map<string, { x0: number; y0: number; x1: number; y1: number }>();
    for (const p of props) {
      if (YARD.has(p.kind)) continue;
      const bx = boxes.get(p.kind) ?? { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
      boxes.set(p.kind, { x0: Math.min(bx.x0, p.x), y0: Math.min(bx.y0, p.y), x1: Math.max(bx.x1, p.x), y1: Math.max(bx.y1, p.y) });
    }
    for (const [kind, bx] of boxes) {
      const w = bx.x1 - bx.x0 + 1, d = bx.y1 - bx.y0 + 1;
      const obj = makePlace(kind, w, d);
      const at = [this.worldX(b, bx.x0 + (w - 1) / 2), this.worldZ(b, bx.y0 + (d - 1) / 2)] as const;
      // Drawn ones: the maps thread's model in a slot, the block-out until it loads.
      if (kind === "kindling") {
        const light = new THREE.PointLight("#ff9a3a", 3, 14, 1.6);
        light.position.set(at[0], 2.5, at[1]);
        g.add(light);
      }
      if (kind === "skiff" && !this.landingPost) {
        // Its mooring post stays on the edge; the boat lies west of it. (At a landing it ties to the lamp post.)
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 8), new THREE.MeshStandardMaterial({ color: "#6b4a2e", roughness: 0.9 }));
        post.position.set(at[0] + 0.3, 0.55, at[1]);
        post.castShadow = true;
        g.add(post);
      }
      // A wide falls (the horseshoe's whole north mouth): the lake pours off the lip as one curtain.
      if (kind === "falls" && w > 4) {
        this.addCurtain(props.filter((q) => q.kind === "falls"), b, shrine.coast);
        continue;
      }
      const drawn = PLACE_OF[kind];
      if (drawn) {
        const slot = this.placeSlot(drawn.model, obj, at[0] + (drawn.dx ?? 0), at[1], shrine.turns?.[kind] ?? drawn.rot ?? 0, drawn.y ?? 0);
        slot.userData.place = kind;
        if (kind === "skiff") this.moor(slot, this.landingPost ?? new THREE.Vector3(at[0] + 0.3, 0.9, at[1]));
        continue;
      }
      obj.position.set(at[0], 0, at[1]);
      g.add(obj);
    }
    // The guide rope from the mooring out to the Offering stone, just over the water.
    const moor = boxes.get("mooring"), stone = boxes.get("offering");
    if (moor && stone) {
      const a = new THREE.Vector3(this.worldX(b, moor.x1) + 1, 0.35, this.worldZ(b, moor.y0));
      const z = new THREE.Vector3(this.worldX(b, (stone.x0 + stone.x1) / 2), 0.35, this.worldZ(b, stone.y1) + 0.6);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, a.distanceTo(z), 5), new THREE.MeshStandardMaterial({ color: "#d9c79a", roughness: 1 }));
      rope.position.copy(a).lerp(z, 0.5);
      rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), z.clone().sub(a).normalize());
      g.add(rope);
    }
    this.fillHouse();
  }

  /**
   * The horseshoe's falls: the lake speeds up, tips over the north rim as white water, and
   * mist boils up from beyond the brink. (The game looks north, so the drop itself is out of
   * sight behind the island: what shows is the water going over.)
   */
  private addCurtain(tiles: { x: number; y: number }[], b: Board, coast: ((dx: number, dy: number) => number) | null) {
    const g = this.shrineGroup;
    const byX = new Map<number, number>();
    for (const t of tiles) byX.set(t.x, Math.min(byX.get(t.x) ?? Infinity, t.y));
    const xs = [...byX.keys()].sort((p, q) => p - q);
    // The lip: just past the island's drawn edge, north of each column (and of both ends).
    const rimZ = (wx: number, wz: number) => {
      let z = wz;
      if (coast) while (coast(wx, z) < 0.5 && wz - z < 4) z -= 0.1;
      else z -= 1;
      return z;
    };
    const from: { x: number; z: number }[] = [], lip: { x: number; z: number }[] = [];
    const cols = [xs[0]! - 0.5, ...xs, xs[xs.length - 1]! + 0.5];
    for (const cx of cols) {
      const x = this.worldX(b, cx), z = this.worldZ(b, byX.get(Math.round(Math.min(Math.max(cx, xs[0]!), xs[xs.length - 1]!)))!);
      from.push({ x, z: z + 1.2 });
      lip.push({ x, z: rimZ(x, z) });
    }
    const fallU = { value: 0 };
    this.timeUniforms.push(fallU);
    const curtain = makeCurtain(from, lip, { x: 0, z: -1 }, fallU);
    curtain.position.y = 0.045;
    curtain.renderOrder = 2;
    g.add(curtain);
    const midX = (lip[0]!.x + lip[lip.length - 1]!.x) / 2;
    const midZ = Math.min(...lip.map((p) => p.z));
    const width = lip[lip.length - 1]!.x - lip[0]!.x;
    // Mist boiling up from beyond the brink: thick low down, thinning as it rises.
    const puffs = Math.max(3, Math.round(width / 3));
    for (let k = 0; k < puffs; k++) {
      const x = midX + ((k + 0.5) / puffs - 0.5) * width * 1.1;
      const low = makeCloud(6.5, "#ffffff", 0.3);
      low.position.set(x, -5.5, midZ - 9.5 - (k % 2) * 0.8);
      const high = makeCloud(5, "#ffffff", 0.12);
      high.position.set(x + 0.8, -1.5 + (k % 3) * 0.6, midZ - 11);
      g.add(low, high);
    }
  }

  /**
   * A desert town (Six Hearths): sand with flagstone lanes, mud-brick walls along them, houses and
   * palms in the walled town at the middle and dunes, rock and ruins out in the sand, a pool of light
   * for each hearth and lamp post, and the lanes the sand gusts blow down.
   */
  /**
   * Thornwood Maze: the old hedges as one clipped wall with a bushy top, the thin hedges that can be
   * cut, slides as steep bare ground, and the teleport stones.
   */
  private addMaze(b: Board, shrine: Shrine, g: THREE.Group) {
    const W = b.width;
    loadFist();
    const leaf = hedgeTexture();
    const TALL = 1.9;
    const walls: number[] = [];
    // Hedges that change in a round are drawn one by one below, not as part of the standing maze.
    const plan = mazePlan(shrine);
    const shifting = new Set(plan.filter((h) => h.kind !== "thin").flatMap((h) => h.tiles));
    b.tiles.forEach((t, i) => {
      if (t !== Tile.Wall || shifting.has(i)) return;
      // Only hedge within two tiles of somewhere to walk: the board's rim stays thin.
      const x = i % W, y = Math.floor(i / W);
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++)
        for (let dx = -2; dx <= 2 && !near; dx++) if (b.inside(pt(x + dx, y + dy)) && b.passable(pt(x + dx, y + dy), Mover.Walker)) near = true;
      if (near) walls.push(i);
    });
    const box = new THREE.BoxGeometry(1, TALL, 1);
    box.translate(0, TALL / 2, 0);
    const body = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: leaf, roughness: 1 }), walls.length);
    const tuft = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.62, 0), new THREE.MeshStandardMaterial({ map: leaf, roughness: 1, flatShading: true }), walls.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
    walls.forEach((i, n) => {
      const x = i % W, y = Math.floor(i / W), wx = this.worldX(b, x), wz = this.worldZ(b, y);
      m.makeTranslation(wx, 0, wz);
      body.setMatrixAt(n, m);
      const shade = 0.78 + hash(i, 5) * 0.34;
      body.setColorAt(n, col.setRGB(shade, shade, shade * 0.95));
      q.setFromEuler(new THREE.Euler(hash(i, 1) * 3, hash(i, 2) * 3, hash(i, 3) * 3));
      p.set(wx + (hash(i, 4) - 0.5) * 0.3, TALL - 0.08 + hash(i, 6) * 0.14, wz + (hash(i, 8) - 0.5) * 0.3);
      m.compose(p, q, s.set(1, 0.5 + hash(i, 9) * 0.25, 1));
      tuft.setMatrixAt(n, m);
      tuft.setColorAt(n, col.setRGB(shade * 1.08, shade * 1.12, shade));
    });
    body.castShadow = body.receiveShadow = tuft.castShadow = true;
    g.add(asPlant(body), asPlant(tuft));

    // Slides first, so everything after stands at the right height: steep bare ground from the height down to the lane, two tiles long.
    const scree = new THREE.MeshStandardMaterial({ color: "#8a7350", roughness: 1, side: THREE.DoubleSide });
    const rut = new THREE.MeshStandardMaterial({ color: "#5d4a30", roughness: 1 });
    b.tiles.forEach((t, i) => {
      const d = slideDir(t);
      if (!d) return;
      const x = i % W, y = Math.floor(i / W);
      const k = slideDir(b.tile(pt(x - d[0], y - d[1]))) ? 1 : 0;
      const top = HIGH_Y * (1 - k / 2), foot = HIGH_Y * (1 - (k + 1) / 2);
      this.slideY.set(i, (top + foot) / 2);
      const wx = this.worldX(b, x), wz = this.worldZ(b, y);
      // The tile's four corners, the uphill pair at `top` and the downhill pair at `foot`.
      const c = (ax: number, az: number) => [wx + ax * 0.5, (ax * d[0] + az * d[1] < 0 ? top : foot) + 0.02, wz + az * 0.5];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute([...c(-1, -1), ...c(1, -1), ...c(1, 1), ...c(-1, 1)], 3));
      geo.setIndex([0, 2, 1, 0, 3, 2]);
      geo.computeVertexNormals();
      const ramp = new THREE.Mesh(geo, scree);
      ramp.receiveShadow = true;
      g.add(ramp);
      // A couple of loose stones, so it reads as ground that has slipped.
      for (let r = 0; r < 2; r++) {
        const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1 + hash(i, 40 + r) * 0.08, 0), rut);
        const ox = hash(i, 50 + r) - 0.5, oz = hash(i, 60 + r) - 0.5;
        const along = ox * d[0] + oz * d[1];
        stone.position.set(wx + ox * 0.8, (top + foot) / 2 - along * (top - foot) + 0.06, wz + oz * 0.8);
        g.add(stone);
      }
    });

    // The hedges that change, in the rules' own order (mazePlan). A thin hedge is paler, lower and in
    // flower. A fire hedge flowers ember-orange: it stands open while the fire is at its hearth. A hedge
    // gate is a clipped arch in violet flower that opens and shuts on a beat. An old hedge looks like
    // any other until the growing season reaches it, and then it thins.
    const hedges: MazeBush[] = [];
    const leafy = (color: string) => new THREE.MeshStandardMaterial({ map: leaf, color, roughness: 1 });
    const flower = (color: string, glow: string) => new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: 0.7 });
    const looks = {
      thin: { bush: leafy("#c8f08a"), bloom: flower("#fff2b8", "#ffe9a0"), tall: 1.35 },
      old: { bush: leafy("#c8f08a"), bloom: flower("#fff2b8", "#ffe9a0"), tall: 1.35 },
      fire: { bush: leafy("#d9c27a"), bloom: flower("#ffb060", "#ff7a20"), tall: 1.5 },
      gate: { bush: leafy("#9fc7a8"), bloom: flower("#d9c4ff", "#a98bff"), tall: 1.7 },
    };
    const solidMat = new THREE.MeshStandardMaterial({ map: leaf, color: "#d8d8d0", roughness: 1 });
    for (const h of plan) {
      const look = looks[h.kind], group = new THREE.Group(), thin = new THREE.Group();
      group.add(thin);
      let solid: THREE.Group | null = null;
      if (h.kind === "old") {
        solid = new THREE.Group();
        group.add(solid);
        thin.visible = false;
      }
      for (const k of h.tiles) {
        const x = k % W, y = Math.floor(k / W), wx = this.worldX(b, x), wz = this.worldZ(b, y);
        const bush = new THREE.Mesh(new THREE.BoxGeometry(0.96, look.tall, 0.96), look.bush);
        bush.position.set(wx, look.tall / 2, wz);
        bush.castShadow = true;
        thin.add(bush);
        for (let f = 0; f < (h.kind === "thin" || h.kind === "old" ? 2 : 3); f++) {
          const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), look.bloom);
          fl.position.set(wx + (hash(k, 20 + f) - 0.5) * 0.8, look.tall + 0.03, wz + (hash(k, 30 + f) - 0.5) * 0.8);
          thin.add(fl);
        }
        if (solid) {
          const full = new THREE.Mesh(box, solidMat);
          full.position.set(wx, 0, wz);
          full.castShadow = full.receiveShadow = true;
          solid.add(full);
        }
      }
      g.add(asPlant(group));
      hedges.push({ group, thin, solid, k: 1, cells: h.tiles, kind: h.kind });
    }

    // Teleport stones: a ring of small standing stones round a pool of light.
    const stones: THREE.Sprite[] = [];
    const rock = new THREE.MeshStandardMaterial({ color: "#7f8f8a", roughness: 0.9 });
    for (const [ax, ay, bx, by] of shrine.gimmicks.stones ?? [])
      for (const [x, y] of [[ax!, ay!], [bx!, by!]]) {
        const up = (dx: number, dy: number) => (b.tile(pt(x! + dx, y! + dy)) === Tile.High ? HIGH_Y : 0);
        const wx = this.worldX(b, x!), wz = this.worldZ(b, y!), gy = Math.max(up(1, 0), up(-1, 0), up(0, 1), up(0, -1));
        this.slideY.set(y! * W + x!, gy);
        const ring = asHideable(new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.12), rock, 5)), one = new THREE.Object3D();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + 0.3;
          one.position.set(wx + Math.cos(a) * 0.62, gy + 0.3, wz + Math.sin(a) * 0.62);
          one.rotation.y = -a;
          one.scale.y = 0.5 + hash(x! * 31 + y!, k) * 0.3;
          one.updateMatrix();
          ring.setMatrixAt(k, one.matrix);
        }
        ring.castShadow = true;
        g.add(ring, stoneCopy(ring));
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: "#58ffd0", transparent: true, opacity: 0.55 }));
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(wx, gy + 0.03, wz);
        g.add(disc);
        const glow = glowSprite("#58ffd0", 1.8, 0.7);
        glow.position.set(wx, gy + 0.5, wz);
        g.add(glow);
        this.seeThrough.pad(disc, glow, g);
        stones.push(glow);
      }
    this.maze = { hedges, stones, fists: new Map() };
    loadRoamerModel();
  }

  /**
   * Blocked sight in the maze (the rule is `sightOf`; the server sends only what's in it).
   * This darkens what's out of sight; ground you've seen stays, dimmed.
   */
  /**
   * Dark Harvest's own ground: the dark of the four quarters, a warm wash down the light bands, the
   * cart's rails, a small fire in every brazier, and the Harvest Cart (plain shapes until it has a model).
   */
  private addHarvest(b: Board, shrine: Shrine, g: THREE.Group) {
    const plan = shrine.gimmicks.harvest!, W = b.width, H = b.height, c = b.center;
    // Where the long pale grass lies is the game's own rule (grassAt): whoever stands in it is hard to see.
    const drift = grassAt;
    // What lies where, four dots to the tile: red is the packed earth of an avenue, green the pale grass, blue the shade of the corn.
    const M = 4, mask = new Uint8Array(W * M * H * M * 4);
    const cornAt = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < W && ty < H && b.tiles[ty * W + tx] === Tile.Wall;
    // Lighthouse Point: how far each tile is from the sea (in tiles, up to 6), for the sand along its shores (the mask's alpha).
    let shore: Float32Array | null = null;
    if (plan.isles) {
      shore = new Float32Array(W * H).fill(6);
      let front: number[] = [];
      for (let i = 0; i < W * H; i++) if (b.tiles[i] === Tile.Water || b.tiles[i] === Tile.Edge) (shore[i] = 0), front.push(i);
      for (let d = 1; d < 6 && front.length; d++) {
        const next: number[] = [];
        for (const i of front) {
          const x = i % W, y = (i - x) / W;
          for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
            const nx = x + ex, ny = y + ey, j = ny * W + nx;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || shore[j]! <= d) continue;
            shore[j] = d + (ex && ey ? 0.4 : 0);
            next.push(j);
          }
        }
        front = next;
      }
    }
    const shoreAt = (fx: number, fy: number) => {
      if (!shore) return 6;
      const x0 = Math.min(W - 2, Math.max(0, Math.floor(fx - 0.5))), y0 = Math.min(H - 2, Math.max(0, Math.floor(fy - 0.5))), u = Math.min(1, Math.max(0, fx - 0.5 - x0)), v = Math.min(1, Math.max(0, fy - 0.5 - y0));
      return (shore[y0 * W + x0]! * (1 - u) + shore[y0 * W + x0 + 1]! * u) * (1 - v) + (shore[(y0 + 1) * W + x0]! * (1 - u) + shore[(y0 + 1) * W + x0 + 1]! * u) * v;
    };
    for (let y = 0; y < H * M; y++)
      for (let x = 0; x < W * M; x++) {
        const dx = (x + 0.5) / M - c.x - 0.5, dy = (y + 0.5) / M - c.y - 0.5, o = ((H * M - 1 - y) * W * M + x) * 4;
        // Blue is the shade a stand of corn keeps: full under it, gone most of a tile out from its edge.
        const fx = (x + 0.5) / M, fy = (y + 0.5) / M, ix = Math.floor(fx), iy = Math.floor(fy);
        let shade = 0;
        for (let ty = iy - 1; ty <= iy + 1 && shade < 1; ty++)
          for (let tx = ix - 1; tx <= ix + 1; tx++)
            if (cornAt(tx, ty)) shade = Math.max(shade, 1 - Math.hypot(Math.max(tx - fx, 0, fx - tx - 1), Math.max(ty - fy, 0, fy - ty - 1)) / 0.7);
        // On the islands the same shade lies at the foot of every bank: the ground below a higher tier is dark for a
        // tile and a half out from it, which is what shows from above that the tier stands over it.
        if (plan.isles) {
          const lv0 = (tx: number, ty: number) => { const t = tx >= 0 && ty >= 0 && tx < W && ty < H ? b.tiles[ty * W + tx] : undefined; return t === Tile.Peak ? 2 : t === Tile.High ? 1 : t === Tile.Stair ? -1 : 0; };
          // (A teleporter's stone counts as the ground round it: no bank, so no shade.)
          const lv = (tx: number, ty: number) => (b.tiles[ty * W + tx] === Tile.Stone ? Math.max(lv0(tx + 1, ty), lv0(tx - 1, ty), lv0(tx, ty + 1), lv0(tx, ty - 1)) : lv0(tx, ty));
          const own = lv(ix, iy);
          if (own >= 0)
            for (let ty = iy - 2; ty <= iy + 2; ty++)
              for (let tx = ix - 2; tx <= ix + 2; tx++)
                if (lv(tx, ty) > own) shade = Math.max(shade, 1 - Math.hypot(Math.max(tx - fx, 0, fx - tx - 1), Math.max(ty - fy, 0, fy - ty - 1)) / 1.5);
        }
        const into = lightInto(plan, dx, dy);
        const lit = Math.min(1, Math.max(0, into * 1.5 + 0.5 + (hash(x * 7 + 3, y * 13 + 1) - 0.5) * 0.5));
        mask[o] = lit * 255;
        // The grass stands on its own ground, never ploughed, which runs a little way past the last blades and breaks up at its edge.
        // (Not under corn: a stand of it was sown in ploughed earth, even where the grass has since come up round it.)
        mask[o + 1] = Math.min(1, Math.max(0, (drift(dx, dy) + 0.045) * 26 + (hash(x * 5 + 1, y * 3 + 2) - 0.5) * 0.9)) * 255 * (1 - lit) * (1 - shade);
        mask[o + 2] = shade * 255;
        // (Alpha: sand. All of it by the water, thinning raggedly over the next couple of tiles inland. 255 where there are no islands.)
        mask[o + 3] = shore ? Math.min(1, Math.max(0, (2.6 - shoreAt(fx, fy)) / 1.5 + (hash(x * 3 + 5, y * 7 + 1) - 0.5) * 0.35)) * 255 : 255;
      }
    /** Pools of light on the ground, in tiles: where, how far, what colour. Painted into the ground's light sheet. */
    const pools: [number, number, number, string][] = [];
    /** The ground's sheet of night light. It is painted last, once every fire and lantern has added its pool; the corn and the grass read it too, where they stand. */
    const nightLight: { value: THREE.Texture | null } = { value: null };
    const tilesU = { value: new THREE.Vector2(W, H) };
    /**
     * What the cards of plants here ask of their material. Each card shows its own stretch (`span`) of one long sheet
     * of drawing, and takes the night's light at its foot (`lit` is the GLSL that turns the sheet's colour there,
     * `nightGlow`, into what the card is multiplied by). `ends` is the share of a card's width over which each of its
     * two ends thins away to nothing, so a row of blades doesn't end in a straight cut (none, for a card that holds one
     * whole plant). `foot`, if given, is the share of its height over which its very bottom thins away, so a dark
     * plant doesn't meet the ground along a ruled line.
     */
    const rowShader = (mat: THREE.MeshBasicMaterial, span: number, lit: string, foot = 0, ends = 0.22) => {
      const thin = [ends ? `smoothstep(0.0, ${ends.toFixed(3)}, vAcross) * smoothstep(1.0, ${(1 - ends).toFixed(3)}, vAcross)` : "", foot ? `smoothstep(0.0, ${foot.toFixed(3)}, vMapUv.y)` : ""].filter(Boolean).join(" * ");
      // (Two materials share this one function, so each needs a key of its own or the second would be handed the first's program.)
      mat.customProgramCacheKey = () => `harvest-row:${span}:${lit}:${thin}`;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.tNight = nightLight;
        sh.uniforms.uTiles = tilesU;
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aCut;\nuniform vec2 uTiles;\nvarying float vAcross;\nvarying vec2 vFoot;")
          .replace("#include <uv_vertex>", `#include <uv_vertex>\nvMapUv.x = uv.x * ${span.toFixed(3)} + aCut;\nvAcross = uv.x;\nvFoot = vec2(instanceMatrix[3].x / uTiles.x + 0.5, 0.5 - instanceMatrix[3].z / uTiles.y);`);
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform sampler2D tNight;\nvarying float vAcross;\nvarying vec2 vFoot;")
          .replace("#include <map_fragment>", `#include <map_fragment>\n${thin ? `diffuseColor.a *= ${thin};\n` : ""}vec3 nightGlow = texture2D(tNight, vFoot).rgb * 3.2;\ndiffuseColor.rgb *= ${lit};`);
      };
    };
    // ---- the kit (models/dark-harvest): every piece is 1 unit a tile, base on y 0, front +Z.
    type Spot = { x: number; y?: number; z: number; rot?: number; sx?: number; sy?: number; sz?: number };
    const lay = (name: string, spots: Spot[], shadow = true, lift = 0.3, teleporter = false) => {
      if (!spots.length) return;
      withModel(name.includes("/") ? name : `dark-harvest/${name}`, (o) => {
        o.updateMatrixWorld(true);
        // Night here is dim and blue. Each piece carries a little of its own colour as glow, so it still reads.
        o.traverse((n) => {
          const mat = (n as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          // (The bonfire stands in the brightest light on the map: its ember bed is toned down so it glows and doesn't bleach.)
          if (mat && name === "bonfire" && !mat.userData.toned) {
            mat.userData.toned = true;
            mat.color.multiplyScalar(0.5);
            if (mat.emissiveIntensity) mat.emissiveIntensity *= 0.45;
          }
          // (Lighthouse Point's teleporter stones stand in the dark under their own coloured glow: the stone is lifted
          // well clear of black and its carved rune burns bright, or neither reads from above.)
          if (mat && name.endsWith("-stone") && name.includes("/") && !mat.userData.lifted && (!mat.map || mat.name === "stone_rune")) {
            mat.userData.lifted = true;
            if (mat.name === "stone_rune") mat.emissiveIntensity = Math.max(mat.emissiveIntensity, 3);
            else (mat.color.multiplyScalar(2.6), mat.emissive.set("#6a6458"), (mat.emissiveIntensity = 1));
            return;
          }
          // (A piece coloured by its vertices has no picture to glow with: it is brightened, and given a faint even glow.)
          if (mat && !mat.userData.lifted && !mat.map && mat.vertexColors) {
            mat.userData.lifted = true;
            mat.color.multiplyScalar(1.7);
            mat.emissive.set("#2c3428");
            mat.emissiveIntensity = 1;
            return;
          }
          if (!mat || mat.userData.lifted || !mat.map || mat.emissiveMap) return;
          mat.userData.lifted = true;
          mat.emissiveMap = mat.map;
          mat.emissive.set("#ffffff");
          mat.emissiveIntensity = lift;
        });
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
        o.traverse((n) => {
          const part = n as THREE.Mesh;
          if (!part.isMesh) return;
          // A piece laid many times over is drawn in patches of ground, so the patches out of view cost nothing.
          const PATCH = 14, patches = new Map<string, typeof spots>();
          if (spots.length <= 48) patches.set("", spots);
          else for (const p of spots) {
            const k = `${Math.floor(p.x / PATCH)},${Math.floor(p.z / PATCH)}`;
            (patches.get(k) ?? patches.set(k, []).get(k)!).push(p);
          }
          for (const [k, list] of patches) {
            const im = new THREE.InstancedMesh(part.geometry, part.material, list.length);
            list.forEach((p, i) => {
              m.compose(at.set(p.x, p.y ?? 0, p.z), q.setFromAxisAngle(up, p.rot ?? 0), sc.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1)).multiply(part.matrixWorld);
              im.setMatrixAt(i, m);
            });
            im.castShadow = shadow;
            im.receiveShadow = true;
            im.frustumCulled = k !== "";
            if (k !== "") im.computeBoundingSphere();
            im.renderOrder = part.renderOrder;
            g.add(im);
            if (teleporter) g.add(stoneCopy(asHideable(im)));
          }
        });
      });
    };
    const tl = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? b.tiles[y * W + x] : undefined);
    const high = (x: number, y: number) => {
      const t = tl(x, y);
      return t === Tile.High || (t === Tile.Brazier && (tl(x + 1, y) === Tile.High || tl(x - 1, y) === Tile.High));
    };
    // Two levels up (the lighthouse island's top tier), and the sea bed under the water.
    const peak = (x: number, y: number) => tl(x, y) === Tile.Peak || (tl(x, y) === Tile.Brazier && tl(x + 2, y) === Tile.Peak);
    // The land is one piece that rolls: hills a level up, hollows sunk below the field, and every slope between
    // them eased over a couple of tiles. Each tile has a height, as a share of the full rise. Everything that stands
    // on the ground (groundY) and the ground's own mesh read the same table, so nothing floats or sinks.
    let rise = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) rise[y * W + x] = peak(x, y) ? (plan.isles ? 3.0 : 2.24) : high(x, y) ? (plan.isles ? 1.5 : 1.12) : tl(x, y) === Tile.Low ? -0.7 : tl(x, y) === Tile.Water ? -0.6 : 0;
    // A teleporter's stone is its own kind of tile, with no tier of its own: it stands at the height of the ground round
    // it. (On Lighthouse Point's upper tiers each one sat at the bottom of a pit cut down to the shore's level.)
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        if (tl(x, y) !== Tile.Stone) continue;
        let top = -Infinity;
        for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (tl(x + ex, y + ey) !== Tile.Stone && tl(x + ex, y + ey) !== Tile.Stair) top = Math.max(top, rise[(y + ey) * W + x + ex]!);
        if (top > -Infinity) rise[y * W + x] = top;
      }
    // A staircase climbs between the tiers it joins: halfway between the lowest and highest ground round it.
    for (let y = 2; y < H - 2; y++)
      for (let x = 2; x < W - 2; x++) {
        if (tl(x, y) !== Tile.Stair) continue;
        let lo = Infinity, hi = -Infinity;
        for (let ey = -2; ey <= 2; ey++) for (let ex = -2; ex <= 2; ex++) if (tl(x + ex, y + ey) !== Tile.Stair) (lo = Math.min(lo, rise[(y + ey) * W + x + ex]!)), (hi = Math.max(hi, rise[(y + ey) * W + x + ex]!));
        if (hi > lo) rise[y * W + x] = (lo + hi) / 2;
      }
    const sheer = plan.isles ? rise.slice() : null;
    for (let pass = 0; pass < 2; pass++) {
      const next = new Float32Array(W * H);
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          let sum = 0;
          for (let ey = -1; ey <= 1; ey++) for (let ex = -1; ex <= 1; ex++) sum += rise[(y + ey) * W + x + ex]!;
          next[y * W + x] = sum / 9;
        }
      rise = next;
    }
    // Lighthouse Point's tiers are raised ground with a steep earth bank between them, not a gentle roll: the bank
    // stands nearly as it was drawn, a tile wide. Only where a way up climbs (the rules' stair tiles, and two tiles
    // round them) does the ground keep its easy slope, so the way up is a ramp of the same earth.
    if (sheer && plan.isles) {
      const reach = plan.isles.light + 2;
      for (let y = Math.max(2, c.y - reach); y <= Math.min(H - 3, c.y + reach); y++)
        for (let x = Math.max(2, c.x - reach); x <= Math.min(W - 3, c.x + reach); x++) {
          if (tl(x, y) === Tile.Water || tl(x, y) === Tile.Stair) continue;
          let ramp = false;
          for (let ey = -2; ey <= 2 && !ramp; ey++) for (let ex = -2; ex <= 2; ex++) if (tl(x + ex, y + ey) === Tile.Stair) { ramp = true; break; }
          if (!ramp) rise[y * W + x] = rise[y * W + x]! * 0.06 + sheer[y * W + x]! * 0.94;
        }
    }
    // And a slow swell under everything, so even the flat field is never quite level.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!inBand(plan, x - c.x, y - c.y) && tl(x, y) !== Tile.Edge && tl(x, y) !== Tile.Water) rise[y * W + x]! += Math.max(0, grassAt(x * 1.7 + 40, y * 1.7 - 25) + 0.62) * 0.28 * Math.min(1, Math.max(0, (Math.min(Math.abs(x - c.x - (y - c.y)), Math.abs(x - c.x + y - c.y)) / Math.SQRT2 - bandHalf(plan, x - c.x, y - c.y)) / 4));
    rise.forEach((v, i) => { if (Math.abs(v) > 0.004) this.slideY.set(i, v * HIGH_Y); });
    const riseAt = (fx: number, fy: number) => {
      const x0 = Math.min(W - 2, Math.max(0, Math.floor(fx))), y0 = Math.min(H - 2, Math.max(0, Math.floor(fy))), u = Math.min(1, Math.max(0, fx - x0)), v = Math.min(1, Math.max(0, fy - y0));
      return (rise[y0 * W + x0]! * (1 - u) + rise[y0 * W + x0 + 1]! * u) * (1 - v) + (rise[(y0 + 1) * W + x0]! * (1 - u) + rise[(y0 + 1) * W + x0 + 1]! * u) * v;
    };
    // The cart's track lies on the land, two tiles wide: a bed of dark gravel with ties across it, and over that
    // two lines of worn iron. It is a ribbon along the cart's own line (railLine), so the cart rides exactly on it,
    // and it is lit as the ground under it is. (Bed first, iron after: where two tracks run into one, both pairs of
    // rails show across the one bed, as at a set of points.)
    // (Lighthouse Point has no cart, so no line to lay a track along: a ribbon with no points comes out as NaN.)
    if (plan.rail > 0) {
      const TIE = 0.5, EDGE = RAIL_HALF + 0.25, GAUGE = RAIL_GAUGE, ACROSS = 5;
      const paint = (w: number, h: number, at: (d: number, v: number, x: number, y: number) => [number, number, number, number]) => {
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const k = cv.getContext("2d")!, img = k.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            // How far across from the middle of the track (in tiles, signed) and how far along one tie's spacing.
            const [r, g, bl, al] = at(((x + 0.5) / w - 0.5) * 2 * EDGE, (y + 0.5) / h, x, y);
            img.data.set([r, g, bl, Math.round(Math.min(1, Math.max(0, al)) * 255)], (y * w + x) * 4);
          }
        k.putImageData(img, 0, 0);
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        return t;
      };
      const ease = (a: number, z: number, v: number) => { const u = Math.min(1, Math.max(0, (v - a) / (z - a))); return u * u * (3 - 2 * u); };
      const bed = paint(256, 64, (d, v, x, y) => {
        const far = Math.abs(d), grit = hash(x * 3 + 1, y * 7 + 2), stone = hash(x * 11 + 5, y * 13 + 3);
        // Gravel, a stone at a time, thinning out raggedly at the bed's edge.
        let col = [46, 40, 38].map((q) => q + (grit - 0.5) * 22 + (stone > 0.94 ? 46 : stone < 0.08 ? -16 : 0));
        const alpha = 1 - ease(0.99, 1.22, far + (hash(x * 5 + 9, (y >> 2) * 3 + 4) - 0.5) * 0.2);
        // A tie: a squared baulk, its grain running its length, darker along its edges and at its sawn ends.
        const tie = Math.abs(v - 0.5) < 0.2 && far < 0.97;
        if (tie) {
          const grain = hash(7, y * 3 + 1) - 0.5, rim = Math.abs(v - 0.5) > 0.16 || far > 0.93 ? 0.62 : 1;
          col = [98, 70, 46].map((q) => (q + grain * 26 + (grit - 0.5) * 10) * rim);
        } else if (v - 0.5 >= 0.2 && v - 0.5 < 0.27 && far < 0.97) col = col.map((q) => q * 0.72);
        return [col[0]!, col[1]!, col[2]!, alpha];
      });
      const iron = paint(256, 8, (d) => {
        // A rail either side of the middle, where the cart's wheels run: dark steel, its crown worn bright, a little shade beside it.
        const off = Math.abs(d) - GAUGE, across = Math.abs(off);
        if (across < 0.07) { const top = 1 - ease(0.018, 0.05, across); return [58 + top * 62, 56 + top * 60, 64 + top * 58, 1]; }
        return [12, 10, 12, off > 0 ? 0.45 * (1 - ease(0.07, 0.16, across)) : 0];
      });
      // Every other point of the line (half a tile apart), and five across, so the ribbon lies as close on the
      // rolling ground as the ground's own mesh does.
      const line = railLine(plan), n = Math.ceil(line.length / 4), ox = c.x - W / 2 + 0.5, oz = c.y - H / 2 + 0.5;
      const P = (q: number) => { const i = 2 * (((q % n) + n) % n); return [line[2 * i]!, line[2 * i + 1]!] as const; };
      const pos = new Float32Array((n + 1) * ACROSS * 3), uv = new Float32Array((n + 1) * ACROSS * 2), lit = new Float32Array((n + 1) * ACROSS), idx: number[] = [];
      const along = new Float32Array(n + 1);
      for (let q = 0; q < n; q++) { const [ax, ay] = P(q), [zx, zy] = P(q + 1); along[q + 1] = along[q]! + Math.hypot(zx - ax, zy - ay); }
      // A whole number of ties round the loop, so none is cut short where it closes.
      const ties = Math.round(along[n]! / TIE);
      for (let q = 0; q <= n; q++) {
        const [x, y] = P(q), [ax, ay] = P(q - 1), [zx, zy] = P(q + 1), tx = zx - ax, ty = zy - ay, l = Math.hypot(tx, ty) || 1;
        for (let s = 0; s < ACROSS; s++) {
          const side = (1 - (2 * s) / (ACROSS - 1)) * EDGE, ex = x + (ty / l) * side, ey = y - (tx / l) * side, o = q * ACROSS + s;
          pos.set([ox + ex, riseAt(c.x + ex, c.y + ey) * HIGH_Y + 0.05, oz + ey], o * 3);
          uv.set([s / (ACROSS - 1), (along[q]! / along[n]!) * ties], o * 2);
          // On a light band it takes the avenue's warmth, as the ground there does.
          lit[o] = Math.min(1, Math.max(0, (bandHalf(plan, ex, ey) - Math.min(Math.abs(ex - ey), Math.abs(ex + ey)) / Math.SQRT2) * 1.5 + 0.5));
        }
        if (q < n) for (let s = 0; s < ACROSS - 1; s++) { const a = q * ACROSS + s, z = a + ACROSS; idx.push(a, a + 1, z, a + 1, z + 1, z); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geo.setAttribute("aLit", new THREE.BufferAttribute(lit, 1));
      geo.setIndex(idx);
      [bed, iron].forEach((map, layer) => {
        const track = new THREE.Mesh(
          geo,
          new THREE.ShaderMaterial({
            uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tMap: { value: map }, tLight: nightLight, uTiles: tilesU },
            fog: true,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -2 - layer,
            polygonOffsetUnits: -2 - layer,
            vertexShader: /* glsl */ `
              attribute float aLit;
              uniform vec2 uTiles;
              varying vec2 vUv;
              varying vec2 vMap;
              varying float vLit;
              #include <fog_pars_vertex>
              void main() {
                vUv = uv;
                vLit = aLit;
                vMap = vec2(position.x / uTiles.x + 0.5, 0.5 - position.z / uTiles.y);
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
              }`,
            fragmentShader: /* glsl */ `
              uniform sampler2D tMap, tLight;
              varying vec2 vUv;
              varying vec2 vMap;
              varying float vLit;
              #include <fog_pars_fragment>
              void main() {
                vec4 k = texture2D(tMap, vUv);
                vec3 lit = texture2D(tLight, vMap).rgb * 3.2 + vec3(0.30, 0.22, 0.13) * vLit;
                gl_FragColor = vec4(k.rgb * lit, k.a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
                #include <fog_fragment>
              }`,
          }),
        );
        track.frustumCulled = false;
        track.renderOrder = 1 + layer;
        g.add(track);
      });
    }
    const QUARTER = Math.PI / 2;
    const corn: Spot[][] = [[], [], []], stooks: Spot[] = [], bales: Spot[] = [], tufts: Spot[] = [], flowers: Spot[] = [];
    // (Lighthouse Point's thickets are wild bushes, not corn: nobody has sown anything there.)
    const bushes: Spot[][] = [[], [], []];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const t = tl(x, y), wx = this.worldX(b, x), wz = this.worldZ(b, y), r = hash(x * 3 + 7, y * 5 + 11);
        if (t === Tile.Wall && plan.isles) {
          // (Jungle bushes at their own size, give or take a seventh, each turned its own way so their leaves run together.)
          const k = 0.88 + r * 0.3, j = hash(x * 11 + 1, y * 7 + 3);
          bushes[Math.min(2, Math.floor(j * 3))]!.push({ x: wx + (j - 0.5) * 0.4, z: wz + (r - 0.5) * 0.4, rot: r * 360, sx: k, sy: k * (0.95 + j * 0.25), sz: k });
        } else if (t === Tile.Wall) {
          // Corn stands in rows across the view (its cards would be edge-on turned the other way); at a block's edge, now and then, a stook or a bale.
          const rim = tl(x + 1, y) !== Tile.Wall || tl(x - 1, y) !== Tile.Wall || tl(x, y + 1) !== Tile.Wall || tl(x, y - 1) !== Tile.Wall;
          if (rim && r < 0.05) stooks.push({ x: wx, z: wz, rot: r * 90, sx: 1.15, sy: 1.15, sz: 1.15 });
          else if (rim && r < 0.085) bales.push({ x: wx, z: wz, rot: r * 70 });
          else corn[Math.floor(hash(x, y) * 3)]!.push({ x: wx, z: wz, sy: 0.9 + r * 0.25, rot: rim ? 1 : 0 });
        } else if (t === Tile.Floor || t === Tile.High || t === Tile.Low) {
          // A field's edge is ragged: here and there a few short stalks have seeded just outside it, leaning on the stand.
          for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const k = hash(x * 13 + ex * 5 + 2, y * 17 + ey * 3 + 9);
            if (!plan.isles && tl(x + ex, y + ey) === Tile.Wall && k < 0.55) corn[0]!.push({ x: wx + ex * (0.22 + k * 0.3) + (ey ? (k * 7 % 1) - 0.5 : 0) * 0.7, z: wz + ey * (0.22 + k * 0.3) + (ex ? (k * 11 % 1) - 0.5 : 0) * 0.7, sy: 0.5 + k * 0.5, rot: 2 });
          }
          const dx = x - c.x, dy = y - c.y;
          if (inBand(plan, dx, dy) || onRails(plan, dx, dy)) continue;
          if (drift(dx, dy) < -0.06) continue;
          // One field, not tiles of it: every tuft is judged where it stands, so a drift's edge wanders freely
          // and its grass grows shorter and thinner toward the bare earth.
          for (let n = 0; n < (this.low ? 2 : 4); n++) {
            const j = hash(x * 3 + n, y * 7 + n * 5), j2 = hash(x * 11 + n * 3, y * 5 + n), j3 = hash(x * 5 + n * 7, y * 13 + n * 3);
            const ox = j - 0.5, oy = (n + j2) / (this.low ? 2 : 4) - 0.5, d = drift(dx + ox, dy + oy);
            // How far it stands from the nearest avenue's edge, in tiles. Toward the trodden earth the grass grows low,
            // narrow and thin, as it does at the field's own edge, so no row ends square against the road.
            const off = -lightInto(plan, dx + ox, dy + oy);
            const full = Math.min(1, Math.max(0, d / 0.07), Math.max(0, (off - 0.4) / 2.4));
            if (d <= 0 || off < 0.4 || j3 > 0.35 + full) continue;
            tufts.push({ y: riseAt(x + ox, y + oy) * HIGH_Y, x: wx + ox, z: wz + oy, rot: j, sx: (1.5 + j2 * 0.6) * (0.6 + 0.4 * full), sy: (1.1 + j * 0.6) * (0.5 + 0.5 * full) });
          }
          const d = drift(dx, dy);
          if (d > 0.02 && r > 0.94) flowers.push({ x: wx, y: rise[y * W + x]! * HIGH_Y, z: wz + 0.3, rot: r * 50, sx: 1.4, sy: 1.6, sz: 1.4 });
          else if (d > -0.04 && r > 0.975) flowers.push({ x: wx, y: rise[y * W + x]! * HIGH_Y, z: wz, rot: r * 50, sx: 1.3, sy: 1.3, sz: 1.3 });
        }
      }
    {
      // Corn: every plant is a card of its own, standing at its own spot in the stand and leaning back to face the view,
      // so a plant in front overlaps the ones behind it one by one, as it would. (A whole row drawn on one card overlaps
      // the row behind all along its length, like tiles on a roof.) Eight plants are drawn here, side by side on one
      // sheet: a dark body, a stem, broad leaves up it by turns on either side (old ones hanging at the foot, the top
      // ones standing), an ear on some, a tassel. Each card shows one of them. Corn is as dark as the night round it,
      // and takes the light of any fire or lantern it stands by.
      const KINDS = 8, CELL = 256, CH = 512, cc = document.createElement("canvas");
      cc.width = KINDS * CELL;
      cc.height = CH;
      const ck = cc.getContext("2d")!;
      let seed = 11;
      const rnd = () => hash(seed++ * 7 + 3, seed * 13 + 1);
      /** A colour in less light. */
      const tone = (hex: string, k: number) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).join(",")})`;
      /** One leaf from a to b, bowed through c and `wide` across at its middle: its under side, then its upper face, then the light along its top edge. */
      const blade = (ax: number, ay: number, cx: number, cy: number, bx: number, by: number, wide: number, under: string, face: string | null, edge: string | null) => {
        const len = Math.hypot(bx - ax, by - ay) || 1;
        let nx = -(by - ay) / len, ny = (bx - ax) / len;
        if (ny > 0) (nx = -nx), (ny = -ny);
        ck.fillStyle = under;
        ck.beginPath();
        ck.moveTo(ax, ay);
        ck.quadraticCurveTo(cx + nx * wide, cy + ny * wide, bx, by);
        ck.quadraticCurveTo(cx - nx * wide, cy - ny * wide, ax, ay);
        ck.fill();
        if (face) {
          ck.fillStyle = face;
          ck.beginPath();
          ck.moveTo(ax, ay);
          ck.quadraticCurveTo(cx + nx * wide, cy + ny * wide, bx, by);
          ck.quadraticCurveTo(cx - nx * wide * 0.15, cy - ny * wide * 0.15, ax, ay);
          ck.fill();
        }
        if (edge) {
          ck.strokeStyle = edge;
          ck.lineWidth = 2;
          ck.beginPath();
          ck.moveTo(ax, ay);
          ck.quadraticCurveTo(cx + nx * wide, cy + ny * wide, bx, by);
          ck.stroke();
        }
      };
      // A leaf's under side and its upper face: dry olive golds, none of them pale, so a plant is a body and not an outline.
      const LEAF: [string, string][] = [["#55492a", "#7d6c37"], ["#4d4226", "#72622f"], ["#5e5230", "#8d7a40"], ["#665a36", "#998546"]];
      /** One plant, standing in the middle of the cell of the sheet that starts at `left`. */
      const plant = (left: number) => {
        const mid = left + CELL / 2, x0 = mid + (rnd() - 0.5) * 16, tall = CH * (0.8 + rnd() * 0.15), lean = (rnd() - 0.5) * 44, rise = tall * 0.88;
        // Where the stem is at a share t of its height: it bows a little as it climbs.
        const stemX = (t: number) => x0 + lean * (0.4 * t + 0.6 * t * t), stemY = (t: number) => CH - rise * t;
        /** A leaf leaving the stem at t. Low ones (0) are last summer's, short and hanging; middle ones (1) reach up and out; top ones (2) stand. */
        const leaf = (t: number, side: number, kind: number, behind: boolean) => {
          const ax = stemX(t), ay = stemY(t);
          const out = kind === 0 ? 0.8 + rnd() * 0.35 : kind === 1 ? 0.4 + rnd() * 0.35 : 0.15 + rnd() * 0.25;
          const droop = kind === 0 ? 0.5 + rnd() * 0.4 : kind === 1 ? 0.3 + rnd() * 0.4 : 0.1 + rnd() * 0.3;
          const wide = kind === 0 ? 20 + rnd() * 8 : kind === 1 ? 24 + rnd() * 8 : 16 + rnd() * 8;
          // No leaf reaches out of its plant's own cell of the sheet, or it would show at the edge of the next plant's card.
          const len = Math.min(tall * (kind === 0 ? 0.18 + rnd() * 0.07 : kind === 1 ? 0.24 + rnd() * 0.09 : 0.16 + rnd() * 0.08), (CELL / 2 - 26 - Math.abs(ax - mid)) / Math.sin(Math.min(out + droop, Math.PI / 2)));
          const [under, face] = LEAF[Math.floor(rnd() * LEAF.length)]!, dry = kind === 0 ? 0.85 : 1;
          blade(
            ax, ay,
            ax + side * Math.sin(out - 0.2) * len * 0.55, ay - Math.cos(out - 0.2) * len * 0.55,
            ax + side * Math.sin(out + droop) * len, ay - Math.cos(out + droop) * len * 0.9,
            wide,
            behind ? "#3a311b" : tone(under, dry),
            behind ? null : tone(face, dry),
            behind ? null : "rgba(200,176,104,0.5)",
          );
        };
        // The body of the plant: where the leaves leave the stem they lie over one another, and nothing shows through.
        blade(x0, CH + 6, x0 + lean * 0.2, CH - rise * 0.5, stemX(1), stemY(1), 18 + rnd() * 6, "#262011", null, null);
        // Leaves on the far side of the stem: dark shapes that fill the plant out.
        const far = 4 + Math.floor(rnd() * 2);
        for (let n = 0; n < far; n++) leaf(0.12 + rnd() * 0.7, rnd() < 0.5 ? 1 : -1, 1, true);
        // The stem, where it shows between them.
        ck.strokeStyle = "#5a4c2a";
        ck.lineWidth = 8;
        ck.lineCap = "round";
        ck.beginPath();
        ck.moveTo(x0, CH + 4);
        ck.quadraticCurveTo(x0 + lean * 0.2, CH - rise * 0.5, stemX(1), stemY(1));
        ck.stroke();
        // Then the near leaves from the foot up, by turns on either side, each lying over the one below.
        const leaves = 8 + Math.floor(rnd() * 3);
        let side = rnd() < 0.5 ? 1 : -1;
        for (let n = 0; n < leaves; n++) {
          const t = 0.1 + (n / (leaves - 1)) * 0.8 + (rnd() - 0.5) * 0.05;
          leaf(t, side, t < 0.28 ? 0 : t > 0.7 ? 2 : 1, false);
          if (rnd() < 0.85) side = -side;
        }
        // An ear in its husk on some, standing off the stem half way up.
        if (rnd() < 0.5) {
          const t = 0.42 + rnd() * 0.14, way = rnd() < 0.5 ? 1 : -1, len = tall * 0.13, ax = stemX(t), ay = stemY(t);
          blade(ax, ay, ax + way * len * 0.22, ay - len * 0.5, ax + way * len * 0.45, ay - len * 0.9, 20, "#7a6630", "#b39648", null);
        }
        // The tassel: a few spikes fanned at the top.
        const tx = stemX(1), ty = stemY(1), spikes = 5 + Math.floor(rnd() * 3);
        for (let n = 0; n < spikes; n++) {
          const a = (n / (spikes - 1) - 0.5) * 1.3 + (rnd() - 0.5) * 0.2, l = tall * (0.08 + rnd() * 0.045);
          ck.strokeStyle = ["#9c8747", "#ad9853", "#8b773d"][Math.floor(rnd() * 3)]!;
          ck.lineWidth = 4 + rnd() * 1.5;
          ck.beginPath();
          ck.moveTo(tx, ty);
          ck.quadraticCurveTo(tx + Math.sin(a) * l * 0.5, ty - Math.cos(a) * l * 0.6, tx + Math.sin(a * 1.5) * l, ty - Math.cos(a * 1.5) * l * 0.92);
          ck.stroke();
        }
      };
      for (let n = 0; n < KINDS; n++) {
        ck.save();
        ck.beginPath();
        ck.rect(n * CELL + 2, 0, CELL - 4, CH);
        ck.clip();
        plant(n * CELL);
        ck.restore();
      }
      const stalks = new THREE.CanvasTexture(cc);
      stalks.colorSpace = THREE.SRGBColorSpace;
      stalks.anisotropy = 4;
      // Soft edges: drawn far to near and blended, so a leaf's edge fades into what stands behind it and is not cut out in steps.
      const mat = new THREE.MeshBasicMaterial({ map: stalks, alphaTest: 0.12, transparent: true, side: THREE.DoubleSide, vertexColors: true });
      rowShader(mat, 1 / KINDS, "min(nightGlow, vec3(2.2))", 0.05, 0);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), sc = new THREE.Vector3(), tint = new THREE.Color();
      // A card is one plant: a tile and a quarter wide, two and a half tall. It is in shadow at the foot, where the plants in front stand over it.
      const CARD_H = 2.5, card = new THREE.PlaneGeometry(1.25, CARD_H, 1, 4);
      card.translate(0, CARD_H * 0.49, 0);
      const shade = new Float32Array(card.attributes.position!.count * 3);
      for (let i = 0; i < card.attributes.position!.count; i++) shade.fill(0.42 + 0.58 * Math.min(1, Math.max(0, card.attributes.position!.getY(i)) / CARD_H / 0.4) ** 1.2, i * 3, i * 3 + 3);
      card.setAttribute("color", new THREE.BufferAttribute(shade, 3));
      card.rotateX(-0.38);
      const plants: { x: number; z: number; k: number; a: number; b: number }[] = [];
      const per = this.low ? 2 : 3;
      corn.flat().forEach((p, i) => {
        // The few that have seeded outside a field: one small plant each.
        if (p.rot === 2) return void plants.push({ x: p.x, z: p.z, k: p.sy! * 0.9, a: hash(i * 7 + 1, i * 3 + 5), b: hash(i * 11 + 3, i * 5 + 1) });
        // In the field, three to a tile (two, built lean): one in each third of its depth, each in a different third of
        // its width, so a stand has neither ranks nor files. Plants on its rim are a little shorter, so its edge is not a wall.
        const turn = Math.floor(hash(i * 3 + 2, i * 5 + 1) * per);
        for (let n = 0; n < per; n++) {
          const j1 = hash(i * 5 + n * 3 + 1, i + 7), j2 = hash(i * 3 + n + 11, i * 7 + 2), j3 = hash(i * 11 + n * 5 + 3, i * 5 + 1), j4 = hash(i * 13 + n * 7 + 5, i * 3 + 4);
          plants.push({ x: p.x + (((n + turn) % per) + j1) / per - 0.5, z: p.z + (n + j2) / per - 0.5, k: (0.86 + j3 * 0.26) * (p.rot === 1 ? 1 - j4 * 0.22 : 1), a: j4, b: j3 });
        }
      });
      plants.sort((p1, p2) => p1.z - p2.z);
      if (plants.length) {
        const stand = new THREE.InstancedMesh(card, mat, plants.length), cuts = new Float32Array(plants.length);
        plants.forEach(({ x, z, k, a, b: tintBy }, n) => {
          // (Half of them are turned to face the other way.)
          m.compose(at.set(x, riseAt(x + W / 2 - 0.5, z + H / 2 - 0.5) * HIGH_Y, z), q, sc.set(tintBy < 0.5 ? k : -k, k, 1));
          stand.setMatrixAt(n, m);
          // Each plant its own shade, so one stands out from the next.
          const v = 0.72 + ((a * 7.3) % 1) * 0.28;
          stand.setColorAt(n, tint.setRGB(v, v * (0.95 + tintBy * 0.05), v * (0.86 + tintBy * 0.14)));
          cuts[n] = Math.floor(a * KINDS) / KINDS;
        });
        card.setAttribute("aCut", new THREE.InstancedBufferAttribute(cuts, 1));
        stand.frustumCulled = false;
        g.add(asPlant(stand));
      }
    }
    lay("stook", stooks);
    lay("hay-bale", bales);
    if (plan.isles && shore) {
      // Island scenery, none of it in anyone's way: palms standing in the thickets and a few on the sand, and along
      // the water's edge sea rocks, driftwood, shells and the odd wrecked boat. Nothing near a dock or a drowned road.
      const keep: { x: number; y: number }[] = [];
      plan.isles.dark.forEach((_, i) => [dockOf(shrine, i), roadEnd(shrine, ISLE0 + i, PLAZA), roadEnd(shrine, PLAZA, ISLE0 + i)].forEach((k) => k && keep.push(k)));
      const clear = (x: number, y: number) => keep.every((k) => Math.abs(k.x - x) > 5 || Math.abs(k.y - y) > 5);
      const scene: Record<string, Spot[]> = {};
      const set = (name: string, x: number, y: number, r: number, k = 1) => {
        const j = hash(x * 13 + 5, y * 17 + 3), fx = x + (j - 0.5) * 0.5, fy = y + (r * 37 % 1 - 0.5) * 0.5;
        (scene[name] ??= []).push({ x: this.worldX(b, fx), y: this.groundY(b, fx, fy) - 0.04, z: this.worldZ(b, fy), rot: j * Math.PI * 2, sx: k, sy: k, sz: k });
      };
      for (let y = 2; y < H - 2; y++)
        for (let x = 2; x < W - 2; x++) {
          const t = tl(x, y), d = shore[y * W + x]!, r = hash(x * 19 + 2, y * 23 + 9), k = 0.85 + hash(x * 5 + 9, y * 3 + 4) * 0.35;
          if (t === Tile.Wall) {
            // (Their crowns stand over ground nobody walks, so they hide little of the play.)
            if (r < 0.07) set(r < 0.03 ? "palm-b" : "palm-a", x, y, r, k);
            else if (r < 0.12) set("palm-young", x, y, r, k);
            continue;
          }
          if (t !== Tile.Floor || !clear(x, y)) continue;
          let open = true;
          for (let ey = -1; ey <= 1 && open; ey++) for (let ex = -1; ex <= 1; ex++) { const n = tl(x + ex, y + ey); if (n !== Tile.Floor && n !== Tile.Water && n !== Tile.Wall) open = false; }
          if (!open) continue;
          if (d <= 1.6) {
            if (r < 0.03) set(r < 0.018 ? "shore-rock-a" : "shore-rock-b", x, y, r, k);
            else if (r < 0.05) set(r < 0.04 ? "driftwood-a" : "driftwood-b", x, y, r, k);
            else if (r < 0.085) set("shells", x, y, r, k * 1.3);
            else if (r < 0.089) set("wreck", x, y, r, 1);
          } else if (d <= 3.6) {
            if (r < 0.01) set(r < 0.004 ? "palm-b" : "palm-a", x, y, r, k);
            else if (r < 0.03) set("palm-young", x, y, r, k);
          }
        }
      for (const name in scene) lay(`lighthouse-point/island/${name}`, scene[name]!);
    }
    lay("lighthouse-point/island/jungle-bush-a", bushes[0]!);
    lay("lighthouse-point/island/jungle-bush-b", bushes[1]!);
    lay("lighthouse-point/island/jungle-bush-c", bushes[2]!);
    if (tufts.length) {
      // A field, not tufts: each card is a stretch of a long row of single blades, drawn here blade by blade, every one
      // its own height, lean and shade. Rows overlap front to back, so only tips and the odd gap show, and the
      // foot of a row is lost in the one before it. Dark where the blades leave the soil, pale at their tips.
      const BW = plan.isles ? 2048 : 1024, BH = plan.isles ? 512 : 256, bc = document.createElement("canvas");
      bc.width = BW;
      bc.height = BH;
      const bk = bc.getContext("2d")!;
      if (plan.isles) {
        // Lighthouse Point: not grass but what grows wild by the water. Ferns, arching low, and cattails standing over
        // them, each drawn frond by frond and head by head. (Three times across the seam, as the blades are.)
        bk.lineCap = "round";
        const across = (x0: number, draw: (x: number) => void) => { for (const off of [-BW, 0, BW]) draw(x0 + off); };
        // A frond: a stem that arches over to one side, with leaflets down both sides that shorten to its tip.
        const frond = (x: number, len: number, bend: number, g: number) => {
          const steps = 22;
          let px = x, py = BH, ang = -Math.PI / 2 + bend * 0.25;
          for (let k = 0; k < steps; k++) {
            const t = k / steps, seg = len / steps;
            ang += (bend * 1.5) / steps;
            const nx = px + Math.cos(ang) * seg, ny = py + Math.sin(ang) * seg;
            const shade = 0.55 + 0.45 * t;
            bk.strokeStyle = `rgb(${52 * shade + g * 30},${96 * shade + g * 50},${44 * shade + g * 16})`;
            bk.lineWidth = 3.2 * (1 - t) + 1;
            bk.beginPath();
            bk.moveTo(px, py);
            bk.lineTo(nx, ny);
            bk.stroke();
            if (k > 2) {
              // Leaflets: longest a third of the way up, each a tapered blade swept toward the tip.
              const leaf = len * 0.2 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.7 + 3;
              bk.fillStyle = `rgb(${62 * shade + g * 36},${128 * shade + g * 52},${56 * shade + g * 18})`;
              for (const side of [-1, 1]) {
                const a = ang + side * 1.15, tx = nx + Math.cos(a) * leaf + Math.cos(ang) * leaf * 0.35, ty = ny + Math.sin(a) * leaf + Math.sin(ang) * leaf * 0.35;
                const wx = Math.cos(ang) * seg * 0.55, wy = Math.sin(ang) * seg * 0.55;
                bk.beginPath();
                bk.moveTo(nx - wx, ny - wy);
                bk.quadraticCurveTo((nx + tx) / 2 + wx, (ny + ty) / 2 + wy, tx, ty);
                bk.quadraticCurveTo((nx + tx) / 2, (ny + ty) / 2, nx + wx * 0.3, ny + wy * 0.3);
                bk.fill();
              }
            }
            px = nx;
            py = ny;
          }
        };
        // Cattails behind: two or three strap leaves, a stalk, the brown head near its top and a thin spike over that.
        for (let n = 0; n < 64; n++) {
          const r1 = hash(n * 3 + 1, 117), r2 = hash(n * 7 + 2, 129), r3 = hash(n * 11 + 5, 141), r4 = hash(n * 13 + 3, 153);
          const tall = BH * (0.68 + r2 * 0.3), lean = (r3 - 0.5) * 60, v = 0.75 + r4 * 0.25;
          across(r1 * BW, (x) => {
            for (let l = 0; l < 3; l++) {
              const ll = (hash(n * 5 + l, 71) - 0.5) * 150, lh = tall * (0.55 + hash(n + l * 9, 83) * 0.35), lw = 5 + hash(n * 3 + l, 97) * 4;
              const grad = bk.createLinearGradient(0, BH, 0, BH - lh);
              grad.addColorStop(0, `rgb(${40 * v},${70 * v},${42 * v})`);
              grad.addColorStop(1, `rgb(${118 * v},${158 * v},${84 * v})`);
              bk.fillStyle = grad;
              bk.beginPath();
              bk.moveTo(x - lw, BH);
              bk.quadraticCurveTo(x - lw * 0.6 + ll * 0.2, BH - lh * 0.6, x + ll, BH - lh);
              bk.quadraticCurveTo(x + lw * 0.6 + ll * 0.2, BH - lh * 0.6, x + lw, BH);
              bk.fill();
            }
            const topX = x + lean, topY = BH - tall;
            bk.strokeStyle = `rgb(${96 * v},${118 * v},${62 * v})`;
            bk.lineWidth = 4;
            bk.beginPath();
            bk.moveTo(x, BH);
            bk.quadraticCurveTo(x + lean * 0.3, BH - tall * 0.5, topX, topY);
            bk.stroke();
            // The head, along the stalk's last stretch.
            const hx = x + lean * 0.86, hy = BH - tall * 0.9, head = BH * (0.11 + r4 * 0.05);
            bk.save();
            bk.translate(hx, hy);
            bk.rotate(Math.atan2(lean * 0.6, tall * 0.5));
            const hg = bk.createLinearGradient(-9, 0, 9, 0);
            hg.addColorStop(0, `rgb(${58 * v},${36 * v},${22 * v})`);
            hg.addColorStop(0.45, `rgb(${112 * v},${72 * v},${42 * v})`);
            hg.addColorStop(1, `rgb(${84 * v},${50 * v},${28 * v})`);
            bk.fillStyle = hg;
            bk.beginPath();
            bk.roundRect(-9, -head / 2, 18, head, 9);
            bk.fill();
            bk.restore();
          });
        }
        // Ferns in front: a clump of fronds from one foot, fanned out both ways.
        for (let n = 0; n < 46; n++) {
          const r1 = hash(n * 3 + 2, 217), r2 = hash(n * 7 + 1, 229), fronds = 4 + Math.floor(hash(n * 5 + 3, 241) * 3);
          across(r1 * BW, (x) => {
            for (let f = 0; f < fronds; f++) {
              const spread = (f / (fronds - 1) - 0.5) * 2;
              frond(x + spread * 6, BH * (0.36 + r2 * 0.22) * (1 - Math.abs(spread) * 0.18), spread * 1.05 + (hash(n + f * 7, 251) - 0.5) * 0.3, hash(n * 9 + f, 263));
            }
          });
        }
      }
      for (let n = 0; n < (plan.isles ? 0 : 560); n++) {
        const r1 = hash(n * 3 + 1, 17), r2 = hash(n * 7 + 2, 29), r3 = hash(n * 11 + 5, 41), r4 = hash(n * 13 + 3, 53);
        const x0 = r1 * BW, tall = BH * (0.4 + r2 * r2 * 0.58), lean = (r3 - 0.5) * 110 * (0.35 + r2), wide = 1.3 + r4 * 1.7, v = 120 + r4 * 95;
        const grad = bk.createLinearGradient(0, BH, 0, BH - tall);
        grad.addColorStop(0, `rgb(${v * 0.5},${v * 0.5},${v * 0.6})`);
        grad.addColorStop(1, `rgb(${v},${v * 0.98},${Math.min(255, v * 1.08)})`);
        bk.fillStyle = grad;
        // Drawn three times across the seam, so the row repeats without a join.
        for (const off of [-BW, 0, BW]) {
          const x = x0 + off;
          bk.beginPath();
          bk.moveTo(x - wide, BH);
          bk.quadraticCurveTo(x - wide * 0.7 + lean * 0.15, BH - tall * 0.6, x + lean, BH - tall);
          bk.quadraticCurveTo(x + wide * 0.7 + lean * 0.15, BH - tall * 0.6, x + wide, BH);
          bk.fill();
        }
      }
      const blades = new THREE.CanvasTexture(bc);
      blades.colorSpace = THREE.SRGBColorSpace;
      blades.wrapS = THREE.RepeatWrapping;
      blades.anisotropy = 4;
      const card = new THREE.PlaneGeometry(1, 1, 1, 4);
      card.translate(0, 0.47, 0);
      const shade = new Float32Array(card.attributes.position!.count * 3);
      for (let i = 0; i < card.attributes.position!.count; i++) shade.fill(0.2 + 0.8 * Math.min(1, Math.max(0, card.attributes.position!.getY(i)) / 0.6) ** 1.2, i * 3, i * 3 + 3);
      card.setAttribute("color", new THREE.BufferAttribute(shade, 3));
      card.rotateX(-0.5);
      tufts.sort((a, b2) => a.z - b2.z);
      const mat = new THREE.MeshBasicMaterial({ map: blades, alphaTest: 0.1, transparent: true, side: THREE.DoubleSide, vertexColors: true });
      // Each card shows its own stretch of the row: a fifth of it, starting anywhere. In the dark the grass keeps
      // its own pale colour (the night's light divided by itself is one); by a fire or a lantern it warms with the ground under it.
      rowShader(mat, 0.2, "1.0 + (min(nightGlow / vec3(0.6275, 0.5647, 0.6275), vec3(4.0)) - 1.0) * 0.28");
      const field = new THREE.InstancedMesh(card, mat, tufts.length), cuts = new Float32Array(tufts.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), sc = new THREE.Vector3(), tint = new THREE.Color();
      const upright = new THREE.Vector3(0, 1, 0);
      tufts.forEach((p, i) => {
        // Each card is turned a little about its foot, so the rows don't all run dead level and end in steps.
        // (Lighthouse Point: ferns and cattails, not a hayfield. Taller, in uneven clumps, some standing half again over their neighbours.)
        const wild = plan.isles ? 1.35 + (hash(Math.round(p.x / 2.5) * 3 + 1, Math.round(p.z / 2.5) * 7 + 2) > 0.6 ? 0.45 : 0) + hash(i * 3 + 5, i * 11 + 1) * 0.25 : 1;
        m.compose(at.set(p.x, p.y ?? 0, p.z), q.setFromAxisAngle(upright, (hash(i * 7 + 1, i * 3 + 2) - 0.5) * 0.7), sc.set(p.sx! * 1.3, p.sy! * 1.05 * wild, 1));
        field.setMatrixAt(i, m);
        const v = 0.62 + p.rot! * 0.3;
        // (The ferns and cattails carry their own greens: only each card's brightness varies, and they are lifted a little to show at night.)
        const lift = plan.isles ? 1.25 : 1;
        field.setColorAt(i, tint.setRGB(v * lift, v * lift, v * lift));
        cuts[i] = hash(i * 5 + 3, i * 3 + 1);
      });
      card.setAttribute("aCut", new THREE.InstancedBufferAttribute(cuts, 1));
      field.frustumCulled = false;
      g.add(asPlant(field));
    }
    lay("flower-clump", flowers, false);

    // Teleport stones: an old carved standing stone in a violet pool of light.
    // (Lighthouse Point's teleporters, one way only, stand only where they're stepped on; its escapes home have a gold pool.)
    const stones: Spot[] = [], homeStones: Spot[] = [], dangerStones: Spot[] = [];
    const pads: [number, number, string, string][] = [
      ...(shrine.gimmicks.stones ?? []).flatMap(([ax, ay, bx, by]) => [[ax!, ay!], [bx!, by!]]),
    ].map(([x, y]) => [x!, y!, "#b478ff", "rgba(150,90,255,0.5)"]);
    // (A teleporter that lands you on the lighthouse island, among the nightshades, is marked for danger: red, on a stone of its own. Ladi, 22 Dec.)
    for (const [x, y, tx, ty] of shrine.gimmicks.portals ?? []) {
      // (Held back until its stone is approved: DANGER_STONE turns the red marking and the model on together.)
      const toLight = DANGER_STONE && !!plan.isles && Math.hypot(tx! - c.x, ty! - c.y) <= plan.isles.light;
      pads.push(toLight ? [x!, y!, "#ff4a3a", "rgba(255,70,50,0.5)"] : [x!, y!, "#b478ff", "rgba(150,90,255,0.5)"]);
    }
    for (const [x, y] of shrine.gimmicks.escapes ?? []) pads.push([x!, y!, "#ffcf6a", "rgba(255,190,90,0.5)"]);
    for (const [sx, sy, hue, pool] of pads) {
      const x = this.worldX(b, sx), z = this.worldZ(b, sy), y0 = plan.isles ? this.groundY(b, sx, sy) : 0;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0.55 }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, y0 + 0.05, z);
      g.add(disc);
      const glow = glowSprite(hue, 2.6, 0.6);
      glow.position.set(x, y0 + 1.0, z);
      g.add(glow);
      this.seeThrough.pad(disc, glow, g);
      (hue === "#ffcf6a" ? homeStones : hue === "#ff4a3a" ? dangerStones : stones).push({ x, y: y0, z: z - 0.15 });
      pools.push([sx, sy, 3, pool]);
    }
    // (Lighthouse Point's stones are its own: a mossy stone with a violet spiral for the teleporters, and a sandstone
    // one with a gold house carved on it for the escapes home. Both runes face the view.)
    lay(plan.isles ? "lighthouse-point/portal-stone" : "boundary-stone", stones, true, 0.3, true);
    lay(plan.isles ? "lighthouse-point/escape-stone" : "boundary-stone", homeStones, true, 0.3, true);
    lay("lighthouse-point/danger-stone", dangerStones, true, 0.85, true);
    // Lantern lines: a tall post at each end with a blue lamp, the cable hung between them, and a seat waiting by
    // each post to ride it in.
    const posts: Spot[] = [], ropes: THREE.BufferGeometry[] = [], parked: ParkedSeat[] = [];
    this.cables = [];
    for (const [p0, p1] of plan.lines) {
      // A cable is strung to clear the land under it, by the chair, its rider's dangling feet and a little air.
      // Hills are drawn afresh each round and may lie under a line. Where one does, the cable is drawn tighter first
      // (it always sags a little), and after that its posts stand taller.
      const ax = c.x + p0![0]!, ay = c.y + p0![1]!, ux = p1![0]! - p0![0]!, uy = p1![1]! - p0![1]!, n = Math.max(12, Math.ceil(Math.hypot(ux, uy)));
      const need = Array.from({ length: n + 1 }, (_, k) => {
        const x = ax + (ux * k) / n, y = ay + (uy * k) / n;
        return this.groundY(b, x, y) + (tl(Math.round(x), Math.round(y)) === Tile.Wall ? CABLE_OVER_CORN : CABLE_CLEAR);
      });
      const dip = (k: number) => Math.sin((Math.PI * k) / n);
      let sag = CABLE_SAG, top = CABLE_TOP;
      need.forEach((h, k) => { if (dip(k) > 0.05) sag = Math.min(sag, (top - h) / dip(k)); });
      sag = Math.max(0.3, sag);
      need.forEach((h, k) => { top = Math.max(top, h + sag * dip(k)); });
      this.cables.push({ ax, ay, ux, uy, top, sag });
      const ends = [p0!, p1!].map((q) => new THREE.Vector3(this.worldX(b, c.x + q[0]!), top, this.worldZ(b, c.y + q[1]!)));
      ends.forEach((e, i) => {
        const o = ends[1 - i]!;
        posts.push({ x: e.x, z: e.z, rot: Math.atan2(o.x - e.x, o.z - e.z), sy: top / POST_H });
        pools.push([c.x + (i ? p1! : p0!)[0]!, c.y + (i ? p1! : p0!)[1]!, 3.5, "rgba(110,190,255,0.45)"]);
        const lamp = glowSprite("#8fdcff", 1.5, 0.8);
        lamp.position.set(e.x, top + (0.39 * top) / POST_H, e.z);
        g.add(lamp);
      });
      const pts = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24, v = ends[0]!.clone().lerp(ends[1]!, t);
        v.y -= sag * Math.sin(Math.PI * t);
        return v;
      });
      // The cable is a thin rope. It is drawn fatter the further out the view is (ROPE_THIN and up), so it reads
      // from across the field without turning into a bar close up.
      ropes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, ROPE_THIN, 5, false));
      // A seat hangs a tile in from each post, facing down the line.
      const len = Math.hypot(ux, uy) || 1;
      for (const end of [0, 1]) {
        const t = end ? 1 - 1 / len : 1 / len, dir = end ? -1 : 1, x = ax + ux * t, y = ay + uy * t;
        const pos = new THREE.Vector3(this.worldX(b, x), top - sag * Math.sin(Math.PI * t) - RIDE_DROP, this.worldZ(b, y));
        parked.push({ line: this.cables.length - 1, x, y, pos, yaw: Math.atan2(ux * dir, uy * dir), off: false, riderYaw: 0, turn: 0, t: 1 });
      }
    }
    if (ropes.length) {
      const ropeMat = new THREE.MeshBasicMaterial({ color: "#8fdcff", transparent: true, opacity: 0.85 });
      // Seen from the south, a cable that runs toward the view passes in front of whoever rides under it, from
      // their head to their feet. That stretch is left out, so the line never cuts across a rider or a seat: it
      // runs to the trolley, and comes out again from under their feet.
      ropeMat.onBeforeCompile = (sh) => {
        sh.uniforms.uGrow = this.ropeGrow;
        sh.uniforms.uSeats = this.ropeSeats;
        sh.uniforms.uToCam = this.ropeToCam;
        sh.vertexShader =
          "uniform float uGrow;\nvarying vec2 vRopeAt;\n" +
          sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  transformed += normalize( normal ) * uGrow;\n  vRopeAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;");
        sh.fragmentShader =
          `uniform vec3 uSeats[ ${ROPE_SEATS} ];\nuniform vec2 uToCam;\nvarying vec2 vRopeAt;\n` +
          sh.fragmentShader.replace(
            "#include <color_fragment>",
            `#include <color_fragment>
  for ( int i = 0; i < ${ROPE_SEATS}; i ++ ) {
    if ( uSeats[ i ].z < 0.5 ) continue;
    vec2 d = vRopeAt - uSeats[ i ].xy;
    float along = dot( d, uToCam ), across = abs( d.x * uToCam.y - d.y * uToCam.x );
    diffuseColor.a *= 1.0 - ( 1.0 - smoothstep( 0.55, 0.8, across ) ) * smoothstep( 0.12, 0.3, along ) * ( 1.0 - smoothstep( ${(RIDE_DROP * 0.72).toFixed(2)}, ${(RIDE_DROP * 0.72 + 0.25).toFixed(2)}, along ) );
  }`,
          );
      };
      ropeMat.customProgramCacheKey = () => "harvest-rope";
      const rope = new THREE.Mesh(mergeGeometries(ropes)!, ropeMat);
      for (const r of ropes) r.dispose();
      rope.frustumCulled = false;
      rope.name = "lantern-lines";
      g.add(rope);
      const chair = chairParts(), im = new THREE.InstancedMesh(chair.geo, chair.mat, parked.length);
      parked.forEach((s, i) => im.setMatrixAt(i, seatMatrix(s.pos, s.yaw)));
      im.castShadow = true;
      im.frustumCulled = false;
      g.add(im);
      this.parked = { im, at: parked };
      this.ropeSeats.value.forEach((v, i) => (i < parked.length && i < ROPE_SEATS - 8 ? v.set(this.worldX(b, parked[i]!.x), this.worldZ(b, parked[i]!.y), 1) : v.set(0, 0, 0)));
    }
    lay("zip-post", posts);
    // Lighthouse Point's tiers: the bank between two of them is steep earth (see the rise table above) with rocks
    // lying along it, tumbled and half buried, so it reads as ground you can't climb. The rocks stop where a way up
    // climbs: that gap, and the easy slope through it, is the path.
    if (plan.isles) {
      const rocks: THREE.Matrix4[] = [];
      // (A teleporter's stone has no tier of its own: it counts as the ground round it, so no rocks ring it.)
      const lv = (x: number, y: number): number => (tl(x, y) === Tile.Stone ? Math.max(...([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([ex, ey]) => (tl(x + ex, y + ey) === Tile.Stone ? 0 : b.level(pt(x + ex, y + ey))))) : b.level(pt(x, y)));
      const byStair = (x: number, y: number) => {
        for (let ey = -1; ey <= 1; ey++) for (let ex = -1; ex <= 1; ex++) if (tl(x + ex, y + ey) === Tile.Stair) return true;
        return false;
      };
      // (A brazier up on a tier stands on its own patch of the ground below: no bank round that.)
      const nearBrazier = (x: number, y: number) => {
        for (let ey = -2; ey <= 2; ey++) for (let ex = -2; ex <= 2; ex++) if (tl(x + ex, y + ey) === Tile.Brazier) return true;
        return false;
      };
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const here = lv(x, y);
          if (here < 1 || tl(x, y) === Tile.Stair || byStair(x, y)) continue;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const n = tl(x + dx, y + dy);
            if (n === Tile.Stair || n === Tile.Water || lv(x + dx, y + dy) >= here || nearBrazier(x + dx, y + dy) || byStair(x + dx, y + dy)) continue;
            // Two or three to an edge, each its own size and turn, sat into the slope between the two heights.
            const count = 2 + (hash(x * 7 + dx, y * 11 + dy) > 0.55 ? 1 : 0);
            for (let k = 0; k < count; k++) {
              const r1 = hash(x * 13 + k * 5 + dx, y * 17 + dy), r2 = hash(x * 3 + dy + k, y * 29 + dx * 7), r3 = hash(x + k * 31, y * 5 + dx + dy * 3);
              const along = (k + 0.5) / count - 0.5 + (r1 - 0.5) * 0.25, out = 0.3 + r2 * 0.4;
              const fx = x + dx * out + (dx ? 0 : along), fy = y + dy * out + (dy ? 0 : along), size = 0.34 + r3 * 0.42;
              e.set(r1 * 6.28, r2 * 6.28, r3 * 6.28);
              m.compose(new THREE.Vector3(this.worldX(b, fx), this.groundY(b, fx, fy) + size * 0.12, this.worldZ(b, fy)), q.setFromEuler(e), new THREE.Vector3(size * (0.8 + r2 * 0.5), size * (0.55 + r1 * 0.3), size));
              rocks.push(m.clone());
            }
          }
        }
      if (rocks.length) {
        const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, flatShading: true }), rocks.length);
        const tint = new THREE.Color();
        rocks.forEach((mm, i) => {
          im.setMatrixAt(i, mm);
          im.setColorAt(i, tint.setHSL(0.07 + hash(i, 3) * 0.04, 0.12 + hash(i, 5) * 0.1, 0.36 + hash(i, 7) * 0.16));
        });
        im.castShadow = im.receiveShadow = true;
        im.frustumCulled = false;
        g.add(im);
      }
    }
    // Lantern poles down both sides of every avenue, each lantern hung out over the way. Where the cart's track runs
    // by (it comes down every avenue to the fire, and leaves it for a leaf some way out), a pole stands back from it:
    // a little further out or in, whichever is nearest, so the cart and its bed pass clear.
    const poles: Spot[] = [];
    // (Lighthouse Point has no avenues.)
    for (const [ux, uy] of plan.isles ? [] : ([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const))
      // (From where the avenue begins: none stand in the dark plaza round the fire.)
      for (let d = Math.ceil((HARVEST.plaza + HARVEST.plazaFade) / Math.SQRT2) + 1; d < plan.home - 3; d += 6)
        for (const side of [1, -1]) {
          const edge = bandHalf(plan, ux * d, uy * d), nx = (-uy * side) / Math.SQRT2, ny = (ux * side) / Math.SQRT2;
          const stand = [0.9, 1.4, 0.4, 1.9, 2.4, 2.9, 3.4, 3.9]
            .map((out) => [Math.round(c.x + ux * d + nx * (edge + out)), Math.round(c.y + uy * d + ny * (edge + out))] as const)
            .find(([x, y]) => tl(x, y) === Tile.Floor && railGap(plan, x - c.x, y - c.y) >= RAIL_HALF + 0.9);
          if (!stand) continue;
          const [px, py] = stand;
          const x = this.worldX(b, px), z = this.worldZ(b, py);
          poles.push({ x, z, rot: Math.atan2(-nx, -ny) });
          pools.push([px - nx * 0.8, py - ny * 0.8, 5, "rgba(255,190,110,0.45)"]);
          if (this.low) continue;
          const lamp = glowSprite("#ffd890", 1.6, 0.55);
          lamp.position.set(x - nx * 0.5, 2.3, z - ny * 0.5);
          g.add(lamp);
        }
    lay("lantern-pole", poles);

    // An iron fire basket in every brazier but the centre's, which has the shrine's own.
    const baskets: Spot[] = [], towers: Spot[] = [];
    for (const h of shrine.hearths) {
      if (Math.max(Math.abs(h.x - c.x), Math.abs(h.y - c.y)) <= 1) continue;
      const x = this.worldX(b, h.x), z = this.worldZ(b, h.y), up = this.groundY(b, h.x, h.y);
      // Lighthouse Point's homes take no wisps, so no fire burns there to be mistaken for a brazier (Ladi, 22 Dec):
      // a tall timber lantern tower stands at each (modelled, 6.5 tall, its glass lamp at 5.7), with a steady pale lamp and no flame.
      if (plan.isles && Math.abs(Math.abs(h.x - c.x) - plan.home) <= 1 && Math.abs(Math.abs(h.y - c.y) - plan.home) <= 1) {
        towers.push({ x, y: up, z });
        const halo = glowSprite("#fff0c0", 4.2, 0.5);
        halo.position.set(x, up + 5.7, z);
        g.add(halo);
        pools.push([h.x, h.y, 8, "rgba(255,236,190,0.8)"]);
        continue;
      }
      baskets.push({ x, y: up, z, sx: 1.25, sy: 1.25, sz: 1.25 });
      pools.push([h.x, h.y, 8, "rgba(255,160,70,0.95)"]);
      const fire = particles(this.low ? 30 : 70, "#ffb347", "#ff3a10", 0.5, 1.3, 0.25, 0.45);
      fire.position.set(x, up + 1.15, z);
      this.timeUniforms.push((fire.material as THREE.ShaderMaterial).uniforms.uTime as { value: number });
      g.add(fire);
      const glow = glowSprite("#ff8a30", 3.2, 0.22);
      glow.position.set(x, up + 1.5, z);
      g.add(glow);
    }
    lay("fire-basket", baskets);
    lay("lighthouse-point/lantern-tower", towers);
    // The heart of the cross: the festival bonfire, a great stack of timber, where the stone brazier stands on other maps.
    // (Lighthouse Point's middle is the lighthouse island's top tier, raised ground: the fire stands on it, not at sea level
    // inside the hill, where all but a few sparks of it was buried (Ladi, 22 Dec). Smaller there, to sit between the tower's legs.)
    const fireSize = plan.isles ? 1.25 : 2.2;
    lay("bonfire", [{ x: this.worldX(b, c.x), y: this.groundY(b, c.x, c.y), z: this.worldZ(b, c.y), sx: fireSize, sy: fireSize, sz: fireSize }]);
    // Its firelight reaches only a few tiles: the plaza round it is dark, and no safer for the fire (Ladi, 21 Dec).
    pools.push(plan.isles ? [c.x, c.y, 8, "rgba(255,160,70,0.95)"] : [c.x, c.y, 5, "rgba(255,150,70,0.35)"]);

    // Far off, past the last furrow: the plain runs on to a ring of snow-capped mountains, and one tall tower.
    // It is a disc with the field cut out of it, so that none of it lies under the field: seen from far off (the
    // lobby's backdrop), a slice of a whole disc showed through the ground as a black wedge from the centre.
    const disc = new THREE.Shape();
    disc.absarc(0, 0, Math.max(W, H) / 2 + 460, 0, Math.PI * 2, false);
    const hx = W / 2 - 1, hz = H / 2 - 1;
    disc.holes.push(new THREE.Path([new THREE.Vector2(-hx, -hz), new THREE.Vector2(-hx, hz), new THREE.Vector2(hx, hz), new THREE.Vector2(hx, -hz)]));
    const apron = new THREE.Mesh(new THREE.ShapeGeometry(disc, 48), new THREE.MeshBasicMaterial({ color: "#1c140f" }));
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -1.6;
    g.add(apron);
    const range: Spot[] = [], far = Math.max(W, H) / 2;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + hash(i, 3) * 0.3, r = far + 250 + hash(i, 5) * 80, sc = 1.8 + hash(i, 7) * 1.2;
      range.push({ x: Math.cos(a) * r, y: -2, z: Math.sin(a) * r, rot: hash(i, 9) * 6, sx: sc * 1.3, sy: sc, sz: sc * 1.3 });
    }
    lay("far-mountain", range, false);
    lay("far-tower", [{ x: far * 0.55, y: -1, z: -(far + 110), sx: 2, sy: 2, sz: 2 }], false);

    // The ground itself: furrowed earth in the dark quarters, packed earth down the avenues, bare cold soil under
    // the grass. It takes no light from the sky. Night is painted in, with a warm pool round every fire and lantern.
    {
      const L = 4, lc = document.createElement("canvas");
      lc.width = W * L;
      lc.height = H * L;
      const lk = lc.getContext("2d")!;
      lk.fillStyle = "rgb(50,45,50)";
      lk.fillRect(0, 0, W * L, H * L);
      lk.globalCompositeOperation = "lighter";
      for (const [tx, ty, r, col] of pools) {
        const px = (tx + 0.5) * L, py = (ty + 0.5) * L, grad = lk.createRadialGradient(px, py, 0, px, py, r * L);
        grad.addColorStop(0, col);
        grad.addColorStop(0.45, col.replace(/[\d.]+\)$/, (a) => `${parseFloat(a) * 0.35})`));
        grad.addColorStop(1, "rgba(0,0,0,0)");
        lk.fillStyle = grad;
        lk.fillRect(px - r * L, py - r * L, r * L * 2, r * L * 2);
      }
      const light = new THREE.CanvasTexture(lc);
      light.colorSpace = THREE.NoColorSpace;
      nightLight.value = light;
      const maskTex = new THREE.DataTexture(mask, W * M, H * M, THREE.RGBAFormat);
      maskTex.magFilter = maskTex.minFilter = THREE.LinearFilter;
      maskTex.needsUpdate = true;
      // The moss's speckles, painted once on a square that repeats every four tiles: spots a fifth of a tile across,
      // each one of six greens from deep forest shade to a yellow lichen, with finer flecks of another green strewn
      // over them. (Worked out in the shader instead, the same pattern cost some fifty sines for every pixel of
      // ground, mossy or not; this way it is one more lookup. Far off, the sheet's smaller copies blend it to one green.)
      const SP = 512, SPAN = 4, speck = new Uint8Array(SP * SP * 4);
      {
        const GREENS = [[0.06, 0.15, 0.09], [0.12, 0.24, 0.15], [0.08, 0.21, 0.18], [0.19, 0.27, 0.11], [0.17, 0.3, 0.18], [0.24, 0.31, 0.12]];
        const greenOf = (k: number) => GREENS[k < 0.24 ? 0 : k < 0.46 ? 1 : k < 0.62 ? 2 : k < 0.78 ? 3 : k < 0.92 ? 4 : 5]!;
        /** Points strewn one to a square of an n-by-n grid that wraps round; the answer is the number kept by the point nearest (u, v). */
        const strew = (n: number, salt: number) => {
          const px = new Float32Array(n * n), py = new Float32Array(n * n), own = new Float32Array(n * n);
          for (let j = 0; j < n; j++)
            for (let i = 0; i < n; i++) {
              px[j * n + i] = hash(i * 3 + salt, j * 7 + 1);
              py[j * n + i] = hash(i * 5 + 2, j * 11 + salt);
              own[j * n + i] = hash(i * 13 + salt * 3, j * 17 + 5);
            }
          return (u: number, v: number) => {
            const gx = u * n, gy = v * n, ix = Math.floor(gx), iy = Math.floor(gy);
            let best = 9, at = 0;
            for (let ey = -1; ey <= 1; ey++)
              for (let ex = -1; ex <= 1; ex++) {
                const k = ((iy + ey + n) % n) * n + ((ix + ex + n) % n), d = Math.hypot(ix + ex + px[k]! - gx, iy + ey + py[k]! - gy);
                if (d < best) (best = d), (at = k);
              }
            return own[at]!;
          };
        };
        const spotOf = strew(SPAN * 5, 3), fleckOf = strew(SPAN * 13, 31);
        // (Kept as sRGB, which spends its steps on the dark end, where all six greens are.)
        const enc = (lin: number) => Math.round(255 * (lin <= 0.0031308 ? lin * 12.92 : 1.055 * lin ** (1 / 2.4) - 0.055));
        for (let y = 0; y < SP; y++)
          for (let x = 0; x < SP; x++) {
            const u = (x + 0.5) / SP, v = (y + 0.5) / SP, fleck = fleckOf(u, v);
            const green = (fleck * 7) % 1 < 0.45 ? greenOf(fleck) : greenOf(spotOf(u, v)), o = (y * SP + x) * 4;
            speck[o] = enc(green[0]!);
            speck[o + 1] = enc(green[1]!);
            speck[o + 2] = enc(green[2]!);
            speck[o + 3] = 255;
          }
      }
      const speckTex = new THREE.DataTexture(speck, SP, SP, THREE.RGBAFormat);
      speckTex.colorSpace = THREE.SRGBColorSpace;
      speckTex.wrapS = speckTex.wrapT = THREE.RepeatWrapping;
      speckTex.magFilter = THREE.LinearFilter;
      speckTex.minFilter = THREE.LinearMipmapLinearFilter;
      speckTex.generateMipmaps = true;
      speckTex.anisotropy = 4;
      speckTex.needsUpdate = true;
      const uniforms = {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        tEarth: { value: tex("textures/harvest-earth.webp", 1) },
        tDirt: { value: tex("textures/harvest-dirt.webp", 1) },
        tMask: { value: maskTex },
        tLight: { value: light },
        tSpeck: { value: speckTex },
        uTiles: { value: new THREE.Vector2(W, H) },
        // Lighthouse Point: wild islands, not a ploughed field (no furrows, sand by the sea, scrub inland).
        uWild: { value: plan.isles ? 1 : 0 },
      };
      // Two squares to the tile, lifted over the hills and sunk into the hollows.
      const geo = new THREE.PlaneGeometry(W, H, W * 2, H * 2), gp = geo.attributes.position!;
      for (let i = 0; i < gp.count; i++) gp.setZ(i, riseAt(gp.getX(i) + W / 2 - 0.5, H / 2 - 0.5 - gp.getY(i)) * HIGH_Y);
      geo.computeVertexNormals();
      const ground = new THREE.Mesh(
        geo,
        new THREE.ShaderMaterial({
          uniforms,
          fog: true,
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vLand;
            #include <fog_pars_vertex>
            void main() {
              vUv = uv;
              // Which way the ground leans north to south, how level it is (the plane lies on its back, so its up is z), and how high.
              vLand = vec3(normal.y, normal.z, position.z);
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }`,
          fragmentShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vLand;
            uniform sampler2D tEarth, tDirt, tMask, tLight, tSpeck;
            uniform vec2 uTiles;
            uniform float uWild;
            #include <fog_pars_fragment>
            float dot2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            // Soft blotches, about one to a unit.
            float patchy(vec2 p) {
              vec2 i = floor(p), f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(mix(dot2(i), dot2(i + vec2(1.0, 0.0)), f.x), mix(dot2(i + vec2(0.0, 1.0)), dot2(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            void main() {
              vec2 t = vUv * uTiles;
              // Furrows: the texture has four to its square, laid over two tiles, so two furrows to a tile.
              vec3 earth = texture2D(tEarth, t / 2.0).rgb;
              // Two sizes of the same packed earth, one turned, so its repeat doesn't show down a long avenue.
              vec3 dirt = mix(texture2D(tDirt, t / 3.0).rgb, texture2D(tDirt, vec2(t.y, -t.x) / 7.3 + 0.37).rgb, 0.5);
              earth *= 0.8 + 0.4 * texture2D(tDirt, t / 11.0).g * 2.0;
              vec4 m = texture2D(tMask, vUv);
              // Under the grass: no furrows. Old matted ground, mottled at two sizes.
              float fineMat = texture2D(tDirt, t / 2.3 + 0.21).g, wideMat = texture2D(tDirt, vec2(-t.y, t.x) / 5.7).r;
              // The field's own earth, with patches of dark moss where old growth has taken it.
              // (Patches with edges: moss stops where it stops, broken by small bites, not faded out.)
              float moss = smoothstep(0.495, 0.525, patchy(t / 5.0) * 0.62 + patchy(t / 1.1 + 7.0) * 0.26 + patchy(t * 3.3 + 1.0) * 0.12);
              // The bare part is the field's own earth, only never furrowed: the same soil, its ridges and shadows smoothed away.
              vec3 bare = mix(texture2D(tEarth, t / 2.0, 5.0).rgb, earth, 0.25) * (0.8 + 0.4 * patchy(t * 2.1 + 3.0));
              // The moss is speckled, from its painted sheet.
              vec3 mossy = texture2D(tSpeck, t / ${SPAN.toFixed(1)}).rgb;
              vec3 turf = mix(bare, mossy * (0.75 + 0.5 * patchy(t * 2.1 + 3.0)) * (0.7 + 0.6 * fineMat * wideMat * 2.0), moss);
              // The patch meets the ploughed earth along a line, ragged at the scale of a clod, where the plough stopped.
              float onTurf = smoothstep(0.44, 0.56, m.g + (patchy(t * 2.6 + 11.0) - 0.5) * 0.5 + (patchy(t * 7.0) - 0.5) * 0.2);
              vec3 col = mix(earth, turf, onTurf);
              float wildFace = 0.0;
              if (uWild > 0.5) {
                // Unexplored islands: nothing was ever ploughed here. Rough matted scrub over dark earth, bare in
                // patches, and pale sand along the water.
                float scrub = smoothstep(0.40, 0.47, patchy(t / 6.0 + 3.0) * 0.55 + patchy(t / 1.7 + 9.0) * 0.3 + patchy(t * 2.9) * 0.15);
                // (The earth with its ridges blurred right away, and darker and greyer than a field's.)
                vec3 wildEarth = texture2D(tEarth, t / 2.0, 6.0).rgb * (0.75 + 0.4 * patchy(t * 2.1 + 3.0)) * (0.8 + 0.4 * dirt.g) * vec3(0.72, 0.74, 0.78);
                vec3 wildTurf = mossy * vec3(0.8, 0.95, 0.75) * (0.7 + 0.5 * patchy(t * 2.1 + 3.0)) * (0.7 + 0.6 * fineMat * wideMat * 2.0);
                col = mix(wildEarth, wildTurf, max(scrub, onTurf * 0.6));
                vec3 sand = vec3(0.60, 0.53, 0.40) * (0.75 + 0.5 * dirt.g) * (0.9 + 0.2 * patchy(t * 4.0));
                col = mix(col, sand, m.a);
                // A bank between two tiers is too steep for anything to grow on: bare rock in rough beds, earth-brown
                // near its foot and paler toward its lip, with a dark seam where two beds meet. This is what shows the drop.
                float face = smoothstep(0.10, 0.34, 1.0 - clamp(vLand.y, 0.0, 1.0));
                float bed = vLand.z * 2.6 + patchy(t * 0.9) * 0.9;
                float seam = smoothstep(0.0, 0.12, abs(fract(bed) - 0.5));
                vec3 rock = mix(vec3(0.105, 0.085, 0.07), vec3(0.20, 0.18, 0.165), patchy(vec2(floor(bed) * 7.3, t.x * 0.6 + t.y * 0.6))) * (0.55 + 0.45 * seam) * (0.8 + 0.4 * dirt.g);
                // Dark at its foot and paler toward its lip, so each bank reads as a wall of rock standing up.
                rock *= mix(0.45, 1.25, smoothstep(0.05, 0.95, fract(vLand.z / 1.5 - 0.03)));
                col = mix(col, rock, face);
                wildFace = face;
              }
              col = mix(col, dirt * vec3(1.15, 1.1, 1.0), m.r);
              vec3 lit = texture2D(tLight, vUv).rgb * 3.2;
              // Corn keeps the ground under it, and a little way round it, in its own shade.
              lit *= 1.0 - mix(0.5, 0.62, uWild) * smoothstep(0.05, 0.9, m.b);
              // The avenues hold a little lantern warmth along their whole run, so they read from far off.
              lit += vec3(0.30, 0.22, 0.13) * m.r;
              // Hills: slopes that face the view catch the night's light, those turned away fall into shade,
              // and the crowns stand a little paler than the field.
              // Any slope is darker than level ground, so a rise or a dip reads from far off; a hollow's floor lies in shadow.
              float steep = 1.0 - clamp(vLand.y, 0.0, 1.0);
              lit *= max(0.3, 1.0 + clamp(vLand.z, -1.2, 1.8) * 0.22 - vLand.x * 0.9 * (1.0 - wildFace * 0.6) - smoothstep(0.004, 0.07, steep) * 0.42 * (1.0 - wildFace * 0.75));
              // (A rock face is seen by the night's own light as well, or a bank turned from every lantern would be a black band.)
              lit = max(lit, vec3(0.36, 0.34, 0.42) * wildFace);
              lit = mix(lit, min(lit, vec3(1.6)), wildFace);
              gl_FragColor = vec4(col * lit, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
              #include <fog_fragment>
            }`,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = 0.02;
      g.add(ground);
    }

    // The Harvest Cart: a flat rail truck carrying a brazier. Plain shapes stand in until its model is in.
    const CART_WIDE = 1 / 0.55, CART_BOWL = 1.3, CART_SOGNI = 1.2, CART_COALS = { x: -0.05, y: 1.58, z: 0.09 };
    const cart = new THREE.Group(), standIn = new THREE.Group();
    cart.add(standIn);
    const wood = new THREE.MeshStandardMaterial({ color: "#6a4526", roughness: 0.9 });
    const iron = new THREE.MeshStandardMaterial({ color: "#3a3640", metalness: 0.7, roughness: 0.45 });
    const part = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      standIn.add(mesh);
      return mesh;
    };
    part(new THREE.BoxGeometry(1.9, 0.12, 2), wood, 0, 0.4, 0);
    part(new THREE.CylinderGeometry(0.85, 0.4, 0.5, 20), iron, 0, 0.83, 0);
    // Its fire stands in the bowl, whose rim is 1.08 up.
    const fire = particles(this.low ? 60 : 140, "#ffd070", "#ff4a10", 0.7, 1.7, 0.3, 0.62);
    fire.position.set(0, 1.08, 0);
    this.timeUniforms.push((fire.material as THREE.ShaderMaterial).uniforms.uTime as { value: number });
    cart.add(fire);
    // A glow over the fire, small enough to leave the deck its own colour.
    const glow = glowSprite("#ffb040", 2.4, 0.24);
    glow.position.set(0, 2, 0);
    cart.add(glow);
    // Its own light warms whoever stands by it; set high and kept low, so it does not bleach the deck under it.
    const light = new THREE.PointLight("#ffb050", 3, 14, 1.6);
    light.position.set(0, 3, 0);
    cart.add(light);
    const wheels: THREE.Object3D[] = [], embers: THREE.MeshStandardMaterial[] = [];
    withModel("dark-harvest/harvest-cart", (o) => {
      cart.remove(standIn);
      cart.add(o);
      // The Sogni cart (a plank trolley with a tall iron brazier) is drawn whole, a size up so it fills its two
      // tiles, with its wheels set out onto the rails; its fire sits in its coals, higher than the old bowl's.
      // (Told apart from the code-built wagon by that one's "harvest_fire" ember bed.)
      let built = false;
      o.traverse((n) => {
        const m = (n as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && m.name === "harvest_fire") built = true;
      });
      if (!built) {
        o.scale.setScalar(CART_SOGNI);
        o.traverse((n) => {
          if (!/^wheel_\d/.test(n.name)) return;
          n.position.z = (Math.sign(n.position.z) * RAIL_GAUGE) / CART_SOGNI;
          wheels.push(n);
        });
        fire.position.set(CART_COALS.x * CART_SOGNI, CART_COALS.y * CART_SOGNI, CART_COALS.z * CART_SOGNI);
        glow.position.set(fire.position.x, fire.position.y + 0.9, fire.position.z);
        light.position.y = fire.position.y + 1.9;
        return;
      }
      // The kit's cart is a narrow wagon, two long and one wide. Here it fills two tiles by two: its deck and
      // frame are drawn out sideways to the square, its fire bowl grown to suit and kept round, and its wheels
      // set out onto the rails. (Once for the model: every round's cart shares the one shape.)
      o.traverse((n) => {
        if (/^wheel_\d/.test(n.name)) {
          n.position.z = Math.sign(n.position.z) * RAIL_GAUGE;
          wheels.push(n);
          return;
        }
        const geo = (n as THREE.Mesh).isMesh && !/^wheel_\d/.test(n.parent?.name ?? "") ? (n as THREE.Mesh).geometry : null;
        // Its bed of embers is this cart's own to bank down (the model's material is shared between rounds).
        const mat = geo ? ((n as THREE.Mesh).material as THREE.MeshStandardMaterial) : null;
        if (mat && mat.name === "harvest_fire") embers.push(((n as THREE.Mesh).material = mat.clone()));
        if (!geo || geo.userData.squared) return;
        geo.userData.squared = true;
        const at = geo.attributes.position!;
        for (let i = 0; i < at.count; i++) {
          const x = at.getX(i), y = at.getY(i), z = at.getZ(i);
          // Above the deck (and the foot of the bowl's stem on it) is the brazier; the rest is the wagon.
          if (y > 0.47 || (y > 0.4 && Math.hypot(x, z) < 0.45)) at.setXYZ(i, x * CART_BOWL, y, z * CART_BOWL);
          else at.setZ(i, z * CART_WIDE);
        }
        at.needsUpdate = true;
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
      });
    });
    cart.visible = false;
    g.add(cart);
    this.harvest = { cart, yaw: 0, wheels, embers, at: null, arches: null, marks: [], leaps: [], shapes: new Map(), rings: new Map() };
    loadRoamerModel();
    loadMaskModels();
  }

  private drawHarvest(st: DrawState, time: number) {
    const hv = this.harvest!, c = st.snap.harvest?.cart, b = st.shrine.board, plan = st.shrine.gimmicks.harvest;
    this.drawHarvestRoles(st, time);
    hv.cart.visible = !!c && !!plan;
    if (!c || !plan) return;
    // It rides its line, not the middles of its tiles, so it rounds a curve as its rails do.
    const here = cartOnLine(b, plan, c.i, c.pi, st.t);
    const xy = (d: number) => { const [x, y] = railXY(plan, here + d); return [b.center.x + x, b.center.y + y] as const; };
    // Its two axles, 0.6 of a tile behind and ahead of its middle, give it its heading and its tilt on a slope.
    const [x, y] = xy(0), [ax, ay] = xy(-2.4), [zx, zy] = xy(2.4), ha = this.groundY(b, ax, ay), hz = this.groundY(b, zx, zy);
    hv.cart.position.set(this.worldX(b, x), (ha + hz) / 2 + 0.085, this.worldZ(b, y));
    hv.yaw = Math.atan2(-(zy - ay), zx - ax);
    hv.cart.rotation.set(0, hv.yaw, Math.atan2(hz - ha, Math.hypot(zx - ax, zy - ay)));
    // The wheels roll by the rail it has covered since the last frame (their radius is 0.235).
    const rolled = hv.at ? Math.min(2, hv.at.distanceTo(hv.cart.position)) : 0;
    (hv.at ??= new THREE.Vector3()).copy(hv.cart.position);
    for (const w of hv.wheels) w.rotation.z -= rolled / 0.235;
    // Shut, on a light band: its fire burns low.
    hv.cart.children.forEach((o) => {
      if (o instanceof THREE.Points || o instanceof THREE.Sprite) o.visible = !c.shut;
      else if (o instanceof THREE.PointLight) o.intensity = c.shut ? 1.2 : 3;
    });
    for (const m of hv.embers) m.emissiveIntensity = c.shut ? 0.2 : 0.55;
  }

  /** Dark Harvest's roles: each guild's curtained arch, where a mask is about to land, and a gaze charging and going off. Stand-ins. */
  private drawHarvestRoles(st: DrawState, time: number) {
    const hv = this.harvest!, sh = st.snap.harvest, b = st.shrine.board;
    if (!sh) return;
    if (!hv.arches) {
      const g = (hv.arches = new THREE.Group());
      const stone = new THREE.MeshStandardMaterial({ color: "#5b5566", roughness: 0.9 });
      for (const a of sh.arches) {
        const one = new THREE.Group();
        const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number) => {
          const m = new THREE.Mesh(geo, mat);
          m.position.set(x, y, 0);
          one.add(m);
          return m;
        };
        part(new THREE.BoxGeometry(0.45, 3, 0.45), stone, -1.1, 1.5);
        part(new THREE.BoxGeometry(0.45, 3, 0.45), stone, 1.1, 1.5);
        part(new THREE.BoxGeometry(3, 0.45, 0.55), stone, 0, 3.2);
        part(new THREE.BoxGeometry(2.2, 0.16, 0.6), new THREE.MeshBasicMaterial({ color: GUILD_COLORS[a.guild]! }), 0, 3.5);
        // The curtain: dark cloth that takes no light.
        part(new THREE.PlaneGeometry(1.8, 2.9), new THREE.MeshBasicMaterial({ color: "#120a1c", side: THREE.DoubleSide }), 0, 1.5);
        // The kit's curtained festival booth takes the stand-in's place, its trim in the guild's colour.
        withModel("dark-harvest/festival-booth", (o) => {
          one.clear();
          o.traverse((n) => {
            const mesh = n as THREE.Mesh, mat = mesh.material as THREE.MeshStandardMaterial | undefined;
            if (!mesh.isMesh || !mat) return;
            if (mat.map && !mat.emissiveMap) {
              // Lit by its own stripes a little, like the rest of the kit, so it reads at night.
              mat.emissiveMap = mat.map;
              mat.emissive.set("#ffffff");
              mat.emissiveIntensity = 0.5;
            }
            if (mat.name !== "booth_trim" && n.name !== "booth_trim") return;
            const own = mat.clone();
            own.color.set(GUILD_COLORS[a.guild]!);
            mesh.material = own;
          });
          one.add(o);
        });
        one.position.set(this.worldX(b, a.x), this.groundY(b, a.x, a.y), this.worldZ(b, a.y));
        // It stands across the way in from the middle of the map.
        one.rotation.y = Math.atan2(b.center.x - a.x, b.center.y - a.y);
        g.add(one);
      }
      this.scene.add(g);
    }
    // Landing marks. Through the arch: a pale ring that tightens as the ticks run out. A leap's: three red rings
    // pulsing outward from where it will come down, one after another, a calm beat that quickens only a little (Ladi, 20 Dec).
    let rings = 0, leaps = 0;
    for (const m of sh.marks) {
      if (!m.jump) {
        let ring = hv.marks[rings];
        if (!ring) {
          ring = markBand(40, "#d9ccff");
          this.scene.add(ring);
          hv.marks[rings] = ring;
        }
        rings++;
        ring.visible = true;
        const wide = 1.2 + 2.6 * Math.min(1, Math.max(0, m.left - st.t) / HARVEST.warn);
        this.drapeBand(ring, b, m.x, m.y, 0.82 * wide, wide, 0.12);
        markFade(ring, 0.45 + 0.4 * Math.abs(Math.sin(time * 6)));
        continue;
      }
      let set = hv.leaps[leaps];
      if (!set) {
        set = new THREE.Group();
        for (let k = 0; k < 3; k++) set.add(markBand(48, "#ff3a2c"));
        // And a spot on the very tile, so the middle of the rings is never in doubt.
        set.add(markBand(20, "#ff3a2c"));
        this.scene.add(set);
        hv.leaps[leaps] = set;
      }
      leaps++;
      const u = set.userData as { at?: number; beat?: number; x?: number; y?: number };
      // A mark that has moved is a new aim: its rings start again from the middle.
      if (!set.visible || u.x !== m.x || u.y !== m.y) (u.beat = 0), (u.x = m.x), (u.y = m.y);
      const near = 1 - Math.min(1, Math.max(0, m.left - st.t) / HARVEST.jumpCharge);
      // A ring takes two seconds to run out at first and about a second and a half by the end: three are begun to a beat.
      u.beat = (u.beat ?? 0) + Math.min(0.1, Math.max(0, time - (u.at ?? time))) * (0.5 + 0.15 * near);
      u.at = time;
      set.visible = true;
      for (let k = 0; k < 3; k++) {
        // Each swells from the tile out to two and a half tiles and thins away as it goes; the three run a third of a beat apart.
        const ring = set.children[k] as THREE.Mesh, f = (((u.beat - k / 3) % 1) + 1) % 1, wide = 0.4 + 2.1 * f;
        ring.visible = u.beat >= k / 3;
        if (ring.visible) this.drapeBand(ring, b, m.x, m.y, wide - Math.max(0.09, 0.12 * wide), wide, 0.12);
        markFade(ring, Math.min(1, f / 0.12) * (1 - f) ** 1.3 * 0.95);
      }
      const spot = set.children[3] as THREE.Mesh;
      this.drapeBand(spot, b, m.x, m.y, 0, 0.22, 0.13);
      // The spot shows through only a little: it lies under whoever stands on the tile, and mustn't look painted on them.
      markFade(spot, 0.55 + 0.4 * near, 0.25);
    }
    for (let i = rings; i < hv.marks.length; i++) hv.marks[i]!.visible = false;
    for (let i = leaps; i < hv.leaps.length; i++) hv.leaps[i]!.visible = false;
    // Gazes, each in its own shape on the ground: a cone for the standard mask and the fist (the fist's reaches
    // farther), a line a tile wide for the needle eye, a ring round the cage. Faint while the eye charges, brightening
    // as it does, and bright for as long as the gaze is on. Over each stands the story mode's lens, bending what is
    // seen through it more and more as the eye charges, with motes of light drawn in to the eye (`k`, 0 to 1).
    const gazes: { kind: MaskKind; x: number; y: number; face: number; glow: number; k: number; len: number }[] = [];
    for (const p of st.snap.players) {
      const h = p.hv;
      if (h?.role !== "mask" || h.charge === undefined || h.gazed) continue;
      const kind = h.kind ?? "standard";
      // (A cage's catch held, and so not yet charging: faint, at however far it reaches so far.)
      const done = h.held !== undefined ? 0 : 1 - Math.max(0, h.charge - st.t) / MASK[kind].charge;
      gazes.push({ kind, x: p.x, y: p.y, face: h.face, glow: 0.1 + 0.26 * done, k: 0.85 * done, len: h.reach ?? MASK[kind].len });
    }
    for (const z of sh.gazes) gazes.push({ kind: z.kind, x: z.x, y: z.y, face: z.face, glow: 0.74 + 0.16 * Math.sin(time * 31), k: 1, len: z.len });
    const used = new Map<MaskKind, number>();
    for (const k of gazes) {
      let pool = hv.shapes.get(k.kind);
      if (!pool) hv.shapes.set(k.kind, (pool = []));
      const i = used.get(k.kind) ?? 0;
      used.set(k.kind, i + 1);
      let shape = pool[i];
      // Drawn again when the lens has been turned on or off since (a new Performance setting, or a phone turned).
      if (shape && shape.userData.withLens !== this.gazeLensOn()) {
        shape.removeFromParent();
        shape = undefined;
      }
      if (!shape) {
        shape = pool[i] = this.gazeShape(k.kind);
        this.scene.add(shape);
      }
      shape.visible = true;
      shape.position.set(this.worldX(b, k.x), this.groundY(b, k.x, k.y) + 0.14, this.worldZ(b, k.y));
      shape.rotation.y = -k.face;
      // Each shape is made at its mask's full reach; a cage's ring is drawn as far as its catch was held for.
      const fit = k.len / MASK[k.kind].len;
      shape.scale.set(fit, 1, fit);
      // The cage's ring is a rim, its second piece, round a floor that only shows clearly as it comes down: whoever
      // stands in it, and the cage's own arms, have to stay in plain sight.
      const lens = shape.userData.lens as THREE.Mesh | undefined, motes = shape.userData.motes as THREE.Sprite[] | undefined;
      // Under a lens the floor is faint, so what the lens bends shows through it, and its rim marks what it catches.
      const floor = (MASK[k.kind].gaze !== "round" ? 1 : k.glow < 0.5 ? 0.22 : 0.7) * (lens ? 0.2 : 1);
      (shape.userData.flat as THREE.Mesh[]).forEach((c, n) => ((c.material as THREE.MeshBasicMaterial).opacity = Math.min(1, Math.max(0, k.glow * (n ? 1.8 : floor)))));
      if (lens) stepLens(lens, k.k, time);
      if (motes) this.stepMotes(k.kind, motes, k.k, time);
    }
    for (const [kind, pool] of hv.shapes) for (let i = used.get(kind) ?? 0; i < pool.length; i++) pool[i]!.visible = false;
    // A mask picking where to leap, where to dash, or where to send a gaze that only goes so far: a ring at its reach.
    const mine = st.snap.players.find((p) => p.id === st.me), mh = mine?.hv?.role === "mask" ? mine.hv : undefined;
    const mk = MASK[mh?.kind ?? "standard"];
    const reach = !mh ? 0 : st.hvAim === "jump" ? HARVEST.jump : st.hvAim === "dash" ? HARVEST.fistDash : st.hvAim === "gaze" && mk.gaze === "line" ? mk.len + 0.5 : 0;
    if (reach && !hv.rings.has(reach)) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(reach - 0.12, reach + 0.06, 96), new THREE.MeshBasicMaterial({ color: "#f3ecff", transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 62;
      this.scene.add(ring);
      hv.rings.set(reach, ring);
    }
    for (const [r, ring] of hv.rings) {
      ring.visible = r === reach;
      if (!ring.visible) continue;
      ring.position.set(this.worldX(b, mine!.x), this.groundY(b, mine!.x, mine!.y) + 0.16, this.worldZ(b, mine!.y));
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.2 * Math.sin(time * 5);
    }
  }

  /** The shape a mask's gaze makes on the ground, laid flat and pointing along +X: what it catches is what lies in it. */
  private gazeShape(kind: MaskKind) {
    const g = new THREE.Group(), k = MASK[kind], flat: THREE.Mesh[] = [];
    g.userData.flat = flat;
    const lay = (geo: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#f3ecff", transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 62;
      g.add(m);
      flat.push(m);
    };
    // The story mode's lens over the shape, and its motes, where the Performance setting draws it: a lens costs
    // another pass of the scene while it is in view.
    const withLens = this.gazeLensOn();
    g.userData.withLens = withLens;
    const lens = (sh: THREE.Shape) => {
      if (!withLens) return;
      const l = gazeLens(sh);
      g.add(l);
      g.userData.lens = l;
      const motes: THREE.Sprite[] = [];
      for (let i = 0; i < GAZE_WARP.motes; i++) motes.push(gazeMote());
      g.add(...motes);
      g.userData.motes = motes;
    };
    if (k.gaze === "round") {
      // The cage takes every tile whose middle is within its reach: the ring runs just outside the farthest of them.
      const R = Math.sqrt(k.len * k.len + k.len) + 0.05;
      lay(new THREE.CircleGeometry(R, 48));
      lay(new THREE.RingGeometry(R - 0.14, R, 64));
      const c = new THREE.Shape();
      c.absarc(0, 0, R, 0, Math.PI * 2, false);
      lens(c);
      return g;
    }
    const L = k.len + 0.5, shape = new THREE.Shape();
    if (k.gaze === "line") {
      // The needle eye's line: as far as it reaches, and half a tile either side.
      shape.moveTo(0, -0.5);
      shape.lineTo(L, -0.5);
      shape.lineTo(L, 0.5);
      shape.lineTo(0, 0.5);
      shape.lineTo(0, -0.5);
    } else {
      // The run 4 eye's cone: as far as it reaches, and as wide either side.
      const a = (HARVEST.gazeCone * Math.PI) / 180;
      shape.moveTo(0, 0);
      shape.lineTo(L * Math.cos(a), -L * Math.sin(a));
      shape.absarc(0, 0, L, -a, a, false);
      shape.lineTo(0, 0);
    }
    lay(new THREE.ShapeGeometry(shape, 24));
    if (withLens) {
      // Its rim, for the lens's faint floor: a thin band just inside the edge.
      const pts = shape.getPoints(24), w = 0.1, pos: number[] = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d < 1e-6) continue;
        const nx = (-dy / d) * w, ny = (dx / d) * w;
        pos.push(a.x, a.y, 0, b.x, b.y, 0, b.x + nx, b.y + ny, 0, a.x, a.y, 0, b.x + nx, b.y + ny, 0, a.x + nx, a.y + ny, 0);
      }
      const rim = new THREE.BufferGeometry();
      rim.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      lay(rim);
    }
    lens(shape);
    return g;
  }

  /** Whether gazes get the story mode's lens, on this screen at this Performance setting. */
  private gazeLensOn() {
    return this.cam.compact ? this.perfLens.phone : this.perfLens.desk;
  }

  /**
   * A gaze's motes, drawn in from across what it covers to the eye: to the mask's eye for a cone or a line, and up to
   * the cage's eye above it for the cage. Brighter and quicker the further into the gaze (`k`).
   */
  private stepMotes(kind: MaskKind, motes: THREE.Sprite[], k: number, time: number) {
    const m = MASK[kind], n = motes.length, a = (HARVEST.gazeCone * Math.PI) / 180, L = m.len + 0.5, R = Math.sqrt(m.len * m.len + m.len);
    motes.forEach((s, i) => {
      s.visible = k > 0.02;
      if (!s.visible) return;
      const u = (time * (0.7 + 0.5 * k) + i / n) % 1, f = 0.4 + 0.6 * (((i * 53) % 7) / 6), side = (((i * 37) % 11) / 10) * 2 - 1;
      if (m.gaze === "round") {
        // Up from the ring to the cage's eye, overhead.
        const t = i * 2.399, r = R * f * (1 - u);
        s.position.set(Math.cos(t) * r, 0.2 + 2.6 * u, Math.sin(t) * r);
      } else if (m.gaze === "line") {
        s.position.set(L * f * (1 - u), 0.3 + 1.0 * u, side * 0.45 * (1 - u));
      } else {
        const t = side * a * (1 - u), r = L * f * (1 - u);
        s.position.set(Math.cos(t) * r, 0.3 + 1.0 * u, Math.sin(t) * r);
      }
      s.material.opacity = (0.25 + 0.7 * k) * Math.sin(Math.PI * u);
    });
  }

  /**
   * Dark Harvest's fist, needle eye and cage, each in its own model and its own moves. (The standard mask is drawn
   * with the Evil Eye's offspring, and so is any of these until its model is in.) What each is doing comes from the
   * game: the clips that count something down are set to the game's own count, so a wind-up or a charge seen late,
   * like a cage that only shows two ticks in, is at the right place in its move.
   */
  private drawMasks(st: DrawState, time: number, dt: number) {
    const b = st.shrine.board, sec = TICK_MS / 1000, tt = Math.min(1, st.t), seen = new Set<number>();
    for (const p of st.snap.harvest ? st.snap.players : []) {
      const h = p.hv;
      if (h?.role !== "mask") continue;
      const kind = h.kind ?? "standard", model = maskModel(kind);
      if (!model) continue;
      seen.add(p.id);
      let r = this.masks.get(p.id);
      if (r && r.kind !== kind) {
        this.dropMask(r);
        r = undefined;
      }
      if (!r) this.masks.set(p.id, (r = this.newMask(kind, model, Math.atan2(Math.cos(h.face), Math.sin(h.face)), st.snap.tick)));
      const rig = r, A = rig.actions, k = MASK[kind];
      const x = st.prev ? p.px + (p.x - p.px) * tt : p.x, y = st.prev ? p.py + (p.y - p.py) * tt : p.y;
      const moved = Math.hypot(p.x - p.px, p.y - p.py);
      const newTick = st.snap.tick !== rig.lastTick;
      rig.lastTick = st.snap.tick;
      rig.root.position.set(this.worldX(b, x), this.groundY(b, x, y), this.worldZ(b, y));
      // Under the sea on the drowned road: nothing of it shows but its trail of bubbles (drawSweep).
      rig.root.visible = !h.dive;
      // It turns smoothly to the way the game has it facing (the game's angle is on the grid, y down = world +Z).
      rig.face = lerpAngle(rig.face, Math.atan2(Math.cos(h.face), Math.sin(h.face)), Math.min(1, dt * 10));
      rig.root.rotation.y = rig.face;
      const len = (n: string) => A[n]?.getClip().duration ?? 0;
      /** Go to a clip, fading from the one before. `again` starts it over if it is already the one playing. */
      const to = (n: string, fade = 0.15, again = false) => {
        const next = A[n];
        if (!next || (n === rig.clip && !again)) return;
        const prev = A[rig.clip];
        next.reset().play();
        if (prev && prev !== next) next.crossFadeFrom(prev, fade, false);
        rig.clip = n;
      };
      /** Hold a clip at the game's own count: `at` seconds into it. */
      const hold = (n: string, at: number, fade = 0.12) => {
        const a = A[n];
        if (!a) return;
        to(n, fade);
        a.paused = true;
        a.time = Math.max(0, Math.min(a.getClip().duration - 0.001, at));
      };
      // Ticks of a charge done, counting the part of this tick that has passed.
      const charged = h.charge !== undefined ? k.charge - h.charge + (h.charge > 0 ? tt : 0) : 0;
      let heat = 0;
      // A move that plays through once is set by the clock, like the counts, so a slow screen shows it whole.
      const shoot = (n: string) => ((rig.shot = n), (rig.at = time));
      const since = time - rig.at;
      if (kind === "fist") {
        // A grab, on a dash or on whoever it touched, plays through. After a miss it slumps for as long as it is stuck.
        if ((h.dashed || h.grabbed) && newTick) shoot("grab");
        if (rig.shot === "grab" && time - rig.at < len("grab")) hold("grab", time - rig.at, 0.05);
        else if (h.stuck !== undefined) hold("slump", Math.max(0, since - (rig.shot === "grab" ? len("grab") : 0)) * 1.5, 0.06);
        // Its wind-up plays whole over the game's wind-up, however many ticks that is.
        else if (h.wind !== undefined) hold("windup", ((HARVEST.fistWind - h.wind + tt) / HARVEST.fistWind) * len("windup"));
        else if (h.charge !== undefined && h.charge > 0 && !h.gazed) {
          // Its fingers flick open one by one over the charge. While it still turns to its aim the count stands at the top.
          const want = h.charge < k.charge ? charged : 0;
          rig.prog = want < rig.prog ? want : rig.prog + (want - rig.prog) * Math.min(1, dt * 6);
          hold("countdown", (rig.prog / k.charge) * len("countdown"));
        } else if (h.charge !== undefined) {
          // The gaze is on: it fires once, then holds its palm open for as long as the gaze lasts.
          if (!rig.fired) (shoot("fire"), (rig.fired = true));
          if (rig.shot === "fire" && time - rig.at < len("fire")) hold("fire", time - rig.at, 0.05);
          else to("charge", 0.2);
        } else to(moved > 0 ? "float" : "idle", 0.25);
        if (h.charge === undefined) (rig.fired = false), (rig.prog = 0);
        // Its eye is painted on, so the charge is a light that builds in front of the palm, and burns while the gaze is on.
        heat = h.charge === undefined ? 0 : h.gazed || h.charge === 0 ? 1.5 : rig.prog / k.charge;
        if (rig.light) rig.light.intensity += (heat * 4 - rig.light.intensity) * Math.min(1, dt * 10);
      } else if (kind === "needle") {
        // Its line goes off in one jolt. Before that it stops dead and braces for the three ticks of its charge.
        if (h.gazed && newTick) shoot("gaze");
        if (rig.shot === "gaze" && time - rig.at < len("gaze")) hold("gaze", time - rig.at, 0.04);
        else if (h.charge !== undefined) (hold("charge", charged * sec), (heat = charged / k.charge));
        else if (h.eat !== undefined) to("feed", 0.2);
        else if (moved > 0) (to("run", 0.1), A.run && (A.run.timeScale = Math.min(2.2, 0.6 + 0.35 * moved)));
        else to("idle", 0.2);
        if (h.gazed) heat = 1.4;
      } else {
        // The cage: its hands creep out as its catch is held, its eye opens once it is let go, then its arms snap in
        // like bars. It holds them shut for the moment it stays seen after. (The clip was made for a six-tick charge:
        // the hold takes its first half, however long it is held, and the three ticks after it the second.)
        if (h.gazed && newTick) (shoot("catch"), (rig.fired = true));
        if (h.charge !== undefined) {
          const held = h.held !== undefined, part = held ? 0.5 * Math.min(1, (h.held! + tt) / HARVEST.cageHold) : 0.5 + 0.5 * Math.min(1, charged / k.charge);
          hold("charge", part * CAGE_CLIP_TICKS * sec);
          rig.fired = false;
          heat = held ? 0 : charged / k.charge;
        }
        else if (rig.fired && !h.unseen && moved === 0) (hold("catch", time - rig.at, 0.04), (heat = 1));
        else (to(moved > 0 ? "walk" : "idle", 0.3), (rig.fired = false));
        // Its own guild sees it faint while rivals see nothing. To a rival it fades in as it opens.
        rig.faint += ((h.unseen ? 0.42 : 1) - rig.faint) * Math.min(1, dt * 7);
        for (const m of rig.skins) m.opacity = rig.faint;
      }
      rig.mixer.update(dt);
      if (kind === "fist") {
        // The grab's own lunge is taken back as it plays, and stays taken back through the slump (see FIST_LUNGE).
        const w = (n: string) => (A[n]?.isScheduled() && A[n]!.enabled ? A[n]!.getEffectiveWeight() : 0);
        const back = w("grab") * Math.min(1, (A.grab?.time ?? 0) / Math.max(0.01, len("grab"))) + w("slump");
        rig.body.position.z = -back * FIST_LUNGE * MASK_LOOK.fist.scale;
      }
      if (rig.eye) {
        rig.eye.emissive.set(OFFSPRING_LOOK.charge);
        rig.eye.emissiveIntensity = heat * 2.5;
      }
    }
    for (const [id, r] of this.masks) {
      if (seen.has(id)) continue;
      // A cage that rivals stop seeing fades out where it stood. The others are simply gone.
      if (r.kind === "cage" && r.faint > 0.04 && st.snap.harvest) {
        r.faint = Math.max(0, r.faint - dt * 4);
        for (const m of r.skins) m.opacity = r.faint;
        r.mixer.update(dt);
        continue;
      }
      this.dropMask(r);
      this.masks.delete(id);
    }
  }

  /**
   * Dark Harvest: a mask newly down (a defender put it out, PUT_OUT_LOOK). Its model, the Leaper's or its own,
   * goes to the fade from where it stood; the defender plays their strike, turned to it.
   */
  private startPutOuts(st: DrawState, time: number) {
    if (!st.snap.harvest) {
      if (this.putOutSeen.size) this.putOutSeen.clear();
      return;
    }
    const b = st.shrine.board;
    for (const p of st.snap.players) {
      const h = p.hv;
      if (h?.role !== "down") continue;
      const since = st.snap.tick - (HARVEST.down - (h.left ?? 0)), key = `${p.id}:${since}`;
      if (this.putOutSeen.has(key)) continue;
      this.putOutSeen.add(key);
      // Only one that has just gone down: a viewer who comes in late doesn't see it again.
      if (st.snap.tick - since > 1) continue;
      let body: { root: THREE.Object3D; mixer: THREE.AnimationMixer; actions: Record<string, THREE.AnimationAction> } | null = null;
      let drop = () => {};
      const m = this.masks.get(p.id), o = this.offspring.get(100000 + p.id);
      if (m) {
        this.masks.delete(p.id);
        (body = m), (drop = () => this.dropMask(m));
      } else if (o) {
        this.offspring.delete(100000 + p.id);
        (body = o), (drop = () => void this.scene.remove(o.root));
      }
      const pos = body ? body.root.position.clone() : new THREE.Vector3(this.worldX(b, p.x), this.groundY(b, p.x, p.y), this.worldZ(b, p.y));
      const by = h.by !== undefined ? this.players.get(h.by) : undefined;
      let from: THREE.Vector3 | null = null;
      if (by) {
        from = by.root.position.clone().add(new THREE.Vector3(0, 1.4, 0));
        by.anim.strikeUntil = time + PUT_OUT_LOOK.strike;
        by.anim.strikeFace = Math.atan2(pos.x - by.root.position.x, pos.z - by.root.position.z);
      }
      this.putOuts.push(new PutOut(this.scene, GLOW, time, pos, from, body, drop));
    }
    if (this.putOutSeen.size > 200) this.putOutSeen.clear();
  }

  private newMask(kind: MaskKind, model: { scene: THREE.Object3D; clips: THREE.AnimationClip[] }, face: number, tick: number): MaskRig {
    const body = skeletonClone(model.scene);
    body.scale.setScalar(MASK_LOOK[kind].scale);
    let eye: THREE.MeshStandardMaterial | null = null;
    const skins: THREE.Material[] = [];
    body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // A skinned mesh's bounds are its rest pose's, so it is never culled by them.
      m.castShadow = true;
      m.frustumCulled = false;
      const mat = m.material as THREE.MeshStandardMaterial;
      // The fist's own cone of light is left out: the gaze's true reach is the shape on the ground.
      if (kind === "fist") return void (mat.name === "blast" && (m.visible = false));
      // Each needle eye and cage has an eye of its own, which heats as it charges. All of a cage is its own, to fade.
      if (kind === "needle" && mat.name !== "eye") return;
      const own = (m.material = mat.clone());
      if (mat.name === "eye") eye = own;
      if (kind === "cage") {
        own.transparent = true;
        skins.push(own);
      }
    });
    const root = new THREE.Group();
    root.add(body);
    let light: THREE.PointLight | null = null;
    if (kind === "fist") {
      light = new THREE.PointLight("#d8ff6a", 0, 7, 2);
      light.position.set(0, 1.9, 0.6);
      root.add(light);
    }
    this.scene.add(root);
    const mixer = new THREE.AnimationMixer(body);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const c of model.clips) actions[c.name] = mixer.clipAction(c);
    // The clips that are set by a count or by the clock never run on by themselves. (The fist has a looping clip called charge.)
    for (const n of ["windup", "grab", "slump", "countdown", "fire", "gaze", "catch"]) if (actions[n]) (actions[n]!.setLoop(THREE.LoopOnce, 1), (actions[n]!.clampWhenFinished = true));
    if (kind !== "fist" && actions.charge) (actions.charge.setLoop(THREE.LoopOnce, 1), (actions.charge.clampWhenFinished = true));
    return { kind, root, body, mixer, actions, clip: "", face, lastTick: tick - 1, shot: "", at: 0, eye, skins, faint: kind === "cage" ? 0 : 1, light, fired: false, prog: 0 };
  }

  private dropMask(r: MaskRig) {
    this.scene.remove(r.root);
    r.mixer.stopAllAction();
    for (const m of r.skins) m.dispose();
    if (r.eye && !r.skins.includes(r.eye)) r.eye.dispose();
  }

  private drawShroud(st: DrawState, time: number) {
    const b = st.shrine.board, W = b.width, H = b.height;
    const me = st.snap.players.find((p) => p.id === st.me);
    let sh = this.shroud;
    if (!me) {
      if (sh) sh.mesh.visible = false;
      if (this.glare) this.glare.visible = false;
      return;
    }
    if (!sh) {
      const data = new Uint8Array(W * H * 4);
      const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
      tex.magFilter = tex.minFilter = THREE.LinearFilter;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.7;
      mesh.renderOrder = 60;
      this.scene.add(mesh);
      sh = this.shroud = { mesh, tex, known: new Uint8Array(W * H), now: new Uint8Array(W * H), key: "", hid: [] };
    }
    for (const o of sh.hid) o.visible = true;
    sh.hid = [];
    // A nightfall shrine: the dark sheet is the night's, there only while it is night, and it forgets by morning.
    const byHarvest = !!st.snap.harvest;
    const byNight = !this.maze && !byHarvest;
    if (byNight) {
      const dark = !!st.snap.night?.night;
      const mat = sh.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity += ((dark ? 1 : 0) - mat.opacity) * 0.06;
      sh.mesh.visible = mat.opacity > 0.02;
      if (!dark) {
        sh.key = "";
        return;
      }
    } else sh.mesh.visible = true;
    const lit = this.portLit && time < this.portLit.until ? this.portLit : (this.portLit = null);
    const key = `${st.snap.tick}:${lit ? 1 : 0}`;
    if (key !== sh.key) {
      sh.key = key;
      const now = (sh.now = (byNight ? nightSightOf(st.shrine, st.snap, st.me) : byHarvest ? harvestSightOf(st.shrine, st.snap, st.me) : sightOf(b, st.snap, (this.maze?.hedges ?? []).map((h) => h.cells), st.me)) ?? sh.now);
      const data = sh.tex.image.data as Uint8Array;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = y * W + x, o = ((H - 1 - y) * W + x) * 4;
          if (now[i]) sh.known[i] = 1;
          // The spot just jumped from shows through, though nothing hidden there is drawn.
          const open = now[i] || (lit && Math.hypot(x - lit.x, y - lit.y) <= PORT_LOOK.lit);
          if (byNight) {
            // Night: a deep blue dark over the island's own ground, and nothing over the sky beyond it.
            data[o] = 5; data[o + 1] = 8; data[o + 2] = 22;
            // Out to where a nightshade shows, the night looks as it always did: shadows read against it.
            const near = Math.hypot(x - me.x, y - me.y) <= NIGHT.shadeSeen;
            data[o + 3] = open || near || b.tiles[i] === Tile.Edge ? 0 : 185;
            continue;
          }
          if (byHarvest) {
            // Dark Harvest: the quarters are known ground, only dark; nothing lies over the sky beyond the map.
            data[o] = 4; data[o + 1] = 6; data[o + 2] = 16;
            data[o + 3] = open || b.tiles[i] === Tile.Edge ? 0 : 150;
            continue;
          }
          data[o] = 6; data[o + 1] = 12; data[o + 2] = 10;
          data[o + 3] = open ? 0 : sh.known[i] ? 165 : 236;
        }
      sh.tex.needsUpdate = true;
    }
    this.drawGlare(st, time, me);
    this.drawSweep(st, time, me);
    this.drawPoint(st, time);
    const seen = (x: number, y: number) => sh!.now[Math.round(y) * W + Math.round(x)] === 1;
    const hide = (o: THREE.Object3D | undefined) => {
      if (o && o.visible) (o.visible = false, sh!.hid.push(o));
    };
    for (const p of st.snap.players) if (p.guild !== me.guild && !seen(p.x, p.y)) hide(this.players.get(p.id)?.root);
    for (const w of st.snap.wisps) if (w.guild !== me.guild && !seen(w.x, w.y)) hide(this.wisps.get(w.id)?.root);
    for (const f of st.snap.fists ?? []) if (!seen(f.x, f.y)) hide(this.maze?.fists.get(f.id)?.root);
    this.wild?.life.each((x, y, o) => { if (!seen(x, y)) hide(o); });
  }

  /**
   * What a mask sees of the cross (Ladi, Dec 2026): a blinding light it can't see past. The bands are a
   * white wall that shimmers; its glare spills a few tiles into the mask's own quarter, washing out
   * whatever stands right at its edge, and past it the light falls away into a dark with nothing in it.
   * One sheet over everything, out past the map's rim, drawn from the plan's own numbers so it follows
   * the bands exactly. Lamplighters, and a mask that is choosing or landing, see the cross as it is.
   * It is drawn over the finished frame (see `render`), so its colours are the screen's own: no tone
   * mapping, and no bloom to flood the mask's own quarter with light.
   */
  private drawGlare(st: DrawState, time: number, me: DrawState["snap"]["players"][number]) {
    const plan = st.shrine.gimmicks.harvest, b = st.shrine.board;
    const quarter = st.snap.harvest && plan && me.hv?.role === "mask" ? me.hv.quarter : undefined;
    // (Lighthouse Point's glare comes with its beam.)
    if (quarter === undefined || !plan || plan.isles) {
      if (this.glare) this.glare.visible = false;
      return;
    }
    if (!this.glare) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 }, uQuarter: { value: 0 },
          uSize: { value: new THREE.Vector2(b.width, b.height) }, uCentre: { value: new THREE.Vector2(b.center.x, b.center.y) },
          uBand: { value: new THREE.Vector3(plan.band[0], plan.band[1], Math.hypot(plan.home, plan.home)) },
          uLook: { value: new THREE.Vector3(GLARE.spill, GLARE.far, GLARE.wash) },
          uMe: { value: new THREE.Vector2() },
          uPlaza: { value: new THREE.Vector2(HARVEST.plaza, HARVEST.plazaFade) },
        },
        vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `
          uniform float uTime, uQuarter; uniform vec2 uSize, uCentre, uMe, uPlaza; uniform vec3 uBand, uLook; varying vec2 vAt;
          void main() {
            // The tile under this pixel, from the centre of the map: x east, y south, as the plan counts them.
            vec2 t = vec2(vAt.x + uSize.x * 0.5 - 0.5, uSize.y * 0.5 - vAt.y - 0.5) - uCentre;
            float m = min(abs(t.x - t.y), abs(t.x + t.y)) * 0.70710678;
            // As bandHalf: the bands draw in to a point and stop short of the plaza round the bonfire.
            float r = length(t), shrink = smoothstep(uPlaza.x, uPlaza.x + uPlaza.y, r);
            float bh = (uBand.x + uBand.y * pow(min(1.0, r / uBand.z), 1.3) + 1.0) * shrink - 1.0;
            float e = m - bh;
            float q = -t.y > abs(t.x) ? 0.0 : t.x > abs(t.y) ? 1.0 : t.y > abs(t.x) ? 2.0 : 3.0;
            // Its own quarter, and the plaza every quarter opens onto. Round the plaza, where another
            // quarter lies behind it, the light closes in a ring as wide as the bands there, so the plaza
            // opens only toward its own quarter (Ladi, 21 Dec).
            bool own = abs(q - uQuarter) < 0.5, plaza = r < uPlaza.x;
            bool mine = e > 0.0 && (own || plaza);
            float ring = own ? 1e3 : plaza ? uPlaza.x - r : max(0.0, r - uPlaza.x - 2.0);
            // How far this tile is from the light: the two bands along its own quarter, or the ring. The arms
            // of the cross between the other quarters cast no glare (Ladi, 21 Dec): they're nothing to a mask.
            vec2 u = uQuarter < 0.5 ? vec2(0.0, -1.0) : uQuarter < 1.5 ? vec2(1.0, 0.0) : uQuarter < 2.5 ? vec2(0.0, 1.0) : vec2(-1.0, 0.0);
            vec2 o = vec2(dot(t, u), dot(t, vec2(-u.y, u.x)));
            vec2 a1 = vec2(0.70710678, 0.70710678), a2 = vec2(0.70710678, -0.70710678);
            float r1 = dot(o, a1) > 0.0 ? abs(o.x * a1.y - o.y * a1.x) : length(o);
            float r2 = dot(o, a2) > 0.0 ? abs(o.x * a2.y - o.y * a2.x) : length(o);
            float eOwn = min(r1, r2) - bh;
            float d = plaza ? ring : min(own ? max(0.0, e) : max(0.0, eOwn), ring);
            // The light breathes: a slow swell that runs out along the bands from the middle, and a faint quick flicker of the whole.
            float live = 0.965 + 0.025 * sin(uTime * 1.7 - length(t) * 0.2) + 0.01 * sin(uTime * 7.3);
            vec3 light = vec3(1.0, 0.985, 0.95) * live;
            // The mask itself stays a shape against the light when it stands at the very edge: the glare thins just round it.
            float near = distance(t, uMe + vec2(0.0, -0.3));
            if (mine) {
              // Its own quarter: only the glare that spills in, strongest hard against the light.
              float g = pow(max(0.0, 1.0 - d / uLook.x), 2.4) * uLook.z;
              gl_FragColor = vec4(light, g * mix(0.25, 1.0, smoothstep(1.5, 3.2, near)));
              return;
            }
            // On a band, or past one: the wall, then nothing.
            float k = smoothstep(0.0, uLook.y, d);
            gl_FragColor = vec4(mix(light, vec3(0.012, 0.016, 0.05), k), mix(0.5, 1.0, smoothstep(0.8, 2.2, near)));
          }`,
        transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
      });
      // Three maps wide, so the wall runs on past the rim and nothing shows beyond it there either.
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.width * 3, b.height * 3), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.7;
      mesh.frustumCulled = false;
      this.glareScene.add(mesh);
      this.glare = mesh;
    }
    this.glare.visible = true;
    const u = (this.glare.material as THREE.ShaderMaterial).uniforms;
    u.uTime!.value = time;
    u.uQuarter!.value = quarter;
    const k = Math.min(1, st.t);
    (u.uMe!.value as THREE.Vector2).set(me.px + (me.x - me.px) * k - b.center.x, me.py + (me.y - me.py) * k - b.center.y);
  }

  /**
   * Lighthouse Point's beam (Ladi, Dec 2026). It turns from the lighthouse out to the map's edge, widening as it
   * goes. A pale wedge on the ground shows where it will sweep in the next few seconds. Everyone sees it as warm light on the ground. To a mask it is a blinding wall, like Harvest
   * Cross's bands, drawn over the finished frame; the wedge shows to a mask too, as its warning.
   */
  private drawSweep(st: DrawState, time: number, me: DrawState["snap"]["players"][number]) {
    const isles = st.shrine.gimmicks.harvest?.isles, b = st.shrine.board;
    if (!st.snap.harvest || !isles) {
      if (this.sweep) this.sweep.ground.visible = this.sweep.glare.visible = false;
      return;
    }
    if (!this.sweep) {
      const make = (mask: boolean) => {
        const mat = new THREE.ShaderMaterial({
          uniforms: {
            uAngle: { value: 0 }, uTime: { value: 0 },
            uSize: { value: new THREE.Vector2(b.width, b.height) }, uCentre: { value: new THREE.Vector2(b.center.x, b.center.y) },
            uSweep: { value: new THREE.Vector4(isles.light, SWEEP.near, SWEEP.far, SWEEP.edge) },
            uWarn: { value: (2 * Math.PI * SWEEP.warn) / SWEEP.lap },
            uLook: { value: new THREE.Vector3(GLARE.spill, GLARE.far, GLARE.wash) },
          },
          // The tile under each point, from the centre of the map: x east, y south, as the plan counts them. The
          // light on the ground lies over the land itself; a mask's wall is one flat sheet.
          vertexShader: mask
            ? `uniform vec2 uSize, uCentre; varying vec2 vT;
              void main() { vT = vec2(position.x + uSize.x * 0.5 - 0.5, uSize.y * 0.5 - position.y - 0.5) - uCentre; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
            : `attribute vec2 aTile; varying vec2 vT;
              void main() { vT = aTile; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform float uAngle, uTime, uWarn; uniform vec2 uSize, uCentre; uniform vec4 uSweep; uniform vec3 uLook;
            varying vec2 vT;
            void main() {
              vec2 t = vT;
              float r = length(t);
              if (r <= uSweep.x + 0.5) discard;
              // How far round from the beam's middle this pixel lies, in tiles along its circle: over 0 is ahead of it.
              float d = mod(atan(t.y, t.x) - uAngle + 3.14159265, 6.28318531) - 3.14159265, off = d * r;
              float h = uSweep.y + (uSweep.z - uSweep.y) * clamp((r - uSweep.x) / (uSweep.w - uSweep.x), 0.0, 1.0);
              float beam = 1.0 - smoothstep(h - 1.2, h + 0.6, abs(off));
              float span = uWarn * r;
              float wedge = off > h - 0.5 ? 1.0 - smoothstep(span * 0.5, span + h, off) : 0.0;
              float live = 0.965 + 0.025 * sin(uTime * 1.7 - r * 0.2) + 0.01 * sin(uTime * 7.3);
              ${mask
                ? `// A mask: the beam is a white wall, its glare spilling a few tiles out; the wedge a pale warning.
              float spill = pow(max(0.0, 1.0 - (abs(off) - h) / uLook.x), 2.4) * uLook.z;
              float a = max(max(beam * 0.97, spill), wedge * 0.3);
              if (a < 0.01) discard;
              gl_FragColor = vec4(vec3(1.0, 0.985, 0.95) * live, a);`
                : `// Everyone else: warm light on the ground, brightest along its middle, and a faint wedge ahead.
              float core = 1.0 - smoothstep(0.0, h + 0.6, abs(off));
              float a = beam * (0.24 + 0.22 * core) * live + wedge * 0.06;
              if (a < 0.005) discard;
              gl_FragColor = vec4(vec3(1.0, 0.9, 0.68) * a, 1.0);`}
            }`,
          transparent: true, depthWrite: false, fog: false,
          ...(mask ? { depthTest: false, toneMapped: false } : { blending: THREE.AdditiveBlending }),
        });
        if (mask) {
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.width, b.height), mat);
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.y = 0.7;
          mesh.frustumCulled = false;
          return mesh;
        }
        // A sheet with a point on every tile, just over the ground (or the water), so the light lies on the land.
        const W = b.width, H = b.height, pos = new Float32Array(W * H * 3), tile = new Float32Array(W * H * 2), idx: number[] = [];
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            const i = y * W + x;
            pos.set([this.worldX(b, x), Math.max(this.groundY(b, x, y), 0.03) + 0.3, this.worldZ(b, y)], i * 3);
            tile.set([x - b.center.x, y - b.center.y], i * 2);
            if (x < W - 1 && y < H - 1) idx.push(i, i + W, i + 1, i + 1, i + W, i + W + 1);
          }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        geo.setAttribute("aTile", new THREE.BufferAttribute(tile, 2));
        geo.setIndex(idx);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        return mesh;
      };
      // The drowned road's ends: a ring of pale stones on the shore, half sunk, where a mask goes under. Everyone sees them.
      // To a mask they are lit, and main.ts's drawRoadMark lays a glow on them.
      const roads = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: "#c9cdd6", roughness: 0.9, emissive: "#3a4660", emissiveIntensity: 0.5 });
      const ends: { x: number; y: number }[] = [];
      isles.dark.forEach((_, k) => {
        const own = roadEnd(st.shrine, ISLE0 + k, PLAZA);
        if (own) ends.push(own);
        const light = roadEnd(st.shrine, PLAZA, ISLE0 + k);
        if (light) ends.push(light);
      });
      for (const e of ends) {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17 + (i % 3) * 0.04), stone);
          m.position.set(this.worldX(b, e.x) + Math.cos(a) * 0.95, this.groundY(b, e.x, e.y) + 0.05, this.worldZ(b, e.y) + Math.sin(a) * 0.95);
          m.rotation.set(i, i * 2, 0);
          roads.add(m);
        }
      }
      const bubbles = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.16, 8, 6),
        new THREE.MeshBasicMaterial({ color: "#dff2ff", transparent: true, opacity: 0.75, depthWrite: false }),
        96,
      );
      bubbles.count = 0;
      // After the sea, which is see-through too and would otherwise be laid over them.
      bubbles.renderOrder = 3;
      bubbles.frustumCulled = false;
      this.sweep = { ground: make(false), glare: make(true), roads, bubbles };
      this.scene.add(this.sweep.ground, roads, bubbles);
      this.glareScene.add(this.sweep.glare);
    }
    // Where the beam points now, between the last tick and this one.
    const angle = sweepAngle(st.snap.tick - 1 + Math.min(1, st.t));
    const mask = me.hv?.role === "mask";
    for (const m of [this.sweep.ground, this.sweep.glare]) {
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      u.uAngle!.value = angle;
      u.uTime!.value = time;
    }
    this.sweep.ground.visible = !mask;
    this.sweep.glare.visible = mask;
    ((this.sweep.roads.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined)?.emissive.set(mask ? "#c9d6f2" : "#3a4660");
    // A diving mask's trail: bubbles welling up along the road behind where it has got to, the newest the most.
    const bub = this.sweep.bubbles, m4 = new THREE.Matrix4();
    let n = 0;
    for (const p of st.snap.players) {
      const d = p.hv?.dive;
      if (!d) continue;
      const done = roadDone(d[4] - Math.min(1, Math.max(0, st.t)));
      for (let i = 0; i < 12 && n < 96; i++) {
        const f = done - i * 0.012;
        if (f < 0) break;
        const x = d[0] + (d[2] - d[0]) * f, y = d[1] + (d[3] - d[1]) * f, bob = (time * 1.7 + i * 0.37) % 1;
        // (The straight line can cross dry land: nothing bubbles up through that.)
        if (b.tiles[Math.round(y) * b.width + Math.round(x)] !== Tile.Water) continue;
        const w = 0.5 + 0.5 * Math.sin(i * 12.9 + p.id);
        m4.makeScale(1 - bob * 0.6, 1 - bob * 0.6, 1 - bob * 0.6).setPosition(this.worldX(b, x) + (w - 0.5) * 0.8, 0.05 + bob * 0.35, this.worldZ(b, y) + Math.cos(i * 7.1) * 0.4);
        bub.setMatrixAt(n++, m4);
        if (n >= 96) break;
      }
    }
    bub.count = n;
    bub.instanceMatrix.needsUpdate = true;
  }

  /**
   * Lighthouse Point's own things: the lighthouse on its four legs over the top brazier, the Ferry and a jetty at
   * every dark island's dock, each island's value on a sign over its brazier (ringed in its holder's colour, with the
   * tally under it), and the nightshades of the lighthouse island.
   */
  private drawPoint(st: DrawState, time: number) {
    const isles = st.shrine.gimmicks.harvest?.isles, b = st.shrine.board, hv = st.snap.harvest;
    if (!hv?.ferry || !isles) {
      if (this.point) this.point.all.visible = false;
      return;
    }
    const c = b.center;
    if (!this.point) {
      const all = new THREE.Group();
      const mat = (color: string, glow = "#000000", k = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, emissive: glow, emissiveIntensity: k });
      const put = (m: THREE.Object3D, x: number, y: number, z: number, into: THREE.Object3D = all) => (m.position.set(x, y, z), into.add(m), m);
      // The lighthouse: four stone legs round the brazier, a banded tower on them, a gallery, the lamp room and its cap.
      const cx = this.worldX(b, c.x), cz = this.worldZ(b, c.y), g0 = this.groundY(b, c.x, c.y);
      const tower = new THREE.Group();
      const stone = mat("#b9b3a6", "#2a2620", 0.4), band = mat("#8c2f2a", "#2a0d0b", 0.4), dark = mat("#2b2f3a", "#0a0c12", 0.5);
      for (const [dx, dz] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]] as const) put(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 3, 8), stone), dx, 1.5, dz, tower);
      put(new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.5, 16), stone), 0, 3.25, 0, tower);
      // (Above the platform: plain shapes, until the modelled tower loads and stands on the platform in their place. The
      // legs stay, so that the brazier under it can be seen and reached.)
      const shapes = new THREE.Group();
      tower.add(shapes);
      [stone, band, stone, band].forEach((m, i) => put(new THREE.Mesh(new THREE.CylinderGeometry(2.3 - (i + 1) * 0.22, 2.3 - i * 0.22, 2, 16), m), 0, 4.5 + i * 2, 0, shapes));
      put(new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.25, 16), dark), 0, 11.6, 0, shapes);
      const lamp = put(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.5, 12), new THREE.MeshBasicMaterial({ color: "#fff3c4" })), 0, 12.5, 0, shapes) as THREE.Mesh;
      put(new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.2, 12), dark), 0, 13.85, 0, shapes);
      // (Its modelled support, when there is one, takes the plain legs' and platform's place.)
      withModel("lighthouse-point/lighthouse-base", (o) => {
        for (const ch of tower.children) if (ch !== shapes && !ch.userData.model) ch.visible = false;
        o.userData.model = true;
        tower.add(o);
      });
      withModel("lighthouse-point/lighthouse", (o) => {
        o.userData.model = true;
        // (Modelled at its size in the game, tower only: it stands on the support's seat.)
        o.position.set(0, 3.5, 0);
        shapes.visible = false;
        tower.add(o);
      });
      put(tower, cx, g0, cz);
      // A pier at each island's dock, straight out from its shore (dockWay).
      const wood = mat("#6d5238", "#1a120a", 0.5), plank = mat("#c9a878", "#3a2a16", 0.7), plank2 = mat("#b8935f", "#33230f", 0.7);
      const lampGlass = new THREE.MeshBasicMaterial({ color: "#ffe2a0" });
      const calls = ferryRound(c, isles.dark.map((_, i) => dockOf(st.shrine, i)), isles.dark.map((_, i) => dockWay(st.shrine, i)), st.shrine.board);
      for (const k of calls) {
        const dx = k.out.x, dy = k.out.y, d = 1, jetty = new THREE.Group();
        // (A broad pier of pale planks on dark piles, with a lit lantern post at each seaward corner and a tall
        // signal lamp at its head: it has to read as a dock from the far side of an island. Ladi, 22 Dec.)
        const LEN = FERRY.pier, WIDE = 2.4, HEAD = LEN - 0.6 - 0.25;
        for (let i = 0; i < 8; i++) put(new THREE.Mesh(new THREE.BoxGeometry(LEN / 8 - 0.06, 0.12, WIDE), i % 2 ? plank : plank2), -0.6 + (i + 0.5) * (LEN / 8), 0.42, 0, jetty);
        for (const side of [1, -1]) {
          put(new THREE.Mesh(new THREE.BoxGeometry(LEN, 0.16, 0.14), wood), -0.6 + LEN / 2, 0.36, side * (WIDE / 2 - 0.05), jetty);
          for (const px of [-0.4, 0.75, 1.9, HEAD]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 6), wood), px, 0.1, side * (WIDE / 2), jetty);
          const post = put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.7, 6), wood), HEAD, 1.3, side * (WIDE / 2), jetty);
          void post;
          put(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.3), lampGlass), HEAD, 2.25, side * (WIDE / 2), jetty);
          const halo = glowSprite("#ffd98a", 1.9, 0.6);
          put(halo, HEAD, 2.25, side * (WIDE / 2), jetty);
        }
        // The pier's own pool of lamplight on the planks.
        // (Laid flat just over the deck: a sprite standing in it was cut off by the planks along a hard line.)
        const lightPool = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: GLOW, color: "#ffc870", transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
        lightPool.rotation.x = -Math.PI / 2;
        put(lightPool, HEAD - 0.6, 0.5, 0, jetty);
        jetty.rotation.y = -Math.atan2(dy / d, dx / d);
        put(jetty, this.worldX(b, k.dock.x), Math.max(0, this.groundY(b, k.dock.x, k.dock.y)), this.worldZ(b, k.dock.y));
      }
      // The Ferry: a broad low boat with a lantern on a post, always lit.
      const boat = new THREE.Group();
      put(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 1.5), wood), 0, 0.2, 0, boat);
      put(new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 1.1), mat("#4d3a28", "#120c06", 0.5)), 0, 0.02, 0, boat);
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), dark), -1.05, 1.3, 0, boat);
      put(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffe9a8" })), -1.05, 2.3, 0, boat);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: "#ffdf9a", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(2.4, 2.4, 1);
      put(glow, -1.05, 2.3, 0, boat);
      // The plain boat (3.1 by 1.5) and the first model (3.36 by 1.5) are drawn small and brought up to the Ferry's size.
      // The ship is modelled at that size, and takes their place when it loads.
      const small = new THREE.Group();
      for (const ch of [...boat.children]) if (ch !== glow) small.add(ch);
      small.scale.set(FERRY.size[0] / 3.36, 2, FERRY.size[1] / 1.5);
      boat.add(small);
      glow.position.set((-1.05 * FERRY.size[0]) / 3.36, 4.6, 0);
      glow.scale.set(5, 5, 1);
      let ship = false;
      withModel("lighthouse-point/ferry", (o) => {
        if (ship) return;
        for (const ch of small.children) ch.visible = false;
        small.add(o);
        // (A smaller, fainter glow than the plain boat's: this one would wash the model's wood out.)
        glow.position.set((-1.37 * FERRY.size[0]) / 3.36, 3.02, (0.22 * FERRY.size[1]) / 1.5);
        glow.scale.set(3.4, 3.4, 1);
        glow.material.opacity = 0.4;
        this.ferryDeck = 0.4;
      });
      withModel("lighthouse-point/ship", (o) => {
        ship = true;
        small.visible = false;
        boat.add(o);
        const lantern = o.getObjectByName("lantern");
        if (lantern) glow.position.copy(lantern.position);
        glow.scale.set(4, 4, 1);
        glow.material.opacity = 0.4;
        this.ferryDeck = 0.9;
      });
      all.add(boat);
      // A sign over each dark island's brazier.
      const labels = isles.dark.map(([x, y]) => {
        const cv = document.createElement("canvas");
        cv.width = cv.height = 128;
        const tex = new THREE.CanvasTexture(cv);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
        sp.scale.set(4, 4, 1);
        // Drawn after every plant, and under the dark (the shroud is 60). The cattails are one see-through mesh for the
        // whole map, so on the northern islands they were sorted in front of the sign and painted over it.
        sp.renderOrder = 59;
        put(sp, this.worldX(b, c.x + x), this.groundY(b, c.x + x, c.y + y) + 4.2, this.worldZ(b, c.y + y));
        return { sp, cv, tex, key: "" };
      });
      this.point = { all, boat, lamp, labels, calls, shades: new Map(), was: null, at: null };
      this.scene.add(all);
    }
    const pt = this.point, f = hv.ferry;
    pt.all.visible = true;
    // The Ferry, between where it was last tick and where it is now; it faces the way it goes, and rocks a little.
    if (!pt.was || pt.was.tick !== st.snap.tick) {
      const from = pt.was && pt.was.tick === st.snap.tick - 1 && pt.at ? pt.at : { x: f.x, y: f.y };
      pt.was = { x: from.x, y: from.y, tick: st.snap.tick };
      pt.at = { x: f.x, y: f.y };
    }
    const k = Math.min(1, st.t), fx = pt.was.x + (f.x - pt.was.x) * k, fy = pt.was.y + (f.y - pt.was.y) * k;
    pt.boat.position.set(this.worldX(b, fx), 0.12 + 0.05 * Math.sin(time * 2.1), this.worldZ(b, fy));
    if (Math.hypot(f.x - pt.was.x, f.y - pt.was.y) > 0.05) pt.boat.rotation.y = -Math.atan2(f.y - pt.was.y, f.x - pt.was.x);
    // At a dock it lies broadside to the pier, its side against the pier's head.
    const berth = f.at >= 0 ? pt.calls.find((q) => q.isle === f.at) : undefined;
    if (berth) pt.boat.rotation.y = -ferryBerth(berth, -pt.boat.rotation.y);
    pt.boat.rotation.z = 0.03 * Math.sin(time * 1.6);
    (pt.lamp.material as THREE.MeshBasicMaterial).color.setScalar(0.9 + 0.1 * Math.sin(time * 5));
    // The signs: the island's value, ringed in its holder's colour, with the tally under it. Redrawn only on a change.
    (hv.isles ?? []).forEach(([holder, tally, value], i) => {
      const l = pt.labels[i];
      if (!l) return;
      const due = f.at === i ? "in" : f.next === i && f.left <= 12 ? "due" : "";
      const key = `${holder}:${tally}:${value}:${due}`;
      if (key === l.key) return;
      l.key = key;
      const g = l.cv.getContext("2d")!, tint = holder >= 0 ? GUILD_COLORS[holder]! : "#cfd6e4";
      g.clearRect(0, 0, 128, 128);
      g.beginPath();
      g.arc(64, 56, 44, 0, Math.PI * 2);
      g.fillStyle = "rgba(12,14,24,0.82)";
      g.fill();
      g.lineWidth = due ? 9 : 6;
      g.strokeStyle = tint;
      if (!due && holder < 0) g.setLineDash([9, 7]);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#ffffff";
      g.font = "bold 54px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(value), 64, 58);
      if (holder >= 0) {
        g.fillStyle = tint;
        g.font = "bold 22px system-ui, sans-serif";
        g.fillText(`+${tally}`, 64, 114);
      }
      l.tex.needsUpdate = true;
    });
    // The nightshades: a blur that never quite holds still, on the tile each is on this tick.
    const seen = new Set<number>();
    for (const sh of st.snap.standers ?? []) {
      seen.add(sh.id);
      let sp = pt.shades.get(sh.id);
      if (!sp) {
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: standerTexture(), transparent: true, opacity: 0, depthWrite: false }));
        sp.scale.set(1.5, 2.6, 1);
        pt.all.add(sp);
        pt.shades.set(sh.id, sp);
      }
      // It doesn't glide: it is gone from one tile and there on the next, dim for a moment as it arrives (Ladi, 22 Dec).
      if (sp.userData.x !== sh.x || sp.userData.y !== sh.y) {
        if (sp.userData.x !== undefined) sp.material.opacity = 0.12;
        (sp.userData.x = sh.x), (sp.userData.y = sh.y);
      }
      sp.position.set(this.worldX(b, sh.x), 1.3 + this.groundY(b, sh.x, sh.y), this.worldZ(b, sh.y));
      sp.material.opacity = Math.min(0.92, sp.material.opacity + 0.09);
      sp.scale.x = 1.5 + 0.12 * Math.sin(time * 7 + sh.id);
    }
    for (const [id, sp] of pt.shades)
      if (!seen.has(id)) {
        pt.all.remove(sp);
        sp.material.dispose();
        pt.shades.delete(id);
      }
  }

  /**
   * A jump, by teleport stone or Solar Jump. A small sun flares at both ends and a broad stream of
   * light arcs up and over, like a rainbow, from where they left to where they land; then the stream
   * is drawn in after them into the lantern, with embers carried along it, and ash falls from the
   * lantern, its light spent (the lantern itself is dimmed in the lamplighter loop). `mine` draws
   * the stream over the shroud, for the one who jumped. The stream is white at its heart and `tint`,
   * the jumper's guild colour, at its edges.
   */
  private spawnPort(b: Board, from: [number, number], to: [number, number], time: number, mine: boolean, tint: string) {
    const at = (x: number, y: number) => new THREE.Vector3(this.worldX(b, x), this.groundY(b, x, y) + 1.25, this.worldZ(b, y));
    const a = at(from[0], from[1]), z = at(to[0], to[1]);
    const span = a.distanceTo(z);
    const rise = Math.min(PORT_LOOK.riseMax, PORT_LOOK.rise + span * PORT_LOOK.risePer);
    const along = (u: number, out = new THREE.Vector3()) => out.copy(a).lerp(z, u).setY(a.y + (z.y - a.y) * u + rise * 4 * u * (1 - u));
    // A loose bundle of fine strands that part in the middle of the arc and meet at its ends, with two
    // broad faint veils drifting round them. Each is a thin band lying flat along its own path.
    const N = 48, pos: number[] = [], uv: number[] = [], look: number[] = [], idx: number[] = [];
    const flat = new THREE.Vector3(z.z - a.z, 0, -(z.x - a.x));
    if (flat.lengthSq() < 1e-6) flat.set(1, 0, 0);
    flat.normalize();
    const p = new THREE.Vector3();
    const spread = Math.min(1.5, 0.35 + span * 0.05);
    const STRANDS = 14, VEILS = 3;
    for (let s = 0; s < STRANDS + VEILS; s++) {
      const veil = s >= STRANDS;
      const base = pos.length / 3;
      // The last veil is the glow down the middle that holds the bundle together.
      const glow = s === STRANDS + VEILS - 1;
      const r = glow ? 0 : veil ? spread * 1.5 : spread * (0.15 + 0.85 * hash(s, 91)), turns = (veil ? 1.4 : 0.6) + hash(s, 92) * 1.4, ph = hash(s, 93) * Math.PI * 2;
      const w = (glow ? 1.7 : veil ? 1.0 : 0.16 + 0.3 * hash(s, 94)) * 0.5, alpha = glow ? 0.5 : veil ? 0.35 : 0.7 + 0.5 * hash(s, 95);
      for (let i = 0; i <= N; i++) {
        const u = i / N, open = Math.pow(Math.sin(Math.PI * u), 0.7) * r, th = ph + u * turns * Math.PI * 2;
        along(u, p).addScaledVector(flat, Math.cos(th) * open);
        p.y += Math.sin(th) * open * 0.6;
        const ww = w * (veil ? 0.4 + Math.sin(Math.PI * u) : 1);
        pos.push(p.x - flat.x * ww, p.y, p.z - flat.z * ww, p.x + flat.x * ww, p.y, p.z + flat.z * ww);
        uv.push(u, 0, u, 1);
        look.push(alpha, hash(s, 96), veil ? 1 : 0, alpha, hash(s, 96), veil ? 1 : 0);
        if (i < N) idx.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("aLook", new THREE.Float32BufferAttribute(look, 3));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uTime: { value: 0 }, uSun: { value: new THREE.Color(tint) }, uCore: { value: new THREE.Color(PORT_LOOK.core) } },
      vertexShader: "attribute vec3 aLook; varying vec2 vUv; varying vec3 vLook; void main() { vUv = uv; vLook = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform float uHead, uTail, uTime; uniform vec3 uSun, uCore; varying vec2 vUv; varying vec3 vLook;
        void main() {
          float lit = smoothstep(uTail - 0.01, uTail + 0.09, vUv.x) * (1.0 - smoothstep(uHead - 0.03, uHead + 0.001, vUv.x));
          float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
          // Long-exposure streaks: bright runs racing along each strand, brightest just behind the head.
          float run = fract(vUv.x * (3.0 + 5.0 * vLook.y) - uTime * (2.5 + 3.0 * vLook.y) + vLook.y * 9.0);
          float streak = 0.45 + 0.55 * smoothstep(0.0, 0.25, run) * (1.0 - smoothstep(0.6, 1.0, run));
          float lead = 0.6 + 0.9 * smoothstep(uHead - 0.35, uHead, vUv.x);
          // A veil is soft and wavering; a strand is a hard bright thread.
          float veil = 0.6 + 0.4 * sin(vUv.x * 18.0 - uTime * 6.0 + vUv.y * 4.0);
          float a = lit * vLook.x * mix(pow(across, 0.8) * streak * lead, across * across * veil, vLook.z);
          gl_FragColor = vec4(mix(uSun, uCore, mix(pow(across, 2.0) * 0.7, 0.6, vLook.z)) * a * 2.4, a);
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: !mine,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    });
    const stream = new THREE.Mesh(geo, mat);
    stream.frustumCulled = false;
    stream.renderOrder = mine ? 62 : 0;
    this.scene.add(stream);
    const dot = (color: string, opacity: number, size: number) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity, depthWrite: false, depthTest: !mine, fog: false }));
      s.scale.setScalar(size);
      s.renderOrder = mine ? 62 : 0;
      this.scene.add(s);
      return s;
    };
    const flares = [a, z].map((c) => {
      const s = dot(tint, 1, 0.4);
      s.position.copy(c);
      return s;
    });
    // Embers ride the stream in, each a little behind the last.
    const embers = Array.from({ length: 12 }, (_, i) => ({ s: dot(PORT_LOOK.core, 0.95, 0.12 + 0.08 * hash(i, 71)), lag: hash(i, 72), off: new THREE.Vector3((hash(i, 73) - 0.5) * 0.6, (hash(i, 74) - 0.5) * 0.6, (hash(i, 75) - 0.5) * 0.6) }));
    const ash = Array.from({ length: 7 }, (_, i) => {
      const s = dot("#8a8d92", 0, 0.09 + 0.05 * hash(i, 81));
      s.material.depthTest = true;
      s.position.set(z.x + (hash(i, 82) - 0.5) * 0.5, z.y + 0.1, z.z + (hash(i, 83) - 0.5) * 0.5);
      return { s, v: new THREE.Vector3((hash(i, 84) - 0.5) * 0.5, -0.55 - 0.5 * hash(i, 85), (hash(i, 86) - 0.5) * 0.5) };
    });
    // The bright head that leads the stream over, and sparkles shed along the way.
    const head = [dot(tint, 0.8, 2.4), dot(PORT_LOOK.core, 1, 0.9)];
    const sparks = Array.from({ length: 44 }, (_, i) => ({ s: dot(PORT_LOOK.core, 0, 0.14 + 0.2 * hash(i, 61)), u: 0.04 + 0.92 * hash(i, 62), seed: hash(i, 63) * 40, off: new THREE.Vector3((hash(i, 64) - 0.5) * spread * 2.2, (hash(i, 65) - 0.5) * spread * 1.4, (hash(i, 66) - 0.5) * spread * 2.2) }));
    this.ports.push({ born: time, last: time, along, stream, flares, embers, ash, head, sparks });
  }

  private dropPort(pf: (typeof this.ports)[number]) {
    this.scene.remove(pf.stream);
    pf.stream.geometry.dispose();
    (pf.stream.material as THREE.Material).dispose();
    for (const s of [...pf.flares, ...pf.head, ...pf.sparks.map((e) => e.s), ...pf.embers.map((e) => e.s), ...pf.ash.map((a) => a.s)]) (this.scene.remove(s), s.material.dispose());
  }

  /**
   * The open walk (Ladi, 31 Dec): the box he can see lights and drops in, drawn round him as the reach square is (fainter, cool),
   * and a dim glow at each light asleep inside it. The room decides what is in it; this only draws it.
   */
  /**
   * The open walk (Ladi, 31 Dec: "completely hide the map including all the sprites in the dark that are past 10 tiles radius. The
   * only thing we show is Solenne and Fen's light and the 10 tile radius around Rook", and "We can also show the wisps that we have
   * woken"): a dark sheet over the whole board, over every sprite, open only on his sight box (the drawn one), on Solenne's and
   * Fen's pools of light, and on each light he has woken, wherever they are.
   */
  private drawWalkCover(st: DrawState, b: Board) {
    const s = st.roadSee, me = st.snap.players.find((p) => p.id === st.me), P = COVER_PAST, W = b.width + 2 * P, H = b.height + 2 * P;
    let c = this.walkCover;
    if (!s || !me) return void (c && (c.mesh.visible = false));
    if (!c || c.w !== W || c.h !== H) {
      if (c) this.scene.remove(c.mesh), c.tex.dispose(), c.mesh.geometry.dispose(), (c.mesh.material as THREE.Material).dispose();
      const tex = new THREE.DataTexture(new Uint8Array(W * H * 4), W, H, THREE.RGBAFormat);
      // (The colour below is what shows on the screen: near black, darker than the unlit land in his box.)
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = tex.minFilter = THREE.LinearFilter;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.7;
      // Over every sprite and glow; only his sight box's line goes over it.
      mesh.renderOrder = 60;
      this.scene.add(mesh);
      c = this.walkCover = { mesh, tex, key: "", w: W, h: H };
    }
    c.mesh.visible = true;
    const mx = Math.round(me.x), my = Math.round(me.y), r = s.box, pools = walkPools(st);
    const key = `${mx},${my},${r}|${pools.map((q) => `${q.x},${q.y}`).join(";")}`;
    if (key === c.key) return;
    c.key = key;
    const data = c.tex.image.data as Uint8Array;
    // (Board tiles; the cover runs on past the board, over the land that lies round it.)
    for (let y = -P; y < H - P; y++)
      for (let x = -P; x < W - P; x++) {
        const o = ((H - 1 - y - P) * W + x + P) * 4;
        const open = (Math.abs(x - mx) <= r && Math.abs(y - my) <= r) || pools.some((q) => Math.hypot(x - q.x, y - q.y) <= q.r);
        data[o] = 3;
        data[o + 1] = 4;
        data[o + 2] = 9;
        data[o + 3] = open ? 0 : 255;
      }
    c.tex.needsUpdate = true;
  }

  private drawSight(st: DrawState, b: Board, time: number) {
    const s = st.roadSee, me = st.snap.players.find((p) => p.id === st.me);
    if (!s || !me) {
      if (this.seeBox) this.seeBox.visible = false;
      for (const g of this.asleepGlows) g.visible = false;
      return;
    }
    if (!this.seeBox) {
      this.seeBox = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineDashedMaterial({ color: "#fff3c4", dashSize: 0.5, gapSize: 0.35, transparent: true, opacity: 0.6, depthTest: false }),
      );
      this.seeBox.frustumCulled = false;
      this.seeBox.renderOrder = 61;
      this.scene.add(this.seeBox);
    }
    const mx = me.px + (me.x - me.px) * st.t, my = me.py + (me.y - me.py) * st.t, r = s.box, ox = b.width / 2, oy = b.height / 2;
    const x0 = Math.max(0, mx - r), y0 = Math.max(0, my - r), x1 = Math.min(b.width, mx + r + 1), y1 = Math.min(b.height, my + r + 1);
    const pos = this.seeBox.geometry.getAttribute("position") as THREE.BufferAttribute, h = this.groundY(b, Math.round(mx), Math.round(my)) + 0.06;
    pos.setXYZ(0, x0 - ox, h, y0 - oy);
    pos.setXYZ(1, x1 - ox, h, y0 - oy);
    pos.setXYZ(2, x1 - ox, h, y1 - oy);
    pos.setXYZ(3, x0 - ox, h, y1 - oy);
    pos.needsUpdate = true;
    this.seeBox.computeLineDistances();
    this.seeBox.visible = true;
    while (this.asleepGlows.length < s.asleep.length) {
      const g = glowSprite("#ffe6b0", 1.6, 0.8);
      // Whole, wherever it lies in his box: not cut by the ground, the grass or a wreck in front of it.
      (g.material as THREE.SpriteMaterial).depthTest = false;
      this.scene.add(g);
      this.asleepGlows.push(g);
    }
    this.asleepGlows.forEach((g, i) => {
      const p = s.asleep[i];
      g.visible = !!p;
      if (!p) return;
      g.position.set(this.worldX(b, p.x), this.groundY(b, p.x, p.y) + 0.35, this.worldZ(b, p.y));
      (g.material as THREE.SpriteMaterial).opacity = 0.65 + 0.2 * Math.sin(time * 1.3 + i);
    });
  }

  /**
   * The shared light cue [D, the shard-cue brief]: the road's dim warm glow on every light asleep near him, and a warm ring on each
   * spot that needs light, dim and breathing while it waits, faster once what it needs is near, bright and steady when it is met.
   */
  private drawCue(st: DrawState, b: Board, time: number) {
    const c = st.cue;
    const asleep = c?.asleep ?? [], rings = c?.rings ?? [];
    while (this.cueGlows.length < asleep.length) {
      const g = glowSprite("#ffe6b0", 1.6, 0.8);
      (g.material as THREE.SpriteMaterial).depthTest = false;
      this.scene.add(g);
      this.cueGlows.push(g);
    }
    this.cueGlows.forEach((g, i) => {
      const p = asleep[i];
      g.visible = !!p;
      if (!p) return;
      g.position.set(this.worldX(b, p.x), this.groundY(b, p.x, p.y) + 0.35, this.worldZ(b, p.y));
      (g.material as THREE.SpriteMaterial).opacity = 0.65 + 0.2 * Math.sin(time * 1.3 + i);
    });
    while (this.cueRings.length < rings.length) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color: "#ffe6b0", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 60;
      this.scene.add(m);
      this.cueRings.push(m);
    }
    this.cueRings.forEach((m, i) => {
      const q = rings[i];
      m.visible = !!q;
      if (!q) return;
      m.scale.setScalar(q.r);
      m.position.set(this.worldX(b, q.x), this.groundY(b, q.x, q.y) + 0.07, this.worldZ(b, q.y));
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = q.state === "met" ? 0.95 : q.state === "near" ? 0.5 + 0.3 * Math.sin(time * 4 + i) : 0.28 + 0.14 * Math.sin(time * 1.3 + i);
    });
  }

  private drawPorts(time: number) {
    const ease = (x: number) => x * x * (3 - 2 * x);
    const span = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
    this.ports = this.ports.filter((pf) => {
      const t = time - pf.born;
      if (t > PORT_LOOK.spool + PORT_LOOK.spent + 0.2) {
        this.dropPort(pf);
        return false;
      }
      // The stream: its head arcs over to the landing, then its tail is drawn in after it.
      const u = (pf.stream.material as THREE.ShaderMaterial).uniforms;
      const tail = ease(span(t, PORT_LOOK.hold, PORT_LOOK.spool));
      const lead = ease(span(t, 0, PORT_LOOK.draw));
      u.uHead!.value = lead * 1.04;
      u.uTail!.value = tail * 1.12 - 0.02;
      // The head: a bright point with a halo, out in front until it lands, then gone into the lantern.
      pf.head.forEach((s, k) => {
        s.visible = lead < 1;
        pf.along(lead, s.position);
        s.scale.setScalar((k ? 0.9 : 2.4) * (0.85 + 0.15 * Math.sin(time * 40 + k)));
      });
      // Sparkles: shed where the stream is, twinkling, sinking a little as they go out.
      for (const e of pf.sparks) {
        const on = e.u < lead && e.u > tail - 0.12;
        const k = span(e.u, tail - 0.12, tail + 0.05);
        e.s.visible = on;
        if (!on) continue;
        pf.along(e.u, e.s.position).add(e.off);
        e.s.position.y -= (1 - k) * 0.5;
        e.s.material.opacity = (0.35 + 0.65 * Math.abs(Math.sin(time * 9 + e.seed))) * (0.25 + 0.75 * k);
      }
      u.uTime!.value = time;
      pf.stream.visible = tail < 1;
      // The flare: a small sun that swells and is gone in a third of a second.
      const f = Math.min(1, t / PORT_LOOK.flare);
      for (const s of pf.flares) {
        s.visible = f < 1;
        s.scale.setScalar(0.4 + 2.6 * Math.sin(f * Math.PI));
        s.material.opacity = 1 - f * f;
      }
      // Embers: carried along the stream and into the glass.
      for (const e of pf.embers) {
        const k = ease(span(t, PORT_LOOK.draw * 0.5 + e.lag * 0.3, PORT_LOOK.spool + 0.05));
        e.s.visible = k > 0 && k < 1;
        pf.along(k, e.s.position).addScaledVector(e.off, Math.sin(k * Math.PI));
        e.s.material.opacity = 0.95 * Math.min(1, (1 - k) * 4);
      }
      // Ash: once the stream is in, it drifts down off the lantern and thins out.
      const dt = Math.min(0.05, Math.max(0, time - pf.last));
      pf.last = time;
      const s = t - PORT_LOOK.spool * 0.8;
      for (const a of pf.ash) {
        if (s > 0) a.s.position.addScaledVector(a.v, dt);
        a.s.material.opacity = s > 0 ? 0.7 * Math.max(0, 1 - s / PORT_LOOK.spent) : 0;
      }
      return true;
    });
  }

  private drawMaze(st: DrawState, time: number) {
    const mz = this.maze!, b = st.shrine.board;
    const dt = Math.min(0.1, Math.max(0, time - (this.mazeTime || time)));
    this.mazeTime = time;
    // A cut hedge is stubs; one being cut shakes.
    // An old hedge the growing season hasn't reached is left off the end of the list: still solid.
    const states = st.snap.hedges ?? [];
    mz.hedges.forEach((h, i) => {
      const v = states[i];
      if (h.solid) {
        h.solid.visible = v === undefined;
        h.thin.visible = v !== undefined;
      }
      if (v === undefined) return;
      // Down is stubs. One about to grow shut is half up, in bud and trembling, so nobody is caught by it.
      const bud = v < 0 && -v <= MAZE.bud;
      const want = v >= 0 ? 1 : bud ? 0.5 : 0.1;
      h.k += (want - h.k) * Math.min(1, dt * 6);
      h.thin.scale.y = h.k;
      h.group.position.x = v > 0 ? Math.sin(time * 40) * 0.03 * v : bud ? Math.sin(time * 28 + i) * 0.035 : 0;
    });
    mz.stones.forEach((s, i) => (s.material.opacity = 0.5 + 0.25 * Math.sin(time * 2 + i)));
    const seen = new Set<number>();
    if (fistModel)
      for (const f of st.snap.fists ?? []) {
        seen.add(f.id);
        let r = mz.fists.get(f.id);
        if (!r) {
          const body = skeletonClone(fistModel.scene);
          body.scale.setScalar(1.2);
          const root = new THREE.Group();
          root.add(body);
          const light = new THREE.PointLight("#d8ff6a", 0, 7, 2);
          light.position.set(0, 1.9, 0.6);
          root.add(light);
          this.scene.add(root);
          const mixer = new THREE.AnimationMixer(body);
          const actions: Record<string, THREE.AnimationAction> = {};
          for (const c of fistModel.clips) actions[c.name] = mixer.clipAction(c);
          for (const n of ["open", "fire", "sleep", "wake", "countdown", "reach", "blink"]) if (actions[n]) (actions[n]!.setLoop(THREE.LoopOnce, 1), (actions[n]!.clampWhenFinished = true));
          r = { root, mixer, actions, clip: "", light, face: Math.atan2(Math.cos(f.face), Math.sin(f.face)), until: 0, state: f.state, then: "", reachAt: 0, stillUntil: 0 };
          mz.fists.set(f.id, r);
        }
        const rig = r;
        rig.root.position.set(this.worldX(b, f.x), this.groundY(b, f.x, f.y), this.worldZ(b, f.y));
        // Awake and idle it turns after whoever is nearest, hedge or no hedge, about a quarter turn a second.
        // Counting down it faces the way the engine has aimed its blast.
        const near = st.snap.players.map((p) => ({ p, d: Math.hypot(p.x - f.x, p.y - f.y), v: Math.hypot(p.x - p.px, p.y - p.py) / (TICK_MS / 1000) })).sort((a, c) => a.d - c.d)[0];
        const awake = f.state !== "asleep";
        const want = f.state === "charge" || !near ? Math.atan2(Math.cos(f.face), Math.sin(f.face)) : Math.atan2(near.p.x - f.x, near.p.y - f.y);
        if (awake) {
          const turn = Math.atan2(Math.sin(want - rig.face), Math.cos(want - rig.face));
          const most = (f.state === "charge" ? 8 : Math.PI / 2) * dt;
          rig.face += Math.max(-most, Math.min(most, turn));
        }
        rig.root.rotation.y = rig.face;
        // One-shot clips play through before whatever follows them: wake then blink then idle, fire then idle.
        const has = (n: string) => !!rig.actions[n];
        const once = (name: string, then = "") => ((rig.until = time + (rig.actions[name]?.getClip().duration ?? 0)), (rig.then = then), name);
        let clip = rig.clip;
        if (f.fired) clip = once("fire");
        else if (f.state !== rig.state && f.state === "charge") {
          // The count: its fingers fold one by one over the whole charge.
          clip = has("countdown") ? "countdown" : once("open");
          rig.until = has("countdown") ? Infinity : rig.until;
          if (rig.actions.countdown) rig.actions.countdown.timeScale = rig.actions.countdown.getClip().duration / ((MAZE.fistCharge * TICK_MS) / 1000);
        } else if (f.state !== rig.state && f.state === "asleep") clip = once("sleep");
        else if (f.state !== rig.state && rig.state === "asleep") clip = once("wake", has("blink") ? "blink" : "");
        else if (rig.until !== Infinity && time >= rig.until) {
          if (rig.then) clip = once(rig.then);
          else clip = f.state === "charge" ? "charge" : f.state === "asleep" ? "asleep" : has("idle") ? "idle" : "float";
        }
        if (f.state !== "charge" && rig.until === Infinity) rig.until = 0;
        rig.state = f.state;
        // A runner passing close makes it lunge, at most once every 4 seconds.
        if (clip === "idle" && near && near.d <= 2.5 && near.v > 3 && time >= rig.reachAt && has("reach")) {
          clip = once("reach");
          rig.reachAt = time + 4;
          const mine = st.snap.players.find((p) => p.id === st.me);
          if (mine) fistReachSound(f.x - mine.x, f.y - mine.y);
        }
        if (clip !== rig.clip && rig.actions[clip]) {
          const next = rig.actions[clip]!;
          next.reset().play();
          const prev = rig.actions[rig.clip];
          if (prev) next.crossFadeFrom(prev, 0.12, false);
          rig.clip = clip;
        }
        // Watched from close by someone standing still, it stops moving its fingers. It starts again a moment after they move.
        if (rig.actions.idle) {
          const watched = !!near && near.d <= 3 && near.v < 0.3;
          if (watched) rig.stillUntil = time + 0.4;
          rig.actions.idle.timeScale = time < rig.stillUntil ? 0 : 1;
        }
        rig.mixer.update(dt);
        // Its eye is painted on, so the charge is a light that builds in front of the palm.
        const k = f.state === "charge" ? 1 - f.left / MAZE.fistCharge : 0;
        rig.light.intensity += ((f.fired ? 9 : k * 5) - rig.light.intensity) * Math.min(1, dt * 10);
      }
    for (const [id, r] of mz.fists) if (!seen.has(id)) (this.scene.remove(r.root), mz.fists.delete(id));
  }

  private addVillage(b: Board, shrine: Shrine, g: THREE.Group, fields: Set<number>, th: Theme) {
    const W = b.width, H = b.height, K = 8, id = shrine.id;
    // The walled town is the middle of the map; beyond it the lanes run out into open desert.
    // The town wall is eight-sided: these are its corners from the middle, as tools/six-hearths-plan.py draws it.
    // For three and four guilds it is a square with a gate in each side (tools/six-hearths-four-plan.py).
    const square = shrine.teams > 2;
    const CORNERS: [number, number][] = square
      ? [[-46, -46], [46, -46], [46, 46], [-46, 46]]
      : [[-21.6, -43], [21.6, -43], [50, -12.8], [50, 12.8], [21.6, 43], [-21.6, 43], [-50, 12.8], [-50, -12.8]];
    const inTown = (x: number, y: number) => {
      const dx = Math.abs(x - b.center.x), dy = Math.abs(y - b.center.y);
      return square ? dx <= 46 && dy <= 46 : dx <= 50 && dy <= 43 && dx / 62 + dy / 66 <= 1;
    };
    const lane = (t: Tile | undefined) => t === Tile.Floor || t === Tile.Lamp || t === Tile.Stair || t === Tile.High || t === Tile.Brazier;
    // Smooth outlines. The rules are square tiles, but a wall or a paving edge that follows them reads as
    // stair steps. So what can't be walked (yards, bazaars, desert) is blurred a little, outlined where it
    // meets the lanes, and the outline straightened into a few long runs. Walls and paving both follow it.
    const market = new Set(shrine.farField.map((p) => p.y * W + p.x));
    const openAt = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && (lane(b.tiles[y * W + x]) || b.tiles[y * W + x] === Tile.Gate) && !market.has(y * W + x);
    const outlines: { x: number; y: number }[][] = [];
    {
      const P = 2, gw = W + P * 2, gh = H + P * 2, occ = new Float32Array(gw * gh), soft = new Float32Array(gw * gh);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) occ[(y + P) * gw + x + P] = openAt(x, y) ? 0 : 1;
      for (let y = 1; y < gh - 1; y++)
        for (let x = 1; x < gw - 1; x++) {
          let s = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += occ[(y + dy) * gw + x + dx]! * (dx ? 1 : 2) * (dy ? 1 : 2);
          soft[y * gw + x] = s / 16;
        }
      const at = (x: number, y: number) => {
        const fx = Math.min(gw - 1.001, Math.max(0, x + P)), fy = Math.min(gh - 1.001, Math.max(0, y + P)), x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, w = fy - y0;
        return (soft[y0 * gw + x0]! * (1 - u) + soft[y0 * gw + x0 + 1]! * u) * (1 - w) + (soft[(y0 + 1) * gw + x0]! * (1 - u) + soft[(y0 + 1) * gw + x0 + 1]! * u) * w;
      };
      // Straighten: drop every point that lies within `tol` of the line between its kept neighbours.
      const straighten = (pts: { x: number; y: number }[], tol: number) => {
        const keep = new Uint8Array(pts.length);
        const go = (i: number, j: number) => {
          let far = -1, most = tol;
          const a = pts[i]!, c = pts[j]!, len = Math.hypot(c.x - a.x, c.y - a.y) || 1;
          for (let k = i + 1; k < j; k++) {
            const d = Math.abs((pts[k]!.x - a.x) * (c.y - a.y) - (pts[k]!.y - a.y) * (c.x - a.x)) / len;
            if (d > most) (most = d), (far = k);
          }
          if (far < 0) return;
          keep[far] = 1;
          go(i, far);
          go(far, j);
        };
        const half = pts.length >> 1;
        keep[0] = keep[half] = keep[pts.length - 1] = 1;
        go(0, half);
        go(half, pts.length - 1);
        return pts.filter((_, k) => keep[k]);
      };
      for (const loop of contourLoops((x, y) => 0.42 - at(x, y), -P, -P, W - 1 + P, H - 1 + P, 0.5)) if (loop.length > 6) outlines.push(straighten(loop, 0.42));
    }
    // Ground: pale sand over everything, grey flagstones laid along the lanes with sand drifted over their edges.
    const mask = (blur: number, on: (t: Tile, x: number, y: number) => number) => {
      const cv = document.createElement("canvas");
      cv.width = W * K;
      cv.height = H * K;
      const c = cv.getContext("2d")!;
      c.fillStyle = "#000";
      c.fillRect(0, 0, cv.width, cv.height);
      c.filter = blur ? `blur(${blur}px)` : "none";
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const a = on(b.tiles[y * W + x]!, x, y);
          if (a <= 0) continue;
          const s = Math.round(a * 255);
          c.fillStyle = `rgb(${s},${s},${s})`;
          c.fillRect(x * K - 1, y * K - 1, K + 2, K + 2);
        }
      c.filter = "none";
      return { cv, c };
    };
    const layer = (cv: HTMLCanvasElement, map: THREE.Texture, y: number, color = "#ffffff") => {
      const alpha = new THREE.CanvasTexture(cv);
      alpha.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map, alphaMap: alpha, color, roughness: 1, transparent: true, alphaTest: 0.04 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, y, 0);
      m.receiveShadow = true;
      g.add(m);
    };
    layer(mask(0, (t) => (t === Tile.Edge ? 0 : 1)).cv, tex("textures/six-hearths-sand.webp", Math.max(W, H) / 7), 0.014);
    // Outside the wall the caravan tracks are trodden earth: a darker band of sand under the worn flags.
    layer(mask(3, (t, x, y) => (lane(t) && !inTown(x + 0.5, y + 0.5) ? 0.6 : 0)).cv, tex("textures/six-hearths-sand.webp", Math.max(W, H) / 7), 0.017, "#b08c5c");
    // Flagstones: whole in the town, wearing thin and half buried the farther out a lane runs.
    const paved = mask(0, () => 0);
    {
      const c = paved.c, px = (p: { x: number; y: number }) => [(p.x + 0.5) * K, (p.y + 0.5) * K] as const;
      c.filter = "blur(1.6px)";
      c.fillStyle = "rgb(219,219,219)";
      c.fillRect(0, 0, W * K, H * K);
      c.fillStyle = "#fff";
      c.beginPath();
      CORNERS.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"]((b.center.x + x + 0.5) * K, (b.center.y + y + 0.5) * K));
      c.fill();
      c.fillStyle = "#000";
      c.beginPath();
      for (const loop of outlines) {
        loop.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...px(p)));
        c.closePath();
      }
      c.fill("evenodd");
      c.filter = "none";
    }
    for (let k = 0; k < W * H * 2; k++) {
      // Drifts of sand lying across the paving.
      const x = hash(k, 31) * W, y = hash(k, 47) * H;
      if (!lane(b.tiles[Math.floor(y) * W + Math.floor(x)]) || inTown(x, y) === hash(k, 5) > 0.25) continue;
      paved.c.fillStyle = `rgba(0,0,0,${0.25 + hash(k, 9) * 0.4})`;
      paved.c.beginPath();
      paved.c.ellipse(x * K, y * K, (0.5 + hash(k, 13) * 1.6) * K, (0.3 + hash(k, 17) * 0.7) * K, hash(k, 19) * 3, 0, 7);
      paved.c.fill();
    }
    layer(paved.cv, tex("textures/six-hearths-flagstone.webp", Math.max(W, H) / 5), 0.02, "#e4e6ea");

    // Walls. The town wall is plastered adobe with a scalloped top, set straight from corner tower to corner
    // tower with a gate wherever a street or a side door goes through. Yard walls along the streets are
    // smooth plaster, each run one joined wall with a pale coping.
    const wallAt = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && b.tiles[y * W + x] === Tile.Wall && !fields.has(y * W + x);
    const rim = new Set<number>();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!wallAt(x, y) || !inTown(x, y)) continue;
        let edge = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!inTown(x + dx, y + dy)) edge = true;
        if (edge) rim.add(y * W + x);
      }
    {
      // A yard wall stands wherever an outline has street on one side and a yard's wall on the other: that
      // leaves the bazaars' gateways open, and the town wall and the open desert to their own pieces.
      const yardWall = (x: number, y: number) => wallAt(x, y) && inTown(x, y) && !rim.has(y * W + x);
      const runs: [number, number, number, number][] = [];
      for (const loop of outlines)
        loop.forEach((p, i) => {
          const q = loop[(i + 1) % loop.length]!, len = Math.hypot(q.x - p.x, q.y - p.y);
          if (len < 0.05) return;
          const ux = (q.x - p.x) / len, uy = (q.y - p.y) / len, n = Math.max(1, Math.round(len / 0.25));
          let from = -1;
          for (let k = 0; k <= n; k++) {
            const s = (Math.min(k, n - 0.5) + (k < n ? 0.5 : 0)) / n * len, x = p.x + ux * s, y = p.y + uy * s;
            const ax = Math.round(x - uy * 0.7), ay = Math.round(y + ux * 0.7), bx = Math.round(x + uy * 0.7), by = Math.round(y - ux * 0.7);
            const on = k < n && ((openAt(ax, ay) && yardWall(bx, by)) || (openAt(bx, by) && yardWall(ax, ay)));
            if (on && from < 0) from = k;
            if (!on && from >= 0) {
              const s0 = (from / n) * len, s1 = (k / n) * len;
              runs.push([p.x + ux * (s0 + s1) / 2, p.y + uy * (s0 + s1) / 2, s1 - s0 + 0.3, Math.atan2(uy, ux)]);
              from = -1;
            }
          }
        });
      // Where a yard wall runs into the town wall, its last stretch shades from pale plaster into the
      // town wall's adobe, so the two don't meet at a hard change of colour.
      const toTown = (x: number, y: number) => {
        let best = 99;
        CORNERS.forEach(([ax, ay], k) => {
          const [bx, by] = CORNERS[(k + 1) % CORNERS.length]!, px = x - b.center.x - ax, py = y - b.center.y - ay, ex = bx - ax, ey = by - ay;
          const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey)));
          best = Math.min(best, Math.hypot(px - ex * t, py - ey * t));
        });
        return best;
      };
      const FADE = 3, STEP = 0.3, segs: [number, number, number, number, number][] = [];
      for (const [x0, y0, len0, ang] of runs) {
        const cx = Math.cos(ang), sy = Math.sin(ang);
        const gap = [-1, 1].map((s) => toTown(x0 + (cx * s * len0) / 2, y0 + (sy * s * len0) / 2));
        const near = gap.map((d) => d < 4.2);
        if (!near[0] && !near[1]) { segs.push([x0, y0, len0, ang, 0]); continue; }
        // A wall that stops just short of the town wall runs on to meet it, so no gap is left between them.
        // (Only a wall that is heading for the town wall: one that merely passes near it is left alone.)
        const more = gap.map((d, k) => {
          const s = k ? 1 : -1, reach = Math.max(0, Math.min(3.2, d - 0.25));
          const ex = x0 + cx * s * (len0 / 2 + reach), ey = y0 + sy * s * (len0 / 2 + reach);
          const tile = b.tiles[Math.round(ey) * W + Math.round(ex)];
          return near[k] && toTown(ex, ey) < 0.7 && !lane(tile) && tile !== Tile.Gate ? reach : 0;
        });
        const len = len0 + more[0]! + more[1]!, x = x0 + (cx * (more[1]! - more[0]!)) / 2, y = y0 + (sy * (more[1]! - more[0]!)) / 2;
        // Cut the run into short lengths; each takes the shade its distance from the joined end calls for.
        const n = Math.max(1, Math.round(len / STEP)), each = len / n;
        let from = 0, last = -1;
        const flush = (to: number) => { if (to > from) segs.push([x + cx * ((from + to) / 2 - len / 2), y + sy * ((from + to) / 2 - len / 2), to - from + 0.01, ang, Math.max(0, last)]); from = to; };
        for (let k = 0; k < n; k++) {
          const mid = (k + 0.5) * each, d = Math.min(near[0] ? mid : 99, near[1] ? len - mid : 99);
          const mix = Math.round(Math.max(0, 1 - d / FADE) * 12) / 12;
          if (mix !== last) { flush(k * each); last = mix; }
        }
        flush(len);
      }
      const plaster = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 }), coping = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 });
      const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), plaster, segs.length), cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), coping, segs.length);
      const m = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), h = 1.5;
      const pale = new THREE.Color("#e3c79c"), adobe = new THREE.Color("#a9703f"), paleCap = new THREE.Color("#f4e4c4"), adobeCap = new THREE.Color("#c08c58"), tint = new THREE.Color();
      segs.forEach(([x, y, len, ang, mix], k) => {
        turn.setFromAxisAngle(up, -ang);
        m.compose(new THREE.Vector3(this.worldX(b, x), h / 2, this.worldZ(b, y)), turn, new THREE.Vector3(len, h, 0.42));
        body.setMatrixAt(k, m);
        body.setColorAt(k, tint.copy(pale).lerp(adobe, mix));
        m.compose(new THREE.Vector3(this.worldX(b, x), h + 0.08, this.worldZ(b, y)), turn, new THREE.Vector3(len + (mix ? 0 : 0.06), 0.16, 0.56));
        cap.setMatrixAt(k, m);
        cap.setColorAt(k, tint.copy(paleCap).lerp(adobeCap, mix));
      });
      body.castShadow = body.receiveShadow = cap.castShadow = cap.receiveShadow = true;
      g.add(body, cap);
    }
    {
      const CX = this.worldX(b, b.center.x), CZ = this.worldZ(b, b.center.y);
      const way = (x: number, y: number) => { const t = b.tiles[Math.round(y) * W + Math.round(x)]; return lane(t) || t === Tile.Gate; };
      // The tower model is a paler clay than the wall it joins: warm it to the wall's adobe.
      const sameAdobe = (o: THREE.Object3D) =>
        o.traverse((q) => {
          const mt = (q as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (mt?.color) mt.color.set("#d2a070");
        });
      const pieces: [number, number, number, number][] = [];
      CORNERS.forEach(([x0, y0], i) => {
        const [x1, y1] = CORNERS[(i + 1) % CORNERS.length]!;
        const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0), n = Math.max(1, Math.round((len - 2.2) / 4)), each = (len - 2.2) / n;
        withModel(`${id}/yards/wall-tower`, (o) => {
          o.position.set(CX + x0, 0, CZ + y0);
          sameAdobe(o);
          g.add(o);
        });
        let gap: { at: number[]; door: boolean } | null = null;
        const close = () => {
          if (!gap) return;
          // The square town's main gates shut too, so they are gate tiles as well: a side door is the gap one wall piece wide.
          const u = (gap.at[0]! + gap.at[gap.at.length - 1]!) / 2, door = gap.door && (!square || gap.at.length === 1), size = door ? 0.82 : (gap.at.length * each) / 5;
          if (door)
            withModel(`${id}/yards/wall-gate`, (o) => {
              o.position.set(CX + x0 + Math.cos(ang) * u, 0, CZ + y0 + Math.sin(ang) * u);
              o.rotation.y = -ang;
              o.scale.setScalar(size);
              g.add(o);
            });
          else {
            // A main gate: a tall tower either side of the street and a beam across, so it reads as a gate
            // from any side (the kit's gatehouse is a plain slab seen end-on).
            const half = (gap.at.length * each) / 2 + 0.4, gx = CX + x0 + Math.cos(ang) * u, gz = CZ + y0 + Math.sin(ang) * u;
            for (const s of [-1, 1])
              withModel(`${id}/yards/wall-tower`, (o) => {
                o.position.set(gx + Math.cos(ang) * half * s, 0, gz + Math.sin(ang) * half * s);
                o.scale.set(1.15, 1.45, 1.15);
                sameAdobe(o);
                g.add(o);
              });
            // The gate's head is a wall walk between the towers: it butts into their sides below the rim,
            // so the open tower tops stand clear above it, and a coping and merlons run along its top.
            const span = half * 2 - 3.0, adobe = new THREE.MeshStandardMaterial({ color: "#a9703f", roughness: 1 }), pale = new THREE.MeshStandardMaterial({ color: "#c08c58", roughness: 1 });
            const head = new THREE.Group();
            const walk = new THREE.Mesh(new THREE.BoxGeometry(span, 1.1, 1), adobe);
            walk.position.y = 2.75;
            const cope = new THREE.Mesh(new THREE.BoxGeometry(span, 0.14, 1.16), pale);
            cope.position.y = 3.37;
            head.add(walk, cope);
            for (const side of [-0.48, 0.48])
              for (let q = 0; q < Math.floor(span / 0.9); q++) {
                const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.2), adobe);
                tooth.position.set(-span / 2 + 0.45 + q * 0.9, 3.64, side);
                head.add(tooth);
              }
            head.traverse((q) => { q.castShadow = q.receiveShadow = true; });
            head.position.set(gx, 0, gz);
            head.rotation.y = -ang;
            g.add(head);
            for (const s of [-0.5, 0, 0.5]) {
              const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.1), new THREE.MeshStandardMaterial({ color: s ? "#b5452f" : "#2f6f8f", roughness: 1, side: THREE.DoubleSide }));
              flag.position.set(gx + Math.cos(ang) * span * 0.6 * s, 1.75, gz + Math.sin(ang) * span * 0.6 * s);
              flag.rotation.y = -ang;
              g.add(flag);
            }
          }
          gap = null;
        };
        for (let k = 0; k < n; k++) {
          const u = 1.1 + each * (k + 0.5);
          let open = false, door = false;
          for (let s = -each / 2 + 0.4; s <= each / 2 - 0.4; s += 0.5) {
            const x = b.center.x + x0 + Math.cos(ang) * (u + s), y = b.center.y + y0 + Math.sin(ang) * (u + s);
            if (way(x, y)) open = true;
            if (b.tiles[Math.round(y) * W + Math.round(x)] === Tile.Gate) door = true;
          }
          if (open) {
            gap ??= { at: [], door: false };
            gap.at.push(u);
            gap.door ||= door;
          } else {
            close();
            pieces.push([CX + x0 + Math.cos(ang) * u, CZ + y0 + Math.sin(ang) * u, ang, each / 4]);
          }
        }
        close();
      });
      withModel(`${id}/yards/wall-adobe`, (o) => {
        o.updateMatrixWorld(true);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
        o.traverse((c) => {
          const part = c as THREE.Mesh;
          if (!part.isMesh) return;
          const im = new THREE.InstancedMesh(part.geometry, part.material, pieces.length);
          pieces.forEach(([x, z, ang, sx], k) => {
            m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, -ang), new THREE.Vector3(sx * 1.02, 1.2, 1.3)).multiply(part.matrixWorld);
            im.setMatrixAt(k, m);
          });
          im.castShadow = im.receiveShadow = true;
          g.add(im);
        });
      });
    }

    // The hearth terraces: a sandstone retaining wall along every edge of the high ground, a pier at each
    // outer corner, and a flight of stone steps over each stair. They stand over the plain terrace lip.
    {
      const tl = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? b.tiles[y * W + x] : undefined);
      const up = (x: number, y: number) => tl(x, y) === Tile.High || tl(x, y) === Tile.Brazier && tl(x + 1, y) === Tile.High;
      const raised = (x: number, y: number) => up(x, y) || tl(x, y) === Tile.Stair;
      const piece = (name: string, x: number, z: number, yaw: number, sx = 1, sz = 1) =>
        withModel(`${id}/terrace/${name}`, (o) => {
          o.position.set(x, 0, z);
          o.rotation.y = yaw;
          o.scale.set(sx, HIGH_Y, sz);
          g.add(o);
        });
      // Walls: each straight run of edge is laid in pieces up to four tiles long.
      for (const [dx, dy, yaw] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]] as const) {
        const edge = (x: number, y: number) => up(x, y) && !raised(x + dx, y + dy);
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            if (!edge(x, y) || edge(x - Math.abs(dy), y - Math.abs(dx))) continue;
            let len = 1;
            while (edge(x + Math.abs(dy) * len, y + Math.abs(dx) * len)) len++;
            const n = Math.ceil(len / 4), each = len / n;
            for (let k = 0; k < n; k++) {
              const along = (k + 0.5) * each - 0.5;
              piece("terrace-wall", this.worldX(b, x + Math.abs(dy) * along) + dx * 0.5, this.worldZ(b, y + Math.abs(dx) * along) + dy * 0.5, yaw, each / 4);
            }
          }
      }
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          if (!up(x, y)) continue;
          for (const [sx, sy, yaw] of [[1, 1, 0], [1, -1, Math.PI / 2], [-1, -1, Math.PI], [-1, 1, -Math.PI / 2]] as const)
            if (!raised(x + sx, y) && !raised(x, y + sy)) piece("terrace-corner", this.worldX(b, x) + sx * 0.5, this.worldZ(b, y) + sy * 0.5, yaw);
        }
      // Steps: one flight over each patch of stair tiles, its foot toward the open street.
      const seen = new Set<number>();
      for (let i = 0; i < W * H; i++) {
        if (b.tiles[i] !== Tile.Stair || seen.has(i)) continue;
        let x0 = i % W, y0 = Math.floor(i / W), x1 = x0, y1 = y0;
        while (tl(x1 + 1, y0) === Tile.Stair) x1++;
        while (tl(x0, y1 + 1) === Tile.Stair) y1++;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) seen.add(y * W + x);
        const w = x1 - x0 + 1, d = y1 - y0 + 1, cx = this.worldX(b, (x0 + x1) / 2), cz = this.worldZ(b, (y0 + y1) / 2);
        const low = (x: number, y: number) => lane(tl(x, y)) && !raised(x, y);
        if (low(x0, y1 + 1)) piece("terrace-stair", cx, cz, 0, w / 3, d / 2);
        else if (low(x0, y0 - 1)) piece("terrace-stair", cx, cz, Math.PI, w / 3, d / 2);
        else if (low(x1 + 1, y0)) piece("terrace-stair", cx, cz, Math.PI / 2, d / 3, w / 2);
        else if (low(x0 - 1, y0)) piece("terrace-stair", cx, cz, -Math.PI / 2, d / 3, w / 2);
      }
    }

    // Every set piece in and round the town is in the plan (tools/six-hearths-plan.py), at true size and
    // in its block's own layout: nothing here is placed by chance but the dunes and scrub of the open desert.
    const X0 = this.worldX(b, b.center.x), Z0 = this.worldZ(b, b.center.y);
    const used = new Uint8Array(W * H);
    // These models each stand on their own disc of orange earth, which doesn't match the sand: they are
    // set down into the ground by the disc's height, so the trunk or the jars rise straight from the sand.
    const SUNK: Record<string, number> = { "palm-a": 0.26, "palm-b": 0.3, "thorn-bush": 0.1, "cart-pile": 0.12, "clay-jars": 0.08 };
    // What still shows of the disc is buried under a low heap of the desert's own sand, drifted round the foot.
    const HEAP: Record<string, number> = { "palm-a": 1.2, "palm-b": 2.05, "thorn-bush": 1.1 };
    const sandMat = new THREE.MeshStandardMaterial({ map: tex("textures/six-hearths-sand.webp", Math.max(W, H) / 7), roughness: 1 });
    const heap = (cx: number, cz: number, r: number) => {
      const pos: number[] = [], uv: number[] = [], idx: number[] = [], RINGS = 6, SEG = 18, top = 0.2 + r * 0.14;
      for (let a = 0; a <= RINGS; a++)
        for (let c = 0; c < SEG; c++) {
          const q = a / RINGS, t = (c / SEG) * Math.PI * 2, wob = 1 + 0.12 * Math.sin(t * 3 + cx) + 0.08 * Math.sin(t * 5 + cz);
          const X = cx + Math.cos(t) * r * q * wob, Z = cz + Math.sin(t) * r * q * wob;
          pos.push(X, 0.022 + top * (0.5 + 0.5 * Math.cos(Math.PI * q)), Z);
          uv.push((X + W / 2) / W, 0.5 - Z / H);
          if (a < RINGS) {
            const k = a * SEG + c, k2 = a * SEG + ((c + 1) % SEG);
            idx.push(k, k2, k + SEG, k2, k2 + SEG, k + SEG);
          }
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, sandMat);
      m.receiveShadow = true;
      g.add(m);
    };
    // The models were made standing on a patch of their own orange earth. Near the ground every one of them is
    // drawn in the desert's own sand instead (the same texture, by the same map coordinates), fading out by
    // `FOOT` tiles up, so each rises out of the sand with no patch to see. Low, flat pieces are left alone.
    const FOOT: Record<string, number> = {
      "palm-a": 0.22, "palm-b": 0.24, "thorn-bush": 0.16, "clay-jars": 0.2, "cart-pile": 0.2, well: 0.14, "rock-a": 0.3,
      "house-b": 0.34, "house-c": 0.34, "caravan-tent": 0.22, "yards/house-stair-large": 0.62, "yards/house-stair-small": 0.5,
      "yards/kiln": 0.2, "yards/clay-oven": 0.16, "yards/cloth-line": 0.22, "yards/washing-line": 0.22, "yards/tent-striped": 0.2,
      "yards/mesa-small": 0.4, "yards/mesa-medium": 0.45, "yards/mesa-large": 0.5, "yards/rock-arch": 0.45, "yards/watchtower": 0.3,
      "yards/column": 0.14, "yards/column-drum": 0.1, "yards/broken-gateway": 0.2, "yards/statue-toppled": 0.12, "yards/cart": 0.1, "yards/bales-crates": 0.1,
      "yards/stall-red": 0.2, "yards/stall-blue": 0.2, "yards/jar-shelf": 0.12, "yards/lantern-line": 0.12,
    };
    const sandTex = sandMat.map!;
    const footMats = new Map<string, THREE.Material>();
    // The buildings and rocks stand on a plinth of that earth that is neither level nor the same height from one
    // model to the next, so its top is measured: the highest ground that faces up, low down, in the outer part of the model's footprint.
    const PLINTH = new Set(["house-b", "house-c", "yards/house-stair-large", "yards/house-stair-small", "yards/kiln", "yards/clay-oven", "caravan-tent", "yards/tent-striped", "yards/watchtower", "yards/broken-gateway", "yards/mesa-small", "yards/mesa-medium", "yards/mesa-large", "yards/rock-arch", "rock-a", "well", "yards/cloth-line", "yards/washing-line", "yards/stall-red", "yards/stall-blue"]);
    const plinthTop = new Map<string, number>();
    // Where the measure is wrong (a dome reads as ground), the height is given.
    const TOP: Record<string, number> = { "yards/kiln": 0.15, "yards/clay-oven": 0.06, "yards/cloth-line": 0.14, "yards/washing-line": 0.14, "yards/stall-red": 0.22, "yards/stall-blue": 0.22 };
    /** How much of a plinth is left showing, as a drift of sand against the walls; the rest goes underground. */
    const SHOW = 0.28;
    const measure = (o: THREE.Object3D, kit: string) => {
      const have = TOP[kit] ?? plinthTop.get(kit);
      if (have !== undefined) return have;
      o.updateMatrixWorld(true);
      const inv = o.matrixWorld.clone().invert(), box = new THREE.Box3(), pts: THREE.Vector3[] = [], p = new THREE.Vector3();
      o.traverse((n) => {
        const m = n as THREE.Mesh;
        if (!m.isMesh) return;
        const at = m.geometry.getAttribute("position"), nr = m.geometry.getAttribute("normal"), mx = inv.clone().multiply(m.matrixWorld);
        const nm = new THREE.Matrix3().getNormalMatrix(mx), nv = new THREE.Vector3();
        for (let k = 0; k < at.count; k++) {
          p.fromBufferAttribute(at, k).applyMatrix4(mx);
          box.expandByPoint(p);
          // Only ground that faces up: a wall or a rock face that reaches the rim is not the plinth.
          if (nr && nv.fromBufferAttribute(nr, k).applyMatrix3(nm).normalize().y > 0.75) pts.push(p.clone());
        }
      });
      const c = box.getCenter(new THREE.Vector3()), hx = (box.max.x - box.min.x) / 2 || 1, hz = (box.max.z - box.min.z) / 2 || 1;
      // And only what is low and toward the rim: not a roof, and not a floor inside. A few steps or sills sit
      // higher than the plinth, so its top is taken as the height nine tenths of that ground lies under.
      const cut = Math.min(1.7, box.max.y * 0.42);
      const ys = pts.filter((q) => q.y < cut && (Math.abs(q.x - c.x) / hx > 0.6 || Math.abs(q.z - c.z) / hz > 0.6)).map((q) => q.y).sort((a, b) => a - b);
      const top = ys.length ? Math.max(0, ys[Math.floor(ys.length * 0.9)]!) : 0;
      plinthTop.set(kit, top);
      return top;
    };
    /** How far a model is set down into the ground: by hand for the trees and jars, by measure for a plinth. */
    const sinkOf = (o: THREE.Object3D, kit: string) => SUNK[kit] ?? (PLINTH.has(kit) ? Math.max(0, measure(o, kit) * o.scale.y - SHOW) : 0);
    const sandFoot = (o: THREE.Object3D, kit: string, ground: number) => {
      const h = FOOT[kit];
      if (!h) return;
      // Below `lo` it is all sand; by `hi` it is the model's own colour.
      const top = PLINTH.has(kit) ? Math.max(0, measure(o, kit) * o.scale.y - sinkOf(o, kit)) : -1;
      const lo = Math.round((ground + (top >= 0 ? top + 0.04 : h * 0.45)) * 100) / 100, hi = Math.round((top >= 0 ? lo + 0.28 : ground + h) * 100) / 100;
      o.traverse((n) => {
        const m = n as THREE.Mesh;
        if (!m.isMesh) return;
        const one = (src: THREE.Material) => {
          const key = `${src.uuid}:${lo}:${hi}`;
          let mat = footMats.get(key);
          if (!mat) {
            mat = src.clone();
            mat.onBeforeCompile = (sh) => {
              sh.uniforms.uSandMap = { value: sandTex };
              sh.uniforms.uSand = { value: new THREE.Vector4(lo, hi, W, H) };
              sh.uniforms.uSandRep = { value: sandTex.repeat };
              sh.vertexShader = sh.vertexShader
                .replace("#include <common>", "#include <common>\nvarying vec3 vSandW;")
                .replace("#include <project_vertex>", "#include <project_vertex>\nvSandW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
              sh.fragmentShader = sh.fragmentShader
                .replace("#include <common>", "#include <common>\nvarying vec3 vSandW;\nuniform sampler2D uSandMap;\nuniform vec4 uSand;\nuniform vec2 uSandRep;\nfloat sandK = 0.0;")
                .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, sandK);")
                .replace(
                  "#include <color_fragment>",
                  "#include <color_fragment>\n{ float sk = 1.0 - smoothstep(uSand.x, uSand.y, vSandW.y);\n vec3 sc = texture2D(uSandMap, vec2((vSandW.x + uSand.z * 0.5) / uSand.z, 0.5 - vSandW.z / uSand.w) * uSandRep).rgb;\n diffuseColor.rgb = mix(diffuseColor.rgb, sc, sk); sandK = sk; }",
                );
            };
            mat.customProgramCacheKey = () => "sand-foot";
            footMats.set(key, mat);
          }
          return mat;
        };
        m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
      });
    };
    for (const d of shrine.dress) {
      withModel(`${id}/${d.kit}`, (o) => {
        // The watchtower is a landmark for the lamp post beside it: drawn taller so it shows from afar.
        if (d.kit.endsWith("watchtower")) o.scale.set(1.15, 1.6, 1.15);
        o.position.set(X0 + d.x, (d.lift ?? 0) - sinkOf(o, d.kit), Z0 + d.y);
        o.rotation.y = d.yaw ?? 0;
        sandFoot(o, d.kit, d.lift ?? 0);
        g.add(o);
      });
      if (HEAP[d.kit]) heap(X0 + d.x, Z0 + d.y, HEAP[d.kit]!);
      // Keep the scatter clear of it, by a margin that suits its size.
      const r = d.kit.includes("mesa-large") ? 8 : d.kit.includes("mesa") || d.kit.includes("arch") ? 5 : 3;
      const cx = Math.round(b.center.x + d.x), cy = Math.round(b.center.y + d.y);
      for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) used[y * W + x] = 1;
    }
    // The stones of its angle spots are goods left about the lanes, one sort to each kind of spot.
    const goods = [["clay-jars", 0.72], ["yards/bales-crates", 0.52], ["yards/column-drum", 0.68]] as const;
    const sorts = [...new Set((shrine.angles ?? []).map((a) => a.kind))];
    for (const a of shrine.angles ?? [])
      for (const p of a.blocks) {
        const [kit, size] = goods[sorts.indexOf(a.kind) % goods.length]!;
        withModel(`${id}/${kit}`, (o) => {
          o.scale.setScalar(size);
          o.position.set(this.worldX(b, p.x), 0, this.worldZ(b, p.y));
          o.rotation.y = hash(p.y * W + p.x, 61) * 6.28;
          sandFoot(o, kit, 0);
          g.add(o);
        });
      }
    const open = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && fields.has(y * W + x) && !used[y * W + x] && !inTown(x, y);
    const order = [...fields].sort((p, q) => hash(p, 23) - hash(q, 23));
    const duneMat = sandMat;
    const set = (name: string, w: number, d: number, most: number, salt: number) => {
      let n = 0;
      for (const i of order) {
        if (n >= most) break;
        const x0 = i % W, y0 = Math.floor(i / W);
        let fits = true;
        for (let y = y0 - 1; y <= y0 + d && fits; y++) for (let x = x0 - 1; x <= x0 + w && fits; x++) if (!open(x, y)) fits = false;
        if (!fits) continue;
        for (let y = y0; y < y0 + d; y++) for (let x = x0; x < x0 + w; x++) used[y * W + x] = 1;
        const px = this.worldX(b, x0 + (w - 1) / 2), pz = this.worldZ(b, y0 + (d - 1) / 2), turn = Math.floor(hash(i, salt) * 4), size = 0.9 + hash(i, salt + 1) * 0.25;
        if (name === "dune") {
          // A dune is the ground itself heaped up: a crescent with a long windward slope and a short steep
          // lee, wearing the same sand as the desert floor so it has no edge to see.
          const hw = w / 2 + 0.9, hd = d / 2 + 0.9, peak = Math.min(w, d) * (0.26 + hash(i, salt + 2) * 0.08), lean = (hash(i, salt + 3) - 0.5) * 0.5;
          const NX = Math.round(hw * 5), NZ = Math.round(hd * 5), pos: number[] = [], uv: number[] = [], idx: number[] = [];
          for (let a = 0; a <= NZ; a++)
            for (let c = 0; c <= NX; c++) {
              const u = (c / NX) * 2 - 1, t = (a / NZ) * 2 - 1;
              // The crest bows downwind at the middle; the horns trail off to nothing.
              const s = u - (0.3 - 0.55 * t * t);
              const slope = s < 0 ? Math.max(0, 1 + s / 1.15) : Math.max(0, 1 - s / 0.38);
              const ease = slope * slope * (3 - 2 * slope), side = Math.max(0, 1 - t * t), rim = Math.max(0, 1 - u * u);
              const h = peak * ease * side * side * Math.min(1, rim * 4);
              const lx = u * hw, lz = t * hd, X = px + lx * Math.cos(lean) - lz * Math.sin(lean), Z = pz + lx * Math.sin(lean) + lz * Math.cos(lean);
              pos.push(X, 0.016 + h, Z);
              uv.push((X + W / 2) / W, 0.5 - Z / H);
              if (a < NZ && c < NX) {
                const k = a * (NX + 1) + c;
                idx.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2);
              }
            }
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
          geo.setIndex(idx);
          geo.computeVertexNormals();
          const m = new THREE.Mesh(geo, duneMat);
          m.castShadow = m.receiveShadow = true;
          g.add(m);
          n++;
          continue;
        }
        if (HEAP[name]) heap(px, pz, HEAP[name]! * size);
        withModel(`${id}/${name}`, (o) => {
          o.position.set(px, -(SUNK[name] ?? 0) * size, pz);
          o.rotation.y = (turn * Math.PI) / 2;
          o.scale.setScalar(size);
          sandFoot(o, name, 0);
          g.add(o);
        });
        n++;
      }
    };
    const some = (n: number) => Math.max(1, Math.round((n * fields.size) / 3200));
    set("dune", 9, 6, some(4), 111);
    set("dune", 6, 4, some(8), 115);
    set("dune", 4, 3, some(10), 121);
    set("thorn-bush", 2, 2, some(12), 123);
    void th;

    // Pools of light, shown at night: every hearth for everyone, a lamp post for the guild that holds it.
    const disc = (x: number, z: number, r: number, colour: string) => {
      const mesh = new THREE.Mesh(
        new THREE.CircleGeometry(r, 40),
        new THREE.MeshBasicMaterial({ map: GLOW, color: colour, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.05, z);
      mesh.visible = false;
      g.add(mesh);
      return mesh;
    };
    const pools: { mesh: THREE.Mesh; post: number }[] = [];
    for (const h of shrine.hearths) pools.push({ mesh: disc(this.worldX(b, h.x), this.worldZ(b, h.y), NIGHT.hearth * 1.5, "#ffb060"), post: -1 });
    const r = shrine.gimmicks.lampPosts?.r ?? 0;
    lanternLayout(b).forEach((l, k) => pools.push({ mesh: disc(this.worldX(b, l.lamp % W), this.worldZ(b, Math.floor(l.lamp / W)), r * 1.5, "#ffe9a0"), post: k }));

    // The ember lanes: a strip of glow over each, dark until its hearth is about to blow.
    const gusts = shrine.gimmicks.gusts && shrine.hearths.length
      ? gustLanes(b, shrine.hearths, shrine.gimmicks.gusts).map((lane) => {
          const pos: number[] = [];
          for (const i of lane.at.keys()) {
            const x = this.worldX(b, i % W), z = this.worldZ(b, Math.floor(i / W));
            pos.push(x - 0.5, 0.06, z - 0.5, x - 0.5, 0.06, z + 0.5, x + 0.5, 0.06, z + 0.5, x - 0.5, 0.06, z - 0.5, x + 0.5, 0.06, z + 0.5, x + 0.5, 0.06, z - 0.5);
          }
          const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
          mesh.visible = false;
          g.add(mesh);
          return { mesh, flash: 0 };
        })
      : [];
    this.village = { pools, gusts, standers: new Map(), shades: new Map(), caravans: shrine.gimmicks.caravan ? [0, 1].map(() => this.makeCaravan(shrine.gimmicks.caravan!.light)) : [], day: { hemi: th.hemi[2], sun: th.sun[1], exposure: th.exposure } };
  }

  /** The caravan, built from plain shapes: a covered wagon behind two pack animals, with a lantern on a pole. */
  private makeCaravan(light: number) {
    const root = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: "#7a5230", roughness: 0.9 });
    const cloth = new THREE.MeshStandardMaterial({ color: "#e8d9b0", roughness: 1, side: THREE.DoubleSide });
    const hide = new THREE.MeshStandardMaterial({ color: "#b98d56", roughness: 1 });
    const lamp = new THREE.MeshStandardMaterial({ color: "#fff0c0", emissive: "#ffb040", emissiveIntensity: 0.6 });
    // Plain shapes stand in until the model loads (and if it never does).
    const stand = new THREE.Group();
    root.add(stand);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      stand.add(mesh);
      return mesh;
    };
    // It faces +x. The wagon: bed, hooped cover open at both ends, four wheels.
    add(new THREE.BoxGeometry(2.4, 0.25, 1.3), wood, -0.9, 0.55, 0);
    add(new THREE.CylinderGeometry(0.72, 0.72, 2.2, 14, 1, true, 0, Math.PI), cloth, -0.9, 0.68, 0).rotation.set(0, 0, Math.PI / 2);
    for (const x of [-1.7, -0.1]) for (const z of [-0.72, 0.72]) add(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 14), wood, x, 0.38, z).rotation.x = Math.PI / 2;
    // Two pack animals in line: body, neck, head, legs.
    for (const x of [1.15, 2.35]) {
      add(new THREE.BoxGeometry(0.9, 0.5, 0.42), hide, x, 0.95, 0);
      add(new THREE.ConeGeometry(0.2, 0.36, 8), hide, x - 0.05, 1.34, 0);
      add(new THREE.BoxGeometry(0.16, 0.6, 0.18), hide, x + 0.46, 1.3, 0).rotation.z = -0.35;
      add(new THREE.BoxGeometry(0.34, 0.18, 0.2), hide, x + 0.66, 1.58, 0);
      for (const lx of [-0.32, 0.32]) for (const lz of [-0.13, 0.13]) add(new THREE.BoxGeometry(0.1, 0.72, 0.1), hide, x + lx, 0.36, lz);
    }
    add(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), wood, 0.2, 1.25, 0.55);
    add(new THREE.SphereGeometry(0.17, 12, 8), lamp, 0.2, 1.95, 0.55).castShadow = false;
    // Its lantern's light on the ground, shown at night.
    const pool = new THREE.Mesh(new THREE.CircleGeometry(light, 36), new THREE.MeshBasicMaterial({ color: "#ffc060", transparent: true, opacity: 0, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.05;
    pool.visible = false;
    root.add(pool);
    this.scene.add(root);
    const car: CaravanView = { root, lamp, canopy: null, glow: null, pool, yaw: 0, mixer: null, move: null, idle: null, moving: false, last: 0, wheels: [], at: null };
    withRig("six-hearths/caravan/caravan", (o, clips) => {
      root.remove(stand);
      root.add(o);
      o.traverse((n) => {
        const m = n as THREE.Mesh;
        const mat = m.material as THREE.MeshStandardMaterial | undefined;
        // The lantern's glass is its own material, so each caravan can light its own.
        if (m.isMesh && mat && !Array.isArray(mat) && mat.name === "caravan_lantern") car.lamp = m.material = mat.clone();
        // The canopy is its own material too: it thins when someone is aboard, so riders show from above.
        if (m.isMesh && mat && !Array.isArray(mat) && mat.name === "caravan_canopy") {
          car.canopy = m.material = mat.clone();
          car.canopy.transparent = true;
        }
        // The wheels are their own nodes, rear pair bigger than the front, and roll about their axles.
        const wheel = /^wheel_(\d)/.exec(n.name);
        if (wheel) car.wheels.push({ node: n, r: +wheel[1]! < 2 ? 0.5 : 0.35 });
        if (n.name === "lantern_light") {
          car.glow = new THREE.PointLight(0xffb060, 0, 7);
          n.add(car.glow);
        }
      });
      // It drives at ten tiles a second, so the camels gallop (a clip timed for five) where the model has one.
      const run = clips.find((a) => a.name === "run");
      const move = run ?? clips.find((a) => a.name === "move"), idle = clips.find((a) => a.name === "idle");
      if (move && idle) {
        car.mixer = new THREE.AnimationMixer(o);
        car.move = car.mixer.clipAction(move);
        car.move.timeScale = run ? 2 : 2.5;
        car.idle = car.mixer.clipAction(idle);
        car.idle.play();
      }
    });
    return car;
  }

  /** The village each frame: dusk and night, the lamp posts and their light, the standers, the ember lanes. */
  private drawVillage(st: DrawState, time: number) {
    const vil = this.village!;
    const b = st.shrine.board;
    const snap = st.snap;
    const mine = snap.players.find((p) => p.id === st.me)?.guild ?? -1;
    const nt = snap.night;
    const goal = !nt ? 0 : nt.night ? (nt.left <= 3 ? nt.left / 3 : 1) : nt.left <= NIGHT.dusk ? 0.45 * (1 - nt.left / NIGHT.dusk) : 0;
    this.nightK += (goal - this.nightK) * 0.04;
    const k = this.nightK;
    this.hemi.intensity = vil.day.hemi * (1 - 0.7 * k);
    this.sun.intensity = vil.day.sun * (1 - 0.88 * k);
    this.renderer.toneMappingExposure = vil.day.exposure * (1 - 0.25 * k);
    const posts = snap.posts ?? [];
    this.lamps.forEach((lamp, i) => {
      const [owner, taking, held] = posts[i] ?? [-1, -1, 0];
      const shown = taking >= 0 && Math.sin(time * 10) > 0 ? taking : owner;
      lamp.glass.emissive.set(shown >= 0 ? GUILD_COLORS[shown]! : "#ffb040");
      const glow = shown >= 0 ? 1.6 + (taking >= 0 ? held * 0.3 : 0) : 0;
      lamp.glass.emissiveIntensity += (glow - lamp.glass.emissiveIntensity) * 0.25;
      // The halo is the lamp's light, and only its own guild sees that (a watcher sees them all).
      lamp.halo.material.color.set(owner >= 0 ? GUILD_COLORS[owner]! : "#ffc060");
      lamp.halo.material.opacity = owner >= 0 ? (mine < 0 || owner === mine ? 0.35 + 0.55 * k : 0.2 * (1 - k)) : 0;
    });
    for (const p of vil.pools) {
      const lit = p.post < 0 || ((posts[p.post]?.[0] ?? -1) >= 0 && (mine < 0 || posts[p.post]![0] === mine));
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = lit ? 0.34 * k : 0;
      p.mesh.visible = mat.opacity > 0.01;
    }
    const gu = snap.gust;
    vil.gusts.forEach((ln, i) => {
      if (gu && gu.fired === i && st.t < 0.2) ln.flash = 1;
      ln.flash = Math.max(0, ln.flash - 0.03);
      const warn = gu && gu.i === i && gu.in > 0 && gu.in <= 4 ? 0.1 + 0.08 * (4 - gu.in) + 0.06 * Math.sin(time * 16) : 0;
      const mat = ln.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(warn, ln.flash * 0.85);
      ln.mesh.visible = mat.opacity > 0.01;
    });
    // A caravan rolls from where it was to where it is over the tick, nose along the road.
    vil.caravans.forEach((car, ci) => {
      const cv = snap.caravans?.[ci];
      car.root.visible = !!cv;
      if (!cv) return;
      const t = Math.min(1, Math.max(0, st.t));
      const x = cv.px + (cv.x - cv.px) * t, y = cv.py + (cv.y - cv.py) * t;
      car.root.position.set(this.worldX(b, x), this.groundY(b, cv.x, cv.y), this.worldZ(b, y));
      if (cv.x !== cv.px || cv.y !== cv.py) {
        const want = Math.atan2(-(cv.y - cv.py), cv.x - cv.px);
        let d = want - car.yaw;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        car.yaw += d * 0.2;
      }
      car.root.rotation.y = car.yaw;
      // The wheels roll by the ground it has covered since the last frame.
      const rolled = car.at ? Math.min(2, car.at.distanceTo(car.root.position)) : 0;
      (car.at ??= new THREE.Vector3()).copy(car.root.position);
      for (const w of car.wheels) w.node.rotation.z += rolled / w.r;
      car.lamp.emissiveIntensity = 0.6 + 2.2 * k;
      if (car.canopy) {
        // Someone aboard: the canopy thins so they show.
        const to = cv.riders.length ? 0.25 : 1;
        car.canopy.opacity += (to - car.canopy.opacity) * 0.15;
        car.canopy.depthWrite = car.canopy.opacity > 0.95;
      }
      if (car.glow) car.glow.intensity = 6 * k;
      if (car.mixer && car.move && car.idle) {
        const moving = !cv.standing;
        if (moving !== car.moving) {
          car.moving = moving;
          const [to, from] = moving ? [car.move, car.idle] : [car.idle, car.move];
          to.reset().play();
          from.crossFadeTo(to, 0.3, false);
        }
        car.mixer.update(Math.min(0.1, Math.max(0, time - car.last)));
        car.last = time;
      }
      const mat = car.pool.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.3 * k;
      car.pool.visible = mat.opacity > 0.01;
    });
    // Standers: where they are, then where they are next, with nothing in between.
    const seen = new Set<number>();
    for (const s of snap.standers ?? []) {
      seen.add(s.id);
      let sp = vil.standers.get(s.id);
      if (!sp) {
        // Drawn over the night's dark sheet: a nightshade shows from 10 tiles off, past the ground you can see.
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: standerTexture(), transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
        sp.renderOrder = 61;
        sp.scale.set(1.5, 2.6, 1);
        this.scene.add(sp);
        vil.standers.set(s.id, sp);
      }
      sp.position.set(this.worldX(b, s.x), 1.3 + this.groundY(b, s.x, s.y), this.worldZ(b, s.y));
      sp.material.opacity = Math.min(0.92, sp.material.opacity + 0.05);
      // A blur that never quite holds still.
      sp.scale.x = 1.5 + 0.12 * Math.sin(time * 7 + s.id);
    }
    for (const [id, sp] of vil.standers)
      if (!seen.has(id)) {
        this.scene.remove(sp);
        vil.standers.delete(id);
      }
    // A lamp lights only its own guild. A rival standing in the viewer's lamplight is still in the dark,
    // so they are drawn in shadow: the pool is bright, they are not. No rule hangs on it.
    const r = st.shrine.gimmicks.lampPosts?.r ?? 0;
    for (const p of snap.players) {
      const x = this.worldX(b, p.px + (p.x - p.px) * st.t), z = this.worldZ(b, p.py + (p.y - p.py) * st.t);
      const inPool = (hearth: boolean) =>
        vil.pools.some((q) => (q.post < 0) === hearth && (hearth || posts[q.post]?.[0] === mine) && Math.hypot(q.mesh.position.x - x, q.mesh.position.z - z) <= (hearth ? NIGHT.hearth : r));
      const dark = mine >= 0 && p.guild !== mine && k > 0.3 && inPool(false) && !inPool(true);
      let sp = vil.shades.get(p.id);
      if (!sp) {
        if (!dark) continue;
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: shadeTexture(), transparent: true, opacity: 0, depthWrite: false }));
        sp.scale.set(2.6, 3.4, 1);
        this.scene.add(sp);
        vil.shades.set(p.id, sp);
      }
      sp.position.set(x, 1.25 + this.groundY(b, p.x, p.y), z);
      sp.material.opacity += ((dark ? 0.62 * k : 0) - sp.material.opacity) * 0.12;
      sp.visible = sp.material.opacity > 0.01;
    }
    for (const [id, sp] of vil.shades)
      if (!snap.players.some((p) => p.id === id)) {
        this.scene.remove(sp);
        vil.shades.delete(id);
      }
  }

  /**
   * Wildlife: made once per map when the Performance step allows it, moved every frame, and thinned
   * by blasts. A roamer's or offspring's gaze lands when its warning runs out; a fist's on the tick it fires.
   */
  private drawWildlife(st: DrawState, time: number) {
    const b = st.shrine.board, key = this.shrineId;
    const want = this.wildOn && !this.low && !!WILDLIFE[st.shrine.id];
    if (this.wild && (!want || this.wild.key !== key)) {
      this.wild.life.dispose();
      this.wild = null;
      this.wildSeen.clear();
    }
    if (!want) return;
    if (!this.wild) this.wild = { life: new Wildlife(this.scene, b, st.shrine.id, (x, y) => new THREE.Vector3(this.worldX(b, x), this.groundY(b, x, y), this.worldZ(b, y)), (n, use) => withRig(`wildlife/${n}`, use)), key };
    const life = this.wild.life, now = new Map<string, number>();
    for (const e of st.snap.power?.eyes ?? []) {
      const k = "e" + e.id;
      now.set(k, e.warn === null ? -1 : e.warnLeft);
      const was = this.wildSeen.get(k);
      if (e.warn === null && was !== undefined && was >= 0 && was <= 1) {
        const at = pt(e.x, e.y);
        life.blast((x, y) => {
          const dx = x - e.x, dy = y - e.y;
          if (Math.hypot(dx, dy) > POWER.eyeSight + 0.5) return false;
          let d = Math.atan2(dy, dx) - e.face;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          return (!dx && !dy) || (Math.abs(d) <= POWER.eyeCone / 2 && b.canSee(at, pt(x, y)));
        }, time);
      }
    }
    for (const f of st.snap.fists ?? []) {
      const k = "f" + f.id;
      now.set(k, f.fired ? 1 : 0);
      if (f.fired && this.wildSeen.get(k) === 0) life.blast((x, y) => inBlast({ pos: pt(f.x, f.y), face: f.face }, pt(x, y)), time);
    }
    this.wildSeen = now;
    life.update(time);
  }

  private worldX(b: Board, x: number) {
    return x - b.width / 2 + 0.5;
  }
  private worldZ(b: Board, y: number) {
    return y - b.height / 2 + 0.5;
  }

  /**
   * The sundial's two shadows, and for the last few ticks a faint mark of where they fall next.
   * When the dial moves on, the shadows swing round to their new place over a moment, rather than
   * jumping there.
   */
  private drawShade(b: Board, tick: number, dt: number, time: number) {
    const period = this.gimmicks.sundial!;
    const k = sundialStep(tick, period);
    const soon = period - (tick % period) <= SUNDIAL_WARN;
    const c = b.center;
    if (!this.shade) {
      // How far each of the two shadows runs at each of the eight places: to the end of its tiles.
      const lens = Array.from({ length: 8 }, (_, step) => {
        const tiles = sundialTiles(b, step);
        return [0, Math.PI].map((turn) => {
          const a = (step * Math.PI) / 4 + turn;
          const ux = Math.cos(a), uy = Math.sin(a);
          let far = SUNDIAL_FROM;
          for (const p of tiles) {
            const along = (p.x - c.x) * ux + (p.y - c.y) * uy;
            const across = Math.abs(-(p.x - c.x) * uy + (p.y - c.y) * ux);
            if (along > 0 && across < 1) far = Math.max(far, along);
          }
          return far + 0.5 - (SUNDIAL_FROM - 0.5);
        }) as [number, number];
      });
      const pair = (color: string, opacity: number, y: number) => {
        const mat = new THREE.MeshBasicMaterial({ color, map: sundialShadeTex(), transparent: true, opacity, depthWrite: false });
        const pivot = new THREE.Group();
        pivot.position.set(this.worldX(b, c.x), y, this.worldZ(b, c.y));
        const sides = [0, 1].map((s) => {
          const m = new THREE.Mesh(shadeGeo, mat);
          m.rotation.y = s ? Math.PI : 0;
          pivot.add(m);
          return m;
        });
        return { pivot, mat, sides };
      };
      const now = pair("#120c24", 0.9, 0.04);
      const next = pair("#2a2050", 0.3, 0.035);
      const group = new THREE.Group();
      group.add(now.pivot, next.pivot);
      this.shrineGroup.add(group);
      this.shade = { group, now, next, lens, ang: (k * Math.PI) / 4, len: [...lens[k]!] };
    }
    const sh = this.shade;
    const place = (p: typeof sh.now, ang: number, len: readonly number[]) => {
      p.pivot.rotation.y = -ang;
      p.sides.forEach((m, s) => {
        m.scale.set(len[s]!, 1, SHADE_WIDE);
        m.position.x = (s ? -1 : 1) * (SUNDIAL_FROM - 0.5 + len[s]! / 2);
      });
    };
    // Swing the shortest way round to where the dial says, easing in.
    const want = (k * Math.PI) / 4;
    const turn = ((((want - sh.ang) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const ease = Math.min(1, dt * 9);
    sh.ang = Math.abs(turn) < 0.002 ? want : sh.ang + turn * ease;
    sh.len = sh.len.map((l, s) => l + (sh.lens[k]![s]! - l) * ease);
    place(sh.now, sh.ang, sh.len);
    sh.next.pivot.visible = soon;
    if (soon) {
      place(sh.next, ((k + 1) * Math.PI) / 4, sh.lens[(k + 1) % 8]!);
      sh.next.mat.opacity = 0.22 + 0.12 * Math.sin(time * 5);
    }
  }

  // -------------------------------------------------------------- the static shrine

  private buildShrine(shrine: Shrine) {
    this.lightBudget = 0;
    this.shrineId = shrine.id + "~" + shrine.teams + "~" + (shrine.seed ?? 0);
    // Hand the last shrine's meshes back to the GPU: without this every map looked at in the lobby
    // stayed in memory for good. A shape or picture another shrine shares is simply sent again
    // when it's next drawn.
    this.shrineGroup.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      for (const mat of m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []) {
        const maps = mat as unknown as Record<string, THREE.Texture | null | undefined>;
        for (const k of ["map", "alphaMap"]) if (maps[k]?.image instanceof HTMLCanvasElement) maps[k]!.dispose();
      }
    });
    this.shrineGroup.clear();
    this.placeSlots = [];
    this.pathLamps = [];
    this.moored = null;
    this.landingPost = null;
    this.streamers = [];
    this.perch = null;
    if (this.storm) {
      this.scene.remove(...this.storm.all);
      this.storm = null;
    }
    this.statueSlot = this.flowers = null;
    this.isPlace = !!themeFor(shrine.id).place;
    this.lightKey = "";
    this.propSlots = [];
    this.seeThrough.clearPads();
    this.vents = [];
    this.blowholes = null;
    this.plates = [];
    this.bridges = [];
    this.wheel = null;
    this.bridgeLay = null;
    this.lamps = [];
    this.lampLay = [];
    if (this.village) for (const s of this.village.standers.values()) this.scene.remove(s);
    if (this.village) for (const c of this.village.caravans) this.scene.remove(c.root);
    if (this.village) for (const s of this.village.shades.values()) this.scene.remove(s);
    this.village = null;
    if (this.harvest) {
      // Its arches, landing marks, gaze shapes and aim rings stand in the scene itself, not in the shrine's group.
      const hv = this.harvest;
      for (const o of [hv.arches, ...hv.marks, ...hv.leaps, ...[...hv.shapes.values()].flat(), ...hv.rings.values()]) {
        if (!o) continue;
        this.scene.remove(o);
        o.traverse((n) => (n as THREE.Mesh).geometry?.dispose?.());
      }
    }
    this.harvest = null;
    for (const r of this.masks.values()) this.dropMask(r);
    this.masks.clear();
    if (this.maze) for (const f of this.maze.fists.values()) this.scene.remove(f.root);
    this.maze = null;
    for (const pf of this.ports) this.dropPort(pf);
    this.ports = [];
    if (this.shroud) (this.scene.remove(this.shroud.mesh), this.shroud.tex.dispose());
    this.shroud = null;
    if (this.glare) (this.glareScene.remove(this.glare), this.glare.geometry.dispose(), (this.glare.material as THREE.Material).dispose());
    this.glare = null;
    if (this.sweep) {
      this.scene.remove(this.sweep.ground);
      this.glareScene.remove(this.sweep.glare);
      for (const m of [this.sweep.ground, this.sweep.glare, this.sweep.bubbles]) (m.geometry.dispose(), (m.material as THREE.Material).dispose());
      this.scene.remove(this.sweep.roads, this.sweep.bubbles);
      this.sweep.roads.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry.dispose(), (o.material as THREE.Material).dispose()); });
    }
    this.sweep = null;
    if (this.point) {
      this.scene.remove(this.point.all);
      this.point.all.traverse((o) => {
        // (A sprite's geometry is shared by every sprite: only a mesh's is its own.)
        if (o instanceof THREE.Mesh) o.geometry.dispose();
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) (o.material as THREE.Material).dispose();
      });
      for (const l of this.point.labels) l.tex.dispose();
    }
    this.point = null;
    this.slideY.clear();
    this.lagoon = null;
    this.nightK = 0;
    this.glowSpans = [];
    this.poolMats.clear();
    this.cracks.clear();
    this.iceKey = "";
    this.circle = null;
    this.mists = [];
    this.steamAt = [];
    this.shade = null;
    this.observatory = null;
    this.mossRigs.clear();
    this.mossHp.clear();
    this.mossBits = [];
    this.stagWood = null;
    this.fort = null;
    this.fortOpen.clear();
    this.castle = null;
    this.garden = null;
    this.mere = null;
    this.glade = null;
    this.gates = [];
    this.gimmicks = shrine.gimmicks ?? {};
    // The staff beams hang off the scene, not the rig: without this, a beam held at the end of one
    // board stayed lit, frozen, all through the next (run 4's second stop).
    for (const r of this.players.values()) this.scene.remove(r.root, r.beam);
    this.players.clear();
    this.feet.clear();
    this.hang.clear();
    this.cables = [];
    this.parked = null;
    for (const r of this.wisps.values()) (this.scene.remove(r.root), r.stones && this.scene.remove(r.stones), r.earth && this.scene.remove(r.earth));
    this.wisps.clear();
    for (const r of this.bugs.values()) this.scene.remove(r.root);
    this.bugs.clear();
    for (const d of this.dyingBugs) this.scene.remove(d.root);
    this.dyingBugs = [];
    for (const bu of this.bursts) bu.dispose();
    this.bursts = [];
    // Sluice channels are cut into the land and their water is drawn apart, so the island is built without it.
    const sluice = shrine.gimmicks.sluice, rules = shrine.board;
    if (sluice) shrine = { ...shrine, board: sluiceDrawBoard(rules, sluice) };
    const b = shrine.board;
    const W = b.width;
    const H = b.height;
    const g = this.shrineGroup;
    const th = themeFor(shrine.id);
    // Keep the far islands clear of a big island's edge.
    // (The Cove is played right out to its east end, so nothing drifts over that either.)
    // (Story boards: only the big-board push and the Cove's tidal reach; the multiplayer maps add their own.)
    this.cloudPush = Math.max(0, Math.max(W, H) / 2 - 28) + (shrine.tidal ? 14 : 0);
    this.distantPush = Math.max(0, Math.max(W, H) / 2 - 28) + (shrine.tidal ? 14 : 0) + (shrine.gimmicks.maze ? 10 : shrine.gimmicks.sandbars ? (W > 45 ? 42 : 18) : th.valley ? VALLEY_REACH + 12 : 0);
    this.cloudClear = shrine.gimmicks.maze ? Math.max(W, H) / 2 + 26 : shrine.gimmicks.townWall ? Math.max(W, H) / 2 + 52 : shrine.gimmicks.sandbars ? Math.max(W, H) / 2 + 50 : th.valley ? Math.max(W, H) / 2 + VALLEY_REACH + 6 : 0;
    this.applyTheme(th);
    // The haze is set for an island some 60 tiles across. The big town maps are seen whole from much
    // further back, where the same haze would white them out, so it thins as the map grows.
    (this.scene.fog as THREE.FogExp2).density = 0.0028 * Math.min(1, 75 / Math.max(W, H)) * (shrine.gimmicks.frostfire ? 1.9 : 1);

    // The coastline the rules use: tiles past it are open sky. Shrines without one are the
    // old walled rectangle, drawn as a rounded square.
    const hw = W / 2 - 0.5, hh = H / 2 - 0.5;
    // An island whose sandbars flood is all one sculpted ground, dunes to lagoon bed (see lagoon.ts).
    const bars = shrine.gimmicks.sandbars;
    const coast =
      (bars ? tidalCoast(b) : null) ??
      shrine.outline ??
      ((a: number) => {
        const c = Math.cos(a), sn = Math.sin(a);
        const n = 10;
        return 1 / Math.pow(Math.pow(Math.abs(c) / hw, n) + Math.pow(Math.abs(sn) / hh, n), 1 / n);
      });
    const ring = (a: number, out: number) => ({ x: Math.cos(a) * (coast(a) + out), z: Math.sin(a) * (coast(a) + out) });

    // The Sieve is dressed as a worked quarry floor (sieve-dress.ts).
    const dressed = shrine.id === SIEVE.shrine && !!shrine.wells?.length && !!shrine.coast;
    this.sieveDressed = dressed;
    if (dressed) loadTilda();
    // The plaza: flagstones laid right up to the island's edge.
    const floorTex = tex(`textures/floor-${th.floor}.webp`, 1 / (th.floorTiles ?? 6), `textures/floor-${shrine.id}.webp`);
    const floorShape = new THREE.Shape();
    // Tentacle islands: trace the edge from the rules' own coast field instead of a radius.
    // Roads over open sky (Ember Road): the board draws its own sky, so the edge is traced from the tiles.
    const drawnSky = !shrine.outline && !bars && b.tiles.includes(Tile.Edge);
    const forge = drawnSky && !!th.lava;
    const townIsle = drawnSky && !!shrine.gimmicks.townWall;
    const wide = (drawnSky && !!shrine.gimmicks.maze) || townIsle;
    // Harvest Cross's high ground is hills, drawn tall enough to read as land that rises.
    HIGH_Y = forge || shrine.gimmicks.harvest || shrine.gimmicks.floe || shrine.gimmicks.castle ? 1.5 : th.observatory ? TERRACE_Y : th.quarry || shrine.gimmicks.geode ? 1.2 : th.fort ? BASTION_Y : 0.7;
    this.ledged = th.quarry || th.observatory ? ledgeTiles(b) : null;
    this.sluice = sluice ? new SluiceView(rules, sluice, HIGH_Y, withModel) : null;
    if (this.sluice) {
      g.add(this.sluice.group);
      for (const [i, y] of this.sluice.heights) this.slideY.set(i, y);
    }
    const land = (wx: number, wy: number) => {
      const tx = wx + W / 2 - 0.5, ty = wy + H / 2 - 0.5;
      const x0 = Math.floor(tx), y0 = Math.floor(ty), fx = tx - x0, fy = ty - y0;
      // On a drawn-sky shrine a rift is air too: the strip off a road's edge where only wisps go.
      const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H || b.tiles[y * W + x] === Tile.Edge || (drawnSky && b.tiles[y * W + x] === Tile.Rift) ? 0 : 1);
      return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    };
    const coastField = shrine.arms && shrine.coast ? shrine.coast : drawnSky ? (x: number, y: number) => (land(x, y) - 0.4) * 2 + 0.4 : null;
    const traced = (out: number) =>
      contourLoops((x, y) => coastField!(x, y) - out, -W / 2 - 6, -H / 2 - 6, W / 2 + 6, H / 2 + 6, 0.5);
    if (coastField) {
      // The longest loop is the outer edge; the rest are the gaps of sky between routes.
      const [outer, ...holes] = traced(0.35);
      (outer ?? []).forEach((p, i) => (i === 0 ? floorShape.moveTo(p.x, -p.y) : floorShape.lineTo(p.x, -p.y)));
      // On a wide island the other loops are outcrops standing on the shoulder, not gaps of sky in the floor.
      for (const h of wide ? [] : holes) {
        const path = new THREE.Path();
        h.forEach((p, i) => (i === 0 ? path.moveTo(p.x, -p.y) : path.lineTo(p.x, -p.y)));
        floorShape.holes.push(path);
      }
      // The Sieve: its wells are holes through the ground.
      if (dressed) for (const [i, w] of (shrine.wells ?? []).entries()) floorShape.holes.push(new THREE.Path(wellLoop(w, i).map((q) => new THREE.Vector2(q.x, -q.z))));
    } else
      for (let i = 0; i <= 256; i++) {
        const p = ring((i / 256) * Math.PI * 2, 0.35);
        if (i === 0) floorShape.moveTo(p.x, -p.z);
        else floorShape.lineTo(p.x, -p.z);
      }
    let shelf: ((a: number) => number) | null = null;
    if (bars) {
      shelf = tidalShelf(b, coast);
      this.lagoon = makeLagoon(b, bars, tex("textures/six-hearths-sand.webp", 1 / 7), coast);
      this.lagoon.lie.forEach((y, i) => this.slideY.set(i, y));
      g.add(this.lagoon.group);
    }
    const floor = new THREE.Mesh(
      new THREE.ShapeGeometry(floorShape, 1),
      new THREE.MeshStandardMaterial({ map: sluice ? meadow("#5f9a3c", "#86b851", 1 / 6) : floorTex, roughness: 0.9, color: "#ffffff" }),
    );
    floor.rotation.x = -Math.PI / 2;
    // Harvest Cross draws its own rolling ground (addHarvest); the flat floor lies under its deepest hollow.
    floor.position.y = shrine.gimmicks.harvest ? -1.5 : 0.01;
    floor.receiveShadow = true;
    if (th.fort) {
      // The fort lays its own ground, ditch and all, and the rock under it.
      this.fort = new BastionView(shrine, this.low, (x) => this.worldX(b, x), (y) => this.worldZ(b, y), withModel, (path) => tex(path, 1));
      this.fort.heights.forEach((y, i) => this.slideY.set(i, y));
      g.add(this.fort.root);
    }
    // The ice cutters' floe is one sculpted piece of its own: ground, cliffs and all it carries (floeView.ts).
    const floe = shrine.gimmicks.floe ? new FloeView(shrine, this.low, HIGH_Y, (x) => this.worldX(b, x), (y) => this.worldZ(b, y), withModel, tex) : null;
    if (floe) {
      g.add(floe.root);
      for (const [i, y] of floe.ground.stand) this.slideY.set(i, y);
    }
    if (!bars && !floe && !th.observatory && !th.fort) g.add(floor);
    if (shrine.gimmicks.stags) {
      this.stagWood = new StagWoodView(shrine, this.low, (x) => this.worldX(b, x), (y) => this.worldZ(b, y));
      g.add(this.stagWood.root);
      floor.material.map = this.stagWood.ground;
    }
    if (shrine.gimmicks.castle) {
      this.castle = new CastleView(shrine, this.low, HIGH_Y, (x) => this.worldX(b, x), (y) => this.worldZ(b, y), ring, withModel, tex);
      g.add(this.castle.root);
      floor.material.map = this.castle.ground;
      for (const [i, y] of castleStairs(shrine, HIGH_Y)) this.slideY.set(i, y);
    }
    // A ship's deck (run 10) is drawn by ship-dress.ts: no flagstones and no land under it.
    if (shrine.deck) floor.visible = false;
    if (dressed) {
      const S = Math.max(W, H) + 2;
      const { paths, ruts } = sievePaths(shrine.wells!, coast);
      // The maps thread's cut-slab chalk, the worn slabs blended in where the mask says, darkened at the lips and ruts.
      const slab = tex("textures/floor-sieve.webp", 1 / DRESS.slab), worn = tex("textures/floor-sieve-worn.webp", 1 / DRESS.slab);
      const mask = sieveMask({ S, wells: shrine.wells!, coastAt: shrine.coast!, paths, ruts, low: this.low });
      const mat = new THREE.MeshStandardMaterial({ map: slab, bumpMap: sieveGrain(), bumpScale: 0.8, roughness: 0.93, color: "#ffffff" });
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uWorn = { value: worn };
        sh.uniforms.uMask = { value: mask };
        sh.uniforms.uS = { value: S };
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <map_pars_fragment>", "#include <map_pars_fragment>\nuniform sampler2D uWorn;\nuniform sampler2D uMask;\nuniform float uS;")
          .replace(
            "#include <map_fragment>",
            `vec4 slabC = texture2D(map, vMapUv);
            vec4 wornC = texture2D(uWorn, vMapUv);
            vec4 mk = texture2D(uMask, vMapUv * ${DRESS.slab.toFixed(1)} / uS + 0.5);
            vec4 tc = mix(slabC, wornC, mk.r);
            tc.rgb *= (1.0 - 0.5 * mk.g) * (1.0 - 0.16 * mk.r) * (0.86 + 0.28 * mk.b);
            diffuseColor *= tc;`,
          );
      };
      floor.material = mat;
    }
    if (shrine.raceOval) {
      // The race ground: shorter, paler grass in an oval round the brazier, on a larger repeat.
      const { rx, ry } = shrine.raceOval;
      const oval = new THREE.Shape();
      oval.absellipse(0, 0, rx + 0.5, ry + 0.5, 0, Math.PI * 2);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(oval, 64), new THREE.MeshStandardMaterial({ map: tex(`textures/floor-${shrine.id}-race.webp`, 1 / 9), color: "#c9cfbb", roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -0.5 }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.014;
      m.receiveShadow = true;
      g.add(m);
    }
    if (shrine.gimmicks.geode) {
      const geode = new GeodeView(shrine, this.low, HIGH_Y, ring, withModel, tex);
      g.add(geode.root);
      floor.material.map = geode.ground;
      floor.material.roughness = 0.45;
      for (const [i, y] of geodeSlopes(shrine, HIGH_Y)) this.slideY.set(i, y);
    }
    if (shrine.gimmicks.glade) {
      this.glade = new GladeView(shrine, this.low, (x) => this.worldX(b, x), (y) => this.worldZ(b, y), ring, withModel, tex);
      g.add(this.glade.root);
      floor.material = this.glade.groundMaterial(1 / 8);
    }
    const wallTex = tex("sprites/wall.png", 3);
    // The island itself follows the coastline, with a grassy verge outside the parapet, then
    // the cliff, a grassy terrace and hanging spires.
    // A hedge maze fills its board to the brim, so its island is drawn wider than the board:
    // a broad grassy shoulder all the way round, and the maze sits well inside the cliff.
    // A walled town is the same: the city is the middle of a broad snowy island, with its
    // mountains standing on the shoulder instead of hanging in the sky.
    const SHOULDER = 10;
    const shoulder = (a: number) => {
      const wobble = 1 + 0.025 * Math.sin(a * 3 + 1.3) + 0.018 * Math.sin(a * 7 + 0.4);
      if (townIsle) {
        // A ragged coast with the town off-centre: the land runs on to the north for the mountains and
        // to the east for the lake, and every headland is its own size.
        const lobe = (at: number, by: number) => by * Math.pow(Math.max(0, Math.cos(a - at)), 2);
        const rag = 1 + 0.035 * Math.sin(a * 5 + 0.7) + 0.025 * Math.sin(a * 9 + 2.1) + 0.015 * Math.sin(a * 17);
        return (Math.max(hw, hh) + SHOULDER + lobe(-Math.PI / 2, 28) + lobe(0.42, 24) + lobe(2.5, 9)) * rag;
      }
      const c = Math.cos(a), sn = Math.sin(a), n = 8;
      return wobble / Math.pow(Math.pow(Math.abs(c) / (hw + SHOULDER), n) + Math.pow(Math.abs(sn) / (hh + SHOULDER), n), 1 / n);
    };
    const island = makeIsland({
      rx: 1, rz: 1, depth: wide ? 34 : bars ? 36 : 24, squareness: 2, seed: W + H,
      // A place drawn from its own shape (the horseshoe) keeps its cliff tight to the edge, so the
      // falls pour off the rim rather than onto a verge.
      radius: (a) => (shrine.core ? shrine.core.outline(a) + 0.2 : dressed ? coast(a) + DRESS.verge : shrine.lobes ? coast(a) + 0.2 : (wide ? shoulder(a) : shelf ? shelf(a) - 0.3 : coast(a) + 2.1) / 0.95), noTop: !!bars,
      ...(dressed ? { holes: shrine.wells!.map((w, i) => wellLoop(w, i)) } : {}),
      ledge: shrine.lobes ? 0 : bars ? undefined : 2.4, ...(shrine.core ? { lip: 0.012 } : {}), crag: !!bars, spires: dressed ? 0 : this.low ? 3 : 6, grass: th.grass, soil: th.soil, rock: th.rock,
      segments: this.low ? 128 : 220,
    });
    island.position.set(shrine.core?.x ?? 0, -0.03, shrine.core?.y ?? 0);
    if ((!drawnSky || wide) && !floe && !th.fort) g.add(island);
    // (Bramble Mere is a clearing in a wood that goes on all round: brambleWood.ts has the land. Ladi, 2 Jan.)
    if (shrine.deck || shrine.gimmicks.frostfire) island.visible = false;
    // Run 5, the wayside fire: open country to the horizon, not a floating island (wayside-ground.ts draws the land, the road and the pieces).
    const wayside5 = shrine.id === RUN5.shrine, culvert = shrine.id === RUN6.shrine;
    // The far floating islands would stand half sunk in that land: none there.
    const border = shrine.id === BORDER.shrine;
    // The wreck field (Part 2 before the road: run 1's wreck, the camp, run 2's yard, the yard of runs 3 and 4): flat dark
    // ground and ruins to the horizon, not Part 1's floating island (field-dress.ts).
    // The same for every map of the lowgrounds since (Ladi, 30 Dec: "They are not on a floating island. They are in the
    // lowgrounds. It should not be a sky map."): the open walk after run 4, and Part 3's beacon, house and city.
    const lowland = shrine.id === ROADWALK.shrine || shrine.id === BEACON.shrine || shrine.id === HOUSE.shrine || shrine.id === CROSSING.shrine || shrine.id === STREET_NIGHT.shrine || shrine.id === PICKERS.shrine || shrine.id === HUNTERS.shrine || shrine.id === BAZAAR.shrine || shrine.id === EDGE.shrine || shrine.id === HALLS.shrine || shrine.id === FALLEN.shrine || (shrine.id.startsWith("lowgrounds@") || shrine.id.startsWith("town@")) || shrine.id === COVERED.shrine;
    const field = lowland || shrine.id === RUN1.shrine || shrine.id === CAMP.shrine || shrine.id === RUN2.shrine || shrine.id === OFFSPRING.shrine;
    if (field) {
      island.visible = false;
      const land = new THREE.Group();
      g.add(land);
      // The open walk: its own ground, road, wrecks and yard (roadwalk-ground.ts), the dark on what stands above the flat plane of it.
      if (shrine.id === ROADWALK.shrine) (floor.visible = false), dressRoadwalk(land, (m) => duskify(m, 0.14), this.low);
      else dressField(land, W, H, W * 3 + H, this.low);
    }
    this.distant.visible = !field && !wayside5 && !culvert && !border && !this.shipFx && !shrine.id.startsWith("daywalk-") && shrine.id !== HUB.shrine;
    // The border road (Part 2, the border run): open dark ground, the old street and the maps thread's pieces (border-dress.ts), the dusk's dark on its materials.
    if (border) {
      island.visible = false;
      floor.visible = false;
      const land = new THREE.Group();
      g.add(land);
      dressBorder(land, duskify, this.low);
    }
    if (wayside5) {
      island.visible = false;
      floor.visible = false;
      const land = new THREE.Group();
      g.add(land);
      dressWaysideGround(land, this.low);
      // The stream, as scenery, on past both ends of the board (wayside-stream.ts): the board's water plane is not drawn here.
      dressWaysideStream(land, () => {}, this.low);
      this.timeUniforms.push(STREAM_U.uSTime);
      // The land is not flat, so the dusk is laid on its own materials, not as a plane over it.
      const done = new Set<THREE.Material>();
      land.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        for (const x of m ? (Array.isArray(m) ? m : [m]) : []) if (!done.has(x)) (done.add(x), duskify(x));
      });
    }
    // Run 6, the culvert: the same open country, the basin sunk in it under the road's embankment (culvert-ground.ts draws
    // the ground, the walls, the tunnel, the stream on past the board, the arch and the rest); the dusk's dark on its materials.
    if (culvert) {
      island.visible = false;
      floor.visible = false;
      const land = new THREE.Group();
      g.add(land);
      dressCulvertGround(land, duskify, WATER_DULL, this.low);
      if (!this.timeUniforms.includes(STREAM_U.uSTime)) this.timeUniforms.push(STREAM_U.uSTime);
    }
    // The day walk (Part 2, between runs 5 and 6): its land, road, wrecks and houses are walk-ground.ts's.
    if (shrine.id.startsWith("daywalk-") || shrine.id === HUB.shrine) island.visible = floor.visible = false;
    // Part 3's lowgrounds city (the rough walk): its blocks, one instanced mesh (lowgrounds-dress.ts); no island under it.
    if ((shrine.id.startsWith("lowgrounds@") || shrine.id.startsWith("town@"))) (island.visible = false), g.add(lowgroundsBlocks(b, (x) => this.worldX(b, x), (y) => this.worldZ(b, y), duskify));
    // The wreck city (runs 7 to 9): city-dress.ts draws all of it, in code; no island, no flagstones, no far islands.
    this.cityFx = null;
    if (shrine.id === CITY.shrine) {
      island.visible = floor.visible = this.distant.visible = false;
      this.cityFx = new CityFx(duskify, this.low);
      g.add(this.cityFx.all);
    }
    if (dressed) this.dressSieveIsland(island, this.low ? 128 : 220);
    // The crew's yard (Part 2, runs 3 and 4): the maps thread's ruin, carts and cage (yard-dress.ts).
    if (shrine.id === OFFSPRING.shrine) {
      const yard = new THREE.Group();
      g.add(yard);
      dressYard(yard);
    }
    // The same yard before the fight, warm (Part 2, the camp walk: camp-dress.ts).
    if (shrine.id === CAMP.shrine) {
      const yard = new THREE.Group();
      g.add(yard);
      dressCamp(yard);
      // The lamp hand's long hooked poles by her stump (the day passing into dusk; they lie there at night too).
      dressDayPoles(yard);
    }
    // The flashback's trial: the training hall (trial-dress.ts).
    if (shrine.id === TRIAL.shrine) {
      const hall = new THREE.Group();
      g.add(hall);
      dressTrial(hall);
      loadHesta16();
    }
    // The wreck (Part 2, run 1): the maps thread's broken brazier ground (wreck-dress.ts).
    if (shrine.id === RUN1.shrine) {
      const wreck = new THREE.Group();
      g.add(wreck);
      dressWreck(wreck);
    }
    // And for run 2, the brazier yard.
    if (shrine.id === RUN2.shrine) {
      const yard = new THREE.Group();
      g.add(yard);
      dressCamp(yard, RUN2_PIECES);
      this.run2Yard = yard;
    }
    if (wide) {
      // The shoulder is planted: snowy shrubs and firs round a town, the theme's own trees round a maze.
      // Nothing stands on the board itself or within a few tiles of it.
      const clear = (x: number, z: number) => {
        for (let k = 0; k < 8; k++) if (land(x + Math.cos(k * 0.785) * 3, z + Math.sin(k * 0.785) * 3) > 0) return false;
        return land(x, z) === 0;
      };
      const rnd = (k: number) => {
        const s = Math.sin(k * 91.7 + W * 13.1) * 43758.5453;
        return s - Math.floor(s);
      };
      // Round a town the shoulder is rolling snow, not a flat shelf: see addSnowfield.
      const field = townIsle ? this.addSnowfield(b, new Set(shrine.crags), shoulder, g) : null;
      const spots: [number, number, number, number][] = [];
      const want = (townIsle ? 900 : 260) * (this.low ? 0.5 : 1);
      for (let k = 0; k < want * 16 && spots.length < want; k++) {
        const a = rnd(k) * Math.PI * 2, far = shoulder(a) - 3.5;
        // A maze fills its island, so its trees go in the band of shoulder outside the hedges.
        const r = townIsle ? far * Math.sqrt(0.25 + rnd(k + 0.5) * 0.75) : far - rnd(k + 0.5) * 9;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        // Trees stand in groves with open snow between them, thinning out at each grove's edge.
        if (field && field.grove(x, z) < 0.5 + rnd(k + 0.75) * 0.22) continue;
        if (field ? field.open(x, z) : clear(x, z)) spots.push([x, z, rnd(k + 0.25), field ? field.height(x, z) : 0]);
      }
      // Planted from the nature kit, each kind drawn as one instanced mesh however many there are.
      const sets: Record<string, [number, number, number, number, number, number][]> = {};
      const plant = (kind: string, x: number, y: number, z: number, s: number, size = 1, squash = 1) => (sets[kind] ??= []).push([x, y, z, s * 6.283, size * (0.8 + ((s * 7) % 1) * 0.4), squash]);
      spots.forEach(([x, z, s, y], i) => {
        const pick = (i * 7 + Math.floor(s * 13)) % 20;
        if (townIsle) {
          // Mostly firs of three heights, a few bare trees among them, and shrubs at their feet.
          if (pick < 5) plant("fir-tall", x, y, z, s);
          else if (pick < 9) plant("fir-medium", x, y, z, s);
          else if (pick < 12) plant("fir-small", x, y, z, s);
          else if (pick < 13) plant("bare-tree-a", x, y, z, s, 0.9);
          else if (pick < 14) plant("bare-tree-b", x, y, z, s);
          else plant(["shrub-snow-a", "shrub-snow-b", "shrub-snow-c"][pick % 3]!, x, y, z, s);
        } else if (pick < 13) plant(["tree-round", "tree-tall", "tree-autumn"][pick % 3]!, x, y, z, s);
        else plant(pick % 2 ? "bush-a" : "bush-b", x, y, z, s);
      });
      if (field) {
        // Out in the open: drifts and mounds of every size, and boulders wherever the ground is rough.
        for (let k = 0, n = 0; k < 4000 && n < (this.low ? 110 : 220); k++) {
          const a = rnd(k + 9000) * Math.PI * 2, r = (shoulder(a) - 4) * Math.sqrt(0.3 + rnd(k + 9000.5) * 0.7);
          const x = Math.cos(a) * r, z = Math.sin(a) * r, s = rnd(k + 9000.25);
          if (!field.open(x, z)) continue;
          n++;
          if (n % 4 === 0) plant(n % 8 ? "boulder-snow-a" : "boulder-snow-b", x, field.height(x, z) - 0.15, z, s, 0.7 + s * 0.6);
          else plant(n % 3 ? "snow-mound-a" : "snow-mound-b", x, field.height(x, z) - 0.05, z, s, 0.8 + s * 1.3, 0.5 + rnd(k + 9000.75) * 0.5);
        }
      }
      for (const [kind, list] of Object.entries(sets))
        withModel(`nature/${kind}`, (o) => {
          o.updateMatrixWorld(true);
          const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
          o.traverse((c) => {
            const part = c as THREE.Mesh;
            if (!part.isMesh) return;
            const im = new THREE.InstancedMesh(part.geometry, part.material, list.length);
            list.forEach(([x, y, z, turn, size, squash], n) => {
              m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(size, size * squash, size)).multiply(part.matrixWorld);
              im.setMatrixAt(n, m);
            });
            im.castShadow = !this.low;
            im.receiveShadow = true;
            im.renderOrder = part.renderOrder;
            g.add(im);
          });
        });
    }
    if (th.valley && sluice) {
      const flow = { value: 0 };
      this.timeUniforms.push(flow);
      g.add(makeValley(rules, sluice, flow, this.low));
    } else if (drawnSky && !wide && !th.observatory) {
      // No one slab and no lumps: one continuous cliff under every road. The rock hangs deeper the
      // further it is from an edge, so a road has a shallow keel and a yard a deep root.
      const dist = new Float32Array(W * H).fill(-1);
      const queue: number[] = [];
      for (let k = 0; k < W * H; k++) if (b.tiles[k] === Tile.Edge || b.tiles[k] === Tile.Rift) { dist[k] = 0; queue.push(k); }
      for (let q = 0; q < queue.length; q++) {
        const k = queue[q]!, x = k % W, y = (k - x) / W;
        for (const [dx, dy, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4], [1, -1, 1.4], [-1, 1, 1.4], [-1, -1, 1.4]] as const) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const n = ny * W + nx;
          if (dist[n]! >= 0 && dist[n]! <= dist[k]! + c) continue;
          dist[n] = dist[k]! + c;
          queue.push(n);
        }
      }
      const hash = (x: number, y: number) => {
        const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return v - Math.floor(v);
      };
      const rockC = new THREE.Color(th.rock), soilC = new THREE.Color(th.soil), deepC = new THREE.Color(th.rock).multiplyScalar(0.45);
      const pos: number[] = [], col: number[] = [];
      const tint = (y: number, n: number) => {
        const c = y > -1.2 ? soilC.clone().lerp(rockC, -y / 1.2) : rockC.clone().lerp(deepC, Math.min(1, (-y - 1.2) / 12));
        return c.multiplyScalar(0.86 + n * 0.28);
      };
      const tri = (p: [number, number, number][]) => {
        const n = hash(p[0]![0] + p[1]![0] * 3, p[0]![2] + p[2]![2] * 5);
        for (const v of p) {
          pos.push(v[0], v[1], v[2]);
          const c = tint((p[0]![1] + p[1]![1] + p[2]![1]) / 3, n);
          col.push(c.r, c.g, c.b);
        }
      };
      // The root: a sheet under the land, one point a tile, hanging by its distance from the edge.
      const under = (x: number, y: number): [number, number, number] | null => {
        const d = dist[y * W + x]!;
        if (d < 1) return null;
        const n = hash(x, y), spike = hash(x * 3 + 1, y * 7 + 2) > 0.9 ? 2.5 + d : 0;
        return [this.worldX(b, x) + (n - 0.5) * 0.5, -(1.1 + Math.pow(d - 1, 0.95) * (2.0 + n * 1.6) + spike), this.worldZ(b, y) + (hash(y, x) - 0.5) * 0.5];
      };
      for (let y = 0; y < H - 1; y++)
        for (let x = 0; x < W - 1; x++) {
          const a = under(x, y), c = under(x + 1, y), d = under(x, y + 1), e = under(x + 1, y + 1);
          if (a && c && d) tri([a, c, d]);
          if (c && e && d) tri([c, e, d]);
          if (a && c && e && !d) tri([a, c, e]);
          if (a && e && d && !c) tri([a, e, d]);
        }
      // The cliff face: a band that drops from the floor's own traced edge and leans in to meet the root.
      const grad = (x: number, y: number) => {
        const gx = coastField!(x + 0.3, y) - coastField!(x - 0.3, y), gy = coastField!(x, y + 0.3) - coastField!(x, y - 0.3);
        const l = Math.hypot(gx, gy) || 1;
        return [gx / l, gy / l] as const;
      };
      const bands: [number, number][] = [[0.02, -0.12], [-0.45, 0.1], [-1.2, 0.75], [-2.6, 1.3]];
      for (const loop of traced(0.35)) {
        const ringAt = (p: { x: number; y: number }, k: number): [number, number, number] => {
          const [gx, gy] = grad(p.x, p.y), [yy, inn] = bands[k]!;
          const o = k === 0 ? inn : inn + (hash(Math.round(p.x * 2), Math.round(p.y * 2) + k) - 0.5) * 0.35;
          return [p.x + gx * o, yy - (k === 3 ? hash(Math.round(p.x), Math.round(p.y)) * 1.5 : 0), p.y + gy * o];
        };
        for (let i = 0; i < loop.length; i++) {
          const p = loop[i]!, q = loop[(i + 1) % loop.length]!;
          for (let k = 0; k < bands.length - 1; k++) {
            const a = ringAt(p, k), c = ringAt(q, k), d = ringAt(p, k + 1), e = ringAt(q, k + 1);
            tri([a, c, d]);
            tri([c, e, d]);
          }
        }
      }
      const cliffGeo = new THREE.BufferGeometry();
      cliffGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      cliffGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      cliffGeo.computeVertexNormals();
      const cliff = new THREE.Mesh(cliffGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide }));
      cliff.receiveShadow = true;
      // (The open walk lies in open country: its ground is roadwalk-ground.ts's, with no cliff and no kerb.)
      const landed = shrine.id === ROADWALK.shrine;
      if (!wide && !landed) g.add(cliff);
      // A dark kerb of basalt along every edge, so a road reads as built and its drop is clear.
      const kerbMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(th.rock).multiplyScalar(0.6), roughness: 0.8 });
      for (const loop of wide || landed ? [] : traced(0.4)) {
        const pts = loop.filter((_, i) => i % 2 === 0).map((p) => new THREE.Vector3(p.x, 0.06, p.y));
        if (pts.length < 4) continue;
        const kerb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), pts.length * 2, 0.16, 6, true), kerbMat);
        kerb.castShadow = true;
        g.add(kerb);
      }
    }
    // Each arm is a chain of overlapping plateaus that shrink toward the tip.
    if (shrine.isle?.arms?.length) {
      const pts = armSamples(shrine.isle);
      const every = this.low ? 6 : 4;
      pts.forEach((p, i) => {
        if (i % every) return;
        const r = p.w + 2.1;
        const lobe = makeIsland({
          rx: r, rz: r, depth: 6 + r * 2, squareness: 2, seed: i * 7 + 3, ledge: r * 0.25,
          spires: i % (every * 3) === 0 ? 1 : 0, grass: th.grass, soil: th.soil, rock: th.rock, segments: 40, rings: 18,
        });
        lobe.position.set(p.x, -0.035 - (i % 7) * 0.002, p.y);
        g.add(lobe);
      });
    }
    // Named islands round home: the low one far out on the eastern horizon, Kite Fell to the west (HS_FAR).
    for (const [i, f] of (shrine.far ?? []).entries()) {
      const isl = makeIsland({ rx: f.r, rz: f.r * 0.75, depth: f.r * 1.4, squareness: 2.2, seed: 91 + i, lobes: 0.4, spires: 2, grass: th.grass, soil: th.soil, rock: th.rock, segments: 72, rings: 22 });
      isl.position.set(f.x, -f.drop, f.y);
      for (let t = 0; t < 4; t++) {
        const tree = th.scatter(f.r * 0.22, 40 + t);
        tree.position.set(Math.cos(t * 1.9) * f.r * 0.5, 0, Math.sin(t * 1.9) * f.r * 0.35);
        isl.add(tree);
      }
      g.add(isl);
    }
    // Story places with their own shape: plateaus under the parts that stick out of the main one.
    for (const [i, l] of (shrine.lobes ?? []).entries()) {
      const lobe = makeIsland({
        rx: l.r + 1.2, rz: l.r + 1.2, depth: 6 + l.r * 1.6, squareness: 2, seed: i * 11 + 7, ledge: l.r * 0.2,
        spires: l.r > 5 ? 2 : 0, grass: th.grass, soil: th.soil, rock: th.rock, segments: l.r > 5 ? 72 : 32, rings: 18,
      });
      lobe.position.set(l.x, -0.04 - i * 0.002, l.y);
      g.add(lobe);
    }
    const edge0 = island.userData.outline as (a: number) => { x: number; z: number };
    const edge = (a: number) => ((e) => ({ x: e.x + island.position.x, z: e.z + island.position.z }))(edge0(a));
    // Lower tiers: smaller plateaus stepping down from the main one, so the whole thing reads as
    // one broken table of land rather than a single slab.
    const tiers: [number, number, number][] = [[0.9, 0.24, -4.5], [2.6, 0.2, -6.5], [4.3, 0.17, -3.6]];
    const fallU = { value: 0 };
    this.timeUniforms.push(fallU);
    const falls = th.particles !== "embers" && !shrine.landing && !field && !floe && !shrine.gimmicks.geode && !th.fort;
    const tierList: { x: number; y: number; z: number; r: number; group: THREE.Group }[] = [];
    // Each island turns its tiers a different way so no two look alike.
    const spin = [...shrine.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) * 0.37;
    // (The fort stands alone, so that its star shape shows against the clouds.)
    // (The low one has none: it lies in cloud, and a lower step would show through it like a flap.)
    if (!th.valley && !floe && !th.fort) (shrine.landing || field ? [] : tiers).forEach(([a0, size, ty], i) => {
      // A story place keeps its tiers clear of the landing and the falls: off the west, north-east and east rims.
      const a = shrine.lobes ? (shrine.tierAngles ?? [3.5, 5.5, 0.2])[i]! : a0 + spin;
      const e = edge(a);
      // Sized by the core, not the board: a tentacle island's board is mostly sky.
      const r = (shrine.lobes ? 40 : shrine.arms ? coast(0) + coast(Math.PI / 2) : Math.min(W, H)) * size;
      const tier = makeIsland({
        rx: r, rz: r * 0.8, depth: 9 + i * 3, squareness: 2.6, seed: W * 7 + i,
        lobes: 0.45, spires: this.low ? 1 : 2, grass: th.grass, soil: th.soil, rock: th.rock, segments: 72, rings: 28,
      });
      tier.position.set(e.x * 1.02, ty, e.z * 1.02);
      g.add(tier);
      tierList.push({ x: tier.position.x, y: ty, z: tier.position.z, r, group: tier });
      if (!falls) return;
      // Each tier spills a waterfall off its outer edge.
      const te = (tier.userData.outline as typeof edge)(a);
      const fall = makeWaterfall(1.4, 20, fallU);
      fall.position.set(te.x * 0.97, -0.1, te.z * 0.97);
      fall.rotation.y = Math.PI / 2 - a;
      tier.add(fall);
    });
    // Waterfalls pour off the main plateau's terrace too.
    for (const a of falls ? [Math.PI * 1.35, Math.PI * 0.05, Math.PI * 1.85] : []) {
      const e = edge(a);
      const fall = makeWaterfall(1.8, 24, fallU);
      fall.position.set(e.x * 1.15, -2.85, e.z * 1.15);
      fall.rotation.y = Math.PI / 2 - a;
      g.add(fall);
      const mist = makeCloud(8, "#ffffff", 0.35);
      mist.position.set(e.x * 1.05, -22, e.z * 1.05);
      g.add(mist);
    }
    // The island's own set pieces, mostly on the far (north) verge where they frame the view
    // without hiding anyone, and its drifting particles.
    // Not on the lowgrounds' ground (the grove's trees and the like belong to a floating island's verge).
    if (!lowland) th.decorate({ group: g, ring, tiers: tierList, time: (u) => this.timeUniforms.push(u), low: this.low });
    if (shrine.gimmicks.garden || shrine.gimmicks.glade) g.traverse((spot) => {
      const tall = spot.userData.gardenTree as number | undefined;
      if (tall) withModel("blossom-lawn/tree-blossom", (tree) => {
        spot.clear();
        tree.scale.setScalar(tall / 6.5); // low enough not to poke up through the lawn above
        spot.add(tree);
      });
    });
    const amb = ambientParticles(th.particles, Math.max(W, H) * 0.65, this.low, (u) => this.timeUniforms.push(u));
    if (amb) g.add(amb);

    this.wellRings = [];
    // The Sieve's wells: old chalk pits gone through, each with a kerb of whitewashed stones.
    for (const w of shrine.wells ?? []) {
      const u = { uTime: { value: 0 } };
      this.timeUniforms.push(u.uTime);
      const R = w.r + 0.55;
      if (dressed) {
        // The maps thread's stepped quarry pit (top radius 1, scaled across by r), the procedural one standing in until it loads; the cloud far below.
        const i = this.wellRings.length, cloud = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: PIT_CLOUD_FS, uniforms: u, fog: false });
        const slot = this.placeSlot("sieve-well-pit", quarryPit({ x: 0, y: 0, r: 1 }, i, cloud, this.low), w.x, w.y, 0, 0.01);
        slot.scale.set(w.r, 1, w.r);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(w.r * DRESS.pitShaft * 1.02, 32).rotateX(-Math.PI / 2), cloud);
        disc.position.set(w.x, DRESS.pitBottom, w.y);
        g.add(disc);
        // A thin outline at the lip, so the pit stays dark inside it (gameplay thread).
        const ring = new THREE.Mesh(new THREE.RingGeometry(w.r * 0.86, w.r * 1.03, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffb53a", transparent: true, opacity: 0, depthWrite: false }));
        ring.position.set(w.x, 0.3, w.y);
        ring.visible = false;
        ring.renderOrder = 2;
        g.add(ring);
        this.wellRings.push(ring);
        continue;
      }
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: WELL_FS, uniforms: u, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 }));
      disc.position.set(w.x, 0.03, w.y);
      g.add(disc);
      // The shimmer in the air over it, before a wisp appears there.
      const ring = new THREE.Mesh(new THREE.RingGeometry(R * 0.35, R * 0.98, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffb53a", transparent: true, opacity: 0, depthWrite: false }));
      ring.position.set(w.x, 0.3, w.y);
      ring.visible = false;
      ring.renderOrder = 2;
      g.add(ring);
      this.wellRings.push(ring);
      const kerbMat = new THREE.MeshStandardMaterial({ color: "#f6f3ea", roughness: 0.95 });
      const n = Math.max(10, Math.round(R * 7));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + w.x;
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2 + 0.06 * ((i * 7) % 3), 0.34), kerbMat);
        st.position.set(w.x + Math.cos(a) * (R + 0.12), 0.1, w.y + Math.sin(a) * (R + 0.12));
        st.rotation.y = -a + Math.PI / 2 + (((i * 13) % 5) - 2) * 0.04;
        st.castShadow = st.receiveShadow = true;
        g.add(st);
      }
    }

    if (dressed) {
      dressVerge(g, coast, this.low, (m, bo, x, z, rot) => void this.placeSlot(m, bo, x, z, rot));
      this.fillHouse();
    }
    // A place to walk has no parapet and no monoliths: its paths, fence, wash line and bench instead.
    // (The open walk's edge is its own rough banks: roadwalk-ground.ts.)
    if (shrine.id === ROADWALK.shrine) void 0;
    else if (th.place || th.dressed) this.addPlace(shrine, b);
    else if (shrine.id === RUN5.shrine || shrine.id === RUN6.shrine || shrine.gimmicks.frostfire) {
      // Runs 5 and 6, and Bramble Mere: no parapet or monoliths; the land runs on past the board's edge.
    } else {
      // A low rounded parapet runs round the edge of the flagstones: the limit of play.
      const curbPts: THREE.Vector3[] = [];
      const curbMat = new THREE.MeshStandardMaterial({ map: wallTex, color: "#c9bda8", roughness: 0.85 });
      if (drawnSky || bars) {
        // The lava's own lip is the edge here: no parapet.
      } else if (coastField) {
        // One parapet per loop: round the outside and round each gap.
        const [outer, ...holes] = traced(0.45);
        (outer ?? []).forEach((p, i) => i % 2 === 0 && curbPts.push(new THREE.Vector3(p.x, 0.12, p.y)));
        for (const h of holes) {
          const pts = h.filter((_, i) => i % 2 === 0).map((p) => new THREE.Vector3(p.x, 0.12, p.y));
          if (pts.length < 4) continue;
          const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), pts.length * 2, 0.26, 10, true), curbMat);
          tube.castShadow = tube.receiveShadow = true;
          g.add(tube);
        }
      } else
        for (let i = 0; i < 240; i++) {
          const p = ring((i / 240) * Math.PI * 2, 0.45);
          curbPts.push(new THREE.Vector3(p.x, 0.12, p.z));
        }
      // (The stags' wood grows right out to the cliff, with no kerb; the garden has its own brick wall, and the geode its shell.)
      if (!drawnSky && !bars && !this.stagWood && !shrine.gimmicks.garden && !this.glade && !floe && !shrine.gimmicks.geode && !this.fort) {
        const curb = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curbPts, true), Math.max(480, curbPts.length * 2), 0.26, 14, true),
          shrine.gimmicks.castle ? new THREE.MeshStandardMaterial({ color: "#d9c69c", roughness: 0.9 }) : curbMat,
        );
        curb.castShadow = curb.receiveShadow = true;
        g.add(curb);
      }
      // Four tall monoliths stand on the verge for scale.
      for (let k = 0; k < (drawnSky || bars || this.stagWood || shrine.gimmicks.circle || shrine.gimmicks.garden || this.glade || shrine.gimmicks.castle || shrine.gimmicks.geode || floe || this.fort ? 0 : 4); k++) {
        const p = ring(Math.PI / 4 + (k * Math.PI) / 2, 1.2);
        this.addProp(th.wall, p.x, p.z, 4.2, 1.3, k);
      }
    }

    // Rook's house (story islands): a placeholder block-out until the art thread designs it.
    if (shrine.house) {
      const hs = shrine.house;
      this.placeSlot(hs.w >= 8 ? "rook-house-big" : "rook-house", makeHouse(hs.w, hs.h), this.worldX(b, hs.x + (hs.w - 1) / 2), this.worldZ(b, hs.y + (hs.h - 1) / 2)).userData.place = "house";
      this.fillHouse();
    }

    // Tiles. Walls and boulders are props; pools and ice are painted as soft shapes over the
    // floor from a blurred mask of their tiles, so they read as natural pools, not squares.
    const waterU = { value: 0 };
    this.timeUniforms.push(waterU);
    let seed = 1;
    const ringSet = new Set(shrine.rings.flatMap(ringWalls).map((p) => `${p.x},${p.y}`));
    const propAt = new Set((shrine.props ?? []).map((p) => `${p.x},${p.y}`));
    // Plain pale stone on top and a dark face below, so a terrace reads as raised from straight above.
    // On the forge roads the terraces are slag: a shade lighter than the paving, not pale stone.
    const highSide = new THREE.MeshStandardMaterial({ color: forge ? "#3d2c22" : "#5c5546", roughness: 0.95 });
    const stairTop = new THREE.MeshStandardMaterial({ color: forge ? "#b98a52" : shrine.id === ROADWALK.shrine ? "#7a6450" : "#c9a35c", roughness: 0.85 });
    if (b.tiles.includes(Tile.High) && !shrine.gimmicks.harvest && !floe && !shrine.gimmicks.castle && !shrine.gimmicks.geode && !th.observatory && !this.fort) this.addTerraces(b, g, forge, !!shrine.gimmicks.maze, shrine.snow.length > 0, shrine.id === "six-hearths", !!th.quarry, sluice ? meadow("#86b648", "#b4cf66", 1) : shrine.id === ROADWALK.shrine ? tex("textures/floor-wreck.webp", 1) : null, shrine.id === ROADWALK.shrine ? "#7d5a4a" : undefined);
    const stairMat = [highSide, highSide, stairTop, highSide, highSide, highSide];
    let mazeStone: { top: THREE.MeshStandardMaterial; side: THREE.MeshStandardMaterial } | null = null, mazeLip: THREE.MeshStandardMaterial | null = null, quarryLip: THREE.MeshStandardMaterial | null = null;
    // In a town, each block of wall is one building under one roof, not a house a tile.
    const built = new Set<number>();
    // Gatehouses round the Great Wheel: their tower tiles are drawn as one building each, not as wall props.
    const gateTiles = new Set<number>();
    const cragSet = new Set(shrine.crags);
    if (cragSet.size) this.addCrags(b, cragSet, th, g, false, townIsle);
    const snowSet = new Set(shrine.snow);
    const rampartSet = new Set(shrine.rampart);
    const fieldSet = new Set(shrine.fields);
    const town = snowSet.size > 0 ? shrine.id : null;
    if (town) this.addTown(b, shrine, g, snowSet);
    if (town) {
      // The raised courts: a winter-stone retaining wall round every open edge of the high ground, a pier
      // at every corner and end, and a flight of steps over each stair, from the town's kit. Stepped edges
      // are laid as one diagonal run through the steps' midpoints, as the slab itself is drawn.
      const tl = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? b.tiles[y * W + x] : undefined);
      const up = (x: number, y: number) => tl(x, y) === Tile.High;
      const raised = (x: number, y: number) => up(x, y) || tl(x, y) === Tile.Stair;
      // High ground, or a house that the court's slab runs under (see addTerraces).
      const raisedBeside = (x: number, y: number) => {
        if (up(x, y)) return true;
        if (tl(x, y) !== Tile.Wall) return false;
        let hi = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (up(x + dx, y + dy)) hi++;
        return hi >= 2;
      };
      const wx0 = this.worldX(b, 0), wz0 = this.worldZ(b, 0);
      const piece = (name: string, x: number, z: number, yaw: number, sx = 1, sz = 1, sy = 1) =>
        withModel(`${town}/court-edge/${name}`, (o) => {
          // The set's snow is pure white, which glares under the lamps; bring it down to the street snow.
          o.traverse((n) => {
            const m = (n as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (!m?.color || m.userData.toned || name === "court-stair") return;
            m.userData.toned = true;
            m.color.multiplyScalar(0.74);
          });
          o.position.set(wx0 + x, 0, wz0 + z);
          o.rotation.y = yaw;
          o.scale.set(sx, HIGH_Y * sy, sz);
          g.add(o);
        });
      // Unit edges, in tile units, each running with the drop on its right. A wall against a house is left out.
      type E = { ax: number; az: number; bx: number; bz: number; nx: number; nz: number };
      const edges: E[] = [];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
            // No wall against a house, or across the mouth of a bridge that lands on the court.
            if (!up(x, y) || raised(x + dx, y + dy) || tl(x + dx, y + dy) === Tile.Wall || tl(x + dx, y + dy) === Tile.Glow) continue;
            const tx = -dy, tz = dx, cx = x + dx * 0.5, cz = y + dy * 0.5;
            edges.push({ ax: cx - tx * 0.5, az: cz - tz * 0.5, bx: cx + tx * 0.5, bz: cz + tz * 0.5, nx: dx, nz: dy });
          }
      const key = (x: number, z: number) => `${Math.round(x * 2)},${Math.round(z * 2)}`;
      const from = new Map<string, E[]>(), ends = new Set(edges.map((e) => key(e.bx, e.bz)));
      for (const e of edges) (from.get(key(e.ax, e.az)) ?? from.set(key(e.ax, e.az), []).get(key(e.ax, e.az))!).push(e);
      const used = new Set<E>(), chains: E[][] = [];
      const walk = (e0: E) => {
        const chain: E[] = [];
        for (let e: E | undefined = e0; e && !used.has(e); ) {
          used.add(e);
          chain.push(e);
          const cur: E = e;
          const next = (from.get(key(cur.bx, cur.bz)) ?? []).filter((q) => !used.has(q));
          // At a pinch, carry straight on or turn toward the drop, never across it.
          e = next.find((q) => q.nx === cur.nx && q.nz === cur.nz) ?? next[0];
        }
        chains.push(chain);
      };
      for (const e of edges) if (!ends.has(key(e.ax, e.az))) walk(e);
      for (const e of edges) if (!used.has(e)) walk(e);
      const piers = new Map<string, [number, number]>();
      for (const chain of chains) {
        const n = chain.length, turn = (i: number, k: number) => i + k >= 0 && i + k < n && chain[i]!.nx !== chain[i + k]!.nx && chain[i]!.nz !== chain[i + k]!.nz;
        const step = chain.map((_, i) => turn(i, -1) && turn(i, 1));
        // Corner points of the wall line, with the outward side of the run that leaves each.
        const pts: { x: number; z: number; nx: number; nz: number }[] = [];
        const mid = (e: E) => ({ x: (e.ax + e.bx) / 2, z: (e.az + e.bz) / 2 });
        pts.push({ x: chain[0]!.ax, z: chain[0]!.az, nx: chain[0]!.nx, nz: chain[0]!.nz });
        for (let i = 0; i < n; i++) {
          if (!step[i]) { pts.push({ x: chain[i]!.bx, z: chain[i]!.bz, nx: chain[Math.min(i + 1, n - 1)]!.nx, nz: chain[Math.min(i + 1, n - 1)]!.nz }); continue; }
          let j = i;
          while (j + 1 < n && step[j + 1]) j++;
          const lo = chain[Math.max(i - 1, 0)]!, hi = chain[Math.min(j + 1, n - 1)]!;
          // The run before stops at its own midpoint; the diagonal carries on to the midpoint of the run after.
          pts.pop();
          const dn = Math.hypot(lo.nx + chain[i]!.nx, lo.nz + chain[i]!.nz) || 1;
          pts.push({ ...mid(lo), nx: (lo.nx + chain[i]!.nx) / dn, nz: (lo.nz + chain[i]!.nz) / dn });
          pts.push({ ...mid(hi), nx: hi.nx, nz: hi.nz });
          if (j + 1 < n) pts.push({ x: hi.bx, z: hi.bz, nx: chain[Math.min(j + 2, n - 1)]!.nx, nz: chain[Math.min(j + 2, n - 1)]!.nz });
          i = j + 1;
        }
        // Straight on through points that turn nothing, then lay each run and stand a pier at each end.
        const line = pts.filter((p, i) => {
          const a = pts[i - 1], c = pts[i + 1];
          return !a || !c || Math.abs((p.x - a.x) * (c.z - p.z) - (p.z - a.z) * (c.x - p.x)) > 1e-6;
        });
        for (let i = 0; i + 1 < line.length; i++) {
          const a = line[i]!, c = line[i + 1]!, len = Math.hypot(c.x - a.x, c.z - a.z);
          if (len < 0.01) continue;
          const diag = Math.abs(c.x - a.x) > 0.01 && Math.abs(c.z - a.z) > 0.01;
          // The outward side: square to the run, on the side the first point's edge faced.
          let ox = -(c.z - a.z) / len, oz = (c.x - a.x) / len;
          if (ox * a.nx + oz * a.nz < 0) { ox = -ox; oz = -oz; }
          const unit = diag ? Math.SQRT2 * 2 : 4, count = Math.ceil(len / unit - 1e-6), each = len / count;
          for (let k = 0; k < count; k++) {
            const t = (k + 0.5) / count;
            piece(diag ? "court-wall-diag" : "court-wall-4", a.x + (c.x - a.x) * t, a.z + (c.z - a.z) * t, Math.atan2(ox, oz), each / unit);
          }
          piers.set(key(a.x, a.z), [a.x, a.z]);
          piers.set(key(c.x, c.z), [c.x, c.z]);
        }
      }
      for (const [x, z] of piers.values()) piece("court-pier", x, z, 0);
      const seen = new Set<number>();
      for (let i = 0; i < W * H; i++) {
        if (b.tiles[i] !== Tile.Stair || seen.has(i)) continue;
        let x0 = i % W, y0 = Math.floor(i / W), x1 = x0, y1 = y0;
        while (tl(x1 + 1, y0) === Tile.Stair) x1++;
        while (tl(x0, y1 + 1) === Tile.Stair) y1++;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) seen.add(y * W + x);
        const w = x1 - x0 + 1, d = y1 - y0 + 1, cx = (x0 + x1) / 2, cz = (y0 + y1) / 2;
        // The model is three wide and two deep, rising toward -Z. Each flight is set a little way into the
        // court and stands a touch proud of it, so the top tread lies over the court's snow lip.
        const IN = 0.34, LIFT = 1.09;
        // Which way the flight climbs: toward the side with high ground along it. A stair with none is left bare.
        const along = (xa: number, ya: number, xb: number, yb: number) => { for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) if (up(x, y)) return true; return false; };
        const north = along(x0, y0 - 1, x1, y0 - 1), south = along(x0, y1 + 1, x1, y1 + 1), west = along(x0 - 1, y0, x0 - 1, y1), east = along(x1 + 1, y0, x1 + 1, y1);
        if (!north && !south && !west && !east) continue;
        // A post at each cheek, on the corner of the high ground that flanks the flight.
        if (north || south) {
          const pz = north ? y1 + 0.5 : y0 - 0.5, hy = north ? y1 : y0;
          if (raisedBeside(x0 - 1, hy)) piece("court-pier", x0 - 0.5, pz, 0);
          if (raisedBeside(x1 + 1, hy)) piece("court-pier", x1 + 0.5, pz, 0);
        } else {
          const px = west ? x1 + 0.5 : x0 - 0.5, hx = west ? x1 : x0;
          if (raisedBeside(hx, y0 - 1)) piece("court-pier", px, y0 - 0.5, 0);
          if (raisedBeside(hx, y1 + 1)) piece("court-pier", px, y1 + 0.5, 0);
        }
        if (north) piece("court-stair", cx, cz - IN / 2, 0, w / 3, (d + IN) / 2, LIFT);
        else if (south) piece("court-stair", cx, cz + IN / 2, Math.PI, w / 3, (d + IN) / 2, LIFT);
        else if (west) piece("court-stair", cx - IN / 2, cz, Math.PI / 2, d / 3, (w + IN) / 2, LIFT);
        else piece("court-stair", cx + IN / 2, cz, -Math.PI / 2, d / 3, (w + IN) / 2, LIFT);
      }
    }
    if (snowSet.size) this.addCrags(b, snowSet, th, g, true);
    if (shrine.gimmicks.gatehouses)
      for (const gh of gatehouses(b.center, shrine.gimmicks.gatehouses)) {
        for (const t of gh.towers)
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) gateTiles.add((t.y + dy) * W + t.x + dx);
        // The grey-box gatehouse stands until the modelled one is in.
        const box = makeGatehouse(this.worldX(b, gh.x), this.worldZ(b, gh.y), gh.angle);
        const into = this.shrineGroup;
        into.add(box);
        withKit("gatehouse", (o) => {
          // The model's doorway runs along its z; here you walk it along the spoke.
          o.position.set(this.worldX(b, gh.x), 0, this.worldZ(b, gh.y));
          o.rotation.y = Math.PI / 2 - gh.angle;
          into.remove(box);
          into.add(o);
        });
      }
    if (shrine.gimmicks.turntable && drawnSky) {
      // The pit's crater rim is one modelled ring, not wall props; the hub sits flush with the ground.
      const cx = this.worldX(b, b.center.x), cz = this.worldZ(b, b.center.y), into = this.shrineGroup;
      const rimTiles: number[] = [];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const r = Math.hypot(x - b.center.x, y - b.center.y);
          if (b.tiles[y * W + x] === Tile.Wall && r > 13 && r <= 16 && !gateTiles.has(y * W + x)) rimTiles.push(y * W + x);
        }
      rimTiles.forEach((i) => gateTiles.add(i));
      for (let i = 0; i < 8; i++)
        withKit("crater-rim", (o) => {
          o.position.set(cx, -0.25, cz);
          o.scale.set(14.4 / 13.5, 1, 14.4 / 13.5);
          o.rotation.y = (i * Math.PI) / 4;
          into.add(o);
        });
      withKit("wheel-hub", (o) => {
        o.position.set(cx, -0.66, cz);
        into.add(o);
      });
      withKit("rim-bell", (o) => {
        const a = Math.PI * 1.625;
        o.position.set(cx + Math.cos(a) * 14.4, 1.2, cz + Math.sin(a) * 14.4);
        o.rotation.y = Math.PI / 2 - a;
        into.add(o);
      });
    }
    if (th.wall === "house") {
      const wall = (x: number, y: number) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && b.tiles[y * W + x] === Tile.Wall && !snowSet.has(y * W + x) && !rampartSet.has(y * W + x) && !cragSet.has(y * W + x) && !built.has(y * W + x) && !ringSet.has(`${x - b.center.x},${y - b.center.y}`);
      const raise = (x: number, y: number, w: number, d: number) => {
          for (let yy = y; yy < y + d; yy++) for (let xx = x; xx < x + w; xx++) built.add(yy * W + xx);
          const house = makeBuilding(w, d, y * W + x);
          const hx = (this.worldX(b, x) + this.worldX(b, x + w - 1)) / 2, hz = (this.worldZ(b, y) + this.worldZ(b, y + d - 1)) / 2;
          house.position.set(hx, 0, hz);
          this.shrineGroup.add(house);
          if (town) {
            // A modelled house, turned to face whichever side has the most street along it.
            const walk = (xx: number, yy: number) => (b.passable(pt(xx, yy), Mover.Walker) ? 1 : 0);
            let s = 0, n = 0, e = 0, wst = 0;
            for (let k = 0; k < w; k++) { s += walk(x + k, y + d); n += walk(x + k, y - 1); }
            for (let k = 0; k < d; k++) { e += walk(x + w, y + k); wst += walk(x - 1, y + k); }
            const best = Math.max(s, n, e, wst);
            const turn = best === s ? 0 : best === e ? 1 : best === n ? 2 : 3;
            const seed = y * W + x, into = this.shrineGroup;
            const name = Math.min(w, d) <= 2 ? "shop" : (["house-a", "house-b", "house-c", "house-corner"] as const)[seed % 4]!;
            // The model's own footprint, front to back and side to side, before it is turned.
            const mw = 3, md = name === "shop" ? 2 : 3;
            const across = turn % 2 ? d : w, deep = turn % 2 ? w : d;
            withModel(`${town}/${name}`, (o) => {
              // Fit the model's real bounds (measured before it is turned) to the plot, a little inside it.
              const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
              o.position.set(hx, 0, hz);
              o.rotation.y = turn * (Math.PI / 2);
              const sx = (across * 1.0) / (size.x || mw), sz = (deep * 0.98) / (size.z || md);
              o.scale.set(sx, ((sx + sz) / 2) * (0.9 + ((seed * 7) % 10) * 0.025), sz);
              into.remove(house);
              into.add(o);
            });
          }
      };
      // A town lists its plots, so houses in a row stay separate houses; anything left over is merged.
      for (const [x, y, w, d] of shrine.plots) if (wall(x!, y!)) raise(x!, y!, w!, d!);
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          if (!wall(x, y)) continue;
          let w = 1, d = 1;
          while (w < 5 && wall(x + w, y)) w++;
          const rowFull = (yy: number) => Array.from({ length: w }, (_, k) => wall(x + k, yy)).every(Boolean);
          while (d < 5 && rowFull(y + d)) d++;
          raise(x, y, w, d);
        }
    }
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const t = b.tiles[y * W + x];
        const wx = this.worldX(b, x);
        const wz = this.worldZ(b, y);
        seed++;
        if (shrine.id === HUB.shrine) continue; // the hub's walls and furniture: hub-dress.ts
        if (shrine.id === CITY.shrine) continue; // the city's blocks, wall, posts and crates: city-dress.ts
        // The walls of a tidal island are its wrecked boat (addBeach).
        if (bars && (t === Tile.Wall || t === Tile.Rock)) continue;
        if (t === Tile.Wall && ringSet.has(`${x - b.center.x},${y - b.center.y}`)) continue;
        const hs = shrine.house;
        if (hs && x >= hs.x && x < hs.x + hs.w && y >= hs.y && y < hs.y + hs.h) continue;
        if (t === Tile.Wall && propAt.has(`${x},${y}`)) continue;
        if (t === Tile.Wall && (shrine.id === RUN5.shrine || shrine.id === RUN6.shrine)) continue;
        if (t === Tile.Wall && (shrine.id.startsWith("lowgrounds@") || shrine.id.startsWith("town@"))) continue; // Part 3's rough city: lowgrounds-dress.ts
        if (t === Tile.Wall && shrine.id.startsWith("daywalk-")) continue; // the wrecks: walk-ground.ts // the waystation's wall, the rubble and the milestone: wayside-ground.ts
        if (t === Tile.Wall && shrine.id === ROADWALK.shrine) continue; // the yard's walls, the wrecks and the hulks: roadwalk-ground.ts
        if ((t === Tile.Wall || t === Tile.Rock) && shrine.id === BORDER.shrine) continue; // the posts, the rubble and the ruin stubs: border-dress.ts
        // The fort draws every tile itself (bastion.ts).
        if (this.fort) continue;
        // The stags' wood plants its own thickets (stagWood.ts).
        if (this.stagWood && (t === Tile.Wall || isBush(b, y * W + x))) continue;
        // The lit circle's stones, tors and boulders are drawn by its own view.
        if ((t === Tile.Rock || t === Tile.Wall) && shrine.gimmicks.circle) continue;
        // The floe stands its own cut ice and steps (floeView.ts).
        if (floe && (t === Tile.Wall || t === Tile.Rock || t === Tile.Stair)) continue;
        // The castle builds its own walls, stairs, gates and yard (castleView.ts).
        if (shrine.gimmicks.castle && (t === Tile.Wall || t === Tile.Rock || t === Tile.Stair || t === Tile.Gate)) continue;
        // The geode grows its own crystals, and has its own slopes and mirrors (geodeView.ts).
        if (shrine.gimmicks.geode && (t === Tile.Wall || t === Tile.Rock || t === Tile.Stair || t === Tile.CrystalA || t === Tile.CrystalB)) continue;
        // The garden plants its own hedges, beds and trees (garden.ts).
        if (t === Tile.Rock && shrine.gimmicks.frostfire) continue; // its stones, trees and tents: brambleMere.ts
        if (t === Tile.Rock && (shrine.gimmicks.garden || this.glade)) continue; // (and the glade its stumps: gladeView.ts)
        if (t === Tile.Wall && built.has(y * W + x)) continue;
        // A hill village's walls are one drystone wall along the lanes (addVillage), not a prop a tile.
        if (t === Tile.Wall && fieldSet.size) continue;
        // A town's bazaar stalls stand where the rules have boulders (addVillage).
        if (t === Tile.Rock && fieldSet.size) continue;
        // A hedge maze's walls are one clipped hedge (addMaze).
        if (t === Tile.Wall && shrine.gimmicks.maze) continue;
        // Harvest Cross lays its own corn, plateaus and ramps from its kit (addHarvest).
        if (shrine.gimmicks.harvest && (t === Tile.Wall || t === Tile.Stair)) continue;
        if (th.observatory && (t === Tile.Wall || t === Tile.Rock || t === Tile.Stair)) continue;
        if (t === Tile.Wall && (gateTiles.has(y * W + x) || cragSet.has(y * W + x) || snowSet.has(y * W + x) || rampartSet.has(y * W + x) || fieldSet.has(y * W + x))) continue;
        if (th.quarry && (t === Tile.Wall || t === Tile.Rock)) {
          this.addQuarryPiece(b, x, y);
          continue;
        }
        if (t === Tile.Wall) this.addProp(th.wall, wx, wz, 2.8, 2.2, seed);
        else if (t === Tile.Rock && propAt.has(`${x},${y}`)) continue;
        // The trial court: its boulders and mirrors are the hall's own pieces (trial-dress.ts).
        else if ((t === Tile.Rock || t === Tile.CrystalA || t === Tile.CrystalB) && shrine.id === TRIAL.shrine) continue;
        else if (t === Tile.Rock) {
          // Deflector stones inside the archways can have their own look.
          const court = Math.max(Math.abs(x - b.center.x), Math.abs(y - b.center.y)) <= 4;
          if (drawnSky && th.lava) {
            // On the forge roads a boulder is a slag heap or a pile of rubble.
            const into = this.shrineGroup, s = seed;
            withKit(s % 2 ? "slag-heap-small" : "rubble", (o) => {
              o.position.set(wx, 0, wz);
              o.rotation.y = s * 1.7;
              o.scale.setScalar(s % 2 ? 0.75 : 0.6);
              into.add(o);
            });
          } else this.addProp(court && th.deflector ? th.deflector : th.boulder, wx, wz, court && th.deflector ? 1.3 : 0.9, 1.05, seed);
        } else if (t === Tile.Bloom) this.shrineGroup.add(makePetals(wx, wz, seed));
        else if (t === Tile.CrystalA || t === Tile.CrystalB) this.shrineGroup.add(makeMirror(wx, wz, t === Tile.CrystalA, th.crystal ?? "#e6c8ff"));
        else if (t === Tile.Vent) {
          const v = makeVent(wx, wz, shrine.id === TRIAL.shrine);
          this.shrineGroup.add(v.g);
          this.vents.push(v);
        } else if (t === Tile.Plate) {
          const pl = makePlate(wx, wz);
          this.shrineGroup.add(pl.g);
          this.plates.push({ glow: pl.glow, q: quarterOf(x - b.center.x, y - b.center.y), i: y * W + x });
        } else if (t === Tile.Stair) {
          // Stairs are two treads up to the high ground, which is drawn as one slab (addTerraces).
          const top = HIGH_Y / 2;
          if (forge) {
            // On the forge the way up is a scramble: boulders against the cliff, each a little higher than the last.
            let dx = 0, dy = 0;
            for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (b.tiles[(y + ey) * W + x + ex] === Tile.High) { dx = ex; dy = ey; break; }
            const h = (k: number) => { const s = Math.sin((x * 12.9898 + y * 78.233 + k * 37.7) ) * 43758.5453; return s - Math.floor(s); };
            const rocks: number[][] = [];
            const steps = [[-0.46, HIGH_Y * 0.24, 0.72], [-0.2, HIGH_Y * 0.45, 0.8], [0.08, HIGH_Y * 0.66, 0.86], [0.36, HIGH_Y * 0.86, 0.9]] as const;
            steps.forEach(([along, topY, size], k) => {
              const side = (h(k) - 0.5) * 0.3;
              rocks.push([wx + dx * along - dy * side, topY - size * 0.5, wz + dy * along + dx * side, size, 1.0, 0.25 + h(k + 5) * 0.5]);
              // Smaller rocks wedged either side, so it reads as a tumble and not a ladder.
              for (const s of [-1, 1]) rocks.push([wx + dx * (along + (h(k + 9 * s) - 0.5) * 0.2) - dy * s * (0.34 + h(k + s) * 0.14), topY * 0.6 - 0.12, wz + dy * (along + (h(k + 9 * s) - 0.5) * 0.2) + dx * s * (0.34 + h(k + s) * 0.14), 0.3 + h(k + 3 * s) * 0.2, 0.8, h(k + 7 * s) * 0.6]);
            });
            this.addRocks(this.shrineGroup, rocks, new THREE.Color("#4a4446"), new THREE.Color("#9a9092"));
            continue;
          }
          if (shrine.gimmicks.maze || th.quarry) {
            // In the maze (and the quarry) the way up is a flight of four stone steps over the two tiles between the lanes.
            let dx = 0, dy = 0, far = 0;
            // A quarry's stairs are cut into its ledge, with high ground at their sides too: the way up has the pit at its other end.
            if (th.quarry)
              for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
                const run = (s: number) => { let n = 1; while (n < 3 && b.tiles[(y + s * ey * n) * W + x + s * ex * n] === Tile.Stair) n++; return n; };
                const up = run(1), down = run(-1), end = (n: number) => b.tiles[(y + ey * n) * W + x + ex * n];
                if (!far && up + down === 3 && end(up) === Tile.High && end(-down) === Tile.Floor) (dx = ex), (dy = ey), (far = up);
              }
            for (const n of [1, 2])
              for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
                if (!far && b.tiles[(y + ey * n) * W + x + ex * n] === Tile.High && (n === 1 || b.tiles[(y + ey) * W + x + ex] === Tile.Stair)) (dx = ex), (dy = ey), (far = n);
            if (far) {
              mazeStone ??= { top: new THREE.MeshStandardMaterial({ map: tex("textures/floor-moss-hollow.webp", 1), color: "#d8d4c4", roughness: 0.85 }), side: new THREE.MeshStandardMaterial({ map: tex("textures/floor-moss-hollow.webp", 1), color: "#6f6a5c", roughness: 0.95 }) };
              if (th.quarry) quarryStone ??= { top: new THREE.MeshStandardMaterial({ map: tex("textures/ember-quarry-ledge.webp", 0.5), color: "#c99f78", roughness: 0.9 }), side: new THREE.MeshStandardMaterial({ map: tex("textures/ember-quarry-cut.webp", 0.5), color: "#ffe6d0", roughness: 0.95 }) };
              const stone = th.quarry ? quarryStone! : mazeStone;
              const mats = [stone.side, stone.side, stone.top, stone.side, stone.side, stone.side];
              const first = far === 2 ? 0 : 2;
              for (let k = 0; k < 2; k++) {
                const h = (HIGH_Y * (first + k + 1)) / 5, along = -0.25 + k * 0.5;
                const step = new THREE.Mesh(new THREE.BoxGeometry(dx ? 0.5 : 1, h, dy ? 0.5 : 1), mats);
                step.position.set(wx + dx * along, h / 2, wz + dy * along);
                // A worn lip of paler stone along the front of each tread.
                const lip = new THREE.Mesh(new THREE.BoxGeometry(dx ? 0.1 : 1.02, 0.05, dy ? 0.1 : 1.02), th.quarry ? (quarryLip ??= new THREE.MeshStandardMaterial({ color: "#ffe9c4", roughness: 0.8 })) : (mazeLip ??= new THREE.MeshStandardMaterial({ color: "#e4dfcc", roughness: 0.8 })));
                lip.position.set(wx + dx * (along - 0.22), h + 0.012, wz + dy * (along - 0.22));
                step.castShadow = step.receiveShadow = lip.receiveShadow = true;
                this.shrineGroup.add(step, lip);
              }
              this.slideY.set(y * W + x, (HIGH_Y * (first + 1.5)) / 5);
              continue;
            }
          }
          // A town's steps come from its kit (above).
          if (town) continue;
          const blk = new THREE.Mesh(new THREE.BoxGeometry(1, top, 1), stairMat);
          blk.position.set(wx, top / 2, wz);
          blk.castShadow = blk.receiveShadow = true;
          this.shrineGroup.add(blk);
          if (t === Tile.Stair) {
            // The upper tread sits against whichever side the high ground is on.
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
              if (b.tiles[(y + dy) * W + x + dx] !== Tile.High) continue;
              const tread = new THREE.Mesh(new THREE.BoxGeometry(dx ? 0.5 : 1, HIGH_Y / 2, dy ? 0.5 : 1), stairMat);
              tread.position.set(wx + dx * 0.25, HIGH_Y * 0.75, wz + dy * 0.25);
              tread.castShadow = tread.receiveShadow = true;
              this.shrineGroup.add(tread);
              break;
            }
          }
        } else if (t === Tile.Lamp) {
          const l = makeLamp(wx, wz);
          this.shrineGroup.add(l.g);
          this.lamps.push(l);
          if (fieldSet.size) {
            // The desert town has its own lamp post; its glass takes the same light as the plain one's.
            withModel(`${shrine.id}/lamp-post`, (o) => {
              for (const c of l.g.children) if (c !== l.halo) c.visible = false;
              l.halo.position.y = 2.25;
              o.traverse((n) => {
                const mesh = n as THREE.Mesh;
                if (mesh.isMesh && (n.name === "glass" || n.parent?.name === "glass")) mesh.material = l.glass;
              });
              l.g.add(o);
            });
          }
        } else if (town && t === Tile.Bridge) {
          // A town's fixed bridges are modelled set pieces (the shrine's dress), with the canal running on beneath.
        } else if (t === Tile.Bridge || t === Tile.Spoke || t === Tile.Glow) {
          // A footbridge's parapets run the way you walk it: across the water, so along x when the water is above and below.
          const wet = (xx: number, yy: number) => { const n = b.tiles[yy * W + xx]; return n === Tile.Water || n === Tile.Ice || n === Tile.Rime; };
          const alongX = !(wet(x, y - 1) || wet(x, y + 1)) || wet(x - 1, y) || wet(x + 1, y) ? !(wet(x - 1, y) || wet(x + 1, y)) : false;
          const br = makeBridgeSlab(wx, wz, t === Tile.Spoke, seed, !th.lava, alongX, t === Tile.Glow);
          this.shrineGroup.add(br.g);
          this.bridges.push({ slab: br.slab, ghost: br.ghost, i: y * W + x, spoke: t !== Tile.Bridge, lift: NaN });
        } else if (t === Tile.Glyph) this.shrineGroup.add(makeGlyph(wx, wz));
        else if (t === Tile.Gate) {
          const dx = x - b.center.x, dy = y - b.center.y;
          const gt = makeGate(wx, wz, Math.abs(dx) >= Math.abs(dy));
          this.shrineGroup.add(gt.g);
          this.gates.push({ grille: gt.grille, dx, dy, lift: 0 });
        }
      }
    this.boardSize.set(W, H);
    if (fieldSet.size) this.addVillage(b, shrine, g, fieldSet, th);
    if (shrine.gimmicks.maze) this.addMaze(b, shrine, g);
    if (shrine.gimmicks.harvest) this.addHarvest(b, shrine, g);
    if (this.bridges.length) this.bridgeLay = bridgeLayout(b);
    if (this.lamps.length) this.lampLay = lanternLayout(b);
    if (town) {
      // Each patch of lantern-bridge tiles is one modelled bridge, in place of its slabs once it has loaded.
      const seen = new Set<number>();
      for (let i = 0; i < b.tiles.length; i++) {
        if (b.tiles[i] !== Tile.Glow || seen.has(i)) continue;
        const tiles: number[] = [], stack = [i];
        seen.add(i);
        while (stack.length) {
          const k = stack.pop()!;
          tiles.push(k);
          for (const n of [k + 1, k - 1, k + W, k - W]) if (b.tiles[n] === Tile.Glow && !seen.has(n)) { seen.add(n); stack.push(n); }
        }
        const xs = tiles.map((k) => k % W), ys = tiles.map((k) => Math.floor(k / W));
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        // It runs the way you walk it: toward the ground at its ends, not the water at its sides.
        const ground = (x: number, y: number) => { const t = b.tiles[y * W + x]; return t === Tile.Floor || t === Tile.High || t === Tile.Lamp || t === Tile.Stair; };
        const my = (y0 + y1) >> 1, mx = (x0 + x1) >> 1;
        const alongX = ground(x0 - 1, my) || ground(x1 + 1, my) ? true : ground(mx, y0 - 1) || ground(mx, y1 + 1) ? false : x1 - x0 >= y1 - y0;
        const slabs = this.bridges.filter((br) => tiles.includes(br.i));
        const spans = this.glowSpans, into = this.shrineGroup;
        // The walk is the span of its tiles; the model keeps its own proportions (one scale all round), is
        // centred on that span, and stands with its feet on the quays, so both ends meet the banks at street level.
        const walk = (alongX ? x1 - x0 : y1 - y0) + 1, across = (alongX ? y1 - y0 : x1 - x0) + 1;
        withModel(`${town}/lantern-bridge`, (o) => {
          const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3());
          const k = Math.min((walk + 1.2) / (size.z || 5), (across + 0.5) / (size.x || 3));
          o.scale.multiplyScalar(k);
          o.rotation.y = alongX ? Math.PI / 2 : 0;
          const mid = box.getCenter(new THREE.Vector3()).multiplyScalar(k);
          if (alongX) mid.set(mid.z, mid.y, -mid.x);
          // Between raised banks the whole bridge stands a level up, so its deck meets them with no step.
          // (A model whose abutments run below its base stands on its base, not on their feet.)
          const up = b.level({ x: x0, y: y0 }) ? HIGH_Y : 0;
          o.position.set((this.worldX(b, x0) + this.worldX(b, x1)) / 2 - mid.x, (box.min.y < -0.3 ? 0 : -box.min.y * k) + up, (this.worldZ(b, y0) + this.worldZ(b, y1)) / 2 - mid.z);
          o.userData.baseY = o.position.y;
          into.add(o);
          addBridgeFeet(o, into);
          for (const br of slabs) if (br.slab.parent) br.slab.parent.visible = false;
          spans.push({ obj: o, tiles, lift: NaN });
        });
      }
    }
    if (this.lagoon) this.addBeach(b, g, this.lagoon, coast);
    for (const [kind, ice0] of [[Tile.Water, 0], [Tile.Ice, 1], [Tile.Rift, 2]] as const) {
      if (bars || floe) continue;
      if (kind === Tile.Rift && drawnSky) continue;
      // On a lava island the pools are lava, and run on under the bridges so a raised one leaves lava behind.
      const ice = kind === Tile.Water && th.lava ? 3 : kind === Tile.Water && town ? 4 : kind === Tile.Water && shrine.gimmicks.frostfire ? 5.2 : kind === Tile.Water && shrine.gimmicks.harvest?.isles ? 5 : ice0;
      // Run 5's stream is wayside-stream.ts's.
      if (shrine.id === RUN5.shrine || shrine.id === RUN6.shrine) continue;
      const mask = poolMask(b, kind, true);
      if (!mask) continue;
      // Where a town's water comes in: the northernmost water, at the water gate.
      const src = new THREE.Vector2(W / 2, H);
      if (ice === 4) {
        const top = b.tiles.findIndex((t) => t === Tile.Water);
        if (top >= 0) {
          const row = Math.floor(top / W), xs: number[] = [];
          for (let x = 0; x < W; x++) if (b.tiles[row * W + x] === Tile.Water) xs.push(x);
          src.set(xs.reduce((a, c) => a + c, 0) / xs.length + 0.5, H - row - 0.5);
        }
      }
      // Cut into a grid: one pair of board-sized triangles can be dropped whole by a renderer when the camera is close.
      const plane = new THREE.PlaneGeometry(W, H, Math.ceil(W / 16), Math.ceil(H / 16));
      plane.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(
        plane,
        new THREE.ShaderMaterial({
          vertexShader: UV_VS,
          fragmentShader: WATER_FS,
          uniforms: { uTime: waterU, uMask: { value: mask }, uSize: { value: new THREE.Vector2(W, H) }, uIce: { value: this.glade ? 7 : ice && shrine.glass ? 6 : ice }, uDull: shrine.id === ROADWALK.shrine ? { value: ROADWALK_LOOK.water } : WATER_DULL, uShift: this.poolShift, uSrc: { value: src } },
          transparent: true,
          depthWrite: false,
          // On a big board the camera stands far back and the pool, a hair above the floor, can lose the depth test to it.
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -8,
        }),
      );
      m.position.y = 0.025 + Math.min(ice0, 1) * 0.005;
      this.poolMats.set(kind, m.material as THREE.ShaderMaterial);
      g.add(m);
    }

    // (The glade's gateposts are woven willow: gladeView.ts.)
    for (const r of this.glade ? [] : shrine.rings) g.add(this.makeArches(b, r, th, wallTex));
    if (th.quarry) {
      // The fire's pillar: a column of rock standing up out of the chasm.
      const column = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.1, 16, 9, 6), new THREE.MeshStandardMaterial({ map: tex("textures/ember-quarry-cut.webp", 1), color: "#d8b8a4", roughness: 1, flatShading: true }));
      column.position.set(this.worldX(b, b.center.x), -8.05, this.worldZ(b, b.center.y));
      g.add(column);
    }
    const blow = shrine.gimmicks.blowholes;
    if (blow) {
      this.blowholes = new Blowholes(g, blowholesOf(shrine), blow.every, blow.warn, (x, y) => new THREE.Vector3(this.worldX(b, x), this.groundY(b, x, y), this.worldZ(b, y)));
      this.blowholes.dress((use) => withModel("ember-quarry/vent", use));
    }
    if (shrine.gimmicks.circle) {
      this.circle = new LitCircleView(shrine, this.low, (x) => this.worldX(b, x), (y) => this.worldZ(b, y), withModel);
      g.add(this.circle.root);
    }
    if (shrine.gimmicks.garden) {
      this.garden = new GardenView(shrine, this.low, (x) => this.worldX(b, x), (y) => this.worldZ(b, y), ring, withModel);
      g.add(this.garden.root);
    }
    if (shrine.gimmicks.frostfire) {
      this.mere = new BrambleMere(shrine, this.low, (x) => this.worldX(b, x), (y) => this.worldZ(b, y), glowSprite, withModel, floorTex);
      g.add(this.mere.root);
    }
    if (shrine.hearths.length && !shrine.gimmicks.harvest) {
      // Bonfire hearths: a low round dais of stone with a ring of kerb stones and a bed of cold ash.
      const stone = new THREE.MeshStandardMaterial({ map: floorTex, color: "#b0a49a", roughness: 0.85 });
      const ash = new THREE.MeshStandardMaterial({ color: "#3a2a24", emissive: "#5a1a08", emissiveIntensity: 0.6, roughness: 1 });
      shrine.hearths.forEach((p, i) => {
        const x = this.worldX(b, p.x), z = this.worldZ(b, p.y), up = this.groundY(b, p.x, p.y);
        const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.45, 0.12, 48), stone);
        dais.position.set(x, up + 0.06, z);
        dais.receiveShadow = true;
        g.add(dais);
        const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.16, 24), ash);
        bed.position.set(x, up + 0.1, z);
        g.add(bed);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 + i;
          const kerb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), stone);
          kerb.position.set(x + Math.cos(a) * 0.95, up + 0.16, z + Math.sin(a) * 0.95);
          kerb.castShadow = true;
          g.add(kerb);
        }
      });
    }
    if (th.observatory) {
      this.observatory = new ObservatoryView(b, shrine.gimmicks.sundial!, this.low, this.ledged!, tex, withModel);
      g.add(this.observatory.root);
      // People and wisps climb a flight by its treads and step down into the dial.
      b.tiles.forEach((t, i) => {
        if (t === Tile.Low || t === Tile.Brazier) this.slideY.set(i, DIAL_Y);
        if (t !== Tile.Stair) return;
        const foot = [1, -1, W, -W].every((d) => b.tiles[i + d] !== Tile.High || b.tiles[i - d] !== Tile.Stair);
        this.slideY.set(i, TERRACE_Y * (foot ? 0.34 : 0.84));
      });
    } else if (shrine.gimmicks?.sundial) {
      // The dial's hour marks: a bronze peg where each of the eight shadow lines begins.
      const bronze = new THREE.MeshStandardMaterial({ color: "#b8863a", metalness: 0.6, roughness: 0.35, emissive: "#3a2008" });
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 12), bronze);
        peg.position.set(this.worldX(b, b.center.x) + Math.cos(a) * (SUNDIAL_FROM - 0.8), 0.25, this.worldZ(b, b.center.y) + Math.sin(a) * (SUNDIAL_FROM - 0.8));
        peg.castShadow = true;
        g.add(peg);
      }
    }

    // The brazier dais: stepped stone circles, the brazier model, fire, a pillar of light.
    const c = b.center;
    const cx = this.worldX(b, c.x);
    const cz = this.worldZ(b, c.y);
    // The height of the ground at the middle: 0 on a level map, the top tier on Lighthouse Point. The fire and its light stand on it.
    const lift = th.observatory ? 0 : this.groundY(b, c.x, c.y);
    // Run 5: the old waystation hearth is the same worn stone as its paving.
    const wayStone = shrine.id === RUN5.shrine || shrine.id === RUN6.shrine;
    const daisMat = new THREE.MeshStandardMaterial(shrine.gimmicks.castle ? { map: tex("textures/castle-walk.webp", 1), color: "#cdb68c", roughness: 0.9 } : { map: wayStone ? waysideStoneMap() : floorTex, color: wayStone ? "#cfc5b3" : "#9a8f9c", roughness: 0.85 });
    if (wayStone) duskify(daisMat);
    // A landing's slip (run 9) has no brazier: none of this is seen there.
    const hearth: THREE.Object3D[] = [];
    // (Harvest Cross has no stone at its heart: a festival bonfire stands on the bare earth, laid by addHarvest. The geode has its own.)
    for (const [r, h] of shrine.gimmicks.harvest || shrine.gimmicks.geode || this.glade || th.observatory ? [] : ([[2.4, 0.18], [1.9, 0.36]] as const)) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.1, h, 72), daisMat);
      d.position.set(cx, h / 2, cz);
      d.receiveShadow = d.castShadow = true;
      g.add(d);
      hearth.push(d);
    }
    this.brazierSlot = new THREE.Group();
    this.brazierSlot.position.set(cx, 0.36, cz);
    g.add(this.brazierSlot);
    this.brazierSlot.visible = !shrine.gimmicks.harvest;
    this.refreshBrazier();
    const fire = particles(this.low ? 140 : 260, "#ffb347", "#ff3a10", 0.8, 2.4, 0.4, 0.75);
    this.fireAt.set(cx, 0, cz);
    fire.position.set(cx, lift + (lift ? 0.5 : 2.3), cz);
    this.timeUniforms.push((fire.material as THREE.ShaderMaterial).uniforms.uTime as { value: number });
    g.add(fire);
    const embers = particles(this.low ? 60 : 140, "#ffb060", "#ff5020", 0.35, 14, 2.2, 1.2);
    embers.position.set(cx, lift + (lift ? 0.7 : 2.3), cz);
    const eu = (embers.material as THREE.ShaderMaterial).uniforms.uTime as { value: number };
    const slow = { get value() { return eu.value; }, set value(v: number) { eu.value = v * 0.35; } };
    this.timeUniforms.push(slow);
    g.add(embers);
    // (Under the lighthouse the fire is low between the legs, seen through them: a broad bright glow marks it from across the tier.)
    const fireGlow = lift ? glowSprite("#ff8a30", 5.2, 0.55) : glowSprite("#ff7a20", 2.6, 0.3);
    fireGlow.position.set(cx, lift + (lift ? 1.3 : 3.0), cz);
    g.add(fireGlow);
    this.brazierFlames = [fire, embers, fireGlow];
    const pillarU = { value: 0 };
    this.timeUniforms.push(pillarU);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.8, 26, 24, 1, true),
      new THREE.ShaderMaterial({
        vertexShader: UV_VS,
        fragmentShader: PILLAR_FS,
        uniforms: { uTime: pillarU, uColor: { value: new THREE.Color("#ffb25a") } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    pillar.position.set(cx, lift + 14.5, cz);
    g.add(pillar);
    this.fireParts = { fire, embers, glow: fireGlow, pillar };
    this.brazierLight.position.set(cx, lift + (lift ? 1.8 : 4.2), cz);
    // The crew's camp has no brazier at all.
    if (shrine.landing || shrine.noHearth) for (const o of [...hearth, this.brazierSlot, fire, embers, fireGlow, pillar]) o.visible = false;

    // The banking rim: a glowing square of runes 5x5 around the centre.
    const s = 2.5;
    const pts = [
      [-s, -s], [s, -s], [s, -s], [s, s], [s, s], [-s, s], [-s, s], [-s, -s],
    ].map(([px, pz]) => new THREE.Vector3(cx + px!, (th.observatory ? DIAL_Y : lift) + 0.03, cz + pz!));
    this.rim = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: "#ffcf8a", transparent: true, opacity: 0.8 }),
    );
    // (Where rivers run into a round pool, the pool marks it, and a square would show through its shore.)
    const pooled = !!this.sluice;
    this.rim.visible = !pooled && !this.isPlace && !shrine.noHearth;
    g.add(this.rim);
    const rimFill = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 5),
      new THREE.MeshBasicMaterial({ color: "#ff9a3a", transparent: true, opacity: 0.08, depthWrite: false }),
    );
    rimFill.rotation.x = -Math.PI / 2;
    rimFill.visible = !pooled && !shrine.noHearth;
    rimFill.position.set(cx, lift + 0.025, cz);
    g.add(rimFill);
  }

  /**
   * One ring of archways round the brazier, drawn from the same pillar tiles the engine uses:
   * a pillar on each, a lintel joining neighbours along a side, and an arch over every gap of
   * 1 to 3 tiles between two pillars. A pillar standing alone is drawn taller, as an obelisk.
   */
  /**
   * What stands on a tidal island's beach: a wrecked boat on each patch of wall, sea rocks where the rules have
   * boulders, and palms, bushes, dune grass and driftwood on the dunes past the last tile, where nobody walks.
   */
  private addBeach(b: Board, g: THREE.Group, lagoon: Lagoon, coast: (a: number) => number) {
    const W = b.width, c = b.center;
    const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    const put = (name: string, x: number, z: number, yaw: number, size: number, lean = 0) =>
      withModel(name.includes("/") ? name : `lighthouse-point/island/${name}`, (o) => {
        o.position.set(x, lagoon.height(x, z) - 0.06, z);
        o.rotation.set(0, yaw, lean);
        // The rocks and palms were made for a night map: dry stone and sunlit leaves here.
        const stone = name.startsWith("shore-rock");
        if (stone || name.startsWith("palm"))
          o.traverse((n) => {
            const mesh = n as THREE.Mesh;
            if (!mesh.isMesh) return;
            const pale = (mesh.material as THREE.MeshStandardMaterial).clone();
            if (stone) {
              pale.map = pale.normalMap = pale.aoMap = pale.metalnessMap = pale.roughnessMap = null;
              pale.color.set("#a59d8f");
              pale.vertexColors = false;
              pale.flatShading = true;
            } else {
              pale.color.setRGB(2, 2.5, 1.6);
              pale.emissive.set("#1c3a10");
            }
            pale.metalness = 0;
            pale.roughness = 1;
            mesh.material = pale;
          });
        if (name.startsWith("tidepool-tide/"))
          o.traverse((n) => {
            const mesh = n as THREE.Mesh;
            if (!mesh.isMesh) return;
            const sunlit = (mesh.material as THREE.MeshStandardMaterial).clone();
            sunlit.color.setScalar(1.7);
            mesh.material = sunlit;
          });
        o.scale.setScalar(size);
        g.add(o);
      });
    const seen = new Set<number>();
    b.tiles.forEach((t, i) => {
      const x = i % W, y = Math.floor(i / W);
      if (t === Tile.Rock) put(x < c.x ? "shore-rock-b" : "shore-rock-a", this.worldX(b, x), this.worldZ(b, y), hash(x, y) * 6.28, x < c.x ? 0.75 : 1.1);
      if (t !== Tile.Wall || seen.has(i)) return;
      const patch = [i];
      seen.add(i);
      for (const k of patch) for (const n of [k + 1, k - 1, k + W, k - W]) if (b.tiles[n] === Tile.Wall && !seen.has(n)) (seen.add(n), patch.push(n));
      // A few tiles of wall are tall rocks, too high for a staff to reach over; a boat takes six.
      if (patch.length < 6) {
        for (const k of patch) {
          const rx = k % W, ry = Math.floor(k / W);
          put(hash(rx, ry) < 0.5 ? "shore-rock-a" : "shore-rock-b", this.worldX(b, rx), this.worldZ(b, ry), hash(ry, rx) * 6.28, 1.15);
        }
        return;
      }
      const mx = patch.reduce((s, k) => s + (k % W), 0) / patch.length, my = patch.reduce((s, k) => s + Math.floor(k / W), 0) / patch.length;
      // A boat with its back broken: both halves share the whole boat's middle, pulled apart and settled their own ways.
      // Lying along the shore, its keel to the lagoon: a quarter turn for each side of the island, north, east, south, west.
      const tall = new Set(patch.map((k) => k % W)).size < new Set(patch.map((k) => Math.floor(k / W))).size;
      const side = tall ? (mx > c.x ? 1 : 3) : my < c.y ? 0 : 2;
      const at = this.worldX(b, mx), up = this.worldZ(b, my), yaw = 0.12 - (side * Math.PI) / 2;
      put("tidepool-tide/boat-bow", at + Math.cos(yaw) * 0.12, up - Math.sin(yaw) * 0.12, yaw - 0.14, 0.86, -0.1);
      put("tidepool-tide/boat-stern", at - Math.cos(yaw) * 0.12, up + Math.sin(yaw) * 0.12, yaw + 0.1, 0.86, 0.06);
    });
    // Marker posts whose white bands show how high the water stands, and rock pools' stones, in water nobody can stand on.
    const big = W > 45, sides = big ? 4 : 2;
    for (let k = 0; k < sides; k++) {
      const turn = (k / sides) * Math.PI * 2, cos = Math.round(Math.cos(turn)), sin = Math.round(Math.sin(turn));
      const wet = (name: string, x: number, z: number, yaw: number, size: number, lean = 0) => {
        const px = x * cos - z * sin, pz = x * sin + z * cos;
        if (b.tile({ x: Math.round(c.x + px), y: Math.round(c.y + pz) }) === Tile.Water) put(`tidepool-tide/${name}`, px, pz, yaw - turn, size, lean);
      };
      if (big) {
        wet("tide-post", -9, -3, 1, 0.9, 0.06);
        wet("tide-post", -7, 4, 3, 0.8, -0.05);
        wet("pool-rock", -10, 3.6, 2, 0.75);
        wet("pool-rock", -12.6, -13.3, 4, 0.8);
      } else {
        wet("tide-post", -9, -3, 1, 0.9, 0.06);
        wet("tide-post", 6, -4, 3, 0.8, -0.05);
        wet("pool-rock", -4.6, -6, 2, 0.75);
      }
      for (const near of big ? [0.35, 1.05] : [0.55, 1.9, 2.75]) {
        const a = near + turn, out = coast(a) + duneWidth(a) + 1.6, x = Math.cos(a) * out, z = Math.sin(a) * out;
        if (lagoon.height(x, z) > -0.9) put("tidepool-tide/pool-rock", x, z, near * 5, 1.1 + 0.3 * Math.sin(near * 9));
      }
    }
    // Palms in loose groves, tall behind the play and only young ones and low plants on the camera's side of it.
    const N = big ? 72 : 46;
    for (let k = 0; k < N; k++) {
      const a = ((k + hash(k, 1) * 0.8) / N) * Math.PI * 2, r = hash(k, 2), out = coast(a) + 0.7 + hash(k, 3) * 1.2;
      const x = Math.cos(a) * out, z = Math.sin(a) * out, near = Math.sin(a) > 0.35, turn = hash(k, 4) * 6.28;
      // Nothing grows in the creeks.
      if (lagoon.height(x, z) < 0) continue;
      if (r < 0.4) put(near ? "palm-young" : r < 0.2 ? "palm-b" : "palm-a", x, z, turn, near ? 0.9 : 0.85 + hash(k, 5) * 0.4);
      else if (r < 0.62) put(["jungle-bush-a", "jungle-bush-b", "jungle-bush-c"][k % 3]!, x, z, turn, 0.55 + hash(k, 5) * 0.3);
      else if (r < 0.8) put(k % 2 ? "shore-rock-a" : "shore-rock-b", x, z, turn, 0.8 + hash(k, 5) * 0.8);
      else if (r < 0.9) put(k % 2 ? "driftwood-a" : "driftwood-b", x, z, turn, 0.9);
      else put("shells", x, z, turn, 1.4);
    }
    // Dune grass: tufts of a few bent blades, thick along the crest of the dunes.
    const blade: number[] = [], want = (this.low ? 260 : 620) * (big ? 1.5 : 1);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.28 + hash(k, 9), r = 0.05 + hash(k, 8) * 0.05, h = 0.3 + hash(k, 7) * 0.25, cx = Math.cos(a), cz = Math.sin(a), w = 0.028;
      const base = [cx * r, 0, cz * r], tip = [cx * (r + 0.16), h, cz * (r + 0.16)];
      blade.push(base[0]! - cz * w, 0, base[2]! + cx * w, base[0]! + cz * w, 0, base[2]! - cx * w, tip[0]!, tip[1]!, tip[2]!);
    }
    const tuft = new THREE.BufferGeometry();
    tuft.setAttribute("position", new THREE.Float32BufferAttribute(blade, 3));
    const grass = new THREE.InstancedMesh(tuft, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), want);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
    for (let k = 0; k < want; k++) {
      // In drifts: a clump's place first, then the tuft's own near it.
      const clump = Math.floor(k / 9), a = hash(clump, 11) * 6.28 + (hash(k, 12) - 0.5) * 0.16, out = coast(a) + 0.35 + hash(clump, 13) * 1.3 + (hash(k, 14) - 0.5) * 0.9;
      const x = Math.cos(a) * out, z = Math.sin(a) * out, size = lagoon.height(x, z) < 0 ? 0 : 0.8 + hash(k, 15) * 0.8;
      grass.setMatrixAt(k, m.compose(new THREE.Vector3(x, lagoon.height(x, z) - 0.03, z), q.setFromAxisAngle(up, hash(k, 16) * 6.28), new THREE.Vector3(size, size, size)));
      grass.setColorAt(k, tint.set("#7f9150").lerp(new THREE.Color("#c2b06a"), hash(k, 17)));
    }
    g.add(grass);
  }

  /** Scraps of moss flung up off a tuft that's being torn at. */
  private shedMoss(rig: THREE.Group, time: number, n: number) {
    const mat = ((rig.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const obj = new THREE.Mesh(MOSS_BIT_GEO, mat);
      obj.position.set(rig.position.x, 0.3, rig.position.z);
      this.shrineGroup.add(obj);
      this.mossBits.push({ obj, v: new THREE.Vector3(Math.cos(a) * 0.04, 0.08 + Math.random() * 0.05, Math.sin(a) * 0.04), born: time });
    }
  }

  private makeArches(b: Board, ring: Ring, th: Theme, wallTex: THREE.Texture) {
    const g = new THREE.Group();
    const R = ring.radius;
    const cx = this.worldX(b, b.center.x), cz = this.worldZ(b, b.center.y);
    const stone = new THREE.MeshStandardMaterial({ map: wallTex, color: th.arch ? new THREE.Color(th.arch) : new THREE.Color(th.rock).lerp(new THREE.Color("#f2ebde"), 0.6), roughness: 0.8 });
    const rune = new THREE.MeshStandardMaterial({ color: "#ffd9a0", emissive: "#ff9a3a", emissiveIntensity: 1.6 });
    const H = 1.7;
    const walls = new Set(ringWalls(ring).map((p) => `${p.x},${p.y}`));
    const isWall = (x: number, y: number) => walls.has(`${x},${y}`);
    const add = (m: THREE.Mesh) => {
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const pillarGeo = new THREE.BoxGeometry(0.62, 1, 0.62);
    const capGeo = new THREE.BoxGeometry(0.82, 0.18, 0.82);
    const baseGeo = new THREE.BoxGeometry(0.8, 0.2, 0.8);
    for (const key of walls) {
      const [x, y] = key.split(",").map(Number) as [number, number];
      let near = 0;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (isWall(x + ox, y + oy)) near++;
      const lone = near === 0;
      const h = lone ? H * 1.5 : Math.abs(x) === R && Math.abs(y) === R ? H * 1.15 : H;
      const w = lone ? 1.2 : 1;
      const px = cx + x, pz = cz + y;
      const p = add(new THREE.Mesh(pillarGeo, stone));
      p.scale.set(w, h, w);
      p.position.set(px, h / 2, pz);
      add(new THREE.Mesh(baseGeo, stone)).position.set(px, 0.1, pz);
      const cap = add(new THREE.Mesh(capGeo, stone));
      cap.position.set(px, h + 0.09, pz);
      cap.scale.set(w, 1, w);
      if (th.crown && near <= 1) {
        const c = th.crown(x * 7 + y * 3 + 50);
        c.position.set(px, h + 0.55, pz);
        g.add(c);
      } else if (lone) {
        const r = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.22), rune));
        r.position.set(px, h + 0.45, pz);
        r.castShadow = false;
      }
    }
    // Walk each side: lintels between neighbouring pillars, arches over short gaps.
    for (let k = 0; k < 4; k++) {
      const turn = (t: number): [number, number] => {
        let x = t, y = -R;
        for (let i = 0; i < k; i++) [x, y] = [-y, x];
        return [x, y];
      };
      let last: number | null = null;
      for (let t = -R; t <= R; t++) {
        const [x, y] = turn(t);
        if (!isWall(x, y)) continue;
        if (last !== null) {
          const gap = t - last - 1;
          const [x0, y0] = turn(last);
          const mx = cx + (x0 + x) / 2, mz = cz + (y0 + y) / 2;
          const along = x0 !== x;
          if (gap === 0) {
            const lintel = add(new THREE.Mesh(new THREE.BoxGeometry(along ? 1.7 : 0.5, 0.3, along ? 0.5 : 1.7), stone));
            lintel.position.set(mx, H + 0.3, mz);
          } else if (gap <= 3) {
            const span = (gap + 1) / 2;
            const arch = add(new THREE.Mesh(new THREE.TorusGeometry(span, 0.26, 10, 28, Math.PI), stone));
            arch.position.set(mx, H + 0.18, mz);
            arch.scale.set(1, Math.min(1, 1.1 / span + 0.2), 1.6);
            arch.rotation.y = along ? 0 : Math.PI / 2;
            if (gap >= 2) {
              const key = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.2), rune));
              key.position.set(mx, H + 0.18 + span * arch.scale.y, mz);
              key.castShadow = false;
            }
          }
        }
        last = t;
      }
    }
    return g;
  }

  /** Thin ice: cracks on tiles that have been stepped on, and open water where a tile has broken. */
  private drawThinIce(b: Board, ice: number[]) {
    const key = ice.join(",");
    if (key === this.iceKey) return;
    const brokenKey = (s: number[]) => s.filter((_, k) => k % 2 === 0 && s[k + 1] === -1).join(",");
    const remask = brokenKey(ice) !== brokenKey(this.iceKey ? this.iceKey.split(",").map(Number) : []);
    this.iceKey = key;
    const live = new Set<number>();
    const tiles = remask ? b.tiles.slice() : null;
    for (let k = 0; k < ice.length; k += 2) {
      const i = ice[k]!, n = ice[k + 1]!;
      if (n < 0) {
        if (tiles) tiles[i] = Tile.Water;
        continue;
      }
      live.add(i);
      let c = this.cracks.get(i);
      if (!c) {
        c = new THREE.LineSegments(CRACK_GEO, new THREE.LineBasicMaterial({ color: "#1a4a78", transparent: true, depthWrite: false }));
        c.position.set(this.worldX(b, i % b.width), 0.045, this.worldZ(b, Math.floor(i / b.width)));
        c.rotation.y = (i % 4) * (Math.PI / 2);
        c.renderOrder = 4;
        this.shrineGroup.add(c);
        this.cracks.set(i, c);
      }
      (c.material as THREE.LineBasicMaterial).opacity = Math.min(1, n / THIN_ICE.steps);
      c.scale.setScalar(0.7 + 0.3 * Math.min(1, n / THIN_ICE.steps));
    }
    for (const [i, c] of this.cracks)
      if (!live.has(i)) {
        this.shrineGroup.remove(c);
        this.cracks.delete(i);
      }
    if (tiles) {
      const patched = new Board(b.width, b.height, tiles);
      for (const kind of [Tile.Water, Tile.Ice]) {
        const mat = this.poolMats.get(kind);
        const mask = mat && poolMask(patched, kind, true);
        if (!mat || !mask) continue;
        (mat.uniforms.uMask!.value as THREE.Texture).dispose();
        mat.uniforms.uMask!.value = mask;
      }
    }
  }

  /**
   * Lays a band (see bandGeometry) on the ground round a tile position, from r0 to r1 tiles out, following the
   * rise and fall of the land. A flat ring was cut in half by any hillside it lay against (seen on Harvest Cross).
   */
  private drapeBand(mesh: THREE.Mesh, b: Board, cx: number, cy: number, r0: number, r1: number, lift: number) {
    const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute, n = pos.count / 2 - 1;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      for (let k = 0; k < 2; k++) {
        const r = k ? r1 : r0, x = cx + c * r, y = cy + s * r;
        pos.setXYZ(i * 2 + k, this.worldX(b, x), this.groundY(b, x, y) + lift, this.worldZ(b, y));
      }
    }
    pos.needsUpdate = true;
  }

  /** How high the ground stands at a (fractional) tile position: high ground is a step up, stairs half of one. */
  /** The height of something a blowhole has thrown, `t` of the way through this tick. */
  private flightY(b: Board, o: { x: number; y: number; px: number; py: number; fly?: [number, number] }, t: number) {
    const [k, of] = o.fly!, along = (k + t) / of;
    // It leaves from the outer ledge and comes down on the floor, so the ground under it falls away evenly on the way.
    const a = k === 0 ? this.groundY(b, o.px, o.py) : HIGH_Y, z = k === of - 1 ? this.groundY(b, o.x, o.y) : 0;
    return a + (z - a) * along + flyLift(along);
  }

  /** How high something flying at a spot must be lifted to clear what stands there: high ground, walls, boulders and crystals. */
  private clearY(b: Board, x: number, y: number) {
    const h = (tx: number, ty: number) => {
      const t = b.tile({ x: tx, y: ty });
      return t === Tile.Wall || t === Tile.Hedge ? 1.9 : t === Tile.CrystalA || t === Tile.CrystalB ? 1.5 : t === Tile.Rock ? 0.6 : 0;
    };
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    return this.groundY(b, x, y) + (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy;
  }

  /** The fort's slabs: a corner stays down for a while after the last foot leaves its slab, and while anything is in the gap. */
  private drawFort(b: Board, st: DrawState, time: number, dt: number) {
    const { snap } = st, c = b.center, hold = this.gimmicks.plateHold ?? 0;
    const trod = platesHeld(b, snap.players.map((p) => ({ pos: { x: p.x, y: p.y } })));
    // (A new round starts the count again.)
    for (const [q, until] of this.fortOpen) if (until < snap.tick || until > snap.tick + hold) this.fortOpen.delete(q);
    for (const q of trod) this.fortOpen.set(q, snap.tick + hold);
    const held = new Set(this.fortOpen.keys()), open = new Set(held);
    for (const o of [...snap.players, ...snap.wisps]) if (b.tile({ x: o.x, y: o.y }) === Tile.Gate) open.add(quarterOf(o.x - c.x, o.y - c.y));
    this.fort!.arches(held, (x, y) => [...snap.players, ...snap.wisps].some((o) => o.x === c.x + x && o.y === c.y + y), time, dt);
    this.fort!.update(open, trod, time, dt);
  }

  private groundY(b: Board, x: number, y: number) {
    const h = (tx: number, ty: number) => {
      const t = b.tiles[ty * b.width + tx];
      if (this.ledged?.has(ty * b.width + tx)) return HIGH_Y;
      const own = this.slideY.get(ty * b.width + tx);
      if (own !== undefined) return own;
      // A bridge deck that lands on high ground stands at its height.
      if (t === Tile.Glow) return b.level({ x: tx, y: ty }) ? HIGH_Y : 0;
      return t === Tile.High ? HIGH_Y : t === Tile.Stair ? HIGH_Y / 2 : 0;
    };
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    return (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy;
  }

  /**
   * High ground as one piece: a slab whose edge is traced smoothly through the tiles, a battered
   * retaining wall down to the floor, and a band of paler capstones round the lip, so it reads as
   * built up from the ground and not as stacked blocks.
   */
  private addTerraces(b: Board, g: THREE.Group, forge: boolean, grassy = false, snowy = false, sandstone = false, quarry = false, turf: THREE.Texture | null = null, capColor = "#a59c8e") {
    const W = b.width, H = b.height, R = 2;
    const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? b.tiles[y * W + x] : undefined);
    // In the town a house that stands in a corner of a court, or beside a flight of steps, is built on
    // the court: the slab runs under it, square, instead of notching in round the house.
    const built = (x: number, y: number) => {
      if (!snowy || at(x, y) !== Tile.Wall) return false;
      // (Not a quay wall: that stands in the canal's edge, below the court.)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (at(x + dx, y + dy) === Tile.Water || at(x + dx, y + dy) === Tile.Glow) return false;
      let hi = 0, head = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (at(x + dx, y + dy) === Tile.High) hi++;
        // At the head of a flight: a step below it, and high ground beside it that the same flight climbs to.
        else if (at(x + dx, y + dy) === Tile.Stair)
          for (const s of [1, -1]) if (at(x + dy * s, y + dx * s) === Tile.High && at(x + dy * s + dx, y + dx * s + dy) === Tile.Stair) head = true;
      }
      return hi >= 2 || head;
    };
    const isHigh = (x: number, y: number) => (at(x, y) === Tile.High || built(x, y) || this.ledged?.has(y * W + x) ? 1 : 0);
    // High ground beside a flight of steps is drawn square, to the tile, so the flight fills its gap
    // exactly: the slab's rounded corner would otherwise poke out past the steps' cheeks.
    const flank = (x: number, y: number) =>
      (snowy || sandstone) && isHigh(x, y) === 1 && (at(x + 1, y) === Tile.Stair || at(x - 1, y) === Tile.Stair || at(x, y + 1) === Tile.Stair || at(x, y - 1) === Tile.Stair);
    const f = (gx: number, gy: number) => {
      const tx = gx / R - 0.5, ty = gy / R - 0.5;
      const x0 = Math.floor(tx), y0 = Math.floor(ty), fx = tx - x0, fy = ty - y0;
      return (isHigh(x0, y0) * (1 - fx) + isHigh(x0 + 1, y0) * fx) * (1 - fy) + (isHigh(x0, y0 + 1) * (1 - fx) + isHigh(x0 + 1, y0 + 1) * fx) * fy - 0.5;
    };
    const wx0 = this.worldX(b, 0) - 0.5, wz0 = this.worldZ(b, 0) - 0.5;
    const top: number[] = [], topUv: number[] = [], wall: number[] = [], wallUv: number[] = [], wallCol: number[] = [], cap: number[] = [];
    const hash = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const pool = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H && b.tiles[y * W + x] === Tile.Water ? 1 : 0);
    const glow = new THREE.Color("#7a2408");
    const seam: number[] = [], rocks: number[][] = [];
    const dark = new THREE.Color(forge ? "#2a2526" : snowy ? "#4c4e56" : quarry ? "#b09a8c" : "#5c5546"), mid = new THREE.Color(forge ? "#8f888a" : snowy ? "#8b8e98" : quarry ? "#fff4ea" : "#8a8068");
    type V = { x: number; z: number; cross: boolean };
    for (let cy = 0; cy < H * R; cy++)
      for (let cx = 0; cx < W * R; cx++) {
        const cs = [[cx, cy], [cx + 1, cy], [cx + 1, cy + 1], [cx, cy + 1]] as const;
        const val = cs.map(([x, y]) => f(x, y));
        if (val.every((q) => q < 0)) continue;
        // The slab stops dead at a flight of steps: its rounded inner corners would lie over the treads.
        if ((snowy || sandstone) && at(Math.floor(cx / R), Math.floor(cy / R)) === Tile.Stair) continue;
        const poly: V[] = [];
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4, a = val[i]!, c = val[j]!;
          if (a >= 0) poly.push({ x: wx0 + cs[i]![0] / R, z: wz0 + cs[i]![1] / R, cross: false });
          if (a >= 0 !== c >= 0) {
            const t = a / (a - c);
            poly.push({ x: wx0 + (cs[i]![0] + (cs[j]![0] - cs[i]![0]) * t) / R, z: wz0 + (cs[i]![1] + (cs[j]![1] - cs[i]![1]) * t) / R, cross: true });
          }
        }
        for (let i = 1; i + 1 < poly.length; i++)
          for (const p of [poly[0]!, poly[i]!, poly[i + 1]!]) {
            top.push(p.x, HIGH_Y, p.z);
            topUv.push(p.x * 0.2, p.z * 0.2);
          }
        for (let i = 0; i < poly.length; i++) {
          const p = poly[i]!, q = poly[(i + 1) % poly.length]!;
          if (!p.cross || !q.cross) continue;
          // The lip between two crossings: a wall below it, leaning out, and capstones just inside it.
          let nx = q.z - p.z, nz = -(q.x - p.x);
          const l = Math.hypot(nx, nz) || 1;
          nx /= l; nz /= l;
          const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
          const inside = (x: number, z: number) => f((x - wx0) * R, (z - wz0) * R);
          if (inside(mx + nx * 0.3, mz + nz * 0.3) > inside(mx - nx * 0.3, mz - nz * 0.3)) { nx = -nx; nz = -nz; }
          if (flank(Math.floor(mx - nx * 0.1 - wx0), Math.floor(mz - nz * 0.1 - wz0))) continue;
          const yTop = HIGH_Y;
          const quad = (a: number[], c: number[], d: number[], e: number[], into: number[]) => into.push(...a, ...c, ...d, ...c, ...e, ...d);
          // Beside a pool the wall is the pool's own bank: it spreads into a buttress that runs down into
          // the channel, so the terrace stands in the lava instead of lying across its shore.
          const wet = (x: number, z: number) => {
            const tx = x - wx0 - 0.5 + nx * 0.7, tz = z - wz0 - 0.5 + nz * 0.7;
            const x0 = Math.floor(tx), y0 = Math.floor(tz), fx = tx - x0, fy = tz - y0;
            return (pool(x0, y0) * (1 - fx) + pool(x0 + 1, y0) * fx) * (1 - fy) + (pool(x0, y0 + 1) * (1 - fx) + pool(x0 + 1, y0 + 1) * fx) * fy;
          };
          const wp = Math.min(1, wet(p.x, p.z) * 1.6), wq = Math.min(1, wet(q.x, q.z) * 1.6);
          const n = hash(Math.round(mx * 2), Math.round(mz * 2)), n2 = hash(Math.round(mx * 2) + 31, Math.round(mz * 2) + 17);
          if (forge) {
            // A mesa: a cliff of basalt columns, each standing a little proud of the last and broken off
            // at its own height, with a seam of heat and a crust of cooled rock where it stands in lava.
            const shade = (k: number, f: number) => {
              const c = dark.clone().lerp(mid, f).multiplyScalar(0.75 + k * 0.5);
              return c;
            };
            const face = (a: number[], c: number[], d: number[], e: number[], top: THREE.Color, foot: THREE.Color) => {
              quad(a, c, d, e, wall);
              for (let k = 0; k < 6; k++) { const cc = k === 0 || k === 1 || k === 3 ? top : foot; wallCol.push(cc.r, cc.g, cc.b); }
            };
            const w = (wp + wq) / 2;
            const foot = shade(n, 0.1).lerp(glow, w * 0.5);
            face([p.x, yTop, p.z], [q.x, yTop, q.z], [p.x + nx * 0.05, 0, p.z + nz * 0.05], [q.x + nx * 0.05, 0, q.z + nz * 0.05], shade(n, 0.5), foot);
            // The column in front of the cliff.
            const o = 0.16 + n * 0.34, ht = yTop * (0.35 + n2 * 0.5);
            const P = [p.x + nx * o, p.z + nz * o], Q = [q.x + nx * o, q.z + nz * o];
            const cTop = shade(n2, 0.75), cFace = shade(n2, 0.35);
            face([p.x, ht, p.z], [q.x, ht, q.z], [P[0]!, ht, P[1]!], [Q[0]!, ht, Q[1]!], cTop, cTop);
            face([P[0]!, ht, P[1]!], [Q[0]!, ht, Q[1]!], [P[0]!, 0, P[1]!], [Q[0]!, 0, Q[1]!], cFace, foot);
            face([p.x, ht, p.z], [P[0]!, ht, P[1]!], [p.x, 0, p.z], [P[0]!, 0, P[1]!], cFace, foot);
            face([q.x, ht, q.z], [Q[0]!, ht, Q[1]!], [q.x, 0, q.z], [Q[0]!, 0, Q[1]!], cFace, foot);
            if (w > 0.25) {
              // The seam of heat at the lava line, and beyond it the black crust.
              quad([P[0]!, 0.06, P[1]!], [Q[0]!, 0.06, Q[1]!], [P[0]! + nx * 0.34, 0.045, P[1]! + nz * 0.34], [Q[0]! + nx * 0.34, 0.045, Q[1]! + nz * 0.34], seam);
              if (n > 0.3) rocks.push([mx + nx * (o + 0.42 + n2 * 0.25), 0.04, mz + nz * (o + 0.42 + n2 * 0.25), 0.3 + n * 0.32, 0.45, n2 * 0.25]);
            } else if (n > 0.62) {
              // On dry ground, fallen rock lies along the foot.
              rocks.push([mx + nx * (o + 0.2 + n2 * 0.3), 0.05, mz + nz * (o + 0.2 + n2 * 0.3), 0.22 + n2 * 0.3, 0.7, 0.2 + n * 0.5]);
            }
            continue;
          }
          const lp = 0.2 + wp * 0.75, lq = 0.2 + wq * 0.75;
          quad([p.x, yTop, p.z], [q.x, yTop, q.z], [p.x + nx * lp, wp * 0.04, p.z + nz * lp], [q.x + nx * lq, wq * 0.04, q.z + nz * lq], wall);
          // Courses of stone run along the wall: u follows it, v climbs it.
          const up_ = (p.x + p.z) * 0.5, uq_ = (q.x + q.z) * 0.5;
          wallUv.push(up_, 0.5, uq_, 0.5, up_, 0, uq_, 0.5, uq_, 0, up_, 0);
          for (let k = 0; k < 6; k++) {
            const up = k === 0 || k === 1 || k === 3;
            const c = (up ? mid : dark).clone().multiplyScalar(grassy ? 1.5 + n * 0.3 : 0.85 + n * 0.3);
            wallCol.push(c.r, c.g, c.b);
          }
          // No snow lip where a flight of steps comes up: the top tread takes its place.
          const beyond = at(Math.floor(mx + nx * 0.5 - wx0), Math.floor(mz + nz * 0.5 - wz0));
          if (beyond !== Tile.Stair && beyond !== Tile.Glow) {
            quad([p.x + nx * 0.06, yTop + 0.05, p.z + nz * 0.06], [q.x + nx * 0.06, yTop + 0.05, q.z + nz * 0.06], [p.x - nx * 0.3, yTop + 0.05, p.z - nz * 0.3], [q.x - nx * 0.3, yTop + 0.05, q.z - nz * 0.3], cap);
            quad([p.x + nx * 0.06, yTop + 0.05, p.z + nz * 0.06], [q.x + nx * 0.06, yTop + 0.05, q.z + nz * 0.06], [p.x + nx * 0.06, yTop - 0.12, p.z + nz * 0.06], [q.x + nx * 0.06, yTop - 0.12, q.z + nz * 0.06], cap);
          }
        }
      }
    const mesh = (pos: number[], mat: THREE.Material, uv?: number[], col?: number[]) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      if (uv) geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      if (col) geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    };
    if (snowy || sandstone)
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          if (!flank(x, y)) continue;
          const ax = wx0 + x, az = wz0 + y, c = [[ax, az], [ax + 1, az], [ax + 1, az + 1], [ax, az + 1]] as const;
          for (const i of [0, 1, 2, 0, 2, 3]) {
            top.push(c[i]![0], HIGH_Y + 0.002, c[i]![1]);
            topUv.push(c[i]![0] * 0.2, c[i]![1] * 0.2);
          }
          for (let i = 0; i < 4; i++) {
            const p = c[i]!, q = c[(i + 1) % 4]!;
            wall.push(p[0], HIGH_Y, p[1], q[0], HIGH_Y, q[1], p[0], 0, p[1], q[0], HIGH_Y, q[1], q[0], 0, q[1], p[0], 0, p[1]);
            for (let k = 0; k < 6; k++) wallCol.push(mid.r, mid.g, mid.b);
          }
        }
    // In the maze the high ground is a terrace of mossy flagstones on a dry-stone wall.
    // A winter town's raised courts are trodden snow, like its streets.
    const slag = turf ?? (forge ? tex("textures/ember-road-basalt.webp", 1) : grassy ? tex("textures/floor-moss-hollow.webp", 1) : snowy ? tex("textures/aqueduct-snow.webp", 1) : quarry ? tex("textures/ember-quarry-ledge.webp", 1) : sandstone ? tex("textures/six-hearths-terrace-top.webp", 1) : null);
    if (grassy) for (let i = 0; i < topUv.length; i++) topUv[i]! *= 1.6;
    // Sandstone flags about two tiles across.
    if (sandstone) for (let i = 0; i < topUv.length; i++) topUv[i]! *= 1.25;
    mesh(top, new THREE.MeshStandardMaterial({ map: slag, color: forge || snowy || quarry || turf ? "#ffffff" : grassy ? "#c9d0b8" : sandstone ? "#f1e6cf" : "#d9cfb4", roughness: 0.9, side: THREE.DoubleSide }), topUv);
    mesh(wall, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide, map: grassy ? tex("textures/floor-moss-hollow.webp", 1) : quarry ? tex("textures/ember-quarry-cut.webp", 1) : null }), grassy || quarry ? wallUv : undefined, wallCol);
    if (cap.length) mesh(cap, new THREE.MeshStandardMaterial({ color: turf ? capColor : grassy ? "#d6d2be" : snowy ? "#f4f7fb" : quarry ? "#d9a869" : "#efe6cc", roughness: 0.8, side: THREE.DoubleSide }));
    if (seam.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(seam, 3));
      g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#ffa028", side: THREE.DoubleSide })));
    }
    this.addRocks(g, rocks, new THREE.Color("#0c0a0a"), new THREE.Color("#5a463c"));
  }

  /**
   * Crags: the impassable rock between roads, drawn as one rugged mountain mesh that rises with its
   * distance from the nearest road. The biggest field carries a volcano.
   */
  /**
   * The ground round a walled town: rolling snow from the foot of the wall to the island's edge. Swells a
   * few tiles high, mounds of every size, and a deep bank heaped against each mountain so the rock stands
   * in the snow and not on it. Returns the lie of the land for whatever is planted on it.
   */
  private addSnowfield(b: Board, crags: Set<number>, shoulder: (a: number) => number, g: THREE.Group) {
    const W = b.width, H = b.height, MG = 44, EW = W + MG * 2, EH = H + MG * 2;
    // How far every point is from the town, and from the nearest mountain.
    const far = (from: (x: number, y: number) => boolean) => {
      const d = new Float32Array(EW * EH).fill(1e6);
      const queue: number[] = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (from(x, y)) { const k = (y + MG) * EW + x + MG; d[k] = 0; queue.push(k); }
      for (let q = 0; q < queue.length; q++) {
        const k = queue[q]!, x = k % EW, y = (k - x) / EW;
        for (const [dx, dy, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]] as const) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= EW || ny >= EH) continue;
          const n = ny * EW + nx;
          if (d[n]! <= d[k]! + c) continue;
          d[n] = d[k]! + c;
          queue.push(n);
        }
      }
      return (wx: number, wz: number) => {
        const tx = Math.min(EW - 1.001, Math.max(0, wx - this.worldX(b, 0) + MG)), ty = Math.min(EH - 1.001, Math.max(0, wz - this.worldZ(b, 0) + MG));
        const x0 = Math.floor(tx), y0 = Math.floor(ty), fx = tx - x0, fy = ty - y0;
        return (d[y0 * EW + x0]! * (1 - fx) + d[y0 * EW + x0 + 1]! * fx) * (1 - fy) + (d[(y0 + 1) * EW + x0]! * (1 - fx) + d[(y0 + 1) * EW + x0 + 1]! * fx) * fy;
      };
    };
    const town = far((x, y) => b.tiles[y * W + x] !== Tile.Edge && !crags.has(y * W + x));
    const crag = crags.size ? far((x, y) => crags.has(y * W + x)) : () => 1e6;
    const hash = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const noise = (x: number, y: number) => {
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return (hash(x0, y0) * (1 - sx) + hash(x0 + 1, y0) * sx) * (1 - sy) + (hash(x0, y0 + 1) * (1 - sx) + hash(x0 + 1, y0 + 1) * sx) * sy;
    };
    const ease = (lo: number, hi: number, t: number) => {
      const u = Math.min(1, Math.max(0, (t - lo) / (hi - lo)));
      return u * u * (3 - 2 * u);
    };
    const inside = (x: number, z: number) => shoulder(Math.atan2(z, x)) - Math.hypot(x, z);
    const toLine = (x: number, z: number, line: [number, number][]) => {
      let best = 1e6;
      for (let i = 0; i + 1 < line.length; i++) {
        const [ax, az] = line[i]!, [bx, bz] = line[i + 1]!, dx = bx - ax, dz = bz - az;
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
      return best;
    };
    // The lie of the land, as in the concept: a frozen river leaves the east wall, widens into a lake
    // and runs off the island's edge; a path is trodden from the south wall to a cabin at the forest's edge.
    const LAKE = { x: 88, z: 29, rx: 15, rz: 10 };
    const river: [number, number][] = [[55, 21], [66, 25], [76, 29], [100, 33], [106, 41], [111, 47]];
    const path: [number, number][] = [[0, 60.5], [-6, 68], [-18, 74], [-30, 73], [-38, 70]];
    const lake = (x: number, z: number) => {
      const a = Math.atan2(z - LAKE.z, x - LAKE.x), wob = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5 + 2.3);
      return Math.hypot((x - LAKE.x) / (LAKE.rx * wob), (z - LAKE.z) / (LAKE.rz * wob));
    };
    /** Tiles to the nearest ice: 0 on it. */
    const water = (x: number, z: number) => Math.max(0, Math.min(toLine(x, z, river) - 1.7, (lake(x, z) - 1) * 10));
    // The range: a wall of peaks along the north coast, with a notch where the aqueduct comes out of it.
    const range = (x: number, z: number) => {
      const r = Math.hypot(x, z), off = Math.abs(Math.atan2(z, x) + Math.PI / 2);
      // The aqueduct's feeder runs up a cleft to the peak its water comes from.
      // The water's source is a meltwater tarn: a bowl high in the range, its rim broken on the town's
      // side where the channel leaves it.
      const tr = Math.hypot(x, z + 101), lip = z + 101 > 0 ? ease(3.5, 7, Math.abs(x)) : 1;
      const source = 5 * (1 - ease(8, 24, tr)) + 10 * Math.exp(-((tr - 11) * (tr - 11)) / 10) * lip;
      const mask = (1 - ease(0.5, 1.0, off)) * ease(76, 97, r) * (z > -104 ? ease(4, 10, Math.abs(x)) : 1) * ease(10, 17, tr);
      if (mask <= 0) return source;
      const ridge = 1 - Math.abs(2 * noise(x * 0.055 + 11, z * 0.055 + 4) - 1);
      return source + mask * (4 + 15 * ridge * ridge + 5 * (1 - Math.abs(2 * noise(x * 0.15 + 2, z * 0.15 + 9) - 1)) + 1.4 * noise(x * 0.5, z * 0.5));
    };
    const height = (x: number, z: number) => {
      const rim = ease(1.5, 9, inside(x, z)), wall = ease(0.8, 8, town(x, z));
      // Long swells, then mounds on the swells, then the wind's own ripples.
      const swell = 0.2 + 2.3 * Math.pow(noise(x * 0.043 + 3, z * 0.043 + 8), 1.7) + 0.9 * noise(x * 0.11 + 7, z * 0.11 + 3) + 0.22 * noise(x * 0.4, z * 0.4);
      const mound = Math.max(0, noise(x * 0.17 + 40, z * 0.17 + 11) - 0.6) * 6.5 + Math.max(0, noise(x * 0.33 + 5, z * 0.33 + 21) - 0.7) * 3;
      // Snow lies deep against a mountain and thins out a few tiles from its foot.
      const bank = 2.4 * (1 - ease(0, 7, crag(x, z)));
      const trod = 0.45 + 0.55 * ease(0.5, 2.2, toLine(x, z, path));
      return wall * ease(0, 5.5, water(x, z)) * trod * (rim * (swell + mound) + Math.min(1, rim + 0.25) * (bank + range(x, z)));
    };
    let R = 0;
    for (let a = 0; a < 6.3; a += 0.02) R = Math.max(R, shoulder(a));
    R += 2;
    const STEP = this.low ? 1.9 : 1.25, N = Math.ceil((R * 2) / STEP);
    const pos = new Float32Array((N + 1) * (N + 1) * 3), uv = new Float32Array((N + 1) * (N + 1) * 2), col = new Float32Array((N + 1) * (N + 1) * 3);
    const keep = new Uint8Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        const k = j * (N + 1) + i, x = -R + i * STEP, z = -R + j * STEP;
        // Past the shoulder the sheet tucks under the island's own lip, so its edge is a smooth line and not the grid's.
        // The sheet runs out over the island's own lip. A point past the brink is drawn back onto it, so
        // the sheet's edge is the coast's own line and not the grid's.
        const a = Math.atan2(z, x), brink = shoulder(a) / 0.95 - 0.7, r = Math.hypot(x, z), over = r > brink;
        const px = over ? Math.cos(a) * brink : x, pz = over ? Math.sin(a) * brink : z;
        pos.set([px, height(px, pz) + 0.02, pz], k * 3);
        uv.set([px / 7, pz / 7], k * 2);
        keep[k] = r < brink + STEP * 1.5 && town(x, z) > 0.45 ? 1 : 0;
      }
    const index: number[] = [];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i, c = a + 1, d = a + N + 1, e = d + 1;
        if (keep[a] && keep[c] && keep[d] && keep[e]) index.push(a, d, c, c, d, e);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    // Hollows lie in blue shadow and crests catch the light; a face too steep to hold snow is bare rock;
    // and the path is snow packed down by feet.
    const low = new THREE.Color("#cfdaf0"), high = new THREE.Color("#ffffff"), rock = new THREE.Color("#585a64"), packed = new THREE.Color("#b4c0d6");
    const nrm = geo.getAttribute("normal");
    for (let k = 0; k < (N + 1) * (N + 1); k++) {
      const x = pos[k * 3]!, y = pos[k * 3 + 1]!, z = pos[k * 3 + 2]!;
      const c = low.clone().lerp(high, Math.min(1, 0.35 + y / 2.4));
      c.lerp(rock, (1 - ease(0.7, 0.9, nrm.getY(k))) * ease(2, 4, y) * (0.8 + 0.2 * hash(k, 3)));
      c.lerp(packed, 1 - ease(0.5, 1.7, toLine(x, z, path)));
      col.set([c.r, c.g, c.b], k * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex("textures/aqueduct-snow.webp", 1), vertexColors: true, roughness: 0.9 }));
    mesh.receiveShadow = true;
    g.add(mesh);

    // Ice: pale and a little glassy, cracked all over.
    const cv = document.createElement("canvas");
    cv.width = cv.height = 256;
    const cg = cv.getContext("2d")!;
    cg.fillStyle = "#7cc3ea";
    cg.fillRect(0, 0, 256, 256);
    cg.strokeStyle = "rgba(255,255,255,0.8)";
    for (let k = 0; k < 26; k++) {
      cg.lineWidth = 0.6 + hash(k, 1) * 1.4;
      cg.beginPath();
      let x = hash(k, 2) * 256, y = hash(k, 3) * 256, a = hash(k, 4) * 6.28;
      cg.moveTo(x, y);
      for (let s = 0; s < 7; s++) { a += (hash(k * 9 + s, 5) - 0.5) * 1.4; x += Math.cos(a) * 22; y += Math.sin(a) * 22; cg.lineTo(x, y); }
      cg.stroke();
    }
    const cracks = new THREE.CanvasTexture(cv);
    cracks.wrapS = cracks.wrapT = THREE.RepeatWrapping;
    cracks.colorSpace = THREE.SRGBColorSpace;
    const ice = new THREE.MeshStandardMaterial({ map: cracks, color: "#e4f4ff", roughness: 0.22, metalness: 0.05, emissive: "#2f86c0", emissiveIntensity: 0.22 });
    const icePos: number[] = [], iceUv: number[] = [], iceIdx: number[] = [];
    const iv = (x: number, z: number) => { icePos.push(x, 0.08, z); iceUv.push(x / 11, z / 11); return icePos.length / 3 - 1; };
    // The lake: a fan from its middle out to its own wobbling shore.
    const mid = iv(LAKE.x, LAKE.z);
    let prev = -1, first = -1;
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2, wob = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5 + 2.3);
      const p = iv(LAKE.x + Math.cos(a) * LAKE.rx * wob * 1.04, LAKE.z + Math.sin(a) * LAKE.rz * wob * 1.04);
      if (prev >= 0) iceIdx.push(mid, p, prev);
      else first = p;
      prev = p;
    }
    iceIdx.push(mid, first, prev);
    // The river: a ribbon along its course, a little wider and narrower as it goes.
    const course = new THREE.CatmullRomCurve3(river.map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(60);
    let pl = -1, pr = -1;
    course.forEach((p, i) => {
      const q = course[Math.min(course.length - 1, i + 1)]!, o = course[Math.max(0, i - 1)]!;
      const dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1, w = 1.9 + 0.5 * Math.sin(i * 0.5);
      const a = iv(p.x - (dz / l) * w, p.z + (dx / l) * w), c = iv(p.x + (dz / l) * w, p.z - (dx / l) * w);
      if (pl >= 0) iceIdx.push(pl, a, pr, pr, a, c);
      pl = a;
      pr = c;
    });
    const iceGeo = new THREE.BufferGeometry();
    iceGeo.setAttribute("position", new THREE.Float32BufferAttribute(icePos, 3));
    iceGeo.setAttribute("uv", new THREE.Float32BufferAttribute(iceUv, 2));
    iceGeo.setIndex(iceIdx);
    iceGeo.computeVertexNormals();
    const sheet = new THREE.Mesh(iceGeo, ice);
    sheet.receiveShadow = true;
    g.add(sheet);
    // Where the river leaves the island it hangs frozen in mid-fall, with icicles either side.
    const [ex, ez] = river[river.length - 1]!, out = Math.atan2(ez, ex);
    const fall = new THREE.Group();
    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.3, 17, 9, 6, true, -1.1, 2.2), ice);
    curtain.position.y = -8.4;
    fall.add(curtain);
    for (let k = 0; k < 9; k++) {
      const len = 2 + hash(k, 7) * 4.5, icicle = new THREE.Mesh(new THREE.ConeGeometry(0.22 + hash(k, 8) * 0.2, len, 5), ice);
      icicle.rotation.x = Math.PI;
      icicle.position.set((k - 4) * 0.95 + (hash(k, 9) - 0.5) * 0.5, -0.4 - len / 2, 0.5 + hash(k, 10) * 0.5);
      fall.add(icicle);
    }
    fall.position.set(ex + Math.cos(out) * 1.2, 0, ez + Math.sin(out) * 1.2);
    fall.rotation.y = Math.PI / 2 - out;
    g.add(fall);

    // A fence follows the path's outer side, and a cabin stands where it ends, a window lit.
    const wood = new THREE.MeshStandardMaterial({ color: "#5a4636", roughness: 1 });
    const way = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(26);
    let last: THREE.Vector3 | null = null;
    way.forEach((p, i) => {
      if (i < 3) return;
      const q = way[Math.min(way.length - 1, i + 1)]!, o = way[i - 1]!, dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1;
      const at = new THREE.Vector3(p.x - (dz / l) * 2.1, 0, p.z + (dx / l) * 2.1);
      at.y = height(at.x, at.z);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), wood);
      post.position.set(at.x, at.y + 0.4, at.z);
      post.castShadow = true;
      g.add(post);
      if (last && i % 7 !== 0)
        for (const up of [0.38, 0.72]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, last.distanceTo(at)), wood);
          rail.position.copy(last).lerp(at, 0.5).setY((last.y + at.y) / 2 + up);
          rail.lookAt(at.x, at.y + up, at.z);
          g.add(rail);
        }
      last = at;
    });
    const [hx, hz] = [-42.5, 69];
    withModel("aqueduct-courts/house-a", (o) => {
      o.position.set(hx, height(hx, hz) - 0.15, hz);
      o.rotation.y = 1.9;
      o.scale.setScalar(1.25);
      g.add(o);
    });
    return {
      height,
      /** Where a grove stands: big soft patches, and nearly everywhere in the forest to the west. */
      grove: (x: number, z: number) => noise(x * 0.055 + 13, z * 0.055 + 29) + 0.42 * ease(-38, -58, x) + 0.2 * ease(30, 50, x) * ease(-45, -65, z),
      /** Clear of the town, the mountains, the ice, the path and the island's lip, and not up a cliff. */
      open: (x: number, z: number) => town(x, z) > 3 && crag(x, z) > 1.5 && inside(x, z) > 3.5 && water(x, z) > 2.2 && toLine(x, z, path) > 2 && Math.hypot(x - hx, z - hz) > 4 && range(x, z) < 5,
    };
  }

  private addCrags(b: Board, crags: Set<number>, th: Theme, g: THREE.Group, snow = false, frost = false) {
    const W = b.width, H = b.height;
    const dist = new Float32Array(W * H);
    const queue: number[] = [];
    for (let k = 0; k < W * H; k++) {
      if (crags.has(k)) dist[k] = -1;
      else queue.push(k);
    }
    for (let q = 0; q < queue.length; q++) {
      const k = queue[q]!, x = k % W, y = (k - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (dist[n] !== -1) continue;
        dist[n] = dist[k]! + 1;
        queue.push(n);
      }
    }
    const hash = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    // Smooth noise a few tiles across, so there are ridges and saddles and not one even dome.
    const noise = (x: number, y: number) => {
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return (hash(x0, y0) * (1 - sx) + hash(x0 + 1, y0) * sx) * (1 - sy) + (hash(x0, y0 + 1) * (1 - sx) + hash(x0 + 1, y0 + 1) * sx) * sy;
    };
    const dAt = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : dist[y * W + x]!);
    // One point per tile corner, two per tile each way: a corner that touches a road stays on the ground.
    const R = snow ? 3 : 2;
    const point = (cx: number, cy: number): [number, number, number] => {
      const gx = cx / R - 0.5, gy = cy / R - 0.5;
      const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const d = (dAt(x0, y0) * (1 - fx) + dAt(x0 + 1, y0) * fx) * (1 - fy) + (dAt(x0, y0 + 1) * (1 - fx) + dAt(x0 + 1, y0 + 1) * fx) * fy;
      if (snow) {
        // Deep snow: a soft bank a little above the street, with drifts.
        const up = Math.min(1, Math.max(0, d / 1.4));
        // It rises from nothing at its edge: the rounded outline is the snow lying on the ground beneath (below).
        // Wide open snow piles up: the farther from any street, the taller the mound, and no two alike.
        const deep = d <= 1.6 ? 0 : (1 - Math.exp(-(d - 1.6) / 1.8)) * (0.35 + 1.5 * noise(cx * 0.13 + 31, cy * 0.13 + 17));
        const y = d <= 0.05 ? 0.012 : 0.03 + 0.34 * up * up * (3 - 2 * up) + (0.42 * noise(cx * 0.21, cy * 0.21) + 0.14 * noise(cx * 0.9, cy * 0.9)) * up + deep;
        return [this.worldX(b, 0) - 0.5 + cx / R, y, this.worldZ(b, 0) - 0.5 + cy / R];
      }
      const foot = Math.min(1, Math.max(0, (d - 0.2) / 0.7));
      const raw = d <= 0.2 ? 0 : 1.3 * foot * foot * (3 - 2 * foot) + (d <= 0.5 ? 0 : 4.6 * (1 - Math.exp(-(d - 0.5) / 2.6)) * (0.45 + 1.0 * noise(cx * 0.21, cy * 0.21)) + (hash(cx, cy) - 0.5) * 0.4 * Math.min(1, d - 0.5));
      // Ledges: the rock climbs in benches, like bedded basalt, and not as one even slope.
      const bench = 1.15, rise = raw < 1.3 ? raw : raw * 0.35 + (Math.round(raw / bench) * bench) * 0.65;
      const j = d > 0.6 ? 0.22 : 0;
      return [this.worldX(b, 0) - 0.5 + cx / R + (hash(cx + 9, cy) - 0.5) * j, rise, this.worldZ(b, 0) - 0.5 + cy / R + (hash(cx, cy + 9) - 0.5) * j];
    };
    const base = snow ? new THREE.Color("#d3def2") : new THREE.Color(th.rock).multiplyScalar(0.5), top = snow ? new THREE.Color("#ffffff") : new THREE.Color(th.rock).multiplyScalar(1.05), glow = new THREE.Color("#c4541c");
    const pos: number[] = [], col: number[] = [];
    const tri = (p: [number, number, number][]) => {
      // Snow always faces up, whichever way round its corners were given.
      if (snow && (p[1]![2] - p[0]![2]) * (p[2]![0] - p[0]![0]) - (p[1]![0] - p[0]![0]) * (p[2]![2] - p[0]![2]) < 0) p = [p[0]!, p[2]!, p[1]!];
      const y = (p[0]![1] + p[1]![1] + p[2]![1]) / 3, n = hash(p[0]![0] * 3 + p[1]![0], p[0]![2] * 5 + p[2]![2]);
      // Dark at the foot with a seam of heat here and there, paler up the ridges.
      const c = snow ? base.clone().lerp(top, Math.min(1, y / 0.6)).multiplyScalar(0.96 + n * 0.06) : base.clone().lerp(top, Math.min(1, y / 5)).multiplyScalar(0.8 + n * 0.4);
      if (!snow && !frost && y < 0.5 && n > 0.95) c.lerp(glow, 0.35);
      if (frost) {
        // Snow lies on every ledge and all over the tops; only the steep faces show rock.
        const ux = p[1]![0] - p[0]![0], uy = p[1]![1] - p[0]![1], uz = p[1]![2] - p[0]![2], wx = p[2]![0] - p[0]![0], wy = p[2]![1] - p[0]![1], wz = p[2]![2] - p[0]![2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        const flat = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
        c.lerp(new THREE.Color("#f6f9ff"), Math.min(1, Math.max(0, (flat - 0.55) / 0.25)) * (0.75 + 0.25 * Math.min(1, y / 4)));
      }
      for (const q of p) {
        pos.push(q[0], q[1], q[2]);
        // Snow is shaded by each point's own height, so a drift is one smooth surface and not facets.
        const cq = snow ? base.clone().lerp(top, Math.min(1, q[1] / 0.45)).multiplyScalar(q[1] > 0.9 ? 1 : 0.97 + 0.03 * Math.min(1, q[1] / 0.9)) : c;
        col.push(cq.r, cq.g, cq.b);
      }
    };
    let peak = { d: 0, x: 0, y: 0 };
    for (const k of crags) {
      const x = k % W, y = (k - x) / W;
      if (dist[k]! > peak.d) peak = { d: dist[k]!, x, y };
      for (let sy = 0; sy < R; sy++)
        for (let sx = 0; sx < R; sx++) {
          const cx = x * R + sx, cy = y * R + sy;
          const a = point(cx, cy), c = point(cx + 1, cy), d = point(cx, cy + 1), e = point(cx + 1, cy + 1);
          if ((cx + cy) % 2) { tri([a, d, c]); tri([c, d, e]); }
          else { tri([a, d, e]); tri([a, e, c]); }
        }
    }
    if (snow) {
      // The bank's outline: snow lying on the ground a little past the tiles, with every corner rounded off,
      // so the edge is a soft curve and not the tiles' squares.
      const PX = 8, cv = document.createElement("canvas");
      cv.width = W * PX;
      cv.height = H * PX;
      const cg = cv.getContext("2d")!;
      cg.fillStyle = "#000";
      cg.fillRect(0, 0, cv.width, cv.height);
      cg.filter = "blur(2.5px)";
      cg.fillStyle = "#fff";
      for (const k of crags) {
        const x = k % W, y = (k - x) / W;
        cg.beginPath();
        cg.arc((x + 0.5 + (hash(x, y + 40) - 0.5) * 0.3) * PX, (y + 0.5 + (hash(x + 40, y) - 0.5) * 0.3) * PX, PX * (0.66 + hash(x + 7, y + 3) * 0.22), 0, Math.PI * 2);
        cg.fill();
      }
      const mask = new THREE.CanvasTexture(cv);
      const lie = new THREE.Mesh(
        new THREE.PlaneGeometry(W, H, Math.ceil(W / 16), Math.ceil(H / 16)).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: base.clone().lerp(top, 0.05), map: tex("textures/aqueduct-snow.webp", Math.max(W, H) / 4), alphaMap: mask, alphaTest: 0.5, transparent: false, roughness: 0.85 }),
      );
      lie.position.set(this.worldX(b, 0) - 0.5 + W / 2, 0.022, this.worldZ(b, 0) - 0.5 + H / 2);
      lie.receiveShadow = true;
      g.add(lie);
    }
    if (snow) {
      // Where the bank steps round a corner of street, the snow spills across it, so the edge runs
      // on a slant and not in tile-sized stairs.
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const k = y * W + x, t = b.tiles[k];
          if (crags.has(k) || (t !== Tile.Floor && t !== Tile.High)) continue;
          for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
            if (!crags.has(k + dx) || !crags.has(k + dy * W) || crags.has(k - dx) || crags.has(k - dy * W)) continue;
            const cx = (x + (dx > 0 ? 1 : 0)) * R, cy = (y + (dy > 0 ? 1 : 0)) * R;
            const lift = (p: [number, number, number]): [number, number, number] => [p[0], Math.max(p[1], 0.03), p[2]];
            const c0 = lift(point(cx, cy)), c1 = lift(point(cx - dx * R, cy)), c2 = lift(point(cx, cy - dy * R));
            tri(dx * dy > 0 ? [c0, c1, c2] : [c0, c2, c1]);
          }
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const snowTex = snow ? tex("textures/aqueduct-snow.webp", 1) : null;
    if (snow) {
      // Points shared between triangles share one normal, so light rolls over the drifts; and the snow
      // texture lies across them at one repeat every four tiles.
      const nor = geo.attributes.normal!, sum = new Map<string, [number, number, number]>(), uv: number[] = [];
      const keyOf = (i: number) => `${Math.round(pos[i * 3]! * 100)},${Math.round(pos[i * 3 + 2]! * 100)}`;
      for (let i = 0; i < pos.length / 3; i++) {
        const s = sum.get(keyOf(i)) ?? [0, 0, 0];
        s[0] += nor.getX(i); s[1] += Math.abs(nor.getY(i)); s[2] += nor.getZ(i);
        sum.set(keyOf(i), s);
        uv.push(pos[i * 3]! / 4, pos[i * 3 + 2]! / 4);
      }
      for (let i = 0; i < pos.length / 3; i++) {
        const s = sum.get(keyOf(i))!, l = Math.hypot(s[0], s[1], s[2]) || 1;
        nor.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
      }
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    }
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !snow, roughness: snow ? 0.85 : 1, map: snowTex, side: snow ? THREE.DoubleSide : THREE.FrontSide }));
    mesh.castShadow = !snow;
    mesh.receiveShadow = true;
    g.add(mesh);
    if (snow) return;
    // Scree: fallen rock along the foot, so the mountain grows out of the ground and doesn't sit on it.
    const scree: number[][] = [];
    for (const k of crags) {
      const x = k % W, y = (k - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || crags.has(ny * W + nx)) continue;
        const t = b.tiles[ny * W + nx];
        if (t === Tile.Edge || t === Tile.Rift) continue;
        for (let r = 0; r < 2; r++) {
          const h1 = hash(x * 3 + dx + r * 7, y * 3 + dy), h2 = hash(x + r * 13, y * 5 + dx), h3 = hash(x * 7 + r, y + dy * 3);
          if (h1 < 0.35) continue;
          const out = 0.3 + h2 * 0.45, along = (h3 - 0.5) * 0.9, s = 0.28 + h1 * h2 * 0.6;
          scree.push([this.worldX(b, x) + dx * out + dy * along, s * 0.18, this.worldZ(b, y) + dy * out + dx * along, s, 0.75, h3 * 0.7]);
        }
      }
    }
    this.addRocks(g, scree, base.clone().multiplyScalar(0.7), top.clone().multiplyScalar(1.1));
    if (peak.d >= 6 && th.lava) {
      // Lava maps only: a snowy or grassy map's mountains stay mountains.
      // A volcano on the deepest ground of the biggest field (and its twin on the far side, if the map is turned).
      for (const k of crags) {
        if (dist[k] !== peak.d) continue;
        const x = k % W, y = (k - x) / W;
        const vol = makeVolcano(peak.d * 0.8, peak.d * 1.1, (u) => this.timeUniforms.push(u));
        vol.position.set(this.worldX(b, x), 1.5, this.worldZ(b, y));
        g.add(vol);
      }
    }
  }

  /** A town's set pieces: its wall and turrets, the pieces the shrine lists, and trees and drifts in the yards. */
  private addTown(b: Board, shrine: Shrine, g: THREE.Group, snow: Set<number>) {
    const id = shrine.id, W = b.width;
    const X = (x: number) => this.worldX(b, 0) + b.center.x + x, Z = (y: number) => this.worldZ(b, 0) + b.center.y + y;
    for (const d of shrine.dress)
      withModel(`${id}/${d.kit}`, (o) => {
        o.position.set(X(d.x), d.lift ?? 0, Z(d.y));
        o.rotation.y = d.yaw ?? -(d.turn ?? 0) * (Math.PI / 2);
        o.scale.setScalar(d.scale ?? 1);
        g.add(o);
        if (d.kit === "plain-bridge") addBridgeFeet(o, g);
      });
    const wall = shrine.gimmicks.townWall;
    if (wall) {
      const wallMat = new THREE.MeshStandardMaterial({ map: tex("textures/aqueduct-wall.webp", 1), color: "#c9cbd6", roughness: 0.95 });
      const copeMat = new THREE.MeshStandardMaterial({ color: "#8f909c", roughness: 0.9 });
      const snowMat = new THREE.MeshStandardMaterial({ color: "#f2f6ff", roughness: 1 });
      wall.forEach(([cx0, y0], i) => {
        const [cx1, y1] = wall[(i + 1) % wall.length]!;
        // At the water gate the corner is two turrets, one on each bank: each wall runs to its own.
        const apex = (x: number, y: number) => Math.abs(x) < 1 && y < -55;
        const x0 = apex(cx0, y0) ? Math.sign(cx1) * 4.7 : cx0, x1 = apex(cx1, y1) ? Math.sign(cx0) * 4.7 : cx1;
        const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round((len - 3) / 2)), ang = Math.atan2(y1 - y0, x1 - x0);
        // The canal leaves the town under the top point. A turret standing in the water there looks
        // wrong, so that corner is a water gate: a turret on each bank, an arch between them over the
        // canal, and a raised iron grille in the arch.
        const waterGate = apex(cx0, y0);
        for (const side of waterGate ? [-4.7, 4.7] : [0])
          withModel(`${id}/wall-turret`, (o) => {
            o.position.set(X(cx0 + side), 0, Z(y0));
            o.scale.setScalar(waterGate ? 1.05 : 1.25);
            g.add(o);
          });
        if (waterGate) {
          const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z = 0) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(X(cx0 + x), y, Z(y0) + z);
            m.castShadow = m.receiveShadow = true;
            g.add(m);
            return m;
          };
          const SPAN = 7.2, TOP = 3.3, SPRING = 0.45, R = 2.5;
          // The arch: a wall across the canal with a round opening cut out of it.
          const face = new THREE.Shape();
          face.moveTo(-SPAN / 2, -0.8);
          face.lineTo(-SPAN / 2, TOP);
          face.lineTo(SPAN / 2, TOP);
          face.lineTo(SPAN / 2, -0.8);
          face.lineTo(R, -0.8);
          face.lineTo(R, SPRING);
          face.absarc(0, SPRING, R, 0, Math.PI, false);
          face.lineTo(-R, -0.8);
          const arch = new THREE.ExtrudeGeometry(face, { depth: 1.3, bevelEnabled: false });
          arch.translate(0, 0, -0.65);
          const auv = arch.attributes.uv!;
          for (let q = 0; q < auv.count; q++) auv.setXY(q, auv.getX(q) / 3, auv.getY(q) / 3);
          put(arch, wallMat, 0, 0);
          put(new THREE.BoxGeometry(SPAN, 0.14, 1.6), copeMat, 0, TOP + 0.07);
          put(new THREE.BoxGeometry(SPAN, 0.1, 0.8), snowMat, 0, TOP + 0.19);
          // Voussoirs round the opening, and a keystone.
          for (let k = 0; k <= 8; k++) {
            const t = (k / 8) * Math.PI, s = put(new THREE.BoxGeometry(0.34, 0.5, 1.42), copeMat, Math.cos(t) * (R + 0.15), SPRING + Math.sin(t) * (R + 0.15));
            s.rotation.z = t - Math.PI / 2;
            if (k === 4) s.scale.set(1.3, 1.5, 1.04);
          }
          // The grille, drawn half up so the water runs under it.
          const iron = new THREE.MeshStandardMaterial({ color: "#2b2e36", roughness: 0.6, metalness: 0.6 });
          for (let k = -4; k <= 4; k++) {
            const hx = k * 0.55, top = SPRING + Math.sqrt(Math.max(0, R * R - hx * hx)), foot = 0.9;
            put(new THREE.CylinderGeometry(0.045, 0.045, top - foot, 6), iron, hx, (top + foot) / 2);
          }
          for (const y of [1.2, 2.0]) put(new THREE.BoxGeometry(y > 1.5 ? 3.6 : 4.6, 0.07, 0.07), iron, 0, y);
          // Each turret stands on the bank, on a stone footing clear of the water.
          for (const s of [-1, 1]) put(new THREE.CylinderGeometry(1.95, 2.15, 0.4, 14), copeMat, s * 4.7, 0.15);
          // The aqueduct stands facing the town: a tall arcade across the head of the canal, its ends
          // running into the mountains, and its water falling from the middle in one sheet as wide as
          // the canal it feeds.
          const HEAD = -8.4, DECK = 8.5, BAY = 5.5, BAYS = 7, LEN = BAY * BAYS, THICK = 2.4, FALL = 5;
          // The arcade is the kit's modelled bay, seven in a row with a buttress at each end: coursed
          // blocks, a dressed ring and keystone to each arch, a cornice, and the channel along the top.
          for (let k = 0; k < BAYS; k++)
            withModel("aqueduct-courts/water-arcade/water-arcade", (o) => {
              o.position.set(X(cx0 + (-LEN / 2 + BAY * (k + 0.5))), 0, Z(y0) + HEAD - THICK / 2);
              g.add(o);
            });
          for (const s of [-1, 1])
            withModel("aqueduct-courts/water-arcade/water-arcade-end", (o) => {
              o.position.set(X(cx0 + s * (LEN / 2 + 0.9)), 0, Z(y0) + HEAD - THICK / 2);
              g.add(o);
            });
          // Each pier runs on down into the snow, so none stands on air where the ground falls away.
          for (let k = 0; k <= BAYS; k++) put(new THREE.BoxGeometry(1.4, 2.2, THICK + 0.1), wallMat, -LEN / 2 + BAY * k, -1.05, HEAD - THICK / 2);
          const water = new THREE.MeshStandardMaterial({ color: "#5fb4dc", roughness: 0.15, metalness: 0.1, emissive: "#15506e", emissiveIntensity: 0.35 });
          // The wings either side carry no water: snow lies in them. The water comes down a feeder channel
          // on its own arches, from the gap in the mountains to the middle of the arcade.
          for (const s of [-1, 1]) put(new THREE.BoxGeometry((LEN - FALL) / 2 - 0.6, 0.16, THICK - 0.9), snowMat, s * (FALL / 2 + (LEN - FALL) / 4 + 0.3), DECK + 0.4, HEAD - THICK / 2);
          // The feeder stops at the tarn's near shore.
          const FAR = Math.max(-44, -93 - Z(y0)), RUN = HEAD - THICK - FAR, fmid = (HEAD - THICK + FAR) / 2;
          // Moving water. In the channel, long streaks and glints run down toward the fall. In the tarn the
          // ripples draw in toward the outlet, quickening as they near it; the middle is deep and dark, the
          // shallows pale, and rotten ice lies along the shore.
          const waterU = { value: 0 };
          this.timeUniforms.push(waterU);
          const WATER_VS = "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
          const NOISE = `
            float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
            float fbm(vec2 p) { return vn(p) * 0.55 + vn(p * 2.1 + 3.7) * 0.3 + vn(p * 4.3 + 9.1) * 0.15; }`;
          const flowMat = new THREE.ShaderMaterial({
            uniforms: { uTime: waterU },
            vertexShader: WATER_VS,
            fragmentShader: `uniform float uTime; varying vec3 vW; ${NOISE}
              void main() {
                vec2 p = vW.xz;
                float a = fbm(vec2(p.x * 1.3, p.y * 0.45 - uTime * 1.7));
                float b = fbm(vec2(p.x * 2.6 + 7.0, p.y * 0.9 - uTime * 2.8));
                vec3 col = mix(vec3(0.04, 0.20, 0.34), vec3(0.20, 0.48, 0.64), a);
                col += smoothstep(0.6, 0.78, b) * 0.3;
                gl_FragColor = vec4(col, 1.0);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
              }`,
          });
          const tarnMat = new THREE.ShaderMaterial({
            uniforms: { uTime: waterU, uC: { value: new THREE.Vector2(X(cx0), -101) }, uO: { value: new THREE.Vector2(X(cx0), Z(y0) + FAR) } },
            vertexShader: WATER_VS,
            fragmentShader: `uniform float uTime; uniform vec2 uC; uniform vec2 uO; varying vec3 vW; ${NOISE}
              void main() {
                vec2 p = vW.xz, q = p - uO;
                float r = distance(p, uC) / 9.5, d = length(q), ang = atan(q.x, -q.y);
                float pull = 1.0 / (1.0 + d * 0.22);
                float a = fbm(vec2(ang * 2.6, d * 0.5 + uTime * (0.35 + 2.2 * pull)));
                float b = fbm(p * 0.33 + vec2(0.0, -uTime * 0.2));
                vec3 col = mix(vec3(0.02, 0.12, 0.23), vec3(0.17, 0.42, 0.56), smoothstep(0.3, 1.0, r) * 0.75 + a * 0.3);
                col += smoothstep(0.62, 0.8, a * 0.65 + b * 0.35) * 0.14;
                float ice = smoothstep(0.80, 0.95, r + (b - 0.5) * 0.22) * (1.0 - smoothstep(0.0, 4.5, d));
                ice = max(ice, smoothstep(0.80, 0.95, r + (b - 0.5) * 0.22) * smoothstep(3.0, 6.0, d));
                col = mix(col, vec3(0.86, 0.93, 0.97), ice * 0.9);
                gl_FragColor = vec4(col, 1.0);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
              }`,
          });
          const flank = new THREE.Shape();
          flank.moveTo(0, -2);
          flank.lineTo(0, DECK);
          flank.lineTo(RUN, DECK);
          flank.lineTo(RUN, -2);
          flank.lineTo(0, -2);
          for (let u = BAY / 2 + 0.4; u < RUN - 2; u += BAY) {
            const hole = new THREE.Path(), r = BAY / 2 - 0.7, spring = DECK - 1.3 - r;
            hole.moveTo(u - r, -2);
            hole.lineTo(u - r, spring);
            hole.absarc(u, spring, r, Math.PI, 0, true);
            hole.lineTo(u + r, -2);
            hole.lineTo(u - r, -2);
            flank.holes.push(hole);
          }
          for (const s of [-1, 1]) {
            const geo = new THREE.ExtrudeGeometry(flank, { depth: 0.7, bevelEnabled: false });
            const fuv = geo.attributes.uv!;
            for (let q = 0; q < fuv.count; q++) fuv.setXY(q, fuv.getX(q) / 3, fuv.getY(q) / 3);
            put(geo, wallMat, s * (FALL / 2 + 0.35) + 0.35, 0, FAR).rotation.y = -Math.PI / 2;
            put(new THREE.BoxGeometry(0.5, 0.9, RUN), wallMat, s * (FALL / 2 + 0.3), DECK + 0.75, fmid);
            put(new THREE.BoxGeometry(0.42, 0.1, RUN), snowMat, s * (FALL / 2 + 0.3), DECK + 1.25, fmid);
          }
          put(new THREE.BoxGeometry(FALL + 1.4, 0.3, RUN), copeMat, 0, DECK + 0.15, fmid);
          put(new THREE.BoxGeometry(FALL, 0.1, RUN + THICK), flowMat, 0, DECK + 0.64, fmid - THICK / 2 + THICK).castShadow = false;
          put(new THREE.BoxGeometry(FALL, 0.1, 0.6), flowMat, 0, DECK + 0.64, HEAD - 0.25).castShadow = false;
          // The tarn itself: still meltwater lying in the bowl, with a few sheets of ice on it.
          const tarn = put(new THREE.CircleGeometry(9.5, 48), tarnMat, 0, DECK + 0.62, -101 - Z(y0));
          tarn.rotation.x = -Math.PI / 2;
          tarn.castShadow = tarn.receiveShadow = false;
          const fallU = { value: 0 };
          this.timeUniforms.push(fallU);
          const fall = makeWaterfall(FALL, DECK + 0.66, fallU);
          fall.position.set(X(cx0), DECK + 0.69, Z(y0) + HEAD + 0.05);
          g.add(fall);
          const foam = put(new THREE.CircleGeometry(FALL / 2 + 0.4, 24), new THREE.MeshBasicMaterial({ color: "#f4fbff", transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.07, HEAD + 2.6);
          foam.rotation.x = -Math.PI / 2;
          foam.scale.set(1, 0.55, 1);
          foam.castShadow = foam.receiveShadow = false;
          // Icicles hang from the cornice either side of the fall.
          for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
            const ic = put(new THREE.ConeGeometry(0.11, 0.9 + (k % 2) * 0.5, 5), snowMat, s * (FALL / 2 + 0.3 + k * 0.45), DECK - (0.9 + (k % 2) * 0.5) / 2, HEAD + 0.15);
            ic.rotation.x = Math.PI;
          }
        }
        // One joined curtain wall from turret to turret: coursed stone, a walk along the top with
        // battlements, and snow lying on it. The aqueduct comes in over the top point, so the two
        // walls that meet there stop short of it.
        void n;
        const gapA = apex(cx0, y0) ? 1.7 : 0.6, gapB = apex(cx1, y1) ? 1.7 : 0.6;
        const run = len - gapA - gapB, mid = (gapA + run / 2) / len;
        const cx = X(x0 + (x1 - x0) * mid), cz = Z(y0 + (y1 - y0) * mid);
        const HGT = 2.7, THICK = 1.3;
        const piece = (geo: THREE.BufferGeometry, mat: THREE.Material, along: number, y: number, out = 0) => {
          const m = new THREE.Mesh(geo, mat);
          m.position.set(cx + Math.cos(ang) * along - Math.sin(ang) * out, y, cz + Math.sin(ang) * along + Math.cos(ang) * out);
          m.rotation.y = -ang;
          m.castShadow = m.receiveShadow = true;
          g.add(m);
          return m;
        };
        const body = new THREE.BoxGeometry(run, HGT, THICK);
        // Courses run level along the wall: one repeat of the stone every 3 units, on every face.
        const uv = body.attributes.uv!, pos = body.attributes.position!, nor = body.attributes.normal!;
        for (let q = 0; q < uv.count; q++) {
          const side = Math.abs(nor.getX(q)) > 0.5 ? pos.getZ(q) : pos.getX(q);
          uv.setXY(q, side / 3, Math.abs(nor.getY(q)) > 0.5 ? pos.getZ(q) / 3 : pos.getY(q) / 3);
        }
        piece(body, wallMat, 0, HGT / 2);
        piece(new THREE.BoxGeometry(run, 0.14, THICK + 0.3), copeMat, 0, HGT + 0.07);
        piece(new THREE.BoxGeometry(run, 0.1, THICK - 0.5), snowMat, 0, HGT + 0.19);
        const teeth = Math.max(2, Math.floor(run / 1.6));
        const merlon = new THREE.BoxGeometry(0.8, 0.55, 0.32), cap = new THREE.BoxGeometry(0.86, 0.09, 0.4);
        const im = new THREE.InstancedMesh(merlon, copeMat, teeth * 2), ic = new THREE.InstancedMesh(cap, snowMat, teeth * 2);
        const d = new THREE.Object3D();
        for (let k = 0; k < teeth; k++)
          for (const s of [-1, 1]) {
            const along = -run / 2 + (k + 0.5) * (run / teeth), out = s * (THICK / 2 - 0.02);
            d.position.set(cx + Math.cos(ang) * along - Math.sin(ang) * out, HGT + 0.14 + 0.275, cz + Math.sin(ang) * along + Math.cos(ang) * out);
            d.rotation.set(0, -ang, 0);
            d.updateMatrix();
            im.setMatrixAt(k * 2 + (s + 1) / 2, d.matrix);
            d.position.y += 0.32;
            d.updateMatrix();
            ic.setMatrixAt(k * 2 + (s + 1) / 2, d.matrix);
          }
        im.castShadow = true;
        g.add(im, ic);
      });
    }
    // Yards: a lantern tree here and there, and drifts against the houses.
    const hash = (k: number, s: number) => { const q = Math.sin(k * 12.9898 + s * 78.233) * 43758.5453; return q - Math.floor(q); };
    // Paving: the squares and courts are swept setts laid in fans, the back lanes are trodden snow, and the
    // streets between keep their snowy cobbles, so you can tell where you are by what is underfoot.
    {
      const H = b.height, floorAt = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && b.tiles[y * W + x] !== Tile.Wall && b.tiles[y * W + x] !== Tile.Edge && b.tiles[y * W + x] !== Tile.Water && b.tiles[y * W + x] !== Tile.Ice && b.tiles[y * W + x] !== Tile.High && b.tiles[y * W + x] !== Tile.Stair;
      const court = new Set<number>(), yard = new Set<number>(), lane = new Set<number>();
      for (const h of shrine.hearths) {
        const middle = Math.hypot(h.x - b.center.x, h.y - b.center.y) < 3, r = middle ? 13 : 6.5;
        for (let y = Math.floor(h.y - r); y <= h.y + r; y++)
          for (let x = Math.floor(h.x - r); x <= h.x + r; x++) if (Math.hypot(x - h.x, y - h.y) <= r && floorAt(x, y)) (middle ? court : yard).add(y * W + x);
      }
      for (const k of yard) court.add(k);
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          if (!floorAt(x, y) || court.has(y * W + x)) continue;
          const run = (dx: number, dy: number) => { let n = 1; for (const s of [-1, 1]) for (let k = 1; k <= 4 && floorAt(x + dx * s * k, y + dy * s * k); k++) n++; return n; };
          if (Math.min(run(1, 0), run(0, 1)) <= 3) lane.add(y * W + x);
        }
      const lay = (tiles: Set<number>, map: THREE.Texture, color: string, y: number, lift = 0) => {
        const PX = 8, cv = document.createElement("canvas");
        cv.width = W * PX;
        cv.height = H * PX;
        const cg = cv.getContext("2d")!;
        cg.fillStyle = "#000";
        cg.fillRect(0, 0, cv.width, cv.height);
        cg.filter = "blur(2px)";
        cg.fillStyle = "#fff";
        for (const k of tiles) cg.fillRect(((k % W) - 0.12) * PX, (Math.floor(k / W) - 0.12) * PX, PX * 1.24, PX * 1.24);
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(W, H, Math.ceil(W / 16), Math.ceil(H / 16)).rotateX(-Math.PI / 2),
          new THREE.MeshStandardMaterial({ map, color, alphaMap: new THREE.CanvasTexture(cv), alphaTest: 0.5, roughness: 0.9, ...(lift ? { emissive: new THREE.Color("#aeb6c6"), emissiveMap: map, emissiveIntensity: lift } : {}) }),
        );
        m.position.set(this.worldX(b, 0) - 0.5 + W / 2, y, this.worldZ(b, 0) - 0.5 + H / 2);
        m.receiveShadow = true;
        g.add(m);
      };
      for (const k of yard) court.delete(k);
      lay(court, tex("textures/aqueduct-cobbles.webp", Math.max(W, H) / 5), "#ffffff", 0.014);
      // The setts round a hearth out in the wards sit among snow, away from the square's lamps: frosted, so they don't read as a dark patch.
      lay(yard, tex("textures/aqueduct-cobbles.webp", Math.max(W, H) / 5), "#ffffff", 0.014, 1.5);
      lay(lane, tex("textures/aqueduct-snow.webp", Math.max(W, H) / 3), "#cfd3dc", 0.016);
    }
    // The quays are in use: a rowing boat tied up here and there with its mooring post on the bank,
    // and barrels and crates stacked in the yards beside the street.
    const boats: number[][] = [];
    for (let y = 2; y < b.height - 2; y++)
      for (let x = 2; x < W - 2; x++) {
        if (b.tiles[y * W + x] !== Tile.Water) continue;
        const bank = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).find(([dx, dy]) => { const t = b.tiles[(y + dy) * W + x + dx]; return t === Tile.Floor || t === Tile.High; });
        // Room to lie along the bank, clear of bridges.
        if (!bank || hash(y * W + x, 11) > 0.2 || Math.hypot(x - b.center.x, y - b.center.y) < 7) continue; // none in the fountain's basin
        const [ax, ay] = [bank[1], bank[0]];
        if (![-1, 1].every((s) => b.tiles[(y + ay * s) * W + x + ax * s] === Tile.Water)) continue;
        if (boats.some(([bx, by]) => Math.hypot(bx! - x, by! - y) < 11)) continue;
        let nearBridge = false;
        for (let dy = -3; dy <= 3 && !nearBridge; dy++)
          for (let dx = -3; dx <= 3; dx++) { const t = b.tiles[(y + dy) * W + x + dx]; if (t === Tile.Glow || t === Tile.Bridge) { nearBridge = true; break; } }
        if (nearBridge) continue;
        boats.push([x, y]);
        withModel(`${id}/rowing-boat`, (o) => {
          o.position.set(this.worldX(b, x) + bank[0] * 0.12, -0.16, this.worldZ(b, y) + bank[1] * 0.12);
          o.rotation.y = ax ? Math.PI / 2 : 0;
          o.scale.setScalar(0.8);
          g.add(o);
        });
        withModel(`${id}/mooring-post`, (o) => {
          o.position.set(this.worldX(b, x) + bank[0] * 0.62, 0, this.worldZ(b, y) + bank[1] * 0.62);
          o.scale.setScalar(0.8);
          g.add(o);
        });
      }
    const stacks: number[][] = [];
    for (const k of snow) {
      const x = k % W, y = (k - x) / W;
      const street = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dy]) => { const t = b.tiles[k + dy * W + dx]; return t === Tile.Floor || t === Tile.High; });
      if (!street || hash(k, 13) > 0.1 || stacks.some(([sx, sy]) => Math.hypot(sx! - x, sy! - y) < 9)) continue;
      stacks.push([x, y]);
      withModel(`${id}/barrels-crates`, (o) => {
        o.position.set(this.worldX(b, x), 0.05, this.worldZ(b, y));
        o.rotation.y = hash(k, 14) * 6.28;
        o.scale.setScalar(0.6);
        g.add(o);
      });
    }
    // Street lamps stand at the kerb in front of the houses, a few doors apart.
    const plot = new Set<number>();
    for (const [px, py, pw, pd] of shrine.plots) for (let yy = py!; yy < py! + pd!; yy++) for (let xx = px!; xx < px! + pw!; xx++) plot.add(yy * W + xx);
    const lit: number[][] = [];
    for (let y = 1; y < b.height - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const t = b.tiles[y * W + x];
        if (t !== Tile.Floor && t !== Tile.High) continue;
        const side = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).find(([dx, dy]) => plot.has((y + dy) * W + x + dx));
        if (!side || hash(y * W + x, 5) > 0.16 || lit.some(([lx, ly]) => Math.hypot(lx! - x, ly! - y) < 6)) continue;
        lit.push([x, y]);
        const up = t === Tile.High ? HIGH_Y : 0;
        withModel(`${id}/street-lamp`, (o) => {
          o.position.set(this.worldX(b, x) + side[0] * 0.38, up, this.worldZ(b, y) + side[1] * 0.38);
          g.add(o);
        });
      }
    for (const k of snow) {
      const x = k % W, y = (k - x) / W;
      const deep = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].every(([dx, dy]) => snow.has((y + dy!) * W + x + dx!));
      const h = hash(k, 1);
      if (!deep || h > 0.045 || this.low) continue;
      withModel(`${id}/${h < 0.02 ? "tree-lanterns" : "snow-drift"}`, (o) => {
        o.position.set(this.worldX(b, x), 0.1, this.worldZ(b, y));
        o.rotation.y = hash(k, 2) * 6.28;
        o.scale.setScalar(0.8 + hash(k, 3) * 0.3);
        g.add(o);
      });
    }
  }

  /** A scatter of flat-shaded rocks, drawn as one instanced mesh. Each: x, y (centre), z, size, squash, tint 0..1. */
  private addRocks(g: THREE.Group, rocks: number[][], dark: THREE.Color, light: THREE.Color) {
    if (!rocks.length) return;
    const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), rocks.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    rocks.forEach((r, i) => {
      e.set(r[5]! * 2.1, r[5]! * 6.3 + i, r[3]! * 3.7);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(r[0]!, r[1]!, r[2]!), q, new THREE.Vector3(r[3]!, r[3]! * r[4]!, r[3]!));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.copy(dark).lerp(light, r[5]!));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }

  /**
   * A quarry's obstacles. Two walls side by side, on their own, are the foot of an old crane; any other wall is a tall uncut block.
   * Boulders are stacks of sawn blocks, and the ones furthest out half-carved lamp posts. Until a model is in, plain
   * blocks stand for it.
   */
  private addQuarryPiece(b: Board, x: number, y: number) {
    const at = (dx: number, dy: number) => b.tile({ x: x + dx, y: y + dy }), wall = at(0, 0) === Tile.Wall;
    // The pair's left tile, with nothing else walled round the two: in an alcove's wall, a crane would look like a gap.
    const pair = (l: number) => at(l, 0) === Tile.Wall && at(l + 1, 0) === Tile.Wall && ![-1, 0, 1].some((dy) => [-1, 0, 1, 2].some((dx) => (dy !== 0 || dx < 0 || dx > 1) && at(l + dx, dy) === Tile.Wall));
    if (wall && pair(-1)) return;
    const crane = wall && pair(0), far = Math.hypot(x - b.center.x, y - b.center.y) > 13;
    const name = crane ? "crane" : wall ? "cliff" : far ? "post" : "blocks";
    const group = new THREE.Group();
    group.position.set(this.worldX(b, x) + (crane ? 0.5 : 0), this.ledged?.has(y * b.width + x) ? HIGH_Y : 0, this.worldZ(b, y));
    // The far half of the map is the near half turned round, so its pieces are turned round too.
    const turned = y > b.center.y || (y === b.center.y && x > b.center.x);
    group.rotation.y = (crane ? 0 : ((x * 7 + y * 13) % 8) * (Math.PI / 4)) + (turned ? Math.PI : 0);
    this.shrineGroup.add(group);
    const size = { crane: [1.9, 1, 0.9], cliff: [1, 2.6, 1], post: [0.5, 2.1, 0.5], blocks: [1, 0.9, 1] }[name] as [number, number, number];
    const plain = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color: "#b5764a", roughness: 0.95 }));
    plain.position.y = size[1] / 2;
    plain.castShadow = plain.receiveShadow = true;
    group.add(plain);
    withModel(`ember-quarry/${name}`, (o) => {
      group.remove(plain);
      group.add(o);
    });
  }

  private addProp(kind: PropKind, x: number, z: number, height: number, footprint: number, seed: number) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.userData = { height, footprint };
    this.shrineGroup.add(group);
    this.propSlots.push({ kind, group, seed });
    this.fillProp(kind, group, seed);
  }

  private fillProp(kind: PropKind, group: THREE.Group, seed: number) {
    group.clear();
    const { height, footprint } = group.userData as { height: number; footprint: number };
    const rnd = (k: number) => fract(Math.sin(seed * 91.7 + k * 13.1) * 43758.5);
    const proc = makeTileProp(kind, height, seed);
    if (proc) {
      group.add(PLANT_PROPS.has(kind) ? asPlant(proc) : proc);
      return;
    }
    const model = models[kind as ModelName];
    if (model) {
      const m = model.clone();
      const tint = this.theme.tint;
      if (tint)
        m.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) {
            const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
            mat.color.multiply(new THREE.Color(tint));
            mesh.material = mat;
          }
        });
      const a = model.userData.aspect as { w: number; d: number };
      // Scale to the height, but never wider than the footprint.
      const sc = Math.min(height, footprint / Math.max(a.w, a.d, 0.01));
      m.scale.multiplyScalar(sc * (0.9 + rnd(1) * 0.2));
      m.rotation.y = kind === "monolith" ? Math.round(rnd(2) * 4) * (Math.PI / 2) : rnd(2) * Math.PI * 2;
      group.add(m);
    } else if (kind === "monolith") {
      const m = new THREE.Mesh(new THREE.BoxGeometry(footprint * 0.8, height, footprint * 0.8), new THREE.MeshStandardMaterial({ color: "#6c6478", roughness: 0.9 }));
      m.position.y = height / 2;
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    } else if (kind === "boulder") {
      const geo = new THREE.SphereGeometry(0.42, 24, 16);
      geo.scale(1, 0.75, 1);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#77707a", roughness: 1 }));
      m.position.y = 0.32;
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    if (kind === "monolith" && height > 3) {
      // The tall corner monoliths carry a rune light.
      const gl = glowSprite("#8fd8ff", 0.9, 0.3);
      gl.position.y = height * 0.6;
      group.add(gl);
    }
  }

  private refreshBrazier() {
    this.brazierSlot.clear();
    if (this.castle) {
      // The castle's beacon: an iron bowl on a round of its own stone.
      const slot = this.brazierSlot;
      withModel("castle-rise/beacon", (o) => {
        slot.clear();
        // Its bed of coals.
        const coals = new THREE.Mesh(new THREE.CircleGeometry(1.12, 32), new THREE.MeshBasicMaterial({ color: "#ff8a2a" }));
        coals.rotation.x = -Math.PI / 2;
        coals.position.y = 1.72;
        slot.add(o, coals);
      });
    }
    const model = models.brazier;
    if (model) {
      const m = model.clone();
      const a = model.userData.aspect as { w: number; d: number };
      m.scale.multiplyScalar(Math.min(2.2, 3.2 / Math.max(a.w, a.d)));
      this.brazierSlot.add(m);
    } else {
      const mat = new THREE.MeshStandardMaterial({ color: "#8d8494", roughness: 0.8 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 1.0, 24), mat);
      base.position.y = 0.5;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.8, 0.7, 32, 1, true), mat);
      bowl.position.y = 1.35;
      (bowl.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      for (const m of [base, bowl]) {
        m.castShadow = m.receiveShadow = true;
        this.brazierSlot.add(m);
      }
    }
  }

  /** Rook's house: the art thread's model once it has loaded, the block-out until then. */
  /** The time of day applied over the island's theme, if any. */
  private lightKey = "";
  /** A place to walk (see Theme.place): no banking rim, no reach square. */
  private isPlace = false;
  /** The Willing Girl's slot, the flowers at her foot, and the walk they were last dressed for. */
  private statueSlot: THREE.Group | null = null;
  private flowers: THREE.Group | null = null;
  private statueWalk = -1;
  /** Ribbons from walk 3 on, fresh flowers in walk 5. */
  private dressStatue(walk: number) {
    if (!this.statueSlot || walk === this.statueWalk) return;
    this.statueWalk = walk;
    const slot = this.placeSlots.find((q) => q.group === this.statueSlot);
    const want = walk >= 3 ? "willing-girl-ribbons" : "willing-girl";
    if (slot && slot.model !== want) {
      slot.model = want;
      slot.group.userData.filled = false;
      this.fillHouse();
    }
    if (this.flowers) this.flowers.visible = walk === 5;
  }
  /** Place models (the house, the yard props): a block-out in each slot until the model loads. */
  private placeSlots: { group: THREE.Group; model: string }[] = [];
  /** Lit windows for this walk's light (dusk and night). */
  private windowsOn = false;
  /**
   * Hesta's snack bubble (Ladi; art and timing from the cast thread): a small bubble by her head
   * with a honey drop in it, which loses a bite each time her hand reaches her mouth, leaves crumbs
   * and a sparkle, and goes. `t` is the snack clip's own time, null when she isn't snacking, and
   * then the bubble drops at once.
   */
  private stepSnack(rig: PlayerRig, t: number | null) {
    if (t === null || t < SNACK.in || t >= SNACK.outTo) {
      if (rig.snack) rig.snack.visible = false;
      return;
    }
    if (!rig.snack) {
      const map = new THREE.TextureLoader().load("sprites/snack-bubble.png");
      map.colorSpace = THREE.SRGBColorSpace;
      map.repeat.set(1 / SNACK.frames, 1);
      rig.snack = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
      // Hung by its tail tip, up and to the right of her head, past the end of her name tag.
      rig.snack.center.set(28 / 256, 1 - 226 / 256);
      rig.snack.position.set(1.7, 2.0, 0);
      rig.snack.renderOrder = 20;
      rig.root.add(rig.snack);
    }
    const b = rig.snack, mat = b.material;
    let frame = 0, since = t - SNACK.in;
    SNACK.bites.forEach((at, i) => {
      if (t >= at) (frame = i + 1), (since = t - at);
    });
    mat.map!.offset.x = frame / SNACK.frames;
    // Pops in with a little overshoot, bumps on each bite, shrinks and fades at the end.
    const pop = Math.min(1, (t - SNACK.in) / 0.18);
    let k = pop < 1 ? 1.12 * Math.sin((pop * Math.PI) / 1.7) / Math.sin(Math.PI / 1.7) : 1;
    if (frame >= 1 && frame <= 4 && since < 0.1) k *= 1.06;
    const out = Math.min(1, Math.max(0, (t - SNACK.outFrom) / (SNACK.outTo - SNACK.outFrom)));
    b.visible = true;
    b.scale.setScalar(SNACK.size * k * (1 - 0.5 * out));
    mat.opacity = 1 - out;
  }
  /**
   * Hesta's stone cast (Ladi): she raises a hand and snaps it shut. At the snap a green-brown glow
   * pulses on her and holds to the end of the move, and a thin ring runs out from her over the
   * ground until it's out of view. One cast for all the wisps she stones together.
   */
  private stoneCast(playerId: number, time: number) {
    const rig = this.players.get(playerId);
    if (!rig || (rig.stoneCast && time - rig.stoneCast.at < 3)) return;
    (rig.body?.userData.anim as CastAnim | undefined)?.cast();
    if (rig.stoneCast) {
      rig.root.remove(rig.stoneCast.glow);
      this.scene.remove(rig.stoneCast.ring);
    }
    const glow = glowSprite("#5f7a1e", 5.2, 0);
    glow.position.y = 1.1;
    rig.root.add(glow);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1, 128),
      new THREE.MeshBasicMaterial({ color: "#b4c45a", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    ring.renderOrder = 3;
    this.scene.add(ring);
    rig.stoneCast = { at: time, glow, ring };
  }
  private stepStoneCast(rig: PlayerRig, time: number) {
    const c = rig.stoneCast;
    if (!c) return;
    const t = time - c.at - STONE_CAST.snap;
    // The glow: up fast at the snap, held, then away as her hand comes down.
    const up = Math.min(1, Math.max(0, t / 0.08)), down = Math.min(1, Math.max(0, (t - STONE_CAST.hold) / 0.35));
    c.glow.material.opacity = up * (1 - down);
    c.glow.scale.setScalar(5.2 * (0.75 + 0.25 * up + 0.08 * Math.sin(time * 14)));
    // The ring: from her feet outward at a steady run, thinning as it goes, gone past the edge of any view.
    const r = Math.max(0, t) * STONE_CAST.speed;
    c.ring.visible = t > 0 && r < STONE_CAST.reach;
    c.ring.position.x = rig.root.position.x;
    c.ring.position.z = rig.root.position.z;
    // Kept about a sixth of a tile wide however far out it is.
    const inner = Math.max(0, 1 - 0.16 / Math.max(r, 0.2));
    if (c.ring.visible) {
      c.ring.geometry.dispose();
      c.ring.geometry = new THREE.RingGeometry(inner, 1, 128);
      c.ring.scale.setScalar(Math.max(r, 0.01));
      (c.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.min(1, 1.25 - r / STONE_CAST.reach);
    }
    if (t > STONE_CAST.reach / STONE_CAST.speed + 0.5) {
      rig.root.remove(c.glow);
      this.scene.remove(c.ring);
      delete rig.stoneCast;
    }
  }
  /** The lake path's lamps: each its own lantern, so one can gutter or go dark while the rest burn. */
  private pathLamps: { slot: THREE.Group; glow: THREE.Sprite; core: THREE.Sprite; mats: THREE.MeshStandardMaterial[]; state: "off" | "lit" | "gutter" | "dead"; seed: number }[] = [];
  private lampWalk = 1;
  /** Sets each lamp for this walk and light: off by day, lit at dusk and night, bar the walk's guttering and dead ones. */
  private dressLamps() {
    const odd = LAMP_ODD[this.lampWalk] ?? {};
    this.pathLamps.forEach((l, i) => {
      if (!l.slot.userData.filled) return;
      if (!l.mats.length)
        l.slot.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const mat = (m.material = (m.material as THREE.MeshStandardMaterial).clone());
          mat.userData.paint = { map: mat.emissiveMap, k: mat.emissiveIntensity };
          l.mats.push(mat);
        });
      const state = odd.dead?.includes(i) ? "dead" : !this.windowsOn ? "off" : odd.gutter?.includes(i) ? "gutter" : "lit";
      if (state === l.state) return;
      l.state = state;
      const on = state === "lit" || state === "gutter";
      for (const mat of l.mats) {
        mat.emissiveMap = on ? lampLit() : mat.userData.paint.map;
        mat.emissiveIntensity = on ? 1 : mat.userData.paint.k * (state === "dead" ? 0.5 : 1);
        mat.emissive = new THREE.Color("#ffffff");
        mat.needsUpdate = true;
      }
      l.glow.material.opacity = on ? 0.55 : 0;
      l.core.material.opacity = on ? 0.95 : 0;
    });
  }
  /** A guttering lamp flickers: mostly low, with fits of brightness. */
  private flickerLamps(time: number) {
    for (const l of this.pathLamps) {
      if (l.state !== "gutter") continue;
      const k = 0.25 + 0.75 * Math.max(0, Math.sin(time * 9 + l.seed) * Math.sin(time * 2.3 + l.seed * 2)) ** 0.6;
      for (const mat of l.mats) mat.emissiveIntensity = k;
      l.glow.material.opacity = 0.55 * k;
      l.core.material.opacity = 0.95 * k;
    }
  }
  private fillHouse() {
    setWindows(this.windowsOn);
    queueMicrotask(() => this.dressLamps());
    for (const s of this.placeSlots) {
      const m = models[s.model];
      if (!m || s.group.userData.filled) continue;
      s.group.clear();
      const c = m.clone();
      // The pit wall runs light at the lip to black at the bottom: clamped, so no light band wraps in below (maps thread).
      if (s.model === "sieve-well-pit")
        c.traverse((o) => {
          const t = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined)?.map;
          if (t && t.wrapT !== THREE.ClampToEdgeWrapping) (t.wrapT = THREE.ClampToEdgeWrapping), (t.needsUpdate = true);
        });
      s.group.add(c);
      s.group.userData.filled = true;
    }
  }
  /** A slot for a place model at (x, z), turned `rot`, showing `blockout` until the model is in. */
  /**
   * The storm string (run 5): static, so it reads as Kes's storm light (Ladi). A jagged violet
   * line runs from her lantern to the head wisp and on from wisp to wisp, and every few seconds a
   * spark jumps down it from her lantern, each wisp cracking white-violet as it passes. It sparks
   * whether or not she is pulling; a wisp that joins gets a bigger crack. Looks only, no rule.
   */
  private storm: { links: { segs: THREE.Mesh[]; halo: THREE.Mesh }[]; nodes: { flash: THREE.Sprite; spokes: THREE.Mesh[] }[]; flash: THREE.Sprite; had: number[]; flashAt: number; all: THREE.Object3D[] } | null = null;
  private stepStormString(ids: number[], live: boolean, at: Map<number, THREE.Vector3>, time: number, lantern: THREE.Vector3 | null) {
    if (!ids.length && !lantern && !this.storm) return;
    if (!this.storm) {
      const flash = glowSprite(STORM.light, 3.2, 0);
      this.scene.add(flash);
      this.storm = { links: [], nodes: [], flash, had: [], flashAt: -9, all: [flash] };
    }
    const s = this.storm;
    const up = new THREE.Vector3(0, 1, 0);
    const rnd = (n: number) => {
      const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const lay = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number) => {
      const dir = b.clone().sub(a), len = dir.length();
      m.visible = len > 0.02;
      if (!m.visible) return;
      m.position.copy(a).lerp(b, 0.5);
      m.scale.set(r, len, r);
      m.quaternion.setFromUnitVectors(up, dir.divideScalar(len));
    };
    // The chain: her lantern, then each strung wisp. A link too long to be hers (she is away across the ground) is left out.
    const pts: (THREE.Vector3 | undefined)[] = [lantern ?? undefined, ...ids.map((id) => at.get(id))];
    // The spark: sets off from the lantern every STORM.every seconds and takes STORM.hop to cross each link.
    const since = time % STORM.every;
    // The jags are redrawn several times a second, so the line crackles.
    const frame = Math.floor(time / 0.09);
    for (let i = 0; i < Math.max(s.nodes.length, pts.length); i++) {
      let n = s.nodes[i];
      const p = pts[i];
      if (!n) {
        const mat = new THREE.MeshBasicMaterial({ color: "#f1e6ff", transparent: true, depthWrite: false, fog: false, toneMapped: false });
        const geo = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true);
        n = { flash: glowSprite("#e9dcff", 1.6, 0), spokes: Array.from({ length: 4 }, () => new THREE.Mesh(geo, mat.clone())) };
        for (const sp of n.spokes) sp.renderOrder = 7;
        this.scene.add(n.flash, ...n.spokes);
        s.all.push(n.flash, ...n.spokes);
        s.nodes[i] = n;
      }
      // How lit this node is: 1 as the spark arrives, gone a moment after. Nothing strung: only her lantern spits.
      const k = (since - i * STORM.hop) / STORM.crack;
      const lit = p && k >= 0 && k < 1 && (ids.length > 0 || i === 0) ? 1 - k : 0;
      n.flash.visible = lit > 0;
      if (p) n.flash.position.copy(p);
      n.flash.material.opacity = lit;
      n.flash.scale.setScalar((i === 0 ? 1.1 : 1.7) * (0.7 + 0.6 * (1 - lit)));
      n.spokes.forEach((sp, j) => {
        sp.visible = lit > 0 && !!p;
        if (!sp.visible) return;
        const seed = Math.floor(time / STORM.every) * 31 + i * 7 + j;
        const a = rnd(seed) * Math.PI * 2, tilt = (rnd(seed + 0.5) - 0.3) * 1.2, len = (i === 0 ? 0.35 : 0.6) * (0.6 + rnd(seed + 0.9));
        const d = new THREE.Vector3(Math.cos(a) * Math.cos(tilt), Math.sin(tilt), Math.sin(a) * Math.cos(tilt));
        // A bent spoke would be better; a short straight one at a fresh angle each time reads as a spark at this size.
        lay(sp, p!.clone().addScaledVector(d, 0.15), p!.clone().addScaledVector(d, 0.15 + len), 0.025);
        (sp.material as THREE.MeshBasicMaterial).opacity = lit;
      });
    }
    for (let i = 0; i < Math.max(s.links.length, pts.length - 1); i++) {
      let l = s.links[i];
      const a = pts[i], b = pts[i + 1];
      const far = i === 0 && a && b && a.distanceTo(b) > STORM.leash;
      if (!a || !b || far) {
        if (l) (l.halo.visible = false), l.segs.forEach((m) => (m.visible = false));
        continue;
      }
      if (!l) {
        const geo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
        // A solid violet core (pale ground washes out a line that is only light), in a soft glow.
        const core = new THREE.MeshBasicMaterial({ color: STORM.line, transparent: true, depthWrite: false, fog: false, toneMapped: false });
        const halo = new THREE.MeshBasicMaterial({ color: STORM.light, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
        l = { segs: Array.from({ length: STORM.jags }, () => new THREE.Mesh(geo, core)), halo: new THREE.Mesh(geo, halo) };
        // Each link has its own colour, so one can whiten as the spark crosses it.
        const own = core.clone();
        for (const m of l.segs) (m.material = own), (m.renderOrder = 6);
        this.scene.add(l.halo, ...l.segs);
        s.all.push(l.halo, ...l.segs);
        s.links[i] = l;
      }
      // The spark is on this link between leaving node i and reaching node i + 1.
      const k = (since - i * STORM.hop) / STORM.hop;
      const hot = k >= 0 && k < 1.3 ? 1 - Math.max(0, k - 1) / 0.3 : 0;
      // The lantern's link is fainter than the string itself: it shows whose it is, not a fourth wisp.
      const base = i === 0 ? 0.45 : live ? 1 : 0.75;
      const dir = b.clone().sub(a), len = dir.length() || 1;
      const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      const amp = (0.1 + 0.16 * hot) * Math.min(1, len / 2);
      const pt = (j: number) => {
        const t = j / STORM.jags;
        const p = a.clone().lerp(b, t);
        if (j > 0 && j < STORM.jags) p.addScaledVector(side, (rnd(frame * 13 + i * 5 + j) - 0.5) * 2 * amp).setY(p.y + (rnd(frame * 17 + i * 3 + j) - 0.5) * amp);
        return p;
      };
      const mat = l.segs[0]!.material as THREE.MeshBasicMaterial;
      mat.color.set(STORM.line).lerp(new THREE.Color("#f1e6ff"), hot);
      mat.opacity = Math.min(1, base + hot);
      let prev = pt(0);
      l.segs.forEach((m, j) => {
        const next = pt(j + 1);
        lay(m, prev, next, (i === 0 ? 0.035 : live ? 0.075 : 0.05) * (1 + hot * 0.6));
        prev = next;
      });
      lay(l.halo, a, b, i === 0 ? 0.12 : live ? 0.3 : 0.18);
      (l.halo.material as THREE.MeshBasicMaterial).opacity = (i === 0 ? 0.12 : live ? 0.4 : 0.2) + hot * 0.3;
    }
    // A wisp joins: a bigger crack on it.
    const joined = ids.find((id) => !s.had.includes(id));
    if (joined !== undefined && at.get(joined)) {
      s.flashAt = time;
      s.flash.position.copy(at.get(joined)!);
    }
    s.had = [...ids];
    const k = (time - s.flashAt) / STORM.flash;
    s.flash.visible = k >= 0 && k < 1;
    if (s.flash.visible) {
      s.flash.material.opacity = (1 - k) * 0.95;
      s.flash.scale.setScalar(2 + k * 3.4);
    }
  }

  /** Run 8: the shimmer over each well, and the morning's colour draining to grey-white as the supply comes. */
  private wellRings: THREE.Mesh[] = [];
  private sieveOn = false;
  private stepSieve(st: DrawState, time: number) {
    const sv = st.sieve;
    if (!sv) {
      if (this.sieveOn) {
        this.sieveOn = false;
        const th = themeFor(st.shrine.id);
        this.hemi.color.set(th.hemi[0]);
        this.sun.color.set(th.sun[0]);
        this.hemi.intensity = this.dayLight.hemi;
        this.sun.intensity = this.dayLight.sun;
      }
      return;
    }
    this.sieveOn = true;
    // The pull's wind-up: every well's ring closes inward, all at once, and holds small and bright.
    const pull = sv.pull;
    if (pull && !this.pullFx) this.pullFx = { at: time, phase: pull.phase };
    if (pull && this.pullFx && this.pullFx.phase !== pull.phase) {
      this.pullFx = { at: time, phase: pull.phase };
      if (pull.phase === "hold" && pull.loud) this.startSnap(st, pull, time);
    }
    if (!pull) this.pullFx = null;
    this.stepSnap(st, time);
    this.stepTugFx(st, time);
    // The tug: cold rings closing inward over every well, again and again, for the whole of it; gone in the silence after.
    if (this.pullFx && (this.pullFx.phase === "tug" || this.pullFx.phase === "after")) {
      const tug = this.pullFx.phase === "tug", since = time - this.pullFx.at;
      this.wellRings.forEach((r, i) => {
        const m = r.material as THREE.MeshBasicMaterial;
        m.color.set(this.sieveDressed ? PULL_DARK : PULL_COLD);
        r.visible = true;
        const c = (time * 1.4 + i * 0.13) % 1;
        // Closing in on the lip, again and again, brightest as it reaches it.
        m.opacity = tug ? (0.35 + 0.65 * c) * Math.min(1, since / 0.3) : Math.max(0, 0.8 * (1 - since / 0.5));
        r.scale.setScalar(tug ? 2.2 - 1.2 * c * c : 1);
      });
      return this.lightSieve(sv, time);
    }
    if (this.pullFx) {
      const wind = this.pullFx.phase === "wind", k = Math.min(1, (time - this.pullFx.at) / 1.8);
      this.wellRings.forEach((r) => {
        const m = r.material as THREE.MeshBasicMaterial;
        // The second take: a cold colour, not the warm one of wisps and fire.
        m.color.set(pull!.loud ? PULL_COLD : "#ffb53a");
        r.visible = true;
        m.opacity = wind ? 0.35 + 0.5 * k : 0.9 * (1 - Math.min(1, (time - this.pullFx!.at) / 1.6));
        r.scale.setScalar(wind ? 1.9 - 1.3 * k * k : 0.6);
      });
      return this.lightSieve(sv, time);
    }
    this.wellRings.forEach((r, i) => {
      (r.material as THREE.MeshBasicMaterial).color.set("#ffb53a");
      const on = !!sv.warn?.includes(i);
      const m = r.material as THREE.MeshBasicMaterial;
      m.opacity += ((on ? 0.3 + 0.2 * Math.sin(time * 11 + i) : 0) - m.opacity) * 0.15;
      r.visible = m.opacity > 0.01;
      r.scale.setScalar(0.9 + 0.1 * Math.sin(time * 5 + i * 2));
    });
    this.lightSieve(sv, time);
  }
  private pullFx: { at: number; phase: string } | null = null;
  /** The drawn Sieve: its paving is pale, so the tug's rings and dust are drawn dark on it (gameplay thread). */
  private sieveDressed = false;
  /**
   * The tug's dust: streaks of chalk dust skimming the ground into every well, faster as they near
   * it, for the whole of the tug; they settle in the silence after. Sized to read at island view.
   */
  private tugDust: { mesh: THREE.InstancedMesh; p: { x: number; z: number; w: number; v: number }[]; floor: THREE.Vector2[]; wells: THREE.Vector3[]; mouth: number[]; endAt: number } | null = null;
  private stepTugFx(st: DrawState, time: number) {
    const ph = st.sieve?.pull?.phase;
    const on = ph === "tug";
    if (!on && !this.tugDust) return;
    const b = st.shrine.board;
    if (!this.tugDust) {
      const N = this.low ? 120 : 240;
      // A streak, wide at its head (toward the well) and thinning to nothing behind.
      const geo = new THREE.BufferGeometry();
      const hw = this.sieveDressed ? 0.15 : 0.09;
      geo.setAttribute("position", new THREE.Float32BufferAttribute([-hw, 0, 0.5, hw, 0, 0.5, 0, 0, -0.5], 3));
      geo.setIndex([0, 2, 1]);
      const mat = new THREE.MeshBasicMaterial({ color: this.sieveDressed ? "#26364c" : "#eef4fb", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.InstancedMesh(geo, mat, N);
      mesh.renderOrder = 3;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      const floor: THREE.Vector2[] = [];
      for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (b.tile({ x, y }) === Tile.Floor) floor.push(new THREE.Vector2(this.worldX(b, x), this.worldZ(b, y)));
      const wells = this.wellRings.map((r) => r.getWorldPosition(new THREE.Vector3()));
      const p = Array.from({ length: N }, () => ({ x: 0, z: 0, w: 0, v: 0 }));
      this.tugDust = { mesh, p, floor, wells, mouth: (st.shrine.wells ?? []).map((q) => q.r), endAt: -1 };
      for (const d of p) this.seedDust(d);
    }
    const D = this.tugDust;
    if (!on && D.endAt < 0) D.endAt = time;
    const fade = D.endAt < 0 ? 1 : 1 - (time - D.endAt) / 0.7;
    if (fade <= 0) {
      this.scene.remove(D.mesh);
      D.mesh.dispose();
      this.tugDust = null;
      return;
    }
    const dt = Math.min(0.05, time - (D.mesh.userData.t ?? time));
    D.mesh.userData.t = time;
    (D.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();
    D.p.forEach((d, i) => {
      const w = D.wells[d.w]!, R = D.mouth[d.w] ?? 1;
      const dx = w.x - d.x, dz = w.z - d.z, dist = Math.hypot(dx, dz) || 1, out = Math.max(0.05, dist - R);
      // Every streak runs at its own well's mouth, quicker and longer the nearer it gets; slows to nothing once the tug is over.
      const speed = (d.v + 7 / (out + 0.5)) * (D.endAt < 0 ? 1 : fade * 0.3);
      d.x += (dx / dist) * speed * dt;
      d.z += (dz / dist) * speed * dt;
      if (out < 0.15 && D.endAt < 0) this.seedDust(d);
      q.setFromAxisAngle(up, Math.atan2(dx, dz));
      sc.set(1.2, 1, Math.min(out + 0.3, 0.9 + Math.min(3.2, speed * 0.32)));
      m.compose(new THREE.Vector3(d.x, 0.06 + (i % 5) * 0.01, d.z), q, sc);
      D.mesh.setMatrixAt(i, m);
    });
    D.mesh.instanceMatrix.needsUpdate = true;
  }
  private seedDust(d: { x: number; z: number; w: number; v: number }) {
    const D = this.tugDust!;
    // Out on the chalk round one of the wells, and drawn to that one.
    for (let tries = 0; tries < 8; tries++) {
      const j = Math.floor(Math.random() * D.wells.length), w = D.wells[j]!, R = D.mouth[j] ?? 1;
      const a = Math.random() * Math.PI * 2, r = R + 1.2 + Math.random() * 6.5;
      d.x = w.x + Math.cos(a) * r;
      d.z = w.z + Math.sin(a) * r;
      d.w = j;
      if (D.floor.some((f) => Math.abs(f.x - d.x) < 0.5 && Math.abs(f.y - d.z) < 0.5)) break;
    }
    d.v = 0.6 + Math.random() * 1.2;
  }
  /** The second take's snap: when it came, a pale streak from each wisp's old spot, and a taut thread from each wisp down its well while everything holds. */
  private snapFx: { at: number; streaks: { m: THREE.Mesh; from: THREE.Vector3; id: number }[]; threads: { line: THREE.Mesh; id: number; well: THREE.Vector3 }[]; endAt: number } | null = null;
  private startSnap(st: DrawState, pull: NonNullable<NonNullable<DrawState["sieve"]>["pull"]>, time: number) {
    this.clearSnap();
    const b = st.shrine.board;
    const wells = this.wellRings.map((r) => r.getWorldPosition(new THREE.Vector3()));
    const streaks = pull.moved.map((m) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.34, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: "#f4f8ff", transparent: true, opacity: 0.85, depthWrite: false }));
      mesh.renderOrder = 4;
      this.scene.add(mesh);
      return { m: mesh, from: new THREE.Vector3(this.worldX(b, m.x), 0.9, this.worldZ(b, m.y)), id: m.id };
    });
    const threads = st.snap.wisps
      .filter((w) => !w.away)
      .map((w) => {
        const pos = new THREE.Vector3(this.worldX(b, w.x), 0, this.worldZ(b, w.y));
        const i = wells.reduce((best, q, j) => (q.distanceTo(pos) < wells[best]!.distanceTo(pos) ? j : best), 0);
        const line = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: "#26405e", transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
        line.renderOrder = 6;
        this.scene.add(line);
        return { line, id: w.id, well: wells[i]!.clone().setY(-2.2) };
      });
    this.snapFx = { at: time, streaks, threads, endAt: -1 };
  }
  private clearSnap() {
    if (!this.snapFx) return;
    for (const s of this.snapFx.streaks) this.scene.remove(s.m);
    for (const t of this.snapFx.threads) this.scene.remove(t.line);
    this.snapFx = null;
  }
  private stepSnap(st: DrawState, time: number) {
    const fx = this.snapFx;
    if (!fx) return;
    const k = time - fx.at;
    if (st.sieve?.pull?.phase !== "hold" && fx.endAt < 0) fx.endAt = time;
    const fade = fx.endAt < 0 ? 1 : 1 - (time - fx.endAt) / 0.8;
    if (fade <= 0 && k > 1.5) return this.clearSnap();
    const place = (m: THREE.Mesh, a: THREE.Vector3, z: THREE.Vector3) => {
      m.position.copy(a).lerp(z, 0.5);
      m.scale.set(1, Math.max(0.001, a.distanceTo(z)), 1);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), z.clone().sub(a).normalize());
    };
    // The streak: from where it was to where it is, thin at the old spot, fading over a second and a half.
    for (const s of fx.streaks) {
      const rig = this.wisps.get(s.id);
      if (!rig) continue;
      place(s.m, s.from, rig.root.position.clone().setY(Math.max(0.6, rig.root.position.y)));
      (s.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - k / 1.5));
      s.m.visible = k < 1.5;
    }
    // The threads: taut, from every wisp down into its well, once it has landed.
    for (const t of fx.threads) {
      const rig = this.wisps.get(t.id);
      if (!rig) continue;
      place(t.line, rig.root.position, t.well);
      (t.line.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(1, (k - 0.45) / 0.3)) * 0.95 * Math.max(0, fade);
    }
  }
  private lightSieve(sv: NonNullable<DrawState["sieve"]>, time = 0) {
    // Warm morning to a flat grey-white: the sun cools and weakens, the sky's own light makes up the brightness.
    const k = sv.drain ?? 0;
    this.sun.color.set(SIEVE_LIGHT.sun[0]).lerp(SIEVE_COLD.sun, k);
    this.hemi.color.set(SIEVE_LIGHT.sky[0]).lerp(SIEVE_COLD.sky, k);
    // At the snap the chalk dims for a moment.
    const dip = this.snapFx ? Math.max(0, 1 - (time - this.snapFx.at) / 1.1) : 0;
    const dim = 1 - 0.55 * Math.sin(Math.min(1, dip * 3) * Math.PI * 0.5) * dip;
    this.sun.intensity = (SIEVE_LIGHT.sun[1] + (SIEVE_LIGHT.sun[2] - SIEVE_LIGHT.sun[1]) * k) * dim;
    this.hemi.intensity = (SIEVE_LIGHT.sky[1] + (SIEVE_LIGHT.sky[2] - SIEVE_LIGHT.sky[1]) * k) * dim;
  }

  /** Optional run 1, Granny's rematch: the chalk wall by the pool, with the score on it (rematch-dress.ts). */
  private rematchFx: RematchFx | null = null;
  private stepRematch(st: DrawState) {
    const o = st.opt?.id === "o1" ? st.opt : undefined;
    if (!o) {
      this.rematchFx?.dispose();
      this.rematchFx = null;
      return;
    }
    if (!this.rematchFx) this.scene.add((this.rematchFx = new RematchFx()).all);
    this.rematchFx.step(o);
  }

  /** Optional run 2, Lumi's lesson with Kes: the Cove's flats, its tide and its standing stones (cove-dress.ts). The light goes as the run does. */
  private coveFx: CoveFx | null = null;
  private stepCove(st: DrawState, time: number) {
    const o = st.opt?.id === "o2" ? st.opt : undefined;
    if (!o) {
      if (this.coveFx) {
        this.coveFx.dispose();
        this.coveFx = null;
        this.renderer.toneMappingExposure = this.dayLight.exposure;
        this.sun.intensity = this.dayLight.sun;
      }
      return;
    }
    if (!this.coveFx) this.scene.add((this.coveFx = new CoveFx()).all);
    const light = this.coveFx.step(o, time);
    this.renderer.toneMappingExposure = this.dayLight.exposure * light;
    this.sun.intensity = this.dayLight.sun * (0.5 + 0.5 * light);
  }

  /** Optional run 3c, Kes's rematch on the Fell: the wind's course, its streaks and stakes, and the marks by the vanes (kite-dress.ts). */
  private kiteFx: KiteFx | null = null;
  private stepKite(st: DrawState, time: number) {
    const o = st.opt?.id === "o3c" ? st.opt : undefined;
    if (!o) {
      this.kiteFx?.dispose();
      this.kiteFx = null;
      return;
    }
    if (!this.kiteFx) this.scene.add((this.kiteFx = new KiteFx()).all);
    this.kiteFx.step(o, time);
  }

  /** Optional run 3b, Tidepool Steps: the terraces, their kerbs and stairs, the strips' tide and the weirs (tidepool-dress.ts). */
  private tidepoolFx: TidepoolFx | null = null;
  private stepTidepool(st: DrawState, time: number) {
    const o = st.opt?.id === "o3b" ? st.opt : undefined;
    if (!o) {
      this.tidepoolFx?.dispose();
      this.tidepoolFx = null;
      return;
    }
    if (!this.tidepoolFx) this.scene.add((this.tidepoolFx = new TidepoolFx()).all);
    this.tidepoolFx.step(o, time);
  }

  /** Run 9, the rescue: the cloud sea and its wall, the patch, the landing, the boats and the lamps (rescue-dress.ts). */
  private rescueFx: RescueFx | null = null;
  private stepRescue(st: DrawState, time: number) {
    const r = st.rescue;
    if (!r || !st.shrine.landing || st.shrine.deck) {
      if (this.rescueFx) {
        this.rescueFx.dispose();
        this.rescueFx = null;
        for (const rig of this.wisps.values()) rig.root.visible = true;
        for (const rig of this.players.values()) rig.root.visible = rig.lantern.visible = true;
      }
      return;
    }
    if (!this.rescueFx) {
      loadVillagers();
      this.rescueFx = new RescueFx(glowSprite, (n) => models[n], villagerRig);
      this.scene.add(this.rescueFx.all);
    }
    // No fire burns at the slip.
    this.brazierLight.intensity = 0;
    const b = st.shrine.board;
    this.rescueFx.step({ r, t: st.t, time, half: { w: b.width / 2, h: b.height / 2 }, wisps: this.wisps, players: this.players });
  }

  private fightLast = 0;
  /** Part 2, runs 3 and 4: the offspring, her light, the boy's, the shard (offspring-dress.ts, placeholder shapes). */
  private fightFx: OffspringFx | null = null;
  /** The fire the fight put out, so leaving the fight lights that one again and no other. */
  private fightFire: FireParts = null;
  /** Run 4, the dark: how far toward the day's light the yard is (1 day, 0 the dark), eased frame to frame. */
  private fightDay = 1;
  private stepFight(st: DrawState, time: number) {
    const f = st.fight;
    if (!f && this.fightDay < 1) {
      this.fightDay = 1;
      this.hemi.intensity = this.dayLight.hemi;
      this.sun.intensity = this.dayLight.sun;
      this.brazierLight.distance = 30;
    }
    if (!f) {
      if (this.fightFx) {
        this.fightFx.dispose();
        this.fightFx = null;
        if (this.fireParts && this.fireParts === this.fightFire) {
          const p = this.fireParts;
          p.fire.visible = p.embers.visible = p.glow.visible = p.pillar.visible = true;
          p.fire.scale.setScalar(1);
        }
      }
      return;
    }
    if (!this.fightFx) {
      this.fightFx = new OffspringFx(glowSprite);
      this.scene.add(this.fightFx.all);
    }
    // The brazier is dead: it gives light only for what has been banked in it, and with none no fire shows.
    // In the hunt, while it sits on the fire, the fire is smothered: no flame, a low glow.
    this.brazierLight.intensity = f.banked * (f.shut ? 1 : 6);
    this.fightFire = this.fireParts;
    if (this.fireParts) {
      const p = this.fireParts, k = Math.min(1, f.banked / 4), on = f.banked > 0;
      p.fire.visible = p.glow.visible = on && !f.shut;
      p.embers.visible = on;
      p.pillar.visible = false;
      if (on) p.fire.scale.set(0.4 + 0.6 * k, 0.2 + 0.8 * k, 0.4 + 0.6 * k);
    }
    // The dark (OFFSPRING.dark): the yard's own light down to a faint moon, so the walls and carts still
    // read; her wind-up, her hold and the kill fill it again. The fire lights only its own pool.
    const D = FIGHT_DARK, want = f.dark ? (f.dark.flood ? D.flood : 0) : 1, dk = Math.min(1, D.ease * Math.max(0, time - this.fightLast));
    this.fightLast = time;
    if (f.dark || this.fightDay < 1) {
      this.fightDay += (want - this.fightDay) * dk;
      this.hemi.intensity = this.dayLight.hemi * (D.hemi + (1 - D.hemi) * this.fightDay);
      this.sun.intensity = this.dayLight.sun * (D.sun + (1 - D.sun) * this.fightDay);
      const fire = f.dark?.pools.find((p) => p.k === "fire");
      this.brazierLight.distance = f.dark && !f.dark.flood ? (fire ? fire.r * 1.7 : 0.01) : 30;
    }
    const b = st.shrine.board;
    this.fightFx.step({ f, t: st.t, time, half: { w: b.width / 2, h: b.height / 2 }, rook: this.players.get(st.me)?.root ?? null });
  }

  /** Part 2, run 1: the dark; the brazier's pool a bank at a time; his glow; the nightshades; the lamps at the end. */
  private run1Fx: Run1Fx | null = null;
  private stepRun1(st: DrawState, time: number) {
    const r = st.run1;
    if (!r) {
      // The dusk's plane and the border road's lamps go with the run they were for.
      if (this.waysideFx) (this.waysideFx.dispose(), (this.waysideFx = null));
      if (this.borderFx) (this.borderFx.dispose(), (this.borderFx = null));
      if (this.roadLamps) (this.roadLamps.dispose(), (this.roadLamps = null));
      if (this.run1Fx) {
        this.run1Fx.dispose();
        this.run1Fx = null;
        this.hemi.intensity = this.dayLight.hemi;
        this.sun.intensity = this.dayLight.sun;
        this.brazierLight.distance = 30;
        if (this.fireParts) {
          const p = this.fireParts;
          p.fire.visible = p.embers.visible = p.glow.visible = p.pillar.visible = true;
          p.fire.scale.setScalar(1);
        }
      }
      // A room with no dusk (Part 3's town by day) after one with it: the run's own dressing goes too.
      for (const k of ["bazaarFx", "beaconFx", "edgeFx", "chargeFx", "eggFx", "houseFx", "huntersFx", "pickersFx", "streetFx", "trailFx"] as const) {
        const fx = this[k] as { all: THREE.Object3D; dispose(): void } | null;
        if (fx) (this.scene.remove(fx.all), fx.dispose(), ((this as unknown as Record<string, null>)[k] = null));
      }
      return;
    }
    if (!this.run1Fx) {
      this.run1Fx = new Run1Fx(glowSprite);
      this.scene.add(this.run1Fx.all);
    }
    const D = WRECK_LOOK.dark, full = !!r.end, wy = st.wayside, dk = st.dusk;
    // The dark: the sky's light down to almost nothing; at the end the ground is lit. On the road it is dusk, going as the glass runs.
    const sky = wy ? WAYSIDE_LOOK.sky.start + (WAYSIDE_LOOK.sky.end - WAYSIDE_LOOK.sky.start) * (1 - wy.left / wy.of) : 0;
    this.hemi.intensity = this.dayLight.hemi * (wy ? sky : full ? 0.6 : D.hemi);
    this.sun.intensity = this.dayLight.sun * (wy ? sky : full ? 0.5 : D.sun);
    // (The border road has no brazier: its lamps are border-dress.ts's.)
    const k = r.lit / RUN1.lit.full, on = r.banks > 0 && r.closing === undefined && !st.border;
    this.brazierLight.intensity = on ? WRECK_LOOK.fire.power * (0.35 + 0.65 * k) : 0;
    this.brazierLight.distance = on ? r.lit + WRECK_LOOK.fire.beyond : 0.01;
    if (this.fireParts) {
      const p = this.fireParts;
      p.fire.visible = p.glow.visible = p.embers.visible = on;
      p.pillar.visible = full;
      if (on) p.fire.scale.set(0.35 + 0.65 * k, 0.2 + 0.8 * k, 0.35 + 0.65 * k);
    }
    const b = st.shrine.board;
    const rookRoot = this.players.get(st.me)?.root ?? null;
    this.run1Fx.step({ r, time, half: { w: b.width / 2, h: b.height / 2 }, rook: rookRoot });
    // The road at dusk: the dark over the ground, and his glow as wide as the shard's pool while it is open.
    if (wy && !this.waysideFx) (this.waysideFx = new WaysideFx(b.width, b.height, st.shrine.id === RUN5.shrine || st.shrine.id === RUN6.shrine)), this.scene.add(this.waysideFx.all);
    if (wy) this.waysideFx?.darken();
    STREAM_U.uSSky.value = wy ? sky : 1;
    // Run 6, v5's tell: the stream stops reflecting (eased in over about a second), and comes back after a round.
    WATER_DULL.value += ((wy?.v5?.tell !== undefined ? 1 : 0) - WATER_DULL.value) * 0.05;
    // The dark with pools (StoryView.dusk): the same dark plane, lit only where the room says, under a low sky.
    if (dk && !wy) {
      // (The border road's own materials take the dark, so the flat plane is not drawn there.)
      if (!this.waysideFx) (this.waysideFx = new WaysideFx(b.width, b.height, st.shrine.id === BORDER.shrine)), this.scene.add(this.waysideFx.all);
      this.waysideFx.stepPools(dk.pools, { w: b.width / 2, h: b.height / 2 }, dk.it ? { it: { ...dk.it, after: null }, t: st.t, time, tick: st.snap.tick } : undefined, dk.herdOf ? { list: dk.herd ?? [], of: dk.herdOf, t: st.t, time, tick: st.snap.tick } : undefined);
      // (On the open walk the land in his sight box shows faintly, unlit: roadwalk-ground.ts's own night.)
      const night = st.shrine.id === ROADWALK.shrine ? ROADWALK_LOOK.night : null, up = night?.sky ?? dk.sky ?? 0.5;
      this.waysideFx.darken(night?.dark);
      if (night) {
        if (!this.roadLamps) (this.roadLamps = new RoadLamps(this.low)), this.scene.add(this.roadLamps.all);
        this.roadLamps.step(dk.pools, { w: b.width / 2, h: b.height / 2 }, rookRoot?.position ?? null, time, this.chargeTint());
      }
      this.hemi.intensity = this.dayLight.hemi * up;
      this.sun.intensity = this.dayLight.sun * up * 0.6;
    }
    if (this.roadLamps && st.shrine.id !== ROADWALK.shrine) (this.roadLamps.dispose(), (this.roadLamps = null));
    if (!wy && !dk && this.waysideFx) (this.waysideFx.dispose(), (this.waysideFx = null));
    if (st.roadEgg) {
      if (!this.eggFx) (this.eggFx = new EggFx(glowSprite)), this.scene.add(this.eggFx.all);
      this.eggFx.camQ.copy(this.cam.three.quaternion);
      // Where the lights are drawn this frame (between ticks), for their tint.
      const at = st.snap.wisps.map((w) => {
        const p = st.prev?.wisps.find((q) => q.id === w.id);
        return p ? { id: w.id, x: p.x + (w.x - p.x) * st.t, y: p.y + (w.y - p.y) * st.t } : w;
      });
      this.eggFx.step(st.roadEgg, at, { w: b.width / 2, h: b.height / 2 }, time);
      if (this.waysideFx) this.waysideFx.stepEggBodies(st.roadEgg.fight?.bodies ?? [], { half: { w: b.width / 2, h: b.height / 2 }, t: st.t, time, tick: st.snap.tick });
      if (!this.chargeFx) (this.chargeFx = new ChargeFx(glowSprite)), this.scene.add(this.chargeFx.all);
      if (rookRoot) this.chargeFx.step({ egg: st.roadEgg, rook: rookRoot.position, hand: this.fistGlow?.visible ? this.fistGlow.position : null, open: !!st.roadShard, half: { w: b.width / 2, h: b.height / 2 }, time, px: this.renderer.domElement.height });
    } else if (this.eggFx) (this.eggFx.dispose(), (this.eggFx = null)), this.chargeFx?.dispose(), (this.chargeFx = null);
    if (st.house) {
      if (!this.houseFx) (this.houseFx = new HouseFx(glowSprite, { w: b.width / 2, h: b.height / 2 })), this.scene.add(this.houseFx.all);
      this.houseFx.step(st.house, time);
    } else if (this.houseFx) (this.houseFx.dispose(), (this.houseFx = null));
    // The open walk's offspring: each one's eye on him, as it turns and then holds (the road's and the egg fight's share run 4's numbers).
    if (dk && !wy && this.waysideFx && (dk.it || dk.herd || st.roadEgg?.fight)) {
      const E = ROADWALK.it.eye, list = [...(dk.it ? [dk.it] : []), ...(dk.herd ?? []), ...(st.roadEgg?.fight?.bodies.filter((f) => !f.dead) ?? [])];
      this.waysideFx.stepEyes(list, { cone: E.cone, r: E.range + E.slack, half: { w: b.width / 2, h: b.height / 2 }, t: time });
    }
    if (st.beacon) {
      if (!this.beaconFx) (this.beaconFx = new BeaconFx({ w: b.width / 2, h: b.height / 2 })), this.scene.add(this.beaconFx.all);
      this.beaconFx.step(st.beacon, time);
    } else if (this.beaconFx) (this.scene.remove(this.beaconFx.all), this.beaconFx.dispose(), (this.beaconFx = null));
    if (st.streetNight) {
      if (!this.streetFx) (this.streetFx = new StreetNightFx({ w: b.width / 2, h: b.height / 2 }, st.streetNight.ward)), this.scene.add(this.streetFx.all);
      this.streetFx.step(st.streetNight);
    } else if (this.streetFx) (this.scene.remove(this.streetFx.all), this.streetFx.dispose(), (this.streetFx = null));
    if (st.pickers) {
      if (!this.pickersFx) (this.pickersFx = new PickersFx({ w: b.width / 2, h: b.height / 2 })), this.scene.add(this.pickersFx.all);
      this.pickersFx.step(st.pickers, time);
    } else if (this.pickersFx) (this.scene.remove(this.pickersFx.all), this.pickersFx.dispose(), (this.pickersFx = null));
    if (st.hunters) {
      if (!this.huntersFx) (this.huntersFx = new HuntersFx({ w: b.width / 2, h: b.height / 2 })), this.scene.add(this.huntersFx.all);
      this.huntersFx.step(st.hunters, time);
    } else if (this.huntersFx) (this.scene.remove(this.huntersFx.all), this.huntersFx.dispose(), (this.huntersFx = null));
    if (st.bazaar) {
      if (!this.bazaarFx) (this.bazaarFx = new BazaarFx({ w: b.width / 2, h: b.height / 2 })), this.scene.add(this.bazaarFx.all);
      this.bazaarFx.step(st.bazaar, time);
    } else if (this.bazaarFx) (this.scene.remove(this.bazaarFx.all), this.bazaarFx.dispose(), (this.bazaarFx = null));
    if (st.edge) {
      if (!this.edgeFx) (this.edgeFx = new EdgeFx({ w: b.width / 2, h: b.height / 2 })), this.scene.add(this.edgeFx.all);
      this.edgeFx.step(st.edge, time);
    } else if (this.edgeFx) (this.scene.remove(this.edgeFx.all), this.edgeFx.dispose(), (this.edgeFx = null));
    if (st.roadTrail) {
      if (!this.trailFx) (this.trailFx = new TrailFx({ w: b.width / 2, h: b.height / 2 }, HIGH_Y)), this.scene.add(this.trailFx.all);
      this.trailFx.step(st.roadTrail, time);
    } else if (this.trailFx) (this.scene.remove(this.trailFx.all), this.trailFx.dispose(), (this.trailFx = null));
    // The border run: the posts' lamps, the camp's and the yard's lights, Fen's spark.
    const bd = st.border;
    if (!bd && this.borderFx) (this.borderFx.dispose(), (this.borderFx = null));
    if (bd) {
      if (!this.borderFx) (this.borderFx = new BorderFx(glowSprite)), this.scene.add(this.borderFx.all);
      this.borderFx.step({ b: bd, half: { w: b.width / 2, h: b.height / 2 }, time, tick: st.snap.tick, t: st.t, fen: this.players.get(bd.fen)?.root ?? null, eye: st.camAt });
    }
    if (!wy && !st.city && !st.roadShard && this.fistGlow) this.fistGlow.visible = false;
    if (wy && this.waysideFx) {
      const c = b.center, S = WAYSIDE_LOOK.shard;
      const wisps = st.snap.wisps.filter((w) => !w.away && !wy.asleep.includes(w.id)).map((w) => ({ x: w.x - c.x, y: w.y - c.y }));
      this.waysideFx.step({ w: wy, half: { w: b.width / 2, h: b.height / 2 }, wisps, rook: rookRoot ? { x: rookRoot.position.x, z: rookRoot.position.z } : null, t: st.t, time, tick: st.snap.tick });
      const L = this.run1Fx.rookLight;
      L.intensity = wy.shard.shown && !r.end ? S.power : 0;
      L.distance = wy.pool + S.beyond;
      L.color.set(S.color);
    }
  }
  private waysideFx: WaysideFx | null = null;
  private eggFx: EggFx | null = null;
  /** The open walk's stone charges: the shard filling, and the light of a charged one (roadwalk-charge.ts). */
  private chargeFx: ChargeFx | null = null;
  /** The colour a charge gives his open light, and how far it has come in. */
  private chargeTint() {
    const c = this.chargeFx;
    return c?.elem && c.tint > 0 ? { color: CHARGE_LOOK[c.elem].lamp, k: c.tint, fire: c.elem === "fire" } : undefined;
  }
  private houseFx: HouseFx | null = null;
  private trailFx: TrailFx | null = null;
  private beaconFx: BeaconFx | null = null;
  private streetFx: StreetNightFx | null = null;
  private pickersFx: PickersFx | null = null;
  private huntersFx: HuntersFx | null = null;
  private bazaarFx: BazaarFx | null = null;
  private townFx: TownFx | null = null;
  private edgeFx: EdgeFx | null = null;
  private hallsFx: HallsFx | null = null;
  private fallenFx: FallenFx | null = null;
  /** The arrival at the city: the coin, a small bright disc that goes from his hand to hers three times (a stand-in until there is a clip for it). */
  private coin: THREE.Mesh | null = null;
  private stepArrival(st: DrawState) {
    const c = st.arrival?.coin ?? st.hub?.coin, a = c && this.players.get(c.from)?.root, b = c && this.players.get(c.to)?.root;
    if (!c || !a || !b) {
      if (this.coin) this.coin.visible = false;
      return;
    }
    if (!this.coin) (this.coin = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffd870" }))), this.scene.add(this.coin);
    // Three coins, one after another, each a short arc across.
    const u = (st.snap.tick + st.t - c.tick) / 1.6, k = u - Math.floor(u);
    this.coin.visible = u >= 0 && u < 3;
    this.coin.position.lerpVectors(a.position, b.position, k);
    this.coin.position.y = 1.05 + Math.sin(k * Math.PI) * 0.35;
  }
  /** The day walk between runs 5 and 6: its ground, houses, things and shapes (daywalk-dress.ts). */
  private daywalkFx: DaywalkFx | null = null;
  private daywalkOf = "";
  private stepDaywalk(st: DrawState, time: number) {
    const w = st.daywalk;
    if (this.daywalkFx && (!w || this.daywalkOf !== st.shrine.id)) (this.daywalkFx.dispose(), (this.daywalkFx = null));
    if (!w) return;
    if (!this.daywalkFx) (this.daywalkFx = new DaywalkFx(w.n)), (this.daywalkOf = st.shrine.id), this.scene.add(this.daywalkFx.all);
    const b = st.shrine.board;
    this.daywalkFx.step({ w, half: { w: b.width / 2, h: b.height / 2 }, time });
  }
  /** The hub, the Fixer's place (hub-dress.ts). */
  private hubFx: HubFx | null = null;
  private hubOf: object | null = null;
  private stepHub(st: DrawState, time: number) {
    const h = st.hub;
    if (this.hubFx && (!h || this.hubOf !== st.shrine)) (this.hubFx.dispose(), (this.hubFx = null));
    if (!h) return;
    if (!this.hubFx) (this.hubFx = new HubFx(h.visit)), (this.hubOf = st.shrine), this.scene.add(this.hubFx.all);
    const b = st.shrine.board;
    this.hubFx.step({ hub: h, half: { w: b.width / 2, h: b.height / 2 }, time });
  }
  private borderFx: BorderFx | null = null;
  /** The wreck city (runs 7 to 9): city-dress.ts steps the place with the run's view; his glow goes by the shard, as on the road. */
  private cityFx: CityFx | null = null;
  /**
   * The street's ball game: whoever kicks next plays their "kick" clip (the cast thread's, 9 Dec: 0.6 s, the foot on the ball
   * at 0.28 s) so the foot meets the ball as it leaves, and is let back to their own moves when it is done.
   */
  private kicked = { key: "", until: 0, id: -1 };
  private stepKick(st: DrawState, time: number) {
    const K = this.kicked, anim = (id: number) => this.players.get(id)?.body?.userData.anim as CastAnim | undefined;
    if (K.id >= 0 && time >= K.until) (anim(K.id)?.release(), (K.id = -1));
    const k = st.street?.kick;
    if (!k) return;
    const left = ((k.at - (st.snap.tick + st.t)) * (st.tickMs ?? 600)) / 1000, key = `${k.by}:${k.at}`;
    if (key === K.key || left > STREET_KICK.foot || left < -0.1) return;
    K.key = key;
    if (anim(k.by)?.hold("kick")) (K.id = k.by), (K.until = time + STREET_KICK.sec);
  }
  private stepCity(st: DrawState, time: number) {
    const c = st.city;
    // The Fixer's street: his door stands lit and marked, on a night with a run's view of the city or without one.
    this.cityFx?.markDoor(st.streetDoor ?? null, time);
    this.cityFx?.stepBall(st.street ?? null, st.snap.tick + st.t, time, (id) => this.players.get(id)?.root.position ?? null);
    this.stepKick(st, time);
    if (!c || !this.cityFx) return;
    const rook = this.players.get(st.me)?.root.position;
    this.cityFx.step({ city: c, pools: st.dusk?.pools ?? [], rook: rook ? { x: rook.x, z: rook.z } : null, t: st.t, tick: st.snap.tick, time });
    const L = this.run1Fx?.rookLight, S = WAYSIDE_LOOK.shard;
    if (!L) return;
    // Run down (run 7), it is dimmer in his fist, and never quite dark.
    L.intensity = c.shard.shown && !c.end ? S.power * (c.shard.fill === undefined ? 1 : 0.35 + 0.65 * c.shard.fill) : 0;
    L.distance = c.pool + S.beyond;
    L.color.set(S.color);
  }
  /**
   * The teaser after Part 2's end: Lumi's lantern in Outrider's right hand (the cast thread's prop, 6 Dec, hung from his fist by its hook; its
   * 0.13 of his height is drawn larger, TOSS.size, so it reads at the game's zoom). He tosses it and catches it, over and over, until the view says he holds it; then it
   * hangs still. It is placed in the world at his hand each frame, upright.
   */
  private tossed: THREE.Object3D | null = null;
  private stepToss(body: THREE.Object3D, st: DrawState, time: number) {
    const t = st.camp?.teaser, T = TOSS;
    if (!t || t.black) return void (this.tossed && (this.scene.remove(this.tossed), (this.tossed = null)));
    if (!this.tossed) {
      const m = models["lantern-lumi"];
      // Asked for here, once: the camp does not load the city's figures.
      if (!m) return void (this.tossAsked || ((this.tossAsked = true), loadFigure("lantern-lumi")));
      this.tossed = m.clone();
      this.tossed.scale.multiplyScalar(T.size * 1.8 * (CAST_SCALE.outrider ?? 1));
      // Lit flat, as the cast is, so its brass reads by the fire.
      this.tossed.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const c = (mesh.material as THREE.MeshStandardMaterial).clone();
        if (c.map) (c.emissiveMap = c.map), (c.emissive = new THREE.Color("#ffffff")), (c.emissiveIntensity = T.lit);
        mesh.material = c;
      });
      this.scene.add(this.tossed);
    }
    const u = body.userData as { hand?: THREE.Object3D | null; upper?: THREE.Object3D | null; fore?: THREE.Object3D | null };
    if (u.hand === undefined) (u.hand = body.getObjectByName("prop_R") ?? body.getObjectByName("hand_R") ?? null), (u.upper = body.getObjectByName("upperArm_R") ?? null), (u.fore = body.getObjectByName("foreArm_R") ?? null);
    // A toss: up and back to the hand over `air` seconds, a rest in the hand of `rest`; once he holds it, the toss in the air is finished and no more begin.
    const cyc = time % (T.air + T.rest), ph = cyc / T.air, up = ph < 1 && (!t.held || this.tossUp) ? Math.sin(Math.PI * ph) : 0;
    this.tossUp = up > 0.02;
    // His arm (Ladi, 6 Dec: "the lantern is just tossing without his hand moving. It doesn't read as him tossing it"): the forearm is held
    // out in front of him with the lantern in it; it dips just before a toss, flicks up as the lantern leaves, follows it a little, and
    // gives as it lands. Set over his clip's pose each frame (the clip writes the bones before this).
    const wind = !t.held && cyc > T.air + T.rest - T.arm.wind ? Math.sin((Math.PI * (cyc - (T.air + T.rest - T.arm.wind))) / T.arm.wind / 2) : 0;
    const flick = this.tossUp ? Math.max(0, 1 - ph / T.arm.flick) : 0, follow = this.tossUp ? Math.sin(Math.PI * Math.min(1, ph)) : 0;
    // The catch: his hand gives under it as it lands, and comes back up over the same time after.
    const land = (cyc - T.air) / (T.air * T.arm.give), give = !t.held || this.tossUp ? Math.max(0, 1 - Math.abs(land)) : 0;
    // Negative turns lift the hand (the rig's own axis), so the dip and the give are added.
    const lift = wind * T.arm.dip + flick * T.arm.up + follow * T.arm.follow + give * T.arm.dip * 0.6;
    // Set from each bone's own first pose, never added to the last frame's: his idle does not rewrite these bones every frame.
    // Seated (the cast thread's sit rig), his arm is already forward with the hand by his knee, so it is held up less far.
    const hold = (body.userData as { sitRig?: boolean }).sitRig ? T.arm.sit : T.arm;
    for (const [o, a] of [[u.upper, hold.upper + lift * 0.35], [u.fore, hold.fore + lift]] as const) {
      if (!o) continue;
      const base = ((o.userData as { tossBase?: THREE.Quaternion }).tossBase ??= o.quaternion.clone());
      o.quaternion.copy(base).multiply(TOSS_Q.setFromAxisAngle(TOSS_X, a));
    }
    body.updateMatrixWorld(true);
    const at = u.hand ? u.hand.getWorldPosition(new THREE.Vector3()) : body.getWorldPosition(new THREE.Vector3()).setY(1);
    const h = this.tossed.scale.y;
    // The model stands on y = 0 with its hook at its top: hung by the hook, its top is at the hand.
    this.tossed.position.set(at.x, at.y - h + up * T.height, at.z);
    this.tossed.rotation.set(0, 0, up * T.tip);
  }
  private tossUp = false;
  private tossAsked = false;

  /** The shard's light in his fist (the wayside fires). */
  private fistGlow: THREE.Sprite | null = null;
  /** Run 6's throw from under the offspring (knock.ts). */
  private wayKnock: KnockFx | null = null;
  /**
   * Part 2's wayside fires (runs 5 and 6): he has no lantern now (not until Zohra's, in run 9), only the shard in his
   * fist: the staff and lantern on his model's prop bone are folded away, and the shard glows in his right hand while
   * it is open. Elsewhere the staff is his as before.
   */
  private stepFist(body: THREE.Object3D, st: DrawState, glowOnly = false) {
    const u = body.userData as { prop?: THREE.Object3D | null; hand?: THREE.Object3D | null };
    if (u.prop === undefined) (u.prop = body.getObjectByName("prop_R") ?? null), (u.hand = body.getObjectByName("hand_R") ?? null);
    const fist = !!st.wayside || (!!st.city && !st.city.lantern);
    u.prop?.scale.setScalar(fist ? 1e-3 : 1);
    if (!this.fistGlow) {
      this.fistGlow = glowSprite(WAYSIDE_LOOK.shard.color, 0.55, 0.95);
      this.scene.add(this.fistGlow);
    }
    // The open walk keeps his staff, but the shard still glows in his hand while it is shown (Ladi, 31 Dec: by the brazier, where
    // its pool lights nothing new, there was nothing to see).
    const sh = st.wayside?.shard ?? st.city?.shard ?? (st.roadShard ? { shown: true, glow: 1 } : undefined), g = this.fistGlow;
    // Covered in run 6 its glow takes a moment to go: it shows, fading, until it has.
    const fade = sh && !sh.shown && st.wayside?.run === 6 ? sh.glow : 0;
    g.visible = (fist || !!st.roadShard) && (!!sh?.shown || fade > 0) && !!u.hand;
    g.material.opacity = sh?.shown ? 0.95 : 0.95 * fade;
    g.material.color.set(WAYSIDE_LOOK.shard.color);
    if (st.roadShard && this.chargeFx?.elem) g.material.color.lerp(TMP_COLOR.set(CHARGE_LOOK[this.chargeFx.elem].hand), this.chargeFx.tint);
    g.material.color.multiplyScalar(2);
    if (g.visible) {
      u.hand!.getWorldPosition(g.position);
      g.scale.setScalar((st.roadShard ? 0.8 : 0.45) + 0.12 * Math.sin(performance.now() / 260));
    }
    // Seated (the camp fire), only the glow: the hip lanterns are placed for him standing.
    if (glowOnly) return;
    // Zohra's shuttered lantern on his left hip, once the shard is shut in it (piece 8e): the cast thread's prop, hung by its ring
    // at the place and size its README gives (his body's own units: feet at 0, a height of 1, his left +x).
    const hip = !!st.city?.run8?.scene && !st.city.run8.end?.leak && !!st.city.run8.end, w = body.userData as { hipLantern?: THREE.Object3D };
    if (hip && !w.hipLantern && models["lantern-shut"]) {
      const l = models["lantern-shut"]!.clone(), H = HIP_LANTERN;
      l.scale.multiplyScalar(H.size);
      l.position.set(H.at[0], H.at[1] - H.size, H.at[2]);
      (w.hipLantern = l), body.add(l);
    }
    if (w.hipLantern) w.hipLantern.visible = hip;
    // Lumi's lantern on the same hip (CAMP.toss): from the lantern man's throw on the first night until Outrider takes it after run 2's fire.
    const lumi = lumiOnHip(st), wl = body.userData as { hipLumi?: THREE.Object3D };
    if (lumi && !wl.hipLumi) {
      const m = models["lantern-lumi"];
      if (!m) this.tossAsked || ((this.tossAsked = true), loadFigure("lantern-lumi"));
      else {
        const l = m.clone(), H = HIP_LANTERN;
        l.scale.multiplyScalar(H.size * HIP_LUMI);
        l.position.set(H.at[0], H.at[1] - H.size * HIP_LUMI, H.at[2]);
        (wl.hipLumi = l), body.add(l);
      }
    }
    if (wl.hipLumi) wl.hipLumi.visible = lumi;
  }

  /**
   * The first night's lantern off his hip (CAMP.toss): hung from the lantern man's hand while he has it, then through the air to Rook's hip.
   * Drawn larger than life, as the teaser's is (TOSS.size), so it reads at the game's zoom.
   */
  private campLantern: THREE.Object3D | null = null;
  private campLanternFrom = new THREE.Vector3();
  private campLanternUnit = 1;
  /**
   * The crew's dinners (Ladi, 8 Dec: "The rig with the 3d models sitting with their hands out doing nothing is kind of weird ... For the
   * crew dinners, you can have them holding a steaming bowl"): a steaming bowl in the hands of everyone sat at the fire on the two nights,
   * with the cast thread's bowl and "holdbowl" pose. Not whoever has the lantern in hand, and not the lamp hand while she plays.
   */
  private campBowls = new Map<number, { g: THREE.Group; steam: THREE.Sprite[] }>();
  private bowlSteamTex: THREE.CanvasTexture | null = null;
  private bowlAsked = false;
  private stepCampBowls(st: DrawState, time: number) {
    const c = st.camp, B = CAMP_BOWL, want = new Set<number>();
    if (c && !c.day && B.on) {
      for (const a of c.acts ?? []) {
        if (a.act !== "sit" || a.top === undefined) continue;
        if (a.id === c.lantern?.by || a.id === c.lantern?.to) continue;
        const rig = this.players.get(a.id);
        if (!rig?.body || !rig.cast?.endsWith("-sit") || !rig.root.visible) continue;
        if (c.night2 && rig.cast === "crew-lamp-sit") continue;
        const L = rig.body.getObjectByName("hand_L");
        if (!L || !(rig.body.userData.anim as CastAnim | undefined)?.has("holdbowl")) continue;
        const figH = 1.8 * (CAST_SCALE[rig.cast] ?? 1);
        want.add(a.id);
        let b = this.campBowls.get(a.id);
        if (!b) {
          const m = models["camp-bowl"];
          if (!m) {
            if (!this.bowlAsked) (this.bowlAsked = true), loadFigure("camp-bowl");
            continue;
          }
          const g = new THREE.Group(), bowl = m.clone();
          // The file's rim is 1 across: scaled to its share of the figure's height.
          bowl.scale.setScalar(B.size * figH);
          g.add(bowl);
          if (!this.bowlSteamTex) {
            const cv = document.createElement("canvas");
            cv.width = cv.height = 32;
            const q = cv.getContext("2d")!, gr = q.createRadialGradient(16, 16, 0, 16, 16, 16);
            gr.addColorStop(0, "rgba(255,255,255,0.9)");
            gr.addColorStop(1, "rgba(255,255,255,0)");
            q.fillStyle = gr;
            q.fillRect(0, 0, 32, 32);
            this.bowlSteamTex = new THREE.CanvasTexture(cv);
          }
          const steam = [0, 1, 2].map(() => new THREE.Sprite(new THREE.SpriteMaterial({ map: this.bowlSteamTex, transparent: true, depthWrite: false, opacity: 0 })));
          steam.forEach((sp) => g.add(sp));
          this.scene.add(g);
          b = { g, steam };
          this.campBowls.set(a.id, b);
        }
        // The cast thread's place for it: the bowl hand's wrist plus a little, in the figure's own frame (+x his left, +z forward), kept upright.
        const f = rig.facing, o = B.off;
        b.g.position.copy(L.getWorldPosition(new THREE.Vector3()));
        b.g.position.x += (o[0] * Math.cos(f) + o[2] * Math.sin(f)) * figH;
        b.g.position.y += o[1] * figH;
        b.g.position.z += (-o[0] * Math.sin(f) + o[2] * Math.cos(f)) * figH;
        // His bowl is in his hands once the staff is down.
        const sT = (rig.body.userData as { staffT?: number }).staffT;
        b.g.visible = !(rig.body.userData.anim as CastAnim).has("staffdown") || (sT !== undefined && time - sT >= ROOK_STAFF_DOWN);
        b.steam.forEach((sp, i) => {
          const u = (time / B.steam.sec + i / b!.steam.length + a.id * 0.37) % 1;
          sp.position.set(Math.sin((u + i) * 5) * 0.03, 0.04 + u * B.steam.rise, 0);
          sp.scale.setScalar(B.steam.size * (0.5 + u));
          sp.material.opacity = B.steam.k * Math.sin(Math.PI * u);
        });
      }
    }
    for (const [id, b] of this.campBowls) if (!want.has(id)) (this.scene.remove(b.g), this.campBowls.delete(id));
  }
  private campToss: { t0: number; threw: CastAnim | null; caught: CastAnim | null } = { t0: -1, threw: null, caught: null };
  private campGlint: THREE.Sprite | null = null;
  private stepCampLantern(st: DrawState) {
    const L = st.camp?.lantern, on = !!L && L.by !== undefined;
    if (!on) {
      // It is on his hip (or there is no camp): the clips are let go, and the next move takes over.
      if (this.campToss.threw || this.campToss.caught) this.campToss.threw?.release(), this.campToss.caught?.release(), (this.campToss = { t0: -1, threw: null, caught: null });
      if (this.campGlint) this.campGlint.visible = false;
      return void (this.campLantern && (this.campLantern.visible = false));
    }
    if (!this.campLantern) {
      const m = models["lantern-lumi"];
      if (!m) return void (this.tossAsked || ((this.tossAsked = true), loadFigure("lantern-lumi")));
      this.campLantern = m.clone();
      this.campLanternUnit = this.campLantern.scale.y / Math.max(0.01, new THREE.Box3().setFromObject(this.campLantern).getSize(new THREE.Vector3()).y);
      this.campGlint = glowSprite("#ffd58a", CAMP.toss.glint[0], CAMP.toss.glint[1]);
      this.campGlint.visible = false;
      this.scene.add(this.campGlint);
      this.campLantern.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const c = (mesh.material as THREE.MeshStandardMaterial).clone();
        if (c.map) (c.emissiveMap = c.map), (c.emissive = new THREE.Color("#ffffff")), (c.emissiveIntensity = CAMP.toss.lit);
        mesh.material = c;
      });
      this.scene.add(this.campLantern);
    }
    const S = CAMP.toss, lan = this.campLantern, by = this.players.get(L!.by!), to = L!.to !== undefined ? this.players.get(L!.to) : undefined;
    const thrown = !!to && L!.t0 !== undefined;
    const k = thrown ? Math.max(0, Math.min(1, (st.snap.tick - 1 + st.t - L!.t0!) / Math.max(1, L!.ticks ?? 1))) : 0;
    // The clips: he lets go `release` in; it reaches Rook's left hand `kL` of the way through, and his hand is at his hip as it ends.
    const rel = S.release / S.sec, kL = 1 - (S.hip - S.land) / S.sec, kC = 1 - S.hip / S.sec, air = thrown && k >= rel && k < kL;
    const h = air ? S.held + (S.air - S.held) * Math.sin(Math.PI * ((k - rel) / (kL - rel))) : S.held;
    lan.visible = !!by;
    lan.scale.setScalar(h * this.campLanternUnit);
    if (this.campGlint) this.campGlint.visible = !!by && air;
    if (!by) return;
    const hand = by.body?.getObjectByName("prop_R") ?? by.body?.getObjectByName("hand_R");
    const at = hand ? hand.getWorldPosition(new THREE.Vector3()) : by.root.position.clone().setY(by.root.position.y + 1);
    const ba = by.body?.userData.anim as CastAnim | undefined, ta = to?.body?.userData.anim as CastAnim | undefined;
    if (!thrown) {
      // In his hand, hung by its hook.
      lan.position.set(at.x, at.y - h, at.z);
      return void lan.rotation.set(0, 0, 0);
    }
    if (this.campToss.t0 !== L!.t0) this.campToss = { t0: L!.t0!, threw: null, caught: null };
    const T = this.campToss;
    if (!T.threw && ba?.has("throw")) ba.hold("throw"), (T.threw = ba);
    if (!T.caught && k >= kC && ta?.has("catch")) ta.hold("catch"), (T.caught = ta);
    if (k < rel) {
      this.campLanternFrom.copy(at);
      lan.position.set(at.x, at.y - h, at.z);
      return void lan.rotation.set(0, 0, 0);
    }
    const left = to!.body?.getObjectByName("hand_L");
    const end = left ? left.getWorldPosition(new THREE.Vector3()) : to!.root.position.clone().setY(to!.root.position.y + HIP_LANTERN.at[1] * 1.8);
    if (k >= kL) {
      lan.position.set(end.x, end.y - h, end.z);
      return void lan.rotation.set(0, 0, 0);
    }
    const u = (k - rel) / (kL - rel), F = this.campLanternFrom;
    lan.position.set(F.x + (end.x - F.x) * u, F.y - h + (end.y - F.y) * u + Math.sin(Math.PI * u) * S.up, F.z + (end.z - F.z) * u);
    lan.rotation.set(0, 0, Math.sin(Math.PI * u) * 0.6);
    this.campGlint?.position.set(lan.position.x, lan.position.y + h / 2, lan.position.z);
  }

  /**
   * Run 5: the boy's pot. Set in his own space as he faces the fire, then left standing there in the world on its own stand,
   * so it stays put when he turns his head to her or to Rook. Its clip follows the fire: cold, steaming, bubbling.
   */
  private stew: { root: THREE.Object3D; puffs: THREE.Mesh[]; glint: THREE.Mesh; top: number; mixer: THREE.AnimationMixer; acts: Map<string, THREE.AnimationAction>; now: string; last: number; body: THREE.Object3D } | null = null;
  private stepStew(rig: PlayerRig, pot: { state: 0 | 1 | 2; fuel: number }, face: number, time: number) {
    const src = models["stewpot-stand"], inner = rig.body?.children[0];
    if (!src || !rig.body || !inner) return;
    if (!this.stew || this.stew.body !== rig.body || this.stew.root.parent !== rig.root) {
      this.stew?.root.removeFromParent();
      this.stew?.glint.removeFromParent();
      this.stew?.puffs.forEach((q) => q.removeFromParent());
      const root = cloneSkinned(src).children[0]!;
      root.position.set(...STEW.at);
      // Lit flat like the cast, so it is seen at dusk beside him (its steam is left as the cast thread made it).
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
        const c = (m.material as THREE.MeshStandardMaterial).clone();
        if (!c.transparent) (c.emissive = c.color.clone()), (c.emissiveMap = c.map), (c.emissiveIntensity = CAST_FLAT);
        m.material = c;
      });
      inner.add(root);
      const was = rig.body.rotation.y;
      rig.body.rotation.y = face;
      rig.root.updateMatrixWorld(true);
      rig.root.attach(root);
      rig.body.rotation.y = was;
      root.scale.multiplyScalar(STEW.scale);
      // Bigger, it would stand on his feet: moved toward the fire by what it grew, so its near edge stays where the cast put it.
      root.position.x += Math.sin(face) * STEW.push;
      root.position.z += Math.cos(face) * STEW.push;
      rig.root.updateMatrixWorld(true);
      // Its stand reaches his floor as the cast made it; grown, its feet are put back on the ground.
      const feet = new THREE.Box3();
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !(m.material as THREE.Material).transparent) feet.expandByObject(m);
      });
      if (!feet.isEmpty()) root.position.y -= feet.min.y - rig.root.position.y;
      rig.root.updateMatrixWorld(true);
      // Its rim, for the steam and the glint: the top of its iron (the steam's own meshes left out).
      const box = new THREE.Box3();
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !(m.material as THREE.Material).transparent) box.expandByObject(m);
      });
      const top = box.isEmpty() ? root.position.y + 0.4 : box.max.y - rig.root.position.y, rimR = box.isEmpty() ? 0.3 : (box.max.x - box.min.x) / 2;
      const over = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false });
      const puffs = Array.from({ length: Math.max(...STEW.plume.puffs) }, () => {
        const q = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), over(STEW.plume.color));
        q.renderOrder = 6;
        rig.root.add(q);
        return q;
      });
      const glint = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.9, 0.035, 6, 20).rotateX(Math.PI / 2), over(STEW.glint.color));
      glint.renderOrder = 6;
      glint.position.set(root.position.x, top, root.position.z);
      rig.root.add(glint);
      const mixer = new THREE.AnimationMixer(root), acts = new Map<string, THREE.AnimationAction>();
      for (const c of clips["stewpot-stand"] ?? []) acts.set(c.name, mixer.clipAction(c));
      this.stew = { root, puffs, glint, top, mixer, acts, now: "", last: time, body: rig.body };
    }
    const S = this.stew, want = STEW.clips[pot.state];
    if (want !== S.now && S.acts.has(want)) {
      S.acts.get(S.now)?.fadeOut(STEW.fade);
      S.acts.get(want)!.reset().fadeIn(S.now ? STEW.fade : 0).play();
      S.now = want;
    }
    // The plume: none cold; thin while it steams; denser and faster while it bubbles, with the glint on its rim.
    const P = STEW.plume, u = Math.max(0, Math.min(1, pot.fuel)), mix = (r: readonly [number, number]) => r[0] + (r[1] - r[0]) * u;
    const n = pot.state ? Math.round(mix(P.puffs)) : 0, tall = mix(P.tall), alpha = mix(P.alpha), size = mix(P.size);
    // Each puff keeps its own clock, so the plume does not jump when a bank makes it faster.
    const dt = Math.min(0.1, Math.max(0, time - S.last));
    S.puffs.forEach((q, i) => {
      const on = i < n;
      q.visible = on;
      if (!on) return;
      const f = (q.userData.f = (((q.userData.f as number | undefined) ?? i / Math.max(1, n)) + dt * mix(P.speed)) % 1), r = size * (0.6 + f * 1.1);
      q.position.set(S.root.position.x + P.lean * f * f + Math.sin(time * 1.1 + i * 2.1) * 0.06, S.top + f * tall, S.root.position.z + Math.cos(time * 0.9 + i * 1.3) * 0.05);
      q.scale.setScalar(r);
      (q.material as THREE.MeshBasicMaterial).opacity = alpha * Math.sin(Math.PI * Math.min(1, f * 1.15)) * (1 - f * 0.5);
    });
    S.glint.visible = pot.state === 2;
    (S.glint.material as THREE.MeshBasicMaterial).opacity = STEW.glint.alpha * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin((time / STEW.glint.beat) * Math.PI * 2)));
    S.mixer.update(Math.min(0.1, Math.max(0, time - S.last)));
    S.last = time;
  }

  /** A low stone at the fire for whoever sits there (the wayside fires): round, so she can turn her head on it. */
  /**
   * The camp gate with both leaves open (Ladi, 6 Dec: "Could you just open the right gate for this night?"). The gate is one model with its
   * west leaf swung open and its east leaf shut, so the wide gate is its west half twice: once as it stands and once mirrored, each cut
   * off at the gate's middle. Built the first time a scene asks for it; the model as made shows otherwise.
   */
  private gate: { src: THREE.Object3D; wide: THREE.Group } | null = null;
  private stepCampGate(wide: boolean) {
    if (!this.gate || !this.gate.src.parent) {
      this.gate = null;
      if (!wide) return;
      const src = this.scene.getObjectByName("yard-gate-open");
      if (!src?.parent) return;
      const half = (keepEast: boolean) => {
        const o = src.clone();
        const plane = new THREE.Plane(new THREE.Vector3(keepEast ? 1 : -1, 0, 0), 0);
        o.traverse((m) => {
          const mesh = m as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((q) => {
            const c = q.clone();
            c.clippingPlanes = [plane];
            c.clipShadows = true;
            return c;
          });
          mesh.material = Array.isArray(mesh.material) ? mats : mats[0]!;
        });
        return o;
      };
      const group = new THREE.Group(), east = new THREE.Group();
      east.scale.x = -1;
      east.add(half(true));
      group.add(half(false), east);
      src.parent.add(group);
      this.gate = { src, wide: group };
    }
    this.gate.src.visible = !wide;
    this.gate.wide.visible = wide;
  }
  private stepSeat(rig: PlayerRig, on: boolean) {
    if (on && !rig.seat) {
      const S = WAYSIDE_LOOK.seat, h = S.h * (CAST_SCALE[rig.cast ?? ""] ?? 1);
      rig.seat = new THREE.Mesh(new THREE.CylinderGeometry(S.r * 0.9, S.r, h, 9), new THREE.MeshStandardMaterial({ color: S.color, roughness: 0.95 }));
      rig.seat.position.set(0, h / 2, 0);
      rig.seat.castShadow = rig.seat.receiveShadow = true;
      rig.root.add(rig.seat);
    }
    if (rig.seat) rig.seat.visible = on;
  }

  /** The flashback's trial: her glow rises a step per bank (her lantern's halo and a light on the stones round her). */
  private trialGlow: THREE.PointLight | null = null;
  private stepTrial(st: DrawState) {
    const t = st.trial, rig = t ? [...this.players.values()][0] : undefined;
    if (!t || !rig) {
      if (this.trialGlow) (this.trialGlow.parent?.remove(this.trialGlow), (this.trialGlow = null));
      return;
    }
    const k = Math.min(t.filled, 30);
    if (!this.trialGlow) (this.trialGlow = new THREE.PointLight("#ffcf7a", 0, 6, 1.6)), this.trialGlow.position.set(0, 1.2, 0);
    if (this.trialGlow.parent !== rig.root) rig.root.add(this.trialGlow);
    // A step a bank, kept low: the court is in daylight.
    this.trialGlow.intensity = 0.4 + 0.1 * k;
    this.trialGlow.distance = 2.5 + 0.12 * k;
    rig.lantern.visible = true;
    rig.lantern.scale.setScalar(0.9 * (1 + 0.06 * k));
  }

  /**
   * Part 2, the day passing into dusk at the camp (server/day.ts): the camp's light by day until the dusk starts; then
   * down to dusk over DAY.dusk.sec on the clock, and on down to the camp's own night as the lamps are lit (themes.ts
   * campDusk), a little each frame.
   */
  /**
   * The cloud over the camp, as two flat sheets of soft patches that slide west to east. "shade": its shadows, a hand above
   * the ground, dark, only while the afternoon goes by (DAY.lapse.cloud). "over": the cloud itself, drifting between the eye
   * and the camp on every camp walk (Ladi, 7 Dec: "can you also include overhead clouds for the camp walks?"), pale by day and
   * dark by night, nearer the eye so it crosses faster than the ground under it; it races with the shadows in the lapse.
   */
  private cloudSheets = new Map<string, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private cloudSheet(key: "shade" | "over", o: { opacity: number; speed: number; dt: number; y: number; color: THREE.ColorRepresentation; size: number; repeat: number }) {
    let m = this.cloudSheets.get(key);
    if (o.opacity <= 0.002) return void (m && (m.visible = false));
    if (!m) {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 256;
      const g = cv.getContext("2d")!;
      g.fillStyle = "#000";
      g.fillRect(0, 0, 256, 256);
      // Soft patches, each drawn nine times over so the sheet repeats with no seam. The cloud's own sheet has more, smaller and thinner.
      const blobs: [number, number, number, number][] =
        key === "shade"
          ? [[50, 60, 62, 1], [190, 110, 70, 1], [95, 200, 52, 0.9], [230, 235, 34, 0.8]]
          : [[30, 40, 46, 0.8], [120, 70, 58, 0.9], [215, 50, 40, 0.6], [70, 150, 50, 0.7], [170, 170, 64, 0.9], [240, 215, 36, 0.6], [110, 235, 42, 0.7], [150, 120, 30, 0.5]];
      for (const [x, y, r, a] of blobs)
        for (const ox of [-256, 0, 256])
          for (const oy of [-256, 0, 256]) {
            const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
            gr.addColorStop(0, `rgba(255,255,255,${a})`);
            gr.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`);
            gr.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = gr;
            g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
          }
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(o.repeat, o.repeat);
      if (key === "over") tex.offset.set(0.37, 0.61);
      const mat = new THREE.MeshBasicMaterial({ color: o.color, alphaMap: tex, transparent: true, depthWrite: false, opacity: 0, fog: false });
      m = new THREE.Mesh(new THREE.PlaneGeometry(o.size, o.size), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = o.y;
      m.renderOrder = key === "over" ? 40 : 3;
      this.scene.add(m);
      this.cloudSheets.set(key, m);
    }
    m.visible = true;
    m.material.opacity = o.opacity;
    m.material.color.set(o.color);
    // Tiles a second into the sheet's own measure; a little across as well, so it is not seen to run on a rail.
    m.material.alphaMap!.offset.x -= (o.speed * o.dt * o.repeat) / o.size;
    m.material.alphaMap!.offset.y += (o.speed * o.dt * o.repeat * 0.18) / o.size;
  }
  private cloudShade(dark: number, speed: number, dt: number) {
    this.cloudRace = dark > 0.002 ? speed : 0;
    this.cloudSheet("shade", { opacity: dark, speed, dt, y: 0.06, color: 0x05070a, size: 96, repeat: 2 });
  }
  /** How fast the shadows are racing (0: not), and how far into the night the camp's light is (0 day, 1 night): for the cloud overhead. */
  private cloudRace = 0;
  private cloudNight = 1;
  private cloudLast = 0;
  /**
   * The clouds themselves (Ladi, 7 Dec: "I was thinking of legit clouds moving across the screen. This looks like fog."): a
   * few separate puffy clouds, each a flat picture hung between the eye and the camp, crossing west to east and coming round
   * again, each with its shadow on the ground under it. White with grey undersides by day, near black by night.
   */
  private puffs: { top: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; x: number; z: number; w: number; k: number; see: number }[] = [];
  private puffTex(seed: number): THREE.CanvasTexture {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 320;
    const g = cv.getContext("2d")!;
    let r0 = seed * 9301 + 49297;
    const rnd = () => ((r0 = (r0 * 9301 + 49297) % 233280), r0 / 233280);
    // A cloud is a heap of round lobes: a flat-bottomed row, with taller ones piled toward the middle.
    const lobes: [number, number, number][] = [];
    const n = 9 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, mid = 1 - Math.abs(u - 0.5) * 2;
      lobes.push([70 + u * 372 + (rnd() - 0.5) * 30, 200 - mid * (30 + rnd() * 60) - rnd() * 16, 34 + mid * 44 + rnd() * 16]);
    }
    const body = (dx: number, dy: number, grow: number, col: string) => {
      g.fillStyle = col;
      g.beginPath();
      for (const [x, y, r] of lobes) (g.moveTo(x + dx + r + grow, y + dy), g.arc(x + dx, y + dy, r + grow, 0, Math.PI * 2));
      g.fill();
    };
    // Soft at the very edge only: the shape stays a shape.
    g.filter = "blur(3px)";
    body(0, 0, 0, "#9aa2b0");
    g.filter = "blur(6px)";
    g.globalCompositeOperation = "source-atop";
    // Lit from above: the tops white, the underside left grey.
    body(-6, -22, -8, "#eef1f6");
    body(-10, -40, -20, "#ffffff");
    g.globalCompositeOperation = "source-over";
    g.filter = "none";
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  private cloudOver(on: boolean, time: number, rook: THREE.Vector3 | null = null) {
    const C = CAMP_CLOUD, dt = Math.min(0.1, Math.max(0, time - this.cloudLast));
    this.cloudLast = time;
    if (!on) return void this.puffs.forEach((p) => (p.top.visible = p.shadow.visible = false));
    if (!this.puffs.length) {
      const tex = [1, 2, 3].map((s) => this.puffTex(s));
      for (const [i, P] of C.puffs.entries()) {
        const map = tex[i % tex.length]!, w = P[2], h = (w * 320) / 512;
        const top = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: 0x000000, transparent: true, depthWrite: false, fog: false }));
        for (const m of [top, shadow]) (m.rotation.x = -Math.PI / 2), this.scene.add(m);
        top.renderOrder = 40;
        shadow.renderOrder = 4;
        this.puffs.push({ top, shadow, x: P[0], z: P[1], w, k: P[3], see: 1 });
      }
    }
    const n = Math.max(0, Math.min(1, this.cloudNight)), col = new THREE.Color("#dfe3ea").lerp(new THREE.Color(C.night), n);
    const speed = Math.max(C.drift, this.cloudRace * C.race), half = C.span / 2;
    // Where the eye's line to Rook crosses the clouds' height: a cloud there is the one hiding him.
    let at: THREE.Vector3 | null = null;
    if (rook) {
      const eye = this.cam.three.position, to = new THREE.Vector3(rook.x, rook.y + 0.8, rook.z), f = (eye.y - C.h) / Math.max(0.01, eye.y - to.y);
      if (f > 0 && f < 1) at = eye.clone().lerp(to, f);
    }
    for (const p of this.puffs) {
      p.x += speed * p.k * dt;
      const hw = p.w / 2, hh = (p.w * 320) / 512 / 2, O = C.overRook;
      const far = at ? Math.max(Math.abs(at.x - p.x) - hw, Math.abs(at.z - p.z) - hh) : 99;
      const want = O.k + (1 - O.k) * Math.max(0, Math.min(1, far / O.edge + 1));
      p.see += (want - p.see) * Math.min(1, O.rate * dt);
      if (p.x > half) p.x -= C.span;
      p.top.visible = p.shadow.visible = true;
      p.top.position.set(p.x, C.h, p.z);
      // The shadow falls a little off to one side, under it.
      p.shadow.position.set(p.x + C.shadow.dx, 0.07, p.z + C.shadow.dz);
      p.top.material.color.copy(col);
      p.top.material.opacity = (C.dayK + (C.nightK - C.dayK) * n) * p.see;
      p.shadow.material.opacity = C.shadow.k * (1 - n);
    }
  }
  private poleK = 0;
  private dawnT0 = -1;
  private dayT0 = -1;
  private dayK = -1;
  private dayDeep = 0;
  private dayLast = 0;
  private stepDay(day: NonNullable<NonNullable<DrawState["camp"]>["day"]>, time: number, shrine: string) {
    const night = themeFor(shrine), key = `day~${shrine}`, fresh = this.lightKey !== key;
    if (fresh) {
      this.lightKey = key;
      this.dayT0 = this.dayK = this.dawnT0 = -1;
      // The whole theme once, by day, so the far islands and clouds are built in the day's colours.
      this.applyTheme({ ...night, ...CAMP_DAY.day });
      this.windowsOn = false;
    }
    const dt = Math.min(0.1, Math.max(0, time - this.dayLast));
    this.dayLast = time;
    // "Don't touch those.": her poles show up while she says it.
    const pk = this.poleK + ((day.poles ? 1 : 0) - this.poleK) * Math.min(1, POLE_GLINT.ease * dt);
    if (pk > 0.003 || this.poleK > 0.003) glintPoles(this.scene, pk, time);
    this.poleK = pk;
    // The dawn (DAY.dawn): up from the cool dusk to the silver day (look C), with no warm colour.
    if (day.dawn) {
      if (this.dawnT0 < 0) this.dawnT0 = time;
      // From the camp's night through the dusk's grey to the day's, never by way of the low warm sun.
      const u = Math.min(1, (time - this.dawnT0) / DAY.dawn.sec), sm = (t: number) => t * t * (3 - 2 * t), half = 0.7;
      this.cloudShade(0, 0, 0);
      // The clouds stay dark shapes through the dusk half and whiten only as the day comes up.
      this.cloudNight = u < half ? 1 - 0.25 * (u / half) : 0.75 * (1 - sm((u - half) / (1 - half)));
      if (Math.abs(u - this.dayK) >= 0.004 || u === 1) {
        this.dayK = u;
        this.applyLight(u < half ? mixLook(campDusk(1, night), CAMP_DAY.dusk, sm(u / half)) : mixLook(CAMP_DAY.dusk, CAMP_DAY.day, sm((u - half) / (1 - half))), true);
      }
      return;
    }
    if (this.dawnT0 >= 0) (this.dawnT0 = -1), (this.dayK = -1);
    // The afternoon going by (DAY.lapse): the sun goes down across it, and the dusk starts with it down.
    if (day.dusk === undefined && day.lapse === undefined) this.dayT0 = -1;
    else if (this.dayT0 < 0) this.dayT0 = time;
    const D = DAY.dusk, at = CAMP_DAY.duskAt;
    const lin = this.dayT0 < 0 ? 0 : Math.min(1, (time - this.dayT0) / Math.max(0.1, day.lapse !== undefined ? DAY.lapse.sec : D.sec));
    // Under the racing cloud the light goes down in uneven steps: each holds, then drops as the next patch comes over.
    let down = lin;
    if (day.lapse !== undefined && lin < 1) {
      const S = DAY.lapse.steps, n = S.length, i = Math.min(n - 1, Math.floor(lin * n)), u = Math.max(0, Math.min(1, (lin * n - i - 0.45) / 0.55));
      down = (S[i - 1] ?? 0) + (S[i]! - (S[i - 1] ?? 0)) * u * u * (3 - 2 * u);
    }
    // Deeper with each lamp lit, eased so it is never seen to step.
    const want = down < 1 ? 0 : day.lit.length / Math.max(1, DAY_LAMPS.length);
    this.dayDeep = fresh || this.dayT0 < 0 ? 0 : this.dayDeep + Math.sign(want - this.dayDeep) * Math.min(Math.abs(want - this.dayDeep), dt * D.deepen);
    // The cloud's shadows: racing while the afternoon goes by, slowing as the light drops, and gone a few seconds into the dusk.
    if (day.lapse !== undefined && this.dayT0 >= 0) {
      const C = DAY.lapse.cloud, since = time - this.dayT0, over = Math.max(0, since - DAY.lapse.sec);
      const speed = C.slow + (C.fast - C.slow) * Math.pow(1 - down, 1.6);
      this.cloudShade(C.dark * Math.min(1, since / 0.5) * (1 - 0.45 * down) * Math.max(0, 1 - over / C.goSec), speed, dt);
    } else this.cloudShade(0, 0, 0);
    const k = at * down + (1 - at) * this.dayDeep;
    this.cloudNight = Math.max(0, (k - at / 2) / (1 - at / 2));
    if (k === this.dayK || (Math.abs(k - this.dayK) < 0.003 && k < 1)) return;
    this.dayK = k;
    this.applyLight(campDusk(k, night), true);
  }

  /** Part 2, the camp walk: its lamps, the cooking fire, the nightshades; the brazier is cold. Run 2: the same lamps, the brazier lit bank by bank, and its ending. */
  private campFx: CampFx | null = null;
  private run2Fx: Run2Fx | null = null;
  private run2Yard: THREE.Group | null = null;
  /** Run 2's ending on its board (run2-scene.ts): the offspring over the wall, the lantern thrown, the west cart smashed. */
  private run2SceneFx: Run2SceneFx | null = null;
  private herLamp: THREE.PointLight | null = null;
  private stepCamp(st: DrawState, time: number) {
    const r = st.run2;
    if (!r && this.run2Fx) (this.run2Fx.dispose(), (this.run2Fx = null));
    if (!r?.scene?.end && this.run2SceneFx) (this.run2SceneFx.dispose(), (this.run2SceneFx = null));
    const c = st.camp ?? (r && { taps: [], shades: (r.shades ?? []).map((q) => ({ ...q, near: false })) });
    // The cloud overhead: on the camp walks (night 1, the day, night 2), not in run 2.
    if (!st.camp?.day) this.cloudNight = 1;
    this.cloudOver(!!st.camp, time, this.players.get(st.me)?.root.position ?? null);
    if (!c) {
      if (this.campFx) {
        this.campFx.dispose();
        this.campFx = null;
        if (this.fireParts) {
          const p = this.fireParts;
          p.fire.visible = p.embers.visible = p.glow.visible = p.pillar.visible = true;
          p.fire.scale.setScalar(1);
        }
      }
      return;
    }
    if (!this.campFx) {
      this.campFx = new CampFx(glowSprite, r ? RUN2_LIGHTS : undefined);
      this.scene.add(this.campFx.all);
    }
    // The cold brazier: no fire, no light of its own. In run 2 it lights a bank at a time, full on the sixteenth.
    const k = r ? Math.min(1, r.filled / r.of) : 0, on = !!r && r.filled > 0;
    this.brazierLight.intensity = on ? 4 + 36 * k : 0;
    if (this.fireParts) {
      const p = this.fireParts;
      p.fire.visible = p.glow.visible = p.embers.visible = on;
      p.pillar.visible = !!r && r.filled >= r.of;
      if (on) p.fire.scale.set(0.35 + 0.65 * k, 0.2 + 0.8 * k, 0.35 + 0.65 * k);
      else p.fire.scale.setScalar(1);
    }
    // The boy carries no lamp in the camp either.
    for (const rig of this.players.values()) if (rig.cast?.startsWith("fen")) rig.lantern.visible = false;
    const b = st.shrine.board, half = { w: b.width / 2, h: b.height / 2 };
    const by = st.camp?.day ? this.players.get(st.camp.day.by)?.root.position : undefined;
    this.stepCampGate(!!c.gateWide);
    this.campFx.step({ ...(r ? { turn: RUN2.shades.turn, jump: RUN2.shades.jump } : {}), ...(r?.shadesGo !== undefined && st.snap.tick >= r.shadesGo ? { leave: RUN2.shades.fadeSec } : {}), c, time, half, camAt: { x: (st.camAt?.x ?? half.w) - half.w, z: (st.camAt?.y ?? half.h) - half.h }, ...(st.camp?.day ? { day: st.camp.day, ...(by ? { by } : {}) } : {}), ...(st.camp?.day?.dawn?.go ? { leave: DAY.dawn.thinSec } : {}) });
    if (r && this.run2Yard) {
      if (!this.run2Fx) {
        this.run2Fx = new Run2Fx(glowSprite, this.run2Yard);
        this.scene.add(this.run2Fx.all);
      }
      this.run2Fx.step({ r, time, half, tickMs: 600 });
      if (r.scene?.end) (this.run2SceneFx ??= new Run2SceneFx(glowSprite, this.run2Yard, this.scene)).step({ s: r.scene.end, t: st.t, time, half, at: (id) => this.players.get(id)?.root.position, anim: (id) => this.players.get(id)?.body?.userData.anim });
    }
  }

  /** Run 10, the ship home: the cloud sea, the patch ahead, the hull and its lamp, the hooded figure, home at the end (ship-dress.ts), and the light going from night to grey. */
  private shipFx: ShipFx | null = null;
  private stepShip(st: DrawState, time: number) {
    const r = st.ship;
    if (!r || !st.shrine.deck) {
      if (this.shipFx) {
        this.shipFx.dispose();
        this.shipFx = null;
        this.distant.visible = true;
        this.applyTheme(themeFor(st.shrine.id));
      }
      return;
    }
    if (!this.shipFx) {
      loadFerryman();
      this.shipFx = new ShipFx(glowSprite, (n) => models[n], (n) => castBody(n));
      this.scene.add(this.shipFx.all);
      this.distant.visible = false;
    }
    this.brazierLight.intensity = 0;
    const c = st.shrine.board.center, mine = st.snap.players.find((p) => p.id === st.me);
    const at = new Map(st.snap.wisps.map((w) => [w.id, { x: w.x - c.x, y: w.y - c.y, held: mine?.beam === w.id, away: !!w.away }]));
    this.shipFx.step({ r, t: st.t, time, players: this.players, wisps: this.wisps, at });
    // The second clock, which nobody has to read: night to first light.
    const L = SHIP_LOOK, k = r.light, mix = (a: number, b: number) => a + (b - a) * k;
    this.hemi.color.set(L.hemi[0][0]).lerp(TMP_COLOR.set(L.hemi[1][0]), k);
    this.hemi.intensity = mix(L.hemi[0][1], L.hemi[1][1]);
    this.sun.color.set(L.sun[0][0]).lerp(TMP_COLOR.set(L.sun[1][0]), k);
    this.sun.intensity = mix(L.sun[0][1], L.sun[1][1]);
    this.renderer.toneMappingExposure = mix(L.exposure[0], L.exposure[1]);
    (this.scene.background as THREE.Color).copy(this.shipFx.sea);
    (this.scene.fog as THREE.FogExp2).color.copy(this.shipFx.sea);
    // The eye looks down at the cloud: no stars, and no moon.
    this.skyU.uStars.value = 0;
  }

  /** Run 8: wisps that have just fallen away, watched going: down into the chalk, or down a well getting smaller. */
  private fallFx: { key: string; s: THREE.Sprite; x: number; z: number; well: boolean; at: number }[] = [];
  /** Falls already shown, so one is watched going once however long the room holds on that tick. */
  private fallSeen = new Set<string>();
  private fallTick = -1;
  private stepFalls(st: DrawState, time: number) {
    const b = st.shrine.board;
    // The clock has gone back: a new round, and its falls are new.
    if (st.snap.tick < this.fallTick) this.fallSeen.clear();
    this.fallTick = st.snap.tick;
    for (const f of st.snap.falls ?? []) {
      const key = `${f.tick}:${f.wisp}`;
      if (this.fallSeen.has(key)) continue;
      this.fallSeen.add(key);
      const s = glowSprite("#ffb53a", 1.2, 0.5);
      s.material.blending = THREE.NormalBlending;
      s.material.color.set("#f29a1c");
      // Seen through the ground as it goes: there is nothing to hide it down a well.
      s.material.depthTest = !f.well;
      s.renderOrder = 2;
      this.scene.add(s);
      this.fallFx.push({ key, s, x: this.worldX(b, f.x), z: this.worldZ(b, f.y), well: f.well, at: time });
    }
    this.fallFx = this.fallFx.filter((q) => {
      const k = (time - q.at) / (q.well ? FALL.wellSec : FALL.groundSec);
      if (k >= 1 || k < 0) return this.scene.remove(q.s), false;
      // No flare either way: it only dims.
      if (q.well) {
        q.s.position.set(q.x, FALL.low - FALL.wellDrop * k * k, q.z + 0.6 * k);
        q.s.scale.setScalar(1.2 * (1 - 0.8 * k));
        q.s.material.opacity = 0.95 * (1 - k * k * k);
      } else {
        q.s.position.set(q.x, FALL.low - 0.5 * k, q.z);
        q.s.scale.setScalar(1.2 * (1 - 0.5 * k));
        q.s.material.opacity = 0.8 * (1 - k);
      }
      return true;
    });
  }

  /** The theme's own light levels, which the dying brazier turns down and gives back. */
  private dayLight = { hemi: 1, sun: 1, exposure: 1 };
  /** The island's own glowing things (lanterns, blossom) and how bright each is by rights, so the dark can turn them down. */
  private glowBase = new Map<THREE.MeshStandardMaterial, number>();
  private glowFor: THREE.Object3D | null = null;
  private dimGlows(share: number) {
    const first = this.shrineGroup.children[0] ?? null;
    if (this.glowFor !== first) {
      this.glowFor = first;
      const skip = new Set<THREE.Material>();
      for (const o of this.fireParts ? [this.fireParts.fire, this.fireParts.embers, this.fireParts.pillar] : [])
        o.traverse((m) => m instanceof THREE.Mesh && skip.add(m.material as THREE.Material));
      this.shrineGroup.traverse((m) => {
        const mat = m instanceof THREE.Mesh ? m.material : null;
        if (mat instanceof THREE.MeshStandardMaterial && mat.emissiveIntensity > 0.05 && !skip.has(mat) && !this.glowBase.has(mat)) this.glowBase.set(mat, mat.emissiveIntensity);
      });
    }
    for (const [mat, base] of this.glowBase) mat.emissiveIntensity = base * share;
  }
  /**
   * Runs 6 and 7, the night the island goes down. Three tones: firelight, dark ground, and pale
   * cloud coming in from the rim in steps, each with a lurch of the ground. The village is small
   * figures with lamps, who back in toward the fire ahead of the cloud. At the bottom the cloud is
   * over everything and it is all lit orange from above. After the stills the cloud is thrown back
   * to a wall at the rim, which drops with every bank as the island lifts, and the crowd are the
   * meter: more of them raise their lamps and jump with each lift.
   */
  private dyingFx: {
    all: THREE.Object3D[]; ground: THREE.Mesh; veil: THREE.Mesh; wall: THREE.Mesh;
    u: Record<"uLit" | "uDark" | "uCloud" | "uCloudA" | "uVeil" | "uTime", { value: number }> & { uTint: { value: THREE.Color } };
    crowd: { root: THREE.Group; lamp: THREE.Sprite; x: number; z: number; anim?: CastAnim; kid?: CastAnim; real: boolean }[];
    terrace: THREE.Group; house: THREE.Group;
    dust: THREE.Sprite[]; burst: THREE.PointLight; ember: THREE.Sprite;
    part: string; partAt: number; struckAt: number; lit: number; flame: number; cloud: number; wallH: number; lurch: number; lurchAt: number; lurchUp: boolean; up: number; orangeAt: number; dusk: number; duskAt: number;
  } | null = null;
  /** Where one of the crowd is standing now (tile coordinates), for a bubble over them. */
  crowdAt(who: string): { x: number; y: number } | null {
    const fx = this.dyingFx, b = this.dyingBoard;
    const i = DYING.crowd.findIndex((m) => m.who.toLowerCase() === who || m.carries === who);
    if (!fx || !b || i < 0 || Number.isNaN(fx.crowd[i]!.x)) return null;
    return { x: fx.crowd[i]!.x - this.worldX(b, 0), y: fx.crowd[i]!.z - this.worldZ(b, 0) };
  }
  private dyingBoard: Board | null = null;
  private crowdBody(i: number): { body: THREE.Object3D; real: boolean } {
    const m = DYING.crowd[i]!;
    const cast = m.cast && models[m.cast] ? castBody(m.cast) : null;
    if (cast) return { body: cast, real: true };
    if (m.cast && !models[m.cast]) loadCrowd();
    // No model of their own yet: the plain lamplighter figure, a little different in height from the next.
    const plain = models[i % 2 ? "dawn" : "dusk"];
    if (plain) {
      const body = plain.clone();
      body.scale.multiplyScalar(1.8 * (0.88 + (i % 3) * 0.06));
      return { body, real: !m.cast };
    }
    const body = new THREE.Group();
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.2, 10), new THREE.MeshStandardMaterial({ color: "#4a4660", roughness: 0.8 }));
    robe.position.y = 0.6;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: "#8a6a52" }));
    head.position.y = 1.25;
    body.add(robe, head);
    return { body, real: false };
  }
  private dressCrowd() {
    const fx = this.dyingFx!;
    fx.crowd.forEach((f, i) => {
      if (f.real) return;
      const { body, real } = this.crowdBody(i);
      if (!real && f.root.children.length > 1) return;
      for (const c of [...f.root.children]) if (c !== f.lamp) f.root.remove(c);
      f.root.add(body);
      f.real = real;
      f.anim = body.userData.anim as CastAnim | undefined;
      const carried = DYING.crowd[i]!.carries;
      const kid = carried && models[carried] ? castBody(carried) : null;
      if (kid) {
        // On his shoulders.
        kid.position.y = 1.45;
        kid.scale.multiplyScalar(0.9);
        f.root.add(kid);
        f.kid = kid.userData.anim as CastAnim | undefined;
      }
    });
  }
  /**
   * Hesta's terrace (runs 6 and 7): past the north edge of the Kindling ground and above it, with
   * the steps up to it (drawn only; nobody walks them but Lumi at the end) and her house, of which
   * the island view shows the lower half. The village watch from here. Centred on the brazier.
   */
  private makeTerrace(): { terrace: THREE.Group; house: THREE.Group } {
    const T = DYING.terrace, th = this.theme;
    const g = new THREE.Group();
    const std = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
    // Turf like the island's, greyed: it is night, and nobody is looking at the grass.
    const rock = std(th.rock), turf = std("#" + new THREE.Color(th.grass).lerp(new THREE.Color("#3c3a48"), 0.5).getHexString()), stone = std("#8d867c");
    // The terrace: a bank of rock with turf on top, straight along the edge they stand at and rounded behind, dropping to the field at its south face.
    const sh = new THREE.Shape(), r = 2.2, w = T.half, dp = T.depth;
    sh.moveTo(-w + r, 0);
    sh.lineTo(w - r, 0);
    sh.quadraticCurveTo(w, 0, w, r);
    sh.lineTo(w, dp * 0.45);
    sh.quadraticCurveTo(w, dp, w * 0.45, dp);
    sh.lineTo(-w * 0.45, dp);
    sh.quadraticCurveTo(-w, dp, -w, dp * 0.45);
    sh.lineTo(-w, r);
    sh.quadraticCurveTo(-w, 0, -w + r, 0);
    const deep = T.top + 6;
    const bank = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: deep, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2), [turf, rock]);
    bank.position.set(0, T.top - deep, -T.front);
    // A stone kerb along the edge they stand at, broken at the head of the steps.
    for (const side of [-1, 1]) {
      const len = T.half - T.stepsHalf - 0.2;
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.35), stone);
      kerb.position.set(side * (T.stepsHalf + 0.2 + len / 2), T.top + 0.12, -(T.front + 0.18));
      g.add(kerb);
    }
    // The steps, from the field's edge up to the terrace, between two low side walls.
    const run = (T.front - T.stepsFrom) / T.steps, rise = T.top / T.steps;
    for (let i = 0; i < T.steps; i++) {
      const h = rise * (i + 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(T.stepsHalf * 2, h, run + 0.02), stone);
      step.position.set(0, h / 2, -(T.stepsFrom + run * (i + 0.5)));
      g.add(step);
    }
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.4, T.top + 0.35, T.front - T.stepsFrom), rock);
      cheek.position.set(side * (T.stepsHalf + 0.2), (T.top + 0.35) / 2 - 0.02, -(T.stepsFrom + (T.front - T.stepsFrom) / 2));
      // Sloped with the steps: lower at the field end.
      cheek.geometry.translate(0, 0, 0);
      const pos = cheek.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) if (pos.getY(k) > 0 && pos.getZ(k) > 0) pos.setY(k, pos.getY(k) - T.top);
      cheek.geometry.computeVertexNormals();
      g.add(cheek);
    }
    // A flagged path from the head of the steps round her house (her door is on the far side).
    const path = new THREE.Mesh(new THREE.BoxGeometry(T.stepsHalf * 2, 0.04, T.house - 3.5), stone);
    path.position.set(0, T.top + 0.03, -(T.front + (T.house - 3.5) / 2));
    g.add(bank, path);
    // Her house: grey stone and a dark roof until the drawn one loads, its back to the field.
    const house = new THREE.Group();
    const block = makeHouse(7, 7, { wall: "#b8b2a6", roof: "#6a6474" });
    house.add(block);
    house.position.set(0, T.top, -(T.front + T.house));
    house.rotation.y = Math.PI;
    g.add(house);
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = m.receiveShadow = true;
    });
    // Her windows and their lamps: warm light on the people and on her wall, so they read in the dark.
    for (const sx of [-1, 1]) {
      const glow = new THREE.PointLight("#ffc98a", 26, 16, 1.6);
      glow.position.set(sx * 4.6, T.top + 2.6, -(T.front + 1.6));
      g.add(glow);
    }
    return { terrace: g, house };
  }
  /** Whatever the island grew where the terrace and its steps now are (rim trees, posts) is put away, once for each time the island is built. */
  private clearTerraceGround(terrace: THREE.Group) {
    const first = this.shrineGroup.children[0], n = this.shrineGroup.children.length;
    if (this.shrineGroup.userData.terraceFor === first && this.shrineGroup.userData.terraceN === n) return;
    this.shrineGroup.userData.terraceFor = first;
    this.shrineGroup.userData.terraceN = n;
    const T = DYING.terrace, at = new THREE.Vector3();
    const walk = (o: THREE.Object3D, depth: number) => {
      for (const c of o.children) {
        c.getWorldPosition(at);
        const x = at.x - terrace.position.x, north = terrace.position.z - at.z;
        const big = (c as THREE.Mesh).isMesh && ((c as THREE.Mesh).geometry.boundingSphere?.radius ?? 0) > 12;
        if (!big && north > T.stepsFrom - 0.6 && Math.abs(x) < (north > T.front - 1.2 ? T.half + 1 : T.stepsHalf + 1.6)) c.visible = false;
        else if (depth < 1 && c.children.length && !(c as THREE.Mesh).isMesh) walk(c, depth + 1);
      }
    };
    walk(this.shrineGroup, 0);
  }
  private stepDying(st: DrawState, time: number) {
    const d = st.dying, flame = st.snap.flame;
    if (!d || flame === undefined) {
      if (this.dyingFx) {
        this.scene.remove(...this.dyingFx.all);
        this.dyingFx = null;
        this.hemi.intensity = this.dayLight.hemi;
        this.sun.intensity = this.dayLight.sun;
        this.renderer.toneMappingExposure = this.dayLight.exposure;
        this.skyU.uStars.value = this.theme.sky.stars;
        this.dimGlows(1);
        if (this.fireParts) {
          const f = this.fireParts;
          f.fire.scale.setScalar(1);
          f.embers.visible = f.pillar.visible = true;
          f.glow.scale.setScalar(2.6);
          f.glow.material.opacity = 0.3;
        }
      }
      return;
    }
    const b = (this.dyingBoard = st.shrine.board);
    const cx = this.worldX(b, b.center.x), cz = this.worldZ(b, b.center.y);
    const after = d.part !== "six" && d.part !== "bottom" && d.part !== "stills";
    if (!this.dyingFx) {
      const u = { uLit: { value: 9 }, uDark: { value: 0.5 }, uCloud: { value: DYING.cloud.start as number }, uCloudA: { value: 0.94 }, uVeil: { value: 0 }, uTime: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
      const plane = new THREE.PlaneGeometry(160, 160);
      plane.rotateX(-Math.PI / 2);
      const ground = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: NIGHT_CLOUD_FS, uniforms: u, transparent: true, depthWrite: false }));
      ground.renderOrder = 3;
      // The veil: the same cloud, knee deep, so whatever stands in it is half gone.
      const veil = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: NIGHT_CLOUD_FS, uniforms: { ...u, uVeil: { value: 1 } }, transparent: true, depthWrite: false }));
      veil.renderOrder = 5;
      // Run 7: the cloud's face at the rim, standing as a wall.
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(CLOUD_WALL.at, CLOUD_WALL.at + 0.8, 1, 72, 1, true), new THREE.MeshBasicMaterial({ color: "#aab4cc", transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      wall.renderOrder = 5;
      const crowd = DYING.crowd.map((m) => {
        const root = new THREE.Group();
        const lamp = glowSprite(m.c, m.s * CROWD_LAMP, 0.9);
        lamp.material.fog = false;
        lamp.position.set(0.38, 1.0, 0.1);
        // Drawn over the cloud's veil: a lamp is what is seen of someone standing in it.
        lamp.renderOrder = 6;
        root.add(lamp);
        return { root, lamp, x: NaN, z: NaN, real: false };
      });
      const dust = Array.from({ length: 16 }, () => glowSprite("#8a7a70", 3, 0));
      for (const s of dust) (s.material.blending = THREE.NormalBlending), s.material.color.set("#6a5c54"), (s.renderOrder = 6);
      const burst = new THREE.PointLight("#ff9a4a", 0, 120, 1.1);
      // The crater's own warmth, so the glass shows where the fire's light doesn't reach yet.
      const ember = glowSprite("#ff6a1a", 1, 0);
      ember.renderOrder = 4;
      const { terrace, house } = this.makeTerrace();
      terrace.position.set(cx, 0, cz);
      const all = [ground, veil, wall, terrace, ...crowd.map((f) => f.root), ...dust, burst, ember];
      this.scene.add(...all);
      this.dyingFx = { all, ground, veil, wall, u, crowd, terrace, house, dust, burst, ember, part: d.part, partAt: time, struckAt: after ? time - 9 : -99, lit: st.snap.lit ?? 9, flame, cloud: d.cloud ?? CLOUD_WALL.at, wallH: after ? CLOUD_WALL.high : 0, lurch: d.lurch ?? 0, lurchAt: -9, lurchUp: false, up: 0, orangeAt: -1, dusk: 0, duskAt: -1 };
    }
    const fx = this.dyingFx;
    this.dressCrowd();
    // Her house: the drawn one in place of the block-out once it has loaded.
    if (!fx.house.userData.filled && models["hesta-house"]) {
      fx.house.clear();
      fx.house.add(models["hesta-house"]!.clone());
      fx.house.userData.filled = true;
    }
    this.clearTerraceGround(fx.terrace);
    if (fx.part !== d.part) {
      if (d.part === "seven") fx.struckAt = time;
      fx.part = d.part;
      fx.partAt = time;
    }
    if ((d.lurch ?? 0) !== fx.lurch) {
      fx.lurchUp = after;
      fx.lurch = d.lurch ?? 0;
      fx.lurchAt = time;
    }
    // The ground lurches: the eye dips (or, in run 7, rises) and shakes for half a second.
    const lk = (time - fx.lurchAt) / LURCH.sec;
    if (lk >= 0 && lk < 1) {
      const cam = this.cam.three, env = Math.sin(Math.PI * lk) * (1 - lk * 0.5);
      cam.position.y += (fx.lurchUp ? LURCH.rise : -LURCH.dip) * env;
      cam.position.x += Math.sin(time * 71) * LURCH.shake * (1 - lk);
      cam.position.z += Math.sin(time * 53 + 1) * LURCH.shake * 0.6 * (1 - lk);
      cam.rotation.z += Math.sin(time * 37) * 0.012 * (1 - lk) * (fx.lurchUp ? 0.5 : 1);
      cam.updateMatrixWorld();
    }
    // The flame eases, so the fire breathes. The cloud does not: it comes in a step at a time, quickly.
    fx.lit += ((st.snap.lit ?? 0) - fx.lit) * 0.08;
    fx.flame += (flame - fx.flame) * 0.08;
    const k = fx.flame / 100;
    const since = time - fx.struckAt;
    const closed = d.part === "bottom" || d.part === "stills";
    const lift = Math.min(1, (d.lift ?? 0) / DYING.seven.cloudGone);
    const share = Math.min(1, (d.lift ?? 0) / Math.max(1, d.lifts ?? 9));
    // After the stills the cloud is thrown outward off the ground in one ring, to a wall at the rim.
    // At the bottom it closes over Rook too: only the embers and the lamps show through.
    const cloudTo = after ? CLOUD_WALL.at : d.blind ? 1.5 : (d.cloud ?? DYING.cloud.start) + (closed ? 0 : CLOUD_DRAW.out);
    fx.cloud += (cloudTo - fx.cloud) * (after ? 0.12 : 0.2);
    // The wall drops a step with each lift, and is gone, with the cloud round the island, after the sixth.
    fx.wallH += ((after ? CLOUD_WALL.high * (1 - lift) : 0) - fx.wallH) * 0.1;
    if (!d.orange) fx.orangeAt = -1;
    else if (fx.orangeAt < 0) fx.orangeAt = time;
    const orange = d.orange ? Math.min(1, (time - fx.orangeAt) / 0.5) : 0;
    fx.ground.position.set(cx, 0.07, cz);
    fx.veil.position.set(cx, after ? Math.max(0.05, fx.wallH) : closed ? 1.25 : 0.85, cz);
    fx.veil.visible = !after || fx.wallH > 0.08;
    fx.u.uTime.value = time;
    fx.u.uCloud.value = fx.cloud;
    fx.u.uCloudA.value = after ? 0.94 * Math.min(1, fx.wallH / 0.6) : 0.94;
    const pale = after ? 1 : CLOUD_DRAW.dull + (1 - CLOUD_DRAW.dull) * Math.min(1, Math.max(0, 1 - (fx.flame - 10) / (DYING.six.flame - 10)));
    // While the comet comes down on the map, the cloud goes dusky round it so its own light shows.
    if (d.comet === undefined) (fx.dusk = 0), (fx.duskAt = -1);
    else fx.dusk = Math.min(1, (time - (fx.duskAt < 0 ? (fx.duskAt = time) : fx.duskAt)) / 0.6);
    fx.u.uTint.value.setRGB(pale, pale, pale).lerp(new THREE.Color(1.25, 0.72, 0.36), orange).lerp(new THREE.Color(0.22, 0.1, 0.1), fx.dusk);
    // The firelight is the warm tone; the ground past it is dark, but lifted enough to read. The cloud hides things, not the dark.
    fx.u.uLit.value = Math.min(fx.lit, fx.cloud - 2) + (after ? share * 20 : 0);
    fx.u.uDark.value = 0.62 * (1 - share) * (1 - orange * 0.5 * (1 - fx.dusk));
    fx.wall.visible = after && fx.wallH > 0.08;
    fx.wall.position.set(cx, fx.wallH / 2, cz);
    fx.wall.scale.set(1, Math.max(0.01, fx.wallH), 1);
    (fx.wall.material as THREE.MeshBasicMaterial).opacity = 0.86 * Math.min(1, fx.wallH / 0.6);
    // Everything off the ground: night, lifted so the board can be read, and its own light coming back as the island lifts.
    const up = Math.max(0.42 + 0.2 * k, share, orange * 0.7) * (1 - fx.dusk * 0.7);
    this.hemi.intensity = this.dayLight.hemi * up;
    this.sun.intensity = this.dayLight.sun * (0.3 + 0.7 * share);
    this.renderer.toneMappingExposure = this.dayLight.exposure * (0.85 + 0.15 * share) * (1 - fx.dusk * 0.45);
    this.dimGlows(0.4 + 0.6 * share);
    // Under the cloud there are no stars. They come out when the wall is gone.
    this.skyU.uStars.value = this.theme.sky.stars * (after ? Math.max(0.15, 1 - fx.wallH / CLOUD_WALL.high) : 0.15);
    // The fire shows the flame: its height and its brightness. No bar, no number.
    if (this.fireParts) {
      const f = this.fireParts;
      f.fire.scale.set(0.35 + 0.75 * k, 0.12 + 1.15 * k, 0.35 + 0.75 * k);
      f.embers.visible = k > 0.05;
      f.pillar.visible = k > 0.97;
      f.glow.scale.setScalar(0.8 + 3.4 * k);
      f.glow.material.opacity = 0.12 + 0.4 * k;
    }
    const flick = Math.sin(time * 9) * 0.1 + Math.sin(time * 23) * 0.07;
    this.brazierLight.intensity = (4 + 60 * k) * (1 + flick);
    this.brazierLight.distance = Math.max(6, fx.lit * 2.4 + 3);
    // Lit from above, every figure and the fog: something is coming down.
    const sx = this.worldX(b, d.strike.x), sz = this.worldZ(b, d.strike.y);
    fx.burst.position.set(sx + 2, 16 - 6 * orange, sz - 6);
    fx.burst.intensity = orange > 0 ? 500 * orange : since >= 0 && since < 1.6 ? 300 * (1 - since / 1.6) : 0;
    this.stepComet(d, sx, sz, time, fx.burst);
    // The strike on the map: the ground jolts.
    if (d.part === "seven" && fx.struckAt === time && this.cometFx) (fx.lurchAt = time), (fx.lurchUp = false);
    // The village, never on the field (Ladi): up on Hesta's terrace by her house all through, looking down; the meter in run 7; at the end only Lumi comes down the steps, to her father.
    const rook = st.snap.players.find((p) => p.id === st.me);
    const n = DYING.crowd.length;
    fx.up += (share - fx.up) * 0.05;
    fx.crowd.forEach((f, i) => {
      const m = DYING.crowd[i]!;
      let to = crowdSpot(b, i);
      const ox = this.worldX(b, 0), oz = this.worldZ(b, 0);
      if (d.part === "after" && m.who === "Lumi" && rook) {
        // Along the terrace to the head of the steps, down them, and out to him.
        const T = DYING.terrace, mid = b.center.x + 0.5, north = Number.isNaN(f.z) ? 99 : b.center.y + 0.5 - (f.z - oz);
        const onSteps = Math.abs(f.x - ox - mid) < T.stepsHalf - 0.3;
        to = north > T.front - 0.2 && !onSteps ? { x: mid, y: b.center.y + 0.5 - T.front - 0.4 } : north > T.stepsFrom ? { x: mid, y: b.center.y + 0.5 - T.stepsFrom + 0.3 } : { x: rook.x + 1.4, y: rook.y + 0.6 };
      }
      const tx = ox + to.x, tz = oz + to.y;
      if (Number.isNaN(f.x)) (f.x = tx), (f.z = tz);
      const dx = tx - f.x, dz = tz - f.z, far = Math.hypot(dx, dz);
      // They walk, they do not slide: a steady pace, quicker when the cloud jumps.
      const pace = Math.min(far, d.part === "after" ? 0.085 : 0.02 + far * 0.03);
      if (far > 0.001) (f.x += (dx / far) * pace), (f.z += (dz / far) * pace);
      // Raised lamps and jumping spread through the crowd with each lift, a few at a time.
      const order = (i * 5) % n, cheer = Math.max(0, Math.min(1, fx.up * n - order));
      const hop = cheer * Math.abs(Math.sin(time * (5.5 + (i % 3)) + i * 1.3)) * 0.32;
      f.root.position.set(f.x, terraceHeight(b, f.x - ox, f.z - oz) + hop, f.z);
      f.root.visible = !!d.crowd;
      f.lamp.position.y = 1.0 + cheer * (1.15 + 0.12 * Math.sin(time * 7 + i));
      f.lamp.material.opacity = Math.min(1, (m.who === "Lumi" ? 1 : 0.75 + 0.1 * Math.sin(time * 0.9 + i * 1.7)) + cheer * 0.2);
      f.lamp.scale.setScalar(m.s * CROWD_LAMP * (1 + cheer * 0.35));
      // In run 6 they face the fire and him. After, they face her; walking in at the end, the way they are going.
      const face = after ? (far > 0.3 && d.part === "after" ? Math.atan2(dx, dz) : Math.atan2(sx - f.x, sz - f.z)) : Math.atan2(cx - f.x, cz - f.z);
      f.root.rotation.y = lerpAngle(f.root.rotation.y, face, 0.08);
      if (f.anim) (f.anim.set(far > 0.15 ? "walk" : "idle"), f.anim.update(time));
      if (f.kid) (f.kid.set("idle"), f.kid.update(time));
    });
    fx.ember.visible = after;
    fx.ember.position.set(sx, 0.5, sz);
    fx.ember.scale.setScalar(d.strike.r * 3.2);
    fx.ember.material.opacity = after ? (0.24 + 0.05 * Math.sin(time * 1.7)) * (1 - share * 0.6) : 0;
    // The crater smokes: dust rolling out from the strike and thinning.
    fx.dust.forEach((s, i) => {
      const t = since / 4.2;
      s.visible = t >= 0 && t < 1;
      if (!s.visible) return;
      const a = (i / fx.dust.length) * Math.PI * 2 + i * 0.7, r = (1.5 + (i % 4) * 0.9) + t * (3 + (i % 3) * 1.6);
      s.position.set(sx + Math.cos(a) * r, 0.8 + t * (1 + (i % 5) * 0.5), sz + Math.sin(a) * r);
      s.material.opacity = 0.55 * (1 - t) * Math.min(1, t * 8 + 0.4);
      s.scale.setScalar(2.4 + t * 4.5);
    });
  }

  /**
   * Run 6's comet, seen on the map between the pictures (Ladi, 24 Nov): a white-hot head in an
   * orange glow with a long tail, coming down out of the sky onto the terrace, faster and brighter
   * all the way, lighting everything; a hot spot grows on the ground under it. At the strike, a
   * ring of light runs out over the ground and fades (her picture comes up over it).
   */
  private cometFx: { all: THREE.Object3D[]; head: THREE.Sprite; glow: THREE.Sprite; core: THREE.Mesh; tail: THREE.Mesh[]; spot: THREE.Sprite; ring: THREE.Mesh; at: number; hitAt: number; from?: THREE.Vector3 } | null = null;
  private stepComet(d: NonNullable<DrawState["dying"]>, sx: number, sz: number, time: number, light: THREE.PointLight) {
    if (d.comet === undefined && !this.cometFx) return;
    if (!this.cometFx) {
      const head = glowSprite("#fff1d0", 2.4, 1), glow = glowSprite("#ff5a10", 6, 0.85), spot = glowSprite("#ff7a20", 1, 0);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: "#fffaf0", fog: false, toneMapped: false }));
      const tail = [
        [0.0, 0.45, "#ffd890", 0.85],
        [0.0, 1.3, "#ff5a10", 0.4],
      ].map(([r0, r1, c, o]) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r0 as number, r1 as number, 1, 12, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: c as string, transparent: true, opacity: o as number, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
        m.renderOrder = 8;
        return m;
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      for (const o of [head, glow, spot]) (o.renderOrder = 9), (o.material.fog = false);
      // It is above the cloud until the last moment: drawn over it.
      for (const o of [head, glow, core, ...tail]) (o.material as THREE.Material).depthTest = false;
      core.renderOrder = 10;
      const all = [head, glow, core, ...tail, spot, ring];
      this.scene.add(...all);
      this.cometFx = { all, head, glow, core, tail, spot, ring, at: time, hitAt: -1 };
    }
    const C = this.cometFx;
    const sec = (DYING.landingShow.comet * TICK_MS) / 1000;
    const k = d.comet !== undefined ? Math.min(1, (time - C.at) / sec) : 1;
    if (d.comet === undefined && C.hitAt < 0) C.hitAt = time;
    // Down out of the north-west sky, a little toward the eye, onto the terrace; quicker as it comes.
    // It comes in at the top left of the screen, high up, whatever the eye's framing.
    if (!C.from) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(-0.82, 0.95), this.cam.three);
      const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -13), new THREE.Vector3());
      C.from = hit ?? new THREE.Vector3(sx - 19, 21, sz - 15);
    }
    const from = C.from, to = new THREE.Vector3(sx, 0.6, sz);
    const e = k * k * (0.35 + 0.65 * k);
    const pos = from.clone().lerp(to, e), dir = to.clone().sub(from).normalize();
    const falling = C.hitAt < 0;
    for (const o of [C.head, C.glow, C.core, ...C.tail]) o.visible = falling;
    if (falling) {
      C.head.position.copy(pos);
      C.glow.position.copy(pos);
      C.core.position.copy(pos);
      C.head.scale.setScalar(2.4 + 1.8 * k + Math.sin(time * 40) * 0.2);
      C.glow.scale.setScalar(6 + 6 * k);
      // The tail streams back up the way it came, longer as it speeds up.
      C.tail.forEach((m, i) => {
        m.position.copy(pos);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
        m.scale.set(1 + 0.3 * k, (i ? 16 : 11) * (0.5 + 0.8 * k), 1 + 0.3 * k);
        m.rotation.y += 0;
      });
      light.position.copy(pos);
      light.intensity = 120 + 900 * k * k;
      light.color.set("#ffb070");
    }
    // The hot spot on the ground under it, growing as it comes.
    C.spot.position.set(sx, 0.3, sz);
    C.spot.visible = true;
    const after = falling ? 0 : time - C.hitAt;
    C.spot.scale.setScalar(falling ? 2 + 8 * e : 10 + after * 6);
    C.spot.material.opacity = falling ? 0.25 + 0.75 * e : Math.max(0, 1 - after / 1.5);
    // The strike: a ring of light runs out across the ground.
    C.ring.visible = !falling && after < 1.6;
    if (C.ring.visible) {
      C.ring.position.set(sx, 0.25, sz);
      C.ring.scale.setScalar(1 + after * 16);
      (C.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - after / 1.6);
      light.position.set(sx, 3, sz);
      light.intensity = 3000 * Math.max(0, 1 - after / 1.2);
    }
    if (!falling && after > 2.5) {
      this.scene.remove(...C.all);
      this.cometFx = null;
    }
  }

  /** The moored skiff: what it hangs from, its rope and the shade under it. */
  private moored: { slot: THREE.Group; y: number; post: THREE.Vector3; bow: THREE.Vector3; rope: THREE.Mesh[]; shade: THREE.Mesh; flame?: [THREE.Sprite, THREE.Sprite] } | null = null;
  private landingPost: THREE.Vector3 | null = null;
  /**
   * Moors a skiff (Ladi): a slack rope from its bow to a post, a faint soft shade below it, and
   * a slow bob, so it reads as a boat riding the air and not one stuck in the sky. The bow is
   * the lantern on its bowsprit, where the maps thread's sky skiff ties off.
   */
  private moor(slot: THREE.Group, post: THREE.Vector3) {
    const mat = new THREE.MeshStandardMaterial({ color: "#8a6a3c", roughness: 1 });
    const geo = new THREE.CylinderGeometry(0.04, 0.04, 1, 5);
    const rope = Array.from({ length: MOORING.links }, () => {
      const m = new THREE.Mesh(geo, mat);
      this.shrineGroup.add(m);
      return m;
    });
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: GLOW, color: "#27303f", transparent: true, opacity: MOORING.shade, depthWrite: false, fog: false }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.scale.set(3.6, 3.6, 1);
    shade.position.set(slot.position.x, slot.position.y - 1.4, slot.position.z);
    this.shrineGroup.add(shade);
    this.moored = { slot, y: slot.position.y, post, bow: new THREE.Vector3(MOORING.tie[0], MOORING.tie[1], MOORING.tie[2]), rope, shade };
    // Its bow lantern burns with the path lamps and rides the bob.
    const glow = glowSprite("#ffb65a", 1.3, 0), core = glowSprite("#ffe2a0", 0.5, 0);
    this.shrineGroup.add(glow, core);
    this.moored.flame = [glow, core];
    const lit = new THREE.Group();
    lit.userData.filled = true;
    this.pathLamps.push({ slot: lit, glow, core, mats: [], state: "off", seed: 6.5 });
    this.stepMoored(0);
  }
  /** A tile whoever is on stands raised (the referee stand's top step). */
  private perch: { x: number; y: number; h: number } | null = null;
  private streamers: { cloth: THREE.Mesh; seed: number }[] = [];
  /** Streamers ripple along their length, more toward the free end. */
  private stepStreamers(time: number) {
    for (const s of this.streamers) {
      const pos = s.cloth.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) / 1.9 + 0.5;
        pos.setZ(i, Math.sin(time * 6 - u * 7 + s.seed) * 0.22 * u);
      }
      pos.needsUpdate = true;
    }
  }
  private stepMoored(time: number) {
    const m = this.moored;
    if (!m) return;
    const ph = (time * Math.PI * 2) / MOORING.period;
    m.slot.position.y = m.y + Math.sin(ph) * MOORING.bob;
    m.slot.rotation.z = Math.sin(ph + 1.1) * MOORING.roll;
    (m.shade.material as THREE.MeshBasicMaterial).opacity = MOORING.shade * (1 - 0.15 * Math.sin(ph));
    // The rope hangs in a sagging curve from the post to the bow, and its boat end rides the bob.
    this.shrineGroup.updateMatrixWorld(true);
    const a = this.shrineGroup.worldToLocal(m.slot.localToWorld(m.bow.clone()));
    m.flame?.[0].position.copy(a);
    m.flame?.[1].position.copy(a).setY(a.y + 0.2);
    const span = a.distanceTo(m.post), sag = Math.max(0.12, MOORING.slack * span);
    const at = (k: number) => a.clone().lerp(m.post, k).setY(a.y + (m.post.y - a.y) * k - sag * 4 * k * (1 - k));
    const up = new THREE.Vector3(0, 1, 0);
    m.rope.forEach((link, i) => {
      const p = at(i / m.rope.length), q = at((i + 1) / m.rope.length);
      link.position.copy(p).lerp(q, 0.5);
      link.scale.y = p.distanceTo(q);
      link.quaternion.setFromUnitVectors(up, q.sub(p).normalize());
    });
  }

  /**
   * The Sieve's island: the shelf round the chalk (the island's top) in the same slabs, darker and
   * weathered, not walked on; and the maps thread's chalk cliff rock on its sides.
   */
  private dressSieveIsland(island: THREE.Group, seg: number) {
    const [under, ...rest] = island.children as THREE.Mesh[];
    if (under?.isMesh) {
      const pos = under.geometry.getAttribute("position"), uv: number[] = [];
      // Round the island by segment, down it by height: about 6 tiles a repeat.
      for (let k = 0; k < pos.count; k++) uv.push(((k % (seg + 1)) / seg) * 22, pos.getY(k) / 6);
      under.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      const m = under.material as THREE.MeshStandardMaterial;
      m.map = tex("textures/rock-sieve-cliff.webp", 1);
      m.needsUpdate = true;
    }
    const top = rest.find((o) => o.isMesh && o.geometry.type === "ShapeGeometry");
    // Rough chalk rock, not cut slabs, so it reads as ground nobody walks on.
    if (top) top.material = new THREE.MeshStandardMaterial({ map: tex("textures/rock-sieve-cliff.webp", 1 / 6), color: "#c9c0aa", roughness: 1 });
  }

  private tapRay = new THREE.Raycaster();
  /**
   * The drawn place under this point of the screen (a house, the shrine, the Kindling brazier...),
   * by its kind on the map ("house" for Rook's), or null. Only the model as drawn counts: the
   * ground and the path beside a house are not the house (Ladi).
   */
  placeAt(sx: number, sy: number): string | null {
    this.tapRay.setFromCamera(new THREE.Vector2((sx / this.cam.w) * 2 - 1, -(sy / this.cam.h) * 2 + 1), this.cam.three);
    // No farther than the ground: a model's footing below the grass is not a place to tap.
    const ray = this.tapRay.ray;
    this.tapRay.far = ray.direction.y < -1e-6 ? -ray.origin.y / ray.direction.y : Infinity;
    const shown = (o: THREE.Object3D | null) => {
      for (; o; o = o.parent) if (!o.visible) return false;
      return true;
    };
    let best: { d: number; place: string } | null = null;
    for (const s of this.placeSlots) {
      const place = s.group.userData.place as string | undefined;
      if (!place) continue;
      const hit = this.tapRay.intersectObject(s.group, true).find((h) => (h.object as THREE.Mesh).isMesh && shown(h.object));
      if (hit && (!best || hit.distance < best.d)) best = { d: hit.distance, place };
    }
    return best?.place ?? null;
  }

  private placeSlot(model: string, blockout: THREE.Object3D, x: number, z: number, rot = 0, y = 0) {
    const slot = new THREE.Group();
    slot.add(blockout);
    blockout.position.y -= y;
    slot.position.set(x, y, z);
    slot.rotation.y = rot;
    this.shrineGroup.add(slot);
    this.placeSlots.push({ group: slot, model });
    return slot;
  }

  private refreshProps() {
    this.fillHouse();
    for (const p of this.propSlots) this.fillProp(p.kind, p.group, p.seed);
    this.refreshBrazier();
    for (const r of this.players.values()) this.dressPlayer(r);
  }

  // -------------------------------------------------------------- players and wisps

  private makePlayer(guild: Guild, flame: string, cast: string | null, skin: SkinDef | null = null): PlayerRig {
    const root = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.46, 40),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(flame).multiplyScalar(1.6), transparent: true, opacity: 0.9, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);
    const lantern = glowSprite(flame, 0.9);
    root.add(lantern);
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.22),
      new THREE.ShaderMaterial({
        vertexShader: UV_VS,
        fragmentShader: BEAM_FS,
        uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(flame) }, uDash: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    beam.visible = false;
    this.scene.add(beam);
    this.scene.add(root);
    const rig: PlayerRig = { root, body: null, bodyKind: null, ring, lantern, beam, facing: 0, guild, cast, skin, anim: newPose(), worn: new WornFx(), portTick: -1, spentUntil: 0, slide: 0, scuffed: 0, chair: null, rideTick: -9, rideStart: -9, prey: null, ward: null };
    root.add(rig.worn.group);
    // Rook carries no lantern glow: it hides his face. Nor do the crew of Part 2, who are no lamplighters.
    lantern.visible = cast !== "rook" && cast !== "outrider" && !cast?.startsWith("crew-");
    this.dressPlayer(rig);
    return rig;
  }

  /** Is this lamplighter shut in ice? Going in, they are caught in a fright; coming out, their bones are handed back to their clips. */
  private inIce(rig: PlayerRig, id: number, st: DrawState): boolean {
    const iced = !!st.snap.blocks?.iced.some((i) => i[0] === id);
    if (iced && !rig.thaw && rig.body) rig.thaw = panic(rig.body, id);
    else if (!iced && rig.thaw) (rig.thaw(), (rig.thaw = undefined), (rig.ring.position.y = 0.03));
    return iced;
  }

  /**
   * This frame's pose: stride and bob from walking or running, the staff raised to pull or thrust
   * to push, and a flinch when an offspring's gaze or the nightshades hurt them.
   */
  private pose(
    rig: PlayerRig,
    p: { id: number; run: boolean; beam: number | null; mode: "pull" | "push"; hurt?: { by: "eye" | "shade" | "gust"; at: number } } & WornState,
    moving: boolean,
    time: number,
    tick: number,
    stopped = false,
  ) {
    const s = rig.anim;
    const dt = s.last < 0 ? 0 : Math.min(0.1, Math.max(0, time - s.last));
    s.last = time;
    const running = moving && p.run;
    // Steps a second: walking is a tile a tick (0.6 s), running two.
    s.phase += dt * Math.PI * 2 * (running ? 2.4 : moving ? 1.5 : 0);
    s.stride = approach(s.stride, moving ? (running ? 1.35 : 1) : 0, 10, dt);
    s.run = approach(s.run, running ? 1 : 0, 8, dt);
    const reaching = p.beam !== null;
    s.pull = approach(s.pull, reaching && p.mode === "pull" ? 1 : 0, 9, dt);
    s.push = approach(s.push, (reaching && p.mode === "push") || time < s.strikeUntil ? 1 : 0, time < s.strikeUntil ? 30 : 9, dt);
    if (p.hurt && p.hurt.at !== s.hurtAt && tick - p.hurt.at < 3) {
      s.hurtAt = p.hurt.at;
      s.hurt = 1;
      s.hurtCol.set(p.hurt.by === "eye" ? "#ff4a2a" : p.hurt.by === "gust" ? "#ff9a30" : "#8a5cff");
    }
    s.hurt = Math.max(0, s.hurt - dt * 1.0);
    const hit = s.hurt;
    // A sharp knock back that eases out, with a shiver on top.
    const knock = Math.sin(Math.min(1, (1 - hit) * 4) * Math.PI) * hit;
    const tug = Math.sin(time * 9 + p.id) * 0.06;
    if (s.mixer) {
      // Rigged: clips do the moving. One-shots (push, hurt) play out; loops follow what the player is doing.
      const pushing = reaching && p.mode === "push";
      if (time < s.strikeUntil) {
        // Dark Harvest: the staff driven into a mask's back.
        if (s.clip !== "push") this.playClip(s, "push");
        s.oneShotUntil = s.strikeUntil;
      } else if (hit > 0.97 && s.clip !== "hurt") {
        this.playClip(s, "hurt");
        s.oneShotUntil = time + 0.6;
      } else if (pushing && s.clip !== "push" && time >= s.oneShotUntil) {
        this.playClip(s, "push");
        s.oneShotUntil = time + 0.8;
      } else if (time >= s.oneShotUntil) {
        const want = reaching && p.mode === "pull" ? "pull" : pushing ? s.clip : running ? "run" : moving ? "walk" : time < s.cheerUntil && s.actions.has("celebrate") ? "celebrate" : "idle";
        this.playClip(s, want);
      }
      if (!stopped) s.mixer.update(dt);
      s.u.uStride.value = 0;
      s.u.uArm.value = 0;
      s.u.uHurt.value = Math.pow(hit, 1.5) * (0.6 + 0.4 * Math.sin(time * 40));
      rig.worn.update(p, time, dt, this.cam.three.quaternion, (this.renderer.domElement.height / 2) * this.cam.three.projectionMatrix.elements[5]!);
      s.u.uSolar.value = rig.worn.solar;
      s.u.uMud.value = rig.worn.mud;
      s.u.uTime.value = time;
      return { bob: 0, lean: 0, shake: 0, squash: 1, arm: 0 };
    }
    s.u.uPhase.value = s.phase;
    s.u.uStride.value = s.stride;
    // Pull: staff raised toward the wisp, tugging. Push: staff thrust forward. Walking: a slight swing.
    s.u.uArm.value = s.pull * (0.4 + tug) + s.push * (0.62 + tug * 0.5) - Math.sin(s.phase) * 0.12 * s.stride * (1 - s.pull - s.push) - hit * 0.4;
    s.u.uHurt.value = Math.pow(hit, 1.5) * (0.6 + 0.4 * Math.sin(time * 40));
    const px = (this.renderer.domElement.height / 2) * this.cam.three.projectionMatrix.elements[5]!;
    rig.worn.update(p, time, dt, this.cam.three.quaternion, px);
    s.u.uSolar.value = rig.worn.solar;
    s.u.uMud.value = rig.worn.mud;
    s.u.uTime.value = time;
    const bobAmp = 0.04 + s.run * 0.04;
    return {
      bob: s.stride > 0.05 ? Math.abs(Math.sin(s.phase)) * bobAmp * Math.min(1, s.stride) : Math.sin(time * 1.6 + p.id) * 0.03,
      lean: s.run * 0.22 + s.stride * 0.05 - s.pull * 0.12 + s.push * 0.1 - knock * 0.45,
      shake: hit > 0 ? Math.sin(time * 55) * 0.06 * hit : Math.sin(s.phase) * 0.03 * s.stride,
      squash: 1 - knock * 0.1,
      arm: s.u.uArm.value,
    };
  }

  /** A rigged lamplighter: a mixer with every clip ready, and the staff bone for the lantern glow. */
  private rigClips(body: THREE.Object3D, s: PoseState, clips: THREE.AnimationClip[]) {
    s.mixer?.stopAllAction();
    s.mixer = null;
    s.actions.clear();
    s.clip = "";
    s.staffBone = null;
    s.legs = [];
    if (!clips.length) return;
    body.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) o.frustumCulled = false;
    });
    s.mixer = new THREE.AnimationMixer(body);
    for (const c of clips) {
      const a = s.mixer.clipAction(c);
      if (c.name === "push" || c.name === "hurt") {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      s.actions.set(c.name, a);
    }
    // The legs, as they stand at rest, and as they fold to sit: thighs out in front, shins hanging from the knee.
    // (The loader drops the dot from a bone's name: "thigh.L" is "thighL" here.)
    for (const side of ["L", "R"]) {
      // A skin's are the cast's ("thigh_L"), and its knee bends the other way about its axis.
      const skin = body.userData.skin as boolean | undefined, name = (skin ? "_" : "") + side, knee = skin ? SIT_SHIN.clone().invert() : SIT_SHIN;
      const thigh = body.getObjectByName("thigh" + name), shin = body.getObjectByName("shin" + name);
      if (thigh && shin) s.legs.push({ thigh, shin, thighSat: thigh.quaternion.clone().premultiply(SIT_THIGH), shinSat: shin.quaternion.clone().multiply(knee), thighWas: new THREE.Quaternion(), shinWas: new THREE.Quaternion(), turned: false });
    }
    // The lantern rides on the staff bone: note where it sits in the bone's space, at rest.
    const bone = body.getObjectByName("staff");
    if (bone && s.staffTop) {
      body.updateMatrixWorld(true);
      s.staffBone = bone;
      s.lanternOnBone = bone.worldToLocal(s.staffTop.clone().applyMatrix4(body.matrixWorld));
    }
    this.playClip(s, "idle");
  }

  private playClip(s: PoseState, name: string) {
    if (s.clip === name || !s.actions.has(name)) return;
    const next = s.actions.get(name)!;
    const prev = s.actions.get(s.clip);
    next.reset().setEffectiveWeight(1).play();
    if (prev) prev.crossFadeTo(next, 0.15, false);
    s.clip = name;
  }

  /** A skin's body: its cloth dyed in the guild's colour, lit as the cast is, with the guild's own staff in its right hand. */
  private dressSkin(body: THREE.Object3D, skin: SkinDef, guild: Guild, robe: "dawn" | "dusk") {
    body.userData.skin = true;
    body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mt) => {
        const c = mt.clone() as THREE.MeshStandardMaterial;
        if (c.map) {
          c.map = dyedTexture(c.map, skin, GUILD_COLORS[guild]!);
          c.emissiveMap = c.map;
          c.emissive = new THREE.Color("#ffffff");
          c.emissiveIntensity = CAST_FLAT;
        }
        return c;
      });
      m.material = Array.isArray(m.material) ? mats : mats[0]!;
    });
    giveStaff(body, clips[skin.model] ?? [], models[robe]!, modelClips[robe]?.find((a) => a.name === "idle"));
  }

  private dressPlayer(rig: PlayerRig) {
    // Tide wears Dusk's robe and Grove wears Dawn's, recoloured below.
    const own = rig.cast && models[rig.cast] ? rig.cast : null;
    const robe = rig.guild === 0 || rig.guild === 3 ? "dawn" : "dusk";
    // A skin waits for its own model and for the guild's, which has the staff. Until both are in, the robe stands in.
    if (!own && rig.skin && !models[rig.skin.model] && !skinAsked.has(rig.skin.model)) skinAsked.add(rig.skin.model), loadFigure(rig.skin.model);
    const skin = !own && rig.skin && models[rig.skin.model] && models[robe] ? rig.skin : null;
    const kind: string = own ?? skin?.model ?? robe;
    if (rig.body && ((rig.body.userData.real && rig.body.userData.kind === kind) || !models[kind])) return;
    if (rig.body) rig.root.remove(rig.body);
    const model = models[kind];
    let body: THREE.Object3D;
    if (model) {
      // SkeletonUtils gives a rigged model its own bones; a plain clone would share them.
      body = own ? castBody(own)! : skeletonClone(model);
      if (!own) body.scale.multiplyScalar(1.8 * (skin ? (CAST_SCALE[skin.model] ?? 1) : 1));
      body.userData.real = true;
      body.userData.kind = kind;
      if (own) {
        /* lit flat in castBody */
      } else if (skin) {
        this.dressSkin(body, skin, rig.guild, robe);
      } else if (rig.guild >= 2) {
        // Re-dye the borrowed robe in this guild's colour.
        const dye = new THREE.Color(GUILD_COLORS[rig.guild]);
        body.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mt) => {
            const c = mt.clone() as THREE.MeshStandardMaterial;
            if (c.color) {
              const hsl = { h: 0, s: 0, l: 0 };
              c.color.getHSL(hsl);
              if (hsl.s > 0.15) c.color.lerp(dye.clone().multiplyScalar(Math.max(0.35, hsl.l * 1.6)), 0.75);
            }
            return c;
          });
          m.material = Array.isArray(m.material) ? mats : mats[0]!;
        });
      }
    } else {
      // Stand-in: a robed cone with a hood.
      body = new THREE.Group();
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.3, 16), new THREE.MeshStandardMaterial({ color: GUILD_COLORS[rig.guild]!, roughness: 0.7 }));
      robe.position.y = 0.65;
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: ["#c79a3a", "#4a2a7a", "#1f6f8a", "#2f7a3a"][rig.guild]! }));
      hood.position.y = 1.3;
      for (const m of [robe, hood]) m.castShadow = true;
      body.add(robe, hood);
    }
    body.rotation.order = "YXZ";
    if (body.userData.real) {
      rigBody(body, rig.anim);
      this.rigClips(body, rig.anim, skin ? heldClips(clips[kind] ?? []) : (modelClips[kind as ModelName] ?? []));
    }
    rig.body = body;
    rig.bodyKind = kind;
    rig.root.add(body);
  }

  /**
   * A heavy light's look and manner. A knot of light with a slow turn inside and a small hard point at its heart, in place of the plain
   * soft ball; it sits low and does not bob, over a still pool. With the shard shown and him in reach it brightens and lifts a little;
   * pulled, it lifts and its sparks trail. At a covered pull it leans toward his left fist, where her light is, and settles back.
   */
  private stepHeavy(rig: WispRig, w: { id: number; holder: number | null }, hv: { heavy?: number[]; stir?: { wisp: number; left: number; of: number }; shard: { shown: boolean }; reach: number }, st: DrawState, time: number, lit: number) {
    if (!rig.heavy) {
      const col = (rig.core.material as THREE.MeshBasicMaterial).color;
      const knot = new THREE.Group();
      const coil = new THREE.Mesh(new THREE.TorusKnotGeometry(0.2, 0.026, this.low ? 48 : 96, 6, 2, 3), new THREE.MeshBasicMaterial({ color: col.clone(), transparent: true }));
      const inner = new THREE.Mesh(new THREE.TorusKnotGeometry(0.1, 0.018, this.low ? 32 : 64, 5, 3, 2), new THREE.MeshBasicMaterial({ color: col.clone(), transparent: true }));
      const point = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
      knot.add(coil, inner, point);
      rig.root.add(knot);
      const pool = new THREE.Mesh(SHADE_GEO, new THREE.MeshBasicMaterial({ map: GLOW, color: col.clone().multiplyScalar(0.35), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      rig.root.add(pool);
      // Seen from above the knot is small: a fine ring of light lies on the ground round it, two bands and six short strokes, turning slowly.
      const seal = new THREE.Group(), ink = new THREE.MeshBasicMaterial({ color: col.clone(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      seal.add(new THREE.Mesh(new THREE.RingGeometry(0.5, 0.54, 40).rotateX(-Math.PI / 2), ink), new THREE.Mesh(new THREE.RingGeometry(0.36, 0.38, 32).rotateX(-Math.PI / 2), ink));
      for (let i = 0; i < 6; i++) {
        const stroke = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.16).rotateX(-Math.PI / 2), ink);
        stroke.position.set(Math.sin((i * Math.PI) / 3) * 0.45, 0, Math.cos((i * Math.PI) / 3) * 0.45);
        stroke.rotation.y = (i * Math.PI) / 3;
        seal.add(stroke);
      }
      pool.add(seal);
      // Two rings of white sparks turning round it, crossed, opposite ways, inside an ordinary light's glow (the gameplay thread's spec).
      const rings = ([[0.5, this.low ? 5 : 8, 25, 0.9, "x"], [0.42, this.low ? 4 : 6, -55, -1.2, "z"]] as const).slice(0, HEAVY.rings).map(([r, n, tilt, speed, axis]) => {
        const tip = new THREE.Group(), spin = new THREE.Group(), sparks: THREE.Sprite[] = [];
        tip.rotation[axis] = (tilt * Math.PI) / 180;
        for (let i = 0; i < n; i++) {
          const sp = glowSprite("#e6ecf5", 0.17, 1);
          sp.material.depthTest = false;
          sp.renderOrder = 5;
          sp.position.set(Math.cos((i / n) * Math.PI * 2) * r, 0, Math.sin((i / n) * Math.PI * 2) * r);
          spin.add(sp);
          sparks.push(sp);
        }
        tip.add(spin);
        knot.add(tip);
        return { spin, sparks, speed, turn: 0 };
      });
      rig.heavy = { knot, coil, inner, pool, seal, ink, rings, last: time, up: 0, lean: 0 };
    }
    const H = rig.heavy, me = this.players.get(st.me), root = rig.root.position;
    H.knot.visible = H.pool.visible = true;
    rig.core.visible = false;
    const near = !!me && Math.max(Math.abs(me.root.position.x - root.x), Math.abs(me.root.position.z - root.z)) <= hv.reach + 0.5;
    const moving = w.holder !== null, ready = hv.shard.shown && near;
    H.up += ((moving ? 1 : ready ? 0.45 : 0) - H.up) * 0.12;
    // The stir: toward his left fist and back, over its ticks.
    const stir = hv.stir?.wisp === w.id ? Math.sin(Math.PI * Math.min(1, Math.max(0, 1 - (hv.stir.left - Math.min(1, st.t)) / hv.stir.of))) : 0;
    H.lean += (stir - H.lean) * 0.35;
    const y = 0.3 + 0.28 * H.up;
    root.y = y;
    if (H.lean > 0.005 && me) {
      if (me.fistL === undefined) me.fistL = me.body?.getObjectByName("hand_L") ?? null;
      const to = me.fistL ? me.fistL.getWorldPosition(new THREE.Vector3()) : me.root.position.clone().setY(1);
      const d = to.sub(root), n = Math.hypot(d.x, d.z) || 1;
      root.x += (d.x / n) * 0.42 * H.lean;
      root.z += (d.z / n) * 0.42 * H.lean;
      root.y += 0.12 * H.lean;
    }
    // The slow turn inside: the two coils go round against each other.
    H.coil.rotation.set(0.5, time * 0.35 + w.id, 0);
    H.inner.rotation.set(time * 0.5 + w.id * 1.3, -time * 0.6, 0.3);
    const bright = 0.75 + 0.5 * H.up + 0.4 * H.lean;
    // The rings: each spark twinkles on its own, one now and then flares, and they turn faster while it is on its way.
    const dt = Math.min(0.1, Math.max(0, time - H.last));
    H.last = time;
    H.rings.forEach((ring, k) => {
      ring.turn += ring.speed * (moving ? 1.5 : 1) * dt;
      ring.spin.rotation.y = ring.turn;
      const flare = Math.floor(time / 1.7 + w.id * 0.37 + k * 0.5) % ring.sparks.length;
      ring.sparks.forEach((sp, i) => {
        const tw = 0.725 + 0.275 * Math.sin((time * Math.PI * 2) / 0.8 + i * 2.1 + k * 1.3 + w.id);
        const fl = i === flare ? 1 + 0.9 * Math.max(0, Math.sin(((time / 1.7 + w.id * 0.37 + k * 0.5) % 1) * Math.PI)) : 1;
        sp.material.opacity = Math.min(1, tw * fl * lit * (0.55 + 0.6 * H.up));
        sp.scale.setScalar(0.17 * (i === flare ? fl : 1));
      });
    });
    (H.coil.material as THREE.MeshBasicMaterial).opacity = Math.min(1, 0.9 * lit * bright);
    (H.inner.material as THREE.MeshBasicMaterial).opacity = Math.min(1, lit * bright);
    H.pool.position.y = 0.04 - root.y;
    H.pool.scale.setScalar(HEAVY.glow * 2);
    // The seal keeps its own size inside the pool's, and turns.
    H.seal.scale.setScalar(1 / (HEAVY.glow * 2));
    H.seal.position.y = 0.01;
    H.seal.rotation.y = time * 0.25 + w.id;
    // Kept low now that the rings of sparks carry the look.
    H.ink.opacity = Math.min(1, 0.3 * lit * (0.7 + 0.3 * H.up));
    (H.pool.material as THREE.MeshBasicMaterial).opacity = Math.min(1, 0.5 * lit * (0.8 + 0.4 * H.up));
    // Its own glow is kept down, so the knot shows through it; it opens up as it lifts.
    rig.halo.material.opacity *= 0.18 + 0.6 * H.up;
    rig.halo.scale.setScalar(1.0 + 0.5 * H.up);
    rig.glow *= 0.8 + 0.5 * H.up;
    rig.trail.visible = moving;
  }

  private makeWisp(guild: Guild): WispRig {
    const col = GUILD_COLORS[guild]!;
    const root = new THREE.Group();
    const core = new THREE.Mesh(
      WISP_GEO,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(3) }),
    );
    root.add(asHideable(core));
    const halo = glowSprite(col, 1.5, 0.8);
    root.add(halo);
    const trail = particles(this.low ? 24 : 48, col, "#ffffff", 0.32, 0.9, 0.15, 0.15);
    trail.position.y = -0.1;
    root.add(trail);
    this.timeUniforms.push((trail.material as THREE.ShaderMaterial).uniforms.uTime as { value: number });
    this.scene.add(root);
    return { root, core, halo, glow: 0, guild, trail, lastX: NaN, lastY: NaN, look: 0, ring: null };
  }

  /** Changes how a wisp is drawn: as itself in its guild's colour, or as a mask sees it (see WispRig.look). */
  private wispLook(rig: WispRig, look: 0 | 1 | 2, gold = false) {
    rig.look = look;
    rig.gold = gold;
    const col = look === 2 ? "#ffffff" : GUILD_COLORS[rig.guild]!;
    (rig.core.material as THREE.MeshBasicMaterial).color.set(col).multiplyScalar(3);
    // (White lights all three channels at once, so its halo is turned down to glow about as wide as a guild's does.)
    rig.halo.material.color.set(col).multiplyScalar(look === 2 ? 1.3 : 2);
    // Golden: pure white, so it is told from the Dawn guild's yellow and never shows another guild's colour.
    // (White lights all three channels at once, so the glow is turned down as it is for a mask's white.)
    if (gold && look === 0) {
      (rig.core.material as THREE.MeshBasicMaterial).color.set(WISP_GOLD).multiplyScalar(3);
      rig.halo.material.color.set(WISP_GOLD).multiplyScalar(1.25);
    }
    rig.halo.scale.setScalar(gold && look === 0 ? 1.9 : 1.5);
    rig.core.visible = rig.halo.visible = look !== 1;
    // (Its trail is its guild's colour, so a golden one goes without.)
    rig.trail.visible = look !== 1 && !(gold && look === 0);
    if (look === 1 && !rig.ring) {
      rig.ring = new THREE.Mesh(WISP_RING_GEO, WISP_RING_MAT);
      rig.root.add(rig.ring);
    }
    if (rig.ring) rig.ring.visible = look === 1;
  }

  // -------------------------------------------------------------- frame

  render(st: DrawState) {
    const b = st.shrine.board;
    if (st.shrine.id + "~" + st.shrine.teams + "~" + (st.shrine.seed ?? 0) !== this.shrineId) this.buildShrine(st.shrine);
    this.cam.update();
    const time = st.now / 1000, dt = Math.min(0.1, Math.max(0, time - (this.lastFrame || time)));
    this.lastFrame = time;
    for (const u of this.timeUniforms) u.value = time;
    this.flickerLamps(time);
    this.stepMoored(time);
    this.stepStreamers(time);
    // A lantern line's cable stays about three pixels wide however far out the view is.
    this.ropeGrow.value = Math.min(ROPE_FAT, Math.max(ROPE_THIN, 1.5 / Math.max(1, this.cam.scale))) - ROPE_THIN;
    {
      const d = this.cam.three.getWorldDirection(new THREE.Vector3());
      if (Math.hypot(d.x, d.z) > 1e-4) this.ropeToCam.value.set(-d.x, -d.z).normalize();
      const k = 1.5 / Math.max(0.25, -d.y);
      this.poolShift.value.set((d.x * k) / this.boardSize.x, (-d.z * k) / this.boardSize.y);
    }
    for (const f of this.floaters) f.obj.position.y = f.y + Math.sin(time * 0.25 * f.drift + f.phase) * 0.8;
    if (this.village) this.drawVillage(st, time);
    if (this.maze) this.drawMaze(st, time);
    if (this.harvest) this.drawHarvest(st, time);
    this.drawWildlife(st, time);
    const cold = !!st.snap.bonfire;
    for (const f of this.brazierFlames) f.visible = !cold;
    this.brazierLight.intensity = cold ? 4 : 18 + Math.sin(time * 9) * 3 + Math.sin(time * 23) * 2;
    this.brazierLight.distance = 30;
    const { vents, portcullis } = this.gimmicks;
    this.blowholes?.update(st.snap.tick, st.t, time);
    if (vents) {
      // The plume flares on the eruption tick and fades over the next one; the core glows hotter as it nears.
      const since = (st.snap.tick % vents) + Math.min(1, st.t);
      const flare = Math.max(0, 1 - since / 1.5);
      const warm = (st.snap.tick % vents) / (vents - 1 || 1);
      for (const v of this.vents) {
        (v.plume.material as THREE.MeshBasicMaterial).opacity = flare * 0.75;
        v.plume.scale.set(1, 0.4 + flare * 0.6, 1);
        v.core.emissiveIntensity = 0.4 + warm * 1.4 + flare * 2;
      }
    }
    if (this.fort) this.drawFort(b, st, time, dt);
    const held = this.gimmicks.plates && !this.fort ? platesHeld(b, st.snap.players.map((p) => ({ pos: { x: p.x, y: p.y } }))) : null;
    if (held) for (const pl of this.plates) pl.glow.emissiveIntensity += ((held.has(pl.q) ? 1.6 : 0.1) - pl.glow.emissiveIntensity) * 0.2;
    const sideDoors = this.gimmicks.sideDoors;
    const gateTurns = this.gimmicks.gateTurns;
    if (portcullis || held || sideDoors || gateTurns)
      for (const gt of this.gates) {
        const open = held ? held.has(quarterOf(gt.dx, gt.dy)) : gateTurns ? gateTurnOpen(st.snap.tick, gateTurns, gt.dx, gt.dy) : sideDoors ? sideDoorOpen(st.snap.tick, sideDoors, gt.dy) : gateOpen(st.snap.tick, portcullis!, gt.dx, gt.dy);
        const goal = open ? 1.85 : 0;
        gt.lift += (goal - gt.lift) * 0.15;
        gt.grille.position.y = gt.lift;
      }
    if (this.bridgeLay) {
      const players = st.snap.players.map((p) => ({ pos: { x: p.x, y: p.y } }));
      const down = bridgesDown(this.bridgeLay, b.width, st.snap.tick, this.gimmicks.turntable, players);
      const on = new Set(players.map((p) => p.pos.y * b.width + p.pos.x));
      // Lantern-lit bridges are down while their lantern burns.
      this.lampLay.forEach((l, k) => {
        const left = st.snap.lamps?.[k] ?? 0;
        if (left > 0) l.tiles.forEach((i) => down.add(i));
        const lamp = this.lamps[k];
        if (!lamp) return;
        // A lantern gutters for its last few ticks.
        const glow = left <= 0 ? 0 : left <= 4 ? 0.5 + 0.4 * Math.sin(time * 14) : 1;
        lamp.glass.emissiveIntensity += (glow * 2.4 - lamp.glass.emissiveIntensity) * 0.25;
        lamp.halo.material.opacity = 0.8 * glow;
      });
      for (const sp of this.glowSpans) {
        const goal = sp.tiles.some((i) => down.has(i)) ? 0 : 1;
        sp.lift = Number.isNaN(sp.lift) ? goal : sp.lift + (goal - sp.lift) * 0.12;
        sp.obj.position.y = (sp.obj.userData.baseY ?? 0) - 2.2 * sp.lift;
        sp.obj.visible = sp.lift < 0.97;
      }
      // In the last few ticks before the turntable turns, the pair that's about to drop leans halfway down as a warning.
      const period = this.gimmicks.turntable;
      const soon = period && period - (st.snap.tick % period) <= 4 ? bridgesDown(this.bridgeLay, b.width, st.snap.tick + 4, period, players) : null;
      if (period && !this.wheel && this.bridgeLay.spokes.length) {
        // The cross that is down at the start is the wheel; the other four arms are only where it will stand next.
        const arm = new Map(this.bridgeLay.spokes.map((sp) => [sp.i, sp.k]));
        this.wheel = new THREE.Group();
        this.wheel.position.set(this.worldX(b, b.center.x), 0, this.worldZ(b, b.center.y));
        this.shrineGroup.add(this.wheel);
        for (const br of this.bridges) {
          const k = arm.get(br.i);
          if (k === undefined) continue;
          br.wheel = true;
          if (br.ghost) br.ghost.opacity = 0;
          if (k % 2 === 0 && br.slab.parent) this.wheel.attach(br.slab.parent);
          else br.slab.visible = false;
        }
        // Four modelled spokes take the place of the slab decks once they are in.
        const wheel = this.wheel, decks = this.bridges.filter((br) => br.wheel);
        for (let k = 0; k < 4; k++)
          withKit("wheel-spoke", (o) => {
            const a = (k * Math.PI) / 2;
            o.position.set(Math.cos(a) * 8.2, -0.3, Math.sin(a) * 8.2);
            o.rotation.y = Math.PI / 2 - a;
            o.scale.set(1, 1, 9.6 / 9);
            wheel.add(o);
            decks.forEach((br) => (br.slab.visible = false));
          });
      }
      if (period && this.wheel) {
        // It stands still between bells, creeps a touch the way it will turn as a warning, then swings to the next landings in one tick.
        const step = Math.floor(st.snap.tick / period), into = st.snap.tick % period, left = period - into;
        const ease = (v: number) => v * v * (3 - 2 * v);
        const turn = into === 0 && step > 0 ? step - 1 + ease(Math.min(1, st.t)) : step;
        const back = left <= 4 ? 0.05 * ease(Math.min(1, (4 - left + Math.min(1, st.t)) / 4)) : 0;
        this.wheel.rotation.y = -(turn * Math.PI) / 4 - back;
      }
      for (const br of this.bridges) {
        if (br.wheel) continue;
        const goal = down.has(br.i) || on.has(br.i) ? 0 : br.spoke && soon?.has(br.i) ? 0.55 : 1;
        // The first frame on a shrine shows them where they are instead of swinging there.
        br.lift = Number.isNaN(br.lift) ? goal : br.lift + (goal - br.lift) * 0.12;
        if (br.ghost) {
          // A spoke sinks under the lava and leaves its mark; the mark brightens as it's about to rise.
          br.slab.position.y = -0.45 * Math.min(1, br.lift * 1.6);
          br.ghost.opacity = br.lift <= 0.05 ? 0 : br.lift < 0.9 ? 0.9 : 0.4;
        } else {
          // A raised drawbridge stands on end clear of the lava.
          br.slab.position.y = br.lift * 0.9;
          br.slab.rotation.x = br.lift * 1.2;
        }
      }
      for (const pl of this.plates) pl.glow.emissiveIntensity += ((on.has(pl.i) ? 1.6 : 0.1) - pl.glow.emissiveIntensity) * 0.2;
    }
    if (st.snap.ice) this.drawThinIce(b, st.snap.ice);
    this.sluice?.update(st.snap.sluice, st.snap.tick - 1 + Math.min(1, st.t), time, dt);
    this.lagoon?.update(st.snap.tick - 1 + Math.min(1, st.t), time);
    if (this.observatory) this.observatory.update(st.snap.tick, dt, time);
    else if (this.gimmicks.sundial) this.drawShade(b, st.snap.tick, dt, time);
    this.garden?.update(st.snap, time, GUILD_COLORS);
    this.mere?.update(st.snap, st.t, time, dt, st.me);
    this.glade?.update(st.snap, time, GUILD_COLORS);
    if (this.circle) this.circle.update(st.snap.circle ?? { lit: 0, rush: 0 }, this.gimmicks.circle!.rush, st.t, time, dt);
    const steam = this.gimmicks.steam;
    if (steam) {
      // A cloud over each vent: it swells when the vent puffs and thins away when it stops.
      if (!this.steamAt.length) this.steamAt = steamVents(b.center, steam, st.shrine.teams);
      this.steamAt.forEach((v, i) => {
        let m = this.mists[i];
        if (!m) {
          m = makeMist(steam.r);
          m.scale.setScalar(0.01);
          this.shrineGroup.add(m);
          const into = this.shrineGroup;
          withKit("vent-chimney", (o) => {
            o.position.set(this.worldX(b, v.x), 0, this.worldZ(b, v.y));
            into.add(o);
          });
          this.mists.push(m);
        }
        const goal = steamOn(st.snap.tick, steam.period, steam.on, i) ? 1 : 0.01;
        m.scale.setScalar(m.scale.x + (goal - m.scale.x) * 0.08);
        m.visible = m.scale.x > 0.03;
        m.position.set(this.worldX(b, v.x), Math.sin(time * 0.6 + i) * 0.15, this.worldZ(b, v.y));
        m.rotation.y = time * 0.05 * (i % 2 ? 1 : -1);
      });
    }
    if (this.gimmicks.mist) {
      // The banks drift smoothly between ticks.
      const banks = mistBanks(st.snap.tick - 1 + Math.min(1, st.t), b.center);
      while (this.mists.length < banks.length) {
        const m = makeMist(banks[this.mists.length]!.r);
        this.shrineGroup.add(m);
        this.mists.push(m);
      }
      banks.forEach((k, i) => {
        this.mists[i]!.position.set(this.worldX(b, k.x), Math.sin(time * 0.6 + i) * 0.15, this.worldZ(b, k.y));
        this.mists[i]!.rotation.y = time * 0.05 * (i % 2 ? 1 : -1);
      });
    }
    if (portcullis) this.castle?.update(st.snap, st.t, time, portcullis);
    this.stagWood?.update(st.prev, st.snap, st.t, time, st.me < 0);
    // Moss Hollow (optional run 3a): the moss is on the wisps, kept by the room; drawn as the same tufts, thicker the more strokes it takes.
    const optMoss = st.opt?.id === "o3a" ? (st.opt.moss ?? []).flatMap((m) => [(b.center.y + m.y) * b.width + b.center.x + m.x, m.hp]) : null;
    const mossList = optMoss ?? st.snap.moss;
    const mossedWisps = optMoss ? new Set(st.snap.wisps.filter((w) => !w.away && optMoss.some((_, k) => k % 2 === 0 && optMoss[k] === w.y * b.width + w.x)).map((w) => w.id)) : null;
    const mossFull = optMoss ? 4 : MOSS_HP;
    if (mossList) {
      const seen = new Set<number>();
      for (let k = 0; k < mossList.length; k += 2) {
        const i = mossList[k]!, hp = mossList[k + 1]!;
        seen.add(i);
        let rig = this.mossRigs.get(i);
        if (!rig) {
          rig = makeMoss(this.worldX(b, i % b.width), this.worldZ(b, Math.floor(i / b.width)), i);
          rig.scale.setScalar(0.01);
          this.shrineGroup.add(rig);
          this.mossRigs.set(i, rig);
        }
        // Torn at: it shudders, sheds a few bits, and goes brown and ragged.
        const was = this.mossHp.get(i);
        if (was && hp < was.hp) {
          was.hit = time;
          this.shedMoss(rig, time, 4);
        }
        this.mossHp.set(i, { hp, hit: was && hp < was.hp ? time : was?.hit ?? -99 });
        const torn = Math.max(0, Math.min(1, 1 - hp / mossFull));
        const mat = (rig.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
        mat.color.set(optMoss ? "#3f7a30" : "#4f8a3a").lerp(new THREE.Color("#9a8443"), optMoss ? torn * 0.6 : torn);
        // It springs up when it grows, and shrinks as it's torn at.
        const goal = optMoss ? 1.05 + 0.2 * Math.min(hp, 4) : 0.55 + 0.45 * (hp / MOSS_HP);
        rig.scale.setScalar(rig.scale.x + (goal - rig.scale.x) * 0.15);
        const since = time - this.mossHp.get(i)!.hit;
        const shake = since < 0.4 ? Math.sin(since * 60) * 0.12 * (1 - since / 0.4) : 0;
        rig.rotation.z = shake;
        rig.rotation.x = shake * 0.6;
      }
      for (const [i, rig] of this.mossRigs)
        if (!seen.has(i)) {
          // Torn clean away: it bursts into flying scraps.
          if (this.mossHp.get(i)) this.shedMoss(rig, time, 10);
          this.shrineGroup.remove(rig);
          this.mossRigs.delete(i);
          this.mossHp.delete(i);
        }
    }
    for (let k = this.mossBits.length - 1; k >= 0; k--) {
      const bit = this.mossBits[k]!;
      const age = time - bit.born;
      if (age > 0.8 || age < 0) {
        this.shrineGroup.remove(bit.obj);
        this.mossBits.splice(k, 1);
        continue;
      }
      bit.v.y -= 0.012;
      bit.obj.position.add(bit.v);
      bit.obj.scale.setScalar(1 - age / 0.8);
    }
    const lerp = (a: number, z: number) => a + (z - a) * Math.min(1, st.t);

    // The laws of water: a pull that met the water this tick shows for a moment.
    if (st.snap !== this.stopSnap) {
      this.stopSnap = st.snap;
      for (const f of st.snap.stops ?? []) this.stopFx.set(f.wisp, { at: time, player: f.player, x: f.x, y: f.y });
    }
    for (const [id, f] of this.stopFx) if (time - f.at > STOP_FX) this.stopFx.delete(id);

    // Dark Harvest, behind a mask: the view is grey, so brightness carries what colour did. Rival wisps and rival
    // lamplighters glow bright white. The mask's own guild is dim, and its own wisps are dim hollow rings, so it
    // can tell at a glance which wisps are there to be eaten. (A golden wisp keeps its own look.)
    const viewer = st.snap.harvest ? st.snap.players.find((p) => p.id === st.me) : undefined;
    const maskEyes = viewer?.hv?.role === "mask" ? viewer.guild : -1;

    // Wisps.
    const seenW = new Set<number>();
    const wispPos = new Map<number, THREE.Vector3>();
    this.wispDrawn.clear();
    this.seeThrough.begin();
    let rimPulse = 0;
    for (const w of st.snap.wisps) {
      seenW.add(w.id);
      let rig = this.wisps.get(w.id);
      // A wisp that has changed hands (run 9: Kes sets hers down for him) is made again in its new colour.
      if (rig && this.wispGuild.get(w.id) !== w.guild) {
        rig.root.removeFromParent();
        rig = undefined;
      }
      if (!rig) {
        rig = this.makeWisp(w.guild);
        this.wisps.set(w.id, rig);
        this.wispGuild.set(w.id, w.guild);
      }
      const pw = st.prev?.wisps.find((q) => q.id === w.id);
      // A wisp that moved too far in one tick to have travelled there (a respawn) is put straight in
      // its new place. On the ship (run 10) a haul brings one in up to five tiles a tick and the wind
      // slides it astern as well, so only one that has just come back from away is put straight there.
      // (Falling in at the end of a stag's line can be a longer hop than any pull.)
      const far = st.ship ? 12 : pw && pw.rim === 0 && st.snap.stags?.some((s) => s.line.includes(w.id)) ? 9 : 2;
      const jump = !w.fly && (!pw || !!pw.away !== !!w.away || Math.abs(pw.x - w.x) > far || Math.abs(pw.y - w.y) > far);
      // A climb takes two ticks: the first half of the way on the first, the rest on the second.
      const tt = Math.min(1, st.t);
      const climbed = !!pw?.up && pw.up[0] === w.x && pw.up[1] === w.y;
      const x = jump ? w.x : w.up ? w.x + (w.up[0] - w.x) * tt * 0.5 : climbed ? w.px + (w.x - w.px) * (0.5 + tt * 0.5) : lerp(w.px, w.x);
      const y = jump ? w.y : w.up ? w.y + (w.up[1] - w.y) * tt * 0.5 : climbed ? w.py + (w.y - w.py) * (0.5 + tt * 0.5) : lerp(w.py, w.y);
      // Held fast in the ground: no bob, sunk low in its ring of stones.
      // A helping hold (run 7) keeps the wisp a light: no stone, and her line stays on it.
      const stoned = st.snap.rootLit ? undefined : w.rooted;
      if (stoned && !rig.stones) {
        rig.stones = makeStones();
        this.scene.add(rig.stones);
      }
      if (rig.stones) {
        rig.stones.visible = !!stoned && rig.rootedAt !== undefined && time - rig.rootedAt > EARTH_LINE;
        rig.stones.position.set(this.worldX(b, w.x), 0, this.worldZ(b, w.y));
      }
      // The wisp turns from a light into a stone: a crust closes over it in about a second,
      // its glow drops to a third and shows only through the cracks, and it sinks and stops
      // bobbing. Pulled on while held, the stone shudders without moving.
      let stone = 0;
      if (stoned) {
        if (rig.rootedAt === undefined) this.stoneCast(stoned, time);
        rig.rootedAt ??= time;
        // A line of earth runs from her lantern to it first; the stone starts where it lands.
        const since = time - rig.rootedAt;
        const holder = this.players.get(stoned);
        if (holder) {
          if (!rig.earth) {
            rig.earth = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: "#b07a3c", transparent: true }));
            this.scene.add(rig.earth);
          }
          const from = holder.root.position.clone().add(holder.lantern.position);
          const to = new THREE.Vector3(this.worldX(b, w.x), 0.5, this.worldZ(b, w.y));
          const grow = Math.min(1, since / EARTH_LINE);
          const end = from.clone().lerp(to, grow);
          rig.earth.position.copy(from).lerp(end, 0.5);
          rig.earth.scale.set(1, Math.max(0.001, from.distanceTo(end)), 1);
          rig.earth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(from).normalize());
          // Strong while the stone closes, then gone by EARTH_FADE seconds (Ladi: five at most).
          (rig.earth.material as THREE.MeshBasicMaterial).opacity = since < 1.5 ? 0.95 : Math.max(0, 0.95 * (1 - (since - 1.5) / (EARTH_FADE - 1.5)));
          rig.earth.visible = since < EARTH_FADE;
        }
        stone = Math.min(1, Math.max(0, since - EARTH_LINE) / 1.1);
        stone = stone * stone * (3 - 2 * stone);
        if (!rig.crust) {
          rig.crust = makeCrust(GUILD_COLORS[w.guild]!);
          rig.root.add(rig.crust);
        }
        const tugged = st.snap.players.some((p) => p.beam === w.id);
        const shake = tugged ? 0.035 : stone < 1 ? 0.02 * (1 - stone) : 0;
        rig.crust.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        rig.crust.scale.setScalar(0.4 + 0.6 * stone);
        rig.crust.rotation.y = w.id;
      } else {
        rig.rootedAt = undefined;
        if (rig.earth) rig.earth.visible = false;
      }
      if (rig.crust) rig.crust.visible = !!stoned;
      const bob = (stoned ? -0.3 * stone + Math.sin(time * 2.2 + w.id * 1.7) * 0.12 * (1 - stone) : Math.sin(time * 2.2 + w.id * 1.7) * 0.12) + (w.fly ? this.flightY(b, w, tt) : this.groundY(b, x, y));
      const sink = w.rim > 0 ? Math.min(1, w.rim * 0.5 + st.t * 0.5) : 0;
      const h = w.h;
      rig.root.position.set(this.worldX(b, x), (h === undefined ? 0.75 : FALL.low + (FALL.high - FALL.low) * h) + bob * (h === undefined ? 1 : 0.5) + sink * 1.4, this.worldZ(b, y));
      if (h !== undefined) {
        if (!rig.shade) {
          const soft = new THREE.Mesh(SHADE_GEO, new THREE.MeshBasicMaterial({ map: GLOW, color: "#1c1a22", transparent: true, depthWrite: false }));
          const hard = new THREE.Mesh(SHADE_HARD_GEO, new THREE.MeshBasicMaterial({ color: "#2a2730", transparent: true, depthWrite: false }));
          soft.renderOrder = hard.renderOrder = 1;
          this.scene.add(soft, hard);
          rig.shade = [soft, hard];
          // On pale chalk a white glow is lost: a deeper amber heart, and a halo that sits on the ground's colour and doesn't add to it.
          (rig.core.material as THREE.MeshBasicMaterial).color.set("#f08a10");
          rig.halo.material.blending = THREE.NormalBlending;
          rig.halo.material.color.set("#ffb53a");
          rig.halo.scale.setScalar(1.15 * FALL.big);
          const aura = glowSprite("#ff9a28", 5.6 * FALL.big, 0);
          aura.material.blending = THREE.NormalBlending;
          aura.material.color.set("#ff7a10");
          aura.renderOrder = 2;
          rig.root.add(aura);
          rig.aura = aura;
        }
        // High: small, faint, thrown well away by the low sun. Low: dark, sharp, right under it. Over a well: none.
        const sx = rig.root.position.x + FALL.sun[0] * h * 1.5, sz = rig.root.position.z + FALL.sun[1] * h * 1.5;
        const over = b.tile({ x: Math.floor(sx - this.worldX(b, 0) + 0.5), y: Math.floor(sz - this.worldZ(b, 0) + 0.5) }) !== Tile.Floor;
        const show = !w.away && !over && sink === 0;
        const [soft, hard] = rig.shade;
        soft.visible = hard.visible = show;
        soft.position.set(sx, 0.045, sz);
        hard.position.set(sx, 0.05, sz);
        soft.scale.setScalar((2.3 - 0.9 * h) * FALL.big);
        (soft.material as THREE.MeshBasicMaterial).opacity = 0.92 - 0.45 * h;
        hard.scale.setScalar((0.95 - 0.4 * h) * FALL.big);
        (hard.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.6 * Math.pow(1 - h, 1.4);
      } else if (rig.shade) rig.shade[0].visible = rig.shade[1].visible = false;
      // Stopped at the bank: it lurches at the water and bumps back onto land.
      const fx = this.stopFx.get(w.id);
      if (fx) {
        const k = (time - fx.at) / STOP_FX;
        const dx = fx.x - w.x, dz = fx.y - w.y, n = Math.hypot(dx, dz) || 1;
        const lurch = Math.sin(Math.PI * Math.min(1, k * 2)) * 0.28 * (1 - k);
        rig.root.position.x += (dx / n) * lurch;
        rig.root.position.z += (dz / n) * lurch;
      }
      if (st.snap.rootLit && w.rooted) {
        const holder = this.players.get(w.rooted);
        if (holder) {
          if (!rig.earth) {
            rig.earth = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: "#b07a3c", transparent: true }));
            this.scene.add(rig.earth);
          }
          // Both hands: the lines leave her from either side by turns.
          const from = holder.root.position.clone().add(new THREE.Vector3(w.id % 2 ? 0.4 : -0.4, 1.1, 0));
          const end = rig.root.position.clone().setY(0.55);
          rig.earth.position.copy(from).lerp(end, 0.5);
          rig.earth.scale.set(0.8, Math.max(0.001, from.distanceTo(end)), 0.8);
          rig.earth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(from).normalize());
          (rig.earth.material as THREE.MeshBasicMaterial).opacity = 0.8 + 0.12 * Math.sin(time * 3 + w.id);
          rig.earth.visible = true;
          rig.heldLit = time;
        }
      } else if (st.snap.rootLit && rig.earth) {
        // Let go (or the falter): the line gutters out over a moment.
        const k = (time - (rig.heldLit ?? -9)) / 0.5;
        rig.earth.visible = k < 1 && Math.sin(time * 70) > -0.2;
        (rig.earth.material as THREE.MeshBasicMaterial).opacity = 0.7 * Math.max(0, 1 - k);
      }
      const s = 1 - sink * 0.6;
      // Outside the light it dims like an ember away from the fire, with a gutter near the end.
      const gone = w.dim ?? 0;
      const dim = (1 - stone * (2 / 3)) * (1 - 0.82 * gone) * (gone > 0.7 ? 0.85 + 0.15 * Math.sin(time * 23 + w.id) : 1);
      // Lower is a little smaller and dimmer; and on the chalk its own light is kept down so its shadow shows.
      // Run 8 (Ladi: the glow back, flickering): full strength at height, and a flicker that is gentle up
      // high and gets faster and more ragged as it sinks, so a tired one looks tired.
      let flick = 1;
      if (h !== undefined) {
        const tired = 1 - h, sp = 5 + 17 * tired, ph = w.id * 2.3;
        const n = Math.sin(time * sp + ph) * 0.5 + Math.sin(time * sp * 2.71 + ph * 1.7) * 0.3 + Math.sin(time * sp * 0.43 + ph * 0.6) * 0.2;
        flick = 1 + (0.07 + 0.33 * tired * tired) * n - (tired > 0.75 && Math.sin(time * 31 + ph) > 0.6 ? 0.35 : 0);
      }
      // Moss Hollow: one under moss glows low through it, so the moss reads and the wisps can still be counted.
      // The offspring fight: a wisp nobody has pulled is asleep, low and breathing slowly (and the house's lesson lights at night).
      const sleeping = !!st.fight?.asleep.includes(w.id) || !!st.house?.night?.asleep.includes(w.id), asleep = sleeping ? 0.3 * (0.85 + 0.15 * Math.sin(time * 1.3 + w.id)) : 1;
      const mossed = (mossedWisps?.has(w.id) ? 0.4 : 1) * asleep;
      const low = (h === undefined ? 1 : flick) * mossed;
      rig.core.scale.setScalar(s * (st.hoverWisp === w.id ? 1.3 : 1) * (sleeping ? 0.5 : 1) * (h === undefined ? 1 : (0.8 + 0.3 * h) * FALL.big * (0.92 + 0.08 * flick)));
      rig.halo.material.opacity = Math.min(1, 0.85 * s * dim * dim * low);
      rig.glow = 6 * s * dim * low;
      const guildWas = rig.guild;
      rig.guild = w.guild;
      const look = maskEyes < 0 || w.gold ? 0 : w.guild === maskEyes ? 1 : 2;
      // (A golden wisp changes hands, so its guild is checked too.)
      if (look !== rig.look || !!w.gold !== !!rig.gold || (w.gold && guildWas !== w.guild)) this.wispLook(rig, look, !!w.gold);
      if (look === 1) {
        rig.glow = 0;
        rig.ring!.quaternion.copy(this.cam.three.quaternion);
        rig.ring!.scale.setScalar(s * (st.hoverWisp === w.id ? 1.3 : 1));
      }
      else this.seeThrough.orb(rig.root.position, rig.core, rig.halo, this.cam.three.quaternion);
      if (rig.aura) {
        rig.aura.visible = h !== undefined && !w.away;
        rig.aura.material.opacity = Math.min(1, Math.max(0, 0.85 * s * dim * flick * (0.8 + 0.2 * h!)));
        rig.aura.scale.setScalar(5.0 * FALL.big * (0.94 + 0.06 * flick));
      }
      // Run 8's tug: every flame leans and streams toward its nearest well while it lasts.
      const tugOn = st.sieve?.pull?.phase === "tug" && h !== undefined ? 1 : 0;
      if (tugOn || rig.lean) {
        if (!rig.base) rig.base = [rig.core.position.clone(), rig.halo.position.clone()];
        rig.lean = (rig.lean ?? 0) + (tugOn - (rig.lean ?? 0)) * 0.12;
        if (rig.lean < 0.01 && !tugOn) rig.lean = 0;
        const wells = st.shrine.wells ?? [];
        const rx = rig.root.position.x, rz = rig.root.position.z;
        const near = wells.reduce((b, q) => (Math.hypot(q.x - rx, q.y - rz) - q.r < Math.hypot(b.x - rx, b.y - rz) - b.r ? q : b), wells[0] ?? { x: rx, y: rz, r: 0 });
        const dx = near.x - rx, dz = near.y - rz, dl = Math.hypot(dx, dz) || 1, wob = 0.85 + 0.15 * Math.sin(time * 19 + w.id);
        rig.core.position.copy(rig.base[0]).add(new THREE.Vector3((dx / dl) * 0.22, -0.05, (dz / dl) * 0.22).multiplyScalar(rig.lean * wob));
        rig.halo.position.copy(rig.base[1]).add(new THREE.Vector3((dx / dl) * 0.55, -0.1, (dz / dl) * 0.55).multiplyScalar(rig.lean * wob));
      }
      rig.trail.visible = stone < 0.5;
      // A heavy light (engine/heavy.ts): the same size, but light wound on itself, low and still over its own pool.
      const hv = st.wayside ?? st.city;
      if (hv?.heavy?.includes(w.id) && !w.away) this.stepHeavy(rig, w, hv, st, time, s * dim * low);
      else if (rig.heavy) (rig.heavy.knot.visible = rig.heavy.pool.visible = false), (rig.core.visible = true);
      if (w.rim > 0) rimPulse = Math.max(rimPulse, 1);
      const hide = !!st.dying?.blind;
      if (hide !== !!rig.root.userData.blind) (rig.root.visible = !hide), (rig.root.userData.blind = hide);
      wispPos.set(w.id, rig.root.position.clone());
      this.wispDrawn.set(w.id, { x, y, h: 0.75 + this.groundY(b, x, y) });
    }
    // Her lantern, where the sparks start: about hand height by her side.
    const stormRig = st.snap.stormLight != null ? this.players.get(st.snap.stormLight) : undefined;
    this.stepStormString(st.snap.string ?? [], !!st.snap.stringLive, wispPos, time, stormRig ? stormRig.root.position.clone().add(new THREE.Vector3(0.35, 1.15, 0)) : null);
    this.seeThrough.end(this.cam.three.quaternion);
    for (const [id, rig] of this.wisps) if (!seenW.has(id)) (this.scene.remove(rig.root), rig.stones && this.scene.remove(rig.stones), rig.earth && this.scene.remove(rig.earth), rig.shade && this.scene.remove(...rig.shade), this.wisps.delete(id));
    // A light for every wisp is the dearest thing on a big map (thirty wisps, thirty lights on every
    // surface). A fixed handful of real lights goes to the wisps nearest the middle of the view; the
    // rest keep their halo. The count never changes, so nothing is rebuilt as wisps come and go.
    if (!this.wispLights.length) {
      for (let i = 0; i < (this.low ? 4 : 8); i++) {
        const l = new THREE.PointLight("#ffffff", 0, 6, 1.5);
        this.wispLights.push(l);
        this.scene.add(l);
      }
    }
    const mid = this.wispMid.set(this.cam.cx - b.width / 2, 0.75, this.cam.cy - b.height / 2);
    const near = [...this.wisps.values()].sort((a, c) => a.root.position.distanceToSquared(mid) - c.root.position.distanceToSquared(mid));
    const next = near[this.wispLights.length];
    this.wispLights.forEach((l, i) => {
      const rig = near[i];
      // Too far to matter: past the edge of any play view.
      if (!rig || rig.root.position.distanceToSquared(mid) > 40 * 40) return void (l.intensity = 0);
      l.position.copy(rig.root.position);
      l.color.set(rig.gold ? WISP_GOLD : GUILD_COLORS[rig.guild]!);
      // Fade toward the cut-off, so a light never pops as wisps trade places in the queue.
      const d = rig.root.position.distanceTo(mid), edge = Math.min(40, next ? next.root.position.distanceTo(mid) : 40);
      l.intensity = rig.glow * Math.min(1, Math.max(0, (edge - d) / (edge * 0.25 + 0.01)));
    });

    // Power-up tokens: the kind's model, floating, bobbing and turning over a glow in its colour.
    const seenT = new Set<number>();
    const tokenDt = Math.min(0.1, Math.max(0, time - this.lastTokenTime));
    this.lastTokenTime = time;
    for (const tk of st.snap.power?.tokens ?? []) {
      seenT.add(tk.id);
      let r = this.tokens.get(tk.id);
      if (!r) {
        const root = new THREE.Group();
        // A soft glow, faint enough that the kind's own animation reads over it.
        const glow = glowSprite(POWER_COLORS[tk.kind], 1.3, 0.35);
        glow.position.y = 0.9;
        root.add(glow);
        const fx = new TokenFx(tk.kind, 0.63, tk.id);
        root.add(fx.root);
        this.scene.add(root);
        r = { root, spin: null, kind: tk.kind, glow, fx };
        this.tokens.set(tk.id, r);
      }
      if (!r.spin && tokenModels[tk.kind]) {
        r.spin = tokenModels[tk.kind]!.clone();
        r.spin.scale.setScalar(1.15);
        r.root.add(r.spin);
      }
      r.root.position.set(this.worldX(b, tk.x), 0, this.worldZ(b, tk.y));
      const fading = tk.until - st.snap.tick <= 6 && Math.floor(time * 5) % 2 === 0;
      r.root.visible = !fading;
      if (r.spin) {
        r.spin.position.y = 0.9 + Math.sin(time * 3.3 + tk.id) * 0.12;
        r.spin.rotation.y = time * 1.6 + tk.id;
      }
      r.glow.position.y = 0.9 + Math.sin(time * 3.3 + tk.id) * 0.12;
      r.fx.update(time, tokenDt, r.glow.position.y);
      r.glow.scale.setScalar(1.3 + Math.sin(time * 4 + tk.id) * 0.1);
    }
    for (const [id, r] of this.tokens) if (!seenT.has(id)) (r.fx.dispose(), this.scene.remove(r.root), this.tokens.delete(id));

    // Bonfire: the ring of fire (active, the next spot, or gliding there) and its 3 s scoring pulse.
    const fire = st.snap.bonfire;
    if (fire) {
      this.bonfire ??= new BonfireFx(this.scene, fire.r);
      const ease = (k: number) => k * k * (3 - 2 * k);
      let ax = fire.x, ay = fire.y;
      let heading: { x: number; z: number } | null = null;
      if (fire.state === "moving" && fire.from) {
        const k = ease(Math.min(1, (fire.travel + Math.min(1, st.t)) / fire.travelOf));
        ax = fire.from.x + (fire.x - fire.from.x) * k;
        ay = fire.from.y + (fire.y - fire.from.y) * k;
        const len = Math.hypot(fire.x - fire.from.x, fire.y - fire.from.y) || 1;
        heading = { x: (fire.x - fire.from.x) / len, z: (fire.y - fire.from.y) / len };
      }
      const fresh = st.snap.tick !== this.bonfireTick;
      this.bonfireTick = st.snap.tick;
      const pulsed = fresh && fire.state === "active" && fire.pulseIn === 0;
      const every = 5;
      this.bonfire.update(time, tokenDt, {
        at: { x: this.worldX(b, ax), z: this.worldZ(b, ay) },
        next: fire.next ? { x: this.worldX(b, fire.next.x), z: this.worldZ(b, fire.next.y) } : null,
        r: fire.r,
        state: fire.state,
        showNext: fire.moveIn <= 8,
        charge: fire.state === "active" ? Math.min(1, (((every - fire.pulseIn) % every) + Math.min(1, st.t)) / every) : 0,
        pulse: pulsed ? { color: fire.scored !== null ? GUILD_COLORS[fire.scored]! : null, points: fire.points } : null,
        heading,
      });
    } else if (this.bonfire) {
      this.bonfire.dispose();
      this.bonfire = null;
    }

    // Earth Wall: a one-tile boulder that bursts up out of the ground, shakes in its last
    // seconds, and sinks back down when it ends.
    const seenWall = new Set<string>();
    for (const w of st.snap.power?.walls ?? []) {
      const key = `${w.x},${w.y}`;
      seenWall.add(key);
      let r = this.earthWalls.get(key);
      if (!r || r.gone !== null) {
        if (r) this.scene.remove(r.root);
        const seed = (w.x * 73856093) ^ (w.y * 19349663);
        const root = new THREE.Group();
        let rock: THREE.Object3D;
        const model = models.boulder;
        if (model) {
          rock = model.clone();
          const a = model.userData.aspect as { w: number; d: number };
          // One tile across, a little under a tile tall.
          rock.scale.multiplyScalar(Math.min(0.95, 1.05 / Math.max(a.w, a.d, 0.01)));
          rock.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            const mat = (m.material as THREE.MeshStandardMaterial).clone();
            mat.color.multiply(new THREE.Color("#b58a5a"));
            m.material = mat;
          });
        } else {
          const geo = new THREE.DodecahedronGeometry(0.5, 1);
          geo.scale(1, 0.85, 1);
          rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#7a5b3a", roughness: 1, flatShading: true }));
          rock.position.y = 0.42;
          rock.traverse((o) => ((o as THREE.Mesh).castShadow = (o as THREE.Mesh).receiveShadow = true));
        }
        rock.rotation.y = ((seed >>> 0) % 628) / 100;
        const holder = new THREE.Group();
        holder.add(rock);
        root.add(holder);
        const dust = glowSprite("#c9a77a", 1.8, 0);
        dust.position.y = 0.2;
        root.add(dust);
        root.position.set(this.worldX(b, w.x), 0, this.worldZ(b, w.y));
        this.scene.add(root);
        r = { root, rock: holder, dust, born: time, gone: null, seed };
        this.earthWalls.set(key, r);
      }
      const age = time - r.born;
      const rise = Math.min(1, age / 0.3);
      const pop = 1 - Math.pow(1 - rise, 3);
      r.rock.position.y = -1 + pop + (rise < 1 ? 0 : Math.max(0, 0.08 * Math.sin(Math.min(1, (age - 0.3) / 0.2) * Math.PI)));
      // Last seconds: it trembles.
      const ending = w.left <= 5;
      r.rock.position.x = ending ? Math.sin(time * 40 + r.seed) * 0.04 : 0;
      r.rock.position.z = ending ? Math.cos(time * 37 + r.seed) * 0.04 : 0;
      r.dust.material.opacity = Math.max(0, 0.6 * (1 - age / 0.8));
      r.dust.scale.setScalar(1.2 + age * 1.5);
    }
    for (const [key, r] of this.earthWalls) {
      if (seenWall.has(key)) continue;
      r.gone ??= time;
      const k = (time - r.gone) / 0.45;
      r.rock.position.y = -k;
      r.dust.material.opacity = Math.max(0, 0.45 * (1 - k));
      r.dust.scale.setScalar(1.4 + k);
      if (k >= 1) (this.scene.remove(r.root), this.earthWalls.delete(key));
    }

    // Power-up effects on the map.
    {
      const pw = st.snap.power;
      this.mapFx ??= new MapFx(this.scene, GUILD_COLORS);
      // Orbs a wave carries get the ripples Tide used to put round slowed ones.
      const slowed = pw ? pw.waves.flatMap((v) => v.carry) : [];
      this.mapFx.update(
        time,
        tokenDt,
        st.snap.tick,
        pw,
        (x, y) => ({ x: this.worldX(b, x), z: this.worldZ(b, y) }),
        (id) => this.wisps.get(id)?.core.getWorldPosition(new THREE.Vector3()) ?? null,
        slowed,
        (id) => {
          const w = st.snap.wisps.find((q) => q.id === id);
          return w ? { x: w.x - w.px, z: w.y - w.py } : null;
        },
        POWER.flareGlow,
      );
    }

    // Dark Harvest: a mask put out by a defender is taken from those drawn below, and goes into the light.
    this.startPutOuts(st, time);
    // Evil Eye offspring: the run 4 model. Asleep it lies stunned; awake it walks after its target,
    // leaps on a jump, and stands still to stare while its eye charges, the eye glowing hotter.
    const seenO = new Set<number>();
    if (offspringModel) {
      // Dark Harvest: a masked player is drawn as the Offspring they play, its eye heating as the gaze charges.
      // The engine says when a mask leaps, gathers for a leap, or feeds; an Evil Eye's leap is told by how far it went.
      // (The fist, the needle eye and the cage have models of their own, drawn below. Until one is in, its mask is drawn as this.)
      type Seen = { id: number; x: number; y: number; px: number; py: number; wake: number; warn: number | null; warnLeft: number; warnOf?: number; face: number; leapt?: boolean; gather?: boolean; feed?: boolean };
      const masks: Seen[] = st.snap.harvest
        ? st.snap.players
            .filter((p) => p.hv?.role === "mask" && !maskModel(p.hv.kind ?? "standard"))
            .map((p) => ({ id: 100000 + p.id, x: p.x, y: p.y, px: p.px, py: p.py, wake: 0, warn: p.hv!.charge !== undefined ? 1 : null, warnLeft: p.hv!.charge ?? 0, warnOf: MASK[p.hv!.kind ?? "standard"].charge, face: p.hv!.face, leapt: !!p.hv!.leapt, gather: p.hv!.jump !== undefined, feed: p.hv!.eat !== undefined }))
        : [];
      const eyes: Seen[] = st.snap.power?.eyes ?? [];
      for (const e of [...eyes, ...masks]) {
        seenO.add(e.id);
        let r = this.offspring.get(e.id);
        // Every offspring in Thornwood Maze and on Harvest Cross wears the Sogni offspring; it isn't drawn until that has loaded.
        const model = this.maze || this.harvest ? roamerModel : offspringModel;
        if (!r) {
          if (!model) continue;
          const body = skeletonClone(model.scene);
          body.scale.setScalar(OFFSPRING_LOOK.wide / model.width);
          let eye: THREE.MeshStandardMaterial | null = null;
          body.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh && m.name === "eye" && !eye) {
              eye = (m.material as THREE.MeshStandardMaterial).clone();
              m.material = eye;
            }
          });
          const root = new THREE.Group();
          root.add(body);
          this.scene.add(root);
          const mixer = new THREE.AnimationMixer(body);
          const actions: Record<string, THREE.AnimationAction> = {};
          for (const c of model.clips) actions[c.name] = mixer.clipAction(c);
          for (const n of ["leap", "recoil"]) if (actions[n]) (actions[n]!.setLoop(THREE.LoopOnce, 1), (actions[n]!.clampWhenFinished = true));
          r = { root, mixer, actions, clip: "", eye, face: e.face, leapUntil: 0, lastTick: st.snap.tick, squat: 1 };
          this.offspring.set(e.id, r);
        }
        const x = st.prev ? e.px + (e.x - e.px) * Math.min(1, st.t) : e.x;
        const y = st.prev ? e.py + (e.y - e.py) * Math.min(1, st.t) : e.y;
        const moved = Math.hypot(e.x - e.px, e.y - e.py);
        // A leap: farther in a tick than its legs take it (two tiles a tick, a little under three on the slant).
        const leapt = e.leapt ?? moved > POWER.eyeSpeed * Math.SQRT2 + 0.6;
        if (leapt && st.snap.tick !== r.lastTick) r.leapUntil = time + 0.9;
        r.lastTick = st.snap.tick;
        // It stands on the ground it is on, hill or hollow, and a leap carries it up and over in an arc.
        const arc = leapt && st.prev ? Math.sin(Math.PI * Math.min(1, st.t)) * Math.min(2.4, 0.6 + moved * 0.18) : 0;
        r.root.position.set(this.worldX(b, x), this.groundY(b, x, y) + arc, this.worldZ(b, y));
        // Turn smoothly to the way it faces (the engine's angle is on the grid, y down = world +Z).
        const want = Math.atan2(Math.cos(e.face), Math.sin(e.face));
        r.face = lerpAngle(r.face, want, Math.min(1, tokenDt * 8));
        r.root.rotation.y = r.face;
        const clip = e.wake > 0 ? "stunned" : time < r.leapUntil ? "leap" : e.feed && r.actions.feed ? "feed" : e.warn !== null || e.gather ? "idle" : moved > 0 ? "walk" : "idle";
        if (clip !== r.clip && r.actions[clip]) {
          const next = r.actions[clip]!;
          next.reset().play();
          const prev = r.actions[r.clip];
          if (prev) next.crossFadeFrom(prev, 0.15, false);
          r.clip = clip;
        }
        // Its legs keep up with the ground it covers: the walk was drawn for a tile a tick.
        if (r.actions.walk) r.actions.walk.timeScale = clip === "walk" ? Math.max(1, Math.min(2.4, moved * 0.85)) : 1;
        // Gathering for a leap, it sinks back on its legs.
        const low = e.gather ? 0.8 : 1;
        r.squat += (low - r.squat) * Math.min(1, tokenDt * 10);
        r.root.scale.set(1 + (1 - r.squat) * 0.5, r.squat, 1 + (1 - r.squat) * 0.5);
        r.mixer.update(tokenDt);
        if (r.eye) {
          const k = e.warn !== null ? 1 - e.warnLeft / (e.warnOf ?? 5) : 0;
          r.eye.emissive = new THREE.Color(OFFSPRING_LOOK.charge);
          r.eye.emissiveIntensity = e.wake > 0 ? 0 : k * 2.5;
        }
      }
    }
    for (const [id, r] of this.offspring) if (!seenO.has(id)) (this.scene.remove(r.root), this.offspring.delete(id));
    this.drawMasks(st, time, tokenDt);
    for (const f of this.putOuts) f.step(time, tokenDt);
    this.putOuts = this.putOuts.filter((f) => !f.done);

    // Fetcher lantern bugs: they bob and lean into their flight, and a carried wisp hangs
    // under its lantern, full size and full light. A bug is at most half a lamplighter, wings included.
    const seenB = new Set<number>();
    const bugDt = this.bugClock ? Math.min(0.1, Math.max(0, time - this.bugClock)) : 0;
    this.bugClock = time;
    for (const bg of st.snap.power?.bugs ?? []) {
      seenB.add(bg.id);
      let rig = this.bugs.get(bg.id);
      if (!rig) {
        const root = new THREE.Group();
        const light = new THREE.PointLight("#ffb347", 3, 3.5, 2);
        root.add(light);
        this.scene.add(root);
        rig = { root, body: null, mixer: null, light, core: new THREE.Vector3(0, 0.35, 0), hang: new THREE.Vector3(0, -0.2, 0), face: 0, guild: bg.guild, carrying: false };
        this.bugs.set(bg.id, rig);
      }
      const model = models["lantern-bug"];
      if (!rig.body && model) {
        const body = model.clone();
        body.scale.multiplyScalar(0.6);
        rig.root.add(body);
        rig.body = body;
        if (bugClip) {
          // Each bug its own flutter, started at a different point so they don't beat in step.
          rig.mixer = new THREE.AnimationMixer(body);
          rig.mixer.clipAction(bugClip).play();
          rig.mixer.setTime((bg.id * 0.37) % bugClip.duration);
        }
        body.updateMatrixWorld(true);
        const node = body.getObjectByName("lantern_core");
        if (node) {
          rig.root.updateMatrixWorld(true);
          rig.core = rig.root.worldToLocal(node.getWorldPosition(new THREE.Vector3()));
        }
        const hang = body.getObjectByName("wisp_hang");
        if (hang) rig.hang = rig.root.worldToLocal(hang.getWorldPosition(new THREE.Vector3()));
      }
      rig.mixer?.update(bugDt);
      const x = lerp(bg.px, bg.x), y = lerp(bg.py, bg.y);
      const bob = Math.sin(time * 6 + bg.id * 2.1) * 0.08;
      // Half a lamplighter at most; it flies with its hang point at a wisp's usual height.
      rig.root.position.set(this.worldX(b, x), 0.75 - rig.hang.y + 0.15 + bob + this.clearY(b, x, y), this.worldZ(b, y));
      const dx = bg.x - bg.px, dz = bg.y - bg.py;
      if (dx || dz) rig.face = Math.atan2(dx, dz);
      rig.root.rotation.set(dx || dz ? 0.2 : 0, rig.face, Math.sin(time * 40 + bg.id) * 0.03);
      rig.light.position.copy(rig.core);
      rig.light.visible = !bg.carrying;
      rig.carrying = bg.carrying;
      if (bg.carrying) {
        const wr = this.wisps.get(bg.wisp);
        if (wr) {
          rig.root.updateMatrixWorld(true);
          // The wisp hangs, full size and full light, under its lantern.
          wr.root.position.copy(rig.root.localToWorld(rig.hang.clone())).y -= 0.25;
          wispPos.set(bg.wisp, wr.root.position.clone());
        }
      }
    }
    for (const [id, rig] of this.bugs) {
      if (seenB.has(id)) continue;
      // Gone (broken, faded or home at the brazier): it bursts into sparkles.
      this.bugs.delete(id);
      rig.root.updateMatrixWorld(true);
      this.bursts.push(spawnBugBurst(this.scene, rig.root.localToWorld(rig.core.clone()), 1.6, GUILD_COLORS[rig.guild]));
      rig.light.visible = false;
      if (rig.mixer && bugBurstClip) {
        rig.mixer.stopAllAction();
        const a = rig.mixer.clipAction(bugBurstClip);
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        a.play();
        this.dyingBugs.push({ root: rig.root, mixer: rig.mixer, left: bugBurstClip.duration });
      } else this.scene.remove(rig.root);
    }
    this.dyingBugs = this.dyingBugs.filter((d) => {
      d.mixer?.update(bugDt);
      d.left -= bugDt;
      if (d.left > 0) return true;
      this.scene.remove(d.root);
      return false;
    });
    this.bursts = this.bursts.filter((bu) => {
      if (bu.update(bugDt)) return true;
      bu.dispose();
      return false;
    });
    this.stepDying(st, time);
    this.stepFalls(st, time);
    this.stepSieve(st, time);
    this.stepRescue(st, time);
    this.stepRematch(st);
    this.stepCove(st, time);
    this.stepKite(st, time);
    this.stepTidepool(st, time);
    this.stepShip(st, time);
    this.stepFight(st, time);
    this.stepCamp(st, time);
    this.stepCampLantern(st);
    this.stepCampBowls(st, time);
    this.stepTrial(st);
    this.stepDaywalk(st, time);
    this.stepHub(st, time);
    this.stepArrival(st);
    this.stepRun1(st, time);
    {
      const b = st.shrine.board;
    if (st.town) {
      if (!this.townFx) (this.townFx = new TownFx({ w: b.width / 2, h: b.height / 2 })), this.scene.add(this.townFx.all);
      this.townFx.step(st.town, time);
    } else if (this.townFx) (this.scene.remove(this.townFx.all), this.townFx.dispose(), (this.townFx = null));
    }
    // Part 3's growing halls: no dusk (it draws its own dark and lit floor), so stepped here, not in stepRun1.
    if (st.halls) {
      const b = st.shrine.board;
      if (!this.hallsFx) (this.hallsFx = new HallsFx({ w: b.width / 2, h: b.height / 2 }, b.width, b.height)), this.scene.add(this.hallsFx.all);
      this.hallsFx.step(st.halls, time);
    } else if (this.hallsFx) (this.scene.remove(this.hallsFx.all), this.hallsFx.dispose(), (this.hallsFx = null));
    // Part 3's fallen: no dusk (it draws its own dark and pools), so stepped here, not in stepRun1.
    if (st.fallen) {
      const b = st.shrine.board;
      if (!this.fallenFx) (this.fallenFx = new FallenFx({ w: b.width / 2, h: b.height / 2 }, b.width, b.height)), this.scene.add(this.fallenFx.all);
      this.fallenFx.step(st.fallen, time);
    } else if (this.fallenFx) (this.scene.remove(this.fallenFx.all), this.fallenFx.dispose(), (this.fallenFx = null));
    this.stepCity(st, time);
    if (this.rim) (this.rim.material as THREE.LineBasicMaterial).opacity = 0.55 + rimPulse * 0.45 * (0.5 + 0.5 * Math.sin(time * 10));

    // Watchers: story figures standing off the plaza, turning slowly to keep you in view.
    const meNow = st.snap.players.find((p) => p.id === st.me);
    const seenWt = new Set<string>();
    for (const w of st.watchers ?? []) {
      let o = this.watchers.get(w.cast);
      if (!o) {
        const body = castBody(w.cast);
        if (!body) continue;
        o = body;
        this.scene.add(o);
        this.watchers.set(w.cast, o);
      }
      seenWt.add(w.cast);
      const wa = o.userData.anim as CastAnim | undefined;
      if (wa) (wa.set("idle"), wa.update(time));
      const wx = this.worldX(b, w.x), wz = this.worldZ(b, w.y);
      o.position.set(wx, 0, wz);
      if (meNow) {
        const yaw = Math.atan2(this.worldX(b, lerp(meNow.px, meNow.x)) - wx, this.worldZ(b, lerp(meNow.py, meNow.y)) - wz);
        o.rotation.y = lerpAngle(o.rotation.y, yaw, 0.04);
      }
    }
    for (const [k, o] of this.watchers) if (!seenWt.has(k)) (this.scene.remove(o), this.watchers.delete(k));

    // Story run 1: the steps Hesta leaves by, off the north rim and up into the sky. Decoration only.
    if (st.steps && !this.steps) {
      this.steps = makeSteps();
      this.scene.add(this.steps);
    }
    if (this.steps) {
      this.steps.visible = !!st.steps;
      if (st.steps) this.steps.position.set(this.worldX(b, st.steps.x), 0, this.worldZ(b, st.steps.y));
    }

    this.dressStatue(st.walk ?? 1);
    // The walks' time of day, over the island's own look.
    const lk = `${st.shrine.id}~${st.light ?? ""}`;
    // The day passing into dusk at the camp runs its own light (stepDay).
    if (!st.camp?.day) this.cloudShade(0, 0, 0);
    if (st.camp?.day) this.stepDay(st.camp.day, time, st.shrine.id);
    else if (lk !== this.lightKey) {
      this.lightKey = lk;
      const base = themeFor(st.shrine.id);
      this.applyTheme({ ...base, ...(LIGHTS[st.light ?? ""] ?? {}) });
      this.windowsOn = st.light === "dusk" || st.light === "night";
      setWindows(this.windowsOn);
    }
    this.lampWalk = st.walk ?? 1;
    this.dressLamps();

    // The free walk: Lumi's lantern by the water, glowing a little.
    if (st.lantern && !this.lantern) {
      this.lantern = makeLantern();
      this.scene.add(this.lantern);
    }
    if (this.lantern) {
      this.lantern.visible = !!st.lantern;
      if (st.lantern) {
        this.lantern.position.set(this.worldX(b, st.lantern.x), 0, this.worldZ(b, st.lantern.y));
        const glow = this.lantern.userData.glow as THREE.MeshBasicMaterial;
        glow.opacity = st.lantern.dark ? 0.3 : 0.75 + 0.2 * Math.sin(st.now / 420);
        for (const o of this.lantern.children) if (o instanceof THREE.PointLight || o instanceof THREE.Sprite) o.visible = !st.lantern.dark;
      }
    }

    // Lamplighters.
    const seenP = new Set<number>(), seated: { line: number; x: number; y: number; wx: number; wz: number; yaw: number }[] = [];
    // The shard's glow is put in his hand below each frame; a frame that does not (he sits at the camp fire, a cutscene's
    // board, another piece) leaves it hidden, not hanging where the run ended (Ladi, 11 Dec).
    if (this.fistGlow) this.fistGlow.visible = false;
    for (const p of st.snap.players) {
      seenP.add(p.id);
      const flame = FLAME_COLORS[st.flames.get(p.id) ?? "amber"];
      let rig = this.players.get(p.id);
      const cast = st.cast?.get(p.id) ?? null;
      const skin = cast ? null : (skinById(st.skins?.get(p.id)) ?? null);
      if (!rig || rig.guild !== p.guild || rig.cast !== cast || rig.skin !== skin) {
        if (rig) (this.scene.remove(rig.root), this.scene.remove(rig.beam), rig.beam2 && this.scene.remove(rig.beam2), rig.sunBeams?.forEach((m) => this.scene.remove(m)));
        rig = this.makePlayer(p.guild, flame, cast, skin);
        this.players.set(p.id, rig);
      }
      (rig.ring.material as THREE.MeshBasicMaterial).color.set(flame).multiplyScalar(p.id === st.me ? 2.2 : 1.2);
      // (On the open walk the rings at their feet are drawn after the frozen lanes, or the ice would hide them.)
      rig.ring.renderOrder = st.roadEgg?.rime.length ? 1 : 0;
      rig.lantern.material.color.set(flame).multiplyScalar(2);
      // A jump (teleport stone or Solar Jump) spends light: the lantern is dim and grey for a moment after.
      if (time < rig.spentUntil) {
        const k = Math.min(1, ((rig.spentUntil - time) / PORT_LOOK.spent) * 1.6);
        rig.lantern.material.color.lerp(SPENT, k).multiplyScalar(1 - 0.55 * k);
      }
      // Behind a mask: a rival lamplighter glows bright white, and the mask's own guild is dim.
      const prey = maskEyes >= 0 && p.guild !== maskEyes && p.hv?.role === "gatherer";
      if (prey) rig.lantern.material.color.set("#ffffff").multiplyScalar(2.2);
      else if (maskEyes >= 0 && p.guild === maskEyes) (rig.lantern.material.color.multiplyScalar(0.3), (rig.ring.material as THREE.MeshBasicMaterial).color.multiplyScalar(0.35));
      if (prey && !rig.prey) {
        rig.prey = glowSprite("#ffffff", 2.4, 0.2);
        rig.prey.position.y = 0.95;
        rig.root.add(rig.prey);
      }
      if (rig.prey) rig.prey.visible = prey;
      // No walk across the map: they are there at once.
      const x = p.port ? p.x : lerp(p.px, p.x);
      const y = p.port ? p.y : lerp(p.py, p.y);
      let moving = !p.port && !p.fly && (p.px !== p.x || p.py !== p.y);
      // The camp's seats: drawn on the seat beside the tile they stand on, where the room says so, and lifted onto a seat higher than their own.
      const campSeat = moving ? undefined : st.camp?.acts?.find((q) => q.id === p.id && q.top !== undefined);
      // The camp's gate: its open leaf is the west one, so the way through is west of the gateway tile's middle (the gate measured in the scene,
      // 6 Dec: the gap runs from 1.5 west to the middle, the east leaf shut; Ladi: "They walk through a closed door on the right side of the gate").
      // Whoever passes the gateway is drawn that much west, eased in and out over the tiles either side.
      const gateDx = st.camp && !st.camp.gateWide && Math.abs(x - b.center.x) < 0.6 ? CAMP_GATE.dx * Math.max(0, 1 - Math.abs(y - b.center.y - CAMP_GATE.row) / CAMP_GATE.over) : 0;
      let wx = this.worldX(b, x + (campSeat?.off?.[0] ?? 0)) + gateDx;
      // The camp's pieces stand half a tile north of the tile of the same number (measured in the scene, 6 Dec: Ladi, "it looks like they are
      // sitting on air. They should have the logs and stones to sit underneath"), so a seated figure is drawn that much north, on the seat itself.
      let wz = this.worldZ(b, y + (campSeat?.off?.[1] ?? 0) + (campSeat && rig.cast?.endsWith("-sit") ? SEAT_NORTH : 0));
      const sitLift = campSeat && rig.cast?.endsWith("-sit") ? Math.max(0, campSeat.top! - (SIT_CONTACT[rig.cast] ?? 0.245) * 1.8 * (CAST_SCALE[rig.cast] ?? 1)) : 0;
      // On a caravan: stood on the wagon between its benches, each rider in a place of their own.
      let seat = 0;
      const ci = st.snap.caravans?.findIndex((c) => c.riders.includes(p.id)) ?? -1;
      const car = ci >= 0 ? this.village?.caravans[ci] : undefined;
      rig.root.visible = true;
      // Run 2's ending: the two who got out at the gate are off the map.
      if (st.run2?.scene?.end) rig.root.visible = !st.run2.scene.end.gone?.includes(p.id);
      // The arrival: the boy and his mother indoors, and her gone to the hub.
      if (st.arrival) rig.root.visible = !st.arrival.gone?.includes(p.id);
      // The hub: whoever has left by the street door, or has not come in yet.
      if (st.hub) rig.root.visible = !st.hub.gone?.includes(p.id);
      // The town by day: those near his open lantern have gone indoors or stepped back out of its pool.
      if (st.town?.lantern?.gone.includes(p.id)) rig.root.visible = false;
      // The open walk: she and the boy walk dark, unseen out of every pool.
      if (st.dusk?.gone) rig.root.visible = !st.dusk.gone.includes(p.id);
      // Dark Harvest: behind the arch, coming down, or masked, the lamplighter isn't there to see.
      if (p.hv && (p.hv.role === "picking" || p.hv.role === "choosing" || p.hv.role === "landing" || p.hv.role === "down" || (p.hv.role === "mask" && (maskModel(p.hv.kind ?? "standard") || (this.harvest ? roamerModel : offspringModel))))) rig.root.visible = false;
      if (car) {
        // The wagon seats four: you, if you are aboard, and the first aboard besides. The rest ride unseen.
        const all = st.snap.caravans![ci]!.riders;
        const shown = [...all.filter((id) => id === st.me), ...all.filter((id) => id !== st.me)].slice(0, CARAVAN_SEATS);
        const k = shown.indexOf(p.id);
        rig.root.visible = k >= 0;
        // The wagon rides behind the camels: its floor runs from 0.5 to 2.5 tiles back, 0.74 up.
        const lx = -1.0 - 1.0 * (Math.floor(k / 2) % 2), lz = k % 2 ? -0.4 : 0.4;
        wx += lx * Math.cos(car.yaw) + lz * Math.sin(car.yaw);
        wz += -lx * Math.sin(car.yaw) + lz * Math.cos(car.yaw);
        seat = 0.74;
        moving = false;
      }
      if (p.port && rig.portTick !== st.snap.tick) {
        rig.portTick = st.snap.tick;
        rig.spentUntil = time + PORT_LOOK.spool * 0.8 + PORT_LOOK.spent;
        this.spawnPort(b, p.port, [p.x, p.y], time, p.id === st.me, GUILD_COLORS[p.guild] ?? "#ffffff");
        if (p.id === st.me) this.portLit = { x: p.port[0], y: p.port[1], until: time + PORT_LOOK.spool + 0.25 };
      }
      // A lantern line, tick by tick. The tick they step onto a post they are still on foot. On the next they leave
      // it and are swept up into the seat that waits a tile out. They ride. And on the tick they reach the far post
      // (the rules no longer have them riding by then) they hop down out of the seat as they come in to it.
      const riding = !!p.hv?.ride, tick = st.snap.tick;
      if (riding) {
        // (A ride first seen already under way, covering a line's stretch of ground in the tick and not a step's, began the tick before.)
        if (rig.rideTick !== tick && rig.rideTick !== tick - 1) rig.rideStart = Math.hypot(p.x - p.px, p.y - p.py) > HARVEST.lineSpeed - 1.5 ? tick - 1 : tick;
        rig.rideTick = tick;
      }
      const stepOn = riding && tick === rig.rideStart, away = riding && tick === rig.rideStart + 1;
      const landing = !riding && moving && rig.rideTick === tick - 1;
      const aloft = (riding && !stepOn) || landing;
      // Face where we're going, or the wisp we're holding. In a lantern line's seat they face down the line, and sit
      // still: no striding while they ride.
      let face = rig.facing;
      if (aloft) {
        if (moving) face = Math.atan2(p.x - p.px, p.y - p.py);
        moving = false;
      } else if (p.fly) face = Math.atan2(p.x - p.px, p.y - p.py);
      else if (p.beam !== null && wispPos.get(p.beam)) {
        const t = wispPos.get(p.beam)!;
        face = Math.atan2(t.x - wx, t.z - wz);
      } else if (time < rig.anim.strikeUntil) face = rig.anim.strikeFace;
      else if (moving) face = Math.atan2(p.x - p.px, p.y - p.py);
      // Run 9, busy Kes standing: her face to what she is watching (the patch, the west, the people she waves aboard).
      const look = st.rescue?.kes === p.id ? st.rescue.kesLook : undefined;
      if (look && !moving && p.beam === null) face = Math.atan2(this.worldX(b, look.x) - wx, this.worldZ(b, look.y) - wz);
      const toward = st.looks?.find((q) => q.id === p.id);
      if (toward && !moving && p.beam === null) face = Math.atan2(this.worldX(b, toward.x) - wx, this.worldZ(b, toward.y) - wz);
      // Cascade Falls: they slide down the ledge's face into a dry channel, and are on their feet again on its bed.
      const dropping = moving && !!this.sluice?.drops(p.px, p.py, p.x, p.y), slope = dropping ? this.groundY(b, x, y) : 0;
      const sliding = dropping && slope < HIGH_Y * 0.92 && slope > HIGH_Y * 0.12;
      // The ice cutters' floe: they sit back down an ice slide, and glide in a crouch over the ice.
      const chute = moving && !!this.gimmicks.floe && !!(slideDir(b.tile({ x: p.px, y: p.py })) || slideDir(b.tile({ x: p.x, y: p.y }))), glide = moving && !!this.gimmicks.floe && p.slid;
      const sit = sliding || chute ? 1 : glide ? 0.4 : 0;
      rig.slide = approach(rig.slide, sit, sit ? 18 : 11, dt);
      if (rig.slide < 0.01) rig.slide = 0;
      if (sit) moving = false;
      rig.facing = lerpAngle(rig.facing, face, aloft ? 0.5 : time < rig.anim.strikeUntil ? 0.4 : 0.18);
      // (The pose's staff swing and lean, for the lantern below: none for an animated cast figure.)
      let on = 0, armTilt = 0, leanTilt = 0;
      const anim = rig.body?.userData.anim as CastAnim | undefined;
      if (anim) {
        // Animated cast: the clips do the moving, so no bob.
        // Hesta, two or more ahead and with nothing to do, eats a honey drop from her bag (story thread).
        const lead = (st.snap.scores[p.guild] ?? 0) - Math.max(...st.snap.scores.filter((_, i) => i !== p.guild), 0);
        // Not in runs 6 and 7 (Ladi).
        const snack = rig.cast === "hesta" && lead >= 2 && !st.dying && anim.has("snack");
        // Waving the people aboard: her staff up toward them, the pull pose with no wisp on it.
        const wave = !!look?.wave && !moving;
        // The wayside fires: sitting at the fire, and her one pull over the water (the cast's clips where it has them).
        let act = (st.wayside?.acts ?? st.camp?.acts)?.find((q) => q.id === p.id)?.act;
        // The camp's dinners: whoever has a bowl holds it (the cast thread's "holdbowl", with its sip); the lamp hand with her squeezebox on the second night keeps her hands in her lap.
        if (act === "sit" && this.campBowls.has(p.id)) act = "holdbowl";
        else if (act === "sit" && st.camp?.night2 && rig.cast === "crew-lamp-sit") act = "sitlap";
        // Rook lays his staff down before he takes his bowl (the cast thread's "staffdown", a one-shot that ends where "holdbowl" begins).
        const U = rig.body!.userData as { staffT?: number };
        if (act === "holdbowl" && anim.has("staffdown")) {
          if (U.staffT === undefined) (U.staffT = time), anim.hold("staffdown");
          else if (time - U.staffT >= ROOK_STAFF_DOWN) anim.release();
        } else if (U.staffT !== undefined) (U.staffT = undefined), anim.release();
        const actClip = act ? (WAYSIDE_ACTS[act] ?? [act]).find((n) => anim.has(n)) : undefined;
        // Run 6, v5: her walk with the boy by the shoulder plays while she moves, where the cast has it.
        if (actClip && (!moving || act === "lead") && p.beam === null) anim.set(actClip as CastMove);
        else anim.set(p.beam !== null || wave ? (p.mode === "push" ? "push" : "pull") : moving ? (p.run ? "run" : "walk") : snack ? "snack" : "idle");
        // The stone stays under whoever is on it or getting on or off it, and is gone once they have walked away.
        this.stepSeat(rig, !!st.wayside && (act === "sit" || (!!rig.seat?.visible && !moving && act !== undefined)) && st.wayside.saved === undefined);
        // (Shut in ice they don't so much as breathe.)
        if (!this.inIce(rig, p.id, st)) anim.update(time);
        // A wayside fire's stone is a little higher than a sitting figure's own seat.
        const stoneLift = st.wayside && act === "sit" && !moving && rig.cast?.endsWith("-sit") ? Math.max(0, (WAYSIDE_LOOK.seat.h - (SIT_CONTACT[rig.cast] ?? 0.245) * 1.8) * (CAST_SCALE[rig.cast] ?? 1)) : 0;
        rig.root.position.set(wx, sitLift + stoneLift, wz);
        // The open walk's rescue: down on one knee, bent over the shut fist (a rough pose on his own clip; Ladi, 28 Dec).
        if (st.dusk?.kneel) {
          const down = st.dusk.kneel.includes(p.id);
          rig.root.position.y -= down ? 0.32 : 0;
          if (rig.body) rig.body.rotation.x = down ? 0.38 : 0;
        }
        this.stepSnack(rig, anim.at("snack"));
        if ((rig.cast === "rook" || rig.cast === "rook-catch" || rig.cast === "rook-sit") && rig.body) this.stepFist(rig.body, st, rig.cast === "rook-sit");
        if (rig.cast?.startsWith("outrider") && rig.body && (st.camp?.teaser || this.tossed)) this.stepToss(rig.body, st, time);
        this.feet.set(p.id, rig.root.position.y);
        if (rig.body) rig.body.rotation.y = rig.facing;
      } else {
        // Their guild just banked a wisp: a little celebration once they're standing still.
        if (st.snap.banks.some((e) => e.guild === p.guild && st.snap.tick - e.tick <= 1) && rig.anim.cheerUntil < time) rig.anim.cheerUntil = time + 1.6;
        // (Legs that were folded to sit go back to how their clip left them, before it runs again.)
        for (const leg of rig.anim.legs) if (leg.turned) (leg.thigh.quaternion.copy(leg.thighWas), leg.shin.quaternion.copy(leg.shinWas), (leg.turned = false));
        const a = this.pose(rig, p, moving, time, st.snap.tick, this.inIce(rig, p.id, st));
        (armTilt = a.arm), (leanTilt = a.lean);
        // How far into the seat they are: 0 standing on the ground, 1 seated. It goes by how far they are from the post
        // they are leaving or coming in to: up over the first tile and a half out, and down over the last, so they
        // are on the ground at both posts. Their height in between follows the cable itself, over every rise and dip
        // of the land below.
        const gy = p.hv?.role === "aboard" ? this.ferryDeck : dropping ? this.sluice!.slideHeight(slope) : this.groundY(b, x, y), hung = this.hang.get(p.id) ?? 0;
        const fromPost = away ? Math.hypot(x - p.px, y - p.py) : landing ? Math.hypot(x - p.x, y - p.y) : Infinity;
        const near = Math.min(1, Math.max(0, (fromPost - 0.15) / 1.45)), hangTo = aloft ? near * near * (3 - 2 * near) : 0;
        on = (aloft && fromPost < 2) || Math.abs(hangTo - hung) < 0.01 ? hangTo : approach(hung, hangTo, 12, dt);
        if (on) this.hang.set(p.id, on);
        else this.hang.delete(p.id);
        // The seat they ride in is the one that waited a tile out from the post, and it is left a tile short of the far
        // one. Nearer a post than that, the waiting seat is the one that shows.
        const inSeat = aloft && fromPost >= 1;
        const seatUp = on || inSeat ? this.cableOver(x, y) - RIDE_DROP - gy : 0, lift = p.fly ? this.flightY(b, p, Math.min(1, st.t)) - gy : on * seatUp - SLIDE.drop * rig.slide;
        if (sliding && time - rig.scuffed > 0.025) {
          rig.scuffed = time;
          this.sluice!.scuff(wx, gy, wz, time);
        }
        rig.root.position.set(wx, a.bob + seat + gy + lift, wz);
        this.feet.set(p.id, seat + gy + lift);
        // Their ring stays on the ground below them, so it shows how high they ride.
        rig.ring.position.y = 0.03 - lift;
        // Legs fold as they sit: thighs out in front, shins hanging from the knee.
        if (on || rig.slide)
          for (const leg of rig.anim.legs) {
            leg.thighWas.copy(leg.thigh.quaternion);
            leg.shinWas.copy(leg.shin.quaternion);
            leg.thigh.quaternion.slerp(leg.thighSat, Math.max(on, SLIDE.legs * rig.slide));
            leg.shin.quaternion.slerp(leg.shinSat, on);
            leg.turned = true;
          }
        // The seat itself stays up on the cable, while they are swept up into it and let down out of it.
        if (inSeat && !rig.chair) {
          const chair = chairParts();
          rig.chair = new THREE.Mesh(chair.geo, chair.mat);
          rig.chair.castShadow = true;
          rig.root.add(rig.chair);
        }
        if (rig.chair) {
          rig.chair.visible = inSeat;
          rig.chair.position.y = seatUp - lift;
          rig.chair.rotation.y = rig.facing;
          if (inSeat) seated.push({ line: this.cableNear(x, y).line, x, y, wx, wz, yaw: rig.facing });
        }
        if (rig.body) {
          rig.body.rotation.y = rig.facing;
          rig.body.rotation.x = a.lean - SIT_BACK * on - SLIDE.back * rig.slide;
          rig.body.rotation.z = a.shake;
          rig.body.scale.y = rig.body.scale.x * a.squash;
        }
      }
      // In the ice they hang a little off the ground, in the middle of it. Their ring stays on the grass.
      if (rig.thaw) (rig.root.position.y += ICE_LIFT), (rig.ring.position.y = 0.03 - ICE_LIFT);
      if (this.perch && p.x === this.perch.x && p.y === this.perch.y) rig.root.position.y += this.perch.h;
      // Run 10's last ticks: he goes over the rail.
      if (this.shipFx && st.ship?.over !== undefined) this.shipFx.overRail(rig, st.ship.over, st.t);
      if (rig.cast === "fen-run5" && st.wayside?.pot) this.stepStew(rig, st.wayside.pot, Math.atan2(this.worldX(b, st.wayside.pot.x) - wx, this.worldZ(b, st.wayside.pot.y) - wz), time);
      this.stepStoneCast(rig, time);
      // Lantern sits up and to the side of the figure, where the staff head is; it swings with the staff.
      let side: THREE.Vector3;
      if (anim) side = new THREE.Vector3(-0.38, 1.74, 0.07).applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.facing);
      else if (rig.body && rig.anim.staffBone) {
        rig.root.updateMatrixWorld(true);
        side = rig.anim.staffBone.localToWorld(rig.anim.lanternOnBone.clone()).sub(rig.root.position);
      } else if (rig.body && rig.anim.staffTop && rig.anim.hand) {
        const sc = rig.body.scale;
        side = rig.anim.staffTop
          .clone()
          .sub(rig.anim.hand)
          .applyAxisAngle(new THREE.Vector3(1, 0, 0), armTilt)
          .add(rig.anim.hand)
          .multiply(sc)
          .applyAxisAngle(new THREE.Vector3(1, 0, 0), leanTilt)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.facing);
      } else side = new THREE.Vector3(-0.38, 1.74, 0.07).applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.facing);
      rig.lantern.position.copy(side);
      // Kes's own staff is long and held across her: a smaller, fainter glow, so that it does not wash her out (cast thread).
      const small = rig.cast === "kes";
      rig.lantern.scale.setScalar(((small ? 0.5 : 0.9) + Math.sin(time * 7 + p.id) * 0.06) * (1 - 0.62 * on));
      // (Shut in ice, it has gone out.)
      rig.lantern.material.opacity = rig.thaw ? 0 : small ? 0.55 : 1;
      // Dark Harvest: a defender carries a warm light of their own, on them and on the ground about them, for
      // everyone who can see them. Each flame they hold makes it stronger. It swells as they kindle a wisp and dies
      // down when the last flame goes.
      const flames = p.hv?.role === "gatherer" && p.hv.def !== undefined ? Math.max(1, Math.min(HARVEST.flames, p.hv.flames ?? 1)) : 0;
      if (flames && !rig.ward) {
        rig.ward = wardLight();
        rig.root.add(rig.ward.halo, rig.ward.pool);
      }
      if (rig.ward) {
        const w = rig.ward;
        w.k = approach(w.k, flames ? 0.55 + 0.15 * flames : 0, flames ? 5 : 2.5, dt);
        w.halo.visible = w.pool.visible = w.k > 0.01;
        if (w.pool.visible) {
          // It breathes a little, like a flame that is held and not a lamp that is hung.
          const k = w.k * (1 + 0.05 * Math.sin(time * 2.3 + p.id * 1.7) + 0.025 * Math.sin(time * 7.1 + p.id));
          w.halo.material.opacity = WARD_LOOK.halo * k;
          (w.pool.material as THREE.MeshBasicMaterial).opacity = WARD_LOOK.pool * k;
          ((w.pool.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = WARD_LOOK.through * k;
          // The pool lies on the land below them, wherever they stand or ride.
          const pos = w.pool.geometry.getAttribute("position") as THREE.BufferAttribute, ry = rig.root.position.y;
          for (let r = 0, i = 0; r <= WARD.rings; r++)
            for (let k2 = 0; k2 <= WARD.seg; k2++, i++) {
              const a2 = (k2 / WARD.seg) * Math.PI * 2, d = (r / WARD.rings) * WARD.reach, dx = Math.cos(a2) * d, dy = Math.sin(a2) * d;
              pos.setXYZ(i, dx, this.groundY(b, x + dx, y + dy) + 0.1 - ry, dy);
            }
          pos.needsUpdate = true;
        }
        // Their own light also tells them how long it has: a ring round their feet that runs down from the last wisp
        // kindled, and turns red and gutters for its last seconds. A defender can't put the light out, so they need
        // to see it going. Only they are shown it: a rival learns nothing new.
        const mineToSee = p.id === st.me && flames > 0;
        if (mineToSee && !w.clock) {
          w.clock = wardClock();
          rig.root.add(w.clock.track, w.clock.arc);
        }
        if (w.clock) {
          const c = w.clock, def = p.hv?.def ?? 0;
          if (def > w.seen) w.max = def;
          w.seen = def;
          const ticks = Math.max(0, def - st.t), left = w.max ? Math.min(1, ticks / w.max) : 0;
          c.track.visible = c.arc.visible = mineToSee && left > 0;
          if (c.arc.visible) {
            const low = (ticks * TICK_MS) / 1000 <= WARD_CLOCK.low, ry = rig.root.position.y;
            const gutter = low ? 0.62 + 0.38 * Math.sin(time * 13) * Math.sin(time * 5.3) : 1;
            for (const [m, span, op] of [[c.track, 1, WARD_CLOCK.track], [c.arc, left, WARD_CLOCK.arc * gutter]] as const) {
              const mat = m.material as THREE.MeshBasicMaterial, pos = m.geometry.getAttribute("position") as THREE.BufferAttribute;
              mat.color.set(low ? WARD_CLOCK.lowColor : WARD_CLOCK.color);
              mat.opacity = op * Math.min(1, w.k * 1.6);
              // What is left runs clockwise from the north, like the rings on the buttons: its far end draws back as the time goes.
              for (let i = 0; i <= WARD_CLOCK.seg; i++) {
                const a2 = -Math.PI / 2 + (i / WARD_CLOCK.seg) * span * Math.PI * 2, cs = Math.cos(a2), sn = Math.sin(a2);
                for (let k2 = 0; k2 < 2; k2++) {
                  const d = k2 ? WARD_CLOCK.r1 : WARD_CLOCK.r0, dx = cs * d, dy = sn * d;
                  pos.setXYZ(i * 2 + k2, dx, this.groundY(b, x + dx, y + dy) + 0.14 - ry, dy);
                }
              }
              pos.needsUpdate = true;
            }
          }
        }
      }

      const beam = rig.beam;
      // Her sunlight: a gold beam from her hand to the light she pulls over the water.
      const sunOn = st.wayside?.sun?.by === p.id ? st.wayside.sun.wisp : null;
      let target = p.beam !== null ? wispPos.get(p.beam) : sunOn !== null ? wispPos.get(sunOn) : undefined;
      // Stopped at the bank: the beam breaks at the waterline, grey and flickering, short of the wisp.
      const broke = p.beam !== null ? this.stopFx.get(p.beam) : undefined;
      // Torn off his staff by the pull: the same broken beam, short of the wisp, while everything holds.
      const tornOff = st.sieve?.pull?.phase === "hold" && st.sieve.pull.torn === p.beam && p.id === st.me;
      const broken = ((!!broke && broke.player === p.id) || tornOff) && !!target;
      if (broken && target && broke) {
        const edge = new THREE.Vector3(this.worldX(b, broke.x), target.y, this.worldZ(b, broke.y));
        target = edge.lerp(target, 0.5);
      } else if (broken && target) target = rig.root.position.clone().add(side).lerp(target, 0.45);
      if (target) {
        const from = sunOn !== null ? rig.root.position.clone().add(new THREE.Vector3(0.28, 1.35, 0.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.facing)) : rig.root.position.clone().add(side);
        const mid = from.clone().add(target).multiplyScalar(0.5);
        const len = from.distanceTo(target);
        beam.visible = true;
        beam.position.copy(mid);
        // Zoomed far out, the ribbon keeps a few pixels of width, so the staff's line to its wisp still shows.
        beam.scale.set(len, Math.max(1, 4.5 / Math.max(1, this.cam.scale) / 0.22), 1);
        // Billboard the ribbon around its own axis toward the camera.
        const dir = target.clone().sub(from).normalize();
        const toCam = this.cam.three.position.clone().sub(mid).normalize();
        const up = new THREE.Vector3().crossVectors(dir, toCam).normalize();
        const normal = new THREE.Vector3().crossVectors(dir, up);
        beam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, up, normal));
        const u = (beam.material as THREE.ShaderMaterial).uniforms;
        u.uTime!.value = time;
        u.uColor!.value.set(sunOn !== null ? WAYSIDE_LOOK.sun.color : p.slipped || broken ? "#777777" : p.mode === "pull" ? flame : "#ff5a5a");
        if (broken) beam.visible = Math.sin(time * 47) > -0.2;
        // The tug: his beam on the wisp being dragged away stretches thin and shakes.
        const pl = st.sieve?.pull;
        if (pl?.phase === "tug" && pl.tugged === p.beam && p.id === st.me && !broken) {
          beam.scale.y = 0.45 + 0.12 * Math.sin(time * 31);
          beam.position.addScaledVector(up, Math.sin(time * 53) * 0.07 + Math.sin(time * 23) * 0.04);
        }
        u.uDash!.value = p.mode === "push" && sunOn === null ? 1 : 0;
      } else beam.visible = false;
      // Run 6, v5, her sweep (Ladi, 1 Dec: "draw lines to every orb"): a gold beam from her raised hand to every light in flight, each out once it banks.
      const more = sunOn !== null ? (st.wayside?.sun?.all ?? []).filter((id) => id !== sunOn) : [];
      if (more.length || rig.sunBeams) {
        rig.sunBeams ??= [];
        while (rig.sunBeams.length < more.length) {
          const m = new THREE.Mesh(beam.geometry, (beam.material as THREE.ShaderMaterial).clone());
          this.scene.add(m);
          rig.sunBeams.push(m);
        }
        const from = rig.root.position.clone().add(new THREE.Vector3(0.28, 1.35, 0.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.facing));
        rig.sunBeams.forEach((m, k) => {
          const to = k < more.length ? wispPos.get(more[k]!) : undefined;
          m.visible = !!to;
          if (!to) return;
          const mid = from.clone().add(to).multiplyScalar(0.5);
          m.position.copy(mid);
          m.scale.set(from.distanceTo(to), 1, 1);
          const dir = to.clone().sub(from).normalize(), toCam = this.cam.three.position.clone().sub(mid).normalize();
          const up = new THREE.Vector3().crossVectors(dir, toCam).normalize();
          m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, up, new THREE.Vector3().crossVectors(dir, up)));
          const u = (m.material as THREE.ShaderMaterial).uniforms;
          u.uTime!.value = time + k * 0.29;
          u.uColor!.value.set(WAYSIDE_LOOK.sun.color);
          u.uDash!.value = 0;
        });
      }
      // Her second hold (the flashback's trial): a second beam from the same staff.
      const t2 = p.beam2 != null ? wispPos.get(p.beam2) : undefined;
      if (t2 && !rig.beam2) {
        rig.beam2 = new THREE.Mesh(beam.geometry, (beam.material as THREE.ShaderMaterial).clone());
        this.scene.add(rig.beam2);
      }
      if (rig.beam2) {
        rig.beam2.visible = !!t2;
        if (t2) {
          const from = rig.root.position.clone().add(side), mid = from.clone().add(t2).multiplyScalar(0.5);
          rig.beam2.position.copy(mid);
          rig.beam2.scale.set(from.distanceTo(t2), 1, 1);
          const dir = t2.clone().sub(from).normalize(), toCam = this.cam.three.position.clone().sub(mid).normalize();
          const up = new THREE.Vector3().crossVectors(dir, toCam).normalize();
          rig.beam2.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, up, new THREE.Vector3().crossVectors(dir, up)));
          const u2 = (rig.beam2.material as THREE.ShaderMaterial).uniforms;
          u2.uTime!.value = time + 0.37;
          u2.uColor!.value.set(flame);
          u2.uDash!.value = 0;
        }
      }
    }
    // Run 6, v5: walking him to the hide, the boy at her left, her hand on his shoulder (the cast thread: +x in her model, 0.3 of her height out, level with her).
    const sol = st.wayside?.acts?.some((q) => q.id === 2 && q.act === "lead") ? this.players.get(2) : undefined, boy = sol && this.players.get(3);
    if (sol?.body && boy?.body) {
      const h = 1.8 * (CAST_SCALE[sol.cast ?? ""] ?? 1);
      boy.root.position.copy(sol.root.position).add(new THREE.Vector3(0.3 * h, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), sol.facing));
      boy.facing = sol.facing;
      boy.body.rotation.y = sol.facing;
    }
    for (const [id, rig] of this.players)
      if (!seenP.has(id)) (this.scene.remove(rig.root), this.scene.remove(rig.beam), rig.beam2 && this.scene.remove(rig.beam2), rig.sunBeams?.forEach((m) => this.scene.remove(m)), this.players.delete(id), this.feet.delete(id), this.hang.delete(id));
    // A seat waiting by a post is off its hook while someone on its line sits in one right there: theirs stands in for it.
    if (this.parked) {
      const { im, at } = this.parked;
      let changed = false;
      at.forEach((s, i) => {
        const rider = seated.find((r) => r.line === s.line && Math.hypot(r.x - s.x, r.y - s.y) < 3);
        if (rider) {
          s.riderYaw = rider.yaw;
          if (s.off) return;
          s.off = true;
          s.t = 1;
          im.setMatrixAt(i, NO_SIZE);
          if (i < ROPE_SEATS - 8) this.ropeSeats.value[i]!.z = 0;
          changed = true;
          return;
        }
        if (s.off) {
          // Back on its hook. A rider who came in on it left it facing the post, and it swings round to face down the
          // line again. One that was ridden away is made good by a new seat, which runs out from nothing.
          s.off = false;
          const round = Math.atan2(Math.sin(s.riderYaw - s.yaw), Math.cos(s.riderYaw - s.yaw));
          s.turn = Math.abs(round) > Math.PI / 2 ? round : 0;
          // (It waits a moment before it swings, while its rider gets down.)
          s.t = s.turn ? -0.3 : 0;
          if (i < ROPE_SEATS - 8) this.ropeSeats.value[i]!.z = 1;
        }
        if (s.t >= 1) return;
        s.t = Math.min(1, s.t + dt / (s.turn ? 0.6 : 0.3));
        const through = Math.max(0, s.t), eased = through * through * (3 - 2 * through);
        im.setMatrixAt(i, seatMatrix(s.pos, s.yaw + s.turn * (1 - eased), s.turn ? 1 : eased));
        changed = true;
      });
      if (changed) im.instanceMatrix.needsUpdate = true;
      // The cables step aside for the seats that are being ridden, too.
      for (let i = 0; i < 8; i++) {
        const r = seated[i], v = this.ropeSeats.value[ROPE_SEATS - 8 + i]!;
        if (r) v.set(r.wx, r.wz, 1);
        else v.set(0, 0, 0);
      }
    }
    // Her entrance at the end of run 2: her own light falls on her, so her figure has form in the dark yard (Ladi, 8 Dec: she read as low detail there).
    {
      const her = st.run2?.scene?.end?.her, hr = her ? this.players.get(her.id) : undefined;
      if (her && hr && HER_LAMP.k > 0) {
        if (!this.herLamp) (this.herLamp = new THREE.PointLight(HER_LAMP.color, 0, HER_LAMP.reach, HER_LAMP.decay)), this.scene.add(this.herLamp);
        this.herLamp.position.set(hr.root.position.x + HER_LAMP.at[0], HER_LAMP.at[1], hr.root.position.z + HER_LAMP.at[2]);
        this.herLamp.intensity = HER_LAMP.k * Math.min(1, her.light / Math.max(1, her.full));
      } else if (this.herLamp) this.herLamp.intensity = 0;
    }
    // Run 2's hand-off into run 3: Rook down from her flash and getting up, the same way.
    if (st.run2?.scene?.end && this.run2SceneFx) {
      const b2 = st.shrine.board, rig = this.players.get(st.me);
      this.run2SceneFx.throwRook({ s: st.run2.scene.end, t: st.t, time, half: { w: b2.width / 2, h: b2.height / 2 }, rook: rig?.root ?? null, rig: rig ? { body: rig.body ?? null, anim: (rig.body?.userData.anim as CastAnim | undefined) ?? null, face: (a) => (rig.facing = a) } : null });
    }
    // The offspring fight: Rook thrown by it (offspring-dress.ts), over where his figure was just put.
    if (st.fight && this.fightFx) {
      const b2 = st.shrine.board;
      const rig = this.players.get(st.me);
      this.fightFx.throwRook({ f: st.fight, t: st.t, time, half: { w: b2.width / 2, h: b2.height / 2 }, rook: rig?.root ?? null, rig: rig ? { body: rig.body ?? null, anim: (rig.body?.userData.anim as CastAnim | undefined) ?? null, face: (a) => (rig.facing = a) } : null });
      // Her save: her own clip, facing it (Solenne is player 2 in the fight).
      const her = this.players.get(2);
      this.fightFx.herSave({ f: st.fight, t: st.t, half: { w: b2.width / 2, h: b2.height / 2 }, her: her?.root ?? null, rig: her ? { body: her.body ?? null, anim: (her.body?.userData.anim as CastAnim | undefined) ?? null, face: (a) => (her.facing = a) } : null });
      // The boy (player 3): he cowers while he waits, and is drained if it reaches him in run 4.
      const boy = this.players.get(3), boyAnim = (boy?.body?.userData.anim as CastAnim | undefined) ?? null;
      if (boyAnim) boyAnim.idleAs = "cower";
      this.fightFx.fenDrain({ f: st.fight, t: st.t, half: { w: b2.width / 2, h: b2.height / 2 }, rig: boy ? { body: boy.body ?? null, anim: boyAnim, face: (a) => (boy.facing = a) } : null });
    }
    // Run 8, the lamp line: its lamps and people, and Rook knocked down by a thief (city8-dress.ts), over where his figure was just put.
    if (st.city && this.cityFx) {
      const rig = this.players.get(st.me);
      city8Step(this.cityFx.all, { city: st.city, t: st.t, tick: st.snap.tick, time, rook: rig ? { root: rig.root, body: rig.body ?? null, anim: (rig.body?.userData.anim as CastAnim | undefined) ?? null, face: (a) => (rig.facing = a) } : null });
    }
    // Run 6: Rook thrown clear from under the offspring (knock.ts, as run 3's), over where his figure was just put.
    if (st.wayside?.thrown || this.wayKnock) {
      const rig = this.players.get(st.me), bw = st.shrine.board.width / 2, bh = st.shrine.board.height / 2;
      this.wayKnock ??= new KnockFx();
      this.wayKnock.step(st.wayside?.thrown ?? null, { t: st.t, tick: st.snap.tick, time, parent: this.scene, bx: (x) => x + 0.5 - bw, bz: (y) => y + 0.5 - bh, rook: rig ? { root: rig.root, body: rig.body ?? null, anim: (rig.body?.userData.anim as CastAnim | undefined) ?? null, face: (a) => (rig.facing = a) } : null });
    }

    // My reach square and walk marker.
    const me = st.snap.players.find((p) => p.id === st.me);
    if (me) {
      // Run 1 pulls only 4 tiles (RUN1.pullReach), so its square is that size, not the usual 10.
      const r = (me.mode === "pull" ? (st.ship?.reach ?? st.fight?.reach ?? st.opt?.reach ?? st.city?.reach ?? (st.wayside ? st.wayside.reach : st.run1 ? RUN1.pullReach : PULL_REACH)) : PUSH_REACH) * (me.reach ? POWER.reachTimes : 1);
      const mx = lerp(me.px, me.x);
      const my = lerp(me.py, me.y);
      let x0 = Math.max(1, mx - r);
      const y0 = Math.max(1, my - r);
      let x1 = Math.min(b.width - 1, mx + r + 1);
      const y1 = Math.min(b.height - 1, my + r + 1);
      if (st.ship && me.mode === "pull") {
        // Run 10: from the band along a rail he reaches everything out over it, so the shape runs out to the farthest lane on that side.
        const cx = b.center.x, rel = me.x - cx;
        if (Math.abs(rel) >= SHIP_DECK.hw - SHIP.railLeeway && Math.abs(rel) <= SHIP_DECK.hw) rel > 0 ? (x1 = cx + st.ship.far + 1) : (x0 = cx - st.ship.far);
      }
      const ox = b.width / 2;
      const oy = b.height / 2;
      const pos = this.reach.geometry.getAttribute("position") as THREE.BufferAttribute;
      pos.setXYZ(0, x0 - ox, 0.05, y0 - oy);
      pos.setXYZ(1, x1 - ox, 0.05, y0 - oy);
      pos.setXYZ(2, x1 - ox, 0.05, y1 - oy);
      pos.setXYZ(3, x0 - ox, 0.05, y1 - oy);
      pos.needsUpdate = true;
      this.reach.computeLineDistances();
      (this.reach.material as THREE.LineDashedMaterial).color.set(me.mode === "pull" ? "#fff3c4" : "#ff9a9a");
      this.reach.visible = !this.isPlace;
      this.walkMark.visible = !!me.walkTo;
      if (me.walkTo) {
        this.walkMark.position.set(this.worldX(b, me.walkTo.x), 0.05, this.worldZ(b, me.walkTo.y));
        this.walkMark.scale.setScalar(1 + Math.sin(time * 6) * 0.1);
      }
    } else {
      this.reach.visible = false;
      this.walkMark.visible = false;
    }
    const seat = st.camp?.seat;
    this.seatMark.visible = !!seat;
    if (seat) {
      this.seatMark.position.set(this.worldX(b, seat.x), 0, this.worldZ(b, seat.y));
      this.seatMark.children[0]!.scale.setScalar(1 + Math.sin(time * 4) * 0.12);
      const tip = this.seatMark.getObjectByName("tip")!;
      tip.position.y = 1.9 + Math.sin(time * 4) * 0.15;
      tip.rotation.y = time * 1.5;
    }
    // Run 2's ending on the board (run2-scene.ts): he is not the player's to move, so neither mark shows.
    if (this.run2SceneFx) (this.reach.visible = false), (this.walkMark.visible = false);
    if (st.daywalk || st.hub || st.hunters || st.bazaar || st.town) this.reach.visible = false;
    this.drawSight(st, b, time);
    this.drawCue(st, b, time);
    this.drawWalkCover(st, b);

    this.drawPorts(time);
    if (this.maze || st.shrine.gimmicks.nightfall || st.snap.harvest) this.drawShroud(st, time);
    this.evenLights();
    this.renderer.info.reset();
    this.composer.render();
    if (this.glare && !st.snap.harvest) this.glare.visible = false;
    if (this.sweep && !st.snap.harvest) this.sweep.glare.visible = false;
    if (this.glare?.visible || this.sweep?.glare.visible) {
      // A mask's wall of light, laid over the finished frame.
      const clear = this.renderer.autoClear;
      this.renderer.autoClear = false;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.glareScene, this.cam.three);
      this.renderer.autoClear = clear;
    }
  }
}

// ------------------------------------------------------------------ 2D overlay (names, mini-map)

/** How run 9's strip at the top looks. */
const RESCUE_HUD = {
  /** A boat's cell: its width and the hull's size, a pip's radius, and the gap between cells (px, before fitting to the screen). */
  cell: 62, hull: [44, 13] as const, pip: 5, gap: 10,
  /** How much larger the strip is drawn on a desktop than on a phone (the gameplay thread, 25 Nov: half again). */
  desk: 1.5,
  /** The dark mark on the cloud's bar while a crossing is told: its radius. */
  mark: 6.5,
  /** The cloud's bar, to the left of the boats: its length. */
  bar: 96,
  lit: "#ffc860", unlit: "rgba(255,236,200,0.2)", line: "rgba(255,236,200,0.75)", cloud: "#dfe5f4",
  /** The first-wisp hint: the ring's size on the wisp and the dashes of the line to the lamp. */
  ring: 20, dash: [7, 7] as [number, number],
  /** During a warning, what the patch is turned for: a thin cold line from the cloud's edge to it, and a ring the size it will come at. */
  aim: { line: "rgba(196,210,255,0.95)", under: "rgba(14,18,52,0.8)", width: 1.5, dash: [10, 8] as [number, number] },
  /** The lamp is not ready for its next wisp: a ring round its light that closes as the wait runs out (warm), or after the patch has sat on the boat (cold). */
  sip: { warm: "rgba(255,214,140,0.95)", cold: "rgba(170,196,255,0.95)", track: "rgba(255,255,255,0.16)", width: 3.2 },
};

/**
 * Run 9, the rescue: what Ladi could not tell (24 Nov). A strip at the top for the whole run: the
 * cloud closing, as a pale bar creeping toward the boats; three boats, each with its four pips and
 * its eight people; the one being filled outlined, a lifted one ticked. Under it, any line that
 * must land (the goal at the start). And until his first wisp is in, a ring on the nearest loose
 * one and a dotted line from it to the docked boat's lamp.
 */
function drawRescueHud(g: CanvasRenderingContext2D, cam: Camera, st: DrawState, r: NonNullable<DrawState["rescue"]>) {
  const H = RESCUE_HUD, n = r.boats.length;
  // Fitted between the corner buttons (and clear of the little map on a small screen). Before play starts it keeps to its small size, above the talk box.
  const room = cam.w - (cam.compact ? 230 : 150), wide = H.bar + 18 + n * H.cell + (n - 1) * H.gap + 24;
  const k = Math.max(0.62, Math.min(cam.compact || st.snap.tick < 1 ? 1.02 : H.desk, room / wide)), W = wide * k, x0 = Math.max(52, Math.min((cam.w - W) / 2 - (cam.compact && cam.w > cam.h ? 30 : 0), cam.w - 112 - W)), y0 = 4, hgt = 57 * k;
  g.save();
  g.fillStyle = "rgba(10,8,20,0.6)";
  roundRect(g, x0, y0, W, hgt, 12 * k);
  g.fill();
  // The cloud: a track with the landing at its right end, and the pale bar closing on it.
  const from = r.from ?? RESCUE.cloud.start, reach = r.reach ?? RESCUE.cloud.landing, near = Math.max(0, Math.min(1, (from - r.cloud) / Math.max(1, from - reach)));
  const bx = x0 + 12 * k, by = y0 + hgt / 2, bw = H.bar * k, bh = 9 * k;
  g.fillStyle = "rgba(255,255,255,0.12)";
  roundRect(g, bx, by - bh / 2, bw, bh, bh / 2);
  g.fill();
  g.fillStyle = near > 0.75 ? "#ffd0c0" : H.cloud;
  g.globalAlpha = 0.9;
  roundRect(g, bx, by - bh / 2, Math.max(bh, bw * (0.08 + 0.92 * near)), bh, bh / 2);
  g.fill();
  g.globalAlpha = 1;
  // The patch, told on its clock: a small dark mark sliding along the bar toward the boats.
  if (r.tell) {
    const at = Math.max(0, Math.min(1, 1 - (r.tell.left - Math.min(1, st.t)) / r.tell.of)), mx = bx + bw * at;
    g.beginPath();
    g.arc(mx, by, H.mark * k, 0, Math.PI * 2);
    g.fillStyle = "#0c0a14";
    g.fill();
    g.strokeStyle = "rgba(200,190,235,0.85)";
    g.lineWidth = 1.4 * k;
    g.stroke();
  }
  g.font = `600 ${Math.round(10 * k)}px system-ui, sans-serif`;
  g.textAlign = "left";
  g.fillStyle = "rgba(223,229,244,0.8)";
  g.fillText("cloud", bx, by - bh / 2 - 5 * k);
  g.textAlign = "right";
  g.fillText("landing", bx + bw, by + bh / 2 + 12 * k);
  // The boats.
  const flare = r.flare !== undefined;
  for (let i = 0; i < n; i++) {
    const cx = bx + bw + 18 * k + i * (H.cell + H.gap) * k + (H.cell * k) / 2, fill = r.boats[i] ?? 0, lifted = i < r.lifted || (r.ending !== undefined && r.ending >= 0), mine = i === r.lifted && !lifted;
    const top = y0 + 9 * k;
    // Four pips.
    for (let p = 0; p < r.perBoat; p++) {
      const px = cx + (p - (r.perBoat - 1) / 2) * (H.pip * 2 + 3) * k, on = p < fill || lifted;
      g.beginPath();
      g.arc(px, top + H.pip * k, H.pip * k, 0, Math.PI * 2);
      g.fillStyle = on ? H.lit : H.unlit;
      // The newest pip of a lamp that is about to lose it flickers.
      const gut = mine && on && p === fill - 1 && r.lamp?.gutter !== undefined ? 0.25 + 0.75 * Math.abs(Math.sin(st.now / 65) * Math.sin(st.now / 173)) : 1;
      g.globalAlpha = (lifted ? 0.5 : mine && r.lamp?.dark && on ? 0.45 : 1) * gut;
      if (on && mine && !r.lamp?.dark) (g.shadowColor = H.lit), (g.shadowBlur = (flare ? 16 : 7) * k);
      g.fill();
      g.shadowBlur = 0;
      if (!on) (g.strokeStyle = mine ? H.line : "rgba(255,236,200,0.3)"), (g.lineWidth = 1), g.stroke();
    }
    g.globalAlpha = lifted ? 0.45 : mine ? 1 : 0.6;
    // The hull, seen from the side: a shallow bowl.
    const hw = (H.hull[0] * k) / 2, hh = H.hull[1] * k, hy = top + H.pip * 2 * k + 7 * k;
    g.beginPath();
    g.moveTo(cx - hw, hy);
    g.lineTo(cx + hw, hy);
    g.quadraticCurveTo(cx + hw * 0.8, hy + hh, cx + hw * 0.45, hy + hh);
    g.lineTo(cx - hw * 0.45, hy + hh);
    g.quadraticCurveTo(cx - hw * 0.8, hy + hh, cx - hw, hy);
    g.closePath();
    // Under the patch the boat is dark, and so are the people in it.
    const sat = mine && !!r.lamp?.sat;
    g.fillStyle = sat ? "#2b2530" : mine ? "#b98a58" : "#7b6248";
    g.fill();
    if (mine) (g.strokeStyle = sat ? "rgba(200,190,235,0.6)" : H.lit), (g.lineWidth = 1.6), g.stroke();
    // Its eight people: on the landing under it until they are aboard, two more with each pip.
    const per = 8, aboard = lifted ? per : Math.floor((fill / r.perBoat) * per);
    for (let q = 0; q < per; q++) {
      const on = q < aboard, qx = cx + (q - (per - 1) / 2) * 5 * k, qy = on ? hy - 2.5 * k : hy + hh + 8 * k;
      g.beginPath();
      g.arc(qx, qy, 1.9 * k, 0, Math.PI * 2);
      g.fillStyle = on ? (sat ? "#5d5868" : "#ffe9c4") : "#c9d2ea";
      g.fill();
    }
    if (lifted) {
      g.globalAlpha = 1;
      g.strokeStyle = "#bff0c0";
      g.lineWidth = 2.4 * k;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(cx - 7 * k, hy + 3 * k);
      g.lineTo(cx - 2 * k, hy + 9 * k);
      g.lineTo(cx + 9 * k, hy - 5 * k);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // On the ground (drawn before the lines, so those lie over it): a circle of `rad` tiles round a tile, as it lies on the ground.
  const ground = (tx: number, ty: number, rad: number, from = 0, share = 1) => {
    g.beginPath();
    const steps = Math.max(2, Math.ceil(56 * share));
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI / 2 + (from + (share * i) / steps) * Math.PI * 2, q = cam.toScreen(tx + Math.cos(a) * rad, ty + Math.sin(a) * rad, 0.3);
      if (i) g.lineTo(q.x, q.y);
      else g.moveTo(q.x, q.y);
    }
    g.stroke();
  };
  // What the patch is turned for, all through its warning: he can see it, and change it.
  const to = r.tell?.to;
  if (to && to.kind !== "none" && r.ending === undefined && !r.hold) {
    const A = H.aim, half = st.shrine.board.width / 2, halfH = st.shrine.board.height / 2;
    // Toward the lamp it comes up the boat, two rows south of the lamp, and no smaller than a boat is wide.
    const sizes = RESCUE.patch.react.sizes, lamp = to.kind === "lamp", ty = to.y + (lamp ? 2 : 0) + 0.5, tx = to.x + 0.5;
    const rad = (lamp ? Math.max(sizes[1]!, sizes[to.n >= 2 ? 1 : 0]!) : sizes[to.n >= 2 ? 1 : 0]!) / 2;
    // From the cloud's edge, west of it on its row.
    const dz = ty - halfH, edge = half - Math.sqrt(Math.max(0, r.cloud * r.cloud - dz * dz)), x0 = Math.max(tx - 34, Math.min(edge, tx - rad - 1));
    const a = cam.toScreen(x0, ty, 0.3), b = cam.toScreen(tx - rad - RESCUE_LOOK.stainOver, ty, 0.3);
    g.save();
    g.lineCap = "round";
    // Dark under pale, so that it reads on the pale cloud and on the grass alike.
    for (const [color, width] of [[A.under, A.width + 2.4], [A.line, A.width]] as const) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.setLineDash(A.dash);
      g.lineDashOffset = -st.now / 45;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.setLineDash([]);
      ground(tx, ty, rad + RESCUE_LOOK.stainOver);
    }
    g.restore();
  }
  // The lamp between two wisps: the ring round its light closes, and the one waiting in it goes in by itself.
  const sip = r.lamp?.sip;
  if (sip && r.lamp && !r.lamp.dark && r.ending === undefined && !r.hold) {
    const S = H.sip, done = Math.max(0, Math.min(1, 1 - (sip.left - Math.min(1, st.t)) / Math.max(1, sip.of)));
    const lx = r.lamp.x + 0.5, ly = r.lamp.y + 0.5, rad = r.lamp.take + 0.2;
    g.save();
    g.lineCap = "round";
    g.lineWidth = S.width;
    g.strokeStyle = S.track;
    ground(lx, ly, rad);
    g.strokeStyle = r.lamp.cold !== undefined && sip.of === RESCUE.patch.bait.cold ? S.cold : S.warm;
    if (sip.n > 0) (g.shadowColor = g.strokeStyle), (g.shadowBlur = 8);
    ground(lx, ly, rad, 0, Math.max(0.02, done));
    g.restore();
  }
  // Lines that must land, under the strip.
  let cy = y0 + hgt + 8;
  // On a phone held upright the little map has the top right corner: the lines keep to its left.
  const tall = cam.compact && cam.h > cam.w, midX = tall ? (cam.w - 132) / 2 : cam.w / 2, maxW = tall ? cam.w - 160 : cam.w - 60;
  const fs = Math.max(13, Math.min(18, cam.w / 44));
  for (const [i, text] of (r.caption ?? []).entries()) {
    g.font = `${i === 0 ? 700 : 500} ${fs}px system-ui, sans-serif`;
    g.textAlign = "center";
    // Wrapped to the screen.
    const words = text.split(" "), rows: string[] = [];
    for (const w of words) {
      const last = rows[rows.length - 1];
      if (last !== undefined && g.measureText(`${last} ${w}`).width <= maxW) rows[rows.length - 1] = `${last} ${w}`;
      else rows.push(w);
    }
    const tw = Math.max(...rows.map((t) => g.measureText(t).width)) + 26, th = rows.length * (fs + 5) + 10;
    g.fillStyle = "rgba(10,8,20,0.72)";
    roundRect(g, midX - tw / 2, cy, tw, th, 10);
    g.fill();
    g.fillStyle = i === 0 ? "#ffe9c4" : "#d9cfff";
    rows.forEach((t, j) => g.fillText(t, midX, cy + 6 + (j + 1) * (fs + 5) - 6));
    cy += th + 6;
  }
  // Until his first wisp is in: which one, and where it goes.
  const none = r.lifted === 0 && (r.boats[0] ?? 0) === 0 && r.lamp && r.ending === undefined && !r.hold;
  if (none) {
    const me = st.snap.players.find((p) => p.id === st.me);
    const loose = st.snap.wisps.filter((w) => w.guild === 0 && !w.away);
    if (me && loose.length) {
      const held = me.beam != null ? loose.find((w) => w.id === me.beam) : undefined;
      const w = held ?? loose.reduce((a, b) => (Math.hypot(b.x - me.x, b.y - me.y) < Math.hypot(a.x - me.x, a.y - me.y) ? b : a));
      const t = Math.min(1, st.t), a = cam.toScreen(w.px + (w.x - w.px) * t + 0.5, w.py + (w.y - w.py) * t + 0.5, 0.9), b = cam.toScreen(r.lamp!.x + 0.5, r.lamp!.y + 0.5, 0.4);
      const beat = 0.5 + 0.5 * Math.sin(st.now / 380);
      g.strokeStyle = `rgba(255,226,160,${0.55 + 0.3 * beat})`;
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(a.x, a.y, H.ring + 3 * beat, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash(H.dash);
      g.lineDashOffset = -st.now / 60;
      g.strokeStyle = "rgba(255,226,160,0.7)";
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      g.beginPath();
      g.moveTo(a.x + ((b.x - a.x) / d) * (H.ring + 4), a.y + ((b.y - a.y) / d) * (H.ring + 4));
      g.lineTo(b.x, b.y);
      g.stroke();
      g.setLineDash([]);
    }
  }
  g.restore();
}

/** The open walk's cover runs this many tiles past the board on every side: past the end of its land (roadwalk-ground.ts). */
const COVER_PAST = 40;

/** The open walk's cover's holes past his box: Solenne's and Fen's light, and each light he has woken. */
function walkPools(st: DrawState) {
  const pools: { x: number; y: number; r: number }[] = [];
  for (const p of st.snap.players) if (p.id === 2 || p.id === 3) pools.push({ x: p.x, y: p.y, r: (p.id === 2 ? ROADWALK.theirLight.solenne : ROADWALK.theirLight.fen) + 0.5 });
  for (const w of st.snap.wisps) if (!w.away) pools.push({ x: w.x, y: w.y, r: ROADWALK.glow + 0.5 });
  return pools;
}
/** Under the open walk's cover: nothing there is drawn, its name included. */
function walkCovers(st: DrawState, x: number, y: number) {
  const s = st.roadSee, me = st.snap.players.find((p) => p.id === st.me);
  if (!s || !me) return false;
  const tx = Math.round(x), ty = Math.round(y);
  if (Math.abs(tx - Math.round(me.x)) <= s.box && Math.abs(ty - Math.round(me.y)) <= s.box) return false;
  return !walkPools(st).some((q) => Math.hypot(tx - q.x, ty - q.y) <= q.r);
}

export function drawOverlay(g: CanvasRenderingContext2D, cam: Camera, st: DrawState, footY: (id: number) => number = () => 0) {
  g.clearRect(0, 0, cam.w, cam.h);
  const lerp = (a: number, z: number) => a + (z - a) * Math.min(1, st.t);
  // Watchers: a soft name tag over each one whose model is in, so they can be found on the rim.
  for (const w of st.watchers ?? []) {
    if (!models[w.cast]) continue;
    const p = cam.toScreen(w.x, w.y, 1.75 * (CAST_SCALE[w.cast] ?? 1));
    const fs = Math.max(10, Math.min(13, cam.scale * 0.36));
    g.font = `600 ${fs}px system-ui, sans-serif`;
    g.textAlign = "center";
    const label = w.cast[0]!.toUpperCase() + w.cast.slice(1);
    const tw = g.measureText(label).width + 10;
    g.fillStyle = "rgba(10,6,18,0.45)";
    roundRect(g, p.x - tw / 2, p.y - fs - 4, tw, fs + 8, 6);
    g.fill();
    g.fillStyle = w.cast === "lumi" ? "#ffd36a" : "#9fd8ff";
    g.fillText(label, p.x, p.y);
  }
  const mine = st.snap.players.find((q) => q.id === st.me);
  for (const pl of st.snap.players) {
    // Run 9: inside the patch her name is not seen either. His always is: it does nothing to him.
    const cut = st.staticOn === pl.id;
    if (pl.id !== st.me && st.rescue?.dark?.includes(pl.id) && !cut) continue;
    if (pl.id !== st.me && walkCovers(st, pl.x, pl.y)) continue;
    if (st.run2?.scene?.end?.untagged?.includes(pl.id) || st.run2?.scene?.end?.gone?.includes(pl.id) || st.arrival?.gone?.includes(pl.id) || st.hub?.gone?.includes(pl.id) || st.town?.lantern?.gone.includes(pl.id) || st.dusk?.gone?.includes(pl.id) || st.run1?.end?.untagged?.includes(pl.id) || st.house?.untagged?.includes(pl.id)) continue;
    const x = lerp(pl.px, pl.x) + 0.5;
    const y = lerp(pl.py, pl.y) + 0.5;
    // Their name sits over their head wherever their feet are: up a hill, down in a hollow, or hanging from a lantern line.
    const look = MASK_LOOK[pl.hv?.role === "mask" ? (pl.hv.kind ?? "standard") : "standard"];
    const foot = footY(pl.id), p = cam.toScreen(x, y, look.tall + foot);
    if (pl.hv && mine) {
      const role = pl.hv.role;
      if (role === "picking" || role === "choosing" || role === "landing" || role === "down") continue;
      if (role === "mask") {
        // Gathering to leap: a meter over it fills until it goes. Everyone who sees the mask sees its meter.
        if (pl.hv.jump !== undefined) {
          const full = Math.min(1, Math.max(0, 1 - (pl.hv.jump - Math.min(1, st.t)) / HARVEST.jumpCharge));
          const w = 48, hgt = 7, bx = p.x - w / 2, by = p.y - 34;
          g.fillStyle = "rgba(10,6,18,0.78)";
          roundRect(g, bx - 2, by - 2, w + 4, hgt + 4, 5);
          g.fill();
          g.fillStyle = "#efe6ff";
          if (full > 0.02) {
            roundRect(g, bx, by, Math.max(hgt, w * full), hgt, 3.5);
            g.fill();
          }
        }
        // An Offspring is just an Offspring. Only your own guild's has your colour under it, and no name but your own.
        if (pl.guild !== mine.guild) continue;
        const f = cam.toScreen(x, y, 0.05 + foot);
        g.strokeStyle = GUILD_COLORS[pl.guild]!;
        g.lineWidth = 3;
        g.beginPath();
        g.ellipse(f.x, f.y, cam.scale * look.ring, cam.scale * look.ring * 0.53, 0, 0, Math.PI * 2);
        g.stroke();
        if (pl.id !== st.me) continue;
      }
      // A defender's flames, over their name.
      for (let k = 0; k < (pl.hv.flames ?? 0); k++) {
        g.fillStyle = "#ffb340";
        g.beginPath();
        g.arc(p.x + (k - ((pl.hv.flames ?? 1) - 1) / 2) * 12, p.y - 26, 4.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    const fs = Math.max(11, Math.min(14, cam.scale * 0.4));
    g.font = `600 ${fs}px system-ui, sans-serif`;
    g.textAlign = "center";
    // Runs 3 to 6: nobody has said her name yet (Ladi, 2 Dec, 11:24 PM PT), so her tag is "???". Fen says it at camp 2, after run 6 (the story thread).
    const label = (st.fixerUnsaid && pl.name === "The Fixer" ? "???" : unsaidName(pl.name, st, !!st.unsaid) ?? shownName(pl.name)) + (pl.id === st.me ? " (you)" : "");
    const tw = g.measureText(label).width + 10;
    if (cut) {
      // Cut off: where her name was, static for the length of the burst.
      const x0 = p.x - tw / 2, y0 = p.y - fs - 4, hh = fs + 8, cell = 3;
      g.save();
      roundRect(g, x0, y0, tw, hh, 6);
      g.clip();
      for (let yy = 0; yy < hh; yy += cell)
        for (let xx = 0; xx < tw; xx += cell) {
          const v = Math.floor(Math.random() * 230);
          g.fillStyle = `rgb(${v},${v},${v + 20})`;
          g.fillRect(x0 + xx, y0 + yy, cell, cell);
        }
      g.restore();
      continue;
    }
    g.fillStyle = "rgba(10,6,18,0.55)";
    roundRect(g, p.x - tw / 2, p.y - fs - 4, tw, fs + 8, 6);
    g.fill();
    // Your own name is white, so you can find yourself at a glance; everyone else's is in their guild's colour.
    g.fillStyle = pl.id === st.me ? "#ffffff" : GUILD_COLORS[pl.guild]!;
    g.fillText(label, p.x, p.y);
  }
  if (st.rescue) drawRescueHud(g, cam, st, st.rescue);
  if (st.opt) drawOptHud(g, cam, st.opt, st.snap, st.t, st.now, st.shrine.board.center);
  // Run 10: a cloud bank is coming down one side (Ladi, 24 Nov: "the affordance at the top is fine").
  // A pale swell with arrows at the top edge on its side, on every screen, from the moment it is on
  // its way until its front reaches the bow, growing as it nears.
  const bank = st.ship?.bank;
  if (bank && st.ship!.gutter === undefined) {
    const c = st.shrine.board.center, W = SHIP.bank, front = bank.front - bank.speed * (1 - Math.min(1, st.t));
    if (front < -SHIP_DECK.hl) {
      const p = cam.toScreen(c.x + bank.side * (SHIP_DECK.hw + 7) + 0.5, c.y - SHIP_DECK.hl + 0.5, 2);
      const near = Math.max(0, Math.min(1, 1 - (-SHIP_DECK.hl - front) / W.tell.rows)), k = W.tell.size[0] + (W.tell.size[1] - W.tell.size[0]) * near;
      // Clear of the corner buttons, and of the little map on a small screen.
      const x = Math.max(70, Math.min(cam.w - (cam.compact ? 160 : 70), p.x)), y = 56, r = 70 * k;
      const glow = g.createRadialGradient(x, y - 18, 4, x, y - 18, r);
      glow.addColorStop(0, `rgba(${W.tell.rgb},${0.35 + 0.5 * near})`);
      glow.addColorStop(1, `rgba(${W.tell.rgb},0)`);
      g.fillStyle = glow;
      g.fillRect(x - r, y - 18 - r, r * 2, r * 2);
      const pale = `rgba(244,247,255,${0.8 + 0.2 * near})`, lw = 2.5 + 1.5 * k;
      g.lineCap = g.lineJoin = "round";
      // They slide down toward the deck, over and over, a little quicker as it nears.
      const half = 13 * k, gap = 12 * k, slide = ((st.now / 1000) * (W.tell.rate[0] + (W.tell.rate[1] - W.tell.rate[0]) * near)) % 1;
      for (let i = 0; i < 3; i++) {
        const at = i + slide, yy = y + (at - 0.5) * gap;
        g.globalAlpha = Math.max(0, Math.min(1, at, 3 - at));
        // A thin dark edge under each, so that they show against the pale bank itself.
        for (const [ink, wide] of [["rgba(16,22,44,0.6)", lw + 3.5], [pale, lw]] as const) {
          g.strokeStyle = ink;
          g.lineWidth = wide;
          g.beginPath();
          g.moveTo(x - half, yy);
          g.lineTo(x, yy + half * 0.7);
          g.lineTo(x + half, yy);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
    }
  }
}

export function drawMinimap(g: CanvasRenderingContext2D, cam: Camera, st: DrawState, rect: { x: number; y: number; w: number; h: number }) {
  const b = st.shrine.board;
  const plan = st.shrine.gimmicks.sluice, wet = plan && st.snap.sluice ? sluiceWater(b, plan, st.snap.sluice, st.snap.tick) : null;
  // Bramble Mere: what is frozen and what is burnt just now.
  const ff = st.snap.frostfire, now = new Map<number, Tile>();
  if (ff) {
    for (let n = 0; n < ff.ice.length; n += 2) now.set(ff.ice[n]!, Tile.Rime);
    for (let n = 0; n < ff.burnt.length; n += 2) now.set(ff.burnt[n]!, Tile.Floor);
  }
  const k = rect.w / b.width;
  g.save();
  g.globalAlpha = 0.85;
  g.fillStyle = "#1d1b26";
  roundRect(g, rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 8);
  g.fill();
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      const t = now.get(y * b.width + x) ?? wet?.get(y * b.width + x) ?? b.tiles[y * b.width + x];
      if (t === Tile.Edge) continue;
      g.fillStyle = t === Tile.Wall ? "#4a4a55" : t === Tile.Hedge ? "#4a3a38" : ff && t === Tile.Water ? "#1c2630" : t === Tile.Water ? "#3f9fa8" : t === Tile.Well ? (st.ship ? "#262d42" : "#c9d4dc") : t === Tile.Sandbar ? "#b9a46c" : t === Tile.Rift ? "#101430" : t === Tile.Bridge || t === Tile.Spoke ? "#5a4038" : t === Tile.Rock ? "#888" : t === Tile.CrystalA || t === Tile.CrystalB ? "#e6c8ff" : t === Tile.Rime ? "#cfe8f4" : t === Tile.Moss ? "#4f8a3a" : t === Tile.Glyph ? "#c9a24a" : t === Tile.Brazier ? "#ff9a3a" : "#3b3346";
      g.fillRect(rect.x + x * k, rect.y + y * k, Math.ceil(k), Math.ceil(k));
    }
  for (const s of st.snap.stags ?? []) {
    const at = trackTile(st.shrine.gimmicks.stags!.course, b.center, s.i);
    g.fillStyle = "#ffe3a0";
    g.fillRect(rect.x + (at.x - 1) * k, rect.y + (at.y - 1) * k, k * 3, k * 3);
  }
  if (ff) {
    const turn = stoneTurn(st.snap.tick).pair;
    for (const o of st.shrine.gimmicks.frostfire!.stones) {
      if (o.pair !== turn) continue;
      g.fillStyle = ELEMENT[o.kind].glow;
      g.fillRect(rect.x + (b.center.x + o.at[0] - 0.5) * k, rect.y + (b.center.y + o.at[1] - 0.5) * k, k * 2, k * 2);
    }
  }
  for (const w of st.snap.wisps) {
    g.fillStyle = GUILD_COLORS[w.guild]!;
    g.beginPath();
    g.arc(rect.x + (w.x + 0.5) * k, rect.y + (w.y + 0.5) * k, Math.max(2, k * 0.7), 0, Math.PI * 2);
    g.fill();
  }
  for (const p of st.snap.players) {
    g.fillStyle = p.id === st.me ? "#fff" : GUILD_COLORS[p.guild]!;
    g.fillRect(rect.x + p.x * k, rect.y + p.y * k, Math.max(2, k), Math.max(2, k));
  }
  // Run 10: the patch ahead of the bow, which a phone held sideways cannot otherwise see.
  if (st.ship) {
    const r = SHIP.patch.size / 2, px = rect.x + (b.center.x + 0.5) * k, py = rect.y + (b.center.y - SHIP_DECK.hl - st.ship.lead - r + 0.5) * k;
    g.fillStyle = "#000";
    g.strokeStyle = "#8fa6d8";
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(px, py, Math.max(3, r * k), 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // Where the camera looks.
  g.strokeStyle = "rgba(255,255,255,0.8)";
  g.lineWidth = 1;
  g.beginPath();
  g.arc(rect.x + cam.cx * k, rect.y + cam.cy * k, 3, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

// ------------------------------------------------------------------ helpers

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fract(n: number) {
  return n - Math.floor(n);
}

function approach(v: number, to: number, rate: number, dt: number) {
  return v + (to - v) * (1 - Math.exp(-rate * dt));
}

function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function jitter(geo: THREE.BufferGeometry, amount: number) {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const seen = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let d = seen.get(key);
    if (!d) {
      d = [(Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount];
      seen.set(key, d);
    }
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  geo.computeVertexNormals();
}
