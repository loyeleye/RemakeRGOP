// Part 2's crew music: Ladi's Mureka takes as the gameplay thread cut them (gameplay/audio/part2/README.md;
// Ladi, 27 Nov 3:07 PM "All start on a phrase. No words." and 3:08 PM "Both yard tunes are fine. Let's go
// with A."). Mureka's terms for selling are not confirmed (CREDITS.md). One beat is one tick at 100 a
// minute; a bar is 2.4 s.
//
// The camp walk: no tune (Ladi, 30 Nov 12:48 PM: the yard tune came in too early, he is still suspicious of them; the
// story thread's cueing: its first sound in Part 2 is the second night). The low note (a C under a tune in D) alone,
// and on a tap that doesn't add up it comes up for two beats.
// Run 2: the work song thin, middle and full, moving on at a 4-bar line as the brazier fills; at full its
// last phrase with the cheer. The levels and the switch points are the build's and the gameplay thread's
// guesses, for Ladi's ear.

import type { StoryView } from "../engine/protocol.js";
import { audioOut } from "./sound.js";

type Camp = NonNullable<StoryView["camp"]>;
type Run2 = NonNullable<StoryView["run2"]>;

export const PART2_MUSIC = {
  camp: { tune: 0.5, low: 0.06, lowUp: 0.35, beats: 2, beatSec: 0.6, heldLow: 0.05 },
  /** Run 2's loops, and the bank each starts at (the gameplay thread's picks): -2 at 5, -3 at 11. */
  run2: { gain: 0.55, at: [0, 5, 11], lineSec: 9.6, endGain: 0.6 },
};

const FILES = ["p2-camp.mp3", "p2-low-note.wav", "p2-run2-1.mp3", "p2-run2-2.mp3", "p2-run2-3.mp3", "p2-run2-end.mp3"] as const;
type File = (typeof FILES)[number];

const bufs = new Map<File, AudioBuffer>();
const asked = new Set<File>();
function want(c: AudioContext, f: File) {
  if (asked.has(f)) return bufs.get(f) ?? null;
  asked.add(f);
  fetch(`music/${f}`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((a) => c.decodeAudioData(a))
    .then((b) => bufs.set(f, b))
    .catch(() => {
      /* missing: that part plays without it */
    });
  return null;
}

interface Voice {
  src: AudioBufferSourceNode;
  g: GainNode;
  t0: number;
  f: File;
}

function start(c: AudioContext, bus: GainNode, f: File, gain: number, loop: boolean, at = c.currentTime): Voice | null {
  const b = bufs.get(f);
  if (!b) return null;
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = b;
  src.loop = loop;
  g.gain.value = gain;
  src.connect(g).connect(bus);
  src.start(at);
  src.onended = () => (src.disconnect(), g.disconnect());
  return { src, g, t0: at, f };
}

function stop(c: AudioContext, v: Voice | null, fade = 0.4, at = c.currentTime) {
  if (!v) return;
  v.g.gain.setTargetAtTime(0, at, fade / 3);
  try {
    v.src.stop(at + fade);
  } catch {
    /* already stopped */
  }
}

class Player {
  bus: GainNode;
  voices: Voice[] = [];
  constructor(
    public c: AudioContext,
    out: GainNode,
  ) {
    this.bus = c.createGain();
    this.bus.connect(out);
  }
  silence(fade = 0.6) {
    for (const v of this.voices) stop(this.c, v, fade);
    this.voices = [];
    const bus = this.bus;
    setTimeout(() => bus.disconnect(), fade * 1000 + 3000);
  }
}

// ------------------------------------------------------------------ the camp walk

let camp: (Player & { low?: Voice | null; wrong?: number }) | null = null;

/** Each tick of the camp walk: the low note; a tap that doesn't add up brings it up. With no walk, it fades. */
export function campMusic(c: Camp | undefined) {
  const o = audioOut();
  if (!c || !o) {
    camp?.silence();
    camp = null;
    return;
  }
  const M = PART2_MUSIC.camp;
  const low = want(o.c, "p2-low-note.wav");
  if (!low) return;
  camp ??= new Player(o.c, o.o);
  if (!camp.low) {
    camp.low = start(o.c, camp.bus, "p2-low-note.wav", M.low, true);
    camp.voices = camp.low ? [camp.low] : [];
    camp.wrong = c.wrong;
  }
  if (c.wrong !== undefined && c.wrong !== camp.wrong) {
    camp.wrong = c.wrong;
    const a = o.c.currentTime, hold = M.beats * M.beatSec;
    camp.low?.g.gain.setTargetAtTime(M.lowUp, a, 0.05);
    camp.low?.g.gain.setTargetAtTime(M.low, a + hold, 0.25);
  }
}

// ------------------------------------------------------------------ the low note under held pictures

let heldLowP: (Player & { low?: Voice | null }) | null = null;
let heldLowGen = 0;
/** Under the first night's pictures (1-2a), with no tune: the low note very quiet; or faded out. */
export function heldLow(on: boolean, tries = 12, gen = ++heldLowGen) {
  const o = audioOut();
  if (gen !== heldLowGen) return;
  const again = () => tries > 0 && setTimeout(() => heldLow(true, tries - 1, gen), 400);
  if (!on || !o) {
    heldLowP?.silence(1);
    heldLowP = null;
    if (on) again();
    return;
  }
  if (!want(o.c, "p2-low-note.wav")) return void again();
  if (heldLowP) return;
  heldLowP = new Player(o.c, o.o);
  heldLowP.low = start(o.c, heldLowP.bus, "p2-low-note.wav", 0, true);
  heldLowP.low?.g.gain.setTargetAtTime(PART2_MUSIC.camp.heldLow, o.c.currentTime, 0.4);
  heldLowP.voices = heldLowP.low ? [heldLowP.low] : [];
}

// ------------------------------------------------------------------ run 2

let run2: (Player & { loop?: Voice | null; part?: number; next?: number; ended?: boolean }) | null = null;

/** Each tick of run 2: the work song, a fuller loop at each step from the next 4-bar line; at full its last phrase. With no run, it fades. */
export function run2Music(r: Run2 | undefined) {
  const o = audioOut();
  // The walk in before the run (RUN2.walkIn): the work has not begun, so no work song yet.
  if (!r || r.scene?.in || !o) {
    run2?.silence(0.3);
    run2 = null;
    return;
  }
  const M = PART2_MUSIC.run2, files: File[] = ["p2-run2-1.mp3", "p2-run2-2.mp3", "p2-run2-3.mp3"];
  const ready = [...files, "p2-run2-end.mp3" as File].map((f) => want(o.c, f)).every(Boolean);
  if (!ready) return;
  run2 ??= new Player(o.c, o.o);
  const p = run2, c = o.c;
  if (r.end) {
    if (!p.ended) {
      p.ended = true;
      stop(c, p.loop ?? null, 0.05);
      const e = start(c, p.bus, "p2-run2-end.mp3", M.endGain, false);
      p.voices = e ? [e] : [];
      p.loop = null;
    }
    return;
  }
  const part = M.at.filter((b) => r.filled >= b).length - 1;
  if (!p.loop) {
    p.part = part;
    p.loop = start(c, p.bus, files[part]!, M.gain, true);
    p.voices = p.loop ? [p.loop] : [];
    return;
  }
  // A fuller loop: from its top, at the current one's next 4-bar line.
  if (part > (p.part ?? 0) && p.next === undefined) {
    const into = (c.currentTime - p.loop.t0) % M.lineSec, at = c.currentTime + (M.lineSec - into);
    p.next = part;
    stop(c, p.loop, 0.02, at);
    const nv = start(c, p.bus, files[part]!, M.gain, true, at);
    p.loop = nv;
    p.voices = nv ? [nv] : [];
    p.part = part;
    setTimeout(() => run2 === p && (p.next = undefined), (at - c.currentTime) * 1000);
  }
}

// ------------------------------------------------------------------ under the held pictures

/**
 * A tune under a scene of pictures: the first night's wary loop (no tune in it; the gameplay thread's, Ladi's yes 30 Nov 1:00 PM)
 * rising in on 1e and carried unbroken through 1-2a and the camp walk, going out over 1-2e's first picture as the crew's tune
 * comes in; the crew's tune first heard at 1-2e, rising in over its first picture (the story
 * thread's cueing under Ladi's ruling, 30 Nov: nowhere before the second night), and 1-2c (going down over its first picture); the flashback's three passages from Ladi's harp take (the story thread's
 * plan, approved by Ladi 30 Nov): fbA under f1, fbTrial under the trial until the bell, fbB under f1b, cut dead on "Here!". A piece that wants the tune already playing takes it over where it is; any piece that doesn't lets it fade.
 */
export const SCENE_TUNES = { wary: "p2-night1-wary.mp3", camp: "p2-camp.mp3", fbA: "p2-fb-a.mp3", fbTrial: "p2-fb-trial.mp3", fbB: "p2-fb-b.mp3" } as const;
export type SceneTune = keyof typeof SCENE_TUNES;
/** Levels and fades (the build's picks for Ladi's ear): the flashback's passages come already levelled. */
export const SCENE_MUSIC = { wary: 0.4, camp: PART2_MUSIC.camp.tune, fbA: 0.9, fbTrial: 0.9, fbB: 0.9, riseFrom: 0.08, release: 0.8 };

const sceneBufs = new Map<string, Promise<AudioBuffer>>();
function loadTune(c: AudioContext, f: string) {
  let p = sceneBufs.get(f);
  if (!p) {
    p = fetch(`music/${f}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((a) => c.decodeAudioData(a));
    p.catch(() => sceneBufs.delete(f));
    sceneBufs.set(f, p);
  }
  return p;
}

let scene: { tune: SceneTune; src: AudioBufferSourceNode | null; g: GainNode; c: AudioContext; gen: number; gain: number; steadyAt: number; extra: AudioBufferSourceNode[] } | null = null;
let sceneGen = 0;

/**
 * Play `tune` under a scene (round again at its end with `loop`): at `gain`, from `from` seconds in, or rising from quiet to `gain` over `rise` seconds. If the
 * same tune is already playing (the last piece's), it carries on and only its level moves.
 */
/**
 * The boy's hum over the crew's tune at the second night's fire (Ladi, 5 Dec, "Hum in Part 1 and at the fire"; the
 * gameplay thread's line and timing): it starts `at` seconds into each pass of the tune (bar 9, then bar 29: the only
 * starts that fit its chords), at `gain` of the tune's own level (the build's guess from the gameplay thread's "about
 * 3 dB under the tune"; nobody has heard it in the game). It goes through the tune's gain, so it rises, dips and goes out with it.
 */
export const SCENE_HUM = { file: "p2-fen-hum.mp3", at: [19.208, 67.208], gain: 0.7, passes: 3 };

export function sceneMusic(tune: SceneTune, o: { gain?: number; from?: number; rise?: number; loop?: boolean; sync?: boolean; xfade?: number; hum?: boolean } = {}, tries = 12, askedMs = performance.now()) {
  const out = audioOut();
  // Sound not started yet (a page opened straight onto a scene): try again shortly, unless something else has asked since.
  if (!out) {
    const g0 = ++sceneGen;
    if (tries > 0) setTimeout(() => sceneGen === g0 && sceneMusic(tune, o, tries - 1, askedMs), 400);
    return;
  }
  const c = out.c, gain = o.gain ?? SCENE_MUSIC[tune], gen = ++sceneGen;
  if (scene && scene.tune === tune) {
    scene.gen = gen;
    scene.gain = gain;
    scene.steadyAt = c.currentTime + (o.rise ?? 1);
    scene.g.gain.cancelScheduledValues(c.currentTime);
    scene.g.gain.setValueAtTime(scene.g.gain.value, c.currentTime);
    scene.g.gain.linearRampToValueAtTime(gain, c.currentTime + (o.rise ?? 1));
    return;
  }
  // The last tune goes over `xfade` seconds (the wary loop out as the crew's tune comes in, 1-2e).
  sceneStop(o.xfade ?? 0.6);
  const g = c.createGain();
  g.gain.value = 0;
  g.connect(out.o);
  const s = (scene = { tune, src: null as AudioBufferSourceNode | null, g, c, gen, gain, steadyAt: c.currentTime + (o.rise ?? 0.8), extra: [] as AudioBufferSourceNode[] });
  loadTune(c, SCENE_TUNES[tune])
    .then((b) => {
      if (scene !== s || s.gen !== gen) return;
      const src = c.createBufferSource();
      src.buffer = b;
      // The crew's tune and the trial's placeholder loop go round; the flashback's passages play once unless asked to.
      src.loop = tune === "camp" || tune === "fbTrial" || tune === "wary" || !!o.loop;
      // The wary loop's mp3 has a short gap at each edge (its README): loop inside it.
      if (tune === "wary") (src.loopStart = 0.05), (src.loopEnd = b.duration - 0.05);
      src.connect(g);
      const t = c.currentTime;
      g.gain.setValueAtTime(o.rise ? SCENE_MUSIC.riseFrom * gain : 0, t);
      g.gain.linearRampToValueAtTime(gain, t + (o.rise ?? 0.8));
      // `sync`: a tune timed to the scene starts as far in as it came late (fetching it), so its beats stay on their lines.
      src.start(t, Math.min((o.from ?? 0) + (o.sync ? (performance.now() - askedMs) / 1000 : 0), Math.max(0, b.duration - 1)));
      src.onended = () => (src.disconnect(), scene === s && (scene = null));
      s.src = src;
      if (!o.hum) return;
      const off = Math.min((o.from ?? 0) + (o.sync ? (performance.now() - askedMs) / 1000 : 0), Math.max(0, b.duration - 1));
      void loadTune(c, SCENE_HUM.file)
        .then((h) => {
          if (scene !== s) return;
          const hg = c.createGain();
          hg.gain.value = SCENE_HUM.gain;
          hg.connect(g);
          for (let k = 0; k < SCENE_HUM.passes; k++)
            for (const at of SCENE_HUM.at) {
              const when = t + k * b.duration + at - off;
              if (when <= c.currentTime + 0.05) continue;
              const hs = c.createBufferSource();
              hs.buffer = h;
              hs.connect(hg);
              hs.start(when);
              s.extra.push(hs);
            }
        })
        .catch(() => {
          /* missing: the tune plays without the hum */
        });
    })
    .catch(() => {
      /* missing: the scene plays without it */
    });
}

/** Fetch a scene's tune now, so it is ready when its scene asks for it. */
export function scenePreload(tune: SceneTune) {
  const out = audioOut();
  if (out) void loadTune(out.c, SCENE_TUNES[tune]).catch(() => {});
}

/** A voiced line over the scene: the tune dips under it for `sec` seconds, then comes back (not while it is still rising in). */
export const SCENE_DUCK = { to: 0.4, down: 0.2, up: 0.6 };
export function sceneDuck(sec: number) {
  sceneDuckTo(SCENE_DUCK.to, sec);
}
/** The tune down to `to` of its level for `sec` seconds, then back. */
export function sceneDuckTo(to: number, sec: number) {
  const s = scene;
  if (!s || s.c.currentTime < s.steadyAt) return;
  const t = s.c.currentTime, D = SCENE_DUCK;
  s.g.gain.cancelScheduledValues(t);
  s.g.gain.setValueAtTime(s.g.gain.value, t);
  s.g.gain.linearRampToValueAtTime(s.gain * to, t + D.down);
  s.g.gain.setValueAtTime(s.gain * to, t + D.down + sec);
  s.g.gain.linearRampToValueAtTime(s.gain, t + D.down + sec + D.up);
}

/**
 * Solenne's entrance prototypes (the gameplay thread's cue, 2 Dec; its numbers are guesses nobody has heard): run 2's
 * tune down to a third under her footsteps and held there, or back up. `bus` is any other gain to take with it.
 */
export const ENTRANCE_DUCK = { to: 1 / 3, down: 1.2, up: 0.6 };
export function entranceDuck(on: boolean, ...more: { g: GainNode; level: number }[]) {
  const D = ENTRANCE_DUCK;
  for (const { g, level } of [...(run2 ? [{ g: run2.bus, level: 1 }] : []), ...more]) {
    const t = g.context.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(level * (on ? D.to : 1), t + (on ? D.down : D.up));
  }
}

/** The scene's tune to `k` of its level over `sec` seconds, and held there (the teaser after the end: the tune thins as the camp's lamps go out). */
export function sceneLevel(k: number, sec = 0.5) {
  const s = scene;
  if (!s) return;
  const t = s.c.currentTime;
  s.g.gain.cancelScheduledValues(t);
  s.g.gain.setValueAtTime(s.g.gain.value, t);
  s.g.gain.linearRampToValueAtTime(s.gain * Math.max(0, k), t + sec);
}

/** Fade the scene's tune out over `sec` seconds, now. */
export function sceneStop(sec = 0.6) {
  sceneGen++;
  const s = scene;
  if (!s) return;
  scene = null;
  const t = s.c.currentTime;
  s.g.gain.cancelScheduledValues(t);
  s.g.gain.setValueAtTime(s.g.gain.value, t);
  s.g.gain.linearRampToValueAtTime(0, t + sec);
  for (const src of [s.src, ...s.extra])
    try {
      src?.stop(t + sec + 0.05);
    } catch {
      /* already stopped */
    }
  setTimeout(() => s.g.disconnect(), sec * 1000 + 300);
}

/** A new piece opens: the tune fades unless the piece takes it over at once (sceneMusic with the same tune). */
export function sceneRelease() {
  sceneGen++;
  const s = scene;
  if (!s) return;
  const gen = s.gen;
  setTimeout(() => scene === s && s.gen === gen && sceneStop(SCENE_MUSIC.release), 250);
}

// ------------------------------------------------------------------ the runs' own music (the border run, runs 5 to 9)

/**
 * Slots for the gameplay thread's tracks (Ladi's Mureka renders from its prompts, 1 Dec; no files yet): one loop under
 * each run, silent while its file is missing. `gain`: each one's level. Run 6's goes out when
 * the offspring is heard (the fight's knocks take over). Runs 7 to 9 dip to `bellDuck` of their level under the curfew
 * bell's last stretch. The border run's is one file: its level goes up a step at each stage of the work song, from
 * `borderFrom` of its level to all of it. The day walk has three (the gameplay thread's mureka-daywalk.md, 3 Dec): the road
 * for stretches 1 and 2, the hamlet for 3 and dusk for 4, which goes out at the sign and comes back low after.
 */
export const RUN_TUNES = { border: "p2-border.mp3", run5: "p2-run5.mp3", run6: "p2-run6.mp3", run7: "p2-run7.mp3", run8: "p2-run8.mp3", run9: "p2-run9.mp3", dwRoad: "p2-daywalk-road.mp3", dwHamlet: "p2-daywalk-hamlet.mp3", dwDusk: "p2-daywalk-dusk.mp3", arrival: "p2-city-arrival.mp3" } as const;
export type RunTune = keyof typeof RUN_TUNES;
export const RUN_MUSIC = { gain: { border: 0.5, run5: 0.5, run6: 0.5, run7: 0.5, run8: 0.5, run9: 0.5, dwRoad: 0.45, dwHamlet: 0.45, dwDusk: 0.45, arrival: 0.45 } as Record<RunTune, number>, in: 1.5, follow: 0.5, bellDuck: 0.35, borderFrom: 0.5, borderStages: 3 };

/** A walk whose tune is one of RUN_TUNES (the day walk, the arrival at the city): the story's default music (the Kindling) stays out of it. */
export const hasOwnTune = (st: Pick<StoryView, "daywalk" | "arrival">) => !!(st.daywalk || st.arrival);

let runTune: { key: RunTune; g: GainNode; src: AudioBufferSourceNode | null; c: AudioContext } | null = null;
const runMissing = new Set<string>();

/**
 * Each tick of a run with a slot: `key` is its tune and `level` 0 to 1 of its own gain (the dips and steps above).
 * `key` null, or `dead` (the run is won or lost): it stops at once, with no fade. `follow`: seconds its level takes to get there.
 */
export function runMusic(key: RunTune | null, level = 1, dead = false, follow = RUN_MUSIC.follow) {
  const out = audioOut();
  if (runTune && (runTune.key !== key || dead || !out || runTune.c !== out.c)) {
    const old = runTune;
    runTune = null;
    try {
      old.g.gain.cancelScheduledValues(old.c.currentTime);
      old.g.gain.setValueAtTime(0, old.c.currentTime);
      old.src?.stop();
    } catch {
      /* already stopped */
    }
    old.g.disconnect();
  }
  if (!key || dead || !out || runMissing.has(key)) return;
  const c = out.c, want = RUN_MUSIC.gain[key] * Math.max(0, Math.min(1, level));
  if (runTune) return void runTune.g.gain.setTargetAtTime(want, c.currentTime, follow / 3);
  const g = c.createGain();
  g.gain.value = 0;
  g.connect(out.o);
  const t = (runTune = { key, g, src: null as AudioBufferSourceNode | null, c });
  loadTune(c, RUN_TUNES[key])
    .then((b) => {
      if (runTune !== t) return;
      const src = c.createBufferSource();
      src.buffer = b;
      src.loop = true;
      src.connect(g);
      g.gain.setTargetAtTime(want, c.currentTime, RUN_MUSIC.in / 3);
      src.start();
      t.src = src;
    })
    .catch(() => {
      // No file yet: the run plays without it, and it is not asked for again this sitting.
      runMissing.add(key);
      if (runTune === t) (runTune = null), g.disconnect();
    });
}
