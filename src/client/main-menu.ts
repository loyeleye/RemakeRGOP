// The full game's main menu (Ladi, 24 Dec: "a splash screen that changes when you tab through the different options",
// option 1, "Changing splash"). Story Mode, Multiplayer and Shop each have a film that fills the screen, shot at night on
// the game's own maps (tools/menu-capture.cjs); lighting a choice changes the film. Only the full game's link shows it:
// the multiplayer link never loads them.
//
//   Mouse: pointing lights a choice, a click opens it.   Touch: the first tap lights it, the second opens it.
//   Keys:  the arrows move from anywhere on the menu, and take the focus with them, so Enter opens what is lit.

import { menuView, onMenu, showMenu, type MenuView } from "./menus.js";

interface Mode {
  id: "story" | "mp" | "shop";
  /** The view it opens; none while there is nothing behind it. */
  opens?: MenuView;
}
const MODES: readonly Mode[] = [{ id: "story", opens: "story" }, { id: "mp", opens: "mp" }, { id: "shop" }];

/** A pointer passing over a choice on its way elsewhere doesn't change the picture. */
const HOVER_MS = 80;
/** The flare on the chosen row before the next menu comes up. */
const FLARE_MS = 220;
const NOTE_MS = 2400;

/** What the arrow keys do to the choice: down and right go on, up and left go back, round the ends. */
export function stepOf(key: string, at: number, count = MODES.length): number {
  const d = key === "ArrowDown" || key === "ArrowRight" ? 1 : key === "ArrowUp" || key === "ArrowLeft" ? -1 : 0;
  return (at + d + count) % count;
}

/** Does this press open the choice, or only light it? A finger can't point first, so its first tap shows the picture. */
export function opensOnPress(pointer: string, lit: boolean): boolean {
  return lit || (pointer !== "touch" && pointer !== "pen");
}

export function initMainMenu() {
  const root = document.getElementById("main-menu");
  if (!root) return;
  const rows = MODES.map((m) => document.getElementById(`hub-${m.id}`) as HTMLButtonElement);
  const scenes = MODES.map((m) => root.querySelector<HTMLElement>(`.mm-scene[data-scene="${m.id}"]`)!);
  const note = root.querySelector<HTMLElement>(".mm-note")!;
  let at = 0;
  let hoverT = 0, noteT = 0, flareT = 0;

  // Only the lit film runs, and only while this menu is up. Its first frame stands behind it as a picture, which is all
  // that shows until the film is in, where a browser won't play it, and for anyone who asks for less motion.
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const play = () => {
    scenes.forEach((s, n) => {
      const film = s.querySelector("video")!;
      if (n !== at || root.inert || document.hidden || calm.matches) return film.pause();
      if (!s.classList.contains("ready")) return;
      if (!film.src) film.src = film.dataset.src!;
      film.play().then(() => film.classList.add("on"), () => undefined);
    });
  };
  document.addEventListener("visibilitychange", play);
  calm.addEventListener("change", () => (scenes.forEach((s) => calm.matches && s.querySelector("video")!.classList.remove("on")), play()));

  const light = (i: number) => {
    clearTimeout(hoverT);
    at = i;
    rows.forEach((r, n) => (r.classList.toggle("lit", n === i), n === i ? r.setAttribute("aria-current", "true") : r.removeAttribute("aria-current")));
    scenes.forEach((s, n) => s.classList.toggle("lit", n === i));
    play();
  };
  const open = (i: number) => {
    if (flareT) return;
    light(i);
    const to = MODES[i]!.opens;
    if (!to) {
      note.textContent = "The Shop isn’t open yet";
      note.classList.add("on");
      clearTimeout(noteT);
      noteT = window.setTimeout(() => (note.classList.remove("on"), (note.textContent = "")), NOTE_MS);
      return;
    }
    root.classList.add("leaving");
    flareT = window.setTimeout(() => {
      flareT = 0;
      showMenu(to);
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : FLARE_MS);
  };

  rows.forEach((r, i) => {
    r.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || i === at) return;
      clearTimeout(hoverT);
      hoverT = window.setTimeout(() => light(i), HOVER_MS);
    });
    r.addEventListener("pointerleave", () => clearTimeout(hoverT));
    // Tab lights what it lands on. A tap also focuses, and must not count as the first look.
    r.addEventListener("focus", () => r.matches(":focus-visible") && light(i));
    r.addEventListener("click", (e) => (opensOnPress((e as PointerEvent).pointerType ?? "", i === at) ? open(i) : light(i)));
  });
  window.addEventListener("keydown", (e) => {
    const home = document.getElementById("home")!;
    if (menuView() !== "hub" || home.hidden || home.style.visibility === "hidden" || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    const to = stepOf(e.key, at);
    if (to !== at) {
      e.preventDefault();
      rows[to]!.focus();
      light(to);
    } else if (e.key === "Enter" && document.activeElement === document.body) open(at);
  });

  // The menu fades out over the next one, and comes back with the same choice lit.
  onMenu((view) => {
    const here = view === "hub";
    root.inert = !here;
    if (here) root.classList.remove("leaving");
    play();
  });

  // The lit picture first, then the others, so the first change never shows an empty scene.
  const load = (s: HTMLElement) => {
    const img = s.querySelector("img")!;
    img.src = img.dataset.src!;
    return img.decode().then(() => (s.classList.add("ready"), play()), () => undefined);
  };
  light(0);
  void load(scenes[0]!).then(() => scenes.slice(1).forEach(load));
}
