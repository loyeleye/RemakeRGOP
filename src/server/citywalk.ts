// Arc 1 Part 3, the lowgrounds city as a rough walk (engine/lowgrounds.ts): Rook alone on the streets at full size, to feel the
// scale. Nothing in it: no people, lights, cold, quests or fights, and nothing ends it. The room plays a window of the city and
// moves it as he walks (a new board, his place kept, his walk carried over); the debug menu jumps him to the map's places and
// sets his pace.

import { Mover, pt, type Pt } from "../engine/board.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { LOWGROUNDS, districtAt, jumpList, nearEdge, windowFor, windowId } from "../engine/lowgrounds.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1;

export class CityWalkRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  /** The window's corner in city tiles. */
  private ox = 0;
  private oy = 0;
  /** Where his walk was going, in city tiles (carried over when the window moves). */
  private goal: Pt | null = null;
  /** Window moves so far, and how long the last board took to build (ms), for the debug line. */
  moves = 0;
  buildMs = 0;
  pace = LOWGROUNDS.pace;

  constructor(
    private clock: Clock = realClock,
    private seed: () => number = () => Math.floor(Math.random() * 2 ** 31),
  ) {}

  get beatMs() {
    return TICK_MS / this.pace;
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

  begin() {
    this.place(LOWGROUNDS.start[0], LOWGROUNDS.start[1]);
    this.restartClock();
  }

  /** Puts him at a city tile (or the nearest open one), on a window round it. */
  place(x: number, y: number) {
    const w = windowFor(x, y);
    this.useWindow(w.ox, w.oy, pt(x, y));
    this.goal = null;
    this.broadcast();
  }

  /** A new board for the window at (ox, oy), with him at city tile `at` (or the nearest open tile to it). */
  private useWindow(ox: number, oy: number, at: Pt) {
    const t0 = performance.now();
    const shrine = shrineById(windowId(ox, oy));
    this.ox = ox;
    this.oy = oy;
    // No wisps and a clock that never runs out.
    this.game = new Game(shrine, [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }], this.seed(), [0, 0], { roundTicks: 1e9 });
    const me = this.rook();
    me.pos = me.prev = this.open(pt(at.x - ox, at.y - oy));
    me.run = false;
    this.buildMs = Math.round(performance.now() - t0);
  }

  private act(msg: Extract<ClientMsg, { t: "act" }>) {
    const g = this.game, action = cleanAction(msg.action, g);
    if (!action) return;
    if (action.kind !== "walk") return (this.goal = null), void g.command(ROOK_ID, { action: { kind: "idle" } });
    const to = this.open(action.to);
    this.goal = pt(to.x + this.ox, to.y + this.oy);
    g.command(ROOK_ID, { action: { kind: "walk", to } });
  }

  onTick() {
    const g = this.game, me = this.rook();
    g.step();
    if (me.action.kind !== "walk") this.goal = null;
    // Near an edge with more city past it: the window moves to centre on him, and his walk goes on from there.
    if (nearEdge(this.ox, this.oy, me.pos.x, me.pos.y)) {
      const at = pt(me.pos.x + this.ox, me.pos.y + this.oy), w = windowFor(at.x, at.y);
      if (w.ox !== this.ox || w.oy !== this.oy) {
        const goal = this.goal;
        this.useWindow(w.ox, w.oy, at);
        this.moves++;
        if (goal) {
          const to = pt(goal.x - w.ox, goal.y - w.oy);
          if (this.game.board.inside(to)) this.game.command(ROOK_ID, { action: { kind: "walk", to: this.open(to) } });
          else this.goal = null;
        }
      }
    }
    this.broadcast();
  }

  /** The tile if he can stand on it, else the nearest open one (a small search; the window is large). */
  private open(t: Pt): Pt {
    const b = this.game?.board;
    if (!b) return t;
    const ok = (q: Pt) => b.inside(q) && b.passable(q, Mover.Walker);
    if (ok(t)) return t;
    for (let r = 1; r < 40; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const q = pt(t.x + dx, t.y + dy);
          if (ok(q)) return q;
        }
    return t;
  }

  private rook() {
    return this.game.players.find((p) => p.id === ROOK_ID)!;
  }
  private restartClock() {
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
  }
  private endClock() {
    this.stop?.();
    this.stop = null;
  }
  private broadcast() {
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: this.beatMs });
  }

  storyView(): StoryView {
    const me = this.rook().pos, x = me.x + this.ox, y = me.y + this.oy;
    return {
      run: LOWGROUNDS.title, movement: 0, title: LOWGROUNDS.title, ring: null, mark: null, kes: 0, rival: null, note: "",
      citywalk: { at: { x, y }, origin: { x: this.ox, y: this.oy }, district: districtAt(x, y), pace: this.pace },
    };
  }

  view(): RoomView {
    return {
      code: "STORY", ...storyRoomBase(), phase: "playing", host: ROOK_ID, shrine: windowId(this.ox, this.oy), teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: false })),
      countdown: 0, lastScores: null, roundTicks: this.game.roundTicks, story: this.storyView(),
    };
  }

  /** The debug menu: "jump:<n>" to a place in the jump list, "pace:<x>" his pace. */
  debug(cmd: string) {
    const [k, v] = cmd.split(":");
    if (k === "jump") {
      const j = jumpList()[Number(v)];
      if (j) this.place(j.at[0], j.at[1]);
    }
    if (k === "pace" && Number(v) > 0) (this.pace = Number(v)), this.restartClock(), this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, origin: { x: this.ox, y: this.oy }, moves: this.moves, buildMs: this.buildMs, city: { x: this.rook().pos.x + this.ox, y: this.rook().pos.y + this.oy } };
  }
}
