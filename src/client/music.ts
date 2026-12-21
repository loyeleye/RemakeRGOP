// Music: the home theme on the splash (audio/music-home.mp3), the lobby's between rounds
// (music-lobby.mp3), and one looping track per shrine (music-<shrine id>.mp3) from the countdown to
// the end of a round, crossfading about a second at each switch, under the sound effects (Mureka,
// Ladi's Gold plan). Only the track needed now is fetched. Looped with WebAudio so the seam has no gap; it starts after
// the first tap or key (browsers keep audio off until then). The ♪ button (or M) mutes it, and
// that choice is remembered. Behind a Dark Harvest mask it is heard muffled, as if through the mask.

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
};

const MUTE_KEY = "lanternfall.music.muted";
let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let lowpass: BiquadFilterNode | null = null;
let muffled = false;
let muted = localStorage.getItem(MUTE_KEY) === "1";
let want: string | null = null;
let playing: { id: string; src: AudioBufferSourceNode; g: GainNode } | null = null;
const cache = new Map<string, Promise<AudioBuffer>>();

/** Shrines without their own track yet borrow one that suits them. */
const STAND_IN: Record<string, string> = {};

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
  const { src, g } = playing;
  const t = ctx.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(0, t + MUSIC.fadeOut);
  src.stop(t + MUSIC.fadeOut + 0.05);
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
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(1, ctx.currentTime + MUSIC.fadeIn);
      src.connect(g).connect(bus);
      src.start();
      playing = { id, src, g };
    })
    .catch(() => {
      /* missing track: the round plays without music */
    });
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

