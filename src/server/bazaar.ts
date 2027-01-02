// Arc 1 Part 3, the town: the Bazaar (engine/bazaar.ts has the board and every dial). A rough on a plain board, stand-in looks;
// its lines are placeholders that say what the story thread's line will be about.
//
// Nothing here can be failed. He walks the covered street; five voices in the crowd each point at one of the other places, and
// each is marked once heard. The stall game: stepping on a mat in front of its counter asks for a real round of the multiplayer
// game against the stall-keeper (the easy bot) or his partner (the hard bot), for a stake in Brass. The room only asks: the page
// runs the round (a solo Room in the page, as practice does) and comes back here with how it went (`back`), and the purse is
// paid. Fen tells the rules, wrongly, the first time.

import { Board, pt, type Pt } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { BAZAAR, type BazaarPlace } from "../engine/bazaar.js";
import { storyRoomBase } from "../engine/story-view.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const B = BAZAAR, G = B.game;
const ROOK_ID = 1, KEEPER_ID = 2, PARTNER_ID = 3, FEN_ID = 4, CHILD0 = 5;
const VOICE0 = CHILD0 + G.children.length, SHOP_ID = VOICE0 + B.voices.length, CROWD0 = SHOP_ID + 1;
const secs = (s: number) => Math.max(1, Math.round((s * 1000) / TICK_MS));
type XY = { x: number; y: number };
export type StallLevel = "easy" | "hard";

/** What the rough keeps on the device between visits (and across a round at the stall), until the inventory holds Brass. */
export interface BazaarPurse {
  brass: number;
  fragments: number;
  heard: BazaarPlace[];
  /** The first win against the partner has paid its fragment. */
  wonHard: boolean;
  /** Fen has told him the rules. */
  told: boolean;
  rounds: number;
}
export const newPurse = (): BazaarPurse => ({ brass: B.startBrass, fragments: 0, heard: [], wonHard: false, told: false, rounds: 0 });

/** How a round at the stall went, handed back by the page when it comes back here. */
export interface StallBack {
  level: StallLevel;
  won: boolean;
  scores: [number, number];
  /** The stake was the keeper's (he had no Brass). */
  staked?: boolean;
}

export interface BazaarView {
  purse: { brass: number; fragments: number };
  /** The places heard of, in the order heard, with how the map marks each. */
  heard: { place: BazaarPlace; where: string }[];
  /** The stall game: its two mats and who plays on each; a round asked for (the page starts it); the last result. */
  stall: {
    mats: { level: StallLevel; x: number; y: number; name: string; stake: number; pays: number }[];
    ask?: { level: StallLevel; stake: number; staked?: true; at: number };
    last?: StallBack & { paid: number; fragment?: true };
  };
  shop: { x: number; y: number };
  cart: { x: number; y: number };
  voices: { place: BazaarPlace; x: number; y: number; heard?: true }[];
  lamps: { x: number; y: number }[];
  note?: { text: string; at: number };
  /**
   * His lantern by day [L, 1 Jan: "Let it open"]. The Bazaar answers it differently from the streets [S draft, 1 Jan]: no meter and
   * no cutpurse. While it is open, and for `B_HUSH` s after, the music cuts, the stalls are covered and can't be used, and the
   * five voices don't speak (`hushed`).
   */
  lantern: { shard: { shown: boolean }; hushed?: true };
}

/** How long the Bazaar stays hushed after he shuts his lantern (s) [S draft]. */
export const B_HUSH = 4;

export interface BazaarBotView {
  tick: number;
  rook: XY;
  purse: BazaarPurse;
  ask: BazaarView["stall"]["ask"] | null;
  /** Standing on a mat that has already asked (he must step off it to ask again). */
  spent: boolean;
}
export type BazaarAct = { to?: XY } | null;

export class BazaarRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  /** His lantern, and the tick it was last shut (-1 never). */
  private lanternOpen = false;
  private shutAt = -1;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private s = 1;
  /** The purse, set by the page before it says hello (kept on the device); a fresh one otherwise. */
  purse: BazaarPurse = newPurse();
  /** Called whenever the purse changes, for the page to keep it. */
  onPurse: ((p: BazaarPurse) => void) | null = null;
  /** Set by the page when it comes back from a round at the stall. */
  back: StallBack | null = null;
  private ask: { level: StallLevel; stake: number; staked?: true; at: number } | null = null;
  private last: (StallBack & { paid: number; fragment?: true }) | null = null;
  /** The mat he is standing on has asked already: stepping off it is needed to ask again. */
  private spent = false;
  private calm = 0;
  /** Near the shop or the cart already (their notes come once each time he comes up to them). */
  private near = new Set<string>();
  private note: { text: string; at: number } | null = null;
  readonly times: Partial<Record<string, number>> = {};
  private t0 = 0;
  bot: ((v: BazaarBotView, room: BazaarRoom) => BazaarAct) | null = null;
  readonly run = "bazaar";

  constructor(
    private clock: Clock = realClock,
    private seed: () => number = () => Math.floor(Math.random() * 2 ** 31),
  ) {}

  connect(send: (m: ServerMsg) => void) {
    return {
      message: (raw: string) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(raw) as ClientMsg;
        } catch {
          return;
        }
        this.handle(msg, send);
      },
      close: () => {
        this.send = null;
        this.endClock();
      },
    };
  }

  private handle(msg: ClientMsg, send: (m: ServerMsg) => void) {
    if (msg.t === "ping") return send({ t: "pong", at: Number(msg.at) || 0 });
    if (msg.t === "hello") {
      this.send = send;
      send({ t: "welcome", you: ROOK_ID, token: "" });
      this.start();
      this.endClock();
      this.stop = this.clock.every(TICK_MS, () => this.onTick());
      return;
    }
    if (!this.game || this.ask) return;
    if (msg.t === "fight" && msg.shard) return this.lanternToggle();
    if (msg.t !== "act") return;
    const g = this.game;
    const action = cleanAction(msg.action, g);
    if (!action) return;
    g.command(ROOK_ID, { action });
  }

  start() {
    this.s = this.seed() || 1;
    const shrine = shrineById(B.shrine), b0 = shrine.board;
    const board = new Board(b0.width, b0.height, b0.tiles.slice());
    board.raised = b0.raised;
    const roster = [
      { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
      { id: KEEPER_ID, guild: 0 as Guild, name: G.easy.name },
      { id: PARTNER_ID, guild: 0 as Guild, name: G.hard.name },
      { id: FEN_ID, guild: 0 as Guild, name: "Fen" },
      ...G.children.map(() => ({ id: 0, guild: 0 as Guild, name: "A street child" })),
      ...B.voices.map((v) => ({ id: 0, guild: 0 as Guild, name: v.who })),
      { id: SHOP_ID, guild: 0 as Guild, name: "A stallholder" },
      ...B.crowd.map(() => ({ id: 0, guild: 0 as Guild, name: "" })),
    ].map((p, i) => ({ ...p, id: i + 1 }));
    this.game = new Game({ ...shrine, board }, roster, this.s, [0, 0], { roundTicks: 1e9 });
    const g = this.game;
    g.respawnPause = 1e9;
    for (const p of g.players) p.run = false;
    this.ask = null;
    this.spent = false;
    this.calm = 0;
    this.near.clear();
    this.note = null;
    this.t0 = g.tick;
    for (const k of Object.keys(this.times)) delete this.times[k];
    this.figures();
    const back = this.back;
    this.back = null;
    if (back) this.payOut(back);
    else this.put(B.start);
    this.mark("start");
    this.broadcast();
  }

  /** Back from a round: at the mat he played from, a step off it, paid or not. */
  private payOut(b: StallBack) {
    const m = G.mats[b.level], lv = G[b.level], p = this.purse;
    this.put([m[0], m[1] - 1]);
    const paid = b.won ? lv.pays : 0;
    const fragment = b.won && b.level === "hard" && !p.wonHard;
    p.brass += paid;
    if (fragment) (p.fragments++, (p.wonHard = true));
    p.rounds++;
    this.last = { ...b, paid, ...(fragment ? { fragment: true as const } : {}) };
    this.calm = this.game.tick + secs(B.backBeat);
    this.mark(b.won ? "won" : "lost");
    this.say(b.level === "easy" ? KEEPER_ID : PARTNER_ID, b.won ? `(${lv.name} pays out${fragment ? ", and a Lode Fragment with it" : ""}: the story thread's line.)` : `(${lv.name} takes the stake: the story thread's line.)`);
    this.save();
  }

  /** The lantern's button (outside a round at the stall: the room is waiting while one is asked for). */
  lanternToggle() {
    if (!this.game || this.ask) return;
    this.lanternOpen = !this.lanternOpen;
    if (!this.lanternOpen) this.shutAt = this.game.tick;
    this.broadcast();
  }
  /** While it is open, and a few seconds after: the stalls covered, the voices quiet, the music cut. */
  hushed() {
    return this.lanternOpen || (this.shutAt >= 0 && this.game.tick - this.shutAt < secs(B_HUSH));
  }

  onTick() {
    const g = this.game;
    if (!g) return;
    // A round asked for: nothing moves until the page has taken him to it.
    if (this.ask) return this.broadcast();
    this.drive();
    g.step();
    this.figures();
    this.fen();
    this.voices();
    this.mats();
    this.places();
    this.broadcast();
  }

  // ------------------------------------------------------------------ the street

  /** The first time he comes near the stall game, Fen tells him its rules, sincerely and wrongly [L]. */
  private fen(force = false) {
    if (this.purse.told) return;
    const me = this.rook().pos;
    if (!force && Math.hypot(me.x - G.fen[0], me.y - G.fen[1]) > G.tell && Math.min(...Object.values(G.mats).map(([x, y]) => Math.hypot(me.x - x, me.y - y))) > G.tell) return;
    this.purse.told = true;
    this.mark("told");
    this.say(FEN_ID, "(Fen explains the stall game's rules to Rook, sincerely and wrongly: the story thread's line.)");
    this.save();
  }

  /** Each voice is heard once, when he comes near; the place it points at is marked. */
  private voices() {
    if (this.hushed()) return;
    const me = this.rook().pos;
    B.voices.forEach((v, i) => {
      if (this.purse.heard.includes(v.place) || Math.hypot(me.x - v.at[0], me.y - v.at[1]) > B.hear) return;
      this.purse.heard.push(v.place);
      this.mark(`heard-${v.place}`);
      this.say(VOICE0 + i, `(${v.who}: ${v.about}. The story thread's line.)`);
      this.flash(`Marked on your map: ${v.where}.`);
      this.save();
    });
  }

  /** On a mat, with no round asked for and the last result shown: a round against that one. Off it, he may ask again. */
  private mats() {
    const me = this.rook().pos, g = this.game;
    const on = (Object.keys(G.mats) as StallLevel[]).find((l) => me.x === G.mats[l][0] && me.y === G.mats[l][1]);
    if (!on) return void (this.spent = false);
    if (this.spent || g.tick < this.calm || this.hushed()) return;
    // Fen tells the rules before the first round, and has time to: the round is asked for a few seconds after.
    if (!this.purse.told) return void (this.fen(true), (this.calm = g.tick + Math.round(5000 / TICK_MS)));
    this.spent = true;
    const p = this.purse, want = G[on].stake;
    // With no Brass at all the keeper stakes him one: nothing here can be failed [B].
    const staked = p.brass <= 0, stake = staked ? 0 : Math.min(want, p.brass);
    p.brass -= stake;
    this.ask = { level: on, stake, ...(staked ? { staked: true as const } : {}), at: g.tick };
    this.rook().action = { kind: "idle" };
    this.mark(`ask-${on}`);
    this.save();
  }

  private places() {
    const me = this.rook().pos;
    const by = (k: string, at: readonly [number, number], r: number, text: string) => {
      const near = Math.hypot(me.x - at[0], me.y - at[1]) <= r;
      if (near && !this.near.has(k)) (this.near.add(k), this.flash(text));
      else if (!near) this.near.delete(k);
    };
    by("shop", B.shop.at, 1.5, "Shut for now. (What this stall sells is the progression thread's to say.)");
    by("cart", B.cart, 1.5, "The cart stop. (The cart and its stops come with the streets brief.)");
  }

  // ------------------------------------------------------------------ the stand-in

  private drive() {
    if (!this.bot) return;
    const a = this.bot(this.botView(), this);
    if (a?.to) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(a.to.x, a.to.y) } });
  }

  botView(): BazaarBotView {
    return { tick: this.tick, rook: { ...this.rook().pos }, purse: structuredClone(this.purse), ask: this.ask ? { ...this.ask } : null, spent: this.spent };
  }

  /** The page has taken him to the round it asked for (tests use this to stand in for the page). */
  taken() {
    const a = this.ask;
    this.ask = null;
    return a;
  }

  // ------------------------------------------------------------------ helpers

  rook() {
    return this.game.players[0]!;
  }
  get tick() {
    return this.game.tick - this.t0;
  }
  private put(p: readonly [number, number]) {
    const q = this.rook();
    q.pos = q.prev = pt(p[0], p[1]);
    q.action = { kind: "idle" };
    q.path = [];
    q.pathGoal = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
  }
  private figures() {
    const g = this.game, at = (id: number, x: number, y: number) => {
      const p = g.players.find((q) => q.id === id)!;
      p.prev = p.pos;
      p.pos = pt(x, y) as Pt;
      p.action = { kind: "idle" };
    };
    at(KEEPER_ID, ...G.keeper);
    at(PARTNER_ID, ...G.partner);
    at(FEN_ID, ...G.fen);
    G.children.forEach(([x, y], i) => at(CHILD0 + i, x, y));
    B.voices.forEach((v, i) => at(VOICE0 + i, v.at[0], v.at[1]));
    at(SHOP_ID, ...B.shop.keeper);
    B.crowd.forEach(([x, y], i) => at(CROWD0 + i, x, y));
  }
  private mark(k: string) {
    if (this.times[k] === undefined) this.times[k] = this.game.tick - this.t0;
  }
  private say(player: number, text: string) {
    const who = this.game.players.find((p) => p.id === player)?.name ?? "";
    this.lines.push({ who, text, player, quiet: true, draft: true });
  }
  private flash(text: string) {
    this.note = { text, at: this.game.tick };
  }
  private save() {
    this.onPurse?.(structuredClone(this.purse));
  }

  // ------------------------------------------------------------------ views

  private bazaarView(): BazaarView {
    const p = this.purse;
    return {
      purse: { brass: p.brass, fragments: p.fragments },
      heard: p.heard.map((place) => ({ place, where: B.voices.find((v) => v.place === place)!.where })),
      stall: {
        mats: (Object.keys(G.mats) as StallLevel[]).map((level) => ({ level, x: G.mats[level][0], y: G.mats[level][1], name: G[level].name, stake: G[level].stake, pays: G[level].pays })),
        ...(this.ask ? { ask: { ...this.ask } } : {}),
        ...(this.last ? { last: { ...this.last } } : {}),
      },
      shop: { x: B.shop.at[0], y: B.shop.at[1] },
      cart: { x: B.cart[0], y: B.cart[1] },
      voices: B.voices.map((v) => ({ place: v.place, x: v.at[0], y: v.at[1], ...(p.heard.includes(v.place) ? { heard: true as const } : {}) })),
      lamps: B.lamps.map(([x, y]) => ({ x, y })),
      ...(this.note ? { note: { ...this.note } } : {}),
      lantern: { shard: { shown: this.lanternOpen }, ...(this.hushed() ? { hushed: true as const } : {}) },
    };
  }

  storyView(): StoryView {
    const run1 = { banks: 0, of: 1, lit: 0, warmth: -1, of3: 1, dark: false, shades: [], near: 99, tries: 0 };
    const me = this.rook().pos;
    const pools = [...B.lamps.map(([x, y]) => ({ x, y, r: B.lampGlow })), ...(this.lanternOpen ? [{ x: me.x, y: me.y, r: 2 }] : [])];
    return { run: B.title, movement: 0, title: B.title, ring: null, mark: null, kes: 0, rival: null, note: "", run1, dusk: { pools, sky: 0.55, gone: [] }, bazaar: this.bazaarView() };
  }

  view(): RoomView {
    const g = this.game;
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: B.shrine,
      teams: 2,
      players: g.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: false })),
      countdown: 0,
      lastScores: null,
      roundTicks: g.roundTicks,
      story: this.storyView(),
    };
  }

  private broadcast() {
    if (this.lines.length) this.send?.({ t: "say", lines: this.lines.splice(0) });
    else if (!this.send) this.lines.length = 0;
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: TICK_MS });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  /** The testing panel: `restart`; `brass` (+5 Brass); `fresh` (a new purse: nothing heard, Fen not yet told). */
  debug(cmd: string) {
    if (cmd === "restart") return this.start();
    if (cmd === "brass") return void ((this.purse.brass += 5), this.save(), this.broadcast());
    if (cmd === "fresh") return void ((this.purse = newPurse()), (this.last = null), this.save(), this.start());
  }
}
