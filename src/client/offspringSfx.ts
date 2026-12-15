// The Evil Eye offspring's sounds, from run 4's pack (ElevenLabs sound effects; their terms allow
// them in a game only inside the game's own pack, never as loose files, so they ship base64 in
// audio/offspring.pack.json). Each tick the offspring are compared with the last tick's, and what
// changed is what they did: woke, stepped, turned their eye on someone, stared, caught someone,
// leapt and landed. Farther offspring are quieter and panned to their side of the player.

import type { GameSnapshot } from "../engine/game.js";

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

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let buffers: Partial<Record<Name, AudioBuffer>> = {};
let asked = false;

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
    fetch("audio/offspring.pack.json")
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))))
      .then((b64s) =>
        Promise.all(
          NAMES.filter((n) => b64s[n]).map((n) => ctx!.decodeAudioData(Uint8Array.from(atob(b64s[n]!), (c) => c.charCodeAt(0)).buffer).then((b) => [n, b] as const)),
        ),
      )
      .then((es) => (buffers = Object.fromEntries(es)))
      .catch(() => {
        /* missing: the offspring stays silent */
      });
  };
  window.addEventListener("pointerdown", go, { passive: true });
  window.addEventListener("keydown", go);
}

function play(n: Name, dx: number, dy: number, delay = 0) {
  const b = buffers[n];
  if (!ctx || !bus || !b) return;
  const d = Math.hypot(dx, dy);
  const S = OFFSPRING_SFX;
  const near = d <= S.near ? 1 : Math.max(0, 1 - (d - S.near) / (S.far - S.near));
  if (near <= 0.02) return;
  const src = ctx.createBufferSource();
  src.buffer = b;
  const g = ctx.createGain();
  g.gain.value = near * near * (S.gains[n] ?? 1);
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, dx / S.pan)) * 0.8;
  src.connect(g).connect(p).connect(bus);
  src.start(ctx.currentTime + delay);
}

/** Play what the offspring did between two ticks, heard from (mx, my), the player's tile. */
export function offspringSounds(prev: GameSnapshot | null, snap: GameSnapshot, mx: number, my: number, me: number) {
  if (!ctx || !prev || prev.tick === snap.tick) return;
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
    if (pl.hurt?.by === "eye" && pl.hurt.at === snap.tick) play("catch", pl.x - mx, pl.y - my);
  }
}
