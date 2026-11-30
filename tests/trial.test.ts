import { describe, expect, it } from "vitest";
import { TRIAL, trialNeed } from "../src/engine/trial.js";
import { TrialRoom } from "../src/server/trial.js";

const manual = { every: () => () => {} };

function run(seed: number) {
  let s = seed;
  const room = new TrialRoom(manual as never, () => (s = (s * 16807) % 2147483647));
  room.auto = true;
  room.begin();
  return room;
}

describe("the flashback's trial", () => {
  it("lasts the whole glass, then the bell for a place in the top 3", () => {
    for (const seed of [3, 11, 29]) {
      const room = run(seed);
      const glass = Math.round((TRIAL.glassSec * 1000) / room.beatMs);
      for (let i = 0; i < glass - 1; i++) room.onTick();
      expect(room.state.bell).toBeNull();
      room.onTick();
      expect(room.state.filled).toBeGreaterThanOrEqual(trialNeed());
      expect(room.state.bell).not.toBeNull();
      for (let i = 0; i < 20 && !room.state.done; i++) room.onTick();
      expect(room.storyView().trial?.done).toBe(true);
    }
  });

  it("turns the glass over and resets the court below the top 3, with no words", () => {
    const room = run(5);
    room.auto = false;
    const glass = Math.round((TRIAL.glassSec * 1000) / room.beatMs);
    for (let i = 0; i < glass; i++) room.onTick();
    expect(room.state.turning).not.toBeNull();
    for (let i = 0; i < 10; i++) room.onTick();
    expect(room.state.turned).toBe(1);
    expect(room.state.filled).toBeLessThan(trialNeed());
    expect(room.storyView().trial?.left).toBeGreaterThan(glass - 10);
  });
});
