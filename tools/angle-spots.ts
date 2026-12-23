// Finds angle spots for the Bonfire maps that are drawn whole (Six Hearths, Ember Road, Aqueduct Courts) and prints them
// as the lists in src/engine/angleMarks.ts. Run it again if one of those maps' ground changes:
//   npx tsx tools/angle-spots.ts > src/engine/angleMarks.ts
import { BONFIRE, gustLanes, steamVents } from "../src/engine/game.js";
import { ANGLE_SHAPES, layAngle, markCopies, stepsFrom, torchGround, type AngleKind, type AngleMark, type AngleSpot, type AngleShape } from "../src/engine/angles.js";
import { Board, cheb, Mover, pt, Tile, type Pt } from "../src/engine/board.js";
import { shrineFor } from "../src/engine/maps.js";

/** The boards. `fold`: how each is the same from its guilds' sides (see `markCopies`). */
const MAPS: { id: string; teams: number; fold: "half" | "mirror" | "quarter"; stone: Tile; perHearth: number }[] = [
  { id: "six-hearths", teams: 2, fold: "half", stone: Tile.Rock, perHearth: 3 },
  { id: "six-hearths", teams: 4, fold: "quarter", stone: Tile.Rock, perHearth: 3 },
  { id: "ember-road", teams: 2, fold: "half", stone: Tile.Rock, perHearth: 3 },
  { id: "ember-road", teams: 4, fold: "quarter", stone: Tile.Rock, perHearth: 3 },
  { id: "aqueduct-courts", teams: 2, fold: "mirror", stone: Tile.Rock, perHearth: 3 },
  { id: "aqueduct-courts", teams: 4, fold: "quarter", stone: Tile.Rock, perHearth: 3 },
];

const only = process.argv[2];
const out: string[] = [];
for (const m of MAPS) {
  if (only && only !== `${m.id}:${m.teams}`) continue;
  const s = shrineFor(m.id, m.teams), src = s.board, W = src.width, c = src.center;
  const fresh = () => {
    const b = new Board(W, src.height, [...src.tiles]);
    b.gentle = src.gentle;
    for (const a of s.angles ?? []) for (const p of a.blocks) b.tiles[p.y * W + p.x] = Tile.Floor;
    return b;
  };
  const board = fresh();
  // Ember Road: steam hides whatever is in it, so every spot has to work with all the vents puffing at once.
  const steam = s.gimmicks.steam;
  if (steam) {
    const fog = (board.fog = new Uint8Array(W * src.height));
    for (const v of steamVents(c, steam, s.teams))
      for (let y = Math.floor(v.y - steam.r); y <= v.y + steam.r; y++)
        for (let x = Math.floor(v.x - steam.r); x <= v.x + steam.r; x++) if (board.inside(pt(x, y)) && Math.hypot(x - v.x, y - v.y) <= steam.r) fog[y * W + x] = 1;
  }
  // Ground that has to stay clear: lanes the embers blow down, the caravan's road, set pieces, the gates' yards.
  const keep = new Set<number>();
  const hold = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) keep.add((Math.round(y) + dy) * W + Math.round(x) + dx);
  };
  if (s.gimmicks.gusts) for (const l of gustLanes(board, s.hearths, s.gimmicks.gusts)) for (const p of l.spine) hold(p.x, p.y, 1);
  const route = s.gimmicks.caravan?.route ?? [];
  route.forEach(([x, y], i) => {
    const [x2, y2] = route[(i + 1) % route.length]!, n = Math.max(Math.abs(x2! - x!), Math.abs(y2! - y!));
    for (let k = 0; k <= n; k++) hold(c.x + x! + ((x2! - x!) * k) / (n || 1), c.y + y! + ((y2! - y!) * k) / (n || 1), 1);
  });
  for (const d of s.dress) hold(c.x + d.x, c.y + d.y, 1);
  for (const st of s.starts) hold(st[0]!.x, st[0]!.y, 9);
  const field = new Set([...s.spawnField, ...(s.angles ?? []).flatMap((a) => a.blocks)].map((p) => p.y * W + p.x)), market = new Set(s.farField.map((p) => p.y * W + p.x));
  const torches = new Set(s.hearths.map((p) => p.y * W + p.x));
  /** Steps from each gate to each hearth's side, and how much ground can be reached. */
  const walks = (b: Board) => s.starts.map((st) => {
    const d = stepsFrom(b, torches, [st[0]!], 9999);
    return [d.size, ...s.hearths.map((h) => Math.min(...[-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => d.get((h.y + dy) * W + h.x + dx) ?? 9999))))];
  });
  const before = walks(board);
  const byHearth = new Map<string, { marks: AngleMark[]; spots: AngleSpot[] }[]>();
  const seen = new Set<number>();
  for (const h of s.hearths) {
    if (seen.has(h.y * W + h.x)) continue;
    // The hearths this one turns onto get the same spots, turned.
    for (const [, , x, y] of markCopies(["lie", 0, h.x - c.x, h.y - c.y], m.fold)) seen.add((c.y + y) * W + c.x + x);
    const list: { marks: AngleMark[]; spots: AngleSpot[] }[] = [];
    for (const kind of [...Object.keys(ANGLE_SHAPES), "lie"] as AngleKind[])
      for (let turn = 0; turn < (kind === "lie" ? 1 : 8); turn++)
        for (let y = h.y - 11; y <= h.y + 11; y++)
          for (let x = h.x - 11; x <= h.x + 11; x++) {
            const i = y * W + x;
            if (cheb(pt(x, y), h) < 6 || !field.has(i) || market.has(i) || s.hearths.some((o) => o !== h && cheb(o, pt(x, y)) <= 8)) continue;
            const marks = markCopies([kind, turn, x - c.x, y - c.y], m.fold), spots: AngleSpot[] = [];
            const b = board, was = b.tiles.slice();
            let ok = true;
            for (const mark of marks) {
              const at = pt(c.x + mark[2], c.y + mark[3]);
              const fire = s.hearths.reduce((p, q) => (cheb(q, at) < cheb(p, at) ? q : p));
              const spot = layAngle(torchGround(b, s.hearths, fire, BONFIRE.radius), mark, m.stone);
              if (!spot || spot.blocks.some((p) => keep.has(p.y * W + p.x) || market.has(p.y * W + p.x))) { ok = false; break; }
              spots.push(spot);
            }
            // Every guild's has to be as good as the others'.
            ok &&= spots.every((q) => q.saves === spots[0]!.saves && q.stands.length === spots[0]!.stands.length);
            if (ok && kind !== "lie") {
              const after = walks(b), n = spots[0]!.blocks.length * marks.length;
              ok = after.every((w, t) => w[0]! >= before[t]![0]! - n && w.every((d, k) => k === 0 || d <= before[t]![k]! + 1));
            }
            for (let k = 0; k < was.length; k++) b.tiles[k] = was[k]!;
            if (ok) list.push({ marks, spots });
          }
    byHearth.set(`${h.x - c.x},${h.y - c.y}`, list);
  }
  // Take a familiar one, a new one and one of either at each hearth, spreading the shapes over the map.
  const used = new Map<AngleKind, number>(), taken: Pt[] = [], picks: AngleMark[] = [];
  const count: string[] = [];
  for (const [h, list] of byHearth) {
    let n = 0;
    for (let k = 0; k < m.perHearth; k++) {
      const familiar = (a: AngleKind) => a !== "lie" && a !== "notch" && !!(ANGLE_SHAPES[a] as AngleShape).from;
      const room = list.filter((l) => l.spots.every((sp) => [sp.at, ...sp.blocks].every((p) => taken.every((q) => cheb(p, q) >= 4))));
      const want = room.filter((l) => k > 1 || familiar(l.marks[0]![0]) === (k === 0));
      const score = (l: (typeof list)[number]) => (used.get(l.marks[0]![0]) ?? 0) * 10 - l.spots[0]!.saves + l.spots[0]!.stands.length * 0.5;
      const best = (want.length ? want : room).sort((p, q) => score(p) - score(q))[0];
      if (!best) continue;
      used.set(best.marks[0]![0], (used.get(best.marks[0]![0]) ?? 0) + 1);
      for (const sp of best.spots) taken.push(sp.at, ...sp.blocks);
      picks.push(...best.marks);
      n++;
    }
    const kinds = new Map<string, number>();
    for (const l of list) kinds.set(l.marks[0]![0], (kinds.get(l.marks[0]![0]) ?? 0) + 1);
    count.push(`${h}: ${n} of ${[...kinds].map(([a, b]) => `${a} ${b}`).join(", ") || "none"}`);
  }
  console.error(`${m.id} ${m.teams}\n  ${count.join("\n  ")}`);
  out.push(`  "${m.id}~${m.teams}": ${JSON.stringify(picks)},`);
}
if (!only)
  console.log(`// Made by tools/angle-spots.ts. Change the search there and run it again; do not edit this file by hand.
import type { AngleMark } from "./angles.js";

/** The angle spots of the Bonfire maps that are drawn whole, by map and board ("~2" for two guilds, "~4" for three and four). */
export const ANGLE_MARKS: Record<string, readonly AngleMark[]> = {
${out.join("\n")}
};`);
else console.log(out.join("\n"));
