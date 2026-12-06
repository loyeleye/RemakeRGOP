// Whether a line has its own voice clip (client/voice-lines.ts, timed in voice-durations.ts). Part 2's rooms send a line
// quiet (a bubble with no sound) unless it does, so a voiced line is heard and an unvoiced one makes no babble.
import { VOICE_SECONDS } from "./voice-durations.js";

export const voiced = (who: string, text: string) => VOICE_SECONDS[`${who}|${text}`] !== undefined;

/**
 * Rook's thoughts are silent bubbles (Ladi, 5 Dec, 2:20 PM PT: "Let's keep rooks thoughts unvoiced. They seem weird voiced"), in
 * place of the 30 Nov ruling that Part 2's thoughts are said aloud. 0: a thought never plays its clip, wherever it is sent from.
 * 1: a thought marked `aloud` plays its clip as before. The clips stay in the build, so this is one switch either way.
 */
export const THOUGHTS = { aloud: 0 };
/** His thoughts that are captions in the picture scenes, where a line has no thought mark of its own. */
const SCENE_THOUGHTS = new Set([
  "She sent me the long way.",
  "Ground doesn't just go. Not like that.",
  "Ground doesn't just go.",
  "Not like that.",
  "There is a way up, and somebody owns it.",
  "Lumi hums that one.",
  "That's the tune Lumi hums at home.",
  "That is a great deal of fire for six people.",
  "Five of them, and the boy makes six.",
  "They bar this every night, and tonight it stands open for me.",
  "Past those lamps I would not last the night.",
  "I'll eat, and I'll watch their hands while I do.",
  "He weighed that like a man who means to sell it.",
  "He's not theirs.",
  "They stop where the light stops.",
]);
/** A picture scene's caption that is one of Rook's thoughts, and so is not voiced. */
export const silentThought = (who: string[], text: string) => !THOUGHTS.aloud && who.length === 1 && who[0] === "Rook" && SCENE_THOUGHTS.has(text);
