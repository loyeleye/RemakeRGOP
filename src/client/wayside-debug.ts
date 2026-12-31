// The wayside fires' debug menu (Part 2, runs 5 and 6; a prototype tool, never for players: switch it off
// before any release). The gameplay thread's build brief asks for one per run: restart, win, lose, see
// through the dark, and the dials. Every number is RUN5's or RUN6's, changed at once (the room reads them each
// tick); a few are read only when a round starts and say so. It opens from the Debug button in the top
// corner, or the \ key, and the run stands still while it is open. It is there only with ?debug in the address (client/menus.ts); ?nodebug hides it even then.

import { BORDER } from "../engine/border.js";
import { RUN5, RUN6 } from "../engine/wayside.js";
import type { RunRecording } from "../server/recorder.js";
import { tuneKeys } from "./testing.js";

const TICK_S = 0.6;

/** A dial on the page: its path in the run's dials object, in plain words; `ticks` shows it in seconds. */
export interface DebugDial {
  path: string;
  label: string;
  ticks?: true;
}
/**
 * A run on the debug page (registerDebugRun). `key` is the room's `run` as a string and names it in ?p2=run<key>.path;
 * `part2` is its ?part2= value for the copied link; `dials` is the run's live dials object (the room reads it each tick);
 * `common` are the dials listed first, in plain words (every number is under "All numbers" anyway); `restart` are the
 * paths (or their first step) read only when a round starts; `actions` are extra buttons, each a command for the room's
 * debug(); `flags` are extra checkboxes; `win` and `lose` are what the page says after those two buttons.
 */
export interface DebugRun {
  key: string;
  part2: string;
  title: string;
  dials: object;
  common: DebugDial[];
  restart?: string[];
  actions?: { label: string; cmd: string; done: string }[];
  flags?: { label: string; get: () => boolean; set: (v: boolean) => void }[];
  win?: string;
  lose?: string;
}
/** What the page needs of a room: its run, the pause and see-through flags, the stand-in, its debug commands, its recording. */
export interface DebugRoom {
  run: number | string;
  dbg: { paused: boolean; see: boolean };
  auto: boolean;
  debug(cmd: never): void;
  rec: RunRecording | null;
}

const RUNS = new Map<string, DebugRun & { own: Map<string, number> }>();
/** Put a run on the debug page. Its numbers as they stand now are kept as "its own" (so call it before ?p2= is applied). */
export function registerDebugRun(d: DebugRun) {
  RUNS.set(d.key, { ...d, own: new Map(tuneKeys(d.dials as Record<string, unknown>)) });
}
/** True when a room's run is on the page. */
export function hasDebugRun(run: number | string) {
  return RUNS.has(String(run));
}
/**
 * ?p2=key:value,key:value onto a run's dials (dots for nested keys; run<key>.path names one run, so a link can carry
 * several runs' numbers). Only numbers and switches that exist are set. Returns the keys it did not know (auto and the like), for the
 * caller: [key, value].
 */
export function applyP2(key: string, dials: object): [string, string][] {
  const rest: [string, string][] = [];
  for (const part of (new URLSearchParams(location.search).get("p2") ?? "").split(",").filter(Boolean)) {
    const [k0 = "", v = ""] = part.split(":");
    const named = /^run([a-z0-9]+)\./i.exec(k0);
    if (named && named[1] !== key) continue;
    const k = named ? k0.slice(named[0].length) : k0;
    const path = k.split("."), last = path.pop()!;
    let at = dials as Record<string, unknown>;
    for (const step of path) at = (at?.[step] ?? {}) as Record<string, unknown>;
    if (typeof at[last] === "number" && Number.isFinite(Number(v))) at[last] = Number(v);
    // A switch (such as egg.on): 1 or true turns it on, 0 or false off.
    else if (typeof at[last] === "boolean" && /^(1|0|true|false)$/.test(v)) at[last] = v === "1" || v === "true";
    else rest.push([k, v]);
  }
  return rest;
}

/** The run the menu is on now. */
let run = "5";
const now = () => RUNS.get(run)!;
const dials = () => now().dials;
const own = () => now().own;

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
  q.set("part2", now().part2);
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
#wdbg-btn { position: fixed; top: 100px; left: 8px; z-index: 30; font: 600 12px system-ui, sans-serif; padding: 4px 10px; border-radius: 6px; border: 1px solid #ffffff44; background: #14121ccc; color: #f1e6c8; cursor: pointer; min-height: 0; min-width: 0; width: auto; }
#wdbg { position: fixed; top: 100px; left: 8px; z-index: 31; width: min(380px, calc(100vw - 16px)); max-height: calc(100vh - 118px); overflow-y: auto; background: #0e0c14f2; color: #e8e0cc; border: 1px solid #ffffff33; border-radius: 10px; font: 13px/1.35 system-ui, sans-serif; padding: 8px 10px 12px; box-sizing: border-box; }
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
const DIALS6: DebugDial[] = [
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
  { path: "heavy.all", label: "Every light is a heavy light (1 yes, 0 no)" },
  { path: "heavy.firstRoundCovered", label: "The first round starts with the shard covered (1 yes)" },
  { path: "shard.pool", label: "Open shard: pool radius (tiles)" },
  { path: "shard.reach", label: "Open shard: pull reach (tiles)" },
  { path: "wisps", label: "Lights at a time, besides the cluster (takes a restart)" },
  { path: "shades.count", label: "Nightshades (takes a restart)" },
];
const DIALS5: DebugDial[] = [
  { path: "banks", label: "Banks to light it" },
  { path: "glass", label: "The glass", ticks: true },
  { path: "dusk.start", label: "Lit half-width at the start (tiles)" },
  { path: "dusk.end", label: "Lit half-width at the end (tiles)" },
  { path: "leap.rest", label: "Landed by him, it stands this long before its eye turns (ticks)" },
  { path: "strike.far", label: "Torn, it leaps at least this far from him (tiles; 0: onto him)" },
  { path: "strike.away", label: "After that far leap it stands this long (ticks)" },
  { path: "strike.wide", label: "Chance that far leap is a very far one, across the map (0 to 1)" },
  { path: "shard.dim", label: "Covered, the shard's glow takes this long to go (ticks)" },
  { path: "heavy.all", label: "Every light is a heavy light (1 yes, 0 no)" },
  { path: "heavy.firstRoundCovered", label: "The first round starts with the shard covered (1 yes)" },
  { path: "shard.pool", label: "Open shard: pool radius (tiles)" },
  { path: "shard.reach", label: "Open shard: pull reach (tiles)" },
  { path: "margin", label: "No new light this near the dark (tiles)" },
  { path: "sleep.dim", label: "Resting in the dark before it sleeps", ticks: true },
  { path: "sleep.flight", label: "The same, after a pull", ticks: true },
  { path: "shades.count", label: "Nightshades (takes a restart)" },
  { path: "warn", label: "The warning bell, before the end", ticks: true },
  { path: "bell.last", label: "The bell repeats over the last", ticks: true },
];

registerDebugRun({
  key: "5",
  part2: "5",
  title: "Run 5",
  dials: RUN5,
  common: DIALS5,
  restart: ["wisps", "shard.open", "shades.count", "rook", "solenne", "fen", "fen0"],
  actions: [{ label: "Her \"...\" now", cmd: "sun", done: "She turns to watch him, and the \"...\" comes." }],
  win: "Twelve banked: the fire is lit.",
  lose: "The glass is out: the round again.",
});
registerDebugRun({
  key: "6",
  part2: "6",
  title: "Run 6",
  dials: RUN6,
  common: DIALS6,
  restart: ["wisps", "shard.open", "shades.count", "rook", "solenne", "fen", "fen0"],
  actions: [
    { label: "Bring it in now", cmd: "come", done: "The offspring comes in at its exit." },
    { label: "Her warning now", cmd: "sun", done: "She turns to its exit; her sweep and the hide follow." },
  ],
  flags: [{ label: "Its leap after he circles it (off: ?leap=0)", get: () => !!RUN6.leap.on, set: (v) => (RUN6.leap.on = v ? 1 : 0) }],
  win: "It is driven off.",
  lose: "The glass is out: the round again.",
});

registerDebugRun({
  key: "border",
  part2: "border",
  title: "The border run",
  dials: BORDER,
  common: [
    { path: "banks", label: "Banks to fill a lamp (a new lamp reads it)" },
    { path: "lamp.fen", label: "A lamp as Fen lights it (tiles)" },
    { path: "lamp.full", label: "A lamp full (tiles)" },
    { path: "small.post", label: "The scripted small flame is post number (0: off)" },
    { path: "small.lit", label: "The small flame's circle (tiles)" },
    { path: "wisps", label: "Lights at a time, off the branches (takes a restart)" },
    { path: "band.near", label: "Lights lie at least this far from the newest post (tiles)" },
    { path: "band.far", label: "Lights lie at most this far from it (tiles)" },
    { path: "fork.walk", label: "A fork: this many tiles down a street picks its post" },
    { path: "respawnPause", label: "A new light after a bank", ticks: true },
    { path: "pullReach", label: "His pull's reach (tiles; takes a restart)" },
    { path: "pushHome", label: "A push this near the lamp's line goes in (degrees; takes a restart)" },
    { path: "glow", label: "Safe this near any light (tiles)" },
    { path: "warmth", label: "His marks of warmth" },
    { path: "shades.start", label: "Nightshades at the start" },
    { path: "shades.per", label: "One more every this many banks" },
    { path: "shades.most", label: "Nightshades at most" },
    { path: "shades.again", label: "A nightshade's next mark", ticks: true },
    { path: "shades.back", label: "A snuffed one is back in", ticks: true },
    { path: "fen.spark", label: "Fen's spark in the air", ticks: true },
    { path: "fen.first", label: "Fen waits before the first post", ticks: true },
    { path: "song.first", label: "The work song changes at banks (first)" },
    { path: "song.second", label: "The work song changes at banks (second)" },
  ],
  restart: ["wisps", "pullReach", "pushHome", "homeBend", "rook", "fen0", "fenFirst", "crew0", "posts", "camp", "apron"],
  actions: [
    { label: "Fill this lamp", cmd: "lamp", done: "The newest lamp is full: Fen goes on to the next post, or waits at the fork." },
    { label: "At a fork: pick for him", cmd: "pick", done: "If Fen was waiting at a fork: the stand-in's next post is picked." },
    { label: "Stand-in: the straight way", cmd: "route:straight", done: "The stand-in takes the crew's own way (eight lamps)." },
    { label: "Stand-in: the long way", cmd: "route:long", done: "The stand-in takes the long way round (nine lamps)." },
    { label: "Stand-in: dead end A4 first", cmd: "route:A4", done: "The stand-in lights the way to A4 first, then the straight way." },
    { label: "Stand-in: dead end A4b first", cmd: "route:A4b", done: "The stand-in lights the way to A4b first, then the straight way." },
    { label: "Stand-in: dead end B5w first", cmd: "route:B5w", done: "The stand-in lights B5w first, then the straight way." },
    { label: "Stand-in: dead end C8 first", cmd: "route:C8", done: "The stand-in lights the way to C8 first, then the straight way." },
    { label: "Stand-in: dead end D8 first", cmd: "route:D8", done: "The stand-in lights D8 first, then the straight way." },
  ],
  win: "Every lamp of the straight way is full: the road is lit to the yard.",
  lose: "His warmth is gone: every lamp goes dark, and the road starts again from the camp gate.",
});

declare const __BUILD__: string | undefined;

/** A recording cut for the preview's own store: its head document and its JSON in parts (a document holds 256 KiB at most, and a part's quotes are escaped again inside it, so a part is 100,000 characters). */
export function recordingDocs(rec: { run: number | string; steps: number; events: unknown[]; frames?: unknown[] }, at: string, build: string, part = 100_000, most = 20) {
  let json = JSON.stringify(rec), frames = true;
  // Too long with its frames: without them (a replay needs only the seeds, dials and events).
  if (json.length > part * most) (json = JSON.stringify({ ...rec, frames: [] })), (frames = false);
  const parts: string[] = [];
  for (let i = 0; i < json.length; i += part) parts.push(json.slice(i, i + part));
  return { head: { run: rec.run, build, at, steps: rec.steps, events: rec.events.length, frames, chars: json.length, parts: parts.length }, parts };
}

/**
 * Into the preview's own store, where the page is an Artifact with its `db` (a download is refused there): the collection
 * "recordings", a head document per save, and its JSON under `recordings/<id>/parts/<000...>` as `{ n, json }`, to be joined in order.
 * Resolves to the document's id, or null where there is no store or it refused.
 */
async function storeRecording(rec: NonNullable<DebugRoom["rec"]>): Promise<string | null> {
  try {
    const claude = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
    const db = claude?.use ? ((await claude.use("db")) as { collection(path: string): { doc(id?: string): { id: string; set(data: Record<string, unknown>): Promise<void>; collection(path: string): { doc(id: string): { set(data: Record<string, unknown>): Promise<void> } } } } } | null) : null;
    if (!db) return null;
    const at = new Date().toISOString(), d = recordingDocs(rec, at, typeof __BUILD__ === "string" ? __BUILD__ : "dev");
    const ref = db.collection("recordings").doc(`run${rec.run}-${at.replace(/[:.]/g, "-")}`);
    // The parts first, the head last: a head that is there has all its parts.
    for (let n = 0; n < d.parts.length; n++) await ref.collection("parts").doc(String(n).padStart(3, "0")).set({ n, json: d.parts[n]! });
    await ref.set(d.head);
    return ref.id;
  } catch {
    return null;
  }
}

/** The run's recording (server/recorder.ts): kept in the preview's store where there is one, and as a JSON file where the browser lets it download. Resolves to the store's id for it, or null. */
let saved = 0;
export function saveRecording(r: DebugRoom): Promise<string | null> {
  if (!r.rec) return Promise.resolve(null);
  const kept = storeRecording(r.rec);
  const blob = new Blob([JSON.stringify(r.rec)], { type: "application/json" });
  const filename = `run${r.run}-recording-${new Date().toISOString().replace(/[:.]/g, "-")}${saved++ ? `-${saved}` : ""}.json`;
  const link = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  // As an Artifact the page saves a file through the viewer's own prompt; anywhere else, a plain download.
  const claude = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
  if (claude?.use) void claude.use("downloads").then((d) => (d ? (d as { save(o: { filename: string; data: Blob }): Promise<unknown> }).save({ filename, data: blob }).catch(() => {}) : link()), link);
  else link();
  return kept;
}

export function initWaysideDebug(current: () => DebugRoom | null) {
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
    const RESTART = new Set(now().restart ?? []);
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
  );
  const act = (label: string, f: () => void) => {
    const b = el("button", { type: "button", textContent: label });
    b.onclick = f;
    return b;
  };
  const go = (cmd: string, done: string) => () => {
    const r = current();
    if (!r) return say("No run with a debug page is on.");
    show(false);
    r.debug(cmd as never);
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
    const all = el("details", {}, el("summary", {}, "All numbers"), el("p", { class: "wd-note" }, `Every number in ${now().title.toLowerCase()}, in ticks and tiles as the code keeps them.`));
    all.addEventListener("toggle", () => {
      if (!all.open || all.dataset.built) return;
      all.dataset.built = "1";
      for (const [k] of own()) all.append(row(k, k));
      refresh();
    });
    const acts = [act("Restart", go("restart", "The round again, with these numbers.")), act("Win now", go("win", now().win ?? "Won.")), act("Lose now", go("lose", now().lose ?? "The round again."))];
    for (const a of now().actions ?? []) acts.push(act(a.label, go(a.cmd, a.done)));
    acts.push(act("Reload with these", () => location.assign(linkNow())));
    acts.push(act("Save recording", () => {
      const r = current();
      if (!r?.rec) return say("No recording: this run started before recording was on.");
      const n = `${r.rec.steps} ticks, ${r.rec.events.length} commands, from the start of the run`;
      say(`Saving: ${n}.`);
      void saveRecording(r).then((id) => say(id ? `Saved in the preview as ${id}: ${n}.` : `Saved as a file, if your browser allowed the download: ${n}.`));
    }));
    box.append(
      el("div", { class: "wd-head" }, el("b", {}, `${now().title} debug`), close),
      flags,
      el("div", { class: "wd-flags" }, ...(now().flags ?? []).map((f) => flag(f.label, f.get, f.set))),
      el("h3", {}, "Actions"),
      el("div", { class: "wd-btns" }, ...acts),
      el("h3", {}, "Common dials"),
      el("p", { class: "wd-note" }, "Changes take effect at once, except those marked \"takes a restart\". Gold means changed. In the link: ?p2=key:value,key:value."),
      el("div", {}, ...now().common.map((d) => row(d.path, d.label, d.ticks))),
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
  let was: DebugRoom | null = null;
  window.setInterval(() => {
    const r = current();
    if (r !== was) {
      if (was) was.dbg.paused = false;
      was = r;
      if (r && String(r.run) !== run) ((run = String(r.run)), build());
      if (!r) box.hidden = true;
      else if (!box.hidden) r.dbg.paused = pauseOnOpen;
    }
    btn.hidden = !r || !box.hidden;
  }, 400);
}
