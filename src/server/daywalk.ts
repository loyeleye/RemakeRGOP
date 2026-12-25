// Arc 1 Part 2, the day walk between runs 5 and 6 (engine/daywalk.ts has the shape, the lines and whose they are).
// One room per stretch. Rook is the player's; Solenne walks the road ahead and never stops for him or turns (she
// slows when he hangs back); Fen walks behind her until the rise and beside Rook from then on. Things by the road
// answer a tap, a wait or a visit with optional lore. Stretch 4 has the fork: down the side path a sign, and at the
// sign the one scene of the walk (Fen runs back for him, she walks in for Fen, seven lines over the sign's pictures).
// Nothing fails. The stretch ends when he reaches its far end (stretch 4: when he comes up to her at the end of the road; run 6 has the dead brazier).

import { voiced } from "../engine/voiced.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { DIRS, Mover, pt, type Pt } from "../engine/board.js";
import { DAYWALK, DAYWALK_RISE, DAYWALK_SIGN, DAYWALK_THINGS, inZone, roadAt, roadY, walkSize, type Stretch, type WalkLine, type WalkThing } from "../engine/daywalk.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import { panelTicks, type PanelsId } from "../engine/panels.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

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
  /** A thing tapped while a line was up: answered when it ends. */
  private pending: WalkThing | null = null;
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
  /** Stretch 4: the tick he came up to her at the road's end, or -1. */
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
        if (this.panels && msg.done === this.panels.n) this.panelsOver(), this.broadcast();
        return;
    }
  }

  begin() {
    const D = DAYWALK, n = this.n;
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, { id: SOLENNE_ID, guild: 0 as Guild, name: "Solenne" }, { id: FEN_ID, guild: 0 as Guild, name: "Fen" }];
    // No wisps and a clock that never runs out.
    this.game = new Game(shrineById(D.shrine(n)), roster, this.seed(), [0, 0], { roundTicks: 1e9 });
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
    // After the first stretch he comes in already walking, so the cut between two stretches does not open on three people standing.
    if (n >= 2) this.game.command(ROOK_ID, { action: { kind: "walk", to: pt(D.startX + D.walkIn, roadY(n, D.startX + D.walkIn)) } });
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
      this.panelsOver();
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
    return this.n === 4 && p.x >= F.x - 1 && p.y < roadAt(4, p.x) - F.off;
  }

  /** Her pace this beat: her own while he is near, slowing as he hangs back, never stopping and never turning. */
  private follow() {
    const D = DAYWALK, H = D.her, rook = this.rook().pos, gap = this.herX - rook.x;
    const path = this.onPath();
    const k = path ? 1 : Math.min(1, Math.max(0, (gap - H.near) / (H.far - H.near)));
    const W = walkSize(this.n).w, end = this.n === 4 && path ? Math.max(Math.min(this.herX, W - 2), D.fork.mark) : W - 2;
    if (this.herX < end) this.herX = Math.min(end, this.herX + H.pace * (1 - k * (1 - H.slow)));
    this.place(SOLENNE_ID, this.roadTile(this.herX));
    // The lift talk, on the move: the first time he is close, or at the mark if he never is.
    if (this.n === 1 && !this.talked && (gap <= D.talk.gap || rook.x >= (W - 1) * D.talk.mark)) (this.talked = true), this.queue.push(...D.lift);
  }

  private roadTile(x: number): Pt {
    const cx = Math.max(0, Math.min(walkSize(this.n).w - 1, Math.round(x)));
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
    if (this.n === 2 && !this.beside && rook.pos.x >= D.rise.zone.x1 + D.rise.past) this.beside = true;
    if (!this.beside || (this.onPath() && this.phase === "none")) {
      if (fen.action.kind === "walk") g.command(FEN_ID, { action: { kind: "idle" } });
      const want = this.roadTile(this.herX - D.fenBack - 0.5);
      // Coming back from beside Rook, he walks to his place behind her.
      if (cheb(fen.pos, want) > 2) return void g.command(FEN_ID, { action: { kind: "walk", to: want } });
      return this.place(FEN_ID, want);
    }
    // At the rise he stands at its edge while Rook is in the pocket; in the hamlet, in the doorway while Rook is in the yard.
    const stand = this.n === 2 && this.risen && inZone(D.rise.zone, rook.pos) ? D.rise.fen : this.n === 3 && inZone(D.hamlet.yard, rook.pos) ? D.hamlet.door : null;
    this.atDoor = this.n === 3 && !!stand;
    if (stand) {
      const to = pt(stand[0], stand[1]);
      if (cheb(fen.pos, to) > 0 && fen.action.kind !== "walk") g.command(FEN_ID, { action: { kind: "walk", to } });
      return;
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
    this.going = this.pending = null;
    if (to) {
      const thing = DAYWALK_THINGS[this.n].find((t) => cheb(pt(t.at[0], t.at[1]), to) <= 1 && (t.taps.length > 0 || t.kind === "sign" || (t.kind === "view" && !this.risen)));
      if (thing) {
        const at = pt(thing.at[0], thing.at[1]);
        // Already in reach: answered now, and shown now (a picture set pauses the beat, so it cannot wait for one).
        if (cheb(this.rook().pos, at) <= D.reach) return g.command(ROOK_ID, { action: { kind: "idle" } }), this.answer(thing), this.broadcast();
        this.going = thing;
        return void g.command(ROOK_ID, { action: { kind: "walk", to: this.besideOpen(at, this.rook().pos) } });
      }
      // Ground he cannot stand on (most of what is beside the side path): he goes to the nearest he can, never nowhere.
      if (!g.board.passable(to, Mover.Walker)) {
        const near = this.nearestOpen(to);
        if (!near) return;
        return void g.command(ROOK_ID, { action: { kind: "walk", to: near } });
      }
    }
    g.command(ROOK_ID, { action });
  }

  /** The open tile nearest `to`, within DAYWALK.snap tiles; of equals, the one nearest him. */
  private nearestOpen(to: { x: number; y: number }): { x: number; y: number } | null {
    const b = this.game.board, me = this.rook().pos, R = DAYWALK.snap;
    let best: { x: number; y: number } | null = null, bd = Infinity;
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const q = { x: to.x + dx, y: to.y + dy };
        if (!b.inside(q) || !b.passable(q, Mover.Walker)) continue;
        const d = Math.hypot(dx, dy) + Math.hypot(q.x - me.x, q.y - me.y) * 0.001;
        if (d < bd) (bd = d), (best = q);
      }
    return best;
  }

  private answer(thing: WalkThing) {
    if (thing.kind === "sign") return void (this.phase === "none" && this.readSign(false));
    if (thing.kind === "view") return void this.riseView();
    // A tap while a line is up is kept, and answered when the line has had its time.
    if (this.busy()) return void (this.pending = thing);
    this.pending = null;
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
    if (this.pending && !this.busy()) this.answer(this.pending);
    for (const t of DAYWALK_THINGS[this.n]) {
      const d = cheb(rook, pt(t.at[0], t.at[1]));
      if (t.wait && !this.waited.has(t.id) && d <= D.waitNear && this.idle >= this.T(D.waitSec) && !this.busy()) this.waited.add(t.id), this.queue.push(...t.wait);
      if (t.explore && !this.explored.has(t.id) && d <= D.waitNear && !this.busy()) this.explored.add(t.id), this.queue.push(...t.explore);
      // The sign's words come up by themselves if he stands at it.
      if (t.kind === "sign" && this.phase === "none" && d <= D.waitNear && this.idle >= this.T(D.fork.idleSec)) this.readSign(true);
    }
    // The rise: walking up to the circle at its edge brings up the far view, once.
    const view = DAYWALK_THINGS[this.n].find((t) => t.kind === "view");
    if (view && !this.risen && cheb(rook, pt(view.at[0], view.at[1])) <= DAYWALK_RISE.near) this.riseView();
  }

  /** The far view from the rise, once: the picture (its tower and thread are tapped on it), and Fen comes to stand beside him from here on. */
  private riseView() {
    if (this.risen) return;
    this.risen = this.beside = true;
    this.going = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
    this.show("dw-rise");
  }

  // ------------------------------------------------------------------ the sign

  private readSign(byWait: boolean) {
    this.phase = "words";
    this.byWait = byWait;
    this.going = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
    // Tapped, the words stay up until he taps again; come up by themselves, they are timed.
    this.show(byWait ? "dw-sign-stood" : "dw-sign");
  }

  /** The scene at the sign, a beat at a time (the panels pause it while they show). */
  private scene() {
    const g = this.game, F = DAYWALK.fork, rook = this.rook(), fen = this.player(FEN_ID), her = this.player(SOLENNE_ID);
    if (this.phase === "words") {
      // The words read: Fen runs back for him, and she walks in for Fen, from wherever each is.
      this.phase = "in";
      this.route = this.way(her.pos, this.behind());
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
        this.route = this.way(her.pos, this.roadTile(F.x + 2));
        this.routeAt = 0;
        const three = this.route[Math.min(4, this.route.length - 1)];
        if (three) g.command(FEN_ID, { action: { kind: "walk", to: this.besideOpen(three, fen.pos) } });
        return;
      }
      if ("panels" in st) this.show(st.panels);
      else this.queue.push(...DAYWALK.sign.lines.slice(st.lines[0], st.lines[1]));
    }
  }

  /** Where she stops: two tiles from him, on the side she comes from. */
  private behind(): Pt {
    const rook = this.rook().pos, her = this.player(SOLENNE_ID).pos;
    let best = pt(rook.x - 2, rook.y + 2), bd = Infinity;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const q = pt(rook.x + dx, rook.y + dy);
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2 || !this.open(q, SOLENNE_ID)) continue;
        const d = Math.hypot(q.x - her.x, q.y - her.y);
        if (d < bd) (best = q), (bd = d);
      }
    return best;
  }

  /** The tiles of the shortest walk from one tile to another, both ends in. */
  private way(from: Pt, to: Pt): Pt[] {
    const b = this.game.board, W = b.width, d = new Int32Array(W * b.height).fill(-1), q: Pt[] = [to];
    d[to.y * W + to.x] = 0;
    for (let i = 0; i < q.length; i++) {
      const p = q[i]!;
      for (const dir of DIRS) {
        const n = pt(p.x + dir.x, p.y + dir.y);
        if (!b.inside(n) || d[n.y * W + n.x] !== -1 || !b.canStep(n, -dir.x, -dir.y, Mover.Walker)) continue;
        d[n.y * W + n.x] = d[p.y * W + p.x]! + 1;
        q.push(n);
      }
    }
    const out = [from];
    let at = from;
    while (d[at.y * W + at.x]! > 0) {
      const next = DIRS.map((dir) => pt(at.x + dir.x, at.y + dir.y)).find((n) => b.inside(n) && d[n.y * W + n.x] === d[at.y * W + at.x]! - 1 && b.canStep(at, dir0(at, n).x, dir0(at, n).y, Mover.Walker));
      if (!next) break;
      out.push((at = next));
    }
    return out;
  }

  /** After the scene she walks back up the path to the road, then on as before. */
  private walkBack() {
    if (this.routeAt >= this.route.length - 1) return false;
    this.routeAt = Math.min(this.route.length - 1, this.routeAt + DAYWALK.her.pace);
    const to = this.route[Math.round(this.routeAt)]!;
    this.place(SOLENNE_ID, to);
    if (this.routeAt >= this.route.length - 1) this.herX = to.x;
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
    this.lines.push({ who: l.who, text: l.text, player: l.who === "Rook" ? ROOK_ID : SOLENNE_ID, ...(l.thought ? { thought: true as const, ...(has ? { aloud: true as const } : {}) } : {}), ...(has ? {} : { quiet: true as const }), ...(l.draft ? { draft: true as const } : {}) });
    this.queueAt = g.tick + this.T(Math.max(D.lineSec + l.text.length * D.perChar, has ? VOICE_SECONDS[`${l.who}|${l.text}`]! + D.afterClip : 0));
  }

  /** The pictures are down. After the rise's far view, her line. */
  private panelsOver() {
    if (this.panels?.id === "dw-rise") this.queue.push(...DAYWALK_RISE.after);
    this.panels = null;
  }

  private show(id: PanelsId) {
    this.panels = { id, n: ++this.panelsN, ticks: 0 };
  }

  // ------------------------------------------------------------------ the end

  private ending() {
    const D = DAYWALK, rook = this.rook().pos, g = this.game;
    if (this.n < 4) {
      if (rook.x >= walkSize(this.n).w - D.endBefore && !this.busy()) this.done = true;
      return;
    }
    const her = this.player(SOLENNE_ID).pos;
    // By where she is along the road, not her tile: the boy may be standing on her last one.
    if (this.metAt < 0 && this.herX >= walkSize(4).w - 2 && this.phase !== "back" && cheb(rook, her) <= D.fork.meet && !this.onPath()) this.metAt = g.tick;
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

  /** Who faces where while they stand. She faces down the road, always, but at the sign (the boy) and at the road's end (him). */
  private looks() {
    const D = DAYWALK, rook = this.rook().pos, her = this.player(SOLENNE_ID).pos, fen = this.player(FEN_ID).pos;
    const out: { id: number; x: number; y: number }[] = [];
    const inScene = this.phase === "in" || this.phase === "talk";
    if (this.metAt >= 0) out.push({ id: SOLENNE_ID, x: rook.x, y: rook.y });
    else if (this.phase === "talk") out.push({ id: SOLENNE_ID, x: fen.x, y: fen.y });
    else if (!inScene) out.push({ id: SOLENNE_ID, x: her.x + 6, y: roadY(this.n, Math.min(walkSize(this.n).w - 1, her.x + 6)) });
    if (inScene || this.phase === "back") out.push({ id: FEN_ID, x: rook.x, y: rook.y });
    else if (this.onPath()) out.push({ id: FEN_ID, x: rook.x, y: rook.y });
    else if (this.atDoor) out.push({ id: FEN_ID, x: D.hamlet.door[0], y: D.hamlet.door[1] + 3 });
    else if (this.n === 2 && this.risen && inZone(D.rise.zone, rook)) out.push({ id: FEN_ID, x: DAYWALK_THINGS[2][0]!.at[0], y: DAYWALK_THINGS[2][0]!.at[1] - 8 });
    if (inScene) out.push({ id: ROOK_ID, x: D.fork.shapes[0]![0], y: D.fork.shapes[0]![1] });
    return out;
  }

  /** While the two of them come to him at the sign, the view holds him and whoever is still coming. */
  private eye(): { eye: { x: number; y: number; span: number } } | null {
    if (this.phase !== "words" && this.phase !== "in") return null;
    const E = DAYWALK.fork.eye, rook = this.rook().pos, all = [rook, this.player(FEN_ID).pos, this.player(SOLENNE_ID).pos];
    const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
    const span = Math.min(E.most, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + E.pad);
    // Never so far over that he leaves the picture.
    const keep = span / 2 - E.pad / 2, mid = (v: number[], r: number) => Math.max(r - keep, Math.min(r + keep, (Math.max(...v) + Math.min(...v)) / 2));
    return { eye: { x: mid(xs, rook.x), y: mid(ys, rook.y), span } };
  }

  private walkView(): NonNullable<StoryView["daywalk"]> {
    const D = DAYWALK, F = D.fork, rook = this.rook().pos, [sx, sy] = DAYWALK_SIGN;
    const shapes: { x: number; y: number; h: number }[] = [];
    let cold = 0;
    if (this.n === 4) {
      const back = this.stepped ? F.back : [0, 0];
      for (const [x, y, h] of F.shapes) shapes.push({ x: x + back[0]!, y: y + back[1]!, h });
      if (rook.x >= (walkSize(4).w - 1) * F.dusk && !this.onPath()) for (const [x, y] of F.edge) shapes.push({ x, y, h: 1 });
      if (!this.warm) cold = Math.max(0, Math.min(1, 1 - (Math.hypot(rook.x - sx, rook.y - sy) - 1) / F.cold));
    }
    return {
      n: this.n,
      things: DAYWALK_THINGS[this.n].map((t) => ({ id: t.id, kind: t.kind, x: t.at[0], y: t.at[1], h: t.h, ...(t.taps.length > (this.taps.get(t.id) ?? 0) || (t.kind === "sign" && this.phase === "none") || (t.kind === "view" && !this.risen) ? { live: true as const } : {}) })),
      shapes,
      cold,
      looks: this.looks(),
      ...(this.eye() ?? {}),
      ...(this.phase !== "none" && this.phase !== "back" && this.phase !== "over" ? { held: true as const } : {}),
      ...(this.phase === "over" ? { after: true as const } : {}),
      ...(this.done ? { done: true as const } : {}),
    };
  }

  storyView(): StoryView {
    return { run: DAYWALK.title, movement: 0, title: DAYWALK.title, ring: null, mark: null, kes: 0, rival: null, note: "", daywalk: this.walkView(), ...(this.panels ? { panels: { id: this.panels.id, n: this.panels.n } } : {}) };
  }

  view(): RoomView {
    return {
      code: "STORY",
      ...storyRoomBase(),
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
const dir0 = (a: Pt, b: Pt) => pt(b.x - a.x, b.y - a.y);
