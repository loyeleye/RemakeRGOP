/**
 * Which of Part 2's lines go in the dialogue box and not in a bubble over the speaker (Ladi, 7 Dec: "Let's keep any bark
 * bubbles that are up to three lines long or any that are core to the story or need to be bark bubbles as bark bubbles and
 * move the long story driven lines to be their own dialogue text box. And if we have at least one dialogue text box try to
 * make most of the conversation as dialogue boxes for consistency.").
 *
 * A bubble holds about 34 letters a line, so a line past `maxChars` runs to a fourth line: it goes in the box, and so does
 * the rest of the conversation it is part of. Rook's thoughts stay bubbles over him (unvoiced, as ruled), whatever they sit in.
 */
export const BOXED = { on: 1, maxChars: 102 };

const boxed = new WeakSet<object>();
/** One conversation: if any line of it is too long for a bubble, the whole of it goes in the box. */
export function boxGroup<T extends { text: string }>(lines: readonly T[]): readonly T[] {
  if (BOXED.on && lines.some((l) => l.text.length > BOXED.maxChars)) for (const l of lines) boxed.add(l);
  return lines;
}
/** This line goes in the box: it is too long for a bubble, or it is part of a conversation that has such a line. */
export const isBoxed = (l: { text: string }): boolean => !!BOXED.on && (boxed.has(l) || l.text.length > BOXED.maxChars);
/** The wire's mark for it. */
export const boxMark = (l: { text: string }): { talk?: true } => (isBoxed(l) ? { talk: true } : {});
