// Lanternfall client: home screen, lobby, and the round itself.

import type { Pt } from "../engine/board.js";
import { FOE_ENERGY, Game, LAST_LIGHT, PULL_REACH, PUSH_REACH, ROUND_TICKS, TICK_MS, blowholesOf, dockOf, dockWay, roadEnd, roadGoes, sandbarsFlooded, tideIn, tideTurnsIn, type Action, type GameSnapshot, type Guild } from "../engine/game.js";
import { PERF, clearLoadFailures, loadState, savePerf, savedPerf } from "./loading.js";
import { allShrines, inLobby, ringNote, shrineById, shrineFor } from "../engine/maps.js";
import { gateWheels } from "../engine/sluice.js";
import { FLAMES, FLAME_COLORS, type BotDebug, type BotLevelName, type LobbyPlayer, type ClientMsg, type Flame, type MatchMode, type RoomView, type ServerMsg, secondsRange } from "../engine/protocol.js";
import { Room } from "../server/room.js";
import { ITEM_PRESETS, ITEM_WEIGHT, MULTICAST_NOTCHES, matchPreset, multicastWeights, type ItemPreset, POWER_BLURBS, POWER_COLORS, POWER, POWER_KINDS, POWER_NAMES, TOKEN_RATES, defaultItems, powerTarget, spotOk, type ItemSettings, type PowerKind, type UseItem } from "../engine/powerups.js";
import { drawMatch, drawPower, type Aim } from "./powerfx.js";
import { armOffspringSfx, circleSounds, beamSound, blowholeSounds, offspringSounds, sluiceSounds } from "./offspringSfx.js";
import { armMusic, setIntense, setMuffle, setMusic } from "./music.js";
import { hostRoom, joinRoom, onSharedPage } from "./roomnet.js";
import { islePicked, isleShape } from "./islePick.js";
import { FERRY, ferryBerth, ferryRound, SHADES, HARVEST, inSweep, ISLE0, MASK, MASK_KINDS, MASK_TIME, oppositeIsle, PLAZA, quarterFacing, quarterOf, ROAD, SWEEP, type MaskKind } from "../engine/harvest.js";
import { ReelLife, type ReelLifeKind } from "./reelLife.js";
import { reelVideo } from "./reelVideo.js";
import { othersWaited, startLabel, waitingLine } from "./muster.js";
import { Camera, GUILD_COLORS, GUILD_NAMES, World, drawMinimap, drawOverlay, loadModels, loadOffspringModel, loadTokenModels, type DrawState } from "./view3d.js";
import { dump, installDevNotes } from "./devnotes.js";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// ------------------------------------------------------------------ connection

interface Link {
  send(m: ClientMsg): void;
  close(): void;
}

let link: Link | null = null;
let me = -1;
let room: RoomView | null = null;
let snap: GameSnapshot | null = null;
let prevSnap: GameSnapshot | null = null;
let snapAt = 0;
let tickMs = TICK_MS;
let practice = false;
let currentCode = "";
/** Dev builds only: the last 20 tick snapshots (about 12 s) and the in-page practice Room. */
const devTicks: GameSnapshot[] = [];
let devPracticeRoom: Room | null = null;

function onServer(m: ServerMsg) {
  switch (m.t) {
    case "welcome":
      me = m.you;
      if (!practice && currentCode) {
        try {
          sessionStorage.setItem(`lf-token-${currentCode}`, m.token);
        } catch {
          /* storage blocked */
        }
      }
      break;
    case "room": {
      const was = room?.phase;
      room = m.room;
      if (room.phase === "lobby" && was !== "lobby") {
        // The lobby may put another map in the 3D view, so the next round loads its own again (at once, if it's still there).
        loadedMap = loadKey = "";
        snap = prevSnap = null;
      }
      if (room.phase === "countdown" && was !== "countdown") cam.follow = true;
      render();
      break;
    }
    case "tick":
      noteTokens(snap, m.snap);
      prevSnap = snap && snap.tick === m.snap.tick - 1 ? snap : null;
      snap = m.snap;
      ferryRiders(m.snap);
      harvestNews(prevSnap, m.snap);
      {
        const mine = m.snap.players.find((p) => p.id === me);
        if (mine) offspringSounds(prevSnap, m.snap, mine.x, mine.y, me);
        if (mine && room && m.snap.sluice) {
          const sh = shrineFor(room.shrine, room.teams, room.seed);
          sluiceSounds(prevSnap, m.snap, gateWheels(sh.board, sh.gimmicks.sluice!), sh.board.center, mine.x, mine.y);
        }
        if (mine && room) {
          const sh = shrineFor(room.shrine, room.teams, room.seed), blow = sh.gimmicks.blowholes;
          if (blow) blowholeSounds(prevSnap, m.snap, mine.x, mine.y, blowholesOf(sh), blow.every, blow.warn);
        }
        // Lighthouse Point: the beam passing over me is heard.
        if (mine && prevSnap && m.snap.harvest?.ferry && room) {
          const sh = shrineFor(room.shrine, room.teams, room.seed), plan = sh.gimmicks.harvest, c = sh.board.center;
          if (plan?.isles && inSweep(plan, Math.round(mine.x) - c.x, Math.round(mine.y) - c.y, m.snap.tick) && !inSweep(plan, Math.round(mine.x) - c.x, Math.round(mine.y) - c.y, m.snap.tick - 1)) beamSound();
        }
        // Behind a mask, from the moment it is worn until it comes off, the music is heard through it.
        const role = mine?.hv?.role;
        setMuffle(role === "choosing" || role === "landing" || role === "mask");
        harvestIntensity(m.snap, mine);
      }
      if (__DEV_NOTES__) {
        if (devTicks.length && devTicks[devTicks.length - 1]!.tick > m.snap.tick) devTicks.length = 0;
        devTicks.push(m.snap);
        if (devTicks.length > 20) devTicks.shift();
      }
      debugTick(m.snap, m.bots ?? []);
      snapAt = performance.now();
      tickMs = m.tickMs;
      circleSounds(prevSnap, m.snap);
      for (const b of m.snap.banks) bankFlash(b.guild);
      renderHud();
      break;
    case "error":
      toast(m.message);
      break;
    case "pong":
      break;
  }
}

function connectOnline(code: string, name: string) {
  practice = false;
  if (__DEV_NOTES__) devPracticeRoom = null;
  currentCode = code;
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const ws = new WebSocket(`${proto}://${location.host}/ws?room=${code}`);
  let open = false;
  ws.onopen = () => {
    open = true;
    let token: string | undefined;
    try {
      token = sessionStorage.getItem(`lf-token-${code}`) || undefined;
    } catch {
      /* storage blocked */
    }
    ws.send(JSON.stringify({ t: "hello", name, token, loads: true } satisfies ClientMsg));
  };
  ws.onmessage = (e) => onServer(JSON.parse(String(e.data)) as ServerMsg);
  ws.onclose = () => {
    if (link?.close !== closeIt) return;
    toast(open ? "Disconnected. Reconnecting…" : "Couldn't reach the room.");
    setTimeout(() => link?.close === closeIt && connectOnline(code, name), 1500);
  };
  const closeIt = () => ws.close();
  link = { send: (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)), close: closeIt };
  history.replaceState(null, "", `?room=${code}`);
}

/** Solo practice runs the same Room in the page, with no server at all. */
let practiceRoom: Room | null = null;
function connectPractice(name: string) {
  practice = true;
  const r = new Room("SOLO");
  practiceRoom = r;
  if (__DEV_NOTES__) devPracticeRoom = r;
  const conn = r.connect((m) => queueMicrotask(() => onServer(m)));
  link = { send: (m) => conn.message(JSON.stringify(m)), close: () => conn.close() };
  link.send({ t: "hello", name, loads: true });
  link.send({ t: "bot", guild: 1, level: botLevel() });
}

function botLevel(): "easy" | "medium" | "hard" {
  const v = $<HTMLSelectElement>("bot-level").value;
  return v === "easy" || v === "hard" ? v : "medium";
}

function leave() {
  const l = link;
  link = null;
  l?.close();
  room = null;
  snap = prevSnap = null;
  try {
    history.replaceState(null, "", location.pathname);
  } catch {
    /* sandboxed page */
  }
  render();
}

// ------------------------------------------------------------------ screens

function render() {
  const phase = room?.phase;
  $("home").hidden = !!room;
  $("lobby").hidden = phase !== "lobby";
  // The item screen belongs to the lobby: it shuts when the round starts.
  if (phase !== "lobby") {
    $<HTMLDialogElement>("items-dlg").close();
    $<HTMLDialogElement>("maps-dlg").close();
  }
  // Out of a round the board canvas stays up as the live shrine backdrop behind the menus.
  $("play").hidden = false;
  document.body.classList.toggle("backdrop", !room || phase === "lobby");
  $("results").hidden = phase !== "results";
  // Music: the home theme on the splash, the lobby's between rounds, the shrine's own in a round.
  setMusic(!room ? "home" : phase === "loading" || phase === "countdown" || phase === "playing" ? room.shrine : "lobby");
  if (phase !== "playing") (setMuffle(false), setIntense(false), (intenseUntil = -1));
  if (!room) return renderMuster();
  if (phase === "lobby") renderLobby();
  if (phase === "results") renderResults();
  renderMuster();
  renderHud();
}

const BOT_LEVEL_LABELS: Record<BotLevelName, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

/** A bot's own level picker and co-op switch. Only the host can change them; co-op needs a guildmate. */
function botControls(p: LobbyPlayer, host: boolean, alone: boolean, noCoop = false): HTMLElement {
  const box = document.createElement("span");
  box.className = "bot-set";
  const level = p.botLevel ?? "medium";
  if (!host) {
    box.textContent = `${BOT_LEVEL_LABELS[level]}${p.coop && !alone && !noCoop ? " · co-op" : ""}`;
    return box;
  }
  // Tap the level to cycle it; tap co-op to switch it. Plain lit text, no form fields.
  const levels = Object.keys(BOT_LEVEL_LABELS) as BotLevelName[];
  const lv = document.createElement("button");
  lv.type = "button";
  lv.className = "cyc";
  lv.textContent = BOT_LEVEL_LABELS[level];
  lv.title = "Tap to change level";
  lv.setAttribute("aria-label", `${p.name} level: ${BOT_LEVEL_LABELS[level]}. Tap to change.`);
  lv.onclick = () => link?.send({ t: "botset", id: p.id, level: levels[(levels.indexOf(level) + 1) % levels.length]! });
  const co = document.createElement("button");
  co.type = "button";
  co.className = "tog";
  co.textContent = "co-op";
  // Dark Harvest and Bonfire bots play their own way, so co-op is greyed out there (it still plays in the others).
  co.title = noCoop ? "Co-op doesn't play in Dark Harvest or Bonfire" : alone ? "Co-op needs a guildmate" : "Play as a team with its guild";
  co.setAttribute("aria-pressed", String(!!p.coop && !alone && !noCoop));
  co.disabled = alone || noCoop;
  co.onclick = () => link?.send({ t: "botset", id: p.id, coop: !p.coop });
  box.append(lv, co);
  return box;
}

/** A lamplighter figure for the lineup: Tide and Grove wear the borrowed robes, re-dyed. */
function figure(g: Guild): HTMLImageElement {
  const img = document.createElement("img");
  img.className = "fig";
  img.alt = "";
  img.src = g === 1 ? "sprites/lamplighter-dusk.webp" : "sprites/lamplighter-dawn.webp";
  if (g === 2) img.style.filter = "hue-rotate(160deg) saturate(1.3)";
  if (g === 3) img.style.filter = "hue-rotate(75deg) saturate(1.2)";
  return img;
}

function renderLobby() {
  if (!room) return;
  const mine = room.players.find((p) => p.id === me);
  const host = room.host === me;
  $("room-code").textContent = practice ? "Practice" : room.code;
  $("share").hidden = practice;
  // The lineup: each guild's players stand as figures, lit by their flame; empty spots are ghosts
  // the host taps to add a bot.
  for (const g of [0, 1, 2, 3] as Guild[]) {
    $(`team-${g}`).toggleAttribute("hidden", g >= room.teams);
    $(`team-${g}`).classList.toggle("mine", mine?.guild === g);
    const ps = room.players.filter((p) => p.guild === g);
    // A guild's seats: four, or more on Harvest Cross. Anyone over the count (the seats can drop under a full guild) still shows.
    const seats = room.seats ?? 4, shown = Math.max(seats, ps.length);
    $(`guild-${g}`).classList.toggle("many", shown > 4);
    const slots: HTMLElement[] = [];
    for (let k = 0; k < shown; k++) {
      const p = ps[k];
      const li = document.createElement("li");
      li.className = "slot";
      const body = document.createElement("div");
      body.className = "body";
      body.append(figure(g));
      const nm = document.createElement("span");
      nm.className = "nm";
      if (!p) {
        li.classList.add("empty");
        nm.textContent = host ? "+ Bot" : "Open";
        if (host) {
          li.tabIndex = 0;
          li.setAttribute("role", "button");
          li.setAttribute("aria-label", "Add a bot");
          li.onclick = () => link?.send({ t: "bot", guild: g, level: botLevel() });
        }
        li.append(body, nm);
      } else {
        if (p.id === me) li.classList.add("me");
        if (!p.connected) li.classList.add("away");
        li.style.setProperty("--fc", FLAME_COLORS[p.flame]);
        nm.textContent = p.name + (p.id === me ? " (you)" : "");
        if (p.id === room.host) {
          const st = document.createElement("b");
          st.className = "st";
          st.textContent = " ★";
          nm.append(st);
        }
        li.append(body, nm);
        if (p.bot) li.append(botControls(p, host, ps.length < 2, room.match?.mode === "harvest" || room.match?.mode === "bonfire"));
      }
      slots.push(li);
    }
    $(`guild-${g}`).replaceChildren(...slots);
    const join = $(`join-${g}`);
    join.toggleAttribute("disabled", mine?.guild === g);
    join.textContent = mine?.guild === g ? "Your guild" : `Join ${GUILD_NAMES[g]}`;
    $(`count-${g}`).textContent = `${ps.length} of ${seats}`;
    $(`count-${g}`).classList.toggle("over", ps.length > seats);
    $(`unbot-${g}`).textContent = "− Remove a bot";
    $(`unbot-${g}`).style.visibility = ps.some((p) => p.bot) ? "" : "hidden";
  }
  $("flames").replaceChildren(
    ...FLAMES.map((f) => {
      const b = document.createElement("button");
      b.className = "flame" + (mine?.flame === f ? " on" : "");
      b.style.setProperty("--c", FLAME_COLORS[f]);
      b.title = f;
      b.setAttribute("aria-label", `${f} flame`);
      b.onclick = () => link?.send({ t: "flame", flame: f });
      return b;
    }),
  );
  const teams = $<HTMLSelectElement>("teams");
  teams.disabled = !host;
  teams.value = String(room.teams);
  const rate = $<HTMLInputElement>("token-rate");
  rate.disabled = !host;
  if (document.activeElement !== rate) rate.value = String(room.tokenRate ?? 0);
  showRate();
  renderItems(host);
  // Match: how it's won, and the one slider that goes with it.
  const m = room.match ?? { mode: "timed", seconds: 120, target: 20, golden: true };
  const mode = $<HTMLSelectElement>("match-mode");
  // A leading featured map sets the type: the host's row is greyed out until another map takes the
  // lead, and says why on hover or on a tap.
  mode.disabled = !host || !!m.modeSetBy;
  mode.value = m.mode;
  const modeBox = document.querySelector<HTMLElement>('.choice[data-for="match-mode"]')!;
  if (host && m.modeSetBy) modeBox.dataset.why = `${shrineById(m.modeSetBy).name} is a ${mode.selectedOptions[0]?.text ?? "Bonfire"}-only map. Type unlocks when another map leads.`;
  else delete modeBox.dataset.why;
  $("opt-len").hidden = m.mode !== "timed" && m.mode !== "bonfire" && m.mode !== "harvest";
  $("mode-hint").textContent = modeHint(m.mode, room?.shrine);
  const gold = $<HTMLInputElement>("golden");
  gold.disabled = !host;
  gold.checked = !!m.golden;
  // The mask timer only means something in Dark Harvest.
  $("opt-masktimer").hidden = m.mode !== "harvest";
  const timer = $<HTMLInputElement>("mask-timer");
  timer.disabled = !host;
  timer.checked = m.maskTimer !== false;
  $("opt-target").hidden = m.mode !== "score";
  // Bonfire runs longer than a timed round, so the slider's ends move with the match type.
  const ownLen = m.mode === "bonfire" ? shrineFor(room.shrine, room.teams, room.seed).bonfireRange : undefined;
  const len = ownLen ? { min: ownLen[0], max: ownLen[1] } : secondsRange(m.mode);
  $<HTMLInputElement>("match-len").min = String(len.min);
  $<HTMLInputElement>("match-len").max = String(len.max);
  for (const [id, v] of [["match-len", m.seconds], ["match-target", m.target]] as const) {
    const el = $<HTMLInputElement>(id);
    el.disabled = !host;
    if (document.activeElement !== el) el.value = String(v);
    showSlider(id);
  }
  $("host-note").hidden = host;
  // One line that sums up the round, for everyone (most useful to guests, who can't change it).
  $("match-summary").textContent = matchCall(m);
  const picked = shrineById(room.shrine);
  $("shrine-name").textContent = picked.name;
  // (Three or four guilds may play a different map under the same name.)
  const played = shrineFor(room.shrine, room.teams);
  $("shrine-blurb").textContent = `${played.blurb} ${ringNote(played.rings)}`;
  $("start").hidden = !host;
  document.querySelectorAll<HTMLElement>(".host-only").forEach((el) => (el.hidden = !host));
  $("wait-host").hidden = host;
  $("wait-host").textContent = `Waiting for ${room.players.find((p) => p.id === room!.host)?.name ?? "the host"} to light the shrine`;
  renderMaps(mine?.vote ?? null);
  syncChoices();
}

/**
 * Lobby settings drawn as a row of lit words instead of form fields. Each `.choice` mirrors a hidden
 * select or checkbox (named by data-for), so the rest of the code keeps reading and listening to those.
 */
function syncChoices() {
  document.querySelectorAll<HTMLElement>(".choice[data-for]").forEach((box) => {
    const el = $<HTMLSelectElement | HTMLInputElement>(box.dataset.for!);
    const opts: [string, string][] =
      el instanceof HTMLSelectElement ? [...el.options].filter((o) => !o.hidden || o.selected).map((o) => [o.value, o.text]) : [["off", "Off"], ["on", "On"]];
    const cur = el instanceof HTMLSelectElement ? el.value : el.checked ? "on" : "off";
    // Greyed: the host's own setting, held by something else for now. Every option stays in view, dimmed.
    const why = box.dataset.why;
    box.classList.toggle("locked", el.disabled && !why);
    box.classList.toggle("greyed", !!why);
    box.setAttribute("role", "group");
    box.replaceChildren(
      ...opts.map(([v, label]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = label;
        b.setAttribute("aria-pressed", String(v === cur));
        b.disabled = el.disabled && !why;
        if (why) {
          b.setAttribute("aria-disabled", "true");
          b.title = why;
        }
        b.onclick = () => {
          if (why) return toast(why);
          if (v === cur) return;
          if (el instanceof HTMLSelectElement) el.value = v;
          else el.checked = v === "on";
          el.dispatchEvent(new Event("change"));
          syncChoices();
        };
        return b;
      }),
    );
  });
}
syncChoices();

/** One line under each featured map's name. */
const FEATURED_LINES: Record<string, string> = {
  "ember-road": "Winding roads round the Great Wheel",
  "thornwood-maze": "A hedge maze that reshuffles",
  "six-hearths": "A desert town with day and night",
  "aqueduct-courts": "A canal town on cracking ice",
  "dark-harvest": "A ploughed plain crossed by lantern light",
  "lighthouse-point": "Dark islands around a lighthouse",
};
const MODE_NAMES: Record<MatchMode, string> = { timed: "Timed", score: "Score", bonfire: "Bonfire", lastlight: "Last light", harvest: "Dark Harvest" };
/** The one match type a map is made for (the big Bonfire maps, Harvest Cross), or null for a map that plays every type. */
const onlyMode = (id: string): MatchMode | null => {
  const m = shrineById(id).modes;
  return m.length === 1 ? m[0]! : null;
};
const guildsChip = (max: number) => (max <= 2 ? "2 guilds" : `2 to ${max} guilds`);
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** A map's vote card: its picture, name, what it needs, and room for the Leading and Your vote marks. */
function mapCard(id: string, big: boolean): HTMLButtonElement {
  const s = shrineById(id), only = onlyMode(id);
  const b = el("button", `mcard${big ? " feat" : ""}`);
  b.type = "button";
  b.dataset.id = id;
  const img = el("img", "pic");
  img.alt = "";
  img.loading = "lazy";
  img.src = `previews/${id}.webp`;
  const info = el("span", "info");
  info.append(el("strong", "", s.name));
  if (big) {
    if (FEATURED_LINES[id]) info.append(el("span", "line", FEATURED_LINES[id]));
    const chips = el("span", "chips");
    if (only) chips.append(el("span", "chip only", `${MODE_NAMES[only]} only`));
    chips.append(el("span", "chip", guildsChip(s.maxGuilds)));
    if (only === "bonfire" && s.bonfireSeconds) chips.append(el("span", "chip", `${Math.round(s.bonfireSeconds / 60)} min`));
    info.append(chips);
  } else if (only) {
    // Among the other maps, one made for another match type says so: a vote for it changes the type.
    const chips = el("span", "chips");
    chips.append(el("span", "chip only", `${MODE_NAMES[only]} only`));
    info.append(chips);
  }
  b.append(img, el("span", "shade"), el("span", "marks"), el("span", "votes"), info, el("span", "why"));
  b.onclick = () => link?.send({ t: "vote", shrine: id });
  return b;
}

/**
 * The shrine vote. Featured are the maps made only for the match type that is chosen now: Bonfire's big
 * maps under Bonfire, Harvest Cross under Dark Harvest, and none under a type no map is made only for.
 * They lead the lobby's row and have their own part of the "All shrines" sheet; every other map follows,
 * the ones made for another type last and marked with it. Tap a card to vote: the map with the most votes
 * is played, and a map made for one type sets the match to that type for as long as it leads.
 */
function renderMaps(myVote: string | null) {
  if (!room) return;
  // (A map that has been redrawn is off the list wherever its new version can be played.)
  const ids = allShrines().map((s) => s.id).filter((id) => inLobby(id, room!.teams ?? 2));
  const mode: MatchMode = room.match?.mode ?? "timed";
  // Featured maps in a set order (the ones with a line to show), then any others.
  const order = Object.keys(FEATURED_LINES);
  const feat = ids.filter((id) => onlyMode(id) === mode).sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99);
  const rest = [...ids.filter((id) => !onlyMode(id)), ...ids.filter((id) => onlyMode(id) !== null && onlyMode(id) !== mode)];
  if (mapsFor !== `${mode}:${ids.length}`) {
    mapsFor = `${mode}:${ids.length}`;
    // The lobby's row holds every map: featured first, then a label, then the rest.
    $("featured").replaceChildren(...feat.map((id) => mapCard(id, true)), ...(feat.length ? [el("span", "sep", "All shrines")] : []), ...rest.map((id) => mapCard(id, false)));
    $("maps-featured").replaceChildren(...feat.map((id) => mapCard(id, true)));
    $("maps-all").replaceChildren(...rest.map((id) => mapCard(id, false)));
    $("maps-open").textContent = `All ${ids.length} shrines ›`;
    const name = MODE_NAMES[mode];
    // The types that do have maps of their own, for the line that says where to find them.
    const own = [...new Set(ids.map(onlyMode).filter((m): m is MatchMode => m !== null && m !== mode))].map((m) => MODE_NAMES[m]);
    $("vote-hint").textContent = `${feat.length ? `Maps made for ${name} first. ` : ""}Tap a map to vote. The map with the most votes is played.`;
    $("maps-feat-cap").textContent = `Made for ${name}`;
    $("maps-dlg").classList.toggle("nofeat", !feat.length);
    $("maps-feat-hint").textContent = feat.length
      ? `${feat.length > 1 ? "These maps are" : "This map is"} only played as ${name}.`
      : `No map is made only for ${name}.${own.length ? ` ${own.join(" and ")} ${own.length > 1 ? "have" : "has"} maps of ${own.length > 1 ? "their" : "its"} own: they are under All, marked "only".` : ""}`;
    $("maps-rest-hint").textContent = own.length ? `Every other map. One marked "only" changes the match to its own type while it leads.` : "Every other map.";
    // The row was rebuilt. Maps made for this type lead it, so show the row from its start; with none, bring the leading map back into view.
    if (feat.length) {
      $("featured").scrollTo({ left: 0 });
      lastLeading = room.shrine;
    } else lastLeading = "";
  }
  const leading = room.shrine;
  const teams = room.teams ?? 2;
  const voters = (id: string) => room!.players.filter((p) => p.vote === id && p.connected && !p.bot);
  const fits = (id: string) => shrineById(id).maxGuilds >= teams;
  const marksFor = (id: string) => {
    const m: HTMLElement[] = [];
    for (const [on, cls, icon, text] of [[id === leading, "lead", "▲", " Leading"], [id === myVote, "mine", "✓", " Your vote"]] as const) {
      if (!on) continue;
      const k = el("span", `mark ${cls}`, icon);
      k.append(el("span", "", text));
      m.push(k);
    }
    return m;
  };
  const votesFor = (id: string) => {
    const v = voters(id);
    if (!v.length) return [];
    const dots = v.slice(0, 3).map((p) => {
      const i = el("i", "");
      i.style.setProperty("--pc", FLAME_COLORS[p.flame]);
      return i;
    });
    return [...dots, el("b", "", `${v.length} vote${v.length === 1 ? "" : "s"}`)];
  };
  document.querySelectorAll<HTMLButtonElement>(".mcard[data-id]").forEach((c) => {
    const id = c.dataset.id!;
    const ok = fits(id);
    const v = voters(id);
    c.classList.toggle("leading", id === leading);
    c.classList.toggle("unfit", !ok);
    c.setAttribute("aria-pressed", String(myVote === id));
    c.disabled = !ok;
    c.querySelector(".marks")!.replaceChildren(...marksFor(id));
    const vs = c.querySelector<HTMLElement>(".votes")!;
    vs.replaceChildren(...votesFor(id));
    vs.hidden = !v.length;
    vs.title = v.map((p) => p.name).join(", ");
    const why = c.querySelector<HTMLElement>(".why")!;
    why.textContent = ok ? "" : `Needs ${shrineById(id).maxGuilds} guilds`;
    why.hidden = ok;
    c.setAttribute(
      "aria-label",
      `${shrineById(id).name}: ${ok ? `${v.length} vote${v.length === 1 ? "" : "s"}` : `needs ${shrineById(id).maxGuilds} guilds`}${id === leading ? ", leading" : ""}${id === myVote ? ", your vote" : ""}`,
    );
  });
  // The line under the map's name, and the votes for maps that aren't in the lobby's row.
  const total = room.players.filter((p) => p.vote && p.connected && !p.bot && fits(p.vote)).length;
  const lead = voters(leading).length;
  $("vote-line").textContent = lead ? `Leading with ${lead} of ${total} vote${total === 1 ? "" : "s"}` : "The host's pick. No votes yet.";
  const also = [...feat, ...rest].filter((id) => id !== leading && voters(id).length).map((id) => `${shrineById(id).name}, ${voters(id).length} vote${voters(id).length === 1 ? "" : "s"}`);
  $("also-voted").textContent = also.length ? `Also voted: ${also.join("; ")}` : "";
  $("also-voted").hidden = !also.length;
  // Bring the leading map into view when the lead changes, so nobody has to hunt for it.
  if (leading !== lastLeading) {
    lastLeading = leading;
    const row = $("featured");
    const card = row.querySelector<HTMLElement>(`.mcard[data-id="${leading}"]`);
    if (card) row.scrollTo({ left: Math.max(0, card.offsetLeft - 12), behavior: "smooth" });
  }
  rowEnds();
  $("maps-mine").textContent = myVote ? `Your vote is ${shrineById(myVote).name}. Tap another map to change it.` : "Tap a map to vote for it.";
  // Phones show the leading map alone, with a button that opens the sheet.
  const hero = $("hero");
  if (hero.dataset.id !== leading || !hero.children.length) {
    hero.dataset.id = leading;
    const img = el("img", "pic");
    img.alt = "";
    img.src = `previews/${leading}.webp`;
    const go = el("button", "done", "Vote on map");
    go.type = "button";
    go.onclick = () => $<HTMLDialogElement>("maps-dlg").showModal();
    const info = el("span", "info");
    info.append(el("strong", "", shrineById(leading).name), el("span", "line", ""));
    hero.replaceChildren(img, el("span", "shade"), el("span", "marks"), el("span", "votes"), info, go);
  }
  hero.querySelector(".marks")!.replaceChildren(...marksFor(leading));
  hero.querySelector(".votes")!.replaceChildren(...votesFor(leading));
  hero.querySelector<HTMLElement>(".votes")!.hidden = !lead;
  hero.querySelector(".line")!.textContent = $("match-summary").textContent;
}
let lastLeading = "";
/** The match type the map cards were last laid out for ("" before the first time). */
let mapsFor = "";
/** The row's arrows and edge fades show only on the sides that have more to scroll to. */
function rowEnds() {
  const row = $("featured");
  const more = row.scrollWidth - row.clientWidth;
  $("row-prev").hidden = row.scrollLeft < 8;
  $("row-next").hidden = row.scrollLeft > more - 8;
  row.classList.toggle("more-left", row.scrollLeft >= 8);
  row.classList.toggle("more-right", row.scrollLeft <= more - 8);
}
$("featured").addEventListener("scroll", rowEnds, { passive: true });
addEventListener("resize", rowEnds);
for (const [id, dir] of [["row-prev", -1], ["row-next", 1]] as const)
  $(id).onclick = () => $("featured").scrollBy({ left: dir * $("featured").clientWidth * 0.8, behavior: "smooth" });
$("maps-open").onclick = () => $<HTMLDialogElement>("maps-dlg").showModal();
// Done sits at the top of the sheet, away from the start button that lies under the sheet's foot:
// a second click after the sheet shuts must not land on "Light the shrine".
$("maps-done").onclick = () => $<HTMLDialogElement>("maps-dlg").close();
// A click on the dimmed backdrop (the dialog itself, outside its inner box) closes the sheet.
$("maps-dlg").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) $<HTMLDialogElement>("maps-dlg").close();
});
document.querySelectorAll<HTMLButtonElement>(".maps-filter button").forEach((b) => {
  b.onclick = () => {
    $("maps-dlg").dataset.f = b.dataset.f!;
    document.querySelectorAll(".maps-filter button").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
  };
});

/**
 * The line under the HUD: the rules, big, during the countdown and the first seconds of a round;
 * in Bonfire, then, what the bonfire is doing (who holds it, when it pulses, when it moves).
 */
function renderMatchNote(mode: MatchMode | undefined, s: GameSnapshot | null) {
  const el = $("match-note");
  if (!room || !mode || (room.phase !== "loading" && room.phase !== "countdown" && room.phase !== "playing")) return void (el.hidden = true);
  const secs = (ticks: number) => Math.max(0, Math.ceil((ticks * tickMs) / 1000));
  const early = room.phase !== "playing" || (s?.tick ?? 0) < 7;
  el.classList.toggle("rules", early);
  el.classList.remove("moving");
  if (early) {
    el.hidden = false;
    el.innerHTML = `<b>${matchCall(room.match)}</b><br>${modeHint(mode, room.shrine)}`;
    return;
  }
  const fire = s?.bonfire;
  if (mode !== "bonfire" || !fire) return void (el.hidden = true);
  el.hidden = false;
  if (fire.state === "moving") {
    el.classList.add("moving");
    el.textContent = "The bonfire is moving. Follow it!";
    return;
  }
  const held = fire.held;
  const top = Math.max(...held);
  const leaders = held.flatMap((h, g) => (h === top ? [g] : []));
  const pulse = `pulse in ${secs(fire.pulseIn || 5)}s`;
  const soon = fire.moveIn <= 8 ? ` · moves in ${secs(fire.moveIn)}s` : "";
  const name = (g: number) => `<b style="color:${GUILD_COLORS[g]}">${GUILD_NAMES[g]}</b>`;
  const tally = held.slice(0, room.teams).join("–");
  el.innerHTML =
    top === 0
      ? `Pull your wisps into the bonfire · ${pulse}${soon}`
      : leaders.length > 1
        ? `Tied in the bonfire ${tally}: nobody scores · ${pulse}${soon}`
        : `${name(leaders[0]!)} holds the bonfire ${tally} · +${top} in ${secs(fire.pulseIn || 5)}s${soon}`;
}

/** One short line under the match type, saying how a round is won. */
const MODE_HINTS: Record<MatchMode, string> = {
  timed: "Bank the most wisps before the clock runs out.",
  score: "First guild to the target wins.",
  bonfire: "The brazier doesn't score. Every 3 s, the guild with the most wisps inside the ring of fire scores that many. The ring moves every 20 s.",
  lastlight: "Your guild's flame burns down. Bank wisps to feed it. Go dark and you're out.",
  harvest: "Bank wisps at any brazier out in the dark. The centre pays double and the moving Harvest Cart triple. Most points when time runs out wins.",
};

/** The hint for a match type on a given map: Lighthouse Point plays Dark Harvest without a centre or a cart. */
function modeHint(mode: MatchMode, shrine?: string): string {
  if (mode === "harvest" && shrine && shrineById(shrine).gimmicks.harvest?.isles)
    return "Bank wisps at an island's brazier to take hold of it. When the Ferry docks there, the guild holding the island scores its value. Get around by teleporter or ride the Ferry. The lighthouse beam knocks out masks, and nightshades guard the golden wisps on the lighthouse island. Highest score when time runs out wins.";
  return MODE_HINTS[mode];
}

/** The summary above the start button: just the match type and its length or target, said as a challenge. */
function matchCall(m: { mode: MatchMode; seconds: number; target: number }) {
  switch (m.mode) {
    case "timed": return `Outscore every guild in ${fmtTime(m.seconds)}`;
    case "score": return `First guild to ${m.target} wins`;
    case "bonfire": return `Hold the bonfire for ${fmtTime(m.seconds)}`;
    case "lastlight": return "Last flame burning wins";
    case "harvest": return `Bring in the biggest harvest in ${fmtTime(m.seconds)}`;
  }
}

function renderResults() {
  if (!room?.lastScores) return;
  const scores = room.lastScores;
  const mine = room.players.find((p) => p.id === me)?.guild;
  const top = Math.max(...scores);
  const leaders = scores.flatMap((s, g) => (s === top ? [g] : []));
  const mode = room.match?.mode;
  const winner = mode === "lastlight" ? (room.lastWinner ?? null) : leaders.length === 1 ? leaders[0]! : null;
  const won = (g: number) =>
    mode === "score" && scores[g]! >= room!.match.target ? `${GUILD_NAMES[g]} reaches ${room!.match.target} first`
    : mode === "lastlight" ? `${GUILD_NAMES[g]} is the last light`
    : mode === "bonfire" ? `${GUILD_NAMES[g]} rules the bonfire`
    : `${GUILD_NAMES[g]} wins`;
  $("result-title").textContent =
    winner === null
      ? mode === "lastlight" ? "Every flame went out together" : scores.length === 2 ? "A tie at the brazier" : `A tie: ${leaders.map((g) => GUILD_NAMES[g]).join(" and ")}`
      : won(winner) +
        (practice ? "" : mine === winner ? " — well lit!" : "");
  $("result-score").innerHTML = scores
    .map((s, g) => `<span class="rite-side${winner === g ? " won" : ""}" style="--g:${GUILD_COLORS[g]}"><b>${s}</b><small>${GUILD_NAMES[g]}</small></span>`)
    .join('<span class="rite-sep">✦</span>');
  // The flame above the title burns in the winner's colour (pale gold for a tie).
  $("results").style.setProperty("--win", winner === null ? "#f6e7c8" : GUILD_COLORS[winner]!);
  $("again").hidden = room.host !== me;
}

const myWait = () => room?.players.find((p) => p.id === me)?.wait;

/** The map this page has finished loading for a round: its shrine, guild count and maze seed. */
let loadedMap = "";
const mapKey = (r: RoomView) => `${r.shrine}~${r.teams}~${r.seed ?? 0}`;

/**
 * The loading screen: the map's picture, the rules, and every player with what they're still doing. The round
 * starts by itself when nobody is loading or pending.
 */
let musterFor = "";
let musterOut: ReturnType<typeof setTimeout> | undefined;
function renderMuster() {
  const box = $("muster");
  if (room?.phase !== "loading") {
    if (!musterFor) return;
    musterFor = "";
    // Into the round it fades; back out of the room it just goes.
    box.classList.add("out");
    musterOut = setTimeout(() => (box.hidden = true), room?.phase === "countdown" ? 500 : 0);
    return;
  }
  const r = room;
  const wait = myWait();
  // The room thinks this page is still loading, after a dropped connection: it isn't.
  if (wait === "loading" && loadedMap === mapKey(r)) link?.send({ t: "loaded" });
  if (!musterFor) {
    musterFor = mapKey(r);
    clearTimeout(musterOut);
    box.classList.remove("out");
    box.hidden = false;
    $("ms-bg").style.backgroundImage = `url("previews/${r.shrine}.webp")`;
    $("ms-title").textContent = shrineById(r.shrine).name;
    $("ms-call").textContent = matchCall(r.match);
    $("ms-hint").textContent = modeHint(r.match.mode, r.shrine);
    musterBar(0, "");
  }
  $("ms-guilds").replaceChildren(
    ...Array.from({ length: r.teams }, (_, g) => {
      const col = el("section", "ms-guild");
      col.style.setProperty("--g", GUILD_COLORS[g]!);
      const list = el("ul", "");
      const ps = r.players.filter((p) => p.guild === g);
      for (const p of ps) {
        if (p.bot) continue;
        const state = p.connected ? (p.wait ?? "ready") : "away";
        const li = el("li", state);
        li.style.setProperty("--fc", FLAME_COLORS[p.flame]);
        li.append(el("i", "dot"), el("span", "who", p.name + (p.id === me ? " (you)" : "")), el("span", "state", WAIT_WORDS[state]));
        list.append(li);
      }
      const bots = ps.filter((p) => p.bot).length;
      if (bots) list.append(el("li", "bots", `${bots} bot${bots > 1 ? "s" : ""}`));
      col.append(el("h3", "", GUILD_NAMES[g]), list);
      return col;
    }),
  );
  $("ms-load").hidden = wait !== "loading";
  const btn = $<HTMLButtonElement>("ms-ready");
  const was = btn.hidden;
  btn.hidden = !r.readyCheck || wait === "loading";
  btn.textContent = wait === "ready" ? "Cancel ready" : "Ready";
  btn.classList.toggle("on", wait === "ready");
  if (was && !btn.hidden && !document.body.classList.contains("touch")) btn.focus({ preventScroll: true });
  const others = othersWaited(r.players, me);
  $("ms-status").textContent = waitingLine(wait, others);
  const force = $("ms-force");
  force.hidden = !others.length || !(r.host === me ? r.startAnyway : r.startAnyway === "anyone" && wait === "ready");
  force.textContent = startLabel(others);
}
const WAIT_WORDS = { loading: "Loading", pending: "Pending", ready: "Ready", away: "Disconnected" } as const;

function musterBar(frac: number, text: string) {
  $("ms-fill").style.width = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
  $("ms-count").textContent = text;
}

function renderHud() {
  if (!room) return;
  const s = snap;
  for (let g = 0; g < 4; g++) {
    const el = $(`score-${g}`);
    el.hidden = g >= room.teams;
    const flame = s?.flames?.[g];
    if (room.match?.mode === "lastlight") {
      const f = flame ?? LAST_LIGHT.full;
      el.textContent = f > 0 ? `🔥${Math.ceil((f * tickMs) / 1000)}s` : "out";
      el.classList.toggle("out", f <= 0);
      el.title = "Flame left";
    } else {
      el.textContent = String(s?.scores[g] ?? 0);
      el.classList.remove("out");
      el.title = "";
    }
  }
  const m = room.match;
  const total = m?.mode === "timed" || m?.mode === "bonfire" || m?.mode === "harvest" ? Math.round((m.seconds * 1000) / TICK_MS) : ROUND_TICKS;
  const fire = s?.bonfire;
  const fireNote = "";
  renderMatchNote(m?.mode, s);
  const left = s ? total - s.tick : total;
  const tide = shrineFor(room.shrine, room.teams, room.seed).gimmicks.tide;
  const bars = shrineFor(room.shrine, room.teams, room.seed).gimmicks.sandbars;
  const tideNote = bars && s && room.phase === "playing" ? ` · ${sandbarsFlooded(s.tick, bars) ? "high" : "low"} tide ${Math.ceil((tideTurnsIn(s.tick, bars) * tickMs) / 1000)}s` : tide && s && room.phase === "playing" ? ` · tide ${tideIn(s.tick + 1, tide) ? "in" : "out"} (${tide - ((s.tick + 1) % tide)})` : "";
  // The lit circle: how many stones are lit, or how long the rush has left.
  const circle = room.phase === "playing" ? s?.circle : undefined;
  const circleNote = !circle ? "" : circle.rush ? ` · Rush! ${Math.max(1, Math.round((circle.rush * tickMs) / 1000))}` : ` · Stones ${circle.lit}/8`;
  $("ticks").textContent =
    room.phase === "loading"
      ? ""
      : room.phase === "countdown"
      ? `Starts in ${room.countdown}`
      : m?.mode === "score"
        ? `First to ${m.target} · ${fmtTime(((s?.tick ?? 0) * tickMs) / 1000)}${tideNote}${circleNote}`
        : m?.mode === "lastlight"
          ? `Last light · ${fmtTime(((s?.tick ?? 0) * tickMs) / 1000)}${tideNote}${circleNote}`
          : `${fmtTime((left * tickMs) / 1000)}${fireNote}${tideNote}${circleNote}`;
  const p = s?.players.find((q) => q.id === me);
  $("mode").textContent = p?.mode === "push" ? "Push" : "Pull";
  $("mode").classList.toggle("push", p?.mode === "push");
  $("run").textContent = $("run2").textContent = p?.run === false ? "Walk" : "Run";
  $("run2").classList.toggle("walking", p?.run === false);
  const staff = $("staff");
  staff.textContent = p?.mode === "push" ? "Push" : "Pull";
  staff.classList.toggle("push", p?.mode === "push");
  $("mode").textContent = p?.mode === "push" ? "→ Pull" : "→ Push";
  if (!document.body.classList.contains("touch")) $("mode").textContent = p?.mode === "push" ? "Push" : "Pull";
  // Energy for rival orbs: a ring round the staff button that drains and refills; hidden when full.
  const energy = p?.energy ?? FOE_ENERGY.full;
  for (const b of [$("mode"), staff]) {
    b.style.setProperty("--e", String(energy / FOE_ENERGY.full));
    b.classList.toggle("spent", energy < FOE_ENERGY.full);
    b.classList.toggle("drained", energy < FOE_ENERGY.cost);
    // Refused a rival orb for want of energy: the ring flashes red and the button shakes.
    if (p?.tired && s && b.dataset.tired !== String(s.tick)) {
      b.dataset.tired = String(s.tick);
      b.classList.remove("refused");
      void b.offsetWidth;
      b.classList.add("refused");
    }
  }
  renderPowerHud(p);
}

// ------------------------------------------------------------------ power-ups

/** The item being aimed (it needs a spot on the map), if any. */
let aim: Aim | null = null;

const secs = (ticks: number) => `${Math.ceil((ticks * tickMs) / 1000)}s`;

/** The use buttons, one per inventory slot, and their keys. */
const USE_BUTTONS = ["use", "use2"] as const;
const USE_KEYS = ["E", "F"] as const;

function renderPowerHud(p: GameSnapshot["players"][number] | undefined) {
  const on = !!room?.powerups;
  $("effects").hidden = !on;
  const items = p?.items ?? [null];
  if (aim && items[aim.slot]?.kind !== aim.kind) aim = null;
  const touch = document.body.classList.contains("touch");
  $("use").parentElement!.classList.toggle("two", on && items.length > 1);
  USE_BUTTONS.forEach((id, k) => {
    const btn = $(id);
    btn.hidden = !on || k >= items.length;
    if (btn.hidden) return;
    const item = items[k] ?? null;
    const key = touch ? "" : USE_KEYS[k]!;
    // Icon, hotkey and time left; the name is in the tooltip and the accessible label. A ring
    // around the button empties as the item's time runs out.
    const s = item ? Math.ceil((item.left * tickMs) / 1000) : 0;
    const name = item ? POWER_NAMES[item.kind] : "";
    btn.setAttribute("aria-label", item ? `${item.active ? "End " : "Use "}${name}, ${s} seconds left${key ? `. Key ${key}` : ""}` : "No item");
    btn.title = item ? `${item.active ? "End " : ""}${name}` : "No item: walk onto a token to pick one up";
    btn.classList.toggle("active", !!item?.active);
    btn.classList.toggle("low", !!item && s <= 5);
    // Two slots: a moment's wait after each use before the other can go.
    btn.classList.toggle("wait", !!item && !item.active && !!p?.wait);
    btn.style.setProperty("--left", String(item ? Math.max(0, Math.min(1, item.left / POWER.hold)) : 0));
    const slot = btn.querySelector<HTMLElement>(".slot")!;
    if (slot.dataset.kind !== (item?.kind ?? "")) {
      slot.dataset.kind = item?.kind ?? "";
      slot.replaceChildren(...(item ? [powerIcon(item.kind)] : []));
    }
    btn.querySelector(".secs")!.textContent = item ? `${s}` : "";
    const kbd = btn.querySelector<HTMLElement>(".key")!;
    kbd.textContent = USE_KEYS[k]!;
    kbd.hidden = !key || !item;
    btn.classList.toggle("empty", !item);
    btn.classList.toggle("aiming", aim?.slot === k);
    btn.style.setProperty("--item", item ? POWER_COLORS[item.kind] : "#ffffff44");
  });
  const fx: string[] = [];
  if (p?.double) fx.push(`Double Pull ${secs(p.double)}: pick a second wisp`);
  if (p?.mud) fx.push(`Muddied, no running ${secs(p.mud)}`);
  if (p?.reach) fx.push(`Moonbeam ${secs(p.reach)}: twice the reach`);
  if (p?.speed) fx.push(`Tailwind ${secs(p.speed)}: running faster`);
  if (p?.chain) fx.push(`Static Chain ${secs(p.chain)}`);
  if (p?.inertia) fx.push(`Inertia ${secs(p.inertia)}`);
  const myBugs = (snap?.power?.bugs ?? []).filter((b) => b.guild === p?.guild).length;
  if (myBugs) fx.push(`${myBugs} lantern bug${myBugs > 1 ? "s" : ""} fetching`);
  if (p?.solar) fx.push(`Solar ${secs(p.solar)}: touch your wisps (${p.solarLeft ?? 0} left)`);
  const dk = snap?.power?.dark;
  if (dk) fx.push(dk.in > 0 ? `Darkness falls in ${secs(dk.in)}` : `Dark for ${secs(dk.left)}`);
  if (p?.warmth !== undefined && p.warmth < 100) fx.push(`Warmth ${p.warmth}%: find light`);
  for (const e of snap?.power?.eyes ?? []) {
    if (e.wake > 0) fx.push(`${GUILD_NAMES[e.guild]}'s offspring wakes in ${secs(e.wake)}`);
    else if (e.warn !== null && snap?.power && mineInCone(e)) fx.push(`You're in the offspring's eye: get out of its cone! ${secs(e.warnLeft)}`);
  }
  for (const v of snap?.power?.waves ?? []) if (v.carry.length) fx.push(`${GUILD_NAMES[v.guild]}'s Wave is carrying ${v.carry.length} orb${v.carry.length > 1 ? "s" : ""}`);
  if (aim) fx.push(`${aim.kind === "fetch" ? `Pick a spot within ${POWER.fetchReach} tiles: the bugs bring two of your wisps there.` : POWER_BLURBS[aim.kind]} Esc to cancel`);
  $("effects").textContent = fx.join(" · ");
}

/** Use the item in a slot: straight away, or start aiming it if it needs a spot or a lamplighter. */
function useItem(slot = 0) {
  const p = snap?.players.find((q) => q.id === me);
  const item = p?.items?.[slot];
  if (!item) return;
  // Dark Harvest: a mask has no hands for it. The item is kept for when the mask comes off, and says so.
  if (p?.hv && p.hv.role !== "gatherer") return void toast(`${POWER_NAMES[item.kind]} is kept for when your mask comes off`);
  if (aim) {
    // A second press on the same slot cancels the aim; the other slot's button switches to it.
    const same = aim.slot === slot;
    aim = null;
    if (same) return renderHud();
  }
  if (powerTarget(item.kind, !!(snap?.bonfire || snap?.harvest)) && !item.active) {
    aim = { kind: item.kind, slot, hover: null };
    return renderHud();
  }
  act({ use: slotUse(slot, {}) });
}

/** A use message for a slot (the first slot is left out, as before two slots). */
const slotUse = (slot: number, use: UseItem): UseItem => (slot ? { ...use, slot } : use);

/** Am I inside this offspring's cone right now? */
function mineInCone(e: { x: number; y: number; face: number }) {
  const p = snap?.players.find((q) => q.id === me);
  if (!p) return false;
  const dx = p.x - e.x, dy = p.y - e.y;
  if (Math.hypot(dx, dy) > POWER.eyeSight + 0.5) return false;
  const a = Math.atan2(dy, dx) - e.face;
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= POWER.eyeCone / 2;
}

/** The lamplighter nearest a point on the map, within reach of you (for Inertia). */
function aimPlayer(x: number, y: number, mine: { x: number; y: number }): number | null {
  let best: { id: number; d: number } | null = null;
  for (const q of snap?.players ?? []) {
    if (Math.max(Math.abs(q.x - mine.x), Math.abs(q.y - mine.y)) > POWER.inertiaReach) continue;
    const d = Math.hypot(q.x + 0.5 - x, q.y + 0.5 - y);
    if (d <= 1.6 && (!best || d < best.d)) best = { id: q.id, d };
  }
  return best?.id ?? null;
}

/** Tell everyone when a token appears. */
function noteTokens(was: GameSnapshot | null, now: GameSnapshot) {
  const seen = new Set(was?.power?.tokens.map((t) => t.id) ?? []);
  // A map's own power-ups (Thornwood's grove Solar Jumps and its Tailwinds) aren't announced: they just show up.
  const fresh = (now.power?.tokens ?? []).filter((t) => !seen.has(t.id) && t.kind !== "speed" && t.until < 1e8);
  // A multicast drops several at once: one toast names them all.
  if (fresh.length === 1) toast(`${/^[AEIOU]/.test(POWER_NAMES[fresh[0]!.kind]) ? "An" : "A"} ${POWER_NAMES[fresh[0]!.kind]} power-up appeared`, fresh[0]!.kind);
  else if (fresh.length > 1) toast(`${fresh.length} power-ups appeared: ${fresh.map((t) => POWER_NAMES[t.kind]).join(", ")}`, fresh[0]!.kind);
}

const fmtTime = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

function bankFlash(g: Guild) {
  const el = $(`score-${g}`);
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
}

let toastTimer = 0;
/** A power-up's icon, drawn from its token model. */
function powerIcon(kind: PowerKind) {
  const img = document.createElement("img");
  img.className = "picon";
  img.src = `icons/powerups/${kind}.png`;
  img.alt = "";
  return img;
}

/** A white flash over the whole screen, fading out (Dark Harvest: your mask put out). */
function putOutFlash() {
  const el = document.createElement("div");
  el.className = "put-out-flash";
  document.body.appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}

function toast(msg: string, icon?: PowerKind) {
  const t = $("toast");
  t.replaceChildren(...(icon ? [powerIcon(icon)] : []), document.createTextNode(msg));
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 3500);
}

// ------------------------------------------------------------------ input

const canvas = $<HTMLCanvasElement>("board");
const overlay = $<HTMLCanvasElement>("overlay");
const g = overlay.getContext("2d")!;
const cam = new Camera();
let world: World | null = null;
let hoverWisp: number | null = null;
let minimapRect = { x: 0, y: 0, w: 0, h: 0 };

// ---- Dark Harvest: what a tap means in each role, and the role's buttons.
let hvAim: "gaze" | "jump" | "dash" | null = null;
/**
 * The mask picker. Pressing Mask asks to step inside the arch, and the picker opens at once: `tentAsked` is
 * when, until the room says I am in (or a moment passes and it hasn't). Picking a mask or stepping out shuts
 * it at once too: `tentDone`, until the room has caught up.
 */
let tentAsked = 0;
let tentDone = false;
/** When a mask was picked from it, until the room has taken me through the arch (or a moment passes and it hasn't). */
let wearAsked = 0;
/** The mask the picker has in hand, and the last one I wore: that is the one it opens on. */
let pickKind: MaskKind = "standard";
let wornKind: MaskKind = "standard";
let pickKey = "";
/** The four masks as the arch offers them: a name, and what it does. */
const MASK_NAMES: Record<MaskKind, { name: string; tip: string }> = {
  standard: { name: "Leaper", tip: `A wide gaze that sends rivals home and eats their wisps. Jumps up to ${HARVEST.jump} tiles.` },
  fist: { name: "Fist", tip: `Slow. Grabs any rival it touches, and dashes ${HARVEST.fistDash} tiles after a wind-up. Its gaze is slower and reaches farther.` },
  needle: { name: "Needle eye", tip: "Half as fast again as a runner. A quick gaze down a line one tile wide. That gaze doesn't eat wisps." },
  cage: { name: "Cage", tip: `Slow, and unseen while you hold its catch, though rivals nearby hear it. The longer you hold, the wider it comes down, from ${HARVEST.cageTap} to ${MASK.cage.len} tiles. Let go and it shows, then comes down on everyone and every wisp there.` },
};
/** A mask in three numbers, for telling them apart at a glance: its pace, how far its gaze reaches and in what shape, and how long that takes to charge. */
function maskStats(kind: MaskKind): [string, string][] {
  const k = MASK[kind];
  const s = (ticks: number) => ((ticks * TICK_MS) / 1000).toFixed(1).replace(/\.0$/, "");
  // (The cage's catch is held: from a tap to a full hold.)
  const cage = kind === "cage";
  return [
    ["Pace", k.run >= 3 ? "Fast" : k.run === 2 ? "Runs" : k.run > 1 ? "Brisk" : "Slow"],
    ["Gaze", `${cage ? `${HARVEST.cageTap} to ${k.len}` : k.len} tiles, ${k.gaze === "round" ? "all round" : k.gaze === "line" ? "a thin line" : "a wide cone"}`],
    ["Charge", cage ? `${s(k.charge)} to ${s(k.charge + HARVEST.cageHold)}s` : `${s(k.charge)}s`],
  ];
}
let hvSpot: { x: number; y: number } | null = null;
let hvHover = { x: -1, y: -1, at: 0 };
/** Where my gaze was last aimed, and when: a mouse steers it by moving. */
let hvSteer = { x: -1, y: -1, at: 0 };
let hvRole = "";
/** The last tick whose stolen points I was told of. */
let hvStolenTick = -1;
let hvScale = 0;
let hvZoomed = false;
/** Lighthouse Point, picking an island: where the mouse is over the map, the island a finger has tapped, and the one asked for (and when). */
let hvMouse: { x: number; y: number } | null = null;
let isleTapped: number | null = null;
let isleAsked: { isle: number; at: number } | null = null;
/** The island lit up under the pointer, and how brightly: it fades in, and out again once it is left. */
const isleGlow = new Map<number, number>();
/** The view moving in on the island picked: where from, where to, since when, and where it last left the camera. */
let isleZoom: { from: View; to: View; at: number; last: View | null } | null = null;
type View = { cx: number; cy: number; scale: number };
const ISLE_ZOOM_MS = 650;

/** The round's shrine while I am picking an island on Lighthouse Point, or null. */
function islePicking() {
  const h = hvMine()?.hv;
  if (!room || h?.role !== "choosing" || h.quarter !== undefined) return null;
  const shrine = shrineFor(room.shrine, room.teams, room.seed);
  return shrine.gimmicks.harvest?.isles ? shrine : null;
}

/** The island my next click would pick: the one asked for already, else the one tapped (touch) or under the mouse. */
function isleAimed(): number | null {
  const shrine = islePicking();
  if (!shrine) return null;
  if (isleAsked) return isleAsked.isle;
  if (document.body.classList.contains("touch")) return isleTapped;
  if (!hvMouse) return null;
  const tt = cam.toTile(hvMouse.x, hvMouse.y);
  return islePicked(shrine, Math.floor(tt.x), Math.floor(tt.y));
}

/** Pick an island, for good: the room is told, and the view moves in at once without waiting for its answer. */
function pickIsle(isle: number) {
  act({ hv: { k: "quarter", q: isle } });
  isleAsked = { isle, at: performance.now() };
  zoomToIsle(isle);
}

/** Move the view in until the whole island fills the screen, clear of the state chip above and the note and buttons below. */
function zoomToIsle(isle: number) {
  if (!room) return;
  const { x0, y0, x1, y1 } = isleShape(shrineFor(room.shrine, room.teams, room.seed), isle).box;
  const to = cam.viewOf({ x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 }, { top: Math.min(110, cam.h * 0.2), bottom: Math.min(120, cam.h * 0.22), side: Math.min(40, cam.w * 0.06) });
  cam.follow = false;
  isleZoom = { from: { cx: cam.cx, cy: cam.cy, scale: cam.scale }, to, at: performance.now(), last: null };
}

/** One frame of that move. Dragging, pinching or zooming the view yourself takes it over. */
function stepIsleZoom(now: number) {
  const z = isleZoom;
  if (!z) return;
  if (cam.follow || (z.last && (cam.cx !== z.last.cx || cam.cy !== z.last.cy || cam.scale !== z.last.scale))) return void (isleZoom = null);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const u = still ? 1 : Math.max(0, Math.min(1, (now - z.at) / ISLE_ZOOM_MS)), e = u * u * (3 - 2 * u);
  // Zooming by equal ratios, and sliding in step with it, so the island goes straight to its place without swinging wide.
  cam.scale = z.from.scale * Math.pow(z.to.scale / z.from.scale, e);
  const k = Math.abs(z.to.scale - z.from.scale) < 1e-6 ? e : (1 / z.from.scale - 1 / cam.scale) / (1 / z.from.scale - 1 / z.to.scale);
  cam.cx = z.from.cx + (z.to.cx - z.from.cx) * k;
  cam.cy = z.from.cy + (z.to.cy - z.from.cy) * k;
  if (u >= 1) isleZoom = null;
}

/** The island my next click would pick, lit up: its ground brightened and its shore drawn round. */
function drawIslePick(g: CanvasRenderingContext2D, now: number, dt: number) {
  const aimed = isleAimed();
  canvas.classList.toggle("picking", aimed !== null);
  if (aimed !== null && !isleGlow.has(aimed)) isleGlow.set(aimed, 0);
  if (!isleGlow.size || !room) return;
  const shrine = shrineFor(room.shrine, room.teams, room.seed);
  if (!shrine.gimmicks.harvest?.isles) return isleGlow.clear();
  for (const [isle, was] of isleGlow) {
    const a = Math.max(0, Math.min(1, was + (isle === aimed ? dt / 120 : -dt / 200)));
    if (a <= 0 && isle !== aimed) {
      isleGlow.delete(isle);
      continue;
    }
    isleGlow.set(isle, a);
    g.save();
    g.beginPath();
    for (const loop of isleShape(shrine, isle).loops) {
      loop.forEach((p, i) => {
        const s = cam.toScreen(p.x, p.y);
        if (i) g.lineTo(s.x, s.y);
        else g.moveTo(s.x, s.y);
      });
      g.closePath();
    }
    g.lineJoin = "round";
    g.globalAlpha = a;
    g.fillStyle = "rgba(243, 236, 255, 0.2)";
    g.fill("evenodd");
    g.strokeStyle = `rgba(190, 160, 255, ${0.38 + 0.12 * Math.sin(now / 260)})`;
    g.lineWidth = 9;
    g.stroke();
    g.strokeStyle = "#f3ecff";
    g.lineWidth = 2.5;
    g.stroke();
    g.restore();
  }
}

/** The dark quarter a tile is in (0 top, 1 right, 2 bottom, 3 left), PLAZA round the bonfire, or -1 on a light band. */
/**
 * Lighthouse Point, for a mask: the drowned road from where it stands. The ways it can dive from here (when it is by
 * an end), whether the beam is close, and whether it is at an end now.
 */
function hvRoad(quarter: number | undefined): { ways: { to: number; label: string; key: string; where: string }[]; coming: boolean; here: boolean } | null {
  const shrine = room ? shrineFor(room.shrine, room.teams, room.seed) : undefined, plan = shrine?.gimmicks.harvest, me = hvMine();
  if (!shrine || !plan?.isles || quarter === undefined || !me || !snap) return null;
  const c = shrine.board.center, at = { x: Math.round(me.x), y: Math.round(me.y) };
  const here = quarterOf(plan, at.x - c.x, at.y - c.y);
  const ways: { to: number; label: string; key: string; where: string }[] = [];
  const options: [number, string, string, string][] = [
    [oppositeIsle(plan.isles, quarter), "Far shore", "X", "on the island across the water"],
    [PLAZA, "Lighthouse", "L", "on the lighthouse island"],
    [quarter, "Back", "B", "on your own island"],
  ];
  for (const [to, label, key, where] of options) {
    if (!roadGoes(shrine, quarter, here, to)) continue;
    const end = roadEnd(shrine, here, to);
    if (end && Math.max(Math.abs(end.x - at.x), Math.abs(end.y - at.y)) <= ROAD.reach) ways.push({ to, label, key, where });
  }
  // The beam within about 12 seconds of here.
  let coming = false;
  for (let t = 0; t <= 20 && !coming; t += 2) coming = inSweep(plan, at.x - c.x, at.y - c.y, snap.tick + t);
  return { ways, coming, here: ways.length > 0 };
}

function hvQuarterAt(x: number, y: number): number {
  const plan = room ? shrineFor(room.shrine, room.teams, room.seed).gimmicks.harvest : undefined;
  return plan && cam.board ? quarterOf(plan, x - Math.floor(cam.board.width / 2), y - Math.floor(cam.board.height / 2)) : -1;
}
let hvKey = "";
/** The hint that is only worth its space for the first moments of a state: which state it was shown for, and until when. */
let hvIdleKey = "", hvHintUntil = 0;
const HV_HINT_MS = 8000;
/** A defender's time: the most it has stood at since the last wisp kindled, so its bar starts full at each one. */
let hvDefMax = 0, hvDefSeen = 0;
/** The badge under the clock: which state I am in, and how long it lasts when it is timed. */
interface HvChip { name: string; sub?: string; face?: MaskKind; pips?: number; secs?: number; left?: number; tone?: "amber" | "red"; low?: boolean }
/**
 * One of the role's round buttons. `face` puts a mask's picture on it and `ico` a glyph; `badge` and `left` are
 * the seconds and the ring of anything timed, as on an item's button; `why` is what a greyed one says when pressed.
 */
interface HvBtn { k: string; label: string; ico?: keyof typeof HV_ICON; face?: MaskKind; skin?: string; strike?: boolean; key?: string; tip?: string; on?: boolean; off?: boolean; why?: string; badge?: string; left?: number; big?: boolean; tone?: "amber" }
/** The glyphs, drawn in strokes on a 24 by 24 field. */
const HV_ICON = {
  eye: '<path d="M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.7"/>',
  jump: '<path d="M4 18.5C5 10.5 10 6.5 16.5 7.5"/><path d="M12.6 4.2 16.8 7.5l-3.3 4"/><path d="M3 21.5h7" opacity=".55"/>',
  dash: '<path d="M9 12h11.5"/><path d="M16 7.5 20.5 12 16 16.5"/><path d="M3.5 8.5h4M2 12h4M3.5 15.5h4" opacity=".7"/>',
  cage: '<path d="M5 20.5V12a7 7 0 0 1 14 0v8.5"/><path d="M9.6 20.5V6.4M14.4 20.5V6.4M12 20.5V5"/><path d="M3.5 20.5h17"/>',
  // A lantern line: a post, the cable sagging off it, and a lamp on the cable.
  line: '<path d="M5 21V5.5"/><path d="M5 6.5C10 11 15 11.5 21 9"/><circle cx="13" cy="12.6" r="1.9"/>',
  land: '<path d="M12 3.5V15"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M5 20.5h14"/>',
  flames: '<path class="fill" d="M12.5 2C13 5.6 17.8 8 17.8 13.5A5.8 5.8 0 0 1 6.2 13.5C6.2 11.2 7.2 9.5 8.4 8C8.6 9.6 9.3 10.6 10.2 11.1C9.9 7.9 10.8 4.6 12.5 2Z"/>',
} as const;
const hvMine = () => (snap?.harvest ? snap.players.find((q) => q.id === me) : undefined);
/** Seconds left of a count the server gave in ticks, run down by the clock since that tick so each second lasts a second. */
const hvSecs = (ticks: number | undefined) => Math.max(ticks ? 1 : 0, Math.ceil(((ticks ?? 0) * TICK_MS - Math.min(TICK_MS, performance.now() - snapAt)) / 1000));

/** Dark Harvest: what just happened to me, said in words when the screen alone doesn't say it. */
/** Lighthouse Point: the Ferry's calls on this round's map (each island's dock and when it is due), worked out once a round. */
let hvCallsKey = "", hvCalls: ReturnType<typeof ferryRound> = [];
function ferryCalls(): ReturnType<typeof ferryRound> {
  if (!room) return [];
  const key = `${room.shrine}:${room.teams}:${room.seed}`;
  if (key !== hvCallsKey) {
    const shrine = shrineFor(room.shrine, room.teams, room.seed), isles = shrine.gimmicks.harvest?.isles;
    hvCallsKey = key;
    hvCalls = isles ? ferryRound(shrine.board.center, isles.dark.map((_, i) => dockOf(shrine, i)), isles.dark.map((_, i) => dockWay(shrine, i)), shrine.board) : [];
  }
  return hvCalls;
}

/**
 * Lighthouse Point: whoever is aboard the Ferry, and the wisps they brought, are drawn on it. (The room keeps them
 * at the last dock, where nothing reaches them.)
 */
let ferryWas: { x: number; y: number; tick: number } | null = null;
let ferryHead = 0;
function ferryRiders(now: GameSnapshot) {
  const f = now.harvest?.ferry;
  if (!f) return void (ferryWas = null);
  const from = ferryWas && ferryWas.tick === now.tick - 1 ? ferryWas : f;
  // Each rider has a place on the deck (four across, in rows along it), turned with the boat; cargo lies down its middle.
  if (Math.hypot(f.x - from.x, f.y - from.y) > 0.05) ferryHead = Math.atan2(f.y - from.y, f.x - from.x);
  // (At a dock it lies broadside to the pier, as it is drawn.)
  const berth = f.at >= 0 ? ferryCalls().find((k) => k.isle === f.at) : undefined;
  if (berth) ferryHead = ferryBerth(berth, ferryHead);
  const ux = Math.cos(ferryHead), uy = Math.sin(ferryHead), rows = Math.max(1, Math.floor((FERRY.size[0] - 2.5) / 1.2) + 1);
  const place = (i: number, across: number) => {
    const along = ((i % rows) - (rows - 1) / 2) * 1.2;
    return { x: ux * along - uy * across, y: uy * along + ux * across };
  };
  let n = 0;
  for (const p of now.players)
    if (p.hv?.role === "aboard") {
      // (Four columns, none down the middle: the ship's mast stands there.)
      const o = place(Math.floor(n / 4), [-0.5, 0.5, -1.35, 1.35][n % 4]!);
      n++;
      (p.px = from.x + o.x), (p.py = from.y + o.y), (p.x = f.x + o.x), (p.y = f.y + o.y);
    }
  let m = 0;
  for (const w of now.wisps)
    if (f.cargo.includes(w.id)) {
      const o = place(m++, 0.6);
      (w.px = from.x + o.x), (w.py = from.y + o.y), (w.x = f.x + o.x), (w.y = f.y + o.y);
    }
  ferryWas = { x: f.x, y: f.y, tick: now.tick };
}

/**
 * Lighthouse Point: a countdown over every dock in view (Ladi, 22 Dec), so anyone on an island can see how long until
 * the Ferry calls there. "Ferry 1:24" while it is away, amber for the last ten seconds; "Boarding 0:04" while it is
 * in, counting down to when it leaves. Minutes and seconds, in figures that don't shift as they change.
 */
function drawFerryTimers(g: CanvasRenderingContext2D, t: number) {
  const f = snap?.harvest?.ferry;
  if (!f || !snap) return;
  const secs = (ticks: number) => Math.max(0, Math.ceil(((ticks - t) * tickMs) / 1000));
  for (const call of ferryCalls()) {
    const at = cam.toScreen(call.dock.x + 0.5 + call.out.x * 1.5, call.dock.y + 0.5 + call.out.y * 1.5, 3.2);
    if (at.x < -80 || at.y < -30 || at.x > cam.w + 80 || at.y > cam.h + 30) continue;
    const here = f.at === call.isle;
    const due = here ? f.left : ((((call.at - snap.tick) % SWEEP.lap) + SWEEP.lap) % SWEEP.lap) || SWEEP.lap;
    const s = secs(due), soon = !here && s <= 10;
    const label = here ? "Boarding" : "Ferry", time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    g.save();
    g.font = "600 12px system-ui, sans-serif";
    const lw = g.measureText(label).width;
    g.font = "700 14px system-ui, sans-serif";
    // (Sized for the widest figures, so the plate keeps its width through the count.)
    const tw = g.measureText("0:00").width, w = lw + tw + 26, hgt = 24, x = Math.round(at.x - w / 2), y = Math.round(at.y - hgt / 2);
    g.beginPath();
    g.roundRect(x, y, w, hgt, 12);
    g.fillStyle = here ? "rgba(34, 58, 40, 0.9)" : "rgba(14, 12, 24, 0.82)";
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = here ? "#9be7a8" : soon ? "#ffc266" : "rgba(243, 238, 226, 0.45)";
    g.stroke();
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.font = "600 12px system-ui, sans-serif";
    g.fillStyle = "rgba(243, 238, 226, 0.8)";
    g.fillText(label, x + 10, y + hgt / 2 + 0.5);
    g.font = "700 14px system-ui, sans-serif";
    g.textAlign = "right";
    g.fillStyle = here ? "#c9f7d0" : soon ? "#ffc266" : "#f3eee2";
    g.fillText(time, x + w - 10, y + hgt / 2 + 0.5);
    g.restore();
  }
}

/**
 * Lighthouse Point, for a mask only: the way to the drowned road (Ladi, 23 Dec). Its nearest end glows while it is in
 * view; while it isn't, an arrow at the edge of the screen points to it.
 */
function drawRoadMark(g: CanvasRenderingContext2D, t: number, now: number) {
  const h = hvMine(), shrine = room ? shrineFor(room.shrine, room.teams, room.seed) : undefined, plan = shrine?.gimmicks.harvest;
  if (!shrine || !plan?.isles || !h || h.hv?.role !== "mask" || h.hv.dive || h.hv.quarter === undefined) return;
  const c = shrine.board.center, quarter = h.hv.quarter, x = h.px + (h.x - h.px) * t, y = h.py + (h.y - h.py) * t;
  const here = quarterOf(plan, Math.round(h.x) - c.x, Math.round(h.y) - c.y);
  let end: { x: number; y: number } | null = null, best = Infinity;
  for (const to of [quarter, oppositeIsle(plan.isles, quarter), PLAZA]) {
    const e = roadGoes(shrine, quarter, here, to) ? roadEnd(shrine, here, to) : null, d = e ? Math.hypot(e.x - x, e.y - y) : Infinity;
    if (d < best) (best = d), (end = e);
  }
  if (!end) return;
  const pulse = 0.5 + 0.5 * Math.sin(now / 350), tint = "143, 227, 255";
  // Clear of the scores and the badge above, and of the round buttons below. On a phone, clear of the mini-map, the
  // stick and the thumb buttons too: they take the lower corners upright, and both sides when it is held sideways.
  const phone = cam.compact, sideways = cam.h < 480 && cam.w > cam.h;
  const side = sideways ? Math.min(230, cam.w * 0.3) : 34, top = sideways ? 110 : phone ? 220 : 130, foot = sideways ? 110 : phone ? 215 : 130;
  const at = cam.toScreen(end.x + 0.5, end.y + 0.5);
  // (Far off to the south it can lie behind the camera, where a spot on the screen means nothing.)
  const near = Math.abs(end.x + 0.5 - cam.cx) * cam.scale < cam.w && Math.abs(end.y + 0.5 - cam.cy) * cam.scale < cam.h;
  g.save();
  if (near && at.x > 0 && at.x < cam.w && at.y > 50 && at.y < cam.h - 20) {
    const r = cam.scale * 1.45;
    g.translate(at.x, at.y);
    g.scale(1, 0.8);
    const glow = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.5);
    glow.addColorStop(0, `rgba(${tint}, ${0.1 + pulse * 0.1})`);
    glow.addColorStop(0.55, `rgba(${tint}, ${0.3 + pulse * 0.2})`);
    glow.addColorStop(1, `rgba(${tint}, 0)`);
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    g.fill();
  } else {
    // Out from the middle of the screen toward it, as far as the edge.
    const dx = end.x + 0.5 - cam.cx, dy = end.y + 0.5 - cam.cy, mx = cam.w / 2, my = cam.h / 2;
    const k = Math.min(dx ? (mx - side) / Math.abs(dx) : Infinity, dy ? (dy < 0 ? my - top : my - foot) / Math.abs(dy) : Infinity);
    const px = mx + dx * k, py = my + dy * k;
    g.translate(px, py);
    g.fillStyle = "rgba(14, 12, 24, 0.82)";
    g.strokeStyle = `rgba(${tint}, ${0.6 + pulse * 0.4})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 20, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Its name, on whichever side has room.
    const left = px > mx;
    g.font = "600 12px system-ui, sans-serif";
    g.textBaseline = "middle";
    g.textAlign = left ? "right" : "left";
    g.lineWidth = 4;
    g.lineJoin = "round";
    g.strokeStyle = "rgba(14, 12, 24, 0.85)";
    g.strokeText("Drowned road", left ? -28 : 28, 0);
    g.fillStyle = "#f3eee2";
    g.fillText("Drowned road", left ? -28 : 28, 0);
    g.rotate(Math.atan2(dy, dx));
    g.fillStyle = `rgb(${tint})`;
    g.beginPath();
    g.moveTo(14, 0);
    g.lineTo(-10, -7);
    g.lineTo(-5, 0);
    g.lineTo(-10, 7);
    g.closePath();
    g.fill();
  }
  g.restore();
}

let shadeTold = 0;
function harvestNews(was: GameSnapshot | null, now: GameSnapshot) {
  if (!was?.harvest || !now.harvest) return;
  const a = was.players.find((p) => p.id === me), b = now.players.find((p) => p.id === me);
  // Lighthouse Point: the Ferry has paid my guild for an island, or a nightshade has struck me.
  for (const k of now.harvest.ferry?.paid ?? []) if (b && k.guild === b.guild) toast(`Ferry payout: +${k.points}`);
  if (b?.hurt?.by === "shade" && b.hurt.at === now.tick && performance.now() - shadeTold > 1500) {
    shadeTold = performance.now();
    toast(`A nightshade got you: −${SHADES.hit} points`);
  }
  if (!a?.hv || !b?.hv || a.hv.role !== "gatherer" || b.hv.role !== "gatherer") return;
  const hit = b.hurt?.by === "eye" && b.hurt.at === now.tick;
  // Sent home is a long way in one tick; a line or a stone is too, but nothing has hurt them.
  const far = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) > 6;
  if (hit && far) toast("A mask caught you. You are back home");
  else if (hit && a.hv.def && b.hv.def && (b.hv.flames ?? 0) < (a.hv.flames ?? 0)) toast(`A mask took a flame. ${b.hv.flames === 1 ? "One is left" : `${b.hv.flames} are left`}`);
  else if (a.hv.def && !b.hv.def && !hit) toast("Your defender's light has gone out");
}

/** A tap on the board in Dark Harvest. True when the role has used it. */
function harvestTap(sx: number, sy: number): boolean {
  const mine = hvMine(), h = mine?.hv;
  if (!mine || !h || !snap) return false;
  const tt = cam.toTile(sx, sy);
  const at = { x: Math.floor(tt.x), y: Math.floor(tt.y) };
  if (h.role === "choosing") {
    const q = hvQuarterAt(at.x, at.y), isles = islePicking();
    // Lighthouse Point: the island lit up is the one picked. A finger has no hover, so its first tap lights an island,
    // and a second on the same one (or the button) picks it: the islands are small on a phone, and the choice is final.
    if (isles) {
      if (isleAsked) return true;
      const isle = islePicked(isles, at.x, at.y);
      if (isle === null) toast("Pick one of the dark islands");
      else if (document.body.classList.contains("touch") && isle !== isleTapped) isleTapped = isle;
      else pickIsle(isle);
      return true;
    }
    // The view is still moving in: the ground under the pointer isn't yet where it will be.
    if (isleZoom) return true;
    // First the quarter, which is final. Nothing new is shown until it is chosen.
    if (h.quarter === undefined) {
      // A tap in the plaza picks the quarter on that side of it.
      if (q >= 0) act({ hv: { k: "quarter", q: q === PLAZA ? quarterFacing(at.x - Math.floor(cam.board!.width / 2), at.y - Math.floor(cam.board!.height / 2), room ? shrineFor(room.shrine, room.teams, room.seed).gimmicks.harvest : undefined) : q } });
      else toast("Pick one of the four dark quarters");
      return true;
    }
    if (q !== h.quarter && q !== PLAZA) {
      toast(h.quarter >= ISLE0 ? "You chose this island. Pick a spot on it, or on the lighthouse island" : "You chose this quarter. Pick a spot inside it, or in the plaza");
      return true;
    }
    // A mouse looks by hovering, so a click lands. A finger looks by tapping, and the button lands.
    if (document.body.classList.contains("touch")) {
      hvSpot = at;
      act({ hv: { k: "hover", ...at } });
    } else act({ hv: { k: "land", ...at } });
    return true;
  }
  if (h.role === "landing" || h.role === "down") return true;
  if (h.role === "mask") {
    // A gaze under way is locked in: a tap can't walk you out of it by accident. The wide gaze's tap turns it;
    // only G, S or the Stop button calls it off.
    if (h.charge !== undefined) {
      hvAim = null;
      if (MASK[h.kind ?? "standard"].gaze === "cone") {
        act({ hv: { k: "gaze", ...at } });
        hvSteer = { ...at, at: performance.now() };
      } else toast(`Your ${h.kind === "cage" ? "catch" : "gaze"} is locked in. ${document.body.classList.contains("touch") ? "Tap Stop" : "Press S"} to cancel`);
      return true;
    }
    if (hvAim === "gaze" || hvAim === "jump" || hvAim === "dash") {
      act({ hv: { k: hvAim, ...at } });
      hvAim = null;
      hvSteer = { ...at, at: performance.now() };
      return true;
    }
    const t = targetAt(sx, sy);
    const w = t?.wisp != null ? snap.wisps.find((q) => q.id === t.wisp) : undefined;
    // A rival wisp: the masks that can eat one from beside it go and do so. The others just walk there.
    if (w && w.guild !== mine.guild && MASK[h.kind ?? "standard"].beside) act({ hv: { k: "eat", wisp: w.id } });
    else act({ action: { kind: "walk", to: at } });
    return true;
  }
  if (h.def) {
    const foe = snap.players.find((q) => q.guild !== mine.guild && q.hv?.role === "mask" && Math.hypot(q.x + 0.5 - tt.x, q.y + 0.5 - tt.y) <= 1.3);
    if (foe) {
      act({ hv: { k: "strike", id: foe.id } });
      toast("Get behind it to put it out");
      return true;
    }
  }
  return false;
}

/** The role's buttons and note, redrawn only when what they say changes. */
function renderHarvest() {
  const bar = $("hv-bar"), note = $("hv-note");
  const mine = hvMine(), h = mine?.hv;
  canvas.classList.toggle("masked", h?.role === "mask");
  // No staff without a lamplighter's hands: from the arch until the mask is off, the staff's buttons stand
  // down. Run stands down too, except for the standard mask, the one that goes at a lamplighter's pace.
  const live = !!mine && !!h && !!snap?.harvest && room?.phase === "playing";
  const noStaff = live && h!.role !== "gatherer";
  document.body.classList.toggle("hv-nostaff", noStaff);
  document.body.classList.toggle("hv-norun", noStaff && !(h!.role === "mask" && (h!.kind ?? "standard") === "standard"));
  // Nor legs, through the arch and until the mask is down (or once it has been put out): the stick goes too.
  document.body.classList.toggle("hv-nowalk", noStaff && h!.role !== "mask");
  if (!mine || !h || !snap?.harvest || room?.phase !== "playing") {
    bar.hidden = note.hidden = true;
    $("hv-top").hidden = $("hv-state").hidden = true;
    document.body.classList.remove("hv-hint");
    document.body.style.removeProperty("--hv-note-h");
    hvKey = hvRole = hvIdleKey = "";
    isleTapped = isleAsked = isleZoom = null;
    hvDefMax = hvDefSeen = 0;
    hvAim = null;
    tentAsked = wearAsked = 0;
    tentDone = false;
    renderMaskPick(undefined);
    return;
  }
  // A gaze stole points (Ladi, 21 Dec): the mask that landed it and the one it landed on are told, once a tick.
  if (snap.tick !== hvStolenTick) {
    hvStolenTick = snap.tick;
    // (By the room's list: whoever was sent home is out of sight by now.)
    const name = (id: number) => room?.players.find((q) => q.id === id)?.name ?? snap!.players.find((q) => q.id === id)?.name;
    for (const k of snap.harvest.stolen ?? []) {
      if (k.by === me) toast(`Stole ${k.points} points${name(k.who) ? ` from ${name(k.who)}` : ""}`);
      else if (k.who === me) toast(`${name(k.by) ?? "A mask"} stole ${k.points} points from your guild`);
    }
  }
  if (h.kind && h.role !== "picking") wornKind = h.kind;
  if (h.role !== hvRole) {
    // Out of the arch again with no mask and no word from me: the time ran out in there.
    if (hvRole === "picking" && h.role === "gatherer" && !tentDone) toast("Time's up: you are back outside the arch");
    if (hvRole === "picking") tentDone = false;
    if (h.role === "picking") tentAsked = 0;
    // Choosing a landing: the view is yours to move. Landed, or sent home: it comes back to you.
    if (h.role === "choosing") {
      cam.follow = false;
      // The whole map, from above, to pick a quarter from.
      if (cam.board) {
        hvScale = cam.scale;
        cam.fitBoard(cam.board);
        cam.cx = cam.board.width / 2;
        cam.cy = cam.board.height / 2;
      }
    } else if (hvRole === "choosing" || hvRole === "landing" || hvRole === "down") {
      cam.follow = true;
      if (h.role !== "landing" && hvScale) (cam.scale = hvScale), (hvScale = 0);
    }
    if (h.role === "landing") cam.follow = false;
    // Sent home: the view goes with you at once, wherever you had moved it to.
    if (h.role === "down") cam.follow = true;
    // Put out by a defender: the screen goes white for a moment as the mask goes into the light, and you are told who.
    if (h.role === "down" && hvRole === "mask") {
      putOutFlash();
      const by = h.by !== undefined ? snap?.players.find((q) => q.id === h.by)?.name : undefined;
      toast(h.swept ? "Caught in the lighthouse beam" : by ? `Defeated by ${by}` : "Defeated by a defender");
    }
    hvRole = h.role;
    hvAim = null;
    hvSpot = null;
    hvZoomed = false;
    isleTapped = isleAsked = null;
    if (h.role !== "landing") isleZoom = null;
  }
  // The room never took the island asked for (the message was lost): it can be picked again.
  if (isleAsked && h.quarter === undefined && performance.now() - isleAsked.at > 2000) isleAsked = null;
  // Asked to step inside, or to go through with a mask, and the room hasn't let me: the arch filled, or shut, in
  // the moment between. A full arch is plain as soon as the room says so; anything else is given a moment first.
  const asked = tentAsked || wearAsked;
  if (asked && (h.role !== "gatherer" || h.full || performance.now() - asked > 1500)) {
    const refused = h.role === "gatherer" && (wearAsked > 0 || !tentDone);
    tentAsked = wearAsked = 0;
    if (refused) toast(h.full ? "The arch is full: three of your guild are behind masks" : "The arch didn't open");
  }
  renderMaskPick(h);
  // The quarter is chosen: the view moves in on it.
  if (h.role === "choosing" && h.quarter !== undefined && !hvZoomed && cam.board) {
    hvZoomed = true;
    if (h.quarter >= ISLE0) {
      // (Moving in already, from the click, unless the room has it otherwise.)
      if (isleAsked?.isle !== h.quarter) zoomToIsle(h.quarter);
      isleAsked = null;
    } else {
      const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][h.quarter]!;
      cam.scale *= 1.8;
      cam.cx = cam.board.width / 2 + dx! * cam.board.width * 0.27;
      cam.cy = cam.board.height / 2 + dy! * cam.board.height * 0.27;
    }
  }
  const btns: HvBtn[] = [];
  let chip: HvChip | null = null;
  // What has to be said now, and what is only worth saying for the first moments of a state.
  let need = "", idle = "";
  // A finger taps and a mouse clicks: the notes say whichever this screen does.
  const touch = document.body.classList.contains("touch"), tap = touch ? "Tap" : "Click";
  const part = (left: number | undefined, of: number) => Math.max(0, Math.min(1, (left ?? 0) / of));
  const arch = snap.harvest.arches.find((a) => a.guild === mine.guild);
  const byArch = !!arch && Math.max(Math.abs(arch.x - mine.x), Math.abs(arch.y - mine.y)) <= 2;
  if (h.role === "choosing") {
    const isles = !!islePicking();
    chip = { name: isles ? "Pick an island" : h.quarter === undefined ? "Pick a dark quarter" : "Pick where to land", secs: hvSecs(h.left), left: part(h.left, HARVEST.choose) };
    need = isles ? (touch ? "Tap an island, then Hunt here. The choice is final" : "Click an island to hunt there. The choice is final") : h.quarter === undefined ? "The choice of quarter is final" : touch ? "Tap a spot to look at it, then Land" : "Point at a spot to look at it, and click to land";
    if (isles && touch) btns.push({ k: "isle", label: "Hunt here", ico: "land", big: true, tip: "Hunt on the island you tapped", off: isleTapped === null || !!isleAsked, why: "Tap an island first" });
    if (h.quarter !== undefined && touch) btns.push({ k: "land", label: "Land", ico: "land", big: true, tip: "Come down on the spot you tapped", off: !hvSpot, why: "Tap a spot in this quarter first" });
  } else if (h.role === "landing") chip = { name: "Landing", secs: hvSecs(h.left), left: part(h.left, HARVEST.warn) };
  else if (h.role === "down") chip = { name: "Mask removed", sub: "home in", secs: hvSecs(h.left), left: part(h.left, HARVEST.down), tone: "red" };
  else if (h.role === "aboard") {
    // Lighthouse Point, on the Ferry: off at any dock it calls at, or stay aboard.
    const f = snap.harvest?.ferry, secs = f ? hvSecs(f.left) : 0;
    chip = { name: "Aboard the Ferry", sub: f && f.at >= 0 ? "departs in" : "docks in", secs };
    need = f && f.at >= 0 ? "Docked. Step off, or ride on to the next island" : "You're safe aboard the Ferry";
    btns.push({ k: "alight", label: "Step off", ico: "land", key: "F", big: true, tip: "Go ashore with your wisps", off: !f || f.at < 0, why: "Wait for the next dock" });
  } else if (h.role === "mask") {
    const kind = h.kind ?? "standard", k = MASK[kind];
    const gazing = h.charge !== undefined, off = h.back !== undefined, stuck = h.stuck !== undefined;
    const road = !h.dive ? hvRoad(h.quarter) : null;
    // (Said plainly, the way a game says it. G, shown on the button, cancels too: the button shows that.)
    const cancel = touch ? "Tap Stop to cancel" : "Press S to cancel";
    const lockedWhy = `Not while your ${kind === "cage" ? "catch" : "gaze"} is under way. ${cancel}`;
    // With the mask timer on, the chip counts down to the mask coming off by itself.
    const secs = h.time !== undefined ? hvSecs(h.time) : undefined;
    chip = h.time !== undefined ? { name: MASK_NAMES[kind].name, face: kind, sub: "off in", secs, left: part(h.time, MASK_TIME[kind]), tone: secs! <= 10 ? "red" : undefined, low: secs! <= 10 } : { name: MASK_NAMES[kind].name, face: kind };
    if (off) {
      chip = { name: "Mask off in", face: kind, secs: hvSecs(h.back), left: part(h.back, HARVEST.back) };
      need = "Move to cancel";
    } else if (stuck) {
      chip = { name: "Stuck", face: kind, secs: hvSecs(h.stuck), left: part(h.stuck, HARVEST.fistStuck), tone: "red" };
      need = "You caught nobody, and your back is open";
    } else if (h.eat !== undefined) {
      // Eating a wisp from beside it: the bar fills as it goes down.
      chip = { name: "Eating", face: kind, secs: hvSecs(h.eat), left: 1 - part(h.eat, HARVEST.eat) };
    } else if (kind === "cage" && h.time === undefined) chip.sub = h.unseen ? "unseen" : "seen";
    if (need) {
      // Said already.
    } else if (hvAim === "gaze") need = kind === "needle" ? `${tap} where to look: a line ${k.len} tiles long and one wide` : gazing ? `${tap} where to turn your gaze` : `${tap} where to gaze`;
    else if (hvAim === "jump") need = `${tap} where to leap: up to ${HARVEST.jump} tiles, inside this quarter`;
    else if (hvAim === "dash") need = `${tap} which way to dash: ${HARVEST.fistDash} tiles, straight`;
    else if (h.jump !== undefined) need = "Gathering to leap…";
    else if (h.wind !== undefined) need = `Winding up. Keep moving if you like. ${cancel}`;
    else if (gazing && kind === "cage" && h.held !== undefined) need = `Holding, unseen: ${h.reach} tiles so far. Let go to bring it down`;
    else if (gazing && kind === "cage") need = `They see you now. Coming down over ${h.reach ?? k.len} tiles. ${cancel}`;
    else if (gazing && kind === "needle") need = `Your eye is charging down its line. ${cancel}`;
    else if (gazing) need = `${h.gazed ? "Your gaze is on" : "Your eye is charging"}. ${touch ? "Tap to turn it" : "It follows your mouse"}. ${cancel}`;
    else if (h.eat !== undefined) need = "Eating the wisp…";
    else if (h.dive) need = "Diving…";
    else if (road?.coming) need = road.here ? "The beam is coming! Dive now" : "The beam is coming! Dive at the glowing ring of stones";
    else if (kind === "fist") idle = "You keep to this dark quarter. Whoever you touch, you grab";
    else if (kind === "cage") idle = h.unseen ? `Hold ${touch ? "Catch" : "G"} to open a catch unseen: the longer, the wider. Rivals within ${HARVEST.cageHear} tiles hear it` : "They can still see you, for a moment";
    else idle = `You keep to this dark quarter. ${tap} a rival wisp to eat it`;
    // Left to right, the one used most last: it lies in the corner, under the thumb.
    btns.push({ k: "unmask", label: "Unmask", face: kind, strike: true, key: "U", tip: "Take off the mask. It takes a moment, standing still", off: off || stuck || gazing, why: off ? "The mask is already coming off" : gazing ? lockedWhy : "Stuck for a moment", badge: off ? `${hvSecs(h.back)}` : undefined, left: off ? part(h.back, HARVEST.back) : undefined });
    // Lighthouse Point: by an end of the drowned road, a button for each place it goes from here.
    for (const r of road?.ways ?? [])
      btns.push({ k: `dive${r.to}`, label: r.label, ico: "jump", key: r.key, tip: `Dive under the beam and surface ${r.where} in about ${Math.round((ROAD.dive * TICK_MS) / 1000)} seconds`, off: gazing || stuck, why: gazing ? lockedWhy : "Stuck for a moment" });
    if (k.jumps) {
      const wait = h.jumpIn !== undefined;
      btns.push({ k: "jump", label: "Jump", ico: "jump", key: "J", tip: `Leap up to ${HARVEST.jump} tiles`, on: hvAim === "jump", off: wait || gazing, why: gazing && !wait ? lockedWhy : `Jump is ready again in ${hvSecs(h.jumpIn)}s`, badge: wait ? `${hvSecs(h.jumpIn)}` : undefined, left: wait ? 1 - part(h.jumpIn, HARVEST.jumpEvery) : h.jump !== undefined ? 1 - part(h.jump, HARVEST.jumpCharge) : undefined });
    }
    if ((hvAim === "jump" && ((h.jumpIn !== undefined && h.jump === undefined) || !k.jumps)) || (hvAim === "dash" && kind !== "fist")) hvAim = null;
    // Winding up, its button calls the dash off (D, or S), as walking no longer does.
    if (kind === "fist" && h.wind !== undefined) btns.push({ k: "stop", label: "Stop", ico: "dash", key: "D", tip: "Call off your dash", badge: `${hvSecs(h.wind)}`, left: 1 - part(h.wind, HARVEST.fistWind) });
    else if (kind === "fist") btns.push({ k: "dash", label: "Dash", ico: "dash", key: "D", tip: `Wind up, then lunge ${HARVEST.fistDash} tiles that way and grab whoever you reach. Miss, and you are stuck for a moment`, on: hvAim === "dash", off: stuck || gazing, why: gazing ? lockedWhy : "Stuck for a moment" });
    // The ring on the eye fills as it charges. The cage's gaze has no aim: its button sets it going where it
    // stands. The others are aimed with the next tap.
    const charged = gazing ? 1 - part(h.charge, k.charge) : undefined;
    // Under way, the gaze is locked in, and its own button (G) is the one way out, with S.
    // The cage's catch is held to widen it, and let go to bring it down: held, its button is the one that lets go.
    if (kind === "cage" && h.held !== undefined) btns.push({ k: "release", label: "Let go", ico: "cage", key: "G", big: true, tip: `Let go: it shows, and about ${Math.round((k.charge * TICK_MS) / 1000)} seconds later comes down over everyone within ${h.reach} tiles`, badge: `${h.reach}`, left: Math.min(1, h.held / HARVEST.cageHold) });
    else if (gazing) btns.push({ k: "stop", label: "Stop", ico: kind === "cage" ? "cage" : "eye", key: "G", big: true, tip: `Call off your ${kind === "cage" ? "catch" : "gaze"}`, badge: `${hvSecs(h.charge)}`, left: charged });
    else if (kind === "cage") btns.push({ k: "catch", label: "Catch", ico: "cage", key: "G", big: true, tip: `Hold to open a catch where you stand, unseen. The longer you hold, the wider it comes down: ${HARVEST.cageTap} tiles for a tap, up to ${k.len}. Let go and it shows, then comes down`, off: stuck, why: "Stuck for a moment" });
    else if (k.gaze === "line") btns.push({ k: "gaze", label: "Gaze", ico: "eye", key: "G", big: true, tip: "Charge your gaze down a line: it sends rivals home. Aimed again, it charges again", on: hvAim === "gaze", off: stuck, why: "Stuck for a moment", left: charged });
    else btns.push({ k: "gaze", label: gazing ? "Aim" : "Gaze", ico: "eye", key: "G", big: true, tip: gazing ? "Turn your gaze to a new spot" : "Charge your gaze at a spot: it sends rivals home and eats their wisps", on: hvAim === "gaze", off: stuck, why: "Stuck for a moment", left: charged });
    // An offspring's buttons have painted skins of their own (ui/offspring/).
    for (const b of btns) b.skin = b.k === "unmask" ? `face-${kind}` : b.k.startsWith("dive") ? (b.k === `dive${PLAZA}` ? "lighthouse" : "shore") : b.ico === "jump" || b.ico === "dash" ? b.ico : b.ico === "cage" ? "catch" : "gaze";
  } else {
    if (h.def) {
      // The bar runs down from the last wisp kindled, so it is full again at each one.
      if (h.def > hvDefSeen) hvDefMax = h.def;
      hvDefSeen = h.def;
      const s = hvSecs(h.def);
      chip = { name: "Defender", pips: h.flames ?? 0, secs: s, left: part(h.def, hvDefMax), tone: s <= 5 ? "red" : "amber", low: s <= 5 };
      idle = `${tap} a mask, then get behind it to put it out`;
    } else hvDefMax = hvDefSeen = 0;
    // A rival cage charging within earshot: heard, not seen. The hum plays too, but a muted phone still needs telling.
    if (h.hum) need = "A hidden cage is charging nearby";
    if (h.ride) {
      // On a lantern line nothing answers until the far post: the line says so, and no button is offered.
      chip ??= { name: "Lantern line" };
      need = "No steering until the far post";
    }
    if (byArch && h.role === "gatherer" && !h.ride) {
      // The arch takes three of a guild at a time, the one inside picking among them. A way in that is shut says why.
      const way = { k: "arch", label: "Mask", face: wornKind, key: "M" };
      if (h.def) btns.push({ ...way, off: true, why: "Not while your defender's light burns" });
      else if (h.lock) btns.push({ ...way, off: true, why: `The arch is shut to you for ${hvSecs(h.lock)}s more`, badge: `${hvSecs(h.lock)}`, left: 1 - part(h.lock, h.lock > HARVEST.pickShut ? HARVEST.lock : HARVEST.pickShut) });
      else if (h.full) btns.push({ ...way, off: true, why: "The arch is full: three of your guild are behind masks", badge: "full" });
      else btns.push({ ...way, tip: "Step inside the arch to pick a mask" });
    }
    // Only while one of your own wisps is close enough to kindle: that is the only time it can do anything.
    const fuel = h.role === "gatherer" && !h.ride && snap.wisps.some((w) => w.guild === mine.guild && !w.gold && Math.max(Math.abs(w.x - mine.x), Math.abs(w.y - mine.y)) <= HARVEST.burnReach);
    if (fuel) btns.push({ k: "burn", label: "Kindle", ico: "flames", key: "K", tone: "amber", tip: h.def ? "Kindle your closest wisp for more time and a flame" : "Kindle your closest wisp to become a defender" });
    // Lighthouse Point: on a dark island, what it is worth and who holds it; and at its dock while the Ferry is in, a way aboard.
    const f = snap.harvest?.ferry, tallies = snap.harvest?.isles;
    if (f && tallies && h.role === "gatherer") {
      const here = hvQuarterAt(Math.round(mine.x), Math.round(mine.y)) - ISLE0, t = tallies[here];
      if (t) {
        const [holder, tally, value] = t;
        chip ??= { name: `Island · ${value} pts`, sub: holder < 0 ? "Unclaimed" : holder === mine.guild ? `Yours · Hold ${tally}` : `${GUILD_NAMES[holder]} · Hold ${tally}` };
        const call = ferryCalls().find((k) => k.isle === here);
        const due = f.at === here ? 0 : f.next === here ? f.left : -1;
        if (!need && due > 0 && due <= 16) idle = `Ferry arrives in ${hvSecs(due)}s. Hold the island to get paid`;
        if (call && f.at === here && Math.max(Math.abs(call.dock.x - mine.x), Math.abs(call.dock.y - mine.y)) <= FERRY.reach)
          btns.push({ k: "board", label: "Board", ico: "line", key: "F", tip: "Board with the wisps you're holding. The Ferry stops at every island", badge: `${hvSecs(f.left)}` });
        else if (!need && f.at === here) idle = "The Ferry is here. Board at the dock facing the lighthouse";
      }
    }
    // Beside a lantern line's post: one press to take the line, with no need to find the post's very tile.
    if (h.post && h.role === "gatherer" && !h.ride) btns.push({ k: "ride", label: "Ride", ico: "line", key: "L", tip: "Take the lantern line to the far post" });
  }
  const idleKey = `${h.role}:${h.kind ?? ""}:${h.def ? 1 : 0}`, now = performance.now();
  if (idleKey !== hvIdleKey) (hvIdleKey = idleKey), (hvHintUntil = now + HV_HINT_MS);
  const text = need || (now < hvHintUntil ? idle : "");
  const key = JSON.stringify([text, chip, btns, touch]);
  if (key === hvKey) return;
  hvKey = key;
  drawHvChip(chip);
  note.hidden = !text;
  note.textContent = text;
  const top = $("hv-top");
  top.hidden = !chip && !text;
  // On a sideways phone the line lies along the bottom, where pop-up messages go: they stand on top of it.
  document.body.classList.toggle("hv-hint", !!text);
  document.body.style.setProperty("--hv-note-h", `${text ? note.offsetHeight : 0}px`);
  drawHvBar(bar, btns, touch);
}

/** The badge that says which state I am in, and counts it down when it is timed. */
function drawHvChip(c: HvChip | null) {
  const el = $("hv-state");
  el.hidden = !c;
  if (!c) return;
  el.className = `hv-state${c.tone ? ` ${c.tone}` : ""}${c.low ? " low" : ""}`;
  const ico = el.querySelector<HTMLElement>(".hs-ico")!;
  if (ico.dataset.face !== (c.face ?? "")) {
    ico.dataset.face = c.face ?? "";
    ico.replaceChildren(...(c.face ? [maskFace(c.face)] : []));
  }
  const pips = el.querySelector<HTMLElement>(".hs-pips")!, lit = c.pips === undefined ? "" : String(c.pips);
  if (pips.dataset.lit !== lit) {
    pips.dataset.lit = lit;
    // A defender's flames: the ones held lit, the ones lost dark.
    pips.replaceChildren(...(c.pips === undefined ? [] : Array.from({ length: HARVEST.flames }, (_, i) => Object.assign(document.createElement("i"), { className: i < c.pips! ? "" : "out" }))));
  }
  el.querySelector(".hs-name")!.textContent = c.name;
  el.querySelector(".hs-sub")!.textContent = c.sub ?? "";
  el.querySelector(".hs-secs")!.textContent = c.secs === undefined ? "" : `${c.secs}s`;
  el.querySelector<HTMLElement>(".hs-bar")!.hidden = c.left === undefined;
  el.style.setProperty("--left", String(c.left ?? 0));
}

/** A mask's picture, as the picker shows it. */
const maskFace = (kind: MaskKind) => picture(`icons/masks/${kind}.webp`);
function picture(src: string) {
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  img.draggable = false;
  return img;
}

/**
 * The role's buttons. One that is there already is changed in place, never swapped for a new one: its label
 * counts down every second, and a press that began on the old button would be lost with it.
 */
function drawHvBar(bar: HTMLElement, btns: HvBtn[], touch: boolean) {
  bar.hidden = !btns.length;
  const have = [...bar.children] as HTMLElement[];
  if (have.length !== btns.length || have.some((el, i) => el.dataset.k !== btns[i]!.k)) {
    bar.replaceChildren(
      ...btns.map((b) => {
        const el = document.createElement("button");
        el.type = "button";
        el.dataset.k = b.k;
        for (const [tag, cls] of [["span", "ring"], ["span", "ico"], ["span", "lab"], ["kbd", "key"], ["span", "secs"]] as const) {
          const part = document.createElement(tag);
          part.className = cls;
          if (cls !== "lab") part.setAttribute("aria-hidden", "true");
          el.append(part);
        }
        return el;
      }),
    );
  }
  btns.forEach((b, i) => {
    const el = bar.children[i] as HTMLButtonElement;
    el.className = `hv-btn${b.big ? " big" : ""}${b.on ? " on" : ""}${b.off ? " off" : ""}${b.skin ? " skin" : b.face ? " face" : ""}${b.strike ? " strike" : ""}${b.tone ? ` ${b.tone}` : ""}`;
    const ico = el.querySelector<HTMLElement>(".ico")!, art = b.skin ? `skin:${b.skin}` : b.face ? `face:${b.face}` : `ico:${b.ico ?? ""}`;
    if (ico.dataset.art !== art) {
      ico.dataset.art = art;
      if (b.skin) ico.replaceChildren(picture(`ui/offspring/${b.skin}.webp`));
      else if (b.face) ico.replaceChildren(maskFace(b.face));
      else ico.innerHTML = b.ico ? `<svg viewBox="0 0 24 24" focusable="false">${HV_ICON[b.ico]}</svg>` : "";
    }
    el.querySelector(".lab")!.textContent = b.label;
    const key = touch ? "" : (b.key ?? "");
    const kbd = el.querySelector<HTMLElement>(".key")!;
    kbd.textContent = key;
    kbd.hidden = !key;
    el.dataset.key = (b.key ?? "").toLowerCase();
    el.querySelector(".secs")!.textContent = b.badge ?? "";
    el.querySelector<HTMLElement>(".ring")!.hidden = b.left === undefined;
    el.style.setProperty("--left", String(b.left ?? 0));
    // A greyed button stays pressable, to say why it is greyed: there is no hover on a phone.
    el.setAttribute("aria-disabled", String(!!b.off));
    el.dataset.why = b.off ? (b.why ?? "") : "";
    el.title = b.off ? (b.why ?? "") : `${b.tip ?? b.label}${key ? ` (${key})` : ""}`;
    el.setAttribute("aria-label", `${b.label}${b.badge ? `, ${b.badge}` : ""}${b.off && b.why ? `. ${b.why}` : ""}${key ? `. Key ${key}` : ""}`);
  });
}
$("hv-bar").addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("button"), k = el?.dataset.k;
  if (!el || !k) return;
  // A cage's held catch is let go by the press ending (below), not by the click that follows it.
  if (performance.now() < cageClickOff) return;
  if (el.classList.contains("off")) return void (el.dataset.why && toast(el.dataset.why));
  const mine = hvMine();
  if (k === "arch") {
    // Inside the arch to pick. The picker opens on the press, and the room's answer follows within a tick.
    act({ hv: { k: "tent" } });
    tentAsked = performance.now();
    tentDone = false;
    wearAsked = 0;
    hvAim = null;
  } else if (k === "stop") act({ action: { kind: "idle" } });
  else if (k === "unmask") act({ hv: { k: "unmask" } });
  else if (k === "isle" && isleTapped !== null && islePicking()) pickIsle(isleTapped);
  else if (k === "land" && hvSpot) act({ hv: { k: "land", ...hvSpot } });
  // (A click with no press before it, from Enter or Space on the button, is a tap.)
  else if (k === "catch" || k === "release") act({ hv: { k: "release" } });
  // One press, and the closest wisp of yours within reach goes: no second click when a mask is on you.
  else if (k === "burn") act({ hv: { k: "burn" } });
  else if (k === "ride") act({ hv: { k: "ride" } });
  else if (k === "board" || k === "alight") act({ hv: { k } });
  else if (k.startsWith("dive")) act({ hv: { k: "dive", q: Number(k.slice(4)) } });
  else if (k === "gaze" || k === "jump" || k === "dash") hvAim = hvAim === k ? null : k;
  hvKey = "";
  renderHarvest();
});

/**
 * The cage's catch is held to widen it: G, or the Catch button, pressed starts it and let go lets it go. (A quick
 * tap reaches the room as the let-go alone, which the room takes for a tap.) How it is held, while it is, and until
 * when the click after a press is not to count.
 */
let cageHeldBy: "key" | "press" | null = null;
let cageClickOff = 0;
const cageHolding = () => {
  const h = hvMine()?.hv;
  return h?.role === "mask" && h.kind === "cage" ? h : undefined;
};
function cageLetGo() {
  if (!cageHeldBy) return;
  cageHeldBy = null;
  act({ hv: { k: "release" } });
}
$("hv-bar").addEventListener("pointerdown", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("button");
  const mine = hvMine();
  if (el?.dataset.k !== "catch" || el.classList.contains("off") || !mine || !cageHolding()) return;
  cageHeldBy = "press";
  act({ hv: { k: "gaze", x: Math.round(mine.x), y: Math.round(mine.y) } });
});
for (const end of ["pointerup", "pointercancel"] as const)
  window.addEventListener(end, () => {
    if (cageHeldBy !== "press") return;
    cageLetGo();
    cageClickOff = performance.now() + 500;
  });
window.addEventListener("keyup", (e) => {
  if (e.key.toLowerCase() === "g" && cageHeldBy === "key") cageLetGo();
});
window.addEventListener("blur", cageLetGo);

/** Is the mask picker up? While I am inside the arch, and from the press that asks to go in until the room answers. */
const pickOpen = () => !$("mask-pick").hidden;

/** The mask picker: a pie of the four masks, what the one in hand does, and the time left inside. */
function renderMaskPick(h: NonNullable<ReturnType<typeof hvMine>>["hv"] | undefined) {
  const el = $("mask-pick");
  const open = !!h && !tentDone && (h.role === "picking" || (h.role === "gatherer" && tentAsked > 0));
  // While it is up, what lies under it can't be reached by a key either, and news from the field stays off it:
  // on a short screen a message lies right across the masks.
  if (el.hidden === open) {
    for (const under of document.querySelectorAll<HTMLElement>("#play > .hud, #play > .thumbs, #hv-bar")) under.inert = open;
    document.body.classList.toggle("mp-open", open);
  }
  if (!open) {
    if (!el.hidden) el.hidden = true;
    pickKey = "";
    return;
  }
  const pie = $("mp-pie");
  if (!pie.childElementCount) {
    // The four wedges: the standard at the top, then round by the clock.
    for (const kind of MASK_KINDS) {
      const b = document.createElement("button"), inner = document.createElement("span"), img = document.createElement("img"), name = document.createElement("b");
      b.type = "button";
      b.className = "mp-wedge";
      b.dataset.kind = kind;
      b.setAttribute("role", "radio");
      inner.className = "in";
      img.src = `icons/masks/${kind}.webp`;
      img.alt = "";
      img.draggable = false;
      name.textContent = MASK_NAMES[kind].name;
      inner.append(img, name);
      b.append(inner);
      pie.append(b);
    }
  }
  if (el.hidden) {
    // It opens on the mask I last wore.
    pickKind = wornKind;
    el.hidden = false;
    el.focus({ preventScroll: true });
  }
  const touch = document.body.classList.contains("touch");
  const secs = hvSecs(h!.role === "picking" ? h!.left : HARVEST.pick);
  const key = `${pickKind}|${secs}|${touch}`;
  if (key === pickKey) return;
  pickKey = key;
  for (const b of pie.children) {
    const on = (b as HTMLElement).dataset.kind === pickKind;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", String(on));
  }
  const m = MASK_NAMES[pickKind];
  $("mp-secs").textContent = String(secs);
  $("mp-hub").classList.toggle("low", secs <= 5);
  $("mp-how").textContent = touch ? "Tap a mask to read about it." : "Point at a mask to read about it, and click to wear it.";
  $("mp-name").textContent = m.name;
  $("mp-does").textContent = m.tip;
  $("mp-stats").replaceChildren(
    ...maskStats(pickKind).map(([label, value]) => {
      const li = document.createElement("li"), s = document.createElement("span");
      s.textContent = label;
      li.append(s, value);
      return li;
    }),
  );
  $("mp-wear").textContent = `Wear the ${m.name}`;
}
/** A mask is taken: through the arch with it, and there is no way back. */
function wearMask(kind: MaskKind) {
  act({ hv: { k: "arch", kind } });
  tentAsked = 0;
  tentDone = true;
  wearAsked = performance.now();
  renderMaskPick(undefined);
}
/** Back out of the arch with no mask. */
function leaveTent() {
  act({ hv: { k: "leave" } });
  tentAsked = wearAsked = 0;
  tentDone = true;
  renderMaskPick(undefined);
}
{
  const pie = $("mp-pie");
  const kindOf = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>(".mp-wedge")?.dataset.kind as MaskKind | undefined;
  // A mouse reads by pointing and wears with a click. A finger reads by tapping, and the button wears.
  pie.addEventListener("pointerover", (e) => {
    const kind = kindOf(e);
    if (kind && e.pointerType === "mouse") pickKind = kind;
  });
  pie.addEventListener("click", (e) => {
    const kind = kindOf(e);
    if (!kind) return;
    const type = (e as PointerEvent).pointerType;
    const mouse = type ? type === "mouse" : !document.body.classList.contains("touch");
    if (mouse) wearMask(kind);
    else pickKind = kind;
  });
  $("mp-wear").onclick = () => wearMask(pickKind);
  $("mp-leave").onclick = () => leaveTent();
}

function act(m: Omit<Extract<ClientMsg, { t: "act" }>, "t">) {
  if (room?.phase !== "playing") return;
  link?.send({ t: "act", ...m });
  // Optimistic HUD for the toggles; the next tick confirms.
  const p = snap?.players.find((q) => q.id === me);
  if (p && m.toggleMode) p.mode = p.mode === "pull" ? "push" : "pull";
  if (p && m.toggleRun) p.run = !p.run;
  renderHud();
}

/** What a tap at a screen point means: a wisp (with a generous radius) or a tile to walk to. */
function targetAt(sx: number, sy: number): { action: Action; wisp: number | null } | null {
  if (!snap || !room) return null;
  const t = cam.toTile(sx, sy);
  const p = snap.players.find((q) => q.id === me);
  const radius = cam.compact ? 1.3 : 0.9;
  // On a phone the focused wisp always has a finger-sized target, however far out you've zoomed.
  if (document.body.classList.contains("touch")) {
    const f = padFocus ? snap.wisps.find((w) => w.id === padWisp) : undefined;
    if (f) {
      const c = world?.wispScreen(f.id) ?? cam.toScreen(f.x + 0.5, f.y + 0.5, 0.75);
      if (Math.hypot(c.x - sx, c.y - sy) <= FOCUS_TAP_PX) return { action: { kind: "staff", wisp: f.id }, wisp: f.id };
    }
  }
  // Big taps (O on a laptop): every wisp gets a finger-sized circle on screen, nearest wins.
  if (bigTaps) {
    let near: { id: number; d: number } | null = null;
    for (const w of snap.wisps) {
      const c = world?.wispScreen(w.id) ?? cam.toScreen(w.x + 0.5, w.y + 0.5, 0.75);
      const d = Math.hypot(c.x - sx, c.y - sy);
      const usable = p && (p.mode === "push" || w.guild === p.guild || (!!w.gold && w.kept === undefined));
      const score = d - (usable ? 6 : 0);
      if (d <= bigTapRadius() && (!near || score < near.d)) near = { id: w.id, d: score };
    }
    if (near) return { action: { kind: "staff", wisp: near.id }, wisp: near.id };
  }
  let best: { id: number; d: number } | null = null;
  for (const w of snap.wisps) {
    const d = Math.hypot(w.x + 0.5 - t.x, w.y + 0.5 - t.y);
    // Prefer wisps your staff can affect right now.
    const usable = p && (p.mode === "push" || w.guild === p.guild || (!!w.gold && w.kept === undefined));
    const score = d - (usable ? 0.4 : 0);
    if (d <= radius && (!best || score < best.d)) best = { id: w.id, d: score };
  }
  if (best) return { action: { kind: "staff", wisp: best.id }, wisp: best.id };
  const tile: Pt = { x: Math.floor(t.x), y: Math.floor(t.y) };
  const board = shrineFor(room.shrine, room.teams, room.seed).board;
  if (!board.inside(tile)) return null;
  // A tap on a wall or pool still walks as close to it as the path allows.
  return { action: { kind: "walk", to: tile }, wisp: null };
}

/**
 * A tap on a wisp, before the staff is sent to it. False when the staff can do nothing with it: a rival's wisp can
 * only be pushed, and in Pull a tap on one used to do nothing and say nothing. Now it says so, and the Pull/Push
 * button shakes. Otherwise the phone's focus circle goes to the wisp you tapped, so the Staff button and Next carry on
 * from the wisp you chose and not the one the pad picked for you.
 */
function tapWisp(id: number): boolean {
  const p = snap?.players.find((q) => q.id === me), w = snap?.wisps.find((q) => q.id === id);
  if (!p || !w) return true;
  if (p.mode === "pull" && w.guild !== p.guild && !(!!w.gold && w.kept === undefined)) {
    const touch = document.body.classList.contains("touch");
    toast(touch ? "A rival's wisp can only be pushed. Tap Push first" : "A rival's wisp can only be pushed. Press Q for Push first");
    const b = $("mode");
    b.classList.remove("refused");
    void b.offsetWidth;
    b.classList.add("refused");
    window.setTimeout(() => b.classList.remove("refused"), 700);
    return false;
  }
  // (With focus switched off by a long press it stays off, and starts from here when it is switched back on.)
  if (padChoices().some((c) => c.id === id)) padWisp = id;
  return true;
}

/** Radius in CSS pixels of the focused wisp's tap target: a 56 px circle, above the 44-48 px minimum. */
const FOCUS_TAP_PX = 28;

/** Big taps: O switches every wisp to a large, ringed click target (and back). */
let bigTaps = false;
/** A big tap target's radius in CSS pixels: never under the focus target, and never smaller than a normal click. */
const bigTapRadius = () => Math.max(FOCUS_TAP_PX, cam.scale * (cam.compact ? 1.3 : 0.9));

const pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
let pinch: { d: number; scale: number } | null = null;
let dragged = false;
let lastTap = 0;

canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
  dragged = false;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), scale: cam.scale };
  }
});

canvas.addEventListener("pointerleave", () => (hvMouse = null));
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") hvMouse = { x: e.clientX, y: e.clientY };
  const p = pointers.get(e.pointerId);
  if (!p) {
    if (e.pointerType === "mouse") hoverWisp = targetAt(e.clientX, e.clientY)?.wisp ?? null;
    // Dark Harvest, choosing a landing: the mouse is your look at the ground below.
    if (e.pointerType === "mouse" && hvMine()?.hv?.role === "choosing" && hvMine()?.hv?.quarter !== undefined) {
      const tt = cam.toTile(e.clientX, e.clientY), hx = Math.floor(tt.x), hy = Math.floor(tt.y), now = performance.now();
      if ((hx !== hvHover.x || hy !== hvHover.y) && now - hvHover.at > 250) {
        hvHover = { x: hx, y: hy, at: now };
        act({ hv: { k: "hover", x: hx, y: hy } });
      }
    }
    // Dark Harvest, a mask whose gaze is under way: it follows the mouse, as fast as its eye turns.
    // (Only the wide gaze turns. The needle's line is fixed, and a new aim would begin its charge again.)
    if (e.pointerType === "mouse" && hvMine()?.hv?.role === "mask" && hvMine()?.hv?.charge !== undefined && !hvAim && MASK[hvMine()?.hv?.kind ?? "standard"].gaze === "cone") {
      const tt = cam.toTile(e.clientX, e.clientY), hx = Math.floor(tt.x), hy = Math.floor(tt.y), now = performance.now();
      if ((hx !== hvSteer.x || hy !== hvSteer.y) && now - hvSteer.at > 250) {
        hvSteer = { x: hx, y: hy, at: now };
        act({ hv: { k: "gaze", x: hx, y: hy } });
      }
    }
    if (aim) {
      const tt = cam.toTile(e.clientX, e.clientY);
      aim.hover = { x: Math.floor(tt.x), y: Math.floor(tt.y) };
    }
    return;
  }
  const dx = e.clientX - p.x;
  const dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    cam.scale = pinch.scale * (Math.hypot(a!.x - b!.x, a!.y - b!.y) / pinch.d);
    dragged = true;
    return;
  }
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 12) dragged = true;
  if (dragged) {
    cam.follow = false;
    cam.cx -= dx / cam.scale;
    cam.cy -= dy / cam.scale;
  }
});

const endPointer = (e: PointerEvent) => {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (!p || dragged) return;
  const { x, y } = p;
  // Mini-map tap: pan there.
  const r = minimapRect;
  if (cam.compact && x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h && room) {
    const b = shrineFor(room.shrine, room.teams, room.seed).board;
    cam.cx = ((x - r.x) / r.w) * b.width;
    cam.cy = ((y - r.y) / r.h) * b.height;
    cam.follow = false;
    return;
  }
  const now = performance.now();
  if (now - lastTap < 300 && cam.compact) {
    cam.follow = true;
    cam.phoneZoom();
  }
  lastTap = now;
  if (harvestTap(x, y)) return;
  if (aim) {
    // Aiming an item: this tap is its spot.
    const tt = cam.toTile(x, y);
    const at = { x: Math.floor(tt.x), y: Math.floor(tt.y) };
    const mine = snap?.players.find((q) => q.id === me);
    if (powerTarget(aim.kind, !!(snap?.bonfire || snap?.harvest)) === "player") {
      const who = mine && aimPlayer(tt.x, tt.y, mine);
      if (who == null) return toast(`${document.body.classList.contains("touch") ? "Tap" : "Click"} a lamplighter within ${POWER.inertiaReach} tiles of you, or yourself`);
      act({ use: slotUse(aim.slot, { player: who }) });
      aim = null;
      return;
    }
    if (!mine || !room || !spotOk(aim.kind, shrineFor(room.shrine, room.teams, room.seed).board, mine, at)) return toast(`${POWER_NAMES[aim.kind]} can't go there`);
    // Dark Harvest: no offspring stands on the cross.
    if (aim.kind === "eye" && snap?.harvest && hvQuarterAt(at.x, at.y) < 0) return toast("An offspring can't stand in the light. Pick a dark quarter");
    act({ use: slotUse(aim.slot, { at }) });
    aim = null;
    return;
  }
  const t = targetAt(x, y);
  if (!t) return;
  if (t.wisp !== null && !tapWisp(t.wisp)) return;
  act({ action: t.action });
};
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", (e) => {
  pointers.delete(e.pointerId);
  pinch = null;
});
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    cam.scale *= Math.exp(-e.deltaY / 400);
  },
  { passive: false },
);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

window.addEventListener("keydown", (e) => {
  if (room?.phase !== "playing" || (e.target as HTMLElement).tagName === "INPUT") return;
  const k = e.key.toLowerCase();
  if (k === "`") return void (toggleDebug(), e.preventDefault());
  if (pickOpen()) {
    // Inside the arch the keys are the picker's: 1 to 4 or the arrows take a mask in hand, Enter wears it, Escape steps out.
    const at = ["1", "2", "3", "4"].indexOf(k), way = ["arrowup", "arrowright", "arrowdown", "arrowleft"].indexOf(k);
    const onButton = (e.target as HTMLElement).tagName === "BUTTON";
    // Tab walks its buttons, and Enter or Space on one presses it, as anywhere.
    if (k === "tab" || ((k === "enter" || k === " ") && onButton)) return;
    if (at >= 0 || way >= 0) pickKind = MASK_KINDS[Math.max(at, way)]!;
    else if (k === "enter") wearMask(pickKind);
    else if (k === "escape") leaveTent();
    e.preventDefault();
    return;
  }
  // The cage's G is held: down starts its catch, up lets it go (and a key held down repeats, which counts for nothing).
  const cage = k === "g" && !e.ctrlKey && !e.metaKey && !e.altKey ? cageHolding() : undefined;
  if (cage && (e.repeat || (cage.charge === undefined && cage.stuck === undefined) || cage.held !== undefined)) {
    e.preventDefault();
    if (e.repeat) return;
    const mine = hvMine()!;
    if (cage.held !== undefined) {
      cageHeldBy = null;
      act({ hv: { k: "release" } });
      return;
    }
    cageHeldBy = "key";
    act({ hv: { k: "gaze", x: Math.round(mine.x), y: Math.round(mine.y) } });
    return;
  }
  // Dark Harvest: each of the role's buttons has a key, shown on it. The key presses the button, greyed or not.
  const hvBtn = /^[a-z]$/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey ? document.querySelector<HTMLElement>(`#hv-bar:not([hidden]) button[data-key="${k}"]`) : null;
  if (hvBtn) {
    hvBtn.click();
    e.preventDefault();
    return;
  }
  if (k === "escape" && hvAim) {
    hvAim = null;
    hvKey = "";
    e.preventDefault();
    return;
  }
  if (k === "o") {
    bigTaps = !bigTaps;
    toast(bigTaps ? "Big taps on: every wisp has a larger target. O to turn off" : "Big taps off");
  } else if (k === "q") act({ toggleMode: true });
  else if (k === "e" && room?.powerups) useItem(0);
  else if (k === "f" && room?.powerups) useItem(1);
  else if (k === "escape" && aim) {
    aim = null;
    renderHud();
  }
  else if (k === "r") act({ toggleRun: true });
  else if (k === "s") act({ action: { kind: "idle" } });
  else if (k === " " || k === "c") cam.follow = true;
  else if (k === "+" || k === "=" || k === "-" || k === "_") cam.scale *= k === "-" || k === "_" ? 1 / 1.25 : 1.25;
  else if (k.startsWith("arrow")) {
    const step = 120 / Math.max(1, cam.scale);
    cam.follow = false;
    if (k === "arrowleft") cam.cx -= step;
    else if (k === "arrowright") cam.cx += step;
    else if (k === "arrowup") cam.cy -= step;
    else cam.cy += step;
  } else return;
  e.preventDefault();
});

$("mode").onclick = () => act({ toggleMode: true });
$("use").onclick = () => useItem(0);
$("use2").onclick = () => useItem(1);
$("run").onclick = () => act({ toggleRun: true });
$("run2").onclick = () => act({ toggleRun: true });

// ------------------------------------------------------------------ music that rises with the action
/** Dark Harvest: the music runs fast while there is action near the player, and calm again a while after. */
const INTENSE = {
  /** A rival mask in sight this close (tiles). */
  near: 10,
  /** The round's last stretch (s). */
  last: 90,
  /** Stay fast this long after the action stops (ticks), so it doesn't flicker. */
  hold: 10,
};
let intenseUntil = -1;
function harvestIntensity(s: GameSnapshot, mine: GameSnapshot["players"][number] | undefined) {
  if (!s.harvest || !mine || !room?.match || room.match.mode !== "harvest") return void setIntense(false);
  const role = mine.hv?.role;
  const left = Math.round((room.match.seconds * 1000) / TICK_MS) - s.tick;
  const action =
    role === "choosing" || role === "landing" || role === "mask" ||
    !!mine.hv?.hum ||
    left * TICK_MS <= INTENSE.last * 1000 ||
    s.players.some((p) => p.guild !== mine.guild && p.hv?.role === "mask" && Math.max(Math.abs(p.x - mine.x), Math.abs(p.y - mine.y)) <= INTENSE.near);
  if (action) intenseUntil = s.tick + INTENSE.hold;
  setIntense(s.tick <= intenseUntil);
}

// ------------------------------------------------------------------ touch pad
// A stick to walk and buttons to work the staff, so you can play without tapping the map.

const touchQuery = window.matchMedia("(pointer: coarse)");
const setTouch = () => document.body.classList.toggle("touch", touchQuery.matches);
touchQuery.addEventListener?.("change", setTouch);
setTouch();

/** The wisp the pad's Staff button works on. */
let padWisp: number | null = null;
/** Whether the pad keeps a wisp in focus at all (long-press Next to switch it off or on). */
let padFocus = true;

/** Wisps your staff can work in the current mode, nearest first. */
function padChoices() {
  const p = snap?.players.find((q) => q.id === me);
  if (!snap || !p) return [];
  const rivals = snap.wisps.some((w) => w.guild !== p.guild);
  return snap.wisps
    .filter((w) => w.rim === 0 && (p.mode === "push" ? !rivals || w.guild !== p.guild : w.guild === p.guild || (!!w.gold && w.kept === undefined)))
    .map((w) => ({ id: w.id, d: Math.max(Math.abs(w.x - p.x), Math.abs(w.y - p.y)) }))
    .sort((a, b) => a.d - b.d);
}

/** Keeps the pad's wisp valid: if it's gone or the wrong kind, take the nearest one. */
function padTarget(): number | null {
  if (!padFocus) return null;
  const c = padChoices();
  if (!c.some((w) => w.id === padWisp)) padWisp = c[0]?.id ?? null;
  return padWisp;
}

// Long-press Next to switch focus off (no wisp is picked out) or back on.
let nextHold = 0;
let nextLong = false;
const nextBtn = $("next");
nextBtn.addEventListener("pointerdown", () => {
  nextLong = false;
  clearTimeout(nextHold);
  nextHold = window.setTimeout(() => {
    nextLong = true;
    padFocus = !padFocus;
    nextBtn.classList.toggle("off", !padFocus);
    navigator.vibrate?.(30);
    toast(padFocus ? "Focus on: Next picks a wisp" : "Focus off. Long-press Next to turn it back on");
  }, 550);
});
for (const ev of ["pointerup", "pointercancel", "pointerleave"]) nextBtn.addEventListener(ev, () => clearTimeout(nextHold));
nextBtn.addEventListener("contextmenu", (e) => e.preventDefault());
$("next").onclick = () => {
  // The click that ends a long press doesn't also step to the next wisp.
  if (nextLong) return void (nextLong = false);
  if (!padFocus) {
    padFocus = true;
    nextBtn.classList.remove("off");
  }
  const c = padChoices();
  if (!c.length) return;
  const i = c.findIndex((w) => w.id === padWisp);
  padWisp = c[(i + 1) % c.length]!.id;
};
$("staff").onclick = () => {
  const w = padTarget();
  if (w !== null) act({ action: { kind: "staff", wisp: w } });
};

const stick = $("stick");
const knob = stick.querySelector<HTMLElement>(".knob")!;
let stickDir: [number, number] | null = null;
let stickTimer = 0;
/** Dark Harvest: my mask's gaze (or catch) is under way, and nothing but G, S or Stop calls it off. */
const hvGazing = () => {
  const h = hvMine()?.hv;
  return h?.role === "mask" && h.charge !== undefined;
};
const stickWalk = () => {
  const p = snap?.players.find((q) => q.id === me);
  if (!p || !stickDir || !room || hvGazing()) return;
  const b = shrineFor(room.shrine, room.teams, room.seed).board;
  const to = { x: Math.max(0, Math.min(b.width - 1, p.x + stickDir[0] * 3)), y: Math.max(0, Math.min(b.height - 1, p.y + stickDir[1] * 3)) };
  act({ action: { kind: "walk", to } });
};
const stickMove = (e: PointerEvent) => {
  const r = stick.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2 - 20;
  const len = Math.hypot(dx, dy);
  if (len > max) [dx, dy] = [(dx / len) * max, (dy / len) * max];
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  if (len < 14) return void (stickDir = null);
  // Snap to the 8 directions you can step in.
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const dir: [number, number] = [Math.round(Math.cos((a * Math.PI) / 4)), Math.round(Math.sin((a * Math.PI) / 4))];
  const changed = !stickDir || stickDir[0] !== dir[0] || stickDir[1] !== dir[1];
  stickDir = dir;
  if (changed) stickWalk();
};
stick.addEventListener("pointerdown", (e) => {
  stick.setPointerCapture(e.pointerId);
  stick.classList.add("held");
  cam.follow = true;
  stickMove(e);
  clearInterval(stickTimer);
  stickTimer = window.setInterval(stickWalk, 200);
});
stick.addEventListener("pointermove", (e) => {
  if (stick.classList.contains("held")) stickMove(e);
});
const stickEnd = () => {
  if (!stick.classList.contains("held")) return;
  stick.classList.remove("held");
  knob.style.transform = "";
  clearInterval(stickTimer);
  const p = snap?.players.find((q) => q.id === me);
  // Let go and you stop where you are.
  if (stickDir && p && !hvGazing()) act({ action: { kind: "walk", to: { x: p.x, y: p.y } } });
  stickDir = null;
};
stick.addEventListener("pointerup", stickEnd);
stick.addEventListener("pointercancel", stickEnd);
/** The tick of the last teleport the camera answered, and whether the viewer was on a caravan last frame. */
/** Where you stood at the last tick seen, to notice being moved a long way at once. */
let jumpAt: { x: number; y: number; tick: number } | null = null;
let portSeen = -1;
/** Farther than this from where you land, the view cuts there; and the tick it last did, and when the view last followed. */
const FAR_CUT = 40;
let camCut = -1;
let followAt = 0;
let wasRiding = false;
$("ride-cam").onclick = () => {
  cam.follow = !cam.follow;
};
$("recenter").onclick = () => {
  cam.follow = true;
  if (cam.compact) cam.phoneZoom();
};

// ------------------------------------------------------------------ home + lobby wiring

const nameInput = $<HTMLInputElement>("name");
try {
  nameInput.value = localStorage.getItem("lf-name") ?? "";
} catch {
  /* storage blocked */
}
const playerName = () => {
  const n = nameInput.value.trim().slice(0, 16);
  try {
    localStorage.setItem("lf-name", n);
  } catch {
    /* private mode */
  }
  return n;
};

/** On the shareable page there's no server: this tab hosts the room, or joins one hosted here. */
async function connectShared(code: string, name: string, host: boolean) {
  practice = false;
  currentCode = code;
  toast(host ? "Opening a room…" : `Looking for room ${code}…`);
  const l = host
    ? await hostRoom(code, onServer)
    : await joinRoom(code, onServer, () => {
        toast("The host left, so the room closed.");
        leave();
      });
  if (!l) {
    toast(host ? "Couldn't open a room on this page." : `Nobody is hosting room ${code} on this page right now.`);
    return;
  }
  link = l;
  link.send({ t: "hello", name, loads: true });
  try {
    history.replaceState(null, "", `#room-${code.toLowerCase()}`);
  } catch {
    /* the page host may not allow it */
  }
}

$("create").onclick = async () => {
  if (onSharedPage()) {
    const code = Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random() * 24)]).join("");
    return connectShared(code, playerName(), true);
  }
  try {
    const r = await fetch("/api/rooms", { method: "POST" });
    const { code } = (await r.json()) as { code: string };
    connectOnline(code, playerName());
  } catch {
    toast("Couldn't make a room. Is the server running?");
  }
};
$("join-form").onsubmit = (e) => {
  e.preventDefault();
  const code = $<HTMLInputElement>("code").value.toUpperCase().replace(/[^A-Z]/g, "");
  if (code.length !== 4) return toast("Room codes are 4 letters.");
  if (onSharedPage()) return connectShared(code, playerName(), false);
  connectOnline(code, playerName());
};
$("practice").onclick = () => connectPractice(playerName());
$("start").onclick = () => link?.send({ t: "start" });
/** The power-up slider's word for its value, and how full its track is lit. */
/** Each lobby slider's word for its value; the value also lights the track up to the handle. */
const SLIDER_TEXT: Record<string, (v: number) => string> = {
  "token-rate": (v) => TOKEN_RATES[v]?.name ?? "",
  "match-len": (v) => fmtTime(v),
  "match-target": (v) => `${v} points`,
  perf: (v) => PERF[v]?.name ?? "",
};
function showSlider(id: string) {
  const el = $<HTMLInputElement>(id);
  const v = Number(el.value);
  const text = SLIDER_TEXT[id]!(v);
  $(`${id}-label`).textContent = text;
  el.setAttribute("aria-valuetext", text);
  el.style.setProperty("--fill", `${((v - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100}%`);
}
const showRate = () => showSlider("token-rate");
for (const id of Object.keys(SLIDER_TEXT)) $<HTMLInputElement>(id).oninput = () => showSlider(id);
// ---- The item screen: how often tokens turn up and which power-ups can (the host's to set).

/** The room's item settings (the defaults before the first room message). */
const itemSettings = () => room?.items ?? defaultItems();
const sendItems = (items: Partial<ItemSettings>) => link?.send({ t: "items", items });

/** The lobby line that opens the item screen: how often, how many of the items are on, and the slots if set. */
function itemsSummary() {
  const it = itemSettings();
  const on = POWER_KINDS.filter((k) => it.weights[k] > 0).length;
  const rate = room?.tokenRate ?? 0;
  const preset = matchPreset(TOKEN_RATES[rate]?.seconds ?? 0, it);
  if (rate === 0 || on === 0) return preset?.id === "none" ? "None" : "Off";
  const every = (TOKEN_RATES[rate]?.name ?? "").toLowerCase();
  if (preset) return `${preset.name} · ${every}`;
  const count = on === POWER_KINDS.length ? `all ${on}` : `${on} on`;
  return `Custom · ${every} · ${count}`;
}

const SLOT_CHOICES: { v: 0 | 1 | 2; name: string }[] = [
  { v: 0, name: "Auto" },
  { v: 1, name: "One" },
  { v: 2, name: "Two" },
];
const MULTI_NAMES = ["One", "Two", "Three", "Four"];

/**
 * A slider row: an item's icon (or 1 to 4 ember pips for "tokens at once"), name and a notched
 * 0..max slider (no numbers: eyeball it). `send` gets the new value on release.
 */
function weightRow(name: string, max: number, send: (v: number) => void, icon: PowerKind | number, nudge = false) {
  const row = document.createElement("label");
  row.className = "wt";
  if (typeof icon === "number") {
    const pips = document.createElement("span");
    pips.className = "pips";
    pips.setAttribute("aria-hidden", "true");
    pips.append(...Array.from({ length: icon }, () => document.createElement("i")));
    row.append(pips);
  } else {
    row.style.setProperty("--item", POWER_COLORS[icon]);
    row.append(powerIcon(icon));
  }
  const nm = document.createElement("span");
  nm.className = "nm";
  nm.textContent = name;
  const input = document.createElement("input");
  input.type = "range";
  input.className = "lit-range";
  input.min = "0";
  input.max = String(max);
  input.step = "1";
  input.setAttribute("aria-label", name);
  input.style.setProperty("--steps", String(max));
  input.oninput = () => renderSlider(row);
  input.onchange = () => send(Number(input.value));
  if (!nudge) {
    row.append(nm, input);
    return row;
  }
  // ‹ and › step one notch at a time: exact on a phone, where a notch is only a few pixels wide.
  const step = (d: number, label: string, text: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "nudge";
    b.textContent = text;
    b.setAttribute("aria-label", `${label}: ${name}`);
    b.onclick = (e) => {
      e.preventDefault();
      const v = Math.max(0, Math.min(max, Number(input.value) + d));
      if (v === Number(input.value)) return;
      input.value = String(v);
      renderSlider(row);
      send(v);
    };
    return b;
  };
  const track = document.createElement("span");
  track.className = "nudged";
  track.append(step(-1, "Less", "‹"), input, step(1, "More", "›"));
  row.append(nm, track);
  return row;
}

function buildItems() {
  const grid = $("items-grid");
  if (grid.childElementCount) return;
  $("items-desc").textContent = "Hover over or tap a power-up to see what it does.";
  $("items-presets").replaceChildren(
    ...[...ITEM_PRESETS, null].map((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.id = p?.id ?? "custom";
      b.textContent = p?.name ?? "Custom";
      if (p) b.onclick = () => pickPreset(p);
      return b;
    }),
  );
  grid.replaceChildren(
    ...POWER_KINDS.map((k) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tile";
      b.dataset.kind = k;
      b.style.setProperty("--item", POWER_COLORS[k]);
      b.title = POWER_BLURBS[k];
      b.append(powerIcon(k), document.createTextNode(POWER_NAMES[k]));
      // A tap switches it off, or back on where its slider last was. The tile shows the change
      // at once; only the changed item is sent, so two quick taps can't undo each other.
      b.onclick = () => {
        const w = itemSettings().weights[k];
        const on = b.getAttribute("aria-pressed") !== "true";
        if (!on && w > 0) lastWeight.set(k, w);
        b.setAttribute("aria-pressed", String(on));
        describeItem(k);
        sendItems({ weights: { [k]: on ? lastWeight.get(k) ?? ITEM_WEIGHT.start : 0 } as Record<PowerKind, number> });
      };
      // Phones have no hover: the line under the tiles says what the last one touched does.
      b.onpointerenter = b.onfocus = () => describeItem(k);
      return b;
    }),
  );
  $("items-slots").replaceChildren(
    ...SLOT_CHOICES.map(({ v, name }) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.v = String(v);
      b.textContent = name;
      b.onclick = () => sendItems({ slots: v });
      return b;
    }),
  );
  $("items-doubles").replaceChildren(
    ...[false, true].map((v) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.v = String(v);
      b.textContent = v ? "Allowed" : "Off";
      b.onclick = () => sendItems({ doubles: v });
      return b;
    }),
  );
  $("items-multi").replaceChildren(
    ...MULTI_NAMES.map((name, i) =>
      weightRow(
        `${name} at once`,
        MULTICAST_NOTCHES.length - 1,
        (v) => {
          // Only this slider's value (the others go as gaps the room leaves as they are).
          const multicast: (number | null)[] = [null, null, null, null];
          multicast[i] = v;
          sendItems({ multicast: multicast as number[] });
        },
        i + 1,
        true,
      ),
    ),
  );
  $("items-weights").replaceChildren(...POWER_KINDS.map((k) => weightRow(POWER_NAMES[k], ITEM_WEIGHT.max, (v) => sendItems({ weights: { [k]: v } as Record<PowerKind, number> }), k)));
}

/** One slider row's lit track, colour and glow, greyed out at zero (live while it's dragged). */
function renderSlider(row: HTMLElement) {
  const input = row.querySelector("input")!;
  const v = Number(input.value);
  const heat = v / Number(input.max);
  row.classList.toggle("off", v === 0);
  row.style.setProperty("--heat", heat.toFixed(2));
  // Tokens at once: a dim ember low down, a pale white-gold at the top.
  if (row.parentElement?.id === "items-multi") row.style.setProperty("--tint", `hsl(${Math.round(16 + heat * 32)} ${Math.round(85 + heat * 15)}% ${Math.round(42 + heat * 36)}%)`);
  input.style.setProperty("--fill", `${heat * 100}%`);
}
const renderSliders = () => document.querySelectorAll<HTMLElement>("#items-dlg .wt").forEach(renderSlider);

/** Each item's slider value from before a tap switched it off, so switching it back on restores it. */
const lastWeight = new Map<PowerKind, number>();

/** The line under the tiles: what an item does. */
function describeItem(k: PowerKind) {
  const el = $("items-desc");
  el.replaceChildren(Object.assign(document.createElement("b"), { textContent: POWER_NAMES[k] }), document.createTextNode(` · ${POWER_BLURBS[k]}`));
}

/** The note under How often, from the "tokens at once" sliders as they stand. */
function dropsNote(notches: readonly number[]) {
  const w = multicastWeights(notches);
  const total = w.reduce((a, b) => a + b, 0);
  const multi = total > 0 ? 1 - w[0]! / total : 0;
  if (multi === 0) return "Power-ups appear one at a time.";
  if (multi < 0.25) return "Power-ups mostly appear one at a time, and now and then a few different ones together.";
  if (multi < 0.5) return "Power-ups often appear a few at a time, each one different.";
  if (multi < 0.85) return "Power-ups mostly appear a few at a time, each one different.";
  return "Power-ups almost always appear a few at a time, each one different.";
}

function renderItems(host: boolean) {
  buildItems();
  const it = itemSettings();
  $("items-sum").textContent = itemsSummary();
  $("items-host").hidden = host;
  const preset = matchPreset(TOKEN_RATES[room?.tokenRate ?? 0]?.seconds ?? 0, it);
  for (const b of $("items-presets").querySelectorAll<HTMLButtonElement>("button")) {
    const custom = b.dataset.id === "custom";
    b.setAttribute("aria-pressed", String(custom ? !preset : b.dataset.id === preset?.id));
    // Custom isn't something to pick: it lights up once you change anything by hand.
    b.disabled = !host || custom;
    b.hidden = custom && !!preset;
  }
  $("items-done").textContent = host ? "Done" : "Close";
  $("items-drops").textContent = dropsNote(it.multicast);
  for (const b of $("items-grid").querySelectorAll<HTMLButtonElement>("button")) {
    b.setAttribute("aria-pressed", String(it.weights[b.dataset.kind as PowerKind] > 0));
    b.disabled = !host;
  }
  for (const b of $("items-slots").querySelectorAll<HTMLButtonElement>("button")) {
    b.setAttribute("aria-pressed", String(Number(b.dataset.v) === it.slots));
    b.disabled = !host;
  }
  for (const b of $("items-doubles").querySelectorAll<HTMLButtonElement>("button")) {
    b.setAttribute("aria-pressed", String((b.dataset.v === "true") === !!it.doubles));
    b.disabled = !host;
  }
  const set = (id: string, vals: readonly number[]) =>
    ([...$(id).children] as HTMLElement[]).forEach((r, i) => {
      const input = r.querySelector("input")!;
      input.disabled = !host;
      r.querySelectorAll<HTMLButtonElement>(".nudge").forEach((b) => (b.disabled = !host));
      if (document.activeElement !== input) input.value = String(vals[i] ?? 0);
    });
  set("items-multi", it.multicast);
  set("items-weights", POWER_KINDS.map((k) => it.weights[k]));
  renderSliders();
}

$("items-open").onclick = () => $<HTMLDialogElement>("items-dlg").showModal();

/** Apply a whole set of settings (a preset, or an undo): how often, and everything in Advanced. */
function applyItems(rate: number, items: ItemSettings) {
  sendItems(items);
  link?.send({ t: "tokenRate", rate });
}

let undoTimer = 0;
/** A preset replaces everything the host set, so for 8 s it can be taken back. */
function pickPreset(p: ItemPreset) {
  const before = { rate: room?.tokenRate ?? 0, items: structuredClone(itemSettings()) };
  if (matchPreset(TOKEN_RATES[before.rate]?.seconds ?? 0, before.items)?.id === p.id) return;
  lastWeight.clear();
  applyItems(Math.max(0, TOKEN_RATES.findIndex((r) => r.seconds === p.seconds)), p.items);
  $("items-undo-text").textContent = `${p.name} set.`;
  $("items-undo").hidden = false;
  $("items-undo-btn").onclick = () => {
    applyItems(before.rate, before.items);
    $("items-undo").hidden = true;
  };
  clearTimeout(undoTimer);
  undoTimer = window.setTimeout(() => ($("items-undo").hidden = true), 8000);
}


$<HTMLInputElement>("token-rate").onchange = (e) => link?.send({ t: "tokenRate", rate: Number((e.target as HTMLInputElement).value) });
/** The Performance slider's step (src/client/loading.ts), kept on this device. */
let perfLevel = savedPerf();
function perf() {
  // Recordings and stills (?reelcapture) are always drawn at full quality.
  return PERF[reelCapture ? PERF.length - 1 : perfLevel]!;
}
function applyPerf() {
  world?.setPerf(perf(), cam.w, cam.h, Math.min(2, window.devicePixelRatio || 1));
}
// Performance is each player's own, kept on their device: it never goes to the room.
{
  const el = $<HTMLInputElement>("perf");
  const show = () => {
    showSlider("perf");
    $("perf-hint").textContent = PERF[Number(el.value)]?.hint ?? "";
  };
  el.max = String(PERF.length - 1);
  el.value = String(perfLevel);
  show();
  el.oninput = show;
  el.onchange = () => {
    perfLevel = Math.max(0, Math.min(PERF.length - 1, Number(el.value)));
    savePerf(perfLevel);
    applyPerf();
    lobbyKey = "";
  };
}
$<HTMLInputElement>("match-len").onchange = (e) => link?.send({ t: "match", seconds: Number((e.target as HTMLInputElement).value) });
$<HTMLInputElement>("match-target").onchange = (e) => link?.send({ t: "match", target: Number((e.target as HTMLInputElement).value) });
$<HTMLInputElement>("golden").onchange = (e) => link?.send({ t: "match", golden: (e.target as HTMLInputElement).checked });
$<HTMLInputElement>("mask-timer").onchange = (e) => link?.send({ t: "match", maskTimer: (e.target as HTMLInputElement).checked });
$<HTMLSelectElement>("match-mode").onchange = (e) => link?.send({ t: "match", mode: (e.target as HTMLSelectElement).value as MatchMode });
$<HTMLSelectElement>("teams").onchange = (e) => {
  const n = Number((e.target as HTMLSelectElement).value);
  link?.send({ t: "teams", teams: n });
  // Practice: give each new rival guild a bot.
  if (practice && room) for (let g = room.teams; g < n; g++) link?.send({ t: "bot", guild: g as Guild, level: botLevel() });
};
for (const g of [0, 1, 2, 3] as Guild[]) {
  $(`join-${g}`).onclick = () => link?.send({ t: "guild", guild: g });
  $(`bot-${g}`).onclick = () => link?.send({ t: "bot", guild: g, level: botLevel() });
  $(`unbot-${g}`).onclick = () => link?.send({ t: "bot", guild: g, remove: true });
}
$("again").onclick = () => link?.send({ t: "lobby" });
$("leave").onclick = leave;
$("leave2").onclick = leave;
$("leave3").onclick = leave;
$("ms-leave").onclick = leave;
$("ms-ready").onclick = () => link?.send({ t: "ready", on: myWait() !== "ready" });
$("ms-force").onclick = () => link?.send({ t: "startAnyway" });
$("share").onclick = async () => {
  if (onSharedPage()) {
    // Others open this same page and join with the code.
    try {
      await navigator.clipboard.writeText(`Join my Lanternfall room: ${room?.code}`);
      toast(`Copied. Friends open this page and join room ${room?.code}.`);
    } catch {
      toast(`Friends open this page and join room ${room?.code}.`);
    }
    return;
  }
  const url = `${location.origin}${location.pathname}?room=${room?.code}`;
  try {
    if (navigator.share) await navigator.share({ title: "Lanternfall", text: `Join my Lanternfall room ${room?.code}`, url });
    else {
      await navigator.clipboard.writeText(url);
      toast("Invite link copied.");
    }
  } catch {
    /* cancelled */
  }
};


// ------------------------------------------------------------------ frame loop

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cam.w = window.innerWidth;
  cam.h = window.innerHeight;
  overlay.width = Math.round(cam.w * dpr);
  overlay.height = Math.round(cam.h * dpr);
  overlay.style.width = canvas.style.width = `${cam.w}px`;
  overlay.style.height = canvas.style.height = `${cam.h}px`;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  world?.resize(cam.w, cam.h, dpr);
  cam.scale = 0; // re-fit on next frame
}
window.addEventListener("resize", resize);
resize();

// ------------------------------------------------------------------ splash and lobby backdrop

/**
 * The Myth Reel: story lines over slow fly-overs of the shrines. The narration is placeholder
 * until the story has lines for it.
 */
const BEATS: { line: string; shrine: string; life?: ReelLifeKind; also?: string[] }[] = [
  { line: "Tap a wisp and your staff reels it home. Every spark you bank lights the brazier.", shrine: "sunwell-terrace" },
  { line: "Only your guild's wisps answer your pull. Theirs? Push them off the rim.", shrine: "ember-quarry", life: "play", also: ["crystal-spire", "blossom-garden"] },
  { line: "Hold a wisp on the glowing rim for two heartbeats, and it's yours for good.", shrine: "moss-hollow" },
  { line: "Run to cut them off. A wisp in flight belongs to whoever flung it.", shrine: "cascade-falls" },
  { line: "Light the power-ups: freeze their wisps, call down the dark, or wake the Evil Eye.", shrine: "night-glade", life: "offspring" },
  { line: "Light a Fetcher, and lantern bugs fly your orbs home. One pull or push scatters them.", shrine: "fairy-ring", life: "bugs" },
  { line: "Race the clock, chase a score, or be the last flame burning. Gather your guild.", shrine: "glacier" },
];
const BEAT_MS = 7000;
let beat = -1;
let beatAt = 0;
let backdropShrine = "";
const emptySnaps = new Map<string, GameSnapshot>();
/** What's going on in each reel shot that has something going on (kept, so a round in progress carries on next loop). */
const reelLives = new Map<string, ReelLife>();
const REEL_FLAMES = new Map<number, Flame>([[1, "amber"], [2, "frost"]]);

function setBeat(i: number, now: number) {
  beat = i;
  beatAt = now;
  const cap = $("caption");
  cap.classList.remove("on");
  void cap.offsetWidth;
  cap.textContent = BEATS[i]!.line;
  cap.classList.add("on");
  $("pips").replaceChildren(
    ...BEATS.map((_, k) => {
      const pip = document.createElement("i");
      // ("seen", not "done": that is the lobby's Done button, whose 48 px of height made a cream square of every finished pip.)
      if (k < i) pip.className = "seen";
      if (k === i) pip.className = "on";
      return pip;
    }),
  );
}

/** Home and lobby: the shrine drawn live, empty but for a few wisps, the camera circling slowly. */
function drawBackdrop(now: number) {
  let id: string;
  if (!room) {
    if (!reelCapture && (beat < 0 || now - beatAt > BEAT_MS)) setBeat((beat + 1) % BEATS.length, now);
    id = captureShrine ?? BEATS[beat]!.shrine;
  } else id = room.shrine;
  // For screenshots: ?teams=4 shows a shrine's three and four guild board.
  const teams = room?.teams ?? (Number(new URLSearchParams(location.search).get("teams")) || 2);
  // For screenshots: ?mazeseed=N shows a maze map as redrawn from that seed.
  const shrine = shrineFor(id, teams, Number(new URLSearchParams(location.search).get("mazeseed")) || 0);
  if (!world) {
    world = new World(canvas, cam);
    applyPerf();
  }
  const key = id + "~" + teams;
  let empty = emptySnaps.get(key);
  if (!empty) {
    // For screenshots: ?sightshot stands one lamplighter at the first gate, to show what they can see.
    // For screenshots: ?shiftshot shows a maze some minutes into a Bonfire round, after its hedges have shifted.
    const shift = location.search.includes("shiftshot") && !!shrine.gimmicks.maze;
    const still = new Game(shrine, location.search.includes("sightshot") ? [{ id: 1, guild: 0, name: "A" }] : [], 1, 2, shift ? { bonfire: true, roundTicks: 5000 } : undefined);
    if (shift) while (still.tick < 470) still.step();
    // For screenshots: ?nightshot shows a nightfall shrine a few seconds into its first night, lamp posts taken.
    if (location.search.includes("nightshot") && shrine.gimmicks.nightfall) {
      still.posts.forEach((l, i) => (l.owner = i % 2));
      while (still.tick < shrine.gimmicks.nightfall.day + 6) still.step();
    }
    // For screenshots: ?tideshot=N shows a shrine whose sandbars flood as it stands on tick N.
    const tideshot = Number(new URLSearchParams(location.search).get("tideshot"));
    if (shrine.gimmicks.sandbars) while (still.tick < tideshot) still.step();
    empty = still.snapshot();
    // For screenshots: ?portshot shows that lamplighter just arrived by a jump from across a few hedges.
    const jumper = empty.players[0];
    if (jumper && location.search.includes("portshot")) jumper.port = [jumper.x + 9, jumper.y + 5];
    emptySnaps.set(key, empty);
  }
  if (key !== backdropShrine) {
    backdropShrine = key;
    cam.scale = 0;
  }
  const kind = !room ? BEATS[beat]!.life : undefined;
  let life: ReelLife | undefined;
  if (kind) {
    life = reelLives.get(key);
    if (!life) reelLives.set(key, (life = new ReelLife(kind, shrine, empty)));
  }
  const f = life?.frame(now);
  cam.board = shrine.board;
  const jump = cam.scale === 0;
  if (jump) {
    cam.fitBoard(shrine.board);
    // Shots with something going on come in closer, on whoever it's about.
    if (f) cam.scale *= f.zoom;
  }
  cam.yaw = now / 1000 * 0.06;
  if (f?.focus) {
    // Look a little short of them, toward the camera, so they play in the clear band above the
    // caption and the menu rather than behind them.
    const lift = (cam.h * 0.3) / cam.scale;
    const tx = f.focus.x + Math.sin(cam.yaw) * lift;
    const ty = f.focus.y + Math.cos(cam.yaw) * lift;
    if (jump) (cam.cx = tx), (cam.cy = ty);
    cam.cx += (tx - cam.cx) * 0.04;
    cam.cy += (ty - cam.cy) * 0.04;
  } else if (captureClose) {
    // A still for looking closely at one corner of a shrine (tools/reel-capture.cjs).
    cam.fitBoard(shrine.board);
    cam.scale *= captureClose.zoom;
    cam.yaw = 0;
    cam.cx = captureClose.x;
    cam.cy = captureClose.y;
  } else {
    cam.cx = shrine.board.width / 2;
    cam.cy = shrine.board.height / 2;
  }
  world.render({ shrine, prev: f?.prev ?? null, snap: f?.snap ?? empty, t: f?.t ?? 1, me: location.search.includes("sightshot") ? 1 : -1, flames: f ? REEL_FLAMES : new Map(), hoverWisp: null, now });
  g.clearRect(0, 0, cam.w, cam.h);
}

/**
 * The splash plays the reel as recorded clips (public/reel/, made by tools/reel-capture.cjs
 * with ?reelcapture), so it needn't load the 3D shrines first. The live backdrop above is what
 * those clips are recorded from, and it still draws the lobby.
 */
const reelCapture = new URLSearchParams(location.search).has("reelcapture");
/** ?reelcapture: record this beat on another shrine (the mock game's other maps). */
let captureShrine: string | null = null;
let captureClose: { x: number; y: number; zoom: number } | null = null;
let modelsAsked = false;
function askModels() {
  if (modelsAsked) return;
  modelsAsked = true;
  loadModels();
  loadTokenModels();
  loadOffspringModel();
}
const reel = reelVideo(
  $("play"),
  BEATS.length,
  // The mock game has a clip on each of a few maps: a different one, at random, each time round.
  (i) => {
    const b = BEATS[i]!;
    const all = [b.shrine, ...(b.also ?? [])];
    return `reel/${all[Math.floor(Math.random() * all.length)]}.mp4`;
  },
  BEAT_MS,
  (i) => setBeat(i, performance.now()),
  // The splash is moving: now fetch the 3D models in the background, ready for a room.
  () => setTimeout(askModels, 4000),
);
setTimeout(askModels, 8000);

/** Dev builds only: a bug-note screenshot waiting for the next drawn frame. */
let devFrame: ((ok: boolean) => void) | null = null;
function devFrameDone(ok: boolean) {
  const done = devFrame;
  devFrame = null;
  done?.(ok);
}

function frame(now: number) {
  requestAnimationFrame(frame);
  draw(now);
  // A frame that drew a round has answered already; any other (home, lobby, loading) has nothing to show.
  if (__DEV_NOTES__) devFrameDone(false);
}
// A hidden tab gets no animation frames. Loading carries on there, so that a player who looks away doesn't hold up the round.
setInterval(() => document.hidden && room?.phase === "loading" && draw(performance.now()), 500);

function draw(now: number) {
  // Read the canvases once this frame is drawn (still before it is shown, so WebGL's buffer is there).
  if (__DEV_NOTES__ && devFrame) queueMicrotask(() => devFrameDone(true));
  if (reelCapture) return;
  if (!room) {
    showPreview(null);
    showLoad(null);
    return reel.start();
  }
  reel.stop();
  // The Performance slider's frame cap: skip this refresh if the last drawn frame is too recent.
  const cap = perf().fps;
  if (cap) {
    const every = 1000 / cap - 1;
    if (now - lastDrawn < every) return;
    lastDrawn = now - Math.min(every, (now - lastDrawn) % every);
  }
  if (room.phase === "lobby") return drawLobby(now);
  // Into a round whose shrine isn't built yet: put its picture and a note up for a frame first,
  // because the build itself holds the page still.
  const roundShrine = shrineFor(room.shrine, room.teams, room.seed);
  const loading = room.phase === "loading";
  if (loading && !loadStep(now, world?.built(roundShrine) ?? false)) return;
  if (!loading && snap && !(world?.built(roundShrine) ?? false)) {
    if (!roundHold) {
      roundHold = now;
      askModels();
      showPreview(room.shrine);
      showLoad(`Building ${roundShrine.name}…`, null);
      return;
    }
    if (now - roundHold < 120) return;
  }
  roundHold = 0;
  if (!loading) {
    showPreview(null);
    roundLoad(roundShrine.name);
  }
  if (backdropShrine) {
    // Into the round: back to the fixed play camera.
    backdropShrine = "";
    cam.yaw = 0;
    cam.scale = 0;
  }
  if (!snap) return;
  const shrine = shrineFor(room.shrine, room.teams, room.seed);
  if (!world) {
    world = new World(canvas, cam);
    applyPerf();
  }
  cam.board = shrine.board;
  if (cam.scale === 0) {
    if (cam.compact) cam.phoneZoom();
    else if (shrine.board.width > 200) cam.bigBoardZoom(shrine.board);
    else cam.fitBoard(shrine.board);
  }
  const t = Math.min(1, (now - snapAt) / tickMs);
  const mine = snap.players.find((p) => p.id === me);
  // Fast travel takes the camera along. A teleport stone or Solar Jump pans it to where you land, even if
  // you had moved the view away. Boarding a caravan locks it to the ride until you move the view yourself.
  const ride = snap.caravans?.find((c) => c.riders.includes(me));
  if (mine?.port && portSeen !== snap.tick) cam.follow = true;
  // Moved a long way in one step (sent home by a hit, surfaced from a dive, a teleport whose tick was never drawn): the view finds you again.
  const leapt = !!mine && !!jumpAt && jumpAt.tick !== snap.tick && Math.max(Math.abs(mine.x - jumpAt.x), Math.abs(mine.y - jumpAt.y)) > 8;
  if (leapt) cam.follow = true;
  // Across the sea (Lighthouse Point's teleporters carry you a hundred tiles and more), the view cuts to where you land:
  // gliding there showed open water for seconds on a slow frame rate, which read as the view not moving at all (Ladi, 22 Dec).
  if (mine && cam.follow && ((mine.port && portSeen !== snap.tick) || leapt) && Math.hypot(mine.x + 0.5 - cam.cx, mine.y + 0.5 - cam.cy) > FAR_CUT) (cam.cx = mine.x + 0.5), (cam.cy = mine.y + 0.5), (camCut = snap.tick);
  if (mine?.port) portSeen = snap.tick;
  if (mine && jumpAt?.tick !== snap.tick) jumpAt = { x: mine.x, y: mine.y, tick: snap.tick };
  if (ride && !wasRiding) cam.follow = true;
  if (ride && !wasRiding && ride.rest) toast(`This caravan is done for the day. It sets off at dawn, in ${Math.ceil((ride.rest * TICK_MS) / 1000)}s`);
  wasRiding = !!ride;
  renderHarvest();
  const rideCam = $("ride-cam");
  rideCam.hidden = !ride;
  const rideLabel = cam.follow ? "Camera: following the caravan" : "Camera: free. Follow the caravan";
  if (ride && rideCam.textContent !== rideLabel) rideCam.textContent = rideLabel;
  document.body.classList.toggle("riding", !!ride && !ride.standing);
  if (cam.follow && mine) {
    if (cam.compact || cam.zoomedIn) {
      // After a cut the view stays on the landing: your figure is still drawn crossing from where you left for the rest of that tick.
      const cut = camCut === snap.tick;
      const tx = (cut ? mine.x : mine.px + (mine.x - mine.px) * t) + 0.5;
      const ty = (cut ? mine.y : mine.py + (mine.y - mine.py) * t) + 0.5;
      // The same glide at any frame rate: a fifth of the way each sixtieth of a second.
      const ease = 1 - Math.pow(0.8, Math.min(12, (now - followAt) / (1000 / 60)));
      cam.cx += (tx - cam.cx) * ease;
      cam.cy += (ty - cam.cy) * ease;
    } else {
      cam.cx = shrine.board.width / 2;
      cam.cy = shrine.board.height / 2 + 0.5;
    }
  }
  const dt = Math.min(100, now - followAt);
  followAt = now;
  stepIsleZoom(now);
  cam.clamp(shrine.board);
  if (isleZoom) isleZoom.last = { cx: cam.cx, cy: cam.cy, scale: cam.scale };
  const flames = new Map<number, Flame>(room.players.map((p) => [p.id, p.flame]));
  const lit = document.body.classList.contains("touch") ? padTarget() : hoverWisp;
  if (document.body.classList.contains("touch")) {
    const p = snap.players.find((q) => q.id === me);
    const w = snap.wisps.find((q) => q.id === lit);
    const reach = (p?.mode === "push" ? PUSH_REACH : PULL_REACH) * (p?.reach ? POWER.reachTimes : 1);
    $("staff").classList.toggle("far", !p || !w || Math.max(Math.abs(w.x - p.x), Math.abs(w.y - p.y)) > reach);
  }
  const st: DrawState = { shrine, prev: prevSnap, snap, t, me, flames, hoverWisp: lit, now, hvAim };
  world.render(st);
  if (loading) return loadDrawn();
  drawOverlay(g, cam, st, (id) => world?.footY(id) ?? 0);
  drawIslePick(g, now, dt);
  if (aim?.hover && mine) aim.ok = powerTarget(aim.kind, !!(snap.bonfire || snap.harvest)) === "player" ? aimPlayer(aim.hover.x + 0.5, aim.hover.y + 0.5, mine) !== null : spotOk(aim.kind, shrine.board, mine, aim.hover) && !(aim.kind === "eye" && snap.harvest && hvQuarterAt(aim.hover.x, aim.hover.y) < 0);
  drawMatch(g, cam, snap, prevSnap, t, now, (id) => world?.wispScreen(id));
  drawFerryTimers(g, t);
  drawRoadMark(g, t, now);
  drawPower(g, cam, shrine.board, snap, prevSnap, t, me, now, aim);
  // On touch, ring the wisp the Staff button will work on.
  const lw = lit !== null && document.body.classList.contains("touch") ? snap.wisps.find((q) => q.id === lit) : null;
  if (lw) {
    const x = lw.px + (lw.x - lw.px) * t + 0.5, y = lw.py + (lw.y - lw.py) * t + 0.5;
    const c = world?.wispScreen(lw.id) ?? cam.toScreen(x, y, 0.75);
    const r = Math.max(16, cam.scale * 0.8);
    g.save();
    g.strokeStyle = mine?.mode === "push" ? "#ff8a8a" : "#ffffffcc";
    g.lineWidth = 2.5;
    g.setLineDash([6, 5]);
    g.lineDashOffset = -now / 60;
    g.beginPath();
    g.arc(c.x, c.y, r, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  if (bigTaps) drawBigTaps(g, mine?.mode === "push", mine?.guild, lit, t, now);
  // The mini-map would give the dark away.
  if (cam.compact && !(snap.power?.dark && snap.power.dark.in === 0)) {
    // Top right, but for a sideways phone: there the thumb buttons reach up that side, so it takes the top left, over the stick.
    const sideways = cam.h < 480 && cam.w > cam.h;
    const w = sideways ? Math.max(64, Math.min(120, cam.h - 56 - 150)) : Math.min(120, cam.w * 0.3);
    minimapRect = sideways ? { x: 10, y: 56, w, h: w } : { x: cam.w - w - 10, y: 64, w, h: w };
    drawMinimap(g, cam, st, minimapRect);
  }
}
requestAnimationFrame(frame);

// ------------------------------------------------------------------ previews, loading and performance

let lastDrawn = 0;
let roundHold = 0;

/** The still picture of a shrine (public/previews/, made by tools/previews.cjs), over the 3D canvas; null takes it down. */
let previewOf: string | null = null;
function showPreview(id: string | null) {
  if (id === previewOf) return;
  previewOf = id;
  const el = $("preview");
  el.hidden = !id;
  if (id) el.style.backgroundImage = `url("previews/${id}.webp")`;
}

/** The loading note: its words, and how full the bar is (null: no bar yet, the build has no steps to count). */
let loadShown = "";
function showLoad(text: string | null, frac: number | null = null) {
  const key = text === null ? "" : `${text}|${frac === null ? "" : Math.round(frac * 100)}`;
  if (key === loadShown) return;
  loadShown = key;
  const el = $("loadbar");
  el.hidden = text === null;
  if (text === null) return;
  $("loadbar-text").textContent = text;
  el.classList.toggle("nobar", frac === null);
  $("loadbar-fill").style.width = `${Math.round(Math.max(0, Math.min(1, frac ?? 0)) * 100)}%`;
}

/** Tell the player, once, about files that failed to load: the map still plays, but may look bare. */
function reportLoadFailures() {
  const bad = loadState().failed;
  if (!bad.length) return;
  toast(`${bad.length} piece${bad.length > 1 ? "s" : ""} of the map didn't load (${bad.slice(0, 2).join(", ")}${bad.length > 2 ? "…" : ""}). It may look bare.`);
  clearLoadFailures();
}

/** How far along the files asked for since `base` are, as words and a fraction. */
function loadProgress(name: string, base: number): [string, number] {
  const ls = loadState();
  const want = Math.max(1, ls.asked - base), got = Math.max(0, Math.min(want, ls.done - base));
  return [`Loading ${name} · ${got} of ${want}`, got / want];
}

/**
 * The lobby: the picked shrine's picture, at once. Behind it the 3D shrine is built once the vote
 * has rested on it for a moment (how long is the Performance slider's), then a frame is drawn now
 * and then while its models arrive, so the round opens without a wait. After that nothing is drawn
 * at all, unless the slider is at Max, where the live shrine takes over from the picture.
 */
let lobbyKey = "";
let lobbySince = 0;
let lobbyDrawn = 0;
let lobbyBase = 0;
let lobbyStage: "wait" | "note" | "load" | "ready" = "wait";
function drawLobby(now: number) {
  if (!room) return;
  const shrine = shrineFor(room.shrine, room.teams);
  const key = `${room.shrine}~${room.teams}`;
  if (key !== lobbyKey) {
    lobbyKey = key;
    lobbySince = now;
    lobbyStage = "wait";
    showLoad(null);
  }
  const p = perf();
  if (lobbyStage !== "ready" || !p.liveLobby) showPreview(room.shrine);
  if (lobbyStage === "wait") {
    if (!p.preload || now - lobbySince < p.preload * 1000) return;
    // One frame with the note up before the build, which holds the page still.
    lobbyStage = "note";
    lobbyBase = loadState().done;
    askModels();
    return showLoad(`Building ${shrine.name}…`, null);
  }
  if (lobbyStage === "note") {
    drawBackdrop(now);
    lobbyDrawn = now;
    lobbyStage = "load";
    return;
  }
  if (lobbyStage === "load") {
    if (loadState().busy) {
      // Models still arriving: draw now and then, so each is compiled and sent to the GPU as it lands.
      if (now - lobbyDrawn > 800) {
        drawBackdrop(now);
        lobbyDrawn = now;
      }
      return showLoad(...loadProgress(shrine.name, lobbyBase));
    }
    drawBackdrop(now);
    lobbyStage = "ready";
    showLoad(null);
    reportLoadFailures();
    return;
  }
  if (!p.liveLobby) return;
  showPreview(null);
  drawBackdrop(now);
}

/**
 * Loading a round's map behind the loading screen. `loadStep` says whether to draw this frame: the first one builds the
 * map and holds the page still, so the screen gets a moment to show first, and after that a frame now and then is enough
 * for each model to be compiled and sent to the GPU as it lands. `loadDrawn` follows a drawn frame. The map is
 * loaded after two in a row with no file on its way (a model that arrives can ask for more).
 */
let loadKey = "";
let loadSince = 0;
let loadLast = 0;
let loadBase = 0;
let loadQuiet = 0;
function loadStep(now: number, built: boolean): boolean {
  if (!room || !snap || loadedMap === mapKey(room)) return false;
  if (loadKey !== mapKey(room)) {
    loadKey = mapKey(room);
    loadSince = now;
    loadQuiet = 0;
    loadBase = loadState().done;
    showLoad(null);
    askModels();
    musterBar(0, "Building the map");
    return false;
  }
  if (now - loadSince < 120) return false;
  if (built && loadState().busy) {
    const [, frac] = loadProgress("", loadBase);
    musterBar(frac, `${Math.floor(frac * 100)}%`);
    if (now - loadLast < 500) return false;
  }
  loadLast = now;
  return true;
}
function loadDrawn() {
  if (!room) return;
  loadQuiet = loadState().busy ? 0 : loadQuiet + 1;
  if (loadQuiet < 2) return;
  loadedMap = mapKey(room);
  loadKey = "";
  musterBar(1, "100%");
  link?.send({ t: "loaded" });
  reportLoadFailures();
}

/** In a round: a slim note while the last of the shrine's models arrive, and word of any that failed. */
let roundBase = -1;
function roundLoad(name: string) {
  const ls = loadState();
  if (!ls.busy) {
    if (roundBase >= 0) {
      roundBase = -1;
      showLoad(null);
      reportLoadFailures();
    } else if (loadShown) showLoad(null);
    return;
  }
  if (roundBase < 0) roundBase = ls.done;
  showLoad(...loadProgress(name, roundBase));
}

/** Big taps: a dashed ring around each wisp showing its click target. Ones your staff can work now are bright; the hovered one is solid. */
function drawBigTaps(g: CanvasRenderingContext2D, push: boolean, guild: number | undefined, hover: number | null, t: number, now: number) {
  if (!snap) return;
  const r = bigTapRadius();
  g.save();
  g.lineWidth = 2;
  for (const w of snap.wisps) {
    const x = w.px + (w.x - w.px) * t + 0.5, y = w.py + (w.y - w.py) * t + 0.5;
    const c = world?.wispScreen(w.id) ?? cam.toScreen(x, y, 0.75);
    const usable = push || w.guild === guild;
    const on = w.id === hover;
    g.strokeStyle = push ? (usable ? "#ff8a8ad0" : "#ff8a8a50") : usable ? "#ffffffe0" : "#ffffff55";
    g.lineWidth = on ? 3.5 : 2.5;
    g.setLineDash(on ? [] : [5, 5]);
    g.lineDashOffset = -now / 80;
    g.beginPath();
    g.arc(c.x, c.y, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

if (reelCapture) askModels();
armOffspringSfx();
armMusic([...document.querySelectorAll<HTMLButtonElement>(".music-toggle")]);
render();

const urlCode = new URLSearchParams(location.search).get("room") ?? /^#room-([a-z]{4})$/i.exec(location.hash)?.[1] ?? null;
if (urlCode && /^[a-z]{4}$/i.test(urlCode)) {
  $<HTMLInputElement>("code").value = urlCode.toUpperCase();
  if (nameInput.value && !onSharedPage()) connectOnline(urlCode.toUpperCase(), playerName());
}

// Read-only hook for the browser smoke test (tools/smoke.cjs).
(window as unknown as { lanternfall: object }).lanternfall = {
  /** ?reelcapture only: draw reel beat `i` at `ms` on the clock (tools/reel-capture.cjs). */
  reelFrame: (i: number, ms: number, shrine?: string, close?: { x: number; y: number; zoom: number }) => {
    if (!reelCapture) return;
    beat = i;
    captureShrine = shrine ?? null;
    captureClose = close ?? null;
    drawBackdrop(ms);
  },
  snap: () => snap,
  room: () => room,
  me: () => me,
  toScreen: (x: number, y: number) => cam.toScreen(x, y),
  /** ?reelcapture only: every shrine's id, and whether the 3D view still has files on the way (tools/previews.cjs). */
  shrines: () => allShrines().map((s) => s.id),
  loading: () => loadState().busy,
  /** What the last 3D frame cost: triangles, draw calls, point lights. */
  drawStats: () => world?.drawStats() ?? null,
};

// ------------------------------------------------------------------ dev bug notes
// F1 in `npm run dev` builds only; see src/client/devnotes.ts. Other builds drop all of this.

/** Left out of the engine dump: the shrine's static layout (rebuilt from its id) and callbacks. */
const DUMP_SKIP = new Set(["shrine", "send", "clock", "stop", "makeToken", "token"]);

if (__DEV_NOTES__) {
  installDevNotes({
    canvases: () => [canvas, overlay],
    requestFrame: (done) => void (devFrame = done),
    state: () => {
      const you = snap?.players.find((p) => p.id === me);
      return {
        screen: !room ? "home" : room.phase,
        practice,
        room: room && {
          code: practice ? "practice" : room.code,
          phase: room.phase,
          shrine: room.shrine,
          teams: room.teams,
          players: room.players,
          lastScores: room.lastScores,
        },
        tick: snap?.tick ?? null,
        scores: snap?.scores ?? null,
        you: you ?? null,
        players: snap?.players ?? null,
        wisps: snap?.wisps ?? null,
        camera: { cx: cam.cx, cy: cam.cy, scale: cam.scale, follow: cam.follow, w: cam.w, h: cam.h, compact: cam.compact },
        hud: document.querySelector<HTMLElement>("#play:not([hidden]) .hud")?.innerText.replace(/\s+/g, " ").trim() ?? null,
        bigTaps,
        touch: document.body.classList.contains("touch"),
        debugPanelOpen: !$("debug").hidden,
        botLog: debugLog.slice(-40),
        recentTicks: devTicks.slice(),
        // Practice runs the whole Room in this page, so its engine can be saved in full: every
        // wisp's grip and target, queued commands, gates and moss, and the RNG's state, which
        // with the tick replays the rest of the round exactly. Online, the server holds these.
        engine: devPracticeRoom ? dump(devPracticeRoom, DUMP_SKIP) : "online round: the server holds the engine; see players, wisps and recentTicks",
      };
    },
  });
}

// ------------------------------------------------------------------ debug overlay
// Press ` during a round to see each bot's level, role, half or home square and what it's
// doing, with a log of the changes.

const debugLog: string[] = [];
const lastBot = new Map<number, string>();
let lastMode = "";
let lastDebugTick = 0;

function toggleDebug() {
  const d = $("debug");
  d.hidden = !d.hidden;
}

function debugTick(s: GameSnapshot, bots: BotDebug[]) {
  const t = `t${String(s.tick).padStart(3, "0")}`;
  const log = (line: string) => {
    debugLog.push(`${t} ${line}`);
    if (debugLog.length > 400) debugLog.splice(0, debugLog.length - 400);
  };
  // A new round: start the log afresh.
  if (s.tick < lastDebugTick) {
    lastBot.clear();
    lastMode = "";
    debugLog.length = 0;
  }
  lastDebugTick = s.tick;
  const shrine = room ? shrineFor(room.shrine, room.teams, room.seed) : null;
  const c = shrine?.board.center ?? { x: 0, y: 0 };
  const off = (x: number, y: number) => `(${x - c.x >= 0 ? "+" : ""}${x - c.x},${y - c.y >= 0 ? "+" : ""}${y - c.y})`;
  const you = s.players.find((p) => p.id === me);
  if (you) {
    const mode = `${you.mode}${you.run ? " running" : ""}`;
    if (mode !== lastMode) log(`you: ${mode}`);
    lastMode = mode;
  }
  for (const b of s.banks) log(`banked: ${GUILD_NAMES[b.guild] ?? b.guild} wisp ${b.wisp}`);
  for (const b of bots) {
    const head = `${b.name} [${b.level}] ${b.role}${b.half ? " " + b.half + " half" : ""}${b.home ? " home " + b.home : ""}${b.team ? " with " + b.team : ""}`;
    const was = lastBot.get(b.id);
    const now = `${head} | ${b.intent}`;
    if (was !== now) {
      if (!was || was.split(" | ")[0] !== head) log(`${b.name}: ${head.slice(b.name.length + 1)}`);
      if (b.intent && (!was || was.split(" | ")[1] !== b.intent)) log(`${b.name}: ${b.intent}`);
    }
    lastBot.set(b.id, now);
  }
  const d = $("debug");
  if (d.hidden) return;
  const lines = [`tick ${s.tick}  scores ${s.scores.join(" : ")}`];
  if (you) lines.push(`you: ${off(you.x, you.y)} ${you.mode}${you.run ? " running" : ""}, guild ${GUILD_NAMES[you.guild] ?? you.guild}`);
  for (const b of bots) {
    const p = s.players.find((q) => q.id === b.id);
    lines.push(`${b.name} [${b.level}, ${GUILD_NAMES[b.guild] ?? b.guild}] at ${p ? off(p.x, p.y) : "?"}`);
    lines.push(`  ${b.role}${b.half ? ", " + b.half + " half" : ""}${b.home ? ", home square " + b.home : ""}${b.team ? ", teamed with " + b.team : ""}`);
    lines.push(`  ${b.intent || "-"}`);
  }
  $("debug-state").textContent = lines.join("\n");
  const l = $("debug-log");
  const atEnd = l.scrollTop + l.clientHeight >= l.scrollHeight - 4;
  l.textContent = debugLog.join("\n");
  if (atEnd) l.scrollTop = l.scrollHeight;
}

// For the browser smoke tests (?test in the URL): read the latest snapshot and the camera.
if (new URLSearchParams(location.search).has("test")) (globalThis as Record<string, unknown>).__lanternfall = { snap: () => snap, me: () => me, cam, room: () => practiceRoom, world: () => world };
