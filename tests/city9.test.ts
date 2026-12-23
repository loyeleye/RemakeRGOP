import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Mover, Tile, pt, type Pt } from "../src/engine/board.js";
import { CITY, CITY_MAP, CITY_PLACE, cityAt, cityBoard, cityChar, cityTile, cityXY, type XY } from "../src/engine/city.js";
import { FACES, RUN9, RUN9_WATER_THOUGHT, RUN9_WORDS, beamRadius, beamTiles, face8, nextStand, routeStands, standOn, yardStand, type Route9 } from "../src/engine/city9.js";
import { shrineById } from "../src/engine/maps.js";
import { ROOK_ID, walkField } from "../src/server/city.js";
import { Run9Room, replayRun9, type Run9Recording } from "../src/server/city9.js";
import { setDials } from "../src/server/recorder.js";
import { cityBell, cityCam, cityHud } from "../src/client/city-run.js";
import { CITY9_CAM, CITY9_RUN, city9Cam, city9Key, city9Looks } from "../src/client/city9-run.js";
import { PART2 } from "../src/client/part2.js";
import { applyP2, hasDebugRun } from "../src/client/wayside-debug.js";

const P = CITY_PLACE, P9 = P.run9, ROUTES = Object.keys(P9.routes) as Route9[];
const N = pt(0, -1), S = pt(0, 1), W = pt(-1, 0), E = pt(1, 0);
const base = () => shrineById(CITY.shrine).board;
const board9 = () => cityBoard(base(), 9);
const letter = (p: { x: number; y: number }) => CITY_MAP[Math.round(p.y)]?.[Math.round(p.x)];
const same2 = (a: Pt, b: Pt) => a.x === b.x && a.y === b.y;
const cheb = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// Every test leaves the dials as it found them.
const DIALS = JSON.stringify(RUN9);
afterEach(() => setDials(RUN9, JSON.parse(DIALS)));
// The run's own rules are tested without the first round's lesson (its light in the yard and its marks); the lesson has its own tests at the end.
const LESSON = { ...RUN9.lesson };
beforeEach(() => void ((RUN9.lesson.light = 0), (RUN9.lesson.marks = 0)));

/** No nightshades this round (the tests of the lantern's own rules). */
const quiet = () => void (RUN9.shades.count = 0);

function room(seed = 1) {
  const r = new Run9Room({ every: () => () => {} }, () => seed);
  const link = r.connect(() => {});
  const send = (m: object) => link.message(JSON.stringify(m));
  send({ t: "hello" });
  return { r, send, pull: (wisp: number) => send({ t: "act", action: { kind: "staff", wisp } }), key: () => send({ t: "fight", shard: true }) };
}
const game = (r: Run9Room) => r.state.game;
const rook = (r: Run9Room) => game(r).players.find((p) => p.id === ROOK_ID)!;
const at = (r: Run9Room, wisp: number) => cityXY(game(r).wisps[wisp]!.pos);
const ticks = (r: Run9Room, n: number) => {
  for (let i = 0; i < n; i++) r.onTick();
};
/** Tick until `until` (at most `max` ticks); how many it took. */
function run(r: Run9Room, until: () => boolean, max = 2000) {
  let n = 0;
  while (n < max && !until()) (r.onTick(), n++);
  return n;
}
/** Stand him on a city tile, facing a way, without a tick passing. */
function stand(r: Run9Room, xy: XY, face: Pt) {
  const me = rook(r);
  me.pos = me.prev = cityTile(xy);
  me.path = [];
  me.action = { kind: "idle" };
  me.facing = { ...face };
}
/** Put a light on a city tile, at rest. */
function lay(r: Run9Room, wisp: number, xy: XY) {
  const w = game(r).wisps[wisp]!;
  w.pos = w.prev = cityTile(xy);
  w.target = null;
}

describe("the wreck city's board, the part run 9 plays on", () => {
  it("the warehouse brazier is the board's own 3 by 3, and the round's own copy of the board has its bank there (the shrine's board is as it was)", () => {
    const [bx, by] = P9.brazier;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      expect(cityChar(bx + dx, by + dy)).toBe("B");
      expect(base().tile(cityTile([bx + dx, by + dy]))).toBe(Tile.Brazier);
    }
    const { r } = room(), b = game(r).board, mid = cityTile(P9.brazier);
    expect(b.center).toEqual(mid);
    expect(r.state.brazier).toEqual(mid);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) expect(b.inBankZone(pt(mid.x + dx, mid.y + dy)), `${dx},${dy}`).toBe(Math.max(Math.abs(dx), Math.abs(dy)) <= 2);
    // The shrine's board is not the round's: its middle is still inside a building, and nothing banks there.
    expect(base().center).not.toEqual(mid);
    expect(base().inBankZone(mid)).toBe(false);
    expect(base().tiles).toEqual(shrineById(CITY.shrine).board.tiles);
    // Nothing on the board is moved: the round's copy differs from the shrine's only by run 9's shut street.
    const diff = [...b.tiles].flatMap((t, i) => (t === base().tiles[i] ? [] : [cityXY(pt(i % b.width, Math.floor(i / b.width)))]));
    expect(diff).toEqual(P.closed[9]);
  });

  it("the start is in the yard; three routes leave it, each leg straight, walkable and no longer than the beam; each has a tile by the brazier to draw its lights in from", () => {
    const b = board9(), walk = (q: Pt) => b.passable(q, Mover.Walker);
    expect(walk(cityTile(P9.start.rook))).toBe(true);
    expect(P9.beam.reach).toBe(RUN9.shard.reach);
    expect(ROUTES).toEqual(["west", "north", "east"]);
    for (const route of ROUTES) {
      const s = routeStands(route);
      expect(s.length).toBe(P9.routes[route].length + 1);
      expect(s[0]).toEqual(yardStand(route));
      expect(s.slice(1)).toEqual(P9.routes[route].map(cityTile));
      // The yard's tile: inside the bank's rim, so a light drawn onto it is banked.
      const mid = cityTile(P9.brazier);
      expect(cheb(s[0]!, mid), route).toBeLessThanOrEqual(2);
      expect(walk(s[0]!)).toBe(true);
      expect(cheb(s[1]!, mid), `${route}'s mouth is outside it`).toBeGreaterThan(2);
      for (let i = 1; i < s.length; i++) {
        const a = s[i - 1]!, c = s[i]!, n = cheb(a, c);
        expect(a.x === c.x || a.y === c.y, `${route} leg ${i} is straight`).toBe(true);
        expect(n, `${route} leg ${i}`).toBeLessThanOrEqual(RUN9.shard.reach);
        for (let k = 0; k <= n; k++) expect(walk(pt(a.x + Math.sign(c.x - a.x) * k, a.y + Math.sign(c.y - a.y) * k)), `${route} leg ${i} tile ${k}`).toBe(true);
        // The whole leg is in the beam from its inner end, and a light at its outer end is drawn from there.
        expect(beamTiles(b, a, face8(a, c)!, RUN9.shard.reach)).toContainEqual(c);
        expect(nextStand(c)).toEqual(a);
        expect(standOn(c)).toEqual({ route, out: i });
      }
      expect(nextStand(s[0]!)).toBeNull();
    }
    expect(cityXY(yardStand("west"))).toEqual([-24, -20]);
    expect(cityXY(yardStand("north"))).toEqual([-20, -22]);
    expect(cityXY(yardStand("east"))).toEqual([-20, -22]);
    expect(standOn(cityTile([0, 0]))).toBeNull();
    expect(nextStand(cityTile([0, 0]))).toBeNull();
  });

  it("five barred side alleys: ten lights 6 and 8 tiles past a barricade, in the beam from the alley's mouth and out of a 4-tile pool from anywhere he can walk", () => {
    const b = board9(), reach = walkField(b, cityTile(P9.start.rook));
    const walkable: Pt[] = [];
    for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (reach[y * b.width + x]! >= 0) walkable.push(pt(x, y));
    expect(Object.keys(P9.bars).length).toBe(5);
    expect(P9.lights.length).toBe(10);
    expect(RUN9.wisps).toBe(10);
    for (const [name, bar] of Object.entries(P9.bars)) {
      const from = cityTile(bar.from), over = cityTile(bar.barricade), mine = P9.lights.filter((l) => l.alley === name);
      expect(cheb(from, over), name).toBe(1);
      expect(cityChar(...bar.barricade)).toBe("@");
      // A barricade: nobody walks past it; lights, sight and the beam pass.
      expect(b.tile(over)).toBe(Tile.Well);
      expect(b.passable(over, Mover.Walker)).toBe(false);
      expect(b.passable(over, Mover.Wisp)).toBe(true);
      expect(b.passable(over, Mover.Sight)).toBe(true);
      expect(reach[from.y * b.width + from.x]!, `${name}'s mouth is on his ground`).toBeGreaterThanOrEqual(0);
      expect(standOn(from), `${name}'s mouth is a route's corner or end`).not.toBeNull();
      expect(mine.map((l) => l.depth)).toEqual([6, 8]);
      const beam = beamTiles(b, from, pt(over.x - from.x, over.y - from.y), RUN9.shard.reach);
      expect(beam.length).toBe(RUN9.shard.reach);
      for (const l of mine) {
        const q = cityTile(l.at);
        expect(cityChar(...l.at)).toBe("w");
        expect(l.stand).toEqual(bar.from);
        expect(cheb(q, from)).toBe(l.depth);
        expect(beam).toContainEqual(q);
        expect(nextStand(q)).toEqual(from);
        expect(reach[q.y * b.width + q.x], `${name}: nobody walks to it`).toBe(-1);
        // Only the beam reaches it: the old round pool (4) and a pull's old reach fall short from every tile he can stand on.
        const nearest = Math.min(...walkable.map((t) => cheb(t, q)));
        expect(nearest, name).toBe(l.depth);
        expect(nearest).toBeGreaterThan(P9.beam.pool);
      }
    }
  });

  it("the flooded alley (R16): the board's own three water tiles lie between the north route's far barricade and its two lights, and nowhere else", () => {
    const b = board9(), water: XY[] = [];
    for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (b.tile(pt(x, y)) === Tile.Water) water.push(cityXY(pt(x, y)));
    expect(water).toEqual([[-32, -40], [-31, -40], [-30, -40]]);
    for (const xy of water) expect(cityChar(...xy)).toBe("~");
    for (const l of P9.lights) {
      const wet = b.lineTiles(cityTile(l.at), cityTile(l.stand)).filter((t) => b.tile(t) === Tile.Water).length;
      expect(wet, `${l.alley} ${l.at}`).toBe(l.alley === "north-far" ? 3 : 0);
    }
    expect(P9.bars["north-far"]).toEqual({ from: [-28, -40], barricade: [-29, -40] });
    // Nobody walks on it, lights cross it, the beam passes over it.
    const q = cityTile([-31, -40]);
    expect(b.passable(q, Mover.Walker)).toBe(false);
    expect(b.passable(q, Mover.Wisp)).toBe(true);
    expect(b.passable(q, Mover.Sight)).toBe(true);
  });

  it("the bell tower, the warehouse door and run 9's shut street are where the maps thread put them", () => {
    expect(cityChar(...P9.bellTower)).toBe("T");
    expect(cityChar(...P.doors.warehouse.door)).toBe("d");
    const b = board9(), reach = walkField(b, cityTile(P9.start.rook));
    const on = (xy: XY) => reach[cityTile(xy).y * b.width + cityTile(xy).x]!;
    expect(on(P.doors.warehouse.stand)).toBeGreaterThanOrEqual(0);
    for (const xy of P.closed[9]) {
      expect(base().passable(cityTile(xy), Mover.Walker), `${xy}`).toBe(true);
      expect(b.passable(cityTile(xy), Mover.Walker), `${xy}`).toBe(false);
    }
    // His ground is the warehouse's alleys only: not run 7's street nor the Fixer's door.
    expect(on(P.run7.start.rook)).toBe(-1);
    expect(on(P.doors.fixer.stand)).toBe(-1);
    expect(on(P9.end.cutTo)).toBe(-1);
  });
});

describe("Part 2, run 9, the shuttered lantern", () => {
  it("the start: Rook in the yard facing the brazier, the lantern open, a light at each of the ten spots, the brazier cold, nobody else about", () => {
    const { r } = room(2), g = game(r), me = rook(r), v = r.cityView(), L = v.lantern!;
    expect(r.run).toBe(9);
    expect(g.players.length).toBe(1);
    expect(cityXY(me.pos)).toEqual([...P9.start.rook]);
    expect(me.facing).toEqual(N);
    expect(g.wisps.map((w) => cityXY(w.pos))).toEqual(P9.lights.map((l) => [...l.at]));
    expect(r.state.shard).toBe(true);
    expect(r.state.warmth).toBe(RUN9.warmth);
    expect(r.state.banks).toBe(0);
    expect(v).toMatchObject({ run: 9, left: RUN9.glass, of: RUN9.glass, shard: { shown: true }, pool: 0, reach: 8 });
    expect(v.why).toBeUndefined();
    expect(v.cart).toBeUndefined();
    expect(L).toEqual({
      face: { x: 0, y: -1 },
      beam: 7,
      width: 1,
      banks: 0,
      need: RUN9.need,
      goal: true,
      flare: RUN9.brazier.flare,
      brazier: { ...cityTile(P9.brazier), r: RUN9.brazier.low, lit: 0 },
      water: { state: "ready", left: 0, of: RUN9.water.hold },
      tower: cityTile(P9.bellTower),
    });
    expect(v.doors).toEqual([{ ...cityAt(P.doors.warehouse.door), r: RUN9.door.pool }]);
    // The beam goes over the cold brazier to the warehouse's door.
    expect(r.state.beam.map((q) => cityXY(q))).toEqual([-18, -19, -20, -21, -22, -23, -24].map((y) => [-22, y]));
    // The nightshades: the dial's count, each in an alley's dark.
    expect(r.state.shades.length).toBe(RUN9.shades.count);
    for (const s of r.state.shades) expect(":w").toContain(letter(s));
    // No lines: the story thread owns them all, and the run speaks none.
    const story = r.storyView();
    expect(story).toMatchObject({ run: RUN9.title, title: RUN9.title, note: "", kes: 0, ring: null, mark: null, rival: null });
    expect(Object.keys(v).sort()).toEqual(["bell", "doors", "lantern", "left", "of", "pool", "reach", "run", "shard"]);
  });

  it("the beam: one tile wide, eight long, the way he faces; a wall stops it, a barricade, the brazier and water do not; his own tile, beside him and behind him are dark", () => {
    const { r, key } = room(3), b = game(r).board;
    // Along the west alley from its mouth.
    stand(r, [-26, -20], W);
    expect(r.state.beam.map((q) => cityXY(q))).toEqual([-27, -28, -29, -30, -31, -32, -33, -34].map((x) => [x, -20]));
    expect(r.cityView().lantern!.beam).toBe(8);
    // Every way he can face: straight, no longer than the dial, every tile seen through, and stopped only by something solid.
    for (const xy of [[-26, -20], [-34, -28], [-20, -32], [-10, -22], [-22, -17]] as XY[]) for (const f of FACES) {
      const from = cityTile(xy), beam = beamTiles(b, from, f, RUN9.shard.reach);
      expect(beam.length).toBeLessThanOrEqual(RUN9.shard.reach);
      beam.forEach((q, i) => {
        expect(q).toEqual(pt(from.x + f.x * (i + 1), from.y + f.y * (i + 1)));
        expect(b.passable(q, Mover.Sight)).toBe(true);
      });
      const next = pt(from.x + f.x * (beam.length + 1), from.y + f.y * (beam.length + 1));
      if (beam.length < RUN9.shard.reach && !(f.x && f.y)) expect(b.passable(next, Mover.Sight), `${xy} ${f.x},${f.y}`).toBe(false);
    }
    expect(beamTiles(b, cityTile([-26, -20]), pt(0, 0), 8)).toEqual([]);
    // Over a barricade to both lights, and over the water to both.
    stand(r, [-42, -28], N);
    expect(r.state.beam.map((q) => letter(q)).join("")).toBe("@::::w:w");
    stand(r, [-28, -40], W);
    expect(r.state.beam.map((q) => letter(q)).join("")).toBe("@~~~:w:w");
    // The yard, over the brazier's own tiles.
    stand(r, [-22, -17], N);
    expect(r.state.beam.map((q) => letter(q)).join("")).toBe(".BBB..:".replace(":", letter(cityTile([-22, -24]))!));
    // Dark beside it and behind: only the line's own tiles are lit, and not the tile he stands on.
    stand(r, [-26, -20], W);
    const me = rook(r).pos;
    expect(r.inBeam(me)).toBe(false);
    expect(r.inBeam(pt(me.x - 1, me.y))).toBe(true);
    expect(r.inBeam(pt(me.x - 8, me.y))).toBe(true);
    expect(r.inBeam(pt(me.x - 9, me.y))).toBe(false);
    expect(r.inBeam(pt(me.x + 1, me.y))).toBe(false);
    for (let k = 0; k <= 8; k++) for (const dy of [-1, 1]) expect(r.inBeam(pt(me.x - k, me.y + dy)), `beside, ${k} along`).toBe(false);
    expect(r.run1View().dark).toBe(true);
    expect(r.botView().dark).toBe(true);
    expect(r.pools().some((p) => p.x === me.x && p.y === me.y)).toBe(false);
    // Three wide (the dial): the tiles beside the line are lit too.
    RUN9.beam.width = 3;
    expect(beamRadius(3)).toBeGreaterThanOrEqual(1);
    expect(r.inBeam(pt(me.x - 3, me.y + 1))).toBe(true);
    expect(r.inBeam(pt(me.x - 3, me.y + 2))).toBe(false);
    expect(r.cityView().lantern!.width).toBe(3);
    RUN9.beam.width = 1;
    // Shut: no beam, no light of his at all.
    key();
    expect(r.state.shard).toBe(false);
    expect(r.state.beam).toEqual([]);
    expect(r.cityView().lantern!.beam).toBe(0);
    expect(r.cityView().shard.shown).toBe(false);
    expect(r.inBeam(pt(me.x - 1, me.y))).toBe(false);
    key();
    expect(r.state.beam.length).toBe(8);
  });

  it("pulls go along the beam only: a light in it comes over the barricade to his feet, and one pull draws both; shut, or facing away, nothing is pulled", () => {
    quiet();
    const { r, pull, key } = room(4), me = rook(r);
    stand(r, [-42, -28], N);
    expect(r.botView().wisps.filter((w) => w.lit).map((w) => w.id)).toEqual([0, 1]);
    // Shut: he can't pull.
    key();
    pull(0);
    r.onTick();
    expect(me.action.kind).toBe("idle");
    expect(at(r, 0)).toEqual([-42, -34]);
    // Open, facing them: the pull takes hold, and both come to the tile he stands on.
    key();
    pull(0);
    r.onTick();
    expect(me.action).toEqual({ kind: "staff", wisp: 0 });
    const n = run(r, () => me.action.kind !== "staff", 20);
    expect(at(r, 0)).toEqual([-42, -28]);
    expect(at(r, 1)).toEqual([-42, -28]);
    expect(n).toBeLessThanOrEqual(8);
    expect(game(r).twin.has(ROOK_ID)).toBe(false);
    // The lights at his feet light him: he is not dark while he stands with them.
    expect(r.run1View().dark).toBe(false);
    // A light that is not in the beam is not pulled, however near: the two round the corner, with him facing the wall.
    lay(r, 2, [-40, -28]);
    stand(r, [-42, -28], N);
    expect(r.inBeam(game(r).wisps[2]!.pos)).toBe(false);
    r.bot = () => ({ action: { kind: "staff", wisp: 2 } });
    ticks(r, 3);
    r.bot = null;
    expect(at(r, 2)).toEqual([-40, -28]);
    expect(me.action.kind).toBe("idle");
    expect(cityXY(me.pos)).toEqual([-42, -28]);
    expect(me.facing).toEqual(N);
  });

  it("aiming: a tap on a light that is not in the beam turns him to it where he stands, which shuts the lantern (aim.open 0); he opens it and pulls. Not while he walks", () => {
    quiet();
    RUN9.aim.open = 0;
    const { r, send, pull, key } = room(5), me = rook(r);
    stand(r, [-42, -28], E);
    expect(r.state.shard).toBe(true);
    pull(1);
    expect(me.facing).toEqual(N);
    expect(r.state.shard).toBe(false);
    expect(me.action.kind).toBe("idle");
    ticks(r, 2);
    expect(at(r, 1)).toEqual([-42, -36]);
    key();
    pull(1);
    r.onTick();
    expect(me.action).toEqual({ kind: "staff", wisp: 1 });
    // Turning away drops the pull, and shuts the lantern again.
    expect(r.aim(cityTile([-34, -28]))).toBe(true);
    expect(me.facing).toEqual(E);
    expect(me.action.kind).toBe("idle");
    expect(r.state.shard).toBe(false);
    // Already facing it: nothing to do. The same tile: nothing to face.
    expect(r.aim(cityTile([-36, -28]))).toBe(false);
    expect(r.aim(me.pos)).toBe(false);
    // The nearest of the eight ways.
    expect(face8(pt(0, 0), pt(5, -1))).toEqual(E);
    expect(face8(pt(0, 0), pt(5, -4))).toEqual(pt(1, -1));
    expect(face8(pt(0, 0), pt(-1, 7))).toEqual(S);
    expect(face8(pt(3, 3), pt(3, 3))).toBeNull();
    // Walking, he faces the way he goes: a tap on a light does not turn him.
    key();
    send({ t: "act", action: { kind: "walk", to: cityTile([-36, -28]) } });
    ticks(r, 2);
    expect(me.facing).toEqual(E);
    expect(r.aim(cityTile([-42, -34]))).toBe(false);
    pull(0);
    expect(me.facing).toEqual(E);
    expect(r.state.shard).toBe(true);
    // aim.open 1 (the dial): the turn leaves the lantern open, and the same tap takes hold.
    RUN9.aim.open = 1;
    const b = room(5), me2 = rook(b.r);
    stand(b.r, [-42, -28], E);
    b.pull(1);
    expect(me2.facing).toEqual(N);
    expect(b.r.state.shard).toBe(true);
    b.r.onTick();
    expect(me2.action).toEqual({ kind: "staff", wisp: 1 });
    run(b.r, () => me2.action.kind !== "staff", 12);
    expect(at(b.r, 1)).toEqual([-42, -28]);
  });

  it("by the brazier with a light in it his warmth comes back a mark at a time; with none in it, it does not; and a turn leaves the lantern open", () => {
    quiet();
    const { r, send } = room(5), g = r.state.game, me = rook(r);
    expect(RUN9.aim.open).toBe(1);
    send({ t: "aim", turn: 1 });
    expect(r.state.shard).toBe(true);
    const by = { x: Math.round(r.state.brazier.x) + 1, y: Math.round(r.state.brazier.y) };
    me.pos = me.prev = by;
    (r as unknown as { warmth: number }).warmth = 1;
    ticks(r, RUN9.mend.ticks * 2);
    expect(r.state.warmth).toBe(1);
    g.scores[0] = 1;
    ticks(r, RUN9.mend.ticks);
    expect(r.state.warmth).toBe(2);
    ticks(r, RUN9.mend.ticks);
    expect(r.state.warmth).toBe(3);
    ticks(r, RUN9.mend.ticks * 2);
    expect(r.state.warmth).toBe(RUN9.warmth);
  });

  it("the lantern shut: he pulls a near light with no water between; one over water is not pulled, and a tap on it brings his thought, not twice at once", () => {
    quiet();
    const said: { who: string; text: string; thought?: boolean; quiet?: boolean; draft?: boolean }[] = [];
    const r = new Run9Room({ every: () => () => {} }, () => 5);
    const link = r.connect((m) => m.t === "say" && said.push(...m.lines)), send = (m: object) => link.message(JSON.stringify(m));
    send({ t: "hello" });
    const g = r.state.game, me = rook(r), b = g.board, w = g.wisps[0]!, W = g.wisps[1]!;
    send({ t: "fight", shard: true });
    expect(r.state.shard).toBe(false);
    // A dry light three tiles off on open ground: it comes.
    const dry = [[3, 0], [-3, 0], [0, 3], [0, -3]].map(([x, y]) => pt(me.pos.x + x!, me.pos.y + y!)).find((q) => b.passable(q, Mover.Wisp) && b.canSee(me.pos, q) && !b.lineTiles(q, me.pos).some((t) => g.lawWater(t)))!;
    w.pos = w.prev = dry;
    w.target = null;
    send({ t: "act", action: { kind: "staff", wisp: w.id } });
    r.onTick();
    expect(me.action).toEqual({ kind: "staff", wisp: w.id });
    send({ t: "act", action: { kind: "idle" } });
    r.onTick();
    // One with water between: no pull, and his thought.
    let wet: { me: Pt; at: Pt } | null = null;
    for (const [dx, dy] of [[1, 0], [0, 1]]) for (const n of [2, 3, 4, 5, 6, 7]) for (let y = 0; y < b.height - 8 && !wet; y++) for (let x = 0; x < b.width - 8 && !wet; x++) {
      const a = pt(x, y), z = pt(x + dx! * n, y + dy! * n);
      if (b.passable(a, Mover.Walker) && b.passable(z, Mover.Wisp) && !g.lawWater(a) && !g.lawWater(z) && b.lineTiles(z, a).some((t) => g.lawWater(t))) wet = { me: a, at: z };
    }
    expect(wet).not.toBeNull();
    me.pos = me.prev = wet!.me;
    W.pos = W.prev = wet!.at;
    W.target = null;
    send({ t: "act", action: { kind: "staff", wisp: W.id } });
    r.onTick();
    expect(me.action.kind).not.toBe("staff");
    expect(said.filter((l) => l.text === RUN9_WATER_THOUGHT.text)).toEqual([expect.objectContaining({ who: "Rook", thought: true, quiet: true })]);
    send({ t: "act", action: { kind: "staff", wisp: W.id } });
    expect(said.filter((l) => l.text === RUN9_WATER_THOUGHT.text).length).toBe(1);
    expect(RUN9_WATER_THOUGHT.text).toBe("It's across the water... her light is shut in the lantern.");
  });

  it("the beam's dials: hold 1 draws one light at a time, feet 0 stops it a tile short of him, pull 1 is the engine's own speed", () => {
    quiet();
    const drawn = () => {
      const { r, pull } = room(6), me = rook(r);
      stand(r, [-42, -28], N);
      pull(1);
      r.onTick();
      const n = run(r, () => me.action.kind !== "staff", 30);
      return { n, a: at(r, 0), b: at(r, 1) };
    };
    const both = drawn();
    expect([both.a, both.b]).toEqual([[-42, -28], [-42, -28]]);
    RUN9.beam.hold = 1;
    const one = drawn();
    expect([one.a, one.b]).toEqual([[-42, -34], [-42, -28]]);
    RUN9.beam.hold = 2;
    // feet 0: every other pull's rule, the light stops on the tile in front of him (here, the barricade's), and he holds it there.
    RUN9.beam.feet = 0;
    const { r, pull } = room(6), me = rook(r);
    stand(r, [-42, -28], N);
    pull(0);
    ticks(r, 12);
    expect(at(r, 0)).toEqual([-42, -29]);
    expect(me.action.kind).toBe("staff");
    RUN9.beam.feet = 1;
    // pull 1 (read at the round's start): the same pull takes about twice as long.
    RUN9.beam.pull = 1;
    const slow = drawn();
    expect([slow.a, slow.b]).toEqual([[-42, -28], [-42, -28]]);
    expect(slow.n).toBeGreaterThan(both.n + 2);
  });

  it("a route, in order: a light drawn to a corner rests there and is drawn again from the next one in, leg by leg from each alley's end to the brazier, where it is banked", () => {
    for (const [i, l] of P9.lights.entries()) {
      if (l.alley === "north-far") continue; // the flooded one has its own tests
      quiet();
      const { r, pull } = room(7), me = rook(r), g = game(r), w = g.wisps[i]!;
      let legs = 0;
      for (let from = nextStand(w.pos); from && !g.away.has(w.id); from = nextStand(w.pos)) {
        expect(++legs, l.alley).toBeLessThanOrEqual(5);
        stand(r, cityXY(from), face8(from, w.pos)!);
        if (!r.state.shard) r.turnKey();
        expect(r.inBeam(w.pos), `${l.alley} leg ${legs}`).toBe(true);
        pull(w.id);
        r.onTick();
        expect(me.action, `${l.alley} leg ${legs}`).toEqual({ kind: "staff", wisp: w.id });
        run(r, () => me.action.kind !== "staff" || g.away.has(w.id), 14);
        if (!g.away.has(w.id)) expect(cityXY(w.pos), `${l.alley} leg ${legs}`).toEqual(cityXY(from));
      }
      // On the yard's tile it is inside the brazier's rim: banked a moment later.
      expect(g.board.inBankZone(w.pos), l.alley).toBe(true);
      run(r, () => g.away.has(w.id), 6);
      expect(g.away.has(w.id), l.alley).toBe(true);
      expect(r.state.banks, l.alley).toBe(1);
      // One leg out of its side alley, then one for each leg of its route home.
      expect(legs, l.alley).toBe(standOn(cityTile(l.stand))!.out + 1);
    }
  });

  it("the water crossing (R16): the lantern's first pull over water opens its window as it takes hold, and both lights come over to him; then it recharges", () => {
    quiet();
    const { r, pull } = room(8), g = game(r), me = rook(r);
    r.debug("water");
    expect(cityXY(me.pos)).toEqual([-28, -40]);
    expect(me.facing).toEqual(W);
    expect(r.state.water).toBe("ready");
    expect(r.state.first).toBeNull();
    expect(g.waterLight).toBeNull();
    const warmth = r.state.warmth;
    pull(4);
    const states: string[] = [], seen: XY[] = [];
    for (let i = 0; i < 40; i++) {
      r.onTick();
      const w = r.cityView().lantern!.water;
      states.push(w.state);
      if (w.state === "open") expect(g.waterLight).toBe(ROOK_ID);
      else expect(g.waterLight).toBeNull();
      expect(w.of).toBe(w.state === "recharging" ? RUN9.water.recharge : RUN9.water.hold);
      for (const id of [4, 5]) if (g.board.tile(g.wisps[id]!.pos) === Tile.Water) seen.push(at(r, id));
    }
    // Where and when: the light it took hold of, on the far side.
    expect(r.state.first).toEqual({ tick: 1, ...cityTile([-34, -40]) });
    expect(r.cityView().lantern!.water.first).toEqual(r.state.first);
    // Both were seen over the water, and both are at his feet on the near side.
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(at(r, 4)).toEqual([-28, -40]);
    expect(at(r, 5)).toEqual([-28, -40]);
    // The window is its dial's length (the tick it opens is the first), then the recharge is its dial's, then ready.
    const open = states.filter((s) => s === "open").length, re = states.filter((s) => s === "recharging").length;
    expect(open).toBe(RUN9.water.hold - 1);
    expect(re).toBe(RUN9.water.recharge);
    expect(states.join(" ")).toBe([...Array(open).fill("open"), ...Array(re).fill("recharging"), ...Array(40 - open - re).fill("ready")].join(" "));
    // It costs nothing.
    expect(r.state.warmth).toBe(warmth);
    expect(r.state.banks).toBe(0);
    expect(r.state.game.tick).toBe(40);
  });

  it("while it recharges, water stops a pull at the far bank; when the lantern is ready again the same pull carries it over", () => {
    quiet();
    const { r, pull } = room(9), me = rook(r);
    r.debug("water");
    pull(4);
    r.onTick();
    run(r, () => r.state.water === "recharging" && me.action.kind !== "staff", 20);
    expect(r.state.water).toBe("recharging");
    // Another light on the far side, pulled while it recharges.
    lay(r, 0, [-35, -40]);
    pull(0);
    r.onTick();
    expect(me.action).toEqual({ kind: "staff", wisp: 0 });
    run(r, () => r.botView().water.left <= 2, 30);
    expect(r.state.water).toBe("recharging");
    expect(at(r, 0)).toEqual([-33, -40]);
    expect(me.action.kind).toBe("staff");
    run(r, () => me.action.kind !== "staff", 12);
    expect(at(r, 0)).toEqual([-28, -40]);
    // The round's first crossing is still the first.
    expect(r.state.first).toEqual({ tick: 1, ...cityTile([-34, -40]) });
  });

  it("water.hold 0: the lantern never carries over water, and a pull stops at the bank; a short hold leaves a light over the water until it has recharged", () => {
    quiet();
    RUN9.water.hold = 0;
    const a = room(10);
    a.r.debug("water");
    a.pull(4);
    ticks(a.r, 30);
    expect(a.r.state.first).toBeNull();
    expect(a.r.state.water).toBe("ready");
    expect(game(a.r).waterLight).toBeNull();
    expect(at(a.r, 4)).toEqual([-33, -40]);
    expect(at(a.r, 5)).toEqual([-33, -40]);
    RUN9.water.hold = 2;
    const b = room(10), g = game(b.r);
    b.r.debug("water");
    b.pull(4);
    ticks(b.r, 10);
    expect(b.r.state.first).toEqual({ tick: 1, ...cityTile([-34, -40]) });
    expect(b.r.state.water).toBe("recharging");
    expect(g.board.tile(g.wisps[4]!.pos)).toBe(Tile.Water);
    expect(at(b.r, 5)).toEqual([-33, -40]);
    run(b.r, () => rook(b.r).action.kind !== "staff", 60);
    expect(at(b.r, 4)).toEqual([-28, -40]);
  });

  it("banking at the brazier: a light drawn onto the yard's tile is banked; the brazier's pool grows, it flares, and a mark of warmth comes back", () => {
    quiet();
    const { r, pull } = room(11), g = game(r), me = rook(r);
    r.debug("dark");
    expect(r.state.warmth).toBe(1);
    expect(r.state.brazierPool).toBe(RUN9.brazier.low);
    lay(r, 6, P9.routes.north[0]!);
    stand(r, cityXY(yardStand("north")), N);
    pull(6);
    run(r, () => r.state.banks > 0, 12);
    expect(r.state.banks).toBe(1);
    expect(g.away.has(6)).toBe(true);
    expect(r.state.fed).toBe(g.tick);
    expect(r.state.warmth).toBe(1 + RUN9.warmthBack);
    expect(me.action.kind).toBe("idle");
    const L = r.cityView().lantern!;
    expect(L).toMatchObject({ banks: 1, need: RUN9.need, fed: g.tick, brazier: { lit: 1 / RUN9.need, r: +(RUN9.brazier.low + (RUN9.brazier.pool - RUN9.brazier.low) / RUN9.need).toFixed(2) } });
    expect(r.state.brazierPool).toBeCloseTo(RUN9.brazier.low + (RUN9.brazier.pool - RUN9.brazier.low) / RUN9.need);
    expect(r.pools()).toContainEqual({ ...r.state.brazier, r: r.state.brazierPool });
    // Warmth never goes over its marks.
    lay(r, 7, P9.routes.north[0]!);
    pull(7);
    run(r, () => r.state.banks > 1, 12);
    lay(r, 8, P9.routes.north[0]!);
    pull(8);
    run(r, () => r.state.banks > 2, 12);
    expect(r.state.banks).toBe(3);
    expect(r.state.warmth).toBe(RUN9.warmth);
    // A light is banked only inside the brazier's rim: one resting at an alley's mouth is not.
    lay(r, 9, P9.routes.west[0]!);
    ticks(r, 6);
    expect(r.state.banks).toBe(3);
    expect(g.away.has(9)).toBe(false);
  });

  it("refill: the spots fill again together, after the last light is banked (1); or each by itself after its pause (0)", () => {
    const bank = (r: Run9Room, pull: (w: number) => void, id: number) => {
      const was = r.state.banks;
      lay(r, id, P9.routes.north[0]!);
      stand(r, cityXY(yardStand("north")), N);
      if (!r.state.shard) r.turnKey();
      pull(id);
      run(r, () => r.state.banks > was, 12);
      expect(r.state.banks).toBe(was + 1);
    };
    quiet();
    RUN9.need = 99;
    const a = room(12), g = game(a.r);
    bank(a.r, a.pull, 0);
    ticks(a.r, RUN9.respawnPause + 10);
    expect(g.away.has(0)).toBe(true);
    for (let id = 1; id < 10; id++) bank(a.r, a.pull, id);
    expect(g.away.size).toBe(10);
    run(a.r, () => g.away.size === 0, RUN9.respawnPause + 4);
    expect(g.wisps.map((w) => cityXY(w.pos))).toEqual(P9.lights.map((l) => [...l.at]));
    expect(a.r.state.banks).toBe(10);
    RUN9.refill = 0;
    const b = room(12);
    bank(b.r, b.pull, 0);
    run(b.r, () => !game(b.r).away.has(0), RUN9.respawnPause + 4);
    expect(at(b.r, 0)).toEqual([...P9.lights[0]!.at]);
  });

  it("the win: the last light banked lights the brazier; the picture holds on it, nothing more can be done, and the run is done", () => {
    quiet();
    const { r, send, pull } = room(13), me = rook(r);
    let rounds = 0;
    r.onRound = () => rounds++;
    r.debug("near");
    expect(r.state.banks).toBe(RUN9.need - 1);
    expect(r.state.end).toBeNull();
    expect(r.botView().wisps.find((w) => w.id === 0)).toMatchObject({ lit: true, home: false });
    pull(0);
    run(r, () => !!r.state.end, 12);
    expect(r.state.end).not.toBeNull();
    expect(r.state.banks).toBe(RUN9.need);
    const v = r.cityView(), mid = cityTile(P9.brazier);
    expect(v.end).toEqual({ at: r.state.end!.at, part: "hold", look: mid });
    expect(v.lantern).toMatchObject({ beam: 0, banks: RUN9.need, brazier: { lit: 1, r: RUN9.brazier.pool } });
    expect(v.why).toBeUndefined();
    expect(r.run1View().shades).toEqual([]);
    expect(r.run1View().end).toEqual({ at: r.state.end!.at });
    // The dark's pools are the ones about the brazier now, the brazier's own first.
    expect(r.duskView().pools[0]).toEqual({ ...mid, r: RUN9.brazier.pool });
    // Held: no walking, no key.
    const was = { ...me.pos };
    send({ t: "act", action: { kind: "walk", to: cityTile([-22, -17]) } });
    send({ t: "fight", shard: true });
    let n = 0;
    while (!r.state.end!.done && n < 40) (r.onTick(), n++);
    expect(n).toBe(RUN9.end.hold);
    expect(me.pos).toEqual(was);
    expect(r.state.shard).toBe(true);
    expect(r.run1View().end).toEqual({ at: r.state.end!.at, done: true });
    const tick = game(r).tick;
    r.onTick();
    expect(game(r).tick).toBe(tick);
    expect(r.state.tries).toBe(0);
    expect(rounds).toBe(0);
  });

  it("lost by the bell: one warning, the tower's bell with the brazier unlit, a moment on the tower, the black, and the round again from the start", () => {
    const { r, send, key } = room(14), me = rook(r);
    stand(r, [-22, -17], N);
    // Under the doorway's light all night, the lantern shut: nothing reaches him.
    stand(r, P.doors.warehouse.stand, N);
    key();
    run(r, () => RUN9.glass - game(r).tick === RUN9.warn, RUN9.glass);
    expect(r.cityView().warned).toBe(game(r).tick);
    expect(r.cityView().lantern!.tower.rung).toBeUndefined();
    run(r, () => r.state.rung >= 0, RUN9.glass);
    expect(game(r).tick).toBe(RUN9.glass);
    expect(r.state.rung).toBe(RUN9.glass);
    expect(r.state.warmth).toBe(RUN9.warmth);
    expect(r.cityView()).toMatchObject({ left: 0, lantern: { tower: { ...cityTile(P9.bellTower), rung: RUN9.glass } } });
    expect(r.state.closing).toBe(-1);
    // Held on the tower: nothing he does counts.
    send({ t: "act", action: { kind: "walk", to: cityTile([-22, -17]) } });
    key();
    expect(r.state.shard).toBe(false);
    const n = run(r, () => r.state.closing >= 0, 20);
    expect(n).toBe(RUN9.bellTicks);
    expect(me.action.kind).toBe("idle");
    expect(r.state.why).toBe("bell");
    expect(r.cityView().why).toBe("bell");
    expect(r.run1View().closing).toBe(r.state.closing);
    // The black, then the round again: everything as at the start.
    run(r, () => r.state.tries === 1, 40);
    expect(r.state).toMatchObject({ tries: 1, warmth: RUN9.warmth, shard: true, closing: -1, why: null, end: null, banks: 0, water: "ready", first: null, rung: -1, fed: -1, face: N });
    expect(game(r).tick).toBeLessThan(3);
    expect(cityXY(rook(r).pos)).toEqual([...P9.start.rook]);
    expect(game(r).wisps.map((w) => cityXY(w.pos))).toEqual(P9.lights.map((l) => [...l.at]));
    expect(game(r).board.center).toEqual(cityTile(P9.brazier));
    expect(r.cityView().left).toBeGreaterThan(RUN9.glass - 3);
    expect(r.cityView().lantern!.tower.rung).toBeUndefined();
  });

  it("lost by warmth: a nightshade beside or behind him in the dark takes hold, a mark at a time, even with the lantern open; then the black and the round again", () => {
    const { r } = room(15);
    RUN9.glass = 9999;
    stand(r, [-30, -20], W);
    const me = rook(r), s = r.state.shades[0]!;
    for (const o of r.state.shades) if (o !== s) o.gone = true, (o.home = cityTile([40, -40]));
    // Behind him: the beam is open, ahead, and does nothing for his back.
    Object.assign(s, { x: me.pos.x + 1, y: me.pos.y, gone: false, on: false });
    expect(r.state.shard).toBe(true);
    expect(r.run1View().dark).toBe(true);
    let marks = 0, n = 0;
    while (r.state.closing < 0 && n < 40) {
      Object.assign(s, { x: me.pos.x + 1, y: me.pos.y, gone: false });
      r.onTick();
      n++;
      if (r.run1View().marked === game(r).tick) marks++;
    }
    expect(marks).toBe(RUN9.warmth);
    expect(n).toBe(1 + RUN9.shades.again * (RUN9.warmth - 1));
    expect(r.state.warmth).toBe(0);
    expect(r.state.why).toBe("warmth");
    expect(r.cityView().why).toBe("warmth");
    run(r, () => r.state.tries === 1, 40);
    expect(r.state).toMatchObject({ tries: 1, warmth: RUN9.warmth, shard: true, closing: -1, why: null, banks: 0 });
    expect(cityXY(rook(r).pos)).toEqual([...P9.start.rook]);
    expect(r.state.shades.length).toBe(RUN9.shades.count);
  });

  it("light snuffs them: one the beam is on takes no hold, and goes to the dark at least shades.back from him; with a light at his feet none takes hold", () => {
    const { r } = room(16);
    stand(r, [-30, -20], W);
    const me = rook(r), s = r.state.shades[0]!;
    for (const o of r.state.shades) if (o !== s) o.gone = true, (o.home = cityTile([40, -40]));
    for (let i = 0; i < 12; i++) {
      // In front of him, on the beam's first tile.
      Object.assign(s, { x: me.pos.x - 1, y: me.pos.y, gone: false, on: false });
      r.onTick();
      expect(r.state.warmth).toBe(RUN9.warmth);
      expect(s.on).toBe(false);
      if (!s.gone) {
        expect(Math.hypot(s.x - me.pos.x, s.y - me.pos.y)).toBeGreaterThan(RUN9.shades.back);
        expect(r.inBeam(s)).toBe(false);
        expect(":w").toContain(letter(s));
      }
    }
    // A light at his feet: he is lit, and one beside him does nothing.
    lay(r, 0, [-30, -20]);
    expect(r.run1View().dark).toBe(false);
    for (let i = 0; i < 12; i++) {
      Object.assign(s, { x: me.pos.x + 1, y: me.pos.y, gone: false, on: false });
      r.onTick();
    }
    expect(r.state.warmth).toBe(RUN9.warmth);
  });

  it("the stand-in finishes the run inside the glass, by every alley and over the water; the nightshades' own places are in the alleys, and none is ever in light", () => {
    for (const seed of [21, 22, 23]) {
      const { r } = room(seed);
      r.auto = true;
      for (const s of r.state.shades) expect(":w", `seed ${seed}`).toContain(letter(s.home));
      const homes = new Set<number>(), stands = new Set<string>();
      let crossed = false;
      const n = run(r, () => {
        if (r.state.end) return true;
        const pools = r.pools();
        for (const s of r.run1View().shades) {
          expect(pools.some((p) => Math.hypot(p.x - s.x, p.y - s.y) <= p.r), `seed ${seed} tick ${game(r).tick}: ${cityXY(pt(s.x, s.y))} is lit`).toBe(false);
        }
        const me = rook(r);
        if (me.action.kind === "staff") stands.add(cityXY(me.pos).join());
        for (const w of game(r).wisps) if (game(r).board.tile(w.pos) === Tile.Water && !game(r).away.has(w.id)) crossed = true;
        r.botView().wisps.filter((w) => !w.home).forEach((w) => homes.add(w.id));
        return false;
      }, RUN9.glass + 5);
      expect(r.state.end, `seed ${seed}`).not.toBeNull();
      expect(n, `seed ${seed}`).toBeLessThan(RUN9.glass);
      expect(r.state.tries).toBe(0);
      expect(r.state.banks).toBe(RUN9.need);
      // Every light left its spot, the flooded alley's two over the water, drawn from that alley's mouth.
      expect(homes.size).toBe(10);
      expect(crossed).toBe(true);
      expect(r.state.first).toMatchObject(cityTile([-34, -40]));
      for (const bar of Object.values(P9.bars)) expect(stands.has(bar.from.join()), `seed ${seed}: drew from ${bar.from}`).toBe(true);
    }
  });

  it("the dark's pools: the doorway and each loose light, the beam's tiles while it is open, never his own tile; 16 at most go to the page", () => {
    const { r, key } = room(17), me = rook(r);
    // The brazier, cold, with its low glow; the doorway, ten lights, seven tiles of beam.
    expect(r.pools().length).toBe(1 + 1 + 10 + 7);
    const d = r.duskView();
    expect(d.pools.length).toBe(16);
    expect(d.sky).toBe(RUN9.sky);
    expect(d.pools.filter((p) => p.r === beamRadius(1)).length).toBe(7);
    expect(d.pools.some((p) => p.r === RUN9.door.pool)).toBe(true);
    expect(d.pools.some((p) => p.x === me.pos.x && p.y === me.pos.y)).toBe(false);
    key();
    expect(r.pools().length).toBe(12);
    expect(r.pools().every((p) => p.r === RUN9.glow || p.r === RUN9.door.pool || p.r === RUN9.brazier.low)).toBe(true);
    expect(r.storyView().dusk).toEqual(r.duskView());
    RUN9.door.pool = 0;
    expect(r.pools().length).toBe(11);
    expect(r.cityView().doors![0]!.r).toBe(0);
  });

  it("the debug page's hooks: restart, near, water, dark, lose, win, pause", () => {
    quiet();
    const { r } = room(18);
    ticks(r, 10);
    r.debug("near");
    expect(r.state.banks).toBe(RUN9.need - 1);
    expect(cityXY(rook(r).pos)).toEqual([-20, -20]);
    expect(at(r, 0)).toEqual([...P9.routes.north[0]!]);
    expect(r.inBeam(game(r).wisps[0]!.pos)).toBe(true);
    r.debug("restart");
    expect(r.state).toMatchObject({ tries: 1, banks: 0 });
    r.turnKey();
    r.debug("water");
    expect(r.state).toMatchObject({ shard: true, water: "ready", face: W });
    expect(r.state.beam.length).toBe(8);
    r.debug("dark");
    expect(r.state.warmth).toBe(1);
    r.debug("lose");
    expect(r.state.rung).toBeGreaterThanOrEqual(0);
    run(r, () => r.state.tries === 2, 40);
    expect(r.state.tries).toBe(2);
    r.debug("win");
    expect(r.state.end).not.toBeNull();
    expect(r.state.banks).toBe(RUN9.need);
    r.dbg.paused = true;
    const tick = game(r).tick;
    r.onTick();
    expect(game(r).tick).toBe(tick);
  });

  it("turning where he stands: a tap on the next tile turns him first and walks the second time, a key turns him one way round, and aim faces a way; none of it steps", () => {
    quiet();
    RUN9.aim.open = 0;
    const { r, send } = room();
    const me = rook(r), here = { ...me.pos };
    stand(r, cityXY(here), pt(0, -1));
    const tap = (dx: number, dy: number) => send({ t: "act", action: { kind: "walk", to: pt(here.x + dx, here.y + dy) } });
    send({ t: "aim", turn: 1 });
    expect(me.facing).toEqual(pt(1, -1));
    send({ t: "aim", turn: -1 });
    send({ t: "aim", turn: -1 });
    expect(me.facing).toEqual(pt(-1, -1));
    send({ t: "aim", x: 0, y: 1 });
    expect(me.facing).toEqual(pt(0, 1));
    ticks(r, 3);
    expect(me.pos).toEqual(here);
    // A tap on the tile to his east: a turn, and he has not moved. The same tap again is a walk.
    tap(1, 0);
    expect(me.facing).toEqual(pt(1, 0));
    expect(me.path.length).toBe(0);
    ticks(r, 2);
    expect(me.pos).toEqual(here);
    // A turn shuts an open lantern (aim.open 0).
    send({ t: "fight", shard: true });
    expect(r.state.shard).toBe(true);
    send({ t: "aim", turn: 1 });
    expect(r.state.shard).toBe(false);
    // With the dial off, the tap walks as it always did.
    RUN9.aim.tap = 0;
    const f = { ...me.facing };
    tap(0, -1);
    expect(me.action.kind === "walk" || me.path.length > 0 || same2(me.facing, f)).toBe(true);
  });

  it("?rec=1: a recording of walks, taps on lights, the lantern's key, a dial changed on the debug page, a restart and the stand-in replays tick for tick", () => {
    const r = new Run9Room({ every: () => () => {} }, () => 4242);
    r.record();
    const link = r.connect(() => {}), send = (m: object) => link.message(JSON.stringify(m));
    send({ t: "hello" });
    const spots: XY[] = [[-26, -20], [-34, -20], [-34, -28], [-42, -28], [-20, -24], [-20, -32], [-28, -32], [-28, -40], [-10, -22], [-10, -29], [-22, -17]];
    for (let i = 0; i < 400; i++) {
      const g = game(r);
      const mine = i < 190;
      if (mine && i % 13 === 0) send({ t: "act", action: { kind: "walk", to: cityTile(spots[(i / 13) % spots.length | 0]!) } });
      if (mine && i % 7 === 5) send({ t: "act", action: { kind: "staff", wisp: (i * 3) % g.wisps.length }, toggleMode: i % 91 === 5 });
      if (mine && i % 19 === 9) send({ t: "fight", shard: true });
      if (mine && i % 23 === 11) send({ t: "aim", turn: i % 2 ? 1 : -1 });
      if (mine && i % 29 === 3) send({ t: "act", action: { kind: "walk", to: pt(Math.round(rook(r).pos.x) + 1, Math.round(rook(r).pos.y)) } });
      if (i === 70) r.debug("water");
      if (i === 72) send({ t: "act", action: { kind: "staff", wisp: 4 } });
      if (i === 100) RUN9.water.recharge = 9;
      if (i === 150) r.debug("restart");
      if (i === 190) r.auto = true;
      r.onTick();
    }
    const rec = JSON.parse(JSON.stringify(r.rec)) as Run9Recording;
    expect(rec.run).toBe(9);
    expect(rec.steps).toBeGreaterThan(300);
    expect(rec.seeds.length).toBeGreaterThanOrEqual(3);
    expect(rec.dialChanges.length).toBe(1);
    expect((rec.dials as typeof RUN9).water.recharge).toBe(20);
    expect(rec.events.some((e) => "debug" in e)).toBe(true);
    expect(rec.events.some((e) => "auto" in e)).toBe(true);
    // The frames carry the run's own: the way he faces, the lights banked, the water's state.
    expect(new Set(rec.frames.map((f) => JSON.stringify(f.face))).size).toBeGreaterThan(2);
    expect(new Set(rec.frames.map((f) => f.water))).toEqual(new Set(["ready", "open", "recharging"]));
    expect(rec.frames.some((f) => f.shard === false)).toBe(true);
    expect(rec.frames.some((f) => (f.banks as number) > 0)).toBe(true);
    setDials(RUN9, JSON.parse(DIALS));
    const frames: string[] = [];
    const again = replayRun9(rec, (q) => {
      const me = rook(q).pos, f = q.state.face;
      frames.push(JSON.stringify([q.state.tries, game(q).tick, [me.x, me.y], q.state.shard, q.state.warmth, [f.x, f.y], q.state.banks, q.state.water]));
    });
    expect(frames).toEqual(rec.frames.map((f) => JSON.stringify([f.round, f.tick, f.rook, f.shard, f.warmth, f.face, f.banks, f.water])));
    expect(game(again).wisps.map((w) => [w.pos.x, w.pos.y])).toEqual(game(r).wisps.map((w) => [w.pos.x, w.pos.y]));
    expect(again.state.shades.map((s) => [s.x, s.y])).toEqual(r.state.shades.map((s) => [s.x, s.y]));
    expect(again.state.first).toEqual(r.state.first);
  });

  it("a whole run by the stand-in, recorded, replays to the same end", () => {
    const r = new Run9Room({ every: () => () => {} }, () => 99);
    r.auto = true;
    r.record();
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    run(r, () => !!r.state.end?.done, RUN9.glass + 40);
    expect(r.state.end?.done).toBe(true);
    const rec = JSON.parse(JSON.stringify(r.rec)) as Run9Recording;
    expect(rec.auto).toBe(true);
    const again = replayRun9(rec);
    expect(again.state.end?.done).toBe(true);
    expect(game(again).tick).toBe(game(r).tick);
    expect(again.state.banks).toBe(RUN9.need);
    expect(again.state.first).toEqual(r.state.first);
    expect(rook(again).pos).toEqual(rook(r).pos);
  });
});

describe("run 9 on the page (client/city9-run.ts)", () => {
  /** A stand-in for the page's HUD row and body. */
  function page(touch = false) {
    const el = { dataset: {} as Record<string, string>, label: "", innerHTML: "", setAttribute(_k: string, v: string) { this.label = v; }, querySelector(q: string) { return this.innerHTML.includes(`class="${q.slice(1)}"`) ? {} : null; } };
    const g = globalThis as unknown as { document?: unknown };
    g.document = { getElementById: (id: string) => (id === "run2-pips" ? el : null), body: { classList: { contains: (c: string) => touch && c === "touch" } } };
    return el;
  }
  afterEach(() => delete (globalThis as unknown as { document?: unknown }).document);

  it("run 9 is a piece of Part 2 that plays, between the lantern's card and the hook's, with its line's id kept", () => {
    const i = PART2.findIndex((p) => p.id === "9");
    expect(PART2[i]).toEqual({ id: "9", name: RUN9_WORDS.piece, kind: "run", city: 9 });
    expect([PART2[i - 1]!.id, PART2[i + 1]!.id]).toEqual(["h3", "h4"]);
    expect(PART2.filter((p) => p.id === "9").length).toBe(1);
    const r = CITY9_RUN.make();
    expect(r).toBeInstanceOf(Run9Room);
    expect(r.run).toBe(9);
    expect(CITY9_RUN.dials).toBe(RUN9);
  });

  it("it is on the debug page, and ?p2= sets its dials (run9.path names it alone)", () => {
    expect(hasDebugRun(9)).toBe(true);
    const g = globalThis as unknown as { location?: unknown };
    try {
      g.location = { search: "?part2=9&p2=need:6,water.hold:4,run9.beam.width:3,run7.glass:5,shades.count:0,auto:1,nonsense:2" };
      expect(applyP2("9", RUN9)).toEqual([["auto", "1"], ["nonsense", "2"]]);
      expect([RUN9.need, RUN9.water.hold, RUN9.beam.width, RUN9.shades.count, RUN9.glass]).toEqual([6, 4, 3, 0, 270]);
      const { r } = room(30);
      expect(r.cityView().lantern).toMatchObject({ need: 6, width: 3 });
      expect(r.state.shades).toEqual([]);
    } finally {
      delete g.location;
    }
  });

  it("the HUD, in run 7's style: the title and the time to the bell, a pip a light at the brazier, his warmth, and the lantern over water", () => {
    quiet();
    const el = page(), { r, pull } = room(31);
    const hud = () => cityHud(r.cityView(), r.storyView().title, 500, r.run1View());
    expect(hud()).toBe("The shuttered lantern · 2:15");
    expect(el.label).toBe("Lights at the brazier: 0 of 10. Warmth: 3 of 3. Over water: ready");
    expect(el.innerHTML.match(/<i class="(lit)?"><\/i>/g)!.length).toBe(RUN9.need);
    expect(el.innerHTML.match(/<i class="lit"><\/i>/g)).toBeNull();
    expect(el.innerHTML.match(/<i class="on"><\/i>/g)!.length).toBe(3);
    expect(el.innerHTML).toContain('class="lights"');
    expect(el.innerHTML).toContain('class="warmth"');
    // Drawn again only when something it shows has changed.
    const was = el.innerHTML;
    el.innerHTML = was + " ";
    hud();
    expect(el.innerHTML).toBe(was + " ");
    // Main.ts draws run 1's row over it: ours is put back.
    el.innerHTML = "<i></i>";
    hud();
    expect(el.innerHTML).toBe(was);
    // Over the water.
    r.debug("water");
    pull(4);
    r.onTick();
    hud();
    expect(el.label).toBe("Lights at the brazier: 0 of 10. Warmth: 3 of 3. Over water: carrying");
    run(r, () => r.state.water === "recharging", 12);
    hud();
    expect(el.label).toContain("Over water: recharging");
    // One short, a mark of warmth gone.
    r.debug("near");
    r.debug("dark");
    expect(hud()).toMatch(/^The shuttered lantern · \d:\d\d$/);
    expect(el.label).toContain("Lights at the brazier: 9 of 10. Warmth: 1 of 3.");
    expect(el.innerHTML.match(/<i class="lit"><\/i>/g)!.length).toBe(9);
    expect(el.innerHTML.match(/<i class="on"><\/i>/g)!.length).toBe(1);
  });

  it("the key is the lantern's shutter, and his figure turns the way the lantern points", () => {
    page();
    const { r } = room(32), c = r.cityView();
    expect(city9Key(undefined, true)).toBeNull();
    expect(city9Key({ ...c, lantern: undefined }, true)).toBeNull();
    expect(city9Key(c, true)).toContain("Shut lantern");
    expect(city9Key(c, false)).toContain("Open lantern");
    expect(city9Key(c, true)).toContain("nowrap");
    page(true);
    expect(city9Key(c, true)!.replace(/<[^>]*>/g, "")).toBe("Shut lantern");
    expect(city9Key(c, false)!.replace(/<[^>]*>/g, "")).toBe("Open lantern");
    expect(city9Key(c, true)).not.toContain("nowrap");
    const snap = game(r).snapshot(), me = snap.players[0]!;
    expect(city9Looks(c, snap, ROOK_ID)).toEqual([{ id: ROOK_ID, x: me.x, y: me.y - 6 }]);
    expect(city9Looks(c, snap, 77)).toEqual([]);
    expect(city9Looks({ ...c, lantern: undefined }, snap, ROOK_ID)).toEqual([]);
  });

  it("at the bell the picture leaves him for the tower, holds there through the black, and is his again at the round's start; at the win it goes to the brazier", () => {
    quiet();
    const { r } = room(35), cam = { scale: 30, cx: 24.5, cy: 35.5, w: 1280, h: 800, compact: false };
    cityCam(cam, r.cityView());
    expect([cam.cx, cam.cy]).toEqual([24.5, 35.5]);
    expect(city9Cam(cam, r.cityView())).toBe(false);
    r.debug("lose");
    const tower = cityTile(P9.bellTower);
    for (let i = 0; i < 200; i++) cityCam(cam, r.cityView());
    expect(cam.cx).toBeCloseTo(tower.x + 0.5, 1);
    expect(cam.cy).toBeCloseTo(tower.y + 0.5 - CITY9_CAM.north, 1);
    run(r, () => r.state.closing >= 0, 10);
    expect(city9Cam(cam, r.cityView())).toBe(true);
    run(r, () => r.state.tries === 1, 40);
    // The page puts the picture on him each frame first; the run leaves it there again.
    [cam.cx, cam.cy] = [24.5, 35.5];
    cityCam(cam, r.cityView());
    expect([cam.cx, cam.cy]).toEqual([24.5, 35.5]);
    r.debug("win");
    const look = r.cityView().end!.look;
    for (let i = 0; i < 400; i++) cityCam(cam, r.cityView());
    expect(cam.cx).toBeCloseTo(look.x + 0.5, 1);
    expect(look).toEqual(cityTile(P9.brazier));
  });

  it("the bell is one stroke at the warning, then a stroke every few ticks over the last stretch only; nothing else in the run repeats, and none once the brazier is lit", () => {
    const { r, key } = room(33), rings: [number, number][] = [];
    stand(r, P.doors.warehouse.stand, N);
    key();
    const hear = () => cityBell(r.cityView(), game(r).tick, (level) => rings.push([game(r).tick, level]));
    run(r, () => (hear(), game(r).tick >= RUN9.glass - 1));
    expect(rings.filter(([, l]) => l === 0.3)).toEqual([[RUN9.glass - RUN9.warn, 0.3]]);
    const toll = rings.filter(([, l]) => l === 0.6);
    expect(toll.length).toBe(Math.floor(RUN9.bell.last / RUN9.bell.every));
    expect(toll.every(([t]) => RUN9.glass - t <= RUN9.bell.last && (RUN9.glass - t) % RUN9.bell.every === 0)).toBe(true);
    expect(rings.length).toBe(1 + toll.length);
    const w = room(34);
    run(w.r, () => game(w.r).tick >= RUN9.glass - RUN9.bell.last + 1);
    w.r.debug("win");
    const after: number[] = [];
    run(w.r, () => (cityBell(w.r.cityView(), game(w.r).tick, (l) => after.push(l)), !!w.r.state.end?.done), 60);
    expect(after.filter((l) => l === 0.6)).toEqual([]);
  });
});

describe("what a player of run 9 reads", () => {
  const FILES = ["src/engine/city9.ts", "src/server/city9.ts", "src/client/city9-run.ts", "src/client/city9-dress.ts"];
  const FORBIDDEN = /\b(bait|offer|give|gift|feed|fed\b)/i;
  /** Every string in a value, however deep. */
  const strings = (v: unknown): string[] => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : []);

  it("none of the words bait, offer, offering, give or feed; never \"you lost\" or \"sink\"; no exclamation marks; and no lines at all", () => {
    const el = { dataset: {} as Record<string, string>, label: "", innerHTML: "", setAttribute(_k: string, v: string) { this.label = v; }, querySelector: () => null };
    const g = globalThis as unknown as { document?: unknown };
    g.document = { getElementById: () => el, body: { classList: { contains: () => true } } };
    try {
      const read: string[] = [...strings(RUN9_WORDS), RUN9.title, PART2.find((p) => p.id === "9")!.name];
      // The HUD and the key through a whole round: the start, over the water, recharging, a light banked, one short, the bell, the black, the round again, the win.
      quiet();
      const { r, pull } = room(40);
      const look = () => {
        const c = r.cityView(), s = r.storyView();
        read.push(cityHud(c, s.title, 500, s.run1), el.label, ...[el.innerHTML, city9Key(c, true)!, city9Key(c, false)!].map((h) => h.replace(/<[^>]*>/g, " ")), s.run, s.title, s.note ?? "", ...strings({ ...c, why: undefined }));
      };
      look();
      r.debug("water");
      pull(4);
      for (let i = 0; i < 12; i++) (r.onTick(), look());
      r.debug("near");
      r.debug("dark");
      look();
      r.debug("lose");
      run(r, () => (look(), r.state.tries === 1), 40);
      r.debug("win");
      run(r, () => (look(), !!r.state.end?.done), 40);
      expect(new Set(read).size).toBeGreaterThan(8);
      for (const s of read) {
        expect(s, s).not.toMatch(FORBIDDEN);
        expect(s, s).not.toMatch(/you lost|sink|sank/i);
        expect(s, s).not.toContain("!");
        // Plain labels only: nobody speaks (no quoted words, nobody named as saying anything), so there is no draft to mark and nothing to voice.
        expect(s, s).not.toMatch(/["\u201c\u201d]|\b(Kes|Lumi|Solenne|Fixer|Zohra|Fen)\b|\bsays?\b|\bDad\b/);
      }
      // The room's own words for how a round was lost are keys for the page, not text.
      expect(["bell", "warmth"]).toContain(r.cityView().why ?? "bell");
    } finally {
      delete g.document;
    }
  });

  it("the run's own files: the same words nowhere in them, in code or comment, and no sound, voice or picture file named", () => {
    for (const f of FILES) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/\b(bait|offer|give|feed)/i);
      expect(src, f).not.toMatch(/you lost|sink|sank/i);
      expect(src, f).not.toMatch(/\.(mp3|ogg|wav|png|jpe?g|webp|glb|gltf)\b/i);
      expect(src, f).not.toMatch(/\b(speak|voice|say)\w*\(/i);
      // No string in them ends a sentence with an exclamation mark (code's own "!" is not text).
      expect(src.match(/["'`][^"'`\n]*[a-z]![^=.\]\)a-zA-Z(]?[^"'`\n]*["'`]/g) ?? [], f).toEqual([]);
    }
    // The still stain of Part 1's run 9 and its people are another run's: nothing of them is here.
    for (const f of FILES) expect(readFileSync(f, "utf8"), f).not.toMatch(/\b(stain|Kes)\b/);
  });
});

describe("run 9's first round teaches the job (the gameplay thread's beat, 5 Dec)", () => {
  beforeEach(() => void ((RUN9.lesson.light = LESSON.light), (RUN9.lesson.marks = LESSON.marks)));

  it("a light lies in the yard in his beam at the start, and one pull banks it; then a mark shows where to stand, twice, and never on a round again", () => {
    quiet();
    const { r, pull } = room(4), g = game(r), me = rook(r);
    expect(RUN9.lesson).toMatchObject({ goal: 1, light: 1, marks: 2 });
    // Eleven lights the first round: the ten spots and the yard's, north of the brazier on his line, in the open beam.
    expect(g.wisps.length).toBe(11);
    expect(at(r, 10)).toEqual([...RUN9.lesson.at]);
    expect(r.inBeam(g.wisps[10]!.pos)).toBe(true);
    expect(g.board.inBankZone(g.wisps[10]!.pos)).toBe(false);
    expect(r.cityView().lantern!.goal).toBe(true);
    ticks(r, 2);
    // No mark while the yard's light is still out.
    expect(r.cityView().lantern!.mark).toBeUndefined();
    pull(10);
    expect(run(r, () => r.state.banks === 1, 10)).toBeLessThan(10);
    expect(cityXY(me.pos)).toEqual([...P9.start.rook]);
    ticks(r, 1);
    // The mark: a tile of a route, to draw a light from.
    const stands = ROUTES.flatMap((k) => routeStands(k));
    const m1 = r.cityView().lantern!.mark!;
    expect(stands.some((q) => same2(q, m1))).toBe(true);
    expect(r.state.mark).toEqual(m1);
    // Standing on it takes it away; the next is another tile, and after the second there are no more.
    me.pos = me.prev = { ...m1 };
    ticks(r, 1);
    const m2 = r.cityView().lantern!.mark!;
    expect(m2).toBeDefined();
    expect(same2(m2, m1)).toBe(false);
    me.pos = me.prev = { ...m2 };
    ticks(r, 2);
    expect(r.state.relays).toBe(2);
    expect(r.cityView().lantern!.mark).toBeUndefined();
    // A round again: the ten spots only, and no marks.
    r.debug("restart");
    expect(game(r).wisps.length).toBe(10);
    ticks(r, 3);
    expect(r.cityView().lantern!.mark).toBeUndefined();
  });

  it("the dials switch the pieces off, and the stand-in still lights the brazier with them on", () => {
    RUN9.lesson.goal = 0;
    RUN9.lesson.marks = 0;
    const a = room(4);
    ticks(a.r, 12);
    expect(a.r.cityView().lantern!.goal).toBeUndefined();
    expect(a.r.cityView().lantern!.mark).toBeUndefined();
    RUN9.lesson.goal = 1;
    RUN9.lesson.marks = 2;
    for (const seed of [3, 17]) {
      const { r } = room(seed);
      r.auto = true;
      run(r, () => !!r.state.end || r.state.tries > 0, RUN9.glass + 20);
      expect(r.state.end, `seed ${seed}`).toBeTruthy();
      expect(r.state.tries).toBe(0);
    }
  });

  it("the black after the bell says how far he got", () => {
    expect(RUN9_WORDS.lost(6, 10)).toBe("The bell. 6 of 10 lights.");
    expect(RUN9_WORDS.goal).toBe("Light the brazier before the bell");
  });
});
