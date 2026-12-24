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
  /** How many times as long as most it stays with a wisp that won't come, or with a rival who has got away. */
  stubborn: number;
  /** Chance, each time a mask gives it a fright, that it panics, and how: it freezes or runs the wrong way, or it runs for the light whatever is nearer. */
  panic: number;
  panics: "blind" | "light";
  /** It keeps off the places where it was caught this round. */
  learns: boolean;
  /** It expects the mask that rivals keep wearing, before it can see which one is coming. */
  expects: boolean;
  /** The last LATE.ticks of the round: it carries on as ever; or hurries and slips more; or protects a lead, and gambles without one. */
  late: "same" | "hurry" | "play";
  /** It goes for its next mask after this many times the usual gap. */
  maskGap: number;
  /** The personalities (TEMPERS) bots of this level are given, a different one to each of a guild while there are enough. */
  tempers: readonly Temper[];
  /** As a gatherer: before each new move it stops to think for a random number of ticks in this range. */
  wait?: [number, number];
}

/** Scores on Lighthouse Point run about this many times as high as on Harvest Cross. */
export const POINT_SCALE = 3;
/** Once it sees that it is behind, a bot goes for a mask this many ticks sooner, and takes this share of the worth it used to miss into account. */
export const BOLD = { sooner: 80, sense: 0.5, flee: 2 } as const;

/** The personalities every level has. */
const COMMON: readonly Temper[] = ["steady", "banker", "hunter", "rover", "homebody", "daredevil"];

/** (Easy's pause is the one it has in every match type: BOT_EASY.wait.) */
export const HABITS_EASY: HarvestHabits = { aware: 14, glance: [90, 150], recall: 15, word: 0.2, sense: 0.15, settled: 14, behind: 30, flee: 6, notice: 2, busy: 5, wrongSpot: 0.35, closeUp: 0.3, angles: 0, sight: 7, road: 0.2, linger: 1.6, rest: { chance: 0.6, ticks: [4, 10] }, stubborn: 1, panic: 0.4, panics: "blind", learns: false, expects: false, late: "same", maskGap: 1, tempers: [...COMMON, "bulldog"] };
export const HABITS_MEDIUM: HarvestHabits = { aware: 20, glance: [45, 90], recall: 30, word: 0.6, sense: 0.5, settled: 5, behind: 15, flee: 8, notice: 1, busy: 3, wrongSpot: 0.12, closeUp: 0.12, angles: 0.3, sight: 9, road: 0.45, linger: 1.3, rest: { chance: 0.35, ticks: [2, 5] }, stubborn: 1, panic: 0.35, panics: "light", learns: true, expects: false, late: "hurry", maskGap: 1, tempers: [...COMMON, "bulldog"], wait: [1, 2] };
/** Hard looks the map over often and misses little, but it does have to look. */
export const HABITS_HARD: HarvestHabits = { aware: 32, glance: [15, 30], recall: 60, word: 1, sense: 1, settled: 0, behind: 5, flee: 9, notice: 0, busy: 0, wrongSpot: 0, closeUp: 0, angles: 1, sight: 10, road: 1, linger: 1, stubborn: 1, panic: 0, panics: "light", learns: true, expects: true, late: "play", maskGap: 1, tempers: COMMON };

export type Temper = "steady" | "banker" | "hunter" | "rover" | "homebody" | "daredevil" | "bulldog";

/**
 * Personalities (Ladi, 24 Dec 2026): bots of one level differ in how they play, not in how well. Each gives with one hand
 * and takes with the other; rounds of one kind against the plain level come out about even.
 */
export const TEMPERS: Record<Temper, (h: HarvestHabits) => HarvestHabits> = {
  /** The level as it is. */
  steady: (h) => h,
  /** Follows its wisps well and handles them cleanly, but a mask catches it off guard, and it makes a poor one. */
  banker: (h) => ({ ...h, aware: h.aware * 1.15, wrongSpot: h.wrongSpot * 0.8, closeUp: h.closeUp * 0.8, notice: h.notice + 1, busy: h.busy + 2, panic: h.panic * 1.5, sight: h.sight - 1, maskGap: h.maskGap * 1.2 }),
  /** Sharp-eyed as a mask and quick to go again, but pays the map little mind. */
  hunter: (h) => ({ ...h, aware: h.aware * 0.9, sense: h.sense * 0.9, sight: Math.min(10, h.sight + 1), word: Math.min(1, h.word * 1.4), maskGap: h.maskGap * 0.8, panic: h.panic * 0.7 }),
  /** Looks about all the time and goes anywhere, but is careless with a wisp. */
  rover: (h) => ({ ...h, aware: h.aware * 1.1, glance: [h.glance[0] * 0.7, h.glance[1] * 0.7], settled: h.settled * 0.5, wrongSpot: Math.min(0.6, h.wrongSpot * 1.2 + 0.03), closeUp: Math.min(0.6, h.closeUp * 1.2 + 0.03) }),
  /** Keeps to its own ground and off trouble, knows its angles, and misses what goes on elsewhere. */
  homebody: (h) => ({ ...h, aware: h.aware * 0.85, settled: h.settled * 1.3 + 2, flee: h.flee + 1, wrongSpot: h.wrongSpot * 0.6, closeUp: h.closeUp * 0.6, angles: Math.min(1, h.angles + 0.2) }),
  /** Takes risks early and keeps a cool head, but lets masks come too close. */
  daredevil: (h) => ({ ...h, behind: Math.ceil(h.behind * 0.4), flee: Math.max(4, h.flee - 1), panic: h.panic * 0.4, notice: h.notice + 1 }),
  /** Easy and Medium only (Ladi, 24 Dec): never lets go of what it has begun, even with a mask on its way, but knows more angles. */
  bulldog: (h) => ({ ...h, stubborn: 3, busy: h.busy + 3, angles: Math.min(1, h.angles + 0.15) }),
};

/** The end of a round: how long it lasts (a minute), and by how many tiles farther a bot with a lead to protect keeps from masks. */
export const LATE = { ticks: 100, shy: 3 } as const;
/** In a hurry: it slips more, and sees less of what is coming. (It doesn't stop to think, either: see decide in bot.ts.) */
export const hurried = (h: HarvestHabits): HarvestHabits => ({ ...h, wrongSpot: h.wrongSpot * 2, closeUp: h.closeUp * 2, notice: h.notice + 1, flee: Math.max(4, h.flee - 2) });

/** Where it was caught: how many such places it remembers, how near one is too near, what a trip there counts against it (in tiles), and for how many ticks. */
export const BURNT = { most: 3, near: 10, cost: 12, ticks: 200 } as const;
/** How far off a landing is one to get away from, by the mask a bot expects: the needle eye is fast, the standard leaps, the cage hunts unseen, the fist is slow. */
export const EXPECT = { needle: 13, standard: 11, cage: 12, fist: 8 } as const;
