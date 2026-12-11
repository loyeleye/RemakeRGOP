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

/**
 * A line as the story sheet has it: who says it, its words, and whether Ladi has agreed them. A line of Rook's is a thought (a silent
 * bubble) unless it is `said`: then he says it aloud, as the crew do (the story thread's set of 7 Dec, story/part2-crew-final-set.md,
 * sent to be voiced and built on Ladi's go: "let's send these lines in to be voiced and built"). `toss`: the lantern man throws the
 * lantern back as this line ends, and the next line waits for the catch.
 */
export interface CampLine {
  who: string;
  text: string;
  final?: true;
  said?: true;
  toss?: true;
}
export const F = (who: string, text: string): CampLine => ({ who, text, final: true });
/** Rook, aloud. */
export const R = (text: string): CampLine => ({ who: "Rook", text, final: true, said: true });

/** The people, by the tags shown over them. Nobody says Rook's name; the crew go by what they do and the boy is "The boy". */
/**
 * How a speaker's or figure's name is printed (bubbles, captions, name tags). "Outrider" is his role in the crew, not a
 * name anyone gives him, so it is printed with the article, as "The boy" is (the story thread's draft, 1 Dec). The
 * name itself stays the key for his voice, his face and his figure.
 */
const SHOWN: Record<string, string> = { Outrider: "The Outrider" };
export const shownName = (who: string) => SHOWN[who] ?? who;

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
  /**
   * The walk in (the maps thread's part2-story-spots, plan 2, which Ladi approved on 1 Dec: "They do look right"): Rook comes
   * up the lit road and through the gate with the four who found him at the wreck (run 1's four lamps), who go to their
   * places; the cook and the boy are at the fire already. He has the controls from `to`, just inside the gate. The road is
   * shut to walking on this board, so the room walks them up it. `on: 0` starts everyone at their places, as before.
   * Who walks in and where they start on the road are the build's picks.
   */
  walkIn: {
    on: 1,
    /**
     * They stand on the road this long before setting off (s). 0: they are already walking when the camp comes up, each a step into
     * their stride (Ladi, 6 Dec: "it should show everyone mid stride rather than them starting to walk when you start the walk").
     */
    waitSec: 0,
    // Two abreast: both leaves of the gate stand open on this night (Ladi, 6 Dec: "Could you just open the right gate for this night?"; "Single file seems a little weird").
    from: { rook: [1, 10], outrider: [0, 10], lantern: [0, 8], lamp: [1, 8], gate: [0, 11] } as Record<string, readonly [number, number]>,
    to: [1, 3] as const,
  },
  /** The goal shows after this many taps, or this many seconds (the brief). Its words are a gameplay PLACEHOLDER. */
  goal: { taps: 2, seconds: 25, text: "Talk to the Outrider at the gate" },
  /**
   * The walk's end (plan 2): once the goal shows, his place a little apart from the fire can be tapped; he sits there, and
   * after `holdSec` the walk ends (night 1's picture, him looking up at the black, is the next piece). `seat: 0` is the
   * old end: Outrider goes to wait at the gate and a tap on him there ends it. The goal's words are the story thread's DRAFT
   * (1 Dec: he stands there, having no sitting clip, so they don't say "sit").
   */
  end: { seat: 1, at: [-2, 0] as const, /** The seat he sits on, from his place: the log beside it. */ sitOn: [0, -1] as const, looks: [-4, -2] as const, text: "Go to your place by the fire", holdSec: 1.6,
    /** Asked when he reaches his place, before he sits (Ladi, 2 Dec). The words are this thread's PLACEHOLDER. */
    ask: { text: "Sit down and eat?", choices: ["Sit down"], no: "Not yet" },
  },
  /**
   * The one picture inside the walk (plan 2: "still c6 plays here"; kept by the stills trim because only a close hand shows
   * the carelessness): the first tap on the lantern man, after his line, holds it for `hold` seconds, and Rook's thought follows.
   * Off since 2 Dec: Ladi could not see it held over the walk, so the picture is a wide strip over his line and Rook's thought
   * instead (client/panels.ts wideSlot).
   */
  still: { on: 0, tap: "lantern", slot: "part2-c6-v1", hold: 3 },
  /**
   * The lantern man throws Lumi's lantern back, on the map (Ladi, 7 Dec, to the story thread: "Just show the toss on the map"; no strip
   * for it). He has it in his hand from the walk in; when his first talk has been read it flies from his figure to Rook's over `sec`,
   * `up` tiles high at the top (Ladi: "a high arcing throw since Rook and the lantern man are very close to each other on the map"), and from then on hangs on Rook's hip. The lines round it are still the old ones: the story thread's
   * new ones are in now (the set of 7 Dec): it leaves his hand as his "Here." line ends. `on` 0: no lantern is drawn in the camp, as before.
   */
  toss: { on: 1, sec: 2.3, up: 3.4,
    /** The cast thread's clips (7 Dec): his "throw" lets go of it this long in (s); Rook's "catch" starts so that it lands in his left hand `land` into the clip, and his hand is at his hip at `hip`. */
    release: 0.5, land: 0.3, hip: 0.6, /** Drawn far larger than life so it reads at the camp's wide view: its height in his hand and in the air (tiles), and how brightly its brass is lit. */ held: 0.6, air: 1.0, lit: 1.6, /** A soft brass glint goes with it through the air (size in tiles, opacity). */ glint: [1.3, 0.55] as const },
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
    { id: "bar", at: [-3.2, 3.4], stand: [-3, 2], first: [F("Rook", "A bar that thick is for keeping something out.")] },
    { id: "gateway", at: [0, 5], stand: [1, 5], first: [F("Rook", "Past those lamps I would not last the night.")] },
  ] as { id: string; at: [number, number]; stand: [number, number]; first: CampLine[]; again?: CampLine[] }[],
  /**
   * As they come in at the gate (the set's V1 and V2): Outrider waves him in and Rook thanks him, before he has the controls.
   */
  welcome: [
    F(CREW.outrider, "Come in, friend, come on in. It isn't much of a camp, I'll tell you that now, but the fire's real and the cook's better than we deserve. Go and get a bowl from her."),
    R("Thank you. I wouldn't have made it till morning."),
  ] as CampLine[],
  /**
   * What the people say when tapped: the first tap, then later taps (the set of 7 Dec, section 1; every line agreed by Ladi, so none
   * carries the draft mark). While a talk of more than one line is being read he stays for it.
   */
  says: {
    outrider: { first: [F(CREW.outrider, "Go on and eat, friend. We can talk when you've got something in you.")] },
    cook: { first: [F(CREW.cook, "Eat that while it's hot."), R("I'll work for it."), F("Rook", "I'll eat, and I'll watch their hands while I do.")], again: [F(CREW.cook, "There's more when that's gone. I don't send anybody to bed hungry.")] },
    // Talking to him is optional (Ladi, 7 Dec: "Keep, should still be optional"). He throws the lantern back on "Here."; Rook's line is right on the catch.
    lantern: {
      first: [
        F(CREW.lantern, "This is good work. The cage is all one piece, I can't find a join in it anywhere. Who makes these?"),
        F("Rook", "He weighed that like a man who means to sell it."),
        R("They're made that way at home. I'd like it back."),
        F(CREW.outrider, "Now, that's his. Give it back to the man."),
        { ...F(CREW.lantern, "I'm giving it back. I only wanted a look at how it's put together. Here."), toss: true },
        R("Please don't throw it."),
        F(CREW.lantern, "It's brass, what harm?"),
      ],
      again: [F(CREW.lantern, "If it ever needs mending, bring it to me. I'd like to see inside it.")],
    },
    gate: { first: [R("Do those shapes ever come inside the lamps?"), F(CREW.gate, "Not so far. If they ever do, I'm not standing here to argue with them. I've told him that.")], again: [F(CREW.gate, "I bar this when the last one's in. After that I don't open it, not for you and not for anybody.")] },
    // A second tap: her squeezebox, a few unresolved chords, once (client/part2-sfx.ts; Ladi's yes on the gameplay thread's card, 30 Nov 1:10 PM).
    // After that she has nothing more tonight. Rook's "..." is a bubble with no voice (Ladi, 7 Dec).
    lamp: { first: [F(CREW.lamp, "Never met a sky man before. Is it true you lot eat every day?"), R("Every day, and twice when the work's heavy."), F(CREW.lamp, "Twice. And you fell out of a place like that? I'd have held on."), R("...")], again: [] },
    // The boy has no line: he turns to Rook and away again (CAMP.boyTurn); on a later tap the cook speaks from the fire.
    boy: { first: [F("Rook", "He sits apart from all of them.")], again: [F(CREW.cook, "Let him alone. He'll talk when he's got something to say.")] },
  } as Record<string, { first: CampLine[]; again?: CampLine[] }>,
  /** Tapped the first time, the boy's figure turns to face Rook for `to` seconds, then away from him for `away` (the build's numbers). */
  boyTurn: { to: 2.5, away: 3 },
  /** After a voiced line's take, this long before the next line (seconds; the build's, as the day's). */
  breath: 0.4,
  /** At the nightshades: the cook's two lines once, then Rook's thought on a later tap. */
  shadesSay: { first: [F(CREW.cook, "Those are nightshades. They come when we light the lamps and they stand there till morning. You'll get used to them."), F(CREW.cook, "They want anybody that's got no light in him. You come away from that edge and finish your supper.")], again: [F("Rook", "They stop at the last lamp, and that lamp is trimmed wrong.")] },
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
 * The seats by the fire (Ladi, 6 Dec: "Since the crew all sits so much - could we just draw sitting rigs/idle animations on their designated
 * seats"): each seat model's top above the ground, by the cast thread's measure of them (6 Dec), and the top of whatever seat stands
 * on a tile (camp tiles from the middle), if one does.
 */
export const SEAT_TOPS: Record<string, number> = { "yard-log-seat": 0.52, "yard-stump-seat": 0.42, "yard-keg-seat": 0.44 };
export function seatTop(at: readonly [number, number]): number | undefined {
  const s = CAMP_PIECES.find((q) => SEAT_TOPS[q.m] !== undefined && q.at[0] === at[0] && q.at[1] === at[1]);
  return s && SEAT_TOPS[s.m];
}
/** Who is sitting: everyone of `who` standing on a seat's tile (board tiles; `c` is the board's middle), with that seat's top. */
export function sitActs(who: readonly { id: number; pos: { x: number; y: number } }[], c: { x: number; y: number }) {
  const out: { id: number; act: string; top: number }[] = [];
  for (const p of who) {
    const top = seatTop([p.pos.x - c.x, p.pos.y - c.y]);
    if (top !== undefined) out.push({ id: p.id, act: "sit", top });
  }
  return out;
}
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
