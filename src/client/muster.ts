// The loading screen's words: who the round is waiting for, and what the button that starts without them says.

import type { LobbyPlayer, WaitState } from "../engine/protocol.js";

/** The other players still loading or pending. One who has dropped out isn't waited for. */
export function othersWaited(players: readonly LobbyPlayer[], me: number): LobbyPlayer[] {
  return players.filter((p) => !p.bot && p.connected && p.id !== me && p.wait !== undefined && p.wait !== "ready");
}

/** "Pip", "Pip and Bo", "Pip, Bo and Kit", "Pip, Bo and 3 more". */
export function nameList(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? "";
  if (names.length <= 3) return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

export function waitingLine(mine: WaitState | undefined, others: readonly LobbyPlayer[]): string {
  if (mine === "loading") return "Loading the map";
  if (mine === "pending") return others.length ? "Press Ready when you're set to play" : "Everyone is waiting for you";
  return others.length ? `Waiting for ${nameList(others.map((p) => p.name))}` : "Starting";
}

export function startLabel(others: readonly LobbyPlayer[]): string {
  return others.length ? `Start without ${nameList(others.map((p) => p.name))}` : "Start now";
}
