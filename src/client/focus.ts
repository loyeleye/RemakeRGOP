// Which wisps focus mode and the pad's Staff button ring: only ones the player can see. A ring on a wisp off the screen is drawn
// for nothing, and a ring on one hidden by Darkness, mist or steam would give away where it is.
// No three.js or DOM here, so it can be tested on its own.

import { MIST_CLEAR } from "../engine/board.js";
import { mistBanks, steamOn, steamVents, type GameSnapshot } from "../engine/game.js";
import type { Shrine } from "../engine/maps.js";
import { POWER } from "../engine/powerups.js";

/** A round patch of the board, in tiles, by its middle. */
export interface Patch {
  x: number;
  y: number;
  r: number;
}

/**
 * What is lit while Darkness is down: the fire, your guild's wisps, any solar ones, and anyone with Solar on.
 * `at` is where each wisp is drawn, and `stood` where each lamplighter is.
 */
export function darkLights(snap: GameSnapshot, centre: { x: number; y: number }, me: number, at: (w: GameSnapshot["wisps"][number]) => { x: number; y: number }, stood = (p: { id: number; x: number; y: number }) => ({ x: p.x + 0.5, y: p.y + 0.5 })): Patch[] {
  const guild = snap.players.find((p) => p.id === me)?.guild;
  // The fire's own light: the brazier in the middle, or in Bonfire the fire itself, wherever it has got to.
  const bf = snap.bonfire, from = bf?.state === "moving" ? bf.from : undefined;
  const k = bf && from ? Math.max(0, Math.min(1, bf.travel / Math.max(1, bf.travelOf))) : 1;
  const fire = !bf ? centre : from ? { x: from.x + (bf.x - from.x) * k, y: from.y + (bf.y - from.y) * k } : bf;
  const out: Patch[] = [{ x: fire.x + 0.5, y: fire.y + 0.5, r: POWER.lightBrazier }];
  const solar = new Set((snap.power?.solar ?? []).map(([id]) => id));
  for (const w of snap.wisps) if (solar.has(w.id) || w.guild === guild) out.push({ ...at(w), r: solar.has(w.id) ? POWER.lightSolar : POWER.lightOrb });
  for (const p of snap.players) if (p.solar) out.push({ ...stood(p), r: POWER.lightWorn });
  return out;
}

const inside = (p: { x: number; y: number }, q: Patch) => Math.hypot(p.x - q.x, p.y - q.y) <= q.r;

/** The wisps nothing is hiding from this player: not out in the Darkness, nor deep in a mist bank or a cloud of steam. */
export function unhiddenWisps(snap: GameSnapshot, shrine: Shrine, me: number): GameSnapshot["wisps"] {
  const mine = snap.players.find((p) => p.id === me);
  const { mist, steam } = shrine.gimmicks, centre = shrine.board.center;
  const lights = snap.power?.dark?.in === 0 ? darkLights(snap, centre, me, (w) => ({ x: w.x + 0.5, y: w.y + 0.5 })) : null;
  const clouds: Patch[] = mist ? mistBanks(snap.tick, centre) : [];
  if (steam) steamVents(centre, steam, shrine.teams).forEach((v, i) => steamOn(snap.tick, steam.period, steam.on, i) && clouds.push({ x: v.x, y: v.y, r: steam.r }));
  if (!lights && !clouds.length) return snap.wisps;
  return snap.wisps.filter((w) => {
    if (lights && !lights.some((l) => inside({ x: w.x + 0.5, y: w.y + 0.5 }, l))) return false;
    // Close up, you see into a cloud (as the engine's own sight does).
    const close = !!mine && Math.max(Math.abs(w.x - mine.x), Math.abs(w.y - mine.y)) <= MIST_CLEAR;
    return close || !clouds.some((c) => inside(w, c));
  });
}

/**
 * The wisps the pad's Staff button can work in the player's mode, nearest first. Another guild's wisp counts only
 * while it can be seen, or the button's ring would lead you to it. (You always know where your own are.)
 */
export function staffChoices(snap: GameSnapshot, shrine: Shrine, me: number): { id: number; d: number }[] {
  const p = snap.players.find((q) => q.id === me);
  if (!p) return [];
  const rivals = snap.wisps.some((w) => w.guild !== p.guild);
  const seen = new Set(rivals ? unhiddenWisps(snap, shrine, me).map((w) => w.id) : []);
  return snap.wisps
    .filter((w) => w.rim === 0 && (p.mode === "push" ? !rivals || w.guild !== p.guild : w.guild === p.guild || (!!w.gold && w.kept === undefined)))
    .filter((w) => w.guild === p.guild || seen.has(w.id))
    .map((w) => ({ id: w.id, d: Math.max(Math.abs(w.x - p.x), Math.abs(w.y - p.y)) }))
    .sort((a, b) => a.d - b.d);
}

/** Is any of a ring of radius `r` round this point on a screen `w` by `h`? */
export const ringOnScreen = (c: { x: number; y: number }, r: number, w: number, h: number) => c.x > -r && c.y > -r && c.x < w + r && c.y < h + r;
