// How much of the 3D world has arrived, and how hard the game may work the machine.
//
// Every model and texture the 3D view asks for goes through three's default loading manager,
// so counting there covers them all: `loadState()` says how many files have been asked for and
// how many are in, and whether any failed. The lobby's loading bar reads it.
//
// `PERF` is the Performance slider's steps. A web page can't ask for "40% of the processor";
// what it can choose is how often it draws, how sharp it draws, and how soon it starts building
// a map nobody has picked yet. Each step sets those.

import * as THREE from "three";

let asked = 0;
let done = 0;
let failed: string[] = [];
let busy = false;

const mgr = THREE.DefaultLoadingManager;
mgr.onStart = () => {
  busy = true;
};
mgr.onProgress = (_url, loaded, total) => {
  asked = total;
  done = loaded;
  busy = loaded < total;
};
mgr.onLoad = () => {
  busy = false;
  done = asked;
};
const short = (url: string) => url.split("/").slice(-2).join("/");
/** Files whose failure doesn't count, because a second copy is being tried in their place. */
const stoodIn = new Set<string>();
mgr.onError = (url) => {
  if (!stoodIn.has(url)) failed.push(short(url));
};

/**
 * A file that failed has a second copy (hosts that won't serve .glb get it as text): forget the
 * failure, and count the second copy as a file of its own, so only a piece with no copy at all is
 * reported as missing. A loader can report one failure twice, so every mention goes.
 */
export function tryStandIn(url: string, second: string) {
  stoodIn.add(url);
  failed = failed.filter((f) => f !== short(url));
  mgr.itemStart(second);
}
/** The second copy arrived, or didn't. */
export function standInDone(second: string, ok: boolean) {
  if (!ok) mgr.itemError(second);
  mgr.itemEnd(second);
}

/** Files asked for and arrived so far, whether any are still on their way, and the ones that failed. */
export function loadState(): { asked: number; done: number; busy: boolean; failed: readonly string[] } {
  return { asked, done, busy, failed };
}

/** Forget the failures already told to the player. */
export function clearLoadFailures() {
  failed = [];
}

export interface PerfStep {
  name: string;
  hint: string;
  /** Most frames drawn a second; 0 is as many as the screen shows. */
  fps: number;
  /** Most device pixels drawn per CSS pixel. */
  ratio: number;
  /** Fewer particles, spires and segments (what a phone gets). */
  low: boolean;
  shadows: boolean;
  /** Seconds the lobby waits on one map before building it behind its picture; 0 never builds it early. */
  preload: number;
  /** The lobby shows the live 3D map once it's built, and not only its picture. */
  liveLobby: boolean;
  /** Butterflies and other wildlife roam the maps (src/client/wildlife.ts). */
  wildlife: boolean;
  /**
   * Dark Harvest's gazes are drawn with the story mode's lens, which costs a second pass of the scene while a gaze
   * is in view: on a phone only at Max, on a computer from High (Ladi, 21 Dec: it "doesn't add much to the gameplay").
   */
  lens: { phone: boolean; desk: boolean };
}

export const PERF: readonly PerfStep[] = [
  { name: "Low power", hint: "20 frames a second, soft picture, no shadows. Maps load when the round starts.", fps: 20, ratio: 1, low: true, shadows: false, preload: 0, liveLobby: false, wildlife: false, lens: { phone: false, desk: false } },
  { name: "Balanced", hint: "30 frames a second. The picked map loads quietly in the lobby.", fps: 30, ratio: 1.25, low: false, shadows: true, preload: 3, liveLobby: false, wildlife: false, lens: { phone: false, desk: false } },
  { name: "High", hint: "60 frames a second, sharp picture. The picked map loads quietly in the lobby.", fps: 60, ratio: 1.5, low: false, shadows: true, preload: 1.5, liveLobby: false, wildlife: true, lens: { phone: false, desk: true } },
  { name: "Max", hint: "No limits: every frame your screen can show, and the live map behind the lobby.", fps: 0, ratio: 2, low: false, shadows: true, preload: 0.5, liveLobby: true, wildlife: true, lens: { phone: true, desk: true } },
];
export const PERF_DEFAULT = 2;

const KEY = "lf-perf";
export function savedPerf(): number {
  try {
    const v = Number(localStorage.getItem(KEY) ?? PERF_DEFAULT);
    return Number.isInteger(v) && v >= 0 && v < PERF.length ? v : PERF_DEFAULT;
  } catch {
    return PERF_DEFAULT;
  }
}
export function savePerf(level: number) {
  try {
    localStorage.setItem(KEY, String(level));
  } catch {
    /* private mode */
  }
}
