// Arc 1, Part 1, played through: one piece after another, from before run 1 to the Offering, with no
// trip back to the menu (gameplay/part1-assembly-brief.md; the audit is gameplay/part1-chain.md).
// A piece is a run, a walk, or a card. A card stands in for a scene that is not built yet: it says so,
// and how much of it Ladi has ruled. Where a gap is part built, the built part is a walk or the
// opening of a run (run 2's lantern picture, run 6's alarm), and cards stand in for the rest.
// His place is kept in this browser.

import type { FilmId } from "../engine/film.js";

export type Run = 1 | 2 | 3 | 4 | 5 | 6 | 8 | 9 | 10;

export interface Piece {
  /** The piece's id (the brief's numbering, a letter for a part of a gap), for ?part1= and the saved place. */
  id: string;
  /** What the player sees it called on the menu's Continue button. */
  name: string;
  kind: "run" | "walk" | "card";
  run?: Run;
  /** Part 2: the offspring fight, from run 3 or run 4 (client/part2.ts). */
  fight?: 3 | 4;
  walk?: number;
  /** Part 2's camp walk (server/camp.ts), in place of a home-island walk; "day": the day passing into dusk there (server/day.ts); "night2": the second night at the fire (server/night2.ts). */
  camp?: true | "day" | "night2";
  /** Part 2's arrival at the wreck city (server/arrival.ts). */
  arrival?: true;
  /** Part 3's lowgrounds city as a rough walk (server/citywalk.ts). */
  citywalk?: true;
  /** Part 3's beacon at the gathering, a rough (server/beacon.ts). */
  beacon?: true;
  /** Part 3's ranking house by day, a rough (server/house.ts). */
  house?: true;
  /** Part 3's ranking house at night, a rough (server/house-night.ts). */
  houseNight?: true;
  /** Part 3's crossing at night, the third fight, a rough (server/crossing.ts). */
  crossing?: true;
  /** Part 3's second fight at night, the street outside the house, a rough (server/street-night.ts). */
  street?: true;
  /** Part 3's town: the pickers' quarter, a rough (server/pickers.ts). */
  pickers?: true;
  /** Part 3's town: the hunters' yard, a rough (server/hunters.ts). */
  hunters?: true;
  /** Part 3's town: the Bazaar, a rough (server/bazaar.ts). */
  bazaar?: true;
  /** Part 3's town: the streets that join it (server/town.ts). */
  town?: true;
  /** Part 3's town: the edge watch, a rough (server/edge.ts). */
  edge?: true;
  /** Part 3's town: the growing halls, a rough (server/halls.ts). */
  halls?: true;
  /** Part 3's town: the fallen, a rough (server/fallen.ts). */
  fallen?: true;
  /** Part 2's hub, the Fixer's place (server/hub.ts): which visit. */
  hub?: 1 | 2 | 3 | 4;
  /** Part 2's day walk between runs 5 and 6 (server/daywalk.ts): which stretch. */
  daywalk?: 1 | 2 | 3 | 4;
  /** Part 2's open walk from the yard to run 5 (server/roadwalk.ts), a rough version on a plain board. */
  roadwalk?: true;
  /** Part 2's run 2, the crew's brazier (server/run2.ts). */
  run2?: true;
  /** Part 2's run 1, the dark run (server/run1.ts). */
  run1?: true;
  /** Part 2's wayside fires, runs 5 and 6 (server/wayside.ts). */
  wayside?: 5 | 6;
  /** Part 2's border run, lighting the road with Fen (server/border.ts). */
  border?: true | "walk";
  /** Part 2's wreck city, runs 7 to 9 (server/city.ts). */
  city?: 7 | 8 | 9;
  /** Part 2's teaser after the end, on the crew's camp (engine/teaser.ts). */
  teaser?: true;
  /** With `city: 8`: the lantern scene on run 8's street (engine/city8.ts LANTERN), not the run. */
  lantern?: true;
  /** Part 2's first flashback, its trial (server/trial.ts). */
  trial?: true;
  /** A card: its heading and one line on what it will be, and how much of it is ruled. */
  card?: { heading: string; summary: string; ruled: string; optional?: true; end?: true };
  /**
   * A card piece shown as held pictures in place of its card, where the pictures exist (the card's
   * words stay here: take this field off and the piece is its card again). "kitchen": the kitchen
   * picture, then Lumi's unlit lantern, then on. The gameplay thread's call, not Ladi's: the pictures
   * are his, the scene's content is draft, so it carries a DRAFT mark.
   */
  scene?: "kitchen" | "supper" | "evening" | "glow" | "dream" | "held" | "past";
  /** A "held" scene: its pictures, captions and tag (HELD below, by piece id). */
}

/**
 * The morning after run 1 (story/part1-cutscene-brief.md, 1a): Lumi's lantern on the table (run 2's
 * old opening, the cut from the eye; that picture is still the early draft), then three pictures Ladi
 * approved on 24 Nov: Lumi counting at the table with Rook at the stove, with the two lines he approved
 * (25 Nov, 1:19 AM); Rosalind's cup straightened; Lumi at the door with his staff. Then run 2.
 * How long each holds is the build's.
 */
export const MORNING = {
  fade: 0.8,
  pictures: [
    { slot: "morning-2", hold: 3, lines: [{ who: ["Rook"], text: "Next Kindling. We light it together." }, { who: ["Lumi"], text: "If you're not late." }] },
    { slot: "morning-3", hold: 4.5 },
    { slot: "morning-4", hold: 4.5 },
  ] as { slot: string; hold: number; lines?: { who: string[]; text: string }[] }[],
  /** Seconds each line holds, and the pause after it. */
  line: 3.5,
  gap: 0.6,
};

/**
 * The evening after run 3 (story/part1-between-runs.md, run 3 to run 4): two pictures, the children's
 * honey drops by the pond at sunset with Lumi's "Best of three. No rocks." and Hesta's "No promises.",
 * then the kitchen table at night with nobody in it. Then walk 2. The scene and both lines are the
 * story thread's draft; the pictures are the cutscene thread's pick on Ladi's word to finish without
 * waiting (25 Nov), not seen by him. How long each holds is the build's.
 */
export const EVENING = {
  fade: 0.8,
  pictures: [
    { slot: "evening-1", hold: 2.5, lines: [{ who: ["Lumi"], text: "Best of three. No rocks." }, { who: ["Hesta"], text: "No promises." }] },
    { slot: "evening-2", hold: 4.5 },
  ] as { slot: string; hold: number; lines?: { who: string[]; text: string }[] }[],
  line: 3.2,
  gap: 0.6,
  /** Seconds the first picture holds before anyone speaks. */
  lead: 1.5,
};

/** A scene of held pictures one after another, with captions and voices, then on (heldScene in main.ts). */
export interface Held {
  /** The tag in the corner: what Ladi has not seen. Empty once everything in the scene is locked: no tag and no draft mark. */
  tag: string;
  /** The mark beside the tag; "Draft" unless set. The Offering's is "Pictures": only they still wait on Ladi. */
  mark?: string;
  /** "four3": 4:3 pictures (the default is square); "full": the picture fills the screen. */
  shape?: "four3" | "full";
  /** Black for so many seconds before its film, for time passing. */
  black?: number;
  /** Shown as this film (engine/film.ts) in place of the pictures, which play only if it can't. */
  film?: FilmId;
  /**
   * `shake`: a layer (the same picture, alpha only where it moves) flicked on and off with a small
   * offset while the picture is up; `cut`: in without a cross-fade; `fade`: its own cross-fade, in seconds;
   * `sfx`: one of Part 2's sounds (client/part2-sfx.ts), `at` seconds after the picture comes up;
   * `ph`: what the picture shows, in words on its card until it is drawn.
   */
  pictures: { slot: string; hold: number; ph?: string; lines?: { who: string[]; text: string; quiet?: true; draft?: true; /** Seconds of the picture alone before this caption (in place of the scene's `gap`), and how long it holds (in place of the scene's `line` and the reading time). */ before?: number; sec?: number }[]; shake?: string; live?: { layer: string; at: [number, number]; sec: number; low: number; deg: number }; cut?: true; fade?: number; hush?: true; sfx?: { name: string; at: number }; low?: true; far?: true; push?: true }[];
  /**
   * (A picture marked `push`: the fight's knockdown thud and Rook's grunt as it comes up, once: she has thrown him down.)
   * ("yard": Part 2's yard at night: wind, the brazier low; the low note from the picture marked `low`, the far knocks once at the one marked `far`; at `hush` the fire and the note fade and the wind stays, lower.)
   * A sound under the whole scene: "falls", the falls, or "air", Part 2's wreck air (low), until a picture with `hush` drops it
   * out (the air at once); "fire", Part 2's camp fire (with the low note very quiet under it where there is no tune).
   */
  bed?: "falls" | "air" | "fire" | "yard";
  /**
   * Part 2's crew tune under the pictures (client/part2-music.ts sceneMusic): "rise", in from quiet to the camp walk's level
   * over the first picture; "under", at that level throughout; "out", going down over the first picture, then silence.
   */
  tune?: "rise" | "under" | "out";
  /** Part 2's first night's wary loop under the pictures: "rise", in from quiet over the first picture; "under", carried on at its level. */
  wary?: "rise" | "under";
  /** A night goes by after it (main.ts nightPass), before the next piece opens. */
  night?: true;
  /** Seconds: the cross-fade, the hold before anyone speaks, each line, the pause before it. */
  fade: number;
  lead: number;
  line: number;
  gap: number;
}

/**
 * The scenes that are only held pictures, by piece id. 4-5, the skiff home: the cutscene thread's set
 * (production/story/part1/skiff-home/final/README.md, 25 Nov), all three its picks, not seen by Ladi.
 * Kes's and Rook's lines are the first two of run 5's challenge (story/run5-race-lines.md, section A),
 * so run 5 leaves them out when it follows this scene.
 */
export const HELD: Record<string, Held> = {
  // 4-5 is now two pictures with two walks between them (story/gap4-5-walk-beats.md, Ladi's shape, 25
  // Nov): the skiff coming in, then walks 7 and 8, then the skiff leaving. No words in either picture;
  // Kes's challenge is said in walk 7. Both redrawn by the cutscene thread from the personas on Ladi's
  // notes (production/story/part1/skiff-home/final-2/), its picks, not seen by him.
  "4-5": {
    tag: "Picture not seen by Ladi",
    fade: 0.7,
    lead: 0,
    line: 2.6,
    gap: 0.4,
    pictures: [{ slot: "skiff-1-arrives-sunset", hold: 5 }],
  },
  "4-5b": {
    tag: "Picture not seen by Ladi",
    fade: 0.7,
    lead: 0,
    line: 2.6,
    gap: 0.4,
    pictures: [{ slot: "skiff-2-leaves-morning", hold: 4 }],
  },
  // 7-8b, Hesta's hands at night, then the morning (production/story/part1/hands/final/README.md, 25
  // Nov): the cutscene thread's picks; Ladi was sent an earlier draft on 23 Nov and has not ruled.
  // The lines are the story thread's drafts (25 Nov), not seen by Ladi; she never says where the burns
  // came from, and no line may name a cause.
  "7-8b": {
    tag: "Pictures and lines not seen by Ladi",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    pictures: [
      { slot: "hands-1-burnt", hold: 4, shake: "hands-1-shake-layer" },
      // Ladi (26 Nov): "Granny?" was whiny; the story thread's steadier line, approved by Ladi the same day. Voiced on Sogni.
      { slot: "hands-2-caught", hold: 0.6, lines: [{ who: ["Rook"], text: "Granny. Your hands." }] },
      // Ladi (26 Nov): she sends him to bed here, a night goes by, and the morning is a walk of its own
      // (walk 9). Her line and his answer are the story thread's (story/gap7-8-walk-beats.md),
      // approved by Ladi on 26 Nov; unvoiced. The cut to morning at the door (hands-4-morning-door) is now the still with
      // Lumi's first line in that walk.
      { slot: "hands-3-laugh", hold: 1, lines: [{ who: ["Hesta"], text: "Grabbed the hot end. At my age." }, { who: ["Hesta"], text: "Now don't tell Lumi how many honey drops I've had." }, { who: ["Hesta"], text: "Go to bed, Rook. One of us should sleep." }, { who: ["Rook"], text: "I'll come by in the morning." }] },
    ],
    night: true,
  },
  // 8-9b, the beacon and the send-off (production/story/part1/send-off/final/README.md, 25 Nov): the
  // cutscene thread's thirteen pictures, not seen by Ladi, in the order of story/part1-send-off.md,
  // whose Words column is the lines. Ladi approved the scene's shape and four details (Hesta never on
  // the landing, "Dad?" and "Go on.", her bandaged hands, the kitchen promise); the other wording is
  // the story thread's draft. Only Hesta's two marked lines are voiced.
  "8-9b": {
    tag: "Pictures and most lines not seen by Ladi",
    // The film of it, approved by Ladi (27 Dec); these pictures show only if it can't play.
    film: "sendoff",
    fade: 0.6,
    lead: 0.5,
    line: 2.4,
    gap: 0.4,
    pictures: [
      { slot: "sendoff-01", hold: 4 },
      { slot: "sendoff-02", hold: 1, lines: [{ who: ["Manu"], text: "My mother won't get in a boat before the children do. Make her." }] },
      { slot: "sendoff-03", hold: 1, lines: [{ who: ["Hesta"], text: "The low one's going under, Rook. Get them onto their boats, and bring the boats home the long way round. Don't cut across open cloud in the dark." }] },
      { slot: "sendoff-04", hold: 2.5 },
      { slot: "sendoff-05", hold: 1, lines: [{ who: ["Kes"], text: "Keep the island up till we're back, Captain." }, { who: ["Lumi"], text: "I will." }] },
      { slot: "sendoff-06", hold: 1, lines: [{ who: ["Lumi"], text: "Don't chip it." }] },
      { slot: "sendoff-07", hold: 1, lines: [{ who: ["Rook"], text: "Leave the last pane. We light it together, remember." }, { who: ["Lumi"], text: "Next Kindling. I know." }] },
      { slot: "sendoff-08", hold: 1, lines: [{ who: ["Hesta"], text: "He'll want something to steer home by, Sparkbug. Let me." }] },
      { slot: "sendoff-09", hold: 0.8, lines: [{ who: ["Lumi"], text: "Dad?" }] },
      { slot: "sendoff-10", hold: 0.8, lines: [{ who: ["Rook"], text: "Go on." }] },
      { slot: "sendoff-11", hold: 3 },
      { slot: "sendoff-12", hold: 1.5, lines: [{ who: ["Hesta"], text: "Stay put, Sparkbug. Keep that lantern lit." }] },
      { slot: "sendoff-13", hold: 4.5 },
    ],
  },
  // 9-10, the eight pictures before the stranger's ship (production/story/handoff-9-10/final/README.md,
  // 25 Nov): the cutscene thread's picks, not seen by Ladi, S1 to S8 of "The scene between runs 9 and
  // 10, as it would now go" in story/runs9-10-story-check.md, whose lines these are. The shadow as his
  // reason and Kes's "Go. I'm right behind you." after the joke are Ladi's; the wording is draft.
  // Picture 3 is the dream's boat again. Rook's and Kes's lines are voiced; the stranger's is a caption.
  "9-10": {
    tag: "Pictures and wording not seen by Ladi",
    shape: "four3",
    fade: 0.6,
    lead: 0.5,
    line: 2.4,
    gap: 0.4,
    pictures: [
      { slot: "handoff-1-shadow", hold: 1, lines: [{ who: ["Rook"], text: "I don't like where that thing's heading. That's home." }] },
      { slot: "handoff-2-kes-hand", hold: 0.8, lines: [{ who: ["Kes"], text: "Then come on. We go round with the boats." }] },
      { slot: "handoff-3-dream", hold: 1.5 },
      // The ferryman (Ladi, 26 Nov: "Over here! I know a shorter way."). Unnamed: who he is waits for Arc 4. Voiced on Sogni (Ladi's pick, 26 Nov). Its picture is story row S4 (s4-over-here-l), approved by Ladi on 26 Nov.
      { slot: "handoff-4-stranger", hold: 1, lines: [{ who: ["The ferryman"], text: "Over here! I know a shorter way." }] },
      { slot: "handoff-5-kes-rail", hold: 0.8, lines: [{ who: ["Kes"], text: "Race you home, then." }] },
      { slot: "handoff-6-rook", hold: 0.6, lines: [{ who: ["Rook"], text: "...", quiet: true }] },
      { slot: "handoff-7-kes-nod", hold: 1, lines: [{ who: ["Kes"], text: "Go. I'm right behind you." }] },
      { slot: "handoff-8-boarding", hold: 3.5 },
    ],
  },
  // 11, the Offering (production/story/offering/final-2/README.md, 25 Nov): the cutscene thread's
  // rebuilt set, 25 pictures in the order of story/part1-offering.md's table, whose lines these are.
  // The pictures are not seen by Ladi as a set, and the write-up is a story-thread draft Ladi has not
  // judged, so every line is a caption until Ladi has read it (the story thread's advice: its voiced
  // lines are the peak of Part 1). The one exception is Hesta's at 17, which Ladi wrote and asked to
  // be voiced on Gemini. Picture 24 is 23 with the light gone. The end of Part 1.
  "11": {
    // Ladi approved the lines on 24 Dec (film plan thread); the pictures are not approved yet.
    // The film of it, approved by Ladi (27 Dec); these pictures show only if it can't play.
    film: "offering",
    mark: "Pictures",
    tag: "Not yet approved by Ladi. Lines approved 24 Dec",
    shape: "four3",
    // Ladi, 25 Nov: "Yes a falls sound should play under the pictures scene".
    bed: "falls",
    fade: 0.6,
    lead: 0.5,
    line: 2.4,
    gap: 0.4,
    pictures: [
      { slot: "offering-01", hold: 3 },
      { slot: "offering-02", hold: 3 },
      { slot: "offering-03", hold: 1.7, lines: [{ who: ["The village"], text: "The sun gave light, and light is owed.", quiet: true }] },
      { slot: "offering-04", hold: 0.9, lines: [{ who: ["The village"], text: "The bright were born to carry it. The rest were born to carry them.", quiet: true }] },
      { slot: "offering-05", hold: 3 },
      { slot: "offering-06", hold: 0.6, lines: [{ who: ["Rook"], text: "Lumi!", quiet: true }] },
      { slot: "offering-07", hold: 3.5 },
      { slot: "offering-08", hold: 1.5, lines: [{ who: ["The village"], text: "What the dark asks for, we give with open hands.", quiet: true }] },
      { slot: "offering-09", hold: 3 },
      { slot: "offering-10", hold: 0.7, lines: [{ who: ["Rook"], text: "Granny. That's Lumi out there.", quiet: true }] },
      { slot: "offering-11", hold: 1.2, lines: [{ who: ["Hesta"], text: "You were meant to come round with the boats.", quiet: true }] },
      { slot: "offering-12", hold: 1.2, lines: [{ who: ["Rook"], text: "They'll listen to you. Stop it. Granny, she's nine.", quiet: true }] },
      { slot: "offering-13", hold: 1.4, lines: [{ who: ["Hesta"], text: "I sent you the long way so you'd be spared this. I spared your life, Rook. Run along.", quiet: true }] },
      { slot: "offering-14", hold: 0.7, lines: [{ who: ["Rook"], text: "Then me. Put me out there.", quiet: true }] },
      { slot: "offering-15", hold: 1.2, lines: [{ who: ["Hesta"], text: "You? There's no light in you to give.", quiet: true }] },
      { slot: "offering-16", hold: 0.6, lines: [{ who: ["Rook"], text: "Please.", quiet: true }] },
      { slot: "offering-17", hold: 1.2, lines: [{ who: ["Hesta"], text: "You never did know when to stop, Rook." }] },
      { slot: "offering-18", hold: 2.5 },
      // The rim goes, and he with it: the falls drop out of the sound (story/part1-offering.md, 19).
      { slot: "offering-19", hold: 2.5, hush: true },
      { slot: "offering-20", hold: 2 },
      { slot: "offering-21", hold: 0.6, lines: [{ who: ["Lumi"], text: "Dad!", quiet: true }] },
      { slot: "offering-22", hold: 3.5 },
      { slot: "offering-23", hold: 1.2, lines: [{ who: ["The village"], text: "No light goes out alone.", quiet: true }] },
      { slot: "offering-24", hold: 2, fade: 2 },
      { slot: "offering-25", hold: 3 },
    ],
  },
};

/**
 * The dream, before run 1 (the cutscene thread's set 1, production/story/dream/final/README.md): eight
 * pictures, all that thread's picks; Ladi has seen only the rough storyboard. Wordless until the last:
 * picture 7 goes to white, then a cut to Lumi standing over him, "You're late." (Ladi, 25 Nov, 1:07 AM;
 * the first line in the game). Holds are the cutscene thread's.
 *
 * The game plays FILMS.dream over the same bed; these pictures show when the film can't.
 */
export const DREAM = {
  fade: 0.7,
  pictures: [
    { slot: "dream-1-run", hold: 3 },
    { slot: "dream-2-stone", hold: 3 },
    { slot: "dream-3-boat", hold: 3.5 },
    { slot: "dream-4-hands", hold: 2.5 },
    { slot: "dream-5-face", hold: 3 },
    { slot: "dream-6-hesta", hold: 4 },
    { slot: "dream-7-lantern", hold: 2.5 },
  ],
  /** Seconds: picture 7 going to white, the white held, then picture 8 with the line. */
  white: 1.5,
  /** 1.5 (was 1) so the cut to Lumi lands where the dream's sound bed ends its ringing, 29.4 s. */
  whiteHold: 1.5,
  /**
   * The sound under it all, from picture 1: music/dream-bed.mp3, 33 s, music 2 (Ladi, 26 Nov: "Definitely take two"),
   * the gameplay thread's mix of Eleven Music and ElevenLabs sound effects (gameplay/audio/dream/). Its
   * marks: the boat's water 7.4 s, the lantern flame 11.6, ringing on the white 26 to 29.4, then a quiet
   * morning room under Lumi's line. If the timings above change, the mix has to change with them.
   */
  bed: "dream-bed",
  wake: { slot: "dream-8-wake", hold: 3, lead: 0.5, line: { who: ["Lumi"], text: "You're late." } },
};

/**
 * The glow test, before run 6 (story/part1-cutscene-brief.md, section 2): seven wide pictures, the
 * cutscene thread's final set (production/story/part1/glowtest/final/README.md). Six are Ladi's (23 and
 * 24 Nov); picture 5, Rook proud, is the cutscene thread's pick, not seen by him. Mabry's captions are
 * the story thread's drafts, unvoiced, not seen by Ladi: she does not say "Lovely." after Lumi, and the
 * silence in picture 7 ends on one clap from off frame. A `layer` fades a light over the picture under
 * it (`over`: on top of the previous picture, not after a cut). How long each holds is the cutscene
 * thread's, stretched in picture 1 so both of Mabry's lines fit.
 */
export const GLOW = {
  /** Seconds: the cross-fade between pictures, each caption, the pause before it. */
  fade: 0.5,
  line: 2.2,
  gap: 0.4,
  pictures: [
    { slot: "gt-1-wide", hold: 4, lines: [{ who: ["Mabry"], text: "Nell. Both hands, dear." }, { who: ["Mabry"], text: "Lovely. Next." }] },
    { slot: "gt-2-lumi-dark", hold: 2.5, lines: [{ who: ["Mabry"], text: "Lumi." }] },
    { slot: "gt-3-glow-layer", over: true, layer: 1, hold: 1.5 },
    { slot: "gt-4-flood-nolight", cut: true, hold: 0 },
    { slot: "gt-4-flood-layer", over: true, layer: 0.4, hold: 3 },
    { slot: "gt-5-rook-proud", hold: 2 },
    { slot: "gt-6-hesta", hold: 3.5 },
    { slot: "gt-7-silence", hold: 2.5 },
  ] as { slot: string; hold: number; lines?: { who: string[]; text: string }[]; over?: true; layer?: number; cut?: true }[],
  /** After the clap: the hold, then the fade out with Mabry's last line over it. */
  clapTail: 0.8,
  out: 1.6,
  last: { who: ["Mabry"], text: "...Lovely. Next." },
};

/**
 * Supper, after run 7 (story/part1-cutscene-brief.md, 1c): one picture, Lumi's glow breathing on it,
 * and Dawn's creed said like grace. The picture is Ladi's ("Looks good", 25 Nov, 1:27 AM) and so are
 * the creed's four lines (25 Nov, 1:11 AM). The glow's breathing is his idea: about 60 to 100 percent
 * over four to six seconds. How long each line holds is the build's.
 */
export const SUPPER = {
  /**
   * Who says what is the story thread's DRAFT (25 Nov), not ruled by Ladi: Lumi leads, each says the
   * half of line two that is about them, and they say the last line together. The words are the four
   * he approved, unchanged; only line two is split at its full stop.
   */
  creed: [
    { who: ["Lumi"], text: "The sun gave light, and light is owed." },
    { who: ["Lumi"], text: "The bright were born to carry it." },
    { who: ["Rook"], text: "The rest were born to carry them." },
    { who: ["Rook"], text: "What the dark asks for, we give with open hands." },
    { who: ["Rook", "Lumi"], text: "No light goes out alone." },
  ],
  /** Seconds: the picture's fade, the hold before the first line, each line, the pause between lines, the hold after the last. */
  fade: 0.8,
  lead: 2.5,
  line: 4.5,
  gap: 0.7,
  tail: 3,
  /** The glow: its low point (of 1) and the seconds from low to full. */
  glow: { low: 0.6, rise: 5 },
};

const DRAFT = "Draft: not ruled by Ladi yet.";

export const PART1: Piece[] = [
  // Shown as its film, or its eight pictures (DREAM) if that can't play; take `scene` off and it is its card again.
  { id: "0", name: "Before run 1", kind: "card", scene: "dream", card: { heading: "Before run 1: the dream", summary: "The dream. Then Rook wakes to Lumi standing over him with his staff: \"You're late.\" Cut to the Kindling ground at night.", ruled: "Part ruled: the dream is in the bible, and how he wakes is Ladi's. The dream's pictures are not painted yet." } },
  { id: "1", name: "Run 1, the Kindling", kind: "run", run: 1 },
  { id: "1-2", name: "The kitchen, morning", kind: "card", scene: "kitchen", card: { heading: "The kitchen, morning", summary: "Lumi's lantern on the table. Lumi counting what it still needs, Rook at the stove: \"Next Kindling. We light it together.\" \"If you're not late.\" Rosalind's cup. Lumi at the door with his staff.", ruled: "Ruled: pictures 2 to 4 and the two lines are Ladi's. Picture 1, the lantern, is still the early draft." } },
  { id: "2", name: "Run 2, Lumi's lesson", kind: "run", run: 2 },
  { id: "2-3", name: "Walk 1, the pond", kind: "walk", walk: 1 },
  { id: "3", name: "Run 3, Granny's game", kind: "run", run: 3 },
  // Shown as its two pictures (EVENING); take `scene` off and it is its card again.
  { id: "3-4a", name: "The evening", kind: "card", scene: "evening", card: { heading: "Evening", summary: "Two pictures: honey drops at the pond; the kitchen table at night.", ruled: DRAFT } },
  { id: "3-4", name: "Walk 2, the morning of the job", kind: "walk", walk: 2 },
  { id: "4", name: "Run 4, the job", kind: "run", run: 4 },
  // The skiff coming in (HELD["4-5"]), the evening and the next morning on the island, the skiff leaving (HELD["4-5b"]).
  { id: "4-5", name: "The skiff home", kind: "card", scene: "held", card: { heading: "The skiff home", summary: "The skiff comes in to the home landing, Kes waiting.", ruled: "Ruled: walking the island after run 4 to talk to Kes, going home, and talking to her again the next day are Ladi's. The pictures and lines are draft." } },
  { id: "4-5w", name: "Walk, sunset", kind: "walk", walk: 7 },
  { id: "4-5m", name: "Walk, the next morning", kind: "walk", walk: 8 },
  { id: "4-5b", name: "The skiff leaves", kind: "card", scene: "held", card: { heading: "The skiff leaves", summary: "The skiff leaves for Kite Fell with Rook, Kes and Lumi, Maudie watching.", ruled: "Draft: to be redrawn from the personas." } },
  { id: "5", name: "Run 5, the race", kind: "run", run: 5 },
  // Walk 3's first state, walk number 6 in engine/walks.ts. Its old card is kept in case it is ever wanted again.
  { id: "5-6a", name: "Walk 3, an ordinary morning", kind: "walk", walk: 6, card: { heading: "Walk 3, first state: an ordinary morning", summary: "Nell, Kes and Moth offer the optional runs. Tapping Maudie at his door turns it into the festival morning and closes them for good.", ruled: "Part ruled: the two states, Maudie's tap and talking to the person are Ladi's. The lines are to be judged in game.", optional: true } },
  { id: "5-6", name: "Walk 3, the festival morning", kind: "walk", walk: 3 },
  // Shown as its seven pictures (GLOW); take `scene` off and it is its card again.
  { id: "5-6b", name: "The glow test", kind: "card", scene: "glow", card: { heading: "The glow test", summary: "Mabry's shrine: the glow test. Then the alarm at night (its pictures open run 6).", ruled: "Part ruled: the glow test is in the bible; its pictures are being settled with Ladi. The island going down into cloud is Ladi's pick." } },
  { id: "6", name: "Runs 6 and 7, the dying brazier", kind: "run", run: 6 },
  { id: "7-8a", name: "Supper", kind: "card", scene: "supper", card: { heading: "Supper", summary: "One picture: Rook and Lumi say Dawn's creed, Lumi on the bench beside him.", ruled: "Ruled: the supper is in the bible, and the picture, Lumi's seat and the creed's four lines are Ladi's." } },
  { id: "7-8", name: "Walk 4, night", kind: "walk", walk: 4 },
  // Shown as its four pictures (HELD["7-8b"]); take `scene` off and it is its card again.
  { id: "7-8b", name: "Hesta's hands, and morning", kind: "card", scene: "held", card: { heading: "Hesta's hands, and morning", summary: "Hesta on the terrace is shaking, her hands burned, and laughs it off, and sends him to bed. A night goes by.", ruled: "Part ruled: Hesta's hands are in the bible. The rest is draft." } },
  // Ladi (26 Nov): he wakes in his house, and Moth at the sky skiff has the next job.
  { id: "7-8c", name: "Walk, the morning of the Sieve", kind: "walk", walk: 9 },
  { id: "8", name: "Run 8, the Sieve", kind: "run", run: 8 },
  { id: "8-9", name: "Walk 5, dusk", kind: "walk", walk: 5 },
  // Shown as its thirteen pictures (HELD["8-9b"]); take `scene` off and it is its card again.
  { id: "8-9b", name: "The beacon and the send-off", kind: "card", scene: "held", card: { heading: "The beacon and the send-off", summary: "The beacon lights on the low one. At the landing Hesta plots the course, Kes goes, Lumi stays, and Hesta lights the unfinished lantern.", ruled: "Part ruled: the send-off is in the bible. The lines and the lantern being lit are draft. A storyboard only." } },
  { id: "9", name: "Run 9, the rescue", kind: "run", run: 9 },
  // Shown as its eight pictures (HELD["9-10"]); take `scene` off and it is its card again.
  { id: "9-10", name: "The ferryman's ship", kind: "card", scene: "held", card: { heading: "Eight pictures, before the ship", summary: "The shadow heading for home. Kes: \"Then come on.\" The dream, one beat. The ferryman: \"Over here! I know a shorter way.\" Kes: \"Race you home, then.\" Rook: \"...\" Kes: \"Go. I'm right behind you.\" His back as he boards.", ruled: "Part ruled: the shadow as his reason and Kes's line after the joke are Ladi's. The wording and the pictures are draft." } },
  { id: "10", name: "Run 10, the ship home", kind: "run", run: 10 },
  // Shown as its 25 pictures (HELD["11"]); take `scene` off and it is its card again.
  { id: "11", name: "The Offering", kind: "card", scene: "held", card: { heading: "The Offering, at first light", summary: "The end of Part 1.", ruled: "Part ruled: in the bible, and \"at first light\" is Ladi's. A storyboard only.", end: true } },
];

export const pieceIndex = (id: string) => PART1.findIndex((p) => p.id === id);

/** The optional runs a walk card can open (walk 3's first state). */
export const OPTIONAL_RUNS = [
  { id: "o1", label: "Granny's rematch", who: "Nell" },
  { id: "o2", label: "Lumi's lesson with Kes", who: "Kes" },
  { id: "o3c", label: "Kes's rematch on the Fell", who: "Kes" },
  { id: "o3a", label: "Moss Hollow", who: "Moth" },
  { id: "o3b", label: "Tidepool Steps", who: "Moth" },
] as const;

const KEY = "lanternfall.part1";

/** The piece he is on (its index), or -1 if Part 1 was never started here. */
export function loadPlace(): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at?: string } | null;
    const i = v?.at ? pieceIndex(v.at) : -1;
    return i;
  } catch {
    return -1;
  }
}

/** Has Part 1 ever been played to its end here? */
export function donePart1(): boolean {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "null") as { done?: boolean } | null)?.done === true;
  } catch {
    return false;
  }
}

/** Part 1 played to its end: the next Play starts from the beginning. That it was finished, and how far he got, are kept. */
export function finishPlace() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ far: PART1[PART1.length - 1]!.id, done: true }));
  } catch {
    /* storage blocked: the place lasts this page only */
  }
}

/** The furthest piece he has reached (its index), kept through "Start again", or -1. */
export function loadFar(): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at?: string; far?: string } | null;
    return Math.max(v?.far ? pieceIndex(v.far) : -1, v?.at ? pieceIndex(v.at) : -1);
  } catch {
    return -1;
  }
}

export function savePlace(i: number) {
  try {
    if (i < 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ at: PART1[i]!.id, far: PART1[Math.max(i, loadFar())]!.id, ...(donePart1() && { done: true }) }));
  } catch {
    /* storage blocked: the place lasts this page only */
  }
}

/**
 * The menu buttons that open one run on its own, and the piece that has to be reached before each
 * shows while Part 1 is under way (brief rule 5: nothing the story has not shown appears early).
 * The optional runs show from the walk that offers them.
 */
export const MENU_RUNS: { button: string; piece: string }[] = [
  { button: "story", piece: "1" },
  { button: "story2", piece: "2" },
  { button: "story3", piece: "3" },
  { button: "story4", piece: "4" },
  { button: "story5", piece: "5" },
  { button: "story6", piece: "6" },
  { button: "story8", piece: "8" },
  { button: "story9", piece: "9" },
  { button: "story10", piece: "10" },
  { button: "story-o1", piece: "3-4" },
  { button: "story-o2", piece: "5-6a" },
  { button: "story-o3c", piece: "5-6a" },
  { button: "story-o3a", piece: "5-6a" },
  { button: "story-o3b", piece: "5-6a" },
];

/** Which piece a finished run is, by its title (runs 6 and 7 are one piece). */
export function pieceOfRun(title: string): number {
  const run: Record<string, Run> = { "The Grand Kindling": 1, "Lumi's lesson": 2, "Granny's game": 3, "A job": 4, "The race": 5, "The dying brazier": 6, "A harder job": 8, "The rescue": 9, "The ship home": 10 };
  const r = run[title];
  return r === undefined ? -1 : PART1.findIndex((p) => p.kind === "run" && p.run === r);
}

/** The walk piece for a walk number. */
export const pieceOfWalk = (n: number) => PART1.findIndex((p) => p.kind === "walk" && p.walk === n);
