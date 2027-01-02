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

import { BLOW_FLIGHT, TICK_MS, blowIn, inBlast, type Blowhole, type GameSnapshot } from "../engine/game.js";
import { blowSamples, type BlowSound } from "./blowholeSfx.js";
import { pt, type Pt } from "../engine/board.js";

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

// Dark Harvest's masks. The Leaper is the offspring and sounds like it (the offspring pack); the fist mask is the
// Thornwood fist (its pack). The needle eye and the cage have their own, in audio/masks.pack.json (ElevenLabs sound
// effects made 2026-12-20, shipped inside the pack as the terms ask).
const MASK_NAMES = ["needle-charge", "needle-fire", "needle-step", "cage-hum", "cage-drop", "cage-step", "mask-on", "mask-off"] as const;
type MaskName = (typeof MASK_NAMES)[number];
let maskBuffers: Partial<Record<MaskName, AudioBuffer>> = {};
let maskAsked = false;
/** Each charging mask's hum, so its gaze, or giving the charge up, can cut it. */
const maskHums = new Map<number, AudioBufferSourceNode>();

function askMaskPack() {
  if (maskAsked || !ctx) return;
  maskAsked = true;
  loadPack("audio/masks.pack.json", MASK_NAMES)
    .then((b) => (maskBuffers = b))
    .catch(() => {
      /* missing: the needle eye and the cage stay silent */
    });
}

// Lighthouse Point's own sounds, in audio/point.pack.json (ElevenLabs sound effects made 2026-12-22, shipped inside
// the pack as the terms ask): the Ferry's bell as it comes in, its payout, a step aboard, a nightshade on you and one
// put out, a mask going under on the drowned road, and the beam passing over.
const POINT_NAMES = ["ferry-bell", "ferry-pay", "ferry-board", "shade-on", "shade-out", "road-dive", "beam-sweep"] as const;
type PointName = (typeof POINT_NAMES)[number];
let pointBuffers: Partial<Record<PointName, AudioBuffer>> = {};
let pointAsked = false;
let shadeHeard = -99;

function askPointPack() {
  if (pointAsked || !ctx) return;
  pointAsked = true;
  loadPack("audio/point.pack.json", POINT_NAMES)
    .then((b) => (pointBuffers = b))
    .catch(() => {
      /* missing: the Ferry and the nightshades stay silent */
    });
}

/** The lighthouse beam passing over the listener (the page knows the map, so it says when). */
export function beamSound() {
  playAt(pointBuffers["beam-sweep"], 0.55, 0, 0);
}

// Bramble Mere's nightshade children, in audio/mere.pack.json (ElevenLabs sound effects made 2027-01-02, shipped inside the
// pack as the terms ask): one put out by a wisp, two ways, and a far laugh as they come to circle the brazier.
const MERE_NAMES = ["kid-fade-1", "kid-fade-2", "kid-laugh", "ice-laugh", "ice-laugh-2", "ice-scream", "ice-break"] as const;
let mereBuffers: Partial<Record<(typeof MERE_NAMES)[number], AudioBuffer>> = {};
let mereAsked = false;

function askMerePack() {
  if (mereAsked || !ctx) return;
  mereAsked = true;
  loadPack("audio/mere.pack.json", MERE_NAMES)
    .then((b) => (mereBuffers = b))
    .catch(() => {
      /* missing: they come and go in silence */
    });
}

let screamed = -Infinity, laughs = 0;
function kidSounds(prev: GameSnapshot, snap: GameSnapshot, mx: number, my: number, me: number) {
  // (Two at once at most: a whole ring going is one sound and its echo, not four on top of each other.)
  snap.kids!.faded.slice(0, 2).forEach(([id, x, y], k) => playAt(mereBuffers[id % 2 ? "kid-fade-1" : "kid-fade-2"], 0.9 - k * 0.3, x / 10 - mx, y / 10 - my, k * 0.22));
  const circling = (s: GameSnapshot) => s.kids?.kids.find((k) => k[3] === 3);
  // Heard everywhere, as it tells everyone that the lake is about to freeze.
  if (circling(snap) && !circling(prev)) playAt(mereBuffers["kid-laugh"], 0.55, 0, 0);
  const now = snap.blocks, was = prev.blocks;
  if (!now) return;
  // Close in your own ear, and nobody else's: they have found you. (Two laughs, turn about.)
  if (now.heard.some((h) => h[0] === me) && !was?.heard.some((h) => h[0] === me)) playAt(mereBuffers[laughs++ % 2 ? "ice-laugh-2" : "ice-laugh"], 0.85, 0, 0);
  // The whole guild hears one of its own taken, wherever they are: loud enough to alarm, but once, however many go together.
  const guild = (id: number) => snap.players.find((p) => p.id === id)?.guild, mine = guild(me);
  if (ctx && now.iced.some(([id]) => guild(id) === mine && !was?.iced.some((i) => i[0] === id)) && ctx.currentTime - screamed > 4) {
    screamed = ctx.currentTime;
    playAt(mereBuffers["ice-scream"], 0.85, 0, 0, 0.15);
  }
  for (const [id, saved] of now.out.slice(0, 2)) {
    const p = snap.players.find((q) => q.id === id);
    if (p) playAt(mereBuffers["ice-break"], saved ? 0.7 : 0.4, p.x - mx, p.y - my);
  }
}

/** Lighthouse Point, between two ticks: the Ferry coming in and paying out, steps on and off it, nightshades, dives. */
function pointSounds(prev: GameSnapshot, snap: GameSnapshot, mx: number, my: number, me: number) {
  const f = snap.harvest?.ferry, was = prev.harvest?.ferry;
  if (!f || !was) return;
  const play = (n: PointName, x: number, y: number, gain = 1) => playAt(pointBuffers[n], gain, x - mx, y - my);
  const mine = snap.players.find((p) => p.id === me);
  if (f.at >= 0 && was.at < 0) play("ferry-bell", f.x, f.y);
  // A payout to my own guild is heard wherever I am; another guild's, from where the Ferry is.
  for (const k of f.paid) mine && k.guild === mine.guild ? playAt(pointBuffers["ferry-pay"], 0.9, 0, 0) : play("ferry-pay", f.x, f.y, 0.7);
  const before = new Map(prev.players.map((p) => [p.id, p]));
  for (const p of snap.players) {
    const o = before.get(p.id);
    if (!o) continue;
    if ((p.hv?.role === "aboard") !== (o.hv?.role === "aboard")) play("ferry-board", f.x, f.y);
    if (p.hv?.dive && !o.hv?.dive) play("road-dive", p.x, p.y);
  }
  // A nightshade on me: its hiss, again every few seconds while it stays.
  if (mine?.hurt?.by === "shade" && mine.hurt.at === snap.tick && snap.tick - shadeHeard >= 5) {
    shadeHeard = snap.tick;
    playAt(pointBuffers["shade-on"], 1, 0, 0);
  }
  // One that was close and is gone: a defender has put it out.
  const still = new Set((snap.standers ?? []).map((s) => s.id));
  for (const s of prev.standers ?? []) if (!still.has(s.id) && Math.hypot(s.x - mx, s.y - my) <= 7) play("shade-out", s.x, s.y);
}

function playMask(n: MaskName, dx: number, dy: number, delay = 0) {
  return playAt(maskBuffers[n], 1, dx, dy, delay);
}

function stopHum(id: number) {
  const h = maskHums.get(id);
  if (h && ctx) h.stop(ctx.currentTime + 0.05);
  maskHums.delete(id);
}

/** What each mask in sight did between two ticks: arriving, steps, a charge starting, a gaze going off, a leap, a dash,
 *  taking the mask off. */
function maskSounds(prev: GameSnapshot, snap: GameSnapshot, mx: number, my: number) {
  // A mask arriving where its landing was marked: air sucked into a vortex, for anyone who could see the mark.
  const marked = new Set((snap.harvest?.marks ?? []).filter((m) => !m.jump).map((m) => `${m.x},${m.y}`));
  for (const m of prev.harvest?.marks ?? [])
    if (!m.jump && m.left <= 1 && !marked.has(`${m.x},${m.y}`)) playMask("mask-on", m.x - mx, m.y - my);
  const was = new Map(prev.players.map((p) => [p.id, p]));
  for (const p of snap.players) {
    const h = p.hv, q = was.get(p.id), o = q?.hv;
    // Put out by a defender: it goes into the light with the sound of a mask coming off.
    if (h?.role === "down" && o?.role === "mask") (stopHum(p.id), playMask("mask-off", p.x - mx, p.y - my));
    if (!h || h.role !== "mask" || !q || !o || o.role !== "mask") {
      if (maskHums.has(p.id)) stopHum(p.id);
      continue;
    }
    const dx = p.x - mx, dy = p.y - my, kind = h.kind ?? "standard";
    const moved = Math.hypot(p.x - q.x, p.y - q.y);
    // Taking the mask off: the vortex unwinds over the five ticks it takes, and stops short if they move.
    if (h.back !== undefined && o.back === undefined) {
      stopHum(p.id);
      const off = playMask("mask-off", dx, dy);
      if (off) maskHums.set(p.id, off);
    } else if (h.back === undefined && o.back !== undefined) stopHum(p.id);
    // A charge begins: the Leaper's eye turns, the fist opens and hums, the needle and the cage hum their own.
    if (h.charge !== undefined && o.charge === undefined) {
      stopHum(p.id);
      if (kind === "standard") play("eye-turn", dx, dy);
      else {
        if (kind === "fist") playFist("open", dx, dy);
        const hum = kind === "fist" ? playFist("charge", dx, dy) : playMask(kind === "needle" ? "needle-charge" : "cage-hum", dx, dy);
        if (hum) maskHums.set(p.id, hum);
      }
    }
    // The gaze goes off (the cage's is its drop, from the gazes list below), or the charge is given up: the hum stops.
    // (A gaze that stays on is "gazed" every tick it is on: only its first tick sounds.)
    if (h.gazed && !o.gazed) {
      stopHum(p.id);
      if (kind === "standard") play("gaze", dx, dy);
      else if (kind === "fist") playFist("blast", dx, dy);
      else if (kind === "needle") playMask("needle-fire", dx, dy);
    } else if (h.charge === undefined && o.charge !== undefined) stopHum(p.id);
    if (h.leapt) (play("hop", dx, dy), play("land", dx, dy, OFFSPRING_SFX.landAfter));
    else if (h.dashed) playFist("reach", dx, dy);
    else if (moved > 0 && moved <= 4.5) {
      // Steps: the Leaper's every other tick as the offspring's are, the needle eye's skitter every tick, the cage's creak
      // every other. The fist floats.
      if (kind === "standard" && snap.tick % OFFSPRING_SFX.stepEvery === 0) play("step", dx, dy);
      else if (kind === "needle") playMask("needle-step", dx, dy);
      else if (kind === "cage" && snap.tick % 2 === 0) playMask("cage-step", dx, dy);
    }
  }
  for (const g of snap.harvest?.gazes ?? []) if (g.kind === "cage") playMask("cage-drop", g.x - mx, g.y - my);
  for (const id of [...maskHums.keys()]) if (!snap.players.some((p) => p.id === id)) stopHum(id);
}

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

const blowBuffers: Partial<Record<BlowSound, AudioBuffer>> = {};
const BLOW_GAINS: Record<BlowSound, number> = { rumble: 0.5, blast: 0.8, land: 0.6 };

function playBlow(n: BlowSound, warn: number, dx: number, dy: number, delay = 0) {
  if (!ctx) return;
  if (!blowBuffers[n]) {
    const samples = blowSamples(n, ctx.sampleRate, (warn * TICK_MS) / 1000);
    (blowBuffers[n] = ctx.createBuffer(1, samples.length, ctx.sampleRate)).copyToChannel(samples, 0);
  }
  playAt(blowBuffers[n], BLOW_GAINS[n], dx, dy, delay);
}

/** Each blowhole's rumble as it starts, its blast, and a landing where it set someone down, heard from (mx, my). */
export function blowholeSounds(prev: GameSnapshot | null, snap: GameSnapshot, mx: number, my: number, holes: readonly Blowhole[], every: number, warn: number) {
  if (!ctx || !prev || prev.tick === snap.tick) return;
  for (const h of holes) {
    const left = blowIn(snap.tick, every, h.phase), dx = h.pos.x - mx, dy = h.pos.y - my;
    if (left === warn) playBlow("rumble", warn, dx, dy);
    if (left !== 0) continue;
    playBlow("blast", warn, dx, dy);
    // Anyone who has just left the ground from this mouth comes down at the end of the flight.
    const thrown = snap.players.some((p) => p.fly?.[0] === 0 && Math.max(Math.abs(p.px - h.pos.x), Math.abs(p.py - h.pos.y)) <= 1);
    if (thrown) playBlow("land", warn, h.to.x - mx, h.to.y - my, (BLOW_FLIGHT * TICK_MS) / 1000);
  }
}

/** Play what the offspring did between two ticks, heard from (mx, my), the player's tile. */
export function offspringSounds(prev: GameSnapshot | null, snap: GameSnapshot, mx: number, my: number, me: number) {
  if (!ctx || !prev || prev.tick === snap.tick) return;
  // Dark Harvest: the masks' own sounds; and a rival cage charging within earshot hums, from no side in particular
  // (the player isn't told where it is), and stops when its charge does.
  if (snap.harvest) (askFistPack(), askMaskPack(), maskSounds(prev, snap, mx, my));
  if (snap.kids) (askMerePack(), kidSounds(prev, snap, mx, my, me));
  if (snap.harvest?.ferry) (askPointPack(), pointSounds(prev, snap, mx, my, me));
  const heard = !!snap.players.find((p) => p.id === me)?.hv?.hum, had = !!prev.players.find((p) => p.id === me)?.hv?.hum;
  if (heard && !had) {
    cageHum?.stop();
    // From no side and a little off: you know it is near, not where. Its own hum, as its charge.
    cageHum = playMask("cage-hum", 0, OFFSPRING_SFX.near + 2);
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

// Cascade Falls' own sounds, in audio/sluice.pack.json (ElevenLabs sound effects made 2026-12-23, shipped inside the
// pack as the terms ask): the wheel spun round and the door dropping, and the water coming down the other channel.
const SLUICE_NAMES = ["wheel-turn", "water-rush"] as const;
let sluiceBuffers: Partial<Record<(typeof SLUICE_NAMES)[number], AudioBuffer>> = {};
let sluiceAsked = false;

/**
 * Sluice wheels turned since the last tick: the wheel is heard from where it stands (`wheels`), and the water from
 * halfway down to the fire. The rush is never lost altogether, however far off, since it changes where you can walk.
 */
export function sluiceSounds(prev: GameSnapshot | null, snap: GameSnapshot, wheels: Pt[], fire: Pt, mx: number, my: number) {
  if (!ctx || !snap.sluice) return;
  if (!sluiceAsked) {
    sluiceAsked = true;
    loadPack("audio/sluice.pack.json", SLUICE_NAMES)
      .then((b) => (sluiceBuffers = b))
      .catch(() => {
        /* missing: the gates stay silent */
      });
  }
  if (!prev?.sluice) return;
  snap.sluice.forEach(([open], end) => {
    if (open === prev.sluice![end]?.[0]) return;
    const w = wheels[end]!;
    playAt(sluiceBuffers["wheel-turn"], 0.8, w.x - mx, w.y - my);
    const dx = (w.x + fire.x) / 2 - mx, dy = (w.y + fire.y) / 2 - my, by = Math.min(1, 13 / (Math.hypot(dx, dy) || 1));
    playAt(sluiceBuffers["water-rush"], 0.9, dx * by, dy * by, 0.15);
  });
}

/** One struck stone: a soft low bell, two partials over the note. */
function chime(freq: number, gain: number, delay: number, ring: number) {
  if (!ctx || !bus) return;
  const t = ctx.currentTime + delay;
  for (const [mul, vol, len] of [[1, 1, 1], [2.76, 0.28, 0.45], [5.4, 0.1, 0.2]] as const) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq * mul;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain * vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring * len);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + ring * len + 0.05);
  }
}

/** The lit circle's notes, one a stone, climbing (A minor pentatonic). Made in code: stand-ins until its own sounds are. */
const STONE_NOTES = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];

/** The lit circle, between two ticks: a note as each stone lights, and a run of all eight as the rush begins. */
export function circleSounds(prev: GameSnapshot | null, snap: GameSnapshot) {
  const a = prev?.circle, b = snap.circle;
  if (!a || !b) return;
  if (b.rush && !a.rush) STONE_NOTES.forEach((f, i) => chime(f, 0.2, i * 0.055, 1.6));
  else for (let k = a.lit; k < b.lit; k++) chime(STONE_NOTES[k]!, 0.22, (k - a.lit) * 0.12, 1.3);
}
