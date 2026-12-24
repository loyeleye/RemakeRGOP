// Two links into one build (Ladi, 24 Dec):
//   /       multiplayer only, the home screen as it was before story mode joined the build;
//   /full   the full game: the home screen opens on Story Mode, Multiplayer and Shop.
// Hosts that can't serve a second path (the dev artifact) take ?full instead.
// Every menu item carries data-v with the views it belongs to: hub, story, mp or shop.
// Items marked data-full-only never show on the multiplayer link.
// ?debug (on either link) brings back the testing tools (Ladi, 24 Dec: Story Mode is Part 1 and Part 2, straight into
// the story): items marked data-tools, the runs' Debug buttons and the draft tags show only with it.

export type MenuView = "hub" | "story" | "mp" | "shop";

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
const full = isFullGame(opened);
const tools = wantsTools(opened.search);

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

/** Show the menu items of one view and hide the rest. On the multiplayer link only "mp" is ever shown. */
export function showMenu(next: MenuView, root: ParentNode = document) {
  view = full ? next : "mp";
  for (const el of root.querySelectorAll<HTMLElement>("[data-v]")) {
    const views = (el.dataset.v ?? "").split(/\s+/);
    const off = !views.includes(view) || (!full && el.hasAttribute("data-full-only")) || (!tools && el.hasAttribute("data-tools"));
    el.classList.toggle("v-off", off);
  }
  document.body.dataset.menu = view;
}

export function menuView(): MenuView {
  return view;
}

/** Wire the hub's buttons and open the right first view. */
export function initMenus() {
  document.body.classList.toggle("full-game", full);
  document.documentElement.classList.toggle("no-tools", !tools);
  const go = (id: string, v: MenuView) => {
    const b = document.getElementById(id);
    if (b) b.onclick = () => showMenu(v);
  };
  go("hub-story", "story");
  go("hub-mp", "mp");
  go("hub-shop", "shop");
  go("hub-back", "hub");
  showMenu(full ? "hub" : "mp");
}
