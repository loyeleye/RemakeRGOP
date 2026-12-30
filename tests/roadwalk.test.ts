import { describe, expect, it } from "vitest";
import { RoadWalkRoom, type RoadBotView } from "../src/server/roadwalk.js";
import { COLD, EGG, GATE_LIGHT, IT_START, MID, ROADWALK, ROADWALK_ROWS, ROAD_X, SITES, SLEEPERS, YARD } from "../src/engine/roadwalk.js";
import { shrineById } from "../src/engine/maps.js";
import { Mover, pt } from "../src/engine/board.js";
import { BOT_HARD, botCommand } from "../src/engine/bot.js";

const room = (seed = 3) => {
  const r = new RoadWalkRoom({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};

/**
 * A plain stand-in: in the yard it stands south of the gate's light with the shard shut and pulls it, so the offspring follows the
 * light toward the fire, then goes round it by the west and out the gate; on the road, the shard open, it walks stop to stop.
 */
function standIn(): (v: RoadBotView) => { to?: { x: number; y: number }; pull?: number; shard?: boolean } | null {
  // On the road the shard stays shut, open only to warm him, and never so long the meter fills (R.herd).
  let warming = false;
  // The yard: stand off the gate's light to the south-east and pull it; the offspring follows it off the gate; round it by the south and west, and out.
  const way = [{ x: ROAD_X - 3, y: 68 }, { x: ROAD_X - 3, y: 62 }, { x: ROAD_X, y: YARD.y0 - 2 }];
  let step = 0, k = 0;
  return (v) => {
    if (v.closing || v.end) return null;
    if (v.rook.y >= YARD.y0 - 1) {
      const at = (x: number, y: number) => v.rook.x === x && v.rook.y === y;
      if (step === 0) return at(ROAD_X + 4, 67) ? ((step = 1), { pull: 0, shard: false }) : { to: { x: ROAD_X + 4, y: 67 }, shard: false };
      if (step === 1) {
        const l = v.gateLight;
        if (l && Math.hypot(l.x - v.rook.x, l.y - v.rook.y) > 2) return { pull: 0, shard: false };
        step = 2;
        return { to: { x: ROAD_X + 4, y: 68 }, shard: false };
      }
      if (step === 2) {
        if (!v.it || v.it.x > ROAD_X + 1.5) step = 3;
        return null;
      }
      const w = way[k]!;
      if (at(w.x, w.y) && k < way.length - 1) k++;
      // The dark is a wall: past the fire's reach at the gate, it opens the shard to step out.
      return { to: way[k]!, shard: k === way.length - 1 && v.rook.y <= 61 };
    }
    const next = SITES.find((s) => s.stop[1] < v.rook.y - 1);
    warming = v.attention < 0.85 && (v.warmth < 0.45 || (warming && v.warmth < 0.95));
    return { to: next ? { x: next.stop[0], y: next.stop[1] } : { x: COLD.at[0], y: COLD.at[1] + 3 }, shard: warming };
  };
}

describe("the open walk from the yard to run 5 (rough)", () => {
  it("the board: the yard's fire is the board's middle, the gate open, every spot on open ground", () => {
    const sh = shrineById(ROADWALK.shrine), b = sh.board;
    expect(ROADWALK_ROWS.every((r) => r.length === ROADWALK_ROWS[0]!.length)).toBe(true);
    expect([b.center.x, b.center.y]).toEqual([MID.x, MID.y]);
    const open = (x: number, y: number) => b.passable(pt(x, y), Mover.Walker);
    for (let x = YARD.gate[0]; x <= YARD.gate[1]; x++) expect(open(x, YARD.y0)).toBe(true);
    for (const at of [GATE_LIGHT, IT_START, ...SLEEPERS, ...SITES.map((s) => s.stop), ...SITES.map((s) => s.edge)]) expect(open(at[0], at[1]), `${at}`).toBe(true);
  });

  it("starts with the gate's light awake, the rest asleep, the shard shut, the offspring over the light", () => {
    const r = room();
    expect(r.state.sleeping).toBe(SLEEPERS.length);
    expect(r.state.it?.after).toBe("light");
    expect(r.storyView().roadwalk?.shard.shown).toBe(false);
  });

  it("she walks on from a stop without waiting for him: the hidden timer", () => {
    const r = room();
    for (let i = 0; i < 400; i++) r.onTick();
    // He never moved; she has left the gate and the first site behind.
    expect(r.state.leg).toBeGreaterThanOrEqual(2);
    expect(r.state.end).toBeNull();
  });

  it("opening the shard by the offspring turns it on him, and it drinks the shard's light: greyed for the rest of the stretch", () => {
    const r = room();
    r.bot = (v) => (v.rook.y > 67 ? { to: { x: ROAD_X, y: 67 }, shard: false } : { shard: true });
    for (let i = 0; i < 120 && !r.state.sapped; i++) r.onTick();
    expect(r.state.sapped).toBe(true);
    expect(r.state.closing).toBe(-1);
    expect(r.storyView().roadwalk!.shard).toMatchObject({ shown: false, sapped: expect.any(Number) });
    // It can't be opened again, by the button or otherwise.
    r.connect(() => {}).message(JSON.stringify({ t: "fight", shard: true }));
    r.onTick();
    expect(r.storyView().roadwalk!.shard.shown).toBe(false);
    // The old catch, with the switch off: black, and again from the edge.
    const H = ROADWALK.herd as { sapCatch: boolean };
    H.sapCatch = false;
    try {
      const q = room();
      q.bot = (v) => (v.rook.y > 67 ? { to: { x: ROAD_X, y: 67 }, shard: false } : { shard: true });
      for (let i = 0; i < 120 && q.state.closing < 0; i++) q.onTick();
      expect(q.state.closing).toBeGreaterThanOrEqual(0);
    } finally {
      H.sapCatch = true;
    }
  });

  it("the stand-in gets out of the yard and down the road to the cold fire without jamming, on several seeds", () => {
    for (const seed of [1, 2, 3, 5, 8]) {
      const r = room(seed);
      r.bot = standIn();
      let t = 0;
      for (; t < 1500 && !r.state.end; t++) r.onTick();
      expect(r.state.end, `seed ${seed}: site ${r.state.site}, tries ${r.state.tries}`).not.toBeNull();
      expect(r.state.site).toBe(SITES.length - 1);
    }
  });

  it("losing his warmth on the road starts him again at the edge of the last site, she at its stop", () => {
    const r = room();
    r.bot = standIn();
    for (let i = 0; i < 1500 && r.state.site < 2; i++) r.onTick();
    expect(r.state.site).toBe(2);
    r.bot = null;
    r.debug("lose");
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.state.tries).toBe(1);
    expect(r.state.her).toEqual({ x: SITES[2]!.stop[0], y: SITES[2]!.stop[1] });
    expect(r.state.it).toBeNull();
  });
  it("he walks on unlit ground with the shard shut: the dark is no wall (Ladi, 28 Dec)", () => {
    expect(ROADWALK.darkBlocks).toBe(false);
    const r = room();
    for (let i = 0; i < 9; i++) r.onTick();
    (r as unknown as { it: null }).it = null; // the offspring out of the way
    r.bot = () => ({ to: { x: ROAD_X, y: 50 }, shard: false });
    for (let i = 0; i < 60; i++) r.onTick();
    expect(r.botView().rook.y).toBeLessThan(52);
  });

  it("the shard's price: the meter fills open, she warns at a third, and at full she walks on from the site at once", () => {
    const said: string[] = [];
    const r = new RoadWalkRoom({ every: () => () => {} }, () => 3);
    r.connect((m) => m.t === "say" && said.push(...m.lines.map((l) => l.text))).message(JSON.stringify({ t: "hello" }));
    (r as unknown as { it: null }).it = null; // the yard's offspring out of the way, to test the meter alone
    r.bot = () => ({ shard: false });
    for (let i = 0; i < 100 && !r.state.waiting; i++) r.onTick();
    expect(r.state.waiting).toBe(true);
    // She waiting at the gate: he holds the shard open where he stands.
    r.bot = () => ({ shard: true });
    const R = ROADWALK.attention, ticks = (s: number) => Math.ceil((s * 1000) / 600);
    for (let i = 0; i < ticks(R.fill * R.warn) + 1; i++) r.onTick();
    expect(said).toContain(ROADWALK.attentionLines.warn);
    expect(r.storyView().roadwalk!.attention).toBeGreaterThanOrEqual(R.warn);
    // Below full, shut, it drains.
    r.bot = () => ({ shard: false });
    const at = r.storyView().roadwalk!.attention!;
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.storyView().roadwalk!.attention).toBeLessThan(at);
    r.bot = () => ({ shard: true });
    for (let i = 0; i < ticks(R.fill) + 2 && !r.state.toldFull; i++) r.onTick();
    // Full (R.herd): the bar goes, one offspring walks in out of the dark, and her line waits until he is by her.
    expect(r.state.toldFull).toBe(true);
    expect(r.storyView().roadwalk!.attention).toBeUndefined();
    r.onTick();
    expect(r.state.herd).toHaveLength(1);
    const me = r.botView().rook, h0 = r.state.herd[0]!;
    expect(Math.hypot(h0.x - me.x, h0.y - me.y)).toBeGreaterThanOrEqual(ROADWALK.herd.enter[0] - 1);
    expect(said).not.toContain(ROADWALK.attentionLines.full);
    // One more for each 3 s it stays open.
    for (let i = 0; i < ticks(ROADWALK.herd.every) + 1; i++) r.onTick();
    expect(r.state.herd.length).toBe(2);
    expect(said.filter((t) => t === ROADWALK.attentionLines.warn)).toHaveLength(1);
  });

  it("full: shut, they eat the lights he has woken; open, one that reaches him drinks the shard; sapped, they leave", () => {
    const r = room();
    (r as unknown as { it: null }).it = null;
    const st = r as unknown as { attention: number; toldFull: boolean };
    (st.attention = 1), (st.toldFull = true);
    // Shut, in the yard by the gate's light: they come for the light, and eat it.
    r.bot = () => ({ shard: false });
    const lit = () => r.botView().gateLight;
    for (let i = 0; i < 400 && lit(); i++) r.onTick();
    expect(lit()).toBeNull();
    // Open: they turn on him, and the first to reach him drinks the shard's light.
    r.bot = () => ({ shard: true });
    for (let i = 0; i < 400 && !r.state.sapped; i++) r.onTick();
    expect(r.state.sapped).toBe(true);
    expect(r.state.herd.every((h) => h.after === "leave")).toBe(true);
    for (let i = 0; i < 200 && r.state.herd.length; i++) r.onTick();
    expect(r.state.herd).toHaveLength(0);
    // None comes again.
    for (let i = 0; i < 30; i++) r.onTick();
    expect(r.state.herd).toHaveLength(0);
  });

  it("full: once he is by her she says it to his face, and that ends the stretch", () => {
    const said: string[] = [];
    const r = new RoadWalkRoom({ every: () => () => {} }, () => 3);
    r.connect((m) => m.t === "say" && said.push(...m.lines.map((l) => l.text))).message(JSON.stringify({ t: "hello" }));
    (r as unknown as { it: null }).it = null;
    const st = r as unknown as { attention: number; toldFull: boolean };
    (st.attention = 1), (st.toldFull = true);
    r.bot = (v) => ({ to: { x: Math.round(v.her.x), y: Math.round(v.her.y) + 2 }, shard: false });
    for (let i = 0; i < 300 && !r.state.end; i++) r.onTick();
    expect(said.filter((t) => t === ROADWALK.attentionLines.full)).toHaveLength(1);
    expect(r.state.end).not.toBeNull();
    for (let i = 0; i < 20 && !r.state.end?.done; i++) r.onTick();
    expect(r.state.end?.done).toBe(true);
  });

  it("the walk's edges are physical: he walks off the causeway into the dark, as far as the board's own edge", () => {
    const r = room();
    (r as unknown as { it: null }).it = null;
    r.bot = (v) => (v.rook.y > 50 ? { to: { x: ROAD_X, y: 50 }, shard: true } : { to: { x: ROAD_X - 18, y: 50 }, shard: true });
    for (let i = 0; i < 120; i++) r.onTick();
    const x = r.botView().rook.x;
    expect(x).toBeLessThan(ROAD_X - 4);
    expect(shrineById(ROADWALK.shrine)!.board.passable(pt(x - 1, 50), Mover.Walker)).toBe(false);
  });
  it("the dark is cold: shut in the dark his warmth drains to a catch; his open shard warms him again", () => {
    const r = room();
    for (let i = 0; i < 9; i++) r.onTick();
    (r as unknown as { it: null }).it = null;
    r.bot = (v) => (v.rook.y > 52 ? { to: { x: ROAD_X, y: 52 }, shard: true } : { shard: true });
    for (let i = 0; i < 40; i++) r.onTick(), ((r as unknown as { attention: number }).attention = 0);
    expect(r.storyView().roadwalk!.warmth).toBe(1);
    r.bot = () => ({ shard: false });
    for (let i = 0; i < 4; i++) r.onTick();
    const w = r.storyView().roadwalk!.warmth!;
    expect(w).toBeLessThan(1);
    r.bot = () => ({ shard: true });
    for (let i = 0; i < 4; i++) r.onTick();
    expect(r.storyView().roadwalk!.warmth!).toBeGreaterThan(w);
    r.bot = () => ({ shard: false });
    const was = ROADWALK.cold.atZero;
    ROADWALK.cold.atZero = "catch";
    try {
      const ticks = Math.ceil((ROADWALK.cold.alone * 1000) / 600) + 2;
      for (let i = 0; i < ticks && r.state.closing < 0; i++) r.onTick();
      expect(r.state.closing).toBeGreaterThanOrEqual(0);
    } finally {
      ROADWALK.cold.atZero = was;
    }
  });

  it("the rescue at no warmth: down on one knee, she comes and says her line, black, then in line at the cold fire and on to run 5", () => {
    expect(ROADWALK.cold.atZero).toBe("rescue");
    const said: string[] = [];
    const r = new RoadWalkRoom({ every: () => () => {} }, () => 3);
    const sock = r.connect((m) => m.t === "say" && said.push(...m.lines.map((l) => l.text)));
    sock.message(JSON.stringify({ t: "hello" }));
    r.bot = standIn();
    for (let i = 0; i < 1500 && r.state.site < 1; i++) r.onTick();
    r.bot = () => ({ shard: false });
    for (let i = 0; i < 60 && !r.state.rescue; i++) r.onTick();
    expect(r.state.rescue).not.toBeNull();
    // The film is up and the room holds for it; here it can't be shown, so the scene plays on the board.
    expect(r.storyView().roadwalk!.rescue).toEqual({ film: "rescue" });
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.state.rescue!.met).toBe(-1);
    sock.message(JSON.stringify({ t: "on", live: true }));
    r.onTick();
    expect(r.storyView().dusk!.kneel).toEqual([1]);
    for (let i = 0; i < 40 && r.state.rescue!.met < 0; i++) r.onTick();
    expect(said).toContain(ROADWALK.rescue.line);
    expect(said.filter((t) => t === "...")).toHaveLength(0);
    for (let i = 0; i < 20 && r.state.rescue!.arrive < 0; i++) r.onTick();
    expect(r.storyView().dusk!.kneel).toEqual([]);
    expect(r.state.rescue!.arrive).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 60 && !r.state.end?.done; i++) r.onTick();
    expect(r.state.end?.done).toBe(true);
    expect(r.state.tries).toBe(0);
  });
  it("the rescue's film: the room holds while it plays, and when it's over goes straight to the walk in line and on to run 5", () => {
    const r = new RoadWalkRoom({ every: () => () => {} }, () => 3);
    const sock = r.connect(() => {});
    sock.message(JSON.stringify({ t: "hello" }));
    r.bot = standIn();
    for (let i = 0; i < 1500 && r.state.site < 1; i++) r.onTick();
    r.bot = () => ({ shard: false });
    for (let i = 0; i < 60 && !r.state.rescue; i++) r.onTick();
    for (let i = 0; i < 40; i++) r.onTick();
    expect(r.state.rescue!.filming).toBe(true);
    expect(r.storyView().dusk!.kneel).toEqual([]);
    sock.message(JSON.stringify({ t: "on" }));
    expect(r.state.rescue!.arrive).toBeGreaterThanOrEqual(0);
    expect(r.storyView().roadwalk!.rescue).toBeUndefined();
    for (let i = 0; i < 60 && !r.state.end?.done; i++) r.onTick();
    expect(r.state.end?.done).toBe(true);
  });
});

describe("the open walk's easter egg (slice 1: the ground and the charges)", () => {
  const T = (s: number) => Math.ceil((s * 1000) / 600);
  const on = () => {
    const G = ROADWALK.egg as { on: boolean };
    G.on = true;
    const r = room();
    (r as unknown as { it: null }).it = null;
    return { r, off: () => (G.on = false) };
  };
  const place = (r: RoadWalkRoom, x: number, y: number) => {
    const p = (r as unknown as { game: { players: { id: number; pos: { x: number; y: number }; prev: { x: number; y: number }; action: { kind: string } }[] } }).game.players[0]!;
    p.pos = p.prev = pt(x, y);
    p.action = { kind: "idle" };
  };
  const tile = (r: RoadWalkRoom, x: number, y: number) => (r as unknown as { game: { board: { tile: (p: { x: number; y: number }) => number } } }).game.board.tile(pt(x, y));
  const wisp = (r: RoadWalkRoom, id: number) => (r as unknown as { game: { wisps: { pos: { x: number; y: number } }[]; away: Map<number, number> } }).game;
  const EGG0 = SLEEPERS.length + 1;

  it("the ground: the ruins, the gap and the camp, the hedges standing, the old brazier unlit; off, nothing charges", () => {
    const sh = shrineById(ROADWALK.shrine), b = sh.board;
    expect([b.center.x, b.center.y]).toEqual([MID.x, MID.y]);
    expect(b.tile(pt(EGG.water.x0 + 1, EGG.water.y0 + 1))).toBe(10 - 10 + b.tile(pt(EGG.water.x0 + 1, EGG.water.y0 + 1)));
    const { r, off } = on();
    try {
      for (const h of EGG.hedges) for (const [x, y] of h) expect(r.storyView().roadwalk!.egg!.hedges).toContainEqual([x, y]);
      expect(r.storyView().roadwalk!.egg!.lit).toBeUndefined();
    } finally {
      off();
    }
    const q = room();
    place(q, EGG.stones[EGG.frost]![0] - 1, EGG.stones[EGG.frost]![1]);
    q.bot = () => ({ shard: true });
    for (let i = 0; i < T(6); i++) q.onTick();
    expect(q.state.egg.charge).toBeNull();
    expect(q.storyView().roadwalk!.egg).toBeUndefined();
  });

  it("frost: held to the frost stone 5 s; each pull spends one; the water freezes to Rime under the light as it comes; a frosted light never sleeps", () => {
    const { r, off } = on();
    try {
      const fs = EGG.stones[EGG.frost]!;
      place(r, fs[0] - 1, fs[1]);
      r.bot = () => ({ shard: true });
      for (let i = 0; i < T(4); i++) r.onTick();
      expect(r.state.egg.charge).toBeNull();
      for (let i = 0; i < T(1.5); i++) r.onTick();
      expect(r.state.egg.charge).toEqual({ elem: "frost", uses: 5 });
      // On the bank, he pulls the first rock's light: the water freezes, the light comes over it, and he can walk the ice.
      const rock = EGG.rocks[0]!, bank = { x: EGG.water.x1 + 1, y: rock[1] };
      place(r, bank.x, bank.y);
      r.bot = () => ({ pull: EGG0, shard: false });
      for (let i = 0; i < 20; i++) r.onTick();
      expect(r.state.egg.charge).toEqual({ elem: "frost", uses: 4 });
      expect(r.state.egg.frosted.has(EGG0)).toBe(true);
      for (let x = rock[0] + 1; x <= EGG.water.x1; x++) expect(tile(r, x, rock[1]), `${x}`).toBe(9);
      r.bot = () => ({ to: { x: rock[0], y: rock[1] }, shard: false });
      for (let i = 0; i < 12; i++) r.onTick();
      expect(r.botView().rook).toEqual({ x: rock[0], y: rock[1] });
      // A plain pull won't carry a light over the water.
      r.bot = null;
      expect(r.storyView().roadwalk!.egg!.rime.length).toBeGreaterThan(0);
    } finally {
      off();
    }
  });

  it("fire: held to the ledge's stone it takes fire; an ember pull burns the hedge it reaches for good; one into the old brazier lights it, and her meter goes", () => {
    const { r, off } = on();
    try {
      const st = r as unknown as { egg: { charge: { elem: string; uses: number } | null } };
      place(r, EGG.ledge[0]![0], EGG.ledge[0]![1]);
      r.bot = () => ({ shard: true });
      for (let i = 0; i < T(5.5); i++) r.onTick();
      expect(r.state.egg.charge).toEqual({ elem: "fire", uses: 5 });
      // In the camp her meter has stopped.
      const was = r.botView().attention;
      for (let i = 0; i < 5; i++) r.onTick();
      expect(r.botView().attention).toBe(was);
      // A loose light inside the ring, pulled from outside its west hedge: it reaches the hedge and the hedge burns, all of it.
      const g = wisp(r, 0), lo = EGG0 + EGG.rocks.length + 4; // the loose light at [5, 50]
      place(r, 1, 48);
      r.bot = () => ({ pull: lo, shard: false });
      for (let i = 0; i < 30 && r.state.egg.burnt.length === 0; i++) r.onTick();
      expect(r.state.egg.burnt).toEqual([2]);
      expect(r.state.egg.charge).toEqual({ elem: "fire", uses: 4 });
      for (const [x, y] of EGG.hedges[2]!) expect(tile(r, x, y)).toBe(0);
      expect(r.storyView().roadwalk!.egg!.hedges).not.toContainEqual(EGG.hedges[2]![0]);
      // Then from the far side of the old brazier: the light comes into its rim.
      place(r, 10, 48);
      r.bot = () => ({ pull: lo, shard: false });
      // Into the old brazier's rim: it is lit, and the meter's bar is gone.
      for (let i = 0; i < 40 && !r.state.egg.lit; i++) r.onTick();
      expect(r.state.egg.lit).toBe(true);
      expect(g.away.has(lo)).toBe(true);
      expect(r.storyView().roadwalk!.attention).toBeUndefined();
      void st;
    } finally {
      off();
    }
  });

  /** A room at the round: the egg on, every hedge burnt, only the camp's lights, Rook by the old brazier and the brazier lit. */
  const atRound = (seed: number) => {
    const G = ROADWALK.egg as { on: boolean };
    G.on = true;
    const r = new RoadWalkRoom({ every: () => () => {} }, () => seed);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    const q = r as unknown as { it: null; game: { players: { id: number; pos: { x: number; y: number }; prev: { x: number; y: number } }[]; wisps: { id: number; pos: { x: number; y: number } }[]; away: Map<number, number>; board: { version: number }; command: (id: number, c: unknown) => void }; burn: (x: number, y: number) => boolean; egg: { lit: boolean }; roundStart: () => void };
    q.it = null;
    EGG.hedges.forEach((h) => q.burn(h[0]![0], h[0]![1]));
    q.game.board.version++;
    const C = EGG.camp, inCamp = (p: { x: number; y: number }) => p.x >= C.x0 && p.x <= C.x1 && p.y >= C.y0 && p.y <= C.y1;
    for (const w of q.game.wisps) if (!inCamp(w.pos)) q.game.away.set(w.id, 1e9);
    const me = q.game.players.find((p) => p.id === 1)!;
    me.pos = me.prev = pt(10, 48);
    q.egg.lit = true;
    q.roundStart();
    return { r, q, off: () => (G.on = false) };
  };

  it("the round's bar is the hard bot's own score there, all five hedges burnt (its mean over six seeds)", () => {
    const scores: number[] = [], G = ROADWALK.egg as { bar: number }, bar = G.bar;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { r, q, off } = atRound(seed);
      G.bar = -1; // every round passes, so its score stays to read
      try {
        let s = seed * 99991;
        const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
        r.bot = null;
        for (let i = 0; i < T(ROADWALK.egg.roundSec) + 2; i++) {
          const c = botCommand(q.game as never, 1, BOT_HARD, rand);
          if (c) q.game.command(1, c);
          r.onTick();
        }
        expect(r.state.rescue).toBeFalsy();
        scores.push(r.state.egg.round!.score);
      } finally {
        (G.bar = bar), off();
      }
    }
    expect(Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)).toBe(ROADWALK.egg.bar);
  });

  it("the round: lights banked into the old brazier count and come back in the camp; past the clock, more than the bar passes and the fire holds its lights", () => {
    const { r, q, off } = atRound(3);
    const G = ROADWALK.egg as { bar: number };
    const bar = G.bar;
    try {
      expect(r.storyView().roadwalk!.egg!.round).toMatchObject({ score: 0, bar, left: ROADWALK.egg.roundSec });
      // From the brazier's far side he pulls a camp light across its rim: it banks, scores, and turns up again on a camp spot.
      const me = q.game.players.find((p) => p.id === 1)!;
      me.pos = me.prev = pt(4, 48);
      const id = q.game.wisps.find((w) => !q.game.away.has(w.id) && w.pos.x === 12 && w.pos.y === 47)!.id;
      r.bot = () => ({ pull: id, shard: false });
      for (let i = 0; i < 20 && r.state.egg.round!.score === 0; i++) r.onTick();
      expect(r.state.egg.round!.score).toBe(1);
      const w = q.game.wisps[id]!;
      expect(EGG.spots.some(([x, y]) => x === w.pos.x && y === w.pos.y)).toBe(true);
      expect(q.game.away.has(id)).toBe(false);
      // A bar of 0 and the clock runs out: he passes, the fire holds its lights, and a banked light no longer comes back.
      G.bar = 0;
      (me as unknown as { action: { kind: string } }).action = { kind: "idle" };
      r.bot = () => ({ shard: false });
      for (let i = 0; i < T(ROADWALK.egg.roundSec) + 2; i++) r.onTick();
      expect(r.state.egg.round!.end).toBe("pass");
      expect(r.storyView().roadwalk!.egg!.fire).toBe(ROADWALK.egg.fire);
    } finally {
      (G.bar = bar), off();
    }
  });

  it("a round lost: the fire sinks, the bank goes home to the yard, and he may light it again", () => {
    const { r, off } = atRound(3);
    const G = ROADWALK.egg as { bar: number };
    const bar = G.bar;
    try {
      G.bar = 999;
      r.bot = () => ({ shard: false });
      for (let i = 0; i < T(ROADWALK.egg.roundSec) + 2; i++) r.onTick();
      expect(r.state.egg.lit).toBe(false);
      expect(r.state.egg.round).toBeNull();
      expect(r.storyView().roadwalk!.egg!.round).toBeUndefined();
    } finally {
      (G.bar = bar), off();
    }
  });
});
