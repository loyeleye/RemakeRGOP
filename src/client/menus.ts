// Two links into one build (Ladi, 24 Dec):
//   /       multiplayer only, the home screen as it was before story mode joined the build;
//   /full   the full game: the home screen opens on Story Mode, Multiplayer and Shop.
// Hosts that can't serve a second path (the dev artifact) take ?full instead.
// Every menu item carries data-v with the views it belongs to: hub, story, mp or shop.
// Items marked data-full-only never show on the multiplayer link.

export type MenuView = "hub" | "story" | "mp" | "shop";

/** Is this the full game's link? */
export function isFullGame(loc: Pick<Location, "pathname" | "search"> = location): boolean {
  return /^\/full\/?$/.test(loc.pathname) || new URLSearchParams(loc.search).has("full");
}

let view: MenuView = "mp";

/** Show the menu items of one view and hide the rest. On the multiplayer link only "mp" is ever shown. */
export function showMenu(next: MenuView, root: ParentNode = document) {
  view = isFullGame() ? next : "mp";
  const full = isFullGame();
  for (const el of root.querySelectorAll<HTMLElement>("[data-v]")) {
    const views = (el.dataset.v ?? "").split(/\s+/);
    const off = !views.includes(view) || (!full && el.hasAttribute("data-full-only"));
    el.classList.toggle("v-off", off);
  }
  document.body.dataset.menu = view;
}

export function menuView(): MenuView {
  return view;
}

/** Wire the hub's buttons and open the right first view. */
export function initMenus() {
  const full = isFullGame();
  document.body.classList.toggle("full-game", full);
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
