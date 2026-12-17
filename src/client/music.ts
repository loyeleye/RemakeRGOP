// Music: the home theme on the splash (audio/music-home.mp3), the lobby's between rounds
// (music-lobby.mp3), and one looping track per shrine (music-<shrine id>.mp3) from the countdown to
// the end of a round, crossfading about a second at each switch, under the sound effects (Mureka,
// Ladi's Gold plan). Only the track needed now is fetched. Looped with WebAudio so the seam has no gap; it starts after
// the first tap or key (browsers keep audio off until then). The ♪ button (or M) mutes it, and
// that choice is remembered.

export const MUSIC = {
  /** Level under the effects (the tracks are levelled to about -16 dB RMS). */
  gain: 0.35,
  /** Fade in and out (s). */
  fadeIn: 1,
  fadeOut: 1,
};

const MUTE_KEY = "lanternfall.music.muted";
let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let muted = localStorage.getItem(MUTE_KEY) === "1";
let want: string | null = null;
let playing: { id: string; src: AudioBufferSourceNode; g: GainNode } | null = null;
const cache = new Map<string, Promise<AudioBuffer>>();

/** Shrines without their own track yet borrow one that suits them. */
const STAND_IN: Record<string, string> = { "lantern-market": "old-bastion", "shattered-moon": "night-glade", "sundial-court": "sunwell-terrace", "six-hearths": "ember-quarry", "ember-road": "ember-quarry", "aqueduct-courts": "tidepool-steps", "thornwood-maze": "moss-hollow", "ledge-test": "moss-hollow" };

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
      bus.connect(ctx.destination);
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
    if (e.key.toLowerCase() === "m" && !(e.target instanceof HTMLInputElement)) toggle();
  });
  show();
}

/** Which shrine's track should play now (null for none). */
export function setMusic(shrine: string | null) {
  want = shrine;
  sync();
}
