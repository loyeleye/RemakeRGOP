// Part 2's first flashback, its played run: the trial (engine/trial.ts has the numbers). One player, no one
// else on the court, no lines in play; after the bell the examiner calls the places. The glass always runs out: if her tally beats the third chalked row the
// examiners' bell rings and the run hands on to the next picture; if not, the court stands while the glass is
// turned over, then resets. Built the way Run2Room is, without its crew.

import { pt } from "../engine/board.js";
import { BOT_MEDIUM, botCommand } from "../engine/bot.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryView } from "../engine/protocol.js";
import { TRIAL, trialFirst, trialNeed } from "../engine/trial.js";
import { voiced } from "../engine/voiced.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ME = 1;
type Trial = NonNullable<StoryView["trial"]>;

export class TrialRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private s = 1;
  private filled = 0;
  /** The tick the glass was last set going, and how many times it has been turned over. */
  private from = 0;
  private turned = 0;
  /** The bell (the tick it rang) or the glass being turned (the tick it began). */
  private bell: number | null = null;
  private turning: number | null = null;
  private done = false;
  /** The examiner has called the places. */
  private called = false;

  /** Played as part of Part 2's chain: the end hands on to the page. */
  chain = false;
  /** For the screenshot scripts and timings: an average player's bot plays her. */
  auto = false;
  beatMs = TICK_MS;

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
    switch (msg.t) {
      case "ping":
        return send({ t: "pong", at: Number(msg.at) || 0 });
      case "hello":
        this.send = send;
        send({ t: "welcome", you: ME, token: "" });
        return this.begin();
      case "act": {
        if (this.bell !== null || this.turning !== null) return;
        const action = cleanAction(msg.action, this.game);
        if (action && this.hold(action)) return;
        this.game.command(ME, { action, toggleRun: !!msg.toggleRun, toggleMode: !!msg.toggleMode });
        return;
      }
    }
  }

  begin() {
    this.s = this.seed() || 1;
    this.turned = 0;
    this.done = false;
    this.court();
    this.restartClock(TICK_MS);
    this.broadcast();
  }

  /** The court as it starts: her on the north rim, four fresh lights, the glass full. */
  private court() {
    this.game = new Game(shrineById(TRIAL.shrine), [{ id: ME, guild: 0 as Guild, name: TRIAL.name }], this.seed(), [TRIAL.wisps, 0], { roundTicks: 1e9 });
    this.game.respawnPause = 0;
    this.game.pullReach = TRIAL.reach;
    const c = this.game.board.center, p = this.game.players[0]!;
    p.pos = p.prev = pt(c.x + Math.round(TRIAL.start[0]), c.y + Math.round(TRIAL.start[1]));
    this.filled = 0;
    this.from = 0;
    this.bell = this.turning = null;
    this.called = false;
  }

  private restartClock(ms: number) {
    this.endClock();
    this.beatMs = ms;
    this.stop = this.clock.every(ms, () => this.onTick());
  }

  private get glassTicks() {
    return Math.round((TRIAL.glassSec * 1000) / this.beatMs);
  }

  onTick() {
    if (this.done) return;
    const g = this.game, secs = (n: number) => ((g.tick - n) * this.beatMs) / 1000;
    if (this.bell !== null) {
      // The examiner calls the places (all of it only when she came first), then the board holds until the call is done.
      const S = TRIAL.scores, first = trialFirst(this.filled);
      if (!this.called && secs(this.bell) >= S.lead) {
        this.called = true;
        const text = first ? S.text : S.short;
        this.send?.({ t: "say", lines: [{ who: S.who, text, talk: true, draft: true, ...(voiced(S.who, text) ? {} : { quiet: true }) }] });
      }
      if (secs(this.bell) >= (first ? S.hold : TRIAL.bellHoldSec)) (this.done = true), this.endClock();
      g.step();
      return this.broadcast();
    }
    if (this.turning !== null) {
      if (secs(this.turning) >= TRIAL.turnSec) {
        this.turned++;
        this.court();
      } else g.step();
      return this.broadcast();
    }
    if (this.auto) {
      const cmd = botCommand(g, ME, BOT_MEDIUM, () => this.rand());
      // The bot's own re-aim at the light it already holds two of is not a new order.
      if (cmd && !(cmd.action?.kind === "staff" && g.twin.get(ME) === cmd.action.wisp)) g.command(ME, cmd);
      this.autoTwin();
    }
    g.step();
    // Every bank is hers: she is alone on the court (and the gameplay thread's timings count them all).
    this.filled += g.banks.length;
    // The sand runs out: her place, or the glass turned over.
    if (g.tick - this.from >= this.glassTicks) {
      g.command(ME, { action: { kind: "idle" } });
      if (this.filled >= trialNeed()) this.bell = g.tick;
      else this.turning = g.tick;
    }
    this.broadcast();
  }

  /**
   * Her power (Ladi, 30 Nov: "she can hold up to 2 pulls simultaneously"): a tap on a second light in reach while her
   * staff holds one, and she holds both; a third tap lets the older go. A light out of reach is a new pull as ever, and
   * a tap on the ground to walk lets both go (the engine drops the second on any order but the staff's). True when the
   * tap was taken here.
   */
  private hold(a: NonNullable<ReturnType<typeof cleanAction>>): boolean {
    const g = this.game, me = g.players[0]!;
    if (!TRIAL.double || a.kind !== "staff" || me.mode !== "pull" || me.action.kind !== "staff") return false;
    const held = me.action.wisp, twin = g.twin.get(ME);
    if (a.wisp === held || a.wisp === twin) return true;
    const w = g.wisps[a.wisp];
    // Only while the first is in hand, and the new one in reach.
    if (!w || me.beam !== held || !g.inReach(me, w)) return false;
    if (twin !== undefined) me.action = { kind: "staff", wisp: twin };
    g.twin.set(ME, a.wisp);
    return true;
  }

  /** For the bot: once it holds one, the nearest other light in reach as well (as a player would). */
  private autoTwin() {
    const g = this.game, me = g.players[0]!;
    if (!TRIAL.double || me.action.kind !== "staff" || me.beam !== me.action.wisp || g.twin.has(ME)) return;
    const held = me.action.wisp;
    const c = g.board.center;
    const near = g.wisps
      .filter((w) => w.id !== held && !g.board.inBankZone(w.pos) && g.inReach(me, w))
      .sort((a, b) => Math.hypot(a.pos.x - c.x, a.pos.y - c.y) - Math.hypot(b.pos.x - c.x, b.pos.y - c.y))[0];
    if (near) g.twin.set(ME, near.id);
  }

  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }

  private broadcast() {
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: this.beatMs });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  trialView(): Trial {
    const g = this.game;
    return {
      filled: this.filled,
      rows: TRIAL.rows,
      her: TRIAL.her,
      need: trialNeed(),
      left: Math.max(0, this.glassTicks - (g.tick - this.from)),
      of: this.glassTicks,
      turned: this.turned,
      ...(this.bell !== null ? { bell: this.bell } : {}),
      ...(this.turning !== null ? { turning: true as const } : {}),
      ...(this.done ? { done: true as const } : {}),
    };
  }

  storyView(): StoryView {
    return { run: TRIAL.title, movement: 0, title: TRIAL.title, ring: null, mark: null, kes: 0, rival: null, note: "", trial: this.trialView() };
  }

  view(): RoomView {
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ME,
      shrine: TRIAL.shrine,
      teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: false })),
      countdown: 0,
      lastScores: null,
      roundTicks: this.game.roundTicks,
      story: this.storyView(),
    };
  }

  /** For tests. */
  get state() {
    return { game: this.game, filled: this.filled, turned: this.turned, bell: this.bell, turning: this.turning, done: this.done };
  }
}
