// The wayside fires' debug menu (Part 2, runs 5 and 6; a prototype tool, never for players: switch it off
// before any release). The gameplay thread's build brief asks for one per run: restart, win, lose, see
// through the dark, and the dials. Every number is RUN5's, changed at once (the room reads them each
// tick); a few are read only when a round starts and say so. It opens from the Debug button in the top
// corner, or the \ key, and the run stands still while it is open. ?nodebug hides it.

import { RUN5 } from "../engine/wayside.js";
import type { Run5Room } from "../server/wayside.js";
import { tuneKeys } from "./testing.js";

const TICK_S = 0.6;
const OWN = new Map(tuneKeys(RUN5));
/** Read when a round starts: they take a restart. */
const RESTART = new Set(["wisps", "shard.open", "shades.count", "rook", "solenne", "fen"]);

function getAt(path: string): number {
  let at: unknown = RUN5;
  for (const s of path.split(".")) at = (at as Record<string, unknown>)?.[s];
  return at as number;
}
function setAt(path: string, v: number) {
  const steps = path.split("."), last = steps.pop()!;
  let at = RUN5 as unknown as Record<string, unknown>;
  for (const s of steps) at = at[s] as Record<string, unknown>;
  if (typeof at[last] === "number" && Number.isFinite(v)) at[last] = v;
}

function linkNow() {
  const q = new URLSearchParams(location.search);
  q.set("part2", "5");
  const p = [...OWN].filter(([k, v]) => getAt(k) !== v).map(([k]) => `${k}:${+getAt(k).toFixed(4)}`).join(",");
  if (p) q.set("p2", p);
  else q.delete("p2");
  const s = q.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":");
  return `${location.origin}${location.pathname}${s ? `?${s}` : ""}`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  Object.assign(e, rest);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
}

const CSS = `
#wdbg-btn { position: fixed; top: 52px; left: 8px; z-index: 30; font: 600 12px system-ui, sans-serif; padding: 4px 10px; border-radius: 6px; border: 1px solid #ffffff44; background: #14121ccc; color: #f1e6c8; cursor: pointer; min-height: 0; min-width: 0; width: auto; }
#wdbg { position: fixed; top: 52px; left: 8px; z-index: 31; width: min(380px, calc(100vw - 16px)); max-height: calc(100vh - 70px); overflow-y: auto; background: #0e0c14f2; color: #e8e0cc; border: 1px solid #ffffff33; border-radius: 10px; font: 13px/1.35 system-ui, sans-serif; padding: 8px 10px 12px; box-sizing: border-box; }
#wdbg[hidden], #wdbg-btn[hidden] { display: none; }
#wdbg h3 { margin: 12px 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #d9b86a; }
#wdbg .wd-head { display: flex; align-items: center; justify-content: space-between; }
#wdbg .wd-row { display: grid; grid-template-columns: 1fr 86px; gap: 8px; align-items: center; padding: 3px 0; }
#wdbg .wd-row label { overflow-wrap: anywhere; }
#wdbg .wd-row small { display: block; opacity: 0.55; font-size: 11px; }
#wdbg .wd-row.changed label { color: #ffd890; }
#wdbg input[type=number] { width: 100%; box-sizing: border-box; background: #1c1926; color: inherit; border: 1px solid #ffffff33; border-radius: 4px; padding: 3px 5px; font: inherit; }
#wdbg .wd-flags label { display: flex; gap: 8px; align-items: center; padding: 2px 0; }
#wdbg input[type=checkbox] { margin: 0; width: 18px; height: 18px; }
#wdbg .wd-btns { display: flex; flex-wrap: wrap; gap: 6px; }
#wdbg button { font: 12px system-ui, sans-serif; padding: 5px 9px; border-radius: 6px; border: 1px solid #ffffff44; background: #221f2e; color: #f1e6c8; cursor: pointer; min-height: 0; min-width: 0; width: auto; }
#wdbg .wd-note { opacity: 0.6; font-size: 11px; margin: 4px 0; }
#wdbg .wd-status { min-height: 1.2em; font-size: 11px; color: #a9d8a0; margin: 6px 0 0; }
`;

/** The common dials, in plain words. */
const DIALS: { path: string; label: string; ticks?: true }[] = [
  { path: "banks", label: "Banks to light it" },
  { path: "glass", label: "The glass", ticks: true },
  { path: "dusk.start", label: "Lit half-width at the start (tiles)" },
  { path: "dusk.end", label: "Lit half-width at the end (tiles)" },
  { path: "shard.pool", label: "Open shard: pool radius (tiles)" },
  { path: "shard.reach", label: "Open shard: pull reach (tiles)" },
  { path: "margin", label: "No new light this near the dark (tiles)" },
  { path: "sleep.dim", label: "Resting in the dark before it sleeps", ticks: true },
  { path: "sleep.flight", label: "The same, after a pull", ticks: true },
  { path: "shades.count", label: "Nightshades (takes a restart)" },
  { path: "warn", label: "The warning bell, before the end", ticks: true },
  { path: "bell.last", label: "The bell repeats over the last", ticks: true },
];

export function initWaysideDebug(current: () => Run5Room | null) {
  if (new URLSearchParams(location.search).has("nodebug")) return;
  document.head.append(el("style", { textContent: CSS }));
  const btn = el("button", { id: "wdbg-btn", type: "button", textContent: "Debug" });
  btn.hidden = true;
  const box = el("div", { id: "wdbg" });
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Wayside fire debug menu");
  document.body.append(btn, box);
  for (const ev of ["pointerdown", "pointerup", "click", "wheel", "touchstart"] as const) box.addEventListener(ev, (e) => e.stopPropagation());
  box.addEventListener("keydown", (e) => e.key !== "Escape" && e.key !== "\\" && e.stopPropagation());

  const status = el("p", { class: "wd-status" });
  status.setAttribute("aria-live", "polite");
  const say = (s: string) => {
    status.textContent = s;
    window.setTimeout(() => status.textContent === s && (status.textContent = ""), 3500);
  };
  const refreshers: (() => void)[] = [];
  const refresh = () => refreshers.forEach((f) => f());

  const row = (path: string, label: string, ticks?: boolean) => {
    const own = OWN.get(path) ?? getAt(path);
    const id = `wdbg-${path.replace(/\./g, "-")}`;
    const restart = RESTART.has(path) || RESTART.has(path.split(".")[0]!);
    const sub = [ticks ? `seconds (${own} ticks is its own: ${+(own * TICK_S).toFixed(2)} s)` : `its own: ${own}`, restart ? "takes a restart" : ""].filter(Boolean).join(", ");
    const r = el("div", { class: "wd-row" });
    const input = el("input", { type: "number", id, step: ticks ? "0.6" : "any", inputMode: "decimal" });
    input.onchange = () => {
      const v = Number(input.value);
      if (input.value.trim() === "" || !Number.isFinite(v)) return refresh();
      setAt(path, ticks ? Math.max(0, Math.round(v / TICK_S)) : v);
      refresh();
    };
    refreshers.push(() => {
      const v = getAt(path);
      if (document.activeElement !== input) input.value = String(ticks ? +(v * TICK_S).toFixed(2) : v);
      r.classList.toggle("changed", v !== own);
    });
    r.append(el("label", { htmlFor: id }, label, el("small", {}, `${path}, ${sub}`)), input);
    return r;
  };

  const flag = (label: string, get: () => boolean, set: (v: boolean) => void) => {
    const c = el("input", { type: "checkbox" });
    c.onchange = () => set(c.checked);
    refreshers.push(() => (c.checked = get()));
    return el("label", {}, c, label);
  };
  let pauseOnOpen = true;
  const flags = el(
    "div",
    { class: "wd-flags" },
    flag("Pause the run while this is open", () => pauseOnOpen, (v) => ((pauseOnOpen = v), current() && (current()!.dbg.paused = v && !box.hidden))),
    flag("See through the dark (sleeping lights and every nightshade)", () => !!current()?.dbg.see, (v) => current() && (current()!.dbg.see = v)),
    flag("The stand-in bot plays Rook", () => !!current()?.auto, (v) => current() && (current()!.auto = v)),
  );
  const act = (label: string, f: () => void) => {
    const b = el("button", { type: "button", textContent: label });
    b.onclick = f;
    return b;
  };
  const run = (cmd: "restart" | "win" | "lose", done: string) => () => {
    const r = current();
    if (!r) return say("No wayside run is on.");
    show(false);
    r.debug(cmd);
    say(done);
  };
  const copy = act("Copy link", () => {
    const u = linkNow();
    navigator.clipboard?.writeText(u).then(() => say("Link copied, with every changed number."), () => window.prompt("Copy this link", u));
    if (!navigator.clipboard) window.prompt("Copy this link", u);
  });
  const reset = act("Reset numbers", () => {
    for (const [k, v] of OWN) setAt(k, v);
    refresh();
    say("Back to the run's own numbers.");
  });
  const all = el("details", {}, el("summary", {}, "All numbers"), el("p", { class: "wd-note" }, "Every number in run 5 (RUN5), in ticks and tiles as the code keeps them."));
  all.addEventListener("toggle", () => {
    if (!all.open || all.dataset.built) return;
    all.dataset.built = "1";
    for (const [k] of OWN) all.append(row(k, k));
    refresh();
  });
  const close = act("Close", () => show(false));
  box.append(
    el("div", { class: "wd-head" }, el("b", {}, "Run 5 debug"), close),
    flags,
    el("h3", {}, "Actions"),
    el("div", { class: "wd-btns" }, act("Restart", run("restart", "The round again, with these numbers.")), act("Win now", run("win", "Twelve banked: the fire is lit.")), act("Lose now", run("lose", "The glass is out: the round again.")), act("Reload with these", () => location.assign(linkNow()))),
    el("h3", {}, "Common dials"),
    el("p", { class: "wd-note" }, "Changes take effect at once, except those marked \"takes a restart\". Gold means changed. In the link: ?p2=key:value,key:value."),
    el("div", {}, ...DIALS.map((d) => row(d.path, d.label, d.ticks))),
    all,
    el("h3", {}, "Share"),
    el("div", { class: "wd-btns" }, copy, reset),
    status,
  );

  function show(on: boolean) {
    box.hidden = !on;
    btn.hidden = on || !current();
    const r = current();
    if (r) r.dbg.paused = on && pauseOnOpen;
    if (on) refresh();
  }
  btn.onclick = () => show(true);
  window.addEventListener("keydown", (e) => {
    if (e.key === "\\" && current()) (show(box.hidden), e.preventDefault());
    else if (e.key === "Escape" && !box.hidden) show(false);
  });
  let was: Run5Room | null = null;
  window.setInterval(() => {
    const r = current();
    if (r !== was) {
      if (was) was.dbg.paused = false;
      was = r;
      if (!r) box.hidden = true;
      else if (!box.hidden) r.dbg.paused = pauseOnOpen;
    }
    btn.hidden = !r || !box.hidden;
  }, 400);
}
