// Arc 1 Part 2, runs 5 and 6: the wayside fires on the road to the city (server/wayside.ts plays them).
// Every number here is the gameplay thread's placeholder and a dial (part2-runs5-9-build-brief.md and
// part2-runs5-9-gameplay-v3.md, 1 Dec, on its branch), unless marked the build's. The places are the
// maps thread's draft 2 (docs/lanternfall/maps/part2-after-run4/build/wayside-fire.json and culvert.json,
// 1 Dec), nothing in them seen by Ladi. Board tiles: x east, y south, from the brazier.

export const RUN5 = {
  shrine: "wayside",
  title: "The first wayside fire",
  /** Bank 8 before the glass runs out (ticks; 0.6 s each). Was 12 in 200: Ladi played it, "Run 5 is too hard" (1 Dec), then "increase the time by 20 ticks and decrease the required orbs to 8". Glass 320 with every round opening over the stream (gameplay's bots, 1 Dec). */
  banks: 8,
  glass: 320,
  /**
   * Dusk (the maps thread's): a tile is lit while its distance from the road's centre line, or from the
   * brazier's rim, is under the half-width, which shrinks evenly from `start` to `end` over the glass. The
   * road's line goes dark last, so the way stays readable.
   */
  dusk: { start: 24, end: 3.5, rim: 1.5 },
  /** The road's centre line: x = at + amp * sin((y + 16) / 32 * pi * turns). */
  road: { at: -6, amp: 1.8, turns: 1.2 },
  /** Six lights at a time (was three; the same fix) on lit ground, never within `margin` tiles of the dark's edge, nor nearer the brazier than `least`. */
  wisps: 6,
  margin: 2,
  least: 4,
  respawnPause: 6,
  /** The shard in his fist: open, a lit pool of this radius and pulls of this reach; covered, dark and no pulls. Open at the start. */
  shard: { pool: 4, reach: 6, open: 1 },
  /** Heavy lights (engine/heavy.ts): `all` 1, every light here is one (Ladi, 5 Dec); `firstRoundCovered` 1, the first round starts with the shard covered, so his first pull fails and teaches it. */
  heavy: { all: 1, firstRoundCovered: 1 },
  /** As run 1: a push aimed within this many degrees of the fire goes on into it. */
  pushHome: 40,
  homeBend: 3,
  /** The light round a loose wisp (tiles), as run 1. */
  glow: 1.5,
  /** The fire's own lit circle grows from `first` to `full` tiles over the banks (the build's). */
  fire: { first: 1.5, full: 4 },
  /** A wisp resting in the dark dims for `dim` ticks, then sleeps (unseen, can't be reached); one put down after a pull rests `flight` ticks first. His open pool wakes it. */
  sleep: { dim: 3, flight: 4 },
  /** Run 1's three warmth marks, one back a bank; at none the fire goes and the round starts again. */
  warmth: 3,
  /** The nightshades: this many stand at the dark's edge, both sides of the road; the rest are run 1's numbers. */
  shades: { count: 6, edge: 0.6, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3 },
  /**
   * Where everyone is when the run starts. Solenne stands with her back to the brazier, keeping watch down the road they came
   * by, the whole run, and says nothing about it; Fen stands at the brazier making dinner, and looks to the nearest lit light
   * (Ladi's ruling to the story thread, 2 Dec 1:06 PM PT, staged by the gameplay thread; her spot and which way the road
   * they came by lies, south, are this thread's picks).
   */
  rook: [-2, 0] as const,
  solenne: [-4.4, 3.4] as const,
  watch: [-6, 14] as const,
  /** Her words before the run, once, never on a retry (Ladi's wording, 2 Dec; a draft caption; voiced, a placeholder take Ladi has not heard). */
  line: { who: "Solenne", text: "You walk with us, you light the fires." },
  /** The first round waits this long for her line (its clip is 2.6 s): the glass does not run and nobody moves, so the player loses no time to her terms (the gameplay thread, 2 Dec). */
  lineSec: 2.6,
  /**
   * Fen's pot (the cast thread's stewpot, set in front of him as he faces the brazier): cold while the brazier is dead,
   * steaming from `steam` banks, bubbling from `bubbleShare` of the run's banks, and livelier with every bank between
   * (Ladi to the cast thread, 2 Dec: "it can start bubbling the more Rook fuels the pot").
   */
  pot: { steam: 1, bubbleShare: 0.75 },
  fen: [3.4, 0.4] as const,
  /** A warning once, this many ticks before the glass runs out; the bell repeats every `every` ticks over the last `last` (the gameplay thread: one-shot warnings, end-only bells). */
  warn: 60,
  bell: { last: 30, every: 4 },
  /** The round going: this long black before it starts again; the end: this quiet before the next piece (s, the build's). */
  closeSec: 2.2,
  endSec: 3,
  /**
   * Her impatience (v4): the first time he goes the long way round, by the footbridge, on the first round only, she turns to
   * watch him. Her one "..." comes when the first far-bank light he is bringing home is within `near` tiles of the brazier's
   * rim, so the player is looking at the fire (Ladi, 1 Dec); she looks back at the dark `after` ticks later. At the "...",
   * Fen looks at her for `fen[0]` ticks, then at Rook for `fen[1]`. If he never brings one home, there is no "...". The build's.
   */
  impatience: { near: 5, after: 5, fen: [2, 3] as const },
  // The first round's lights are all over the stream until he banks one (server/wayside.ts farOnly; Ladi, 1 Dec). No dial.
};

/**
 * The maps thread's rows (wayside-fire.json, runs v4, 1 Dec: the stream and the footbridge), translated for the engine: the
 * road and paving as pale flags (":"), the scrub as plain ground ("."), the stream as water ("~", the water law: no light
 * carries a wisp over it and nobody walks it), the footbridge as flags (":"), the wall stubs, rubble and milestone solid
 * ("#"), Rook's start ("1"); its wisp spots ("w") are open ground, kept in RUN5_SPOTS. Two columns of scrub added on the
 * east, so the brazier stays the board's middle.
 */
export const RUN5_ROWS = [
  "............:::::...........~~~..........",
  "............:::::...........~~~...#......",
  "............:::::...........~~~..........",
  ".............:::::...........~~~.........",
  ".............:::::...........~~~.........",
  ".............:::::...........~~~.........",
  ".............:::::...........~~~.........",
  ".............:::::.........#.~~~.....#...",
  ".............:::::...........~~~.........",
  ".....#......#.:::::......#...~~~.........",
  "..............:::::#.........~~~.........",
  ".#.......#....::::::::##.....~~~.........",
  "..............::::::::::##...~~~.........",
  "..............:::::::::::#...~~~.........",
  "..............:::::::::::#...~~~.........",
  "..............:::::BBB::::...~~~.........",
  "..............::::1BBB::::...~~~.........",
  "..............:::::BBB:::#...~~~.........",
  "..............:::::::::::#..~~~..........",
  ".............::::::::::::#..~~~..........",
  ".............:::::::::::#...~~~..........",
  "..........#..:::::.:::#.....~~~..........",
  ".............:::::..........~~~..........",
  ".............:::::....#....~~~...........",
  ".............:::::.........~~~...........",
  "............:::::....#.....~~~...........",
  "............:::::..........~~~...........",
  "....#.......:::::..........~~~...........",
  "............:::::..........~~~...........",
  "............:::::..........:::...........",
  "...........:::::...........:::...........",
  "...........:::::...........~~~...........",
  "...........:::::...........~~~...........",
];

/** The maps thread's twenty wisp spots (board tiles from the brazier): ten on the near bank, then ten over the stream. */
export const RUN5_SPOTS: readonly [number, number][] = [
  [-14, -8], [-10, 9], [-14, 9], [-8, -5], [-14, -3], [-17, 6], [-19, 4], [-14, 2], [-19, -11], [7, -5],
  [16, -3], [14, -5], [15, -8], [12, -14], [17, 1], [15, 9], [16, -12], [13, 6], [17, 5], [14, 3],
];

/** The footbridge (tiles from the brazier): the one way over the stream, a long walk from the fire. */
export const RUN5_BRIDGE: readonly [number, number][] = [[7, 13], [8, 13], [9, 13], [7, 14], [8, 14], [9, 14]];

/** The half-width of the lit ground after `tick` ticks of the glass. */
export function duskHalf(tick: number, R = RUN5) {
  const k = Math.max(0, Math.min(1, tick / R.glass));
  return R.dusk.start + (R.dusk.end - R.dusk.start) * k;
}

/** How far a point (tiles from the brazier) is from what holds the last light: the road's centre line or the brazier's rim. Lit while under duskHalf. */
export function duskDist(x: number, y: number, R = RUN5) {
  const cl = R.road.at + R.road.amp * Math.sin(((y + 16) / 32) * Math.PI * R.road.turns);
  return Math.min(Math.abs(x - cl), Math.hypot(x, y) - R.dusk.rim);
}

/** The fire's own lit circle after `banks` banks (tiles; 0 before the first). */
export function run5Fire(banks: number, R: { banks: number; fire: { first: number; full: number } } = RUN5) {
  return banks <= 0 ? 0 : R.fire.first + ((R.fire.full - R.fire.first) * (Math.min(banks, R.banks) - 1)) / Math.max(1, R.banks - 1);
}

export const RUN6 = {
  shrine: "culvert",
  title: "The second wayside fire",
  /**
   * v5 (Ladi, 1 Dec 11:34 AM: "Yes, build it"): banking 12 no longer wins; the win is driving the offspring off. 12 is the
   * fire's full size (the pips and the fire's circle). Fen's banks count. No glass: it is not checked in run 6 (the glass
   * was dropped once it arrives, and its coming is set by her warning, so it never ran out first); kept for the view.
   */
  banks: 12,
  glass: 250,
  /** Lights at a time, at the spots below (the reeds, the near bank and the far bank over the arch), never nearer the brazier than `least`. 5, was 4: the same light-supply fix. */
  wisps: 5,
  least: 4,
  respawnPause: 6,
  /** `dim`: covered, its glow takes this many ticks to go (4, 2.4 s: Ladi's "2-3 seconds like in run 4", whose own is 3), and the offspring still goes by it until it has. */
  shard: { pool: 4, reach: 6, open: 1, dim: 4 },
  /** Heavy lights: `all` 1, every light here is one, the far-bank cluster and the boy's too (her sweep and his hands still move them). */
  heavy: { all: 1, firstRoundCovered: 0 },
  pushHome: 40,
  homeBend: 3,
  glow: 1.5,
  fire: { first: 1.5, full: 4 },
  sleep: { dim: 3, flight: 4 },
  warmth: 3,
  /** The nightshades: this many, standing in the maps thread's dark zones (the two exits and the far bank's south-west corner); run 1's hold numbers. */
  shades: { count: 5, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3 },
  /**
   * The offspring: the Part 2 fight's (OFFSPRING.it's size, speeds, reach and eating times), coming in by one of the two
   * exits, picked at random each round, `heard` ticks after the sound at that exit (v5: when is set by her warning, below).
   * Open, it comes for him; covered, the nearest food: a loose lit light, or the fire for `flare` ticks after a bank, or
   * while the fire is `big` banks or more (her pull makes it so), with `draw` tiles taken off the fire's distance then;
   * no food, the brightest person, her in the hide. It turns on the spot before it moves: `turn` degrees a tick, moving
   * only once it is within `moveArc` of its way (run 4's numbers, OFFSPRING.it). `slow` and `speed` were 0.6 and 1.5 until
   * Ladi, 3 Dec 11:46 AM: "the offspring should walk faster".
   */
  offspring: { heard: 2, size: 5, slow: 0.9, speed: 1.8, reach: 0.8, reachBrazier: 2.5, eatLoose: 3, eatBanked: 6, flare: 10, full: 10, big: 4, draw: 6, turn: 45, moveArc: 35 },
  /**
   * v5, her warning and the hide (the story thread with Ladi, 1 Dec 11:58 and 11:59 AM; the build's numbers). Every round,
   * retries too, at tick `turnAt` on the calm board she stops and turns to face the exit it will use, `face` ticks (the
   * camera nudges to her, Rook turns his head). Then her one pull over the water (R35): her glove off (sun.gloveoff), every
   * lit loose light on the board but the one Fen carries (Ladi, 12:03 PM: "grab all visible orbs"), the far-bank cluster's too,
   * comes in at once at sun.speed and banks, the fire big; her line as it starts. They come back from `after` ticks on.
   * Glove on (sun.gloveon), she walks to Fen at `walk` tiles a tick, takes him by the shoulder, and they walk to the hide in
   * the tunnel mouth at `lead`; there he drops the light he carries at `drop` (from the hide), still lit. The tell starts
   * `tellLead` ticks after she takes him, while they walk: the nightshades pull back and go, the `dim` loose lights nearest its
   * exit dim, the stream stops reflecting. At the hide the two stills, the first round only; the sound at the exit `sound`
   * ticks after the hide (after the stills), and it is in `offspring.heard` after. Ladi, 1 Dec 12:27 PM: "the gap between
   * her talking and the offspring coming is very long"; the gameplay thread's overlap (walk 2, lead 2, tell from her
   * taking him, the sound at the hide, in 2 after). From her turn the boy comes to meet her halfway at `meet` tiles a tick; empty-handed, he first
   * takes the nearest lit light within `grab` tiles (her sweep leaves it him), so he has one to drop at the hide. It turns to the hide and holds `look` ticks, then follows R2. Food within `hideNear` of the
   * hide, or the hide itself, reached: she holds its eye `eye` ticks and the round is lost.
   */
  v5: { turnAt: 40, face: 3, after: 6, walk: 2, meet: 1, grab: 8, lead: 2, hide: [-16, -8] as [number, number], drop: [2, 3] as [number, number], tellLead: 0, sound: 0, dim: 2, look: 4, hideNear: 4, eye: 4 },
  /**
   * The far-bank cluster (the maps thread's culvert.json `cluster`, 9553f7f): four lights always there, in the pocket by the
   * drain grate behind the water, each with a clear straight line over the stream to the fire, kept filled until her sweep
   * (each that goes comes back to its spot). Tiles from the brazier. They are extra to `wisps`.
   */
  cluster: { tiles: [[10, 13], [11, 13], [10, 14], [11, 14]] as [number, number][] },
  /**
   * Driving it off (run 4's wound and tears): he opens the shard behind it (within `near` tiles of its back edge, at least
   * `behind` degrees round from its face; run 4's OFFSPRING.wound), and that strikes its back: a tear. One strike each time
   * he opens. After `tears` (run 4's OFFSPRING.hunt.tears) it bolts back out the exit it came by at `bolt` tiles a tick, and
   * that is the win. Opening turns it toward him (an open shard outranks food), on the spot, at `offspring.turn`.
   */
  // Ladi, 2 Dec, 11:51 PM PT: "3 hits isn't a lot ... make it 5 hits and it leaps after every 2 hits on its back": after every
  // `leapEvery`th tear short of the last it leaps (its own leap, the tell first), whether or not he covers the shard.
  // Ladi, 3 Dec, 11:48 AM PT: "You can beat run 6 too easily by covering and uncovering the shard right under the offspring":
  // a tear whips it round to face him (so he has to get behind it again), and no strike lands for `again` ticks after one.
  // Ladi, 5 Dec, 7:16 PM PT: "the jump and then scan immediately makes run 6 not winnable. I think if he's hit he should jump far like
  // he does in run 4": that leap after a tear lands at least `far` tiles from Rook (run 4's boltMin, 9; 0: onto him, as before), and it
  // stands there `away` ticks with no eye before it comes back.
  // 5 Dec, later: with a leap only after every second tear the hits between left it whipped round on him with its eye open while the
  // covered shard still glowed (`shard.dim`), and no careful bot got through. So `leapEvery` is 1: the far leap follows every tear,
  // which is what Ladi's line says ("if he's hit").
  // Ladi, 5 Dec, 7:47 PM PT: "The run 6 offspring should have a 50% chance to do a very far jump to basically the other side of the map":
  // `wide` is that chance for each far leap (0: never), to the dry ground farthest from him; it is `wideTicks` longer in the air.
  /** Under its body Rook is thrown clear, as in run 3 (OFFSPRING.knockdown's aside and down; Ladi, 11 Dec). 0: off. */
  under: 1,
  strike: { near: 2, behind: 110, tears: 5, bolt: 0.6, leapEvery: 1, again: 6, far: 9, away: 4, wide: 0.5, wideTicks: 2 },
  /**
   * The fight (Ladi, 31 Dec 11:16 AM: "just replace the old version, no need for a switch"; `on: 0` is the old fight, kept only for its tests). The rework: Ladi picked "Pull the light out while it eats", 31 Dec 9:27 AM; the gameplay thread
   * settled the rules at 9:45 AM, every number its draft). It comes in carrying `carry` lights. The strike is opening the shard
   * in its back half (`behind` degrees or more round from its face) within `reach` of its back edge while it eats: its meal
   * breaks and it turns on him as an open shard does, and run 4's loose wound is open. A tap on its back in `reach` pulls
   * (`pull` ticks a light, run 4's), and the light settles a tile or two off him, lit (a pulled light comes to the one
   * pulling; the gameplay thread, 31 Dec 10:03 AM), a heavy light of this board. The wound shuts at `tears` torn or when he covers, and it leaps far (the strike's far
   * leap), away `away` ticks (18: the smallest at which a steady stand-in banked both torn lights in 3 of 4 times away; 31 Dec). Each light it eats puts one back, never past `carry`; empty, it bolts. Its pace is
   * Ladi's step and limit: `start`, `step` more a light eaten, never past `cap` of his (1 tile a tick). Once it is in, no
   * light comes back (the supply closes): idle, it eats the fire down, then goes for the light by the hide.
   * Its back opens only while it drinks at the fire (the gameplay thread's change, 31 Dec 9:52 AM, a draft: never banking won
   * as often as banking). `loose`: lights a loose meal's opening allows (0, none; the story thread's middle way is 1). `draw`:
   * how much nearer a big fire seems to it than it is (offspring.draw, 6); only with no lit loose light in its sight, since
   * such a light always comes first in pull mode (the canon order, the gameplay thread 31 Dec 9:58 AM).
   * `turn`: its turn (degrees a tick) with the wound open, as it turns on him. At its usual 45 (offspring.turn) its eye caught
   * every stand-in before a second pull (31 Dec), so 20 here, my stand-in for the gameplay thread's call.
   */
  pull: { on: 1, carry: 5, behind: 90, reach: 8.5, pull: 2, tears: 3, away: 18, start: 0.9, step: 0.05, cap: 0.95, turn: 20, loose: 0, draw: 6 },
  /**
   * Its leap (Ladi, 1 Dec 2:35 PM: "It's a bit too easy to juke around the offspring by spinning around him still. He needs
   * the ability to jump if he's been turning for a few seconds"): run 4's lunge. After `spin` ticks in a row turning after
   * him (to face him, or its eye tracking him) without catching him, it gathers `tell` ticks facing him (covering the shard
   * calls it off), then leaps over `ticks` to land facing him, its edge `land` tiles short of him, on dry walkable ground
   * (run 4's angles; never within v5.hideNear of the hide; no spot, no leap). The landing itself never catches. Covering the shard or a strike sets the count back to 0.
   * Ladi, 1 Dec 3:02 PM ("He shouldnt insta kill after a jump. He needs to have the charge after the jump so there's
   * affordance"): it lands facing him and its eye turns as usual (`eye.ticks`) before its gaze can catch him.
   * `on` 0 turns it off (?leap=0, for Ladi to record the circling juke).
   */
  // `rest` (the same message): landed by him from its own leap, it stands this many ticks before its eye starts to turn (3; 0: at once, as before).
  leap: { on: 1, spin: 5, tell: 2, ticks: 3, land: 1.5, rest: 3 },
  /**
   * Its eye, in place of the touch (Ladi, 1 Dec 12:32 PM: "The offspring kill on touch is unexpected because he did the
   * light distortion for all of round 4 ... less channel time, bigger radius"): run 4's eye (OFFSPRING.eye, its doc there),
   * harsher. It turns in 2 ticks (was 3), and catches within 8 tiles of its front (range + slack, was 6) in 45 degrees
   * either side (was 35). The rest as run 4's. Caught, she holds its eye (`v5.eye` ticks) and the round is lost.
   * Ladi, 1 Dec 2:22 PM ("have it flash when you are within 2 to 6 tiles away. It has to walk right up to you which is
   * easy to lure right now"): it starts turning once he is within `range` 6 of its edge (was 1.5), catch still at 8.
   */
  eye: { ticks: 2, cone: 45, aim: 15, range: 6, slack: 2, track: 8, hold: 5, sweep: 15 },
  /** Fen: by himself, from his patch in the reeds, he takes the nearest lit loose light within `near` tiles and carries it to the brazier's west rim at `speed` tiles a tick. */
  fen: { near: 4, speed: 0.5 },
  /** Her save: she steps in for the boy, this long, before the fire goes (ticks, the build's). */
  saveTicks: 4,
  /**
   * Her pull over the water (v5: the cluster, every round, after her warning): her glove off (`gloveoff` ticks), the lights
   * straight over the stream at `speed` tiles a tick until each is on the rim (it banks), her glove on (`gloveon`): the
   * cast thread's clips, in ticks. Fen stares at her hand `stare` ticks, holds his own out over the water `reach` ticks. Speed 4,
   * was 2: Ladi found the wait from her line to its coming too long (1 Dec 12:27 PM).
   */
  sun: { gloveoff: 2, speed: 4, gloveon: 2, stare: 3, reach: 4 },
  rook: [1, -2] as const,
  solenne: [2.4, 2.4] as const,
  fen0: [-2, -1.5] as const,
  warn: 60,
  bell: { last: 30, every: 4 },
  closeSec: 2.2,
  endSec: 3,
};

/**
 * The maps thread's culvert (culvert.json), translated: the basin's flags, the exits' ground, the reeds and the fallen arch
 * as open ground ("."), the stream as water ("~", the water law: no light carries a wisp over it and nobody walks it), the
 * apron's parapet, fallen blocks, embankment, wall and grate solid ("#"), Rook's start ("1"). Padded with open sky, 11 rows
 * north and 12 columns east, so the brazier (the maps thread's (6, -6)) is the board's middle.
 */
export const RUN6_ROWS = [
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "                                                 ",
  "#####~~~.......######################            ",
  "#####~~~.......######################            ",
  "#####~~~.......######################            ",
  "#####~~~.......######################            ",
  "#####~~~.......######################            ",
  "#....~~~............................#            ",
  "#....~~~...........#................#            ",
  "#....~~~......................#.....#            ",
  "#....~~~..............###.#.........#            ",
  "#..#.~~~~................1.#........#            ",
  "#.....~~~..............BBB.#........#            ",
  "#.....~~~..............BBB..........#            ",
  "#.....~~~~.............BBB..........#            ",
  "#......~~~..........................#            ",
  "#......~~~~.........................#            ",
  "#.#.....~~~~........................#            ",
  "#........~~~~....................#..#            ",
  "#.........~~~~......................#            ",
  "#.........~~~~~.....................#            ",
  "#..........~~~~~....................#            ",
  "#...........~~~~...................~#            ",
  "#.............~~.....~~~~~~~~~~~~~~~#            ",
  "#....................~~~~~~~~~~~~~~~#            ",
  "#..#.................~~~~~~~~~~~~~~~#            ",
  "#................................~..#            ",
  "#................................#..#            ",
  "#................................#..#            ",
  "#................................#..#            ",
  "#................................#..#            ",
  "#...#............................##.#            ",
  "#...........#....................##.#            ",
  "#...................................#            ",
  "###########################.....#####            ",
];

/** The culvert's places, in tiles from the brazier: the maps thread's wisp spots, the two exits, the dark zones, Fen's patch and his way to the fire. */
export const RUN6_PLACE = {
  /**
   * The maps thread's 18 (6 on the near bank, 12 over the water), and 8 more on the near bank, all 5 to 11 tiles from the
   * fire: Ladi's "fix the light supply only" (1 Dec, 8:57 AM, on the gameplay thread's card), after its bots found 12 out of
   * reach in the glass even with no offspring. The far bank keeps its 12, so it still matters. The build's pick of lever.
   */
  spots: [[-10, -1], [-14, -4], [-13, 0], [6, 1], [8, 7], [-8, 5], [4, 16], [-14, 12], [-5, 20], [-2, 19], [6, 18], [-20, 9], [-16, 9], [-14, 18], [-22, 6], [1, 20], [-9, 12], [-18, 11],
    [5, -4], [-5, -4], [-6, 3], [4, 5], [-3, 6], [9, -3], [10, 3], [7, -5]] as [number, number][],
  /** Where it can come in: A, the culvert tunnel (a dry ledge under the road); B, the gully breach in the south wall, bottom right; C, the far bank's south-west corner, bottom left. */
  exits: { A: [-13, -11] as [number, number], B: [5, 21] as [number, number], C: [-22, 19] as [number, number] },
  /**
   * The ones it uses, by chance between them: bottom left or bottom right (Ladi, 2 Dec, 3:36 PM PT: "If it is going to randomly
   * appear between exits it should be bottom left or bottom right"). A is 4 tiles from the hide, so with the shard covered it
   * came out next to Fen and Solenne; it is not used.
   */
  exitFrom: ["C", "B"] as readonly ("A" | "B" | "C")[],
  /** The dark zones, [x0, y0, x1, y1]: exit A's ledge, exit B's breach, the far bank's south-west corner. */
  zones: [[-16, -11, -10, -7], [3, 19, 7, 21], [-23, 15, -17, 20]] as [number, number, number, number][],
  fenPatch: [-15, -4, -10, 0] as [number, number, number, number],
  /** The fallen arch: the dry way over, where the stream meets the south channel (the gap in the rows, the build's reading), its middle and its tiles [x0, y0, x1, y1]. */
  arch: [-6, 11] as [number, number],
  archTiles: [-8, 10, -4, 12] as [number, number, number, number],
  fenRoute: [[-12, -2], [-9, -1], [-5, 0], [-2, 0]] as [number, number][],
};

/** In one of the culvert's dark zones (tiles from the brazier). */
export function inZone(x: number, y: number) {
  return RUN6_PLACE.zones.some(([x0, y0, x1, y1]) => x >= x0 - 0.5 && x <= x1 + 0.5 && y >= y0 - 0.5 && y <= y1 + 0.5);
}


// ------------------------------------------------------------------ the camps after runs 5 and 6

/** One step of a camp: a line, who turns their head where, her one step to the fire, a name learned; then a wait. */
export interface CampStep {
  say?: { who: "Rook" | "Fen" | "Solenne"; text: string; thought?: true; draft?: true };
  /** Heads turned from this step on: who, and to what. */
  look?: { who: "rook" | "her" | "fen"; at: "fire" | "rook" | "her" | "fen" | "away" }[];
  /** She takes one step nearer the fire. */
  step?: true;
  /** From this step the tag and captions carry this name. */
  name?: "fen" | "her";
  /** Story panels up before the next step (engine/panels.ts): the room waits while they show. */
  panels?: "camp1-strip";
  /** Seconds before the next step, after the line's own reading time. */
  wait?: number;
}

/**
 * The camps (the story thread's docs/lanternfall/part2-after-run4-beats.md, sections 2 and 3), on the run's own board
 * once the fire is lit: nobody is voiced, the lines are captions over the map. `on` 0: the words cards alone, as before.
 * Camp 1 [approved, "Your plan works"]: over the food Rook says the creed's first two lines and breaks off the third
 * before its last word (Ladi, 5 Dec), the fourth unsaid; she glances at him, "...", and turns to the fire for the first time; the boy looks from one to the other.
 * Camp 2 [approved, "The draft looks alright"]: the boy tries the creed, goes past where Rook broke off ("open...") with his own ending, then stops and waits; Rook's thought; the
 * boy's name; her one step nearer the fire. Then her name [Ladi: camp 2 "makes sense"; wording and staging the story
 * thread's draft, 2 Dec, so marked]: "Rook."; the boy looks at her; "That's Solenne."; she does not move, turn or answer.
 * Until the boy's own line his tag is "The boy"; until his line about her, hers is "???".
 */
export const CAMPS = {
  on: 1,
  /** A caption's time: `lineSec` plus `perChar` a character; a thought the same. */
  lineSec: 1.4,
  perChar: 0.05,
  /** A voiced line's breath after its clip (s). */
  afterClip: 0.5,
  /** The most ticks to wait for Rook to reach his place by the fire before it starts anyway. */
  gather: 16,
  /** How far off (tiles) "away" is, for a head turned from the fire. */
  away: 8,
  /**
   * Where the three sit for a camp, from the brazier (x east, y south), and which way her back-to-the-fire watch faces
   * (the maps thread's wayside-fire.json camp1, 5 Dec, the story thread's yes; Ladi has not ruled): Rook is no longer
   * straight behind her, so her glance at him is a turn over her right shoulder. Camp 2 uses the same seats (the story
   * thread: her one step nearer the fire is measured from a seat like this one).
   */
  seats: { rook: [-2.6, 1.2], her: [2.2, 2.8], fen: [0.4, -2.4] } as Record<"rook" | "her" | "fen", readonly [number, number]>,
  herAway: [0.34, 0.94] as const,
  camp1: [
    { look: [{ who: "her", at: "away" }, { who: "fen", at: "fire" }, { who: "rook", at: "fire" }], wait: 1.2 },
    { say: { who: "Rook", text: "The sun gave light, and light is owed." }, look: [{ who: "fen", at: "rook" }] },
    { say: { who: "Rook", text: "The bright were born to carry it. The rest were born to carry them." } },
    // Ladi (5 Dec, 11:15 AM): he cuts himself off before "hands": he hears what the dark asked for was Lumi, his first push back against the creed.
    { say: { who: "Rook", text: "What the dark asks for, we give with open..." }, wait: 1.6 },
    // She glances at him and says nothing (Ladi's "..."), played in the cutscene thread's strip with her "..." on its first band
    // (PANELS["camp1-strip"]; Ladi: stills, not the map); her head turns under it. Then she turns to the fire; the boy looks from
    // one to the other. The fourth line is not said.
    { panels: "camp1-strip", look: [{ who: "her", at: "rook" }], wait: 0.6 },
    { look: [{ who: "her", at: "fire" }], wait: 1.2 },
    { look: [{ who: "fen", at: "her" }], wait: 1.2 },
    { look: [{ who: "fen", at: "rook" }], wait: 1.2 },
    { look: [{ who: "fen", at: "her" }], wait: 1.4 },
  ] as CampStep[],
  camp2: [
    { look: [{ who: "her", at: "away" }, { who: "fen", at: "fire" }, { who: "rook", at: "fire" }], wait: 1.2 },
    { say: { who: "Fen", text: "The sun gave light, and the light owes us." }, look: [{ who: "rook", at: "fen" }] },
    { say: { who: "Fen", text: "The bright were born to carry it. The rest carry the bright ones about when they're tired." } },
    { say: { who: "Fen", text: "What the dark asks for, we give with our hands open, so it can see we've got nothing." }, look: [{ who: "fen", at: "rook" }], wait: 2 },
    { say: { who: "Rook", text: "Lumi would have corrected every word.", thought: true }, wait: 0.6 },
    { name: "fen", say: { who: "Fen", text: "I'm Fen, by the way, in case you were wondering, which you weren't, I can tell." } },
    { step: true, wait: 1.4 },
    { say: { who: "Rook", text: "Rook.", draft: true }, wait: 0.8 },
    { look: [{ who: "fen", at: "her" }], wait: 1.8 },
    { name: "her", say: { who: "Fen", text: "That's Solenne. She won't tell you. She didn't tell me, I heard it and asked her was that her, and she didn't say no.", draft: true }, look: [{ who: "fen", at: "rook" }], wait: 2 },
  ] as CampStep[],
};

/** The rework's placeholder hints (RUN6.pull): the story thread's drafts for Ladi (kept or worded 31 Dec 10:17 AM), each once a round. */
export const RUN6_PULL_HINTS = {
  drink: "Its back is open while it drinks. From behind it, uncover the shard and pull the lights from its back.",
  torn: "Get the torn lights into the fire before it eats them back.",
  /** The gameplay thread's placeholder (31 Dec 10:11 AM), worded by the story thread (10:17 AM). */
  boy: "It is going for the light the boy dropped. Uncover the shard to draw it off, then get that light into the fire.",
};
