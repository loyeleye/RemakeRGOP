// The Evil Eye offspring's sounds, from run 4's pack (ElevenLabs sound effects; their terms allow
// them in a game only inside the game's own pack, never as loose files, so they ship base64 in
// audio/offspring.pack.json). Each tick the offspring are compared with the last tick's, and what
// changed is what they did: woke, stepped, turned their eye on someone, stared, caught someone,
// leapt and landed. Farther offspring are quieter and panned to their side of the player.
//
// Thornwood Maze's fists have their own pack (audio/fist.pack.json, ElevenLabs too, made 2026-12-19),
// fetched the first time a fist is in sight: it opens, a knuckle cracks for each tick of the charge
// under a hum that swells into the blast, the blast, its catch, the drop to sleep when a wisp is in
// the blast, the wake, and the lunge at a runner passing close (that one is the view's, not the engine's).

import { inBlast, type GameSnapshot } from "../engine/game.js";
import { pt } from "../engine/board.js";

const NAMES = ["step", "wake", "alert", "eye-turn", "gaze", "catch", "hop", "land"] as const;
type Name = (typeof NAMES)[number];

export const OFFSPRING_SFX = {
  /** The whole set's level. */
  gain: 0.7,
  /** Each sound's own level (the run 4 cue sheet's guesses; the rest 1). */
  gains: { step: 0.35, "eye-turn": 0.8, gaze: 0.8 } as Partial<Record<Name, number>>,
  /** A step every this many ticks while it walks. */
  stepEvery: 2,
  /** Full volume within this many tiles, silent past `far`; panned fully at `pan` tiles to the side. */
  near: 4,
  far: 22,
  pan: 8,
  /** A leap lands this long after it starts (s). */
  landAfter: 0.45,
};

const FIST_NAMES = ["open", "count", "charge", "blast", "catch", "sleep", "wake", "reach"] as const;
type FistName = (typeof FIST_NAMES)[number];

export const FIST_SFX = {
  /** Each sound's own level (guesses, to be set by ear; the rest 1). */
  gains: { count: 0.5, charge: 0.6, wake: 0.8 } as Partial<Record<FistName, number>>,
  /** The drop to sleep starts this long after the blast it follows (s). */
  sleepAfter: 0.3,
};

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let buffers: Partial<Record<Name, AudioBuffer>> = {};
let asked = false;
let fistBuffers: Partial<Record<FistName, AudioBuffer>> = {};
let fistAsked = false;
/** Each charging fist's hum, so the blast can cut it. */
const charging = new Map<number, AudioBufferSourceNode>();
/** A hidden cage's hum, heard while one charges nearby (Dark Harvest). */
let cageHum: AudioBufferSourceNode | null = null;

function askFistPack() {
  if (fistAsked || !ctx) return;
  fistAsked = true;
  loadPack("audio/fist.pack.json", FIST_NAMES)
    .then((b) => (fistBuffers = b))
    .catch(() => {
      /* missing: the fists stay silent */
    });
}

function loadPack<N extends string>(url: string, names: readonly N[]): Promise<Partial<Record<N, AudioBuffer>>> {
  return fetch(url)
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))))
    .then((b64s) =>
      Promise.all(
        names.filter((n) => b64s[n]).map((n) => ctx!.decodeAudioData(Uint8Array.from(atob(b64s[n]!), (c) => c.charCodeAt(0)).buffer).then((b) => [n, b] as const)),
      ),
    )
    .then((es) => Object.fromEntries(es) as Partial<Record<N, AudioBuffer>>);
}

/** Start the sounds after the first tap or key (browsers keep audio off until then). */
export function armOffspringSfx() {
  const go = () => {
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      bus.gain.value = OFFSPRING_SFX.gain;
      bus.connect(ctx.destination);
    }
    void ctx.resume();
    if (asked) return;
    asked = true;
    loadPack("audio/offspring.pack.json", NAMES)
      .then((b) => (buffers = b))
      .catch(() => {
        /* missing: the offspring stays silent */
      });
  };
  window.addEventListener("pointerdown", go, { passive: true });
  window.addEventListener("keydown", go);
}

/** Play a buffer heard from (dx, dy) tiles away: quieter with distance, panned to its side. */
function playAt(b: AudioBuffer | undefined, gain: number, dx: number, dy: number, delay = 0): AudioBufferSourceNode | null {
  if (!ctx || !bus || !b) return null;
  const d = Math.hypot(dx, dy);
  const S = OFFSPRING_SFX;
  const near = d <= S.near ? 1 : Math.max(0, 1 - (d - S.near) / (S.far - S.near));
  if (near <= 0.02) return null;
  const src = ctx.createBufferSource();
  src.buffer = b;
  const g = ctx.createGain();
  g.gain.value = near * near * gain;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, dx / S.pan)) * 0.8;
  src.connect(g).connect(p).connect(bus);
  src.start(ctx.currentTime + delay);
  return src;
}

function play(n: Name, dx: number, dy: number, delay = 0) {
  playAt(buffers[n], OFFSPRING_SFX.gains[n] ?? 1, dx, dy, delay);
}

function playFist(n: FistName, dx: number, dy: number, delay = 0) {
  return playAt(fistBuffers[n], FIST_SFX.gains[n] ?? 1, dx, dy, delay);
}

/** A fist lunging at a runner passing close (the view decides when), heard from (dx, dy) tiles away. */
export function fistReachSound(dx: number, dy: number) {
  playFist("reach", dx, dy);
}

/** What each fist did between two ticks. Returns the players its blast caught, so the offspring's catch isn't played for them too. */
function fistSounds(prev: GameSnapshot, snap: GameSnapshot, mx: number, my: number): Set<number> {
  const caught = new Set<number>();
  // A maze with fists sends the list (empty while none is in sight), so the pack is fetched before the first is met.
  if (!snap.fists) return caught;
  askFistPack();
  const was = new Map((prev.fists ?? []).map((f) => [f.id, f]));
  for (const f of snap.fists) {
    const p = was.get(f.id);
    if (!p) continue;
    const dx = f.x - mx, dy = f.y - my;
    if (p.state === "asleep" && f.state !== "asleep") playFist("wake", dx, dy);
    if (p.state !== "charge" && f.state === "charge") {
      playFist("open", dx, dy);
      // The hum runs the whole charge and swells into the blast.
      charging.get(f.id)?.stop();
      const hum = playFist("charge", dx, dy);
      if (hum) charging.set(f.id, hum);
    } else if (f.state === "charge" && f.left > 0 && f.left < p.left) playFist("count", dx, dy);
    if (f.fired) {
      const hum = charging.get(f.id);
      if (hum && ctx) hum.stop(ctx.currentTime + 0.03);
      charging.delete(f.id);
      playFist("blast", dx, dy);
      for (const pl of snap.players)
        if (pl.hurt?.by === "eye" && pl.hurt.at === snap.tick && inBlast({ pos: pt(f.x, f.y), face: f.face }, pt(pl.x, pl.y))) {
          caught.add(pl.id);
          playFist("catch", pl.x - mx, pl.y - my, 0.08);
        }
    }
    if (p.state !== "asleep" && f.state === "asleep") playFist("sleep", dx, dy, f.fired ? FIST_SFX.sleepAfter : 0);
  }
  return caught;
}

/** Play what the offspring did between two ticks, heard from (mx, my), the player's tile. */
export function offspringSounds(prev: GameSnapshot | null, snap: GameSnapshot, mx: number, my: number, me: number) {
  if (!ctx || !prev || prev.tick === snap.tick) return;
  // Dark Harvest: a rival cage charging within earshot hums, from no side in particular (the player isn't told
  // where it is), and stops when its charge does. The fist's charging hum serves; its pack is fetched in time.
  if (snap.harvest) askFistPack();
  const heard = !!snap.players.find((p) => p.id === me)?.hv?.hum, had = !!prev.players.find((p) => p.id === me)?.hv?.hum;
  if (heard && !had) {
    cageHum?.stop();
    cageHum = playFist("charge", 0, 0);
  } else if (!heard && had && cageHum) {
    cageHum.stop(ctx.currentTime + 0.05);
    cageHum = null;
  }
  const byFist = fistSounds(prev, snap, mx, my);
  const was = new Map((prev.power?.eyes ?? []).map((e) => [e.id, e]));
  for (const e of snap.power?.eyes ?? []) {
    const dx = e.x - mx, dy = e.y - my;
    const p = was.get(e.id);
    if (!p) continue;
    if (p.wake > 0 && e.wake === 0) {
      play("wake", dx, dy);
      continue;
    }
    if (e.wake > 0) continue;
    const moved = Math.hypot(e.x - p.x, e.y - p.y);
    if (moved > 1.5) {
      play("hop", dx, dy);
      play("land", dx, dy, OFFSPRING_SFX.landAfter);
    } else if (moved > 0 && snap.tick % OFFSPRING_SFX.stepEvery === 0) play("step", dx, dy);
    if (p.warn === null && e.warn !== null) {
      play("eye-turn", dx, dy);
      if (e.warn === me) play("alert", dx, dy);
    }
    // Its stare goes off as the charge runs out.
    if (p.warn !== null && p.warnLeft > 0 && e.warnLeft === 0 && e.warn !== null) play("gaze", dx, dy);
  }
  // Someone caught by a gaze (the hurt signal names the offspring's power).
  for (const pl of snap.players) {
    if (pl.hurt?.by === "eye" && pl.hurt.at === snap.tick && !byFist.has(pl.id)) play("catch", pl.x - mx, pl.y - my);
  }
}
