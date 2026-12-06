import { describe, expect, it } from "vitest";
import { ARRIVAL, bubbles } from "../src/engine/arrival.js";
import { PANELS } from "../src/engine/panels.js";
import { ArrivalRoom } from "../src/server/arrival.js";

describe("Part 2, the arrival at the wreck city", () => {
  it("Ladi's scene at Fen's mother's door: the greeting, the boy to his mother, the blood, she takes him in, the coin, Solenne leaves, Rook asks and the Fixer answers", () => {
    const said: { who: string; text: string; draft?: boolean; thought?: boolean }[] = [], steps: string[] = [];
    const stills: string[] = [];
    const r = new ArrivalRoom({ every: () => () => {} }, () => 1);
    const c = r.connect((m) => {
      if (m.t === "say") said.push(...m.lines);
    });
    c.message(JSON.stringify({ t: "hello" }));
    const g = () => r.state.game, at = (id: number) => g().players.find((p) => p.id === id)!.pos, d = (a: number, b: number) => Math.max(Math.abs(at(a).x - at(b).x), Math.abs(at(a).y - at(b).y));
    const ids = r.state.ids;
    const named: { atName: boolean | null; end: boolean } = { atName: null, end: false };
    let coin = false, hug = 99, goneAtAsk: number[] = [], herAtCoin = { x: 0, y: 0 };
    for (let i = 0; i < 1200 && !r.state.done; i++) {
      if (r.state.panels && stills[stills.length - 1] !== r.state.panels.id) stills.push(r.state.panels.id);
      if (r.state.panels) c.message(JSON.stringify({ t: "panels", done: r.state.panels.n }));
      r.onTick();
      if (steps[steps.length - 1] !== r.state.step) steps.push(r.state.step);
      coin ||= !!r.storyView().arrival?.coin;
      if (r.state.step === "hug") hug = d(ids.fen, ids.mother);
      if (r.state.step === "coin") herAtCoin = { ...at(ids.her) };
      if (r.state.step === "ask") goneAtAsk = [...r.state.gone];
      if (r.state.step === "name" && named.atName === null) named.atName = !!r.storyView().arrival!.named;
    }
    expect(r.state.done).toBe(true);
    named.end = !!r.storyView().arrival!.named;
    expect(steps).toEqual(["in", "greet", "call", "hug", "blood", "thought", "wash", "thanks", "inside", "coin", "leave", "thank", "ask", "answer", "name", "done"]);
    // The words, in order, none of them marked draft; the thought is Rook's and is a thought.
    const L = ARRIVAL.lines;
    // The Fixer's long lines come a sentence to a bubble (Ladi, 4 Dec); put back together, each is his line word for word.
    const whole: { who: string; text: string; thought?: boolean }[] = [];
    for (let i = 0; i < said.length; ) {
      const n = said[i]!.who === "The Fixer" ? [L.thank, L.answer, L.name].map((l) => bubbles(l.text)).find((bs) => bs[0] === said[i]!.text)?.length ?? 1 : 1;
      whole.push({ ...said[i]!, text: said.slice(i, i + n).map((l) => l.text).join(" ") });
      i += n;
    }
    const bits = said.slice();
    said.length = 0;
    said.push(...whole);
    expect(bits.filter((l) => l.who === "The Fixer").map((l) => l.text)).toEqual([
      "Ah, so you made it out.",
      "Ah, I must thank you for your help on this job.", "Usually jobs that far out, the children we search for don't make it back...",
      "Not quite. He was a missing child whom his mother asked to find.", "The neighborhood kids went scavenging in the outskirts and ran into some trouble apparently.", "They came back without Fen.", "So his mother called me - and I called Solenne.",
      "...I should say, people around here call me the Fixer.", "It's a pleasure to make your acquaintance.", "Let's not talk out here though. Follow me.",
    ]);
    for (const l of [L.thank, L.answer, L.name]) expect(bubbles(l.text).join(" ")).toBe(l.text);
    // The blood's two lines and her thanks are said on the homecoming's stills, not on the map.
    expect(stills).toEqual(["city-wide", "home", "home-thanks"]);
    expect(PANELS.home.panels.flatMap((p) => ("line" in p ? [p.line] : []))).toEqual([L.bleeding, L.blood]);
    expect(PANELS["home-thanks"].panels[0]!.line).toBe(L.thanks);
    expect(said.map((l) => [l.who, l.text])).toEqual([L.greet, L.call, L.thought, L.wash, L.thank, L.ask, L.answer, L.name].map((l) => [l.who, l.text]));
    expect(said.every((l) => !l.draft)).toBe(true);
    expect(said.map((l) => !!l.thought)).toEqual([false, false, true, false, false, false, false, false]);
    // The Fixer's answer is Ladi's word for word, one line.
    expect(said[4]!.text).toBe("Ah, I must thank you for your help on this job. Usually jobs that far out, the children we search for don't make it back...");
    expect(said[7]!.text).toBe("...I should say, people around here call me the Fixer. It's a pleasure to make your acquaintance. Let's not talk out here though. Follow me.");
    // His tag reads "???" until the end of that line.
    expect(named).toEqual({ atName: false, end: true });
    expect(said[6]!.text).toBe("Not quite. He was a missing child whom his mother asked to find. The neighborhood kids went scavenging in the outskirts and ran into some trouble apparently. They came back without Fen. So his mother called me - and I called Solenne.");
    expect(said[0]!.text).toBe("Ah, so you made it out.");
    expect(coin).toBe(true);
    // He reached her; the two are indoors before the coin; she has walked off before Rook asks, and is out of sight by the end.
    expect(hug).toBeLessThanOrEqual(1);
    expect(goneAtAsk).toEqual(expect.arrayContaining([ids.fen, ids.mother]));
    expect(r.state.gone).toEqual(expect.arrayContaining([ids.fen, ids.mother, ids.her]));
    expect(Math.max(Math.abs(at(ids.her).x - herAtCoin.x), Math.abs(at(ids.her).y - herAtCoin.y))).toBeGreaterThan(5);
    // Rook and the Fixer are left in the street by her door.
    expect(d(ids.rook, ids.fixer)).toBeLessThanOrEqual(4);
    expect(r.storyView().arrival!.gone).toEqual(r.state.gone);
  });
});
