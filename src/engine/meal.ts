// One way of eating for every offspring (the gameplay thread's draft, 31 Dec, under Ladi's ruling that they follow the same rules),
// on by default (the gameplay thread, 31 Dec); `?meal=0` on the page, the rooms' `meal` debug command or `LF_MEAL=0` in tests
// turns it off, to compare:
// - once one goes for a light it keeps to it while it can still sense it;
// - where several go for several lights, the nearest pair is matched first;
// - eating a loose light takes the hall's time (`secs`) and holds it there, taking nothing else, and the meal is drawn as it runs
//   down (StoryView.dusk.herd[].meal), so the player can see how long is left.
// The hall (server/house-night.ts) already eats this way; the beacon, the crossing and the street do with the flag on.
export const MEAL = { on: (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.LF_MEAL !== "0", secs: 10.5 };

/** How much of a meal is left (0..1, two places), for the herd's drawn meal. */
export const mealLeft = (until: number, tick: number, ticks: number) => Math.max(0, Math.min(1, Math.round(((until - tick) / Math.max(1, ticks)) * 100) / 100));
