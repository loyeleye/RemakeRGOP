import { beforeEach, describe, expect, it, vi } from "vitest";
import { PART1, donePart1, finishPlace, loadFar, loadPlace, savePlace } from "../src/client/part1.js";
import { PART2, donePart2, finishPlace2, loadFar2, loadPlace2, piece2Index, savePlace2 } from "../src/client/part2.js";

describe("Part 1's saved place", () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  });

  it("is where he left off, and Start again keeps how far he got", () => {
    expect(loadPlace()).toBe(-1);
    savePlace(5);
    expect(loadPlace()).toBe(5);
    savePlace(0);
    expect([loadPlace(), loadFar()]).toEqual([0, 5]);
  });

  it("goes when the part is finished, so Play starts from the beginning", () => {
    savePlace(PART1.length - 1);
    finishPlace();
    expect([loadPlace(), loadFar()]).toEqual([-1, PART1.length - 1]);
    savePlace(0);
    expect(loadFar()).toBe(PART1.length - 1);
  });

  it("keeps that a part was finished, through playing it again", () => {
    expect([donePart1(), donePart2()]).toEqual([false, false]);
    finishPlace();
    savePlace(3);
    expect([donePart1(), loadPlace()]).toEqual([true, 3]);
    savePlace2(4);
    expect(donePart2()).toBe(false);
    finishPlace2();
    expect([donePart2(), loadPlace2()]).toEqual([true, -1]);
    savePlace2(3);
    expect([donePart2(), loadPlace2(), loadFar2()]).toEqual([true, 3, piece2Index("end")]);
  });

  it("keeps the furthest place in Part 2, and the pieces kept past its end open nothing", () => {
    savePlace2(PART2.length - 1);
    expect(loadFar2()).toBe(0);
    savePlace2(9);
    savePlace2(2);
    expect([loadPlace2(), loadFar2()]).toEqual([2, 9]);
  });
});
