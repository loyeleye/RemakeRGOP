// The day walk's footsteps (the gameplay thread's samples, 3 Dec; Ladi of the synthesized step: "it just doesnt register
// as steps to me"): ElevenLabs sound effects, shipped only inside music/p2-daywalk-steps.pack.json (base64 .wav by name),
// never as loose files, and never used as a voice reference. Eight grown steps and seven of the boy's; one is picked at
// random for each step, never the same one twice running for the same walker. Until the pack is in, nothing is returned
// and the caller plays the synthesized step.

import { audioOut } from "./sound.js";

export const WALK_STEPS = {
  /** Rook's steps at full (the samples come levelled to -24 dBFS RMS). 1 until Ladi, 3 Dec 12:16 PM: "Can we make the footsteps quieter"; 0.35 is the next step down. */
  // Ladi, 5 Dec: "The footsteps are way too loud in the daywalk after run 5." Down from 0.5; a guess, not measured against the music.
  gain: 0.17,
  /** Each walker: which set, its share of Rook's level, and how fast it is played (higher is lighter). */
  who: { rook: { set: "step", gain: 1, rate: 1 }, her: { set: "step", gain: 0.6, rate: 1.12 }, fen: { set: "boystep", gain: 0.5, rate: 1 } },
  /** How many of each set the pack holds. */
  count: { step: 8, boystep: 7 },
} as const;
export type Walker = keyof typeof WALK_STEPS.who;

let bufs: Promise<Record<string, AudioBuffer>> | null = null, ready: Record<string, AudioBuffer> | null = null;
function load(c: AudioContext) {
  bufs ??= fetch("music/p2-daywalk-steps.pack.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))))
    .then((b64s) => Promise.all(Object.entries(b64s).map(([n, b]) => c.decodeAudioData(Uint8Array.from(atob(b), (ch) => ch.charCodeAt(0)).buffer).then((buf) => [n, buf] as const))))
    .then((es) => (ready = Object.fromEntries(es)))
    .catch(() => {
      // Missing: the walk keeps its synthesized step (and asks again next time).
      bufs = null;
      return {};
    });
  return bufs;
}

const lastOf = new Map<Walker, number>();
/** Which sample next for a walker: any but the one before. */
export function nextStep(who: Walker, count: number, rnd = Math.random): number {
  const was = lastOf.get(who) ?? -1;
  let k = Math.floor(rnd() * (was < 0 ? count : count - 1));
  if (was >= 0 && k >= was) k++;
  k = Math.max(0, Math.min(count - 1, k));
  lastOf.set(who, k);
  return k;
}

/** One step for a walker, panned. False while the pack is not in (the caller plays the synthesized one). */
export function walkStep(who: Walker, pan = 0): boolean {
  const o = audioOut();
  if (!o) return true;
  void load(o.c);
  const W = WALK_STEPS.who[who], buf = ready?.[`p2-dw-${W.set}-${nextStep(who, WALK_STEPS.count[W.set]) + 1}`];
  if (!buf) return false;
  const src = o.c.createBufferSource(), g = o.c.createGain(), p = o.c.createStereoPanner();
  src.buffer = buf;
  src.playbackRate.value = W.rate;
  g.gain.value = WALK_STEPS.gain * W.gain;
  p.pan.value = pan;
  src.connect(g).connect(p).connect(o.o);
  src.start();
  return true;
}
