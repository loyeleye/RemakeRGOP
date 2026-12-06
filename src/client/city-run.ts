// The wreck city's runs on the page (Part 2, runs 7 to 9): a run's room, its place on the debug page, its HUD, its bell,
// and where the picture looks. main.ts and view3d.ts call these with a line each; a later run adds itself to CITY_RUNS
// and registers on the debug page here, and nothing else on the page changes.

import { RUN7, type CityRun, type CityView } from "../engine/city.js";
import type { GameSnapshot } from "../engine/game.js";
import type { StoryView } from "../engine/protocol.js";
import { Run7Room, type CityRoom } from "../server/city.js";
import { CITY9_RUN, city9Cam, city9Hud } from "./city9-run.js";
import { applyP2, registerDebugRun } from "./wayside-debug.js";
import { RUN8 } from "../engine/city8.js";
import { city8Hud, city8Sound, makeRun8 } from "./city8-run.js";

/** The picture's numbers (the build's). */
export const CITY_VIEW = {
  /** The board is 93 by 67, far too big to show whole: the picture stays on him, this many tiles across the screen's short side. */
  span: 22,
  phoneSpan: 13,
  /** Run 9 on a phone: wider, so the whole 8-tile beam is on the screen whichever way he points it. */
  phoneSpan9: 18,
  /** The end: the picture goes to the gate and holds there, this far north of its middle (the lift's column is beyond it), easing this fast. */
  end: { north: 2.5, ease: 0.05 },
};
/** Who stands in for the city's people until they have figures of their own (the cast's models already in the game). */
export const CITY_CAST = { porter: "crew-gate" };

/** What the page needs of a city run's room (each run's own bot and dials stay its own). */
export type CityRunRoom = Pick<CityRoom, "run" | "chain" | "auto" | "dbg" | "rec" | "record" | "connect" | "debug" | "base">;

/** Each city run that is built: its room and its dials. */
const CITY_RUNS: Partial<Record<CityRun, { make: () => CityRunRoom; dials: object }>> = {
  7: { make: () => new Run7Room(), dials: RUN7 },
  8: { make: makeRun8, dials: RUN8 },
};

// Run 9, the shuttered lantern (city9-run.ts).
CITY_RUNS[9] = CITY9_RUN;

/**
 * A city run's room. ?p2=key:val overrides its dials (dots for nested keys; run7.key names one run), ?p2=auto:1 lets the
 * stand-in play him. Every run is recorded (seeds, dials, every command, a frame a tick): the debug page's "Save recording".
 */
export function cityRoom(run: CityRun, chain: boolean): CityRunRoom {
  const R = CITY_RUNS[run] ?? CITY_RUNS[7]!, r = R.make();
  r.chain = chain;
  for (const [k, v] of applyP2(String(r.run), R.dials)) if (k === "auto") r.auto = v === "1";
  r.record();
  (window as unknown as { lfCityRoom: CityRunRoom }).lfCityRoom = r;
  return r;
}

const SEC = { ticks: true as const };
registerDebugRun({
  key: "7",
  part2: "7",
  title: "Run 7",
  dials: RUN7,
  common: [
    { path: "glass", label: "The curfew glass", ...SEC },
    { path: "cart.speed", label: "The cart's speed (tiles a tick)" },
    { path: "lamp.pool", label: "A street lamp's pool (tiles)" },
    { path: "glow", label: "A loose light's pool (tiles)" },
    { path: "gate.pool", label: "The gate lamps' pool at full (tiles)" },
    { path: "gate.low", label: "The gate lamps at curfew (of full)" },
    { path: "porter.rook", label: "His own light counts for the porter (0 no, 1 yes)" },
    { path: "stay", label: "A light left on the street burns for (0: all night)", ...SEC },
    { path: "out", label: "Lights off their spots at once, at most (0: any)" },
    { path: "shard.pool", label: "The shard's pool (tiles)" },
    { path: "shard.reach", label: "His pull's reach (tiles)" },
    { path: "shard.fill.full", label: "The shard dims, uncovered, in", ...SEC },
    { path: "shard.fill.back", label: "The shard brightens again, covered, in", ...SEC },
    { path: "shard.fill.least", label: "It can be uncovered again at (of full)" },
    { path: "shard.fill.small", label: "Its pool when dim (of full size)" },
    { path: "heavy.near", label: "Heavy lights: the spots nearest the porter (next round)" },
    { path: "shades.count", label: "Nightshades" },
    { path: "warmth", label: "His warmth (marks)" },
    { path: "warn", label: "The one far bell, this long before curfew", ...SEC },
    { path: "bell.last", label: "The bell rings over the last", ...SEC },
  ],
  restart: ["wisps", "shard.open", "shades.count", "warmth"],
  actions: [{ label: "Cart to the last lamp", cmd: "near", done: "The cart is at the last lamp, and he is beside it." }],
  win: "The cart is at the gate.",
  lose: "Curfew: the gate is shut. The round again.",
});

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

/**
 * The HUD, in runs 5 and 6's style: the top line is the title and what is left of the curfew glass; the row of pips
 * under it is the cart's way to the gate, with his warmth beside it as it is drawn for every dark run. Returns the top line.
 */
export function cityHud(c: CityView, title: string, tickMs: number, run1: StoryView["run1"]): string {
  if (c.run8) return city8Hud(c, title, tickMs, run1);
  if (c.lantern) return city9Hud(c, title, tickMs, run1);
  const el = document.getElementById("run2-pips"), v = c.cart;
  if (el && v) {
    const key = `${v.pips}/${v.pipsOf}/${run1?.warmth ?? ""}`;
    // main.ts draws this row first, as run 1's (one empty pip): it is drawn over whenever that has just been done.
    if (el.dataset.city !== key || !el.querySelector(".cart")) {
      el.dataset.city = key;
      el.setAttribute("aria-label", `The cart's way to the gate: ${v.pips} of ${v.pipsOf}` + (run1 ? `. Warmth: ${run1.warmth} of ${run1.of3}` : ""));
      el.innerHTML = `<span class="cart" style="display:contents">${Array.from({ length: v.pipsOf }, (_, i) => `<i class="${i < v.pips ? "lit" : ""}"></i>`).join("")}</span>` + (run1 ? `<b class="warmth">${Array.from({ length: run1.of3 }, (_, i) => `<i class="${i < run1.warmth ? "on" : ""}"></i>`).join("")}</b>` : "");
    }
  }
  return `${title} · ${fmt((c.left * tickMs) / 1000)}`;
}

/**
 * The bell is run 5's: one far stroke as the warning, then again and again over the glass's last stretch only (a sound
 * that repeats is the emergency, so nothing else in the run repeats).
 */
let bellWarned = -1, bellAt = -1;
export function cityBell(c: CityView, tick: number, bell: (level: number) => void) {
  if (c.run8) city8Sound(c);
  if (c.warned !== undefined && c.warned !== bellWarned) (bellWarned = c.warned), bell(0.3);
  if (c.warned === undefined) bellWarned = -1;
  if (!c.end && c.left > 0 && c.left <= c.bell.last && c.left % c.bell.every === 0 && tick !== bellAt) (bellAt = tick), bell(0.6);
}

interface Cam {
  scale: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  compact: boolean;
}

/**
 * Each frame, before the picture is fitted. A city run's room (`key`, any object that is the room's own): when it is
 * first shown, close on him, not the whole city (the picture then follows him, as on a phone). No city run (`null`):
 * once after one, the next board is fitted afresh.
 */
let zoomedFor: object | null = null;
export function cityZoom(cam: Cam, key: object | null, lantern = false) {
  if (!key) {
    if (zoomedFor) (zoomedFor = null), (cam.scale = 0);
    return;
  }
  if (key === zoomedFor && cam.scale !== 0) return;
  zoomedFor = key;
  held = null;
  cam.scale = Math.min(cam.w, cam.h) / (cam.compact ? (lantern ? CITY_VIEW.phoneSpan9 : CITY_VIEW.phoneSpan) : CITY_VIEW.span);
}

/** The end: the picture leaves him for the shut gate and the lit column beyond it, and holds. Called after the picture has followed him. */
let held: { x: number; y: number } | null = null;
export function cityCam(cam: Cam, c: CityView) {
  if (city9Cam(cam, c)) return;
  if (!c.end) return void (held = null);
  held ??= { x: cam.cx, y: cam.cy };
  const E = CITY_VIEW.end;
  held.x += (c.end.look.x + 0.5 - held.x) * E.ease;
  held.y += (c.end.look.y + 0.5 - E.north - held.y) * E.ease;
  cam.cx = held.x;
  cam.cy = held.y;
}

/**
 * The dark's pools for this frame: the room sends them a tick at a time, on tiles, so his own pool and a moving light's
 * would jump a tile each tick. Each pool that sits on him or on a light goes with it between ticks, as they are drawn.
 */
export function cityDusk(dusk: NonNullable<StoryView["dusk"]>, snap: GameSnapshot, t: number): NonNullable<StoryView["dusk"]> {
  const k = Math.max(0, Math.min(1, t)), movers = [...snap.players, ...snap.wisps.filter((w) => !w.away)];
  return {
    ...dusk,
    pools: dusk.pools.map((p) => {
      const m = movers.find((q) => q.x === p.x && q.y === p.y && (q.px !== q.x || q.py !== q.y));
      return m ? { x: m.px + (m.x - m.px) * k, y: m.py + (m.y - m.py) * k, r: p.r } : p;
    }),
  };
}
