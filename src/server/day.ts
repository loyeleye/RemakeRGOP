// Arc 1 Part 2, the day passing into dusk at the crew's camp (engine/day.ts has the shape and whose it is). Rook
// walks the camp by daylight: the cook at the fire, the lamp hand at her stump with the long poles, the gate one at
// the gate post, the lantern man and Outrider sorting goods at the back cart, the boy asleep against the west cart.
// A tap on someone is a talk with them (DAY.talk). When he comes near the gate Outrider leaves the cart for it; when he reaches it the light
// drops, the lamp hand walks the edge lighting the lamps one by one, the boy gets up and goes to the gate, and
// Outrider gives the ask at his shoulder. Then the piece ends (the border run is next, once the order is ruled).

import { voiced } from "../engine/voiced.js";
import { boxGroup, boxMark } from "../engine/boxed.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { Mover, pt, type Pt } from "../engine/board.js";
import { CAMP, CAMP_LIGHTS, CREW, type CampLine } from "../engine/camp.js";
import { DAY, DAY_LAMPS, DAY_SHADE_LAMP, type DayLine } from "../engine/day.js";
import { Game, TICK_MS, type Guild } from "../engine/game.js";
import { shrineById } from "../engine/maps.js";
import type { ClientMsg, RoomView, ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { cleanAction } from "./granny.js";
import { POND_WALK_SPEED } from "./pond.js";
import { realClock, type Clock } from "./room.js";
import { storyRoomBase } from "../engine/story-view.js";

const ROOK_ID = 1;
/** The people's ids, as the camp walk has them (CAMP.people's order), so each keeps their figure. */
const ID: Record<string, number> = Object.fromEntries(CAMP.people.map((p, i) => [p.key, 2 + i]));

export class DayRoom {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  /** The tick the goal showed, or -1. */
  private goalAt = -1;
  /** Outrider has left the cart for the gate. */
  private called = false;
  /** The tick the light began to drop, or -1 while it is day. */
  private duskAt = -1;
  /** The dawn (DAY.dawn): still on, the lamp left burning (-1 once it is out). */
  private dawn = false;
  private dawnLamp = -1;
  /** The afternoon going by (DAY.lapse): the tick it began. */
  private lapseAt = -1;
  /** The lamps lit so far, in the order they were lit; the tick of the last one; the newest. */
  private lit: number[] = [];
  private litAt = -99;
  private spark: { tick: number; lamp: number } | null = null;
  /** The lamp hand's round: which spot she is walking to, and the tick she set off for it. */
  private leg = -1;
  private legAt = 0;
  private legTo: Pt = pt(0, 0);
  /** The tick each lamp was lit (by its place in CAMP_LIGHTS). The nightshades that have come (their places in CAMP.shades), in the order they came, and the tick of the last. */
  private litTick = new Map<number, number>();
  private shades: number[] = [];
  private shadeAt = -99;
  /** The boy is up. */
  private boyUp = false;
  /** The tick the ask was said, or -1; the tick everything was in place, or -1. */
  private askAt = -1;
  private setAt = -1;
  private done = false;
  /** Talk by day (DAY.talk): who he is walking over to, how often each has been talked to, the lines still to come and when, and who is talking with him now. */
  private going: string | null = null;
  private talked = new Map<string, number>();
  private queue: { at: number; line: DayLine }[] = [];
  private with: string | null = null;
  /** The morning's talk at the pot is still being said (DAY.opening). */
  private opening = false;
  /** Setting her lamp right (DAY.fix): the lamp (its place in CAMP_LIGHTS), where he stands for it, and the tick he got there (-1 on his way). */
  private fix: { lamp: number; stand: Pt; at: number } | null = null;
  /** The ask's lines still to come at the gate, and the tick the last has been read. */
  private askQ: { at: number; line: CampLine }[] = [];
  private askRead = -1;

  /** The walkable map's beat, at DAY.pace of it. */
  beatMs = TICK_MS / (POND_WALK_SPEED * DAY.pace);
  /** Played as part of Part 2's chain: the end hands on to the page. */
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
    }
  }

  begin() {
    const shrine = shrineById(CAMP.shrine);
    const roster = [{ id: ROOK_ID, guild: 0 as Guild, name: "Rook" }, ...CAMP.people.map((p) => ({ id: ID[p.key]!, guild: 0 as Guild, name: p.name }))];
    // No wisps and a clock that never runs out.
    this.game = new Game(shrine, roster, this.seed(), [0, 0], { roundTicks: 1e9 });
    const put = (id: number, at: readonly [number, number]) => {
      const p = this.player(id);
      p.pos = p.prev = this.tile(at);
      p.run = false;
    };
    put(ROOK_ID, DAY.rook);
    for (const p of DAY.people) put(ID[p.key]!, p.from ?? p.at);
    // The dawn: one ring lamp still burning and the last nightshades at the light's edge, the nearest to his place.
    const far = (at: readonly number[]) => Math.hypot(at[0]! - DAY.rook[0], at[1]! - DAY.rook[1]);
    this.dawn = true;
    this.dawnLamp = DAY_LAMPS.reduce((a, i) => (far(CAMP_LIGHTS[i]!.at) < far(CAMP_LIGHTS[a]!.at) ? i : a), DAY_LAMPS[0]!);
    this.lit = [this.dawnLamp];
    this.shades = CAMP.shades.map((s, i) => ({ i, d: far(s) })).sort((a, b) => a.d - b.d).slice(0, DAY.dawn.shades).map((s) => s.i);
    // The morning's talk at the pot, before anything can be tapped.
    this.opening = true;
    this.enqueue(DAY.opening.lines, DAY.opening.after);
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  onTick() {
    const g = this.game;
    if (this.done) return;
    g.step();
    const rook = this.player(ROOK_ID).pos, c = g.board.center, G = DAY.gate;
    const toGate = Math.hypot(c.x + G.x - rook.x, c.y + G.y - rook.y);
    if (this.dawn) {
      const D = DAY.dawn, s = this.secs(g.tick);
      if (this.dawnLamp >= 0 && s >= D.lampOut) (this.lit = this.lit.filter((i) => i !== this.dawnLamp)), (this.dawnLamp = -1);
      if (s >= D.sec) (this.dawn = false), (this.shades = []);
    }
    this.talk();
    if (this.duskAt < 0) {
      if (this.goalAt < 0 && this.secs(g.tick) >= DAY.goal.seconds) this.goalAt = g.tick;
      // Near the gate: Outrider leaves the cart and goes to wait by it.
      if (!this.called && toGate <= G.near) (this.called = true), this.walk(ID.outrider!, this.tile(DAY.post));
      if (this.lapseAt >= 0) this.lapse();
      else if (toGate <= G.reach && !this.dawn) this.startLapse();
    } else this.dusk();
    this.broadcast();
  }

  // ------------------------------------------------------------------ the afternoon going by, and the dusk

  /** At the gate: he stands while the afternoon goes by (DAY.lapse). */
  private startLapse() {
    const g = this.game;
    this.lapseAt = g.tick;
    this.going = this.with = null;
    this.queue = [];
    g.command(ROOK_ID, { action: { kind: "idle" } });
  }

  private lapse() {
    const g = this.game, L = DAY.lapse;
    if (this.secs(g.tick - this.lapseAt) < L.sec) return;
    // The evening: each to their place, at their own pace.
    this.called = true;
    for (const [key, to] of Object.entries(L.ends)) this.walk(ID[key]!, this.freeNear(this.tile(to), ID[key]!));
    this.duskAt = g.tick;
  }

  private secs(ticks: number) {
    return (ticks * this.beatMs) / 1000;
  }

  private dusk() {
    const g = this.game, since = g.tick - this.duskAt;
    if (!this.called) (this.called = true), this.walk(ID.outrider!, this.tile(DAY.post));
    this.round(since);
    this.gather();
    // The boy gets up and goes to the gate.
    if (!this.boyUp && since >= DAY.boy.wakes) (this.boyUp = true), this.walk(ID.boy!, this.tile(DAY.boy.gate));
    // Outrider comes to Rook's shoulder once the light has dropped, and gives the ask there.
    const out = this.player(ID.outrider!), rook = this.player(ROOK_ID).pos;
    if (this.askAt < 0 && this.secs(since) >= DAY.askAfter && DAY_LAMPS.length - this.lit.length <= DAY.askLeft) {
      if (near(out.pos, rook, 1)) {
        this.askAt = g.tick;
        g.command(out.id, { action: { kind: "idle" } });
        let at = g.tick;
        for (const line of boxGroup(DAY.ask)) this.askQ.push({ at, line }), (at += this.ticksOf(line.who, line.text, !!line.said || line.who !== "Rook"));
        this.askRead = at;
      }
      else if (out.action.kind !== "walk" || since % 3 === 0) this.walk(out.id, this.besideOpen(rook, out.pos));
    }
    // Everything in its place: the ask read, every lamp lit, the nightshades at the light's edge, the boy at the gate. Then a breath, and on.
    while (this.askQ.length && this.askQ[0]!.at <= g.tick) this.say(this.askQ.shift()!.line);
    const read = this.askAt >= 0 && g.tick >= this.askRead;
    const boyThere = this.boyUp && near(this.player(ID.boy!).pos, this.tile(DAY.boy.gate), 1);
    if (this.setAt < 0 && read && this.lit.length >= DAY_LAMPS.length && this.shades.length >= CAMP.shades.length && boyThere) this.setAt = g.tick;
    if ((this.setAt >= 0 && this.secs(g.tick - this.setAt) >= DAY.end.holdSec) || this.secs(since) >= DAY.end.most) {
      this.done = true;
      for (const i of DAY_LAMPS) if (!this.lit.includes(i)) this.lit.push(i);
      if (!this.chain) this.lines.push({ who: "", text: "(This is where the border run would start, once the order is ruled.)", talk: true });
    }
  }

  /** A nightshade comes to the light's edge a moment after the lamp nearest its spot is lit, one at a time. */
  private gather() {
    const g = this.game, S = DAY.shades;
    for (const i of this.lit) if (!this.litTick.has(i)) this.litTick.set(i, g.tick);
    if (this.secs(g.tick - this.shadeAt) < S.gap) return;
    const next = DAY_SHADE_LAMP.findIndex((lamp, i) => !this.shades.includes(i) && this.litTick.has(lamp) && this.secs(g.tick - this.litTick.get(lamp)!) >= S.after);
    if (next >= 0) this.shades.push(next), (this.shadeAt = g.tick);
  }

  /** The lamp hand's round: spot to spot along the edge, each lamp within her pole's reach lighting as she comes by. */
  private round(since: number) {
    const g = this.game, L = DAY.lamps, hand = this.player(ID.lamp!);
    if (since < L.start) return;
    if (this.leg < 0) this.setLeg(0);
    const c = g.board.center;
    // One lamp at a time: the nearest unlit one in reach.
    let best = -1, bd = L.reach;
    for (const i of DAY_LAMPS) {
      if (this.lit.includes(i)) continue;
      const l = CAMP_LIGHTS[i]!, d = Math.hypot(c.x + l.at[0] - hand.pos.x, c.y + l.at[1] - hand.pos.y);
      // The round over, whatever is left lights from where she stands.
      if (d <= bd || (best < 0 && this.leg >= L.route.length)) (best = i), (bd = Math.min(bd, d));
    }
    if (best >= 0 && g.tick - this.litAt >= L.gap) (this.lit.push(best), (this.litAt = g.tick), (this.spark = { tick: g.tick, lamp: best }), (best = -1));
    if (this.leg >= L.route.length) return;
    // There, with nothing left to light from here (or held up on the way for long enough): on to the next.
    const to = this.legTo, there = hand.pos.x === to.x && hand.pos.y === to.y;
    if ((there && best < 0 && !this.inReach(hand.pos)) || g.tick - this.legAt > 30) this.setLeg(this.leg + 1);
    else if (hand.action.kind !== "walk") this.walk(hand.id, (this.legTo = this.freeNear(this.tile(L.route[this.leg]!), hand.id)));
  }

  /** An unlit lamp within her pole's reach of here. */
  private inReach(at: Pt) {
    const c = this.game.board.center;
    return DAY_LAMPS.some((i) => !this.lit.includes(i) && Math.hypot(c.x + CAMP_LIGHTS[i]!.at[0] - at.x, c.y + CAMP_LIGHTS[i]!.at[1] - at.y) <= DAY.lamps.reach);
  }

  private setLeg(i: number) {
    this.leg = i;
    this.legAt = this.game.tick;
    const to = DAY.lamps.route[i];
    if (to) this.walk(ID.lamp!, (this.legTo = this.freeNear(this.tile(to), ID.lamp!)));
  }

  /** The spot itself, or if somebody stands on it the nearest open tile next to it. */
  private freeNear(at: Pt, me: number): Pt {
    const taken = (q: Pt) => this.game.players.some((p) => p.id !== me && p.pos.x === q.x && p.pos.y === q.y);
    if (!taken(at)) return at;
    let best = at, bd = Infinity;
    const from = this.player(me).pos;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const q = pt(at.x + dx, at.y + dy);
        if (!this.game.board.passable(q, Mover.Walker) || taken(q)) continue;
        const d = Math.hypot(q.x - from.x, q.y - from.y);
        if (d < bd) (best = q), (bd = d);
      }
    return best;
  }

  // ------------------------------------------------------------------ taps

  /** Nothing answers a tap by day: a tap on somebody walks him up to them, and anywhere else is a walk. */
  private act(msg: Extract<ClientMsg, { t: "act" }>) {
    if (this.done) return;
    const g = this.game;
    const action = cleanAction(msg.action, g);
    const to = action?.kind === "walk" ? action.to : null;
    const who = to && g.players.find((p) => p.id !== ROOK_ID && p.pos.x === to.x && p.pos.y === to.y);
    // Mid talk, he stays for it; and while the afternoon goes by.
    if (this.queue.length || this.opening || (this.lapseAt >= 0 && this.duskAt < 0)) return;
    this.going = null;
    this.with = null;
    if (who) {
      // By day a tap on someone is a talk with them, once he is beside them (DAY.talk).
      if (this.duskAt < 0) this.going = Object.keys(ID).find((k) => ID[k] === who.id) ?? null;
      return void g.command(ROOK_ID, { action: { kind: "walk", to: this.besideOpen(who.pos, this.player(ROOK_ID).pos) } });
    }
    g.command(ROOK_ID, { action });
  }

  // ------------------------------------------------------------------ lines

  /** The day's talk: beside whoever he tapped, their lines start; then each in its turn. */
  /** Who Rook is turned to (a player id), from reaching them until he next walks; and until which tick the lamp hand looks at her poles. */
  private faces = -1;
  private polesUntil = -1;
  private talk() {
    const g = this.game;
    if (this.duskAt >= 0 || this.lapseAt >= 0) return void ((this.going = null), (this.queue = []), (this.with = null));
    if (this.going) {
      const key = this.going, rook = this.player(ROOK_ID), them = this.player(ID[key]!).pos;
      if (rook.action.kind !== "walk" && Math.max(Math.abs(rook.pos.x - them.x), Math.abs(rook.pos.y - them.y)) <= 1) {
        this.going = null;
        // He turns to whoever he walked up to (Ladi, 8 Dec: "Rook turns away from people when you click on them to interact").
        this.faces = ID[key]!;
        const W = DAY.talk.who[key], n = this.talked.get(key) ?? 0;
        // Someone whose first talk waits on another's (`after`) gives only the repeat until then.
        const held = !!W?.after && !this.talked.get(W.after);
        if (!held) this.talked.set(key, n + 1);
        const lines = !W ? [] : held ? W.again : n === 0 ? W.first : [...W.again, ...(n === 1 ? (W.once ?? []) : [])];
        this.enqueue(lines, 0);
        if (lines.length && key !== "boy") this.with = key;
      } else if (rook.action.kind !== "walk") this.going = null;
    }
    // The morning's talk said: the gate one and Outrider go to their places.
    if (this.opening && !this.queue.length) {
      this.opening = false;
      for (const p of DAY.people) if (p.from) this.walk(ID[p.key]!, this.tile(p.at));
    }
    if (this.player(ROOK_ID).action.kind === "walk") this.faces = -1;
    this.fixLamp();
    while (this.queue.length && this.queue[0]!.at <= g.tick) {
      if (this.queue[0]!.line.lamp && this.fix && this.fix.at < 0) break;
      const { line } = this.queue.shift()!;
      // "Don't touch those.": she turns to the poles at her stump as she says it, so "those" are the poles (Ladi, 8 Dec).
      if (line.poles) this.polesUntil = g.tick + this.ticksOf(CREW.lamp, line.text, true);
      const who = line.by === "rook" ? "Rook" : CREW[line.by as keyof typeof CREW];
      this.lines.push({ who, text: line.text, player: line.by === "rook" ? ROOK_ID : ID[line.by]!, ...(line.draft ? { draft: true as const } : {}), ...(line.thought ? { thought: true as const } : { ...boxMark(line), ...(voiced(who, line.text) ? {} : { quiet: true as const }) }) });
    }
  }

  /** Ticks a line is up before the next: its reading time, or its take and a breath where that is longer (a thought has no take). */
  private ticksOf(who: string, text: string, aloud: boolean) {
    const take = aloud ? (VOICE_SECONDS[`${who}|${text}`] ?? 0) : 0;
    return Math.max(1, Math.ceil((Math.max(DAY.talk.lineSec + text.length * DAY.talk.perChar, take + DAY.talk.breath) * 1000) / this.beatMs));
  }

  /** Lines one after another, the first `after` ticks from now. A line that waits on the lamp (DAY.fix) sends him to it first. */
  private enqueue(lines: DayLine[], after: number) {
    let at = this.game.tick + after;
    for (const line of boxGroup(lines)) {
      if (line.lamp) this.toLamp();
      if (line.hold) at += Math.round((line.hold * 1000) / this.beatMs);
      this.queue.push({ at, line });
      at += this.ticksOf(line.by === "rook" ? "Rook" : CREW[line.by as keyof typeof CREW], line.text, !line.thought);
    }
  }

  /** The ring lamp nearest the lamp hand, and the open tile beside it nearest him. */
  private toLamp() {
    const c = this.game.board.center, hand = this.player(ID.lamp!).pos, rook = this.player(ROOK_ID).pos;
    const ring = DAY_LAMPS.filter((i) => !CAMP_LIGHTS[i]!.reach && !this.lit.includes(i));
    if (!ring.length) return;
    const far = (i: number, q: Pt) => Math.hypot(c.x + CAMP_LIGHTS[i]!.at[0] - q.x, c.y + CAMP_LIGHTS[i]!.at[1] - q.y);
    const lamp = ring.reduce((a, i) => (far(i, hand) < far(a, hand) ? i : a));
    let stand: Pt | null = null, bd = Infinity;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const q = pt(Math.round(c.x + CAMP_LIGHTS[lamp]!.at[0]) + dx, Math.round(c.y + CAMP_LIGHTS[lamp]!.at[1]) + dy);
        if (!this.open(q)) continue;
        const d = far(lamp, q) + 0.01 * Math.hypot(q.x - rook.x, q.y - rook.y);
        if (d < bd) (bd = d), (stand = q);
      }
    if (stand) this.fix = { lamp, stand, at: -1 };
  }

  /** He walks to her lamp once his "Let me take a look..." has been said; there, it is lit and steady a moment later, and his next line follows. */
  private fixLamp() {
    const f = this.fix, g = this.game, head = this.queue[0];
    if (!f || f.at >= 0 || !head?.line.lamp || head.at > g.tick) return;
    const rook = this.player(ROOK_ID);
    if (rook.pos.x === f.stand.x && rook.pos.y === f.stand.y) {
      f.at = g.tick;
      const wait = Math.max(1, Math.round((DAY.fix.sec * 1000) / this.beatMs)), shift = g.tick + wait - head.at;
      for (const q of this.queue) q.at += shift;
      this.lit.push(f.lamp);
      this.spark = { tick: g.tick, lamp: f.lamp };
    } else if (rook.action.kind !== "walk") this.walk(ROOK_ID, f.stand);
  }

  private say(l: CampLine) {
    if (l.who === "Rook") return void this.lines.push({ who: "Rook", text: l.text, player: ROOK_ID, ...(l.said ? { ...boxMark(l), ...(voiced("Rook", l.text) ? {} : { quiet: true }) } : { thought: true }), ...(l.final ? {} : { draft: true }) });
    const id = ID[CAMP.people.find((p) => p.name === l.who)?.key ?? ""] ?? -1;
    this.lines.push({ who: l.who, text: l.text, player: id, ...boxMark(l), ...(voiced(l.who, l.text) ? {} : { quiet: true }), ...(l.final ? {} : { draft: true }) });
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
        if (!this.open(q) && !(q.x === from.x && q.y === from.y)) continue;
        const d = Math.hypot(q.x - from.x, q.y - from.y);
        if (d < bd) (best = q), (bd = d);
      }
    return best;
  }

  private walk(id: number, to: Pt) {
    this.game.command(id, { action: { kind: "walk", to } });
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

  /** Who faces where while they stand: by day what each is at; in the dusk Outrider and the boy look down the dark road. */
  private looks() {
    const c = this.game.board.center, road = { x: c.x + 0.5, y: c.y + 12 }, rook = this.player(ROOK_ID).pos;
    const fireAt = CAMP.taps.find((t) => t.id === "fire")!.at;
    const cook = this.player(ID.cook!).pos, lampAt = this.fix && CAMP_LIGHTS[this.fix.lamp]!.at;
    const poles = this.game.tick < this.polesUntil, P = DAY.poles[0]!.at, faced = this.faces >= 0 && this.player(ROOK_ID).action.kind !== "walk" ? this.player(this.faces).pos : null;
    return [
      // At her lamp, he faces it.
      ...(this.fix && this.fix.at >= 0 && this.queue.length && lampAt ? [{ id: ROOK_ID, x: c.x + lampAt[0], y: c.y + lampAt[1] }] : []),
      // Beside whoever he walked up to, he faces them.
      ...(faced ? [{ id: ROOK_ID, x: faced.x, y: faced.y }] : []),
      ...DAY.people
      .filter((p) => !(p.key === "lamp" && this.leg >= 0))
      // On their way from the pot to their place, they look where they walk.
      .filter((p) => !p.from || this.opening || this.duskAt >= 0 || this.called || near(this.player(ID[p.key]!).pos, this.tile(p.at), 0))
      .map((p) => {
        const id = ID[p.key]!;
        // The morning's talk: the gate one to the cook and she to him; Outrider to Rook.
        if (this.opening && p.key === "gate") return { id, x: cook.x, y: cook.y };
        if (this.opening && p.key === "cook") return { id, ...this.player(ID.gate!).pos };
        if (this.opening && p.key === "outrider") return { id, x: rook.x, y: rook.y };
        if (p.key === "boy" && this.boyUp) return { id, ...road };
        if (p.key === "lamp" && poles) return { id, x: c.x + P[0], y: c.y + P[1] };
        if (p.key === this.with) return { id, x: rook.x, y: rook.y };
        if (p.key === "outrider" && this.called) return this.askAt >= 0 ? { id, x: rook.x, y: rook.y } : { id, ...road };
        // The afternoon gone by, they are at their evening places: walking, they look where they go; standing, at the fire.
        if (this.duskAt >= 0 && DAY.lapse.ends[p.key] && p.key !== "outrider" && p.key !== "lamp") return this.player(id).action.kind === "walk" ? null : { id, x: c.x + fireAt[0], y: c.y + fireAt[1] };
        return { id, x: c.x + p.looks[0], y: c.y + p.looks[1] };
      })
      .filter((l): l is { id: number; x: number; y: number } => !!l),
    ];
  }

  storyView(): StoryView {
    const g = this.game, c = g.board.center, rook = this.player(ROOK_ID).pos;
    const fire = CAMP.taps.find((t) => t.id === "fire")!.at;
    // The nightshades gathered so far, and how far the nearest on the road is from him (the hush at the gate).
    const shades = this.shades.map((i) => ({ x: c.x + CAMP.shades[i]![0], y: c.y + CAMP.shades[i]![1], near: false }));
    const hush = Math.min(99, ...this.shades.filter((i) => i < CAMP.gateShades).map((i) => Math.hypot(c.x + CAMP.shades[i]![0] - rook.x, c.y + CAMP.shades[i]![1] - rook.y)));
    const acts = DAY.people.filter((p) => p.act && !(p.key === "boy" && this.boyUp)).map((p) => ({ id: ID[p.key]!, act: p.act! }));
    return {
      run: DAY.title,
      movement: 0,
      title: DAY.title,
      ring: null,
      mark: null,
      kes: 0,
      rival: null,
      note: "",
      camp: {
        ...(this.goalAt >= 0 && this.duskAt < 0 && this.lapseAt < 0 && !this.opening ? { goal: DAY.goal.text } : {}),
        ...(this.done ? { done: true as const } : {}),
        taps: [],
        shades,
        looks: this.looks(),
        hear: { fire: Math.hypot(c.x + fire[0] - rook.x, c.y + fire[1] - rook.y), shade: hush },
        acts,
        day: { ...(this.dawn ? { dawn: this.secs(g.tick) >= DAY.dawn.thinAfter ? { go: true as const } : {} } : {}), ...(this.lapseAt >= 0 ? { lapse: this.lapseAt } : {}), ...(g.tick < this.polesUntil ? { poles: true as const } : {}), ...(this.duskAt >= 0 ? { dusk: this.duskAt } : {}), lit: this.lit.slice(), by: ID.lamp!, ...(this.spark ? { spark: this.spark } : {}) },
      },
    };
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
    return { game: this.game, goalAt: this.goalAt, called: this.called, dawn: this.dawn, duskAt: this.duskAt, lapseAt: this.lapseAt, lit: this.lit, askAt: this.askAt, boyUp: this.boyUp, done: this.done, ids: ID, opening: this.opening, fix: this.fix };
  }
}

const near = (a: Pt, b: Pt, r: number) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= r;
