// The crew's camp, warm (Arc 1 Part 2, piece 1-2b, the camp walk). The place is the maps thread's camp, its
// own small place at the north end of the border road (Ladi, 29 Nov: "Yes" to a separate camp; project files
// sogni/lanternfall/production/places/crew-camp/build/camp.json, 29 Nov: rows, pieces, people, tap spots,
// nightshades, lamps). How it behaves is the gameplay thread's brief (gameplay/part2/camp-and-run2-brief.md,
// and for the new camp gameplay/part2/yard-runs-brief.md, "The camp walk in the new camp", 29 Nov). Words are
// the story thread's sheet (story/part2-lines-for-build.md): each line says FINAL (Ladi approved the wording)
// or DRAFT (shown with a small "draft" mark). Nothing is voiced.
//
// Board tiles: x east, y south, from the board's middle, which is the camp's (0, -60) in the maps thread's
// frame (the brazier yard's): add 60 to its y. There is no brazier here (the shrine's `noHearth`).

import { oyCoast, oyOutline } from "./offspring.js";

export { oyCoast as campCoast, oyOutline as campOutline };

/** A line as the story sheet has it: who says it (Rook's are thoughts), its words, and whether Ladi has approved them. */
export interface CampLine {
  who: string;
  text: string;
  final?: true;
}
const F = (who: string, text: string): CampLine => ({ who, text, final: true });
const D = (who: string, text: string): CampLine => ({ who, text });

/** The people, by the tags shown over them. Nobody says Rook's name; the crew go by what they do and the boy is "The boy". */
export const CREW = { outrider: "Outrider", cook: "The cook", lantern: "The lantern man", gate: "The gate one", lamp: "The lamp hand", boy: "The boy" } as const;

export const CAMP = {
  shrine: "warm-camp",
  title: "The crew's camp",
  /** Rook walks at 0.85 of his walk on the home island (the brief), so the whole camp's beat is that much slower. */
  slow: 0.85,
  /** Where everyone starts (the maps thread's people, rounded to tiles). The lantern man and the lamp hand sit on the seats by the fire. */
  rook: [-2, 0] as const,
  people: [
    { key: "outrider", name: CREW.outrider, at: [-3, -4] },
    { key: "cook", name: CREW.cook, at: [-5, -2] },
    { key: "lantern", name: CREW.lantern, at: [-6, -3], sits: true },
    { key: "gate", name: CREW.gate, at: [-2, 3] },
    { key: "lamp", name: CREW.lamp, at: [-6, -1], sits: true },
    // At the firelight's edge, about 7 from Outrider (the maps thread's DRAFT for Ladi).
    { key: "boy", name: CREW.boy, at: [3, 0] },
  ] as const,
  /** The goal shows after this many taps, or this many seconds (the brief). Its words are a gameplay PLACEHOLDER. */
  goal: { taps: 2, seconds: 25, text: "Talk to the Outrider at the gate" },
  /** When the goal shows, Outrider gets up and waits just inside the gate, two tiles in from the gateway, looking down the road (the gameplay thread, 29 Nov: so walking to him never takes Rook out). */
  post: [1, 3] as const,
  /** Where he looks from there: down the road. */
  postLooks: [0.5, 12] as const,
  /** He goes there by way of the open ground by the boy, pausing this many ticks, so the boy backs off in front of the player (the gameplay thread, 28 Nov). */
  outriderVia: { at: [0, 1] as const, pause: 2 },
  /** Outrider says his line by the fire unprompted, this many ticks in (the gameplay thread). */
  outriderSays: 2,
  /** Called over to the nightshades, the cook goes back once Rook is this far from them without tapping (build: two tiles back from the gateway). */
  cookLeaves: 10,
  /** The taps that don't add up: the yard tune ducks under the low note (the gameplay thread: the bar and the boy; the lantern is a normal tap). */
  wrongTaps: ["bar", "boy"] as string[],
  /** The boy keeps at least this far from Outrider (tiles), stepping away when he comes close. */
  boyKeeps: 4,
  /** Who wanders, how far from their place (tiles), and ticks between strolls (build). The cook, the two on the seats and Outrider stay. */
  wander: { who: ["gate", "boy"] as string[], range: 2, every: [10, 24] as const },
  /**
   * The gateway, the row (board y) of the gate's open half: he can walk into it and no further (the gameplay
   * thread, 29 Nov: no walking out in the walk, and no warmth rule in camp). His gateway thought plays when he
   * steps into it, and again if he tries to go on, this many ticks apart (build).
   */
  gateway: { row: 5, again: 6 },
  /**
   * The nightshades past the gate: within this many tiles of them (to their figures' edge, a tile in from where
   * they stand) they can be tapped, and the cook comes over. They stand where the road's light ends, 7 or 8
   * tiles down from the gateway, so only the gateway is that near (build; it was 3 on the old yard's apron).
   */
  shadeReach: 7,
  /** Ticks after her nightshade lines before the cook goes back to the fire (build). */
  cookBack: 8,
  /** Rook walks up to what was tapped and it answers when he is within this many tiles (either way) of where he stands for it. */
  reach: 1,
  /**
   * The tap spots (the maps thread's, less the washing line and the look-up spot, which are silent by the
   * story sheet and have no tap yet; the cook's bowl and the lantern are tapped on the cook and the lantern
   * man): the thing, where it is, where Rook stands, and what is said. People are tapped on their figure,
   * things here. The tap thoughts wait on the story thread's rewrite for the new camp.
   */
  taps: [
    { id: "fire", at: [-4, -2], stand: [-2, 0], first: [F("Rook", "Five of them, and the boy makes six.")] },
    { id: "bar", at: [-3.2, 3.4], stand: [-3, 2], first: [D("Rook", "They bar this every night, and tonight it stands open for me.")] },
    // Ladi's FINAL "Not without the kid." no longer fits the new yard (story/part2-lines-for-build.md, 29 Nov update); the story thread's DRAFT placeholder until Ladi rules.
    { id: "gateway", at: [0, 5], stand: [1, 5], first: [D("Rook", "Past those lamps I would not last the night.")] },
  ] as { id: string; at: [number, number]; stand: [number, number]; first: CampLine[]; again?: CampLine[] }[],
  /**
   * What the people say when tapped: the first tap, then later taps in turn. Where the story sheet ties one
   * of Rook's approved thoughts to them (the cook's bowl, the lantern weighed in a hand), it follows their
   * line on the first tap.
   */
  says: {
    outrider: { first: [D(CREW.outrider, "Eat. Nobody down here eats alone twice.")] },
    cook: { first: [D(CREW.cook, "Seconds? You fell a long way for stew."), F("Rook", "I'll eat, and I'll watch their hands while I do.")], again: [D(CREW.cook, "Seconds? You fell a long way for stew.")] },
    lantern: { first: [D(CREW.lantern, "Nice work, this. Sky-made."), F("Rook", "He weighed that like a man who means to sell it.")], again: [D(CREW.lantern, "Easy. I'm only looking.")] },
    gate: { first: [D(CREW.gate, "Gate's open if you fancy it. They don't come past the lamps. Mostly.")] },
    lamp: { first: [F(CREW.lamp, "Never met a sky man before. Is it true you lot eat every day?")] },
    // The boy has no line; on a later tap one of the crew speaks for him.
    boy: { first: [D("Rook", "He's not theirs.")], again: [D("crew", "Don't mind our lad. He doesn't talk much.")] },
  } as Record<string, { first: CampLine[]; again?: CampLine[] }>,
  /** At the nightshades: the cook's two lines once, then Rook's thought on a later tap. */
  shadesSay: { first: [D(CREW.cook, "Those? Nightshades. Been stood there since we lit up, the same four. Or five, I lose count."), D(CREW.cook, "They want whoever's got no light in him. Come away from the edge, your stew's going cold.")], again: [D("Rook", "They stop where the light stops.")] },
  /** Seven nightshades where the light stops (the maps thread's spots): three down the road past the gate, two past the north wall, one each past the east and west walls. */
  shades: [[-1, 12.7], [2.5, 12.5], [-4.5, 12.2], [-4, -12.6], [4, -12.8], [15.6, -2], [-15.6, 1]] as [number, number][],
  /** The ones past the gate, which can be walked up to (the first three). The hush is heard from these only, so the gate is where it is loudest. */
  gateShades: 3,
};

/**
 * The walk's board (the maps thread's walk rows, 33 by 28): open ground inside the walls and the gate's open
 * half; the walls, the wagons in the gaps and the lit ground past the walls solid. The maps thread's rows
 * also open the road past the gate to the light's edge; the walk shuts it (the gameplay thread, 29 Nov).
 * Their "#" (walls, wagons, lit ground) is "!" here, solid and drawn by nothing (the models draw it).
 */
export const CAMP_ROWS = [
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!......!.!..!!!...!!!!!!",
  "!!!!!..!!!..........!!!!!..!!!!!!",
  "!!!!!..!!!...........!!!...!!!!!!",
  "!!!!!.......................!!!!!",
  "!!!!!!.!!...!......!!!!!!!..!!!!!",
  "!!!!!!....!.!.!.........!!.!!!!!!",
  "!!!!!!......!!.............!!!!!!",
  "!!!!!!.!!.!.!.!............!!!!!!",
  "!!!!!.......!.1.........!!.!!!!!!",
  "!!!!!....................!..!!!!!",
  "!!!!!!.................!!!!.!!!!!",
  "!!!!!........!..........!!!.!!!!!",
  "!!!!!!!......!!!...!....!!!!!!!!!",
  "!!!!!!!!!!!!!!!!..!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
];

/**
 * Where each piece of the camp stands (the maps thread's walk pieces): board x, board y, yaw in degrees.
 * camp-walls is drawn in the maps thread's frame, so it stands 60 tiles south to land on the board.
 */
export const CAMP_PIECES: readonly { m: string; at: [number, number]; yaw?: number }[] = [
  { m: "camp-walls", at: [0, 60] },
  { m: "yard-gate-open", at: [0, 5], yaw: 180 },
  { m: "yard-gate-bar", at: [-3.2, 3.4], yaw: 180 },
  { m: "yard-wagon", at: [-12, -2.5], yaw: 90 },
  { m: "yard-wagon", at: [12, -1.5], yaw: -90 },
  { m: "yard-wagon", at: [6, -7.2], yaw: 0 },
  { m: "yard-tarp-awning", at: [-11, -2.5], yaw: 90 },
  { m: "yard-tarp-awning", at: [11, -1.5], yaw: -90 },
  { m: "yard-cook-fire", at: [-4, -2] },
  { m: "yard-log-seat", at: [-6, -3], yaw: 30 },
  { m: "yard-stump-seat", at: [-6, -1], yaw: 0 },
  { m: "yard-keg-seat", at: [-4, 0], yaw: 0 },
  { m: "yard-log-seat", at: [-2, -1], yaw: -60 },
  { m: "yard-stump-seat", at: [-2, -3], yaw: 0 },
  { m: "yard-keg-seat", at: [-4, -4], yaw: 0 },
  { m: "yard-washing-line", at: [6, -4] },
  { m: "yard-tarp-heap", at: [8.5, 2.4], yaw: 20 },
  { m: "yard-tarp-heap", at: [-8, -7.2], yaw: -15 },
  { m: "yard-crate", at: [-10, -8], yaw: 15 },
  { m: "yard-barrel", at: [-9, -8], yaw: 0 },
  { m: "yard-crate", at: [10, 3.5], yaw: -20 },
  { m: "yard-barrel", at: [-10, 3.5], yaw: 0 },
  { m: "yard-crate", at: [2, -8], yaw: 30 },
  { m: "yard-barrel", at: [11, -7], yaw: 0 },
  { m: "path-lamp", at: [-11, -8] },
  { m: "path-lamp", at: [11, -8] },
  { m: "path-lamp", at: [-11, 4] },
  { m: "path-lamp", at: [11, 4] },
  { m: "path-lamp", at: [-2.6, 4] },
  { m: "path-lamp", at: [2.6, 4] },
  { m: "path-lamp", at: [0, -8] },
  { m: "path-lamp", at: [-11, 1.5] },
  { m: "path-lamp", at: [11, -5.5] },
  // The road's first two lamps, outside the gate (border-road/build/pieces.json, "L0 camp gate").
  { m: "path-lamp", at: [-2.2, 5.6] },
  { m: "path-lamp", at: [2.2, 5.6] },
];

/** The camp's lights (the maps thread's): where, how high, what colour; the cooking fire flickers. */
/** `reach` (tiles) and `power`, where a lamp is stronger than the camp's own (the maps thread's L0 lights reach the road's end; the build's numbers). */
export const CAMP_LIGHTS: readonly { at: [number, number]; h: number; c: string; fire?: true; reach?: number; power?: number }[] = [
  { at: [-10.75, -8], h: 1.35, c: "#ffb468" },
  { at: [11.25, -8], h: 1.35, c: "#ffb468" },
  { at: [-10.75, 4], h: 1.35, c: "#ffb468" },
  { at: [11.25, 4], h: 1.35, c: "#ffb468" },
  { at: [-2.35, 4], h: 1.35, c: "#ffb468" },
  { at: [2.85, 4], h: 1.35, c: "#ffb468" },
  { at: [0.25, -8], h: 1.35, c: "#ffb468" },
  { at: [-10.75, 1.5], h: 1.35, c: "#ffb468" },
  { at: [11.25, -5.5], h: 1.35, c: "#ffb468" },
  { at: [-4, -2], h: 0.7, c: "#ff8a3c", fire: true },
  // The road's first lamps, just outside the gate (the maps thread's border-road L0 "camp gate"): they light the road to where the nightshades stand.
  { at: [-1.95, 5.6], h: 1.35, c: "#ffb468", reach: 12, power: 12 },
  { at: [2.45, 5.6], h: 1.35, c: "#ffb468", reach: 12, power: 12 },
];

/** Run 2's yard, warm (the old camp's pieces, the maps thread's warm-camp.json of 28 Nov, without the brazier, which the game draws): board x, board y from the yard's brazier, yaw in degrees. Run 2 is played here until it moves to the brazier yard's own board. */
export const WARM_YARD_PIECES: readonly { m: string; at: [number, number]; yaw?: number }[] = [
  { m: "yard-walls", at: [0, 0] },
  { m: "yard-stake", at: [0, -15] },
  { m: "yard-wall-stub", at: [-15.8, -13.2], yaw: 25 },
  { m: "yard-wall-stub", at: [-8.5, -13.6], yaw: -10 },
  { m: "yard-wall-stub", at: [8.5, -13.8], yaw: 40 },
  { m: "yard-wall-stub", at: [15.6, -8], yaw: 80 },
  { m: "yard-wall-stub", at: [-15.8, 1], yaw: 95 },
  { m: "yard-wall-stub", at: [15.8, 7], yaw: -75 },
  { m: "yard-wall-stub", at: [-15, 13.4], yaw: 150 },
  { m: "yard-wall-stub", at: [6, 13.4], yaw: 175 },
  { m: "yard-wall-stub", at: [15, 13.2], yaw: -140 },
  { m: "yard-crate", at: [-11, -9], yaw: 20 },
  { m: "yard-barrel", at: [-10, -9], yaw: 0 },
  { m: "yard-crate", at: [11, 9], yaw: -10 },
  { m: "yard-barrel", at: [10, 9], yaw: 0 },
  { m: "yard-crate", at: [-11, 9], yaw: 5 },
  { m: "yard-crate", at: [-3, -9], yaw: 40 },
  { m: "yard-barrel", at: [6, 9], yaw: 0 },
  { m: "yard-crate", at: [7, 9], yaw: 0 },
  { m: "yard-wagon", at: [-13, -5], yaw: 90 },
  { m: "yard-wagon", at: [-13, 4], yaw: 90 },
  { m: "yard-wagon", at: [13, -5], yaw: -90 },
  { m: "yard-wagon", at: [13, 4], yaw: -90 },
  { m: "yard-tarp-awning", at: [-12, -5], yaw: 90 },
  { m: "yard-tarp-awning", at: [-12, 4], yaw: 90 },
  { m: "yard-tarp-awning", at: [12, -5], yaw: -90 },
  { m: "yard-tarp-awning", at: [12, 4], yaw: -90 },
  { m: "yard-cage-cart", at: [-3, 8.6], yaw: 180 },
  { m: "yard-hood-pile", at: [-5.6, 9.3] },
  { m: "yard-tarp-heap", at: [-5.6, 9.3], yaw: 10 },
  { m: "yard-gate-open", at: [0, -11] },
  { m: "yard-gate-bar", at: [3.2, -9.4] },
  { m: "yard-cook-fire", at: [-7, 5] },
  { m: "yard-log-seat", at: [-9, 4], yaw: 30 },
  { m: "yard-stump-seat", at: [-9, 6], yaw: 0 },
  { m: "yard-keg-seat", at: [-7, 7], yaw: 0 },
  { m: "yard-log-seat", at: [-5, 6], yaw: -60 },
  { m: "yard-stump-seat", at: [-5, 4], yaw: 0 },
  { m: "yard-keg-seat", at: [-7, 3], yaw: 0 },
  { m: "yard-washing-line", at: [7.5, -8] },
  { m: "path-lamp", at: [-12, -10] },
  { m: "path-lamp", at: [12, -10] },
  { m: "path-lamp", at: [-12, 10] },
  { m: "path-lamp", at: [12, 10] },
  { m: "path-lamp", at: [-3, -10] },
  { m: "path-lamp", at: [3, -10] },
  { m: "path-lamp", at: [-12, 0] },
  { m: "path-lamp", at: [12, 0] },
  { m: "path-lamp", at: [-7, 9] },
  { m: "path-lamp", at: [8, -10] },
  { m: "path-lamp", at: [-0.2, 10.3] },
];

/** Run 2's yard's lamps (the maps thread's, 28 Nov): where, how high, what colour; the cooking fire flickers. */
export const WARM_YARD_LIGHTS: readonly { at: [number, number]; h: number; c: string; fire?: true }[] = [
  { at: [-11.75, -10], h: 1.35, c: "#ffb468" },
  { at: [12.25, -10], h: 1.35, c: "#ffb468" },
  { at: [-11.75, 10], h: 1.35, c: "#ffb468" },
  { at: [12.25, 10], h: 1.35, c: "#ffb468" },
  { at: [-2.75, -10], h: 1.35, c: "#ffb468" },
  { at: [3.25, -10], h: 1.35, c: "#ffb468" },
  { at: [-11.75, 0], h: 1.35, c: "#ffb468" },
  { at: [12.25, 0], h: 1.35, c: "#ffb468" },
  { at: [-6.75, 9], h: 1.35, c: "#ffb468" },
  { at: [8.25, -10], h: 1.35, c: "#ffb468" },
  { at: [0.05, 10.3], h: 1.35, c: "#ffb468" },
  { at: [-7, 5], h: 0.7, c: "#ff8a3c", fire: true },
  { at: [0.5, -14.4], h: 1.4, c: "#ffb468" },
];
