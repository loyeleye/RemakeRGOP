// Two links into one build (Ladi, 24 Dec):
//   /       multiplayer only, the home screen as it was before story mode joined the build;
//   /full   the full game: the home screen opens on Story Mode, Multiplayer and Shop (client/main-menu.ts).
// Hosts that can't serve a second path (the dev artifact) take ?full instead.
// Every menu item carries data-v with the views it belongs to: hub, story or mp.
// Items marked data-full-only never show on the multiplayer link.
// ?debug (on either link) brings back the testing tools (Ladi, 24 Dec: Story Mode is Part 1 and Part 2, straight into
// the story): items marked data-tools, the runs' Debug buttons and the draft tags show only with it.

export type MenuView = "hub" | "story" | "mp";

/** Is this the full game's link? */
export function isFullGame(loc: Pick<Location, "pathname" | "search"> = location): boolean {
  return /^\/full\/?$/.test(loc.pathname) || new URLSearchParams(loc.search).has("full");
}

/** Were the testing tools asked for? */
export function wantsTools(search: string): boolean {
  return new URLSearchParams(search).has("debug");
}

// How the page was opened, read once: a room or a story changes the address while it is on.
const opened = typeof location === "undefined" ? { pathname: "/", search: "" } : { pathname: location.pathname, search: location.search };
// The dev artifact (Ladi, 28 Dec): the multiplayer-only demo to show people, and the full game only in debug mode. Its address
// can't be relied on to carry ?debug, so there debug mode is also a switch kept on the device: Ctrl+Shift+D flips it and reloads.
const devArtifact = typeof __DEV_NOTES_SINK__ !== "undefined" && __DEV_NOTES_SINK__ === "artifact";
const DEV_DEBUG_KEY = "lf-dev-debug";
const devDebug = devArtifact && (() => {
  try {
    return localStorage.getItem(DEV_DEBUG_KEY) === "1";
  } catch {
    return false;
  }
})();
const tools = devDebug || wantsTools(opened.search);
const full = isFullGame(opened) || (devArtifact && tools);
if (devArtifact && typeof window !== "undefined")
  window.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d"))) return;
    e.preventDefault();
    try {
      localStorage.setItem(DEV_DEBUG_KEY, devDebug ? "0" : "1");
    } catch {
      return;
    }
    location.reload();
  });

/** The testing tools are on (?debug). */
export function toolsOn(): boolean {
  return tools;
}

/** What the address keeps when a game is left: ?full and ?debug, if the page was opened with them. */
export function keptQuery(search = opened.search): string {
  const q = new URLSearchParams(search);
  const kept = ["full", "debug"].filter((k) => q.has(k));
  return kept.length ? `?${kept.join("&")}` : "";
}

let view: MenuView = "mp";
const watchers: ((view: MenuView) => void)[] = [];

/** Be told each time a view is shown. */
export function onMenu(fn: (view: MenuView) => void) {
  watchers.push(fn);
}

/** Show the menu items of one view and hide the rest. On the multiplayer link only "mp" is ever shown. */
export function showMenu(next: MenuView, root: ParentNode = document) {
  view = full ? next : "mp";
  for (const el of root.querySelectorAll<HTMLElement>("[data-v]")) {
    const views = (el.dataset.v ?? "").split(/\s+/);
    const off = !views.includes(view) || (!full && el.hasAttribute("data-full-only")) || (!tools && el.hasAttribute("data-tools"));
    el.classList.toggle("v-off", off);
  }
  document.body.dataset.menu = view;
  for (const fn of watchers) fn(view);
}

export function menuView(): MenuView {
  return view;
}

/** Wire Back and open the right first view. */
export function initMenus() {
  document.body.classList.toggle("full-game", full);
  document.documentElement.classList.toggle("no-tools", !tools);
  const back = document.getElementById("hub-back");
  if (back) back.onclick = () => showMenu("hub");
  showMenu(full ? "hub" : "mp");
}
