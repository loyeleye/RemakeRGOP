// Part 2's air after the wreck (Ladi, 1 Dec: "stop using the creaking sound after run 1"). Run 1 keeps the wreck's air
// (part2-sfx.ts "wreck-air", the creak); everywhere after it has a bed of its own, made here in Web Audio from filtered
// noise, so it costs nothing and ships no file (the open walk adds three sounds from a pack): the camp and the border road, the wayside runs (5 and 6), and the wreck
// city (7 to 9). None of them has a beat or a sound that comes round evenly: a sound that repeats is the emergency.
// The levels are the build's guesses, for Ladi's ear and the gameplay thread's check.

import type { StoryView } from "../engine/protocol.js";
import { RUN1 } from "../engine/run1.js";
import { audioOut } from "./sound.js";

export type BedKind = "road" | "walk" | "dusk" | "city";

export const PART2_BEDS = {
  /** All of them together, and how fast one comes in or goes (s). */
  gain: 0.5,
  fade: 1.2,
  /** The camp and the border road: open night air, a low wind through ruins. `wind`: its level; `low`, `high`: the band it moves in (Hz); `gust`: how far it swells; `sec`: about how long a swell takes. */
  road: { wind: 0.5, low: 180, high: 420, gust: 0.45, sec: 9 },
  /**
   * The open walk after run 4 (Ladi, 31 Dec: "Let's go with Frost under the islands with something far off take 2"): the road's low
   * wind, frost ticking, the islands' hum overhead, and one far call. Sounds from audio/walk.pack.json; `level` is all three over
   * the mix Ladi heard, whose shares are the other three. The beds overlap their own ends by `join` s, so no join is heard; the
   * call starts `callFrom` s into its take (its quiet lead-in is skipped) and waits between `gap[0]` and `gap[1]` s, never evenly.
   */
  walk: { level: 0.7, frost: 0.7, islands: 0.6, call: 0.5, join: 2, callFrom: 3.6, first: [6, 14] as [number, number], gap: [8, 22] as [number, number] },
  /**
   * The afternoon going by at the camp (DAY.lapse; the gameplay thread's recipe, 7 Dec, unheard): air rushing while the cloud's
   * shadows race. Its level, the band it slides up into and back (Hz), how far it gusts and about how long a gust takes (s), and
   * how far the bed under it is turned down meanwhile. It eases in over the first 30% and out over the last 30%.
   */
  rush: { gain: 0.5, low: 420, high: 900, gust: 0.8, sec: 0.5, duck: 0.5 },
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

/** The open walk's three sounds (ElevenLabs; shipped only inside the pack, as their terms ask). Missing: the wind plays alone, and the next walk asks again. */
let walkBufs: Promise<Record<string, AudioBuffer> | null> | null = null;
function walkLoad(c: AudioContext) {
  return (walkBufs ??= fetch("audio/walk.pack.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))))
    .then((b64s) => Promise.all(Object.entries(b64s).map(([n, b]) => c.decodeAudioData(Uint8Array.from(atob(b), (ch) => ch.charCodeAt(0)).buffer).then((buf) => [n, buf] as const))))
    .then((es) => Object.fromEntries(es))
    .catch(() => (walkBufs = null)));
}

/**
 * Which air a Part 2 or 3 room has, and whether run 1's creak is in it. The creak is run 1's alone (Ladi, 1 Dec), so it keys on
 * run 1 itself: the many rooms that borrow run 1's dark (StoryView.run1) never have it unless they are run 1.
 */
export function p2AirOf(st: StoryView): { bed: BedKind | null; creak: boolean } {
  const night = !!st.run1 && !!(st.crossing || st.streetNight || st.house);
  const bed = st.city || st.arrival || st.hub || st.street || night ? "city" : st.wayside ? "dusk" : st.roadwalk ? "walk" : st.border || st.camp || st.beacon ? "road" : null;
  return { bed, creak: !!st.run1 && st.run === RUN1.title };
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
  if (kind === "road" || kind === "walk") wind(B.road);
  if (kind === "walk") {
    const W = B.walk, rnd = ([a, b]: [number, number]) => a + Math.random() * (b - a);
    let dead = false, timer = 0;
    const playing = new Set<AudioBufferSourceNode>();
    // One play of a take from `from` s in, starting at `at`, faded over `fade` s at each end.
    const play = (buf: AudioBuffer, gain: number, at: number, from: number, fade: number) => {
      const s = c.createBufferSource(), g = c.createGain(), end = at + buf.duration - from;
      s.buffer = buf;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(gain, at + fade);
      g.gain.setValueAtTime(gain, end - fade);
      g.gain.linearRampToValueAtTime(0, end);
      s.connect(g).connect(out);
      s.onended = () => (playing.delete(s), g.disconnect());
      playing.add(s);
      s.start(at, from);
      s.stop(end);
      return end;
    };
    void walkLoad(c).then((bufs) => {
      if (!bufs || dead) return;
      const k = W.level / B.gain, t0 = c.currentTime + 0.1;
      const next = { frost: t0, islands: t0, call: t0 + rnd(W.first) };
      const go = () => {
        // Behind (the page was asleep): start again from now, not a pile of missed plays.
        const now = c.currentTime + 0.1, soon = now + 4;
        for (const n of ["frost", "islands"] as const) if (next[n] < soon) next[n] = play(bufs[`walk-${n}`]!, W[n] * k, Math.max(now, next[n]), 0, W.join) - W.join;
        if (next.call < soon) next.call = play(bufs["walk-call"]!, W.call * k, Math.max(now, next.call), W.callFrom, 0.5) + rnd(W.gap);
        timer = window.setTimeout(go, 1000);
      };
      go();
    });
    stops.push(() => ((dead = true), clearTimeout(timer), playing.forEach((s) => s.stop())));
  }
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

// ------------------------------------------------------------------ Part 2's own warnings (no island bell below)

/**
 * A Part 2 bell must sound nothing like the island's or Lumi's (the story thread's music notes, 1 Dec). The city's
 * curfew bell (runs 7 to 9): low, iron, flat; partials that do not line up, about an octave under the great bell; a
 * short dull ring. The road (runs 5 and 6) has no bell tower: its warning is a far swell of hush, and over the last
 * stretch a low muffled frame drum on each stroke. The gameplay thread's brief; the numbers are the build's.
 */
export const PART2_WARN = {
  curfew: { gain: 0.5, hz: 98, partials: [1, 2.32, 3.41, 4.87] as number[], levels: [1, 0.55, 0.3, 0.14] as number[], ring: 1.3, thud: 0.25 },
  swell: { gain: 0.35, hz: 420, sec: 3.2 },
  drum: { gain: 0.6, hz: 62, drop: 0.7, sec: 0.32, skin: 0.12 },
};

/** The curfew bell, once, at `level` (0 to 1: the far warning is quieter than the last stretch's). */
export function p2CurfewBell(level: number) {
  const o = audioOut();
  if (!o) return;
  const c = o.c as AudioContext, B = PART2_WARN.curfew, t = c.currentTime + 0.02, out = c.createGain(), lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  out.gain.value = B.gain * level;
  lp.connect(out).connect(o.o as AudioNode);
  B.partials.forEach((k, i) => {
    const osc = c.createOscillator(), g = c.createGain(), ring = B.ring / (1 + i * 0.7);
    osc.type = "sine";
    osc.frequency.value = B.hz * k;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(B.levels[i] ?? 0.1, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, t + ring);
    osc.connect(g).connect(lp);
    osc.start(t);
    osc.stop(t + ring + 0.05);
  });
  // The clapper's dull knock under it.
  const n = c.createBufferSource(), ng = c.createGain(), nf = c.createBiquadFilter();
  n.buffer = noiseBuf(c);
  nf.type = "lowpass";
  nf.frequency.value = 300;
  ng.gain.setValueAtTime(B.thud * 4, t);
  ng.gain.exponentialRampToValueAtTime(0.0005, t + 0.09);
  n.connect(nf).connect(ng).connect(lp);
  n.start(t, Math.random() * 4, 0.12);
  setTimeout(() => out.disconnect(), (B.ring + 0.5) * 1000);
}

/** The road's warning. `last` false: the far swell of hush, once. True: one beat of the low frame drum. */
export function p2RoadWarn(last: boolean) {
  const o = audioOut();
  if (!o) return;
  const c = o.c as AudioContext, t = c.currentTime + 0.02, out = c.createGain();
  out.connect(o.o as AudioNode);
  if (!last) {
    const S = PART2_WARN.swell, n = c.createBufferSource(), f = c.createBiquadFilter();
    n.buffer = noiseBuf(c);
    n.loop = true;
    n.playbackRate.value = 1.6;
    f.type = "bandpass";
    f.frequency.setValueAtTime(S.hz * 0.7, t);
    f.frequency.linearRampToValueAtTime(S.hz * 1.3, t + S.sec * 0.5);
    f.frequency.linearRampToValueAtTime(S.hz * 0.8, t + S.sec);
    f.Q.value = 1.1;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(S.gain, t + S.sec * 0.45);
    out.gain.linearRampToValueAtTime(0, t + S.sec);
    n.connect(f).connect(out);
    n.start(t, Math.random() * 4);
    n.stop(t + S.sec + 0.1);
    setTimeout(() => out.disconnect(), (S.sec + 0.5) * 1000);
    return;
  }
  const D = PART2_WARN.drum, osc = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
  osc.type = "sine";
  osc.frequency.setValueAtTime(D.hz, t);
  osc.frequency.exponentialRampToValueAtTime(D.hz * D.drop, t + D.sec);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0005, t + D.sec);
  lp.type = "lowpass";
  lp.frequency.value = 220;
  out.gain.value = D.gain;
  osc.connect(g).connect(lp).connect(out);
  // The hand on the skin: a short, soft slap of low noise.
  const n = c.createBufferSource(), ng = c.createGain();
  n.buffer = noiseBuf(c);
  ng.gain.setValueAtTime(D.skin * 4, t);
  ng.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
  n.connect(ng).connect(lp);
  n.start(t, Math.random() * 4, 0.07);
  osc.start(t);
  osc.stop(t + D.sec + 0.05);
  setTimeout(() => out.disconnect(), (D.sec + 0.5) * 1000);
}

/** The afternoon going by (PART2_BEDS.rush): one rush of air `sec` seconds long, the bed turned down under it. */
export function p2Rush(sec: number) {
  const o = audioOut();
  if (!o) return;
  const c = o.c as AudioContext, R = PART2_BEDS.rush, t = c.currentTime + 0.02, a = sec * 0.3;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), out = c.createGain();
  s.buffer = noiseBuf(c);
  s.loop = true;
  f.type = "bandpass";
  f.Q.value = 0.7;
  f.frequency.setValueAtTime(R.low, t);
  f.frequency.linearRampToValueAtTime(R.high, t + a);
  f.frequency.setValueAtTime(R.high, t + sec - a);
  f.frequency.linearRampToValueAtTime(R.low, t + sec);
  g.gain.value = 1 - R.gust / 2;
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(R.gain * PART2_BEDS.gain, t + a);
  out.gain.setValueAtTime(R.gain * PART2_BEDS.gain, t + sec - a);
  out.gain.linearRampToValueAtTime(0, t + sec + 0.4);
  s.connect(f).connect(g).connect(out).connect(o.o as AudioNode);
  const os = swell(c, g.gain, 1, R.gust, R.sec);
  s.start(t, Math.random() * 5);
  s.stop(t + sec + 0.6);
  os.forEach((x) => x.stop(t + sec + 0.6));
  setTimeout(() => out.disconnect(), (sec + 1) * 1000);
  // The bed under it: down, and back as the rush goes (the next p2Bed call sets its level again).
  if (live && live.out.context === c) live.out.gain.setTargetAtTime(PART2_BEDS.gain * R.duck * Math.max(0, lastLevel), t, 0.25);
  setTimeout(() => (lastLevel = -1), Math.max(0, sec - a) * 1000);
}
