// Music: the home theme on the splash (audio/music-home.mp3), the lobby's between rounds
// (music-lobby.mp3), and one looping track per shrine (music-<shrine id>.mp3) from the countdown to
// the end of a round, crossfading about a second at each switch, under the sound effects (Mureka,
// Ladi's Gold plan). Only the track needed now is fetched. Looped with WebAudio so the seam has no gap; it starts after
// the first tap or key (browsers keep audio off until then). The ♪ button (or M) mutes it, and
// that choice is remembered. Behind a Dark Harvest mask it is heard muffled, as if through the mask.
// A track can play an opening once and then loop from a point inside it (LOOP_FROM). A shrine can also have a
// second, faster track for action (music-<id>-chase.mp3, see CHASE): it starts from its beginning the first time
// setIntense calls for it, runs on beside the main track from then (silent when not called for), and the game
// fades between the two.

export const MUSIC = {
  /** Level under the effects (the tracks are levelled to about -16 dB RMS). */
  gain: 0.35,
  /** Fade in and out (s). */
  fadeIn: 1,
  fadeOut: 1,
  /** Behind a mask: the music through a low-pass at this frequency (Hz), this much quieter, eased over `muffleIn` s. */
  muffleHz: 650,
  muffleGain: 0.7,
  muffleIn: 0.6,
  /** Into the chase track and back out of it (s). */
  toChase: 2,
  toCalm: 4,
};

const MUTE_KEY = "lanternfall.music.muted";

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let lowpass: BiquadFilterNode | null = null;
let muffled = false;
let muted = localStorage.getItem(MUTE_KEY) === "1";
let want: string | null = null;
let playing: { id: string; src: AudioBufferSourceNode; g: GainNode; calm: GainNode; chase?: { src: AudioBufferSourceNode; g: GainNode; begun: boolean } } | null = null;
let intense = false;
const cache = new Map<string, Promise<AudioBuffer>>();

/** Shrines without their own track yet borrow one that suits them. */
const STAND_IN: Record<string, string> = {
  // The redesign keeps the old map's track, which was written for a moonlit forest.
  "night-wood": "night-glade",
  "bastion-star": "old-bastion",
  // The new small maps keep the old ones' tracks.
  "blossom-lawn": "blossom-garden",
  "fairy-glade": "fairy-ring",
  "misty-moor": "misty-stones",
  "tidepool-tide": "tidepool-steps",
  "bramble-mere": "night-glade",
  "sundial-observatory": "sundial-court",
  "glacier-floe": "glacier",
  "castle-keep": "castle-rise",
  "crystal-geode": "crystal-spire",
};
/** Tracks that play an opening once and then loop from this point (s) to their end. */
const LOOP_FROM: Record<string, number> = {
  // Harvest Cross: Midnight Lantern Chase (Noiz), its first 66 s, then a 69 s loop.
  "dark-harvest": 66.27,
  // Lighthouse Point: a Mureka placeholder (Ladi, 22 Dec), its first 35 s, then a 104.5 s loop.
  "lighthouse-point": 35.08,
};
/** Shrines with a faster track for action, and where in it the loop starts (s). */
const CHASE: Record<string, number> = {
  // Harvest Cross: the first battle take (Noiz), its loudest 2 minutes as one loop.
  "dark-harvest": 0,
  // Lighthouse Point: a Mureka chase take (Ladi, 22 Dec), cut to one 80 s loop.
  "lighthouse-point": 0,
};

function buffer(id: string) {
  id = STAND_IN[id] ?? id;
  let p = cache.get(id);
  if (!p) {
    p = fetch(`audio/music-${id}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ctx!.decodeAudioData(b));
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

function stop() {
  if (!playing || !ctx) return;
  const { src, g, chase } = playing;
  const t = ctx.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(0, t + MUSIC.fadeOut);
  src.stop(t + MUSIC.fadeOut + 0.05);
  if (chase?.begun) chase.src.stop(t + MUSIC.fadeOut + 0.05);
  playing = null;
}

function sync() {
  if (!ctx || !bus) return;
  const id = muted ? null : want;
  if (playing?.id === id) return;
  stop();
  if (!id) return;
  buffer(id)
    .then((b) => {
      if (!ctx || !bus || (muted ? null : want) !== id || playing) return;
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.loop = true;
      if (LOOP_FROM[id] !== undefined) {
        src.loopStart = Math.min(LOOP_FROM[id]!, b.duration - 1);
        src.loopEnd = b.duration;
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(1, ctx.currentTime + MUSIC.fadeIn);
      const calm = ctx.createGain();
      calm.gain.value = 1;
      src.connect(calm).connect(g).connect(bus);
      src.start();
      const now = { id, src, g, calm } as NonNullable<typeof playing>;
      playing = now;
      if (CHASE[id] !== undefined) startChase(now);
    })
    .catch(() => {
      /* missing track: the round plays without music */
    });
}

/** Ready the shrine's chase track beside its calm one; it starts from its beginning when setIntense first calls for it. */
function startChase(now: NonNullable<typeof playing>) {
  buffer(`${now.id}-chase`)
    .then((b) => {
      if (!ctx || playing !== now) return;
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.loop = true;
      src.loopStart = Math.min(CHASE[now.id] ?? 0, b.duration - 1);
      src.loopEnd = b.duration;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(g).connect(now.g);
      now.chase = { src, g, begun: false };
      applyIntense(0.5);
    })
    .catch(() => {
      /* missing: the calm track plays on its own */
    });
}

function applyIntense(secs: number) {
  if (!ctx || !playing?.chase) return;
  const t = ctx.currentTime;
  if (intense && !playing.chase.begun) {
    playing.chase.begun = true;
    playing.chase.src.start(t);
  }
  // Each eases toward its level, the one rising as the other falls.
  for (const [p, v] of [[playing.calm.gain, intense ? 0 : 1], [playing.chase.g.gain, intense ? 1 : 0]] as const) {
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.setTargetAtTime(v, t, secs / 3);
  }
}

/** Fade to the shrine's chase track while there is action near the player, and back to the calm one after. */
export function setIntense(on: boolean) {
  if (on === intense) return;
  intense = on;
  applyIntense(on ? MUSIC.toChase : MUSIC.toCalm);
}

/** Start audio after the first tap or key; wire the mute button. */
export function armMusic(buttons: HTMLButtonElement[]) {
  const go = () => {
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      bus.gain.value = MUSIC.gain;
      lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.Q.value = 0.5;
      lowpass.frequency.value = 20000;
      bus.connect(lowpass).connect(ctx.destination);
      applyMuffle(0);
    }
    void ctx.resume();
    sync();
  };
  window.addEventListener("pointerdown", go, { passive: true });
  window.addEventListener("keydown", go);
  const show = () => {
    for (const button of buttons) {
      button.textContent = muted ? "♪̸" : "♪";
      button.setAttribute("aria-pressed", String(!muted));
      button.setAttribute("aria-label", muted ? "Music off" : "Music on");
      button.title = muted ? "Music off (M)" : "Music on (M)";
    }
  };
  const toggle = () => {
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    show();
    sync();
  };
  for (const button of buttons) button.addEventListener("click", toggle);
  window.addEventListener("keydown", (e) => {
    // M is also a Dark Harvest button (Mask): a key the game has already used doesn't mute the music too.
    if (e.key.toLowerCase() === "m" && !e.defaultPrevented && !(e.target instanceof HTMLInputElement)) toggle();
  });
  show();
}

/** Which shrine's track should play now (null for none). */
export function setMusic(shrine: string | null) {
  want = shrine;
  sync();
}

function applyMuffle(secs: number) {
  if (!ctx || !bus || !lowpass) return;
  const t = ctx.currentTime;
  const hz = muffled ? MUSIC.muffleHz : 20000, g = MUSIC.gain * (muffled ? MUSIC.muffleGain : 1);
  for (const [p, v] of [[lowpass.frequency, hz], [bus.gain, g]] as const) {
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    // The cutoff moves in pitch, so it eases exponentially; the level linearly.
    if (secs > 0) p === lowpass.frequency ? p.exponentialRampToValueAtTime(v, t + secs) : p.linearRampToValueAtTime(v, t + secs);
    else p.setValueAtTime(v, t);
  }
}

/** Muffle the music (behind a Dark Harvest mask) or bring it back clear. */
export function setMuffle(on: boolean) {
  if (on === muffled) return;
  muffled = on;
  applyMuffle(MUSIC.muffleIn);
}

