// The first flashback's sounds under its stills (the gameplay thread's fb0e788, its cue sheet
// docs/lanternfall/part2-flashback-sfx.md): ElevenLabs sound effects Ladi said yes to on 30 Nov, shipped only inside
// music/p2-fb-sfx.pack.json (base64 mp3 by name), never as loose files, and never used as a voice reference.
//
// A bed loops under its picture and goes with it; a one-shot plays once on its picture or on a line. The beds sit at
// about a third of the music's level (the cue sheet; they come levelled to that, so at 1) and dip with it under a
// voiced line. The levels are the build's guesses, for Ladi's ear.

import { SCENE_DUCK } from "./part2-music.js";
import { audioOut } from "./sound.js";

export const FB_SFX = {
  /** The whole pack's level. */
  gain: 1,
  /** Each sound at full. */
  gains: { "hall-cheer": 0.6, "bank-cheer": 0.8, splash: 0.9, "glass-turn": 0.9 } as Record<string, number>,
  /** A bed's fade in and out (s), and how much is skipped at each end of the loop (mp3's padding there makes a gap). */
  fade: 1.2,
  edge: 0.04,
};

export const FB_NAMES = ["splash", "bank-cheer", "bank-bed", "lamps-bed", "edge-bed", "collar", "hall-crowd", "hall-crowd-behind", "hall-hush", "glass-turn", "hall-cheer", "night-bed", "muster-bed"] as const;
export type FbSound = (typeof FB_NAMES)[number];

let bufs: Promise<Partial<Record<FbSound, AudioBuffer>>> | null = null;
function load(c: AudioContext) {
  bufs ??= fetch("music/p2-fb-sfx.pack.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))))
    .then((b64s) =>
      Promise.all(
        FB_NAMES.filter((n) => b64s[`p2-fb-${n}`]).map((n) =>
          c.decodeAudioData(Uint8Array.from(atob(b64s[`p2-fb-${n}`]!), (ch) => ch.charCodeAt(0)).buffer).then((b) => [n, b] as const),
        ),
      ),
    )
    .then((es) => Object.fromEntries(es) as Partial<Record<FbSound, AudioBuffer>>)
    .catch(() => {
      // Missing: the flashback plays without these sounds (and asks again next time).
      bufs = null;
      return {};
    });
  return bufs;
}

let bus: { c: AudioContext; g: GainNode } | null = null;
function out() {
  const o = audioOut();
  if (!o) return null;
  if (!bus || bus.c !== o.c) {
    const g = o.c.createGain();
    g.gain.value = FB_SFX.gain;
    g.connect(o.o);
    bus = { c: o.c, g };
  }
  return bus;
}

/** Ask for the pack before the scene needs it. */
export function fbSfxLoad() {
  const o = audioOut();
  if (o) void load(o.c);
}

/** One sound once, now. */
export function fbOnce(n: FbSound) {
  const b = out();
  if (!b) return;
  void load(b.c).then((all) => {
    const buf = all[n];
    if (!buf) return;
    const src = b.c.createBufferSource(), g = b.c.createGain();
    src.buffer = buf;
    g.gain.value = FB_SFX.gains[n] ?? 1;
    src.connect(g).connect(b.g);
    src.start();
    src.onended = () => (src.disconnect(), g.disconnect());
  });
}

let bed: { n: FbSound; src: AudioBufferSourceNode | null; g: GainNode; gen: number } | null = null;
let bedGen = 0;

/** The bed under the picture now: `n` fading in (the last one fading out), or none. */
export function fbBed(n: FbSound | null) {
  if (bed && bed.n === n) return;
  fbBedOff(FB_SFX.fade);
  const b = out();
  if (!b || !n) return;
  const g = b.c.createGain(), gen = ++bedGen;
  g.gain.value = 0;
  g.connect(b.g);
  const me = (bed = { n, src: null as AudioBufferSourceNode | null, g, gen });
  void load(b.c).then((all) => {
    const buf = all[n];
    if (!buf || bed !== me || me.gen !== gen) return;
    const src = b.c.createBufferSource(), t = b.c.currentTime;
    src.buffer = buf;
    src.loop = true;
    src.loopStart = FB_SFX.edge;
    src.loopEnd = buf.duration - FB_SFX.edge;
    src.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(FB_SFX.gains[n] ?? 1, t + FB_SFX.fade);
    src.start(t, FB_SFX.edge);
    me.src = src;
  });
}

/** The bed out over `sec` seconds (0: dead, at once). */
export function fbBedOff(sec = FB_SFX.fade) {
  bedGen++;
  const s = bed;
  if (!s) return;
  bed = null;
  const t = s.g.context.currentTime;
  s.g.gain.cancelScheduledValues(t);
  s.g.gain.setValueAtTime(sec > 0 ? s.g.gain.value : 0, t);
  if (sec > 0) s.g.gain.linearRampToValueAtTime(0, t + sec);
  try {
    s.src?.stop(t + sec + 0.05);
  } catch {
    /* already stopped */
  }
  setTimeout(() => s.g.disconnect(), sec * 1000 + 300);
}

/** A voiced line: the bed dips with the music (part2-music.ts SCENE_DUCK) for `sec` seconds. */
export function fbDuck(sec: number) {
  const s = bed;
  if (!s) return;
  const t = s.g.context.currentTime, D = SCENE_DUCK, full = FB_SFX.gains[s.n] ?? 1;
  s.g.gain.cancelScheduledValues(t);
  s.g.gain.setValueAtTime(s.g.gain.value, t);
  s.g.gain.linearRampToValueAtTime(full * D.to, t + D.down);
  s.g.gain.setValueAtTime(full * D.to, t + D.down + sec);
  s.g.gain.linearRampToValueAtTime(full, t + D.down + sec + D.up);
}
