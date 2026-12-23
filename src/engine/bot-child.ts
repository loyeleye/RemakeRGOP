import type { BotStyle } from "./bot.js";

/**
 * The child's bot style: never pushes, a little sloppy, straight pulls only. In a module of its own so the story
 * maps can use it at import without loading bot.ts, which needs game.ts, which needs the maps (an import loop).
 */
export const BOT_CHILD: BotStyle = { pushy: 0, sloppiness: 0.12, straightOnly: true, earlyRelease: 0.15, poorSpot: 0.3, wrongWisp: 0.2 };
