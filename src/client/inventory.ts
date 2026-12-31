// Story mode's inventory, "What Rook Carries" (a rough: Ladi, 31 Dec: "We should design an inventory for story mode",
// "The reason I'm proposing a story mode is so you can view all the collectibles you may retrieve during the game",
// and "Looks good" to the design thread's mockup). Only what the game keeps now: the road's trail finds (lf-trail) and
// the border run's coin (lf-p2-border). No panes, augments or shops (not cleared). It never holds a light.
// Rules from the design thread: a group shows only once it holds something; never a total or an empty slot (how many
// there are is the game's secret); picking a find shows what it does and where Rook got it; the game waits while it is
// open (server/room.ts holdClocks). Names, lines and pictures are drafts; the pictures are stand-ins.

import { TRAIL } from "../engine/roadwalk.js";
import { holdClocks } from "../server/room.js";

export interface Carried {
  /** TRAIL ids taken on the road (sights included; they are left out here). */
  trail: readonly string[];
  /** The border run's coin found (its dead ends' post ids). */
  coin: readonly string[];
  /** Lode Fragments in each pile (ROADWALK.trail.fragments). */
  perPile: number;
}

interface Thing {
  id: string;
  /** "" for a count at the top (Lode Fragments and coin), not a card in a group. */
  group: string;
  name: string;
  pic: string;
  n: number;
  does: string;
  where: string;
}

/** The design thread's drawn pictures (drafts), public/icons/inventory/. */
const picture = (name: string, cls: string) => {
  const img = document.createElement("img");
  img.src = `icons/inventory/${name}.svg`;
  img.alt = "";
  img.className = cls;
  return img;
};

const where = (bits: string[]) => (bits.length > 1 ? `${bits.slice(0, -1).join(", ")} and ${bits.at(-1)}` : bits[0] ?? "");

/** What he carries, by group, in the groups' order. Only what he has: no empty slots, no totals. */
export function carried(k: Carried): Thing[] {
  const got = new Set(k.trail), has = (id: string) => got.has(id);
  const piles = TRAIL.filter((f) => f.kind === "fragments" && has(f.id)).length;
  const glass = TRAIL.filter((f) => f.kind === "glass" && has(f.id)).map((f) => (f.id === "glass-camp" ? "at the old camp" : "behind the broken door"));
  const out: Thing[] = [];
  // Lode Fragments are for multiplayer (Ladi), and with the coin they are counts at the top, as in the mockup.
  if (piles) out.push({ id: "fragments", group: "", name: "Lode Fragments", pic: "lode", n: piles * k.perPile, does: "Pieces of lode, broken off the wrecks.", where: "Found in the lee of the wrecks, on the road out." });
  if (k.coin.length) out.push({ id: "coin", group: "", name: "Coin", pic: "brass", n: k.coin.length, does: "Spare coin someone dropped.", where: "Found on the floor past the dead ends, at the border." });
  if (glass.length) out.push({ id: "glass", group: "Upgrades", name: "Glass piece", pic: "glass", n: glass.length, does: "A piece of smoked glass.", where: `Found ${where(glass)}.` });
  if (has("keepsake")) out.push({ id: "tool", group: "Quest items", name: "Trimming tool", pic: "tool", n: 1, does: "Belongs to someone who trims lamps the way they do at home.", where: "Found where the ladder stops, on the milestone wreck." });
  if (has("ribbon")) out.push({ id: "ribbon", group: "For Lumi", name: "Luck ribbon", pic: "ribbon", n: 1, does: "The kind children tie on the statue for test day.", where: "Found caught on a wreck, on the road out." });
  return out;
}

/** The name of a pickup for the note when he takes it (null for a sight, which is not carried). */
export function pickupName(id: string): string | null {
  const f = TRAIL.find((t) => t.id === id);
  if (!f || f.sight) return null;
  return { fragments: "Lode Fragments", glass: "Glass piece", keepsake: "Trimming tool", ribbon: "Luck ribbon" }[f.kind as string] ?? null;
}

let el: HTMLElement | null = null;
let sel = "";
let tab = "Everything";
let getCarried: (() => Carried) | null = null;

export const inventoryOpen = () => !!el;

export function openInventory(read: () => Carried) {
  if (el) return;
  getCarried = read;
  el = document.createElement("section");
  el.id = "inventory";
  el.className = "inventory";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "What Rook carries");
  document.body.appendChild(el);
  holdClocks(true);
  render();
  el.querySelector<HTMLButtonElement>(".inv-close")?.focus();
}

export function closeInventory() {
  if (!el) return;
  el.remove();
  el = null;
  holdClocks(false);
}

export function toggleInventory(read: () => Carried) {
  if (el) closeInventory();
  else openInventory(read);
}

function render() {
  if (!el || !getCarried) return;
  const things = carried(getCarried());
  const counts = things.filter((t) => !t.group);
  const groups = [...new Set(things.flatMap((t) => (t.group ? [t.group] : [])))];
  if (tab !== "Everything" && !groups.includes(tab)) tab = "Everything";
  const shown = [...things.filter((t) => t.group && (tab === "Everything" || t.group === tab)), ...counts];
  if (!shown.some((t) => t.id === sel)) sel = shown[0]?.id ?? "";
  const pick = things.find((t) => t.id === sel);
  const head = document.createElement("header");
  const h = document.createElement("h1");
  h.textContent = "What Rook Carries";
  const x = document.createElement("button");
  x.className = "inv-close";
  x.type = "button";
  x.setAttribute("aria-label", "Close");
  x.textContent = "✕";
  x.onclick = closeInventory;
  const tops = document.createElement("div");
  tops.className = "inv-counts";
  for (const t of counts) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "inv-count";
    b.setAttribute("aria-pressed", String(t.id === sel));
    const n = document.createElement("b");
    n.textContent = String(t.n);
    const nm = document.createElement("span");
    nm.textContent = t.name;
    b.append(picture(t.pic, "inv-count-pic"), n, nm);
    b.onclick = () => ((sel = t.id), render());
    tops.append(b);
  }
  head.append(h, tops, x);
  const body = document.createElement("div");
  body.className = "inv-body";
  const tabs = document.createElement("nav");
  tabs.className = "inv-tabs";
  if (groups.length > 1)
    for (const name of ["Everything", ...groups]) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = name;
      b.setAttribute("aria-pressed", String(name === tab));
      b.onclick = () => ((tab = name), render());
      tabs.append(b);
    }
  const list = document.createElement("div");
  list.className = "inv-groups";
  for (const g of groups.filter((g) => tab === "Everything" || g === tab)) {
    const box = document.createElement("div");
    box.className = "inv-group";
    const gh = document.createElement("h2");
    gh.textContent = g;
    const row = document.createElement("div");
    row.className = "inv-row";
    for (const t of things.filter((t) => t.group === g)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "inv-thing";
      b.setAttribute("aria-pressed", String(t.id === sel));
      const pic = picture(t.pic, "inv-pic");
      const nm = document.createElement("span");
      nm.className = "inv-name";
      nm.textContent = t.name;
      b.append(pic, nm);
      if (t.n > 1) {
        const n = document.createElement("span");
        n.className = "inv-n";
        n.textContent = String(t.n);
        b.append(n);
      }
      b.onclick = () => ((sel = t.id), render(), el?.querySelector<HTMLButtonElement>(`.inv-thing[aria-pressed="true"]`)?.focus());
      row.append(b);
    }
    box.append(gh, row);
    list.append(box);
  }
  const side = document.createElement("aside");
  side.className = "inv-detail";
  if (pick) {
    const pic = picture(pick.pic, "inv-big");
    const nm = document.createElement("h2");
    nm.textContent = pick.n > 1 ? `${pick.name} (${pick.n})` : pick.name;
    const does = document.createElement("p");
    does.className = "inv-does";
    does.textContent = pick.does;
    const wh = document.createElement("p");
    wh.className = "inv-where";
    wh.textContent = pick.where;
    side.append(pic, nm, does, wh);
  } else {
    const p = document.createElement("p");
    p.className = "inv-where";
    p.textContent = "Nothing yet.";
    side.append(p);
  }
  body.append(tabs, list, side);
  const foot = document.createElement("footer");
  foot.textContent = `${document.body.classList.contains("touch") ? "" : "I or Esc to close. "}The game waits while this is open.`;
  el.replaceChildren(head, body, foot);
}

let noteTimer = 0;
/** A short note when he picks something up (the design thread: "A short note appears when Rook picks something up"). */
export function pickupNote(name: string) {
  let n = document.getElementById("inv-note");
  if (!n) {
    n = document.createElement("div");
    n.id = "inv-note";
    n.className = "inv-note";
    n.setAttribute("role", "status");
    document.body.appendChild(n);
  }
  n.textContent = `${name}: in Rook's things`;
  n.hidden = false;
  clearTimeout(noteTimer);
  noteTimer = window.setTimeout(() => n && (n.hidden = true), 3000);
}
