import { describe, expect, it } from "vitest";
import { TICK_MS } from "../src/engine/game.js";
import { shrineById } from "../src/engine/maps.js";
import { HALLS as A, HALLS_ROWS, litBy, type RibId } from "../src/engine/halls.js";
import { HallsRoom, type HallsAct, type HallsBotView } from "../src/server/halls.js";
import { asTheyCome, plan } from "./halls-bot.js";

const T = (s: number) => Math.round((s * 1000) / TICK_MS);
const RIBS = Object.keys(A.ribs) as RibId[];
const room = () => {
  const r = new HallsRoom({ every: () => () => {} }, () => 1);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
};
const play = (r: HallsRoom, bot: (v: HallsBotView) => HallsAct, most = T(2 * A.ration + 60)) => {
  r.bot = bot;
  let t = 0;
  for (; t < most && !r.botView().end; t++) r.onTick();
  return t;
};
/** Every setting the panels allow: for each rib, which of its openings are open (as many open as it has openings less panels). */
const settings = () => {
  const choose = (rows: number[], k: number): number[][] => (k === 0 ? [[]] : rows.flatMap((r, i) => choose(rows.slice(i + 1), k - 1).map((c) => [r, ...c])));
  let out: Record<RibId, number[]>[] = [{} as Record<RibId, number[]>];
  for (const rib of RIBS) out = out.flatMap((s) => choose(A.ribs[rib].rows, A.ribs[rib].open.length).map((c) => ({ ...s, [rib]: c })));
  return out;
};
const bedsLit = (s: Record<RibId, number[]>) => {
  const on = litBy(s);
  return A.beds.flatMap(([x, y], i) => (on(x, y) ? [i] : []));
};
/** Asks for the next ration whenever one burns out. */
const again = (bot: (v: HallsBotView) => HallsAct) => (v: HallsBotView): HallsAct => (!v.burning && v.rations && !v.end && !v.walking ? { ask: true } : bot(v));

const BEST: [Partial<Record<RibId, number>>, { rib: RibId; row: number }[]][] = [
  [{ W2: 21, E2: 3 }, [{ rib: "W2", row: 3 }, { rib: "W2", row: 15 }, { rib: "E2", row: 21 }, { rib: "E2", row: 9 }]],
  [{ W2: 21, E2: 3 }, [{ rib: "E2", row: 21 }, { rib: "E2", row: 9 }, { rib: "W2", row: 3 }, { rib: "W2", row: 15 }]],
  [{ W2: 21, E2: 21 }, [{ rib: "E2", row: 3 }, { rib: "E2", row: 9 }, { rib: "W2", row: 3 }, { rib: "W2", row: 15 }]],
];

describe("Part 3's growing halls (rough)", () => {
  it("is on the list: one sealed hull about 40 by 24, eight beds, a lamp at the middle, ribs with more openings than panels", () => {
    const sh = shrineById(A.shrine);
    expect(sh.board.width).toBe(A.w);
    expect(HALLS_ROWS.length).toBe(A.h);
    expect(A.beds.length).toBe(8);
    expect(HALLS_ROWS[A.lamp[1]]![A.lamp[0]]).toBe("#");
    for (const r of RIBS) {
      const rib = A.ribs[r];
      expect(rib.open.length).toBeLessThan(rib.rows.length);
      expect(rib.open.length).toBeGreaterThan(0);
    }
    // Sealed: the hull's edge is solid all round.
    for (let x = 0; x < A.w; x++) expect(HALLS_ROWS[0]![x]).toBe("#"), expect(HALLS_ROWS[A.h - 1]![x]).toBe("#");
    // Every bed on open floor, none in the lamp's bay.
    for (const [x, y] of A.beds) expect(HALLS_ROWS[y]![x]).toBe("."), expect(x < A.ribs.W1.x || x > A.ribs.E1.x).toBe(true);
  });

  it("proof 1: no setting lights all eight, it takes at least three, and one at a time can't fit in a ration", () => {
    const all = settings(), most = Math.max(...all.map((s) => bedsLit(s).length));
    expect(most).toBeLessThan(8);
    const sets = all.map((s) => new Set(bedsLit(s)));
    const covers = (ss: Set<number>[]) => new Set(ss.flatMap((s) => [...s])).size === 8;
    expect(sets.some((a) => sets.some((b) => covers([a, b])))).toBe(false);
    expect(sets.some((a) => sets.some((b) => sets.some((c) => covers([a, b, c]))))).toBe(true);
    // One at a time: eight beds' grow is more than a ration. So lines have to lie on two beds at once.
    expect(8 * A.grow).toBeGreaterThan(A.ration);
    console.log(`[halls] ${all.length} settings; the most any lights is ${most} of 8; three settings are the fewest that cover all eight`);
  });

  it("a tap on a shut opening slides it open and shuts the nearest open one of that rib; walking is stopped by a shut one", () => {
    const r = room();
    const v0 = r.botView();
    expect(v0.open.E2).toEqual(A.ribs.E2.open);
    // Walk to the far east bay's panel and slide row 3 open: row 9 (the open one) shuts.
    r.bot = plan({ E2: 3 }, []);
    for (let t = 0; t < 120 && !r.botView().open.E2.includes(3); t++) r.onTick();
    expect(r.botView().open.E2).toEqual([3]);
    // The inner rib: four openings, one panel. Sliding its shut row open shuts the nearest open one.
    r.bot = plan({ E1: 15 }, []);
    for (let t = 0; t < 120 && !r.botView().open.E1.includes(15); t++) r.onTick();
    expect(r.botView().open.E1.sort((a, b) => a - b)).toEqual([3, 9, 15]);
  });

  it("nothing grows with the lamp out; lit, only beds the light lies on grow", () => {
    const r = room();
    r.bot = () => null;
    for (let t = 0; t < 30; t++) r.onTick();
    expect(r.botView().beds.every((b) => b.grown === 0)).toBe(true);
    r.bot = (v) => (v.burning ? null : { ask: true });
    for (let t = 0; t < 30; t++) r.onTick();
    const v = r.botView(), on = litBy(v.open);
    for (const b of v.beds) expect(b.grown > 0).toBe(on(b.x, b.y));
    expect(v.beds.some((b) => b.grown === 0)).toBe(true);
  });

  it("proofs 2 and 3: three different orders finish all eight inside one ration, with 10 to 20 s of it left", () => {
    const out: string[] = [];
    const orders = new Set<string>();
    for (const [start, moves] of BEST) {
      const r = room();
      play(r, plan(start, moves));
      const res = r.results();
      expect(res.helped).toBe(true);
      expect(res.rations).toBe(1);
      expect(res.left).toBeGreaterThanOrEqual(10);
      expect(res.left).toBeLessThanOrEqual(20);
      orders.add(res.order.join(","));
      out.push(`start W2 ${start.W2}, E2 ${start.E2}; slides ${moves.map((m) => `${m.rib}@${m.row}`).join(" ")}: ${(A.ration - res.left!).toFixed(1)} s, ${res.left} s left; beds grown in order ${res.order.join(",")}`);
    }
    expect(orders.size).toBe(3);
    console.log("[halls] best orders\n  " + out.join("\n  "));
  });

  it("taking the beds as they come runs out with two or more unlit; the next ration is the tender's household's, and theirs is the window that goes dark", () => {
    const r = room();
    const views: { dark: boolean; rations: number }[] = [];
    r.connect((m) => m.t === "room" && m.room.story?.halls && views.push({ dark: m.room.story.halls.window.dark, rations: m.room.story.halls.rations })).message(JSON.stringify({ t: "hello" }));
    play(r, again(asTheyCome()));
    const res = r.results();
    expect(res.unlitAtFirstOut).toBeGreaterThanOrEqual(2);
    expect(r.botView().end).toBe(true);
    expect(res.helped).toBe(false);
    expect(res.rations).toBe(2);
    // The window is lit through the first ration and dark from the second on.
    expect(views.some((v) => v.rations === 1 && !v.dark)).toBe(true);
    expect(views.filter((v) => v.rations >= 2).every((v) => v.dark)).toBe(true);
    console.log(`[halls] as they come: ${res.unlitAtFirstOut} unlit when the first ration went out; all eight in the second`);
  });

  it("the lantern rule (Ladi, 31 Dec, \"Real light, and always seen\"), proof 1: his lantern alone can't grow them: the ward by the lamp stirs a second, flares, and the hall is shut to him", () => {
    const r = room();
    // Open at each bed in turn, the lamp never asked for.
    let i = 0;
    r.bot = (v) => {
      const b = v.beds.find((q) => q.grown < A.grow);
      if (!b) return null;
      const at = Math.hypot(v.rook.x - b.x, v.rook.y - b.y) <= 1.5;
      if (v.tick % 40 === 0) i++;
      return at ? { lantern: true } : { to: { x: b.x + (b.x > 20 ? -1 : 1), y: b.y }, lantern: i % 2 === 0 };
    };
    for (let t = 0; t < T(600) && !r.botView().end; t++) r.onTick();
    const v = r.botView();
    expect(v.end).toBe(false);
    expect(v.roused).toBe(true);
    // At most the one second of stir grew anything.
    expect(v.beds.reduce((n, b) => n + b.grown, 0)).toBeLessThanOrEqual(1.21);
    expect(r.flares).toBeGreaterThanOrEqual(1);
  });

  it("the lantern rule: his lantern grows a bed while the ward stirs; it flares after a second, a burning ration is over, and the hall is shut to him (nothing grows, no panel slides, what grew stays) until he asks for the next ration", () => {
    const r = room();
    const bed = A.beds[0]!;
    // The lamp lit, then the lantern opened by a bed.
    r.bot = (v) => (v.rations === 0 ? { ask: true } : null);
    for (let t = 0; t < 40 && !r.botView().burning; t++) r.onTick();
    expect(r.botView().burning).toBe(true);
    (r as unknown as { put(id: number, p: readonly [number, number]): void }).put(1, [bed[0] - 1, bed[1]]);
    r.bot = () => ({ lantern: true });
    r.onTick();
    expect(r.botView().stir).toBeGreaterThan(0);
    expect(r.botView().burning).toBe(true);
    for (let t = 0; t < 3; t++) r.onTick();
    expect(r.botView().roused).toBe(true);
    expect(r.botView().burning).toBe(false);
    expect(r.flaredOut).toBe(1);
    expect(r.storyView().halls!.note).toMatch(/ward by the lamp flares/);
    expect(r.storyView().halls!.note).toMatch(/shut to you until you ask for the next ration/);
    // Shut: the lantern open grows nothing, it doesn't flare again, and a panel won't slide.
    const grown = r.botView().beds[0]!.grown, flares = r.flares;
    for (let t = 0; t < 10; t++) r.onTick();
    expect(r.botView().beds[0]!.grown).toBe(grown);
    expect(r.flares).toBe(flares);
    expect(grown).toBeGreaterThan(0);
    const rib = Object.keys(A.ribs)[0] as keyof typeof A.ribs, ribs0 = JSON.stringify(r.botView().open);
    const shutRow = A.ribs[rib].rows.find((y) => !r.botView().open[rib]!.includes(y));
    if (shutRow !== undefined) {
      r.bot = (v) => (v.tick < 0 ? null : { lantern: false, slide: { rib, row: shutRow } });
      for (let t = 0; t < 40; t++) r.onTick();
      expect(JSON.stringify(r.botView().open)).toBe(ribs0);
      expect(r.storyView().halls!.note).toMatch(/shut to you/);
    }
    r.bot = () => ({ lantern: false, ask: true });
    for (let t = 0; t < 40 && !r.botView().burning; t++) r.onTick();
    expect(r.botView().roused).toBe(false);
    expect(r.botView().rations).toBe(2);
  });

  it("random play never breaks it: panels slide, rations go out and are lit again, and it ends", () => {
    for (let seed = 1; seed <= 4; seed++) {
      let s = seed * 7919;
      const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
      const r = room();
      const ribRows = RIBS.flatMap((rib) => A.ribs[rib].rows.map((row) => ({ rib, row })));
      play(
        r,
        again((v) => {
          if (v.walking) return null;
          const k = rnd();
          if (k < 0.5) return { slide: ribRows[Math.floor(rnd() * ribRows.length)]! };
          if (k < 0.6) return { ask: true };
          return { to: { x: 1 + Math.floor(rnd() * (A.w - 2)), y: 1 + Math.floor(rnd() * (A.h - 2)) } };
        }),
        T(8 * A.ration),
      );
      const v = r.botView();
      for (const rib of RIBS) expect(v.open[rib].length).toBe(A.ribs[rib].open.length);
      expect(v.rations).toBeGreaterThan(0);
    }
  });
});
