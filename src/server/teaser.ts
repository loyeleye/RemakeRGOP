// Arc 1 Part 2, the teaser after the end, on the crew's camp (engine/teaser.ts has the shape and whose it is). Watched,
// not played: nobody on the board is the player's, and nothing answers a tap.

import { pt, type Pt } from "../engine/board.js";
import { CAMP, sitActs, type CampLine } from "../engine/camp.js";
import { Game, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { TEASER, teaserOrder } from "../engine/teaser.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { voiced } from "../engine/voiced.js";
import { realClock, type Clock } from "./room.js";

/** The page's own id: nobody on the board (Rook is not here). */
const WATCHER = 1;
/** The people's ids, as the camp walk has them (CAMP.people's order), so each keeps their figure. */
const ID: Record<string, number> = Object.fromEntries(CAMP.people.map((p, i) => [p.key, 2 + i]));

export class TeaserRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  private said = 0;
  private handSaid = false;
  /** How many lamps are out, whether the fire is, whether the picture is black. */
  private out = 0;
  private fireOut = false;
  private black = false;
  private still = false;
  private done = false;
  private order = teaserOrder();

  beatMs = TEASER.beatMs;
  chain = false;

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
        if (msg.t === "ping") return send({ t: "pong", at: Number(msg.at) || 0 });
        if (msg.t === "hello") return (this.send = send), send({ t: "welcome", you: WATCHER, token: "" }), this.begin();
      },
      close: () => {
        this.send = null;
        this.endClock();
      },
    };
  }

  begin() {
    const roster = TEASER.people.map((p) => ({ id: ID[p.key]!, guild: 0 as Guild, name: CAMP.people.find((q) => q.key === p.key)!.name }));
    this.game = new Game(shrineById(CAMP.shrine), roster, this.seed(), [0, 0], { roundTicks: 1e9 });
    for (const p of TEASER.people) {
      const q = this.player(ID[p.key]!);
      q.pos = q.prev = this.tile(p.at);
      q.run = false;
    }
    this.said = this.out = 0;
    this.handSaid = this.fireOut = this.black = this.still = this.done = false;
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  private holds(l: CampLine) {
    return Math.max(TEASER.read.base + l.text.length * TEASER.read.perChar, (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0) + 0.5);
  }

  onTick() {
    if (this.done) return;
    const g = this.game, T = TEASER;
    g.step();
    const now = (g.tick * this.beatMs) / 1000;
    let at = T.first;
    T.lines.forEach((l, i) => {
      if (i === this.said && now >= at) this.said++, this.say(l);
      at += this.holds(l);
    });
    // The lamps, one by one; her line with one of them.
    const first = at + T.lamps.after, n = this.order.length;
    while (this.out < n && now >= first + this.out * T.lamps.every) {
      this.out++;
      if (!this.handSaid && this.out >= Math.min(n, T.lamps.lineAt)) (this.handSaid = true), this.say(T.hand);
    }
    const last = first + (n - 1) * T.lamps.every;
    if (this.out >= n && now >= last + T.fireAfter) this.fireOut = true;
    if (this.fireOut && now >= last + T.fireAfter + T.blackAfter) this.black = true;
    const b = last + T.fireAfter + T.blackAfter, pic = T.still.up > 0;
    this.still = this.black && pic && now >= b + T.still.after && now < b + T.still.after + T.still.up;
    if (this.black && now >= b + (pic ? T.still.after + T.still.up : 0) + T.hold) (this.done = true), (this.still = false);
    this.broadcast();
  }

  private say(l: CampLine) {
    const id = ID[CAMP.people.find((p) => p.name === l.who)?.key ?? ""] ?? -1;
    this.lines.push({ who: l.who, text: l.text, player: id, ...(voiced(l.who, l.text) ? {} : { quiet: true as const }), ...(l.final ? {} : { draft: true as const }) });
  }

  private tile(at: readonly [number, number]): Pt {
    const c = this.game.board.center;
    return pt(Math.round(c.x + at[0]), Math.round(c.y + at[1]));
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  /** Everyone faces the fire; once her line is said the lamp hand has turned to the lamps that went first, and with the last of them out so have the rest. */
  private looks() {
    const fire = this.tile(TEASER.fire), c = this.game.board.center, lamp = CAMP_AT(this.order[0]!);
    const away = { x: c.x + lamp[0], y: c.y + lamp[1] };
    // The others turn as the lamps run out, a lamp apart; Outrider last of the five, with the last lamp (the story thread, 6 Dec).
    const n = this.order.length, turned = (p: { key: string }, i: number) => (p.key === "lamp" ? this.handSaid : p.key === "outrider" ? this.out >= n : this.out >= Math.min(n - 1, TEASER.lamps.lineAt + 1 + i));
    return TEASER.people.map((p, i) => ({ id: ID[p.key]!, ...(turned(p, i) ? away : { x: fire.x, y: fire.y }) }));
  }

  private broadcast() {
    if (this.lines.length) {
      const lines = this.lines;
      this.lines = [];
      this.send?.({ t: "say", lines });
    }
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: this.beatMs });
  }
  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  storyView(): StoryView {
    const c = this.game.board.center;
    return {
      run: TEASER.title, movement: 0, title: TEASER.title, ring: null, mark: null, kes: 0, rival: null, note: "",
      camp: {
        ...(this.done ? { done: true as const } : {}),
        taps: [],
        shades: CAMP.shades.map(([x, y]) => ({ x: c.x + x, y: c.y + y, near: false })),
        looks: this.looks(),
        acts: sitActs(this.game.players, c),
        teaser: { out: this.order.slice(0, this.out), ...(this.fireOut ? { fire: true as const } : {}), ...(this.black ? { black: true as const } : {}), ...(this.still ? { still: true as const } : {}), ...(this.handSaid ? { held: true as const } : {}), ...(this.said ? { said: true as const } : {}) },
      },
    };
  }

  view(): RoomView {
    return {
      code: "STORY", ...storyRoomBase(), phase: "playing", host: WATCHER, shrine: CAMP.shrine, teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: true })),
      countdown: 0, lastScores: null, roundTicks: this.game.roundTicks, story: this.storyView(),
    };
  }

  /** The debug menu's "win": over. */
  debug(cmd: "win") {
    if (cmd === "win") (this.done = true), this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, out: this.order.slice(0, this.out), fireOut: this.fireOut, black: this.black, still: this.still, done: this.done, ids: ID };
  }
}

import { CAMP_LIGHTS } from "../engine/camp.js";
import { storyRoomBase } from "../engine/story-view.js";
const CAMP_AT = (i: number) => CAMP_LIGHTS[i]!.at;
