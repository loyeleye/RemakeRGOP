// Map music: one looping track per shrine (audio/music-<shrine id>.mp3, Sogni MiniMax Music 3
// drafts), played from the countdown to the end of a round, under the sound effects. Only the
// current shrine's file is fetched. Looped with WebAudio so the seam has no gap; it starts after
// the first tap or key (browsers keep audio off until then). The ♪ button (or M) mutes it, and
// that choice is remembered.

export const MUSIC = {
  /** Level under the effects (the tracks are levelled to about -16 dB RMS). */
  gain: 0.35,
  /** Fade in and out (s). */
  fadeIn: 1.5,
  fadeOut: 1.2,
};

const MUTE_KEY = "lanternfall.music.muted";
let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let muted = localStorage.getItem(MUTE_KEY) === "1";
let want: string | null = null;
let playing: { id: string; src: AudioBufferSourceNode; g: GainNode } | null = null;
const cache = new Map<string, Promise<AudioBuffer>>();

function buffer(id: string) {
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
export function armMusic(button: HTMLButtonElement | null) {
  const go = () => {
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      bus.gain.value = MUSIC.gain;
      bus.connect(ctx.destination);
    }
    void ctx.resume();
    sync();
  };
  window.addEventListener("pointerdown", go, { passive: true });
  window.addEventListener("keydown", go);
  const show = () => {
    if (!button) return;
    button.textContent = muted ? "♪̸" : "♪";
    button.setAttribute("aria-pressed", String(!muted));
    button.setAttribute("aria-label", muted ? "Music off" : "Music on");
    button.title = muted ? "Music off (M)" : "Music on (M)";
  };
  const toggle = () => {
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    show();
    sync();
  };
  button?.addEventListener("click", toggle);
  window.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "m" && !(e.target instanceof HTMLInputElement)) toggle();
  });
  show();
}

/** Which shrine's track should play now (null for none). */
export function setMusic(shrine: string | null) {
  want = shrine;
  sync();
}
