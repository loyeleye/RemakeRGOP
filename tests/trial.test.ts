import { describe, expect, it } from "vitest";
import { TRIAL, trialNeed } from "../src/engine/trial.js";
import { TrialRoom } from "../src/server/trial.js";
import { VOICE_SECONDS } from "../src/engine/voice-durations.js";

const manual = { every: () => () => {} };

function run(seed: number) {
  let s = seed;
  const room = new TrialRoom(manual as never, () => (s = (s * 16807) % 2147483647));
  room.auto = true;
  room.begin();
  return room;
}

describe("the flashback's trial", () => {
  it("lays lights 1 to 3 near and lights 4 and 5 far, each in its own band", () => {
    for (const seed of [1, 5, 9, 13, 17]) {
      const g = run(seed).state.game;
      const c = g.board.center;
      expect(g.wisps.length).toBe(TRIAL.wisps);
      for (const w of g.wisps) {
        const d = Math.hypot(w.pos.x - c.x, w.pos.y - c.y);
        const [lo, hi] = w.id >= TRIAL.far.from ? TRIAL.far.band : TRIAL.band;
        expect(d).toBeGreaterThanOrEqual(lo - 0.01);
        expect(d).toBeLessThanOrEqual(hi + 0.01);
      }
    }
  });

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

  it("after the bell the examiner calls the places: all of them only when she came first", () => {
    for (const [seed, filled] of [[3, 25], [11, 12]] as const) {
      let s = seed;
      const room = new TrialRoom(manual as never, () => (s = (s * 16807) % 2147483647));
      const said: string[] = [];
      const c = room.connect((m) => m.t === "say" && said.push(...m.lines.map((l) => `${l.who}|${l.text}`)));
      c.message(JSON.stringify({ t: "hello" }));
      room.auto = true;
      const glass = Math.round((TRIAL.glassSec * 1000) / room.beatMs);
      for (let i = 0; i < glass - 1; i++) room.onTick();
      (room as unknown as { filled: number }).filled = filled;
      room.onTick();
      expect(room.state.bell).not.toBeNull();
      expect(said).toEqual([]);
      for (let i = 0; i < 30 && !room.state.done; i++) room.onTick();
      const S = TRIAL.scores;
      expect(said).toEqual([`${S.who}|${filled > 20 ? S.text : S.short}`]);
      expect(VOICE_SECONDS[said[0]!]).toBeGreaterThan(0);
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

  it("holds two at once: a second tap holds both, a third lets the older go, a walk lets both go", () => {
    const room = new TrialRoom(manual as never, () => 7);
    const c = room.connect(() => {});
    c.message(JSON.stringify({ t: "hello" }));
    const g = room.state.game, me = g.players[0]!;
    // Hold all four lights still, in reach and in sight of her.
    g.wisps.forEach((w, i) => (w.pos = w.prev = { x: g.board.center.x - 4 + i * 2 + (i > 1 ? 2 : 0), y: g.board.center.y + 6 }));
    const act = (a: object) => c.message(JSON.stringify({ t: "act", action: a }));
    const [a, b, d] = g.wisps.map((w) => w.id);
    act({ kind: "staff", wisp: a });
    room.onTick();
    expect(me.beam).toBe(a);
    act({ kind: "staff", wisp: b });
    room.onTick();
    expect(me.beam).toBe(a);
    expect(me.beam2).toBe(b);
    act({ kind: "staff", wisp: d });
    room.onTick();
    expect(me.beam).toBe(b);
    expect(me.beam2).toBe(d);
    act({ kind: "walk", to: { x: g.board.center.x + 3, y: g.board.center.y + 3 } });
    room.onTick();
    expect(me.beam).toBeNull();
    expect(me.beam2 ?? null).toBeNull();
    expect(g.twin.has(me.id)).toBe(false);
  });
});
