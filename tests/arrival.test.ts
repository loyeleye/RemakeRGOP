import { describe, expect, it } from "vitest";
import { ARRIVAL } from "../src/engine/arrival.js";
import { ArrivalRoom } from "../src/server/arrival.js";

describe("Part 2, the arrival at the wreck city", () => {
  it("they walk in, the Fixer says his one line, coin is seen, the boy runs to his mother, and it hands on", () => {
    const said: { who: string; text: string; draft?: boolean }[] = [], steps: string[] = [];
    const r = new ArrivalRoom({ every: () => () => {} }, () => 1);
    const c = r.connect((m) => {
      if (m.t === "say") said.push(...m.lines);
    });
    c.message(JSON.stringify({ t: "hello" }));
    let coin = false;
    for (let i = 0; i < 600 && !r.state.done; i++) {
      if (r.state.panels) c.message(JSON.stringify({ t: "panels", done: r.state.panels.n }));
      r.onTick();
      if (steps[steps.length - 1] !== r.state.step) steps.push(r.state.step);
      coin ||= !!r.storyView().arrival?.coin;
    }
    expect(r.state.done).toBe(true);
    expect(steps).toEqual(["in", "line", "coin", "run", "mother", "look", "job", "done"]);
    expect(said).toEqual([expect.objectContaining({ who: "The Fixer", text: ARRIVAL.line.text })]);
    expect(said[0]!.draft).toBeUndefined();
    expect(coin).toBe(true);
    const g = r.state.game, at = (id: number) => g.players.find((p) => p.id === id)!.pos, d = (a: number, b: number) => Math.max(Math.abs(at(a).x - at(b).x), Math.abs(at(a).y - at(b).y));
    // The boy is at his mother's; Rook and Solenne are still at the Fixer's.
    expect(d(r.state.ids.fen, r.state.ids.mother)).toBeLessThanOrEqual(1);
    expect(d(r.state.ids.rook, r.state.ids.her)).toBeLessThanOrEqual(3);
    expect(d(r.state.ids.fixer, r.state.ids.her)).toBeLessThanOrEqual(1);
    expect(d(r.state.ids.rook, r.state.ids.mother)).toBeGreaterThan(8);
  });
});
