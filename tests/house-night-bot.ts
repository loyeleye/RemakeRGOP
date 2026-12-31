// A stand-in player for the house at night (server/house-night.ts), for the gameplay thread's four proofs: it can play with
// both bait and laid lights, with bait alone, or with laid lights alone, and keep a number of lights back for E.

import { HOUSE, NIGHT } from "../src/engine/house.js";
import type { NightAct, NightBotView } from "../src/server/house-night.js";

type XY = { x: number; y: number };
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const same = (a: XY, b: XY) => a.x === b.x && a.y === b.y;

export interface NightPlan {
  /** Bait with his lantern when one is about to reach someone. */
  bait: boolean;
  /** How many lights to lay before the climb (0: none), and where, in order. */
  lay: number;
  /** Lights kept back for E. */
  keep: number;
  /** Ticks he waits at the lever before he takes it (to find the margin). */
  dawdle?: number;
  /** In E, leave the kept-back lights in his bag (as if he had kept none). */
  noWake?: true;
}

/** Where he lays them before the climb: along the hall's south end, inside the door, one a step. */
const SPOTS: XY[] = [14, 15, 16, 18, 19, 20, 13, 21, 12, 22].map((x) => ({ x, y: 17 }));
const INSIDE_DOOR: XY = { x: HOUSE.door[0], y: HOUSE.door[1] - 1 };
const STORE: XY = { x: HOUSE.store[2]![0], y: HOUSE.store[2]![1] };
const STAIR: XY = { x: HOUSE.stair[0], y: HOUSE.stair[1] };
const LEVER: XY = { x: HOUSE.lever[0], y: HOUSE.lever[1] };
const CELLAR: XY = { x: HOUSE.cellar[0], y: HOUSE.cellar[1] };
/** Where he wakes the kept-back lights: the hall's south-west corner, off the way out. */
const HEAP: XY = { x: 9, y: 16 };

export function nightStandIn(plan: NightPlan): (v: NightBotView) => NightAct {
  let laid = 0;
  // With nothing to lay or keep, no trip to the store: straight for the stair.
  const first = plan.lay || plan.keep ? "store" : "climb";
  let step: "store" | "lay" | "climb" | "lever" | "down" | "wake" | "cellar" | "wait" = first;
  let baitTill = -1;
  let tapped = -1;
  let lastTick = -1;
  let atLever: number | undefined;
  return (v) => {
    const me = v.rook;
    // Again from the start (the clock starts over): so does the plan.
    if (v.tick < lastTick) (baitTill = -1), (tapped = -1), (laid = 0), (atLever = undefined), (step = v.lensShut ? "down" : first);
    lastTick = v.tick;
    if (v.lost) return null;
    // A loss puts it back: from the checkpoint (on the roof) or the start.
    if (v.part === "D" && v.lensShut && me.y >= 24 && step !== "lever" && step !== "down") step = "down";
    // About to reach someone: the lantern, for a beat.
    const close = v.offspring.some((o) => o.where === "in" && o.state === "person" && v.people.some((p) => p.id === o.target && dist(p, o) <= NIGHT.offspring.size / 2 + NIGHT.offspring.reach + 2.2));
    if (plan.bait && close) baitTill = v.tick + 3;
    const hunted = v.offspring.some((o) => o.where === "in" && (o.state === "hunt" && dist(o, me) < NIGHT.offspring.size / 2 + 3.5));
    let lantern = plan.bait && v.tick < baitTill && !hunted;
    const walk = (to: XY): NightAct => ({ to, lantern });
    if (step === "store") {
      if (dist(me, STORE) <= 1.5) {
        if (v.carry) return (step = plan.lay ? "lay" : "climb"), { lantern };
        if (tapped !== v.tick - 1) return (tapped = v.tick), { tap: STORE, lantern };
        return { lantern };
      }
      return walk(STORE);
    }
    if (step === "lay") {
      if (laid >= plan.lay || !v.carry) return (step = "climb"), { lantern };
      const s = SPOTS[laid]!;
      if (same(me, s)) return laid++, { lay: true, lantern };
      return walk(s);
    }
    if (step === "climb") {
      // The stair's door needs light: his own lantern, there.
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
      if (same(me, HEAP)) return (step = v.carry >= 2 && !plan.noWake ? "wake" : "cellar"), { lantern: false };
      return { to: HEAP, lantern: false };
    }
    if (step === "wake") return (step = "cellar"), { wake: true, lantern: false };
    if (step === "cellar") {
      const by = { x: CELLAR.x - 1, y: CELLAR.y - 1 };
      if (v.cellarOpen) return (step = "wait"), { lantern: false };
      // The flash: only once his people are out of the hall behind him (short, as the brief asks).
      if (same(me, by)) return { lantern: v.following > 0 ? v.offspring.length > 0 && true : true };
      return { to: by, lantern: false };
    }
    lantern = false;
    void INSIDE_DOOR;
    return { lantern };
  };
}
