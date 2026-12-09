import { describe, expect, it } from "vitest";
import { MONKEY, crossing, monkeyStart, monkeyStep } from "../src/engine/monkey.js";

const rng = (seed: number) => {
  let s = seed * 7919 + 13;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};

describe("monkey in the middle: where the ball crosses his row", () => {
  // Ladi's examples (the rules page's table), columns counted from 1 there and from 0 here. "Screen right" is Fen's left and the niece's right.
  it("Ladi's examples", () => {
    expect(crossing("niece", 0, 4, "straight", 5)).toEqual([2]);
    expect(crossing("niece", 0, 4, "right", 5)).toEqual([3]);
    expect(crossing("niece", 0, 4, "left", 5)).toEqual([1]);
    expect(crossing("niece", 0, 3, "straight", 5)).toEqual([1, 2]);
    expect(crossing("niece", 0, 3, "right", 5)).toEqual([2]);
    expect(crossing("niece", 0, 3, "left", 5)).toEqual([1]);
    // Off the edge: it comes off the wall and crosses at the edge square.
    expect(crossing("niece", 4, 4, "right", 5)).toEqual([4]);
    expect(crossing("niece", 4, 4, "left", 5)).toEqual([3]);
  });
  it("a curve turns by the way the kicker faces: Fen's right is the screen's left", () => {
    expect(crossing("fen", 0, 4, "right", 5)).toEqual([1]);
    expect(crossing("fen", 0, 4, "left", 5)).toEqual([3]);
    expect(crossing("fen", 0, 0, "right", 5)).toEqual([0]);
  });
});

describe("monkey in the middle: a game", () => {
  /** Plays with Rook walking to where the ball will cross (he can see the kick's kind and where they are going). */
  const play = (seed: number, good: boolean) => {
    const rand = rng(seed), s = monkeyStart(rand);
    let ticks = 0, ran = false, lateRun = false;
    const kicks: string[] = [];
    while (s.phase !== "won" && s.phase !== "missed" && ticks++ < 5000) {
      const cols = MONKEY.rounds[s.round]!.cols;
      const [from, to] = s.kicker === "fen" ? [s.fenTo, s.nieceTo] : [s.nieceTo, s.fenTo];
      const want = crossing(s.kicker, from, to, s.kick, cols)[0]!;
      const fen = s.fen, niece = s.niece, phase = s.phase;
      monkeyStep(s, good ? Math.sign(want - s.rook) : 0, rand);
      if (phase === "glide") {
        for (const [was, now, dest] of [[fen, s.fen, s.fenTo], [niece, s.niece, s.nieceTo]] as const) {
          const step = Math.abs(now - was);
          expect(step).toBeLessThanOrEqual(MONKEY.rounds[s.round]!.run ? 2 : 1);
          if (step === 2) (ran = true), (lateRun ||= Math.abs(dest - now) < MONKEY.noRun);
        }
      }
      if (phase === "settle" && s.phase === "fly") kicks.push(`${s.round}${s.kicker}${s.kick}`);
    }
    return { s, ticks, ran, lateRun, kicks };
  };

  it("caught every time, it is won in three rounds of two catches, the two taking turns", () => {
    let ran = false;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const g = play(seed, true);
      expect(g.s.phase).toBe("won");
      expect(g.kicks.length).toBe(MONKEY.rounds.length * MONKEY.catches);
      expect(g.kicks.map((k) => k.slice(1, 4))).toEqual(["fen", "nie", "fen", "nie", "fen", "nie"]);
      // Round 1 is straight kicks only.
      expect(g.kicks.slice(0, 2).every((k) => k.endsWith("straight"))).toBe(true);
      expect(g.lateRun).toBe(false);
      ran ||= g.ran;
    }
    expect(ran).toBe(true);
  });

  it("one miss ends it", () => {
    const ended = [1, 2, 3, 4, 5, 6].map((seed) => play(seed, false).s.phase);
    expect(ended).toContain("missed");
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const g = play(seed, false);
      if (g.s.phase === "missed") expect(g.s.cross).not.toContain(g.s.rook);
    }
  });

  it("each turn at least one of them moves", () => {
    const rand = rng(9), s = monkeyStart(rand);
    for (let i = 0; i < 400 && s.phase !== "won" && s.phase !== "missed"; i++) {
      if (s.phase === "glide" && s.left === 0 && s.fen !== s.fenTo) break;
      const [from, to] = s.kicker === "fen" ? [s.fenTo, s.nieceTo] : [s.nieceTo, s.fenTo];
      const was = s.phase;
      const before = [s.fen, s.niece];
      monkeyStep(s, Math.sign(crossing(s.kicker, from, to, s.kick, MONKEY.rounds[s.round]!.cols)[0]! - s.rook), rand);
      if (was === "pause" && s.phase === "glide") expect(s.fenTo !== before[0] || s.nieceTo !== before[1]).toBe(true);
    }
  });
});
