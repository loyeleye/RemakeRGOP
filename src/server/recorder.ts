// A run's recording (Part 2; ?rec=1 and the debug page's "Save recording"), so the gameplay thread can replay a person's
// play in vitest: the seeds the room drew, its dials at the start and each change, every message and debug command at
// the room tick it came in, and a frame a tick to read and to check a replay against. A room owns a Recorder and calls
// it at five places: seed() where it draws a seed, msg() for each client message, debug() for each debug command,
// tick() before each room tick it really takes (past its pause and end gates), and frame() after it. replay() plays a
// recording back in a fresh room, tick for tick; it is exact with the same code.

import type { ClientMsg, ServerMsg } from "../engine/protocol.js";

export interface RunRecording {
  v: 1;
  /** Which run (5, 6, 7 ... or a name). */
  run: number | string;
  /** The room's own seeds, in the order it drew them. */
  seeds: number[];
  /** The run's dials as they stood at the start, then each change (`at`: the room ticks before it). */
  dials: unknown;
  dialChanges: { at: number; dials: unknown }[];
  auto: boolean;
  /** `at`: the number of room ticks before it. */
  events: ({ at: number; msg: ClientMsg } | { at: number; debug: string } | { at: number; auto: boolean })[];
  /** For reading, and to check a replay: one a room tick, `at` the tick it ends, the rest the room's own. */
  frames: ({ at: number } & Record<string, unknown>)[];
  /** Room ticks in all. */
  steps: number;
}

export class Recorder {
  readonly rec: RunRecording;
  private dialsNow: string;
  private autoNow: boolean;

  constructor(run: number | string, dials: object, auto: boolean) {
    this.dialsNow = JSON.stringify(dials);
    this.autoNow = auto;
    this.rec = { v: 1, run, seeds: [], dials: JSON.parse(this.dialsNow), dialChanges: [], auto, events: [], frames: [], steps: 0 };
  }

  /** Notes a seed the room drew, and hands it back. */
  seed(n: number) {
    this.rec.seeds.push(n);
    return n;
  }

  msg(m: ClientMsg) {
    if (m.t !== "ping") this.rec.events.push({ at: this.rec.steps, msg: m });
  }

  debug(cmd: string) {
    this.rec.events.push({ at: this.rec.steps, debug: cmd });
  }

  /** Before each room tick: a dial changed (the debug page) or the stand-in switched since the last one is noted here. */
  tick(dials: object, auto: boolean) {
    const now = JSON.stringify(dials);
    if (now !== this.dialsNow) (this.dialsNow = now), this.rec.dialChanges.push({ at: this.rec.steps, dials: JSON.parse(now) });
    if (auto !== this.autoNow) (this.autoNow = auto), this.rec.events.push({ at: this.rec.steps, auto });
  }

  /** After each room tick. */
  frame(f: Record<string, unknown>) {
    this.rec.steps++;
    this.rec.frames.push({ at: this.rec.steps, ...f });
  }
}

/** Deep-assign recorded dials onto the live dials object (numbers and arrays, as the debug page sets them). */
export function setDials(at: object, to: unknown) {
  const a = at as Record<string, unknown>;
  for (const [k, v] of Object.entries(to as Record<string, unknown>)) {
    if (v && typeof v === "object" && !Array.isArray(v) && a[k] && typeof a[k] === "object") setDials(a[k] as object, v);
    else a[k] = Array.isArray(v) ? JSON.parse(JSON.stringify(v)) : v;
  }
}

/** What replay() needs of a room. */
export interface Replayable {
  auto: boolean;
  connect(send: (m: ServerMsg) => void): { message(raw: string): void };
  onTick(): void;
  debug(cmd: never): void;
}

/**
 * Plays a recording back, tick for tick. `dials` is the run's live dials object: the recorded values are set on it (put
 * them back yourself afterwards if other tests share them). `make` builds the room with the seed source it is given
 * (and a clock that never fires). `each` is called after every room tick. Returns the room at the end.
 */
export function replay<R extends Replayable>(rec: RunRecording, dials: object, make: (seed: () => number) => R, each?: (r: R, at: number) => void): R {
  setDials(dials, rec.dials);
  let i = 0;
  const r = make(() => rec.seeds[i++] ?? 1);
  r.auto = rec.auto;
  const link = r.connect(() => {});
  let e = 0, c = 0;
  const apply = (at: number) => {
    for (; c < rec.dialChanges.length && rec.dialChanges[c]!.at <= at; c++) setDials(dials, rec.dialChanges[c]!.dials);
    for (; e < rec.events.length && rec.events[e]!.at <= at; e++) {
      const ev = rec.events[e]!;
      if ("msg" in ev) link.message(JSON.stringify(ev.msg));
      else if ("auto" in ev) r.auto = ev.auto;
      else r.debug(ev.debug as never);
    }
  };
  for (let at = 0; at < rec.steps; at++) {
    apply(at);
    r.onTick();
    each?.(r, at + 1);
  }
  apply(rec.steps);
  return r;
}
