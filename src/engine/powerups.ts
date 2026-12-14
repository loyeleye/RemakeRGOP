// Power-ups for the multiplayer demo (Ladi's design, Dec 2026): tokens appear on the field, a
// lamplighter who steps on one keeps it in their one-slot inventory until they use it or it
// expires, and using it starts an effect. Off unless the room turns power-ups on.
// Design doc: https://claude.ai/artifact/B6FfS1H91A64b8ViUtsnzM

import { Mover, Tile, cheb, type Board, type Pt } from "./board.js";

/** Seconds to ticks on the 600 ms clock, rounded down (20 s is 33 ticks). */
const s = (sec: number) => Math.floor(sec / 0.6);

export type PowerKind = "double" | "mud" | "jump" | "wall" | "freeze";

/** The power-ups built so far, in the order of the design doc. */
export const POWER_KINDS: readonly PowerKind[] = ["double", "freeze", "wall", "jump", "mud"];

/** Which ones need a spot on the map picked when they're used. */
export const POWER_NEEDS_SPOT: Record<PowerKind, boolean> = {
  double: false,
  mud: false,
  jump: true,
  wall: true,
  freeze: true,
};

export const POWER_NAMES: Record<PowerKind, string> = {
  double: "Double pull",
  mud: "Mud",
  jump: "Solar Jump",
  wall: "Earth Wall",
  freeze: "Freeze",
};

export const POWER_BLURBS: Record<PowerKind, string> = {
  double: "Pull two of your orbs at once: click one, then another.",
  mud: "Every opposing lamplighter can't run.",
  jump: "Click anywhere you could stand to jump there.",
  wall: "Click a tile to raise a wall nobody can pass.",
  freeze: "Click a spot: rival orbs within 8 tiles freeze.",
};

/** Colour of each power-up's token and effects (code-drawn, no art). */
export const POWER_COLORS: Record<PowerKind, string> = {
  double: "#ffe08a",
  mud: "#9a7448",
  jump: "#fff3b0",
  wall: "#a6c84a",
  freeze: "#d6f1ff",
};

export const POWER = {
  /** How long an item waits in the inventory before it expires (45 s for all of them). */
  hold: s(45),
  /** Double pull lasts 15 s. */
  double: s(15),
  /** Mud: 8 s without running. */
  mud: s(8),
  /** Earth Wall stands 15 s. */
  wall: s(15),
  /** Freeze: rival orbs within this many tiles of the pulse stop for 8 s. */
  freezeRadius: 8,
  freeze: s(8),
  /** How far from yourself you can place a wall or set off a freeze. */
  placeReach: 10,
  /** Tokens: first one at tick 20, the next 15 ticks after one is taken or fades, gone after 30. */
  firstToken: 20,
  tokenGap: 15,
  tokenLife: 30,
} as const;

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
  at?: { x: number; y: number };
}

/** The power-up state the clients draw. Only present when power-ups are on. */
export interface PowerSnapshot {
  tokens: Token[];
  walls: { x: number; y: number; left: number }[];
  /** Frozen orbs as [wisp id, ticks left]. */
  frozen: [number, number][];
  /** Freeze pulses set off this tick. */
  pulses: { x: number; y: number; r: number; guild: number }[];
}

/** Tiles an Earth Wall can stand on: open ground (never moss, pools, plates or anything special). */
export const WALL_GROUND: readonly Tile[] = [Tile.Floor, Tile.Bloom, Tile.Glyph];

/**
 * Can this item go on this spot, as far as the ground goes? The engine also checks nothing is
 * standing there; the client uses this to show a bad spot before you click.
 */
export function spotOk(kind: PowerKind, board: Board, from: Pt, at: Pt): boolean {
  if (!board.inside(at)) return false;
  switch (kind) {
    case "jump":
      return board.passable(at, Mover.Walker);
    case "wall":
      return cheb(from, at) <= POWER.placeReach && !board.inBankZone(at) && WALL_GROUND.includes(board.tile(at));
    case "freeze":
      return cheb(from, at) <= POWER.placeReach;
    default:
      return true;
  }
}
