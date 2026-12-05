import { describe, expect, it } from "vitest";
import { ARRIVAL } from "../src/engine/arrival.js";
import { ArrivalRoom } from "../src/server/arrival.js";

describe("Part 2, the arrival at the wreck city", () => {
  it("Ladi's scene at Fen's mother's door: the greeting, the boy to his mother, the blood, she takes him in, the coin, Solenne leaves, Rook asks and the Fixer answers", () => {
    const said: { who: string; text: string; draft?: boolean; thought?: boolean }[] = [], steps: string[] = [];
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
    expect(steps).toEqual(["in", "greet", "call", "hug", "bleeding", "blood", "thought", "wash", "thanks", "inside", "coin", "leave", "thank", "ask", "answer", "name", "done"]);
    // The words, in order, none of them marked draft; the thought is Rook's and is a thought.
    const L = ARRIVAL.lines;
    expect(said.map((l) => [l.who, l.text])).toEqual([L.greet, L.call, L.bleeding, L.blood, L.thought, L.wash, L.thanks, L.thank, L.ask, L.answer, L.name].map((l) => [l.who, l.text]));
    expect(said.every((l) => !l.draft)).toBe(true);
    expect(said.map((l) => !!l.thought)).toEqual([false, false, false, false, true, false, false, false, false, false, false]);
    // The Fixer's answer is Ladi's word for word, one line.
    expect(said[7]!.text).toBe("Ah, I must thank you for your help on this job. Usually jobs that far out, the children we search for don't make it back...");
    expect(said[10]!.text).toBe("...I should say, people around here call me the Fixer. It's a pleasure to make your acquaintance. Let's not talk out here though. Follow me.");
    // His tag reads "???" until the end of that line.
    expect(named).toEqual({ atName: false, end: true });
    expect(said[9]!.text).toBe("Not quite. He was a missing child whom his mother asked to find. The neighborhood kids went scavenging in the outskirts and ran into some trouble apparently. They came back without Fen. So his mother called me - and I called Solenne.");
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
