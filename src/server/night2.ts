// Arc 1 Part 2, the second night at the crew's camp (engine/night2.ts has the shape and whose it is). The crew sit
// round the fire with their tune going, the gate barred behind him. He goes to his seat in the ring; the two kept
// pictures are held over the board while the tune runs; the tune stops and they speak of "she"; Outrider comes
// round the fire to stand by him, and a tap on him is the ask; the bar comes off the gate, and walking out by it
// ends the piece (the border road is next). Nothing is voiced that was not already.

import { voiced } from "../engine/voiced.js";
import { boxGroup, boxMark } from "../engine/boxed.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { Mover, pt, type Pt } from "../engine/board.js";
import { CAMP, seatTop, sitActs, type CampLine } from "../engine/camp.js";
import { NIGHT2 } from "../engine/night2.js";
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

/** Where the night has got to. */
type Stage = "in" | "sat" | "pics" | "she" | "round" | "asking" | "choice" | "free" | "yes" | "out";

export class Night2Room {
  private send: ((m: ServerMsg) => void) | null = null;
  private game!: Game;
  private stop: (() => void) | null = null;
  private lines: StoryLine[] = [];
  /** Lines due on a later tick. */
  private later: { at: number; f: () => void }[] = [];
  private stage: Stage = "in";
  /** The tick this stage began. */
  private since = 0;
  /** The tick the pictures were asked for, the tick the tune stopped, the tick the bar came off (-1: not yet). */
  private picsAt = -1;
  private quietAt = -1;
  private openedAt = -1;
  /** Outrider's way round the fire: 0 getting up, 1 to the far side, 2 to Rook's side, 3 there. */
  private leg = 0;
  /** The tick the boy was last tapped (he looks at Rook a moment), or -99. */
  private boyAt = -99;
  /** The tick he first stood in the gateway with the bar off, or -1. */
  private outAt = -1;
  /** After a "Not yet.": who he is walking up to, and the tick the gateway's thought last showed. */
  private going: string | null = null;
  /** Who he is turned to (a player id), from reaching them until he next walks. */
  private faces = -1;
  private gateSaid = -99;
  /** The choice is up from this tick (the lines before it have been read), or -1. */
  private choiceAt = -1;
  /** How often he has said "Not yet.". */
  private declines = 0;
  private done = false;

  /** The walkable map's beat, at NIGHT2.pace of it. */
  beatMs = TICK_MS / (POND_WALK_SPEED * NIGHT2.pace);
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
      case "answer":
        return this.answer(!!msg.yes);
      case "panels":
        // The page: the two pictures have been shown.
        if (this.stage === "pics") this.quiet();
        return;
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
    put(ROOK_ID, NIGHT2.rook);
    for (const p of NIGHT2.people) put(ID[p.key]!, p.at);
    this.stage = "in";
    this.since = 0;
    this.picsAt = this.quietAt = this.openedAt = this.outAt = -1;
    this.leg = 0;
    this.boyAt = -99;
    this.going = null;
    this.gateSaid = -99;
    this.choiceAt = -1;
    this.declines = 0;
    this.later = [];
    this.done = false;
    this.endClock();
    this.stop = this.clock.every(this.beatMs, () => this.onTick());
    this.broadcast();
  }

  private secs(ticks: number) {
    return (ticks * this.beatMs) / 1000;
  }

  private to(stage: Stage) {
    this.stage = stage;
    this.since = this.game.tick;
  }

  onTick() {
    const g = this.game;
    if (this.done) return;
    g.step();
    const rook = this.player(ROOK_ID), N = NIGHT2, age = this.secs(g.tick - this.since);
    switch (this.stage) {
      case "in": {
        // At his seat: he stays there, facing the fire.
        const seat = this.tile(N.seat.stand);
        if (rook.pos.x === seat.x && rook.pos.y === seat.y) g.command(ROOK_ID, { action: { kind: "idle" } }), this.to("sat");
        break;
      }
      case "sat":
        if (age >= N.pics.after) (this.picsAt = g.tick), this.to("pics");
        break;
      case "pics":
        // The page never answered: on anyway.
        if (age >= N.pics.most) this.quiet();
        break;
      case "she":
        // The talk read out, a beat, and Outrider gets up.
        if (!this.later.length && age >= N.she.after + this.secs(this.gap(N.she.lines)) + N.ask.after) this.to("round");
        break;
      case "round":
        this.round();
        break;
      case "asking":
        // His lines read (or his one line, asked again): the choice, which waits for the player.
        if (this.choiceAt >= 0 && g.tick >= this.choiceAt) this.to("choice");
        break;
      case "choice":
        break;
      case "free": {
        // Back in the walkable camp: beside whoever he tapped, they answer.
        const key = this.going;
        if (rook.action.kind === "walk") this.faces = -1;
        if (key && rook.action.kind !== "walk") {
          this.going = null;
          if (near(rook.pos, this.player(ID[key]!).pos, 1)) (this.faces = ID[key]!), this.tapped(key);
        }
        break;
      }
      case "yes":
        if (!this.later.length && age >= this.secs(this.ticksFor(N.ask.yes)) + N.gate.after) (this.openedAt = g.tick), this.to("out");
        break;
      case "out": {
        const inGate = rook.pos.y - g.board.center.y >= N.gate.row;
        if (inGate && this.outAt < 0) this.outAt = g.tick;
        if (this.outAt >= 0 && this.secs(g.tick - this.outAt) >= N.end.holdSec) {
          this.done = true;
          if (!this.chain) this.lines.push({ who: "", text: "(The border road comes next: the walk down the lit posts to the ruin.)", talk: true });
        }
        break;
      }
    }
    this.due();
    this.broadcast();
  }

  /** The tune stops, and a beat later they speak of her. */
  private quiet() {
    this.quietAt = this.game.tick;
    this.to("she");
    this.sayAll(NIGHT2.she.lines, Math.ceil((NIGHT2.she.after * 1000) / this.beatMs));
  }

  /** Outrider off his keg (a step onto the open tile beside it: the keg itself is no ground to walk from), round the fire, to Rook's side. */
  private round() {
    const g = this.game, A = NIGHT2.ask, out = this.player(ID.outrider!);
    const at = (q: readonly [number, number]) => {
      const t = this.tile(q);
      return out.pos.x === t.x && out.pos.y === t.y;
    };
    if (this.leg === 0) {
      out.pos = this.tile(A.up);
      this.leg = 1;
      return;
    }
    const to = this.leg === 1 ? A.via : A.to;
    if (at(to)) {
      if (this.leg === 1) this.leg = 2;
      else return void ((this.leg = 3), g.command(out.id, { action: { kind: "idle" } }), this.ask(NIGHT2.ask.lines));
    } else if (out.action.kind !== "walk") this.walk(out.id, this.tile(to));
    // Held up for long enough: he is put there.
    if (this.secs(g.tick - this.since) > 20) (out.pos = out.prev = this.tile(A.to)), (this.leg = 3), this.ask(A.lines);
  }

  /** He asks (the four lines, or after a "Not yet." his one), and when it has been read the two buttons come up. */
  private ask(ls: CampLine[]) {
    this.to("asking");
    this.going = null;
    this.game.command(ROOK_ID, { action: { kind: "idle" } });
    this.sayAll(ls);
    this.choiceAt = this.game.tick + this.gap(ls);
  }

  /** The choice: "Shake on it", and Rook says he will light it and the bar comes off; "Not yet.", and he is back in the camp to walk round, as often as he likes. */
  private answer(yes: boolean) {
    if (this.stage !== "choice" || this.done) return;
    this.choiceAt = -1;
    if (yes) return void (this.to("yes"), this.sayAll([NIGHT2.ask.yes]), this.due(), this.broadcast());
    this.declines++;
    this.to("free");
    this.sayAll([NIGHT2.ask.declined]);
    this.due();
    this.broadcast();
  }

  /** After a "Not yet.", somebody tapped: Outrider asks again; each of the others has a line about his "Not yet." (NIGHT2.ask.afterNo); the boy turns to him and Rook has a thought. */
  private tapped(key: string) {
    if (key === "outrider") return this.ask([NIGHT2.ask.again]);
    if (key === "boy") this.boyAt = this.game.tick;
    this.later = [];
    const l = NIGHT2.ask.afterNo[key];
    this.sayAll(l ? [l] : (CAMP.says[key]?.again ?? []));
  }

  // ------------------------------------------------------------------ taps

  /**
   * Before he is at his seat a tap walks him (to his seat, from anywhere near it; up to somebody; not out by the barred
   * gate). At his seat nothing moves him until the bar is off, and the one tap that answers is Outrider at his side.
   */
  private act(msg: Extract<ClientMsg, { t: "act" }>) {
    if (this.done) return;
    const g = this.game, N = NIGHT2;
    const action = cleanAction(msg.action, g);
    const to = action?.kind === "walk" ? action.to : null;
    if (!to) return;
    const who = g.players.find((p) => p.id !== ROOK_ID && p.pos.x === to.x && p.pos.y === to.y);
    if (this.stage === "free") {
      // The gate is still barred: his thought, and he stays inside.
      if (to.y - g.board.center.y >= N.gate.row) {
        if (g.tick - this.gateSaid >= CAMP.gateway.again) (this.gateSaid = g.tick), (this.later = []), this.sayAll(CAMP.taps.find((t) => t.id === "gateway")!.first);
        return;
      }
      this.going = who ? (Object.keys(ID).find((k) => ID[k] === who.id) ?? null) : null;
      if (who) return void this.walk(ROOK_ID, this.besideOpen(who.pos, this.player(ROOK_ID).pos));
      return void g.command(ROOK_ID, { action });
    }
    if (this.stage !== "in" && this.stage !== "out") return;
    if (this.stage === "in") {
      // The gate is barred: no walking into the gateway.
      if (to.y - g.board.center.y >= N.gate.row) return;
      const seat = this.tile(N.seat.at), stand = this.tile(N.seat.stand);
      if (near(to, seat, 1) && !who) return void this.walk(ROOK_ID, stand);
    }
    // The boy: he looks round at him, and says nothing.
    if (who?.id === ID.boy) this.boyAt = g.tick;
    if (who) return void this.walk(ROOK_ID, this.besideOpen(who.pos, this.player(ROOK_ID).pos));
    g.command(ROOK_ID, { action });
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

  /** Lines one after another, the first after `wait` ticks. */
  private sayAll(ls: CampLine[], wait = 0) {
    let at = this.game.tick + wait;
    for (const l of boxGroup(ls)) {
      this.later.push({ at, f: () => this.say(l) });
      at += this.ticksFor(l);
    }
  }

  private due() {
    const g = this.game;
    const now = this.later.filter((l) => l.at <= g.tick);
    this.later = this.later.filter((l) => l.at > g.tick);
    for (const l of now) l.f();
  }

  /** Spoken aloud, Rook's too where the line is `said`; his others are thoughts, silent bubbles. */
  private say(l: CampLine) {
    if (l.who === "Rook" && !l.said) return void this.lines.push({ who: "Rook", text: l.text, player: ROOK_ID, thought: true, ...(l.final ? {} : { draft: true }) });
    const id = l.who === "Rook" ? ROOK_ID : (ID[CAMP.people.find((p) => p.name === l.who)?.key ?? ""] ?? -1);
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
    let best: Pt = from, bd = Infinity;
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

  /** Everyone faces the fire (the boy, the lamp hand); at his seat so does he; Outrider at his side faces him, and with the bar off looks to the gate. */
  private looks() {
    const fire = this.tile(NIGHT2.fire), rook = this.player(ROOK_ID).pos, c = this.game.board.center;
    const out = NIGHT2.people.filter((p) => p.key !== "boy" && (p.key !== "outrider" || this.leg === 0)).map((p) => ({ id: ID[p.key]!, x: fire.x, y: fire.y }));
    // The boy watches the lamp hand play; tapped, he looks round at Rook for a moment.
    const lamp = this.player(ID.lamp!).pos, tapped = this.secs(this.game.tick - this.boyAt) < NIGHT2.boy.lookSec;
    out.push(tapped ? { id: ID.boy!, x: rook.x, y: rook.y } : { id: ID.boy!, x: lamp.x, y: lamp.y });
    if (this.leg === 3) out.push(this.stage === "out" ? { id: ID.outrider!, x: c.x + 0.5, y: c.y + NIGHT2.gate.row } : { id: ID.outrider!, x: rook.x, y: rook.y });
    if (this.stage !== "in" && this.stage !== "out" && this.stage !== "free") out.push({ id: ROOK_ID, x: fire.x, y: fire.y });
    // Beside whoever he walked up to, he faces them (Ladi, 8 Dec).
    else if (this.stage === "free" && this.faces >= 0 && this.player(ROOK_ID).action.kind !== "walk") out.push({ id: ROOK_ID, ...this.player(this.faces).pos });
    return out;
  }

  storyView(): StoryView {
    const g = this.game, c = g.board.center, rook = this.player(ROOK_ID).pos, N = NIGHT2;
    // The nightshades stand where the light stops, as on the first night; none can be walked up to.
    const shades = CAMP.shades.map(([x, y]) => ({ x: c.x + x, y: c.y + y, near: false }));
    const hush = Math.min(...shades.slice(0, CAMP.gateShades).map((s) => Math.hypot(s.x - rook.x, s.y - rook.y)));
    const goal = this.stage === "in" ? (this.secs(g.tick) >= N.goal.after ? N.goal.seat : undefined) : this.stage === "free" ? N.goal.later : this.stage === "out" ? N.goal.out : undefined;
    const taps = this.stage === "in" ? [{ ...this.tile(N.seat.stand), h: 0.3 }] : [];
    return {
      run: N.title,
      movement: 0,
      title: N.title,
      ring: null,
      mark: null,
      kes: 0,
      rival: null,
      note: "",
      camp: {
        ...(goal && !this.done ? { goal } : {}),
        ...(this.done ? { done: true as const } : {}),
        ...(this.stage === "choice" ? { ask: N.ask.choice } : {}),
        taps,
        shades,
        looks: this.looks(),
        hear: { fire: Math.hypot(c.x + N.fire[0] - rook.x, c.y + N.fire[1] - rook.y), shade: hush },
        // The boy on the ground; the crew on their seats while they are at them; and Rook on the keg beside the tile he stands on, from when he gets there.
        acts: [
          ...N.people.filter((p) => p.act).map((p) => ({ id: ID[p.key]!, act: p.act! })),
          ...sitActs(g.players.filter((p) => p.id !== ROOK_ID), c),
          ...(this.stage !== "in" && this.stage !== "free" && this.stage !== "out" && rook.x === c.x + N.seat.stand[0] && rook.y === c.y + N.seat.stand[1] ? [{ id: ROOK_ID, act: "sit", top: seatTop(N.seat.at) ?? 0, off: [N.seat.at[0] - N.seat.stand[0], N.seat.at[1] - N.seat.stand[1]] as [number, number] }] : []),
        ],
        night2: {
          ...(this.picsAt >= 0 ? { pics: this.picsAt } : {}),
          ...(this.quietAt >= 0 ? { quiet: this.quietAt } : {}),
          ...(this.openedAt < 0 ? { bar: { x: c.x + 0.5, y: c.y + N.gate.row } } : { opened: this.openedAt }),
        },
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
    return { game: this.game, stage: this.stage, picsAt: this.picsAt, quietAt: this.quietAt, openedAt: this.openedAt, done: this.done, ids: ID, declines: this.declines };
  }
}

const near = (a: Pt, b: Pt, r: number) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= r;
