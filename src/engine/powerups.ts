// Power-ups for the multiplayer demo (Ladi's design, Dec 2026): tokens appear on the field, a
// lamplighter who steps on one keeps it in their inventory (one slot, two on the maps built for Bonfire) until they use it or it
// expires, and using it starts an effect. Off unless the room turns power-ups on.
// Design doc: https://claude.ai/artifact/B6FfS1H91A64b8ViUtsnzM

import { Mover, Tile, cheb, type Board, type Pt } from "./board.js";

/** Seconds to ticks on the 600 ms clock, rounded down (20 s is 33 ticks). */
const s = (sec: number) => Math.floor(sec / 0.6);

export type PowerKind = "double" | "chain" | "freeze" | "tide" | "eye" | "wall" | "dark" | "jump" | "inertia" | "mud" | "flare" | "solar" | "fetch" | "reach" | "speed";

/** The power-ups that turn up at random, in the order of the design doc. (Tailwind, `speed`, is Thornwood Maze's own and isn't one of them.) */
export const POWER_KINDS: readonly PowerKind[] = ["double", "chain", "freeze", "tide", "eye", "wall", "dark", "jump", "inertia", "mud", "flare", "solar", "fetch", "reach"];

/** What each one asks for when it's used: a spot on the map, a lamplighter, or nothing. */
export const POWER_TARGET: Record<PowerKind, "spot" | "player" | null> = {
  double: null,
  chain: null,
  freeze: "spot",
  tide: "spot",
  eye: "spot",
  wall: "spot",
  dark: null,
  jump: "spot",
  inertia: "player",
  mud: null,
  flare: "spot",
  solar: null,
  fetch: null,
  reach: null,
  speed: null,
};

export const POWER_NAMES: Record<PowerKind, string> = {
  double: "Double Pull",
  chain: "Static Chain",
  freeze: "Freeze",
  tide: "Wave",
  eye: "Evil Eye",
  wall: "Earth Wall",
  dark: "Darkness",
  jump: "Solar Jump",
  inertia: "Inertia",
  mud: "Mud",
  flare: "Flare",
  solar: "Solar",
  fetch: "Fetcher",
  reach: "Moonbeam",
  speed: "Tailwind",
};

export const POWER_BLURBS: Record<PowerKind, string> = {
  double: "Pull two of your wisps at once: pick one, then another.",
  chain: "Your wisps link up when they pass through each other. Bank one and the rest drift in after it.",
  freeze: "Pick a spot: rival wisps within 8 tiles of it freeze.",
  tide: "Click a spot: a wave 3 tiles wide rolls from there, away from you, carrying every orb it passes.",
  eye: "Pick a spot: an offspring wakes there after 15 s and hunts everyone. Stay out of its gaze.",
  dark: "After 10 s the whole map goes dark for everyone. Stay near light to keep warm. Used again, it starts the countdown or the dark over.",
  wall: "Pick a tile to raise a wall that nobody can pass.",
  jump: "Pick anywhere you could stand, and jump straight there.",
  inertia: "Pick a lamplighter within 10 tiles, or yourself: their pulls and pushes keep going.",
  mud: "For 8 s, rival lamplighters can't run.",
  flare: "Pick a spot: after 5 s, any rival wisp that moves through it vanishes.",
  solar: "Wisps you touch get a solar charge: each is worth 2, and nothing can stop it. You also light up the dark around you, and it melts you out of ice.",
  fetch: "Two lantern bugs each carry one of your wisps home, flying over water and walls. A pull or push on the wisp knocks the bug off. In Bonfire and Dark Harvest, you pick where they bring them.",
  reach: "For 5 s, your pulls and pushes reach twice as far.",
  speed: "For 10 s, you run 50% faster.",
};

/** Colour of each power-up's token and effects (code-drawn, no art). */
export const POWER_COLORS: Record<PowerKind, string> = {
  double: "#ffe08a",
  chain: "#a98bff",
  freeze: "#d6f1ff",
  tide: "#2ec4c7",
  eye: "#c2185b",
  wall: "#a6c84a",
  dark: "#5b4b8a",
  jump: "#fff3b0",
  inertia: "#ff9ad5",
  mud: "#9a7448",
  flare: "#ff5a2e",
  solar: "#ffd23a",
  fetch: "#ffb347",
  reach: "#bcd4ff",
  speed: "#8ef0c0",
};

export const POWER = {
  /** How long an item waits in the inventory before it expires (45 s for all of them). */
  hold: s(45),
  /** Double pull lasts 15 s. */
  double: s(15),
  /** Moonbeam: pulls and pushes reach twice as far for 5 s. */
  reach: s(5),
  reachTimes: 2,
  /** Tailwind: running covers 3 tiles a tick, not 2, for 10 s. */
  speed: s(10),
  speedSteps: 3,
  /** Mud: 8 s without running. */
  mud: s(8),
  /** Earth Wall stands 15 s. */
  wall: s(15),
  /** Freeze: rival orbs within this many tiles of the pulse stop for 8 s. */
  freezeRadius: 8,
  freeze: s(8),
  /** How far from yourself you can place a wall, set off a freeze or light a flare. */
  placeReach: 10,
  /** Static chain: 20 s. */
  chain: s(20),
  /** Wave (the Tide token): rolls this many tiles, a tile a tick, 3 tiles wide (1 either side). */
  wave: 6,
  waveHalf: 1,
  /** Inertia: 20 s on yourself, 10 s on someone else, given to anyone within 10 tiles. */
  inertiaSelf: s(20),
  inertiaOther: s(10),
  inertiaReach: 10,
  /** Flare: a 2-tile glow for 5 s, then a flare for 12 s. */
  flareRadius: 2,
  flareGlow: s(5),
  flare: s(12),
  /** Solar: 8 s of charging, up to 5 orbs, each charged for 20 s and worth 2. */
  solar: s(8),
  solarOrbs: 5,
  solarCharge: s(20),
  /** Fetcher: lantern bugs summoned, each after its own orb. */
  fetchBugs: 2,
  /** Bonfire: the Fetcher's drop tile must be this near you (your pull's reach). */
  fetchReach: 10,
  /** A lantern bug fades after this long, wherever it is. */
  fetchLife: s(45),
  /** Evil Eye: the offspring wakes 15 s after it's placed and lives 20 s. */
  eyeWake: s(15),
  eyeLife: s(20),
  /**
   * It moves 2 tiles a tick (twice the story's). A lamplighter within 6 tiles makes it stop and
   * face them; its eye charges for 3 s while it tracks them, then catches anyone in its cone.
   */
  eyeSpeed: 2,
  eyeSight: 6,
  eyeWarn: s(3),
  /** Run 4's eye (src/engine/offspring.ts on the story branch): turns 45 degrees a tick to face you
   * (within 15), tracks you 8 degrees a tick while the eye charges, then its gaze holds 5 ticks,
   * sweeping 15 degrees a tick; its cone is 35 degrees either side. */
  eyeTurn: (45 * Math.PI) / 180,
  eyeAim: (15 * Math.PI) / 180,
  eyeTrack: (8 * Math.PI) / 180,
  eyeHold: 5,
  eyeSweep: (15 * Math.PI) / 180,
  eyeCone: (70 * Math.PI) / 180,
  /** With nothing in sight it jumps up to 10 tiles toward the nearest target, every 3 s. */
  eyeJump: 10,
  /** With two or more players this close and its jump ready, it jumps after the farthest. */
  eyeRoam: 15,
  eyeJumpEvery: s(3),
  /** Catching a lamplighter costs their guild 5 and leaves them alone for 5 s. */
  eyeCost: 5,
  eyeSpare: s(5),
  /** Darkness: a 10 s countdown on every screen, then 20 s of dark. */
  darkCountdown: s(10),
  dark: s(20),
  /** What gives light in the dark, in tiles: the brazier, any orb, a solar charged orb, a lamplighter with Solar on (Ladi, 2 Jan). */
  lightBrazier: 8,
  lightOrb: 5,
  lightSolar: 8,
  lightWorn: 2,
  /** Warmth drains 25% a second out of the light (100% lasts 4 s, 50% lasts 2 s). */
  warmthDrain: 15,
  /** Tokens: first one at tick 20, then one every 14 s on average (see TOKEN_RATES), each gone after 30 ticks. */
  firstToken: 20,
  tokenGap: s(14),
  tokenLife: 30,
  /** Two-slot inventories: after using one item, the other can't be used for this many ticks (1.2 s). */
  useGap: 2,
} as const;

/**
 * Multicast (Ladi, Dec 2026): each time tokens are due, this many appear at once, each a different
 * power-up: one 60% of the time, two 30%, three 8%, four 2%.
 */
export const MULTICAST: readonly number[] = [0.6, 0.3, 0.08, 0.02];

/**
 * How many tokens a spawn drops, for a roll in [0, 1). `weights` are the odds of 1, 2, 3 and 4 as
 * ratios of each other (the lobby's sliders); they needn't add up to anything. All zero: always one.
 */
export function multicastCount(roll: number, weights: readonly number[] = MULTICAST): number {
  const total = weights.reduce((a, b) => a + Math.max(0, b), 0);
  if (total <= 0) return 1;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += Math.max(0, weights[i]!) / total;
    if (roll < acc) return i + 1;
  }
  return weights.length;
}

/** The item screen's settings, as the room keeps them and the lobby shows them. */
export interface ItemSettings {
  /** How often each random power-up turns up, as ratios of each other, 0 (off) to ITEM_WEIGHT.max. */
  weights: Record<PowerKind, number>;
  /** Multicast: a notch (0 to 10) for each of 1, 2, 3 and 4 tokens at once; see MULTICAST_NOTCHES. */
  multicast: number[];
  /** Inventory slots: 0 for Auto (two on the maps built for Bonfire, else one), or 1 or 2 everywhere. */
  slots: 0 | 1 | 2;
  /** With two slots: may a lamplighter hold two of the same power-up? Off by default. */
  doubles: boolean;
}

/** Per-item frequency sliders: off, then five steps (Ladi: past four or five you don't feel it); every item starts in the middle. */
export const ITEM_WEIGHT = { max: 5, start: 3 } as const;
/**
 * What each notch of a multicast slider weighs: from 2 at the first notch to 100 at the top, about
 * half as much again per notch, so the rare 3x and 4x can be set as finely as the common 1x. The
 * sliders count as ratios of each other; the default notches (9, 7, 4, 1) weigh 60, 30, 8 and 2.
 */
export const MULTICAST_NOTCHES: readonly number[] = [0, 2, 4, 6, 8, 12, 18, 30, 45, 60, 100];
export const MULTICAST_DEFAULT: readonly number[] = [9, 7, 4, 1];

/** The multicast odds (as ratios) for the item screen's notches. */
export function multicastWeights(notches: readonly number[]): readonly number[] {
  return notches.map((n) => MULTICAST_NOTCHES[n] ?? 0);
}

export function defaultItems(): ItemSettings {
  return {
    weights: Object.fromEntries(POWER_KINDS.map((k) => [k, ITEM_WEIGHT.start])) as Record<PowerKind, number>,
    multicast: [...MULTICAST_DEFAULT],
    slots: 0,
    doubles: false,
  };
}

/**
 * Presets on the power-up screen (Ladi, Dec 2026): one tap sets how often power-ups turn up and
 * all the Advanced settings. Classic is the default. A preset is lit only while every setting
 * matches it; anything else reads as Custom.
 */
export interface ItemPreset {
  id: "none" | "calm" | "classic" | "wild";
  name: string;
  /** How often power-ups turn up, in seconds (0: Never). */
  seconds: number;
  items: ItemSettings;
}
export const ITEM_PRESETS: readonly ItemPreset[] = [
  { id: "none", name: "None", seconds: 0, items: defaultItems() },
  { id: "calm", name: "Calm", seconds: 30, items: { ...defaultItems(), multicast: [10, 4, 0, 0] } },
  { id: "classic", name: "Classic", seconds: 20, items: defaultItems() },
  { id: "wild", name: "Wild", seconds: 10, items: { ...defaultItems(), multicast: [8, 9, 7, 5], slots: 2, doubles: true } },
];

/** The preset these settings match, if any. With power-ups set to Never, that's None whatever the rest says. */
export function matchPreset(seconds: number, items: ItemSettings): ItemPreset | null {
  if (seconds === 0) return ITEM_PRESETS[0]!;
  const same = (a: ItemSettings, b: ItemSettings) =>
    a.slots === b.slots && a.doubles === b.doubles && a.multicast.every((v, i) => v === b.multicast[i]) && POWER_KINDS.every((k) => a.weights[k] === b.weights[k]);
  return ITEM_PRESETS.find((p) => p.seconds === seconds && same(p.items, items)) ?? null;
}

/** Settings from a client, kept to what's allowed; anything missing or out of range keeps its current value. */
export function cleanItems(raw: unknown, now: ItemSettings): ItemSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const int = (v: unknown, max: number, keep: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : keep);
  const w = (r.weights && typeof r.weights === "object" ? r.weights : {}) as Record<string, unknown>;
  const m = Array.isArray(r.multicast) ? r.multicast : [];
  return {
    weights: Object.fromEntries(POWER_KINDS.map((k) => [k, int(w[k], ITEM_WEIGHT.max, now.weights[k])])) as Record<PowerKind, number>,
    multicast: now.multicast.map((v, i) => int(m[i], MULTICAST_NOTCHES.length - 1, v)),
    slots: r.slots === 0 || r.slots === 1 || r.slots === 2 ? r.slots : now.slots,
    doubles: typeof r.doubles === "boolean" ? r.doubles : now.doubles,
  };
}

/**
 * How often tokens appear, picked on the lobby slider: Never (power-ups off), then a new token
 * every `seconds` on average, give or take a quarter, from once a minute up to every 5 s, whether
 * or not the last was picked up. A token lasts 18 s, and the field holds at most 3 (4 with 3+ guilds).
 */
export const TOKEN_SECONDS = [60, 50, 40, 30, 25, 20, 15, 12, 10, 8, 6, 5] as const;
export const TOKEN_RATES: readonly { name: string; seconds: number; gap: number }[] = [
  { name: "Never", seconds: 0, gap: 0 },
  ...TOKEN_SECONDS.map((sec) => ({ name: `Every ${sec} s`, seconds: sec, gap: Math.round(sec / 0.6) })),
];

export interface Token {
  id: number;
  kind: PowerKind;
  x: number;
  y: number;
  /** Tick it fades on if nobody takes it. */
  until: number;
}

export interface HeldItem {
  kind: PowerKind;
  /** Tick it expires on. */
  until: number;
  /** Inertia stays in the inventory once given: who has it, so a second click can end it early. */
  gaveTo?: number;
}

export interface PlacedWall {
  x: number;
  y: number;
  until: number;
  /** The tile it stands on, put back when it crumbles. */
  under: number;
}

/** What a client sends to use its item: a spot for the ones that need one. */
export interface UseItem {
  /** Which inventory slot (0 or 1; 0 when left out). */
  slot?: number;
  at?: { x: number; y: number };
  /** Inertia: the lamplighter to give it to. */
  player?: number;
}

/** The power-up state the clients draw. Only present when power-ups are on. */
export interface PowerSnapshot {
  tokens: Token[];
  walls: { x: number; y: number; left: number }[];
  /** Frozen orbs as [wisp id, ticks left]. */
  frozen: [number, number][];
  /** Freeze pulses set off this tick. */
  pulses: { x: number; y: number; r: number; guild: number }[];
  /** Solar charged orbs as [wisp id, ticks left]. */
  solar: [number, number][];
  /** Static chain links as [wisp id, the wisp it follows]; drifting orbs by id. */
  chain: [number, number][];
  drift: number[];
  /** Flares: glowing until `lit` ticks from now, then burning for `left`. */
  flares: { x: number; y: number; r: number; guild: number; lit: number; left: number }[];
  /** Waves rolling: the middle of the front, its direction, tiles left, and the orbs it carries. */
  waves: { id: number; guild: number; x: number; y: number; dx: number; dy: number; left: number; carry: number[] }[];
  /** Orbs coasting under Inertia, by id. */
  coast: number[];
  /** Offspring from Evil Eyes: asleep (wakes in `wake` ticks) or hunting (`left` ticks to live). */
  eyes: { id: number; guild: number; x: number; y: number; px: number; py: number; wake: number; left: number; warn: number | null; warnLeft: number; face: number; roam?: boolean }[];
  /** Fetcher lantern bugs: where they are, the orb they are after, and whether they carry it. */
  bugs: { id: number; guild: number; x: number; y: number; px: number; py: number; wisp: number; carrying: boolean }[];
  /** Darkness: ticks until it falls, and ticks of dark left. */
  dark: { in: number; left: number } | null;
}

/** Tiles an Earth Wall can stand on: open ground (never moss, pools, plates or anything special). */
export const WALL_GROUND: readonly Tile[] = [Tile.Floor, Tile.Bloom, Tile.Glyph];

/**
 * Can this item go on this spot, as far as the ground goes? The engine also checks nothing is
 * standing there; the client uses this to show a bad spot before you click.
 */
/** How an item is aimed. In Bonfire and Dark Harvest the Fetcher needs a tile to bring your orbs to; elsewhere it flies them to the brazier. */
export function powerTarget(kind: PowerKind, chooseDrop: boolean): "spot" | "player" | null {
  return kind === "fetch" && chooseDrop ? "spot" : POWER_TARGET[kind];
}

export function spotOk(kind: PowerKind, board: Board, from: Pt, at: Pt): boolean {
  if (!board.inside(at)) return false;
  switch (kind) {
    case "jump":
    case "eye":
      return board.passable(at, Mover.Walker);
    case "wall":
      return cheb(from, at) <= POWER.placeReach && !board.inBankZone(at) && WALL_GROUND.includes(board.tile(at));
    case "freeze":
    case "flare":
      return cheb(from, at) <= POWER.placeReach;
    case "tide":
      // It rolls away from you, so not on your own tile.
      return cheb(from, at) <= POWER.placeReach && !(from.x === at.x && from.y === at.y);
    case "fetch":
      // (A brazier or a torch itself counts, though nobody can stand on one: the orb is set down on it.)
      return cheb(from, at) <= POWER.fetchReach && (board.passable(at, Mover.Walker) || board.tile(at) === Tile.Brazier || !!board.torches?.has(at.y * board.width + at.x));
    default:
      return true;
  }
}
