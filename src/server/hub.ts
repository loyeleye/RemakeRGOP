// Arc 1 Part 2, the hub: a visit to the Fixer's place between the city's jobs (engine/hub.ts has the board, the
// words and how a visit plays). One room per visit. Rook is the player's. Standing at the Fixer opens the list;
// a row plays Rook's question and the Fixer's answer in the box at the bottom; the last row starts the job.
// The first night opens with its scene and the last night is a scene alone. Nothing fails.

import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { voiced } from "../engine/voiced.js";
import { Mover, pt, type Pt } from "../engine/board.js";
import { Game, type Guild } from "../engine/game.js";
import { HUB, HUB_OPENER, HUB_QS, HUB_SCENE, HUB_WORK, hubList, hubTile, type HubLine, type Visit, type XY } from "../engine/hub.js";
import { FILMS } from "../engine/film.js";
import { shrineById } from "../engine/maps.js";
import { STREET } from "../engine/street.js";
import type { PanelsId } from "../engine/panels.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1, FIXER_ID = 2, SOLENNE_ID = 3, CROWD_ID = 4;
/** A step of a scene: called each beat with the beats since it began; done when it returns true. */
type Step = (since: number) => boolean;

export interface HubOpts {
  /** The questions asked on earlier visits. */
  asked?: string[];
  /** Run 7's gate has been played (the order may be asked about). */
  gate?: boolean;
  /** He found the sign on the day walk (she has told him what the shadows are). */
  sign?: boolean;
  /** He is back in from the street (engine/street.ts): the visit's opening question has been asked already. */
  back?: boolean;
}

export class HubRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  /** The scene now playing (his controls are held while it has steps), the beats its first step has had, and what follows it. */
  private script: Step[] = [];
  private beats = 0;
  private then: (() => void) | null = null;
  /** Lines up in the box: the page says when they have been read (`heard`), or `left` beats pass. */
  private reading: { left: number; since: number } | null = null;
  private heard = false;
  /** A strip up over the scene (engine/panels.ts, a held one): the room does not wait for it. */
  private strip: { id: PanelsId; n: number } | null = null;
  private stripN = 0;
  private show(id: PanelsId) {
    this.strip = { id, n: ++this.stripN };
  }
  private asked: string[];
  /** The list is open; he said "not now" and has not walked off since; he is walking up to the Fixer; the visit's opening question has been asked. */
  private listOpen = false;
  private dismissed = false;
  private going = false;
  private opened = false;
  private gone: number[] = [];
  /** Who faces what (a board tile, or whoever has that id). */
  private facing = new Map<number, Pt | number>();
  /** The tick the coin starts from his hand to Rook's, or -1. */
  private coin = -1;
  /** The last night's crowd, on their way out. */
  private leaving: number[] = [];
  private done = false;
  /** The first night's film while it is up (HUB.film): beats it has been up, and how it ended (`live`: no clip, so the scene plays in the room). */
  private filming: { since: number; ended?: true; live?: true } | null = null;
  /** The street door (visits 2 and 3): he is on his way to it; he has stepped out. */
  private goingOut = false;
  private out = false;

  beatMs = HUB.beatMs;
  /** Played as part of Part 2's chain: the end hands on to the page. */
  chain = false;

  constructor(
    readonly visit: Visit = 1,
    private opts: HubOpts = {},
    private clock: Clock = realClock,
    private seed: () => number = () => Math.floor(Math.random() * 2 ** 31),
  ) {
    this.asked = [...(opts.asked ?? [])];
  }

  connect(send: (m: ServerMsg) => void) {
    return {
      message: (raw: string) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(raw) as ClientMsg;
        } catch {
          return;
        }
        switch (msg.t) {
          case "ping":
            return send({ t: "pong", at: Number(msg.at) || 0 });
          case "hello":
            this.send = send;
            send({ t: "welcome", you: ROOK_ID, token: "" });
            return this.begin();
          case "act":
            return this.act(msg);
          case "answer":
            return this.answer(!!msg.yes, Number(msg.pick) || 0);
          case "on":
            // The page: the film has ended (after a beat up, so a box emptying as it goes up is not taken for it).
            if (this.filming) {
              if (this.filming.since >= 1) (this.filming.ended = true), msg.live && (this.filming.live = true);
              return;
            }
            // The page: the box is empty again.
            if (this.reading && this.reading.since >= 1) this.heard = true;
            return;
        }
      },
      close: () => {
        this.send = null;
        this.endClock();
      },
    };
  }

  begin() {
    const S = HUB.spots, v = this.visit;
    const roster = [
      { id: ROOK_ID, guild: 0 as Guild, name: "Rook" },
      { id: FIXER_ID, guild: 0 as Guild, name: "The Fixer" },
      ...(v === 1 || v === 4 ? [{ id: SOLENNE_ID, guild: 0 as Guild, name: "Solenne" }] : []),
      ...(v === 4 ? HUB.crowd.map((name, i) => ({ id: CROWD_ID + i, guild: 0 as Guild, name })) : []),
    ];
    // No wisps and a clock that never runs out.
    this.game = new Game(shrineById(HUB.shrine), roster, this.seed(), [0, 0], { roundTicks: 1e9 });
    this.gone = [];
    this.facing.clear();
    this.script = [];
    this.then = null;
    this.reading = null;
    this.coin = -1;
    this.leaving = [];
    this.strip = null;
    this.filming = null;
    this.listOpen = this.dismissed = this.going = this.opened = this.done = this.goingOut = this.out = false;
    if (this.opts.back) this.opened = true;
    if (v === 1) this.firstNight();
    else if (v === 4) this.lastNight();
    else {
      this.put(FIXER_ID, S.fixer);
      this.put(ROOK_ID, S.enter);
      this.facing.set(FIXER_ID, ROOK_ID);
    }
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  // ------------------------------------------------------------------ the scenes

  private T = (sec: number) => Math.max(1, Math.round((sec * 1000) / this.beatMs));
  private wait = (sec: number): Step => (since) => since >= this.T(sec);
  private now = (fn: () => void): Step => () => (fn(), true);
  private arrive = (id: number): Step => (since) => (since >= 1 && this.player(id).action.kind !== "walk") || since >= HUB.most;
  /** Lines into the box, and the wait while they are read. */
  private say = (...ls: HubLine[]): Step => (since) => {
    if (since === 0) {
      for (const l of ls) this.lines.push({ who: l.who, text: l.text, talk: true, ...(voiced(l.who, l.text) ? {} : { quiet: true }), ...(l.draft ? { draft: true } : {}) });
      this.heard = false;
      // A voiced line is read for at least its clip and a breath.
      this.reading = { left: ls.reduce((n, l) => n + this.T(Math.max(HUB.read.base + l.text.length * HUB.read.perChar, (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0) + 0.6)), 0), since: 0 };
      return false;
    }
    const r = this.reading;
    if (!r) return true;
    r.since++;
    if (this.heard || r.since >= r.left) return (this.reading = null), true;
    return false;
  };
  private play(steps: Step[], then: () => void) {
    this.script = steps;
    this.then = then;
    this.beats = 0;
    this.listOpen = false;
  }

  /**
   * A film in place of `scene`: up until the page says it has ended, then everyone where the scene leaves them (`at`). With no clip
   * the page says so (`live`) and the scene plays in the room instead.
   */
  private film(id: "hand", scene: Step[]): Step {
    const S = HUB.spots, most = this.T(FILMS[id].sec + 10);
    return (since) => {
      if (since === 0) return (this.coin = -1), (this.filming = { since: 0 }), false;
      const f = this.filming!;
      f.since = since;
      if (!f.ended && since < most) return false;
      this.filming = null;
      if (f.live) return this.script.splice(1, 0, ...scene), true;
      // As the film leaves them: the Fixer at his counter, Rook where he stood to her, and she has gone out by the street door.
      this.put(FIXER_ID, S.fixer);
      this.put(ROOK_ID, S.rookFirst);
      this.gone.includes(SOLENNE_ID) || this.gone.push(SOLENNE_ID);
      return true;
    };
  }

  /** The first night: she is at the street window when the two come in. He pays Rook. Her hand; the Fixer's ask; she goes; his offer; "I'll walk them." */
  private firstNight() {
    const S = HUB.spots, X = HUB_SCENE, face = (id: number, on: Pt | number) => this.now(() => void this.facing.set(id, on));
    this.put(SOLENNE_ID, S.solenne);
    this.put(ROOK_ID, S.enter);
    this.put(FIXER_ID, [S.enter[0], S.enter[1] - 1]);
    // Facing the street through her window.
    const street = this.tile([S.solenne[0], S.solenne[1] + 2]);
    this.facing.set(SOLENNE_ID, street);
    // The walk-up, her hand, his ask, her answer and her exit: the film's, or the room's with the strip.
    const hand: Step[] = [
      this.now(() => ((this.coin = -1), this.walk(FIXER_ID, this.tile(S.fixer)), this.walk(ROOK_ID, this.tile(S.rookFirst)))),
      this.arrive(ROOK_ID),
      face(SOLENNE_ID, ROOK_ID),
      face(ROOK_ID, SOLENNE_ID),
      // Her turn from the window and her open hand are the strip's (it stands in for the bracketed line); it stays up through his ask.
      this.now(() => this.show("hub-hand")),
      this.wait(HUB.hold.strip),
      this.arrive(FIXER_ID),
      face(FIXER_ID, SOLENNE_ID),
      this.say(X.stay),
      this.now(() => void (this.strip = null)),
      face(SOLENNE_ID, FIXER_ID),
      this.say(X.later),
      this.now(() => this.walk(SOLENNE_ID, this.tile(S.doorEast))),
      this.arrive(SOLENNE_ID),
      this.wait(HUB.hold.door),
      // The street door shuts behind her.
      this.now(() => void this.gone.push(SOLENNE_ID)),
    ];
    this.play(
      [
        // Just inside the door he pays Rook for his part in the job (Ladi, 4 Dec; no line is written for it): his first coin since the drop.
        face(FIXER_ID, ROOK_ID),
        face(ROOK_ID, FIXER_ID),
        this.wait(HUB.hold.door),
        this.now(() => void (this.coin = this.game.tick + 1)),
        this.wait(HUB.hold.coin),
        ...(HUB.film ? [this.film(HUB.film, hand)] : hand),
        face(FIXER_ID, ROOK_ID),
        face(ROOK_ID, FIXER_ID),
        this.say(X.offer),
        // He looks through the high back window, at the lit column over the wall.
        face(ROOK_ID, this.tile(S.backWindow)),
        this.wait(HUB.hold.look),
        this.say(X.walk),
        face(ROOK_ID, FIXER_ID),
      ],
      () => {},
    );
  }

  /** The last night: the bell empties the lounge; she comes in against them; her hand; the Fixer's news; the looks; "How much?" */
  private lastNight() {
    const S = HUB.spots, X = HUB_SCENE, H = HUB.hold, face = (id: number, on: Pt | number) => this.now(() => void this.facing.set(id, on));
    this.put(FIXER_ID, S.fixer);
    this.put(ROOK_ID, S.rookStove);
    this.put(SOLENNE_ID, S.solenneBack);
    this.gone.push(SOLENNE_ID);
    const crowd = HUB.crowd.map((_, i) => CROWD_ID + i);
    // The room at its fullest: each stands in a place of their own, nearest the door first (so no two are ever on one tile on the way out).
    crowd.forEach((id, i) => this.put(id, HUB.crowdAt[i]!));
    this.facing.set(FIXER_ID, ROOK_ID);
    this.facing.set(ROOK_ID, FIXER_ID);
    const show = (id: number) => void (this.gone = this.gone.filter((g) => g !== id));
    // One at a time to the street door's west leaf; each is out of the room the beat they reach it (`sweep`).
    const out = (id: number): Step[] => [this.now(() => this.walk(id, this.tile(S.doorWest))), this.wait(H.file)];
    const outside = (ids: number[]): Step => (since) => ids.every((id) => this.gone.includes(id)) || since >= HUB.most;
    const last = crowd[crowd.length - 1]!;
    this.leaving = crowd;
    this.play(
      [
        this.say(X.bell),
        this.wait(H.bell),
        face(ROOK_ID, this.tile(S.doorWest)),
        ...crowd.flatMap(out),
        outside(crowd.slice(0, -1)),
        // She comes in against the last of them.
        this.now(() => show(SOLENNE_ID)),
        face(SOLENNE_ID, ROOK_ID),
        face(ROOK_ID, SOLENNE_ID),
        outside([last]),
        this.now(() => void (this.gone.includes(last) || this.gone.push(last))),
        // She crosses to her place east of Rook, and stands turned to him.
        this.now(() => this.walk(SOLENNE_ID, this.tile(S.solenneLast))),
        (since) => ((at) => (this.player(SOLENNE_ID).pos.x === at.x && this.player(SOLENNE_ID).pos.y === at.y) || since >= HUB.most)(this.tile(S.solenneLast)),
        face(SOLENNE_ID, ROOK_ID),
        this.now(() => this.show("hub-hand-again")),
        this.say(X.handAgain),
        this.wait(H.hand),
        // Her hand stays out while the Fixer's news is said (the story thread's plan for the end, 8 Dec).
        this.say(X.news),
        face(FIXER_ID, ROOK_ID),
        face(SOLENNE_ID, ROOK_ID),
        face(ROOK_ID, FIXER_ID),
        // The looks, silent: the Fixer's eyes to Rook, then hers; Rook, his hand on the shuttered lantern.
        this.now(() => this.show("how-much-looks")),
        this.wait(H.twoLooks),
        this.now(() => this.show("how-much-weighs")),
        this.wait(H.weighs),
        this.now(() => void (this.strip = null)),
        this.wait(H.breath),
        // She turns to the Fixer as she says it. The room does not wait for its box to close: it ends on her (Ladi's ruling
        // for the end of Part 2, "End on her."), the black coming while the box is still open.
        face(SOLENNE_ID, FIXER_ID),
        this.now(() => void this.lines.push({ who: X.price.who, text: X.price.text, talk: true, ...(voiced(X.price.who, X.price.text) ? {} : { quiet: true }), draft: true })),
        this.wait(H.price),
      ],
      () => void (this.done = true),
    );
  }

  onTick() {
    const g = this.game;
    if (this.done || this.out) return;
    g.step();
    this.sweep();
    if (this.script.length) {
      // As many steps as finish this beat, then one that waits.
      while (this.script.length && this.script[0]!(this.beats++)) this.script.shift(), (this.beats = 0);
      if (!this.script.length) {
        const then = this.then;
        this.then = null;
        then?.();
      }
    } else this.free();
    this.broadcast();
  }

  /** The last night: whoever of the crowd has reached the street door is out. */
  private sweep() {
    const door = this.tile(HUB.spots.doorWest);
    for (const id of this.leaving) {
      const p = this.player(id);
      if (!this.gone.includes(id) && p.pos.x === door.x && p.pos.y === door.y) this.gone.push(id);
    }
  }

  // ------------------------------------------------------------------ the list

  /** The rows now: the open questions, then Rook asking for the work. */
  private rows() {
    const v = this.visit;
    if (v === 4) return [];
    return [...hubList(v, this.asked, { gate: this.opts.gate ?? true, sign: !!this.opts.sign }).map((q) => ({ q, ask: q.ask })), { q: null, ask: HUB_WORK[v].ask }];
  }

  /** The street door is open: the second and third visits, while he walks free (engine/street.ts). */
  private doorOpen() {
    return STREET.from > 0 && this.visit >= STREET.from && this.visit <= 3 && !this.script.length && !this.done;
  }

  /** Walking free: at the Fixer, the visit's own question first, then the list. */
  private free() {
    const rook = this.player(ROOK_ID), near = cheb(rook.pos, this.player(FIXER_ID).pos);
    if (this.goingOut && rook.action.kind !== "walk") {
      this.goingOut = false;
      if (rook.pos.y >= this.tile(HUB.spots.doorWest).y) return void (this.out = true);
    }
    if (near > HUB.reach) this.dismissed = false;
    if (rook.action.kind === "walk") return;
    if (near > HUB.reach || this.dismissed) return;
    this.going = false;
    this.facing.set(ROOK_ID, FIXER_ID);
    // A row that is always asked first (the way up, on the first night).
    const first = HUB_QS.find((q) => q.opens && q.visit === this.visit && !this.asked.includes(q.id));
    if (first && !this.opened) return (this.opened = true), this.asked.push(first.id), this.play([this.say({ who: "Rook", text: first.ask }, ...first.answer)], () => {});
    const opener = HUB_OPENER[this.visit];
    if (opener && !this.opened) return (this.opened = true), this.play([this.say(...opener)], () => {});
    this.listOpen = true;
  }

  private act(msg: Extract<ClientMsg, { t: "act" }>) {
    if (this.done || this.script.length) return;
    const g = this.game, action = cleanAction(msg.action, g);
    if (!action) return;
    // Walking off is a "not now".
    if (this.listOpen) (this.listOpen = false), (this.dismissed = true);
    this.going = this.goingOut = false;
    if (action.kind !== "walk") return void g.command(ROOK_ID, { action: { kind: "idle" } });
    // A tap on the street door or past it, while it is open: to the door, and out onto the street.
    if (this.doorOpen() && action.to.y > this.tile(HUB.spots.doorWest).y) {
      this.goingOut = true;
      return void g.command(ROOK_ID, { action: { kind: "walk", to: this.open(this.tile(action.to.x <= this.tile(HUB.spots.doorWest).x ? HUB.spots.doorWest : HUB.spots.doorEast)) } });
    }
    const to = action.to, fixer = this.player(FIXER_ID).pos;
    // A tap on the Fixer (or on his counter behind him): up to him, and the list.
    if (cheb(to, fixer) <= 1 && !(to.x === this.player(ROOK_ID).pos.x && to.y === this.player(ROOK_ID).pos.y)) {
      this.dismissed = false;
      this.going = true;
      if (cheb(this.player(ROOK_ID).pos, fixer) <= HUB.reach) return void g.command(ROOK_ID, { action: { kind: "idle" } });
      return void g.command(ROOK_ID, { action: { kind: "walk", to: this.open(this.tile(HUB.spots.rookAtCounter)) } });
    }
    // Ground he cannot stand on (a wall, the table, the stair): the nearest he can.
    g.command(ROOK_ID, { action: { kind: "walk", to: g.board.passable(to, Mover.Walker) ? to : this.open(pt(to.x, to.y)) } });
  }

  private answer(yes: boolean, pick: number) {
    if (!this.listOpen || this.script.length || this.done) return;
    this.listOpen = false;
    if (!yes) return (this.dismissed = true), this.broadcast();
    const rows = this.rows(), row = rows[pick];
    if (!row) return;
    const rook = (text: string): HubLine => ({ who: "Rook", text });
    if (row.q) {
      const q = row.q;
      this.asked.push(q.id);
      this.play([this.say(rook(q.ask), ...q.answer)], () => {});
    } else {
      // Rook asks for the work: the job starts.
      const w = HUB_WORK[this.visit as 1 | 2 | 3];
      this.play([this.say(rook(w.ask), ...w.lines)], () => void (this.done = true));
    }
    this.broadcast();
  }

  // ------------------------------------------------------------------ board

  private tile(at: XY): Pt {
    const t = hubTile(at);
    return pt(t.x, t.y);
  }
  private put(id: number, at: XY) {
    const p = this.player(id);
    p.pos = p.prev = this.open(this.tile(at), id);
    p.run = false;
  }
  /** The tile, or the nearest open one to it that nobody in the room stands on. */
  private open(t: Pt, me = ROOK_ID): Pt {
    const g = this.game;
    const ok = (q: Pt) => g.board.inside(q) && g.board.passable(q, Mover.Walker) && !g.players.some((p) => p.id !== me && !this.gone.includes(p.id) && p.pos.x === q.x && p.pos.y === q.y);
    if (ok(t)) return t;
    for (let r = 1; r <= 6; r++) {
      let best: Pt | null = null, bd = Infinity;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const q = pt(t.x + dx, t.y + dy);
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !ok(q)) continue;
          const d = Math.hypot(dx, dy);
          if (d < bd) (best = q), (bd = d);
        }
      if (best) return best;
    }
    return t;
  }
  private walk(id: number, to: Pt) {
    this.game.command(id, { action: { kind: "walk", to } });
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  // ------------------------------------------------------------------ wire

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

  private looks() {
    const out: { id: number; x: number; y: number }[] = [];
    for (const [id, on] of this.facing) {
      if (this.gone.includes(id)) continue;
      const at = typeof on === "number" ? this.player(on).pos : on;
      out.push({ id, x: at.x, y: at.y });
    }
    return out;
  }

  storyView(): StoryView {
    const f = this.player(FIXER_ID).pos, free = !this.script.length && !this.done, rows = this.listOpen ? this.rows() : [];
    return {
      run: HUB.title, movement: 0, title: HUB.title, ring: null, mark: null, kes: 0, rival: null, note: "",
      ...(this.strip ? { panels: { ...this.strip } } : {}),
      hub: {
        ...(this.filming && !this.filming.ended ? { film: HUB.film! } : {}),
        visit: this.visit,
        fixer: { x: f.x, y: f.y, ...(free && this.visit !== 4 && !this.listOpen ? { live: true as const } : {}) },
        looks: this.looks(),
        ...(rows.length ? { ask: { text: HUB.ask.text, choices: rows.map((r) => r.ask), no: HUB.ask.no } } : {}),
        ...(this.gone.length ? { gone: [...this.gone] } : {}),
        ...(this.script.length ? { held: true as const } : {}),
        ...(this.coin >= 0 ? { coin: { tick: this.coin, from: FIXER_ID, to: ROOK_ID } } : {}),
        asked: [...this.asked],
        ...(this.doorOpen() && !this.listOpen ? { door: { ...this.tile(HUB.spots.doorWest) }, goal: STREET.hubGoal } : {}),
        ...(this.out ? { out: true as const } : {}),
        ...(this.done ? { done: true as const } : {}),
      },
    };
  }

  view(): RoomView {
    return {
      code: "STORY", ...storyRoomBase(), phase: "playing", host: ROOK_ID, shrine: HUB.shrine, teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
      countdown: 0, lastScores: null, roundTicks: this.game.roundTicks, story: this.storyView(),
    };
  }

  /** The debug menu's "win": on to the next piece. */
  debug(cmd: "win") {
    if (cmd === "win") (this.done = true), this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, held: this.script.length > 0, listOpen: this.listOpen, rows: this.rows().map((r) => r.ask), asked: this.asked, gone: this.gone, coin: this.coin, done: this.done, out: this.out, opened: this.opened, ids: { rook: ROOK_ID, fixer: FIXER_ID, her: SOLENNE_ID, crowd: CROWD_ID } };
  }
}

const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
