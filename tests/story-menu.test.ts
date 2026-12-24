import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHAPTERS, chapterAt, chapterNow, chapterStart, chaptersOpen } from "../src/client/chapters.js";
import { PART1, finishPlace, savePlace } from "../src/client/part1.js";
import { PART2, piece2Index, savePlace2 } from "../src/client/part2.js";
import { goOn, markPlayed, readSave, startAnew, type PartSave } from "../src/client/saves.js";
import { lampOf } from "../src/client/story-menu.js";

const none = { at: -1, done: false }, way = { at: 7, done: false }, done = { at: -1, done: true }, replay = { at: 2, done: true };

describe("Story Mode's chapters", () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  });

  it("each open on a real piece, in order, the first on the part's first", () => {
    for (const part of [1, 2] as const) {
      const at = CHAPTERS[part].map((_, i) => chapterStart(part, i));
      expect(at[0]).toBe(0);
      expect(at).toEqual([...new Set(at)].sort((a, b) => a - b));
      at.forEach((p, i) => expect(chapterAt(part, p)).toBe(i));
    }
    expect(chapterAt(1, PART1.length - 1)).toBe(8);
    expect(chapterAt(2, piece2Index("end"))).toBe(9);
    expect(chapterAt(2, PART2.length - 1)).toBe(-1);
  });

  it("open as the story reaches them, and stay open when an earlier one is played", () => {
    expect([chaptersOpen(1), chaptersOpen(2), chapterNow(1)]).toEqual([1, 1, -1]);
    savePlace(chapterStart(1, 3) + 1);
    savePlace(0);
    expect([chaptersOpen(1), chapterNow(1)]).toEqual([4, 0]);
    finishPlace();
    expect(chaptersOpen(1)).toBe(9);
    savePlace2(chapterStart(2, 4));
    expect(chaptersOpen(2)).toBe(5);
  });
});

describe("the story's save", () => {
  it("goes on with the last part played, then the next part, then has nothing to go on with", () => {
    const on = (one: PartSave, two: PartSave, last: number) => goOn({ parts: [one, two], last });
    expect(on(none, none, 0)).toBeNull();
    expect(on(way, none, 1)).toEqual({ part: 1, piece: 7 });
    expect([on(way, way, 1), on(way, way, 2), on(way, way, 0)].map((g) => g!.part)).toEqual([1, 2, 2]);
    expect(on(done, none, 1)).toEqual({ part: 2, piece: 0 });
    expect(on(replay, none, 1)).toEqual({ part: 1, piece: 2 });
    expect(on(done, done, 2)).toBeNull();
    // Played anew: Part 1 finished again leads into Part 2 again.
    expect(on(done, done, 1)).toEqual({ part: 2, piece: 0 });
  });

  it("started anew, keeps every chapter, coin and record, and doesn't jump back to Part 2", () => {
    const kept = new Map<string, string>([["lf-p2-border", '{"found":["a"]}'], ["lanternfall.optional", "{}"]]);
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
    finishPlace(), savePlace2(chapterStart(2, 4)), markPlayed(2);
    startAnew(), savePlace(0);
    expect(goOn(readSave())).toEqual({ part: 1, piece: 0 });
    expect([chaptersOpen(1), chaptersOpen(2), chapterNow(2)]).toEqual([9, 5, -1]);
    expect([kept.get("lf-p2-border"), kept.get("lanternfall.optional")]).toEqual(['{"found":["a"]}', "{}"]);
  });
});

describe("the Story Mode menu", () => {  it("keeps a finished part's lantern lit while it is played again", () => {
    expect([none, way, done, replay, null].map(lampOf)).toEqual(["ready", "way", "done", "done", "off"]);
  });
});
