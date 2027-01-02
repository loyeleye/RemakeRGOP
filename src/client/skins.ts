// The player's own skins, in this browser: what they have earned, and which one they wear in multiplayer and practice.

import { EARNED, SKINS, skinById, type SkinDef } from "../engine/skins.js";

const KEY = "lanternfall.skins";
/** The open walk's carved stone was kept under a key of its own before it earned anything: whoever has it already has its reward. */
const STONE = "lf-egg-stone";

interface Kept {
  /** What has been done (EARNED). */
  earned: string[];
  /** The skin worn, or nothing for the guild robe. */
  wear?: string;
}

function load(): Kept {
  const out: Kept = { earned: [] };
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    if (Array.isArray(k?.earned)) out.earned = k.earned.filter((e) => typeof e === "string");
    if (typeof k?.wear === "string") out.wear = k.wear;
    if (localStorage.getItem(STONE) === "1" && !out.earned.includes(EARNED.openWalk)) out.earned.push(EARNED.openWalk);
  } catch {
    /* storage blocked or bad: nothing earned */
  }
  return out;
}

function save(k: Kept) {
  try {
    localStorage.setItem(KEY, JSON.stringify(k));
  } catch {
    /* storage blocked: kept for nothing */
  }
}

/** Has this been done here (EARNED)? For anything else that the same feat unlocks, such as a map. */
export function hasEarned(what: string): boolean {
  return load().earned.includes(what);
}

/** Something was done that earns skins: kept, and the skins that are new with it. None the second time. */
export function earn(what: string): SkinDef[] {
  const k = load();
  if (k.earned.includes(what)) return [];
  k.earned.push(what);
  save(k);
  return SKINS.filter((s) => s.from === what);
}

/** The skins this player can wear. With the testing tools on, all of them. */
export function ownSkins(all = false): SkinDef[] {
  const k = load();
  return SKINS.filter((s) => all || (!!s.from && k.earned.includes(s.from)));
}

/** The skin worn, if it is still theirs. */
export function wornSkin(all = false): string | undefined {
  const s = skinById(load().wear);
  return s && ownSkins(all).includes(s) ? s.id : undefined;
}

export function wearSkin(id: string | undefined) {
  save({ ...load(), wear: id });
}
