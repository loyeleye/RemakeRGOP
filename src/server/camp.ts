// Arc 1 Part 2, piece 1-2b: the camp walk. Rook in the crew's camp at the north end of the border road,
// wary: the crew round the cooking fire, the boy at the firelight's edge keeping clear of Outrider, the gate
// standing open onto the road and the nightshades where its light ends. Things and people answer a tap
// (Rook's thoughts in bubbles, the crew's lines over them); after two taps, or 25 s, Outrider gets up and
// waits just inside the gate looking down the road, and a tap on him there ends the walk (the ask is the
// next piece, pictures). He can walk into the gateway and no further. Everything is in CAMP
// (engine/camp.ts); nothing is voiced.
//
// The maps thread's plan 2 (approved by Ladi, 1 Dec) on top of that: he comes up the road and in at the gate with
// the four who found him (CAMP.walkIn), the lantern picture is held over the walk at the lantern man (CAMP.still),
// and the walk ends when he sits at his place apart (CAMP.end), in place of Outrider at the gate.

import { voiced } from "../engine/voiced.js";
import { boxGroup, boxMark } from "../engine/boxed.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { Mover, pt, type Pt } from "../engine/board.js";
import { CAMP, CREW, seatTop, sitActs, type CampLine } from "../engine/camp.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { POND_WALK_SPEED } from "./pond.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1;
/** The people's ids, in CAMP.people's order. */
const ID: Record<string, number> = Object.fromEntries(CAMP.people.map((p, i) => [p.key, 2 + i]));

type Thing = { key: string; at: () => Pt; stand: () => Pt };

export class CampRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  /** What Rook is walking up to, after a tap from afar. */
  private going: Thing | null = null;
  /** What he is turned to, from reaching it until he next walks. */
  private faces: Thing | null = null;
  /** Lines due on a later tick. */
  private later: { at: number; f: () => void }[] = [];
  /** Taps so far on each thing or person (by key). */
  private taps = new Map<string, number>();
  /** The tick the goal showed (Outrider got up), or -1. */
  private goalAt = -1;
  private done = false;
  /** Wanderers: their place, and the tick they next set off. */
  private wanderers = new Map<number, { home: Pt; next: number }>();
  /** At his place by the fire, the question is up. */
  private asking = false;
  /** Rook's thoughts had so far tonight: each plays once. */
  private thought = new Set<string>();
  /** The gateway: the tick its thought last played, and whether he was in it last tick. */
  private gateSaid = -99;
  private wasOut = false;
  /** The cook, called over to the nightshades: where she was sent, and the tick she goes back (-1: not yet). */
  private cookOut: { to: Pt; back: number } | null = null;
  /** The nightshades tapped before the cook was there: her lines wait until she is within 2 tiles of him. */
  private shadesWait = false;
  /** The tick the lamp hand played her squeezebox, once a night. */
  private squeezeAt = -1;
  /** The tick the lantern man throws the lantern back (CAMP.toss), or -1. */
  private tossAt = -1;
  /** A talk of more than one line is being read until this tick: he stays for it. */
  private talkUntil = -1;
  /** The welcome at the gate is read at this tick (he has the controls no sooner), or -1 with none. */
  private welcomeUntil = -1;
  /** The tick the boy was first tapped (he turns to Rook, then away), or -1. */
  private boyAt = -1;
  /** The tick of the last tap that doesn't add up (the music's duck). */
  private wrongAt = -1;
  /** Outrider's way to the gate, by the boy (so the boy backs off in front of the player): the tick he may go on, -1 while on his way. */
  private via: { until: number } | null = null;
  /** The walk in: who is still on their way to their place, and where that is (a seat is stepped onto from the tile beside it). */
  private entering = new Map<number, { to: Pt; seat?: Pt }>();
  /** The tick he got the controls (0 with no walk in), or -1 while he is walked in. */
  private controlAt = 0;
  /** The picture held over the walk: which, and the tick it came up. */
  private still: { slot: string; tick: number; hold: number } | null = null;
  /** The tick he sat down at his place (the walk's end), or -1. */
  private satAt = -1;
  private s = 1;

  /** The camp's beat: the walkable map's (POND_WALK_SPEED), at CAMP.slow of it, for his slower, watchful walk. */
  beatMs = TICK_MS / (POND_WALK_SPEED * CAMP.slow);
  /** Played as part of Part 2's chain: the last tap hands on to the page. */
  chain = false;
  /** The welcome at the gate is a film on the page (engine/film.ts): nothing moves until the page says it is over. */
  film = false;
  private filming = false;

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
        send({ t: "welcome", you: ROOK_ID, token: "" });
        return this.begin();
      case "act":
        return this.act(msg);
      case "answer":
        return this.sitAnswer(!!msg.yes);
      case "on":
        // The film is over: they are in, and he has the controls. Or it could not be shown: the walk in, as it plays on the board.
        if (!this.filming) return;
        this.filming = false;
        return msg.live ? this.begin(false) : this.run();
    }
  }

  begin(film = this.film) {
    const shrine = shrineById(CAMP.shrine);
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, ...CAMP.people.map((p) => ({ id: ID[p.key]!, guild: 0 as Guild, name: p.name }))];
    // No wisps and a clock that never runs out.
    this.game = new Game(shrine, roster, this.seed(), [0, 0], { roundTicks: 1e9 });
    this.s = this.seed() || 1;
    const c = this.game.board.center;
    const put = (id: number, at: readonly [number, number]) => {
      const p = this.player(id);
      p.pos = p.prev = pt(c.x + at[0], c.y + at[1]);
      p.run = false;
    };
    put(ROOK_ID, CAMP.rook);
    for (const p of CAMP.people) put(ID[p.key]!, p.at);
    for (const k of CAMP.wander.who) this.wanderers.set(ID[k]!, { home: this.player(ID[k]!).pos, next: 4 + Math.floor(this.rand() * CAMP.wander.every[1]) });
    this.entering.clear();
    this.controlAt = 0;
    this.still = null;
    this.tossAt = -1;
    this.talkUntil = -1;
    this.welcomeUntil = -1;
    this.boyAt = -1;
    this.satAt = -1;
    this.later = [];
    this.endClock();
    this.filming = film;
    if (film) {
      // Behind the film they are already in their places, and he is at his spot inside the gate.
      if (CAMP.walkIn.on) put(ROOK_ID, CAMP.walkIn.to);
      return this.broadcast();
    }
    if (CAMP.walkIn.on) {
      // Up the road and in at the gate: each starts on the road, bound for their place (or the tile beside their seat).
      this.controlAt = -1;
      this.wasOut = true;
      const W = CAMP.walkIn;
      for (const [key, from] of Object.entries(W.from)) {
        const id = key === "rook" ? ROOK_ID : ID[key]!;
        const place = key === "rook" ? this.tile(W.to) : this.player(id).pos;
        const seat = CAMP.people.find((p) => p.key === key && "sits" in p) ? place : undefined;
        put(id, from);
        // Mid stride from the first picture: the step that brought them here is still being taken.
        if (!W.waitSec) this.player(id).prev = pt(c.x + from[0], c.y + from[1] + 1);
        this.entering.set(id, { to: seat ? this.besideOpen(seat, this.tile([0, CAMP.gateway.row])) : place, ...(seat ? { seat } : {}) });
      }
      // Outrider waves him in as they come up to the gate, and Rook thanks him: he has the controls as his thanks begin.
      this.welcomeUntil = CAMP.outriderSays + this.gap(CAMP.welcome.slice(0, -1)) + 1;
    }
    let at = CAMP.outriderSays;
    for (const l of boxGroup(CAMP.welcome)) this.later.push({ at, f: () => this.say(l) }), (at += this.ticksFor(l));
    this.run();
  }

  private run() {
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  onTick() {
    const g = this.game;
    if (this.done) return;
    this.wander();
    this.outriderWay();
    this.keepBoyClear();
    g.step();
    this.enter();
    // The goal: after two taps, or 25 s (from when he has the controls).
    if (this.goalAt < 0 && this.controlAt >= 0 && (g.tick - this.controlAt) * this.beatMs >= CAMP.goal.seconds * 1000) this.showGoal();
    // Sat down: a moment, and the walk is over.
    if (this.satAt >= 0 && (g.tick - this.satAt) * this.beatMs >= CAMP.end.holdSec * 1000) this.finish();
    this.arrive();
    this.atGateway();
    this.callCook();
    this.due();
    this.broadcast();
  }

  // ------------------------------------------------------------------ people

  private rand() {
    this.s = (this.s * 48271) % 2147483647;
    return this.s / 2147483647;
  }

  /**
   * The walk in, after the game's own step: on the road (shut to walking) each is moved a tile up it; from the gateway
   * the game walks them to their place, and the two with seats step onto them from beside. Rook has the controls once
   * he is at his spot inside the gate; Outrider says his line by the fire once he is at his.
   */
  private enter() {
    if (!this.entering.size) return;
    const g = this.game, row = g.board.center.y + CAMP.gateway.row;
    if (g.tick * this.beatMs < CAMP.walkIn.waitSec * 1000) return;
    for (const [id, e] of [...this.entering]) {
      const p = this.player(id);
      if (p.pos.y > row) {
        p.pos = pt(p.pos.x, p.pos.y - 1);
        continue;
      }
      if (p.pos.x === e.to.x && p.pos.y === e.to.y) {
        // At his spot inside the gate he waits for the welcome to be said.
        if (id === ROOK_ID && g.tick < this.welcomeUntil) continue;
        if (e.seat) p.pos = e.seat;
        this.entering.delete(id);
        g.command(id, { action: { kind: "idle" } });
        if (id === ROOK_ID) (this.controlAt = g.tick), (this.wasOut = false);
        const w = this.wanderers.get(id);
        if (w) w.next = g.tick + CAMP.wander.every[0];
      } else if (p.action.kind !== "walk") this.walk(id, e.to);
    }
  }

  /** The gate one and the boy stroll near their places (CAMP.wander); not while Rook is close or walking up to them. */
  private wander() {
    const g = this.game, rook = this.player(ROOK_ID), W = CAMP.wander;
    for (const [id, w] of this.wanderers) {
      if (this.entering.has(id)) continue;
      const p = this.player(id);
      if (near(rook.pos, p.pos, 2) || this.going?.key === this.keyOf(id) || (id === ID.boy && this.boyAt >= 0 && (g.tick - this.boyAt) * this.beatMs < (CAMP.boyTurn.to + CAMP.boyTurn.away) * 1000)) {
        if (p.action.kind === "walk") g.command(id, { action: { kind: "idle" } });
        w.next = Math.max(w.next, g.tick + W.every[0]);
        continue;
      }
      if (g.tick < w.next) continue;
      w.next = g.tick + W.every[0] + Math.floor(this.rand() * (W.every[1] - W.every[0]));
      for (let tries = 0; tries < 12; tries++) {
        const to = pt(w.home.x + Math.round((this.rand() * 2 - 1) * W.range), w.home.y + Math.round((this.rand() * 2 - 1) * W.range));
        if (!this.open(to)) continue;
        if (id === ID.boy && dist(to, this.player(ID.outrider!).pos) < CAMP.boyKeeps) continue;
        this.walk(id, to);
        break;
      }
    }
  }

  /** The boy keeps CAMP.boyKeeps tiles from Outrider: when Outrider comes close, he steps away. */
  private keepBoyClear() {
    const boy = this.player(ID.boy!), out = this.player(ID.outrider!).pos;
    if (dist(boy.pos, out) >= CAMP.boyKeeps) return;
    let best: Pt | null = null, bd = -1;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const q = pt(boy.pos.x + dx, boy.pos.y + dy);
        if (!this.open(q)) continue;
        const d = dist(q, out) - 0.2 * Math.hypot(dx, dy);
        if (d > bd) (bd = d), (best = q);
      }
    if (best) this.walk(ID.boy!, best);
  }

  private showGoal() {
    if (this.goalAt >= 0) return;
    this.goalAt = this.game.tick;
    // Plan 2: nobody goes to the gate; his place by the fire is where the walk ends.
    if (CAMP.end.seat) return;
    // Outrider gets up and goes to wait at the gate: the player sees where to go because somebody went there.
    // By way of the open ground by the boy, a pause there, then the gate (the gameplay thread, 28 and 29 Nov).
    this.via = { until: -1 };
    this.walk(ID.outrider!, this.tile(CAMP.outriderVia.at));
  }

  private outriderWay() {
    const v = this.via;
    if (!v) return;
    const g = this.game, o = this.player(ID.outrider!).pos;
    // There (or held up on the way for long enough), he pauses, then goes on.
    if (v.until < 0 && (near(o, this.tile(CAMP.outriderVia.at), 1) || g.tick - this.goalAt > 20)) v.until = g.tick + CAMP.outriderVia.pause;
    else if (v.until < 0 && this.player(ID.outrider!).action.kind !== "walk") this.walk(ID.outrider!, this.tile(CAMP.outriderVia.at));
    if (v.until >= 0 && g.tick >= v.until) {
      this.via = null;
      this.walk(ID.outrider!, this.tile(CAMP.post));
    }
  }

  /** The cook comes over when Rook is within reach of the nightshades past the gate, to be there by his tap. */
  private callCook() {
    const g = this.game, rook = this.player(ROOK_ID).pos, cook = ID.cook!;
    if (this.controlAt < 0) return;
    if (this.cookOut) {
      // He walked off without tapping them: she goes back once he is far enough from them.
      const c = g.board.center, far = CAMP.shades.slice(0, CAMP.gateShades).every(([x, y]) => Math.hypot(c.x + x - rook.x, c.y + y - rook.y) > CAMP.cookLeaves);
      if (this.cookOut.back < 0 && far && !this.shadesWait) this.cookOut.back = g.tick;
      // Her lines, held until she is beside him.
      if (this.shadesWait && near(this.player(cook).pos, rook, 2)) {
        this.shadesWait = false;
        const S = CAMP.shadesSay;
        this.sayAll(S.first);
        this.cookOut.back = g.tick + this.gap(S.first) + CAMP.cookBack;
      }
      if (this.cookOut.back >= 0 && g.tick >= this.cookOut.back) {
        this.walk(cook, this.tile(CAMP.people.find((p) => p.key === "cook")!.at));
        this.cookOut = null;
      }
      return;
    }
    if (((this.taps.get("shades") ?? 0) > 0 && !this.shadesWait) || !this.nearShade(rook)) return;
    const to = this.besideOpen(rook, rook);
    this.cookOut = { to, back: -1 };
    this.walk(cook, to);
  }

  private nearShade(at: Pt) {
    const c = this.game.board.center;
    return CAMP.shades.slice(0, CAMP.gateShades).some(([x, y]) => Math.hypot(c.x + x - at.x, c.y + y - at.y) <= CAMP.shadeReach + 1);
  }

  /** In the gateway, the gate's thought plays: on the way in, and again if he tries to go on (CAMP.gateway). */
  private atGateway() {
    const g = this.game, rook = this.player(ROOK_ID).pos, c = g.board.center, G = CAMP.gateway;
    const out = rook.y - c.y >= G.row;
    // Walked in through it: no thought on the way.
    if (this.controlAt < 0) return;
    if (out && !this.wasOut && g.tick - this.gateSaid >= G.again) this.gateway();
    this.wasOut = out;
  }

  private gateway() {
    this.gateSaid = this.game.tick;
    this.taps.set("gateway", (this.taps.get("gateway") ?? 0) + 1);
    this.countTap("gateway");
    this.sayAll(CAMP.taps.find((t) => t.id === "gateway")!.first);
  }

  // ------------------------------------------------------------------ taps

  /** The answer to "sit down?": yes sits him and the walk ends a moment later; no leaves him to look round. */
  private sitAnswer(yes: boolean) {
    if (!this.asking || this.done || this.satAt >= 0) return;
    this.asking = false;
    if (yes) (this.later = []), (this.satAt = this.game.tick);
    this.broadcast();
  }

  private act(msg: Extract<ClientMsg, { t: "act" }>) {
    if (this.done || this.filming || this.controlAt < 0 || this.satAt >= 0) return;
    // Mid talk, he stays for it.
    if (this.game.tick < this.talkUntil) return;
    // Walking off, or a tap on anything else, is a no.
    this.asking = false;
    const g = this.game;
    const action = cleanAction(msg.action, g);
    const to = action?.kind === "walk" ? action.to : null;
    const thing = to ? this.thingAt(to) : null;
    this.going = null;
    const rook = this.player(ROOK_ID);
    if (thing) {
      if (near(rook.pos, thing.stand(), reachOf(thing)) || near(rook.pos, thing.at(), reachOf(thing))) {
        g.command(ROOK_ID, { action: { kind: "idle" } });
        return this.answer(thing);
      }
      this.going = thing;
      g.command(ROOK_ID, { action: { kind: "walk", to: thing.stand() } });
      return;
    }
    // Out of the gate and down the road: he stays put, and the gate's thought plays again.
    const c = g.board.center;
    if (to && rook.pos.y - c.y >= CAMP.gateway.row && to.y > rook.pos.y && !g.board.passable(to, Mover.Walker) && g.tick - this.gateSaid >= CAMP.gateway.again) {
      g.command(ROOK_ID, { action: { kind: "idle" } });
      return this.gateway();
    }
    g.command(ROOK_ID, { action });
  }

  /** The person or thing on (or by) this tile: a person on their tile, a thing within a tile of its spot, a nightshade past the gate once he is near. */
  private thingAt(at: Pt): Thing | null {
    const c = this.game.board.center;
    for (const p of this.game.players) if (p.id !== ROOK_ID && p.pos.x === at.x && p.pos.y === at.y) return this.person(p.id);
    // The nearest thing within a tile of the tap (the gate's bar, its inside face and the gateway stand close together).
    let best: (typeof CAMP.taps)[number] | null = null, bd = Infinity;
    for (const t of CAMP.taps) {
      const d = Math.hypot(c.x + t.at[0] - at.x, c.y + t.at[1] - at.y);
      if (near(at, this.tile(t.at), 1) && d < bd) (best = t), (bd = d);
    }
    // His place apart, once the goal shows: nearer than any thing by it (the fire's own standing tile is this one).
    const seat = this.tile(CAMP.end.at);
    if (CAMP.end.seat && this.goalAt >= 0 && near(at, seat, 1) && Math.hypot(seat.x - at.x, seat.y - at.y) <= bd) return { key: "seat", at: () => seat, stand: () => seat };
    if (best) {
      const t = best, q = this.tile(t.at);
      return { key: t.id, at: () => q, stand: () => this.tile(t.stand) };
    }
    const rook = this.player(ROOK_ID).pos;
    for (const [x, y] of CAMP.shades.slice(0, CAMP.gateShades)) {
      const q = pt(Math.round(c.x + x), Math.round(c.y + y));
      if (near(at, q, 1) && this.nearShade(rook)) return { key: "shades", at: () => q, stand: () => rook };
    }
    return null;
  }

  private person(id: number): Thing {
    const key = this.keyOf(id);
    return { key, at: () => this.player(id).pos, stand: () => this.besideOpen(this.player(id).pos, this.player(ROOK_ID).pos) };
  }

  private keyOf(id: number) {
    return CAMP.people.find((p) => ID[p.key] === id)?.key ?? "";
  }

  /** Rook reached what he was walking up to: it answers. */
  private arrive() {
    const t = this.going, rook = this.player(ROOK_ID);
    if (rook.action.kind === "walk") this.faces = null;
    if (!t) return;
    if (near(rook.pos, t.stand(), 0) || near(rook.pos, t.at(), reachOf(t))) {
      this.going = null;
      this.game.command(ROOK_ID, { action: { kind: "idle" } });
      // He turns to whoever or whatever he walked up to (Ladi, 8 Dec: "Rook turns away from people when you click on them to interact").
      this.faces = t;
      this.answer(t);
    } else if (this.game.players.some((p) => p.id !== ROOK_ID && p.pos.x === t.at().x && p.pos.y === t.at().y) && rook.action.kind === "idle") {
      // A person who moved: after them again.
      this.game.command(ROOK_ID, { action: { kind: "walk", to: t.stand() } });
    }
  }

  private answer(t: Thing) {
    // The way on: Outrider at the gate, once he is waiting there.
    if (t.key === "outrider" && this.goalAt >= 0 && !CAMP.end.seat) {
      this.done = true;
      this.going = null;
      if (!this.chain) this.lines.push({ who: "", text: "(This is where the ask would start: pictures, the next piece of Part 2.)", talk: true });
      return this.broadcast();
    }
    // His place apart: he sits, and the walk ends a moment later.
    if (t.key === "seat") {
      const rook = this.player(ROOK_ID), seat = this.tile(CAMP.end.at);
      if (rook.pos.x !== seat.x || rook.pos.y !== seat.y) return void ((this.going = t), this.walk(ROOK_ID, seat));
      this.going = null;
      // At his place he is asked first (Ladi, 2 Dec), so a stray tap never ends the walk while he is looking round.
      this.asking = true;
      return this.broadcast();
    }
    const n = this.taps.get(t.key) ?? 0;
    this.taps.set(t.key, n + 1);
    this.countTap(t.key);
    if (CAMP.wrongTaps.includes(t.key)) this.wrongAt = this.game.tick;
    if (t.key === "shades") {
      const S = CAMP.shadesSay;
      if (n === 0) {
        // Her lines wait until she is within 2 tiles of him.
        if (!this.cookOut || !near(this.player(ID.cook!).pos, this.player(ROOK_ID).pos, 2)) {
          this.shadesWait = true;
          if (!this.cookOut) this.callCook();
          return;
        }
        this.sayAll(S.first);
        this.cookOut.back = this.game.tick + this.gap(S.first) + CAMP.cookBack;
        return;
      }
      return this.sayAll(S.again);
    }
    const spot = CAMP.taps.find((x) => x.id === t.key);
    if (spot) {
      if (t.key === "gateway") {
        // Just said on the way in: not twice running.
        if (this.game.tick - this.gateSaid < CAMP.gateway.again) return;
        this.gateSaid = this.game.tick;
      }
      return this.sayAll(n === 0 || !spot.again ? spot.first : spot.again);
    }
    // The lamp hand's second tap: her squeezebox, once.
    if (t.key === "lamp" && n === 1 && this.squeezeAt < 0) return void ((this.squeezeAt = this.game.tick), this.broadcast());
    const says = CAMP.says[t.key];
    if (!says) return;
    // The boy, the first time: he turns to face Rook, then away again.
    if (t.key === "boy" && n === 0) this.boyAt = this.game.tick;
    // The lantern in his hand: after the lantern man's line the picture is held, and Rook's thought follows it.
    const S = CAMP.still;
    if (S.on && t.key === S.tap && n === 0 && says.first.length > 1) {
      const [line, ...rest] = boxGroup(says.first), up = this.game.tick + this.ticksFor(line!), down = up + Math.ceil((S.hold * 1000) / this.beatMs);
      this.later = [{ at: this.game.tick, f: () => this.say(line!) }, { at: up, f: () => (this.still = { slot: S.slot, tick: up, hold: S.hold }) }];
      let at = down;
      for (const l of rest) this.later.push({ at, f: () => this.say(l) }), (at += this.ticksFor(l));
      return this.due();
    }
    this.sayAll(n === 0 || !says.again ? says.first : says.again);
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    this.going = null;
    if (!this.chain) this.lines.push({ who: "", text: "(Night 1's picture comes next: he looks up at the black, and asks about a way up.)", talk: true });
  }

  /** A distinct thing tapped counts toward the goal. */
  private countTap(key: string) {
    if (this.taps.get(key) !== 1) return;
    const distinct = [...this.taps.keys()].filter((k) => k !== "outrider" || this.goalAt < 0).length;
    if (distinct >= CAMP.goal.taps) this.showGoal();
  }

  // ------------------------------------------------------------------ lines

  /** Ticks a line stays up before the next one: read at the bubble's own pace (60 ms a letter, at least 2 s), or its take and a breath where that is longer. */
  private ticksFor(l: CampLine) {
    const take = l.who === "Rook" && !l.said ? 0 : (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0);
    return Math.ceil(Math.max(2000, l.text.length * 60, (take + CAMP.breath) * 1000) / this.beatMs) + 1;
  }
  private gap(ls: CampLine[]) {
    return ls.reduce((a, l) => a + this.ticksFor(l), 0);
  }

  /** Lines one after another: the first now, each next when the last has been read. */
  private sayAll(ls: CampLine[]) {
    // Each of Rook's thoughts plays once in the night (Ladi, 2 Dec): one he has had is left out, with no wait for it.
    ls = ls.filter((l) => l.who !== "Rook" || l.said || !this.thought.has(l.text));
    this.later = [];
    boxGroup(ls);
    let at = this.game.tick;
    const T = CAMP.toss, ticks = (sec: number) => Math.max(1, Math.round((sec * 1000) / this.beatMs));
    for (const l of ls) {
      this.later.push({ at, f: () => this.say(l) });
      at += this.ticksFor(l);
      // The lantern leaves his hand as this line ends ("Here."), and the next line is on the catch.
      if (l.toss && T.on && this.tossAt < 0) (this.tossAt = Math.max(this.game.tick, at - ticks(T.release + 0.4))), (at = this.tossAt + ticks(T.sec));
    }
    if (ls.length > 1) this.talkUntil = at;
    this.due();
  }

  private due() {
    const g = this.game;
    const now = this.later.filter((l) => l.at <= g.tick);
    this.later = this.later.filter((l) => l.at > g.tick);
    for (const l of now) l.f();
  }

  private say(l: CampLine) {
    const draft = l.final ? {} : { draft: true };
    // Rook aloud: a bubble over him as the crew's are, heard where it has a take ("..." never has).
    if (l.who === "Rook" && l.said) return void this.lines.push({ who: "Rook", text: l.text, player: ROOK_ID, ...boxMark(l), ...(voiced("Rook", l.text) ? {} : { quiet: true }), ...draft });
    if (l.who === "Rook") {
      if (this.thought.has(l.text)) return;
      this.thought.add(l.text);
    }
    if (l.who === "Rook") return void this.lines.push({ who: "Rook", text: l.text, player: ROOK_ID, thought: true, aloud: true, ...draft });
    // "Any of them, about the boy": the nearest of the crew to Rook (not Outrider).
    let id = CAMP.people.find((p) => p.name === l.who) ? ID[CAMP.people.find((p) => p.name === l.who)!.key]! : -1;
    if (l.who === "crew") {
      const rook = this.player(ROOK_ID).pos;
      const near = ["cook", "lantern", "gate", "lamp"].map((k) => ID[k]!).sort((a, b) => dist(this.player(a).pos, rook) - dist(this.player(b).pos, rook));
      // The one whose voice has it, if any does (the gate one, 30 Nov); else the nearest.
      id = near.find((n) => voiced(this.game.players.find((p) => p.id === n)?.name ?? "", l.text)) ?? near[0]!;
    }
    const who = this.game.players.find((p) => p.id === id)?.name ?? l.who;
    this.lines.push({ who, text: l.text, player: id, ...boxMark(l), ...(voiced(who, l.text) ? {} : { quiet: true }), ...draft });
  }

  // ------------------------------------------------------------------ board

  private tile(at: readonly [number, number]): Pt {
    const c = this.game.board.center;
    return pt(Math.round(c.x + at[0]), Math.round(c.y + at[1]));
  }

  private open(q: Pt) {
    const g = this.game;
    return g.board.inside(q) && g.board.passable(q, Mover.Walker) && !g.players.some((p) => p.pos.x === q.x && p.pos.y === q.y);
  }

  /** The open tile next to `at` nearest `from`. */
  private besideOpen(at: Pt, from: Pt): Pt {
    let best: Pt = at, bd = Infinity;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const q = pt(at.x + dx, at.y + dy);
        if (!this.open(q)) continue;
        const d = Math.hypot(q.x - from.x, q.y - from.y);
        if (d < bd) (best = q), (bd = d);
      }
    return best;
  }

  private walk(id: number, to: Pt) {
    this.game.command(id, { action: { kind: "walk", to } });
  }

  /** Who sits: the crew on the seats, and Rook, once he has sat, on the log beside his place. */
  private acts() {
    const c = this.game.board.center, E = CAMP.end;
    const log = [E.at[0] + E.sitOn[0], E.at[1] + E.sitOn[1]] as const;
    return [
      ...sitActs(this.game.players.filter((p) => p.id !== ROOK_ID), c),
      ...(this.satAt >= 0 ? [{ id: ROOK_ID, act: "sit", top: seatTop(log) ?? 0, off: [E.sitOn[0], E.sitOn[1]] as [number, number] }] : []),
    ];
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

  /** Who faces where while they stand: the crew round the fire face it; Outrider at the gate looks down the road. */
  private looks() {
    const fire = this.tile(CAMP.taps.find((t) => t.id === "fire")!.at);
    const out = [ID.cook!, ID.lantern!, ID.lamp!].filter((id) => !this.entering.has(id)).map((id) => ({ id, x: fire.x, y: fire.y }));
    if (this.entering.has(ID.outrider!)) return out;
    if (this.goalAt < 0 || CAMP.end.seat) out.push({ id: ID.outrider!, x: fire.x, y: fire.y });
    else out.push({ id: ID.outrider!, ...this.tile(CAMP.postLooks) });
    // The boy, tapped: he turns to Rook, then away from him.
    if (this.boyAt >= 0) {
      const sec = ((this.game.tick - this.boyAt) * this.beatMs) / 1000, B = CAMP.boyTurn, boy = this.player(ID.boy!).pos, rook = this.player(ROOK_ID).pos;
      if (sec < B.to) out.push({ id: ID.boy!, x: rook.x, y: rook.y });
      else if (sec < B.to + B.away) out.push({ id: ID.boy!, x: 2 * boy.x - rook.x, y: 2 * boy.y - rook.y });
    }
    // Sat at his place, he faces the fire.
    if (this.satAt >= 0) out.push({ id: ROOK_ID, ...this.tile(CAMP.end.looks) });
    else if (this.faces && this.player(ROOK_ID).action.kind !== "walk") out.push({ id: ROOK_ID, ...this.faces.at() });
    return out;
  }

  storyView(): StoryView {
    const g = this.game, c = g.board.center, rook = this.player(ROOK_ID).pos;
    const taps = this.controlAt < 0 ? [] : CAMP.taps.map((t) => ({ ...this.tile(t.at), h: 0.6 }));
    if (CAMP.end.seat && this.goalAt >= 0 && this.satAt < 0) taps.push({ ...this.tile(CAMP.end.at), h: 0.3 });
    const shades = CAMP.shades.map(([x, y], i) => ({ x: c.x + x, y: c.y + y, near: i < CAMP.gateShades && this.controlAt >= 0 && this.nearShade(rook) }));
    for (const s of shades) if (s.near) taps.push({ x: Math.round(s.x), y: Math.round(s.y), h: 1.1 });
    // What he hears from where he stands (tiles): the cook's fire, and the nearest nightshade past the gate (only those, so the gate is where the hush is loudest).
    const fire = CAMP.taps.find((t) => t.id === "fire")!.at;
    const hear = { fire: Math.hypot(c.x + fire[0] - rook.x, c.y + fire[1] - rook.y), shade: Math.min(...shades.slice(0, CAMP.gateShades).map((s) => Math.hypot(s.x - rook.x, s.y - rook.y))) };
    return {
      run: CAMP.title,
      movement: 0,
      title: CAMP.title,
      ring: null,
      mark: null,
      kes: 0,
      rival: null,
      note: "",
      camp: { ...(this.filming ? { film: "camp-welcome" as const } : {}), ...(this.goalAt >= 0 && !this.done ? { goal: CAMP.end.seat ? CAMP.end.text : CAMP.goal.text } : {}), ...(CAMP.end.seat && this.goalAt >= 0 && this.satAt < 0 && !this.done ? { seat: this.tile(CAMP.end.at) } : {}), ...(this.asking ? { ask: CAMP.end.ask } : {}), ...(this.controlAt < 0 ? { entering: true as const } : {}), ...(this.still ? { still: this.still } : {}), acts: this.acts(), gateWide: true as const, ...(this.done ? { done: true as const } : {}), taps, shades, looks: this.looks(), hear, ...(this.wrongAt >= 0 ? { wrong: this.wrongAt } : {}), ...(this.squeezeAt >= 0 ? { squeeze: this.squeezeAt } : {}), ...(CAMP.toss.on ? { lantern: this.lantern() } : {}) },
    };
  }

  /** Lumi's lantern: in the lantern man's hand, in the air to Rook, then on Rook's hip. */
  private lantern() {
    const by = ID.lantern!, ticks = Math.max(1, Math.round((CAMP.toss.sec * 1000) / this.beatMs)), g = this.game;
    if (this.tossAt < 0 || g.tick < this.tossAt) return { by };
    return g.tick < this.tossAt + ticks ? { by, to: ROOK_ID, t0: this.tossAt, ticks } : { hip: true as const };
  }

  view(): RoomView {
    return {
      code: "STORY",
      ...storyRoomBase(),
      phase: "playing",
      host: ROOK_ID,
      shrine: CAMP.shrine,
      teams: 2,
      players: this.game.players.map((p) => ({ id: p.id, name: p.name, guild: 0 as Guild, flame: "amber" as const, connected: true, bot: p.id !== ROOK_ID })),
      countdown: 0,
      lastScores: null,
      roundTicks: this.game.roundTicks,
      story: this.storyView(),
    };
  }

  /** For tests. */
  get state() {
    return { game: this.game, goalAt: this.goalAt, done: this.done, taps: this.taps, going: this.going, ids: ID, crew: CREW, controlAt: this.controlAt, entering: this.entering, satAt: this.satAt, still: this.still };
  }
}

/** How near he must come to a thing for it to answer: the gateway only once he stands in it (there is nowhere past it to stand). */
const reachOf = (t: Thing) => (t.key === "gateway" ? -1 : CAMP.reach);
const near = (a: Pt, b: Pt, r: number) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= r;
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
