// Part 2, run 8, the lamp line, on the page: its room, its place on the debug page, its HUD, the game's retry prompt
// and the knockdown's sound. city-run.ts calls these with a line each.

import type { CityView } from "../engine/city.js";
import { RUN8 } from "../engine/city8.js";
import type { StoryView } from "../engine/protocol.js";
import { Run8Room } from "../server/city8.js";
import { registerDebugRun } from "./wayside-debug.js";

/** The room on the page now (the retry prompt's button sends through it). */
let room8: Run8Room | null = null;
export function makeRun8(): Run8Room {
  return (room8 = new Run8Room());
}

const SEC = { ticks: true as const };
registerDebugRun({
  key: "8",
  part2: "8",
  title: "Run 8",
  dials: RUN8,
  common: [
    { path: "glass", label: "The glass (the night)", ...SEC },
    { path: "lamp.need", label: "Lights for a lamp to hold" },
    { path: "lamp.burn", label: "A lit lamp burns for", ...SEC },
    { path: "lamp.gutter", label: "It gutters over its last", ...SEC },
    { path: "lamp.enough", label: "Lamps lit when the glass runs out, at least" },
    { path: "lamp.all", label: "Every lamp lit wins at once (0 no, 1 yes)" },
    { path: "lamp.pool", label: "A lamp's ring of light (tiles)" },
    { path: "lamp.bank", label: "A light this near a post goes in (tiles)" },
    { path: "thief.max", label: "Thieves at a time, at most" },
    { path: "thief.speed", label: "A thief's quickened walk (tiles a tick)" },
    { path: "thief.lose", label: "Covered this long, a thief loses interest", ...SEC },
    { path: "thief.turn", label: "Its head turns this long before it quickens", ...SEC },
    { path: "thief.first", label: "The first thief comes this long after his first pull", ...SEC },
    { path: "thief.everyMin", label: "The next thief after at least", ...SEC },
    { path: "thief.everyMax", label: "The next thief after at most", ...SEC },
    { path: "thief.see", label: "A thief notices an open shard within (tiles; 0: anywhere)" },
    { path: "thief.again", label: "One that lost interest notices again after", ...SEC },
    { path: "people.count", label: "Passers-by at a time, at most" },
    { path: "people.glance", label: "A passer-by glances within (tiles)" },
    { path: "lesson.thoughtEvery", label: "His thought after every theft (0: the first only)" },
    { path: "knock.down", label: "Knocked down for", ...SEC },
    { path: "shard.pool", label: "The shard's pool (tiles)" },
    { path: "shard.reach", label: "His pull's reach (tiles)" },
    { path: "shades.count", label: "Nightshades" },
    { path: "warmth", label: "His warmth (marks)" },
    { path: "warmBack", label: "Warmth back for a bank (marks)" },
    { path: "warn", label: "The one far bell, this long before the glass runs out", ...SEC },
    { path: "bell.last", label: "The bell rings over the last", ...SEC },
  ],
  restart: ["wisps", "shard.open", "shades.count", "warmth"],
  actions: [
    { label: "A thief comes now", cmd: "thief", done: "A thief is coming for him by the nearest alley." },
    { label: "A thief takes it now", cmd: "take", done: "A thief has the shard: the knockdown, then the prompt." },
    { label: "Light the next lamp", cmd: "lamp", done: "The next lamp down the line is lit." },
    { label: "Lit lamps gutter", cmd: "gutter", done: "Every lit lamp is at the start of its gutter." },
    { label: "Five lit, him at the last", cmd: "near", done: "Five lamps are lit; he is by the last, one light short, with a light beside him." },
  ],
  win: "Every lamp is lit.",
  lose: "The glass is out with too few lamps lit. The round again.",
});

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

/**
 * The HUD, in run 7's style: the top line is the title and what is left of the glass; the row of pips under it is the
 * lamp line, one pip a lamp (lit, small while it gutters, part filled while it has lights but does not hold), with a
 * gap after as many as the night needs, and his warmth beside it. Returns the top line. The retry prompt is shown from here too.
 */
export function city8Hud(c: CityView, title: string, tickMs: number, run1: StoryView["run1"]): string {
  const v = c.run8!, el = document.getElementById("run2-pips");
  if (el) {
    const key = `8/${v.lamps.map((l) => (l.lit ? (l.gutter ? "g" : "L") : l.banks)).join("")}/${v.enough}/${run1?.warmth ?? ""}`;
    // main.ts draws this row first, as run 1's (one empty pip): it is drawn over whenever that has just been done.
    if (el.dataset.city !== key || !el.querySelector(".lamps")) {
      el.dataset.city = key;
      el.setAttribute("aria-label", `The lamp line: ${v.lit} of ${v.lamps.length} lit, ${v.enough} needed` + (run1 ? `. Warmth: ${run1.warmth} of ${run1.of3}` : ""));
      const pip = (l: (typeof v.lamps)[number], i: number) => {
        const gap = i === v.enough ? "margin-left:7px;" : "";
        if (l.lit) return `<i class="lit" style="${gap}${l.gutter ? "transform:scale(0.6);opacity:0.75" : ""}"></i>`;
        const part = Math.round((l.banks / Math.max(1, l.need)) * 100);
        return `<i style="${gap}${l.banks > 0 ? `background:linear-gradient(to top,#c98a4a ${part}%,rgba(255,220,170,0.14) ${part}%)` : ""}"></i>`;
      };
      el.innerHTML = `<span class="lamps" style="display:contents">${v.lamps.map(pip).join("")}</span>` + (run1 ? `<b class="warmth">${Array.from({ length: run1.of3 }, (_, i) => `<i class="${i < run1.warmth ? "on" : ""}"></i>`).join("")}</b>` : "");
    }
  }
  retryCard(v.retry?.text ?? null);
  return `${title} · ${fmt((c.left * tickMs) / 1000)}`;
}

/**
 * The game's own retry prompt after a theft: its one button starts the round again. It is the room's word (the story
 * thread's LOCKED prompt, RUN8_LINES.retry), never written here. It goes when the room takes it down, or when the run is left.
 */
let card: { el: HTMLElement; seen: number; timer: number } | null = null;
function retryCard(text: string | null) {
  if (!text) return void dropCard();
  if (card) return void (card.seen = performance.now());
  // Under him and over the phone's buttons: a third of the way up the screen.
  const el = document.createElement("div");
  el.id = "run8-retry";
  el.style.cssText = "position:fixed;inset:0;z-index:40;display:flex;align-items:flex-end;justify-content:center;padding:0 16px 34vh;background:radial-gradient(ellipse at center,rgba(8,7,12,0) 0%,rgba(8,7,12,0.72) 85%);pointer-events:none;animation:none";
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.style.cssText = "pointer-events:auto;min-width:180px;padding:14px 26px;border-radius:14px;border:1px solid #f3c86a;background:#2a2116;color:#f7ead0;font:600 18px system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,0.5)";
  b.addEventListener("click", () => room8?.retry());
  el.append(b);
  document.body.append(el);
  b.focus({ preventScroll: true });
  // The run was left with the prompt up (the debug page, another piece): nothing calls this any more, so it goes by itself.
  const timer = window.setInterval(() => card && performance.now() - card.seen > 2500 && dropCard(), 500);
  card = { el, seen: performance.now(), timer };
}
function dropCard() {
  if (!card) return;
  window.clearInterval(card.timer);
  card.el.remove();
  card = null;
}

/**
 * The theft's sound: runs 3 and 4's knockdown and Rook's grunt (the fight's own pack, played once when a thief takes
 * the shard). The pack is asked for when the run starts, so it is in by then. Nothing here repeats.
 */
let heard = -1, asked = false;
export function city8Sound(c: CityView) {
  if (typeof document === "undefined") return;
  const play = (names: string[]) => void import("./offspring-sfx.js").then((m) => names.forEach((n) => m.playFightSound(n))).catch(() => {});
  if (!asked) (asked = true), play([""]);
  const at = c.run8?.taken?.tick ?? -1;
  if (at >= 0 && at !== heard) play(["knockdown", "rook-hit-1"]);
  heard = at;
}
