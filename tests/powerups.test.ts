import { describe, expect, it } from "vitest";
import { Tile, pt } from "../src/engine/board.js";
import { Game, type JoinSpec } from "../src/engine/game.js";
import { buildShrine, type Shrine } from "../src/engine/maps.js";
import { POWER, type PowerKind } from "../src/engine/powerups.js";

/** An empty 27x27 shrine: the brazier in the middle, Dawn starts west, Dusk east. */
function openShrine(): Shrine {
  const rows = Array.from({ length: 27 }, (_, y) => (y === 0 || y === 26 ? "#".repeat(27) : "#" + ".".repeat(25) + "#"));
  const shrine = buildShrine({ id: "t", name: "t", blurb: "", rows: rows.slice(0, 14), scale: 1, rings: [] });
  shrine.wispSpawns = [[pt(13, 3)], [pt(13, 23)]];
  // Four spots, each the same walk from both starts.
  shrine.spawnField = [pt(13, 3), pt(13, 23), pt(13, 5), pt(13, 21)];
  shrine.starts = [[pt(3, 13)], [pt(23, 13)]];
  return shrine;
}

const duo: JoinSpec[] = [
  { id: 1, guild: 0, name: "A" },
  { id: 2, guild: 1, name: "B" },
];

function game(wisps = 1) {
  return new Game(openShrine(), duo, 7, wisps, { powerups: true });
}

const give = (g: Game, id: number, kind: PowerKind) => {
  g.players.find((p) => p.id === id)!.item = { kind, until: g.tick + POWER.hold };
};
const player = (g: Game, id: number) => g.players.find((p) => p.id === id)!;

describe("power-ups", () => {
  it("are off unless the room turns them on", () => {
    const g = new Game(openShrine(), duo, 7);
    for (let i = 0; i < 40; i++) g.step();
    expect(g.snapshot().power).toBeUndefined();
    expect(g.tokens).toEqual([]);
  });

  it("put a token on a fair spot at tick 20, and stepping on it fills the inventory", () => {
    const g = game();
    for (let i = 0; i < POWER.firstToken; i++) g.step();
    expect(g.tokens.length).toBe(1);
    const t = g.tokens[0]!;
    // Both spawn spots are 10 steps from each start on this shrine.
    expect([13]).toContain(t.x);
    const a = player(g, 1);
    a.pos = pt(t.x, t.y - 1);
    g.command(1, { action: { kind: "walk", to: pt(t.x, t.y) } });
    g.step();
    expect(a.item?.kind).toBe(t.kind);
    expect(g.tokens.length).toBe(0);
    // The item waits 45 s, then expires.
    for (let i = 0; i < POWER.hold; i++) g.step();
    expect(a.item).toBeNull();
  });

  it("let a token fade after 30 ticks and bring the next 15 ticks later", () => {
    const g = game();
    for (let i = 0; i < POWER.firstToken; i++) g.step();
    const first = g.tokens[0]!;
    for (let i = 0; i < POWER.tokenLife; i++) g.step();
    expect(g.tokens).toEqual([]);
    for (let i = 0; i < POWER.tokenGap; i++) g.step();
    expect(g.tokens.length).toBe(1);
    expect(g.tokens[0]!.kind).not.toBe(first.kind);
  });

  it("Earth Wall: a wall nobody passes, gone after 15 s", () => {
    const g = game();
    give(g, 1, "wall");
    const at = pt(5, 13);
    g.command(1, { use: { at } });
    g.step();
    expect(g.board.tile(at)).toBe(Tile.Wall);
    expect(player(g, 1).item).toBeNull();
    for (let i = 0; i < POWER.wall; i++) g.step();
    expect(g.board.tile(at)).toBe(Tile.Floor);
  });

  it("Earth Wall: can't go out of reach or on a lamplighter, and the item is kept", () => {
    const g = game();
    give(g, 1, "wall");
    g.command(1, { use: { at: pt(20, 13) } });
    g.step();
    g.command(1, { use: { at: player(g, 2).pos } });
    g.step();
    expect(player(g, 1).item?.kind).toBe("wall");
  });

  it("Freeze: rival orbs within 8 tiles stop for 8 s and can't be pushed; your own don't", () => {
    const g = game();
    const [mine, theirs] = g.wisps;
    mine!.pos = mine!.prev = pt(6, 10);
    theirs!.pos = theirs!.prev = pt(8, 10);
    give(g, 1, "freeze");
    g.command(1, { use: { at: pt(5, 12) } });
    g.step();
    expect(theirs!.frozen).toBeGreaterThan(g.tick);
    expect(mine!.frozen).toBe(0);
    // Push it: nothing happens while it's frozen.
    g.command(1, { action: { kind: "staff", wisp: theirs!.id }, toggleMode: true });
    for (let i = 0; i < 3; i++) g.step();
    expect(theirs!.pos).toEqual(pt(8, 10));
    for (let i = 0; i < POWER.freeze; i++) g.step();
    expect(theirs!.frozen).toBeLessThanOrEqual(g.tick);
    expect(g.snapshot().power!.frozen).toEqual([]);
  });

  it("Mud: rivals can't run for 8 s", () => {
    const g = game();
    give(g, 1, "mud");
    g.command(1, { use: {} });
    g.command(2, { action: { kind: "walk", to: pt(23, 3) } });
    g.step();
    const b = player(g, 2);
    expect(b.run).toBe(true);
    expect(b.pos).toEqual(pt(23, 12));
    // A teammate of the user would still run; the user does.
    g.command(1, { action: { kind: "walk", to: pt(3, 3) } });
    g.step();
    expect(player(g, 1).pos).toEqual(pt(3, 11));
    for (let i = 0; i < POWER.mud; i++) g.step();
    g.command(2, { action: { kind: "walk", to: pt(23, 24) } });
    const y = b.pos.y;
    g.step();
    expect(b.pos.y - y).toBe(2);
  });

  it("Solar Jump: you're there at once, if you could stand there", () => {
    const g = game();
    give(g, 1, "jump");
    g.command(1, { use: { at: pt(13, 13) } });
    g.step();
    expect(player(g, 1).pos).toEqual(pt(3, 13));
    g.command(1, { use: { at: pt(20, 20) } });
    g.step();
    expect(player(g, 1).pos).toEqual(pt(20, 20));
    expect(player(g, 1).item).toBeNull();
  });

  it("Double pull: a second click keeps the first wisp in the staff, and both come in", () => {
    const g = game(2);
    const [a1, a2] = g.wisps.filter((w) => w.guild === 0);
    a1!.pos = a1!.prev = pt(3, 5);
    a2!.pos = a2!.prev = pt(8, 13);
    give(g, 1, "double");
    g.command(1, { use: {} });
    g.step();
    g.command(1, { action: { kind: "staff", wisp: a1!.id } });
    g.step();
    g.command(1, { action: { kind: "staff", wisp: a2!.id } });
    g.step();
    const before1 = { ...a1!.pos }, before2 = { ...a2!.pos };
    g.step();
    g.step();
    expect(a1!.pos.y).toBeGreaterThan(before1.y);
    expect(a2!.pos.x).toBeLessThan(before2.x);
    expect(g.snapshot().players.find((p) => p.id === 1)!.beam2).toBe(a1!.id);
    // Without it, the second click just swaps wisps.
    const h = game(2);
    const [b1, b2] = h.wisps.filter((w) => w.guild === 0);
    b1!.pos = b1!.prev = pt(3, 5);
    b2!.pos = b2!.prev = pt(8, 13);
    h.command(1, { action: { kind: "staff", wisp: b1!.id } });
    h.step();
    h.command(1, { action: { kind: "staff", wisp: b2!.id } });
    h.step();
    h.step();
    h.step();
    const still = { ...b1!.pos };
    h.step();
    h.step();
    expect(b1!.pos).toEqual(still);
  });
});
