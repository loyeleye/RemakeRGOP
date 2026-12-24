// The Story Mode screen: the lantern line (Ladi's pick, 24 Dec, of four designs the art panel reviewed). Each arc the
// player has reached is a stretch of one rope and its three parts are three lanterns on it, under a picture of the chosen part. With
// one arc the rope runs right across and nothing says "arc": how many there are is a secret (chapters.ts, ARC_NAMES).
// The names are drawn, not only written (Ladi, 24 Dec): the arc's is the screen's title and its hour is the light (Dusk: violet over the
// last ember), and each lantern burns as its part is named, Kindling, Blaze and Ash.
//
// It opens on three choices (Ladi, 24 Dec): Continue, Start Anew and Select Chapter, or Start Anew alone before anything is saved.
// Selecting opens the chapters of a part in the place of those, and the lanterns turn from part to part. Parts still to be made say
// so, and nothing in them is named. Playing an earlier chapter moves the saved place there; every chapter reached stays open.
//
// There is one save (saves.ts). Start Anew asks first when there is a place to lose.
//
// It covers the home screen while the menu's view is "story" (menus.ts), lives in #home so it goes when a game starts, and is all
// drawn here and in public/story-menu.css. The mockup: https://claude.ai/artifact/MLgqw8nxJycfLduLziDwqz

import { ARC_NAMES, CHAPTERS, PART_NAMES, chapterAt, chapterNow, chapterStart, chaptersOpen, type Part } from "./chapters.js";
import { menuView, onMenu, showMenu, toolsOn } from "./menus.js";
import { goOn, readSave, startAnew, type PartSave } from "./saves.js";

const ARCS = ["One", "Two", "Three", "Four"].slice(0, ARC_NAMES.length);
const PARTS = ARCS.length * 3;
const many = ARCS.length > 1;
// The story thread's drafts (24 Dec): Ladi hasn't picked yet. Any line for Blaze tells how Kindling ends, so it waits until Kindling is finished.
const LINES = ["Rook pulls the light that keeps the islands warm. Tonight his daughter wants to learn how.", "No ferry runs below the cloud. Rook walks, and keeps his light small."];
const UNTOLD = "Follows Kindling.";
/** How long a press is ignored after the screen changes under it, so a double tap can't start a chapter (ms). */
const GUARD_MS = 400;
const FADE_MS = 380;

/** How a part's lantern hangs. A finished part stays lit while it is played again. */
export type Lamp = "ready" | "way" | "done" | "off";
export const lampOf = (s: PartSave | null): Lamp => (!s ? "off" : s.done ? "done" : s.at >= 0 ? "way" : "ready");

// The three lanterns burn as their parts are named: sticks just catching, a full blaze, and ash with its last embers.
const FIRES = [
  `<path class="stick" d="M20 60 40 54M20 54 40 60"/><path class="fire" d="M30 56C23 52 26 45 31 38 34 45 38 51 30 56Z"/>`,
  `<path class="fire" d="M30 63C16 63 14 50 20 41 21 45 23 47 25 46 22 38 28 34 28 27 35 32 35 39 37 43 39 42 40 39 40 37 46 46 45 63 30 63Z"/><path class="core" d="M30 62C22 60 25 52 30 45 35 52 38 60 30 62Z"/>`,
  `<path class="ash" d="M15 60Q20 52 26 53 31 48 36 53 41 53 45 60Q30 68 15 60Z"/><path class="smoke" d="M30 48C26 43 34 40 30 34"/><path class="fire" d="M23 59a2 2 0 1 0 4 0a2 2 0 1 0-4 0M32 57a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0-4.8 0"/>`,
];
const lamp = (n: number) => `<svg viewBox="0 0 60 84" aria-hidden="true"><g stroke="#120b1a" stroke-width="2.5" stroke-linejoin="round"><circle class="wire" cx="30" cy="8" r="6"/><path class="brass" d="M16 26 30 13 44 26Z"/><circle class="glass" cx="30" cy="46" r="20"/><g class="burn" stroke="none">${FIRES[n]}</g><path class="wire thin" d="M22 46a8 20 0 1 0 16 0a8 20 0 1 0-16 0"/><circle class="wire" cx="30" cy="46" r="20"/><path class="brass" d="M18 65H42L46 74H14Z"/></g></svg>`;
const ROPE = `<svg class="sm-rope" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 40 100 0"/><path d="M0 0Q50 40 100 0"/></svg>`;

let start: ((part: Part, piece: number) => void) | null = null;
let busy = () => false;
let root: HTMLElement;
/** The lantern chosen, from 0. */
let sel = 0;
/** What stands under the part's name: the choices, a part's chapters, or the question before starting anew. */
type Mode = "front" | "chapters" | "sure";
let mode: Mode = "front";
let starting = false;
let toolsUp = false;
let changedAt = 0;
let lit: Lamp[] = [];
const $ = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!;
const all = (q: string) => [...root.querySelectorAll<HTMLElement>(q)];
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Is the lantern line on screen? */
export function storyMenuOpen(): boolean {
  const home = document.getElementById("home")!;
  return !!start && !busy() && menuView() === "story" && !toolsUp && !home.hidden && home.style.visibility !== "hidden";
}

const homePart = () => (goOn(readSave())?.part ?? 1) - 1;
/** Anything reached at all, so there is a chapter to select. */
const begun = () => readSave().parts.some((p) => p.at >= 0 || p.done) || chaptersOpen(1) > 1 || chaptersOpen(2) > 1;

function draw() {
  const now = readSave(), lamps = now.parts.map(lampOf), arc = Math.floor(sel / 3), open = sel < 2, part = (sel + 1) as Part, go = goOn(now);
  const at = go ? Math.max(0, chapterAt(go.part, go.piece)) : 0, place = go ? `Chapter ${at + 1}: ${CHAPTERS[go.part][at]!.title}` : "";
  root.dataset.mode = mode;
  root.classList.toggle("locked", !open);
  root.classList.toggle("listing", mode === "chapters");
  root.style.setProperty("--arc", String(arc));
  all(".sm-lamp").forEach((b, i) => {
    const s = lamps[i] ?? "off";
    b.dataset.s = s;
    b.classList.toggle("on", i === sel);
    b.tabIndex = i === sel ? 0 : -1;
    b.setAttribute("aria-pressed", String(i === sel));
    const state = { ready: "ready to play", way: "under way", done: "finished", off: "still to come" }[s];
    b.setAttribute("aria-label", `${many ? `Arc ${ARCS[Math.floor(i / 3)]}, ` : ""}Part ${(i % 3) + 1}, ${PART_NAMES[i % 3]}, ${state}`);
  });
  all(".sm-tick").forEach((t, i) => (t.dataset.s = lamps[i] ?? "off"));
  all(".sm-arc").forEach((b, i) => (b.classList.toggle("on", i === arc), b.setAttribute("aria-pressed", String(i === arc))));
  $(".sm-head").textContent = ARC_NAMES[arc]!;
  $(".sm-where").textContent = mode === "sure" ? "" : `Part ${(sel % 3) + 1}`;
  $(".sm-title").textContent = mode === "sure" ? "Start Anew?" : PART_NAMES[sel % 3]!;
  $(".sm-line").textContent =
    mode === "sure" ? `You'll leave your place in ${PART_NAMES[go!.part - 1]}, ${place}. The chapters you've reached stay open.` : !open ? "Still to come. This part is still being made." : sel === 1 && !now.parts[0].done ? UNTOLD : LINES[sel]!;
  $(".sm-play").hidden = !go;
  $(".sm-note").textContent = place;
  $(".sm-select").hidden = !begun();
  // The chapters reached, by name; the rest only as a number of them.
  $(".sm-list").replaceChildren();
  $(".sm-more").textContent = "";
  if (mode === "chapters" && open) {
    const chapters = CHAPTERS[part], n = toolsOn() ? chapters.length : chaptersOpen(part), here = chapterNow(part);
    chapters.slice(0, n).forEach((c, i) => {
      const b = document.createElement("button"), num = document.createElement("span");
      b.className = "sm-ch";
      num.textContent = String(i + 1);
      b.append(num, c.title);
      if (i === here) b.classList.add("now"), b.setAttribute("aria-label", `${i + 1}, ${c.title}, where you left off`);
      b.onclick = () => play(part, chapterStart(part, i));
      $(".sm-list").append(b);
    });
    const left = chapters.length - n;
    if (left) $(".sm-more").textContent = `${left} more ${left === 1 ? "opens" : "open"} as you play`;
  }
  // The new picture comes up over the old one, so the screen never dips dark between them.
  const want = open ? sel : 2, scenes = all(".sm-scene");
  if (!scenes[want]!.classList.contains("on")) {
    for (const s of scenes) (s.classList.toggle("was", s.classList.contains("on")), s.classList.remove("on"));
    void scenes[want]!.offsetWidth;
    scenes[want]!.classList.add("on");
  }
}

/** The buttons under the part's name, as the arrow keys go through them. */
const buttons = () => all(".sm-words button").filter((b) => b.offsetParent !== null);
/** The button that matters now: the first choice, the chapter he is on, Keep My Place, or the lantern of a part still to come. */
const mainButton = () => root.querySelector<HTMLElement>(".sm-ch.now") ?? buttons()[0] ?? $(".sm-lamp.on");
const focusMain = () => mainButton().focus();
const guarded = () => performance.now() - changedAt < GUARD_MS;

/** Turn to lantern `i` and to what stands under its name. */
function show(i: number, to: Mode, focus = false) {
  if (to !== mode && to !== "front") step(to);
  sel = to === "front" ? homePart() : Math.max(0, Math.min(PARTS - 1, i));
  mode = to;
  changedAt = performance.now();
  draw();
  $(".sm-list").scrollTop = 0;
  if (!still()) $(".sm-words").animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
  if (focus) focusMain();
}
function pick(i: number, focus = false) {
  if (i < 0 || i >= PARTS || (i === sel && mode === "chapters")) return;
  show(i, "chapters", focus);
}
const pickArc = (a: number, focus = false) => pick(a === 0 ? homePart() : a * 3, focus);

/** Black over the page, the story started under it, and the black lifted off its first picture. */
function play(part: Part, piece: number, anew = false) {
  if (starting || guarded()) return;
  starting = true;
  const ms = still() ? 0 : FADE_MS, black = document.createElement("div");
  black.className = "sm-black";
  document.body.append(black);
  black.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: "ease-in", fill: "forwards" });
  setTimeout(() => {
    try {
      if (anew) startAnew();
      start!(part, piece);
    } finally {
      starting = false;
      black.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, delay: ms / 3, easing: "ease-out", fill: "both" }).onfinish = () => black.remove();
    }
  }, ms);
}

// The phone's back gesture goes from the chapters or the question to the choices, and from those to the main menu, never out of the
// game: each opens as a step in the browser's history.
const stepNow = () => (history.state as { lfMenu?: Mode } | null)?.lfMenu;
function step(to: Mode) {
  try {
    if (stepNow() !== to) history.pushState({ lfMenu: to }, "");
  } catch {
    /* sandboxed page */
  }
}
const back = () => (mode === "front" ? showMenu("hub") : show(sel, "front", true));
function goBack() {
  const was = mode;
  try {
    if (stepNow() === mode) {
      history.back();
      // A host that keeps its own history may never answer.
      setTimeout(() => storyMenuOpen() && mode === was && back(), 250);
      return;
    }
  } catch {
    /* sandboxed page */
  }
  back();
}

/** Saves changed or a game was left: the choices again, as they are now. */
export function syncStoryMenu() {
  if (!start) return;
  const now = readSave().parts.map(lampOf), was = lit;
  lit = now;
  sel = homePart();
  mode = "front";
  draw();
  if (!storyMenuOpen()) return;
  // A part just played to its end lights its lantern once.
  now.forEach((s, i) => {
    if (s !== "done" || !was[i] || was[i] === "done" || still()) return;
    all(".sm-lamp .sm-hang")[i]!.animate([{ filter: "brightness(0.5)" }, { filter: "brightness(1.8)", offset: 0.6 }, { filter: "none" }], { duration: 900, easing: "ease-out" });
  });
  try {
    if (stepNow() !== "front") history.replaceState({ lfMenu: "front" }, "");
  } catch {
    /* sandboxed page */
  }
  focusMain();
}

function keys(e: KeyboardEvent) {
  if (!storyMenuOpen() || starting || e.ctrlKey || e.metaKey || e.altKey) return;
  const way = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
  if (mode === "sure" && e.key.startsWith("Arrow")) buttons().find((b) => b !== document.activeElement)?.focus();
  else if (e.key === "ArrowRight") pick(sel + 1, true);
  else if (e.key === "ArrowLeft") pick(sel - 1, true);
  else if (way) {
    const row = buttons(), at = row.indexOf(document.activeElement as HTMLElement);
    row[at < 0 ? 0 : Math.max(0, Math.min(row.length - 1, at + way))]?.focus();
  } else if (e.key === "Escape") goBack();
  else if (e.key === "Enter" && !e.repeat && (document.activeElement === document.body || !document.activeElement)) mainButton().click();
  else return;
  e.preventDefault();
}

/** A sideways swipe turns to the next part, or on the rope to the next arc (phone). */
function swipes() {
  let from: { x: number; y: number; rope: boolean } | null = null;
  root.addEventListener("touchstart", (e) => {
    const t = e.touches[0]!;
    from = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, rope: !!(e.target as Element).closest(".sm-line-row, .sm-arcs") } : null;
  }, { passive: true });
  root.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0]!, f = from;
    from = null;
    if (!f || starting) return;
    const dx = t.clientX - f.x, arc = Math.floor(sel / 3), way = dx < 0 ? 1 : -1;
    if (Math.abs(dx) < 48 || Math.abs(dx) < 1.5 * Math.abs(t.clientY - f.y)) return;
    if (!f.rope) sel + way >= 0 && sel + way < PARTS && pick(sel + way);
    else if (arc + way >= 0 && arc + way < ARCS.length) pickArc(arc + way);
  }, { passive: true });
}

const glow = (say: string) => `<i aria-hidden="true">✦</i>${say}<i aria-hidden="true">✦</i>`;

/** `startAt` plays a part from a piece; `playing` says whether a game is on. */
export function initStoryMenu(startAt: (part: Part, piece: number) => void, playing: () => boolean) {
  start = startAt;
  busy = playing;
  root = document.getElementById("story-menu")!;
  root.classList.toggle("one", !many);
  root.style.setProperty("--arcs", String(ARCS.length));
  root.innerHTML = `
    <div class="sm-scene s1"><img src="story/sendoff-01.webp" alt=""></div>
    <div class="sm-scene s2"><img src="story/part2-den-e2-v1.webp" alt=""></div>
    <div class="sm-scene s3"><img src="story/kindling-cloud-2.webp" alt=""></div>
    <div class="sm-shade"></div><div class="sm-dim"></div>
    <button class="sm-text sm-back">← Back</button>
    <h1 class="sm-head"></h1>
    ${toolsOn() ? `<button class="sm-text sm-tools">Testing tools</button>` : ""}
    <section class="sm-words">
      <div aria-live="polite"><p class="sm-where"></p><h2 class="sm-title"></h2><p class="sm-line"></p></div>
      <div class="sm-acts"><button class="sm-play">${glow("Continue")}</button><p class="sm-note"></p><button class="sm-anew">${glow("Start Anew")}</button><button class="sm-select">${glow("Select Chapter")}</button></div>
      <div class="sm-acts sm-ask"><button class="sm-keep">${glow("Keep My Place")}</button><button class="sm-over">${glow("Start Anew")}</button></div>
      <div class="sm-chapters"><div class="sm-list" role="group" aria-label="Chapters"></div><p class="sm-more"></p></div>
    </section>
    <div class="sm-line-row"><div class="sm-track">${ARCS.map((_, a) => `<div class="sm-swag" role="group" aria-label="${many ? `Arc ${ARCS[a]}` : "Parts"}">${ROPE}${[0, 1, 2].map((n) => `<button class="sm-lamp" style="--n:${n}"><span class="sm-hang">${lamp(n)}</span><span class="sm-n">${PART_NAMES[n]}</span></button>`).join("")}</div>`).join("")}</div></div>
    ${!many ? "" : `<div class="sm-arcs">${ARCS.map((a, i) => `<button class="sm-arc" aria-label="Arc ${a}: ${ARC_NAMES[i]}"><b>Arc ${a}</b>${ARC_NAMES[i]}<span aria-hidden="true">${`<i class="sm-tick"></i>`.repeat(3)}</span></button>`).join("")}</div>`}`;
  all(".sm-lamp").forEach((b, i) => (b.onclick = () => pick(i)));
  all(".sm-arc").forEach((b, a) => (b.onclick = () => (a !== Math.floor(sel / 3) || mode !== "chapters") && pickArc(a)));
  $(".sm-play").onclick = () => {
    const go = goOn(readSave());
    if (go) play(go.part, go.piece);
  };
  $(".sm-anew").onclick = () => !guarded() && (goOn(readSave()) ? show(0, "sure", true) : play(1, 0, true));
  $(".sm-select").onclick = () => !guarded() && pick(sel, true);
  $(".sm-keep").onclick = () => !guarded() && goBack();
  $(".sm-over").onclick = () => play(1, 0, true);
  $(".sm-back").onclick = goBack;
  // The runs and the testing panel are the old menu's list, still under this screen.
  if (toolsOn()) $(".sm-tools").onclick = () => ((toolsUp = true), root.classList.add("v-off"));
  swipes();
  window.addEventListener("keydown", keys);
  window.addEventListener("popstate", () => storyMenuOpen() && back());
  onMenu((v) => {
    toolsUp = false;
    if (v !== "story") return;
    step("front");
    syncStoryMenu();
  });
  syncStoryMenu();
}
