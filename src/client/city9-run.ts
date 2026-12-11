// Run 9 on the page (Part 2, the shuttered lantern): its room for city-run.ts, its place on the debug page, its HUD in
// run 7's style, the key's label, and which way his figure turns. No three.js here (city9-dress.ts draws the run).

import type { CityView } from "../engine/city.js";
import { RUN9, RUN9_WORDS } from "../engine/city9.js";
import type { GameSnapshot } from "../engine/game.js";
import type { StoryView } from "../engine/protocol.js";
import { Run9Room } from "../server/city9.js";
import { registerDebugRun } from "./wayside-debug.js";

/** Run 9 for city-run.ts's list of runs. */
export const CITY9_RUN = { make: () => new Run9Room(), dials: RUN9 };

const SEC = { ticks: true as const };
registerDebugRun({
  key: "9",
  part2: "9",
  title: "Run 9",
  dials: RUN9,
  common: [
    { path: "glass", label: "The bell's glass", ...SEC },
    { path: "need", label: "Lights to light the brazier" },
    { path: "shard.reach", label: "The beam's length, and his pull's reach along it (tiles)" },
    { path: "beam.width", label: "The beam's width (tiles)" },
    { path: "beam.hold", label: "Lights one pull draws along the beam (1 or 2)" },
    { path: "beam.pull", label: "A light's speed along the beam (tiles a tick, 1 to 2)" },
    { path: "beam.feet", label: "A pulled light comes right to his tile (0 no, 1 yes)" },
    { path: "aim.open", label: "He may turn with the lantern open (0 no, 1 yes)" },
    { path: "aim.tap", label: "A tap on a tile next to him turns him first (0 no, 1 yes)" },
    { path: "water.hold", label: "Over water: the lantern carries for", ...SEC },
    { path: "water.recharge", label: "Over water: it recharges for", ...SEC },
    { path: "glow", label: "A loose light's pool (tiles)" },
    { path: "brazier.pool", label: "The brazier's pool when lit (tiles)" },
    { path: "door.pool", label: "The warehouse doorway's pool (tiles; 0 dark)" },
    { path: "respawnPause", label: "A light is back at its spot after", ...SEC },
    { path: "refill", label: "The spots fill again together, after the last is banked (0 no, 1 yes)" },
    { path: "shades.count", label: "Nightshades" },
    { path: "shades.reach", label: "They come for him from this many steps" },
    { path: "shades.back", label: "One caught in the beam goes at least this far off (tiles)" },
    { path: "warmth", label: "His warmth (marks)" },
    { path: "warmthBack", label: "Marks back at each light banked" },
    { path: "warn", label: "The one far bell, this long before the tower's", ...SEC },
    { path: "bell.last", label: "The bell rings over the last", ...SEC },
    { path: "lesson.goal", label: "First round: the goal line over the play (0 no, 1 yes)" },
    { path: "lesson.light", label: "First round: a light in the yard, in his beam at the start (0 no, 1 yes)" },
    { path: "lesson.marks", label: "First round: marks on the ground where to stand next (how many; 0 none)" },
  ],
  restart: ["wisps", "shard.open", "shades.count", "warmth", "face", "beam.pull", "lesson.light"],
  actions: [
    { label: "One light short", cmd: "near", done: "The brazier is one light short, and a light lies at the north alley's mouth, in his beam." },
    { label: "To the flooded alley", cmd: "water", done: "He stands at the flooded alley's mouth, facing it, the lantern open and ready." },
    { label: "One mark of warmth left", cmd: "dark", done: "His warmth is down to one mark." },
  ],
  win: "The brazier is lit.",
  lose: "The bell: the buyers have come. The round again.",
});

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
const WATER = { ready: "rgba(150,205,255,0.85)", open: "#dff2ff", recharging: "rgba(150,205,255,0.16)" };

/**
 * The HUD, in run 7's style: the top line is the title and what is left before the bell; the row of pips under it is the
 * lights at the brazier, with his warmth beside it as every dark run draws it, and one more mark for the lantern over
 * water (bright while it carries, dim while it recharges). Returns the top line.
 */
export function city9Hud(c: CityView, title: string, tickMs: number, run1: StoryView["run1"]): string {
  const el = document.getElementById("run2-pips"), v = c.lantern, W = RUN9_WORDS;
  if (el && v) {
    const key = `9/${v.banks}/${v.need}/${run1?.warmth ?? ""}/${v.water.state}`;
    // main.ts draws this row first, as run 1's (one empty pip): it is drawn over whenever that has just been done.
    if (el.dataset.city !== key || !el.querySelector(".lights")) {
      el.dataset.city = key;
      el.setAttribute("aria-label", `${W.lights}: ${v.banks} of ${v.need}` + (run1 ? `. ${W.warmth}: ${run1.warmth} of ${run1.of3}` : "") + `. ${W.water}: ${W.waterState[v.water.state]}`);
      const drop = `<b style="display:flex;margin-left:12px;padding-left:10px;border-left:1px solid rgba(255,255,255,0.18)"><i style="border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${WATER[v.water.state]};box-shadow:${v.water.state === "open" ? "0 0 7px #9fd4ff" : "inset 0 0 0 1px rgba(170,210,255,0.5)"}"></i></b>`;
      el.innerHTML = `<span class="lights" style="display:contents">${Array.from({ length: v.need }, (_, i) => `<i class="${i < v.banks ? "lit" : ""}"></i>`).join("")}</span>` + (run1 ? `<b class="warmth">${Array.from({ length: run1.of3 }, (_, i) => `<i class="${i < run1.warmth ? "on" : ""}"></i>`).join("")}</b>` : "") + drop;
    }
  }
  lostCard(v && run1?.closing !== undefined && v.tower.rung !== undefined ? W.lost(v.banks, v.need) : null);
  return `${title} · ${fmt((c.left * tickMs) / 1000)}`;
}

/** On the black after the bell: how far he got. It goes with the black, or when the run is left. */
let lost: { el: HTMLElement; seen: number; timer: number } | null = null;
function lostCard(text: string | null) {
  if (!text) return void dropLost();
  if (lost) return void (lost.seen = performance.now());
  if (typeof document.createElement !== "function" || !document.body) return;
  const el = document.createElement("div");
  el.id = "run9-lost";
  el.textContent = text;
  el.style.cssText = "position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:0 16px;color:#f7ead0;font:600 22px system-ui,sans-serif;text-align:center;text-shadow:0 2px 12px #000;pointer-events:none";
  document.body.append(el);
  lost = { el, seen: performance.now(), timer: window.setInterval(() => lost && performance.now() - lost.seen > 600 && dropLost(), 200) };
}
function dropLost() {
  if (!lost) return;
  clearInterval(lost.timer);
  lost.el.remove();
  lost = null;
}

/**
 * The key's label in run 9: it is a lantern's shutter now (null: not run 9). With a keyboard it is kept on one line, so
 * the key's hint under it still fits the button; on a touch screen the round button wraps it, a little smaller so the
 * longer word fits.
 */
export function city9Key(c: CityView | undefined, shown: boolean): string | null {
  if (!c?.lantern) return null;
  const words = shown ? RUN9_WORDS.shut : RUN9_WORDS.open;
  return document.body.classList.contains("touch") ? `<span style="font-size:0.8em">${words}</span>` : `<span style="white-space:nowrap;font-size:0.84em">${words}</span>`;
}

/** The picture at the bell: how fast it goes to the tower, and how far north of the tower's foot it holds (the bell hangs high on it). */
export const CITY9_CAM = { ease: 0.07, north: 1.5 };
let towerCam: { x: number; y: number } | null = null;
/**
 * The bell came with the brazier unlit: the picture leaves him for the tower while it rings, and through the black.
 * True while it does (city-run.ts's cityCam then leaves the picture alone). Called each frame, after the picture has followed him.
 */
export function city9Cam(cam: { cx: number; cy: number }, c: CityView): boolean {
  const t = c.lantern?.tower;
  if (!t || t.rung === undefined) return (towerCam = null), false;
  towerCam ??= { x: cam.cx, y: cam.cy };
  towerCam.x += (t.x + 0.5 - towerCam.x) * CITY9_CAM.ease;
  towerCam.y += (t.y + 0.5 - CITY9_CAM.north - towerCam.y) * CITY9_CAM.ease;
  cam.cx = towerCam.x;
  cam.cy = towerCam.y;
  return true;
}

/** Which way his figure stands turned: the way the lantern points (a point well ahead of him, board tiles). */
export function city9Looks(c: CityView, snap: GameSnapshot, me: number): { id: number; x: number; y: number }[] {
  const p = snap.players.find((q) => q.id === me), f = c.lantern?.face;
  return p && f && (f.x || f.y) ? [{ id: me, x: p.x + f.x * 6, y: p.y + f.y * 6 }] : [];
}
