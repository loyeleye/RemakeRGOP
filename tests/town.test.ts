// Part 3's town, the streets that join it (server/town.ts; the gameplay thread's town-streets-build-brief.md). The proofs the
// brief asks for, with the stand-in (tests/town-bot.ts): what can be reached on foot and how long it takes, the shortest way
// through, everything done with and without the cart, the gate, what the town hands the night, and the size of it all.
import { describe, expect, it, vi } from "vitest";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { COVERED, TOWN, TOWN_PLACES, cityRoute, crossDay, newTown, readTown, streetDay, tally, type TownPlace, type TownState, type XY } from "../src/engine/town.js";
import { PLACES, startsFull, type PlaceId } from "../src/engine/crossing.js";
import { inDoorway } from "../src/engine/street-night.js";
import { LOWGROUNDS_FRAME } from "../src/engine/lowgrounds.js";
import { shrineById } from "../src/engine/maps.js";
import { windowId } from "../src/engine/lowgrounds.js";
import { TownRoom } from "../src/server/town.js";
import { CrossingRoom } from "../src/server/crossing.js";
import { StreetNightRoom } from "../src/server/street-night.js";
import { PickersRoom } from "../src/server/pickers.js";
import { HuntersRoom } from "../src/server/hunters.js";
import { EdgeRoom } from "../src/server/edge.js";
import { HallsRoom } from "../src/server/halls.js";
import { FallenRoom } from "../src/server/fallen.js";
import { BazaarRoom } from "../src/server/bazaar.js";
import { BeaconRoom } from "../src/server/beacon.js";
import { ride, secsOf, stillClock, townRoom, walk } from "./town-bot.js";

// The whole-town proofs walk the full city many times over: minutes, not the default 5 s.
vi.setConfig({ testTimeout: 300_000 });

const mins = (s: number) => `${(s / 60).toFixed(1)} min`;
const log = (...a: unknown[]) => console.log("[town]", ...a);

/** As the page does when he comes back out of a place: a new town room with the same save, standing at the threshold. */
function backFrom(prev: TownRoom, place: TownPlace, edit?: (s: TownState) => void) {
  const state = structuredClone(prev.state);
  edit?.(state);
  return townRoom((r) => ((r.state = state), (r.back = { place }))).r;
}
/** Walks to a place's threshold until it takes him in; returns the ticks. */
const into = (r: TownRoom, p: TownPlace) => walk(r, TOWN.thresholds[p], (q) => q.townView().enter === p);

describe("Part 3's town: the streets (rough)", () => {
  it("proof 1: every threshold, every cart stop and the gate can be reached on foot from the Fixer's row", () => {
    const out: string[] = [];
    for (const p of TOWN_PLACES) {
      const { r } = townRoom();
      const t = into(r, p);
      expect(t, p).toBeGreaterThan(0);
      out.push(`${p} ${secsOf(r, t).toFixed(0)} s`);
    }
    TOWN.stops.forEach((s, i) => {
      const { r } = townRoom();
      const t = walk(r, s, (q) => q.state.stops[i]!);
      expect(t, `stop ${i + 1}`).toBeGreaterThanOrEqual(0);
      out.push(`stop ${i + 1} ${secsOf(r, t).toFixed(0)} s`);
    });
    const { r, lines } = townRoom();
    const t = walk(r, TOWN.gate, (q) => !!q.state.told.guard);
    expect(t).toBeGreaterThan(0);
    expect(lines.some((l) => l.includes("stays shut while the beacon burns low"))).toBe(true);
    out.push(`the gate ${secsOf(r, t).toFixed(0)} s`);
    log("on foot from the Fixer's door:", out.join(", "));
  });

  it("a threshold takes him in once; back out he stands at it, and it takes him again only after he has stepped off", () => {
    const { r } = townRoom();
    into(r, "bazaar");
    expect(r.townView().enter).toBe("bazaar");
    expect(r.state.seen).toContain("bazaar");
    // Nothing moves while the page takes him in.
    const at = r.city();
    for (let i = 0; i < 5; i++) r.onTick();
    expect(r.city()).toEqual(at);
    const b = backFrom(r, "bazaar");
    expect(Math.hypot(b.city().x - TOWN.thresholds.bazaar[0], b.city().y - TOWN.thresholds.bazaar[1])).toBeLessThanOrEqual(TOWN.stepIn);
    for (let i = 0; i < 5; i++) b.onTick();
    expect(b.townView().enter).toBeNull();
    const [x, y] = TOWN.thresholds.bazaar;
    walk(b, [x - 6, y], (q) => Math.hypot(q.city().x - x, q.city().y - y) >= TOWN.stepOff + 1);
    expect(into(b, "bazaar")).toBeGreaterThan(0);
  });

  it("the cart: a stop opens once reached on foot, a ride runs only between open stops with a short fade, and none runs to the beacon", () => {
    const { r } = townRoom();
    expect(r.state.stops.every((s) => !s)).toBe(true);
    walk(r, TOWN.stops[0]!, (q) => q.state.stops[0]!);
    expect(r.ride(6)).toBe(false);
    walk(r, TOWN.stops[6]!, (q) => q.state.stops[6]!);
    const t = ride(r, 0);
    expect(t).toBeGreaterThan(0);
    expect(secsOf(r, t)).toBeLessThan(2);
    expect(r.atStop()).toBe(0);
    const near = Math.min(...TOWN.stops.map(([x, y]) => Math.hypot(x - TOWN.thresholds.beacon[0], y - TOWN.thresholds.beacon[1])));
    expect(near).toBeGreaterThan(100);
  });

  it("the map: a place is on it once he has stood at its threshold or been told of it", () => {
    const { r } = townRoom();
    expect(r.townView().places.filter((p) => p.seen)).toHaveLength(0);
    walk(r, TOWN.watchman, (q) => !!q.state.told.watchman);
    expect(r.townView().places.find((p) => p.place === "beacon")!.seen).toBe(true);
    const heard = townRoom((q) => (q.state.purse.heard = ["fallen", "halls"])).r;
    expect(heard.townView().places.filter((p) => p.seen).map((p) => p.place).sort()).toEqual(["fallen", "halls"]);
  });

  it("the Fixer's row: who stands there for each place helped, Fen and his mother among them, never the hunters' leader", () => {
    const none = townRoom().r;
    expect(none.rook() && none.state && none.townView().tally).toBe(0);
    const names = (s: Partial<Record<PlaceId, boolean>>) => {
      const r = townRoom((q) => Object.assign(q.state.helped, s)).r;
      return (r as unknown as { game: { players: { name: string }[] } }).game.players.map((p) => p.name);
    };
    expect(names({})).not.toContain("Fen");
    expect(names({ pickers: true })).toEqual(expect.arrayContaining(["Fen", "Fen's mother"]));
    const h = names({ hunters: true });
    expect(h).toContain("The leader's wife");
    expect(h.some((n) => /leader$/i.test(n))).toBe(false);
    const staff = ["Rook", "The Fixer", "The gate's guard", "The old watchman"];
    expect(names(Object.fromEntries(PLACES.map((p) => [p, true]))).filter((n) => !staff.includes(n))).toHaveLength(2 + 3 + 1 + 1 + 1);
  });

  it("asking the Fixer about the hunters is the player's choice, offered only with their people on his row", () => {
    const plain = townRoom().r;
    for (let i = 0; i < 6; i++) plain.onTick();
    expect(plain.townView().ask).toBeUndefined();
    const { r, lines } = townRoom((q) => (q.state.helped.hunters = true));
    walk(r, TOWN.fixer, (q) => !!q.townView().ask);
    expect(r.townView().ask!.text).toMatch(/hunters/);
    r.bot = () => ({ answer: false });
    r.onTick();
    r.bot = null;
    expect(r.state.told.fixer).toBeUndefined();
    for (let i = 0; i < 5; i++) r.onTick();
    expect(r.townView().ask).toBeUndefined();
    walk(r, [TOWN.fixer[0] + 8, TOWN.fixer[1]]);
    walk(r, TOWN.fixer, (q) => !!q.townView().ask);
    r.bot = () => ({ answer: true });
    r.onTick();
    expect(r.state.told.fixer).toBe(true);
    expect(lines.some((l) => l.includes("truth about what was done to the hunters"))).toBe(true);
  });

  it("proof 4: the gate won't open with the beacon low; open, it asks; \"not yet\" stays in the town; through it, nothing in the town comes back", () => {
    for (const level of [null, "low"] as const) {
      const { r } = townRoom((q) => (q.state.beacon = level ? { level, posts: [] } : null));
      walk(r, TOWN.gate, (q) => !!q.state.told.guard);
      for (let i = 0; i < 20; i++) r.onTick();
      expect(r.townView().ask).toBeUndefined();
      expect(r.phase).toBe("town");
    }
    const { r } = townRoom((q) => (q.state.beacon = { level: "steady", posts: [true, true, false, false, false, false] }));
    walk(r, TOWN.gate, (q) => !!q.townView().ask);
    expect(r.townView().ask!.text).toMatch(/no coming back/);
    r.bot = () => ({ answer: false });
    r.onTick();
    r.bot = null;
    for (let i = 0; i < 10; i++) r.onTick();
    expect(r.phase).toBe("town");
    expect(r.townView().ask).toBeUndefined();
    walk(r, [TOWN.gate[0], TOWN.gate[1] + 8]);
    walk(r, TOWN.gate, (q) => !!q.townView().ask);
    r.bot = () => ({ answer: true });
    r.onTick();
    r.bot = null;
    expect(r.phase).toBe("paid");
    let t = 0;
    for (; t < 400 && r.phase !== "done"; t++) r.onTick();
    expect(r.phase).toBe("done");
    expect(r.state.gate).toBe(true);
    // After it: a town room is done at once, with nowhere to go.
    const after = townRoom((q) => (q.state = structuredClone(r.state))).r;
    expect(after.phase).toBe("done");
    walk(after, TOWN.thresholds.bazaar, (q) => q.townView().enter !== null, 50);
    expect(after.townView().enter).toBeNull();
  });

  it("Solenne is paid at the gate: with Fen on the row he thanks her if Rook goes to her, else a look; without Fen, nothing is said", () => {
    const go = (fen: boolean, talk: boolean) => {
      const { r, lines } = townRoom((q) => ((q.state.beacon = { level: "high", posts: [] }), (q.state.helped.pickers = fen)));
      walk(r, TOWN.gate, (q) => !!q.townView().ask);
      r.bot = () => ({ answer: true });
      r.onTick();
      r.bot = null;
      if (talk) walk(r, TOWN.solenne, (q) => q.phase !== "paid" || Math.hypot(q.city().x - TOWN.solenne[0], q.city().y - TOWN.solenne[1]) <= TOWN.talkReach, 30);
      for (let t = 0; t < 400 && r.phase !== "done"; t++) r.onTick();
      return lines;
    };
    expect(go(true, true)).toContain("A boy called Fen said to thank you.");
    const looked = go(true, false);
    expect(looked).not.toContain("A boy called Fen said to thank you.");
    expect(looked).toContain("...");
    const none = go(false, true);
    expect(none).not.toContain("A boy called Fen said to thank you.");
    expect(none).not.toContain("...");
  });

  it("proof 2: the shortest way through: the sale, the beacon, the gate", () => {
    const { r } = townRoom();
    const toBeacon = into(r, "beacon");
    const b = backFrom(r, "beacon", (s) => (s.beacon = { level: "steady", posts: [true, true, true, true, true, true] }));
    const toGate = walk(b, TOWN.gate, (q) => !!q.townView().ask);
    b.bot = () => ({ answer: true });
    b.onTick();
    b.bot = null;
    let paid = 0, led = 0;
    for (; paid < 100 && b.phase === "paid"; paid++) b.onTick();
    for (; led < 400 && b.phase === "led"; led++) b.onTick();
    expect(b.phase).toBe("done");
    const streets = secsOf(r, toBeacon) + secsOf(b, toGate);
    const after = (paid * (600 / TOWN.pace) + led * COVERED.beat) / 1000;
    expect(after).toBeGreaterThan(45);
    expect(after).toBeLessThan(80);
    log(`shortest way: to the beacon ${secsOf(r, toBeacon).toFixed(0)} s, back to the gate ${secsOf(b, toGate).toFixed(0)} s (${mins(streets)} on the streets), then Solenne and the covered way ${after.toFixed(0)} s`);
  });

  it("proof 3: everything done, all seven places and then the gate: on foot, and with the cart", () => {
    const run = (cart: boolean) => {
      let { r } = townRoom();
      let ticks = 0, rides = 0;
      const left = [...TOWN_PLACES];
      const len = (a: XY, b: XY) => (cityRoute(a, b)?.length ?? 1e9) - 1;
      const here = (): XY => [r.city().x, r.city().y];
      const byCart = (goal: XY) => {
          // Ride if walking to an open stop, the fade and walking on from the open stop nearest the place is shorter.
          const open = TOWN.stops.map((s, i) => ({ s, i })).filter(({ i }) => r.state.stops[i]);
          let best: { from: number; to: number; cost: number } | null = null;
          for (const a of open) for (const z of open) {
            if (a.i === z.i) continue;
            const cost = len(here(), a.s) + 4 + len(z.s, goal);
            if (!best || cost < best.cost) best = { from: a.i, to: z.i, cost };
          }
          if (best && best.cost < len(here(), goal) - 10) {
            ticks += walk(r, TOWN.stops[best.from]!, (q) => q.atStop() === best!.from);
            const t = ride(r, best.to);
            if (t > 0) (ticks += t), rides++;
          }
      };
      while (left.length) {
        // The nearest place on foot next.
        left.sort((a, b) => len(here(), TOWN.thresholds[a]) - len(here(), TOWN.thresholds[b]));
        const p = left.shift()!, goal = TOWN.thresholds[p];
        if (cart) byCart(goal);
        const t = into(r, p);
        expect(t, p).toBeGreaterThan(0);
        ticks += t;
        r = backFrom(r, p, (s) => (p === "beacon" ? (s.beacon = { level: "high", posts: [true, true, true, true, true, true] }) : p !== "bazaar" && (s.helped[p as PlaceId] = true)));
        if (cart) {
          // A player using the cart opens the stop at the place's end of its street on the way out, if it is close.
          const stop = TOWN.stops.map((s, i) => ({ s, i, d: len(here(), s) })).filter(({ i }) => !r.state.stops[i]).sort((a, b) => a.d - b.d)[0];
          if (stop && stop.d <= 140) ticks += walk(r, stop.s, (q) => q.state.stops[stop.i]!);
        }
      }
      if (cart) byCart(TOWN.gate);
      ticks += walk(r, TOWN.gate, (q) => !!q.townView().ask);
      expect(r.townView().ask).toBeDefined();
      expect(tally(r.state)).toBe(5);
      return { secs: secsOf(r, ticks), rides, open: r.state.stops.filter(Boolean).length };
    };
    const foot = run(false), cart = run(true);
    expect(cart.rides).toBeGreaterThan(0);
    log(`everything on the streets: on foot ${mins(foot.secs)} (${foot.open} stops opened on the way); with the cart ${mins(cart.secs)}, ${cart.rides} rides, ${cart.open} stops opened`);
  });

  it("what the town hands the night: the tally's door-lights, the edge watch's, the hunters' draw-off, the fire and posts, and the two doors before the street fight", () => {
    const s = newTown();
    expect(startsFull(crossDay(s)).filter(Boolean)).toHaveLength(0);
    s.helped.pickers = true;
    expect(startsFull(crossDay(s)).filter(Boolean)).toHaveLength(1);
    s.helped.edge = true;
    s.helped.hunters = true;
    // Three helped: two on the row, and the edge watch's three.
    expect(startsFull(crossDay(s)).filter(Boolean)).toHaveLength(2 + 3);
    s.helped.halls = s.helped.fallen = true;
    expect(startsFull(crossDay(s)).filter(Boolean)).toHaveLength(3 + 3);
    s.beacon = { level: "high", posts: [true, false, true, true, true, true] };
    expect(crossDay(s)).toMatchObject({ fire: "high", posts: [true, false], helped: { hunters: true } });
    expect(inDoorway(streetDay(s, 8))).toBe(4);
    // The night's rooms read it before he connects.
    const cr = new CrossingRoom(stillClock, () => 3);
    cr.preset(crossDay(s));
    cr.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    expect((cr as unknown as { day: { helped: Record<string, boolean>; fire: string } }).day).toMatchObject({ fire: "high", helped: { hunters: true, edge: true } });
    const sn = new StreetNightRoom(stillClock, () => 3);
    sn.preset({ hunters: true, edge: true });
    sn.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    expect((sn as unknown as { day: { hunters: boolean; edge: boolean } }).day).toMatchObject({ hunters: true, edge: true });
    // An old or partial save reads back whole.
    expect(readTown({ helped: { edge: true } }).helped).toEqual({ pickers: false, hunters: false, fallen: false, edge: true, halls: false });
  });

  it("each of the six places and the beacon starts again from the top if he leaves part-way and comes back", () => {
    const rooms: [string, () => { connect: TownRoom["connect"]; onTick(): void; botView(): unknown }][] = [
      ["pickers", () => new PickersRoom(stillClock, () => 5)],
      ["hunters", () => new HuntersRoom(stillClock, () => 5)],
      ["edge", () => new EdgeRoom(stillClock, () => 5)],
      ["halls", () => new HallsRoom(stillClock, () => 5)],
      ["fallen", () => new FallenRoom(stillClock, () => 5)],
      ["bazaar", () => new BazaarRoom(stillClock, () => 5)],
      ["beacon", () => new BeaconRoom(stillClock, () => 5)],
    ];
    for (const [name, make] of rooms) {
      const first = make(), link = first.connect(() => {});
      link.message(JSON.stringify({ t: "hello" }));
      const fresh = JSON.stringify(first.botView());
      for (let i = 0; i < 60; i++) first.onTick();
      expect(JSON.stringify(first.botView()), name).not.toBe(fresh);
      link.close();
      const again = make();
      again.connect(() => {}).message(JSON.stringify({ t: "hello" }));
      expect(JSON.stringify(again.botView()), name).toBe(fresh);
    }
  });

  it("proof 5: how big it is to hold and load, and how long a step through a threshold takes", () => {
    const src = readFileSync("src/engine/lowgrounds-data.ts");
    const [w, h] = LOWGROUNDS_FRAME.size;
    let t0 = performance.now();
    shrineById(windowId(64, 0, true));
    const win = performance.now() - t0;
    t0 = performance.now();
    cityRoute(TOWN.start, TOWN.thresholds.hunters);
    const route = performance.now() - t0;
    const steps: string[] = [];
    for (const [name, make] of [["pickers", () => new PickersRoom()], ["fallen", () => new FallenRoom()], ["bazaar", () => new BazaarRoom()], ["beacon", () => new BeaconRoom()]] as const) {
      t0 = performance.now();
      const r = make();
      r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
      steps.push(`${name} ${(performance.now() - t0).toFixed(0)} ms`);
      r.connect(() => {}).close();
    }
    const back = performance.now();
    const { r } = townRoom((q) => (q.back = { place: "hunters" }));
    const backMs = performance.now() - back;
    expect(win).toBeLessThan(1000);
    log(`the city: ${w} by ${h} tiles, ${(src.length / 1024).toFixed(0)} KB as data (${(gzipSync(src).length / 1024).toFixed(0)} KB zipped), ${((w * h) / 1024 / 1024).toFixed(1)} MB as a grid in memory; a 256-tile window builds in ${win.toFixed(0)} ms; the shortest way across the town takes ${route.toFixed(0)} ms to find; into a place: ${steps.join(", ")}; back out onto the street ${backMs.toFixed(0)} ms (window ${r.buildMs} ms)`);
  });
});
