// Lanternfall client: home screen, lobby, and the round itself.

import { snapAt as coldSnapAt, stoneTurn } from "../engine/frostfire.js";
import { RUN7 } from "../engine/city.js";
import { shownName } from "../engine/camp.js";
import { Tile, type Board, type Pt } from "../engine/board.js";
import { FOE_ENERGY, Game, LAST_LIGHT, PULL_REACH, PUSH_REACH, ROUND_TICKS, TICK_MS, blowholesOf, dockOf, dockWay, roadEnd, roadGoes, sandbarsFlooded, tideIn, tideTurnsIn, type Action, type GameSnapshot, type Guild } from "../engine/game.js";
import { PERF, clearLoadFailures, loadState, savePerf, savedPerf } from "./loading.js";
import { initMainMenu } from "./main-menu.js";
import { initMenus, isFullGame, keptQuery, toolsOn } from "./menus.js";
import { markPlayed } from "./saves.js";
import { initStoryMenu, storyMenuOpen, syncStoryMenu } from "./story-menu.js";
import { allShrines, inLobby, ringNote, shrineById, shrineFor } from "../engine/maps.js";
import { gateWheels } from "../engine/sluice.js";
import { faceOf as faceFile } from "../engine/moods.js";
import { FILMS, type FilmId } from "../engine/film.js";
import { panelFace } from "./face-panels.js";
import { faceAhead, showFace } from "./face-img.js";
import { filmAhead, filmCovers, filmPlay, filmWatch, filmsOn } from "./film.js";
import { FLAMES, FLAME_COLORS, type BotDebug, type BotLevelName, type LobbyPlayer, type ClientMsg, type Flame, type MatchMode, type RoomView, type ServerMsg, type StoryLine, type StoryView, secondsRange } from "../engine/protocol.js";
import { Room } from "../server/room.js";
import { LessonRoom } from "../server/lesson.js";
import { GrannyRoom, lineTicks } from "../server/granny.js";
import { stillMs } from "../engine/stills.js";
import { stillNames, StillsPanel } from "./stills.js";
import { alarmCards, riseCard } from "./alarm.js";
import { RaceRoom } from "../server/race.js";
import { DyingRoom } from "../server/dying.js";
import { SieveRoom } from "../server/sieve.js";
import { RescueRoom } from "../server/rescue.js";
import { RESCUE } from "../engine/rescue.js";
import { ShipRoom } from "../server/shiphome.js";
import { SHIP, SHIP_DECK, shipReach } from "../engine/shiphome.js";
import { DYING } from "../engine/dying.js";
import { PondRoom, answersTap } from "../server/pond.js";
import { CampRoom } from "../server/camp.js";
import { DayRoom } from "../server/day.js";
import { DayWalkRoom } from "../server/daywalk.js";
import { DAYWALK, inZone } from "../engine/daywalk.js";
import { WALK_BOARDS } from "../engine/daywalk-boards.js";
import { ArrivalRoom } from "../server/arrival.js";
import { StreetRoom } from "../server/street.js";
import { CityWalkRoom } from "../server/citywalk.js";
import { BeaconRoom } from "../server/beacon.js";
import { BEACON } from "../engine/beacon.js";
import { HouseRoom } from "../server/house.js";
import { HouseNightRoom } from "../server/house-night.js";
import { CrossingRoom } from "../server/crossing.js";
import { StreetNightRoom } from "../server/street-night.js";
import { PickersRoom } from "../server/pickers.js";
import { HuntersRoom } from "../server/hunters.js";
import { BazaarRoom, newPurse, type BazaarPurse, type StallBack, type StallLevel } from "../server/bazaar.js";
import { BAZAAR } from "../engine/bazaar.js";
import { TownRoom } from "../server/town.js";
import { TOWN, crossDay, readTown, streetDay, tally, type TownPlace, type TownState } from "../engine/town.js";
import type { PlaceId } from "../engine/crossing.js";
import { EdgeRoom } from "../server/edge.js";
import { HallsRoom } from "../server/halls.js";
import { FallenRoom } from "../server/fallen.js";
import { CROSSING, PLACES } from "../engine/crossing.js";
import { HOUSE } from "../engine/house.js";
import { LOWGROUNDS, jumpList } from "../engine/lowgrounds.js";
import { TeaserRoom } from "../server/teaser.js";
import { TEASER, teaserOrder } from "../engine/teaser.js";
import { StreetLampRoom, streetLampDialsOff } from "../server/street-lamp.js";
import { STREET, STREET_LAMP, STREET_NIGHT3 } from "../engine/street.js";
import { LANTERN } from "../engine/city8.js";
import { ARRIVAL } from "../engine/arrival.js";
import { HubRoom } from "../server/hub.js";
import { HUB } from "../engine/hub.js";
import { DAYWALK_LOOK } from "./daywalk-dress.js";
import { Night2Room } from "../server/night2.js";
import { NIGHT2 } from "../engine/night2.js";
import { DAY, DAY_LAMPS } from "../engine/day.js";
import { Run2Room } from "../server/run2.js";
import { TrialRoom } from "../server/trial.js";
import { Run1Room } from "../server/run1.js";
import { BorderRoom } from "../server/border.js";
import { RoadWalkRoom } from "../server/roadwalk.js";
import { BORDER } from "../engine/border.js";
import { ROADWALK } from "../engine/roadwalk.js";
import { EARNED, skinById } from "../engine/skins.js";
import { earn, ownSkins, wearSkin, wornSkin } from "./skins.js";
import { BORDER_LOOK, FEN_FLARE } from "./border-dress.js";
import { Run5Room, Run6Room, WaysideRoom } from "../server/wayside.js";
import { CAMPS, RUN5, RUN6 } from "../engine/wayside.js";
import { applyP2, hasDebugRun, initWaysideDebug, saveRecording, type DebugRoom } from "./wayside-debug.js";
import { CITY_CAST, cityBell, cityCam, cityDusk, cityHud, cityRoom, cityZoom, type CityRunRoom } from "./city-run.js";
import { city9Key, city9Looks } from "./city9-run.js";
import { RUN9_WORDS } from "../engine/city9.js";
import { RUN1 } from "../engine/run1.js";
import { RUN2, run2Lights } from "../engine/run2.js";
import { TRIAL } from "../engine/trial.js";
import { p2AirOf, p2Bed, p2CurfewBell, p2RoadWarn, p2Rush } from "./part2-beds.js";
import { campSfx, p2Air, p2Fire, p2Once, p2SfxLoad, p2YardFire, run1Sfx, run2Sfx } from "./part2-sfx.js";
import { PART2_MUSIC, campMusic, heldLow, run2Music, sceneDuck, sceneLevel, sceneMusic, scenePreload, sceneRelease, sceneStop, RUN_MUSIC, hasOwnTune, runMusic } from "./part2-music.js";
import { fbBed, fbBedOff, fbDuck, fbOnce, fbSfxLoad } from "./fb-sfx.js";
import { JobRoom } from "../server/job.js";
import { WALKS } from "../engine/walks.js";
import { loadOpt, loadProgress, reach, resetOpts, resetProgress, saveOpt } from "./progress.js";
import { RematchRoom } from "../server/rematch.js";
import { REMATCH } from "../engine/rematch.js";
import { CoveRoom } from "../server/cove.js";
import { FightRoom } from "../server/offspring.js";
import { OFFSPRING } from "../engine/offspring.js";
import { COVE } from "../engine/cove.js";
import { KiteRoom } from "../server/kite.js";
import { TidepoolRoom } from "../server/tidepool.js";
import { TIDEPOOL } from "../engine/tidepool.js";
import { MossRoom } from "../server/mosshollow.js";
import { MOSS } from "../engine/mosshollow.js";
import { KITE } from "../engine/kite.js";
import { THOUGHTS, silentThought } from "../engine/voiced.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { CONTROLS, hintSeen, markHint, resetHints } from "./controls.js";
import { StoryRoom } from "../server/story.js";
import { Kitchen } from "./kitchen.js";
import { dreamEdge } from "./dream-edge.js";
import { DREAM, EVENING, GLOW, HELD, MENU_RUNS, MORNING, OPTIONAL_RUNS, PART1, SUPPER, finishPlace, loadFar, loadPlace, pieceIndex, pieceOfRun, pieceOfWalk, savePlace, type Held, type Piece } from "./part1.js";
import { HELD2, PASTS, PART2, PASSED2, finishPlace2, loadPlace2, piece2Index, piece2OfRun, savePlace2, unsaidName } from "./part2.js";
import { panelsFresh, panelsWatch, wideLine, wideOff, wideSlot } from "./panels.js";
import { walkStep, type Walker } from "./walk-steps.js";
import { fenHoodFigure, eyesDrawn, run2SceneEye } from "./run2-scene.js";
import { card as storyCard, ENDING, KindlingEnding, lanternCard } from "./ending.js";
import { buildTesting } from "./testing.js";
import * as sound from "./sound.js";
import { fightMusic, fightMusicDuck, fightOnce } from "./fight-music.js";
import { offspringSfx, playFightSound } from "./offspring-sfx.js";
import { initFightDebug } from "./fight-debug.js";
import { CAST_SCALE, Camera, GUILD_COLORS, GUILD_NAMES, World, drawMinimap, drawOverlay, loadModels, loadOffspringModel, loadTokenModels, hoodCast, arrivalCast, catchCast, cityCast, sitCast, run5Cast, run6Cast, type DrawState } from "./view3d.js";
import { ITEM_PRESETS, ITEM_WEIGHT, MULTICAST_NOTCHES, matchPreset, multicastWeights, type ItemPreset, POWER_BLURBS, POWER_COLORS, POWER, POWER_KINDS, POWER_NAMES, TOKEN_RATES, defaultItems, powerTarget, spotOk, type ItemSettings, type PowerKind, type UseItem } from "../engine/powerups.js";
import { drawMatch, drawPower, type Aim } from "./powerfx.js";
import { ringOnScreen, staffChoices, unhiddenWisps } from "./focus.js";
import { armOffspringSfx, circleSounds, beamSound, blowholeSounds, offspringSounds, sluiceSounds } from "./offspringSfx.js";
import { armMusic, setIntense, setMuffle, setMusic } from "./music.js";
import { hostRoom, joinRoom, onSharedPage } from "./roomnet.js";
import { islePicked, isleShape } from "./islePick.js";
import { FERRY, ferryBerth, ferryRound, SHADES, HARVEST, inSweep, ISLE0, MASK, MASK_KINDS, MASK_TIME, oppositeIsle, PLAZA, quarterFacing, quarterOf, ROAD, roadDone, SWEEP, type MaskKind } from "../engine/harvest.js";
import { filmRound, ReelLife, type FilmRound, type ReelLifeKind } from "./reelLife.js";
import { reelVideo } from "./reelVideo.js";
import { othersWaited, startLabel, waitingLine } from "./muster.js";
import { dump, installDevNotes } from "./devnotes.js";
import { closeInventory, inventoryOpen, openInventory, pickupName, pickupNote, toggleInventory } from "./inventory.js";
import { MEAL } from "../engine/meal.js";

// One way of eating for every offspring (engine/meal.ts), on by default: `?meal=0` turns it off to compare.
if (new URLSearchParams(location.search).get("meal") === "0") MEAL.on = false;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
// Which home menu this link opens: multiplayer only (/) or the full game (/full). See client/menus.ts.
if (isFullGame()) initMainMenu();
initMenus();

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
      // The round is over (Ladi, 26 Nov): whatever was still waiting to be said goes, and at the run's
      // end the voice still talking stops too, so the end's own lines are heard at once.
      if (was === "playing" && room.phase !== "playing") dropBarks(room.phase === "results");
      if (room.story) storyPhaseSound(was);
      placeView(!!room.story?.pond || !!room.story?.camp, !!room.story?.pond?.leaving);
      openKitchen();
      noteProgress();
      noteOpt();
      chainWatch();
      render();
      break;
    }
    case "tick":
      noteTokens(snap, m.snap);
      prevSnap = snap && snap.tick === m.snap.tick - 1 ? snap : null;
      // Banked wisps waiting to come back (Granny's rim, run 4's waves) aren't on the board.
      if (m.snap.wisps.some((w) => w.away)) m.snap = { ...m.snap, wisps: m.snap.wisps.filter((w) => !w.away) };
      snap = m.snap;
      ferryRiders(m.snap);
      harvestNews(prevSnap, m.snap);
      iceNews(prevSnap, m.snap);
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
      if (room?.story) storyTickSound(m.snap);
      renderHud();
      break;
    case "say":
      for (const l of m.lines) sayLine(l);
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
    ws.send(JSON.stringify({ t: "hello", name, token, loads: true, skin: wornSkin(toolsOn()) } satisfies ClientMsg));
  };
  ws.onmessage = (e) => onServer(JSON.parse(String(e.data)) as ServerMsg);
  ws.onclose = () => {
    if (link?.close !== closeIt) return;
    toast(open ? "Disconnected. Reconnecting…" : "Couldn't reach the room.");
    setTimeout(() => link?.close === closeIt && connectOnline(code, name), 1500);
  };
  const closeIt = () => ws.close();
  panelsFresh();
  link = { send: (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)), close: closeIt };
  history.replaceState(null, "", `?room=${code}`);
}

/** Solo practice runs the same Room in the page, with no server at all. */
let practiceRoom: Room | null = null;
function connectPractice(name: string) {
  practice = true;
  stallRound = null;
  const r = new Room("SOLO");
  practiceRoom = r;
  if (__DEV_NOTES__) devPracticeRoom = r;
  const conn = r.connect((m) => queueMicrotask(() => onServer(m)));
  panelsFresh();
  link = { send: (m) => conn.message(JSON.stringify(m)), close: () => conn.close() };
  link.send({ t: "hello", name, loads: true, skin: wornSkin(toolsOn()) });
  link.send({ t: "bot", guild: 1, level: botLevel() });
}

let storyRoom: LessonRoom | StoryRoom | GrannyRoom | PondRoom | CampRoom | DayRoom | DayWalkRoom | RoadWalkRoom | ArrivalRoom | HubRoom | StreetRoom | CityWalkRoom | HouseRoom | BeaconRoom | StreetNightRoom | PickersRoom | HuntersRoom | BazaarRoom | TownRoom | EdgeRoom | HallsRoom | FallenRoom | HouseNightRoom | CrossingRoom | StreetLampRoom | TeaserRoom | Night2Room | JobRoom | RaceRoom | DyingRoom | SieveRoom | RescueRoom | ShipRoom | RematchRoom | CoveRoom | KiteRoom | TidepoolRoom | MossRoom | FightRoom | Run2Room | Run1Room | BorderRoom | WaysideRoom | TrialRoom | CityRunRoom | null = null;

/** Part 2's camp walk: in the chain, its last tap goes on to the ask. */
function campRoom() {
  const r = new CampRoom();
  r.chain = chainAt >= 0 && chainBack === null;
  r.film = filmsOn();
  // For the screenshot scripts, as the fight's room is (window.lfFightRoom).
  (window as unknown as { lfCampRoom: CampRoom }).lfCampRoom = r;
  return r;
}

/** Part 2's day passing into dusk at the camp: in the chain, its end goes on. ?p2=key:val overrides DAY (dots for nested keys; runday.key names it). */
/** The cold at the sign on the day walk: a frost tint at the screen's edges, as strong as the room says (0 to 1). */
function coldTint(k: number) {
  let el = document.getElementById("cold");
  if (!el) {
    if (k <= 0) return;
    el = document.createElement("div");
    el.id = "cold";
    el.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:5;transition:opacity .6s;box-shadow:inset 0 0 22vmin 6vmin rgba(156,196,255,.75);background:rgba(120,160,220,.10)";
    document.body.append(el);
  }
  el.style.opacity = String(Math.max(0, Math.min(1, k)));
}

let arrivalZoomed: object | null = null;
/** Part 2's arrival at the wreck city: the hand-over, on the city's board. */
function arrivalRoom() {
  const r = new ArrivalRoom();
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfArrivalRoom: ArrivalRoom }).lfArrivalRoom = r;
  return r;
}

/** What the hub keeps between its visits (this browser): the questions asked, and whether he found the sign on the day walk. */
const HUB_KEY = "lf-p2-hub";
function hubKept(): { asked: string[]; sign: boolean } {
  try {
    const k = JSON.parse(localStorage.getItem(HUB_KEY) || "{}") as { asked?: unknown; sign?: unknown };
    return { asked: Array.isArray(k.asked) ? k.asked.filter((a): a is string => typeof a === "string") : [], sign: !!k.sign };
  } catch {
    return { asked: [], sign: false };
  }
}
function hubKeep(k: Partial<{ asked: string[]; sign: boolean }>) {
  try {
    localStorage.setItem(HUB_KEY, JSON.stringify({ ...hubKept(), ...k }));
  } catch {
    // No storage: the list starts over each visit.
  }
}
let hubZoomed: object | null = null;
/** The city run the eye was last put on him for (once a run). */
let cityOpened: object | null = null;
let hubAskedN = -1;
/** The hub visit he stepped out of onto the street (engine/street.ts), so the hub he comes back into does not open over again; and when the page last hopped between the two. */
let hubBack = 0;
let streetHop = -1e9;
let streetZoomed: object | null = null;
let streetGame = false;
function streetRoom(n: 2 | 3) {
  // Night 3 has Zohra's lantern and the dead lamp: run 9's own room on the street (server/street-lamp.ts).
  const r = n === 3 && STREET_LAMP.on > 0 ? new StreetLampRoom() : new StreetRoom(n);
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfStreetRoom: StreetRoom | StreetLampRoom }).lfStreetRoom = r;
  return r;
}
/** For the build's own checks: straight onto the street's night. */
(window as unknown as { lfStreet: (n: 2 | 3) => void }).lfStreet = (n) => (link?.close(), connectStory(playerName(), n === 2 ? "street2c" : "street3c"));
/** Part 2's hub, the Fixer's place: a visit between the city's jobs. */
function hubRoom(n: 1 | 2 | 3 | 4) {
  // The first night starts the list over.
  if (n === 1) hubKeep({ asked: [] });
  const k = hubKept();
  const r = new HubRoom(n, { asked: k.asked, gate: true, sign: k.sign, back: hubBack === n });
  hubBack = 0;
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfHubRoom: HubRoom }).lfHubRoom = r;
  return r;
}

/** Part 2's day walk between runs 5 and 6, one stretch of it. */
function dayWalkRoom(n: 1 | 2 | 3 | 4) {
  const r = new DayWalkRoom(n);
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfDayWalkRoom: DayWalkRoom }).lfDayWalkRoom = r;
  return r;
}

function dayRoom() {
  applyP2("day", DAY);
  const r = new DayRoom();
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfDayRoom: DayRoom }).lfDayRoom = r;
  return r;
}

/** Part 2's run 1: in the chain, the lamps coming in go on to the scene where they find him. */
function run1Room() {
  const r = new Run1Room();
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfRun1Room: Run1Room }).lfRun1Room = r;
  return r;
}

/**
 * Part 2's border run, lighting the road with Fen. ?p2=key:val overrides BORDER (dots for nested keys; runborder.key
 * names it), ?p2=auto:1 lets the stand-in play him. Always recorded; ?rec=1 puts "Save recording" on screen.
 */
let cameFromDay = false;
/** The border run's coin count, top right under the pips: shown once one is found. */
function borderCoin(n: number) {
  let e = document.getElementById("border-coin");
  if (!n) return void (e && (e.hidden = true));
  if (!e) {
    e = document.createElement("div");
    e.id = "border-coin";
    e.style.cssText = "position:fixed;right:10px;top:56px;z-index:40;padding:4px 10px;border-radius:12px;background:rgba(20,16,10,.72);border:1px solid #f3c86a;color:#ffe08a;font:600 14px system-ui,sans-serif;pointer-events:none";
    document.body.append(e);
  }
  e.hidden = false;
  e.textContent = `Coin found: ${n}`;
}
const BORDER_KEY = "lf-p2-border";
/** What the page keeps of the border run: coin found (kept after a loss, it does not lie there again) and the posts he lit full (the walk afterwards lights those). */
function borderKept(): { found: string[]; route: string[] } {
  try {
    const k = JSON.parse(localStorage.getItem(BORDER_KEY) ?? "{}") as Partial<{ found: string[]; route: string[] }>;
    return { found: Array.isArray(k.found) ? k.found.map(String) : [], route: Array.isArray(k.route) ? k.route.map(String) : [] };
  } catch {
    return { found: [], route: [] };
  }
}
function borderKeep(k: Partial<{ found: string[]; route: string[] }>) {
  try {
    localStorage.setItem(BORDER_KEY, JSON.stringify({ ...borderKept(), ...k }));
  } catch {
    /* no storage: nothing is kept */
  }
}
/** Part 2's open walk from the yard to run 5 (server/roadwalk.ts): a rough version on a plain board. ?p2=key:val sets ROADWALK's dials. */
/** The open walk's trail: the finds taken in any play on this device (TRAIL ids). */
const TRAIL_KEY = "lf-trail";
function trailKept(): string[] {
  try {
    const k = JSON.parse(localStorage.getItem(TRAIL_KEY) ?? "[]") as unknown;
    return Array.isArray(k) ? k.map(String) : [];
  } catch {
    return [];
  }
}
let trailHad: Set<string> | null = null;
function trailKeep(found: readonly string[]) {
  const had = (trailHad ??= new Set(trailKept()));
  if (found.every((id) => had.has(id))) return;
  for (const id of found) if (!had.has(id)) had.add(id), pickupName(id) && pickupNote(pickupName(id)!);
  try {
    localStorage.setItem(TRAIL_KEY, JSON.stringify([...had]));
  } catch {
    // (Private browsing: nothing kept.)
  }
}

/** What Rook carries, for the inventory (client/inventory.ts): the road's trail and the border's coin, as kept on this device. */
const carriedNow = () => ({ trail: trailKept(), coin: borderKept().found, perPile: ROADWALK.trail.fragments });
/** The Items button and I: story mode only, while a room is in play. */
const itemsUp = () => !!storyRoom && !!room?.story && room.phase === "playing";

function roadWalkRoom() {
  const r = new RoadWalkRoom();
  r.trailKept = trailKept();
  r.chain = chainAt >= 0 && chainBack === null;
  applyP2("roadwalk", ROADWALK);
  (window as unknown as { lfRoadWalk: RoadWalkRoom }).lfRoadWalk = r;
  return r;
}
/** Part 3's lowgrounds city as a rough walk (server/citywalk.ts). ?p3=pace:1 sets his pace (1, 1.5 or 1.75 of a run's beat). */
let cityWalk: CityWalkRoom | null = null;
function cityWalkRoom() {
  const r = new CityWalkRoom();
  const pace = Number(new URLSearchParams(location.search).get("p3")?.match(/pace:([\d.]+)/)?.[1]);
  if (pace > 0) r.pace = pace;
  (window as unknown as { lfCityWalk: CityWalkRoom }).lfCityWalk = cityWalk = r;
  return r;
}
/** Part 3's beacon (server/beacon.ts), a rough. */
let beaconR: BeaconRoom | null = null;
function beaconRoom() {
  const r = new BeaconRoom();
  (window as unknown as { lfBeacon: BeaconRoom }).lfBeacon = beaconR = r;
  return r;
}
/** The beacon's own small panel: the fire (its glow against the steady and high marks), the cold's hint, a word when a try is
 * lost, and a debug row (it is reached only from the debug list). When he leaves it steady, the fire as he left it is kept on the
 * device for the night (lf.beacon.left). */
function beaconHud(b: NonNullable<RoomView["story"]>["beacon"] | undefined) {
  let el = document.getElementById("beacon-hud");
  if (!b) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "beacon-hud";
    el.style.cssText = "position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:30;display:flex;flex-direction:column;align-items:center;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:260px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.72)">
        <div style="display:flex;justify-content:space-between;opacity:.85"><span>The beacon</span><span class="bh-read"></span></div>
        <div style="position:relative;height:12px;margin-top:6px;border-radius:6px;background:#2b2620;overflow:hidden">
          <div class="bh-fill" style="position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#b4582a,#ffcf6a)"></div>
          <div class="bh-steady" style="position:absolute;top:0;bottom:0;width:2px;background:#fff8"></div>
          <div class="bh-high" style="position:absolute;top:0;bottom:0;width:2px;background:#fff8"></div>
        </div>
      </div>
      <div class="bh-hint" style="display:none;max-width:320px;padding:6px 10px;border-radius:8px;background:rgba(14,12,10,.72);text-align:center"></div>
      <div class="bh-debug" style="display:flex;gap:6px;pointer-events:auto">
        <button data-d="restart">From the top</button><button data-d="road">Skip the road</button><button data-d="steady">Fire to steady</button>
      </div>`;
    document.body.append(el);
    el.querySelectorAll<HTMLButtonElement>("button[data-d]").forEach((x) => (x.onclick = () => beaconR?.debug(x.dataset.d!)));
  }
  const f = b.fire, pc = (n: number) => `${Math.max(0, Math.min(100, (n / f.of) * 100))}%`;
  el.querySelector<HTMLElement>(".bh-fill")!.style.width = pc(f.glow);
  el.querySelector<HTMLElement>(".bh-steady")!.style.left = pc(f.steady);
  el.querySelector<HTMLElement>(".bh-high")!.style.left = pc(f.high);
  el.querySelector<HTMLElement>(".bh-read")!.textContent = (f.level === "high" ? "High" : f.level === "steady" ? "Steady" : "Low") + (f.flare ? ", flaring" : "") + ` · fed ${b.feeds}`;
  // Rough words, not the story thread's: the cold's hint is the brief's; the rest only say what happened.
  const why = b.lost === "out" ? "The beacon went out." : b.lost === "cold" ? "Too cold." : b.lost === "knocked" ? "Knocked down in their path." : b.lost === "caught" ? "Its gaze caught him." : b.lost === "seen" ? "It had him. Back at the last lit post." : "";
  // The lantern rule: the road's meter is full and something is coming (the build's words).
  const coming = b.coming && !b.lost ? (b.coming.out ? "Something has come out of the dark for the lantern." : "Something out in the dark saw the lantern.") : "";
  const hint = el.querySelector<HTMLElement>(".bh-hint")!, text = why || coming || (b.hint !== undefined && b.warmth < 1 ? BEACON.hint : "");
  hint.style.display = text ? "block" : "none";
  hint.textContent = text;
  if (b.left) {
    const keep = JSON.stringify(b.left);
    if (localStorage.getItem("lf.beacon.left") !== keep) localStorage.setItem("lf.beacon.left", keep);
  }
}
/** Part 3's ranking house by day (server/house.ts), a rough. */
let houseR: HouseRoom | null = null;
function houseRoom() {
  const r = new HouseRoom();
  (window as unknown as { lfHouse: HouseRoom }).lfHouse = houseR = r;
  return r;
}
/** Part 3's crossing at night (server/crossing.ts), a rough. */
let crossR: CrossingRoom | null = null;
function crossingRoom() {
  const r = new CrossingRoom();
  // What the town hands the night: the places helped, the fire, the beacon's posts (a town that has been walked).
  if (hasTown()) r.preset(crossDay(loadTown()));
  (window as unknown as { lfCrossing: CrossingRoom }).lfCrossing = crossR = r;
  return r;
}
const CROSS_LOSS = { gate: "One reached the small gate.", caught: "Its gaze held you." } as const;
const PLACE_NAME = { pickers: "Pickers", hunters: "Hunters", fallen: "Fallen", edge: "Edge watch", halls: "Growing halls" } as const;
/** The crossing's panel: the door-lights by quarter, where he is, the line, and the testing panel (what the day hands it). */
function crossingHud(c: NonNullable<RoomView["story"]>["crossing"] | undefined) {
  let el = document.getElementById("cross-hud");
  let fade = document.getElementById("cross-fade");
  if (!c) return void (el?.remove(), fade?.remove());
  if (!fade) {
    fade = document.createElement("div");
    fade.id = "cross-fade";
    fade.style.cssText = "position:fixed;inset:0;z-index:40;background:#000;opacity:0;pointer-events:none;transition:opacity .45s ease";
    document.body.append(fade);
  }
  const dark = c.lost ? "1" : "0";
  if (fade.style.opacity !== dark) fade.style.opacity = dark;
  if (!el) {
    el = document.createElement("div");
    el.id = "cross-hud";
    el.style.cssText = "position:fixed;left:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:6px">
        <div style="display:flex;justify-content:space-between;opacity:.85"><span class="cr-where"></span><span class="cr-alive"></span></div>
        <div class="cr-qs" style="display:flex;flex-direction:column;gap:3px"></div>
        <div class="cr-line" style="opacity:.85"></div>
      </div>
      <div class="cr-test" style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing: what the day hands the crossing (each starts it again)</div>
        <div class="cr-help" style="display:flex;flex-wrap:wrap;gap:4px"></div>
        <div class="cr-fire" style="display:flex;flex-wrap:wrap;gap:4px"></div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const d = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-d]")?.dataset.d;
      if (d) crossR?.debug(d);
    };
  }
  const dot = (s: string, level: number, flare?: true) => {
    const col = s === "dead" ? "#2b2620" : s === "gutter" ? "#7a4a2a" : level >= 0.99 ? "#ffd27a" : "#c98e3e";
    return `<i style="display:inline-block;width:12px;height:12px;border-radius:6px;margin-left:4px;background:${col};${flare ? "box-shadow:0 0 6px #ffe9b0" : ""}"></i>`;
  };
  const qs = CROSSING.quarters.map((q) => `<div style="display:flex;justify-content:space-between"><span style="opacity:.8">${q.name}</span><span>${c.doors.filter((d) => d.q === q.id).map((d) => dot(d.state, d.level, d.flare)).join("")}</span></div>`).join("");
  const set = (sel: string, html: string) => {
    const n = el!.querySelector<HTMLElement>(sel)!;
    if (n.dataset.h !== html) (n.dataset.h = html), (n.innerHTML = html);
  };
  set(".cr-where", c.where);
  set(".cr-alive", `Door-lights burning: ${c.alive} of ${c.of}`);
  set(".cr-qs", qs);
  const line = c.lost ? CROSS_LOSS[c.lost] : c.end ? `Both gone to the beacon. ${c.end.alive} of ${c.of} door-lights still burning.` : c.thought ? `Rook (draft): "${c.thought}"` : `${c.gone} of 2 gone to the beacon.` + (c.tries ? ` Tries: ${c.tries + 1}.` : "");
  set(".cr-line", line.replace(/[<>&]/g, ""));
  const btn = (d: string, label: string, on: boolean) => `<button data-d="${d}" style="padding:3px 7px;border:0;border-radius:6px;background:${on ? "#e7b45a" : "#3a332b"};color:${on ? "#2a1d0b" : "#f3ead8"}">${label}</button>`;
  set(".cr-help", PLACES.map((p) => btn(`help:${p}`, PLACE_NAME[p], c.day.helped[p])).join("") + btn("help:all", "All", false) + btn("help:none", "None", false));
  set(".cr-fire", btn("fire:steady", "Fire steady", c.day.fire === "steady") + btn("fire:high", "Fire high", c.day.fire === "high") + btn("post:0", "Post 1 lit", c.day.posts[0]) + btn("post:1", "Post 2 lit", c.day.posts[1]) + btn("restart", "From the top", false));
}
/** Part 3's second fight at night, the street outside the house (server/street-night.ts), a rough. */
let streetNR: StreetNightRoom | null = null;
function streetNightRoom() {
  const r = new StreetNightRoom();
  // The hunters' and the edge watch's doors take people in before it starts, if the town saw them helped.
  if (hasTown()) {
    const d = streetDay(loadTown(), 8);
    r.preset({ hunters: d.hunters, edge: d.edge });
  }
  (window as unknown as { lfStreetNight: StreetNightRoom }).lfStreetNight = streetNR = r;
  return r;
}
const STREET_LOSS = { reached: "It reached one of your people.", caught: "Its gaze held you.", taken: "More than three were taken." } as const;
/** The street's panel: his people, her hold, the line, and the testing panel (what the first fight and the day hand it). */
function streetNightHud(c: NonNullable<RoomView["story"]>["streetNight"] | undefined) {
  let el = document.getElementById("sn-hud");
  let fade = document.getElementById("sn-fade");
  if (!c) return void (el?.remove(), fade?.remove());
  if (!fade) {
    fade = document.createElement("div");
    fade.id = "sn-fade";
    fade.style.cssText = "position:fixed;inset:0;z-index:40;background:#000;opacity:0;pointer-events:none;transition:opacity .45s ease";
    document.body.append(fade);
  }
  const dark = c.lost ? "1" : "0";
  if (fade.style.opacity !== dark) fade.style.opacity = dark;
  if (!el) {
    el = document.createElement("div");
    el.id = "sn-hud";
    // On the right: her spot is at the street's west end, under where the left side would cover it.
    el.style.cssText = "position:fixed;right:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:6px">
        <div class="sn-count" style="opacity:.85"></div>
        <div class="sn-line" style="opacity:.85"></div>
      </div>
      <div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing: what the night hands the street (each starts it again)</div>
        <div class="sn-test" style="display:flex;flex-wrap:wrap;gap:4px"></div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const d = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-d]")?.dataset.d;
      if (d) streetNR?.debug(d);
    };
  }
  const set = (sel: string, html: string) => {
    const n = el!.querySelector<HTMLElement>(sel)!;
    if (n.dataset.h !== html) (n.dataset.h = html), (n.innerHTML = html);
  };
  const waiting = c.people.filter((p) => p.state === "in").length, crossing = c.people.filter((p) => p.state === "walk").length;
  set(".sn-count", `In the doorway: ${waiting} · crossing: ${crossing} · across: ${c.kept} · taken: ${c.taken}`);
  const hold = c.solenne.hold !== undefined ? ` She holds its eye (${Math.round(c.solenne.hold * 100)}% left).` : "";
  const line = c.lost ? STREET_LOSS[c.lost] : c.end ? `${c.end.kept} of ${c.of} across. Solenne (draft): "${c.after?.[0] ?? ""}"` : (c.note ?? "Bring it to her, round the ward.") + hold + (c.tries ? ` Tries: ${c.tries + 1}.` : "");
  set(".sn-line", line.replace(/[<>&]/g, ""));
  const btn = (d: string, label: string, on: boolean) => `<button data-d="${d}" style="padding:3px 7px;border:0;border-radius:6px;background:${on ? "#e7b45a" : "#3a332b"};color:${on ? "#2a1d0b" : "#f3ead8"}">${label}</button>`;
  set(".sn-test", btn("brought:-", "−", false) + `<span style="align-self:center">Brought out: ${c.day.brought}</span>` + btn("brought:+", "+", false) + btn("hunters", "Hunters helped", c.day.hunters) + btn("edge", "Edge watch helped", c.day.edge) + btn("restart", "From the top", false));
}
/** Part 3's town, the pickers' quarter (server/pickers.ts), a rough. */
let pickersR: PickersRoom | null = null;
function pickersRoom() {
  const r = new PickersRoom();
  (window as unknown as { lfPickers: PickersRoom }).lfPickers = pickersR = r;
  return r;
}
const PICKERS_MODE = { wait: "At the lamp, waiting for him.", follow: "Following him over lit ground.", load: "Loading.", frozen: "Frozen on dark ground!", back: "Going back to the last find they loaded." } as const;
/** The quarter's panel: the loads, what the three are doing (with the ring while they are frozen), and a testing row. */
function pickersHud(c: NonNullable<RoomView["story"]>["pickers"] | undefined) {
  let el = document.getElementById("pq-hud");
  if (!c) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "pq-hud";
    el.style.cssText = "position:fixed;left:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:6px">
        <div class="pq-count" style="opacity:.85"></div>
        <div class="pq-line" style="opacity:.85"></div>
        <div class="pq-ring" style="height:6px;border-radius:3px;background:#3a332b;overflow:hidden"><div style="height:100%;width:0;background:#e7b45a"></div></div>
      </div>
      <div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">
          <button data-d="wake" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">Wake every light</button>
          <button data-d="restart" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">From the top</button>
        </div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const d = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-d]")?.dataset.d;
      if (d) pickersR?.debug(d);
    };
  }
  const set = (sel: string, html: string) => {
    const n = el!.querySelector<HTMLElement>(sel)!;
    if (n.dataset.h !== html) (n.dataset.h = html), (n.innerHTML = html);
  };
  set(".pq-count", `Loads: ${c.carrying + c.home} of ${c.of} · then across to the rack lamp`);
  // The lantern rule: the road's meter is full and something is coming (the build's words).
  const line = c.lost && c.coming ? "It had him. The field starts again from the lamp." : c.lost ? "Too cold. Back to where the pickers are, to warm up." : c.coming && !c.end ? (c.coming.out ? "Something has come out of the dark for the lantern." : "Something out in the dark saw the lantern.") : c.end ? `All ${c.of} loads across at the rack lamp. They pay him ${c.end.pay} Brass (draft).` : PICKERS_MODE[c.mode];
  set(".pq-line", line.replace(/[<>&]/g, ""));
  const fill = c.ring ?? c.load;
  const bar = el.querySelector<HTMLElement>(".pq-ring")!;
  bar.style.visibility = fill === undefined ? "hidden" : "visible";
  const inner = bar.firstElementChild as HTMLElement;
  inner.style.width = `${Math.round((fill ?? 0) * 100)}%`;
  inner.style.background = c.ring !== undefined ? "#d9634c" : "#e7b45a";
}
/**
 * Part 3's town, the Bazaar (server/bazaar.ts), a rough. Its purse is kept on the device until the inventory holds Brass. Its stall
 * game is a real round of the multiplayer game: when the room asks for one, the page leaves it for a solo Room against the one bot
 * (as practice runs), on the game's first shrine and its shortest timed round, and at the result comes back to the stall with how
 * it went.
 */
const BAZAAR_PURSE = "lf-bazaar-purse";
let bazaarR: BazaarRoom | null = null;
let stallBack: StallBack | null = null;
let stallRound: { level: StallLevel; staked: boolean; done: boolean } | null = null;
function bazaarPurse(): BazaarPurse {
  // The purse is the town's (engine/town.ts keeps everything in one place); an older Bazaar-only save is read once.
  try {
    if (!localStorage.getItem(TOWN_SAVE) && localStorage.getItem(BAZAAR_PURSE)) {
      const p = JSON.parse(localStorage.getItem(BAZAAR_PURSE)!) as BazaarPurse;
      if (p && typeof p.brass === "number") saveTown({ ...loadTown(), purse: { ...newPurse(), ...p } });
    }
  } catch {
    /* an unreadable old save: a new purse */
  }
  return loadTown().purse;
}
function bazaarRoom() {
  const r = new BazaarRoom();
  r.purse = bazaarPurse();
  r.onPurse = (p) => saveTown({ ...loadTown(), purse: p });
  r.back = stallBack;
  stallBack = null;
  (window as unknown as { lfBazaar: BazaarRoom }).lfBazaar = bazaarR = r;
  return r;
}
/** The stall's round: a solo Room in the page, Rook against the stall's one bot. */
function startStallRound(ask: { level: StallLevel; staked?: true }) {
  clearCaptions();
  link?.close();
  storyRoom = null;
  practice = true;
  stallRound = { level: ask.level, staked: !!ask.staked, done: false };
  const r = new Room("STALL");
  practiceRoom = r;
  const conn = r.connect((m) => queueMicrotask(() => onServer(m)));
  panelsFresh();
  link = { send: (m) => conn.message(JSON.stringify(m)), close: () => conn.close() };
  link.send({ t: "hello", name: "Rook", loads: true });
  link.send({ t: "match", mode: "timed", seconds: BAZAAR.game.seconds });
  link.send({ t: "bot", guild: 1, level: ask.level });
  link.send({ t: "start" });
}
/** The round is over: a word of how it went, then back to the stall. */
function stallDone() {
  $("results").hidden = true;
  renderHud();
  const s = stallRound;
  if (!s || s.done || !room?.lastScores) return;
  s.done = true;
  const scores = room.lastScores, mine = room.players.find((p) => p.id === me)?.guild ?? 0, theirs = mine === 0 ? 1 : 0;
  const won = (scores[mine] ?? 0) > (scores[theirs] ?? 0);
  const them = s.level === "easy" ? "the stall-keeper" : "his partner";
  toast(`${won ? "Rook takes the round" : (scores[mine] ?? 0) === (scores[theirs] ?? 0) ? "Level" : `The round goes to ${them}`}, ${scores[mine] ?? 0} to ${scores[theirs] ?? 0}. Back to the stall.`);
  window.setTimeout(() => {
    stallBack = { level: s.level, won, scores: [scores[mine] ?? 0, scores[theirs] ?? 0], ...(s.staked ? { staked: true } : {}) };
    stallRound = null;
    link?.close();
    practiceRoom = null;
    connectStory(playerName(), "bazaar");
  }, 2500);
}
let stallHop = 0;
function bazaarHud(c: NonNullable<RoomView["story"]>["bazaar"] | undefined) {
  let el = document.getElementById("bz-hud");
  if (!c) return void el?.remove();
  if (c.stall.ask && performance.now() - stallHop > 3000) {
    stallHop = performance.now();
    const ask = c.stall.ask;
    toast(`${ask.level === "easy" ? BAZAAR.game.easy.name : BAZAAR.game.hard.name}: a round${ask.staked ? ", on the house" : `, for ${ask.stake} Brass`}.`);
    window.setTimeout(() => startStallRound(ask), 900);
  }
  if (!el) {
    el = document.createElement("div");
    el.id = "bz-hud";
    el.style.cssText = "position:fixed;left:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:4px">
        <div class="bz-purse" style="font-weight:600"></div>
        <div class="bz-stall" style="opacity:.85"></div>
        <div class="bz-heard" style="opacity:.85"></div>
        <div class="bz-note" style="opacity:.95"></div>
      </div>
      <div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">
          <button data-d="brass" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">+5 Brass</button>
          <button data-d="fresh" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">Fresh purse</button>
          <button data-d="restart" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">From the top</button>
        </div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const d = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-d]")?.dataset.d;
      if (d) bazaarR?.debug(d);
    };
  }
  const set = (sel: string, text: string) => {
    const n = el!.querySelector<HTMLElement>(sel)!;
    if (n.textContent !== text) n.textContent = text;
  };
  set(".bz-purse", `${c.purse.brass} Brass${c.purse.fragments ? ` · ${c.purse.fragments} Lode Fragment${c.purse.fragments > 1 ? "s" : ""}` : ""}`);
  const last = c.stall.last;
  set(".bz-stall", `The stall game: the gold mat plays ${BAZAAR.game.easy.name.toLowerCase()} (${BAZAAR.game.easy.stake} Brass, pays ${BAZAAR.game.easy.pays}), the red one ${BAZAAR.game.hard.name.toLowerCase()} (${BAZAAR.game.hard.stake}, pays ${BAZAAR.game.hard.pays}).${last ? ` Last round: ${last.won ? `Rook's, paid ${last.paid}${last.fragment ? " and a Lode Fragment" : ""}` : "theirs"}.` : ""}`);
  // His lantern open, and a few seconds after: the stalls are covered and the voices quiet [S draft, 1 Jan]. (The Bazaar has no music yet to cut.)
  if (c.lantern.hushed) set(".bz-stall", "The stalls are covered while your light is out.");
  set(".bz-heard", c.heard.length ? `On your map: ${c.heard.map((h) => h.where).join("; ")}.` : "On your map: nothing yet.");
  set(".bz-note", c.note && (room?.story ? true : false) ? c.note.text : "");
}

/** Part 3's town, the edge watch (server/edge.ts), a rough. */
let edgeR: EdgeRoom | null = null;
function edgeRoom() {
  const r = new EdgeRoom();
  (window as unknown as { lfEdge: EdgeRoom }).lfEdge = edgeR = r;
  return r;
}
/** The edge watch's panel: the round, the lamps missed, the warning showing (which lamp, and why), and a testing row. */
function edgeHud(c: NonNullable<RoomView["story"]>["edge"] | undefined) {
  let el = document.getElementById("ew-hud");
  if (!c) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "ew-hud";
    el.style.cssText = "position:fixed;left:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:6px">
        <div class="ew-line" style="opacity:.85"></div>
        <div class="ew-warn" style="opacity:.95;color:#ffcf8a"></div>
        <div class="ew-bar" style="height:6px;border-radius:3px;background:#3a332b;overflow:hidden"><div style="height:100%;width:0;background:#e7b45a"></div></div>
      </div>
      <div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">
          <button data-d="skip" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">To the round's end</button>
          <button data-d="restart" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">From the top</button>
        </div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const d = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-d]")?.dataset.d;
      if (d) edgeR?.debug(d);
    };
  }
  const n = (i: number) => ["first", "second", "third", "fourth", "fifth", "sixth"][i] ?? `${i + 1}th`;
  const line = c.lost ? (c.note ?? "Two missed. The watchman takes the stretch back.") : c.end ? (c.missed ? "Round done, one lamp missed. The edge watch counts as helped." : "Round done, none missed. The edge watch counts as helped.") : c.note ?? `Keep each lamp between its two marks. Missed: ${c.missed} (one is allowed).`;
  const warns = c.lamps.map((l, i) => (l.state === "low" ? `The watchman calls out the ${n(i)} lamp: it's sinking too low.` : l.state === "over" ? `The ${n(i)} lamp is too high: something out there has turned toward it.` : "")).filter(Boolean);
  const set = (sel: string, html: string) => {
    const e = el!.querySelector<HTMLElement>(sel)!;
    if (e.textContent !== html) e.textContent = html;
  };
  set(".ew-line", line);
  set(".ew-warn", c.end || c.lost ? "" : warns.join(" "));
  el.querySelector<HTMLElement>(".ew-bar > div")!.style.width = `${Math.round(c.round * 100)}%`;
}
/** Part 3's town, the growing halls (server/halls.ts), a rough. */
let hallsR: HallsRoom | null = null;
function hallsRoom() {
  const r = new HallsRoom();
  (window as unknown as { lfHalls: HallsRoom }).lfHalls = hallsR = r;
  return r;
}
/** The growing halls' panel: the ration, the beds grown, what to do next, and a testing row. */
function hallsHud(c: NonNullable<RoomView["story"]>["halls"] | undefined) {
  let el = document.getElementById("gh-hud");
  if (!c) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "gh-hud";
    el.style.cssText = "position:fixed;left:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:6px">
        <div class="gh-beds" style="opacity:.85"></div>
        <div class="gh-line" style="opacity:.95"></div>
        <div class="gh-bar" style="height:6px;border-radius:3px;background:#3a332b;overflow:hidden"><div style="height:100%;width:0;background:#e7b45a"></div></div>
      </div>
      <div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">
          <button data-d="out" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">Ration to its last seconds</button>
          <button data-d="grow" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">Grow all but one</button>
          <button data-d="restart" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">From the top</button>
        </div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const d = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-d]")?.dataset.d;
      if (d) hallsR?.debug(d);
    };
  }
  const set = (sel: string, text: string) => {
    const n = el!.querySelector<HTMLElement>(sel)!;
    if (n.textContent !== text) n.textContent = text;
  };
  const grown = c.beds.filter((b) => b.grown >= 1).length;
  set(".gh-beds", `Beds grown: ${grown} of ${c.beds.length}` + (c.rations > 1 ? ` · ration ${c.rations}` : ""));
  const line = c.end ? (c.end.helped ? "All eight in one ration. The halls count as helped." : "All eight grown. The halls are done, though not in one ration.") : c.note ?? (c.burning ? "Slide the panels to bring the light to the beds still dark." : c.rations ? "Ask the tender at the lamp for another ration." : "Set the panels as you like, then ask the tender at the lamp to light it.");
  set(".gh-line", line);
  el.querySelector<HTMLElement>(".gh-bar > div")!.style.width = `${Math.round(c.ration * 100)}%`;
}
/** Part 3's town, the fallen (server/fallen.ts), a rough. */
let fallenR: FallenRoom | null = null;
function fallenRoom() {
  const r = new FallenRoom();
  (window as unknown as { lfFallen: FallenRoom }).lfFallen = fallenR = r;
  return r;
}
/** The fallen's panel: which deck, what it adds, warmth, and a testing row. */
function fallenHud(c: NonNullable<RoomView["story"]>["fallen"] | undefined) {
  let el = document.getElementById("fa-hud");
  if (!c) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "fa-hud";
    el.style.cssText = "position:fixed;left:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:6px">
        <div class="fa-deck" style="opacity:.85"></div>
        <div class="fa-line" style="opacity:.95"></div>
        <div class="fa-bar" style="height:6px;border-radius:3px;background:#3a332b;overflow:hidden"><div style="height:100%;width:100%;background:#e7b45a"></div></div>
      </div>
      <div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">
          <button data-d="up" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">Up a deck</button>
          <button data-d="restart" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">From the top</button>
          <button data-d="lantern" class="fa-lantern" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">Lantern as light: off</button>
        </div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const d = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-d]")?.dataset.d;
      if (d) fallenR?.debug(d);
    };
  }
  const set = (sel: string, text: string) => {
    const n = el!.querySelector<HTMLElement>(sel)!;
    if (n.textContent !== text) n.textContent = text;
  };
  set(".fa-lantern", `Lantern as light: ${c.laddersLock ? "on, ladders on levers" : c.lanternLight ? "on" : "off"}`);
  const deck = c.decks[c.deck - 1];
  set(".fa-deck", c.end ? "The top." : c.deck === 1 ? "The foot" : `Deck ${c.deck} of ${c.decks.length}` + (c.backs ? ` · sent back ${c.backs}` : ""));
  set(".fa-line", c.end ? "Through the top deck's door. The fallen count as helped." : c.note ?? (c.cold ? "Cold. Get to a light." : c.climbing ? "Climbing in the dark…" : deck?.adds ?? ""));
  const bar = el.querySelector<HTMLElement>(".fa-bar > div")!;
  bar.style.width = `${Math.round(c.warmth * 100)}%`;
  bar.style.background = c.cold ? "#8ab0d8" : "#e7b45a";
}
/**
 * Part 3's town, the streets that join it (server/town.ts), a rough. The town's one save (engine/town.ts: TownState) is kept on
 * the device: the places helped, the beacon, the cart's stops, the purse. A threshold takes him into a place's own room; he comes
 * back out at its threshold when the place is done (helped) or when he leaves it part-way, and the place starts again from the
 * top the next time. Through the small gate, the covered way leads to the house by day.
 */
const TOWN_SAVE = "lf-town";
let townR: TownRoom | null = null;
/** The place he went into from the street, while he is in it. */
let townTrip: TownPlace | null = null;
let townBack: { place: TownPlace } | null = null;
let townLeaving = 0;
function hasTown() {
  try {
    return !!localStorage.getItem(TOWN_SAVE);
  } catch {
    return false;
  }
}
function loadTown(): TownState {
  try {
    return readTown(JSON.parse(localStorage.getItem(TOWN_SAVE) ?? "null"));
  } catch {
    return readTown(null);
  }
}
function saveTown(s: TownState) {
  try {
    localStorage.setItem(TOWN_SAVE, JSON.stringify(s));
  } catch {
    /* private mode: the town lasts the visit */
  }
}
function townRoom() {
  const r = new TownRoom();
  r.state = loadTown();
  r.onSave = saveTown;
  r.back = townBack;
  townBack = null;
  townTrip = null;
  (window as unknown as { lfTown: TownRoom }).lfTown = townR = r;
  return r;
}
const TOWN_RUN: Record<TownPlace, "pickers" | "hunters" | "edge" | "halls" | "fallen" | "bazaar" | "beacon"> = { pickers: "pickers", hunters: "hunters", edge: "edge", halls: "halls", fallen: "fallen", bazaar: "bazaar", beacon: "beacon" };
/** Back out to the street at the place's threshold; what the place hands the town is kept first. */
function backToTown(helped: boolean) {
  const p = townTrip;
  if (!p) return;
  const s = loadTown();
  if (p === "beacon") {
    const b = (storyRoom as BeaconRoom | null)?.botView?.();
    if (b && helped) s.beacon = { level: b.level, posts: [...b.posts] };
  } else if (p !== "bazaar" && helped) {
    if (p === "pickers" && !s.helped.pickers) s.purse.brass += TOWN.pickersPay;
    s.helped[p as PlaceId] = true;
  }
  saveTown(s);
  townBack = { place: p };
  townTrip = null;
  link?.close();
  connectStory(playerName(), "town");
}
/** While he is in a place from the street: a way back out, and back out by himself once the place is done. */
function townTripHud() {
  let el = document.getElementById("town-trip");
  if (!townTrip || !storyRoom || storyRoom === townR) return void el?.remove();
  if (!el) {
    el = document.createElement("button");
    el.id = "town-trip";
    el.textContent = "Back to the street";
    el.style.cssText = "position:fixed;right:16px;top:64px;z-index:31;padding:6px 12px;border:0;border-radius:8px;background:rgba(14,12,10,.8);color:#f3ead8;font:13px system-ui,sans-serif";
    el.onclick = () => backToTown(false);
    document.body.append(el);
  }
  const end = (storyRoom as { botView?: () => { end?: { done?: true; helped?: boolean } } }).botView?.()?.end;
  if (end?.done && !townLeaving) {
    const helped = end.helped ?? true;
    townLeaving = window.setTimeout(() => ((townLeaving = 0), backToTown(helped)), 1500);
  }
}
let townHop = 0;
function townHud(c: NonNullable<RoomView["story"]>["town"] | undefined) {
  let el = document.getElementById("town-hud");
  if (!c) return void el?.remove();
  // Through a threshold: into the place's own room.
  if (c.enter && performance.now() - townHop > 2000) {
    townHop = performance.now();
    const p = c.enter;
    toast(`Into ${c.places.find((q) => q.place === p)!.name}.`);
    window.setTimeout(() => {
      townTrip = p;
      link?.close();
      connectStory(playerName(), TOWN_RUN[p]);
    }, 500);
  }
  // Through the covered way: the house by day.
  if (c.done && performance.now() - townHop > 2000) {
    townHop = performance.now();
    window.setTimeout(() => (link?.close(), connectStory(playerName(), "house")), 1500);
  }
  if (!el) {
    el = document.createElement("div");
    el.id = "town-hud";
    el.style.cssText = "position:fixed;left:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none;max-height:70vh;overflow:auto";
    const btn = (d: string, t: string) => `<button data-d="${d}" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">${t}</button>`;
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:4px">
        <div class="tw-purse" style="font-weight:600"></div>
        <div class="tw-where" style="opacity:.85"></div>
        <div class="tw-places" style="opacity:.85"></div>
        <div class="tw-note" style="opacity:.95;color:#ffdf9a"></div>
      </div>
      <div class="tw-cart" style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:none;flex-direction:column;gap:6px">
        <div class="tw-carter"></div><div class="tw-rides" style="display:flex;flex-wrap:wrap;gap:4px"></div>
      </div>
      <div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">${(["pickers", "hunters", "edge", "halls", "fallen"] as PlaceId[]).map((p) => btn(`help:${p}`, `Helped: ${p}`)).join("")}${btn("help:all", "All helped")}${btn("help:none", "None helped")}</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">${btn("beacon:low", "Beacon low")}${btn("beacon:steady", "Beacon steady")}${btn("beacon:high", "Beacon high")}${btn("stops", "Every stop on the map")}${btn("brass", "+5 Brass")}</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">${(["pickers", "hunters", "edge", "halls", "fallen", "bazaar", "beacon"] as TownPlace[]).map((p) => btn(`jump:${p}`, `To ${p}`)).join("")}${btn("gate", "To the gate")}${btn("fresh", "Fresh town")}</div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
      if (b?.dataset.d) townR?.debug(b.dataset.d);
      if (b?.dataset.ride) townR?.ride(Number(b.dataset.ride));
    };
  }
  const set = (sel: string, text: string) => {
    const n = el!.querySelector<HTMLElement>(sel)!;
    if (n.textContent !== text) n.textContent = text;
  };
  const lvl = c.beacon ? `the beacon ${c.beacon.level}` : "the beacon not yet seen to";
  set(".tw-purse", `${c.brass} Brass${c.fragments ? ` · ${c.fragments} Lode Fragment${c.fragments > 1 ? "s" : ""}` : ""} · ${c.tally} of 5 helped · ${lvl}`);
  set(".tw-where", c.phase === "led" ? "The covered way." : c.phase === "done" ? "Through the small gate. The town is behind him." : c.district ?? "On the streets.");
  const known = c.places.filter((p) => p.seen);
  const stopsKnown = c.stops.filter((q) => q.onMap).map((q) => q.name);
  set(".tw-places", (known.length ? `On your map: ${known.map((p) => p.name + (p.helped ? " (helped)" : "")).join(", ")}.` : "On your map: nothing yet.") + (stopsKnown.length ? ` Caravan stops: ${stopsKnown.join(", ")}.` : ""));
  set(".tw-note", c.note?.text ?? "");
  // The caravans [L]: at a stop with one standing, the carter asks and every stop is on the list, his own greyed; with none
  // standing, how long until the next pulls in.
  const cart = el.querySelector<HTMLElement>(".tw-cart")!, rides = el.querySelector<HTMLElement>(".tw-rides")!;
  cart.style.display = c.carter || c.next !== null ? "flex" : "none";
  set(".tw-carter", c.carter ? `${c.carter.who} (draft): "${c.carter.text}"` : c.next !== null ? `A caravan stop. The next caravan pulls in in ${c.next} s.` : "");
  const key = c.carter ? `${c.at}|${c.carter.list.map((l) => l.name).join(",")}` : "";
  if (rides.dataset.key !== key) {
    rides.dataset.key = key;
    rides.innerHTML = (c.carter?.list ?? [])
      .map((l, i) => `<button data-ride="${i}" ${l.here ? "disabled" : ""} style="padding:3px 7px;border:0;border-radius:6px;background:${l.here ? "#2c2823" : "#5a4a2b"};color:${l.here ? "#8a8070" : "#f3ead8"}">${esc(l.name)}</button>`)
      .join("");
  }
  document.body.classList.toggle("town-fade", c.riding);
}

/** Part 3's town, the hunters' yard (server/hunters.ts), a rough. */
let huntersR: HuntersRoom | null = null;
function huntersRoom() {
  const r = new HuntersRoom();
  (window as unknown as { lfHunters: HuntersRoom }).lfHunters = huntersR = r;
  return r;
}
const HUNTERS_MODE = { home: "By the brazier.", lured: "He has your light, and he's coming to it.", lost: "He has lost your light.", going: "Going back to the brazier.", gaze: "His gaze is on you!", daze: "He missed you.", fire: "He's going for the second fire!" } as const;
const HUNTERS_BEAT = { tag: "Tagged. That drill starts again.", home: "He's back at the brazier. That drill starts again.", fire: "He took the second fire. That drill starts again." } as const;
/** The yard's panel: the drill, what their leader is doing (with his gaze, or how long he has been left on the mark), and a testing row. */
function huntersHud(c: NonNullable<RoomView["story"]>["hunters"] | undefined) {
  let el = document.getElementById("hy-hud");
  if (!c) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "hy-hud";
    el.style.cssText = "position:fixed;left:16px;bottom:110px;z-index:30;display:flex;flex-direction:column;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);display:flex;flex-direction:column;gap:6px">
        <div class="hy-drill" style="opacity:.85"></div>
        <div class="hy-line" style="opacity:.85"></div>
        <div class="hy-bar" style="height:6px;border-radius:3px;background:#3a332b;overflow:hidden"><div style="height:100%;width:0;background:#e7b45a"></div></div>
      </div>
      <div style="width:300px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px">
        <div style="opacity:.7">Testing</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">
          <button data-d="next" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">Skip this drill</button>
          <button data-d="restart" style="padding:3px 7px;border:0;border-radius:6px;background:#3a332b;color:#f3ead8">From the top</button>
        </div>
      </div>`;
    document.body.append(el);
    el.onclick = (e) => {
      const d = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-d]")?.dataset.d;
      if (d) huntersR?.debug(d);
    };
  }
  const set = (sel: string, text: string) => {
    const n = el!.querySelector<HTMLElement>(sel)!;
    if (n.textContent !== text) n.textContent = text;
  };
  const d = c.drills[c.drill]!, tries = c.again.tag + c.again.home + c.again.fire;
  set(".hy-drill", c.end ? "All three drills done." : `Drill ${c.drill + 1} of ${c.drills.length}: ${d.name}` + (tries ? ` · started again ${tries}` : ""));
  const next = c.drills[c.drill + 1];
  const line = c.end ? "The yard counts as helped." : c.beat ? (c.beat.why === "done" ? (next ? `Done. Next: ${next.name}.` : "Done.") : HUNTERS_BEAT[c.beat.why]) : c.settle !== undefined ? "Leave him there." : HUNTERS_MODE[c.leader.mode];
  set(".hy-line", line);
  const fill = c.leader.eye ?? c.settle;
  const bar = el.querySelector<HTMLElement>(".hy-bar")!;
  bar.style.visibility = fill === undefined || c.beat ? "hidden" : "visible";
  const inner = bar.firstElementChild as HTMLElement;
  inner.style.width = `${Math.round((fill ?? 0) * 100)}%`;
  inner.style.background = c.leader.eye !== undefined ? "#d9634c" : "#e7b45a";
}
/** Part 3's ranking house at night (server/house-night.ts), a rough. */
let houseNR: HouseNightRoom | null = null;
function houseNightRoom() {
  const r = new HouseNightRoom();
  (window as unknown as { lfHouseNight: HouseNightRoom }).lfHouseNight = houseNR = r;
  return r;
}
/** The night's part of the house's panel: the marks over the outer lamps, the lever, the lights still asleep, and why a try was lost. */
const NIGHT_LOSS = { reached: "It reached one of the ranked.", caught: "Its gaze held you.", mark: "A mark filled over the outer lamps: a third came." } as const;
function nightHud(el: HTMLElement, n: NonNullable<NonNullable<NonNullable<RoomView["story"]>["house"]>["night"]>) {
  let box = el.querySelector<HTMLElement>(".hh-night");
  if (!box) {
    box = document.createElement("div");
    box.className = "hh-night";
    box.style.cssText = "width:260px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto;display:flex;flex-direction:column;gap:6px";
    box.innerHTML = `<div class="hn-marks"><div style="display:flex;justify-content:space-between;opacity:.8"><span>Over the outer lamps</span><span class="hn-mread"></span></div>
        <div style="position:relative;height:10px;margin-top:4px;border-radius:5px;background:#2b2620;overflow:hidden"><div class="hn-mfill" style="position:absolute;left:0;top:0;bottom:0;background:#c9583e"></div></div></div>
      <div class="hn-lever" style="display:none"><div style="opacity:.8">Holding the lever</div><div style="position:relative;height:10px;margin-top:4px;border-radius:5px;background:#2b2620;overflow:hidden"><div class="hn-lfill" style="position:absolute;left:0;top:0;bottom:0;background:#e7b45a"></div></div></div>
      <div class="hn-line" style="opacity:.85"></div>`;
    el.prepend(box);
    // To the left, off the hall's south end, where the fight is.
    Object.assign(el.style, { left: "16px", transform: "none", alignItems: "flex-start", bottom: "110px" });
  }
  box.querySelector<HTMLElement>(".hn-mfill")!.style.width = `${n.marks * 100}%`;
  box.querySelector<HTMLElement>(".hn-mread")!.textContent = n.lensShut ? "Stopped" : n.marks >= 0.75 ? "Nearly full" : "";
  box.querySelector<HTMLElement>(".hn-marks")!.style.opacity = n.lensShut ? "0.45" : "1";
  box.querySelector<HTMLElement>(".hn-lever")!.style.display = n.lever !== undefined ? "block" : "none";
  if (n.lever !== undefined) box.querySelector<HTMLElement>(".hn-lfill")!.style.width = `${n.lever * 100}%`;
  const line = n.lost ? NIGHT_LOSS[n.lost] : n.away !== undefined ? "They are up with the three on the roof." : n.follow ? `${n.follow.through} of ${n.follow.of} through the cellar.` : `${n.asleep.length} light${n.asleep.length === 1 ? "" : "s"} still asleep in the hall.` + (n.tries ? ` Tries: ${n.tries + 1}.` : "");
  const ln = box.querySelector<HTMLElement>(".hn-line")!;
  if (ln.textContent !== line) ln.textContent = line;
}
/** The house's own small panel: the glass's gauge (its two marks, and the call while the lesson climbs), and a debug row (the house is reached only from the debug list). */
function houseHud(h: NonNullable<RoomView["story"]>["house"] | undefined) {
  let el = document.getElementById("house-hud");
  // Caught: a short fade to black over the beat (HOUSE.caught), so the move back to his place happens under it, and up again.
  let fade = document.getElementById("house-fade");
  if (!h) return void (el?.remove(), fade?.remove());
  if (!fade) {
    fade = document.createElement("div");
    fade.id = "house-fade";
    fade.style.cssText = "position:fixed;inset:0;z-index:40;background:#000;opacity:0;pointer-events:none;transition:opacity .45s ease";
    document.body.append(fade);
  }
  const dark = h.caught ? "1" : "0";
  if (fade.style.opacity !== dark) (fade.style.transitionDuration = h.caught ? `${HOUSE.caught * 0.8}s` : ".45s"), (fade.style.opacity = dark);
  if (!el) {
    el = document.createElement("div");
    el.id = "house-hud";
    el.style.cssText = "position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:30;display:flex;flex-direction:column;align-items:center;gap:6px;font:13px system-ui,sans-serif;color:#f3ead8;pointer-events:none";
    el.innerHTML = `<div class="hh-gauge" style="display:none;width:240px;padding:8px 10px;border-radius:10px;background:rgba(14,12,10,.78);pointer-events:auto">
        <div style="display:flex;justify-content:space-between;opacity:.8"><span>The glass</span><span class="hh-read"></span></div>
        <div style="position:relative;height:14px;margin-top:6px;border-radius:7px;background:#2b2620;overflow:hidden">
          <div class="hh-band" style="position:absolute;top:0;bottom:0;background:rgba(240,200,110,.35)"></div>
          <div class="hh-needle" style="position:absolute;top:-2px;bottom:-2px;width:3px;background:#ffe9b0;box-shadow:0 0 6px #ffd27a"></div>
        </div>
        <button class="hh-call" style="display:none;margin-top:8px;width:100%;padding:6px;border:0;border-radius:8px;background:#e7b45a;color:#2a1d0b;font-weight:600">Call it</button>
      </div>
      <div class="hh-debug" style="display:flex;gap:6px;pointer-events:auto">
        <button data-d="restart">From the top</button><button data-d="free">Skip the glass</button><button data-d="stair">To the stair</button><button data-d="drill">Ring the drill</button>
      </div>`;
    document.body.append(el);
    el.querySelector<HTMLButtonElement>(".hh-call")!.onclick = () => link?.send({ t: "house", call: true });
    el.querySelectorAll<HTMLButtonElement>("button[data-d]").forEach((b) => (b.onclick = () => (h.night ? houseNR : houseR)?.debug(b.dataset.d!)));
    // The night has its own debug row.
    if (h.night) el.querySelector<HTMLElement>(".hh-debug")!.innerHTML = `<button data-d="restart">From the top</button><button data-d="lever">To the lever</button><button data-d="e">Lens shut, back in the hall</button>`;
    if (h.night) el.querySelectorAll<HTMLButtonElement>("button[data-d]").forEach((b) => (b.onclick = () => houseNR?.debug(b.dataset.d!)));
  }
  if (h.night) nightHud(el, h.night);
  const g = h.gauge, box = el.querySelector<HTMLElement>(".hh-gauge")!;
  box.style.display = g ? "block" : "none";
  if (g) {
    const band = el.querySelector<HTMLElement>(".hh-band")!;
    band.style.left = `${g.low * 100}%`;
    band.style.width = `${(g.top - g.low) * 100}%`;
    el.querySelector<HTMLElement>(".hh-needle")!.style.left = `calc(${g.needle * 100}% - 1px)`;
    el.querySelector<HTMLElement>(".hh-read")!.textContent = g.call ? "Between the marks?" : "Under the low mark";
    el.querySelector<HTMLElement>(".hh-call")!.style.display = g.call ? "block" : "none";
  }
}
/** The city walk's own small panel: where he is, and (rough, for Ladi to feel the scale) a jump list and his pace. */
function cityWalkHud(c: NonNullable<RoomView["story"]>["citywalk"] | undefined) {
  let el = document.getElementById("city-hud");
  if (!c) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "city-hud";
    const opts = jumpList().map((j, i) => `<option value="${i}">${esc(j.name)}</option>`).join("");
    const paces = LOWGROUNDS.paces.map((p) => `<button data-pace="${p}">${p}×</button>`).join("");
    el.innerHTML = `<div class="where"></div><select><option value="">Go to…</option>${opts}</select><span class="paces">Pace ${paces}</span>`;
    document.body.append(el);
    const sel = el.querySelector("select")!;
    sel.onchange = () => {
      if (sel.value !== "") cityWalk?.debug(`jump:${sel.value}`);
      sel.value = "";
      sel.blur();
    };
    el.querySelectorAll<HTMLButtonElement>("button[data-pace]").forEach((b) => (b.onclick = () => cityWalk?.debug(`pace:${b.dataset.pace}`)));
  }
  const where = `${c.district ?? "Between districts"} · ${c.at.x}, ${c.at.y}`;
  const w = el.querySelector(".where")!;
  if (w.textContent !== where) w.textContent = where;
  el.querySelectorAll<HTMLButtonElement>("button[data-pace]").forEach((b) => b.classList.toggle("on", Number(b.dataset.pace) === c.pace));
}

function borderRoom(walk = false) {
  const kept = borderKept();
  const r = new BorderRoom(undefined, undefined, kept.found);
  r.walk = walk;
  if (walk) r.route = kept.route;
  r.chain = chainAt >= 0 && chainBack === null;
  // Straight on from the day passing into dusk, where Outrider gave the ask at the gate: not said twice.
  r.asked = !walk && cameFromDay;
  // Fen's flare is the look's, not the run's: ?p2=flare.fen.size:3,flare.lamp.sec:2 and the like.
  applyP2("border", { flare: FEN_FLARE });
  for (const [k, v] of applyP2("border", BORDER)) {
    if (k === "auto") r.auto = v === "1";
    // The stand-in's way: straight, long, or a dead end's post first (A4, A4b, B5w, C8, D8).
    if (k === "route" || k === "auto.route") r.debug(`route:${v}`);
  }
  r.record();
  if (new URLSearchParams(location.search).get("rec") === "1") recButton(r, () => !!r.state.end?.done);
  (window as unknown as { lfBorderRoom: BorderRoom }).lfBorderRoom = r;
  return r;
}

/**
 * Part 2's runs 5 and 6, the wayside fires: in the chain, each end goes on to its camp. ?p2=key:val overrides RUN5 or
 * RUN6, whichever is starting (dots for nested keys; run5.key and run6.key name one), as the gameplay thread's brief
 * asks; ?p2=auto:1 lets the stand-in bot play him.
 */
function waysideRoom(run: 5 | 6) {
  const r = run === 6 ? new Run6Room() : new Run5Room();
  r.chain = chainAt >= 0 && chainBack === null;
  for (const [k, v] of applyP2(String(run), run === 6 ? RUN6 : RUN5)) if (k === "auto") r.auto = v === "1";
  const q = new URLSearchParams(location.search);
  // ?leap=0: run 6's leap off for this session (Ladi, to record the circling juke).
  if (run === 6 && q.get("leap") === "0") RUN6.leap.on = 0;
  // Every wayside run is recorded (seeds, dials, every command, a frame a tick; the debug page's "Save recording");
  // ?rec=1 also puts a "Save recording" button on screen, and saves it once when the run ends.
  r.record();
  if (q.get("rec") === "1") recButton(r, () => !!r.state.end?.done);
  (window as unknown as { lfWaysideRoom: WaysideRoom }).lfWaysideRoom = r;
  return r;
}

/** Part 2's runs 7 to 9, the wreck city (city-run.ts makes the room and reads ?p2=): in the chain, its end goes on to the next piece. */
function cityRun(run: 7 | 8 | 9, lantern = false) {
  const r = cityRoom(run, chainAt >= 0 && chainBack === null);
  if (lantern && "scene" in r) r.scene = true;
  if (new URLSearchParams(location.search).get("rec") === "1") recButton(r, () => !!r.base.end?.done);
  return r;
}

/** ?rec=1: a "Save recording" button (top left, under Debug) that downloads the recording as JSON; also saved once when the run is `done`. For any run that records (server/recorder.ts). */
function recButton(r: DebugRoom, done: () => boolean) {
  document.getElementById("rec-save")?.remove();
  const b = document.createElement("button");
  b.id = "rec-save";
  b.textContent = "Save recording";
  b.style.cssText = "position:fixed;left:8px;top:92px;z-index:60;padding:6px 10px;border-radius:8px;border:1px solid #f3c86a;background:#2a2116;color:#f3e6c8;font:600 13px system-ui,sans-serif;cursor:pointer";
  const save = () => saveRecording(r);
  b.onclick = save;
  document.body.append(b);
  // At the run's end, once: saved for them.
  const wait = setInterval(() => {
    if (!document.body.contains(b)) return clearInterval(wait);
    if (done()) (clearInterval(wait), save(), (b.textContent = "Saved; save again"));
  }, 500);
}

/** Part 2's run 2: in the chain, its end goes on to the cage lights. */
function run2Room() {
  // The experiment's count of lights (?run2lights=24), and the song's steps kept at the same shares of it.
  const of = run2Lights(Number(new URLSearchParams(location.search).get("run2lights") ?? 16));
  PART2_MUSIC.run2.at = [0, Math.round((of * 5) / 16), Math.round((of * 11) / 16)];
  const r = new Run2Room();
  r.film = filmsOn();
  // Its dials, the walk in's and the ending's with them (?p2=walkIn:0,end.scene:0,end.yard.<key>:<n>; auto:1 plays him).
  for (const [k, v] of applyP2("2", RUN2)) if (k === "auto") r.auto = v === "1";
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfRun2Room: Run2Room }).lfRun2Room = r;
  return r;
}

/** Part 2's first flashback, its trial: in the chain, the bell goes on to the next picture. */
function trialRoom() {
  const r = new TrialRoom();
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfTrialRoom: TrialRoom }).lfTrialRoom = r;
  return r;
}

/** Back from a job (an optional job run), the walk starts by the sky skiff (Ladi, 26 Nov). */
let walkFromJob = false;
function pondRoom(walk: number) {
  const r = new PondRoom(undefined, undefined, walk);
  r.chain = chainAt >= 0 && chainBack === null;
  if (walkFromJob) (r.startAt = "landing"), (walkFromJob = false);
  return r;
}

/**
 * Optional run 1, Granny's rematch. The pond wall's score and how many rematches there have been
 * are kept in this browser. Switches: ?cheat=hold, goal or nap picks her cheat (they take turns
 * otherwise); ?granny=beatable lets her lose, for comparison; ?reward=1 shows the placeholder
 * pop-up on a first win.
 */
function rematchRoom() {
  const r = new RematchRoom();
  const q = new URLSearchParams(location.search), rec = loadOpt(REMATCH.id);
  r.wall = Math.max(REMATCH.wallStart, rec.best);
  r.count = rec.count;
  r.fours = rec.fours ?? 0;
  const cheat = q.get("cheat");
  if (cheat === "hold" || cheat === "goal" || cheat === "nap") r.cheatPick = cheat;
  if (q.get("granny") === "beatable") r.beatable = true;
  optSeen = null;
  return r;
}

/**
 * Optional run 2, Lumi's lesson with Kes. Her best (wisps landed in one lesson) and how many
 * lessons there have been are kept in this browser. Any number in COVE can be set from the link to
 * judge it by feel: ?cove=tide.in:10,tide.out:14,reach:10 and so on.
 */
/** Where the next Part 2 fight starts, when the testing panel's Jump to picks it (else ?part2=, else ?fight=start:). */
let fightStart: 3 | 4 | null = null;
/** Part 2, runs 3 and 4, the offspring fight (a prototype): ?fight=key:val overrides OFFSPRING (dots for nested keys); ?part2=4 (or ?fight=start:4) starts on run 4. */
function fightRoom() {
  const q = new URLSearchParams(location.search);
  let start: 3 | 4 = q.get("part2") === "4" ? 4 : 3;
  for (const part of (q.get("fight") ?? "").split(",").filter(Boolean)) {
    const [k, v] = part.split(":"), path = (k ?? "").split("."), last = path.pop()!;
    if (k === "start") {
      start = v === "4" ? 4 : 3;
      continue;
    }
    let at = OFFSPRING as unknown as Record<string, unknown>;
    for (const step of path) at = (at?.[step] ?? {}) as Record<string, unknown>;
    if (typeof at[last] === "number" && Number.isFinite(Number(v))) at[last] = Number(v);
  }
  if (fightStart) start = fightStart;
  fightStart = null;
  return new FightRoom(undefined, undefined, start);
}

function coveRoom() {
  const r = new CoveRoom();
  const q = new URLSearchParams(location.search), rec = loadOpt(COVE.id);
  for (const part of (q.get("cove") ?? "").split(",").filter(Boolean)) {
    const [k, v] = part.split(":"), path = (k ?? "").split("."), last = path.pop()!;
    let at = COVE as unknown as Record<string, unknown>;
    for (const step of path) at = (at?.[step] ?? {}) as Record<string, unknown>;
    if (typeof at[last] === "number" && Number.isFinite(Number(v))) at[last] = Number(v);
  }
  r.best = rec.best;
  r.count = rec.count;
  optSeen = null;
  return r;
}

/**
 * Optional run 3c, Kes's rematch on the Fell. His best (wisps taken in one rematch) and how many
 * there have been are kept in this browser. Any number in KITE can be set from the link to judge
 * it by feel: ?kite=wind:1.2,gust.every:36,reach:8 and so on.
 */
function kiteRoom() {
  const q = new URLSearchParams(location.search), rec = loadOpt(KITE.id);
  for (const part of (q.get("kite") ?? "").split(",").filter(Boolean)) {
    const [k, v] = part.split(":"), path = (k ?? "").split("."), last = path.pop()!;
    let at = KITE as unknown as Record<string, unknown>;
    for (const step of path) at = (at?.[step] ?? {}) as Record<string, unknown>;
    if (typeof at[last] === "number" && Number.isFinite(Number(v))) at[last] = Number(v);
  }
  const r = new KiteRoom();
  r.best = rec.best;
  r.count = rec.count;
  optSeen = null;
  return r;
}

/**
 * Optional run 3b, Tidepool Steps, Marit's tide job. His best (wisps taken in one job) and how
 * many there have been are kept in this browser. Any number in TIDEPOOL can be set from the link
 * to judge it by feel: ?tidepool=tide.out:16,reach:5 and so on (lists such as rise are not).
 */
function tidepoolRoom() {
  const q = new URLSearchParams(location.search), rec = loadOpt(TIDEPOOL.id);
  for (const part of (q.get("tidepool") ?? "").split(",").filter(Boolean)) {
    const [k, v] = part.split(":"), path = (k ?? "").split("."), last = path.pop()!;
    let at = TIDEPOOL as unknown as Record<string, unknown>;
    for (const step of path) at = (at?.[step] ?? {}) as Record<string, unknown>;
    if (typeof at[last] === "number" && Number.isFinite(Number(v))) at[last] = Number(v);
  }
  const r = new TidepoolRoom();
  r.best = rec.best;
  r.count = rec.count;
  optSeen = null;
  return r;
}

/**
 * Optional run 3a, Moss Hollow, Garrick's moss job. His best and how many there have been are kept
 * in this browser. Any number in MOSS can be set from the link to judge it by feel:
 * ?moss=strokes:10,creep:14,rise.every:12 and so on (the lists of patches and singles are not).
 */
function mossRoom() {
  const q = new URLSearchParams(location.search), rec = loadOpt(MOSS.id);
  for (const part of (q.get("moss") ?? "").split(",").filter(Boolean)) {
    const [k, v] = part.split(":"), path = (k ?? "").split("."), last = path.pop()!;
    let at = MOSS as unknown as Record<string, unknown>;
    for (const step of path) at = (at?.[step] ?? {}) as Record<string, unknown>;
    if (typeof at[last] === "number" && Number.isFinite(Number(v))) at[last] = Number(v);
  }
  const r = new MossRoom();
  r.best = rec.best;
  r.count = rec.count;
  optSeen = null;
  return r;
}

/** Which playing of an optional run has had its record kept (its count), so that each is kept once. */
let optSeen: number | null = null;

/**
 * A first win of an optional run. Nothing is given yet (Ladi, 24 Nov): this is where a reward
 * will be handed over. With ?reward=1 a placeholder pop-up shows that one is coming.
 */
function rewardEarned(runId: string) {
  if (new URLSearchParams(location.search).get("reward") !== "1") return;
  $("reward").dataset.run = runId;
  rewardShow("Unlocked for multiplayer", "coming later");
}

/** The pop-up that says what was earned. */
let rewardT = 0;
function rewardShow(head: string, what: string) {
  const el = $("reward");
  el.querySelector("b")!.textContent = head;
  el.querySelector("span")!.textContent = what;
  el.hidden = false;
  clearTimeout(rewardT);
  rewardT = window.setTimeout(() => (el.hidden = true), 5200);
}

/** An optional run has ended: its score is kept, and a first win earns its reward. */
function noteOpt() {
  const rec = room?.story?.opt?.record;
  if (!rec || rec.count === optSeen || room!.phase !== "results") return;
  optSeen = rec.count;
  if (saveOpt(rec.id, { best: rec.best, won: rec.won, count: rec.count, fours: rec.fours })) rewardEarned(rec.id);
}

/** A story run runs in the page too, like Practice: run 1 (the Grand Kindling), run 2 (Lumi's lesson) or run 3 (Granny's game). */
/**
 * The teaser's sound (the gameplay thread's cue, 6 Dec; nobody has heard it): the crew's tune at `tune` of its level under the fire while
 * Outrider talks; from the first lamp out it steps down a lamp at a time and is gone by the last; then only the fire's crackle, which
 * stops with the fire. No sting. Hush's whispers are not used (the story thread: Ladi has not placed them).
 */
/** The teaser's last picture, over the black: the cutscene thread's still (a worn white glove lifts Lumi's lantern), faded in and cut out (its times, 6 Dec). */
function teaserStill(on: boolean) {
  let el = document.getElementById("teaser-still") as HTMLImageElement | null;
  if (!on) return void el?.remove();
  if (el) return;
  el = document.createElement("img");
  el.id = "teaser-still";
  el.alt = "";
  el.src = "stills/p2-teaser-glove.webp";
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el!.classList.add("on")));
}

/** The teaser's strip (TEASER.strip): the cutscene thread's two panels of Outrider with the lantern, over the camp as his first line starts (the room's `said`). */
let teaserFrom = 0, teaserOn = 0;
function teaserStrip(on: boolean) {
  let el = document.getElementById("teaser-strip");
  // The view is not there on every drawing of the page, so a moment without it does not take the strip down.
  if (!on) return void (el && performance.now() - teaserOn > 500 && el.remove());
  teaserOn = performance.now();
  const S = TEASER.strip, t = (teaserOn - (teaserFrom ||= teaserOn)) / 1000;
  if (t > S.hold + S.fade) return void el?.remove();
  if (!el) {
    el = document.createElement("div");
    el.id = "teaser-strip";
    el.append(document.createElement("i"), document.createElement("i"));
    document.body.appendChild(el);
  }
  el.children[0]!.classList.toggle("on", t > 0.03);
  el.children[1]!.classList.toggle("on", t >= S.second);
  el.classList.toggle("off", t >= S.hold);
}

const TEASER_SOUND = { tune: 0.5, step: 0.5 };
let teaserHeard: { out: number; fire: boolean } | null = null;
function teaserSound(t: { out: number[]; fire?: true; black?: true; still?: true } | undefined) {
  if (!t) {
    if (teaserHeard) (teaserHeard = null), sceneStop();
    return;
  }
  const n = teaserOrder().length;
  if (!teaserHeard) teaserHeard = { out: -1, fire: false };
  if (t.out.length !== teaserHeard.out) (teaserHeard.out = t.out.length), sceneLevel(TEASER_SOUND.tune * (1 - t.out.length / Math.max(1, n)), TEASER_SOUND.step);
}

/** Part 2's teaser after the end, on the crew's camp (engine/teaser.ts). */
function teaserRoom() {
  const r = new TeaserRoom();
  teaserFrom = 0;
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfTeaserRoom: TeaserRoom }).lfTeaserRoom = r;
  return r;
}

/** Part 2's second night at the camp: in the chain, its end goes on. ?p2=key:val overrides NIGHT2 (dots for nested keys; runnight2.key names it). */
function night2Room() {
  applyP2("night2", NIGHT2);
  const r = new Night2Room();
  r.chain = chainAt >= 0 && chainBack === null;
  (window as unknown as { lfNight2Room: Night2Room }).lfNight2Room = r;
  return r;
}
function connectStory(name: string, run: 1 | 2 | 3 | 4 | 5 | 6 | 8 | 9 | 10 | "pond" | "o1" | "o2" | "o3a" | "o3b" | "o3c" | "p2fight" | "camp" | "run2c" | "run1c" | "run5c" | "run6c" | "run7c" | "run8c" | "run8l" | "teaserc" | "run9c" | "trialc" | "borderc" | "borderw" | "roadw" | "dayc" | "night2c" | "dw1c" | "dw2c" | "dw3c" | "dw4c" | "arrivalc" | "hub1c" | "hub2c" | "hub3c" | "hub4c" | "street2c" | "street3c" | "cityw" | "house" | "beacon" | "housen" | "crossing" | "street" | "pickers" | "hunters" | "bazaar" | "town" | "edge" | "halls" | "fallen" = 1, walk = 1) {
  practice = true;
  jumped = false;
  callMode = false;
  sound.preloadVoices();
  // Run 9's dials are its own again, whatever the street's lamp room left on them (server/street-lamp.ts).
  streetLampDialsOff();
  const r = run === "street" ? streetNightRoom() : run === "pickers" ? pickersRoom() : run === "hunters" ? huntersRoom() : run === "bazaar" ? bazaarRoom() : run === "town" ? townRoom() : run === "edge" ? edgeRoom() : run === "halls" ? hallsRoom() : run === "fallen" ? fallenRoom() : run === "crossing" ? crossingRoom() : run === "beacon" ? beaconRoom() : run === "housen" ? houseNightRoom() : run === "house" ? houseRoom() : run === "cityw" ? cityWalkRoom() : run === "street2c" ? streetRoom(2) : run === "street3c" ? streetRoom(3) : run === "hub1c" ? hubRoom(1) : run === "hub2c" ? hubRoom(2) : run === "hub3c" ? hubRoom(3) : run === "hub4c" ? hubRoom(4) : run === "arrivalc" ? arrivalRoom() : run === "dw1c" ? dayWalkRoom(1) : run === "dw2c" ? dayWalkRoom(2) : run === "dw3c" ? dayWalkRoom(3) : run === "dw4c" ? dayWalkRoom(4) : run === "night2c" ? night2Room() : run === "dayc" ? dayRoom() : run === "borderc" || run === "borderw" ? borderRoom(run === "borderw") : run === "roadw" ? roadWalkRoom() : run === "trialc" ? trialRoom() : run === "run1c" ? run1Room() : run === "run5c" ? waysideRoom(5) : run === "run6c" ? waysideRoom(6) : run === "run7c" ? cityRun(7) : run === "run8c" ? cityRun(8) : run === "run8l" ? cityRun(8, true) : run === "teaserc" ? teaserRoom() : run === "run9c" ? cityRun(9) : run === "run2c" ? run2Room() : run === "camp" ? campRoom() : run === "p2fight" ? fightRoom() : run === "o3a" ? mossRoom() : run === "o3b" ? tidepoolRoom() : run === "o3c" ? kiteRoom() : run === "o2" ? coveRoom() : run === "o1" ? rematchRoom() : run === "pond" ? pondRoom(walk) : run === 10 ? shipRoom() : run === 9 ? rescueRoom() : run === 8 ? sieveRoom() : run === 6 ? dyingRoom() : run === 5 ? new RaceRoom() : run === 4 ? new JobRoom() : run === 3 ? new GrannyRoom() : run === 2 ? new LessonRoom() : new StoryRoom();
  // ?nostills: every run's reaction stills off (runs 8 to 10 also read it where they are built).
  if ("stillsOn" in r && new URLSearchParams(location.search).has("nostills")) r.stillsOn = false;
  // Run 5 after walk 7, where Kes's challenge was said: its opening leaves those lines out.
  if (run === 5 && chainPart === 1 && chainAt > 0 && PART1[chainAt - 1]?.id.startsWith("4-5")) (r as RaceRoom).openSaid = true;
  storyRoom = r;
  closeInventory();
  runHints = { walkSince: 0, reminded: false, misses: 0, rescued: false };
  const conn = r.connect((m) => queueMicrotask(() => onServer(m)));
  panelsFresh();
  link = { send: (m) => conn.message(JSON.stringify(m)), close: () => conn.close() };
  const hello = () => link?.send({ t: "hello", name: (toolsOn() && name) || "Rook" });
  // Run 2 opens on Lumi's unlit lantern, where the eye was, before play.
  if (run === 2 && lanternShown) {
    // Reached through Part 1's kitchen scene, which has just shown the lantern: no second showing.
    lanternShown = false;
    hello();
    talkHold = performance.now() + ENDING.lantern.fade * 1000;
  } else if (run === 2) {
    lanternCard(hello);
    // Hold the first lines until the picture has faded, so none plays under it.
    talkHold = performance.now() + (ENDING.lantern.hold + ENDING.lantern.fade) * 1000;
  }
  // Run 6 opens on the alarm: five held pictures, then the board.
  else if (run === 6 && !new URLSearchParams(location.search).has("noalarm")) {
    // The board is asked for early, under Lumi's shot, and its countdown waits out the rest of the alarm, in silence.
    const six = r as DyingRoom;
    talkHold = performance.now() + 60000;
    alarmUp = true;
    alarmDrawn = 0;
    alarmCards((leftMs) => ((six.lead = Math.ceil(leftMs / TICK_MS)), hello()), (skipped) => {
      alarmUp = false;
      if (skipped) six.cutLead();
      if (snap && room?.story?.dying) dyingSound(room.story.dying, snap);
      // Her first line waits for the picture to go, then comes at once.
      talkHold = performance.now() + DYING.alarm.fadeMs;
      if (talkQueue.length) nextTalk();
    });
  }
  else hello();
}

// ------------------------------------------------------------------ story dialog and barks

// Lines at the bells (play is stopped) get a dialog box with a portrait. Lines during play are
// barks that never block: by the wisp they're about, by Hesta's ring, or in a corner chip. A bark
// shows the moment it's said and replaces the one before; a late "Now." is worse than none.

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&${({ "&": "amp", "<": "lt", ">": "gt", '"': "quot" } as Record<string, string>)[c]};`);
/** Lines are plain text; *word* is said with weight. */
const lineHtml = (t: string) => esc(t).replace(/\*([^*]+)\*/g, "<em>$1</em>");
/** The portrait for a line, by speaker and mood, or "" for speakers without one. */
const faceOf = (l: { who: string; text: string; mood?: string }) => {
  const f = faceFile(l.who, l.text, l.mood);
  return f ? `faces/${f}.webp` : "";
};
const faceHtml = (l: StoryLine) => (faceOf(l) ? `<img class="face" src="${faceOf(l)}" alt="" />` : "");

const talkQueue: StoryLine[] = [];
let talkTimer = 0;
let typeTimer = 0;
/** No dialog starts before this time (while run 2's opening picture is up). */
let talkHold = 0;
let typing: { l: StoryLine; shown: number; at: number } | null = null;

interface Bark {
  el: HTMLElement;
  until: number;
  /** Run 9: when its speaker went into the patch, for holding its time over; and when the static cut it off. */
  darkAt?: number;
  cutAt?: number;
  who?: string;
  text?: string;
  /** What it points at: a wisp, Hesta's ring, or nothing (the corner chip). */
  wisp?: number;
  ring?: boolean;
  player?: number;
  /** A line about nothing in particular, over its speaker's model (Lumi or Hesta on the rim, or a player). */
  speaker?: string;
  last?: { x: number; y: number };
}
const barks: Record<"bark" | "chip", Bark | null> = { bark: null, chip: null };

/** Reaction stills over the map (engine/stills.ts). */
const stills = new StillsPanel(() => sound.paper());
let stillTimers: number[] = [];
let miniAlpha = 1;

/** A line that comes with a still: the panel shows it and its words as the caption, and it gets no bubble or box of its own. */
function stillLine(l: StoryLine) {
  const c = l.still!;
  const ms = stillMs(c.id, l.text ? lineTicks(l) * TICK_MS : 0);
  // The corner farther from the wisp on his staff, or else from the event.
  const mine = snap?.players.find((p) => p.id === me);
  const held = mine?.beam != null ? snap?.wisps.find((w) => w.id === mine.beam) : null;
  const from = held ? cam.toScreen(held.x + 0.5, held.y + 0.5, 1) : c.at ? cam.toScreen(c.at.x + 0.5, c.at.y + 0.5, 0) : null;
  // A line that stays a bubble: the picture comes alone, and the bubble says it.
  stills.show({ cue: c, caption: c.bubble ? "" : l.text, who: l.who, ms }, from);
  if (l.text && l.who && !c.bubble && !l.quiet && !(l.thought && !THOUGHTS.aloud)) sound.speak(l.who, l.text);
  return ms;
}

/**
 * Ordinary bubbles that came while a still was up: they wait until it has gone, so there is one place
 * to read (gameplay thread). And a voiced line that comes while someone is still talking waits for
 * them to finish, so its bubble and its voice come together and no line goes unsaid (Ladi, 26 Nov).
 * The round's end empties it (dropBarks): nothing from a finished round is still waiting to be said.
 */
const heldBarks: { l: StoryLine; at: number }[] = [];
let heldNext = 0;
/** A bubble waits for the voice before it at most this long (ms); past that it is about something long gone, and is let go. */
const HELD_MAX = 12000;
/** It waits its turn behind someone's voice: it has a clip of its own (not Hesta's "Now", which must not be late). */
const waitsForVoice = (l: StoryLine) => !l.quiet && !l.thought && !l.over && !(l.who === "Hesta" && l.wisp != null) && sound.hasClip(l.who, l.text);
function releaseBarks(now: number) {
  while (heldBarks.length && now - heldBarks[0]!.at > HELD_MAX) heldBarks.shift();
  if (!heldBarks.length || stills.up || now < heldNext) return;
  const { l } = heldBarks[0]!;
  if (waitsForVoice(l) && sound.voiceTalking()) return;
  heldBarks.shift();
  // A still's held bubbles are spaced to be read; a voiced one is spaced by its voice.
  heldNext = now + (waitsForVoice(l) ? 250 : Math.max(2000, l.text.length * 60));
  sayLine(l, true);
}
/** The round is over: the bubbles still waiting go unsaid, and so does any voice waiting its turn. */
function dropBarks(stop: boolean) {
  heldBarks.length = 0;
  if (stop) sound.dropVoices();
}

function sayLine(l: StoryLine, released = false) {
  // The one still that fills the screen and stops play: up until the room goes on (rescueSound takes it down). A tap goes on.
  if (l.still?.full) {
    // Run 9's pause is three pictures, with a burst of static (the same one that cuts Kes off in play) between the second and third.
    stills.full(l.still.id, l.who && nameNow(l.who), l.text, () => link?.send({ t: "on" }), l.still.id === RESCUE.hold.id ? { frames: RESCUE.hold.frames, static: RESCUE.hold.static, onStatic: () => sound.staticBurst(RESCUE.hold.static.ms / 1000) } : undefined);
    sound.paper();
    if (l.text && l.who && !l.quiet && !(l.thought && !THOUGHTS.aloud)) sound.speak(l.who, l.text);
    return;
  }
  if (l.still && !l.talk) {
    stillLine(l);
    if (!l.still.bubble || !l.text) return;
    // Its bubble goes up with its picture, not after it.
    released = true;
  }
  if (!released && !l.talk && room?.phase === "playing" && l.who && (stills.up || heldBarks.length || (waitsForVoice(l) && sound.voiceTalking()))) return faceAhead(faceOf(l)), void heldBarks.push({ l, at: performance.now() });
  if (l.talk || room?.phase !== "playing" || !l.who) return talk(l);
  // A line about nothing in particular sits over its speaker's model when they're on the field.
  // A line with a wide portrait (client/panels.ts): the strip over the dimmed map with the line as its caption, no bubble.
  const strip = wideSlot(l.who, l.text);
  if (strip) {
    const f = faceOf(l), ms = Math.max(2200, l.text.length * 60, (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0) * 1000 + 400);
    wideLine(strip, `${f ? `<img src="${f}" alt="">` : ""}<span><b>${esc(nameNow(l.who))}</b> ${l.thought ? `<i>${lineHtml(l.text)}</i>` : lineHtml(l.text)}${l.draft ? ` <i class="draft-mark">draft</i>` : ""}</span>`, ms);
    if (!l.quiet && (!l.thought || (l.aloud && THOUGHTS.aloud))) sound.speak(l.who, l.text, false, !!l.over);
    return;
  }
  const speaker = l.wisp == null && !l.ring && l.player == null ? speakerAt(l.who) && l.who.toLowerCase() : undefined;
  const anchored = l.wisp != null || l.ring || l.player != null || !!speaker;
  const el = $(anchored ? "bark" : "chip");
  el.className = `bark${anchored ? "" : " chip"}${l.thought ? " thought" : ""} ${l.who.toLowerCase()}`;
  const img = el.querySelector("img")!;
  const face = faceOf(l);
  showFace(img, face);
  el.querySelector("span")!.innerHTML = (face ? "" : `<b>${esc(nameNow(l.who))}</b> `) + lineHtml(l.text) + (l.draft ? ` <i class="draft-mark">draft</i>` : "");
  el.hidden = false;
  // Restart the fade-in.
  el.style.animation = "none";
  void el.offsetWidth;
  el.style.animation = "";
  barks[anchored ? "bark" : "chip"] = { el, until: performance.now() + Math.max(2000, l.text.length * 60, (VOICE_SECONDS[`${l.who}|${l.text}`] ?? 0) * 1000 + 400), wisp: l.wisp, ring: l.ring, player: l.player, speaker: speaker || undefined, who: l.who, text: l.text };
  // Hesta's "Now" is a cue to act: late is worse than none, so it cuts in over whoever is talking.
  const cue = l.who === "Hesta" && l.wisp != null;
  if (cue && !l.quiet && sound.hasClip(l.who, l.text)) sound.dropVoices();
  if (!l.quiet && (!l.thought || (l.aloud && THOUGHTS.aloud))) sound.speak(l.who, l.text, cue, !!l.over, cue ? 0 : undefined);
  if (!anchored) placeBarks(performance.now());
}

// The static's picture: grey noise made here once, until the cutscene thread's tiling texture is in.
{
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const im = g.createImageData(64, 64);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = Math.floor(Math.random() * 256);
      (im.data[i] = im.data[i + 1] = v), (im.data[i + 2] = Math.min(255, v + 14)), (im.data[i + 3] = 255);
    }
    g.putImageData(im, 0, 0);
    document.documentElement.style.setProperty("--static", `url(${c.toDataURL()})`);
  }
}

/**
 * Run 9 (Ladi, 24 Nov): static when the shadow goes over Kes and cuts off her lines. The moment it
 * covers her: a hard burst, in which her bubble and her name break up; then a low hiss for as long
 * as she is under it. Out again, the hiss stops dead and she finishes what she was saying.
 * `staticCut`: who is under it, and when the burst ends.
 */
let staticCut: { player: number; who: string; until: number } | null = null;
/** Her clip took up where it stopped (so the line is not said again). */
let staticResumed = false;
function stepStatic(now: number) {
  const under = room?.phase === "playing" ? room.story?.rescue?.dark?.find((id) => id !== me) : undefined;
  if (under !== undefined && !staticCut) {
    const who = room!.players.find((p) => p.id === under)?.name ?? "";
    staticCut = { player: under, who, until: now + sound.SOUND.static.burst * 1000 };
    sound.cutVoice(who);
    sound.staticBurst();
  } else if (under === undefined && staticCut) {
    sound.staticHiss(false);
    staticResumed = sound.cutVoice(null);
    staticCut = null;
  }
  if (staticCut && now >= staticCut.until) sound.staticHiss(true);
}

/** Each frame: keep barks on what they point at, and fade them when their time is up. */
function placeBarks(now: number) {
  stepStatic(now);
  for (const k of ["bark", "chip"] as const) {
    const b = barks[k];
    if (!b) continue;
    // Run 9: inside the patch her bubble is not seen, and what she was saying waits until she is out.
    // It breaks up in static for the burst that cuts her off (see stepStatic), and is then gone.
    const dark = k === "bark" && b.player != null && b.player === staticCut?.player;
    const burst = dark && now < staticCut!.until;
    if (dark) b.cutAt = now;
    b.el.classList.toggle("static", burst);
    b.el.style.visibility = dark && !burst ? "hidden" : "";
    if (dark) {
      b.until += now - (b.darkAt ?? now);
      b.darkAt = now;
      if (!burst) continue;
    } else if (b.cutAt !== undefined) {
      // She is out: she finishes the line.
      b.cutAt = undefined;
      if (b.who && b.text && room?.phase === "playing" && !staticResumed) sound.speak(b.who, b.text);
    }
    if (!dark) b.darkAt = undefined;
    if (now > b.until) {
      b.el.classList.add("fade");
      if (now > b.until + 350) {
        b.el.hidden = true;
        barks[k] = null;
      }
      continue;
    }
    if (k === "chip" || !snap) continue;
    let at: { x: number; y: number } | null = null;
    if (b.wisp != null) {
      const w = snap.wisps.find((q) => q.id === b.wisp);
      if (w) at = { x: w.x, y: w.y };
    } else if (b.player != null) {
      const q = snap.players.find((p) => p.id === b.player);
      if (q) at = { x: q.x, y: q.y };
    } else if (b.speaker) {
      at = speakerAt(b.speaker);
    } else if (b.ring) {
      const st = room?.story;
      const mine = snap.players.find((p) => p.id === me);
      at = st?.ring ?? (mine ? { x: mine.x, y: mine.y } : null);
    }
    at ??= b.last ?? null;
    if (!at) continue;
    b.last = { ...at };
    const c = "h" in at ? cam.toScreen(at.x, at.y, at.h as number) : cam.toScreen(at.x + 0.5, at.y + 0.5, 1.4);
    // Keep it on screen, even when what it points at isn't.
    const r = b.el.getBoundingClientRect();
    const x = Math.max(r.width / 2 + 8, Math.min(innerWidth - r.width / 2 - 8, c.x));
    const y = Math.max(r.height + 60, Math.min(innerHeight - 8, c.y - 10));
    b.el.style.left = `${x}px`;
    b.el.style.top = `${y}px`;
  }
}

/** During play the box stays up this long after a line for the next of its conversation (ms), so it does not blink between them. */
const TALK_LINGER = 900;
let talkLingered = false;
/** The first night at the camp: a face panel in place of the small portrait. */
const campPanel = (l: StoryLine) => {
  const c = room?.story?.camp;
  return c && !c.day && !c.night2 && !c.teaser ? panelFace(l.who, l.text, l.mood) : null;
};
function talk(l: StoryLine) {
  talkQueue.push(l);
  faceAhead(campPanel(l) ?? faceOf(l));
  // The line it was staying up for has come.
  if (talkLingered) return nextTalk();
  if (!talkTimer && !typing) nextTalk();
}

function nextTalk() {
  clearTimeout(talkTimer);
  talkTimer = 0;
  const wait = talkHold - performance.now();
  if (wait > 0 && talkQueue.length) {
    talkTimer = window.setTimeout(nextTalk, wait);
    return;
  }
  const el = $("dialog");
  const l = talkQueue.shift();
  if (!l && !el.hidden && !talkLingered && room?.phase === "playing" && !room.story?.hub) {
    // A conversation in the box during play (engine/boxed.ts): its next line is on its way from the room, so the box stays up for it.
    talkLingered = true;
    talkTimer = window.setTimeout(nextTalk, TALK_LINGER);
    return;
  }
  talkLingered = false;
  if (!l) {
    // The hub: the room waits for the box to empty before the list comes back or a scene goes on.
    if (!el.hidden && room?.story?.hub) link?.send({ t: "on" });
    el.hidden = true;
    typing = null;
    callHint();
    return;
  }
  if (l.still) {
    // In the bells: the still in place of the box, for as long as it takes to say.
    el.hidden = true;
    stillLine(l);
    talkTimer = window.setTimeout(nextTalk, Math.max(1800, lineTicks(l) * TICK_MS));
    return;
  }
  el.hidden = false;
  el.className = l.who ? "" : "tell";
  const panel = campPanel(l);
  el.classList.toggle("paneled", !!panel);
  showFace($<HTMLImageElement>("dialog-face"), panel ?? faceOf(l));
  const name = $("dialog-name");
  name.textContent = nameNow(l.who);
  name.className = l.who.toLowerCase();
  el.style.animation = "none";
  void el.offsetWidth;
  el.style.animation = "";
  // Start the clock on the first frame the box is actually drawn: the first frames of a round can
  // stall (the scene builds), and a line must not type out and expire unseen behind that.
  const t = (typing = { l, shown: 0, at: Infinity });
  $("dialog-text").textContent = "";
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (typing !== t) return;
      t.at = performance.now();
      if (l.who && !l.quiet && !(l.thought && !THOUGHTS.aloud)) sound.speak(l.who, l.text);
      // The trial's call of the places, when she came first: the hall cheers under "First".
      if (l.text === TRIAL.scores.text) window.setTimeout(() => room?.story?.trial && fbOnce("hall-cheer"), TRIAL.scores.first * 1000);
      typeOn();
    }),
  );
}

/** The line types on, then stays a moment and moves on by itself. A tap skips ahead. */
function typeOn() {
  const t = typing;
  if (!t) return;
  // About 50 letters a second, by the clock, so a slow frame doesn't slow the text.
  t.shown = Math.min(t.l.text.length, Math.max(t.shown, Math.floor(((performance.now() - t.at) / 1000) * 50)));
  const shown = t.l.text.slice(0, t.shown);
  $("dialog-text").innerHTML = lineHtml(shown).replace(/\*/g, "");
  if (t.shown < t.l.text.length) {
    typeTimer = window.setTimeout(typeOn, 30);
    return;
  }
  $("dialog-text").innerHTML = lineHtml(t.l.text) + (t.l.draft ? ` <i class="draft-mark">draft</i>` : "");
  typing = null;
  // Time to read it, whether or not another line is waiting (a tap moves on sooner).
  // Long enough to read, and for its voice to finish (a clip that started late, or waited for the one
  // before it, is heard out: up to a few seconds more, then the dialog goes on regardless).
  const until = performance.now() + 6000;
  // The end of Part 2: her "How much?" stays in its box until the black comes over it (the hub's last night ends on her).
  if (room?.story?.hub?.visit === 4 && t.l.who === "Solenne") return;
  const after = () => (sound.voiceBusy() && performance.now() < until ? (talkTimer = window.setTimeout(after, 120)) : nextTalk());
  talkTimer = window.setTimeout(after, Math.max(1800, t.l.text.length * 45, (VOICE_SECONDS[`${t.l.who}|${t.l.text}`] ?? 0) * 1000 + 250));
}

$("dialog").onclick = () => {
  if (typing) {
    clearTimeout(typeTimer);
    typing.shown = typing.l.text.length - 1;
    typeOn();
  } else {
    // Tapped past it: its voice stops with it, and the next line is said at once.
    sound.dropVoices();
    nextTalk();
  }
};

function clearCaptions() {
  sound.dropVoices();
  talkQueue.length = 0;
  clearTimeout(talkTimer);
  clearTimeout(typeTimer);
  talkTimer = 0;
  typing = null;
  $("dialog").hidden = true;
  for (const k of ["bark", "chip"] as const) {
    barks[k] = null;
    $(k).hidden = true;
  }
}

function botLevel(): "easy" | "medium" | "hard" {
  const v = $<HTMLSelectElement>("bot-level").value;
  return v === "easy" || v === "hard" ? v : "medium";
}

function leave(keepUrl = false) {
  const l = link;
  link = null;
  l?.close();
  room = null;
  snap = prevSnap = null;
  clearCaptions();
  for (const t of stillTimers) clearTimeout(t);
  stillTimers = [];
  dropBarks(true);
  stills.clear();
  inPlace = false;
  jumped = false;
  placeFade?.remove();
  placeFade = null;
  // The run's ending brightened the sky: put it back, or the next piece opens on it.
  if (skyBase !== null && world) world.renderer.toneMappingExposure = skyBase;
  skyBase = null;
  shipCut(false);
  stopStorySound();
  renderTrial(undefined);
  if (!keepUrl) {
    sceneStop(0.6);
    fbBedOff(0.3);
    // Back to the menu: Part 1's chain is left (its place is kept).
    chainAt = -1;
    $("home").style.visibility = "";
    chainCoverLift();
    chainBack = null;
    try {
      history.replaceState(null, "", location.pathname + keptQuery());
    } catch {
      /* sandboxed page */
    }
  }
  render();
  renderPart1();
}

// ------------------------------------------------------------------ screens

/** Set while a walk opened from the testing menu is up: it doesn't count as progress. */
let jumped = false;

/** Saved progress from what's on screen: a walk reached, or a run finished. */
function noteProgress() {
  const st = room?.story;
  if (!st || jumped) return;
  const w = st.pond?.walk;
  if (w) {
    const walk = WALKS.find((x) => x.n === w)!;
    reach({ walk: w, next: walk.after + 1 });
  }
  if (room!.phase === "results" && st.end) {
    if (st.run === "The Grand Kindling") reach({ next: 2 });
    else if (st.end.lines[0]?.text === "So I'm coming tomorrow.") reach({ next: 3 });
    else if (st.run === "A job") reach({ next: 5 });
    else if (st.run === "The race") reach({ next: 6 });
    // Runs 6 and 7 are one piece: both are done when it ends.
    else if (st.run === "The dying brazier") reach({ next: 8 });
    else if (st.run === "A harder job") reach({ next: 9 });
    else if (st.run === RESCUE.run) reach({ next: 10 });
    else if (st.run === SHIP.run) reach({ next: 11 });
    else if (storyRoom instanceof GrannyRoom || st.run === "Granny's game") reach({ next: 4 });
  }
  renderProgress();
}

/**
 * The look across the water, as Rook first steps out of his door (maps thread): the camera eases out and over to
 * frame Rook, the statue and the falls, holds, then comes back to him. Any tap or key ends it.
 */
const LOOK = { wait: 900, out: 1800, hold: 3200, back: 1400, within: 40 };
let lookBeat: { at: number; from: { cx: number; cy: number; scale: number } | null; to?: { cx: number; cy: number; scale: number } } | null = null;
function endLook() {
  if (!lookBeat) return;
  if (lookBeat.from) {
    cam.scale = Math.min(cam.w, cam.h) / 17;
    cam.follow = true;
  }
  lookBeat = null;
}
function stepLook(now: number, props: { kind: string; x: number; y: number }[], me: { x: number; y: number } | undefined) {
  const L = lookBeat;
  if (!L || now < L.at || !me) return;
  if (!L.from) {
    // The statue, and the nearest of the falls and the Offering stone to it.
    const near = (kind: string) => {
      const all = props.filter((p) => p.kind === kind);
      const st = props.find((p) => p.kind === "statue") ?? me;
      return all.sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y)).slice(0, 1);
    };
    const sights = [...near("statue"), ...near("falls"), ...near("offering")];
    // Only where the statue is across the water from his door (the horseshoe island), not a walk away.
    const statue = sights.find((p) => p.kind === "statue");
    if (!statue || Math.hypot(statue.x - me.x, statue.y - me.y) > LOOK.within) return void (lookBeat = null);
    const xs = [me.x, ...sights.map((p) => p.x)], ys = [me.y, ...sights.map((p) => p.y)];
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const home = Math.min(cam.w, cam.h) / 17;
    // Room round the edges, and more height: the tilt squashes the ground and the top is far.
    const scale = Math.min(home, cam.w / (x1 - x0 + 8), cam.h / ((y1 - y0 + 8) * 1.25));
    L.from = { cx: cam.cx, cy: cam.cy, scale: cam.scale };
    L.to = { cx: (x0 + x1) / 2 + 0.5, cy: (y0 + y1) / 2 + 0.5, scale };
    cam.follow = false;
  }
  const t = now - L.at, ease = (k: number) => k * k * (3 - 2 * k);
  const f = L.from!, to = L.to!;
  const homeAt = { cx: me.x + 0.5, cy: me.y + 0.5, scale: Math.min(cam.w, cam.h) / 17 };
  let a = f, b = to, k = 1;
  if (t < LOOK.out) k = ease(t / LOOK.out);
  else if (t < LOOK.out + LOOK.hold) k = 1;
  else if (t < LOOK.out + LOOK.hold + LOOK.back) (a = to), (b = homeAt), (k = ease((t - LOOK.out - LOOK.hold) / LOOK.back));
  else return endLook();
  cam.cx = a.cx + (b.cx - a.cx) * k;
  cam.cy = a.cy + (b.cy - a.cy) * k;
  // Zoom in log space so the ease reads even.
  cam.scale = Math.exp(Math.log(a.scale) + (Math.log(b.scale) - Math.log(a.scale)) * k);
}

/** Run 8, the first fall: the camera goes to the well and looks down it, with the sound cut, and comes back. */
let wellLook: { from: { cx: number; cy: number; scale: number; follow: boolean }; k: number; to: { x: number; y: number } } | null = null;
function stepWellLook(look: { x: number; y: number } | undefined) {
  if (!wellLook && !look) return;
  if (!wellLook) {
    wellLook = { from: { cx: cam.cx, cy: cam.cy, scale: cam.scale, follow: cam.follow }, k: 0, to: look! };
    cam.follow = false;
    sound.windOff(0.15);
  }
  const L = wellLook;
  L.k += ((look ? 1 : 0) - L.k) * 0.09;
  if (!look && L.k < 0.02) {
    cam.cx = L.from.cx;
    cam.cy = L.from.cy;
    cam.scale = L.from.scale;
    cam.follow = L.from.follow;
    wellLook = null;
    if (room?.story?.sieve) sound.wind(2);
    return;
  }
  cam.cx = L.from.cx + (L.to.x + 0.5 - L.from.cx) * L.k;
  cam.cy = L.from.cy + (L.to.y + 0.5 - L.from.cy) * L.k;
  cam.scale = L.from.scale * (1 + 1.1 * L.k);
}

/** Run 6, v5: how far the eye has eased toward her as she faces the exit (0 to 1), and where she stood. */
let nudgeK = 0;
/** The day walk's sign: how far the view has opened to hold the two coming to him, where to, and the zoom it had before. */
let eyeK = 0;
let eyeAt: { x: number; y: number; span: number } | null = null;
let eyeBase = 0;
let nudgeAt: { x: number; y: number } | null = null;

/** The walking map: a closer camera that follows Rook, and a short fade out when Hesta's game starts. */
let inPlace = false;
let placeFade: HTMLElement | null = null;
function placeView(place: boolean, leaving: boolean) {
  if (place && !inPlace) {
    cam.scale = Math.min(cam.w, cam.h) / 17;
    cam.follow = true;
    // The first walk that starts at his door (walk 2): as Rook steps out, the camera eases out to
    // show the statue across the water.
    if (room?.story?.pond?.walk === 2) lookBeat = { at: performance.now() + LOOK.wait, from: null };
  }
  if (leaving && !placeFade) {
    placeFade = document.createElement("div");
    placeFade.className = "fade-black quick";
    document.body.appendChild(placeFade);
    const f = placeFade;
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add("on")));
  }
  if (!place && inPlace) {
    lookBeat = null;
    // Back to fitting the board for the game, and the fade lifts on it.
    cam.scale = 0;
    const f = placeFade;
    placeFade = null;
    if (f) {
      setTimeout(() => f.classList.remove("on"), 150);
      setTimeout(() => f.remove(), 900);
    }
  }
  inPlace = place;
}

/** Run 2 won: Lumi's last line plays over the pond, then a short fade, and Rook is free to walk it. */
let toPond: unknown = null;
function lessonToPond(): boolean {
  const end = room?.story?.end;
  if (!end || !(storyRoom instanceof LessonRoom) || end.lines[0]?.text !== "So I'm coming tomorrow.") return false;
  if (toPond === end) return true;
  toPond = end;
  clearCaptions();
  talk(end.lines[0]!);
  const fade = document.createElement("div");
  fade.className = "fade-black";
  document.body.appendChild(fade);
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => fade.classList.add("on"), 2600)));
  // On as soon as it is fully black (0.8 s after it starts), and back out once the pond has drawn
  // its first frame, quickly, so the black lasts as little as the building takes (gameplay thread: under a second).
  setTimeout(() => {
    const l = link;
    link = null;
    l?.close();
    clearCaptions();
    stopStorySound();
    connectStory(playerName(), "pond");
    let n = 0;
    const out = () => {
      if (++n < 3) return void requestAnimationFrame(out);
      fade.classList.add("quick");
      fade.classList.remove("on");
      setTimeout(() => fade.remove(), 600);
    };
    requestAnimationFrame(out);
  }, 3420);
  return true;
}

function render() {
  const phase = room?.phase;
  if (ending && phase !== "results") {
    ending.stop();
    ending = null;
  }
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
  // The home theme goes as soon as a game is on its way in (a story's opening pictures have no room yet), and is back with the menu.
  setMusic(!room ? (link || chainAt >= 0 ? null : "home") : room.story ? null : phase === "loading" || phase === "countdown" || phase === "playing" ? room.shrine : "lobby");
  if (phase !== "playing") (setMuffle(false), setIntense(false), (intenseUntil = -1));
  if (!room) return renderMuster();
  // Run 2 won goes straight on to the free walk, with no results panel in between.
  if (phase === "results" && lessonToPond()) {
    $("results").hidden = true;
    $("play").hidden = false;
    return renderHud();
  }
  // Run 10 has no result: it cuts to black and goes back to the menu.
  if (phase === "results" && room.story?.end?.cut) {
    $("results").hidden = true;
    shipDone();
    return renderHud();
  }
  // A round at the Bazaar's stall: its result goes back to the stall, not to a lobby.
  if (phase === "results" && stallRound) return stallDone();
  if (phase === "lobby") renderLobby();
  if (phase === "results") renderResults();
  if (ending) $("results").hidden = true;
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
function figure(g: Guild, skin?: string): HTMLImageElement {
  const img = document.createElement("img");
  img.className = "fig";
  img.alt = "";
  // A skin has a picture for each guild, its cloth already in that colour (tools/skin-sprites.ts).
  if (skinById(skin)) return (img.src = `sprites/skin-${skin}-${g}.webp`), img;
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
      body.append(figure(g, p?.skin));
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
  // Skins: shown once there is one to choose, so that nobody is told of one they haven't found.
  const own = ownSkins(toolsOn());
  $("opt-skin").hidden = !own.length;
  $("skins").replaceChildren(
    ...[undefined, ...own].map((s) => {
      const b = document.createElement("button");
      const on = mine?.skin === s?.id;
      b.type = "button";
      b.className = "skin" + (on ? " on" : "");
      b.setAttribute("aria-pressed", String(on));
      const nm = document.createElement("span");
      nm.textContent = s?.name ?? "Guild robe";
      b.append(figure(mine?.guild ?? 0, s?.id), nm);
      b.onclick = () => (wearSkin(s?.id), link?.send({ t: "skin", skin: s?.id }));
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
  // How long the ice holds somebody: only where the children are, and only if there are power-ups to bring the dark.
  $("opt-ice").hidden = !shrineFor(room.shrine, room.teams, room.seed).gimmicks.frostfire;
  // Bonfire runs longer than a timed round, so the slider's ends move with the match type.
  const ownLen = m.mode === "bonfire" ? shrineFor(room.shrine, room.teams, room.seed).bonfireRange : undefined;
  const len = ownLen ? { min: ownLen[0], max: ownLen[1] } : secondsRange(m.mode);
  $<HTMLInputElement>("match-len").min = String(len.min);
  $<HTMLInputElement>("match-len").max = String(len.max);
  for (const [id, v] of [["match-len", m.seconds], ["match-target", m.target], ["match-ice", m.iceSeconds ?? 25]] as const) {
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
  $("story-end").hidden = !room?.story;
  if (room?.story) return renderStoryEnd();
  $("again").textContent = "Back to the lobby";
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

let shownEnd: unknown = null;
/** Rook's kitchen (from walk 2): his door raises the pond's count, and each rise opens the still. */
let kitchen: Kitchen | null = null;
let kitchenSeen = 0;
let kitchenWalk = 0;
function openKitchen() {
  const pond = room?.story?.pond;
  const n = pond?.kitchen ?? 0;
  // A new walk counts from nothing (walk 8 opens with the still up: WALKS' inside).
  if (pond && pond.walk !== kitchenWalk) (kitchenWalk = pond.walk ?? 0), (kitchenSeen = 0);
  if (!pond || n < kitchenSeen) kitchenSeen = 0;
  if (!pond) {
    kitchen?.close();
    return;
  }
  if (n > kitchenSeen && !kitchen) kitchen = new Kitchen(pond.walk ?? 2, faceHtml, () => (kitchen = null));
  kitchenSeen = n;
}

/** Run 1's ending cutscene, while it plays (and on its title screen). */
let ending: KindlingEnding | null = null;

/** The Kindling's ending: the total, how bright the sky got, and the last lines, one by one. */
function renderStoryEnd() {
  const st = room!.story!, end = st.end;
  $("again").textContent = chainAgainLabel() ?? "Play again";
  $("again").hidden = false;
  // Run 1 ends on the cutscene in place of this panel.
  if (end && end.sky !== undefined) {
    if (ending?.end !== end) {
      ending?.stop();
      clearCaptions();
      ending = new KindlingEnding(end, {
        html: (l) => `${faceHtml(l)}<span><b class="${l.who.toLowerCase()}">${esc(nameNow(l.who))}</b> ${lineHtml(l.text)}</span>`,
        speak: (l) => sound.speak(l.who, l.text, false),
        playAgain: () => (chainAt >= 0 ? chainOn() : link?.send({ t: "lobby" })),
        // Run 1 is behind the player once the title is up: closing the page there comes back to the morning after, not to the run.
        titled: () => chainAt >= 0 && chainBack === null && chainAt + 1 < chain.length && chainSave(chainAt + 1),
        ...(chainAt >= 0 ? { againLabel: "Continue" } : {}),
      });
    }
    return;
  }
  if (!end || shownEnd === end) return;
  shownEnd = end;
  clearCaptions();
  $("result-title").textContent = st.run;
  $("result-score").innerHTML = end.summary ? `<span class="blurb">${esc(end.summary)}</span>` : `<b style="color:${GUILD_COLORS[0]}">${end.banked}</b> <span class="blurb">wisps banked · Kes's island ${end.kes}</span>`;
  const fill = $("sky-fill");
  fill.style.width = "0";
  (fill.parentElement as HTMLElement).hidden = end.sky === undefined;
  const sky = end.sky ?? 0;
  requestAnimationFrame(() => requestAnimationFrame(() => (fill.style.width = `${Math.round(sky * 100)}%`)));
  $("end-lines").replaceChildren(
    ...end.lines.map((l, i) => {
      const li = document.createElement("li");
      if (!l.who) li.className = "tell";
      li.innerHTML = (l.who ? `${faceHtml(l)}<b class="${l.who.toLowerCase()}">${esc(nameNow(l.who))}</b>` : "") + lineHtml(l.text);
      li.style.animationDelay = `${0.6 + i * 1.8}s`;
      // A still comes with its line as the line comes up (the line is on the card, so no caption).
      if (l.still) stillTimers.push(window.setTimeout(() => stills.show({ cue: l.still!, caption: "", who: "", ms: stillMs(l.still!.id, lineTicks(l) * TICK_MS) }, null), (0.6 + i * 1.8) * 1000));
      return li;
    }),
  );
}

// ------------------------------------------------------------------ story sound

let musicFor = -1;
let pullFrom = 0;

/** Lumi's bell at each movement's countdown (three rings at the end), with the music fading under it. */
function storyPhaseSound(was: string | undefined) {
  const phase = room!.phase;
  // The fight's music stops dead the moment play stops (the kill's last press, a loss, the results).
  if (phase !== "playing") {
    fightMusic(undefined, false);
    // Its last sound: the loss when it caught him twice, or the kill if its death did not already play it.
    const f = room!.story?.fight, won = room!.story?.end?.summary === OFFSPRING.card.won;
    offspringSfx(undefined, false, phase === "results" && f ? { won: won && !f.dying, caught: !won && (f.catches >= 2 || !!f.drain) } : undefined);
  }
  // The dying brazier has no bell and no music: only the fire. The Sieve has only the wind.
  if (room!.story?.dying) return;
  if (room!.story?.sieve || room!.story?.rescue || room!.story?.ship) {
    if (phase === "countdown" && was !== "countdown") sound.wind(3);
    if (phase === "results" && was !== "results") sound.pullHum(null);
    return;
  }
  if (phase === "countdown" && was !== "countdown") {
    sound.stopMusic();
    musicFor = -1;
    sound.handBell(1);
  }
  if (phase === "results" && was !== "results") {
    sound.pullHum(null);
    // Run 1's music plays on under the ending (the emotion test ducks and cuts it there; the old
    // ending lets it go slowly from here). Run 2's stops.
    const run1 = room!.story?.end?.sky !== undefined;
    if (!run1) sound.stopMusic();
    else if (!ENDING.music) sound.stopMusic(sound.SOUND.endMusicFade);
    else sound.playEndingMusic(ENDING.music.pieceAt);
    sound.handBell(3);
  }
}

/** The trial: the bell once, when it rings. */
let trialBell = -1;
function trialSound(t: NonNullable<StoryView["trial"]>) {
  // The bell over the music, and the music going out under it (the hall's cheer comes with the examiner's call, nextTalk).
  if (t.bell !== undefined && t.bell !== trialBell) {
    (trialBell = t.bell), sound.greatBell(0.55), sceneStop(1.2);
  }
}

/**
 * The trial's board and glass, over the court: the trainees' tallies chalked by number, highest first, and hers
 * (Trainee 8) the row that climbs past each as she beats it. The glass drains over its 90 s. After the bell the board
 * comes to the middle, full, with the top three underlined in chalk. The court goes to the past's browns and greys.
 */
const tallyHtml = (n: number) => {
  let out = "";
  for (let i = 0; i < Math.floor(n / 5); i++) out += `<i class="five"><b></b><b></b><b></b><b></b><s></s></i>`;
  if (n % 5) out += `<i>${"<b></b>".repeat(n % 5)}</i>`;
  return out;
};
let trialKey = "";
function renderTrial(t: StoryView["trial"] | undefined) {
  document.body.classList.toggle("past-run", !!t);
  let el = document.getElementById("trial");
  if (!t) return void ((trialKey = ""), el?.remove());
  if (!el) {
    el = document.createElement("div");
    el.id = "trial";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<div class="glass"><div class="sand top"></div><div class="sand bottom"></div></div><ol class="board"></ol>`;
    // Inside the play screen, so it goes with it (Ladi, 30 Nov: the tally stayed up after the run).
    $("walk-goal").before(el);
    // The examiner's call after the bell, and the hall's cheer, fetched now.
    sound.preloadClip(TRIAL.scores.who, TRIAL.scores.text);
    fbSfxLoad();
  }
  el.style.setProperty("--sand", String(t.left / Math.max(1, t.of)));
  el.classList.toggle("turning", !!t.turning);
  el.classList.toggle("final", t.bell !== undefined);
  const key = `${t.filled}|${t.turned}|${t.bell !== undefined}`;
  if (key === trialKey) return;
  trialKey = key;
  // Highest first; hers goes above every row she has beaten (a tie stays below).
  const rows = t.rows.map((n, i) => ({ n, no: i + 1, her: false })).sort((a, b) => b.n - a.n || a.no - b.no);
  const at = rows.findIndex((r) => t.filled > r.n);
  rows.splice(at < 0 ? rows.length : at, 0, { n: t.filled, no: t.her, her: true });
  el.querySelector("ol")!.innerHTML = rows.map((r, i) => `<li class="${r.her ? "her" : ""}${i < 3 ? " top" : ""}"><span class="no">Trainee ${r.no}</span><span class="marks">${tallyHtml(r.n)}</span></li>`).join("");
  if (t.bell !== undefined) chalkHand(el.querySelector("ol")!);
}

/**
 * After the bell, an examiner's hand with chalk (the cutscene thread's fb1-hand, a 1024 cut-out, its chalk tip at 372, 363)
 * draws the three underlines: its tip rides along each line as it is drawn (the CSS chalk-line, 0.5 s each, 0.6 s apart),
 * then it lifts away. The build's timings.
 */
const HAND = { src: "story/fb1-hand.webp", frame: 1024, tip: [372, 363] as const, width: 150, line: 0.5, every: 0.6, lift: 0.5 };
function chalkHand(board: HTMLElement) {
  board.querySelector(".chalk-hand")?.remove();
  const tops = [...board.querySelectorAll<HTMLElement>("li.top")];
  if (!tops.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const img = new Image();
  img.className = "chalk-hand";
  img.alt = "";
  const k = HAND.width / HAND.frame, tx = HAND.tip[0] * k, ty = HAND.tip[1] * k;
  img.onload = () => {
    // Where the tip goes: each row's bottom edge, from its left to its right (board coordinates).
    const at = (li: HTMLElement, f: number) => ({ x: li.offsetLeft + f * li.offsetWidth - tx, y: li.offsetTop + li.offsetHeight - ty });
    const end = (tops.length - 1) * HAND.every + HAND.line, total = end + HAND.lift;
    const frames: Keyframe[] = [];
    tops.forEach((li, i) => {
      const a = at(li, 0), b = at(li, 1), t0 = i * HAND.every;
      frames.push({ offset: t0 / total, transform: `translate(${a.x}px, ${a.y}px)`, opacity: 1 });
      frames.push({ offset: (t0 + HAND.line) / total, transform: `translate(${b.x}px, ${b.y}px)`, opacity: 1 });
    });
    const last = at(tops[tops.length - 1]!, 1);
    frames.push({ offset: 1, transform: `translate(${last.x + 30}px, ${last.y + 40}px)`, opacity: 0 });
    img.animate(frames, { duration: total * 1000, fill: "forwards" });
  };
  img.onerror = () => img.remove();
  img.src = HAND.src;
  board.appendChild(img);
}

/** The wayside fires: one far bell as the warning, and the bell again and again over the glass's last stretch only (the gameplay thread: a repeating sound is the emergency). */
let waysideWarned = -1;
/** Runs 5 and 6's glass: no bell on the road (no tower): a far swell of hush as the warning, a low frame drum over the last stretch (part2-beds.ts). */
function waysideBell(w: NonNullable<NonNullable<RoomView["story"]>["wayside"]>, tick: number) {
  if (w.warned !== undefined && w.warned !== waysideWarned) (waysideWarned = w.warned), p2RoadWarn(false);
  if (w.warned === undefined) waysideWarned = -1;
  if (w.left > 0 && w.left <= w.bell.last && w.left % w.bell.every === 0 && tick !== waysideBellAt) (waysideBellAt = tick), p2RoadWarn(true);
}
let waysideBellAt = -1;
/** Run 6: the offspring heard at its exit (once), and its eating. */
let waysideHeard = -1;
let waysideGather = -1;
let waysideLeap = -1;
let waysideEating = false;
/** The open walk's full meter (R.herd): the nearest one or two eating are heard; the shard drunk is run 4's catch, a flash and a jolt, and the hint. */
let roadSapped = -1, roadEating = 0;
/** The open walk: the strongest eye on him last frame ("turn", "gaze" or none), for its sound once. */
let roadStare = "";
let roadColdHint = -1;
/** On a phone the shard's button has no room for "Hold to clear": the first charge of the sitting says it. */
let letGoHinted = false;
/** The easter egg's round at the old brazier, on the top line while it runs: the lights banked, the hard bot's score to beat, the clock. */
function eggRound(story: NonNullable<RoomView["story"]>): string | null {
  const r = story.roadwalk?.egg?.round;
  return r && !r.end ? `${story.title} · ${r.score} · beat ${r.bar} · ${fmtTime(r.left)}` : null;
}

function roadHerd(w: NonNullable<NonNullable<RoomView["story"]>["roadwalk"]>, dusk: NonNullable<RoomView["story"]>["dusk"]) {
  // The cold's hint, once a play (the room gives it the first time his warmth is half gone), shown as the sap hint is.
  const cold = w.coldHint ?? -1;
  if (cold !== roadColdHint) {
    roadColdHint = cold;
    if (cold >= 0 && w.shard.sapped === undefined) showHint("cold", ROADWALK.coldHint.text, $("shard"), true);
  }
  if (w.egg?.charge && !letGoHinted && document.body.classList.contains("touch")) (letGoHinted = true), showHint("letgo", ROADWALK.egg.letGoHint, $("shard"), true);
  herdCues(w.shard.sapped, dusk, w.egg?.fight?.bodies ?? []);
}

/**
 * The full meter's offspring, wherever they come (the open walk, and the town's places that keep the lantern rule): the light
 * drunk is run 4's catch, a flash and a jolt, and the road's hint; each eye's turn and gaze is heard; the nearest eating are heard.
 */
function herdCues(sapped: number | undefined, dusk: NonNullable<RoomView["story"]>["dusk"], more: readonly { eye?: number; gaze?: true }[] = []) {
  const sap = sapped ?? -1;
  if (sap !== roadSapped) {
    roadSapped = sap;
    if (sap >= 0) {
      fightSounds(["catch"]);
      for (const [el, cls] of [[$("flash"), "hit"], [$("board"), "jolt"]] as const) (el.classList.remove("go", cls), void el.offsetWidth, el.classList.add(cls));
      showHint("sapped", ROADWALK.sap.hint, $("shard"), true);
    }
  }
  // An offspring's eye on him: the turn, then the gaze (run 4's sounds), the warning before it can take the shard's light.
  const looks = [...(dusk?.it ? [dusk.it] : []), ...(dusk?.herd ?? []), ...more];
  const stare = looks.some((b) => b.gaze) ? "gaze" : looks.some((b) => b.eye !== undefined) ? "turn" : "";
  if (stare !== roadStare) (roadStare = stare), stare && playFightSound(stare === "gaze" ? "gaze" : "eye-turn");
  const mine = snap?.players.find((p) => p.id === me);
  const near = (dusk?.herd ?? []).filter((h) => h.eating && (!mine || Math.hypot(h.x - mine.x, h.y - mine.y) <= 16)).length;
  if (near > roadEating) fightSounds(["eat"]);
  roadEating = Math.min(2, near);
}

function waysideOffspring(w: NonNullable<NonNullable<RoomView["story"]>["wayside"]>) {
  if (w.heard && w.heard.tick !== waysideHeard) (waysideHeard = w.heard.tick), playFightSound("wake");
  if (!w.heard) waysideHeard = -1;
  const eating = !!w.it?.eating;
  if (eating && !waysideEating) playFightSound(w.it?.after === "brazier" ? "drink" : "eat");
  waysideEating = eating;
  // v5: a strike tears its back; at three it bolts; and her holding its eye.
  const v = w.v5;
  if (v?.torn && v.torn.tick !== waysideTorn) (waysideTorn = v.torn.tick), playFightSound("tear");
  if (v?.bolt !== undefined && v.bolt !== waysideBolt) (waysideBolt = v.bolt), playFightSound("bolt");
  if (v?.eye !== undefined && v.eye !== waysideEye) {
    waysideEye = v.eye;
    playFightSound("her-hold");
    // Its gaze caught him: at once, run 4's catch sound, a flash and a jolt of the board (Ladi, 3 Dec: "some immediate feedback that it hits you").
    if (v.caught) {
      playFightSound("catch");
      for (const [el, cls] of [[$("flash"), "hit"], [$("board"), "jolt"]] as const) (el.classList.remove("go", cls), void el.offsetWidth, el.classList.add(cls));
    }
  }
  // Its eye on him: the turn, then the gaze (run 4's sounds).
  const st = v?.stare ? (v.stare.gaze !== undefined ? "gaze" : "turn") : "";
  if (st !== waysideStare) (waysideStare = st), st && playFightSound(st === "gaze" ? "gaze" : "eye-turn");
  // Its leap (RUN6.leap): run 4's lunge tell as it gathers, the take-off, and the thud as it lands.
  if (v?.gather && v.gather.go !== waysideGather) (waysideGather = v.gather.go), playFightSound("lunge-tell");
  if (v?.leap && v.leap.t0 !== waysideLeap) (waysideLeap = v.leap.t0), playFightSound("hop");
  if (!v?.leap && waysideLeap >= 0) (waysideLeap = -1), playFightSound("land");
  if (!v?.gather) waysideGather = -1;
  if (!v?.torn) waysideTorn = -1;
  if (v?.bolt === undefined) waysideBolt = -1;
  if (v?.eye === undefined) waysideEye = -1;
}
let waysideTorn = -1, waysideBolt = -1, waysideEye = -1, waysideStare = "";

/**
 * The runs' own music (part2-music.ts RUN_TUNES; silent until the files are in): under the border run, stepping up with
 * the work song's stages; under runs 5 and 6, run 6's going out when the offspring is heard; under runs 7 to 9, dipping
 * under the curfew bell's last stretch. It stops dead when the run is won or lost.
 */
function runTuneTick(st: StoryView) {
  const M = RUN_MUSIC, lost = st.run1?.closing !== undefined;
  if (st.city && !st.street) {
    const c = st.city, key = c.lantern ? "run9" : c.run8 ? "run8" : "run7";
    return runMusic(key, !c.end && c.left > 0 && c.left <= c.bell.last ? M.bellDuck : 1, !!c.end || lost || c.left <= 0);
  }
  if (st.wayside) {
    const w = st.wayside;
    return runMusic(w.run === 5 ? "run5" : "run6", w.heard ? 0 : 1, !!w.why || lost || w.left <= 0);
  }
  if (st.daywalk) {
    // The day walk: the road, the hamlet, dusk. Dusk goes out as the cold starts at the sign, and comes back low once he has moved on.
    const w = st.daywalk, D = DAYWALK_SOUND.music;
    // A stretch done: its tune carries into the next if that is the same one, and goes down with the picture if not.
    if (w.done) {
      const next = chain[chainAt + 1]?.daywalk;
      return next && walkTune(next) === walkTune(w.n) ? undefined : runMusic(walkTune(w.n), 0, false, WALK_CUT.down);
    }
    return runMusic(walkTune(w.n), w.after ? D.after : w.cold > 0 || w.held ? 0 : 1, false, w.after ? D.backSec : D.outSec);
  }
  // The arrival at the wreck city (Ladi, 4 Dec: "Arriving to wreck city needs music"): its own tune from the first wide picture, going down as the scene ends. Silent until the file is in.
  if (st.arrival) return runMusic("arrival", st.arrival.done ? 0 : 1, false, st.arrival.done ? 1.2 : undefined);
  if (st.border && !st.border.walk) {
    const b = st.border, step = Math.min(1, b.song / Math.max(1, M.borderStages - 1));
    return runMusic("border", M.borderFrom + (1 - M.borderFrom) * step, !!b.end || lost);
  }
  runMusic(null);
}

/**
 * The day walk's own sounds (the gameplay thread's brief, 3 Dec; every level is a guess nobody has heard): a footfall for each of
 * the three on every tile stepped, panned by where they are on screen and silent while a picture is up; wind under all of it,
 * low on the road, more in the rise's pocket and at dusk, rising with the cold to its most while the sign's scene plays; and a
 * dry wood creak now and then as he passes a wreck.
 */
export const DAYWALK_SOUND = {
  // Doubled on the gameplay thread's measurement (3 Dec: the steps and wind sat about 30 dB under the music); still unheard.
  steps: { 1: { gain: 0.14, freq: 900 }, 2: { gain: 0.1, freq: 800 }, 3: { gain: 0.07, freq: 1100 } } as Record<number, { gain: number; freq: number }>,
  /** Who each walker is, for the sampled steps (walk-steps.ts WALK_STEPS has their levels); `steps` above is the fallback. */
  walkers: { 1: "rook", 2: "her", 3: "fen" } as Record<number, Walker>,
  wind: { road: 0.35, open: 0.6, cold: 0.4, scene: 1, after: 0.5 },
  creak: { near: 3, everySec: 8, chance: 0.35 },
  music: { outSec: 3, backSec: 4, after: 0.5 },
};
/** The cut between two stretches (Ladi, 3 Dec: "a little smoother"): down to dark, up again on the next, in seconds; the dark is never held longer than `most`. */
export const WALK_CUT = { down: 0.6, up: 0.9, most: 2.5, color: "#0b0a10" };
/** The wind and music are carrying across to the next stretch. The room the dark came down over. */
let walkCarry = false;
let walkFadeOver: unknown = null;
let walkFadeTimer = 0;
function walkFade(on: boolean) {
  let el = document.getElementById("walk-fade");
  if (!el) {
    el = Object.assign(document.createElement("div"), { id: "walk-fade" });
    el.style.cssText = `position:fixed;inset:0;z-index:45;pointer-events:none;opacity:0;background:${WALK_CUT.color}`;
    document.body.append(el);
  }
  el.style.transition = `opacity ${on ? WALK_CUT.down : WALK_CUT.up}s ease-in-out`;
  void el.offsetWidth;
  el.style.opacity = on ? "1" : "0";
  window.clearTimeout(walkFadeTimer);
  walkFadeOver = on ? storyRoom : null;
  if (on) walkFadeTimer = window.setTimeout(() => (walkFade(false), (walkCarry = false)), WALK_CUT.most * 1000);
}
/** The day walk's tune for a stretch. */
const walkTune = (n: number) => (n <= 2 ? "dwRoad" : n === 3 ? "dwHamlet" : "dwDusk");
const walkFeet = new Map<number, { x: number; y: number; left: boolean }>();
let walkCreakAt = 0;
function daywalkSound(s: GameSnapshot, w: NonNullable<StoryView["daywalk"]>, paused: boolean) {
  const S = DAYWALK_SOUND, rook = s.players.find((p) => p.id === me);
  const panOf = (x: number, y: number) => Math.max(-0.8, Math.min(0.8, (cam.toScreen(x + 0.5, y + 0.5, 0).x / Math.max(1, cam.w)) * 2 - 1));
  for (const p of s.players) {
    const was = walkFeet.get(p.id), moved = !!was && (was.x !== p.x || was.y !== p.y);
    walkFeet.set(p.id, { x: p.x, y: p.y, left: moved ? !was!.left : was?.left ?? false });
    // The sampled step (walk-steps.ts); the synthesized one only until its pack is in.
    const who = S.walkers[p.id];
    if (moved && !paused && who && !walkStep(who, panOf(p.x, p.y)) && S.steps[p.id]) sound.footfall(walkFeet.get(p.id)!.left, panOf(p.x, p.y), S.steps[p.id]);
    // A wreck close by, as he passes: a creak from its side, not often.
    if (moved && !paused && p.id === me && performance.now() - walkCreakAt > S.creak.everySec * 1000 && Math.random() < S.creak.chance) {
      const rows = WALK_BOARDS[w.n].rows;
      let at: { x: number; y: number } | null = null;
      for (let dy = -S.creak.near; dy <= S.creak.near && !at; dy++) for (let dx = -S.creak.near; dx <= S.creak.near && !at; dx++) if (rows[p.y + dy]?.[p.x + dx] === "#") at = { x: p.x + dx, y: p.y + dy };
      if (at) (walkCreakAt = performance.now()), sound.creak(panOf(at.x, at.y));
    }
  }
  const open = w.n === 4 || (w.n === 2 && !!rook && inZone(DAYWALK.rise.zone, rook));
  sound.walkWind(w.done ? (walkCarry ? S.wind.road : null) : w.held ? S.wind.scene : w.after ? S.wind.after : Math.min(1, (open ? S.wind.open : S.wind.road) + w.cold * S.wind.cold));
}

let bedQuietUntil = 0, lapseHeard = false;
/** Per-tick story sounds: banks, Kes's island, and Rook's staff (catch, hum, slip). */
function storyTickSound(s: GameSnapshot) {
  const st = room!.story!;
  // Story panels (engine/panels.ts): up over the paused map, then the room goes on.
  coldTint(st.daywalk?.cold ?? 0);
  if (walkFadeOver && walkFadeOver !== storyRoom) {
    // The next piece is up under the dark: the eye is put on him at once, and the picture comes up.
    const mine = s.players.find((p) => p.id === me);
    if (mine && st.daywalk) (cam.cx = mine.x + 0.5), (cam.cy = mine.y + 0.5);
    walkFade(false);
    walkCarry = false;
  }
  // The sign on the day walk, found: the Fixer is not asked what the shadows are.
  if (st.daywalk?.n === 4 && st.daywalk.held && !hubKept().sign) hubKeep({ sign: true });
  if (st.hub && st.hub.asked.length !== hubAskedN) (hubAskedN = st.hub.asked.length), hubKeep({ asked: st.hub.asked });
  if (st.daywalk) daywalkSound(s, st.daywalk, !!st.panels);
  else walkFeet.size && (walkFeet.clear(), sound.walkWind(null));
  panelsWatch(st.panels, { done: (n, seen) => link?.send({ t: "panels", done: n, ...(seen ? { seen } : {}) }), speak: (who, text) => (sound.speak(who, text), VOICE_SECONDS[`${who}|${text}`]), face: (who, text) => faceOf({ who, text }), name: nameNow });
  // Part 2's air after the wreck: the city, the wayside, the road and the camp each have their own (no creak past run 1).
  // Under a pass through black (passOver) the air is silent, and comes back a second before the picture does.
  const hush = performance.now() < bedQuietUntil;
  const air = p2AirOf(st);
  p2Bed(hush ? null : air.bed);
  // The afternoon going by at the camp: one rush of air with the cloud's shadows.
  if (st.camp?.day?.lapse !== undefined && st.camp.day.dusk === undefined) lapseHeard || ((lapseHeard = true), p2Rush(DAY.lapse.sec));
  else if (!st.camp?.day) lapseHeard = false;
  runTuneTick(st);
  // The trail's finds he has taken: kept on this device (each a flag, nothing attached yet), so they don't lie there again.
  if (st.roadwalk?.trail) trailKeep(st.roadwalk.trail.found);
  // The open walk's rescue film, while the room waits for it.
  if (st.roadwalk) campFilm(st.roadwalk.rescue?.film ?? undefined), roadHerd(st.roadwalk, st.dusk);
  // The town's places with the open road's offspring (server/herd.ts): the same cues.
  if (st.pickers || st.beacon) herdCues((st.pickers ?? st.beacon)!.shard.sapped, st.dusk);
  // The easter egg's carved stone, once he has it: the open walk is beaten, and the lamp hand's skin is his (Ladi, 1 Jan).
  if (st.roadwalk?.egg?.found) for (const s of earn(EARNED.openWalk)) rewardShow("Unlocked for multiplayer", `${s.name} skin`);
  // The hub's first night: her hand, filmed, while the room waits for it.
  else if (st.hub) campFilm(st.hub.film);
  if (st.dying) dyingSound(st.dying, s);
  else if (st.sieve) void 0;
  else if (st.rescue) rescueSound(st.rescue);
  else if (st.ship) shipSound(st.ship);
  else if (st.fight) (fightMusic(st.fight, room!.phase === "playing" && !st.fight.dying), offspringSfx(st.fight, room!.phase === "playing"), slipWatch(st.fight));
  // The camp walk: the yard tune, and the cook's fire and, at the light's edge, the nightshades' hush.
  else if (st.camp) campSfx(hush ? undefined : st.camp), st.camp.day || st.camp.night2 || st.camp.teaser ? void 0 : campMusic(st.camp), campStill(st.camp.still), campFilm(st.camp.film), night2Watch(st.camp.night2);
  // Run 2: the crew's work song, and its last phrase with the cheer.
  else if (st.run2) run2Sfx(st.run2), run2Music(st.run2), campFilm(st.run2.scene?.end?.film);
  // The flashback's trial: its music (p2-fb-trial, started with the piece), and the examiners' bell when the sand runs out and she has her place.
  else if (st.trial) trialSound(st.trial);
  // The wreck city (runs 7 to 9): run 1's dark and nightshades, and run 5's bell for the curfew.
  else if (st.city) run1Sfx(st.run1, false), cityBell(st.city, s.tick, (level) => p2CurfewBell(level / 0.6));
  // Run 1: no music, no bell; only the wreck and what moves on it.
  else if (st.run1) run1Sfx(st.run1, air.creak, !!st.roadwalk?.rescue?.film), st.wayside && (waysideBell(st.wayside, s.tick), waysideOffspring(st.wayside));
  // The rest is the Kindling's music (Part 1's), but not over a walk with a tune of its own (runTuneTick): both played at once (Ladi, 31 Dec).
  else if (hasOwnTune(st)) void 0;
  else if (room!.phase === "playing" && musicFor !== st.movement) {
    musicFor = st.movement;
    sound.playMusic(st.movement); // starts on a tick, so the beat lines up with the 600 ms steps
  }
  const prev = prevSnap;
  const board = shrineFor(room!.shrine, room!.teams).board;
  const half = board.width / 2;
  for (const b of s.banks) {
    if (b.guild !== 0) continue;
    const holder = prev?.wisps.find((w) => w.id === b.wisp)?.holder ?? null;
    const crew = holder !== null && holder !== me ? s.players.find((p) => p.id === holder) : undefined;
    if (crew) sound.bankChime(s.tick, "crew", (crew.x - board.center.x) / half);
    else sound.bankChime(s.tick, "rook");
  }
  if (prev && (s.scores[1] ?? 0) > (prev.scores[1] ?? 0)) sound.kesChime();
  // Hesta stones the wisps: the boulder sound, once for all of them.
  if (prev && s.wisps.some((w) => w.rooted) && !prev.wisps.some((w) => w.rooted)) sound.stoneCast();
  // Kes strings a wisp: a small crackle.
  if (prev && (s.string?.length ?? 0) > (prev.string?.length ?? 0)) sound.stormJoin();
  const mine = s.players.find((p) => p.id === me);
  const was = prev?.players.find((p) => p.id === me);
  if (!mine) return;
  if (mine.slipped && !was?.slipped) sound.slipKnock();
  if (s.stops?.some((b) => b.player === me)) sound.bankPlop();
  const w = mine.beam !== null ? s.wisps.find((x) => x.id === mine.beam) : undefined;
  const dist = (x: { x: number; y: number }) => Math.hypot(x.x - board.center.x, x.y - board.center.y);
  if (w && room!.phase === "playing") {
    if (was?.beam !== mine.beam) {
      sound.catchClick();
      pullFrom = Math.max(1, dist(w));
    }
    sound.pullHum(1 - dist(w) / pullFrom);
  } else sound.pullHum(null);
}

let dyingPart = "";
let dyingLurch = 0;
let dyingStill = -1;
let dyingCometOn = true;

/** Run 8 with the first pull (a test), its third take, the tug; ?pull=2 in the address plays the second take (v112), ?pull=1 the first (v111), ?nopull=1 none (v108). */
function sieveRoom() {
  const r = new SieveRoom();
  const q = new URLSearchParams(location.search);
  if (q.has("nopull")) r.pullMode = "off";
  else if (q.get("pull") === "1") r.pullMode = "quiet";
  else if (q.get("pull") === "2") r.pullMode = "loud";
  // Reaction stills: picture 4 (the tug itself) is off unless asked for; all of them off with ?nostills.
  if (q.has("nostills")) r.stillsOn = false;
  else stills.preload("r8-");
  return r;
}

/**
 * Run 9, the rescue, reworked from Ladi's notes. Switches: ?patch=react (the default: the patch
 * goes for light and swells over a heap), ?patch=seek (goes for light at one size), ?patch=line
 * (the first build's fixed lines), ?patch=drag (the first sketch's carrying-off); ?kes=banks (the
 * first build's Kes, who banked her own); ?flare=1 (a try: three in quick succession give a pip
 * more); ?nostills leaves the pictures out, the one that stops play too.
 */
function rescueRoom() {
  const r = new RescueRoom();
  const q = new URLSearchParams(location.search);
  const aim = q.get("patch");
  if (aim === "drag") r.patchMode = "drag";
  // The rule: it goes for the brightest thing (bait, the run's own). ?patch=clock is the build before it (v155).
  if (aim === "bait" || aim === "clock" || aim === "react" || aim === "seek" || aim === "line") r.patchAim = aim;
  // How long the lamp waits between two wisps (14 ticks is the run's own; ?sip=10 to compare, 0 for none).
  const sip = q.get("sip");
  if (sip !== null && Number(sip) >= 0 && Number(sip) <= 30) (RESCUE.patch.bait as { sip: number }).sip = Math.round(Number(sip));
  const clock = (q.get("clock") ?? "").split(",").map(Number);
  if (clock.length === 3 && clock.every((n) => n > 0 && n < 1)) (RESCUE.patch.clock as { at: readonly number[] }).at = clock;
  if (q.get("kes") === "banks") r.kesMode = "banks";
  if (q.get("kes") === "still") r.kesIdle = "still";
  if (q.get("flare") === "1") r.flareOn = true;
  const lamp = q.get("lamp");
  if (lamp === "holds" || lamp === "leaks") r.lampMode = lamp;
  rescueHeard = { flew: "", lifted: 0, fill: 0, gutter: false, went: -9, told: false };
  if (q.has("nostills")) r.stillsOn = false;
  else stills.preload("r9-");
  patchHeard = 0;
  return r;
}

/**
 * Run 10, the ship home. The wisps are spread over the whole width of the cloud in view, so on a
 * screen held upright, which shows less to the sides, the lanes stop sooner (SHIP.offNarrow).
 * Switches: ?speed=0, ?banks=0 and ?hauls=0 each turn one part of the game off (SHIP's header says
 * what each is); ?len=200 is the long run (120 ticks is the run's own); ?far=10 sets the farthest lane (tiles off the rail, 4 to 30; 20 is the run's own); ?reach=10 or 12 sets how
 * far his pull reaches from the middle of the deck (8 is the run's own); ?nodraw leaves a hauled
 * wisp lying at the rail for him to pull again; ?wind=0.75 or 1.25 (anything from 0.5 to 1.5)
 * makes the wind that much of what it is; ?nostills leaves the three views over the bow out.
 */
function shipRoom() {
  const r = new ShipRoom();
  const q = new URLSearchParams(location.search), wind = Number(q.get("wind"));
  if (wind >= 0.5 && wind <= 1.5) r.windScale = wind;
  const reach = Number(q.get("reach"));
  if ([8, 10, 12].includes(reach)) r.reach = reach;
  const far = Number(q.get("far"));
  r.far = far >= 4 && far <= SHIP.offMax ? Math.round(far) : innerHeight > innerWidth ? SHIP.offNarrow : SHIP.off[1];
  if (q.has("nodraw")) r.draws = false;
  // The three parts of the game, each to be felt by turning it off, and the run's length.
  if (q.get("speed") === "0") r.speedOn = false;
  if (q.get("banks") === "0") r.banksOn = false;
  if (q.get("hauls") === "0") r.haulsOn = false;
  const len = Number(q.get("len"));
  if (len >= 60 && len <= SHIP.ticksLong) r.len = Math.round(len);
  if (q.has("nostills")) r.stillsOn = false;
  else stills.preload("r10-");
  shipCut(false);
  return r;
}

/** Run 10's sounds: the wind and the lamp, and from half way one slow stroke of the bell from home, a little nearer each time. */
function shipSound(r: NonNullable<StoryView["ship"]>) {
  if (r.bell) sound.greatBell(0.22 + 0.2 * r.home);
  // A cloud bank: a low rush from its side, growing as its front comes down on the ship, and falling away as it goes astern.
  const b = r.bank;
  if (b && r.gutter === undefined) {
    const coming = Math.max(0, Math.min(1, 1 - (-SHIP_DECK.hl - b.front) / 46)), going = Math.max(0, Math.min(1, (b.front - b.len - SHIP_DECK.hl) / -30 + 1));
    sound.cloudRush(b.front < -SHIP_DECK.hl ? 0.12 + 0.6 * coming : Math.min(1, 0.72 + 0.28 * going) * going, b.side * 0.8);
  } else sound.cloudRush(0);
  // A big one going in is heard as three.
  if ((r.fed ?? 0) > 1) sound.feedChime(r.fed!);
  // He goes over the rail: the picture cuts before he lands.
  if (r.over !== undefined) shipCut(true);
}

/** Run 10's end: no result screen. A quick cut to black as he goes over the rail, held a moment, and then the menu. */
let shipFade: HTMLElement | null = null;
let shipLeft: ReturnType<typeof setTimeout> | null = null;
function shipCut(on: boolean) {
  sound.cloudRush(null);
  if (!on) {
    if (shipLeft) clearTimeout(shipLeft);
    shipLeft = null;
    shipFade?.remove();
    shipFade = null;
    return;
  }
  if (shipFade) return;
  const f = (shipFade = document.createElement("div"));
  f.className = "fade-black quick";
  document.body.appendChild(f);
  // Black as he clears the rail, which is the last of the run's ticks.
  setTimeout(() => f.classList.add("on"), Math.max(0, SHIP.railTicks * tickMs - 650));
}
/** The run is over: hold the black, then back to the menu. (The Offering, which it cuts to, is not in the build yet.) */
function shipDone() {
  if (shipLeft) return;
  shipCut(true);
  shipFade?.classList.add("on");
  shipLeft = setTimeout(() => {
    shipLeft = null;
    const f = shipFade;
    shipFade = null;
    // In Part 1's chain, nothing between it and the Offering.
    if (chainAt >= 0) chainOn();
    else leave();
    setTimeout(() => f?.classList.remove("on"), 200);
    setTimeout(() => f?.remove(), 1100);
  }, 1600);
}

/**
 * Run 9's sounds: a chime as each wisp goes into the lamp (climbing with the pips), a horn as a
 * boat lifts, the wind and one low sound as the lamps on the patch's course begin to gutter, and
 * while it is on the board the music thinned to one low note. Also takes the full-screen still down
 * when the room goes on.
 */
let patchHeard = 0;
let rescueHeard = { flew: "", lifted: 0, fill: 0, gutter: false, went: -9, told: false };
function rescueSound(r: NonNullable<StoryView["rescue"]>) {
  if (stills.fullUp && !r.hold) stills.fullOff();
  const last = r.flew?.[r.flew.length - 1], key = last ? `${last.tick}:${last.x}:${last.y}` : "";
  const fill = r.boats.reduce((a, b) => a + b, 0);
  // A restart (the boats empty again), not a pip guttering out.
  if (r.lifted < rescueHeard.lifted || (fill === 0 && rescueHeard.fill > 1)) rescueHeard = { flew: "", lifted: 0, fill: 0, gutter: false, went: -9, told: false };
  // The lamp does not keep its light: a sputter as the newest pip starts to flicker, and a small falling note as it goes.
  const gutter = r.lamp?.gutter !== undefined;
  if (gutter && !rescueHeard.gutter) sound.lampGutter();
  rescueHeard.gutter = gutter;
  // (Nothing is heard of a pip that goes out under the patch: the strip shows it, and that is all.)
  if (r.lamp?.went !== undefined && r.lamp.went !== rescueHeard.went) (rescueHeard.went = r.lamp.went), r.lamp.sat || r.lamp.dark || sound.pipOut();
  if (key && key !== rescueHeard.flew) sound.pipChime(((fill - 1) % r.perBoat + r.perBoat) % r.perBoat);
  rescueHeard.flew = key || rescueHeard.flew;
  rescueHeard.fill = fill;
  if (r.lifted > rescueHeard.lifted || (r.ending !== undefined && r.ending >= 0 && rescueHeard.lifted < r.boats.length)) sound.boatHorn(), (rescueHeard.lifted = r.ending !== undefined && r.ending >= 0 ? r.boats.length : r.lifted);
  // Told on its clock: the music thins from the first cold lamp (the low note takes over when it is on the board).
  const told = !!r.tell;
  if (told !== rescueHeard.told) {
    rescueHeard.told = told;
    if (told) sound.duckMusic(0.4, 1.5);
    else if (!r.patch) sound.duckMusic(1, 1.2);
  }
  // On the board (not in its warning, not sitting at the end): the low note.
  sound.patchDrone(!!r.patch && r.patch.warn <= 0 && !r.patch.sit && !r.hold);
  if (!r.patch || r.patch.sit) return void (patchHeard = 0);
  if (patchHeard === r.patch.n) return;
  patchHeard = r.patch.n;
  sound.lurchGroan();
  sound.wind(6);
}

/** Run 8's pull: the sound of the wind-up, the snap and the silence; the eye opens out to the whole island while it holds, and comes back. */
let pullSeen = "";
let pullView: { scale: number; follow: boolean; k: number; at: number } | null = null;
function stepPull(pull: NonNullable<StoryView["sieve"]>["pull"], board: Board) {
  const ph = pull?.phase ?? "";
  if (ph !== pullSeen) {
    if (ph === "wind") sound.pullWind((pull!.left * tickMs) / 1000);
    if (ph === "hold") {
      sound.pullSnap();
      setTimeout(() => sound.hush((pull!.left * tickMs) / 1000 - 0.15), 150);
      sound.windOff(0.1);
    }
    // The tug: a draw that rises for the whole of it and cuts off dead, then nothing.
    if (ph === "tug") sound.pullDraw((pull!.left * tickMs) / 1000), sound.windOff(0.6);
    if (ph === "after" && pullSeen === "tug") sound.hush((pull!.left * tickMs) / 1000);
    if ((pullSeen === "hold" || pullSeen === "after") && room?.story?.sieve) sound.wind(1.5);
    pullSeen = ph;
  }
  // The tug keeps the eye on him and only eases out a little, and back.
  const tug = ph === "tug" || ph === "after";
  if (tug || pullView?.k === -1) {
    if (!pullView) pullView = { scale: cam.scale, follow: cam.follow, k: -1, at: performance.now() };
    const V = pullView;
    cam.scale += ((tug ? V.scale * 0.82 : V.scale) - cam.scale) * 0.03;
    if (!tug && Math.abs(cam.scale - V.scale) < 0.2) (cam.scale = V.scale), (pullView = null);
    return;
  }
  const open = ph === "hold";
  if (!pullView && !open) return;
  if (!pullView) (pullView = { scale: cam.scale, follow: cam.follow, k: 0, at: performance.now() }), (cam.follow = false);
  const V = pullView;
  // The second take: close on the staged wisp for the snap, then open out to the whole island.
  const close = open && pull?.loud && pull.focus && performance.now() - V.at < 750 ? pull.focus : null;
  if (close) {
    cam.scale += (V.scale * 1.6 - cam.scale) * 0.25;
    cam.cx += (close.x + 0.5 - cam.cx) * 0.25;
    cam.cy += (close.y + 0.5 - cam.cy) * 0.25;
    return;
  }
  V.k += ((open ? 1 : 0) - V.k) * 0.12;
  const whole = cam.fitScale(board) * 0.92;
  cam.scale += ((open ? whole : V.scale) - cam.scale) * 0.12;
  cam.cx += (board.width / 2 - cam.cx) * 0.12 * V.k;
  cam.cy += (board.height / 2 + 0.5 - cam.cy) * 0.12 * V.k;
  if (!open && V.k < 0.02 && Math.abs(cam.scale - V.scale) < 0.3) (cam.scale = V.scale), (cam.follow = V.follow), (pullView = null);
}

/** Runs 6 and 7 with Ladi's switches: add ?calls=1 (Lumi calls), ?noback=1 (her line gives nothing back) or ?nocloud=1 (the cloud never reaches Rook) to the address to try the other way. */
function dyingRoom() {
  const r = new DyingRoom();
  const q = new URLSearchParams(location.search);
  if (q.has("calls")) r.switches.lumiCalls = true;
  if (q.has("noback")) r.switches.lineGivesBack = false;
  if (q.has("nocloud")) r.switches.cloudOverRook = false;
  if (q.has("stillsonly")) r.switches.cometOnMap = false;
  if (q.has("nocrowd")) r.switches.crowdShown = false;
  dyingCometOn = r.switches.cometOnMap;
  return r;
}

/**
 * Runs 6 and 7. Run 6 is loud: Lumi's alarm bell, steady, the fire as loud as it is high, and the
 * timbers at each lurch. At the bottom they go one at a time, and her bell is the last. Then the
 * rush from above, the strike under the pictures, and in run 7 each lift.
 */
/** The alarm's pictures are up: the run under them makes no sound yet. */
let alarmUp = false;
let alarmDrawn = 0;
function dyingSound(d: NonNullable<StoryView["dying"]>, s: GameSnapshot) {
  if (alarmUp) return;
  const flame = s.flame ?? 0;
  const after = d.part !== "six" && d.part !== "bottom" && d.part !== "stills";
  if (d.part !== dyingPart) {
    if (d.part === "six") dyingLurch = d.lurch ?? 0;
    dyingPart = d.part;
  }
  if ((d.lurch ?? 0) !== dyingLurch) {
    dyingLurch = d.lurch ?? 0;
    sound.lurchGroan(after);
  }
  // The shrine's great bell, every four ticks; Lumi's hand bell at her post inside it, between its strokes.
  if (d.great && s.tick % 4 === 0) sound.greatBell();
  if (d.bell && s.tick % 2 === 1) sound.handBell(1);
  // Run 7 ends on her ordinary three rings, once the island is clear.
  if (d.part === "after" && dyingRung !== d.part) sound.handBell(3);
  dyingRung = d.part;
  // The rush from above: on to the strike, which comes after the first picture and the comet's fall on the map.
  const toStrike = room?.story?.dying && (DYING.bottom.ticks - DYING.bottom.orange) + (dyingCometOn ? DYING.landingShow.faces + DYING.landingShow.comet : 3);
  if (d.orange && d.part === "bottom" && !dyingOrange) sound.cometFall((toStrike || 5) * (tickMs / 1000));
  dyingOrange = !!d.orange;
  sound.fireBed(d.fire ? flame : null);
}
let dyingOrange = false;
let dyingRung = "";

/** Run 6: the eye once came in with the cloud; it now keeps the whole ground in view, with the village at its edge. Kept so a zoom left over is undone. */
let dyingZoomed = false;
let dyingFramed = false;
/**
 * The day passing into dusk: while the lamp hand goes round, the eye draws back to the camp inside its walls (DAY.eye),
 * so each lamp is seen to light; once the last one is lit it comes in again and looks a little down the road
 * (DAY.road), at the gate, the nightshades at the light's edge and the dark past them.
 */
let dayZoomFrom = 0, dawnEye = false;
const dayEye = { k: 0, x: 0, y: 0 };
function dayZoom(d: NonNullable<NonNullable<StoryView["camp"]>["day"]> | undefined) {
  // The dawn: the eye stands back at once (the black is still over it after night 1), and comes in to him when it is over.
  if (d?.dawn) {
    const E = DAY.dawn.eye;
    if (!dayZoomFrom) (dayZoomFrom = cam.scale), (cam.scale = Math.min(dayZoomFrom, cam.w / E.w, cam.h / E.h));
    (dayEye.x = E.x), (dayEye.y = E.y), (dayEye.k = 1), (dawnEye = true);
    return;
  }
  if (dawnEye && d && d.dusk === undefined && d.lapse === undefined) {
    cam.scale += (dayZoomFrom - cam.scale) * 0.03;
    dayEye.k += (0 - dayEye.k) * 0.03;
    if (dayEye.k < 0.01) (cam.scale = dayZoomFrom), (dawnEye = false), (dayZoomFrom = dayEye.k = 0);
    return;
  }
  dawnEye = false;
  if (!d || (d.dusk === undefined && d.lapse === undefined)) return void (dayZoomFrom = dayEye.k = 0);
  const round = d.lit.length < DAY_LAMPS.length, to = round ? DAY.eye : DAY.road;
  if (!dayZoomFrom) (dayZoomFrom = cam.scale), (dayEye.x = to.x), (dayEye.y = to.y);
  const want = round ? Math.min(dayZoomFrom, cam.w / DAY.eye.w, cam.h / DAY.eye.h) : dayZoomFrom;
  // Quicker while the afternoon goes by, so the camp is in view while the cloud's shadows cross it.
  const ease = d.dusk === undefined ? 0.07 : 0.03;
  cam.scale += (want - cam.scale) * ease;
  dayEye.k += (1 - dayEye.k) * ease;
  dayEye.x += (to.x - dayEye.x) * 0.03;
  dayEye.y += (to.y - dayEye.y) * 0.03;
}

function dyingZoom(d: NonNullable<StoryView["dying"]> | undefined, board: Board) {
  if (!d) return void (dyingZoomed = dyingFramed = false);
  const fit = cam.fitScale(board);
  // Once, as the run opens at the island view: back a little, to take in the terrace past the north edge.
  if (!dyingFramed) {
    dyingFramed = true;
    if (!cam.compact && Math.abs(cam.scale - fit) < 0.5) cam.scale = fit * DYING.terrace.viewZoom;
  }
  const closing = d.part === "six" || d.part === "bottom" || d.part === "stills";
  if (!closing) {
    if (!dyingZoomed) return;
    cam.scale += (fit - cam.scale) * 0.06;
    if (Math.abs(cam.scale - fit) < 0.2) (cam.scale = fit), (dyingZoomed = false);
    return;
  }
  // Not now the village stands at the island's edge: they would go out of the picture. The whole ground stays in view.
  const want = fit;
  if (want > fit * 1.02) dyingZoomed = true;
  if (dyingZoomed) cam.scale += (want - cam.scale) * 0.03;
}

/** The held pictures: the three of the landing, and the island clear of the cloud. Plain dark cards with the picture's name until the cutscene thread's pictures exist. */
/** The landing's drawn pictures, fetched and kept as the run opens, so each is there the moment it is called. */
const dyingArt = new Map<string, HTMLImageElement>();
/** The end of run 7 while it is up (alarm.ts riseCard). */
let risen: ReturnType<typeof riseCard> | null = null;
function dyingCard(d: NonNullable<StoryView["dying"]> | undefined) {
  const el = $("still");
  // Fetched as the run opens, so a picture is there the moment it is called.
  if (d && !dyingArt.size)
    for (const f of DYING.stills.files) {
      const img = new Image();
      img.alt = "";
      img.src = `stills/${f}.webp`;
      void img.decode?.().catch(() => {});
      dyingArt.set(f, img);
    }
  const n = !d ? -1 : d.still !== undefined ? d.still : d.part === "risen" ? 3 : -1;
  if (n === dyingStill) return;
  dyingStill = n;
  risen?.stop();
  risen = null;
  // The island clearing the cloud is the alarm's island shot the other way, moving (Ladi, 26 Nov).
  if (n === 3) {
    el.hidden = true;
    const sec = ((d!.stillTicks ?? DYING.risen.ticks) * tickMs) / 1000;
    risen = riseCard(sec);
    risen.el.style.animationDuration = `${sec}s`;
    return;
  }
  el.hidden = n < 0;
  if (n < 0) return;
  const name = n === 3 ? DYING.risen.name : DYING.stills.names[n]!;
  // The drawn picture, when there is one; its name on a dark card only if it never loads (not flashed up while it does).
  const file = DYING.stills.files[n];
  const img = file ? dyingArt.get(file) : undefined;
  const named = () => (el.innerHTML = `<div><small>picture to come</small><b>${esc(name)}</b></div>`);
  el.innerHTML = "";
  if (!img) named();
  else if (img.complete && img.naturalWidth) el.append(img);
  else (img.onload = () => dyingStill === n && el.append(img)), (img.onerror = () => dyingStill === n && named());
  el.classList.remove("in", "inout");
  el.style.animationDuration = "";
  void el.offsetWidth;
  // A picture held for a set time fades in and out again, onto the map (Ladi, 24 Nov).
  const up = d!.stillTicks ?? (n === 3 ? DYING.risen.ticks : 0);
  if (up) (el.style.animationDuration = `${(up * tickMs) / 1000}s`), el.classList.add("inout");
  else el.classList.add("in");
  // The strike lands under her picture.
  if (n === 2) {
    sound.cometStrike();
    // Seen on the map, it lands with a flash before her picture comes up.
    if (d!.stillTicks) {
      const f = $("flash");
      f.classList.remove("go");
      void f.offsetWidth;
      f.classList.add("go");
    }
  }
}

function stopStorySound() {
  sound.pullHum(null);
  sound.fireBed(null);
  sound.windOff(0.5);
  dyingPart = "";
  dyingCard(undefined);
  sound.stopMusic(0.3);
  fightMusic(undefined, false);
  offspringSfx(undefined, false);
  campSfx(undefined);
  run2Sfx(undefined);
  run1Sfx(undefined);
  p2Bed(null);
  // Between two stretches of the day walk the wind and the music carry across.
  if (!walkCarry) runMusic(null), sound.walkWind(null);
  wideOff();
  campMusic(undefined);
  campFilm(undefined);
  run2Music(undefined);
  musicFor = -1;
}

/** A walk's goal line, and its "Play ...?" question with two buttons (the room waits for the answer; walking off is a no). */
let askShown = "";
function renderWalkGoal(pond: NonNullable<RoomView["story"]>["pond"] | undefined) {
  const goal = $("walk-goal");
  const text = pond?.goal && !pond.leaving && !pond.done ? pond.goal : "";
  goal.hidden = !text;
  if (goal.textContent !== text) goal.textContent = text;
  const box = $("walk-ask");
  const a = pond?.ask;
  box.hidden = !a;
  const key = a ? `${a.text}|${a.choices.join("|")}|${a.no}` : "";
  if (!a || key === askShown) return void (askShown = key);
  askShown = key;
  box.querySelector("p")!.textContent = a.text;
  // A choice with no question over it (the handshake): the buttons alone.
  box.querySelector("p")!.hidden = !a.text;
  const btns = box.querySelector(".btns")!;
  btns.replaceChildren();
  a.choices.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "big yes";
    b.textContent = c;
    b.onclick = () => link?.send({ t: "answer", yes: true, pick: i });
    btns.append(b);
  });
  const no = document.createElement("button");
  no.className = "ghost no";
  no.textContent = a.no;
  no.onclick = () => link?.send({ t: "answer", yes: false });
  btns.append(no);
  btns.classList.toggle("many", a.choices.length > 1);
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
  const story = room.story;
  renderWalkGoal(story?.pond ?? (story?.street && { lantern: { x: 0, y: 0 }, goal: story.street.goal, ...(story.street.ask ? { ask: story.street.ask } : {}), ...(story.street.done ? { done: true } : {}) }) ?? (story?.hub && { lantern: { x: 0, y: 0 }, ...(story.hub.goal && !story.hub.held ? { goal: story.hub.goal } : {}), ...(story.hub.ask ? { ask: story.hub.ask } : {}), ...(story.hub.done ? { done: true } : {}) }) ?? (story?.town?.ask && { lantern: { x: 0, y: 0 }, ask: story.town.ask }) ?? (story?.camp && { lantern: { x: 0, y: 0 }, ...(story.camp.goal ? { goal: story.camp.goal } : {}), ...(story.camp.ask ? { ask: story.camp.ask } : {}), ...(story.camp.done ? { done: true } : {}) }) ?? (story?.city?.lantern?.goal && !story.city.end ? { lantern: { x: 0, y: 0 }, goal: story.city.lantern.banks ? `${RUN9_WORDS.lights}: ${story.city.lantern.banks} of ${story.city.lantern.need}` : RUN9_WORDS.goal } : undefined));
  $("walk-goal").classList.toggle("under-pips", !!story?.city?.lantern);
  $("score-1").classList.toggle("kes", !!story);
  $("mute").hidden = !story;
  $("call").hidden = !story?.canCall;
  // In an optional run the strip takes the middle of the top row; on a narrow screen the Send button goes under it.
  document.body.classList.toggle("opt-call", !!story?.canCall && !!story?.opt);
  callHint();
  if (story) {
    const rv = story.rival;
    $("score-1").hidden = !rv;
    // (The border road's walk has no lamp to fill and no warmth to lose: no pips.)
    const noPips = !!story.border?.walk || !!story.roadwalk || !!story.house || !!story.beacon;
    borderCoin(story.border && !story.border.walk ? story.border.found.length : 0);
    renderRun2Pips(story.run2 ?? (!noPips && story.run1 ? { filled: story.run1.banks, of: story.run1.of, warm: -1 } : undefined), noPips ? undefined : story.run1);
    renderTrial(story.trial);
    // The free walk on the pond (and Part 2's camp): no score and no clock, just the place's name.
    // Part 2's run 2 has no clock either: its row of pips counts.
    if (story.citywalk) return ($("score-0").hidden = true), ($("ticks").textContent = story.title), renderPad(s);
    if (story.pond || story.camp || story.run2 || story.run1 || story.trial || story.daywalk || story.arrival || story.hub || story.street) {
      $("score-0").hidden = true;
      // The wayside fires have a glass: what is left of it, in seconds.
      const wy = story.wayside;
      // Run 6 (v5) has none: the title, and the tears in its back once it is in.
      $("ticks").textContent = wy && wy.run === 5 ? `${story.title} · ${fmtTime((wy.left * tickMs) / 1000)}` : wy?.it && wy.v5 ? `${story.title} · ${"◆".repeat(wy.v5.tears)}${"◇".repeat(Math.max(0, wy.v5.of - wy.v5.tears))}` : eggRound(story) ?? story.title;
      // The wreck city: the curfew glass on the top line, and the cart's way to the gate as the row of pips.
      // The lantern scene on run 8's street: its name, and no row of lamps.
      if (story.city?.run8?.scene) return ($("ticks").textContent = LANTERN.title), document.getElementById("run2-pips")?.remove(), renderPad(s);
      if (story.city && !story.street) $("ticks").textContent = cityHud(story.city, story.title, tickMs, story.run1);
      return renderPad(s);
    }
    // The dying brazier: nothing to count and no clock.
    // (An optional run counts on its own strip, which is drawn over the board.)
    if (story.dying || story.sieve || story.rescue || story.ship || story.opt) {
      $("score-0").hidden = true;
      if (story.opt) $("score-1").hidden = true;
      $("ticks").textContent = "";
      return renderPad(s);
    }
    if (rv) $("score-1").textContent = `${cam.compact ? rv.short : rv.name} ${rv.score}`;
    if (room.phase === "countdown") {
      $("ticks").textContent = `🔔 ${story.title}`;
      return renderPad(s);
    }
  }
  if (story) {
    const len = room.roundTicks ?? ROUND_TICKS;
    const left = s ? len - s.tick : len;
    const tide = shrineFor(room.shrine, room.teams).gimmicks.tide;
    const tideNote = tide && s && room.phase !== "countdown" ? ` · tide ${tideIn(s.tick + 1, tide) ? "in" : "out"} (${tide - ((s.tick + 1) % tide)})` : "";
    $("ticks").textContent = (story ? `${story.title} · ` : "") + (room.phase === "countdown" ? `Starts in ${room.countdown}` : story?.note ?? `${left} ticks · ${fmtTime((left * tickMs) / 1000)}${tideNote}`);
  } else {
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
    // Fire and ice stones: the cold snap when it is near or on, or else which sides are awake and for how long.
    const ff = room.phase === "playing" && s?.frostfire ? { turn: stoneTurn(s.tick), snap: coldSnapAt(s.tick) } : null;
    const secs = (n: number) => Math.max(1, Math.ceil((n * tickMs) / 1000));
    const stoneNote = !ff ? "" : ff.snap?.in ? ` · Cold snap in ${secs(ff.snap.in)}` : ff.snap ? ` · Lake frozen ${secs(ff.snap.left)}` : ` · ${(room.teams === 3 ? ["Stones by the starts", "Stones between the starts"] : ["East and west stones", "North and south stones"])[ff.turn.pair]} ${secs(ff.turn.left)}`;
    const circleNote = !circle ? "" : circle.rush ? ` · Rush! ${Math.max(1, Math.round((circle.rush * tickMs) / 1000))}` : ` · Stones ${circle.lit}/8`;
    $("ticks").textContent =
      room.phase === "loading"
        ? ""
        : room.phase === "countdown"
        ? `Starts in ${room.countdown}`
        : m?.mode === "score"
          ? `First to ${m.target} · ${fmtTime(((s?.tick ?? 0) * tickMs) / 1000)}${tideNote}${circleNote}${stoneNote}`
          : m?.mode === "lastlight"
            ? `Last light · ${fmtTime(((s?.tick ?? 0) * tickMs) / 1000)}${tideNote}${circleNote}${stoneNote}`
            : `${fmtTime((left * tickMs) / 1000)}${fireNote}${tideNote}${circleNote}${stoneNote}`;
  }
  renderPad(s);
}

/** Part 2's run 2: a row of sixteen pips under the top bar, lit as the brazier fills, with a gap at warm. */
function renderRun2Pips(r: { filled: number; of: number; warm: number } | undefined, run1?: NonNullable<RoomView["story"]>["run1"]) {
  let el = document.getElementById("run2-pips");
  if (!run1) frost(-1, 3, false);
  if (!r) {
    if (el) el.hidden = true;
    return;
  }
  if (!el) {
    el = document.createElement("div");
    el.id = "run2-pips";
    el.setAttribute("role", "img");
    $("walk-goal").before(el);
  }
  el.hidden = false;
  // Run 1 also shows his warmth: three marks, and frost creeping in from the screen's edge as they go.
  const key = `${r.filled}/${r.of}/${run1?.warmth ?? ""}`;
  if (run1) frost(run1.warmth, run1.of3, run1.closing !== undefined);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.setAttribute("aria-label", `The brazier: ${r.filled} of ${r.of}` + (run1 ? `. Warmth: ${run1.warmth} of ${run1.of3}` : ""));
  el.classList.toggle("many", r.of > 16);
  el.innerHTML = Array.from({ length: r.of }, (_, i) => `<i class="${i < r.filled ? "lit" : ""}${i === r.warm ? " warm" : ""}"></i>`).join("") + (run1 ? `<b class="warmth">${Array.from({ length: run1.of3 }, (_, i) => `<i class="${i < run1.warmth ? "on" : ""}"></i>`).join("")}</b>` : "");
}

/** Run 1: frost from the screen's edge as his warmth goes, and the dark closing over him at none. */
function frost(warmth: number, of: number, closing: boolean) {
  let el = document.getElementById("run1-frost");
  if (warmth < 0) {
    if (el) el.hidden = true;
    return;
  }
  if (!el) {
    el = document.createElement("div");
    el.id = "run1-frost";
    $("walk-goal").before(el);
  }
  el.hidden = false;
  el.style.setProperty("--frost", String(Math.max(0, of - warmth) / of));
  el.classList.toggle("closing", closing);
}

function renderPad(s: GameSnapshot | null) {
  const p = s?.players.find((q) => q.id === me);
  $("mode").textContent = p?.mode === "push" ? "Push" : "Pull";
  $("mode").classList.toggle("push", p?.mode === "push");
  // The button always says which he is doing; a press changes it.
  const walking = p?.run === false;
  // Run 4 (the hunt): the run button is as big and as plain as the shard's, with its key.
  const fight = !!room?.story?.fight?.shard;
  if (fight && !document.body.classList.contains("touch")) $("run").innerHTML = `${walking ? "🚶 Walking" : "🏃 Running"}<small class="key">R</small>`;
  else $("run").textContent = walking ? "🚶 Walking" : "🏃 Running";
  for (const id of ["run", "run2"]) $(id).classList.toggle("fight", fight);
  $("run2").textContent = walking ? "Walking" : "Running";
  for (const id of ["run", "run2"]) {
    $(id).classList.toggle("walking", walking);
    $(id).setAttribute("aria-label", walking ? "Walking. Press to run" : "Running. Press to walk");
  }
  $("items").hidden = !itemsUp();
  if (!itemsUp() && inventoryOpen()) closeInventory();
  const staff = $("staff");
  staff.textContent = p?.mode === "push" ? "Push" : "Pull";
  staff.classList.toggle("push", p?.mode === "push");
  $("mode").textContent = p?.mode === "push" ? "→ Pull" : "→ Push";
  if (!document.body.classList.contains("touch")) $("mode").textContent = p?.mode === "push" ? "Push" : "Pull";
  $("mode").style.display = room?.story?.opt?.noPush ? "none" : "";
  // The hunters' yard has no lights to pull: the staff's buttons are greyed.
  for (const id of ["mode", "staff"]) {
    const off = !!room?.story?.hunters || !!room?.story?.bazaar || !!room?.story?.halls || !!room?.story?.town;
    ($(id) as HTMLButtonElement).disabled = off;
    $(id).style.opacity = off ? "0.4" : "";
  }
  // Part 2's camp walk: nothing to pull, and he does not run (his slower, watchful walk): only the stick.
  document.body.classList.toggle("hub", !!room?.story?.hub);
  // The teaser after the end: the picture goes black with the fire.
  document.body.classList.toggle("teaser-black", !!room?.story?.camp?.teaser?.black);
  teaserSound(room?.story?.camp?.teaser);
  teaserStill(!!room?.story?.camp?.teaser?.still);
  teaserStrip(!!room?.story?.camp?.teaser?.said);
  cityWalkHud(room?.story?.town ? undefined : room?.story?.citywalk);
  beaconHud(room?.story?.beacon);
  houseHud(room?.story?.house);
  crossingHud(room?.story?.crossing);
  streetNightHud(room?.story?.streetNight);
  pickersHud(room?.story?.pickers);
  huntersHud(room?.story?.hunters);
  bazaarHud(room?.story?.bazaar);
  townHud(room?.story?.town);
  townTripHud();
  edgeHud(room?.story?.edge);
  hallsHud(room?.story?.halls);
  fallenHud(room?.story?.fallen);
  walkMeter("cwarmth", "Warmth", room?.story?.crossing && room.story.crossing.warmth < 1 ? room.story.crossing.warmth : undefined, true);
  document.body.classList.toggle("day-lantern", !!room?.story?.town?.lantern && room.story.town.phase === "town");
  document.body.classList.toggle("camp-walk", !!room?.story?.citywalk || !!room?.story?.camp || !!room?.story?.daywalk || !!room?.story?.arrival || !!room?.story?.hub || (!!room?.story?.street && !room.story.city) || !!room?.story?.city?.run8?.scene);
  // Part 2, run 4: the one show/hide button for the shard.
  walkMeter("attention", "Attention", room?.story?.roadwalk?.attention ?? room?.story?.pickers?.attention ?? room?.story?.beacon?.attention ?? room?.story?.edge?.attention ?? room?.story?.town?.lantern?.attention);
  const warm = room?.story?.roadwalk?.warmth ?? room?.story?.beacon?.warmth ?? room?.story?.pickers?.warmth;
  walkMeter("warmth", "Warmth", warm !== undefined && warm < 1 ? warm : undefined, true);
  const sh = room?.story?.fight?.shard ?? room?.story?.wayside?.shard ?? room?.story?.city?.shard ?? room?.story?.roadwalk?.shard ?? room?.story?.beacon?.shard ?? room?.story?.house?.night?.shard ?? room?.story?.crossing?.shard ?? room?.story?.streetNight?.shard ?? room?.story?.pickers?.shard ?? room?.story?.hunters?.shard ?? room?.story?.edge?.shard ?? room?.story?.fallen?.shard ?? room?.story?.halls?.shard ?? room?.story?.town?.lantern?.shard ?? room?.story?.bazaar?.lantern?.shard;
  $("shard").hidden = !sh;
  if (sh) {
    // The key on the button, on a keyboard (Space; H as well).
    // Where the shard runs down (run 7): the button fills as it does, and reads "Shard brightening" while it is too far down to show.
    const { fill, low = false } = sh as { fill?: number; low?: boolean };
    $("shard").classList.toggle("meter", fill !== undefined);
    $("shard").classList.toggle("low", low);
    if (fill !== undefined) $("shard").style.setProperty("--fill", `${Math.round(fill * 100)}%`);
    // The open walk: an offspring drank it (R.herd), and it is greyed out for the rest of the stretch.
    const empty = (room?.story?.roadwalk ?? room?.story?.pickers ?? room?.story?.beacon)?.shard.sapped !== undefined;
    $("shard").classList.toggle("empty", empty);
    // The easter egg: a stone's charge (frost or fire) gives the shard's icon that element's look, and five pips under it go
    // out one a use (Ladi, 30 Dec: the pips are the only sign of the uses left). No charge: the plain icon, no pips.
    const charge = ROADWALK.egg.ring ? room?.story?.roadwalk?.egg?.charge : undefined, ch = charge?.elem;
    $("shard").classList.toggle("frost", ch === "frost");
    $("shard").classList.toggle("fire", ch === "fire");
    // Where the look wants it (egg.showFill, off on this walk): while a stone fills it, the button fills with that element too, from the foot up (Ladi, 2 Jan).
    const filling = ROADWALK.egg.ring ? room?.story?.roadwalk?.egg?.charging : undefined;
    $("shard").classList.toggle("filling", !!filling);
    if (filling) ($("shard").dataset.fills = filling.elem), $("shard").style.setProperty("--charge", `${Math.round(filling.k * 100)}%`);
    const label = empty ? ROADWALK.sap.button : city9Key(room?.story?.city, sh.shown) ?? (room?.story?.town?.lantern || room?.story?.bazaar?.lantern || room?.story?.house?.night || room?.story?.crossing || room?.story?.streetNight || room?.story?.pickers || room?.story?.hunters || room?.story?.edge || room?.story?.fallen || room?.story?.halls ? (sh.shown ? "Shut lantern" : "Open lantern") : undefined) ?? (low ? "Shard brightening" : sh.shown ? "Hide shard" : "Show shard"), key = document.body.classList.contains("touch") || empty ? "" : charge ? "Hold to clear" : "Space";
    const pips = charge ? Array.from({ length: ROADWALK.egg.uses }, (_, i) => `<i${i < charge.uses ? ' class="lit"' : ""}></i>`).join("") : "";
    if ($("shard").dataset.label !== label + key + (ch ?? "") + (charge?.uses ?? "")) {
      $("shard").dataset.label = label + key + (ch ?? "") + (charge?.uses ?? "");
      $("shard").innerHTML = SHARD_ICON + `<span class="txt"><span class="lbl">${label}</span>` + (key ? `<small class="key">${key}</small>` : "") + (pips ? `<span class="pips">${pips}</span>` : "") + `</span>`;
    }
    $("shard").classList.toggle("on", sh.shown);
    // A covered pull on a heavy light (it stirs and settles): the shard's button beats for a few seconds, so the
    // way through is on the screen (Ladi, 8 Dec: his thought alone "isn't a good enough clue").
    if ((room?.story?.wayside?.stir ?? room?.story?.city?.stir) && !sh.shown) shardNudge = performance.now() + 4000;
    $("shard").classList.toggle("nudge", !sh.shown && performance.now() < shardNudge);
    // The shared light cue: the button takes the warm pulse while opening it would do something here.
    $("shard").classList.toggle("cue", !sh.shown && !!room?.story?.cue?.button);
  }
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
  if (dk) fx.push(dk.in > 0 ? `Darkness falls in ${secs(dk.in)}${snap?.kids ? ": stay by a light, or the children freeze you" : ""}` : `Dark for ${secs(dk.left)}`);
  const ice = snap?.blocks;
  if (ice?.heard.some((h) => h[0] === me)) fx.push("They have found you: get to a light!");
  for (const [id, left] of ice?.iced ?? []) {
    const q = snap!.players.find((o) => o.id === id);
    if (q && q.guild === p?.guild) fx.push(id === me ? `Shut in ice ${secs(left)}: ${p?.items?.some((i) => i?.kind === "solar") ? "use Solar to melt it" : "a burning wisp or Solar breaks it"}` : `${q.name} is in the ice ${secs(left)}`);
  }
  if (p?.warmth !== undefined && p.warmth < 100) fx.push(`Warmth ${p.warmth}%${ice?.iced.some((i) => i[0] === me) ? "" : ": find light"}`);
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

/** Bramble Mere in the dark: who of my guild has been shut in ice, and what gets them out. */
function iceNews(was: GameSnapshot | null, now: GameSnapshot) {
  const mine = now.players.find((p) => p.id === me);
  if (!mine || !now.blocks) return;
  for (const [id] of now.blocks.iced) {
    const p = now.players.find((q) => q.id === id);
    if (!p || p.guild !== mine.guild || was?.blocks?.iced.some((i) => i[0] === id)) continue;
    toast(id === me ? "The children have shut you in ice. A burning wisp or Solar breaks it" : `${p.name} is shut in ice! Bring a burning wisp past them`);
  }
  for (const [id, saved] of now.blocks.out) if (id === me) toast(saved === 2 ? "Solar melted the ice" : saved ? "A burning wisp broke the ice" : "The ice has melted");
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
  if (m.toggleMode && room.story?.opt?.noPush) return;
  link?.send({ t: "act", ...m });
  // Optimistic HUD for the toggles; the next tick confirms.
  const p = snap?.players.find((q) => q.id === me);
  if (p && m.toggleMode) p.mode = p.mode === "pull" ? "push" : "pull";
  if (p && m.toggleRun) p.run = !p.run;
  renderHud();
}

/** What a tap at a screen point means: a wisp (with a generous radius) or a tile to walk to. */
/** What a tap at this spot does; `tap` is false for a hover, which only asks. */
function targetAt(sx: number, sy: number, tap = false): { action: Action; wisp: number | null } | null {
  if (!snap || !room) return null;
  // The ball game: a tap anywhere picks the square of his row it is nearest to left or right, so a finger need not land on the
  // square itself (Ladi, 9 Dec: "Can we make the clicks mobile friendly"); past either end it is the end square. First of all, so that nothing else near the row (the lamp's light) takes the tap.
  if (room.story?.street?.game) {
    const G = room.story.street.game;
    let best = 0, bd = Infinity;
    for (let c = 0; c < G.cols; c++) {
      const d = Math.abs(cam.toScreen(G.x0 + c + 0.5, G.y + 0.5, 0).x - sx);
      if (d < bd) (bd = d), (best = c);
    }
    return { action: { kind: "walk", to: { x: G.x0 + best, y: G.y } }, wisp: null };
  }
  const t = cam.toTile(sx, sy);
  const p = snap.players.find((q) => q.id === me);
  const radius = cam.compact ? 1.3 : 0.9;
  // On a phone the focused wisp always has a finger-sized target, however far out you've zoomed.
  if (document.body.classList.contains("touch")) {
    const f = snap.wisps.find((w) => w.id === padWisp);
    if (f) {
      const c = world?.wispScreen(f.id) ?? cam.toScreen(f.x + 0.5, f.y + 0.5, 0.75);
      if (Math.hypot(c.x - sx, c.y - sy) <= FOCUS_TAP_PX) return { action: { kind: "staff", wisp: f.id }, wisp: f.id };
    }
  }
  // A wisp the story marks (one the crew left, or Lumi's call) gets the focused wisp's finger-sized target, on any device.
  const mk = room.story?.mark ? snap.wisps.find((w) => w.id === room!.story!.mark!.wisp) : undefined;
  if (mk) {
    const c = cam.toScreen(mk.x + 0.5, mk.y + 0.5, 0.75);
    if (Math.hypot(c.x - sx, c.y - sy) <= bigTapRadius()) return { action: { kind: "staff", wisp: mk.id }, wisp: mk.id };
  }
  // Focus mode: every wisp you can see gets a finger-sized circle on screen, and the nearer centre wins.
  if (focusMode) {
    let near: { id: number; d: number } | null = null;
    for (const w of focusWisps()) {
      const c = world?.wispScreen(w.id) ?? cam.toScreen(w.x + 0.5, w.y + 0.5, 0.75);
      const d = Math.hypot(c.x - sx, c.y - sy);
      const usable = p && (p.mode === "push" || w.guild === p.guild || (!!w.gold && w.kept === undefined) || !!snap?.frostfire?.loose.includes(w.id));
      const score = d - (usable ? CONTROLS.focus.usablePx : 0);
      if (d <= bigTapRadius() && (!near || score < near.d)) near = { id: w.id, d: score };
    }
    if (near) return { action: { kind: "staff", wisp: near.id }, wisp: near.id };
  }
  let best: { id: number; d: number } | null = null;
  for (const w of snap.wisps) {
    const d = Math.hypot(w.x + 0.5 - t.x, w.y + 0.5 - t.y);
    // Prefer wisps your staff can affect right now.
    const usable = p && (p.mode === "push" || w.guild === p.guild || (!!w.gold && w.kept === undefined) || !!snap?.frostfire?.loose.includes(w.id));
    const score = d - (usable ? 0.4 : 0);
    if (d <= radius && (!best || score < best.d)) best = { id: w.id, d: score };
  }
  if (best) return { action: { kind: "staff", wisp: best.id }, wisp: best.id };
  // The free walk on the pond: people (and Lumi's lantern) can be tapped. A tap on one sends their tile.
  const pond = room.story?.pond;
  if (pond) {
    let hit: { at: Pt; d: number } | null = null;
    // Small things that answer (the statue, the skiff, her chair) get a finger-sized target. A house,
    // or any place more than a tile wide and deep, counts only where it is drawn: a tap on the path
    // beside it is a tap on the path (Ladi). Lamps, barrels and trees say nothing and take no taps.
    const home = shrineFor(room.shrine, room.teams), props = home.props ?? [];
    const kindAt = new Map(props.map((q) => [`${q.x},${q.y}`, q.kind]));
    const same = (q: { x: number; y: number; kind: string }, dx: number, dy: number) => kindAt.get(`${q.x + dx},${q.y + dy}`) === q.kind;
    const big = (q: { x: number; y: number; kind: string }) => (same(q, 1, 0) || same(q, -1, 0)) && (same(q, 0, 1) || same(q, 0, -1));
    const places = props.filter((q) => answersTap(q.kind) && !big(q));
    const things = [...snap.players.filter((q) => q.id !== me).map((q) => ({ at: { x: q.x, y: q.y }, h: 0.9 })), { at: pond.lantern, h: 0.3 }, ...places.map((q) => ({ at: { x: q.x, y: q.y }, h: 0.6 }))];
    for (const th of things) {
      const c = cam.toScreen(th.at.x + 0.5, th.at.y + 0.5, th.h);
      const d = Math.hypot(c.x - sx, c.y - sy);
      if (d <= Math.max(bigTapRadius(), cam.scale * 0.9) && (!hit || d < hit.d)) hit = { at: th.at, d };
    }
    if (hit) return { action: { kind: "walk", to: hit.at }, wisp: null };
    // A house or other big place, tapped on the model itself: one of its tiles, and the walk tells him which side to go to.
    const place = world?.placeAt(sx, sy);
    const on = place === "house" ? home.house && { x: home.house.x + Math.floor(home.house.w / 2), y: home.house.y + Math.floor(home.house.h / 2) } : place ? props.find((q) => q.kind === place) : null;
    if (on) return { action: { kind: "walk", to: { x: on.x, y: on.y } }, wisp: null };
  }
  // Part 2's camp walk: the people and the things to tap. A tap on one sends its tile.
  const camp = room.story?.camp;
  if (camp) {
    let hit: { at: Pt; d: number } | null = null;
    const things = [...snap.players.filter((q) => q.id !== me).map((q) => ({ at: { x: q.x, y: q.y }, h: 0.9 })), ...camp.taps.map((q) => ({ at: { x: q.x, y: q.y }, h: q.h }))];
    for (const th of things) {
      const c = cam.toScreen(th.at.x + 0.5, th.at.y + 0.5, th.h);
      const d = Math.hypot(c.x - sx, c.y - sy);
      if (d <= Math.max(bigTapRadius(), cam.scale * 0.9) && (!hit || d < hit.d)) hit = { at: th.at, d };
    }
    if (hit) return { action: { kind: "walk", to: hit.at }, wisp: null };
  }
  // The hub: a tap on the Fixer sends his tile (the room walks him up and opens the list).
  const hb = room.story?.hub;
  if (hb?.fixer.live) {
    const c = cam.toScreen(hb.fixer.x + 0.5, hb.fixer.y + 0.5, 1);
    if (Math.hypot(c.x - sx, c.y - sy) <= Math.max(bigTapRadius(), cam.scale * 0.9)) return { action: { kind: "walk", to: { x: hb.fixer.x, y: hb.fixer.y } }, wisp: null };
  }
  // The hub's open street door: a tap on it (or on the street past it) sends a tile outside, and the room walks him out.
  if (hb?.door) {
    const c = cam.toScreen(hb.door.x + 0.5, hb.door.y + 1.5, 0.6);
    if (Math.hypot(c.x - sx, c.y - sy) <= Math.max(bigTapRadius(), cam.scale * 1.1)) return { action: { kind: "walk", to: { x: hb.door.x, y: hb.door.y + 1 } }, wisp: null };
  }
  // The Fixer's street: a tap on someone, or on the step at the Fixer's door, sends that tile.
  const sr = room.story?.street;
  if (sr) {
    let hit: { at: Pt; d: number } | null = null;
    for (const th of [...sr.people.map((q) => ({ x: q.x, y: q.y, h: 0.9 })), { x: sr.door.x, y: sr.door.y - 1, h: 0.8 }]) {
      const c = cam.toScreen(th.x + 0.5, th.y + 0.5, th.h);
      const d = Math.hypot(c.x - sx, c.y - sy);
      if (d <= Math.max(bigTapRadius(), cam.scale * 0.9) && (!hit || d < hit.d)) hit = { at: { x: th.x, y: th.y }, d };
    }
    if (hit) return { action: { kind: "walk", to: hit.at }, wisp: null };
  }
  // The day walk: the things by the road. A tap on one sends its tile (the room walks him up and answers).
  const dw = room.story?.daywalk;
  if (dw) {
    let hit: { at: Pt; d: number } | null = null;
    for (const th of dw.things) {
      const c = cam.toScreen(th.x + 0.5, th.y + 0.5, th.h);
      const d = Math.hypot(c.x - sx, c.y - sy);
      if (d <= Math.max(bigTapRadius(), cam.scale * 0.9) && (!hit || d < hit.d)) hit = { at: { x: th.x, y: th.y }, d };
    }
    if (hit) return { action: { kind: "walk", to: hit.at }, wisp: null };
  }
  // Part 2, run 4: a tap on its back. From behind it with the shard out, a strike (the wound opens);
  // on the open wound, a pull (he stays where he is). Not behind it, the tap walks him as usual.
  const fit = room.story?.fight?.it;
  // Untouchable after its jump: a tap on it is sent anyway, so the view can show it turned aside (he doesn't walk into it).
  if (fit && (fit.wound > 0 || fit.strike === 2 || (room.story?.fight?.safe && !fit.hidden))) {
    const c = cam.toScreen(fit.x + 0.5, fit.y + 0.5, 1.2);
    if (Math.hypot(c.x - sx, c.y - sy) <= Math.max(bigTapRadius(), cam.scale * OFFSPRING.it.size * 0.7)) return tap && link?.send({ t: "fight", hit: true }), null;
  }
  // The open walk's easter egg: a tap on the back of one he is behind (its ring up) strikes; he does not walk into it.
  for (const eb of room.story?.roadwalk?.egg?.fight?.bodies ?? []) {
    if (eb.strike !== 2) continue;
    const c = cam.toScreen(eb.x + 0.5, eb.y + 0.5, 1.2);
    if (Math.hypot(c.x - sx, c.y - sy) <= Math.max(bigTapRadius(), cam.scale * eb.size * 0.7)) return tap && link?.send({ t: "fight", hit: true }), null;
  }
  // Run 6: the same tap, while its back's ring is up (the shard out, in reach): a strike if he is behind it; he does not walk into it.
  const wit = room.story?.wayside?.it, wring = room.story?.wayside?.v5?.ring;
  if (wit && wring) {
    const c = cam.toScreen(wit.x + 0.5, wit.y + 0.5, 1.2);
    if (Math.hypot(c.x - sx, c.y - sy) <= Math.max(bigTapRadius(), cam.scale * wit.size * 0.7)) return tap && link?.send({ t: "fight", hit: true }), null;
  }
  // Run 10: a tap on the ferryman (about his middle) does not walk Rook anywhere; it is answered, and he does not turn.
  const ferry = ferryAt();
  if (ferry) {
    const c = cam.toScreen(ferry.x, ferry.y, 0.9);
    if (Math.hypot(c.x - sx, c.y - sy) <= Math.max(bigTapRadius(), cam.scale * 0.8)) return tap && ferryTold(), null;
  }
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
  if (p.mode === "pull" && w.guild !== p.guild && !(!!w.gold && w.kept === undefined) && !snap?.frostfire?.loose.includes(w.id)) {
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

/** Focus mode: every wisp you can see has a large, ringed target. O on a keyboard, a long press on Next on a phone. It lasts the session. */
let focusMode = false;
/** On a phone: Next has become the Focus button (a long press on it changes it, and changes it back). */
let focusBtn = false;
function setFocusMode(on: boolean) {
  focusMode = on;
  if (on && document.body.classList.contains("touch")) focusBtn = true;
  if (on) markHint("focus");
  renderFocusBtn();
  toast(on ? "Focus mode on" : "Focus mode off");
}
const FOCUS_ICON = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="4.6 3.6" stroke-linecap="round"/><circle class="dot" cx="16" cy="16" r="5"/></svg><span>Focus</span>`;
function renderFocusBtn() {
  const b = $("next");
  b.classList.toggle("focus", focusBtn);
  b.classList.toggle("off", focusBtn && !focusMode);
  // The focus button's icon is the ring focus mode draws round each wisp, with a wisp in it: lit when it is on, hollow when off.
  const face = focusBtn ? "focus" : "next";
  if (b.dataset.face !== face) {
    b.dataset.face = face;
    if (focusBtn) b.innerHTML = FOCUS_ICON;
    else b.textContent = "Next";
  }
  b.setAttribute("aria-label", focusBtn ? `Focus mode ${focusMode ? "on" : "off"}. Hold for Next` : "Next wisp. Hold for focus mode");
}
/** The wisps focus mode works on: the ones this player can see (focus.ts). */
const focusWisps = () => (snap && room ? unhiddenWisps(snap, shrineFor(room.shrine, room.teams, room.seed), me).filter((w) => world?.wispShown(w.id) ?? true) : []);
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
  endLook();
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
  if (callMode && room?.story?.canCall && room.phase === "playing") {
    const t = cam.toTile(x, y);
    link?.send({ t: "call", x: Math.floor(t.x), y: Math.floor(t.y) });
    setCallMode(false);
    return;
  }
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
  const t = targetAt(x, y, true);
  if (!t) return;
  if (t.wisp !== null && !tapWisp(t.wisp)) return;
  noteTap(t.wisp, x, y);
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
  endLook();
  if (room?.phase !== "playing" || (e.target as HTMLElement).tagName === "INPUT") return;
  const k = e.key.toLowerCase();
  // The inventory: I opens and closes it, Esc closes it, and while it is open no other key reaches the game.
  if (inventoryOpen()) {
    if (k === "i" || k === "escape") closeInventory(), e.preventDefault();
    else if (k !== "tab" && k !== "enter" && k !== " ") e.preventDefault();
    return;
  }
  if (k === "i" && itemsUp() && !e.repeat) return void (openInventory(carriedNow), e.preventDefault());
  // The open walk's shard: Space or H, as its button says (Ladi, 31 Dec: it did nothing there).
  if ((k === " " || k === "h") && room.story?.roadwalk && !e.repeat) return void (shardPress(e.timeStamp) || shardToggle(), e.preventDefault());
  if (k === "`" && (toolsOn() || !room.story)) return void (toggleDebug(), e.preventDefault());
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
  if (room.story?.canCall && (k === "c" || (k === "escape" && callMode))) return void (setCallMode(k === "c" ? !callMode : false), e.preventDefault());
  if (k === "o") setFocusMode(!focusMode);
  else if ((k === "h" || k === " ") && (room.story?.fight?.shard || room.story?.town?.lantern || room.story?.bazaar?.lantern || room.story?.wayside || room.story?.city || room.story?.beacon || room.story?.house?.night || room.story?.crossing || room.story?.streetNight || room.story?.pickers || room.story?.hunters || room.story?.edge || room.story?.fallen || room.story?.halls)) shardToggle();
  else if (room.story?.city?.lantern && (k === "a" || k === "d" || k === "e")) link?.send({ t: "aim", turn: k === "a" ? -1 : 1 });
  else if (room.story?.city?.lantern && e.shiftKey && k.startsWith("arrow")) link?.send({ t: "aim", x: k === "arrowleft" ? -1 : k === "arrowright" ? 1 : 0, y: k === "arrowup" ? -1 : k === "arrowdown" ? 1 : 0 });
  else if (k === "q") act({ toggleMode: true });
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
/** Until when the shard's button beats after a covered pull on a heavy light (ms). */
let shardNudge = 0;
/** Part 2, run 4: show or hide the shard (the button, Space, or H; S still stops). */
function shardToggle() {
  if (room?.phase !== "playing" || !(room.story?.fight?.shard || room.story?.town?.lantern || room.story?.bazaar?.lantern || room.story?.wayside || room.story?.city || room.story?.roadwalk || room.story?.beacon || room.story?.house?.night || room.story?.crossing || room.story?.streetNight || room.story?.pickers || room.story?.hunters || room.story?.edge || room.story?.fallen || room.story?.halls)) return;
  if ((room.story?.roadwalk ?? room.story?.pickers ?? room.story?.beacon)?.shard.sapped !== undefined) return;
  link?.send({ t: "fight", shard: true });
}
/**
 * Holding the shard's button, Space or H lets a stone's charge go (Ladi, 2 Jan: "a way to remove the element charge prematurely").
 * Timed by the events' own clock (`at`, their timeStamp), so a slow frame never turns a tap into a hold. While it holds a charge a tap counts when it is let up, and a hold stopped partway does nothing. With no charge, a press is a tap at once.
 */
const TAP_MS = 300;
let letting: { at: number; timer: ReturnType<typeof setTimeout> } | null = null;
function shardPress(at: number): boolean {
  if (room?.phase !== "playing" || !room.story?.roadwalk?.egg?.charge) return false;
  if (letting) return true;
  const ms = ROADWALK.egg.letGo * 1000;
  letting = { at, timer: setTimeout(() => shardLetUp(at + ms), ms) };
  $("shard").style.setProperty("--let-ms", `${ms - TAP_MS}ms`);
  $("shard").style.setProperty("--tap-ms", `${TAP_MS}ms`);
  $("shard").classList.add("letting");
  return true;
}
/** The press ends, or has lasted long enough; no `at`: called off (the pointer slid away, the window lost the keys). */
function shardLetUp(at?: number) {
  if (!letting) return;
  clearTimeout(letting.timer);
  const ms = at === undefined ? NaN : at - letting.at;
  letting = null;
  $("shard").classList.remove("letting");
  if (ms < TAP_MS) shardToggle();
  else if (ms >= ROADWALK.egg.letGo * 1000) link?.send({ t: "fight", drop: true });
}
/** This press was taken by `shardPress`: the click that ends it is not another tap. */
let shardHeld = false;
$("shard").onpointerdown = (e) => void (e.button === 0 && (shardHeld = shardPress(e.timeStamp)));
$("shard").onpointerup = (e) => shardLetUp(e.timeStamp);
$("shard").onpointerleave = $("shard").onpointercancel = () => shardLetUp();
$("shard").oncontextmenu = (e) => e.preventDefault();
$("shard").onclick = (e) => {
  if (e.detail === 0 || !shardHeld) shardToggle();
  shardHeld = false;
};
window.addEventListener("keyup", (e) => void ((e.key === " " || e.key.toLowerCase() === "h") && shardLetUp(e.timeStamp)));
window.addEventListener("blur", () => shardLetUp());
$("use").onclick = () => useItem(0);
$("use2").onclick = () => useItem(1);
$("run").onclick = () => act({ toggleRun: true });
$("items").onclick = () => itemsUp() && toggleInventory(carriedNow);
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

/** Wisps the pad's Staff button can work in the current mode, nearest first (focus.ts). */
const padChoices = () => (snap && room ? staffChoices(snap, shrineFor(room.shrine, room.teams, room.seed), me) : []);

/** Keeps the pad's wisp valid: if it's gone or the wrong kind, take the nearest one. */
function padTarget(): number | null {
  const c = padChoices();
  if (!c.some((w) => w.id === padWisp)) padWisp = c[0]?.id ?? null;
  return padWisp;
}

// A long press on Next makes it the Focus button, with focus mode on; a long press on that gives Next back.
let nextHold = 0;
let nextLong = false;
const nextBtn = $("next");
nextBtn.addEventListener("pointerdown", () => {
  nextLong = false;
  clearTimeout(nextHold);
  nextHold = window.setTimeout(() => {
    nextLong = true;
    focusBtn = !focusBtn;
    navigator.vibrate?.(30);
    setFocusMode(focusBtn);
  }, CONTROLS.focus.holdMs);
});
for (const ev of ["pointerup", "pointercancel", "pointerleave"]) nextBtn.addEventListener(ev, () => clearTimeout(nextHold));
nextBtn.addEventListener("contextmenu", (e) => e.preventDefault());
$("next").onclick = () => {
  // The click that ends a long press doesn't also count as a tap.
  if (nextLong) return void (nextLong = false);
  // As the Focus button, a tap switches focus mode off and on.
  if (focusBtn) return setFocusMode(!focusMode);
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
/** Run 9: a flick of the stick turns him where he stands; held this long (ms), it walks. */
const STICK_TURN = 380;
let stickSince = 0, stickAimed: [number, number] | null = null;
/** Dark Harvest: my mask's gaze (or catch) is under way, and nothing but G, S or Stop calls it off. */
const hvGazing = () => {
  const h = hvMine()?.hv;
  return h?.role === "mask" && h.charge !== undefined;
};
const stickWalk = () => {
  const p = snap?.players.find((q) => q.id === me);
  if (!p || !stickDir || !room || hvGazing()) return;
  if (room.story?.city?.lantern && performance.now() - stickSince < STICK_TURN) {
    if (stickAimed !== stickDir) link?.send({ t: "aim", x: stickDir[0], y: stickDir[1] });
    stickAimed = stickDir;
    return;
  }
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
  if (!stickDir) stickSince = performance.now();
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
  if (stickDir && p && !hvGazing() && !(room?.story?.city?.lantern && performance.now() - stickSince < STICK_TURN)) act({ action: { kind: "walk", to: { x: p.x, y: p.y } } });
  stickDir = null;
  stickAimed = null;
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
/** My dive on the drowned road that the view is going along: the tick it surfaces on, how far off the diver the view was as it began, and how far along it has got (it never slips back, however the ticks land). */
let diveCam: { at: number; x: number; y: number; done: number } | null = null;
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
  link.send({ t: "hello", name, loads: true, skin: wornSkin(toolsOn()) });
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
$("story").onclick = () => connectStory(playerName());
$("story2").onclick = () => connectStory(playerName(), 2);
$("story3").onclick = () => connectStory(playerName(), 3);
$("story4").onclick = () => connectStory(playerName(), 4);
$("story5").onclick = () => connectStory(playerName(), 5);
$("story6").onclick = () => connectStory(playerName(), 6);
$("story8").onclick = () => connectStory(playerName(), 8);
$("story9").onclick = () => connectStory(playerName(), 9);
$("story10").onclick = () => connectStory(playerName(), 10);
$("story-o1").onclick = () => connectStory(playerName(), "o1");
$("story-o2").onclick = () => connectStory(playerName(), "o2");
$("story-o3c").onclick = () => connectStory(playerName(), "o3c");
$("story-o3b").onclick = () => connectStory(playerName(), "o3b");
$("story-o3a").onclick = () => connectStory(playerName(), "o3a");
$("story-p2fight").onclick = () => connectStory(playerName(), "p2fight");
$("story-pond").onclick = () => connectStory(playerName(), "pond");
// Saved progress: continue from where this browser got to, jump to any walk, or start over.
function renderProgress() {
  const p = loadProgress();
  const nextWalk = WALKS.find((w) => w.after === p.next - 1 && w.n > p.walk);
  $("story-continue").textContent = p.walk === 0 && p.next === 1 ? "Story: start" : nextWalk ? `Story: continue (walk ${nextWalk.n})` : `Story: continue (run ${p.next})`;
  $("progress-note").textContent = `Saved here: walk ${p.walk || "none yet"}, next run ${p.next}.`;
}
$("story-continue").onclick = () => {
  const p = loadProgress();
  const nextWalk = WALKS.find((w) => w.after === p.next - 1 && w.n > p.walk);
  if (nextWalk) return connectStory(playerName(), "pond", nextWalk.n);
  if (p.next >= 1 && p.next <= 10) return connectStory(playerName(), (p.next === 7 ? 6 : p.next) as 1 | 2 | 3 | 4 | 5 | 6 | 8 | 9 | 10);
  // What comes after run 10 isn't built: the latest walk reached.
  connectStory(playerName(), "pond", Math.max(1, p.walk));
};
// ------------------------------------------------------------------ Part 1, played through

/** The piece on screen (its index in `chain`, Part 1's or Part 2's), or -1 outside a chain. */
let chainAt = -1;
/** Which part is being played through: its pieces, and its number. */
let chain: Piece[] = PART1;
let chainPart: 1 | 2 = 1;
const chainIdx = (id: string) => chain.findIndex((p) => p.id === id);
const chainSave = (i: number) => (markPlayed(chainPart), chainPart === 2 ? savePlace2(i) : savePlace(i));
/** A piece's held pictures, in its own part. */
/**
 * Part 2 shows no draft marks (Ladi, 17 Dec: "Take off all draft lines for Part 2"): every line in it counts as final. The
 * marks are still in the data (Part 1 keeps showing its own); on the Part 2 page, or once a chain is in Part 2, a class on
 * the page hides every one of them.
 */
function noDraftMarks() {
  const p2 = chainPart === 2 || (window as { lfPart2?: boolean }).lfPart2 === true;
  document.documentElement.classList.toggle("no-draft", p2);
}
noDraftMarks();
const heldFor = (p: Piece): Held | undefined => (chainPart === 2 ? HELD2[p.id] : HELD[p.id]);
/** Start playing a part through, at piece `i`. */
function startChain(part: 1 | 2, i: number) {
  chain = part === 2 ? PART2 : PART1;
  chainPart = part;
  hubAskedN = -1;
  noDraftMarks();
  // Part 2 from its beginning: the posts lit and the questions asked in an earlier play are not this one's. The coin found is
  // kept: coin is the player's, not the playthrough's (Ladi, 23 Dec), and it does not lie there to be found twice.
  if (part === 2 && i === 0) borderKeep({ route: [] }), hubKeep({ asked: [], sign: false });
  playPiece(i);
}
/** An optional run opened from a walk or a walk's card: the piece to come back to. */
let chainBack: number | null = null;
/** The walk's hand-on and optional asks already acted on. */
let chainDone = false;
let chainOptN = 0;

/**
 * Straight on from one piece into a run: black over the page until the new board has been drawn a few times, then a short
 * fade up. The first frame of a board has its floor and lights but not yet its walls and props (run 3 after run 2's ending).
 */
/** The end of Part 2: how long the black holds over "How much?" before the teaser (ms). */
const END_BLACK_MS = 2200;
let chainCover: { el: HTMLElement; drawn: number } | null = null;
const COVER = { frames: 4, mostMs: 6000 };
function chainCoverUp() {
  chainCover?.el.remove();
  const el = document.createElement("div");
  el.className = "fade-black quick on";
  el.style.transition = "none";
  document.body.appendChild(el);
  const c = (chainCover = { el, drawn: 0 });
  setTimeout(() => chainCover === c && chainCoverLift(), COVER.mostMs);
}
function chainCoverLift() {
  const c = chainCover;
  if (!c) return;
  chainCover = null;
  c.el.style.transition = "";
  requestAnimationFrame(() => c.el.classList.remove("on"));
  setTimeout(() => c.el.remove(), 700);
}
function chainCoverDrawn() {
  if (chainCover && ++chainCover.drawn >= COVER.frames) chainCoverLift();
}

/** Open a piece of Part 1: a run, a walk, or a card for what is not built yet. */
function playPiece(i: number) {
  const p = chain[i];
  // A new piece: nothing from the last one is still talking.
  sound.dropVoices();
  // Part 2: this piece's voice clips are fetched now (its own folder, its camp's or ending's, and the folders two pieces share).
  if (chainPart === 2 && p) sound.preloadFolders([p.id, `${p.id}e`, ...(p.id === "3" || p.id === "4" ? ["3-4", "4"] : []), ...(p.id.startsWith("dw") ? ["dw"] : []), ...(p.id === "f1t" ? ["f1", "f1b"] : [])]);
  // A scene's tune fades unless this piece takes it over at once.
  sceneRelease();
  if (!p) return leave();
  // The camp's filmed welcome is fetched during the piece before it.
  if (chain[i + 1]?.camp === true) filmAhead("camp-welcome");
  // The Kindling: its opening is fetched during the dream and plays between the two; the ending's faces are fetched during the run.
  if (chainPart === 1 && chain[i + 1]?.run === 1) filmAhead("kindling-open");
  if (chainPart === 1 && p.run === 1) {
    filmAhead("kindling-faces-1"), filmAhead("kindling-faces-2");
    if (chain[chainAt]?.scene === "dream" && filmsOn()) return kindlingOpen(i);
  }
  // The yard's film is fetched during run 2, which it ends, and the short clip that closes it.
  if (p.run2) filmAhead("yard"), filmAhead("holds");
  // A picture scene shown as its film (the glow test, Part 2's wake): fetched during the piece before it.
  const nx = chain[i + 1], nxFilm = nx?.kind !== "card" ? undefined : nx.scene === "glow" ? ("glow" as const) : nx.scene === "held" ? heldFor(nx)?.film : undefined;
  if (nxFilm) filmAhead(nxFilm);
  // And its voices, so none starts late over its picture.
  if (p.camp === true || chain[i + 1]?.camp === true) for (const l of FILMS["camp-welcome"].lines) sound.preloadClip(l.who, l.text);
  // A picture piece with no pictures left (2-3, once run 2's ending shows its stills on the board) and no film to show: straight on.
  if (p.kind === "card" && p.scene === "held" && heldFor(p)?.pictures.length === 0 && !(heldFor(p)!.film && filmsOn())) return playPiece(i + 1);
  // The camps play on their runs' own boards now (CAMPS), and the road's lines moved to the day walk: their words cards are passed over.
  if (p.kind === "card" && ((CAMPS.on && (p.id === "5e" || p.id === "6e")) || (ARRIVAL.on && p.id === "c1") || (chainPart === 2 && PASSED2.has(p.id)) || (RUN7.crack && p.id === "7e"))) return playPiece(i + 1);
  // The piece this one follows straight on from, if any.
  const from = chainAt;
  // Straight on from another piece: the menu stays out of sight while the next one opens (it showed for a moment between run 2 and run 3).
  $("home").style.visibility = from >= 0 ? "hidden" : "";
  if (from >= 0 && p.kind === "run") chainCoverUp();
  if (link) leave(true);
  chainAt = i;
  chainBack = null;
  chainDone = false;
  chainOptN = 0;
  chainSave(i);
  setMusic(null);
  renderPart1();
  $("chain-card").hidden = true;
  if (p.kind === "card") return p.scene === "kitchen" ? kitchenScene(p) : p.scene === "supper" ? supperScene(p) : p.scene === "evening" ? eveningScene(p) : p.scene === "glow" ? glowScene(p) : p.scene === "dream" ? dreamScene(p) : p.scene === "held" && heldFor(p) ? heldScene(p) : p.scene === "past" && chainPart === 2 && PASTS[p.id] ? pastScene(p) : chainCard(p);
  // The camp walk: the first night's wary loop carries on under it.
  if (p.kind === "walk" && p.camp === true) sceneMusic("wary");
  // The day passing into dusk at the camp: no tune of its own yet.
  if (p.kind === "walk" && p.camp === "day") return connectStory(playerName(), "dayc");
  // The day walk between runs 5 and 6, a stretch at a time: no tune of its own yet.
  // The arrival at the wreck city: the hand-over, a scene on the city's board.
  if (p.kind === "walk" && p.citywalk) return connectStory(playerName(), "cityw");
  if (p.kind === "walk" && p.beacon) return connectStory(playerName(), "beacon");
  if (p.kind === "walk" && p.houseNight) return connectStory(playerName(), "housen");
  if (p.kind === "walk" && p.crossing) return connectStory(playerName(), "crossing");
  if (p.kind === "walk" && p.street) return connectStory(playerName(), "street");
  if (p.kind === "walk" && p.pickers) return connectStory(playerName(), "pickers");
  if (p.kind === "walk" && p.hunters) return connectStory(playerName(), "hunters");
  if (p.kind === "walk" && p.bazaar) return connectStory(playerName(), "bazaar");
  if (p.kind === "walk" && p.town) return (townTrip = null), connectStory(playerName(), "town");
  if (p.kind === "walk" && p.edge) return connectStory(playerName(), "edge");
  if (p.kind === "walk" && p.halls) return connectStory(playerName(), "halls");
  if (p.kind === "walk" && p.fallen) return connectStory(playerName(), "fallen");
  if (p.kind === "walk" && p.house) return connectStory(playerName(), "house");
  if (p.kind === "walk" && p.arrival) return connectStory(playerName(), "arrivalc");
  // The hub: a visit to the Fixer's place between the city's jobs.
  if (p.kind === "walk" && p.hub) return connectStory(playerName(), `hub${p.hub}c`);
  // The shuttered lantern: a scene on run 8's street.
  if (p.kind === "walk" && p.lantern) return connectStory(playerName(), "run8l");
  // The teaser after the end: the crew's tune, low, thinning as the lamps go (teaserSound).
  if (p.kind === "walk" && p.teaser) return sceneMusic("camp", { rise: 1.5 }), connectStory(playerName(), "teaserc");
  if (p.kind === "walk" && p.daywalk) return connectStory(playerName(), `dw${p.daywalk}c`);
  // The open walk from the yard to run 5 (rough, on a plain board).
  if (p.kind === "walk" && p.roadwalk) return connectStory(playerName(), "roadw");
  // The second night: the crew's tune, first heard here, rising in as the camp comes up (the story thread's cueing under Ladi's ruling, 30 Nov: nowhere before the second night).
  if (p.kind === "walk" && p.camp === "night2") return sceneMusic("camp", { rise: NIGHT2.tune.rise, hum: true }), connectStory(playerName(), "night2c");
  if (p.kind === "walk") return p.camp ? connectStory(playerName(), "camp") : connectStory(playerName(), "pond", p.walk);
  // Part 2's runs 3 and 4: the fight, from that run.
  if (p.fight) return (fightStart = p.fight), connectStory(playerName(), "p2fight");
  if (p.run2) return connectStory(playerName(), "run2c");
  // The flashback's trial has its own music, from the start until the bell (trialSound).
  if (p.trial) return sceneMusic("fbTrial"), scenePreload("fbB"), connectStory(playerName(), "trialc");
  if (p.run1) return connectStory(playerName(), "run1c");
  if (p.border) return (cameFromDay = from === i - 1 && chain[i - 1]?.camp === "day"), connectStory(playerName(), p.border === "walk" ? "borderw" : "borderc");
  if (p.wayside) return connectStory(playerName(), p.wayside === 6 ? "run6c" : "run5c");
  if (p.city) return connectStory(playerName(), `run${p.city}c`);
  connectStory(playerName(), p.run!);
}

/** The part is finished: its saved place goes, so the menu offers it from the beginning again. */
function chainFinish() {
  if (chainPart === 2) finishPlace2();
  else finishPlace();
}

/** After the dream, Rook and Lumi come up to the Kindling (film, no words), then run 1. Without the clip: straight to the run. */
function kindlingOpen(i: number) {
  chainAt = i;
  chainSave(i);
  // The menu would show through while the dream fades into the film.
  $("home").style.visibility = "hidden";
  filmPlay("kindling-open", { done: () => { if (chainAt === i && !link) playPiece(i); } });
}

/** On to the next piece. */
function chainOn() {
  playPiece(chainAt + 1);
}

/**
 * Time passing between two pieces: the screen goes to black, the words come up, the next piece loads under the black,
 * and it clears. The words are the build's DRAFTS (marked), for the story thread to replace.
 */
const PASS_ = {
  /** The lamp run's end: this long on the lit road he made before the black (the story thread, 7 Dec). */
  roadHold: 2,
  inSec: 1.2,
  holdSec: 4.2,
  outSec: 1.4,
  // Only this, no narrator (Ladi's taste rule 20), the fire's sound coming up under the black. In the story thread's set of 7 Dec, agreed by Ladi, so no draft mark.
  border: { lines: ["The next night."] } as { lines: string[]; draft?: boolean },
  /**
   * Hours going by with no day skipped, so no words (Ladi, 7 Dec: the changes between night and day at the camp were "too abrupt",
   * "it just switches instantly to the next day"; "You could also do a fade in, fade out"): night 1 into the morning, the dusk
   * into the lamp run, and night 2 out onto the road. To black, a hold while the next piece opens under it, and up again.
   */
  morning: { lines: [], inSec: 1.4, holdSec: 2.4, outSec: 1.8 } as PassCard,
  out: { lines: [], inSec: 1, holdSec: 1.6, outSec: 1.2 } as PassCard,
};
type PassCard = { lines: string[]; draft?: boolean; inSec?: number; holdSec?: number; outSec?: number };
function passOver(p: PassCard, then: () => void) {
  const PASS = { inSec: p.inSec ?? PASS_.inSec, holdSec: p.holdSec ?? PASS_.holdSec, outSec: p.outSec ?? PASS_.outSec };
  document.getElementById("pass-card")?.remove();
  // The air goes out with the picture, is silent under the black, and the next piece's comes in a second before its picture (the gameplay and story threads, 7 Dec).
  bedQuietUntil = performance.now() + (PASS.inSec + PASS.holdSec - 1) * 1000;
  const el = document.createElement("div");
  el.id = "pass-card";
  el.style.cssText = `position:fixed;inset:0;z-index:90;background:#000;opacity:0;transition:opacity ${PASS.inSec}s ease;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;color:#eadfc6;font:500 clamp(17px,2.6vw,24px)/1.4 Georgia,serif`;
  el.innerHTML = p.lines.map((t) => `<div style="opacity:0;transition:opacity 1s ease">${esc(t)}</div>`).join("") + (p.draft ? `<div class="draft-mark" style="font:600 10px system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#ffd98a;border:1px solid #ffd98a88;border-radius:6px;padding:1px 5px">draft</div>` : "");
  document.body.append(el);
  requestAnimationFrame(() => (el.style.opacity = "1"));
  const rows = [...el.children] as HTMLElement[];
  // The words come one line after another once the black is up.
  p.lines.forEach((_, i) => window.setTimeout(() => (rows[i]!.style.opacity = "1"), (PASS.inSec + i * 1.3) * 1000));
  window.setTimeout(then, (PASS.inSec + 0.2) * 1000);
  window.setTimeout(() => ((el.style.transition = `opacity ${PASS.outSec}s ease`), (el.style.opacity = "0")), (PASS.inSec + PASS.holdSec) * 1000);
  window.setTimeout(() => el.remove(), (PASS.inSec + PASS.holdSec + PASS.outSec) * 1000);
}

/** Back from an optional run to the piece it was opened from. */
let chainFrom: string | null = null;
function chainReturn() {
  const i = chainBack ?? chainAt;
  // Moth's jobs (Moss Hollow, Tidepool Steps, Kite Fell) come back by the skiff.
  walkFromJob = chainFrom === "o3a" || chainFrom === "o3b" || chainFrom === "o3c";
  playPiece(i);
}

/** What the results card's main button does in the chain (null outside it). */
function chainAgainLabel(): string | null {
  if (chainAt < 0) return null;
  if (chainBack !== null) return "Back to the village";
  // Run 2 not won: it is played again (won, it goes on into the walk by itself).
  if (room?.story?.run === "Lumi's lesson") return "Try again";
  // Part 2's fight, lost: run 4 again from her flare (the kill goes on).
  if (room?.story?.fight && room.story.end?.summary !== OFFSPRING.card.won) return "Try again";
  return "Continue";
}

/** Keeps the saved place with what is on screen (a walk starts its run, run 2 goes on into walk 1), and acts on a walk's last tap and its optional asks. */
let waryIn = false;
function chainWatch() {
  if (chainAt < 0 || chainBack !== null) return;
  const st = room?.story;
  if (!st) return;
  const pond = st.pond;
  if (pond?.walk) {
    const i = pieceOfWalk(pond.walk);
    if (i >= 0 && i !== chainAt) (chainAt = i), (chainDone = false), (chainOptN = 0), chainSave(i), renderPart1();
    if (pond.done && !chainDone) {
      chainDone = true;
      // After walk 7 a night passes, shown, before the next morning's walk opens under it.
      if (WALKS.find((w) => w.n === pond.walk)?.night) nightPass(() => chainAt >= 0 && chainOn());
      else window.setTimeout(() => chainAt >= 0 && chainOn(), 1400);
    }
    if (pond.optional && pond.optional.n > chainOptN) {
      chainOptN = pond.optional.n;
      const id = pond.optional.id as "o1";
      window.setTimeout(() => chainOptional(id), 1200);
    }
    return;
  }
  // Part 2's camp walk: its last tap (Outrider at the cold brazier) goes on to the ask.
  if (st.camp) {
    // The day's dusk goes to black and the lamp run comes up under it; night 2 the same, onto the road. (Night 1's walk goes on to its picture as before.)
    if (st.camp.done && !chainDone) {
      chainDone = true;
      const on = () => chainAt >= 0 && chainOn(), c = chain[chainAt]?.camp;
      if (c === "day" || c === "night2") window.setTimeout(() => passOver(PASS_.out, on), 600);
      else window.setTimeout(on, 1200);
    }
    return;
  }
  // Part 2's border run: no results screen; once Fen has looked back up the lit road, on.
  if (st.border && !st.border.walk) {
    const b = st.border, kept = borderKept();
    if (b.found.some((id) => !kept.found.includes(id))) borderKeep({ found: [...new Set([...kept.found, ...b.found])] }), pickupNote("Coin");
    if (b.end && !chainDone) {
      const route = BORDER.posts.flatMap((P, i) => ((b.lamps[i]?.fed ?? 0) >= (b.lamps[i]?.of ?? 1) ? [P.id] : []));
      if (route.join() !== kept.route.join()) borderKeep({ route });
    }
  }
  if (st.border?.end?.done) {
    // The lamp run goes to black with a line of time passing, and the fire comes up under it (Ladi, 5 Dec: the cut was too abrupt). The walk afterwards goes straight on.
    if (!chainDone) (chainDone = true), st.border.walk ? window.setTimeout(() => chainAt >= 0 && chainOn(), 300) : window.setTimeout(() => passOver(PASS_.border, () => chainAt >= 0 && chainOn()), PASS_.roadHold * 1000);
    return;
  }
  if (st.border) return;
  // The open walk: once she has turned to him at the cold fire, on.
  if (st.roadwalk) {
    if (st.roadwalk.end?.done && !chainDone) (chainDone = true), window.setTimeout(() => chainAt >= 0 && chainOn(), 300);
    return;
  }
  // Part 2's run 1: no results screen; once the lamps have come in, on to the scene where they find him.
  // With the scene on the board, the wary loop comes in from quiet as the lamps do (the 1e card did it before).
  if (st.run1?.end?.lamps && RUN1.end.scene > 0 && !waryIn) (waryIn = true), sceneMusic("wary", { rise: RUN1.end.walkSec });
  if (!st.run1?.end) waryIn = false;
  if (st.run1?.end?.done) {
    if (!chainDone) (chainDone = true), window.setTimeout(() => chainAt >= 0 && chainOn(), 300);
    return;
  }
  // The day walk: a stretch walked. The picture goes down to dark, the next piece opens under it, and it comes up again there.
  if (st.daywalk?.done) {
    if (!chainDone) {
      chainDone = true;
      walkCarry = !!chain[chainAt + 1]?.daywalk;
      walkFade(true);
      window.setTimeout(() => chainAt >= 0 && chainOn(), WALK_CUT.down * 1000 + 80);
    }
    return;
  }
  if (st.arrival?.done) {
    if (!chainDone) (chainDone = true), window.setTimeout(() => chainAt >= 0 && chainOn(), 300);
    return;
  }
  // The hub's street door and back: no piece ends; the page hops between the hub and its street (engine/street.ts).
  if (st.hub?.out || st.street?.done) {
    if (performance.now() - streetHop > 1500) {
      streetHop = performance.now();
      const v = (st.hub?.visit ?? st.street!.visit) as 2 | 3, out = !!st.hub;
      if (!out) hubBack = v;
      window.setTimeout(() => (link?.close(), connectStory(playerName(), out ? `street${v}c` : `hub${v}c`)), 250);
    }
    return;
  }
  if (st.hub?.done) {
    // The last night ends on her: straight to black over her "How much?" while its box is still open, held, then on.
    if (!chainDone && st.hub.visit === 4) {
      chainDone = true;
      const f = document.createElement("div");
      f.className = "fade-black quick";
      f.style.zIndex = "90";
      document.body.appendChild(f);
      requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add("on")));
      window.setTimeout(() => (clearCaptions(), ($("dialog").hidden = true), chainAt >= 0 && chainOn(), window.setTimeout(() => f.remove(), 1200)), END_BLACK_MS);
    }
    if (!chainDone) (chainDone = true), window.setTimeout(() => chainAt >= 0 && chainOn(), 600);
    return;
  }
  if (st.daywalk || st.arrival || st.hub || st.street) return;
  // The flashback's trial: no results screen; after the bell, on to the next picture.
  if (st.trial?.done) {
    if (!chainDone) (chainDone = true), window.setTimeout(() => chainAt >= 0 && chainOn(), 300);
    return;
  }
  // Part 2's run 2: no results screen; once two of the crew have him and the picture has held, on to the cage lights.
  if (st.run2?.end?.done) {
    if (!chainDone) (chainDone = true), window.setTimeout(() => chainAt >= 0 && chainOn(), 300);
    return;
  }
  const i = st.run ? (chainPart === 2 ? piece2OfRun(st.run, OFFSPRING.run3, OFFSPRING.run4, RUN2.title, RUN1.title, TRIAL.title) : pieceOfRun(st.run)) : -1;
  if (i >= 0 && i !== chainAt) (chainAt = i), chainSave(i), renderPart1();
}

/**
 * A night going by, over the screen (Ladi, 26 Nov: "a quick transition to show a day passed"): the
 * sunset goes to night, a moon crosses under the stars, and first light comes up. What comes next is
 * opened under it halfway (`then`), and the night lifts off it.
 */
const NIGHT = { open: 1400, total: 3800, lift: 700 };
function nightPass(then: () => void) {
  const el = document.createElement("div");
  el.id = "night-pass";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<div class="stars"></div><div class="moon"></div><div class="dawn"></div>`;
  document.body.appendChild(el);
  window.setTimeout(then, NIGHT.open);
  window.setTimeout(() => el.classList.add("out"), NIGHT.total);
  window.setTimeout(() => el.remove(), NIGHT.total + NIGHT.lift);
}

/** An optional run, from a walk or its card: it comes back to the same piece. */
function chainOptional(id: "o1" | "o2" | "o3a" | "o3b" | "o3c") {
  const back = chainAt;
  if (link) leave(true);
  chainAt = back;
  chainBack = back;
  chainFrom = id;
  $("chain-card").hidden = true;
  connectStory(playerName(), id);
}

/** A card for a piece that is not built: its heading, what it will be, how much is ruled, and Continue. */
function chainCard(p: Piece) {
  const c = p.card!, el = $("chain-card");
  const opts = c.optional
    ? `<div class="opts"><b>Offered here (until Maudie's tap):</b>${OPTIONAL_RUNS.map((o) => `<button class="ghost opt" data-id="${o.id}">${esc(o.label)} <span class="soon">${esc(o.who)}</span></button>`).join("")}</div>`
    : "";
  // What the card is for and how much of it is ruled are notes for testers.
  if (!toolsOn()) el.innerHTML = `<div class="card"><h2>${esc(c.heading)}</h2>${c.end ? "" : `<p>${esc(c.summary)}</p>`}${opts}<div class="btns"><button class="big go">${c.end ? "Back to the menu" : "Continue"}</button><button class="ghost out"${c.end ? " hidden" : ""}>Leave</button></div></div>`;
  else el.innerHTML = `<div class="card"><div class="tags"><span class="nb">Not built yet</span><span>Draft</span><span>Part ${chainPart}, ${esc(p.id)}</span></div><h2>${esc(c.heading)}</h2><p>${esc(c.summary)}</p><p class="ruled">${esc(c.ruled)}</p>${opts}<div class="btns"><button class="big go">${c.end ? (chainPart === 2 ? "Back to the menu" : "End of Part 1") : "Continue"}</button><button class="ghost out">Leave</button></div></div>`;
  el.hidden = false;
  el.querySelector<HTMLButtonElement>(".go")!.onclick = () => {
    if (!c.end) return chainOn();
    el.hidden = true;
    chainFinish();
    leave();
  };
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => {
    el.hidden = true;
    leave();
  };
  el.querySelectorAll<HTMLButtonElement>(".opt").forEach((b) => (b.onclick = () => chainOptional(b.dataset.id as "o1")));
}

/** Set by the kitchen scene as it hands on, so run 2 does not open on the lantern a second time. */
let lanternShown = false;
/** One caption line of a gap scene: who says it (faces and names) and the words, spoken by each. */
function sceneLine(el: HTMLElement, line: { who: string[]; text: string; draft?: true }, quiet = false) {
  const faces = line.who.map((w) => faceHtml({ who: w, text: line.text })).join("");
  el.innerHTML = `<span class="who">${faces}<b>${esc(line.who.map(nameNow).join(" and "))}</b></span><span>${esc(line.text)}${line.draft ? ` <i class="draft-mark">draft</i>` : ""}</span>`;
  el.classList.add("on");
  // Rook's thoughts are silent captions (Ladi, 5 Dec).
  quiet ||= silentThought(line.who, line.text);
  if (!quiet) line.who.forEach((w, i) => sound.speak(w, line.text, false, i > 0));
  // The scene's music dips under a voiced line.
  if (!quiet && line.who.some((w) => sound.hasClip(w, line.text))) {
    const sec = (VOICE_SECONDS[`${line.who[0]}|${line.text}`] ?? 1.5) + 0.2;
    sceneDuck(sec), fbDuck(sec);
  }
}

/**
 * Gap 1-2, the morning after run 1, as its pictures (MORNING in client/part1.ts): Lumi's lantern on the
 * table (run 2's opening picture, shown here in its place), then the kitchen pictures one after another,
 * the first with Rook's and Lumi's two lines, no taps, then run 2 (which skips its own lantern).
 */
/** Lumi's hum in the kitchen: its level as a share of the spoken lines' (about 4 dB under, the gameplay thread's suggestion) and its fade under her first line (s). */
const KITCHEN_HUM = { gain: 0.63, fade: 1.5 };
function kitchenScene(p: Piece) {
  const M = MORNING;
  let humFaded = false;
  const el = document.createElement("div");
  el.id = "gap-scene";
  el.className = "morning";
  el.innerHTML = `<p class="creed" aria-live="polite"></p><button class="ghost small out" aria-label="Leave">✕</button>`;
  const pics = M.pictures.map((m) => storyCard(m.slot, "pic"));
  el.prepend(...pics);
  const timers: number[] = [];
  const at = (sec: number, f: () => void) => timers.push(window.setTimeout(f, sec * 1000));
  let left = false;
  const here = () => !left && chainAt === chainIdx(p.id);
  const caption = el.querySelector<HTMLElement>(".creed")!;
  // Lumi hums the tune over her unlit lantern (Ladi's pick on the story thread's card, 5 Dec: "Kitchen picture after the title"; the gameplay thread's take and level):
  // dry, under the spoken lines' level, until her first line, then it fades under the line. Nothing on screen refers to it. A draft: Ladi has not heard it in the game.
  const humOut = sound.playUnder("lumi-hum", KITCHEN_HUM.gain);
  lanternCard(() => {
    if (!here()) return void humOut(0.3);
    // The lantern fades off the first kitchen picture, already up underneath it.
    document.body.appendChild(el);
    el.classList.add("on", "now");
    pics[0]!.classList.add("on");
    // Nothing is said until the lantern has gone.
    let t = ENDING.lantern.fade;
    M.pictures.forEach((m, i) => {
      if (i > 0) at(t, () => (pics[i - 1]!.classList.remove("on"), pics[i]!.classList.add("on")));
      t += i > 0 ? M.fade : 0;
      for (const line of m.lines ?? []) {
        at(t + M.gap, () => sceneLine(caption, line));
        if (line.who.includes("Lumi") && !humFaded) (humFaded = true), at(t + M.gap, () => humOut(KITCHEN_HUM.fade));
        at(t + M.gap + M.line, () => caption.classList.remove("on"));
        t += M.gap + M.line;
      }
      t += m.hold;
    });
    at(t, () => el.classList.add("out"));
    at(t + M.fade, () => {
      if (!here()) return el.remove();
      lanternShown = true;
      chainOn();
      let n = 0;
      const out = () => {
        if (++n < 3) return void requestAnimationFrame(out);
        el.classList.remove("on");
        window.setTimeout(() => el.remove(), 700);
      };
      requestAnimationFrame(out);
    });
  });
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => {
    left = true;
    timers.forEach((x) => clearTimeout(x));
    humOut(0.3);
    el.remove();
    leave();
  };
}

/**
 * Gap 3-4's evening: its two pictures cross-fading, the two lines as captions with faces and voices,
 * no taps, then on to walk 2 (the morning walk's styles). Marked draft: nothing in it is Ladi's yet.
 */
function eveningScene(p: Piece) {
  const M = EVENING, el = document.createElement("div");
  el.id = "gap-scene";
  el.className = "morning";
  el.innerHTML = `<div class="tags"><span class="nb">Draft</span><span>Scene and pictures not ruled by Ladi</span></div><p class="creed" aria-live="polite"></p><button class="ghost small out" aria-label="Leave">✕</button>`;
  const pics = M.pictures.map((m) => storyCard(m.slot, "pic"));
  el.prepend(...pics);
  document.body.appendChild(el);
  const timers: number[] = [];
  const at = (sec: number, f: () => void) => timers.push(window.setTimeout(f, sec * 1000));
  const here = () => chainAt === chainIdx(p.id);
  const caption = el.querySelector<HTMLElement>(".creed")!;
  requestAnimationFrame(() => requestAnimationFrame(() => (el.classList.add("on"), pics[0]!.classList.add("on"))));
  let t = M.fade + M.lead;
  M.pictures.forEach((m, i) => {
    if (i > 0) at(t, () => (pics[i - 1]!.classList.remove("on"), pics[i]!.classList.add("on")));
    t += i > 0 ? M.fade : 0;
    for (const line of m.lines ?? []) {
      at(t + M.gap, () => sceneLine(caption, line));
      at(t + M.gap + M.line, () => caption.classList.remove("on"));
      t += M.gap + M.line;
    }
    t += m.hold;
  });
  at(t, () => el.classList.add("out"));
  at(t + M.fade, () => {
    if (!here()) return el.remove();
    chainOn();
    window.setTimeout(() => (el.classList.remove("on"), window.setTimeout(() => el.remove(), 700)), 100);
  });
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => {
    timers.forEach((x) => clearTimeout(x));
    el.remove();
    leave();
  };
}

/**
 * A scene that is only held pictures (HELD in client/part1.ts, by piece id): each cross-fades in, its
 * lines as captions with faces and voices, no taps, then on. Tagged with what Ladi has not seen.
 */
/**
 * Run 3's hood slip (OFFSPRING.hood.pics): the cutscene thread's five pictures, locked by Ladi (29 Nov), over the
 * paused board, about five seconds, with no lines; the hood coming off and the eye finding him held longest. Once a
 * sitting: after that it is skipped without a tap. Run 3's music drops to a third under it (the gameplay thread, 30 Nov).
 */
const SLIP = [
  { slot: "part2-yard-22a-v1", hold: 0.5 },
  { slot: "part2-yard-22b-v1", hold: 1.3 },
  { slot: "part2-yard-22c-v1", hold: 0.4 },
  { slot: "part2-yard-23a-v1", hold: 0.5 },
  { slot: "part2-yard-23b-v1", hold: 1.4 },
];
const SLIP_FADE = 0.25;
let slipSeen = false, slipUp = false, slipLoaded = false;
function slipWatch(f: NonNullable<StoryView["fight"]>) {
  if (!f.hood) return;
  // In ahead of time, so the first picture isn't late.
  if (!slipLoaded) (slipLoaded = true), SLIP.forEach((m) => (new Image().src = `story/${m.slot}.webp`));
  if (f.hood.slip !== "show" || slipUp) return;
  if (slipSeen) return void link?.send({ t: "fight", slipDone: true, seen: true });
  slipUp = slipSeen = true;
  fightMusicDuck(1 / 3);
  const el = document.createElement("div");
  el.id = "gap-scene";
  el.className = "morning slip";
  el.style.transitionDuration = "0.2s";
  el.innerHTML = `<div class="tags"><span class="nb">Draft</span><span>Pictures locked by Ladi</span></div>`;
  const pics = SLIP.map((m) => storyCard(m.slot, "pic"));
  for (const x of pics) x.style.transitionDuration = `${SLIP_FADE}s`;
  el.prepend(...pics);
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => (el.classList.add("on"), pics[0]!.classList.add("on"))));
  let t = SLIP_FADE;
  SLIP.forEach((m, i) => {
    if (i > 0) window.setTimeout(() => (pics[i - 1]!.classList.remove("on"), pics[i]!.classList.add("on")), t * 1000);
    t += (i > 0 ? SLIP_FADE : 0) + m.hold;
  });
  window.setTimeout(() => {
    el.classList.remove("on");
    fightMusicDuck(1);
    link?.send({ t: "fight", slipDone: true });
    window.setTimeout(() => ((slipUp = false), el.remove()), 250);
  }, t * 1000);
}

/**
 * The camp walk's one picture (CAMP.still; the maps thread's plan 2, approved by Ladi, 1 Dec: "still c6 plays here"): the
 * lantern in the lantern man's hand, held over the walk for its seconds, with no lines, once each time the room shows it.
 */
const STILL_FADE = 0.5;
let stillKey = "";
function campStill(s: NonNullable<StoryView["camp"]>["still"]) {
  if (!s) return void (stillKey = "");
  const key = `${s.slot}~${s.tick}`;
  if (key === stillKey) return;
  stillKey = key;
  const el = document.createElement("div");
  el.id = "gap-scene";
  el.className = "morning slip";
  el.style.transitionDuration = `${STILL_FADE}s`;
  el.innerHTML = `<div class="tags"><span class="nb">Draft</span><span>Picture unlocked for a second review (Ladi, 30 Nov)</span></div>`;
  const pic = storyCard(s.slot, "pic");
  pic.style.transitionDuration = `${STILL_FADE}s`;
  el.prepend(pic);
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => (el.classList.add("on"), pic.classList.add("on"))));
  window.setTimeout(() => {
    el.classList.remove("on");
    window.setTimeout(() => el.remove(), STILL_FADE * 1000);
  }, s.hold * 1000);
}

/** The camp's filmed welcome (engine/film.ts), while the room waits for it. */
const campFilm = (id: FilmId | undefined) => filmWatch(id, { done: (live) => link?.send({ t: "on", ...(live ? { live: true as const } : {}) }), sound: (clip) => sound.playFilm(clip), speak: (who, text) => sound.speak(who, text), hush: () => sound.dropVoices(), talking: () => sound.voiceTalking(), voiceAt: (who) => sound.voiceAt(who), name: nameNow, ready: () => !link || eyesDrawn() });

/** The fight's own sounds played once outside a fight (offspring-sfx.ts, loaded when first asked for). */
const fightSounds = (names: string[]) => void import("./offspring-sfx.js").then((m) => names.forEach((n) => m.playFightSound(n))).catch(() => {});

/** "After the fight"'s yard bed: the wind's level after the fist, and the far knocks' level (the build's guesses from the gameplay thread's mock; nobody has heard them in the game). */
const YARD_BED = { after: 0.7, far: 1 };

/**
 * The second night (server/night2.ts): its two kept pictures held over the board when the room asks for them (the room
 * is told when they are over), the tune going out when the fire goes quiet, and the gate's bar coming off.
 */
let night2Seen = { pics: -1, quiet: -1, opened: -1 };
function night2Watch(n: NonNullable<StoryView["camp"]>["night2"]) {
  if (!n) return void (night2Seen = { pics: -1, quiet: -1, opened: -1 });
  if (n.pics !== undefined && n.pics !== night2Seen.pics) {
    night2Seen.pics = n.pics;
    const tick = n.pics;
    heldScene(chain[chainAt] ?? { id: "night2", name: NIGHT2.title, kind: "walk" }, { H: HELD2.night2!, done: () => link?.send({ t: "panels", done: tick }) });
  }
  if (n.quiet !== undefined && n.quiet !== night2Seen.quiet) (night2Seen.quiet = n.quiet), sceneStop(NIGHT2.tune.out);
  if (n.opened !== undefined && n.opened !== night2Seen.opened) (night2Seen.opened = n.opened), p2SfxLoad(), p2Once("gate-bar");
}

/**
 * Run 3, while his hood is off: if the boy is off screen, an arrow at the screen's edge toward him (the gameplay
 * thread's condition, 30 Nov). The margin is this thread's pick.
 */
const FIGHT_BOY = 3, EDGE_PX = 28;
let edgeEl: HTMLElement | null = null;
function boyEdge(f: StoryView["fight"] | undefined, boy: { x: number; y: number } | undefined) {
  const want = !!f?.hood?.off && !!boy && !slipUp;
  let at: { x: number; y: number } | null = null;
  if (want) {
    const c = cam.toScreen(boy!.x + 0.5, boy!.y + 0.5, 0.75);
    if (c.x < 0 || c.y < 0 || c.x > cam.w || c.y > cam.h) at = c;
  }
  if (!at) return void (edgeEl && (edgeEl.hidden = true));
  if (!edgeEl) (edgeEl = Object.assign(document.createElement("div"), { id: "boy-edge" })), document.body.appendChild(edgeEl);
  const mx = cam.w / 2, my = cam.h / 2, dx = at.x - mx, dy = at.y - my;
  // Along the line from the middle toward him, stopped at the edge.
  const k = Math.min((mx - EDGE_PX) / Math.max(1e-6, Math.abs(dx)), (my - EDGE_PX) / Math.max(1e-6, Math.abs(dy)));
  edgeEl.hidden = false;
  edgeEl.style.transform = `translate(${mx + dx * k}px, ${my + dy * k}px) translate(-50%, -50%) rotate(${Math.atan2(dy, dx)}rad)`;
}

function heldScene(p: Piece, over?: { H: Held; done: () => void }, stillsOnly?: true) {
  // `over`: these pictures held over a room that is still running (the second night's), which is told when they are done, in place of the chain going on.
  // `stillsOnly`: the pictures, because the scene's film could not play.
  if (!over && !stillsOnly && heldFor(p)?.film && filmsOn()) return sceneFilm(p, heldFor(p)!.film!, () => (heldFor(p)!.pictures.length ? heldScene(p, undefined, true) : chainOn()), heldFor(p)!.black);
  const H = over?.H ?? heldFor(p)!, el = document.createElement("div");
  el.id = "gap-scene";
  el.className = H.shape ? `morning ${H.shape}` : "morning";
  // A scene whose pictures and words Ladi has locked has no tag, and shows no draft mark.
  el.innerHTML = `${H.tag ? `<div class="tags"><span class="nb">${esc(H.mark ?? "Draft")}</span><span>${esc(H.tag)}</span></div>` : ""}<p class="creed" aria-live="polite"></p><button class="ghost small out" aria-label="Leave">✕</button>`;
  // An empty slot is a black frame (Part 2's wake, until its first pictures are locked).
  const pics = H.pictures.map((m) => (m.slot ? storyCard(m.slot, "pic") : Object.assign(document.createElement("div"), { className: "card pic black" })));
  // A picture not drawn yet says in words what it will show.
  H.pictures.forEach((m, i) => {
    if (m.ph) pics[i]!.appendChild(Object.assign(document.createElement("p"), { className: "what", textContent: m.ph }));
  });
  // A living still: a light layer over the picture, screen-blended, its opacity pulsing and turning a little about its centre.
  H.pictures.forEach((m, i) => {
    if (!m.live) return;
    const L = m.live, layer = storyCard(L.layer, "glow live");
    layer.style.cssText += `;transform-origin:${L.at[0] * 100}% ${L.at[1] * 100}%;--live-sec:${L.sec}s;--live-low:${L.low};--live-deg:${L.deg}deg`;
    pics[i]!.appendChild(layer);
  });
  el.prepend(...pics);
  document.body.appendChild(el);
  const timers: number[] = [];
  const at = (sec: number, f: () => void) => timers.push(window.setTimeout(f, sec * 1000));
  const here = () => (over ? !!link : chainAt === chainIdx(p.id));
  const caption = el.querySelector<HTMLElement>(".creed")!;
  // A shaking picture: its layer flicked between nothing and about 60 percent, a few pixels off, every
  // 90 to 120 ms, while it is up (none with reduced motion).
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let shaking = 0;
  const shake = (i: number) => {
    window.clearTimeout(shaking);
    const m = H.pictures[i]!;
    if (!m.shake || still) return;
    const layer = storyCard(m.shake, "glow shake");
    pics[i]!.appendChild(layer);
    const flick = () => {
      if (!pics[i]!.classList.contains("on")) return layer.remove();
      const on = Math.random() < 0.6;
      layer.style.opacity = on ? String(0.35 + Math.random() * 0.25) : "0";
      layer.style.transform = on ? `translate(${(Math.random() < 0.5 ? -1 : 1) * (2 + Math.random())}px, ${(Math.random() - 0.5) * 2}px)` : "";
      shaking = window.setTimeout(flick, 90 + Math.random() * 30);
    };
    flick();
  };
  let airDone = false, yardDone = false, yardLow = false;
  const show = (i: number) => {
    const m = H.pictures[i]!;
    if (m.fade) for (const x of [pics[i - 1]!, pics[i]!]) x.style.transitionDuration = `${m.fade}s`;
    if (m.cut) for (const x of [pics[i - 1]!, pics[i]!]) x.style.transition = "none";
    pics[i - 1]?.classList.remove("on");
    pics[i]!.classList.add("on");
    if (m.cut) requestAnimationFrame(() => requestAnimationFrame(() => [pics[i - 1]!, pics[i]!].forEach((x) => (x.style.transition = ""))));
    if (m.hush) sound.fallsBedOff();
    // The air: held up at each picture (so it starts once the pack is in), cut dead on the hush.
    if (H.bed === "air") (m.hush ? (airDone = true) : 0, here() && p2Air(!airDone));
    if (H.pictures.some((q) => q.sfx) || H.bed === "air" || H.bed === "fire") p2SfxLoad();
    // The fire: held up at each picture too (so it starts once the pack is in).
    if (H.bed === "fire" && here()) p2Fire(true);
    // The yard at night: the wind and the brazier held up at each picture; the low note from its picture; the far knocks once; at the hush the fire and the note fade and the wind stays, lower.
    if (H.bed === "yard" && here()) {
      p2SfxLoad();
      if (m.hush) yardDone = true;
      if (m.low) yardLow = true;
      p2Bed("road", yardDone ? YARD_BED.after : 1);
      p2YardFire(!yardDone);
      if (m.low || m.hush) heldLow(yardLow && !yardDone);
      if (m.far) fightOnce("p2-flare-far-knocks", YARD_BED.far);
    }
    if (m.push && here()) fightSounds(["knockdown", "rook-hit-1"]);
    if (m.sfx) {
      const n = m.sfx.name;
      at(m.sfx.at, () => here() && p2Once(n));
    }
    shake(i);
  };
  // The fight's pack, asked for now so the throw's sound is in by its picture.
  if (H.pictures.some((q) => q.push)) fightSounds([""]);
  if (H.bed === "falls") sound.fallsBed();
  // The first night, before the tune is ever heard: the low note very quiet under the fire.
  if (H.bed === "fire" && !H.tune) heldLow(true);
  // Its voiced lines, fetched now so each is ready when it comes.
  for (const m of H.pictures) for (const l of m.lines ?? []) l.who.forEach((w) => sound.preloadClip(w, l.text));
  // Part 2's crew tune (H.tune): carried on from the last piece if it was playing there.
  if (H.tune === "under") sceneMusic("camp");
  if (H.tune === "out") sceneMusic("camp"), at(H.fade, () => here() && sceneStop(1.5));
  requestAnimationFrame(() => requestAnimationFrame(() => (el.classList.add("on"), show(0))));
  let t = H.fade + H.lead, first = 0;
  H.pictures.forEach((m, i) => {
    if (i > 0) at(t, () => show(i));
    t += i > 0 && !m.cut ? m.fade ?? H.fade : 0;
    for (const line of m.lines ?? []) {
      // Long enough to read, and to hear its clip out.
      const len = line.sec ?? Math.max(H.line, line.text.length * 0.055, (VOICE_SECONDS[`${line.who[0]}|${line.text}`] ?? 0) + 0.5), gap = line.before ?? H.gap;
      // Part 2: a line with no clip yet (Outrider's, waiting on Ladi) shows without a babble.
      at(t + gap, () => sceneLine(caption, line, line.quiet || (chainPart === 2 && !line.who.some((w) => sound.hasClip(w, line.text)))));
      at(t + gap + len, () => caption.classList.remove("on"));
      t += gap + len;
    }
    t += m.hold;
    if (i === 0) first = t;
  });
  // The crew's tune heard for the first time (1-2e): from quiet, up to the camp walk's level over the first picture.
  // The wary loop going out over the same picture.
  if (H.tune === "rise") sceneMusic("camp", { rise: first, xfade: first });
  // The first night's wary loop (1e, 1-2a): in from quiet over the first picture, or carried on.
  if (H.wary) sceneMusic("wary", H.wary === "rise" ? { rise: first } : {});
  at(t, () => el.classList.add("out"));
  at(t + H.fade, () => {
    sound.fallsBedOff(1);
    if (H.bed === "air") p2Air(false);
    if (H.bed === "fire") p2Fire(false), heldLow(false);
    if (H.bed === "yard") p2Bed(null), p2YardFire(false), heldLow(false);
    if (!here()) return el.remove();
    window.clearTimeout(shaking);
    if (over) {
      over.done();
      el.classList.remove("on");
      return void window.setTimeout(() => el.remove(), 700);
    }
    // The end of Part 1: its name on the black, then the menu.
    if (p.card?.end) {
      caption.classList.remove("stay");
      caption.innerHTML = `<span>End of Part 1</span>`;
      caption.classList.add("on", "fin");
      at(3.5, () => caption.classList.remove("on"));
      at(4.3, () => (el.remove(), chainFinish(), leave()));
      return;
    }
    // A night going by after it (7-8b): the next piece opens under the night.
    if (H.night) return nightPass(() => (chainOn(), el.remove()));
    // Night 1 at the fire into the morning: to black off the last picture, and the day comes up under it.
    if (p.id === "1-2a") return passOver(PASS_.morning, () => (chainOn(), el.remove()));
    chainOn();
    window.setTimeout(() => (el.classList.remove("on"), window.setTimeout(() => el.remove(), 700)), 100);
  });
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => {
    timers.forEach((x) => clearTimeout(x));
    sound.fallsBedOff(0.3);
    if (H.bed === "air") p2Air(false);
    if (H.bed === "fire") p2Fire(false), heldLow(false);
    if (H.bed === "yard") p2Bed(null), p2YardFire(false), heldLow(false);
    el.remove();
    leave();
  };
}

/**
 * A flashback (PAST1 in client/part2.ts): timed pictures that drift slowly, never tapped, then black, then on. Every
 * flashback shares this look, made here rather than drawn in: the picture drained toward browns and greys under aged
 * paper with a soft dark edge, and only its glow (the `<slot>-glow` mask, white where colour stays) laid back on top
 * in full colour. A picture not made yet is its words on the same paper.
 */
function pastScene(p: Piece) {
  const F = PASTS[p.id]!, el = document.createElement("div");
  el.id = "gap-scene";
  el.className = "morning past";
  el.innerHTML = `<div class="tags"><span class="nb">Draft</span><span>${esc(F.tag)}</span></div><p class="creed" aria-live="polite"></p><button class="ghost small out" aria-label="Leave">✕</button>`;
  const pics = F.pictures.map((m, i) => {
    const pic = document.createElement("div");
    // The cutscene thread's framing (30 Nov): F1a held still, F1b anchored to its top.
    pic.className = `pic ${m.drift ? `drift-${m.drift}` : `drift-${i % 4}`}`;
    pic.innerHTML = `<div class="art"></div><div class="words"><p>${esc(m.words)}</p></div><div class="paper"></div><div class="keep"></div>`;
    pic.style.setProperty("--drift", `${m.hold + F.fade * 2 + (m.lines?.length ?? 0) * (F.line + F.gap)}s`);
    if (m.slot) {
      const img = new Image();
      img.onload = () => {
        pic.querySelector<HTMLElement>(".art")!.style.backgroundImage = `url(story/${m.slot}.webp)`;
        pic.classList.add("real");
        if (!m.glow) return;
        const glow = new Image();
        glow.onload = () => {
          const k = pic.querySelector<HTMLElement>(".keep")!;
          k.style.backgroundImage = `url(story/${m.slot}.webp)`;
          k.style.setProperty("mask-image", `url(story/${m.slot}-glow.webp)`);
          k.style.setProperty("-webkit-mask-image", `url(story/${m.slot}-glow.webp)`);
          pic.classList.add("glows");
        };
        glow.src = `story/${m.slot}-glow.webp`;
      };
      img.src = `story/${m.slot}.webp`;
    }
    for (const x of [pic]) x.style.transitionDuration = `${F.fade}s`;
    return pic;
  });
  el.prepend(...pics);
  document.body.appendChild(el);
  const timers: number[] = [];
  const at = (sec: number, f: () => void) => timers.push(window.setTimeout(f, sec * 1000));
  const here = () => chainAt === chainIdx(p.id);
  const caption = el.querySelector<HTMLElement>(".creed")!;
  requestAnimationFrame(() => requestAnimationFrame(() => (el.classList.add("on"), F.pictures[0]!.dark || pics[0]!.classList.add("on"))));
  // Its voiced lines and its sounds fetched now, so each is ready when it comes.
  for (const m of F.pictures) for (const l of m.lines ?? []) l.who.forEach((w) => sound.preloadClip(w, l.text));
  fbSfxLoad();
  let t = F.fade, cutAt: number | undefined;
  F.pictures.forEach((m, i) => {
    // A cut (m.cut): no cross-fade, the last picture gone at once.
    const swap = () => {
      if (m.cut) for (const x of [pics[i - 1]!, pics[i]!]) x.style.transition = "none";
      else for (const x of [pics[i - 1]!, pics[i]!]) x.style.transitionDuration = `${m.fade ?? F.fade}s`;
      pics[i - 1]!.classList.remove("on");
      if (!m.dark) pics[i]!.classList.add("on");
    };
    const from = i > 0 ? t : 0;
    if (i > 0) at(t, swap);
    // Its bed comes in with it (the last one going), and its one-shots from when it starts to come in (client/fb-sfx.ts).
    if (!(m.cut && !m.bed)) at(from, () => here() && fbBed(m.bed ?? null));
    for (const h of m.hits ?? []) at(from + h.at, () => here() && fbOnce(h.name));
    if (i > 0 && !m.cut) t += m.fade ?? F.fade;
    t += m.lead ?? 0;
    for (const line of m.lines ?? []) {
      // Voiced once its clip is in; until then, silent. On the tune's cut line the tune and the bed stop dead.
      const len = line.len ?? Math.max(F.line, line.text.length * 0.055, (VOICE_SECONDS[`${line.who[0]}|${line.text}`] ?? 0) + 0.5);
      const cut = F.tune?.cut === line.text;
      if (cut) cutAt = t + F.gap;
      at(t + F.gap, () => {
        if (cut && here()) sceneStop(0.02), fbBedOff(0);
        if (line.hit && here()) fbOnce(line.hit);
        sceneLine(caption, line, !line.who.some((w) => sound.hasClip(w, line.text)));
      });
      at(t + F.gap + len, () => caption.classList.remove("on"));
      t += F.gap + len;
    }
    t += m.hold;
  });
  // Its music (the gameplay thread's, 30 Nov). With a cut line and the point in the tune it was cut for, the tune starts
  // late enough (or far enough in) to reach that point on the line.
  if (F.tune) {
    const T = F.tune, late = T.cutAt !== undefined && cutAt !== undefined ? cutAt - T.cutAt : 0;
    at(Math.max(0, late), () => here() && sceneMusic(T.name, { from: T.from + Math.max(0, -late), loop: T.loop, sync: true }));
  }
  // The last picture goes, and its bed; after the flashback's last one (F10) the black holds two breaths.
  at(t, () => (pics[pics.length - 1]!.classList.remove("on"), here() && fbBedOff(F.fade), F.tune?.out && here() && sceneStop(F.fade + (F.black ?? 0))));
  at(t + F.fade + (F.black ?? 0), () => {
    if (!here()) return el.remove();
    chainOn();
    window.setTimeout(() => (el.classList.remove("on"), window.setTimeout(() => el.remove(), 700)), 100);
  });
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => {
    timers.forEach((x) => clearTimeout(x));
    fbBedOff(0.3);
    el.remove();
    leave();
  };
}

/**
 * A picture scene shown as its film (engine/film.ts): the clip carries all its sound, so only its captions come from here.
 * If it can't play (`live`), `stills` plays the scene's pictures in its place.
 */
function sceneFilm(p: Piece, id: FilmId, stills: () => void, black = 0) {
  const el = document.createElement("div");
  el.id = "gap-scene";
  el.innerHTML = `<button class="ghost small out" aria-label="Leave">✕</button>`;
  document.body.appendChild(el);
  const here = () => chainAt === chainIdx(p.id);
  let off = () => {};
  const start = () => (off = filmPlay(id, {
    into: el,
    sound: (clip) => sound.playFilm(clip),
    name: nameNow,
    done: (live) => {
      if (!here()) return el.remove();
      if (live) return el.remove(), stills();
      chainOn();
      window.setTimeout(() => (el.classList.remove("on"), window.setTimeout(() => el.remove(), 700)), 100);
    },
  }));
  const wait = window.setTimeout(() => here() && start(), black * 1000);
  // A black before the film is there at once: faded in, it showed the menu's board behind the piece just left.
  if (black) (el.style.transition = "none"), el.classList.add("on"), window.setTimeout(() => (el.style.transition = ""), 100);
  else requestAnimationFrame(() => el.classList.add("on"));
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => (window.clearTimeout(wait), off(), el.remove(), leave());
}

/**
 * Before run 1, the dream as a film (FILMS.dream in engine/film.ts), its sound bed started on the film's first frame and held
 * whenever the film has to wait. Where the film can't be shown, the eight pictures play instead.
 */
function dreamScene(p: Piece) {
  if (!filmsOn()) return dreamStills(p);
  const el = document.createElement("div");
  el.id = "gap-scene";
  el.innerHTML = `<button class="ghost small out" aria-label="Leave">✕</button>`;
  document.body.appendChild(el);
  const here = () => chainAt === chainIdx(p.id);
  const off = filmPlay("dream", {
    into: el,
    start: () => sound.playBed(DREAM.bed),
    speak: (who, text) => sound.speak(who, text),
    hush: () => sound.dropVoices(),
    talking: () => sound.voiceTalking(),
    name: nameNow,
    done: (live) => {
      if (!here()) return el.remove();
      sound.stopMusic(DREAM.fade + 0.3);
      if (live) return el.remove(), dreamStills(p);
      chainOn();
      window.setTimeout(() => (el.classList.remove("on"), window.setTimeout(() => el.remove(), 700)), 100);
    },
  });
  const v = el.querySelector("video")!;
  dreamEdge(v);
  v.addEventListener("waiting", () => sound.holdBed(true));
  v.addEventListener("playing", () => sound.holdBed(false));
  requestAnimationFrame(() => el.classList.add("on"));
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => (off(), sound.dropVoices(), sound.stopMusic(0.3), el.remove(), leave());
}

/**
 * Before run 1, the dream (DREAM in client/part1.ts): seven pictures cross-fading, the last going to
 * white, then a cut to Lumi over him with the game's first line, then run 1. All eight pictures locked
 * by Ladi (26 Nov), so no draft tag.
 */
function dreamStills(p: Piece) {
  const D = DREAM, el = document.createElement("div");
  el.id = "gap-scene";
  el.className = "morning four3";
  el.innerHTML = `<div class="white"></div><p class="creed" aria-live="polite"></p><button class="ghost small out" aria-label="Leave">✕</button>`;
  const pics = D.pictures.map((m) => storyCard(m.slot, "pic"));
  const wake = storyCard(D.wake.slot, "pic wake");
  el.prepend(...pics, wake);
  document.body.appendChild(el);
  const white = el.querySelector<HTMLElement>(".white")!;
  white.style.transitionDuration = `${D.white}s`;
  const timers: number[] = [];
  const at = (sec: number, f: () => void) => timers.push(window.setTimeout(f, sec * 1000));
  const here = () => chainAt === chainIdx(p.id);
  const caption = el.querySelector<HTMLElement>(".creed")!;
  requestAnimationFrame(() => requestAnimationFrame(() => (el.classList.add("on"), pics[0]!.classList.add("on"), sound.playBed(D.bed))));
  let t = D.fade;
  D.pictures.forEach((m, i) => {
    if (i > 0) at(t, () => (pics[i - 1]!.classList.remove("on"), pics[i]!.classList.add("on")));
    t += (i > 0 ? D.fade : 0) + m.hold;
  });
  at(t, () => white.classList.add("on"));
  t += D.white + D.whiteHold;
  // The cut from white: no fade on the way in, and the white is gone at once.
  at(t, () => {
    pics.forEach((x) => x.classList.remove("on"));
    for (const x of [wake, white]) x.style.transition = "none";
    wake.classList.add("on");
    white.classList.remove("on");
  });
  at(t + D.wake.lead, () => sceneLine(caption, D.wake.line));
  t += Math.max(D.wake.hold, D.wake.lead + 2.5);
  at(t - 0.6, () => caption.classList.remove("on"));
  at(t, () => ((wake.style.transition = ""), el.classList.add("out"), sound.stopMusic(D.fade + 0.3)));
  at(t + D.fade, () => {
    if (!here()) return el.remove();
    chainOn();
    window.setTimeout(() => (el.classList.remove("on"), window.setTimeout(() => el.remove(), 700)), 100);
  });
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => {
    timers.forEach((x) => clearTimeout(x));
    sound.stopMusic(0.3);
    el.remove();
    leave();
  };
}

/**
 * Gap 5-6's glow test (GLOW in client/part1.ts): seven wide pictures, the lights faded in over the
 * picture under them (a screen blend, as the painter built them), Mabry's unvoiced captions over the
 * first two, then the silence, one clap from off frame, and out to run 6. Tagged: picture 5 and the
 * captions are not seen by Ladi.
 */
function glowScene(p: Piece, stillsOnly?: true) {
  // The film of it (Ladi, 27 Dec: "This works"), with all its own sound; these pictures only if it can't play.
  if (!stillsOnly && filmsOn()) return sceneFilm(p, "glow", () => glowScene(p, true));
  const G = GLOW, el = document.createElement("div");
  el.id = "gap-scene";
  el.className = "morning wide";
  el.innerHTML = `<div class="tags"><span class="nb">Draft</span><span>Picture 5 (Rook) and Mabry's lines not seen by Ladi</span></div><p class="creed" aria-live="polite"></p><button class="ghost small out" aria-label="Leave">✕</button>`;
  const pics = G.pictures.map((m) => {
    const c = storyCard(m.slot, m.over ? "pic layer" : "pic");
    if (m.layer) c.style.transitionDuration = `${m.layer}s`;
    return c;
  });
  el.prepend(...pics);
  document.body.appendChild(el);
  const timers: number[] = [];
  const at = (sec: number, f: () => void) => timers.push(window.setTimeout(f, sec * 1000));
  const here = () => chainAt === chainIdx(p.id);
  const caption = el.querySelector<HTMLElement>(".creed")!;
  let shown: HTMLElement[] = [];
  const show = (i: number) => {
    const m = G.pictures[i]!, c = pics[i]!;
    if (m.over) return (c.classList.add("on"), shown.push(c));
    if (m.cut) {
      // A hard cut: no fade either way, then the fades come back for whatever follows.
      for (const x of [...shown, c]) x.style.transition = "none";
      shown.forEach((x) => x.classList.remove("on"));
      c.classList.add("on");
      const was = shown;
      requestAnimationFrame(() => requestAnimationFrame(() => [...was, c].forEach((x) => (x.style.transition = ""))));
    } else {
      shown.forEach((x) => x.classList.remove("on"));
      c.classList.add("on");
    }
    shown = [c];
  };
  requestAnimationFrame(() => requestAnimationFrame(() => (el.classList.add("on"), show(0))));
  let t = 0.8;
  G.pictures.forEach((m, i) => {
    if (i > 0) at(t, () => show(i));
    t += i === 0 || m.cut ? 0 : m.layer ?? G.fade;
    let said = 0;
    for (const line of m.lines ?? []) {
      at(t + said + G.gap, () => sceneLine(caption, line, true));
      at(t + said + G.gap + G.line, () => caption.classList.remove("on"));
      said += G.gap + G.line;
    }
    t += Math.max(m.hold, said + G.gap);
  });
  at(t, () => sound.clap());
  t += G.clapTail;
  at(t, () => (el.classList.add("out"), sceneLine(caption, G.last, true), caption.classList.add("stay")));
  at(t + G.out + G.line * 0.6, () => caption.classList.remove("on", "stay"));
  at(t + G.out + G.line * 0.6 + 0.7, () => {
    if (!here()) return el.remove();
    chainOn();
    window.setTimeout(() => (el.classList.remove("on"), window.setTimeout(() => el.remove(), 700)), 100);
  });
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => {
    timers.forEach((x) => clearTimeout(x));
    el.remove();
    leave();
  };
}

/**
 * Gap 7-8's supper as its picture: Lumi's glow drawn over it and breathing slowly (a screen blend,
 * which matches the painter's baked picture at full strength), the creed one line at a time as
 * captions with who says it and their voices, no taps, then on to walk 4.
 */
function supperScene(p: Piece) {
  const S = SUPPER, el = document.createElement("div");
  el.id = "gap-scene";
  el.className = "supper";
  el.style.setProperty("--glow-low", String(S.glow.low));
  el.style.setProperty("--glow-rise", `${S.glow.rise}s`);
  el.innerHTML = `<div class="tags"><span class="nb">Draft</span><span>Who says each line</span></div><p class="creed" aria-live="polite"></p><button class="ghost small out" aria-label="Leave">✕</button>`;
  const pic = storyCard("supper", "pic");
  pic.appendChild(storyCard("supper-glow", "glow"));
  el.prepend(pic);
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
  const creed = el.querySelector<HTMLElement>(".creed")!;
  const timers: number[] = [];
  const at = (sec: number, f: () => void) => timers.push(window.setTimeout(f, sec * 1000));
  let t = S.fade + S.lead;
  for (const line of S.creed) {
    // Each line with its speaker's face and name, like any other line; the last has both.
    at(t, () => sceneLine(creed, line));
    at(t + S.line, () => creed.classList.remove("on"));
    t += S.line + S.gap;
  }
  // The picture goes to black (the scene stays up, so the menu never shows), then the walk comes up under it.
  at(t + S.tail, () => el.classList.add("out"));
  at(t + S.tail + S.fade, () => {
    if (chainAt !== chainIdx(p.id)) return el.remove();
    chainOn();
    let n = 0;
    const out = () => {
      if (++n < 3) return void requestAnimationFrame(out);
      el.classList.remove("on");
      window.setTimeout(() => el.remove(), 700);
    };
    requestAnimationFrame(out);
  });
  el.querySelector<HTMLButtonElement>(".out")!.onclick = () => {
    timers.forEach((x) => clearTimeout(x));
    el.remove();
    leave();
  };
}

/** The menu's Part 1 buttons: Play, or Continue with the piece's name, and Start again. */
function renderPart1() {
  syncStoryMenu();
  // Once Part 1 is under way, a run's own button waits until the story has reached it (the testing
  // panel's box shows them all).
  const far = loadFar(), all = $<HTMLInputElement>("show-runs").checked;
  for (const r of MENU_RUNS) $(r.button).hidden = !all && far >= 0 && pieceIndex(r.piece) > far;
}
{
  const box = $<HTMLInputElement>("show-runs");
  const KEY = "lanternfall.showRuns";
  try {
    box.checked = localStorage.getItem(KEY) === "1";
  } catch {}
  box.onchange = () => {
    try {
      localStorage.setItem(KEY, box.checked ? "1" : "0");
    } catch {}
    renderPart1();
  };
}
// Story Mode's own screen (client/story-menu.ts).
initStoryMenu(startChain, () => chainAt >= 0 || !!link);
renderPart1();
// The testing panel: every option the address can carry, as controls (client/testing.ts).
buildTesting((key, v) => (key === "part2" ? startChain(2, piece2Index(v)) : startChain(1, pieceIndex(v))));
// The fight's debug menu (prototype only): its button shows while the Part 2 fight is on.
if (toolsOn()) initFightDebug(() => (storyRoom instanceof FightRoom && room?.story?.fight ? storyRoom : null));
// The wayside fires' debug menu (runs 5 and 6, prototype only), the same way.
// Any run whose room has the debug page's hooks and is registered on it (registerDebugRun): runs 5 and 6, and the later ones.
if (toolsOn()) initWaysideDebug(() => {
  const r = storyRoom as unknown as Partial<DebugRoom> | null;
  return r && r.dbg && r.run !== undefined && hasDebugRun(r.run) && room?.story ? (r as DebugRoom) : null;
});
/** ?fight=start:4 in the link: run 4. */
function fightStartFromLink(): 3 | 4 {
  return /(^|,)start:4(,|$)/.test(new URLSearchParams(location.search).get("fight") ?? "") ? 4 : 3;
}
/** The Part 2 fight from the testing panel or ?part2=: a test jump, so saved progress doesn't move on. */
function playFight(start: 3 | 4) {
  if (link) leave(true);
  fightStart = start;
  connectStory(playerName(), "p2fight");
  jumped = true;
}
{
  // ?part1=<piece>: straight into Part 1 at that piece (its id in client/part1.ts, such as 5-6 or 9-10).
  // ?part2=<piece>: Part 2 played through from that piece (3 and 4 are the fight's runs).
  // The Part 2 preview (index-p2.html sets lfPart2) holds only Part 2's files: with nothing in the link it
  // opens on the menu, whose Play Part 2 starts at the flashback (Ladi, 30 Nov: it used to open in run 3);
  // ?fight= still goes straight into the fight.
  const q = new URLSearchParams(location.search), at = q.get("part1"), p2 = q.get("part2");
  const p2only = (window as { lfPart2?: boolean }).lfPart2 === true;
  if (at !== null && pieceIndex(at) >= 0) window.setTimeout(() => startChain(1, pieceIndex(at)), 0);
  // ?part2=<piece>: Part 2 played through from that piece (3 and 4 are the fight's runs).
  else if (p2 !== null && piece2Index(p2) >= 0) window.setTimeout(() => startChain(2, piece2Index(p2)), 0);
  else if (p2only && q.has("fight")) window.setTimeout(() => playFight(fightStartFromLink()), 0);
}

$<HTMLSelectElement>("walk-pick").replaceChildren(
  ...WALKS.map((w) => {
    const o = document.createElement("option");
    o.value = String(w.n);
    o.textContent = `Walk ${w.n}: ${w.title} (after run ${w.after})`;
    return o;
  }),
);
$("walk-go").onclick = () => {
  connectStory(playerName(), "pond", Number($<HTMLSelectElement>("walk-pick").value) || 1);
  // A jump to test a walk doesn't move saved progress on.
  jumped = true;
};
// (The ending's cut and walking round water are in the testing panel's table, client/testing.ts.)
$("progress-reset").onclick = () => {
  resetProgress();
  resetOpts();
  resetHints();
  savePlace(-1);
  savePlace2(-1);
  renderPart1();
  renderProgress();
};
renderProgress();
// Run 2: call Rook to a spot. The next tap on the ground is the call.
let callMode = false;
function setCallMode(on: boolean) {
  callMode = on;
  $("call").classList.toggle("on", on);
  canvas.style.cursor = on ? "crosshair" : "";
  callHint();
}
$("call").onclick = () => setCallMode(!callMode);
/** Until her first call, say how calling works; in call mode, say what the next tap does. */
function callHint() {
  const st = room?.story;
  const can = !!st?.canCall && room?.phase === "playing";
  // Only once Rook has finished asking ("Tell me where to stand.").
  const fresh = can && !st?.called && $("dialog").hidden;
  const el = $("hint");
  el.hidden = !can || (!callMode && !fresh);
  if (!el.hidden) {
    // A tooltip hanging from the Call button.
    const r = $("call").getBoundingClientRect();
    el.style.top = `${r.bottom + 12}px`;
    el.style.right = `${Math.max(8, innerWidth - r.right - 8)}px`;
    el.style.setProperty("--arrow", `${Math.max(14, innerWidth - (r.left + r.width / 2) - Math.max(8, innerWidth - r.right - 8))}px`);
  }
  $("call").classList.toggle("nudge", fresh && !callMode);
  const touch = document.body.classList.contains("touch");
  // Run 4 turns it round: Rook sends Lumi.
  const who = st?.callWho;
  const where = who ? `${who} should go` : "Rook should stand";
  const btn = who ? `📣 Send ${who}` : "📣 Call";
  $("call").textContent = btn;
  $("call").setAttribute("aria-label", who ? `Send ${who} to a spot` : "Call Rook to a spot");
  el.textContent = callMode
    ? `${touch ? "Tap" : "Click"} the ground where ${where}.`
    : touch ? `Tap ${btn}, then tap where ${where}.` : `Press C or click ${btn}, then click where ${where}.`;
}
sound.unlockOnFirstInput();
const muteBtn = $("mute");
const showMute = () => {
  muteBtn.textContent = sound.isMuted() ? "🔇" : "🔊";
  muteBtn.setAttribute("aria-label", sound.isMuted() ? "Sound on" : "Sound off");
};
showMute();
muteBtn.onclick = () => {
  sound.setMuted(!sound.isMuted());
  showMute();
};
$("start").onclick = () => link?.send({ t: "start" });
/** The power-up slider's word for its value, and how full its track is lit. */
/** Each lobby slider's word for its value; the value also lights the track up to the handle. */
const SLIDER_TEXT: Record<string, (v: number) => string> = {
  "token-rate": (v) => TOKEN_RATES[v]?.name ?? "",
  "match-len": (v) => fmtTime(v),
  "match-target": (v) => `${v} points`,
  "match-ice": (v) => `${v} s`,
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
$<HTMLInputElement>("match-ice").onchange = (e) => link?.send({ t: "match", iceSeconds: Number((e.target as HTMLInputElement).value) });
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
$("again").onclick = () => {
  const how = chainAgainLabel();
  if (how === "Continue") return chainOn();
  if (how === "Back to the village") return chainReturn();
  link?.send({ t: "lobby" });
};
$("leave").onclick = () => leave();
$("leave2").onclick = () => leave();
$("leave3").onclick = () => leave();
$("ms-leave").onclick = () => leave();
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
  { line: "Only your guild's wisps answer your pull. Theirs? Push them off the rim.", shrine: "ember-quarry", life: "play", also: ["crystal-geode", "blossom-lawn"] },
  { line: "Hold a wisp on the glowing rim for two heartbeats, and it's yours for good.", shrine: "moss-hollow" },
  { line: "Run to cut them off. A wisp in flight belongs to whoever flung it.", shrine: "cascade-falls" },
  { line: "Light the power-ups: freeze their wisps, call down the dark, or wake the Evil Eye.", shrine: "night-glade", life: "offspring" },
  { line: "Light a Fetcher, and lantern bugs fly your orbs home. One pull or push scatters them.", shrine: "fairy-glade", life: "bugs" },
  { line: "Race the clock, chase a score, or be the last flame burning. Gather your guild.", shrine: "glacier-floe" },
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
    if (shrine.gimmicks.sandbars || shrine.gimmicks.frostfire) while (still.tick < tideshot) still.step();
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
let filmed: ReturnType<typeof filmRound> | null = null;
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
  // A filmed scene over the whole page: the board is not drawn behind it.
  if (room?.phase === "playing" && filmCovers()) return;
  draw(now);
  // A frame that drew a round has answered already; any other (home, lobby, loading) has nothing to show.
  if (__DEV_NOTES__) devFrameDone(false);
}
// A hidden tab gets no animation frames. Loading carries on there, so that a player who looks away doesn't hold up the round.
setInterval(() => document.hidden && room?.phase === "loading" && draw(performance.now()), 500);

function draw(now: number) {
  if (reelCapture) return;
  if (!room) {
    showPreview(null);
    showLoad(null);
    // The Story Mode screen covers the clips: no use playing them under it.
    return storyMenuOpen() ? reel.stop() : reel.start();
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
      // Story maps have no lobby picture (public/previews/ holds the islands only).
      showPreview(room.story ? null : room.shrine);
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
  // Under the alarm's pictures the board is drawn a few times, to have it built, and then left alone until they go.
  if (alarmUp && ++alarmDrawn > 4) {
    if (__DEV_NOTES__) devFrameDone(true);
    return;
  }
  const shrine = shrineFor(room.shrine, room.teams, room.seed);
  if (!world) {
    world = new World(canvas, cam);
    // For looking the scene over in a headless browser.
    (window as unknown as { lfWorld: World }).lfWorld = world;
    world.resize(cam.w, cam.h, window.devicePixelRatio || 1);
    // For looking things over in a headless browser.
    if (new URLSearchParams(location.search).has("dbg")) (window as unknown as { __world: World }).__world = world;
    applyPerf();
  }
  cam.board = shrine.board;
  // The wreck city is far too big to show whole: close on him from the start (city-run.ts).
  cityZoom(cam, room.story?.city || room.story?.arrival || room.story?.street ? storyRoom : null, !!room.story?.city?.lantern);
  // A city run opens on him, wherever the eye was left in the hub before it (Ladi, 5 Dec: the "transition between the hub and run 7 ...
  // needs to pan the camera to where rook is to start the run"): a drag or the arrow keys in the hub had let go of him, and the run
  // then opened on the hub's spot of the city's board.
  if (room.story?.city && cityOpened !== storyRoom) (cityOpened = storyRoom), (cam.follow = true);
  // The arrival: wider than a run, so the door down the street is in the picture with the Fixer's.
  // The arrival is a scene, not play: the picture is the scene's own, on the three as they walk, at its own width, whatever the player
  // drags, pinches or scrolls, until the scene is done and hands back (Ladi, 5 Dec: "basically take over the camera controls ... until you release control").
  if (room.story?.arrival && !room.story.arrival.done) {
    cam.follow = true;
    cam.scale = Math.min(cam.w, cam.h) / (cam.compact ? ARRIVAL.phoneSpan : ARRIVAL.viewSpan);
    arrivalZoomed = storyRoom;
  } else if (room.story?.arrival && arrivalZoomed !== storyRoom) (arrivalZoomed = storyRoom), (cam.scale = Math.min(cam.w, cam.h) / (cam.compact ? ARRIVAL.phoneSpan : ARRIVAL.viewSpan));
  if (room.story?.street && streetZoomed !== storyRoom) (streetZoomed = storyRoom), (cam.follow = true), (cam.scale = Math.min(cam.w, cam.h) / (cam.compact ? STREET.phoneSpan : STREET.viewSpan));
  // The ball game: closer, so its three rows read apart; back out when it ends.
  if (room.story?.street && !!room.story.street.game !== streetGame) (streetGame = !!room.story.street.game), (cam.scale = Math.min(cam.w, cam.h) / (streetGame ? STREET_NIGHT3.game.span : cam.compact ? STREET.phoneSpan : STREET.viewSpan));
  // The hub: close, the eye on him.
  if (room.story?.hub && hubZoomed !== storyRoom) (hubZoomed = storyRoom), (cam.scale = Math.min(cam.w, cam.h) / (cam.compact ? HUB.phoneSpan : HUB.viewSpan));
  if (cam.scale === 0) {
    if (cam.compact) cam.phoneZoom();
    else if (shrine.board.width > 200) cam.bigBoardZoom(shrine.board);
    else cam.fitBoard(shrine.board);
    // The border road is long and narrow: closer than the whole of it, so the eye goes with him.
    if (!cam.compact && shrine.id === BORDER.shrine) cam.scale = Math.max(cam.scale * 1.1, Math.min(cam.w, cam.h) / BORDER_LOOK.viewSpan);
    if (shrine.id.startsWith("daywalk-")) cam.scale = Math.max(cam.scale, Math.min(cam.w, cam.h) / DAYWALK_LOOK.viewSpan);
    // The open walk: close on him, as on the day walk, so the dark is all round.
    if (shrine.id === ROADWALK.shrine) (cam.scale = Math.min(cam.w, cam.h) / ROADWALK.viewSpan), (cam.follow = true);
  }
  const t = Math.min(1, (now - snapAt) / tickMs);
  const mine = snap.players.find((p) => p.id === me);
  if (lookBeat) stepLook(now, shrine.props ?? [], mine);
  stepWellLook(room?.story?.sieve?.look);
  dyingCard(room?.story?.dying);
  if (room?.story?.sieve || pullView) stepPull(room?.story?.sieve?.pull, shrine.board);
  dyingZoom(room?.story?.dying, shrine.board);
  dayZoom(room?.story?.camp?.day);
  run2SceneEye(cam, room?.story?.run2?.scene?.end);
  // A still up over something that matters: the view eases a little the other way.
  {
    const held = mine?.beam != null ? snap.wisps.find((w) => w.id === mine.beam) : null;
    const c = shrine.board.center;
    stills.step([{ x: c.x + 0.5, y: c.y + 0.5 }, held ? { x: held.x + 0.5, y: held.y + 0.5 } : null], (p) => cam.toScreen(p.x, p.y, 0.5), cam.scale);
  }
  boyEdge(room.story?.fight, snap.players.find((p) => p.id === FIGHT_BOY));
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
  // Down on the drowned road, the view goes with you, even if you had moved it away: it gets to the far end as you surface.
  const dive = mine?.hv?.dive, surfaces = dive ? snap.tick + dive[4] : -1;
  const sunk = dive ? Math.max(diveCam?.at === surfaces ? diveCam.done : 0, roadDone(dive[4] - Math.max(0, t))) : 0;
  const under = dive ? { x: dive[0] + (dive[2] - dive[0]) * sunk + 0.5, y: dive[1] + (dive[3] - dive[1]) * sunk + 0.5 } : null;
  if (!dive) diveCam = null;
  else if (diveCam?.at !== surfaces) (diveCam = { at: surfaces, x: cam.cx - under!.x, y: cam.cy - under!.y, done: sunk }), (cam.follow = true);
  else diveCam.done = sunk;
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
    if (cam.compact || cam.zoomedIn || room.story?.arrival || room.story?.street) {
      // After a cut the view stays on the landing: your figure is still drawn crossing from where you left for the rest of that tick.
      const cut = camCut === snap.tick;
      // Run 9: once the last lamp is full the eye goes to the boat in the slip, and stays on it.
      const boat = room.story?.rescue?.ending !== undefined ? shrine.board.center : null;
      const tx = (boat ? boat.x : cut ? mine.x : mine.px + (mine.x - mine.px) * t) + 0.5 + stills.shove.x;
      let ty = (boat ? boat.y - 1 : cut ? mine.y : mine.py + (mine.y - mine.py) * t) + 0.5 + stills.shove.y;
      // Run 10: the eye sits a little ahead of him, and at the end goes forward as far as it can with him still in the picture, so home is seen.
      const ship = room.story?.ship;
      if (ship) {
        const ahead = ty - SHIP.phoneAhead;
        const k = Math.min(1, Math.max(0, ship.home * 2.5)), e = k * k * (3 - 2 * k);
        const bowEye = shrine.board.center.y - SHIP_DECK.hl - 8, half = cam.h / cam.scale / 2;
        ty = ahead + (Math.min(ahead, Math.max(bowEye, ty - (half - 3))) - ahead) * e;
      }
      // Run 6, v5: her warning; the eye nudges a little toward her while she faces the exit.
      const nudge = room.story?.wayside?.v5?.nudge;
      nudgeK += ((nudge ? 1 : 0) - nudgeK) * 0.04;
      if (nudge) nudgeAt = { x: nudge.x + 0.5, y: nudge.y + 0.5 };
      const nx = nudgeAt ? (nudgeAt.x - tx) * 0.35 * nudgeK : 0, ny = nudgeAt ? (nudgeAt.y - ty) * 0.35 * nudgeK : 0;
      // The day passing into dusk: toward the camp's middle while the lamps are lit.
      const dx = dayEye.k ? (shrine.board.center.x + 0.5 + dayEye.x - tx) * dayEye.k : 0, dy = dayEye.k ? (shrine.board.center.y + 0.5 + dayEye.y - ty) * dayEye.k : 0;
      // The day walk's sign: the view opens to hold him and the two coming to him, and closes on him again after.
      const eye = room.story?.daywalk?.eye;
      if (eye && !eyeBase) eyeBase = cam.scale;
      if (eye) eyeAt = eye;
      eyeK += ((eye ? 1 : 0) - eyeK) * 0.05;
      const ex = eyeAt && eyeBase ? (eyeAt.x + 0.5 - tx) * eyeK : 0, ey = eyeAt && eyeBase ? (eyeAt.y + 0.5 - ty) * eyeK : 0;
      if (eyeAt && eyeBase) {
        cam.scale = eyeBase * (1 + (Math.min(1, Math.min(cam.w, cam.h) / eyeAt.span / eyeBase) - 1) * eyeK);
        if (!eye && eyeK < 0.01) (cam.scale = eyeBase), (eyeBase = 0), (eyeK = 0), (eyeAt = null);
      }
      // The same glide at any frame rate: a fifth of the way each sixtieth of a second.
      const ease = 1 - Math.pow(0.8, Math.min(12, (now - followAt) / (1000 / 60)));
      cam.cx += (tx + nx + dx + ex - cam.cx) * ease;
      cam.cy += (ty + ny + dy + ey - cam.cy) * ease;
    } else {
      const fr = shrine.board.frame;
      cam.cx = (fr ? fr.x + fr.w / 2 : shrine.board.width / 2) + stills.shove.x;
      // Runs 6 and 7: a little north, so Hesta's terrace and the village on it are in the picture.
      cam.cy = (fr ? fr.y + fr.h / 2 : shrine.board.height / 2) + 0.5 + stills.shove.y - (room.story?.dying ? DYING.terrace.viewNorth : 0);
    }
  }
  if (under && diveCam && cam.follow && (cam.compact || cam.zoomedIn)) {
    // However far off you the view was, it has closed in by halfway.
    const off = Math.max(0, 1 - sunk * 2);
    (cam.cx = under.x + diveCam.x * off), (cam.cy = under.y + diveCam.y * off);
  }
  // The wreck city's end: the picture leaves him for the shut gate.
  if (room.story?.city) cityCam(cam, room.story.city);
  const dt = Math.min(100, now - followAt);
  followAt = now;
  stepIsleZoom(now);
  cam.clamp(shrine.board);
  if (isleZoom) isleZoom.last = { cx: cam.cx, cy: cam.cy, scale: cam.scale };
  const flames = new Map<number, Flame>(room.players.map((p) => [p.id, p.flame]));
  const mark = room.story?.mark?.wisp ?? null;
  if (mark !== null && mark !== lastMark && document.body.classList.contains("touch")) {
    padWisp = mark;
  }
  lastMark = mark;
  const lit = document.body.classList.contains("touch") ? padTarget() : hoverWisp;
  if (document.body.classList.contains("touch")) {
    const p = snap.players.find((q) => q.id === me);
    const w = snap.wisps.find((q) => q.id === lit);
    const ship = room?.story?.ship, c = shrine.board.center;
    const reach = p?.mode === "push" || !ship ? (p?.mode === "push" ? PUSH_REACH : room?.story?.fight?.reach ?? room?.story?.opt?.reach ?? PULL_REACH) * (p?.reach ? POWER.reachTimes : 1) : ship.reach;
    const near = !!p && !!w && (ship && p.mode !== "push" ? shipReach(p.x - c.x, p.y - c.y, w.x - c.x, w.y - c.y, reach) : Math.max(Math.abs(w.x - p.x), Math.abs(w.y - p.y)) <= reach);
    $("staff").classList.toggle("far", !near);
  }
  // The ending: leftover wisps lift off and stream into the brazier, and the camera looks up.
  let drawSnap = snap, drawPrev = prevSnap;
  cam.lift = ending?.lift(now) ?? 0;
  if (ending) {
    const c = shrine.board.center, e = ending;
    const wisps = snap.wisps.flatMap((w, i) => {
      const k = e.stream(i, now);
      if (k >= 1) return [];
      const x = w.x + (c.x - w.x) * k, y = w.y + (c.y - w.y) * k;
      return [{ ...w, x, y, px: x, py: y, holder: null }];
    });
    drawSnap = drawPrev = { ...snap, wisps };
  }
  const skins = room.story ? undefined : new Map(room.players.flatMap((p) => (p.skin ? [[p.id, p.skin] as const] : [])));
  const st: DrawState = { shrine, prev: drawPrev, snap: drawSnap, t, me, flames, cast: castOf(), skins, hoverWisp: lit, now, hvAim, watchers: (lastWatchers = watchersFor(shrine.board)), staticOn: staticCut && now < staticCut.until ? staticCut.player : undefined, steps: stepsFor(shrine.board), lantern: room?.story?.pond?.lantern ?? room?.story?.fight?.after?.lantern, light: room?.story?.pond?.light, dying: room?.story?.dying, sieve: room?.story?.sieve, rescue: room?.story?.rescue, opt: room?.story?.opt, ship: room?.story?.ship, fight: room?.story?.fight, walk: room?.story?.pond?.walk, looks: room?.story?.pond?.looks ?? room?.story?.camp?.looks ?? room?.story?.run2?.looks ?? room?.story?.run1?.end?.looks ?? room?.story?.wayside?.looks ?? room?.story?.daywalk?.looks ?? room?.story?.arrival?.looks ?? room?.story?.street?.looks ?? room?.story?.hub?.looks ?? room?.story?.border?.looks ?? room?.story?.roadwalk?.looks ?? room?.story?.town?.lantern?.looks, camp: room?.story?.camp, run2: room?.story?.run2, trial: room?.story?.trial, daywalk: room?.story?.daywalk, unsaid: namesUnsaid() || !!room?.story?.roadwalk, /* The street's people who have gone in are hidden the arrival's way. */ streetDoor: room?.story?.street?.door, street: room?.story?.street, tickMs, arrival: room?.story?.arrival ?? (room?.story?.street?.gone ? { looks: [], gone: room.story.street.gone } : undefined), hub: room?.story?.hub, fixerUnsaid: fixerUnsaid(), run1: room?.story?.run1, wayside: room?.story?.wayside, dusk: room?.story?.dusk, roadEgg: room?.story?.roadwalk?.egg, house: room?.story?.house, roadTrail: room?.story?.roadwalk?.trail, roadSee: room?.story?.roadwalk?.see, roadShard: !!room?.story?.roadwalk?.shard.shown || !!room?.story?.town?.lantern?.shard.shown || !!room?.story?.bazaar?.lantern?.shard.shown, pickers: room?.story?.pickers, hunters: room?.story?.hunters, bazaar: room?.story?.bazaar, town: room?.story?.town, edge: room?.story?.edge, cue: room?.story?.cue, halls: room?.story?.halls, fallen: room?.story?.fallen, beacon: room?.story?.beacon, streetNight: room?.story?.streetNight, border: room?.story?.border, camAt: { x: cam.cx, y: cam.cy } };
  // The wreck city: the run's view for its dress, and its pools going with him and with a moving light between ticks.
  if (room?.story?.city) (st.city = room.story.city), st.dusk && (st.dusk = cityDusk(st.dusk, drawSnap, t));
  // Run 9: his figure stands turned the way the lantern points.
  // The lantern's aim turns him (city9Looks), but not in the street's ball game: there the room turns him to whoever is kicking.
  if (room?.story?.city?.lantern) {
    const mine = room.story.street?.game ? room.story.street.looks.find((l) => l.id === me) : undefined;
    st.looks = mine ? room.story.street!.looks : [...city9Looks(room.story.city, drawSnap, me), ...(room.story.street?.looks.filter((l) => l.id !== me) ?? [])];
  }
  world.render(st);
  chainCoverDrawn();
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
  if (focusMode) drawBigTaps(g, mine?.mode === "push", mine?.guild, lit, t, now);
  hintsFrame(now);
  drawTide(g, shrine, now);
  if (room.story) drawStory(g, t, now);
  releaseBarks(now);
  // On a phone the still's band lies over the minimap: it fades out while one is up.
  // And in run 10's last seconds, when home comes in where it lies.
  miniAlpha += ((stills.up || (room.story?.ship?.home ?? 0) > 0 ? 0 : 1) - miniAlpha) * 0.15;
  // (The hub is one room: no map of it.)
  if (cam.compact && !ending && miniAlpha > 0.02 && !room.story?.hub && !(snap.power?.dark && snap.power.dark.in === 0)) {
    // Top right, but for a sideways phone: there the thumb buttons reach up that side, so it takes the top left, over the stick.
    const sideways = cam.h < 480 && cam.w > cam.h;
    const side = sideways ? Math.max(64, Math.min(120, cam.h - 56 - 150)) : Math.min(120, cam.w * 0.3), mb = shrine.board, mk = Math.min(side / mb.width, (side * 1.5) / mb.height);
    const w = mk * mb.width;
    minimapRect = sideways ? { x: 10, y: 56, w, h: mk * mb.height } : { x: cam.w - w - 10, y: 64, w, h: mk * mb.height };
    g.save();
    g.globalAlpha = miniAlpha;
    drawMinimap(g, cam, st, minimapRect);
    g.restore();
  } else if (cam.compact) minimapRect = { x: 0, y: 0, w: 0, h: 0 };
  if (__DEV_NOTES__) devFrameDone(true);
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
function roundLoadProgress(name: string, base: number): [string, number] {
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
      return showLoad(...roundLoadProgress(shrine.name, lobbyBase));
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
    const [, frac] = roundLoadProgress("", loadBase);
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
  showLoad(...roundLoadProgress(name, roundBase));
}

/** Run 1: Lumi and Hesta stand at the island's north edge, facing the camera, watching Rook's kindling. */
/** The watchers drawn last frame (Lumi and Hesta on the rim in run 1). */
let lastWatchers: DrawState["watchers"];
/** Where a speaker's head is on the field, for a bubble over them: a watcher, else a player playing them. */
/** Run 10: where the ferryman stands in the prow, in board tiles (the middle of him, not a tile's corner). */
function ferryAt(): { x: number; y: number } | null {
  if (!room?.story?.ship) return null;
  const c = shrineFor(room.shrine, room.teams).board.center;
  return { x: c.x + 0.5 + SHIP.figure[0], y: c.y + 0.5 + SHIP.figure[1] };
}

/** A tap on the ferryman: he keeps his back to us and says nothing; a line of narration sits over him instead (Ladi, 26 Nov). */
function ferryTold() {
  const el = $("bark");
  el.className = "bark tell";
  el.querySelector("img")!.hidden = true;
  el.querySelector("span")!.innerHTML = lineHtml(SHIP.ferryTap);
  el.hidden = false;
  el.style.animation = "none";
  void el.offsetWidth;
  el.style.animation = "";
  barks.bark = { el, until: performance.now() + 3200, speaker: "the ferryman" };
}

function speakerAt(who: string): { x: number; y: number; h: number } | null {
  const cast = PART2_CAST[who.toLowerCase()] ?? who.toLowerCase();
  if (cast === "the ferryman") {
    const f = ferryAt();
    return f && { ...f, h: 2.1 * (CAST_SCALE.ferryman ?? 1) };
  }
  const head = 2.1 * (CAST_SCALE[cast] ?? 1);
  const w = lastWatchers?.find((q) => q.cast === cast);
  if (w) return { x: w.x, y: w.y, h: head };
  const inCrowd = room?.story?.dying ? world?.crowdAt(cast) : null;
  if (inCrowd) return { ...inCrowd, h: cast === "sefa" ? 3.1 : head };
  const id = [...(castOf() ?? [])].find(([, c]) => c === cast)?.[0];
  const p = id != null && id !== me ? snap?.players.find((q) => q.id === id) : undefined;
  return p ? { x: p.x + 0.5, y: p.y + 0.5, h: head } : null;
}

function watchersFor(b: Board): DrawState["watchers"] {
  if (!(storyRoom instanceof StoryRoom) || !room?.story) return undefined;
  // Just past the northernmost floor tile in their column, on the island's rim.
  const edge = (x: number) => {
    let y = 0;
    while (y < b.height && b.tile({ x, y }) !== Tile.Floor) y++;
    return { x: x + 0.5, y: y - WATCH_EDGE };
  };
  return [
    { cast: "lumi", ...edge(b.center.x - 2) },
    { cast: "hesta", ...edge(b.center.x + 2) },
  ];
}
/** Run 1 only: the stair Hesta leaves by, from the middle of the plaza's north edge. For looks: not walkable. */
function stepsFor(b: Board): DrawState["steps"] {
  if (!(storyRoom instanceof StoryRoom) || !room?.story) return undefined;
  const x = b.center.x;
  let y = 0;
  while (y < b.height && b.tile({ x, y }) !== Tile.Floor) y++;
  return { x: x + 0.5, y: y - STEPS_EDGE };
}
/** How far past the plaza's edge (in tiles) the steps start. */
const STEPS_EDGE = 0.6;

/** How far past the plaza's edge (in tiles) Lumi and Hesta stand. */
const WATCH_EDGE = 1.7;

/** Story runs: who each player is, for their character model. In run 1 you are Rook. */
/** Part 2's people by their tags (the cast thread's walk figures, 28 Nov): the crew go by what they do, and the boy is "The boy" until he names himself. */
const PART2_CAST: Record<string, string> = { "the boy": "fen", outrider: "outrider", "the cook": "crew-cook", "the lantern man": "crew-lantern", "the gate one": "crew-gate", "the lamp hand": "crew-lamp" };
/** Part 2 before camp 2 (the piece after run 6): nobody has said her name or the boy's yet (Ladi, 2 and 3 Dec). */
/** The Fixer's tag reads "???" from his first line at the arrival until the end of the line where he says who he is (Ladi, 4 Dec). */
const fixerUnsaid = () => !!room?.story?.arrival && !room.story.arrival.named;
const namesUnsaid = () => chainPart === 2 && chainAt >= 0 && chainAt < PART2.findIndex((p) => p.id === "6e");
/** The name shown over a line or a head. Part 2: hers is "???" and the boy's "The boy" from her entrance until Fen says both at camp 2, after run 6, in rooms, pictures and captions alike. */
function nameNow(who: string) {
  const st = room?.story;
  if (who === "The Fixer" && fixerUnsaid()) return "???";
  return unsaidName(who, st, namesUnsaid()) ?? shownName(who);
}
stillNames.of = nameNow;
function castOf(): Map<number, string> | undefined {
  if (!room?.story) return undefined;
  const m = new Map<number, string>();
  for (const p of room.players) {
    const name = p.name.toLowerCase();
    const who = ["rook", "lumi", "wick", "moth", "kes", "hesta", "nell", "sefa", "maudie", "mabry", "orrin", "tilda", "solenne", "fen"].find((n) => name.startsWith(n)) ?? PART2_CAST[name];
    if (who) m.set(p.id, who);
  }
  if (room.story.run === "The Grand Kindling") m.set(me, "rook");
  // The camp's seats: whoever is sitting is in their sitting figure (the cast thread's, 6 Dec).
  for (const a of room.story.camp?.acts ?? []) if (a.act === "sit" || a.act === "sitground") { const n = m.get(a.id); if (n) m.set(a.id, sitCast(n)); }
  // The first night: from the lantern man's throw on, Rook is in the figure that has the catch (asked for as the walk opens), unless he is seated.
  if (room.story.camp?.lantern) {
    const c = catchCast(), L = room.story.camp.lantern;
    if (L.to !== undefined || L.hip) for (const [id, n] of m) if (n === "rook") m.set(id, c);
  }
  // Run 6 (v5): her and the boy's run 6 figures, standing only, once they are in.
  if (room.story.wayside?.run === 6) for (const [id, n] of m) if (n === "solenne" || n === "fen") m.set(id, run6Cast(n));
  // Run 5: the boy at his pot, once that figure is in.
  if (room.story.wayside?.run === 5) for (const [id, n] of m) if (n === "fen") m.set(id, run5Cast(n));
  // The camp after runs 5 and 6: seated, Rook and the boy are in their sitting figures and she in her usual one, which has the sitting clip
  // (her run 6 figure and the boy's run 5 and run 6 ones have none).
  for (const a of room.story.wayside?.acts ?? []) if (a.act === "sit" && room.story.wayside?.camp) { const n = m.get(a.id); if (n) m.set(a.id, n.startsWith("solenne") ? "solenne" : sitCast(n.startsWith("fen") ? "fen" : n)); }
  // The walk: his hood snags and comes off in run 2's ending, and stays down through the fight (runs 3 and 4).
  if (RUN2.end.yard.gate.on === 1) {
    const end = room.story.run2?.scene?.end;
    // Through the walk in and the run he stands by the wagons with his hood up (RUN2.boy).
    if (end || room.story.fight || room.story.run2) for (const [id, n] of m) if (n === "fen") m.set(id, hoodCast(end ? fenHoodFigure(end) : room.story.run2 ? "fen-snag" : "fen-hood-down"));
  }
  // The arrival at the city: the Fixer and Fen's mother, once their figures are in.
  if (room.story.street) for (const p of room.players) if (p.name === "The porter" || p.name === "The porter's son" || p.name === "Zohra" || p.name === "Dounia") m.set(p.id, cityCast(p.name === "Zohra" ? "zohra" : p.name === "Dounia" ? "niece" : p.name === "The porter" ? "porter" : "porterson"));
  // The hub's last night (Ladi, 6 Dec: "Hob, Zohra, Porter and Carrier do not have their 3d models when you beat run 9 in the hub"): Zohra and the
  // porter in their own figures; the carrier is the Fixer's young man (Ladi's pick on the cast thread's card, 6 Dec); Hob in the figure the cast thread built that night.
  if (room.story.hub) for (const p of room.players) if (p.name === "Zohra" || p.name === "The porter" || p.name === "A carrier" || p.name === "Hob") m.set(p.id, cityCast(p.name === "Hob" ? "hob" : p.name === "Zohra" ? "zohra" : p.name === "A carrier" ? "cityyoung" : "porter"));
  if (room.story.arrival || room.story.hub || room.story.street) for (const p of room.players) if (p.name === "The Fixer" || p.name === "Fen's mother") m.set(p.id, arrivalCast(p.name === "The Fixer" ? "fixer" : "fenmom"));
  // The wreck city: the porter, in a figure the game already has.
  // The lantern scene on run 8's street: Zohra at her door and her niece behind her.
  if (room.story.city?.run8?.scene) for (const p of room.players) if (p.name === "Zohra" || p.name === "Zohra's niece") m.set(p.id, cityCast(p.name === "Zohra" ? "zohra" : "niece"));
  if (room.story.city?.porter !== undefined) m.set(room.story.city.porter, cityCast("porter"));
  // The flashback's trial: Hesta at 16, in her trainee kit (her board name is her number, never her name).
  if (room.story.trial) m.set(me, "hesta16s");
  return m;
}

/** The last story mark seen, so a new one takes the phone's focus once. */
let lastMark: number | null = null;

/** Exposure before the ending lit the sky, to put back afterwards. */
let skyBase: number | null = null;

/** Story marks: Hesta's ring on the ground, the wisp Lumi is calling, and the sky lighting at the end. */
/** Each pool's tile edges nearest the brazier: "the fire side" (run 4's route line), worked out once per board. */
const fireSides = new WeakMap<object, { x: number; y: number }[]>();
function fireSideOf(b: Board) {
  let out = fireSides.get(b);
  if (out) return out;
  out = [];
  const c = b.center;
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      if (b.tile({ x, y }) !== Tile.Floor) continue;
      // Ground next to a pool, on the pool's side facing the fire.
      const sx = Math.sign(c.x - x), sy = Math.sign(c.y - y);
      const back = { x: x - sx, y: y - (Math.abs(x - c.x) > Math.abs(y - c.y) ? 0 : sy) };
      if (b.inside(back) && b.tile(back) === Tile.Water && Math.hypot(x - c.x, y - c.y) > 6) out.push({ x, y });
    }
  fireSides.set(b, out);
  return out;
}

/**
 * A clocked tide, read at a glance: chevrons on every pool tile that run in toward the brazier
 * while the tide comes in and out while it goes out, brightest just after it turns. In run 4 the
 * fire side of each pool glows faintly too, since Hesta's route sends Lumi there.
 */
function drawTide(g: CanvasRenderingContext2D, shrine: ReturnType<typeof shrineFor>, now: number) {
  const tide = shrine.gimmicks.tide;
  if (!tide || !snap || room?.phase === "lobby") return;
  const b = shrine.board, c = b.center;
  const tickNow = snap.tick + 1;
  const comingIn = tideIn(tickNow, tide);
  const since = tickNow % tide;
  const fresh = Math.max(0, 1 - since / 6);
  g.save();
  const flow = ((now / 900) % 1) * 0.5;
  g.lineWidth = 2;
  g.strokeStyle = comingIn ? `rgba(150, 235, 255, ${0.45 + 0.4 * fresh})` : `rgba(170, 180, 205, ${0.3 + 0.3 * fresh})`;
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      if (b.tile({ x, y }) !== Tile.Water || (x + y) % 2) continue;
      let dx = Math.sign(c.x - x), dy = Math.sign(c.y - y);
      if (Math.abs(x - c.x) > Math.abs(y - c.y) * 1.5) dy = 0;
      else if (Math.abs(y - c.y) > Math.abs(x - c.x) * 1.5) dx = 0;
      if (!comingIn) (dx = -dx), (dy = -dy);
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const o = flow - 0.25;
      const tip = cam.toScreen(x + 0.5 + ux * (0.2 + o), y + 0.5 + uy * (0.2 + o), 0.04);
      const l = cam.toScreen(x + 0.5 - ux * 0.1 + uy * 0.22 + ux * o, y + 0.5 - uy * 0.1 - ux * 0.22 + uy * o, 0.04);
      const r = cam.toScreen(x + 0.5 - ux * 0.1 - uy * 0.22 + ux * o, y + 0.5 - uy * 0.1 + ux * 0.22 + uy * o, 0.04);
      g.beginPath();
      g.moveTo(l.x, l.y);
      g.lineTo(tip.x, tip.y);
      g.lineTo(r.x, r.y);
      g.stroke();
    }
  // Run 4: the pool the next wave comes up on shimmers, a few ticks ahead.
  const sh = room?.story?.shimmer;
  if (sh) {
    for (const p of sh) {
      const k = 0.5 + 0.5 * Math.sin(now / 140 + p.x * 0.9 + p.y * 1.3);
      const q = cam.toScreen(p.x + 0.5, p.y + 0.5, 0.05);
      g.fillStyle = `rgba(235, 250, 255, ${0.15 + 0.4 * k})`;
      g.beginPath();
      g.arc(q.x, q.y, Math.max(3, cam.scale * (0.18 + 0.14 * k)), 0, Math.PI * 2);
      g.fill();
    }
    // Off screen: an arrow at the edge points to it.
    if (sh.length) {
      const mx = sh.reduce((a, p) => a + p.x, 0) / sh.length + 0.5, my = sh.reduce((a, p) => a + p.y, 0) / sh.length + 0.5;
      edgeArrow(g, cam.toScreen(mx, my, 0.05), "#e8f8ff");
    }
  }
  if (room?.story?.callWho) {
    g.fillStyle = "rgba(255, 170, 80, 0.4)";
    for (const p of fireSideOf(b)) {
      const q = cam.toScreen(p.x + 0.5, p.y + 0.5, 0.03);
      g.beginPath();
      g.arc(q.x, q.y, Math.max(3, cam.scale * 0.28), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function drawStory(g: CanvasRenderingContext2D, t: number, now: number) {
  placeBarks(performance.now());
  const st = room?.story;
  if (!st || !snap || !world) return;
  const pulse = 0.5 + 0.5 * Math.sin(now / 260);
  if (st.ring && room!.phase === "playing") {
    const cx = st.ring.x + 0.5, cy = st.ring.y + 0.5;
    g.save();
    for (const [r, a, w] of [[0.62, 0.95, 3], [0.62 + 0.25 * pulse, 0.5 * (1 - pulse), 2]] as const) {
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const ang = (i / 40) * Math.PI * 2;
        const p = cam.toScreen(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 0.02);
        if (i) g.lineTo(p.x, p.y);
        else g.moveTo(p.x, p.y);
      }
      g.strokeStyle = `rgba(255, 214, 120, ${a})`;
      g.lineWidth = w;
      g.shadowColor = "#ffd36a";
      g.shadowBlur = 12;
      g.stroke();
    }
    g.restore();
    edgeArrow(g, cam.toScreen(cx, cy, 0.02), "#ffd36a");
  }
  // Run 2: the halfway mark between two pulling one wisp, and the spot Rook was called to.
  const groundRing = (cx: number, cy: number, r: number, color: string, dash: number[]) => {
    g.save();
    g.beginPath();
    for (let i = 0; i <= 32; i++) {
      const ang = (i / 32) * Math.PI * 2;
      const p = cam.toScreen(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 0.02);
      if (i) g.lineTo(p.x, p.y);
      else g.moveTo(p.x, p.y);
    }
    g.setLineDash(dash);
    g.strokeStyle = color;
    g.lineWidth = 2.5;
    g.shadowColor = color;
    g.shadowBlur = 10;
    g.stroke();
    g.restore();
  };
  if (st.halfway && room!.phase === "playing") {
    const hx = st.halfway.x + 0.5, hy = st.halfway.y + 0.5;
    groundRing(hx, hy, 0.35 + 0.1 * pulse, "rgba(140, 220, 255, 0.95)", []);
    // A cross at the centre: the point the wisp heads for.
    const c = cam.toScreen(hx, hy, 0.02);
    g.save();
    g.strokeStyle = "rgba(140, 220, 255, 0.95)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(c.x - 6, c.y);
    g.lineTo(c.x + 6, c.y);
    g.moveTo(c.x, c.y - 6);
    g.lineTo(c.x, c.y + 6);
    g.stroke();
    g.restore();
  }
  // Where the partner was sent: white for Rook (run 2), Lumi's frost blue (run 4).
  if (st.called && room!.phase === "playing") groundRing(st.called.x + 0.5, st.called.y + 0.5, 0.5 + (st.callWho ? 0.08 * pulse : 0), st.callWho ? "rgba(140, 220, 255, 0.95)" : "rgba(255, 255, 255, 0.8)", [5, 5]);
  const cw = st.mark ? snap.wisps.find((w) => w.id === st.mark!.wisp) : null;
  if (cw) {
    // The plain focus circle, at the size of its tap target.
    const x = cw.px + (cw.x - cw.px) * t + 0.5, y = cw.py + (cw.y - cw.py) * t + 0.5;
    const c = cam.toScreen(x, y, 0.75);
    g.save();
    g.strokeStyle = "#ffffffcc";
    g.lineWidth = 2.5;
    g.setLineDash([6, 5]);
    g.lineDashOffset = -now / 60;
    g.beginPath();
    g.arc(c.x, c.y, bigTapRadius(), 0, Math.PI * 2);
    g.stroke();
    g.restore();
    edgeArrow(g, c, "#ffffffcc");
  }
  // The ending: the camera pulls out and the sky brightens with the score.
  const r = world.renderer;
  if (st.end && room!.phase === "results") {
    if (skyBase === null) skyBase = r.toneMappingExposure;
    const goal = skyBase * (1 + 0.9 * (st.end.sky ?? 0.3));
    r.toneMappingExposure += (goal - r.toneMappingExposure) * 0.02;
    cam.follow = false;
    cam.scale *= 0.997;
  } else if (skyBase !== null) {
    r.toneMappingExposure = skyBase;
    skyBase = null;
  }
}

/** When a story mark is off screen, an arrow at the edge points the way to it. */
function edgeArrow(g: CanvasRenderingContext2D, p: { x: number; y: number }, col: string) {
  const m = 36;
  if (p.x >= m && p.y >= m + 40 && p.x <= cam.w - m && p.y <= cam.h - m) return;
  const cx = cam.w / 2, cy = cam.h / 2;
  const a = Math.atan2(p.y - cy, p.x - cx);
  // Where the line from the centre meets the inset edge of the screen.
  const sx = (cam.w / 2 - m) / Math.abs(Math.cos(a) || 1e-6), sy = (cam.h / 2 - m - 40) / Math.abs(Math.sin(a) || 1e-6);
  const d = Math.min(sx, sy);
  const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = col;
  g.shadowColor = col;
  g.shadowBlur = 10;
  g.beginPath();
  g.moveTo(14, 0);
  g.lineTo(-8, -10);
  g.lineTo(-8, 10);
  g.closePath();
  g.fill();
  g.restore();
}

/** Focus mode: a dashed ring around each wisp in view showing its tap target. Ones your staff can work now are bright; the hovered one is solid. */
function drawBigTaps(g: CanvasRenderingContext2D, push: boolean, guild: number | undefined, hover: number | null, t: number, now: number) {
  if (!snap) return;
  const r = bigTapRadius();
  g.save();
  g.lineWidth = 2;
  for (const w of focusWisps()) {
    const x = w.px + (w.x - w.px) * t + 0.5, y = w.py + (w.y - w.py) * t + 0.5;
    const c = world?.wispScreen(w.id) ?? cam.toScreen(x, y, 0.75);
    if (!ringOnScreen(c, r, cam.w, cam.h)) continue;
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

// ------------------------------------------------------------------ control hints
// One line of help at a time, with the button it is about pulsing. Play never stops for one.

type HintId = "focus" | "run" | "walking" | "rescue" | "fight" | "lantern" | "sapped" | "cold" | "letgo";
/** Run 9: the beam hint has been shown this visit to the run (once, while the lantern is first open and nothing is banked). */
let lanternHinted = false;
let hintUp: { id: HintId; until: number; btn: HTMLElement | null } | null = null;
let lastHintAt = -1e9;
/** The fight's teaching hint now on screen (its step, and whether it is the short one). */
let shownFight: string | null = null;
/** This run: when he started walking, whether he has been reminded, the misses in a row, and whether the focus hint has come back. */
let runHints = { walkSince: 0, reminded: false, misses: 0, rescued: false };

function showHint(id: HintId, text: string, btn: HTMLElement | null, force = false) {
  const now = performance.now();
  if (force) hideHint();
  else if (hintUp || now - lastHintAt < CONTROLS.hints.gapMs) return false;
  const el = $("tip");
  el.textContent = text;
  el.hidden = false;
  btn?.classList.add("nudge");
  hintUp = { id, until: now + CONTROLS.hints.showMs, btn };
  return true;
}
function hideHint() {
  if (!hintUp) return;
  hintUp.btn?.classList.remove("nudge");
  $("tip").hidden = true;
  lastHintAt = performance.now();
  hintUp = null;
}
const focusHintText = (touch: boolean) => (touch ? "Wisps hard to tap? Hold Next for focus mode." : "Wisps hard to click? Press O for focus mode.");

function hintsFrame(now: number) {
  const touch = document.body.classList.contains("touch");
  const p = snap?.players.find((q) => q.id === me);
  const playing = room?.phase === "playing";
  // A hint goes when its time is up, or when he has done the thing.
  // Part 2, run 4's teaching: the server says which step's hint is up, and it stays while the step does.
  const lan = playing ? room?.story?.city?.lantern : undefined;
  if (!lan) lanternHinted = false;
  else if (!lanternHinted && lan.banks === 0 && room?.story?.city?.shard.shown && showHint("lantern", RUN9_WORDS.beamHint, $("shard"), true)) lanternHinted = true;
  const teach = playing ? room?.story?.fight?.teach : undefined, fightHint = teach?.hint ? `${teach.retry ? "s" : "h"}:${teach.hint}` : null;
  if (fightHint !== shownFight) {
    if (hintUp?.id === "fight") hideHint();
    shownFight = fightHint;
    if (teach?.hint) {
      const H = (teach.retry ? OFFSPRING.teach.short : OFFSPRING.teach.hint)[teach.hint];
      showHint("fight", touch ? H.tap : H.key, teach.hint === "show" || teach.hint === "cover" || teach.hint === "lure" || teach.hint === "loose" ? $("shard") : teach.hint === "eye" ? (touch ? $("run2") : $("run")) : null, true);
      if (hintUp) hintUp.until = Infinity;
    }
  }
  if (hintUp && hintUp.id !== "fight") {
    const done = hintUp.id === "run" ? p?.run === false : hintUp.id === "walking" ? p?.run !== false : focusMode;
    if (now >= hintUp.until || !playing || done) hideHint();
  }
  if (!playing || !p || !snap) return;
  const st = room!.story, runBtn = touch ? $("run2") : $("run");
  if (storyRoom instanceof StoryRoom && st) {
    // Run 1, as soon as there are wisps to pull: how to get bigger targets.
    if (st.movement === 0 && !hintSeen("focus") && !focusMode && $("dialog").hidden && snap.wisps.some((w) => w.guild === p.guild && w.rim === 0)) {
      if (showHint("focus", focusHintText(touch), touch ? $("next") : null)) markHint("focus");
    }
    // Run 1's coordination part, where he holds a side: walking is for exact spots.
    if (st.movement === 1 && !hintSeen("run")) {
      if (p.run === false) markHint("run");
      else if (showHint("run", touch ? "Need an exact spot? Tap Running to walk." : "Need an exact spot? Press R to walk.", runBtn)) markHint("run");
    }
  }
  // The runs against a clock: left on Walk, he is told once.
  const timed = storyRoom instanceof RaceRoom || storyRoom instanceof DyingRoom || storyRoom instanceof RescueRoom || storyRoom instanceof ShipRoom;
  if (timed && p.run === false) {
    if (!runHints.walkSince) runHints.walkSince = now;
    else if (!runHints.reminded && now - runHints.walkSince >= CONTROLS.hints.walkAfterMs && showHint("walking", touch ? "Walking. Tap to run." : "Walking. Press R to run.", runBtn)) runHints.reminded = true;
  } else runHints.walkSince = 0;
}

/** A tap on the board: on a wisp, or not. Misses close to a wisp, three in a row, bring the focus hint back once a run. */
function noteTap(wisp: number | null, sx: number, sy: number) {
  if (wisp !== null) {
    runHints.misses = 0;
    // In focus mode Next no longer steps through them, so a tapped wisp is the one the Staff button works.
    if (focusMode) padWisp = wisp;
    return;
  }
  if (!snap) return;
  const at = cam.toTile(sx, sy);
  const near = snap.wisps.some((w) => Math.hypot(w.x + 0.5 - at.x, w.y + 0.5 - at.y) <= CONTROLS.hints.missTiles);
  runHints.misses = near ? runHints.misses + 1 : 0;
  if (runHints.misses < CONTROLS.hints.misses || runHints.rescued || focusMode) return;
  const touch = document.body.classList.contains("touch");
  if (showHint("rescue", focusHintText(touch), touch ? $("next") : null)) (runHints.rescued = true), (runHints.misses = 0);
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
  /** ?reelcapture only: play out a round to film, and draw it `at` ticks in (tools/menu-capture.cjs). */
  playRound: (r: FilmRound) => void (reelCapture && (filmed = filmRound(r))),
  playFrame: (at: number, ms: number) => {
    if (!reelCapture || !filmed) return;
    captureShrine = filmed.shrine.id;
    const i = Math.min(filmed.snaps.length - 1, Math.floor(at) + 1);
    if (!world) (world = new World(canvas, cam)), applyPerf();
    cam.board = filmed.shrine.board;
    if (!cam.scale) cam.fitBoard(filmed.shrine.board);
    world.render({ shrine: filmed.shrine, prev: filmed.snaps[i - 1] ?? null, snap: filmed.snaps[i]!, t: at - Math.floor(at), me: -1, flames: filmed.flames, hoverWisp: null, now: ms });
  },
  /** ?reelcapture only: the same frame seen from any point, in any light (tools/menu-capture.cjs). */
  film: (shot: Parameters<World["film"]>[0]) => !!(reelCapture && world?.film(shot)),
  snap: () => snap,
  room: () => room,
  me: () => me,
  toScreen: (x: number, y: number, h = 0) => cam.toScreen(x, y, h),
  /** Show a story line as if the run said it (for checking dialog and barks). */
  say: (l: StoryLine) => sayLine(l),
  /** What a click at this screen point would do. */
  tap: (x: number, y: number) => targetAt(x, y, true),
  /** The story run in the page, for jumping to its end in tests. */
  story: () => storyRoom,
  /** The camera (for pictures: set follow false and cx, cy to look somewhere). */
  cam: () => cam,
  /** Play the end of run 7 (the island rising) on its own, for this many seconds. */
  rise: (sec = 6) => riseCard(sec).el.style.setProperty("animation-duration", `${sec}s`),
  /** What became of each voiced line (said, waited, let go). */
  voices: () => sound.voiceLog,
  /** ?reelcapture only: every shrine's id, and whether the 3D view still has files on the way (tools/previews.cjs). */
  shrines: () => allShrines().map((s) => s.id),
  loading: () => loadState().busy,
  /** The 3D scene, for hiding the play markers in a recording (tools/story-menu-capture.cjs). */
  scene: () => world?.scene ?? null,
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

/**
 * The open walk's meters, above the shard button: attention (Ladi, 28 Dec), which fills while the shard is open and drains while
 * it's shut, and his warmth, shown only while it isn't full (the dark is cold). Absent: hidden.
 */
/** The shard button's icon: a faceted shard, drawn in code. Its colours come from the button's class (plain, frost, fire). */
const SHARD_ICON = `<svg class="shard-ico" viewBox="0 0 24 32" aria-hidden="true"><defs>${(
  [["p", "#f4fdff", "#a9def2", "#6fb4d2"], ["i", "#f2fbff", "#6fbcff", "#2a6fc0"], ["f", "#ffe7a0", "#ff8a2a", "#a82a0c"]] as const
)
  .map(([k, a, b, c]) => `<linearGradient id="sh-${k}1" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="sh-${k}2" x1="1" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`)
  .join("")}</defs><path class="flame" d="M12 34 C2 31 -1 22 3 13 C4 17 6 17 6 14 C6 8 9 4 12 -3 C13 3 18 6 18 13 C19 16 20 15 21 11 C25 21 22 31 12 34 Z"/><path class="f1" d="M12 1 L19 12 L14 31 L12 15 Z"/><path class="f2" d="M12 15 L14 31 L10 31 Z M5 12 L12 15 L10 31 Z"/><path class="f3" d="M12 1 L5 12 L12 15 Z"/><path class="f4" d="M19 12 L12 15 L14 31 Z"/><path class="edge" d="M12 1 L12 15 M5 12 L12 15 L19 12 M12 15 L10 31 M12 15 L14 31"/><path class="rim" d="M12 1 L19 12 L14 31 L10 31 L5 12 Z"/><g class="frostmark"><path d="M5 12 L1 9 M3 10.5 L0.6 11.6 M3 10.5 L3 7.6 M19 12 L23 9 M21 10.5 L23.4 11.6 M21 10.5 L21 7.6 M7 20 L2.6 21.5 M4.8 20.8 L3.4 18.8 M4.8 20.8 L4.4 23.2 M17 20 L21.4 21.5 M19.2 20.8 L20.6 18.8 M19.2 20.8 L19.6 23.2"/><path class="glint" d="M12 4.5 V11 M9 7.8 H15 M9.9 5.6 L14.1 10 M14.1 5.6 L9.9 10"/></g></svg>`;

function walkMeter(id: string, name: string, v: number | undefined, warmth = false) {
  let el = document.getElementById(id);
  if (v === undefined) return void (el && (el.hidden = true));
  if (!el) {
    el = document.createElement("div");
    el.id = id;
    el.className = "walk-meter" + (warmth ? " warmth" : "");
    el.innerHTML = `<span class="att-name">${name}</span><span class="att-bar"><span class="att-fill"></span></span>`;
    document.body.append(el);
  }
  el.hidden = false;
  el.style.setProperty("--fill", `${Math.round(v * 100)}%`);
  el.classList.toggle("high", warmth ? v <= 1 / 3 : v >= 2 / 3);
}
