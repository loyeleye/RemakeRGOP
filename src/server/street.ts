// Arc 1 Part 2, the Fixer's street (engine/street.ts has the shape and who is out): a free walk on the city's board,
// out of the hub and back. Rook is the player's. Nothing fails and nothing is needed: the Fixer's door ends it.

import { Mover, pt, type Pt } from "../engine/board.js";
import { CITY, CITY_PLACE, cityTile, type XY } from "../engine/city.js";
import { Game, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { STREET, STREET_AGAIN, STREET_AGAIN_TURNS, STREET_LINES, STREET_THOUGHT, streetAgainAt, type StreetVisit } from "../engine/street.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { voiced } from "../engine/voiced.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1, FIRST_ID = 2;
const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export class StreetRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  /** He is on his way to the Fixer's door, to go in. */
  private goingIn = false;
  /** Who he has stood with (their lines are said once). */
  private met: number[] = [];
  /** Who has gone indoors, and who is about to (at which tick). */
  private gone: number[] = [];
  private leaving: { ids: number[]; at: number }[] = [];
  private thought = false;
  private done = false;
  /** Who he tapped and is walking up to: only that makes anyone speak (Ladi, 5 Dec: "I didn't click on any of them intentionally and their dialogue was triggered"). */
  private target: number | null = null;
  /** The lines of the talk going on, each at its tick: one at a time, so a reply never lands on the line it answers (Ladi: "Fen didn't speak his line on Night 2 but Rook responded"). */
  private queue: { line: StoryLine; at: number }[] = [];
  private talkEnds = 0;
  /** How many of each one's later exchanges (STREET_AGAIN) have been said. */
  private again = new Map<number, number>();

  beatMs = STREET.beatMs;
  /** Played as part of Part 2's chain. */
  chain = false;

  constructor(
    readonly visit: StreetVisit = 2,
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
        if (msg.t === "hello") return (this.send = send), send({ t: "welcome", you: ROOK_ID, token: "" }), this.begin();
        if (msg.t === "act") return this.act(msg);
      },
      close: () => {
        this.send = null;
        this.endClock();
      },
    };
  }

  private get people() {
    return STREET.people[this.visit];
  }

  begin() {
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, ...this.people.map((p, i) => ({ id: FIRST_ID + i, guild: 0 as Guild, name: p.name }))];
    // No wisps and a clock that never runs out.
    this.game = new Game(shrineById(CITY.shrine), roster, this.seed(), [0, 0], { roundTicks: 1e9 });
    this.people.forEach((p, i) => this.put(FIRST_ID + i, p.at));
    this.put(ROOK_ID, CITY_PLACE.doors.fixer.stand);
    this.goingIn = this.done = false;
    this.met = [];
    this.gone = [];
    this.leaving = [];
    this.thought = false;
    this.target = null;
    this.queue = [];
    this.talkEnds = 0;
    this.again = new Map();
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  private act(msg: Extract<ClientMsg, { t: "act" }>) {
    if (this.done) return;
    const g = this.game, action = cleanAction(msg.action, g), me = this.player(ROOK_ID);
    if (!action) return;
    this.goingIn = false;
    this.target = null;
    if (action.kind !== "walk") return void g.command(ROOK_ID, { action: { kind: "idle" } });
    const to = action.to, door = cityTile(CITY_PLACE.doors.fixer.door), stand = cityTile(CITY_PLACE.doors.fixer.stand);
    // A tap on the Fixer's door (or the step in front of it, from somewhere else): to the door, and in.
    if (cheb(to, door) <= 1 && (to.x !== me.pos.x || to.y !== me.pos.y || (me.pos.x === stand.x && me.pos.y === stand.y))) {
      this.goingIn = true;
      return void g.command(ROOK_ID, { action: { kind: "walk", to: this.open(stand) } });
    }
    // A tap on someone: up to them.
    const who = g.players.find((p) => p.id !== ROOK_ID && !this.gone.includes(p.id) && p.pos.x === to.x && p.pos.y === to.y);
    this.target = who?.id ?? null;
    g.command(ROOK_ID, { action: { kind: "walk", to: this.open(this.inBox(who ? who.pos : to)) } });
  }

  onTick() {
    if (this.done) return;
    const g = this.game, me = this.player(ROOK_ID);
    g.step();
    const stand = cityTile(CITY_PLACE.doors.fixer.stand);
    if (this.goingIn && me.action.kind !== "walk") {
      if (cheb(me.pos, stand) <= 1) this.done = true;
      this.goingIn = false;
    }
    for (const l of this.leaving) if (g.tick >= l.at) this.gone.push(...l.ids.filter((id) => !this.gone.includes(id)));
    this.leaving = this.leaving.filter((l) => g.tick < l.at);
    // His thought as he walks the row, once.
    const T = STREET_THOUGHT[this.visit];
    if (T && !this.thought && !this.done && cheb(me.pos, stand) >= STREET.thoughtAt) (this.thought = true), this.lines.push({ who: T.who, text: T.text, player: ROOK_ID, thought: true, quiet: true, ...(T.draft ? { draft: true as const } : {}) });
    // The talk going on: each line at its time.
    for (const q of this.queue) if (g.tick >= q.at) this.lines.push(q.line);
    this.queue = this.queue.filter((q) => g.tick < q.at);
    // He has walked up to someone he tapped: what they say, once. A tap on one of two who stand together (Fen's mother by
    // Fen, the porter's son by the porter) reaches whichever of them has something to say. Passing by says nothing.
    if (!this.done && this.target != null && me.action.kind !== "walk" && g.tick >= this.talkEnds) {
      const at = this.player(this.target).pos;
      if (this.gone.includes(this.target) || cheb(at, me.pos) > STREET.reach) this.target = null;
      else {
        const lines = (i: number) => STREET_LINES[this.visit][this.people[i]!.name] ?? [];
        const open = (i: number) => !this.met.includes(FIRST_ID + i) && !this.gone.includes(FIRST_ID + i);
        const ti = this.target - FIRST_ID;
        const i = open(ti) && lines(ti).length ? ti : this.people.findIndex((_, j) => j !== ti && open(j) && lines(j).length && cheb(this.player(FIRST_ID + j).pos, at) <= 1);
        // Nothing first to say (or it is said): the one he tapped has their later exchanges, the next of them each tap, the last again.
        const more = STREET_AGAIN[this.visit][this.people[ti]!.name] ?? [], n = this.again.get(this.target) ?? 0;
        const later = i < 0 && more.length ? more[streetAgainAt(n, more.length, STREET_AGAIN_TURNS[this.visit][this.people[ti]!.name])]! : null;
        if (later) this.again.set(this.target, n + 1);
        this.target = null;
        if (i >= 0 || later) {
          const id = FIRST_ID + (i >= 0 ? i : ti);
          if (i >= 0) this.met.push(id);
          let sec = 0;
          for (const l of later ?? lines(i)) {
            const named = this.people.findIndex((q) => q.name === l.who), by = l.who === "Rook" ? ROOK_ID : named >= 0 ? FIRST_ID + named : id, at = g.tick + Math.ceil((sec * 1000) / this.beatMs);
            const line: StoryLine = { who: l.who, text: l.text, player: by, ...(l.thought ? { thought: true as const, quiet: true as const } : voiced(l.who, l.text) ? {} : { quiet: true as const }), ...(l.draft ? { draft: true as const } : {}) };
            if (sec === 0) this.lines.push(line);
            else this.queue.push({ line, at });
            sec += Math.max(STREET.read.base + l.text.length * STREET.read.perChar, (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0) + 0.5);
            // A line read, whoever it sends indoors goes in.
            if (l.in) this.leaving.push({ ids: this.people.flatMap((q, j) => (l.in!.includes(q.name) ? [FIRST_ID + j] : [])), at: g.tick + Math.ceil(((sec + STREET.door) * 1000) / this.beatMs) });
          }
          this.talkEnds = g.tick + Math.ceil((sec * 1000) / this.beatMs);
        }
      }
    }
    this.broadcast();
  }

  // ------------------------------------------------------------------ board

  private inBox(t: Pt): Pt {
    const B = STREET.box, a = cityTile([B.x0, B.y0]), b = cityTile([B.x1, B.y1]);
    return pt(Math.max(a.x, Math.min(b.x, t.x)), Math.max(a.y, Math.min(b.y, t.y)));
  }
  private put(id: number, at: XY) {
    const p = this.player(id);
    p.pos = p.prev = this.open(cityTile(at), id);
    p.run = false;
  }
  /** The tile, or the nearest open one to it in the street's stretch that nobody stands on. */
  private open(t: Pt, me = ROOK_ID): Pt {
    const g = this.game;
    const ok = (q: Pt) => g.board.inside(q) && g.board.passable(q, Mover.Walker) && !g.players.some((p) => p.id !== me && !this.gone.includes(p.id) && p.pos.x === q.x && p.pos.y === q.y) && this.inBox(q).x === q.x && this.inBox(q).y === q.y;
    if (ok(t)) return t;
    // The stretch is small: the open tile of it nearest the one asked for, that he can walk to.
    const B = STREET.box, a = cityTile([B.x0, B.y0]), b = cityTile([B.x1, B.y1]), from = this.player(me).pos;
    let best: Pt | null = null, bd = Infinity;
    for (let y = a.y; y <= b.y; y++)
      for (let x = a.x; x <= b.x; x++) {
        const q = pt(x, y), d = Math.hypot(x - t.x, y - t.y);
        if (d >= bd || !ok(q) || (me === ROOK_ID && this.game && (q.x !== from.x || q.y !== from.y) && !g.board.walkPath(from, q).length)) continue;
        (best = q), (bd = d);
      }
    return best ?? from;
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  // ------------------------------------------------------------------ wire

  /** Who faces what: someone near him looks his way (a glance only until he is with them; a nod holds), else at their own door's street. */
  private looks() {
    const me = this.player(ROOK_ID).pos, out: { id: number; x: number; y: number }[] = [];
    this.people.forEach((p, i) => {
      const at = this.player(FIRST_ID + i).pos, d = cheb(at, me);
      if (this.gone.includes(FIRST_ID + i)) return;
      const onHim = p.looks === "none" ? false : p.looks === "nod" ? d <= STREET.glance : d <= STREET.glance && d > STREET.reach;
      out.push(onHim ? { id: FIRST_ID + i, x: me.x, y: me.y } : { id: FIRST_ID + i, x: at.x, y: at.y - 3 });
    });
    const near = this.people.flatMap((_, i) => (this.gone.includes(FIRST_ID + i) ? [] : [this.player(FIRST_ID + i).pos])).find((q) => cheb(q, me) <= STREET.reach);
    if (near && this.player(ROOK_ID).action.kind !== "walk") out.push({ id: ROOK_ID, x: near.x, y: near.y });
    return out;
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
    const door = cityTile(CITY_PLACE.doors.fixer.stand);
    return {
      run: STREET.title, movement: 0, title: STREET.title, ring: null, mark: null, kes: 0, rival: null, note: "",
      street: {
        visit: this.visit,
        door: { x: door.x, y: door.y },
        people: this.people.flatMap((_, i) => (this.gone.includes(FIRST_ID + i) ? [] : [{ id: FIRST_ID + i, x: this.player(FIRST_ID + i).pos.x, y: this.player(FIRST_ID + i).pos.y }])),
        looks: this.looks(),
        goal: STREET.goal,
        ...(this.gone.length ? { gone: [...this.gone] } : {}),
        ...(this.done ? { done: true as const } : {}),
      },
    };
  }

  view(): RoomView {
    return {
      code: "STORY", ...storyRoomBase(), phase: "playing", host: ROOK_ID, shrine: CITY.shrine, teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
      countdown: 0, lastScores: null, roundTicks: this.game.roundTicks, story: this.storyView(),
    };
  }

  /** The debug menu's "win": back in. */
  debug(cmd: "win") {
    if (cmd === "win") (this.done = true), this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, done: this.done, met: this.met, gone: this.gone, ids: { rook: ROOK_ID, first: FIRST_ID } };
  }
}
