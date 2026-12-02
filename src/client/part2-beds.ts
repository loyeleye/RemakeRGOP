// Part 2's air after the wreck (Ladi, 1 Dec: "stop using the creaking sound after run 1"). Run 1 keeps the wreck's air
// (part2-sfx.ts "wreck-air", the creak); everywhere after it has a bed of its own, made here in Web Audio from filtered
// noise, so it costs nothing and ships no file: the camp and the border road, the wayside runs (5 and 6), and the wreck
// city (7 to 9). None of them has a beat or a sound that comes round evenly: a sound that repeats is the emergency.
// The levels are the build's guesses, for Ladi's ear and the gameplay thread's check.

import { audioOut } from "./sound.js";

export type BedKind = "road" | "dusk" | "city";

export const PART2_BEDS = {
  /** All of them together, and how fast one comes in or goes (s). */
  gain: 0.5,
  fade: 1.2,
  /** The camp and the border road: open night air, a low wind through ruins. `wind`: its level; `low`, `high`: the band it moves in (Hz); `gust`: how far it swells; `sec`: about how long a swell takes. */
  road: { wind: 0.5, low: 180, high: 420, gust: 0.45, sec: 9 },
  /** Runs 5 and 6: dusk wind over open ground, and a slow trickle of water. */
  dusk: { wind: 0.4, low: 260, high: 700, gust: 0.5, sec: 7, water: 0.1, waterHz: 3200 },
  /** Runs 7 to 9: a muffled city at night, with no wind. `room`: the low air between walls; `voices`: far voices behind shutters; `knock`: a shutter knocking, now and then, between `every[0]` and `every[1]` seconds apart (never evenly). */
  city: { room: 0.3, roomHz: 140, voices: 0.07, voicesHz: 520, knock: 0.22, every: [11, 27] as [number, number] },
};

interface Live {
  kind: BedKind;
  out: GainNode;
  stop: () => void;
}
let ctx: AudioContext | null = null, noise: AudioBuffer | null = null, live: Live | null = null, lastLevel = -1;

function noiseBuf(c: AudioContext) {
  if (noise && ctx === c) return noise;
  ctx = c;
  // Brownish noise, 6 s, looped: long enough that the loop is not heard as a pattern under the moving filters.
  const b = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  // Fade the two ends, so the loop's join does not click.
  for (let i = 0; i < 2000; i++) (d[i] = d[i]! * (i / 2000)), (d[d.length - 1 - i] = d[d.length - 1 - i]! * (i / 2000));
  return (noise = b);
}

/** A slow, uneven swell: two sines that never line up, from 1 - depth to 1. */
function swell(c: AudioContext, to: AudioParam, base: number, depth: number, sec: number): OscillatorNode[] {
  return [1, 1.618].map((k, i) => {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = 1 / (sec * k);
    g.gain.value = (base * depth) / 2 / (i + 1);
    o.connect(g).connect(to);
    o.start();
    return o;
  });
}

function start(c: AudioContext, dest: AudioNode, kind: BedKind): Live {
  const B = PART2_BEDS, out = c.createGain(), stops: (() => void)[] = [];
  out.gain.value = 0;
  out.connect(dest);
  const src = (rate = 1) => {
    const s = c.createBufferSource();
    s.buffer = noiseBuf(c);
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(0, Math.random() * 5);
    stops.push(() => s.stop());
    return s;
  };
  const wind = (W: { wind: number; low: number; high: number; gust: number; sec: number }) => {
    const f = c.createBiquadFilter(), g = c.createGain();
    f.type = "bandpass";
    f.frequency.value = (W.low + W.high) / 2;
    f.Q.value = 0.6;
    g.gain.value = W.wind * (1 - W.gust / 2);
    src().connect(f).connect(g).connect(out);
    const os = [...swell(c, g.gain, W.wind, W.gust, W.sec), ...swell(c, f.frequency, W.high - W.low, 1, W.sec * 1.37)];
    stops.push(() => os.forEach((o) => o.stop()));
  };
  if (kind === "road") wind(B.road);
  if (kind === "dusk") {
    wind(B.dusk);
    // The trickle: thin, high noise, its level wandering quickly and unevenly.
    const f = c.createBiquadFilter(), g = c.createGain();
    f.type = "bandpass";
    f.frequency.value = B.dusk.waterHz;
    f.Q.value = 1.2;
    g.gain.value = B.dusk.water * 0.6;
    src(1.9).connect(f).connect(g).connect(out);
    const os = [...swell(c, g.gain, B.dusk.water, 0.8, 0.31), ...swell(c, f.frequency, 900, 1, 0.83)];
    stops.push(() => os.forEach((o) => o.stop()));
  }
  if (kind === "city") {
    const C = B.city;
    const lf = c.createBiquadFilter(), lg = c.createGain();
    lf.type = "lowpass";
    lf.frequency.value = C.roomHz;
    lg.gain.value = C.room;
    src(0.7).connect(lf).connect(lg).connect(out);
    // Far voices behind shutters: a murmur with no words, muffled twice over.
    const vf = c.createBiquadFilter(), vf2 = c.createBiquadFilter(), vg = c.createGain();
    vf.type = "bandpass";
    vf.frequency.value = C.voicesHz;
    vf.Q.value = 2.5;
    vf2.type = "lowpass";
    vf2.frequency.value = 900;
    vg.gain.value = C.voices * 0.5;
    src(1.3).connect(vf).connect(vf2).connect(vg).connect(out);
    const os = [...swell(c, vg.gain, C.voices, 1, 0.47), ...swell(c, vg.gain, C.voices, 0.9, 5.3), ...swell(c, vf.frequency, 260, 1, 1.9)];
    stops.push(() => os.forEach((o) => o.stop()));
    // A shutter knock, now and then: a dull wooden thump, never on a beat.
    let timer = 0, dead = false;
    const knock = () => {
      if (dead) return;
      const t = c.currentTime + 0.05, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = "triangle";
      o.frequency.setValueAtTime(150 + Math.random() * 50, t);
      o.frequency.exponentialRampToValueAtTime(70, t + 0.09);
      f.type = "lowpass";
      f.frequency.value = 500;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(C.knock * (0.5 + Math.random() * 0.5), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.22);
      o.connect(f).connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.3);
      timer = window.setTimeout(knock, (C.every[0] + Math.random() * (C.every[1] - C.every[0])) * 1000);
    };
    timer = window.setTimeout(knock, (4 + Math.random() * C.every[0]) * 1000);
    stops.push(() => ((dead = true), clearTimeout(timer)));
  }
  return { kind, out, stop: () => stops.forEach((s) => s()) };
}

/**
 * Which air is on (called each tick while a Part 2 piece plays, and with null when it stops): the bed comes in over
 * `fade`, and the last one goes out as it does. `level`: 0 to 1 of its own level (a held picture's is lower).
 */
export function p2Bed(kind: BedKind | null, level = 1) {
  const o = audioOut();
  if (!o) return;
  const c = o.c as AudioContext, B = PART2_BEDS;
  if (live && (live.kind !== kind || live.out.context !== c)) {
    const old = live;
    live = null;
    lastLevel = -1;
    if (old.out.context === c) old.out.gain.setTargetAtTime(0, c.currentTime, B.fade / 3);
    setTimeout(() => (old.stop(), old.out.disconnect()), B.fade * 1000 + 300);
  }
  if (!kind) return;
  live ??= start(c, o.o as AudioNode, kind);
  if (level !== lastLevel) (lastLevel = level), live.out.gain.setTargetAtTime(B.gain * level, c.currentTime, B.fade / 3);
}
