import { beforeEach, describe, expect, it, vi } from "vitest";
import { PART1, finishPlace, loadFar, loadPlace, savePlace } from "../src/client/part1.js";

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
});
