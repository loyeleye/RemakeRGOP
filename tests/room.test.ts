import { TOKEN_RATES, multicastWeights } from "../src/engine/powerups.js";
import { describe, expect, it } from "vitest";
import { Game, ROUND_TICKS, COUNTDOWN_TICKS, TICK_MS } from "../src/engine/game.js";
import { HARVEST } from "../src/engine/harvest.js";
import { Mover } from "../src/engine/board.js";
import { REPLACED_BY, allShrines, inLobby, shrineFor } from "../src/engine/maps.js";
import { botCommand } from "../src/engine/bot.js";
import { HARVEST_SECONDS, type ServerMsg } from "../src/engine/protocol.js";
import { Room, type Clock } from "../src/server/room.js";

const manualClock = (): Clock & { fire(): void } => {
  let fn: (() => void) | null = null;
  return {
    every(_ms, f) {
      fn = f;
      return () => (fn = null);
    },
    fire() {
      fn?.();
    },
  };
};

function client(room: Room) {
  const inbox: ServerMsg[] = [];
  const conn = room.connect((m) => inbox.push(m));
  const send = (m: object) => conn.message(JSON.stringify(m));
  const last = <T extends ServerMsg["t"]>(t: T) => inbox.filter((m) => m.t === t).at(-1) as Extract<ServerMsg, { t: T }> | undefined;
  return { inbox, send, last, conn };
}

describe("room", () => {
  it("passes an Inertia target (a player id) through to the game", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    const b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    a.send({ t: "tokenRate", rate: 1 });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS; i++) clock.fire();
    const game = (room as unknown as { game: Game }).game;
    const ada = game.players[0]!;
    const bo = game.players[1]!;
    bo.pos = { x: ada.pos.x + 1, y: ada.pos.y } as never;
    ada.items = [{ kind: "inertia", until: game.tick + 50 } as never];
    a.send({ t: "act", use: { player: bo.id } });
    clock.fire();
    expect((bo as unknown as { inertiaUntil: number }).inertiaUntil).toBeGreaterThan(game.tick);
  });

  it("the item screen: the host picks which power-ups turn up, and none at all turns them off", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    const b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    const items = () => a.last("room")!.room.items;
    expect(items().weights.mud).toBe(3);
    expect(items().multicast).toEqual([9, 7, 4, 1]);
    expect(items().slots).toBe(0);
    b.send({ t: "items", items: { slots: 2 } }); // not host: ignored
    expect(items().slots).toBe(0);
    // Out-of-range values are dropped; the rest stick.
    a.send({ t: "items", items: { weights: { mud: 5, tide: 6, nonsense: 3 } as never, multicast: [10, -1, 5, 11], slots: 7 as never } });
    expect(items().weights.mud).toBe(5);
    expect(items().weights.tide).toBe(3);
    expect(items().multicast).toEqual([10, 7, 5, 1]);
    expect(multicastWeights(items().multicast)).toEqual([100, 30, 12, 2]);
    expect(items().slots).toBe(0);
    expect(a.last("room")!.room.powerups).toBe(true);
    const off = Object.fromEntries(Object.keys(items().weights).map((k) => [k, 0]));
    a.send({ t: "items", items: { weights: off as never } });
    expect(a.last("room")!.room.powerups).toBe(false);
    a.send({ t: "items", items: { weights: { ...off, mud: 3 } as never, slots: 2 } });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS; i++) clock.fire();
    const game = (room as unknown as { game: Game }).game;
    expect(game.opts.weights?.mud).toBe(3);
    expect(game.opts.weights?.tide).toBe(0);
    expect(game.slots).toBe(2);
  });

  it("passes the slot through with a use", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS; i++) clock.fire();
    const game = (room as unknown as { game: Game }).game;
    const ada = game.players[0]!;
    ada.items = [{ kind: "mud", until: game.tick + 50 }, { kind: "double", until: game.tick + 50 }];
    (game as unknown as { slots: number }).slots = 2;
    a.send({ t: "act", use: { slot: 1 } });
    clock.fire();
    expect(ada.items[1] ?? null).toBeNull();
    expect(ada.items[0]?.kind).toBe("mud");
  });

  it("runs lobby -> countdown -> round -> results", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    const b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    expect(a.last("room")!.room.players.map((p) => p.guild)).toEqual([0, 1]);
    b.send({ t: "start" }); // not host: ignored
    expect(a.last("room")!.room.phase).toBe("lobby");
    a.send({ t: "shrine", shrine: "ember-quarry" });
    a.send({ t: "start" });
    expect(b.last("room")!.room.phase).toBe("countdown");
    for (let i = 0; i < COUNTDOWN_TICKS; i++) clock.fire();
    expect(b.last("room")!.room.phase).toBe("playing");
    a.send({ t: "act", action: { kind: "staff", wisp: 0 } });
    a.send({ t: "act", action: { kind: "staff", wisp: 999 } }); // invalid: dropped
    for (let i = 0; i < ROUND_TICKS; i++) clock.fire();
    expect(a.last("tick")!.snap.tick).toBe(ROUND_TICKS);
    expect(a.last("room")!.room.phase).toBe("results");
    a.send({ t: "lobby" });
    expect(b.last("room")!.room.phase).toBe("lobby");
  });

  it("power-up tokens: the host picks how often they appear, from Never (off) to Very often", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    const b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    // A new room has power-ups on, a token every 20 s.
    const every20 = TOKEN_RATES.findIndex((r) => r.seconds === 20);
    expect(a.last("room")!.room).toMatchObject({ tokenRate: every20, powerups: true });
    b.send({ t: "tokenRate", rate: 4 }); // not host: ignored
    a.send({ t: "tokenRate", rate: 99 }); // out of range: ignored
    expect(a.last("room")!.room.tokenRate).toBe(every20);
    a.send({ t: "tokenRate", rate: 0 });
    expect(b.last("room")!.room).toMatchObject({ tokenRate: 0, powerups: false });
    a.send({ t: "tokenRate", rate: 1 });
    expect(b.last("room")!.room).toMatchObject({ tokenRate: 1, powerups: true });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 1; i++) clock.fire();
    expect(a.last("tick")!.snap.power).toBeDefined();
  });

  it("a leading featured shrine sets the match to Bonfire, and the host's own type comes back when another shrine leads", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    const b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    const view = () => a.last("room")!.room;
    a.send({ t: "match", mode: "score" });
    expect(view().match.mode).toBe("score");
    // A guest's vote for a Bonfire-only shrine counts while the host's type is Score.
    b.send({ t: "vote", shrine: "ember-road" });
    expect(view().shrine).toBe("ember-road");
    expect(view().match.mode).toBe("bonfire");
    expect(view().match.modeSetBy).toBe("ember-road");
    // The host's vote wins the tie, the lead moves to a general shrine, and Score is back.
    a.send({ t: "vote", shrine: "glacier-floe" });
    expect(view().shrine).toBe("glacier-floe");
    expect(view().match.mode).toBe("score");
    expect(view().match.modeSetBy).toBeUndefined();
    // Every shrine now seats three and four guilds, so a three-guild room can vote for any of them.
    a.send({ t: "teams", teams: 3 });
    a.send({ t: "vote", shrine: "aqueduct-courts" });
    b.send({ t: "vote", shrine: "aqueduct-courts" });
    expect(view().shrine).toBe("aqueduct-courts");
  });

  it("keeps a redrawn map's old version off the lobby's list wherever the new one seats the room", () => {
    // Every new version seats four guilds, so each old map is off the list everywhere.
    for (const old of ["fairy-ring", "misty-stones", "blossom-garden", "tidepool-steps", "night-glade", "castle-rise", "glacier", "sundial-court", "crystal-spire"]) for (const teams of [2, 3, 4]) expect(inLobby(old, teams)).toBe(false);
    for (const [old, next] of Object.entries(REPLACED_BY)) {
      expect(allShrines().some((s) => s.id === old)).toBe(true);
      // The new map has the old one's title, so the old one must be off the list wherever the new one is on it.
      expect(shrineFor(next, 2).name).toBe(shrineFor(old, 2).name);
      for (const teams of [2, 3, 4]) expect(inLobby(old, teams) && inLobby(next, teams)).toBe(false);
      expect(inLobby(next, 2)).toBe(true);
    }
    expect(inLobby("cascade-falls", 2)).toBe(true);
    // A vote for an old map doesn't count, however many guilds play.
    const room = new Room("ABCD", manualClock(), () => 5);
    const a = client(room);
    const b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    const view = () => a.last("room")!.room;
    a.send({ t: "vote", shrine: "glacier-floe" });
    b.send({ t: "vote", shrine: "tidepool-steps" });
    a.send({ t: "vote", shrine: "tidepool-steps" });
    expect(view().shrine).not.toBe("tidepool-steps");
    a.send({ t: "teams", teams: 4 });
    expect(view().shrine).not.toBe("tidepool-steps");
  });

  it("a round keeps its map, type and length when the players whose votes picked them drop out", () => {
    // A guest's vote puts a featured map in the lead, and the map sets the match's type and length.
    for (const [pick, mode, seconds] of [["thornwood-maze", "bonfire", 390], ["dark-harvest", "harvest", 540]] as const) {
      const clock = manualClock();
      const room = new Room("ABCD", clock, () => 5);
      const a = client(room), b = client(room);
      a.send({ t: "hello", name: "Ada" });
      b.send({ t: "hello", name: "Bo" });
      const token = b.last("welcome")!.token;
      const now = () => {
        const v = a.last("room")!.room;
        return [v.shrine, v.match.mode, v.match.seconds, v.match.modeSetBy, v.seed !== undefined];
      };
      b.send({ t: "vote", shrine: pick });
      const set = [pick, mode, seconds, pick, false];
      expect(now()).toEqual(set);
      a.send({ t: "start" });
      const round = [pick, mode, seconds, pick, a.last("room")!.room.seed !== undefined];
      // The voter's connection drops in the countdown: nobody's vote counts now, and the host's own type is Timed.
      b.conn.close();
      expect(a.last("room")!.room.players.find((q) => q.name === "Bo")!.connected).toBe(false);
      expect(now()).toEqual(round);
      for (let i = 0; i < COUNTDOWN_TICKS + 1; i++) clock.fire();
      expect(a.last("room")!.room.phase).toBe("playing");
      expect(now()).toEqual(round);
      // Back mid-round, and gone again: still the same round.
      const back = client(room);
      back.send({ t: "hello", name: "Bo", token });
      expect(back.last("room")!.room.shrine).toBe(pick);
      expect(now()).toEqual(round);
      back.conn.close();
      expect(now()).toEqual(round);
    }
    // Two general maps tied on one vote each: the first leads. Its voter goes, and the other map has the only vote.
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room), b = client(room), c = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    c.send({ t: "hello", name: "Cy" });
    const view = () => a.last("room")!.room;
    b.send({ t: "vote", shrine: "glacier-floe" });
    c.send({ t: "vote", shrine: "bastion-star" });
    expect(view().shrine).toBe("glacier-floe");
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 3; i++) clock.fire();
    b.conn.close();
    expect([view().phase, view().shrine]).toEqual(["playing", "glacier-floe"]);
    // The host goes too, and the room passes to Cy, whose vote was for the other map.
    a.conn.close();
    const cv = () => c.last("room")!.room;
    expect(cv().host).toBe(c.last("welcome")!.you);
    expect(cv().shrine).toBe("glacier-floe");
    // To the end of the round, and on the results screen, it is still the map that was played.
    for (let i = 0; i < ROUND_TICKS; i++) clock.fire();
    expect([cv().phase, cv().shrine, cv().match.seconds]).toEqual(["results", "glacier-floe", 120]);
    // Back in the lobby the votes of those still here count again.
    c.send({ t: "lobby" });
    expect([cv().phase, cv().shrine]).toEqual(["lobby", "bastion-star"]);
  });

  it("bonfire runs 3 to 20 minutes, and a big bonfire shrine sets its own length until the host picks", () => {
    const room = new Room("ABCD", manualClock(), () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    a.send({ t: "match", mode: "bonfire" });
    // The timed default of 2:00 is under Bonfire's range, so a shrine with no length of its own plays at 3:00.
    a.send({ t: "shrine", shrine: "moss-hollow" });
    expect(a.last("room")!.room.match.seconds).toBe(180);
    a.send({ t: "shrine", shrine: "six-hearths" });
    expect(a.last("room")!.room.match.seconds).toBe(240);
    // A shrine opens long enough for the fire to reach every hearth: Ember Road's five take five minutes.
    a.send({ t: "shrine", shrine: "ember-road" });
    expect(a.last("room")!.room.match.seconds).toBe(300);
    // Thornwood Maze is long to cross: it runs 6 to 20 minutes, and opens at 6 and a half.
    a.send({ t: "shrine", shrine: "thornwood-maze" });
    expect(a.last("room")!.room.match.seconds).toBe(390);
    a.send({ t: "match", seconds: 720 });
    expect(a.last("room")!.room.match.seconds).toBe(720);
    a.send({ t: "match", seconds: 300 }); // under the maze's six minutes: ignored
    expect(a.last("room")!.room.match.seconds).toBe(720);
    // Every Bonfire shrine may run to 20 minutes, and no further.
    a.send({ t: "match", seconds: 1200 });
    expect(a.last("room")!.room.match.seconds).toBe(1200);
    a.send({ t: "match", seconds: 1230 });
    expect(a.last("room")!.room.match.seconds).toBe(1200);
    a.send({ t: "shrine", shrine: "ember-road" });
    expect(a.last("room")!.room.match.seconds).toBe(1200);
    a.send({ t: "match", seconds: 240 });
    a.send({ t: "match", seconds: 60 }); // under Bonfire's three minutes: ignored
    expect(a.last("room")!.room.match.seconds).toBe(240);
    a.send({ t: "match", seconds: 600 });
    expect(a.last("room")!.room.match.seconds).toBe(600);
    // Back on a timed round, ten minutes is over the top, so it plays at five.
    a.send({ t: "match", mode: "timed" });
    expect(a.last("room")!.room.match.seconds).toBe(300);
  });

  it("Thornwood Maze sends each player only what they can see", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room), b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    a.send({ t: "match", mode: "bonfire" });
    a.send({ t: "shrine", shrine: "thornwood-maze" });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 2; i++) clock.fire();
    const sa = a.last("tick")!.snap, sb = b.last("tick")!.snap;
    const ga = sa.players[0]!.guild, gb = sb.players[0]!.guild;
    expect(ga).not.toBe(gb);
    // Each sees their own guild only: the rival's gate is across the maze.
    expect(sa.players.every((p) => p.guild === ga)).toBe(true);
    expect(sb.players.every((p) => p.guild === gb)).toBe(true);
    expect(sa.wisps.some((w) => w.guild === ga)).toBe(true);
    expect(sa.wisps.length).toBeLessThan(30);
  });

  it("Six Hearths at night sends each player only what they can see", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room), b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    a.send({ t: "vote", shrine: "six-hearths" });
    a.send({ t: "start" });
    const day = shrineFor("six-hearths", 2).gimmicks.nightfall!.day;
    for (let i = 0; i < COUNTDOWN_TICKS + 3; i++) clock.fire();
    // By day everyone is sent everything.
    expect(a.last("tick")!.snap.players).toHaveLength(2);
    for (let i = 0; i < day + 3; i++) clock.fire();
    const sa = a.last("tick")!.snap;
    expect(sa.night?.night).toBe(true);
    // Nightshades far off in the dark are not sent.
    const all = (room as unknown as { game: Game }).game.snapshot().standers!;
    expect(all.length).toBeGreaterThan(0);
    expect(sa.standers!.length).toBeLessThan(all.length);
  });

  it("Dark Harvest: its map sets the match type and a 9-minute round, and the dark hides rival wisps", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room), b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    // Nobody picks the type by hand.
    a.send({ t: "match", mode: "harvest" });
    expect(a.last("room")!.room.match.mode).toBe("timed");
    a.send({ t: "vote", shrine: "dark-harvest" });
    const m = a.last("room")!.room.match;
    expect([m.mode, m.seconds, m.modeSetBy]).toEqual(["harvest", 540, "dark-harvest"]);
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 2; i++) clock.fire();
    const sa = a.last("tick")!.snap, mine = sa.players.find((p) => p.name === "Ada")!.guild;
    expect(sa.harvest).toBeDefined();
    expect(sa.wisps.filter((w) => w.guild === mine)).toHaveLength(26);
    expect(sa.wisps.filter((w) => w.guild !== mine).length).toBeLessThan(26);
  });

  it("Dark Harvest seats 8 a guild with two guilds, 5 with three and 4 with four; every other shrine seats 4", () => {
    const room = new Room("ABCD", manualClock(), () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    const view = () => a.last("room")!.room;
    const count = (g: number) => view().players.filter((p) => p.guild === g).length;
    const fill = (g: number) => { for (let i = 0; i < 12; i++) a.send({ t: "bot", guild: g }); };
    // An ordinary shrine: four, as ever.
    expect(view().seats).toBe(4);
    fill(0), fill(1);
    expect([count(0), count(1)]).toEqual([4, 4]);
    // Harvest Cross takes the lead: eight a guild.
    a.send({ t: "vote", shrine: "dark-harvest" });
    expect([view().match.mode, view().seats]).toEqual(["harvest", 8]);
    fill(0), fill(1);
    expect([count(0), count(1)]).toEqual([8, 8]);
    // No two bots of one name among the fifteen.
    const names = view().players.filter((p) => p.bot).map((p) => p.name);
    expect(new Set(names).size).toBe(15);
    // The room is full at sixteen, and says how many a guild takes.
    const late = client(room);
    late.send({ t: "hello", name: "Zed" });
    expect(late.last("error")!.message).toBe("This room is full (8 per guild).");
    expect(view().players).toHaveLength(16);
    // Three guilds: five each. The bots over the count move to the new guild until it is full, and the rest go. Ada stays put.
    a.send({ t: "teams", teams: 3 });
    expect([view().seats, count(0), count(1), count(2)]).toEqual([5, 5, 5, 5]);
    expect(view().players.find((p) => p.name === "Ada")!.guild).toBe(0);
    // Four guilds: four each.
    a.send({ t: "teams", teams: 4 });
    expect([view().seats, count(0), count(1), count(2), count(3)]).toEqual([4, 4, 4, 4, 3]);
    fill(3);
    expect(count(3)).toBe(4);
  });

  it("a guild left over its seats by a change of shrine is settled at the start: its bots go, and people are never moved", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const people = ["Ada", "Bo", "Cy", "Di", "Ed", "Flo"].map((name) => { const c = client(room); c.send({ t: "hello", name }); return c; });
    const a = people[0]!, view = () => a.last("room")!.room, count = (g: number) => view().players.filter((p) => p.guild === g).length;
    a.send({ t: "vote", shrine: "dark-harvest" });
    // Five people in Dawn and one in Dusk, and bots up to eight a guild.
    for (const c of people.slice(1, 5)) c.send({ t: "guild", guild: 0 });
    people[5]!.send({ t: "guild", guild: 1 });
    for (let i = 0; i < 12; i++) a.send({ t: "bot", guild: 0 }), a.send({ t: "bot", guild: 1 });
    expect([view().seats, count(0), count(1)]).toEqual([8, 8, 8]);
    // Another shrine takes the lead. Nothing is trimmed while the lobby is still choosing.
    a.send({ t: "vote", shrine: allShrines()[0]!.id });
    expect([view().match.mode === "harvest", view().seats, count(0), count(1)]).toEqual([false, 4, 8, 8]);
    // The start: Dusk's bots over four go. Dawn still has five people, so the round does not start, and the host is told why.
    a.send({ t: "start" });
    expect([view().phase, count(0), count(1)]).toEqual(["lobby", 5, 4]);
    expect(view().players.filter((p) => p.guild === 0 && !p.bot)).toHaveLength(5);
    expect(a.last("error")!.message).toMatch(/seats 4 a guild, and one guild has 5\./);
    expect(people[1]!.last("error")).toBeUndefined();
    // One of them changes guild... but Dusk is full, so a Dusk bot has to go first.
    people[4]!.send({ t: "guild", guild: 1 });
    expect(count(0)).toBe(5);
    a.send({ t: "bot", guild: 1, remove: true });
    people[4]!.send({ t: "guild", guild: 1 });
    expect([count(0), count(1)]).toEqual([4, 4]);
    a.send({ t: "start" });
    expect(view().phase).toBe("countdown");
  });

  it("a Dark Harvest round with eight a guild starts: sixteen on the field, each on a tile of their own by their guild's home", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    a.send({ t: "vote", shrine: "dark-harvest" });
    for (let i = 0; i < 8; i++) a.send({ t: "bot", guild: 0 }), a.send({ t: "bot", guild: 1 });
    a.send({ t: "start" });
    // Where they stand before anyone has moved.
    const game = (room as unknown as { game: Game }).game;
    expect(game.players).toHaveLength(16);
    expect(new Set(game.players.map((p) => `${p.pos.x},${p.pos.y}`)).size).toBe(16);
    for (const g of [0, 1]) {
      const mine = game.players.filter((p) => p.guild === g), homes = game.shrine.starts[g]!;
      expect(mine).toHaveLength(8);
      for (const p of mine) {
        expect(game.board.passable(p.pos, Mover.Walker)).toBe(true);
        expect(Math.min(...homes.map((h) => Math.max(Math.abs(p.pos.x - h.x), Math.abs(p.pos.y - h.y))))).toBeLessThanOrEqual(3);
      }
    }
    // And it plays: a hundred ticks of sixteen with nothing thrown, every one of them sent their own view.
    for (let i = 0; i < COUNTDOWN_TICKS + 100; i++) clock.fire();
    expect(game.tick).toBeGreaterThanOrEqual(100);
    expect(a.last("tick")!.snap.players.some((p) => p.name === "Ada")).toBe(true);
  });

  it("Lighthouse Point: the room passes Dark Harvest orders on though the map has no cart (the arch, and the Ferry)", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room), b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    a.send({ t: "vote", shrine: "lighthouse-point" });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 2; i++) clock.fire();
    const game = (room as unknown as { game: Game }).game;
    expect(game.shrine.id).toBe("lighthouse-point");
    expect(game.cart).toBeFalsy();
    const ada = game.players.find((p) => p.name === "Ada")!;
    // Inside the arch, and back out.
    ada.pos = ada.prev = game.arches[ada.guild]!;
    a.send({ t: "act", hv: { k: "tent" } });
    clock.fire();
    expect(ada.hv!.role).toBe("picking");
    a.send({ t: "act", hv: { k: "leave" } });
    clock.fire();
    expect(ada.hv!.role).toBe("gatherer");
    // Onto the Ferry from the dock it waits at, and off again.
    while (!game.ferryDock() || game.ferryNow()!.left < 4) clock.fire();
    ada.pos = ada.prev = game.ferryDock()!.dock;
    a.send({ t: "act", hv: { k: "board" } });
    clock.fire();
    expect(ada.hv!.role).toBe("aboard");
    a.send({ t: "act", hv: { k: "alight" } });
    clock.fire();
    expect(ada.hv!.role).toBe("gatherer");
  });

  it("Dark Harvest: every order a role can give goes through the room to the game, the mask's jump among them", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room), b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    a.send({ t: "vote", shrine: "dark-harvest" });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 2; i++) clock.fire();
    const game = (room as unknown as { game: Game }).game;
    const ada = game.players.find((p) => p.name === "Ada")!, bo = game.players.find((p) => p.name === "Bo")!;
    const order = (c: { send(m: object): void }, hv: object) => {
      c.send({ t: "act", hv });
      clock.fire();
    };
    // Open ground in the top quarter, with room round it.
    let spot = { x: 0, y: 0 };
    find: for (let y = 20; y < 60; y++)
      for (let x = 80; x < 120; x++)
        if ([-4, -3, -2, -1, 0, 1, 2, 3, 4].every((k) => game.canLand({ x: x + k, y } as never) && game.canLand({ x, y: y + k } as never))) {
          spot = { x, y };
          break find;
        }
    expect(spot.y).toBeGreaterThan(0);
    // Inside the arch to pick a mask, and back out without one. It is shut to her for a moment.
    ada.pos = ada.prev = game.arches[ada.guild]!;
    order(a, { k: "tent" });
    expect(ada.hv!.role).toBe("picking");
    order(a, { k: "leave" });
    expect(ada.hv!.role).toBe("gatherer");
    for (let i = 0; i < HARVEST.pickShut; i++) clock.fire();
    // In again, and through with a mask: a quarter, a look, a landing.
    order(a, { k: "tent" });
    expect(ada.hv!.role).toBe("picking");
    order(a, { k: "arch" });
    expect(ada.hv!.role).toBe("choosing");
    order(a, { k: "quarter", q: 0 });
    expect(ada.hv!.quarter).toBe(0);
    order(a, { k: "hover", ...spot });
    expect(ada.hv!.hover).toEqual(spot);
    order(a, { k: "land", ...spot });
    expect(ada.hv!.role).toBe("landing");
    for (let i = 0; i < HARVEST.warn; i++) clock.fire();
    expect(ada.hv!.role).toBe("mask");
    // What isn't an order is dropped: an unknown name, a spot off the board, a wisp that doesn't exist.
    for (const hv of [{ k: "fly", x: 1, y: 1 }, { k: "gaze", x: -1, y: 5 }, { k: "gaze", x: 5 }, { k: "jump", x: 5, y: 1e9 }, { k: "eat", wisp: 9999 }, { k: "toString" }, "arch", null]) {
      const before = JSON.stringify(ada.hv);
      order(a, hv as object);
      expect(JSON.stringify(ada.hv)).toBe(before);
      expect(ada.pos).toEqual(spot);
    }
    // A gaze, then a jump, which calls the gaze off and carries it away.
    order(a, { k: "gaze", x: spot.x + 3, y: spot.y });
    expect(ada.hv!.charge).not.toBeNull();
    order(a, { k: "jump", x: spot.x, y: spot.y + 4 });
    expect(ada.hv!.charge).toBeNull();
    expect(ada.hv!.jump).not.toBeNull();
    for (let i = 0; i < HARVEST.jumpCharge; i++) clock.fire();
    expect(ada.pos).toEqual({ x: spot.x, y: spot.y + 4 });
    // Eating a rival wisp it stands by.
    const theirs = game.wisps.findIndex((w) => w.guild === bo.guild);
    game.wisps[theirs]!.pos = game.wisps[theirs]!.prev = { x: ada.pos.x + 1, y: ada.pos.y } as never;
    order(a, { k: "eat", wisp: theirs });
    expect(ada.hv!.eat?.wisp).toBe(theirs);
    // The rival kindles a wisp of their own and is told to strike the mask.
    bo.pos = bo.prev = { x: spot.x - 3, y: spot.y } as never;
    const fuel = game.wisps.findIndex((w, i) => w.guild === bo.guild && i !== theirs);
    game.wisps[fuel]!.pos = game.wisps[fuel]!.prev = { x: spot.x - 4, y: spot.y } as never;
    order(b, { k: "burn", wisp: fuel });
    expect(bo.hv!.defUntil).toBeGreaterThan(game.tick);
    // Kindle with no wisp named goes through the room too, and takes the closest one of theirs: one press is enough.
    const more = game.wisps.findIndex((w, i) => w.guild === bo.guild && i !== theirs && i !== fuel);
    expect(more).toBeGreaterThanOrEqual(0);
    game.wisps[more]!.pos = game.wisps[more]!.prev = { x: spot.x - 5, y: spot.y } as never;
    // (A wisp named that couldn't exist is still dropped, not turned into "the closest".)
    for (const hv of [{ k: "burn", wisp: 9999 }, { k: "burn", wisp: "0" }, { k: "burn", wisp: null }]) {
      const until = bo.hv!.defUntil;
      order(b, hv);
      expect(bo.hv!.defUntil).toBe(until);
    }
    const until = bo.hv!.defUntil;
    order(b, { k: "burn" });
    expect(bo.hv!.defUntil).toBe(until + HARVEST.defFor);
    expect(game.wisps[more]!.pos).not.toEqual({ x: spot.x - 5, y: spot.y });
    order(b, { k: "strike", id: ada.id });
    expect(bo.hv!.strike).toBe(ada.id);
    // And the mask comes off.
    order(a, { k: "unmask" });
    expect(ada.hv!.back).toBeGreaterThanOrEqual(0);
  });

  it("Dark Harvest: the arch order carries which mask is taken through the room, and the fist's dash goes through too", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room), b = client(room);
    a.send({ t: "hello", name: "Ada" });
    b.send({ t: "hello", name: "Bo" });
    a.send({ t: "vote", shrine: "dark-harvest" });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 2; i++) clock.fire();
    const game = (room as unknown as { game: Game }).game;
    const ada = game.players.find((p) => p.name === "Ada")!, bo = game.players.find((p) => p.name === "Bo")!;
    const order = (c: { send(m: object): void }, hv: object) => {
      c.send({ t: "act", hv });
      clock.fire();
    };
    ada.pos = ada.prev = game.arches[ada.guild]!;
    bo.pos = bo.prev = game.arches[bo.guild]!;
    order(a, { k: "arch", kind: "fist" });
    // A mask the game doesn't have is the standard one.
    order(b, { k: "arch", kind: "dragon" });
    expect([ada.hv!.role, ada.hv!.kind, bo.hv!.role, bo.hv!.kind]).toEqual(["choosing", "fist", "choosing", "standard"]);
    // Each screen is told its own mask, to draw the right buttons.
    expect(a.last("tick")!.snap.players.find((p) => p.name === "Ada")!.hv!.kind).toBe("fist");
    let spot = { x: 0, y: 0 };
    find: for (let y = 20; y < 60; y++)
      for (let x = 80; x < 120; x++)
        if ([-4, -3, -2, -1, 0, 1, 2, 3, 4].every((k) => game.canLand({ x: x + k, y } as never) && game.canLand({ x, y: y + k } as never))) {
          spot = { x, y };
          break find;
        }
    order(a, { k: "quarter", q: 0 });
    order(a, { k: "land", ...spot });
    for (let i = 0; i < HARVEST.warn; i++) clock.fire();
    expect(ada.hv!.role).toBe("mask");
    order(a, { k: "dash", x: spot.x + 3, y: spot.y });
    expect(ada.hv!.dash?.to).toEqual({ x: spot.x + 3, y: spot.y });
    for (let i = 0; i < HARVEST.fistWind; i++) clock.fire();
    // It goes its whole length that way, as far as the dark lets it.
    expect(ada.pos.y).toBe(spot.y);
    expect(ada.pos.x).toBeGreaterThanOrEqual(spot.x + 3);
    // A dash with no spot is no order.
    for (let i = 0; i < HARVEST.fistStuck + 1; i++) clock.fire();
    order(a, { k: "dash", x: spot.x });
    expect(ada.hv!.dash).toBeNull();
  });

  it("Thornwood Maze is redrawn for every round, and tells each screen which maze it is", () => {
    const clock = manualClock();
    let n = 100;
    const room = new Room("ABCD", clock, () => n++);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    a.send({ t: "match", mode: "bonfire" });
    expect(a.last("room")!.room.seed).toBeUndefined();
    a.send({ t: "shrine", shrine: "thornwood-maze" });
    a.send({ t: "start" });
    const first = a.last("room")!.room.seed;
    expect(first).toBeGreaterThan(0);
    for (let i = 0; i < COUNTDOWN_TICKS + 2; i++) clock.fire();
    // The round is played on that maze: the player stands at its gate.
    const me = a.last("tick")!.snap.players[0]!;
    const maze = shrineFor("thornwood-maze", 2, first);
    expect(maze.seed).toBe(first);
    expect(maze.starts.some((st) => st.some((p) => p.x === me.x && p.y === me.y))).toBe(true);
    for (let i = 0; i < 700; i++) clock.fire();
    expect(a.last("room")!.room.phase).toBe("results");
    a.send({ t: "lobby" });
    a.send({ t: "start" });
    expect(a.last("room")!.room.seed).toBeGreaterThan(0);
    expect(a.last("room")!.room.seed).not.toBe(first);
    // Another map has no seed.
    for (let i = 0; i < COUNTDOWN_TICKS + 700; i++) clock.fire();
    a.send({ t: "lobby" });
    a.send({ t: "shrine", shrine: "ember-road" });
    expect(a.last("room")!.room.seed).toBeUndefined();
  });

  it("match settings: a timed round of the chosen length, or a race to a score", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    expect(a.last("room")!.room.match).toEqual({ mode: "timed", seconds: 120, target: 20, golden: true, maskTimer: true, iceSeconds: 25 });
    a.send({ t: "match", seconds: 301 }); // off the steps: ignored
    a.send({ t: "match", seconds: 60 });
    expect(a.last("room")!.room.match.seconds).toBe(60);
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 100; i++) clock.fire();
    expect(a.last("room")!.room.phase).toBe("results");
    expect(a.last("tick")!.snap.tick).toBe(100); // 60 s of 0.6 s ticks
    a.send({ t: "lobby" });
    a.send({ t: "match", mode: "score", target: 5 });
    expect(a.last("room")!.room.match).toMatchObject({ mode: "score", target: 5 });
    a.send({ t: "match", mode: "nope" as never }); // not a type: ignored
    a.send({ t: "match", golden: true });
    expect(a.last("room")!.room.match).toMatchObject({ mode: "score", golden: true });
    // The mask timer (Dark Harvest's) is on unless the host turns it off.
    a.send({ t: "match", iceSeconds: 40 });
    a.send({ t: "match", iceSeconds: 41 });
    a.send({ t: "match", iceSeconds: 600 });
    expect(a.last("room")!.room.match).toMatchObject({ iceSeconds: 40 });
    a.send({ t: "match", maskTimer: false });
    expect(a.last("room")!.room.match).toMatchObject({ maskTimer: false });
    a.send({ t: "match", maskTimer: true });
    expect(a.last("room")!.room.match).toMatchObject({ maskTimer: true });
    a.send({ t: "match", mode: "lastlight" });
    a.send({ t: "start" });
    clock.fire();
    for (let i = 0; i < COUNTDOWN_TICKS + 2; i++) clock.fire();
    expect(a.last("tick")!.snap.flames?.length).toBe(2);
    for (let i = 0; i < 120; i++) clock.fire(); // nobody banks, so every flame goes out
    expect(a.last("room")!.room.phase).toBe("results");
    a.send({ t: "lobby" });
    a.send({ t: "match", mode: "bonfire", seconds: 180 });
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 300; i++) clock.fire();
    expect(a.last("room")!.room.phase).toBe("results");
    expect(a.last("tick")!.snap.bonfire).toBeDefined();
    expect(a.last("tick")!.snap.tick).toBe(300); // 180 s
  });

  it("lets a player reconnect with their token mid-round", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    const token = a.last("welcome")!.token;
    a.send({ t: "start" });
    a.conn.close();
    const stranger = client(room);
    stranger.send({ t: "hello", name: "Late" });
    expect(stranger.last("error")).toBeDefined();
    const back = client(room);
    back.send({ t: "hello", name: "Ada", token });
    expect(back.last("welcome")!.you).toBe(a.last("welcome")!.you);
    expect(back.last("tick")).toBeDefined();
  });

  it.each(["countdown", "playing"] as const)("the only player closes the game and comes back during %s: the round carries on and they can move", (phase) => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    a.send({ t: "bot", guild: 1 });
    a.send({ t: "start" });
    for (let i = 0; i < (phase === "playing" ? COUNTDOWN_TICKS + 3 : 1); i++) clock.fire();
    expect(a.last("room")!.room.phase).toBe(phase);
    a.conn.close();
    const back = client(room);
    back.send({ t: "hello", name: "Ada", token: a.last("welcome")!.token });
    for (let i = 0; i < COUNTDOWN_TICKS; i++) clock.fire();
    const me = back.last("welcome")!.you;
    const at = () => back.last("tick")!.snap.players.find((p) => p.id === me)!;
    const was = at(), tick = back.last("tick")!.snap.tick;
    const { center } = shrineFor(back.last("room")!.room.shrine, 2).board;
    back.send({ t: "act", action: { kind: "walk", to: { x: center.x, y: center.y + 6 } } });
    for (let i = 0; i < 4; i++) clock.fire();
    expect(back.last("tick")!.snap.tick).toBe(tick + 4);
    expect([at().x, at().y]).not.toEqual([was.x, was.y]);
  });

  it("the old connection closing late doesn't cut off the player who has already come back", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    const token = a.last("welcome")!.token;
    const back = client(room);
    back.send({ t: "hello", name: "Ada", token });
    a.conn.close(); // in the lobby this used to take the seat away
    expect(back.last("room")!.room.players).toHaveLength(1);
    back.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + 2; i++) clock.fire();
    const again = client(room);
    again.send({ t: "hello", name: "Ada", token });
    const tick = again.last("tick")!.snap.tick;
    back.conn.close();
    for (let i = 0; i < 3; i++) clock.fire();
    expect(again.last("tick")!.snap.tick).toBe(tick + 3);
    expect(again.last("room")!.room.players[0]!.connected).toBe(true);
  });

  it("caps guilds at 4", () => {
    const room = new Room("ABCD", manualClock());
    const cs = Array.from({ length: 9 }, () => client(room));
    cs.forEach((c, i) => c.send({ t: "hello", name: `P${i}` }));
    const players = cs[0]!.last("room")!.room.players;
    expect(players).toHaveLength(8);
    expect(cs[8]!.last("error")).toBeDefined();
  });

  it("seats up to four guilds and plays them on the four-way island", () => {
    const clock = manualClock();
    const room = new Room("ABCD", clock, () => 5);
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    a.send({ t: "teams", teams: 4 });
    for (const g of [1, 2, 3]) a.send({ t: "bot", guild: g, level: "hard" });
    a.send({ t: "bot", guild: 4 }); // no such guild: ignored
    let view = a.last("room")!.room;
    expect(view.teams).toBe(4);
    expect(view.players.map((p) => p.guild)).toEqual([0, 1, 2, 3]);
    const b = client(room);
    b.send({ t: "hello", name: "Bo" });
    expect(a.last("room")!.room.players.at(-1)!.guild).toBe(0); // all tied: first guild
    a.send({ t: "start" });
    for (let i = 0; i < COUNTDOWN_TICKS + ROUND_TICKS; i++) clock.fire();
    view = a.last("room")!.room;
    expect(view.phase).toBe("results");
    expect(view.lastScores).toHaveLength(4);
    expect(view.lastScores!.slice(1).every((n) => n > 0)).toBe(true);
  });

  it("moves players off guilds that go away when the host picks fewer", () => {
    const room = new Room("ABCD", manualClock());
    const a = client(room);
    a.send({ t: "hello", name: "Ada" });
    a.send({ t: "teams", teams: 3 });
    a.send({ t: "guild", guild: 2 });
    expect(a.last("room")!.room.players[0]!.guild).toBe(2);
    a.send({ t: "teams", teams: 2 });
    const view = a.last("room")!.room;
    expect(view.teams).toBe(2);
    expect(view.players[0]!.guild).toBeLessThan(2);
    a.send({ t: "teams", teams: 7 }); // ignored
    expect(a.last("room")!.room.teams).toBe(2);
  });
});

const BIG = ["old-bastion", "sunwell-terrace"];

describe("the bot banks wisps on every shrine", () => {
  const solo = { pushy: 0, sloppiness: 0 };
  it("a tapping bot juggles wisps: scores at least 15 on Blossom Garden alone", () => {
    const g = new Game(allShrines().find((s) => s.id === "blossom-garden")!, [{ id: 1, guild: 0, name: "A" }], 3);
    for (let t = 0; t < ROUND_TICKS; t++) {
      const cmd = botCommand(g, 1, { ...solo, taps: true });
      if (cmd) g.command(1, cmd);
      g.step();
    }
    expect(g.scores[0]).toBeGreaterThanOrEqual(15);
  });
  for (const shrine of allShrines()) {
    // A big Bonfire shrine is played as Bonfire, at its own length: it's only offered that way, and
    // its brazier is too far from the gates for a two-minute timed round.
    const bonfire = shrine.bonfireHold > 0;
    // A map of islands can only be played as Dark Harvest (there's no walking between them), at its usual length.
    const isles = !!shrine.gimmicks.harvest?.isles;
    const ticks = bonfire ? Math.round(((shrine.bonfireSeconds ?? 180) * 1000) / TICK_MS) : isles ? Math.round((HARVEST_SECONDS.start * 1000) / TICK_MS) : ROUND_TICKS;
    const opts = bonfire ? { bonfire: true, roundTicks: ticks } : isles ? { harvest: true, roundTicks: ticks } : {};
    it(`${shrine.name}: ${bonfire ? "holds the bonfire alone" : "banks alone round the archways, but not too fast"}`, () => {
      const g = new Game(shrine, [{ id: 1, guild: 0, name: "A" }], 3, undefined, opts);
      for (let t = 0; t < ticks; t++) {
        const cmd = botCommand(g, 1, solo);
        if (cmd) g.command(1, cmd);
        g.step();
      }
      expect(g.scores[0]).toBeGreaterThanOrEqual(BIG.includes(shrine.id) ? 1 : 3);
      // The big islands are the low-scoring ones. (Bonfire has no banking to pace.)
      // (Nine minutes of Dark Harvest, against the two of a timed round.)
      // (On the islands a lone guild holds every island it banks on, so the Ferry pays it each time: 89 to 205 over 36 rounds,
      // measured 22 Dec with island values of 4 to 20 and three wisps a guild on every island.)
      // (Later on 22 Dec: island values of 5 to 30 with the Ferry calling half as often, a 180 second lap. Six rounds then scored 119 to 151; the ceiling stays.)
      // (Cascade Falls' rivers float loose wisps into the fire by themselves, on purpose: a lone bot scored 22 to 46 over 20 rounds on 23 Dec, 31 on average.)
      if (!bonfire) expect(g.scores[0]).toBeLessThanOrEqual(BIG.includes(shrine.id) ? 8 : isles ? 260 : shrine.gimmicks.sluice ? 50 : 30);
    });
    // A shrine drawn whole for two guilds has no four-guild board to play.
    it.skipIf(shrine.maxGuilds < 4)(`${shrine.name}: every guild scores in a four-guild round`, () => {
      const four = shrineFor(shrine.id, 4);
      const roster = [0, 1, 2, 3].map((g) => ({ id: g + 1, guild: g as 0 | 1 | 2 | 3, name: `B${g}` }));
      const g = new Game(four, roster, 3, undefined, opts);
      for (let t = 0; t < ticks; t++) {
        for (const r of roster) {
          const cmd = botCommand(g, r.id, solo);
          if (cmd) g.command(r.id, cmd);
        }
        g.step();
      }
      if (bonfire) {
        // Bonfire pays only the guild holding the ring, so not every guild need score: someone
        // must, and nobody may be left standing at their gate.
        expect(Math.max(...g.scores)).toBeGreaterThanOrEqual(1);
        for (const p of g.players) expect(Math.hypot(p.pos.x - four.starts[p.guild]![0]!.x, p.pos.y - four.starts[p.guild]![0]!.y)).toBeGreaterThan(8);
      } else for (const n of g.scores) expect(n).toBeGreaterThanOrEqual(BIG.includes(shrine.id) ? 1 : 2);
    });
  }
});
