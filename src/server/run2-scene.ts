// Arc 1 Part 2, run 2's two scenes on its board (engine/run2-scene.ts has the plan, the spots and the dials): the walk
// in before the run, and the offspring's coming after it. Both are run by the room (server/run2.ts), a tick at a time:
// these classes only say who goes where and what the page is shown. Run 2 itself is untouched: the walk in is played on
// a board of its own with no lights out, and the run then starts as it always has; Solenne and the boy are never in
// the run's roster, and come onto the board as two walkers of the scene's own.

import { cheb, pt, type Board, type Pt } from "../engine/board.js";
import { CREW } from "../engine/camp.js";
import type { Game, GameSnapshot } from "../engine/game.js";
import { OFFSPRING } from "../engine/offspring.js";
import type { PanelsId } from "../engine/panels.js";
import type { StoryLine } from "../engine/protocol.js";
import { RUN2 } from "../engine/run2.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { run3Starts, type Run2SceneView, type YardBeat, type YardLine } from "../engine/run2-scene.js";

const ROOK_ID = 1;
/** Solenne and the boy, past the crew's ids. Nobody has told him the boy's name: his tag is the crew's "The boy". */
export const YARD_SOLENNE = { id: 7, name: "Solenne" }, YARD_BOY = { id: 8, name: CREW.boy };

type Spot = readonly [number, number];
type Ids = Record<string, number>;
const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0);
const rad = (deg: number) => (deg * Math.PI) / 180;
/** The tile a spot is on (the plan's spots are not all whole tiles). */
export const yardTile = (s: Spot): [number, number] => [Math.round(s[0]), Math.round(s[1])];

// ------------------------------------------------------------------ the walk in

/** Before the run: the crew walk to their places, the player walks him, and on his place his thought plays. `tick()` is true when the run should start. */
export class YardWalkIn {
  private k = 0;
  /** The scene tick his thought showed, or -1. */
  private said = -1;
  /** The room has him: the player's taps do nothing from here. */
  locked = false;
  /** A line to send (the room takes it). */
  line: StoryLine | null = null;

  constructor(
    private game: Game,
    private beatMs: number,
    private ids: Ids,
    private auto: boolean,
  ) {
    const I = RUN2.in;
    const put = (id: number, at: Spot, run: boolean) => {
      const p = this.player(id);
      p.pos = p.prev = this.tile(at);
      p.run = run;
    };
    put(ROOK_ID, I.rook, this.player(ROOK_ID).run);
    for (const p of RUN2.people) {
      put(this.ids[p.key]!, I.crew[p.key], !!I.crewRun);
      game.command(this.ids[p.key]!, { action: { kind: "walk", to: this.tile(p.at) } });
    }
  }

  private tile(at: Spot): Pt {
    const c = this.game.board.center, t = yardTile(at);
    return pt(c.x + t[0], c.y + t[1]);
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }
  private secs(ticks: number) {
    return (ticks * this.beatMs) / 1000;
  }

  /** His place on the rim, as a board tile (the ring on the ground until he is on it). */
  get place() {
    return this.tile(RUN2.rook);
  }
  get ring() {
    return this.said < 0 ? this.place : null;
  }

  tick(): boolean {
    const I = RUN2.in, g = this.game, rook = this.player(ROOK_ID), spot = this.place;
    this.k++;
    if (this.said < 0) {
      if (cheb(rook.pos, spot) === 0) {
        // On his place: the thought (the story thread's draft, so marked; silent unless `aloud`).
        this.said = this.k;
        this.locked = true;
        g.command(ROOK_ID, { action: { kind: "idle" } });
        this.line = { who: "Rook", text: I.thought, player: ROOK_ID, thought: true, draft: true, ...(I.aloud ? { aloud: true } : { quiet: true }) };
      } else if (this.locked || this.auto || cheb(rook.pos, spot) <= I.reach || this.secs(this.k) >= I.mostSec) {
        // Near enough, or he has stood about too long: the room walks him the rest of the way.
        this.locked = true;
        g.command(ROOK_ID, { action: { kind: "walk", to: spot } });
      }
      return false;
    }
    const since = this.secs(this.k - this.said);
    const set = RUN2.people.every((p) => cheb(this.player(this.ids[p.key]!).pos, this.tile(p.at)) === 0);
    return since >= I.thoughtSec && (set || since >= I.waitSec);
  }

  view(): NonNullable<Run2SceneView["in"]> {
    return this.said >= 0 ? { said: this.said } : {};
  }
}

// ------------------------------------------------------------------ the ending

/**
 * The tiles a walker crosses on a path of spots, the first included, in the yard's frame: from each spot to the next the
 * board's own way (a tile a step, round its corners). A spot that is off the board is stepped to straight, as the crow
 * flies, so the tests can say so.
 */
export function yardSteps(board: Board, path: readonly Spot[]): [number, number][] {
  const c = board.center, out: [number, number][] = [yardTile(path[0]!)];
  for (const spot of path.slice(1)) {
    const [fx, fy] = out.at(-1)!, [tx, ty] = yardTile(spot);
    const way = board.walkPath(pt(c.x + fx, c.y + fy), pt(c.x + tx, c.y + ty));
    if (way.length && way.at(-1)!.x === c.x + tx && way.at(-1)!.y === c.y + ty) out.push(...way.map((p) => [p.x - c.x, p.y - c.y] as [number, number]));
    else for (let x = fx, y = fy; x !== tx || y !== ty; ) out.push([(x += sign(tx - x)), (y += sign(ty - y))]);
  }
  return out;
}

/** One of the scene's own walkers (Solenne, the boy): a tile a tick along a path of spots (yardSteps). */
export class Walker {
  x: number;
  y: number;
  px: number;
  py: number;
  private steps: [number, number][];
  /** Standing where they are for now. */
  hold = false;
  /** Tiles a tick. */
  stride = 1;
  constructor(
    readonly who: { id: number; name: string },
    board: Board,
    path: readonly Spot[],
    /** Ticks before the first step, and before they are on the board at all. */
    private wait: number,
    /** Tiles a tick. */
  ) {
    this.steps = yardSteps(board, path);
    [this.x, this.y] = this.steps.shift()!;
    this.px = this.x;
    this.py = this.y;
  }
  get in() {
    return this.wait <= 0;
  }
  /** Where the next step puts them. */
  get next(): readonly [number, number] {
    return (!this.hold && this.wait <= 0 && this.steps[0]) || [this.x, this.y];
  }
  /** Tiles left to walk. */
  get left() {
    return this.steps.length;
  }
  step() {
    this.px = this.x;
    this.py = this.y;
    if (this.wait > 0) return void this.wait--;
    if (this.hold) return;
    for (let i = 0; i < this.stride; i++) {
      const to = this.steps.shift();
      if (to) [this.x, this.y] = to;
    }
  }
}

/**
 * After the sixteenth bank and the cheer (RUN2.end.scene): the beats in the plan's order. The room calls `tick()` once
 * a tick before the game steps, puts up `panel` when one is set, and is done when `done` is. All of it in the yard's own
 * frame (tiles from the brazier) until `view()`, which gives board tiles.
 */
/** Ticks one of the ending's lines is up before the next: read at the bubble's pace (60 ms a letter, at least 2 s), or its take and a breath where that is longer. */
export function yardLineTicks(l: YardLine, beatMs: number) {
  const take = l.thought ? 0 : (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0);
  return Math.ceil(Math.max(2000, l.text.length * 60, (take + 0.4) * 1000) / beatMs) + 1;
}

export class YardEnding {
  beat: YardBeat = "over";
  /** Scene ticks so far (the stills' pauses are not counted), and the one this beat began on. */
  private k = 0;
  private at = 0;
  /** Scene ticks of the things that happen once. */
  private m: { strike?: number; look?: number; take?: number; run?: number; turn?: number; set?: number; rook3?: number } = {};
  private it: { x: number; y: number; face: number; leap?: { from: Spot; to: Spot; t0: number; ticks: number } } | null = null;
  private leg = 0;
  private hits: { tick: number; x: number; y: number; by?: number }[] = [];
  private lantern: { by?: number; fly?: { from: Spot; to: Spot; t0: number; ticks: number; up: number }; at?: Spot } | null = null;
  private fed = -1;
  private gone: number[] = [];
  /** The entrance prototypes (RUN2.end.yard.gate.on): its own ticks, her steps, and when its things happened. */
  private ent = { e: 0, steps: [] as [number, number][], near: -1, nearIdx: 0, east: false, spot: null as Spot | null, hit: -1, stop: -1, out: -1, back: -1, flag: false, whispered: false, done: false };
  private pose: "curl" | "flat" | null = null;
  private furrows: Spot[] = [];
  private props: { at: Spot; kind: "pot" | "wheel"; broken: boolean }[] = [];
  /** Her light now (of OFFSPRING.her.full); below 0, the dial's. */
  private herLight = -1;
  /** The entrance prototypes: her head is turned to the boy, east, from when it meets her until she is at the lantern. */
  private herEast = false;
  private smash = -1;
  private shove = -1;
  private her: Walker | null = null;
  private boy: Walker | null = null;
  /** The crew's runs to their hiding places: each one's spots still to reach. */
  private runs = new Map<number, [number, number][]>();
  /** Lines still to say, one at a time (RUN2.end.yard.lines); ticks the one up has left; and those to say now (the room takes them). */
  private talk: YardLine[] = [];
  private talkLeft = 0;
  private goneWaited = false;
  said: YardLine[] = [];
  /** Stills to put up one after another, after `panel`. */
  private panelQ: PanelsId[] = [];
  /** A still to put up now (the room takes it and clears this). */
  panel: PanelsId | null = null;
  done = false;
  /** For tests: the scene tick each beat began on. */
  readonly began: Partial<Record<YardBeat, number>> = { over: 0 };

  /** The film that is up (engine/film.ts "yard", or "holds" at the end), or none: the board waits behind it. */
  private filming: "yard" | "holds" | null = null;
  /** The yard's film played, so the page can show films: the closing picture is its clip too. */
  private clips = false;

  constructor(
    private game: Game,
    private beatMs: number,
    private ids: Ids,
    /** From its coming over the wall to the white, the scene is a film on the page. */
    private film = false,
  ) {
    // Before it shows: what the fire was for.
    this.lines("lure");
    // The reworked entrance: the boy is by the wagons all through it, where run 3 has him.
    // The entrance prototypes: the boy is by the wagons already. In The walk his hood is up (his light does not show).
    if (RUN2.end.yard.gate.on) this.boy = new Walker(YARD_BOY, game.board, [run3Starts().boy], 0);
    if (RUN2.end.yard.gate.on === 1) this.boyLit = false;
  }

  private lines(key: keyof (typeof RUN2)["end"]["yard"]["lines"]) {
    const Y = RUN2.end.yard;
    if (Y.talk) this.talk.push(...Y.lines[key]);
  }

  // ------------------------------------------------------------------ helpers

  private T(sec: number) {
    return Math.max(1, Math.round((sec * 1000) / this.beatMs));
  }
  private tile(at: Spot): Pt {
    const c = this.game.board.center, t = yardTile(at);
    return pt(c.x + t[0], c.y + t[1]);
  }
  private player(id: number) {
    return this.game.players.find((p) => p.id === id)!;
  }
  private on(id: number, at: Spot) {
    return cheb(this.player(id).pos, this.tile(at)) === 0;
  }
  private go(id: number, at: Spot, run: boolean) {
    this.player(id).run = run;
    if (!this.on(id, at)) this.game.command(id, { action: { kind: "walk", to: this.tile(at) } });
  }
  private next(beat: YardBeat) {
    this.beat = beat;
    this.at = this.k + 1;
    this.began[beat] = this.at;
  }
  /** It turns toward `to` (radians), as fast as it turns in the fight; true once it faces it. */
  private turn(to: number) {
    const it = this.it!, max = rad(OFFSPRING.it.turn);
    let d = to - it.face;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    it.face += Math.max(-max, Math.min(max, d));
    return Math.abs(d) <= max + 1e-9;
  }

  // ------------------------------------------------------------------ the beats

  /**
   * The film is over, on its white: everyone is where run 3 has them, and his eyes open at once (Ladi, 28 Dec: "directly after the movie ends"). With `live`
   * it could not be shown, and the scene plays on the board from the same moment.
   */
  filmed(live: boolean): boolean {
    if (!this.filming) return false;
    const was = this.filming;
    this.filming = null;
    // The closing clip: his thought is next, or its still first where it could not be shown.
    if (was === "holds") return live && this.show("run2-close"), true;
    this.film = false;
    if (live) return true;
    this.clips = true;
    const Y = RUN2.end.yard, A = Y.gate.after, R3 = run3Starts(), g = this.game;
    this.it = { x: A.corner[0], y: A.corner[1], face: 0 };
    this.lantern = { at: R3.lantern };
    this.fed = this.smash = g.tick;
    this.her = new Walker(YARD_SOLENNE, g.board, [Y.gate.path.at(-1)!], 0);
    this.boy = new Walker(YARD_BOY, g.board, [R3.boy], 0);
    this.boyLit = true;
    this.herLight = OFFSPRING.her.full;
    this.gone = Object.values(this.ids);
    this.m.run = this.k;
    // `after`'s clock, past its own cues (the hood, the leap, her light landing).
    Object.assign(this.ent, { e: 100, back: 0, whispered: true });
    Object.assign(this.aft, { hood: 0, jump: 0, land: 0, blast: 99 });
    this.putDown(g.tick, 100);
    this.next("solenne");
    return true;
  }

  tick() {
    if (this.done || this.filming) return;
    // The next still of a run of them.
    if (!this.panel && this.panelQ.length) return void ((this.panel = this.panelQ.shift()!), this.people());
    // A line is being read: the scene holds (people already walking keep walking), then the next line, then on.
    if (this.talkLeft > 0 && --this.talkLeft > 0) return void this.people();
    // A line that waits for the shapes past the walls to go: they leave once the line before it has been read, and it follows them.
    if (this.talk[0]?.gone && !this.goneWaited) {
      this.goneWaited = true;
      this.talkLeft = this.T(RUN2.shades.leaveSec + RUN2.shades.fadeSec + 0.5);
      return void this.people();
    }
    const line = this.talk.shift();
    if (line) {
      this.said.push(line);
      this.talkLeft = yardLineTicks(line, this.beatMs);
      return void this.people();
    }
    const Y = RUN2.end.yard, g = this.game, vt = g.tick + 1, since = this.k - this.at, R3 = run3Starts();
    switch (this.beat) {
      case "over": {
        const O = Y.over, w = this.T(O.waitSec), l = this.T(O.leapSec), from = O.path[0]!, to = O.path.at(-1)!;
        if (since === 0 && this.film) return void (this.filming = "yard");
        if (since === 0) {
          // It shows past the wall. He goes to his mark; the three who pulled run for its back; Outrider comes to his side.
          this.it = { x: from[0], y: from[1], face: rad(O.face) };
          this.go(ROOK_ID, Y.rook, false);
          this.go(this.ids.outrider!, Y.lantern.hip, true);
        }
        // Still yard 15 while it shows past the wall, before it jumps (Ladi, 2 Dec: the picture came after the jump, when the map already had it inside).
        if (since === Math.max(1, w - 1)) this.panel = "run2-over";
        // Over the wall between the carts, and down inside it, once the picture has closed.
        if (since === w) (this.it!.leap = { from, to, t0: vt - 1, ticks: l }), (this.it!.x = to[0]), (this.it!.y = to[1]);
        if (since === w + l) {
          delete this.it!.leap;
          // As it lands: what they say.
          this.lines("seen");
          this.next("feed");
        }
        break;
      }
      case "feed": {
        // It walks to the brazier, a few steps from him, and puts its face in the fire.
        const F = Y.feed, it = this.it!, dx = F.at[0] - it.x, dy = F.at[1] - it.y, d = Math.hypot(dx, dy);
        if (d > 1e-6) {
          if (this.turn(Math.atan2(dy, dx))) {
            const st = Math.min(F.speed, d);
            (it.x += (dx / d) * st), (it.y += (dy / d) * st);
          }
          this.at = this.k + 1;
          break;
        }
        this.turn(rad(Y.strike.turnTo));
        if (since >= this.T(F.sec)) this.next("strike");
        break;
      }
      case "strike": {
        const S = Y.strike, it = this.it!;
        // He calls them round, and the three who pulled run round behind it.
        if (since === 0) this.lines("round"), S.who.forEach((key, i) => this.go(this.ids[key]!, S.spots[i]!, true));
        // Its face stays in the fire: its back is to them.
        const turned = this.turn(rad(S.turnTo));
        const there = S.who.every((key, i) => this.on(this.ids[key]!, S.spots[i]!));
        if (this.m.strike === undefined && turned && (there || since >= this.T(S.bySec))) this.m.strike = this.k;
        if (this.m.strike !== undefined) {
          const j = this.k - this.m.strike, ev = this.T(S.everySec);
          if (j % ev === 0 && j / ev < S.hits) {
            // A blow on the side of it that faces them. Nothing happens.
            const dx = S.at[0] - it.x, dy = S.at[1] - it.y, d = Math.hypot(dx, dy) || 1, r = S.reach;
            this.hits.push({ tick: vt, x: it.x + (dx / d) * r, y: it.y + (dy / d) * r + ((this.hits.length % 3) - 1) * 0.8, by: this.ids[S.who[this.hits.length % S.who.length]!] });
          }
          if (j >= (S.hits - 1) * ev + this.T(S.afterSec)) this.lines("fail"), this.next("dark");
        }
        break;
      }
      case "dark": {
        // The fire is gone. It turns from the cold brazier and its eye comes round onto them.
        const F = Y.feed;
        if (since === 0) this.fed = vt;
        if (since < this.T(F.darkSec)) break;
        if (this.m.look === undefined && this.turn(rad(F.turnTo))) (this.m.look = this.k), this.lines("dark");
        if (this.m.look !== undefined && this.k - this.m.look >= this.T(F.lookSec)) this.next("lantern");
        break;
      }
      case "lantern": {
        const N = Y.lantern, out = this.ids.outrider!;
        if (this.m.take === undefined) {
          // Outrider at his side takes it from his hip.
          if ((this.on(out, N.hip) && this.on(ROOK_ID, Y.rook)) || since >= this.T(N.bySec)) (this.m.take = this.k), (this.lantern = { by: out });
          break;
        }
        // His hand has it, then still yard 17 (the lantern in his hand), and only then his two lines about it (Ladi, 2 Dec: the picture before the words); then the throw.
        const j = this.k - this.m.take, held = Math.max(2, this.T(N.heldSec)), fl = this.T(N.throwSec);
        if (j === 1) this.panel = "run2-hip";
        if (j === 2) this.lines("grab");
        // The throw: an arc into the dark south-west corner.
        if (j === held + 1) {
          const p = this.player(out).pos, c = g.board.center, at = this.on(out, N.hip) ? N.hip : ([p.x - c.x, p.y - c.y] as const);
          this.lantern = { fly: { from: at, to: R3.lantern, t0: vt - 1, ticks: fl, up: N.up } };
        }
        if (j === held + 1 + fl) {
          // Down, where runs 3 and 4 have it. Still yard 18.
          this.lantern = { at: R3.lantern };
          this.panel = "run2-dark";
          this.next("chase");
        }
        break;
      }
      case "chase": {
        const C = Y.chase, it = this.it!;
        if (since === 0) {
          const G = Y.gate;
          if (G.on) {
            // The crew break for the gate: two will get out, three stop short of it.
            G.out.who.forEach((key, i) => this.go(this.ids[key]!, G.out.spots[i]!, true));
            G.stay.who.forEach((key, i) => this.go(this.ids[key]!, G.stay.spots[i]!, true));
          } else {
            // As before the rework: she walks in at the north gate, the boy behind her, and the crew run from it and hide.
            this.her = new Walker(YARD_SOLENNE, g.board, G.walkIn.path, 0);
            this.boy = new Walker(YARD_BOY, g.board, G.walkIn.boyPath, Math.max(0, Math.round(G.walkIn.boyBehind)));
            this.talk.push(...(Y.talk ? G.walkIn.line : []));
            this.hide();
          }
        }
        // It turns to where the lantern went and goes after it, along the plan's path.
        let left = C.speed;
        while (left > 1e-9 && this.leg < C.path.length) {
          const to = C.path[this.leg]!, dx = to[0] - it.x, dy = to[1] - it.y, d = Math.hypot(dx, dy);
          if (d < 1e-6) {
            this.leg++;
            continue;
          }
          if (!this.turn(Math.atan2(dy, dx))) break;
          const s = Math.min(left, d);
          it.x += (dx / d) * s;
          it.y += (dy / d) * s;
          left -= s;
          if (s >= d - 1e-9) this.leg++;
        }
        // At the gap: the west cart is smashed.
        if (this.leg >= C.path.length) (this.smash = vt), this.next("solenne");
        break;
      }
      case "solenne": {
        const L = Y.lunge, it = this.it!, G = Y.gate;
        // One of the four entrance prototypes, to where she is at the wagons; then the lunge as built.
        if (G.on && !this.ent.done) {
          this.entrance(vt);
          break;
        }
        // The walk ends with everyone where run 3 has them: no lunge after it.
        if (G.on === 1) {
          this.next("hold");
          break;
        }
        const her = this.her!;
        // The crew run east across the yard in front of her, and hide behind the east carts.
        this.hide();
        // It turns for her light.
        if (this.m.turn === undefined && her.left <= L.early) this.m.turn = this.k;
        if (this.m.turn === undefined) {
          // Until then its eye is on the dark where the lantern lies.
          this.turn(Math.atan2(R3.lantern[1] - it.y, R3.lantern[0] - it.x));
          break;
        }
        const j = this.k - this.m.turn, tell = this.T(L.tellSec), lp = this.T(L.leapSec), sl = this.T(L.slideSec);
        if (!L.on) {
          const faced = this.turn(Math.atan2(R3.solenne[1] - it.y, R3.solenne[0] - it.x));
          if (j === 0) this.go(ROOK_ID, R3.rook, false);
          if (her.left === 0 && faced) this.next("hold");
          break;
        }
        if (j < tell) this.turn(Math.atan2(R3.solenne[1] - it.y, R3.solenne[0] - it.x));
        // It leaps at her.
        if (j === tell) (it.leap = { from: [it.x, it.y], to: L.land, t0: vt - 1, ticks: lp }), (it.x = L.land[0]), (it.y = L.land[1]), (it.face = Math.atan2(R3.solenne[1] - L.land[1], R3.solenne[0] - L.land[0]));
        // The corner is clear of it: he starts for where his lantern went, as far as where run 3 has him.
        if (j === tell + Math.max(0, Math.round(L.rookAfter))) this.go(ROOK_ID, R3.rook, false);
        // She shoves it as it lands, and it is back where run 3 starts it, facing her.
        if (j >= tell + lp) {
          // Her open hand holds its eye.
          if (j === tell + lp) delete it.leap, (this.shove = vt);
          const n = j - (tell + lp) + 1;
          it.x = L.land[0] + ((R3.it[0] - L.land[0]) * Math.min(n, sl)) / sl;
          it.y = L.land[1] + ((R3.it[1] - L.land[1]) * Math.min(n, sl)) / sl;
          if (n >= sl) this.next("hold");
        }
        break;
      }
      case "hold": {
        // Everyone where run 3 starts them (or a few seconds' grace), a breath, and on.
        const R = run3Starts(), set = this.her!.left === 0 && this.boy!.left === 0 && this.on(ROOK_ID, R.rook);
        if (this.m.set === undefined && (set || since >= this.T(Y.graceSec))) this.m.set = this.k;
        if (this.m.set !== undefined && this.k - this.m.set >= this.T(Y.endSec)) this.finish();
        break;
      }
    }
    this.people();
    this.k++;
    // Never stuck: past the scene's longest, on regardless.
    if (!this.done && (this.k * this.beatMs) / 1000 >= Y.mostSec) this.finish();
  }

  private show(...ids: PanelsId[]) {
    this.panelQ.push(...ids);
  }
  /** The last thing before run 3: Solenne holds it off, as a clip where the page has shown the yard's film, else as its picture. */
  private closing() {
    if (this.clips) this.filming = "holds";
    else this.show("run2-close");
  }
  /** It turns to `to` and goes there at `speed` tiles a tick, stopping `short` of it; true once it is there. */
  private come(to: Spot, speed: number, short = 0) {
    const it = this.it!, dx = to[0] - it.x, dy = to[1] - it.y, d = Math.hypot(dx, dy);
    if (d <= short + 1e-6) return true;
    if (!this.turn(Math.atan2(dy, dx))) return false;
    const st = Math.min(speed, d - short);
    (it.x += (dx / d) * st), (it.y += (dy / d) * st);
    return d - st <= short + 1e-6;
  }

  /**
   * Solenne's entrance, one of four prototypes (RUN2.end.yard.gate): the gate pictures; she walks straight at it, a tile a
   * tick, over the lantern; what she does to it on the way is the version's; then the last picture, and she is at the wagons.
   */
  private entrance(vt: number) {
    const Y = RUN2.end.yard, G = Y.gate, E = this.ent, v = G.on, it = this.it!, g = this.game, R3 = run3Starts(), c = g.board.center;
    const e = E.e++;
    if (e === 0) return void (this.panel = "run2-gate");
    if (e === 1) {
      // The two are off the map. She is in the gateway, gloved, and the three step out of her line.
      this.gone = G.out.who.map((key) => this.ids[key]!);
      this.her = new Walker(YARD_SOLENNE, g.board, G.path, 0);
      E.steps = yardSteps(g.board, G.path);
      G.stay.who.forEach((key, i) => this.go(this.ids[key]!, G.stay.lane[i]!, false));
      this.herLight = 0;
    }
    const her = this.her!, last = E.steps.length - 1, idx = last - her.left, tileOf = (sp: Spot) => E.steps.findIndex((q) => q[0] === yardTile(sp)[0] && q[1] === yardTile(sp)[1]);
    const iIt = Math.max(0, tileOf(Y.chase.path.at(-1)!)), iLantern = Math.max(0, tileOf(R3.lantern));
    // After the last picture: she is at the wagons, the crew hide, and it is itself again (version 1: back over the wall).
    if (E.back >= 0 && v === 1) return void this.after(vt, e - E.back);
    if (E.back >= 0) {
      const b = e - E.back, wait = v === 1 ? this.T(G.one.backSec) : 1;
      if (b === 1) {
        this.her = new Walker(YARD_SOLENNE, g.board, [R3.solenne], 0);
        this.herLight = -1;
        this.herEast = false;
        this.pose = null;
        this.hide();
        if (v === 1) {
          const from = Y.over.path[0]!, to = Y.over.path.at(-1)!;
          (it.leap = { from, to, t0: vt - 1, ticks: wait }), (it.x = to[0]), (it.y = to[1]), (it.face = 0);
        }
      }
      if (b >= 1 + wait) delete it.leap, (E.done = true);
      return;
    }
    // Outrider's whisper as her cloak passes him: the one line.
    const o = this.player(this.ids.outrider!).pos;
    if (!E.whispered && Y.talk && Math.hypot(her.x - (o.x - c.x), her.y - (o.y - c.y)) <= G.hear) (E.whispered = true), this.said.push(G.whisper);
    const d = Math.hypot(her.x - it.x, her.y - it.y), toHer = Math.atan2(her.y - it.y, her.x - it.x);
    if (E.near < 0 && d <= (v === 5 ? G.five.near : G.near)) (E.near = e), (E.nearIdx = idx);
    const n = E.near < 0 ? -1 : e - E.near, ahead = (k: number): Spot => E.steps[Math.min(idx + k, iIt)]!;
    if (v === 5) {
      // Two fingers: it comes at her; she takes a glove off; its blow lands where she was; a light at its eye for one tick; it drops, curled.
      const F = G.five;
      if (n === 0) E.spot = [ahead(F.ahead)[0] + F.off[0], ahead(F.ahead)[1] + F.off[1]];
      if (n >= 0 && !this.pose && E.spot && this.come(E.spot, F.speed)) this.turn(toHer);
      if (n >= 0 && E.hit < 0 && idx >= E.nearIdx + F.ahead) {
        E.hit = e;
        const was = E.steps[Math.max(0, idx - 1)]!;
        this.hits.push({ tick: vt, x: was[0], y: was[1] });
        this.show("run2-miss");
      }
      if (E.hit >= 0 && e === E.hit + 1) (this.herLight = F.light), this.show("run2-rook", "run2-fingers");
      if (E.hit >= 0 && e === E.hit + 2) (this.herLight = 0), (this.pose = "curl");
    } else if (v === 1) {
      // The walk: a glove off, her light full; it charges and halts a tile from her palm; she keeps walking and it slides back before her to the gap, and out over the wall.
      const W = G.one;
      if (e === 3) (this.herLight = OFFSPRING.her.full), this.show("run2-rook");
      // It comes at a step past where she will be next tick, so the halt leaves `stop` tiles between them; from then on it is always `lead` steps ahead of her.
      if (e >= 3 && E.stop < 0 && this.come(ahead(2), W.speed, W.stop)) (E.stop = e), this.show("run2-stop"), (this.ring = { tick: vt });
      if (E.stop >= 0 && E.out < 0 && e > E.stop) {
        const q = ahead(W.lead);
        if ((q[0] !== it.x || q[1] !== it.y) && this.furrows.length < W.furrows && e > E.stop) this.furrows.push([it.x, it.y]);
        (it.x = q[0]), (it.y = q[1]), (it.face = Math.atan2(her.y - it.y, her.x - it.x));
        if (idx + W.lead > iIt) {
          E.out = e;
          if (this.ring) this.ring.until = vt;
          (it.leap = { from: [it.x, it.y], to: W.out, t0: vt - 1, ticks: this.T(W.outSec) }), (it.x = W.out[0]), (it.y = W.out[1]);
        }
      }
      if (E.stop >= 0 && e === E.stop + 2) this.show("run2-walk");
      if (E.out >= 0 && e === E.out + this.T(W.outSec)) delete it.leap;
      if (idx >= iLantern) this.herLight = 0;
    } else if (v === 3) {
      // The footbridge: her hand up, its eye on it; her palm lowered, it lies flat; she walks over it; her hand closes past the lantern.
      if (!this.pose) this.turn(toHer);
      if (e === 2) (this.herLight = OFFSPRING.her.full), this.show("run2-rook");
      if (e === 2 + G.three.downAfter) (this.pose = "flat"), this.show("run2-down");
      if (!E.flag && idx >= iIt) (E.flag = true), this.show("run2-bridge");
      if (idx >= iLantern) this.herLight = 0;
    } else {
      // Out of reach: a small ring of light round her; it comes and strikes, and each blow slides off and lands beside her; she walks under it and on.
      const U = G.two;
      if (e === 2) (this.herLight = U.ring), this.show("run2-rook");
      if (n === 0) (E.spot = ahead(U.ahead)), (this.props = U.props.map((q) => ({ at: [ahead(q.step)[0] + q.off[0], ahead(q.step)[1] + q.off[1]] as Spot, kind: q.kind, broken: false })));
      if (n >= 0 && E.spot && this.come(E.spot, U.speed)) this.turn(toHer);
      // Each blow meant for her lands beside her: the first on the cook-pot, the third on the cart wheel, and they stay broken.
      if (n >= 2 && n <= 5) {
        const q = n === 2 ? this.props[0] : n === 4 ? this.props[1] : undefined;
        if (q) q.broken = true;
        this.hits.push({ tick: vt, x: q ? q.at[0] : her.x + (n % 2 ? -1.2 : 1.2), y: q ? q.at[1] : her.y + (n > 3 ? -2 : 0) });
      }
      if (n === 2) this.show("run2-thehand");
      if (!E.flag && E.spot && idx >= E.nearIdx + U.ahead) (E.flag = true), this.show("run2-under");
    }
    // Her head is turned east, to the boy, from her light or its coming (whichever is first) until the lantern: she does not watch it.
    E.east ||= this.herLight > 0 || n >= 0;
    this.herEast = E.east && idx < iLantern - 1;
    // Over the lantern and past it: the last picture.
    if (her.left === 0) (E.back = e), (this.herLight = 0), this.show("run2-lantern", "run2-her");
  }

  /**
   * After The walk (RUN2.end.yard.gate.after; Ladi, 2 Dec 4:48 PM PT: a real reason she ends up guarding the boy, "a jump with it
   * cornering Fen and then her blasting it back so she can run into position"; the events are the story thread's third staging, a
   * draft). She has stepped over the lantern and it is out over the west wall; the last of the crew slip out. Its hands come over
   * the east wall above the boy at the wagons. He runs for Rook; his hood tears off on the wagon's hook and his light runs across
   * the ground onto it. It turns to the light, drops from the wall and lands between him and Rook; he backs into the wagon. Her
   * head turns, and a bar of her light across the whole yard throws it into the north wall. She runs, the only time she does, and
   * stands in front of the boy. It gets up, comes back slower, and stops at her light: where run 3 starts it. His hood stays off.
   */
  private aft = { hood: -1, jump: -1, land: -1, blast: -1, up: -1, eye: null as Spot | null, span: 0, white: -1, placed: -1, lids: -1 };
  private thrown: { from: Spot; to: Spot; tick: number; ticks: number } | null = null;
  private boyLit = true;
  private herLook: Spot | null = null;
  private bar: { from: Spot; to: Spot; tick: number } | null = null;
  /** The walk's ring of light at her palm (End.ring). */
  private ring: { tick: number; until?: number } | null = null;
  private after(vt: number, b: number) {
    const Y = RUN2.end.yard, G = Y.gate, A = G.after, S = this.aft, it = this.it!, g = this.game, R3 = run3Starts();
    if (b === 1) {
      this.pose = null;
      this.slipOut();
      // It has come round outside the wall: its hands over the top at the wagon end, above the boy. The eye goes there.
      (it.x = A.wallAt[0]), (it.y = A.wallAt[1]), (it.face = Math.PI);
      S.eye = R3.boy;
    }
    // He runs for Rook, and his hood tears off on the wagon's iron hook: his light shows (the hood-slip picture).
    if (b === 1 + A.hoodAfter) {
      this.boy = new Walker(YARD_BOY, g.board, [R3.boy, A.fenRun], 0);
      (S.hood = b), (this.boyLit = true), this.show("run2-hood"), this.lines("hood");
    }
    if (S.hood < 0) return;
    const boy = this.boy!, n = b - S.hood;
    // The tell: it turns to his light before it moves.
    if (n < A.tell) return void (it.face = Math.atan2(boy.y - it.y, boy.x - it.x));
    // It drops from the wall and lands between him and Rook; he backs into the wagon.
    if (n === A.tell) {
      const jt = this.T(A.jumpSec);
      (S.jump = b), (S.land = b + jt);
      (it.leap = { from: [it.x, it.y], to: A.corner, t0: vt - 1, ticks: jt }), (it.x = A.corner[0]), (it.y = A.corner[1]);
      it.face = 0;
    }
    if (b === S.land) this.show("run2-leap"), delete it.leap, (this.boy = new Walker(YARD_BOY, g.board, [[boy.x, boy.y], R3.boy], 0));
    if (b < S.land) return;
    const her = this.her!;
    if (S.blast < 0) {
      // It stands over him. Her head turns, the first time tonight; then her bare hand is out and a bar of her light crosses the yard.
      it.face = Math.atan2(R3.boy[1] - it.y, R3.boy[0] - it.x);
      if (b >= S.land + A.turn) this.herLook = [it.x, it.y];
      if (b >= S.land + A.loom) (S.blast = b), (this.herLight = OFFSPRING.her.full), (this.shove = vt), (this.bar = { from: [her.x, her.y], to: [it.x, it.y], tick: vt });
      return;
    }
    const h = b - S.blast;
    if (A.white.on) return this.blinded(vt, b, h);
    if (h <= A.knockTicks) {
      // Thrown off him into the north wall, its claws ploughing.
      if (this.furrows.length < G.one.furrows + A.knockTicks) this.furrows.push([it.x, it.y]);
      const dx = A.knock[0] - it.x, dy = A.knock[1] - it.y, left = A.knockTicks - h + 1;
      (it.x += dx / left), (it.y += dy / left);
      this.herLook = [it.x, it.y];
      return;
    }
    // She runs, the only time she does, and stops in front of the boy with her back to the wagon.
    if (h === A.knockTicks + 1) {
      this.her = new Walker(YARD_SOLENNE, g.board, [[her.x, her.y], ...A.path, R3.solenne], 0);
      this.her.stride = A.run;
      this.go(ROOK_ID, R3.rook, false);
    }
    this.herLook = [it.x, it.y];
    if (this.her!.left > 0 || h <= A.knockTicks + A.daze) return;
    // It gets up unmarked and comes back slower, as far as her light: where run 3 starts it, facing her.
    if (!this.come(R3.it, A.back)) return;
    it.face = Math.atan2(R3.solenne[1] - it.y, R3.solenne[0] - it.x);
    if (S.up < 0) S.up = b;
    // The closing picture, and on.
    if (b === S.up + 1 && A.close) this.closing();
    if (b >= S.up + A.rest) (this.herLight = -1), (this.herLook = null), (this.bar = null), (this.ent.done = true);
  }

  /**
   * The hand-off into run 3 (gate.after.white): white as her bar lands; behind it everyone at run 3's places with Rook down;
   * his eyes open on himself, he gets up, the eye pans east to her holding it off the boy; the closing picture; his thought.
   */
  private blinded(vt: number, b: number, h: number) {
    const A = RUN2.end.yard.gate.after, W = A.white, S = this.aft, it = this.it!, g = this.game, R3 = run3Starts();
    if (h === 1) S.white = vt;
    if (S.placed < 0) {
      // Still white coming up: it is thrown off him toward the north wall.
      if (h <= A.knockTicks && this.furrows.length < RUN2.end.yard.gate.one.furrows + A.knockTicks) this.furrows.push([it.x, it.y]);
      const dx = A.knock[0] - it.x, dy = A.knock[1] - it.y, left = Math.max(1, A.knockTicks - h + 1);
      (it.x += dx / left), (it.y += dy / left);
      this.herLook = [it.x, it.y];
      // Once the white is full the eye goes to where he will lie, unseen.
      if (h >= 2) (S.eye = R3.rook), (S.span = W.rookSpan);
      if (h < 1 + Math.max(2, this.T(W.fadeSec + W.holdSec))) return;
      return this.putDown(vt, b);
    }
    const n = b - S.placed;
    this.herLook = [it.x, it.y];
    if (n < W.down) return;
    // He is up: the eye goes east and widens, to her holding it off the boy.
    const k = Math.min(1, (n - W.down + 1) / Math.max(1, W.panTicks));
    S.eye = [R3.rook[0] + (W.wideAt[0] - R3.rook[0]) * k, R3.rook[1] + (W.wideAt[1] - R3.rook[1]) * k];
    S.span = W.rookSpan + (W.wideSpan - W.rookSpan) * k;
    if (k < 1) return;
    if (S.up < 0) (S.up = b), (this.thrown = null);
    // The closing picture, his thought, and on.
    if (b === S.up + 1 && A.close) this.closing();
    if (b === S.up + 2) this.lines("help");
    if (b >= S.up + 2 + this.T(W.thoughtSec)) (this.herLight = -1), (this.herLook = null), (this.ent.done = true);
  }

  /** Behind the white everyone is put where run 3 has them, with Rook down, and his eyes open from this tick. */
  private putDown(tick: number, b: number) {
    const W = RUN2.end.yard.gate.after.white, S = this.aft, it = this.it!, g = this.game, R3 = run3Starts();
    // Behind the white: run 3's places. Her light full with her hand up, it at her light's edge facing her, the boy behind her, Rook down.
    S.placed = b;
    this.her = new Walker(YARD_SOLENNE, g.board, [R3.solenne], 0);
    this.boy = new Walker(YARD_BOY, g.board, [R3.boy], 0);
    (it.x = R3.it[0]), (it.y = R3.it[1]), (it.face = Math.atan2(R3.solenne[1] - it.y, R3.solenne[0] - it.x));
    this.herLook = [it.x, it.y];
    this.bar = null;
    const rook = this.player(ROOK_ID), at = this.tile(R3.rook);
    (rook.pos = pt(at.x, at.y)), (rook.prev = pt(at.x, at.y));
    // Thrown back a step from the east, where the light came from.
    this.thrown = { from: [R3.rook[0] + 1, R3.rook[1]], to: R3.rook, tick, ticks: W.down };
    (S.eye = R3.rook), (S.span = W.rookSpan), (S.lids = tick);
  }

  /** The walk: the three who stayed slip out through the gate, and each is gone at the board's north edge. */
  private leaving = new Map<number, Spot>();
  private slipOut() {
    if (this.m.run !== undefined) return;
    const G = RUN2.end.yard.gate;
    this.m.run = this.k;
    G.stay.who.forEach((key, i) => {
      const id = this.ids[key]!, to = G.slip.spots[i]!;
      this.runs.set(id, [...G.slip.by.map(yardTile), yardTile(to)]);
      this.leaving.set(id, to);
    });
  }

  /** The crew still on the map run east and hide behind the east carts. */
  private hide() {
    if (this.m.run !== undefined) return;
    const H = RUN2.end.yard.hide, G = RUN2.end.yard.gate, g = this.game;
    this.m.run = this.k;
    for (const side of [H.north, G.on ? H.south : { ...H.south, who: G.walkIn.who, spots: G.walkIn.spots }])
      side.who.forEach((key, i) => {
        const id = this.ids[key]!, here = this.player(id).pos.x - g.board.center.x;
        this.runs.set(id, [...side.path.slice(0, -1).map(yardTile).filter(([x]) => x > here + H.skip), yardTile(side.spots[i]!)]);
      });
  }

  private finish() {
    this.beat = "done";
    this.began.done = this.k;
    this.done = true;
  }

  /** Her and the boy's steps, and the crew's runs from point to point. */
  private people() {
    this.her?.step();
    this.boy?.step();
    for (const [id, legs] of this.runs) {
      while (legs[0] && this.on(id, legs[0])) legs.shift();
      if (legs[0]) this.go(id, legs[0], true);
    }
    for (const [id, to] of this.leaving) if (this.on(id, to)) this.leaving.delete(id), this.gone.push(id);
  }

  // ------------------------------------------------------------------ what the page is shown

  private b(s: Spot) {
    const c = this.game.board.center;
    return { x: c.x + s[0], y: c.y + s[1] };
  }

  /** Solenne and the boy once they are in, as the snapshot's and the room's players (like `like`, one of the crew). */
  figures(like: GameSnapshot["players"][number]): GameSnapshot["players"] {
    return [this.her, this.boy]
      .filter((w): w is Walker => !!w && w.in)
      .map((w) => ({ ...like, id: w.who.id, name: w.who.name, ...this.b([w.x, w.y]), px: this.b([w.px, w.py]).x, py: this.b([w.px, w.py]).y, run: false, beam: null, slipped: false, slid: false, walkTo: null }));
  }
  names() {
    return [this.her, this.boy].filter((w): w is Walker => !!w && w.in).map((w) => w.who);
  }

  /** An entrance prototype is on and she is on her walk (from the gateway until the last picture). */
  private walking() {
    return !!RUN2.end.yard.gate.on && !!this.her?.in && this.ent.e > 1 && this.ent.back < 0;
  }
  /** At the brazier with its face in the fire: the rest of the "feed" beat once it is there, and all of the crew's blows. */
  private drinking() {
    const it = this.it, F = RUN2.end.yard.feed;
    if (!it) return false;
    return this.beat === "strike" || (this.beat === "feed" && Math.hypot(F.at[0] - it.x, F.at[1] - it.y) < 1e-6);
  }
  /** The eye is on her (or, for his hood, on the boy): her walk, and in The walk all that follows it. */
  private eyed() {
    return this.walking() || (RUN2.end.yard.gate.on === 1 && this.ent.back >= 0 && !this.ent.done);
  }

  /** Who faces where while they stand: everyone watches it; Outrider is turned to him while he takes the lantern. */
  looks(): { id: number; x: number; y: number }[] {
    if (!this.it) return [];
    const at = this.b([this.it.x, this.it.y]), rook = this.player(ROOK_ID).pos;
    const taking = this.beat === "lantern" && !this.lantern?.fly;
    const all = [ROOK_ID, ...Object.values(this.ids), ...this.names().map((w) => w.id)];
    // The entrance prototypes: the three who made her a lane keep their backs to her while she walks.
    const G = RUN2.end.yard.gate, her = this.walking() ? this.b([this.her!.x, this.her!.y]) : null, lane = her ? G.stay.who.map((key) => this.ids[key]!) : [];
    return all.map((id) => {
      if (taking && id === this.ids.outrider) return { id, x: rook.x, y: rook.y };
      if (!lane.includes(id)) return { id, ...at };
      const q = this.player(id).pos;
      return { id, x: 2 * q.x - her!.x, y: 2 * q.y - her!.y };
    });
  }

  view(): NonNullable<Run2SceneView["end"]> {
    const Y = RUN2.end.yard, it = this.it, L = this.lantern, w = this.her, b = this.boy;
    // The eye stays west until the cart has gone, then takes in the yard for her.
    const wide = this.beat === "solenne" || this.beat === "hold" || this.beat === "done";
    const arriving = !!this.it && !!Y.gate.on && Y.eye.itSpan > 0 && (this.beat === "over" || this.beat === "feed" || this.beat === "strike");
    return {
      tick: this.game.tick,
      beat: this.beat,
      ...(this.filming ? { film: this.filming } : {}),
      ...(Y.tags > 0 ? {} : { untagged: this.names().map((n) => n.id) }),
      ...(this.drinking() ? { drink: true as const } : {}),
      ...(this.gone.length ? { gone: this.gone } : {}),
      ...(this.pose ? { pose: this.pose } : {}),
      ...(this.furrows.length ? { furrows: this.furrows.map((f) => this.b(f)) } : {}),
      ...(this.props.length ? { props: this.props.map((q) => ({ ...this.b(q.at), kind: q.kind, broken: q.broken })) } : {}),
      ...(it ? { it: { ...this.b([it.x, it.y]), face: it.face, ...(it.leap ? { leap: { from: this.b(it.leap.from), to: this.b(it.leap.to), t0: it.leap.t0, ticks: it.leap.ticks } } : {}) } } : {}),
      ...(this.hits.length ? { hits: this.hits.map((h) => ({ tick: h.tick, ...this.b([h.x, h.y]), ...(h.by !== undefined ? { by: h.by } : {}) })) } : {}),
      ...(L ? { lantern: { ...(L.by !== undefined ? { by: L.by } : {}), ...(L.fly ? { fly: { from: this.b(L.fly.from), to: this.b(L.fly.to), t0: L.fly.t0, ticks: L.fly.ticks, up: L.fly.up } } : {}), ...(L.at ? { at: this.b(L.at) } : {}) } } : {}),
      ...(this.fed >= 0 ? { fed: this.fed } : {}),
      ...(this.smash >= 0 ? { smash: this.smash } : {}),
      ...(w?.in ? { her: { id: w.who.id, ...this.b([w.x, w.y]), px: this.b([w.px, w.py]).x, py: this.b([w.px, w.py]).y, light: this.herLight >= 0 ? this.herLight : Y.solenne.light, full: OFFSPRING.her.full, ...(Y.gate.on ? { fig: true as const } : {}), ...(this.herLook ? { look: this.b(this.herLook) } : this.herEast ? { look: this.b(run3Starts().boy) } : {}) } } : {}),
      ...(b?.in ? { boy: { id: b.who.id, ...this.b([b.x, b.y]), px: this.b([b.px, b.py]).x, py: this.b([b.px, b.py]).y, ...(this.boyLit ? {} : { lit: false as const }) } } : {}),
      ...(this.shove >= 0 ? { shove: this.shove } : {}),
      ...(this.ring ? { ring: { ...this.ring } } : {}),
      ...(this.bar ? { bar: { from: this.b(this.bar.from), to: this.b(this.bar.to), tick: this.bar.tick } } : {}),
      ...(this.aft.white >= 0 && this.aft.lids < 0 ? { white: this.aft.white } : {}),
      ...(this.aft.lids >= 0 ? { lids: this.aft.lids } : {}),
      ...(this.thrown ? { thrown: { from: this.b(this.thrown.from), to: this.b(this.thrown.to), tick: this.thrown.tick, ticks: this.thrown.ticks } } : {}),
      ...(this.walking() ? { hush: true as const } : {}),
      eye: arriving ? { ...this.b([this.it!.x, this.it!.y]), span: Y.eye.itSpan, follow: true } : this.eyed() && Y.gate.eyeSpan ? { ...this.b(this.aft.eye ?? [w!.x, w!.y]), span: this.aft.eye ? this.aft.span || Y.gate.after.hoodSpan : Y.gate.eyeSpan, follow: true } : { ...this.b(wide ? Y.eye.yard : Y.eye.west), span: wide ? Y.eye.yardSpan : Y.eye.westSpan },
    };
  }

  /** For tests: where things are, in the yard's frame. */
  get state() {
    return { k: this.k, it: this.it, lantern: this.lantern, fed: this.fed, smash: this.smash, shove: this.shove, her: this.her, boy: this.boy, hits: this.hits };
  }
}
