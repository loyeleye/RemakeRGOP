import { describe, expect, it } from "vitest";
import { Mover } from "../src/engine/board.js";
import { shrineById } from "../src/engine/maps.js";
import { BeaconRoom } from "../src/server/beacon.js";
import { CrossingRoom } from "../src/server/crossing.js";
import { HouseNightRoom } from "../src/server/house-night.js";
import { HouseRoom } from "../src/server/house.js";
import { RoadWalkRoom } from "../src/server/roadwalk.js";
import { StreetNightRoom } from "../src/server/street-night.js";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOMS = [["beacon", BeaconRoom], ["street at night", StreetNightRoom], ["house by day", HouseRoom], ["house at night", HouseNightRoom], ["crossing", CrossingRoom], ["road", RoadWalkRoom]] as const;

describe("story boards with no bank: no dead spot at the board's middle", () => {
  for (const [name, R] of ROOMS)
    it(`${name}: a light at the shrine's middle comes to a pull`, () => {
      const r: Any = new (R as Any)({ every: () => () => {} }, () => 7);
      r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
      for (let i = 0; i < 3; i++) r.onTick();
      const g = r.game, b = g.board, c = shrineById(g.shrine.id).board.center;
      expect(b.inBankZone(c)).toBe(false);
      const w = g.wisps.find((q: Any) => !g.away.has(q.id)) ?? g.wisps[0];
      g.away.delete(w.id);
      let spot: Any = null;
      for (const [dx, dy] of [[0, 4], [0, -4], [4, 0], [-4, 0], [3, 3], [-3, -3], [3, -3], [-3, 3]] as const) {
        const q = { x: c.x + dx, y: c.y + dy };
        if (b.passable(q, Mover.Walker) && b.canSee(q, c)) (spot ??= q);
      }
      if (!spot || !b.passable(c, Mover.Wisp)) return;
      w.pos = w.prev = { ...c };
      w.target = null;
      const me = g.players.find((p: Any) => p.id === 1);
      me.pos = me.prev = spot;
      for (let i = 0; i < 4; i++) (g.command(1, { action: { kind: "staff", wisp: w.id } }), r.onTick());
      expect(w.pos.x !== c.x || w.pos.y !== c.y).toBe(true);
    });
});
