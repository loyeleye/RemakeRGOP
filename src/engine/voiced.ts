// Whether a line has its own voice clip (client/voice-lines.ts, timed in voice-durations.ts). Part 2's rooms send a line
// quiet (a bubble with no sound) unless it does, so a voiced line is heard and an unvoiced one makes no babble.
import { VOICE_SECONDS } from "./voice-durations.js";

export const voiced = (who: string, text: string) => VOICE_SECONDS[`${who}|${text}`] !== undefined;
