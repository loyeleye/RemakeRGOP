// The wayside fires' debug menu (Part 2, runs 5 and 6; a prototype tool, never for players: switch it off
// before any release). The gameplay thread's build brief asks for one per run: restart, win, lose, see
// through the dark, and the dials. Every number is RUN5's or RUN6's, changed at once (the room reads them each
// tick); a few are read only when a round starts and say so. It opens from the Debug button in the top
// corner, or the \ key, and the run stands still while it is open. ?nodebug hides it.

import { RUN5, RUN6 } from "../engine/wayside.js";
import type { WaysideRoom } from "../server/wayside.js";
import { tuneKeys } from "./testing.js";

const TICK_S = 0.6;
const OWNS = { 5: new Map(tuneKeys(RUN5)), 6: new Map(tuneKeys(RUN6)) };
/** The run the menu is on now (its numbers are RUN5's or RUN6's). */
let run: 5 | 6 = 5;
const dials = () => (run === 6 ? RUN6 : RUN5);
const own = () => OWNS[run];
/** Read when a round starts: they take a restart. */
const RESTART = new Set(["wisps", "shard.open", "shades.count", "rook", "solenne", "fen", "fen0"]);

function getAt(path: string): number {
  let at: unknown = dials();
  for (const s of path.split(".")) at = (at as Record<string, unknown>)?.[s];
  return at as number;
}
function setAt(path: string, v: number) {
  const steps = path.split("."), last = steps.pop()!;
  let at = dials() as unknown as Record<string, unknown>;
  for (const s of steps) at = at[s] as Record<string, unknown>;
  if (typeof at[last] === "number" && Number.isFinite(v)) at[last] = v;
}

function linkNow() {
  const q = new URLSearchParams(location.search);
  q.set("part2", String(run));
  const p = [...own()].filter(([k, v]) => getAt(k) !== v).map(([k]) => `${k}:${+getAt(k).toFixed(4)}`).join(",");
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

/** The common dials, in plain words (run 6's list after run 5's). */
const DIALS6: { path: string; label: string; ticks?: true }[] = [
  { path: "v5.turnAt", label: "She turns to its exit at", ticks: true },
  { path: "v5.face", label: "She faces it before her sweep", ticks: true },
  { path: "sun.speed", label: "Her sweep's lights fly (tiles a tick)" },
  { path: "v5.after", label: "After her sweep, the first light back in", ticks: true },
  { path: "v5.walk", label: "Her walk to Fen (tiles a tick)" },
  { path: "v5.meet", label: "Fen coming to meet her (tiles a tick)" },
  { path: "v5.lead", label: "Walking him to the hide (tiles a tick)" },
  { path: "sun.gloveon", label: "Her glove back on", ticks: true },
  { path: "v5.tellLead", label: "She takes Fen to the tell", ticks: true },
  { path: "v5.sound", label: "The hide (after the stills) to the sound", ticks: true },
  { path: "offspring.heard", label: "The sound to it coming in", ticks: true },
  { path: "v5.dim", label: "Lights by its exit that dim at the tell" },
  { path: "v5.look", label: "It holds facing the hide", ticks: true },
  { path: "v5.hideNear", label: "Food this near the hide draws it to her (tiles)" },
  { path: "v5.eye", label: "She holds its eye before the round goes", ticks: true },
  { path: "offspring.big", label: "The fire is food while it is this big (banks)" },
  { path: "offspring.draw", label: "The big fire's pull (tiles off its distance)" },
  { path: "offspring.flare", label: "The fire is food after a bank for", ticks: true },
  { path: "offspring.eatBanked", label: "It drinks a bank off the fire every", ticks: true },
  { path: "offspring.turn", label: "It turns (degrees a tick)" },
  { path: "offspring.moveArc", label: "It moves once its way is this near its face (degrees)" },
  { path: "offspring.slow", label: "Its speed, empty (tiles a tick)" },
  { path: "offspring.speed", label: "Its speed, full (tiles a tick)" },
  { path: "strike.near", label: "Strike: this near its back edge (tiles)" },
  { path: "strike.behind", label: "Strike: this far round from its face (degrees)" },
  { path: "strike.tears", label: "Tears to drive it off" },
  { path: "strike.bolt", label: "Its speed going back out (tiles a tick)" },
  { path: "leap.spin", label: "Leap: after turning after him", ticks: true },
  { path: "leap.tell", label: "Leap: it gathers itself", ticks: true },
  { path: "leap.ticks", label: "Leap: in the air", ticks: true },
  { path: "leap.land", label: "Leap: lands its edge this short of him (tiles)" },
  { path: "eye.ticks", label: "Its eye turns over", ticks: true },
  { path: "eye.cone", label: "Its eye's cone (degrees either side)" },
  { path: "eye.range", label: "Its eye starts turning with him this near its edge (tiles)" },
  { path: "eye.slack", label: "Its gaze catches him this far past that (tiles)" },
  { path: "eye.hold", label: "Its gaze holds", ticks: true },
  { path: "fen.near", label: "Fen takes a light this near him (tiles)" },
  { path: "fen.speed", label: "Fen's speed carrying (tiles a tick)" },
  { path: "shard.pool", label: "Open shard: pool radius (tiles)" },
  { path: "shard.reach", label: "Open shard: pull reach (tiles)" },
  { path: "wisps", label: "Lights at a time, besides the cluster (takes a restart)" },
  { path: "shades.count", label: "Nightshades (takes a restart)" },
];
const DIALS5: { path: string; label: string; ticks?: true }[] = [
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

/** The run's recording (WaysideRecording, server/wayside.ts) as a JSON file. */
let saved = 0;
export function saveRecording(r: WaysideRoom) {
  if (!r.rec) return;
  const blob = new Blob([JSON.stringify(r.rec)], { type: "application/json" }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `run${r.run}-recording-${new Date().toISOString().replace(/[:.]/g, "-")}${saved++ ? `-${saved}` : ""}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function initWaysideDebug(current: () => WaysideRoom | null) {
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
    const mine = own().get(path) ?? getAt(path);
    const id = `wdbg-${path.replace(/\./g, "-")}`;
    const restart = RESTART.has(path) || RESTART.has(path.split(".")[0]!);
    const sub = [ticks ? `seconds (${mine} ticks is its own: ${+(mine * TICK_S).toFixed(2)} s)` : `its own: ${mine}`, restart ? "takes a restart" : ""].filter(Boolean).join(", ");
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
      r.classList.toggle("changed", v !== mine);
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
    flag("Run 6: its leap after he circles it (off: ?leap=0)", () => !!RUN6.leap.on, (v) => (RUN6.leap.on = v ? 1 : 0)),
  );
  const act = (label: string, f: () => void) => {
    const b = el("button", { type: "button", textContent: label });
    b.onclick = f;
    return b;
  };
  const go = (cmd: "restart" | "win" | "lose" | "come" | "sun", done: string) => () => {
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
  const close = act("Close", () => show(false));
  /** The menu's contents for the run on now (its own dials and numbers); the flags above are kept. */
  const fixedN = refreshers.length;
  function build() {
    refreshers.length = fixedN;
    box.replaceChildren();
    const reset = act("Reset numbers", () => {
      for (const [k, v] of own()) setAt(k, v);
      refresh();
      say("Back to the run's own numbers.");
    });
    const all = el("details", {}, el("summary", {}, "All numbers"), el("p", { class: "wd-note" }, `Every number in run ${run} (RUN${run}), in ticks and tiles as the code keeps them.`));
    all.addEventListener("toggle", () => {
      if (!all.open || all.dataset.built) return;
      all.dataset.built = "1";
      for (const [k] of own()) all.append(row(k, k));
      refresh();
    });
    const acts = [act("Restart", go("restart", "The round again, with these numbers.")), act("Win now", go("win", run === 6 ? "It is driven off." : "Twelve banked: the fire is lit.")), act("Lose now", go("lose", "The glass is out: the round again."))];
    if (run === 6) acts.push(act("Bring it in now", go("come", "The offspring comes in at its exit.")));
    if (run === 6) acts.push(act("Her warning now", go("sun", "She turns to its exit; her sweep and the hide follow.")));
    if (run === 5) acts.push(act("Her \"...\" now", go("sun", "She turns to watch him, and the \"...\" comes.")));
    acts.push(act("Reload with these", () => location.assign(linkNow())));
    acts.push(act("Save recording", () => {
      const r = current();
      if (!r?.rec) return say("No recording: this run started before recording was on.");
      saveRecording(r);
      say(`Saved: ${r.rec.steps} ticks, ${r.rec.events.length} commands, from the start of the run.`);
    }));
    box.append(
      el("div", { class: "wd-head" }, el("b", {}, `Run ${run} debug`), close),
      flags,
      el("h3", {}, "Actions"),
      el("div", { class: "wd-btns" }, ...acts),
      el("h3", {}, "Common dials"),
      el("p", { class: "wd-note" }, "Changes take effect at once, except those marked \"takes a restart\". Gold means changed. In the link: ?p2=key:value,key:value."),
      el("div", {}, ...(run === 6 ? DIALS6 : DIALS5).map((d) => row(d.path, d.label, d.ticks))),
      all,
      el("h3", {}, "Share"),
      el("div", { class: "wd-btns" }, copy, reset),
      status,
    );
  }
  build();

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
  let was: WaysideRoom | null = null;
  window.setInterval(() => {
    const r = current();
    if (r !== was) {
      if (was) was.dbg.paused = false;
      was = r;
      if (r && r.run !== run) ((run = r.run), build());
      if (!r) box.hidden = true;
      else if (!box.hidden) r.dbg.paused = pauseOnOpen;
    }
    btn.hidden = !r || !box.hidden;
  }, 400);
}
