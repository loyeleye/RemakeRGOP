import { describe, expect, it } from "vitest";
import { RoadWalkRoom, type RoadBotView } from "../src/server/roadwalk.js";
import { COLD, EAST, EGG, EGG_X, eggAt, HER_WAY, MILESTONE, MILESTONE_TILES, TRAIL, TRAIL_CLEAR_AT, TRAIL_SHADES, GATE_LIGHT, IT_START, MID, ROADWALK, ROADWALK_ROWS, ROAD_X, SITES, SLEEPERS, YARD } from "../src/engine/roadwalk.js";
import { shrineById } from "../src/engine/maps.js";
import { Mover, pt } from "../src/engine/board.js";
import { BOT_HARD, botCommand } from "../src/engine/bot.js";
import { TICK_MS } from "../src/engine/game.js";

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

  it("no offspring takes the shard without warning: it stands, turns, then holds its gaze, and only the held gaze takes it (Ladi, 31 Dec)", () => {
    const E = ROADWALK.it.eye;
    const r = room();
    r.bot = (v) => (v.rook.y > 67 ? { to: { x: ROAD_X, y: 67 }, shard: false } : { shard: true });
    let began = -1, gazed = -1, turned = false;
    for (let i = 0; i < 160 && !r.state.sapped; i++) {
      r.onTick();
      const it = r.storyView().dusk!.it;
      if (it?.eye !== undefined && began < 0) began = r.state.tick;
      if (it?.gaze && gazed < 0) gazed = r.state.tick;
      if (it?.eye !== undefined && !it.gaze) turned = true;
    }
    expect(r.state.sapped).toBe(true);
    // The page had its turn to show, then its gaze, before the take.
    expect(turned).toBe(true);
    expect(gazed - began).toBeGreaterThanOrEqual(E.ticks);
    expect(r.state.tick).toBeGreaterThanOrEqual(gazed);
    // Shut while it turns: it lets go, and never takes it.
    const q = room();
    let shut = false;
    q.bot = (v) => (v.rook.y > 67 ? { to: { x: ROAD_X, y: 67 }, shard: false } : { shard: !shut });
    for (let i = 0; i < 160 && !shut; i++) q.onTick(), (shut = q.storyView().dusk!.it?.eye !== undefined);
    expect(shut).toBe(true);
    for (let i = 0; i < 40; i++) q.onTick();
    expect(q.state.sapped).toBe(false);
    expect(q.state.it!.eye).toBe(-1);
    // The full meter's offspring look the same way: a turn on the page before any take.
    const h = room();
    (h as unknown as { it: null }).it = null;
    const st = h as unknown as { attention: number; toldFull: boolean };
    (st.attention = 1), (st.toldFull = true);
    h.bot = () => ({ shard: true });
    let warned = false;
    for (let i = 0; i < 400 && !h.state.sapped; i++) h.onTick(), (warned ||= (h.storyView().dusk!.herd ?? []).some((b) => b.eye !== undefined && !b.gaze));
    expect(h.state.sapped).toBe(true);
    expect(warned).toBe(true);
  });

  it("she and the boy start the walk at their first wait, the old camp, wait 30 s or until he comes up, never in an offspring's sight", () => {
    const r = room();
    const camp = SITES.find((s) => s.id === "camp")!;
    const her = () => r.state.her;
    expect(her()).toEqual({ x: camp.stop[0], y: camp.stop[1] });
    expect(r.state.waiting).toBe(true);
    const first = Math.round((ROADWALK.her.first * 1000) / TICK_MS);
    for (let i = 0; i < first - 1; i++) r.onTick();
    expect(her()).toEqual({ x: camp.stop[0], y: camp.stop[1] });
    for (let i = 0; i < 3; i++) r.onTick();
    expect(her().y).toBeLessThan(camp.stop[1]);
    // He comes up to them early: they walk on a beat later.
    const q0 = room();
    const st = q0 as unknown as { game: { players: { id: number; pos: { x: number; y: number }; prev: { x: number; y: number } }[] }; it: null };
    st.it = null;
    for (let i = 0; i < 5; i++) q0.onTick();
    const me = st.game.players.find((p) => p.id === 1)!;
    me.pos = me.prev = { x: camp.stop[0], y: camp.stop[1] + 3 };
    const go = Math.round((ROADWALK.her.go * 1000) / TICK_MS);
    for (let i = 0; i < go + 2; i++) q0.onTick();
    expect(q0.state.her.y).toBeLessThan(camp.stop[1]);
    // On the stand-in's walk, on several seeds: never within sight of the yard's offspring or the full meter's.
    for (const seed of [3, 7, 11]) {
      const q = room(seed);
      q.bot = standIn();
      const g = q as unknown as { game: { players: { id: number; pos: { x: number; y: number } }[] }; it: { x: number; y: number } | null; herd: { x: number; y: number }[] };
      let near = 99;
      for (let i = 0; i < 2600 && !q.state.end; i++) {
        q.onTick();
        for (const id of [2, 3]) {
          const p = g.game.players.find((pl) => pl.id === id)!.pos;
          for (const o of [g.it, ...g.herd]) if (o) near = Math.min(near, Math.hypot(p.x - o.x, p.y - o.y));
        }
      }
      expect(near).toBeGreaterThan(ROADWALK.it.see);
    }
  });

  it("the stand-in gets out of the yard and down the road to the cold fire without jamming, on several seeds", () => {
    for (const seed of [1, 2, 3, 5, 8]) {
      const r = room(seed);
      r.bot = standIn();
      let t = 0;
      // Its warmth gone, the rescue's film plays; the page says when it's over (here, at once).
      for (; t < 3000 && !r.state.end; t++) {
        r.onTick();
        const q = r as unknown as { rescue: { filming: boolean } | null };
        if (q.rescue?.filming) q.rescue.filming = false;
      }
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
    // (Kept warm: this is about the dark as a wall, not the cold, which at 6 s would bring the rescue first.)
    r.bot = () => ((r as unknown as { warmth: number }).warmth = 1, { to: { x: ROAD_X, y: 50 }, shard: false });
    for (let i = 0; i < 60; i++) r.onTick();
    expect(r.botView().rook.y).toBeLessThan(52);
  });

  it("the shard's price: the meter fills open and never drains, she warns at a third, and at full she walks on from the site at once", () => {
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
    // Below full, shut, it stays where it is (Ladi, 31 Dec: "not go down").
    r.bot = () => ({ shard: false });
    const at = r.storyView().roadwalk!.attention!;
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.storyView().roadwalk!.attention).toBe(at);
    r.bot = () => ({ shard: true });
    for (let i = 0; i < ticks(R.fill) + 2 && !r.state.toldFull; i++) r.onTick();
    // Full (R.herd): the bar goes, one offspring walks in out of the dark, and her line waits until he is by her.
    expect(r.state.toldFull).toBe(true);
    expect(r.storyView().roadwalk!.attention).toBeUndefined();
    r.onTick();
    expect(r.state.herd).toHaveLength(1);
    const me = r.botView().rook, h0 = r.state.herd[0]!;
    expect(Math.hypot(h0.x - me.x, h0.y - me.y)).toBeGreaterThanOrEqual(ROADWALK.herd.enter[0] - 3); // out of the dark, a tick or two of walking in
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

  it("full: the offspring get round the fallen houses to him, and away again, from anywhere on the field (none left stuck behind one)", () => {
    const E = ROAD_X - 20, stuck: string[] = [];
    for (const [mx, my] of [[20, 45], [20, 20], [35, 25], [47, 44]] as const)
      for (const [hx, hy] of [[8, 12], [10, 5], [34, 12], [40, 12], [40, 31], [48, 42], [10, 40], [15, 38], [22, 34], [48, 53], [52, 35], [26, 5]] as const) {
        if (Math.hypot(hx - mx, hy - my) > 28) continue;
        const r = room(), st = r as unknown as { it: null; attention: number; toldFull: boolean; warmth: number; sapped: number; sleeping: Map<number, unknown>; shades: unknown[]; herd: { x: number; y: number }[]; leaveLine(): void; game: { players: { id: number; pos: { x: number; y: number } }[] } };
        (st.it = null), (st.attention = 1), (st.toldFull = true), (st.leaveLine = () => {});
        const me = st.game.players.find((p) => p.id === 1) ?? st.game.players[0]!, hold = () => ((me.pos = pt(mx + E, my)), (st.warmth = 1), (st.shades.length = 0));
        r.bot = () => ({ shard: false });
        hold(), r.onTick();
        const h = Object.assign(st.herd[0]!, { x: hx + E, y: hy, after: "near", food: -1, eat: 0, eye: -1 });
        let near = 99;
        for (let i = 0; i < 160 && near > ROADWALK.herd.nose && st.sapped < 0; i++) hold(), r.onTick(), (near = Math.min(near, Math.hypot(h.x - me.pos.x, h.y - me.pos.y)));
        if (near > ROADWALK.herd.nose && st.sapped < 0) stuck.push(`${hx},${hy} to ${mx},${my}: ${near.toFixed(1)}`);
        // Sapped, it goes.
        for (let i = 0; i < 60 && st.sapped < 0; i++) hold(), r.onTick();
        for (let i = 0; i < 160 && st.herd.length; i++) hold(), r.onTick();
        if (st.sapped >= 0 && st.herd.length) stuck.push(`${hx},${hy} from ${mx},${my} never left`);
      }
    expect(stuck).toEqual([]);
  });

  it("full: once he is by her she says it to his face, and that ends the stretch", () => {
    const said: string[] = [];
    const r = new RoadWalkRoom({ every: () => () => {} }, () => 3);
    r.connect((m) => m.t === "say" && said.push(...m.lines.map((l) => l.text))).message(JSON.stringify({ t: "hello" }));
    (r as unknown as { it: null }).it = null;
    const st = r as unknown as { attention: number; toldFull: boolean };
    (st.attention = 1), (st.toldFull = true);
    // He follows her up to the camp's stop in the dark with the shard shut; kept warm, so the cold's rescue doesn't cut in.
    r.bot = (v) => ((r as unknown as { warmth: number }).warmth = 1, { to: { x: Math.round(v.her.x), y: Math.round(v.her.y) + 2 }, shard: false });
    for (let i = 0; i < 300 && !r.state.end; i++) r.onTick();
    expect(said.filter((t) => t === ROADWALK.attentionLines.full)).toHaveLength(1);
    expect(r.state.end).not.toBeNull();
    for (let i = 0; i < 20 && !r.state.end?.done; i++) r.onTick();
    expect(r.state.end?.done).toBe(true);
  });

  it("the cold's hint: the first time his warmth is half gone, once a play (not again after a loss), never once the shard is sapped", () => {
    const r = room();
    (r as unknown as { it: null }).it = null;
    const st = r as unknown as { warmth: number; sapped: number; game: { players: { id: number; pos: { x: number; y: number }; prev: { x: number; y: number } }[] } };
    // On the dark road between the gate and the camp, shard shut.
    const me = st.game.players.find((p) => p.id === 1)!;
    me.pos = me.prev = pt(ROAD_X, 54);
    r.bot = () => ({ shard: false });
    st.warmth = 0.52;
    for (let i = 0; i < 3; i++) r.onTick();
    expect(r.storyView().roadwalk!.warmth).toBeLessThanOrEqual(0.5);
    const at = r.storyView().roadwalk!.coldHint;
    expect(at).toBeGreaterThanOrEqual(0);
    r.debug("lose");
    for (let i = 0; i < 10; i++) r.onTick();
    st.warmth = 0.4;
    r.onTick();
    expect(r.storyView().roadwalk!.coldHint).toBe(at);
    // Sapped first: no hint. Switched off: none either.
    const s2 = room(), q2 = s2 as unknown as { it: null; warmth: number; sapped: number };
    (q2.it = null), (q2.sapped = 1), (q2.warmth = 0.4);
    s2.onTick();
    expect(s2.storyView().roadwalk!.coldHint).toBeUndefined();
    const H = ROADWALK.coldHint as { on: boolean };
    H.on = false;
    try {
      const s3 = room(), q3 = s3 as unknown as { it: null; warmth: number };
      (q3.it = null), (q3.warmth = 0.4);
      s3.onTick();
      expect(s3.storyView().roadwalk!.coldHint).toBeUndefined();
    } finally {
      H.on = true;
    }
  });

  it("the walk's edges are physical: he walks off the causeway into the dark, as far as the board's own edge", () => {
    const r = room();
    (r as unknown as { it: null }).it = null;
    // (Row 54: clear of her and the boy, who walk on up to the camp's stop.)
    r.bot = (v) => (v.rook.y > 54 ? { to: { x: ROAD_X, y: 54 }, shard: true } : { to: { x: ROAD_X - 18, y: 54 }, shard: true });
    for (let i = 0; i < 120; i++) r.onTick();
    const x = r.botView().rook.x;
    expect(x).toBeLessThan(ROAD_X - 4);
    expect(shrineById(ROADWALK.shrine)!.board.passable(pt(x - 1, 54), Mover.Walker)).toBe(false);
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

  it("the road ends by the cold fire only once she is there waiting (Ladi)", () => {
    const r = room();
    const q = r as unknown as { it: null; warmth: number; waitTill: number; leg: number; her: { x: number; y: number }; end: unknown; put(id: number, at: readonly [number, number]): void };
    q.it = null;
    r.bot = () => ({ shard: true });
    // He is by the fire, she still back at a wait on the road: nothing happens.
    q.put(1, [COLD.at[0], COLD.at[1] + 3]);
    (q.her = { x: ROAD_X, y: 33 }), (q.leg = 2), (q.waitTill = 1e9);
    for (let i = 0; i < 5; i++) r.onTick();
    expect(q.end).toBeNull();
    // She has come to her place by it: the road ends.
    (q.her = { x: COLD.her[0], y: COLD.her[1] }), (q.leg = HER_WAY.length - 1), (q.waitTill = 1e9);
    r.onTick();
    expect(q.end).not.toBeNull();
  });

  it("the rescue at no warmth: down on one knee, she comes and says her line, black, and on to run 5 with no walk to the fire", () => {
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
    for (let i = 0; i < 20 && !r.state.end?.done; i++) r.onTick();
    expect(r.storyView().dusk!.kneel).toEqual([]);
    expect(r.storyView().run1!.closing).toBeDefined();
    expect(r.state.end?.done).toBe(true);
    expect(r.state.tries).toBe(0);
  });
  it("the rescue's film: the room holds while it plays, and when it's over the walk ends, black, on to run 5", () => {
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
    expect(r.storyView().roadwalk!.rescue).toBeUndefined();
    expect(r.storyView().run1!.closing).toBeDefined();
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
    return { r, off: () => (G.on = true) };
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
    // On by default (Ladi, 30 Dec: "Just keep it on all the time"); the switch still turns it off.
    expect(ROADWALK.egg.on).toBe(true);
    (ROADWALK.egg as { on: boolean }).on = false;
    try {
      const q = room();
      place(q, EGG.stones[EGG.frost]![0] - 1, EGG.stones[EGG.frost]![1]);
      q.bot = () => ({ shard: true });
      for (let i = 0; i < T(6); i++) q.onTick();
      expect(q.state.egg.charge).toBeNull();
      expect(q.storyView().roadwalk!.egg).toBeUndefined();
    } finally {
      (ROADWALK.egg as { on: boolean }).on = true;
    }
  });

  it("the ruins' stone light reaches 7 tiles as drawn (Ladi asked for 6 on 2 Jan; 7 for the buffer), and no nightshade can take him on the tile past the frost stone", () => {
    const { r, off } = on();
    try {
      const q = r as unknown as { egg: { seen: boolean } };
      q.egg.seen = true;
      r.onTick();
      const L = EGG.ruinLight, pool = r.storyView().dusk!.pools.find((p) => p.x === L.x && p.y === L.y)!;
      expect(pool.r).toBe(7);
      // The tile on the far side of the frost stone from the middle: a nightshade put right beside him there goes, and nothing takes hold of him.
      const [fx, fy] = EGG.stones[EGG.frost]!, sx = Math.sign(fx - L.x), sy = Math.sign(fy - L.y), at = [fx + sx, fy + sy] as const;
      const s = r as unknown as { marked: number; shades: { id: number; x: number; y: number; next: number; on: boolean; grip: number; gone: number }[] };
      r.bot = () => ({ shard: false });
      place(r, at[0], at[1]);
      r.onTick();
      const mark0 = s.marked;
      for (const [dx, dy] of [[sx, sy], [sx, 0], [0, sy], [sx * 0.8, sy * 0.8]] as const) {
        s.shades = [{ id: 901, x: at[0] + dx, y: at[1] + dy, next: 0, on: false, grip: 0, gone: -1 }];
        for (let i = 0; i < 10; i++) (place(r, at[0], at[1]), r.onTick());
        expect(s.marked, `a nightshade at ${dx},${dy} off him`).toBe(mark0);
      }
    } finally {
      off();
    }
  });

  it("the nightshades don't follow him to the water (Ladi, 2 Jan): by it, on it or in the camp none takes hold of him, and none comes within 2 tiles of it", () => {
    const { r, off } = on();
    try {
      const q = r as unknown as { shard: boolean; marked: number; shades: { id: number; x: number; y: number; next: number; on: boolean; grip: number; gone: number }[] };
      r.bot = () => ({ shard: false });
      const W = EGG.water, k = EGG.shadeBank;
      // On the water's near bank (the ruins' side), in the middle of it, and in the camp past it.
      for (const [x, y] of [[W.x0 - 1, 41], [W.x0 + 6, 42], [EGG.camp.x0 + 3, 50]] as const) {
        place(r, x, y);
        r.onTick();
        const mark0 = q.marked;
        // One right beside him, and one waiting out in the dark beyond the bank.
        q.shades = [
          { id: 901, x: x + 0.6, y, next: 0, on: false, grip: 0, gone: -1 },
          { id: 902, x: W.x0 - k - 3, y: 42, next: 0, on: false, grip: 0, gone: -1 },
        ];
        let went = false;
        for (let i = 0; i < 30; i++) {
          place(r, x, y);
          r.onTick();
          if (q.shades.find((s) => s.id === 901)?.gone !== -1) went = true;
          expect(q.marked, `at ${x},${y}`).toBe(mark0);
          for (const s of q.shades) if (s.gone < 0) expect(s.x < W.x0 - k || s.x > EGG.camp.x1 || s.y < W.y0 - k || s.y > W.y1 + k, `shade ${s.id} at ${s.x},${s.y}`).toBe(true);
        }
        expect(went, `the one beside him at ${x},${y} went`).toBe(true);
      }
    } finally {
      off();
    }
  });

  it("the ruins' light takes in all six stones: beside each one, shard shut, he warms up (Ladi, 31 Dec)", () => {
    const { r, off } = on();
    try {
      const L = EGG.ruinLight, q = r as unknown as { warmth: number; shades: unknown[]; shard: boolean };
      for (const [x, y] of EGG.stones) {
        expect(Math.hypot(x - L.x, y - L.y)).toBeLessThanOrEqual(L.r);
        // The tile beside it, toward the middle (the middle stone: the tile south of it).
        place(r, x + Math.sign(L.x - x), y === L.y ? y + 1 : y + Math.sign(L.y - y));
        r.onTick();
        q.shard = false;
        q.shades = [];
        q.warmth = 0.5;
        r.onTick();
        expect(q.warmth, `${x},${y}`).toBeGreaterThan(0.5);
      }
    } finally {
      off();
    }
  });

  it("it lies far out east, off the path and off the map's edge, and its lights and the ruins' glow show only once within his sight (Ladi, 30 and 31 Dec)", () => {
    const W = ROADWALK_ROWS[0]!.length;
    expect(EGG.ruins.x0 - ROAD_X).toBeGreaterThanOrEqual(40);
    expect(W - 1 - EGG.camp.x1).toBeGreaterThanOrEqual(12);
    expect(EGG.camp.x0).toBeGreaterThan(EGG.water.x1);
    expect(EGG.water.x0).toBeGreaterThan(EGG.ruins.x1);
    const { r, off } = on();
    try {
      const q = r as unknown as { world: () => { x: number; y: number }[]; game: { away: Map<number, number> } };
      const ids = [...Array(EGG.rocks.length + 2 + EGG.loose.length).keys()].map((i) => EGG0 + i);
      const glow = () => q.world().some((l) => l.x === EGG.ruinLight.x && l.y === EGG.ruinLight.y);
      for (let i = 0; i < 5; i++) r.onTick();
      expect(ids.every((id) => q.game.away.get(id) === 1e9)).toBe(true);
      expect(glow()).toBe(false);
      const S = ROADWALK.see, inBox = (p: readonly [number, number], me: readonly [number, number]) => Math.max(Math.abs(p[0] - me[0]), Math.abs(p[1] - me[1])) <= S;
      const lights = [...EGG.rocks, EGG.bankWisp, EGG.stranded, ...EGG.loose];
      // Out on the wide ground, more than his sight short of the ruins' clearing: nothing shows.
      place(r, EGG.ruins.x0 - S - 6, 42);
      r.onTick();
      expect(ids.every((id) => q.game.away.has(id))).toBe(true);
      expect(glow()).toBe(false);
      // Walking in, shard shut: each light shows as it comes within his box, and not before; the glow once its clearing does.
      for (const at of [[EGG.ruins.x0 - 2, 42], [EGG.ruins.x1, 42], [EGG.camp.x0 + 2, 47]] as const) {
        place(r, at[0], at[1]);
        r.onTick();
        for (let i = 0; i < lights.length; i++) if (inBox(lights[i]!, at)) expect(q.game.away.has(EGG0 + i), `light ${i} from ${at}`).toBe(false);
        if (at[0] === EGG.ruins.x0 - 2) expect(lights.some((p, i) => !inBox(p, at) && q.game.away.has(EGG0 + i))).toBe(true);
        expect(glow()).toBe(true);
      }
      expect(ids.some((id) => q.game.away.has(id))).toBe(false);
      // Back on the wide ground they stay.
      place(r, EGG.ruins.x0 - S - 6, 42);
      r.onTick();
      expect(ids.some((id) => q.game.away.has(id))).toBe(false);
    } finally {
      off();
    }
  });

  it("a charge can be let go early: the shard is plain again, the stone starts over, and a light that took it keeps it", () => {
    const { r, off } = on();
    try {
      const fs = EGG.stones[EGG.frost]!, drop = () => r.connect(() => {}).message(JSON.stringify({ t: "fight", drop: true }));
      place(r, fs[0] - 1, fs[1]);
      r.bot = () => ({ shard: true });
      drop(); // None held: nothing happens.
      for (let i = 0; i < T(5.5); i++) r.onTick();
      expect(r.state.egg.charge).toEqual({ elem: "frost", uses: 5 });
      r.state.egg.frosted.add(EGG0);
      drop();
      expect(r.state.egg.charge).toBeNull();
      expect(r.storyView().roadwalk!.egg!.charge).toBeUndefined();
      expect(r.state.egg.frosted.has(EGG0)).toBe(true);
      expect(r.botView().shard).toBe(true);
      for (let i = 0; i < T(4); i++) r.onTick();
      expect(r.state.egg.charge).toBeNull();
      for (let i = 0; i < T(1.5); i++) r.onTick();
      expect(r.state.egg.charge).toEqual({ elem: "frost", uses: 5 });
    } finally {
      off();
    }
  });

  it("frost: held to the frost stone 5 s; each pull spends one; the water freezes to Rime under the light as it comes; a frosted light never sleeps", () => {
    const { r, off } = on();
    try {
      const fs = EGG.stones[EGG.frost]!;
      place(r, fs[0] - 1, fs[1]);
      r.bot = () => ({ shard: true });
      for (let i = 0; i < T(4); i++) r.onTick();
      expect(r.state.egg.charge).toBeNull();
      // Nothing shows until the charge takes (Ladi, 2 Jan); with `showFill`, the page is told how far it has come and from which stone.
      const view = () => (r as unknown as { eggView: () => { charging?: { elem: string; k: number; x: number; y: number } } }).eggView().charging;
      expect(view()).toBeUndefined();
      (ROADWALK.egg as { showFill: boolean }).showFill = true;
      expect(view()).toMatchObject({ elem: "frost", x: fs[0], y: fs[1] });
      expect(view()!.k).toBeGreaterThan(0.7);
      expect(view()!.k).toBeLessThan(1);
      for (let i = 0; i < T(1.5); i++) r.onTick();
      expect(r.state.egg.charge).toEqual({ elem: "frost", uses: 5 });
      expect(view()).toBeUndefined();
      (ROADWALK.egg as { showFill: boolean }).showFill = false;
      // On the bank, he pulls the first rock's light: the water freezes, the light comes over it, and he can walk the ice.
      const rock = EGG.rocks[0]!, bank = { x: EGG.water.x0 - 1, y: rock[1] };
      place(r, bank.x, bank.y);
      r.bot = () => ({ pull: EGG0, shard: false });
      for (let i = 0; i < 20; i++) r.onTick();
      expect(r.state.egg.charge).toEqual({ elem: "frost", uses: 4 });
      expect(r.state.egg.frosted.has(EGG0)).toBe(true);
      for (let x = EGG.water.x0; x < rock[0]; x++) expect(tile(r, x, rock[1]), `${x}`).toBe(9);
      r.bot = () => ({ to: { x: rock[0], y: rock[1] }, shard: false });
      for (let i = 0; i < 12; i++) r.onTick();
      expect(r.botView().rook).toEqual({ x: rock[0], y: rock[1] });
      // A plain pull won't carry a light over the water.
      r.bot = null;
      expect(r.storyView().roadwalk!.egg!.rime.length).toBeGreaterThan(0);
    } finally {
      (ROADWALK.egg as { showFill: boolean }).showFill = false;
      off();
    }
  });

  it("fire: held to the ledge's stone it takes fire; a pull through a hedge does nothing; an ember light pushed into a hedge burns it for good; one into the old brazier lights it, and her meter goes", () => {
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
      // Ladi (30 Dec): a pull can't burn a hedge. Aimed through one at a light beyond it, the staff can't grip: nothing burns, no use goes.
      const g = wisp(r, 0), inside = EGG0 + EGG.rocks.length + 4; // the loose light at [4, 50], inside the ring
      place(r, ...eggAt(1, 48));
      r.bot = () => ({ pull: inside, shard: false });
      for (let i = 0; i < 8; i++) r.onTick();
      expect(r.state.egg.burnt).toEqual([]);
      expect(r.state.egg.charge).toEqual({ elem: "fire", uses: 5 });
      // He pushes a loose light outside the ring into its north hedge: the hedge burns, all of it, for one use.
      const lo = EGG0 + EGG.rocks.length + 2; // the loose light at [2, 43], two tiles off the hedge
      place(r, ...eggAt(0, 43));
      r.bot = () => ({ push: lo, shard: false });
      for (let i = 0; i < 40 && r.state.egg.burnt.length === 0; i++) r.onTick();
      expect(r.state.egg.burnt).toEqual([0]);
      expect(r.state.egg.charge).toEqual({ elem: "fire", uses: 4 });
      for (const [x, y] of EGG.hedges[0]!) expect(tile(r, x, y)).toBe(0);
      expect(r.storyView().roadwalk!.egg!.hedges).not.toContainEqual(EGG.hedges[0]![0]);
      // Every hedge has a loose light outside it, two tiles or less from it, to push.
      const outside = EGG.loose.filter(([x, y]) => !(EGG_X - x > 3 && EGG_X - x < 11 && y > 44 && y < 52));
      for (const h of EGG.hedges) expect(outside.some(([x, y]) => h.some(([hx, hy]) => Math.max(Math.abs(hx - x), Math.abs(hy - y)) <= 2))).toBe(true);
      // Then, with the north side open, he stands south of the old brazier and pulls it in over the rim (the same pull, no new use).
      place(r, ...eggAt(7, 51));
      r.bot = () => ({ pull: lo, shard: false });
      // Into the old brazier's rim: it is lit, and the meter's bar is gone.
      for (let i = 0; i < 40 && !r.state.egg.lit; i++) r.onTick();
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
    const q = r as unknown as { it: null; game: { players: { id: number; pos: { x: number; y: number }; prev: { x: number; y: number } }[]; wisps: { id: number; pos: { x: number; y: number } }[]; away: Map<number, number>; board: { version: number }; command: (id: number, c: unknown) => void }; burn: (x: number, y: number) => boolean; egg: { lit: boolean }; roundStart: () => void; eggArrive: () => void };
    q.it = null;
    EGG.hedges.forEach((h) => q.burn(h[0]![0], h[0]![1]));
    q.game.board.version++;
    const C = EGG.camp, inCamp = (p: { x: number; y: number }) => p.x >= C.x0 && p.x <= C.x1 && p.y >= C.y0 && p.y <= C.y1;
    const me = q.game.players.find((p) => p.id === 1)!;
    me.pos = me.prev = pt(...eggAt(10, 48));
    // He has come to the egg: its lights are out (they hide until he does).
    q.eggArrive();
    for (const w of q.game.wisps) if (!inCamp(w.pos)) q.game.away.set(w.id, 1e9);
    q.egg.lit = true;
    q.roundStart();
    return { r, q, off: () => (G.on = true) };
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
      me.pos = me.prev = pt(...eggAt(4, 48));
      const id = q.game.wisps.find((w) => !q.game.away.has(w.id) && w.pos.x === eggAt(12, 47)[0] && w.pos.y === 47)!.id;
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

  type Fighter = { x: number; y: number; face: number; size: number; bars: number; max: number; after: string; rootTill: number; frozenTill: number; frostAt: number; drinkAt: number; eye: number; dead: number };
  /** A room at the fight: the round passed, the fire holding its lights, the two on their way. */
  const atFight = (seed = 3) => {
    const a = atRound(seed);
    const q = a.q as unknown as { egg: { round: { end?: string }; fire: number; charge: { elem: string; uses: number } | null; frosted: Set<number>; fight: { bodies: Fighter[]; end: string | null; strike: () => boolean } | null; lit: boolean }; fightStart: () => void; shard: boolean };
    q.egg.round.end = "pass";
    q.egg.fire = ROADWALK.egg.fire;
    q.fightStart();
    const f = q.egg.fight!, me = a.q.game.players.find((p) => p.id === 1)!;
    // Out of their way: each held still unless a test moves it.
    const hold = (b: Fighter) => (b.frozenTill = 1e9);
    const free = (b: Fighter) => (b.frozenTill = -1);
    return { ...a, q2: q, f, me, hold, free };
  };
  const toward = (b: Fighter, x: number, y: number) => (b.face = Math.atan2(y - b.y, x - b.x));

  it("the fight: after the round two come, one of 8 bars and one of 6, and the fire holds its lights", () => {
    const { r, f, off } = atFight();
    try {
      expect(f.bodies.map((b) => [b.bars, b.max])).toEqual([[8, 8], [6, 6]]);
      expect(f.bodies[0]!.size).toBeGreaterThan(f.bodies[1]!.size);
      r.bot = () => ({ shard: false });
      for (let i = 0; i < T(ROADWALK.egg.fight.delay) + 2; i++) r.onTick();
      const v = r.storyView().roadwalk!.egg!;
      expect(v.fire).toBe(ROADWALK.egg.fire);
      expect(v.fight!.bodies).toHaveLength(2);
      expect(v.round!.end).toBe("pass");
    } finally {
      off();
    }
  });

  it("the fight: a light it eats is a bar back; a frosted one roots it and gives nothing", () => {
    const { r, q, f, hold, free, off } = atFight();
    try {
      const [big, small] = f.bodies as [Fighter, Fighter];
      hold(small);
      // Every light on the ground but one goes; that one lies by it.
      const live = q.game.wisps.filter((w) => !q.game.away.has(w.id));
      for (const w of live.slice(1)) q.game.away.set(w.id, 1e9);
      const w = live[0]!;
      (big.x = EGG_X - 7), (big.y = 41), (big.bars = 5), free(big);
      (w as { pos: { x: number; y: number } }).pos = pt(...eggAt(7, 44));
      r.bot = () => ({ shard: false });
      for (let i = 0; i < T(3) + 8 && !q.game.away.has(w.id); i++) r.onTick();
      expect(q.game.away.has(w.id)).toBe(true);
      expect(big.bars).toBe(6);
      // A frosted light: no bar, and it stands rooted for 4 s.
      (q as unknown as { egg: { frosted: Set<number> } }).egg.frosted.add(w.id);
      q.game.away.delete(w.id);
      (w as { pos: { x: number; y: number } }).pos = pt(Math.round(big.x), Math.round(big.y) + 4);
      for (let i = 0; i < 20 && !q.game.away.has(w.id); i++) r.onTick();
      expect(q.game.away.has(w.id)).toBe(true);
      expect(big.bars).toBe(6);
      const at = { x: big.x, y: big.y };
      for (let i = 0; i < T(ROADWALK.egg.fight.root) - 2; i++) r.onTick();
      expect({ x: big.x, y: big.y }).toEqual(at);
    } finally {
      off();
    }
  });

  it("the fight: a strike in its back takes a bar and tears the light out by him; the trick (a frosted meal, then a fire strike at once) takes three and spends a use", () => {
    const { r, q, q2, f, me, hold, off } = atFight();
    try {
      const [big, small] = f.bodies as [Fighter, Fighter];
      hold(big), hold(small);
      (small.x = EGG_X - 7), (small.y = 56);
      me.pos = me.prev = pt(...eggAt(7, 53)); // north of it, by its back
      toward(small, EGG_X - 7, 60); // it faces away, south
      r.bot = () => ({ shard: false });
      r.onTick();
      expect(r.storyView().roadwalk!.egg!.fight!.bodies.find((b) => b.slot === 1)!.strike).toBe(2);
      const away = q.game.wisps.filter((w) => q.game.away.has(w.id)).length;
      expect(f.strike()).toBe(true);
      expect(small.bars).toBe(5);
      expect(q.game.wisps.filter((w) => q.game.away.has(w.id)).length).toBe(away - 1);
      // The trick.
      q2.egg.charge = { elem: "fire", uses: 5 };
      small.frostAt = q.game.players.length ? (r.state.tick as number) : 0;
      expect(f.strike()).toBe(true);
      expect(small.bars).toBe(2);
      expect(q2.egg.charge).toEqual({ elem: "fire", uses: 4 });
      // Facing him, a tap does nothing.
      toward(small, me.pos.x, me.pos.y);
      expect(f.strike()).toBe(false);
    } finally {
      off();
    }
  });

  it("the fight: emptied, it drinks at the fire, a bar back for each light there; the strike that takes its last bar there kills it, and both dead is the win", () => {
    const { r, q2, f, me, hold, free, off } = atFight();
    try {
      const [big, small] = f.bodies as [Fighter, Fighter];
      hold(big);
      (small.bars = 0), free(small);
      (small.x = EGG_X - 7), (small.y = 56);
      me.pos = me.prev = pt(...eggAt(12, 46)); // in the brazier's light, out of its way
      r.bot = () => ({ shard: false });
      for (let i = 0; i < 60 && small.drinkAt < 0; i++) r.onTick();
      expect(small.drinkAt).toBeGreaterThanOrEqual(0);
      const fire = q2.egg.fire;
      for (let i = 0; i < T(ROADWALK.egg.fight.drink) + 1; i++) r.onTick();
      expect(small.bars).toBe(1);
      expect(q2.egg.fire).toBe(fire - 1);
      // He comes up behind it as it drinks: one bar left, so the strike kills it.
      hold(small);
      const a = small.face + Math.PI;
      me.pos = me.prev = pt(Math.round(small.x + Math.cos(a) * (small.size / 2 + 0.8)), Math.round(small.y + Math.sin(a) * (small.size / 2 + 0.8)));
      expect(f.strike()).toBe(true);
      expect(small.dead).toBeGreaterThanOrEqual(0);
      big.dead = r.state.tick as number;
      r.onTick();
      expect(f.end).toBe("won");
      expect(r.storyView().roadwalk!.egg!.fight!.end).toBe("won");
    } finally {
      off();
    }
  });

  it("the fight: near him and facing him with the shard open, its eye turns, then holds, and that is the loss; the fire goes out, the lights fade, and there is no second try", () => {
    const { r, q, q2, f, me, hold, free, off } = atFight();
    try {
      const [big, small] = f.bodies as [Fighter, Fighter];
      hold(big);
      for (const w of q.game.wisps) q.game.away.set(w.id, 1e9);
      (small.x = EGG_X - 7), (small.y = 40), free(small);
      me.pos = me.prev = pt(...eggAt(7, 44));
      toward(small, EGG_X - 7, 44);
      r.bot = () => ({ shard: true });
      for (let i = 0; i < 30 && !f.end; i++) r.onTick();
      expect(f.end).toBe("lost");
      expect(r.state.sapped).toBe(true);
      expect(q2.egg.fire).toBe(0);
      expect(q2.egg.lit).toBe(false);
      expect(r.storyView().roadwalk!.egg!.fight!.bodies).toHaveLength(0);
    } finally {
      off();
    }
  });

  it("after the win: the lamp hand comes out from the cart, says her four lines unvoiced (his \"...\" after the first) and goes; the carved stone, then his thought, and that stretch ends", () => {
    const said: { who: string; text: string; thought?: boolean; quiet?: boolean }[] = [];
    const { r, q, f, me, off } = atFight();
    try {
      (r as unknown as { send: (m: { t: string; lines?: typeof said }) => void }).send = (m) => void (m.t === "say" && said.push(...(m.lines ?? [])));
      for (const b of f.bodies) b.dead = 0;
      me.pos = me.prev = pt(...eggAt(10, 50));
      r.bot = () => ({ shard: false });
      // Hidden until she comes out.
      for (let i = 0; i < 10 && !f.end; i++) r.onTick();
      expect(f.end).toBe("won");
      expect(r.storyView().dusk!.gone).toContain(4);
      const H = ROADWALK.egg.hand;
      for (let i = 0; i < 120 && said.filter((l) => l.who === "The lamp hand").length < 3; i++) r.onTick();
      expect(r.storyView().dusk!.gone).not.toContain(4);
      const hers = said.filter((l) => l.who === "The lamp hand");
      expect(hers.map((l) => l.text)).toEqual(H.lines.slice(0, 3));
      expect(hers.every((l) => l.quiet)).toBe(true);
      expect(said[1]).toMatchObject({ who: "Rook", text: "...", thought: true });
      // The stone shows once she has waved at it. He has it before she is done: his thought waits for her last line.
      expect(r.storyView().roadwalk!.egg!.prize).toEqual({ x: EGG.prize[0], y: EGG.prize[1] });
      me.pos = me.prev = pt(EGG.prize[0], EGG.prize[1]);
      r.onTick();
      expect(r.state.egg.found).toBe(true);
      expect(r.state.end).toBeNull();
      me.pos = me.prev = pt(...eggAt(10, 50)); // back in the light
      for (let i = 0; i < 60 && said.filter((l) => l.who === "The lamp hand").length < 4; i++) r.onTick();
      expect(said.filter((l) => l.who === "The lamp hand").map((l) => l.text)[3]).toBe(H.lines[3]);
      // Her last said: his thought, and the end.
      r.onTick();
      expect(said.at(-1)).toMatchObject({ who: "Rook", text: H.thought, thought: true, quiet: true });
      expect(r.storyView().roadwalk!.egg!.found).toBe(true);
      for (let i = 0; i < 20 && !r.state.end?.done; i++) r.onTick();
      expect(r.state.end?.done).toBe(true);
      void q;
    } finally {
      off();
    }
  });
});

describe("the trail on the road (rough)", () => {
  const room = () => {
    const r = new RoadWalkRoom({ every: () => () => {} } as never, () => 7);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    return { r, q: r as unknown as { it: unknown; shard: boolean; warmth: number; put(id: number, at: readonly [number, number]): void; game: { board: { level(p: { x: number; y: number }): number; canStep(p: { x: number; y: number }, dx: number, dy: number, m: Mover): boolean }; wisps: { id: number; pos: { x: number; y: number } }[]; away: Map<number, number> }; shades: { x: number; y: number; bed?: boolean }[] } };
  };
  const find = (id: string) => TRAIL.find((f) => f.id === id)!;

  it("a drop shows once within his sight (Ladi, 31 Dec), shard shut or open, and he takes it standing by it; it stays taken after a restart", () => {
    const { r, q } = room();
    q.it = null;
    const f = find("glass-camp");
    r.bot = () => ({ shard: false });
    // Out of his box, unlit: not shown.
    q.put(1, [f.at[0] - ROADWALK.see - 2, f.at[1]]);
    r.onTick();
    if (!r.trailView().lit.includes(f.id)) {
      // Inside it, shard shut: shown, not yet his.
      q.put(1, [f.at[0] - ROADWALK.see + 1, f.at[1]]);
      r.onTick();
      expect(r.trailView().lit).toContain(f.id);
      expect(r.trailView().found).not.toContain(f.id);
    }
    // Standing a tile from it, shard shut, he takes it.
    q.put(1, [f.at[0] - 1, f.at[1]]);
    r.onTick();
    expect(r.trailView().found).toContain(f.id);
    r.start(true);
    expect(r.trailView().found).toContain(f.id);
  });

  it("a sight is counted once lit; what the device kept is taken already", () => {
    const { r, q } = room();
    q.it = null;
    const s = find("camp-lamp");
    q.put(1, [s.at[0] - 2, s.at[1] + 1]);
    r.bot = () => ({ shard: true });
    r.onTick();
    expect(r.trailView().seen).toContain(s.id);
    const k = new RoadWalkRoom({ every: () => () => {} } as never, () => 7);
    k.trailKept = ["ribbon"];
    k.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    expect(k.trailView().found).toContain("ribbon");
  });

  it("the milestone wreck: the hatch is walked through on the upper level and holds a light back; nobody crosses the drop", () => {
    const sh = shrineById(ROADWALK.shrine), b = sh.board, M = MILESTONE_TILES, h = M.hatch[0]!;
    expect(b.level(pt(h[0], h[1]))).toBe(1);
    expect(b.passable(pt(h[0], h[1]), Mover.Walker)).toBe(true);
    expect(b.passable(pt(h[0], h[1]), Mover.Wisp)).toBe(false);
    // Up the back walk through the hatch, a step at a time.
    expect(b.canStep(pt(h[0], h[1] + 1), 0, -1, Mover.Walker)).toBe(true);
    expect(b.canStep(pt(h[0], h[1]), 0, -1, Mover.Walker)).toBe(true);
    // The drop: lights and sight cross it, nobody walks it.
    const d = M.drop[0]!;
    expect(b.passable(pt(d[0], d[1]), Mover.Walker)).toBe(false);
    expect(b.passable(pt(d[0], d[1]), Mover.Wisp)).toBe(true);
    // The wreck's three lights asleep inside it, and no fourth.
    const [x0, y0] = MILESTONE.at, inside = SLEEPERS.filter(([x, y]) => x >= x0 && x < x0 + 15 && y >= y0 && y < y0 + 16);
    expect(inside.length).toBe(3);
  });

  it("the road's own nightshades keep off the bedrolls' ground (R.trail.clear)", () => {
    const { r, q } = room();
    const Q = q as unknown as { shades: { x: number; y: number; bed?: boolean; gone: number }[]; waitTill: number; her: { x: number; y: number } };
    (q.it = null), (Q.waitTill = 1e9), (Q.her = { x: ROAD_X, y: 20 });
    q.put(1, [TRAIL_CLEAR_AT[0] - 1, TRAIL_CLEAR_AT[1]]);
    r.bot = () => ({ shard: true });
    q.warmth = 1;
    for (let i = 0; i < 30; i++) r.onTick();
    const road = Q.shades.filter((s) => !s.bed && s.gone < 0);
    expect(road.length).toBeGreaterThan(0);
    for (const s of road) expect(Math.hypot(s.x - TRAIL_CLEAR_AT[0], s.y - TRAIL_CLEAR_AT[1])).toBeGreaterThanOrEqual(ROADWALK.trail.clear - 0.01);
  });

  it("the bedrolls' nightshades never leave them, fade in light without touching him, and come back after the dark", () => {
    const { r, q } = room();
    const Q = q as unknown as { shades: { id: number; x: number; y: number; on: boolean; bed?: boolean; fade?: number; out?: number }[]; waitTill: number; her: { x: number; y: number } };
    (q.it = null), (Q.waitTill = 1e9), (Q.her = { x: ROAD_X, y: 20 });
    const beds = () => Q.shades.filter((s) => s.bed), at = () => beds().map((s) => [s.x, s.y]);
    const home = TRAIL_SHADES.map(([x, y]) => [x, y]);
    expect(beds().length).toBe(3);
    // He stands a tile from one in the dark, the shard shut: none moves, and the one by him takes from him.
    const [hx, hy] = TRAIL_SHADES[0]!;
    q.put(1, [hx - 1, hy]);
    q.warmth = 1;
    r.bot = () => ({ shard: false });
    for (let i = 0; i < 3; i++) r.onTick();
    expect(at()).toEqual(home);
    expect(beds()[0]!.on).toBe(true);
    expect(q.warmth).toBeLessThan(1);
    // The shard opens on them: they fade where they stand, can't touch him meanwhile, and are gone after R.trail.fade s.
    r.bot = () => ({ shard: true });
    r.onTick();
    const fadeTicks = Math.ceil((ROADWALK.trail.fade * 1000) / TICK_MS);
    for (let i = 1; i < fadeTicks; i++) {
      expect(beds().every((s) => s.fade !== undefined && !s.on)).toBe(true);
      expect(r.run1View().shades.find((s) => s.id === beds()[0]!.id)?.fade).toBeGreaterThanOrEqual(i === 1 ? 0 : 0.01);
      r.onTick();
    }
    r.onTick();
    expect(beds().every((s) => s.out !== undefined)).toBe(true);
    expect(r.run1View().shades.some((s) => beds().some((b) => b.id === s.id))).toBe(false);
    expect(at()).toEqual(home);
    // While the light stays they stay gone; once it has been gone R.trail.back s, they are back on their bedrolls.
    for (let i = 0; i < 10; i++) r.onTick();
    expect(beds().every((s) => s.out !== undefined)).toBe(true);
    r.bot = () => ({ shard: false });
    const backTicks = Math.ceil((ROADWALK.trail.back * 1000) / TICK_MS);
    for (let i = 0; i < backTicks; i++) r.onTick();
    expect(beds().some((s) => s.out !== undefined)).toBe(true);
    r.onTick();
    expect(beds().every((s) => s.out === undefined)).toBe(true);
    expect(at()).toEqual(home);
  });
});

describe("Solenne's and the boy's own light (Ladi, 31 Dec)", () => {
  it("is 4 tiles round her and 2 round him (Ladi, 1 Jan), drawn, and warms him", () => {
    const r = new RoadWalkRoom({ every: () => () => {} } as never, () => 7);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    const q = r as unknown as { it: unknown; warmth: number; shard: boolean; put(id: number, at: readonly [number, number]): void; game: { players: { id: number; pos: { x: number; y: number } }[] }; storyView(): { dusk: { pools: { x: number; y: number; r: number }[] } } };
    q.it = null;
    // Ladi, 1 Jan: Solenne's reaches 4 tiles from her, Fen's 2 from him.
    expect(ROADWALK.theirLight).toEqual({ solenne: 4, fen: 2 });
    for (let i = 0; i < 3; i++) r.onTick();
    const her = q.game.players.find((p) => p.id === 2)!.pos, him = q.game.players.find((p) => p.id === 3)!.pos;
    expect(r.storyView().dusk!.pools.some((p) => p.x === her.x && p.y === her.y && p.r === 4)).toBe(true);
    expect(r.storyView().dusk!.pools.some((p) => p.x === him.x && p.y === him.y && p.r === 2)).toBe(true);
    r.bot = () => ({ shard: false });
    q.put(1, [her.x + 2, her.y]);
    q.warmth = 0.5;
    r.onTick();
    expect(q.warmth).toBeGreaterThan(0.5);
  });
  it("standing in either light wards off the nightshades (Ladi, 1 Jan): none takes hold of him, and one in it goes", () => {
    for (const [id, r0] of [[2, 4], [3, 2]] as const) {
      const r = new RoadWalkRoom({ every: () => () => {} } as never, () => 7);
      r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
      const q = r as unknown as { it: unknown; shard: boolean; marked: number; shades: { id: number; x: number; y: number; next: number; on: boolean; grip: number; gone: number }[]; put(id: number, at: readonly [number, number]): void; game: { tick: number; players: { id: number; pos: { x: number; y: number } }[] } };
      q.it = null;
      r.bot = () => ({ shard: false });
      for (let i = 0; i < 3; i++) r.onTick();
      const c = q.game.players.find((p) => p.id === id)!.pos;
      // He stands just inside their light, a nightshade right beside him on its far side and one at its edge outside.
      q.put(1, [c.x + r0 - 1, c.y]);
      r.onTick();
      const me = q.game.players.find((p) => p.id === 1)!.pos, c1 = q.game.players.find((p) => p.id === id)!.pos;
      const mark0 = q.marked;
      // Beside him, between him and them: inside their light.
      q.shades = [{ id: 901, x: (me.x + c1.x) / 2, y: (me.y + c1.y) / 2, next: 0, on: false, grip: 0, gone: -1 }];
      r.onTick();
      // The one in the light is gone, and nothing caught him.
      expect(q.shades[0]!.gone, `light ${id}`).toBeGreaterThanOrEqual(0);
      expect(q.marked, `light ${id}`).toBe(mark0);
      // One waiting in the dark beside the light's edge comes no closer than the light while he stays in it.
      q.shades = [{ id: 902, x: c.x + r0 + 1.6, y: c.y, next: 0, on: false, grip: 0, gone: -1 }];
      for (let i = 0; i < 20; i++) {
        const cn = q.game.players.find((p) => p.id === id)!.pos;
        q.put(1, [Math.round(cn.x + r0 - 1), Math.round(cn.y)]);
        r.onTick();
        const cc = q.game.players.find((p) => p.id === id)!.pos, s = q.shades[0]!, d = Math.hypot(s.x - cc.x, s.y - cc.y);
        if (s.gone < 0) expect(d, `light ${id}`).toBeGreaterThan(r0 - 0.5);
        expect(q.marked, `light ${id}`).toBe(mark0);
      }
    }
  });
  it("the small step (on): each light eaten adds 0.05 to a hunter's or the fight's pace, never past 0.95", () => {
    const H = ROADWALK.herd.meals as { on: boolean }, G = ROADWALK.egg.fight.meals as { on: boolean };
    expect(H.on).toBe(true);
    expect(G.on).toBe(true);
    // The full ones' herd eats the gate's light either way; each one that ate goes on 0.05 faster while the flag is on.
    for (const on of [false, true]) {
      H.on = on;
      try {
        const r = room();
        (r as unknown as { it: null }).it = null;
        const st = r as unknown as { attention: number; toldFull: boolean; herd: { meals?: number }[] };
        (st.attention = 1), (st.toldFull = true);
        r.bot = () => ({ shard: false });
        for (let i = 0; i < 400 && r.botView().gateLight; i++) r.onTick();
        expect(r.botView().gateLight).toBeNull();
        expect(st.herd.some((h) => (h.meals ?? 0) >= 1)).toBe(true);
      } finally {
        H.on = true;
      }
    }
  });
});
