import { it } from "vitest";
import { CrossingRoom } from "../src/server/crossing.js";
import { NO_DAY } from "../src/engine/crossing.js";
import { crossStandIn } from "./crossing-bot.js";
it("d", () => {
  const r = new CrossingRoom({ every: () => () => {} }, () => 3);
  r.day = structuredClone(NO_DAY);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  const bot = crossStandIn({ lure: true, feed: true });
  r.bot = (v) => { const a = bot(v); if (v.tick % 5 === 0 && v.tick < 200) console.log("D", v.tick, JSON.stringify(v.rook), v.lantern, JSON.stringify(v.offs.map((o) => [o.x.toFixed(1), o.y.toFixed(1), o.state, o.eye])), JSON.stringify(a)); return a; };
  for (let i = 0; i < 200; i++) r.onTick();
});
