import { panelTicks } from "../src/engine/panels.js";
import { readFileSync, readdirSync } from "node:fs";
import { HEAVY } from "../src/engine/heavy.js";
import { describe, expect, it } from "vitest";
import { Mover, Tile } from "../src/engine/board.js";
import { CITY, CITY_MAP, CITY_PLACE, CITY_ROWS, RUN7, SHARD_DIMS, cityAt, cityBoard, cityChar, cityTile, cityXY, pathAt, pathLength, type CityRun, type XY } from "../src/engine/city.js";
import { shrineById } from "../src/engine/maps.js";
import { ROOK_ID, Run7Room, pullEnd, replayRun7, walkField, type Run7Recording } from "../src/server/city.js";
import { CITY_VIEW, cityBell, cityCam, cityDusk, cityZoom } from "../src/client/city-run.js";
import { PART2 } from "../src/client/part2.js";
import { RUN8 } from "../src/engine/city8.js";
import { RUN9 } from "../src/engine/city9.js";

const P = CITY_PLACE, P7 = P.run7;
const board = () => shrineById(CITY.shrine).board;
const walk = (xy: XY, b = board()) => b.passable(cityTile(xy), Mover.Walker);

/** These tests play with a shard that does not run down: they test the porter, the pulls, the run's end, the nightshades' places and the recording, as they did before the shard ran down. The run at Ladi's 8 and 10 seconds has its own test. */
function slowShard<T>(fn: () => T): T {
  const S = RUN7.shard as { fill?: typeof RUN7.shard.fill }, was = S.fill, near = RUN7.heavy.near;
  delete S.fill;
  // And with no heavy lights, which have their own test.
  RUN7.heavy.near = 0;
  try {
    return fn();
  } finally {
    S.fill = was;
    RUN7.heavy.near = near;
  }
}
function room(seed = 1) {
  const r = new Run7Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  return r;
}
/** Tick until `until` (at most `max` ticks); how many it took. */
function run(r: Run7Room, until: () => boolean, max = 2000) {
  let n = 0;
  while (n < max && !until()) (r.onTick(), n++);
  return n;
}

describe("the wreck city's board (Part 2, runs 7 to 9)", () => {
  it("is the maps thread's 93 by 67, x -46 to 46 and y -52 to 14, one shrine with no brazier at its middle", () => {
    const sh = shrineById(CITY.shrine), b = sh.board;
    expect(sh.id).toBe("city");
    expect([b.width, b.height]).toEqual([93, 67]);
    expect([CITY.x1 - CITY.x0 + 1, CITY.y1 - CITY.y0 + 1]).toEqual([93, 67]);
    expect(CITY_MAP.every((row) => row.length === 93)).toBe(true);
    expect(sh.noHearth).toBe(true);
    // The Fixer's door is the city's (2, -3); the board's middle is inside a building, so nothing banks.
    expect(cityTile([2, -3])).toEqual({ x: 48, y: 49 });
    for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (b.inBankZone({ x, y })) expect(b.tile({ x, y }), `${x},${y}`).toBe(Tile.Wall);
  });

  it("every letter of the rows is the tile the legend says", () => {
    const b = board(), want: Record<string, Tile> = { ".": Tile.Floor, ":": Tile.Floor, w: Tile.Floor, "~": Tile.Water, "@": Tile.Well, B: Tile.Brazier };
    const count: Record<string, number> = {};
    CITY_MAP.forEach((row, y) => [...row].forEach((ch, x) => {
      count[ch] = (count[ch] ?? 0) + 1;
      expect(b.tile({ x, y }), `${ch} at ${cityXY({ x, y })}`).toBe(want[ch] ?? Tile.Wall);
    }));
    // The maps thread's counts.
    // One door more than the maps thread drew (and one building tile fewer): the porter's, at [11, -3] on the Fixer's street (engine/street.ts).
    // And the lane south off the west of the Fixer's street, which no run uses, is 7 wide for the third night's ball game (Ladi, 9 Dec: "I'd rather have either of these streets widened", "Pick one of them that doesn't have a story use"): 36 building tiles are street, x -29 and x -25 to -23, y 3 to 14; and one lamp post more on its east wall at [-22, 8] (engine/street.ts).
    expect(cityChar(-22, 8)).toBe("P");
    expect(count).toEqual({ H: 4036, ".": 1055, "#": 564, ":": 303, W: 176, w: 39, d: 16, B: 9, G: 8, L: 6, P: 7, "@": 5, "~": 3, K: 2, n: 1, T: 1 });
    // No letter of the engine's rows is one of its props: the city draws itself.
    expect(new Set(CITY_ROWS.join(""))).toEqual(new Set([".", "#", "~", "@", "B"]));
    expect(shrineById(CITY.shrine).props ?? []).toEqual([]);
  });

  it("every place in the maps thread's data is on the tile it should be", () => {
    const at = (xy: XY) => cityChar(xy[0], xy[1]);
    // Doors: a door in a building face, its keeper's tile on the street.
    const doors = [...Object.values(P.doors), ...P.fixersPeople, ...P.shops, ...P.run8.idleDoors];
    expect(doors.length).toBe(4 + 3 + 6 + 2);
    for (const d of doors) {
      expect(at(d.door), `door ${d.door}`).toBe("d");
      expect(walk(d.stand), `stand ${d.stand}`).toBe(true);
      expect(Math.abs(d.door[0] - d.stand[0]) + Math.abs(d.door[1] - d.stand[1])).toBe(1);
    }
    expect(P.doors.fixer.door).toEqual([2, -3]);
    // The arrival.
    for (const xy of [...P.arrival.path, P.arrival.fixerMeets, P.arrival.rookStops, P.arrival.solenneStops, P.arrival.fenStops, ...P.arrival.fenRuns, P.arrival.wideFrom]) expect(walk(xy), `arrival ${xy}`).toBe(true);
    // Run 7: six street lamps, fourteen spots in seven alleys, the gate and its two lamps, the start and the end.
    expect(P7.lamps.map(at).join("")).toBe("PPPPPP");
    expect(P7.wisps.map(at).join("")).toBe("w".repeat(14));
    expect(P7.alleys.length).toBe(7);
    P7.alleys.forEach(([x0, y0, x1, y1], i) => {
      const inside = P7.wisps.filter(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
      expect(inside.length, `alley ${i}`).toBe(2);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) expect(":wP").toContain(cityChar(x, y));
    });
    const [gx0, gy0, gx1, gy1] = P7.gate;
    for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) expect(cityChar(x, y)).toBe("G");
    expect(P7.gateLamps.map(at).join("")).toBe("KK");
    for (const xy of [P7.start.rook, P7.start.porter, P7.start.cart, P7.end.cartAt, P7.end.rookHeld, P7.end.cutTo]) expect(walk(xy), `run 7 ${xy}`).toBe(true);
    expect(P7.cart[0]).toEqual(P7.start.cart);
    expect(P7.cart.at(-1)).toEqual(P7.end.cartAt);
    // Run 8: six lamps on the line, fifteen spots, six ways in for thieves, the end at Zohra's.
    expect(P.run8.lamps.map(at).join("")).toBe("LLLLLL");
    expect(P.run8.wisps.map(at).join("")).toBe("w".repeat(15));
    expect(P.run8.thievesEnter.map(at).join("")).toBe("::::::");
    for (const [x0, y0, x1, y1] of P.run8.alleys) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) expect(":w").toContain(cityChar(x, y));
    for (const xy of [P.run8.start.rook, P.run8.end.rook, P.run8.end.zohra]) expect(walk(xy), `run 8 ${xy}`).toBe(true);
    expect(at(P.run8.end.niece)).toBe("n");
    // Run 9: the brazier, the bell tower, three routes, five barricades (the well tile), ten lights behind them.
    const br = P.run9.brazier;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) expect(cityChar(br[0] + dx, br[1] + dy)).toBe("B");
    expect(at(P.run9.bellTower)).toBe("T");
    expect(walk(P.run9.start.rook)).toBe(true);
    for (const route of Object.values(P.run9.routes)) for (const xy of route) expect(walk(xy), `route ${xy}`).toBe(true);
    expect(Object.keys(P.run9.bars).length).toBe(5);
    for (const bar of Object.values(P.run9.bars)) {
      expect(at(bar.barricade)).toBe("@");
      expect(walk(bar.from)).toBe(true);
      expect(board().passable(cityTile(bar.barricade), Mover.Walker)).toBe(false);
      expect(board().passable(cityTile(bar.barricade), Mover.Wisp)).toBe(true);
    }
    expect(P.run9.lights.length).toBe(10);
    for (const l of P.run9.lights) {
      expect(at(l.at)).toBe("w");
      expect(P.run9.bars[l.alley]!.from).toEqual(l.stand);
      expect(Math.abs(l.at[0] - l.stand[0]) + Math.abs(l.at[1] - l.stand[1])).toBe(l.depth);
    }
    // Every wisp spot on the board belongs to one run, and no run shares one.
    const spots = [...P7.wisps, ...P.run8.wisps, ...P.run9.lights.map((l) => l.at)].map((xy) => xy.join(","));
    expect(new Set(spots).size).toBe(39);
  });

  it("the cart's line is 51.5 tiles of open lane from the Fixer's door to the gate, and brushes one lamp post", () => {
    expect(pathLength(P7.cart)).toBe(P7.cartPathLength);
    expect(pathAt(P7.cart, 0)).toEqual([4.5, -3]);
    expect(pathAt(P7.cart, 51.5)).toEqual([4.5, -42.5]);
    expect(pathAt(P7.cart, 13.5 + 3)).toEqual([7.5, -16.5]);
    const b = board(), solid = new Set<string>();
    for (let s = 0; s <= 51.5; s += 0.25) {
      const [x, y] = pathAt(P7.cart, s);
      // The line runs between two tiles (x.5 or y.5): the tiles either side of it.
      const tiles = [[Math.floor(x), Math.floor(y)], [Math.ceil(x), Math.floor(y)], [Math.floor(x), Math.ceil(y)], [Math.ceil(x), Math.ceil(y)]] as XY[];
      expect(tiles.some((t) => walk(t, b)), `at ${s}`).toBe(true);
      for (const t of tiles) if (!walk(t, b)) solid.add(t.join(","));
    }
    // The lamp post at (7, -17) stands with its tile's edge on the line: the cart goes by it, it is not tile-bound.
    expect([...solid]).toEqual(["7,-17"]);
    // The lane is 4 wide all the way: two open tiles each side of the line on its straight legs.
    for (const y of [-5, -12, -38]) for (const x of [3, 4, 5, 6]) expect(walk([x, y], b)).toBe(true);
    for (const y of [-20, -27]) for (const x of [9, 10, 11, 12]) expect(walk([x, y], b)).toBe(true);
  });

  it("each run shuts its own streets, and no run's ground reaches another's", () => {
    const base = board();
    const starts: Record<CityRun, XY> = { 7: P7.start.rook, 8: P.run8.start.rook, 9: P.run9.start.rook };
    for (const run of [7, 8, 9] as CityRun[]) {
      const b = cityBoard(base, run);
      for (const xy of P.closed[run]) expect(b.tile(cityTile(xy)), `run ${run} ${xy}`).toBe(Tile.Wall);
      const f = walkField(b, cityTile(starts[run])), reach = (xy: XY) => f[cityTile(xy).y * b.width + cityTile(xy).x]! >= 0;
      for (const other of [7, 8, 9] as CityRun[]) expect(reach(starts[other]), `run ${run} to run ${other}'s start`).toBe(other === run);
      // Nothing else is changed.
      let diff = 0;
      for (let i = 0; i < base.tiles.length; i++) if (base.tiles[i] !== b.tiles[i]) diff++;
      expect(diff).toBe(P.closed[run].filter((xy) => base.tile(cityTile(xy)) !== Tile.Wall).length);
    }
    // The shrine's own board is left open: one board for all three.
    expect(P.closed[7].filter((xy) => walk(xy, base)).length).toBe(10);
    expect(P.closed[8].every((xy) => walk(xy, base))).toBe(true);
    expect(P.closed[9].every((xy) => walk(xy, base))).toBe(true);
    // Run 7's ground: the lane to the gate's apron, every alley's lights, the Fixer's door; not the lamp line or the yard.
    const b7 = cityBoard(base, 7), f7 = walkField(b7, cityTile(P7.start.rook)), on = (xy: XY) => f7[cityTile(xy).y * b7.width + cityTile(xy).x]! >= 0;
    for (const xy of [...P7.wisps, P7.end.cartAt, P7.end.rookHeld, P.doors.fixer.stand, ...P.fixersPeople.map((p) => p.stand)]) expect(on(xy), `${xy}`).toBe(true);
    for (const xy of [...P.run8.wisps, ...P.run8.lamps.map(([x, y]) => [x + (x === 25 ? 1 : -1), y] as XY), P.doors.fenMother.stand, P.doors.warehouse.stand, P.arrival.from]) expect(on(xy), `${xy}`).toBe(false);
  });
});

describe("Part 2, run 7, the Fixer's job", () => {
  it("the start: Rook, the porter and the cart on the maps thread's tiles, a light at each of the 14 spots, the shard open", () => {
    const r = room(1), s = r.state, g = s.game;
    expect(cityXY(g.players.find((p) => p.id === ROOK_ID)!.pos)).toEqual([6, -4]);
    expect(cityXY(s.porter)).toEqual([4, -4]);
    const v = r.cityView();
    expect(cityXY(v.cart!)).toEqual([4.5, -3]);
    expect(v.cart).toMatchObject({ at: 0, of: 51.5, pips: 0, pipsOf: RUN7.pips, crates: 1 });
    expect(g.wisps.map((w) => cityXY(w.pos))).toEqual(P7.wisps.map((xy) => [...xy]));
    expect(s.shard).toBe(true);
    expect(g.pullReach).toBe(RUN7.shard.reach);
    expect(v).toMatchObject({ run: 7, left: RUN7.glass, of: RUN7.glass, pool: RUN7.shard.pool, shard: { shown: true } });
    expect(v.gate).toEqual({ lamps: 1, open: 0 });
    expect(v.lamps!.map((l) => cityXY(l))).toEqual(P7.lamps.map((xy) => [...xy]));
    expect(r.storyView().title).toBe("The Fixer's job");
    expect(r.view().shrine).toBe("city");
    // His board has run 7's streets shut; the shrine's is untouched.
    expect(g.board.tile(cityTile([14, 0]))).toBe(Tile.Wall);
    expect(board().tile(cityTile([14, 0]))).toBe(Tile.Floor);
  });

  it("the porter walks while it is lit, stops at the light's edge, and goes on when a light is left in the gap", () => slowShard(() => {
    const r = room(2), g = r.state.game;
    const lit = (p: { x: number; y: number }) => r.botView().pools.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.r);
    // The start is lit (the Fixer's doorway, then the first lamp): he sets off at once, half a tile a tick.
    r.onTick();
    expect(r.state.at).toBe(RUN7.cart.speed);
    run(r, () => r.state.waiting, 60);
    const stop = r.state.at;
    expect(stop).toBeGreaterThan(5);
    expect(stop).toBeLessThan(8);
    // He stands in the light, and his next step would be in the dark.
    const v = r.botView();
    expect(lit(v.porter)).toBe(true);
    expect(lit(v.porterAt(stop + RUN7.porter.step))).toBe(false);
    expect(v.dark!.at).toBeGreaterThanOrEqual(stop);
    expect(v.dark!.at - stop).toBeLessThanOrEqual(0.25);
    expect(r.cityView().cart!.waiting).toBe(true);
    // He waits there, with Rook's own open pool on him too: it is not lit ground for him.
    const me = g.players[0]!;
    me.pos = me.prev = { x: Math.round(v.porter.x) + 1, y: Math.round(v.porter.y) - 1 };
    for (let i = 0; i < 25; i++) r.onTick();
    expect(r.state.at).toBe(stop);
    expect(r.state.shard).toBe(true);
    // A light left on his line just past the edge: he walks on.
    const w = g.wisps[0]!, to = v.porterAt(stop + 2);
    w.pos = w.prev = { x: Math.round(to.x), y: Math.round(to.y) };
    r.onTick();
    expect(r.state.at).toBe(stop + RUN7.cart.speed);
    expect(r.cityView().cart!.waiting).toBe(false);
    run(r, () => r.state.waiting, 60);
    expect(r.state.at).toBeGreaterThan(stop + 2);
    // Taken away again, he stops where he is.
    const now = r.state.at;
    w.pos = w.prev = { ...r.state.spots[0]! };
    for (let i = 0; i < 5; i++) r.onTick();
    expect(r.state.at).toBeLessThanOrEqual(now + 1e-9);
  }));

  it("porter.rook 1: Rook's own pool is lit ground for him (the dial)", () => {
    const r = room(2), g = r.state.game, was = RUN7.porter.rook;
    try {
      run(r, () => r.state.waiting, 60);
      const stop = r.state.at, v = r.botView(), me = g.players[0]!;
      me.pos = me.prev = { x: Math.round(v.porter.x), y: Math.round(v.porter.y) - 2 };
      RUN7.porter.rook = 1;
      r.onTick();
      expect(r.state.at).toBeGreaterThan(stop);
    } finally {
      RUN7.porter.rook = was;
    }
  });

  it("the porter's figure is on open ground the whole way, and goes round the lamp post on the corner", () => {
    const r = room(3), g = r.state.game, seen = new Set<string>();
    // Lights all along his line, so he never waits.
    let k = 0;
    for (let at = 6; at < 52 && k < g.wisps.length; at += 4) {
      const p = r.botView().porterAt(at), w = g.wisps[k++]!;
      w.pos = w.prev = { x: Math.round(p.x), y: Math.round(p.y) };
    }
    for (let i = 0; i < 110 && !r.state.end; i++) {
      r.onTick();
      expect(g.board.passable(r.state.porter, Mover.Walker), `porter at ${cityXY(r.state.porter)}`).toBe(true);
      seen.add(cityXY(r.state.porter).join(","));
    }
    expect(r.state.end).not.toBeNull();
    expect(seen.has("7,-17")).toBe(false);
    expect(seen.has("7,-16")).toBe(true);
    // A tile a tick at most, never a jump.
    expect(r.state.game.tick).toBe(Math.ceil(51.5 / RUN7.cart.speed));
  });

  it("the shard: open he pulls a light out of an alley and leaves it lit; covered he is dark and still pulls", () => slowShard(() => {
    const r = room(4), g = r.state.game, me = g.players[0]!, w = g.wisps[1]!;
    expect(cityXY(w.pos)).toEqual([0, -9]);
    const link = r.connect(() => {});
    me.pos = me.prev = cityTile([5, -9]);
    expect(g.inReach(me, w)).toBe(true);
    expect(pullEnd(g, me.pos, w.pos)).toEqual(cityTile([4, -9]));
    link.message(JSON.stringify({ t: "act", action: { kind: "staff", wisp: w.id } }));
    for (let i = 0; i < 8; i++) r.onTick();
    expect(cityXY(w.pos)).toEqual([4, -9]);
    // Let go, it stays where he left it, lit, all night (stay 0).
    link.message(JSON.stringify({ t: "act", action: { kind: "walk", to: cityTile([5, -5]) } }));
    for (let i = 0; i < 40; i++) r.onTick();
    expect(cityXY(w.pos)).toEqual([4, -9]);
    expect(g.away.has(w.id)).toBe(false);
    // Covered: he still pulls (Ladi, 5 Dec: the shard is his glow, not his pull), and the dark has him unless a pool does.
    expect(r.state.shard).toBe(true);
    link.message(JSON.stringify({ t: "fight", shard: true }));
    expect(r.state.shard).toBe(false);
    me.pos = me.prev = cityTile([5, -12]);
    expect(g.inReach(me, w)).toBe(true);
    link.message(JSON.stringify({ t: "act", action: { kind: "staff", wisp: w.id } }));
    r.onTick();
    expect(me.action.kind).toBe("staff");
    expect(r.cityView().shard.shown).toBe(false);
    expect(r.duskView().pools.some((p) => p.x === me.pos.x && p.y === me.pos.y)).toBe(false);
  }));

  it("her light away from her: uncovered the shard runs down and its pool shrinks, run right down it covers itself and gives no pool, covered it fills, and it can't be shown until it has filled a little", () => {
    const F = RUN7.shard.fill, said: { who: string; text: string; thought?: boolean; quiet?: boolean }[] = [];
    const r = new Run7Room({ every: () => () => {} }, () => 3);
    r.connect((m) => void (m.t === "say" && said.push(...m.lines))).message(JSON.stringify({ t: "hello" }));
    const me = r.state.game.players[0]!, mine = () => r.duskView().pools.find((p) => p.x === me.pos.x && p.y === me.pos.y && p.r === r.cityView().pool);
    expect(r.cityView().shard).toMatchObject({ shown: true, fill: 1 });
    expect(r.cityView().pool).toBe(RUN7.shard.pool);
    for (let i = 0; i < F.full / 2 + 1; i++) r.onTick();
    // Half down: a smaller pool, and his one thought about it (unvoiced, the story thread's draft).
    expect(r.cityView().shard.fill).toBeLessThan(0.5);
    expect(r.cityView().pool).toBeLessThan(RUN7.shard.pool);
    expect(r.cityView().pool).toBeGreaterThanOrEqual(RUN7.shard.pool * F.small);
    expect(mine()).toBeTruthy();
    expect(said.map((l) => [l.who, l.text, !!l.thought, !!l.quiet])).toEqual([[SHARD_DIMS.who, SHARD_DIMS.text, true, true]]);
    for (let i = 0; i < F.full / 2 + 1; i++) r.onTick();
    // Run right down: covered by itself, no pool of his own, and it won't show.
    expect(r.state.shard).toBe(false);
    expect(r.cityView().shard).toMatchObject({ shown: false, low: true });
    expect(r.duskView().pools.some((p) => p.x === me.pos.x && p.y === me.pos.y)).toBe(false);
    r.turnKey();
    expect(r.state.shard).toBe(false);
    // Covered it fills: showable at `least`, full after `back`.
    let showable = -1;
    for (let i = 1; i <= F.back + 1; i++) {
      r.onTick();
      if (showable < 0 && !r.cityView().shard.low) showable = i;
    }
    expect(showable).toBeGreaterThan(0);
    expect(showable).toBeLessThanOrEqual(Math.ceil(F.least * F.back));
    expect(r.cityView().shard.fill).toBe(1);
    r.turnKey();
    expect(r.state.shard).toBe(true);
    // The thought comes once.
    for (let i = 0; i < F.full; i++) r.onTick();
    expect(said.length).toBe(1);
    // Only run 7's dials have it: in runs 8 and 9 the shard does not run down.
    expect("fill" in RUN8.shard || "fill" in RUN9.shard).toBe(false);
  });

  it("heavy lights: the spots nearest the porter's line hold them; covered, a pull on one only stirs it; shown, it comes; covered again mid-pull, it is let go", () => {
    const r = room(4), g = r.state.game, me = g.players[0]!, v = r.cityView();
    expect(RUN7.heavy.near).toBe(2);
    expect(v.heavy!.length).toBe(2);
    const id = v.heavy![0]!, w = g.wisps[id]!, at = { ...w.pos };
    const link = r.connect(() => {}), send = (m: object) => link.message(JSON.stringify(m));
    // He stands in its line, in reach, on open ground.
    const stand = [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 0], [-3, 0], [0, 3], [0, -3]].map(([x, y]) => ({ x: at.x + x!, y: at.y + y! })).find((q) => g.board.passable(q, Mover.Walker) && g.board.canSee(q, at))!;
    me.pos = me.prev = stand;
    send({ t: "fight", shard: true });
    expect(r.state.shard).toBe(false);
    send({ t: "act", action: { kind: "staff", wisp: id } });
    expect(me.action.kind).not.toBe("staff");
    expect(r.cityView().stir).toEqual({ wisp: id, left: HEAVY.stir, of: HEAVY.stir });
    for (let i = 0; i < HEAVY.stir; i++) r.onTick();
    expect(w.pos).toEqual(at);
    expect(r.cityView().stir).toBeUndefined();
    // An ordinary light still comes to him covered.
    const plain = g.wisps.find((q) => !v.heavy!.includes(q.id))!;
    me.pos = me.prev = { x: plain.pos.x, y: plain.pos.y + 3 };
    if (g.inReach(me, plain)) {
      send({ t: "act", action: { kind: "staff", wisp: plain.id } });
      expect(me.action.kind).toBe("staff");
      send({ t: "act", action: { kind: "idle" } });
    }
    // Shown, the heavy one comes; covered mid-pull, it is let go where it is.
    me.pos = me.prev = stand;
    send({ t: "fight", shard: true });
    expect(r.state.shard).toBe(true);
    send({ t: "act", action: { kind: "staff", wisp: id } });
    r.onTick();
    r.onTick();
    expect(w.pos).not.toEqual(at);
    send({ t: "fight", shard: true });
    expect(me.action.kind).toBe("idle");
    const left = { ...w.pos };
    for (let i = 0; i < 4; i++) r.onTick();
    expect(w.pos).toEqual(left);
  });

  it("at Ladi's 8 seconds of light and 10 to fill, the stand-in still gets the cart to the gate inside the glass, the nightshades costing him warmth on the way", () => {
    expect([RUN7.shard.fill.full, RUN7.shard.fill.back]).toEqual([13, 17]);
    // With no heavy lights: this is the shard's own test. With 4 heavy spots the stand-in wins 4 seeds of 10 at about tick 212 of 220
    // (2 spots: 6 of 10 at 175; 6 spots: none); the count is the gameplay thread's to tune.
    const near = RUN7.heavy.near;
    RUN7.heavy.near = 0;
    for (const seed of [1, 3, 5]) {
      const r = room(seed);
      r.auto = true;
      const n = run(r, () => !!r.state.end, RUN7.glass + 5);
      expect(r.state.end, `seed ${seed}`).not.toBeNull();
      expect(n).toBeLessThan(RUN7.glass);
      expect(r.state.tries).toBe(0);
      expect(r.state.warmth).toBeGreaterThan(0);
      expect(r.state.warmth).toBeLessThan(RUN7.warmth);
    }
    RUN7.heavy.near = near;
  });

  it("the stand-in bot gets the cart to the gate inside the glass, and the end plays: a crack, the crates in, shut, the picture held", () => slowShard(() => {
    const r = room(5);
    r.auto = true;
    let rounds = 0;
    r.onRound = () => rounds++;
    const n = run(r, () => !!r.state.end, RUN7.glass + 5);
    expect(r.state.end).not.toBeNull();
    expect(n).toBeLessThan(RUN7.glass);
    expect(r.state.tries).toBe(0);
    expect(r.state.warmth).toBe(RUN7.warmth);
    expect(r.state.at).toBe(51.5);
    const cart = r.cityView().cart!;
    expect(cityXY(cart)).toEqual([4.5, -42.5]);
    expect(cart.pips).toBe(RUN7.pips);
    // The end, part by part.
    const E = RUN7.end, parts: string[] = [], open: number[] = [], crates: number[] = [];
    const lampsAtWin = r.cityView().gate!.lamps;
    expect(lampsAtWin).toBeGreaterThan(RUN7.gate.low);
    let ticks = 0;
    // 7e (Ladi, 11 Dec): the crack in the gate, once, as the crates start in; answered at once here, so the ticks are as before.
    const stills: string[] = [];
    while (!r.state.end!.done && ticks < 60) {
      const pn = r.storyView().panels;
      if (pn) stills.push(`${pn.id}@${r.cityView().end!.part}`), r.connect(() => {}).message(JSON.stringify({ t: "panels", done: pn.n }));
      const v = r.cityView();
      parts.push(v.end!.part), open.push(v.gate!.open), crates.push(v.cart!.crates);
      expect(v.end!.look).toEqual({ x: cityAt([4.5, -45.5]).x, y: cityAt([4.5, -45.5]).y });
      expect(r.run1View().shades).toEqual([]);
      r.onTick();
      ticks++;
    }
    expect(ticks).toBe(E.open + E.crates + E.shut + E.hold);
    expect(stills).toEqual(["run7-crack@crates"]);
    expect(parts.filter((p) => p === "open").length).toBe(E.open);
    expect(parts.filter((p) => p === "crates").length).toBe(E.crates);
    expect(parts.filter((p) => p === "shut").length).toBe(E.shut);
    expect(parts.filter((p) => p === "hold").length).toBe(E.hold);
    expect(Math.max(...open)).toBe(1);
    expect(open[0]).toBe(0);
    expect(r.cityView().gate).toEqual({ lamps: 0, open: 0 });
    expect(crates[0]).toBe(1);
    expect(r.cityView().cart!.crates).toBe(0);
    // It shut with him outside, on the maps thread's tile behind the cart; the page moves on.
    expect(cityXY(r.state.game.players[0]!.pos)).toEqual([5, -40]);
    expect(r.run1View().end).toMatchObject({ done: true });
    const tick = r.state.game.tick;
    r.onTick();
    expect(r.state.game.tick).toBe(tick);
    expect(rounds).toBe(0);
  }));

  it("7e: the crack in the gate holds the end until the page has shown it, or panelTicks pass", () => slowShard(() => {
    const r = room(5);
    r.auto = true;
    run(r, () => !!r.state.end, RUN7.glass + 5);
    for (let i = 0; i < 30 && !r.storyView().panels; i++) r.onTick();
    const pn = r.storyView().panels!;
    expect(pn.id).toBe("run7-crack");
    const tick = r.state.game.tick;
    r.onTick();
    r.onTick();
    expect(r.state.game.tick).toBe(tick);
    expect(r.storyView().panels).toBeDefined();
    for (let i = 0; i <= panelTicks("run7-crack"); i++) r.onTick();
    expect(r.storyView().panels).toBeUndefined();
    r.onTick();
    expect(r.state.game.tick).toBeGreaterThan(tick);
  }));

  it("curfew: the gate's lamps dim as the glass runs, one warning, the bell's stretch, and it shuts before the cart is in: the round again", () => {
    const r = room(6), lamps: number[] = [];
    for (let i = 0; i < RUN7.glass - 1; i++) {
      r.onTick();
      lamps.push(r.cityView().gate!.lamps);
    }
    for (let i = 1; i < lamps.length; i++) expect(lamps[i]!).toBeLessThanOrEqual(lamps[i - 1]!);
    expect(lamps[0]!).toBeGreaterThan(0.99);
    expect(lamps.at(-1)!).toBeCloseTo(RUN7.gate.low, 1);
    const v = r.cityView();
    expect(v.left).toBe(1);
    expect(v.warned).toBe(RUN7.glass - RUN7.warn);
    expect(v.bell).toEqual(RUN7.bell);
    expect(r.state.closing).toBe(-1);
    // The glass is out: its lamps go out and it is shut; a moment, then the black, then the round again.
    r.onTick();
    expect(r.state.shut).toBe(RUN7.glass);
    expect(r.cityView().gate).toEqual({ lamps: 0, open: 0, shut: RUN7.glass });
    expect(r.state.closing).toBe(-1);
    const stuck = r.state.at;
    for (let i = 0; i < RUN7.shutTicks; i++) r.onTick();
    expect(r.state.closing).toBeGreaterThan(0);
    expect(r.state.why).toBe("curfew");
    expect(r.cityView().why).toBe("curfew");
    expect(r.run1View().closing).toBe(r.state.closing);
    expect(r.state.at).toBe(stuck);
    for (let i = 0; i < 6; i++) r.onTick();
    expect(r.state.tries).toBe(1);
    expect(r.state.game.tick).toBeLessThan(6);
    expect(r.state.at).toBeLessThan(3);
    expect(r.state.shut).toBe(-1);
    expect(r.cityView().gate!.lamps).toBeGreaterThan(0.95);
    expect(r.run1View().tries).toBe(1);
  });

  it("the nightshades stand in the dark gaps, never in light, and with the shard open nothing reaches him all night", () => slowShard(() => {
    const r = room(7);
    r.auto = true;
    const lit = (p: { x: number; y: number }) => r.pools().some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= q.r);
    expect(r.state.shades.length).toBe(RUN7.shades.count);
    for (let i = 0; i < 200 && !r.state.end; i++) {
      r.onTick();
      const shown = r.run1View().shades;
      for (const s of shown) {
        expect(lit(s), `tick ${i}: ${cityXY(s)}`).toBe(false);
        expect(r.state.game.board.passable({ x: s.x, y: s.y }, Mover.Walker)).toBe(true);
        // The lane and its alleys, never the Fixer's own street, and never beside the porter.
        expect(cityXY(s)[1]).toBeLessThanOrEqual(-6);
        expect(Math.hypot(s.x - r.state.porter.x, s.y - r.state.porter.y)).toBeGreaterThan(1.5);
      }
      expect(r.run1View().dark).toBe(false);
    }
    expect(r.state.warmth).toBe(RUN7.warmth);
  }));

  it("covered in a dark gap, they come for him and take his warmth: the round again", () => {
    const r = room(8), g = r.state.game, me = g.players[0]!;
    r.turnKey();
    let lost = false, marks = 0;
    for (let i = 0; i < 200 && !lost; i++) {
      me.pos = me.prev = cityTile([5, -13]);
      r.onTick();
      if (r.run1View().marked === g.tick) marks++;
      lost = r.state.closing >= 0;
      if (!lost) expect(r.run1View().dark).toBe(true);
    }
    expect(lost).toBe(true);
    expect(marks).toBe(RUN7.warmth);
    expect(r.state.why).toBe("warmth");
    for (let i = 0; i < 6; i++) r.onTick();
    expect(r.state.tries).toBe(1);
    expect(r.state.warmth).toBe(RUN7.warmth);
    expect(r.state.shard).toBe(true);
    // Covered under a street lamp he is not dark, and they keep off.
    r.turnKey();
    const me2 = r.state.game.players[0]!;
    for (let i = 0; i < 60; i++) {
      me2.pos = me2.prev = cityTile([4, -8]);
      r.onTick();
    }
    expect(r.state.warmth).toBe(RUN7.warmth);
  });

  it("the dark's pools: 16 at most, the nearest to him, his own only while the shard is open", () => {
    const r = room(9), me = r.state.game.players[0]!;
    expect(r.pools().length).toBe(6 + 1 + 2 + 14 + 1);
    const d = r.duskView();
    expect(d.pools.length).toBe(16);
    expect(d.sky).toBe(RUN7.sky);
    expect(d.pools[0]).toEqual({ x: me.pos.x, y: me.pos.y, r: RUN7.shard.pool });
    expect(d.pools.some((p) => p.r === RUN7.door.pool)).toBe(true);
    r.turnKey();
    expect(r.pools().length).toBe(23);
    expect(r.duskView().pools.some((p) => p.x === me.pos.x && p.y === me.pos.y)).toBe(false);
    expect(r.storyView().dusk).toEqual(r.duskView());
  });

  it("stay: a light left off its spot burns that long, dims, goes out, and is back at its spot (the dial; 0 is all night)", () => {
    const r = room(10), g = r.state.game, w = g.wisps[2]!, was = RUN7.stay;
    try {
      RUN7.stay = 10;
      w.pos = w.prev = cityTile([5, -12]);
      for (let i = 0; i < RUN7.stay + 1; i++) r.onTick();
      expect(g.away.has(w.id)).toBe(false);
      r.onTick();
      for (let i = 0; i < RUN7.dim + RUN7.respawnPause + 2; i++) r.onTick();
      expect(g.away.has(w.id)).toBe(false);
      expect(cityXY(w.pos)).toEqual([...P7.wisps[2]!]);
    } finally {
      RUN7.stay = was;
    }
  });

  it("the debug page's hooks: restart, lose, near, win", () => {
    const r = room(11);
    for (let i = 0; i < 10; i++) r.onTick();
    r.debug("near");
    expect(r.state.at).toBe(51.5 - 8);
    r.debug("restart");
    expect(r.state.tries).toBe(1);
    expect(r.state.at).toBe(0);
    r.debug("lose");
    expect(r.state.shut).toBeGreaterThanOrEqual(0);
    run(r, () => r.state.tries === 2, 20);
    expect(r.state.tries).toBe(2);
    r.debug("win");
    expect(r.state.end).not.toBeNull();
    r.dbg.paused = true;
    const tick = r.state.game.tick;
    r.onTick();
    expect(r.state.game.tick).toBe(tick);
  });

  it("?rec=1: a recording of walks, pulls, the shard, a dial changed on the debug page and a restart replays tick for tick", () => {
    const stay = RUN7.stay, speed = RUN7.cart.speed;
    try {
      const r = new Run7Room({ every: () => () => {} }, () => 4242);
      r.record();
      const link = r.connect(() => {}), send = (m: object) => link.message(JSON.stringify(m));
      send({ t: "hello" });
      for (let i = 0; i < 260; i++) {
        const g = r.state.game;
        if (i % 11 === 0) send({ t: "act", action: { kind: "walk", to: cityTile([3 + ((i * 7) % 4), -4 - ((i * 5) % 12)]) } });
        if (i % 17 === 6) send({ t: "act", action: { kind: "staff", wisp: (i * 3) % g.wisps.length }, toggleMode: i % 34 === 6 });
        if (i % 29 === 9) send({ t: "fight", shard: true });
        if (i === 90) RUN7.cart.speed = 0.75;
        if (i === 140) r.debug("restart");
        if (i === 200) r.auto = true;
        r.onTick();
      }
      const rec = JSON.parse(JSON.stringify(r.rec)) as Run7Recording;
      expect(rec.run).toBe(7);
      expect(rec.steps).toBe(260);
      expect(rec.seeds.length).toBeGreaterThanOrEqual(3);
      expect(rec.dialChanges.length).toBe(1);
      expect(rec.events.some((e) => "debug" in e)).toBe(true);
      expect(rec.events.some((e) => "auto" in e)).toBe(true);
      expect(new Set(rec.frames.map((f) => f.cart)).size).toBeGreaterThan(20);
      expect(rec.frames.some((f) => f.shard === false)).toBe(true);
      RUN7.cart.speed = speed;
      const frames: string[] = [];
      const again = replayRun7(rec, (q) => {
        const me = q.state.game.players[0]!.pos;
        frames.push(JSON.stringify([q.state.tries, q.state.game.tick, [me.x, me.y], q.state.shard, q.state.warmth, +q.state.at.toFixed(3)]));
      });
      expect(frames).toEqual(rec.frames.map((f) => JSON.stringify([f.round, f.tick, f.rook, f.shard, f.warmth, f.cart])));
      expect(again.state.game.wisps.map((w) => [w.pos.x, w.pos.y])).toEqual(r.state.game.wisps.map((w) => [w.pos.x, w.pos.y]));
      expect(again.state.shades.map((s) => [s.x, s.y])).toEqual(r.state.shades.map((s) => [s.x, s.y]));
    } finally {
      RUN7.stay = stay;
      RUN7.cart.speed = speed;
    }
  });

  it("a whole run by the stand-in, recorded, replays to the same end", () => slowShard(() => {
    const r = new Run7Room({ every: () => () => {} }, () => 99);
    r.auto = true;
    r.record();
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    run(r, () => !!r.state.end?.done, RUN7.glass + 40);
    expect(r.state.end?.done).toBe(true);
    const rec = JSON.parse(JSON.stringify(r.rec)) as Run7Recording;
    const again = replayRun7(rec);
    expect(again.state.end?.done).toBe(true);
    expect(again.state.game.tick).toBe(r.state.game.tick);
    expect(again.state.at).toBe(51.5);
  }));

  it("nothing a player can read says he lost or sank", () => {
    const files = [...readdirSync("src/client").filter((f) => f.startsWith("city")).map((f) => `src/client/${f}`), "src/engine/city.ts", "src/server/city.ts"];
    for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/you lost|sink/i);
  });
});

describe("the wreck city on the page (client/city-run.ts)", () => {
  it("run 7 is a piece of Part 2 that plays, after the city's card and the hand-over on its board, before the gate's", () => {
    const i = PART2.findIndex((p) => p.id === "7");
    expect(PART2[i]).toMatchObject({ kind: "run", city: 7 });
    expect([PART2[i - 2]!.id, PART2[i - 1]!.id, PART2[i + 1]!.id]).toEqual(["c1m", "h1", "7e"]);
  });

  it("the view tells the dress which lamps and which doorway are lit", () => {
    const v = room().cityView();
    expect(v.lamps!.every((l) => l.r === RUN7.lamp.pool)).toBe(true);
    expect(v.doors!.map((d) => cityXY(d))).toEqual([[...P.doors.fixer.door]]);
    expect(v.doors![0]!.r).toBe(RUN7.door.pool);
  });

  it("his pool and a moving light's go with them between ticks; a lamp's stays", () => {
    const r = room();
    const me = r.state.game.players.find((p) => p.id === ROOK_ID)!, to = cityTile([5, -8]);
    r.state.game.command(ROOK_ID, { action: { kind: "walk", to } });
    run(r, () => me.pos.x !== me.prev.x || me.pos.y !== me.prev.y, 5);
    const dusk = r.duskView(), snap = r.state.game.snapshot(), mine = snap.players.find((p) => p.id === ROOK_ID)!;
    expect(mine.px !== mine.x || mine.py !== mine.y).toBe(true);
    const half = cityDusk(dusk, snap, 0.5), was = dusk.pools.findIndex((p) => p.x === mine.x && p.y === mine.y);
    expect(was).toBeGreaterThanOrEqual(0);
    expect(half.pools[was]).toEqual({ x: (mine.px + mine.x) / 2, y: (mine.py + mine.y) / 2, r: r.cityView().pool });
    expect(cityDusk(dusk, snap, 1).pools).toEqual(dusk.pools);
    // Every other pool is where the room put it.
    half.pools.forEach((p, i) => i !== was && expect(p).toEqual(dusk.pools[i]));
    expect(half.sky).toBe(dusk.sky);
  });

  it("the bell is one stroke at the warning, then a stroke every few ticks over the last stretch only, and none once the cart is in", () => {
    const r = room(), rings: [number, number][] = [];
    const hear = () => cityBell(r.cityView(), r.state.game.tick, (level) => rings.push([r.state.game.tick, level]));
    run(r, () => (hear(), r.state.game.tick >= RUN7.glass - 1));
    const warn = rings.filter(([, l]) => l === 0.3), toll = rings.filter(([, l]) => l === 0.6);
    expect(warn).toEqual([[RUN7.glass - RUN7.warn, 0.3]]);
    expect(toll.length).toBe(Math.floor(RUN7.bell.last / RUN7.bell.every));
    expect(toll.every(([t]) => RUN7.glass - t <= RUN7.bell.last && (RUN7.glass - t) % RUN7.bell.every === 0)).toBe(true);
    // Heard twice in one tick (two frames): still one stroke.
    const n = rings.length;
    hear();
    expect(rings.length).toBe(n);
    // The cart in with the glass nearly out: no bell over the end.
    const w = room();
    run(w, () => w.state.game.tick >= RUN7.glass - RUN7.bell.last + 1);
    w.debug("win");
    const after: number[] = [];
    run(w, () => (cityBell(w.cityView(), w.state.game.tick, (l) => after.push(l)), !!w.state.end?.done), 60);
    expect(after.filter((l) => l === 0.6)).toEqual([]);
  });

  it("the picture is close on him from the start, fitted afresh after the city, and at the end goes to the gate and holds", () => {
    const cam = { scale: 0, cx: 52, cy: 48, w: 1280, h: 800, compact: false }, key = {};
    cityZoom(cam, key);
    expect(cam.scale).toBe(800 / CITY_VIEW.span);
    // His own zoom is left alone while the run goes on; a resize (scale 0) sets it again.
    cam.scale = 50;
    cityZoom(cam, key);
    expect(cam.scale).toBe(50);
    cam.scale = 0;
    cityZoom(cam, key);
    expect(cam.scale).toBe(800 / CITY_VIEW.span);
    // Another board after it: fitted afresh, once.
    cityZoom(cam, null);
    expect(cam.scale).toBe(0);
    cam.scale = 20;
    cityZoom(cam, null);
    expect(cam.scale).toBe(20);
    // The end: from where the picture was to the gate, a little north of its middle.
    const r = room();
    cityCam(cam, r.cityView());
    expect([cam.cx, cam.cy]).toEqual([52, 48]);
    r.debug("win");
    const look = r.cityView().end!.look;
    for (let i = 0; i < 400; i++) cityCam(cam, r.cityView());
    expect(cam.cx).toBeCloseTo(look.x + 0.5, 1);
    expect(cam.cy).toBeCloseTo(look.y + 0.5 - CITY_VIEW.end.north, 1);
  });
});
