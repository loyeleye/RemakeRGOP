// How people play Dark Harvest, for its bots (Ladi, 23 Dec 2026): what tells the levels apart there. A person watches the
// ground round them and looks at the whole map only now and then, is slow to see a mask while busy with a wisp, keeps to
// ground they know, misses what is worth more, and doesn't see that they are losing until they are well behind.
// Read only in a harvest round (harvestThink in bot.ts). A style without habits knows its guild's whole map at all times.

export interface HarvestHabits {
  /** It keeps track of its guild's wisps, its mates' and the cart within this many tiles of itself. */
  aware: number;
  /** It looks the whole map over this many ticks apart (lowest, highest), or soon, when it knows of nothing to do. */
  glance: readonly [number, number];
  /** It remembers a wisp it can no longer keep track of for this many ticks. */
  recall: number;
  /** Chance, each time it goes hunting, that it heeds its guild's word of where a rival is. */
  word: number;
  /** 0 to 1: how much of a brazier's, an island's or a golden wisp's extra worth it takes into account. */
  sense: number;
  /** What it counts against a trip out of its favourite quarter (Harvest Cross) or off the island it is on (Lighthouse Point), in tiles. */
  settled: number;
  /** Points behind the leader before it sees that it has to take risks (POINT_SCALE times as many on Lighthouse Point, where scores run higher). */
  behind: number;
  /** A mask within this many tiles is one to get away from. */
  flee: number;
  /** Ticks before it notices a mask that has come into view, and up to how many more while its staff is on a wisp. */
  notice: number;
  busy: number;
  /** Chance, each wisp, that it clicks it from wherever it stands, and is drawn along after it to the wrong spot. */
  wrongSpot: number;
  /** Chance, each wisp, that it walks right up to it first, and then brings it in by short pulls. */
  closeUp: number;
  /** Chance, each wisp in an angle spot, that it knows the angle. */
  angles: number;
  /** As a mask: it makes out a rival within this many tiles (a mask's sight is HARVEST.maskSee, 10). */
  sight: number;
  /** As a mask on Lighthouse Point: chance, each time the beam comes round, that it thinks of the drowned road. */
  road: number;
  /** As a mask: how many times as long as a Hard bot it stays on ground with nobody to hunt. */
  linger: number;
  /** As a mask: the chance that it rests after a gaze, a dash, a meal or a dive, and for how many ticks. */
  rest?: { chance: number; ticks: [number, number] };
  /** As a gatherer: before each new move it stops to think for a random number of ticks in this range. */
  wait?: [number, number];
}

/** Scores on Lighthouse Point run about this many times as high as on Harvest Cross. */
export const POINT_SCALE = 3;
/** Once it sees that it is behind, a bot goes for a mask this many ticks sooner, and takes this share of the worth it used to miss into account. */
export const BOLD = { sooner: 80, sense: 0.5, flee: 2 } as const;

/** (Easy's pause is the one it has in every match type: BOT_EASY.wait.) */
export const HABITS_EASY: HarvestHabits = { aware: 14, glance: [90, 150], recall: 15, word: 0.2, sense: 0.15, settled: 14, behind: 30, flee: 6, notice: 2, busy: 5, wrongSpot: 0.35, closeUp: 0.3, angles: 0, sight: 7, road: 0.2, linger: 1.6, rest: { chance: 0.6, ticks: [4, 10] } };
export const HABITS_MEDIUM: HarvestHabits = { aware: 20, glance: [45, 90], recall: 30, word: 0.6, sense: 0.5, settled: 5, behind: 15, flee: 8, notice: 1, busy: 3, wrongSpot: 0.12, closeUp: 0.12, angles: 0.3, sight: 9, road: 0.45, linger: 1.3, rest: { chance: 0.35, ticks: [2, 5] }, wait: [1, 2] };
/** Hard looks the map over often and misses little, but it does have to look. */
export const HABITS_HARD: HarvestHabits = { aware: 32, glance: [15, 30], recall: 60, word: 1, sense: 1, settled: 0, behind: 5, flee: 9, notice: 0, busy: 0, wrongSpot: 0, closeUp: 0, angles: 1, sight: 10, road: 1, linger: 1 };
