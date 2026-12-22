// Messages between the browser and a room. JSON over one WebSocket per player.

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
  /** The guild that won the last round (Last light: the last one lit), or null for a tie. */
  lastWinner: number | null;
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
  | { t: "hello"; name: string; token?: string; loads?: boolean }
  /** The map is built and its models are in: this player no longer holds up the round. */
  | { t: "loaded" }
  /** Ready to play, or not after all. */
  | { t: "ready"; on: boolean }
  /** Start without the players still missing (see START_ANYWAY). */
  | { t: "startAnyway" }
  | { t: "guild"; guild: Guild }
  | { t: "flame"; flame: Flame }
  | { t: "shrine"; shrine: string }
  /** Anyone in the lobby votes for a shrine; the round is played on the one with the most votes. */
  | { t: "vote"; shrine: string }
  | { t: "teams"; teams: number }
  | { t: "powerups"; on: boolean }
  | { t: "tokenRate"; rate: number }
  /** The item screen: the random power-ups that can turn up. */
  | { t: "items"; items: Partial<ItemSettings> }
  | { t: "match"; mode?: MatchMode; seconds?: number; target?: number; golden?: boolean; maskTimer?: boolean }
  | { t: "bot"; guild: Guild; level?: "easy" | "medium" | "hard"; hard?: boolean; remove?: boolean }
  | { t: "botset"; id: number; level?: BotLevelName; coop?: boolean }
  | { t: "start" }
  | { t: "act"; action?: Action; toggleRun?: boolean; toggleMode?: boolean; use?: UseItem; hv?: HarvestOrder }
  | { t: "lobby" }
  | { t: "ping"; at: number };

export type ServerMsg =
  | { t: "welcome"; you: number; token: string }
  | { t: "room"; room: RoomView }
  | { t: "tick"; snap: GameSnapshot; tickMs: number; bots?: BotDebug[] }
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
