import { describe, expect, it } from "vitest";
import { BORDER } from "../src/engine/border.js";
import { CAMP, CREW, type CampLine } from "../src/engine/camp.js";
import { DAY } from "../src/engine/day.js";
import { NIGHT2 } from "../src/engine/night2.js";
import { RUN2 } from "../src/engine/run2.js";
import { voiced } from "../src/engine/voiced.js";

// The story thread's set of 7 Dec (story/part2-crew-final-set.md): 80 spoken lines, V1 to V80, thirteen thoughts and two "..." bubbles.
describe("the crew's camp, run 1 to run 4: the set of 7 Dec", () => {
  const camp = (ls: CampLine[]) => ls.map((l) => ({ who: l.who, text: l.text, spoken: l.who !== "Rook" || !!l.said, final: !!l.final }));
  const day = (ls: { by: string; text: string; thought?: true; draft?: true }[]) => ls.map((l) => ({ who: l.by === "rook" ? "Rook" : CREW[l.by as keyof typeof CREW], text: l.text, spoken: !l.thought, final: !l.draft }));
  const all = [
    ...camp(CAMP.welcome),
    ...Object.values(CAMP.says).flatMap((s) => camp([...s.first, ...(s.again ?? [])])),
    ...camp([...CAMP.shadesSay.first, ...CAMP.shadesSay.again]),
    ...CAMP.taps.flatMap((t) => camp(t.first)),
    ...day(DAY.opening.lines),
    ...Object.values(DAY.talk.who).flatMap((w) => day([...w.first, ...w.again, ...(w.once ?? [])])),
    ...camp(DAY.ask),
    ...camp(Object.values(BORDER.lines)),
    ...camp(Object.values(BORDER.walk.lines)),
    ...camp([...NIGHT2.she.lines, ...NIGHT2.ask.lines, NIGHT2.ask.declined, NIGHT2.ask.again, NIGHT2.ask.yes]),
    ...RUN2.end.yard.lines.lure.map((l) => ({ who: l.who, text: l.text, spoken: !l.thought, final: !!l.ruled })),
  ];

  // V76 is the one open draft: the story thread's "Lad." of 8 Dec, after Ladi's note that it was not clear who the cook meant; silent until ruled and voiced.
  const V76 = "Lad. You stay by the wagons. You don't come down till I come and get you.";
  it("no line of it carries the draft mark, but the cook's reworded wagons line", () => {
    expect(all.filter((l) => !l.final).map((l) => l.text)).toEqual([V76]);
  });

  it("every spoken line has a take with exactly its words, except the two \"...\" bubbles; the lift still's five are among them", () => {
    const spoken = all.filter((l) => l.spoken && l.text !== "...");
    expect(spoken.filter((l) => !voiced(l.who, l.text)).map((l) => `${l.who}|${l.text}`)).toEqual([`The cook|${V76}`]);
    // 80 lines less the five over the lift still (client/part2.ts), which are checked by their words here. The gate's ask on the lamp run is V58 again.
    expect(new Set(spoken.map((l) => `${l.who}|${l.text}`)).size).toBe(75);
    for (const [who, text] of [
      ["Rook", "Is there a way back up there?"],
      ["The lamp hand", "There's the lift! It's in the big town. Everybody says it goes right up through the..."],
      ["The cook", "It's the order's lift, and they don't sell places on it. Not to us and not to you. Who've you got up there?"],
      ["Rook", "My daughter's up there. She's nine, and I have to get home to her."],
      ["Outrider", "Nine. That's a good age, friend. Did you get enough to eat?"],
    ] as const) expect([text, voiced(who, text)]).toEqual([text, true]);
    expect(all.filter((l) => l.text === "...").map((l) => l.who).sort()).toEqual(["Rook", "The boy"]);
  });

  it("Rook's thoughts in it are never spoken, and the cut one is gone", () => {
    const thoughts = all.filter((l) => !l.spoken).map((l) => l.text);
    expect(new Set(thoughts).size).toBe(11);
    expect(thoughts).not.toContain("Wait, I lit that fire for them.");
    expect(voiced("Rook", "Wait, I lit that fire for them.")).toBe(false);
  });
});
