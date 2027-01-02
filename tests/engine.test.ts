import { CART_HALF, POINT_WISPS, POINT_GOLD, cageReach, cartOnLine, cartTiles, grassAt, HARVEST, inGrass, inRound, isBehind, MASK, MASK_KINDS, MASK_TIME, maskMay, PLAZA, quarterOf, ISLE0, oppositeIsle, inSweep, ROAD, roadDone, SWEEP, FERRY, SHADES, ferryAt, RAIL_ROUND, railLine, railLoop, railRound, railTrack, railXY, type MaskKind } from "../src/engine/harvest.js";
import { POWER } from "../src/engine/powerups.js";
import { describe, expect, it } from "vitest";
import { Board, DIRS, Mover, Tile, cheb, pt, samePt, slideDir, type Pt } from "../src/engine/board.js";
import { BONFIRE, FOE_ENERGY, GOLDEN, Game, dockOf, roadEnd, MAZE, gateTurnOpen, SIGHT, mazeSight, sightOf, mazePlan, gatePhase, inBlast, NIGHT, nightAt, nightSightOf, gustLanes, gustAt, LANTERN_BURN, ROUND_TICKS, THIN_ICE, GATE_REACH, PULL_REACH, bridgeLayout, bridgesDown, steamOn, steamVents, flingOffset, lanternLayout, type JoinSpec, type Wisp } from "../src/engine/game.js";
import { BOT_EASY, BOT_HARD, BOT_MEDIUM, type BotStyle, botCommand, botMask, botTraces, halfCommand, harvestStep, harvestWay, powerCommand, bankDistances, simulatePull } from "../src/engine/bot.js";
import { gardenPlan, PETAL_BURST_EVERY } from "../src/engine/gardenPlan.js";
import { allShrines, LIT_STONES, ringWalls, SHRINE_DEFS, mirrorRows, buildShrine, shrineFor, reshuffles, reachesAll, walksBothWays, type Shrine } from "../src/engine/maps.js";
import { GLADE_COURSE, linePlace, trackTile } from "../src/engine/stagPlan.js";
import { LIGHTHOUSE_SETS, lighthouseSet } from "../src/engine/lighthousePlan.js";

/** An empty 27x27 shrine with the given wisp spawns. */
function openShrine(dawnSpawns = [pt(13, 3)], duskSpawns = [pt(13, 23)]): Shrine {
  const rows = Array.from({ length: 27 }, (_, y) =>
    y === 0 || y === 26 ? "#".repeat(27) : "#" + ".".repeat(25) + "#",
  );
  const shrine = buildShrine({ id: "t", name: "t", blurb: "", rows: rows.slice(0, 14), scale: 1, rings: [] });
  shrine.wispSpawns = [dawnSpawns, duskSpawns];
  shrine.spawnField = [];
  shrine.starts = [[pt(3, 13)], [pt(23, 13)]];
  return shrine;
}

const duo: JoinSpec[] = [
  { id: 1, guild: 0, name: "A" },
  { id: 2, guild: 1, name: "B" },
];

describe("shrines", () => {
  it("are point-symmetric with guilds swapped", () => {
    for (const def of SHRINE_DEFS.filter((d) => !d.fullRows)) {
      const rows = mirrorRows(def.rows);
      const swap: Record<string, string> = { a: "b", b: "a", "1": "2", "2": "1" };
      const H = rows.length;
      const W = rows[0]!.length;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const ch = rows[y]![x]!;
          if (ch === "B") continue;
          const opp = rows[H - 1 - y]![W - 1 - x]!;
          expect(swap[ch] ?? ch, `${def.id} (${x},${y})`).toBe(opp);
        }
    }
  });

  it("let every start reach every spawn's neighbourhood", () => {
    // (A map of islands is crossed by teleporter, not on foot: its own tests check every guild can reach everywhere.)
    for (const s of allShrines().filter((x) => !x.gimmicks.harvest?.isles)) {
      for (const start of s.starts.flat()) {
        for (const spawn of s.wispSpawns.flat()) {
          // Walk it as a lamplighter would: re-planning after every slide across ice.
          let end = start;
          for (let leg = 0; leg < 40; leg++) {
            const path = s.board.walkPath(end, spawn, true);
            if (path.length === 0) break;
            for (const step of path) {
              const d = pt(Math.sign(step.x - end.x), Math.sign(step.y - end.y));
              end = s.board.tile(step) === Tile.Ice ? s.board.slideEnd(step, d) : step;
              if (s.board.tile(step) === Tile.Ice) break;
            }
          }
          expect(Math.max(Math.abs(end.x - spawn.x), Math.abs(end.y - spawn.y)), `${s.id}`).toBeLessThanOrEqual(1);
        }
      }
    }
  }, 20000);

  it("are islands: open sky round the edge, the same coastline for both guilds", () => {
    for (const s of allShrines().filter((x) => !x.arms && !x.lopsided)) {
      const b = s.board;
      expect(b.tile(pt(0, 0)), s.id).toBe(Tile.Edge);
      for (let y = 0; y < b.height; y++)
        for (let x = 0; x < b.width; x++)
          expect(b.tile(pt(x, y)) === Tile.Edge, `${s.id} (${x},${y})`).toBe(b.tile(pt(b.width - 1 - x, b.height - 1 - y)) === Tile.Edge);
    }
  });

  it("play point-symmetric too, after scaling up and adding the archways", () => {
    for (const s of allShrines().filter((x) => !x.arms && !x.lopsided)) {
      const b = s.board;
      for (let y = 0; y < b.height; y++)
        for (let x = 0; x < b.width; x++) expect(b.tile(pt(x, y)), `${s.id} (${x},${y})`).toBe(b.tile(pt(b.width - 1 - x, b.height - 1 - y)));
      const flip = (p: { x: number; y: number }) => `${b.width - 1 - p.x},${b.height - 1 - p.y}`;
      expect(s.wispSpawns[1]!.map(flip).sort(), s.id).toEqual(s.wispSpawns[0]!.map((p) => `${p.x},${p.y}`).sort());
    }
  });

  it("have four-way versions that are the same from all four sides", () => {
    // (Lighthouse Point's teleporters and staircases are drawn afresh each round, so its quarters can't match.)
    // (The new Glacier's sides are mirrored, not turned: tests/glacierFloe.test.ts checks them.)
    for (const s of allShrines().filter((x) => !x.arms && x.maxGuilds >= 4 && !x.gimmicks.harvest?.isles && !x.gimmicks.floe)) {
      const f = shrineFor(s.id, 4);
      const b = f.board;
      expect(b.width, s.id).toBe(b.height);
      const N = b.width - 1;
      // Turning a quarter: (x, y) -> (N - y, x) on screen, and guild k's tiles become guild k+1's.
      const turn = (p: { x: number; y: number }) => `${N - p.y},${p.x}`;
      for (let y = 0; y <= N; y++)
        for (let x = 0; x <= N; x++) {
          // A crystal mirror turned a quarter lies along the other diagonal, and a slide's way down turns with it.
          const t = b.tile(pt(x, y));
          const slid: Record<number, number> = { [Tile.SlideE]: Tile.SlideS, [Tile.SlideS]: Tile.SlideW, [Tile.SlideW]: Tile.SlideN, [Tile.SlideN]: Tile.SlideE };
          const turned = t === Tile.CrystalA ? Tile.CrystalB : t === Tile.CrystalB ? Tile.CrystalA : slid[t] ?? t;
          // A town drawn whole has its own houses, crags and aqueduct on each side: past its wall, where
          // nobody walks, the land may differ. Everything a guild can reach is still the same from all four.
          const past = Math.max(Math.abs(x - N / 2), Math.abs(y - N / 2)) >= 56;
          const dead = (q: Tile) => q === Tile.Wall || q === Tile.Edge;
          const other = b.tile(pt(N - y, x));
          // Dark Harvest's thickets are cover, laid differently in each quarter (its own tests check the walks are even).
          if (f.gimmicks.harvest && (t === Tile.Wall || other === Tile.Wall)) continue;
          if (f.lopsided && ((dead(t) && dead(other)) || (past && !b.passable(pt(x, y), Mover.Walker) && !b.passable(pt(N - y, x), Mover.Walker)))) continue;
          expect(b.tile(pt(N - y, x)), `${s.id} (${x},${y})`).toBe(turned);
        }
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        expect(f.wispSpawns[k]!.map(turn).sort(), `${s.id} guild ${k}`).toEqual(f.wispSpawns[next]!.map((p) => `${p.x},${p.y}`).sort());
        expect(f.starts[k]!.map(turn).sort()).toEqual(f.starts[next]!.map((p) => `${p.x},${p.y}`).sort());
      }
      expect(shrineFor(s.id, 3).wispSpawns).toHaveLength(3);
    }
  });

  it("ring the brazier with archways: pillars where the style says, walkable gaps between", () => {
    for (const s of [...allShrines(), ...allShrines().map((x) => shrineFor(x.id, 4))]) {
      const b = s.board, c = b.center;
      // Bonfire shrines score at hearths, not the brazier, so they may leave out the archways. So may an islet in a lagoon,
      // and the lantern stags' wood: the great tree's roots stand round its fire. The walled garden is an open lawn, and a map with
      // blowholes has its fire on a pillar over a chasm. Sluice gate maps have open grass round a pool.
      // The ice cutters' floe leaves its fire open from every side.
      // The star fort draws its own ring, with corners that sink.
      // The geode has its mirrors round the fire instead.
      // The castle's own wall and gatehouses stand round its fire.
      // Bramble Mere's fire is on an island in its lake, inside a ring of brambles.
      if (!s.hearthRoute && !s.gimmicks.frostfire && !s.gimmicks.harvest && !s.gimmicks.floe && !s.gimmicks.sandbars && !s.gimmicks.stags && !s.gimmicks.garden && !s.gimmicks.blowholes && !s.gimmicks.sluice && !s.gimmicks.castle && !s.gimmicks.geode && !s.gimmicks.plateHold) expect(s.rings.length, s.id).toBeGreaterThan(0);
      const walls = new Set(s.rings.flatMap(ringWalls).map((p) => `${p.x},${p.y}`));
      for (const r of s.rings)
        for (let dy = -r.radius; dy <= r.radius; dy++)
          for (let dx = -r.radius; dx <= r.radius; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r.radius) continue;
            // A gate can stand in a gap or in the wall line: it's either.
            if (b.tile(pt(c.x + dx, c.y + dy)) === Tile.Gate) continue;
            // The lit circle's stones stand on the ring itself.
            if (s.gimmicks.circle && LIT_STONES.some(([x, y]) => x === dx && y === dy)) {
              expect(b.tile(pt(c.x + dx, c.y + dy)), `${s.id} ${s.teams} (${dx},${dy})`).toBe(Tile.Rock);
              continue;
            }
            // Peonies of the new Fairy Ring's angle spots stand toward the corners of the ring: the gates, and a tile beside each post, stay open.
            if (s.homeAngles?.some((a) => a.blocks.some((p) => p.x === c.x + dx && p.y === c.y + dy))) {
              expect(Math.min(Math.abs(dx), Math.abs(dy)), s.id).toBeGreaterThanOrEqual(3);
              continue;
            }
            const t = b.tile(pt(c.x + dx, c.y + dy)), at = `${s.id} ${s.teams} (${dx},${dy})`;
            // The observatory's round dial is sunk a step: open ground, but low.
            if (s.id === "sundial-observatory") expect([Tile.Floor, Tile.Low], at).toContain(t);
            else expect(t, at).toBe(walls.has(`${dx},${dy}`) ? Tile.Wall : Tile.Floor);
          }
    }
  });

  it("archway styles are the same turned a quarter", () => {
    for (const style of ["gates", "open", "diagonals", "pillared", "pinwheel", "colonnade", "posts", "circle"] as const) {
      const w = new Set(ringWalls({ radius: 6, style }).map((p) => `${p.x},${p.y}`));
      for (const k of w) {
        const [x, y] = k.split(",").map(Number) as [number, number];
        expect(w.has(`${-y},${x}`), `${style} ${k}`).toBe(true);
      }
    }
  });

  it("spawn wisps from a shared field that's the same turned 180 degrees", () => {
    for (const s of allShrines().filter((x) => !x.arms && !x.lopsided)) {
      const b = s.board;
      expect(s.spawnField.length, s.id).toBeGreaterThan(20);
      const set = new Set(s.spawnField.map((p) => `${p.x},${p.y}`));
      for (const p of s.spawnField) expect(set.has(`${b.width - 1 - p.x},${b.height - 1 - p.y}`), s.id).toBe(true);
    }
  });

  it("a shrine drawn whole is fair without being the same turned round: equal walks, near-equal wisps", () => {
    const lop = allShrines().filter((x) => x.lopsided && !x.gimmicks.harvest?.isles);
    expect(lop.map((s) => s.id)).toContain("ember-road");
    for (const s of lop) {
      const b = s.board, W = b.width;
      const walks = [0, 1].map((t) => {
        // From wherever the guild stands at the start: every one of its places, not only the first drawn.
        const d = new Int32Array(W * b.height).fill(-1);
        const q = [...s.starts[t]!];
        for (const st of q) d[st.y * W + st.x] = 0;
        for (let i = 0; i < q.length; i++) {
          const p = q[i]!;
          for (const dir of DIRS) {
            const n = pt(p.x + dir.x, p.y + dir.y);
            if (!b.inside(n) || d[n.y * W + n.x] !== -1 || !b.passable(n, Mover.Walker) || !b.canStep(p, dir.x, dir.y, Mover.Walker)) continue;
            d[n.y * W + n.x] = d[p.y * W + p.x]! + 1;
            q.push(n);
          }
        }
        // Steps to stand beside each hearth, nearest first: each guild has as near a hearth as the other, and so on out.
        return s.hearths.map((h) => {
          let best = Infinity;
          for (let dy = -3; dy <= 3; dy++)
            for (let dx = -3; dx <= 3; dx++) {
              const v = d[(h.y + dy) * W + h.x + dx]!;
              if (v >= 0 && v < best) best = v;
            }
          return best;
        }).sort((x, y) => x - y);
      });
      walks[0]!.forEach((steps, i) => expect(Math.abs(steps - walks[1]![i]!), `${s.id} hearth ${i}`).toBeLessThanOrEqual(3));
      expect(Math.abs(s.wispSpawns[0]!.length - s.wispSpawns[1]!.length), s.id).toBeLessThanOrEqual(1);
      const half = (t: number) => s.spawnField.filter((p) => (t === 0 ? p.x < b.center.x : p.x > b.center.x)).length;
      expect(Math.abs(half(0) - half(1)) / s.spawnField.length, s.id).toBeLessThan(0.03);
    }
  });

  it("tentacle islands keep every arm joined to the core", () => {
    for (const s of allShrines().filter((x) => x.arms)) {
      const b = s.board;
      const land = b.tiles.filter((t) => t !== Tile.Edge).length;
      expect(land, s.id).toBeGreaterThan(3000);
      expect(s.spawnField.length).toBeGreaterThan(1000);
      // Clutter never seals off a spawn: a lamplighter can walk within reach of each one.
      const W = b.width;
      const seen = new Uint8Array(W * b.height);
      const q = [s.starts[0]![0]!];
      seen[q[0]!.y * W + q[0]!.x] = 1;
      for (let i = 0; i < q.length; i++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const n = pt(q[i]!.x + dx, q[i]!.y + dy);
            if (b.canStep(q[i]!, dx, dy, Mover.Walker) && !seen[n.y * W + n.x]) {
              seen[n.y * W + n.x] = 1;
              q.push(n);
            }
          }
      const near = (p: { x: number; y: number }) => {
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (seen[(p.y + dy) * W + p.x + dx]) return true;
        return false;
      };
      const cut = s.spawnField.filter((p) => !near(p));
      expect(cut, s.id).toEqual([]);
    }
  });

  it("have a 3x3 brazier at the centre", () => {
    for (const s of allShrines()) {
      expect(s.board.tile(s.board.center)).toBe(Tile.Brazier);
      expect(s.board.tile(pt(s.board.center.x + 1, s.board.center.y + 1))).toBe(Tile.Brazier);
    }
  });
});

describe("board", () => {
  it("lets sight cross open sky but nobody walk or float into it", () => {
    const b = new Board(3, 1, [Tile.Floor, Tile.Edge, Tile.Floor]);
    expect(b.passable(pt(1, 0), Mover.Walker)).toBe(false);
    expect(b.passable(pt(1, 0), Mover.Wisp)).toBe(false);
    expect(b.canSee(pt(0, 0), pt(2, 0))).toBe(true);
  });

  const W = 9;
  const mk = (walls: [number, number][]) => {
    const tiles = Array<Tile>(W * W).fill(Tile.Floor);
    for (const [x, y] of walls) tiles[y * W + x] = Tile.Wall;
    return new Board(W, W, tiles);
  };

  it("sight is symmetric", () => {
    const b = mk([[4, 4], [2, 6], [5, 2]]);
    for (let i = 0; i < 400; i++) {
      const a = pt(i % 9, Math.floor(i / 9) % 9);
      const c = pt((i * 7) % 9, (i * 5) % 9);
      expect(b.canSee(a, c)).toBe(b.canSee(c, a));
    }
  });

  it("a wall blocks sight, a boulder doesn't", () => {
    const b = mk([[4, 4]]);
    expect(b.canSee(pt(1, 4), pt(7, 4))).toBe(false);
    b.tiles[4 * W + 4] = Tile.Rock;
    expect(b.canSee(pt(1, 4), pt(7, 4))).toBe(true);
  });

  it("walkers don't cut corners", () => {
    const b = mk([[4, 3], [3, 4]]);
    expect(b.canStep(pt(3, 3), 1, 1, 2)).toBe(false);
    const path = b.walkPath(pt(3, 3), pt(4, 4));
    expect(path.length).toBeGreaterThan(1);
  });
});

describe("walkPath on the big maps", () => {
  // The search as it was before it was made quick: the open tiles in a plain list, searched from end to end for the
  // cheapest, and every step asked of the board. The quick one has to find the very same path, tile for tile, since
  // which of two ways of one length a lamplighter takes is part of how the game plays.
  const plain = (b: Board, from: Pt, to: Pt, stopAdjacent = false): Pt[] => {
    const W = b.width, key = (p: Pt) => p.y * W + p.x, dist2 = (p: Pt, q: Pt) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
    const parent = new Map<number, number>([[key(from), -1]]), entry = new Map<number, number>(), cost = new Map<number, number>([[key(from), 0]]);
    const open: Pt[] = [from], closed = new Set<number>();
    let best = from, bestD = dist2(from, to), found: Pt | null = null;
    const done = (p: Pt) => (stopAdjacent ? cheb(p, to) <= 1 && !samePt(p, to) : samePt(p, to));
    if (done(from)) return [];
    while (open.length > 0 && !found) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (cost.get(key(open[i]!))! < cost.get(key(open[bi]!))!) bi = i;
      const cur = open[bi]!, ck = key(cur);
      open.splice(bi, 1);
      if (closed.has(ck)) continue;
      closed.add(ck);
      if (done(cur)) {
        found = cur;
        break;
      }
      if (dist2(cur, to) < bestD) (bestD = dist2(cur, to)), (best = cur);
      for (const d of DIRS) {
        if (!b.canStep(cur, d.x, d.y, Mover.Walker)) continue;
        const nx = pt(cur.x + d.x, cur.y + d.y);
        let end = nx, c = 1;
        if (b.tile(nx) === Tile.Ice && !done(nx)) (end = b.slideEnd(nx, d)), (c += cheb(nx, end));
        const k = key(end), nc = cost.get(ck)! + c;
        if (cost.has(k) && cost.get(k)! <= nc) continue;
        cost.set(k, nc);
        parent.set(k, ck);
        entry.set(k, key(nx));
        open.push(end);
      }
    }
    const path: Pt[] = [];
    for (let k = key(found ?? best); k !== key(from); k = parent.get(k)!) {
      const e = entry.get(k)!;
      if (e !== k) path.length = 0;
      path.push(pt(e % W, Math.floor(e / W)));
    }
    return path.reverse();
  };
  const boards: [string, () => Board, number][] = [
    ["Harvest Cross", () => shrineFor("dark-harvest", 2, 5).board, 10],
    ["Thornwood Maze", () => shrineFor("thornwood-maze", 2, 3).board, 30],
    ["Aqueduct Courts, with its ice", () => shrineFor("aqueduct-courts", 4).board, 40],
    ["Glacier, all ice", () => shrineFor("glacier", 2).board, 60],
    ["Six Hearths", () => shrineFor("six-hearths", 2).board, 40],
  ];
  for (const [name, make, pairs] of boards)
    it(`finds the same paths as the plain search it replaced: ${name}`, () => {
      const b = make();
      let r = 4242;
      const rand = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
      const floor: Pt[] = [];
      for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (b.passable(pt(x, y), Mover.Walker)) floor.push(pt(x, y));
      const any = () => floor[Math.floor(rand() * floor.length)]!;
      for (let n = 0; n < pairs; n++) {
        // To somewhere walkable, or now and then to anywhere at all (a wall, the open sky): then it is the nearest tile to it.
        const from = any(), to = rand() < 0.8 ? any() : pt(Math.floor(rand() * b.width), Math.floor(rand() * b.height)), adj = rand() < 0.5;
        expect(b.walkPath(from, to, adj), `${from.x},${from.y} to ${to.x},${to.y}`).toEqual(plain(b, from, to, adj));
      }
      // The board changes under it, with nothing said (a gate shuts, a hedge grows, ice goes to water): still the same.
      for (let round = 0; round < 6; round++) {
        const was: [number, Tile][] = [];
        for (let m = 0; m < 6; m++) {
          const q = any(), i = q.y * b.width + q.x;
          was.push([i, b.tiles[i]!]);
          b.tiles[i] = [Tile.Wall, Tile.Water, Tile.Ice, Tile.Floor][Math.floor(rand() * 4)]!;
        }
        for (let n = 0; n < 3; n++) {
          const from = any(), to = any(), adj = rand() < 0.5;
          if (b.passable(from, Mover.Walker)) expect(b.walkPath(from, to, adj), `changed: ${from.x},${from.y} to ${to.x},${to.y}`).toEqual(plain(b, from, to, adj));
        }
        for (const [i, t] of was.reverse()) b.tiles[i] = t;
      }
    }, 60000);

  it("a walk from one end of Harvest Cross to the other is found in a few milliseconds, not a quarter of a second", () => {
    const b = shrineFor("dark-harvest", 2, 5).board, c = b.center;
    const from = pt(c.x + 81, c.y + 79), to = pt(c.x - 90, c.y + 25);
    expect(b.walkPath(from, to, true).length).toBeGreaterThan(150);
    // Once it knows the board: ten more, timed. (Each took over 250 ms before; they take about 7 now. The bound is loose
    // so that a slow machine doesn't fail it.)
    const t = performance.now();
    for (let i = 0; i < 10; i++) b.walkPath(from, to, true);
    expect((performance.now() - t) / 10).toBeLessThan(80);
  });
});

describe("flingOffset", () => {
  it("pulls up to 2 tiles toward the lamplighter", () => {
    expect(flingOffset(pt(0, 0), pt(6, 0), "pull")).toEqual(pt(-2, 0));
    expect(flingOffset(pt(0, 0), pt(6, 6), "pull")).toEqual(pt(-2, -2));
    expect(flingOffset(pt(0, 0), pt(6, 3), "pull")).toEqual(pt(-2, -1));
    expect(flingOffset(pt(0, 0), pt(6, 1), "pull")).toEqual(pt(-2, 0));
  });
  it("never pulls past the tile in front of you", () => {
    expect(flingOffset(pt(0, 0), pt(2, 0), "pull")).toEqual(pt(-1, 0));
    expect(flingOffset(pt(0, 0), pt(1, 1), "pull")).toEqual(pt(0, 0));
  });
  it("pushes the opposite way", () => {
    expect(flingOffset(pt(0, 0), pt(2, 0), "push")).toEqual(pt(2, 0));
    expect(flingOffset(pt(0, 0), pt(3, 6), "push")).toEqual(pt(1, 2));
  });
});

describe("game", () => {
  it("a pull moves the wisp on the next tick, and holding keeps it coming", () => {
    const g = new Game(openShrine([pt(13, 3)], [pt(20, 23)]), [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(13, 10);
    g.command(1, { action: { kind: "staff", wisp: 0 } });
    g.step(); // touch: target set
    expect(g.wisps[0]!.pos).toEqual(pt(13, 3));
    expect(g.wisps[0]!.target).toEqual(pt(13, 5));
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(13, 4));
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(13, 5));
  });

  it("walks into reach, steadies a tick, then touches", () => {
    const g = new Game(openShrine([pt(13, 2)], [pt(20, 23)]), [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(13, 15); // 13 away
    g.command(1, { action: { kind: "staff", wisp: 0 } });
    g.step(); // runs 2 tiles -> 13,13? brazier blocks; walks around
    expect(g.players[0]!.moved).toBe(true);
    let touchedAt = -1;
    for (let i = 0; i < 6 && touchedAt < 0; i++) {
      g.step();
      if (g.wisps[0]!.target) touchedAt = g.tick;
    }
    expect(touchedAt).toBeGreaterThan(0);
    expect(g.players[0]!.moved).toBe(false);
  });

  it("banks a wisp after two ticks on the rim and respawns it", () => {
    const g = new Game(openShrine([pt(13, 3)], [pt(20, 23)]), duo, 7, 1);
    g.wisps[0]!.pos = pt(13, 10);
    g.wisps[0]!.target = pt(13, 11);
    g.step(); // moves onto rim (13,11)
    expect(g.board.inBankZone(g.wisps[0]!.pos)).toBe(true);
    g.step(); // rim 1
    expect(g.scores[0]).toBe(0);
    g.step(); // rim 2 -> banked
    expect(g.scores).toEqual([1, 0]);
    expect(g.wisps[0]!.pos).toEqual(pt(13, 3));
    expect(g.banks).toHaveLength(1);
  });

  it("pull ignores rival wisps, push works on them", () => {
    const g = new Game(openShrine([pt(5, 5)], [pt(13, 4)]), duo, 1, 1);
    const a = g.players[0]!;
    a.pos = pt(13, 9);
    g.command(1, { action: { kind: "staff", wisp: 1 } });
    g.step();
    expect(g.wisps[1]!.target).toBeNull();
    expect(a.action.kind).toBe("idle");
    g.command(1, { toggleMode: true, action: { kind: "staff", wisp: 1 } });
    g.step();
    expect(a.mode).toBe("push");
    expect(g.wisps[1]!.target).toEqual(pt(13, 2));
  });

  it("a wisp in flight can't be taken by a second lamplighter", () => {
    const roster: JoinSpec[] = [
      { id: 1, guild: 0, name: "A" },
      { id: 2, guild: 1, name: "C" },
    ];
    const g = new Game(openShrine([pt(13, 6)], [pt(20, 23)]), roster, 1, 1);
    g.players[0]!.pos = pt(13, 9);
    g.players[1]!.pos = pt(13, 2);
    g.players[1]!.mode = "push";
    g.command(1, { action: { kind: "staff", wisp: 0 } });
    g.step();
    expect(g.wisps[0]!.holder).toBe(1);
    g.command(2, { action: { kind: "staff", wisp: 0 } });
    g.step();
    expect(g.players[1]!.slipped).toBe(true);
    expect(g.wisps[0]!.holder).toBe(1);
  });

  it("a wisp flung into a crystal is turned off its mirror and flies straight on", () => {
    const shrine = openShrine([pt(6, 6)], [pt(20, 23)]);
    // A "\\" mirror two tiles east of the wisp: heading east, it turns south.
    shrine.board.tiles[6 * 27 + 8] = Tile.CrystalB;
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(12, 6);
    g.command(1, { action: { kind: "staff", wisp: 0 } });
    g.step();
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(7, 6));
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(7, 7));
    expect(g.players[0]!.action.kind).toBe("idle");
    // Eight tiles straight south in all, then it stops.
    for (let i = 0; i < 10; i++) g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(7, 14));
    expect(g.wisps[0]!.skate).toBeNull();
  });

  it("a pull beats the ice, and a wisp let go on ice skates on until it leaves it", () => {
    const shrine = openShrine([pt(6, 6)], [pt(20, 23)]);
    for (let x = 7; x <= 10; x++) shrine.board.tiles[6 * 27 + x] = Tile.Ice;
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(14, 6);
    g.command(1, { action: { kind: "staff", wisp: 0 } });
    g.step();
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(7, 6));
    // Still held: it goes where it's pulled, here two tiles east, then stops being pulled.
    g.command(1, { action: { kind: "idle" } });
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(8, 6));
    // Let go: it skates on east and stops just off the end of the ice.
    for (let i = 0; i < 5; i++) g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(11, 6));
    expect(g.wisps[0]!.skate).toBeNull();
    // Grab one that's skating and it comes your way instead.
    const h = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    h.players[0]!.pos = pt(14, 6);
    h.command(1, { action: { kind: "staff", wisp: 0 } });
    h.step();
    h.step();
    h.command(1, { action: { kind: "idle" } });
    h.step();
    h.step();
    expect(h.wisps[0]!.pos).toEqual(pt(9, 6));
    h.players[0]!.pos = pt(9, 12);
    h.command(1, { action: { kind: "staff", wisp: 0 } });
    h.step();
    h.step();
    // It skates one more tile while your staff takes hold, then comes your way.
    expect(h.wisps[0]!.pos).toEqual(pt(10, 7));
  });

  it("a lamplighter who steps onto ice slides on until something stops them or they're off it", () => {
    const shrine = openShrine();
    for (let x = 5; x <= 9; x++) shrine.board.tiles[13 * 27 + x] = Tile.Ice;
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(4, 13);
    g.command(1, { action: { kind: "walk", to: pt(5, 13) } });
    g.step();
    expect(g.players[0]!.pos).toEqual(pt(5, 13));
    for (let i = 0; i < 5; i++) g.step();
    expect(g.players[0]!.pos).toEqual(pt(10, 13));
  });

  it("a wisp crossing a petal bed moves two tiles a tick", () => {
    const shrine = openShrine([pt(6, 6)], [pt(20, 23)]);
    for (let x = 7; x <= 12; x++) shrine.board.tiles[6 * 27 + x] = Tile.Bloom;
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(16, 6);
    g.command(1, { action: { kind: "staff", wisp: 0 } });
    g.step();
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(8, 6));
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(10, 6));
  });

  it("the tide carries a loose wisp on a pool in, then out", () => {
    const shrine = openShrine([pt(6, 13)], [pt(20, 23)]);
    for (let x = 4; x <= 9; x++) shrine.board.tiles[13 * 27 + x] = Tile.Water;
    shrine.gimmicks = { tide: 3 };
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(2, 2);
    g.step(); // tick 1 (in): toward the brazier at (13, 13)
    g.step(); // tick 2 (in)
    expect(g.wisps[0]!.pos).toEqual(pt(8, 13));
    g.step(); // tick 3 (out)
    g.step(); // tick 4 (out)
    expect(g.wisps[0]!.pos).toEqual(pt(6, 13));
  });

  it("a wisp flying into a moon pond comes out of its twin across the brazier", () => {
    const shrine = openShrine([pt(6, 6)], [pt(20, 23)]);
    shrine.board.tiles[6 * 27 + 8] = Tile.Water;
    shrine.board.tiles[20 * 27 + 18] = Tile.Water;
    shrine.gimmicks = { ponds: true };
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(12, 6);
    g.command(1, { action: { kind: "staff", wisp: 0 } });
    g.step();
    g.step();
    g.step();
    // Into the pond at (8, 6), out of (18, 20) still heading east, and let go.
    expect(g.wisps[0]!.pos).toEqual(pt(18, 20));
    expect(g.players[0]!.action.kind).toBe("idle");
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(19, 20));
  });

  it("portcullises open and shut by the clock, east and west first", () => {
    const def = SHRINE_DEFS.find((d) => d.id === "castle-rise")!;
    const g = new Game(buildShrine(def), duo, 1);
    const c = g.board.center;
    expect(g.board.tile(pt(c.x + 5, c.y))).toBe(Tile.Gate);
    expect(g.board.tile(pt(c.x, c.y + 5))).toBe(Tile.Wall);
    for (let i = 0; i < 10; i++) g.step();
    expect(g.board.tile(pt(c.x + 5, c.y))).toBe(Tile.Wall);
    expect(g.board.tile(pt(c.x, c.y + 5))).toBe(Tile.Gate);
    // The shared shrine board is never touched.
    expect(allShrines().find((s) => s.id === "castle-rise")!.board.tile(pt(c.x, c.y + 5))).toBe(Tile.Gate);
  });

  it("an erupting vent flings a wisp on it toward the brazier", () => {
    const shrine = openShrine([pt(6, 13)], [pt(20, 23)]);
    shrine.board.tiles[13 * 27 + 6] = Tile.Vent;
    shrine.gimmicks = { vents: 2 };
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(2, 2);
    g.step(); // tick 1: nothing
    g.step(); // tick 2: erupts, first step
    expect(g.wisps[0]!.pos).toEqual(pt(7, 13));
    g.step();
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(9, 13));
  });

  it("moss holds a wisp back, and tapping the wisp again tears the moss away", () => {
    const shrine = openShrine([pt(13, 4)], [pt(20, 23)]);
    shrine.board.tiles[6 * 27 + 13] = Tile.Moss;
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(13, 12);
    const tap = () => {
      g.command(1, { action: { kind: "staff", wisp: 0 } });
      g.step();
    };
    tap(); // the wisp comes up against the moss and stops there
    g.step();
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(13, 5));
    expect(g.board.tile(pt(13, 6))).toBe(Tile.Moss);
    // Two taps while it's held back tear the tuft away.
    tap();
    expect(g.board.tile(pt(13, 6))).toBe(Tile.Moss);
    tap();
    expect(g.board.tile(pt(13, 6))).toBe(Tile.Floor);
    g.step();
    g.step();
    expect(g.wisps[0]!.pos.y).toBeGreaterThan(6);
    // You can walk through it all the same.
    expect(g.board.passable(pt(13, 6), Mover.Walker)).toBe(true);
  });

  it("moss grows through the round, the same on both sides", () => {
    const def = SHRINE_DEFS.find((d) => d.id === "moss-hollow")!;
    const g = new Game(buildShrine(def), duo, 3);
    const count = () => g.board.tiles.filter((t) => t === Tile.Moss).length;
    const before = count();
    for (let i = 0; i < 120; i++) g.step();
    expect(count()).toBeGreaterThan(before);
    const b = g.board, W = b.width, H = b.height;
    for (let i = 0; i < W * H; i++) if (b.tiles[i] === Tile.Moss) expect(b.tiles[W * H - 1 - i]).toBe(Tile.Moss);
  });

  describe("lantern stags (the new Night Glade)", () => {
    const wood = () => shrineFor("night-wood", 2);
    const course = GLADE_COURSE, L = course.track.length;
    /** A round with every wisp out of the way on the outer path, and both players well off the track. */
    const round = (seed = 4) => {
      const g = new Game(wood(), duo, seed), c = g.board.center;
      for (const w of g.wisps) (w.pos = pt(c.x + 24, c.y + 0)), (w.prev = w.pos);
      g.players[0]!.pos = pt(c.x - 9, c.y);
      g.players[1]!.pos = pt(c.x + 9, c.y);
      return g;
    };

    it("is the same wood turned half round, all of it in reach, with a clear track", () => {
      const s = wood(), b = s.board, n = b.tiles.length;
      for (let i = 0; i < n; i++) expect(b.tiles[n - 1 - i]).toBe(b.tiles[i]);
      expect(walksBothWays(s)).toBe(true);
      expect(s.maxGuilds).toBe(4);
      course.track.forEach(([x, y], i) => {
        const [ox, oy] = course.track[(i + L / 2) % L]!, [nx, ny] = course.track[(i + 1) % L]!;
        expect([x + ox, y + oy]).toEqual([0, 0]);
        expect(Math.max(Math.abs(nx - x), Math.abs(ny - y))).toBe(1);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) expect(b.tile(pt(b.center.x + x + dx, b.center.y + y + dy)), `${x},${y}`).toBe(Tile.Floor);
      });
    });

    it("lets a staff reach over the bushes, and frees a wisp in an alcove from a few far spots only", () => {
      const b = wood().board, c = b.center, w = pt(c.x + 25, c.y + -2);
      const bank = bankDistances(b), at = (p: Pt) => bank[p.y * b.width + p.x]!;
      let free = 0, stuck = 0;
      for (let y = w.y - PULL_REACH; y <= w.y + PULL_REACH; y++)
        for (let x = w.x - PULL_REACH; x <= w.x + PULL_REACH; x++) {
          const p = pt(x, y);
          // From the fire's side, well short of the alcove.
          if (cheb(p, w) < 6 || !b.passable(p, Mover.Walker) || at(p) > at(w) - 6 || !b.canSee(p, w)) continue;
          if (at(simulatePull(b, p, w).end) <= at(w) - 4) free++;
          else stuck++;
        }
      expect(free).toBeGreaterThan(0);
      expect(stuck).toBeGreaterThan(free * 4);
    });

    it("roll two tiles a tick, half a lap apart", () => {
      const g = round();
      for (let k = 0; k < 50; k++) {
        const was = g.stags.map((s) => s.i);
        g.step();
        g.stags.forEach((s, i) => expect((s.i - was[i]! + L) % L).toBe(2));
        expect((g.stags[1]!.i - g.stags[0]!.i + L) % L).toBe(L / 2);
      }
    });

    it("pick up a loose wisp they pass, and carry it along behind", () => {
      const g = round(), w = g.wisps[0]!, s = g.stags[0]!;
      w.pos = w.prev = trackTile(course, g.board.center, s.i + 3);
      g.step();
      expect(s.line).toEqual([w.id]);
      for (let k = 0; k < 6; k++) {
        g.step();
        expect(w.pos).toEqual(trackTile(course, g.board.center, linePlace(course, s.i, 0)));
      }
    });

    it("lose a wisp to any staff, and can't take it back for five ticks", () => {
      const g = round(), w = g.wisps.find((q) => q.guild === 0)!, s = g.stags[0]!;
      s.line = [w.id];
      w.pos = w.prev = trackTile(course, g.board.center, linePlace(course, s.i, 0));
      // Someone on the inside of the track, in sight of the stag as it passes.
      g.players[0]!.pos = pt(g.board.center.x + 8, g.board.center.y - 4);
      g.command(1, { action: { kind: "staff", wisp: w.id } });
      for (let k = 0; k < 4 && g.onStag(w.id); k++) g.step();
      expect(g.onStag(w.id)).toBe(false);
      g.command(1, { stop: true } as never);
      g.players[0]!.action = { kind: "idle" };
      g.step();
      const let_go = w.staffAt!;
      while (g.tick - let_go < 4) {
        // Set right in the next stag's way.
        w.pos = w.prev = trackTile(course, g.board.center, s.i + 3);
        g.step();
        expect(g.onStag(w.id), `${g.tick - let_go} ticks on`).toBe(false);
      }
      w.pos = w.prev = trackTile(course, g.board.center, s.i + 3);
      g.step();
      expect(g.onStag(w.id)).toBe(true);
    });

    it("get about three in ten banked wisps on their tails, and about one in ten comes back in an alcove", () => {
      let on = 0, tucked = 0;
      const N = 2000, c = wood().board.center, alcove = new Set(course.alcoves.map(([x, y]) => `${c.x + x},${c.y + y}`));
      for (const [x, y] of course.alcoves) expect(wood().board.tile(pt(c.x + x, c.y + y))).toBe(Tile.Floor);
      const g = round(7), w = g.wisps[0]!;
      for (let k = 0; k < N; k++) {
        for (const s of g.stags) s.line = [];
        (g as unknown as { comeBack(w: Wisp): void }).comeBack(w);
        if (g.onStag(w.id)) on++;
        else if (alcove.has(`${w.pos.x},${w.pos.y}`)) tucked++;
      }
      expect(on / N).toBeGreaterThan(0.26);
      expect(on / N).toBeLessThan(0.34);
      expect(tucked / N).toBeGreaterThan(0.08);
      expect(tucked / N).toBeLessThan(0.13);
    });

    it("nudge people off the track by two tiles at most, never under a stag, still holding their wisp", () => {
      const g = round();
      const p = g.players[0]!, w = g.wisps.find((q) => q.guild === 0)!;
      for (let i = 0; i < L; i++) {
        const s = g.stags[0]!, to = trackTile(course, g.board.center, s.i + 3);
        p.pos = p.prev = to;
        p.path = [];
        p.pathGoal = null;
        p.action = { kind: "staff", wisp: w.id } as typeof p.action;
        (g as unknown as { stagTick(c: object): void }).stagTick(g.shrine.gimmicks.stags!);
        expect(g.underStag(p.pos)).toBe(false);
        expect(cheb(p.pos, to)).toBeLessThanOrEqual(2);
        expect(g.board.passable(p.pos, Mover.Walker)).toBe(true);
        expect(p.action.kind).toBe("staff");
      }
    });

    it("are used by the bots, and the old Night Glade has none", () => {
      const g = new Game(wood(), duo, 9);
      let taken = 0;
      for (let i = 0; i < ROUND_TICKS; i++) {
        for (const p of duo) {
          const c = botCommand(g, p.id, BOT_HARD, () => 0.5);
          if (c) g.command(p.id, c);
        }
        const rode = g.stags.flatMap((s) => s.line);
        g.step();
        taken += rode.filter((id) => !g.onStag(id) && g.wisps[id]!.touched).length;
      }
      expect(taken).toBeGreaterThan(5);
      expect(g.scores[0]! + g.scores[1]!).toBeGreaterThan(8);
      expect(new Game(shrineFor("night-glade", 2), duo, 1).snapshot().stags).toBeUndefined();
    });

    it.each([3, 4] as const)("have a wood of their own for %i guilds, a stag to each, with every track clear and every alcove in reach", (teams) => {
      const s = shrineFor("night-wood", teams), b = s.board, c = b.center, { track, starts, alcoves } = s.gimmicks.stags!.course, n = track.length;
      expect(walksBothWays(s)).toBe(true);
      expect(s.teams).toBe(teams);
      expect(b.tiles.filter((t) => t === Tile.Floor).length).toBeGreaterThan(wood().board.tiles.filter((t) => t === Tile.Floor).length * 1.4);
      track.forEach(([x, y], i) => {
        const [nx, ny] = track[(i + 1) % n]!;
        expect(Math.max(Math.abs(nx - x), Math.abs(ny - y))).toBe(1);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) expect(b.tile(pt(c.x + x + dx, c.y + y + dy)), `${x},${y}`).toBe(Tile.Floor);
      });
      expect(starts).toHaveLength(teams);
      // Evenly spaced, to the tile.
      starts.forEach((i, k) => expect(Math.abs(((starts[(k + 1) % teams]! - i + n) % n) - n / teams)).toBeLessThan(1));
      for (const [x, y] of alcoves) expect(b.tile(pt(c.x + x, c.y + y))).toBe(Tile.Floor);
      // Every guild starts as far from the fire.
      expect(new Set(s.starts.map((at) => cheb(at[0]!, c))).size).toBe(1);
      const open = (x: number, y: number) => b.tile(pt(c.x + x, c.y + y));
      const on = new Set(track.map(String));
      for (const [x, y] of track) expect(on.has(String(teams === 4 ? [-y, x] : [-x, y])), `${x},${y}`).toBe(true);
      if (teams === 3) for (let y = -c.y; y <= c.y; y++) for (let x = 0; x <= c.x; x++) expect(open(-x, y), `${x},${y}`).toBe(open(x, y));
    });

    it.each([3, 4] as const)("are run by the engine with %i guilds: all the stags roll, and nobody is left under one", (teams) => {
      const all = Array.from({ length: teams * 2 }, (_, k) => ({ id: k + 1, name: `P${k}`, guild: (k % teams) as 0 | 1 | 2 | 3 }));
      const g = new Game(shrineFor("night-wood", teams), all, 5);
      expect(g.stags).toHaveLength(teams);
      let rode = 0;
      for (let i = 0; i < ROUND_TICKS; i++) {
        for (const p of all) {
          const c = botCommand(g, p.id, BOT_HARD, () => 0.5);
          if (c) g.command(p.id, c);
        }
        g.step();
        rode += g.stags.reduce((k, s) => k + s.line.length, 0);
        for (const p of g.players) expect(g.underStag(p.pos), `tick ${i}`).toBe(false);
      }
      expect(rode).toBeGreaterThan(50);
      for (const n of g.scores) expect(n).toBeGreaterThan(0);
    });
  });

  it("mist hides a wisp inside it from the staff", () => {
    const def = SHRINE_DEFS.find((d) => d.id === "misty-stones")!;
    const g = new Game(buildShrine(def), duo, 1);
    const c = g.board.center;
    const fogged = (x: number, y: number) => !!g.board.fog?.[y * g.board.width + x];
    // At tick 0 a bank sits due east of the brazier: you can't see through it.
    expect(fogged(c.x + 9, c.y)).toBe(true);
    expect(g.board.canSee(pt(c.x + 5, c.y), pt(c.x + 13, c.y))).toBe(false);
    // It drifts on: an eighth of a lap later the east lies between two banks, clear.
    for (let i = 0; i < 19; i++) g.step();
    expect(fogged(c.x + 9, c.y)).toBe(false);
  });

  describe("the walled garden (the new Blossom Garden)", () => {
    const lawn = () => shrineFor("blossom-lawn", 2);

    it("is the same garden turned half round for two guilds, with every tile of ground joined up", () => {
      const s = lawn(), b = s.board, n = b.width * b.height;
      for (let i = 0; i < n; i++) expect(b.tiles[n - 1 - i]).toBe(b.tiles[i]);
      expect(s.starts.map((t) => t.length)).toEqual([2, 2]);
      expect(walksBothWays(s)).toBe(true);
      expect(s.gimmicks).toEqual({ garden: true });
    });

    it("has a bigger garden for four guilds, the same from all four sides, and one for three with the south side gone", () => {
      const four = shrineFor("blossom-lawn", 4), b = four.board, c = b.center;
      for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) expect(b.tile(pt(c.x - (y - c.y), c.y + (x - c.x))), `${x},${y}`).toBe(b.tile(pt(x, y)));
      for (const teams of [3, 4]) {
        const s = shrineFor("blossom-lawn", teams), ground = s.board.tiles.filter((t) => t === Tile.Floor).length;
        expect(s.teams).toBe(teams);
        expect(s.starts.map((t) => t.length)).toEqual(Array(teams).fill(2));
        expect(walksBothWays(s)).toBe(true);
        expect(ground).toBeGreaterThan(lawn().board.tiles.filter((t) => t === Tile.Floor).length * 1.5);
      }
    });

    it("rewards the right angle at each hedge corner with three and four guilds too", () => {
      for (const teams of [3, 4]) {
        const b = shrineFor("blossom-lawn", teams).board, c = b.center;
        // The wisp lies in the hedge gap at (6, -8), turned to each corner that the board has.
        for (let k = 0, x = 6, y = -8; k < 4; k++, [x, y] = [-y, x]) {
          const turn = (px: number, py: number) => { for (let i = 0; i < k; i++) [px, py] = [-py, px]; return pt(c.x + px, c.y + py); };
          expect(cheb(simulatePull(b, turn(-2, -2), pt(c.x + x, c.y + y)).end, c), `${teams} guilds, corner ${k}`).toBe(3);
          expect(simulatePull(b, turn(3, -1), pt(c.x + x, c.y + y)).end).toEqual(pt(c.x + x, c.y + y));
        }
      }
    });

    it("stands a boulder to the rules under each hedge, bed and tree of its plan", () => {
      for (const teams of [2, 3, 4]) {
        const b = shrineFor("blossom-lawn", teams).board;
        gardenPlan(teams).forEach((row, y) => [...row].forEach((ch, x) => expect(b.tile(pt(x, y)) === Tile.Rock, `${teams} guilds, ${x},${y}`).toBe("hft".includes(ch))));
      }
    });

    it("lets a wisp in the gap of a pond hedge be pulled right up to the fire from the far corner of it, while from the near side it sticks fast", () => {
      const b = lawn().board, c = b.center;
      for (const k of [1, -1]) {
        const wisp = pt(c.x + 6 * k, c.y - 8 * k);
        expect(b.tile(wisp)).toBe(Tile.Floor);
        expect(cheb(simulatePull(b, pt(c.x - 2 * k, c.y - 2 * k), wisp).end, c)).toBe(3);
        expect(simulatePull(b, pt(c.x + 3 * k, c.y - 1 * k), wisp).end).toEqual(wisp);
      }
    });

    it("keeps petal bursts a minute apart", () => expect(PETAL_BURST_EVERY * 0.6).toBe(60));
  });

  describe("the lit circle (the new Misty Stones)", () => {
    const moor = () => shrineFor("misty-moor", 2);
    const out = (g: Game, w: { pos: { x: number; y: number } }) => Math.hypot(w.pos.x - g.board.center.x, w.pos.y - g.board.center.y);
    /** Puts a wisp on the rim and steps until it is banked. */
    const bank = (g: Game, id = 0) => {
      const w = g.wisps[id]!, n = g.snapshot().scores[w.guild]!;
      w.pos = pt(g.board.center.x + 2, g.board.center.y);
      w.target = null;
      for (let i = 0; i < 12 && g.snapshot().scores[w.guild] === n; i++) g.step();
      expect(g.snapshot().scores[w.guild]).toBe(n + 1);
    };

    it("is the same moor turned half round, with a stone on each of the eight places", () => {
      const s = moor(), b = s.board, W = b.width, H = b.height;
      for (let i = 0; i < W * H; i++) expect(b.tiles[W * H - 1 - i]).toBe(b.tiles[i]);
      for (const teams of [2, 3, 4]) {
        const t = shrineFor("misty-moor", teams), c = t.board.center;
        for (const [x, y] of LIT_STONES) expect(t.board.tile(pt(c.x + x, c.y + y)), `${teams}`).toBe(Tile.Rock);
        expect(t.starts).toHaveLength(teams);
        expect(walksBothWays(t)).toBe(true);
      }
    });

    it("sends seven wisps in ten to 6-10 tiles out and the rest anywhere beyond", () => {
      const s = moor();
      let near = 0, all = 0, most = 0;
      for (let seed = 1; seed <= 200; seed++)
        for (const w of new Game(s, duo, seed).wisps) {
          const g = Math.hypot(w.pos.x - s.board.center.x, w.pos.y - s.board.center.y);
          expect(g).toBeGreaterThanOrEqual(6);
          if (g <= 10) near++;
          else expect(g).toBeGreaterThanOrEqual(11);
          most = Math.max(most, g);
          all++;
        }
      expect(near / all).toBeGreaterThan(0.65);
      expect(near / all).toBeLessThan(0.75);
      expect(most).toBeGreaterThan(16);
    });

    it("sends one wisp in ten to an alcove: pulled out from a few tiles by the fire, or after a longer run", () => {
      for (const teams of [2, 4]) {
        const s = shrineFor("misty-moor", teams), b = s.board, c = b.center;
        const nooks = new Set(s.alcoves.map((p) => `${p.x},${p.y}`));
        const crew: JoinSpec[] = Array.from({ length: teams * 2 }, (_, id) => ({ id, guild: (id % teams) as JoinSpec["guild"], name: `P${id}` }));
        let all = 0, there = 0;
        for (let seed = 1; seed <= 400; seed++) for (const w of new Game(s, crew, seed).wisps) all++, (there += nooks.has(`${w.pos.x},${w.pos.y}`) ? 1 : 0);
        expect(there / all, `${teams}`).toBeGreaterThan(0.08);
        expect(there / all, `${teams}`).toBeLessThan(0.14);
        for (const w of s.alcoves) {
          expect(s.farField.some((p) => samePt(p, w)), `${teams}: ${w.x - c.x},${w.y - c.y}`).toBe(true);
          // Within 5 tiles of the brazier: only a few places, and at least one, bring it 3 tiles nearer.
          let good = 0;
          for (let y = c.y - 5; y <= c.y + 5; y++)
            for (let x = c.x - 5; x <= c.x + 5; x++) {
              const p = pt(x, y);
              if (!b.passable(p, Mover.Walker) || cheb(p, w) > PULL_REACH || !b.canSee(p, w)) continue;
              if (cheb(simulatePull(b, p, w, 30, s.gimmicks).end, c) <= cheb(w, c) - 3) good++;
            }
          expect(good, `${teams}: ${w.x - c.x},${w.y - c.y}`).toBeLessThanOrEqual(8);
          if (teams === 2) expect(good, `${w.x - c.x},${w.y - c.y}`).toBeGreaterThan(0);
        }
      }
    });

    it("lights a stone a bank, whoever banks, and the eighth starts a rush", () => {
      for (const call of [false, true]) {
        const base = moor(), g = new Game({ ...base, gimmicks: { circle: { ...base.gimmicks.circle!, call } } }, duo, 5);
        expect(g.snapshot().circle).toEqual({ lit: 0, rush: 0 });
        for (let k = 1; k < 8; k++) {
          bank(g, k % 2 ? 0 : 3);
          expect(g.snapshot().circle).toEqual({ lit: k, rush: 0 });
        }
        // One wisp lies far out in nobody's hands, and one is being pulled.
        const far = moor().farField[0]!, held = moor().farField.at(-1)!;
        const loose = g.wisps[1]!, mine = g.wisps[2]!;
        loose.pos = pt(far.x, far.y);
        mine.pos = pt(held.x, held.y);
        mine.holder = 1;
        bank(g);
        const at = g.snapshot();
        expect(at.circle).toEqual({ lit: 8, rush: 17 });
        // Wisps already out there stay put, unless the map calls them in: then one is drawn flying from where it lay.
        if (call) expect(out(g, loose)).toBeLessThanOrEqual(10);
        else expect(loose.pos).toEqual(pt(far.x, far.y));
        expect(at.wisps[1]).toMatchObject({ px: far.x, py: far.y });
        expect(out(g, mine)).toBeGreaterThan(10);
        // A bank in the rush scores but lights nothing, and its wisp comes back 4 to 10 tiles out.
        bank(g);
        expect(g.snapshot().circle!.lit).toBe(8);
        expect(out(g, g.wisps[0]!)).toBeGreaterThanOrEqual(4);
        expect(out(g, g.wisps[0]!)).toBeLessThanOrEqual(10);
        while (g.tick < at.tick + 17) g.step();
        expect(g.snapshot().circle).toEqual({ lit: 0, rush: 0 });
        bank(g);
        expect(g.snapshot().circle).toEqual({ lit: 1, rush: 0 });
      }
      expect(moor().gimmicks.circle!.call).toBe(true);
    });

    it("other maps have no lit circle", () => {
      expect(new Game(shrineFor("misty-stones", 2), duo, 1).snapshot().circle).toBeUndefined();
    });
  });

  it("standing on a pressure plate opens that quarter's shortcut gates, and only while you stand there", () => {
    const def = SHRINE_DEFS.find((d) => d.id === "old-bastion")!;
    const g = new Game(buildShrine(def), duo, 1);
    const c = g.board.center;
    const gate = pt(c.x - 6, c.y - 6);
    expect(g.board.tile(gate)).toBe(Tile.Wall);
    // The middle arches are open without anyone on a plate, so a lone lamplighter can score.
    expect(g.board.tile(pt(c.x, c.y - 6))).toBe(Tile.Floor);
    g.players[0]!.pos = pt(c.x - 9, c.y - 9);
    g.step();
    expect(g.board.tile(gate)).toBe(Tile.Gate);
    expect(g.board.tile(pt(c.x + 6, c.y + 6))).toBe(Tile.Wall);
    g.players[0]!.pos = pt(c.x - 9, c.y - 12);
    g.step();
    expect(g.board.tile(gate)).toBe(Tile.Wall);
  });

  it("a wisp left on a sun glyph is relayed toward the brazier", () => {
    const shrine = openShrine([pt(13, 2)], [pt(20, 23)]);
    shrine.board.tiles[2 * 27 + 13] = Tile.Glyph;
    shrine.gimmicks = { glyphs: 6 };
    const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 1, 1);
    g.players[0]!.pos = pt(2, 24);
    g.step();
    g.step();
    // 4 tiles in, two a tick, straight down toward the brazier.
    expect(g.wisps[0]!.pos).toEqual(pt(13, 6));
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(13, 6));
  });

  describe("Tidepool Steps: New Tide", () => {
    const shrine = shrineFor("tidepool-tide", 2), b = shrine.board, W = b.width, tide = shrine.gimmicks.sandbars!;
    const bars = b.tiles.flatMap((t, i) => (t === Tile.Sandbar ? [pt(i % W, Math.floor(i / W))] : []));
    const flip = (p: Pt) => pt(W - 1 - p.x, b.height - 1 - p.y);
    const nooks = [pt(15, 5), flip(pt(15, 5))];
    const flooded = () => new Board(W, b.height, b.tiles.map((t) => (t === Tile.Sandbar ? Tile.Water : t)));
    /** Steps from any of `from` to every tile a lamplighter can walk to. */
    const steps = (board: Board, from: Pt[]) => {
      const d = new Map(from.map((p) => [`${p.x},${p.y}`, 0])), q = [...from];
      for (const p of q)
        for (const dir of DIRS) {
          const n = pt(p.x + dir.x, p.y + dir.y);
          if (d.has(`${n.x},${n.y}`) || !board.canStep(p, dir.x, dir.y, Mover.Walker)) continue;
          d.set(`${n.x},${n.y}`, d.get(`${p.x},${p.y}`)! + 1);
          q.push(n);
        }
      return d;
    };

    it("leaves nobody cut off in either tide, and is as long a walk for both guilds", () => {
      expect(bars.length).toBe(52);
      for (const board of [b, flooded()]) {
        const [dawn, dusk] = [steps(board, shrine.starts[0]!), steps(board, shrine.starts[1]!)];
        board.tiles.forEach((_, i) => {
          const p = pt(i % W, Math.floor(i / W)), o = flip(p);
          if (!board.passable(p, Mover.Walker)) return;
          expect(dawn.get(`${p.x},${p.y}`), `(${p.x},${p.y})`).toBeDefined();
          expect(dawn.get(`${p.x},${p.y}`)).toBe(dusk.get(`${o.x},${o.y}`));
        });
      }
    });

    it("floods and dries on the clock, and floats whoever is caught to dry ground within two tiles", () => {
      for (const bar of bars) {
        const g = new Game(shrine, duo, 1);
        for (let t = 1; t < tide.low; t++) g.step();
        expect(g.board.tile(bar)).toBe(Tile.Sandbar);
        const [a, z] = g.players;
        a!.pos = bar;
        z!.pos = flip(bar);
        g.step();
        expect(g.tick).toBe(tide.low);
        for (const p of g.players) expect(g.board.tile(p.pos)).toBe(Tile.Floor);
        expect(cheb(a!.pos, bar)).toBeLessThanOrEqual(2);
        // The water treats both guilds alike.
        expect(z!.pos).toEqual(flip(a!.pos));
        expect(bars.every((p) => g.board.tile(p) === Tile.Water)).toBe(true);
        for (let t = 0; t < tide.high; t++) g.step();
        expect(bars.every((p) => g.board.tile(p) === Tile.Sandbar)).toBe(true);
      }
      // The shrine itself, which every round shares, is untouched.
      expect(b.tile(bars[0]!)).toBe(Tile.Sandbar);
    });

    it("never moves a wisp", () => {
      const g = new Game(shrine, duo, 5);
      const from = g.wisps.map((w) => w.pos);
      for (let t = 0; t < 2 * (tide.low + tide.high); t++) g.step();
      expect(g.wisps.map((w) => w.pos)).toEqual(from);
    });

    it("lets every wisp be pulled straight over the fire from dry ground at high tide", () => {
      const board = flooded(), dry = board.tiles.flatMap((t, i) => (t === Tile.Floor ? [pt(i % W, Math.floor(i / W))] : []));
      expect(shrine.spawnField.some((p) => b.tile(p) === Tile.Water)).toBe(true);
      expect(shrine.spawnField.some((p) => b.tile(p) === Tile.Sandbar)).toBe(true);
      for (const w of shrine.spawnField.filter((p) => !nooks.some((n) => samePt(n, p))))
        expect(dry.some((s) => cheb(s, w) <= PULL_REACH && !samePt(s, w) && board.canSee(s, w) && board.inBankZone(simulatePull(board, s, w, 30, {}).end)), `(${w.x},${w.y})`).toBe(true);
    });

    it("hides a wisp spot behind each wreck that the end of a sandbar can pull from, seven steps short of walking up to it", () => {
      for (const [k, nook] of nooks.entries()) {
        expect(shrine.spawnField.some((p) => samePt(p, nook))).toBe(true);
        const islet = b.tiles.flatMap((_, i) => { const p = pt(i % W, Math.floor(i / W)); return cheb(p, b.center) <= 3 && b.passable(p, Mover.Walker) ? [p] : []; });
        const walk = steps(b, islet), spot = k ? flip(pt(23, 9)) : pt(23, 9);
        expect(islet.some((p) => b.canSee(p, nook))).toBe(false);
        expect(b.tile(spot)).toBe(Tile.Sandbar);
        expect(b.canSee(spot, nook)).toBe(true);
        expect(cheb(simulatePull(b, spot, nook, 30, {}).end, b.center)).toBeLessThanOrEqual(cheb(nook, b.center) - 3);
        expect(walk.get(`${spot.x},${spot.y}`)).toBe(3);
        const beside = [...walk].filter(([at]) => { const [x, y] = at.split(",").map(Number); return cheb(pt(x!, y!), nook) <= 2 && b.canSee(pt(x!, y!), nook); });
        expect(Math.min(...beside.map(([, n]) => n))).toBe(10);
      }
    });

    describe.each([3, 4])("for %i guilds", (teams) => {
      const big = shrineFor("tidepool-tide", teams), at = big.board, w = at.width, c = at.center;
      const high = new Board(w, at.height, at.tiles.map((t) => (t === Tile.Sandbar ? Tile.Water : t)));
      const all = at.tiles.map((_, i) => pt(i % w, Math.floor(i / w)));
      /** An offset from the centre drawn for the north (or, for a start, the west), turned to guild `k`'s side. */
      const turned = (x: number, y: number, k: number) => { for (let n = 0; n < k; n++) [x, y] = [-y, x]; return pt(c.x + x, c.y + y); };
      const nookOf = (k: number) => turned(-12, 6, k);

      it("has an island of its own, with room for every guild and nobody cut off in either tide", () => {
        expect(big.starts.length).toBe(teams);
        expect(all.filter((p) => at.passable(p, Mover.Walker)).length).toBeGreaterThan(1100);
        for (const board of [at, high]) {
          const d = steps(board, big.starts[0]!);
          for (const p of all) if (board.passable(p, Mover.Walker)) expect(d.has(`${p.x},${p.y}`), `(${p.x - c.x},${p.y - c.y})`).toBe(true);
        }
      });

      it("gives every guild the same walk to the fire and to its own nook, in either tide", () => {
        for (const board of [at, high]) {
          const walks = big.starts.map((from, k) => {
            const d = steps(board, from), near = (is: (p: Pt) => boolean) => Math.min(...all.filter(is).map((p) => d.get(`${p.x},${p.y}`) ?? 99));
            return [near((p) => cheb(p, c) <= 2), near((p) => cheb(p, nookOf(k)) <= 1)];
          });
          for (const walk of walks) expect(walk).toEqual(walks[0]);
          expect(walks[0]![0]).toBeLessThanOrEqual(18);
        }
      });

      it("floats whoever the tide catches to dry ground within three tiles", () => {
        const js = Array.from({ length: teams }, (_, k) => ({ id: k + 1, guild: k as 0 | 1 | 2 | 3, name: `T${k}` }));
        for (const bar of all.filter((p) => at.tile(p) === Tile.Sandbar)) {
          const g = new Game(big, js, 1);
          while (g.tick < tide.low - 1) g.step();
          g.players[0]!.pos = bar;
          g.step();
          expect(g.board.tile(g.players[0]!.pos)).toBe(Tile.Floor);
          expect(cheb(g.players[0]!.pos, bar)).toBeLessThanOrEqual(3);
        }
      });

      it("lets every wisp near the fire be pulled straight over it from dry ground at high tide", () => {
        const dry = all.filter((p) => high.passable(p, Mover.Walker));
        expect(big.spawnField.some((p) => at.tile(p) === Tile.Water)).toBe(true);
        for (const p of big.spawnField)
          expect(dry.some((s) => cheb(s, p) <= PULL_REACH && !samePt(s, p) && high.canSee(s, p) && high.inBankZone(simulatePull(high, s, p, 30, {}).end)), `(${p.x - c.x},${p.y - c.y})`).toBe(true);
      });

      it("has a nook for every guild that the end of a sandbar can pull from, eight steps short of walking up to it", () => {
        const islet = all.filter((p) => cheb(p, c) <= 4 && at.passable(p, Mover.Walker)), walk = steps(at, islet);
        expect(big.alcoves.length).toBe(teams);
        for (let k = 0; k < teams; k++) {
          const nook = nookOf(k), spot = turned(-7, -4, k);
          expect(big.alcoves.some((p) => samePt(p, nook))).toBe(true);
          expect(at.tile(spot)).toBe(Tile.Sandbar);
          expect(at.canSee(spot, nook)).toBe(true);
          expect(cheb(simulatePull(at, spot, nook, 30, {}).end, c)).toBeLessThanOrEqual(cheb(nook, c) - 3);
          const beside = all.filter((p) => cheb(p, nook) <= 2 && at.passable(p, Mover.Walker) && at.canSee(p, nook));
          expect(Math.min(...beside.map((p) => walk.get(`${p.x},${p.y}`)!)) - walk.get(`${spot.x},${spot.y}`)!).toBe(8);
        }
      });
    });

    it("an Earth Wall on a sandbar leaves behind whatever the tide has made of it", () => {
      const g = new Game(shrine, duo, 1, 3, { powerups: true });
      const at = bars[0]!, i = at.y * W + at.x;
      g.board.tiles[i] = Tile.Wall;
      g.walls.push({ x: at.x, y: at.y, until: tide.low + 3, under: Tile.Sandbar });
      for (let t = 0; t < tide.low + 1; t++) g.step();
      expect(g.board.tile(at)).toBe(Tile.Wall);
      for (let t = 0; t < 4; t++) g.step();
      expect(g.board.tile(at)).toBe(Tile.Water);
    });
  });

  it("teammates pulling one wisp pull it toward the point between them", () => {
    const roster: JoinSpec[] = [
      { id: 1, guild: 0, name: "A" },
      { id: 2, guild: 0, name: "C" },
    ];
    const g = new Game(openShrine([pt(13, 6)], [pt(20, 23)]), roster, 1, 1);
    // One due south, one due east of it: alone each would pull it straight; together it goes
    // diagonally toward the point between them.
    g.players[0]!.pos = pt(13, 12);
    g.players[1]!.pos = pt(19, 6);
    g.command(1, { action: { kind: "staff", wisp: 0 } });
    g.command(2, { action: { kind: "staff", wisp: 0 } });
    g.step();
    expect(g.wisps[0]!.target).toEqual(pt(15, 8));
    g.step();
    expect(g.wisps[0]!.pos).toEqual(pt(14, 7));
    // Opposite sides: a tug of war, and it stays put.
    const h = new Game(openShrine([pt(13, 6)], [pt(20, 23)]), roster, 1, 1);
    h.players[0]!.pos = pt(13, 10);
    h.players[1]!.pos = pt(13, 2);
    h.command(1, { action: { kind: "staff", wisp: 0 } });
    h.command(2, { action: { kind: "staff", wisp: 0 } });
    h.step();
    h.step();
    expect(h.wisps[0]!.pos).toEqual(pt(13, 6));
  });

  it("is deterministic and ends after the round", () => {
    const run = () => {
      const g = new Game(allShrines()[1]!, duo, 42);
      for (let t = 0; t < ROUND_TICKS + 5; t++) {
        if (t % 7 === 0) g.command(1, { action: { kind: "staff", wisp: t % 2 } });
        if (t % 5 === 0) g.command(2, { action: { kind: "staff", wisp: 2 + (t % 2) } });
        g.step();
      }
      return JSON.stringify(g.snapshot());
    };
    const a = run();
    expect(a).toBe(run());
    expect(JSON.parse(a).tick).toBe(ROUND_TICKS);
  });
});

describe("ice", () => {
  it("slides you the way you last stepped until you leave it", () => {
    const shrine = openShrine();
    const W = shrine.board.width;
    for (const x of [6, 7, 8]) shrine.board.tiles[5 * W + x] = Tile.Ice;
    const g = new Game(shrine, duo, 1);
    const p = g.players[0]!;
    p.pos = pt(4, 5);
    p.run = false;
    g.command(1, { action: { kind: "walk", to: pt(6, 5) } });
    g.step(); // (5,5)
    g.step(); // onto the ice at (6,5)
    expect(p.pos).toEqual(pt(6, 5));
    g.step();
    expect(p.pos).toEqual(pt(7, 5));
    expect(p.slid).toBe(true);
    g.step();
    expect(p.pos).toEqual(pt(8, 5));
    g.step(); // off the ice at (9,5)
    expect(p.pos).toEqual(pt(9, 5));
    g.step(); // on plain floor and idle: stays put
    expect(p.pos).toEqual(pt(9, 5));
    expect(p.slid).toBe(false);
  });

  it("stops a slide at a wall", () => {
    const shrine = openShrine();
    const W = shrine.board.width;
    shrine.board.tiles[5 * W + 6] = Tile.Ice;
    shrine.board.tiles[5 * W + 7] = Tile.Wall;
    const g = new Game(shrine, duo, 1);
    const p = g.players[0]!;
    p.pos = pt(5, 5);
    p.run = false;
    g.command(1, { action: { kind: "walk", to: pt(6, 5) } });
    g.step();
    g.step();
    expect(p.pos).toEqual(pt(6, 5));
    expect(p.slid).toBe(false);
  });
});

describe("co-op hard bots", () => {
  const teamScore = (coop: boolean) => {
    let seedR = 7;
    const rand = () => (seedR = (seedR * 16807) % 2147483647) / 2147483647;
    const roster: JoinSpec[] = [1, 2].map((id) => ({ id, guild: 0, name: "b" + id }));
    let total = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const g = new Game(shrineFor("fairy-ring", 2), roster, seed);
      for (let t = 0; t < ROUND_TICKS; t++) {
        for (const r of roster) {
          const c = botCommand(g, r.id, { ...BOT_HARD, coop, coopLapse: 0 }, rand);
          if (c) g.command(r.id, c);
        }
        g.step();
      }
      total += g.scores[0]!;
    }
    return total;
  };

  it("bank more as a pair than two hard bots each playing alone (with their teamwork lapses off)", () => {
    expect(teamScore(true)).toBeGreaterThan(teamScore(false) * 1.3);
  });

  it("coord with a person: each takes a half and the bot feeds what's out of the person's reach", () => {
    const score = (coop: boolean) => {
      let seedR = 11;
      const rand = () => (seedR = (seedR * 16807) % 2147483647) / 2147483647;
      let total = 0;
      for (let seed = 1; seed <= 3; seed++) {
        const g = new Game(shrineFor("fairy-ring", 2), [{ id: 1, guild: 0, name: "me" }, { id: 2, guild: 0, name: "bot" }], seed);
        for (let t = 0; t < ROUND_TICKS; t++) {
          // The person plays their half of the shrine, moving about inside the archways.
          const p = halfCommand(g, g.players[0]!, g.players[1]!, rand, { ...BOT_HARD, sloppiness: 0 }, false);
          if (p) g.command(1, p);
          const c = botCommand(g, 2, { ...BOT_HARD, coop }, rand);
          if (c) g.command(2, c);
          g.step();
        }
        total += g.scores[0]!;
      }
      return total;
    };
    expect(score(true)).toBeGreaterThan(score(false) * 1.15);
  });
});

describe("match types", () => {
  it("a score race ends as soon as a guild reaches the target; a timed round runs its length", () => {
    const players: JoinSpec[] = [
      { id: 1, guild: 0, name: "A" },
      { id: 2, guild: 1, name: "B" },
    ];
    const race = new Game(openShrine(), players, 7, 1, { target: 3, roundTicks: 1000 });
    race.step();
    expect(race.finished).toBe(false);
    race.scores[1] = 3;
    expect(race.finished).toBe(true);
    const timed = new Game(openShrine(), players, 7, 1, { roundTicks: 50 });
    for (let i = 0; i < 49; i++) timed.step();
    expect(timed.finished).toBe(false);
    timed.step();
    expect(timed.finished).toBe(true);
    expect(new Game(openShrine(), players, 7, 1).finished).toBe(false);
    expect(ROUND_TICKS).toBe(200);
  });

  const two: JoinSpec[] = [
    { id: 1, guild: 0, name: "A" },
    { id: 2, guild: 1, name: "B" },
  ];

  it("Bonfire: the guild holding the most wisps in the ring scores them; the brazier doesn't score", () => {
    const g = new Game(openShrine(), two, 7, 3, { bonfire: true, roundTicks: 1000 });
    g.step();
    const at = g.bonfireAt;
    const [a, b, c] = g.wisps;
    for (const w of [a!, b!]) { w.guild = 0; w.pos = pt(at.x, at.y); w.prev = w.pos; }
    c!.guild = 1; c!.pos = pt(at.x + 1, at.y); c!.prev = c!.pos;
    let scored = false;
    for (let i = 0; i < 5 && !scored; i++) {
      for (const w of [a!, b!]) w.pos = pt(at.x, at.y);
      c!.pos = pt(at.x + 1, at.y);
      g.step();
      scored = g.bonfireScored !== null;
    }
    expect(g.bonfireScored).toBe(0);
    expect(g.scores).toEqual([2, 0]);
    expect(g.snapshot().bonfire?.r).toBeGreaterThan(2);
    expect(g.winner()).toBe(0);
  });

  it("Bonfire: a wisp someone moved and then left alone for 30 s goes back to a spawn, unless it sits in the burning ring", () => {
    const g = new Game(openShrine(), two, 7, 3, { bonfire: true, roundTicks: 1000 });
    g.step();
    const at = g.bonfireAt;
    const [parked, inRing, fresh] = g.wisps;
    const far = pt(at.x + 6, at.y);
    parked!.pos = far; parked!.stirred = true;
    inRing!.pos = pt(at.x, at.y); inRing!.stirred = true;
    const home = { ...fresh!.pos };
    let went = 0;
    for (let i = 1; i <= 200 && !went; i++) {
      const burning = !g.bonfireMoving() && g.bonfireAt.x === at.x && g.bonfireAt.y === at.y;
      g.step();
      // While the fire burns on it, the wisp in the ring isn't counted as left alone.
      if (burning && !g.bonfireMoving()) expect(inRing!.idle ?? 0).toBe(0);
      if (!parked!.stirred) went = i;
    }
    expect(went).toBeGreaterThanOrEqual(BONFIRE.idle);
    expect(parked!.pos).not.toEqual(far);
    // A wisp nobody has moved stays where it spawned.
    expect(fresh!.pos).toEqual(home);
  });

  it("Bonfire: it burns in a spot, then glides to the next over 5 ticks without scoring, then burns there", () => {
    const g = new Game(openShrine(), two, 7, 2, { bonfire: true, roundTicks: 1000 });
    g.step();
    let s = g.snapshot().bonfire!;
    expect(s.state).toBe("active");
    const next = s.next!;
    while (g.snapshot().bonfire!.state === "active") g.step();
    s = g.snapshot().bonfire!;
    expect(s.state).toBe("moving");
    expect(s).toMatchObject({ x: next.x, y: next.y, travelOf: 5 });
    expect(s.from).not.toBeNull();
    let moving = 0;
    while (g.snapshot().bonfire!.state === "moving") {
      // Nothing scores on the way, however many wisps sit where it's going.
      for (const w of g.wisps) w.pos = pt(next.x, next.y);
      const before = g.scores.join();
      g.step();
      if (g.snapshot().bonfire!.state === "moving") expect(g.scores.join()).toBe(before);
      moving++;
    }
    expect(moving).toBeGreaterThanOrEqual(4);
    expect(moving).toBeLessThanOrEqual(5);
    // Burning again: the first pulse comes 5 ticks after it lands.
    expect(g.snapshot().bonfire!.pulseIn).toBe(5);
  });

  it("Bonfire: a tie in the ring scores nobody", () => {
    const g = new Game(openShrine(), two, 7, 2, { bonfire: true, roundTicks: 1000 });
    for (let i = 0; i < 12; i++) {
      const at = g.bonfireAt;
      g.wisps[0]!.guild = 0; g.wisps[0]!.pos = pt(at.x, at.y);
      g.wisps[1]!.guild = 1; g.wisps[1]!.pos = pt(at.x, at.y + 1);
      for (const w of g.wisps.slice(2)) w.pos = pt(at.x + 9, at.y + 9);
      const tie = g.scores.join();
      g.step();
      // Only count ticks where the ring stayed put (when it moves, it scores at the new spot).
      if (g.bonfireAt.x === at.x && g.bonfireAt.y === at.y) {
        expect(g.bonfireScored).toBe(null);
        expect(g.scores.join()).toBe(tie);
      }
    }
  });

  it("Last light: flames burn down, a dark guild is out, and the last one lit wins", () => {
    const g = new Game(openShrine(), two, 7, 1, { lastLight: true, roundTicks: 10000 });
    expect(g.snapshot().flames).toEqual([100, 100]);
    g.step();
    expect(g.flames[0]).toBeLessThan(100);
    g.flames[1] = 1;
    g.step();
    expect(g.flames[1]).toBe(0);
    expect(g.finished).toBe(true);
    expect(g.winner()).toBe(0);
  });

  it("Last light: banking a wisp feeds the flame, up to full", () => {
    const g = new Game(openShrine(), two, 7, 1, { lastLight: true, roundTicks: 10000 });
    g.flames[0] = 30;
    (g as unknown as { bankWisp(w: unknown): void }).bankWisp(g.wisps.find((w) => w.guild === 0)!);
    expect(g.flames[0]).toBe(55);
    g.flames[0] = 95;
    (g as unknown as { bankWisp(w: unknown): void }).bankWisp(g.wisps.find((w) => w.guild === 0)!);
    expect(g.flames[0]).toBe(100);
  });

  it("Golden wisp: one wisp turns gold now and then, and banking it is worth 5", () => {
    const g = new Game(openShrine(), two, 7, 2, { golden: true, roundTicks: 1000 });
    for (let i = 0; i < 60 && !g.wisps.some((w) => w.golden); i++) g.step();
    const gold = g.wisps.filter((w) => w.golden);
    expect(gold.length).toBe(1);
    expect(g.snapshot().wisps.find((w) => w.id === gold[0]!.id)?.gold).toBe(true);
    const before = g.scores[gold[0]!.guild]!;
    (g as unknown as { bankWisp(w: unknown): void }).bankWisp(gold[0]!);
    expect(g.scores[gold[0]!.guild]).toBe(before + 5);
    expect(gold[0]!.golden).toBe(false);
    const plain = new Game(openShrine(), two, 7, 2, { roundTicks: 1000 });
    for (let i = 0; i < 60; i++) plain.step();
    expect(plain.wisps.some((w) => w.golden)).toBe(false);
  });

  it("Golden wisp: rivals can only push a claimed one, and it goes free when its guild leaves it alone", () => {
    const g = new Game(openShrine(), two, 7, 2, { golden: true, roundTicks: 1000 });
    const w = g.wisps.find((o) => o.guild === 0)!;
    const rival = g.players.find((p) => p.guild === 1)!;
    const i = g.wisps.indexOf(w);
    w.golden = true;
    w.goldHeld = true;
    w.goldTouch = g.tick;
    rival.pos = pt(13, 12);
    w.pos = w.prev = pt(13, 8);
    // A pull does nothing: it stays its guild's, and where it was.
    rival.mode = "pull";
    expect(g.canAffect(rival, w)).toBe(false);
    g.command(rival.id, { action: { kind: "staff", wisp: i } });
    g.step();
    expect(w.guild).toBe(0);
    expect(w.pos).toEqual(pt(13, 8));
    // A push moves it away but doesn't claim it.
    g.command(rival.id, { toggleMode: true, action: { kind: "staff", wisp: i } });
    for (let k = 0; k < 4; k++) g.step();
    expect(rival.mode).toBe("push");
    expect(w.guild).toBe(0);
    expect(w.pos.y).toBeLessThan(8);
    g.command(rival.id, { toggleMode: true, action: { kind: "idle" } });
    // Left alone by its guild for long enough, it goes free: the snapshot counts down, then the next touch has it.
    w.goldTouch = g.tick;
    w.target = null;
    w.holder = null;
    for (let k = 0; k < GOLDEN.loose - 1; k++) g.step();
    expect(w.goldHeld).toBe(true);
    expect(g.snapshot().wisps.find((o) => o.id === w.id)?.kept).toBe(1);
    g.step();
    expect(w.goldHeld).toBe(false);
    expect(g.snapshot().wisps.find((o) => o.id === w.id)?.kept).toBeUndefined();
    rival.energy = 80;
    w.pos = w.prev = pt(13, 8);
    g.command(rival.id, { action: { kind: "staff", wisp: i } });
    g.step();
    expect(w.guild).toBe(1);
    expect(w.goldHeld).toBe(true);
  });

  it("A wisp nobody is holding has no holder: a golden one its guild walked away from goes free, and a rival may push a wisp the tick its staff leaves", () => {
    const g = new Game(openShrine(), two, 7, 2, { golden: true, roundTicks: 1000 });
    const w = g.wisps.find((o) => o.guild === 0)!;
    const own = g.players.find((p) => p.guild === 0)!, rival = g.players.find((p) => p.guild === 1)!;
    const i = g.wisps.indexOf(w);
    w.golden = true;
    w.goldHeld = true;
    w.goldTouch = g.tick;
    own.pos = pt(10, 8);
    rival.pos = pt(13, 12);
    w.pos = w.prev = pt(13, 8);
    g.command(own.id, { action: { kind: "staff", wisp: i } });
    g.step();
    expect(w.holder).toBe(own.id);
    // The staff comes off. The tick after, a rival's push is not turned away.
    g.command(own.id, { action: { kind: "idle" } });
    g.step();
    rival.energy = 80;
    rival.mode = "push";
    g.command(rival.id, { action: { kind: "staff", wisp: i } });
    g.step();
    expect(rival.slipped).toBe(false);
    g.command(rival.id, { action: { kind: "idle" } });
    // Nobody on it: within a few ticks it has no holder, and 8 quiet ticks later the claim is gone.
    for (let k = 0; k < 4; k++) g.step();
    expect(w.holder).toBeNull();
    expect(w.goldHeld).toBe(true);
    for (let k = 0; k < GOLDEN.loose + 2; k++) g.step();
    expect(w.goldHeld).toBe(false);
  });

  it("gives a rival who clicks a wisp first two ticks on it before its guild takes it back, but not without the energy, and not against a staff already on it", () => {
    const set = () => {
      const g = new Game(openShrine(), two, 7, 2, { roundTicks: 1000 });
      const w = g.wisps.find((o) => o.guild === 0)!, i = g.wisps.indexOf(w);
      const own = g.players.find((p) => p.guild === 0)!, rival = g.players.find((p) => p.guild === 1)!;
      own.pos = own.prev = pt(10, 8);
      rival.pos = rival.prev = pt(13, 12);
      w.pos = w.prev = pt(13, 8);
      rival.energy = 80;
      rival.mode = "push";
      return { g, w, i, own, rival };
    };
    // The rival clicks first. The wisp's guild clicks the tick after: the rival keeps it that tick, and loses it the next.
    {
      const { g, w, i, own, rival } = set();
      g.command(rival.id, { action: { kind: "staff", wisp: i } });
      g.step();
      expect(w.holder).toBe(rival.id);
      g.command(own.id, { action: { kind: "staff", wisp: i } });
      g.step();
      expect(w.holder).toBe(rival.id);
      expect(own.slipped).toBe(false);
      g.step();
      expect(w.holder).toBe(own.id);
      expect(rival.slipped).toBe(true);
    }
    // Both on the same tick: the wisp's guild has it.
    {
      const { g, w, i, own, rival } = set();
      g.command(rival.id, { action: { kind: "staff", wisp: i } });
      g.command(own.id, { action: { kind: "staff", wisp: i } });
      g.step();
      g.step();
      expect(w.holder).toBe(own.id);
    }
    // Its guild's staff is already on it: the rival's click is turned away, as before.
    {
      const { g, w, i, own, rival } = set();
      g.command(own.id, { action: { kind: "staff", wisp: i } });
      g.step();
      g.command(rival.id, { action: { kind: "staff", wisp: i } });
      g.step();
      expect(w.holder).toBe(own.id);
      expect(rival.slipped).toBe(true);
    }
    // Too little energy to push: no hold, so nothing to keep.
    {
      const { g, w, i, own, rival } = set();
      // (A tick's rest refills some before the staff lands, so start from nothing.)
      rival.energy = 0;
      expect(FOE_ENERGY.refill).toBeLessThan(FOE_ENERGY.cost);
      g.command(rival.id, { action: { kind: "staff", wisp: i } });
      g.step();
      expect(w.holder).toBeNull();
      g.command(own.id, { action: { kind: "staff", wisp: i } });
      g.step();
      expect(w.holder).toBe(own.id);
    }
  });

  it("Bonfire: the wisps left in the ring go when the fire moves on", () => {
    const g = new Game(openShrine(), two, 7, 4, { bonfire: true, roundTicks: 5000 });
    for (let k = 0; k < 400 && g.bonfireMoving(); k++) g.step();
    const at = g.snapshot().bonfire!;
    const w = g.wisps[0]!;
    w.pos = w.prev = pt(at.x, at.y);
    w.target = null;
    expect(g.inBonfire(w.pos)).toBe(true);
    for (let k = 0; k < 2000 && !g.bonfireMoving(); k++) g.step();
    expect(g.bonfireMoving()).toBe(true);
    expect(Math.hypot(w.pos.x - at.x, w.pos.y - at.y)).toBeGreaterThan(0);
    expect(w.pos).not.toEqual(pt(at.x, at.y));
  });

  it("Golden wisp: a rival's Freeze on a claimed one shakes it loose after 8 ticks", () => {
    const g = new Game(openShrine(), two, 7, 2, { golden: true, powerups: true, roundTicks: 1000 });
    const w = g.wisps.find((o) => o.guild === 0)!;
    const rival = g.players.find((p) => p.guild === 1)!;
    w.golden = true;
    w.goldHeld = true;
    w.goldTouch = g.tick;
    rival.pos = pt(13, 12);
    w.pos = w.prev = pt(13, 8);
    rival.items = [{ kind: "freeze", until: g.tick + 50 }];
    g.command(rival.id, { use: { at: { x: 13, y: 9 } } });
    g.step();
    expect(w.frozen).toBeGreaterThan(g.tick);
    // It stays its own guild's for the count, then it is anyone's, still frozen.
    for (let k = 1; k < GOLDEN.loose; k++) {
      expect(w.goldHeld).toBe(true);
      expect(w.guild).toBe(0);
      g.step();
    }
    expect(w.goldHeld).toBe(false);
    expect(w.guild).toBe(0);
    expect(w.frozen).toBeGreaterThan(g.tick);
  });

  it("Golden wisp: when two guilds reach for a free one on the same tick, the guild behind on score has it", () => {
    for (const behind of [0, 1]) {
      const g = new Game(openShrine(), two, 7, 2, { golden: true, roundTicks: 1000 });
      const w = g.wisps.find((o) => o.guild === 0)!;
      const a = g.players.find((p) => p.guild === 0)!, b = g.players.find((p) => p.guild === 1)!;
      w.golden = true;
      w.pos = w.prev = pt(13, 8);
      a.pos = pt(13, 11);
      b.pos = pt(10, 8);
      g.scores[behind] = 2;
      g.scores[1 - behind] = 6;
      const i = g.wisps.indexOf(w);
      g.command(a.id, { action: { kind: "staff", wisp: i } });
      g.command(b.id, { action: { kind: "staff", wisp: i } });
      g.step();
      expect(w.guild).toBe(behind);
      expect(w.goldHeld).toBe(true);
    }
  });

  it("Golden wisp: once it is on the rim, a rival can't touch it", () => {
    const g = new Game(openShrine(), two, 7, 2, { golden: true, roundTicks: 1000 });
    const w = g.wisps.find((o) => o.guild === 0)!;
    const rival = g.players.find((p) => p.guild === 1)!, own = g.players.find((p) => p.guild === 0)!;
    w.golden = true;
    w.goldHeld = true;
    rival.mode = "push";
    expect(g.canAffect(rival, w)).toBe(true);
    const b = g.shrine.board;
    let rim = null;
    for (let y = 0; y < b.height && !rim; y++) for (let x = 0; x < b.width && !rim; x++) if (b.inBankZone({ x, y })) rim = { x, y };
    w.pos = rim!;
    expect(g.canAffect(rival, w)).toBe(false);
    expect(g.canAffect(own, w)).toBe(true);
    w.golden = false;
    expect(g.canAffect(rival, w)).toBe(true);
  });
});

describe("bonfire maps", () => {
  it("give every hearth-route shrine at least three hearths in both sizes, and only offer it for Bonfire", () => {
    for (const s of allShrines().filter((s) => s.hearthRoute)) {
      expect(s.hearths.length, s.name).toBeGreaterThanOrEqual(3);
      expect(shrineFor(s.id, 4).hearths.length, s.name).toBeGreaterThanOrEqual(3);
      expect(s.modes, s.name).toEqual(["bonfire"]);
    }
  });
});

describe("Ember Road's moving bridges", () => {
  for (const guilds of [2, 4] as const) {
    it(`raise a drawbridge while its plate is held, and turn the spokes (${guilds} guilds)`, () => {
      const s = shrineFor("ember-road", guilds);
      const lay = bridgeLayout(s.board);
      const W = s.board.width;
      expect(lay.spans.length).toBeGreaterThan(0);
      expect(new Set(lay.spokes.map((k) => k.k))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7]));
      for (const span of lay.spans) {
        expect(span.plates.length).toBeGreaterThan(0);
        const free = bridgesDown(lay, W, 1, 25, []);
        expect(span.tiles.every((i) => free.has(i))).toBe(true);
        for (const p of span.plates) {
          const held = bridgesDown(lay, W, 1, 25, [{ pos: { x: p % W, y: Math.floor(p / W) } }]);
          expect(span.tiles.some((i) => held.has(i))).toBe(false);
        }
      }
      // The wheel's four spokes lie on the even points, then an eighth of a turn on, the odd.
      const at = (tick: number) => lay.spokes.filter((k) => bridgesDown(lay, W, tick, 25, []).has(k.i)).map((k) => k.k);
      expect(new Set(at(0))).toEqual(new Set([0, 2, 4, 6]));
      expect(new Set(at(25))).toEqual(new Set([1, 3, 5, 7]));
    });
  }

  it("the Great Wheel carries a lamplighter and a wisp an eighth of a turn, and never drops them", () => {
    const s = shrineFor("ember-road", 2);
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 3);
    const b = g.board;
    const lay = bridgeLayout(s.board);
    const c = b.center;
    // Stand halfway out along the west spoke, with a wisp beside the hub end of it.
    const west = lay.spokes.filter((k) => k.k === 4).map((k) => pt(k.i % b.width, Math.floor(k.i / b.width))).filter((p) => p.y === c.y);
    const mid = west.find((p) => c.x - p.x === 8)!;
    const near = west.find((p) => c.x - p.x === 5)!;
    const turn = s.gimmicks.turntable!;
    for (let t = 1; t < turn; t++) g.step();
    const p = g.players[0]!, w = g.wisps[0]!;
    p.pos = mid;
    w.pos = near;
    w.target = null;
    g.step();
    expect(g.tick).toBe(turn);
    // Both are now on the north-west spoke, the same distance out, standing on a spoke that is down.
    for (const [was, now] of [[mid, p.pos], [near, w.pos]] as const) {
      expect(now.x).toBeLessThan(c.x);
      expect(now.y).toBeLessThan(c.y);
      expect(Math.abs(Math.hypot(now.x - c.x, now.y - c.y) - (c.x - was.x))).toBeLessThan(1.5);
      expect(b.tile(now)).toBe(Tile.Spoke);
    }
    // The spoke they left has swung away: lava now.
    expect(b.tile(mid)).toBe(Tile.Water);
  });

  it("steam vents take turns to puff, and steam blocks sight", () => {
    const s = shrineFor("ember-road", 2);
    const st = s.gimmicks.steam!;
    const vents = steamVents(s.board.center, st, 2);
    expect(vents.length).toBe(st.at.length * 2);
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 3);
    let puffed = 0, clear = 0;
    for (let t = 0; t < st.period; t++) {
      g.step();
      const v = vents[0]!;
      const fog = g.board.fog![v.y * g.board.width + v.x];
      expect(!!fog).toBe(steamOn(g.tick, st.period, st.on, 0));
      fog ? puffed++ : clear++;
    }
    expect(puffed).toBe(st.on);
    expect(clear).toBe(st.period - st.on);
  });

  it("gives each guild 15 wisps, and keeps two of them by its own gate", () => {
    const s = shrineFor("ember-road", 2);
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 3);
    const atGate = (guild: number) => {
      const st = s.starts[guild]![0]!;
      return g.wisps.filter((w) => w.guild === guild && Math.hypot(w.pos.x - st.x, w.pos.y - st.y) <= GATE_REACH);
    };
    for (const guild of [0, 1]) {
      expect(g.wisps.filter((w) => w.guild === guild).length).toBe(15);
      expect(atGate(guild).length).toBeGreaterThanOrEqual(2);
    }
    // Take a gate wisp away and respawn it: it comes back to the gate, because the gate is one short.
    const w = atGate(0)[0]!;
    w.pos = pt(s.board.center.x, s.board.center.y);
    (g as unknown as { placeWisp(w: unknown, taken: Set<string>): void }).placeWisp(w, new Set());
    expect(atGate(0).length).toBeGreaterThanOrEqual(2);
  });
});

describe("Aqueduct Courts", () => {
  const town = () => new Game(shrineFor("aqueduct-courts", 2), [{ id: 1, guild: 0, name: "A" }], 3, 1);
  const at = (g: Game, i: number) => pt(i % g.board.width, Math.floor(i / g.board.width));

  it("cracks thin ice a step at a time, breaks it once you step off, and freezes it back", () => {
    const g = town();
    const b = g.board;
    const ice = b.tiles.findIndex((t) => t === Tile.Ice);
    const p = g.players[0]!;
    const home = pt(p.pos.x, p.pos.y);
    // Step on and off: the third time on is one too many, but it holds while you stand there.
    for (let n = 1; n <= THIN_ICE.steps; n++) {
      p.pos = at(g, ice);
      g.step();
      p.pos = at(g, ice);
      expect(b.tiles[ice], `step ${n}, standing on it`).toBe(Tile.Ice);
      p.pos = home;
      g.step();
      p.pos = home;
      expect(b.tiles[ice], `step ${n}, stepped off`).toBe(n < THIN_ICE.steps ? Tile.Ice : Tile.Water);
    }
    expect(g.snapshot().ice).toContain(-1);
    for (let k = 0; k < THIN_ICE.refreeze; k++) {
      p.pos = home;
      g.step();
    }
    expect(b.tiles[ice]).toBe(Tile.Ice);
  });

  it("glides three tiles a tick on ice, wearing every tile it crosses; other shrines' ice still slides one", () => {
    const run = (g: Game) => {
      const b = g.board, W = b.width;
      // Five ice tiles in a row, heading east.
      const start = b.tiles.findIndex((t, i) => [0, 1, 2, 3, 4].every((k) => b.tiles[i + k] === Tile.Ice && Math.floor((i + k) / W) === Math.floor(i / W)));
      expect(start).toBeGreaterThan(0);
      const p = g.players[0]!;
      p.pos = at(g, start);
      p.facing = pt(1, 0);
      p.action = { kind: "idle" };
      g.step();
      return { start, moved: p.pos.x - at(g, start).x, ice: g.snapshot().ice ?? [] };
    };
    const town_ = run(town());
    expect(town_.moved).toBe(THIN_ICE.glide);
    // The two tiles passed over and the one landed on have each taken a step's wear.
    for (const k of [1, 2, 3]) expect(town_.ice[town_.ice.indexOf(town_.start + k) + 1]).toBe(1);
    const glacier = run(new Game(shrineFor("glacier", 2), [{ id: 1, guild: 0, name: "A" }], 3, 1));
    expect(glacier.moved).toBe(1);
  });

  it("keeps a lantern's bridge only while it burns, relights it from a passing wisp, and never drops it under you", () => {
    const g = town();
    const b = g.board;
    const lay = lanternLayout(shrineFor("aqueduct-courts", 2).board);
    const l = lay.find((x) => x.tiles.length > 0)!;
    const p = g.players[0]!;
    const home = pt(p.pos.x, p.pos.y);
    const far = pt(home.x, home.y);
    for (const w of g.wisps) w.pos = far;
    const run = (n: number) => {
      for (let k = 0; k < n; k++) {
        for (const w of g.wisps) { w.pos = pt(far.x, far.y); w.target = null; }
        g.step();
      }
    };
    run(2);
    expect(l.tiles.every((i) => b.tiles[i] === Tile.Glow)).toBe(true);
    run(LANTERN_BURN);
    expect(l.tiles.every((i) => b.tiles[i] === Tile.Water)).toBe(true);
    // A wisp beside the lantern lights it again.
    g.wisps[0]!.pos = at(g, l.lamp);
    g.step();
    expect(l.tiles.every((i) => b.tiles[i] === Tile.Glow)).toBe(true);
    // Standing on the bridge holds your own tile up after the lantern goes out.
    for (let k = 0; k < LANTERN_BURN + 2; k++) {
      for (const w of g.wisps) { w.pos = pt(far.x, far.y); w.target = null; }
      p.pos = at(g, l.tiles[0]!);
      g.step();
    }
    p.pos = at(g, l.tiles[0]!);
    expect(b.tiles[l.tiles[0]!]).toBe(Tile.Glow);
  });
});

describe("high ground", () => {
  // A strip of floor with a terrace in the middle: x 0..3 low, 4..7 high, 8..11 low, stairs nowhere.
  const strip = () => {
    const b = new Board(14, 5, Array<Tile>(70).fill(Tile.Floor));
    for (let x = 4; x <= 7; x++) for (let y = 0; y < 5; y++) b.tiles[y * 14 + x] = Tile.High;
    return b;
  };

  it("lets a lamplighter change level only by the stairs", () => {
    const b = strip();
    expect(b.canStep(pt(3, 2), 1, 0, Mover.Walker)).toBe(false);
    expect(b.canStep(pt(4, 2), -1, 0, Mover.Walker)).toBe(false);
    expect(b.canStep(pt(3, 2), 1, 0, Mover.Wisp)).toBe(true);
    b.tiles[2 * 14 + 3] = Tile.Stair;
    expect(b.canStep(pt(2, 2), 1, 0, Mover.Walker)).toBe(true);
    expect(b.canStep(pt(3, 2), 1, 0, Mover.Walker)).toBe(true);
  });

  it("takes a wisp two ticks over the tile that climbs, and runs it a tile further when it drops", () => {
    const s = shrineFor("moss-hollow", 2);
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 5, 1);
    const b = g.board;
    // Take eight clear floor tiles in a line and raise the third, fourth and fifth.
    const lv = (x: number, y: number) => b.tile(pt(x, y));
    let at: { x: number; y: number } | null = null;
    for (let y = 1; y < b.height - 1 && !at; y++)
      for (let x = 2; x < b.width - 8 && !at; x++)
        if ([0, 1, 2, 3, 4, 5, 6, 7].every((k) => lv(x + k, y) === Tile.Floor)) at = { x, y };
    if (at) for (const k of [2, 3, 4]) b.tiles[at.y * b.width + at.x + k] = Tile.High;
    expect(at).not.toBeNull();
    const w = g.wisps[0]!;
    g.players[0]!.pos = pt(1, 1);
    w.pos = pt(at!.x, at!.y);
    w.target = pt(at!.x + 7, at!.y);
    const xs: number[] = [];
    for (let k = 0; k < 7; k++) {
      (g as unknown as { moveWisp(w: unknown, held: boolean): void }).moveWisp(w, true);
      xs.push(w.pos.x - at!.x);
    }
    // 1 (flat), 1 (the climb's first tick), 2 (up), 3, 4, then 6 (down and a tile on), 7.
    expect(xs).toEqual([1, 1, 2, 3, 4, 6, 7]);
  });
});

describe("hollows", () => {
  it("lets a lamplighter walk in and out freely, and slows a wisp only on the way up", () => {
    const b = new Board(14, 5, Array<Tile>(70).fill(Tile.Floor));
    for (let x = 4; x <= 7; x++) for (let y = 0; y < 5; y++) b.tiles[y * 14 + x] = Tile.Low;
    expect(b.level(pt(5, 2))).toBe(-1);
    expect(b.canStep(pt(3, 2), 1, 0, Mover.Walker)).toBe(true);
    expect(b.canStep(pt(7, 2), 1, 0, Mover.Walker)).toBe(true);
    const s = shrineFor("moss-hollow", 2);
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 5, 1);
    const gb = g.board;
    let at: { x: number; y: number } | null = null;
    for (let y = 1; y < gb.height - 1 && !at; y++)
      for (let x = 2; x < gb.width - 8 && !at; x++)
        if ([0, 1, 2, 3, 4, 5, 6, 7].every((k) => gb.tile(pt(x + k, y)) === Tile.Floor)) at = { x, y };
    expect(at).not.toBeNull();
    for (const k of [2, 3, 4]) gb.tiles[at!.y * gb.width + at!.x + k] = Tile.Low;
    const w = g.wisps[0]!;
    g.players[0]!.pos = pt(1, 1);
    w.pos = pt(at!.x, at!.y);
    w.target = pt(at!.x + 7, at!.y);
    const xs: number[] = [];
    for (let k = 0; k < 6; k++) {
      (g as unknown as { moveWisp(w: unknown, held: boolean): void }).moveWisp(w, true);
      xs.push(w.pos.x - at!.x);
    }
    // 1 (flat), 3 (down into the hollow and a tile on), 4, 4 (the climb out's first tick), 5 (up), 6.
    expect(xs).toEqual([1, 3, 4, 4, 5, 6]);
  });

  it("on rolling land a lamplighter walks up a hill from any side", () => {
    const b = new Board(14, 5, Array<Tile>(70).fill(Tile.Floor));
    for (let x = 4; x <= 7; x++) for (let y = 0; y < 5; y++) b.tiles[y * 14 + x] = Tile.High;
    expect(b.canStep(pt(3, 2), 1, 0, Mover.Walker)).toBe(false);
    b.gentle = true;
    expect(b.canStep(pt(3, 2), 1, 0, Mover.Walker)).toBe(true);
    expect(b.canStep(pt(4, 2), -1, 0, Mover.Walker)).toBe(true);
  });
});

describe("Six Hearths walk-in courts", () => {
  it("never start with more than two wisps in one court, and average about one and a half", () => {
    let total = 0, courts = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = shrineFor("six-hearths", 2);
      const g = new Game(s, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], seed);
      // Group the market tiles into courts the same way the rules do: tiles that touch share one.
      const left = new Map(s.farField.map((q) => [`${q.x},${q.y}`, q]));
      while (left.size) {
        const first = left.values().next().value!;
        const todo = [first], mine = new Set<string>([`${first.x},${first.y}`]);
        left.delete(`${first.x},${first.y}`);
        while (todo.length) {
          const a = todo.pop()!;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const k = `${a.x + dx},${a.y + dy}`, b = left.get(k);
              if (b) {
                left.delete(k);
                mine.add(k);
                todo.push(b);
              }
            }
        }
        const here = g.wisps.filter((w) => mine.has(`${w.pos.x},${w.pos.y}`)).length;
        expect(here).toBeLessThanOrEqual(2);
        total += here;
        courts++;
      }
    }
    expect(courts).toBe(120);
    expect(total / courts).toBeGreaterThan(1.2);
    expect(total / courts).toBeLessThan(1.8);
  });
});

describe("Dark Harvest", () => {
  const start = (teams = 2) =>
    new Game(shrineFor("dark-harvest", teams), [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 3, 2, { harvest: true, roundTicks: 5000 });
  const put = (g: Game, guild: number, at: { x: number; y: number }) => {
    const w = g.wisps.find((q) => q.guild === guild)!;
    w.pos = w.prev = pt(at.x, at.y);
    return w;
  };

  it("builds a square of four corners for two, three and four guilds, with thirty-three braziers and a cart", () => {
    for (const teams of [2, 3, 4]) {
      const g = start(teams);
      expect(g.board.width, `${teams}`).toBe(201);
      expect(g.braziers, `${teams}`).toHaveLength(33);
      expect(g.braziers.filter((z) => z.worth === 2), `${teams}`).toHaveLength(1);
      expect(g.braziers.filter((z) => z.home >= 0), `${teams}`).toHaveLength(teams);
      expect(g.cart, `${teams}`).not.toBeNull();
    }
  });

  it("is an even walk for all four guilds: from home to the centre and to the nearest brazier out in the dark", () => {
    const s = shrineFor("dark-harvest", 4), b = s.board, W = b.width;
    const walks = s.starts.map((starts) => {
      const d = new Int32Array(W * b.height).fill(-1), q = [...starts];
      for (const st of q) d[st.y * W + st.x] = 0;
      for (let i = 0; i < q.length; i++) {
        const p = q[i]!;
        for (const dir of DIRS) {
          const n = pt(p.x + dir.x, p.y + dir.y);
          if (!b.inside(n) || d[n.y * W + n.x] !== -1 || !b.passable(n, Mover.Walker)) continue;
          d[n.y * W + n.x] = d[p.y * W + p.x]! + 1;
          q.push(n);
        }
      }
      const beside = (h: { x: number; y: number }) => Math.min(...DIRS.map((dir) => d[(h.y + 2 * dir.y) * W + h.x + 2 * dir.x]!).filter((v) => v >= 0));
      const out = s.hearths.filter((h) => Math.max(Math.abs(h.x - b.center.x), Math.abs(h.y - b.center.y)) < 72).map(beside).sort((x, y) => x - y);
      return out;
    });
    expect(walks[0]!.length).toBe(21);
    for (const w of walks.slice(1)) w.forEach((steps, i) => expect(Math.abs(steps - walks[0]![i]!), `brazier ${i}`).toBeLessThanOrEqual(3));
  });

  it("banks a wisp for 1 at a quarter brazier or your own home, 2 at the centre, and not at a rival's home", () => {
    const g = start();
    const quarter = g.braziers.find((z) => z.home === -1 && z.worth === 1)!;
    put(g, 0, { x: quarter.pos.x + 1, y: quarter.pos.y });
    g.step();
    expect(g.scores[0]).toBe(1);
    put(g, 0, { x: g.board.center.x + 1, y: g.board.center.y });
    g.step();
    expect(g.scores[0]).toBe(3);
    const mine = g.braziers.find((z) => z.home === 0)!, theirs = g.braziers.find((z) => z.home === 1)!;
    put(g, 0, { x: mine.pos.x + 1, y: mine.pos.y });
    g.step();
    expect(g.scores[0]).toBe(4);
    const w = put(g, 0, { x: theirs.pos.x + 1, y: theirs.pos.y });
    g.step();
    expect(g.scores[0]).toBe(4);
    expect(w.pos).toEqual(pt(theirs.pos.x + 1, theirs.pos.y));
  });

  it("pays 3 in the Harvest Cart and speeds it up, but the cart takes nothing on a light band", () => {
    const g = start();
    while (g.cartShut()) g.step();
    expect(g.cartSpeed()).toBe(1);
    const s = g.snapshot().harvest!.cart!;
    // The cart rolls on before wisps are looked at, so put the wisp where it will be.
    const before = g.scores[0]!;
    // A wisp left lying on the rails is taken as the cart rolls over it; none appears there by itself.
    put(g, 0, { x: s.x, y: s.y });
    g.step();
    expect(g.scores[0]! - before).toBe(3);
    // One point in it and it still walks; a second inside ten seconds and it runs, then it settles again.
    expect(g.cartSpeed()).toBe(1);
    g.cart!.banks.push({ tick: g.tick, points: 1 });
    expect(g.cartSpeed()).toBe(2);
    g.cart!.banks.push({ tick: g.tick, points: 5 });
    expect(g.cartSpeed()).toBe(6);
    for (let i = 0; i < 18; i++) g.step();
    expect(g.cartSpeed()).toBe(1);
    // On a band it is shut.
    while (!g.cartShut()) g.step();
    const at = g.snapshot().harvest!.cart!, had = g.scores[1]!;
    put(g, 1, { x: at.x, y: at.y });
    g.step();
    if (g.cartShut()) expect(g.scores[1]).toBe(had);
  });

  it("for banking, the cart is on every square its body touches: a wisp against its side is taken, and none ever appears where it would be", () => {
    const g = start(), plan = g.shrine.gimmicks.harvest!, b = g.board, c = b.center;
    const loop = railLoop(b, plan), N = loop.length, track = railTrack(b, plan);
    const has = (tiles: Pt[], x: number, y: number) => tiles.some((q) => q.x === Math.round(x) && q.y === Math.round(y));
    // Standing still, it covers the square under its middle and the ones under its four corners (taken a little in), and nothing far off.
    for (let i = 0; i < N; i += 7) {
      const f = track.at[i]!, tiles = cartTiles(b, plan, f, f);
      const [x, y] = railXY(plan, f), [ax, ay] = railXY(plan, f - 2), [zx, zy] = railXY(plan, f + 2);
      const len = Math.hypot(zx - ax, zy - ay), ux = (zx - ax) / len, uy = (zy - ay) / len;
      expect(has(tiles, c.x + x, c.y + y)).toBe(true);
      for (const [l, w] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const k = 0.7;
        expect(has(tiles, c.x + x + ux * l * k * CART_HALF - uy * w * k, c.y + y + uy * l * k * CART_HALF + ux * w * k)).toBe(true);
      }
      for (const q of tiles) expect(Math.hypot(q.x - c.x - x, q.y - c.y - y)).toBeLessThan(Math.hypot(CART_HALF, 1) + 0.75);
      expect(tiles.length).toBeGreaterThanOrEqual(4);
      // (Two tiles by two, set square it lies on four to nine squares; on a slant it can clip a dozen.)
      expect(tiles.length).toBeLessThanOrEqual(13);
    }
    // Rolling, it covers all that it covered on the way: the squares of both ends and of the middle.
    for (let i = 0; i < N; i += 31) {
      const from = track.at[i]!, to = track.at[(i + 6) % N]!, mid = track.at[(i + 3) % N]!;
      const run = cartTiles(b, plan, from, to);
      for (const f of [from, mid, to]) for (const q of cartTiles(b, plan, f, f)) expect(has(run, q.x, q.y)).toBe(true);
    }
    // So a wisp left two tiles off its line, against its side, is taken as it rolls by, on either side; five off, never.
    const cart = g.cart!;
    let taken = 0, left = 0;
    for (let k = 0; k < 40; k++) {
      const at = Math.floor((k / 40) * N), ahead = (at + 5) % N;
      if ([at, ahead, (ahead + 3) % N].some((i) => g.cartShutAt(loop[i]!))) continue;
      const a = loop[(ahead - 2 + N) % N]!, z = loop[(ahead + 2) % N]!, mid = loop[ahead]!;
      const len = Math.hypot(z.x - a.x, z.y - a.y), nx = -(z.y - a.y) / len, ny = (z.x - a.x) / len;
      for (const d of [-5, -2, -1, 0, 1, 2, 5]) {
        cart.i = cart.pi = at;
        cart.banks = [];
        const w = put(g, 0, { x: Math.round(mid.x + nx * d), y: Math.round(mid.y + ny * d) }), had = g.scores[0]!;
        for (let s = 0; s < 9; s++) g.step();
        const got = g.scores[0]! > had;
        expect([d, got]).toEqual([d, Math.abs(d) <= 2]);
        got ? taken++ : left++;
        void w;
      }
    }
    expect(taken).toBeGreaterThan(100);
    expect(left).toBeGreaterThan(40);
    // And no wisp appears by itself anywhere the cart would take it: not within the bank's reach of any square it ever touches.
    const lap = new Set<string>();
    for (let i = 0; i < N; i++) for (const q of cartTiles(b, plan, track.at[i]!, track.at[(i + 1) % N]!)) lap.add(`${q.x},${q.y}`);
    const near = (p: Pt) => {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.hypot(dx, dy) <= HARVEST.bank && lap.has(`${p.x + dx},${p.y + dy}`)) return true;
      return false;
    };
    expect(g.shrine.spawnField.length).toBeGreaterThan(5000);
    expect(g.shrine.spawnField.filter(near)).toEqual([]);
  });

  it("lays the cart's rails as one line that never turns back: round the bonfire on a ring, and out round each leaf in turn", () => {
    const g = start(), b = g.board, c = b.center, plan = g.shrine.gimmicks.harvest!, track = railTrack(b, plan), rails = track.tiles, N = rails.length;
    const line = railLine(plan), n = line.length / 2, P = (i: number) => [line[2 * (((i % n) + n) % n)]!, line[2 * (((i % n) + n) % n) + 1]!] as const;
    expect(railLoop(b, plan)).toBe(rails);
    // The line: its points a quarter of a tile apart at most, none nearer the fire than its ring, and no bend in it
    // tighter than the curves that join the ring (the circle through three of its points, a tile apart).
    let near = Infinity, tight = Infinity;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = P(i - 4), [mx, my] = P(i), [zx, zy] = P(i + 4), [nx, ny] = P(i + 1);
      expect(Math.hypot(nx - mx, ny - my), `point ${i}`).toBeLessThan(0.26);
      near = Math.min(near, Math.hypot(mx, my));
      const area = Math.abs((mx - ax) * (zy - ay) - (my - ay) * (zx - ax)) / 2;
      if (area > 1e-9) tight = Math.min(tight, (Math.hypot(mx - ax, my - ay) * Math.hypot(zx - mx, zy - my) * Math.hypot(zx - ax, zy - ay)) / (4 * area));
    }
    expect(Math.abs(near - RAIL_ROUND.ring)).toBeLessThan(0.01);
    // That ring keeps the cart (a tile wide either side of its line, its bed a little wider) clear of the bonfire, whose stones lie 3.5 tiles out.
    expect(RAIL_ROUND.ring - 1.25).toBeGreaterThan(3.52 + 0.5);
    expect(tight).toBeGreaterThan(RAIL_ROUND.turn - 0.1);
    // The tiles under it: a closed loop, each a step from the last, and each with its own place on the line.
    for (let i = 0; i < N; i++) {
      expect(cheb(rails[i]!, rails[(i + 1) % N]!), `step ${i}`).toBe(1);
      const [x, y] = railXY(plan, track.at[i]!);
      expect(pt(c.x + Math.round(x), c.y + Math.round(y)), `tile ${i}`).toEqual(rails[i]);
    }
    // Round the leaves in turn, top, left, bottom, right: it comes to each one's tip a quarter of the loop after the last.
    const out = (q: Pt) => Math.hypot(q.x - c.x, q.y - c.y);
    const tips = [0, 3, 2, 1].map((quarter) => rails.reduce((best, q, i) => (quarterOf(plan, q.x - c.x, q.y - c.y) === quarter && out(q) > out(rails[best]!) ? i : best), 0));
    tips.forEach((i, k) => {
      expect(out(rails[i]!), `leaf ${k}`).toBeGreaterThan(plan.rail - 1);
      expect(Math.abs(((i - tips[0]! + N) % N) - (k * N) / 4), `leaf ${k}`).toBeLessThanOrEqual(3);
    });
  });

  it("rolls the cart along its line from one tick to the next, and has it simply there when it is set down somewhere new", () => {
    const g = start(), b = g.board, c = b.center, plan = g.shrine.gimmicks.harvest!, track = railTrack(b, plan), N = track.tiles.length;
    const tileAt = (f: number) => { const [x, y] = railXY(plan, f); return pt(c.x + Math.round(x), c.y + Math.round(y)); };
    for (const [i, run] of [[40, 1], [3, 6], [N - 1, 4], [300, 2], [0, 1], [2, 6]] as const) {
      const pi = (i - run + N) % N;
      // It starts on the tile it left and ends on the tile it has come to (round the loop's end as anywhere else)...
      expect(tileAt(cartOnLine(b, plan, i, pi, 0)), `to ${i}`).toEqual(track.tiles[pi]);
      expect(tileAt(cartOnLine(b, plan, i, pi, 1)), `to ${i}`).toEqual(track.tiles[i]);
      // ...and between them it never jumps: forty steps, none longer than its share of the way. (A tile's place on
      // the line is at most a tile and a half from the next one's.)
      let [px, py] = railXY(plan, cartOnLine(b, plan, i, pi, 0));
      for (let k = 1; k <= 40; k++) {
        const [x, y] = railXY(plan, cartOnLine(b, plan, i, pi, k / 40));
        expect(Math.hypot(x - px, y - py), `to ${i}, step ${k}`).toBeLessThan((run * 1.5) / 40 + 1e-6);
        [px, py] = [x, y];
      }
    }
    // Set down far along its loop, as at a round's start: it is there from the first frame.
    for (const t of [0, 0.5, 1]) expect(cartOnLine(b, plan, 500, 100, t)).toBe(track.at[500]);
    // And the game says where it was a tick ago as well as where it is, tick after tick.
    for (let k = 0; k < 3; k++) g.step();
    const was = g.cart!.i;
    g.step();
    const s = g.snapshot().harvest!.cart!;
    expect([s.pi, s.i]).toEqual([was, (was + 1) % N]);
    expect(pt(s.x, s.y)).toEqual(track.tiles[s.i]);
  });

  it("shuts the cart on its ring round the bonfire, out of the light as well as in it", () => {
    const g = start(), c = g.board.center, rails = railLoop(g.board, g.shrine.gimmicks.harvest!), N = rails.length;
    const out = (q: Pt) => Math.hypot(q.x - c.x, q.y - c.y);
    // A tile of the ring that no light band crosses, and the cart a step short of it with a wisp lying there.
    const j = rails.findIndex((q, i) => !g.onBand(q) && !g.onBand(rails[(i - 1 + N) % N]!) && Math.abs(out(q) - RAIL_ROUND.ring) < 0.8);
    expect(j).toBeGreaterThanOrEqual(0);
    g.cart!.i = (j - 1 + N) % N;
    const had = g.scores[0]!;
    put(g, 0, rails[j]!);
    g.step();
    const s = g.snapshot().harvest!.cart!;
    expect([s.x, s.y, s.i]).toEqual([rails[j]!.x, rails[j]!.y, j]);
    expect([g.cartShut(), s.shut]).toEqual([true, true]);
    expect(g.scores[0]).toBe(had);
    // It is shut all the way round the fire, curves and all, and open again out on a leaf.
    for (const q of rails) if (out(q) <= railRound()) expect(g.cartShutAt(q), `${q.x},${q.y}`).toBe(true);
    const leaf = rails.find((q) => !g.onBand(q) && out(q) > 40)!;
    expect(g.cartShutAt(leaf)).toBe(false);
    // The same wisp on a leaf, with the cart a step short of it, is taken.
    const k = rails.indexOf(leaf);
    g.cart!.i = (k - 1 + N) % N;
    put(g, 0, leaf);
    g.step();
    expect(g.scores[0]! - had).toBe(HARVEST.cartWorth);
  });

  it("keeps the cart's track and the verge beside it clear of long grass: nobody is hidden there", () => {
    const g = start(), b = g.board, c = b.center, plan = g.shrine.gimmicks.harvest!, rails = railLoop(b, plan);
    const me = g.players.find((p) => p.id === 1)!, rival = g.players.find((p) => p.id === 2)!, far = HARVEST.grassSee + 2;
    // Track out in the dark that a drift of grass lies across: neither it nor the tile either side counts as grass...
    const across = rails.filter((q) => !g.onBand(q) && grassAt(q.x - c.x, q.y - c.y) > 0.03);
    expect(across.length).toBeGreaterThan(20);
    for (const q of across) for (const [ex, ey] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect(inGrass(plan, q.x + ex - c.x, q.y + ey - c.y), `${q.x + ex},${q.y + ey}`).toBe(false);
    // ...though the drift is grass again a few tiles off.
    expect(across.some((q) => [[4, 0], [-4, 0], [0, 4], [0, -4]].some(([ex, ey]) => inGrass(plan, q.x + ex! - c.x, q.y + ey! - c.y)))).toBe(true);
    // So a rival standing on the track there shows from further off than grass would let them.
    const on = across.find((q) => Array.from({ length: far + 1 }, (_, k) => pt(q.x + k, q.y)).every((p) => b.tile(p) === Tile.Floor && !g.onBand(p)))!;
    rival.pos = rival.prev = on;
    me.pos = me.prev = pt(on.x + far, on.y);
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
  });

  it("hides rivals and the cart out in the dark, and shows everything on the light bands", () => {
    const g = start(), c = g.board.center;
    const me = g.players.find((p) => p.id === 1)!, rival = g.players.find((p) => p.id === 2)!;
    // A rival standing on a band is seen from anywhere.
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    // Out in the top quarter, far from me, they are not.
    rival.pos = rival.prev = pt(c.x, c.y - 25);
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    // Nor is the cart, which starts at the tip of the top loop; walk up to it and it shows.
    expect(g.snapshotFor(1).harvest!.cart).toBeNull();
    const cart = g.snapshot().harvest!.cart!;
    me.pos = me.prev = pt(cart.x + 2, cart.y + 2);
    expect(g.snapshotFor(1).harvest!.cart).not.toBeNull();
  });

  it("hides whoever stands in long grass from rivals more than a few tiles off", () => {
    const g = start(), b = g.board, c = b.center, plan = g.shrine.gimmicks.harvest!;
    const me = g.players.find((p) => p.id === 1)!, rival = g.players.find((p) => p.id === 2)!;
    const far = HARVEST.grassSee + 2;
    // A row of open ground in the dark, `far` tiles long, whose first tile is in grass (or, for the control, is not).
    const row = (grass: boolean) => {
      for (let y = 10; y < b.height - 10; y++)
        for (let x = 10; x < b.width - 10; x++) {
          const open = Array.from({ length: far + 1 }, (_, k) => pt(x + k, y)).every((q) => b.tile(q) === Tile.Floor && !g.onBand(q));
          if (open && inGrass(plan, x - c.x, y - c.y) === grass) return pt(x, y);
        }
      throw new Error("no such row");
    };
    const seen = () => g.snapshotFor(1).players.some((p) => p.id === 2);
    const hid = row(true);
    rival.pos = rival.prev = hid;
    me.pos = me.prev = pt(hid.x + far, hid.y);
    expect(seen()).toBe(false);
    me.pos = me.prev = pt(hid.x + HARVEST.grassSee, hid.y);
    expect(seen()).toBe(true);
    // On bare earth the same distance off, they show.
    const bare = row(false);
    rival.pos = rival.prev = bare;
    me.pos = me.prev = pt(bare.x + far, bare.y);
    expect(seen()).toBe(true);
    // A mask sees into the grass twice as far as a lamplighter.
    rival.pos = rival.prev = hid;
    me.pos = me.prev = pt(hid.x + far, hid.y);
    me.hv = { ...me.hv!, role: "mask", quarter: quarterOf(plan, hid.x - c.x, hid.y - c.y) };
    expect(HARVEST.grassSeeMask).toBeGreaterThanOrEqual(far);
    expect(seen()).toBe(true);
    // And a guild-mate in the grass is never hidden from their own side.
    expect(g.snapshotFor(2).players.some((p) => p.id === 2)).toBe(true);
  });
});

describe("Dark Harvest bots", () => {
  it("bots gather, bank at braziers, and put on masks of more than one kind, some of whose gazes go off", () => {
    // Three a side: with four masks to choose from, a round of two a side can go by without any of them getting a look off.
    const s = shrineFor("dark-harvest", 2, 3);
    const roster = [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: "B" + id, guild: ((id - 1) % 2) as 0 | 1 }));
    const g = new Game(s, roster, 3, undefined, { harvest: true, roundTicks: 800 });
    let r = 99;
    const rand = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
    let masks = 0, gazes = 0;
    const worn = new Set<MaskKind>();
    for (let t = 0; t < 600; t++) {
      for (const p of g.players) {
        const c = botCommand(g, p.id, BOT_HARD, rand);
        if (c) g.command(p.id, c);
      }
      g.step();
      for (const p of g.players) if (p.hv?.role === "mask") masks++, worn.add(p.hv.kind);
      gazes += g.snapshot().harvest!.gazes.length;
    }
    expect(g.scores[0]).toBeGreaterThan(5);
    expect(g.scores[1]).toBeGreaterThan(5);
    expect(masks).toBeGreaterThan(0);
    expect(gazes).toBeGreaterThan(0);
    // Which masks get worn goes by the dice (the test of the choice itself is further down): in a round with this many taken, it is most of the four.
    expect(worn.size).toBeGreaterThanOrEqual(3);
  });
});

describe("Dark Harvest: what the bots go by", () => {
  it("Game.harvestSees and harvestSeesPlayer agree with the snapshot each player is sent, wherever people stand and whatever they are", () => {
    const roster = [1, 2, 3, 4, 5, 6].map((id) => ({ id, guild: (id < 4 ? 0 : 1) as 0 | 1, name: `P${id}` }));
    const g = new Game(shrineFor("dark-harvest", 2, 5), roster, 3, undefined, { harvest: true, roundTicks: 5000 });
    const b = g.board, c = b.center, plan = g.shrine.gimmicks.harvest!, rails = railLoop(b, plan);
    let r = 7;
    const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
    const int = (n: number) => Math.floor(rnd() * n);
    const grass: Pt[] = [];
    for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (inGrass(plan, x - c.x, y - c.y) && b.passable(pt(x, y), Mover.Walker)) grass.push(pt(x, y));
    let shown = 0, hidden = 0, inGrassHidden = 0, masks = 0, looks = 0, carts = 0, cagesUnseen = 0, cagesSeen = 0, leaps = 0, leapsSeen = 0, leapsUnseen = 0;
    for (let trial = 0; trial < 200; trial++) {
      // Everyone within a few tiles of one spot, so that sight, grass and the thickets all get their say. A third of the spots are in long grass.
      const hub = trial % 3 === 0 ? grass[int(grass.length)]! : pt(10 + int(b.width - 20), 10 + int(b.height - 20));
      const spot = (reach: number) => {
        for (let k = 0; k < 200; k++) {
          const q = pt(hub.x + int(2 * reach + 1) - reach, hub.y + int(2 * reach + 1) - reach);
          if (b.inside(q) && b.passable(q, Mover.Walker)) return q;
        }
        return g.shrine.starts[0]![0]!;
      };
      for (const p of g.players) {
        p.pos = p.prev = spot(13);
        const quarter = quarterOf(plan, p.pos.x - c.x, p.pos.y - c.y), roll = rnd();
        const role = roll < 0.55 ? "gatherer" : roll < 0.75 && quarter >= 0 ? "mask" : roll < 0.87 ? "choosing" : roll < 0.94 ? "landing" : "down";
        const hover = role === "choosing" && rnd() < 0.8 ? spot(9) : null;
        // Any of the four masks. A cage may be anywhere in its charge, or just done with one: that is what decides whether rivals see it.
        const kind = MASK_KINDS[int(4)]!, state = int(4);
        // Half the charging cages have let go of their catch, when rivals see them; the rest are still holding it.
        const charge = kind === "cage" && state % 2 === 1 ? (int(4) ? { to: p.pos, at: g.tick + int(MASK.cage.charge + 1), burned: [], reach: cageReach(int(9)) } : { to: p.pos, at: null, burned: [], held: g.tick - int(8) }) : null;
        // Most standard masks are gathering to leap toward the middle of the crowd: where each will come down is marked.
        const jump = role === "mask" && kind === "standard" && state >= 1 ? { to: hub, at: g.tick + state } : null;
        p.hv = { ...p.hv!, role, kind, charge, jump, shown: kind === "cage" && state === 2 ? g.tick + 1 + int(2) : 0, quarter: role === "mask" ? quarter : role === "choosing" && hover ? quarterOf(plan, hover.x - c.x, hover.y - c.y) : -1, hover, land: role === "landing" ? spot(9) : null, since: g.tick };
        if (role === "mask") masks++;
        if (hover) looks++;
      }
      for (const w of g.wisps.slice(0, 8)) w.pos = w.prev = spot(15);
      // The cart somewhere near, when the rails come by here.
      const near = rails.map((q, i) => [cheb(q, hub), i] as const).filter(([d]) => d <= 12);
      if (near.length) g.cart!.i = near[int(near.length)]![1];
      const whole = g.snapshot(), cart = whole.harvest!.cart!;
      leaps += whole.harvest!.marks.filter((m) => m.jump).length;
      for (const me of g.players) {
        const sent = g.snapshotFor(me.id, whole);
        for (const q of g.players) {
          const want = sent.players.some((o) => o.id === q.id);
          expect(g.harvestSeesPlayer(me, q), `trial ${trial}: ${me.id} (${me.hv!.role}) at ${me.pos.x},${me.pos.y} and ${q.id} (${q.hv!.role}) at ${q.pos.x},${q.pos.y}`).toBe(want);
          if (q.guild !== me.guild && (q.hv!.role === "gatherer" || q.hv!.role === "mask")) {
            if (want) shown++;
            else hidden++;
            if (!want && g.harvestSees(me, q.pos)) inGrassHidden++;
            if (q.hv!.role === "mask" && q.hv!.kind === "cage") {
              // A cage that doesn't show itself is on no rival's screen, however near; one that does is seen as any mask is.
              if (!g.maskShows(q.hv!)) (expect(want, `trial ${trial}: an unseen cage`).toBe(false), cagesUnseen++);
              else if (want) cagesSeen++;
            }
          }
        }
        for (const w of g.wisps) if (w.guild !== me.guild) expect(g.harvestSees(me, w.pos), `trial ${trial}: ${me.id} and wisp ${w.id}`).toBe(sent.wisps.some((o) => o.id === w.id));
        const cartSent = sent.harvest!.cart !== null;
        expect(g.harvestSees(me, pt(cart.x, cart.y)), `trial ${trial}: ${me.id} and the cart`).toBe(cartSent);
        if (cartSent) carts++;
        // A mark, a landing's or a leap's, is on your screen when you can see that ground. Your own always is. And nobody is sent whose it is.
        for (const m of whole.harvest!.marks) {
          const want = sent.harvest!.marks.some((o) => o.x === m.x && o.y === m.y && o.left === m.left && o.jump === m.jump);
          expect(m.by === me.id || g.harvestSees(me, pt(m.x, m.y)), `trial ${trial}: ${me.id} and the mark of ${m.by} at ${m.x},${m.y}`).toBe(want);
          if (m.jump && m.by !== me.id) want ? leapsSeen++ : leapsUnseen++;
        }
        expect(sent.harvest!.marks.every((o) => !("by" in o))).toBe(true);
      }
    }
    // The trials have to have tried each case, or the agreement above says little.
    for (const n of [shown, hidden, inGrassHidden, masks, looks, carts, cagesUnseen, cagesSeen, leaps, leapsSeen, leapsUnseen]) expect(n).toBeGreaterThan(20);
  }, 30000);
});

describe("Dark Harvest bots know the map, and no more than they see", () => {
  // Never sloppy, never in two minds: every decision is the bot's best.
  const sure = () => 0.99;
  // The plain bot of each level: personalities have their own tests (botHabits.test.ts).
  const plain = (s: BotStyle): BotStyle => ({ ...s, habits: { ...s.habits!, tempers: [] } });
  const HARD = plain(BOT_HARD), MEDIUM = plain(BOT_MEDIUM);
  const two: JoinSpec[] = [
    { id: 1, guild: 0, name: "Bot" },
    { id: 2, guild: 1, name: "Rival" },
  ];
  /** A round with `wisps` wisps a guild, so that a test can say where each of them lies. */
  const start = (wisps = 1, roster = two) => new Game(shrineFor("dark-harvest", 2, 5), roster, 3, wisps, { harvest: true, roundTicks: 5000 });
  const who = (g: Game, id: number) => g.players.find((p) => p.id === id)!;
  const put = (g: Game, id: number, at: Pt) => {
    const p = who(g, id);
    p.pos = p.prev = at;
    p.action = { kind: "idle" };
    p.path = [];
    p.pathGoal = null;
    return p;
  };
  const wispOf = (g: Game, guild: number, at: Pt, n = 0) => {
    const w = g.wisps.filter((q) => q.guild === guild)[n]!;
    w.pos = w.prev = at;
    return w;
  };
  const think = (g: Game, id: number) => botCommand(g, id, HARD, sure);
  const play = (g: Game, ids: number[], ticks: number, each?: () => void) => {
    for (let t = 0; t < ticks; t++) {
      for (const id of ids) {
        const cmd = think(g, id);
        if (cmd) g.command(id, cmd);
      }
      g.step();
      each?.();
    }
  };
  const intent = (g: Game, id: number) => botTraces(g).get(id)?.intent ?? "";
  const dark = (g: Game, q: Pt) => g.board.inside(q) && g.board.tile(q) === Tile.Floor && !g.onBand(q);
  const grassy = (g: Game, q: Pt) => inGrass(g.shrine.gimmicks.harvest!, q.x - g.board.center.x, q.y - g.board.center.y);
  /** Every tile in the square of `r` round `at`. */
  const around = (at: Pt, r: number) => Array.from({ length: (2 * r + 1) ** 2 }, (_, i) => pt(at.x - r + (i % (2 * r + 1)), at.y - r + Math.floor(i / (2 * r + 1))));
  const posts = (g: Game) => g.shrine.gimmicks.harvest!.lines.flatMap((l) => l.map((q) => pt(g.board.center.x + q[0]!, g.board.center.y + q[1]!)));
  const stones = (g: Game) => g.shrine.gimmicks.stones!.flatMap(([ax, ay, bx, by]) => [pt(ax!, ay!), pt(bx!, by!)]);
  /** The first tile of the dark, reading across the board, where `fits` holds. */
  const find = (g: Game, fits: (q: Pt) => boolean): Pt => {
    for (let y = 16; y < g.board.height - 16; y++)
      for (let x = 16; x < g.board.width - 16; x++) if (dark(g, pt(x, y)) && fits(pt(x, y))) return pt(x, y);
    throw new Error("no such ground");
  };

  it("a lantern line or a pair of stones is the way only when it takes a good piece out of the trip", () => {
    const g = start(), b = g.board;
    const [a, z] = posts(g).slice(4, 6) as [Pt, Pt];
    expect(cheb(a, z)).toBe(56);
    // From a few tiles off one post to a few past the other: by the line, and well under the walk.
    const far = harvestWay(g, pt(a.x - 4, a.y + 2), pt(z.x + 5, z.y - 3));
    expect([far.hop?.by, far.first]).toEqual(["line", a]);
    expect(far.ticks).toBeLessThan(65 / 2 - 10);
    // A short walk is walked, even from beside a post.
    const near = pt(a.x + 12, a.y);
    expect(harvestWay(g, pt(a.x - 4, a.y + 2), near)).toEqual({ first: near, ticks: 8, hop: null });
    // From beside a stone to beside its partner, across the whole map: through the stone.
    const [s, t] = stones(g).slice(0, 2) as [Pt, Pt];
    const blink = harvestWay(g, pt(s.x + 3, s.y), pt(t.x - 2, t.y + 4));
    expect([blink.hop?.by, blink.first]).toEqual(["stone", s]);
    expect(blink.ticks).toBeLessThan(6);
    // Anywhere to anywhere: never slower than the walk, and a hop is only taken on a long one it shortens well.
    let r = 5, hops = 0;
    const rnd = (n: number) => Math.floor(((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296) * n);
    for (let i = 0; i < 400; i++) {
      const from = pt(10 + rnd(b.width - 20), 10 + rnd(b.height - 20)), to = pt(10 + rnd(b.width - 20), 10 + rnd(b.height - 20));
      const way = harvestWay(g, from, to), foot = cheb(from, to) / 2;
      if (!way.hop) expect(way).toEqual({ first: to, ticks: foot, hop: null });
      else {
        hops++;
        expect(foot).toBeGreaterThanOrEqual(12);
        expect(way.ticks).toBeLessThanOrEqual(foot - 5);
        expect(way.first).toEqual(way.hop.from);
        expect(way.ticks).toBe(cheb(from, way.hop.from) / 2 + 1 + way.hop.ticks + cheb(way.hop.to, to) / 2);
      }
    }
    expect(hops).toBeGreaterThan(20);
  });

  it("a gatherer rides the lantern line to a far wisp and walks to a near one", () => {
    const ride = (wispAt: (g: Game, a: Pt, z: Pt) => Pt) => {
      const g = start(), [a, z] = posts(g).slice(4, 6) as [Pt, Pt];
      const bot = put(g, 1, find(g, (q) => cheb(q, a) === 3 && q.x < a.x)), w = wispOf(g, 0, wispAt(g, a, z));
      let rode = false;
      play(g, [1], 22, () => (rode ||= !!bot.hv!.ride));
      return { rode, left: cheb(bot.pos, w.pos), g };
    };
    // The wisp lies past the far post, 65 tiles off: 33 ticks on foot. By the line the bot is on it in 22.
    const far = ride((g, _, z) => find(g, (q) => cheb(q, z) >= 5 && cheb(q, z) <= 8 && q.x > z.x));
    expect(far.rode).toBe(true);
    expect(far.left).toBeLessThanOrEqual(PULL_REACH);
    // The wisp lies a few tiles the other way: no ride.
    const near = ride((g, a) => find(g, (q) => cheb(q, a) >= 10 && cheb(q, a) <= 14 && q.x < a.x - 8));
    expect(near.rode).toBe(false);
    expect(near.left).toBeLessThanOrEqual(PULL_REACH);
  });

  it("a gatherer steps through a teleport stone to a wisp by its partner", () => {
    const g = start(), [s, t] = stones(g).slice(0, 2) as [Pt, Pt];
    const bot = put(g, 1, find(g, (q) => cheb(q, s) === 3)), w = wispOf(g, 0, find(g, (q) => cheb(q, t) >= 4 && cheb(q, t) <= 6));
    expect(cheb(s, t)).toBeGreaterThan(80);
    let stepped = false;
    play(g, [1], 10, () => (stepped ||= bot.ported === g.tick));
    expect(stepped).toBe(true);
    expect(cheb(bot.pos, w.pos)).toBeLessThanOrEqual(PULL_REACH);
  });

  it("a gatherer who has seen the cart coming leaves a wisp by the rails for it, and it pays 3", () => {
    // A stretch of rail out in the dark with the cart 26 ticks down it, and a wisp five tiles off the rail with nothing between.
    const scene = () => {
      const g = start(2), b = g.board, rails = railLoop(b, g.shrine.gimmicks.harvest!), N = rails.length;
      const rail = (i: number) => rails[((i % N) + N) % N]!;
      const lone = (q: Pt, d: number) => rails.every((o) => Math.hypot(o.x - q.x, o.y - q.y) >= d) && g.braziers.every((z) => cheb(z.pos, q) > 12);
      let j = -1, at: Pt | null = null;
      for (let i = 0; i < N && !at; i++) {
        if (!Array.from({ length: 36 }, (_, k) => rail(i - 30 + k)).every((q) => dark(g, q)) || cheb(rail(i - 26), rail(i)) < 16) continue;
        at = around(rail(i), 5).find((q) => dark(g, q) && Math.round(Math.hypot(q.x - rail(i).x, q.y - rail(i).y)) === 5 && lone(q, 4.5) && b.canSee(rail(i), q)) ?? null;
        if (at) j = i;
      }
      expect(at).not.toBeNull();
      const w = wispOf(g, 0, at!), cart = rail(j - 26);
      // The guild's other wisp is a long way off.
      const other = wispOf(g, 0, find(g, (q) => cheb(q, at!) >= 40 && cheb(q, at!) <= 50 && lone(q, 8)), 1);
      g.cart!.i = (((j - 26) % N) + N) % N;
      return { g, w, other, cart, lookout: around(cart, 3).find((q) => dark(g, q) && cheb(q, cart) === 3)!, beside: around(w.pos, 1).find((q) => dark(g, q) && !samePt(q, w.pos))! };
    };
    // The bot sees the cart go by (one look from beside it), then is up the line by the wisp, with the cart out of its sight behind.
    const { g, other, cart, lookout, beside } = scene();
    const bot = put(g, 1, lookout);
    expect(g.harvestSees(bot, cart)).toBe(true);
    think(g, 1);
    put(g, 1, beside);
    expect(g.harvestSees(bot, cart)).toBe(false);
    const before = g.scores[0]!;
    let paid: { x: number; y: number; points: number }[] = [], said = "", left = false;
    play(g, [1], 30, () => {
      paid = [...paid, ...g.snapshot().harvest!.banked.filter((k) => k.guild === 0)];
      if (intent(g, 1).includes("for the cart")) said = intent(g, 1);
      // With the wisp lying by the rails, the bot doesn't stand and wait: it is off after the other one.
      left ||= !paid.length && new RegExp(`wisp ${other.id}\\b`).test(intent(g, 1));
    });
    expect(said).toContain("for the cart");
    expect(left).toBe(true);
    expect(paid).toHaveLength(1);
    expect(paid[0]!.points).toBe(3);
    expect(g.braziers.some((z) => z.pos.x === paid[0]!.x && z.pos.y === paid[0]!.y)).toBe(false);
    expect(g.scores[0]! - before).toBe(3);
    // A bot that has had no sight of the cart doesn't know it is coming. In the same place, it takes the wisp to a brazier.
    const blind = scene();
    expect(blind.g.harvestSees(put(blind.g, 1, blind.beside), blind.cart)).toBe(false);
    think(blind.g, 1);
    expect(intent(blind.g, 1)).toMatch(new RegExp(`wisp ${blind.w.id}\\b.*for the brazier`));
  });

  it("a gatherer doesn't take a wisp to the ring round the bonfire, where the cart is shut", () => {
    const g = start(2), b = g.board, c = b.center, rails = railLoop(b, g.shrine.gimmicks.harvest!), N = rails.length;
    const out = (q: Pt) => Math.hypot(q.x - c.x, q.y - c.y);
    // A tile of the ring out of the light, the cart twenty ticks short of it, and a wisp five tiles further out with nothing between.
    let j = -1, at: Pt | null = null;
    for (let i = 0; i < N && !at; i++) {
      const q = rails[i]!;
      if (!dark(g, q) || Math.abs(out(q) - RAIL_ROUND.ring) > 0.8) continue;
      at = around(q, 5).find((p) => dark(g, p) && Math.round(Math.hypot(p.x - q.x, p.y - q.y)) === 5 && out(p) > out(q) + 4 && b.canSee(q, p)) ?? null;
      if (at) j = i;
    }
    expect(at).not.toBeNull();
    const w = wispOf(g, 0, at!);
    wispOf(g, 0, find(g, (q) => cheb(q, at!) >= 40 && cheb(q, at!) <= 50), 1);
    g.cart!.i = (j - 20 + N) % N;
    // The cart is coming down an avenue, in the light, where anyone can see it. The bot knows it is on its way.
    const bot = put(g, 1, around(w.pos, 1).find((q) => dark(g, q) && !samePt(q, w.pos))!);
    expect(g.harvestSees(bot, rails[g.cart!.i]!)).toBe(true);
    expect(g.cartShutAt(rails[j]!)).toBe(true);
    let said = "", moved = false;
    play(g, [1], 30, () => {
      // Taking it to the cart's rails is fine where the cart takes it (out in the plaza, say), but never where it's shut.
      const m = /the rails at \(([+-]?\d+),([+-]?\d+)\), for the cart/.exec(intent(g, 1));
      if (m && g.cartShutAt(pt(c.x + Number(m[1]), c.y + Number(m[2])))) said = intent(g, 1);
      moved ||= !samePt(w.pos, at!);
    });
    // It takes the wisp somewhere that pays, and never to those rails.
    expect(said).toBe("");
    expect(moved).toBe(true);
  });

  // Ground with a mask's spot `gap` tiles west of it, in plain view, and nowhere to run: no light band within 14 tiles, no post or stone within 9.
  const corner = (g: Game, fits: (me: Pt, mask: Pt) => boolean, gap = 6) =>
    find(g, (q) => {
      const mask = pt(q.x - gap, q.y);
      return dark(g, mask) && g.board.canSee(q, mask) && around(q, 14).every((o) => !g.onBand(o)) && [...posts(g), ...stones(g)].every((o) => cheb(o, q) > 9) && fits(q, mask);
    });
  const asMask = (g: Game, id: number, at: Pt) => {
    const p = put(g, id, at), c = g.board.center;
    p.hv = { ...p.hv!, role: "mask", quarter: quarterOf(g.shrine.gimmicks.harvest!, at.x - c.x, at.y - c.y), face: 0, charge: null, eat: null, back: -1 };
    return p;
  };

  it("a gatherer gets out of the sight of a mask it sees, into the long grass when that is nearest, and lies low there", () => {
    // Bare earth with long grass a few tiles off: more than one tick's run, and far enough from the mask that it can't see in.
    const flee = (maskGoes: boolean) => {
      const g = start();
      const at = corner(g, (me, mask) => !grassy(g, mask) && around(me, 3).every((o) => !grassy(g, o)) && around(me, 5).some((o) => dark(g, o) && grassy(g, o) && cheb(o, mask) >= HARVEST.grassSeeMask + 2));
      const bot = put(g, 1, at), mask = asMask(g, 2, pt(at.x - 6, at.y));
      wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
      expect(g.snapshotFor(2).players.some((p) => p.id === 1)).toBe(true);
      play(g, [1], 1);
      // It says where it is going, and that is long grass it has not reached yet.
      const said = /a mask is close, hiding in the long grass at \(([-+]\d+),([-+]\d+)\)/.exec(intent(g, 1));
      expect(said).not.toBeNull();
      const refuge = pt(g.board.center.x + Number(said![1]), g.board.center.y + Number(said![2]));
      expect(grassy(g, refuge)).toBe(true);
      expect(bot.pos).not.toEqual(refuge);
      if (maskGoes) {
        // The mask is gone from the bot's screen the next moment. It doesn't know where to, so it still gets into the grass.
        put(g, 2, pt(at.x - 14, at.y));
        expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
        play(g, [1], 1);
        expect(intent(g, 1)).toContain("a mask was close, still hiding in the long grass");
      }
      play(g, [1], 5);
      expect(bot.pos).toEqual(refuge);
      return { g, bot, mask, refuge };
    };
    const { g, bot, mask, refuge } = flee(false);
    expect(cheb(bot.pos, mask.pos)).toBeGreaterThan(HARVEST.grassSeeMask);
    // The mask's screen has lost them, and they stay put.
    expect(g.snapshotFor(2).players.some((p) => p.id === 1)).toBe(false);
    play(g, [1], 3);
    expect(intent(g, 1)).toMatch(/hiding in the long grass|lying low in the long grass/);
    expect(bot.pos).toEqual(refuge);
    // After a while with no sign of the mask, it is back to its wisps.
    play(g, [1], HARVEST.grassSeeMask + 8);
    expect(intent(g, 1)).toContain("wisp");
    expect(bot.pos).not.toEqual(refuge);
    flee(true);
  });

  it("long grass that the mask can see into is no hiding place: the bot makes for grass further off", () => {
    const g = start();
    // Grass at the bot's elbow that is within a mask's sight into grass, none that is out of it within three tiles, and some within five.
    const hides = (o: Pt, mask: Pt) => dark(g, o) && grassy(g, o) && cheb(o, mask) >= HARVEST.grassSeeMask + 2;
    const at = corner(g, (me, mask) => !grassy(g, me) && !grassy(g, mask) && around(me, 1).some((o) => dark(g, o) && grassy(g, o) && cheb(o, mask) <= HARVEST.grassSeeMask) && !around(me, 3).some((o) => hides(o, mask)) && around(me, 5).some((o) => hides(o, mask)));
    put(g, 1, at);
    const mask = asMask(g, 2, pt(at.x - 6, at.y));
    wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
    play(g, [1], 1);
    const said = /a mask is close, hiding in the long grass at \(([-+]\d+),([-+]\d+)\)/.exec(intent(g, 1));
    expect(said).not.toBeNull();
    const refuge = pt(g.board.center.x + Number(said![1]), g.board.center.y + Number(said![2]));
    expect(grassy(g, refuge)).toBe(true);
    expect(cheb(refuge, mask.pos)).toBeGreaterThanOrEqual(HARVEST.grassSeeMask + 2);
  });

  it("for a while after a scare a gatherer leaves the wisps near where the mask was, and goes for one further off", () => {
    const g = start(2);
    const at = corner(g, (me, mask) => !grassy(g, mask) && dark(g, pt(me.x + 1, me.y + 4)) && around(me, 3).every((o) => !grassy(g, o)) && around(me, 5).some((o) => dark(g, o) && grassy(g, o) && cheb(o, mask) >= HARVEST.grassSeeMask + 2));
    put(g, 1, at);
    asMask(g, 2, pt(at.x - 6, at.y));
    // One wisp a few tiles from the bot (too far to kindle from here), and so not far from the mask either; the other a good way off.
    const close = wispOf(g, 0, pt(at.x + 1, at.y + 4), 0), far = wispOf(g, 0, find(g, (q) => cheb(q, at) >= 30 && cheb(q, at) <= 36), 1);
    play(g, [1], 1);
    expect(intent(g, 1)).toContain("a mask is close");
    // The mask goes off out of sight. The bot hides and lies low, and when it gets up it is the far wisp it goes for.
    put(g, 2, pt(at.x - 14, at.y));
    play(g, [1], 16, () => expect(intent(g, 1)).not.toMatch(new RegExp(`wisp ${close.id}\\b`)));
    expect(intent(g, 1)).toMatch(new RegExp(`wisp ${far.id}\\b`));
  });

  it("a gatherer doesn't run from a mask it can't see: one that stands in long grass a few tiles off", () => {
    const g = start();
    const at = corner(g, (me, mask) => !grassy(g, me) && grassy(g, mask));
    put(g, 1, at);
    const mask = asMask(g, 2, pt(at.x - 6, at.y));
    wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
    // It is on the board but not on the bot's screen, and the bot carries on with its wisp.
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    play(g, [1], 1);
    expect(intent(g, 1)).not.toContain("mask");
    expect(intent(g, 1)).toContain("wisp");
    expect(mask.hv!.role).toBe("mask");
    // On bare earth the same distance off, a mask is seen, and run from.
    const bare = start(), open = corner(bare, (me, m) => !grassy(bare, me) && !grassy(bare, m) && around(me, 5).some((o) => dark(bare, o) && grassy(bare, o) && cheb(o, m) >= HARVEST.grassSeeMask + 2));
    put(bare, 1, open);
    asMask(bare, 2, pt(open.x - 6, open.y));
    wispOf(bare, 0, pt(bare.board.center.x + 60, bare.board.center.y + 60));
    expect(bare.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    play(bare, [1], 1);
    expect(intent(bare, 1)).toContain("a mask is close");
  });

  it("a mask goes after the gatherers it can see, and walks its beat when it sees none", () => {
    const g = start();
    // The mask on open ground, with a clear row of bare earth to its east, and long grass to stand a gatherer in further off.
    const at = find(g, (q) => Array.from({ length: 13 }, (_, k) => pt(q.x + k, q.y)).every((o) => dark(g, o) && !grassy(g, o)) && around(q, 9).some((o) => dark(g, o) && grassy(g, o) && cheb(o, q) >= HARVEST.grassSeeMask + 1 && g.board.canSee(q, o)));
    const mask = asMask(g, 1, at), rival = who(g, 2);
    wispOf(g, 1, pt(g.board.center.x - 60, g.board.center.y - 60));
    const order = () => {
      mask.hv = { ...mask.hv!, charge: null, eat: null, back: -1 };
      return think(g, 1);
    };
    // Twelve tiles off on bare earth is past what a mask sees (ten): it knows nothing of them.
    put(g, 2, pt(at.x + 12, at.y));
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    order();
    expect(intent(g, 1)).toContain("on its beat");
    // A rival wisp lying past what it sees is nothing to it either. One it sees, it goes to eat.
    const food = wispOf(g, 1, pt(at.x + 11, at.y));
    order();
    expect(intent(g, 1)).toContain("on its beat");
    wispOf(g, 1, pt(at.x + 9, at.y));
    order();
    expect(intent(g, 1)).toBe(`harvest mask: to wisp ${food.id}`);
    wispOf(g, 1, pt(g.board.center.x - 60, g.board.center.y - 60));
    // Ten tiles off it sees them: too far to look at, near enough to leap at. It aims three tiles short of them.
    put(g, 2, pt(at.x + 10, at.y));
    expect(order()).toEqual({ hv: { k: "jump", x: at.x + 7, y: at.y } });
    expect(intent(g, 1)).toBe("harvest mask: leaping at Rival");
    // A tile past its gaze's reach is too near to leap at: it goes after them on foot.
    put(g, 2, pt(at.x + HARVEST.gazeLen + 1, at.y));
    expect(order()).toEqual({ action: { kind: "walk", to: rival.pos } });
    // Within the gaze's reach it looks at them,
    put(g, 2, pt(at.x + 5, at.y));
    expect(order()).toEqual({ hv: { k: "gaze", x: rival.pos.x, y: rival.pos.y } });
    // and once its gaze is under way it only steers it: nothing while they stand still, after them when they move,
    mask.hv!.charge = { to: rival.pos, at: g.tick + 3, burned: [] };
    expect(think(g, 1)).toBeNull();
    put(g, 2, pt(at.x + 3, at.y));
    expect(think(g, 1)).toEqual({ hv: { k: "gaze", x: at.x + 3, y: at.y } });
    expect(intent(g, 1)).toBe("harvest mask: its gaze follows Rival");
    // and it gives the gaze up to go after them when they get out of its reach.
    put(g, 2, pt(at.x + HARVEST.gazeLen + 1, at.y));
    expect(think(g, 1)).toEqual({ action: { kind: "walk", to: rival.pos } });
    // In long grass more than six tiles off they are hidden from it, however clear the line: it goes to where it last saw them.
    const grass = around(at, 9).find((o) => dark(g, o) && grassy(g, o) && cheb(o, at) >= HARVEST.grassSeeMask + 1 && g.board.canSee(at, o))!;
    put(g, 2, grass);
    expect(g.harvestSees(mask, grass)).toBe(true);
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    order();
    expect(intent(g, 1)).toContain("to where it last saw someone");
    expect(intent(g, 1)).not.toContain("after Rival");
  });

  it("a mask that sees nobody walks its beat between its quarter's braziers, and after a good while takes the mask off", () => {
    const g = start(), c = g.board.center;
    // Out in the top quarter, with the one rival at home in the far corner.
    const mask = asMask(g, 1, find(g, (q) => g.canLand(q) && cheb(q, c) > 40));
    wispOf(g, 1, pt(c.x + 70, c.y + 70));
    const beat = new Set<string>();
    let off = 0;
    for (let t = 1; t <= 130 && !off; t++) {
      const cmd = think(g, 1);
      const to = /on its beat, to the brazier at (\S+)/.exec(intent(g, 1))?.[1];
      if (to) beat.add(to);
      if (cmd?.hv?.k === "unmask") off = t;
      if (cmd) g.command(1, cmd);
      g.step();
    }
    expect(beat.size).toBeGreaterThanOrEqual(3);
    expect(off).toBeGreaterThan(40);
    expect(off).toBeLessThanOrEqual(120);
    play(g, [1], HARVEST.back + 1);
    expect(mask.hv!.role).toBe("gatherer");
  });

  it("a mask seen a long way off, by the light of one of the guild's wisps, isn't run from, but that wisp is left alone", () => {
    const g = start(2);
    // The mask stands twelve tiles from the bot, three from one of its guild's wisps. The other wisp is further off, the other way.
    const at = corner(g, (me, mask) => !grassy(g, me) && !grassy(g, mask) && dark(g, pt(mask.x, mask.y + 3)) && dark(g, pt(me.x + 16, me.y)), 12);
    put(g, 1, at);
    asMask(g, 2, pt(at.x - 12, at.y));
    const lit = wispOf(g, 0, pt(at.x - 12, at.y + 3), 0), other = wispOf(g, 0, pt(at.x + 16, at.y), 1);
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    think(g, 1);
    expect(intent(g, 1)).not.toContain("mask");
    expect(intent(g, 1)).toMatch(new RegExp(`wisp ${other.id}\\b`));
    // With no mask by it, the nearer wisp is the one to fetch.
    put(g, 2, pt(at.x - 12, at.y - 20));
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    think(g, 1);
    expect(intent(g, 1)).toMatch(new RegExp(`wisp ${lit.id}\\b`));
  });

  it("a gatherer in the long grass keeps still while a mask it sees is too far off to see in", () => {
    const g = start();
    // In the grass, with a mask on bare earth seven tiles off: the bot sees it, and it can't see the bot.
    const at = corner(g, (me, mask) => grassy(g, me) && !grassy(g, mask), 7);
    const bot = put(g, 1, at);
    asMask(g, 2, pt(at.x - 7, at.y));
    wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    expect(g.snapshotFor(2).players.some((p) => p.id === 1)).toBe(false);
    play(g, [1], 4);
    expect(intent(g, 1)).toBe("harvest: hiding in the long grass, a mask is close");
    expect(bot.pos).toEqual(at);
  });

  it("a gatherer gets away from the mark of a mask about to land, when the mark is on its screen", () => {
    const look = (gap: number) => {
      const g = start(), c = g.board.center;
      const at = corner(g, (me, mark) => !grassy(g, me) && g.canLand(mark) && around(me, 5).some((o) => dark(g, o) && grassy(g, o) && cheb(o, mark) >= HARVEST.grassSeeMask + 2), gap);
      put(g, 1, at);
      const rival = who(g, 2), mark = pt(at.x - gap, at.y);
      rival.hv = { ...rival.hv!, role: "landing", since: g.tick, land: mark, quarter: quarterOf(g.shrine.gimmicks.harvest!, mark.x - c.x, mark.y - c.y) };
      wispOf(g, 0, pt(c.x + 60, c.y + 60));
      const shown = g.snapshotFor(1).harvest!.marks.length;
      think(g, 1);
      return { shown, intent: intent(g, 1) };
    };
    // Six tiles off, the mark is in sight: away from it.
    const close = look(6);
    expect(close.shown).toBe(1);
    expect(close.intent).toContain("a mask is close");
    // Nine tiles off it is past what the bot sees, and the bot carries on.
    const far = look(9);
    expect(far.shown).toBe(0);
    expect(far.intent).not.toContain("mask");
    expect(far.intent).toContain("wisp");
  });

  it("a gatherer gets away from where a leaping mask will come down, when that mark is on its screen", () => {
    const look = (gap: number) => {
      const g = start(), c = g.board.center, plan = g.shrine.gimmicks.harvest!;
      const q = (o: Pt) => quarterOf(plan, o.x - c.x, o.y - c.y);
      // The mask stands eight tiles beyond its landing, out of the bot's sight: all the bot has to go by is the mark.
      const at = corner(g, (me, mark) => !grassy(g, me) && g.canLand(mark) && dark(g, pt(mark.x - 8, mark.y)) && q(mark) >= 0 && q(pt(mark.x - 8, mark.y)) === q(mark) && around(me, 5).some((o) => dark(g, o) && grassy(g, o) && cheb(o, mark) >= HARVEST.grassSeeMask + 2), gap);
      put(g, 1, at);
      const mark = pt(at.x - gap, at.y), from = pt(mark.x - 8, mark.y);
      const rival = asMask(g, 2, from);
      rival.hv = { ...rival.hv!, kind: "standard", jump: { to: mark, at: g.tick + HARVEST.jumpCharge } };
      expect(g.maskLanding(from, mark, rival.hv.quarter)).toEqual(mark);
      wispOf(g, 0, pt(c.x + 60, c.y + 60));
      const sent = g.snapshotFor(1);
      think(g, 1);
      return { shown: sent.harvest!.marks.length, seesMask: sent.players.some((o) => o.id === 2), intent: intent(g, 1) };
    };
    // Six tiles off, the mark is in sight though the mask is not: away from it.
    const close = look(6);
    expect(close.shown).toBe(1);
    expect(close.seesMask).toBe(false);
    expect(close.intent).toContain("a mask is close");
    // Nine tiles off the mark is past what the bot sees, and the bot carries on.
    const far = look(9);
    expect(far.shown).toBe(0);
    expect(far.intent).not.toContain("mask");
    expect(far.intent).toContain("wisp");
  });

  /** A post or a stone (`hops[i]`) with a straight run of bare earth out from it, and nothing else to run to: a bot three tiles out, a mask nine. */
  const lane = (g: Game, hops: Pt[]) => {
    for (const [i, a] of hops.entries())
      for (const d of DIRS) {
        const out = (k: number) => pt(a.x + d.x * k, a.y + d.y * k);
        const bare = Array.from({ length: 9 }, (_, k) => out(k + 1)).every((o) => dark(g, o) && !grassy(g, o));
        if (bare && around(out(3), 4).every((o) => !g.onBand(o)) && [...posts(g), ...stones(g)].every((o) => samePt(o, a) || cheb(o, out(3)) > 8)) return { i, a, z: hops[i ^ 1]!, bot: out(3), mask: out(9) };
      }
    throw new Error("no such lane");
  };

  it("a gatherer with a lantern line at hand gets away from a mask down it", () => {
    const g = start(), { a, z, bot: at, mask } = lane(g, posts(g));
    const bot = put(g, 1, at);
    asMask(g, 2, mask);
    wispOf(g, 0, find(g, (q) => cheb(q, z) >= 4 && cheb(q, z) <= 8));
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    play(g, [1], 1);
    expect(intent(g, 1)).toContain("a mask is close, away down the lantern line");
    // A stride on, the mask is off its screen. It still takes the line.
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    let rode = false;
    play(g, [1], 2, () => (rode ||= !!bot.hv!.ride));
    expect(rode).toBe(true);
    // It comes off at the far post and gets on with its wisp there.
    for (let t = 0; t < 20 && bot.hv!.ride; t++) play(g, [1], 1);
    expect(bot.pos).toEqual(z);
    play(g, [1], 3, () => expect(cheb(bot.pos, a)).toBeGreaterThan(30));
    expect(intent(g, 1)).toContain("wisp");
  });

  it("a gatherer with a teleport stone at hand gets away from a mask through it, and doesn't come back", () => {
    const g = start(), { a, z, bot: at, mask } = lane(g, stones(g));
    const bot = put(g, 1, at);
    asMask(g, 2, mask);
    wispOf(g, 0, find(g, (q) => cheb(q, z) >= 4 && cheb(q, z) <= 8));
    play(g, [1], 1);
    expect(intent(g, 1)).toContain("a mask is close, away through the stone");
    let landed: Pt | null = null;
    play(g, [1], 2, () => {
      if (bot.ported === g.tick) landed = bot.pos;
    });
    expect(landed).toEqual(z);
    // The mask is the width of the map away now. Nothing more about it: the bot is after the wisp on this side.
    play(g, [1], 4, () => {
      expect(intent(g, 1)).not.toContain("mask");
      expect(cheb(bot.pos, a)).toBeGreaterThan(60);
    });
    expect(intent(g, 1)).toContain("wisp");
  });

  it("a gatherer orders a long walk a stretch at a time, and still gets there", () => {
    const g = start(), bot = who(g, 1);
    // Its one wisp lies most of the map away from its home.
    const w = wispOf(g, 0, find(g, (q) => cheb(q, bot.pos) >= 100 && cheb(q, bot.pos) <= 110));
    let longest = 0, ticks = 0;
    for (; ticks < 90 && cheb(bot.pos, w.pos) > PULL_REACH; ticks++) {
      const cmd = think(g, 1);
      if (cmd?.action?.kind === "walk") longest = Math.max(longest, cheb(bot.pos, cmd.action.to));
      if (cmd) g.command(1, cmd);
      g.step();
    }
    expect(cheb(bot.pos, w.pos)).toBeLessThanOrEqual(PULL_REACH);
    // No order reaches further than 26 tiles (the game finds a whole path at once, and a long one is slow to find), but it does stride out.
    expect(longest).toBeLessThanOrEqual(26);
    expect(longest).toBeGreaterThan(20);
  });

  it("a bot choosing where to land looks round the quarter's braziers, and comes down by the rival the look shows", () => {
    const g = start(), c = g.board.center, plan = g.shrine.gimmicks.harvest!;
    const bot = put(g, 1, g.arches[0]!), rival = who(g, 2);
    wispOf(g, 0, pt(c.x - 70, c.y - 70));
    wispOf(g, 1, pt(c.x + 70, c.y + 70));
    g.command(1, { hv: { k: "arch" } });
    g.step();
    expect(bot.hv!.role).toBe("choosing");
    // With no word of a rival it picks a quarter beside the rivals' home.
    const first = think(g, 1)!;
    expect(first.hv?.k).toBe("quarter");
    const q = (first.hv as { q: number }).q;
    expect([1, 2]).toContain(q);
    g.command(1, first);
    g.step();
    // The rival is out by one of that quarter's braziers, the fourth nearest their home.
    const sites = g.braziers.map((z) => z.pos).filter((z) => quarterOf(plan, z.x - c.x, z.y - c.y) === q).sort((x, y) => cheb(x, g.braziers.find((z) => z.home === 1)!.pos) - cheb(y, g.braziers.find((z) => z.home === 1)!.pos));
    put(g, 2, around(sites[3]!, 2).find((o) => g.canLand(o) && !grassy(g, o) && cheb(o, sites[3]!) === 2)!);
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    const looks: Pt[] = [];
    let land: Pt | null = null;
    for (let t = 0; t < 12 && !land; t++) {
      const cmd = think(g, 1);
      if (cmd?.hv?.k === "hover") looks.push(pt(cmd.hv.x, cmd.hv.y));
      if (cmd?.hv?.k === "land") land = pt(cmd.hv.x, cmd.hv.y);
      if (cmd) g.command(1, cmd);
      g.step();
    }
    // Four looks, nearest the rivals' home first, and the fourth finds them.
    expect(looks).toEqual(sites.slice(0, 4));
    expect(land).not.toBeNull();
    expect(cheb(land!, rival.pos)).toBeLessThanOrEqual(6);
    expect(cheb(land!, rival.pos)).toBeGreaterThanOrEqual(3);
    expect(bot.hv!.role).toBe("landing");
  });

  it("a bot going for a mask picks the quarter where its guild last saw a rival out gathering, and looks there first", () => {
    const three: JoinSpec[] = [...two, { id: 3, guild: 0, name: "Mate" }];
    const g = start(1, three), c = g.board.center, plan = g.shrine.gimmicks.harvest!;
    wispOf(g, 0, pt(c.x - 70, c.y - 70));
    wispOf(g, 1, pt(c.x + 70, c.y + 70));
    // The rival is out on bare earth in the top quarter, which is not beside their home, and a guild-mate five tiles off sees them.
    const at = find(g, (q) => quarterOf(plan, q.x - c.x, q.y - c.y) === 0 && !grassy(g, q) && cheb(q, c) > 40 && dark(g, pt(q.x + 5, q.y)) && g.board.canSee(pt(q.x + 5, q.y), q));
    const rival = put(g, 2, at);
    put(g, 3, pt(at.x + 5, at.y));
    expect(g.snapshotFor(3).players.some((p) => p.id === 2)).toBe(true);
    think(g, 3);
    const bot = put(g, 1, g.arches[0]!);
    g.command(1, { hv: { k: "arch" } });
    g.step();
    expect(bot.hv!.role).toBe("choosing");
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    const orders: unknown[] = [];
    for (let t = 0; t < 3; t++) {
      const cmd = think(g, 1);
      orders.push(cmd?.hv);
      if (cmd) g.command(1, cmd);
      g.step();
    }
    // That quarter; a look at where they were seen; and with the look showing them still there, down beside them.
    expect(orders.slice(0, 2)).toEqual([{ k: "quarter", q: 0 }, { k: "hover", x: at.x, y: at.y }]);
    const land = orders[2] as { k: string; x: number; y: number };
    expect(land.k).toBe("land");
    expect(cheb(pt(land.x, land.y), rival.pos)).toBeGreaterThanOrEqual(3);
    expect(cheb(pt(land.x, land.y), rival.pos)).toBeLessThanOrEqual(6);
  });

  it("a rival seen back on a light band is no longer word of where to land", () => {
    const three: JoinSpec[] = [...two, { id: 3, guild: 0, name: "Mate" }];
    const g = start(1, three), c = g.board.center, plan = g.shrine.gimmicks.harvest!;
    wispOf(g, 0, pt(c.x - 70, c.y - 70));
    wispOf(g, 1, pt(c.x + 70, c.y + 70));
    const at = find(g, (q) => quarterOf(plan, q.x - c.x, q.y - c.y) === 0 && !grassy(g, q) && cheb(q, c) > 40 && dark(g, pt(q.x + 5, q.y)) && g.board.canSee(pt(q.x + 5, q.y), q));
    put(g, 2, at);
    put(g, 3, pt(at.x + 5, at.y));
    think(g, 3);
    // The rival walks out onto a band, where every gatherer sees them.
    put(g, 2, pt(c.x + 30, c.y + 30));
    expect(g.onBand(pt(c.x + 30, c.y + 30))).toBe(true);
    expect(g.snapshotFor(3).players.some((p) => p.id === 2)).toBe(true);
    think(g, 3);
    put(g, 1, g.arches[0]!);
    g.command(1, { hv: { k: "arch" } });
    g.step();
    // Not the quarter they were in: one beside their home, as with no word at all.
    expect([1, 2]).toContain((think(g, 1)!.hv as { q: number }).q);
  });

  it("with nobody to be found a bot comes down by a rival wisp that one of its looks showed, not by one it never saw", () => {
    const g = start(2), c = g.board.center, plan = g.shrine.gimmicks.harvest!;
    const quarter = (o: Pt) => quarterOf(plan, o.x - c.x, o.y - c.y);
    put(g, 1, g.arches[0]!);
    wispOf(g, 0, pt(c.x - 70, c.y - 70), 0);
    wispOf(g, 0, pt(c.x - 72, c.y - 72), 1);
    wispOf(g, 1, pt(c.x + 70, c.y + 70), 0);
    wispOf(g, 1, pt(c.x + 72, c.y + 72), 1);
    g.command(1, { hv: { k: "arch" } });
    g.step();
    const first = think(g, 1)!;
    const q = (first.hv as { q: number }).q, home = g.braziers.find((z) => z.home === 1)!.pos;
    g.command(1, first);
    g.step();
    // Its quarter's seven braziers, and the centre's in the plaza every quarter opens onto.
    const sites = g.braziers.map((z) => z.pos).filter((z) => maskMay(plan, z.x - g.board.center.x, z.y - g.board.center.y, q)).sort((x, y) => cheb(x, home) - cheb(y, home));
    expect(sites).toHaveLength(8);
    // One rival wisp lies three tiles from the brazier it looks at second. The other, first on the game's list, is out where no look falls.
    wispOf(g, 1, find(g, (o) => quarter(o) === q && sites.every((z) => cheb(z, o) >= 9)), 0);
    const shown = wispOf(g, 1, around(sites[1]!, 3).find((o) => dark(g, o) && quarter(o) === q && cheb(o, sites[1]!) === 3 && sites.every((z) => z === sites[1] || cheb(z, o) > 6))!, 1);
    const looks: Pt[] = [];
    let land: Pt | null = null;
    for (let t = 0; t < 12 && !land; t++) {
      const cmd = think(g, 1);
      if (cmd?.hv?.k === "hover") looks.push(pt(cmd.hv.x, cmd.hv.y));
      if (cmd?.hv?.k === "land") land = pt(cmd.hv.x, cmd.hv.y);
      if (cmd) g.command(1, cmd);
      g.step();
    }
    // It looks at all eight, finds nobody, and lands by the wisp it saw on the way.
    expect(looks).toEqual(sites);
    expect(intent(g, 1)).toContain("by a rival wisp");
    expect(cheb(land!, shown.pos)).toBeLessThanOrEqual(3);
  });

  it("a bot that doesn't look round (an Easy one) comes straight down by the brazier nearest the rivals' home", () => {
    const g = start(), c = g.board.center, plan = g.shrine.gimmicks.harvest!;
    put(g, 1, g.arches[0]!);
    wispOf(g, 0, pt(c.x - 70, c.y - 70));
    wispOf(g, 1, pt(c.x + 70, c.y + 70));
    g.command(1, { hv: { k: "arch" } });
    g.step();
    const blind = () => botCommand(g, 1, { ...HARD, looks: BOT_EASY.looks }, sure);
    expect(BOT_EASY.looks).toBe(0);
    const first = blind()!;
    const q = (first.hv as { q: number }).q, home = g.braziers.find((z) => z.home === 1)!.pos;
    g.command(1, first);
    g.step();
    const nearest = g.braziers.map((z) => z.pos).filter((z) => quarterOf(plan, z.x - c.x, z.y - c.y) === q).sort((x, y) => cheb(x, home) - cheb(y, home))[0]!;
    const land = blind()!.hv as { k: string; x: number; y: number };
    expect(land.k).toBe("land");
    expect(cheb(pt(land.x, land.y), nearest)).toBeLessThanOrEqual(4);
  });

  it("a gatherer running past a post breaks step so as not to be carried off, unless the line is its way", () => {
    const g = start(), a = posts(g)[4]!;
    const bot = put(g, 1, pt(a.x - 2, a.y)), east = pt(a.x + 10, a.y);
    const walk = { action: { kind: "walk" as const, to: east } };
    // The path east runs over the post, and two steps would end on it: one step this tick.
    expect(g.board.walkPath(bot.pos, east)[1]).toEqual(a);
    expect(harvestStep(g, bot, walk, null)).toEqual({ action: { kind: "walk", to: pt(a.x - 1, a.y) } });
    // Meaning to take the line, it walks on.
    expect(harvestStep(g, bot, walk, a)).toBe(walk);
    // From a tile further back the second step falls short of the post: no change.
    put(g, 1, pt(a.x - 3, a.y));
    expect(harvestStep(g, bot, walk, null)).toBe(walk);
    // And in play: it runs from one side of the post to the other and is never on the line.
    put(g, 1, pt(a.x - 2, a.y));
    wispOf(g, 0, pt(a.x + 14, a.y));
    let rode = false;
    play(g, [1], 8, () => (rode ||= !!bot.hv!.ride));
    expect(rode).toBe(false);
    expect(bot.pos.x).toBeGreaterThan(a.x);
  });

  it("a gatherer doesn't pull its wisp over a teleport stone, which would send it across the map", () => {
    const g = start(), b = g.board;
    // The brazier a wisp lying at `q` is best taken to, by distance and worth.
    const pays = g.braziers.filter((z) => z.home !== 1);
    const best = (q: Pt) => pays.reduce((x, y) => (Math.hypot(q.x - x.pos.x, q.y - x.pos.y) * 1.2 - (x.worth - 1) * 6 <= Math.hypot(q.x - y.pos.x, q.y - y.pos.y) * 1.2 - (y.worth - 1) * 6 ? x : y)).pos;
    // A stone with the wisp three tiles off on one side and the bot right beside it on the other, toward that brazier:
    // a pull from where the bot stands would bring the wisp to rest on the stone.
    let scene: { s: Pt; bot: Pt; wisp: Pt } | null = null;
    for (const s of stones(g))
      for (const u of DIRS) {
        const wisp = pt(s.x - u.x * 3, s.y - u.y * 3), bot = pt(s.x + u.x, s.y + u.y), z = best(wisp);
        const toward = ((z.x - s.x) * u.x + (z.y - s.y) * u.y) / (Math.hypot(z.x - s.x, z.y - s.y) * Math.hypot(u.x, u.y));
        const row = [1, 2, 3].map((k) => pt(s.x - u.x * k, s.y - u.y * k));
        if (!scene && toward > 0.9 && dark(g, bot) && row.every((q) => dark(g, q)) && b.canSee(bot, wisp)) scene = { s, bot, wisp };
      }
    expect(scene).not.toBeNull();
    const bot = put(g, 1, scene!.bot), w = wispOf(g, 0, scene!.wisp);
    let ported = false;
    play(g, [1], 14, () => (ported ||= w.ported === g.tick));
    // The wisp is on its way (or banked and set down again), and it never touched the stone.
    expect(ported).toBe(false);
    expect(w.pos).not.toEqual(scene!.wisp);
    expect(bot.ported).toBeLessThan(0);
    // The same wisp with the bot coming from behind it: the place it would stand, straight past the wisp toward the
    // brazier, is across the stone, so it picks another to pull from.
    const g2 = start(), u = pt(Math.sign(scene!.s.x - scene!.wisp.x), Math.sign(scene!.s.y - scene!.wisp.y));
    const from = [4, 5, 3, 6].map((k) => pt(scene!.wisp.x - u.x * k, scene!.wisp.y - u.y * k)).find((q) => dark(g2, q));
    expect(from).toBeDefined();
    const bot2 = put(g2, 1, from!), w2 = wispOf(g2, 0, scene!.wisp);
    let ported2 = false;
    play(g2, [1], 30, () => (ported2 ||= w2.ported === g2.tick));
    expect(ported2).toBe(false);
    expect(w2.pos).not.toEqual(scene!.wisp);
    expect(bot2.ported).toBeLessThan(0);
  });

  it("a slow bot that is carried off while it makes up its mind thinks again: it doesn't act on a plan for where it stood", () => {
    const slow = { ...HARD, wait: [3, 3] as [number, number] };
    const plan = (carried: boolean) => {
      const g = start(), at = find(g, (q) => around(q, 4).every((o) => dark(g, o)) && cheb(q, g.board.center) > 30);
      put(g, 1, at);
      wispOf(g, 0, pt(at.x + 3, at.y));
      // It sees its wisp and thinks; nothing is ordered yet.
      expect(botCommand(g, 1, slow, sure)).toBeNull();
      // Three ticks on its mind is made up. Meanwhile a stone has it, or it hasn't.
      if (carried) put(g, 1, pt(2 * g.board.center.x - at.x, 2 * g.board.center.y - at.y));
      for (let t = 0; t < 3; t++) g.step();
      return botCommand(g, 1, slow, sure);
    };
    expect(plan(false)).not.toBeNull();
    expect(plan(true)).toBeNull();
  });

  it("a wisp with a thicket between it and the best brazier isn't stood beside for ever: it goes to another", () => {
    const g = start(), b = g.board;
    const pays = g.braziers.filter((z) => z.home !== 1);
    const cost = (q: Pt, z: { pos: Pt; worth: number }) => Math.hypot(q.x - z.pos.x, q.y - z.pos.y) * 1.2 - (z.worth - 1) * 6;
    // A tile hard against a thicket, with the brazier it would be taken to straight through the thicket.
    const shut = (q: Pt) => !b.passable(q, Mover.Wisp);
    const at = find(g, (q) => {
      const z = pays.reduce((x, y) => (cost(q, x) <= cost(q, y) ? x : y)).pos, d = Math.hypot(z.x - q.x, z.y - q.y);
      if (d < 12 || d > 30) return false;
      const ux = (z.x - q.x) / d, uy = (z.y - q.y) / d;
      // Every tile from two to six along the way, and those beside them, is thicket; and there is room to stand on this side.
      return [2, 3, 4, 5, 6].every((k) => DIRS.every((o) => shut(pt(Math.round(q.x + ux * k) + o.x, Math.round(q.y + uy * k) + o.y)))) && shut(pt(Math.round(q.x + ux), Math.round(q.y + uy))) && DIRS.filter((o) => dark(g, pt(q.x + o.x, q.y + o.y))).length >= 3;
    });
    const w = wispOf(g, 0, at);
    const bot = put(g, 1, DIRS.map((o) => pt(at.x + o.x, at.y + o.y)).find((q) => dark(g, q))!);
    let gaveUp = false;
    play(g, [1], 20, () => (gaveUp ||= intent(g, 1).includes("can't be pulled")));
    expect(gaveUp).toBe(true);
    expect(cheb(w.pos, at)).toBeGreaterThanOrEqual(2);
    expect(bot.action.kind === "staff" || !samePt(bot.pos, bot.prev)).toBe(true);
  });

  it("a defender beside a mask but not behind it goes round to its back, and strikes from there", () => {
    const g = start();
    // Open ground all round the mask, which faces east.
    const at = find(g, (q) => around(q, 2).every((o) => dark(g, o)));
    const mask = asMask(g, 2, at), bot = put(g, 1, pt(at.x + 1, at.y));
    wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
    bot.hv = { ...bot.hv!, defUntil: g.tick + HARVEST.defFor, flames: HARVEST.flames };
    // In front of it a strike does nothing: round the back first.
    const round = think(g, 1)!;
    expect(round.hv).toBeUndefined();
    const to = (round.action as { kind: "walk"; to: Pt }).to;
    expect(round.action!.kind).toBe("walk");
    expect(cheb(to, at)).toBe(1);
    expect(isBehind(at, mask.hv!.face, to)).toBe(true);
    // And in play: a few ticks later the mask is down.
    let downAt = -1;
    play(g, [1], 4, () => void (downAt < 0 && mask.hv!.role === "down" && (downAt = g.tick)));
    expect(mask.hv!.role).toBe("down");
    // The defender sees it fall, and who put it out, for its first two ticks down; then it is gone from their view.
    g.tick = downAt;
    const seen = () => g.snapshotFor(1).players.find((q) => q.id === 2)?.hv;
    expect(seen()).toMatchObject({ role: "down", by: 1 });
    g.tick = downAt + 1;
    expect(seen()?.role).toBe("down");
    g.tick = downAt + 2;
    expect(seen()).toBeUndefined();
  });

  it("two gatherers of a guild don't set out for the same wisp", () => {
    const three: JoinSpec[] = [...two, { id: 3, guild: 0, name: "Bot2" }];
    const g = start(2, three);
    const at = find(g, (q) => [pt(q.x + 1, q.y), pt(q.x + 8, q.y + 2), pt(q.x - 9, q.y + 4)].every((o) => dark(g, o)));
    put(g, 1, at);
    put(g, 3, pt(at.x + 1, at.y));
    const ids = [wispOf(g, 0, pt(at.x + 8, at.y + 2), 0).id, wispOf(g, 0, pt(at.x - 9, at.y + 4), 1).id];
    // Each thinks in turn on the same tick, as the room has them do.
    think(g, 1);
    think(g, 3);
    const after = [1, 3].map((id) => Number(/wisp (\d+)/.exec(intent(g, id))?.[1]));
    expect([...after].sort()).toEqual([...ids].sort());
  });

  // ---- the four masks: which one a bot takes, and how it plays each

  /** A mask of this kind, fresh from landing, facing east. */
  const asKind = (g: Game, id: number, at: Pt, kind: MaskKind) => {
    const p = asMask(g, id, at);
    p.hv = { ...p.hv!, kind, jump: null, jumped: -99, dash: null, dashed: -99, grabbed: -99, stuck: 0, shown: 0 };
    return p;
  };
  /** Someone at `at` who got there from `from` on the tick just gone: at a walk, a run, or (the same tile) standing. */
  const going = (g: Game, id: number, from: Pt, at: Pt) => {
    const p = put(g, id, at);
    p.prev = from;
    return p;
  };
  /** Bare, open ground: every tile from 2 west to 13 east and 3 north to 6 south of it is dark earth with no grass, so everything in it sees everything else. */
  const open = (g: Game) => find(g, (q) => Array.from({ length: 16 * 10 }, (_, i) => pt(q.x - 2 + (i % 16), q.y - 3 + Math.floor(i / 16))).every((o) => dark(g, o) && !grassy(g, o) && g.canLand(o)));
  const away = (g: Game) => pt(g.board.center.x - 60, g.board.center.y - 60);

  it("a bot at the arch takes any of the four masks, and one that no guild-mate is wearing when there is one", () => {
    const four: JoinSpec[] = [...two, { id: 3, guild: 0, name: "Mate" }, { id: 4, guild: 0, name: "Other" }];
    const g = start(1, four), c = g.board.center;
    // Well past the time any bot's first mask comes.
    g.tick = 300;
    const bot = put(g, 1, g.arches[0]!);
    // With nobody of its guild out it is any of the four, as the dice fall.
    expect([0, 1, 2, 3].map((i) => botMask(g, bot, () => (i + 0.5) / 4))).toEqual([...MASK_KINDS]);
    expect(botMask(g, bot, sure)).toBe("cage");
    // A rival's mask doesn't come into it. A guild-mate's does: with one out as a cage, it is one of the other three.
    asKind(g, 2, find(g, (q) => g.canLand(q) && cheb(q, c) > 40), "cage");
    expect(botMask(g, bot, sure)).toBe("cage");
    const mate = asKind(g, 3, find(g, (q) => g.canLand(q) && cheb(q, c) > 50), "cage");
    expect([0, 1, 2].map((i) => botMask(g, bot, () => (i + 0.5) / 3))).toEqual(["standard", "fist", "needle"]);
    // And that is the mask it asks the arch for, by name.
    expect(think(g, 1)).toEqual({ hv: { k: "arch", kind: "needle" } });
    expect(intent(g, 1)).toBe("harvest: through the arch, for the needle eye mask");
    g.command(1, { hv: { k: "arch", kind: "needle" } });
    g.step();
    expect([bot.hv!.role, bot.hv!.kind]).toEqual(["choosing", "needle"]);
    // The mate back from the dark with the mask off: what they last wore no longer counts.
    mate.hv = { ...mate.hv!, role: "gatherer" };
    expect(botMask(g, who(g, 4), sure)).toBe("cage");
  });

  it("a fist winds up to dash at someone near it, keeps its aim on them, and calls it off when they get clear; further off it uses its long gaze", () => {
    const g = start(), at = open(g);
    const fist = asKind(g, 1, at, "fist"), rival = who(g, 2);
    wispOf(g, 1, away(g));
    const order = () => {
      fist.hv = { ...fist.hv!, charge: null, dash: null, eat: null, back: -1, stuck: 0 };
      return think(g, 1);
    };
    // Four tiles off, standing: near enough to dash at.
    put(g, 2, pt(at.x + 4, at.y));
    expect(order()).toEqual({ hv: { k: "dash", x: at.x + 4, y: at.y } });
    expect(intent(g, 1)).toBe("harvest fist: winding up to dash at Rival");
    // Walking across its front, it aims at where they will be when it goes. That is three ticks on, counting the one
    // the order takes, and they will have made two of their three moves by the fist's turn on the last of them.
    going(g, 2, pt(at.x + 4, at.y - 1), pt(at.x + 4, at.y));
    expect(order()).toEqual({ hv: { k: "dash", x: at.x + 4, y: at.y + 2 } });
    // Winding up, it says nothing while its aim is good, and moves it (which costs it nothing) as they move.
    fist.hv!.dash = { to: pt(at.x + 4, at.y + 2), at: g.tick + 1 + HARVEST.fistWind };
    expect(think(g, 1)).toBeNull();
    put(g, 2, pt(at.x + 3, at.y + 2));
    expect(think(g, 1)).toEqual({ hv: { k: "dash", x: at.x + 3, y: at.y + 2 } });
    expect(intent(g, 1)).toBe("harvest fist: its dash follows Rival");
    // They have got clear of its dash, though not of its gaze: it turns the one into the other, sooner than throw itself at nothing.
    put(g, 2, pt(at.x + 7, at.y));
    expect(think(g, 1)).toEqual({ hv: { k: "gaze", x: at.x + 7, y: at.y } });
    // With no wind-up under way, seven tiles is a gaze from the first: its eye reaches eight.
    expect(order()).toEqual({ hv: { k: "gaze", x: at.x + 7, y: at.y } });
    expect(intent(g, 1)).toBe("harvest mask: gazing at Rival");
    // Its gaze under way, it only steers it, as the standard does;
    fist.hv!.charge = { to: rival.pos, at: g.tick + 5, burned: [] };
    expect(think(g, 1)).toBeNull();
    put(g, 2, pt(at.x + 6, at.y + 2));
    expect(think(g, 1)).toEqual({ hv: { k: "gaze", x: at.x + 6, y: at.y + 2 } });
    // eight tiles off is the very end of its reach, where a step back is out of it: it closes in before it begins a look,
    put(g, 2, pt(at.x + 8, at.y));
    expect(order()).toEqual({ action: { kind: "walk", to: rival.pos } });
    // nine tiles off is past it, and it goes after them on foot;
    put(g, 2, pt(at.x + 9, at.y));
    expect(order()).toEqual({ action: { kind: "walk", to: rival.pos } });
    // and someone a tile from it needs no order at all to be grabbed: it walks at them, and doesn't busy its hand with a gaze.
    put(g, 2, pt(at.x + 1, at.y + 1));
    expect(order()).toEqual({ action: { kind: "walk", to: rival.pos } });
    expect(intent(g, 1)).toBe("harvest fist: grabbing Rival");
    // That holds for one who has got behind it, where its hand doesn't reach: the step turns it, and it has them.
    const behind = start(), spot = open(behind), home = behind.shrine.starts[1]![0]!;
    const turned = asKind(behind, 1, spot, "fist"), sneak = put(behind, 2, pt(spot.x - 1, spot.y));
    wispOf(behind, 1, away(behind));
    behind.step();
    expect(sneak.pos).toEqual(pt(spot.x - 1, spot.y));
    play(behind, [1], 1);
    expect(turned.hv!.grabbed).toBe(behind.tick);
    expect(cheb(sneak.pos, home)).toBeLessThanOrEqual(2);
    // A fist that missed lies stuck, and asks for nothing.
    fist.hv!.stuck = g.tick + 2;
    put(g, 2, pt(at.x + 4, at.y));
    expect(think(g, 1)).toBeNull();
    // It never asks to jump or to eat from beside: it can do neither.
    put(g, 2, pt(at.x + 9, at.y));
    expect(order()!.hv).toBeUndefined();
  });

  it("a fist's dash, played out: three ticks after it winds up, someone who stood their ground is grabbed and sent home", () => {
    const g = start(), at = open(g);
    const fist = asKind(g, 1, at, "fist"), rival = put(g, 2, pt(at.x + 4, at.y)), home = g.shrine.starts[1]![0]!;
    wispOf(g, 1, away(g));
    play(g, [1], 1);
    expect(fist.hv!.dash).toEqual({ to: pt(at.x + 4, at.y), at: g.tick + HARVEST.fistWind });
    play(g, [1], HARVEST.fistWind);
    expect(fist.hv!.grabbed).toBe(g.tick);
    expect(fist.pos).toEqual(pt(at.x + 3, at.y));
    expect(cheb(rival.pos, home)).toBeLessThanOrEqual(2);
  });

  it("a fist eats a rival wisp with its gaze, from as far off as it reaches, and walks up to one that is past it", () => {
    const g = start(), at = open(g);
    const fist = asKind(g, 1, at, "fist");
    put(g, 2, pt(g.board.center.x + 80, g.board.center.y + 80));
    const food = wispOf(g, 1, pt(at.x + 6, at.y));
    expect(think(g, 1)).toEqual({ hv: { k: "gaze", x: at.x + 6, y: at.y } });
    expect(intent(g, 1)).toBe(`harvest fist: its gaze on wisp ${food.id}`);
    // The gaze under way, it leaves it be: with nobody about, and with someone in sight who is too far off to turn it on.
    fist.hv!.charge = { to: food.pos, at: g.tick + 6, burned: [] };
    expect(think(g, 1)).toBeNull();
    wispOf(g, 1, pt(at.x + 3, at.y));
    fist.hv!.charge = { to: food.pos, at: g.tick + 6, burned: [] };
    put(g, 2, pt(at.x + 10, at.y + 2));
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    expect(think(g, 1)).toBeNull();
    put(g, 2, pt(g.board.center.x + 80, g.board.center.y + 80));
    wispOf(g, 1, pt(at.x + 6, at.y));
    // Nine tiles off it sees the wisp and can't reach it: it walks, and never asks to eat it from beside.
    fist.hv!.charge = null;
    wispOf(g, 1, pt(at.x + 9, at.y));
    const walk = think(g, 1)!;
    expect(walk.hv).toBeUndefined();
    expect(walk.action!.kind).toBe("walk");
    expect(intent(g, 1)).toBe(`harvest mask: to wisp ${food.id}`);
    // And played out from there: a tick or two's walk into reach (its pace is a tile and two by turns), a look,
    // seven ticks' charge, and the wisp is eaten
    // where it lay (an eaten wisp turns up somewhere else). It asked for nothing but the walk and the look.
    const lay = pt(at.x + 9, at.y), asked = new Set<string>();
    let ticks = 0;
    while (samePt(food.pos, lay) && ticks < 20) {
      const cmd = think(g, 1);
      if (cmd?.hv) asked.add(cmd.hv.k);
      if (cmd) g.command(1, cmd);
      g.step();
      ticks++;
    }
    expect([1, 2].map((w) => w + 1 + MASK.fist.charge)).toContain(ticks);
    expect([...asked]).toEqual(["gaze"]);
    expect(fist.pos).toEqual(pt(at.x + 2, at.y));
  });

  it("a needle eye aims where someone will be when its line goes off, holds while they will be in it, and aims again when they step out", () => {
    const g = start(), at = open(g);
    const needle = asKind(g, 1, at, "needle"), rival = who(g, 2);
    wispOf(g, 1, away(g));
    const order = () => {
      needle.hv = { ...needle.hv!, charge: null, eat: null, back: -1 };
      return think(g, 1);
    };
    // Standing four tiles off: at them.
    put(g, 2, pt(at.x + 4, at.y));
    expect(order()).toEqual({ hv: { k: "gaze", x: at.x + 4, y: at.y } });
    expect(intent(g, 1)).toBe("harvest needle: aiming at Rival");
    // Walking across its front: two tiles ahead of them, where they will be two moves on (its charge).
    going(g, 2, pt(at.x + 4, at.y - 1), pt(at.x + 4, at.y));
    expect(order()).toEqual({ hv: { k: "gaze", x: at.x + 4, y: at.y + MASK.needle.charge } });
    // Someone a teleport stone has just set down here is not going anywhere at that pace: at them, where they stand.
    going(g, 2, pt(at.x + 40, at.y), pt(at.x + 4, at.y));
    expect(order()).toEqual({ hv: { k: "gaze", x: at.x + 4, y: at.y } });
    // Coming straight at it they would be on top of it by then, which is nowhere to point an eye: it lays its line at them now, along their way in,
    going(g, 2, pt(at.x + 3, at.y), pt(at.x + 2, at.y));
    expect(order()).toEqual({ hv: { k: "gaze", x: at.x + 2, y: at.y } });
    // and holds it while they come on down it.
    needle.hv = { ...needle.hv!, face: 0, charge: { to: pt(at.x + 2, at.y), at: g.tick + MASK.needle.charge, burned: [] } };
    going(g, 2, pt(at.x + 2, at.y), pt(at.x + 1, at.y));
    expect(think(g, 1)).toBeNull();
    // Running straight from it they will be out of its reach by then. It doesn't waste a look: it runs them down.
    going(g, 2, pt(at.x + 1, at.y), pt(at.x + 3, at.y));
    expect(order()).toEqual({ action: { kind: "walk", to: rival.pos } });
    expect(intent(g, 1)).toBe("harvest mask: after Rival");
    // Five and a half tiles off is inside its line and too near the end of it to begin on: it closes in first.
    put(g, 2, pt(at.x + 5, at.y + 2));
    expect(order()).toEqual({ action: { kind: "walk", to: rival.pos } });
    // Its line laid east with two ticks to go. Someone standing in it, or walking along it: it holds.
    const lay = () => (needle.hv = { ...needle.hv!, face: 0, charge: { to: pt(at.x + 4, at.y), at: g.tick + 3, burned: [] } });
    lay();
    put(g, 2, pt(at.x + 4, at.y));
    expect(think(g, 1)).toBeNull();
    going(g, 2, pt(at.x + 3, at.y), pt(at.x + 4, at.y));
    expect(think(g, 1)).toBeNull();
    // Someone who has stepped a tile out of it and stopped: a new aim, which begins the charge again.
    put(g, 2, pt(at.x + 4, at.y + 1));
    expect(think(g, 1)).toEqual({ hv: { k: "gaze", x: at.x + 4, y: at.y + 1 } });
    expect(intent(g, 1)).toBe("harvest needle: aiming again at Rival");
    // Someone walking across it who will be out of it when it goes off: a new aim, ahead of them.
    going(g, 2, pt(at.x + 4, at.y - 1), pt(at.x + 4, at.y));
    expect(think(g, 1)).toEqual({ hv: { k: "gaze", x: at.x + 4, y: at.y + MASK.needle.charge } });
    // Someone running out of it and out of its reach: no shot to be had, so it gives the look up and goes after them.
    going(g, 2, pt(at.x + 3, at.y + 1), pt(at.x + 5, at.y + 1));
    expect(think(g, 1)).toEqual({ action: { kind: "walk", to: rival.pos } });
    // With nobody left in sight it lets the line go off as it lies.
    put(g, 2, pt(g.board.center.x + 80, g.board.center.y + 80));
    expect(think(g, 1)).toBeNull();
  });

  it("a needle eye's line, played out: someone walking steadily across its front is caught by the look it laid ahead of them, and one who turns aside is not", () => {
    const run = (turns: boolean) => {
      const g = start(), at = open(g);
      asKind(g, 1, at, "needle");
      const rival = put(g, 2, pt(at.x + 4, at.y - 1)), home = g.shrine.starts[1]![0]!;
      wispOf(g, 1, away(g));
      // The rival walks south, a tile a tick, on a staff's errand of their own.
      rival.run = false;
      g.command(2, { action: { kind: "walk", to: pt(at.x + 4, at.y + 6) } });
      g.step();
      expect(rival.pos).toEqual(pt(at.x + 4, at.y));
      play(g, [1], 1);
      expect(intent(g, 1)).toBe("harvest needle: aiming at Rival");
      // A tick into its charge they see the line laid ahead of them, and either walk on into it or turn back.
      if (turns) g.command(2, { action: { kind: "walk", to: pt(at.x + 4, at.y - 3) } });
      let aims = 0;
      for (let t = 0; t < MASK.needle.charge; t++) {
        const cmd = think(g, 1);
        if (cmd?.hv?.k === "gaze") aims++;
        if (cmd) g.command(1, cmd);
        g.step();
      }
      return { caught: cheb(rival.pos, home) <= 2, aims };
    };
    expect(run(false)).toEqual({ caught: true, aims: 0 });
    const turned = run(true);
    expect(turned.caught).toBe(false);
    expect(turned.aims).toBeGreaterThan(0);
  });

  it("a needle eye eats a still rival wisp from beside it, as the standard does", () => {
    const g = start(), at = open(g);
    asKind(g, 1, at, "needle");
    put(g, 2, pt(g.board.center.x + 80, g.board.center.y + 80));
    const food = wispOf(g, 1, pt(at.x + 1, at.y));
    expect(think(g, 1)).toEqual({ hv: { k: "eat", wisp: food.id } });
  });

  it("a bot taking the cage mask comes down out of sight of whoever it is after, and walks in", () => {
    const three: JoinSpec[] = [...two, { id: 3, guild: 0, name: "Mate" }];
    const g = start(1, three), c = g.board.center, plan = g.shrine.gimmicks.harvest!;
    wispOf(g, 0, pt(c.x - 70, c.y - 70));
    wispOf(g, 1, pt(c.x + 70, c.y + 70));
    const at = find(g, (q) => quarterOf(plan, q.x - c.x, q.y - c.y) === 0 && !grassy(g, q) && cheb(q, c) > 40 && dark(g, pt(q.x + 5, q.y)) && g.board.canSee(pt(q.x + 5, q.y), q));
    const rival = put(g, 2, at);
    put(g, 3, pt(at.x + 5, at.y));
    think(g, 3);
    const bot = put(g, 1, g.arches[0]!);
    g.command(1, { hv: { k: "arch", kind: "cage" } });
    g.step();
    expect([bot.hv!.role, bot.hv!.kind]).toEqual(["choosing", "cage"]);
    const orders: unknown[] = [];
    for (let t = 0; t < 3; t++) {
      const cmd = think(g, 1);
      orders.push(cmd?.hv);
      if (cmd) g.command(1, cmd);
      g.step();
    }
    const land = orders[2] as { k: string; x: number; y: number };
    expect(land.k).toBe("land");
    expect(intent(g, 1)).toContain("landing out of sight of Rival");
    // Past what a gatherer sees round themselves (seven tiles), so its mark gives them no warning.
    expect(cheb(pt(land.x, land.y), rival.pos)).toBeGreaterThan(HARVEST.see);
    expect(cheb(pt(land.x, land.y), rival.pos)).toBeLessThanOrEqual(11);
    expect(g.harvestSees(rival, pt(land.x, land.y))).toBe(false);
    // And a mask of another kind, on the same look, comes down close by them as before.
    const g2 = start(1, three);
    wispOf(g2, 0, pt(c.x - 70, c.y - 70));
    wispOf(g2, 1, pt(c.x + 70, c.y + 70));
    const rival2 = put(g2, 2, at);
    put(g2, 3, pt(at.x + 5, at.y));
    think(g2, 3);
    put(g2, 1, g2.arches[0]!);
    g2.command(1, { hv: { k: "arch", kind: "fist" } });
    g2.step();
    let near: { k: string; x: number; y: number } | undefined;
    for (let t = 0; t < 3; t++) {
      const cmd = think(g2, 1);
      if (cmd?.hv?.k === "land") near = cmd.hv;
      if (cmd) g2.command(1, cmd);
      g2.step();
    }
    expect(cheb(pt(near!.x, near!.y), rival2.pos)).toBeLessThanOrEqual(6);
  });

  it("a cage walks right up to someone, unseen, and comes down when it is on top of them and they are standing still; it holds while they are under it", () => {
    // (Away from the light, so a Hard cage has no light for them to run to, to set its trap by.)
    const g = start(), at = find(g, (q) => Array.from({ length: 16 * 10 }, (_, i) => pt(q.x - 2 + (i % 16), q.y - 3 + Math.floor(i / 16))).every((o) => dark(g, o) && !grassy(g, o) && g.canLand(o)) && Array.from({ length: 21 * 21 }, (_, i) => pt(q.x - 10 + (i % 21), q.y - 10 + Math.floor(i / 21))).every((o) => !g.board.inside(o) || dark(g, o)));
    const cage = asKind(g, 1, at, "cage"), rival = who(g, 2);
    wispOf(g, 1, away(g));
    const order = () => {
      cage.hv = { ...cage.hv!, charge: null, eat: null, back: -1 };
      return think(g, 1);
    };
    const down = { hv: { k: "release" } };
    // Six tiles off: it walks at them. They don't see it coming.
    put(g, 2, pt(at.x + 6, at.y));
    expect(g.snapshotFor(2).players.some((p) => p.id === 1)).toBe(false);
    expect(order()).toEqual({ action: { kind: "walk", to: rival.pos } });
    // Two tiles off they are under it already, and a step or two would take them out: it walks on, in at them or
    // (Hard) to where it would have them and the light they'd run for both under it.
    put(g, 2, pt(at.x + 2, at.y));
    expect(order()?.action?.kind).toBe("walk");
    // A tile off, and standing: down it comes, over where it stands.
    put(g, 2, pt(at.x + 1, at.y));
    expect(order()).toEqual(down);
    expect(intent(g, 1)).toBe("harvest cage: a tap over Rival");
    // A tile off but on the move away, they would be gone before even a tap came down: it follows, which costs it nothing.
    going(g, 2, pt(at.x + 1, at.y), pt(at.x + 2, at.y));
    expect(order()).toEqual({ action: { kind: "walk", to: rival.pos } });
    // Its catch under way, it holds for as long as someone is under it, wherever under it they have got to,
    cage.hv!.charge = { to: at, at: g.tick + MASK.cage.charge, burned: [], reach: HARVEST.cageTap };
    put(g, 2, pt(at.x + 1, at.y));
    expect(think(g, 1)).toBeNull();
    put(g, 2, pt(at.x + 2, at.y + 1));
    expect(think(g, 1)).toBeNull();
    // and lets it go to follow them when they are out from under it: five tiles off, or four and three, which is past its round edge.
    put(g, 2, pt(at.x + 5, at.y));
    expect(think(g, 1)).toEqual({ action: { kind: "walk", to: rival.pos } });
    cage.hv!.charge = { to: at, at: g.tick + 6, burned: [] };
    put(g, 2, pt(at.x + 4, at.y + 3));
    expect(think(g, 1)).toEqual({ action: { kind: "walk", to: rival.pos } });
    // It never asks to jump, to dash or to eat from beside. (Eight tiles off, a Hard cage may walk to cut them off
    // from the light rather than straight at them: either way it walks.)
    put(g, 2, pt(at.x + 8, at.y));
    expect(order()).toMatchObject({ action: { kind: "walk" } });
  });

  it("only a Hard cage sets a trap where someone will run to when they hear it, and holds its catch for them to run in", () => {
    expect([BOT_EASY.cagey, BOT_MEDIUM.cagey, BOT_HARD.cagey].map(Boolean)).toEqual([false, false, true]);
    const plan = (g: Game) => g.shrine.gimmicks.harvest!, c0 = (g: Game) => g.board.center;
    const q = (g: Game, o: Pt) => quarterOf(plan(g), o.x - c0(g).x, o.y - c0(g).y);
    // Bare earth with the light three tiles off one way and none right beside it, and dark ground in the same quarter
    // eight tiles the other way.
    const sides = [pt(1, 0), pt(-1, 0), pt(0, 1), pt(0, -1)];
    const side = (g: Game, o: Pt) => sides.find((d) => g.onBand(pt(o.x + 3 * d.x, o.y + 3 * d.y)));
    const setup = () => {
      const g = start();
      const at = find(g, (o) => {
        const d = side(g, o);
        if (!d || grassy(g, o) || q(g, o) < 0 || !around(o, 1).every((n) => !g.onBand(n))) return false;
        const back = pt(o.x - 8 * d.x, o.y - 8 * d.y);
        return dark(g, back) && !grassy(g, back) && q(g, back) === q(g, o);
      });
      const d = side(g, at)!;
      const rival = put(g, 2, at);
      const cage = asKind(g, 1, pt(at.x - 8 * d.x, at.y - 8 * d.y), "cage");
      wispOf(g, 1, away(g));
      wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
      return { g, at, rival, cage };
    };
    // Medium goes straight at them.
    const m = setup();
    expect(botCommand(m.g, 1, MEDIUM, sure)).toEqual({ action: { kind: "walk", to: m.at } });
    // Hard (with no cages seen yet) goes to where they and the light they would run to are both under it, and comes
    // down there.
    const h = setup();
    let down = -1;
    for (let t = 0; t < 12 && down < 0; t++) {
      put(h.g, 2, h.at);
      const cmd = think(h.g, 1);
      if (cmd && "hv" in cmd && cmd.hv?.k === "gaze") down = t;
      else if (cmd) h.g.command(1, cmd);
      h.g.step();
    }
    expect(down).toBeGreaterThanOrEqual(0);
    expect(intent(h.g, 1)).toBe("harvest cage: coming down between Rival and the light");
    expect(inRound(h.cage.pos, h.at, MASK.cage.len)).toBe(true);
    // A trap is held to its widest, and let go then.
    h.cage.hv!.charge = { to: h.cage.pos, at: null, burned: [], held: h.g.tick };
    expect(think(h.g, 1)).toBeNull();
    expect(intent(h.g, 1)).toBe("harvest cage: holding its catch, unseen");
    h.cage.hv!.charge.held = h.g.tick - HARVEST.cageHold;
    expect(think(h.g, 1)).toEqual({ hv: { k: "release" } });
    // Let go, it holds even with nobody under it yet: they have not run in.
    h.cage.hv!.charge = { to: h.cage.pos, at: h.g.tick + MASK.cage.charge, burned: [], reach: MASK.cage.len };
    put(h.g, 2, pt(h.cage.pos.x - 9, h.cage.pos.y - 9));
    expect(think(h.g, 1)).toBeNull();
    expect(intent(h.g, 1)).toBe("harvest cage: coming down, waiting for them to run in");
  });

  it("a cage eats a rival wisp by standing over it and coming down, and that is how its charge ends", () => {
    const g = start(), at = open(g);
    const cage = asKind(g, 1, at, "cage");
    put(g, 2, pt(g.board.center.x + 80, g.board.center.y + 80));
    // A wisp five tiles off: it walks to it, onto it.
    const food = wispOf(g, 1, pt(at.x + 5, at.y));
    expect(think(g, 1)).toEqual({ action: { kind: "walk", to: food.pos } });
    expect(intent(g, 1)).toBe(`harvest mask: to wisp ${food.id}`);
    // Under it: down it comes. With the catch under way it waits.
    wispOf(g, 1, pt(at.x + 2, at.y));
    expect(think(g, 1)).toEqual({ hv: { k: "release" } });
    expect(intent(g, 1)).toBe(`harvest cage: coming down over wisp ${food.id}`);
    cage.hv!.charge = { to: at, at: g.tick + MASK.cage.charge, burned: [], reach: HARVEST.cageTap };
    expect(think(g, 1)).toBeNull();
    // Played out from five tiles off: two ticks' walk to have it in a tap's reach, the tick it taps, and its catch.
    // Then the wisp is eaten where it lay (an eaten wisp turns up somewhere else).
    cage.hv!.charge = null;
    const lay = pt(at.x + 5, at.y);
    wispOf(g, 1, lay);
    play(g, [1], 2 + MASK.cage.charge);
    expect(food.pos).toEqual(lay);
    expect(cage.pos).toEqual(pt(at.x + 2, at.y));
    play(g, [1], 1);
    expect(food.pos).not.toEqual(lay);
  });

  it("a gatherer knows nothing of a cage it can't see, and once one shows it only gets clear of it from close by: a cage stands still", () => {
    const g = start();
    const at = corner(g, (me, mask) => !grassy(g, mask) && around(me, 3).every((o) => !grassy(g, o)), 4);
    put(g, 1, at);
    const cage = asKind(g, 2, pt(at.x - 4, at.y), "cage");
    wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
    // Four tiles off and unseen: nothing to run from.
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    think(g, 1);
    expect(intent(g, 1)).not.toContain("a mask");
    // Showing, let go and coming down four tiles wide: four tiles is too near.
    cage.hv!.charge = { to: cage.pos, at: g.tick + MASK.cage.charge, burned: [], reach: 4 };
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    think(g, 1);
    expect(intent(g, 1)).toContain("a mask is close");
    // Seven tiles off the same cage is no danger: its catch reaches four.
    const g2 = start();
    const at2 = corner(g2, (me, mask) => !grassy(g2, mask) && around(me, 3).every((o) => !grassy(g2, o)), 7);
    put(g2, 1, at2);
    const far = asKind(g2, 2, pt(at2.x - 7, at2.y), "cage");
    wispOf(g2, 0, pt(g2.board.center.x + 60, g2.board.center.y + 60));
    far.hv!.charge = { to: far.pos, at: g2.tick + MASK.cage.charge, burned: [], reach: 4 };
    expect(g2.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    think(g2, 1);
    expect(intent(g2, 1)).not.toContain("a mask is close");
    // A fist seven tiles off is another matter: its gaze reaches eight.
    far.hv = { ...far.hv!, kind: "fist", charge: null };
    think(g2, 1);
    expect(intent(g2, 1)).toContain("a mask is close");
  });

  /** A rival cage four tiles (or `gap`) west of a bot on bare earth, charging from this tick: heard, not seen. */
  const humming = (gap = 4) => {
    const g = start();
    const at = corner(g, (me, mask) => !grassy(g, mask) && around(me, 3).every((o) => !grassy(g, o)), gap);
    put(g, 1, at);
    const cage = asKind(g, 2, pt(at.x - gap, at.y), "cage");
    wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
    cage.hv!.charge = { to: cage.pos, at: null, burned: [], held: g.tick };
    return { g, at, cage };
  };
  /** Its catch, let go: it shows. (Four tiles wide.) */
  const show = (g: Game, cage: ReturnType<typeof asKind>) => {
    cage.hv!.charge = { to: cage.pos, at: g.tick + MASK.cage.charge, burned: [], reach: 4 };
  };
  const by = (g: Game, hum: BotStyle["hum"]) => botCommand(g, 1, { ...HARD, hum }, sure);
  const heard = (g: Game) => botTraces(g).get(1)?.heard;

  it("a hidden cage heard charging: Easy pays it no mind, Medium runs from where it stood, Hard from where the last cages it saw came down", () => {
    expect([BOT_EASY.hum, BOT_MEDIUM.hum, BOT_HARD.hum]).toEqual(["ignore", "run", "read"]);
    // Unseen, but within earshot.
    const quiet = humming();
    expect(quiet.g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(false);
    expect(quiet.g.hearsCage(who(quiet.g, 1))).toBe(true);
    by(quiet.g, "ignore");
    expect(intent(quiet.g, 1)).not.toContain("a mask");
    expect(heard(quiet.g)).toBeUndefined();
    // Medium, and Hard with no cage seen yet: it runs, from where it stood when the hum began.
    for (const hum of ["run", "read"] as const) {
      const { g, at } = humming();
      by(g, hum);
      expect(intent(g, 1)).toContain("a mask is close");
      expect(heard(g)).toEqual(at);
    }
    // By "trap", it reads how the cages it has seen set their traps. One comes down two tiles ahead of it as it walks east...
    const { g, at, cage } = humming();
    going(g, 1, pt(at.x - 1, at.y), at);
    cage.pos = cage.prev = pt(at.x + 2, at.y);
    show(g, cage);
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    by(g, "trap");
    cage.hv!.charge = null;
    by(g, "trap");
    expect(heard(g)).toBeUndefined();
    // ...so the next it hears as it walks north, it takes to be two tiles north of it: ahead of it, on its way.
    going(g, 1, pt(at.x, at.y + 1), at);
    cage.pos = cage.prev = pt(at.x - 4, at.y);
    cage.hv!.charge = { to: cage.pos, at: null, burned: [], held: g.tick };
    by(g, "trap");
    expect(heard(g)).toEqual(pt(at.x, at.y - 2));
    // The one a cage is after is whoever is nearest it. Here a guild-mate six tiles west, walking west, and the
    // cage comes down two tiles behind them; the bot itself, walking east, is four tiles off it.
    const mates: JoinSpec[] = [...two, { id: 3, guild: 0, name: "Mate" }];
    const h = (() => {
      const g = start(1, mates);
      const at = corner(g, (me, mask) => !grassy(g, mask) && around(me, 3).every((o) => !grassy(g, o)), 6);
      going(g, 1, pt(at.x - 1, at.y), at);
      going(g, 3, pt(at.x - 5, at.y), pt(at.x - 6, at.y));
      const cage = asKind(g, 2, pt(at.x - 4, at.y), "cage");
      wispOf(g, 0, pt(g.board.center.x + 60, g.board.center.y + 60));
      show(g, cage);
      return { g, at, cage };
    })();
    expect(h.g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    by(h.g, "trap");
    h.cage.hv!.charge = null;
    by(h.g, "trap");
    // So a cage heard as it walks east is two tiles behind it (not on it, nor four tiles ahead).
    going(h.g, 1, pt(h.at.x - 1, h.at.y), h.at);
    h.cage.hv!.charge = { to: h.cage.pos, at: null, burned: [], held: h.g.tick };
    by(h.g, "trap");
    expect(heard(h.g)).toEqual(pt(h.at.x - 2, h.at.y));
    // And it keeps the last three: two more that came down right on someone standing, and it splits the difference.
    for (let i = 0; i < 2; i++) {
      put(h.g, 1, h.at);
      h.cage.pos = h.cage.prev = pt(h.at.x - 1, h.at.y);
      h.cage.hv!.charge = { to: h.cage.pos, at: h.g.tick + i, burned: [] };
      by(h.g, "trap");
      h.cage.hv!.charge = null;
      by(h.g, "trap");
    }
    going(h.g, 1, pt(h.at.x - 1, h.at.y), h.at);
    h.cage.pos = h.cage.prev = pt(h.at.x - 4, h.at.y);
    h.cage.hv!.charge = { to: h.cage.pos, at: null, burned: [], held: h.g.tick };
    by(h.g, "trap");
    expect(heard(h.g)).toEqual(pt(h.at.x - 1, h.at.y));
    // By "offset", it goes by where the ones it heard came down against where it stood when each began to hum.
    const o = humming();
    by(o.g, "offset");
    show(o.g, o.cage);
    by(o.g, "offset");
    o.cage.hv!.charge = null;
    by(o.g, "offset");
    going(o.g, 1, pt(o.at.x, o.at.y + 1), o.at);
    o.cage.hv!.charge = { to: o.cage.pos, at: null, burned: [], held: o.g.tick };
    by(o.g, "offset");
    expect(heard(o.g)).toEqual(pt(o.at.x - 4, o.at.y));
    // Hard ("read") goes by one of the two for the whole round, picked by each bot: the same two cages, read both ways.
    const pick = (roll: number) => {
      const r = humming();
      going(r.g, 1, pt(r.at.x, r.at.y + 1), r.at);
      botCommand(r.g, 1, HARD, () => roll);
      show(r.g, r.cage);
      botCommand(r.g, 1, HARD, () => roll);
      r.cage.hv!.charge = null;
      botCommand(r.g, 1, HARD, () => roll);
      going(r.g, 1, pt(r.at.x - 1, r.at.y), r.at);
      r.cage.hv!.charge = { to: r.cage.pos, at: null, burned: [], held: r.g.tick };
      botCommand(r.g, 1, HARD, () => roll);
      return { at: r.at, heard: heard(r.g) };
    };
    // (The bot was walking north, and the cage came down four tiles to its left.)
    const t = pick(0.1), f = pick(0.9);
    expect(t.heard).toEqual(pt(t.at.x, t.at.y - 4));
    expect(f.heard).toEqual(pt(f.at.x - 4, f.at.y));
    // Medium never learns: it runs from where it stood, whatever it has seen.
    const m = humming();
    for (let i = 0; i < 2; i++) {
      botCommand(m.g, 1, MEDIUM, sure);
      show(m.g, m.cage);
      botCommand(m.g, 1, MEDIUM, sure);
      m.cage.hv!.charge = null;
      botCommand(m.g, 1, MEDIUM, sure);
      put(m.g, 1, m.at);
      m.cage.hv!.charge = { to: m.cage.pos, at: null, burned: [], held: m.g.tick };
    }
    botCommand(m.g, 1, MEDIUM, sure);
    expect(heard(m.g)).toEqual(m.at);
  });

  it("a Hard bot under a cage that shows keeps to its plan for a tick, then takes the nearest way out from under it", () => {
    const { g, cage } = humming(2);
    by(g, "read");
    show(g, cage);
    const first = by(g, "read");
    if (intent(g, 1).includes("the cage shows")) expect(intent(g, 1)).toContain("keeping to the plan");
    if (first) g.command(1, first);
    g.step();
    const me = who(g, 1);
    expect(g.snapshotFor(1).players.some((p) => p.id === 2)).toBe(true);
    const out = by(g, "read");
    expect(intent(g, 1)).toContain("the cage shows, out from under it");
    const to = out?.action?.kind === "walk" ? out.action.to : me.action.kind === "walk" ? me.action.to : null;
    expect(to).not.toBeNull();
    expect(inRound(cage.pos, to!, 4)).toBe(false);
    expect(cheb(me.pos, to!)).toBeLessThanOrEqual(4);
  });
});

describe("Dark Harvest travel", () => {
  const start = () => new Game(shrineFor("dark-harvest", 2), [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 3, 2, { harvest: true, roundTicks: 5000 });
  const C = 100;

  it("a run on a light band is a tile a tick quicker than a run in the dark", () => {
    const g = start(), p = g.players[0]!;
    p.pos = p.prev = pt(C - 60, C - 60);
    p.run = true;
    g.command(1, { action: { kind: "walk", to: pt(C - 30, C - 30) } });
    for (let i = 0; i < 5; i++) g.step();
    expect(p.pos).toEqual(pt(C - 60 + 5 * HARVEST.bandRun, C - 60 + 5 * HARVEST.bandRun));
  });

  it("a lantern line carries a gatherer from post to post, and a teleport stone to the one straight across", () => {
    const g = start(), p = g.players[0]!, plan = g.shrine.gimmicks.harvest!;
    const [a, b] = plan.lines[0]!.map((q) => pt(C + q[0]!, C + q[1]!)) as [ReturnType<typeof pt>, ReturnType<typeof pt>];
    p.pos = p.prev = pt(a.x + 1, a.y);
    g.command(1, { action: { kind: "walk", to: a } });
    g.step();
    expect(p.pos).toEqual(a);
    const far = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    // No steering on the way: an order to walk off is ignored until the far post.
    g.command(1, { action: { kind: "walk", to: pt(a.x + 5, a.y) } });
    for (let i = 0; i < Math.ceil(far / HARVEST.lineSpeed) - 1; i++) g.step();
    expect(p.hv!.ride).toBeTruthy();
    g.step();
    expect(p.pos).toEqual(b);
    expect(p.hv!.ride).toBeFalsy();
    // Arriving doesn't send them straight back.
    g.step();
    g.step();
    expect(p.pos).toEqual(b);
    const [sx, sy, tx, ty] = g.shrine.gimmicks.stones![0]!;
    expect(g.board.passable(pt(sx!, sy!), Mover.Walker)).toBe(true);
    p.pos = p.prev = pt(sx! + 1, sy!);
    g.command(1, { action: { kind: "walk", to: pt(sx!, sy!) } });
    g.step();
    g.step();
    expect(p.pos).toEqual(pt(tx!, ty!));
    expect(tx! + sx!).toBe(2 * C);
  });
});

describe("Dark Harvest: golden wisps", () => {
  it("one in each dark quarter, the first two minutes in or a little after; a spent one's quarter waits a minute for the next", () => {
    const g = new Game(shrineFor("dark-harvest", 2), [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 3, 12, { harvest: true, golden: true, roundTicks: 5000 });
    const plan = g.shrine.gimmicks.harvest!, c = g.board.center;
    const golds = () => g.wisps.filter((w) => w.golden);
    const quarter = (w: { pos: Pt }) => quarterOf(plan, w.pos.x - c.x, w.pos.y - c.y);
    for (let i = 0; i < HARVEST.goldFirst - 1; i++) g.step();
    expect(golds()).toEqual([]);
    for (let i = 0; i < HARVEST.goldSpread + 1; i++) g.step();
    expect(golds().map(quarter).sort()).toEqual([0, 1, 2, 3]);
    // Spent (here, eaten as a mask would): that quarter is empty for a minute, then has a new one. The others keep theirs.
    const spent = golds().find((w) => quarter(w) === 2)!;
    spent.golden = false;
    g.step();
    for (let i = 0; i < HARVEST.goldGap - 1; i++) {
      g.step();
      expect(golds().map(quarter).sort()).toEqual([0, 1, 3]);
    }
    g.step();
    expect(golds().map(quarter).sort()).toEqual([0, 1, 2, 3]);
    expect([HARVEST.goldFirst, HARVEST.goldGap].map((t) => (t * 600) / 1000)).toEqual([120, 60]);
  });
});

describe("Dark Harvest: boarding a lantern line", () => {
  const start = () => new Game(shrineFor("dark-harvest", 2), [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 3, 2, { harvest: true, roundTicks: 5000 });
  const C = 100;

  it("within two tiles of a post a gatherer is told so, and Ride takes them onto it and down the line; further off, Ride does nothing", () => {
    const g = start(), p = g.players[0]!, plan = g.shrine.gimmicks.harvest!;
    const [a, b] = plan.lines[0]!.map((q) => pt(C + q[0]!, C + q[1]!)) as [ReturnType<typeof pt>, ReturnType<typeof pt>];
    const near = (d: number) => [pt(a.x + d, a.y), pt(a.x - d, a.y), pt(a.x, a.y + d), pt(a.x, a.y - d), pt(a.x + d, a.y + d), pt(a.x - d, a.y - d)].find((q) => g.board.passable(q, Mover.Walker) && g.linePostNear(q) && samePt(g.linePostNear(q)!, a));
    const post = () => g.snapshotFor(1).players.find((q) => q.id === 1)!.hv!.post === true;
    // Three tiles off: no post near, and Ride is lost.
    const off = [pt(a.x + 3, a.y), pt(a.x - 3, a.y), pt(a.x, a.y + 3), pt(a.x, a.y - 3)].find((q) => g.board.passable(q, Mover.Walker) && !g.linePostNear(q))!;
    p.pos = p.prev = off;
    expect(post()).toBe(false);
    g.command(1, { hv: { k: "ride" } });
    g.step();
    expect(p.hv!.ride).toBeFalsy();
    // Two tiles off: the post is near, and one press boards.
    const at = near(2)!;
    p.pos = p.prev = at;
    expect(post()).toBe(true);
    g.command(1, { hv: { k: "ride" } });
    g.step();
    expect(p.pos).toEqual(a);
    expect(p.hv!.ride).toBeTruthy();
    expect(post()).toBe(false);
    const far = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    for (let i = 0; i < Math.ceil(far / HARVEST.lineSpeed); i++) g.step();
    expect(p.pos).toEqual(b);
    expect(p.hv!.ride).toBeFalsy();
    expect(HARVEST.board).toBe(2);
  });
});

describe("Dark Harvest redrawn each round", () => {
  it("keeps the homes, rails, lines and each home's two nearest braziers, and draws the rest afresh from the seed", () => {
    const key = (h: { x: number; y: number }) => `${h.x},${h.y}`;
    for (const teams of [2, 4]) {
      const a = shrineFor("dark-harvest", teams, 11), again = shrineFor("dark-harvest", teams, 11), b = shrineFor("dark-harvest", teams, 12);
      expect(a.seed, `${teams}`).toBe(11);
      expect(a.board.tiles).toEqual(again.board.tiles);
      expect(a.board.tiles).not.toEqual(b.board.tiles);
      expect(a.hearths).toHaveLength(33);
      const A = new Set(a.hearths.map(key)), B = new Set(b.hearths.map(key));
      const both = [...A].filter((k) => B.has(k));
      // The centre, four homes, and two by each home: thirteen stay. The other twenty move.
      expect(both.length, `${teams}`).toBeGreaterThanOrEqual(13);
      expect(both.length, `${teams}`).toBeLessThan(18);
      for (const st of a.starts) expect(a.hearths.filter((h) => cheb(h, st[0]!) <= 36).length, `${teams}`).toBeGreaterThanOrEqual(3);
      expect(a.gimmicks.harvest!.lines).toEqual(b.gimmicks.harvest!.lines);
      expect(a.gimmicks.stones).not.toEqual(b.gimmicks.stones);
      // Every stone goes to the quarter straight across, and none stands on a light band.
      for (const [x0, y0, x1, y1] of a.gimmicks.stones!) {
        const q0 = quarterOf(a.gimmicks.harvest!, x0! - 100, y0! - 100), q1 = quarterOf(a.gimmicks.harvest!, x1! - 100, y1! - 100);
        expect(q0).toBeGreaterThanOrEqual(0);
        expect(q1).toBe((q0 + 2) % 4);
      }
    }
  }, 30000);

  it("raises hills and sinks hollows in every dark quarter, walked onto from any side, some with a brazier on top", () => {
    for (const seed of [11, 12]) {
      const sh = shrineFor("dark-harvest", 2, seed), b = sh.board, plan = sh.gimmicks.harvest!, W = b.width;
      const at = (x: number, y: number) => b.tiles[y * W + x];
      const hills = [0, 0, 0, 0], hollows = [0, 0, 0, 0];
      b.tiles.forEach((t, i) => {
        const x = i % W, y = Math.floor(i / W);
        expect(t).not.toBe(Tile.Stair);
        if (t !== Tile.High && t !== Tile.Low) return;
        const q = quarterOf(plan, x - 100, y - 100);
        // Hills and hollows keep to the dark: never on a light band.
        expect(q, `${seed}: ${x},${y}`).toBeGreaterThanOrEqual(0);
        (t === Tile.High ? hills : hollows)[q]!++;
        // The land rolls: you step up, down or across to any open tile beside you.
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (b.passable(pt(x + dx!, y + dy!), Mover.Walker)) expect(b.canStep(pt(x, y), dx!, dy!, Mover.Walker), `${seed}: ${x},${y}`).toBe(true);
      });
      for (const n of hills) expect(n, `${seed}`).toBeGreaterThan(100);
      for (const n of hollows) expect(n, `${seed}`).toBeGreaterThan(40);
      // Some braziers stand on a hill, and most stay on the flat.
      const raised = sh.hearths.filter((h) => at(h.x + 1, h.y) === Tile.High).length;
      expect(raised, `${seed}`).toBeGreaterThanOrEqual(2);
      expect(raised, `${seed}`).toBeLessThanOrEqual(8);
    }
  }, 30000);

  it("starts the cart somewhere new each game, out in the dark", () => {
    const at = [1, 2, 3, 4, 5].map((seed) => {
      const g = new Game(shrineFor("dark-harvest", 2), [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], seed, 2, { harvest: true, roundTicks: 5000 });
      const q = railLoop(g.board, g.shrine.gimmicks.harvest!)[g.cart!.i]!;
      expect(g.onBand(q)).toBe(false);
      return `${q.x},${q.y}`;
    });
    expect(new Set(at).size).toBeGreaterThan(2);
  });
});

describe("Dark Harvest roles", () => {
  const roster = [1, 2, 3, 4, 5, 6].map((id) => ({ id, guild: (id < 5 ? 0 : 1) as 0 | 1, name: `P${id}` }));
  const start = () => new Game(shrineFor("dark-harvest", 2), roster, 3, 2, { harvest: true, roundTicks: 5000 });
  const who = (g: Game, id: number) => g.players.find((p) => p.id === id)!;
  const set = (g: Game, id: number, x: number, y: number) => {
    const p = who(g, id);
    p.pos = p.prev = pt(x, y);
    return p;
  };
  const steps = (g: Game, n: number) => {
    for (let i = 0; i < n; i++) g.step();
  };
  /** Player `id` takes a mask (the standard, or the kind named) and comes down at (x, y). */
  const mask = (g: Game, id: number, x: number, y: number, kind?: MaskKind) => {
    const p = who(g, id), arch = g.arches[p.guild]!;
    p.pos = p.prev = arch;
    g.command(id, { hv: kind ? { k: "arch", kind } : { k: "arch" } });
    g.step();
    expect(p.hv!.role).toBe("choosing");
    expect(p.hv!.kind).toBe(kind ?? "standard");
    g.command(id, { hv: { k: "quarter", q: 0 } });
    g.step();
    g.command(id, { hv: { k: "land", x, y } });
    g.step();
    expect(p.hv!.role).toBe("landing");
    steps(g, HARVEST.warn);
    expect(p.hv!.role).toBe("mask");
    expect(p.pos).toEqual(pt(x, y));
    return p;
  };
  // Open ground in the top quarter, clear of thickets, found by looking.
  const open = (g: Game, cx: number, cy: number) => {
    for (let r = 0; r < 12; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const q = pt(cx + dx, cy + dy);
          if ([-3, -2, -1, 0, 1, 2, 3].every((k) => g.canLand(pt(q.x + k, q.y)) && g.canLand(pt(q.x, q.y + k)))) return q;
        }
    throw new Error("no open ground");
  };
  // Ground in the top quarter where every tile within `r` can be stood on and seen from the middle: room for a gaze or a jump.
  const clear = (g: Game, r: number, also: (q: Pt) => boolean = () => true) => {
    for (let d = 0; d < 40; d++)
      for (let dy = -d; dy <= d; dy++)
        for (let dx = -d; dx <= d; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
          const q = pt(100 + dx, 30 + dy);
          let ok = true;
          for (let oy = -r; oy <= r && ok; oy++) for (let ox = -r; ox <= r && ok; ox++) ok = g.canLand(pt(q.x + ox, q.y + oy)) && g.board.canSee(q, pt(q.x + ox, q.y + oy)) && also(pt(q.x + ox, q.y + oy));
          if (ok) return q;
        }
    throw new Error("no clear ground");
  };
  const deg = (r: number) => Math.round((r * 180) / Math.PI);
  /** What player `id` is sent about player `of`'s role. */
  const view = (g: Game, id: number, of = id) => g.snapshotFor(id).players.find((q) => q.id === of)!.hv!;
  const gazing = (g: Game) => g.snapshot().harvest!.gazes.length > 0;

  it("to a mask the cross is a blinding light: it is sent nothing on a band or past one, its own guild's included", () => {
    const g = new Game(shrineFor("dark-harvest", 2), roster, 3, 4, { harvest: true, roundTicks: 5000 }), c = g.board.center, plan = g.shrine.gimmicks.harvest!;
    const at = clear(g, 3);
    mask(g, 1, at.x, at.y);
    // Guild-mates: one beside the mask, one standing in the light, one in the quarter across the map. And a rival beside it.
    const onBand = pt(c.x - 30, c.y - 30), across = open(g, c.x, c.y + 50);
    expect(g.onBand(onBand)).toBe(true);
    expect(quarterOf(plan, across.x - c.x, across.y - c.y)).toBe(2);
    set(g, 2, at.x + 2, at.y);
    set(g, 3, onBand.x, onBand.y);
    set(g, 4, across.x, across.y);
    set(g, 5, at.x - 2, at.y);
    // Wisps the same way: its own guild's beside it, in the light and across the map; a rival's beside it and across the map.
    const ours = g.wisps.filter((w) => w.guild === 0), theirs = g.wisps.filter((w) => w.guild === 1);
    const put = (w: (typeof g.wisps)[number], q: { x: number; y: number }) => ((w.pos = w.prev = pt(q.x, q.y)), (w.target = null), w.id);
    const near = put(ours[0]!, pt(at.x + 1, at.y + 1)), lit = put(ours[1]!, pt(onBand.x + 1, onBand.y + 1)), far = put(ours[2]!, pt(across.x + 1, across.y));
    for (const w of ours.slice(3)) put(w, pt(across.x, across.y + 1));
    const rivalNear = put(theirs[0]!, pt(at.x - 1, at.y + 1));
    for (const w of theirs.slice(1)) put(w, pt(across.x - 1, across.y));
    expect(g.onBand(pt(onBand.x + 1, onBand.y + 1))).toBe(true);
    const seen = g.snapshotFor(1);
    expect(seen.players.map((p) => p.id).sort()).toEqual([1, 2, 5]);
    expect(seen.wisps.map((w) => w.id).sort((a, b) => a - b)).toEqual([near, rivalNear].sort((a, b) => a - b));
    expect(seen.wisps.some((w) => w.id === lit || w.id === far)).toBe(false);
    // Nothing it is sent lies outside its own quarter.
    const mine = (x: number, y: number) => quarterOf(plan, Math.round(x) - c.x, Math.round(y) - c.y) === 0;
    expect([...seen.players, ...seen.wisps].every((o) => mine(o.x, o.y))).toBe(true);
    // A lamplighter of the same guild is still told where all of its own are, in the light or past it.
    const lamp = g.snapshotFor(2);
    expect(lamp.players.filter((p) => p.guild === 0).map((p) => p.id).sort()).toEqual([1, 2, 3, 4]);
    expect([near, lit, far].every((id) => lamp.wisps.some((w) => w.id === id))).toBe(true);
    // The mask unmasks where it stands, and knows them all again.
    g.command(1, { hv: { k: "unmask" } });
    steps(g, HARVEST.back + 2);
    expect(who(g, 1).hv!.role).toBe("gatherer");
    expect(g.snapshotFor(1).players.filter((p) => p.guild === 0).map((p) => p.id).sort()).toEqual([1, 2, 3, 4]);
  });

  it("a gatherer at the arch takes a mask: a look, a marked landing, and down they come, unseen until then", () => {
    const g = start(), spot = open(g, 100, 20);
    const p = who(g, 1);
    // Away from the arch nothing happens.
    g.command(1, { hv: { k: "arch" } });
    g.step();
    expect(p.hv!.role).toBe("gatherer");
    p.pos = p.prev = g.arches[0]!;
    g.command(1, { hv: { k: "arch" } });
    g.step();
    expect(p.hv!.role).toBe("choosing");
    // Rivals aren't sent them; pointing at the dark shows them the ground there.
    expect(g.snapshotFor(5).players.some((q) => q.id === 1)).toBe(false);
    set(g, 5, spot.x + 2, spot.y);
    expect(g.snapshotFor(1).players.some((q) => q.id === 5)).toBe(false);
    // Before a quarter is chosen there is no look and no landing.
    g.command(1, { hv: { k: "hover", x: spot.x, y: spot.y } });
    g.step();
    expect(g.snapshotFor(1).players.some((q) => q.id === 5)).toBe(false);
    g.command(1, { hv: { k: "land", x: spot.x, y: spot.y } });
    g.step();
    expect(p.hv!.role).toBe("choosing");
    // The quarter is final: a second choice changes nothing, and the look stays inside it.
    g.command(1, { hv: { k: "quarter", q: 0 } });
    g.step();
    g.command(1, { hv: { k: "quarter", q: 2 } });
    g.step();
    expect(p.hv!.quarter).toBe(0);
    const far = set(g, 6, spot.x, 200 - spot.y);
    g.command(1, { hv: { k: "hover", x: far.pos.x, y: far.pos.y } });
    g.step();
    expect(g.snapshotFor(1).players.some((q) => q.id === 6)).toBe(false);
    g.command(1, { hv: { k: "land", x: far.pos.x, y: far.pos.y } });
    g.step();
    expect(p.hv!.role).toBe("choosing");
    g.command(1, { hv: { k: "hover", x: spot.x, y: spot.y } });
    g.step();
    expect(g.snapshotFor(1).players.some((q) => q.id === 5)).toBe(true);
    // The light is no place to land.
    g.command(1, { hv: { k: "land", x: 40, y: 40 } });
    g.step();
    expect(p.hv!.role).toBe("choosing");
    g.command(1, { hv: { k: "land", x: spot.x, y: spot.y } });
    g.step();
    expect(p.hv!.role).toBe("landing");
    // The rival standing there sees the mark.
    expect(g.snapshotFor(5).harvest!.marks).toHaveLength(1);
    steps(g, HARVEST.warn);
    expect(p.hv!.role).toBe("mask");
    expect(g.snapshotFor(5).players.find((q) => q.id === 1)?.hv?.role).toBe("mask");
  });

  it("nobody chooses for ever, and only three of a guild wear masks at once", () => {
    const g = start();
    for (const id of [1, 2, 3, 4]) {
      who(g, id).pos = who(g, id).prev = g.arches[0]!;
      g.command(id, { hv: { k: "arch" } });
    }
    g.step();
    expect([1, 2, 3, 4].map((id) => who(g, id).hv!.role)).toEqual(["choosing", "choosing", "choosing", "gatherer"]);
    steps(g, HARVEST.choose + HARVEST.warn + 1);
    for (const id of [1, 2, 3]) {
      expect(who(g, id).hv!.role).toBe("mask");
      expect(g.canLand(who(g, id).pos)).toBe(true);
    }
  });

  it("the centre is an open plaza: no light, every mask may go in, but none goes through into another quarter", () => {
    const g = start(), plan = g.shrine.gimmicks.harvest!, c = g.board.center;
    const q = (p: Pt) => quarterOf(plan, p.x - c.x, p.y - c.y);
    // No band within the plaza: the bonfire's ground is dark, and not a quarter of its own colour.
    for (let r = 0; r < HARVEST.plaza; r++) for (const [dx, dy] of [[r, r], [r, -r], [-r, r], [-r, -r], [r, 0], [0, r]]) {
      if (Math.hypot(dx!, dy!) >= HARVEST.plaza) continue;
      expect(g.onBand(pt(c.x + dx!, c.y + dy!))).toBe(false);
      expect(q(pt(c.x + dx!, c.y + dy!))).toBe(PLAZA);
    }
    // Out past it, the bands run as before.
    expect(g.onBand(pt(c.x + 20, c.y + 20))).toBe(true);
    // A top-quarter mask by the plaza, ordered to the far side of it, into the right quarter.
    const spot = [...Array(20).keys()].map((k) => pt(c.x, c.y - HARVEST.plaza - 2 - k)).find((p) => g.canLand(p) && q(p) === 0)!;
    const m = mask(g, 1, spot.x, spot.y);
    g.command(1, { action: { kind: "walk", to: pt(c.x + HARVEST.plaza + 6, c.y) } });
    const been = new Set<number>();
    for (let t = 0; t < 60; t++) {
      g.step();
      been.add(q(m.pos));
    }
    // It went into the plaza, got as near as the plaza lets it, and never set foot in the right quarter.
    expect(been.has(PLAZA)).toBe(true);
    expect(been.has(1)).toBe(false);
    expect(q(m.pos)).toBe(PLAZA);
    expect(m.hv!.quarter).toBe(0);
    // Ordered back out on the far side, into the left quarter: it stays in the plaza.
    g.command(1, { action: { kind: "walk", to: pt(c.x - HARVEST.plaza - 6, c.y) } });
    steps(g, 60);
    expect(q(m.pos)).toBe(PLAZA);
    // And back into its own quarter: fine.
    g.command(1, { action: { kind: "walk", to: spot } });
    steps(g, 60);
    expect(m.pos).toEqual(spot);
  });

  it("a mask keeps to its quarter, and its gaze sends a gatherer home and eats rival wisps", () => {
    const g = start(), spot = open(g, 100, 24);
    const m = mask(g, 1, spot.x, spot.y);
    // Ordered across the light, it gets as near as its quarter lets it and no farther.
    g.command(1, { action: { kind: "walk", to: pt(160, 100) } });
    steps(g, 120);
    expect(g.canLand(m.pos)).toBe(true);
    expect(m.hv!.quarter).toBe(0);
    expect(m.pos.y).toBeLessThan(100);
    // Back in the open: a rival and a rival wisp three tiles east, in plain view.
    m.pos = m.prev = spot;
    g.command(1, { action: { kind: "idle" } });
    g.step();
    const rival = set(g, 5, spot.x + 3, spot.y);
    const home = g.shrine.starts[1]![0]!;
    const w = g.wisps.find((q) => q.guild === 1)!;
    w.pos = w.prev = pt(spot.x + 2, spot.y + 1);
    m.hv!.face = 0;
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    steps(g, HARVEST.gazeCharge);
    // Still charging: a step out of the way is all it takes.
    expect(rival.pos).toEqual(pt(spot.x + 3, spot.y));
    g.step();
    expect(cheb(rival.pos, home)).toBeLessThanOrEqual(3);
    expect(cheb(w.pos, pt(spot.x + 2, spot.y + 1))).toBeGreaterThan(0);
    steps(g, HARVEST.gazeHold + 1);
    // A mask's own staff does nothing.
    g.command(1, { action: { kind: "staff", wisp: g.wisps.findIndex((q) => q.guild === 0) } });
    g.step();
    expect(m.beam).toBeNull();
  });

  it("an order given on the tick a gaze sends you home is dropped: you stand at home, and don't set off back across the map", () => {
    const g = start(), spot = open(g, 100, 24);
    mask(g, 1, spot.x, spot.y).hv!.face = 0;
    const rival = set(g, 5, spot.x + 3, spot.y), home = g.shrine.starts[1]![0]!;
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    steps(g, HARVEST.gazeCharge);
    expect(rival.pos).toEqual(pt(spot.x + 3, spot.y));
    // On the tick it goes off, the rival orders a step that keeps them in the gaze.
    for (let k = 0; k < 1 && cheb(rival.pos, home) > 3; k++) {
      g.command(5, { action: { kind: "walk", to: pt(spot.x + 3, spot.y) } });
      g.step();
    }
    expect(cheb(rival.pos, home)).toBeLessThanOrEqual(3);
    expect(rival.action.kind).toBe("idle");
    g.step();
    expect(cheb(rival.pos, home)).toBeLessThanOrEqual(3);
  });

  it("the standard mask's gaze has the run 4 eye's numbers, the ones the Evil Eye has, but two ticks quicker to charge, longer and wider, and its jump goes as far", () => {
    // (Ladi cut every mask's charge but the needle's by a tick on 20 December. On 21 December, so masks catch more
    // easily, the Leaper's charge lost another tick, and its gaze went 2 tiles further and 10 degrees wider each side.)
    expect([HARVEST.gazeCharge + 2, HARVEST.gazeLen - 2, HARVEST.gazeCone * 2 - 20, HARVEST.gazeTurn, HARVEST.gazeAim, HARVEST.gazeTrack, HARVEST.gazeHold, HARVEST.gazeSweep]).toEqual([
      POWER.eyeWarn, POWER.eyeSight, deg(POWER.eyeCone), deg(POWER.eyeTurn), deg(POWER.eyeAim), deg(POWER.eyeTrack), POWER.eyeHold, deg(POWER.eyeSweep),
    ]);
    // Gathered for 3 ticks, and no wait before the next.
    expect([HARVEST.jump, HARVEST.jumpCharge, HARVEST.jumpEvery]).toEqual([POWER.eyeJump, 3, 0]);
  });

  it("a mask's gaze turns to face its aim, charges, then is on for six ticks, and catches whatever is in its wide cone on any of them", () => {
    const g = start(), spot = clear(g, 10);
    const m = mask(g, 1, spot.x, spot.y), h = m.hv!, home = g.shrine.starts[1]![0]!;
    // It faces south and is aimed east: a quarter turn, at 45 degrees a tick.
    h.face = Math.PI / 2;
    const rival = set(g, 5, spot.x + 3, spot.y);
    // Rival wisps at the end of its reach and a tile past it, and a second rival 56 degrees off to the side: outside its 45.
    const ws = g.wisps.filter((q) => q.guild === 1).slice(0, 2);
    const at = [pt(spot.x + HARVEST.gazeLen, spot.y), pt(spot.x + HARVEST.gazeLen + 1, spot.y)];
    ws.forEach((w, i) => (w.pos = w.prev = at[i]!));
    const side = set(g, 6, spot.x + 2, spot.y + 3);
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    g.step();
    expect(deg(h.face)).toBe(45);
    expect(h.charge!.at).toBeNull();
    expect(view(g, 1).charge).toBe(HARVEST.gazeCharge);
    g.step();
    expect(deg(h.face)).toBe(0);
    expect(h.charge!.at).toBe(g.tick + HARVEST.gazeCharge);
    // The eye charges: nothing yet, for the rest of its ticks. A step out of the way is all it takes.
    steps(g, HARVEST.gazeCharge - 1);
    expect(gazing(g)).toBe(false);
    expect(view(g, 1).charge).toBe(1);
    expect(rival.pos).toEqual(pt(spot.x + 3, spot.y));
    g.step();
    expect(gazing(g)).toBe(true);
    expect(view(g, 1).gazed).toBe(true);
    expect(cheb(rival.pos, home)).toBeLessThanOrEqual(3);
    expect(ws.map((w, i) => samePt(w.pos, at[i]!))).toEqual([false, true]);
    expect(side.pos).toEqual(pt(spot.x + 2, spot.y + 3));
    // It holds: someone who steps into it on a later tick is caught too. Two tiles down in four across is inside the 45 degrees.
    steps(g, 2);
    expect(side.pos).toEqual(pt(spot.x + 2, spot.y + 3));
    set(g, 6, spot.x + 4, spot.y + 2);
    g.step();
    expect(cheb(side.pos, home)).toBeLessThanOrEqual(3);
    // On for six ticks in all, and then it is over: the same spot is safe.
    steps(g, 2);
    expect(gazing(g)).toBe(true);
    g.step();
    expect(gazing(g)).toBe(false);
    expect(h.charge).toBeNull();
    set(g, 6, spot.x + 2, spot.y);
    steps(g, 3);
    expect(side.pos).toEqual(pt(spot.x + 2, spot.y));
  });

  it("a gaze order while it gazes steers the gaze and doesn't begin it again: 8 degrees a tick while it charges, 15 once it is on", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y), h = m.hv!, home = g.shrine.starts[1]![0]!;
    h.face = 0;
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    g.step();
    const at = h.charge!.at!;
    expect(at).toBe(g.tick + HARVEST.gazeCharge);
    // Aimed again, due south, where a rival stands: the eye follows slowly, and the count goes on.
    const rival = set(g, 5, spot.x, spot.y + 3);
    g.command(1, { hv: { k: "gaze", x: spot.x, y: spot.y + 5 } });
    g.step();
    expect(deg(h.face)).toBe(8);
    expect(h.charge!.at).toBe(at);
    steps(g, HARVEST.gazeCharge - 2);
    expect(deg(h.face)).toBe(8 * (HARVEST.gazeCharge - 1));
    // On: it sweeps faster. At 31 degrees the rival, 59 off, is still out of it, and at 46, 44 off, they are in it.
    g.step();
    expect(g.tick).toBe(at);
    expect(deg(h.face)).toBe(8 * (HARVEST.gazeCharge - 1) + 15);
    expect(gazing(g)).toBe(true);
    expect(rival.pos).toEqual(pt(spot.x, spot.y + 3));
    g.step();
    expect(cheb(rival.pos, home)).toBeLessThanOrEqual(3);
    // It comes round to its aim and stops there.
    steps(g, 3);
    expect(deg(h.face)).toBe(90);
  });

  it("a walk order calls a gaze off, and what stood in its way is safe", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y), h = m.hv!;
    h.face = 0;
    const rival = set(g, 5, spot.x + 3, spot.y);
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    steps(g, HARVEST.gazeCharge - 1);
    g.command(1, { action: { kind: "walk", to: pt(spot.x - 2, spot.y) } });
    g.step();
    expect(h.charge).toBeNull();
    steps(g, HARVEST.gazeHold + 3);
    expect(rival.pos).toEqual(pt(spot.x + 3, spot.y));
    expect(m.pos).toEqual(pt(spot.x - 2, spot.y));
  });

  it("a stop order (S, or the gaze's own button while it is under way) calls a gaze off too, and the mask stands where it is", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y), h = m.hv!;
    h.face = 0;
    const rival = set(g, 5, spot.x + 3, spot.y);
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    steps(g, HARVEST.gazeCharge - 1);
    g.command(1, { action: { kind: "idle" } });
    g.step();
    expect(h.charge).toBeNull();
    steps(g, HARVEST.gazeHold + 3);
    expect(rival.pos).toEqual(pt(spot.x + 3, spot.y));
    expect(m.pos).toEqual(spot);
  });

  it("a mask jumps: three ticks gathering, up to ten tiles, and again as soon as it likes", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y), h = m.hv!;
    h.face = (3 * Math.PI) / 4;
    // Six tiles east: it gathers for three ticks, turning to face the spot, and then it is there.
    g.command(1, { hv: { k: "jump", x: spot.x + 6, y: spot.y } });
    g.step();
    expect(view(g, 1).jump).toBe(HARVEST.jumpCharge);
    steps(g, HARVEST.jumpCharge - 2);
    expect(deg(h.face)).toBe(45);
    g.step();
    expect(m.pos).toEqual(spot);
    expect(view(g, 1).jump).toBe(1);
    expect(Math.abs(deg(h.face))).toBe(0);
    g.step();
    expect(m.pos).toEqual(pt(spot.x + 6, spot.y));
    expect(m.prev).toEqual(spot);
    expect(deg(h.face)).toBe(0);
    expect(view(g, 1).jump).toBeUndefined();
    expect(view(g, 1).leapt).toBe(true);
    // (Ladi, 21 Dec: no wait between leaps.)
    expect(HARVEST.jumpEvery).toBe(0);
    expect(view(g, 1).jumpIn).toBeUndefined();
    set(g, 5, spot.x + 3, spot.y + 2);
    g.step();
    expect(view(g, 5, 1).role).toBe("mask");
    expect(view(g, 1).leapt).toBeUndefined();
    // It can go again straight away. A spot farther than ten tiles: ten tiles toward it.
    g.command(1, { hv: { k: "jump", x: m.pos.x - 30, y: m.pos.y } });
    steps(g, HARVEST.jumpCharge + 1);
    expect(m.pos).toEqual(pt(spot.x - 4, spot.y));
    // A walk order while it gathers calls the jump off.
    g.command(1, { hv: { k: "jump", x: spot.x + 4, y: spot.y } });
    steps(g, 2);
    expect(h.jump).not.toBeNull();
    g.command(1, { action: { kind: "walk", to: pt(spot.x - 5, spot.y) } });
    steps(g, 3);
    expect(m.pos).toEqual(pt(spot.x - 5, spot.y));
  });

  it("a jump keeps the mask in its quarter: aimed across the light, it comes down on its own side", () => {
    const g = start(), plan = g.shrine.gimmicks.harvest!, c = g.board.center;
    const q = (p: Pt) => quarterOf(plan, p.x - c.x, p.y - c.y);
    const m = mask(g, 1, clear(g, 8).x, clear(g, 8).y), h = m.hv!;
    // A spot in the top quarter, five tiles from the band that runs to the north-east home.
    // (Out past the plaza, where the band between the quarters runs.)
    const from = [...Array(60).keys()].map((k) => pt(c.x + k, c.y - k - 7)).find((p) => g.canLand(p) && q(p) === 0 && Math.hypot(p.x - c.x, p.y - c.y) > HARVEST.plaza + HARVEST.plazaFade + 4)!;
    m.pos = m.prev = from;
    const over = pt(from.x + 9, from.y + 9);
    expect(q(over)).not.toBe(0);
    g.command(1, { hv: { k: "jump", x: over.x, y: over.y } });
    steps(g, HARVEST.jumpCharge + 1);
    expect(h.jumped).toBe(g.tick);
    expect(q(m.pos)).toBe(0);
    expect(g.canLand(m.pos)).toBe(true);
    expect(m.pos.x).toBeGreaterThan(from.x);
    expect(Math.hypot(m.pos.x - from.x, m.pos.y - from.y)).toBeLessThanOrEqual(HARVEST.jump + 0.5);
    expect(g.maskLanding(from, over, 0)).toEqual(m.pos);
  });

  it("a jump marks where it will come down for whoever can see that ground, shows its clock to whoever sees the mask, and starts again on a new aim", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y), h = m.hv!;
    // Nothing of the rivals' lights the ground here but themselves.
    for (const w of g.wisps) if (w.guild === 1) w.pos = w.prev = pt(4, 4);
    const marks = (id: number) => g.snapshotFor(id).harvest!.marks;
    const land = pt(spot.x + 6, spot.y);
    // One rival stands where they can see the landing but not the mask, the other where they can see neither.
    set(g, 5, spot.x + 8, spot.y + 4);
    set(g, 6, spot.x - 6, spot.y - 5);
    expect(g.harvestSeesPlayer(who(g, 5), m)).toBe(false);
    expect(g.harvestSees(who(g, 5), land)).toBe(true);
    expect(g.harvestSees(who(g, 6), land)).toBe(false);
    expect(marks(1)).toEqual([]);
    g.command(1, { hv: { k: "jump", x: land.x, y: land.y } });
    g.step();
    // From the first tick of the gathering, the landing is marked, with the ticks left. The mask is always shown its own.
    const mark = { x: land.x, y: land.y, left: HARVEST.jumpCharge, jump: true };
    expect(marks(1)).toEqual([mark]);
    expect(marks(5)).toEqual([mark]);
    expect(marks(6)).toEqual([]);
    // Nobody is sent whose mark it is.
    expect(marks(5).every((k) => !("by" in k))).toBe(true);
    g.step();
    expect(marks(5)).toEqual([{ ...mark, left: HARVEST.jumpCharge - 1 }]);
    // A rival who sees the mask is sent its clock, for the meter over it.
    set(g, 6, spot.x + 2, spot.y + 3);
    expect(view(g, 6, 1).jump).toBe(HARVEST.jumpCharge - 1);
    // A new aim: the mark moves there and the gathering starts again from the top.
    const other = pt(spot.x, spot.y + 6);
    g.command(1, { hv: { k: "jump", x: other.x, y: other.y } });
    g.step();
    expect(marks(1)).toEqual([{ x: other.x, y: other.y, left: HARVEST.jumpCharge, jump: true }]);
    expect(view(g, 1).jump).toBe(HARVEST.jumpCharge);
    // The same aim again changes nothing: the clock runs on.
    g.command(1, { hv: { k: "jump", x: other.x, y: other.y } });
    g.step();
    expect(view(g, 1).jump).toBe(HARVEST.jumpCharge - 1);
    steps(g, HARVEST.jumpCharge - 2);
    expect(m.pos).toEqual(spot);
    expect(marks(1)).toEqual([{ x: other.x, y: other.y, left: 1, jump: true }]);
    g.step();
    // It is there, and the mark is gone.
    expect(m.pos).toEqual(other);
    expect(h.jump).toBeNull();
    expect(marks(1)).toEqual([]);
    // A spot it can't come down on is marked where it will really land: ten tiles toward it.
    while (view(g, 1).jumpIn !== undefined) g.step();
    g.command(1, { hv: { k: "jump", x: other.x, y: other.y - 30 } });
    g.step();
    const real = g.maskLanding(other, pt(other.x, other.y - 30), h.quarter)!;
    expect(Math.hypot(real.x - other.x, real.y - other.y)).toBeLessThanOrEqual(HARVEST.jump + 0.5);
    expect(marks(1)).toEqual([{ x: real.x, y: real.y, left: HARVEST.jumpCharge, jump: true }]);
    // Called off by a walk, the mark goes with it.
    g.command(1, { action: { kind: "walk", to: pt(other.x + 1, other.y) } });
    g.step();
    expect(marks(1)).toEqual([]);
  });

  it("a mask eats a still rival wisp it stands by in four ticks, and takes the mask off in five", () => {
    const g = start(), spot = open(g, 100, 24);
    const m = mask(g, 1, spot.x, spot.y);
    const i = g.wisps.findIndex((q) => q.guild === 1), w = g.wisps[i]!;
    w.pos = w.prev = pt(spot.x + 3, spot.y);
    g.command(1, { hv: { k: "eat", wisp: i } });
    while (cheb(m.pos, w.pos) > 1) g.step();
    // The count starts on its first whole tick beside the wisp.
    steps(g, HARVEST.eat);
    expect(w.pos).toEqual(pt(spot.x + 3, spot.y));
    steps(g, 2);
    expect(w.pos).not.toEqual(pt(spot.x + 3, spot.y));
    const at = m.pos;
    g.command(1, { hv: { k: "unmask" } });
    steps(g, HARVEST.back);
    expect(m.hv!.role).toBe("mask");
    steps(g, 2);
    expect(m.hv!.role).toBe("gatherer");
    expect(m.pos).toEqual(at);
  });

  it("a mask can't pick up a power-up or use one it carries, and nobody away through the arch takes one where they stood", () => {
    const g = new Game(shrineFor("dark-harvest", 2), roster, 3, 2, { harvest: true, powerups: true, roundTicks: 5000 }), spot = open(g, 100, 24);
    const lying = (x: number, y: number) => g.tokens.some((t) => t.x === x && t.y === y);
    const drop = (x: number, y: number) => g.tokens.push({ id: 9000 + g.tokens.length, kind: "solar", x, y, until: g.tick + 2000 });
    // A lamplighter carrying a Tide takes a mask. They are away through the arch first: a power-up where they stood stays there.
    const m = who(g, 1), arch = g.arches[m.guild]!;
    m.items = [{ kind: "tide", until: g.tick + 4000 }];
    m.pos = m.prev = arch;
    g.command(1, { hv: { k: "arch" } });
    g.step();
    expect(m.hv!.role).toBe("choosing");
    drop(m.pos.x, m.pos.y);
    g.step();
    expect(lying(m.pos.x, m.pos.y)).toBe(true);
    mask(g, 1, spot.x, spot.y);
    expect(m.hv!.role).toBe("mask");
    // Using what it carries does nothing, and it is still in hand.
    g.command(1, { use: { at: pt(m.pos.x + 2, m.pos.y) } });
    g.step();
    expect(g.waves).toHaveLength(0);
    expect(m.items[0]?.kind).toBe("tide");
    // It walks over one and leaves it lying, though it has a hand free.
    m.items = [null];
    drop(spot.x + 1, spot.y);
    g.command(1, { action: { kind: "walk", to: pt(spot.x + 2, spot.y) } });
    steps(g, 4);
    expect(m.pos).toEqual(pt(spot.x + 2, spot.y));
    expect(lying(spot.x + 1, spot.y)).toBe(true);
    expect(m.items.every((it) => !it)).toBe(true);
    // A lamplighter who steps there takes it.
    const d = set(g, 5, spot.x, spot.y);
    d.items = [null];
    g.command(5, { action: { kind: "walk", to: pt(spot.x + 1, spot.y) } });
    steps(g, 3);
    expect(lying(spot.x + 1, spot.y)).toBe(false);
    expect(d.items[0]?.kind).toBe("solar");
    // With the mask off again, what the first one carried works as it did.
    m.items = [{ kind: "tide", until: g.tick + 4000 }];
    g.command(1, { hv: { k: "unmask" } });
    steps(g, HARVEST.back + 2);
    expect(m.hv!.role).toBe("gatherer");
    g.command(1, { use: { at: pt(m.pos.x + 1, m.pos.y) } });
    g.step();
    expect(g.waves).toHaveLength(1);
    expect(m.items[0] ?? null).toBeNull();
  });

  it("inside the arch to pick a mask, a lamplighter is off the field: nobody sees them and nothing out there reaches them", () => {
    const g = new Game(shrineFor("dark-harvest", 2), roster, 3, 2, { harvest: true, roundTicks: 5000 }), spot = clear(g, 4);
    const p = who(g, 5), arch = g.arches[p.guild]!;
    p.pos = p.prev = arch;
    g.command(5, { hv: { k: "tent" } });
    g.step();
    expect(p.hv!.role).toBe("picking");
    expect(p.pos).toEqual(arch);
    // They see themselves there, with the time they have. Nobody else does: not a rival, not their own guild.
    const mine = g.snapshotFor(5).players.find((q) => q.id === 5)!;
    expect(mine.hv!.role).toBe("picking");
    expect(mine.hv!.left).toBe(HARVEST.pick);
    expect(g.snapshotFor(1).players.some((q) => q.id === 5)).toBe(false);
    expect(g.snapshotFor(6).players.some((q) => q.id === 5)).toBe(false);
    expect(g.harvestSeesPlayer(who(g, 6), p)).toBe(false);
    // In there they have no feet and no staff: an order to walk or to kindle does nothing.
    const own = g.wisps.find((w) => w.guild === 1 && !w.golden)!;
    own.pos = own.prev = pt(arch.x + 1, arch.y);
    g.command(5, { action: { kind: "walk", to: pt(arch.x + 4, arch.y) } });
    g.step();
    g.command(5, { hv: { k: "burn" } });
    g.step();
    expect(p.pos).toEqual(arch);
    expect(p.hv!.defUntil).toBe(0);
    expect(g.wisps).toContain(own);
    expect(g.snapshotFor(5).players.find((q) => q.id === 5)!.hv!.left).toBe(HARVEST.pick - 2);

    // What would reach a lamplighter standing in the open. They are set down in front of a rival's gaze, a guild-mate beside
    // them, to show the gaze does land there: the guild-mate goes home, and the one inside the arch is not touched.
    const m = mask(g, 1, spot.x, spot.y);
    const home = g.shrine.starts[1]![0]!;
    p.pos = p.prev = pt(spot.x + 3, spot.y);
    const mate = set(g, 6, spot.x + 3, spot.y + 1);
    p.hv!.since = g.tick;
    m.hv!.face = 0;
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    steps(g, HARVEST.gazeCharge + 1);
    expect(m.hv!.gazed).toBe(g.tick);
    expect(cheb(mate.pos, home)).toBeLessThanOrEqual(3);
    expect(p.pos).toEqual(pt(spot.x + 3, spot.y));
    expect(p.hv!.role).toBe("picking");
    expect(p.hurtAt).toBe(-99);
    steps(g, HARVEST.gazeHold + 1);
    expect(p.pos).toEqual(pt(spot.x + 3, spot.y));

    // A fist's grab takes whoever it touches. It touches them and takes nobody; the guild-mate, back beside them, it takes.
    const f = mask(g, 2, spot.x + 2, spot.y, "fist");
    f.hv!.face = 0;
    p.hv!.since = g.tick;
    steps(g, 3);
    expect(f.hv!.grabbed).toBe(-99);
    expect(p.pos).toEqual(pt(spot.x + 3, spot.y));
    set(g, 6, spot.x + 3, spot.y + 1);
    g.step();
    expect(f.hv!.grabbed).toBe(g.tick);
    expect(cheb(mate.pos, home)).toBeLessThanOrEqual(3);
    expect(p.pos).toEqual(pt(spot.x + 3, spot.y));
    expect(p.hv!.role).toBe("picking");
  });

  it("an Evil Eye's gaze passes over whoever is inside the arch, and takes the lamplighter beside them", () => {
    // With power-ups on: the offspring an Evil Eye leaves only moves in a round that has them.
    const g = new Game(shrineFor("dark-harvest", 2), roster, 3, 2, { harvest: true, powerups: true, roundTicks: 5000 }), spot = clear(g, 4);
    for (const q of g.players) q.pos = q.prev = pt(100, 170);
    const p = who(g, 5), arch = g.arches[p.guild]!;
    p.pos = p.prev = arch;
    g.command(5, { hv: { k: "tent" } });
    g.step();
    expect(p.hv!.role).toBe("picking");
    // Set down three tiles in front of an offspring that is awake and looking their way, with nobody else about.
    p.pos = p.prev = pt(spot.x + 3, spot.y);
    g.eyes.push({ id: 0, guild: 0, pos: spot, prev: spot, wakeAt: 0, until: 1e9, warn: null, warnUntil: 0, nextJump: 1e9, face: 0 } as never);
    const e = g.eyes[0]!, was = g.scores[1]!;
    for (let i = 0; i < POWER.eyeWarn + POWER.eyeHold + 4; i++) {
      p.hv!.since = g.tick;
      g.step();
      // It never so much as turns to them.
      expect(e.warn).toBeNull();
    }
    expect(p.hurtAt).toBe(-99);
    expect(g.scores[1]).toBe(was);
    expect(p.hv!.role).toBe("picking");
    // A lamplighter who walks up beside them is what it sees. Its gaze takes that one, and still not the one inside.
    const mate = set(g, 6, spot.x + 3, spot.y + 1);
    e.pos = e.prev = spot;
    for (let i = 0; i < POWER.eyeWarn + POWER.eyeHold + 4 && mate.hurtAt === -99; i++) {
      p.hv!.since = g.tick;
      mate.pos = mate.prev = pt(spot.x + 3, spot.y + 1);
      e.pos = e.prev = spot;
      g.step();
    }
    expect(mate.hurtAt).toBe(g.tick);
    expect(mate.hurtBy).toBe("eye");
    expect(p.hurtAt).toBe(-99);
  });

  it("a lamplighter can step back out of the arch without a mask, and is put out when the time is up: either way it is shut to them for a moment", () => {
    const g = start();
    const p = who(g, 1), arch = g.arches[p.guild]!;
    const enter = () => {
      p.pos = p.prev = arch;
      g.command(1, { hv: { k: "tent" } });
      g.step();
    };
    // They come to it with a wisp on their staff. That is dropped at the curtain, with whatever else they were about.
    const w = g.wisps.find((q) => q.guild === 0 && !q.golden)!;
    w.pos = w.prev = pt(arch.x + 3, arch.y);
    p.pos = p.prev = arch;
    g.command(1, { action: { kind: "staff", wisp: w.id } });
    g.step();
    expect(p.beam).not.toBeNull();
    enter();
    expect(p.hv!.role).toBe("picking");
    expect(p.beam).toBeNull();
    expect(p.action.kind).toBe("idle");
    // The wisp glides on a tile or two as any wisp let go does, and lies there: nobody is pulling it from inside.
    steps(g, 3);
    const lay = w.pos;
    expect(lay.x).toBeGreaterThanOrEqual(arch.x + 1);
    expect(w.holder).toBeNull();
    // An order given in there is dropped, not kept for later: they don't set off on it when they come out.
    g.command(1, { action: { kind: "walk", to: pt(arch.x + 5, arch.y) } });
    g.step();
    // Out again by choice: a lamplighter where they stood, and the arch shut to them for a few ticks.
    g.command(1, { hv: { k: "leave" } });
    g.step();
    expect(p.hv!.role).toBe("gatherer");
    expect(p.hv!.lock).toBe(g.tick + HARVEST.pickShut);
    steps(g, 2);
    expect(p.pos).toEqual(arch);
    expect(p.beam).toBeNull();
    expect(w.pos).toEqual(lay);
    steps(g, HARVEST.pickShut);
    enter();
    expect(p.hv!.role).toBe("picking");
    g.command(1, { hv: { k: "leave" } });
    g.step();
    expect(p.hv!.role).toBe("gatherer");
    expect(p.pos).toEqual(arch);
    expect(p.hv!.lock).toBe(g.tick + HARVEST.pickShut);
    expect(g.snapshotFor(1).players.find((q) => q.id === 1)!.hv!.lock).toBe(HARVEST.pickShut);
    // Shut means shut, to stepping in and to taking a mask straight off.
    enter();
    expect(p.hv!.role).toBe("gatherer");
    g.command(1, { hv: { k: "arch", kind: "fist" } });
    g.step();
    expect(p.hv!.role).toBe("gatherer");
    steps(g, HARVEST.pickShut - 2);
    enter();
    expect(p.hv!.role).toBe("picking");
    // Nothing chosen by the time it runs out: put out the same way, a lamplighter still.
    steps(g, HARVEST.pick - 1);
    expect(p.hv!.role).toBe("picking");
    expect(g.snapshotFor(1).players.find((q) => q.id === 1)!.hv!.left).toBe(1);
    g.step();
    expect(p.hv!.role).toBe("gatherer");
    expect(p.pos).toEqual(arch);
    expect(p.hv!.lock).toBe(g.tick + HARVEST.pickShut);
    // A mask picked inside is a mask taken: on to the quarter and the landing, and no way back from there.
    steps(g, HARVEST.pickShut);
    enter();
    g.command(1, { hv: { k: "arch", kind: "needle" } });
    g.step();
    expect(p.hv!.role).toBe("choosing");
    expect(p.hv!.kind).toBe("needle");
    expect(p.hv!.quarter).toBe(-1);
    expect(g.snapshotFor(1).players.find((q) => q.id === 1)!.hv!.left).toBe(HARVEST.choose);
    g.command(1, { hv: { k: "leave" } });
    g.step();
    expect(p.hv!.role).toBe("choosing");
    const spot = open(g, 100, 24);
    g.command(1, { hv: { k: "quarter", q: 0 } });
    g.step();
    g.command(1, { hv: { k: "land", x: spot.x, y: spot.y } });
    g.step();
    expect(p.hv!.role).toBe("landing");
    steps(g, HARVEST.warn);
    expect(p.hv!.role).toBe("mask");
    expect(p.hv!.kind).toBe("needle");
    expect(p.pos).toEqual(spot);
  });

  it("whoever is inside the arch picking counts toward the guild's three masks, and a lamplighter is told when the arch is full", () => {
    const g = start(), spot = open(g, 100, 24);
    const full = (id: number, as = id) => g.snapshotFor(as).players.find((q) => q.id === id)?.hv?.full;
    mask(g, 2, spot.x, spot.y);
    mask(g, 3, spot.x + 2, spot.y);
    const p = who(g, 1), d = who(g, 4), arch = g.arches[p.guild]!;
    p.pos = p.prev = d.pos = d.prev = arch;
    expect(full(1)).toBeUndefined();
    g.command(1, { hv: { k: "tent" } });
    g.step();
    expect(p.hv!.role).toBe("picking");
    // Two masks out and one being picked: the arch is full to the fourth, by either way in.
    expect(full(4)).toBe(true);
    g.command(4, { hv: { k: "tent" } });
    g.step();
    expect(d.hv!.role).toBe("gatherer");
    g.command(4, { hv: { k: "arch" } });
    g.step();
    expect(d.hv!.role).toBe("gatherer");
    // That is for their own eyes. A rival who sees them standing there isn't told how many masks the guild has out.
    set(g, 5, arch.x + 2, arch.y);
    expect(g.snapshotFor(5).players.some((q) => q.id === 4)).toBe(true);
    expect(full(4, 5)).toBeUndefined();
    // The one inside steps out without a mask: there is room again.
    g.command(1, { hv: { k: "leave" } });
    g.step();
    expect(full(4)).toBeUndefined();
    g.command(4, { hv: { k: "tent" } });
    g.step();
    expect(d.hv!.role).toBe("picking");
    // And with a mask picked the third place is taken: the first is back to being told it is full.
    g.command(4, { hv: { k: "arch", kind: "cage" } });
    g.step();
    expect(d.hv!.role).toBe("choosing");
    expect(full(1)).toBe(true);
  });

  it("Kindle with no wisp named takes the closest wisp of your own within three tiles, and does nothing when there is none", () => {
    // Six wisps a guild, so there are some to choose between.
    const g = new Game(shrineFor("dark-harvest", 2), roster, 3, 6, { harvest: true, roundTicks: 5000 }), spot = open(g, 100, 24);
    const d = set(g, 5, spot.x, spot.y);
    const own = g.wisps.filter((q) => q.guild === 1 && !q.golden);
    expect(own.length).toBeGreaterThanOrEqual(4);
    const [near, edge, out, gold] = own as [Wisp, Wisp, Wisp, Wisp];
    const rival = g.wisps.find((q) => q.guild === 0 && !q.golden)!;
    const lay = (w: Wisp, x: number, y: number) => (w.pos = w.prev = pt(x, y));
    lay(edge, spot.x + 3, spot.y + 3);
    lay(near, spot.x + 2, spot.y);
    lay(out, spot.x - 4, spot.y);
    // Closer than either, and not theirs to kindle: a rival's wisp, and a golden one.
    lay(rival, spot.x, spot.y + 1);
    lay(gold, spot.x + 1, spot.y);
    gold.golden = true;
    // Nothing else of theirs is anywhere near.
    expect(own.filter((q) => ![near, edge, out, gold].includes(q) && cheb(q.pos, d.pos) <= HARVEST.burnReach + 2)).toEqual([]);
    const here = (w: Wisp) => `${w.pos.x},${w.pos.y}`;
    const before = [edge, out, rival, gold].map(here);
    g.command(5, { hv: { k: "burn" } });
    g.step();
    // The one two tiles off went, and only that one.
    expect(cheb(near.pos, d.pos)).toBeGreaterThan(HARVEST.burnReach);
    expect([edge, out, rival, gold].map(here)).toEqual(before);
    expect(d.hv!.defUntil - g.tick).toBe(HARVEST.defFor);
    expect(d.hv!.flames).toBe(HARVEST.flames);
    // Again: the next closest, at the very edge of reach, for more time.
    g.command(5, { hv: { k: "burn" } });
    g.step();
    expect(cheb(edge.pos, d.pos)).toBeGreaterThan(HARVEST.burnReach);
    expect([out, rival, gold].map(here)).toEqual(before.slice(1));
    expect(d.hv!.defUntil - g.tick).toBe(2 * HARVEST.defFor - 1);
    // And with none of their own left in reach, a press does nothing.
    g.command(5, { hv: { k: "burn" } });
    g.step();
    expect([out, rival, gold].map(here)).toEqual(before.slice(1));
    expect(d.hv!.defUntil - g.tick).toBe(2 * HARVEST.defFor - 2);
    // A wisp named still goes, whichever is closer.
    lay(near, spot.x + 1, spot.y + 1);
    lay(edge, spot.x + 3, spot.y - 3);
    g.command(5, { hv: { k: "burn", wisp: g.wisps.indexOf(edge) } });
    g.step();
    expect(here(near)).toBe(`${spot.x + 1},${spot.y + 1}`);
    expect(cheb(edge.pos, d.pos)).toBeGreaterThan(HARVEST.burnReach);
  });

  it("burning a wisp of your own makes a defender, who loses a flame to a gaze and puts a mask out from behind", () => {
    const g = start(), spot = open(g, 100, 24);
    const m = mask(g, 1, spot.x, spot.y);
    const d = set(g, 5, spot.x + 3, spot.y);
    const i = g.wisps.findIndex((q) => q.guild === 1), w = g.wisps[i]!;
    w.pos = w.prev = pt(spot.x + 3, spot.y + 2);
    // From more than three tiles off, nothing burns.
    d.pos = d.prev = pt(spot.x + 3, spot.y + 2 + HARVEST.burnReach + 1);
    g.command(5, { hv: { k: "burn", wisp: i } });
    g.step();
    expect(d.hv!.defUntil).toBeLessThanOrEqual(g.tick);
    d.pos = d.prev = pt(spot.x + 3, spot.y);
    g.command(5, { hv: { k: "burn", wisp: i } });
    g.step();
    expect(d.hv!.defUntil - g.tick).toBe(HARVEST.defFor);
    expect(d.hv!.flames).toBe(3);
    expect(w.pos).not.toEqual(pt(spot.x + 3, spot.y + 2));
    // A gaze costs a flame, not the walk home: one flame, though it holds them for all six of its ticks.
    m.hv!.face = 0;
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    steps(g, HARVEST.gazeCharge + 1);
    expect(d.pos).toEqual(pt(spot.x + 3, spot.y));
    expect(d.hv!.flames).toBe(2);
    // From in front, the strike does nothing. The mask still faces east.
    g.command(5, { hv: { k: "strike", id: 1 } });
    steps(g, HARVEST.gazeHold);
    expect(m.hv!.role).toBe("mask");
    expect(m.hv!.charge).toBeNull();
    expect(d.hv!.flames).toBe(2);
    // The next gaze takes the next flame, and the one after it sends them home.
    for (const flames of [1, 0]) {
      g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
      steps(g, HARVEST.gazeCharge + 1);
      expect(d.hv!.flames).toBe(flames);
      steps(g, HARVEST.gazeHold);
    }
    expect(cheb(d.pos, g.shrine.starts[1]![0]!)).toBeLessThanOrEqual(3);
    expect(d.hv!.defUntil).toBe(0);
    // A defender again, with all three flames.
    w.pos = w.prev = pt(spot.x + 3, spot.y + 2);
    d.pos = d.prev = pt(spot.x + 3, spot.y);
    g.command(5, { hv: { k: "burn", wisp: i } });
    g.step();
    expect(d.hv!.flames).toBe(3);
    // Round behind it, it goes out; it is home again after the wait, and the arch is shut to it.
    d.pos = d.prev = pt(spot.x - 1, spot.y);
    g.command(5, { hv: { k: "strike", id: 1 } });
    g.step();
    expect(m.hv!.role).toBe("down");
    // It is seen to fall, for two ticks; then it is gone.
    expect(g.snapshotFor(5).players.some((q) => q.id === 1)).toBe(true);
    steps(g, 2);
    expect(g.snapshotFor(5).players.some((q) => q.id === 1)).toBe(false);
    steps(g, HARVEST.down - 1);
    expect(m.hv!.role).toBe("gatherer");
    expect(cheb(m.pos, g.shrine.starts[0]![0]!)).toBeLessThanOrEqual(3);
    m.pos = m.prev = g.arches[0]!;
    g.command(1, { hv: { k: "arch" } });
    g.step();
    expect(m.hv!.role).toBe("gatherer");
    steps(g, HARVEST.lock);
    g.command(1, { hv: { k: "arch" } });
    g.step();
    expect(m.hv!.role).toBe("choosing");
    // And the defender's time runs out.
    steps(g, HARVEST.defFor);
    expect(d.hv!.defUntil).toBe(0);
  });

  // ---- The four masks. The standard is all of the above; these are how the others differ.
  const home1 = (g: Game) => g.shrine.starts[1]![0]!;
  const sentHome = (g: Game, id: number) => cheb(who(g, id).pos, home1(g)) <= 3;
  /** One of guild 1's wisps, set down at (x, y). */
  const rivalWisp = (g: Game, x: number, y: number, skip = 0) => {
    const i = g.wisps.map((w, k) => (w.guild === 1 ? k : -1)).filter((k) => k >= 0)[skip]!, w = g.wisps[i]!;
    w.pos = w.prev = pt(x, y);
    return { i, w };
  };
  /** Player `id` (guild 1) stands at (x, y) and kindles a wisp there: a defender with three flames. */
  const defender = (g: Game, id: number, x: number, y: number) => {
    const d = set(g, id, x, y), { i } = rivalWisp(g, x, y + 1, 1);
    g.command(id, { hv: { k: "burn", wisp: i } });
    g.step();
    expect(d.hv!.flames).toBe(HARVEST.flames);
    return d;
  };

  it("the arch order says which mask is taken: one of four, the standard when it doesn't say, and everyone who sees a mask is told which it is", () => {
    const g = start(), spot = open(g, 100, 24);
    for (const [id, kind] of [[1, "fist"], [2, "needle"], [3, "cage"]] as const) {
      who(g, id).pos = who(g, id).prev = g.arches[0]!;
      g.command(id, { hv: { k: "arch", kind } });
    }
    g.step();
    expect([1, 2, 3].map((id) => [who(g, id).hv!.role, who(g, id).hv!.kind])).toEqual([["choosing", "fist"], ["choosing", "needle"], ["choosing", "cage"]]);
    expect([1, 2, 3].map((id) => view(g, id).kind)).toEqual(["fist", "needle", "cage"]);
    // A gatherer wears none.
    expect(view(g, 4).kind).toBeUndefined();
    // A mask that isn't one of the four is the standard.
    const g2 = start(), p = who(g2, 1);
    p.pos = p.prev = g2.arches[0]!;
    g2.command(1, { hv: { k: "arch", kind: "dragon" as never } });
    g2.step();
    expect([p.hv!.role, p.hv!.kind]).toEqual(["choosing", "standard"]);
    // A rival who sees a mask sees which it is.
    const g3 = start();
    mask(g3, 1, spot.x, spot.y, "needle");
    set(g3, 5, spot.x + 3, spot.y);
    expect(view(g3, 5, 1).kind).toBe("needle");
    expect(MASK_KINDS).toEqual(["standard", "fist", "needle", "cage"]);
  });

  it("the cage goes a tile a tick, the fist three tiles every two, the standard two, and the needle eye three: half as fast again as a runner", () => {
    for (const [kind, run] of [["standard", 2], ["fist", 1.5], ["needle", 3], ["cage", 1]] as const) {
      const g = start(), spot = clear(g, 8);
      const m = mask(g, 1, spot.x, spot.y, kind);
      expect(m.run, kind).toBe(true);
      g.command(1, { action: { kind: "walk", to: pt(spot.x + 7, spot.y) } });
      g.step();
      // (The fist: a tile one tick and two the next.)
      expect([Math.floor(run), Math.ceil(run)], kind).toContain(m.pos.x - spot.x);
      g.step();
      expect(m.pos, kind).toEqual(pt(spot.x + 2 * run, spot.y));
      // At a walk every one of them goes a tile a tick.
      g.command(1, { toggleRun: true });
      g.step();
      expect(m.pos, kind).toEqual(pt(spot.x + 2 * run + 1, spot.y));
      expect(MASK[kind].run).toBe(run);
    }
  });

  it("only the standard jumps, only the fist dashes, and only the standard and the needle eye eat a wisp they stand by: an order a mask has no use for is lost", () => {
    for (const kind of MASK_KINDS) {
      const g = start(), spot = clear(g, 8);
      const m = mask(g, 1, spot.x, spot.y, kind), h = m.hv!;
      // Nobody near: the fist has nothing to grab, the cage nothing to catch.
      g.command(1, { hv: { k: "jump", x: spot.x + 5, y: spot.y } });
      g.step();
      expect(h.jump !== null, `${kind} jump`).toBe(kind === "standard");
      g.command(1, { action: { kind: "idle" } });
      g.step();
      m.pos = m.prev = spot;
      h.jump = null;
      g.command(1, { hv: { k: "dash", x: spot.x + 5, y: spot.y } });
      g.step();
      expect(h.dash !== null, `${kind} dash`).toBe(kind === "fist");
      h.dash = null;
      const { i, w } = rivalWisp(g, spot.x + 1, spot.y);
      g.command(1, { hv: { k: "eat", wisp: i } });
      g.step();
      expect(h.eat !== null, `${kind} eat`).toBe(kind === "standard" || kind === "needle");
      steps(g, HARVEST.eat);
      expect(samePt(w.pos, pt(spot.x + 1, spot.y)), `${kind} ate`).toBe(!(kind === "standard" || kind === "needle"));
    }
  });

  it("the fist's gaze is the same eye, slower: five ticks to charge, and it reaches eight tiles", () => {
    const g = start(), spot = clear(g, 9);
    const m = mask(g, 1, spot.x, spot.y, "fist"), h = m.hv!;
    h.face = 0;
    const rival = set(g, 5, spot.x + 8, spot.y), beyond = set(g, 6, spot.x + 9, spot.y);
    const { w } = rivalWisp(g, spot.x + 7, spot.y + 1);
    g.command(1, { hv: { k: "gaze", x: spot.x + 8, y: spot.y } });
    steps(g, MASK.fist.charge);
    expect(view(g, 1).charge).toBe(1);
    expect(rival.pos).toEqual(pt(spot.x + 8, spot.y));
    g.step();
    expect(sentHome(g, 5)).toBe(true);
    expect(w.pos).not.toEqual(pt(spot.x + 7, spot.y + 1));
    // Nine tiles off is out of it, for as long as it holds.
    steps(g, MASK.fist.hold);
    expect(beyond.pos).toEqual(pt(spot.x + 9, spot.y));
    expect(h.charge).toBeNull();
    expect([MASK.fist.charge, MASK.fist.len, MASK.standard.charge, MASK.standard.len]).toEqual([5, 8, HARVEST.gazeCharge, HARVEST.gazeLen]);
  });

  it("the fist grabs a rival gatherer within a tile of it, in front of it or beside it, and sends them home; not one behind it, and not one two tiles off", () => {
    const g = start(), spot = clear(g, 6);
    const m = mask(g, 1, spot.x, spot.y, "fist"), h = m.hv!;
    h.face = 0;
    // Behind it, straight or on the slant: out of its reach.
    for (const dy of [0, -1, 1]) {
      const r = set(g, 5, spot.x - 1, spot.y + dy);
      g.step();
      expect(r.pos).toEqual(pt(spot.x - 1, spot.y + dy));
      expect(view(g, 1).grabbed).toBeUndefined();
    }
    // Two tiles in front: not yet.
    set(g, 5, spot.x + 2, spot.y);
    g.step();
    expect(sentHome(g, 5)).toBe(false);
    // Beside it: caught, and it has turned to them.
    set(g, 5, spot.x, spot.y - 1);
    g.step();
    expect(sentHome(g, 5)).toBe(true);
    expect(view(g, 1).grabbed).toBe(true);
    expect(deg(h.face)).toBe(-90);
    g.step();
    expect(view(g, 1).grabbed).toBeUndefined();
    // On the move: the step that brings it within a tile of someone has them. (At a walk, a tile a tick.)
    h.face = 0;
    m.run = false;
    set(g, 6, spot.x + 3, spot.y);
    g.command(1, { action: { kind: "walk", to: pt(spot.x + 5, spot.y) } });
    g.step();
    expect([m.pos, sentHome(g, 6)]).toEqual([pt(spot.x + 1, spot.y), false]);
    g.step();
    expect([m.pos, sentHome(g, 6)]).toEqual([pt(spot.x + 2, spot.y), true]);
    // Its own guild, and a rival mask, it leaves alone.
    g.command(1, { action: { kind: "idle" } });
    g.step();
    const at = m.pos;
    h.face = 0;
    set(g, 2, at.x + 1, at.y);
    const other = mask(g, 5, at.x + 1, at.y - 1);
    steps(g, 2);
    expect([m.pos, deg(h.face)]).toEqual([at, 0]);
    expect([other.hv!.role, other.pos]).toEqual(["mask", pt(at.x + 1, at.y - 1)]);
    expect(who(g, 2).pos).toEqual(pt(at.x + 1, at.y));
    expect(view(g, 1).grabbed).toBeUndefined();
  });

  it("a fist's hand is busy while its eye charges and while it takes the mask off: it grabs nobody then", () => {
    const g = start(), spot = clear(g, 6);
    const m = mask(g, 1, spot.x, spot.y, "fist"), h = m.hv!;
    h.face = 0;
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    g.step();
    // Beside it, out of the cone: untouched for as long as the gaze goes on.
    const r = set(g, 5, spot.x, spot.y - 1);
    steps(g, MASK.fist.charge + MASK.fist.hold);
    expect(h.charge).toBeNull();
    expect(r.pos).toEqual(pt(spot.x, spot.y - 1));
    // The gaze over, its hand is free.
    g.step();
    expect(sentHome(g, 5)).toBe(true);
    g.command(1, { hv: { k: "unmask" } });
    g.step();
    set(g, 5, spot.x, spot.y - 1);
    steps(g, HARVEST.back - 1);
    expect(r.pos).toEqual(pt(spot.x, spot.y - 1));
    expect(h.role).toBe("mask");
    g.step();
    expect(h.role).toBe("gatherer");
    expect(r.pos).toEqual(pt(spot.x, spot.y - 1));
  });

  it("a grab costs a defender a flame, throws them two tiles back and calls their strike off; the last flame sends them home; from behind they put the fist out", () => {
    const g = start(), spot = clear(g, 6);
    const m = mask(g, 1, spot.x, spot.y, "fist"), h = m.hv!;
    h.face = 0;
    const d = defender(g, 5, spot.x + 4, spot.y);
    for (const flames of [2, 1]) {
      if (flames === 2) {
        // They are at its front, and order the strike there.
        d.pos = d.prev = pt(spot.x + 1, spot.y);
        g.command(5, { hv: { k: "strike", id: 1 } });
        g.step();
      } else {
        // They order the strike from three tiles off and run in at its front.
        g.command(5, { hv: { k: "strike", id: 1 } });
        g.step();
        expect([d.pos, d.hv!.strike, d.hv!.flames]).toEqual([pt(spot.x + 1, spot.y), 1, 2]);
        g.step();
      }
      expect(d.hv!.flames).toBe(flames);
      expect(d.pos).toEqual(pt(spot.x + 1 + HARVEST.fistFling, spot.y));
      expect(d.hv!.strike).toBeNull();
      expect(view(g, 1).grabbed).toBe(true);
      // Thrown clear, they are out of its reach, and nothing more happens until they come again.
      steps(g, 2);
      expect(d.hv!.flames).toBe(flames);
      expect(d.pos).toEqual(pt(spot.x + 1 + HARVEST.fistFling, spot.y));
    }
    d.pos = d.prev = pt(spot.x + 1, spot.y);
    g.step();
    expect(sentHome(g, 5)).toBe(true);
    expect(d.hv!.defUntil).toBe(0);
    // A defender again, and this time from behind: the fist can't reach them there, and goes out.
    const d2 = defender(g, 6, spot.x - 4, spot.y);
    d2.pos = d2.prev = pt(spot.x - 1, spot.y);
    g.command(6, { hv: { k: "strike", id: 1 } });
    g.step();
    expect(d2.hv!.flames).toBe(HARVEST.flames);
    expect(h.role).toBe("down");
  });

  it("the fist's dash: two ticks winding up, then seven tiles straight, grabbing whoever it comes within a tile of", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y, "fist"), h = m.hv!;
    h.face = Math.PI / 2;
    // One rival four tiles east, and one two tiles behind it to watch.
    const rival = set(g, 5, spot.x + 4, spot.y);
    set(g, 6, spot.x - 1, spot.y - 2);
    g.command(1, { hv: { k: "dash", x: spot.x + 6, y: spot.y } });
    steps(g, HARVEST.fistWind);
    // Winding up, it stands and turns to where it will go: the tell. Anyone who sees it sees that.
    expect(m.pos).toEqual(spot);
    expect(deg(h.face)).toBe(0);
    expect(view(g, 1).wind).toBe(1);
    expect(view(g, 6, 1).wind).toBe(1);
    expect(rival.pos).toEqual(pt(spot.x + 4, spot.y));
    g.step();
    // Off it goes, and stops where it has them: a tile short of where they stood.
    expect(m.pos).toEqual(pt(spot.x + 3, spot.y));
    expect(m.prev).toEqual(spot);
    expect(sentHome(g, 5)).toBe(true);
    const v = view(g, 1);
    expect([v.wind, v.dashed, v.grabbed, v.stuck]).toEqual([undefined, true, true, undefined]);
    // It can go again at once.
    g.command(1, { action: { kind: "walk", to: pt(spot.x + 4, spot.y) } });
    g.step();
    expect(m.pos).toEqual(pt(spot.x + 4, spot.y));
    // A new aim while it winds up moves the dash and doesn't begin it again. Near or far, the aim is only a way:
    // the dash goes its whole length.
    m.pos = m.prev = spot;
    g.command(1, { action: { kind: "idle" } });
    g.step();
    h.face = 0;
    g.command(1, { hv: { k: "dash", x: spot.x + 6, y: spot.y } });
    g.step();
    g.command(1, { hv: { k: "dash", x: spot.x, y: spot.y + 2 } });
    steps(g, HARVEST.fistWind);
    expect(m.pos).toEqual(pt(spot.x, spot.y + HARVEST.fistDash));
    steps(g, HARVEST.fistStuck + 1);
    // It walks on as it winds up, and a walk order keeps the dash; then it goes from where it got to.
    m.pos = m.prev = spot;
    h.face = 0;
    g.command(1, { hv: { k: "dash", x: spot.x + 6, y: spot.y } });
    g.step();
    g.command(1, { action: { kind: "walk", to: pt(spot.x - 1, spot.y) } });
    g.step();
    expect(h.dash).not.toBeNull();
    expect(m.pos).toEqual(pt(spot.x - 1, spot.y));
    expect(deg(h.face)).toBe(0);
    g.step();
    expect(h.dash).toBeNull();
    expect(m.pos).toEqual(pt(spot.x - 1 + HARVEST.fistDash, spot.y));
    steps(g, HARVEST.fistStuck + 1);
    // Stop calls it off.
    g.command(1, { hv: { k: "dash", x: spot.x, y: spot.y - 6 } });
    g.step();
    g.command(1, { action: { kind: "idle" } });
    const was = m.pos;
    steps(g, HARVEST.fistWind + 1);
    expect(h.dash).toBeNull();
    expect(m.pos).toEqual(was);
    expect(view(g, 1).stuck).toBeUndefined();
  });

  it("a dash that catches nobody leaves the fist stuck for three ticks, its back open: it takes no order, and a defender behind it puts it out", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y, "fist"), h = m.hv!;
    h.face = 0;
    // Aimed far off or near, it goes its whole length.
    g.command(1, { hv: { k: "dash", x: spot.x + 30, y: spot.y } });
    steps(g, HARVEST.fistWind + 1);
    expect(m.pos).toEqual(pt(spot.x + HARVEST.fistDash, spot.y));
    expect(view(g, 1).stuck).toBe(HARVEST.fistStuck);
    expect(view(g, 1).grabbed).toBeUndefined();
    // Someone walks up to its front while it lies there: it can't grab. Orders are lost.
    const walker = set(g, 5, m.pos.x + 1, m.pos.y);
    for (let left = HARVEST.fistStuck - 1; left >= 0; left--) {
      g.command(1, { action: { kind: "walk", to: spot } });
      g.step();
      expect(m.pos).toEqual(pt(spot.x + HARVEST.fistDash, spot.y));
      expect(walker.pos).toEqual(pt(m.pos.x + 1, m.pos.y));
      expect(view(g, 1).stuck).toBe(left || undefined);
    }
    // Then it lifts, and has them.
    g.step();
    expect(sentHome(g, 5)).toBe(true);
    // A shorter aim.
    m.pos = m.prev = spot;
    h.face = 0;
    g.command(1, { hv: { k: "dash", x: spot.x + 2, y: spot.y } });
    steps(g, HARVEST.fistWind + 1);
    expect(m.pos).toEqual(pt(spot.x + HARVEST.fistDash, spot.y));
    expect(view(g, 1).stuck).toBe(HARVEST.fistStuck);
    // Stuck, it faces the way it went, and a defender who steps in behind puts it out.
    const d = defender(g, 6, spot.x - 3, spot.y);
    expect(view(g, 1).stuck).toBe(HARVEST.fistStuck - 1);
    d.pos = d.prev = pt(m.pos.x - 1, spot.y);
    g.command(6, { hv: { k: "strike", id: 1 } });
    g.step();
    expect(h.role).toBe("down");
    expect(d.hv!.flames).toBe(HARVEST.flames);
  });

  it("a dash stops at the edge of the light, and from there its grab reaches a tile in and no more", () => {
    const g = start();
    // Dark ground in the top quarter with the light three tiles to its east, along open ground.
    let spot: Pt | null = null;
    for (let y = 40; y < 80 && !spot; y++)
      for (let x = 100; x < 180 && !spot; x++) {
        const row = [0, 1, 2, 3, 4, 5].map((k) => pt(x + k, y));
        if (row.slice(0, 3).every((q) => g.canLand(q)) && row.slice(3).every((q) => g.onBand(q) && g.board.passable(q, Mover.Walker)) && row.every((q) => g.board.canSee(row[0]!, q))) spot = row[0]!;
      }
    expect(spot).not.toBeNull();
    const m = mask(g, 1, spot!.x, spot!.y, "fist"), h = m.hv!;
    for (const [off, caught] of [[4, false], [3, true]] as const) {
      m.pos = m.prev = spot!;
      h.face = 0;
      h.stuck = 0;
      const rival = set(g, 5, spot!.x + off, spot!.y);
      g.command(1, { hv: { k: "dash", x: spot!.x + 5, y: spot!.y } });
      steps(g, HARVEST.fistWind + 1);
      // Its last dark tile, whatever it was aimed at.
      expect(m.pos).toEqual(pt(spot!.x + 2, spot!.y));
      expect(g.canLand(m.pos)).toBe(true);
      expect(sentHome(g, 5), `a rival ${off - 2} tiles into the light`).toBe(caught);
      expect(view(g, 1).stuck).toBe(caught ? undefined : HARVEST.fistStuck);
      if (!caught) expect(rival.pos).toEqual(pt(spot!.x + off, spot!.y));
    }
  });

  it("the needle eye's gaze: two ticks, then a line six tiles long and one wide, once; a tile to the side is out of it, and it eats no wisp", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y, "needle"), h = m.hv!;
    h.face = Math.PI;
    const far = set(g, 5, spot.x + 6, spot.y), beside = set(g, 6, spot.x + 3, spot.y + 1);
    const { w } = rivalWisp(g, spot.x + 2, spot.y);
    g.command(1, { hv: { k: "gaze", x: spot.x + 4, y: spot.y } });
    g.step();
    // It looks down the line at once, however far round that is: there is no turning to wait for.
    expect(deg(h.face)).toBe(0);
    expect(view(g, 1).charge).toBe(MASK.needle.charge);
    steps(g, MASK.needle.charge - 1);
    expect(view(g, 1).charge).toBe(1);
    expect(far.pos).toEqual(pt(spot.x + 6, spot.y));
    expect(gazing(g)).toBe(false);
    g.step();
    // Six tiles along: caught. A tile off the line: untouched. The wisp on the line: still there.
    expect(sentHome(g, 5)).toBe(true);
    expect(beside.pos).toEqual(pt(spot.x + 3, spot.y + 1));
    expect(w.pos).toEqual(pt(spot.x + 2, spot.y));
    expect(g.snapshot().harvest!.gazes).toEqual([{ x: spot.x, y: spot.y, face: h.face, kind: "needle", len: MASK.needle.len }]);
    // One tick, and it is done.
    g.step();
    expect(gazing(g)).toBe(false);
    expect(h.charge).toBeNull();
    // Seven tiles along is past its end, and behind it is not on its line.
    const past = set(g, 5, spot.x + 7, spot.y), behind = set(g, 6, spot.x - 2, spot.y);
    g.command(1, { hv: { k: "gaze", x: spot.x + 4, y: spot.y } });
    steps(g, MASK.needle.charge + 1);
    expect(gazing(g)).toBe(true);
    expect(past.pos).toEqual(pt(spot.x + 7, spot.y));
    expect(behind.pos).toEqual(pt(spot.x - 2, spot.y));
    expect([MASK.needle.charge, MASK.needle.len, MASK.needle.eats]).toEqual([2, 6, false]);
  });

  it("the needle eye's line is fixed when it is aimed: a step sideways gets out of it, and a new aim begins the charge again", () => {
    const g = start(), spot = clear(g, 8);
    const m = mask(g, 1, spot.x, spot.y, "needle"), h = m.hv!;
    const rival = set(g, 5, spot.x + 4, spot.y);
    g.command(1, { hv: { k: "gaze", x: spot.x + 4, y: spot.y } });
    steps(g, 1);
    // They step one tile to the side with a tick to spare.
    rival.pos = rival.prev = pt(spot.x + 4, spot.y + 1);
    steps(g, 2);
    expect(gazing(g)).toBe(true);
    expect(rival.pos).toEqual(pt(spot.x + 4, spot.y + 1));
    // On the slant too: the line to (4, 4) passes through (2, 2), and not through the tiles beside it.
    g.step();
    const onIt = set(g, 5, spot.x + 2, spot.y + 2), off = set(g, 6, spot.x + 3, spot.y + 2);
    g.command(1, { hv: { k: "gaze", x: spot.x + 4, y: spot.y + 4 } });
    steps(g, 2);
    // Aimed again while it charges: the whole charge again, down the new line.
    g.command(1, { hv: { k: "gaze", x: spot.x + 4, y: spot.y + 4 } });
    g.step();
    expect(view(g, 1).charge).toBe(MASK.needle.charge);
    steps(g, MASK.needle.charge - 1);
    expect(onIt.pos).toEqual(pt(spot.x + 2, spot.y + 2));
    g.step();
    expect(sentHome(g, 5)).toBe(true);
    expect(off.pos).toEqual(pt(spot.x + 3, spot.y + 2));
    expect(deg(h.face)).toBe(45);
    // A walk order calls it off.
    set(g, 5, spot.x + 2, spot.y + 2);
    g.command(1, { hv: { k: "gaze", x: spot.x + 4, y: spot.y + 4 } });
    g.step();
    g.command(1, { action: { kind: "walk", to: pt(spot.x - 3, spot.y) } });
    steps(g, MASK.needle.charge + 1);
    expect(sentHome(g, 5)).toBe(false);
    expect(m.pos).toEqual(pt(spot.x - 3, spot.y));
  });

  it("with the mask timer on (the default), each mask comes off by itself after its own time, and the arch stays shut a while; off, it stays on", () => {
    expect(MASK_TIME).toEqual({ needle: 125, standard: 150, fist: 200, cage: 250 });
    const wear = (g: Game) => {
      const spot = clear(g, 6), p = who(g, 1);
      p.pos = p.prev = g.arches[0]!;
      g.command(1, { hv: { k: "arch", kind: "needle" } });
      g.step();
      g.command(1, { hv: { k: "quarter", q: 0 } });
      g.step();
      g.command(1, { hv: { k: "land", x: spot.x, y: spot.y } });
      g.step();
      steps(g, HARVEST.warn);
      expect(p.hv!.role).toBe("mask");
      return p;
    };
    const g = start(), p = wear(g);
    // Its countdown is on its own screen, from the needle's 75 seconds.
    expect(view(g, 1).time).toBe(MASK_TIME.needle);
    steps(g, MASK_TIME.needle - 1);
    expect(p.hv!.role).toBe("mask");
    expect(view(g, 1).time).toBe(1);
    // Mid-gaze or not, it comes off where it stands, and can't go straight back through the arch.
    g.command(1, { hv: { k: "gaze", x: p.pos.x + 3, y: p.pos.y } });
    const at = p.pos;
    g.step();
    expect(p.hv!.role).toBe("gatherer");
    expect(p.hv!.charge).toBeNull();
    expect(p.pos).toEqual(at);
    expect(p.hv!.lock).toBe(g.tick + HARVEST.lock);
    // Turned off for the room, a mask stays on until it is taken off, and shows no countdown.
    const g2 = new Game(shrineFor("dark-harvest", 2), [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 3, 2, { harvest: true, roundTicks: 5000, maskTimer: false });
    const q = wear(g2);
    expect(view(g2, 1).time).toBeUndefined();
    steps(g2, MASK_TIME.cage + 10);
    expect(q.hv!.role).toBe("mask");
  });

  it("a cage lands on a mark like any other mask, and then nothing is there: rivals aren't sent it, and its own guild is", () => {
    const g = start(), spot = clear(g, 6);
    const p = who(g, 1);
    p.pos = p.prev = g.arches[0]!;
    g.command(1, { hv: { k: "arch", kind: "cage" } });
    g.step();
    g.command(1, { hv: { k: "quarter", q: 0 } });
    g.step();
    g.command(1, { hv: { k: "land", x: spot.x, y: spot.y } });
    g.step();
    const rival = set(g, 5, spot.x + 2, spot.y);
    expect(g.snapshotFor(5).harvest!.marks).toHaveLength(1);
    steps(g, HARVEST.warn);
    expect(p.hv!.role).toBe("mask");
    expect(g.snapshotFor(5).harvest!.marks).toHaveLength(0);
    const sees = (id: number) => g.snapshotFor(id).players.some((q) => q.id === 1);
    expect(sees(5)).toBe(false);
    expect(g.harvestSeesPlayer(rival, p)).toBe(false);
    // Its own guild knows where it is, and that nobody else does. So does the cage.
    expect(view(g, 2, 1).unseen).toBe(true);
    expect(view(g, 1).unseen).toBe(true);
    // It walks, a tile a tick, and still nobody is sent it; nor is a rival mask standing by.
    const eye = mask(g, 6, spot.x, spot.y + 3);
    g.command(1, { action: { kind: "walk", to: pt(spot.x + 1, spot.y) } });
    steps(g, 2);
    expect(p.pos).toEqual(pt(spot.x + 1, spot.y));
    expect([sees(5), sees(6), g.harvestSeesPlayer(eye, p)]).toEqual([false, false, false]);
    // The whole snapshot, which is what someone watching is sent, has it.
    expect(g.snapshot().players.find((q) => q.id === 1)?.hv?.kind).toBe("cage");
  });

  it("a cage's catch: held unseen and heard within six tiles, let go it shows, and three ticks later catches everyone within its reach and eats the wisps there; seen two ticks more, and gone", () => {
    // (On bare ground: long grass would hide the cage from anyone more than three tiles off.)
    const g = start(), spot = clear(g, 7, (q) => !inGrass(g.shrine.gimmicks.harvest!, q.x - g.board.center.x, q.y - g.board.center.y));
    const m = mask(g, 1, spot.x, spot.y, "cage"), h = m.hv!;
    const under = set(g, 5, spot.x + 2, spot.y + 2), clearOf = set(g, 6, spot.x + 7, spot.y);
    const { w } = rivalWisp(g, spot.x - 1, spot.y - 1), out = rivalWisp(g, spot.x - 4, spot.y - 3, 1).w;
    const sees = (id: number) => g.snapshotFor(id).players.some((q) => q.id === 1);
    const hears = (id: number) => g.snapshotFor(id).players.find((q) => q.id === id)!.hv!.hum === true;
    expect([hears(5), hears(6)]).toEqual([false, false]);
    g.command(1, { hv: { k: "gaze", x: spot.x + 5, y: spot.y } });
    g.step();
    // Held: heard from the first tick by whoever is within six tiles, without being seen; seven tiles off, nothing.
    expect([hears(5), hears(6), sees(5)]).toEqual([true, false, false]);
    set(g, 6, spot.x + 4, spot.y + 3);
    expect(hears(6)).toBe(true);
    expect([view(g, 1).held, view(g, 1).reach]).toEqual([0, HARVEST.cageTap]);
    // Held for two ticks it reaches a tile farther, and nobody has seen it yet.
    steps(g, 2);
    expect([sees(5), sees(6)]).toEqual([false, false]);
    expect([view(g, 1).held, view(g, 1).reach]).toEqual([2, 4]);
    expect(h.charge!.at).toBeNull();
    // Let go: now they see it, how far it will reach, and how long they have.
    g.command(1, { hv: { k: "release" } });
    g.step();
    expect([sees(5), sees(6), g.harvestSeesPlayer(under, m)]).toEqual([true, true, true]);
    expect([view(g, 5, 1).charge, view(g, 5, 1).reach, view(g, 5, 1).held]).toEqual([MASK.cage.charge, 4, undefined]);
    expect(view(g, 5, 1).unseen).toBeUndefined();
    // (Asked to again, it goes on as it was.)
    g.command(1, { hv: { k: "release" } });
    steps(g, MASK.cage.charge - 1);
    expect(under.hv!.role).toBe("gatherer");
    expect(under.pos).toEqual(pt(spot.x + 2, spot.y + 2));
    g.step();
    // Down over everyone and every wisp within four tiles: not the one four across and three down, five off.
    expect(under.pos).not.toEqual(pt(spot.x + 2, spot.y + 2));
    expect(w.pos).not.toEqual(pt(spot.x - 1, spot.y - 1));
    expect(out.pos).toEqual(pt(spot.x - 4, spot.y - 3));
    expect(clearOf.pos).toEqual(pt(spot.x + 4, spot.y + 3));
    expect(hears(6)).toBe(false);
    expect(g.snapshot().harvest!.gazes).toEqual([{ x: spot.x, y: spot.y, face: h.face, kind: "cage", len: 4 }]);
    expect(m.pos).toEqual(spot);
    // Seen for the catch and two ticks after, then unseen again.
    expect(sees(6)).toBe(true);
    steps(g, HARVEST.cageShown);
    expect(sees(6)).toBe(true);
    expect(gazing(g)).toBe(false);
    g.step();
    expect(sees(6)).toBe(false);
    expect([MASK.cage.charge, MASK.cage.len, HARVEST.cageTap, HARVEST.cageGrow, HARVEST.cageHold, HARVEST.cageGrace, HARVEST.cageHear]).toEqual([3, 6, 3, 2, 6, 2, 6]);
  });

  it("a cage's catch reaches farther the longer it is held: three tiles for a tap, six held six ticks; two ticks past that it lets go by itself", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(cageReach)).toEqual([3, 3, 4, 4, 5, 5, 6, 6, 6]);
    // A tap: let go with nothing held, it comes down three ticks later, three tiles wide.
    const g = start(), spot = clear(g, 7);
    const m = mask(g, 1, spot.x, spot.y, "cage"), h = m.hv!;
    const three = set(g, 5, spot.x + 3, spot.y), four = set(g, 6, spot.x, spot.y + 4);
    g.command(1, { hv: { k: "release" } });
    g.step();
    expect([h.charge!.reach, h.charge!.at]).toEqual([3, g.tick + MASK.cage.charge]);
    steps(g, MASK.cage.charge);
    expect(three.pos).not.toEqual(pt(spot.x + 3, spot.y));
    expect(four.pos).toEqual(pt(spot.x, spot.y + 4));
    // Held and never let go: at six ticks it is as wide as it gets, and two ticks later it lets go by itself.
    steps(g, HARVEST.cageShown + 2);
    const far = set(g, 5, spot.x + 6, spot.y);
    g.command(1, { hv: { k: "gaze", x: spot.x, y: spot.y } });
    g.step();
    steps(g, HARVEST.cageHold + HARVEST.cageGrace - 1);
    expect(h.charge!.at).toBeNull();
    expect(view(g, 1).reach).toBe(6);
    g.step();
    expect([h.charge!.reach, h.charge!.at]).toEqual([6, g.tick + MASK.cage.charge]);
    steps(g, MASK.cage.charge);
    expect(far.pos).not.toEqual(pt(spot.x + 6, spot.y));
  });

  it("a cage takes two of a defender's flames, where a gaze takes one: a defender on two or fewer goes home", () => {
    const g = start(), spot = clear(g, 7);
    mask(g, 1, spot.x, spot.y, "cage");
    const full = defender(g, 5, spot.x + 2, spot.y), low = defender(g, 6, spot.x - 2, spot.y);
    low.hv!.flames = 2;
    g.command(1, { hv: { k: "release" } });
    steps(g, 1 + MASK.cage.charge);
    expect(full.hv!.flames).toBe(HARVEST.flames - HARVEST.cageBurn);
    expect(full.pos).toEqual(pt(spot.x + 2, spot.y));
    expect(low.pos).not.toEqual(pt(spot.x - 2, spot.y));
    expect([HARVEST.flames, HARVEST.cageBurn]).toEqual([3, 2]);
  });

  it("each rival gatherer a mask's gaze sends home gives 5 of their guild's points to the mask's guild, never taking a score below 0; a defender it hits gives none", () => {
    const g = start(), spot = clear(g, 7);
    const m = mask(g, 1, spot.x, spot.y, "cage");
    // A gatherer, and a defender on their last flame: both go home, and only the gatherer's guild pays.
    const caught = set(g, 5, spot.x + 2, spot.y), last = defender(g, 6, spot.x - 2, spot.y);
    last.hv!.flames = 1;
    expect([caught.guild, last.guild]).toEqual([1, 1]);
    expect(m.guild).toBe(0);
    g.scores[1] = 7;
    g.scores[0] = 10;
    g.command(1, { hv: { k: "release" } });
    steps(g, 1 + MASK.cage.charge);
    expect([sentHome(g, 5), sentHome(g, 6)]).toEqual([true, true]);
    expect([g.scores[1], g.scores[0]]).toEqual([2, 15]);
    expect(g.snapshotFor(5).harvest!.stolen!.map((k) => [k.who, k.by, k.points])).toEqual([[5, 1, 5]]);
    // Caught again with two points left, the guild gives the two.
    steps(g, HARVEST.cageShown + 2);
    set(g, 5, spot.x + 2, spot.y);
    g.command(1, { hv: { k: "release" } });
    steps(g, 1 + MASK.cage.charge);
    expect([g.scores[1], g.scores[0]]).toEqual([0, 17]);
    expect(HARVEST.steal).toBe(5);
  });

  it("a cage that walks off in the middle of its catch catches nobody: unseen still if it hadn't let go yet, and seen a moment longer if it had", () => {
    const g = start(), spot = clear(g, 6);
    const m = mask(g, 1, spot.x, spot.y, "cage");
    const rival = set(g, 5, spot.x + 1, spot.y);
    const sees = () => g.snapshotFor(5).players.some((q) => q.id === 1);
    // Called off before it showed: nobody ever saw it.
    g.command(1, { hv: { k: "gaze", x: spot.x, y: spot.y } });
    g.step();
    g.command(1, { action: { kind: "walk", to: pt(spot.x - 1, spot.y) } });
    for (let i = 0; i < HARVEST.cageHold + HARVEST.cageGrace + MASK.cage.charge + 2; i++) {
      g.step();
      expect(sees()).toBe(false);
    }
    expect(rival.pos).toEqual(pt(spot.x + 1, spot.y));
    // Called off once it has shown: it stays seen for the tick it gives up and two more.
    g.command(1, { hv: { k: "release" } });
    steps(g, 2);
    expect(sees()).toBe(true);
    // (It stays close by, so that the long grass has no say in who sees it.)
    g.command(1, { action: { kind: "walk", to: pt(spot.x, spot.y - 1) } });
    g.step();
    expect(m.pos).toEqual(pt(spot.x, spot.y - 1));
    expect(m.hv!.charge).toBeNull();
    expect(sees()).toBe(true);
    steps(g, HARVEST.cageShown);
    expect(sees()).toBe(true);
    g.step();
    expect(sees()).toBe(false);
    steps(g, MASK.cage.charge);
    expect(rival.pos).toEqual(pt(spot.x + 1, spot.y));
  });

  it("a defender can't go for a cage they can't see; once it shows, a strike from behind puts it out before it comes down", () => {
    const g = start(), spot = clear(g, 6);
    const m = mask(g, 1, spot.x, spot.y, "cage"), h = m.hv!;
    h.face = 0;
    const d = defender(g, 5, spot.x - 1, spot.y);
    g.command(5, { hv: { k: "strike", id: 1 } });
    steps(g, 2);
    expect(h.role).toBe("mask");
    expect(d.hv!.strike).toBeNull();
    g.command(1, { hv: { k: "gaze", x: spot.x, y: spot.y } });
    steps(g, 2);
    // Held, it is still unseen; let go, it shows.
    g.command(5, { hv: { k: "strike", id: 1 } });
    g.step();
    expect(h.role).toBe("mask");
    g.command(1, { hv: { k: "release" } });
    g.step();
    g.command(5, { hv: { k: "strike", id: 1 } });
    g.step();
    expect(h.role).toBe("down");
    expect(h.charge).toBeNull();
    steps(g, MASK.cage.charge);
    expect(d.pos).toEqual(pt(spot.x - 1, spot.y));
    expect(d.hv!.flames).toBe(HARVEST.flames);
  });
});

describe("Dark Harvest: items turn up all over the island", () => {
  it("in every quarter, near and far, not only on the tiles fair to both starts", () => {
    const roster = [1, 2].map((id) => ({ id, guild: (id - 1) as 0 | 1, name: `P${id}` }));
    const g = new Game(shrineFor("dark-harvest", 2), roster, 3, 2, { harvest: true, powerups: true, roundTicks: 20000 });
    const c = g.board.center, seen = new Map<number, Pt>();
    for (let i = 0; i < 3000; i++) {
      g.step();
      for (const t of g.tokens) seen.set(t.id, { x: t.x, y: t.y });
    }
    const at = [...seen.values()];
    expect(at.length).toBeGreaterThan(40);
    const quarters = new Set(at.map((q) => (q.x >= c.x ? 1 : 0) + (q.y >= c.y ? 2 : 0)));
    expect(quarters.size).toBe(4);
    // No one spot used over and over, and they range from near the bonfire to far out.
    expect(new Set(at.map((q) => `${q.x},${q.y}`)).size).toBeGreaterThan(at.length * 0.9);
    const far = at.map((q) => Math.hypot(q.x - c.x, q.y - c.y));
    expect(Math.min(...far)).toBeLessThan(50);
    expect(Math.max(...far)).toBeGreaterThan(75);
    // Each in a different quarter from the one before it.
    const plan = g.shrine.gimmicks.harvest!;
    const qs = at.map((q) => quarterOf(plan, q.x - c.x, q.y - c.y));
    expect(qs.every((q) => q >= 0)).toBe(true);
    expect(qs.every((q, i) => i === 0 || q !== qs[i - 1])).toBe(true);
  });
});

describe("Dark Harvest: no offspring stands on the cross, an Evil Eye item's included", () => {
  const roster = [1, 2, 3, 4].map((id) => ({ id, guild: (id < 3 ? 0 : 1) as 0 | 1, name: `P${id}` }));
  const start = () => new Game(shrineFor("dark-harvest", 2), roster, 3, 2, { harvest: true, powerups: true, roundTicks: 5000 });
  const who = (g: Game, id: number) => g.players.find((p) => p.id === id)!;
  const give = (g: Game, id: number) => {
    who(g, id).items = [{ kind: "eye", until: g.tick + POWER.hold }];
  };
  const quarter = (g: Game, q: Pt) => quarterOf(g.shrine.gimmicks.harvest!, q.x - g.board.center.x, q.y - g.board.center.y);
  /** The nearest tile to (x, y) that can be walked and is on the cross (or, with `dark`, in a dark quarter). */
  const near = (g: Game, x: number, y: number, dark: boolean) => {
    for (let r = 0; r < 20; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const q = pt(x + dx, y + dy);
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && g.board.inside(q) && g.board.passable(q, Mover.Walker) && g.onBand(q) !== dark) return q;
        }
    throw new Error("no such tile");
  };

  it("the item can't be set down on the cross, and is still in hand afterwards; on dark ground it can", () => {
    const g = start();
    give(g, 1);
    const lit = near(g, 60, 60, false);
    expect(g.onBand(lit)).toBe(true);
    g.command(1, { use: { at: lit } });
    g.step();
    expect(g.eyes).toEqual([]);
    expect(who(g, 1).items[0]?.kind).toBe("eye");
    const dark = near(g, 100, 40, true);
    g.command(1, { use: { at: dark } });
    g.step();
    expect(g.eyes.map((e) => e.pos)).toEqual([dark]);
    expect(who(g, 1).items[0] ?? null).toBeNull();
  });

  it("awake, it hunts in its own quarter and never steps or leaps onto the cross, whoever stands there", () => {
    const g = start();
    // On dark ground in the top quarter, a few tiles from the cross's north-west arm.
    const at = near(g, 66, 52, true);
    expect(quarter(g, at)).toBe(0);
    g.eyes.push({ id: 0, guild: 0, pos: at, prev: at, wakeAt: 0, until: 1e9, warn: null, warnUntil: 0, nextJump: 0, face: 0 } as never);
    const e = g.eyes[0]!;
    // Everything worth hunting is on the cross or beyond it: two lamplighters walking the arm, the others in the left quarter,
    // and every wisp across the light.
    const across = near(g, 40, 90, true);
    expect(quarter(g, across)).toBe(3);
    g.wisps.forEach((w, i) => (w.pos = w.prev = pt(across.x + (i % 3), across.y + Math.floor(i / 3))));
    who(g, 2).pos = who(g, 2).prev = across;
    who(g, 4).pos = who(g, 4).prev = pt(across.x + 1, across.y + 1);
    let moved = 0;
    for (let i = 0; i < 160; i++) {
      // Two lamplighters walk up and down the arm beside it, well inside its sight and its jump.
      const k = 50 + (i % 20);
      who(g, 1).pos = who(g, 1).prev = near(g, k, k, false);
      who(g, 3).pos = who(g, 3).prev = near(g, k + 6, k + 6, false);
      for (const p of g.players) p.spareUntil = 0;
      const was = e.pos;
      g.step();
      if (!samePt(was, e.pos)) moved++;
      expect(g.onBand(e.pos)).toBe(false);
      expect(quarter(g, e.pos)).toBe(0);
    }
    // It did go after them: it wasn't standing asleep the whole time.
    expect(moved).toBeGreaterThan(0);
  });

  it("with prey in its own quarter it still hunts as it always did", () => {
    const g = start();
    const at = near(g, 100, 40, true);
    g.eyes.push({ id: 0, guild: 0, pos: at, prev: at, wakeAt: 0, until: 1e9, warn: null, warnUntil: 0, nextJump: 1e9, face: 0 } as never);
    for (const p of g.players) p.pos = p.prev = near(g, 100, 170, true);
    const w = g.wisps[0]!;
    const spot = near(g, at.x + 5, at.y, true);
    w.pos = w.prev = spot;
    for (const o of g.wisps) if (o !== w) o.pos = o.prev = near(g, 100, 175, true);
    for (let i = 0; i < 8 && samePt(w.pos, spot); i++) g.step();
    // It walked over and ate the wisp, which is now somewhere new.
    expect(samePt(w.pos, spot)).toBe(false);
  });

  it("a bot with the item never picks a rival standing on the cross to drop it on", () => {
    const g = start();
    const me = who(g, 1);
    give(g, 1);
    me.pos = me.prev = near(g, 100, 40, true);
    who(g, 2).pos = who(g, 2).prev = near(g, 100, 42, true);
    // Both rivals on the cross: nowhere it may go.
    who(g, 3).pos = who(g, 3).prev = near(g, 60, 60, false);
    who(g, 4).pos = who(g, 4).prev = near(g, 140, 60, false);
    for (let i = 0; i < 40; i++) expect(powerCommand(g, me, BOT_HARD, () => 0)?.use).toBeUndefined();
    // One of them steps off into the dark: that one it will use.
    const dark = near(g, 130, 100, true);
    who(g, 4).pos = who(g, 4).prev = dark;
    expect(powerCommand(g, me, BOT_HARD, () => 0)).toEqual({ use: { at: { x: dark.x, y: dark.y } } });
  });
});

describe("Six Hearths caravans", () => {
  const start = (teams: number) => new Game(shrineFor("six-hearths", teams), [{ id: 1, guild: 0, name: "A" }], 3, 1);

  it("have a closed road of walkable tiles round the town and eight stops, on both boards", () => {
    for (const teams of [2, 4]) {
      const g = start(teams), b = g.board;
      expect(g.caravans, `${teams}`).toHaveLength(2);
      expect(new Set(g.roadStops).size, `${teams}`).toBe(8);
      g.road.forEach((p, i) => {
        const q = g.road[(i + 1) % g.road.length]!;
        expect(b.passable(p, Mover.Walker), `${teams} ${p.x},${p.y}`).toBe(true);
        expect(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)), `${teams} step ${i}`).toBe(1);
      });
    }
  });

  it("each drive half the road in a day, swap ends by dusk, and come back the next day", () => {
    for (const teams of [2, 4]) {
      const g = start(teams), nf = g.shrine.gimmicks.nightfall!;
      const [a, b] = g.caravans as [Game["caravans"][number], Game["caravans"][number]];
      const a0 = a.i, b0 = b.i;
      expect(g.roadStops).toContain(a0);
      while (g.tick < nf.day - 1) g.step();
      // Each has made its stops before night and stands where the other set out.
      expect([a.i, b.i], `${teams}`).toEqual([b0, a0]);
      expect(a.doneDay, `${teams}`).toBe(0);
      // Its lantern lights the ground round it for both guilds, all night.
      while (g.tick < nf.day + 10) g.step();
      const at = g.road[a.i]!;
      expect(a.i).toBe(b0);
      expect(g.nightLit(pt(at.x + 2, at.y), 0) && g.nightLit(pt(at.x + 2, at.y), 1)).toBe(true);
      // Day two, in the last ticks of this short round: each is back where it began.
      while (g.tick < 198) g.step();
      expect([a.dir, b.dir], `${teams} day two`).toEqual([-1, -1]);
      expect([a.i, b.i], `${teams} day two`).toEqual([a0, b0]);
    }
  });

  it("carry a rider who walks onto one at a stop, and let them off at the next", () => {
    const g = start(2), cv = g.caravans[0]!, me = g.players[0]!;
    const stop = g.road[cv.i]!;
    expect(cv.wait).toBeGreaterThan(0);
    me.pos = g.road[cv.i + 1]!;
    g.command(1, { action: { kind: "walk", to: stop } });
    g.step();
    expect(cv.riders.has(1)).toBe(true);
    expect(me.pos).toEqual(stop);
    // It drives off with them, six tiles a tick, and an order given on the way does nothing.
    while (cv.wait > 0) g.step();
    const from = cv.i;
    g.command(1, { action: { kind: "walk", to: g.shrine.starts[0]![0]! } });
    g.step();
    expect(cv.i - from).toBe(6);
    expect(me.pos).toEqual(g.road[cv.i]);
    expect(cv.riders.has(1)).toBe(true);
    // Nobody is waiting at the next stop, so it pauses three ticks. An order steps them off, and it leaves without them.
    while (cv.wait === 0) g.step();
    expect(cv.wait).toBe(3);
    expect(me.pos).toEqual(g.road[cv.i]);
    g.command(1, { action: { kind: "walk", to: g.shrine.starts[0]![0]! } });
    g.step();
    expect(cv.riders.has(1)).toBe(false);
    while (cv.wait > 0) g.step();
    g.step();
    expect(me.pos).not.toEqual(g.road[cv.i]);
    // The other caravan finds them standing at its next stop on a later run, and waits the full ten ticks.
    const other = g.caravans[1]!;
    while (other.wait > 0) g.step();
    let next = other.i;
    do next = (next + 1) % g.road.length; while (!g.roadStops.includes(next));
    me.pos = g.road[next]!;
    g.command(1, { action: { kind: "idle" } });
    while (other.wait === 0 && other.doneDay < 0) g.step();
    expect(other.i).toBe(next);
    expect(other.wait).toBe(10);
  });
});

describe("Aqueduct Courts for three and four guilds", () => {
  it("is a square town of nine hearths, with houses of its own in every ward", () => {
    const two = shrineFor("aqueduct-courts", 2);
    for (const teams of [3, 4]) {
      const s = shrineFor("aqueduct-courts", teams);
      expect(s.hearths, `${teams}`).toHaveLength(9);
      expect(s.starts).toHaveLength(teams);
      expect(walksBothWays(s)).toBe(true);
      expect(s.bonfireSeconds).toBe(540);
      // No shorter than a hearth for each of the board's four gates, at a minute a hearth; up to 20 minutes.
      expect(s.bonfireRange).toEqual([240, 1200]);
      expect(two.bonfireRange).toEqual([180, 1200]);
      expect(s.gimmicks.townWall).toHaveLength(9);
      // The houses are not one ward turned round: the north-west ward's plots, turned a quarter, are not the north-east's.
      const N = s.board.width - 1;
      const at = new Set(s.plots.map(([x, y, w, d]) => `${x},${y},${w},${d}`));
      const turned = s.plots.filter(([x, y, w, d]) => at.has(`${N - y! - d! + 1},${x},${d},${w}`));
      expect(turned.length).toBeLessThan(s.plots.length / 2);
      // No house stands on ground a lamplighter can walk.
      for (const [x, y, w, d] of s.plots)
        for (let dy = 0; dy < d!; dy++) for (let dx = 0; dx < w!; dx++) expect(s.board.passable(pt(x! + dx, y! + dy), Mover.Walker), `${x},${y}`).toBe(false);
    }
    expect(two.hearths).toHaveLength(5);
    // Five hearths at a minute each: the round opens long enough to light them all.
    expect(two.bonfireSeconds).toBe(300);
  });
});

describe("Six Hearths for three and four guilds", () => {
  const quad: JoinSpec[] = [0, 1, 2, 3].map((g) => ({ id: g + 1, guild: g as 0, name: `P${g}` }));
  it("is a square town of nine hearths that every guild can walk all of", () => {
    const s = shrineFor("six-hearths", 4);
    expect(s.hearths).toHaveLength(9);
    expect(s.starts.every((st) => st.length >= 1)).toBe(true);
    expect(walksBothWays(s)).toBe(true);
    expect(shrineFor("six-hearths", 3).starts).toHaveLength(3);
    // Nine hearths take longer to light in turn than six: the round opens at nine minutes.
    expect(s.bonfireSeconds).toBe(540);
    expect(shrineFor("six-hearths", 2).bonfireSeconds).toBe(240);
  });

  it("each quarter's main gate and side door take turns, all four quarters in step", () => {
    const s = shrineFor("six-hearths", 4);
    const period = s.gimmicks.gateTurns!;
    expect(s.gimmicks.sideDoors).toBeUndefined();
    const g = new Game(s, quad, 5, 4, { bonfire: true, roundTicks: 400 });
    const W = g.board.width, c = g.board.center;
    const gates = s.board.tiles.flatMap((t, i) => (t === Tile.Gate ? [pt(i % W, Math.floor(i / W))] : []));
    const main = gates.filter((p) => Math.min(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) < 12);
    const side = gates.filter((p) => !main.includes(p));
    // Four main gates five tiles wide, four side doors two tiles wide.
    expect(main).toHaveLength(20);
    expect(side).toHaveLength(8);
    const open = (ps: Pt[]) => ps.filter((p) => g.board.tile(p) === Tile.Gate).length;
    // Everyone stands still at home, off the gates.
    while (g.tick < 5) g.step();
    expect([open(main), open(side)]).toEqual([20, 0]);
    while (g.tick < period + 5) g.step();
    expect([open(main), open(side)]).toEqual([0, 8]);
    while (g.tick < period * 2 + 5) g.step();
    expect([open(main), open(side)]).toEqual([20, 0]);
    // With its main gate shut, a guild still has a way in: the side door.
    expect(g.board.walkPath(s.starts[0]![0]!, c).length).toBeGreaterThan(0);
    expect(gateTurnOpen(0, period, c.x, 3)).toBe(true);
  });
});

describe("Six Hearths nightfall", () => {
  const shrine = () => shrineFor("six-hearths", 2);
  const village = (opts = {}) => new Game(shrine(), duo, 3, 4, opts);
  const nf = shrine().gimmicks.nightfall!;
  /** Run to the given tick with everyone and every wisp pinned where they are. */
  const runTo = (g: Game, tick: number) => {
    const where = g.players.map((p) => pt(p.pos.x, p.pos.y));
    const wisps = g.wisps.map((w) => pt(w.pos.x, w.pos.y));
    while (g.tick < tick) {
      g.step();
      g.players.forEach((p, i) => p.heldUntil <= g.tick && (p.pos = where[i]!));
      g.wisps.forEach((w, i) => w.holder === null && !w.golden && (w.pos = wisps[i]!));
    }
  };

  it("opens in daylight and turns to night and back on the clock", () => {
    expect(nightAt(1, nf)).toEqual({ night: false, left: nf.day });
    expect(nightAt(nf.day, nf)).toEqual({ night: false, left: 1 });
    expect(nightAt(nf.day + 1, nf)).toEqual({ night: true, left: nf.night });
    expect(nightAt(nf.day + nf.night + 1, nf).night).toBe(false);
  });

  it("night hides what you can't see: rivals and nightshades out in the dark are not sent, and all are by day", () => {
    const g = village();
    const [a, b] = g.players as [Game["players"][number], Game["players"][number]];
    // Both stay at their own gates, the town between them.
    expect(g.snapshotFor(a.id).players).toHaveLength(2);
    expect(nightSightOf(g.shrine, g.snapshot(), a.id)).toBeNull();
    runTo(g, nf.day + 3);
    expect(g.isNight()).toBe(true);
    const W = g.board.width;
    let seen = nightSightOf(g.shrine, g.snapshot(), a.id)!;
    const at = (p: Pt) => seen[p.y * W + p.x] === 1;
    // Round me, and at every hearth however far; a wisp is a light, even a rival's.
    expect(at(a.pos)).toBe(true);
    for (const h of g.shrine.hearths) expect(at(h)).toBe(true);
    for (const w of g.wisps) expect(at(w.pos)).toBe(true);
    // The rival steps out into the dark, well away from me.
    const dark = g.board.tiles.findIndex((_, i) => !seen[i] && g.board.passable(pt(i % W, Math.floor(i / W)), Mover.Walker) && cheb(pt(i % W, Math.floor(i / W)), a.pos) > 30);
    expect(dark).toBeGreaterThan(-1);
    b.pos = pt(dark % W, Math.floor(dark / W));
    const whole = g.snapshot();
    seen = nightSightOf(g.shrine, whole, a.id)!;
    expect(at(b.pos)).toBe(false);
    const mine = g.snapshotFor(a.id, whole);
    expect(mine.players.map((p) => p.id)).toEqual([a.id]);
    expect(whole.standers!.length).toBeGreaterThan(0);
    expect(mine.standers!.length).toBeLessThan(whole.standers!.length);
    // A nightshade shows in the lit ground, and anywhere within 10 tiles of me.
    expect(mine.standers!.every((s) => at(pt(s.x, s.y)) || Math.hypot(s.x - a.pos.x, s.y - a.pos.y) <= NIGHT.shadeSeen)).toBe(true);
    const closest = [...whole.standers!].sort((s, t) => Math.hypot(s.x - a.pos.x, s.y - a.pos.y) - Math.hypot(t.x - a.pos.x, t.y - a.pos.y))[0]!;
    const st = g.standers.find((s) => s.id === closest.id)!;
    st.pos = pt(a.pos.x + 8, a.pos.y);
    expect(g.snapshotFor(a.id).standers!.some((s) => s.id === st.id)).toBe(true);
    // A rival who walks into my sight is sent again.
    b.pos = pt(a.pos.x + 2, a.pos.y);
    expect(g.snapshotFor(a.id).players).toHaveLength(2);
    // Morning: everything shows.
    runTo(g, nf.day + nf.night + 2);
    expect(g.snapshotFor(a.id).players).toHaveLength(2);
  });

  it("is the same for both guilds: hearths, lamp posts, standers and gates turn half round onto each other", () => {
    const g = village();
    const c = g.board.center;
    const turned = (ps: Pt[]) => ps.map((p) => `${2 * c.x - p.x},${2 * c.y - p.y}`).sort();
    const flat = (ps: Pt[]) => ps.map((p) => `${p.x},${p.y}`).sort();
    expect(flat(shrine().hearths)).toEqual(turned(shrine().hearths));
    expect(g.posts.length).toBe(8);
    expect(flat(g.posts.map((l) => l.pos))).toEqual(turned(g.posts.map((l) => l.pos)));
    expect(g.standers.length).toBe(NIGHT.standers);
    expect(flat(g.standers.map((s) => s.home))).toEqual(turned(g.standers.map((s) => s.home)));
    expect(flat(shrine().starts[0]!)).toEqual(turned(shrine().starts[1]!));
  });

  it("gives a lamp post to a guild that stands alone beside it by day, and to nobody at night", () => {
    const g = village();
    const hold = shrine().gimmicks.lampPosts!.hold;
    // A post no ember gust reaches, so nobody is blown off it mid-count.
    const lanes = gustLanes(shrine().board, shrine().hearths, shrine().gimmicks.gusts!);
    const post = g.posts.find((l) => lanes.every((ln) => [...ln.at.keys()].every((i) => cheb(pt(i % g.board.width, Math.floor(i / g.board.width)), l.pos) > 1)))!;
    const first = g.posts.indexOf(post);
    const [a, b] = g.players as [Game["players"][number], Game["players"][number]];
    a.pos = pt(post.pos.x, post.pos.y);
    runTo(g, hold - 1);
    expect(post.owner).toBe(-1);
    runTo(g, hold);
    expect(post.owner).toBe(0);
    expect(g.snapshot().posts![first]![0]).toBe(0);
    // Both guilds there: nobody gains on it. The rival alone takes it back.
    b.pos = pt(post.pos.x, post.pos.y);
    runTo(g, g.tick + hold + 2);
    expect(post.owner).toBe(0);
    a.pos = pt(shrine().starts[0]![0]!.x, shrine().starts[0]![0]!.y);
    runTo(g, g.tick + hold);
    expect(post.owner).toBe(1);
    // At night a post can't be taken.
    b.pos = pt(shrine().starts[1]![0]!.x, shrine().starts[1]![0]!.y);
    runTo(g, nf.day + 1);
    a.pos = pt(post.pos.x, post.pos.y);
    for (const w of g.wisps) w.pos = pt(post.pos.x, post.pos.y);
    runTo(g, nf.day + hold + 3);
    expect(g.isNight()).toBe(true);
    expect(post.owner).toBe(1);
  });

  it("lights a lamp post's ground at night for the guild that holds it and not for the other", () => {
    const g = village();
    const post = g.posts.find((l) => shrine().hearths.every((h) => Math.hypot(h.x - l.pos.x, h.y - l.pos.y) > NIGHT.hearth + 2))!;
    for (const w of g.wisps) w.pos = pt(shrine().starts[0]![0]!.x, shrine().starts[0]![0]!.y);
    post.owner = 0;
    expect(g.nightLit(post.pos, 0)).toBe(true);
    expect(g.nightLit(post.pos, 1)).toBe(false);
    // A hearth is lit for everyone.
    expect(g.nightLit(shrine().hearths[0]!, 1)).toBe(true);
  });

  it("sends a stander after someone in the dark: it takes hold, costs a point, and is spent", () => {
    const g = village();
    const [a, b] = g.players as [Game["players"][number], Game["players"][number]];
    const st = g.standers[0]!;
    const path = g.board.walkPath(st.home, shrine().starts[0]![0]!, true);
    // Everyone's wisps far away at Dusk's gate, Dusk's lamplighter with them (lit by the wisps), Dawn's out on the lane.
    for (const w of g.wisps) w.pos = pt(shrine().starts[1]![0]!.x, shrine().starts[1]![0]!.y);
    b.pos = pt(shrine().starts[1]![0]!.x, shrine().starts[1]![0]!.y);
    a.pos = path[7]!;
    g.scores[0] = 3;
    runTo(g, nf.day);
    expect(g.snapshot().standers).toEqual([]);
    runTo(g, nf.day + 1);
    // The few that come out at dusk, and a double for each that already sees Dawn's lamplighter.
    const out = g.snapshot().standers!.length;
    expect(out).toBeGreaterThan(NIGHT.standers);
    expect(out).toBeLessThanOrEqual(NIGHT.standers * 2);
    expect(g.nightLit(a.pos, 0)).toBe(false);
    runTo(g, nf.day + 12);
    expect(g.scores[0]).toBe(2);
    expect(st.out).toBe(true);
    expect(a.hurtBy).toBe("shade");
    // Held: a walk order does nothing until it lets go.
    const stuck = pt(a.pos.x, a.pos.y);
    expect(a.heldUntil).toBeGreaterThan(nf.day);
    // By day they are gone.
    runTo(g, nf.day + nf.night + 1);
    expect(g.snapshot().standers).toEqual([]);
    expect(stuck).toEqual(path[7]);
  });

  it("standers double when they see someone, up to a cap in each quarter, and start over each night", () => {
    const g = village();
    const [a, b] = g.players as [Game["players"][number], Game["players"][number]];
    const c = g.board.center;
    const quarter = (p: Pt) => (p.x < c.x ? 0 : 1) + (p.y < c.y ? 0 : 2);
    // Nobody in the dark: only the few come out.
    for (const w of g.wisps) w.pos = pt(shrine().starts[1]![0]!.x, shrine().starts[1]![0]!.y);
    a.pos = b.pos = pt(shrine().starts[1]![0]!.x, shrine().starts[1]![0]!.y);
    runTo(g, nf.day + 3);
    expect(g.standers.filter((s) => !s.out).length).toBe(NIGHT.standers);
    // Dawn's lamplighter walks out into the dark beside one: it doubles, and so in time may its double.
    const st = g.standers[0]!;
    a.pos = g.board.walkPath(st.home, shrine().starts[0]![0]!, true)[9]!;
    g.step();
    expect(g.standers.length).toBeGreaterThan(NIGHT.standers);
    expect(g.standers.some((s) => s.extra)).toBe(true);
    for (let i = 0; i < 40; i++) {
      g.step();
      for (const q of [0, 1, 2, 3]) expect(g.standers.filter((s) => quarter(s.home) === q).length).toBeLessThanOrEqual(NIGHT.cap);
    }
    // By day the doubles are gone for good: only the few are left to come out at the next dusk.
    runTo(g, nf.day + nf.night + 1);
    expect(g.standers.length).toBe(NIGHT.standers);
    expect(g.standers.every((s) => s.out && !s.extra)).toBe(true);
  });

  it("stops a stander at the edge of a light, and a wisp on a staff snuffs it", () => {
    const g = village();
    const [a, b] = g.players as [Game["players"][number], Game["players"][number]];
    const st = g.standers[0]!;
    const path = g.board.walkPath(st.home, shrine().starts[0]![0]!, true);
    for (const w of g.wisps) w.pos = pt(shrine().starts[1]![0]!.x, shrine().starts[1]![0]!.y);
    b.pos = pt(shrine().starts[1]![0]!.x, shrine().starts[1]![0]!.y);
    a.pos = path[8]!;
    // A wisp resting beside Dawn's lamplighter: a small circle the stander won't enter.
    const w = g.wisps.find((x) => x.guild === 0)!;
    w.pos = pt(a.pos.x, a.pos.y);
    g.scores[0] = 3;
    runTo(g, nf.day + 14);
    expect(g.scores[0]).toBe(3);
    expect(st.out).toBe(false);
    // The same wisp on a staff, brought against it, snuffs it.
    w.pos = pt(st.pos.x, st.pos.y);
    w.holder = a.id;
    g.step();
    expect(st.out).toBe(true);
  });

  it("blows each hearth's lane in turn on the beat, knocking whoever stands in it down the lane", () => {
    const g = village();
    const gu = shrine().gimmicks.gusts!;
    const lanes = gustLanes(shrine().board, shrine().hearths, gu);
    expect(lanes.every((l) => l.spine.length === gu.len)).toBe(true);
    expect(gustAt(gu.every, gu.every, 6)).toEqual({ i: 1, in: 0 });
    expect(gustAt(gu.every + 1, gu.every, 6)).toEqual({ i: 2, in: gu.every - 1 });
    const a = g.players[0]!;
    const lane = lanes[1]!;
    for (const w of g.wisps) w.pos = pt(shrine().starts[1]![0]!.x, shrine().starts[1]![0]!.y);
    a.pos = lane.spine[2]!;
    runTo(g, gu.every - 1);
    expect(g.snapshot().gust).toMatchObject({ i: 1, in: 1, fired: -1 });
    g.step();
    expect(a.pos).toEqual(lane.spine[2 + NIGHT.knock]);
    expect(g.snapshot().gust!.fired).toBe(1);
    expect(a.hurtBy).toBe("gust");
    // Off the lane, nothing happens.
    a.pos = pt(shrine().starts[0]![0]!.x, shrine().starts[0]![0]!.y);
    runTo(g, gu.every * 7);
    expect(a.pos).toEqual(shrine().starts[0]![0]);
  });

  it("puts a golden wisp by the well at every nightfall, whether or not random golden wisps are on", () => {
    for (const opts of [{ golden: true, roundTicks: 1000 }, { roundTicks: 1000 }]) {
      const g = village(opts);
      while (g.tick < nf.day) { g.step(); for (const w of g.wisps) w.golden = false; }
      g.step();
      const gold = g.wisps.filter((w) => w.golden);
      expect(gold.length).toBe(1);
      expect(cheb(gold[0]!.pos, g.board.center)).toBeLessThanOrEqual(3);
    }
  });
});

describe("Thornwood Maze", () => {
  const shrine = () => shrineFor("thornwood-maze", 2);
  const maze = (opts = {}) => new Game(shrine(), duo, 3, 4, opts);
  const W = shrine().board.width;
  const at = (i: number) => pt(i % W, Math.floor(i / W));
  /** Hold everyone where they are, so only what a test moves is moving. */
  const still = (g: Game, n: number) => {
    const where = g.players.map((p) => pt(p.pos.x, p.pos.y));
    for (let k = 0; k < n; k++) {
      g.step();
      g.players.forEach((p, i) => (p.pos = where[i]!));
    }
  };
  /** Put the roamers to sleep and out of the way, for tests about something else. */
  const noRoamers = (g: Game) => g.eyes.forEach((e) => (e.wakeAt = 1e9));

  it("is the same for both guilds, with every slide turned the other way", () => {
    const b = shrine().board;
    const turn: Record<number, number> = { [Tile.SlideE]: Tile.SlideW, [Tile.SlideW]: Tile.SlideE, [Tile.SlideS]: Tile.SlideN, [Tile.SlideN]: Tile.SlideS };
    const last = b.tiles.length - 1;
    // The brazier's block in the middle is the same turned half round, so every tile has to match.
    const odd = b.tiles.filter((t, i) => (turn[t] ?? t) !== b.tiles[last - i]).length;
    expect(odd).toBe(0);
    for (const s of shrine().starts) for (const h of shrine().hearths) expect(b.walkPath(s[0]!, h, true).length).toBeGreaterThan(0);
  });

  it("has no place you can't walk to from a gate, and no place you can't walk home from", () => {
    const b = shrine().board;
    const walk = (i: number) => b.passable(at(i), Mover.Walker);
    const out = new Map<number, number[]>(), back = new Map<number, number[]>();
    b.tiles.forEach((_, i) => {
      if (!walk(i)) return;
      for (const d of DIRS) {
        if (!b.canStep(at(i), d.x, d.y, Mover.Walker)) continue;
        const k = i + d.y * W + d.x;
        (out.get(i) ?? out.set(i, []).get(i)!).push(k);
        (back.get(k) ?? back.set(k, []).get(k)!).push(i);
      }
    });
    const all = b.tiles.filter((_, i) => walk(i)).length;
    for (const s of shrine().starts) {
      for (const g of [out, back]) {
        const from = s[0]!.y * W + s[0]!.x;
        const seen = new Set([from]);
        const open = [from];
        while (open.length) for (const n of g.get(open.pop()!) ?? []) if (!seen.has(n)) (seen.add(n), open.push(n));
        expect(seen.size).toBe(all);
      }
    }
  });

  it("four guilds: its own map, the same from all four gates, slides turned with it, nowhere cut off", () => {
    const s = shrineFor("thornwood-maze", 4), b = s.board, N = b.width;
    expect(b.height).toBe(N);
    expect(s.starts.length).toBe(4);
    expect(s.hearths.length).toBe(8);
    expect(s.gimmicks.groves!.length).toBe(5);
    expect(s.bonfireRange).toEqual([360, 1200]);
    expect(shrine().bonfireRange).toEqual([360, 1200]);
    // A quarter turn clockwise: (x, y) -> (N-1-y, x); a slide's way down turns with it.
    const turn: Record<number, number> = { [Tile.SlideE]: Tile.SlideS, [Tile.SlideS]: Tile.SlideW, [Tile.SlideW]: Tile.SlideN, [Tile.SlideN]: Tile.SlideE };
    let odd = 0, slides = 0;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const here = b.tiles[y * N + x]!;
        if (slideDir(here)) slides++;
        if ((turn[here] ?? here) !== b.tiles[x * N + (N - 1 - y)]) odd++;
      }
    expect(odd).toBe(0);
    expect(slides).toBeGreaterThan(0);
    const p = (i: number) => pt(i % N, Math.floor(i / N));
    const walk = (i: number) => b.passable(p(i), Mover.Walker);
    const out = new Map<number, number[]>(), back = new Map<number, number[]>();
    b.tiles.forEach((_, i) => {
      if (!walk(i)) return;
      for (const d of DIRS) {
        if (!b.canStep(p(i), d.x, d.y, Mover.Walker)) continue;
        const k = i + d.y * N + d.x;
        (out.get(i) ?? out.set(i, []).get(i)!).push(k);
        (back.get(k) ?? back.set(k, []).get(k)!).push(i);
      }
    });
    const all = b.tiles.filter((_, i) => walk(i)).length;
    expect(all).toBeGreaterThan(6500);
    for (const st of s.starts)
      for (const g of [out, back]) {
        const from = st[0]!.y * N + st[0]!.x;
        const seen = new Set([from]);
        const open = [from];
        while (open.length) for (const n of g.get(open.pop()!) ?? []) if (!seen.has(n)) (seen.add(n), open.push(n));
        expect(seen.size).toBe(all);
      }
    // It plays: five fists, a Solar Jump in every grove, a teleport stone at each end of four pairs.
    const g = new Game(s, [0, 1, 2, 3].map((k) => ({ id: k + 1, guild: k as 0, name: "P" + k })), 3, 4, { bonfire: true });
    for (let k = 0; k < MAZE.grove + 3; k++) g.step();
    expect(g.fists.length).toBe(5);
    expect(g.tokens.filter((tk) => tk.kind === "jump").length).toBe(5);
    // Tailwinds come four at a time, one a quarter turn round from the next.
    const winds = g.tokens.filter((tk) => tk.kind === "speed");
    expect(winds.length).toBe(4);
    const c = b.center;
    for (const w of winds) expect(winds.some((o) => o.x === c.x - (w.y - c.y) && o.y === c.y + (w.x - c.x))).toBe(true);
  });

  it("Tailwinds appear on their own clock, in fair pairs away from the groves, and make you run half as fast again", () => {
    const g = maze({ bonfire: true });
    noRoamers(g);
    g.fists.forEach((f) => (f.state = "asleep", f.until = 1e9));
    still(g, MAZE.speedEvery - 1);
    expect(g.tokens.some((t) => t.kind === "speed")).toBe(false);
    still(g, 1);
    const winds = g.tokens.filter((t) => t.kind === "speed");
    expect(winds.length).toBe(2);
    const c = shrine().board.center;
    expect(pt(2 * c.x - winds[0]!.x, 2 * c.y - winds[0]!.y)).toEqual(pt(winds[1]!.x, winds[1]!.y));
    for (const w of winds) for (const f of g.fists) expect(cheb(pt(w.x, w.y), f.prize)).toBeGreaterThan(MAZE.speedClear);
    // Never more than two pairs lying about, and an untaken one fades.
    still(g, MAZE.speedEvery * 4);
    expect(g.tokens.filter((t) => t.kind === "speed").length).toBeLessThanOrEqual(MAZE.speedSets * 2);
    // Take one and use it: three tiles a tick at a run, not two, for its ten seconds.
    const p = g.players[0]!;
    const w = g.tokens.filter((t) => t.kind === "speed").sort((a, b) => b.until - a.until)[0]!;
    p.items = [];
    p.pos = pt(w.x, w.y);
    g.step();
    expect((p.items[0] as { kind: string } | null)?.kind).toBe("speed");
    const far = g.board.walkPath(p.pos, shrine().hearths[0]!, true);
    expect(far.length).toBeGreaterThan(12);
    const goal = far[far.length - 1]!;
    const run = (n: number) => {
      p.run = true;
      g.command(p.id, { action: { kind: "walk", to: goal } });
      g.step();
      const left = () => g.board.walkPath(p.pos, goal, true).length;
      const from = left();
      for (let k = 0; k < n; k++) g.step();
      return from - left();
    };
    expect(run(2)).toBe(4);
    g.command(p.id, { use: {} });
    g.step();
    expect(p.speedUntil).toBeGreaterThan(g.tick);
    expect(run(2)).toBe(6);
  });

  it("lets you down a slide on foot but not back up it, and a wisp across it both ways", () => {
    const b = shrine().board;
    const i = b.tiles.findIndex((t, k) => slideDir(t) && !slideDir(b.tiles[k - slideDir(t)![0] - slideDir(t)![1] * W]!));
    const [dx, dy] = slideDir(b.tiles[i]!)!;
    const top = pt(at(i).x - dx, at(i).y - dy);
    expect(b.tile(top)).toBe(Tile.High);
    expect(b.canStep(top, dx, dy, Mover.Walker)).toBe(true);
    expect(b.canStep(at(i), -dx, -dy, Mover.Walker)).toBe(false);
    expect(b.canStep(top, dx, dy, Mover.Wisp)).toBe(true);
    expect(b.canStep(at(i), -dx, -dy, Mover.Wisp)).toBe(true);
    // Click past the slide and you walk down it; from the bottom the way back is the long way round.
    let foot = at(i);
    while (slideDir(b.tile(foot))) foot = pt(foot.x + dx, foot.y + dy);
    expect(b.walkPath(top, foot).length).toBeLessThanOrEqual(4);
    expect(b.walkPath(foot, top).length).toBeGreaterThan(4);
  });

  it("cuts a thin hedge for someone who stands beside it, and grows it back once the gap is empty", () => {
    const g = maze();
    noRoamers(g);
    const h = g.hedges[0]!;
    const beside = h.tiles.map(at).flatMap((q) => DIRS.filter((d) => d.x === 0 || d.y === 0).map((d) => pt(q.x + d.x, q.y + d.y))).find((q) => g.board.passable(q, Mover.Walker))!;
    expect(g.board.passable(at(h.tiles[0]!), Mover.Sight)).toBe(false);
    g.players[0]!.pos = beside;
    still(g, MAZE.cut - 1);
    expect(g.board.tile(at(h.tiles[0]!))).toBe(Tile.Hedge);
    still(g, 1);
    expect(h.tiles.every((i) => g.board.tile(at(i)) === h.under)).toBe(true);
    expect(g.snapshot().hedges![0]).toBeLessThan(0);
    // Someone standing in the gap keeps it open past its time.
    g.players[0]!.pos = at(h.tiles[0]!);
    still(g, MAZE.regrow + 2);
    expect(g.board.tile(at(h.tiles[0]!))).toBe(h.under);
    g.players[0]!.pos = shrine().starts[0]![0]!;
    still(g, 1);
    expect(h.tiles.every((i) => g.board.tile(at(i)) === Tile.Hedge)).toBe(true);
  });

  it("takes whoever walks onto a teleport stone, and any wisp pulled onto one, to its partner", () => {
    const g = maze();
    noRoamers(g);
    const [ax, ay, bx, by] = shrine().gimmicks.stones![0]!;
    const a = pt(ax!, ay!), b = pt(bx!, by!);
    expect(g.board.tile(a)).toBe(Tile.Stone);
    expect(g.board.tile(b)).toBe(Tile.Stone);
    const p = g.players[0]!;
    const step = DIRS.map((d) => pt(a.x + d.x, a.y + d.y)).find((q) => g.board.canStep(q, a.x - q.x, a.y - q.y, Mover.Walker))!;
    p.pos = step;
    p.run = false;
    g.command(p.id, { action: { kind: "walk", to: a } });
    g.step();
    expect(p.pos).toEqual(b);
    // The jump is reported with where it began, so the screen can leave an afterimage there.
    expect(g.snapshot().players[0]!.port).toEqual([a.x, a.y]);
    // Standing on the far stone does nothing more: you step off and on to go back.
    g.step();
    expect(p.pos).toEqual(b);
    const w = g.wisps[0]!;
    w.pos = step;
    p.pos = pt(2 * a.x - step.x, 2 * a.y - step.y);
    g.command(p.id, { action: { kind: "staff", wisp: w.id } });
    for (let k = 0; k < 4 && !(w.pos.x === b.x && w.pos.y === b.y); k++) g.step();
    expect(w.pos).toEqual(b);
  });

  it("keeps a Solar Jump in every grove whatever the room's power-up switch says, and nothing random with it off", () => {
    const g = maze({ bonfire: true });
    noRoamers(g);
    g.fists.forEach((f) => (f.state = "asleep", f.until = 1e9));
    expect(g.fists.length).toBe(3);
    still(g, MAZE.grove);
    const snap = g.snapshot();
    const jumps = snap.power!.tokens.filter((t) => t.kind === "jump");
    expect(jumps.length).toBe(3);
    expect(jumps.map((t) => `${t.x},${t.y}`).sort()).toEqual(g.fists.map((f) => `${f.prize.x},${f.prize.y}`).sort());
    // The only other tokens are the maze's own Tailwinds: nothing random.
    expect(snap.power!.tokens.every((t) => t.kind === "jump" || t.kind === "speed")).toBe(true);
    // Take one: it is the player's, and the grove has another after its wait.
    const f = g.fists[0]!, p = g.players[0]!;
    p.pos = pt(f.prize.x, f.prize.y);
    g.step();
    expect(p.items[0]?.kind).toBe("jump");
    p.pos = shrine().starts[0]![0]!;
    still(g, MAZE.grove - 1);
    expect(g.tokens.some((t) => t.x === f.prize.x && t.y === f.prize.y)).toBe(false);
    still(g, 2);
    expect(g.tokens.some((t) => t.x === f.prize.x && t.y === f.prize.y)).toBe(true);
    expect(g.tokens.filter((t) => t.kind === "jump").length).toBe(3);
  });

  it("has a fist open on whoever comes near, catch them in its blast, and drop asleep if a wisp is in it", () => {
    const g = maze({ bonfire: true });
    noRoamers(g);
    const f = g.fists[1]!, p = g.players[0]!;
    g.wisps.forEach((w) => (w.pos = shrine().starts[1]![0]!));
    const spot = pt(f.prize.x, f.prize.y);
    expect(g.board.canSee(f.pos, spot)).toBe(true);
    const where = g.players.map((q) => pt(q.pos.x, q.pos.y));
    where[0] = spot;
    const hold = (n: number) => {
      for (let k = 0; k < n; k++) {
        g.step();
        g.players.forEach((q, i) => (q.pos = where[i]!));
      }
    };
    p.pos = spot;
    hold(1);
    expect(f.state).toBe("charge");
    hold(MAZE.fistCharge - 1);
    expect(f.state).toBe("charge");
    const before = g.snapshot().players[0]!;
    expect(before.hurt).toBeUndefined();
    hold(1);
    expect(g.snapshot().fists![1]!.fired).toBe(true);
    expect(f.state).toBe("rest");
    expect(p.hurtBy).toBe("eye");
    expect(inBlast(f, spot)).toBe(true);
    // With a wisp in the blast nobody is caught and the fist sleeps, so the grove is free.
    p.spareUntil = 0;
    p.hurtBy = null;
    hold(MAZE.fistRest);
    g.wisps[0]!.pos = pt(spot.x, spot.y);
    const pinned = () => (g.wisps[0]!.pos = pt(spot.x, spot.y));
    for (let k = 0; k < MAZE.fistCharge + 2 && f.state !== "asleep"; k++) {
      hold(1);
      pinned();
    }
    expect(f.state).toBe("asleep");
    expect(p.hurtBy).toBeNull();
    hold(MAZE.fistSleep - 1);
    expect(f.state).toBe("asleep");
  });

  it("sends its roamers walking the lanes: a tile a tick, never a jump, and a 4 second charge", () => {
    const g = maze({ bonfire: true });
    expect(g.eyes.length).toBe(MAZE.roamers);
    expect(MAZE.roamCharge * 0.6).toBeCloseTo(4.2);
    // Everyone far away in their gates: the roamers just roam.
    const far = [0, 0];
    for (let k = 0; k < 120; k++) {
      const was = g.eyes.map((e) => pt(e.pos.x, e.pos.y));
      still(g, 1);
      g.eyes.forEach((e, i) => {
        expect(cheb(e.pos, was[i]!)).toBeLessThanOrEqual(1);
        expect(g.board.passable(e.pos, Mover.Walker)).toBe(true);
        far[i] = Math.max(far[i]!, cheb(e.pos, g.eyes[i]!.roam!.anchor));
      });
    }
    expect(g.eyes.length).toBe(MAZE.roamers);
    expect(g.wisps.length).toBe(8);
    // Seen: it stands and charges for its 6 ticks before its gaze lands.
    const e = g.eyes[0]!, p = g.players[0]!;
    const next = DIRS.map((d) => pt(e.pos.x + d.x * 2, e.pos.y + d.y * 2)).find((q) => g.board.passable(q, Mover.Walker) && g.board.canSee(e.pos, q))!;
    const where = g.players.map((q) => pt(q.pos.x, q.pos.y));
    where[0] = next;
    p.pos = next;
    // A loose orb standing in the blast is eaten with it, though the roamer never went after it.
    const orb = g.wisps[0]!;
    const mid = pt((e.pos.x + next.x) / 2, (e.pos.y + next.y) / 2);
    orb.pos = orb.prev = pt(mid.x, mid.y);
    let ticks = 0;
    while (p.hurtBy !== "eye" && ticks < 40) {
      expect(orb.pos).toEqual(mid);
      g.step();
      g.players.forEach((q, i) => (q.pos = where[i]!));
      ticks++;
    }
    expect(ticks).toBeGreaterThanOrEqual(MAZE.roamCharge);
    expect(ticks).toBeLessThan(40);
    expect(orb.pos).not.toEqual(mid);
  });

  it("shows a roamer charging its gaze only to those who can see it, or whom its gaze could catch", () => {
    const g = maze({ bonfire: true });
    const e = g.eyes[0]!, a = g.players[0]!, b = g.players[1]!;
    g.eyes[1]!.wakeAt = 1e9;
    const tiles = g.hedges.map((h) => h.tiles);
    const shown = (id: number) => g.snapshotFor(id).power!.eyes.some((x) => x.id === e.id);
    const sees = (id: number) => sightOf(g.board, g.snapshot(), tiles, id)![e.pos.y * W + e.pos.x] === 1;
    // It charges at A, who stands two tiles off in the open. B is at its gate across the maze.
    const next = DIRS.map((d) => pt(e.pos.x + d.x * 2, e.pos.y + d.y * 2)).find((q) => g.board.passable(q, Mover.Walker) && g.board.canSee(e.pos, q))!;
    const where = g.players.map((q) => pt(q.pos.x, q.pos.y));
    where[0] = next;
    a.pos = next;
    for (let k = 0; k < 12 && e.warn === null; k++) {
      g.step();
      g.players.forEach((q, i) => (q.pos = where[i]!));
    }
    expect(e.warn).toBe(a.id);
    expect(sees(a.id)).toBe(true);
    expect(shown(a.id)).toBe(true);
    // B can't see it, so B isn't shown it, charging or not: what a roamer does out of sight is nobody else's business.
    expect(sees(b.id)).toBe(false);
    expect(shown(b.id)).toBe(false);
    // Round a hedge's corner a roamer's line to a lamplighter can be clear where theirs to it is not (the two are
    // traced a little differently). Whoever it is charging at is still shown it: nothing strikes from nowhere.
    const hide = (q: Pt) => g.wisps.forEach((w) => { if (cheb(w.pos, q) <= SIGHT.wisp + 2) w.pos = w.prev = pt(where[0]!.x, where[0]!.y); });
    e.pos = e.prev = pt(17, 11);
    b.pos = pt(18, 5);
    hide(e.pos);
    e.face = Math.atan2(b.pos.y - e.pos.y, b.pos.x - e.pos.x);
    e.warn = b.id;
    e.warnUntil = g.tick + 5;
    expect(g.board.canSee(e.pos, b.pos)).toBe(true);
    expect(g.inCone(e, b.pos)).toBe(true);
    expect(sees(b.id)).toBe(false);
    expect(shown(b.id)).toBe(true);
    // So is anyone else standing in its cone, though it charges at another.
    e.warn = a.id;
    expect(shown(b.id)).toBe(true);
    // Out of its cone, or once it stops charging, B is back to seeing only what B can see.
    e.face += Math.PI;
    expect(g.inCone(e, b.pos)).toBe(false);
    expect(shown(b.id)).toBe(false);
    // (The one it is charging at is shown it even so: it is turning their way.)
    e.warn = b.id;
    expect(shown(b.id)).toBe(true);
    e.face -= Math.PI;
    e.warn = null;
    expect(shown(b.id)).toBe(false);
  });

  it("is redrawn from a seed: a new maze, as fair as the first, with nowhere cut off", () => {
    expect(reshuffles("thornwood-maze")).toBe(true);
    expect(reshuffles("ember-road")).toBe(false);
    // A seed means nothing to a map that isn't redrawn.
    expect(shrineFor("ember-road", 2, 77)).toBe(shrineFor("ember-road", 2));
    const turnOf: Record<number, number> = { [Tile.SlideE]: Tile.SlideS, [Tile.SlideS]: Tile.SlideW, [Tile.SlideW]: Tile.SlideN, [Tile.SlideN]: Tile.SlideE };
    for (const teams of [2, 4]) {
      const first = shrineFor("thornwood-maze", teams);
      for (const seed of [1, 2, 12345, 2147483646]) {
        const s = shrineFor("thornwood-maze", teams, seed), b = s.board, W = b.width, H = b.height;
        expect(s.seed).toBe(seed);
        // The same seed is the same maze; another seed, or none, is another maze.
        expect(shrineFor("thornwood-maze", teams, seed)).toBe(s);
        expect(b.tiles).not.toEqual(first.board.tiles);
        expect(b.tiles).not.toEqual(shrineFor("thornwood-maze", teams, seed + 1).board.tiles);
        // The same size, clearings and rules as the maze first drawn.
        expect([W, H]).toEqual([first.board.width, first.board.height]);
        expect(s.hearths.length).toBe(first.hearths.length);
        expect(s.starts.length).toBe(teams);
        expect(s.gimmicks.groves!.length).toBe(first.gimmicks.groves!.length);
        expect(s.gimmicks.stones!.length).toBe(4);
        expect(s.bonfireRange).toEqual(first.bonfireRange);
        expect(walksBothWays(s)).toBe(true);
        // Fair: the same maze from every gate (half a turn for two guilds, quarter turns for four).
        let odd = 0;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            const here = b.tiles[y * W + x]!;
            const there = teams === 2 ? b.tiles[(H - 1 - y) * W + (W - 1 - x)]! : b.tiles[x * W + (W - 1 - y)]!;
            const want = teams === 2 ? (turnOf[turnOf[here] ?? -1] ?? here) : (turnOf[here] ?? here);
            if (want !== there) odd++;
          }
        expect(odd).toBe(0);
        // Each stone stands on a stone tile, and each grove's fist and prize on open ground.
        for (const [ax, ay, bx, by] of s.gimmicks.stones!) (expect(b.tile(pt(ax!, ay!))).toBe(Tile.Stone), expect(b.tile(pt(bx!, by!))).toBe(Tile.Stone));
        for (const [fx, fy, px, py] of s.gimmicks.groves!) {
          expect(b.passable(pt(b.center.x + fx!, b.center.y + fy!), Mover.Walker)).toBe(true);
          expect(b.passable(pt(b.center.x + px!, b.center.y + py!), Mover.Walker)).toBe(true);
        }
      }
    }
    // Three guilds play the four-guild maze with a gate empty.
    expect(shrineFor("thornwood-maze", 3, 5).starts.length).toBe(3);
    expect(shrineFor("thornwood-maze", 3, 5).board).toBe(shrineFor("thornwood-maze", 4, 5).board);
  });

  it("a redrawn maze plays: fists in their groves, roamers out, bots moving, nothing thrown", () => {
    const s = shrineFor("thornwood-maze", 2, 4242);
    const specs: JoinSpec[] = [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }];
    const g = new Game(s, specs, 9, undefined, { bonfire: true, roundTicks: 1000 });
    expect(g.fists.length).toBe(3);
    expect(g.eyes.length).toBe(MAZE.roamers);
    const start = g.players.map((p) => ({ ...p.pos }));
    for (let i = 0; i < 150; i++) {
      for (const p of g.players) {
        const c = botCommand(g, p.id, BOT_HARD);
        if (c) g.command(p.id, c);
      }
      g.step();
    }
    expect(g.players.some((p, i) => cheb(p.pos, start[i]!) > 3)).toBe(true);
    expect(g.tokens.filter((t) => t.kind === "jump").length + g.players.filter((p) => p.items[0]?.kind === "jump").length).toBeGreaterThan(0);
  });

  describe("shifts during a round", () => {
    const mazes: [2 | 4, number][] = [[2, 0], [4, 0], [2, 4242], [4, 77]];
    const turnOf = (s: Shrine) => {
      const b = s.board, Wd = b.width, c = b.center, turns = s.teams > 2 ? 4 : 2;
      const one = (i: number) => {
        const x = i % Wd, y = Math.floor(i / Wd);
        return turns === 2 ? (2 * c.y - y) * Wd + (2 * c.x - x) : (c.y + (x - c.x)) * Wd + (c.x - (y - c.y));
      };
      return { turns, tiles: (l: number[]) => l.map(one).sort((p, q) => p - q), pt: (q: Pt) => { const k = one(q.y * Wd + q.x); return pt(k % Wd, Math.floor(k / Wd)); } };
    };
    const open = (g: Game, h: Game["hedges"][number]) => h.tiles.every((i) => g.board.tiles[i] === h.under);
    const shut = (g: Game, h: Game["hedges"][number]) => h.tiles.every((i) => g.board.tiles[i] === Tile.Wall || g.board.tiles[i] === Tile.Hedge);

    it("plans the same shifts on every guild's side: fire hedges by each hearth, gates in two groups, old hedges to thin", () => {
      for (const [teams, seed] of mazes) {
        const s = shrineFor("thornwood-maze", teams, seed), plan = mazePlan(s), turn = turnOf(s);
        expect(mazePlan(s)).toBe(plan);
        const count = (k: string) => plan.filter((h) => h.kind === k).length;
        expect(count("gate")).toBe(MAZE.gates * turn.turns);
        expect(count("old")).toBe(MAZE.thinMax * MAZE.thinPer * turn.turns);
        s.hearths.forEach((_, i) => expect(plan.filter((h) => h.hearth === i).length).toBe(MAZE.fireHedges));
        // The order the snapshot uses: thin, fire, gate, old.
        const order = ["thin", "fire", "gate", "old"];
        expect(plan.map((h) => order.indexOf(h.kind))).toEqual(plan.map((h) => order.indexOf(h.kind)).sort((p, q) => p - q));
        // No tile is in two hedges; all but the thin ones start as plain wall on plain floor.
        const all = plan.flatMap((h) => h.tiles);
        expect(new Set(all).size).toBe(all.length);
        for (const h of plan) if (h.kind !== "thin") expect(h.tiles.every((i) => s.board.tiles[i] === Tile.Wall) && h.under === Tile.Floor && h.tiles.length === 6).toBe(true);
        // Every hedge has its turned copy: same kind, same gate group, and a fire hedge by the turned hearth.
        const byKey = new Map(plan.map((h) => [h.tiles.join(","), h]));
        for (const h of plan) {
          const twin = byKey.get(turn.tiles(h.tiles).join(","));
          expect(twin?.kind).toBe(h.kind);
          expect(twin?.group).toBe(h.group);
          if (h.kind === "fire") expect(s.hearths[twin!.hearth!]).toEqual(turn.pt(s.hearths[h.hearth!]!));
        }
        // Fire hedges are near their hearth, and nothing shifts by a gate yard or a grove.
        const mid = (h: { tiles: number[] }) => pt(h.tiles[2]! % s.board.width, Math.floor(h.tiles[2]! / s.board.width));
        for (const h of plan.filter((p) => p.kind === "fire")) expect(Math.hypot(mid(h).x - s.hearths[h.hearth!]!.x, mid(h).y - s.hearths[h.hearth!]!.y)).toBeLessThanOrEqual(MAZE.fireReach);
        for (const h of plan.filter((p) => p.kind !== "thin")) for (const st of s.starts.flat()) expect(cheb(mid(h), st)).toBeGreaterThan(MAZE.shiftClear - 2);
      }
    });

    it("opens the hedges by the bonfire's hearth, and buds then shuts the ones it leaves", () => {
      const g = maze({ bonfire: true, roundTicks: 4000 });
      noRoamers(g);
      const s = g.shrine;
      const here = () => s.hearths.findIndex((q) => q.x === g.bonfireAt.x && q.y === g.bonfireAt.y);
      const fire = g.hedges.filter((h) => h.kind === "fire");
      still(g, 1);
      const first = here();
      expect(first).toBeGreaterThanOrEqual(0);
      for (const h of fire) expect(open(g, h)).toBe(h.hearth === first);
      for (const h of fire) if (h.hearth !== first) expect(shut(g, h)).toBe(true);
      // Held open by the fire, it reads -999; nothing buds.
      const idx = (h: (typeof fire)[number]) => g.hedges.indexOf(h);
      for (const h of fire.filter((f) => f.hearth === first)) expect(g.snapshot().hedges![idx(h)]).toBe(-999);
      // The fire sets off.
      let guard = 0;
      while (here() === first && guard++ < 1000) still(g, 1);
      const next = here();
      expect(next).not.toBe(first);
      const old = fire.filter((f) => f.hearth === first), now = fire.filter((f) => f.hearth === next);
      for (const h of now) expect(open(g, h)).toBe(true);
      // The old ones stay open for the warning, counting down, then shut.
      for (const h of old) expect(g.snapshot().hedges![idx(h)]).toBe(-MAZE.bud);
      still(g, MAZE.bud - 1);
      for (const h of old) {
        expect(open(g, h)).toBe(true);
        expect(g.snapshot().hedges![idx(h)]).toBe(-1);
      }
      still(g, 1);
      for (const h of old) {
        expect(shut(g, h)).toBe(true);
        expect(g.snapshot().hedges![idx(h)]).toBe(0);
      }
      for (const h of now) expect(open(g, h)).toBe(true);
    });

    it("opens and shuts the hedge gates on a beat, the two groups by turns", () => {
      const g = maze();
      noRoamers(g);
      const gates = g.hedges.filter((h) => h.kind === "gate");
      expect(new Set(gates.map((h) => h.group))).toEqual(new Set([0, 1]));
      expect(gatePhase(1, 0)).toEqual({ open: true, left: MAZE.gateOpen - 1 });
      expect(gatePhase(MAZE.gateOpen, 0)).toEqual({ open: false, left: MAZE.gateShut });
      expect(gatePhase(MAZE.gateOpen, 1).open).toBe(true);
      for (let k = 0; k < (MAZE.gateOpen + MAZE.gateShut) * 2 + 3; k++) {
        still(g, 1);
        const snap = g.snapshot();
        for (const h of gates) {
          const ph = gatePhase(g.tick, h.group!);
          expect(open(g, h)).toBe(ph.open);
          expect(shut(g, h)).toBe(!ph.open);
          // Open, it counts down to shutting (budding for the last MAZE.bud ticks); shut, it reads 0 and can't be cut.
          expect(snap.hedges![g.hedges.indexOf(h)]).toBe(ph.open ? -ph.left : 0);
        }
      }
    });

    it("never shuts a gap on anyone: a gate waits while someone or a wisp stands in it", () => {
      const g = maze();
      noRoamers(g);
      const h = g.hedges.find((x) => x.kind === "gate" && x.group === 0)!;
      still(g, 1);
      expect(open(g, h)).toBe(true);
      g.players[0]!.pos = at(h.tiles[0]!);
      still(g, MAZE.gateOpen + 5);
      expect(gatePhase(g.tick, 0).open).toBe(false);
      expect(open(g, h)).toBe(true);
      expect(g.snapshot().hedges![g.hedges.indexOf(h)]).toBe(-1);
      // A wisp in the gap holds it just the same.
      const w = g.wisps[0]!;
      w.pos = at(h.tiles[3]!);
      g.players[0]!.pos = shrine().starts[0]![0]!;
      still(g, 3);
      expect(open(g, h)).toBe(true);
      w.pos = shrine().starts[0]![0]!;
      still(g, 1);
      expect(gatePhase(g.tick, 0).open).toBe(false);
      expect(shut(g, h)).toBe(true);
      // Standing beside a shut gate doesn't cut it.
      const beside = h.tiles.map(at).flatMap((q) => DIRS.filter((d) => d.x === 0 || d.y === 0).map((d) => pt(q.x + d.x, q.y + d.y))).find((q) => g.board.passable(q, Mover.Walker))!;
      g.players[0]!.pos = beside;
      still(g, MAZE.cut + 2);
      expect(gatePhase(g.tick, 0).open).toBe(false);
      expect(shut(g, h)).toBe(true);
    });

    it("thins a few more old hedges on every side as the round goes on, and those can then be cut", () => {
      const g = maze({ roundTicks: 4000 });
      noRoamers(g);
      const old = g.hedges.filter((h) => h.kind === "old"), first = g.hedges.indexOf(old[0]!);
      const turn = turnOf(g.shrine);
      still(g, MAZE.thinEvery - 1);
      expect(g.hedgesThin).toBe(0);
      expect(g.snapshot().hedges!.length).toBe(first);
      expect(old.every((h) => shut(g, h) && h.tiles.every((i) => g.board.tiles[i] === Tile.Wall))).toBe(true);
      still(g, 1);
      const n = MAZE.thinPer * turn.turns;
      expect(g.hedgesThin).toBe(n);
      expect(g.snapshot().hedgesThin).toBe(n);
      expect(g.snapshot().hedges!.length).toBe(first + n);
      const thinned = old.slice(0, n);
      for (const h of thinned) expect(h.tiles.every((i) => g.board.tiles[i] === Tile.Hedge)).toBe(true);
      for (const h of old.slice(n)) expect(h.tiles.every((i) => g.board.tiles[i] === Tile.Wall)).toBe(true);
      // The same ones on each side.
      const keys = new Set(thinned.map((h) => h.tiles.join(",")));
      for (const h of thinned) expect(keys.has(turn.tiles(h.tiles).join(","))).toBe(true);
      // One of them cuts like any thin hedge.
      const h = thinned[0]!;
      const beside = h.tiles.map(at).flatMap((q) => DIRS.filter((d) => d.x === 0 || d.y === 0).map((d) => pt(q.x + d.x, q.y + d.y))).find((q) => g.board.passable(q, Mover.Walker))!;
      g.players[0]!.pos = beside;
      still(g, MAZE.cut);
      expect(open(g, h)).toBe(true);
      expect(g.snapshot().hedges![g.hedges.indexOf(h)]).toBeLessThan(0);
      // And the season comes round again, up to its limit.
      g.players[0]!.pos = shrine().starts[0]![0]!;
      still(g, MAZE.thinEvery * (MAZE.thinMax + 2));
      expect(g.hedgesThin).toBe(old.length);
      expect(g.snapshot().hedges!.length).toBe(g.hedges.length);
    });

    it("a player sees through a gap that is open, whatever the round's first board says", () => {
      const s = shrine(), g = maze();
      noRoamers(g);
      const h = g.hedges.find((x) => x.kind === "gate" && x.group === 0)!;
      still(g, 1);
      const cells = h.tiles.map(at), xs = cells.map((q) => q.x), ys = cells.map((q) => q.y);
      const wide = Math.max(...xs) - Math.min(...xs) === 2;
      // Stand on one face and look across to the lane on the other.
      const me = wide ? pt(xs[0]! + 1, Math.min(...ys) - 1) : pt(Math.min(...xs) - 1, ys[0]! + 1);
      const far = wide ? pt(me.x, Math.max(...ys) + 1) : pt(Math.max(...xs) + 1, me.y);
      g.players[0]!.pos = me;
      const snap = g.snapshot();
      const tiles = mazePlan(s).map((p) => p.tiles);
      // The first board (the client's) has wall there; the snapshot says the gate is down.
      const seen = sightOf(s.board, snap, tiles, 1)!;
      expect(seen[far.y * W + far.x]).toBe(1);
      still(g, MAZE.gateOpen);
      g.players[0]!.pos = me;
      expect(sightOf(s.board, g.snapshot(), tiles, 1)![far.y * W + far.x]).toBe(0);
      expect(sightOf(g.board, g.snapshot(), tiles, 1)![far.y * W + far.x]).toBe(0);
    });

    it("stays walkable from every gate and back, with nobody ever inside a hedge, through long rounds with bots", () => {
      for (const [teams, seed] of mazes) {
        const s = shrineFor("thornwood-maze", teams, seed);
        const specs: JoinSpec[] = Array.from({ length: teams }, (_, i) => ({ id: i + 1, guild: i as 0, name: `P${i}` }));
        const g = new Game(s, specs, 11 + seed, teams, { bonfire: true, roundTicks: 5000 });
        const start = g.players.map((p) => ({ ...p.pos }));
        const Wd = s.board.width;
        const states = new Set<string>();
        // Bots play two of the mazes; on the others everyone stands at their gate while the maze shifts.
        const bots = seed === 4242 || (teams === 4 && seed === 0), ticks = bots ? 330 : 700;
        for (let i = 0; i < ticks; i++) {
          if (bots)
            for (const p of g.players) {
              const c = botCommand(g, p.id, BOT_HARD);
              if (c) g.command(p.id, c);
            }
          g.step();
          for (const q of [...g.players.map((p) => p.pos), ...g.wisps.map((w) => w.pos), ...g.eyes.map((e) => e.pos)]) {
            const t = g.board.tiles[q.y * Wd + q.x];
            expect(t === Tile.Wall || t === Tile.Hedge).toBe(false);
          }
          // Whatever is open or shut, every guild can reach everywhere and get home.
          const key = g.hedges.map((h) => (h.solid ? "s" : h.downUntil ? "o" : "x")).join("");
          if (!states.has(key)) {
            states.add(key);
            expect(walksBothWays({ ...s, board: g.board })).toBe(true);
          }
        }
        expect(states.size).toBeGreaterThan(4);
        expect(g.hedgesThin).toBe(Math.floor(ticks / MAZE.thinEvery) * MAZE.thinPer * (teams > 2 ? 4 : 2));
        if (bots) expect(g.players.some((p, i) => cheb(p.pos, start[i]!) > 3)).toBe(true);
      }
    }, 60000);

    it("gives the same shifts for the same round, tick for tick", () => {
      const run = () => {
        const g = new Game(shrineFor("thornwood-maze", 2, 4242), duo, 5, 2, { bonfire: true, roundTicks: 3000 });
        const out: string[] = [];
        for (let i = 0; i < 320; i++) {
          g.step();
          out.push(g.snapshot().hedges!.join(","));
        }
        return out;
      };
      expect(run()).toEqual(run());
    });
  });

  it("each player is sent only what they can see", () => {
    const s = shrineFor("thornwood-maze", 2);
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 3);
    const whole = g.snapshot();
    const mine = g.snapshotFor(1, whole);
    const a = whole.players.find((p) => p.id === 1)!;
    // The rival starts across the maze: not sent. My own wisps all are; far rival wisps aren't.
    expect(mine.players.map((p) => p.id)).toEqual([1]);
    expect(mine.wisps.filter((w) => w.guild === 0).length).toBe(whole.wisps.filter((w) => w.guild === 0).length);
    expect(mine.wisps.length).toBeLessThan(whole.wisps.length);
    expect(mine.fists!.length).toBeLessThan(whole.fists!.length);
    // A rival wisp is sent only if it's in my sight, in the light of one of my own wisps, or by the fire.
    const fire = whole.bonfire;
    const own = whole.wisps.filter((w) => w.guild === 0);
    for (const w of mine.wisps)
      if (w.guild !== 0)
        expect(
          Math.min(
            Math.hypot(w.x - a.x, w.y - a.y) - SIGHT.high,
            ...own.map((o) => Math.hypot(w.x - o.x, w.y - o.y) - SIGHT.wisp),
            fire ? cheb(pt(w.x, w.y), pt(fire.x, fire.y)) - Math.ceil(fire.r) : 99,
          ),
        ).toBeLessThanOrEqual(1);
    // A wisp of mine lights 5 tiles round it, hedges or no.
    const lit = sightOf(s.board, whole, [], 1)!;
    const o = own.find((w) => Math.hypot(w.x - a.x, w.y - a.y) > SIGHT.high + SIGHT.wisp)!;
    expect(lit[o.y * s.board.width + o.x + SIGHT.wisp]).toBe(1);
    expect(lit[o.y * s.board.width + o.x + SIGHT.wisp + 2]).toBe(0);
    // Standing next to each other, they see one another.
    g.players[1]!.pos = pt(a.x + 1, a.y);
    expect(g.snapshotFor(1).players.length).toBe(2);
    // Other maps send everything.
    const e = new Game(shrineFor("ember-road", 2), [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 3);
    expect(e.snapshotFor(1).players.length).toBe(2);
  });

  it("a hedge blocks sight on the ground until it's cut", () => {
    const rows = ["XXXXXXX", "X.....X", "X..m..X", "X.....X", "XXXXXXX"];
    const b = new Board(7, 5, rows.flatMap((r) => [...r].map((c) => (c === "X" ? Tile.Wall : c === "m" ? Tile.Hedge : Tile.Floor))));
    const k = 2 * 7 + 3;
    expect(mazeSight(b, new Set(), pt(1, 2), [])[2 * 7 + 5]).toBe(0);
    expect(mazeSight(b, new Set([k]), pt(1, 2), [])[2 * 7 + 5]).toBe(1);
    expect(mazeSight(b, new Set(), pt(1, 2), [{ x: 5, y: 2, r: 0 }])[2 * 7 + 5]).toBe(1);
  });
});

describe("Lighthouse Point", () => {
  const harvest = { harvest: true, roundTicks: 900 };
  const at = (s: Shrine, x: number, y: number) => pt(s.board.center.x + x, s.board.center.y + y);
  // A walkable spot (from the centre) that fits, nearest the first dark island first.
  const find2 = (s: Shrine, fits: (x: number, y: number) => boolean): readonly [number, number] => {
    const [ix, iy] = s.gimmicks.harvest!.isles!.dark[0]!, c = s.board.center;
    for (let r = 0; r < 40; r++)
      for (let y = iy - r; y <= iy + r; y++)
        for (let x = ix - r; x <= ix + r; x++)
          if (Math.max(Math.abs(x - ix), Math.abs(y - iy)) === r && s.board.passable(pt(c.x + x, c.y + y), Mover.Walker) && fits(x, y)) return [x, y];
    throw new Error("no spot");
  };

  it("is islands in a sea, and every round's teleporters still let each guild reach everywhere", () => {
    const seen = new Set<string>();
    for (const teams of [2, 4])
      for (const seed of [0, 1, 2, 9, 31]) {
        const s = shrineFor("lighthouse-point", teams, seed);
        expect(reachesAll(s), `${teams} guilds, seed ${seed}`).toBe(true);
        expect(s.starts.length).toBe(teams);
        // Sea between the islands: the lighthouse island, a dark island and a home aren't joined on foot.
        expect(s.board.tile(at(s, 0, -50))).toBe(Tile.Water);
        expect(s.board.walkPath(at(s, 0, 0), s.starts[0]![0]!).length).toBe(0);
        seen.add(JSON.stringify(s.gimmicks.portals));
      }
    // Where they lead is drawn again each round.
    expect(seen.size).toBeGreaterThan(3);
  });

  it("plays one of four island sets each round: twelve islands of mixed sizes, scattered, not turned copies of each other", () => {
    // Every set turns up, about as often as the others.
    const count = [0, 0, 0, 0];
    for (let seed = 0; seed < 400; seed++) count[lighthouseSet(seed)]!++;
    for (const n of count) expect(n).toBeGreaterThan(70);
    // And the map a round plays is that round's set.
    const sets = new Set<string>();
    for (let seed = 1; seed <= 4; seed++) {
      const dark = shrineFor("lighthouse-point", 4, seed).gimmicks.harvest!.isles!.dark;
      expect(dark).toEqual(LIGHTHOUSE_SETS[lighthouseSet(seed)]!.dark);
      sets.add(JSON.stringify(dark));
    }
    expect(sets.size).toBe(4);
    for (const json of sets) {
      const dark = JSON.parse(json) as [number, number, number][];
      expect(dark.length).toBe(12);
      const sizes = dark.map(([, , r]) => r);
      expect(Math.max(...sizes)).toBeGreaterThanOrEqual(2 * Math.min(...sizes));
      // Not the same turned a quarter: few islands have a twin where a quarter-turn would put them.
      const twins = dark.filter(([x, y, r]) => dark.some(([u, v, q]) => Math.hypot(u + y, v - x) < 8 && Math.abs(q - r) <= 2));
      expect(twins.length, json).toBeLessThan(4);
    }
  }, 20000);

  it("has three teleporters on each dark island and home, four of them to the lighthouse island, and escapes home from its tiers", () => {
    for (const seed of [0, 4, 12]) {
      const s = shrineFor("lighthouse-point", 4, seed), plan = s.gimmicks.harvest!, isles = plan.isles!, c = s.board.center;
      // Which island a tile is on: a dark island by its number, a home by its corner.
      const portals = s.gimmicks.portals!, near = (x: number, y: number, isle: readonly number[]) => {
        const k = isles.dark.indexOf(isle as never);
        if (k >= 0) return quarterOf(plan, x - c.x, y - c.y) === ISLE0 + k;
        return Math.hypot(x - c.x - isle[0]!, y - c.y - isle[1]!) <= isle[2]! + 3;
      };
      expect(isles.dark.length).toBe(12);
      for (const isle of [...isles.dark, ...isles.homes]) expect(portals.filter(([x, y]) => near(x!, y!, isle)).length).toBe(3);
      const toLight = portals.filter(([, , tx, ty]) => Math.hypot(tx! - c.x, ty! - c.y) <= isles.light);
      expect(toLight.length).toBe(4);
      // ...each from a different dark island, never from a home.
      expect(new Set(toLight.map(([x, y]) => isles.dark.findIndex((d) => near(x!, y!, d)))).size).toBe(4);
      expect(toLight.some(([x, y]) => isles.homes.some((h) => near(x!, y!, h)))).toBe(false);
      // A home's three go to three different dark islands.
      for (const h of isles.homes) {
        const to = portals.filter(([x, y]) => near(x!, y!, h)).map(([, , tx, ty]) => isles.dark.findIndex((d) => near(tx!, ty!, d)));
        expect(new Set(to).size, `${to}`).toBe(3);
        expect(to.includes(-1)).toBe(false);
      }
      const escapes = s.gimmicks.escapes!;
      expect(escapes.length).toBeGreaterThanOrEqual(6);
      for (const [x, y] of escapes) expect(Math.hypot(x! - c.x, y! - c.y)).toBeLessThanOrEqual(isles.light);
    }
  });

  it("climbs the lighthouse island a tier at a time, only by its one staircase on each", () => {
    for (const seed of [0, 3, 8]) {
      const s = shrineFor("lighthouse-point", 4, seed), b = s.board, c = b.center;
      expect([b.level(at(s, 25, 0)), b.level(at(s, 15, 0)), b.level(at(s, 2, 2))]).toEqual([0, 1, 2]);
      // Round the whole edge of each tier there's one staircase, all in one piece, and the only way up is by it.
      const W = b.width;
      for (const [inner, lo, hi] of [[19, 0, 1], [10, 1, 2]] as const) {
        const stair: number[] = [];
        for (let y = -inner - 3; y <= inner + 3; y++)
          for (let x = -inner - 3; x <= inner + 3; x++) {
            const r = Math.hypot(x, y);
            if (r >= inner - 3 && r <= inner + 3 && b.tile(pt(c.x + x, c.y + y)) === Tile.Stair) stair.push((c.y + y) * W + c.x + x);
          }
        expect(stair.length, `seed ${seed} tier ${inner}`).toBeGreaterThan(0);
        const left = new Set(stair.slice(1)), open = [stair[0]!];
        while (open.length) {
          const k = open.pop()!;
          for (const d of DIRS) if (left.delete(k + d.y * W + d.x)) open.push(k + d.y * W + d.x);
        }
        expect(left.size, `seed ${seed} tier ${inner}: stairs in more than one place`).toBe(0);
        // Away from it, the tier's edge can't be stepped up.
        const [sx, sy] = [(stair[0]! % W) - c.x, Math.floor(stair[0]! / W) - c.y], away = Math.atan2(sy, sx) + Math.PI;
        const out = pt(Math.round(c.x + Math.cos(away) * (inner + 1)), Math.round(c.y + Math.sin(away) * (inner + 1)));
        const inn = pt(Math.round(c.x + Math.cos(away) * (inner - 2)), Math.round(c.y + Math.sin(away) * (inner - 2)));
        expect([b.level(out), b.level(inn)]).toEqual([lo, hi]);
        const path = b.walkPath(out, inn);
        expect(path.length, `seed ${seed} tier ${inner}`).toBeGreaterThan(0);
        expect(path.some((q) => b.tile(q) === Tile.Stair), `seed ${seed} tier ${inner}`).toBe(true);
      }
    }
  });

  it("takes a gatherer through a teleporter one way only, and an escape takes them home", () => {
    const s = shrineFor("lighthouse-point", 2, 5), W = s.board.width;
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 3, undefined, harvest);
    const p = g.players[0]!;
    const [x, y, tx, ty] = s.gimmicks.portals![0]!;
    // Walk onto it from beside it.
    const by = DIRS.map((d) => pt(x! + d.x, y! + d.y)).find((q) => s.board.passable(q, Mover.Walker) && !s.gimmicks.portals!.some(([a, b]) => a === q.x && b === q.y))!;
    p.pos = p.prev = by;
    g.command(1, { action: { kind: "walk", to: pt(x!, y!) } });
    g.step();
    expect([p.pos.x, p.pos.y]).toEqual([tx, ty]);
    // Its landing is no teleporter back.
    expect(s.gimmicks.portals!.some(([a, b]) => a === tx && b === ty)).toBe(false);
    const [ex, ey] = s.gimmicks.escapes![0]!;
    const off = DIRS.map((d) => pt(ex! + d.x, ey! + d.y)).find((q) => s.board.passable(q, Mover.Walker) && s.board.level(q) === s.board.level(pt(ex!, ey!)))!;
    p.pos = p.prev = off;
    g.command(1, { action: { kind: "walk", to: pt(ex!, ey!) } });
    g.step();
    expect(cheb(p.pos, s.starts[0]![0]!), `${p.pos.x - W},${p.pos.y}`).toBeLessThanOrEqual(2);
  });

  it("lets a mask hunt its own island, the one across the ring and the lighthouse island, and no other", () => {
    const s = shrineFor("lighthouse-point", 4, 0), plan = s.gimmicks.harvest!, isles = plan.isles!;
    const across = oppositeIsle(isles, ISLE0), other = [1, 2, 3].map((k) => ISLE0 + k).find((k) => k !== across)!;
    const [ox, oy] = isles.dark[0]!, [ax, ay] = isles.dark[across - ISLE0]!, [nx, ny] = isles.dark[other - ISLE0]!, [hx, hy] = isles.homes[0]!;
    // Across: the island most nearly on the far side of the lighthouse.
    const turn = (u: number, v: number) => Math.abs(Math.atan2(Math.sin(u - v), Math.cos(u - v)));
    expect(turn(Math.atan2(ay!, ax!), Math.atan2(-oy!, -ox!))).toBeLessThan(1.2);
    expect(quarterOf(plan, ox!, oy!)).toBe(ISLE0);
    expect([maskMay(plan, ox!, oy!, ISLE0), maskMay(plan, ax!, ay!, ISLE0), maskMay(plan, 3, 3, ISLE0)]).toEqual([true, true, true]);
    expect([maskMay(plan, nx!, ny!, ISLE0), maskMay(plan, hx!, hy!, ISLE0)]).toEqual([false, false]);
    // Choosing: a dark island is a choice, a quarter of Harvest Cross isn't.
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 3, undefined, harvest);
    const p = g.players[0]!;
    p.pos = p.prev = g.arches[0]!;
    g.command(1, { hv: { k: "arch", kind: "standard" } });
    g.step();
    expect(p.hv!.role).toBe("choosing");
    g.command(1, { hv: { k: "quarter", q: 1 } });
    g.step();
    expect(p.hv!.quarter).toBe(-1);
    g.command(1, { hv: { k: "quarter", q: ISLE0 + 2 } });
    g.step();
    expect(p.hv!.quarter).toBe(ISLE0 + 2);
  });

  it("sweeps a beam round once every 180 seconds that never lights the lighthouse island", () => {
    const s = shrineFor("lighthouse-point", 4, 5), plan = s.gimmicks.harvest!, isles = plan.isles!;
    // Straight up at the start, then round clockwise: a quarter lap later it points east.
    expect([inSweep(plan, 0, -60, 0), inSweep(plan, 60, 0, 0), inSweep(plan, -60, 0, 0)]).toEqual([true, false, false]);
    expect([inSweep(plan, 60, 0, SWEEP.lap / 4), inSweep(plan, 0, -60, SWEEP.lap / 4), inSweep(plan, 0, -60, SWEEP.lap)]).toEqual([true, false, true]);
    // Wider out at the edge than near the lighthouse island.
    const width = (r: number) => [...Array(40).keys()].filter((k) => inSweep(plan, k - 20, -r, 0)).length;
    expect(width(130)).toBeGreaterThan(width(35) + 6);
    // Never on the lighthouse island.
    for (let t = 0; t < SWEEP.lap; t += 5) expect(inSweep(plan, 0, -(isles.light - 1), t)).toBe(false);
    // The warning: what it will sweep in the next few seconds, not yet in it.
    expect([inSweep(plan, 10, -60, 0), inSweep(plan, 10, -60, 0, SWEEP.warn), inSweep(plan, 40, -60, 0, SWEEP.warn)]).toEqual([false, true, false]);
    // And the beam counts as light: not a mask's ground while it's there.
    expect([quarterOf(plan, 0, -60, 0), maskMay(plan, 0, -60, quarterOf(plan, 0, -60), 0)]).toEqual([-1, false]);
  });

  it("puts out a mask the beam reaches, as the beam and not a defender, unless it is under the sea on the drowned road", () => {
    const s = shrineFor("lighthouse-point", 4, 5), plan = s.gimmicks.harvest!, c = s.board.center;
    // A mask on the first dark island, standing still where it is, and another at that island's road end.
    const open = find2(s, (x, y) => quarterOf(plan, x, y) === ISLE0);
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 4, undefined, harvest);
    const p = g.players[0]!;
    p.pos = p.prev = pt(c.x + open[0], c.y + open[1]);
    p.hv = { ...p.hv!, role: "mask", kind: "needle", quarter: ISLE0, since: 0, face: 0, charge: null, eat: null, back: -1 };
    for (let t = 0; t < SWEEP.lap + 2 && p.hv.role === "mask"; t++) {
      p.hv.since = g.tick;
      g.step();
    }
    expect([p.hv.role, p.hv.swept, p.hv.by]).toEqual(["down", true, undefined]);
    // At the road end, just before the beam comes, it dives: under for ROAD.dive ticks, unseen, and it surfaces on the
    // island across, where the beam is a long way off. The beam passes over the road end while it's under.
    const end = g.roadEnd(ISLE0, PLAZA)!, across = oppositeIsle(plan.isles!, ISLE0);
    const g2 = new Game(s, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 4, undefined, harvest);
    const m = g2.players[0]!;
    m.pos = m.prev = end;
    m.hv = { ...m.hv!, role: "mask", kind: "needle", quarter: ISLE0, since: 0, face: 0, charge: null, eat: null, back: -1 };
    while (!inSweep(plan, end.x - c.x, end.y - c.y, g2.tick + 3)) (m.hv.since = g2.tick), g2.step();
    g2.command(1, { hv: { k: "dive", q: across } });
    g2.step();
    expect(m.hv.dive).toBeTruthy();
    // A rival sees nothing of it while it's under.
    expect(g2.snapshotFor(2).players.some((q) => q.id === 1)).toBe(false);
    for (let t = 0; t < ROAD.dive; t++) (m.hv.since = g2.tick), g2.step();
    expect(m.hv.role).toBe("mask");
    expect(m.hv.dive).toBeNull();
    expect(quarterOf(plan, m.pos.x - c.x, m.pos.y - c.y)).toBe(across);
    // It can't dive from away from the road, or to an island that isn't one of its three.
    const g3 = new Game(s, [{ id: 1, guild: 0, name: "A" }], 4, undefined, harvest);
    const f = g3.players[0]!;
    f.pos = f.prev = pt(c.x + open[0], c.y + open[1]);
    f.hv = { ...f.hv!, role: "mask", kind: "needle", quarter: ISLE0, since: 0, face: 0, charge: null, eat: null, back: -1 };
    g3.command(1, { hv: { k: "dive", q: across } });
    g3.step();
    expect(cheb(f.pos, end) > ROAD.reach ? f.hv.dive ?? null : null).toBeNull();
    f.pos = f.prev = end;
    const other = [...Array(12).keys()].map((k) => ISLE0 + k).find((q) => q !== ISLE0 && q !== across)!;
    g3.command(1, { hv: { k: "dive", q: other } });
    g3.step();
    expect(f.hv.dive ?? null).toBeNull();
  });

  it("has mask bots take the drowned road ahead of the beam, so few are caught", () => {
    const ps = ([0, 1, 2, 3] as const).flatMap((gd) => [1, 2].map((k) => ({ id: gd * 10 + k, guild: gd, name: `B${gd}${k}` })));
    // The bots' own dice are seeded here: left to chance, a round had anywhere from 2 to 13 dives and this test failed
    // about one run in three (measured over 8 rounds, 23 Dec).
    let dice = 12345;
    const rand = () => (dice = (dice * 1664525 + 1013904223) >>> 0) / 4294967296;
    let dives = 0, swept = 0, stints = 0;
    // Three rounds, since even with the dice seeded one round is a small sample.
    for (const seed of [2, 3, 4]) {
      const g = new Game(shrineFor("lighthouse-point", 4, seed), ps, 4, seed, harvest);
      const was = new Map<number, string>(), under = new Map<number, boolean>();
      for (let t = 0; t < 900; t++) {
        for (const p of ps) {
          const cmd = botCommand(g, p.id, BOT_HARD, rand);
          if (cmd) g.command(p.id, cmd);
        }
        g.step();
        for (const p of g.players) {
          const r = p.hv?.role ?? "";
          if (r === "mask" && was.get(p.id) !== "mask") stints++;
          if (r === "down" && was.get(p.id) === "mask" && p.hv!.swept) swept++;
          if (p.hv?.dive && !under.get(p.id)) dives++;
          was.set(p.id, r);
          under.set(p.id, !!p.hv?.dive);
        }
      }
    }
    expect(dives).toBeGreaterThan(3 * 4);
    expect(swept).toBeLessThan(stints / 3);
  }, 60000);

  it("gives each guild three wisps on every dark island and none on the lighthouse island, and brings a banked one back on the same island", () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = shrineFor("lighthouse-point", 4, seed), b = s.board, c = b.center, plan = s.gimmicks.harvest!;
      const g = new Game(s, ([0, 1, 2, 3] as const).map((gd) => ({ id: gd + 1, guild: gd, name: `G${gd}` })), 4, undefined, harvest);
      const ground = (q: Pt) => {
        const r = quarterOf(plan, q.x - c.x, q.y - c.y);
        return r >= ISLE0 ? `isle${r - ISLE0}` : r === PLAZA ? `tier${b.level(q)}` : "home";
      };
      const count = () => {
        const n = new Map<string, number>();
        for (const w of g.wisps) n.set(`${ground(w.pos)}/${w.guild}`, (n.get(`${ground(w.pos)}/${w.guild}`) ?? 0) + 1);
        return n;
      };
      const n = count();
      expect(g.wisps.length).toBe(4 * (12 * POINT_WISPS.isle + POINT_WISPS.home));
      for (let gd = 0; gd < 4; gd++) {
        for (let i = 0; i < 12; i++) expect(n.get(`isle${i}/${gd}`)).toBe(POINT_WISPS.isle);
        for (let t = 0; t < 3; t++) expect(n.get(`tier${t}/${gd}`)).toBeUndefined();
        expect(n.get(`home/${gd}`)).toBe(POINT_WISPS.home);
      }
      // Bank one of guild 0's on island 0: it lies on that island's brazier, and the next tick takes it in.
      const z = g.braziers.find((q) => q.isle === 0)!, w = g.wisps.find((q) => q.guild === 0 && ground(q.pos) === "isle0")!;
      w.pos = w.prev = z.pos;
      for (let t = 0; t < 3; t++) g.step();
      expect(g.isleTally[0]!.holder).toBe(0);
      expect(count().get("isle0/0")).toBe(POINT_WISPS.isle);
    }
  });

  it("keeps golden wisps on the lighthouse island, eight on any tier and one always on top, and fills a banked one's place 30 seconds on", () => {
    const tierSeen = [0, 0, 0];
    for (const seed of [1, 2, 3, 4]) {
      const s = shrineFor("lighthouse-point", 4, seed), b = s.board, c = b.center, plan = s.gimmicks.harvest!;
      // (The lobby's golden wisp setting is off: these are part of the map.)
      const g = new Game(s, ([0, 1, 2, 3] as const).map((gd) => ({ id: gd + 1, guild: gd, name: `G${gd}` })), 4, undefined, { ...harvest, golden: false });
      const gold = () => g.wisps.filter((w) => w.golden);
      for (let t = 0; t <= POINT_GOLD.first + 1; t++) g.step();
      const ALL = POINT_GOLD.count + POINT_GOLD.top;
      expect(gold().length).toBe(ALL);
      expect(gold().some((w) => b.level(w.pos) === 2)).toBe(true);
      for (const w of gold()) {
        expect(quarterOf(plan, w.pos.x - c.x, w.pos.y - c.y)).toBe(PLAZA);
        tierSeen[b.level(w.pos)]!++;
      }
      // (They are borrowed evenly: every guild gives one before any gives a second.)
      expect([0, 1, 2, 3].map((gd) => gold().filter((w) => w.guild === gd).length).sort()).toEqual([2, 2, 2, 3]);
      // Guild 1 banks one in the centre brazier: five points, three times over at the top.
      const top = g.braziers.find((z) => z.worth === FERRY.top)!, w = gold().find((q) => q.guild === 1)!, before = g.scores[1]!;
      w.pos = w.prev = top.pos;
      g.step();
      expect(g.scores[1]! - before).toBe(GOLDEN.value * FERRY.top);
      expect(w.golden).toBeFalsy();
      expect(quarterOf(plan, w.pos.x - c.x, w.pos.y - c.y)).toBeGreaterThanOrEqual(ISLE0);
      expect(gold().length).toBe(ALL - 1);
      for (let t = 0; t <= POINT_GOLD.gap + 1; t++) g.step();
      expect(gold().length).toBe(ALL);
      expect(gold().some((w) => b.level(w.pos) === 2)).toBe(true);
    }
    expect(Math.min(...tierSeen)).toBeGreaterThan(0);
  });

  it("keeps each island's dock and its drowned road well apart, on every island set", () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = shrineFor("lighthouse-point", 4, seed);
      s.gimmicks.harvest!.isles!.dark.forEach((_, i) => {
        const dock = dockOf(s, i)!, road = roadEnd(s, ISLE0 + i, PLAZA)!;
        expect(Math.hypot(dock.x - road.x, dock.y - road.y)).toBeGreaterThanOrEqual(20);
      });
    }
  });

  it("takes a diver, its bubbles and its view the whole of the drowned road in the time it is under", () => {
    const at = Array.from({ length: ROAD.dive + 1 }, (_, i) => roadDone(ROAD.dive - i));
    expect([at[0], at[ROAD.dive / 2], at[ROAD.dive]]).toEqual([0, 0.5, 1]);
    for (let i = 1; i < at.length; i++) expect(at[i]!).toBeGreaterThan(at[i - 1]!);
  });

  it("sets every end of the drowned road on dry ground, so its whole ring of stones shows, on every island set", () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = shrineFor("lighthouse-point", 4, seed), b = s.board;
      s.gimmicks.harvest!.isles!.dark.forEach((_, i) => {
        for (const e of [roadEnd(s, ISLE0 + i, PLAZA)!, roadEnd(s, PLAZA, ISLE0 + i)!])
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) expect(b.passable(pt(e.x + dx, e.y + dy), Mover.Walker)).toBe(true);
      });
    }
  });

  it("keeps the Ferry on the water all the way round, its hull clear of every shore but at a berth, on all four island sets", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 40 && seen.size < 4; seed++) {
      const s = shrineFor("lighthouse-point", 4, seed), sig = JSON.stringify(s.gimmicks.portals), b = s.board;
      if (seen.has(sig)) continue;
      seen.add(sig);
      const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 4, undefined, harvest), calls = g.ferryCalls;
      const land = (x: number, y: number, r: number) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const q = pt(Math.round(x) + dx, Math.round(y) + dy); if (b.inside(q) && b.tile(q) !== Tile.Water) return true; } return false; };
      const berths = calls.map((k) => ({ x: k.dock.x + k.out.x * FERRY.off, y: k.dock.y + k.out.y * FERRY.off }));
      for (let t = 0; t < SWEEP.lap; t += 0.5) {
        const f = ferryAt(b.center, calls, t)!;
        expect(land(f.x, f.y, 0)).toBe(false);
        if (f.docked < 0 && !berths.some((q) => Math.hypot(q.x - f.x, q.y - f.y) < FERRY.off + 4)) expect(land(f.x, f.y, FERRY.hull - 1)).toBe(false);
      }
      // One speed all the way round: no leg is sailed at more than half as fast again as the whole.
      const whole = calls.reduce((n, k) => n + k.run![k.run!.length - 1]!, 0) / (SWEEP.lap - calls.length * FERRY.wait);
      calls.forEach((k, i) => {
        const next = calls[(i + 1) % calls.length]!, gap = ((next.at - k.at + SWEEP.lap) % SWEEP.lap) - k.wait;
        expect(k.wait).toBe(FERRY.wait);
        expect(k.run![k.run!.length - 1]! / gap).toBeLessThan(whole * 1.5);
      });
    }
    expect(seen.size).toBe(4);
  });

  it("sends the Ferry round with the beam, calling once a lap at every dark island's dock", () => {
    const s = shrineFor("lighthouse-point", 4, 5), c = s.board.center;
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 4, undefined, harvest);
    const calls = g.ferryCalls;
    expect(calls.map((k) => k.isle).sort((a, b) => a - b)).toEqual(s.gimmicks.harvest!.isles!.dark.map((_, i) => i));
    calls.forEach((k, i) => {
      expect(k.wait).toBeGreaterThanOrEqual(2);
      expect(k.wait).toBeLessThanOrEqual(FERRY.wait);
      // It has left one dock, with a tick or more under way, before it is due at the next.
      const next = i + 1 < calls.length ? calls[i + 1]!.at : calls[0]!.at + SWEEP.lap;
      expect(next - k.at).toBeGreaterThan(k.wait);
      // And it waits beside that dock, on the lighthouse's side of it.
      const at = ferryAt(c, calls, k.at)!;
      expect(at.docked).toBe(i);
      expect(Math.hypot(at.x - k.dock.x, at.y - k.dock.y)).toBeLessThan(FERRY.off + 0.5);
    });
    // Over a lap it is docked exactly as long as its waits add up to.
    let docked = 0;
    for (let t = 0; t < SWEEP.lap; t++) if (ferryAt(c, calls, t)!.docked >= 0) docked++;
    expect(docked).toBe(calls.reduce((n, k) => n + k.wait, 0));
  });

  it("puts a wisp banked on a dark island on that island's tally, and pays its holder when the Ferry calls", () => {
    const s = shrineFor("lighthouse-point", 4, 5);
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 4, undefined, harvest);
    const call = g.ferryCalls[Math.floor(g.ferryCalls.length / 2)]!, z = g.braziers.find((k) => k.isle === call.isle)!, t = g.isleTally[call.isle]!;
    const bank = (guild: number) => {
      const w = g.wisps.find((k) => k.guild === guild)!;
      w.pos = w.prev = pt(z.pos.x + 1, z.pos.y);
      w.frozen = 0;
      g.step();
    };
    // Well before the Ferry is due there.
    while ((g.tick + 20) % SWEEP.lap > call.at) g.step();
    expect([t.holder, t.tally]).toEqual([-1, 0]);
    bank(0);
    expect([t.holder, t.tally, g.scores[0]]).toEqual([0, FERRY.claim, 0]);
    bank(0);
    expect([t.holder, t.tally]).toEqual([0, FERRY.claim * 2]);
    // A rival's wisp wears it down, and at nothing the island is neutral; their next claims it.
    bank(1);
    bank(1);
    expect([t.holder, t.tally]).toEqual([-1, 0]);
    bank(1);
    expect([t.holder, t.tally, g.scores[1]]).toEqual([1, FERRY.claim, 0]);
    // The Ferry calls: the holder is paid the island's value, and the island is neutral again with a new value drawn.
    const value = t.value;
    expect(value).toBeGreaterThanOrEqual(FERRY.value[0]);
    expect(value).toBeLessThanOrEqual(FERRY.value[1]);
    while (g.tick % SWEEP.lap !== call.at) g.step();
    expect(g.scores).toEqual([0, value, 0, 0]);
    expect([t.holder, t.tally]).toEqual([-1, 0]);
    expect(g.snapshot().harvest!.ferry!.paid).toEqual([{ isle: call.isle, guild: 1, points: value }]);
    expect(g.snapshot().harvest!.isles![call.isle]).toEqual([-1, 0, t.value]);
    // Homes pay nothing on this map, and the brazier under the lighthouse pays three at once.
    const home = g.braziers.find((k) => k.home === 0)!, top = g.braziers.find((k) => cheb(k.pos, s.board.center) <= 1)!;
    expect([home.worth, top.worth, top.isle]).toEqual([0, FERRY.top, undefined]);
    const w = g.wisps.find((k) => k.guild === 0)!;
    w.pos = w.prev = pt(top.pos.x + 1, top.pos.y);
    g.step();
    expect(g.scores[0]).toBe(FERRY.top);
  });

  it("carries a gatherer who boards at a dock to the next island, out of every mask's reach, with the wisp they hold", () => {
    const s = shrineFor("lighthouse-point", 4, 5), plan = s.gimmicks.harvest!, c = s.board.center;
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 4, undefined, harvest);
    const p = g.players[0]!, from = g.ferryCalls[2]!, to = g.ferryCalls[3]!;
    // Nobody boards a Ferry that isn't in.
    p.pos = p.prev = from.dock;
    while (g.ferryDock()) g.step();
    g.command(1, { hv: { k: "board" } });
    g.step();
    expect(p.hv!.role).toBe("gatherer");
    while (g.ferryDock() !== from) (p.pos = p.prev = from.dock), g.step();
    const w = g.wisps.find((k) => k.guild === 0)!;
    w.pos = w.prev = pt(from.dock.x, from.dock.y);
    w.holder = 1;
    g.command(1, { hv: { k: "board" } });
    g.step();
    expect(p.hv!.role).toBe("aboard");
    // Everyone sees who is on the Ferry, and the wisp aboard; a mask may not come by the dock while its lamp is there.
    expect(g.snapshotFor(2).players.some((q) => q.id === 1 && q.hv?.role === "aboard")).toBe(true);
    expect(g.snapshot().harvest!.ferry!.cargo).toEqual([w.id]);
    expect(g.ferryLit(from.dock)).toBe(true);
    while (g.ferryDock() !== to) g.step();
    expect(samePt(p.pos, to.dock)).toBe(true);
    expect(samePt(w.pos, to.dock)).toBe(true);
    g.command(1, { hv: { k: "alight" } });
    g.step();
    expect(p.hv!.role).toBe("gatherer");
    expect(quarterOf(plan, p.pos.x - c.x, p.pos.y - c.y)).toBe(ISLE0 + to.isle);
    expect(g.snapshot().harvest!.ferry!.cargo).toEqual([]);
    expect(cheb(w.pos, to.dock)).toBeLessThanOrEqual(3);
  });

  it("Lighthouse Point: power-ups appear on the dark islands and the lighthouse island, not only at the homes", () => {
    const s = shrineFor("lighthouse-point", 4, 5), c = s.board.center, plan = s.gimmicks.harvest!;
    const g = new Game(s, [1, 2, 3, 4].map((id) => ({ id, guild: (id - 1) as 0 | 1 | 2 | 3, name: "P" + id })), 4, undefined, { harvest: true, powerups: true, roundTicks: 3000 });
    const seen = new Set<number>(), far: number[] = [];
    for (let t = 0; t < 900; t++) {
      g.step();
      for (const k of g.tokens) {
        seen.add(quarterOf(plan, k.x - c.x, k.y - c.y));
        far.push(Math.min(...s.starts.map((st) => Math.hypot(st[0]!.x - k.x, st[0]!.y - k.y))));
        // (Never on a teleporter stone or in the sea.)
        expect(s.board.passable(pt(k.x, k.y), Mover.Walker)).toBe(true);
      }
    }
    expect(seen.has(PLAZA)).toBe(true);
    expect([...seen].filter((q) => q >= ISLE0).length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...far)).toBeGreaterThan(40);
  });

  it("calls up one more nightshade for every ten points banked on the lighthouse island in the last 30 seconds, and lets them go as the tab falls", () => {
    const s = shrineFor("lighthouse-point", 4, 5), b = s.board, c = b.center;
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 4, undefined, harvest);
    const base = g.standers.length, extras = () => g.standers.filter((k) => k.extra).length;
    // A golden wisp banked at the centre brazier: 15 points, so one more.
    for (let t = 0; t < 12; t++) g.step();
    const top = g.braziers.find((z) => cheb(z.pos, c) <= 1)!, gold = g.wisps.find((w) => w.golden)!;
    const p = g.players[0]!;
    gold.guild = 0;
    gold.pos = gold.prev = pt(top.pos.x + 1, top.pos.y);
    p.pos = p.prev = s.starts[0]![0]!;
    const before = g.scores[0]!;
    g.step();
    expect(g.scores[0]! - before).toBe(GOLDEN.value * FERRY.top);
    g.step();
    expect([g.standers.length, extras()]).toEqual([base + 1, 1]);
    // It follows the same rules, on a tier of its own, and is gone once the 30 seconds are up.
    const extra = g.standers.find((k) => k.extra)!;
    expect(b.passable(extra.home, Mover.Walker)).toBe(true);
    for (let t = 0; t < SHADES.tab + 2; t++) g.step();
    expect([g.standers.length, extras()]).toEqual([base, 0]);
  });

  it("moves a nightshade one tile every two ticks toward a gatherer it sees", () => {
    const s = shrineFor("lighthouse-point", 4, 5), b = s.board;
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 4, undefined, harvest);
    const shade = g.standers[0]!, tier = b.level(shade.pos), start = shade.pos;
    const spots: Pt[] = [];
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const q = pt(start.x + dx, start.y + dy); if (b.inside(q) && b.passable(q, Mover.Walker) && b.level(q) === tier && Math.round(Math.hypot(dx, dy)) === 7) spots.push(q); }
    const prey = g.players[0]!, at = spots[0]!;
    let steps = 0;
    for (let i = 0; i < 6; i++) {
      prey.pos = prey.prev = at;
      const was = shade.pos;
      g.step();
      if (shade.pos.x !== was.x || shade.pos.y !== was.y) steps++;
      expect(Math.max(Math.abs(shade.pos.x - was.x), Math.abs(shade.pos.y - was.y))).toBeLessThanOrEqual(1);
    }
    expect(steps).toBe(3);
  });

  it("has nightshades ignore every offspring on the lighthouse island, a guild's mask and an Evil Eye's alike", () => {
    for (const evil of [false, true]) {
      const s = shrineFor("lighthouse-point", 4, 5), b = s.board;
      const g = new Game(s, [{ id: 1, guild: 0, name: "A" }, { id: 2, guild: 1, name: "B" }], 4, undefined, harvest);
      const shade = g.standers[0]!, tier = b.level(shade.pos), gap = (q: Pt) => Math.hypot(q.x - shade.pos.x, q.y - shade.pos.y);
      const open = (d: number, q: Pt) => b.inside(q) && b.passable(q, Mover.Walker) && b.level(q) === tier && Math.round(gap(q)) === d;
      const ring = (d: number) => { const out: Pt[] = []; for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) { const q = pt(shade.pos.x + dx, shade.pos.y + dy); if (open(d, q)) out.push(q); } return out; };
      // A gatherer it would come for, and an offspring nearer still on the same side.
      const prey = g.players[0]!, at = ring(5)[0]!, by = ring(3).sort((x, y) => Math.hypot(x.x - at.x, x.y - at.y) - Math.hypot(y.x - at.x, y.y - at.y))[0]!;
      prey.pos = prey.prev = at;
      if (evil) g.eyes.push({ ...({} as (typeof g.eyes)[number]), id: 99, guild: 1, pos: by, prev: by, wakeAt: g.tick + 999, until: g.tick + 999, warn: null, warnUntil: 0, nextJump: g.tick + 999, face: 0 });
      else { const m = g.players[1]!; m.hv = { ...m.hv!, role: "mask" }; m.pos = m.prev = by; }
      const start = shade.pos;
      g.step();
      // It comes on for the gatherer as if the offspring were not there.
      expect(shade.out).toBe(false);
      expect(Math.hypot(at.x - shade.pos.x, at.y - shade.pos.y)).toBeLessThan(Math.hypot(at.x - start.x, at.y - start.y));
    }
  });

  it("keeps nightshades on each tier of the lighthouse island: one that reaches a gatherer strikes once and comes back elsewhere, and none strikes a defender", () => {
    const s = shrineFor("lighthouse-point", 4, 5), b = s.board;
    const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 4, undefined, harvest);
    expect([0, 1, 2].map((tier) => g.standers.filter((k) => b.level(k.home) === tier).length)).toEqual([...SHADES.tiers]);
    expect(g.standers.length).toBe(4);
    const p = g.players[0]!, struck = g.standers[1]!, post = struck.home, tier = b.level(post);
    const beside = DIRS.map((d) => pt(struck.pos.x + d.x, struck.pos.y + d.y)).find((q) => b.passable(q, Mover.Walker) && b.level(q) === tier)!;
    g.scores[0] = SHADES.hit + 2;
    p.pos = p.prev = beside;
    g.step();
    // One strike, and it is gone.
    expect(g.scores[0]).toBe(2);
    expect(struck.out).toBe(true);
    g.step();
    expect(g.scores[0]).toBe(2);
    for (let t = 0; t <= SHADES.back; t++) g.step();
    // Back on its own tier, somewhere else, far from the gatherer it struck.
    expect(struck.out).toBe(false);
    expect(b.level(struck.home)).toBe(tier);
    expect(Math.hypot(struck.home.x - post.x, struck.home.y - post.y)).toBeGreaterThan(3);
    expect(Math.hypot(struck.home.x - p.pos.x, struck.home.y - p.pos.y)).toBeGreaterThanOrEqual(SHADES.far);
    // (Never below nothing.)
    const shade = g.standers[0]!;
    g.scores[0] = 2;
    p.pos = p.prev = DIRS.map((d) => pt(shade.pos.x + d.x, shade.pos.y + d.y)).find((q) => b.passable(q, Mover.Walker) && b.level(q) === b.level(shade.pos))!;
    g.step();
    expect(g.scores[0]).toBe(0);
    for (let t = 0; t <= SHADES.back + 1; t++) (p.pos = p.prev = s.starts[0]![0]!), g.step();
    // A defender puts out the one it comes up to, and it is back at its post a few ticks later.
    g.scores[0] = 5;
    p.hv = { ...p.hv!, defUntil: g.tick + 50, flames: 3 };
    p.pos = p.prev = DIRS.map((d) => pt(shade.pos.x + d.x, shade.pos.y + d.y)).find((q) => b.passable(q, Mover.Walker))!;
    g.step();
    expect(shade.out).toBe(true);
    expect(g.scores[0]).toBe(5);
    p.pos = p.prev = s.starts[0]![0]!;
    for (let t = 0; t <= SHADES.back; t++) g.step();
    // (Lit again at its post. With nobody in sight it drifts, so by now it may have taken one step from it.)
    expect([shade.out, cheb(shade.pos, shade.home) <= 1]).toEqual([false, true]);
  });

  it("gives a bot a way from home to the lighthouse by a chain of teleporters, and back by an escape", () => {
    for (const seed of [0, 6]) {
      const s = shrineFor("lighthouse-point", 4, seed);
      const g = new Game(s, [{ id: 1, guild: 0, name: "A" }], 3, undefined, harvest);
      const home = s.starts[0]![0]!, top = s.board.center;
      const there = harvestWay(g, home, top, 0);
      expect(there.hop, `seed ${seed}`).not.toBeNull();
      expect(there.ticks).toBeLessThan(200);
      expect(Number.isFinite(harvestWay(g, top, home, 0).ticks)).toBe(true);
    }
  });
});

describe("one-tile torches", () => {
  const maps = allShrines().filter((d) => shrineFor(d.id, 2, 1).hearths.length > 0);
  const flood = (s: Shrine) => {
    const W = s.board.width, from = s.starts.map((q) => q[0]!), seen = new Set(from.map((p) => p.y * W + p.x));
    for (const p of from)
      for (const d of DIRS) {
        const q = pt(p.x + d.x, p.y + d.y), k = q.y * W + q.x;
        if (!seen.has(k) && s.board.canStep(p, d.x, d.y, Mover.Walker)) (seen.add(k), from.push(q));
      }
    return seen;
  };

  it.each([2, 3, 4])("can't be walked onto on any Bonfire or Dark Harvest map, and shut nothing else off, with %i guilds", (teams) => {
    expect(maps.length).toBeGreaterThanOrEqual(6);
    for (const d of maps.filter((m) => m.maxGuilds >= teams)) {
      const s = shrineFor(d.id, teams, 1), b = s.board, W = b.width;
      const single = s.hearths.filter((h) => b.tile(h) !== Tile.Brazier);
      expect(single.length, d.id).toBeGreaterThanOrEqual(4);
      for (const h of single) {
        expect(b.passable(h, Mover.Walker), `${d.id} ${h.x},${h.y}`).toBe(false);
        // Wisps and sight cross it as before.
        expect(b.passable(h, Mover.Wisp) && b.passable(h, Mover.Sight), `${d.id} ${h.x},${h.y}`).toBe(true);
      }
      const shut = flood(s), torches = b.torches;
      b.torches = null;
      const open = flood(s);
      b.torches = torches;
      expect([...open].filter((k) => !shut.has(k) && !torches!.has(k)).map((k) => [k % W, Math.floor(k / W)]), d.id).toEqual([]);
    }
  });

  it("stop someone told to walk onto one beside it, items on or off, and take a wisp pulled across them", () => {
    for (const powerups of [false, true]) {
      const g = new Game(shrineFor("dark-harvest", 2, 5), duo, 3, undefined, { harvest: true, roundTicks: 5000, powerups });
      const p = g.players[0]!, z = g.braziers.find((q) => q.home === -1 && q.worth > 0 && g.board.tile(q.pos) !== Tile.Brazier && [-3, -2, -1, 1, 2, 3, 4].every((dx) => g.board.passable(pt(q.pos.x + dx, q.pos.y), Mover.Walker)))!.pos;
      p.pos = p.prev = pt(z.x + 3, z.y);
      g.command(p.id, { action: { kind: "walk", to: z } });
      for (let i = 0; i < 6; i++) (g.step(), expect(samePt(p.pos, z)).toBe(false));
      expect(cheb(p.pos, z)).toBe(1);
      // From across the torch, a pull still brings a wisp in.
      p.pos = p.prev = pt(z.x + 2, z.y);
      const w = g.wisps.find((q) => q.guild === 0)!, was = g.scores[0]!;
      w.pos = w.prev = pt(z.x - 3, z.y);
      p.mode = "pull";
      g.command(p.id, { action: { kind: "staff", wisp: w.id } });
      for (let i = 0; i < 6; i++) g.step();
      expect(g.scores[0]!).toBeGreaterThan(was);
    }
  });
});
