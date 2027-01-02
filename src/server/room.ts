// One room: a lobby, then rounds. The room owns the authoritative Game and runs its clock.
// It knows nothing about the transport: the Node server and the Cloudflare Durable Object
// both hand it a `send` function per connection and feed it parsed messages.

import { ICE_BLOCK } from "../engine/shadeKids.js";
import { BOT_LEVELS, botCommand, botTraces, type BotStyle } from "../engine/bot.js";
import { COUNTDOWN_TICKS, Game, MAX_TEAMS, TICK_MS, type Action, type Guild } from "../engine/game.js";
import { SHRINE_DEFS, inLobby, reshuffles, shrineById, shrineFor } from "../engine/maps.js";
import { MASK_KINDS, type HarvestOrder, type MaskKind } from "../engine/harvest.js";
import { skinById } from "../engine/skins.js";
import { POWER_KINDS, TOKEN_RATES, cleanItems, defaultItems, multicastWeights, type ItemSettings, type UseItem } from "../engine/powerups.js";
import { FLAMES, HARVEST_SECONDS, MATCH_MODES, MATCH_TARGET, SCORE_CAP_SECONDS, SEATS_PER_GUILD, START_ANYWAY, seatsPerGuild, secondsRange, type WaitState, type MatchMode, type MatchSettings, type ClientMsg, type Flame, type LobbyPlayer, type BotLevelName, type Phase, type RoomView, type ServerMsg } from "../engine/protocol.js";

/** A guild's seats in an ordinary round. Dark Harvest takes more: see seatsPerGuild. */
export const MAX_PER_GUILD = SEATS_PER_GUILD;
const NAME_MAX = 16;

export interface Clock {
  every(ms: number, fn: () => void): () => void;
}

/** Story mode's pause (the inventory, client/inventory.ts): while it is set, no room on the real clock ticks. */
let clockHeld = false;
export function holdClocks(on: boolean) {
  clockHeld = on;
}

export const realClock: Clock = {
  every(ms, fn) {
    const h = setInterval(() => clockHeld || fn(), ms);
    return () => clearInterval(h);
  },
};

interface Seat extends Omit<LobbyPlayer, "bot"> {
  token: string;
  send: ((m: ServerMsg) => void) | null;
  bot: BotStyle | null;
  /** Its client says when the map is loaded (hello.loads). One that doesn't, such as a tab left open on an older build, never holds up a round. */
  loads: boolean;
  /** This round's map is loaded, and Ready is pressed. Both are cleared as a round is set up. */
  loaded: boolean;
  ready: boolean;
}

/** A bot's play style from its level and co-op setting. */
function botStyle(level: BotLevelName, coop: boolean): BotStyle {
  return { ...BOT_LEVELS[level], coop };
}

// The first eight are the usual ones. The rest are for a big Dark Harvest lobby, so that sixteen seats needn't hold two bots of one name.
const BOT_NAMES = ["Wick", "Ember", "Moth", "Cinder", "Glim", "Soot", "Tallow", "Flint", "Tinder", "Taper", "Ash", "Gleam", "Coal", "Spark", "Sconce", "Smoke"];
const BOT_FIRST = 8;

export class Room {
  private seats: Seat[] = [];
  private nextId = 1;
  private phase: Phase = "lobby";
  private host: number | null = null;
  private shrine = SHRINE_DEFS[0]!.id;
  private countdown = 0;
  /** Ticks spent waiting for players to load, this round. */
  private waited = 0;
  /** This round waits for every Ready. Settled as it is set up: whoever plays alone, with bots or without, isn't asked. */
  private readyCheck = false;
  private game: Game | null = null;
  private stop: (() => void) | null = null;
  private teams = 2;
  /** Power-ups on the field: on by default, a token every 20 s, and golden wisps with them. */
  /** How often power-up tokens appear (index into TOKEN_RATES); 0, Never, means power-ups are off. */
  private tokenRate = TOKEN_RATES.findIndex((r) => r.seconds === 20);
  /** The item screen: how often each power-up turns up, the multicast odds and the slots. */
  private items: ItemSettings = defaultItems();
  /** Timed, 2 minutes, by default (the original round); a score race defaults to first to 20. */
  private match: MatchSettings = { mode: "timed", seconds: 120, target: 20, golden: true, maskTimer: true, iceSeconds: ICE_BLOCK.seconds };
  /** Has the host picked a round length? Until then a big Bonfire shrine sets its own. */
  private lengthSet = false;

  /** The round's length as it will be played: the host's pick, kept inside what the match type allows, or the shrine's own Bonfire length. */
  private range() {
    // A shrine can set its own Bonfire lengths (Thornwood Maze starts at 6 minutes).
    const own = this.mode() === "bonfire" ? shrineFor(this.leading(), this.teams).bonfireRange : undefined;
    return own ? { min: own[0], max: own[1], step: 30 } : secondsRange(this.mode());
  }

  private seconds(): number {
    const r = this.range();
    const own = this.mode() === "bonfire" && !this.lengthSet ? shrineFor(this.leading(), this.teams).bonfireSeconds : undefined;
    const harvest = this.mode() === "harvest" && !this.lengthSet ? HARVEST_SECONDS.start : undefined;
    return Math.min(r.max, Math.max(r.min, own ?? harvest ?? this.match.seconds));
  }
  /** Power-ups are on with any rate but Never and at least one item switched on. */
  private get powerups() {
    return this.tokenRate > 0 && POWER_KINDS.some((k) => this.items.weights[k] > 0);
  }
  private lastScores: number[] | null = null;
  private lastWinner: number | null = null;

  constructor(
    readonly code: string,
    private clock: Clock = realClock,
    private seed: () => number = () => Math.floor(Math.random() * 2 ** 31),
    private makeToken: () => string = () => Math.random().toString(36).slice(2) + Date.now().toString(36),
  ) {}

  get empty() {
    return this.seats.every((s) => !s.connected || s.bot);
  }

  /** A new connection. Returns the handlers the transport calls. */
  connect(send: (m: ServerMsg) => void) {
    let seat: Seat | null = null;
    return {
      message: (raw: string) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(raw) as ClientMsg;
        } catch {
          return;
        }
        if (!msg || typeof msg !== "object") return;
        if (msg.t === "ping") return send({ t: "pong", at: Number(msg.at) || 0 });
        if (msg.t === "hello") {
          seat = this.hello(msg, send);
          return;
        }
        if (seat) this.handle(seat, msg);
      },
      close: () => {
        // A player who has already come back on a new connection keeps their seat when the old one closes late.
        if (!seat || seat.send !== send) return;
        seat.connected = false;
        seat.send = null;
        if (this.phase === "lobby") this.seats = this.seats.filter((s) => s !== seat);
        this.fixHost();
        // Whoever drops out no longer holds up the start.
        if (!this.startIfReady()) this.broadcastRoom();
        if (this.empty) this.endClock();
      },
    };
  }

  private hello(msg: Extract<ClientMsg, { t: "hello" }>, send: (m: ServerMsg) => void): Seat | null {
    const name = cleanName(msg.name);
    let seat = msg.token ? this.seats.find((s) => s.token === msg.token) : undefined;
    if (seat) {
      // Reconnect: take the seat back.
      seat.send = send;
      seat.connected = true;
      if (name) seat.name = name;
      // It may be a fresh page, with the map to load again. A Ready already pressed still stands.
      seat.loads = !!msg.loads;
      seat.loaded = false;
      // The clock stops when the last person drops out: the round picks up again where it stopped, with them.
      if (!this.stop && this.game && this.phase !== "lobby" && this.phase !== "results") this.runClock();
    } else {
      if (this.phase !== "lobby") {
        send({ t: "error", message: "A round is in progress. Try again when it ends." });
        return null;
      }
      const counts = this.guildCounts();
      const guild = this.smallestGuild();
      if (counts[guild]! >= this.cap()) {
        send({ t: "error", message: `This room is full (${this.cap()} per guild).` });
        return null;
      }
      seat = {
        id: this.nextId++,
        name: name || `Lamplighter ${this.nextId - 1}`,
        guild,
        flame: FLAMES[(this.nextId - 2) % FLAMES.length]!,
        connected: true,
        token: this.makeToken(),
        send,
        bot: null,
        loads: !!msg.loads,
        loaded: false,
        ready: false,
        // (What a player has earned is kept in their own browser, so a skin is taken on their word. It is looks only.)
        skin: skinById(msg.skin)?.id,
      };
      this.seats.push(seat);
    }
    this.fixHost();
    send({ t: "welcome", you: seat.id, token: seat.token });
    this.broadcastRoom();
    if (this.game) send({ t: "tick", snap: this.game.snapshotFor(seat.id), tickMs: TICK_MS });
    return seat;
  }

  private handle(seat: Seat, msg: ClientMsg) {
    switch (msg.t) {
      case "guild":
        if (this.phase !== "lobby" || !this.validGuild(msg.guild)) return;
        if (this.guildCounts()[msg.guild]! >= this.cap() && seat.guild !== msg.guild) return;
        seat.guild = msg.guild;
        return this.broadcastRoom();
      case "flame":
        if (!FLAMES.includes(msg.flame as Flame)) return;
        seat.flame = msg.flame;
        return this.broadcastRoom();
      case "skin":
        if (this.phase !== "lobby") return;
        seat.skin = skinById(msg.skin)?.id;
        return this.broadcastRoom();
      case "shrine":
        if (seat.id !== this.host || this.phase !== "lobby") return;
        this.shrine = shrineById(String(msg.shrine)).id;
        return this.broadcastRoom();
      case "vote": {
        if (this.phase !== "lobby") return;
        const s = shrineById(String(msg.shrine));
        if (s.id !== msg.shrine) return;
        seat.vote = s.id;
        return this.broadcastRoom();
      }
      case "teams": {
        if (seat.id !== this.host || this.phase !== "lobby") return;
        const n = Number(msg.teams);
        if (!Number.isInteger(n) || n < 2 || n > MAX_TEAMS) return;
        this.teams = n;
        // Anyone on a team that's gone moves to the smallest team left (bots that don't fit go).
        for (const s of [...this.seats]) {
          if (s.guild < n) continue;
          const g = this.smallestGuild();
          if (this.guildCounts()[g]! >= this.cap()) {
            if (s.bot) this.seats = this.seats.filter((o) => o !== s);
            else s.guild = g;
          } else s.guild = g;
        }
        // And a guild may take fewer now (Dark Harvest: 8 with two guilds, 5 with three, 4 with four).
        this.settleBots();
        return this.broadcastRoom();
      }
      case "powerups":
        if (seat.id !== this.host || this.phase !== "lobby") return;
        this.tokenRate = msg.on ? TOKEN_RATES.length - 1 : 0;
        return this.broadcastRoom();
      case "match": {
        if (seat.id !== this.host || this.phase !== "lobby") return;
        const steps = (v: unknown, r: { min: number; max: number; step: number }) =>
          typeof v === "number" && Number.isInteger(v) && v >= r.min && v <= r.max && (v - r.min) % r.step === 0;
        // Dark Harvest is never picked by hand: its own map sets it while that map leads.
        if (msg.mode && msg.mode !== "harvest" && MATCH_MODES.includes(msg.mode)) this.match.mode = msg.mode;
        if (typeof msg.golden === "boolean") this.match.golden = msg.golden;
        if (typeof msg.maskTimer === "boolean") this.match.maskTimer = msg.maskTimer;
        if (steps(msg.iceSeconds, ICE_BLOCK.range)) this.match.iceSeconds = msg.iceSeconds!;
        if (steps(msg.seconds, this.range())) {
          this.match.seconds = msg.seconds!;
          this.lengthSet = true;
        }
        if (steps(msg.target, MATCH_TARGET)) this.match.target = msg.target!;
        return this.broadcastRoom();
      }
      case "items": {
        if (seat.id !== this.host || this.phase !== "lobby") return;
        this.items = cleanItems(msg.items, this.items);
        return this.broadcastRoom();
      }
      case "tokenRate":
        if (seat.id !== this.host || this.phase !== "lobby") return;
        if (!Number.isInteger(msg.rate) || msg.rate < 0 || msg.rate >= TOKEN_RATES.length) return;
        this.tokenRate = msg.rate;
        return this.broadcastRoom();
      case "bot": {
        if (seat.id !== this.host || this.phase !== "lobby") return;
        if (!this.validGuild(msg.guild)) return;
        const g = msg.guild;
        if (msg.remove) {
          const bots = this.seats.filter((s) => s.bot && s.guild === g);
          const last = bots[bots.length - 1];
          if (last) this.seats = this.seats.filter((s) => s !== last);
        } else {
          const level = msg.level && msg.level in BOT_LEVELS ? msg.level : msg.hard ? "hard" : "medium";
          this.addBot(g, level);
        }
        return this.broadcastRoom();
      }
      case "botset": {
        if (seat.id !== this.host || this.phase !== "lobby") return;
        const b = this.seats.find((s) => s.id === msg.id && s.bot);
        if (!b) return;
        if (msg.level && msg.level in BOT_LEVELS) {
          // A new level brings that level's usual co-op setting, unless one is given too.
          if (msg.coop === undefined && b.botLevel !== msg.level) b.coop = msg.level === "hard";
          b.botLevel = msg.level;
        }
        if (msg.coop !== undefined) b.coop = !!msg.coop;
        b.bot = botStyle(b.botLevel ?? "medium", !!b.coop);
        return this.broadcastRoom();
      }
      case "start":
        if (seat.id !== this.host || this.phase !== "lobby") return;
        return this.setUpRound();
      case "loaded":
        if (this.phase !== "loading" || seat.loaded) return;
        seat.loaded = true;
        if (!this.startIfReady()) this.broadcastRoom();
        return;
      case "ready":
        if (this.phase !== "loading" || !this.readyCheck || !seat.loaded) return;
        seat.ready = !!msg.on;
        if (!this.startIfReady()) this.broadcastRoom();
        return;
      case "startAnyway": {
        if (this.phase !== "loading") return;
        const who = this.startAnyway();
        if (seat.id === this.host ? !who : who !== "anyone" || this.waitState(seat) !== "ready") return;
        return this.startCountdown();
      }
      case "lobby":
        if (seat.id !== this.host || this.phase !== "results") return;
        this.phase = "lobby";
        this.game = null;
        this.seats = this.seats.filter((s) => s.connected || s.bot);
        return this.broadcastRoom();
      case "act": {
        if (!this.game || this.phase !== "playing") return;
        const action = cleanAction(msg.action, this.game.wisps.length, this.game.board.width, this.game.board.height);
        const use = cleanUse(msg.use, this.game.board.width, this.game.board.height);
        const hv = this.game.braziers.length ? cleanHarvest(msg.hv, this.game.wisps.length, this.game.board.width, this.game.board.height) : undefined;
        this.game.command(seat.id, { action, toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode, use, hv });
        return;
      }
    }
  }

  /** Adds a computer lamplighter to a guild, if there's room. Hard bots co-op by default. */
  addBot(guild: Guild, level: BotLevelName | BotStyle = "medium", coop?: boolean) {
    // Older callers pass a style: keep it as it is.
    const named = typeof level === "string" ? level : (Object.entries(BOT_LEVELS).find(([, v]) => v === level)?.[0] as BotLevelName | undefined);
    const co = coop ?? named === "hard";
    const style = typeof level === "string" ? botStyle(level, co) : level;
    if (!this.validGuild(guild) || this.guildCounts()[guild]! >= this.cap()) return;
    const id = this.nextId++;
    // Its usual name, or when another bot here has it, the first name nobody has.
    const taken = new Set(this.seats.map((s) => s.name)), named2 = (n: string) => `${n} (bot)`;
    const usual = BOT_NAMES[id % BOT_FIRST]!;
    const name = taken.has(named2(usual)) ? (BOT_NAMES.find((n) => !taken.has(named2(n))) ?? usual) : usual;
    this.seats.push({
      id,
      name: named2(name),
      guild,
      flame: FLAMES[id % FLAMES.length]!,
      connected: true,
      token: "",
      send: null,
      bot: style,
      botLevel: named,
      coop: style.coop ?? co,
      loads: false,
      loaded: false,
      ready: false,
    });
  }

  /**
   * The match type as it will be played. It is the host's pick, unless the leading shrine is built
   * for one type only (the featured Bonfire maps): then that shrine sets it for as long as it leads,
   * and the host's own pick comes back when another shrine takes the lead.
   */
  private mode(): MatchMode {
    const modes = shrineById(this.leading()).modes;
    return modes.includes(this.match.mode) ? this.match.mode : modes[0]!;
  }

  /**
   * The shrine the room will play: the one with the most votes from people here. A tie goes to
   * the host's vote, then to the shrine already picked; with no votes, the host's pick stands.
   *
   * Votes are only counted in the lobby. From the countdown to the end of the results the room is on
   * the shrine the round started with, whoever has dropped out since: a vote stops counting when its
   * player disconnects, and the map, its match type and its length must not change under a round.
   */
  private leading(): string {
    if (this.phase !== "lobby") return this.shrine;
    // A vote counts for any shrine that seats this many guilds, whatever the host's match type:
    // a shrine built for one type sets the type while it leads (see mode()).
    const fits = (id: string) => shrineById(id).maxGuilds >= this.teams;
    // (A vote doesn't count for a map that is off the lobby's list: an old map whose new version seats this room.
    // The host's own pick still stands, which is how story mode and tests reach an old map.)
    const listed = (id: string) => fits(id) && inLobby(id, this.teams);
    const own = (id: string) => fits(id) && shrineById(id).modes.includes(this.match.mode);
    const fallback = own(this.shrine) ? this.shrine : (SHRINE_DEFS.find((d) => own(d.id))?.id ?? this.shrine);
    const count = new Map<string, number>();
    for (const s of this.seats) if (s.vote && listed(s.vote) && s.connected && !s.bot) count.set(s.vote, (count.get(s.vote) ?? 0) + 1);
    if (!count.size) return fallback;
    const top = Math.max(...count.values());
    const tied = [...count].filter(([, n]) => n === top).map(([id]) => id);
    const hostVote = this.seats.find((s) => s.id === this.host)?.vote;
    if (hostVote && tied.includes(hostVote)) return hostVote;
    if (tied.includes(fallback)) return fallback;
    return tied[0]!;
  }

  /** How many lamplighters a guild takes: on the shrine that leads, with this many guilds. */
  private cap() {
    return seatsPerGuild(this.mode(), this.teams);
  }

  /**
   * A guild can hold more than its seats when the seats have dropped since people sat down: another shrine took
   * the lead, or the guilds were recounted. Its bots over the count move to the guild with most room, or go when
   * there is none. People are never moved: they choose their own guild.
   */
  private settleBots() {
    const cap = this.cap();
    for (let g = 0; g < this.teams; g++) {
      while (this.guildCounts()[g]! > cap) {
        const last = this.seats.filter((s) => s.bot && s.guild === g).at(-1);
        if (!last) break;
        const to = this.smallestGuild();
        if (this.guildCounts()[to]! < cap) last.guild = to;
        else this.seats = this.seats.filter((s) => s !== last);
      }
    }
  }

  /** The host starts the round: the game is made and shown to everyone, and then waits for them to load it. */
  private setUpRound() {
    // Nothing is trimmed while the lobby is still choosing (a vote can swing back). It is settled here, at the start.
    this.settleBots();
    const cap = this.cap(), most = Math.max(...this.guildCounts());
    if (most > cap) {
      this.broadcastRoom();
      this.seats.find((s) => s.id === this.host)?.send?.({ t: "error", message: `${shrineById(this.leading()).name} seats ${cap} a guild, and one guild has ${most}. Move some to another guild, or add a guild.` });
      return;
    }
    const connected = this.seats.filter((s) => s.connected);
    if (connected.length === 0) return;
    this.game = new Game(
      // A maze map is redrawn for every round.
      shrineFor((this.shrine = this.leading()), this.teams, (this.mazeSeed = reshuffles(this.shrine) ? 1 + (this.seed() % 2147483646) : 0)),
      connected.map((s) => ({ id: s.id, guild: s.guild, name: s.name })),
      this.seed(),
      undefined,
      {
        powerups: this.powerups,
        tokenGap: TOKEN_RATES[this.tokenRate]!.gap,
        weights: this.items.weights,
        multicast: multicastWeights(this.items.multicast),
        slots: this.items.slots || undefined,
        doubles: this.items.doubles,
        roundTicks: Math.round((((this.mode() === "timed" || this.mode() === "bonfire" || this.mode() === "harvest") ? this.seconds() : SCORE_CAP_SECONDS) * 1000) / TICK_MS),
        target: this.mode() === "score" ? this.match.target : undefined,
        bonfire: this.mode() === "bonfire",
        harvest: this.mode() === "harvest",
        lastLight: this.mode() === "lastlight",
        golden: this.match.golden,
        maskTimer: this.match.maskTimer !== false,
        iceSeconds: this.match.iceSeconds,
      },
    );
    for (const s of this.seats) s.loaded = s.ready = false;
    this.waited = 0;
    this.readyCheck = connected.filter((s) => !s.bot).length > 1;
    this.countdown = COUNTDOWN_TICKS;
    this.phase = "loading";
    if (!this.startIfReady()) this.broadcastRoom();
    this.broadcastTick();
    this.runClock();
  }

  /** What a player is still doing while the round waits. */
  private waitState(s: Seat): WaitState {
    if (!s.loads) return "ready";
    return !s.loaded ? "loading" : this.readyCheck && !s.ready ? "pending" : "ready";
  }

  /** Starts the countdown once nobody who's here is still loading or pending. True if it did. */
  private startIfReady(): boolean {
    if (this.phase !== "loading" || this.empty) return false;
    if (this.seats.some((s) => !s.bot && s.connected && this.waitState(s) !== "ready")) return false;
    this.startCountdown();
    return true;
  }

  /** Who may start without the missing players by now: nobody at first, then the host, then anyone who's ready. */
  private startAnyway(): RoomView["startAnyway"] {
    if (this.phase !== "loading") return undefined;
    return this.waited >= START_ANYWAY.anyone ? "anyone" : this.waited >= START_ANYWAY.host ? "host" : undefined;
  }

  private startCountdown() {
    this.phase = "countdown";
    this.countdown = COUNTDOWN_TICKS;
    this.broadcastRoom();
  }

  private runClock() {
    this.endClock();
    this.stop = this.clock.every(TICK_MS, () => this.onTick());
  }

  /** One clock tick. Public so tests can drive it. */
  onTick() {
    if (this.phase === "loading") {
      const was = this.startAnyway();
      this.waited++;
      if (this.startAnyway() !== was) this.broadcastRoom();
      return;
    }
    if (this.phase === "countdown") {
      this.countdown--;
      if (this.countdown <= 0) this.phase = "playing";
      this.broadcastRoom();
      return;
    }
    if (this.phase !== "playing" || !this.game) return;
    for (const s of this.seats) {
      if (!s.bot) continue;
      const cmd = botCommand(this.game, s.id, s.bot);
      if (cmd) this.game.command(s.id, cmd);
    }
    this.game.step();
    this.broadcastTick();
    if (this.game.finished) {
      this.phase = "results";
      this.lastScores = [...this.game.scores];
      this.lastWinner = this.game.winner();
      this.endClock();
      this.broadcastRoom();
    }
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  private broadcastTick() {
    if (!this.game) return;
    const traces = botTraces(this.game);
    const bots = this.seats
      .filter((s) => s.bot)
      .map((s) => ({ id: s.id, name: s.name, guild: s.guild, level: `${s.botLevel ?? "custom"}${s.bot!.coop ? ", co-op on" : ", co-op off"}`, role: "solo", intent: "", ...traces.get(s.id) }));
    const snap = this.game.snapshot();
    const gm = this.game.shrine.gimmicks;
    if (!gm.maze && !snap.harvest && !(gm.nightfall && snap.night?.night)) {
      const m: ServerMsg = { t: "tick", snap, tickMs: TICK_MS, bots };
      for (const s of this.seats) s.send?.(m);
      return;
    }
    // Blocked sight: each player is sent only what they can see, and no bot notes (they'd give places away).
    for (const s of this.seats) s.send?.({ t: "tick", snap: this.game.snapshotFor(s.id, snap), tickMs: TICK_MS });
  }

  /** The seed of the maze being played, on a map that's redrawn each round; 0 otherwise. */
  private mazeSeed = 0;

  view(): RoomView {
    return {
      code: this.code,
      phase: this.phase,
      host: this.host,
      shrine: this.leading(),
      teams: this.teams,
      seats: this.cap(),
      ...(this.mazeSeed && reshuffles(this.leading()) ? { seed: this.mazeSeed } : {}),
      powerups: this.powerups,
      tokenRate: this.tokenRate,
      items: this.items,
      match: { ...this.match, mode: this.mode(), seconds: this.seconds(), ...(this.mode() !== this.match.mode ? { modeSetBy: this.leading() } : {}) },
      players: this.seats.map((s) => {
        const { id, name, guild, flame, connected, bot, botLevel, coop, vote, skin } = s;
        return { id, name, guild, flame, connected, bot: !!bot, ...(skin ? { skin } : {}), ...(bot ? { botLevel, coop: !!coop } : {}), ...(vote ? { vote } : {}), ...(this.phase === "loading" && !bot ? { wait: this.waitState(s) } : {}) };
      }),
      countdown: this.countdown,
      ...(this.phase === "loading" && this.readyCheck ? { readyCheck: true } : {}),
      ...(this.startAnyway() ? { startAnyway: this.startAnyway() } : {}),
      lastScores: this.lastScores,
      lastWinner: this.lastWinner,
    };
  }

  private broadcastRoom() {
    const m: ServerMsg = { t: "room", room: this.view() };
    for (const s of this.seats) s.send?.(m);
  }

  private fixHost() {
    const live = this.seats.filter((s) => s.connected && !s.bot);
    if (!live.some((s) => s.id === this.host)) this.host = live[0]?.id ?? null;
  }

  private guildCounts(): number[] {
    const c = Array<number>(this.teams).fill(0);
    for (const s of this.seats) if (s.guild < this.teams) c[s.guild]!++;
    return c;
  }

  private smallestGuild(): Guild {
    const c = this.guildCounts();
    return c.indexOf(Math.min(...c)) as Guild;
  }

  private validGuild(g: unknown): g is Guild {
    return Number.isInteger(g) && (g as number) >= 0 && (g as number) < this.teams;
  }
}

function cleanName(raw: unknown): string {
  return String(raw ?? "")
    .replace(/[\u0000-\u001f<>]/g, "")
    .trim()
    .slice(0, NAME_MAX);
}

function cleanAction(raw: unknown, wisps: number, w: number, h: number): Action | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const a = raw as Record<string, unknown>;
  if (a.kind === "idle") return { kind: "idle" };
  if (a.kind === "staff" && Number.isInteger(a.wisp) && (a.wisp as number) >= 0 && (a.wisp as number) < wisps)
    return { kind: "staff", wisp: a.wisp as number };
  if (a.kind === "walk" && a.to && typeof a.to === "object") {
    const { x, y } = a.to as Record<string, unknown>;
    if (Number.isInteger(x) && Number.isInteger(y) && (x as number) >= 0 && (y as number) >= 0 && (x as number) < w && (y as number) < h)
      return { kind: "walk", to: { x: x as number, y: y as number } };
  }
  return undefined;
}

function cleanUse(raw: unknown, w: number, h: number): UseItem | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  // Which slot: 1 for the second, anything else the first.
  const slot = (raw as Record<string, unknown>).slot === 1 ? { slot: 1 } : {};
  // Inertia targets a lamplighter by id rather than a spot.
  const player = (raw as Record<string, unknown>).player;
  if (Number.isInteger(player) && (player as number) >= 0) return { player: player as number, ...slot };
  const at = (raw as Record<string, unknown>).at;
  if (!at || typeof at !== "object") return { ...slot };
  const { x, y } = at as Record<string, unknown>;
  if (Number.isInteger(x) && Number.isInteger(y) && (x as number) >= 0 && (y as number) >= 0 && (x as number) < w && (y as number) < h) return { at: { x: x as number, y: y as number }, ...slot };
  return { ...slot };
}

/**
 * What each Dark Harvest order carries besides its name. Every order the engine knows has to be listed here
 * (the type sees to that), or the room would drop it and the button for it would do nothing.
 */
const HARVEST_ORDERS: Record<HarvestOrder["k"], "nothing" | "mask" | "quarter" | "spot" | "wisp" | "wisp or none" | "player"> = {
  tent: "nothing", leave: "nothing", arch: "mask", unmask: "nothing", dive: "quarter", quarter: "quarter", hover: "spot", land: "spot", gaze: "spot", jump: "spot", dash: "spot", eat: "wisp", burn: "wisp or none", ride: "nothing", board: "nothing", alight: "nothing", strike: "player", release: "nothing",
};

/** A Dark Harvest order from a client, checked: a known kind, a spot on the board, a wisp or a player that could exist. */
function cleanHarvest(raw: unknown, wisps: number, w: number, h: number): HarvestOrder | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const int = (v: unknown, max: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < max;
  const k = typeof r.k === "string" && Object.hasOwn(HARVEST_ORDERS, r.k) ? (r.k as HarvestOrder["k"]) : undefined;
  if (!k) return undefined;
  const order = (o: object) => ({ k, ...o }) as HarvestOrder;
  switch (HARVEST_ORDERS[k]) {
    case "nothing":
      return order({});
    case "mask":
      // Which mask is taken at the arch: one of the four, or the standard when it doesn't say.
      return order(MASK_KINDS.includes(r.kind as MaskKind) ? { kind: r.kind } : {});
    case "quarter":
      // (A quarter of Harvest Cross, 0 to 3, or one of Lighthouse Point's dark islands, from 8.)
      return int(r.q, 32) ? order({ q: r.q }) : undefined;
    case "spot":
      return int(r.x, w) && int(r.y, h) ? order({ x: r.x, y: r.y }) : undefined;
    case "wisp":
      return int(r.wisp, wisps) ? order({ wisp: r.wisp }) : undefined;
    case "wisp or none":
      // Kindle names no wisp when it is to take the closest one. A wisp that is named still has to be one that could exist.
      return r.wisp === undefined ? order({}) : int(r.wisp, wisps) ? order({ wisp: r.wisp }) : undefined;
    case "player":
      return int(r.id, 1e9) ? order({ id: r.id }) : undefined;
  }
}

/** Room codes: 4 letters, no vowels-that-spell-things, no lookalikes. */
export function newRoomCode(): string {
  const A = "BCDFGHJKLMNPQRSTVWXZ";
  let s = "";
  for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}

export function normalizeCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[^A-Z]/g, "");
  return c.length === 4 ? c : null;
}
