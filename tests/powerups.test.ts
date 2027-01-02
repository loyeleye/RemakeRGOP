import { darkLights } from "../src/client/focus.js";
import { describe, expect, it } from "vitest";
import { Mover, Tile, pt } from "../src/engine/board.js";
import { Game, PULL_REACH, type JoinSpec } from "../src/engine/game.js";
import { allShrines, buildShrine, shrineFor, type Shrine } from "../src/engine/maps.js";
import { ITEM_PRESETS, cleanItems, defaultItems, matchPreset, MULTICAST, MULTICAST_DEFAULT, MULTICAST_NOTCHES, multicastWeights, POWER, POWER_KINDS, TOKEN_RATES, multicastCount, type PowerKind } from "../src/engine/powerups.js";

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
  g.players.find((p) => p.id === id)!.items = [{ kind, until: g.tick + POWER.hold }];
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
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true, multicast: false });
    for (let i = 0; i < POWER.firstToken; i++) g.step();
    expect(g.tokens.length).toBe(1);
    const t = g.tokens[0]!;
    // Both spawn spots are 10 steps from each start on this shrine.
    expect([13]).toContain(t.x);
    const a = player(g, 1);
    a.pos = pt(t.x, t.y - 1);
    g.command(1, { action: { kind: "walk", to: pt(t.x, t.y) } });
    g.step();
    expect(a.items[0]?.kind).toBe(t.kind);
    expect(g.tokens.length).toBe(0);
    // The item waits 45 s, then expires.
    for (let i = 0; i < POWER.hold; i++) g.step();
    expect(a.items[0] ?? null).toBeNull();
  });

  it("a token fades after 30 ticks; the next is a different power-up", () => {
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true, tokenGap: 60 });
    for (let i = 0; i < POWER.firstToken; i++) g.step();
    const first = g.tokens[0]!;
    for (let i = 0; i < POWER.tokenLife; i++) g.step();
    expect(g.tokens.find((t) => t.id === first.id)).toBeUndefined();
    while (!g.tokens.length && g.tick < 150) g.step();
    expect(g.tokens[0]!.kind).not.toBe(first.kind);
  });

  it("Earth Wall: a wall nobody passes, gone after 15 s", () => {
    const g = game();
    give(g, 1, "wall");
    const at = pt(5, 13);
    g.command(1, { use: { at } });
    g.step();
    expect(g.board.tile(at)).toBe(Tile.Wall);
    expect(player(g, 1).items[0] ?? null).toBeNull();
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
    expect(player(g, 1).items[0]?.kind).toBe("wall");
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

  it("Moonbeam: pulls and pushes reach twice as far for 5 s", () => {
    const g = game();
    const me = player(g, 1);
    const w = g.wisps.find((q) => q.guild === me.guild)!;
    const far = { ...w, pos: pt(me.pos.x + 15, me.pos.y) } as typeof w;
    expect(g.inReach(me, far)).toBe(false);
    give(g, 1, "reach");
    g.command(1, { use: {} });
    g.step();
    expect(me.items[0] ?? null).toBeNull();
    expect(g.reachOf(me)).toBe(20);
    expect(g.snapshot().players.find((p) => p.id === 1)!.reach).toBeGreaterThan(0);
    for (let i = 0; i < POWER.reach; i++) g.step();
    expect(g.reachOf(me)).toBe(10);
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
    expect(player(g, 1).items[0] ?? null).toBeNull();
    // Reported for one tick, with where it began, like a teleport stone.
    expect(g.snapshot().players.find((p) => p.id === 1)!.port).toEqual([3, 13]);
    g.step();
    expect(g.snapshot().players.find((p) => p.id === 1)!.port).toBeUndefined();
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

  it("Static chain: your orb passing through another of yours tows it; score one and the rest drift in", () => {
    const g = game(2);
    const [a1, a2] = g.wisps.filter((w) => w.guild === 0);
    // a1 sits in a2's way, on the line toward the brazier (13, 13).
    a1!.pos = a1!.prev = pt(13, 7);
    a2!.pos = a2!.prev = pt(13, 5);
    give(g, 1, "chain");
    g.command(1, { use: {} });
    g.step();
    const me = player(g, 1);
    me.pos = pt(13, 11);
    // Pull a2 down through a1.
    g.command(1, { action: { kind: "staff", wisp: a2!.id } });
    for (let i = 0; i < 4 && a1!.lead === null; i++) g.step();
    expect(a1!.lead).toBe(a2!.id);
    // Now a1 follows one tile behind a2.
    me.pos = pt(13, 17);
    let banked = false;
    for (let i = 0; i < 30 && !banked; i++) {
      g.command(1, { action: { kind: "staff", wisp: a2!.id } });
      g.step();
      banked = g.banks.some((b) => b.wisp === a2!.id);
      if (!banked && a1!.lead !== null) expect(Math.max(Math.abs(a1!.pos.x - a2!.pos.x), Math.abs(a1!.pos.y - a2!.pos.y))).toBeLessThanOrEqual(1);
    }
    expect(banked).toBe(true);
    // a1 drifts in by itself and scores too.
    me.pos = pt(3, 13);
    g.command(1, { action: { kind: "idle" } });
    let second = false;
    for (let i = 0; i < 20 && !second; i++) {
      g.step();
      second = g.banks.some((b) => b.wisp === a1!.id);
    }
    expect(second).toBe(true);
    expect(g.scores[0]).toBe(2);
  });

  it("Static chain: a rival's push knocks a linked orb out of the chain", () => {
    const g = game(2);
    const [a1, a2] = g.wisps.filter((w) => w.guild === 0);
    a1!.pos = a1!.prev = pt(5, 5);
    a2!.pos = a2!.prev = pt(5, 6);
    player(g, 1).chainUntil = 100;
    a1!.lead = a2!.id;
    const b = player(g, 2);
    b.pos = pt(8, 5);
    g.command(2, { action: { kind: "staff", wisp: a1!.id }, toggleMode: true });
    g.step();
    g.step();
    expect(a1!.lead).toBeNull();
  });

  it("Wave: rolls 6 tiles away from you from the spot you click, 3 wide, carrying every orb it passes", () => {
    const g = game(2);
    const me = player(g, 1);
    me.pos = me.prev = pt(5, 5);
    const [a, b2] = [g.wisps.find((w) => w.guild === 0)!, g.wisps.find((w) => w.guild === 1)!];
    // One of each guild in its path: one on the front's edge, one further on.
    a.pos = a.prev = pt(8, 6);
    b2.pos = b2.prev = pt(10, 4);
    const others = g.wisps.filter((w) => w !== a && w !== b2);
    for (const [i, w] of others.entries()) w.pos = w.prev = pt(20 + (i % 3), 18 + i);
    give(g, 1, "tide");
    // Not on your own tile: nothing happens and the item stays.
    g.command(1, { use: { at: me.pos } });
    g.step();
    expect(me.items[0]?.kind).toBe("tide");
    g.command(1, { use: { at: pt(7, 5) } });
    g.step();
    expect(me.items[0] ?? null).toBeNull();
    expect(g.snapshot().power!.waves).toHaveLength(1);
    for (let i = 0; i < 8; i++) g.step();
    expect(g.waves).toHaveLength(0);
    // It started at x 7 and rolled 6 tiles: the first orb joined at x 8 and went to x 13, the second at 10.
    expect(a.pos).toEqual(pt(13, 6));
    expect(b2.pos).toEqual(pt(13, 4));
  });

  it("Wave: takes an orb out of a rival's staff and keeps it, but not a rival's solar charged orb", () => {
    const g = game(2);
    const me = player(g, 1), rival = player(g, 2);
    me.pos = me.prev = pt(4, 5);
    rival.pos = rival.prev = pt(2, 4);
    const [theirs, charged] = g.wisps.filter((w) => w.guild === 1);
    theirs!.pos = theirs!.prev = pt(10, 5);
    charged!.pos = charged!.prev = pt(9, 6);
    charged!.solar = g.tick + 100;
    for (const w of g.wisps.filter((w) => w.guild === 0)) w.pos = w.prev = pt(20, 20 + w.id);
    // The rival pulls the first one toward them, into the wave's path.
    g.command(2, { action: { kind: "staff", wisp: theirs!.id } });
    g.step();
    give(g, 1, "tide");
    g.command(1, { use: { at: pt(6, 5) } });
    g.step();
    g.step();
    expect(g.waves[0]!.carry).toContain(theirs!.id);
    expect(g.waves[0]!.carry).not.toContain(charged!.id);
    expect(rival.action.kind).toBe("idle");
    // Clicking it again does nothing while the wave has it.
    g.command(2, { action: { kind: "staff", wisp: theirs!.id } });
    g.step();
    expect(rival.action.kind).toBe("idle");
    expect(g.waves[0]!.carry).toContain(theirs!.id);
  });

  it("Wave: an orb stops where something blocks it; the wave rolls on", () => {
    const shrine = openShrine();
    shrine.board.tiles[10 * shrine.board.width + 11] = Tile.Wall;
    const g = new Game(shrine, duo, 7, 2, { powerups: true });
    const me = player(g, 1);
    me.pos = me.prev = pt(5, 10);
    const w = g.wisps.find((q) => q.guild === 1)!;
    w.pos = w.prev = pt(8, 10);
    for (const o of g.wisps) if (o !== w) o.pos = o.prev = pt(20, 3 + o.id);
    give(g, 1, "tide");
    g.command(1, { use: { at: pt(7, 10) } });
    for (let i = 0; i < 9; i++) g.step();
    expect(w.pos).toEqual(pt(10, 10));
  });

  it("Flare: after its glow, a rival orb moving into it vanishes and appears elsewhere", () => {
    const g = game();
    const theirs = g.wisps.find((w) => w.guild === 1)!;
    theirs.pos = theirs.prev = pt(9, 13);
    give(g, 1, "flare");
    g.command(1, { use: { at: pt(6, 13) } });
    g.step();
    expect(g.flares.length).toBe(1);
    for (let i = 0; i < POWER.flareGlow; i++) g.step();
    // Dusk pulls its orb west, into the flare.
    const b = player(g, 2);
    b.pos = pt(2, 13);
    let gone = false;
    for (let i = 0; i < 4 && !gone; i++) {
      g.command(2, { action: { kind: "staff", wisp: theirs.id } });
      g.step();
      gone = theirs.pos.y !== 13;
    }
    expect(gone).toBe(true);
    expect(g.scores[1]).toBe(0);
  });

  it("Inertia: a pull runs all the way in; it ends when the item is clicked again", () => {
    const g = game();
    const mine = g.wisps.find((w) => w.guild === 0)!;
    mine.pos = mine.prev = pt(3, 3);
    give(g, 1, "inertia");
    g.command(1, { use: { player: 1 } });
    g.step();
    expect(player(g, 1).inertiaUntil).toBeGreaterThan(g.tick);
    expect(player(g, 1).items[0]?.kind).toBe("inertia");
    g.command(1, { action: { kind: "staff", wisp: mine.id } });
    g.step();
    g.command(1, { action: { kind: "idle" } });
    for (let i = 0; i < 12; i++) g.step();
    // Nobody touched it after the first pull, and it still came all the way to the tile in front.
    expect(mine.pos).toEqual(pt(3, 12));
    // Out of reach of a second player: Inertia can't be given.
    const h = game();
    give(h, 1, "inertia");
    h.command(1, { use: { player: 2 } });
    h.step();
    expect(player(h, 2).inertiaUntil).toBe(0);
    // A second click ends it early.
    g.command(1, { use: {} });
    g.step();
    expect(player(g, 1).inertiaUntil).toBe(0);
    expect(player(g, 1).items[0] ?? null).toBeNull();
  });

  it("Solar: clicked orbs are charged, score 2, can't be frozen and break walls", () => {
    const g = game();
    const mine = g.wisps.find((w) => w.guild === 0)!;
    mine.pos = mine.prev = pt(13, 7);
    give(g, 1, "solar");
    g.command(1, { use: {} });
    g.step();
    const me = player(g, 1);
    me.pos = pt(13, 13 + 3);
    g.command(1, { action: { kind: "staff", wisp: mine.id } });
    g.step();
    expect(mine.solar).toBeGreaterThan(g.tick);
    // Dusk can't freeze it.
    give(g, 2, "freeze");
    player(g, 2).pos = pt(16, 9);
    g.command(2, { use: { at: pt(13, 8) } });
    g.step();
    expect(mine.frozen).toBe(0);
    let banked = false;
    for (let i = 0; i < 20 && !banked; i++) {
      g.command(1, { action: { kind: "staff", wisp: mine.id } });
      g.step();
      banked = g.banks.some((b) => b.wisp === mine.id);
    }
    expect(banked).toBe(true);
    expect(g.scores[0]).toBe(2);
  });

  it("Evil Eye: wakes after 15 s and eats any orb, the summoner's included", () => {
    const g = game();
    const mine = g.wisps.find((w) => w.guild === 0)!;
    const theirs = g.wisps.find((w) => w.guild === 1)!;
    mine.pos = mine.prev = pt(20, 20);
    theirs.pos = theirs.prev = pt(3, 3);
    give(g, 1, "eye");
    g.command(1, { use: { at: pt(17, 20) } });
    g.step();
    expect(g.eyes.length).toBe(1);
    // Lamplighters far away, so nobody is in sight.
    player(g, 1).pos = pt(2, 24);
    player(g, 2).pos = pt(24, 2);
    for (let i = 0; i < POWER.eyeWake - 1; i++) g.step();
    expect(g.eyes[0]!.pos).toEqual(pt(17, 20));
    const spot = { ...mine.pos };
    for (let i = 0; i < 4 && samePos(mine.pos, spot); i++) g.step();
    expect(samePos(mine.pos, spot)).toBe(false);
    expect(g.scores[0]).toBe(0);
    for (let i = 0; i < POWER.eyeLife; i++) g.step();
    expect(g.eyes).toEqual([]);
  });

  it("Evil Eye: turns to a lamplighter in sight, tracks them while its eye charges, then catches whoever is in its cone", () => {
    const g = game();
    for (const w of g.wisps) w.pos = w.prev = pt(13, 3);
    g.eyes.push({ id: 0, guild: 0, pos: pt(13, 20), prev: pt(13, 20), wakeAt: 0, until: 100, warn: null, warnUntil: 0, nextJump: 0, face: Math.PI / 2 } as never);
    const a = player(g, 1), b = player(g, 2);
    a.pos = pt(17, 20);
    b.pos = pt(2, 2);
    g.scores[0] = 7;
    // It turns to face Dawn's lamplighter (its own summoner's guild) and starts to charge.
    for (let i = 0; i < 4 && g.eyes[0]!.warn === null; i++) g.step();
    expect(g.eyes[0]!.warn).toBe(1);
    const at = { ...g.eyes[0]!.pos };
    // Sidestepping a little doesn't help: it tracks you.
    a.pos = pt(17, 18);
    for (let i = 0; i < POWER.eyeWarn; i++) g.step();
    expect(g.eyes[0]!.pos).toEqual(at);
    for (let i = 0; i < 3 && g.scores[0] === 7; i++) g.step();
    expect(g.scores[0]).toBe(2);
    expect(a.spareUntil).toBeGreaterThan(g.tick);
    // Get out of its range in time and you're safe.
    const h = game();
    for (const w of h.wisps) w.pos = w.prev = pt(13, 3);
    h.eyes.push({ id: 0, guild: 0, pos: pt(13, 20), prev: pt(13, 20), wakeAt: 0, until: 100, warn: null, warnUntil: 0, nextJump: 0, face: Math.PI / 2 } as never);
    player(h, 1).pos = pt(17, 20);
    player(h, 2).pos = pt(2, 2);
    h.scores[0] = 7;
    for (let i = 0; i < 4 && h.eyes[0]!.warn === null; i++) h.step();
    player(h, 1).pos = pt(24, 24);
    for (let i = 0; i < POWER.eyeWarn + POWER.eyeHold; i++) h.step();
    expect(h.scores[0]).toBe(7);
  });

  it("Evil Eye: an Earth Wall between you and its eye blocks the gaze", () => {
    const g = game();
    for (const w of g.wisps) w.pos = w.prev = pt(13, 3);
    g.eyes.push({ id: 0, guild: 0, pos: pt(13, 20), prev: pt(13, 20), wakeAt: 0, until: 100, warn: null, warnUntil: 0, nextJump: 0, face: 0 } as never);
    const a = player(g, 1);
    a.pos = pt(17, 20);
    player(g, 2).pos = pt(2, 2);
    g.scores[0] = 7;
    for (let i = 0; i < 4 && g.eyes[0]!.warn === null; i++) g.step();
    expect(g.eyes[0]!.warn).toBe(1);
    // Duck behind a wall raised next to it.
    give(g, 1, "wall");
    g.command(1, { use: { at: pt(14, 20) } });
    g.step();
    for (let i = 0; i < POWER.eyeWarn + POWER.eyeHold; i++) g.step();
    expect(g.scores[0]).toBe(7);
  });

  it("Evil Eye: behind cover, it jumps to a spot that can see you, or walks around when the jump is cooling", () => {
    for (const ready of [true, false]) {
      const g = game();
      for (const w of g.wisps) w.pos = w.prev = pt(13, 3);
      const a = player(g, 1);
      a.pos = pt(16, 20);
      player(g, 2).pos = pt(2, 2);
      give(g, 1, "wall");
      g.command(1, { use: { at: pt(14, 20) } });
      g.step();
      g.eyes.push({ id: 0, guild: 0, pos: pt(13, 20), prev: pt(13, 20), wakeAt: 0, until: 100, warn: null, warnUntil: 0, nextJump: ready ? 0 : g.tick + 50, face: 0 } as never);
      expect(g.board.canSee(pt(13, 20), a.pos)).toBe(false);
      g.step();
      const e = g.eyes[0]!;
      expect(samePos(e.pos, pt(13, 20))).toBe(false);
      expect(g.board.canSee(e.pos, a.pos)).toBe(true);
      // Ready jumps don't walk: they use the cooldown.
      expect(e.nextJump > g.tick).toBe(true);
      g.scores[0] = 7;
      for (let i = 0; i < 14; i++) g.step();
      expect(g.scores[0]).toBe(2);
    }
  });

  it("Evil Eye: with two players within 15 tiles and its jump ready, it jumps after the farthest", () => {
    const g = game();
    for (const w of g.wisps) w.pos = w.prev = pt(13, 3);
    player(g, 1).pos = pt(13, 16);
    player(g, 2).pos = pt(24, 20);
    g.eyes.push({ id: 0, guild: 0, pos: pt(13, 20), prev: pt(13, 20), wakeAt: 0, until: 100, warn: null, warnUntil: 0, nextJump: 0, face: 0 } as never);
    g.step();
    const e = g.eyes[0]!;
    expect(e.pos.x).toBeGreaterThanOrEqual(20);
    expect(e.nextJump > g.tick).toBe(true);
  });

  it("Fetcher: two bugs each fetch a different one of your orbs to the brazier and score it", () => {
    const g = game(3);
    const mine = g.wisps.filter((w) => w.guild === 0);
    mine.forEach((w, i) => (w.pos = w.prev = pt(4 + i * 3, 4)));
    give(g, 1, "fetch");
    g.command(1, { use: {} });
    g.step();
    expect(g.bugs.length).toBe(2);
    expect(new Set(g.bugs.map((b) => b.wisp)).size).toBe(2);
    expect(g.bugs.every((b) => g.wisps[b.wisp]!.guild === 0)).toBe(true);
    const start = g.scores[0]!;
    for (let i = 0; i < 40 && g.bugs.length; i++) g.step();
    expect(g.bugs).toEqual([]);
    expect(g.scores[0]).toBe(start + 2);
  });

  it.each([2, 3, 4])("Fetcher: a bug flies straight over water, walls and ledges, there and back, on every map with %i guilds", (teams) => {
    for (const { id, maxGuilds, gimmicks } of allShrines()) {
      if (gimmicks.harvest || teams > maxGuilds) continue;
      const s = shrineFor(id, teams), c = s.board.center, people = Array.from({ length: teams }, (_, k) => ({ id: k + 1, guild: k as 0 | 1, name: `${k}` }));
      const far = (p: { x: number; y: number }) => Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y));
      const spots = s.spawnField.length ? s.spawnField : s.wispSpawns[0]!;
      // From each guild's start to the wisp spot on the far side of the fire.
      for (const p of people) {
        const g = new Game(s, people, 3, 1, { powerups: true, roundTicks: 5000 }), me = player(g, p.id);
        const w = g.wisps.find((x) => x.guild === p.guild)!, v = { x: c.x - me.pos.x, y: c.y - me.pos.y };
        const spot = [...spots].sort((a, b) => (b.x - c.x) * v.x + (b.y - c.y) * v.y - ((a.x - c.x) * v.x + (a.y - c.y) * v.y))[0]!;
        g.wisps.forEach((x) => x !== w && (x.frozen = 1e9));
        // (Its night prize would whisk away the one wisp in play.)
        (g as unknown as { nightPrize(): void }).nightPrize = () => {};
        g.players.forEach((x) => (x.pos = x.prev = s.starts[x.guild]![0]!));
        w.pos = w.prev = spot;
        const way = Math.max(Math.abs(me.pos.x - spot.x), Math.abs(me.pos.y - spot.y)) + far(spot), start = g.scores[p.guild]!;
        g.bugs.push({ id: 99, guild: p.guild, pos: me.pos, prev: me.pos, wisp: w.id, carrying: false, seen: spot, until: 1e9 });
        let ticks = 0;
        // (An offspring wandering its maze breaks a bug it meets, as it should, so there are none here.)
        while (g.bugs.length && ticks < 400) ((g.eyes = []), g.step(), ticks++);
        expect([id, teams, p.guild, g.scores[p.guild]! - start]).toEqual([id, teams, p.guild, 1]);
        // (A map may move the wisp a little while the bug is on its way.)
        expect(ticks, `${id} ${teams}`).toBeLessThanOrEqual(way + 8);
      }
    }
    // (It plays every map in the game, so it runs longer with each one added.)
  }, 20_000);

  describe("Fetcher: an orb a bug loses", () => {
    /** Two lamplighters, and a bug carrying a wisp of the first one's guild over a tile of this kind at (8, 8). */
    const over = (tile: Tile, until = 1e9) => {
      const g = game(2), w = g.wisps.find((o) => o.guild === 0)!, at = pt(8, 8);
      g.board.tiles[at.y * g.board.width + at.x] = tile;
      w.pos = w.prev = at;
      const bug = { id: 9, guild: 0 as const, pos: at, prev: at, wisp: w.id, carrying: true, seen: at, until };
      g.bugs.push(bug);
      return { g, w, at, bug };
    };
    const back = (g: Game, w: Game["wisps"][number], at: ReturnType<typeof pt>) => {
      expect(g.bugs).toEqual([]);
      expect(g.shrine.spawnField.length ? g.shrine.spawnField : g.shrine.wispSpawns[0]).toContainEqual(w.pos);
      expect(w.pos).not.toEqual(at);
      // It vanishes and turns up, rather than flying there, and nobody has hold of it.
      expect(w.prev).toEqual(w.pos);
      expect([w.holder, w.target, w.touched]).toEqual([null, null, false]);
    };

    /** Walls a tile in, so nobody can see it to pull it. */
    const wallIn = (g: Game, at: ReturnType<typeof pt>) => {
      for (let y = at.y - 1; y <= at.y + 1; y++) for (let x = at.x - 1; x <= at.x + 1; x++) if (x !== at.x || y !== at.y) g.board.tiles[y * g.board.width + x] = Tile.Wall;
    };

    it.each([Tile.Water, Tile.Rift])("over tile %i, it stays if someone could pull it from where they can stand, and comes back somewhere new if not", (tile) => {
      const near = over(tile, 0);
      near.g.step();
      expect(near.g.bugs).toEqual([]);
      expect(near.w.pos).toEqual(near.at);
      const shut = over(tile, 0);
      wallIn(shut.g, shut.at);
      shut.g.step();
      back(shut.g, shut.w, shut.at);
      // Open water all round, one tile farther out than a pull reaches.
      const far = over(tile, 0), W = far.g.board.width;
      for (let y = 0; y < far.g.board.height; y++) for (let x = 0; x < W; x++) if (Math.max(Math.abs(x - 8), Math.abs(y - 8)) <= PULL_REACH) far.g.board.tiles[y * W + x] = tile;
      far.g.step();
      expect(far.w.pos).not.toEqual(far.at);
    });

    it.each([Tile.Wall, Tile.Rock, Tile.Edge])("on tile %i, where a wisp can't lie, it comes back somewhere new", (tile) => {
      const { g, w, at } = over(tile, 0);
      g.step();
      back(g, w, at);
      expect(g.scores[0]).toBe(0);
    });

    it("on open ground, it stays where it dropped", () => {
      const { g, w, at } = over(Tile.Floor, 0);
      g.step();
      expect(g.bugs).toEqual([]);
      expect(w.pos).toEqual(at);
    });

    it.each([["pull", 1], ["push", 2]] as const)("a %s that knocks it off over a wall sends it back too, and the staff lets go", (mode, id) => {
      const { g, w, bug } = over(Tile.Wall), p = player(g, id);
      // The bug moves on after the staffs, so it is over the wall when the staff lands.
      p.pos = p.prev = pt(4, 8);
      p.mode = mode;
      g.command(id, { action: { kind: "staff", wisp: w.id } });
      g.step();
      back(g, w, bug.pos);
      expect(p.action.kind).toBe("idle");
      expect(p.beam).toBeNull();
    });

    it("banked by its bug, it isn't sent back a second time from a pool it came back on", () => {
      const { g, w } = over(Tile.Floor), c = g.board.center, pool = pt(3, 3);
      g.board.tiles[pool.y * g.board.width + pool.x] = Tile.Water;
      wallIn(g, pool);
      g.bugs[0]!.pos = w.pos = w.prev = pt(c.x - 3, c.y);
      (g as unknown as { comeBack(o: typeof w): void }).comeBack = (o) => void (o.pos = pool);
      g.step();
      expect(g.scores[0]).toBe(1);
      expect(w.pos).toEqual(pool);
    });
  });

  it("Fetcher in Bonfire: you pick a tile within your pull's reach, and the bugs set your orbs down there; nothing is banked", () => {
    const g = new Game(openShrine(), duo, 7, 3, { powerups: true, bonfire: true, roundTicks: 1000 });
    g.step();
    const mine = g.wisps.filter((w) => w.guild === 0);
    mine.forEach((w, i) => (w.pos = w.prev = pt(4 + i, 5)));
    for (const w of g.wisps.filter((w) => w.guild !== 0)) w.pos = w.prev = pt(1, 1);
    player(g, 1).pos = pt(4, 14);
    give(g, 1, "fetch");
    // No tile, or one out of reach: nothing happens and the item is kept.
    g.command(1, { use: {} });
    g.step();
    g.command(1, { use: { at: { x: 4 + POWER.fetchReach + 1, y: 14 } } });
    g.step();
    expect(g.bugs).toEqual([]);
    expect(player(g, 1).items[0]?.kind).toBe("fetch");
    const at = { x: 10, y: 16 };
    g.command(1, { use: { at } });
    g.step();
    expect(g.bugs.length).toBe(2);
    const carried = g.bugs.map((b) => g.wisps[b.wisp]!);
    const before = g.scores[0]!;
    for (let i = 0; i < 30 && g.bugs.length; i++) g.step();
    expect(g.bugs).toEqual([]);
    for (const w of carried) expect(w.pos).toEqual(at);
    expect(carried.every((w) => w.stirred)).toBe(true);
    // The drop is well away from the fire's four spots on the middle column, so nothing scored.
    expect(g.scores[0]).toBe(before);
  });

  it("Fetcher in Dark Harvest: you pick a tile, and the bugs bring your orbs there; at a brazier they score", () => {
    for (const id of allShrines().filter((s) => s.gimmicks.harvest).map((s) => s.id)) {
      const g = new Game(shrineFor(id, 2), duo, 7, 3, { powerups: true, harvest: true, roundTicks: 5000 });
      const me = player(g, 1), z = g.braziers.find((b) => b.worth > 0 && (b.home === -1 || b.home === 0))!;
      const near = (p: { x: number; y: number }, d: number) => {
        for (let y = p.y - d; y <= p.y + d; y++) for (let x = p.x - d; x <= p.x + d; x++) if (Math.hypot(x - p.x, y - p.y) >= d && g.board.inside(pt(x, y)) && g.board.passable(pt(x, y), Mover.Walker)) return pt(x, y);
        throw new Error("no ground");
      };
      me.pos = me.prev = near(z.pos, 5);
      // Two orbs lie near enough; the third is across the board, and the bugs leave it be.
      const mine = g.wisps.filter((w) => w.guild === 0), away = mine[2]!;
      mine.slice(0, 2).forEach((w, i) => (w.pos = w.prev = near(z.pos, 9 + i * 3)));
      away.pos = away.prev = z.pos.x < g.board.width / 2 ? pt(g.board.width - 12, g.board.height - 12) : pt(12, 12);
      give(g, 1, "fetch");
      g.command(1, { use: {} });
      g.step();
      expect(g.bugs, id).toEqual([]);
      expect(me.items[0]?.kind).toBe("fetch");
      const start = g.scores[0]! + g.isleTally.reduce((n, t) => n + t.tally, 0);
      g.command(1, { use: { at: z.pos } });
      g.step();
      expect(g.bugs.map((b) => b.wisp).sort(), id).toEqual([mine[0]!.id, mine[1]!.id].sort());
      for (let i = 0; i < 150 && g.bugs.length; i++) g.step();
      g.step();
      expect(g.bugs, id).toEqual([]);
      expect(g.scores[0]! + g.isleTally.reduce((n, t) => n + t.tally, 0), id).toBeGreaterThan(start);
    }
  });

  it("Fetcher: any pull or push breaks the bug and the orb drops where it is", () => {
    const g = game(2);
    const mine = g.wisps.filter((w) => w.guild === 0);
    mine[0]!.pos = mine[0]!.prev = pt(3, 16);
    mine[1]!.pos = mine[1]!.prev = pt(3, 10);
    give(g, 1, "fetch");
    g.command(1, { use: {} });
    g.step();
    // Let them reach their orbs (3 tiles away) and pick them up.
    for (let i = 0; i < 4; i++) g.step();
    const b = g.bugs.find((x) => x.wisp === mine[0]!.id)!;
    expect(b.carrying).toBe(true);
    const rival = player(g, 2);
    rival.pos = pt(b.pos.x + 3, b.pos.y);
    rival.mode = "push";
    g.command(2, { action: { kind: "staff", wisp: mine[0]!.id } });
    g.step();
    expect(g.bugs.some((x) => x.wisp === mine[0]!.id)).toBe(false);
    expect(g.bugs.length).toBe(1);
  });

  const bug = (g: Game, at: ReturnType<typeof pt>, wisp: number, carrying = false) => {
    const b = { id: g.bugs.length + 10, guild: 0, pos: at, prev: at, wisp, carrying, seen: g.wisps[wisp]!.pos, until: g.tick + POWER.fetchLife };
    g.bugs.push(b as never);
    return b;
  };

  it("Fetcher: the dark breaks a bug out of the light, unless it carries its orb", () => {
    const g = game(3);
    const [a, b, c] = g.wisps.filter((w) => w.guild === 0);
    a!.pos = a!.prev = pt(24, 24);
    b!.pos = b!.prev = pt(2, 2);
    c!.pos = c!.prev = pt(24, 2);
    g.darkAt = g.tick;
    g.darkUntil = g.tick + 50;
    const lost = bug(g, pt(2, 24), a!.id);
    const home = bug(g, pt(2, 2), b!.id, true);
    const lit = bug(g, pt(13, 19), c!.id);
    g.step();
    expect(g.bugs.includes(lost as never)).toBe(false);
    expect(g.bugs.includes(home as never)).toBe(true);
    expect(g.bugs.includes(lit as never)).toBe(true);
  });

  it("Fetcher: works in the dark, and an offspring breaks any bug", () => {
    const g = game(2);
    g.darkAt = g.tick;
    g.darkUntil = g.tick + 50;
    give(g, 1, "fetch");
    g.command(1, { use: {} });
    g.step();
    expect(player(g, 1).items[0] ?? null).toBeNull();
    g.bugs = [];
    const w = g.wisps.find((o) => o.guild === 0)!;
    w.pos = w.prev = pt(13, 20);
    bug(g, pt(13, 20), w.id, true);
    g.eyes.push({ id: 0, guild: 1, pos: pt(15, 18), prev: pt(15, 18), wakeAt: 0, until: g.tick + 100, warn: null, warnUntil: 0, nextJump: g.tick + 99, face: 0 } as never);
    g.step();
    expect(g.bugs).toEqual([]);
  });

  it("Fetcher: a staff on its orb before it arrives is fine, but an orb in a staff as it arrives breaks it", () => {
    const g = game(1);
    const w = g.wisps.find((o) => o.guild === 0)!;
    w.pos = w.prev = pt(8, 13);
    const me = player(g, 1);
    me.pos = pt(3, 13);
    const b = bug(g, pt(12, 13), w.id);
    g.command(1, { action: { kind: "staff", wisp: w.id } });
    g.step();
    expect(g.bugs.length).toBe(1);
    for (let i = 0; i < 10; i++) g.step();
    expect(g.bugs.includes(b as never)).toBe(false);
  });

  it("Fetcher: when its orb is eaten it picks another; it fades after 45 s", () => {
    const g = game(3);
    const [a, b] = g.wisps.filter((w) => w.guild === 0);
    a!.pos = a!.prev = pt(20, 20);
    b!.pos = b!.prev = pt(5, 20);
    const x = bug(g, pt(22, 22), a!.id);
    // Eaten: it respawns far away.
    a!.pos = a!.prev = pt(13, 3);
    g.step();
    expect(x.wisp).not.toBe(a!.id);
    x.until = g.tick + 1;
    g.step();
    expect(g.bugs.includes(x as never)).toBe(false);
  });

  it("Fetcher: a bug that flies into your static chain breaks, and its orb joins the chain", () => {
    const g = game(4);
    const [a, b, c] = g.wisps.filter((w) => w.guild === 0);
    a!.pos = a!.prev = pt(10, 5);
    b!.pos = b!.prev = pt(9, 5);
    b!.lead = a!.id;
    player(g, 1).chainUntil = g.tick + 50;
    c!.pos = c!.prev = pt(8, 7);
    const x = bug(g, pt(8, 7), c!.id, true);
    // Its flight to the brazier (13,13) goes through (9,8)... so put the chain's tail in its way.
    b!.pos = b!.prev = pt(9, 8);
    a!.pos = a!.prev = pt(9, 9);
    g.step();
    expect(g.bugs.includes(x as never)).toBe(false);
    expect(c!.lead).toBe(b!.id);
  });

  it("Evil Eye: with nothing in sight it jumps toward the nearest target, and walks between jumps", () => {
    const g = game();
    for (const w of g.wisps) w.pos = w.prev = pt(24, 24);
    player(g, 1).pos = pt(24, 23);
    player(g, 2).pos = pt(23, 24);
    g.eyes.push({ id: 0, guild: 0, pos: pt(2, 2), prev: pt(2, 2), wakeAt: 0, until: 100, warn: null, warnUntil: 0, nextJump: 0, face: Math.PI / 2 } as never);
    g.step();
    const after1 = g.eyes[0]!.pos;
    expect(Math.max(after1.x, after1.y) - 2).toBeGreaterThanOrEqual(6);
    g.step();
    const after2 = g.eyes[0]!.pos;
    // Next tick, on cooldown: it walks (2 tiles).
    expect(Math.max(Math.abs(after2.x - after1.x), Math.abs(after2.y - after1.y))).toBe(2);
  });

  it("Darkness: a second one starts the timer again from full at once, and never adds to it", () => {
    const view = (g: Game) => g.snapshot().power!.dark;
    const cast = (g: Game, id: number) => (give(g, id, "dark"), g.command(id, { use: {} }), g.step());
    const g = game();
    cast(g, 1);
    // While the first is still counting down: the countdown starts over.
    for (let i = 0; i < 4; i++) g.step();
    cast(g, 2);
    expect(view(g)).toEqual({ in: POWER.darkCountdown, left: POWER.dark });
    for (let i = 0; i < POWER.darkCountdown + 15; i++) g.step();
    expect(view(g)).toEqual({ in: 0, left: POWER.dark - 15 });
    // In the dark: back to full, with no countdown.
    cast(g, 2);
    expect(view(g)).toEqual({ in: 0, left: POWER.dark });
    for (let i = 1; i < POWER.dark; i++) g.step();
    expect(g.isDark()).toBe(true);
    g.step();
    expect(view(g)).toBeNull();
    // Once it has lifted, the next one counts down as usual.
    cast(g, 1);
    expect(view(g)).toEqual({ in: POWER.darkCountdown, left: POWER.dark });
  });

  it("Darkness: whoever has Solar on lights the two tiles round them, for everyone, until it runs out", () => {
    const g = game();
    give(g, 1, "dark");
    g.command(1, { use: {} });
    for (let i = 0; i <= POWER.darkCountdown; i++) g.step();
    expect(g.isDark()).toBe(true);
    for (const w of g.wisps) w.pos = w.prev = pt(13, 3);
    const a = player(g, 1), z = player(g, 2);
    a.pos = pt(2, 24);
    z.pos = pt(4, 24);
    a.warmth = z.warmth = 100;
    a.solarUntil = g.tick + 3;
    expect([pt(2, 24), pt(4, 24), pt(5, 24), pt(4, 23)].map((q) => g.lit(q))).toEqual([true, true, false, false]);
    g.step();
    expect([a.warmth, z.warmth]).toEqual([100, 100]);
    const spot = () => darkLights(g.snapshot(), g.board.center, 2, (w) => w).filter((l) => l.r === POWER.lightWorn);
    expect(spot()).toEqual([{ x: 2.5, y: 24.5, r: 2 }]);
    for (let i = 0; i < 3; i++) g.step();
    expect(spot()).toEqual([]);
    expect(g.lit(a.pos)).toBe(false);
    expect(a.warmth).toBeLessThan(100);
  });

  it("Darkness: falls after 10 s for everyone; out of the light, warmth runs out and costs a point", () => {
    const g = game();
    give(g, 1, "dark");
    g.command(1, { use: {} });
    g.step();
    expect(g.isDark()).toBe(false);
    for (let i = 0; i < POWER.darkCountdown; i++) g.step();
    expect(g.isDark()).toBe(true);
    g.scores[0] = 3;
    // Far from the brazier and the orbs: dark.
    for (const w of g.wisps) w.pos = w.prev = pt(13, 3);
    const a = player(g, 1);
    a.pos = pt(2, 24);
    a.warmth = 100;
    expect(g.lit(a.pos)).toBe(false);
    g.step();
    expect(a.warmth).toBe(100 - POWER.warmthDrain);
    // 100% lasts about 4 s (7 ticks), then 50% about 2 s.
    for (let i = 0; i < 6; i++) g.step();
    expect(g.scores[0]).toBe(2);
    expect(a.warmth).toBe(50);
    // The nightshades' strike shows in the snapshot, so the client can play the flinch.
    expect(g.snapshot().players.find((q) => q.id === 1)!.hurt).toMatchObject({ by: "shade" });
    for (let i = 0; i < 4; i++) g.step();
    expect(g.scores[0]).toBe(1);
    // Into the light: warm again.
    a.pos = pt(13, 7);
    g.step();
    expect(a.warmth).toBe(100);
    for (let i = 0; i < POWER.dark; i++) g.step();
    expect(g.isDark()).toBe(false);
  });

  it("Darkness in Bonfire: the light is the fire's, where it burns and as it glides, and not the middle of the map's", () => {
    // A round whose first fire is lit well away from the middle of the board.
    let g!: Game;
    for (let seed = 1; seed < 30; seed++) {
      g = new Game(shrineFor("thornwood-maze", 2), duo, seed, 2, { bonfire: true, powerups: true, roundTicks: 9000 });
      g.step();
      if (Math.hypot(g.bonfireAt.x - g.board.center.x, g.bonfireAt.y - g.board.center.y) > POWER.lightBrazier + 6) break;
    }
    const mid = g.board.center, fire = { ...g.bonfireAt };
    expect(Math.hypot(fire.x - mid.x, fire.y - mid.y)).toBeGreaterThan(POWER.lightBrazier + 6);
    // Every orb far from both, so only the fire can light anything.
    const park = () => {
      for (const w of g.wisps) w.pos = w.prev = pt(2, 2);
    };
    park();
    g.darkAt = g.tick;
    g.darkUntil = g.tick + 5000;
    expect(g.isDark()).toBe(true);
    expect(g.fireSpot()).toEqual(fire);
    expect(g.lit(pt(fire.x + POWER.lightBrazier, fire.y))).toBe(true);
    expect(g.lit(pt(fire.x + POWER.lightBrazier + 1, fire.y))).toBe(false);
    expect(g.lit(mid)).toBe(false);
    // Stood by the fire you keep warm; stood in the middle of the map you don't.
    const a = player(g, 1), b = player(g, 2);
    a.pos = a.prev = pt(fire.x + 1, fire.y);
    b.pos = b.prev = pt(mid.x, mid.y);
    a.warmth = b.warmth = 100;
    g.step();
    expect(a.warmth).toBe(100);
    expect(b.warmth).toBe(100 - POWER.warmthDrain);
    // The fire sets off for its next hearth: its light goes with it, off the old hearth and not yet on the new one.
    let n = 0;
    while (!g.bonfireMoving() && n++ < 2000) {
      park();
      g.step();
    }
    expect(g.bonfireMoving()).toBe(true);
    const to = { ...g.bonfireAt }, from = { ...g.bonfireFrom! };
    expect(from).toEqual(fire);
    const far = Math.hypot(to.x - from.x, to.y - from.y);
    expect(far).toBeGreaterThan(POWER.lightBrazier * 2);
    let last = -1;
    while (g.bonfireMoving()) {
      const at = g.fireSpot(), gone = Math.hypot(at.x - from.x, at.y - from.y);
      // On the line between the two hearths, and further along it every tick.
      expect(gone + Math.hypot(to.x - at.x, to.y - at.y)).toBeCloseTo(far, 6);
      expect(gone).toBeGreaterThan(last);
      last = gone;
      expect(g.lit(pt(Math.round(at.x), Math.round(at.y)))).toBe(true);
      // What the client is told is enough to draw the light in the same place.
      const s = g.snapshot().bonfire!;
      const k = s.travel / s.travelOf;
      expect(s.from!.x + (s.x - s.from!.x) * k).toBeCloseTo(at.x, 6);
      expect(s.from!.y + (s.y - s.from!.y) * k).toBeCloseTo(at.y, 6);
      park();
      g.step();
    }
    expect(g.fireSpot()).toEqual(to);
    expect(g.lit(pt(to.x, to.y))).toBe(true);
    expect(g.lit(pt(from.x, from.y))).toBe(false);
  });

  it("tokens: arrive at random around the slider's average (short gaps most common), 2 ticks to 3x apart", () => {
    // The gaps between new tokens, with each one picked up at once so the field never fills.
    const g = new Game(openShrine(), duo, 7, 1, { powerups: true, tokenGap: 20, roundTicks: 5000 });
    const at: number[] = [];
    let seen = -1;
    for (let i = 0; i < 4000; i++) {
      g.step();
      const newest = g.tokens.at(-1);
      if (newest && newest.id !== seen) {
        seen = newest.id;
        at.push(g.tick);
        g.tokens = [];
      }
    }
    const gaps = at.slice(1).map((t, i) => t - at[i]!);
    expect(gaps.length).toBeGreaterThan(120);
    for (const d of gaps) {
      expect(d).toBeGreaterThanOrEqual(2);
      expect(d).toBeLessThanOrEqual(60);
    }
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(mean).toBeGreaterThan(15);
    expect(mean).toBeLessThan(23);
    // Exponential, not a bell curve: more gaps under half the average than between 1x and 1.5x.
    expect(gaps.filter((d) => d < 10).length).toBeGreaterThan(gaps.filter((d) => d >= 20 && d < 30).length);
  });

  it("tokens: the field holds more at once as the slider speeds up", () => {
    const cap = (gap: number) => new Game(openShrine(), duo, 7, 1, { powerups: true, tokenGap: gap }).tokenCap();
    expect(cap(TOKEN_RATES[1]!.gap)).toBe(2); // every 60 s
    expect(cap(TOKEN_RATES.at(-1)!.gap)).toBe(5); // every 5 s
    expect(TOKEN_RATES.at(-1)!.seconds).toBe(5);
  });
});

describe("two slots and multicast", () => {
  const two = (opts = {}) => new Game(openShrine(), duo, 7, 1, { powerups: true, slots: 2, ...opts });

  it("the maps built for Bonfire give two slots; every other map one", () => {
    for (const id of ["ember-road", "aqueduct-courts", "six-hearths", "thornwood-maze"]) expect(new Game(shrineFor(id, 2), duo, 7, undefined, { powerups: true, bonfire: true }).slots).toBe(2);
    expect(new Game(shrineFor("fairy-ring", 2), duo, 7, undefined, { powerups: true, bonfire: true }).slots).toBe(1);
    expect(game().slots).toBe(1);
  });

  it("with two slots, a second token fills the second slot; a third waits on the field", () => {
    const g = two({ multicast: false });
    g.tokens.push({ id: 90, kind: "wall", x: 5, y: 13, until: 1e9 }, { id: 91, kind: "mud", x: 6, y: 13, until: 1e9 }, { id: 92, kind: "tide", x: 7, y: 13, until: 1e9 });
    const a = player(g, 1);
    a.pos = pt(4, 13);
    for (const x of [5, 6, 7]) {
      g.command(1, { action: { kind: "walk", to: pt(x, 13) } });
      g.step();
    }
    expect(a.items.map((it) => it?.kind)).toEqual(["wall", "mud"]);
    expect(g.tokens.map((t) => t.kind)).toContain("tide");
    // The snapshot shows both slots.
    expect(g.snapshot().players.find((p) => p.id === 1)!.items!.map((it) => it?.kind)).toEqual(["wall", "mud"]);
  });

  it("with one slot, a second token stays on the field", () => {
    const g = game();
    give(g, 1, "wall");
    g.tokens.push({ id: 90, kind: "mud", x: 5, y: 13, until: 1e9 });
    const a = player(g, 1);
    a.pos = pt(4, 13);
    g.command(1, { action: { kind: "walk", to: pt(5, 13) } });
    g.step();
    expect(a.items.map((it) => it?.kind)).toEqual(["wall"]);
  });

  it("never holds two of the same power-up", () => {
    const g = two({ multicast: false });
    give(g, 1, "mud");
    g.tokens.push({ id: 90, kind: "mud", x: 5, y: 13, until: 1e9 });
    const a = player(g, 1);
    a.pos = pt(4, 13);
    g.command(1, { action: { kind: "walk", to: pt(5, 13) } });
    g.step();
    expect(a.items.filter(Boolean)).toHaveLength(1);
    expect(g.tokens.some((t) => t.id === 90)).toBe(true);
  });

  it("doubles on: two of the same power-up can be held", () => {
    const g = two({ multicast: false, doubles: true });
    give(g, 1, "mud");
    g.tokens.push({ id: 90, kind: "mud", x: 5, y: 13, until: 1e9 });
    const a = player(g, 1);
    a.pos = pt(4, 13);
    g.command(1, { action: { kind: "walk", to: pt(5, 13) } });
    g.step();
    expect(a.items.map((it) => it?.kind)).toEqual(["mud", "mud"]);
  });

  it("each slot is used on its own, with a short gap between uses", () => {
    const g = two({ multicast: false });
    const a = player(g, 1);
    a.items = [{ kind: "mud", until: g.tick + POWER.hold }, { kind: "double", until: g.tick + POWER.hold }];
    g.command(1, { use: { slot: 1 } });
    g.step();
    expect(a.doubleUntil).toBeGreaterThan(g.tick);
    expect(a.items.map((it) => it?.kind ?? null)).toEqual(["mud", null]);
    // Straight after: too soon.
    g.command(1, { use: { slot: 0 } });
    g.step();
    expect(a.items[0]?.kind).toBe("mud");
    for (let i = 0; i < POWER.useGap; i++) g.step();
    g.command(1, { use: { slot: 0 } });
    g.step();
    expect(a.items[0] ?? null).toBeNull();
    expect(player(g, 2).mudUntil).toBeGreaterThan(g.tick);
  });

  it("each slot keeps its own 45 s timer", () => {
    const g = two();
    const a = player(g, 1);
    a.items = [{ kind: "mud", until: g.tick + 5 }, { kind: "double", until: g.tick + 50 }];
    for (let i = 0; i < 6; i++) g.step();
    expect(a.items.map((it) => it?.kind ?? null)).toEqual([null, "double"]);
  });

  it("multicast: one 60%, two 30%, three 8%, four 2%", () => {
    expect(MULTICAST.reduce((x, y) => x + y, 0)).toBeCloseTo(1);
    expect(multicastCount(0)).toBe(1);
    expect(multicastCount(0.59)).toBe(1);
    expect(multicastCount(0.61)).toBe(2);
    expect(multicastCount(0.89)).toBe(2);
    expect(multicastCount(0.91)).toBe(3);
    expect(multicastCount(0.979)).toBe(3);
    expect(multicastCount(0.99)).toBe(4);
  });

  it("multicast: a drop of several tokens is a mix, never two of one kind", () => {
    let multi = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const g = new Game(openShrine(), duo, seed, 1, { powerups: true });
      for (let i = 0; i < POWER.firstToken; i++) g.step();
      const kinds = g.tokens.map((t) => t.kind);
      expect(kinds.length).toBeGreaterThanOrEqual(1);
      expect(kinds.length).toBeLessThanOrEqual(4);
      expect(new Set(kinds).size).toBe(kinds.length);
      if (kinds.length > 1) multi++;
    }
    // About 40% of drops are multiples.
    expect(multi).toBeGreaterThan(10);
    expect(multi).toBeLessThan(40);
  });

  it("only power-ups switched on in the item screen turn up", () => {
    const g = new Game(openShrine(), duo, 3, 1, { powerups: true, weights: { mud: 5, tide: 5, solar: 0 }, tokenGap: 5 });
    const seen = new Set<PowerKind>();
    for (let i = 0; i < 400; i++) {
      g.step();
      for (const t of g.tokens) seen.add(t.kind);
    }
    expect([...seen].sort()).toEqual(["mud", "tide"]);
    // With one kind on, it can come every time.
    const one = new Game(openShrine(), duo, 3, 1, { powerups: true, weights: { solar: 1 }, tokenGap: 5 });
    let n = 0;
    for (let i = 0; i < 200; i++) {
      one.step();
      n = Math.max(n, one.tokens.filter((t) => t.kind === "solar").length);
    }
    expect(n).toBeGreaterThan(0);
    expect(POWER_KINDS.length).toBe(14);
  });

  it("item frequency sliders: items turn up in proportion to each other", () => {
    // Mud at 9 and Tide at 1 (and the last kind never comes twice running, so count over many drops).
    const g = new Game(openShrine(), duo, 11, 1, { powerups: true, weights: { mud: 9, tide: 1, wall: 9 }, tokenGap: 3, multicast: false });
    const seen = new Map<number, PowerKind>();
    for (let i = 0; i < 4000; i++) {
      g.step();
      for (const t of g.tokens) seen.set(t.id, t.kind);
      g.tokens = [];
    }
    const count = (k: PowerKind) => [...seen.values()].filter((x) => x === k).length;
    expect(count("tide")).toBeGreaterThan(0);
    expect(count("mud")).toBeGreaterThan(3 * count("tide"));
    expect(count("wall")).toBeGreaterThan(3 * count("tide"));
  });

  it("multicast sliders: ratios of each other, all zero means one at a time", () => {
    expect(multicastCount(0.4, [1, 1, 0, 0])).toBe(1);
    expect(multicastCount(0.6, [1, 1, 0, 0])).toBe(2);
    expect(multicastCount(0.99, [0, 0, 0, 5])).toBe(4);
    expect(multicastCount(0.5, [0, 0, 0, 0])).toBe(1);
    // The default notches weigh exactly the default odds; the notches run 2 to 100, about 1.5x apart.
    expect(multicastWeights(MULTICAST_DEFAULT)).toEqual(MULTICAST.map((p) => Math.round(p * 100)));
    expect(multicastWeights([10, 0, 0, 1])).toEqual([100, 0, 0, 2]);
    expect(MULTICAST_NOTCHES[1]).toBe(2);
    expect(MULTICAST_NOTCHES.at(-1)).toBe(100);
    for (let i = 2; i < MULTICAST_NOTCHES.length; i++) expect(MULTICAST_NOTCHES[i]! / MULTICAST_NOTCHES[i - 1]!).toBeLessThanOrEqual(2);
  });

  it("presets: Classic is the defaults, each is valid, and any change reads as Custom", () => {
    const classic = ITEM_PRESETS.find((p) => p.id === "classic")!;
    expect(classic.items).toEqual(defaultItems());
    expect(classic.seconds).toBe(20);
    expect(matchPreset(20, defaultItems())?.id).toBe("classic");
    expect(matchPreset(0, defaultItems())?.id).toBe("none");
    for (const p of ITEM_PRESETS) {
      expect(cleanItems(p.items, defaultItems())).toEqual(p.items);
      expect(p.seconds === 0 || TOKEN_RATES.some((r) => r.seconds === p.seconds)).toBe(true);
      if (p.id !== "none") expect(matchPreset(p.seconds, structuredClone(p.items))?.id).toBe(p.id);
    }
    const tweaked = defaultItems();
    tweaked.weights.mud = 7;
    expect(matchPreset(20, tweaked)).toBeNull();
    expect(matchPreset(15, defaultItems())).toBeNull();
  });

  it("slots: the host can set one or two on every map", () => {
    expect(new Game(shrineFor("fairy-ring", 2), duo, 7, undefined, { powerups: true, slots: 2 }).slots).toBe(2);
    expect(new Game(shrineFor("ember-road", 2), duo, 7, undefined, { powerups: true, bonfire: true, slots: 1 }).slots).toBe(1);
  });
});

const samePos = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x === b.x && a.y === b.y;
