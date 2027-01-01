// Filmed story moments: a clip that plays over the board in place of a scene (client/film.ts), with the scene's own lines as
// captions, said in their own voices. Nobody's mouth moves in a clip (it would not match the voice): the speaker gets a face panel (`panel`). One person's
// panel in a scene may talk (client/talking-face.ts); the others' are still. The clip is
// silent: the voices, the music and the place's sounds are the game's, so the volume settings hold. A room that has one waits
// for the page's `on`: with `live` the film could not be shown, and the room plays the scene on the board instead.

import { CAMP } from "./camp.js";
import { HUB_SCENE } from "./hub.js";
import { OFFSPRING } from "./offspring.js";
import { RUN2_YARD } from "./run2-scene.js";

export interface FilmLine {
  /** Seconds into the clip. Past its end: said over the last frame, once the line before is done. */
  at: number;
  who: string;
  text: string;
  /** Their panel comes in with the line: their face can't be seen in the shot, or their mouth doesn't move in it. */
  panel?: true;
  /** The panel's face, where the line's own is not the one (engine/moods.ts). */
  mood?: string;
  /** The panel's face changes to this one, so long after the line starts (s): one drawing fades into the other. */
  turn?: { mood: string; after: number };
  /** Seconds into the clip its caption (and panel) goes, in place of the film's `clear`: a line with no voice in the game, timed to the cut. */
  until?: number;
}

export interface Film {
  /** public/film/<src>.mp4 */
  src: string;
  /** Seconds the clip runs. Its last frame is held while a line is still being said. */
  sec: number;
  lines: FilmLine[];
  /** The clip carries all its sound, its voices with it: a line is only its caption. Left out: the clip is silent and the game says the lines. */
  sound?: true;
  /** It ends on white, and the room goes on from the white: it stays up, all white, until the room stops asking for it, so nothing of the board shows between. */
  white?: true;
  /** A line's caption and panel go so long after it has been said (s). Left out: they stay until the next line, or the end. */
  clear?: number;
}

/** How long the page waits for a clip that has not come before the scene plays live (s), and the fade in and out (s). */
export const FILM = { wait: 4, fade: 0.5, hold: 0.6 };

const [outrider, rook] = CAMP.welcome;
const yard = RUN2_YARD.lines;
const after = OFFSPRING.afterLines;
/** One of run 2's yard lines (engine/run2-scene.ts). */
const yardLine = (at: number, l: { who: string; text: string }): FilmLine => ({ at, who: l.who, text: l.text });

export const FILMS = {
  /** Part 1, after the dream's "You're late.": Rook and Lumi come up to the Kindling, just before run 1. No words. */
  "kindling-open": { src: "kindling-open", sec: 5.8, lines: [] },
  /** Run 1's ending (client/ending.ts), inside its two faces cards and on its clock: they look up, then her count. The ending says the lines. */
  "kindling-faces-1": { src: "kindling-faces-1", sec: 5, lines: [] },
  "kindling-faces-2": { src: "kindling-faces-2", sec: 5, lines: [] },
  /** Rook comes in at the crew's gate (Ladi, 24 Dec: film for the big moments, face panels elsewhere). */
  "camp-welcome": {
    src: "camp-welcome",
    sec: 11.3,
    lines: [
      { at: 0.3, who: outrider!.who, text: outrider!.text, panel: true, mood: "neutral" },
      // He smiles in the pause after "Thank you." (Ladi, 25 Dec: "starts with Rook's neutral face then transitions to the smile").
      { at: 8.2, who: rook!.who, text: rook!.text, panel: true, mood: "neutral", turn: { mood: "warm", after: 0.9 } },
    ],
  },
  /**
   * Part 1's opening, Rook's dream (Ladi, 24 Dec: "HD film, like the menu films"), cut to the marks of its sound bed (DREAM in
   * client/part1.ts). The white and the cut to Lumi are in the clip, and her line is the only one. tools/dream-cut.py makes it.
   */
  dream: { src: "dream", sec: 33, lines: [{ at: 29.9, who: "Lumi", text: "You're late." }] },
  /**
   * Run 2's ending (server/run2-scene.ts), from the offspring's coming over the wall to Solenne's light: right after Rook's
   * "The shadows have all disappeared...", and it ends on the white his eyes open from. The clip as Ladi approved it (27 Dec, version 15),
   * all its sound and voices in it. Rook's thought (`seen`'s last) is not in it. tools/yard-cut.py makes it and prints where
   * each line starts.
   */
  yard: {
    src: "yard",
    sec: 143.2,
    sound: true,
    white: true,
    clear: 0.4,
    lines: [
      yardLine(2.2, yard.seen[0]!),
      yardLine(10.62, yard.seen[1]!),
      yardLine(16.12, yard.round[0]!),
      yardLine(25.51, yard.fail[0]!),
      yardLine(31.19, yard.fail[1]!),
      yardLine(37.48, yard.fail[2]!),
      yardLine(42.28, yard.dark[0]!),
      yardLine(47.15, yard.grab[0]!),
      yardLine(50.2, yard.grab[1]!),
      yardLine(68.64, RUN2_YARD.gate.whisper),
      yardLine(120.98, yard.hood[0]!),
    ],
  },
  /**
   * Run 2's last moment (server/run2-scene.ts, in place of the still "run2-close"), after Rook wakes and before run 3: Solenne
   * holds it off, and her light makes it rock back. The meres film thread's first cut with the music taken out, Ladi's pick on
   * 30 Dec ("Let's just go with take 1"). No words; its wind and thuds are in it.
   */
  holds: { src: "holds", sec: 4.75, sound: true, lines: [] },
  /**
   * Part 2's opening, Rook waking in the wreck (client/part2.ts HELD2["0"], in place of its four pictures): version 4 of the film
   * thread's cut, accepted by Ladi on 27 Dec ("Passable yes"), all its sound in it. His two thoughts are captions only, as they
   * have always been (Ladi, 5 Dec: "Let's keep rooks thoughts unvoiced"), each up for as long as the cut gives it.
   */
  /**
   * Part 2's open walk, at no warmth (server/roadwalk.ts, R.rescue.film, in place of the in-engine rescue): the rescue film
   * thread's third cut, accepted by Ladi on 29 Dec ("This will work... we don't need to make any changes to this until January
   * 7th"). All its sound is in it, her line with it (Gemini reading A), and no music. It plays whole every time.
   */
  rescue: {
    src: "rescue",
    sec: 25.71,
    sound: true,
    lines: [{ at: 16.05, until: 17.9, who: "Solenne", text: "Get up, Salvage." }],
  },
  /**
   * Part 2, between the open walk and run 5 (client/part2.ts HELD2["1-2d"]): the night going by. The three leave with the camp a
   * small red glow far behind, cross the dead camp among the hulls, and at first light Rook looks back over the meres to the depths.
   * The meres film thread's cut "meres-road-1", approved by Ladi on 31 Dec ("Looks good"). No words and no music; its wind,
   * steps and thunder are in it.
   */
  road: { src: "road", sec: 15.54, sound: true, lines: [] },
  /**
   * Part 2's hub, the first night (server/hub.ts, HUB.film, in place of the walk-up, her hand, the Fixer's ask, her answer and
   * her exit): the hand film thread's sixth cut, approved by Ladi on 1 Jan ("It's good for now", "The handoff"), in place of the
   * third (approved 30 Dec). Both voices and all its sounds are in it, and no music. The captions are HUB_SCENE's own words: the
   * Fixer's at the third cut's times plus 0.88 s, Solenne's measured afresh in this cut.
   */
  hand: {
    src: "hand",
    sec: 42.67,
    sound: true,
    lines: [
      { at: 16.24, until: 24.33, who: HUB_SCENE.stay.who, text: HUB_SCENE.stay.text },
      { at: 26.07, until: 26.83, who: HUB_SCENE.later.who, text: HUB_SCENE.later.text },
    ],
  },
  wake: {
    src: "wake",
    sec: 29.25,
    sound: true,
    lines: [
      { at: 5.79, until: 9.4, who: "Rook", text: "She sent me the long way." },
      { at: 14.1, until: 17.48, who: "Rook", text: "Ground doesn't just go. Not like that." },
    ],
  },
  /**
   * Part 1's glow test, before run 6 (client/part1.ts GLOW, in place of its pictures): the film thread's final cut, approved by
   * Ladi on 27 Dec ("This works"). Its sound is all in it: Mabry's four lines, the birds, the clap, the water and the lamp. The
   * last line plays over the fade to black.
   */
  glow: {
    src: "glow",
    sec: 48.75,
    sound: true,
    lines: [
      { at: 0.35, until: 3.05, who: "Mabry", text: "Nell. Both hands, dear." },
      { at: 5.2, until: 7.41, who: "Mabry", text: "Lovely. Next." },
      { at: 8.45, until: 9.59, who: "Mabry", text: "Lumi." },
      { at: 44.22, until: 47.55, who: "Mabry", text: "...Lovely. Next." },
    ],
  },
  /**
   * Part 2, after run 4's kill (client/part2.ts HELD2["4e"], in place of its fourteen pictures): the cut Ladi approved on 27 Dec
   * ("It looks good"), all its sound and voices in it. Solenne's hair and eyes catch gold once, just after "The one deciding which."
   */
  after: {
    src: "after",
    sec: 69.67,
    sound: true,
    lines: [
      { at: 18, until: 24.17, who: "Solenne", text: after.noGlow },
      { at: 25.55, until: 27.55, who: "Rook", text: after.who },
      { at: 28.1, until: 29.78, who: "Solenne", text: after.deciding },
      { at: 35.9, until: 38.87, who: "Rook", text: after.lantern },
      { at: 39.67, until: 41.68, who: "Solenne", text: after.held },
      { at: 51.1, until: 54.38, who: "Solenne", text: after.move },
    ],
  },
  /**
   * Part 1's send-off, before run 9 (client/part1.ts HELD["8-9b"], in place of its thirteen pictures): the film thread's fourth
   * cut, approved by Ladi on 27 Dec ("send off is good to go into the game"), all its sound and voices in it. Hesta's long line
   * is one line in four captions, as in the cut.
   */
  sendoff: {
    src: "send-off",
    sec: 73.5,
    sound: true,
    lines: [
      { at: 9.75, until: 14.17, who: "Manu", text: "My mother won't get in a boat before the children do. Make her." },
      { at: 14.25, until: 16.7, who: "Hesta", text: "The low one's going under, Rook." },
      { at: 16.75, until: 18.4, who: "Hesta", text: "Get them onto their boats," },
      { at: 18.45, until: 21.5, who: "Hesta", text: "and bring the boats home the long way round." },
      { at: 21.55, until: 24.34, who: "Hesta", text: "Don't cut across open cloud in the dark." },
      { at: 25.75, until: 27.9, who: "Kes", text: "Keep the island up till we're back, Captain." },
      { at: 27.95, until: 29, who: "Lumi", text: "I will." },
      { at: 30.95, until: 32.14, who: "Lumi", text: "Don't chip it." },
      { at: 32.3, until: 35.69, who: "Rook", text: "Leave the last pane. We light it together, remember." },
      { at: 39, until: 41.42, who: "Lumi", text: "Next Kindling. I know." },
      { at: 43.25, until: 47.88, who: "Hesta", text: "He'll want something to steer home by, Sparkbug. Let me." },
      { at: 49.25, until: 50.54, who: "Lumi", text: "Dad?" },
      { at: 52.65, until: 53.71, who: "Rook", text: "Go on." },
      { at: 59.92, until: 64.06, who: "Hesta", text: "Stay put, Sparkbug. Keep that lantern lit." },
    ],
  },
  /**
   * Part 1's end, the Offering (client/part1.ts HELD["11"], in place of its twenty-five pictures): the film thread's fifth cut,
   * approved by Ladi on 27 Dec, all its sound and voices in it. Mouths stay closed while the voices play, as in the dream.
   * Hesta's long line is one line in three captions.
   */
  offering: {
    src: "offering",
    sec: 135.2,
    sound: true,
    lines: [
      { at: 9.3, until: 14.32, who: "The village", text: "The sun gave light, and light is owed." },
      { at: 14.5, until: 22.01, who: "The village", text: "The bright were born to carry it. The rest were born to carry them." },
      { at: 24.5, until: 25.5, who: "Rook", text: "Lumi!" },
      { at: 36.6, until: 42.62, who: "The village", text: "What the dark asks for, we give with open hands." },
      { at: 48.2, until: 50.93, who: "Rook", text: "Granny. That's Lumi out there." },
      { at: 52.3, until: 55.07, who: "Hesta", text: "You were meant to come round with the boats." },
      { at: 68.3, until: 71.59, who: "Rook", text: "They'll listen to you. Stop it. Granny, she's nine." },
      { at: 73.5, until: 77.5, who: "Hesta", text: "I sent you the long way so you'd be spared this." },
      { at: 77.55, until: 79.9, who: "Hesta", text: "I spared your life, Rook." },
      { at: 80.1, until: 81.5, who: "Hesta", text: "Run along." },
      { at: 84, until: 86.74, who: "Rook", text: "Then me. Put me out there." },
      { at: 88.5, until: 91.84, who: "Hesta", text: "You? There's no light in you to give." },
      { at: 94.8, until: 95.9, who: "Rook", text: "Please." },
      { at: 98.3, until: 100.84, who: "Hesta", text: "You never did know when to stop, Rook." },
      { at: 114.7, until: 115.8, who: "Lumi", text: "Dad!" },
      { at: 125, until: 128.93, who: "The village", text: "No light goes out alone." },
    ],
  },
} satisfies Record<string, Film>;

export type FilmId = keyof typeof FILMS;
