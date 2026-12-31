// Part 2, the wake to the cage lights: the gameplay thread's DRAFT sound pack (28 Nov,
// gameplay/audio/part2/sfx-wake-to-run2/, its README the cue sheet). ElevenLabs sound effects, shipped
// only inside music/p2-sfx-wake-to-run2.pack.json (base64 by name), never as loose files, and never
// used as a voice reference. None of it has been heard by Ladi; the gains are the build's guesses.
//
// The camp walk has two loops: the cook's fire, louder the nearer Rook stands to it, and the
// nightshades' hush when he stands at the light's edge by them.

import type { StoryView } from "../engine/protocol.js";
import { entranceDuck, sceneDuckTo } from "./part2-music.js";
import { audioOut, footfall } from "./sound.js";

type Camp = NonNullable<StoryView["camp"]>;
type Run2 = NonNullable<StoryView["run2"]>;
type Run1 = NonNullable<StoryView["run1"]>;

export const PART2_SFX = {
  /** The whole pack's level. */
  gain: 0.8,
  /** Each loop at full (build's guesses, for Ladi's ear). */
  /** Run 1: the wreck's air (the quietest thing in the game), fading as the flame tone comes up; the hush full within `near` tiles of a nightshade and gone past 3 (the README). */
  run1: { air: 0.22, airUnderFlame: 0.4, tone: 0.5, hush: { full: 1, gone: 3 } },
  /**
   * The brazier's fire (p2-sfx-brazier-fire, the gameplay thread's 10 s loop, 4 Dec; Ladi of the flame tone it replaces:
   * "The current one sounds like static"): held under `run1.tone` in run 1 and the dark runs after it, a step a bank; and
   * on run 2's brazier at `run2Tone`, a step a light as it fills (Ladi: "The brazier would be for run 2 as well"), until
   * the offspring has had the fire. Its gain is twice the old tone's, the gameplay thread's guess from its measured level
   * (the crackles carry it); nobody has heard it in play.
   */
  run2Tone: 0.5,
  gains: { "lamphand-squeeze": 0.9, "wreck-air": 1, "brazier-fire": 2, snuff: 0.7, "ember-catch": 0.8, "lamps-come": 0.8, hold: 0.8, mark: 0.8, "dark-close": 0.9, "camp-fire": 0.55, "shade-hush": 0.5, fizz: 0.7, "fizz-2": 0.7, cheer: 0.8, "gate-bar": 0.8, "cart-latch": 0.8, "light-lines": 0.9, "cage-light": 0.9, hands: 0.8 } as Record<string, number>,
  /** Run 2's cheer has voices in it (a small crowd, no words found): Ladi's to allow or drop. Off, the music's last phrase carries the end. */
  cheer: true,
  /** The fire is full within `full` tiles and gone past `gone` (build). */
  fire: { full: 2, gone: 12 },
  /**
   * The hush is full within `full` tiles of a nightshade past the gate and gone past `gone`. On the old yard it was
   * 3 and 7 (the gameplay thread, 28 Nov: he couldn't get nearer than 2.8). In the new camp he stops in the gateway,
   * 7.6 tiles from the nearest of them, so the build moves both out by 5 to keep the gateway where it is full
   * (the gameplay thread, 29 Nov: "the gate is where it is loudest"); gone two tiles in from the gate.
   */
  hush: { full: 8, gone: 12 },
  /** After the fight (held piece 4e): the wreck's air under the pictures, at this share of its level in the wreck, cut dead on the fist (the gameplay thread, 30 Nov). */
  heldAir: 1 / 3,
  /** Under held pictures at the fire (1-2a, 1-2e): the fire at this share of its full level, about its middle in the camp walk. */
  heldFire: 0.5,
  /** The yard's brazier under "After the fight" (the build's guess at "sparse and low": the gameplay thread's number, measured against the mock Ladi heard). */
  yardFire: 0.2,
  /** Under the lamp hand's squeezebox, the wary loop at this share for its length (the story thread's 0.6 for 5 s). */
  squeezeDuck: { to: 0.6, sec: 5 },
  /** The teaser after the end: the fire's level; the hush with all `lampsFull` lamps out, with the fire dead, and in the black. */
  teaser: { fire: 1, hushLamps: 0.35, lampsFull: 11, hushFire: 0.7, hushBlack: 1, snuff: 0.5, snuffFar: 0.6, snuffRate: [0.92, 1.08] as const },
  /** How fast a loop follows him (s). */
  follow: 0.25,
};

const NAMES = ["lamphand-squeeze", "wreck-air", "shade-hush", "snuff", "ember-catch", "brazier-fire", "lamps-come", "camp-fire", "gate-bar", "cart-latch", "fizz", "fizz-2", "cheer", "light-lines", "cage-light", "hands", "hold", "mark", "dark-close"] as const;
type Name = (typeof NAMES)[number];

let buffers: Partial<Record<Name, AudioBuffer>> | null = null;
let asked = false;
function load(c: AudioContext) {
  if (asked) return;
  asked = true;
  fetch("music/p2-sfx-wake-to-run2.pack.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(String(r.status)))))
    .then((b64s) =>
      Promise.all(
        NAMES.filter((n) => b64s[`p2-sfx-${n}`]).map((n) =>
          c.decodeAudioData(Uint8Array.from(atob(b64s[`p2-sfx-${n}`]!), (ch) => ch.charCodeAt(0)).buffer).then((b) => [n, b] as const),
        ),
      ),
    )
    .then((es) => (buffers = Object.fromEntries(es)))
    .catch(() => {
      /* missing: Part 2 plays without these sounds */
    });
}

/** 1 within `full`, 0 past `gone`, eased between. */
export function closeness(d: number, r: { full: number; gone: number }) {
  const t = Math.max(0, Math.min(1, (r.gone - d) / (r.gone - r.full)));
  return t * t;
}

interface Loop {
  src: AudioBufferSourceNode;
  g: GainNode;
}

class CampSfx {
  /** A sound once, now, at its own gain. */
  /** `level`: of its own gain; `rate`: its playback rate. */
  once(n: Name, level = 1, rate = 1) {
    const buf = this.b[n];
    if (!buf) return;
    const src = this.c.createBufferSource(), g = this.c.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    g.gain.value = (PART2_SFX.gains[n] ?? 1) * level;
    src.connect(g).connect(this.bus);
    src.start();
    src.onended = () => (src.disconnect(), g.disconnect());
  }
  bus: GainNode;
  loops: Partial<Record<Name, Loop>> = {};
  constructor(
    private c: AudioContext,
    out: GainNode,
    private b: Partial<Record<Name, AudioBuffer>>,
  ) {
    this.bus = c.createGain();
    this.bus.gain.value = PART2_SFX.gain;
    this.bus.connect(out);
  }
  /** A loop held at `level` of its own gain, started silent the first time it is asked for. */
  hold(n: Name, level: number) {
    let l = this.loops[n];
    if (!l) {
      const buf = this.b[n];
      if (!buf) return;
      const src = this.c.createBufferSource(), g = this.c.createGain();
      src.buffer = buf;
      src.loop = true;
      g.gain.value = 0;
      src.connect(g).connect(this.bus);
      src.start();
      l = this.loops[n] = { src, g };
    }
    l.g.gain.setTargetAtTime((PART2_SFX.gains[n] ?? 1) * level, this.c.currentTime, PART2_SFX.follow / 3);
  }
  /** A loop to nothing at once, no fade. */
  cut(n: Name) {
    const l = this.loops[n];
    if (!l) return;
    l.g.gain.cancelScheduledValues(this.c.currentTime);
    l.g.gain.setValueAtTime(0, this.c.currentTime);
  }
  squeeze = -1;
  /** The teaser: how many lamps were out at the last look (-1: not looked yet), and whether the fire has died. */
  lampsOut = -1;
  fireDead = false;
  step(c: Camp) {
    const S = PART2_SFX, h = c.hear;
    // The lamp hand's squeezebox (a second tap on her), the wary loop dipping under it.
    if (c.squeeze !== undefined && c.squeeze !== this.squeeze) {
      const first = this.squeeze < 0 && c.squeeze >= 0;
      this.squeeze = c.squeeze;
      if (first) this.once("lamphand-squeeze"), sceneDuckTo(S.squeezeDuck.to, S.squeezeDuck.sec);
    }
    // The teaser after the end (Ladi, 6 Dec: "needs some ambient noise, include both of the fire and of the lights going out ... Maybe the
    // hissing noise from nightshades when it is completely dark"): the fire until it dies, a snuff as each lamp goes, and the
    // nightshades' hush coming up as the lamps run out, full in the black. The levels are the build's guesses; nobody has heard them.
    const t = c.teaser;
    if (t) {
      const T = S.teaser;
      // Each snuff quieter than the voices, the far lamps' quieter still and rising as they come in toward the fire, each at its own pitch
      // (the gameplay thread's measured levels, 6 Dec: not heard).
      if (t.out.length > this.lampsOut && this.lampsOut >= 0) {
        const k = Math.min(1, (t.out.length - 1) / Math.max(1, T.lampsFull - 1));
        this.once("snuff", T.snuff * (T.snuffFar + (1 - T.snuffFar) * k), T.snuffRate[0] + Math.random() * (T.snuffRate[1] - T.snuffRate[0]));
      }
      this.lampsOut = t.out.length;
      if (t.fire && !this.fireDead) (this.fireDead = true), this.once("dark-close");
      this.hold("camp-fire", t.fire ? 0 : T.fire);
      this.hold("shade-hush", t.black ? T.hushBlack : t.fire ? T.hushFire : T.hushLamps * Math.min(1, t.out.length / T.lampsFull));
      return;
    }
    if (!h) return;
    this.hold("camp-fire", closeness(h.fire, S.fire));
    this.hold("shade-hush", closeness(h.shade, S.hush));
  }
  silence() {
    const a = this.c.currentTime;
    for (const l of Object.values(this.loops)) {
      l.g.gain.setTargetAtTime(0, a, 0.1);
      try {
        l.src.stop(a + 0.5);
      } catch {
        /* already stopped */
      }
    }
    const bus = this.bus;
    setTimeout(() => bus.disconnect(), 1000);
  }
}

let camp: CampSfx | null = null;

/** Part 2's held pictures: ask for the pack before the scene needs it. */
export function p2SfxLoad() {
  const o = audioOut();
  if (o) load(o.c);
}

let scene: CampSfx | null = null;
/** One of the pack's sounds once, now (a held picture's), if the pack is in. */
export function p2Once(n: string) {
  const o = audioOut();
  if (!o || !buffers || !(NAMES as readonly string[]).includes(n)) return;
  if (!scene || scene.bus.context !== o.c) scene = new CampSfx(o.c, o.o, buffers);
  scene.once(n as Name);
}

/** A held scene's air bed (the wreck's air, low): on, or cut to nothing at once. */
export function p2Air(on: boolean) {
  const o = audioOut();
  if (!o) return;
  load(o.c);
  if (!buffers) return;
  if (!scene || scene.bus.context !== o.c) scene = new CampSfx(o.c, o.o, buffers);
  if (on) return scene.hold("wreck-air", PART2_SFX.run1.air * PART2_SFX.heldAir);
  scene.cut("wreck-air");
}

/** The yard's brazier under a held scene (After the fight): low, or faded out. */
export function p2YardFire(on: boolean) {
  const o = audioOut();
  if (!o) return;
  load(o.c);
  if (!buffers) return;
  if (!scene || scene.bus.context !== o.c) scene = new CampSfx(o.c, o.o, buffers);
  scene.hold("brazier-fire", on ? PART2_SFX.yardFire : 0);
}

/** A held scene's fire bed: on, or faded out. */
export function p2Fire(on: boolean) {
  const o = audioOut();
  if (!o) return;
  load(o.c);
  if (!buffers) return;
  if (!scene || scene.bus.context !== o.c) scene = new CampSfx(o.c, o.o, buffers);
  scene.hold("camp-fire", on ? PART2_SFX.heldFire : 0);
}

/** Each frame of the camp walk: its loops. With no walk, they fade out. */
export function campSfx(c: Camp | undefined) {
  const o = audioOut();
  if (o && c) load(o.c);
  if (!c || !o) {
    camp?.silence();
    camp = null;
    return;
  }
  if (!buffers) return;
  camp ??= new CampSfx(o.c, o.o, buffers);
  camp.step(c);
}

let run2: { sfx: CampSfx; last: Run2 | null } | null = null;
let step = false;
/** The yard is held down under her footsteps (the entrance prototypes). */
let hushed = false;
function hush(on: boolean) {
  if (on === hushed) return;
  hushed = on;
  entranceDuck(on, ...[run2?.sfx, scene].filter((x): x is CampSfx => !!x).map((x) => ({ g: x.bus, level: PART2_SFX.gain })));
}

const FIZZ_GAP = 2;
let lastFizz = -99;
/** The two soft fizzes turn about (Ladi, 8 Dec, by the gameplay thread's report). */
let fizzB = false;
/** Each tick of run 2: a crew light fizzing past warm; at full the cheer, the lines of light, the cage taking it, the hands on him. */
export function run2Sfx(r: Run2 | undefined) {
  const o = audioOut();
  if (o && r) load(o.c);
  if (!r || !o) {
    hush(false);
    run2?.sfx.silence();
    run2 = null;
    return;
  }
  if (!buffers) return;
  run2 ??= { sfx: new CampSfx(o.c, o.o, buffers), last: null };
  const p = run2.last, s = run2.sfx, e = r.end, pe = p?.end;
  run2.last = r;
  // Its brazier: the fire rising as it fills, full at the end, gone once the offspring's arrival has begun on the board.
  s.hold("brazier-fire", r.filled === 0 || r.scene?.end ? 0 : PART2_SFX.run2Tone * Math.max(1 / 7, r.filled / Math.max(1, r.of)));
  if (!p) return;
  // Solenne's entrance prototypes: a footfall a tile while she walks (not her jump to the wagons after the last picture), the scene's tune held down under them.
  const her = r.scene?.end?.her, was = p.scene?.end?.her;
  // Down from her first step until the last picture (the eye follows her for just that long), and never left down.
  hush(!!her?.fig && !!r.scene?.end?.hush);
  if (her?.fig) {
    if (!was) step = false;
    else if ((was.x !== her.x || was.y !== her.y) && Math.max(Math.abs(was.x - her.x), Math.abs(was.y - her.y)) <= 1) footfall((step = !step), Math.max(-0.6, Math.min(0.6, (her.x - 18) / 30)));
  }
  // The fizz: quiet, and at most one every FIZZ_GAP s (8 Dec, after Ladi: the old one "sounds like strong static that hurts my ears"; the sound is now the gameplay thread's soft "pfft", Ladi's pick).
  if (r.fizz && r.fizz.tick !== p.fizz?.tick && o.c.currentTime - lastFizz >= FIZZ_GAP) (lastFizz = o.c.currentTime), s.once((fizzB = !fizzB) ? "fizz" : "fizz-2");
  if (e && !pe && PART2_SFX.cheer) s.once("cheer");
  if (e?.lines !== undefined && pe?.lines === undefined) s.once("light-lines");
  if (e?.lit !== undefined && pe?.lit === undefined) s.once("cage-light");
  if (e?.held !== undefined && pe?.held === undefined) s.once("hands");
}

let run1: { sfx: CampSfx; last: Run1 | null } | null = null;

/** Each tick of run 1, and of the later runs that share its dark (`wreck` false: without the wreck's air; `film`: one is up, with its own sound, so the dark closes under it unheard): the wreck's air; the hush as one comes near; the snuff as one goes out; the ember as the brazier first catches, then the fire rising a step a bank; the lamps at the end. */
export function run1Sfx(r: Run1 | undefined, wreck = true, film = false) {
  const o = audioOut();
  if (o && r) load(o.c);
  if (!r || !o) {
    run1?.sfx.silence();
    run1 = null;
    return;
  }
  if (!buffers) return;
  run1 ??= { sfx: new CampSfx(o.c, o.o, buffers), last: null };
  const S = PART2_SFX.run1, p = run1.last, s = run1.sfx, closing = r.closing !== undefined;
  run1.last = r;
  const k = r.banks / r.of;
  // The wreck's air (the creak) is run 1's alone (Ladi, 1 Dec): the runs after it have beds of their own (part2-beds.ts).
  s.hold("wreck-air", closing || !wreck ? 0 : S.air * (1 - (1 - S.airUnderFlame) * k));
  s.hold("brazier-fire", closing || r.banks === 0 ? 0 : S.tone * Math.max(1 / 7, k));
  s.hold("shade-hush", closing || r.end ? 0 : closeness(r.near, S.hush));
  if (!p) return;
  if (r.snuffed && r.snuffed.tick !== p.snuffed?.tick) s.once("snuff");
  if (r.banks === 1 && p.banks === 0) s.once("ember-catch");
  if (r.end?.lamps && !p.end?.lamps) s.once("lamps-come");
  // A nightshade takes hold (once a hold); each mark of warmth that goes; the dark closing over him.
  const held = new Set(p.shades.filter((q) => q.on).map((q) => q.id));
  if (r.shades.some((q) => q.on && !held.has(q.id))) s.once("hold");
  if (r.marked !== undefined && r.marked !== p.marked) s.once("mark");
  if (closing && p.closing === undefined && !film) s.once("dark-close");
}
