import { defaultItems } from "./powerups.js";
import type { RoomView } from "./protocol.js";

/**
 * The multiplayer room's fields, as a story room's view carries them: one seat a guild, no power-ups,
 * a plain timed round, and nobody's last win.
 */
export function storyRoomBase(): Pick<RoomView, "seats" | "powerups" | "tokenRate" | "items" | "match" | "lastWinner"> {
  return { seats: 1, powerups: false, tokenRate: 0, items: defaultItems(), match: { mode: "timed", seconds: 120, target: 20, golden: false }, lastWinner: null };
}
