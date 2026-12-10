// Arc 1 Part 2, the Fixer's street on night 3 (engine/street.ts): the same walk, with Zohra's lantern in his hand and a
// dead lamp up the wall lane to relight. It is run 9's own room (the lantern, its beam, its pull are the real ones), on
// the street's stretch of the city, with the street's dials over RUN9's while it is open and RUN9's own put back when it
// closes. Nothing is at stake: no glass, no nightshades, no round to lose. The lamp lit, he may stay or go; the Fixer's
// door takes him back in.

import { Board, Mover, Tile, pt, type Pt } from "../engine/board.js";
import { CITY_PLACE, cityTile, type CityView, type XY } from "../engine/city.js";
import { RUN9, type LanternView } from "../engine/city9.js";
import type { ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { TICK_MS } from "../engine/game.js";
import { kickSide } from "../engine/monkey.js";
import { MONKEY, monkeyStart, monkeyStep, type MonkeyState } from "../engine/monkey.js";
import { STREET, STREET_LAMP, STREET_NIGHT3, STREET_THOUGHT } from "../engine/street.js";
import { voiced } from "../engine/voiced.js";
import { ROOK_ID, type CityFigure } from "./city.js";
import { Run9Room } from "./city9.js";
import { setDials } from "./recorder.js";
import { realClock, type Clock } from "./room.js";

const FIRST_ID = 2, VISIT = 3 as const;
const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** RUN9's own dials, kept while a street lamp room has its dials over them (null: none is open). */
let kept: string | null = null;
function dialsOn() {
  kept ??= JSON.stringify(RUN9);
  setDials(RUN9, STREET_LAMP.dials);
}
export function streetLampDialsOff() {
  if (kept !== null) setDials(RUN9, JSON.parse(kept));
  kept = null;
}

export class StreetLampRoom extends Run9Room {
  readonly visit = VISIT;
  private goingIn = false;
  private met: number[] = [];
  private thought = false;
  private out = false;
  /** Who he tapped and is walking up to: only that makes anyone speak (as on night 2: server/street.ts). */
  private target: number | null = null;
  /** Where they stood when he tapped them: one who has walked on since (the two going to their places as the lamp comes alight) is followed. */
  private targetAt: Pt | null = null;
  /** The third night at the lamp: Fen's talk about Solenne said; his mother's exchanges so far. */
  private fenTalked = false;
  private fenLater = 0;
  private motherSaid = 0;
  /** The porter's son's lines said so far. */
  private sonSaid = 0;
  /** The two at play once the lamp burns: the ball's flight (who kicked, the ticks it left and lands) and the next kick's tick. */
  private ball: { from: number; to: number; t0: number; t1: number } | null = null;
  private nextKick = -1;
  /** Monkey in the middle, while it is played; the column Rook is making for; the last game's end, shown a while; the coin won. */
  private monkey: MonkeyState | null = null;
  private want = 0;
  private ended: { won: boolean; until: number } | null = null;
  private coin = false;
  /**
   * The game's script (STREET_NIGHT3.dounia, .fen, .rook): what waits to be said this tick; the game held until this tick
   * while the words at its start or a round's are read; how the last game ended; games begun; whether round 2 has ever been
   * reached (its exchange is heard once); her "luck" and Fen's "Good catch" said this game; the three options shown (from
   * this tick: after the rules told again, once they are read); Fen running for a missed ball.
   */
  private says: StoryLine[] = [];
  private holdUntil = 0;
  private last: "won" | "missed" | null = null;
  private games = 0;
  private reached2 = false;
  private luck = false;
  private good = false;
  private menuAt: number | null = null;
  private fetching = false;
  /** The moment the lamp is lit: the two look up at it until this tick (Fen a little less long), and only then go to their places. */
  private cheerUntil = -1;
  /** Their first kick made (Ladi, 9 Dec: a tap on Fen while his thanks showed spoke over it: "that conversation should be locked until they start kicking the soccer ball"). */
  private kicked = false;
  private roll: () => number;

  constructor(clock: Clock = realClock, seed: () => number = () => Math.floor(Math.random() * 2 ** 31)) {
    dialsOn();
    super(clock, seed);
    let q = (seed() % 2147483646) + 1;
    this.roll = () => (q = (q * 48271) % 2147483647) / 2147483647;
    // Run 9's opening thought is the warehouse's, not the street's.
    this.startSaid = true;
  }

  private get people() {
    return STREET.people[VISIT];
  }

  protected override bankTile(): Pt {
    return cityTile(STREET_LAMP.lamp);
  }

  /** The street's stretch and, on this night, its west end and the lane off it (STREET_LAMP.west): everything else of the city is shut to him. */
  protected override boardFor(base: Board): Board {
    const b = new Board(base.width, base.height, base.tiles.slice());
    b.deep = base.deep;
    b.frame = base.frame;
    b.phoneSpan = base.phoneSpan;
    const boxes = [STREET.box, STREET_LAMP.west].map((B) => ({ a: cityTile([B.x0, B.y0]), c: cityTile([B.x1, B.y1]) }));
    for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (!boxes.some(({ a, c }) => x >= a.x && x <= c.x && y >= a.y && y <= c.y)) b.tiles[y * b.width + x] = Tile.Wall;
    return b;
  }

  protected override start(): { rook: XY; others: CityFigure[]; spots: readonly XY[] } {
    return { rook: CITY_PLACE.doors.fixer.stand, others: this.people.map((p, i) => ({ id: FIRST_ID + i, name: p.name, at: p.at })), spots: [STREET_LAMP.light] };
  }

  override connect(send: (m: ServerMsg) => void) {
    const c = super.connect(send);
    const door = cityTile(CITY_PLACE.doors.fixer.door), stand = cityTile(CITY_PLACE.doors.fixer.stand);
    return {
      message: (raw: string) => {
        let to: Pt | null = null;
        try {
          const m = JSON.parse(raw) as { t?: string; action?: { kind?: string; to?: { x?: number; y?: number } } };
          // Monkey in the middle: he only steps along his line across the lane (a tap's column; A or the left arrow a square west, D or the right one east).
          // The three options: "Let's play again.", "How do I play?", "Never mind.".
          if ((m as { t?: string }).t === "answer" && this.menuAt !== null && !this.monkey) {
            const a = m as { yes?: boolean; pick?: number }, N = STREET_NIGHT3;
            if (this.game.tick < this.menuAt) return;
            this.menuAt = null;
            if (!a.yes) return;
            // The first time: his ask, and the first game with the rules told once, Fen's way and then hers.
            if (!this.games) return void (this.startGame(), this.talk([N.dounia.play, N.fen.start, N.dounia.catches], true));
            if (Number(a.pick) === 1) {
              // The rules, told with nobody playing (STREET_NIGHT3.how); then the options again.
              const sec = this.talk(N.how);
              this.menuAt = this.game.tick + Math.ceil((sec * 1000) / TICK_MS);
            } else {
              const missed = this.last === "missed";
              this.startGame();
              if (missed) this.talk([N.dounia.again], true);
            }
            return;
          }
          if (this.monkey) {
            const cols = MONKEY.rounds[this.monkey.round]!.cols, x0 = this.gameAt(cols).x0, clamp = (c: number) => Math.max(0, Math.min(cols - 1, c));
            const t = m as { t?: string; turn?: number; x?: number; action?: { kind?: string; to?: { x?: number } } };
            if (t.t === "aim" && t.turn) this.want = clamp(this.monkey.rook + Math.sign(Number(t.turn)));
            else if (t.t === "aim" && t.x) this.want = clamp(this.monkey.rook + Math.sign(Number(t.x)));
            if (t.t === "act" && t.action?.kind === "walk" && t.action.to) this.want = clamp(Math.round(Number(t.action.to.x)) - x0);
            return;
          }
          if (m.t === "act") {
            this.menuAt = null;
            this.goingIn = false;
            this.target = null;
            if (m.action?.kind === "walk" && m.action.to) to = pt(Number(m.action.to.x), Number(m.action.to.y));
          }
        } catch {
          return;
        }
        if (to && !this.out) {
          const me = this.rook().pos;
          // A tap on the Fixer's door (or, from somewhere else, the step in front of it): to the door, and in.
          if (cheb(to, door) <= 1 && (to.x !== me.x || to.y !== me.y || (me.x === stand.x && me.y === stand.y))) {
            this.goingIn = true;
            return c.message(JSON.stringify({ t: "act", action: { kind: "walk", to: stand } }));
          }
          // A tap on someone: the tile in front of them.
          const who = this.people.findIndex((_, i) => this.player(FIRST_ID + i).pos.x === to!.x && this.player(FIRST_ID + i).pos.y === to!.y);
          if (who >= 0) {
            this.target = FIRST_ID + who;
            this.targetAt = to;
            return c.message(JSON.stringify({ t: "act", action: { kind: "walk", to: this.beside(to) } }));
          }
        }
        c.message(raw);
      },
      close: () => {
        streetLampDialsOff();
        c.close();
      },
    };
  }

  /** The tile in front of someone, or behind them where the wall is in front. */
  private beside(to: Pt): Pt {
    const front = pt(to.x, to.y - 1);
    return this.game.board.passable(front, Mover.Walker) ? front : pt(to.x, to.y + 1);
  }

  /** The lamp lit ends nothing: he stays on the street. */
  protected override win() {}

  protected override play() {
    super.play();
    const g = this.game, me = this.rook(), stand = cityTile(CITY_PLACE.doors.fixer.stand), lines: StoryLine[] = [];
    if (this.goingIn && me.action.kind !== "walk") {
      if (cheb(me.pos, stand) <= 1) this.out = true;
      this.goingIn = false;
    }
    // His thought as he walks the row, once.
    const T = STREET_THOUGHT[VISIT];
    if (T && !this.thought && cheb(me.pos, stand) >= STREET.thoughtAt) (this.thought = true), lines.push({ who: T.who, text: T.text, player: ROOK_ID, thought: true, quiet: true, ...(T.draft ? { draft: true as const } : {}) });
    // The one he tapped has walked on: after them, once they have stopped.
    if (me.action.kind !== "walk" && this.target != null && this.targetAt) {
      const them = this.player(this.target);
      if (them.action.kind !== "walk" && (them.pos.x !== this.targetAt.x || them.pos.y !== this.targetAt.y) && cheb(them.pos, me.pos) > STREET.reach) {
        this.targetAt = them.pos;
        g.command(ROOK_ID, { action: { kind: "walk", to: this.beside(them.pos) } });
      }
    }
    // Standing with the one he tapped: the third night's lines (STREET_NIGHT3), or the game.
    if (me.action.kind !== "walk" && this.target != null && cheb(this.player(this.target).pos, me.pos) <= STREET.reach) {
      const id = this.target, name = this.people[id - FIRST_ID]!.name, N = STREET_NIGHT3;
      this.target = null;
      // The lamp has only just caught: the two say nothing more until their first kick.
      const locked = this.lampLit() && !this.kicked && (name === "Fen" || name === "Dounia");
      const say = (ls: { who: string; text: string }[]) => {
        for (const l of ls) lines.push({ who: l.who, text: l.text, player: l.who === "Rook" ? ROOK_ID : id, ...(voiced(l.who, l.text) ? {} : { quiet: true as const }) });
      };
      if (!this.met.includes(id)) this.met.push(id);
      if (locked) void 0;
      else if (name === "Fen" && !this.lampLit()) say([N.fenAsk]);
      else if (name === "Fen" && !this.fenTalked && !this.monkey) (this.fenTalked = true), say(N.fenLit);
      else if (name === "Fen" && !this.monkey) say([N.fenLater[Math.min(this.fenLater++, N.fenLater.length - 1)]!]);
      // The porter's son on his step: his first line once, then the second at every later tap (STREET_NIGHT3.porterSon).
      else if (name === "The porter's son") say([N.porterSon[Math.min(this.sonSaid++, N.porterSon.length - 1)]!]);
      else if (name === "Fen's mother") say(N.mother[Math.min(this.motherSaid++, N.mother.length - 1)]!);
      else if (name === "Dounia" && !this.lampLit()) say([N.dounia.dark]);
      else if (name === "Dounia" && !this.monkey) {
        // A tap never starts a game by itself: the first time he may ask to play or not; after the first game, the three options (after a win she asks first).
        if (!this.games) this.talk(N.first.says);
        if (this.games && this.last === "won") say([N.dounia.after]);
        this.menuAt = g.tick;
      }
    }
    this.kickabout();
    this.stepGame();
    lines.push(...this.says.splice(0));
    if (lines.length) this.send?.({ t: "say", lines });
    void g;
  }

  private id(name: string) {
    return FIRST_ID + this.people.findIndex((p) => p.name === name);
  }
  /** Puts a figure on a square at once (the game's and the kickabout's own steps: a square or two a tick). */
  private set(id: number, x: number, y: number) {
    const p = this.player(id);
    p.pos = pt(x, y);
    p.action = { kind: "idle" };
  }

  /** The lamp lit, and no game on: the two kick the ball back and forth along the lane, one of them taking a step now and then. */
  private kickabout() {
    const g = this.game, P = STREET_NIGHT3.play;
    if (!this.lampLit() || this.monkey) return;
    const fen = this.id("Fen"), dounia = this.id("Dounia");
    // After a miss Fen is fetching the ball: it is his once he has it, and then the two go back to their places.
    if (this.fetching) {
      if (this.player(fen).action.kind === "walk" || (this.ball && g.tick < this.ball.t1)) return;
      this.fetching = false;
      if (this.ball) this.ball = { ...this.ball, to: fen };
    }
    if (this.cheerUntil < 0) {
      // It has just caught: Fen's thanks, and the ball is hers to kick down the lane first.
      const L = STREET_NIGHT3.lit;
      this.says.push({ who: L.who, text: L.text, player: fen, ...(voiced(L.who, L.text) ? {} : { quiet: true as const }) });
      this.cheerUntil = g.tick + Math.ceil(((STREET.read.base + STREET.read.perChar * L.text.length) * 1000) / TICK_MS);
      this.ball = { from: fen, to: dounia, t0: g.tick, t1: g.tick };
    }
    if (g.tick < this.cheerUntil) return;
    if (this.nextKick < 0) {
      // To their places once they have looked.
      g.command(fen, { action: { kind: "walk", to: cityTile(P.fen) } });
      g.command(dounia, { action: { kind: "walk", to: cityTile(P.dounia) } });
      this.nextKick = g.tick + 6;
      return;
    }
    if (g.tick < this.nextKick || this.player(fen).action.kind === "walk" || this.player(dounia).action.kind === "walk") return;
    const from = this.ball?.to === dounia ? dounia : fen, to = from === fen ? dounia : fen;
    this.ball = { from, to, t0: g.tick, t1: g.tick + P.fly };
    this.kicked = true;
    this.nextKick = g.tick + P.fly + P.rest;
    // The one who has just kicked sometimes shifts a square along their side.
    if (this.roll() < P.step) {
      const home = cityTile(from === fen ? P.fen : P.dounia), at = this.player(from).pos, x = at.x === home.x ? home.x + (this.roll() < 0.5 ? -1 : 1) : home.x;
      g.command(from, { action: { kind: "walk", to: pt(x, home.y) } });
    }
  }

  /** The squares the game is on (board tiles), for a round's columns: each one's row across the lane, and the board column of the engine's column 0 (the west end of the middle `cols`; columns count east). */
  private gameAt(cols: number) {
    const G = STREET_NIGHT3.game;
    return { fen: cityTile([0, G.fen]).y, rook: cityTile([0, G.rook]).y, dounia: cityTile([0, G.dounia]).y, x0: cityTile([G.west + (G.wide - cols) / 2, 0]).x };
  }

  /** The game's lines, said in turn (text only until there are takes); `hold`: the game waits while they are read. Returns the seconds they take to read. */
  private talk(ls: { who: string; text: string }[], hold = false) {
    let sec = 0;
    for (const l of ls) this.says.push({ who: l.who, text: l.text, player: l.who === "Rook" ? ROOK_ID : this.id(l.who), ...(voiced(l.who, l.text) ? {} : { quiet: true as const }) }), (sec += STREET.read.base + STREET.read.perChar * l.text.length);
    if (hold && this.monkey) this.holdUntil = this.game.tick + Math.ceil((sec * 1000) / TICK_MS);
    return sec;
  }

  private startGame() {
    this.monkey = monkeyStart(this.roll);
    this.want = this.monkey.rook;
    this.ball = null;
    this.ended = null;
    this.luck = this.good = false;
    this.games++;
    this.menuAt = null;
    this.fetching = false;
    // The lantern shut for the game: its beam would lie over his row.
    if (this.shard) (this as unknown as { turnKey(): void }).turnKey();
    this.putGame();
  }

  private putGame() {
    const m = this.monkey!, at = this.gameAt(MONKEY.rounds[m.round]!.cols);
    this.set(this.id("Fen"), at.x0 + m.fen, at.fen);
    this.set(this.id("Dounia"), at.x0 + m.niece, at.dounia);
    this.set(ROOK_ID, at.x0 + m.rook, at.rook);
  }

  /** One tick of the game: his step toward the column he asked for, theirs, the kick; at its end the two go back to their kickabout. */
  private stepGame() {
    const m = this.monkey, g = this.game;
    if (!m) return;
    // Her words at the game's start or a round's are read before the next kick.
    if (g.tick < this.holdUntil) return this.putGame();
    const round = m.round, was = m.phase, hers = m.kicker === "niece", D = STREET_NIGHT3.dounia, F = STREET_NIGHT3.fen;
    monkeyStep(m, this.want - m.rook, this.roll);
    // The whole width for the last round: the columns count from further west (engine/monkey.ts), and so does the one he asked for.
    if (m.round !== round) this.want += (MONKEY.rounds[m.round]!.cols - MONKEY.rounds[round]!.cols) / 2;
    this.putGame();
    const fen = this.id("Fen"), dounia = this.id("Dounia");
    if (was === "settle" && m.phase === "fly") {
      const [from, to] = m.kicker === "fen" ? [fen, dounia] : [dounia, fen];
      this.ball = { from, to, t0: g.tick, t1: g.tick + MONKEY.fly * 2 };
    }
    // Caught: it stops with him. Missed: it runs on to the other one.
    if (was === "fly" && m.phase === "pause") this.ball = null;
    // Only once the ball has reached him and he has it: while it is still in the air nothing is said (Ladi, 9 Dec 12:44 PM PT: "They say Good catch
    // and that was luck even when you miss before saying the miss lines").
    const caught = was === "fly" && m.phase !== "fly" && m.phase !== "missed";
    // A catch: her "luck" once a game in round 1, with Fen's echo; Fen's own kick caught, his "Good catch" (the first of a game).
    if (caught && hers && round === 0 && !this.luck) (this.luck = true), this.talk([D.luck, F.luck]);
    if (caught && !hers && !this.good) (this.good = true), this.talk([F.catch]);
    if (m.phase === "won") this.talk([D.won]);
    else if (m.phase === "missed") this.talk([D.missed, F.get]);
    else if (m.round !== round && m.round === 1) this.talk(this.reached2 ? [D.bend] : [D.bend, F.bend, D.noBend, STREET_NIGHT3.rook.foot, D.ready], true), (this.reached2 = true);
    else if (m.round !== round) this.talk([D.round3], true);
    if (m.phase === "won" || m.phase === "missed") {
      this.last = m.phase;
      this.holdUntil = 0;
      // A miss: Fen runs for the ball himself, to where it stopped.
      if (m.phase === "missed") {
        this.fetching = true;
        const at = this.player(m.kicker === "fen" ? dounia : fen).pos;
        if (m.kicker === "fen") g.command(fen, { action: { kind: "walk", to: pt(at.x, at.y - 1) } });
      }
      if (m.phase === "won") this.coin = true;
      this.ended = { won: m.phase === "won", until: g.tick + 16 };
      this.monkey = null;
      this.nextKick = -1;
    }
  }

  private lampLit() {
    return this.state.banks >= 1;
  }

  /** The lantern's view, without the warehouse's fire or its goal: the lamp is the city's own post. */
  override lanternView(): LanternView {
    const v = super.lanternView();
    return { ...v, brazier: { ...v.brazier, r: 0, lit: 0 }, goal: undefined };
  }

  protected override extra(): Partial<CityView> {
    const lamp = cityTile(STREET_LAMP.lamp);
    return { lantern: this.lanternView(), lamps: [{ x: lamp.x, y: lamp.y, r: this.lampLit() ? STREET_LAMP.pool : 0 }] };
  }

  /** Who faces what: someone near him looks his way (as on night 2's street). */
  private looks() {
    const me = this.rook().pos, out: { id: number; x: number; y: number }[] = [];
    this.people.forEach((p, i) => {
      const at = this.player(FIRST_ID + i).pos, d = cheb(at, me);
      const onHim = p.looks === "none" ? false : p.looks === "nod" ? d <= STREET.glance : d <= STREET.glance && d > STREET.reach;
      // At play the two face each other along the lane; his mother watches them.
      const other = this.lampLit() && (p.name === "Fen" || p.name === "Dounia") ? this.player(this.id(p.name === "Fen" ? "Dounia" : "Fen")).pos : null;
      // The lamp has just caught: the two look up at it, Dounia a moment longer than Fen.
      const up = other && this.cheerUntil >= 0 && this.game.tick < this.cheerUntil - (p.name === "Fen" ? 2 : 0) ? cityTile(STREET_LAMP.lamp) : null;
      const idle = up ?? other ?? (p.watch ? cityTile(p.watch) : pt(at.x, at.y - 3));
      out.push(onHim && !other ? { id: FIRST_ID + i, x: me.x, y: me.y } : { id: FIRST_ID + i, x: idle.x, y: idle.y });
    });
    // In the game he faces whoever's kick it is (Ladi, 9 Dec 11:49 AM PT: "Can you have Rook face the person who is kicking?").
    if (this.monkey) {
      const k = this.player(this.id(this.monkey.kicker === "fen" ? "Fen" : "Dounia")).pos;
      out.push({ id: ROOK_ID, x: k.x, y: k.y });
    }
    return out;
  }

  override storyView(): StoryView {
    const v = super.storyView(), door = cityTile(CITY_PLACE.doors.fixer.stand);
    // A safe, lit street like night 2's: none of the dark runs' dusk, frost or warmth.
    delete v.dusk;
    delete v.run1;
    return {
      ...v,
      run: STREET.title,
      title: STREET.title,
      street: {
        visit: VISIT,
        door: { x: door.x, y: door.y },
        people: this.people.map((_, i) => ({ id: FIRST_ID + i, x: this.player(FIRST_ID + i).pos.x, y: this.player(FIRST_ID + i).pos.y })),
        looks: this.looks(),
        goal: this.goalLine(),
        ...(this.ballView() ? { ball: this.ballView()! } : {}),
        ...(this.gameView() ? { game: this.gameView()! } : {}),
        ...(this.ended && this.game.tick < this.ended.until ? { ended: this.ended.won ? ("won" as const) : ("missed" as const) } : {}),
        ...(this.kickView() ? { kick: this.kickView()! } : {}),
        ...(this.coin ? { coin: true as const } : {}),
        ...(this.menuAt !== null && !this.monkey && this.game.tick >= this.menuAt ? { ask: { text: "", choices: [...(this.games ? STREET_NIGHT3.menu : STREET_NIGHT3.first).choices], no: (this.games ? STREET_NIGHT3.menu : STREET_NIGHT3.first).no } } : {}),
        ...(this.out ? { done: true as const } : {}),
      },
    };
  }

  /** The kick that is coming: in the game once both have stopped; at their kickabout, whoever has the ball, when the wait is up. */
  private kickView(): { by: number; at: number } | undefined {
    const g = this.game, m = this.monkey, fen = this.id("Fen"), dounia = this.id("Dounia");
    if (m) return m.phase === "settle" ? { by: m.kicker === "fen" ? fen : dounia, at: g.tick + m.left } : undefined;
    if (!this.lampLit() || this.nextKick <= g.tick) return undefined;
    if (this.ball && g.tick < this.ball.t1) return undefined;
    return { by: this.ball?.to === dounia ? dounia : fen, at: this.nextKick };
  }

  private goalLine() {
    const m = this.monkey, W = STREET_NIGHT3.words;
    if (m) return W.round(m.round + 1, MONKEY.rounds.length, m.caught, MONKEY.catches);
    if (this.ended && this.game.tick < this.ended.until) return this.ended.won ? W.won : W.missed;
    return this.lampLit() ? STREET.goal : STREET_LAMP.goal;
  }

  /** The ball: before the lamp burns it lies at Fen's feet; in the air, where it left and where it lands (board tiles) and the ticks; else at the feet of whoever has it. */
  private ballView(): NonNullable<StoryView["street"]>["ball"] | undefined {
    const g = this.game, fen = this.id("Fen"), at = (id: number) => ({ x: this.player(id).pos.x, y: this.player(id).pos.y });
    const m = this.monkey;
    if (m) {
      const A = this.gameAt(MONKEY.rounds[m.round]!.cols), kicker = m.kicker === "fen" ? fen : this.id("Dounia"), other = m.kicker === "fen" ? this.id("Dounia") : fen;
      if (m.phase === "fly" && this.ball) {
        // To the square it crosses his line on (the one he stands on, where either of two would catch it), and on to the other if he is not there (then between the two, where it really crosses).
        const cross = m.cross.includes(m.rook) ? m.rook : m.cross.reduce((x, c) => x + c, 0) / m.cross.length;
        return { from: at(kicker), to: at(other), via: { x: A.x0 + cross, y: A.rook }, t0: this.ball.t0, t1: this.ball.t1, ...(m.cross.includes(m.rook) ? { stop: true as const } : {}) };
      }
      // Caught: at his feet. Otherwise at the kicker's.
      return { at: m.phase === "pause" ? at(ROOK_ID) : at(kicker), toward: m.phase === "pause" ? 0 : m.kicker === "fen" ? 1 : -1 };
    }
    if (this.ball && g.tick < this.ball.t1) return { from: at(this.ball.from), to: at(this.ball.to), t0: this.ball.t0, t1: this.ball.t1 };
    const has = this.ball ? this.ball.to : fen;
    // In the dark it lies at Fen's feet under the lamp; at play, on the side of whoever has it that faces the other.
    return { at: at(has), toward: !this.lampLit() ? 0 : has === fen ? 1 : -1 };
  }

  private gameView(): NonNullable<StoryView["street"]>["game"] | undefined {
    const m = this.monkey;
    if (!m) return undefined;
    const cols = MONKEY.rounds[m.round]!.cols, A = this.gameAt(cols);
    return { round: m.round + 1, rounds: MONKEY.rounds.length, caught: m.caught, of: MONKEY.catches, x0: A.x0, y: A.rook, cols, kicker: m.kicker === "fen" ? this.id("Fen") : this.id("Dounia"), ...this.kickKind(m), south: m.kicker === "fen", ...(this.want !== m.rook && (m.phase === "glide" || m.phase === "settle") ? { want: this.want } : {}), ...(m.phase === "settle" ? { soon: m.left } : {}), ...(m.phase === "fly" || m.phase === "pause" ? { cross: m.cross } : {}) };
  }

  /** The kick as the arrow shows it, from the start of the turn (by where the two are going): a curve and its side, or straight when they will be in one column. */
  private kickKind(m: MonkeyState): { kick: "straight" | "late" | "early"; side?: "left" | "right" } {
    const [from, to] = m.kicker === "fen" ? [m.fenTo, m.nieceTo] : [m.nieceTo, m.fenTo], side = kickSide(m.kicker, from, to);
    return side && m.kick !== "straight" ? { kick: m.kick, side } : { kick: "straight" };
  }

  /** For tests. */
  get street() {
    return { out: this.out, met: this.met, lit: this.lampLit(), ids: { rook: ROOK_ID, first: FIRST_ID }, monkey: this.monkey, coin: this.coin, ball: this.ball, kicked: this.kicked };
  }
}
