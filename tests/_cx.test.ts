import { it } from "vitest";
import { CrossingRoom } from "../src/server/crossing.js";
import { ALL_DAY, NO_DAY, type CrossDay } from "../src/engine/crossing.js";
import { crossStandIn, type CrossPlan } from "./crossing-bot.js";
const play = (day: CrossDay, plan: CrossPlan, label: string, tries = 2) => {
  const r = new CrossingRoom({ every: () => () => {} }, () => 3);
  r.day = structuredClone(day);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  r.bot = crossStandIn(plan);
  let near = 999;
  for (let i = 0; i < 3000 && !r.botView().end && r.losses.length < tries; i++) { r.onTick(); near = Math.min(near, r.nearest); }
  const v = r.botView(), t = r.times;
  console.log("C", label.padEnd(28), v.end ? "WON " : "lost", JSON.stringify(r.lossAt), "alive", v.doors.filter((d) => d.state !== "dead").length, "nearest", Math.round(near), "t", JSON.stringify({ g0: t["gone-0"], g1: t["gone-1"], end: t.end, fed: t.fed, hunters: t.hunters }), "offs", JSON.stringify(v.offs.map((o) => [Math.round(o.x), o.state])));
};
it("c", () => {
  play(NO_DAY, { lure: true, feed: true }, "none, lure+feed");
  play(NO_DAY, { lure: true, feed: true, order: "west" }, "none, lure+feed west");
  play(ALL_DAY, { lure: true, feed: true }, "all, lure+feed");
  play(NO_DAY, { lure: true, feed: false }, "none, lure only");
  play(NO_DAY, { lure: false, feed: true }, "none, feed only", 1);
  play(NO_DAY, { lure: false, feed: false }, "none, nothing", 1);
});
