import { describe, expect, it } from "vitest";
import { ANGLE, ANGLE_SHAPES, blocksOf, judgeAngle, markCopies, pullsIn, stepsFrom, torchGround, type AngleShape, type AngleShapeId } from "../src/engine/angles.js";
import { ANGLE_MARKS } from "../src/engine/angleMarks.js";
import { Board, cheb, Mover, pt, Tile, type Pt } from "../src/engine/board.js";
import { BONFIRE, Game } from "../src/engine/game.js";
import { HARVEST } from "../src/engine/harvest.js";
import { shrineFor, walksBothWays, type Shrine } from "../src/engine/maps.js";

const BONFIRE_MAPS = ["six-hearths", "ember-road", "aqueduct-courts", "thornwood-maze"];
const HARVEST_MAPS = ["dark-harvest", "lighthouse-point"];
const SEEDED = new Set(["thornwood-maze", ...HARVEST_MAPS]);
const reachOf = (id: string) => (HARVEST_MAPS.includes(id) ? HARVEST.bank : BONFIRE.radius);
const boards = [...BONFIRE_MAPS, ...HARVEST_MAPS].flatMap((id) => [2, 4].map((teams) => ({ id, teams, seed: SEEDED.has(id) ? 70 : 0 })));
/** The maps, each drawn once: a harvest map takes a second or two, and the game keeps only the last few. */
const drawn = new Map<string, Shrine>();
function mapOf(b: { id: string; teams: number; seed: number }): Shrine {
  const key = `${b.id}~${b.teams}~${b.seed}`;
  if (!drawn.has(key)) drawn.set(key, shrineFor(b.id, b.teams, b.seed || undefined));
  return drawn.get(key)!;
}
const isFamiliar = (k: string) => k in ANGLE_SHAPES && !!(ANGLE_SHAPES[k as AngleShapeId] as AngleShape).from;

describe("angle spots", () => {
  it.each(boards)("$id for $teams guilds (seed $seed): one pull from each stand brings the wisp in, and the walk it saves is worth it", (at) => {
    const s = mapOf(at), reach = reachOf(at.id), torches = new Set(s.hearths.map((h) => h.y * s.board.width + h.x));
    expect(s.angles!.length).toBeGreaterThanOrEqual(6);
    for (const a of s.angles!) {
      expect(s.board.tile(a.at)).toBe(Tile.Floor);
      expect(a.stands.length).toBeGreaterThan(0);
      for (const p of a.stands) {
        expect(s.board.passable(p, Mover.Walker)).toBe(true);
        // Nobody can stand on a one-tile torch.
        expect(torches.has(p.y * s.board.width + p.x)).toBe(false);
        expect(cheb(p, a.fire)).toBeLessThanOrEqual(ANGLE.near);
        expect(pullsIn(s.board, p, a.at, a.fire, reach)).toBe(true);
      }
      // Only these: from anywhere else by the torch it catches.
      const others = torchGround(s.board, s.hearths, a.fire, reach).stands.filter((p) => !a.stands.some((q) => q.x === p.x && q.y === p.y));
      expect(others.some((p) => pullsIn(s.board, p, a.at, a.fire, reach))).toBe(false);
      expect(a.saves).toBeGreaterThanOrEqual(ANGLE.saves);
      expect(judgeAngle(torchGround(s.board, s.hearths, a.fire, reach), a.at, a.kind)).toEqual({ stands: a.stands, saves: a.saves });
    }
  });

  it.each(BONFIRE_MAPS.flatMap((id) => [2, 4].map((teams) => ({ id, teams, seed: SEEDED.has(id) ? 70 : 0 }))))("$id for $teams guilds: every guild has the same spots", (at) => {
    const s = mapOf(at), c = s.board.center;
    const fold = at.teams === 4 ? "quarter" : at.id === "aqueduct-courts" ? "mirror" : "half";
    const key = (kind: string, x: number, y: number, saves: number, stands: number) => [kind, x, y, saves, stands].join(" ");
    const all = new Set(s.angles!.map((a) => key(a.kind, a.at.x - c.x, a.at.y - c.y, a.saves, a.stands.length)));
    for (const a of s.angles!) for (const [k, , x, y] of markCopies([a.kind, 0, a.at.x - c.x, a.at.y - c.y], fold)) expect(all).toContain(key(k, x, y, a.saves, a.stands.length));
  });

  it("every map has familiar angles and new ones", () => {
    for (const id of [...BONFIRE_MAPS, ...HARVEST_MAPS])
      for (const teams of [2, 4]) {
        // (A maze gives what its hedges allow: over a few rounds there are both.)
        const kinds = (id === "thornwood-maze" ? [70, 3, 5] : [SEEDED.has(id) ? 70 : 0]).flatMap((seed) => mapOf({ id, teams, seed }).angles!.map((a) => a.kind));
        expect(kinds.some(isFamiliar), `${id} ${teams} familiar`).toBe(true);
        expect(kinds.some((k) => !isFamiliar(k)), `${id} ${teams} new`).toBe(true);
      }
    expect(Object.keys(ANGLE_MARKS).length).toBe(6);
  });

  it("each shape works on open ground from every place its brazier is listed", () => {
    for (const kind of Object.keys(ANGLE_SHAPES) as AngleShapeId[])
      for (const [bx, by] of ANGLE_SHAPES[kind].braziers) {
        const W = 41, b = new Board(W, W, new Array<Tile>(W * W).fill(Tile.Floor)), at = pt(20, 20), fire = pt(20 + bx, 20 + by);
        for (const p of blocksOf(kind, 0, at)) b.tiles[p.y * W + p.x] = Tile.Wall;
        expect(judgeAngle(torchGround(b, [fire], fire, HARVEST.bank), at, kind), `${kind} ${bx},${by}`).not.toBeNull();
      }
  });

  it("the same round draws the same spots, and they cut nothing off", () => {
    for (const id of HARVEST_MAPS) {
      const s = mapOf({ id, teams: 2, seed: 70 }), W = s.board.width;
      const all = new Set(s.angles!.map((a) => a.kind));
      expect(all.size).toBeGreaterThan(2);
      if (id === "dark-harvest") expect(walksBothWays(s)).toBe(true);
      else for (const a of s.angles!) expect(stepsFrom(s.board, new Set(), [a.fire], 40).has(a.at.y * W + a.at.x)).toBe(true);
    }
    // Drawn again from nothing, after enough others that the game has let go of it.
    const a = shrineFor("thornwood-maze", 2, 41).angles!;
    for (let n = 0; n < 7; n++) shrineFor("thornwood-maze", 2, 500 + n);
    expect(shrineFor("thornwood-maze", 2, 41).angles).toEqual(a);
  });

  it("sends about one wisp in ten to a spot in Bonfire and Dark Harvest, and none in the other modes", () => {
    const share = (id: string, opts: object, seed = 0) => {
      const s = mapOf({ id, teams: 2, seed }), spots = new Set(s.angles!.map((a) => `${a.at.x},${a.at.y}`));
      let spawned = 0, there = 0;
      for (let k = 1; k <= 4; k++) {
        const g = new Game(s, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], k, 14, opts);
        const place = (g as unknown as { placeWisp(w: object, taken: Set<string>): void }).placeWisp.bind(g);
        for (let n = 0; n < 8; n++)
          for (const w of g.wisps) {
            place(w, new Set());
            spawned++;
            if (spots.has(`${w.pos.x},${w.pos.y}`)) there++;
          }
      }
      return there / spawned;
    };
    for (const id of ["six-hearths", "aqueduct-courts"]) {
      const n = share(id, { bonfire: true, roundTicks: 600 });
      expect(n, id).toBeGreaterThan(0.06);
      expect(n, id).toBeLessThan(0.16);
      // Elsewhere a spot is only a tile of the field like any other.
      expect(share(id, {}), id).toBeLessThan(0.03);
    }
    const n = share("dark-harvest", { harvest: true, roundTicks: 600 }, 70);
    expect(n).toBeGreaterThan(0.06);
    expect(n).toBeLessThan(0.16);
  });
});
