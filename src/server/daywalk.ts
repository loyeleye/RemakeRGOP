// Arc 1 Part 2, the day walk between runs 5 and 6 (engine/daywalk.ts has the shape, the lines and whose they are).
// One room per stretch. Rook is the player's; Solenne walks the road ahead and never stops for him or turns (she
// slows when he hangs back); Fen walks behind her until the rise and beside Rook from then on. Things by the road
// answer a tap, a wait or a visit with optional lore. Stretch 4 has the fork: down the side path a sign, and at the
// sign the one scene of the walk (Fen runs back for him, she walks in for Fen, seven lines over the sign's pictures).
// Nothing fails. The stretch ends when he reaches its far end (stretch 4: when he comes up to her at the dead brazier).

import { voiced } from "../engine/voiced.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { Mover, pt, type Pt } from "../engine/board.js";
import { DAYWALK, DAYWALK_SIGN, DAYWALK_THINGS, pathY, roadY, type Stretch, type WalkLine, type WalkThing } from "../engine/daywalk.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import { panelTicks, type PanelsId } from "../engine/panels.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";

const ROOK_ID = 1, SOLENNE_ID = 2, FEN_ID = 3;
type Phase = "none" | "words" | "in" | "talk" | "back" | "over";
/** The sign scene's talk, in order: a set of pictures with its lines on them, or lines over the map. */
const TALK: ({ panels: PanelsId } | { lines: [number, number] })[] = [{ panels: "dw-sign-l1" }, { panels: "dw-sign-l23" }, { lines: [3, 5] }, { panels: "dw-sign-l6" }, { panels: "dw-sign-l7" }, { panels: "dw-sign-hold" }];

export class DayWalkRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  /** Lines waiting their turn, and the tick the next may go. */
  private queue: WalkLine[] = [];
  private queueAt = 0;
  /** Where she is along the road (its column, a fraction). */
  private herX = 0;
  /** Fen walks beside Rook (from the rise on). */
  private beside = false;
  /** The lift talk has been said. */
  private talked = false;
  /** Taps answered per thing; the things whose wait line and visit line have been said. */
  private taps = new Map<string, number>();
  private waited = new Set<string>();
  private explored = new Set<string>();
  /** A thing he is walking up to, to be answered on arrival. Ticks he has stood still. */
  private going: WalkThing | null = null;
  private idle = 0;
  private last: Pt = pt(0, 0);
  /** The rise's far view has shown. Fen is at the hamlet's doorway. */
  private risen = false;
  private atDoor = false;
  /** Story panels up: the room waits while they show. */
  private panels: { id: PanelsId; n: number; ticks: number } | null = null;
  private panelsN = 0;
  /** The sign scene: its phase, her way in (tiles) and how far along it she is, the shapes stepped back, the talk's step, Fen's picture shown, the cold lifted. */
  private phase: Phase = "none";
  private route: Pt[] = [];
  private routeAt = 0;
  private stepped = false;
  private talkAt = 0;
  private boyShown = false;
  private warm = false;
  private byWait = false;
  /** Stretch 4: the tick he came up to her at the brazier, or -1. */
  private metAt = -1;
  private done = false;

  /** One tile a beat, at DAYWALK.speed of a run's walk. */
  beatMs = TICK_MS / DAYWALK.speed;
  /** Played as part of Part 2's chain: the end hands on to the page. */
  chain = false;

  constructor(
    readonly n: Stretch = 1,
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
        send({ t: "welcome", you: ROOK_ID, token: "" });
        return this.begin();
      case "act":
        return this.act(msg);
      case "panels":
        if (this.panels && msg.done === this.panels.n) (this.panels = null), this.broadcast();
        return;
    }
  }

  begin() {
    const D = DAYWALK, n = this.n;
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, { id: SOLENNE_ID, guild: 0 as Guild, name: "Solenne" }, { id: FEN_ID, guild: 0 as Guild, name: "Fen" }];
    // No wisps and a clock that never runs out.
    this.game = new Game(shrineById(D.shrine(n)), roster, this.seed(), [0, 0], 1e9);
    this.herX = D.startX + D.her.lead;
    this.beside = n >= 3;
    const put = (id: number, x: number, y: number) => {
      const p = this.player(id);
      p.pos = p.prev = pt(x, y);
      p.run = false;
    };
    put(ROOK_ID, D.startX, roadY(n, D.startX));
    put(SOLENNE_ID, Math.round(this.herX), roadY(n, Math.round(this.herX)));
    if (this.beside) put(FEN_ID, D.startX, roadY(n, D.startX) + 1);
    else put(FEN_ID, Math.round(this.herX - D.fenBack - 0.5), roadY(n, Math.round(this.herX - D.fenBack - 0.5)));
    this.last = this.rook().pos;
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  onTick() {
    const g = this.game;
    if (this.done) return;
    // Story panels up: the room waits for the client, or `panelTicks` at most.
    if (this.panels) {
      if (++this.panels.ticks <= Math.ceil((panelTicks(this.panels.id) * TICK_MS) / this.beatMs)) return;
      this.panels = null;
    }
    g.step();
    const rook = this.rook();
    this.idle = rook.pos.x === this.last.x && rook.pos.y === this.last.y && rook.action.kind !== "walk" ? this.idle + 1 : 0;
    if (this.phase === "back" && (rook.pos.x !== this.last.x || rook.pos.y !== this.last.y)) (this.phase = "over"), (this.warm = true);
    this.last = rook.pos;
    if (this.n === 4 && (this.phase === "words" || this.phase === "in" || this.phase === "talk")) this.scene();
    else if (!(this.phase === "back" && this.walkBack())) this.follow();
    this.fen();
    this.things();
    this.say();
    this.ending();
    this.broadcast();
  }

  // ------------------------------------------------------------------ the follow

  /** He has left the road for the side path (stretch 4). */
  private onPath() {
    const p = this.rook().pos, F = DAYWALK.fork;
    return this.n === 4 && p.x >= F.x && p.y < roadY(4, p.x) - 2;
  }

  /** Her pace this beat: her own while he is near, slowing as he hangs back, never stopping and never turning. */
  private follow() {
    const D = DAYWALK, H = D.her, rook = this.rook().pos, gap = this.herX - rook.x;
    const path = this.onPath();
    const k = path ? 1 : Math.min(1, Math.max(0, (gap - H.near) / (H.far - H.near)));
    const end = this.n === 4 ? (path ? Math.min(D.fork.brazier - 1, D.fork.x + D.fork.mark) : D.fork.brazier - 1) : D.w - 2;
    if (this.herX < end) this.herX = Math.min(end, this.herX + H.pace * (1 - k * (1 - H.slow)));
    this.place(SOLENNE_ID, this.roadTile(this.herX));
    // The lift talk, on the move: the first time he is close, or at the mark if he never is.
    if (this.n === 1 && !this.talked && (gap <= D.talk.gap || rook.x >= D.startX + (D.endX - D.startX) * D.talk.mark)) (this.talked = true), this.queue.push(...D.lift);
  }

  private roadTile(x: number): Pt {
    const cx = Math.max(0, Math.min(DAYWALK.w - 1, Math.round(x)));
    return pt(cx, roadY(this.n, cx));
  }

  /** Put somebody on a tile, this beat's step. */
  private place(id: number, to: Pt) {
    const p = this.player(id);
    if (this.game.players.some((q) => q.id !== id && q.pos.x === to.x && q.pos.y === to.y)) return;
    p.prev = p.pos;
    p.pos = to;
  }

  /** Fen: behind her until the rise; beside Rook after; with her while Rook is down the side path; at the doorway while Rook is in the hamlet's yard. */
  private fen() {
    const D = DAYWALK, g = this.game, rook = this.rook(), fen = this.player(FEN_ID);
    if (this.n === 4 && this.phase !== "none" && this.phase !== "over") return;
    if (this.n === 2 && !this.beside && rook.pos.x >= D.rise.at[0] + 8) this.beside = true;
    if (!this.beside || (this.onPath() && this.phase === "none")) {
      if (fen.action.kind === "walk") g.command(FEN_ID, { action: { kind: "idle" } });
      const want = this.roadTile(this.herX - D.fenBack - 0.5);
      // Coming back from beside Rook, he walks to his place behind her.
      if (cheb(fen.pos, want) > 2) return void g.command(FEN_ID, { action: { kind: "walk", to: want } });
      return this.place(FEN_ID, want);
    }
    if (this.n === 3) {
      const off = Math.abs(rook.pos.y - roadY(3, rook.pos.x)) >= 2 && rook.pos.x >= D.hamlet.x0 && rook.pos.x <= D.hamlet.x1;
      if (off) this.atDoor = true;
      else if (this.atDoor && rook.pos.x > D.hamlet.door[0] + 6) this.atDoor = false;
      if (this.atDoor) {
        const door = pt(D.hamlet.door[0], D.hamlet.door[1] + 1);
        if (cheb(fen.pos, door) > 0 && fen.action.kind !== "walk") g.command(FEN_ID, { action: { kind: "walk", to: door } });
        return;
      }
    }
    this.toRook();
  }

  /** Fen to the open tile at Rook's side. */
  private toRook() {
    const g = this.game, rook = this.rook(), fen = this.player(FEN_ID);
    if (cheb(fen.pos, rook.pos) <= 1 && rook.action.kind !== "walk") {
      if (fen.action.kind === "walk") g.command(FEN_ID, { action: { kind: "idle" } });
      return;
    }
    const side = [pt(rook.pos.x, rook.pos.y + 1), pt(rook.pos.x, rook.pos.y - 1), pt(rook.pos.x - 1, rook.pos.y)].find((q) => this.open(q, FEN_ID));
    if (side) g.command(FEN_ID, { action: { kind: "walk", to: side } });
  }

  // ------------------------------------------------------------------ things by the road

  private act(msg: Extract<ClientMsg, { t: "act" }>) {
    if (this.done || (this.phase !== "none" && this.phase !== "back" && this.phase !== "over")) return;
    const g = this.game, D = DAYWALK;
    const action = cleanAction(msg.action, g);
    const to = action?.kind === "walk" ? action.to : null;
    this.going = null;
    if (to) {
      const thing = DAYWALK_THINGS[this.n].find((t) => cheb(pt(t.at[0], t.at[1]), to) <= 1 && (t.taps.length > 0 || t.kind === "sign"));
      if (thing) {
        const at = pt(thing.at[0], thing.at[1]);
        if (cheb(this.rook().pos, at) <= D.reach) return g.command(ROOK_ID, { action: { kind: "idle" } }), this.answer(thing);
        this.going = thing;
        return void g.command(ROOK_ID, { action: { kind: "walk", to: this.besideOpen(at, this.rook().pos) } });
      }
      // The soft wall past the sign: he goes no further.
      if (this.n === 4 && to.x > DAYWALK_SIGN[0] + D.fork.wall && to.y < roadY(4, to.x) - 4) return;
      if (!g.board.passable(to, Mover.Walker)) return;
    }
    g.command(ROOK_ID, { action });
  }

  private answer(thing: WalkThing) {
    if (thing.kind === "sign") return void (this.phase === "none" && this.readSign(false));
    if (this.busy()) return;
    const k = this.taps.get(thing.id) ?? 0, lines = thing.taps[k];
    if (!lines) return;
    this.taps.set(thing.id, k + 1);
    this.queue.push(...lines);
  }

  private things() {
    const D = DAYWALK, rook = this.rook().pos;
    if (this.going && cheb(rook, pt(this.going.at[0], this.going.at[1])) <= D.reach) {
      const t = this.going;
      this.going = null;
      this.answer(t);
    }
    for (const t of DAYWALK_THINGS[this.n]) {
      const d = cheb(rook, pt(t.at[0], t.at[1]));
      if (t.wait && !this.waited.has(t.id) && d <= D.waitNear && this.idle >= this.T(D.waitSec) && !this.busy()) this.waited.add(t.id), this.queue.push(...t.wait);
      if (t.explore && !this.explored.has(t.id) && d <= D.waitNear && !this.busy()) this.explored.add(t.id), this.queue.push(...t.explore);
      // The sign's words come up by themselves if he stands at it.
      if (t.kind === "sign" && this.phase === "none" && d <= D.waitNear && this.idle >= this.T(D.fork.idleSec)) this.readSign(true);
    }
    // The rise: its far view, once; Fen comes to stand beside him from here on.
    if (this.n === 2 && !this.risen && Math.hypot(rook.x - D.rise.at[0], rook.y - D.rise.at[1]) <= D.rise.r) (this.risen = true), (this.beside = true), this.show("dw-rise");
  }

  // ------------------------------------------------------------------ the sign

  private readSign(byWait: boolean) {
    this.phase = "words";
    this.byWait = byWait;
    this.going = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
    this.show("dw-sign");
  }

  /** The scene at the sign, a beat at a time (the panels pause it while they show). */
  private scene() {
    const g = this.game, F = DAYWALK.fork, rook = this.rook(), fen = this.player(FEN_ID), her = this.player(SOLENNE_ID);
    if (this.phase === "words") {
      // The words read: Fen runs back for him, and she walks in for Fen, from wherever each is.
      this.phase = "in";
      const from = Math.round(this.herX);
      this.route = [];
      for (let x = from; x >= F.x; x--) this.route.push(pt(x, roadY(4, x)));
      const stand = this.behind();
      for (let i = 1; F.x + i < stand.x; i++) this.route.push(pt(F.x + i, pathY(i)));
      this.route.push(stand);
      this.routeAt = 0;
    }
    if (this.phase === "in") {
      // Fen at a run; the picture of him as he gets there.
      if (cheb(fen.pos, rook.pos) > 1) this.toRook();
      else if (!this.boyShown) return (this.boyShown = true), g.command(FEN_ID, { action: { kind: "idle" } }), void this.show("dw-sign-boy");
      const left = this.route.length - 1 - this.routeAt;
      // The shapes step back as she comes.
      if (!this.stepped && left <= F.stepback) {
        if (!this.boyShown) return (this.boyShown = true), void this.show("dw-sign-boy");
        return (this.stepped = true), void this.show("dw-sign-stepback");
      }
      this.routeAt = Math.min(this.route.length - 1, this.routeAt + DAYWALK.her.pace);
      this.place(SOLENNE_ID, this.route[Math.round(this.routeAt)]!);
      if (this.routeAt >= this.route.length - 1) (this.phase = "talk"), (this.talkAt = 0);
      return;
    }
    if (this.phase === "talk") {
      if (this.busy()) return;
      const st = TALK[this.talkAt++];
      if (!st) {
        // Back: she is already walking; Fen follows three steps and waits for him.
        this.phase = "back";
        this.herX = F.x;
        const i = Math.max(1, Math.round(her.pos.x - F.x) - 3);
        g.command(FEN_ID, { action: { kind: "walk", to: pt(F.x + i, pathY(i) + 1) } });
        return;
      }
      if ("panels" in st) this.show(st.panels);
      else this.queue.push(...DAYWALK.sign.lines.slice(st.lines[0], st.lines[1]));
    }
  }

  /** Where she stops: behind the two of them, on the path's near side. */
  private behind(): Pt {
    const rook = this.rook().pos;
    for (const q of [pt(rook.x - 2, rook.y + 1), pt(rook.x - 2, rook.y), pt(rook.x - 1, rook.y + 2), pt(rook.x - 2, rook.y + 2), pt(rook.x - 3, rook.y + 1)]) if (this.open(q, SOLENNE_ID)) return q;
    return pt(rook.x - 2, rook.y + 1);
  }

  /** After the scene she walks back up the path to the road, then on as before. */
  private walkBack() {
    const her = this.player(SOLENNE_ID), F = DAYWALK.fork;
    if (her.pos.y >= roadY(4, her.pos.x) - 1 || her.pos.x <= F.x) return false;
    const i = Math.max(0, her.pos.x - F.x - 1);
    this.place(SOLENNE_ID, pt(F.x + i, i ? pathY(i) : roadY(4, F.x)));
    return true;
  }

  // ------------------------------------------------------------------ lines

  private T(sec: number) {
    return Math.max(1, Math.round((sec * 1000) / this.beatMs));
  }

  private busy() {
    return this.queue.length > 0 || this.game.tick < this.queueAt || !!this.panels;
  }

  /** The next waiting line, once the one before has had its time. */
  private say() {
    const g = this.game, D = DAYWALK;
    if (!this.queue.length || g.tick < this.queueAt) return;
    const l = this.queue.shift()!, has = voiced(l.who, l.text);
    this.lines.push({ who: l.who, text: l.text, player: l.who === "Rook" ? ROOK_ID : SOLENNE_ID, ...(l.thought ? { thought: true as const } : {}), ...(has && !l.thought ? {} : { quiet: true as const }), ...(l.draft ? { draft: true as const } : {}) });
    this.queueAt = g.tick + this.T(Math.max(D.lineSec + l.text.length * D.perChar, has ? VOICE_SECONDS[`${l.who}|${l.text}`]! + D.afterClip : 0));
  }

  private show(id: PanelsId) {
    this.panels = { id, n: ++this.panelsN, ticks: 0 };
  }

  // ------------------------------------------------------------------ the end

  private ending() {
    const D = DAYWALK, rook = this.rook().pos, g = this.game;
    if (this.n < 4) {
      if (rook.x >= D.endX && !this.busy()) this.done = true;
      return;
    }
    const her = this.player(SOLENNE_ID).pos;
    if (this.metAt < 0 && her.x >= D.fork.brazier - 1 && cheb(rook, her) <= D.fork.meet && !this.onPath()) this.metAt = g.tick;
    if (this.metAt >= 0 && g.tick - this.metAt >= this.T(D.fork.beatSec) && !this.busy()) this.done = true;
  }

  // ------------------------------------------------------------------ board

  private open(q: Pt, me: number) {
    const g = this.game;
    return g.board.inside(q) && g.board.passable(q, Mover.Walker) && !g.players.some((p) => p.id !== me && p.pos.x === q.x && p.pos.y === q.y);
  }

  /** The open tile next to `at` nearest `from`. */
  private besideOpen(at: Pt, from: Pt): Pt {
    let best: Pt = at, bd = Infinity;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const q = pt(at.x + dx, at.y + dy);
        if (!this.open(q, ROOK_ID) && !(q.x === from.x && q.y === from.y)) continue;
        const d = Math.hypot(q.x - from.x, q.y - from.y);
        if (d < bd) (best = q), (bd = d);
      }
    return best;
  }

  private rook() {
    return this.player(ROOK_ID);
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }

  // ------------------------------------------------------------------ wire

  private flush() {
    if (!this.lines.length) return;
    const lines = this.lines;
    this.lines = [];
    this.send?.({ t: "say", lines });
  }

  private broadcast() {
    this.flush();
    this.send?.({ t: "room", room: this.view() });
    this.send?.({ t: "tick", snap: this.game.snapshot(), tickMs: this.beatMs });
  }

  private endClock() {
    this.stop?.();
    this.stop = null;
  }

  /** Who faces where while they stand. She faces down the road, always, but at the sign (the boy) and at the brazier (him). */
  private looks() {
    const D = DAYWALK, rook = this.rook().pos, her = this.player(SOLENNE_ID).pos, fen = this.player(FEN_ID).pos;
    const out: { id: number; x: number; y: number }[] = [];
    const inScene = this.phase === "in" || this.phase === "talk";
    if (this.metAt >= 0) out.push({ id: SOLENNE_ID, x: rook.x, y: rook.y });
    else if (this.phase === "talk") out.push({ id: SOLENNE_ID, x: fen.x, y: fen.y });
    else if (!inScene) out.push({ id: SOLENNE_ID, x: her.x + 6, y: roadY(this.n, Math.min(D.w - 1, her.x + 6)) });
    if (inScene || this.phase === "back") out.push({ id: FEN_ID, x: rook.x, y: rook.y });
    else if (this.onPath()) out.push({ id: FEN_ID, x: rook.x, y: rook.y });
    else if (this.atDoor) out.push({ id: FEN_ID, x: D.hamlet.door[0], y: D.hamlet.door[1] - 2 });
    else if (this.n === 2 && this.risen && Math.hypot(rook.x - D.rise.at[0], rook.y - D.rise.at[1]) <= D.rise.r + 2) out.push({ id: FEN_ID, x: DAYWALK_THINGS[2][0]!.at[0], y: DAYWALK_THINGS[2][0]!.at[1] - 6 });
    if (inScene) out.push({ id: ROOK_ID, x: DAYWALK_SIGN[0] + 8, y: DAYWALK_SIGN[1] - 3 });
    return out;
  }

  private walkView(): NonNullable<StoryView["daywalk"]> {
    const D = DAYWALK, F = D.fork, rook = this.rook().pos, [sx, sy] = DAYWALK_SIGN;
    const shapes: { x: number; y: number; h: number }[] = [];
    let cold = 0;
    if (this.n === 4) {
      const back = this.stepped ? F.back : 0;
      for (const [dx, dy, h] of F.shapes) shapes.push({ x: sx + dx + back, y: sy + dy - back * 0.5, h });
      if (rook.x >= D.startX + (F.brazier - D.startX) * F.dusk && !this.onPath()) for (const [x, y] of F.edge) shapes.push({ x, y, h: 1 });
      if (!this.warm) cold = Math.max(0, Math.min(1, 1 - (Math.hypot(rook.x - sx, rook.y - sy) - 1) / F.cold));
    }
    return {
      n: this.n,
      things: DAYWALK_THINGS[this.n].map((t) => ({ id: t.id, kind: t.kind, x: t.at[0], y: t.at[1], h: t.h, ...(t.taps.length > (this.taps.get(t.id) ?? 0) || (t.kind === "sign" && this.phase === "none") ? { live: true as const } : {}) })),
      shapes,
      cold,
      looks: this.looks(),
      ...(this.n === 4 ? { brazier: { x: F.brazier, y: roadY(4, F.brazier) - 2 } } : {}),
      ...(this.phase !== "none" && this.phase !== "back" && this.phase !== "over" ? { held: true as const } : {}),
      ...(this.done ? { done: true as const } : {}),
    };
  }

  storyView(): StoryView {
    return { run: DAYWALK.title, movement: 0, title: DAYWALK.title, ring: null, mark: null, kes: 0, rival: null, note: "", daywalk: this.walkView(), ...(this.panels ? { panels: { id: this.panels.id, n: this.panels.n } } : {}) };
  }

  view(): RoomView {
    return {
      code: "STORY",
      phase: "playing",
      host: ROOK_ID,
      shrine: DAYWALK.shrine(this.n),
      teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
      countdown: 0,
      lastScores: null,
      roundTicks: this.game.roundTicks,
      story: this.storyView(),
    };
  }

  /** The debug menu's "win": on to the next piece. */
  debug(cmd: "win") {
    if (cmd === "win") (this.done = true), this.broadcast();
  }

  /** For tests. */
  get state() {
    return { game: this.game, herX: this.herX, beside: this.beside, talked: this.talked, phase: this.phase, panels: this.panels, done: this.done, stepped: this.stepped, risen: this.risen, queue: this.queue, ids: { rook: ROOK_ID, her: SOLENNE_ID, fen: FEN_ID } };
  }
}

const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
