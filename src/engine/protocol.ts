// Messages between the browser and a room. JSON over one WebSocket per player.

import type { FilmId } from "./film.js";
import type { StillCue } from "./stills.js";
import type { HeavyView } from "./heavy.js";
import type { Action, GameSnapshot, Guild } from "./game.js";
import type { ItemSettings, UseItem } from "./powerups.js";
import type { HarvestOrder } from "./harvest.js";

export const FLAMES = ["amber", "rose", "jade", "frost", "ember", "pearl"] as const;
export type Flame = (typeof FLAMES)[number];
export const FLAME_COLORS: Record<Flame, string> = {
  amber: "#ffc94a",
  rose: "#ff7aa8",
  jade: "#5fe0a0",
  frost: "#8fd8ff",
  ember: "#ff6a3a",
  pearl: "#f4f0ff",
};

export interface LobbyPlayer {
  id: number;
  name: string;
  guild: Guild;
  flame: Flame;
  /** The skin they wear (engine/skins.ts), when it isn't the guild robe. */
  skin?: string;
  connected: boolean;
  bot: boolean;
  /** For a bot: its level, and whether it plays as a team with its guild. */
  botLevel?: BotLevelName;
  coop?: boolean;
  /** The shrine this player votes for in the lobby (people only). */
  vote?: string;
  /** People only, while the round waits to start (phase "loading"): what this player is still doing. */
  wait?: WaitState;
}

/** loading: their map isn't built yet. pending: it is, but they haven't pressed Ready. ready: nothing left to do. */
export type WaitState = "loading" | "pending" | "ready";

/**
 * How long the round waits before someone can start it without the missing players: the host after 15 s, and
 * after a minute anybody who is ready (the host may be the one who's missing). In ticks of the room's clock.
 */
export const START_ANYWAY = { host: 25, anyone: 100 } as const;

export type BotLevelName = "easy" | "medium" | "hard";

/** loading: the round is set up, and waits for every player to load the map and, when more than one person plays, to press Ready. */
export type Phase = "lobby" | "loading" | "countdown" | "playing" | "results";

/** A guild's seats in an ordinary round. */
export const SEATS_PER_GUILD = 4;
/**
 * How many lamplighters a guild takes. Four, but Dark Harvest is built for bigger guilds: 8 a guild with two
 * guilds and 5 with three, so about sixteen on the field however the guilds are counted (Ladi, 20 Dec 2026).
 */
export function seatsPerGuild(mode: MatchMode, teams: number): number {
  return mode !== "harvest" ? SEATS_PER_GUILD : teams === 2 ? 8 : teams === 3 ? 5 : SEATS_PER_GUILD;
}

export interface RoomView {
  code: string;
  phase: Phase;
  host: number | null;
  shrine: string;
  /** Teams this round: 2, 3 or 4. With 3 or 4 the round is played on the four-way island. */
  teams: number;
  /** How many lamplighters a guild takes on the shrine that leads (see seatsPerGuild). */
  seats: number;
  /** On a map that's redrawn each round (Thornwood Maze): the seed of this round's maze. */
  seed?: number;
  /** Power-ups on the field (the multiplayer demo): on whenever tokenRate isn't Never. */
  powerups: boolean;
  /** How often tokens appear: an index into TOKEN_RATES, 0 (Never) up to the last, a token every 5 s. */
  tokenRate: number;
  /** The item screen: item frequencies, multicast odds and slots. */
  items: ItemSettings;
  /** Match type: a timed round (most light when time runs out) or a race to a score. */
  match: MatchSettings;
  players: LobbyPlayer[];
  countdown: number;
  /** While loading: this round waits for every player to press Ready too. Only a round with one person in it doesn't. */
  readyCheck?: boolean;
  /** While loading: who may start the round without the players it's waiting for, once it has waited a while. */
  startAnyway?: "host" | "anyone";
  lastScores: number[] | null;
  /** Ticks in this round, when it isn't the usual length (a story movement). */
  roundTicks?: number;
  /** Set in a story run: what the story layer shows. */
  story?: StoryView;
  /** The guild that won the last round (Last light: the last one lit), or null for a tie. */
  lastWinner: number | null;
}

/** A line of a story run, shown as a caption with the speaker's name. */
export interface StoryLine {
  who: string;
  text: string;
  /**
   * How it's shown. "talk": a dialog box with a portrait, at the bells, when play is stopped.
   * Otherwise it's a bark during play: by the wisp `wisp`, by Hesta's ring (`ring`), or in a
   * small chip in the corner.
   */
  talk?: boolean;
  wisp?: number;
  ring?: boolean;
  /** A bark over this player (the speaker herself, in run 2). */
  player?: number;
  /** The portrait's mood, e.g. "smug"; left out, it's picked from the line (engine/moods.ts). */
  mood?: string;
  /** A reaction still shown with it (engine/stills.ts): the line is its caption, with no bubble. A line with no text is the picture alone. */
  still?: StillCue;
  /** Shown but not voiced (Nell and Sefa in Granny's game, Ladi 25 Nov). */
  quiet?: boolean;
  /** Its words are the story thread's draft, not yet approved by Ladi: shown with a small "draft" mark (Part 2's camp walk). */
  draft?: boolean;
  /** A thought, not said aloud: a thought bubble over its player, never voiced (Rook in run 7, Ladi 25 Nov). */
  thought?: boolean;
  /** A thought said aloud all the same, in the speaker's voice, where it has a clip (Rook's in Part 2, Ladi 30 Nov). */
  aloud?: boolean;
  /** Its voice may start while another is still speaking (Nell and Sefa's "Granny!" as Hesta lands). */
  over?: boolean;
}

/** One cell of an optional run's strip: a label over `of` pips with `n` lit, in a tone, and a small badge beside it (e.g. "x2"). */
export interface OptCell {
  label: string;
  n: number;
  of: number;
  tone: "us" | "her" | "chalk" | "water";
  badge?: string;
  /** Pips in groups of this many, with a gap between groups (Kes's strings of three). */
  group?: number;
  /** A bar instead of pips: how full it is, 0 to 1 (the light that is left). */
  bar?: number;
  /** The bar keeps the cell's own colour all the way down, with no warning at the last (run 10's distance home). */
  steady?: boolean;
  /** A notch across the bar at this share (0 to 1); below it the bar is dimmed (run 10: where the lamp keeps pace with the patch). */
  mark?: number;
  /** A tide mark instead of pips: how high the water stands (0 to 1), whether the tide is in, how much of this tide is left (1 to 0), and whether it is about to turn. */
  tide?: { level: number; in: boolean; share: number; soon: boolean };
  /** A tug of war instead of plain pips (the offspring fight): `mine` lit on its side from the left, `bank` lit on the brazier's side from the right, `loose` dim in the middle, the rest unlit. */
  tug?: { mine: number; loose: number; bank: number; /** The boy's light, as a marker counted in from the brazier's end: the brazier is brighter than him once its pips pass it. */ fen?: number };
}

/**
 * The one cue for every spot that needs the shard or lantern shown (the gameplay thread's shard-cue brief, 1 Jan [D], after Ladi:
 * "Places that require a shard show need some kind of affordance like we did with the warm lights in the open walk after run 4").
 * A dim warm glow means light does something here: lights asleep within sight of him, rings on the spots that need light
 * (`wait` dim and breathing, `near` faster once what they need is close, `met` bright and steady), and the lantern's button
 * pulsing while opening it would do something.
 */
export interface LightCue {
  asleep: { x: number; y: number }[];
  rings: { x: number; y: number; r: number; state: "wait" | "near" | "met" }[];
  button?: true;
}

export interface StoryView {
  /** The run's name, e.g. "The Grand Kindling". */
  run: string;
  /** Story panels up (engine/panels.ts): which set, and `n` counting each showing, so the client answers the right one. Play waits. */
  panels?: { id: import("./panels.js").PanelsId; n: number };
  /** Which movement (0, 1, 2) and its title. */
  movement: number;
  title: string;
  /** The tile Hesta's ring marks, if any. */
  ring: { x: number; y: number } | null;
  /** A wisp picked out for Rook: one the crew left him (Hesta), or the one Lumi is calling. */
  mark: { wisp: number; who: string } | null;
  /** Kes's island's score (scripted). */
  kes: number;
  /** The other score in the HUD, if any: Kes's island in run 1, Rook in run 2's last round. */
  rival?: { name: string; short: string; score: number } | null;
  /** Shown in place of the clock, e.g. "Pulls left: 4". */
  note?: string;
  /** The player can call a partner to a tile (run 2), or send one (run 4). */
  canCall?: boolean;
  /** Who a call goes to, when it's someone to send (run 4: "Lumi"); left out, it's run 2's call to Rook. */
  callWho?: string;
  /** Run 4's Steps: the pool the next wave will come up on, shimmering until it does. */
  shimmer?: { x: number; y: number }[];
  /** Where a wisp pulled by two heads: the point halfway between them. */
  halfway?: { x: number; y: number } | null;
  /** The tile the partner was last called to, while he's on his way or standing there. */
  called?: { x: number; y: number } | null;
  /**
   * The optional runs of Part 1 (gameplay/optional-runs-prototype-brief.md). `strip`: what the top
   * of the screen shows for the whole run, cell by cell. `caption`: lines held on the screen (the
   * goal at the start, and any line that names the choice). The rest are marks a run draws on the
   * board. O1, Granny's rematch: `eye` (the wisp she is looking at), `goal` (where she has moved
   * the goal to: `live` once it has moved, with ticks left of `of`), `nap` (she dozes), `wall` (the
   * chalked best, and the score now). `record` comes with the end: the best to keep, whether it
   * was beaten, and how many times the run has been played.
   */
  opt?: {
    id: string;
    strip: OptCell[];
    caption?: { who: string; text: string }[];
    eye?: { wisp: number; from: number };
    goal?: { x: number; y: number; r: number; live: boolean; left: number; of: number };
    nap?: { who: number; left: number; of: number };
    /** Granny's rematch: the wall's best before this one, the score now, and the times the children have reached four. */
    wall?: { best: number; now: number; hers: number; fours?: number };
    record?: { id: string; best: number; won: boolean; count: number; fours?: number };
    /** No pushing in this run: the button that changes pull to push is not shown. */
    noPush?: boolean;
    /** The Cove (optional run 2): the tide (how high the water stands over the flats, 0 to 1, and whether it is in), how far the pull reaches now, how much light is left (1 to 0), and the wisps left on wet stone. */
    tide?: { level: number; in: boolean; left: number; of: number; n: number };
    reach?: number;
    light?: number;
    stranded?: number[];
    /** The Cove: each tide pool (its middle, in tiles) and how many wisps are in it now. */
    pools?: { x: number; y: number; n: number }[];
    /** Kite Fell (optional run 3c): the mark by each vane (its tile and how near counts), how many wisps are on the wind toward it, and who is standing at it. */
    vanes?: { x: number; y: number; r: number; n: number; you?: boolean; her?: boolean }[];
    /** Tidepool Steps (optional run 3b): how high the water stands over each step's strips, 0 (stone) to 1, by step (0 the court, unused). */
    terraces?: number[];
    /** Moss Hollow (optional run 3a): the moss over each covered wisp (its tile from the brazier, the strokes left in it and what it began with, and its patch), and the last stroke (where, and on which tick). */
    moss?: { x: number; y: number; hp: number; of: number; patch: number }[];
    chip?: { x: number; y: number; tick: number; by: "rook" | "lumi" };
    /** Meters on the ground at people's feet (the offspring fight: Solenne's light, and the boy's in run 4): the tile, how full (0 to 1), the mark needed for what comes next (0 to 1), and whose colour. */
    /** Where to tap on the offspring's back (run 4): its back held with the shard out, `live` when a tap would strike or pull. */
    hit?: { x: number; y: number; live: boolean };
    /** The hunt: its eye's cone on the ground while the eye turns: its middle (tiles), facing (radians), half-width (degrees), its front edge and how far the cone reaches from its middle (tiles), and how far the eye has turned (0 to 1). */
    cone?: { x: number; y: number; face: number; deg: number; near: number; far: number; k: number };
    /** Where it will land (the offspring fight, run 4, through her wind-up): the middle and its half-width, tiles. */
    land?: { x: number; y: number; r: number };
    /** A mark on the ground where to stand (the offspring fight, round 1 of run 4). */
    stand?: { x: number; y: number };
    feet?: { x: number; y: number; f: number; mark?: number; tone: "her" | "fen"; /** It flashes (her hold nearly spent, while he is taught to cover the shard). */ flash?: boolean; /** Her charge waits (run 4, while it is away after its jump): the share of the wait still to go. */ paused?: number }[];
  };
  /**
   * Part 2, runs 3 and 4, the offspring fight (gameplay/part2/runs3-4-fight-brief.md). `run`: 3 or
   * 4. `part`: the opening pull, play, her flare between the runs, or the kill (all its light in
   * the brazier). `it`: the offspring, in tiles (fractional), its facing (radians, 0 east, y south),
   * what it is after, how much light is inside it (0 to 10), whether her blast holds it, how open
   * the wound is (0 to 1), and the tick it was last knocked back. `her`: Solenne, her light (0 to
   * `full`), how bright she looks, what she is doing and the ticks of it left, and her last shove,
   * blast or save. `fen`: the boy and his light. `shard`: run 4, whether it is uncovered and how
   * bright it is. `banked`: wisps in the brazier. `cycle`: run 4's blast cycle. `catches`: times it
   * has had Rook. `down`: ticks Rook is still down. `pulling`: ticks left of a pull from the wound.
   */
  fight?: {
    run: 3 | 4;
    part: "open" | "play" | "flare" | "kill";
    tick: number;
    /** His pull's reach now, when it isn't the usual (OFFSPRING.reach set); the client's reach square and tap check follow it. */
    reach?: number;
    it: { x: number; y: number; face: number; after: "her" | "fen" | "wisp" | "brazier" | "shard" | null; to?: { x: number; y: number }; inside: number; held: boolean; wound: number; knocked?: number; eating?: boolean; /** Run 4, the dark: no light shows its body (draw nothing of it but its eye and cone). */ hidden?: true; /** It crawls (the wound open) or limps (hurt, after its jump). */ crawl?: true; /** Its back glows where to strike: 1 held with the shard out, 2 and he is behind it (a tap strikes). */ strike?: 1 | 2; /** A leap to her, drawn by her flare: from, to, the tick it left and how many ticks it takes. */ leap?: { from: { x: number; y: number }; to: { x: number; y: number }; t0: number; ticks: number } };
    her: { x: number; y: number; light: number; full: number; glow: number; doing: "rest" | "windup" | "hold"; left: number; of: number; flash?: { kind: "shove" | "blast" | "save" | "flare"; tick: number }; /** Run 4 (the lunge trial): it is on her, feeding on her light; or her light is out and she is down. */ fed?: true; down?: true };
    /** Run 4 (the lunge trial): it gathers itself to leap at her; it goes on tick `go`, after `of` ticks of tell. */
    lunge?: { go: number; of: number; to: { x: number; y: number } };
    fen: { x: number; y: number; light: number };
    /** Run 3's hood trial (OFFSPRING.hood): his hood off now; the tick it came off, and the tick Rook put it back up. */
    hood?: { off: boolean; at?: number; up?: number; /** The room is paused for the slip's pictures ("show"), or in its quiet ticks after them. */ slip?: "show" | "quiet" };
    shard?: { shown: boolean; glow: number; of: number };
    banked: number;
    wisps: number;
    /** Loose wisps still asleep (he has not pulled them): it can't see them. */
    asleep: number[];
    cycle: number;
    catches: number;
    down: number;
    /** He was just thrown (a knockdown): from where to where, on which tick, and for how many ticks he is down. */
    thrown?: { from: { x: number; y: number }; to: { x: number; y: number }; tick: number; ticks: number };
    /** After the kill (OFFSPRING.after): Lumi's lantern where it lies in the dark, and the two offspring far off once they show (from `tick`). */
    after?: { lantern: { x: number; y: number; dark: true }; far?: { tick: number; at: { x: number; y: number }[] } };
    /** Run 4 lost to the boy: it feeds on him from tick `t0` for `ticks`, then the card. */
    drain?: { t0: number; ticks: number };
    /** Solenne's save: the tick, where it was and where it was knocked to, where she stood, and the tick its daze ends. */
    save?: { tick: number; from: { x: number; y: number }; to: { x: number; y: number }; sol: { x: number; y: number }; until: number };
    pulling: number;
    /** Run 4's teaching (OFFSPRING.teach): the hint bubble to show now, and round 1's mark where to stand. */
    /** The hunt (OFFSPRING.hunt, .eye): its eye turning, ticks left of `of`, its cone either side of its facing (degrees) and how far it reaches (tiles from its front edge); the fire shut while it sits on it; light flung out of the wound lately, from its back to where it fell. */
    /** Run 4, the hunt: its eye turning (`left` of `of` ticks), then (left 0) its gaze holding, `gaze` of `hold` ticks left. */
    eye?: { left: number; of: number; cone: number; r: number; gaze?: number; hold?: number };
    /** Run 4, the dark: the pools of light (their edge is where it starts to show), where it is to be heard from, and whether her light fills the yard. */
    dark?: { pools: { k: "rook" | "shard" | "fire" | "wisp" | "her" | "fen"; x: number; y: number; r: number }[]; hear: { d: number; dx: number; dy: number }; flood?: true };
    shut?: boolean;
    /** Run 4, after its jump: untouchable for `left` of `of` ticks (her charge waits as long); `ward` the tick a tap on it was turned aside. */
    safe?: { left: number; of: number; ward?: number };
    /** Run 4, the jump: it fled hurt from `from` to `to`, leaving tick `t0` for `ticks`, and stays away `away` ticks after. */
    bolt?: { from: { x: number; y: number }; to: { x: number; y: number }; t0: number; ticks: number; away: number };
    /** The kill: from which tick, for how many, its light tearing out of it and it coming apart (OFFSPRING.death). */
    dying?: { t0: number; ticks: number };
    /** Run 4's hand-off: the shard in the air from her to him (board tiles), from tick `t0` for `ticks`, `up` tiles high at the top. */
    toss?: { from: { x: number; y: number }; to: { x: number; y: number }; t0: number; ticks: number; up: number };
    flung?: { id: number; from: { x: number; y: number }; to: { x: number; y: number }; tick: number }[];
    teach?: { hint?: "show" | "strike" | "pull" | "cover" | "lure" | "loose" | "far" | "home" | "eye"; /** Run 4 again after a loss: the short hints. */ retry?: boolean; stand?: { x: number; y: number } };
  };
  /** At the end: how bright the sky got (0 to 1, run 1 only), a summary, and the closing lines. */
  end?: { banked: number; kes: number; sky?: number; summary?: string; lines: StoryLine[]; /** No result screen: the page cuts to black and goes on (run 10). */ cut?: boolean };
  /**
   * Run 10, the ship home: the tick of the run and its fixed length; how far ahead of the bow the
   * patch is (tiles); the sea's light (0 night, 1 first light); how far home has come in over the
   * top of the screen (0 to 1, the last seconds); whether the bell from home is tolling; ticks the
   * lamp has guttered (the patch out of sight, before it starts again); and ticks since he went
   * over the rail.
   */
  ship?: { tick: number; ticks: number; lead: number; light: number; home: number; /** The bell from home rings on this tick. */ bell: boolean; /** How far his pull reaches in this run (tiles), and how far from the lamp the farthest lane is: from the band along a rail he reaches out to it. */ reach: number; far: number; gutter?: number; over?: number; /** Wisps the wind has just taken off the stern, or a bank has torn off his line (then with the row): the column (tiles from the lamp) and the tick. */ lost?: { x: number; y?: number; tick: number }[]; /** The lamp's fire (0 to 1), which is the ship's speed; absent when speed is not the difficulty. */ fire?: number; /** The cloud bank there is now: its side (-1 port, 1 starboard), the row its front has reached, its length and its speed in tiles a tick. */ bank?: { side: number; front: number; len: number; speed: number }; /** The big wisps (worth more), and the ones a bank is over now, by id. */ big?: number[]; hid?: number[]; /** The wisp on his line now. */ line?: number; /** What went into the lamp on this tick, in points (a small wisp is 1, a big one 3). */ fed?: number };
  /**
   * Runs 6 and 7, the night the island goes down. `part`: run 6, its scripted bottom, the three
   * stills, run 7, the hold after the last bank, the picture of the island clear of the cloud, and
   * the village gathering after. `cloud`: where the cloud's edge is in run 6, tiles from the
   * brazier. `lurch`: how many times the ground has lurched (down in run 6, up in run 7).
   * `fire`, `great` (the shrine's alarm bell), `bell` (Lumi's hand bell): which sounds are still going. `blind`: the cloud is over Rook and he sees no
   * wisp. `orange`: lit from above. `still`: which picture is held. `lift`: banks in run 7, each
   * lifting the island, of `lifts` to fill the fire; `cloudGone`: the lifts that clear the wall.
   */
  dying?: {
    part: "six" | "bottom" | "stills" | "seven" | "lifted" | "risen" | "after";
    strike: { x: number; y: number; r: number };
    cloud?: number;
    lurch?: number;
    fire?: boolean;
    bell?: boolean;
    great?: boolean;
    blind?: boolean;
    orange?: boolean;
    still?: number;
    /** Ticks the picture on screen is held for, so it can fade in and out over them. */
    stillTicks?: number;
    /** The village is drawn at the island's edge (a switch; off by default). */
    crowd?: boolean;
    /** The comet falling on the map: ticks since it was first seen. */
    comet?: number;
    lift?: number;
    lifts?: number;
    faltered?: boolean;
    hesta?: number;
  };
  /** Run 8, the Sieve: who the keeper is (a player who stands and watches), and which wells are about to have a wisp over them. Nothing is counted on screen. */
  sieve?: { keeper: number; /** How much of the supply has come (0 to 1): the morning's colour drains with it. */ drain?: number; /** The first fall: the tile to look down at, while nothing moves. */ look?: { x: number; y: number }; /** Wells (by their place in the shrine's list) where a wisp is about to appear: the air over them shimmers. */ warn?: number[]; /** The first pull: the rings closing in (`wind`), then everything holding (`hold`), with ticks left; the wisps that jumped, from where and toward which well; the wisp torn off his staff; the staged wisp to look at first; and which take it is. */ pull?: { phase: "wind" | "hold" | "tug" | "after"; left: number; /** The tug: the wisp it drags off his staff, and whether he is still holding it. */ tugged?: number; held?: boolean; moved: { id: number; x: number; y: number; well: number }[]; torn?: number; focus?: { x: number; y: number }; loud?: boolean } };
  /**
   * Run 9, the rescue: who Kes is; each boat's lamp (banks in it, of `perBoat`) and how many boats
   * have lifted; how far the cloud's edge is from the slip; the dark patch while it is about (its
   * middle in tiles, its step a tick, its half-width, ticks of warning left, which crossing, and
   * whether it drags); players whose glow is dark under it; and, once the last lamp is full, the
   * ticks since the boat lifted (-1 before it has) and who went aboard.
   */
  rescue?: {
    kes: number; boats: number[]; perBoat: number; lifted: number; cloud: number;
    /** Busy Kes: the tile she keeps her face to while standing, and whether she is waving the people aboard. */
    kesLook?: { x: number; y: number; wave?: boolean };
    /** The docked boat's lamp (the bank): its tile, how near a wisp must come, and whether it is dark just now (the patch over it, or no boat docked). */
    lamp?: { x: number; y: number; take: number; dark?: boolean; gutter?: number; went?: number; /** The patch is sitting on the boat. */ sat?: boolean; /** Ticks since it moved off a boat it sat on (for a while after). */ cold?: number; /** Bait: the lamp is not ready for its next wisp: ticks left of how many, and how many wait in its light. */ sip?: { left: number; of: number; n: number } };
    /** Banks still wanted, the cloud's edge at the start and where it ends the run (tiles from the slip). */
    left?: number; from?: number; reach?: number;
    /** Bait's safety net: wisps of Kes's that she keeps at the stones (hers, not his to pull). */
    kept?: number[];
    /** Kes's drop, the ring of stones: its tile and size. */
    drop?: { x: number; y: number; r: number };
    /** Wisps the lamp has just taken: where each flew in from. */
    flew?: { x: number; y: number; tick: number }[];
    /** The lamp has just flared (the tick): a pip more. */
    flare?: number;
    /** Lines held on the screen: the goal at the start, and any line that must land. */
    caption?: string[];
    /** The full-screen still that stops play, while it is up. */
    hold?: { id: string; left: number; of: number; line: string };
    /** A crossing being told (the patch on a clock): ticks until it sets out, of how many, and which crossing. */
    tell?: { left: number; of: number; n: number; /** Bait: what it would go for if it set out now (tile, how bright, and what it is). */ to?: { x: number; y: number; n: number; kind: "heap" | "string" | "lamp" | "none" } };
    patch?: { x: number; y: number; dx: number; dy: number; r: number; warn: number; n: number; drag?: boolean; /** React: the size it is swelling to. Sitting still at the end. */ big?: number; sit?: boolean }; dark?: number[]; /** Wisps it has covered, not seen again; and where each went out (tiles) and on which tick. */ taken?: number[]; outs?: { x: number; y: number; tick: number }[]; ending?: number; aboard?: number[];
  };
  /** The free walk on the pond: no score, people can be tapped, and Lumi's lantern lies by the water. */
  /** kitchen: how many times Rook has gone in his door this walk (from walk 2); a rise opens the kitchen still. */
  /**
   * Part 2's camp walk (server/camp.ts): the goal once it shows, the things to tap (tiles, and how high to
   * aim on them), the nightshades at the light's edge, who faces where while they stand, and done once the
   * last tap is made (the page goes on).
   */
  /** Part 2's run 1, the dark run: banks of how many, the lit circle (tiles), his warmth of three, whether he stands in the dark, the nightshades (board tiles, and whether each has hold of him), the nearest one (tiles), the last snuff and mark lost (ticks), the dark closing over him (tick), how many rounds lost, where the lantern lies, and the end (the lamps' places as they come; done hands on). */
  /**
   * Part 2's runs 5 and 6, the wayside fires (server/wayside.ts; drawn with run 1's dark and nightshades): the glass (ticks
   * left of how many), the dusk's half-width and the road it shrinks to, the shard (open or covered), his pool and pull
   * reach, the fire's own circle, a loose light's glow, the lights asleep in the dark, who faces where, the one warning
   * (tick) and the bell over the last stretch, why the round went, the debug menu's see-through, and where he stands.
   */
  wayside?: HeavyView & { /** The camp after the run is on (CAMPS), and whose names have been said in it. */ camp?: { fen?: true; her?: true }; run: 5 | 6; left: number; of: number; half: number; road: { at: number; amp: number; turns: number }; rim: number; shard: { shown: boolean; glow: number; of: number }; pool: number; reach: number; fire: number; glow: number; asleep: number[]; looks: { id: number; x: number; y: number }[]; warned?: number; bell: { last: number; every: number }; why?: "glass" | "warmth" | "rook" | "fen" | "hide"; see?: true; me: { x: number; y: number };
    /** Run 6: the culvert's dark zones (tiles from the brazier; the dusk's half-width is -1 then), where the offspring was heard (tick, board tile), the offspring (board tiles; what it is after: a wisp's id, rook, fen or brazier), the light the boy carries, and her save (tick). */
    zones?: [number, number, number, number][]; heard?: { tick: number; x: number; y: number }; /** Rook thrown clear from under the offspring (run 3's knockdown): board tiles, the tick, and the ticks he is down. */ thrown?: { from: { x: number; y: number }; to: { x: number; y: number }; tick: number; ticks: number }; it?: { x: number; y: number; face: number; size: number; after: string | null; eating?: true }; carry?: number; saved?: number;
    /** What the two at the fire are doing, for their clips (sit; run 6's stand, sunpull, glove, stare, reach), and her one pull over the water: the light she has, while it flies. */
    acts?: { id: number; act: string }[]; sun?: { by: number; wisp: number; all?: number[] };
    /** Run 5: Fen's pot, set before him as he faces this tile (the brazier's): 0 cold, 1 steaming, 2 bubbling. */
    /** `fuel`: the banks so far as a share of the run's (the plume grows with it). */
    pot?: { x: number; y: number; state: 0 | 1 | 2; fuel: number };
    /** Run 6, v5: her warning (the camera nudges to her), the tell (tick), the hide, the tears in its back of `of`, the last tear (where), its bolt, and her holding its eye (the round lost). */
    v5?: { nudge?: { x: number; y: number; tick: number }; tell?: number; hide?: { x: number; y: number }; tears: number; of: number; /** Where to strike (run 4's ring on its back): 1 the shard is out and he is in reach but not behind it, 2 a tap on its back strikes now. */ ring?: 1 | 2; torn?: { tick: number; x: number; y: number }; /** `?r6=pull`: the drink's first light, from the fire (x, y) into it, on this tick. */ sip?: { tick: number; x: number; y: number }; bolt?: number; eye?: number; /** With `eye`: its gaze caught him (the hit shows at once). */ caught?: true; /** Its eye on him (run 4's, RUN6.eye): its turn left, and once turned its gaze. */ stare?: { left: number; of: number; cone: number; r: number; gaze?: number; hold?: number }; /** Its leap (RUN6.leap): gathering, the tick it goes after `of` ticks of tell; and the leap under way. */ gather?: { go: number; of: number }; leap?: { from: { x: number; y: number }; to: { x: number; y: number }; t0: number; ticks: number } } };
  /**
   * The dark with pools of light (Part 2's border run and the wreck city's runs; sent beside `run1`, which carries the
   * nightshades and his warmth): dark lies over everything but the pools (board tiles, radius in tiles; 16 at most).
   * `sky`: the scene's light, as a share of the theme's day (0.5 if unset).
   */
  dusk?: {
    pools: { x: number; y: number; r: number }[];
    sky?: number;
    /** Who is out of every pool and not seen (the open walk: she and the boy walk dark). */
    gone?: number[];
    /** Bodies down on one knee (the open walk's rescue). */
    kneel?: number[];
    /** An offspring on the dark board (the open walk's yard): drawn with run 6's model. */
    it?: { x: number; y: number; face: number; size: number; eating?: true; /** Its eye on him: turned this far (0 to 1); `gaze` while it holds. */ eye?: number; gaze?: true };
    /** The open walk's full meter: its offspring (each keeps its `slot`, a body on the page, while it lives), and how many bodies to make at the start (`herdOf`). */
    herd?: { slot: number; x: number; y: number; face: number; size: number; eating?: true; /** How much of its meal of a loose light is left (0..1) while it eats one (engine/meal.ts), drawn as it runs down. */ meal?: number; eye?: number; gaze?: true }[];
    herdOf?: number;
  };
  /**
   * Part 2, the open walk from the yard to run 5 (server/roadwalk.ts; a rough version on a plain board): his shard, the
   * furthest site reached, who faces where, the losses so far, and the end (she has turned to him at the cold fire; `done`: on).
   */
  /**
   * Part 3, the ranking house by day (server/house.ts; a rough): the day's step, the glass's gauge while he has it (`call` while
   * the lesson climbs), each shutter (open or shut, and the way through it), the hall's and the stair's doors, lights in the store and
   * sent out over the city, the people he has met, caught (the beat before he is back in his place), the drill bell's tick, the end.
   */
  /** Part 3, the night's third fight: the crossing (server/crossing.ts; a rough). */
  crossing?: import("../server/crossing.js").CrossingView;
  streetNight?: import("../server/street-night.js").StreetNightView;
  pickers?: import("../server/pickers.js").PickersView;
  hunters?: import("../server/hunters.js").HuntersView;
  /** Part 3's Bazaar (server/bazaar.ts): the purse, the places heard of, the stall game, the voices. */
  bazaar?: import("../server/bazaar.js").BazaarView;
  /** Part 3's town, the streets that join it (server/town.ts): thresholds, the cart, the Fixer's row, the gate, the covered way. */
  town?: import("../server/town.js").TownView;
  edge?: import("../server/edge.js").EdgeView;
  /** The shared light cue (LightCue), where a place draws it. */
  cue?: LightCue;
  halls?: import("../server/halls.js").HallsView;
  fallen?: import("../server/fallen.js").FallenView;
  house?: { step: import("../server/house.js").HouseStep; /** No name tag over these (the ranked, a crowd). */ untagged: number[]; gauge?: { needle: number; low: number; top: number; call?: true }; shutters: { x: number; y: number; open: boolean; axis: "x" | "y" }[]; doors: { x: number; y: number; open: boolean }[]; /** The keepers' lit lamps (where he is seen). */ lamps: { x: number; y: number }[]; stored: number; out: number; met: string[]; caught?: true; bell?: number; end?: { at: number; done?: true };
    /** The night (server/house-night.ts): the fight's part, the marks over the outer lamps (0 to 1), the lens shut, the lever held (0 to 1), the lights asleep in the hall (wisp ids: drawn low), his lantern (the page's shard button), seconds the two are away (D), his followers (E), tries, and why the last was lost while it fades. */
    night?: { part: import("../server/house-night.js").NightPart; marks: number; lensShut?: true; lever?: number; asleep: number[]; shard: { shown: boolean }; away?: number; follow?: { of: number; through: number }; tries: number; lost?: import("../server/house-night.js").NightLoss } };
  roadwalk?: { /** What he makes out in the dark (ROADWALK.see): the box's half-size, the staff's real reach, and the lights asleep inside it (drawn dim). */ see?: { box: number; reach: number; asleep: { x: number; y: number }[] }; shard: { shown: boolean; /** The tick an offspring drank its light (R.herd): empty for the rest of the stretch. */ sapped?: number }; /** The trail's finds (ROADWALK.trail, TRAIL ids): lit now (shown), taken (kept on the device too), and the sights he has seen lit. */ trail?: { lit: string[]; found: string[]; seen: string[] }; /** The easter egg (R.egg): the shard's charge, the water frozen and the hedges standing (board tiles), the frosted and ember lights (wisp ids), the old brazier lit. */ egg?: { charge?: { elem: "frost" | "fire"; uses: number }; /** A stone is filling the open shard: how far, 0 to 1, and the stone's tile. */ charging?: { elem: "frost" | "fire"; k: number; x: number; y: number }; rime: [number, number][]; hedges: [number, number][]; frosted: number[]; ember: number[]; lit?: true; /** The round at the old brazier: lights banked, the bar to beat, seconds left, how it ended. */ round?: { score: number; bar: number; left: number; end?: "pass" | "fail" }; /** Lights in the fire for the fight. */ fire?: number; /** The fight (server/roadwalk-fight.ts): the two bodies, their bars, and how it ended. */ fight?: import("../server/roadwalk-fight.js").FightView; /** The carved stone on the ground (after the win, once she has pointed it out), and that he has it. */ prize?: { x: number; y: number }; found?: true }; /** The attention meter, 0 to 1 (absent when the meter is off). */ attention?: number; /** His warmth, 0 to 1: the dark is cold. */ warmth?: number; /** The tick the cold's hint was given (once a play). */ coldHint?: number; /** The rescue at no warmth, while it plays: `film`, the film up in place of the in-engine scene (engine/film.ts), while the room waits for it. */ rescue?: { film: FilmId | null }; site: number; looks: { id: number; x: number; y: number }[]; tries: number; end?: { at: number; done?: true } };
  /**
   * Part 2's border run (server/border.ts; sent beside `run1` and `dusk`): each post down the road (board tiles: where
   * its lamp hangs, its lit radius, 0 unlit, its banks of how many, `small` the scripted tiny flame), the newest lit
   * post (-1 before the first), Fen's player id and his last spark (the tick it left his hand, from where, to which
   * post, ticks in the air), banks over the whole road and the work song's stage, who faces where, and the end
   * (the tick the last lamp filled; `look` once Fen has turned to look back; done hands on). `walk`: the walk down
   * the lit road afterwards (no lights, no warmth), ended by the yard's apron. The fork (v3): the posts of both
   * branches are in `lamps`, the ones of the branch not taken unlit; `branch` once he has picked (0 west, 1 east),
   * `fork` while the fork lamp is full and Fen waits for him to.
   */
  border?: { walk?: true; lamps: { x: number; y: number; r: number; fed: number; of: number; small?: true }[]; at: number; fork?: true; /** While the choice is his: the open posts. */ open?: number[]; /** Coin on the floor in sight (board tiles), `got` once picked up; and every coin found, by its dead end's post. */ coins: { id: string; x: number; y: number; got?: true }[]; found: string[]; fen: number; spark?: { tick: number; x: number; y: number; post: number; ticks: number }; banks: number; song: number; looks: { id: number; x: number; y: number }[]; tries: number; end?: { at: number; look?: number; done?: true } };
  /** Part 2, runs 7 to 9: the wreck city (engine/city.ts CityView), beside `run1` and `dusk`. */
  city?: import("./city.js").CityView;
  /** Part 3's beacon quest (server/beacon.ts): the shard, his warmth, the fire, the ring's path, the road's posts, a loss, and what the night reads once he has left it. */
  beacon?: {
    shard: { shown: boolean; /** The tick an offspring drank its light (server/herd.ts): shut, and greyed, until he is back. */ sapped?: number };
    warmth: number;
    /** The road's meter (Ladi's lantern rule), shown on the road; and once full, that something is coming (`out`, it has come). */
    attention?: number;
    coming?: { out: boolean };
    fire: { glow: number; level: "low" | "steady" | "high"; of: number; steady: number; high: number; flare?: true };
    /** `next`: while the fire flares, where the ring (and the line where they notice a light) will be once the flare ends. */
    ring: { x: number; y: number; r: number; next?: number };
    post: { x: number; y: number };
    posts: { x: number; y: number; lit: boolean }[];
    feeds: number;
    fed?: true;
    hint?: number;
    lost?: "knocked" | "caught" | "out" | "cold" | "seen";
    left?: { glow: number; level: "low" | "steady" | "high"; posts: boolean[] };
    end?: { at: number; done?: true };
    /** `back`: one that has eaten, walking back to the ring: its way (board tiles), drawn on the ground as the ring's path is. */
    hungry: { slot: number; state: string; eye?: number; gaze?: true; back?: { x0: number; y0: number; x1: number; y1: number } }[];
  };
  run1?: { banks: number; of: number; lit: number; warmth: number; of3: number; dark: boolean; shades: { id: number; x: number; y: number; on: boolean; /** A bedroll's own, fading in light: how far, 0 to 1. */ fade?: number }[]; near: number; snuffed?: { tick: number; x: number; y: number }; brushed?: { tick: number; x: number; y: number }; marked?: number; closing?: number; tries: number; lantern?: { x: number; y: number }; end?: { at: number; lamps?: { x: number; y: number }[]; /** The scene on the board (RUN1.end.scene): who faces where, and who has no name tag. */ looks?: { id: number; x: number; y: number }[]; untagged?: number[]; done?: true } };
  /** Part 2's run 2: banks that counted of how many, where warm is, the last crew light to fizz past warm (tick and board tile), who faces where, and how it ends (ticks: when it filled, the lines ran, the bars lit, both had him; done hands on). */
  /** Part 2's first flashback, the trial (server/trial.ts): her banks, the chalked rows, the glass (ticks left of how many), how many times it has been turned over, the tick the bell rang, and done (hands on). */
  trial?: { filled: number; rows: number[]; her: number; need: number; left: number; of: number; turned: number; bell?: number; turning?: true; done?: true };
  run2?: { filled: number; of: number; warm: number; fizz?: { tick: number; x: number; y: number }; looks?: { id: number; x: number; y: number }[]; /** The nightshades past the yard's walls (board tiles), and the tick they leave (RUN2.shades). */ shades?: { x: number; y: number }[]; shadesGo?: number; end?: { at: number; lines?: number; lit?: number; held?: number; done?: true }; /** Its two scenes on the board (engine/run2-scene.ts): the walk in before it, and the offspring's coming after it. */ scene?: import("./run2-scene.js").Run2SceneView };
  /** Part 2's arrival at the wreck city (server/arrival.ts): who faces whom, the coin counted from one hand to another (tick it starts, the two players), and done (hands on). */
  arrival?: { looks: { id: number; x: number; y: number }[]; coin?: { tick: number; from: number; to: number }; /** Who has gone indoors or off up the street: not drawn, no tag. */ gone?: number[]; /** The Fixer has said who he is: until then his tag reads "???". */ named?: true; done?: true };
  /** Part 2's hub, the Fixer's place between the city's jobs (server/hub.ts): the visit; where the Fixer stands (`live` while standing at him would open the list); who faces where; the list (the camp walk's question box, a row a question); who is out of the room (not drawn, no tag); `held` while a scene has his controls; the coin counted from one hand to another (as the arrival's); the questions asked so far (kept by the page between visits); and done (hands on). */
  hub?: { /** A filmed scene is up, and the room waits for it (engine/film.ts). */ film?: FilmId; visit: 1 | 2 | 3 | 4; fixer: { x: number; y: number; live?: true }; looks: { id: number; x: number; y: number }[]; ask?: { text: string; choices: string[]; no: string }; gone?: number[]; held?: true; coin?: { tick: number; from: number; to: number }; asked: string[]; /** The street door is open (engine/street.ts): its inside tile, to tap. */ door?: { x: number; y: number }; goal?: string; /** He has stepped out onto the street. */ out?: true; done?: true };
  /** Part 2, the Fixer's street (server/street.ts): the walk out of the hub. `door`: the step at the Fixer's door, to tap to go back in. */
  /** Part 3's lowgrounds city as a rough walk (server/citywalk.ts): where he is in city tiles, the window's corner, the district he is in, his pace. */
  citywalk?: { at: { x: number; y: number }; origin: { x: number; y: number }; district: string | null; pace: number };
  street?: { visit: 2 | 3; door: { x: number; y: number }; people: { id: number; x: number; y: number }[]; looks: { id: number; x: number; y: number }[]; goal: string; /** Who has gone indoors: not drawn, no tag. */ gone?: number[]; done?: true; /** The third night, a tap on Dounia after the first game: what he may pick (answered with "answer"). */ ask?: { text: string; choices: string[]; no: string };
    /** The third night's ball (server/street-lamp.ts): lying `at` someone's feet, or in the air from `from` to `to` over ticks `t0` to `t1`, by way of `via` in the game (where it crosses his row; `stop`: he catches it there). Board tiles. */
    ball?: { at?: { x: number; y: number }; /** Lying at someone's feet: which side of them along the lane (1 south, -1 north, 0 none). */ toward?: number; from?: { x: number; y: number }; to?: { x: number; y: number }; via?: { x: number; y: number }; t0?: number; t1?: number; stop?: true };
    /** Monkey in the middle (engine/monkey.ts) while it is played, along the lane: the round, catches, his row's squares (the board x of square 0, the west one, the rest counting east; its board y; how many), who kicks and how (`south`: the kicker faces south), the ticks to the kick once both have stopped, and the squares it crossed on. */
    game?: { round: number; rounds: number; caught: number; of: number; x0: number; y: number; cols: number; kicker: number; kick: "straight" | "late" | "early"; /** A curve's side as the kicker sees it. */ side?: "left" | "right"; south: boolean; soon?: number; cross?: number[]; /** The column he has been sent to and is not yet on. */ want?: number };
    /** The next kick, while one is coming: whose, and the tick the ball leaves their foot (their kick clip is timed to it). */
    kick?: { by: number; at: number };
    /** The last game's end, for a few ticks; the story coin won. */
    ended?: "won" | "missed";
    coin?: true;
  };
  /** Part 2's day walk between runs 5 and 6 (server/daywalk.ts): the stretch, the things to tap (`live` while a tap would still answer), the shapes standing (board tiles; `h` their height against a grown one), the cold at the sign (0 to 1), who faces where, `eye` while the view should hold him and the two coming to him at the sign (its middle and how many tiles it must show), `held` while the sign's scene has his controls, `after` once that scene is over and he has moved on, and done (hands on). */
  daywalk?: { n: 1 | 2 | 3 | 4; things: { id: string; kind: string; x: number; y: number; h: number; live?: true }[]; shapes: { x: number; y: number; h: number }[]; cold: number; looks: { id: number; x: number; y: number }[]; eye?: { x: number; y: number; span: number }; held?: true; after?: true; done?: true };
  camp?: { /** A filmed scene is up, and the room waits for it (engine/film.ts). */ film?: FilmId; goal?: string; /** His place by the fire, while the goal sends him there: the ground is marked. */ seat?: { x: number; y: number }; /** The question at his place, before he sits. */ ask?: { text: string; choices: string[]; no: string }; done?: true; taps: { x: number; y: number; h: number }[]; shades: { x: number; y: number; near: boolean }[]; looks?: { id: number; x: number; y: number }[];
    /** How far Rook stands from the cook's fire and the nearest nightshade (tiles), for the loops. */
    hear?: { fire: number; shade: number };
    /** The tick of the last tap that doesn't add up, for the music. */
    wrong?: number;
    /** The tick the lamp hand played her squeezebox (a second tap on her, once a night). */
    squeeze?: number;
    /** Lumi's lantern on the first night (CAMP.toss): in somebody's hand (`by`), thrown from them to `to` from tick `t0` over `ticks`, or back on Rook's hip. */
    lantern?: { by?: number; to?: number; t0?: number; ticks?: number; hip?: true };
    /** A pose somebody holds while they stand (the boy asleep by the cart: the cast's sitting clip). */
    /** What each is doing where they are. `top`: sitting, the top of the seat under them (engine/camp.ts SEAT_TOPS). `off`: drawn this many tiles from where they stand (Rook on the keg beside him). */
    acts?: { id: number; act: string; top?: number; off?: [number, number] }[];
    /** The walk in: he is being walked up the road and through the gate, and has no controls yet. */
    entering?: true;
    /** A picture held over the walk (the lantern in the lantern man's hand): which, the tick it came up, and for how long (s). */
    still?: { slot: string; tick: number; hold: number };
    /**
     * The second night (server/night2.ts): `pics` the tick its two pictures are to come up (the page says when they are
     * over), `quiet` the tick the tune stopped, `bar` where the gate's bar lies across the gateway while it is barred
     * (board tiles), `opened` the tick it came off.
     */
    night2?: { pics?: number; quiet?: number; bar?: { x: number; y: number }; opened?: number };
    /**
     * The day passing into dusk (server/day.ts): by day until `dusk`, the tick the light began to drop; `lit` are the
     * camp's lamps lit so far (their places in CAMP_LIGHTS), `by` who lights them, and `spark` the newest one lit.
     */
    day?: { /** The dawn it opens on (DAY.dawn); `go` once the last nightshades are thinning away. */ dawn?: { go?: true }; /** The afternoon going by (DAY.lapse): the tick it began. */ lapse?: number; /** The lamp hand means her poles (DayLine.poles): they show up while she says it. */ poles?: true; dusk?: number; lit: number[]; by: number; spark?: { tick: number; lamp: number } };
    /** Part 2's teaser after the end (server/teaser.ts): which of the camp's lights are out (CAMP_LIGHTS' places), whether the fire is, and whether the picture has gone black. */
    /** Both leaves of the gate stand open (night 1: they come in two abreast). Left out, only the west one does. */
    gateWide?: true;
    teaser?: { out: number[]; fire?: true; black?: true; /** The last picture is up, over the black. */ still?: true; /** Outrider has stopped tossing the lantern and holds it. */ held?: true; /** Outrider has begun to speak (the strip of him with the lantern comes in with it). */ said?: true } };
  pond?: { lantern: { x: number; y: number }; leaving?: boolean; walk?: number; light?: "afternoon" | "morning" | "sunset" | "night" | "dusk"; looks?: { id: number; x: number; y: number }[]; kitchen?: number;
    /** Part 1's chain: the walk's last tap was made, and the page goes on. */
    done?: boolean;
    /** An optional run asked for in the walk (counted, so each ask opens it once). */
    optional?: { id: string; n: number };
    /** Who to talk to next, shown on screen (Ladi, 25 Nov). */
    goal?: string;
    /** A tap that would start a run asks first (Ladi, 25 Nov): the question and its two buttons. */
    ask?: { text: string; choices: string[]; no: string } };
}

/** timed: most points when time runs out. score: first to a target. bonfire: hold the moving ring. lastlight: keep your flame burning. */
export type MatchMode = "timed" | "score" | "bonfire" | "lastlight" | "harvest";
export const MATCH_MODES: readonly MatchMode[] = ["timed", "score", "bonfire", "lastlight", "harvest"];
export interface MatchSettings {
  mode: MatchMode;
  /** Timed: the round's length, 60 to 300 seconds in steps of 30. Bonfire: 120 to 480. */
  seconds: number;
  /** Score: first guild to this many points, 5 to 50 in steps of 5. */
  target: number;
  /** Golden wisp: now and then a golden wisp worth 5 appears. Works with every type. */
  golden: boolean;
  /** Dark Harvest: each mask comes off by itself after its own time. On by default. */
  maskTimer?: boolean;
  /** Bramble Mere: seconds in the ice for whoever is caught in the dark, 5 to 60 in steps of 5. */
  iceSeconds?: number;
  /** Set when the leading shrine is built for one match type and has overridden the host's pick: that shrine's id. */
  modeSetBy?: string;
}
export const MATCH_SECONDS = { min: 60, max: 300, step: 30 } as const;
/** Bonfire runs longer: 3 to 20 minutes. A shrine may ask for a longer shortest round (see bonfireRange). */
export const BONFIRE_SECONDS = { min: 180, max: 1200, step: 30 } as const;
/** The lengths a match type can be set to. */
/** Dark Harvest: 3 to 15 minutes, and 6 unless the host says otherwise. */
export const HARVEST_SECONDS = { min: 180, max: 900, step: 30, start: 540 } as const;
export const secondsRange = (mode: MatchMode) => (mode === "bonfire" ? BONFIRE_SECONDS : mode === "harvest" ? HARVEST_SECONDS : MATCH_SECONDS);
export const MATCH_TARGET = { min: 5, max: 50, step: 5 } as const;
/** A race to a score still stops at this many seconds, and the highest score wins. */
export const SCORE_CAP_SECONDS = 600;

export type ClientMsg =
  | { t: "hello"; name: string; token?: string; loads?: boolean; skin?: string }
  /** The map is built and its models are in: this player no longer holds up the round. */
  | { t: "loaded" }
  /** Ready to play, or not after all. */
  | { t: "ready"; on: boolean }
  /** Start without the players still missing (see START_ANYWAY). */
  | { t: "startAnyway" }
  | { t: "guild"; guild: Guild }
  | { t: "flame"; flame: Flame }
  /** Wear a skin, or the guild robe again with none (lobby only). */
  | { t: "skin"; skin?: string }
  | { t: "shrine"; shrine: string }
  /** Anyone in the lobby votes for a shrine; the round is played on the one with the most votes. */
  | { t: "vote"; shrine: string }
  | { t: "teams"; teams: number }
  | { t: "powerups"; on: boolean }
  | { t: "tokenRate"; rate: number }
  /** The item screen: the random power-ups that can turn up. */
  | { t: "items"; items: Partial<ItemSettings> }
  | { t: "match"; mode?: MatchMode; seconds?: number; target?: number; golden?: boolean; maskTimer?: boolean; iceSeconds?: number }
  | { t: "bot"; guild: Guild; level?: "easy" | "medium" | "hard"; hard?: boolean; remove?: boolean }
  | { t: "botset"; id: number; level?: BotLevelName; coop?: boolean }
  | { t: "start" }
  | { t: "act"; action?: Action; toggleRun?: boolean; toggleMode?: boolean; use?: UseItem; hv?: HarvestOrder }
  | { t: "lobby" }
  /** Story run 9: go on from the full-screen still. A filmed scene (engine/film.ts): it is over, or (`live`) it could not be shown. */
  | { t: "on"; live?: true }
  /** Story panels shown (StoryView.panels.n), or skipped (`seen`: shown before in this sitting). */
  | { t: "panels"; done: number; seen?: boolean }
  /** Story run 2: call the partner to a tile. */
  | { t: "call"; x: number; y: number }
  /** Part 2, run 4: show or hide the shard, or pull a wisp out of the offspring's wound. */
  | { t: "fight"; shard?: boolean; /** The open walk: let go of the stone's charge the shard holds. */ drop?: boolean; pull?: boolean; /** A tap on its back: a strike from behind with the shard out, or a pull with the wound open. */ hit?: boolean; /** Run 3: the hood-slip pictures are done (`seen`: they were skipped, seen before in this sitting). */ slipDone?: boolean; seen?: boolean }
  /** A walk: the answer to its "Play ...?" question. */
  | { t: "answer"; yes: boolean; pick?: number }
  /** Part 2, run 9: turn him where he stands, to a way (`x`, `y`: -1, 0 or 1) or one of the eight ways round (`turn` 1 clockwise, -1 the other). */
  | { t: "aim"; x?: number; y?: number; turn?: number }
  /** Part 3, the ranking house by day: he calls the glass's reading. */
  | { t: "house"; call?: true }
  | { t: "ping"; at: number };

export type ServerMsg =
  | { t: "welcome"; you: number; token: string }
  | { t: "room"; room: RoomView }
  | { t: "tick"; snap: GameSnapshot; tickMs: number; bots?: BotDebug[] }
  /** Story runs: lines said on this tick. */
  | { t: "say"; lines: StoryLine[] }
  | { t: "error"; message: string }
  | { t: "pong"; at: number };

/** A bot's state for the debug overlay. */
export interface BotDebug {
  id: number;
  name: string;
  guild: number;
  level: string;
  role: string;
  half?: string;
  home?: string;
  team?: string;
  intent: string;
}
