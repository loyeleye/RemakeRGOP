// Arc 1 Part 2, the Fixer's street on night 3 (engine/street.ts): the same walk, with Zohra's lantern in his hand and a
// dead lamp up the wall lane to relight. It is run 9's own room (the lantern, its beam, its pull are the real ones), on
// the street's stretch of the city, with the street's dials over RUN9's while it is open and RUN9's own put back when it
// closes. Nothing is at stake: no glass, no nightshades, no round to lose. The lamp lit, he may stay or go; the Fixer's
// door takes him back in.

import { Board, Tile, pt, type Pt } from "../engine/board.js";
import { CITY_PLACE, cityTile, type CityView, type XY } from "../engine/city.js";
import { RUN9, type LanternView } from "../engine/city9.js";
import type { ServerMsg, StoryLine, StoryView } from "../engine/protocol.js";
import { STREET, STREET_LAMP, STREET_LINES, STREET_THOUGHT } from "../engine/street.js";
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

  constructor(clock: Clock = realClock, seed: () => number = () => Math.floor(Math.random() * 2 ** 31)) {
    dialsOn();
    super(clock, seed);
    // Run 9's opening thought is the warehouse's, not the street's.
    this.startSaid = true;
  }

  private get people() {
    return STREET.people[VISIT];
  }

  protected override bankTile(): Pt {
    return cityTile(STREET_LAMP.lamp);
  }

  /** The street's stretch only: everything else of the city is shut to him. */
  protected override boardFor(base: Board): Board {
    const b = new Board(base.width, base.height, base.tiles.slice());
    b.deep = base.deep;
    b.frame = base.frame;
    b.phoneSpan = base.phoneSpan;
    const B = STREET.box, a = cityTile([B.x0, B.y0]), c = cityTile([B.x1, B.y1]);
    for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (x < a.x || x > c.x || y < a.y || y > c.y) b.tiles[y * b.width + x] = Tile.Wall;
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
          if (m.t === "act") {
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
          if (who >= 0) this.target = FIRST_ID + who;
          if (who >= 0) return c.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: to.x, y: to.y - 1 } } }));
        }
        c.message(raw);
      },
      close: () => {
        streetLampDialsOff();
        c.close();
      },
    };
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
    // Standing with someone for the first time: what they say, once.
    if (me.action.kind !== "walk" && this.target != null && cheb(this.player(this.target).pos, me.pos) <= STREET.reach) {
      const tapped = this.target, at = this.player(tapped).pos;
      this.target = null;
      this.people.forEach((p, i) => {
        const id = FIRST_ID + i;
        // the one he tapped, or whoever stands with them
        if (this.met.includes(id) || (id !== tapped && cheb(this.player(id).pos, at) > 1)) return;
        this.met.push(id);
        for (const l of STREET_LINES[VISIT][p.name] ?? []) lines.push({ who: l.who, text: l.text, player: l.who === "Rook" ? ROOK_ID : id, ...(l.thought ? { thought: true as const, quiet: true as const } : voiced(l.who, l.text) ? {} : { quiet: true as const }), ...(l.draft ? { draft: true as const } : {}) });
      });
    }
    if (lines.length) this.send?.({ t: "say", lines });
    void g;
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
      out.push(onHim ? { id: FIRST_ID + i, x: me.x, y: me.y } : { id: FIRST_ID + i, x: at.x, y: at.y - 3 });
    });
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
        goal: this.lampLit() ? STREET.goal : STREET_LAMP.goal,
        ...(this.out ? { done: true as const } : {}),
      },
    };
  }

  /** For tests. */
  get street() {
    return { out: this.out, met: this.met, lit: this.lampLit(), ids: { rook: ROOK_ID, first: FIRST_ID } };
  }
}
