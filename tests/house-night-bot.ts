// A stand-in player for the house at night (server/house-night.ts), for the gameplay thread's four proofs: it can play with
// both bait and woken lights, with bait alone, or with woken lights alone, and leave a number of lights asleep for E.

import { HOUSE, NIGHT } from "../src/engine/house.js";
import type { NightAct, NightBotView } from "../src/server/house-night.js";

type XY = { x: number; y: number };
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const same = (a: XY, b: XY) => a.x === b.x && a.y === b.y;

export interface NightPlan {
  /** Bait with his lantern when one is about to reach someone. */
  bait: boolean;
  /** How many sleeping lights to wake before the climb (0: none). */
  wake: number;
  /** In E, how many of those left asleep to wake (default: all). */
  wakeE?: number;
  /** Ticks he waits at the lever before he takes it (to find the margin). */
  dawdle?: number;
  /** Hold the lantern open at the cellar door this many ticks past its opening (to try the long flash). */
  linger?: number;
}

const STAIR: XY = { x: HOUSE.stair[0], y: HOUSE.stair[1] };
const LEVER: XY = { x: HOUSE.lever[0], y: HOUSE.lever[1] };
const CELLAR: XY = { x: HOUSE.cellar[0], y: HOUSE.cellar[1] };
const INSIDE_DOOR: XY = { x: HOUSE.door[0], y: HOUSE.door[1] - 1 };
const WEST = NIGHT.beds[0]![0], EAST = NIGHT.beds[NIGHT.beds.length - 1]![0];
/** Where he stands to wake a light: beside it, on the hall's side. */
const beside = (l: XY): XY => ({ x: l.x === WEST ? l.x + 1 : l.x - 1, y: l.y });

/** The order he wakes them before the climb: up the west side from the bottom, then down the east side, half each. */
function order(n: number): XY[] {
  const ys = [...new Set(NIGHT.beds.map(([, y]) => y))].sort((a, b) => b - a);
  const w = Math.ceil(n / 2), e = n - w;
  const west = ys.slice(0, w).map((y) => ({ x: WEST, y }));
  const east = ys.slice(0, e).reverse().map((y) => ({ x: EAST, y }));
  return [...west, ...east];
}

export function nightStandIn(plan: NightPlan): (v: NightBotView) => NightAct {
  let step: "wake" | "climb" | "lever" | "down" | "wakeE" | "cellar" | "wait" = plan.wake ? "wake" : "climb";
  let baitTill = -1;
  let lastTick = -1;
  let tries = 0;
  let atLever: number | undefined;
  let openAt: number | undefined;
  let wokeE = 0;
  const todo = order(plan.wake);
  let next = 0;
  return (v) => {
    const me = v.rook;
    // Again from the start, or from the lever (a loss): so does the plan.
    if (v.tick < lastTick || v.losses.length !== tries) (tries = v.losses.length), (baitTill = -1), (next = 0), (atLever = undefined), (openAt = undefined), (wokeE = 0), (step = v.lensShut ? "down" : plan.wake ? "wake" : "climb");
    lastTick = v.tick;
    if (v.lost) return null;
    const asleepAt = (l: XY) => v.asleep.some((a) => same(a, l));
    // About to reach someone: the lantern, for a beat.
    const close = v.offspring.some((o) => o.where === "in" && o.state === "person" && v.people.some((p) => p.id === o.target && dist(p, o) <= NIGHT.offspring.size / 2 + NIGHT.offspring.reach + 2.2));
    if (plan.bait && close && !v.lensShut) baitTill = v.tick + 3;
    const hunted = v.offspring.some((o) => (o.where === "in" || o.where === "ring") && o.state === "hunt" && dist(o, me) < NIGHT.offspring.size / 2 + 3.5);
    const lantern = plan.bait && v.tick < baitTill && !hunted;
    const walk = (to: XY): NightAct => ({ to, lantern });
    if (step === "wake") {
      while (next < todo.length && !asleepAt(todo[next]!)) next++;
      if (next >= todo.length) return (step = "climb"), { lantern };
      const l = todo[next]!, at = beside(l);
      // Beside it: the lantern open for a tick wakes it.
      if (same(me, at)) return { lantern: !hunted };
      return walk(at);
    }
    if (step === "climb") {
      if (dist(me, STAIR) <= 1.5) return { to: STAIR, lantern: true };
      if (me.y >= 24) return (step = "lever"), { lantern: false };
      return walk(STAIR);
    }
    if (step === "lever") {
      if (v.lensShut) return (step = "down"), { lantern: false };
      if (dist(me, LEVER) <= 1.5) {
        atLever ??= v.tick;
        if (v.tick - atLever < (plan.dawdle ?? 0)) return { lantern: false };
        return v.lever > 0 ? { lantern: false } : { tap: LEVER, lantern: false };
      }
      return { to: { x: LEVER.x - 1, y: LEVER.y }, lantern: false };
    }
    if (step === "down") {
      if (me.y >= 24) return { to: { x: HOUSE.roofDown[0], y: HOUSE.roofDown[1] }, lantern: false };
      if (same(me, INSIDE_DOOR)) return (step = "wakeE"), { lantern: false };
      return { to: INSIDE_DOOR, lantern: false };
    }
    if (step === "wakeE") {
      // The ones left asleep, nearest first, as many as the plan says.
      const left = v.asleep.slice().sort((a, b) => dist(beside(a), me) - dist(beside(b), me));
      if (!left.length || wokeE >= (plan.wakeE ?? 99)) return (step = "cellar"), { lantern: false };
      const at = beside(left[0]!);
      if (same(me, at)) return wokeE++, { lantern: true };
      return { to: at, lantern: false };
    }
    if (step === "cellar") {
      const by = { x: CELLAR.x - 1, y: CELLAR.y - 1 };
      if (v.cellarOpen) {
        openAt ??= v.tick;
        if (v.tick - openAt < (plan.linger ?? 0)) return { lantern: true };
        return (step = "wait"), { lantern: false };
      }
      // The flash: only once he is at the door, and only until it opens.
      if (same(me, by)) return { lantern: true };
      return { to: by, lantern: false };
    }
    return { lantern: false };
  };
}
