// Arc 1 Part 2, the Fixer's street: a short, optional walk out of the hub between the city's jobs (Ladi, 5 Dec 2026:
// "let Rook leave the hub and wander around part of the city to see people like Fen and the city folk"; "The shape works").
// The shape is the build thread's and the story thread's, agreed by Ladi: one street, between the Fixer's door and Fen's
// mother's door, on the city's board; open from the second hub visit; only people the game already has, at their own
// doors; the street changes over the nights (night 2 glances, night 3 a nod and a word); nothing the story needs, no
// danger, and the Fixer's door takes him back in. server/street.ts plays it. The lines and who is out are the story
// thread's (docs/lanternfall/part2-city-walk.md on main, 5 Dec), agreed by Ladi the same night.
// Not built yet from that draft: the shutters closing ahead of him on night 2, Zohra's stall as a thing (she stands in
// the street, the draft's fallback, since her own door is far from here), the light under the shut door, and the view of
// the wall and the lift's column at the street's end.

import { CITY_PLACE, type XY } from "./city.js";

export type StreetVisit = 2 | 3;

export const STREET = {
  title: "The Fixer's street",
  /** A beat (ms): a walk's pace. */
  beatMs: 400,
  /** The first hub visit it opens on (2; 0: the street door stays shut). */
  from: 2,
  /** The stretch he can walk (city tiles): the street from a little west of the Fixer's door to a little east of her door, and the wall lane north of his door as far as its first bend. */
  box: { x0: -6, y0: -18, x1: 22, y1: 3 },
  /** How near someone he stands to be with them (tiles), and how near he comes before they look his way. */
  reach: 2,
  glance: 5,
  /** Tiles on the screen's short side (a phone's is its narrow one). */
  viewSpan: 16,
  phoneSpan: 14,
  /** The goal line over the walk, and over the hub while its street door is open (plain labels, the build's placeholders). */
  goal: "The Fixer's door leads back in",
  hubGoal: "The street door is open",
  /**
   * Who is out, by visit, and where (city tiles), from the story thread's draft. `looks`: "glance" turns to him only while
   * he is near and not yet with them; "nod" keeps facing him once he is near; "none" never looks up. Night 2: Fen at his
   * mother's open door; Zohra, who goes on filing; and the porter at his own door with his son on the step (Ladi, 5 Dec,
   * 8:21 PM PT: "Porter can be in the hub on Night 3", so the street has him on night 2 only). Night 3: Fen's mother alone
   * in her doorway. The porter's door is one this build added to the map at [11, -3] ("Away in, son." needs a door to go in by; the maps thread has been told).
   */
  people: {
    2: [
      // A step out from her door into the street: her door is on the south side, and the eye looks north, so its frame hid the two of them on the step.
      { name: "Fen's mother", at: [CITY_PLACE.doors.fenMother.stand[0], CITY_PLACE.doors.fenMother.stand[1] - 1] as XY, looks: "glance" },
      { name: "Fen", at: [CITY_PLACE.doors.fenMother.stand[0] - 1, CITY_PLACE.doors.fenMother.stand[1] - 1] as XY, looks: "nod" },
      { name: "Zohra", at: [8, 3] as XY, looks: "none" },
      { name: "The porter", at: [11, -2] as XY, looks: "nod" },
      { name: "The porter's son", at: [12, -2] as XY, looks: "glance" },
    ],
    // The porter's son is out alone on his step on night 3, wordless, and nobody sends him in (the story thread's draft row: "The child stays on the step").
    // Ladi, 9 Dec: Fen is out on the third night with another child (Zohra's niece, Dounia: Ladi's name for her), waiting with a ball under the dead lamp
    // in the lane south off the street's west end (STREET_LAMP), his mother where she can see him.
    3: [
      // Ladi, 9 Dec: "We could just move Fen's mom. So she is closer and \"watching them play\"": out of her doorway, at the lane's mouth, her eyes on the play.
      { name: "Fen's mother", at: [-21, 2] as XY, looks: "nod", watch: [-26, 8] as XY },
      { name: "The porter's son", at: [12, -2] as XY, looks: "glance" },
      { name: "Fen", at: [-24, 7] as XY, looks: "nod" },
      { name: "Dounia", at: [-24, 9] as XY, looks: "glance" },
    ],
  } as Record<StreetVisit, { name: string; at: XY; looks: "glance" | "nod" | "none"; /** What they watch while he is not near (city tile). */ watch?: XY }[]>,
  /** A line holds `base` seconds and `perChar` more a letter (the arrival's pace); someone going in is gone `door` seconds after their last line. */
  read: { base: 1.3, perChar: 0.055 },
  door: 1.2,
  /** Night 3's thought comes once he has walked this far from the Fixer's door (tiles). */
  thoughtAt: 6,
};

/** `in`: once this line has been read, these go indoors (the door shuts). */
type Line = { who: string; text: string; thought?: true; draft?: true; in?: string[] };
const D = (who: string, text: string): Line => ({ who, text });

/**
 * What is said when he first stands with someone, by visit and name: the story thread's lines, word for word, agreed by
 * Ladi (5 Dec, 8:06 PM PT: "The rest of the draft lines look good to me"), so no draft mark. Rook's question to Zohra is his own line from the hub's list (HUB_QS "girl"), word for word.
 */
export const STREET_LINES: Record<StreetVisit, Record<string, Line[]>> = {
  2: {
    Fen: [D("Fen", "I washed, Mister. She said wash and I washed, twice, and it's still on the cloak, your blood."), D("Rook", "Cold water, Fen. Hot sets it.")],
    Zohra: [D("Rook", "My daughter's nine. Has a girl come down these last few nights?"), D("Zohra", "...")],
    // The porter's two (the story thread's; Ladi chose the street on night 2 only for him): his son is sent in, then he says his piece and goes in. Rook says nothing.
    "The porter": [{ ...D("The porter", "Away in, son."), in: ["The porter's son"] }, { ...D("The porter", "Wheel never touched a dark stone. I'll say that for you."), in: ["The porter"] }],
  },
  // Night 3's are STREET_NIGHT3's: who says what there depends on the lamp.
  3: {},
};

/**
 * What someone says to a later tap, once their first exchange is done (Ladi, 5 Dec: "Seeing both Fen and his mother disappear after
 * that short dialogue on Night 2 looks kind of weird ... keep Fen and his mother out that night and give them some basic dialogue
 * after the initial one"): by visit and name, a list of small exchanges; each tap says the next, and the last one repeats.
 * The lines are the story thread's to write: empty until they are in, and a tap then says nothing more.
 */
export const STREET_AGAIN: Record<StreetVisit, Record<string, Line[][]>> = {
  // Fen's (Ladi, 5 Dec 11:36 PM PT: "Fen's \"I'll do it cold, mister\" doesn't sound like a repeatable line to me. You could have him
  // confuse the instructions you gave him and mix between those lines as his final lines"): the story thread's first, then Ladi's own
  // three, word for word, with "Mister" capital and Rook answering each muddle with the story thread's "Cold, Fen." (Ladi: "Use capital
  // Mister and yes Rook can answer."). The two muddles take turns for as long as he is tapped (STREET_AGAIN_TURNS).
  // His mother's are the story thread's, agreed by Ladi ("mothers 1 & 2"); her second is said to Fen.
  2: {
    Fen: [
      [D("Fen", "Cold. Not hot. I'll do it again cold, then, that's three times.")],
      [D("Fen", "I'll do it cold, Mister.")],
      [D("Fen", "I'll do it cold then set it to hot like you said... or was it the other way?"), D("Rook", "Cold, Fen.")],
      [D("Fen", "I'll do it hot then set it to cold like you said... or was it the other way?"), D("Rook", "Cold, Fen.")],
    ],
    "Fen's mother": [[D("Fen's mother", "That cut on your head needs washing.")], [D("Fen's mother", "A minute, Fen. Then in.")]],
  },
  3: {},
};

/** How many of someone's last exchanges take turns once the list is through (1, the last alone again, unless given here). */
export const STREET_AGAIN_TURNS: Record<StreetVisit, Record<string, number>> = { 2: { Fen: 2 }, 3: {} };
/** Which of `count` exchanges the `n`th later tap says (from 0): down the list, then the last `turns` of them in turn. */
export const streetAgainAt = (n: number, count: number, turns = 1) => (n < count ? n : count - turns + ((n - count) % turns));

/** Rook's thought as he walks the row (unvoiced), by visit: the story thread's, agreed by Ladi with the rest. */
export const STREET_THOUGHT: Partial<Record<StreetVisit, Line>> = { 3: { who: "Rook", text: "Not one shutter moved.", thought: true } };

/**
 * Night 3's one small thing (the gameplay thread's, agreed by Ladi; Ladi's card, 5 Dec: "Run 9's real lantern beam"): a
 * dead lamp, and a light lying on the street. Since 9 Dec the lamp is on the east wall of the lane that runs south off
 * the street's west end, which no run uses, where the two children wait under it (it was up the wall lane at [2, -8], then
 * for a day on the street itself over a place cut into its north side; Ladi, 9 Dec: "I think the current street
 * modification looks weird. I'd rather have either of these streets widened", "Pick one of them that doesn't have a
 * story use"), and the goal's words are Ladi's ("Light the lamp for Dounia and Fen": Dounia first, the older). He has Zohra's lantern by now: open, its beam draws the
 * light down the lane from its mouth, and at the lamp it goes in and the lamp burns. Run 9's own lantern, with nothing at stake: no
 * glass, no nightshades, nothing lost. server/street-lamp.ts plays night 3 on run 9's room with these dials over RUN9's.
 */
export const STREET_LAMP = {
  on: 1,
  /** The lamp (a post on the lane's east wall, city tiles), the light's spot at the lane's mouth, where he stands under the lamp to draw it down, and how wide the lamp's pool is once lit. */
  lamp: [-22, 8] as XY,
  light: [-23, 1] as XY,
  stand: [-23, 8] as XY,
  pool: 6,
  /** What this night opens besides the street's own stretch (STREET.box): the street west of it and the lane, 7 wide (city tiles; engine/city.ts). */
  west: { x0: -30, y0: -2, x1: -6, y1: 14 },
  /** The goal line until it is lit (Ladi's words, 9 Dec). */
  goal: "Light the lamp for Dounia and Fen",
  /** RUN9's dials for the street: no glass to speak of, one light, no nightshades, the lantern shut at the start, no first-round lesson. */
  dials: { glass: 1e7, need: 1, wisps: 1, respawnPause: 1e7, warn: 0, shard: { open: 0 }, shades: { count: 0 }, bell: { last: 0 }, brazier: { low: 0, pool: 0 }, door: { pool: 0 }, lesson: { goal: 0, light: 0, marks: 0 } },
};

/**
 * The third night at the lamp (the story thread's lines, accepted by Ladi on 9 Dec: "Okay lamp scene lines are good"; its
 * record is docs/lanternfall/part2-fen-inn-beats.md on main). Fen, tapped while the lamp is dark, asks for it (each tap);
 * once it burns the two play in its light, and a tap on him is his talk about Solenne, once: the ball comes back to his
 * feet and he says no more. His mother at her door: one exchange a tap, the last repeating.
 * Dounia's lines and the game's exchanges are `dounia`, `fen` and `rook` below (Ladi: "Dounia needs some lines."). She does
 * not talk to strangers: she talks to Fen about Rook, and to Rook himself only after a win. She has no voice yet (text only).
 */
export const STREET_NIGHT3 = {
  fenAsk: D("Fen", "Mister, can you do that lamp? We can't see the ball, we keep kicking the wall."),
  fenLit: [D("Fen", "Is Miss Solenne coming tonight, Mister? I was going to say thank you and then she looked at me, so I didn't, and we're going home tomorrow."), D("Rook", "She said she'd be back, Fen. She didn't say when.")],
  /** Fen's later taps, after that talk (the story thread's, ruled by Ladi on 9 Dec, 4:28 AM PT: "Sure"; Ladi before: "After you tell Fen about Miss Solene, he doesn't have any other dialogue?"): the first once, Rook not answering aloud; the second at every tap after. */
  fenLater: [D("Fen", "If she comes after we've gone, Mister, will you say it for me? Say it's from Fen. She might not know which one."), D("Fen", "Ask Dounia, Mister. She says who plays.")],
  /**
   * The porter's son on his step: the first tap, then every later one (the story thread's; Ladi, 9 Dec 7:30 PM PT: "Both lines
   * are good", and of the second, 7:29 PM: "Let's go west end"). Rook says nothing. Before them a tap showed "..." (Ladi had
   * dropped the idea that he is one of run 8's thieves, and with it the reason for his silence).
   */
  porterSon: [D("The porter's son", "Da's in at the Fixer's. First night he's let me sit out."), D("The porter's son", "If it's the new lad you're after, he's down the west end with Dounia.")],
  mother: [
    [D("Fen's mother", "I can see him from here.")],
    [D("Fen's mother", "He talks about people at a fire. Who were they?"), D("Rook", "Salvagers. Their cook fed him, the same as she fed me.")],
    [D("Fen's mother", "We go home in the morning. It's too far to cross before the bell.")],
  ],
  /**
   * The ball game's script (the story thread's, accepted as a whole by Ladi on 9 Dec, 3:45 AM PT: "Yes let's do it"; the
   * record is docs/lanternfall/part2-ball-game-script.md on main; the design is Ladi's: "Fen can explain it wrong and Dounia
   * corrects it while talking to Fen ... in the second round when Dounia corrects Fen on curves, Rook asks a question or
   * confirming question and Dounia ignores him"). Word for word. Dounia: `dark` tapped while the lamp is dark; `play` and
   * `catches` round Fen's `start` at the first game's start; `bend` as round 2 starts, with Fen's `bend`, her `noBend`,
   * Rook's `foot` and her `ready` the first time it is reached; `round3` as round 3 starts; `luck` (and Fen's) the first
   * time he catches a kick of hers in round 1; Fen's `catch` when he catches a kick of Fen's (this build: the first of a
   * game); `missed` at a miss, and Fen's `get` as he runs for the ball; `won` at the third round's end; `after` at a tap
   * after a win; `again` when he picks another game after a miss. Text only until there are takes.
   */
  dounia: {
    dark: D("Dounia", "Fen does the talking."),
    play: D("Dounia", "Fen. He wants to play."),
    catches: D("Dounia", "He catches it, Fen. If he misses one he has to leave."),
    luck: D("Dounia", "That was luck. Fen, tell him that was luck."),
    bend: D("Dounia", "Now I bend it."),
    noBend: D("Dounia", "He doesn't bend, Fen. He watches my foot, not the ball."),
    ready: D("Dounia", "Ready, Fen?"),
    // It was "Go back, Fen, further than that." until Ladi, 9 Dec 3:31 AM PT: nobody moves back in round 3, the board only gets wider ("A side lane is still a street", so "street" stays); this wording accepted at 3:33 AM ("Yes that's fine").
    round3: D("Dounia", "Go wide, Fen, wider than that. We're using the whole street."),
    missed: D("Dounia", "That's past you. The one in the middle fetches it."),
    again: D("Dounia", "Fen, he hasn't had enough."),
    won: D("Dounia", "Fine, he can catch. Stop grinning at him, Fen."),
    after: D("Dounia", "Are you playing again? Fen wants to know."),
  },
  fen: {
    start: D("Fen", "You go in the middle, Mister, and whatever you do, don't let it touch you."),
    bend: D("Fen", "She's bending it, Mister, so you have to bend too."),
    luck: D("Fen", "That was luck, Mister! It didn't look like luck, though."),
    catch: D("Fen", "Good catch, Mister!"),
    get: D("Fen", "I'll get it!"),
  },
  rook: { foot: D("Rook", "Which foot?") },
  /**
   * The moment the lamp is lit (Ladi, 9 Dec 4:17 AM PT: "When you light the lamp, they should celebrate or thank you before
   * going to play soccer."): both turn to it, Fen says this, Dounia says nothing and stays turned a moment longer, then she kicks
   * the ball down the lane to him and they play. Once, by itself. The story thread's wording, accepted by Ladi at 4:31 AM ("But Fen's line works for this"). On the map
   * the look is a turn to face the lamp post (Ladi: "I don't think you can do a \"look up\" on the map"); what the figures do around the line is still open.
   */
  lit: D("Fen", "It's on! Thank you, Mister! You can see all the way to the end!"),
  /** Every tap on Dounia after the first game: the three to pick from (Ladi's wording, 9 Dec 3:43 AM PT). The first starts a game, the second has the rules told (`how`), the last is no line. */
  menu: { choices: ["Let's play again.", "How do I play?"], no: "Never mind." },
  /**
   * "How do I play?", said with nobody playing, always whole, and then the three options again. The story thread's, accepted by
   * Ladi (9 Dec, 11:53 AM PT: "This version works"), after Ladi's "The \"How do I play\" lines need to be reworked since they
   * sound like they are playing right now"; before it the button replayed the first game's lines. No child says "round" (Ladi:
   * "Don't call them rounds though"). Rook's "Which foot?" is the game's own line.
   */
  how: [
    D("Fen", "You go in the middle, Mister, and whatever you do, don't let it touch you."),
    D("Dounia", "He catches it, Fen. Three catches, then we make it harder. If he misses one he has to leave."),
    D("Fen", "That's when she bends it, Mister, so you have to bend too."),
    D("Dounia", "He doesn't bend, Fen. He watches my foot, not the ball."),
    D("Rook", "Which foot?"),
    D("Dounia", "Tell him what's after that, Fen."),
    D("Fen", "After that it's the whole street, Mister, so there's loads of room."),
  ],
  /**
   * The first tap on her once the lamp burns (Ladi, 9 Dec 4:20 AM PT: "There was no prompt from Dounia asking whether you want
   * to play soccer or anything when you click on her the first time? It takes you to the game with no warning"): the two say
   * `says` (Ladi's own words, 4:26 AM: "Let's combine them. Dounia: \"Fen. He's still here.\" Fen: \"We need one for the middle,
   * Mister!\""), then he asks or he does not, and only his ask starts the first game. The ask's wording was this build's
   * and stands (the story thread put it to Ladi, who changed neither button); "Never mind." is Ladi's.
   */
  first: { says: [D("Dounia", "Fen. He's still here."), D("Fen", "We need one for the middle, Mister!")], choices: ["Can I play?"], no: "Never mind." },
  /** Where the two play once it burns (city tiles): Fen at the lane's north end and Dounia 10 tiles south of him down its middle, and the ball's ticks in the air and between kicks. */
  play: { fen: [-26, 3] as XY, dounia: [-26, 13] as XY, fly: 4, rest: 4, step: 0.35 },
  /**
   * Monkey in the middle (engine/monkey.ts), started by a tap on Dounia once the lamp burns. Ladi, 9 Dec: "I wanted it to
   * be played along a longer street ... They should probably be at least 7 tiles apart, or 10 ideally so their kicks make
   * sense." So it lies along the lane, as the gameplay thread's rules page has it: Fen at its north end (city y `fen`)
   * facing south, Dounia 10 tiles south of him facing north, each sliding across the lane; Rook on the row across the
   * middle (`rook`, beside the lamp). The lane was 4 wide and all three rounds could not be 5 ("No that won't work, all
   * 3 rounds can't be 5 wide. Can you make one of the streets wider"): it is 7 wide now from city x `west` (engine/city.ts).
   * The engine's column 0 is the west side, so each one's own left and right come out true; a 5-wide round is the middle five.
   */
  game: { fen: 3, rook: 8, dounia: 13, west: -29, wide: 7, /** Tiles across the view while it is played. */ span: 14 },
  /** The goal line's words while it is played and at its end (the build's plain labels, not the story thread's; never "you lost"). */
  words: {
    round: (round: number, rounds: number, caught: number, of: number) => `Round ${round} of ${rounds}. Caught ${caught} of ${of}. Stand where the ball will cross.`,
    won: "You caught every one.",
    missed: "It got past you. Dounia will start another.",
  },
};
