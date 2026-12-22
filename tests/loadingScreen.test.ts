// The loading screen: a round waits for everyone's map, and with the ready check on for everyone's Ready.
import { describe, expect, it } from "vitest";
import { COUNTDOWN_TICKS } from "../src/engine/game.js";
import { START_ANYWAY, type ServerMsg } from "../src/engine/protocol.js";
import { nameList, othersWaited, startLabel, waitingLine } from "../src/client/muster.js";
import { Room, type Clock } from "../src/server/room.js";

function setup(names: string[], readyCheck = false) {
  let fn: (() => void) | null = null;
  const clock: Clock = { every: (_ms, f) => ((fn = f), () => (fn = null)) };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) fn?.(); };
  const room = new Room("ABCD", clock, () => 5);
  const join = (name: string, token?: string, loads = true) => {
    const inbox: ServerMsg[] = [];
    const conn = room.connect((m) => inbox.push(m));
    const send = (m: object) => conn.message(JSON.stringify(m));
    send({ t: "hello", name, token, loads });
    const welcome = inbox.find((m) => m.t === "welcome") as Extract<ServerMsg, { t: "welcome" }>;
    return { inbox, send, close: () => conn.close(), id: welcome.you, token: welcome.token };
  };
  const people = names.map((n) => join(n));
  if (readyCheck) people[0]!.send({ t: "match", readyCheck: true });
  const waits = () => Object.fromEntries(room.view().players.filter((p) => !p.bot).map((p) => [p.name, p.wait]));
  return { room, people, join, ticks, waits };
}

describe("the loading screen", () => {
  it("holds the round until every player's map is loaded, however long that takes", () => {
    const { room, people: [ada, bo], ticks, waits } = setup(["Ada", "Bo"]);
    ada!.send({ t: "bot", guild: 0 });
    ada!.send({ t: "start" });
    expect(room.view().phase).toBe("loading");
    // Everyone is shown the round straight away, so there's a map to load.
    expect(bo!.inbox.some((m) => m.t === "tick")).toBe(true);
    ada!.send({ t: "loaded" });
    expect(waits()).toEqual({ Ada: "ready", Bo: "loading" });
    ticks(500);
    expect(room.view().phase).toBe("loading");
    bo!.send({ t: "loaded" });
    expect(room.view()).toMatchObject({ phase: "countdown", countdown: COUNTDOWN_TICKS });
    ticks(COUNTDOWN_TICKS);
    expect(room.view().phase).toBe("playing");
    expect(waits()).toEqual({ Ada: undefined, Bo: undefined });
  });

  it("the ready check also waits for every Ready, which can be taken back", () => {
    const { room, people: [ada, bo], waits } = setup(["Ada", "Bo"], true);
    ada!.send({ t: "start" });
    ada!.send({ t: "ready", on: true });
    expect(waits().Ada).toBe("loading"); // not before the map is in
    ada!.send({ t: "loaded" });
    bo!.send({ t: "loaded" });
    expect(waits()).toEqual({ Ada: "pending", Bo: "pending" });
    ada!.send({ t: "ready", on: true });
    ada!.send({ t: "ready", on: false });
    bo!.send({ t: "ready", on: true });
    expect(waits()).toEqual({ Ada: "pending", Bo: "ready" });
    expect(room.view().phase).toBe("loading");
    ada!.send({ t: "ready", on: true });
    expect(room.view().phase).toBe("countdown");
  });

  it("only the host sets the ready check, and it is off to begin with", () => {
    const { room, people: [ada, bo] } = setup(["Ada", "Bo"]);
    bo!.send({ t: "match", readyCheck: true });
    expect(room.view().match.readyCheck).toBe(false);
    ada!.send({ t: "match", readyCheck: true });
    expect(room.view().match.readyCheck).toBe(true);
  });

  it("a player who drops out no longer holds up the start", () => {
    const { room, people: [ada, bo] } = setup(["Ada", "Bo"]);
    ada!.send({ t: "start" });
    ada!.send({ t: "loaded" });
    bo!.close();
    expect(room.view().phase).toBe("countdown");
  });

  it("the host can start without the missing after a while, and later anyone who's ready", () => {
    const { room, people: [ada, bo, kit], ticks } = setup(["Ada", "Bo", "Kit"]);
    ada!.send({ t: "start" });
    bo!.send({ t: "loaded" });
    ada!.send({ t: "startAnyway" });
    expect(room.view().phase).toBe("loading");
    ticks(START_ANYWAY.host);
    expect(room.view().startAnyway).toBe("host");
    bo!.send({ t: "startAnyway" });
    expect(room.view().phase).toBe("loading");
    ticks(START_ANYWAY.anyone - START_ANYWAY.host);
    expect(room.view().startAnyway).toBe("anyone");
    kit!.send({ t: "startAnyway" }); // still loading
    expect(room.view().phase).toBe("loading");
    bo!.send({ t: "startAnyway" });
    expect(room.view().phase).toBe("countdown");
    expect(room.view().startAnyway).toBeUndefined();
  });

  it("the only player can refresh the page while loading, and the round still starts", () => {
    const { room, people: [ada], join, ticks } = setup(["Ada"]);
    ada!.send({ t: "start" });
    ada!.close();
    expect(room.view().phase).toBe("loading");
    const again = join("Ada", ada!.token);
    again.send({ t: "loaded" });
    ticks(COUNTDOWN_TICKS);
    expect(room.view().phase).toBe("playing");
  });

  it("each round is loaded, and readied, afresh", () => {
    const { room, people: [ada], waits } = setup(["Ada"], true);
    ada!.send({ t: "start" });
    ada!.send({ t: "loaded" });
    ada!.send({ t: "ready", on: true });
    (room as unknown as { phase: string }).phase = "results";
    ada!.send({ t: "lobby" });
    ada!.send({ t: "start" });
    expect(waits()).toEqual({ Ada: "loading" });
  });

  it("a page from before the loading screen never holds up a round", () => {
    const { room, people: [ada], join } = setup(["Ada"]);
    join("Old", undefined, false);
    ada!.send({ t: "start" });
    ada!.send({ t: "loaded" });
    expect(room.view().phase).toBe("countdown");
  });

  it("says who it's waiting for", () => {
    const { room, people: [ada, bo] } = setup(["Ada", "Bo", "Kit"]);
    ada!.send({ t: "start" });
    ada!.send({ t: "loaded" });
    bo!.send({ t: "loaded" });
    const others = othersWaited(room.view().players, ada!.id);
    expect(waitingLine("ready", others)).toBe("Waiting for Kit");
    expect(startLabel(others)).toBe("Start without Kit");
    expect(nameList(["A", "B", "C"])).toBe("A, B and C");
    expect(nameList(["A", "B", "C", "D", "E"])).toBe("A, B and 3 more");
  });
});
