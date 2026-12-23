import { describe, expect, it } from "vitest";
import { Tile, pt } from "../src/engine/board.js";
import { DYING, bankLine, craterTiles, crowdSpot, terraceHeight } from "../src/engine/dying.js";
import { Game, lightRadius } from "../src/engine/game.js";
import { shrineById } from "../src/engine/maps.js";
import type { ServerMsg, StoryLine, StoryView } from "../src/engine/protocol.js";
import { DyingRoom, type Stand } from "../src/server/dying.js";

/** Rook by the fire on the Kindling ground with one wisp, and a flame. */
function lit(shrine: string = DYING.shrine) {
  const g = new Game(shrineById(shrine), [{ id: 1, guild: 0, name: "Rook" }], 7, [1, 0], { roundTicks: 4000 });
  g.flame = 55;
  g.dimTicks = 5;
  g.respawnPause = 3;
  const c = g.board.center, rook = g.players[0]!, w = g.wisps[0]!;
  rook.pos = rook.prev = pt(c.x, c.y + 4);
  return { g, c, rook, w };
}
const put = (w: Game["wisps"][number], x: number, y: number) => (w.pos = w.prev = pt(x, y));

describe("the light law", () => {
  it("lights 14 tiles at a full flame and 4 at a low one, and closes to nothing", () => {
    expect(lightRadius(100)).toBe(14);
    expect(lightRadius(10)).toBe(4);
    expect(lightRadius(55)).toBe(9);
    expect(lightRadius(0)).toBe(0);
    expect(lightRadius(5)).toBeLessThan(4);
  });

  it("drains the flame every tick, never below its floor, and a bank feeds it", () => {
    const { g, c, w } = lit();
    g.flameDrain = 2;
    g.flameFeed = 6;
    put(w, c.x + 6, c.y);
    g.step();
    expect(g.flame).toBe(53);
    g.flameFloor = 52.5;
    g.step();
    g.step();
    expect(g.flame).toBe(52.5);
    // On the rim: banked two ticks on, and the fire flares.
    g.flameDrain = 0;
    put(w, c.x + 2, c.y);
    g.step();
    g.step();
    expect(g.scores[0]).toBe(1);
    expect(g.flame).toBe(58.5);
    expect(g.snapshot().flame).toBe(58.5);
    expect(g.snapshot().lit).toBe(lightRadius(58.5));
  });

  it("a wisp left outside the light dims and goes out, without scoring", () => {
    const { g, c, w } = lit();
    put(w, c.x + 12, c.y);
    for (let i = 0; i < 4; i++) g.step();
    expect(g.snapshot().wisps[0]!.dim).toBeCloseTo(0.8);
    expect(g.outs).toEqual([]);
    g.step();
    expect(g.outs).toEqual([{ tick: 5, wisp: w.id }]);
    expect(g.away.has(w.id)).toBe(true);
    expect(g.scores[0]).toBe(0);
    expect(g.snapshot().outs).toEqual([{ tick: 5, wisp: w.id }]);
  });

  it("a wisp in the light never dims, and one brought back into it starts again", () => {
    const { g, c, w } = lit();
    put(w, c.x + 8, c.y);
    for (let i = 0; i < 12; i++) g.step();
    expect(g.dark.has(w.id)).toBe(false);
    put(w, c.x + 12, c.y);
    for (let i = 0; i < 3; i++) g.step();
    expect(g.dark.get(w.id)).toBe(3);
    put(w, c.x + 8, c.y);
    g.step();
    expect(g.dark.has(w.id)).toBe(false);
  });

  it("a staff on a dimming wisp brings its light back", () => {
    const { g, c, rook, w } = lit();
    put(w, c.x, c.y + 12);
    for (let i = 0; i < 3; i++) g.step();
    expect(g.dark.get(w.id)).toBe(3);
    rook.pos = rook.prev = pt(c.x, c.y + 6);
    g.command(1, { action: { kind: "staff", wisp: w.id } });
    for (let i = 0; i < 3; i++) g.step();
    expect(g.dark.has(w.id)).toBe(false);
    expect(g.outs).toEqual([]);
  });

  it("the light shrinks with the flame, so a wisp that was lit is left in the dark", () => {
    const { g, c, w } = lit();
    put(w, c.x + 8, c.y);
    g.step();
    expect(g.dark.has(w.id)).toBe(false);
    g.flame = 20;
    g.step();
    expect(g.dark.get(w.id)).toBe(1);
  });

  it("a wisp held in the ground stays lit when the hold is a helping one", () => {
    const { g, c, w } = lit();
    put(w, c.x + 12, c.y);
    g.rooted.set(w.id, 1);
    g.rootedLit = true;
    for (let i = 0; i < 12; i++) g.step();
    expect(g.outs).toEqual([]);
    expect(g.dark.has(w.id)).toBe(false);
    expect(g.snapshot().rootLit).toBe(true);
  });

  it("with a cloud set, the cloud's edge and not the light's is where a wisp is lost", () => {
    const { g, c, w } = lit();
    g.cloudAt = 11;
    // Outside the light (9 tiles at this flame), inside the cloud's edge: safe.
    put(w, c.x + 10, c.y);
    for (let i = 0; i < 8; i++) g.step();
    expect(g.outs).toEqual([]);
    expect(g.snapshot().wisps[0]!.dim).toBeUndefined();
    expect(g.snapshot().cloud).toBe(11);
    // The cloud comes in over it: it fades and is lost.
    g.cloudAt = 9;
    for (let i = 0; i < 5; i++) g.step();
    expect(g.away.has(w.id)).toBe(true);
    expect(g.scores[0]).toBe(0);
  });

  it("with no flame set, nothing dims", () => {
    const { g, c, w } = lit();
    g.flame = null;
    put(w, c.x + 12, c.y);
    for (let i = 0; i < 12; i++) g.step();
    expect(g.away.has(w.id)).toBe(false);
    expect(g.snapshot().flame).toBeUndefined();
  });
});

describe("the glass", () => {
  it("the crater is glass that reaches the brazier's rim, clear of the brazier itself", () => {
    const b = shrineById(DYING.craterShrine).board, base = shrineById(DYING.shrine).board;
    const tiles = craterTiles(base);
    expect(tiles.length).toBeGreaterThan(30);
    for (const p of tiles) expect(b.tile(p)).toBe(Tile.Rime);
    expect(tiles.some((p) => b.inBankZone(p))).toBe(true);
    // The Kindling ground itself is untouched.
    expect(base.tiles.includes(Tile.Rime)).toBe(false);
  });

  it("a wisp on the glass slides to the brazier and banks itself, from anywhere on it", () => {
    const base = shrineById(DYING.shrine).board;
    for (const p of craterTiles(base)) {
      const { g, w } = lit(DYING.craterShrine);
      g.slideHome = true;
      g.dimTicks = 0;
      if (g.board.inBankZone(p)) continue;
      put(w, p.x, p.y);
      for (let i = 0; i < 12 && g.scores[0] === 0; i++) g.step();
      expect(g.scores[0], `from ${p.x},${p.y}`).toBe(1);
    }
  });

  it("the glass takes a wisp out of his staff", () => {
    const { g, c, rook, w } = lit(DYING.craterShrine);
    g.slideHome = true;
    put(w, c.x, c.y - 6);
    rook.pos = rook.prev = pt(c.x + 6, c.y - 6);
    g.command(1, { action: { kind: "staff", wisp: w.id } });
    g.step();
    g.step();
    // It went toward the fire, not toward him.
    expect(w.pos.x).toBe(c.x);
    expect(w.pos.y).toBeGreaterThan(c.y - 6);
  });
});

function play(stand: Stand | null, seed = 99, max = 3000, set: Partial<DyingRoom["switches"]> = {}) {
  let s = seed;
  const room = new DyingRoom({ every: () => () => {} }, () => (s = (s * 48271) % 2147483647), stand);
  Object.assign(room.switches, set);
  const lines: StoryLine[] = [], parts: string[] = [], shrines: string[] = [], views: NonNullable<NonNullable<ServerMsg & { t: "room" }>["room"]["story"]>["dying"][] = [];
  let hush = 0;
  room.connect((m: ServerMsg) => {
    if (m.t === "say") lines.push(...m.lines);
    if (m.t === "room") {
      const p = m.room.story!.dying!.part;
      views.push(m.room.story!.dying);
      if (parts[parts.length - 1] !== p) (parts.push(p), shrines.push(m.room.shrine));
    }
  }).message(JSON.stringify({ t: "hello", name: "Rook" }));
  const seen = lines.length;
  let n = 0;
  while (room.state.phase !== "results" && n < max) {
    const before = lines.length;
    room.onTick();
    n++;
    if (room.state.part === "bottom" || room.state.part === "stills") hush += lines.length - before;
  }
  return { room, lines, parts, shrines, opening: lines.slice(0, seen), hush, views };
}

describe("runs 6 and 7, the dying brazier", () => {
  it("an idle player's run 6 lasts 80 ticks, and no run 6 lasts longer than 150", () => {
    const idle = play("idle", 5, 400);
    expect(idle.room.lasted).toBe(DYING.six.minTicks);
    const best = play("juggle", 5);
    expect(best.room.lasted).toBeGreaterThan(DYING.six.minTicks);
    expect(best.room.lasted).toBeLessThanOrEqual(DYING.six.maxTicks);
  });

  it("run 6 cannot be won: the flame is down to embers by its end however he plays", () => {
    for (const stand of ["juggle", "hold"] as Stand[]) {
      const { room } = play(stand, 31);
      expect(room.curve[room.lasted + DYING.bottom.fall - 1]).toBeLessThanOrEqual(DYING.bottom.level + 0.01);
    }
  });

  it("plays through as one piece: run 6, its bottom, the stills, run 7, the hold, the picture, the village", () => {
    const { room, parts, shrines, lines, hush } = play("hold");
    expect(parts).toEqual(["six", "bottom", "stills", "seven", "lifted", "risen", "after"]);
    expect(shrines).toEqual([DYING.shrine, DYING.shrine, DYING.shrine, DYING.craterShrine, DYING.craterShrine, DYING.craterShrine, DYING.craterShrine]);
    expect(room.state.phase).toBe("results");
    expect(room.state.game.flame).toBe(100);
    // Nobody speaks from the bottom until she has landed.
    expect(hush).toBe(0);
    const said = lines.map((l) => l.text);
    expect(said[0]).toBe("It's low, Rook. Feed it. Nearest first.");
    expect(said).toContain("Budge up, Rook.");
    expect(said).toContain("That one's yours, Rook. At my age?");
    expect(said).toContain("There. That'll hold.");
    expect(said.slice(-3)).toEqual(["That'll do, Rook. You never know when to stop.", "Nine seconds from the terrace. I counted.", "Slow. I used to be quick."]);
    // The first sound from the crowd is two children.
    expect(lines.filter((l) => l.text === "Granny!").map((l) => l.who)).toEqual(["Nell", "Sefa"]);
    // Rook has no line, nobody calls once Hesta's voice has cut off, and nothing is ever said about losing or sinking.
    // Rook only thinks: his lines are thoughts, never voiced.
    expect(lines.filter((l) => l.who === "Rook").every((l) => l.thought && l.quiet)).toBe(true);
    const cut = said.indexOf("North one. Then the..."), budge = said.indexOf("Budge up, Rook.");
    expect(cut).toBeGreaterThan(0);
    expect(budge).toBe(cut + 1);
    expect(room.state.end!.summary!.trim()).toBe("");
    expect(JSON.stringify([said, room.state.end])).not.toMatch(/sink|lost|lose|fail/i);
  });

  it("the cloud comes in a step each time the flame falls past a mark, with a lurch, and never goes back out", () => {
    const { views } = play("idle", 5, 400);
    const six = views.filter((v) => v!.part === "six");
    const C = DYING.cloud;
    expect(six[0]!.cloud).toBe(C.start);
    expect(six[0]!.lurch).toBe(0);
    // An idle player banks nothing, so nothing pushes it back: it only comes in, by whole steps.
    for (let i = 1; i < six.length; i++) {
      const d = six[i - 1]!.cloud! - six[i]!.cloud!;
      expect(d === 0 || Math.abs(d % C.stepIn) < 1e-9).toBe(true);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(six[i]!.lurch! - six[i - 1]!.lurch!).toBeCloseTo(d / C.stepIn);
    }
    expect(six[six.length - 1]!.cloud).toBe(C.start - C.stepIn * C.stepsAt.length);
  });

  it("a bank pushes the cloud back a tile, at once, and the push eases off", () => {
    let s = 4242;
    const room = new DyingRoom({ every: () => () => {} }, () => (s = (s * 48271) % 2147483647), "juggle");
    room.connect(() => {}).message(JSON.stringify({ t: "hello", name: "Rook" }));
    let pushed = false, eased = false, last = room.state.cloud, lastStep = 0;
    while (room.state.part === "six") {
      const banked = room.state.game.scores[0]!;
      room.onTick();
      if ((room.state.part as string) !== "six") break;
      const now = room.state.cloud, stepped = room.state.lurch !== lastStep;
      if (!stepped && room.state.game.scores[0]! > banked && now > last) pushed = true;
      if (!stepped && room.state.game.scores[0]! === banked && now < last) eased = true;
      expect(now).toBeLessThanOrEqual(DYING.cloud.start + DYING.cloud.pushMax);
      last = now;
      lastStep = room.state.lurch;
    }
    expect(pushed).toBe(true);
    expect(eased).toBe(true);
  });

  it("the bottom is the same ten seconds however he played: the cloud closes, over Rook too, the sounds go one by one, then orange from above", () => {
    for (const stand of ["juggle", "idle"] as Stand[]) {
      const { views } = play(stand, 31, 400);
      const low = views.filter((v) => v!.part === "bottom");
      const B = DYING.bottom;
      // One view when the part turns, then one a tick.
      expect(low.length).toBe(B.ticks);
      expect(low.every((v) => v!.cloud === B.radius)).toBe(true);
      const first = (k: "blind" | "orange") => low.findIndex((v) => v![k]);
      const lastOn = (k: "fire" | "bell" | "great") => low.map((v) => !!v![k]).lastIndexOf(true);
      expect(first("blind")).toBe(B.blindAt);
      expect(lastOn("fire")).toBe(B.fireOff - 1);
      expect(lastOn("great")).toBe(B.greatOff - 1);
      expect(B.fireOff).toBeLessThan(B.crowdOff);
      expect(B.crowdOff).toBeLessThan(B.greatOff);
      expect(B.greatOff).toBeLessThan(B.bellOff);
      // The bell is the last sound, alone, and stops before the light.
      expect(lastOn("bell")).toBe(B.bellOff - 1);
      expect(first("orange")).toBe(B.orange);
      // The faces fade in and out, the comet falls on the map, and her picture comes up over the strike while the new board waits.
      const T = DYING.landingShow;
      const stills = views.filter((v) => v!.part === "stills");
      expect(stills.filter((v) => v!.still === 0).length).toBe(T.faces);
      expect(stills.filter((v) => v!.still === 0).every((v) => v!.stillTicks === T.faces)).toBe(true);
      expect(stills.filter((v) => v!.comet !== undefined).map((v) => v!.comet)).toEqual([...Array(T.comet).keys()]);
      const hers = views.filter((v) => v!.still === 2);
      expect(hers.length).toBe(T.hesta);
      expect(hers.every((v) => v!.part === "seven")).toBe(true);
    }
  });

  it("with the comet on the map switched off, the three pictures play as before", () => {
    const room = new DyingRoom({ every: () => () => {} }, () => 7, "idle");
    room.switches.cometOnMap = false;
    const views: NonNullable<StoryView["dying"]>[] = [];
    room.connect(() => {}).message(JSON.stringify({ t: "hello", name: "Rook" }));
    for (let n = 0; n < 400 && room.state.part !== "seven"; n++) room.onTick(), views.push(room.storyView().dying!);
    expect([...new Set(views.filter((v) => v.part === "stills").map((v) => v.still))]).toEqual([0, 1, 2]);
    expect(views.some((v) => v.comet !== undefined)).toBe(false);
  });

  it("under the cloud he can walk and has no wisp to put his staff on", () => {
    let s = 77;
    const room = new DyingRoom({ every: () => () => {} }, () => (s = (s * 48271) % 2147483647), null);
    const c = room.connect(() => {});
    c.message(JSON.stringify({ t: "hello", name: "Rook" }));
    while (room.state.part !== "bottom") room.onTick();
    for (let i = 0; i <= DYING.bottom.blindAt; i++) room.onTick();
    const g = room.state.game, rook = g.players[0]!;
    const w = g.wisps[0]!;
    c.message(JSON.stringify({ t: "act", action: { kind: "staff", wisp: w.id } }));
    room.onTick();
    expect(rook.action.kind).not.toBe("staff");
    const at = { ...rook.pos };
    c.message(JSON.stringify({ t: "act", action: { kind: "walk", to: { x: at.x + 2, y: at.y } } }));
    room.onTick();
    room.onTick();
    expect(rook.pos).not.toEqual(at);
  });

  it("her line gives back the wisps the cloud took in the last 40 ticks, held from her first moment; with the switch off, none", () => {
    const on = play("idle", 77, 400);
    expect(on.room.gaveBack).toBeGreaterThan(0);
    const off = play("idle", 77, 400, { lineGivesBack: false });
    expect(off.room.gaveBack).toBe(0);
    let s = 77;
    const room = new DyingRoom({ every: () => () => {} }, () => (s = (s * 48271) % 2147483647), "idle");
    room.connect(() => {}).message(JSON.stringify({ t: "hello", name: "Rook" }));
    while (room.state.part !== "seven") room.onTick();
    const g = room.state.game;
    const live = g.wisps.filter((w) => !g.away.has(w.id));
    expect(live.length).toBeGreaterThanOrEqual(Math.min(12, room.gaveBack));
    expect(live.every((w) => g.rooted.get(w.id) === 2)).toBe(true);
    for (const w of live) expect(g.board.tile(w.pos)).toBe(Tile.Floor);
  });

  it("Lumi does not call unless the switch is on; then she calls with her Kindling calls after Hesta's voice stops", () => {
    expect(play("hold", 12).lines.some((l) => l.who === "Lumi" && l.text.startsWith("Dad."))).toBe(false);
    const { lines } = play("hold", 12, 3000, { lumiCalls: true });
    const calls = lines.filter((l) => l.who === "Lumi" && l.text.startsWith("Dad."));
    expect(calls.length).toBeGreaterThan(0);
    for (const l of calls) expect(l.text).toMatch(/^Dad\. (North|South|East|West|North-east|North-west|South-east|South-west) one\.$/);
    expect(lines.indexOf(calls[0]!)).toBeGreaterThan(lines.findIndex((l) => l.text === "North one. Then the..."));
  });

  it("every bank in run 7 lifts the island, and nine fill the fire", () => {
    const { views } = play("juggle", 8);
    const seven = views.filter((v) => v!.part === "seven" || v!.part === "lifted");
    expect(seven[0]!.lift).toBe(0);
    expect(seven[0]!.lifts).toBe(9);
    expect(seven[seven.length - 1]!.lift).toBe(9);
    for (let i = 1; i < seven.length; i++) expect(seven[i]!.lurch! - seven[i - 1]!.lurch!).toBe(seven[i]!.lift! - seven[i - 1]!.lift!);
  });

  it("the landing puts Rook and the wisps clear of the crater, and loses none", () => {
    let s = 77;
    const room = new DyingRoom({ every: () => () => {} }, () => (s = (s * 48271) % 2147483647), "idle");
    room.connect(() => {}).message(JSON.stringify({ t: "hello", name: "Rook" }));
    while (room.state.part !== "stills") room.onTick();
    // He walks onto the very spot.
    const g0 = room.state.game, c = g0.board.center;
    g0.players[0]!.pos = pt(c.x + DYING.landing.at[0], c.y + DYING.landing.at[1]);
    const had = g0.wisps.filter((w) => !g0.away.has(w.id)).length;
    while ((room.state.part as string) !== "seven") room.onTick();
    const g = room.state.game, at = pt(c.x + DYING.landing.at[0], c.y + DYING.landing.at[1]);
    const rook = g.players[0]!, hesta = g.players[1]!;
    expect(Math.hypot(rook.pos.x - at.x, rook.pos.y - at.y)).toBeGreaterThanOrEqual(DYING.landing.blast - 0.8);
    expect(g.board.tile(rook.pos)).toBe(Tile.Floor);
    expect(hesta.pos).toEqual(at);
    const live = g.wisps.filter((w) => !g.away.has(w.id));
    expect(live.length).toBeGreaterThanOrEqual(had);
    for (const w of live) expect(g.board.tile(w.pos)).toBe(Tile.Floor);
  });

  it("in run 7 Hesta holds the far wisps, never moves, and lets go when Rook takes hold", () => {
    let s = 123;
    const room = new DyingRoom({ every: () => () => {} }, () => (s = (s * 48271) % 2147483647), "idle");
    room.switches.lineGivesBack = false;
    room.connect(() => {}).message(JSON.stringify({ t: "hello", name: "Rook" }));
    while (room.state.part !== "seven") room.onTick();
    for (let i = 0; i < 20; i++) room.onTick();
    const g = room.state.game, hesta = g.players[1]!, rook = g.players[0]!;
    const c = g.board.center, far = g.wisps.filter((w) => !g.away.has(w.id) && Math.hypot(w.pos.x - c.x, w.pos.y - c.y) > lightRadius(g.flame!));
    expect(far.length).toBeGreaterThanOrEqual(2);
    expect(g.rooted.size).toBe(Math.min(DYING.seven.holds, far.length));
    expect([...g.rooted.values()].every((id) => id === hesta.id)).toBe(true);
    const at = { ...hesta.pos };
    // Left alone for a long while, nothing she holds goes out.
    const held = [...g.rooted.keys()];
    for (let i = 0; i < 60; i++) {
      room.onTick();
      expect(g.outs.filter((o) => held.includes(o.wisp))).toEqual([]);
    }
    expect([...g.rooted.keys()]).toEqual(held);
    expect(hesta.pos).toEqual(at);
    const id = [...g.rooted.keys()][0]!, w = g.wisps[id]!;
    rook.pos = rook.prev = g.nearestFree(pt(Math.round((w.pos.x + g.board.center.x) / 2), Math.round((w.pos.y + g.board.center.y) / 2)), 0);
    g.command(1, { action: { kind: "staff", wisp: id } });
    room.onTick();
    room.onTick();
    expect(g.rooted.has(id)).toBe(false);
  });

  it("she says what each bank did: the lurches, the village in sight, the wall, the stars; the rest are silent", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(bankLine)).toEqual(["first", "second", "seen", "wall", "stars", null, null, null, null]);
    const { lines } = play("juggle", 8);
    const said = lines.map((l) => l.text), B = DYING.seven.bank;
    // The two that must land always do, in order, before the falter and the last bank's line.
    const at = [B.first, B.stars, "That one's yours, Rook. At my age?", "There. That'll hold."].map((t) => said.indexOf(t));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    // Each of her bank lines is said at most once, and the cut line is gone.
    for (const t of Object.values(B)) expect(said.filter((x) => x === t).length).toBeLessThanOrEqual(1);
    expect(said).not.toContain("My hands, your legs.");
    expect(said.join(" ")).not.toMatch(/sink/i);
  });
  it("she falters once the fire is nearly full, holds nothing after, and the last wisps are his", () => {
    const { room, lines } = play("hold", 2024);
    expect(room.state.faltered).toBe(true);
    expect(room.state.game.rooted.size).toBe(0);
    const i = lines.findIndex((l) => l.text.startsWith("That one's yours"));
    expect(i).toBeGreaterThan(0);
    expect(lines.slice(i + 1).filter((l) => !l.thought).map((l) => l.text)).toEqual(["There. That'll hold.", "That'll do, Rook. You never know when to stop.", "Nine seconds from the terrace. I counted.", "Slow. I used to be quick."]);
  });

  it("after eight banks the fire waits for him: he thinks it, again every 7 s he leaves it, and her last line comes when he banks it", () => {
    let s = 2024;
    const room = new DyingRoom({ every: () => () => {} }, () => (s = (s * 48271) % 2147483647), "hold");
    const lines: StoryLine[] = [];
    const conn = room.connect((m: ServerMsg) => void (m.t === "say" && lines.push(...m.lines)));
    conn.message(JSON.stringify({ t: "hello", name: "Rook" }));
    for (let n = 0; n < 3000 && !lines.some((l) => l.text === "There. That'll hold."); n++) room.onTick();
    const g = room.state.game;
    expect(g.flame).toBe(90);
    // He stops: nothing brings the last one in, and he thinks it, then again and again.
    (room as unknown as { stand: string }).stand = "idle";
    const from = lines.length;
    for (let n = 0; n < 120; n++) (g.command(1, { action: { kind: "idle" } }), room.onTick());
    expect(g.flame).toBe(90);
    expect(room.state.part).toBe("seven");
    const thoughts = lines.slice(from).filter((l) => l.who === "Rook");
    expect(thoughts[0]!.text).toBe("There's one still out there. Just in case.");
    expect(thoughts.slice(1, 5).map((l) => l.text)).toEqual(["One more. Just in case.", "One left out there. Not leaving it.", "One more. Just in case.", "One left out there. Not leaving it."]);
    expect(thoughts.length).toBeGreaterThanOrEqual(5);
    expect(thoughts.every((l) => l.thought && l.quiet && l.player === 1)).toBe(true);
    // He goes back to it: it banks, she says the fond line, and the run ends as before.
    (room as unknown as { stand: string }).stand = "hold";
    for (let n = 0; n < 3000 && room.state.phase !== "results"; n++) room.onTick();
    expect(room.state.phase).toBe("results");
    expect(lines.filter((l) => !l.thought).map((l) => l.text).slice(-3)[0]).toBe("That'll do, Rook. You never know when to stop.");
  });

  it("she remarks on the fire only if he kept it alive a long time", () => {
    expect(play("idle", 9, 400).lines.some((l) => l.text.startsWith("Still warm"))).toBe(false);
    const long = play("juggle", 9);
    expect(long.room.lasted).toBeGreaterThanOrEqual(DYING.seven.warmAfter);
    expect(long.lines.some((l) => l.text.startsWith("Still warm"))).toBe(true);
  });
});

describe("the village in runs 6 and 7", () => {
  it("stand on Hesta's terrace, past the north edge and above the field, never on it; shown unless switched off", () => {
    const b = shrineById(DYING.shrine).board, T = DYING.terrace;
    expect(DYING.terrace.slots.length).toBe(DYING.crowd.length);
    expect(DYING.switches.crowdShown).toBe(true);
    for (let i = 0; i < DYING.crowd.length; i++) {
      const at = crowdSpot(b, i), tile = pt(Math.floor(at.x), Math.floor(at.y));
      // Off every walkable tile, north of the last of them.
      expect(!b.inside(tile) || b.tile(tile) === Tile.Edge).toBe(true);
      expect(b.center.y + 0.5 - at.y).toBeGreaterThan(T.front);
      expect(terraceHeight(b, at.x, at.y)).toBe(T.top);
      // Clear of the head of the steps.
      expect(Math.abs(at.x - b.center.x - 0.5)).toBeGreaterThan(T.stepsHalf);
    }
    // The steps start past the last floor tile and climb to the terrace; the field is flat.
    for (let x = 0; x < b.width; x++) for (let y = 0; y < b.height; y++) if (b.tile(pt(x, y)) !== Tile.Edge) expect(terraceHeight(b, x + 0.5, y + 0.5)).toBe(0);
    expect(terraceHeight(b, b.center.x + 0.5, b.center.y + 0.5 - (T.stepsFrom + T.front) / 2)).toBeCloseTo(T.top / 2);
  });
});
