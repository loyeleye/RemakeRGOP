import { describe, expect, it } from "vitest";
import { ringOnScreen, staffChoices, unhiddenWisps } from "../src/client/focus.js";
import { Game, mistBanks, steamOn, steamVents, type GameSnapshot, type JoinSpec } from "../src/engine/game.js";
import { allShrines, shrineFor } from "../src/engine/maps.js";
import { POWER } from "../src/engine/powerups.js";

const duo: JoinSpec[] = [
  { id: 1, guild: 0, name: "A" },
  { id: 2, guild: 1, name: "B" },
];
const start = (id: string) => {
  const shrine = shrineFor(id, 2);
  const snap = structuredClone(new Game(shrine, duo, 7, 2, { powerups: true }).snapshot());
  return { shrine, snap, me: snap.players.find((p) => p.id === 1)! };
};
const put = (snap: GameSnapshot, id: number, at: { x: number; y: number }) => Object.assign(snap.wisps.find((w) => w.id === id)!, { x: Math.round(at.x), y: Math.round(at.y) });
const ids = (l: GameSnapshot["wisps"]) => l.map((w) => w.id).sort();

describe("focus mode's rings", () => {
  it("go to every wisp on an open map", () => {
    const { shrine, snap } = start("night-glade");
    expect(snap.wisps.length).toBeGreaterThan(1);
    expect(unhiddenWisps(snap, shrine, 1)).toEqual(snap.wisps);
  });

  it("do not give away a rival's wisp in the Darkness, unless something lights it", () => {
    const { shrine, snap } = start("night-glade");
    const own = snap.wisps.find((w) => w.guild === 0)!, rival = snap.wisps.find((w) => w.guild === 1)!;
    snap.wisps = [own, rival];
    const c = shrine.board.center, far = { x: c.x + POWER.lightBrazier + POWER.lightOrb + 6, y: c.y };
    put(snap, own.id, { x: c.x - POWER.lightBrazier - 6, y: c.y });
    put(snap, rival.id, far);
    // Still on its way: nothing is hidden yet.
    const dark: NonNullable<NonNullable<GameSnapshot["power"]>["dark"]> = { in: 3, left: 10 };
    snap.power!.dark = dark;
    expect(ids(unhiddenWisps(snap, shrine, 1))).toEqual(ids([own, rival]));
    dark.in = 0;
    expect(ids(unhiddenWisps(snap, shrine, 1))).toEqual([own.id]);
    // The rival sees theirs, and not ours.
    expect(ids(unhiddenWisps(snap, shrine, 2))).toEqual([rival.id]);
    // By the fire, or beside one of your own wisps, it shows.
    put(snap, rival.id, { x: c.x + 1, y: c.y });
    expect(ids(unhiddenWisps(snap, shrine, 1))).toEqual(ids([own, rival]));
    put(snap, rival.id, { x: own.x + 1, y: own.y });
    expect(ids(unhiddenWisps(snap, shrine, 1))).toEqual(ids([own, rival]));
  });

  it("leave out a wisp in a mist bank or steam until you are close", () => {
    const misty = allShrines().find((s) => s.gimmicks.mist)!, steamy = allShrines().find((s) => s.gimmicks.steam)!;
    for (const [id, cloud] of [
      [misty.id, (s: GameSnapshot, sh: typeof misty) => mistBanks(s.tick, sh.board.center)[0]!],
      [steamy.id, (s: GameSnapshot, sh: typeof misty) => {
        const st = sh.gimmicks.steam!;
        return steamVents(sh.board.center, st, 2).find((_, i) => steamOn(s.tick, st.period, st.on, i))!;
      }],
    ] as const) {
      const { shrine, snap, me } = start(id);
      const w = snap.wisps[0]!, at = cloud(snap, shrine);
      snap.wisps = [w];
      put(snap, w.id, at);
      Object.assign(me, { x: w.x + 8, y: w.y });
      expect(unhiddenWisps(snap, shrine, 1)).toEqual([]);
      me.x = w.x + 1;
      expect(ids(unhiddenWisps(snap, shrine, 1))).toEqual([w.id]);
    }
  });

  it("are skipped off the screen, but not when part of the ring shows", () => {
    expect(ringOnScreen({ x: 100, y: 100 }, 28, 390, 800)).toBe(true);
    expect(ringOnScreen({ x: -20, y: 100 }, 28, 390, 800)).toBe(true);
    expect(ringOnScreen({ x: -30, y: 100 }, 28, 390, 800)).toBe(false);
    expect(ringOnScreen({ x: 100, y: 829 }, 28, 390, 800)).toBe(false);
  });
});

describe("the pad's Staff button", () => {
  it("in Push, does not pick a rival's wisp the Darkness hides", () => {
    const { shrine, snap, me } = start("night-glade");
    const own = snap.wisps.find((w) => w.guild === 0)!, rival = snap.wisps.find((w) => w.guild === 1)!;
    const c = shrine.board.center, pick = () => staffChoices(snap, shrine, 1).map((w) => w.id);
    snap.wisps = [own, rival];
    put(snap, own.id, { x: c.x - POWER.lightBrazier - 6, y: c.y });
    put(snap, rival.id, { x: c.x + POWER.lightBrazier + POWER.lightOrb + 6, y: c.y });
    me.mode = "push";
    expect(pick()).toEqual([rival.id]);
    snap.power!.dark = { in: 0, left: 10 };
    expect(pick()).toEqual([]);
    // Once it drifts into the fire's light it can be picked again.
    put(snap, rival.id, { x: c.x + 1, y: c.y });
    expect(pick()).toEqual([rival.id]);
    me.mode = "pull";
    expect(pick()).toEqual([own.id]);
  });

  it("in Pull, still picks your own wisp inside a mist bank", () => {
    const { shrine, snap, me } = start(allShrines().find((s) => s.gimmicks.mist)!.id);
    const own = snap.wisps.find((w) => w.guild === 0)!;
    snap.wisps = [own, snap.wisps.find((w) => w.guild === 1)!];
    put(snap, own.id, mistBanks(snap.tick, shrine.board.center)[0]!);
    Object.assign(me, { x: own.x + 8, y: own.y, mode: "pull" });
    expect(staffChoices(snap, shrine, 1).map((w) => w.id)).toEqual([own.id]);
  });
});
