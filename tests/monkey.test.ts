import { describe, expect, it } from "vitest";
import { MONKEY, crossing, kickSide, monkeyStart, monkeyStep } from "../src/engine/monkey.js";

const rng = (seed: number) => {
  let s = seed * 7919 + 13;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};

describe("monkey in the middle: where the ball crosses his row", () => {
  // Columns counted from 0. A straight kick crosses midway (Ladi's first examples); a curve a third or two thirds of the way across (Ladi's four curves, 9 Dec).
  it("a straight kick crosses midway; an odd distance apart, either middle square", () => {
    expect(crossing("niece", 0, 4, "straight", 5)).toEqual([2]);
    expect(crossing("niece", 0, 3, "straight", 5)).toEqual([1, 2]);
    expect(crossing("fen", 4, 4, "straight", 5)).toEqual([4]);
  });
  it("a late curve crosses near the kicker's column, an early one near the other's, to whichever side the other one stands", () => {
    expect(crossing("niece", 0, 3, "late", 5)).toEqual([1]);
    expect(crossing("niece", 0, 3, "early", 5)).toEqual([2]);
    expect(crossing("niece", 3, 0, "late", 5)).toEqual([2]);
    expect(crossing("niece", 3, 0, "early", 5)).toEqual([1]);
    expect(crossing("fen", 0, 6, "late", 7)).toEqual([2]);
    expect(crossing("fen", 0, 6, "early", 7)).toEqual([4]);
    // Between two squares, either catches it (Ladi, 9 Dec).
    expect(crossing("fen", 2, 3, "late", 5)).toEqual([2, 3]);
    expect(crossing("fen", 2, 3, "early", 5)).toEqual([2, 3]);
    expect(crossing("niece", 0, 4, "late", 5)).toEqual([1, 2]);
    expect(crossing("niece", 4, 0, "early", 5)).toEqual([1, 2]);
    // In one column there is nowhere to bend to.
    expect(crossing("fen", 2, 2, "late", 5)).toEqual([2]);
    // Always between the two, so never off the lane.
    for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) for (const k of ["late", "early"] as const) {
      for (const c of crossing("fen", a, b, k, 7)) {
        expect(c).toBeGreaterThanOrEqual(Math.min(a, b));
        expect(c).toBeLessThanOrEqual(Math.max(a, b));
      }
    }
  });
  it("the four curves: each kind to the kicker's own left or right, by the way the kicker faces", () => {
    // The niece faces up the screen: the screen's right is her right. Fen faces down it: the screen's right is his left.
    expect(kickSide("niece", 0, 4)).toBe("right");
    expect(kickSide("niece", 4, 0)).toBe("left");
    expect(kickSide("fen", 0, 4)).toBe("left");
    expect(kickSide("fen", 4, 0)).toBe("right");
    expect(kickSide("fen", 2, 2)).toBeNull();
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
      monkeyStep(s, good ? want - s.rook : 0, rand);
      if (phase === "glide") {
        for (const [was, now, dest] of [[fen, s.fen, s.fenTo], [niece, s.niece, s.nieceTo]] as const) {
          const step = Math.abs(now - was);
          expect(step).toBeLessThanOrEqual(MONKEY.rounds[s.round]!.run ? 2 : 1);
          if (step === 2) (ran = true), (lateRun ||= Math.abs(dest - now) < MONKEY.rounds[s.round]!.noRun);
        }
      }
      if (phase === "settle" && s.phase === "fly") kicks.push(`${s.round}${s.kicker}${s.kick}`);
    }
    return { s, ticks, ran, lateRun, kicks };
  };

  it("caught every time, it is won in three rounds of three catches, the two taking turns", () => {
    let ran = false;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const g = play(seed, true);
      expect(g.s.phase).toBe("won");
      expect(g.kicks.length).toBe(MONKEY.rounds.length * MONKEY.catches);
      // Three a round, the two taking turns all through: round 1 is Fen, the niece, Fen, and round 2 opens on her kick.
      expect(g.kicks.map((k) => k.slice(0, 4))).toEqual(["0fen", "0nie", "0fen", "1nie", "1fen", "1nie", "2fen", "2nie", "2fen"]);
      // Round 1 is straight kicks only.
      expect(g.kicks.slice(0, 3).every((k) => k.endsWith("straight"))).toBe(true);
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
