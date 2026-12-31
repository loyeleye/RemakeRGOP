import { OFFSPRING } from "../src/engine/offspring.js";
import { PANELS } from "../src/engine/panels.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HEAVY } from "../src/engine/heavy.js";
import { Mover, Tile } from "../src/engine/board.js";
import { CAMPS, RUN5, RUN5_BRIDGE, RUN5_SPOTS, RUN6, RUN6_PLACE, duskDist, duskHalf } from "../src/engine/wayside.js";
import { Run5Room, Run6Room, farSide, overWater, replayWayside, type WaysideRecording } from "../src/server/wayside.js";

// The first round's wait for her line is its own test; everywhere else the round starts at once.
const LINE_SEC = RUN5.lineSec;
RUN5.lineSec = 0;
// The camps after each run have their own tests; everywhere else the run is done when its ending is.
(CAMPS as { on: number }).on = 0;
// Run 6's old fight, which these tests were written for; the fight Ladi made the default (RUN6.pull) has tests/run6-pull.test.ts.
RUN6.pull.on = 0;

/** A run 5 room with the shard open, as these tests were written (the first round now starts covered, which has its own test: `covered`). */
function room(seed: number, covered = false) {
  const r = new Run5Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  if (!covered && !r.state.shard) r.turnKey();
  return r;
}

describe("Part 2, run 5, the first wayside fire", () => {
  it("the board: the maps thread's waystation, everyone on open ground, the dusk shrinking from 24 to 3.5 over the glass", () => {
    const r = room(1), g = r.state.game, c = g.board.center;
    expect([g.board.width, g.board.height]).toEqual([41, 33]);
    for (const [x, y] of [RUN5.rook, RUN5.solenne, RUN5.fen].map(([x, y]) => [Math.round(x), Math.round(y)])) expect(g.board.passable({ x: c.x + x!, y: c.y + y! }, Mover.Walker)).toBe(true);
    for (const [x, y] of RUN5_SPOTS) expect(g.board.passable({ x: c.x + x, y: c.y + y }, Mover.Walker), `${x},${y}`).toBe(true);
    // The maps thread's own numbers for two spots.
    expect(duskDist(-10, -12)).toBeCloseTo(4.8, 1);
    expect(duskDist(16, -13)).toBeCloseTo(19.1, 1);
    expect(duskHalf(0)).toBe(24);
    expect(duskHalf(RUN5.glass)).toBe(3.5);
    expect(g.pullReach).toBe(RUN5.shard.reach);
    expect(r.state.shard).toBe(true);
  });

  it("the nightshades never stand on lit ground, and with the shard open the whole run nothing reaches him", () => {
    const r = room(3);
    for (let i = 0; i < RUN5.glass - 1; i++) {
      r.onTick();
      const v = r.run1View(), w = r.waysideView(), c = r.state.game.board.center;
      for (const s of v.shades) expect(duskDist(s.x - c.x, s.y - c.y)).toBeGreaterThanOrEqual(w.half - 0.01);
    }
    expect(r.state.warmth).toBe(RUN5.warmth);
  });

  it("the glass running out costs the fire and starts the round again", () => {
    const r = room(4);
    for (let i = 0; i < RUN5.glass && r.state.closing < 0; i++) r.onTick();
    expect(r.state.closing).toBeGreaterThan(0);
    expect(r.state.why).toBe("glass");
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.state.tries).toBe(1);
    expect(r.state.game.tick).toBeLessThan(10);
    expect(r.state.game.scores[0]).toBe(0);
  });

  it("a light resting in the dark sleeps and can't be pulled; his open pool wakes it; covered, he can't pull at all", () => {
    const r = room(5), g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
    // Far out in the scrub late in the glass, him far off.
    for (let i = 0; i < 150; i++) r.onTick();
    w.pos = w.prev = { x: c.x + 17, y: c.y - 14 };
    w.target = null;
    me.pos = me.prev = { x: c.x - 3, y: c.y };
    for (let i = 0; i < RUN5.sleep.dim + 1; i++) r.onTick();
    expect(r.state.asleep.has(w.id)).toBe(true);
    expect(g.inReach(me, w)).toBe(false);
    // He walks up to it, the shard open: it wakes.
    me.pos = me.prev = { x: c.x + 14, y: c.y - 12 };
    r.onTick();
    expect(r.state.asleep.has(w.id)).toBe(false);
    expect(g.inReach(me, w)).toBe(true);
    r.turnKey();
    expect(r.state.shard).toBe(false);
    expect(g.inReach(me, w)).toBe(false);
  });

  it("heavy lights: every light is one; the first round starts covered and a pull only stirs it, with his thought once; shown, it comes; a retry starts shown", () => {
    const said: { who: string; text: string; thought?: boolean; draft?: boolean }[] = [];
    const r = new Run5Room({ every: () => () => {} }, () => 5);
    const link = r.connect((m) => m.t === "say" && said.push(...m.lines));
    const send = (m: object) => link.message(JSON.stringify(m));
    send({ t: "hello" });
    const g = r.state.game, me = g.players[0]!, w = g.wisps[0]!;
    expect(r.state.shard).toBe(false);
    r.onTick();
    // Out from the brazier, so it does not bank where it lies.
    const at = { x: me.pos.x + (me.pos.x < g.board.center.x ? -4 : 4), y: me.pos.y };
    w.pos = w.prev = { ...at };
    w.target = null;
    expect(r.view().story!.wayside!.heavy!.length).toBe(g.wisps.length);
    send({ t: "act", action: { kind: "staff", wisp: w.id } });
    expect(me.action.kind).not.toBe("staff");
    expect(r.view().story!.wayside!.stir).toEqual({ wisp: w.id, left: HEAVY.stir, of: HEAVY.stir });
    r.onTick();
    r.onTick();
    expect(w.pos).toEqual(at);
    const thought = said.filter((l) => l.text === HEAVY.thought.text);
    expect(thought.length).toBe(1);
    expect(thought[0]).toMatchObject({ who: "Rook", thought: true });
    expect(thought[0]!.draft).toBeUndefined();
    // Again: it stirs, and he does not think it twice.
    for (let i = 0; i < HEAVY.stir; i++) r.onTick();
    send({ t: "act", action: { kind: "staff", wisp: w.id } });
    r.onTick();
    expect(said.filter((l) => l.text === HEAVY.thought.text).length).toBe(1);
    // The third failed pull, the shard never shown: the plainer thought, once.
    expect(said.filter((l) => l.text === HEAVY.again.text).length).toBe(0);
    for (let i = 0; i < HEAVY.stir; i++) r.onTick();
    send({ t: "act", action: { kind: "staff", wisp: w.id } });
    r.onTick();
    expect(said.filter((l) => l.text === HEAVY.again.text)).toMatchObject([{ who: "Rook", thought: true }]);
    // Shown, it comes.
    send({ t: "fight", shard: true });
    expect(r.state.shard).toBe(true);
    send({ t: "act", action: { kind: "staff", wisp: w.id } });
    r.onTick();
    expect(me.action.kind).toBe("staff");
    r.onTick();
    expect(w.pos).not.toEqual(at);
    // Covered mid-pull: let go.
    send({ t: "fight", shard: true });
    expect(me.action.kind).toBe("idle");
    // A retry starts with the shard shown, as before.
    r.debug("restart");
    expect(r.state.shard).toBe(true);
  });

  it("covered and out past the light, the nightshades come for him and take his warmth", () => {
    const r = room(6), g = r.state.game, c = g.board.center, me = g.players[0]!;
    for (let i = 0; i < 120; i++) r.onTick();
    r.turnKey();
    let lost = false;
    for (let i = 0; i < 70 && !lost; i++) {
      me.pos = me.prev = { x: c.x + 17, y: c.y + 2 };
      r.onTick();
      lost = r.state.closing >= 0;
    }
    expect(lost).toBe(true);
    expect(r.state.why).toBe("warmth");
  });

  it("the stand-in bot banks lights, and given a longer glass it lights the fire and the run ends", () => {
    const glass = RUN5.glass;
    const banks: number[] = [];
    let ended = 0;
    try {
      for (const seed of [11, 12, 13, 14, 15, 16]) {
        const r = room(seed);
        r.auto = true;
        for (let i = 0; i < RUN5.glass && !r.state.end; i++) r.onTick();
        banks.push(r.state.game.scores[0]!);
      }
      RUN5.glass = 500;
      for (const seed of [11, 12, 13]) {
        const r = room(seed);
        r.auto = true;
        for (let i = 0; i < 520 && !r.state.end?.done; i++) r.onTick();
        if (r.state.end?.done) ended++;
      }
    } finally {
      RUN5.glass = glass;
    }
    expect(banks.reduce((a, b) => a + b, 0) / banks.length).toBeGreaterThan(4);
    expect(ended).toBeGreaterThanOrEqual(2);
  });
});

describe("Part 2, run 6, the second wayside fire", () => {
  // These tests are of the fight as it was built, with a cover that takes at once; the glow that lingers has its own test below.
  const DIM = RUN6.shard.dim;
  beforeEach(() => void (RUN6.shard.dim = 0));
  afterEach(() => void (RUN6.shard.dim = DIM));

  it("covered, the shard's glow takes 4 ticks to go, and until it has the offspring still comes for him", () => {
    RUN6.shard.dim = DIM;
    expect(DIM).toBe(4);
    const r = room6(6);
    toIt(r);
    if (!r.state.shard) r.turnKey();
    r.onTick();
    expect(r.botView().target).toBe("rook");
    r.turnKey();
    expect(r.state.shard).toBe(false);
    expect(r.view().story!.wayside!.shard).toMatchObject({ shown: false, glow: 1 });
    for (let i = 0; i < DIM - 1; i++) {
      r.onTick();
      expect(r.botView().target, `tick ${i}`).toBe("rook");
    }
    r.onTick();
    r.onTick();
    expect(r.botView().target).not.toBe("rook");
    expect(r.view().story!.wayside!.shard.glow).toBe(0);
  });

  const room6 = (seed: number) => {
    const r = new Run6Room({ every: () => () => {} }, () => seed);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    return r;
  };

  it("the culvert: the brazier in the middle, everyone and every spot on open ground, the exits open, the water law on", () => {
    const r = room6(1), g = r.state.game, c = g.board.center;
    expect([g.board.width, g.board.height]).toEqual([49, 44]);
    expect(g.board.tile(c)).toBe(Tile.Brazier);
    for (const [x, y] of [RUN6.rook, RUN6.solenne, RUN6.fen0, ...RUN6_PLACE.spots, RUN6_PLACE.exits.A, RUN6_PLACE.exits.B, RUN6_PLACE.exits.C, ...RUN6_PLACE.fenRoute, ...RUN6.cluster.tiles, RUN6.v5.hide].map(([x, y]) => [Math.round(x), Math.round(y)])) expect(g.board.passable({ x: c.x + x!, y: c.y + y! }, Mover.Walker), `${x},${y}`).toBe(true);
    expect(g.waterLawHere).toBe(true);
    // The stream is water and nobody walks it.
    expect(g.board.tile({ x: c.x - 18, y: c.y - 8 })).toBe(Tile.Water);
    expect(g.board.passable({ x: c.x - 18, y: c.y - 8 }, Mover.Walker)).toBe(false);
    // The cluster: over the water, its lights at their spots from the start, besides the usual lights.
    expect(g.wisps.length).toBe(RUN6.wisps + RUN6.cluster.tiles.length);
    RUN6.cluster.tiles.forEach(([x, y], k) => {
      const w = g.wisps[RUN6.wisps + k]!;
      expect([w.pos.x - c.x, w.pos.y - c.y]).toEqual([x, y]);
      expect(farSide(g.board, 6, w.pos)).toBe(true);
    });
  });

  it("the boy carries lights from the reeds to the fire by himself, and they count", () => {
    const r = room6(2), g = r.state.game, c = g.board.center;
    RUN6.v5.turnAt = 1e9;
    try {
      // A light in his patch, the rest far off.
      g.wisps[0]!.pos = g.wisps[0]!.prev = { x: c.x - 12, y: c.y - 2 };
      for (const w of g.wisps.slice(1, RUN6.wisps)) w.pos = w.prev = { x: c.x + 6, y: c.y + 18 };
      let carried = false;
      for (let i = 0; i < 80 && !g.scores[0]; i++) {
        r.onTick();
        if (r.state.carry === 0) carried = true;
      }
      expect(carried).toBe(true);
      expect(g.scores[0]).toBe(1);
    } finally {
      RUN6.v5.turnAt = 40;
    }
  });

  it("it comes in bottom left or bottom right, never by the tunnel beside the hide", () => {
    const seen = new Set<string>();
    for (const seed of [0, 0.2, 0.49, 0.5, 0.8, 0.999]) seen.add(room6(seed).state.exit);
    expect([...seen].sort()).toEqual(["B", "C"]);
    for (const k of RUN6_PLACE.exitFrom) expect(RUN6_PLACE.exits[k][1]).toBeGreaterThan(15);
  });

  it("v5: at tick 40 she faces this round's exit; her sweep banks every lit loose light but the boy's; she walks him to the hide, where he drops it; the stills; the tell; it comes in and faces the hide first", () => {
    const r = room6(3), g = r.state.game, c = g.board.center;
    let faced = -1, swept = 0, n = 0, tellSeen = false;
    for (let i = 0; i < 300 && !r.state.it; i++) {
      const before = r.state.v5.sweep;
      r.onTick();
      if (r.state.v5.faced >= 0 && faced < 0) {
        faced = g.tick;
        const ex = RUN6_PLACE.exits[r.state.exit], look = r.waysideView().looks.find((q) => q.id === 2)!;
        expect([look.x - c.x, look.y - c.y]).toEqual(ex);
        expect(r.waysideView().looks.find((q) => q.id === 1)).toBeDefined();
        expect(r.waysideView().v5?.nudge).toBeDefined();
      }
      if (before < 0 && r.state.v5.sweep >= 0) {
        swept = r.state.v5.flight.size;
        // Every lit loose light on the board but the one he carries is hers now.
        const lit = g.wisps.filter((w) => !g.away.has(w.id) && !r.state.asleep.has(w.id) && w.id !== r.state.carry);
        expect(lit.every((w) => r.state.v5.flight.has(w.id))).toBe(true);
        expect(r.botView().wisps.filter((w) => w.flying).length).toBe(swept);
      }
      if (r.state.panels) {
        n++;
        expect(r.state.panels.id).toBe("run6-tell");
        // The room waits for the client.
        const t = g.tick;
        r.onTick();
        expect(g.tick).toBe(t);
        r.connect(() => {}).message(JSON.stringify({ t: "panels", done: r.state.panels!.n }));
      }
      if (r.waysideView().v5?.tell !== undefined) tellSeen = true;
    }
    expect(faced).toBe(RUN6.v5.turnAt);
    expect(swept).toBeGreaterThanOrEqual(RUN6.cluster.tiles.length);
    expect(r.state.v5.banked).toBeGreaterThan(0);
    expect(g.scores[0]).toBeGreaterThanOrEqual(swept);
    expect(r.state.v5.hid).toBeGreaterThan(r.state.v5.took);
    expect(n).toBe(1);
    expect(tellSeen).toBe(true);
    expect(r.state.shades.length).toBe(0);
    expect(r.state.v5.inAt - r.state.v5.heardAt).toBe(RUN6.offspring.heard);
    expect(r.state.v5.tellAt).toBe(r.state.v5.took + RUN6.v5.tellLead);
    expect(r.state.v5.heardAt).toBeGreaterThanOrEqual(r.state.v5.hid + RUN6.v5.sound);
    // Her and the boy in the hide.
    const sol = g.players.find((p) => p.id === 2)!.pos;
    expect([sol.x - c.x, sol.y - c.y]).toEqual(RUN6.v5.hide);
    // It turns its whole body to the hide, at most `turn` a tick, without moving, and holds.
    const it = r.state.it!, at = { x: it.x, y: it.y }, hide = { x: c.x + RUN6.v5.hide[0], y: c.y + RUN6.v5.hide[1] };
    for (let i = 0; i < 6 && r.state.v5.looked < 0; i++) r.onTick();
    expect(r.state.v5.looked).toBeGreaterThan(0);
    expect([it.x, it.y]).toEqual([at.x, at.y]);
    const off = Math.atan2(hide.y - it.y, hide.x - it.x) - it.face;
    expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(1e-6);
    // A retry: she faces the exit at the same tick, and no stills.
    r.debug("restart");
    let again = -1;
    for (let i = 0; i < 200 && !r.state.it; i++) {
      r.onTick();
      if (again < 0 && r.state.v5.faced >= 0) again = r.state.game.tick;
      expect(r.state.panels).toBeNull();
    }
    expect(again).toBe(RUN6.v5.turnAt);
    expect(r.state.it).not.toBeNull();
  });

  /** Ticks a room to the offspring being in and turned (the stills answered). */
  const toIt = (r: Run6Room) => {
    for (let i = 0; i < 400 && (!r.state.it || r.state.v5.looked < 0 || r.state.game.tick - r.state.v5.looked < RUN6.v5.look); i++) {
      if (r.state.panels) r.connect(() => {}).message(JSON.stringify({ t: "panels", done: r.state.panels.n }));
      r.onTick();
    }
    expect(r.state.it).not.toBeNull();
  };

  it("v5: every round, whatever lights are near him at her turn, the boy has one and drops it at the hide", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = room6(seed);
      for (let i = 0; i < 300 && r.state.v5.hid < 0; i++) {
        if (r.state.panels) r.connect(() => {}).message(JSON.stringify({ t: "panels", done: r.state.panels.n }));
        r.onTick();
      }
      expect(r.state.v5.hid).toBeGreaterThan(0);
      expect(r.state.v5.fenWant).toBeGreaterThanOrEqual(0);
      expect(r.state.v5.dropped).not.toBeNull();
    }
  });

  it("v5: with the shard open it comes for him, turning on the spot first: its eye catching him costs the fire", () => {
    const r = room6(4);
    if (!r.state.shard) r.turnKey();
    toIt(r);
    for (let i = 0; i < 200 && r.state.closing < 0; i++) r.onTick();
    expect(r.state.why).toBe("rook");
  });

  it("v5: its eye, not its touch (run 4's, harsher): open in front of it, the eye turns in 2 ticks and its gaze catches him; covered first, it lets go", () => {
    const r = room6(11);
    toIt(r);
    const g = r.state.game, me = g.players[0]!;
    const front = () => {
      const it = r.state.it!, k = RUN6.offspring.size / 2 + RUN6.eye.range;
      me.pos = me.prev = { x: Math.round(it.x + Math.cos(it.face) * k), y: Math.round(it.y + Math.sin(it.face) * k) };
    };
    // Covered before it has turned: it lets go.
    if (!r.state.shard) r.turnKey();
    front();
    for (let i = 0; i < 6 && r.state.v5.look === 0; i++) (front(), r.onTick());
    expect(r.state.v5.look).toBeGreaterThan(0);
    r.turnKey();
    r.onTick();
    expect(r.state.v5.look + r.state.v5.gaze).toBe(0);
    expect(r.state.v5.eye).toBe(-1);
    // Open and in its sight: caught, she holds its eye, and the round is lost.
    r.turnKey();
    let started = -1;
    for (let i = 0; i < 20 && r.state.v5.eye < 0; i++) {
      if (r.state.v5.look === 0 && r.state.v5.gaze === 0) front();
      r.onTick();
      if (started < 0 && r.state.v5.look > 0) started = g.tick;
    }
    expect(r.state.v5.caught).toBe(true);
    expect(r.state.v5.eye - started).toBe(RUN6.eye.ticks);
    for (let i = 0; i < 10 && r.state.closing < 0; i++) r.onTick();
    expect(r.state.why).toBe("rook");
  });

  it("v5: covered, food by the hide draws it there: it turns to her, she holds its eye, and the round is lost", () => {
    const r = room6(5);
    toIt(r);
    if (r.state.shard) r.turnKey();
    const g = r.state.game, c = g.board.center, hide = { x: c.x + RUN6.v5.hide[0], y: c.y + RUN6.v5.hide[1] };
    // Nothing else lit but one light by the hide; the fire out.
    g.scores[0] = 0;
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    const w = g.wisps[0]!;
    g.away.delete(w.id);
    w.pos = w.prev = { x: hide.x + RUN6.v5.drop[0], y: hide.y + RUN6.v5.drop[1] };
    let eye = -1;
    for (let i = 0; i < 300 && r.state.closing < 0; i++) {
      r.onTick();
      if (r.state.v5.eye >= 0 && eye < 0) eye = g.tick;
    }
    expect(eye).toBeGreaterThan(0);
    expect(r.state.why).toBe("hide");
    expect(r.state.closing - eye).toBe(RUN6.v5.eye);
  });

  it("v5: covered and nothing to eat, it goes for her in the hide", () => {
    const r = room6(6);
    toIt(r);
    if (r.state.shard) r.turnKey();
    const g = r.state.game;
    g.scores[0] = 0;
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    r.onTick();
    expect(r.botView().target).toBe("hide");
    for (let i = 0; i < 300 && r.state.closing < 0; i++) r.onTick();
    expect(r.state.why).toBe("hide");
  });

  it("v5: the big fire draws it after her sweep; it drinks the fire down a bank at a time", () => {
    const r = room6(7);
    toIt(r);
    if (r.state.shard) r.turnKey();
    const g = r.state.game;
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    const before = g.scores[0]!;
    expect(before).toBeGreaterThanOrEqual(RUN6.offspring.big);
    r.onTick();
    expect(r.botView().target).toBe("fire");
    expect(r.botView().fireLevel).toBe(before);
    for (let i = 0; i < 200 && g.scores[0]! >= before; i++) r.onTick();
    expect(g.scores[0]).toBe(before - 1);
    expect(r.state.why).toBeNull();
  });

  it("v5: opening the shard behind it while it feeds strikes its back, once each opening; five tears and it bolts, with a leap after every second back out its exit: the win, with the fire that is left", () => {
    const r = room6(8);
    toIt(r);
    if (r.state.shard) r.turnKey();
    const g = r.state.game, me = g.players[0]!;
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    // It goes to the big fire and feeds.
    for (let i = 0; i < 200 && r.state.it!.eat < 0; i++) r.onTick();
    expect(r.state.it!.after).toBe("brazier");
    const behind = () => {
      const it = r.state.it!, back = RUN6.offspring.size / 2 + 1;
      me.pos = me.prev = { x: Math.round(it.x - Math.cos(it.face) * back), y: Math.round(it.y - Math.sin(it.face) * back) };
    };
    for (let k = 1; k <= RUN6.strike.tears; k++) {
      for (let i = 0; i < RUN6.strike.again; i++) r.onTick();
      for (let i = 0; i < 60 && r.state.it!.eat < 0; i++) r.onTick();
      behind();
      r.turnKey();
      expect(r.state.v5.tears, `tear ${k}`).toBe(k);
      // Torn, it faces him.
      if (k < RUN6.strike.tears) expect(Math.abs(Math.atan2(Math.sin(Math.atan2(me.pos.y - r.state.it!.y, me.pos.x - r.state.it!.x) - r.state.it!.face), Math.cos(Math.atan2(me.pos.y - r.state.it!.y, me.pos.x - r.state.it!.x) - r.state.it!.face)))).toBeLessThan(0.01);
      // Once each opening.
      r.connect(() => {}).message(JSON.stringify({ t: "fight", hit: true }));
      expect(r.state.v5.tears).toBe(k);
      if (k < RUN6.strike.tears) {
        // It turns on the spot toward him; he covers before it can come.
        const at = { x: r.state.it!.x, y: r.state.it!.y };
        r.onTick();
        expect([r.state.it!.x, r.state.it!.y]).toEqual([at.x, at.y]);
        r.turnKey();
        // Covering and uncovering again at once, even from behind it, lands nothing (Ladi, 3 Dec): it has whipped round, and it is too soon.
        behind();
        r.turnKey();
        expect(r.state.v5.tears, `no second tear at once after ${k}`).toBe(k);
        r.turnKey();
        // After every `leapEvery`th tear it leaps, covered or not (Ladi, 2 Dec; every tear since 5 Dec).
        if (k % RUN6.strike.leapEvery === 0) {
          let leapt = false;
          for (let i = 0; i < RUN6.leap.tell + 2 && !leapt; i++) r.onTick(), (leapt = !!r.state.v5.leap);
          expect(leapt, `a leap after tear ${k}`).toBe(true);
          for (let i = 0; i < RUN6.leap.ticks + 2 && r.state.v5.leap; i++) r.onTick();
        }
      }
    }
    expect(r.state.v5.bolt).toBeGreaterThan(0);
    const left = g.scores[0]!;
    for (let i = 0; i < 400 && !r.state.end; i++) r.onTick();
    expect(r.state.end).not.toBeNull();
    expect(r.state.why).toBeNull();
    expect(r.waysideView().fire).toBe(r.state.fire);
    expect(g.scores[0]).toBe(left);
    // She comes out, her glove off, and walks back to her place at the fire.
    const acts: string[] = [];
    for (let i = 0; i < 120 && !r.state.end!.done; i++) {
      r.onTick();
      const a = r.waysideView().acts?.find((q) => q.id === 2)?.act;
      if (a) acts.push(a);
    }
    expect(acts).toContain("gloveoff");
    const c = g.board.center, sol = g.players.find((p) => p.id === 2)!.pos;
    expect([sol.x - c.x, sol.y - c.y]).toEqual(RUN6.solenne.map(Math.round));
    expect(r.state.end!.done).toBe(true);
  });

  /** Circles it with the shard open, 7 tiles from its centre, a little behind its face each tick, until `stop` or the round ends. */
  const circle = (r: Run6Room, stop: () => boolean, n = 40) => {
    const g = r.state.game, me = g.players[0]!, b = g.board;
    for (let i = 0; i < n && r.state.closing < 0 && !stop(); i++) {
      const it = r.state.it!, v = r.state.v5;
      if (!v.leap && v.gather < 0) {
        // Outside its cone, a little behind its face either way, on open ground (the first that is).
        const spots = [0.75, -0.75, 0.6, -0.6, 0.9, -0.9].flatMap((k) => [7, 6.5, 7.5, 8].map((d) => ({ x: Math.round(it.x + Math.cos(it.face + Math.PI * k) * d), y: Math.round(it.y + Math.sin(it.face + Math.PI * k) * d) })));
        const q = spots.find((q) => b.inside(q as never) && b.passable(q as never, Mover.Walker));
        if (q) me.pos = me.prev = q as never;
      }
      r.onTick();
    }
  };

  it("v5: circling it doesn't out-turn it: after turning after him `spin` ticks it gathers `tell` ticks, leaps `ticks`, and lands its edge `land` short of him, its eye turning (no catch as it lands)", () => {
    const r = room6(1), g = r.state.game, me = g.players[0]!;
    toIt(r);
    if (!r.state.shard) r.turnKey();
    circle(r, () => r.state.v5.gather >= 0);
    const v = r.state.v5, it = r.state.it!;
    expect(v.gather).toBe(g.tick + RUN6.leap.tell);
    for (let i = 0; i < RUN6.leap.tell && !v.leap; i++) r.onTick();
    expect(v.leap).not.toBeNull();
    const L = v.leap!;
    expect(L.ticks).toBe(RUN6.leap.ticks);
    expect(Math.hypot(L.to.x - me.pos.x, L.to.y - me.pos.y)).toBeCloseTo(RUN6.offspring.size / 2 + RUN6.leap.land, 5);
    expect(g.board.passable({ x: Math.round(L.to.x), y: Math.round(L.to.y) } as never, Mover.Walker)).toBe(true);
    const hide = { x: g.board.center.x + RUN6.v5.hide[0], y: g.board.center.y + RUN6.v5.hide[1] };
    expect(Math.hypot(L.to.x - hide.x, L.to.y - hide.y)).toBeGreaterThan(RUN6.v5.hideNear);
    for (let i = 0; i < RUN6.leap.ticks && v.leap; i++) r.onTick();
    expect(v.leap).toBeNull();
    expect([it.x, it.y]).toEqual([L.to.x, L.to.y]);
    // Down, facing him: no catch as it lands; its eye turns first (the charge), then its gaze has him if he stays.
    expect(v.caught).toBe(false);
    // It stands `rest` ticks first (Ladi, 5 Dec: the jump and then the scan at once could not be won).
    expect(v.look).toBe(0);
    expect(RUN6.leap.rest).toBe(3);
    for (let i = 0; i < RUN6.leap.rest - 1; i++) (r.onTick(), expect(v.look).toBe(0));
    r.onTick();
    expect(v.look).toBeGreaterThan(0);
    for (let i = 0; i < RUN6.eye.ticks && !v.caught; i++) r.onTick();
    expect(v.caught).toBe(true);
    for (let i = 0; i < 10 && r.state.closing < 0; i++) r.onTick();
    expect(r.state.why).toBe("rook");
  });

  it("half the time the far leap is a very far one, to the far side of the ground from him (Ladi, 5 Dec)", () => {
    expect(RUN6.strike.wide).toBe(0.5);
    const leap = (wide: number) => {
      RUN6.strike.wide = wide;
      const r = room6(6);
      toIt(r);
      const v = r.state.v5, me = r.state.game.players[0]!;
      v.tears = 1;
      v.forced = true;
      v.gather = r.state.game.tick;
      r.onTick();
      return { L: v.leap!, d: Math.hypot(v.leap!.to.x - me.pos.x, v.leap!.to.y - me.pos.y), r };
    };
    const near = leap(0), wide = leap(1);
    RUN6.strike.wide = 0.5;
    expect(near.L.wide).toBeUndefined();
    expect(wide.L).toMatchObject({ far: true, wide: true });
    expect(wide.d).toBeGreaterThan(near.d + 4);
    expect(wide.d).toBeGreaterThan(RUN6.strike.far * 1.5);
    const b = wide.r.state.game.board, q = { x: Math.round(wide.L.to.x), y: Math.round(wide.L.to.y) };
    expect(b.walkPath(wide.r.state.game.players[0]!.pos, q).length).toBeGreaterThan(0);
  });

  it("torn, it leaps far from him, run 4's way, and stands there with no eye before it comes back", () => {
    const r = room6(6);
    toIt(r);
    const v = r.state.v5, it = r.state.it!, me = r.state.game.players[0]!;
    v.tears = RUN6.strike.leapEvery;
    v.forced = true;
    v.gather = r.state.game.tick;
    r.onTick();
    const L = v.leap!;
    expect(L).not.toBeNull();
    expect(L.far).toBe(true);
    expect(Math.hypot(L.to.x - me.pos.x, L.to.y - me.pos.y)).toBeGreaterThanOrEqual(RUN6.strike.far - 4 - 0.001);
    for (let i = 0; i < L.ticks && v.leap; i++) r.onTick();
    expect(v.leap).toBeNull();
    const at = [it.x, it.y];
    for (let i = 0; i < RUN6.strike.away - 1; i++) {
      r.onTick();
      expect([it.x, it.y]).toEqual(at);
      expect(v.look + v.gaze).toBe(0);
    }
    expect(v.caught).toBe(false);
  });

  it("v5: covering the shard while it gathers calls the leap off; landing with the shard covered catches nothing", () => {
    const r = room6(1), g = r.state.game;
    toIt(r);
    if (!r.state.shard) r.turnKey();
    circle(r, () => r.state.v5.gather >= 0);
    expect(r.state.v5.gather).toBeGreaterThan(0);
    r.turnKey();
    for (let i = 0; i < 4; i++) r.onTick();
    expect(r.state.v5.gather).toBe(-1);
    expect(r.state.v5.leap).toBeNull();
    expect(r.state.v5.spin).toBe(0);
    // Again, covered mid-leap this time: it lands, and nothing is caught.
    r.turnKey();
    circle(r, () => r.state.v5.leap !== null, 60);
    expect(r.state.v5.leap).not.toBeNull();
    r.turnKey();
    for (let i = 0; i < RUN6.leap.ticks + 1; i++) r.onTick();
    expect(r.state.v5.leap).toBeNull();
    expect(r.state.v5.caught).toBe(false);
    expect(r.state.v5.eye).toBe(-1);
    expect(g.tick).toBeGreaterThan(0);
  });

  it("?rec=1: a recording of commands, the shard, the panels and a debug restart replays tick for tick", () => {
    const r = new Run6Room({ every: () => () => {} }, () => 777);
    r.record();
    const link = r.connect(() => {}), send = (m: object) => link.message(JSON.stringify(m)), g = () => r.state.game;
    send({ t: "hello" });
    for (let i = 0; i < 220; i++) {
      if (r.state.panels) send({ t: "panels", done: r.state.panels.n });
      const c = g().board.center;
      if (i % 9 === 0) send({ t: "act", action: { kind: "walk", to: { x: c.x + ((i * 7) % 11) - 5, y: c.y + ((i * 5) % 9) - 4 } } });
      if (i % 13 === 5) send({ t: "fight", shard: true });
      if (i === 190) r.debug("restart");
      r.onTick();
    }
    const rec = JSON.parse(JSON.stringify(r.rec)) as WaysideRecording;
    expect(rec.steps).toBe(220);
    expect(rec.frames.some((f) => f.it)).toBe(true);
    expect(rec.seeds.length).toBeGreaterThanOrEqual(2);
    expect(rec.events.some((e) => "debug" in e)).toBe(true);
    const frames: string[] = [];
    replayWayside(rec, (q) => {
      const me = q.state.game.players[0]!.pos, it = q.state.it;
      frames.push(JSON.stringify([q.state.tries, q.state.game.tick, me.x, me.y, q.state.shard, it ? [+it.x.toFixed(3), +it.y.toFixed(3), +it.face.toFixed(4)] : null]));
    });
    expect(frames).toEqual(rec.frames.map((f) => JSON.stringify([f.round, f.tick, f.rook[0], f.rook[1], f.shard, f.it])));
  });

  it("walking in under it throws him clear, as in run 3: he lies down a moment and his orders wait (Ladi, 11 Dec)", () => {
    const r = room6(8);
    toIt(r);
    if (r.state.shard) r.turnKey();
    const g = r.state.game, me = g.players[0]!, K = OFFSPRING.knockdown;
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    for (let i = 0; i < 200 && r.state.it!.eat < 0; i++) r.onTick();
    const it = r.state.it!;
    // Right under its middle.
    me.pos = me.prev = { x: Math.round(it.x), y: Math.round(it.y) };
    r.onTick();
    const th = r.storyView().wayside!.thrown!;
    expect(th).toBeDefined();
    expect(th.ticks).toBe(K.down);
    expect(Math.hypot(me.pos.x - r.state.it!.x, me.pos.y - r.state.it!.y)).toBeGreaterThanOrEqual(RUN6.offspring.size / 2);
    // Down: a walk order is let drop.
    const at = { ...me.pos };
    r.connect(() => {}).message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: at.x + 3, y: at.y } } }));
    r.onTick();
    r.onTick();
    expect(me.pos).toEqual(at);
    // Up again after his ticks down, and he can walk.
    for (let i = 0; i < K.down && (r as unknown as { down: number }).down > 0; i++) r.onTick();
    const to = [1, -1].flatMap((sx) => [{ x: at.x + 3 * sx, y: at.y }, { x: at.x, y: at.y - 3 * sx }]).find((q) => g.board.passable(q, Mover.Walker))!;
    r.connect(() => {}).message(JSON.stringify({ t: "act", action: { kind: "walk", to } }));
    r.onTick();
    r.onTick();
    expect(me.pos).not.toEqual(at);
  });

  it("v5: the ring on its back shows with the shard out and him in reach, and a tap behind it strikes", () => {
    const r = room6(8);
    toIt(r);
    if (r.state.shard) r.turnKey();
    const g = r.state.game, me = g.players[0]!;
    for (const w of g.wisps) g.away.set(w.id, 1e9);
    for (let i = 0; i < 200 && r.state.it!.eat < 0; i++) r.onTick();
    const it = r.state.it!, ring = () => r.storyView().wayside!.v5!.ring;
    // Opened far off: no ring, no strike.
    me.pos = me.prev = { x: Math.round(it.x - Math.cos(it.face) * 12), y: Math.round(it.y - Math.sin(it.face) * 12) };
    r.turnKey();
    expect(ring()).toBeUndefined();
    expect(r.state.v5.tears).toBe(0);
    // In reach in front of it: the faint ring. Behind it: the tap strikes.
    const at = (k: number) => ({ x: Math.round(it.x + Math.cos(it.face) * k), y: Math.round(it.y + Math.sin(it.face) * k) });
    const reach = RUN6.offspring.size / 2 + 1;
    me.pos = me.prev = at(reach);
    expect(ring()).toBe(1);
    me.pos = me.prev = at(-reach);
    expect(ring()).toBe(2);
    r.connect(() => {}).message(JSON.stringify({ t: "fight", hit: true }));
    expect(r.state.v5.tears).toBe(1);
    expect(ring()).toBeUndefined();
  });

  it("v5: banking twelve no longer wins; opening it in front of it is no strike", () => {
    const r = room6(9);
    toIt(r);
    const g = r.state.game;
    g.scores[0] = RUN6.banks + 2;
    r.onTick();
    expect(r.state.end).toBeNull();
    if (r.state.shard) r.turnKey();
    const it = r.state.it!, me = g.players[0]!;
    me.pos = me.prev = { x: Math.round(it.x + Math.cos(it.face) * 3), y: Math.round(it.y + Math.sin(it.face) * 3) };
    r.turnKey();
    expect(r.state.v5.tears).toBe(0);
  });
});

describe("the wayside fires: a pull a stone stops", () => {
  it("run 6: Rook on the rim pulling a light round the parapet's corner slips (the grey beam) instead of holding it still", () => {
    const r = new Run6Room({ every: () => () => {} }, () => 7);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    RUN6.v5.turnAt = 1e9;
    try {
      const g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
      for (const o of g.wisps.slice(1)) o.pos = o.prev = { x: c.x + 6, y: c.y + 18 };
      me.pos = me.prev = { x: c.x - 1, y: c.y - 2 };
      w.pos = w.prev = { x: c.x - 3, y: c.y - 3 };
      const at = { ...w.pos };
      let slipped = false;
      for (let t = 0; t < 8 && !slipped; t++) {
        g.command(me.id, t === 0 ? { action: { kind: "staff", wisp: w.id } } : {});
        r.onTick();
        slipped = me.slipped;
      }
      // The parapet's corner stops it: his staff slips (the grey beam) and the light stays where it was.
      expect(slipped).toBe(true);
      expect(me.slipped).toBe(true);
      expect([w.pos.x, w.pos.y]).toEqual([at.x, at.y]);
    } finally {
      RUN6.v5.turnAt = 40;
    }
  });
});

describe("run 5, v4: the stream, and her impatience", () => {
  const room5 = (seed: number, said: string[] = []) => {
    const r = new Run5Room({ every: () => () => {} }, () => seed);
    r.connect((m) => {
      if (m.t === "say") for (const l of m.lines) said.push(`${l.who}:${l.text}:${l.thought ? "thought" : ""}`);
    }).message(JSON.stringify({ t: "hello" }));
    return r;
  };

  it("she stands watch with her back to the brazier and says her one line before the run, once and never on a retry; Fen stirs a pot that steams once the fire takes and bubbles near full", () => {
    const said: string[] = [];
    RUN5.lineSec = LINE_SEC;
    const r = room5(3, said), g = r.state.game, c = g.board.center;
    RUN5.lineSec = 0;
    for (let i = 0; i < 3; i++) r.onTick();
    expect(said).toEqual([`Solenne:${RUN5.line.text}:`]);
    const v = r.waysideView(), sol = g.players.find((p) => p.id === 2)!.pos, look = v.looks.find((l) => l.id === 2)!;
    // She is on her feet (no sitting act), and where she looks is away from the brazier: the brazier is behind her.
    expect(v.acts).toEqual([{ id: 3, act: "stir" }]);
    expect((look.x - sol.x) * (c.x - sol.x) + (look.y - sol.y) * (c.y - sol.y)).toBeLessThan(0);
    expect(v.pot).toEqual({ x: c.x, y: c.y, state: 0, fuel: 0 });
    // He faces the fire over his pot.
    expect(v.looks.find((l) => l.id === 3)).toEqual({ id: 3, x: c.x, y: c.y });
    // The first round waited for her line: the glass has not run for those ticks.
    expect(g.tick).toBe(0);
    for (let i = 0; i < 4; i++) r.onTick();
    expect(g.tick).toBe(2);
    g.scores[0] = RUN5.pot.steam;
    expect(r.waysideView().pot!.state).toBe(1);
    g.scores[0] = RUN5.banks - 3;
    expect(r.waysideView().pot!.state).toBe(1);
    expect(r.waysideView().pot!.fuel).toBeCloseTo((RUN5.banks - 3) / RUN5.banks);
    g.scores[0] = RUN5.banks - 2;
    expect(r.waysideView().pot!.state).toBe(2);
    r.debug("restart");
    for (let i = 0; i < 3; i++) r.onTick();
    expect(said.filter((l) => l.includes(RUN5.line.text)).length).toBe(1);
    // A retry does not wait.
    expect(r.state.game.tick).toBe(3);
    expect(r.waysideView().pot!.state).toBe(0);
  });

  it("half the spots are over the stream, the footbridge is the one way over, and a pull across the water walks him round (the water law)", () => {
    const r = room5(1), g = r.state.game, c = g.board.center, me = g.players[0]!, w = g.wisps[0]!;
    expect(RUN5_SPOTS.filter(([x, y]) => overWater(g.board, { x: c.x + x, y: c.y + y })).length).toBe(10);
    for (const [x, y] of RUN5_BRIDGE) expect(g.board.passable({ x: c.x + x, y: c.y + y }, Mover.Walker)).toBe(true);
    expect(g.board.tile({ x: c.x + 10, y: c.y })).toBe(Tile.Water);
    for (const o of g.wisps.slice(1)) o.pos = o.prev = { x: c.x - 14, y: c.y - 8 };
    me.pos = me.prev = { x: c.x + 8, y: c.y - 1 };
    w.pos = w.prev = { x: c.x + 14, y: c.y - 1 };
    w.target = null;
    g.command(me.id, { action: { kind: "staff", wisp: w.id } });
    for (let t = 0; t < 6; t++) r.onTick();
    // He sets off south for the footbridge, and the light stays over the water.
    expect(me.pos.y).toBeGreaterThan(c.y + 1);
    expect(overWater(g.board, w.pos)).toBe(true);
  });

  it("over the footbridge she turns to watch him; her \"...\" waits till the far light he brings home is near the fire; Fen looks from her to him; never on a retry", () => {
    const said: string[] = [];
    const r = room5(2, said), g = r.state.game, c = g.board.center, me = g.players[0]!, I = RUN5.impatience;
    const [bx, by] = RUN5_BRIDGE[0]!;
    me.pos = me.prev = { x: c.x + bx, y: c.y + by };
    r.onTick();
    // Her words before the run have been said; from here only what follows counts.
    said.length = 0;
    expect(r.state.imp?.at).toBe(g.tick);
    const sol = () => r.waysideView().looks.find((l) => l.id === 2)!;
    expect([sol().x, sol().y]).toEqual([me.pos.x, me.pos.y]);
    // Over the bridge and pulling a far light: still no "...".
    const w = g.wisps.find((q) => farSide(g.board, 5, q.pos)) ?? g.wisps[0]!;
    w.pos = w.prev = { x: c.x + 14, y: c.y + 3 };
    me.pos = me.prev = { x: c.x + 15, y: c.y + 8 };
    g.command(me.id, { action: { kind: "staff", wisp: w.id } });
    for (let i = 0; i < 4; i++) r.onTick();
    expect(r.state.imp?.wisp).toBe(w.id);
    expect(said).toEqual([]);
    // Brought home to within reach of the rim: the "...", once.
    w.pos = w.prev = { x: c.x + I.near, y: c.y };
    r.onTick();
    expect(said).toEqual(["Solenne:...:thought"]);
    const looks: string[] = [];
    for (let i = 0; i < I.after; i++) {
      const v = r.waysideView(), fen = v.looks.find((l) => l.id === 3)!, s = g.players.find((p) => p.id === 2)!.pos;
      looks.push(fen.x === s.x && fen.y === s.y ? "her" : fen.x === me.pos.x && fen.y === me.pos.y ? "him" : "light");
      r.onTick();
    }
    expect(looks.indexOf("her")).toBeGreaterThanOrEqual(0);
    expect(looks.lastIndexOf("him")).toBeGreaterThan(looks.indexOf("her"));
    expect(r.state.imp?.done).toBeGreaterThan(0);
    // Then she is back on her watch, down the road they came by, not on him.
    expect(sol()).toEqual({ id: 2, x: c.x + RUN5.watch[0], y: c.y + RUN5.watch[1] });
    // A retry: over the bridge again, nothing.
    r.debug("restart");
    const g2 = r.state.game, me2 = g2.players[0]!;
    me2.pos = me2.prev = { x: c.x + bx, y: c.y + by };
    for (let i = 0; i < 6; i++) r.onTick();
    expect(r.state.imp).toBeNull();
    expect(said.length).toBe(1);
  });
});

describe("v4: run 5's first round opens over the water, so the beats come", () => {
  const make = (run: 5 | 6, seed: number) => {
    const r = run === 5 ? new Run5Room({ every: () => () => {} }, () => seed) : new Run6Room({ every: () => () => {} }, () => seed);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    return r;
  };
  it("run 5: every light of the first round over the stream, and each that comes back too, until he banks one; then as before; a retry opens the same way", () => {
    const farOnRetry: number[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = make(5, seed), g = r.state.game;
      const out = () => g.wisps.filter((w) => !g.away.has(w.id));
      expect(out().length, `seed ${seed}`).toBe(RUN5.wisps);
      for (const w of out()) expect(farSide(g.board, 5, w.pos), `seed ${seed}`).toBe(true);
      // One goes (as if eaten or banked elsewhere) and comes back: over the stream again while nothing is banked.
      const w0 = g.wisps[0]!;
      g.away.set(w0.id, g.tick + 1);
      for (let i = 0; i < 4; i++) r.onTick();
      expect(g.away.has(w0.id)).toBe(false);
      expect(farSide(g.board, 5, w0.pos)).toBe(true);
      // After a bank, they come in anywhere lit.
      g.scores[0] = 1;
      r.onTick();
      expect(r.state.game.wisps.length).toBe(RUN5.wisps);
      r.debug("restart");
      farOnRetry.push(r.state.game.wisps.filter((w) => farSide(r.state.game.board, 5, w.pos)).length);
    }
    for (const n of farOnRetry) expect(n).toBe(RUN5.wisps);
  });

  it("with the stand-in, both beats play in the first round", () => {
    let dots = 0, pulls = 0;
    for (const seed of [21, 22, 23, 24, 25, 26]) {
      const r5 = make(5, seed);
      r5.auto = true;
      for (let i = 0; i < RUN5.glass && !r5.state.imp; i++) r5.onTick();
      if (r5.state.imp) dots++;
      const r6 = make(6, seed);
      r6.auto = true;
      for (let i = 0; i < 60 && r6.state.v5.sweep < 0; i++) r6.onTick();
      if (r6.state.v5.sweep >= 0) pulls++;
    }
    expect(dots).toBeGreaterThanOrEqual(5);
    expect(pulls).toBeGreaterThanOrEqual(5);
  });
});

describe("the camps on the map after runs 5 and 6", () => {
  const camp = (run: 5 | 6, seed: number) => {
    const said: { who: string; text: string; thought?: boolean; draft?: boolean }[] = [];
    const r = run === 5 ? new Run5Room({ every: () => () => {} }, () => seed) : new Run6Room({ every: () => () => {} }, () => seed);
    const c = r.connect((m) => {
      if (m.t === "say") said.push(...m.lines);
    });
    c.message(JSON.stringify({ t: "hello" }));
    for (let i = 0; i < 5; i++) r.onTick();
    said.length = 0;
    (CAMPS as { on: number }).on = 1;
    r.debug("win");
    const names: string[] = [], shown: string[] = [];
    try {
      for (let i = 0; i < 2000 && !r.state.end?.done; i++) {
        if (r.state.panels) (shown.push(r.state.panels.id), c.message(JSON.stringify({ t: "panels", done: r.state.panels.n })));
        r.onTick();
        const k = r.storyView().wayside?.camp;
        const n = `${k?.fen ? "fen" : ""}${k?.her ? "+her" : ""}`;
        if (names[names.length - 1] !== n) names.push(n);
      }
    } finally {
      (CAMPS as { on: number }).on = 0;
    }
    return { r, said, names, shown };
  };

  it("camp 1: Rook says two lines of the creed, breaks off the third before its last word and leaves the fourth unsaid; her glance is the strip; nobody is named", () => {
    const { r, said, names, shown } = camp(5, 1);
    expect(r.state.end?.done).toBe(true);
    const rook = said.filter((l) => l.who === "Rook").map((l) => l.text);
    expect(rook).toEqual(["The sun gave light, and light is owed.", "The bright were born to carry it. The rest were born to carry them.", "What the dark asks for, we give with open..."]);
    // She answers with nothing: her "..." is on the strip's first band (Ladi, 5 Dec: stills, not the map), shown once, after his cut line.
    expect(said.filter((l) => l.who === "Solenne")).toEqual([]);
    expect(shown).toContain("camp1-strip");
    const S = PANELS["camp1-strip"].strip;
    expect(S.line).toEqual({ band: 0, who: "Solenne", text: "..." });
    // Ladi's timing: the two glances (bands 0 and 2) are never up together.
    const up = new Set<number>();
    for (const st of S.steps) {
      for (const i of st.off ?? []) up.delete(i);
      for (const i of st.on ?? []) up.add(i);
      expect(up.has(0) && up.has(2)).toBe(false);
    }
    expect(said.some((l) => /No light goes out alone/.test(l.text))).toBe(false);
    expect(said.some((l) => /Solenne|Fen\b/.test(l.text))).toBe(false);
    expect(names.every((n) => n === "")).toBe(true);
    // All three end on the camp's seats (her seat off the line behind her, so her glance at him is over a shoulder).
    const g = (r as unknown as { game: { board: { center: { x: number; y: number } }; players: { pos: { x: number; y: number } }[] } }).game, c = g.board.center;
    const at = g.players.map((p) => [p.pos.x - c.x, p.pos.y - c.y]);
    for (const k of ["rook", "her", "fen"] as const) expect(at).toContainEqual([Math.round(CAMPS.seats[k][0]), Math.round(CAMPS.seats[k][1])]);
    // All three sit at the fire through it (Ladi, 6 Dec: she sits too).
    expect(r.storyView().wayside!.acts!.filter((a) => a.act === "sit")).toHaveLength(3);
  });

  it("camp 2: Fen says the creed wrong, Rook thinks of Lumi, Fen gives his own name and then hers, in that order", () => {
    const { r, said, names } = camp(6, 1);
    expect(r.state.end?.done).toBe(true);
    const texts = said.map((l) => l.text);
    const at = (re: RegExp) => texts.findIndex((t) => re.test(t));
    expect(at(/the light owes us/)).toBeGreaterThanOrEqual(0);
    expect(at(/Lumi would have corrected/)).toBeGreaterThan(at(/nothing\.$/));
    expect(said[at(/Lumi would have corrected/)]!.thought).toBe(true);
    expect(at(/I'm Fen/)).toBeGreaterThan(at(/Lumi/));
    expect(at(/^Rook\.$/)).toBeGreaterThan(at(/I'm Fen/));
    expect(at(/That's Solenne/)).toBeGreaterThan(at(/^Rook\.$/));
    // Her name is in nothing before Fen's line.
    expect(texts.slice(0, at(/That's Solenne/)).some((t) => /Solenne/.test(t))).toBe(false);
    // She got up for her step nearer the fire and has sat again there; all three sit at the end.
    expect(r.storyView().wayside!.acts!.filter((a) => a.act === "sit")).toHaveLength(3);
    expect(said[at(/That's Solenne/)]!.draft).toBe(true);
    expect(names.filter((n) => n)).toEqual(["fen", "fen+her"]);
  });
});

describe("a recording kept in the preview's store", () => {
  it("is cut into parts that join back to the same JSON; one too long goes without its frames", async () => {
    const { recordingDocs } = await import("../src/client/wayside-debug.js");
    const rec = { v: 1, run: 6, steps: 3, events: [{ at: 0, msg: { t: "hello" } }], frames: Array.from({ length: 50 }, (_, at) => ({ at, rook: [1, 2] })) };
    const d = recordingDocs(rec, "2026-12-06T03:00:00.000Z", "abc1234", 100, 20);
    expect(d.head).toMatchObject({ run: 6, build: "abc1234", steps: 3, events: 1, frames: true, parts: d.parts.length });
    expect(d.parts.every((q) => q.length <= 100)).toBe(true);
    expect(JSON.parse(d.parts.join(""))).toEqual(rec);
    const short = recordingDocs(rec, "x", "y", 100, 3);
    expect(short.head.frames).toBe(false);
    expect(JSON.parse(short.parts.join(""))).toEqual({ ...rec, frames: [] });
  });
});
